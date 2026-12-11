import hashlib
import math
from typing import Any, Dict, List, Tuple

from app.ml.network_analyzer import (
    analyze_tcp_flags,
    is_internal_scope,
    payload_shannon_entropy_bits,
    validate_and_parse_ipv4,
)

FEATURE_GROUPS: List[Tuple[str, int, int]] = [
    ("Traffic Volume & Payload Size", 0, 8),
    ("Flow Duration & Rate Dynamics", 8, 16),
    ("Protocol & Transport Profile", 16, 24),
    ("Destination Port & Service Risk", 24, 32),
    ("Network Topology & IP Structure", 32, 40),
    ("TCP Flags & Session Behavior", 40, 48),
    ("Payload Entropy & Signature Density", 48, 56),
    ("Micro-Flow Structural Hash", 56, 64),
]

PROTOCOL_DEFAULTS: Dict[str, Dict[str, Any]] = {
    "TCP": {"bytes": 1200.0, "packets": 14, "duration": 2.5, "port": 443, "flags": "ACK"},
    "UDP": {"bytes": 640.0, "packets": 8, "duration": 1.0, "port": 53, "flags": ""},
    "ICMP": {"bytes": 512.0, "packets": 10, "duration": 0.5, "port": 0, "flags": ""},
    "HTTP": {"bytes": 1850.0, "packets": 12, "duration": 0.8, "port": 80, "flags": "PSH,ACK"},
    "HTTPS": {"bytes": 2400.0, "packets": 16, "duration": 1.2, "port": 443, "flags": "PSH,ACK"},
    "SSH": {"bytes": 1100.0, "packets": 24, "duration": 8.0, "port": 22, "flags": "PSH,ACK"},
    "DNS": {"bytes": 320.0, "packets": 4, "duration": 0.2, "port": 53, "flags": ""},
    "SMB": {"bytes": 48000.0, "packets": 180, "duration": 4.5, "port": 445, "flags": "PSH,ACK"},
}


def _safe_float(val: Any, default: float, min_val: float, max_val: float) -> float:
    if val is None or val == "":
        return default
    try:
        num = float(val)
    except (TypeError, ValueError):
        return default
    if math.isnan(num) or math.isinf(num):
        return default
    return max(min_val, min(max_val, num))


def _safe_int(val: Any, default: int, min_val: int, max_val: int) -> int:
    if val is None or val == "":
        return default
    try:
        num = int(float(val))
    except (TypeError, ValueError):
        return default
    return max(min_val, min(max_val, num))


def _sanitize_text(val: Any, max_len: int = 2048) -> str:
    raw = str(val or "")[:max_len]
    # Strip ASCII control chars except CR/LF/TAB to prevent log/control injection
    return "".join(ch for ch in raw if ch >= " " or ch in ("\n", "\r", "\t"))


