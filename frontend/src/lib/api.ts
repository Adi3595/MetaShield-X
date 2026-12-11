export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export interface FeatureAttribution {
  name: string;
  value: number;
  type: "positive" | "negative";
  prototype_distance: number;
}

export interface ClassProbability {
  class: string;
  probability: number;
  distance: number;
}

export interface NetworkForensics {
  src_scope: string;
  dst_scope: string;
  flow_direction: string;
  service: string;
  tcp_state: string;
  tcp_flag_anomalous: boolean;
  ttl: number;
  ttl_profile: string;
  pps: number;
  kbps: number;
  bytes_per_packet: number;
  payload_entropy_bits: number;
}

export interface MitreAttack {
  tactic: string;
  technique_id: string;
  technique_name: string;
}

export interface ApiEvent {
  id: string;
  timestamp: string;
  source_ip: string;
  destination_ip: string;
  protocol?: string;
  dest_port?: number;
  bytes_transferred?: number;
  packet_count?: number;
  duration?: number;
  predicted_class: string | null;
  confidence: number;
  novelty_score: number;
  shannon_entropy?: number;
  normalized_entropy?: number;
  min_distance?: number;
  margin?: number;
  novelty_reason?: string;
  drift_score?: number;
  drift_percentage?: number;
  risk_score: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  status: string;
  latency_ms?: number;
  top_classes?: ClassProbability[];
  feature_attributions?: FeatureAttribution[];
  embedding_preview?: number[];
  network_forensics?: NetworkForensics;
  mitre_attack?: MitreAttack;
}

export interface MetricsSummary {
  intercepts: number;
  anomalies: number;
  critical: number;
  accuracy: number;
  novelty_recall: number;
  avg_latency_ms: number;
  drift: {
    drift_score: number;
    drift_percentage: number;
    status: string;
    window_samples: number;
    novel_ratio: number;
    adaptation_count: number;
  };
  active_classes: number;
  classes: string[];
  latest_novel: ApiEvent | null;
}
