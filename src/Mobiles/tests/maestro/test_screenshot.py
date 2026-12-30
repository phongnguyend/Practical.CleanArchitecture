import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from screenshot import capture


class ScreenshotTests(unittest.TestCase):
    def setUp(self):
        self.target = Path(self.enterContext(tempfile.TemporaryDirectory())) / "sign-in.png"

    def test_slow_capture_retries_without_publishing_partial_image(self):
        def slow_capture(simulator, image, timeout):
            self.assertFalse(image.exists())
            if timeout == 15:
                image.write_bytes(b"partial")
                raise subprocess.TimeoutExpired("simctl", timeout)
            image.write_bytes(b"complete")

        with patch("screenshot._capture", side_effect=slow_capture) as run:
            capture("phone", self.target)
        self.assertEqual([call.args[2] for call in run.call_args_list], [15, 30])
        self.assertEqual(self.target.read_bytes(), b"complete")

    def test_persistent_timeout_does_not_abort_smoke_step(self):
        with patch("screenshot._capture", side_effect=subprocess.TimeoutExpired("simctl", 15)) as run:
            capture("phone", self.target)
        self.assertEqual(run.call_count, 2)
        self.assertEqual(list(self.target.parent.iterdir()), [])

    def test_command_error_does_not_abort_smoke_step(self):
        with patch("screenshot._capture", side_effect=subprocess.CalledProcessError(1, "simctl")) as run:
            capture("phone", self.target)
        run.assert_called_once()
        self.assertFalse(self.target.exists())
