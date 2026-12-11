import random
from typing import Any, Dict, List


FEWSHOT_ATTACK_CATALOG: List[Dict[str, Any]] = [
    {
        "name": "DNS Tunneling / Exfil",
        "category": "L7 Exfiltration",
        "mitre_id": "T1071.004",
        "description": "High-entropy base32/hex encoded subdomain queries over UDP/53 to external resolver.",
    },
    {
        "name": "UDP Amplification / NTP",
        "category": "L4 Reflection DDoS",
        "mitre_id": "T1498.002",
        "description": "Asymmetric large UDP amplification flood via port 123/1900 targeting internal edge.",
    },
    {
        "name": "ICMP Covert Channel",
        "category": "L3 C2 Tunnel",
        "mitre_id": "T1095",
        "description": "Oversized high-entropy ICMP Echo payloads carrying covert shell/command beacons.",
    },
    {
        "name": "TCP Xmas / Stealth Scan",
        "category": "L4 Recon",
        "mitre_id": "T1046",
        "description": "Malformed FIN+PSH+URG flag probes sweeping ports with minimal TTL.",
    },
    {
        "name": "RDP Lateral Movement",
        "category": "Internal Pivot",
        "mitre_id": "T1021.001",
        "description": "Internal RFC1918 east-west encrypted sessions targeting TCP/3389.",
    },
    {
        "name": "ARP / L2 Flood Spoofing",
        "category": "L2 MITM",
        "mitre_id": "T1557.002",
        "description": "High-rate internal gratuitous frame bursts spoofing gateway MAC bindings.",
    },
    {
        "name": "BGP Routing Hijack Probe",
        "category": "Control Plane",
        "mitre_id": "T1584.004",
        "description": "External autonomous system TCP/179 peering probes with anomalous TTL/prefix payload.",
    },
    {
        "name": "Cryptojacking / Stratum C2",
        "category": "Resource Hijack",
        "mitre_id": "T1496",
        "description": "Persistent outbound TCP/3333 Stratum mining pool job submissions.",
    },
    {
        "name": "Novelty Cluster #89A2",
        "category": "Zero-Day SCTP",
        "mitre_id": "OOD-ISOLATE",
        "description": "Unclassified high-entropy SCTP/31337 anomalous burst.",
    },
]


def _ext_ip(rng: random.Random) -> str:
    return f"{rng.choice([45, 91, 103, 185, 198, 203])}.{rng.randint(1, 250)}.{rng.randint(1, 250)}.{rng.randint(2, 254)}"


def _int_ip(rng: random.Random) -> str:
    return f"10.0.{rng.randint(1, 8)}.{rng.randint(2, 250)}"


