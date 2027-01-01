"""Create one .gcparcel reference from municipal Geonorge distributions.

Requires Python 3.11+ and GDAL Python bindings with OpenFileGDB, PROJ and GEOS.
--catalog lists municipal availability. --plan shows the inputs before download.
Use --download DIR once to populate a new cache. --from-snapshot DIR
rebuilds offline from the verified cache. Keep data outside source control.
Bounded to one municipality. Adjacent municipalities are not included.
Only the source boundary lines represent cadastral edges. Clipped parcel
polygons support point selection and must never be stroked as boundaries.
"""
import argparse
from collections import Counter
from datetime import date, datetime, timezone
from email.utils import parsedate_to_datetime
import gzip
import hashlib
from http.client import HTTPException
import json
import math
import os
from pathlib import Path
import re
import tempfile
from urllib.request import HTTPRedirectHandler, build_opener
import xml.etree.ElementTree as ET
import zipfile

from osgeo import gdal, ogr, osr

gdal.UseExceptions()
BASE = 'https://nedlasting.geonorge.no/geonorge/'
SOURCES = {
    'parcels': ('Basisdata', 'MatrikkelenEiendomskartTeig', 'FGDB', '74340c24-1c8a-4454-b813-bfe498e80f16'),
    'addresses': ('Basisdata', 'MatrikkelenAdresse', 'FGDB', 'f7df7a18-b30f-4745-bd64-d0863812350c'),
    'buildings': ('Basisdata', 'MatrikkelenBygning', 'FGDB', '24d7e9d1-87f6-45a0-b38e-3447f8d7f9a1'),
    'roads': ('Samferdsel', 'NVDB-VegnettPluss', 'GML', '97e6a869-8dd4-4379-bf39-f7d7dbf94863'),
}
MIB = 1024 * 1024
MAX_FILE = 128 * MIB
MAX_GEOJSON = 18 * MIB
MAX_GZIP = 10 * MIB
MAX_HEADER = 24 * 1024
MAX_FEATURES = 40000
KINDS = ('parcel', 'boundary', 'helper', 'address', 'cadastralAddress', 'building', 'road')


class DirectOnly(HTTPRedirectHandler):
    def redirect_request(self, *args):
        raise ValueError('Unexpected Geonorge redirect')


def get(url):
    return build_opener(DirectOnly()).open(url, timeout=60)


def directory(key):
    group, dataset, fmt, _ = SOURCES[key]
    return f'{BASE}{group}/{dataset}/{fmt}/'


def catalog(key, html):
    """Accept exact municipal distributions, never absolute URLs or larger aggregates."""
    group, dataset, fmt, _ = SOURCES[key]
    pattern = rf'{group}_([0-9]{{4}})_([A-Za-z0-9_-]+)_(\d+)_{dataset}_{fmt}\.zip'
    result = {}
    for filename, size in re.findall(r'<a href="([^"]+)">[^\n]*?</a>[^\n]*?\s(\d+)\s*$', html, re.M):
        match = re.fullmatch(pattern, filename)
        if not match or match[1] == '0000':
            continue
        number, name, crs = match.groups()
        if crs not in (('5973',) if key == 'roads' else ('25832', '25833', '25835')):
            continue
        row = result.setdefault(number, {})
        if crs in row:
            raise ValueError(f'Duplicate municipal source {number} {crs}')
        row[crs] = dict(name=name, filename=filename, size=int(size), epsg=int(crs))
    if not result:
        raise ValueError(f'No valid municipal rows in {key} catalogue')
    return result


