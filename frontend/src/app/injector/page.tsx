"use client";

import React, { useState } from "react";
import { Terminal, Send, Activity, Crosshair } from "lucide-react";
import { motion } from "framer-motion";
import { PageShell } from "@/components/ui/NavShell";
import { API_BASE_URL, ApiEvent } from "@/lib/api";

type Preset = {
  label: string;
  sourceIp: string;
  targetIp: string;
  protocol: string;
  destPort: number;
  bytesTransferred: number;
  packetCount: number;
  duration: number;
  ttl: number;
  flags: string;
  payload: string;
};

const PRESETS: Preset[] = [
  {
    label: "Zero-Day Chaos",
    sourceIp: "185.220.101.4",
    targetIp: "10.0.1.4",
    protocol: "SCTP",
    destPort: 31337,
    bytesTransferred: 4500000,
    packetCount: 920,
    duration: 0.08,
    ttl: 2,
    flags: "URG,XMAS",
    payload: "/bin/sh powershell x9f8a2c7e1b0^%$#@",
  },
  {
    label: "DoS / Slowloris",
    sourceIp: "45.10.2.18",
    targetIp: "10.0.1.4",
    protocol: "HTTP",
    destPort: 80,
    bytesTransferred: 3400,
    packetCount: 48,
    duration: 95.0,
    ttl: 64,
    flags: "PSH,ACK",
    payload: "GET / HTTP/1.1\r\nHost: target\r\nX-a: keep-alive\r\n",
  },
  {
    label: "DDoS / SYN Flood",
    sourceIp: "91.184.22.9",
    targetIp: "10.0.1.4",
    protocol: "TCP",
    destPort: 443,
    bytesTransferred: 960000,
    packetCount: 18000,
    duration: 0.4,
    ttl: 52,
    flags: "SYN",
    payload: "",
  },
  {
    label: "Web / SQLi",
    sourceIp: "185.14.99.2",
    targetIp: "10.0.1.8",
    protocol: "HTTP",
    destPort: 80,
    bytesTransferred: 1250,
    packetCount: 9,
    duration: 0.45,
    ttl: 64,
    flags: "PSH,ACK",
    payload: "GET /search?q=1' UNION SELECT username,password FROM users--",
  },
  {
    label: "Brute Force / SSH",
    sourceIp: "103.42.88.11",
    targetIp: "10.0.2.15",
    protocol: "SSH",
    destPort: 22,
    bytesTransferred: 26400,
    packetCount: 240,
    duration: 18.0,
    ttl: 64,
    flags: "PSH,ACK",
    payload: "SSH-2.0-OpenSSH_auth_attempt_root",
  },
  {
    label: "Data Exfil",
    sourceIp: "10.0.3.22",
    targetIp: "198.51.100.77",
    protocol: "HTTPS",
    destPort: 443,
    bytesTransferred: 18500000,
    packetCount: 14200,
    duration: 72.0,
    ttl: 128,
    flags: "PSH,ACK",
    payload: "multipart_archive_stream_upload",
  },
  {
    label: "DNS Tunneling",
    sourceIp: "10.0.2.44",
    targetIp: "198.51.100.53",
    protocol: "DNS",
    destPort: 53,
    bytesTransferred: 38000,
    packetCount: 95,
    duration: 12.0,
    ttl: 64,
    flags: "",
    payload: "TXT mzxw6ytboi4w43tbojqxg2dfmvwwk3tpojsxg5ls.c2-exfil.example",
  },
  {
    label: "UDP Amp NTP",
    sourceIp: "91.199.10.22",
    targetIp: "10.0.1.4",
    protocol: "UDP",
    destPort: 123,
    bytesTransferred: 6200000,
    packetCount: 6500,
    duration: 0.6,
    ttl: 56,
    flags: "",
    payload: "MONLIST_AMPLIFICATION_RESP_XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX",
  },
  {
    label: "ICMP Covert",
    sourceIp: "10.0.4.19",
    targetIp: "203.0.113.99",
    protocol: "ICMP",
    destPort: 0,
    bytesTransferred: 48000,
    packetCount: 45,
    duration: 24.0,
    ttl: 64,
    flags: "",
    payload: "ICMP_TUN_QWxhZGRpbjpvcGVuIHNlc2FtZV9jb3ZlcnRfYzJfYmVhY29u",
  },
  {
    label: "Xmas Scan",
    sourceIp: "103.22.44.8",
    targetIp: "10.0.1.4",
    protocol: "TCP",
    destPort: 3389,
    bytesTransferred: 132,
    packetCount: 3,
    duration: 0.04,
    ttl: 2,
    flags: "FIN,PSH,URG",
    payload: "",
  },
  {
    label: "RDP Lateral",
    sourceIp: "10.0.1.18",
    targetIp: "10.0.5.90",
    protocol: "TCP",
    destPort: 3389,
    bytesTransferred: 920000,
    packetCount: 980,
    duration: 54.0,
    ttl: 128,
    flags: "PSH,ACK",
    payload: "mstshash=admin_lateral_rdp_session",
  },
  {
    label: "Stratum Mining",
    sourceIp: "10.0.3.71",
    targetIp: "45.77.88.12",
    protocol: "TCP",
    destPort: 3333,
    bytesTransferred: 24000,
    packetCount: 160,
    duration: 90.0,
    ttl: 64,
    flags: "PSH,ACK",
    payload: "{\"method\":\"mining.submit\",\"params\":[\"worker1\",\"job9f\"]}",
  },
];

