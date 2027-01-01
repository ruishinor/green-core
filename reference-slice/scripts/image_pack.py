"""Write a single offline .gcimage using Python 3.11+, GDAL 3.10+ and Pillow with WebP.

local reads one trusted RGB(A) GeoTIFF with embedded CRS and affine transform.
oam reads only the fixed Kvithamar window from a pinned public COG.
No arbitrary URLs. Keep outputs outside the repository.
"""
import argparse
from datetime import date, datetime, timezone
from hashlib import sha256
from io import BytesIO
import json
import math
import os
import re
from pathlib import Path
import tempfile
from urllib.request import HTTPRedirectHandler, Request, build_opener

from osgeo import gdal, osr
from PIL import Image, ImageStat

gdal.UseExceptions()
N = 2048
MAX_BYTES = 16 * 1024 * 1024
R = 6378137
# OAM acquisition days in Europe/Oslo, upload days in UTC. The measurements
# are catalogue GSDs, not measured registration quality or output resolution.
CATALOG = json.loads((Path(__file__).resolve().parents[1]
                      / "apps/web/src/reference-data/kvithamar.json").read_text(encoding="utf-8"))
OAM = CATALOG["sources"]


def square(center, metres):
    """Same spherical Web Mercator window as reference/area.ts."""
    lon, lat = center
    if not (-180 < lon < 180 and -85 < lat < 85 and 100 <= metres <= 2048):
        raise ValueError("Expected WGS84 longitude, latitude and a width of 100–2048 metres")
    x, y = R * math.radians(lon), R * math.asinh(math.tan(math.radians(lat)))
    d = metres / (2 * math.cos(math.radians(lat)))
    bbox = (x - d, y - d, x + d, y + d)
    bounds = [math.degrees(v / R if i % 2 == 0 else math.atan(math.sinh(v / R)))
              for i, v in enumerate(bbox)]
    if bounds[0] <= -180 or bounds[2] >= 180 or bounds[1] <= -85 or bounds[3] >= 85:
        raise ValueError("Window exceeds the map extent")
    return bbox, bounds


def check_date(value, year_ok=False):
    if year_ok and re.fullmatch(r"[0-9]{4}[–-][0-9]{4}", value):
        first, last = value[:4], value[-4:]
        if not "0000" < first < last <= str(datetime.now(timezone.utc).year):
            raise ValueError("Expected an increasing capture year range ending no later than this year")
        return first + "–" + last
    day = date.fromisoformat(value + "-01-01" if year_ok and len(value) == 4 else value)
    if value not in (day.isoformat(), day.isoformat()[:4]) or day > datetime.now(timezone.utc).date():
        raise ValueError("Expected a real capture year or ISO date, no later than today")
    return value


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def remote_source(provenance, record):
    url = provenance["uri"]
    req = Request(url, headers={"Range": "bytes=0-1023"})
    with build_opener(NoRedirect()).open(req, timeout=15) as r:
        if (r.status != 206 or r.headers.get("Content-Range") != f'bytes 0-1023/{record["size"]}'
                or r.headers.get("ETag") != f'"{record["etag"]}"' or len(r.read(1025)) != 1024):
            raise ValueError("Source changed or byte ranges unavailable")
    return "/vsicurl/" + url


