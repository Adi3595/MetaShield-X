"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X } from "lucide-react";
import { BrandLogo } from "@/components/ui/BrandLogo";

const APP_NAV_LINKS = [
  { href: "/dashboard", label: "Ledger" },
  { href: "/injector", label: "Injector" },
  { href: "/lab", label: "Lab" },
  { href: "/models", label: "Models" },
  { href: "/risk", label: "Risk" },
  { href: "/explainability", label: "Explainability" },
];

const HERO_NAV_LINKS = [
  { href: "/dashboard", label: "Command Center" },
  { href: "/injector", label: "Injector" },
  { href: "/lab", label: "Adaptation" },
  { href: "/models", label: "Models" },
  { href: "/risk", label: "Risk" },
  { href: "/explainability", label: "Explainability" },
];

export function TopNav({ variant = "app" }: { variant?: "app" | "hero" }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const links = variant === "hero" ? HERO_NAV_LINKS : APP_NAV_LINKS;
  const navLabel = variant === "hero" ? "Hero navigation" : "Primary navigation";

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <header
      className={
        variant === "hero"
          ? "sticky top-0 z-40 w-full bg-background/60 backdrop-blur-md border-b border-white/10 shrink-0"
          : "sticky top-0 z-40 w-full bg-black/90 backdrop-blur-md border-b border-white/15 shrink-0"
      }
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2 focus:bg-brand-accent focus:text-black focus:font-space focus:text-xs focus:font-bold focus:uppercase"
      >
        Skip to main content
      </a>
      <nav
        aria-label={navLabel}
        className="max-w-[min(96vw,105rem)] mx-auto px-[clamp(1rem,2.5vw,2.5rem)] h-[clamp(3.25rem,6.5vh,4.25rem)] flex items-center justify-between gap-4"
      >
        <Link
          href="/"
          aria-label="MetaShield-X Home"
          className="hover:opacity-90 transition-opacity shrink-0"
        >
          <BrandLogo size="md" />
        </Link>

        {/* Tablet & Desktop Horizontal Links */}
        <div className="hidden md:flex items-center gap-[clamp(0.9rem,2vw,2.25rem)] font-space text-[clamp(0.62rem,0.8vw,0.74rem)] uppercase tracking-[0.16em] lg:tracking-[0.2em]">
          {links.map((item) => {
            const active =
              pathname === item.href ||
              (item.href !== "/" && pathname?.startsWith(item.href + "/"));
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={`py-1 transition-colors border-b whitespace-nowrap ${
                  active
                    ? "text-brand-accent border-brand-accent font-bold"
                    : "text-text-secondary border-transparent hover:text-white"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>

        {/* Mobile Hamburger */}
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-label={open ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={open}
          aria-controls="mobile-nav-drawer"
          className="md:hidden p-2 border border-white/20 text-white hover:border-brand-accent hover:text-brand-accent transition-colors shrink-0"
        >
          {open ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
        </button>
      </nav>

      {/* Mobile Drawer */}
      {open && (
        <div
          id="mobile-nav-drawer"
          className="md:hidden border-t border-white/15 bg-black/95 backdrop-blur-md px-4 sm:px-6 py-4 grid grid-cols-2 sm:grid-cols-3 gap-2.5 font-space text-[11px] uppercase tracking-[0.18em]"
        >
          {links.map((item) => {
            const active =
              pathname === item.href ||
              (item.href !== "/" && pathname?.startsWith(item.href + "/"));
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                onClick={() => setOpen(false)}
                className={`px-3 py-2.5 border transition-colors text-center truncate ${
                  active
                    ? "border-brand-accent text-brand-accent bg-brand-accent/10 font-bold"
                    : "border-white/15 text-text-secondary hover:text-white hover:border-white/40"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      )}
    </header>
  );
}

export function PageShell({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`min-h-screen bg-black text-white selection:bg-brand-accent selection:text-black flex flex-col ${className}`}
    >
      <TopNav variant="app" />
      <main
        id="main-content"
        tabIndex={-1}
        className="flex-1 w-full max-w-[min(96vw,100rem)] mx-auto px-[clamp(1rem,2.5vw,2rem)] py-[clamp(1.25rem,3vh,2.5rem)] min-w-0 outline-none"
      >
        {children}
      </main>
    </div>
  );
}