def discover(number):
    indexes = {}
    for key in SOURCES:
        with get(directory(key)) as response:
            listing = response.read(MIB + 1)
            if response.status != 200 or len(listing) > MIB:
                raise ValueError('Unexpected catalogue response')
            indexes[key] = catalog(key, listing.decode('utf-8'))
    if number is None:
        return {k: {n: sorted(epsgs) for n, epsgs in index.items()} for k, index in indexes.items()}
    result = {}
    for key, index in indexes.items():
        options = index.get(number, {})
        if number == '2100' and key == 'roads' and not options:
            continue  # Longyearbyen has no NVDB-VegnettPluss municipal file.
        selected = next((options[c] for c in ('25832', '25835', '25833', '5973') if c in options), None)
        if not selected or not 0 < selected['size'] <= MAX_FILE:
            raise ValueError(f'No supported municipal {key} file for {number} within 128 MiB')
        result[key] = {**selected, 'url': directory(key) + selected['filename'],
                       'catalogId': SOURCES[key][-1]}
    return result


def digest(path):
    with path.open('rb') as fp:
        return hashlib.file_digest(fp, 'sha256').hexdigest()


def verify_archive(path, source):
    if not 0 < path.stat().st_size == source['size'] <= MAX_FILE or digest(path) != source['sha256']:
        raise ValueError(f'{path.name} failed length or SHA-256 check')
    with zipfile.ZipFile(path) as archive:
        files = archive.infolist()
        if len(files) > 400 or sum(f.file_size for f in files) > 768 * MIB:
            raise ValueError('Archive exceeds source budget')
        if archive.testzip() is not None:
            raise ValueError('Invalid archive CRC')


def download(path, source):
    part = path.with_suffix('.part')
    size = source['size']
    if not 0 < size <= MAX_FILE:
        raise ValueError('Source exceeds the per-file budget')
    with get(source['url']) as response, part.open('xb') as dest:
        if response.status != 200 or int(response.headers.get('Content-Length', size)) != size:
            raise ValueError('Source status or length changed. Check the listing again.')
        while block := response.read(256 * 1024):
            if dest.tell() + len(block) > size:
                raise ValueError('Download exceeds planned length')
            dest.write(block)
        if dest.tell() != size:
            raise ValueError('Incomplete source download')
        source.update(published=parsedate_to_datetime(response.headers['Last-Modified']).isoformat(),
                      downloaded=datetime.now(timezone.utc).isoformat())
    source['sha256'] = digest(part)
    part.rename(path)


def acquire(folder, number):
    sources = discover(number)
    folder.mkdir(mode=0o700)
    for key, source in sources.items():
        download(folder / f'{key}.zip', source)
    # No cache descriptor is written for a partial acquisition.
    with (folder / 'sources.json').open('x', encoding='utf-8') as f:
        json.dump(dict(municipality=number, sources=sources), f, indent=2)


def verified_sources(folder, number):
    with (folder / 'sources.json').open('rb') as f:
        raw = f.read(MAX_HEADER + 1)
    if len(raw) > MAX_HEADER:
        raise ValueError('Oversized cache descriptor')
    snapshot = json.loads(raw.decode('utf-8'))
    sources = snapshot['sources']
    expected = set(SOURCES)
    if number == '2100' and 'roads' not in sources:
        expected.remove('roads')
    if snapshot['municipality'] != number or not isinstance(sources, dict) or set(sources) != expected:
        raise ValueError('Wrong municipality or missing source')
    for key, source in sources.items():
        label = f'<a href="{source["filename"]}"></a> {source["size"]}'
        row = catalog(key, label)[number][str(source['epsg'])]
        row.update(url=directory(key) + row['filename'], catalogId=SOURCES[key][-1])
        if (set(source) != set(row) | {'published', 'downloaded', 'sha256'} or
                any(source[k] != v for k, v in row.items())):
            raise ValueError('Source identity mismatch')
        for field in ('published', 'downloaded'):
            if datetime.fromisoformat(source[field]).tzinfo is None:
                raise ValueError('Missing timestamp zone')
        verify_archive(folder / f'{key}.zip', source)
    return sources


def srs(epsg):
    ref = osr.SpatialReference()
    ref.ImportFromEPSG(epsg)
    ref.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
    return ref


