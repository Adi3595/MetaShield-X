"""
MetaShield-X Computer Networks Socket Traffic Generator.

Generates real local TCP/UDP loopback socket traffic against an embedded
ephemeral sink server, measures actual flow bytes/packets/duration, and
streams the resulting L3/L4/L7 telemetry into the MetaShield-X inference API.

Usage examples:
  python cn_traffic_gen.py --mode mixed --count 12
  python cn_traffic_gen.py --mode dns-tunnel --count 5
  python cn_traffic_gen.py --mode port-scan --count 8
"""

import argparse
import csv
from datetime import datetime, timezone
import json
import os
import random
import socket
import threading
import time
import urllib.error
import urllib.request
from typing import Any, Dict, List, Tuple

from app.adapters.telemetry import CICIDSAdapter


def _start_tcp_sink() -> Tuple[socket.socket, int]:
    srv = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    srv.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    srv.bind(("127.0.0.1", 0))
    srv.listen(32)
    port = srv.getsockname()[1]

    def _serve() -> None:
        while True:
            try:
                conn, _ = srv.accept()
                with conn:
                    conn.settimeout(0.2)
                    try:
                        conn.recv(4096)
                    except OSError:
                        pass
            except OSError:
                break

    threading.Thread(target=_serve, daemon=True).start()
    return srv, port


def _start_udp_sink() -> Tuple[socket.socket, int]:
    srv = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    srv.bind(("127.0.0.1", 0))
    port = srv.getsockname()[1]

    def _serve() -> None:
        while True:
            try:
                srv.recvfrom(8192)
            except OSError:
                break

    threading.Thread(target=_serve, daemon=True).start()
    return srv, port


def send_real_tcp_flow(sink_port: int, payload: bytes, repeat: int = 1) -> Tuple[int, int, float]:
    """Open real TCP socket(s) to loopback sink and measure bytes, packets, duration."""
    t0 = time.perf_counter()
    total_bytes = 0
    total_pkts = 0
    for _ in range(repeat):
        try:
            with socket.create_connection(("127.0.0.1", sink_port), timeout=1.0) as sock:
                if payload:
                    sock.sendall(payload)
                    total_bytes += len(payload)
                total_pkts += 2  # handshake + data/fin approximation
        except OSError:
            total_pkts += 1
    duration = max(0.01, time.perf_counter() - t0)
    return total_bytes, total_pkts, duration


def send_real_udp_flow(sink_port: int, payload: bytes, repeat: int = 1) -> Tuple[int, int, float]:
    """Send real UDP datagrams to loopback sink and measure bytes, packets, duration."""
    t0 = time.perf_counter()
    total_bytes = 0
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sock:
        for _ in range(repeat):
            sock.sendto(payload, ("127.0.0.1", sink_port))
            total_bytes += len(payload)
    duration = max(0.01, time.perf_counter() - t0)
    return total_bytes, repeat, duration