def warp(source, bbox):
    with gdal.OpenEx(source, gdal.OF_RASTER, allowed_drivers=["GTiff"],
                     open_options=["GEOREF_SOURCES=INTERNAL"]) as src:
        crs, transform = src.GetSpatialRef(), src.GetGeoTransform(can_return_null=True)
        if (not crs or not (crs.IsGeographic() or crs.IsProjected()) or transform is None
                or not all(map(math.isfinite, transform)) or not gdal.InvGeoTransform(transform)):
            raise ValueError("Expected a GeoTIFF with embedded CRS and affine georeferencing")
        rgb = [gdal.GCI_RedBand, gdal.GCI_GreenBand, gdal.GCI_BlueBand]
        bands = [src.GetRasterBand(i + 1) for i in range(src.RasterCount)]
        if ([b.GetColorInterpretation() for b in bands] not in (rgb, rgb + [gdal.GCI_AlphaBand])
                or any(b.DataType != gdal.GDT_Byte for b in bands)):
            raise ValueError("Use an eight-bit RGB or RGBA GeoTIFF")
        # GDAL Warp can choose the alpha channel and ignore an independent
        # validity mask, including a missing centre. The ordinary RGBA mask
        # is the alpha band itself and carries both flags.
        flags = bands[0].GetMaskFlags()
        if len(bands) == 4 and flags & gdal.GMF_PER_DATASET and not flags & gdal.GMF_ALPHA:
            raise ValueError("Combine the dataset mask and alpha into a single coverage channel")
        with gdal.Warp("", src, format="MEM", dstSRS="EPSG:3857", outputBounds=bbox,
                       width=N, height=N, dstAlpha=True, errorThreshold=0, copyMetadata=False,
                       transformerOptions=["SRC_METHOD=GEOTRANSFORM"],
                       warpMemoryLimit=64, resampleAlg="bilinear", overviewLevel="AUTO") as dst:
            if dst.RasterCount != 4:
                raise ValueError("Unexpected output bands")
            raster = dst.ReadRaster(buf_pixel_space=4, buf_line_space=4*N, buf_band_space=1)
    return Image.frombytes("RGBA", (N, N), bytes(raster))


def coverage(image):
    alpha = image.getchannel("A")
    opaque = alpha.histogram()[255]
    if opaque < N*N // 2 or alpha.getpixel((N//2, N//2)) != 255:
        raise ValueError("Choose a covered centre with at least half the window opaque")
    mask = alpha.point([0]*255 + [255])
    if max(ImageStat.Stat(image.convert("RGB"), mask).stddev) < 2:
        raise ValueError("Blank or near-uniform image")
    return opaque < N*N


def webp(source, bbox):
    image = warp(source, bbox)
    coverage(image)
    output = BytesIO()
    image.save(output, format="WEBP", quality=87, method=5)
    return output.getvalue()


