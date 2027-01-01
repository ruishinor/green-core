"""Provider-independent tests of the WMTS contract, including a changed path and axis order."""
import importlib.util
from pathlib import Path
import unittest

script = Path(__file__).resolve().parents[1] / "tools" / "probe-kartverket.py"
spec = importlib.util.spec_from_file_location("probe", script)
probe = importlib.util.module_from_spec(spec)
spec.loader.exec_module(probe)

CAPS = "https://cache.kartverket.no/example/cap.xml"


def capabilities():
    layers = "".join(f"""
    <Layer><ows:Identifier>{name}</ows:Identifier><Format>image/png</Format>
      <TileMatrixSetLink><TileMatrixSet>mercator</TileMatrixSet></TileMatrixSetLink>
      <ResourceURL format="image/png" resourceType="tile"
        template="https://cache.kartverket.no/example/{name}/{{TileMatrixSet}}/{{TileMatrix}}/{{TileCol}}/{{TileRow}}.png"/>
    </Layer>""" for name in ("colour", "grey"))
    levels = "".join(f"""
    <TileMatrix><ows:Identifier>{z:02}</ows:Identifier>
      <ScaleDenominator>{559082264.0287176 / (1 << z)}</ScaleDenominator>
      <TopLeftCorner>-20037508.342789244 20037508.342789244</TopLeftCorner>
      <TileWidth>256</TileWidth><TileHeight>256</TileHeight>
      <MatrixWidth>{1 << z}</MatrixWidth><MatrixHeight>{1 << z}</MatrixHeight>
    </TileMatrix>""" for z in range(19))
    return f"""<Capabilities xmlns="http://www.opengis.net/wmts/1.0"
      xmlns:ows="http://www.opengis.net/ows/1.1"><Contents>{layers}
      <TileMatrixSet><ows:Identifier>mercator</ows:Identifier>
      <ows:SupportedCRS>urn:ogc:def:crs:EPSG::3857</ows:SupportedCRS>{levels}
      </TileMatrixSet></Contents></Capabilities>""".encode()


class ProfileTest(unittest.TestCase):
    def parse(self, data):
        return probe.wmts_profile(data, CAPS, "colour", "grey", "mercator")

    def test_discovery_keeps_preferences_but_follows_advertised_row_and_column(self):
        profile = self.parse(capabilities())
        self.assertEqual(profile["topo"]["tiles"],
                         "https://cache.kartverket.no/example/colour/mercator/{z}/{x}/{y}.png")
        self.assertEqual(profile["topograatone"]["id"], "grey")
        self.assertEqual(profile["maxZoom"], 18)

    def test_incompatible_services_cannot_be_proposed(self):
        for original, changed in [
            (b"3857", b"25833"), (b"EPSG::3857", b"LOCAL::3857"),
            (b"</TileMatrixSetLink>", b"<TileMatrixSetLimits/></TileMatrixSetLink>"),
            (b"grey</ows:", b"colour</ows:"), (b"grey</", b"absent</"), (b"TileRow", b"TileCol"),
            (b"18</ows:", b"19</ows:"), (b"256</TileHeight", b"512</TileHeight"),
            (b"559082264", b"559"), (b"262144</MatrixWidth", b"999</MatrixWidth"),
            (b"-20037508", b"20037508"), (b"cache.kartverket.no", b"unrelated.invalid"),
            (b"image/png", b"image/jpeg"), (b"/grey/", b"/colour/"),
        ]:
            with self.subTest(changed=changed), self.assertRaises(ValueError):
                self.parse(capabilities().replace(original, changed))


if __name__ == "__main__":
    unittest.main()
