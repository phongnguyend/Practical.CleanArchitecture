import unittest

from select_iphone import select_iphone


class SelectIPhoneTests(unittest.TestCase):
    phone = {"name": "iPhone 17", "deviceTypeIdentifier": "type.iPhone-17"}

    def test_preserves_hardware_suffix_and_matching_model(self):
        runtime = "com.apple.CoreSimulator.SimRuntime.iOS-27-2-iPhone19-1"
        devices = {
            runtime: [self.phone],
            "runtime.iOS-27-1": [{"name": "iPhone 16", "deviceTypeIdentifier": "type.iPhone-16"}],
        }
        self.assertEqual(select_iphone(devices), ("type.iPhone-17", runtime))

    def test_compares_numeric_versions_including_patch(self):
        devices = {f"runtime.iOS-{v}": [self.phone] for v in ("26-9", "26-10", "26-10-1")}
        self.assertEqual(select_iphone(devices)[1], "runtime.iOS-26-10-1")

    def test_prefers_full_size_login_viewport_to_se(self):
        devices = {"runtime.iOS-26-2": [
            self.phone, {"name": "iPhone SE", "deviceTypeIdentifier": "type.iPhone-SE-3rd-generation"},
        ]}
        self.assertEqual(select_iphone(devices), ("type.iPhone-17", "runtime.iOS-26-2"))

    def test_prefers_standard_phone_over_specialty_model(self):
        devices = {
            "runtime.iOS-27-2": [self.phone, {"name": "iPhone Ultra", "deviceTypeIdentifier": "type.iPhone-Ultra"}],
        }
        self.assertEqual(select_iphone(devices), ("type.iPhone-17", "runtime.iOS-27-2"))

    def test_falls_back_when_only_specialty_model_is_available(self):
        devices = {"runtime.iOS-27-2": [{"name": "iPhone Ultra", "deviceTypeIdentifier": "type.iPhone-Ultra"}]}
        self.assertEqual(select_iphone(devices), ("type.iPhone-Ultra", "runtime.iOS-27-2"))

    def test_rejects_unusable_profiles(self):
        devices = {
            "runtime.iOS-unknown": [self.phone],
            "runtime.watchOS-27": [self.phone],
            "runtime.iOS-27": [{"name": "iPad", "deviceTypeIdentifier": "type.iPad"}],
        }
        with self.assertRaisesRegex(SystemExit, "No available iPhone"):
            select_iphone(devices)
