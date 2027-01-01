"""Synthetic and offline. No source data, downloads or third-party test runner."""
from hashlib import sha256
from io import BytesIO
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from osgeo import gdal, osr
from PIL import Image
import image_pack as pack

CENTER = [11.0496, 59.9556]


class ImagePack(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.root = Path(directory.name)
        self.src = self.root / "sensitive-name.tif"
        self.out = self.root / "map.gcimage"
        self.args = pack.cli().parse_args([
            "local", str(self.src), str(self.out), "--center", *map(str, CENTER),
            "--metres", "320", "--credit", "Ørkedal kommune", "--captured", "1997"])

    def fixture(self, count=3, referenced=True, blank=False):
        # A projected source in UTM 32N, with a red west half and green north half.
        srs = osr.SpatialReference()
        srs.ImportFromEPSG(25832)
        geo = osr.SpatialReference()
        geo.ImportFromEPSG(4326)
        geo.SetAxisMappingStrategy(osr.OAMS_TRADITIONAL_GIS_ORDER)
        x, y, _ = osr.CoordinateTransformation(geo, srs).TransformPoint(*CENTER)
        with gdal.GetDriverByName("GTiff").Create(str(self.src), 64, 64, count, gdal.GDT_Byte) as ds:
            if referenced:
                ds.SetSpatialRef(srs)
                ds.SetGeoTransform((x - 192, 6, 0, y + 192, 0, -6))
            ds.SetMetadataItem("filename", self.src.name)
            for i in range(count):
                pixels = bytes((90 if blank else [230 if x < 32 else 20, 190 if y < 32 else 30,
                                60, 0 if x < 16 else 255][i]) for y in range(64) for x in range(64))
                ds.GetRasterBand(i + 1).WriteRaster(0, 0, 64, 64, pixels)

    def test_utm_rgb_and_envelope(self):
        self.fixture()
        pack.build(self.args)
        content = self.out.read_bytes()
        self.assertNotIn(self.src.name.encode(), content)
        line, rest = content.split(b"\n", 1)
        self.assertEqual(rest[:32], sha256(line).digest())
        data = rest[32:]
        self.assertLessEqual(len(line), 16384)
        header = json.loads(line.decode("utf-8"))
        self.assertEqual(header["provenance"], {"type": "local"})
        self.assertEqual(header["credit"], "Ørkedal kommune")
        self.assertEqual(header["center"], CENTER)
        for actual, expected in zip(header["bounds"], (11.046729, 59.954163, 11.052471, 59.957037)):
            self.assertAlmostEqual(actual, expected, delta=0.000002)
        self.assertEqual(header["captured"], "1997")
        self.assertIsNone(header["metadataDate"])
        self.assertIsNone(header["sourceMetres"])
        self.assertFalse(header["gaps"])
        self.assertEqual(header["size"], len(data))
        self.assertEqual(header["sha256"], sha256(data).hexdigest())
        self.assertEqual(data[:4] + data[8:12], b"RIFFWEBP")
        self.assertEqual(int.from_bytes(data[4:8], "little") + 8, len(data))
        with Image.open(BytesIO(data)) as im:
            self.assertEqual((im.n_frames, im.size), (1, (2048, 2048)))
            self.assertGreater(im.getpixel((250, 250))[0], 200)
            self.assertGreater(im.getpixel((250, 250))[1], 170)
            self.assertLess(max(im.getpixel((1700, 1700))[:2]), 50)
        with self.assertRaises(ValueError):
            pack.build(self.args)
        self.assertEqual(content, self.out.read_bytes())
        partial = self.root / "interrupted.gcimage"
        with patch.object(pack.os, "link", side_effect=OSError("disk full")):
            with self.assertRaisesRegex(OSError, "disk full"):
                pack.publish(partial, {}, data)
        self.assertEqual(set(self.root.iterdir()), {self.src, self.out})

    def test_archive_interval(self):
        self.fixture()
        self.args.captured = "2008-2012"
        self.assertEqual(pack.build(self.args)["captured"], "2008–2012")
        self.assertEqual(pack.check_date("2008–2012", year_ok=True), "2008–2012")

    def test_alpha_and_day(self):
        self.fixture(4)
        self.args.captured = "2004-02-29"
        self.args.metadata_date = "2008-10-13"
        self.args.source_metres = 6.0
        h = pack.build(self.args)
        self.assertTrue(h["gaps"])
        self.assertEqual((h["captured"], h["metadataDate"], h["sourceMetres"]),
                         ("2004-02-29", "2008-10-13", 6.0))
        with Image.open(BytesIO(self.out.read_bytes().split(b"\n", 1)[1][32:])) as im:
            self.assertEqual(im.getpixel((100, 100))[3], 0)
            self.assertEqual(im.getpixel((1024, 1024))[3], 255)

    def test_independent_internal_mask_cannot_be_hidden_by_alpha(self):
        for count in (3, 4):
            with self.subTest(count=count), gdal.config_options({"GDAL_TIFF_INTERNAL_MASK": "YES"}):
                self.fixture(count)
                with gdal.Open(str(self.src), gdal.GA_Update) as src:
                    src.CreateMaskBand(gdal.GMF_PER_DATASET)
                    mask = src.GetRasterBand(1).GetMaskBand()
                    mask.Fill(255)
                    mask.WriteRaster(26, 26, 12, 12, bytes(12*12))
                reason = "covered centre" if count == 3 else "dataset mask and alpha"
                with self.assertRaisesRegex(ValueError, reason):
                    pack.build(self.args)
                self.assertFalse(self.out.exists())

    def test_invalid_rasters_leave_nothing(self):
        for settings in (dict(count=1), dict(referenced=False), dict(blank=True)):
            with self.subTest(settings=settings):
                self.fixture(**settings)
                with self.assertRaises(ValueError):
                    pack.build(self.args)
                self.assertFalse(self.out.exists())
        self.fixture()
        for metres in (2048, 320):
            self.args.metres = metres
            if metres == 320:
                self.args.center = [10.321258, 63.353546]
            with self.assertRaisesRegex(ValueError, "covered centre"):
                pack.build(self.args)
        self.assertEqual(list(self.root.iterdir()), [self.src])

    def test_refuse_external_coverage(self):
        self.fixture()
        for suffix in (".msk", ".aux.xml"):
            sidecar = Path(str(self.src) + suffix)
            sidecar.touch()
            with self.assertRaisesRegex(ValueError, "standalone"):
                pack.build(self.args)
            self.assertFalse(self.out.exists())
            sidecar.unlink()

    def test_invalid_input(self):
        self.fixture()
        for name, value in [("metres", 99), ("metres", 2049), ("center", [11.0, float("nan")]),
                            ("credit", "a\nb"), ("credit", "/foo"), ("captured", "9999"),
                            ("captured", "2003-02-29"), ("metadata_date", "20000101"),
                            ("captured", "2000-2000"), ("captured", "1999–1998"), ("captured", "2001-9999"),
                            ("captured", "0000-2020"), ("metadata_date", "2001-2002"),
                            ("source_metres", float("inf"))]:
            with self.subTest(name=name), patch.object(self.args, name, value):
                with self.assertRaises(ValueError):
                    pack.build(self.args)
        self.assertFalse(self.out.exists())

    def test_refuse_changed_remote(self):
        args = pack.cli().parse_args(["oam", "2024", str(self.out)])
        with patch.object(pack, "build_opener") as opener:
            response = opener.return_value.open.return_value.__enter__.return_value
            response.headers = {"Content-Range": "bytes 0-1023/118482191", "ETag": '"wrong"'}
            for response.status in (200, 206):
                with self.assertRaisesRegex(ValueError, "Source changed"):
                    pack.build(args)
        self.assertFalse(self.out.exists())


    def test_reject_git_output(self):
        self.fixture()
        (self.root / ".git").touch()
        with self.assertRaisesRegex(ValueError, "outside Git"):
            pack.build(self.args)
        self.assertFalse(self.out.exists())


if __name__ == "__main__":
    unittest.main()
