import ipaddress
import math
from typing import Any, Dict, List, Tuple

KNOWN_SERVICES: Dict[int, str] = {
    0: "RAW_IP",
    21: "FTP",
    22: "SSH",
    23: "TELNET",
    25: "SMTP",
    53: "DNS",
    80: "HTTP",
    110: "POP3",
    135: "MSRPC",
    139: "NETBIOS",
    143: "IMAP",
    443: "HTTPS",
    445: "SMB",
    1433: "MSSQL",
    3306: "MYSQL",
    3389: "RDP",
    4444: "C2_METASPLOIT",
    5432: "POSTGRES",
    5900: "VNC",
    6379: "REDIS",
    6667: "IRC_BOTNET",
    8080: "HTTP_PROXY",
    8443: "HTTPS_ALT",
    31337: "ELITE_BACKDOOR",
}

MITRE_ATTACK_MAP: Dict[str, Dict[str, str]] = {
    "DoS / Slowloris": {
        "tactic": "Impact",
        "technique_id": "T1499.001",
        "technique_name": "Endpoint Denial of Service: OS Exhaustion Flood",
    },
    "DDoS / SYN Flood": {
        "tactic": "Impact",
        "technique_id": "T1498.001",
        "technique_name": "Network Denial of Service: Direct Network Flood",
    },
    "Web / SQLi": {
        "tactic": "Initial Access",
        "technique_id": "T1190",
        "technique_name": "Exploit Public-Facing Application",
    },
    "Web / XSS": {
        "tactic": "Execution",
        "technique_id": "T1059.007",
        "technique_name": "Command & Scripting Interpreter: JavaScript",
    },
    "Brute Force / SSH": {
        "tactic": "Credential Access",
        "technique_id": "T1110.001",
        "technique_name": "Brute Force: Password Guessing",
    },
    "Botnet / C&C": {
        "tactic": "Command and Control",
        "technique_id": "T1071.001",
        "technique_name": "Application Layer Protocol: Web Protocols",
    },
    "Infiltration / Port Scan": {
        "tactic": "Discovery",
        "technique_id": "T1046",
        "technique_name": "Network Service Discovery",
    },
    "Ransomware / File IO": {
        "tactic": "Impact",
        "technique_id": "T1486",
        "technique_name": "Data Encrypted for Impact",
    },
    "Data Exfil": {
        "tactic": "Exfiltration",
        "technique_id": "T1041",
        "technique_name": "Exfiltration Over C2 Channel",
    },
    "APT / Beaconing": {
        "tactic": "Command and Control",
        "technique_id": "T1573",
        "technique_name": "Encrypted Channel",
    },
    "DNS Tunneling / Exfil": {
        "tactic": "Exfiltration",
        "technique_id": "T1071.004",
        "technique_name": "Application Layer Protocol: DNS",
    },
    "UDP Amplification / NTP": {
        "tactic": "Impact",
        "technique_id": "T1498.002",
        "technique_name": "Network Denial of Service: Reflection Amplification",
    },
    "ICMP Covert Channel": {
        "tactic": "Command and Control",
        "technique_id": "T1095",
        "technique_name": "Non-Application Layer Protocol (ICMP)",
    },
    "TCP Xmas / Stealth Scan": {
        "tactic": "Discovery",
        "technique_id": "T1046",
        "technique_name": "Network Service Discovery: Xmas/FIN Probe",
    },
    "RDP Lateral Movement": {
        "tactic": "Lateral Movement",
        "technique_id": "T1021.001",
        "technique_name": "Remote Services: Remote Desktop Protocol",
    },
    "ARP / L2 Flood Spoofing": {
        "tactic": "Credential Access",
        "technique_id": "T1557.002",
        "technique_name": "Adversary-in-the-Middle: ARP Cache Poisoning",
    },
    "BGP Routing Hijack Probe": {
        "tactic": "Resource Development",
        "technique_id": "T1584.004",
        "technique_name": "Compromise Infrastructure: BGP Routing",
    },
    "Cryptojacking / Stratum C2": {
        "tactic": "Impact",
        "technique_id": "T1496",
        "technique_name": "Resource Hijacking (Stratum Mining)",
    },
}


def validate_and_parse_ipv4(ip_str: str) -> Tuple[bool, List[int], str]:
    """Validate an IPv4 address and classify its RFC/CIDR address scope."""
    cleaned = (ip_str or "").strip()
    try:
        addr = ipaddress.IPv4Address(cleaned)
    except ipaddress.AddressValueError:
        return False, [0, 0, 0, 0], "INVALID"

    octets = list(addr.packed)
    if addr.is_loopback:
        scope = "LOOPBACK"
    elif addr.is_link_local:
        scope = "LINK_LOCAL"
    elif addr.is_multicast:
        scope = "MULTICAST"
    elif addr.is_private:
        # Check CGNAT 100.64.0.0/10
        if octets[0] == 100 and 64 <= octets[1] <= 127:
            scope = "CGNAT"
        else:
            scope = "RFC1918_PRIVATE"
    else:
        scope = "PUBLIC"

    return True, octets, scope


def is_internal_scope(scope: str) -> bool:
    return scope in ("RFC1918_PRIVATE", "LOOPBACK", "LINK_LOCAL")


