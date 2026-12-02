"""Offline qualification of a captured Geonorge public-shelter WFS response.

Output is staging data in ETRS89, not a published layer or WGS84 data.
No network requests; no user/workspace input or automatic publication.
"""
import argparse
import hashlib
import json
import math
import re
import xml.etree.ElementTree as ET
from datetime import datetime
from pathlib import Path

WFS = 'http://www.opengis.net/wfs/2.0'
GML = 'http://www.opengis.net/gml/3.2'
APP = 'http://skjema.geonorge.no/SOSI/produktspesifikasjon/TilfluktsromOffentlige/20191001'
NS = {'w': WFS, 'g': GML, 'a': APP}
SOURCE = 'https://wfs.geonorge.no/skwms1/wfs.tilfluktsrom_offentlige?'
MAX_BYTES = 8 * 1024 * 1024
MAX_ROWS = 10000


def read_capture(data):
    if not data or len(data) > MAX_BYTES:
        raise ValueError('invalid capture size')
    text = data.decode('utf-8-sig')
    if re.search(r'<!\s*(?:DOCTYPE|ENTITY)\b', text, re.I):
        raise ValueError('XML declarations are not permitted')
    root = ET.fromstring(text)
    if root.tag != f'{{{WFS}}}FeatureCollection' or root.get('next') or root.get('previous'):
        raise ValueError('expected one complete WFS collection')
    return root


def count(value):
    if value is None or not re.fullmatch(r'[0-9]{1,10}', value):
        raise ValueError('invalid count')
    return int(value)


def timestamp(root):
    stamp = root.get('timeStamp', '')
    value = datetime.fromisoformat(stamp.replace('Z', '+00:00'))
    if value.tzinfo is None:
        raise ValueError('capture timestamp requires a timezone')
    return stamp, value


def field(node, path, required=True):
    matches = node.findall(path, NS)
    if len(matches) > 1 or (matches and len(matches[0])):
        raise ValueError(f'non-scalar or duplicate field {path}')
    value = (matches[0].text or '').strip() if matches else ''
    if required and not value:
        raise ValueError(f'missing field {path}')
    if len(value) > 2000:
        raise ValueError(f'field too long {path}')
    return value or None


def snapshot(features, hits):
    root, hit_root = read_capture(features), read_capture(hits)
    feature_stamp, feature_time = timestamp(root)
    hit_stamp, hit_time = timestamp(hit_root)
    if abs((feature_time - hit_time).total_seconds()) > 300:
        raise ValueError('captures more than five minutes apart')
    expected = count(hit_root.get('numberMatched'))
    if not 0 < expected <= MAX_ROWS or count(hit_root.get('numberReturned')) != 0 or list(hit_root):
        raise ValueError('invalid independent hits response')
    members = root.findall('w:member', NS)
    if len(members) != expected or len(root) != expected:
        raise ValueError('member count disagrees with independent hits')
    matched, returned = root.get('numberMatched'), count(root.get('numberReturned'))
    # The retained sibling fixture explicitly exhibits unknown/0 despite members.
    # This exception requires the independent positive count and no continuation.
    anomalous = matched == 'unknown' and returned == 0
    if not anomalous and (count(matched) != expected or returned != expected):
        raise ValueError('inconsistent GetFeature counts')
    rows, ids, rooms = [], set(), set()
    for member in members:
        if len(member) != 1 or member[0].tag != f'{{{APP}}}Tilfluktsrom':
            raise ValueError('unexpected feature type')
        item = member[0]
        identity = 'a:identifikasjon/a:Identifikasjon/'
        namespace = field(item, identity + 'a:navnerom')
        local_id = field(item, identity + 'a:lokalId')
        version = field(item, identity + 'a:versjonId', False)
        room = field(item, 'a:romnr')
        if (namespace, local_id) in ids or room in rooms:
            raise ValueError('duplicate source identity or room')
        ids.add((namespace, local_id))
        rooms.add(room)
        points = item.findall('a:posisjon/g:Point', NS)
        if len(points) != 1 or points[0].get('srsName') != 'urn:ogc:def:crs:EPSG::4258':
            raise ValueError('unexpected point CRS')
        parts = field(points[0], 'g:pos').split()
        if len(parts) != 2 or not all(re.fullmatch(r'[+-]?(?:[0-9]+(?:\.[0-9]+)?|\.[0-9]+)', p) for p in parts):
            raise ValueError('invalid position')
        lat, lon = map(float, parts)
        if not all(map(math.isfinite, (lat, lon))) or abs(lat) > 90 or abs(lon) > 180:
            raise ValueError('position out of bounds')
        places = field(item, 'a:plasser', False)
        rows.append({'namespace': namespace, 'id': local_id, 'version': version, 'room': room,
                     'position': [lon, lat], 'places': None if places is None else count(places),
                     'address': field(item, 'a:adresse', False),
                     'sourceDate': field(item, 'a:datauttaksdato', False)})
    return {'schema': 'green-core/geonorge-shelters-staging@1', 'source': SOURCE,
            'licence': 'NLOD-1.0', 'attribution': 'DSB (via Geonorge)',
            'crs': 'EPSG:4258', 'coordinateOrder': 'longitude,latitude',
            'featureTimestamp': feature_stamp, 'hitsTimestamp': hit_stamp,
            'featureSha256': hashlib.sha256(features).hexdigest(), 'hitsSha256': hashlib.sha256(hits).hexdigest(),
            'reportedCount': expected, 'anomalousFeatureCounts': anomalous,
            'qualification': 'count-reconciled capture only; coverage, currency and publication unqualified',
            'items': rows}


def bounded_file(path):
    with path.open('rb') as file:
        data = file.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        raise ValueError('capture exceeds byte limit')
    return data


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('features', type=Path)
    parser.add_argument('hits', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    result = snapshot(bounded_file(args.features), bounded_file(args.hits))
    # Exclusive creation: no overwriting a previous snapshot; no data in logs.
    with args.output.open('x', encoding='utf-8') as output:
        json.dump(result, output, ensure_ascii=False, indent=2)
        output.write('\n')


if __name__ == '__main__':
    main()
