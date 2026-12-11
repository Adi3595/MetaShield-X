import React from 'react';

interface MetricBoxProps {
  label: string;
  value: string | number;
  trend?: string;
  isAlert?: boolean;
}

export function MetricBox({ label, value, trend, isAlert }: MetricBoxProps) {
  return (
    <div className={`p-4 sm:p-5 lg:p-6 border-b border-r border-white/20 flex flex-col justify-between min-w-0 hover:bg-white/[0.02] transition-colors ${isAlert ? 'bg-brand-alert/10' : ''}`}>
      <span className="font-space text-text-secondary text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.18em] sm:tracking-[0.2em] truncate">
        {label}
      </span>
      <div className="flex items-end justify-between gap-2 mt-4 sm:mt-6 lg:mt-8 min-w-0">
        <span className={`font-inter font-black tracking-tighter text-2xl sm:text-3xl truncate ${isAlert ? 'text-brand-alert' : 'text-white'}`}>
          {value}
        </span>
        {trend && (
          <span className={`font-space text-[9px] sm:text-[10px] tracking-wider shrink-0 ${trend.startsWith('+') ? 'text-brand-accent' : 'text-white'}`}>
            {trend}
          </span>
        )}
      </div>
    </div>
  );
}
