'use client';

import { Download, FileSpreadsheet, Filter, Printer } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import {
  HOUSING_MATERIAL_RATES,
  PAYMENT_METHOD_LABEL,
} from '../../data/bsbInitialData';
import { escapeCsvCell, formatRupiah } from '../../lib/validators';
import type {
  HousingDeposit,
  HousingDepositStatus,
  PaymentTransaction,
  UserProfile,
} from '../../types/bsb';

interface PerumahanReportPanelProps {
  profile: UserProfile;
  deposits: HousingDeposit[];
  payments: PaymentTransaction[];
}

const DEPOSIT_STATUS_LABEL: Record<HousingDepositStatus, string> = {
  diajukan: 'Diajukan',
  dijemput_diterima: 'Dijemput / Diterima',
  tertimbang_tercatat: 'Tertimbang & Tercatat',
};

function extractDateOnly(raw?: string): string {
  if (!raw) return '';
  return raw.slice(0, 10);
}

export const PerumahanReportPanel: React.FC<PerumahanReportPanelProps> = ({
  profile,
  deposits,
  payments,
}) => {
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | HousingDepositStatus>('all');
  const [fractionFilter, setFractionFilter] = useState<'all' | 'faspol' | 'non_faspol'>(
    'all',
  );

  const filteredDeposits = useMemo(() => {
    return deposits.filter((d) => {
      if (statusFilter !== 'all' && d.status !== statusFilter) return false;
      if (fractionFilter === 'faspol' && !d.isFaspol) return false;
      if (fractionFilter === 'non_faspol' && d.isFaspol) return false;
      const dateStr = d.plannedDate;
      if (fromDate && dateStr < fromDate) return false;
      if (toDate && dateStr > toDate) return false;
      return true;
    });
  }, [deposits, statusFilter, fractionFilter, fromDate, toDate]);

  const filteredPayments = useMemo(() => {
    return payments.filter((p) => {
      const dateStr = extractDateOnly(p.paidAt || p.createdAt);
      if (fromDate && dateStr && dateStr < fromDate) return false;
      if (toDate && dateStr && dateStr > toDate) return false;
      return true;
    });
  }, [payments, fromDate, toDate]);

  const metrics = useMemo(() => {
    let totalKg = 0;
    let faspolKg = 0;
    let nonFaspolKg = 0;
    let verifiedValueRp = 0;
    let pendingVerifyValueRp = 0;
    let unpaidIncentiveRp = 0;

    for (const d of filteredDeposits) {
      const kg =
        d.isActualWeight && d.verifiedWeightKg
          ? d.verifiedWeightKg
          : d.estimatedWeightKg;
      const val =
        d.isActualWeight && d.actualValueRp !== undefined
          ? d.actualValueRp
          : d.estimatedValueRp;
      totalKg += kg;
      if (d.isFaspol) {
        faspolKg += kg;
      } else {
        nonFaspolKg += kg;
      }
      if (d.status === 'tertimbang_tercatat') {
        verifiedValueRp += val;
        if (d.incentivePaymentStatus !== 'terbayar') {
          unpaidIncentiveRp += val;
        }
      } else {
        pendingVerifyValueRp += val;
      }
    }

    const totalReceivedConfirmedRp = filteredPayments
      .filter(
        (p) =>
          p.direction === 'bsb_ke_perumahan' && p.status === 'terkonfirmasi',
      )
      .reduce((s, p) => s + p.amount, 0);

    const totalOutgoingPaidRp = filteredPayments
      .filter(
        (p) =>
          p.direction === 'perumahan_ke_bsb' &&
          (p.status === 'terkonfirmasi' || p.status === 'menunggu_konfirmasi'),
      )
      .reduce((s, p) => s + p.amount, 0);

    const openBillsRp = filteredPayments
      .filter(
        (p) =>
          p.direction === 'perumahan_ke_bsb' && p.status === 'menunggu_pembayaran',
      )
      .reduce((s, p) => s + p.amount, 0);

    const netCashflowRp = totalReceivedConfirmedRp - totalOutgoingPaidRp;

    return {
      totalKg,
      faspolKg,
      nonFaspolKg,
      verifiedValueRp,
      pendingVerifyValueRp,
      unpaidIncentiveRp,
      totalReceivedConfirmedRp,
      totalOutgoingPaidRp,
      openBillsRp,
      netCashflowRp,
    };
  }, [filteredDeposits, filteredPayments]);

  const handleExportCsv = () => {
    const headers = [
      'Jenis Catatan',
      'Kode',
      'Tanggal',
      'Keterangan / Jenis Plastik',
      'Berat (kg)',
      'Tarif (Rp/kg)',
      'Status',
      'Arus Kas',
      'Nominal (Rp)',
    ];
    const rows: string[][] = [];

    for (const d of filteredDeposits) {
      const kg =
        d.isActualWeight && d.verifiedWeightKg
          ? d.verifiedWeightKg
          : d.estimatedWeightKg;
      const rate =
        d.isActualWeight && d.actualUnitPriceRp !== undefined
          ? d.actualUnitPriceRp
          : d.estimatedUnitPriceRp;
      const val =
        d.isActualWeight && d.actualValueRp !== undefined
          ? d.actualValueRp
          : d.estimatedValueRp;
      rows.push([
        escapeCsvCell('Setoran Sampah'),
        escapeCsvCell(d.depositCode),
        escapeCsvCell(d.plannedDate),
        escapeCsvCell(
          `${HOUSING_MATERIAL_RATES[d.materialType]?.label ?? d.materialType} (${
            d.isFaspol ? 'FASPOL' : 'Non-FASPOL'
          })`,
        ),
        escapeCsvCell(kg),
        escapeCsvCell(rate),
        escapeCsvCell(
          `${DEPOSIT_STATUS_LABEL[d.status]} / ${
            d.incentivePaymentStatus === 'terbayar' ? 'Terbayar' : 'Belum Bayar'
          }`,
        ),
        escapeCsvCell('Nilai Setoran'),
        escapeCsvCell(val),
      ]);
    }

    for (const p of filteredPayments) {
      const isMasuk = p.direction === 'bsb_ke_perumahan';
      rows.push([
        escapeCsvCell('Transaksi Keuangan'),
        escapeCsvCell(p.paymentCode),
        escapeCsvCell(extractDateOnly(p.paidAt || p.createdAt)),
        escapeCsvCell(p.description),
        escapeCsvCell('-'),
        escapeCsvCell('-'),
        escapeCsvCell(p.status),
        escapeCsvCell(isMasuk ? 'Masuk dari BSB' : 'Keluar ke BSB'),
        escapeCsvCell(isMasuk ? p.amount : -p.amount),
      ]);
    }

    const csvContent =
      '\uFEFF' + [headers.map(escapeCsvCell).join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `laporan-bsu-${profile.uid.slice(0, 12)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const printedDateText = new Date().toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="space-y-6">
      {/* Formal Print Header (visible only when printing) */}
      <div className="print-only border-b-[5px] border-[#000000] pb-4 mb-4">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-ui font-bold uppercase tracking-wide text-[#000000]">
              Laporan Resmi Unit Pengelola Sampah Perumahan
            </p>
            <h1 className="text-2xl font-display uppercase text-[#000000] mt-0.5">
              {profile.displayName}
            </h1>
            <p className="text-xs text-[#000000] mt-1">
              PIC: {profile.picName || profile.displayName} · Telp/WA:{' '}
              {profile.phone || '-'} · Alamat: {profile.address || '-'}
            </p>
            {profile.bankAccountInfo && (
              <p className="text-xs font-ui tabular-nums text-[#000000] mt-0.5">
                Rekening Unit: {profile.bankAccountInfo}
              </p>
            )}
          </div>
          <div className="text-right text-xs">
            <p className="font-bold text-[#000000]">
              Mitra Bank Sampah Banjarnegara (BSB Kasilib)
            </p>
            <p className="text-[#000000] font-ui tabular-nums mt-0.5">
              Dicetak: {printedDateText}
            </p>
            {(fromDate || toDate) && (
              <p className="text-[#000000] font-ui tabular-nums font-bold mt-0.5">
                Periode: {fromDate || 'Awal'} s.d. {toDate || 'Sekarang'}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Controls & Filters (hidden on print) */}
      <div className="cprep-card p-6 space-y-4 print-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <FileSpreadsheet className="w-5 h-5 text-[var(--accent-text)] shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
                Laporan Keuangan &amp; Pencatatan Setoran Unit Perumahan
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Saring periode atau jenis fraksi, unduh berkas CSV, atau cetak langsung laporan siap arsip PDF / kertas A4.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 cprep-btn-glass text-xs cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-[var(--accent-text)]" />
              <span>Unduh CSV</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-4 py-2 cprep-btn-primary text-xs cursor-pointer whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak Laporan / PDF</span>
            </button>
          </div>
        </div>

        <div className="pt-3 border-t-[3px] border-[var(--border)] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
              Dari Tanggal
            </label>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-full ds-input px-3 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
              Sampai Tanggal
            </label>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-full ds-input px-3 py-1.5 text-xs"
            />
          </div>
          <div>
            <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
              Status Setoran
            </label>
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'all' | HousingDepositStatus)
              }
              className="w-full ds-input px-3 py-1.5 text-xs font-semibold"
            >
              <option value="all">Semua Status</option>
              <option value="diajukan">Diajukan</option>
              <option value="dijemput_diterima">Dijemput / Diterima</option>
              <option value="tertimbang_tercatat">Tertimbang &amp; Tercatat</option>
            </select>
          </div>
          <div>
            <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
              Jalur Fraksi Plastik
            </label>
            <div className="flex items-center gap-2">
              <select
                value={fractionFilter}
                onChange={(e) =>
                  setFractionFilter(
                    e.target.value as 'all' | 'faspol' | 'non_faspol',
                  )
                }
                className="flex-1 ds-input px-3 py-1.5 text-xs font-semibold"
              >
                <option value="all">Semua Fraksi</option>
                <option value="faspol">Fraksi FASPOL</option>
                <option value="non_faspol">Non-FASPOL</option>
              </select>
              {(fromDate || toDate || statusFilter !== 'all' || fractionFilter !== 'all') && (
                <button
                  type="button"
                  title="Reset filter laporan"
                  onClick={() => {
                    setFromDate('');
                    setToDate('');
                    setStatusFilter('all');
                    setFractionFilter('all');
                  }}
                  className="px-2.5 py-1.5 cprep-btn-glass text-xs cursor-pointer inline-flex items-center gap-1"
                >
                  <Filter className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Financial & Tonnage Summary KPI */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="cprep-card p-5">
          <p className="text-xs text-[var(--text-muted)]">Total Sampah Disetorkan</p>
          <p className="text-2xl font-bold text-[var(--text-primary)] tabular-nums mt-1">
            {metrics.totalKg.toLocaleString('id-ID')} kg
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-1.5 tabular-nums">
            FASPOL: {metrics.faspolKg} kg · Non-FASPOL: {metrics.nonFaspolKg} kg
          </p>
        </div>

        <div className="cprep-card p-5">
          <p className="text-xs text-[var(--text-muted)]">Nilai Insentif Tertimbang</p>
          <p className="text-2xl font-bold text-[var(--accent-text)] tabular-nums mt-1">
            {formatRupiah(metrics.verifiedValueRp)}
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-1.5 tabular-nums">
            Belum cair: {formatRupiah(metrics.unpaidIncentiveRp)}
          </p>
        </div>

        <div className="cprep-card p-5">
          <p className="text-xs text-[var(--text-muted)]">Kas Masuk Insentif Unit</p>
          <p className="font-mono text-2xl font-bold text-[var(--ok-text)] tabular-nums mt-1">
            {formatRupiah(metrics.totalReceivedConfirmedRp)}
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-1.5 tabular-nums">
            Keluar ke BSB: {formatRupiah(metrics.totalOutgoingPaidRp)}
          </p>
        </div>

        <div className="cprep-card p-5">
          <p className="text-xs text-[var(--text-muted)]">Saldo Arus Kas Bersih Unit</p>
          <p
            className={`font-mono text-2xl font-bold tabular-nums mt-1 ${
              metrics.netCashflowRp >= 0 ? 'text-[var(--ok-text)]' : 'text-[var(--err-text)]'
            }`}
          >
            {formatRupiah(metrics.netCashflowRp)}
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-1.5 tabular-nums">
            Tagihan terbuka: {formatRupiah(metrics.openBillsRp)}
          </p>
        </div>
      </div>

      {/* Table 1: Pencatatan Setoran Sampah */}
      <div className="cprep-card overflow-hidden">
        <div className="px-6 py-4 border-b-[3px] border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-lg uppercase text-[var(--text-primary)]">
              1. Rekapitulasi Pencatatan Setoran Sampah Perumahan
            </h3>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Rincian berat estimasi/aktual, jenis fraksi plastik, dan status pencairan insentif.
            </p>
          </div>
          <span className="font-mono text-xs font-bold text-[var(--text-primary)] tabular-nums">
            {filteredDeposits.length} catatan setoran
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="ds-table-head">
              <tr>
                <th className="px-5 py-3 font-semibold">Kode &amp; Tanggal</th>
                <th className="px-4 py-3 font-semibold">Jenis Plastik &amp; Jalur</th>
                <th className="px-4 py-3 font-semibold text-right">Berat (kg)</th>
                <th className="px-4 py-3 font-semibold text-right">Tarif/kg</th>
                <th className="px-4 py-3 font-semibold text-right">Nilai Insentif</th>
                <th className="px-5 py-3 font-semibold">Status &amp; Insentif</th>
              </tr>
            </thead>
            <tbody className="divide-y-[2px] divide-[var(--border)]">
              {filteredDeposits.map((dep) => {
                const kg =
                  dep.isActualWeight && dep.verifiedWeightKg
                    ? dep.verifiedWeightKg
                    : dep.estimatedWeightKg;
                const rate =
                  dep.isActualWeight && dep.actualUnitPriceRp !== undefined
                    ? dep.actualUnitPriceRp
                    : dep.estimatedUnitPriceRp;
                const val =
                  dep.isActualWeight && dep.actualValueRp !== undefined
                    ? dep.actualValueRp
                    : dep.estimatedValueRp;
                return (
                  <tr key={dep.id} className="hover:bg-[var(--surface-hover)] transition-colors">
                    <td className="px-5 py-3 align-top">
                      <span className="font-bold text-[var(--accent-text)] block">
                        {dep.depositCode}
                      </span>
                      <span className="text-[var(--text-muted)] tabular-nums">
                        {dep.plannedDate}
                      </span>
                    </td>
                    <td className="px-4 py-3 align-top">
                      <p className="font-semibold text-[var(--text-primary)]">
                        {HOUSING_MATERIAL_RATES[dep.materialType]?.label ??
                          dep.materialType}
                      </p>
                      <p className="text-[var(--text-muted)] mt-0.5">
                        {dep.isFaspol ? 'Fraksi FASPOL' : 'Non-FASPOL'} ·{' '}
                        {dep.pickupMethod === 'jemput_bsb'
                          ? 'Jemput Armada BSB'
                          : 'Antar ke Kasilib'}
                      </p>
                    </td>
                    <td className="px-4 py-3 align-top text-right font-bold text-[var(--text-primary)] tabular-nums">
                      {kg} kg
                      <span className="block text-[11px] font-normal text-[var(--text-muted)]">
                        {dep.isActualWeight ? 'Aktual' : 'Estimasi'}
                      </span>
                    </td>
                    <td className="px-4 py-3 align-top text-right text-[var(--text-muted)] tabular-nums">
                      {formatRupiah(rate)}
                    </td>
                    <td className="px-4 py-3 align-top text-right font-bold text-[var(--accent-text)] tabular-nums">
                      {formatRupiah(val)}
                    </td>
                    <td className="px-5 py-3 align-top">
                      <span className="font-semibold text-[var(--text-primary)] block">
                        {DEPOSIT_STATUS_LABEL[dep.status]}
                      </span>
                      {dep.status === 'tertimbang_tercatat' && (
                        <span
                          className={
                            dep.incentivePaymentStatus === 'terbayar'
                              ? 'text-[var(--ok-text)] font-semibold'
                              : 'text-[var(--warn-text)] font-semibold'
                          }
                        >
                          {dep.incentivePaymentStatus === 'terbayar'
                            ? 'Insentif Terbayar'
                            : 'Menunggu Pencairan'}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {filteredDeposits.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-xs text-[var(--text-muted)]">
                    Tidak ada catatan setoran pada periode dan filter ini.
                  </td>
                </tr>
              )}
            </tbody>
            {filteredDeposits.length > 0 && (
              <tfoot className="bg-[var(--surface-strong)] border-t border-[var(--border)] font-bold text-xs text-[var(--text-primary)]">
                <tr>
                  <td colSpan={2} className="px-5 py-3">
                    Total Setoran Terfilter ({filteredDeposits.length} pengiriman)
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums">
                    {metrics.totalKg.toLocaleString('id-ID')} kg
                  </td>
                  <td className="px-4 py-3" />
                  <td className="px-4 py-3 text-right text-[var(--accent-text)] tabular-nums">
                    {formatRupiah(
                      metrics.verifiedValueRp + metrics.pendingVerifyValueRp,
                    )}
                  </td>
                  <td className="px-5 py-3 text-[var(--ok-text)] tabular-nums">
                    Aktual: {formatRupiah(metrics.verifiedValueRp)}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {/* Table 2: Laporan Keuangan & Arus Pembayaran Unit */}
      <div className="cprep-card overflow-hidden">
        <div className="px-6 py-4 border-b-[3px] border-[var(--border)] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="font-display text-lg uppercase text-[var(--text-primary)]">
              2. Laporan Keuangan &amp; Mutasi Pembayaran Unit
            </h3>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Penerimaan insentif dari BSB Kasilib dan pengeluaran pembayaran tagihan unit ke BSB.
            </p>
          </div>
          <span className="font-mono text-xs font-bold text-[var(--text-primary)] tabular-nums">
            {filteredPayments.length} transaksi
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="ds-table-head">
              <tr>
                <th className="px-5 py-3 font-semibold">Kode &amp; Tanggal</th>
                <th className="px-4 py-3 font-semibold">Jenis Transaksi</th>
                <th className="px-4 py-3 font-semibold">Keterangan &amp; Referensi</th>
                <th className="px-4 py-3 font-semibold">Metode &amp; Status</th>
                <th className="px-5 py-3 font-semibold text-right">Nominal (Rp)</th>
              </tr>
            </thead>
            <tbody className="divide-y-[2px] divide-[var(--border)]">
              {filteredPayments.map((pay) => {
                const isMasuk = pay.direction === 'bsb_ke_perumahan';
                return (
                  <tr key={pay.id} className="hover:bg-[var(--surface-hover)] transition-colors">
                    <td className="px-5 py-3 align-top">
                      <span className="font-bold text-[var(--accent-text)] block">
                        {pay.paymentCode}
                      </span>
                      <span className="text-[var(--text-muted)] tabular-nums">
                        {extractDateOnly(pay.paidAt || pay.createdAt)}
                      </span>
                    </td>
                    <td className="px-4 py-3 align-top font-semibold">
                      <span className={isMasuk ? 'text-[var(--ok-text)]' : 'text-[var(--warn-text)]'}>
                        {isMasuk ? 'Kas Masuk (Insentif)' : 'Kas Keluar (Tagihan)'}
                      </span>
                    </td>
                    <td className="px-4 py-3 align-top text-[var(--text-primary)]">
                      <p className="font-semibold">{pay.description}</p>
                      {(pay.relatedCode || pay.referenceNumber) && (
                        <p className="text-[var(--text-muted)] mt-0.5">
                          {[pay.relatedCode, pay.referenceNumber]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 align-top text-[var(--text-muted)]">
                      <span className="font-semibold text-[var(--text-primary)] block">
                        {PAYMENT_METHOD_LABEL[pay.method]}
                      </span>
                      <span>
                        {pay.status === 'terkonfirmasi'
                          ? 'Terkonfirmasi'
                          : pay.status === 'menunggu_konfirmasi'
                            ? 'Menunggu Konfirmasi'
                            : pay.status === 'menunggu_pembayaran'
                              ? 'Belum Dibayar'
                              : 'Ditolak'}
                      </span>
                    </td>
                    <td
                      className={`px-5 py-3 align-top text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                        isMasuk ? 'text-[var(--ok-text)]' : 'text-[var(--err-text)]'
                      }`}
                    >
                      {isMasuk ? '+' : '-'}
                      {formatRupiah(pay.amount)}
                    </td>
                  </tr>
                );
              })}
              {filteredPayments.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-xs text-[var(--text-muted)]">
                    Belum ada transaksi keuangan unit pada periode ini.
                  </td>
                </tr>
              )}
            </tbody>
            {filteredPayments.length > 0 && (
              <tfoot className="bg-[var(--surface-strong)] border-t border-[var(--border)] font-bold text-xs text-[var(--text-primary)]">
                <tr>
                  <td colSpan={4} className="px-5 py-3">
                    Ringkasan Kas Bersih (Masuk Terkonfirmasi {formatRupiah(metrics.totalReceivedConfirmedRp)} − Keluar {formatRupiah(metrics.totalOutgoingPaidRp)})
                  </td>
                  <td
                    className={`px-5 py-3 text-right font-mono tabular-nums ${
                      metrics.netCashflowRp >= 0 ? 'text-[var(--ok-text)]' : 'text-[var(--err-text)]'
                    }`}
                  >
                    {formatRupiah(metrics.netCashflowRp)}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {/* Printable Signature Area */}
      <div className="print-only pt-8 grid grid-cols-2 gap-12 text-xs text-[#000000]">
        <div className="text-center space-y-14">
          <div>
            <p className="font-semibold">Pengurus Unit Perumahan / BSU,</p>
            <p className="text-[#000000]">{profile.displayName}</p>
          </div>
          <div className="border-t-[3px] border-[#000000] pt-1.5 w-48 mx-auto font-bold">
            {profile.picName || profile.displayName}
          </div>
        </div>
        <div className="text-center space-y-14">
          <div>
            <p className="font-semibold">Mengetahui / Verifikator,</p>
            <p className="text-[#000000]">Bank Sampah Banjarnegara (BSB Kasilib)</p>
          </div>
          <div className="border-t-[3px] border-[#000000] pt-1.5 w-48 mx-auto font-bold">
            Admin / Sekretaris BSB Kasilib
          </div>
        </div>
      </div>
    </div>
  );
};
