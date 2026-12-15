import React from 'react';
import type { FaspolEligibility } from '../types/education';

interface ResinCodeMarkProps {
  codeNumber: string;
  acronym: string;
  eligibility: FaspolEligibility;
  size?: 'sm' | 'md' | 'lg';
}

export const ResinCodeMark: React.FC<ResinCodeMarkProps> = ({
  codeNumber,
  acronym,
  eligibility,
  size = 'md',
}) => {
  const isFaspol = eligibility === 'faspol';
  const strokeColor = isFaspol ? 'var(--ok-text)' : 'var(--warn-text)';
  const bgClass = isFaspol ? 'ds-status-ok' : 'ds-status-warn';

  const dimensions =
    size === 'lg'
      ? 'w-20 h-20'
      : size === 'sm'
        ? 'w-12 h-12'
        : 'w-16 h-16';

  const svgSize = size === 'lg' ? 48 : size === 'sm' ? 28 : 38;

  return (
    <div
      className={`${dimensions} ${bgClass} flex flex-col items-center justify-center shrink-0 select-none`}
      aria-label={`Kode resin ${codeNumber} ${acronym}`}
    >
      <svg
        width={svgSize}
        height={svgSize}
        viewBox="0 0 48 48"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M21 8L24 3L27 8M24 4L33.5 20.5"
          stroke={strokeColor}
          strokeWidth="2.8"
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
        <path
          d="M36 25L39 30.5L32.5 31M38.5 30L19 30"
          stroke={strokeColor}
          strokeWidth="2.8"
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
        <path
          d="M14 29.5L9 30L12.5 24.5M9.5 29.5L19 13"
          stroke={strokeColor}
          strokeWidth="2.8"
          strokeLinecap="square"
          strokeLinejoin="miter"
        />
        <text
          x="24"
          y="25.5"
          textAnchor="middle"
          fill={strokeColor}
          fontSize={codeNumber.length > 1 ? '9.5' : '12.5'}
          fontWeight="700"
          fontFamily="var(--font-mono)"
        >
          {codeNumber}
        </text>
      </svg>
      {size !== 'sm' && (
        <span className="font-mono text-[10px] font-bold tracking-tight leading-none mt-0.5 truncate max-w-[90%] uppercase">
          {acronym.split(' ')[0]}
        </span>
      )}
    </div>
  );
};
