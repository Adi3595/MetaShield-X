<div align="center">
  <img src="frontend/public/logo.svg" alt="MetaShield-X Logo" height="56" />
  <br/><br/>
  <img src="https://img.shields.io/badge/STATUS-ACTIVE_INFERENCE-D4FF00?style=for-the-badge&logoColor=black" alt="Status" />
  <img src="https://img.shields.io/badge/ARCHITECTURE-STATELESS-black?style=for-the-badge&logoColor=D4FF00&color=black" alt="Architecture" />
  <img src="https://img.shields.io/badge/ENGINE-BAYESIAN_FEW_SHOT-black?style=for-the-badge&logoColor=D4FF00&color=black" alt="Engine" />

  <p align="center">
    <strong>The Stateless Zero-Day Intelligence Engine</strong><br/>
    <em>Throw out the SQL Database. Catch threats using pure mathematics.</em>
  </p>
</div>

---

## ⚡ Overview

Traditional firewalls rely on rigid rules and massive SQL databases to catch threats. **They can't catch what they've never seen before.**

**MetaShield-X** replaces static rules with **64-D Bayesian Few-Shot Inference**, **Mahalanobis RBF distance**, **true Shannon Entropy** $H(P) = -\sum_c p_c \ln p_c$, and **EWMA Concept Drift Monitoring**. Built with a responsive **Next.js 16** + **Three.js** + **GSAP/Lenis** frontend and a zero-dependency **Python** intelligence backend, MetaShield-X classifies known attacks, isolates Zero-Day anomalies, maps L3/L4/L7 network forensics to **MITRE ATT&CK**, and adapts to new threat families in **1–3 shots**.

---

## 🔥 Key Features

- 🦠 **Zero-Day Isolation:** Calibrated Mahalanobis distance sigmoid + normalized Shannon entropy + decision margin catches unseen behavioral anomalies.
- 🧪 **1–3 Shot Prototype Adaptation (`/lab`):** Uses Empirical Bayes variance shrinkage to learn new Computer Networks attack families (`DNS Tunneling / Exfil`, `UDP Amplification / NTP`, `ICMP Covert Channel`, `TCP Xmas / Stealth Scan`, `RDP Lateral Movement`, `ARP / L2 Flood Spoofing`, `BGP Routing Hijack Probe`, `Cryptojacking / Stratum C2`, `Novelty Cluster #89A2`) and reset concept drift immediately.
- 🌐 **L3/L4/L7 Network Forensics & MITRE ATT&CK:** Computes IPv4 CIDR scopes, flow direction (`INGRESS`, `EGRESS`, `LATERAL`), TCP flag state anomalies, TTL OS profiles, PPS/kbps, payload Shannon entropy, and MITRE ATT&CK technique IDs.
- 🎯 **Live Attack Injector (`/injector`) & Socket Traffic Generator:** Fire custom telemetry from the browser or generate real local TCP/UDP socket traffic and replay CIC-IDS2017 CSV datasets via `backend/cn_traffic_gen.py`.
- 🛡️ **Hardened API:** Enforces 64 KB payload limits, strict IPv4/NaN/control-char sanitization, sliding-window rate limiting, security headers, and optional constant-time `METASHIELD_API_KEY` authentication.

---

## 🛠️ Getting Started

### 1. Boot the AI Inference Backend
```bash
cd backend
python -u server.py
```
*(Runs on `http://localhost:8000`. Optionally set `METASHIELD_API_KEY` to require `X-API-Key` / `Authorization: Bearer` on protected endpoints.)*

### 2. Boot the Command Center Frontend
```bash
cd frontend
npm install
npm run dev
```
*(Runs on `http://localhost:3000`)*

---

## 🌐 Generate Real Network Traffic & Replay CIC-IDS2017

```bash
cd backend
# Stream real local TCP/UDP socket flows into MetaShield-X
python cn_traffic_gen.py --mode mixed --count 12 --interval 0.5

# Replay sample CIC-IDS2017 CSV flows
python cn_traffic_gen.py --mode csv-replay --interval 0.2
```

---

## ✅ Verification & Evaluation

```bash
# Backend unit & HTTP integration tests
cd backend && python -m unittest discover -s tests -v

# Frontend lint, production build, and UI/accessibility tests
cd frontend && npm run lint && npm run build && npm test
```

See [doc/EVALUATION.md](doc/EVALUATION.md) for the full parameter-by-parameter evaluation report.
