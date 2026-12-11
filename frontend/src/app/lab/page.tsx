"use client";

import React, { useState, useEffect } from "react";
import { Card } from "@/components/ui/Card";
import { PageShell } from "@/components/ui/NavShell";
import { API_BASE_URL } from "@/lib/api";
import {
  Database,
  Zap,
  Shield,
  ChevronRight,
  Activity,
  Crosshair,
  BarChart2,
} from "lucide-react";
import { motion } from "framer-motion";
import Link from "next/link";

type SupportVec = {
  id: string;
  entropy: number;
  norm: number;
  label: string;
  protocol?: string;
};

type AdaptResult = {
  adaptation: {
    updated: boolean;
    mode: string;
    class_name: string;
    k_shot: number;
    total_classes: number;
    prototype_norm: number;
  };
  support_vectors: SupportVec[];
  loss_curve: number[];
  final_loss: number;
  evaluation: {
    precision: number;
    recall: number;
    f1: number;
    novelty_recall: number;
    confusion_matrix: {
      tp: number;
      fp: number;
      fn: number;
      tn: number;
    };
  };
};

type CatalogItem = {
  name: string;
  category: string;
  mitre_id: string;
  description: string;
  learned: boolean;
};

const FALLBACK_CATALOG: CatalogItem[] = [
  {
    name: "DNS Tunneling / Exfil",
    category: "L7 Exfiltration",
    mitre_id: "T1071.004",
    description: "High-entropy base32/hex encoded subdomain queries over UDP/53 to external resolver.",
    learned: false,
  },
  {
    name: "UDP Amplification / NTP",
    category: "L4 Reflection DDoS",
    mitre_id: "T1498.002",
    description: "Asymmetric large UDP amplification flood via port 123/1900 targeting internal edge.",
    learned: false,
  },
  {
    name: "ICMP Covert Channel",
    category: "L3 C2 Tunnel",
    mitre_id: "T1095",
    description: "Oversized high-entropy ICMP Echo payloads carrying covert shell/command beacons.",
    learned: false,
  },
  {
    name: "TCP Xmas / Stealth Scan",
    category: "L4 Recon",
    mitre_id: "T1046",
    description: "Malformed FIN+PSH+URG flag probes sweeping ports with minimal TTL.",
    learned: false,
  },
  {
    name: "RDP Lateral Movement",
    category: "Internal Pivot",
    mitre_id: "T1021.001",
    description: "Internal RFC1918 east-west encrypted sessions targeting TCP/3389.",
    learned: false,
  },
  {
    name: "ARP / L2 Flood Spoofing",
    category: "L2 MITM",
    mitre_id: "T1557.002",
    description: "High-rate internal gratuitous frame bursts spoofing gateway MAC bindings.",
    learned: false,
  },
  {
    name: "BGP Routing Hijack Probe",
    category: "Control Plane",
    mitre_id: "T1584.004",
    description: "External autonomous system TCP/179 peering probes with anomalous TTL/prefix payload.",
    learned: false,
  },
  {
    name: "Cryptojacking / Stratum C2",
    category: "Resource Hijack",
    mitre_id: "T1496",
    description: "Persistent outbound TCP/3333 Stratum mining pool job submissions.",
    learned: false,
  },
  {
    name: "Novelty Cluster #89A2",
    category: "Zero-Day SCTP",
    mitre_id: "OOD-ISOLATE",
    description: "Unclassified high-entropy SCTP/31337 anomalous burst.",
    learned: false,
  },
];

const DEFAULT_LOSS_CURVE = Array.from({ length: 24 }, (_, i) =>
  Number((0.04 + 0.78 * Math.exp(-0.15 * i)).toFixed(3))
);