def project_bounds(bounds, epsg):
    return osr.CoordinateTransformation(srs(4326), srs(epsg)).TransformBounds(*bounds, 21)


def coverage(center, width, bounds):
    if center:
        lon, lat = center
        if not 57 <= lat <= 81.5:
            raise ValueError('Expected Norwegian latitude')
        dy = width / (2 * 111320)
        dx = dy / math.cos(math.radians(lat))
        bounds = (lon - dx, lat - dy, lon + dx, lat + dy)
    w, s, e, n = [round(v, 8) for v in bounds]
    if not (3 <= w < e <= 36 and 57 <= s < n <= 81.5 and
            max(n - s, (e - w) * math.cos(math.radians(s))) * 111320 <= 3100):
        raise ValueError('Expected a Norwegian bounding box up to about 3 km across')
    return w, s, e, n


def as_day(raw):
    return date.fromisoformat(raw[:10].replace('/', '-')).isoformat() if raw else None


EDGE = 'teiggrenseid uuidteiggrense noyaktighetsklasse omtvistet noyaktighet malemetode administrativgrense'
ADMINISTRATIVE = {'Kommunegrense', 'Fylkesgrense', 'Riksgrense', 'LandsdelGrense', 'Territorialgrense'}
FIELDS = {
    'teig': ('teigid uuidteig kommunenummer matrikkelnummertekst noyaktighetsklasseteig '
             'arealmerknadtekst tvist teigmedflerematrikkelenheter'),
    'eiendomsgrense': EDGE,
    'hjelpelinje': EDGE + ' hjelpelinjetype',
    'vegadresse': 'adresseid uuidadresse kommunenummer adressenavn nummer bokstav stedfestingverifisert',
    'matrikkeladresse': 'adresseid uuidadresse kommunenummer adressetekstutenadressetilleggsnavn stedfestingverifisert',
    'bygning': 'bygningid uuidbygning kommunenummer bygningsnummer bygningsstatus bygningstype stedfestingverifisert',
}


def flag(v):
    if v not in (0, 1):
        raise ValueError('Unexpected cadastral flag')
    return bool(v)


def address_position(v):
    # Both FGDB address layers use -1 for true in the sampled downloads.
    # Building records and parcel flags use a different convention.
    if v is None:
        return None
    return flag(1 if v == -1 else v)


def properties(layer, f):
    if layer == 'teig':
        return dict(kind='parcel', sourceId=f['teigid'], uuid=f['uuidteig'],
                    municipality=f['kommunenummer'], number=f['matrikkelnummertekst'],
                    quality=f['noyaktighetsklasseteig'], note=f['arealmerknadtekst'],
                    disputed=flag(f['tvist']), multiple=flag(f['teigmedflerematrikkelenheter']))
    if layer == 'vegadresse':
        letter = f['bokstav'] or ''
        if (letter and not (len(letter) == 1 and letter.isalpha())) or not str(f['nummer']).isdigit():
            raise ValueError('Malformed street number')
        return dict(kind='address', sourceId=f['adresseid'], uuid=f['uuidadresse'],
                    street=f['adressenavn'], house=str(f['nummer']) + letter,
                    positionVerified=address_position(f['stedfestingverifisert']))
    if layer == 'matrikkeladresse':
        # Keep Kartverket's own notation, including any lease and subnumber.
        label = f['adressetekstutenadressetilleggsnavn']
        if not isinstance(label, str) or not re.fullmatch(r'[0-9]+/[0-9]+(?:/[0-9]+)?(?:-[0-9]+)?', label):
            raise ValueError('Malformed cadastral address')
        return dict(kind='cadastralAddress', sourceId=f['adresseid'], uuid=f['uuidadresse'],
                    label=label, positionVerified=address_position(f['stedfestingverifisert']))
    if layer == 'bygning':
        return dict(kind='building', sourceId=f['bygningid'], uuid=f['uuidbygning'],
                    number=str(f['bygningsnummer']), status=f['bygningsstatus'],
                    buildingType=str(f['bygningstype']), positionVerified=flag(f['stedfestingverifisert']))
    helper = layer == 'hjelpelinje'
    accuracy = f['noyaktighet']
    limit = f['administrativgrense']
    if limit in (None, 'IkkeAdmGrense'):
        limit = None
    elif limit not in ADMINISTRATIVE:
        raise ValueError('Unknown administrative line code')
    return dict(kind='helper' if helper else 'boundary', sourceId=f['teiggrenseid'],
                uuid=f['uuidteiggrense'], quality=f['noyaktighetsklasse'],
                disputed=flag(f['omtvistet']), helperType=f['hjelpelinjetype'] if helper else None,
                accuracyCm=accuracy if accuracy != 9999 else None, administrative=limit,
                method=str(f['malemetode']) if f['malemetode'] is not None else None)


