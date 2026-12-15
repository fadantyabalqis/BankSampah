import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Flame,
  Layers,
  Recycle,
  RotateCcw,
  XCircle,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import { POLYMER_GUIDES, SORTING_GAME_ITEMS } from '../data/educationData';
import type { SortingItem } from '../types/education';
import { ResinCodeMark } from './ResinCodeMark';

type GameMode = 'semua' | 'faspol' | 'non_faspol';

interface AnswerRecord {
  item: SortingItem;
  chosen: 'faspol' | 'non_faspol';
  isCorrect: boolean;
}

interface PlasticSortGameProps {
  onOpenPolymerDetail: (polymerId: string, fromContextLabel?: string) => void;
  focusPolymerId?: string | null;
}

const GAME_MODE_OPTIONS: { value: GameMode; label: string; desc: string }[] = [
  {
    value: 'semua',
    label: `Semua Fraksi (${SORTING_GAME_ITEMS.length} Soal)`,
    desc: 'Campuran lengkap PP, HDPE, PE, PET, PVC, PS, Multilayer & Organik',
  },
  {
    value: 'faspol',
    label: 'Kenali Bahan FASPOL',
    desc: 'Latih kejelian memilih bahan baku penghasil Petasol (PP, HDPE, PE)',
  },
  {
    value: 'non_faspol',
    label: 'Waspada Kontaminan',
    desc: 'Deteksi PET, PVC, PS, Sachet & Organik agar reaktor tetap awet',
  },
];

const BEST_SCORE_STORAGE_KEY = 'bsb_edukasi_best_score_v1';

