"""One bounded display-use provider check; no credentials or real workspace data."""
import argparse
import json
from pathlib import Path
from urllib.parse import urlsplit
import math
import struct
import sys
import urllib.request
import xml.etree.ElementTree as ET

ORIGIN = "https://green-core-web.vercel.app"
TIMEOUT = 12
MAX_BYTES = 4 * 1024 * 1024
PROFILE = Path(__file__).resolve().parents[1] / "reference-slice/apps/web/src/reference-data/kartverket-wmts.json"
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

def official_url(url):
    parsed = urlsplit(url)
    if (parsed.scheme != "https" or not parsed.netloc.endswith(".kartverket.no")
            or parsed.username is not None or parsed.fragment or parsed.query):
        raise ValueError("expected a public Kartverket HTTPS REST URL")
    return url


def wmts_profile(data, capabilities, colour, grey, grid):
    """Translate advertised REST templates only when the grid matches MapLibre XYZ."""
    if b"<!DOCTYPE" in data.upper() or b"<!ENTITY" in data.upper():
        raise ValueError("unexpected XML declaration")
    ns = {"w": "http://www.opengis.net/wmts/1.0", "o": "http://www.opengis.net/ows/1.1"}
    root = ET.fromstring(data)
    matrices = {m.findtext("o:Identifier", namespaces=ns): m
                for m in root.findall("w:Contents/w:TileMatrixSet", ns)}
    matrix = matrices.get(grid)
    if matrix is None or matrix.findtext("o:SupportedCRS", "", ns).strip() not in {
        "EPSG:3857", "urn:ogc:def:crs:EPSG:3857", "urn:ogc:def:crs:EPSG::3857",
        "http://www.opengis.net/def/crs/EPSG/0/3857", "https://www.opengis.net/def/crs/EPSG/0/3857",
    }:
        raise ValueError("no matching EPSG:3857 grid")
    levels = matrix.findall("w:TileMatrix", ns)
    size = 256
    # The current service advertises 00–09. The probe below exercises the
    # unpadded request the browser actually sends at z5, too.
    if not 19 <= len(levels) <= 25 or colour == grey:
        raise ValueError("expected two distinct layers and zooms 0–18, up to z24")
    for zoom, level in enumerate(levels):
        half = math.pi * 6378137
        scale = 2 * half / (2 ** zoom * size * 0.00028)
        origin = [float(s) for s in level.findtext("w:TopLeftCorner", "", ns).split()]
        if (level.findtext("o:Identifier", "", ns) not in (str(zoom), f"{zoom:02d}")
                or len(origin) != 2 or not math.isclose(-origin[0], half) or not math.isclose(origin[1], half)
                or not math.isclose(float(level.findtext("w:ScaleDenominator", "0", ns)), scale, rel_tol=1e-6)
                or any(level.findtext("w:Tile" + dim, "", ns) != str(size)
                       or level.findtext("w:Matrix" + dim, "", ns) != str(2 ** zoom)
                       for dim in ("Width", "Height"))):
            raise ValueError(f"unsupported matrix at zoom {zoom}")
    profile = {"capabilities": official_url(capabilities), "matrixSet": grid,
               "tileSize": size, "maxZoom": len(levels) - 1}
    layers = {layer.findtext("o:Identifier", namespaces=ns): layer
              for layer in root.findall("w:Contents/w:Layer", ns)}
    for mode, name in (("topo", colour), ("topograatone", grey)):
        layer = layers.get(name)
        links = [] if layer is None else [link for link in layer.findall("w:TileMatrixSetLink", ns)
                                         if link.findtext("w:TileMatrixSet", "", ns) == grid]
        if len(links) != 1 or links[0].find("w:TileMatrixSetLimits", ns) is not None:
            raise ValueError(f"expected one unrestricted grid link for {mode}")
        template = next((r.get("template") for r in layer.findall("w:ResourceURL", ns)
                         if r.get("format") == "image/png" and r.get("resourceType") == "tile"), None)
        if not template or any(template.count("{" + part + "}") != 1 for part in ("TileMatrix", "TileCol", "TileRow")):
            raise ValueError("expected a PNG tile template with a level, column and row")
        tiles = template.replace("{TileMatrixSet}", grid).replace("{TileMatrix}", "{z}")
        tiles = tiles.replace("{TileCol}", "{x}").replace("{TileRow}", "{y}")
        if tiles.count("{") != 3 or tiles.count("}") != 3:
            raise ValueError("unresolved WMTS dimension or style")
        profile[mode] = {"id": name, "tiles": official_url(tiles)}
    if profile["topo"]["tiles"] == profile["topograatone"]["tiles"]:
        raise ValueError("colour and grey point to the same template")
    return profile


def check_caps(candidate):
    active = json.loads(PROFILE.read_text())
    params = candidate or (active["capabilities"], active["topo"]["id"], active["topograatone"]["id"],
                           active["matrixSet"])
    data, mime = fetch(official_url(params[0]))
    profile = wmts_profile(data, *params)
    if not candidate and profile != active:
        raise ValueError("provider capabilities differ from the active WMTS profile")
    print(json.dumps({"check": "capabilities", "mime": mime, "profile": profile}))
    return profile


def tile(profile, lon, lat, z, layer, label):
    n = 2 ** z
    x = int((lon + 180) / 360 * n)
    y = int((1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n)
    data, mime = fetch(profile[layer]["tiles"].format(z=z, x=x, y=y), cors=True)
    if mime != "image/png" or len(data) < 33 or data[:8] != b"\x89PNG\r\n\x1a\n" or data[12:16] != b"IHDR":
        raise ValueError("not a PNG tile")
    w, h = struct.unpack(">II", data[16:24])
    if (w, h) != (profile["tileSize"], profile["tileSize"]):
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
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--candidate", nargs=4, metavar=("CAPABILITIES", "COLOUR_ID", "GREY_ID", "MATRIX_SET"),
                        help="check an announced REST service without modifying the app")
    args = parser.parse_args()
    try:
        profile = check_caps(args.candidate)
    except Exception as exc:
        print(json.dumps({"check": "capabilities", "outcome": "failed", "error": type(exc).__name__,
                          "reason": str(exc)[:160] if isinstance(exc, ValueError) else "request or parser failed"}))
        return 1
    checks = [
        ("national overview", lambda:tile(profile, 15,65,5,"topo","Norway overview")),
        ("rural", lambda:tile(profile, 8.6,61.5,12,"topo","Jotunheimen")),
        ("Oslo", lambda:tile(profile, 10.7522,59.9139,14,"topo","Oslo")),
        ("Bergen", lambda:tile(profile, 5.3221,60.393,14,"topo","Bergen")),
        ("Tromsø", lambda:tile(profile, 18.9553,69.6492,14,"topo","Tromsø")),
        ("grey", lambda:tile(profile, 6.154,62.4722,14,"topograatone","Ålesund")),
        ("Trondheim", lambda: tile(profile, 10.321258, 63.353546, 17, "topo", "Trondheim")),
        ("Lillestrøm", lambda: tile(profile, 11.0496, 59.9556, 17, "topograatone", "Lillestrøm")),
        ("Vadsø", lambda: tile(profile, 29.75165, 70.07304, profile["maxZoom"], "topo", "Vadsø")),
    ]
    if not args.candidate:
        checks.extend([("search", query), ("nearby", nearby)])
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
