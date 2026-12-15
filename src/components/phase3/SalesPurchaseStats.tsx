'use client';

import {
  ArrowDownRight,
  ArrowUpRight,
  BarChart3,
  Droplets,
  PackageCheck,
  TrendingUp,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import {
  INITIAL_LEDGER_ENTRIES,
  INITIAL_PRODUCTION_BATCHES,
  INITIAL_RAW_STOCKS,
  PAYMENT_METHOD_LABEL,
} from '../../data/bsbInitialData';
import { formatRupiah, getDateISO } from '../../lib/validators';
import type {
  FinancialLedgerEntry,
  Order,
  PaymentMethod,
  ProductionBatch,
  RawMaterialStock,
} from '../../types/bsb';

type PeriodFilter = '7d' | '30d' | 'month' | 'year' | 'all';
type CategoryFilter =
  | 'all'
  | 'petasol'
  | 'mesin_faspol'
  | 'turunan'
  | 'bahan_baku';

interface SalesPurchaseStatsProps {
  orders: Order[];
  ledger: FinancialLedgerEntry[];
  rawStocks: RawMaterialStock[];
  batches: ProductionBatch[];
  cloudLoaded?: boolean;
  compact?: boolean;
}

interface ChartPoint {
  label: string;
  sales: number;
  purchases: number;
}

const PERIOD_OPTIONS: { value: PeriodFilter; label: string }[] = [
  { value: '7d', label: '7 Hari' },
  { value: '30d', label: '30 Hari' },
  { value: 'month', label: 'Bulan Ini' },
  { value: 'year', label: 'Tahun Ini' },
  { value: 'all', label: 'Semua' },
];

const CATEGORY_OPTIONS: { value: CategoryFilter; label: string }[] = [
  { value: 'all', label: 'Semua' },
  { value: 'petasol', label: 'Petasol' },
  { value: 'mesin_faspol', label: 'Mesin FASPOL' },
  { value: 'turunan', label: 'Produk Daur Ulang' },
  { value: 'bahan_baku', label: 'Bahan Baku Plastik' },
];

function classifyLedgerCategory(entry: FinancialLedgerEntry): CategoryFilter {
  const cat = `${entry.category} ${entry.description}`.toLowerCase();
  if (cat.includes('bahan baku') || cat.includes('plastik') || cat.includes('perumahan')) {
    return 'bahan_baku';
  }
  if (cat.includes('faspol') || cat.includes('mesin') || cat.includes('lkpp')) {
    return 'mesin_faspol';
  }
  if (cat.includes('petasol')) {
    return 'petasol';
  }
  return 'turunan';
}

function getReferenceToday(entries: FinancialLedgerEntry[]): Date {
  const dates = entries
    .map((e) => e.entryDate)
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))
    .sort();
  const latest = dates[dates.length - 1];
  if (latest) {
    const parsed = new Date(`${latest}T12:00:00`);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return new Date();
}

function getDateRange(period: PeriodFilter, refDate: Date): {
  start: Date;
  end: Date;
  prevStart: Date;
  prevEnd: Date;
} {
  const end = new Date(refDate);
  end.setHours(23, 59, 59, 999);
  const start = new Date(refDate);
  start.setHours(0, 0, 0, 0);

  if (period === '7d') {
    start.setDate(start.getDate() - 6);
  } else if (period === '30d') {
    start.setDate(start.getDate() - 29);
  } else if (period === 'month') {
    start.setDate(1);
  } else if (period === 'year') {
    start.setMonth(0, 1);
  } else {
    start.setFullYear(2020, 0, 1);
  }

  const spanMs = Math.max(end.getTime() - start.getTime(), 86400000);
  const prevEnd = new Date(start.getTime() - 1);
  const prevStart = new Date(prevEnd.getTime() - spanMs);
  return { start, end, prevStart, prevEnd };
}