export const PlasticSortGame: React.FC<PlasticSortGameProps> = ({
  onOpenPolymerDetail,
  focusPolymerId,
}) => {
  const [gameMode, setGameMode] = useState<GameMode>('semua');
  const [currentIndex, setCurrentIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [bestScoreEver, setBestScoreEver] = useState(0);
  const [showHint, setShowHint] = useState(false);
  const [history, setHistory] = useState<AnswerRecord[]>([]);
  const [lastFeedback, setLastFeedback] = useState<AnswerRecord | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(BEST_SCORE_STORAGE_KEY);
      if (saved) {
        const parsed = Number.parseInt(saved, 10);
        if (!Number.isNaN(parsed)) setBestScoreEver(parsed);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const deckItems = useMemo(() => {
    if (gameMode === 'faspol') {
      return SORTING_GAME_ITEMS.filter(
        (i) =>
          i.targetCategory === 'faspol' || i.id === 'sort-pet' || i.id === 'sort-pvc',
      );
    }
    if (gameMode === 'non_faspol') {
      return SORTING_GAME_ITEMS.filter(
        (i) =>
          i.targetCategory === 'non_faspol' || i.id === 'sort-pp' || i.id === 'sort-pe',
      );
    }
    return SORTING_GAME_ITEMS;
  }, [gameMode]);

  useEffect(() => {
    if (!focusPolymerId) return;
    const idx = SORTING_GAME_ITEMS.findIndex((i) => i.polymerGuideId === focusPolymerId);
    if (idx >= 0) {
      setGameMode('semua');
      setCurrentIndex(idx);
      setScore(0);
      setStreak(0);
      setHistory([]);
      setLastFeedback(null);
      setShowHint(false);
    }
  }, [focusPolymerId]);

  const totalItems = deckItems.length;
  const isFinished = currentIndex >= totalItems;
  const activeItem = !isFinished ? deckItems[currentIndex] : null;
  const activeGuide = activeItem
    ? POLYMER_GUIDES.find((g) => g.id === activeItem.polymerGuideId) ?? null
    : null;

  const handleModeChange = (nextMode: GameMode) => {
    setGameMode(nextMode);
    setCurrentIndex(0);
    setScore(0);
    setStreak(0);
    setHistory([]);
    setLastFeedback(null);
    setShowHint(false);
  };

  const handleSortChoice = (choice: 'faspol' | 'non_faspol') => {
    if (!activeItem || lastFeedback) return;
    const isCorrect = activeItem.targetCategory === choice;
    let nextScore = score;
    if (isCorrect) {
      const nextStreak = streak + 1;
      nextScore = score + 10;
      setScore(nextScore);
      setStreak(nextStreak);
      setBestStreak((prev) => Math.max(prev, nextStreak));
      if (nextScore > bestScoreEver) {
        setBestScoreEver(nextScore);
        try {
          window.localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(nextScore));
        } catch {
          // ignore
        }
      }
    } else {
      setStreak(0);
    }
    const record: AnswerRecord = { item: activeItem, chosen: choice, isCorrect };
    setLastFeedback(record);
    setHistory((prev) => [...prev, record]);
  };

  const handleNext = () => {
    setLastFeedback(null);
    setShowHint(false);
    setCurrentIndex((prev) => prev + 1);
  };

  const handleReset = () => {
    setCurrentIndex(0);
    setScore(0);
    setStreak(0);
    setHistory([]);
    setLastFeedback(null);
    setShowHint(false);
  };

  return (
    <div className="cprep-card p-6 md:p-8 space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b-[3px] border-[var(--border)]">
        <div className="max-w-2xl">
          <h3 className="font-display text-2xl sm:text-3xl uppercase text-[var(--text-primary)]">
            01. Tantangan Pilah Plastik FASPOL
          </h3>
          <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1.5">
            Uji ketepatan Anda memilah fraksi penghasil Petasol (PP, HDPE, PE) dari
            fraksi Non-FASPOL (PET, PVC, PS, sachet, organik). Bingung dengan istilah
            seperti PP atau HDPE? Buka petunjuk atau baca detail lengkapnya langsung di
            setiap soal.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-sm">
          <div>
            <span className="font-ui text-xs uppercase font-medium text-[var(--text-muted)]">Soal: </span>
            <span className="font-mono font-bold text-[var(--text-primary)] tabular-nums">
              {Math.min(currentIndex + (isFinished ? 0 : 1), totalItems)}/{totalItems}
            </span>
          </div>
          <div>
            <span className="font-ui text-xs uppercase font-medium text-[var(--text-muted)]">Skor: </span>
            <span className="font-mono font-bold text-[var(--ok-text)] tabular-nums">
              {score}/{totalItems * 10}
            </span>
          </div>
          {bestScoreEver > 0 && (
            <div>
              <span className="font-ui text-xs uppercase font-medium text-[var(--text-muted)]">Rekor: </span>
              <span className="font-mono font-bold text-[var(--text-primary)] tabular-nums">
                {bestScoreEver}
              </span>
            </div>
          )}
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs cprep-btn-secondary cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        </div>
      </div>

      {/* Category / Mode Switcher */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {GAME_MODE_OPTIONS.map((opt) => {
          const active = gameMode === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => handleModeChange(opt.value)}
              className={`p-4 border-[3px] border-[var(--border)] text-left transition-colors cursor-pointer ${
                active
                  ? 'bg-[var(--surface-inverted)] text-[var(--on-inverted)]'
                  : 'bg-[var(--surface)] text-[var(--text-primary)] hover:bg-[var(--surface-strong)]'
              }`}
            >
              <div className="flex items-center gap-1.5 font-display text-sm uppercase">
                <Layers className="w-3.5 h-3.5 shrink-0" />
                <span>{opt.label}</span>
              </div>
              <p
                className={`text-xs mt-1 leading-snug ${
                  active ? 'opacity-90' : 'text-[var(--text-muted)]'
                }`}
              >
                {opt.desc}
              </p>
            </button>
          );
        })}
      </div>

      {/* Progress Track */}
      <div className="w-full h-4 bg-[var(--surface-strong)] border-[3px] border-[var(--border)] overflow-hidden">
        <div
          className="h-full bg-[var(--surface-inverted)] transition-transform duration-200 origin-left"
          style={{
            transform: `scaleX(${Math.min(history.length / Math.max(totalItems, 1), 1)})`,
          }}
        />
      </div>

      {!isFinished && activeItem ? (
        <div>
          {/* Active Question Card */}
          <div className="cprep-surface-strong p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              {activeGuide && (
                <ResinCodeMark
                  codeNumber={activeGuide.codeNumber}
                  acronym={activeGuide.acronym}
                  eligibility={
                    lastFeedback ? activeGuide.eligibility : 'faspol'
                  }
                  size="md"
                />
              )}
              <div className="flex-1 min-w-0">
                <p className="text-xs font-ui font-semibold text-[var(--text-secondary)] mb-1">
                  <span className="font-mono font-bold uppercase text-[var(--accent-text)]">
                    {activeItem.polymerCode}
                  </span>{' '}
                  · {activeItem.exampleText}
                </p>
                <h4 className="font-display text-xl sm:text-2xl uppercase text-[var(--text-primary)]">
                  {activeItem.name}
                </h4>
              </div>
            </div>

            {/* Interactive Educational Hint & Direct Detail Reader Trigger */}
            <div className="pt-3 border-t-2 border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setShowHint((prev) => !prev)}
                className="inline-flex items-center gap-1.5 text-xs font-ui font-bold text-[var(--link)] underline cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>
                  {showHint
                    ? `Sembunyikan Arti ${activeItem.polymerCode}`
                    : `Apa arti ${activeItem.polymerCode}? Lihat Petunjuk Pemula`}
                </span>
                {showHint ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>

              {activeGuide && (
                <button
                  type="button"
                  onClick={() =>
                    onOpenPolymerDetail(activeGuide.id, 'Kembali ke Mini-Game')
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 cprep-btn-secondary text-xs cursor-pointer"
                >
                  <span>Baca Detail {activeGuide.acronym}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {showHint && activeGuide && (
              <div className="p-4 bg-[var(--surface)] border-[3px] border-[var(--border)] space-y-2 text-xs sm:text-sm">
                <p className="font-display text-sm uppercase text-[var(--text-primary)]">
                  {activeGuide.acronym} = {activeGuide.fullName}
                </p>
                <p className="text-[var(--text-primary)] leading-relaxed">
                  {activeItem.beginnerHint}
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  <strong>Ciri umum di rumah:</strong> {activeGuide.popularName}
                </p>
              </div>
            )}
          </div>

          {/* Choices or Answer Feedback */}
          {!lastFeedback ? (
            <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => handleSortChoice('faspol')}
                className="p-5 text-left bg-[var(--surface)] border-[3px] border-[var(--border)] hover:bg-[var(--surface-inverted)] hover:text-[var(--on-inverted)] transition-colors cursor-pointer group"
              >
                <div className="flex items-center gap-2 font-display uppercase text-base sm:text-lg">
                  <Flame className="w-4 h-4" />
                  <span>Masuk Mesin FASPOL</span>
                </div>
                <span className="block text-xs sm:text-sm mt-1 opacity-85">
                  Fraksi PP, HDPE, atau PE penghasil bahan bakar Petasol
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleSortChoice('non_faspol')}
                className="p-5 text-left bg-[var(--surface)] border-[3px] border-[var(--border)] hover:bg-[var(--surface-inverted)] hover:text-[var(--on-inverted)] transition-colors cursor-pointer group"
              >
                <div className="flex items-center gap-2 font-display uppercase text-base sm:text-lg">
                  <Recycle className="w-4 h-4" />
                  <span>Non-FASPOL / Pemilahan Lain</span>
                </div>
                <span className="block text-xs sm:text-sm mt-1 opacity-85">
                  PET, PVC, PS, sachet multilayer, atau sampah organik kompos
                </span>
              </button>
            </div>
          ) : (
            <div
              className={`mt-5 p-5 ${
                lastFeedback.isCorrect ? 'ds-status-ok' : 'ds-status-warn'
              }`}
            >
              <div className="flex items-start gap-3">
                {lastFeedback.isCorrect ? (
                  <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                ) : (
                  <XCircle className="w-5 h-5 shrink-0 mt-0.5" />
                )}
                <div className="flex-1 space-y-2.5">
                  <p className="font-display text-sm sm:text-base uppercase text-[var(--text-primary)]">
                    {lastFeedback.isCorrect
                      ? 'Pilihan Tepat (+10 poin)'
                      : `Kurang Tepat — Seharusnya: ${
                          lastFeedback.item.targetCategory === 'faspol'
                            ? 'Masuk Mesin FASPOL'
                            : 'Non-FASPOL / Pemilahan Lain'
                        }`}
                  </p>
                  <p className="text-xs sm:text-sm text-[var(--text-primary)] font-normal leading-relaxed">
                    {lastFeedback.item.technicalReason}
                  </p>
                  {activeGuide && (
                    <p className="text-xs text-[var(--text-muted)] font-normal leading-relaxed">
                      <strong>Analogi:</strong> {activeGuide.everydayAnalogy}
                    </p>
                  )}

                  <div className="pt-2 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={handleNext}
                      className="px-4 py-2 cprep-btn-primary text-xs cursor-pointer"
                    >
                      {currentIndex + 1 < totalItems
                        ? 'Lanjut ke Sampah Berikutnya'
                        : 'Lihat Ringkasan Skor'}
                    </button>

                    {activeGuide && (
                      <button
                        type="button"
                        onClick={() =>
                          onOpenPolymerDetail(activeGuide.id, 'Kembali ke Mini-Game')
                        }
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 cprep-btn-secondary text-xs cursor-pointer"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>Detail {activeGuide.acronym}</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div>
          <div className="p-6 bg-[var(--surface-inverted)] text-[var(--on-inverted)] border-[3px] border-[var(--border)] flex flex-wrap items-center justify-between gap-4">
            <div className="max-w-xl">
              <p className="font-ui text-xs uppercase font-semibold tracking-wide">
                Latihan Pilah Sampah Selesai · Rekor Beruntun:{' '}
                <span className="font-mono tabular-nums font-bold">{bestStreak}x</span>
              </p>
              <h4 className="font-display text-2xl sm:text-3xl uppercase mt-1 tabular-nums">
                Skor Akhir: {score} / {totalItems * 10}
              </h4>
              <p className="text-xs sm:text-sm opacity-90 mt-1.5">
                {score >= Math.round(totalItems * 10 * 0.75)
                  ? 'Pemahaman pemilahan bahan baku pirolisis sangat baik. Anda siap membedakan fraksi PP/HDPE/PE dari PET/PVC.'
                  : 'Pelajari kembali perbedaan rantai polimer di halaman Ensiklopedia Plastik agar reaktor FASPOL terhindar dari korosi PVC maupun penyumbatan lilin PET.'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-2 px-4 py-2.5 cprep-btn-secondary text-xs sm:text-sm cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Main Lagi</span>
            </button>
          </div>

          <div className="mt-5 divide-y-[3px] divide-[var(--border)] border-[3px] border-[var(--border)] overflow-hidden">
            {history.map((entry) => {
              const guide = POLYMER_GUIDES.find(
                (g) => g.id === entry.item.polymerGuideId,
              );
              return (
                <div
                  key={entry.item.id}
                  className="p-4 bg-[var(--surface-strong)] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs sm:text-sm"
                >
                  <div className="space-y-1 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold uppercase text-[var(--accent-text)]">
                        {entry.item.polymerCode}
                      </span>
                      <span aria-hidden="true">/</span>
                      <p className="font-bold text-[var(--text-primary)]">
                        {entry.item.name}
                      </p>
                    </div>
                    <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                      {entry.item.technicalReason}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {guide && (
                      <button
                        type="button"
                        onClick={() =>
                          onOpenPolymerDetail(guide.id, 'Kembali ke Ringkasan Skor')
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 cprep-btn-secondary text-xs cursor-pointer"
                      >
                        <BookOpen className="w-3.5 h-3.5" />
                        <span>Detail {guide.acronym}</span>
                      </button>
                    )}
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 font-ui font-semibold text-[11px] uppercase shrink-0 ${
                        entry.isCorrect ? 'ds-status-ok' : 'ds-status-warn'
                      }`}
                    >
                      {entry.isCorrect ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5" />
                      )}
                      <span>{entry.isCorrect ? 'Benar' : 'Koreksi'}</span>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
