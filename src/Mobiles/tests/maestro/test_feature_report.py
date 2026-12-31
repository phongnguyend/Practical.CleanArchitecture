import io
import json
import tempfile
import unittest
import xml.etree.ElementTree as ET
from pathlib import Path
from unittest.mock import patch

import feature_report


class FeatureReportTests(unittest.TestCase):
    def setUp(self):
        self.temp = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.summary = io.StringIO()
        self.log = self.enterContext(patch("sys.stdout", new_callable=io.StringIO))
        self.results = ET.Element("testsuites")
        self.suite = ET.SubElement(self.results, "testsuite")
        self.cases = {
            name: ET.SubElement(self.suite, "testcase", name=name, status="SUCCESS")
            for name in feature_report.FEATURES
        }

    def run_report(self, mode="failures", **options):
        ET.ElementTree(self.results).write(self.temp / "features.xml", encoding="utf-8")
        return feature_report.report(self.temp, self.summary, mode, **options)

    def fail_feature(self, name):
        self.cases[name].set("status", "ERROR")
        ET.SubElement(self.cases[name], "failure").text = "private message"
        bundle = self.temp / "maestro-output" / "session" / name
        images = bundle / "takeScreenshot"
        images.mkdir(parents=True)
        (images / "feature-end.png").write_bytes(b"end")
        (bundle / "screenshot-failure.png").write_bytes(b"raw")
        return bundle

    def test_maestro_config_lists_every_feature_once(self):
        folder = feature_report.ROOT / "features"
        config = (folder / "config.yml").read_text(encoding="utf-8").splitlines()
        self.assertIn("executionOrder:", config)
        self.assertIn("  continueOnFailure: true", config)
        entries = config[config.index("  flowsOrder:") + 1:]
        order = [line.removeprefix("    - ") for line in entries if line.startswith("    - ")]
        self.assertCountEqual(order, feature_report.FEATURES)
        for name in order:
            with self.subTest(feature=name):
                flow = (folder / f"{name}.yaml").read_text(encoding="utf-8")
                self.assertIn(f"name: {name}", flow.splitlines())

    def test_live_progress_reports_starts_and_durations_in_execution_order(self):
        def output():
            yield "\x1b[32m[ INFO]\x1b[0m  Running flow roles\n"
            self.assertEqual(self.log.getvalue(), "Running roles\n")
            yield "[ INFO] Form: verify required field RUNNING\n"
            yield "[ INFO] Form: verify required field FAILED\n"
            yield "\x1b[31m[Failed]\x1b[0m roles (1m 57s) (private screen)\n"
            self.assertIn("❌ Failed roles (1m 57s)", self.log.getvalue())
            yield "[ INFO] Running flow inbox\n"
            yield "[Passed] inbox (49s)\n"
            yield "[ INFO] Running flow unknown\n"
            yield "[Failed] unknown (2s) (private error)\n"

        feature_report.progress(output())
        self.assertEqual(self.log.getvalue().splitlines(), [
            "Running roles", "Form: verify required field", "❌ Failed roles (1m 57s)",
            "Running inbox", "✅ Passed inbox (49s)",
        ])

    @patch("feature_report.time.monotonic", side_effect=[30, 100.3])
    def test_live_progress_uses_elapsed_time_if_cli_omits_duration(self, clock):
        feature_report.progress(["Running flow products", "[Failed] products (private error)"])
        self.assertEqual(self.log.getvalue(), "Running products\n❌ Failed products (1m 10s)\n")

    def test_summary_lists_features_alphabetically_regardless_of_junit_order(self):
        names = sorted(self.cases)
        self.suite[:] = [self.cases[name] for name in reversed(names)]
        self.assertTrue(self.run_report())
        lines = self.summary.getvalue().splitlines()[1:]
        self.assertEqual(lines, [f"- ✅ Passed {name}" for name in names])

    def test_summary_uses_junit_seconds_on_success_and_failure(self):
        self.cases["audit-logs"].set("time", "67.83")
        self.cases["roles"].set("time", "0.516")
        self.fail_feature("roles")
        self.assertFalse(self.run_report())
        self.assertIn("- ✅ Passed audit-logs (1m 8s)", self.summary.getvalue())
        self.assertIn("- ❌ Failed roles (516ms)", self.summary.getvalue())
        self.assertIn("::error::❌ Failed features/roles.yaml (516ms)", self.log.getvalue())

    @patch("feature_report.capture")
    def test_launch_failures_without_traces_report_safe_steps_and_one_simulator_capture(self, capture):
        lines = []
        for name, case in self.cases.items():
            lines.extend([
                f"Running flow {name}",
                "[ INFO] Navigation: restart app RUNNING",
                "private label RUNNING",
                f"[Failed] {name} (5s) (private data)",
            ])
            case.set("status", "ERROR")
            ET.SubElement(case, "failure", message="private (domain=NSPOSIXErrorDomain, code=3): private")
        steps = feature_report.progress(lines)
        self.assertFalse(self.run_report(last_steps=steps, simulator="phone"))
        self.assertEqual(self.summary.getvalue().count("last logged step Navigation: restart app"), len(self.cases))
        self.assertIn("Simulator did not return an app process", self.summary.getvalue())
        self.assertNotIn("private", self.summary.getvalue() + self.log.getvalue())
        capture.assert_called_once_with("phone", self.temp / "ios-screens/failures/suite-end.png")

    @patch("feature_report.capture")
    def test_missing_junit_still_captures_the_final_screen(self, capture):
        self.assertFalse(feature_report.report(self.temp, self.summary, "all", simulator="phone"))
        capture.assert_called_once_with("phone", self.temp / "ios-screens/failures/suite-end.png")

    @patch("feature_report.capture")
    def test_only_capture_suite_end_when_needed_and_enabled(self, capture):
        self.assertTrue(self.run_report(simulator="phone"))
        self.fail_feature("home")
        self.assertFalse(self.run_report(simulator="phone"))
        self.assertFalse(self.run_report("none", simulator="phone"))
        capture.assert_not_called()

    def test_last_step_does_not_carry_over_to_the_next_feature(self):
        steps = feature_report.progress([
            "Running flow roles", "Navigation: restart app RUNNING", "[Passed] roles (20s)",
            "Running flow home", "[Failed] home (3s)",
        ])
        self.cases["home"].set("status", "ERROR")
        ET.SubElement(self.cases["home"], "error").text = "java.net.SocketTimeoutException: private"
        self.assertFalse(self.run_report(last_steps=steps))
        self.assertNotIn("restart app", self.summary.getvalue())
        self.assertIn("Maestro socket timed out", self.summary.getvalue())
        self.assertNotIn("private", self.summary.getvalue() + self.log.getvalue())

    def test_all_features_must_run_once_and_succeed(self):
        self.assertTrue(self.run_report())
        self.assertEqual(self.summary.getvalue().count("✅ Passed "), len(self.cases))
        self.suite.remove(self.cases["products"])
        ET.SubElement(self.suite, "testcase", name="users", status="SUCCESS")
        self.assertFalse(self.run_report())
        self.assertIn("Incomplete products", self.summary.getvalue())
        self.assertIn("Incomplete users", self.summary.getvalue())

    def test_reports_multiple_failures_and_later_passes_without_raw_output(self):
        self.fail_feature("diagnostics")
        bundle = self.fail_feature("notification-playgrounds")
        (bundle / "commands.json").write_text(json.dumps([
            {"command": {"runFlowCommand": {"label": "Channel: Email"}},
             "metadata": {"status": "FAILED", "sequenceNumber": 25, "depth": 0}},
            {"command": {"tapOnElement": {"label": "Channel: refresh history"}},
             "metadata": {"status": "FAILED", "sequenceNumber": 32, "depth": 1,
                          "error": {"hierarchyRoot": "private screen"}}},
        ]))
        feature_report.progress(["private input", "Channel: Email ... private text"])
        self.assertFalse(self.run_report())
        summary = self.summary.getvalue()
        self.assertIn("Failed diagnostics", summary)
        self.assertIn("Channel: Email / Channel: refresh history / step 32 (tapOnElement)", summary)
        self.assertIn("Passed users", summary)
        self.assertNotIn("private", self.log.getvalue() + summary)
        images = self.temp / "ios-screens" / "failures"
        self.assertEqual({path.name for path in images.iterdir()}, {"diagnostics.png", "notification-playgrounds.png"})
        self.assertEqual((images / "diagnostics.png").read_bytes(), b"end")
        self.assertEqual((images / "notification-playgrounds.png").read_bytes(), b"end")

    def test_product_search_reports_only_expected_text_from_the_failed_step(self):
        bundle = self.fail_feature("products")
        (bundle / "commands.json").write_text(json.dumps([{
            "command": {"assertConditionCommand": {
                "label": "Products: verify empty search", "expected": "No records found",
            }},
            "metadata": {"status": "FAILED", "sequenceNumber": 43},
        }]))
        snapshots = bundle / "screen-hierarchy"
        snapshots.mkdir()
        (snapshots / "step-043.json").write_text(json.dumps({"attributes": {"text": "No records found"}}))
        path = snapshots / "step-044-assert-private.json"
        path.write_text(json.dumps({"children": [
            {"attributes": {"text": "private value"}},
            {"attributes": {"text": "Page 1 \u00b7 0 records"}},
        ]}))
        self.assertFalse(self.run_report())
        self.assertIn("empty message absent, zero count present", self.summary.getvalue())
        self.assertNotIn("private", self.log.getvalue() + self.summary.getvalue())

        path.write_text(json.dumps({"attributes": {"text": "private value\nNo records found"}}))
        detail = feature_report.failed_step(bundle)
        self.assertIn("empty message present, zero count absent", detail)
        self.assertNotIn("private", detail)
        path.write_text("incomplete")
        self.assertIn("UI snapshot unavailable", feature_report.failed_step(bundle))

    def test_no_capture_mode_and_unknown_labels(self):
        bundle = self.fail_feature("products")
        (bundle / "commands.json").write_text(json.dumps([
            {"command": {"assertConditionCommand": {"label": "private text"}},
             "metadata": {"status": "FAILED", "sequenceNumber": 13}},
        ]))
        self.assertFalse(self.run_report("none"))
        self.assertIn("step 13 (assertConditionCommand)", self.log.getvalue())
        self.assertNotIn("private", self.log.getvalue())
        self.assertFalse((self.temp / "ios-screens").exists())

    def test_skips_and_incomplete_reports_fail_the_job(self):
        ET.SubElement(self.cases["audit-logs"], "skipped")
        self.assertFalse(self.run_report())
        (self.temp / "features.xml").write_text("<testsuites>")
        self.assertFalse(feature_report.report(self.temp, self.summary, "none"))
