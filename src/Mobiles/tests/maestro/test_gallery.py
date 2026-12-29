import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import gallery


class GalleryTests(unittest.TestCase):
    def setUp(self):
        self.temp = Path(self.enterContext(tempfile.TemporaryDirectory()))
        for filename in (
            "ios-screens/startup/sign-in.png",
            "ios-screens/failures/products.png",
            "ios-screens/failures/login.png",
            "ios-screens/failures/diagnostics.png",
            "maestro-output/products/bundle/takeScreenshot/review-01-list.png",
            "maestro-output/products/screenshot-failure.png",
            "maestro-output/products/commands.json",
            "maestro-output/notification-playgrounds/review-Web Push-02-validation.png",
            "maestro-output/login/review-credential.png",
            "maestro-output/diagnostics/review-token.png",
        ):
            file = self.temp / filename
            file.parent.mkdir(parents=True, exist_ok=True)
            file.write_bytes(b"fixture")

    @patch("gallery.subprocess.run")
    def test_all_publishes_only_named_checkpoints_and_safe_failures(self, sips):
        self.assertEqual(gallery.build(self.temp, "all", "flutter"), 4)
        self.assertEqual(sips.call_count, 4)
        root = self.temp / "ios-gallery"
        paths = {path.relative_to(root).as_posix() for path in root.rglob("*") if path.is_file()}
        self.assertEqual(paths, {
            "index.html", "startup/sign-in.png", "failures/products.png",
            "products/01-list.png", "notification-playgrounds/web-push-02-validation.png",
        })
        html = (root / "index.html").read_text(encoding="utf-8")
        self.assertIn("Flutter screenshots", html)
        self.assertIn('href="products/01-list.png"', html)
        self.assertIn('src="thumbnails/products/01-list.jpg"', html)
        self.assertNotIn("{{", html)

    def test_failure_mode_excludes_checkpoints_and_sensitive_flows(self):
        captures = list(gallery.captures(self.temp, "failures"))
        self.assertEqual([(group, name) for group, name, _ in captures], [("failures", "products")])

    def test_none_or_no_eligible_failures_produces_no_artifact(self):
        self.assertEqual(gallery.build(self.temp, "none", "flutter"), 0)
        (self.temp / "ios-screens/failures/products.png").unlink()
        self.assertEqual(gallery.build(self.temp, "failures", "flutter"), 0)
        self.assertFalse((self.temp / "ios-gallery").exists())
