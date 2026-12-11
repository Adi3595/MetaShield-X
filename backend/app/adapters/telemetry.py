from abc import ABC, abstractmethod
from datetime import datetime, timezone
from typing import Any, Dict, List


_IANA_PROTO_MAP = {"6": "TCP", "17": "UDP", "1": "ICMP"}


class TelemetryAdapter(ABC):
    """
    Base class for ingesting heterogeneous security telemetry and
    converting it into the Universal Security Representation schema.
    """

    @abstractmethod
    def ingest(self, raw_data: Any) -> Dict[str, Any]:
        """Convert a raw event into a standard dictionary schema."""
        pass

    @abstractmethod
    def batch_ingest(self, raw_data_list: List[Any]) -> List[Dict[str, Any]]:
        pass


class CICIDSAdapter(TelemetryAdapter):
    """
    Adapter specifically designed to handle the CIC-IDS2017 dataset CSV schema.
    """

    def ingest(self, raw_row: Dict[str, Any]) -> Dict[str, Any]:
        # Strip whitespace around CIC-IDS2017 CSV headers
        row = {str(k).strip(): v for k, v in raw_row.items() if k is not None}

        raw_proto = str(row.get("Protocol", "TCP")).strip().upper()
        protocol = _IANA_PROTO_MAP.get(raw_proto, raw_proto or "TCP")

        raw_dur = float(row.get("Flow Duration", 0.0) or 0.0)
        # CIC-IDS2017 stores Flow Duration in microseconds; normalize to seconds
        duration_sec = raw_dur / 1_000_000.0 if raw_dur > 1000.0 else max(0.001, raw_dur)

        fwd_pkts = int(float(row.get("Total Fwd Packets", 0) or 0))
        bwd_pkts = int(float(row.get("Total Backward Packets", 0) or 0))
        fwd_bytes = int(float(row.get("Total Length of Fwd Packets", 0) or 0))
        bwd_bytes = int(float(row.get("Total Length of Bwd Packets", 0) or 0))
        dest_port = int(float(row.get("Destination Port", 80) or 80))

        flags: List[str] = []
        if int(float(row.get("SYN Flag Count", 0) or 0)) > 0:
            flags.append("SYN")
        if int(float(row.get("ACK Flag Count", 0) or 0)) > 0:
            flags.append("ACK")
        if int(float(row.get("PSH Flag Count", 0) or 0)) > 0:
            flags.append("PSH")
        if int(float(row.get("FIN Flag Count", 0) or 0)) > 0:
            flags.append("FIN")
        if int(float(row.get("RST Flag Count", 0) or 0)) > 0:
            flags.append("RST")
        if int(float(row.get("URG Flag Count", 0) or 0)) > 0:
            flags.append("URG")

        return {
            "timestamp": str(row.get("Timestamp") or datetime.now(timezone.utc).isoformat()),
            "source_ip": str(row.get("Source IP", "185.10.2.15")).strip(),
            "destination_ip": str(row.get("Destination IP", "10.0.1.4")).strip(),
            "protocol": protocol,
            "dest_port": dest_port,
            "duration": round(max(0.001, duration_sec), 4),
            "packet_count": max(1, fwd_pkts + bwd_pkts),
            "bytes_transferred": max(0, fwd_bytes + bwd_bytes),
            "flags": ",".join(flags) if flags else "ACK",
            "payload": str(row.get("Payload", "") or ""),
            "dataset_label": str(row.get("Label", "") or "").strip(),
        }

    def batch_ingest(self, raw_data_list: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        return [self.ingest(row) for row in raw_data_list]


class GenericJSONAdapter(TelemetryAdapter):
    """Fallback adapter for generic JSON security events (e.g. SIEM alerts)."""

    def ingest(self, raw_json: Dict[str, Any]) -> Dict[str, Any]:
        return {
            "timestamp": raw_json.get("timestamp", datetime.now(timezone.utc).isoformat()),
            "source_ip": raw_json.get("src_ip", raw_json.get("source", "0.0.0.0")),
            "destination_ip": raw_json.get("dest_ip", raw_json.get("destination", "0.0.0.0")),
            "protocol": raw_json.get("proto", "UNKNOWN"),
            "duration": float(raw_json.get("duration", 0.0)),
            "packet_count": int(raw_json.get("packets", 0)),
            "bytes_transferred": int(raw_json.get("bytes", 0)),
            "raw_metadata": raw_json,
        }

    def batch_ingest(self, raw_data_list: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        return [self.ingest(row) for row in raw_data_list]
