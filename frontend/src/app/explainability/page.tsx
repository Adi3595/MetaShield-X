"use client";

import React, { useState, useEffect } from "react";
import { Card } from "@/components/ui/Card";
import { PageShell } from "@/components/ui/NavShell";
import { API_BASE_URL, ApiEvent, FeatureAttribution } from "@/lib/api";
import { Activity, AlertTriangle } from "lucide-react";
import { motion } from "framer-motion";

const FALLBACK_DETECTIONS: ApiEvent[] = [
  {
    id: "DOS_8992",
    timestamp: new Date().toISOString(),
    source_ip: "45.10.2.18",
    destination_ip: "10.0.1.4",
    protocol: "HTTP",
    predicted_class: "DoS / Slowloris",
    confidence: 0.93,
    novelty_score: 0.14,
    shannon_entropy: 0.42,
    risk_score: "HIGH",
    status: "KNOWN",
    feature_attributions: [
      { name: "Flow Duration & Rate Dynamics", value: 0.85, type: "positive", prototype_distance: 0.31 },
      { name: "TCP Flags & Session Behavior", value: 0.72, type: "positive", prototype_distance: 0.44 },
      { name: "Destination Port & Service Risk", value: 0.65, type: "positive", prototype_distance: 0.48 },
      { name: "Traffic Volume & Payload Size", value: 0.58, type: "positive", prototype_distance: 0.52 },
      { name: "Payload Entropy & Signature Density", value: -0.12, type: "negative", prototype_distance: 1.24 },
    ],
  },
  {
    id: "UNK_1024",
    timestamp: new Date().toISOString(),
    source_ip: "185.220.101.4",
    destination_ip: "10.0.1.4",
    protocol: "SCTP",
    predicted_class: null,
    confidence: 0.38,
    novelty_score: 0.89,
    shannon_entropy: 1.84,
    risk_score: "CRITICAL",
    status: "UNKNOWN",
    feature_attributions: [
      { name: "Protocol & Transport Profile", value: -0.82, type: "negative", prototype_distance: 3.12 },
      { name: "Payload Entropy & Signature Density", value: -0.74, type: "negative", prototype_distance: 2.91 },
      { name: "Destination Port & Service Risk", value: -0.61, type: "negative", prototype_distance: 2.45 },
      { name: "Traffic Volume & Payload Size", value: 0.24, type: "positive", prototype_distance: 1.08 },
    ],
  },
];

