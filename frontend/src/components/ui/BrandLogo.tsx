import React from "react";

interface BrandLogoProps {
  showWordmark?: boolean;
  size?: "sm" | "md" | "lg";
  className?: string;
}

export function BrandLogo({
  showWordmark = true,
  size = "md",
  className = "",
}: BrandLogoProps) {
  const iconDims =
    size === "sm"
      ? "w-6 h-6"
      : size === "lg"
      ? "w-11 h-11 sm:w-14 sm:h-14"
      : "w-7 h-7 sm:w-8 sm:h-8";

  const textSize =
    size === "sm"
      ? "text-lg"
      : size === "lg"
      ? "text-2xl sm:text-3xl"
      : "text-xl sm:text-2xl";

  return (
    <span className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 64 64"
        aria-hidden="true"
        className={`${iconDims} shrink-0`}
        fill="none"
      >
        {/* Transparent shield so navbar/hero background blends right through */}
        <polygon
          points="32,5 56,22 32,59 8,22"
          fill="rgba(59, 0, 4, 0.22)"
          stroke="#FFFFFF"
          strokeOpacity="0.92"
          strokeWidth="2.6"
          strokeLinejoin="miter"
        />
        <polygon
          points="37,9 43,13 27,52 23,47"
          fill="#B7410E"
          fillOpacity="0.95"
        />
        <path
          d="M18 33V22L25 29L32 22V33"
          stroke="#FFFFFF"
          strokeWidth="2.8"
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
        <path
          d="M36 22L45 33M45 22L36 33"
          stroke="#FFFFFF"
          strokeWidth="2.8"
          strokeLinecap="square"
        />
        <circle cx="32" cy="12" r="2.6" fill="#D4FF00" />
      </svg>

      {showWordmark && (
        <span
          className={`font-space font-bold tracking-tighter uppercase text-white leading-none ${textSize}`}
        >
          MX<span className="text-brand-accent">.</span>
        </span>
      )}
    </span>
  );
}
