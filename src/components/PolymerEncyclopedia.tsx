import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Flame,
  Gamepad2,
  HelpCircle,
  Lightbulb,
  Search,
  ShieldAlert,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { POLYMER_GUIDES } from '../data/educationData';
import type { PolymerGuide } from '../types/education';
import { ResinCodeMark } from './ResinCodeMark';

type FilterMode = 'semua' | 'faspol' | 'non_faspol';

interface PolymerEncyclopediaProps {
  selectedId: string | null;
  onSelectId: (id: string | null) => void;
  readIds: string[];
  onMarkRead: (id: string) => void;
  onPlayGameForGuide: (guideId?: string) => void;
  returnContextLabel?: string | null;
  onReturnToContext?: () => void;
}

export const PolymerEncyclopedia: React.FC<PolymerEncyclopediaProps> = ({
  selectedId,
  onSelectId,
  readIds,
  onMarkRead,
  onPlayGameForGuide,
  returnContextLabel,
  onReturnToContext,
}) => {
  const [filter, setFilter] = useState<FilterMode>('semua');
  const [query, setQuery] = useState('');

  const selectedGuide: PolymerGuide | null = useMemo(
    () => POLYMER_GUIDES.find((g) => g.id === selectedId) ?? null,
    [selectedId],
  );

  const filteredGuides = useMemo(() => {
    const q = query.trim().toLowerCase();
    return POLYMER_GUIDES.filter((g) => {
      if (filter !== 'semua' && g.eligibility !== filter) return false;
      if (!q) return true;
      return (
        g.acronym.toLowerCase().includes(q) ||
        g.fullName.toLowerCase().includes(q) ||
        g.popularName.toLowerCase().includes(q) ||
        g.codeNumber.toLowerCase().includes(q) ||
        g.householdExamples.some((ex) => ex.toLowerCase().includes(q)) ||
        g.summary.toLowerCase().includes(q)
      );
    });
  }, [filter, query]);

  const handleOpenDetail = (guide: PolymerGuide) => {
    onSelectId(guide.id);
    onMarkRead(guide.id);
  };

  if (selectedGuide) {
    const currentIndex = POLYMER_GUIDES.findIndex((g) => g.id === selectedGuide.id);
    const prevGuide = currentIndex > 0 ? POLYMER_GUIDES[currentIndex - 1] : null;
    const nextGuide =
      currentIndex >= 0 && currentIndex < POLYMER_GUIDES.length - 1
        ? POLYMER_GUIDES[currentIndex + 1]
        : null;
    const isFaspol = selectedGuide.eligibility === 'faspol';
    const isRead = readIds.includes(selectedGuide.id);

    return (
      <div className="space-y-6">
        {/* Top Breadcrumb / Back Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onSelectId(null)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 cprep-btn-secondary text-xs cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Semua Kode Plastik</span>
            </button>
            {returnContextLabel && onReturnToContext && (
              <button
                type="button"
                onClick={onReturnToContext}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 cprep-btn-primary text-xs cursor-pointer"
              >
                <Gamepad2 className="w-3.5 h-3.5" />
                <span>{returnContextLabel}</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 text-xs text-[var(--text-muted)] font-ui">
            {isRead ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 ds-status-ok font-ui font-semibold text-[11px] uppercase">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Sudah Dibaca</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => onMarkRead(selectedGuide.id)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 cprep-btn-secondary text-xs cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Tandai Sudah Dibaca</span>
              </button>
            )}
          </div>
        </div>

        {/* Main Detail Reader Article */}
        <article className="cprep-card-elevated p-6 md:p-8 space-y-8">
          {/* Header Block */}
          <div className="flex flex-col md:flex-row md:items-start gap-6 pb-6 border-b-[3px] border-[var(--border)]">
            <ResinCodeMark
              codeNumber={selectedGuide.codeNumber}
              acronym={selectedGuide.acronym}
              eligibility={selectedGuide.eligibility}
              size="lg"
            />
            <div className="flex-1 min-w-0 space-y-2">
              <div className="flex flex-wrap items-center gap-2 font-ui text-xs uppercase font-semibold">
                <span>
                  Kode Segitiga{' '}
                  <span className="font-mono tabular-nums">{selectedGuide.codeNumber}</span>
                </span>
                <span aria-hidden="true">/</span>
                <span
                  className={`px-2 py-0.5 text-[11px] ${
                    isFaspol ? 'ds-status-ok' : 'ds-status-warn'
                  }`}
                >
                  {selectedGuide.eligibilityLabel}
                </span>
              </div>
              <h2 className="font-display text-2xl sm:text-4xl uppercase text-[var(--text-primary)] leading-[1.05] text-balance">
                {selectedGuide.acronym} — {selectedGuide.fullName}
              </h2>
              <p className="text-sm sm:text-base font-bold text-[var(--text-primary)]">
                Sebutan sehari-hari: {selectedGuide.popularName}
              </p>
              <p className="text-sm text-[var(--text-muted)] leading-relaxed pt-1 max-w-3xl">
                {selectedGuide.summary}
              </p>
            </div>
          </div>

          {/* Quick Spec Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="cprep-surface-strong p-4">
              <span className="font-ui text-xs text-[var(--text-muted)] block">
                Unsur Kimia Utama
              </span>
              <span className="font-ui text-xs sm:text-sm font-semibold text-[var(--text-primary)] mt-1 block">
                {selectedGuide.chemicalElements}
              </span>
            </div>
            <div className="cprep-surface-strong p-4">
              <span className="font-ui text-xs text-[var(--text-muted)] block">
                Perlakuan Suhu FASPOL
              </span>
              <span className="font-mono text-xs sm:text-sm font-semibold text-[var(--accent-text)] mt-1 block tabular-nums">
                {selectedGuide.pyrolysisTemp}
              </span>
            </div>
            <div className="cprep-surface-strong p-4">
              <span className="font-ui text-xs text-[var(--text-muted)] block">
                Hasil / Jalur Olah
              </span>
              <span
                className={`font-ui text-xs sm:text-sm font-semibold mt-1 block ${
                  isFaspol ? 'text-[var(--ok-text)]' : 'text-[var(--warn-text)]'
                }`}
              >
                {selectedGuide.expectedYield}
              </span>
            </div>
          </div>

          {/* Plain-Language Explanation & Analogy */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7 space-y-3">
              <div className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
                <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
                  Apa Itu {selectedGuide.acronym}? (Penjelasan Sederhana)
                </h3>
              </div>
              <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
                {selectedGuide.plainExplanation}
              </p>
            </div>

            <div className="lg:col-span-5 cprep-surface-strong p-5 space-y-2">
              <div className="flex items-center gap-2">
                <Lightbulb className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
                <h4 className="font-display text-sm font-bold text-[var(--text-primary)]">
                  Analogi Biar Mudah Dibayangkan
                </h4>
              </div>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                {selectedGuide.everydayAnalogy}
              </p>
            </div>
          </div>

          {/* Recognition & Chemistry Two-Column Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2 border-t border-[var(--border)]">
            {/* Left: How to recognize at home + Checklist */}
            <div className="space-y-6">
              <div>
                <h3 className="font-display text-lg font-bold text-[var(--text-primary)] mb-3">
                  Cara Mengenali di Rumah
                </h3>
                <ul className="space-y-2">
                  {selectedGuide.physicalTraits.map((trait) => (
                    <li
                      key={trait}
                      className="text-sm text-[var(--text-secondary)] leading-relaxed flex items-start gap-2.5"
                    >
                      <span className="font-ui text-[var(--accent-text)] font-bold mt-0.5">
                        •
                      </span>
                      <span>{trait}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <h4 className="font-display text-base font-bold text-[var(--text-primary)] mb-2.5">
                  Contoh Benda Sehari-hari
                </h4>
                <ul className="space-y-1.5">
                  {selectedGuide.householdExamples.map((ex) => (
                    <li
                      key={ex}
                      className="text-sm text-[var(--text-secondary)] flex items-start gap-2.5"
                    >
                      <ChevronRight className="w-4 h-4 text-[var(--accent-text)] shrink-0 mt-0.5" />
                      <span>{ex}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="cprep-surface-strong p-5 space-y-2.5">
                <h4 className="font-display text-sm font-bold text-[var(--text-primary)]">
                  Langkah Persiapan Sebelum Disetor ke Bank Sampah
                </h4>
                <ol className="space-y-2">
                  {selectedGuide.sortingChecklist.map((step, i) => (
                    <li
                      key={step}
                      className="text-xs sm:text-sm text-[var(--text-secondary)] flex items-start gap-2.5"
                    >
                      <span className="font-mono text-xs font-bold text-[var(--accent-text)] shrink-0 mt-0.5 tabular-nums">
                        0{i + 1}.
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>
            </div>

            {/* Right: FASPOL Impact + Alternative + Myth vs Fact */}
            <div className="space-y-6">
              <div
                className={`p-5 space-y-2.5 ${
                  isFaspol ? 'ds-status-ok' : 'ds-status-warn'
                }`}
              >
                <div className="flex items-center gap-2">
                  {isFaspol ? (
                    <Flame className="w-4 h-4 shrink-0" />
                  ) : (
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                  )}
                  <h3 className="font-display text-base sm:text-lg font-bold">
                    {selectedGuide.faspolImpactTitle}
                  </h3>
                </div>
                <p className="text-xs sm:text-sm leading-relaxed text-[var(--text-primary)]">
                  {selectedGuide.faspolImpactDetail}
                </p>
              </div>

              <div className="cprep-surface-strong p-5 space-y-2">
                <h4 className="font-display text-sm font-bold text-[var(--text-primary)]">
                  Jalur Pengolahan &amp; Nilai Tambah
                </h4>
                <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
                  {selectedGuide.alternativeHandling}
                </p>
              </div>

              <div className="cprep-surface-strong p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <HelpCircle className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
                  <h4 className="font-display text-sm font-bold text-[var(--text-primary)]">
                    Mitos vs Fakta di Masyarakat
                  </h4>
                </div>
                <div className="space-y-2 text-xs sm:text-sm">
                  <p className="text-[var(--text-muted)]">
                    <strong className="text-[var(--err-text)]">Anggapan Keliru: </strong>
                    &ldquo;{selectedGuide.commonMyth.myth}&rdquo;
                  </p>
                  <p className="text-[var(--text-primary)]">
                    <strong className="text-[var(--ok-text)]">Fakta BSB Kasilib: </strong>
                    {selectedGuide.commonMyth.fact}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Material Navigation & Game CTA */}
          <div className="pt-6 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2.5">
              {prevGuide && (
                <button
                  type="button"
                  onClick={() => handleOpenDetail(prevGuide)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 cprep-btn-glass text-xs cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>
                    Sebelumnya: {prevGuide.acronym} ({prevGuide.codeNumber})
                  </span>
                </button>
              )}
              {nextGuide && (
                <button
                  type="button"
                  onClick={() => handleOpenDetail(nextGuide)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 cprep-btn-glass text-xs cursor-pointer"
                >
                  <span>
                    Berikutnya: {nextGuide.acronym} ({nextGuide.codeNumber})
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => onPlayGameForGuide(selectedGuide.id)}
              className="inline-flex items-center gap-2 px-4 py-2.5 cprep-btn-primary text-xs sm:text-sm cursor-pointer whitespace-nowrap shrink-0"
            >
              <Gamepad2 className="w-4 h-4" />
              <span>Uji Pemahaman di Mini-Game</span>
            </button>
          </div>
        </article>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Controls */}
      <div className="cprep-card p-6 md:p-8 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <p className="font-ui text-xs uppercase font-semibold tracking-[0.04em] text-[var(--accent-text)] mb-1">
              Halaman Informasi Bahan &amp; Kode Resin ·{' '}
              <span className="font-mono tabular-nums">
                {readIds.length}/{POLYMER_GUIDES.length}
              </span>{' '}
              Dibaca
            </p>
            <h2 className="font-display text-2xl sm:text-3xl uppercase text-[var(--text-primary)] text-balance">
              Mengenal Kode Plastik PP, HDPE, LDPE, PET, PVC &amp; Lainnya
            </h2>
            <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1.5 leading-relaxed">
              Pilih kartu jenis sampah di bawah ini untuk membuka halaman bacaan lengkap
              mengenai arti singkatan, ciri fisik di rumah, serta alasan mengapa bahan
              tersebut cocok atau berbahaya bagi reaktor FASPOL.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setFilter('semua')}
              className={`px-3 py-1.5 rounded-md font-ui text-xs uppercase tracking-[0.04em] border transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                filter === 'semua'
                  ? 'bg-[var(--surface-inverted)] text-[var(--on-inverted)] border-[var(--surface-inverted)] font-bold'
                  : 'bg-[var(--surface)] text-[var(--text-primary)] border-[var(--border)] hover:bg-[var(--surface-strong)] font-semibold'
              }`}
            >
              Semua ({POLYMER_GUIDES.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('faspol')}
              className={`px-3 py-1.5 rounded-md font-ui text-xs uppercase tracking-[0.04em] border transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                filter === 'faspol'
                  ? 'bg-[var(--surface-inverted)] text-[var(--on-inverted)] border-[var(--surface-inverted)] font-bold'
                  : 'bg-[var(--surface)] text-[var(--text-primary)] border-[var(--border)] hover:bg-[var(--surface-strong)] font-semibold'
              }`}
            >
              Layak FASPOL (3)
            </button>
            <button
              type="button"
              onClick={() => setFilter('non_faspol')}
              className={`px-3 py-1.5 rounded-md font-ui text-xs uppercase tracking-[0.04em] border transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                filter === 'non_faspol'
                  ? 'bg-[var(--surface-inverted)] text-[var(--on-inverted)] border-[var(--surface-inverted)] font-bold'
                  : 'bg-[var(--surface)] text-[var(--text-primary)] border-[var(--border)] hover:bg-[var(--surface-strong)] font-semibold'
              }`}
            >
              Dipisah (5)
            </button>
          </div>
        </div>

        {/* Search Field */}
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari kode atau benda (mis. PP, HDPE, kresek, botol)..."
            className="w-full pl-10 pr-4 py-2.5 ds-input"
            aria-label="Cari materi plastik atau benda rumah tangga"
          />
        </div>
      </div>

      {/* Directory Grid */}
      {filteredGuides.length === 0 ? (
        <div className="cprep-card p-8 text-center space-y-2">
          <p className="font-display text-base font-bold text-[var(--text-primary)]">
            Materi tidak ditemukan untuk kata kunci &ldquo;{query}&rdquo;
          </p>
          <p className="text-xs sm:text-sm text-[var(--text-muted)]">
            Coba cari dengan kata kunci seperti PP, HDPE, PET, PVC, kresek, atau botol.
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setFilter('semua');
            }}
            className="mt-2 px-4 py-2 cprep-btn-glass text-xs cursor-pointer"
          >
            Tampilkan Semua Materi
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredGuides.map((guide) => {
            const isFaspol = guide.eligibility === 'faspol';
            const isRead = readIds.includes(guide.id);
            return (
              <button
                key={guide.id}
                type="button"
                onClick={() => handleOpenDetail(guide)}
                className="cprep-card p-5 sm:p-6 text-left hover:border-[var(--accent)] transition-colors cursor-pointer flex flex-col justify-between gap-4 group"
              >
                <div className="flex items-start gap-4">
                  <ResinCodeMark
                    codeNumber={guide.codeNumber}
                    acronym={guide.acronym}
                    eligibility={guide.eligibility}
                    size="md"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs font-ui">
                      <span
                        className={`font-semibold ${
                          isFaspol ? 'text-[var(--ok-text)]' : 'text-[var(--warn-text)]'
                        }`}
                      >
                        {isFaspol ? 'Layak FASPOL' : 'Dipisah · Non-FASPOL'}
                      </span>
                      <span aria-hidden="true" className="text-[var(--text-muted)]">
                        ·
                      </span>
                      <span className="text-[var(--text-muted)]">
                        Kode{' '}
                        <span className="font-mono tabular-nums font-semibold">
                          {guide.codeNumber}
                        </span>
                      </span>
                      {isRead && (
                        <>
                          <span aria-hidden="true" className="text-[var(--text-muted)]">
                            ·
                          </span>
                          <span className="text-[var(--accent-text)] font-semibold">
                            Sudah Dibaca
                          </span>
                        </>
                      )}
                    </div>

                    <h3 className="font-display text-lg font-bold text-[var(--text-primary)] mt-1 group-hover:text-[var(--accent-text)] transition-colors">
                      {guide.acronym} — {guide.fullName}
                    </h3>
                    <p className="text-xs font-medium text-[var(--text-secondary)] mt-0.5">
                      {guide.popularName}
                    </p>
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
                  {guide.summary}
                </p>

                <div className="pt-3 border-t border-[var(--border)] flex items-center justify-between gap-3 text-xs">
                  <span className="font-ui text-[var(--text-muted)] truncate">
                    {guide.expectedYield}
                  </span>
                  <span className="inline-flex items-center gap-1 font-ui font-semibold text-[var(--accent-text)] shrink-0">
                    <span>Baca Detail Lengkap</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
