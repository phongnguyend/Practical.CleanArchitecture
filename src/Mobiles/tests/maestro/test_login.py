import io
import json
import os
import re
import subprocess
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

import login
import login_requests


class LoginTests(unittest.TestCase):
    def setUp(self):
        self.enterContext(patch.dict(os.environ, SIMULATOR_UDID="phone", E2E_USERNAME="user", E2E_PASSWORD="secret"))
        self.temp = Path(self.enterContext(tempfile.TemporaryDirectory()))
        os.environ.update(SCREENSHOT_MODE="none", RUNNER_TEMP=str(self.temp))
        self.launch = self.enterContext(patch("login.subprocess.Popen"))
        self.process = self.launch.return_value
        self.inspect = self.enterContext(patch("login.subprocess.run"))
        self.stdout = self.enterContext(patch("sys.stdout", new_callable=io.StringIO))
        self.process.communicate.return_value = ("OIDC: submit login secret", None)

    def test_request_summary_excludes_query_parameters_and_other_routes(self):
        (self.temp / "log.txt").write_text(
            "Request finished HTTP/2 GET https://localhost:44367/.well-known/openid-configuration - 200 0\n"
            "Request finished HTTP/2 GET https://localhost:44367/connect/authorize?state=secret - 302 0\n"
            "Request finished HTTP/2 POST https://localhost:44367/connect/token - 400 0\n"
            "Request finished HTTP/2 POST https://localhost:44367/Account/Login?ReturnUrl=secret - 302 0\n"
            "Request finished HTTP/2 POST https://localhost:44367/connect/token?code=secret - 200 0\n"
            "Request finished HTTP/1.1 GET https://localhost:44367/Account/Login - 200 0\n"
            "Request finished HTTP/2 GET https://localhost:44367/Account/LoginOther - 404 0\n"
        )
        login_requests.report(self.temp)
        summary = self.stdout.getvalue()
        self.assertIn("GET /.well-known/openid-configuration returned HTTP 200", summary)
        self.assertIn("GET /connect/authorize returned HTTP 302", summary)
        self.assertIn("POST /Account/Login returned HTTP 302", summary)
        self.assertIn("POST /connect/token returned HTTP 200", summary)
        self.assertNotIn("400", summary)
        self.assertIn("GET /Account/Login returned HTTP 200", summary)
        self.assertNotIn("secret", summary)
        self.assertNotIn("404", summary)

    def test_app_errors_take_priority_over_the_signed_out_heading(self):
        for error, expected in (
            ("TypeError: Network request failed", "network request"),
            ("The certificate is invalid", "TLS"),
            ("deleteValueWithKeyAsync failed", "Keychain"),
            ("Dismiss error", "displayed an error"),
        ):
            with self.subTest(error=error):
                self.assertIn(expected, login.diagnosis("Your workspace, anywhere. " + error))

    def test_only_named_login_checkpoints_leave_the_temporary_directory(self):
        os.environ["SCREENSHOT_MODE"] = "all"
        self.process.returncode = 0

        def capture(timeout):
            args = self.launch.call_args.args[0]
            output = Path(args[args.index("--test-output-dir") + 1]) / "bundle" / "takeScreenshot"
            output.mkdir(parents=True)
            for name in ("auth-01-browser-prompt", "auth-01-prompt-closed", "auth-02-login-form", "auth-02-username", "auth-03-filled-login",
                         "auth-04-other", "screenshot-failure"):
                (output / (name + ".png")).write_bytes(b"fixture")
            return "secret", None

        self.process.communicate.side_effect = capture
        login.main()
        target = self.temp / "ios-screens/authentication"
        self.assertEqual(sorted(p.stem for p in target.iterdir()), list(login.AUTH_CAPTURES))
        self.assertNotIn("secret", self.stdout.getvalue())

    @patch("login.capture")
    def test_early_failure_captures_the_screen_before_any_credentials(self, capture):
        os.environ["SCREENSHOT_MODE"] = "failures"
        self.process.returncode = 1
        self.process.communicate.return_value = ("OIDC: wait for sign-in button", None)
        self.inspect.return_value.stdout = "Your workspace, anywhere."
        with self.assertRaisesRegex(SystemExit, "signed-out screen"):
            login.main()
        folder = self.temp / "ios-screens/authentication"
        capture.assert_called_once_with("phone", folder / "00-before-credentials.png")
        self.assertTrue((folder / "failed").exists())

    @patch("login.capture")
    def test_stuck_localhost_prompt_keeps_failure_screenshot(self, capture):
        os.environ["SCREENSHOT_MODE"] = "failures"
        self.process.returncode = 1
        self.process.communicate.return_value = (
            "OIDC: tap Continue\nOIDC: retry localhost Continue\nOIDC: verify localhost prompt closed", None
        )
        self.inspect.return_value.stdout = '\u201cclassified_ads_mobile\u201d Wants to Use \u201clocalhost\u201d to Sign In'
        flow = (login.ROOT / login.BROWSER).read_text(encoding="utf-8")
        prompt = re.search(r"LOCALHOST_PROMPT: '([^']+)'", flow)[1]
        self.assertRegex(self.inspect.return_value.stdout, prompt)
        self.assertRegex('App Wants to Use "localhost" to Sign In', prompt)
        self.assertNotRegex('App Wants to Use "localhost.example" to Sign In', prompt)
        with self.assertRaisesRegex(SystemExit, "browser sign-in prompt"):
            login.main()
        self.assertIn("OIDC: verify localhost prompt closed", self.stdout.getvalue())
        capture.assert_called_once()
        self.launch.assert_called_once()

    @patch("login.capture")
    def test_idle_sign_in_retry_preserves_the_early_failure_capture(self, capture):
        os.environ["SCREENSHOT_MODE"] = "failures"
        self.process.returncode = 1
        self.process.communicate.return_value = ("OIDC: start sign-in\nOIDC: retry idle sign-in", None)
        self.inspect.return_value.stdout = "Your workspace, anywhere."
        with self.assertRaisesRegex(SystemExit, "signed-out screen"):
            login.main()
        self.assertIn("OIDC: retry idle sign-in", self.stdout.getvalue())
        capture.assert_called_once()
        self.launch.assert_called_once()

    @patch("login.capture")
    def test_no_unfiltered_screen_after_credential_entry(self, capture):
        os.environ["SCREENSHOT_MODE"] = "all"
        self.process.returncode = 1
        self.process.communicate.return_value = ("OIDC: wait for browser\nOIDC: enter username", None)
        self.inspect.return_value.stdout = "Remember me"
        with self.assertRaises(SystemExit):
            login.main()
        capture.assert_not_called()
        self.launch.assert_called_once()

    def test_success_only_prints_stage(self):
        self.process.communicate.return_value = ("OIDC: submit login secret\nOIDC: submit login", None)
        self.process.returncode = 0
        login.main()
        self.inspect.assert_not_called()
        self.assertNotIn("MAESTRO_CAPTURE_LOGIN", self.launch.call_args.kwargs["env"])
        self.assertEqual(self.stdout.getvalue(), "OIDC: submit login\n")

    def test_failure_classifies_without_printing_credentials(self):
        self.process.returncode = 1
        self.inspect.return_value.stdout = "secret Invalid username or password. Remember me"
        with self.assertRaisesRegex(SystemExit, "rejected") as failure:
            login.main()
        self.assertNotIn("secret", str(failure.exception) + self.stdout.getvalue())

    def test_home_before_submit_verifies_navigation_without_replaying_login(self):
        self.process.returncode = 1
        self.process.communicate.return_value = ("OIDC: dismiss password keyboard", None)
        recovery = Mock(returncode=0)
        recovery.communicate.return_value = ("OIDC: verify signed-in navigation", None)
        self.launch.side_effect = [self.process, recovery]
        self.inspect.return_value.stdout = "Welcome to Classified Ads"
        login.main()
        self.assertEqual([call.args[0][-1] for call in self.launch.call_args_list],
                         ["login.yaml", login.RESPONSE])
        self.assertNotIn("MAESTRO_PASSWORD", self.launch.call_args.kwargs["env"])

    def test_late_callback_recovers_without_resubmitting_credentials(self):
        self.process.returncode = 1
        self.process.communicate.return_value = ("OIDC: wait for login response", None)
        recovery = Mock(returncode=0)
        recovery.communicate.return_value = ("OIDC: verify return to Home", None)
        self.launch.side_effect = [self.process, recovery]
        login.main()
        first, second = self.launch.call_args_list
        self.assertEqual(first.args[0][-1], "login.yaml")
        self.assertEqual(second.args[0][-1], "shared/login-response.yaml")
        for key in ("MAESTRO_USERNAME", "MAESTRO_PASSWORD", "E2E_USERNAME", "E2E_PASSWORD"):
            self.assertNotIn(key, second.kwargs["env"])
        self.inspect.assert_not_called()

    def test_bad_credentials_use_failed_snapshot_without_retry_or_upload(self):
        self.process.returncode = 1

        def fail(timeout):
            args = self.launch.call_args.args[0]
            directory = Path(args[args.index("--test-output-dir") + 1])
            error = {"hierarchyRoot": {"text": "Invalid username or password. secret"}}
            commands = [{"metadata": {"status": "FAILED", "error": error}}]
            (directory / "commands-login.json").write_text(json.dumps(commands))
            return "OIDC: wait for login response secret", None

        self.process.communicate.side_effect = fail
        with self.assertRaisesRegex(SystemExit, "rejected") as failure:
            login.main()
        self.launch.assert_called_once()
        self.inspect.assert_not_called()
        self.assertNotIn("secret", str(failure.exception) + self.stdout.getvalue())
        args = self.launch.call_args.args[0]
        self.assertFalse(Path(args[args.index("--test-output-dir") + 1]).exists())

    def test_callback_recovery_stops_after_one_failure(self):
        os.environ["SCREENSHOT_MODE"] = "failures"
        self.process.returncode = 1
        self.process.communicate.return_value = ("OIDC: wait for login response", None)
        self.inspect.return_value.stdout = "Save Password? secret"
        with self.assertRaisesRegex(SystemExit, "password prompt"):
            login.main()
        self.assertEqual(self.launch.call_count, 2)
        self.assertTrue((self.temp / "ios-screens/authentication/failed").exists())
        self.assertNotIn("secret", self.stdout.getvalue())

    def test_partial_progress_extends_login_without_exposing_credentials(self):
        self.enterContext(patch("login.time.monotonic", side_effect=[0, 110, 110, 250, 250]))
        self.process.returncode = 0
        first = b"OIDC: enter username secret"
        second = first + b"\nOIDC: enter password"
        self.process.communicate.side_effect = [
            subprocess.TimeoutExpired("maestro", 10, output=first),
            subprocess.TimeoutExpired("maestro", 10, output=second),
            (second.decode(), None),
        ]
        login.main()
        self.assertEqual(self.stdout.getvalue(), "OIDC: enter username\nOIDC: enter password\n")

    def test_slow_driver_does_not_consume_login_stall_budget(self):
        self.enterContext(patch("login.time.monotonic", side_effect=[0, 159, 290, 410]))
        self.process.returncode = 0
        self.process.communicate.side_effect = [
            subprocess.TimeoutExpired("maestro", 10),
            subprocess.TimeoutExpired("maestro", 10, output=b"OIDC: wait for sign-in button"),
            ("OIDC: wait for sign-in button", None),
        ]
        login.main()
        self.assertEqual(self.process.communicate.call_count, 3)

    def test_slow_browser_can_finish_after_three_minutes_without_stalling(self):
        self.enterContext(patch("login.time.monotonic", side_effect=[0, 10, 10, 195, 196]))
        self.process.returncode = 0
        browser = b"OIDC: wait for browser"
        self.process.communicate.side_effect = [
            subprocess.TimeoutExpired("maestro", 10, output=browser),
            subprocess.TimeoutExpired("maestro", 10, output=browser),
            ("OIDC: wait for browser\nOIDC: wait for OpenIddict", None),
        ]
        login.main()
        self.assertEqual(self.process.communicate.call_count, 3)

    @patch("login.capture")
    def test_safari_timeout_after_reload_preserves_evidence_without_resubmission(self, capture):
        os.environ["SCREENSHOT_MODE"] = "failures"
        self.process.returncode = 1
        self.process.communicate.return_value = (
            "OIDC: reload stalled Safari page\nOIDC: wait for reloaded form", None
        )
        self.inspect.return_value.stdout = "Safari couldn't open the page because the server stopped responding."
        with self.assertRaisesRegex(SystemExit, "server stopped responding"):
            login.main()
        self.launch.assert_called_once()
        capture.assert_called_once()

    def test_visible_form_after_failed_browser_wait_resumes_without_opening_app(self):
        self.process.returncode = 1
        self.process.communicate.return_value = ("OIDC: wait for browser", None)
        resumed = Mock(returncode=0)
        resumed.communicate.return_value = ("OIDC: verify signed-in navigation", None)
        self.launch.side_effect = [self.process, resumed]
        with patch("login.failed_screen", return_value="Username Password Remember me"):
            login.main()
        start, resume = self.launch.call_args_list
        self.assertEqual(start.args[0][-1], login.START)
        self.assertEqual(resume.args[0][-1], login.BROWSER)
        self.assertEqual(resume.kwargs["env"]["MAESTRO_RESUME_BROWSER"], "true")
        browser = (login.ROOT / login.BROWSER).read_text()
        self.assertNotIn("launchApp", browser)
        self.assertNotIn("OIDC: start sign-in", browser)
        self.assertIn("runFlow: login-form.yaml", browser)
        form = (login.ROOT / login.FORM).read_text()
        self.assertLess(form.index("verify empty username"), form.index("inputText"))
        self.inspect.assert_not_called()

    def test_discovery_transport_error_restarts_sign_in_once_instead_of_waiting_for_browser(self):
        error = "Connection error fetching discovery document: A TLS error caused the secure connection to fail."
        flow = (login.ROOT / login.BROWSER).read_text(encoding="utf-8")
        self.assertRegex(error, re.search(r'CONNECTION_ERROR: "([^"]+)"', flow)[1])
        self.process.returncode = 1
        self.process.communicate.return_value = ("OIDC: wait for browser\nOIDC: verify discovery connection", None)
        with patch("login.failed_screen", return_value=error), self.assertRaisesRegex(SystemExit, "TLS connection failure"):
            login.main()
        first, retry = self.launch.call_args_list
        self.assertEqual([first.args[0][-1], retry.args[0][-1]], [login.START, login.START])
        self.assertNotIn("MAESTRO_RESTART_LOGIN", first.kwargs["env"])
        self.assertEqual(retry.kwargs["env"]["MAESTRO_RESTART_LOGIN"], "true")
        self.assertEqual(retry.kwargs["env"]["MAESTRO_RESUME_BROWSER"], "true")
        self.inspect.assert_not_called()

    def test_transport_error_after_input_cannot_restart_login(self):
        self.process.returncode = 1
        self.process.communicate.return_value = ("OIDC: wait for OpenIddict\nOIDC: enter username", None)
        with patch("login.failed_screen", return_value="TLS error"), self.assertRaisesRegex(SystemExit, "TLS connection failure"):
            login.main()
        self.launch.assert_called_once()

    def test_certificate_warning_does_not_retry_or_advance_to_credentials(self):
        self.process.returncode = 1
        self.process.communicate.return_value = ("OIDC: wait for browser\nOIDC: verify discovery connection", None)
        with patch("login.failed_screen", return_value="Certificate is invalid"), self.assertRaisesRegex(SystemExit, "trusted TLS"):
            login.main()
        self.launch.assert_called_once()

    def test_stalled_handoff_restarts_once_only_before_input(self):
        self.enterContext(patch("login.signal.SIGKILL", create=True))
        self.enterContext(patch("login.os.killpg", create=True))
        self.enterContext(patch("login.time.monotonic", side_effect=[0, 10, 10, 10, 10, 253, 260, 270]))
        wait = b"OIDC: tap Continue\nOIDC: verify localhost prompt closed\nOIDC: wait for OpenIddict"
        self.process.returncode = -9
        self.process.communicate.side_effect = [
            subprocess.TimeoutExpired("maestro", 10, output=wait),
            subprocess.TimeoutExpired("maestro", 10, output=wait),
            (wait.decode(), None),
        ]
        retry = Mock(returncode=0)
        retry.communicate.return_value = ("OIDC: verify signed-in navigation", None)
        self.launch.side_effect = [self.process, retry]
        login.main()
        self.assertEqual(self.launch.call_args.args[0][-1], login.START)
        self.assertEqual(self.launch.call_args.kwargs["env"]["MAESTRO_RESTART_LOGIN"], "true")
        self.assertEqual(self.launch.call_count, 2)
        self.inspect.assert_not_called()

    def test_stalled_openiddict_wait_reconnects_to_browser_once(self):
        self.enterContext(patch("login.signal.SIGKILL", create=True))
        kill = self.enterContext(patch("login.os.killpg", create=True))
        self.enterContext(patch("login.time.monotonic", side_effect=[0, 10, 10, 253, 260, 270]))
        wait = b"OIDC: wait for OpenIddict"
        self.process.returncode = -9
        self.process.communicate.side_effect = [
            subprocess.TimeoutExpired("maestro", 10, output=wait),
            subprocess.TimeoutExpired("maestro", 10, output=wait),
            (wait.decode(), None),
        ]
        resumed = Mock(returncode=0)
        resumed.communicate.return_value = ("OIDC: verify signed-in navigation", None)
        self.launch.side_effect = [self.process, resumed]
        login.main()
        kill.assert_called_once()
        self.assertEqual(self.launch.call_args.args[0][-1], login.BROWSER)
        self.inspect.assert_not_called()

    def test_stalled_continue_reconnects_to_existing_sheet_once(self):
        self.enterContext(patch("login.signal.SIGKILL", create=True))
        self.enterContext(patch("login.os.killpg", create=True))
        self.enterContext(patch("login.time.monotonic", side_effect=[0, 131, 131, 372, 380, 390]))
        prompt = b"OIDC: tap Continue"
        self.process.returncode = -9
        self.process.communicate.side_effect = [
            subprocess.TimeoutExpired("maestro", 10, output=prompt),
            subprocess.TimeoutExpired("maestro", 10, output=prompt),
            (prompt.decode(), None),
        ]
        resumed = Mock(returncode=0)
        resumed.communicate.return_value = ("OIDC: verify signed-in navigation", None)
        self.launch.side_effect = [self.process, resumed]
        login.main()
        self.assertEqual([call.args[0][-1] for call in self.launch.call_args_list], [login.START, login.BROWSER])
        self.assertEqual(self.launch.call_args.kwargs["env"]["MAESTRO_RESUME_BROWSER"], "true")
        self.inspect.assert_not_called()

    def test_buffered_username_step_on_timeout_blocks_credential_replay(self):
        self.enterContext(patch("login.signal.SIGKILL", create=True))
        self.enterContext(patch("login.os.killpg", create=True))
        self.enterContext(patch("login.time.monotonic", side_effect=[0, 10, 10, 253]))
        wait = b"OIDC: wait for OpenIddict"
        self.process.returncode = -9
        self.process.communicate.side_effect = [
            subprocess.TimeoutExpired("maestro", 10, output=wait),
            subprocess.TimeoutExpired("maestro", 10, output=wait),
            (wait.decode() + "\nOIDC: enter username", None),
        ]
        self.inspect.return_value.stdout = "Remember me"
        with self.assertRaisesRegex(SystemExit, "login form is visible"):
            login.main()
        self.launch.assert_called_once()

    def test_browser_failure_preserves_stage_when_inspection_times_out(self):
        self.process.returncode = 1
        self.process.communicate.return_value = ("OIDC: wait for browser", None)
        self.inspect.side_effect = subprocess.TimeoutExpired("maestro", 90)
        with self.assertRaisesRegex(SystemExit, "wait for browser.*inspection also timed out"):
            login.main()
        self.assertEqual(self.launch.call_count, 2)
        self.assertEqual(self.launch.call_args.args[0][-1], login.BROWSER)

    def test_driver_error_retries_once_then_skips_hierarchy(self):
        self.process.returncode = 1
        self.process.communicate.return_value = ("IOSDriverTimeoutException", None)
        with self.assertRaisesRegex(SystemExit, "starting the iOS driver"):
            login.main()
        self.assertEqual(self.launch.call_count, 2)
        self.inspect.assert_not_called()

    def test_stalled_login_and_unreachable_driver(self):
        self.enterContext(patch("login.signal.SIGKILL", create=True))
        kill = self.enterContext(patch("login.os.killpg", create=True))
        self.enterContext(patch("login.time.monotonic", side_effect=[0, 361]))
        self.process.returncode = -9
        self.process.communicate.side_effect = [subprocess.TimeoutExpired("maestro", 240), ("", None)]
        self.inspect.side_effect = subprocess.TimeoutExpired("maestro", 90)
        with self.assertRaisesRegex(SystemExit, "first login stage"):
            login.main()
        kill.assert_called_once()
        self.inspect.assert_not_called()

    def android(self):
        os.environ.pop("SIMULATOR_UDID")
        os.environ["MOBILE_PLATFORM"] = "android"

    def test_product_search_matches_single_and_combined_accessibility_labels(self):
        products = (login.ROOT / "features/products.yaml").read_text(encoding="utf-8")
        selector = re.search(r'SEARCH_FIELD: "([^"]+)"', products)[1]
        for label in ("Search records", "Search records, Search records", "Search records\nSearch records"):
            self.assertIsNotNone(re.fullmatch(selector, label))
        self.assertIsNone(re.fullmatch(selector, "Search users"))

    def test_both_platforms_use_the_same_sign_in_and_feature_flows(self):
        self.process.returncode = 0
        for platform in ("ios", "android"):
            with self.subTest(platform=platform), patch.dict(os.environ, MOBILE_PLATFORM=platform):
                login.main()
                self.assertEqual(self.launch.call_args.args[0][-1], "login.yaml")
        for folder in ("features", "shared"):
            for flow in (login.ROOT / folder).glob("*.yaml"):
                with self.subTest(flow=flow.name):
                    content = flow.read_text(encoding="utf-8")
                    self.assertNotRegex(content, r"(?m)^\s*platform:|maestro\.platform")

    def test_android_driver_retry_before_login(self):
        self.android()
        self.process.returncode = 1
        self.process.communicate.return_value = ("Android driver not ready in time", None)
        retry = Mock(returncode=0)
        retry.communicate.return_value = ("OIDC: verify signed-in navigation", None)
        self.launch.side_effect = [self.process, retry]
        login.main()
        for call in self.launch.call_args_list:
            self.assertEqual(call.args[0][:2], ["maestro", "test"])
            self.assertEqual(call.args[0][-1], login.START)

    def test_android_form_reconnect_and_auth_gallery(self):
        self.android()
        os.environ["SCREENSHOT_MODE"] = "all"
        self.process.returncode = 1
        self.process.communicate.return_value = ("OIDC: wait for username field", None)
        resumed = Mock(returncode=0)

        def complete(timeout):
            args = self.launch.call_args.args[0]
            folder = Path(args[args.index("--test-output-dir") + 1])
            (folder / "auth-02-login-form.png").write_bytes(b"form")
            (folder / "raw-login.png").write_bytes(b"private")
            return "OIDC: enter username user secret", None

        resumed.communicate.side_effect = complete
        self.launch.side_effect = [self.process, resumed]
        login.main()
        self.assertEqual(self.launch.call_args.args[0][-1], login.BROWSER)
        self.assertEqual(self.launch.call_args.kwargs["env"]["MAESTRO_RESUME_BROWSER"], "true")
        target = self.temp / "android-screens/authentication"
        self.assertEqual(list(target.iterdir()), [target / "02-login-form.png"])
        self.assertNotIn("secret", self.stdout.getvalue())

    def test_android_driver_error_after_input_does_not_replay_credentials(self):
        self.android()
        self.process.returncode = 1
        self.process.communicate.return_value = ("OIDC: enter password\nAndroidDriverTimeoutException", None)
        self.inspect.return_value.stdout = "net::ERR_CERT_AUTHORITY_INVALID"
        with self.assertRaisesRegex(SystemExit, "trusted TLS"):
            login.main()
        self.launch.assert_called_once()

    def test_android_callback_recovery_has_no_credentials(self):
        self.android()
        self.process.returncode = 1
        self.process.communicate.return_value = ("OIDC: submit login", None)
        callback = Mock(returncode=0)
        callback.communicate.return_value = ("OIDC: verify signed-in navigation", None)
        self.launch.side_effect = [self.process, callback]
        login.main()
        self.assertEqual(self.launch.call_args.args[0][-1], login.RESPONSE)
        self.assertNotIn("MAESTRO_PASSWORD", self.launch.call_args.kwargs["env"])
        self.assertNotIn("E2E_PASSWORD", self.launch.call_args.kwargs["env"])