export default function FewShotLab() {
  const [activeTab, setActiveTab] = useState("dataset");
  const [catalog, setCatalog] = useState<CatalogItem[]>(FALLBACK_CATALOG);
  const [selectedFamily, setSelectedFamily] = useState("DNS Tunneling / Exfil");
  const [kShot, setKShot] = useState(3);
  const [isGenerating, setIsGenerating] = useState(false);
  const [isComplete, setIsComplete] = useState(false);
  const [episodeProgress, setEpisodeProgress] = useState(0);
  const [adaptData, setAdaptData] = useState<AdaptResult | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`${API_BASE_URL}/api/v1/fewshot/catalog`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && Array.isArray(data) && data.length > 0) {
          setCatalog(data);
        }
      })
      .catch(() => {
        // keep fallback catalog
      });
    return () => {
      active = false;
    };
  }, []);

  const handleInitialize = async () => {
    setIsGenerating(true);
    setErrorMsg(null);
    setEpisodeProgress(15);

    const progressTimer = setInterval(() => {
      setEpisodeProgress((prev) => (prev < 85 ? prev + 15 : prev));
    }, 120);

    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/adapt`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          class_name: selectedFamily,
          k_shot: kShot,
        }),
      });

      clearInterval(progressTimer);

      if (res.ok) {
        const data: AdaptResult = await res.json();
        setAdaptData(data);
        setEpisodeProgress(100);
        setIsComplete(true);
        setActiveTab("prototype");
        setCatalog((prev) =>
          prev.map((item) =>
            item.name === selectedFamily ? { ...item, learned: true } : item
          )
        );
      } else {
        setErrorMsg(`Adaptation failed (HTTP ${res.status})`);
      }
    } catch {
      clearInterval(progressTimer);
      setErrorMsg("Backend unavailable on port 8000");
    } finally {
      setIsGenerating(false);
    }
  };

  const tabs = [
    { id: "dataset", label: "Dataset" },
    { id: "episodes", label: "Episodes" },
    { id: "support", label: "Support Set" },
    { id: "prototype", label: "Prototype" },
    { id: "evaluation", label: "Evaluation" },
  ];

  const lossBars = adaptData?.loss_curve ?? DEFAULT_LOSS_CURVE;
  const supportVectors = adaptData?.support_vectors ?? [];
  const evalMetrics = adaptData?.evaluation;

  return (
    <PageShell>
      {/* Responsive Header */}
      <header className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 mb-8 sm:mb-12 pb-6 sm:pb-8 border-b border-white/20">
        <div>
          <h1 className="font-inter font-black uppercase text-3xl sm:text-4xl tracking-tighter flex items-center gap-3 sm:gap-4">
            <Database className="text-brand-accent shrink-0 w-7 h-7 sm:w-8 sm:h-8" />
            Adaptation Lab.
          </h1>
          <p className="font-space text-text-secondary mt-2 text-[11px] sm:text-xs uppercase tracking-[0.2em]">
            Train probabilistic K-shot Mahalanobis prototypes
          </p>
        </div>
        <div className="flex gap-6 font-space text-[10px] uppercase tracking-[0.25em]">
          <Link
            href="/dashboard"
            className="border-b border-white hover:text-brand-accent hover:border-brand-accent transition-colors pb-1"
          >
            &larr; Return to Ledger
          </Link>
        </div>
      </header>

      {/* Scrollable Tabs Navigation */}
      <div className="flex gap-2 sm:gap-4 mb-6 sm:mb-8 border-b border-white/10 overflow-x-auto pb-3">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-3 sm:px-4 py-2 font-space text-[11px] sm:text-xs uppercase tracking-widest transition-colors whitespace-nowrap shrink-0 ${
              activeTab === tab.id
                ? "text-brand-accent border-b-2 border-brand-accent font-bold"
                : "text-text-secondary hover:text-white"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content Area */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 lg:gap-8">
        <div className="xl:col-span-8 flex flex-col gap-6 lg:gap-8 min-w-0">
          {/* DATASET TAB */}
          {activeTab === "dataset" && (
            <Card title="Dataset Configuration" className="min-h-[clamp(18rem,44vh,26rem)]">
              <div className="flex flex-col gap-8 sm:gap-10">
                <div>
                  <label
                    htmlFor="lab-vector-family"
                    className="block font-space text-[10px] text-text-secondary uppercase tracking-[0.2em] mb-3 sm:mb-4"
                  >
                    Select Vector Family
                  </label>
                  <select
                    id="lab-vector-family"
                    value={selectedFamily}
                    onChange={(e) => setSelectedFamily(e.target.value)}
                    className="w-full bg-white/[0.02] border border-white/20 p-3.5 sm:p-4 text-white font-space text-xs sm:text-sm outline-none hover:border-white/40 transition-colors cursor-pointer"
                  >
                    {catalog.map((item) => (
                      <option key={item.name} className="bg-black text-white" value={item.name}>
                        {item.name} [{item.mitre_id}] {item.learned ? "• LEARNED" : "• UNSEEN"}
                      </option>
                    ))}
                    <option className="bg-black text-white" value="DoS / Slowloris">
                      DoS / Slowloris (Base Prototype Refinement)
                    </option>
                    <option className="bg-black text-white" value="Infiltration / Port Scan">
                      Infiltration / Port Scan (Base Prototype Refinement)
                    </option>
                    <option className="bg-black text-white" value="APT / Beaconing">
                      APT / Beaconing (Base Prototype Refinement)
                    </option>
                  </select>
                  {(() => {
                    const activeMeta = catalog.find((c) => c.name === selectedFamily);
                    if (!activeMeta) return null;
                    return (
                      <p className="mt-2.5 font-space text-[11px] text-text-secondary">
                        <span className="text-brand-accent font-bold">[{activeMeta.category}]</span>{" "}
                        {activeMeta.description}
                      </p>
                    );
                  })()}
                </div>

                <div>
                  <h4 className="font-space text-[10px] text-text-secondary uppercase tracking-[0.2em] mb-3 sm:mb-4">
                    Support Size (K-Shot)
                  </h4>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                    {[1, 3, 5, 10].map((k) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setKShot(k)}
                        className={`py-3.5 sm:py-4 border text-center transition-colors ${
                          kShot === k
                            ? "border-brand-accent bg-brand-accent/15 text-brand-accent"
                            : "bg-white/[0.02] border-white/20 text-text-secondary hover:border-brand-accent hover:text-white"
                        }`}
                      >
                        <span className="font-inter font-black text-xl sm:text-2xl">
                          K={k}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {errorMsg && (
                  <p className="font-space text-xs text-brand-alert uppercase tracking-wider">
                    {errorMsg}
                  </p>
                )}

                <div className="pt-6 border-t border-white/10">
                  <button
                    type="button"
                    onClick={handleInitialize}
                    disabled={isGenerating}
                    className="w-full py-4 sm:py-5 bg-brand-accent text-black hover:bg-white transition-colors font-space text-xs font-bold uppercase tracking-[0.25em] sm:tracking-[0.3em] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-3"
                  >
                    {isGenerating && (
                      <motion.span
                        animate={{ rotate: 360 }}
                        transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
                      >
                        <Zap size={14} />
                      </motion.span>
                    )}
                    {isGenerating
                      ? `ADAPTING PROTOTYPES: ${episodeProgress}%`
                      : "Initialize Support Set"}
                  </button>
                </div>
              </div>
            </Card>
          )}

          {/* EPISODES TAB */}
          {activeTab === "episodes" && (
            <Card title="Training Episodes" className="min-h-[clamp(18rem,44vh,26rem)]">
              <div className="flex flex-col gap-6 sm:gap-8 relative">
                <div className="absolute top-0 right-0 p-2 opacity-10 pointer-events-none">
                  <Activity className="w-16 h-16 sm:w-24 sm:h-24" />
                </div>

                <div>
                  <h3 className="text-lg sm:text-xl font-inter uppercase font-black tracking-tight mb-1.5">
                    Mahalanobis Boundary Convergence
                  </h3>
                  <p className="font-space text-[11px] sm:text-xs text-text-secondary uppercase tracking-widest">
                    Conjugate Precision-Weighted Prototype Optimization
                  </p>
                </div>

                <div className="h-52 sm:h-64 border border-white/10 bg-white/[0.02] p-4 sm:p-6 flex items-end relative overflow-hidden gap-1">
                  {lossBars.map((lossVal, i) => {
                    const pct = Math.max(10, Math.min(100, Math.round(lossVal * 110)));
                    return (
                      <motion.div
                        key={i}
                        initial={{ height: 0 }}
                        animate={{ height: `${pct}%` }}
                        transition={{ duration: 0.4, delay: i * 0.02 }}
                        className="flex-1 bg-brand-accent/70 hover:bg-brand-accent transition-colors"
                        title={`Step ${i + 1}: Loss ${lossVal}`}
                      />
                    );
                  })}
                  <div className="absolute top-3 left-3 sm:top-4 sm:left-4 font-space text-[10px] sm:text-xs uppercase tracking-widest text-brand-accent bg-black/70 px-2 py-1">
                    Final Loss: {adaptData?.final_loss ?? lossBars[lossBars.length - 1]}
                  </div>
                </div>
              </div>
            </Card>
          )}

          {/* SUPPORT SET TAB */}
          {activeTab === "support" && (
            <Card title="Support Set Vectors" className="min-h-[clamp(18rem,44vh,26rem)]">
              {supportVectors.length === 0 ? (
                <div className="py-12 text-center font-space text-xs text-text-secondary uppercase tracking-widest">
                  Initialize a support set in the Dataset tab to inspect real extracted embeddings.
                </div>
              ) : (
                <div className="flex flex-col gap-3">
                  <div className="hidden sm:grid grid-cols-4 font-space text-[10px] text-text-secondary uppercase tracking-[0.2em] pb-3 border-b border-white/20">
                    <span>Vector ID</span>
                    <span>Entropy</span>
                    <span>Norm</span>
                    <span>Label</span>
                  </div>
                  {supportVectors.map((vec) => (
                    <div
                      key={vec.id}
                      className="grid grid-cols-2 sm:grid-cols-4 gap-2 py-3 border-b border-white/10 font-space text-xs items-center"
                    >
                      <span className="text-white font-bold">{vec.id}</span>
                      <span className="text-text-secondary">
                        <span className="sm:hidden text-[10px] uppercase mr-1">H:</span>
                        {vec.entropy.toFixed(4)}
                      </span>
                      <span className="text-text-secondary">
                        <span className="sm:hidden text-[10px] uppercase mr-1">Norm:</span>
                        {vec.norm.toFixed(2)}
                      </span>
                      <span className="text-brand-accent uppercase font-bold tracking-widest text-right sm:text-left">
                        {vec.label}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          )}

          {/* PROTOTYPE TAB */}
          {activeTab === "prototype" && (
            <Card title="Prototype" className="min-h-[clamp(18rem,44vh,26rem)] flex flex-col justify-center">
              {isComplete && adaptData ? (
                <div className="border border-white/20 p-6 sm:p-8 flex flex-col items-center justify-center gap-5 relative overflow-hidden">
                  <div className="absolute top-3 right-3 opacity-20 pointer-events-none">
                    <Crosshair className="w-10 h-10 sm:w-14 sm:h-14" />
                  </div>

                  <motion.div
                    initial={{ scale: 0.85, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="w-32 h-32 sm:w-44 sm:h-44 rounded-full border border-brand-accent flex items-center justify-center relative shadow-[0_0_50px_rgba(212,255,0,0.12)]"
                  >
                    <div className="w-20 h-20 sm:w-28 sm:h-28 rounded-full border border-brand-accent/50 absolute animate-pulse" />
                    <div className="w-10 h-10 sm:w-14 sm:h-14 rounded-full bg-brand-accent/20 absolute" />
                    <Database className="text-brand-accent relative z-10 w-7 h-7 sm:w-8 sm:h-8" />
                  </motion.div>

                  <h2 className="font-inter font-black text-xl sm:text-3xl uppercase tracking-tighter text-white text-center z-10 break-words">
                    {adaptData.adaptation.class_name}
                  </h2>
                  <p className="font-space text-[10px] sm:text-xs text-brand-accent uppercase tracking-[0.2em] font-bold text-center z-10">
                    Mahalanobis Boundary Active • Norm {adaptData.adaptation.prototype_norm} •{" "}
                    {adaptData.adaptation.total_classes} Classes
                  </p>
                </div>
              ) : (
                <div className="text-center text-text-secondary py-10">
                  <Shield size={44} className="mx-auto mb-5 opacity-20 text-white" />
                  <p className="font-playfair italic text-lg sm:text-xl">
                    Prototype requires initialization.
                  </p>
                  <p className="font-space text-[10px] uppercase tracking-widest mt-3">
                    Go to Dataset tab to begin
                  </p>
                </div>
              )}
            </Card>
          )}

          {/* EVALUATION TAB */}
          {activeTab === "evaluation" && (
            <Card title="Evaluation Matrix" className="min-h-[clamp(18rem,44vh,26rem)]">
              <div className="flex flex-col gap-6 sm:gap-8">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
                  <div className="border border-white/20 p-5 sm:p-6 flex items-center justify-center flex-col gap-2">
                    <span className="font-space text-[10px] uppercase tracking-widest text-text-secondary">
                      Support Precision
                    </span>
                    <span className="font-inter text-3xl sm:text-4xl lg:text-5xl font-black text-brand-accent">
                      {evalMetrics ? `${evalMetrics.precision}%` : "--"}
                    </span>
                  </div>
                  <div className="border border-white/20 p-5 sm:p-6 flex items-center justify-center flex-col gap-2">
                    <span className="font-space text-[10px] uppercase tracking-widest text-text-secondary">
                      Holdout Recall
                    </span>
                    <span className="font-inter text-3xl sm:text-4xl lg:text-5xl font-black text-white">
                      {evalMetrics ? `${evalMetrics.recall}%` : "--"}
                    </span>
                  </div>
                </div>

                <div className="border border-white/20 p-5 sm:p-8 relative overflow-hidden bg-white/[0.01]">
                  <div className="absolute right-0 bottom-0 opacity-10 p-4 pointer-events-none">
                    <BarChart2 className="w-20 h-20 sm:w-28 sm:h-28" />
                  </div>
                  <h3 className="font-inter font-black uppercase tracking-tight text-lg sm:text-xl mb-4">
                    Confusion Matrix
                  </h3>
                  <div className="grid grid-cols-2 gap-3 sm:gap-4 max-w-sm relative z-10">
                    <div className="bg-brand-accent/20 border border-brand-accent p-3 sm:p-4 text-center">
                      <div className="font-space text-xl sm:text-2xl font-bold text-brand-accent">
                        {evalMetrics?.confusion_matrix.tp ?? 0}
                      </div>
                      <div className="font-space text-[9px] sm:text-[10px] uppercase tracking-widest mt-1">
                        True Pos
                      </div>
                    </div>
                    <div className="bg-brand-alert/10 border border-brand-alert p-3 sm:p-4 text-center">
                      <div className="font-space text-xl sm:text-2xl font-bold text-brand-alert">
                        {evalMetrics?.confusion_matrix.fp ?? 0}
                      </div>
                      <div className="font-space text-[9px] sm:text-[10px] uppercase tracking-widest mt-1">
                        False Pos
                      </div>
                    </div>
                    <div className="bg-brand-alert/10 border border-brand-alert p-3 sm:p-4 text-center">
                      <div className="font-space text-xl sm:text-2xl font-bold text-brand-alert">
                        {evalMetrics?.confusion_matrix.fn ?? 0}
                      </div>
                      <div className="font-space text-[9px] sm:text-[10px] uppercase tracking-widest mt-1">
                        False Neg
                      </div>
                    </div>
                    <div className="bg-white/10 border border-white/20 p-3 sm:p-4 text-center">
                      <div className="font-space text-xl sm:text-2xl font-bold text-white">
                        {evalMetrics?.confusion_matrix.tn ?? 0}
                      </div>
                      <div className="font-space text-[9px] sm:text-[10px] uppercase tracking-widest mt-1">
                        True Neg
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </Card>
          )}
        </div>

        {/* Real-time Status Panel */}
        <div className="xl:col-span-4 flex flex-col gap-6 lg:gap-8 min-w-0">
          <Card title="Adaptation Status">
            <div className="space-y-5 sm:space-y-6">
              <div className="flex justify-between items-center pb-3.5 border-b border-white/10 gap-2">
                <span className="font-space text-xs text-text-secondary uppercase tracking-widest">
                  Dim
                </span>
                <span className="font-inter font-bold text-brand-accent text-base sm:text-lg">
                  64
                </span>
              </div>
              <div className="flex justify-between items-center pb-3.5 border-b border-white/10 gap-2">
                <span className="font-space text-xs text-text-secondary uppercase tracking-widest">
                  Metric
                </span>
                <span className="font-inter font-bold text-white text-base sm:text-lg">
                  Mahalanobis RBF
                </span>
              </div>
              <div className="flex justify-between items-center pb-3.5 border-b border-white/10 gap-2">
                <span className="font-space text-xs text-text-secondary uppercase tracking-widest">
                  Target
                </span>
                <span className="font-inter font-bold text-brand-alert text-sm sm:text-base truncate max-w-[55%]">
                  {selectedFamily}
                </span>
              </div>

              <div className="pt-2">
                <h4 className="font-space text-[10px] text-text-secondary mb-4 uppercase tracking-[0.25em]">
                  Workflow Sequence
                </h4>
                <div className="flex flex-col gap-3.5">
                  <div className="flex items-center gap-3 font-space text-xs uppercase tracking-widest text-brand-accent">
                    <Zap size={14} className="shrink-0" /> 64-D Features Encoded
                  </div>
                  <div
                    className={`flex items-center gap-3 font-space text-xs uppercase tracking-widest transition-colors ${
                      isGenerating || isComplete ? "text-brand-accent" : "text-white"
                    }`}
                  >
                    <ChevronRight size={14} className="shrink-0" />
                    {isComplete ? "Prototype Calibrated" : "Awaiting K-Shot Fit"}
                  </div>
                  <div
                    className={`flex items-center gap-3 font-space text-xs uppercase tracking-widest transition-colors ${
                      isComplete ? "text-brand-accent" : "text-text-secondary opacity-40"
                    }`}
                  >
                    <ChevronRight size={14} className="shrink-0" />
                    Drift Monitor Reset
                  </div>
                </div>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </PageShell>
  );
}