def build_profile_telemetry(
    mode: str, tcp_port: int, udp_port: int, rng: random.Random
) -> Dict[str, Any]:
    if mode == "sqli":
        raw = b"GET /search?q=1' UNION SELECT username,password FROM users-- HTTP/1.1\r\nHost: local\r\n\r\n"
        b_sent, pkts, dur = send_real_tcp_flow(tcp_port, raw, repeat=3)
        return {
            "source_ip": f"185.14.{rng.randint(1, 250)}.{rng.randint(2, 250)}",
            "destination_ip": "10.0.1.8",
            "protocol": "HTTP",
            "dest_port": 80,
            "bytes_transferred": max(b_sent, 900),
            "packet_count": pkts,
            "duration": round(dur * 15, 3),
            "flags": "PSH,ACK",
            "ttl": 64,
            "payload": raw.decode("utf-8"),
        }

    if mode == "slowloris":
        raw = b"GET / HTTP/1.1\r\nHost: target\r\nX-a: keep-alive\r\n"
        b_sent, pkts, _ = send_real_tcp_flow(tcp_port, raw, repeat=12)
        return {
            "source_ip": f"45.10.{rng.randint(1, 250)}.{rng.randint(2, 250)}",
            "destination_ip": "10.0.1.4",
            "protocol": "HTTP",
            "dest_port": 80,
            "bytes_transferred": b_sent * 4,
            "packet_count": pkts * 2,
            "duration": round(rng.uniform(35.0, 95.0), 2),
            "flags": "PSH,ACK",
            "ttl": 64,
            "payload": raw.decode("utf-8"),
        }

    if mode == "syn-flood":
        b_sent, pkts, dur = send_real_tcp_flow(tcp_port, b"", repeat=40)
        return {
            "source_ip": f"91.184.{rng.randint(1, 250)}.{rng.randint(2, 250)}",
            "destination_ip": "10.0.1.4",
            "protocol": "TCP",
            "dest_port": 443,
            "bytes_transferred": max(b_sent, pkts * 54) * 200,
            "packet_count": pkts * 200,
            "duration": round(min(dur * 4, 0.8), 3),
            "flags": "SYN",
            "ttl": 52,
            "payload": "",
        }

    if mode == "dns-tunnel":
        sub = "".join(rng.choices("abcdefghijklmnopqrstuvwxyz234567", k=52))
        raw = f"TXT {sub}.c2-exfil.example".encode("utf-8")
        b_sent, pkts, dur = send_real_udp_flow(udp_port, raw, repeat=25)
        return {
            "source_ip": f"10.0.2.{rng.randint(10, 200)}",
            "destination_ip": f"198.51.{rng.randint(1, 250)}.{rng.randint(2, 250)}",
            "protocol": "DNS",
            "dest_port": 53,
            "bytes_transferred": b_sent * 8,
            "packet_count": pkts * 3,
            "duration": round(max(dur * 100, 6.0), 2),
            "flags": "",
            "ttl": 64,
            "beacon_regularity": 0.88,
            "payload": raw.decode("utf-8"),
        }

    if mode == "port-scan":
        # Probe closed/open loopback ports rapidly
        probed = 0
        t0 = time.perf_counter()
        for offset in range(12):
            try:
                with socket.create_connection(("127.0.0.1", tcp_port + offset + 1), timeout=0.03):
                    probed += 1
            except OSError:
                probed += 1
        dur = max(0.02, time.perf_counter() - t0)
        return {
            "source_ip": f"103.22.{rng.randint(1, 250)}.{rng.randint(2, 250)}",
            "destination_ip": "10.0.1.4",
            "protocol": "TCP",
            "dest_port": rng.choice([21, 22, 23, 80, 443, 3389]),
            "bytes_transferred": probed * 44,
            "packet_count": 3,
            "duration": round(dur, 3),
            "flags": "FIN,PSH,URG",
            "ttl": 2,
            "port_spread": 85.0,
            "payload": "",
        }

    if mode == "stratum":
        raw = b'{"method":"mining.submit","params":["worker1","job9f"]}'
        b_sent, pkts, _ = send_real_tcp_flow(tcp_port, raw, repeat=15)
        return {
            "source_ip": f"10.0.3.{rng.randint(5, 220)}",
            "destination_ip": f"45.77.{rng.randint(1, 250)}.{rng.randint(2, 250)}",
            "protocol": "TCP",
            "dest_port": 3333,
            "bytes_transferred": b_sent * 12,
            "packet_count": pkts * 4,
            "duration": round(rng.uniform(35.0, 120.0), 2),
            "flags": "PSH,ACK",
            "ttl": 64,
            "beacon_regularity": 0.92,
            "payload": raw.decode("utf-8"),
        }

    # Zero-day anomalous SCTP burst
    raw = ("/bin/sh powershell " + "".join(rng.choices("abcdef0123456789^%$#@", k=40))).encode("utf-8")
    b_sent, pkts, _ = send_real_udp_flow(udp_port, raw, repeat=30)
    return {
        "source_ip": f"185.220.{rng.randint(1, 250)}.{rng.randint(2, 250)}",
        "destination_ip": "10.0.1.4",
        "protocol": "SCTP",
        "dest_port": 31337,
        "bytes_transferred": max(b_sent * 1800, 3_200_000),
        "packet_count": pkts * 30,
        "duration": 0.08,
        "flags": "URG,XMAS",
        "ttl": 2,
        "port_spread": 75.0,
        "beacon_regularity": 0.85,
        "payload": raw.decode("utf-8"),
    }


