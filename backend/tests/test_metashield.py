import csv
import http.client
import json
import math
import os
import threading
import unittest

from app.adapters.telemetry import CICIDSAdapter
from app.ml.bayesian import BayesianFewShotEngine
from app.ml.drift import ConceptDriftMonitor
from app.ml.network_analyzer import (
    analyze_network_telemetry,
    analyze_tcp_flags,
    classify_flow_direction,
    map_mitre_attack,
    payload_shannon_entropy_bits,
    validate_and_parse_ipv4,
)
from app.ml.novelty import NoveltyDetector
from app.ml.representation import UniversalSecurityRepresentation
from app.ml.train_model import evaluate_ablation
from server import MAX_BODY_BYTES, MetaShieldService, ThreadingTCPServer, create_handler


class TestNetworkAnalyzer(unittest.TestCase):
    def test_ipv4_validation_and_scopes(self):
        ok, octets, scope = validate_and_parse_ipv4("10.0.1.4")
        self.assertTrue(ok)
        self.assertEqual(octets, [10, 0, 1, 4])
        self.assertEqual(scope, "RFC1918_PRIVATE")

        ok_pub, _, scope_pub = validate_and_parse_ipv4("185.220.101.4")
        self.assertTrue(ok_pub)
        self.assertEqual(scope_pub, "PUBLIC")
        self.assertEqual(classify_flow_direction(scope_pub, scope), "INGRESS")
        self.assertEqual(classify_flow_direction(scope, scope_pub), "EGRESS")
        self.assertEqual(classify_flow_direction(scope, scope), "LATERAL")

        ok_bad, _, scope_bad = validate_and_parse_ipv4("999.999.1.1")
        self.assertFalse(ok_bad)
        self.assertEqual(scope_bad, "INVALID")

    def test_tcp_flag_anomalies(self):
        xmas = analyze_tcp_flags("FIN,PSH,URG", "TCP")
        self.assertTrue(xmas["anomalous"])
        self.assertEqual(xmas["state"], "XMAS_SCAN_ANOMALY")

        syn_rst = analyze_tcp_flags("SYN,RST", "TCP")
        self.assertTrue(syn_rst["anomalous"])
        self.assertEqual(syn_rst["state"], "SYN_RST_CONFLICT")

        est = analyze_tcp_flags("PSH,ACK", "TCP")
        self.assertFalse(est["anomalous"])
        self.assertEqual(est["state"], "ESTABLISHED_FLOW")

    def test_payload_shannon_entropy_and_mitre(self):
        self.assertEqual(payload_shannon_entropy_bits(""), 0.0)
        self.assertEqual(payload_shannon_entropy_bits("AAAAAA"), 0.0)
        high_ent = payload_shannon_entropy_bits("a1B2c3D4e5F6g7H8!@#$%^&*")
        self.assertGreater(high_ent, 4.0)

        mitre_sqli = map_mitre_attack("Web / SQLi", is_novel=False)
        self.assertEqual(mitre_sqli["technique_id"], "T1190")
        mitre_zd = map_mitre_attack(None, is_novel=True)
        self.assertEqual(mitre_zd["technique_id"], "OOD-ISOLATE")

    def test_forensics_summary(self):
        summary = analyze_network_telemetry(
            {
                "source_ip": "185.10.2.3",
                "destination_ip": "10.0.1.4",
                "protocol": "SSH",
                "dest_port": 22,
                "duration": 10.0,
                "packet_count": 200,
                "bytes_transferred": 20000,
                "flags": "PSH,ACK",
                "ttl": 64,
                "payload": "SSH-2.0-OpenSSH",
            }
        )
        self.assertEqual(summary["flow_direction"], "INGRESS")
        self.assertEqual(summary["service"], "SSH")
        self.assertEqual(summary["pps"], 20.0)
        self.assertEqual(summary["ttl_profile"], "LINUX_UNIX_64")


