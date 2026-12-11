"use client";

import React, { useState, useEffect } from "react";
import { MetricBox } from "@/components/ui/MetricBox";
import { PageShell } from "@/components/ui/NavShell";
import { API_BASE_URL, ApiEvent, MetricsSummary } from "@/lib/api";
import { motion, AnimatePresence } from "framer-motion";
import Link from "next/link";

type ThreatEvent = {
  id: string;
  time: string;
  source: string;
  dest: string;
  threat: string;
  risk: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
  confidence: number;
  novelty: number;
  entropy: number;
};

export default function Dashboard() {
  const [stream, setStream] = useState<ThreatEvent[]>([]);
  const [isInferring, setIsInferring] = useState(false);
  const [metrics, setMetrics] = useState<MetricsSummary | null>(null);
  const [backendOnline, setBackendOnline] = useState(true);

  useEffect(() => {
    let active = true;

    const pollBackend = async () => {
      try {
        const [evRes, metRes] = await Promise.all([
          fetch(`${API_BASE_URL}/api/v1/events`, { method: "GET" }),
          fetch(`${API_BASE_URL}/api/v1/metrics`, { method: "GET" }),
        ]);

        if (!active) return;

        if (evRes.ok) {
          setBackendOnline(true);
          const data: ApiEvent[] = await evRes.json();
          if (Array.isArray(data)) {
            const mapped: ThreatEvent[] = data.map((d) => ({
              id: d.id,
              time: new Date(d.timestamp).toLocaleTimeString("en-US", {
                hour12: false,
              }),
              source: d.source_ip,
              dest: d.destination_ip,
              threat:
                d.predicted_class ||
                (d.status === "UNKNOWN" ? "UNKNOWN BEHAVIOR" : d.status),
              risk: d.risk_score || "MEDIUM",
              confidence: Math.round((d.confidence || 0) * 100),
              novelty: Math.round((d.novelty_score || 0) * 100),
              entropy: Number((d.shannon_entropy || 0).toFixed(2)),
            }));

            setStream((prev) => {
              if (
                mapped.length > 0 &&
                (prev.length === 0 || prev[0].id !== mapped[0].id)
              ) {
                setIsInferring(true);
                setTimeout(() => setIsInferring(false), 800);
              }
              return mapped.slice(0, 10);
            });
          }
        }

        if (metRes.ok) {
          const mData: MetricsSummary = await metRes.json();
          setMetrics(mData);
        }
      } catch {
        if (active) setBackendOnline(false);
      }
    };

    pollBackend();
    const interval = setInterval(pollBackend, 1200);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, []);

  const driftLevel = metrics?.drift?.drift_percentage ?? 0;
  const driftStatus = metrics?.drift?.status ?? "STABLE";
  const latestNovel = metrics?.latest_novel;

  return (
    <PageShell>
      {/* Responsive Avant-Garde Header */}
      <header className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 mb-8 sm:mb-12 lg:mb-16 pb-6 sm:pb-8 border-b border-white/20">
        <div className="min-w-0">
          <h1 className="font-inter font-black uppercase text-3xl sm:text-4xl lg:text-5xl tracking-tighter">
            System Ledger.
          </h1>
          <p className="font-space text-text-secondary mt-2 text-[11px] sm:text-xs uppercase tracking-[0.2em]">
            Real-time Bayesian &amp; Shannon Entropy Telemetry
          </p>
        </div>

        <div className="flex flex-col sm:flex-row md:flex-col items-start sm:items-center md:items-end gap-4 sm:gap-6 w-full md:w-auto">
          <div
            role="status"
            aria-live="polite"
            className="flex flex-wrap gap-6 font-space text-[10px] uppercase tracking-[0.25em]"
          >
            <div
              className={`flex items-center gap-2 transition-opacity ${
                backendOnline && !isInferring ? "opacity-100" : "opacity-40"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  backendOnline && !isInferring
                    ? "bg-brand-accent animate-pulse"
                    : "bg-white"
                }`}
              />
              {backendOnline ? "Telemetry" : "Offline"}
            </div>
            <div
              className={`flex items-center gap-2 transition-opacity ${
                isInferring ? "opacity-100" : "opacity-30"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  isInferring ? "bg-brand-accent animate-pulse" : "bg-white"
                }`}
              />
              Inference
            </div>
          </div>

          <Link
            href="/injector"
            className="w-full sm:w-auto text-center justify-center border border-brand-alert text-brand-alert px-5 py-3 font-space text-[10px] uppercase tracking-[0.3em] font-bold hover:bg-brand-alert hover:text-black transition-all flex items-center gap-3"
          >
            Launch Live Injector <span className="text-base leading-none">↗</span>
          </Link>
        </div>
      </header>

      {/* Responsive Metrics Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-0 border-t border-l border-white/20 mb-8 sm:mb-12 lg:mb-16">
        <MetricBox label="Intercepts" value={metrics?.intercepts ?? 0} />
        <MetricBox
          label="Anomalies"
          value={metrics?.anomalies ?? 0}
          isAlert={(metrics?.anomalies ?? 0) > 0}
        />
        <MetricBox
          label="Critical"
          value={metrics?.critical ?? 0}
          isAlert={(metrics?.critical ?? 0) > 0}
        />
        <MetricBox
          label="Accuracy"
          value={metrics ? `${metrics.accuracy}%` : "--"}
        />
        <MetricBox
          label="Drift"
          value={`${driftLevel}%`}
          isAlert={driftLevel >= 55}
        />
        <MetricBox
          label="Latency"
          value={metrics ? `${metrics.avg_latency_ms}ms` : "--"}
        />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 lg:gap-8">
        {/* Cinematic Stream */}
        <div className="xl:col-span-8 flex flex-col min-w-0">
          {/* Desktop Table Header */}
          <div className="hidden md:grid grid-cols-12 gap-3 font-space text-[10px] text-text-secondary uppercase tracking-[0.2em] pb-4 px-4 border-b border-white/20">
            <span className="col-span-2">Time</span>
            <span className="col-span-3">Vector</span>
            <span className="col-span-3">Signature</span>
            <span className="col-span-2">Class</span>
            <span className="col-span-2">Conf.</span>
          </div>

          <div
            aria-live="polite"
            className="flex-1 overflow-hidden relative min-h-[clamp(15rem,42vh,28rem)]"
          >
            {stream.length === 0 ? (
              <div className="border border-dashed border-white/15 p-8 sm:p-12 text-center flex flex-col items-center justify-center gap-4 min-h-[clamp(14rem,32vh,20rem)]">
                <p className="font-playfair italic text-lg sm:text-xl text-text-secondary">
                  Awaiting live network telemetry vectors.
                </p>
                <p className="font-space text-[10px] uppercase tracking-[0.2em] text-text-secondary">
                  Fire a payload from the Injector terminal to inspect real-time Bayesian classification.
                </p>
                <Link
                  href="/injector"
                  className="mt-2 px-5 py-2.5 bg-brand-accent text-black font-space text-[10px] font-bold uppercase tracking-[0.25em] hover:bg-white transition-colors"
                >
                  Open Injector &rarr;
                </Link>
              </div>
            ) : (
              <AnimatePresence>
                {stream.map((event) => {
                  const href = `/threat/${event.id}?threat=${encodeURIComponent(
                    event.threat
                  )}&source=${encodeURIComponent(
                    event.source
                  )}&dest=${encodeURIComponent(
                    event.dest
                  )}&time=${encodeURIComponent(event.time)}&risk=${
                    event.risk
                  }&confidence=${event.confidence}`;

                  return (
                    <Link
                      key={event.id}
                      href={href}
                      className="block hover:bg-white/[0.03] transition-colors"
                    >
                      <motion.div
                        initial={{ opacity: 0, x: -24 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={{ opacity: 0, scale: 0.96 }}
                        transition={{ type: "spring", stiffness: 220, damping: 22 }}
                        className="border-b border-white/10"
                      >
                        {/* Mobile / Tablet Stacked Card */}
                        <div className="md:hidden p-4 flex flex-col gap-3">
                          <div className="flex items-center justify-between gap-2">
                            <span
                              className={`font-inter font-bold tracking-tight uppercase text-sm truncate ${
                                event.threat === "UNKNOWN BEHAVIOR"
                                  ? "text-brand-alert"
                                  : "text-white"
                              }`}
                            >
                              {event.threat}
                            </span>
                            <span
                              className={`status-badge shrink-0 ${
                                event.risk === "CRITICAL"
                                  ? "critical"
                                  : event.risk === "HIGH"
                                  ? "high"
                                  : event.risk === "MEDIUM"
                                  ? "medium"
                                  : "low"
                              }`}
                            >
                              {event.risk}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2 font-space text-[11px] text-text-secondary">
                            <span className="truncate">
                              {event.source} &rarr; {event.dest}
                            </span>
                            <span>{event.time}</span>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="font-space text-[11px] font-bold w-10">
                              {event.confidence}%
                            </span>
                            <div className="flex-1 h-1 bg-white/15 relative">
                              <div
                                className={`h-full ${
                                  event.confidence >= 80
                                    ? "bg-brand-accent"
                                    : "bg-brand-alert"
                                }`}
                                style={{ width: `${event.confidence}%` }}
                              />
                            </div>
                          </div>
                        </div>

                        {/* Desktop Row */}
                        <div className="hidden md:grid grid-cols-12 gap-3 text-sm py-4 lg:py-5 px-4 items-center">
                          <span className="col-span-2 font-space text-xs text-text-secondary truncate">
                            {event.time}
                          </span>
                          <span className="col-span-3 font-space text-xs tracking-tighter truncate">
                            {event.source} &rarr; {event.dest}
                          </span>
                          <span
                            className={`col-span-3 font-inter font-bold tracking-tight uppercase text-xs truncate ${
                              event.threat === "UNKNOWN BEHAVIOR"
                                ? "text-brand-alert"
                                : "text-white"
                            }`}
                          >
                            {event.threat}
                          </span>

                          <div className="col-span-2 flex">
                            <span
                              className={`status-badge ${
                                event.risk === "CRITICAL"
                                  ? "critical"
                                  : event.risk === "HIGH"
                                  ? "high"
                                  : event.risk === "MEDIUM"
                                  ? "medium"
                                  : "low"
                              }`}
                            >
                              {event.risk}
                            </span>
                          </div>

                          <div className="col-span-2 flex items-center gap-3 min-w-0">
                            <span className="font-space text-xs font-bold w-9 shrink-0">
                              {event.confidence}%
                            </span>
                            <div className="flex-1 h-0.5 bg-white/20 relative min-w-[2rem]">
                              <div
                                className={`absolute top-0 left-0 h-1 -translate-y-px ${
                                  event.confidence >= 80
                                    ? "bg-brand-accent"
                                    : "bg-brand-alert"
                                }`}
                                style={{ width: `${event.confidence}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      </motion.div>
                    </Link>
                  );
                })}
              </AnimatePresence>
            )}
          </div>
        </div>

        {/* Intelligence Side Panel */}
        <div className="xl:col-span-4 flex flex-col gap-6 lg:gap-8 min-w-0">
          <div className="border border-white/20 p-6 sm:p-8 relative overflow-hidden group hover:border-brand-accent transition-colors duration-500">
            <div className="flex justify-between items-center mb-6 sm:mb-8 gap-2">
              <span className="text-[10px] font-space text-text-secondary uppercase tracking-[0.2em]">
                Concept Drift Level
              </span>
              <span className="text-[10px] font-space text-brand-accent uppercase tracking-[0.2em]">
                {metrics?.active_classes ?? 10} Classes
              </span>
            </div>
            <div
              className={`text-5xl sm:text-6xl lg:text-7xl xl:text-8xl font-playfair italic font-light tracking-tighter mb-2 transition-colors ${
                driftLevel > 20
                  ? "text-white group-hover:text-brand-accent"
                  : "text-brand-accent"
              }`}
            >
              {driftLevel}%
            </div>
            <div className="font-space text-xs text-text-secondary uppercase tracking-wider border-t border-white/20 pt-4 mt-6 sm:mt-8">
              {driftStatus === "CRITICAL_DRIFT"
                ? "Critical Distribution Drift — Adapt Prototypes"
                : driftStatus === "DRIFTING"
                ? "Distribution Drifting"
                : "Distribution Stable - Fully Adapted"}
            </div>
          </div>

          <div className="border border-white/20 p-6 sm:p-8 flex flex-col flex-1 justify-between bg-white/[0.02]">
            <div>
              <div className="flex justify-between items-start mb-6 sm:mb-8 gap-2">
                <span
                  className={`status-badge ${
                    latestNovel ? "critical" : "high"
                  }`}
                >
                  {latestNovel ? "Req. Action" : "Manifold Ready"}
                </span>
                <span className="text-[10px] font-space text-text-secondary uppercase tracking-widest">
                  {latestNovel
                    ? `Nov ${(latestNovel.novelty_score * 100).toFixed(0)}%`
                    : "64-D Space"}
                </span>
              </div>
              <h4 className="text-2xl sm:text-3xl font-inter font-black uppercase tracking-tighter text-white mb-3 sm:mb-4 break-words">
                {latestNovel ? `Novelty ${latestNovel.id.slice(-4)}` : "Cluster #89A2"}
              </h4>
              <p className="font-playfair text-text-secondary text-base sm:text-lg italic leading-relaxed">
                {latestNovel
                  ? latestNovel.novelty_reason ||
                    "High entropy boundary detected. Automatic prototype generation ready in Adaptation Lab."
                  : "Bayesian Mahalanobis boundaries calibrated. Use the Adaptation Lab to absorb emerging Zero-Day clusters via K-shot learning."}
              </p>
            </div>
            <Link
              href="/lab"
              className="mt-8 sm:mt-12 w-full py-4 bg-brand-accent text-black hover:bg-white transition-colors font-space text-[10px] font-bold uppercase tracking-[0.3em] text-center block"
            >
              Initialize Lab Analysis
            </Link>
          </div>
        </div>
      </div>
    </PageShell>
  );
}