class UniversalSecurityRepresentation:
    """
    Standardizes heterogeneous L3/L4/L7 security telemetry into a calibrated
    64-dimensional numeric vector with interpretable feature groups.
    """

    def __init__(self, target_dim: int = 64):
        self.target_dim = target_dim

    def normalize_telemetry(self, telemetry: Dict[str, Any]) -> Dict[str, Any]:
        protocol = _sanitize_text(telemetry.get("protocol", "TCP"), 24).upper().strip() or "TCP"
        defaults = PROTOCOL_DEFAULTS.get(protocol, PROTOCOL_DEFAULTS["TCP"])

        bytes_transferred = _safe_float(
            telemetry.get("bytes_transferred", telemetry.get("byte_count")),
            defaults["bytes"],
            0.0,
            1e12,
        )
        packet_count = _safe_int(telemetry.get("packet_count"), defaults["packets"], 1, 10_000_000)
        duration = _safe_float(telemetry.get("duration"), defaults["duration"], 0.001, 86400.0)
        dest_port = _safe_int(
            telemetry.get("dest_port", telemetry.get("port")), defaults["port"], 0, 65535
        )
        ttl = _safe_int(telemetry.get("ttl"), 64, 1, 255)
        flags = _sanitize_text(telemetry.get("flags", defaults["flags"]), 64).upper()
        payload = _sanitize_text(telemetry.get("payload", telemetry.get("raw_payload", "")), 2048)
        source_ip = _sanitize_text(telemetry.get("source_ip", "0.0.0.0"), 45).strip() or "0.0.0.0"
        destination_ip = _sanitize_text(telemetry.get("destination_ip", "0.0.0.0"), 45).strip() or "0.0.0.0"

        return {
            "source_ip": source_ip,
            "destination_ip": destination_ip,
            "protocol": protocol,
            "bytes_transferred": bytes_transferred,
            "packet_count": packet_count,
            "duration": duration,
            "dest_port": dest_port,
            "ttl": ttl,
            "flags": flags,
            "payload": payload,
            "port_spread": _safe_float(telemetry.get("port_spread"), 1.0, 1.0, 65535.0),
            "beacon_regularity": _safe_float(telemetry.get("beacon_regularity"), 0.0, 0.0, 1.0),
        }

    def encode(self, telemetry: Dict[str, Any]) -> List[float]:
        """Encode normalized L3/L4/L7 telemetry into a 64-dimensional vector."""
        t = self.normalize_telemetry(telemetry)
        vec = [0.0] * self.target_dim

        bytes_t = t["bytes_transferred"]
        pkts = float(t["packet_count"])
        dur = t["duration"]
        port = t["dest_port"]
        proto = t["protocol"]
        flags = t["flags"]
        payload = t["payload"]
        ttl = t["ttl"]

        bpp = bytes_t / max(pkts, 1.0)
        pps = pkts / max(dur, 0.005)
        bps = bytes_t / max(dur, 0.005)

        # Group 0 (0..7): Traffic Volume & Payload Size
        vec[0] = math.log1p(bytes_t) / 6.0
        vec[1] = math.log1p(pkts) / 4.0
        vec[2] = math.log1p(bpp) / 3.0
        vec[3] = 2.0 if bytes_t > 1_000_000 else 0.0
        vec[4] = 2.0 if bpp < 85.0 else 0.0
        vec[5] = 2.0 if bpp > 700.0 else 0.0
        vec[6] = min(3.0, math.sqrt(pkts) / 40.0)
        vec[7] = math.tanh((bytes_t - 5000.0) / 50000.0) * 1.5

        # Group 1 (8..15): Flow Duration & Rate Dynamics
        vec[8] = math.log1p(dur) / 2.0
        vec[9] = math.log1p(pps) / 4.0
        vec[10] = math.log1p(bps) / 6.0
        vec[11] = 2.2 if dur > 20.0 and pps < 5.0 else 0.0
        vec[12] = 2.2 if pps > 500.0 else 0.0
        vec[13] = 2.0 if dur < 0.35 else 0.0
        vec[14] = min(2.5, t["beacon_regularity"] * 2.5)
        vec[15] = min(2.5, math.log1p(t["port_spread"]) / 1.5)

        # Group 2 (16..23): Protocol & Transport Profile
        vec[16] = 2.0 if proto == "TCP" else 0.0
        vec[17] = 2.0 if proto == "UDP" else 0.0
        vec[18] = 2.0 if proto == "ICMP" else 0.0
        vec[19] = 2.2 if proto in ("HTTP", "HTTPS") else 0.0
        vec[20] = 2.2 if proto == "SSH" or port == 22 else 0.0
        vec[21] = 2.2 if proto == "DNS" or port == 53 else 0.0
        vec[22] = 2.2 if proto == "SMB" or port in (139, 445) else 0.0
        vec[23] = 2.0 if proto not in PROTOCOL_DEFAULTS else 0.0

        # Group 3 (24..31): Destination Port & Service Risk
        vec[24] = 2.0 if port in (80, 443, 8080, 8443) else 0.0
        vec[25] = 2.2 if port in (22, 179) else 0.0
        vec[26] = 2.2 if port in (445, 139, 3389) else 0.0
        vec[27] = 2.0 if port in (3333, 4444, 6667, 1337, 9001, 31337) else 0.0
        vec[28] = 1.5 if 0 < port < 1024 else 0.0
        vec[29] = 1.5 if port >= 1024 else 0.0
        vec[30] = port / 25000.0
        vec[31] = 2.0 if port in (0, 123, 1900) else 0.0

        # Group 4 (32..39): Network Topology & IP Structure
        _, src_oct, src_scope = validate_and_parse_ipv4(t["source_ip"])
        _, dst_oct, dst_scope = validate_and_parse_ipv4(t["destination_ip"])
        src_priv = is_internal_scope(src_scope)
        dst_priv = is_internal_scope(dst_scope)
        vec[32] = 0.0 if src_priv else 2.0
        vec[33] = 2.0 if dst_priv else 0.0
        vec[34] = 2.0 if (not src_priv and dst_priv) else 0.0
        vec[35] = 2.0 if (src_priv and not dst_priv) else 0.0
        vec[36] = 2.0 if (src_priv and dst_priv) else 0.0
        vec[37] = sum(abs(a - b) for a, b in zip(src_oct, dst_oct)) / 400.0
        vec[38] = (src_oct[0] + src_oct[3]) / 255.0
        vec[39] = (dst_oct[0] + dst_oct[3]) / 255.0

        # Group 5 (40..47): TCP Flags & Session Behavior (includes TTL anomaly)
        tcp_info = analyze_tcp_flags(flags, proto)
        vec[40] = 2.2 if "SYN" in flags and "ACK" not in flags else 0.0
        vec[41] = 1.8 if "ACK" in flags else 0.0
        vec[42] = 1.8 if "PSH" in flags else 0.0
        vec[43] = 2.0 if ("RST" in flags or "FIN" in flags) else 0.0
        vec[44] = 2.2 if tcp_info["anomalous"] else 0.0
        vec[45] = 1.5 if (proto == "TCP" and not flags) else (0.6 if ttl <= 2 else 0.0)
        vec[46] = min(2.5, (pkts / max(1.0, bytes_t / 500.0)) * 0.5)
        vec[47] = 2.0 if (dur > 10.0 and bpp < 200.0) else 0.0

        # Group 6 (48..55): Payload Entropy & Signature Density
        pl_lower = payload.lower()
        pl_ent_norm = min(1.0, payload_shannon_entropy_bits(payload) / 6.5)
        sqli_hits = sum(tok in pl_lower for tok in ("select", "union", "drop", "or 1=1", "--", "sleep(", "'"))
        xss_hits = sum(tok in pl_lower for tok in ("<script", "onerror", "onload", "alert(", "javascript:", "<img"))
        cmd_hits = sum(tok in pl_lower for tok in ("/bin/sh", "powershell", "wget", "curl", "chmod", "whoami"))
        vec[48] = pl_ent_norm * 2.5
        vec[49] = min(2.8, sqli_hits * 0.9)
        vec[50] = min(2.8, xss_hits * 0.9)
        vec[51] = min(2.8, cmd_hits * 0.9)
        vec[52] = min(2.5, len(payload) / 120.0)
        vec[53] = 2.0 if (pl_ent_norm > 0.72 and len(payload) > 16) else 0.0
        vec[54] = 2.0 if (proto in ("HTTP", "HTTPS") and sqli_hits == 0 and xss_hits == 0 and len(payload) > 0) else 0.0
        vec[55] = sum(1 for c in payload if not c.isalnum() and not c.isspace()) / max(len(payload), 1) * 2.0

        # Group 7 (56..63): Micro-Flow Structural Hash (bounded [-0.35, 0.35])
        sig = f"{proto}:{port}:{int(math.log1p(bytes_t))}:{int(math.log1p(pkts))}:{t['source_ip']}:{t['destination_ip']}"
        digest = hashlib.sha256(sig.encode()).digest()
        for i in range(8):
            vec[56 + i] = ((float(digest[i]) / 255.0) - 0.5) * 0.7

        return vec[: self.target_dim]

    def get_feature_groups(self) -> List[Tuple[str, int, int]]:
        return FEATURE_GROUPS