class TestMLEngine(unittest.TestCase):
    def setUp(self):
        self.encoder = UniversalSecurityRepresentation()
        self.engine = BayesianFewShotEngine()
        self.novelty = NoveltyDetector()

    def test_representation_sanitizes_nan_and_bounds(self):
        vec = self.encoder.encode(
            {
                "source_ip": "192.168.1.5",
                "destination_ip": "10.0.0.1",
                "protocol": "TCP",
                "bytes_transferred": float("nan"),
                "duration": -5.0,
                "packet_count": -10,
            }
        )
        self.assertEqual(len(vec), 64)
        self.assertTrue(all(math.isfinite(v) for v in vec))

    def test_bayesian_posterior_and_holdout_accuracy(self):
        metrics = evaluate_ablation(self.engine, self.novelty)
        self.assertGreaterEqual(metrics["accuracy"], 95.0)
        self.assertGreaterEqual(metrics["novelty_recall"], 90.0)

    def test_few_shot_adaptation_and_drift_reset(self):
        zd = {
            "source_ip": "185.9.8.7",
            "destination_ip": "10.0.1.4",
            "protocol": "SCTP",
            "dest_port": 31337,
            "duration": 0.05,
            "packet_count": 900,
            "bytes_transferred": 4500000,
            "flags": "URG,XMAS",
            "payload": "/bin/sh powershell x9f8a2c7e1b0^%$#@",
        }
        vec = self.encoder.encode(zd)
        pre = self.engine.forward_detailed(vec)
        self.assertAlmostEqual(sum(pre["probs"]), 1.0, places=4)
        pre_nov = self.novelty.evaluate(
            pre["min_dist"], pre["shannon_entropy"], len(self.engine.classes), pre["margin"]
        )
        self.assertTrue(pre_nov["is_novel"])

        drift = ConceptDriftMonitor()
        drift.add_event(pre_nov["novelty_score"], is_novel=True)
        self.assertGreater(drift.get_drift_percentage(), 0)

        self.engine.adapt([vec for _ in range(5)], class_name="ZeroDay_SCTP_31337")
        drift.reset()
        self.assertEqual(drift.get_drift_percentage(), 0)

        post = self.engine.forward_detailed(vec)
        self.assertEqual(post["predicted_class"], "ZeroDay_SCTP_31337")
        post_nov = self.novelty.evaluate(
            post["min_dist"], post["shannon_entropy"], len(self.engine.classes), post["margin"]
        )
        self.assertFalse(post_nov["is_novel"])


