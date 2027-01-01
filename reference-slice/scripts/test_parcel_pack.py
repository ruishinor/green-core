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
                                  nummer=19, bokstav='B', adressenavn='Ráđđeviessogeaidnu', stedfestingverifisert=-1))
        self.assertIs(address['positionVerified'], True)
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
                               hjelpelinjetype='Fiktiv', noyaktighet=9999, malemetode=10,
                               administrativgrense='Kommunegrense'))
        self.assertEqual(line['administrative'], 'Kommunegrense')
        self.assertEqual(line['kind'], 'helper')
        self.assertIsNone(line['accuracyCm'])
        self.assertEqual(line['method'], '10')
        self.assertTrue(line['disputed'])

    def test_preserves_real_boundary_codes_separately_from_quality(self):
        attrs = dict(teiggrenseid='1', uuidteiggrense='uuid', noyaktighetsklasse='LiteNøyaktigeGrenserOgGrenserFraN50',
                     omtvistet=0, noyaktighet=2300, malemetode=10)
        for code in (None, 'IkkeAdmGrense', 'Kommunegrense', 'Fylkesgrense', 'Riksgrense',
                     'Territorialgrense', 'LandsdelGrense'):
            row = pack.properties('eiendomsgrense', dict(attrs, administrativgrense=code))
            self.assertEqual(row['kind'], 'boundary')
            self.assertEqual(row['quality'], attrs['noyaktighetsklasse'])
            self.assertEqual(row['administrative'], None if code == 'IkkeAdmGrense' else code)
        with self.assertRaises(ValueError):
            pack.properties('eiendomsgrense', dict(attrs, administrativgrense='99'))

    def test_street_position_preserves_unconfirmed_and_unknown(self):
        row = dict(adresseid='21', uuidadresse='00000000-0000-0000-0000-000000000021',
                   adressenavn='Testveg', nummer=1, bokstav=None)
        for value, expected in [(0, False), (-1, True), (1, True), (None, None)]:
            point = pack.properties('vegadresse', dict(row, stedfestingverifisert=value))
            actual = pack.fields(dict(point, updated='2025-01-01', extracted='2026-12-01'))
            self.assertIs(actual.get('positionVerified'), expected)
            self.assertEqual('positionVerified' in actual, expected is not None)
        with self.assertRaises(ValueError):
            pack.properties('vegadresse', dict(row, stedfestingverifisert=9))

    def test_cadastral_addresses_preserve_official_notation_separately(self):
        row = dict(adresseid='6500000001', uuidadresse='00000000-0000-0000-0000-000000000001',
                   stedfestingverifisert=0)
        for label in ('16/17', '16/17-2', '16/17/3', '16/17/3-2'):
            row['adressetekstutenadressetilleggsnavn'] = label
            point = pack.properties('matrikkeladresse', row)
            actual = pack.fields(dict(point, updated='2025-01-01', extracted='2026-12-01'))
            self.assertEqual(actual['kind'], 'cadastralAddress')
            self.assertEqual(actual['label'], label)
            self.assertIs(actual['positionVerified'], False)
            self.assertNotIn('house', actual)
            self.assertNotIn('street', actual)
        row['stedfestingverifisert'] = -1
        self.assertIs(pack.properties('matrikkeladresse', row)['positionVerified'], True)
        with self.assertRaises(ValueError):
            pack.properties('matrikkeladresse', dict(row, stedfestingverifisert=-2))
        with self.assertRaises(ValueError):
            pack.flag(-1)
        for invalid in (None, '19A', '16/17-', 'Storgata 2'):
            row['adressetekstutenadressetilleggsnavn'] = invalid
            with self.assertRaises(ValueError):
                pack.properties('matrikkeladresse', row)

    def test_empty_address_type_may_be_absent_but_not_both(self):
        names = ['vegadresse', 'matrikkeladresse']
        def read(db):
            with patch.object(pack.gdal, 'OpenEx', return_value=db):
                return list(pack.from_gdb(Path('sample.zip'), dict(epsg=25832, filename='sample.zip'),
                                          names, (10, 60, 10.01, 60.01), '5001'))
        for name in names:
            db = ogr.GetDriverByName('Memory').CreateDataSource('')
            layer = db.CreateLayer(name, srs=pack.srs(25832), geom_type=ogr.wkbPoint)
            for key in (pack.FIELDS[name] + ' oppdateringsdato datauttaksdato').split():
                layer.CreateField(ogr.FieldDefn(key, ogr.OFTString))
            self.assertEqual(read(db), [])
        with self.assertRaises(ValueError):
            read(ogr.GetDriverByName('Memory').CreateDataSource(''))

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
        self.assertEqual(manifest['counts']['cadastralAddress'], 0)
        self.assertEqual(manifest['sha256'], hashlib.sha256(payload).hexdigest())
        self.assertEqual(manifest['size'], len(payload))
        plain = gzip.decompress(payload)
        self.assertEqual(manifest['uncompressedSize'], len(plain))
        self.assertEqual(json.loads(plain)['bbox'], list(bounds))
        # A valid crop can fall entirely within a single parcel.
        interior, _ = pack.encode('5001', bounds, features[:1], sources)
        self.assertEqual(json.loads(interior)['counts']['boundary'], 0)
        with self.assertRaises(ValueError):
            pack.encode('5001', bounds, features[1:], sources)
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
