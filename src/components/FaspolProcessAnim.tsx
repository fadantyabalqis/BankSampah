import {
  BookMarked,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { FASPOL_STAGES, GLOSSARY_TERMS } from '../data/educationData';

interface FaspolProcessAnimProps {
  onOpenGlossaryTerm: (termId: string) => void;
}

export const FaspolProcessAnim: React.FC<FaspolProcessAnimProps> = ({
  onOpenGlossaryTerm,
}) => {
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    if (!isPlaying) return undefined;
    const timer = window.setInterval(() => {
      setActiveStepIndex((prev) => (prev + 1) % FASPOL_STAGES.length);
    }, 3400);
    return () => window.clearInterval(timer);
  }, [isPlaying]);

  const stage = FASPOL_STAGES[activeStepIndex];

  return (
    <div className="cprep-card p-6 md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b-[3px] border-[var(--border)]">
        <div className="max-w-2xl">
          <h3 className="font-display text-2xl sm:text-3xl uppercase text-[var(--text-primary)]">
            02. Alur Mesin Fast Pyrolysis (FASPOL)
          </h3>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1.5">
            Klik tahapan atau jalankan simulasi otomatis untuk melihat transformasi
            plastik PP, HDPE, dan PE menjadi Petasol CN 54.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsPlaying((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-4 py-2 cprep-btn-primary text-xs cursor-pointer whitespace-nowrap shrink-0"
          >
            {isPlaying ? (
              <>
                <Pause className="w-3.5 h-3.5" />
                <span>Jeda</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" />
                <span>Jalankan Alur</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setActiveStepIndex((prev) => (prev > 0 ? prev - 1 : 0));
            }}
            aria-label="Tahap sebelumnya"
            className="p-2 cprep-btn-secondary cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setActiveStepIndex((prev) =>
                prev < FASPOL_STAGES.length - 1 ? prev + 1 : 0,
              );
            }}
            aria-label="Tahap berikutnya"
            className="p-2 cprep-btn-secondary cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              setActiveStepIndex(0);
            }}
            aria-label="Reset tahapan"
            className="p-2 cprep-btn-secondary cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Stage selector tabs */}
      <div className="mt-5 grid grid-cols-2 lg:grid-cols-4 gap-2.5">
        {FASPOL_STAGES.map((item, idx) => {
          const isActive = idx === activeStepIndex;
          return (
            <button
              key={item.step}
              type="button"
              onClick={() => {
                setIsPlaying(false);
                setActiveStepIndex(idx);
              }}
              className={`p-3 border-[3px] border-[var(--border)] text-left transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[var(--surface-inverted)] text-[var(--on-inverted)]'
                  : 'bg-[var(--surface)] text-[var(--text-primary)] hover:bg-[var(--surface-strong)]'
              }`}
            >
              <span className="block text-xs font-ui font-semibold uppercase tracking-wider">
                Tahap 0{item.step}
              </span>
              <span className="block font-display text-sm uppercase mt-0.5 truncate">
                {item.shortLabel}
              </span>
            </button>
          );
        })}
      </div>

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left/Top: Interactive Schematic Stage */}
        <div className="lg:col-span-7 cprep-surface-strong p-5 flex flex-col justify-between">
          <svg
            viewBox="0 0 640 220"
            className="w-full h-auto"
            role="img"
            aria-label="Diagram alur mesin Fast Pyrolysis FASPOL Bank Sampah Banjarnegara"
          >
            <defs>
              <marker
                id="bsb-arrow"
                markerWidth="8"
                markerHeight="8"
                refX="7"
                refY="4"
                orient="auto"
              >
                <path d="M0,1 L8,4 L0,7 Z" fill="var(--accent)" />
              </marker>
            </defs>

            {/* Connecting Flow Pipes */}
            <line
              x1="130"
              y1="110"
              x2="180"
              y2="110"
              stroke={activeStepIndex >= 1 ? 'var(--accent)' : 'var(--border)'}
              strokeWidth="4"
              markerEnd="url(#bsb-arrow)"
            />
            <line
              x1="310"
              y1="110"
              x2="360"
              y2="110"
              stroke={activeStepIndex >= 2 ? 'var(--accent)' : 'var(--border)'}
              strokeWidth="4"
              markerEnd="url(#bsb-arrow)"
            />
            <line
              x1="490"
              y1="110"
              x2="525"
              y2="110"
              stroke={activeStepIndex >= 3 ? 'var(--accent)' : 'var(--border)'}
              strokeWidth="4"
              markerEnd="url(#bsb-arrow)"
            />

            {/* Stage 1: Hopper & Pencacah */}
            <g
              onClick={() => {
                setIsPlaying(false);
                setActiveStepIndex(0);
              }}
              className="cursor-pointer"
            >
              <rect
                x="20"
                y="58"
                width="110"
                height="104"
                rx="0"
                fill={activeStepIndex === 0 ? 'var(--surface)' : 'var(--bg)'}
                stroke={activeStepIndex === 0 ? 'var(--accent)' : 'var(--border)'}
                strokeWidth="2"
              />
              <text
                x="75"
                y="96"
                textAnchor="middle"
                fill="var(--text-primary)"
                fontSize="11"
                fontWeight="700"
                fontFamily="var(--font-sans)"
              >
                01. Hopper
              </text>
              <text
                x="75"
                y="114"
                textAnchor="middle"
                fill="var(--text-muted)"
                fontSize="10"
                fontFamily="var(--font-sans)"
              >
                PP / HDPE / PE
              </text>
              <text
                x="75"
                y="138"
                textAnchor="middle"
                fill="var(--accent-text)"
                fontSize="10"
                fontWeight="700"
                fontFamily="var(--font-sans)"
              >
                Kering &lt;5% Air
              </text>
            </g>

            {/* Stage 2: Tabung Pirolisis */}
            <g
              onClick={() => {
                setIsPlaying(false);
                setActiveStepIndex(1);
              }}
              className="cursor-pointer"
            >
              <rect
                x="185"
                y="46"
                width="120"
                height="128"
                rx="0"
                fill={activeStepIndex === 1 ? 'var(--surface)' : 'var(--bg)'}
                stroke={activeStepIndex === 1 ? 'var(--accent)' : 'var(--border)'}
                strokeWidth="2"
              />
              <text
                x="245"
                y="92"
                textAnchor="middle"
                fill="var(--text-primary)"
                fontSize="11"
                fontWeight="700"
                fontFamily="var(--font-sans)"
              >
                02. Reaktor
              </text>
              <text
                x="245"
                y="110"
                textAnchor="middle"
                fill="var(--text-muted)"
                fontSize="10"
                fontFamily="var(--font-sans)"
              >
                Kedap Oksigen
              </text>
              <text
                x="245"
                y="134"
                textAnchor="middle"
                fill="var(--warn-text)"
                fontSize="11"
                fontWeight="700"
                fontFamily="var(--font-mono)"
              >
                420–480°C
              </text>
            </g>

            {/* Stage 3: Kondensor & Destilasi */}
            <g
              onClick={() => {
                setIsPlaying(false);
                setActiveStepIndex(2);
              }}
              className="cursor-pointer"
            >
              <rect
                x="365"
                y="54"
                width="120"
                height="112"
                rx="0"
                fill={activeStepIndex === 2 ? 'var(--surface)' : 'var(--bg)'}
                stroke={activeStepIndex === 2 ? 'var(--accent)' : 'var(--border)'}
                strokeWidth="2"
              />
              <text
                x="425"
                y="94"
                textAnchor="middle"
                fill="var(--text-primary)"
                fontSize="11"
                fontWeight="700"
                fontFamily="var(--font-sans)"
              >
                03. Kondensor
              </text>
              <text
                x="425"
                y="112"
                textAnchor="middle"
                fill="var(--text-muted)"
                fontSize="10"
                fontFamily="var(--font-sans)"
              >
                Pendingin Air
              </text>
              <text
                x="425"
                y="136"
                textAnchor="middle"
                fill="var(--accent-text)"
                fontSize="10"
                fontWeight="700"
                fontFamily="var(--font-sans)"
              >
                Fraksi Solar
              </text>
            </g>

            {/* Stage 4: Tangki Petasol */}
            <g
              onClick={() => {
                setIsPlaying(false);
                setActiveStepIndex(3);
              }}
              className="cursor-pointer"
            >
              <rect
                x="530"
                y="62"
                width="92"
                height="96"
                rx="0"
                fill={activeStepIndex === 3 ? 'var(--surface)' : 'var(--bg)'}
                stroke={activeStepIndex === 3 ? 'var(--ok-text)' : 'var(--border)'}
                strokeWidth="2"
              />
              <text
                x="576"
                y="98"
                textAnchor="middle"
                fill="var(--text-primary)"
                fontSize="11"
                fontWeight="700"
                fontFamily="var(--font-sans)"
              >
                04. Petasol
              </text>
              <text
                x="576"
                y="116"
                textAnchor="middle"
                fill="var(--text-muted)"
                fontSize="10"
                fontFamily="var(--font-mono)"
              >
                CN 54
              </text>
              <text
                x="576"
                y="136"
                textAnchor="middle"
                fill="var(--ok-text)"
                fontSize="10"
                fontWeight="700"
                fontFamily="var(--font-sans)"
              >
                Siap Salur
              </text>
            </g>
          </svg>

          <div className="mt-3 pt-3 border-t border-[var(--border)] grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <span className="font-ui text-[11px] text-[var(--text-muted)] block">
                Durasi Tahap
              </span>
              <span className="font-ui text-[var(--text-primary)] font-semibold tabular-nums">
                {stage.duration}
              </span>
            </div>
            <div>
              <span className="font-ui text-[11px] text-[var(--text-muted)] block">
                Target Suhu
              </span>
              <span className="font-mono text-[var(--accent-text)] font-semibold tabular-nums">
                {stage.temperature}
              </span>
            </div>
            <div>
              <span className="font-ui text-[11px] text-[var(--text-muted)] block">
                Keluaran
              </span>
              <span className="font-ui text-[var(--ok-text)] font-semibold">
                {stage.yieldNote}
              </span>
            </div>
          </div>
        </div>

        {/* Right/Bottom: Technical Annotation Deck + Interactive Glossary Links */}
        <div className="lg:col-span-5 cprep-surface-strong p-5 flex flex-col justify-between space-y-4">
          <div>
            <p className="text-xs font-ui text-[var(--accent-text)] font-semibold">
              Tahap 0{stage.step} dari 04
            </p>
            <h4 className="font-display text-lg sm:text-xl font-bold text-[var(--text-primary)] mt-1">
              {stage.title}
            </h4>
            <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-2 leading-relaxed">
              {stage.description}
            </p>
            <ul className="mt-4 space-y-2 border-t border-[var(--border)] pt-4">
              {stage.technicalDetails.map((detail) => (
                <li
                  key={detail}
                  className="text-xs text-[var(--text-secondary)] leading-relaxed flex items-start gap-2"
                >
                  <span className="font-ui text-[var(--accent-text)] font-bold mt-0.5">
                    •
                  </span>
                  <span>{detail}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="pt-3 border-t border-[var(--border)] space-y-2.5">
            <span className="font-ui text-xs font-semibold text-[var(--text-primary)] block">
              Istilah Penting di Tahap Ini (Klik untuk Baca Arti):
            </span>
            <div className="flex flex-wrap gap-2">
              {stage.relatedGlossaryIds.map((gid) => {
                const termObj = GLOSSARY_TERMS.find((t) => t.id === gid);
                if (!termObj) return null;
                return (
                  <button
                    key={gid}
                    type="button"
                    onClick={() => onOpenGlossaryTerm(gid)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 cprep-btn-secondary text-xs cursor-pointer"
                  >
                    <BookMarked className="w-3.5 h-3.5" />
                    <span>{termObj.term}</span>
                  </button>
                );
              })}
            </div>
            <p className="text-xs text-[var(--text-muted)] pt-1">
              Catatan efisiensi: 100 kg plastik terpilah menghasilkan sekitar 75–85 liter
              Petasol dan 8–10 kg karbon residu.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
