import React from 'react';

interface CardProps {
  title?: string;
  children: React.ReactNode;
  className?: string;
}

export function Card({ title, children, className = '' }: CardProps) {
  return (
    <div className={`editorial-panel min-w-0 ${className}`}>
      {title && (
        <div className="px-4 py-3.5 sm:px-6 sm:py-4 lg:px-8 lg:py-5 border-b border-border bg-white/[0.02]">
          <h3 className="tech-heading text-base sm:text-lg truncate">
            {title}
          </h3>
        </div>
      )}
      <div className={title ? 'p-4 sm:p-6 lg:p-8 min-w-0' : 'p-0 min-w-0'}>{children}</div>
    </div>
  );
}