export default function AttackInjector() {
  const [sourceIp, setSourceIp] = useState("192.168.1.105");
  const [targetIp, setTargetIp] = useState("10.0.1.4");
  const [protocol, setProtocol] = useState("TCP");
  const [destPort, setDestPort] = useState("443");
  const [packetCount, setPacketCount] = useState("14");
  const [bytesTransferred, setBytesTransferred] = useState("1200");
  const [duration, setDuration] = useState("2.5");
  const [ttl, setTtl] = useState("64");
  const [flags, setFlags] = useState("ACK");
  const [payload, setPayload] = useState("");
  const [isFiring, setIsFiring] = useState(false);
  const [logs, setLogs] = useState<string[]>([
    "> INJECTOR TERMINAL INITIALIZED",
    "> L3/L4/L7 + BAYESIAN 64-D FEATURE PIPELINE READY",
    "> AWAITING FIRING SEQUENCE...",
  ]);

  const applyPreset = (p: Preset) => {
    setSourceIp(p.sourceIp);
    setTargetIp(p.targetIp);
    setProtocol(p.protocol);
    setDestPort(String(p.destPort));
    setBytesTransferred(String(p.bytesTransferred));
    setPacketCount(String(p.packetCount));
    setDuration(String(p.duration));
    setTtl(String(p.ttl));
    setFlags(p.flags);
    setPayload(p.payload);
    setLogs((prev) => [...prev, `> LOADED PROFILE: ${p.label.toUpperCase()}`]);
  };

  const handleFire = async () => {
    setIsFiring(true);
    setLogs((prev) => [
      ...prev,
      `> TARGET LOCKED: ${targetIp}:${destPort} (${protocol}, TTL=${ttl})`,
      "> INJECTING TELEMETRY VECTOR...",
    ]);

    try {
      const res = await fetch(`${API_BASE_URL}/api/v1/events`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          timestamp: new Date().toISOString(),
          source_ip: sourceIp,
          destination_ip: targetIp,
          protocol,
          dest_port: Number(destPort) || 443,
          packet_count: Number(packetCount) || 14,
          bytes_transferred: Number(bytesTransferred) || 1200,
          duration: Number(duration) || 1.0,
          ttl: Number(ttl) || 64,
          flags,
          payload,
        }),
      });

      if (res.ok) {
        const data: ApiEvent = await res.json();
        const label = data.predicted_class || "UNKNOWN BEHAVIOR (ZERO-DAY)";
        const conf = Math.round((data.confidence || 0) * 100);
        const nov = Math.round((data.novelty_score || 0) * 100);
        const forensics = data.network_forensics;
        const mitre = data.mitre_attack;
        setLogs((prev) => [
          ...prev,
          `> SUCCESS: [${data.status}] ${label} | CONF=${conf}% | NOVELTY=${nov}% | ENTROPY=${data.shannon_entropy ?? 0}`,
          `> NETWORK: ${forensics?.flow_direction ?? "N/A"} (${forensics?.service ?? protocol}) | ${forensics?.pps ?? 0} pps | TCP=${forensics?.tcp_state ?? "N/A"}`,
          `> MITRE=${mitre?.technique_id ?? "N/A"} | RISK=${data.risk_score} | DRIFT=${data.drift_percentage ?? 0}% | LATENCY=${data.latency_ms ?? 0}ms`,
        ]);
      } else {
        const errBody = await res.json().catch(() => ({}));
        setLogs((prev) => [
          ...prev,
          `> ERROR (${res.status}): ${errBody.error || "VALIDATION FAILED"}`,
        ]);
      }
    } catch {
      setLogs((prev) => [...prev, "> ERROR: CONNECTION FAILED (CHECK BACKEND ON PORT 8000)"]);
    } finally {
      setTimeout(() => setIsFiring(false), 350);
    }
  };

  return (
    <PageShell className="font-space selection:bg-brand-alert selection:text-black">
      <div className="max-w-5xl mx-auto flex flex-col gap-6 sm:gap-8">
        <header className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 border-b border-white/20 pb-6 sm:pb-8">
          <div>
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-inter font-black uppercase tracking-tighter text-brand-alert flex items-center gap-3 sm:gap-4">
              <Crosshair aria-hidden="true" className="shrink-0 w-7 h-7 sm:w-10 sm:h-10" />
              Live Injector
            </h1>
            <p className="text-[10px] text-text-secondary uppercase tracking-[0.25em] sm:tracking-[0.3em] mt-2">
              Manual Threat Deployment &amp; L3/L4/L7 Telemetry Simulation
            </p>
          </div>
        </header>

        {/* Responsive Preset Selector */}
        <section aria-label="Quick vector presets" className="flex flex-col gap-2">
          <span className="text-[10px] uppercase tracking-[0.25em] text-text-secondary font-bold">
            Quick Vector Presets
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => applyPreset(p)}
                className="px-3 py-2.5 border border-white/20 bg-white/[0.02] hover:border-brand-alert hover:text-brand-alert text-[10px] uppercase tracking-wider text-left transition-colors truncate"
              >
                {p.label}
              </button>
            ))}
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8">
          {/* Controls */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleFire();
            }}
            className="border border-brand-alert/30 bg-brand-alert/5 p-5 sm:p-6 lg:p-8 flex flex-col gap-4 sm:gap-5 relative overflow-hidden"
          >
            <div className="absolute top-0 right-0 p-4 opacity-10 pointer-events-none">
              <Activity aria-hidden="true" size={88} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 relative z-10">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="inj-src-ip" className="text-[10px] uppercase tracking-widest text-brand-alert font-bold">
                  Source IPv4
                </label>
                <input
                  id="inj-src-ip"
                  type="text"
                  value={sourceIp}
                  onChange={(e) => setSourceIp(e.target.value)}
                  className="bg-black border border-white/20 px-3 py-3 text-white font-space text-sm sm:text-base focus:border-brand-alert outline-none transition-colors w-full"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="inj-dst-ip" className="text-[10px] uppercase tracking-widest text-brand-alert font-bold">
                  Destination IPv4
                </label>
                <input
                  id="inj-dst-ip"
                  type="text"
                  value={targetIp}
                  onChange={(e) => setTargetIp(e.target.value)}
                  className="bg-black border border-white/20 px-3 py-3 text-white font-space text-sm sm:text-base focus:border-brand-alert outline-none transition-colors w-full"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4 relative z-10">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="inj-proto" className="text-[10px] uppercase tracking-widest text-brand-alert font-bold">
                  Protocol
                </label>
                <select
                  id="inj-proto"
                  value={protocol}
                  onChange={(e) => setProtocol(e.target.value)}
                  className="bg-black border border-white/20 px-3 py-3 text-white font-space text-sm focus:border-brand-alert outline-none transition-colors w-full"
                >
                  <option>TCP</option>
                  <option>UDP</option>
                  <option>ICMP</option>
                  <option>HTTP</option>
                  <option>HTTPS</option>
                  <option>SSH</option>
                  <option>DNS</option>
                  <option>SMB</option>
                  <option>ARP</option>
                  <option>SCTP</option>
                </select>
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="inj-port" className="text-[10px] uppercase tracking-widest text-brand-alert font-bold">
                  Dest Port
                </label>
                <input
                  id="inj-port"
                  type="number"
                  min={0}
                  max={65535}
                  value={destPort}
                  onChange={(e) => setDestPort(e.target.value)}
                  className="bg-black border border-white/20 px-3 py-3 text-white font-space text-sm focus:border-brand-alert outline-none transition-colors w-full"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="inj-ttl" className="text-[10px] uppercase tracking-widest text-brand-alert font-bold">
                  IP TTL
                </label>
                <input
                  id="inj-ttl"
                  type="number"
                  min={1}
                  max={255}
                  value={ttl}
                  onChange={(e) => setTtl(e.target.value)}
                  className="bg-black border border-white/20 px-3 py-3 text-white font-space text-sm focus:border-brand-alert outline-none transition-colors w-full"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="inj-flags" className="text-[10px] uppercase tracking-widest text-brand-alert font-bold">
                  TCP Flags
                </label>
                <input
                  id="inj-flags"
                  type="text"
                  value={flags}
                  onChange={(e) => setFlags(e.target.value)}
                  className="bg-black border border-white/20 px-3 py-3 text-white font-space text-sm focus:border-brand-alert outline-none transition-colors w-full"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 sm:gap-4 relative z-10">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="inj-pkts" className="text-[10px] uppercase tracking-widest text-brand-alert font-bold">
                  Packets
                </label>
                <input
                  id="inj-pkts"
                  type="number"
                  min={1}
                  value={packetCount}
                  onChange={(e) => setPacketCount(e.target.value)}
                  className="bg-black border border-white/20 px-3 py-2.5 text-white font-space text-sm focus:border-brand-alert outline-none w-full"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="inj-bytes" className="text-[10px] uppercase tracking-widest text-brand-alert font-bold">
                  Bytes
                </label>
                <input
                  id="inj-bytes"
                  type="number"
                  min={0}
                  value={bytesTransferred}
                  onChange={(e) => setBytesTransferred(e.target.value)}
                  className="bg-black border border-white/20 px-3 py-2.5 text-white font-space text-sm focus:border-brand-alert outline-none w-full"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="inj-dur" className="text-[10px] uppercase tracking-widest text-brand-alert font-bold">
                  Duration (s)
                </label>
                <input
                  id="inj-dur"
                  type="number"
                  step="0.1"
                  min={0.001}
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  className="bg-black border border-white/20 px-3 py-2.5 text-white font-space text-sm focus:border-brand-alert outline-none w-full"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5 relative z-10">
              <label htmlFor="inj-payload" className="text-[10px] uppercase tracking-widest text-brand-alert font-bold">
                Payload Sample
              </label>
              <input
                id="inj-payload"
                type="text"
                value={payload}
                onChange={(e) => setPayload(e.target.value)}
                placeholder="Optional raw L7 payload / signature..."
                className="bg-black border border-white/20 px-3 py-2.5 text-white font-space text-xs sm:text-sm focus:border-brand-alert outline-none w-full"
              />
            </div>

            <button
              type="submit"
              disabled={isFiring}
              className="mt-2 w-full py-4 sm:py-5 bg-brand-alert text-black hover:bg-white transition-all font-space text-xs sm:text-sm font-black uppercase tracking-[0.3em] sm:tracking-[0.4em] flex items-center justify-center gap-3 disabled:opacity-50"
            >
              {isFiring ? "DEPLOYING..." : "FIRE PAYLOAD"} <Send aria-hidden="true" size={16} />
            </button>
          </form>

          {/* Terminal Logs */}
          <div className="border border-white/20 bg-black p-5 sm:p-6 flex flex-col h-[clamp(18rem,50vh,34rem)] min-w-0">
            <div className="flex items-center gap-3 border-b border-white/10 pb-3 sm:pb-4 mb-3 sm:mb-4">
              <Terminal aria-hidden="true" size={14} className="text-text-secondary shrink-0" />
              <span className="text-[10px] uppercase tracking-[0.2em] text-text-secondary font-bold">
                Injector Feed
              </span>
            </div>
            <div
              role="log"
              aria-live="polite"
              aria-label="Injector output logs"
              className="flex-1 overflow-y-auto flex flex-col gap-2 text-[11px] sm:text-xs break-words"
            >
              {logs.map((log, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  className={
                    log.includes("SUCCESS")
                      ? "text-brand-accent"
                      : log.includes("ERROR") || log.includes("UNKNOWN")
                      ? "text-brand-alert"
                      : "text-text-secondary"
                  }
                >
                  {log}
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </PageShell>
  );
}
