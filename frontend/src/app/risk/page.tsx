"use client";

import React, { useState, useEffect } from "react";
import { Card } from "@/components/ui/Card";
import { PageShell } from "@/components/ui/NavShell";
import { API_BASE_URL, ApiEvent } from "@/lib/api";
import { Crosshair, AlertOctagon, CheckCircle2 } from "lucide-react";
import { motion } from "framer-motion";

export default function RiskEngine() {
  const [latestEvent, setLatestEvent] = useState<ApiEvent | null>(null);
  const [telemetryLogged, setTelemetryLogged] = useState(false);
  const [quarantined, setQuarantined] = useState(false);

  useEffect(() => {
    const loadLatest = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/v1/events`);
        if (res.ok) {
          const data: ApiEvent[] = await res.json();
          if (Array.isArray(data) && data.length > 0) {
            setLatestEvent(data[0]);
          }
        }
      } catch {
        // fallback to default sample
      }
    };
    loadLatest();
  }, []);

  const impactLevels = ["Low", "Medium", "High", "Critical"];
  const likelihoodLevels = ["Low", "Medium", "High", "Critical"];

  const getRiskColor = (impact: number, likelihood: number) => {
    const score = impact + likelihood;
    if (score > 4) return "bg-brand-alert/80";
    if (score > 2) return "bg-brand-alert/40";
    if (score > 1) return "bg-brand-accent/30";
    return "bg-white/5";
  };

  const srcIp = latestEvent?.source_ip ?? "10.0.4.19";
  const dstIp = latestEvent?.destination_ip ?? "10.0.1.3";
  const eventId = latestEvent?.id ?? "UNK_1024";
  const confPct = Math.round((latestEvent?.confidence ?? 0.61) * 100);
  const novScore = Number((latestEvent?.novelty_score ?? 0.91).toFixed(2));
  const riskLabel = latestEvent?.risk_score ?? "HIGH";
  const predicted = latestEvent?.predicted_class || "Unknown Base";

  // Map novelty & confidence into 4x4 matrix coordinates
  const activeImpact = riskLabel === "CRITICAL" ? 3 : riskLabel === "HIGH" ? 2 : 1;
  const activeLikelihood = novScore >= 0.62 ? 3 : confPct >= 80 ? 2 : 1;

  return (
    <PageShell>
      <header className="mb-8 sm:mb-12 pb-6 sm:pb-8 border-b border-white/20">
        <h1 className="font-inter font-black uppercase text-3xl sm:text-4xl tracking-tighter flex items-center gap-3">
          <Crosshair className="text-brand-accent shrink-0 w-7 h-7 sm:w-8 sm:h-8" />
          Risk Intelligence Engine.
        </h1>
        <p className="font-space text-text-secondary mt-2 text-[11px] sm:text-xs uppercase tracking-[0.2em]">
          Multi-factor dynamic risk scoring and response policy evaluation
        </p>
      </header>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6 lg:gap-8">
        {/* Risk Policy Evaluation */}
        <div className="flex flex-col gap-6 min-w-0">
          <Card title="Active Policy Evaluation">
            <div className="border border-white/15 bg-white/[0.02] p-4 sm:p-6">
              <h3 className="font-space font-bold text-xs sm:text-sm mb-4 flex flex-wrap justify-between items-center gap-2">
                <span className="truncate">
                  CURRENT EVENT: {srcIp} &rarr; {dstIp}
                </span>
                <span className="text-[10px] font-space px-2.5 py-1 bg-black border border-white/20">
                  ID: {eventId}
                </span>
              </h3>

              <div className="space-y-3 sm:space-y-4 font-space text-xs sm:text-sm">
                <div className="flex justify-between items-center gap-4 border-b border-white/10 pb-2.5">
                  <span className="text-text-secondary">Threat Probability</span>
                  <span className="font-bold text-right">{confPct}%</span>
                </div>
                <div className="flex justify-between items-center gap-4 border-b border-white/10 pb-2.5">
                  <span className="text-text-secondary">Target Asset ({dstIp})</span>
                  <span className="font-bold text-brand-alert">CRITICAL</span>
                </div>
                <div className="flex justify-between items-center gap-4 border-b border-white/10 pb-2.5">
                  <span className="text-text-secondary">Classification</span>
                  <span className="font-bold text-right truncate max-w-[60%]">
                    {predicted}
                  </span>
                </div>
                <div className="flex justify-between items-center gap-4 border-b border-white/10 pb-2.5">
                  <span className="text-text-secondary">Novelty Score</span>
                  <span
                    className={`font-bold ${
                      novScore > 0.62 ? "text-brand-alert" : "text-brand-accent"
                    }`}
                  >
                    {novScore.toFixed(2)} ({novScore > 0.62 ? "HIGH" : "NOMINAL"})
                  </span>
                </div>
              </div>

              <div className="mt-6 p-4 bg-black border border-brand-alert/50 flex justify-between items-center gap-4">
                <div>
                  <div className="font-space text-[10px] text-text-secondary uppercase tracking-widest">
                    Calculated Overall Risk
                  </div>
                  <div className="text-xl sm:text-2xl font-inter font-black uppercase text-brand-alert mt-1">
                    {riskLabel} RISK
                  </div>
                </div>
                <AlertOctagon size={30} className="text-brand-alert shrink-0" />
              </div>
            </div>
          </Card>

          <Card title="Response Policy Recommendations">
            <div className="flex flex-col gap-3 font-space text-xs">
              <div className="p-3.5 border border-brand-accent/30 bg-brand-accent/5 flex flex-wrap justify-between items-center gap-3">
                <span>Alert SOC Analyst</span>
                <span className="text-[10px] text-brand-accent font-bold border border-brand-accent px-2.5 py-1">
                  AUTO-EXECUTED
                </span>
              </div>

              <div className="p-3.5 border border-white/20 bg-white/[0.02] flex flex-wrap justify-between items-center gap-3">
                <span>Increase Telemetry Logging for {srcIp}</span>
                <button
                  type="button"
                  onClick={() => setTelemetryLogged(true)}
                  className={`text-[10px] font-bold uppercase tracking-widest px-3 py-1.5 border transition-colors ${
                    telemetryLogged
                      ? "border-brand-accent bg-brand-accent text-black"
                      : "border-white text-white hover:bg-brand-accent hover:text-black hover:border-brand-accent"
                  }`}
                >
                  {telemetryLogged ? "ACTIVE" : "EXECUTE"}
                </button>
              </div>

              <div className="p-3.5 border border-brand-alert/50 bg-brand-alert/10 flex flex-wrap justify-between items-center gap-3">
                <span className="font-bold text-brand-alert flex items-center gap-2">
                  <AlertOctagon size={15} className="shrink-0" />
                  Quarantine {srcIp} at Gateway
                </span>
                <button
                  type="button"
                  onClick={() => setQuarantined(true)}
                  className={`text-[10px] font-bold uppercase tracking-widest px-3 py-1.5 transition-colors flex items-center gap-1.5 ${
                    quarantined
                      ? "bg-brand-accent text-black"
                      : "bg-brand-alert text-black hover:bg-white"
                  }`}
                >
                  {quarantined ? (
                    <>
                      <CheckCircle2 size={12} /> QUARANTINED
                    </>
                  ) : (
                    "APPROVE"
                  )}
                </button>
              </div>
            </div>
          </Card>
        </div>

        {/* Responsive Risk Matrix Visualization */}
        <Card title="Enterprise Risk Matrix" className="flex flex-col min-w-0">
          <div className="flex-1 flex flex-col items-center justify-center py-4 sm:py-6">
            <div className="w-full max-w-xs sm:max-w-md pl-8 sm:pl-12 pb-8 sm:pb-10 relative">
              {/* Y Axis Label */}
              <div className="absolute left-0 top-1/2 -translate-y-1/2 -rotate-90 origin-center text-[10px] sm:text-xs font-space font-bold text-text-secondary uppercase tracking-widest whitespace-nowrap">
                Likelihood
              </div>
              {/* X Axis Label */}
              <div className="absolute bottom-0 left-1/2 -translate-x-1/2 text-[10px] sm:text-xs font-space font-bold text-text-secondary uppercase tracking-widest whitespace-nowrap">
                Asset Impact
              </div>

              <div className="w-full aspect-square grid grid-cols-4 grid-rows-4 gap-1.5">
                {likelihoodLevels.map((_like, y) =>
                  impactLevels.map((_imp, x) => {
                    const rowLikelihood = 3 - y;
                    const isActive =
                      x === activeImpact && rowLikelihood === activeLikelihood;
                    return (
                      <motion.div
                        key={`${x}-${y}`}
                        initial={{ opacity: 0, scale: 0.88 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: (x + rowLikelihood) * 0.04 }}
                        className={`border border-white/10 ${getRiskColor(
                          x,
                          rowLikelihood
                        )} relative hover:border-white transition-colors`}
                      >
                        {isActive && (
                          <div className="absolute inset-0 flex items-center justify-center">
                            <div className="w-5 h-5 bg-white rounded-full animate-ping absolute opacity-60" />
                            <div className="w-2.5 h-2.5 bg-white rounded-full relative z-10" />
                          </div>
                        )}
                      </motion.div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </Card>
      </div>
    </PageShell>
  );
}