def classify_flow_direction(src_scope: str, dst_scope: str) -> str:
    src_int = is_internal_scope(src_scope)
    dst_int = is_internal_scope(dst_scope)
    if src_scope == "INVALID" or dst_scope == "INVALID":
        return "MALFORMED"
    if not src_int and dst_int:
        return "INGRESS"
    if src_int and not dst_int:
        return "EGRESS"
    if src_int and dst_int:
        return "LATERAL"
    return "EXTERNAL_TRANSIT"


def analyze_tcp_flags(flags_str: str, protocol: str) -> Dict[str, Any]:
    """Parse TCP flags and flag state-machine anomalies."""
    proto = (protocol or "TCP").upper()
    tokens = {
        tok.strip().upper()
        for tok in (flags_str or "").replace("|", ",").split(",")
        if tok.strip()
    }
    if proto not in ("TCP", "HTTP", "HTTPS", "SSH", "SMB"):
        return {"flags": sorted(tokens), "state": "NON_TCP", "anomalous": False}

    if "XMAS" in tokens or ({"FIN", "PSH", "URG"}.issubset(tokens)):
        return {"flags": sorted(tokens), "state": "XMAS_SCAN_ANOMALY", "anomalous": True}
    if "NULL" in tokens:
        return {"flags": sorted(tokens), "state": "NULL_SCAN_ANOMALY", "anomalous": True}
    if "SYN" in tokens and "RST" in tokens:
        return {"flags": sorted(tokens), "state": "SYN_RST_CONFLICT", "anomalous": True}
    if "SYN" in tokens and "ACK" not in tokens and "FIN" not in tokens:
        return {"flags": sorted(tokens), "state": "SYN_HALF_OPEN", "anomalous": False}
    if "ACK" in tokens:
        return {"flags": sorted(tokens), "state": "ESTABLISHED_FLOW", "anomalous": False}
    return {"flags": sorted(tokens), "state": "STATELESS_TCP", "anomalous": False}


def identify_service(dest_port: int, protocol: str) -> str:
    if dest_port in KNOWN_SERVICES:
        return KNOWN_SERVICES[dest_port]
    proto = (protocol or "TCP").upper()
    if dest_port >= 49152:
        return f"EPHEMERAL/{proto}"
    if dest_port >= 1024:
        return f"REGISTERED/{proto}"
    return f"PRIVILEGED/{proto}"


def guess_ttl_profile(ttl: int) -> str:
    if ttl <= 2:
        return "HOP_EXHAUSTION_ANOMALY"
    if ttl <= 64:
        return "LINUX_UNIX_64"
    if ttl <= 128:
        return "WINDOWS_128"
    return "NETWORK_APPLIANCE_255"


def payload_shannon_entropy_bits(payload: str) -> float:
    """Compute true Shannon entropy in bits per character/byte [0.0, 8.0]."""
    if not payload:
        return 0.0
    counts: Dict[str, int] = {}
    for ch in payload:
        counts[ch] = counts.get(ch, 0) + 1
    total = len(payload)
    ent = 0.0
    for cnt in counts.values():
        p = cnt / total
        ent -= p * math.log2(p)
    return round(ent, 4)


def map_mitre_attack(predicted_class: str | None, is_novel: bool) -> Dict[str, str]:
    if is_novel or not predicted_class:
        return {
            "tactic": "Unknown / Zero-Day",
            "technique_id": "OOD-ISOLATE",
            "technique_name": "Unseen Behavioral Manifold (Entropy & Mahalanobis Breach)",
        }
    return MITRE_ATTACK_MAP.get(
        predicted_class,
        {
            "tactic": "Adaptive Prototype",
            "technique_id": "CUSTOM-FEWSHOT",
            "technique_name": f"User-Adapted Cluster ({predicted_class})",
        },
    )


def analyze_network_telemetry(telemetry: Dict[str, Any]) -> Dict[str, Any]:
    """Produce structured L3/L4/L7 network forensics metadata for a flow."""
    _, _, src_scope = validate_and_parse_ipv4(telemetry.get("source_ip", ""))
    _, _, dst_scope = validate_and_parse_ipv4(telemetry.get("destination_ip", ""))
    direction = classify_flow_direction(src_scope, dst_scope)

    dur = max(0.001, float(telemetry.get("duration", 1.0)))
    pkts = max(1, int(telemetry.get("packet_count", 1)))
    bytes_t = max(0.0, float(telemetry.get("bytes_transferred", 0.0)))
    port = int(telemetry.get("dest_port", 0))
    proto = str(telemetry.get("protocol", "TCP")).upper()
    ttl = max(1, min(255, int(telemetry.get("ttl", 64))))

    tcp_info = analyze_tcp_flags(str(telemetry.get("flags", "")), proto)
    payload_ent = payload_shannon_entropy_bits(str(telemetry.get("payload", "")))

    return {
        "src_scope": src_scope,
        "dst_scope": dst_scope,
        "flow_direction": direction,
        "service": identify_service(port, proto),
        "tcp_state": tcp_info["state"],
        "tcp_flag_anomalous": tcp_info["anomalous"],
        "ttl": ttl,
        "ttl_profile": guess_ttl_profile(ttl),
        "pps": round(pkts / dur, 2),
        "kbps": round((bytes_t * 8.0) / (dur * 1000.0), 2),
        "bytes_per_packet": round(bytes_t / pkts, 2),
        "payload_entropy_bits": payload_ent,
    }
