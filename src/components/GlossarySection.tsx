import { ArrowRight, BookMarked, Lightbulb, Search } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { GLOSSARY_TERMS, POLYMER_GUIDES } from '../data/educationData';
import type { GlossaryTerm } from '../types/education';

type GlossaryCategory = 'semua' | GlossaryTerm['category'];

interface GlossarySectionProps {
  onOpenPolymerDetail: (polymerId: string) => void;
  highlightedTermId?: string | null;
}

export const GlossarySection: React.FC<GlossarySectionProps> = ({
  onOpenPolymerDetail,
  highlightedTermId,
}) => {
  const [category, setCategory] = useState<GlossaryCategory>('semua');
  const [search, setSearch] = useState('');

  const filteredTerms = useMemo(() => {
    const q = search.trim().toLowerCase();
    return GLOSSARY_TERMS.filter((item) => {
      if (category !== 'semua' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.term.toLowerCase().includes(q) ||
        item.shortTag.toLowerCase().includes(q) ||
        item.simpleDefinition.toLowerCase().includes(q) ||
        item.everydayAnalogy.toLowerCase().includes(q)
      );
    });
  }, [category, search]);

  return (
    <div className="space-y-6">
      <div className="cprep-card p-6 md:p-8 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <p className="font-ui text-xs uppercase font-semibold tracking-[0.04em] text-[var(--accent-text)] mb-1">
              Kamus Bahasa Sederhana · Bank Sampah Banjarnegara
            </p>
            <h2 className="font-display text-2xl sm:text-3xl uppercase text-[var(--text-primary)] text-balance">
              Glosarium Istilah FASPOL &amp; Petasol
            </h2>
            <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1.5 leading-relaxed">
              Istilah teknik seperti Pirolisis, Cetane Number, Kondensor, dan Hidrokarbon
              dijelaskan menggunakan bahasa sehari-hari beserta analoginya agar mudah
              dipahami siswa, kader bank sampah, maupun masyarakat umum.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { value: 'semua', label: 'Semua' },
                { value: 'polimer', label: 'Ilmu Polimer' },
                { value: 'mesin', label: 'Teknologi & Mesin' },
                { value: 'bbm', label: 'BBM & Mutu' },
              ] as { value: GlossaryCategory; label: string }[]
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setCategory(opt.value)}
                className={`px-3 py-1.5 rounded-md font-ui text-xs uppercase tracking-[0.04em] border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  category === opt.value
                    ? 'bg-[var(--surface-inverted)] text-[var(--on-inverted)] border-[var(--surface-inverted)] font-bold'
                    : 'bg-[var(--surface)] text-[var(--text-primary)] border-[var(--border)] hover:bg-[var(--surface-strong)] font-semibold'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari istilah (mis. Pirolisis, CN 54, Kondensor)..."
            className="w-full pl-10 pr-4 py-2.5 ds-input"
            aria-label="Cari istilah di glosarium"
          />
        </div>
      </div>

      {filteredTerms.length === 0 ? (
        <div className="cprep-card p-8 text-center space-y-2">
          <p className="font-display text-lg uppercase text-[var(--text-primary)]">
            Istilah tidak ditemukan untuk &ldquo;{search}&rdquo;
          </p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setCategory('semua');
            }}
            className="mt-2 px-4 py-2 cprep-btn-secondary text-xs cursor-pointer"
          >
            Reset Pencarian
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filteredTerms.map((item) => {
            const isHighlighted = highlightedTermId === item.id;
            return (
              <article
                key={item.id}
                id={`glossary-${item.id}`}
                className={`p-6 space-y-4 transition-colors ${
                  isHighlighted ? 'cprep-card-elevated' : 'cprep-card'
                }`}
              >
                <div>
                  <div className="flex items-center gap-2 font-ui text-xs uppercase font-semibold text-[var(--accent-text)]">
                    <span>{item.categoryLabel}</span>
                    <span aria-hidden="true">/</span>
                    <span>{item.shortTag}</span>
                  </div>
                  <h3 className="font-display text-xl uppercase text-[var(--text-primary)] mt-1 flex items-center gap-2">
                    <BookMarked className="w-4 h-4 shrink-0" />
                    <span>{item.term}</span>
                  </h3>
                </div>

                <p className="text-xs sm:text-sm text-[var(--text-primary)] leading-relaxed">
                  {item.simpleDefinition}
                </p>

                <div className="cprep-surface-strong p-3.5 space-y-1">
                  <div className="flex items-center gap-1.5 font-ui text-xs font-bold uppercase text-[var(--text-primary)]">
                    <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                    <span>Analogi Sehari-hari</span>
                  </div>
                  <p className="text-xs text-[var(--text-primary)] leading-relaxed">
                    {item.everydayAnalogy}
                  </p>
                </div>

                <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                  <strong className="text-[var(--text-primary)] uppercase">Mengapa Penting: </strong>
                  {item.whyItMatters}
                </p>

                {item.relatedPolymerIds && item.relatedPolymerIds.length > 0 && (
                  <div className="pt-3 border-t-2 border-[var(--border)] flex flex-wrap items-center gap-2">
                    <span className="font-ui text-xs uppercase font-medium text-[var(--text-muted)]">
                      Baca terkait:
                    </span>
                    {item.relatedPolymerIds.map((pid) => {
                      const guide = POLYMER_GUIDES.find((g) => g.id === pid);
                      if (!guide) return null;
                      return (
                        <button
                          key={pid}
                          type="button"
                          onClick={() => onOpenPolymerDetail(pid)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 cprep-btn-secondary text-[11px] cursor-pointer"
                        >
                          <span>
                            {guide.acronym} ({guide.codeNumber})
                          </span>
                          <ArrowRight className="w-3 h-3" />
                        </button>
                      );
                    })}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