def generate_fewshot_attack_telemetry(attack_name: str, rng: random.Random) -> Dict[str, Any]:
    """Generate realistic telemetry for emerging CN/Cyber few-shot attack families."""
    if attack_name == "DNS Tunneling / Exfil":
        sub = "".join(rng.choices("abcdefghijklmnopqrstuvwxyz234567", k=48))
        return {
            "source_ip": _int_ip(rng),
            "destination_ip": _ext_ip(rng),
            "protocol": "DNS",
            "dest_port": 53,
            "duration": rng.uniform(4.0, 25.0),
            "packet_count": rng.randint(40, 180),
            "bytes_transferred": rng.randint(14000, 75000),
            "ttl": 64,
            "flags": "",
            "payload": f"TXT {sub}.c2-exfil.example",
            "beacon_regularity": rng.uniform(0.75, 0.96),
        }
    if attack_name == "UDP Amplification / NTP":
        pkts = rng.randint(2500, 14000)
        return {
            "source_ip": _ext_ip(rng),
            "destination_ip": _int_ip(rng),
            "protocol": "UDP",
            "dest_port": rng.choice([123, 1900]),
            "duration": rng.uniform(0.1, 1.2),
            "packet_count": pkts,
            "bytes_transferred": pkts * rng.randint(468, 1400),
            "ttl": rng.randint(48, 64),
            "flags": "",
            "payload": "MONLIST_AMPLIFICATION_RESP_" + ("X" * 32),
        }
    if attack_name == "ICMP Covert Channel":
        blob = "".join(rng.choices("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/", k=56))
        return {
            "source_ip": _int_ip(rng),
            "destination_ip": _ext_ip(rng),
            "protocol": "ICMP",
            "dest_port": 0,
            "duration": rng.uniform(8.0, 45.0),
            "packet_count": rng.randint(20, 90),
            "bytes_transferred": rng.randint(18000, 96000),
            "ttl": 64,
            "flags": "",
            "payload": f"ICMP_TUN_{blob}",
            "beacon_regularity": rng.uniform(0.8, 0.98),
        }
    if attack_name == "TCP Xmas / Stealth Scan":
        pkts = rng.randint(1, 4)
        return {
            "source_ip": _ext_ip(rng),
            "destination_ip": _int_ip(rng),
            "protocol": "TCP",
            "dest_port": rng.choice([21, 22, 80, 443, 3389, 8080]),
            "duration": rng.uniform(0.01, 0.15),
            "packet_count": pkts,
            "bytes_transferred": pkts * 44,
            "ttl": rng.randint(1, 2),
            "flags": "FIN,PSH,URG",
            "payload": "",
            "port_spread": rng.uniform(60.0, 240.0),
        }
    if attack_name == "RDP Lateral Movement":
        return {
            "source_ip": _int_ip(rng),
            "destination_ip": _int_ip(rng),
            "protocol": "TCP",
            "dest_port": 3389,
            "duration": rng.uniform(18.0, 120.0),
            "packet_count": rng.randint(350, 2200),
            "bytes_transferred": rng.randint(280000, 2400000),
            "ttl": 128,
            "flags": "PSH,ACK",
            "payload": "mstshash=admin_lateral_rdp_session",
        }
    if attack_name == "ARP / L2 Flood Spoofing":
        pkts = rng.randint(400, 2500)
        return {
            "source_ip": _int_ip(rng),
            "destination_ip": _int_ip(rng),
            "protocol": "ARP",
            "dest_port": 0,
            "duration": rng.uniform(0.2, 2.0),
            "packet_count": pkts,
            "bytes_transferred": pkts * 42,
            "ttl": 1,
            "flags": "",
            "payload": "ARP_IS_AT_00:11:22:33:44:55_GW_SPOOF",
        }
    if attack_name == "BGP Routing Hijack Probe":
        return {
            "source_ip": _ext_ip(rng),
            "destination_ip": _ext_ip(rng),
            "protocol": "TCP",
            "dest_port": 179,
            "duration": rng.uniform(1.0, 8.0),
            "packet_count": rng.randint(12, 60),
            "bytes_transferred": rng.randint(1600, 12000),
            "ttl": rng.randint(1, 3),
            "flags": "PSH,ACK",
            "payload": "BGP_UPDATE_ANNOUNCE_AS64512_PREFIX_HIJACK",
        }
    if attack_name == "Cryptojacking / Stratum C2":
        return {
            "source_ip": _int_ip(rng),
            "destination_ip": _ext_ip(rng),
            "protocol": "TCP",
            "dest_port": 3333,
            "duration": rng.uniform(30.0, 240.0),
            "packet_count": rng.randint(60, 300),
            "bytes_transferred": rng.randint(8000, 48000),
            "ttl": 64,
            "flags": "PSH,ACK",
            "payload": '{"method":"mining.submit","params":["worker1","job9f"]}',
            "beacon_regularity": rng.uniform(0.85, 1.0),
        }
    # Default: Novelty Cluster #89A2
    return {
        "source_ip": _ext_ip(rng),
        "destination_ip": _int_ip(rng),
        "protocol": "SCTP",
        "dest_port": 31337,
        "duration": rng.uniform(0.02, 0.15),
        "packet_count": rng.randint(500, 1800),
        "bytes_transferred": rng.randint(2_800_000, 9_500_000),
        "ttl": 2,
        "flags": "URG,XMAS",
        "payload": "/bin/sh powershell " + "".join(rng.choices("abcdef0123456789^%$#@", k=40)),
        "port_spread": rng.uniform(45.0, 140.0),
        "beacon_regularity": rng.uniform(0.75, 0.98),
    }
