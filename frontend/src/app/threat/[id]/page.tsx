"use client";

import React, { use, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { motion } from "framer-motion";
import { Card } from "@/components/ui/Card";
import { PageShell } from "@/components/ui/NavShell";
import { API_BASE_URL, ApiEvent } from "@/lib/api";
import { ShieldAlert, Fingerprint, Activity, Network, X } from "lucide-react";

export default function ThreatProfile({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const resolvedParams = use(params);
  const searchParams = useSearchParams();
  const [isTopologyOpen, setIsTopologyOpen] = useState(false);
  const [eventDetail, setEventDetail] = useState<ApiEvent | null>(null);

  useEffect(() => {
    const fetchDetail = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/v1/events/${resolvedParams.id}`);
        if (res.ok) {
          const data: ApiEvent = await res.json();
          setEventDetail(data);
        }
      } catch {
        // Fallback to URL params
      }
    };
    fetchDetail();
  }, [resolvedParams.id]);

  useEffect(() => {
    if (!isTopologyOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsTopologyOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isTopologyOpen]);

  const threat =
    eventDetail?.predicted_class ||
    (eventDetail?.status === "UNKNOWN" ? "UNKNOWN BEHAVIOR" : null) ||
    searchParams.get("threat") ||
    "UNKNOWN";
  const source = eventDetail?.source_ip || searchParams.get("source") || "N/A";
  const dest = eventDetail?.destination_ip || searchParams.get("dest") || "N/A";
  const time = eventDetail
    ? new Date(eventDetail.timestamp).toLocaleTimeString("en-US", { hour12: false })
    : searchParams.get("time") || "N/A";
  const risk = eventDetail?.risk_score || searchParams.get("risk") || "UNKNOWN";
  const confidence = eventDetail
    ? String(Math.round((eventDetail.confidence || 0) * 100))
    : searchParams.get("confidence") || "0";

  const isUnknown = threat === "UNKNOWN BEHAVIOR";
  const shannonEntropy = eventDetail?.shannon_entropy ?? (isUnknown ? 2.14 : 0.42);
  const noveltyPct = Math.round((eventDetail?.novelty_score ?? (isUnknown ? 0.94 : 0.14)) * 100);
  const topClasses = eventDetail?.top_classes ?? [];
  const embeddingPreview = eventDetail?.embedding_preview ?? [0.44, 0.21, 0.11, 0.09];
  const forensics = eventDetail?.network_forensics;
  const mitre = eventDetail?.mitre_attack;

  return (
    <PageShell>
      {/* Responsive Header */}
      <header className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 mb-8 sm:mb-12 lg:mb-16 pb-6 sm:pb-8 border-b border-white/20">
        <div className="min-w-0 w-full md:w-auto">
          <p className="font-space text-text-secondary mb-3 text-[11px] sm:text-xs uppercase tracking-[0.25em] break-all">
            Event ID: {resolvedParams.id}
            {mitre ? ` • ${mitre.technique_id} (${mitre.tactic})` : ""}
          </p>
          <h1
            className={`font-inter font-black uppercase text-3xl sm:text-5xl lg:text-6xl tracking-tighter break-words ${
              isUnknown ? "text-brand-alert" : "text-white"
            }`}
          >
            {threat}
          </h1>
        </div>
        <div className="flex gap-6 font-space text-[10px] uppercase tracking-[0.25em] shrink-0">
          <Link
            href="/dashboard"
            className="border-b border-white hover:text-brand-accent hover:border-brand-accent transition-colors pb-1"
          >
            &larr; Return to Ledger
          </Link>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
        {/* Main Details Panel */}
        <div className="lg:col-span-8 flex flex-col gap-6 lg:gap-8 min-w-0">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-0 border-t border-l border-white/20">
            <div className="p-4 sm:p-6 border-b border-r border-white/20 flex flex-col gap-3">
              <span className="font-space text-text-secondary text-[10px] font-bold uppercase tracking-[0.2em]">
                Risk Level
              </span>
              <span
                className={`status-badge w-fit ${
                  risk === "CRITICAL"
                    ? "critical"
                    : risk === "HIGH"
                    ? "high"
                    : risk === "MEDIUM"
                    ? "medium"
                    : "low"
                }`}
              >
                {risk}
              </span>
            </div>
            <div className="p-4 sm:p-6 border-b border-r border-white/20 flex flex-col gap-3">
              <span className="font-space text-text-secondary text-[10px] font-bold uppercase tracking-[0.2em]">
                Confidence
              </span>
              <span className="font-inter font-black tracking-tighter text-2xl sm:text-3xl">
                {confidence}%
              </span>
            </div>
            <div className="p-4 sm:p-6 border-b border-r border-white/20 flex flex-col gap-3 min-w-0">
              <span className="font-space text-text-secondary text-[10px] font-bold uppercase tracking-[0.2em]">
                Source Vector
              </span>
              <span className="font-space tracking-tighter text-sm sm:text-base truncate">
                {source}
              </span>
            </div>
            <div className="p-4 sm:p-6 border-b border-r border-white/20 flex flex-col gap-3 min-w-0">
              <span className="font-space text-text-secondary text-[10px] font-bold uppercase tracking-[0.2em]">
                Target Node
              </span>
              <span className="font-space tracking-tighter text-sm sm:text-base truncate">
                {dest}
              </span>
            </div>
          </div>

          <Card title="Intelligence Engine Reasoning">
            <div className="flex flex-col md:flex-row gap-8 sm:gap-12 items-center">
              <div className="flex-1 min-w-0">
                {isUnknown ? (
                  <>
                    <h3 className="font-inter font-black text-xl sm:text-2xl mb-4 tracking-tight uppercase flex items-center gap-3">
                      <ShieldAlert aria-hidden="true" className="text-brand-alert shrink-0" />
                      Novelty Boundary Crossed
                    </h3>
                    <p className="font-playfair italic text-text-secondary text-base sm:text-lg leading-relaxed mb-6">
                      {eventDetail?.novelty_reason ||
                        "The active stream exhibited elevated mathematical chaos. Shannon entropy and Mahalanobis distance breached the baseline manifold, triggering a Zero-Day critical isolate."}
                    </p>
                    <div className="flex items-center gap-4">
                      <span className="font-space text-[10px] uppercase tracking-widest text-text-secondary shrink-0">
                        Novelty Score ({noveltyPct}%):
                      </span>
                      <div className="h-1 flex-1 bg-white/20 relative">
                        <div
                          className="absolute top-0 left-0 h-full bg-brand-alert"
                          style={{ width: `${noveltyPct}%` }}
                        />
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <h3 className="font-inter font-black text-xl sm:text-2xl mb-4 tracking-tight uppercase flex items-center gap-3">
                      <Fingerprint aria-hidden="true" className="text-brand-accent shrink-0" />
                      Prototype Match
                    </h3>
                    <p className="font-playfair italic text-text-secondary text-base sm:text-lg leading-relaxed mb-6">
                      The Bayesian Few-Shot engine mapped the 64-D telemetry vector to an existing attack prototype with calibrated Mahalanobis distance within the decision boundary.
                    </p>
                    <div className="flex items-center gap-4">
                      <span className="font-space text-[10px] uppercase tracking-widest text-text-secondary shrink-0">
                        Distribution Match:
                      </span>
                      <div className="h-1 flex-1 bg-white/20 relative">
                        <div
                          className="absolute top-0 left-0 h-full bg-brand-accent"
                          style={{ width: `${confidence}%` }}
                        />
                      </div>
                    </div>
                  </>
                )}
              </div>

              <div className="w-full md:w-1/3 flex justify-center">
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ repeat: Infinity, duration: 20, ease: "linear" }}
                  className={`w-32 h-32 sm:w-40 sm:h-40 border border-dashed rounded-full flex items-center justify-center ${
                    isUnknown ? "border-brand-alert" : "border-brand-accent"
                  }`}
                >
                  <div className="w-16 h-16 sm:w-20 sm:h-20 border border-white/20 rounded-full flex items-center justify-center">
                    <Activity aria-hidden="true" className={isUnknown ? "text-brand-alert" : "text-brand-accent"} />
                  </div>
                </motion.div>
              </div>
            </div>
          </Card>

          {/* L3/L4/L7 Network Forensics & MITRE ATT&CK Card */}
          <Card title="L3/L4/L7 Network Forensics & MITRE ATT&CK">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 font-space text-xs">
              <div className="border border-white/10 p-3.5 bg-white/[0.02]">
                <span className="text-[10px] text-text-secondary uppercase block mb-1">
                  Flow Direction
                </span>
                <span className="font-bold text-white">
                  {forensics?.flow_direction ?? "INGRESS"}
                </span>
              </div>
              <div className="border border-white/10 p-3.5 bg-white/[0.02]">
                <span className="text-[10px] text-text-secondary uppercase block mb-1">
                  Service / Port
                </span>
                <span className="font-bold text-brand-accent">
                  {forensics?.service ?? "TCP"} ({eventDetail?.dest_port ?? 443})
                </span>
              </div>
              <div className="border border-white/10 p-3.5 bg-white/[0.02]">
                <span className="text-[10px] text-text-secondary uppercase block mb-1">
                  TCP State
                </span>
                <span
                  className={`font-bold ${
                    forensics?.tcp_flag_anomalous ? "text-brand-alert" : "text-white"
                  }`}
                >
                  {forensics?.tcp_state ?? "ESTABLISHED_FLOW"}
                </span>
              </div>
              <div className="border border-white/10 p-3.5 bg-white/[0.02]">
                <span className="text-[10px] text-text-secondary uppercase block mb-1">
                  Packet Rate
                </span>
                <span className="font-bold text-white">
                  {forensics?.pps ?? 0} pps • {forensics?.kbps ?? 0} kbps
                </span>
              </div>
              <div className="border border-white/10 p-3.5 bg-white/[0.02]">
                <span className="text-[10px] text-text-secondary uppercase block mb-1">
                  TTL / OS Profile
                </span>
                <span className="font-bold text-white truncate block">
                  TTL {forensics?.ttl ?? 64} ({forensics?.ttl_profile ?? "LINUX_UNIX_64"})
                </span>
              </div>
              <div className="border border-white/10 p-3.5 bg-white/[0.02]">
                <span className="text-[10px] text-text-secondary uppercase block mb-1">
                  Payload Entropy
                </span>
                <span className="font-bold text-white">
                  {forensics?.payload_entropy_bits ?? 0} bits/byte
                </span>
              </div>
              <div className="col-span-2 border border-white/10 p-3.5 bg-white/[0.02]">
                <span className="text-[10px] text-text-secondary uppercase block mb-1">
                  MITRE ATT&amp;CK Mapping
                </span>
                <span className="font-bold text-brand-accent block truncate">
                  {mitre ? `${mitre.technique_id} — ${mitre.technique_name}` : "Unmapped"}
                </span>
              </div>
            </div>
          </Card>
        </div>

        {/* Telemetry Sidebar */}
        <div className="lg:col-span-4 flex flex-col gap-6 lg:gap-8 min-w-0">
          <Card title="Mathematical Execution Log">
            <div className="bg-white/[0.02] border border-white/10 p-4 sm:p-6 font-space text-[11px] text-text-secondary overflow-x-auto flex flex-col gap-3">
              <div className={isUnknown ? "text-brand-alert" : "text-brand-accent"}>
                &gt; {isUnknown ? "SHANNON ENTROPY & OOD CHECK" : "BAYESIAN RBF POSTERIOR"}
              </div>
              <div className="break-all">
                <span className="text-white">Vector[0..7]:</span> [{embeddingPreview.join(", ")}]
              </div>
              <div>
                <span className="text-white">Shannon Entropy:</span> {shannonEntropy.toFixed(4)} nats
              </div>
              {eventDetail?.min_distance !== undefined && (
                <div>
                  <span className="text-white">Min Mahalanobis Dist:</span>{" "}
                  {eventDetail.min_distance.toFixed(4)}
                </div>
              )}

              {topClasses.length > 0 && (
                <div className="border-l-2 border-brand-accent pl-3 mt-1 space-y-1">
                  {topClasses.map((tc) => (
                    <div key={tc.class} className="flex justify-between gap-2">
                      <span className="truncate">{tc.class}:</span>
                      <span className="text-white shrink-0">
                        {(tc.probability * 100).toFixed(1)}%
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>

          <Card title="Raw Intercept Data">
            <div className="bg-white/[0.02] border border-white/10 p-4 sm:p-6 font-space text-[10px] sm:text-[11px] text-text-secondary overflow-x-auto">
              <pre className="leading-relaxed">
                {JSON.stringify(
                  {
                    event_id: resolvedParams.id,
                    timestamp: time,
                    network: {
                      protocol: eventDetail?.protocol ?? "TCP",
                      src_ip: source,
                      dst_ip: dest,
                      port: eventDetail?.dest_port ?? 443,
                      direction: forensics?.flow_direction ?? "INGRESS",
                    },
                    inference: {
                      engine: isUnknown ? "Entropy_Novelty" : "Bayesian_FewShot",
                      confidence: Number(confidence) / 100,
                      novelty_score: eventDetail?.novelty_score ?? noveltyPct / 100,
                    },
                  },
                  null,
                  2
                )}
              </pre>
            </div>

            <button
              type="button"
              onClick={() => setIsTopologyOpen(true)}
              className="mt-6 w-full py-4 bg-white/10 text-white hover:bg-white hover:text-black transition-colors font-space text-[10px] font-bold uppercase tracking-[0.3em] flex items-center justify-center gap-2"
            >
              <Network aria-hidden="true" size={14} /> View Network Topology
            </button>
          </Card>
        </div>
      </div>

      {/* Accessible Responsive Network Topology Modal */}
      {isTopologyOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="topology-dialog-title"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 backdrop-blur-md p-4 sm:p-8"
        >
          <div className="w-full max-w-4xl border border-white/20 bg-black relative flex flex-col">
            <div className="flex justify-between items-center p-4 sm:p-6 border-b border-white/20">
              <h2 id="topology-dialog-title" className="font-space uppercase tracking-[0.25em] text-xs">
                Active Topology Mapping
              </h2>
              <button
                type="button"
                aria-label="Close topology modal"
                onClick={() => setIsTopologyOpen(false)}
                className="hover:text-brand-alert transition-colors p-1"
              >
                <X aria-hidden="true" size={20} />
              </button>
            </div>
            <div className="relative flex flex-col sm:flex-row items-center justify-between gap-8 sm:gap-4 p-[clamp(1.5rem,5vw,5rem)] overflow-hidden min-h-[clamp(18rem,46vh,26rem)]">
              {/* Attacker Node */}
              <div className="flex flex-col items-center gap-3 z-10 shrink-0">
                <motion.div
                  animate={{ scale: [1, 1.08, 1] }}
                  transition={{ repeat: Infinity, duration: 2 }}
                  className={`w-20 h-20 sm:w-24 sm:h-24 rounded-full border border-white/20 flex items-center justify-center ${
                    isUnknown ? "bg-brand-alert/20" : "bg-brand-accent/20"
                  }`}
                >
                  <span className="font-space text-[10px] text-white">
                    {forensics?.src_scope === "RFC1918_PRIVATE" ? "INTERNAL" : "EXTERNAL"}
                  </span>
                </motion.div>
                <span className="font-space text-xs tracking-tighter">{source}</span>
              </div>

              {/* Responsive Connecting Vector */}
              <div className="w-[1px] h-16 sm:h-[1px] sm:w-auto sm:flex-1 bg-white/20 relative overflow-hidden">
                <motion.div
                  initial={{ x: "-100%" }}
                  animate={{ x: "200%" }}
                  transition={{ repeat: Infinity, duration: 1.2, ease: "linear" }}
                  className={`hidden sm:block h-full w-1/3 ${
                    isUnknown ? "bg-brand-alert" : "bg-brand-accent"
                  }`}
                />
                <motion.div
                  initial={{ y: "-100%" }}
                  animate={{ y: "200%" }}
                  transition={{ repeat: Infinity, duration: 1.2, ease: "linear" }}
                  className={`sm:hidden w-full h-1/3 ${
                    isUnknown ? "bg-brand-alert" : "bg-brand-accent"
                  }`}
                />
              </div>

              {/* Target Node */}
              <div className="flex flex-col items-center gap-3 z-10 shrink-0">
                <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full border border-white flex items-center justify-center bg-black">
                  <span className="font-space text-[10px] text-white">
                    {forensics?.dst_scope === "PUBLIC" ? "PUBLIC" : "INTERNAL"}
                  </span>
                </div>
                <span className="font-space text-xs tracking-tighter">{dest}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </PageShell>
  );
}