def post_event(api_url: str, event: Dict[str, Any], api_key: str = "") -> Dict[str, Any]:
    event["timestamp"] = datetime.now(timezone.utc).isoformat()
    data = json.dumps(event).encode("utf-8")
    headers = {"Content-Type": "application/json"}
    if api_key:
        headers["X-API-Key"] = api_key
    req = urllib.request.Request(
        f"{api_url.rstrip('/')}/api/v1/events",
        data=data,
        headers=headers,
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=5) as resp:
        return json.loads(resp.read().decode("utf-8"))


def replay_cicids_csv(csv_path: str, api_url: str, interval: float, api_key: str = "") -> List[Dict[str, Any]]:
    adapter = CICIDSAdapter()
    results: List[Dict[str, Any]] = []
    with open(csv_path, "r", encoding="utf-8", newline="") as f:
        rows = list(csv.DictReader(f))
    print(f"Replaying {len(rows)} CIC-IDS2017 rows from {csv_path}")
    for idx, raw_row in enumerate(rows):
        tel = adapter.ingest(raw_row)
        gt_label = tel.pop("dataset_label", "")
        res = post_event(api_url, tel, api_key=api_key)
        results.append(res)
        pred = res.get("predicted_class") or "UNKNOWN BEHAVIOR"
        conf = round(float(res.get("confidence", 0.0)) * 100, 1)
        print(
            f"[{idx+1}/{len(rows)}] GT={gt_label or 'N/A':26s} -> {res.get('status'):7s} | "
            f"{pred:24s} | conf={conf:5.1f}%"
        )
        if idx + 1 < len(rows) and interval > 0:
            time.sleep(interval)
    return results


def main() -> None:
    parser = argparse.ArgumentParser(description="MetaShield-X CN Socket & CSV Traffic Generator")
    parser.add_argument(
        "--mode",
        default="mixed",
        choices=["mixed", "sqli", "slowloris", "syn-flood", "dns-tunnel", "port-scan", "stratum", "zero-day", "csv-replay"],
        help="Traffic pattern to generate over local sockets or replay from CIC-IDS2017 CSV",
    )
    parser.add_argument(
        "--csv",
        default=os.path.join(os.path.dirname(__file__), "data", "sample_cicids2017.csv"),
        help="Path to CIC-IDS2017 CSV file when --mode csv-replay",
    )
    parser.add_argument("--count", type=int, default=8, help="Number of flows to generate")
    parser.add_argument("--interval", type=float, default=0.5, help="Seconds between flows")
    parser.add_argument("--api", default="http://127.0.0.1:8000", help="MetaShield-X backend URL")
    parser.add_argument("--api-key", default=os.environ.get("METASHIELD_API_KEY", ""), help="Optional API key")
    args = parser.parse_args()

    if args.mode == "csv-replay":
        replay_cicids_csv(args.csv, args.api, args.interval, api_key=args.api_key)
        return

    rng = random.Random()
    tcp_srv, tcp_port = _start_tcp_sink()
    udp_srv, udp_port = _start_udp_sink()
    modes = ["sqli", "slowloris", "syn-flood", "dns-tunnel", "port-scan", "stratum", "zero-day"]

    print(f"Started loopback TCP sink :{tcp_port} & UDP sink :{udp_port}")
    try:
        for i in range(args.count):
            chosen = rng.choice(modes) if args.mode == "mixed" else args.mode
            tel = build_profile_telemetry(chosen, tcp_port, udp_port, rng)
            try:
                res = post_event(args.api, tel, api_key=args.api_key)
                label = res.get("predicted_class") or "UNKNOWN BEHAVIOR"
                conf = round(float(res.get("confidence", 0.0)) * 100, 1)
                nov = round(float(res.get("novelty_score", 0.0)) * 100, 1)
                print(
                    f"[{i+1}/{args.count}] {chosen:10s} -> {res.get('status'):7s} | "
                    f"{label:26s} | conf={conf:5.1f}% nov={nov:5.1f}% | {res.get('latency_ms')}ms"
                )
            except urllib.error.URLError as exc:
                print(f"[{i+1}/{args.count}] Failed to reach {args.api}: {exc}")
            if i + 1 < args.count:
                time.sleep(max(0.0, args.interval))
    finally:
        tcp_srv.close()
        udp_srv.close()


if __name__ == "__main__":
    main()
