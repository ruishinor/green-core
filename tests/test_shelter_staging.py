import importlib.util
from pathlib import Path
import unittest

script = Path(__file__).resolve().parents[1] / 'reference-slice/scripts/prepare-shelter-snapshot.py'
if not script.exists():
    script = Path(__file__).with_name('prepare-shelter-snapshot.py')
spec = importlib.util.spec_from_file_location('shelter_staging', script)
module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(module)


def collection(body='', matched='1', returned='1', stamp='2026-12-02T00:00:00Z', extra=''):
    return (f'<w:FeatureCollection xmlns:w="{module.WFS}" xmlns:g="{module.GML}" '
            f'xmlns:a="{module.APP}" numberMatched="{matched}" numberReturned="{returned}" '
            f'timeStamp="{stamp}" {extra}>{body}</w:FeatureCollection>').encode()


def member(id='synthetic-1', room='001', capacity='', pos='60 11', crs='urn:ogc:def:crs:EPSG::4258'):
    return (f'<w:member><a:Tilfluktsrom><a:identifikasjon><a:Identifikasjon>'
            f'<a:navnerom>synthetic</a:navnerom><a:lokalId>{id}</a:lokalId>'
            f'</a:Identifikasjon></a:identifikasjon><a:posisjon><g:Point srsName="{crs}">'
            f'<g:pos>{pos}</g:pos></g:Point></a:posisjon><a:romnr>{room}</a:romnr>'
            f'{capacity}<a:adresse>Fictional test</a:adresse></a:Tilfluktsrom></w:member>')


class ShelterStagingTest(unittest.TestCase):
    def test_counts_axis_order_and_unknown_capacity(self):
        hit = collection(matched='1', returned='0')
        snapshot = module.snapshot(collection(member()), hit)
        self.assertEqual(snapshot['crs'], 'EPSG:4258')
        self.assertEqual(snapshot['items'][0]['position'], [11, 60])
        self.assertEqual(snapshot['items'][0]['room'], '001')
        self.assertIsNone(snapshot['items'][0]['places'])
        self.assertFalse(snapshot['anomalousFeatureCounts'])
        odd = module.snapshot(collection(member(capacity='<a:plasser>0</a:plasser>'), 'unknown', '0'), hit)
        self.assertTrue(odd['anomalousFeatureCounts'])
        self.assertEqual(odd['items'][0]['places'], 0)

    def test_rejects_incomplete_or_invalid_source(self):
        hit = collection(matched='1', returned='0')
        for bad in (collection(member(), '2', '1'), collection(member(), 'unknown', '1'),
                    collection(member(), extra='next="https://example.invalid/next"'),
                    collection(member(crs='EPSG:4326')), collection(member(pos='11 181')),
                    collection(member(pos='60 11 1')), collection(member(pos='60 0x11')),
                    collection(member(capacity='<a:plasser>-1</a:plasser>')),
                    b'<!DOCTYPE x>' + collection(member()),
                    collection(member(), stamp='2026-12-02T00:06:00Z'),
                    collection(member()).replace(module.APP.encode(), b'http://example.invalid')):
            with self.subTest(bad=bad[:80]), self.assertRaises(ValueError):
                module.snapshot(bad, hit)
        with self.assertRaises(ValueError):
            module.snapshot(collection(member() + member(), '2', '2'), collection(matched='2', returned='0'))
        with self.assertRaises(ValueError):
            module.snapshot(collection(member(), 'unknown', '0'), collection(matched='2', returned='0'))


if __name__ == '__main__':
    unittest.main()
