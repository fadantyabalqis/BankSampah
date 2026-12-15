'use client';

import { Download, FileSpreadsheet, Plus } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import {
  exportAdminLedgerToCleanCsv,
  exportAdminLedgerToExcel,
} from '../../lib/excelExport';
import {
  formatRupiah,
  getDateISO,
  ledgerEntrySchema,
} from '../../lib/validators';
import type {
  FinancialLedgerEntry,
  Order,
  ProductionBatch,
  VisitBooking,
} from '../../types/bsb';

interface LedgerReportsProps {
  ledger: FinancialLedgerEntry[];
  orders: Order[];
  batches: ProductionBatch[];
  visits: VisitBooking[];
  recorderName: string;
  onAddLedgerEntry: (
    entry: Omit<FinancialLedgerEntry, 'id' | 'createdAt'>,
  ) => Promise<void>;
}

export const LedgerReports: React.FC<LedgerReportsProps> = ({
  ledger,
  orders,
  batches,
  visits,
  recorderName,
  onAddLedgerEntry,
}) => {
  const [type, setType] = useState<'pemasukan' | 'pengeluaran'>('pemasukan');
  const [category, setCategory] = useState('Penjualan Petasol');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [referenceCode, setReferenceCode] = useState('');
  const [entryDate, setEntryDate] = useState(() => getDateISO(0));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);
  const [typeFilter, setTypeFilter] = useState<'all' | 'pemasukan' | 'pengeluaran'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredLedger = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return ledger.filter((entry) => {
      if (typeFilter !== 'all' && entry.type !== typeFilter) return false;
      if (q) {
        return (
          entry.category.toLowerCase().includes(q) ||
          entry.description.toLowerCase().includes(q) ||
          (entry.referenceCode ?? '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [ledger, typeFilter, searchQuery]);

  const totalIncome = ledger
    .filter((e) => e.type === 'pemasukan')
    .reduce((sum, e) => sum + e.amount, 0);
  const totalExpense = ledger
    .filter((e) => e.type === 'pengeluaran')
    .reduce((sum, e) => sum + e.amount, 0);
  const runningBalance = totalIncome - totalExpense;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const parsed = ledgerEntrySchema.safeParse({
      type,
      category,
      description,
      amount,
      referenceCode: referenceCode || undefined,
      entryDate,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Data transaksi kas tidak valid.');
      return;
    }

    setSaving(true);
    try {
      await onAddLedgerEntry({
        ...parsed.data,
        recordedBy: recorderName,
      });
      setDescription('');
      setAmount('');
      setReferenceCode('');
    } catch {
      setError('Gagal mencatat transaksi ke buku kas.');
    } finally {
      setSaving(false);
    }
  };

  const handleExportExcel = async () => {
    setError('');
    setExportingExcel(true);
    try {
      await exportAdminLedgerToExcel({
        ledger,
        orders,
        batches,
        visits,
        recorderName,
      });
    } catch {
      setError('Gagal membuat file template Excel (.xlsx).');
    } finally {
      setExportingExcel(false);
    }
  };

  const handleExportCsv = () => {
    exportAdminLedgerToCleanCsv({
      ledger,
      orders,
      batches,
      visits,
      recorderName,
    });
  };

  return (
    <div className="space-y-6">
      {/* Financial & Periodic Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="cprep-card p-5">
          <p className="text-xs text-[var(--text-muted)] font-medium">Total Pemasukan</p>
          <p className="font-mono text-xl font-bold text-[var(--accent-text)] tabular-nums mt-1">
            {formatRupiah(totalIncome)}
          </p>
        </div>
        <div className="cprep-card p-5">
          <p className="text-xs text-[var(--text-muted)] font-medium">Total Pengeluaran</p>
          <p className="font-mono text-xl font-bold text-[var(--err-text)] tabular-nums mt-1">
            {formatRupiah(totalExpense)}
          </p>
        </div>
        <div className="cprep-surface-strong p-5">
          <p className="text-xs text-[var(--text-muted)] font-medium">Saldo Kas Berjalan</p>
          <p className="font-mono text-xl font-bold text-[var(--ok-text)] tabular-nums mt-1">
            {formatRupiah(runningBalance)}
          </p>
        </div>
        <div className="cprep-card p-5 flex flex-col justify-between gap-2">
          <div>
            <p className="text-xs text-[var(--text-muted)] font-medium">
              Ekspor Template Laporan
            </p>
            <p className="text-[11px] text-[var(--text-muted)] mt-0.5">
              Format rapi siap cetak &amp; arsip (.xlsx / .csv)
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={exportingExcel}
              onClick={() => void handleExportExcel()}
              className="flex-1 cprep-btn-secondary inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>{exportingExcel ? 'Membuat...' : 'Excel (.xlsx)'}</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="cprep-btn-glass inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span>CSV</span>
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Ledger Table */}
        <div className="xl:col-span-8 cprep-card overflow-hidden">
          <div className="px-6 py-4 border-b-[3px] border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-bold uppercase text-[var(--text-primary)]">
                Buku Kas Pemasukan &amp; Pengeluaran BSB
              </h2>
              <span className="font-mono text-xs text-[var(--text-primary)] font-bold tabular-nums">
                {filteredLedger.length} / {ledger.length} transaksi
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari kategori, ket., atau kode ref..."
                className="ds-input px-3 py-1.5 text-xs w-52"
              />
              <div className="flex border-[3px] border-[var(--border)] bg-[var(--bg)] divide-x-[2px] divide-[var(--border)]">
                {(
                  [
                    { id: 'all', label: 'Semua' },
                    { id: 'pemasukan', label: 'Masuk' },
                    { id: 'pengeluaran', label: 'Keluar' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setTypeFilter(t.id)}
                    className={`px-3 py-1.5 font-ui text-xs font-semibold uppercase tracking-wide cursor-pointer transition-colors ${
                      typeFilter === t.id
                        ? 'bg-[var(--surface-inverted)] text-[var(--on-inverted)]'
                        : 'text-[var(--text-primary)] hover:bg-[var(--surface-inverted)] hover:text-[var(--on-inverted)]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="ds-table-head">
                <tr>
                  <th className="px-4 py-3 font-semibold">Tanggal</th>
                  <th className="px-4 py-3 font-semibold">Kategori &amp; Keterangan</th>
                  <th className="px-4 py-3 font-semibold">Ref</th>
                  <th className="px-4 py-3 font-semibold text-right">Nominal</th>
                </tr>
              </thead>
              <tbody className="divide-y-[2px] divide-[var(--border)]">
                {filteredLedger.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-[var(--text-muted)]">
                      Tidak ada transaksi kas yang sesuai dengan filter saat ini.
                    </td>
                  </tr>
                ) : (
                  filteredLedger.map((entry) => (
                    <tr key={entry.id} className="hover:bg-[var(--surface-hover)] transition-colors">
                      <td className="px-4 py-3 tabular-nums text-[var(--text-muted)] whitespace-nowrap">
                        {entry.entryDate}
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-semibold text-[var(--text-primary)] block">
                          {entry.category}
                        </span>
                        <span className="text-[var(--text-muted)]">{entry.description}</span>
                      </td>
                      <td className="px-4 py-3 text-[var(--accent-text)] whitespace-nowrap">
                        {entry.referenceCode ?? '—'}
                      </td>
                      <td
                        className={`px-4 py-3 text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                          entry.type === 'pemasukan'
                            ? 'text-[var(--ok-text)]'
                            : 'text-[var(--err-text)]'
                        }`}
                      >
                        {entry.type === 'pemasukan' ? '+' : '-'}
                        {formatRupiah(entry.amount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Add Financial Entry Form */}
        <form
          onSubmit={handleSubmit}
          noValidate
          className="xl:col-span-4 cprep-card p-6 space-y-4"
        >
          <h3 className="font-display text-lg font-bold uppercase text-[var(--text-primary)]">
            Catat Arus Kas Baru
          </h3>

          {error && (
            <div className="p-3 ds-status-err text-xs">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setType('pemasukan');
                setCategory('Penjualan Petasol');
              }}
              className={`py-2 text-xs cursor-pointer whitespace-nowrap shrink-0 ${
                type === 'pemasukan'
                  ? 'cprep-btn-primary'
                  : 'cprep-btn-glass'
              }`}
            >
              Pemasukan (+)
            </button>
            <button
              type="button"
              onClick={() => {
                setType('pengeluaran');
                setCategory('Pembelian Bahan Baku');
              }}
              className={`py-2 text-xs cursor-pointer whitespace-nowrap shrink-0 ${
                type === 'pengeluaran'
                  ? 'cprep-btn-secondary'
                  : 'cprep-btn-glass'
              }`}
            >
              Pengeluaran (-)
            </button>
          </div>

          <div>
            <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
              Kategori *
            </label>
            <input
              type="text"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full ds-input px-3 py-2 text-sm"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                Tanggal *
              </label>
              <input
                type="date"
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
                className="w-full ds-input px-3 py-2 text-xs"
                required
              />
            </div>
            <div>
              <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                Nominal (Rp) *
              </label>
              <input
                type="number"
                min={1}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full ds-input px-3 py-2 text-xs tabular-nums"
                required
              />
            </div>
          </div>

          <div>
            <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
              Keterangan Transaksi *
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Rincian pemasukan/pengeluaran..."
              className="w-full ds-input px-3 py-2 text-sm"
              required
            />
          </div>

          <div>
            <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
              Kode Referensi (Opsional)
            </label>
            <input
              type="text"
              value={referenceCode}
              onChange={(e) => setReferenceCode(e.target.value)}
              placeholder="Contoh: BSB-ORD-..."
              className="w-full ds-input px-3 py-2 text-xs"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="cprep-btn-primary w-full inline-flex items-center justify-center gap-1.5 py-2.5 text-xs cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>{saving ? 'Menyimpan...' : 'Catat Transaksi Kas'}</span>
          </button>
        </form>
      </div>
    </div>
  );
};
