import unittest

from peer_status import peer_status


class PeerStatusTests(unittest.TestCase):
    def test_stops_during_failure_cleanup(self):
        for conclusion in ("failure", "cancelled", "timed_out"):
            job = {"name": "test / simulator", "status": "in_progress", "steps": [
                {"name": "Smoke", "conclusion": conclusion},
                {"name": "Cleanup", "conclusion": None},
            ]}
            self.assertEqual(peer_status([job], "simulator"), conclusion)

    def test_stops_before_gallery_upload(self):
        step = {"name": "Run authenticated Maestro feature tests", "conclusion": "success"}
        job = {"name": "simulator", "status": "in_progress", "steps": [step]}
        self.assertEqual(peer_status([job], "simulator"), "tests completed")

    def test_waits_only_for_matching_peer(self):
        jobs = [{"name": "test / backend", "status": "completed", "conclusion": "failure"},
                {"name": "test / simulator", "status": "in_progress", "steps": [
                    {"name": "Start", "conclusion": "success"},
                    {"name": "Optional", "conclusion": "skipped"},
                ]}]
        self.assertEqual(peer_status(jobs, "simulator"), "waiting")
        self.assertEqual(peer_status(jobs, "backend"), "failure")
        self.assertEqual(peer_status([], "backend"), "")