def from_gdb(path, source, layers, bounds, number):
    epsg = source['epsg']
    name = Path(source['filename']).stem + '.gdb'
    ds = gdal.OpenEx(f'/vsizip/{path.resolve()}/{name}', gdal.OF_VECTOR,
                     allowed_drivers=['OpenFileGDB'])
    transform = osr.CoordinateTransformation(srs(epsg), srs(4326))
    for layer in layers:
        rows = ds.GetLayerByName(layer)
        # Empty address types can be absent from a municipal distribution.
        if rows is None and layer == 'matrikkeladresse' and ds.GetLayerByName('vegadresse') is not None:
            continue
        if rows is None and layer == 'vegadresse' and ds.GetLayerByName('matrikkeladresse') is not None:
            continue
        if rows is None or not rows.GetSpatialRef() or rows.GetSpatialRef().GetAuthorityCode(None) != str(epsg):
            raise ValueError(f'Missing layer or unexpected CRS for {layer}')
        rows.SetSpatialFilterRect(*project_bounds(bounds, epsg))
        names = FIELDS[layer]
        indices = {name: rows.GetLayerDefn().GetFieldIndex(name)
                   for name in (names + ' oppdateringsdato datauttaksdato').split()}
        if min(indices.values()) < 0:
            raise ValueError('Unexpected FGDB schema')
        for feature in rows:
            f = {name: feature.GetField(idx) for name, idx in indices.items()}
            if f.get('kommunenummer', number) != number:
                raise ValueError('Wrong municipality in source')
            p = properties(layer, f)
            p.update(updated=as_day(f['oppdateringsdato']), extracted=as_day(f['datauttaksdato']))
            source_geometry = feature.GetGeometryRef()
            if source_geometry is None:
                raise ValueError('Missing geometry')
            geom = source_geometry.GetLinearGeometry()
            geom.FlattenTo2D()
            if geom.Transform(transform) != 0:
                raise ValueError('Projection failed')
            yield geom, p


