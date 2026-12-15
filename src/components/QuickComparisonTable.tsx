import { ArrowRight, CheckCircle2, XCircle } from 'lucide-react';
import React from 'react';
import { POLYMER_GUIDES } from '../data/educationData';

interface QuickComparisonTableProps {
  onOpenPolymerDetail: (polymerId: string) => void;
}

export const QuickComparisonTable: React.FC<QuickComparisonTableProps> = ({
  onOpenPolymerDetail,
}) => {
  return (
    <div className="cprep-card p-6 md:p-8 space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-ui text-xs uppercase font-semibold tracking-[0.04em] text-[var(--accent-text)] mb-1">
            Ringkasan Pemilahan · Klik Baris untuk Membaca Detail
          </p>
          <h3 className="font-display text-2xl sm:text-3xl text-[var(--text-primary)] uppercase">
            Perbandingan Kode Plastik 1–7
          </h3>
        </div>
      </div>

      <div className="overflow-x-auto border-[3px] border-[var(--border)]">
        <table className="w-full text-left border-collapse text-xs sm:text-sm">
          <thead className="ds-table-head">
            <tr>
              <th className="py-3 px-4 font-ui font-semibold whitespace-nowrap">Kode</th>
              <th className="py-3 px-4 font-ui font-semibold whitespace-nowrap">
                Istilah &amp; Kepanjangan
              </th>
              <th className="py-3 px-4 font-ui font-semibold">Contoh di Rumah</th>
              <th className="py-3 px-4 font-ui font-semibold whitespace-nowrap">
                Status FASPOL
              </th>
              <th className="py-3 px-4 font-ui font-semibold whitespace-nowrap">
                Bacaan
              </th>
            </tr>
          </thead>
          <tbody className="divide-y-[3px] divide-[var(--border)]">
            {POLYMER_GUIDES.map((g) => {
              const isFaspol = g.eligibility === 'faspol';
              return (
                <tr
                  key={g.id}
                  onClick={() => onOpenPolymerDetail(g.id)}
                  className="hover:bg-[var(--surface-strong)] transition-colors cursor-pointer"
                >
                  <td className="py-3.5 px-4 font-mono font-bold text-[var(--text-primary)] tabular-nums whitespace-nowrap">
                    {g.codeNumber}
                  </td>
                  <td className="py-3.5 px-4">
                    <span className="font-display text-base text-[var(--text-primary)] block">
                      {g.acronym}
                    </span>
                    <span className="text-xs text-[var(--text-muted)] block">
                      {g.fullName}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-xs text-[var(--text-primary)] max-w-xs">
                    {g.householdExamples.slice(0, 2).join(', ')}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2 py-0.5 font-ui font-semibold text-[11px] uppercase tracking-[0.04em] ${
                        isFaspol ? 'ds-status-ok' : 'ds-status-warn'
                      }`}
                    >
                      {isFaspol ? (
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>{isFaspol ? 'Masuk FASPOL' : 'Dipisah'}</span>
                    </span>
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <span className="inline-flex items-center gap-1 text-xs font-ui font-semibold text-[var(--link)] underline">
                      <span>Buka Detail</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
