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
            "maestro-output/session/products/takeScreenshot/review-01-list.png",
            "maestro-output/products/screenshot-failure.png",
            "maestro-output/products/commands.json",
            "maestro-output/session/notification-playgrounds/takeScreenshot/review-Web Push-02-validation.png",
            "maestro-output/session/login/takeScreenshot/review-credential.png",
            "maestro-output/session/diagnostics/takeScreenshot/review-01-overview.png",
            "maestro-output/session/diagnostics/takeScreenshot/review-02-authentication.png",
            "maestro-output/session/diagnostics/takeScreenshot/review-token.png",
        ):
            file = self.temp / filename
            file.parent.mkdir(parents=True, exist_ok=True)
            file.write_bytes(b"fixture")

    @patch("gallery.PLATFORM", "android")
    def test_android_uses_its_own_failures_and_skips_login(self):
        failures = self.temp / "android-screens/failures"
        failures.mkdir(parents=True)
        for name in ("home", "login"):
            (failures / f"{name}.png").write_bytes(b"fixture")
        images = list(gallery.captures(self.temp, "failures"))
        self.assertEqual(images, [("failures", "home", failures / "home.png")])
        self.assertFalse(list(gallery.captures(self.temp, "none")))

    @patch("gallery.subprocess.run")
    def test_all_publishes_only_named_checkpoints_and_safe_failures(self, sips):
        self.assertEqual(gallery.build(self.temp, "all", "flutter"), 7)
        self.assertEqual(sips.call_count, 7)
        root = self.temp / "ios-gallery"
        paths = {path.relative_to(root).as_posix() for path in root.rglob("*") if path.is_file()}
        self.assertEqual(paths, {
            "index.html", "startup/sign-in.png", "failures/products.png", "failures/diagnostics.png",
            "diagnostics/01-overview.png", "diagnostics/02-authentication.png",
            "products/01-list.png", "notification-playgrounds/web-push-02-validation.png",
        })
        html = (root / "index.html").read_text(encoding="utf-8")
        self.assertIn("Flutter screenshots", html)
        self.assertIn('href="products/01-list.png"', html)
        self.assertIn('src="thumbnails/products/01-list.jpg"', html)
        self.assertIn('href="diagnostics/01-overview.png"', html)
        self.assertIn('src="thumbnails/diagnostics/02-authentication.jpg"', html)
        self.assertNotIn("{{", html)

    def test_failure_mode_excludes_checkpoints_and_sensitive_flows(self):
        captures = list(gallery.captures(self.temp, "failures"))
        self.assertEqual([(group, name) for group, name, _ in captures], [
            ("failures", "diagnostics"), ("failures", "products"),
        ])

    def test_suite_end_fallback_uses_the_failure_gallery(self):
        image = self.temp / "ios-screens/failures/suite-end.png"
        image.write_bytes(b"fixture")
        for mode in ("all", "failures"):
            self.assertIn(("failures", "suite-end", image), list(gallery.captures(self.temp, mode)))
        self.assertEqual(list(gallery.captures(self.temp, "none")), [])

    def test_login_checkpoint_modes_and_allowlist(self):
        auth = self.temp / "ios-screens/authentication"
        auth.mkdir()
        (auth / "03-filled-login.png").write_bytes(b"fixture")
        (auth / "unfiltered.png").write_bytes(b"excluded")
        image = ("authentication", "03-filled-login", auth / "03-filled-login.png")
        self.assertIn(image, list(gallery.captures(self.temp, "all")))
        self.assertNotIn(image, list(gallery.captures(self.temp, "failures")))
        (auth / "00-before-credentials.png").write_bytes(b"fixture")
        (auth / "failed").touch()
        self.assertIn(("authentication", "00-before-credentials", auth / "00-before-credentials.png"),
                      list(gallery.captures(self.temp, "failures")))
        self.assertIn(image, list(gallery.captures(self.temp, "failures")))
        self.assertEqual(list(gallery.captures(self.temp, "none")), [])
        self.assertFalse(any(name == "unfiltered" for _, name, _ in gallery.captures(self.temp, "all")))

    def test_none_or_no_eligible_failures_produces_no_artifact(self):
        self.assertEqual(gallery.build(self.temp, "none", "flutter"), 0)
        (self.temp / "ios-screens/failures/products.png").unlink()
        (self.temp / "ios-screens/failures/diagnostics.png").unlink()
        self.assertEqual(gallery.build(self.temp, "failures", "flutter"), 0)
        self.assertFalse((self.temp / "ios-gallery").exists())