export default function ExplainabilityEngine() {
  const [detections, setDetections] = useState<ApiEvent[]>(FALLBACK_DETECTIONS);
  const [selectedId, setSelectedId] = useState<string>(FALLBACK_DETECTIONS[0].id);

  useEffect(() => {
    const loadEvents = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/v1/events`);
        if (res.ok) {
          const data: ApiEvent[] = await res.json();
          if (Array.isArray(data) && data.length > 0) {
            setDetections(data.slice(0, 8));
            setSelectedId(data[0].id);
          }
        }
      } catch {
        // keep fallback detections
      }
    };
    loadEvents();
  }, []);

  const current =
    detections.find((d) => d.id === selectedId) || detections[0];
  const featureImportance: FeatureAttribution[] =
    current.feature_attributions && current.feature_attributions.length > 0
      ? current.feature_attributions
      : FALLBACK_DETECTIONS[0].feature_attributions!;

  const exportEvidence = () => {
    const blob = new Blob([JSON.stringify(current, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `metashield-evidence-${current.id}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const classification = current.predicted_class || "UNKNOWN BEHAVIOR";
  const confPct = (current.confidence * 100).toFixed(1);
  const uncertaintyLabel =
    (current.novelty_score ?? 0) > 0.62
      ? "HIGH"
      : (current.novelty_score ?? 0) > 0.35
      ? "MEDIUM"
      : "LOW";

  return (
    <PageShell>
      <header className="mb-8 sm:mb-12 pb-6 sm:pb-8 border-b border-white/20">
        <h1 className="font-inter font-black uppercase text-3xl sm:text-4xl tracking-tighter flex items-center gap-3">
          <Activity className="text-brand-accent shrink-0 w-7 h-7 sm:w-8 sm:h-8" />
          Explainability Engine.
        </h1>
        <p className="font-space text-text-secondary mt-2 text-[11px] sm:text-xs uppercase tracking-[0.2em]">
          Mahalanobis prototype feature-group attribution &amp; entropy diagnostics
        </p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8">
        {/* Detection History Sidebar */}
        <div className="lg:col-span-4 min-w-0">
          <Card title="Recent Detections">
            <div className="flex flex-col gap-2.5 max-h-[clamp(16rem,46vh,28rem)] overflow-y-auto">
              {detections.map((det) => {
                const isSelected = det.id === current.id;
                const label = det.predicted_class || "UNKNOWN BEHAVIOR";
                return (
                  <button
                    key={det.id}
                    type="button"
                    onClick={() => setSelectedId(det.id)}
                    className={`text-left p-3.5 border-l-4 transition-colors ${
                      isSelected
                        ? "bg-white/[0.06] border-brand-accent"
                        : "bg-white/[0.01] border-transparent hover:bg-white/[0.03] hover:border-white/30"
                    }`}
                  >
                    <div
                      className={`font-inter font-bold text-sm truncate ${
                        det.status === "UNKNOWN" ? "text-brand-alert" : "text-brand-accent"
                      }`}
                    >
                      {label}
                    </div>
                    <div className="font-space text-[11px] text-text-secondary flex justify-between gap-2 mt-1">
                      <span className="truncate">ID: {det.id}</span>
                      <span className="shrink-0">
                        {Math.round((det.confidence || 0) * 100)}% Conf
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </Card>
        </div>

        {/* Main Explanation Area */}
        <div className="lg:col-span-8 min-w-0">
          <Card title="Threat Attribution">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6 pb-6 border-b border-white/15">
              <div className="min-w-0">
                <div className="font-space text-[10px] text-text-secondary uppercase tracking-widest">
                  Classification
                </div>
                <div
                  className={`font-inter font-bold text-base sm:text-lg mt-1 truncate ${
                    current.status === "UNKNOWN" ? "text-brand-alert" : "text-brand-accent"
                  }`}
                >
                  {classification}
                </div>
              </div>
              <div>
                <div className="font-space text-[10px] text-text-secondary uppercase tracking-widest">
                  Confidence
                </div>
                <div className="font-inter font-bold text-white text-base sm:text-lg mt-1">
                  {confPct}%
                </div>
              </div>
              <div>
                <div className="font-space text-[10px] text-text-secondary uppercase tracking-widest">
                  Risk Level
                </div>
                <div className="font-inter font-bold text-brand-alert flex items-center gap-1.5 text-base sm:text-lg mt-1">
                  <AlertTriangle size={16} className="shrink-0" /> {current.risk_score}
                </div>
              </div>
              <div>
                <div className="font-space text-[10px] text-text-secondary uppercase tracking-widest">
                  Uncertainty
                </div>
                <div
                  className={`font-inter font-bold text-base sm:text-lg mt-1 ${
                    uncertaintyLabel === "LOW" ? "text-brand-accent" : "text-brand-alert"
                  }`}
                >
                  {uncertaintyLabel}
                </div>
              </div>
            </div>

            <div>
              <h3 className="font-inter font-black uppercase tracking-tight text-lg sm:text-xl mb-5">
                Why? (Feature Group Attribution)
              </h3>

              <div className="space-y-4">
                {featureImportance.map((feat, idx) => (
                  <div
                    key={idx}
                    className="flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4"
                  >
                    <div className="sm:w-52 text-xs font-space text-text-secondary sm:text-right truncate">
                      {feat.name}
                    </div>
                    <div className="flex-1 flex items-center gap-3 min-w-0">
                      <div className="w-12 text-xs font-space font-bold text-right shrink-0">
                        {feat.value > 0 ? "+" : ""}
                        {feat.value.toFixed(2)}
                      </div>
                      <div className="flex-1 h-3 bg-white/10 relative overflow-hidden">
                        {feat.value >= 0 ? (
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${Math.min(50, Math.abs(feat.value) * 50)}%` }}
                            className="absolute top-0 left-1/2 h-full bg-brand-accent"
                          />
                        ) : (
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${Math.min(50, Math.abs(feat.value) * 50)}%` }}
                            className="absolute top-0 right-1/2 h-full bg-brand-alert"
                          />
                        )}
                        <div className="absolute top-0 left-1/2 w-px h-full bg-white/50" />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-8 pt-5 border-t border-white/15 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 text-xs font-space">
                <div className="flex flex-wrap items-center gap-4">
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 bg-brand-accent inline-block" />
                    Supports prototype match
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 bg-brand-alert inline-block" />
                    Diverges from prototype
                  </div>
                </div>
                <button
                  type="button"
                  onClick={exportEvidence}
                  className="px-4 py-2.5 bg-brand-accent text-black hover:bg-white transition-colors font-bold uppercase tracking-widest text-[10px]"
                >
                  Export Evidence JSON
                </button>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </PageShell>
  );
}