def roads(path, number, bounds):
    """Read only road centre lines. EPSG:5973 combines 25833 and NN2000 height."""
    ns = {'a': 'https://skjema.geonorge.no/SOSI/produktspesifikasjon/NVDBVegnettPluss/1.1',
          'g': 'http://www.opengis.net/gml/3.2', 'w': 'http://www.opengis.net/wfs/2.0'}
    west, south, east, north = project_bounds(bounds, 25833)
    transform = osr.CoordinateTransformation(srs(25833), srs(4326))
    with zipfile.ZipFile(path) as archive, archive.open(number + 'NVDBVegnettPluss.gml') as stream:
        parser = ET.XMLPullParser(events=('start', 'end'))
        root, prev, saw_road = None, b'', False
        while block := stream.read(65536):
            if b'<!' in prev + block or b'\0' in block:
                raise ValueError('Unexpected road XML declaration or encoding')
            prev = block[-1:]
            parser.feed(block)
            for event, element in parser.read_events():
                if root is None:
                    root = element
                    if root.tag != '{' + ns['w'] + '}FeatureCollection':
                        raise ValueError('Unexpected road collection')
                    stamp = as_day(root.attrib['timeStamp'])
                if event != 'end' or element.tag != '{' + ns['w'] + '}member':
                    continue
                row = element.find('a:Veglenke', ns)
                root.clear()
                if row is None:
                    continue
                saw_road = True
                line = row.find('a:senterlinje/g:LineString', ns)
                if (line is None or line.get('srsDimension') != '3' or
                        line.get('srsName') != 'http://www.opengis.net/def/crs/EPSG/0/5973'):
                    raise ValueError('Unexpected road geometry or CRS')
                xyz = list(map(float, line.findtext('g:posList', namespaces=ns).split()))
                if len(xyz) < 6 or len(xyz) % 3 or not all(map(math.isfinite, xyz)):
                    raise ValueError('Malformed road coordinates')
                xs, ys = xyz[0::3], xyz[1::3]
                if max(xs) < west or min(xs) > east or max(ys) < south or min(ys) > north:
                    continue
                geom = ogr.Geometry(ogr.wkbLineString)
                for x, y in zip(xs, ys):
                    geom.AddPoint_2D(x, y)
                if geom.Transform(transform) != 0:
                    raise ValueError('Road projection failed')
                p = dict(kind='road', sourceId=row.findtext('a:nvdbId', namespaces=ns),
                         uuid=row.findtext('.//a:lokalId', namespaces=ns), extracted=stamp,
                         updated=as_day(row.findtext('a:oppdateringsdato', namespaces=ns)),
                         street=row.findtext('.//a:adressenavn', namespaces=ns),
                         roadType=row.findtext('a:typeVeg', namespaces=ns))
                yield geom, p
        parser.close()
        if not saw_road:
            raise ValueError('No Veglenke features found in the municipal road file')


def geometry(geom, bounds, clip):
    w, s, e, n = bounds
    x1, x2, y1, y2 = geom.GetEnvelope()
    if not (w <= x1 and s <= y1 and x2 <= e and y2 <= n):
        original = geom.GetDimension()
        geom = geom.Intersection(clip)
        if geom.IsEmpty() or geom.GetDimension() != original:
            return None
        # A line or area can touch the box at a point as well as crossing it.
        if geom.GetGeometryName() == 'GEOMETRYCOLLECTION':
            multi = ogr.Geometry(ogr.wkbMultiPolygon if original == 2 else ogr.wkbMultiLineString)
            for part in geom:
                if part.GetDimension() == original:
                    multi.AddGeometry(part)
            geom = multi
    data = json.loads(geom.ExportToJson(['COORDINATE_PRECISION=8']))
    if data['type'] in ('MultiPolygon', 'MultiLineString') and len(data['coordinates']) == 1:
        data = dict(type=data['type'][5:], coordinates=data['coordinates'][0])
    if data['type'] in ('Polygon', 'MultiPolygon'):
        for rings in ([data['coordinates']] if data['type'] == 'Polygon' else data['coordinates']):
            for i, ring in enumerate(rings):
                area2 = sum((a[0] - b[0]) * (a[1] + b[1]) for a, b in zip(ring, ring[1:]))
                if (area2 < 0) == (i == 0):  # RFC 7946 exterior rings run counterclockwise
                    ring.reverse()
    # Check topology after rounding, as in the delivered file.
    rounded = ogr.CreateGeometryFromJson(json.dumps(data, allow_nan=False))
    if rounded is None or rounded.IsEmpty() or not rounded.IsValid():
        raise ValueError('Invalid clipped geometry')
    return data


