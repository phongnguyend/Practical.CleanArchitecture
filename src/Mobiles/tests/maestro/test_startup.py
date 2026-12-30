import subprocess
import unittest
from pathlib import Path
from unittest.mock import patch
from tempfile import TemporaryDirectory

from startup import STARTUP_SECONDS, startup


class StartupTests(unittest.TestCase):
    def setUp(self):
        self.failures = Path(self.enterContext(TemporaryDirectory()))
        self.run = self.enterContext(patch("startup.subprocess.run"))
        self.launch = self.enterContext(patch("startup.subprocess.Popen"))
        self.enterContext(patch("startup.signal.SIGKILL", create=True))
        self.kill = self.enterContext(patch("startup.os.killpg", create=True))
        self.process = self.launch.return_value
        self.process.returncode = 0
        self.wait = self.process.communicate
        self.wait.return_value = ("", None)
        self.run.return_value = subprocess.CompletedProcess([], 0)
        self.publish = self.enterContext(patch.object(Path, "replace"))
        self.timeout = subprocess.TimeoutExpired("maestro", STARTUP_SECONDS)

    def test_success_needs_no_recovery(self):
        startup("phone", self.failures, "all")
        self.wait.assert_called_once_with(timeout=STARTUP_SECONDS)
        self.run.assert_not_called()

    def test_timeout_captures_then_reboots_and_retries(self):
        self.wait.side_effect = [self.timeout, ("", None), ("", None)]
        startup("phone", self.failures, "failures")
        self.kill.assert_called_once()
        self.assertEqual(self.launch.call_count, 2)
        self.assertEqual([call.args[0][2] for call in self.run.call_args_list],
                         ["io", "shutdown", "bootstatus"])

    def test_second_timeout_stops_even_if_screenshot_fails(self):
        self.wait.side_effect = [self.timeout, ("", None), self.timeout, ("", None)]
        self.run.side_effect = [
            subprocess.TimeoutExpired("xcrun", 15), subprocess.TimeoutExpired("xcrun", 30),
            None, None, subprocess.CompletedProcess([], 0),
        ]
        with self.assertRaisesRegex(SystemExit, "timed out"):
            startup("phone", self.failures, "all")
        self.assertEqual(self.launch.call_count, 2)
        self.assertTrue(self.run.call_args.args[0][-1].endswith("startup-retry.png"))

    def test_driver_timeout_restarts_once_and_can_recover(self):
        self.process.returncode = 1

        def wait(timeout):
            if self.launch.call_count == 1:
                return "LocalXCTestInstaller$IOSDriverTimeoutException: iOS driver not ready in time", None
            self.process.returncode = 0
            return "Ready", None

        self.wait.side_effect = wait
        startup("phone", self.failures, "failures")
        self.assertEqual(self.launch.call_count, 2)
        for call in self.launch.call_args_list:
            self.assertEqual(call.kwargs["env"]["MAESTRO_DRIVER_STARTUP_TIMEOUT"], "300000")
        self.assertGreater(STARTUP_SECONDS, 300)
        self.assertEqual([call.args[0][2] for call in self.run.call_args_list],
                         ["io", "shutdown", "bootstatus"])

    def test_launch_error_restarts_once(self):
        self.process.returncode = 1
        self.wait.return_value = ("(domain=NSPOSIXErrorDomain, code=3): Simulator device failed to launch app", None)
        with self.assertRaisesRegex(SystemExit, "process handle after simulator restart"):
            startup("phone", self.failures, "none")
        self.assertEqual(self.launch.call_count, 2)
        self.assertEqual([call.args[0][2] for call in self.run.call_args_list], ["shutdown", "bootstatus"])

    def test_multi_display_capture_uses_primary_display(self):
        self.process.returncode = 1
        self.run.side_effect = [
            subprocess.CompletedProcess([], 22, "", "--display=3  LCD-1 (primary-1) 2007x2853\n--display=1  LCD (primary) 1398x2034"),
            subprocess.CompletedProcess([], 0),
        ]
        with self.assertRaisesRegex(SystemExit, "exit code 1"):
            startup("phone", self.failures, "all")
        self.assertIn("--display=1", self.run.call_args.args[0])
        self.launch.assert_called_once()

    def test_failure_does_not_retry_or_capture_in_none_mode(self):
        self.process.returncode = 1
        with self.assertRaisesRegex(SystemExit, "exit code 1"):
            startup("phone", self.failures, "none")
        self.launch.assert_called_once()
        self.run.assert_not_called()