function extractOrderDateStr(order: Order): string {
  const raw = order.createdAt as { toDate?: () => Date } | string | undefined;
  if (raw && typeof raw === 'object' && typeof raw.toDate === 'function') {
    return raw.toDate().toISOString().slice(0, 10);
  }
  if (typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}/.test(raw)) {
    return raw.slice(0, 10);
  }
  return '';
}

export const SalesPurchaseStats: React.FC<SalesPurchaseStatsProps> = ({
  orders,
  ledger,
  rawStocks,
  batches,
  cloudLoaded = false,
  compact = false,
}) => {
  const [period, setPeriod] = useState<PeriodFilter>('all');
  const [category, setCategory] = useState<CategoryFilter>('all');
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const effectiveLedger = useMemo(
    () => (ledger.length > 0 || cloudLoaded ? ledger : INITIAL_LEDGER_ENTRIES),
    [ledger, cloudLoaded],
  );
  const effectiveRawStocks = useMemo(
    () => (rawStocks.length > 0 || cloudLoaded ? rawStocks : INITIAL_RAW_STOCKS),
    [rawStocks, cloudLoaded],
  );
  const effectiveBatches = useMemo(
    () => (batches.length > 0 || cloudLoaded ? batches : INITIAL_PRODUCTION_BATCHES),
    [batches, cloudLoaded],
  );

  const analytics = useMemo(() => {
    const refDate = getReferenceToday(effectiveLedger);
    const { start, end, prevStart, prevEnd } = getDateRange(period, refDate);
    const todayIso = getDateISO(0);

    const referencedOrderCodes = new Set(
      effectiveLedger.map((e) => e.referenceCode).filter(Boolean),
    );
    const confirmedOrders = orders.filter(
      (o) => o.status !== 'pesan' && o.status !== 'dibatalkan',
    );
    const virtualOrderLedger: FinancialLedgerEntry[] = confirmedOrders
      .filter((o) => !referencedOrderCodes.has(o.orderCode))
      .map((o) => {
        const hasFaspol = o.items.some((i) =>
          i.productName.toLowerCase().includes('faspol'),
        );
        const hasPetasol = o.items.some((i) =>
          i.productName.toLowerCase().includes('petasol'),
        );
        return {
          id: `ord-virt-${o.id}`,
          type: 'pemasukan',
          category: hasFaspol
            ? 'Penjualan Mesin FASPOL'
            : hasPetasol
              ? 'Penjualan Petasol'
              : 'Penjualan Produk Daur Ulang',
          description: `Pesanan ${o.buyerName} (${o.items.map((i) => `${i.quantity} ${i.unit}`).join(', ')})`,
          amount: o.totalAmount,
          referenceCode: o.orderCode,
          entryDate: extractOrderDateStr(o) || todayIso,
          recordedBy: 'Portal Pembeli',
        };
      });

    const combined = [...effectiveLedger, ...virtualOrderLedger];

    const matchesCategory = (entry: FinancialLedgerEntry) => {
      if (category === 'all') return true;
      return classifyLedgerCategory(entry) === category;
    };

    const inRange = (dateStr: string, from: Date, to: Date) => {
      const d = new Date(`${dateStr}T12:00:00`);
      if (Number.isNaN(d.getTime())) return false;
      return d >= from && d <= to;
    };

    const currentRows = combined.filter(
      (e) => matchesCategory(e) && inRange(e.entryDate, start, end),
    );
    const prevRows = combined.filter(
      (e) => matchesCategory(e) && inRange(e.entryDate, prevStart, prevEnd),
    );

    const salesTotal = currentRows
      .filter((e) => e.type === 'pemasukan')
      .reduce((s, e) => s + e.amount, 0);
    const purchaseTotal = currentRows
      .filter((e) => e.type === 'pengeluaran')
      .reduce((s, e) => s + e.amount, 0);
    const margin = salesTotal - purchaseTotal;

    const prevSales = prevRows
      .filter((e) => e.type === 'pemasukan')
      .reduce((s, e) => s + e.amount, 0);
    const prevPurchase = prevRows
      .filter((e) => e.type === 'pengeluaran')
      .reduce((s, e) => s + e.amount, 0);
    const prevMargin = prevSales - prevPurchase;

    const calcPctDelta = (curr: number, prev: number): number | null => {
      if (prev === 0) return null;
      return Math.round(((curr - prev) / Math.abs(prev)) * 1000) / 10;
    };

    const confirmedOrdersInRange = confirmedOrders.filter((o) => {
      const dateStr = extractOrderDateStr(o) || todayIso;
      return inRange(dateStr, start, end);
    });
    const confirmedOrderCodes = new Set(
      confirmedOrdersInRange.map((o) => o.orderCode).filter(Boolean),
    );

    const petasolLitersSoldFromOrders = confirmedOrdersInRange.reduce((sum, o) => {
      const orderLiters = o.items.reduce((s, item) => {
        const nm = item.productName.toLowerCase();
        if (!nm.includes('petasol')) return s;
        if (item.unit.toLowerCase().includes('20l') || nm.includes('20 liter')) {
          return s + item.quantity * 20;
        }
        return s + item.quantity;
      }, 0);
      return sum + orderLiters;
    }, 0);

    const petasolLitersFromNonOrderLedger = currentRows
      .filter(
        (e) =>
          e.type === 'pemasukan' &&
          classifyLedgerCategory(e) === 'petasol' &&
          !e.id.startsWith('ord-virt-') &&
          (!e.referenceCode || !confirmedOrderCodes.has(e.referenceCode)),
      )
      .reduce((sum, e) => sum + Math.round(e.amount / 10500), 0);

    const totalPetasolSoldLiters =
      petasolLitersSoldFromOrders + petasolLitersFromNonOrderLedger;

    const totalRawPlasticKg = effectiveRawStocks.reduce((s, r) => s + r.weightKg, 0);
    const totalBatchOutputLiters = effectiveBatches.reduce(
      (s, b) => s + b.outputPetasolLiters,
      0,
    );

    const bucketMap = new Map<string, ChartPoint>();
    const groupByDay = period === '7d' || period === '30d' || period === 'month';

    for (const row of currentRows) {
      const key = groupByDay ? row.entryDate : row.entryDate.slice(0, 7);
      const existing = bucketMap.get(key) ?? {
        label: groupByDay
          ? `${row.entryDate.slice(8, 10)}/${row.entryDate.slice(5, 7)}`
          : row.entryDate.slice(0, 7),
        sales: 0,
        purchases: 0,
      };
      if (row.type === 'pemasukan') {
        existing.sales += row.amount;
      } else {
        existing.purchases += row.amount;
      }
      bucketMap.set(key, existing);
    }

    const chartPoints = Array.from(bucketMap.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, v]) => v);

    const categoryTotals: Record<
      Exclude<CategoryFilter, 'all'>,
      { label: string; sales: number; purchases: number }
    > = {
      petasol: { label: 'Petasol (BBM Alternatif)', sales: 0, purchases: 0 },
      mesin_faspol: { label: 'Unit Mesin FASPOL & LKPP', sales: 0, purchases: 0 },
      turunan: { label: 'Produk Daur Ulang & Operasional', sales: 0, purchases: 0 },
      bahan_baku: { label: 'Pengadaan Bahan Baku Plastik', sales: 0, purchases: 0 },
    };

    for (const row of currentRows) {
      const cat = classifyLedgerCategory(row) as Exclude<CategoryFilter, 'all'>;
      if (row.type === 'pemasukan') {
        categoryTotals[cat].sales += row.amount;
      } else {
        categoryTotals[cat].purchases += row.amount;
      }
    }

    const compositionList = Object.entries(categoryTotals).map(([key, val]) => ({
      key,
      label: val.label,
      total: val.sales + val.purchases,
      sales: val.sales,
      purchases: val.purchases,
    }));
    const maxComposition = Math.max(...compositionList.map((c) => c.total), 1);

    const topTransactions = [...currentRows]
      .sort((a, b) => b.amount - a.amount)
      .slice(0, compact ? 4 : 6);

    const paymentMethodTotals: Record<
      PaymentMethod,
      { method: PaymentMethod; label: string; count: number; amount: number }
    > = {
      transfer_bank: {
        method: 'transfer_bank',
        label: PAYMENT_METHOD_LABEL.transfer_bank,
        count: 0,
        amount: 0,
      },
      qris: {
        method: 'qris',
        label: PAYMENT_METHOD_LABEL.qris,
        count: 0,
        amount: 0,
      },
      cod: {
        method: 'cod',
        label: PAYMENT_METHOD_LABEL.cod,
        count: 0,
        amount: 0,
      },
    };
    for (const o of orders) {
      if (o.status === 'dibatalkan') continue;
      const m: PaymentMethod = o.paymentMethod ?? 'cod';
      paymentMethodTotals[m].count += 1;
      paymentMethodTotals[m].amount += o.totalAmount;
    }
    const paymentBreakdown = Object.values(paymentMethodTotals);
    const totalOrderPayAmount = Math.max(
      paymentBreakdown.reduce((s, p) => s + p.amount, 0),
      1,
    );

    return {
      salesTotal,
      purchaseTotal,
      margin,
      marginDeltaPct: calcPctDelta(margin, prevMargin),
      salesDeltaPct: calcPctDelta(salesTotal, prevSales),
      totalPetasolSoldLiters,
      totalRawPlasticKg,
      totalBatchOutputLiters,
      chartPoints,
      compositionList,
      maxComposition,
      topTransactions,
      paymentBreakdown,
      totalOrderPayAmount,
      usingFallback: !cloudLoaded && ledger.length === 0,
    };
  }, [
    effectiveLedger,
    effectiveRawStocks,
    effectiveBatches,
    orders,
    period,
    category,
    compact,
    cloudLoaded,
    ledger.length,
  ]);

  const maxChartVal = Math.max(
    ...analytics.chartPoints.flatMap((p) => [p.sales, p.purchases]),
    1,
  );

  return (
    <section className="space-y-4">
      {/* Header & Filter Bar */}
      <div className="cprep-card p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-2.5">
          <BarChart3 className="w-5 h-5 text-[var(--accent-text)] shrink-0 mt-0.5" />
          <div>
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
              Statistika Penjualan &amp; Pembelian BSB
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Perbandingan nilai penjualan Petasol/produk dengan pengadaan bahan baku &amp;
              operasional.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center border-[3px] border-[var(--border)] bg-[var(--bg)] divide-x-[2px] divide-[var(--border)]">
            {PERIOD_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setPeriod(opt.value)}
                className={`px-3 py-1.5 font-ui text-xs font-semibold uppercase tracking-wide transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  period === opt.value
                    ? 'bg-[var(--surface-inverted)] text-[var(--on-inverted)]'
                    : 'text-[var(--text-primary)] hover:bg-[var(--surface-inverted)] hover:text-[var(--on-inverted)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Filter kategori transaksi"
            value={category}
            onChange={(e) => setCategory(e.target.value as CategoryFilter)}
            className="ds-input px-3 py-2 text-xs font-semibold"
          >
            {CATEGORY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                Kategori: {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="cprep-card p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-[var(--text-muted)] font-medium">Total Nilai Penjualan</p>
            {analytics.salesDeltaPct === null ? (
              <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[var(--accent-text)]">
                {analytics.salesTotal > 0 ? 'Periode Baru' : '0%'}
              </span>
            ) : (
              <span
                className={`inline-flex items-center gap-0.5 text-[11px] font-mono font-semibold ${
                  analytics.salesDeltaPct >= 0
                    ? 'text-[var(--ok-text)]'
                    : 'text-[var(--err-text)]'
                }`}
              >
                {analytics.salesDeltaPct >= 0 ? (
                  <ArrowUpRight className="w-3.5 h-3.5" />
                ) : (
                  <ArrowDownRight className="w-3.5 h-3.5" />
                )}
                {analytics.salesDeltaPct >= 0 ? '+' : ''}
                {analytics.salesDeltaPct}%
              </span>
            )}
          </div>
          <p className="font-mono text-xl font-bold text-[var(--accent-text)] tabular-nums mt-1">
            {formatRupiah(analytics.salesTotal)}
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-2">
            Petasol, replika FASPOL &amp; produk turunan
          </p>
        </div>

        <div className="cprep-card p-5">
          <p className="text-xs text-[var(--text-muted)] font-medium">
            Total Pembelian &amp; Pengadaan
          </p>
          <p className="font-mono text-xl font-bold text-[var(--ok-text)] tabular-nums mt-1">
            {formatRupiah(analytics.purchaseTotal)}
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-2">
            Bahan baku plastik warga, perumahan &amp; reaktor
          </p>
        </div>

        <div className="cprep-surface-strong p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-[var(--text-muted)] font-medium">Selisih / Margin Kotor</p>
            {analytics.marginDeltaPct === null ? (
              <span
                className={`inline-flex items-center gap-0.5 text-[11px] font-semibold ${
                  analytics.margin >= 0 ? 'text-[var(--ok-text)]' : 'text-[var(--err-text)]'
                }`}
              >
                {analytics.margin !== 0 ? 'Periode Baru' : '0%'}
              </span>
            ) : (
              <span
                className={`inline-flex items-center gap-0.5 text-[11px] font-mono font-semibold ${
                  analytics.marginDeltaPct >= 0
                    ? 'text-[var(--ok-text)]'
                    : 'text-[var(--err-text)]'
                }`}
              >
                {analytics.marginDeltaPct >= 0 ? (
                  <ArrowUpRight className="w-3.5 h-3.5" />
                ) : (
                  <ArrowDownRight className="w-3.5 h-3.5" />
                )}
                {analytics.marginDeltaPct >= 0 ? '+' : ''}
                {analytics.marginDeltaPct}%
              </span>
            )}
          </div>
          <p className="font-mono text-xl font-bold text-[var(--text-primary)] tabular-nums mt-1">
            {formatRupiah(analytics.margin)}
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-2">
            Dibanding periode pembanding sebelumnya
          </p>
        </div>

        <div className="cprep-card p-5">
          <p className="text-xs text-[var(--text-muted)] font-medium">
            Volume Penjualan &amp; Bahan Masuk
          </p>
          <div className="flex items-baseline gap-3 mt-1">
            <span className="inline-flex items-center gap-1 font-mono text-lg font-bold text-[var(--text-primary)] tabular-nums">
              <Droplets className="w-4 h-4 text-[var(--accent-text)]" />
              {analytics.totalPetasolSoldLiters.toLocaleString('id-ID')} L
            </span>
            <span className="text-[var(--border)]">/</span>
            <span className="inline-flex items-center gap-1 font-mono text-lg font-bold text-[var(--text-primary)] tabular-nums">
              <PackageCheck className="w-4 h-4 text-[var(--ok-text)]" />
              {analytics.totalRawPlasticKg.toLocaleString('id-ID')} kg
            </span>
          </div>
          <p className="text-xs text-[var(--text-muted)] mt-2">
            Output batch tercatat:{' '}
            <span className="tabular-nums font-semibold text-[var(--text-primary)]">
              {analytics.totalBatchOutputLiters} L
            </span>
          </p>
        </div>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Grouped Trend Bar Chart */}
        <div className="xl:col-span-7 cprep-card p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
                Grafik Tren Penjualan vs Pembelian
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Arahkan kursor pada batang grafik untuk melihat rincian nominal Rupiah.
              </p>
            </div>
            <div className="flex items-center gap-4 text-xs">
              <span className="inline-flex items-center gap-1.5 text-[var(--text-primary)] font-medium">
                <span className="w-3 h-3 border border-[var(--border)] bg-[var(--chart-primary)] inline-block" />
                Penjualan
              </span>
              <span className="inline-flex items-center gap-1.5 text-[var(--text-primary)] font-medium">
                <span className="w-3 h-3 border border-[var(--border)] bg-[var(--chart-secondary)] inline-block" />
                Pembelian
              </span>
            </div>
          </div>

          {analytics.chartPoints.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-[var(--text-muted)] bg-[var(--bg)] border-[3px] border-[var(--border)]">
              Tidak ada transaksi pada rentang periode dan kategori yang dipilih.
            </div>
          ) : (
            <div className="space-y-3">
              <div className="relative h-60 w-full">
                <svg
                  viewBox={`0 0 ${Math.max(analytics.chartPoints.length * 90, 360)} 210`}
                  className="w-full h-full overflow-visible"
                  role="img"
                  aria-label="Grafik batang perbandingan penjualan dan pembelian BSB"
                >
                  {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
                    const y = 175 - ratio * 150;
                    return (
                      <line
                        key={ratio}
                        x1="0"
                        y1={y}
                        x2={Math.max(analytics.chartPoints.length * 90, 360)}
                        y2={y}
                        stroke="var(--border)"
                        strokeDasharray="3 3"
                      />
                    );
                  })}

                  {analytics.chartPoints.map((pt, idx) => {
                    const groupX = idx * 90 + 20;
                    const salesH = Math.max(
                      (pt.sales / maxChartVal) * 150,
                      pt.sales > 0 ? 4 : 0,
                    );
                    const purchH = Math.max(
                      (pt.purchases / maxChartVal) * 150,
                      pt.purchases > 0 ? 4 : 0,
                    );
                    const isHovered = hoveredIdx === idx;
                    return (
                      <g
                        key={pt.label}
                        onMouseEnter={() => setHoveredIdx(idx)}
                        onMouseLeave={() => setHoveredIdx(null)}
                        className="cursor-pointer"
                      >
                        <rect
                          x={groupX - 6}
                          y={16}
                          width={64}
                          height={170}
                          rx={0}
                          fill={isHovered ? 'var(--surface-hover)' : 'transparent'}
                        />
                        <rect
                          x={groupX}
                          y={175 - salesH}
                          width={22}
                          height={salesH}
                          rx={0}
                          fill="var(--chart-primary)"
                        />
                        <rect
                          x={groupX + 26}
                          y={175 - purchH}
                          width={22}
                          height={purchH}
                          rx={0}
                          fill="var(--chart-secondary)"
                        />
                        <text
                          x={groupX + 24}
                          y={196}
                          textAnchor="middle"
                          fontSize="11"
                          fill="var(--text-muted)"
                          fontFamily="var(--font-mono)"
                        >
                          {pt.label}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* Interactive Tooltip Strip */}
              <div className="px-3.5 py-2.5 cprep-surface-strong flex flex-wrap items-center justify-between gap-3 text-xs">
                {hoveredIdx !== null && analytics.chartPoints[hoveredIdx] ? (
                  <>
                    <span className="font-semibold text-[var(--text-primary)]">
                      Periode {analytics.chartPoints[hoveredIdx].label}
                    </span>
                    <div className="flex items-center gap-4 tabular-nums">
                      <span className="text-[var(--accent-text)] font-semibold">
                        Penjualan: {formatRupiah(analytics.chartPoints[hoveredIdx].sales)}
                      </span>
                      <span className="text-[var(--ok-text)] font-semibold">
                        Pembelian:{' '}
                        {formatRupiah(analytics.chartPoints[hoveredIdx].purchases)}
                      </span>
                    </div>
                  </>
                ) : (
                  <span className="text-[var(--text-muted)] flex items-center gap-1.5">
                    <TrendingUp className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                    Menampilkan {analytics.chartPoints.length} titik periode transaksi
                    {analytics.usingFallback
                      ? ' (menggunakan referensi data awal BSB hingga basis data cloud dimuat)'
                      : ''}
                    .
                  </span>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Composition & Top Transactions */}
        <div className="xl:col-span-5 space-y-6">
          <div className="cprep-card p-6 space-y-4">
            <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
              Komposisi Penjualan &amp; Pembelian per Kategori
            </h3>
            <div className="space-y-3.5">
              {analytics.compositionList.map((item) => {
                const widthPct = Math.round(
                  (item.total / analytics.maxComposition) * 100,
                );
                return (
                  <div key={item.key} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[var(--text-primary)] truncate">
                        {item.label}
                      </span>
                      <span className="font-bold text-[var(--accent-text)] tabular-nums shrink-0">
                        {formatRupiah(item.total)}
                      </span>
                    </div>
                    <div className="h-3 w-full bg-[var(--bg)] border-[2px] border-[var(--border)] overflow-hidden flex">
                      <div
                        className="h-full bg-[var(--chart-primary)]"
                        style={{
                          width: `${
                            item.total > 0
                              ? Math.round((item.sales / analytics.maxComposition) * 100)
                              : 0
                          }%`,
                        }}
                      />
                      <div
                        className="h-full bg-[var(--chart-secondary)]"
                        style={{
                          width: `${
                            item.total > 0
                              ? Math.round(
                                  (item.purchases / analytics.maxComposition) * 100,
                                )
                              : 0
                          }%`,
                        }}
                      />
                    </div>
                    {widthPct === 0 && (
                      <p className="text-[11px] text-[var(--text-muted)]">
                        Belum ada transaksi pada filter ini
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="cprep-card overflow-hidden">
            <div className="px-6 py-4 border-b-[3px] border-[var(--border)]">
              <h3 className="font-display text-lg font-bold uppercase text-[var(--text-primary)]">
                Transaksi Nilai Terbesar
              </h3>
            </div>
            <div className="divide-y-[2px] divide-[var(--border)]">
              {analytics.topTransactions.map((tx) => (
                <div
                  key={tx.id}
                  className="px-6 py-3 flex items-center justify-between gap-3 text-xs hover:bg-[var(--surface-hover)] transition-colors"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-[var(--text-primary)] truncate">
                      {tx.category}
                    </p>
                    <p className="text-[var(--text-muted)] truncate">{tx.description}</p>
                  </div>
                  <span
                    className={`font-mono font-bold tabular-nums shrink-0 ${
                      tx.type === 'pemasukan'
                        ? 'text-[var(--ok-text)]'
                        : 'text-[var(--err-text)]'
                    }`}
                  >
                    {tx.type === 'pemasukan' ? '+' : '-'}
                    {formatRupiah(tx.amount)}
                  </span>
                </div>
              ))}
              {analytics.topTransactions.length === 0 && (
                <div className="px-6 py-6 text-center text-xs text-[var(--text-muted)]">
                  Belum ada transaksi untuk ditampilkan.
                </div>
              )}
            </div>
          </div>

          <div className="cprep-card p-6 space-y-3">
            <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
              Rekap Metode Pembayaran Pesanan Aktif
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {analytics.paymentBreakdown.map((item) => {
                const sharePct = Math.round(
                  (item.amount / analytics.totalOrderPayAmount) * 100,
                );
                return (
                  <div
                    key={item.method}
                    className="p-3.5 cprep-surface-strong space-y-1"
                  >
                    <p className="text-xs font-medium text-[var(--text-muted)]">{item.label}</p>
                    <p className="text-sm font-bold text-[var(--text-primary)] tabular-nums">
                      {formatRupiah(item.amount)}
                    </p>
                    <p className="text-[11px] font-semibold text-[var(--accent-text)] tabular-nums">
                      {item.count} pesanan ({sharePct}%)
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
