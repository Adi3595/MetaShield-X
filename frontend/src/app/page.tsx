"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";
import { HeroThreeCanvas } from "@/components/HeroThreeCanvas";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { TopNav } from "@/components/ui/NavShell";

gsap.registerPlugin(ScrollTrigger);

const PIPELINE_STAGES = [
  {
    step: "01",
    title: "64-D Telemetry Representation",
    desc: "Normalizes L3/L4/L7 packet volume, flow rates, IPv4 CIDR topology, TCP flags, TTL profiles, and payload Shannon entropy in real time.",
    href: "/injector",
    cta: "Open Injector",
  },
  {
    step: "02",
    title: "Bayesian Mahalanobis RBF",
    desc: "Computes temperature-scaled Gaussian posteriors and true Shannon entropy without SQL rules, catching unknown Zero-Day vectors in under 1ms.",
    href: "/dashboard",
    cta: "Open Ledger",
  },
  {
    step: "03",
    title: "1–3 Shot Prototype Adaptation",
    desc: "Uses Empirical Bayes variance shrinkage to absorb new attack families from minimal examples and reset concept drift immediately.",
    href: "/lab",
    cta: "Open Adaptation Lab",
  },
];

const SHUTTER_BLADES = [0, 1, 2, 3, 4];

export default function Home() {
  const rootRef = useRef<HTMLDivElement>(null);
  const preloaderRef = useRef<HTMLDivElement>(null);
  const counterRef = useRef<HTMLSpanElement>(null);
  const stageLabelRef = useRef<HTMLSpanElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const [introDone, setIntroDone] = useState(false);

  useEffect(() => {
    const prefersReducedMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches;

    // 1. Initialize Lenis smooth scrolling synced with GSAP ScrollTrigger
    const lenis = new Lenis({
      lerp: 0.085,
      smoothWheel: true,
    });

    lenis.on("scroll", ScrollTrigger.update);

    const tick = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    const ctx = gsap.context(() => {
      if (prefersReducedMotion) {
        if (preloaderRef.current) {
          preloaderRef.current.style.display = "none";
        }
        setIntroDone(true);
        return;
      }

      // 2. Multi-stage MX Brutalist Opening Sequence
      const counter = { val: 0 };
      const tl = gsap.timeline({
        onComplete: () => {
          setIntroDone(true);
        },
      });

      tl.from(".mx-bracket", {
        scale: 1.35,
        opacity: 0,
        duration: 0.45,
        stagger: 0.05,
        ease: "power3.out",
      })
        .from(
          ".mx-intro-logo",
          {
            y: 36,
            opacity: 0,
            letterSpacing: "0.28em",
            duration: 0.5,
            ease: "power4.out",
          },
          "-=0.3"
        )
        .from(
          ".mx-intro-sub",
          {
            opacity: 0,
            y: 10,
            duration: 0.35,
            ease: "power2.out",
          },
          "-=0.2"
        )
        .fromTo(
          ".mx-laser-sweep",
          { yPercent: -100, opacity: 0.9 },
          { yPercent: 220, opacity: 0, duration: 0.75, ease: "power2.inOut" },
          "-=0.25"
        )
        .to(
          counter,
          {
            val: 100,
            duration: 0.95,
            ease: "power2.inOut",
            onUpdate: () => {
              const v = Math.round(counter.val);
              if (counterRef.current) {
                counterRef.current.textContent = `${String(v).padStart(3, "0")}%`;
              }
              if (stageLabelRef.current) {
                if (v < 35) {
                  stageLabelRef.current.textContent = "[01] MOUNTING 64-D MANIFOLD";
                } else if (v < 75) {
                  stageLabelRef.current.textContent = "[02] CALIBRATING MAHALANOBIS RBF";
                } else if (v < 100) {
                  stageLabelRef.current.textContent = "[03] ARMING SHANNON ENTROPY GATE";
                } else {
                  stageLabelRef.current.textContent = "[OK] STATELESS ENGINE ONLINE";
                }
              }
            },
          },
          "-=0.65"
        )
        .to(
          progressBarRef.current,
          {
            scaleX: 1,
            duration: 0.95,
            ease: "power2.inOut",
          },
          "<"
        )
        .to(".mx-intro-core", {
          opacity: 0,
          scale: 0.94,
          duration: 0.25,
          ease: "power2.in",
        })
        .to(
          ".mx-shutter-blade",
          {
            yPercent: -100,
            duration: 0.72,
            stagger: 0.055,
            ease: "power4.inOut",
          },
          "-=0.08"
        )
        .from(
          ".hero-word",
          {
            yPercent: 110,
            opacity: 0,
            duration: 0.85,
            stagger: 0.09,
            ease: "power4.out",
          },
          "-=0.4"
        )
        .from(
          ".hero-card",
          {
            y: 28,
            opacity: 0,
            duration: 0.7,
            stagger: 0.12,
            ease: "power3.out",
          },
          "-=0.55"
        )
        .from(
          ".hero-cta-block",
          {
            y: 20,
            opacity: 0,
            duration: 0.65,
            ease: "power3.out",
          },
          "-=0.5"
        );

      // 3. GSAP ScrollTrigger Animations for below-the-fold architecture
      gsap.to(".hero-three-layer", {
        opacity: 0.4,
        ease: "none",
        scrollTrigger: {
          trigger: ".architecture-section",
          start: "top bottom",
          end: "top top",
          scrub: true,
        },
      });

      gsap.from(".pipeline-card", {
        y: 44,
        opacity: 0,
        duration: 0.8,
        stagger: 0.14,
        ease: "power3.out",
        scrollTrigger: {
          trigger: ".architecture-section",
          start: "top 80%",
          once: true,
        },
      });

      // Continuous infinite ticker animation with GSAP
      gsap.to(".ticker-track", {
        xPercent: -50,
        repeat: -1,
        duration: 24,
        ease: "linear",
      });
    }, rootRef);

    return () => {
      ctx.revert();
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, []);

  return (
    <div
      ref={rootRef}
      className="min-h-screen text-text-primary bg-background overflow-x-hidden relative"
    >
      {/* Multi-Stage MX Shutter Opening Sequence */}
      {!introDone && (
        <div
          ref={preloaderRef}
          aria-hidden="true"
          className="fixed inset-0 z-[100] pointer-events-none flex items-center justify-center"
        >
          {/* 5 Staggered Vertical Shutter Blades */}
          <div className="absolute inset-0 grid grid-cols-5">
            {SHUTTER_BLADES.map((idx) => (
              <div
                key={idx}
                className="mx-shutter-blade bg-[#090909] border-r border-white/[0.06] h-full w-full"
              />
            ))}
          </div>

          {/* Centered Tactical Boot HUD */}
          <div className="mx-intro-core relative z-10 w-[min(90vw,29rem)] p-[clamp(1.5rem,3vw,2.5rem)] flex flex-col items-center gap-6">
            {/* Corner Lock-On Brackets */}
            <span className="mx-bracket absolute top-0 left-0 w-4 h-4 border-t-2 border-l-2 border-brand-alert" />
            <span className="mx-bracket absolute top-0 right-0 w-4 h-4 border-t-2 border-r-2 border-white/40" />
            <span className="mx-bracket absolute bottom-0 left-0 w-4 h-4 border-b-2 border-l-2 border-white/40" />
            <span className="mx-bracket absolute bottom-0 right-0 w-4 h-4 border-b-2 border-r-2 border-brand-accent" />

            <div className="relative overflow-hidden py-2 px-4 flex flex-col items-center">
              <div className="mx-laser-sweep absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-transparent via-brand-alert to-transparent" />
              <div className="mx-intro-logo flex items-center gap-4">
                <BrandLogo showWordmark={false} size="lg" />
                <span className="font-inter font-black text-[clamp(3.75rem,10vw,6.5rem)] tracking-tighter text-white leading-none">
                  MX<span className="text-brand-accent">.</span>
                </span>
              </div>
              <div className="mx-intro-sub mt-3 font-space text-[10px] uppercase tracking-[0.35em] text-text-secondary text-center">
                MetaShield-X // Zero-Day Core
              </div>
            </div>

            <div className="w-full flex flex-col gap-2.5">
              <div className="w-full h-[3px] bg-white/10 overflow-hidden relative">
                <div
                  ref={progressBarRef}
                  className="w-full h-full bg-gradient-to-r from-brand-alert via-white to-brand-accent origin-left scale-x-0"
                />
              </div>
              <div className="w-full flex justify-between items-center font-space text-[10px] uppercase tracking-[0.2em] text-text-secondary gap-2">
                <span ref={stageLabelRef} className="truncate">
                  [01] MOUNTING 64-D MANIFOLD
                </span>
                <span ref={counterRef} className="text-white font-bold shrink-0">
                  000%
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Interactive Three.js 3D Lifting Tiles */}
      <HeroThreeCanvas />

      {/* Soft #3B0004 Deep Oxblood Evening/Sunrise Atmospheric Veil */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-[1] overflow-hidden"
      >
        {/* Serene overhead #3B0004 atmospheric wash */}
        <div
          className="absolute inset-x-0 top-0 h-[66vh]"
          style={{
            background:
              "linear-gradient(180deg, rgba(59, 0, 4, 0.72) 0%, rgba(59, 0, 4, 0.42) 32%, rgba(59, 0, 4, 0.14) 68%, rgba(17, 17, 17, 0) 100%)",
          }}
        />

        {/* Diffused #3B0004 / deep crimson horizon glow */}
        <div
          className="absolute inset-x-0 top-[-8vh] h-[70vh] blur-3xl"
          style={{
            background:
              "radial-gradient(ellipse 88% 60% at 56% 10%, rgba(110, 6, 14, 0.42) 0%, rgba(59, 0, 4, 0.55) 42%, rgba(59, 0, 4, 0.18) 72%, rgba(17, 17, 17, 0) 100%)",
          }}
        />

        {/* Soft inner velvet crimson halo */}
        <div
          className="absolute inset-x-0 top-[-4vh] h-[48vh] blur-2xl"
          style={{
            background:
              "radial-gradient(ellipse 48% 42% at 60% 8%, rgba(138, 12, 24, 0.28) 0%, rgba(59, 0, 4, 0.32) 55%, rgba(17, 17, 17, 0) 100%)",
          }}
        />
      </div>

      {/* Full-Viewport Hero Section */}
      <section className="min-h-[100dvh] lg:h-[100dvh] relative z-10 flex flex-col justify-between pb-[clamp(2.25rem,5vh,3rem)]">
        {/* Responsive Top Nav */}
        <TopNav variant="hero" />

        {/* Hero Main Canvas Area */}
        <main
          id="main-content"
          className="flex-1 relative max-w-[min(96vw,105rem)] w-full mx-auto px-[clamp(1rem,3vw,2.5rem)] pt-[clamp(1rem,2.5vh,2rem)] pb-[clamp(0.75rem,2vh,1.5rem)] flex flex-col justify-between min-h-0"
        >
          {/* Enlarged Top-Right Telemetry Matrix Boxes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:flex lg:flex-col gap-[clamp(0.75rem,1.4vw,1.25rem)] lg:w-[clamp(17.5rem,22vw,23rem)] lg:absolute lg:top-[clamp(1rem,2.5vh,2rem)] lg:right-[clamp(1rem,3vw,2.5rem)] z-20 mb-[clamp(1rem,2.5vh,1.5rem)] lg:mb-0">
            <div className="hero-card border border-white/20 p-[clamp(1.1rem,1.8vw,1.75rem)] bg-black/80 backdrop-blur-md">
              <div className="flex justify-between items-center mb-[clamp(0.65rem,1.2vh,1rem)]">
                <span className="font-space text-[clamp(0.62rem,0.8vw,0.75rem)] text-text-secondary uppercase tracking-[0.2em]">
                  Live Entropy
                </span>
                <span className="w-2.5 h-2.5 bg-brand-accent rounded-full animate-pulse" />
              </div>
              <div className="font-playfair text-[clamp(2rem,3.2vw,3.25rem)] text-white mb-[clamp(0.65rem,1.2vh,1rem)] italic leading-none">
                0.620
              </div>
              <div className="h-1.5 bg-white/10 w-full relative">
                <div className="h-full bg-brand-accent w-[62%]" />
              </div>
            </div>

            <div className="hero-card border border-white/20 p-[clamp(1.1rem,1.8vw,1.75rem)] bg-black/80 backdrop-blur-md">
              <span className="font-space text-[clamp(0.62rem,0.8vw,0.75rem)] text-text-secondary uppercase tracking-[0.2em] mb-[clamp(0.5rem,1vh,0.85rem)] block">
                Prototype Space
              </span>
              <div className="font-inter font-black text-[clamp(2rem,3.2vw,3.25rem)] text-white tracking-tighter leading-none">
                64-D
              </div>
              <div className="mt-[clamp(0.65rem,1.2vh,1rem)] font-space text-[clamp(0.62rem,0.78vw,0.72rem)] text-brand-accent tracking-[0.18em] uppercase">
                Mahalanobis RBF Manifold
              </div>
            </div>
          </div>

          {/* Full-Scale Hero Typography Filling Entire Hero Section */}
          <div className="relative z-10 w-full my-auto flex flex-col justify-center pointer-events-none">
            <div className="overflow-hidden">
              <h1 className="hero-word text-[clamp(3rem,min(11.6vw,17.5vh),11.5rem)] leading-[0.82] tracking-tighter font-inter font-black uppercase text-white">
                Adaptive
              </h1>
            </div>

            <div className="overflow-hidden mt-[clamp(0.25rem,0.8vh,0.75rem)]">
              <h1 className="hero-word text-[clamp(3rem,min(11.6vw,17.5vh),11.5rem)] leading-[0.86] tracking-tighter font-playfair italic font-light text-brand-accent">
                Intelligence
              </h1>
            </div>

            <div className="overflow-hidden mt-[clamp(0.25rem,0.8vh,0.75rem)] flex flex-col lg:flex-row justify-between items-start lg:items-end gap-[clamp(1.25rem,2.5vw,2.5rem)]">
              <h1 className="hero-word text-[clamp(3rem,min(11.6vw,17.5vh),11.5rem)] leading-[0.82] tracking-tighter font-inter font-black uppercase text-white">
                System.
              </h1>
            </div>
          </div>

          {/* Lowered Bottom-Right Info + Initialize Sequence CTA */}
          <div className="hero-cta-block w-full flex flex-col md:flex-row justify-between items-start md:items-end gap-4 border-t border-white/15 pt-[clamp(0.9rem,1.8vh,1.35rem)] relative z-20">
            <span className="font-space text-[clamp(0.6rem,0.75vw,0.7rem)] uppercase tracking-[0.22em] text-text-secondary">
              Scroll for Architecture &darr;
            </span>

            <div className="w-full md:max-w-[min(42vw,24rem)] text-left md:text-right">
              <p className="font-space text-[clamp(0.75rem,1vw,0.9rem)] text-text-secondary leading-relaxed mb-[clamp(0.6rem,1.2vh,0.9rem)]">
                Neutralize novel vectors in real-time with few-shot Bayesian modeling. No rules. Pure inference.
              </p>
              <Link
                href="/dashboard"
                className="inline-block font-space text-[clamp(0.7rem,0.95vw,0.82rem)] font-bold uppercase tracking-[0.22em] border-b border-white text-white hover:text-brand-accent hover:border-brand-accent pb-1 transition-all"
              >
                Initialize Sequence &rarr;
              </Link>
            </div>
          </div>
        </main>
      </section>

      {/* ScrollTrigger Showcase Section (Smooth Lenis Scroll) */}
      <section className="architecture-section relative z-10 max-w-[min(96vw,105rem)] mx-auto px-[clamp(1rem,3vw,2.5rem)] py-[clamp(4rem,10vh,7rem)] pb-[clamp(5rem,12vh,8rem)] border-t border-white/15 bg-black/85 backdrop-blur-sm">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-4 mb-[clamp(2rem,5vh,3.5rem)]">
          <div>
            <span className="font-space text-[clamp(0.62rem,0.8vw,0.72rem)] uppercase tracking-[0.25em] text-brand-accent block mb-2">
              Stateless Mathematical Pipeline
            </span>
            <h2 className="font-inter font-black uppercase text-[clamp(1.75rem,3.5vw,3rem)] tracking-tighter text-white">
              Zero-Day Architecture.
            </h2>
          </div>
          <Link
            href="/models"
            className="font-space text-xs uppercase tracking-[0.2em] border-b border-white/40 hover:border-brand-accent hover:text-brand-accent pb-1 transition-colors"
          >
            Inspect Benchmarks &rarr;
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-[clamp(1rem,2vw,1.75rem)]">
          {PIPELINE_STAGES.map((stage) => (
            <div
              key={stage.step}
              className="pipeline-card border border-white/15 bg-surface/90 p-[clamp(1.25rem,2.2vw,2rem)] flex flex-col justify-between gap-6 hover:border-brand-accent/60 transition-colors"
            >
              <div>
                <div className="font-space text-xs text-brand-accent tracking-[0.25em] mb-4">
                  {`${stage.step} // CORE`}
                </div>
                <h3 className="font-inter font-black text-[clamp(1.15rem,1.6vw,1.45rem)] uppercase tracking-tight text-white mb-3">
                  {stage.title}
                </h3>
                <p className="font-space text-[clamp(0.78rem,0.95vw,0.875rem)] text-text-secondary leading-relaxed">
                  {stage.desc}
                </p>
              </div>
              <Link
                href={stage.href}
                className="font-space text-[11px] font-bold uppercase tracking-[0.2em] text-white hover:text-brand-accent transition-colors"
              >
                {stage.cta} &rarr;
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Ticker Tape Bottom */}
      <div className="fixed bottom-0 left-0 w-full bg-brand-accent text-black font-space text-[clamp(0.55rem,0.7vw,0.65rem)] font-bold uppercase tracking-[0.25em] sm:tracking-[0.3em] overflow-hidden whitespace-nowrap py-1.5 z-50">
        <div className="ticker-track inline-flex">
          <span className="pr-8">
            SYSTEM ONLINE • ACTIVE INFERENCE RUNNING • ZERO-DAY NEUTRALIZATION PROTOCOL ENGAGED • ENTROPY LEVELS STABLE • MAHALANOBIS BAYESIAN ENGINE •
          </span>
          <span className="pr-8">
            SYSTEM ONLINE • ACTIVE INFERENCE RUNNING • ZERO-DAY NEUTRALIZATION PROTOCOL ENGAGED • ENTROPY LEVELS STABLE • MAHALANOBIS BAYESIAN ENGINE •
          </span>
        </div>
      </div>
    </div>
  );
}
