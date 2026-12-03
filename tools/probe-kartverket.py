"""One bounded display-use provider check; no credentials or real workspace data."""
import json
import math
import struct
import sys
import urllib.request
import xml.etree.ElementTree as ET

ORIGIN = "https://green-core-web.vercel.app"
TIMEOUT = 12
MAX_BYTES = 4 * 1024 * 1024
CACHE = "https://cache.kartverket.no/v1/wmts/1.0.0"
ADDR = "https://ws.geonorge.no/adresser/v1/sok"
PLACE = "https://api.kartverket.no/stedsnavn/v1/navn"

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None

opener = urllib.request.build_opener(NoRedirect())

def fetch(url, cors=False):
    req = urllib.request.Request(url, headers={
        "User-Agent": "Green-Core-source-qualification/1.0",
        "Origin": ORIGIN,
        "Accept": "application/json, application/xml, image/png",
    })
    with opener.open(req, timeout=TIMEOUT) as res:
        if res.status != 200:
            raise ValueError("unexpected HTTP status")
        data = res.read(MAX_BYTES + 1)
        if len(data) > MAX_BYTES:
            raise ValueError("response exceeds bounded probe")
        allow = res.headers.get("Access-Control-Allow-Origin")
        if cors and allow not in ("*", ORIGIN):
            raise ValueError("browser CORS not demonstrated")
        return data, res.headers.get_content_type()

def check_caps():
    data, mime = fetch(CACHE + "/WMTSCapabilities.xml")
    if b"<!DOCTYPE" in data.upper() or b"<!ENTITY" in data.upper():
        raise ValueError("unexpected XML declaration")
    root = ET.fromstring(data)
    ns = {"w": "http://www.opengis.net/wmts/1.0", "o": "http://www.opengis.net/ows/1.1"}
    layers = {}
    for layer in root.findall(".//w:Contents/w:Layer", ns):
        name = layer.findtext("o:Identifier", namespaces=ns)
        links = [x.text for x in layer.findall("w:TileMatrixSetLink/w:TileMatrixSet", ns)]
        layers[name] = links
    for key in ("topo", "topograatone"):
        if "webmercator" not in layers.get(key, []):
            raise ValueError("missing expected layer/matrix link")
    matrix = next((x for x in root.findall(".//w:Contents/w:TileMatrixSet", ns)
                   if x.findtext("o:Identifier", namespaces=ns) == "webmercator"), None)
    if matrix is None:
        raise ValueError("missing expected matrix")
    ids = [x.text for x in matrix.findall("w:TileMatrix/o:Identifier", ns)]
    print(json.dumps({"check":"capabilities","mime":mime,"matrix_ids":ids,"layers":["topo","topograatone"]}))

def tile(lon, lat, z, layer, label):
    n = 2 ** z
    x = int((lon + 180) / 360 * n)
    y = int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n)
    data, mime = fetch(f"{CACHE}/{layer}/default/webmercator/{z}/{y}/{x}.png", cors=True)
    if mime != "image/png" or len(data) < 33 or data[:8] != b"\x89PNG\r\n\x1a\n" or data[12:16] != b"IHDR":
        raise ValueError("not a PNG tile")
    w, h = struct.unpack(">II", data[16:24])
    if (w, h) != (256, 256):
        raise ValueError("unexpected tile dimensions")
    print(json.dumps({"check":"tile","place":label,"layer":layer,"z":z,"dimensions":[w,h],"bytes":len(data),"cors":True}))

