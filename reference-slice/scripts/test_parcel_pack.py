"""Offline contract tests. Run with the same Python and GDAL as parcel_pack.py."""
import gzip
import hashlib
import io
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
import zipfile

import parcel_pack as pack
from osgeo import ogr


class ParcelTests(unittest.TestCase):
    def test_municipal_distribution_only(self):
        filename = 'Basisdata_5001_Trondheim_25832_MatrikkelenBygning_FGDB.zip'
        rows = [filename, 'https://example.invalid/' + filename, '../' + filename,
                filename.replace('5001', '0000'), filename.replace('25832', '4326')]
        html = '\n'.join(f'<a href="{name}">link</a> 1234' for name in rows)
        found = pack.catalog('buildings', html)
        self.assertEqual(list(found), ['5001'])
        self.assertEqual(list(found['5001']), ['25832'])
        with self.assertRaises(ValueError):
            pack.catalog('buildings', html + '\n' + html)

    def test_preserves_ids_status_and_source_uncertainty(self):
        address = pack.properties('vegadresse', dict(adresseid='1', uuidadresse='uuid',
                                  nummer=19, bokstav='B', adressenavn='Ráđđeviessogeaidnu'))
        self.assertEqual(address['house'], '19B')
        self.assertEqual(address['street'], 'Ráđđeviessogeaidnu')
        building = pack.properties('bygning', dict(bygningid='6800000001', uuidbygning='uuid',
                                   bygningsnummer=123, bygningsstatus='RA',
                                   bygningstype=111, stedfestingverifisert=0))
        self.assertEqual(building['number'], '123')
        self.assertEqual(building['sourceId'], '6800000001')
        self.assertEqual(building['status'], 'RA')
        self.assertIs(building['positionVerified'], False)
        line = pack.properties('hjelpelinje', dict(teiggrenseid='1', uuidteiggrense='uuid',
                               noyaktighetsklasse='IngenNøyaktighet', omtvistet=1,
                               hjelpelinjetype='Fiktiv', noyaktighet=9999, malemetode=10))
        self.assertIsNone(line['accuracyCm'])
        self.assertEqual(line['method'], '10')
        self.assertTrue(line['disputed'])

    def test_clipping_preserves_split_lines_and_excludes_point_contacts(self):
        bounds = (10, 60, 11, 61)
        box = ogr.CreateGeometryFromWkt('POLYGON((10 60,11 60,11 61,10 61,10 60))')
        line = ogr.CreateGeometryFromWkt('LINESTRING(9 60.1,12 60.1,12 60.9,9 60.9)')
        self.assertEqual(pack.geometry(line, bounds, box)['type'], 'MultiLineString')
        touch = ogr.CreateGeometryFromWkt('LINESTRING(9 59,10 60)')
        self.assertIsNone(pack.geometry(touch, bounds, box))
        for invalid in [(59, 11), (10, float('nan'))]:
            with self.assertRaises(ValueError):
                pack.coverage(invalid, 100, None)
        with self.assertRaises(ValueError):
            pack.coverage((11, 60), 9000, None)

    def test_exact_header_digest_limits_and_duplicate_ids(self):
        bounds = (10, 60, 10.01, 60.01)
        features = [{'type': 'Feature', 'properties': {'kind': kind, 'sourceId': '1'}}
                    for kind in ('parcel', 'boundary')]
        sources = {key: {} for key in pack.SOURCES}
        raw, payload = pack.encode('5001', bounds, features, sources)
        manifest = json.loads(raw)
        self.assertNotIn(b'\n', raw)
        self.assertEqual(manifest['version'], 1)
        self.assertEqual(manifest['counts']['building'], 0)
        self.assertEqual(manifest['sha256'], hashlib.sha256(payload).hexdigest())
        self.assertEqual(manifest['size'], len(payload))
        plain = gzip.decompress(payload)
        self.assertEqual(manifest['uncompressedSize'], len(plain))
        self.assertEqual(json.loads(plain)['bbox'], list(bounds))
        with self.assertRaises(ValueError):
            pack.encode('5001', bounds, features + features[:1], sources)
        for field in ('MAX_HEADER', 'MAX_GZIP', 'MAX_GEOJSON', 'MAX_FEATURES'):
            with patch.object(pack, field, 1), self.assertRaises(ValueError):
                pack.encode('5001', bounds, features, sources)

    def test_atomic_delivery_and_cancelled_download(self):
        with tempfile.TemporaryDirectory() as root:
            path = Path(root) / 'sample.gcparcel'
            pack.publish(path, b'{}', b'payload')
            self.assertEqual(path.read_bytes(), b'{}\n' + hashlib.sha256(b'{}').digest() + b'payload')
            with self.assertRaises(FileExistsError):
                pack.publish(path, b'{}', b'new')
            self.assertEqual(path.read_bytes(), b'{}\n' + hashlib.sha256(b'{}').digest() + b'payload')
            response = io.BytesIO(b'short')
            response.status = 200
            response.headers = {'Content-Length': '20'}
            with patch.object(pack, 'get', return_value=response), self.assertRaises(ValueError):
                pack.download(path.parent / 'parcels.zip', {'size': 20, 'url': 'ignored'})
            self.assertFalse((path.parent / 'parcels.zip').exists())

    def test_rejects_incomplete_or_corrupt_cache(self):
        with tempfile.TemporaryDirectory() as root:
            path = Path(root)
            (path / 'sources.json').write_text('{"municipality":"5001","sources":{}}')
            with self.assertRaises(ValueError):
                pack.verified_sources(path, '5001')
            z = path / 'parcels.zip'
            with zipfile.ZipFile(z, 'w') as archive:
                archive.writestr('sample', b'abc')
            with self.assertRaises(ValueError):
                pack.verify_archive(z, {'size': z.stat().st_size, 'sha256': '0' * 64})

    def test_rejects_wrong_projection_and_unknown_road_schema(self):
        bounds = (10, 60, 10.01, 60.01)
        ds = ogr.GetDriverByName('Memory').CreateDataSource('test')
        ds.CreateLayer('teig', srs=pack.srs(4326))
        source = {'epsg': 25833, 'filename': 'sample.zip'}
        with patch.object(pack.gdal, 'OpenEx', return_value=ds):
            with self.assertRaisesRegex(ValueError, 'CRS'):
                list(pack.from_gdb(Path('dummy.zip'), source, ['teig'], bounds, '5001'))
        with tempfile.TemporaryDirectory() as root:
            file = Path(root) / 'roads.zip'
            with zipfile.ZipFile(file, 'w') as z:
                z.writestr('5001NVDBVegnettPluss.gml',
                           '<FeatureCollection xmlns="http://www.opengis.net/wfs/2.0" '
                           'timeStamp="2026-01-01"><member/></FeatureCollection>')
            with self.assertRaisesRegex(ValueError, 'Veglenke'):
                list(pack.roads(file, '5001', bounds))


if __name__ == '__main__':
    unittest.main()