def publish(output, metadata, data):
    if len(data) > MAX_BYTES:
        raise ValueError("Image exceeds 16 MiB")
    with Image.open(BytesIO(data), formats=["WEBP"]) as image:
        if image.size != (N, N) or image.n_frames != 1:
            raise ValueError("Expected one static 2048 px WebP")
        gaps = coverage(image.convert("RGBA"))
    now = datetime.now(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")
    header = dict(version=1, kind="orthophoto", crs="EPSG:3857", width=N, height=N, gaps=gaps,
                  **metadata, generatedAt=now, size=len(data), sha256=sha256(data).hexdigest())
    line = json.dumps(header, separators=(",", ":"), ensure_ascii=False, allow_nan=False).encode()
    if len(line) > 16384:
        raise ValueError("Header exceeds 16 KiB")
    # No final filename until both parts are written. link fails on existing names.
    with tempfile.NamedTemporaryFile(dir=output.parent) as tmp:
        tmp.write(line + b"\n")
        tmp.write(sha256(line).digest())
        tmp.write(data)
        tmp.flush()
        os.fsync(tmp.fileno())
        os.link(tmp.name, output)
    return header


def build(a):
    output = a.output
    if any((parent / ".git").exists() for parent in output.resolve().parents):
        raise ValueError("Keep private map files outside Git")
    if output.suffix != ".gcimage" or not output.parent.is_dir() or os.path.lexists(output):
        raise ValueError("Choose a new .gcimage name in an existing directory")
    if a.mode == "oam":
        record = OAM[a.year]
        center, metres = CATALOG["center"], CATALOG["metres"]
        prov = dict(type="oam", item=record["item"],
                    uri="https://oin-hotosm-temp.s3.us-east-1.amazonaws.com/" + record["path"],
                    catalog="https://api.openaerialmap.org/meta/" + record["item"])
        info = dict(provenance=prov, sourceMetres=record["gsd"], captured=record["captured"],
                    metadataDate=record["uploaded"], credit=record["provider"] + " / OpenAerialMap · CC-BY 4.0")
    else:
        center, metres = a.center, a.metres
        captured = check_date(a.captured, year_ok=True)
        if a.metadata_date is not None:
            check_date(a.metadata_date)
        if a.source_metres is not None and not 0 < a.source_metres < math.inf:
            raise ValueError("Expected positive source sampling in metres")
        credit = a.credit.strip()
        if not (1 <= len(credit) <= 160 and credit.isprintable()) or any(c in credit for c in "<>\\/"):
            raise ValueError("Use a short plain credit without paths or links")
        info = dict(provenance=dict(type="local"), sourceMetres=a.source_metres,
                    captured=captured, metadataDate=a.metadata_date, credit=credit)
    bbox, bounds = square(center, metres)
    settings = dict(GDAL_DISABLE_READDIR_ON_OPEN="EMPTY_DIR", GDAL_PAM_ENABLED="NO",
                    GDAL_NUM_THREADS="1", GDAL_HTTP_NETRC="NO", GDAL_HTTP_MAX_RETRY="0",
                    GDAL_HTTP_CONNECTTIMEOUT="10", GDAL_HTTP_TIMEOUT="30",
                    CPL_VSIL_CURL_ALLOWED_EXTENSIONS=".tif")
    if a.mode == "local":
        if not a.input.is_file():
            raise ValueError("Choose a regular local GeoTIFF")
        selected = a.input.resolve(strict=True)
        # GDAL is deliberately restricted to the given file. Do not silently
        # discard an adjacent external coverage mask or auxiliary metadata.
        for path in {a.input, selected}:
            for suffix in (".msk", ".MSK", ".aux.xml", ".AUX.XML"):
                if os.path.lexists(str(path) + suffix):
                    raise ValueError("Embed the coverage mask and source metadata in a standalone GeoTIFF")
        source = str(selected)
    else:
        source = remote_source(prov, record)
        settings["GDAL_HTTP_HEADERS"] = f'If-Match: "{record["etag"]}"'
    with gdal.config_options(settings):
        data = webp(source, bbox)
    return publish(output, dict(**info, center=center, bounds=bounds, groundMetres=metres), data)


def cli():
    p = argparse.ArgumentParser(description=__doc__)
    modes = p.add_subparsers(dest="mode", required=True)
    local = modes.add_parser("local", help="Read one trusted local GeoTIFF")
    local.add_argument("input", type=Path)
    local.add_argument("--center", nargs=2, type=float, metavar=("LON", "LAT"), required=True)
    local.add_argument("--metres", type=int, required=True, help="Ground width 100–2048 m at centre")
    local.add_argument("--captured", required=True, help="YYYY, YYYY-YYYY or YYYY-MM-DD")
    local.add_argument("--credit", required=True, help="Source credit, 1–160 printable characters, no paths")
    local.add_argument("--metadata-date", help="Source record date YYYY-MM-DD, if known")
    local.add_argument("--source-metres", type=float, help="Reported source metres per pixel, if known")
    oam = modes.add_parser("oam", help="Fetch a fixed Kvithamar crop")
    oam.add_argument("year", choices=OAM)
    for parser in (local, oam):
        parser.add_argument("output", type=Path)
    return p


if __name__ == "__main__":
    parser = cli()
    args = parser.parse_args()
    osr.SetPROJEnableNetwork(False)
    gdal.SetCacheMax(64 * 1024 * 1024)
    try:
        header = build(args)
        print(f'Wrote {header["size"]} WebP bytes, gaps={header["gaps"]}, SHA-256 {header["sha256"]}')
    except (RuntimeError, OSError, ValueError) as error:
        parser.exit(1, f"Image unavailable. {error}\n")