def query():
    from urllib.parse import urlencode
    for kind, endpoint, q, key, side, limit in (
        ("address", ADDR, "Munkegata 1 Trondheim", "adresser", "0", 2),
        ("place", PLACE, "Tromsø", "navn", "1", 2),
        # One fixed public prefix, not a captured user query or load test.
        ("address_suggestion", ADDR, "Munkegat*", "adresser", "0", 10),
    ):
        data, mime = fetch(endpoint + "?" + urlencode({"sok":q,"treffPerSide":limit,"side":side,"utkoordsys":4326}), cors=True)
        if mime != "application/json" or len(data) > 256 * 1024:
            raise ValueError("unexpected search response type or size")
        doc = json.loads(data)
        rows = doc.get(key)
        if not isinstance(rows, list) or not 1 <= len(rows) <= limit:
            raise ValueError("unexpected bounded search response")
        for row in rows:
            point = row.get("representasjonspunkt", {})
            if key == "adresser":
                lon, lat, epsg = point.get("lon"), point.get("lat"), point.get("epsg")
            else:
                lon, lat, epsg = point.get("øst"), point.get("nord"), point.get("koordsys")
            if str(epsg).removeprefix("EPSG:") != "4326":
                raise ValueError("unexpected coordinate reference")
            if not all(isinstance(x, (float, int)) and math.isfinite(x) for x in (lon,lat)) or not (-180 <= lon <= 180 and -85.051129 <= lat <= 85.051129):
                raise ValueError("invalid geographic coordinate")
        print(json.dumps({"check":kind,"mime":mime,"rows":len(rows),"epsg":4326,"cors":True}))

def nearby():
    from urllib.parse import urlencode
    # Fixed public city-centre point, not a stored user position.
    url = ADDR.rsplit("/", 1)[0] + "/punktsok"
    params = {
        "lon": "10.7522", "lat": "59.9139", "radius": "100",
        "koordsys": "4326", "utkoordsys": "4326", "treffPerSide": "5", "side": "0",
        "filtrer": "adresser.adressetekst,adresser.kommunenavn,adresser.meterDistanseTilPunkt",
    }
    data, mime = fetch(url + "?" + urlencode(params), cors=True)
    if mime != "application/json" or len(data) > 64 * 1024:
        raise ValueError("unexpected nearby response type or size")
    rows = json.loads(data).get("adresser")
    if not isinstance(rows, list) or not 1 <= len(rows) <= 5:
        raise ValueError("no usable bounded nearby sample")
    for row in rows:
        for key in ("adressetekst", "kommunenavn"):
            value = row.get(key)
            if not isinstance(value, str) or not value.strip() or len(value) > 250 or any(ord(ch) < 32 or ord(ch) == 127 for ch in value):
                raise ValueError("unexpected nearby address field")
        d = row.get("meterDistanseTilPunkt")
        if type(d) not in (int, float) or not math.isfinite(d) or not 0 <= d <= 100:
            raise ValueError("unexpected nearby distance")
    print(json.dumps({"check":"nearby","mime":mime,"rows":len(rows),"bytes":len(data),"cors":True}))

def main():
    checks = [
        ("capabilities", check_caps),
        ("national overview", lambda:tile(15,65,5,"topo","Norway overview")),
        ("rural", lambda:tile(8.6,61.5,12,"topo","Jotunheimen")),
        ("Oslo", lambda:tile(10.7522,59.9139,14,"topo","Oslo")),
        ("Bergen", lambda:tile(5.3221,60.393,14,"topo","Bergen")),
        ("Tromsø", lambda:tile(18.9553,69.6492,14,"topo","Tromsø")),
        ("grey", lambda:tile(6.154,62.4722,14,"topograatone","Ålesund")),
        ("search", query),
        ("nearby", nearby),
    ]
    failures = 0
    for name, fn in checks:
        try:
            fn()
        except Exception as exc:
            failures += 1
            # Never emit response bodies, queries, credentials or a stack trace.
            print(json.dumps({"check":name,"outcome":"failed","error":type(exc).__name__,
                              "status":getattr(exc,"code",None),
                              "reason":str(exc)[:160] if isinstance(exc,ValueError) else "request or parser failed"}))
    return 1 if failures else 0

if __name__ == "__main__":
    sys.exit(main())