class TestServerAPI(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.service = MetaShieldService()
        cls.httpd = ThreadingTCPServer(("127.0.0.1", 0), create_handler(cls.service))
        cls.port = cls.httpd.server_address[1]
        cls.thread = threading.Thread(target=cls.httpd.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.httpd.shutdown()
        cls.httpd.server_close()

    def _request(self, method: str, path: str, body: dict | None = None):
        conn = http.client.HTTPConnection("127.0.0.1", self.port, timeout=5)
        headers = {"Origin": "http://localhost:3000"}
        raw = None
        if body is not None:
            raw = json.dumps(body).encode("utf-8")
            headers["Content-Type"] = "application/json"
        conn.request(method, path, body=raw, headers=headers)
        resp = conn.getresponse()
        data = resp.read().decode("utf-8")
        resp_headers = dict(resp.getheaders())
        conn.close()
        return resp.status, resp_headers, json.loads(data) if data else None

    def test_security_headers_and_metrics(self):
        status, headers, data = self._request("GET", "/api/v1/metrics")
        self.assertEqual(status, 200)
        self.assertEqual(headers.get("X-Content-Type-Options"), "nosniff")
        self.assertEqual(headers.get("X-Frame-Options"), "DENY")
        self.assertIn("accuracy", data)

    def test_event_ingestion_validation_and_lookup(self):
        # Invalid IPv4 rejected cleanly
        bad_status, _, bad_data = self._request(
            "POST",
            "/api/v1/events",
            {"source_ip": "not-an-ip", "destination_ip": "10.0.1.4", "protocol": "TCP"},
        )
        self.assertEqual(bad_status, 400)
        self.assertIn("error", bad_data)

        # Valid SQLi event classified and enriched with forensics + MITRE
        status, _, ev = self._request(
            "POST",
            "/api/v1/events",
            {
                "source_ip": "185.1.2.3",
                "destination_ip": "10.0.1.4",
                "protocol": "HTTP",
                "dest_port": 80,
                "duration": 0.4,
                "packet_count": 8,
                "bytes_transferred": 1200,
                "payload": "GET /?q=1' UNION SELECT 1,2--",
            },
        )
        self.assertEqual(status, 201)
        self.assertEqual(ev["predicted_class"], "Web / SQLi")
        self.assertEqual(ev["mitre_attack"]["technique_id"], "T1190")
        self.assertEqual(ev["network_forensics"]["flow_direction"], "INGRESS")

        get_status, _, fetched = self._request("GET", f"/api/v1/events/{ev['id']}")
        self.assertEqual(get_status, 200)
        self.assertEqual(fetched["id"], ev["id"])

    def test_payload_size_limit_rejected(self):
        conn = http.client.HTTPConnection("127.0.0.1", self.port, timeout=5)
        oversized = b"x" * (MAX_BODY_BYTES + 100)
        conn.request(
            "POST",
            "/api/v1/events",
            body=oversized,
            headers={"Content-Type": "application/json"},
        )
        resp = conn.getresponse()
        resp.read()
        conn.close()
        self.assertEqual(resp.status, 413)

    def test_adapt_and_evaluate_endpoints(self):
        cat_status, _, cat_data = self._request("GET", "/api/v1/fewshot/catalog")
        self.assertEqual(cat_status, 200)
        self.assertGreaterEqual(len(cat_data), 8)

        # Verify 1-shot fast adaptation on DNS Tunneling / Exfil
        adapt_status, _, adapt_data = self._request(
            "POST", "/api/v1/adapt", {"class_name": "DNS Tunneling / Exfil", "k_shot": 1}
        )
        self.assertEqual(adapt_status, 200)
        self.assertTrue(adapt_data["adaptation"]["updated"])
        self.assertGreaterEqual(adapt_data["evaluation"]["precision"], 80.0)
        self.assertEqual(adapt_data["drift"]["drift_percentage"], 0)

        eval_status, _, eval_data = self._request(
            "GET", "/api/v1/models/evaluate?variance=true&novelty=true"
        )
        self.assertEqual(eval_status, 200)
        self.assertEqual(len(eval_data["results"]), 4)

    def test_cicids_adapter_and_sample_csv(self):
        csv_path = os.path.join(
            os.path.dirname(os.path.dirname(__file__)), "data", "sample_cicids2017.csv"
        )
        adapter = CICIDSAdapter()
        with open(csv_path, "r", encoding="utf-8", newline="") as f:
            rows = list(csv.DictReader(f))
        self.assertGreaterEqual(len(rows), 5)

        for raw in rows:
            tel = adapter.ingest(raw)
            tel.pop("dataset_label", None)
            status, _, resp = self._request("POST", "/api/v1/events", tel)
            self.assertEqual(status, 201)
            self.assertEqual(resp["status"], "KNOWN")

    def test_api_key_authentication_enforced_when_configured(self):
        secured_service = MetaShieldService(api_key="test-secret-key-123")
        httpd = ThreadingTCPServer(("127.0.0.1", 0), create_handler(secured_service))
        port = httpd.server_address[1]
        thread = threading.Thread(target=httpd.serve_forever, daemon=True)
        thread.start()
        try:
            # Missing key -> 401
            conn = http.client.HTTPConnection("127.0.0.1", port, timeout=5)
            conn.request("POST", "/api/v1/events", body=b"{}", headers={"Content-Type": "application/json"})
            r1 = conn.getresponse()
            r1.read()
            conn.close()
            self.assertEqual(r1.status, 401)
            self.assertEqual(r1.getheader("WWW-Authenticate"), "Bearer")

            # Wrong key -> 401
            conn = http.client.HTTPConnection("127.0.0.1", port, timeout=5)
            conn.request(
                "POST",
                "/api/v1/events",
                body=b"{}",
                headers={"Content-Type": "application/json", "X-API-Key": "wrong-key"},
            )
            r2 = conn.getresponse()
            r2.read()
            conn.close()
            self.assertEqual(r2.status, 401)

            # Valid Bearer key -> 201
            conn = http.client.HTTPConnection("127.0.0.1", port, timeout=5)
            conn.request(
                "POST",
                "/api/v1/events",
                body=json.dumps(
                    {"source_ip": "185.1.2.3", "destination_ip": "10.0.1.4", "protocol": "TCP"}
                ).encode("utf-8"),
                headers={
                    "Content-Type": "application/json",
                    "Authorization": "Bearer test-secret-key-123",
                },
            )
            r3 = conn.getresponse()
            r3.read()
            conn.close()
            self.assertEqual(r3.status, 201)
        finally:
            httpd.shutdown()
            httpd.server_close()


if __name__ == "__main__":
    unittest.main()