def fields(p):
    kind = p['kind']
    required = {
        'parcel': ('number', 'municipality'), 'boundary': (), 'helper': ('helperType',),
        'address': ('street', 'house'), 'cadastralAddress': ('label',),
        'building': ('number', 'status', 'buildingType'),
        'road': ('roadType',),
    }
    keys = ('sourceId', 'uuid', 'extracted') + required[kind]
    if kind != 'road':
        keys += ('updated',)
    if not all(p.get(k) for k in keys):
        raise ValueError(f'Missing {kind} source attributes')
    p['sourceId'] = str(p['sourceId'])
    pattern = r'[0-9]{1,20}_[0-9]{1,20}' if kind == 'road' else r'[0-9]{1,20}'
    if not re.fullmatch(pattern, p['sourceId']):
        raise ValueError('Malformed source ID')
    if not re.fullmatch(r'[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}', p['uuid'], re.I):
        raise ValueError('Malformed UUID')
    if kind == 'building' and not (p['number'].isdigit() and p['buildingType'].isdigit()):
        raise ValueError('Malformed building number or type')
    if p.get('accuracyCm') is not None and not 0 <= p['accuracyCm'] < 2**31:
        raise ValueError('Invalid segment accuracy')
    result = {k: v for k, v in p.items() if v is not None and v != ''}
    for v in result.values():
        if isinstance(v, str) and (not v.strip() or len(v.encode('utf-16-le')) > 512 or
                                   re.search(r'[\x00-\x1f\x7f]', v)):
            raise ValueError('Invalid or oversized label')
    return result


def compact(obj):
    return json.dumps(obj, ensure_ascii=False, separators=(',', ':'), allow_nan=False).encode('utf-8')


def encode(number, bounds, data, sources):
    if len(data) > MAX_FEATURES:
        raise ValueError('Too many features. Choose a smaller area.')
    ids = [(f['properties']['kind'], f['properties']['sourceId']) for f in data]
    if len(set(ids)) != len(ids):
        raise ValueError('Duplicate source IDs')
    counts = Counter(dict.fromkeys(KINDS, 0))
    counts.update(kind for kind, _ in ids)
    # An area may fit inside a large teig without touching any source
    # boundary. Still require the complete input tables and a real parcel.
    if not counts['parcel']:
        raise ValueError('No parcel records. Check the municipality and bounds.')
    raw = compact(dict(type='FeatureCollection', bbox=bounds, features=data))
    if len(raw) > MAX_GEOJSON:
        raise ValueError('Large GeoJSON. Choose a smaller area.')
    packed = gzip.compress(raw, compresslevel=6, mtime=0)
    if len(packed) > MAX_GZIP:
        raise ValueError('Large compressed file. Choose a smaller area.')
    w, s, e, n = bounds
    credit = '© Kartverket' + (' · NVDB © Statens vegvesen / Kartverket' if 'roads' in sources else '')
    header = compact(dict(version=1, kind='parcel', format='geojson-gzip', municipality=number,
                          bounds=bounds, center=[round((w+e)/2, 8), round((s+n)/2, 8)], counts=counts,
                          credit=credit, licence='CC BY 4.0', unavailable=sorted(set(SOURCES) - set(sources)),
                          sources=sources, gdal=gdal.VersionInfo('RELEASE_NAME'),
                          filename='parcels.geojson.gz', size=len(packed), uncompressedSize=len(raw),
                          sha256=hashlib.sha256(packed).hexdigest()))
    if len(header) > MAX_HEADER:
        raise ValueError('Oversized package manifest')
    return header, packed


def publish(path, header, packed):
    # A reader only sees a complete file. Never replace another package.
    with tempfile.TemporaryDirectory(dir=path.parent, prefix='.gcparcel-') as tmp:
        part = Path(tmp) / 'payload.part'
        with part.open('xb') as dest:
            part.chmod(0o600)
            dest.write(header + b'\n')
            dest.write(hashlib.sha256(header).digest())
            dest.write(packed)
            dest.flush()
            os.fsync(dest.fileno())
        os.link(part, path)


