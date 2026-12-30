import unittest
from unittest.mock import Mock, call, patch

import runner_dns


class RunnerDnsTests(unittest.TestCase):
    @patch("runner_dns.subprocess.run")
    @patch("runner_dns.network")
    def test_only_restores_overridden_service(self, network, run):
        snapshot = Mock()
        network.side_effect = [
            ["Header", "Ethernet", "*Disabled", "Other"],
            ["There aren't any DNS Servers set on Ethernet."], ["example.test"],
            ["10.0.0.1"], [],
        ]
        runner_dns.save(snapshot)
        snapshot.read_text.return_value = snapshot.write_text.call_args.args[0]
        network.side_effect = [["100.100.100.100"], ["100.100.100.100"], ["tail.ts.net"], ["10.0.0.1"]]
        runner_dns.restore(snapshot)
        self.assertEqual(run.call_args_list, [
            call(["sudo", "networksetup", "-setdnsservers", "Ethernet", "Empty"], check=True),
            call(["sudo", "networksetup", "-setsearchdomains", "Ethernet", "example.test"], check=True),
        ])