def build(folder, number, bounds, output):
    sources = verified_sources(folder, number)
    w, s, e, n = bounds
    clip = ogr.CreateGeometryFromWkt(f'POLYGON(({w} {s},{e} {s},{e} {n},{w} {n},{w} {s}))')
    data = []
    for key, layers in [('parcels', ['teig', 'eiendomsgrense', 'hjelpelinje']),
                        ('addresses', ['vegadresse', 'matrikkeladresse']),
                        ('buildings', ['bygning']), ('roads', [])]:
        path = folder / f'{key}.zip'
        if key not in sources:
            continue
        source = sources[key]
        rows = from_gdb(path, source, layers, bounds, number) if layers else roads(path, number, bounds)
        dates = set()
        for geom, p in rows:
            geo = geometry(geom, bounds, clip)
            if not geo:
                continue
            expected = ('Point',) if key in ('addresses', 'buildings') else (
                ('Polygon', 'MultiPolygon') if p['kind'] == 'parcel' else ('LineString', 'MultiLineString'))
            if geo['type'] not in expected:
                raise ValueError('Unexpected geometry type')
            data.append(dict(type='Feature', properties=fields(p), geometry=geo))
            dates.add(p['extracted'])
            if len(data) > MAX_FEATURES:
                raise ValueError('Too many features. Choose a smaller area.')
        source['collectionDates' if key == 'roads' else 'extractionDates'] = sorted(dates)
    data.sort(key=lambda f: (f['properties']['kind'], f['properties']['sourceId']))
    header, packed = encode(number, bounds, data, sources)
    publish(output, header, packed)
    return json.loads(header)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--municipality', help='four digits, preserving leading zeros')
    mode = parser.add_mutually_exclusive_group(required=True)
    mode.add_argument('--catalog', action='store_true', help='list source IDs and CRSs')
    mode.add_argument('--plan', action='store_true', help='preview files and sizes without downloading ZIPs')
    mode.add_argument('--download', type=Path, metavar='DIR', help='use a new municipal cache directory')
    mode.add_argument('--from-snapshot', type=Path, metavar='DIR', help='offline, use an existing cache')
    area = parser.add_mutually_exclusive_group()
    area.add_argument('--bbox', nargs=4, type=float, metavar=('W', 'S', 'E', 'N'))
    area.add_argument('--center', nargs=2, type=float, metavar=('LON', 'LAT'))
    parser.add_argument('--width', type=int, default=1800, help='metres across at --center, default 1800')
    parser.add_argument('--out', type=Path, help='new .gcparcel file outside Git')
    args = parser.parse_args()
    try:
        if args.catalog:
            print(json.dumps(discover(None)))
            return
        number = args.municipality
        if not re.fullmatch('[0-9]{4}', number or '') or number == '0000':
            parser.error('Expected --municipality 0001–9999')
        if args.plan:
            print(json.dumps(discover(number), indent=2))
            return
        if not args.out or args.out.suffix != '.gcparcel' or not (args.center or args.bbox):
            parser.error('Supply --out FILE.gcparcel and either --bbox or --center')
        bounds = coverage(args.center, args.width, args.bbox)
        folder = args.download or args.from_snapshot
        for path in (args.out, folder):
            if any((parent / '.git').exists() for parent in path.resolve().parents):
                parser.error('Keep private data outside Git')
        if args.out.exists() or not args.out.parent.is_dir():
            parser.error('Choose a new file in an existing directory')
        if args.download:
            acquire(folder, number)
        result = build(folder, number, bounds, args.out)
        print(json.dumps({k: result[k] for k in ('municipality', 'counts', 'size', 'sha256')}))
    except (OSError, ValueError, KeyError, TypeError, RuntimeError, HTTPException,
            zipfile.BadZipFile, ET.ParseError) as error:
        parser.error(str(error))


if __name__ == '__main__':
    main()
