'use client';

import {
  CheckCircle2,
  Clock,
  CreditCard,
  Download,
  Package,
  Truck,
  XCircle,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { BSB_PAYMENT_CHANNELS, PAYMENT_METHOD_LABEL } from '../../data/bsbInitialData';
import { formatRupiah } from '../../lib/validators';
import type {
  Order,
  OrderStatus,
  PaymentChannelSettings,
  PaymentMethod,
} from '../../types/bsb';
import { QrisPreviewCard } from '../shared/QrisPreviewCard';
import { DeliveryMapView } from './DeliveryMapView';

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

interface OrderStatusTrackerProps {
  orders: Order[];
  paymentConfig?: PaymentChannelSettings;
  onCancelOrder: (orderId: string) => Promise<void>;
  onSubmitOrderPayment?: (
    orderId: string,
    payload: { method: PaymentMethod; referenceNumber?: string; detail?: string },
  ) => Promise<void>;
}

const PIPELINE: { key: OrderStatus; label: string }[] = [
  { key: 'pesan', label: 'Pesan' },
  { key: 'proses', label: 'Proses' },
  { key: 'antar', label: 'Antar' },
  { key: 'selesai', label: 'Selesai' },
];

const STATUS_BADGE: Record<OrderStatus, string> = {
  pesan: 'Menunggu Konfirmasi',
  proses: 'Sedang Diproses / Dikemas',
  antar: 'Dalam Pengantaran',
  selesai: 'Pesanan Selesai',
  dibatalkan: 'Dibatalkan',
};

export const OrderStatusTracker: React.FC<OrderStatusTrackerProps> = ({
  orders,
  paymentConfig = BSB_PAYMENT_CHANNELS,
  onCancelOrder,
  onSubmitOrderPayment,
}) => {
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(
    orders[0]?.id ?? null,
  );
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [payFormOrderId, setPayFormOrderId] = useState<string | null>(null);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('transfer_bank');
  const [payDetail, setPayDetail] = useState('');
  const [payRef, setPayRef] = useState('');
  const [payQrisAmount, setPayQrisAmount] = useState<number>(0);
  const [submittingPay, setSubmittingPay] = useState(false);
  const [payFeedback, setPayFeedback] = useState('');
  const [payError, setPayError] = useState('');

  const filteredOrders = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (q) {
        const itemText = o.items.map((i) => i.productName.toLowerCase()).join(' ');
        return (
          o.orderCode.toLowerCase().includes(q) ||
          o.buyerName.toLowerCase().includes(q) ||
          itemText.includes(q)
        );
      }
      return true;
    });
  }, [orders, statusFilter, searchTerm]);

  if (orders.length === 0) {
    return (
      <div className="cprep-card p-10 text-center">
        <Package className="w-8 h-8 text-[var(--accent-text)] mx-auto mb-3" />
        <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
          Belum Ada Riwayat Pesanan
        </h3>
        <p className="text-sm text-[var(--text-muted)] mt-1">
          Pesanan yang Anda kirim dari keranjang belanja akan tampil di sini lengkap
          dengan status dan peta pengantaran.
        </p>
      </div>
    );
  }

  const activeOrder =
    filteredOrders.find((o) => o.id === selectedOrderId) ??
    filteredOrders[0] ??
    orders[0];

  const getStepIndex = (status: OrderStatus): number => {
    const idx = PIPELINE.findIndex((p) => p.key === status);
    return idx;
  };

  const handleDownloadInvoice = (order: Order) => {
    const payLabel = PAYMENT_METHOD_LABEL[order.paymentMethod ?? 'cod'];
    const payState =
      order.paymentStatus === 'terkonfirmasi'
        ? 'TERKONFIRMASI / LUNAS'
        : order.paymentStatus === 'ditolak'
          ? 'DITOLAK / PERLU VERIFIKASI ULANG'
          : 'MENUNGGU VERIFIKASI ADMIN';
    const rawCreated = order.createdAt as
      | string
      | number
      | { toDate?: () => Date }
      | undefined;
    let createdStr = '-';
    if (typeof rawCreated === 'string' || typeof rawCreated === 'number') {
      const parsedDate = new Date(rawCreated);
      if (!Number.isNaN(parsedDate.getTime())) {
        createdStr = parsedDate.toLocaleString('id-ID');
      }
    } else if (
      rawCreated &&
      typeof rawCreated === 'object' &&
      typeof rawCreated.toDate === 'function'
    ) {
      createdStr = rawCreated.toDate().toLocaleString('id-ID');
    }

    const rowsHtml = order.items
      .map(
        (item) => `
          <tr>
            <td>${escapeHtml(item.productName)}</td>
            <td style="text-align:center;">${item.quantity} ${escapeHtml(item.unit)}</td>
            <td style="text-align:right;">${escapeHtml(formatRupiah(item.unitPrice))}</td>
            <td style="text-align:right;font-weight:700;">${escapeHtml(formatRupiah(item.subtotal))}</td>
          </tr>
        `,
      )
      .join('');

    const html = `<!doctype html>
<html lang="id">
<head>
  <meta charset="utf-8" />
  <title>Nota Pesanan ${escapeHtml(order.orderCode)} - Bank Sampah Banjarnegara</title>
  <style>
    body { font-family: 'Space Mono', monospace, sans-serif; color: #000000; background: #FFFFFF; margin: 32px auto; max-width: 760px; padding: 0 20px; }
    .header { border-bottom: 5px solid #000000; padding-bottom: 14px; display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
    .brand h1 { margin: 0; font-size: 20px; color: #000000; text-transform: uppercase; letter-spacing: 0.04em; }
    .brand p { margin: 4px 0 0; font-size: 12px; color: #000000; }
    .meta { text-align: right; font-size: 12px; }
    .meta strong { font-size: 14px; color: #000000; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; margin: 18px 0; font-size: 13px; background: #F0F0F0; padding: 14px; border: 3px solid #000000; }
    table { width: 100%; border-collapse: collapse; margin: 16px 0; font-size: 13px; border: 3px solid #000000; }
    th, td { border-bottom: 1px solid #000000; padding: 10px 8px; text-align: left; }
    th { background: #000000; color: #FFFFFF; font-weight: 700; text-transform: uppercase; }
    .total-row td { border-top: 3px solid #000000; font-size: 15px; font-weight: 700; color: #000000; background: #F0F0F0; }
    .footer { margin-top: 24px; padding-top: 12px; border-top: 3px solid #000000; font-size: 11px; color: #000000; display: flex; justify-content: space-between; }
    @media print { body { margin: 0; } }
  </style>
</head>
<body>
  <div class="header">
    <div class="brand">
      <h1>BANK SAMPAH BANJARNEGARA (BSB)</h1>
      <p>Workshop FASPOL &amp; Produksi Petasol · Desa Kasilib, Kec. Wanadadi, Kab. Banjarnegara</p>
      <p>Rekening Resmi: ${escapeHtml(paymentConfig.bankName)} (${escapeHtml(paymentConfig.accountNumber)} a.n. ${escapeHtml(paymentConfig.accountHolder)})</p>
    </div>
    <div class="meta">
      <div>NOTA PESANAN RESMI</div>
      <strong>${escapeHtml(order.orderCode)}</strong>
      <div>Tanggal: ${escapeHtml(createdStr)}</div>
    </div>
  </div>
  <div class="grid">
    <div>
      <div><strong>Pemesan:</strong> ${escapeHtml(order.buyerName)}</div>
      <div><strong>Kontak / WA:</strong> ${escapeHtml(order.buyerPhone)}</div>
      <div><strong>Alamat Kirim:</strong> ${escapeHtml(order.deliveryAddress)}</div>
      <div><strong>Jarak Estimasi:</strong> ${order.distanceKm} km</div>
    </div>
    <div>
      <div><strong>Status Pesanan:</strong> ${escapeHtml(STATUS_BADGE[order.status])}</div>
      <div><strong>Metode Bayar:</strong> ${escapeHtml(payLabel)}</div>
      <div><strong>Status Pembayaran:</strong> ${escapeHtml(payState)}</div>
      ${order.paymentReference ? `<div><strong>No. Ref Bayar:</strong> ${escapeHtml(order.paymentReference)}</div>` : ''}
    </div>
  </div>
  <table>
    <thead>
      <tr>
        <th>Nama Produk</th>
        <th style="text-align:center;">Qty</th>
        <th style="text-align:right;">Harga Satuan</th>
        <th style="text-align:right;">Subtotal</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
      <tr class="total-row">
        <td colspan="3" style="text-align:right;">TOTAL TAGIHAN</td>
        <td style="text-align:right;">${escapeHtml(formatRupiah(order.totalAmount))}</td>
      </tr>
    </tbody>
  </table>
  ${order.notes ? `<p style="font-size:12px;"><strong>Catatan Pesanan:</strong> ${escapeHtml(order.notes)}</p>` : ''}
  <div class="footer">
    <span>Dokumen ini dicetak otomatis dari Portal Pembeli Bank Sampah Banjarnegara.</span>
    <span>Teknologi Fast Pyrolysis (FASPOL) · Petasol CN 54</span>
  </div>
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Nota_${order.orderCode}.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setPayFeedback(`Nota pesanan ${order.orderCode} berhasil diunduh (siap cetak / simpan PDF).`);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Left: List of buyer orders */}
      <div className="lg:col-span-5 space-y-3">
        <div className="cprep-card p-3.5 space-y-2.5">
          <input
            type="search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Cari kode pesanan atau nama produk..."
            className="w-full ds-input px-3 py-1.5 text-xs"
          />
          <div className="flex flex-wrap gap-1.5">
            {(['all', 'pesan', 'proses', 'antar', 'selesai', 'dibatalkan'] as const).map(
              (st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1 text-[10px] font-bold uppercase tracking-wider border-2 border-[var(--border)] cursor-pointer whitespace-nowrap ${
                    statusFilter === st
                      ? 'bg-[var(--surface-inverted)] text-[var(--on-inverted)]'
                      : 'bg-[var(--bg)] text-[var(--text-primary)] hover:bg-[var(--surface-strong)]'
                  }`}
                >
                  {st === 'all' ? `Semua (${orders.length})` : st.charAt(0).toUpperCase() + st.slice(1)}
                </button>
              ),
            )}
          </div>
        </div>

        {filteredOrders.length === 0 ? (
          <div className="cprep-card p-6 text-center text-xs text-[var(--text-muted)]">
            Tidak ada pesanan yang cocok dengan filter status atau pencarian ini.
          </div>
        ) : (
          filteredOrders.map((order) => {
            const isSelected = order.id === activeOrder.id;
            return (
              <button
                key={order.id}
                type="button"
                onClick={() => {
                  setSelectedOrderId(order.id);
                  setPayError('');
                  setPayFeedback('');
                  setPayFormOrderId(null);
                }}
                className={`w-full text-left p-5 transition-colors cursor-pointer ${
                  isSelected
                    ? 'bg-[var(--surface-inverted)] text-[var(--on-inverted)] border-[5px] border-[var(--border)]'
                    : 'bg-[var(--surface)] border-[3px] border-[var(--border)] text-[var(--text-primary)] hover:bg-[var(--surface-strong)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className={`font-mono text-xs font-bold ${isSelected ? 'text-[var(--on-inverted)]' : 'text-[var(--text-primary)]'}`}>
                    {order.orderCode}
                  </span>
                  <span className={`text-xs font-ui font-semibold uppercase tracking-wide ${isSelected ? 'text-[var(--on-inverted)]' : 'text-[var(--text-secondary)]'}`}>
                    {STATUS_BADGE[order.status]}
                  </span>
                </div>

                <p className={`text-sm font-bold mt-1.5 ${isSelected ? 'text-[var(--on-inverted)]' : 'text-[var(--text-primary)]'}`}>
                  {order.items.map((i) => `${i.productName} (${i.quantity})`).join(', ')}
                </p>

                <div className={`mt-3 flex flex-wrap items-center justify-between gap-2 text-xs ${isSelected ? 'text-[var(--on-inverted)]' : 'text-[var(--text-muted)]'}`}>
                  <span className="font-ui">
                    {PAYMENT_METHOD_LABEL[order.paymentMethod ?? 'cod']} · Jarak{' '}
                    <span className="font-mono tabular-nums">{order.distanceKm} km</span>
                  </span>
                  <span className={`font-mono font-bold tabular-nums ${isSelected ? 'text-[var(--on-inverted)]' : 'text-[var(--text-primary)]'}`}>
                    {formatRupiah(order.totalAmount)}
                  </span>
                </div>
              </button>
            );
          })
        )}
      </div>

      {/* Right: Detailed timeline & live map route */}
      <div className="lg:col-span-7 cprep-card p-6 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b-[3px] border-[var(--border)]">
          <div>
            <p className="font-mono text-xs text-[var(--text-primary)] font-bold">
              {activeOrder.orderCode}
            </p>
            <h3 className="font-display text-lg uppercase text-[var(--text-primary)] mt-0.5">
              {activeOrder.buyerName}
            </h3>
            <p className="text-xs text-[var(--text-muted)] mt-1">
              {activeOrder.deliveryAddress}
            </p>
            <div className="mt-2 inline-flex flex-wrap items-center gap-2 text-xs text-[var(--text-primary)] bg-[var(--surface-strong)] border-[3px] border-[var(--border)] px-2.5 py-1.5">
              <CreditCard className="w-3.5 h-3.5 text-[var(--text-primary)] shrink-0" />
              <span className="font-semibold text-[var(--text-primary)]">
                {PAYMENT_METHOD_LABEL[activeOrder.paymentMethod ?? 'cod']}
              </span>
              {activeOrder.paymentDetail && (
                <span className="text-[var(--text-muted)]">· {activeOrder.paymentDetail}</span>
              )}
              <span
                className={`text-xs font-semibold ${
                  activeOrder.paymentStatus === 'terkonfirmasi'
                    ? 'text-[var(--ok-text)]'
                    : activeOrder.paymentStatus === 'ditolak'
                      ? 'text-[var(--err-text)]'
                      : 'text-[var(--warn-text)]'
                }`}
              >
                ·{' '}
                {activeOrder.paymentStatus === 'terkonfirmasi'
                  ? 'Pembayaran Terkonfirmasi'
                  : activeOrder.paymentStatus === 'ditolak'
                    ? 'Bukti Ditolak — Kirim Ulang'
                    : 'Menunggu Verifikasi'}
              </span>
            </div>
            {activeOrder.paymentReference && (
              <p className="text-xs text-[var(--text-muted)] mt-1">
                Ref Bayar: {activeOrder.paymentReference}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => handleDownloadInvoice(activeOrder)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 cprep-btn-glass text-xs cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-[var(--accent-text)]" />
              <span>Unduh Nota</span>
            </button>
            {onSubmitOrderPayment &&
              activeOrder.status !== 'dibatalkan' &&
              activeOrder.paymentStatus !== 'terkonfirmasi' && (
                <button
                  type="button"
                  onClick={() => {
                    setPayError('');
                    setPayFeedback('');
                    if (payFormOrderId === activeOrder.id) {
                      setPayFormOrderId(null);
                    } else {
                      setPayFormOrderId(activeOrder.id);
                      setPayMethod(activeOrder.paymentMethod ?? 'transfer_bank');
                      setPayDetail(activeOrder.paymentDetail || '');
                      setPayRef(activeOrder.paymentReference || '');
                      setPayQrisAmount(activeOrder.totalAmount);
                    }
                  }}
                  className="px-3.5 py-1.5 cprep-btn-secondary text-xs cursor-pointer whitespace-nowrap"
                >
                  {payFormOrderId === activeOrder.id
                    ? 'Tutup Form Bayar'
                    : 'Bayar / Kirim Bukti Bayar'}
                </button>
              )}
            {activeOrder.status === 'pesan' && (
              <button
                type="button"
                disabled={cancellingId === activeOrder.id}
                onClick={async () => {
                  setPayError('');
                  setPayFeedback('');
                  setCancellingId(activeOrder.id);
                  try {
                    await onCancelOrder(activeOrder.id);
                    setPayFormOrderId(null);
                    setPayFeedback(`Pesanan ${activeOrder.orderCode} berhasil dibatalkan.`);
                  } catch (err) {
                    setPayError(
                      err instanceof Error
                        ? err.message
                        : 'Gagal membatalkan pesanan.',
                    );
                  } finally {
                    setCancellingId(null);
                  }
                }}
                className="px-3 py-1.5 text-xs raw-btn-destructive cursor-pointer whitespace-nowrap"
              >
                {cancellingId === activeOrder.id ? 'Membatalkan...' : 'Batalkan Pesanan'}
              </button>
            )}
          </div>
        </div>

        {payError && (
          <div role="alert" className="p-3 ds-status-err text-xs font-semibold">
            {payError}
          </div>
        )}

        {payFeedback && (
          <div className="p-3 cprep-surface-strong text-xs font-medium text-[var(--text-primary)]">
            {payFeedback}
          </div>
        )}

        {onSubmitOrderPayment && payFormOrderId === activeOrder.id && (
          <form
            noValidate
            onSubmit={async (e) => {
              e.preventDefault();
              setPayFeedback('');
              setPayError('');
              if (payMethod === 'transfer_bank' && !payDetail.trim() && !payRef.trim()) {
                setPayError(
                  'Isi nama pengirim/rekening atau nomor referensi transfer bank sebelum mengirim bukti bayar.',
                );
                return;
              }
              setSubmittingPay(true);
              try {
                const qrisNote =
                  payMethod === 'qris' && payQrisAmount > 0
                    ? `Nominal QRIS: ${formatRupiah(payQrisAmount)}`
                    : '';
                const combinedDetail = [payDetail.trim(), qrisNote]
                  .filter(Boolean)
                  .join(' · ');
                await onSubmitOrderPayment(activeOrder.id, {
                  method: payMethod,
                  referenceNumber: payRef.trim() || undefined,
                  detail: combinedDetail || undefined,
                });
                setPayFormOrderId(null);
                setPayFeedback(
                  `Bukti pembayaran pesanan ${activeOrder.orderCode} berhasil dikirim untuk diverifikasi Admin BSB.`,
                );
              } catch (err) {
                setPayError(
                  err instanceof Error
                    ? err.message
                    : 'Gagal mengirim bukti pembayaran. Silakan coba kembali.',
                );
              } finally {
                setSubmittingPay(false);
              }
            }}
            className="p-4 bg-[var(--surface-strong)] border-[3px] border-[var(--border)] space-y-3"
          >
            <p className="font-display text-xs uppercase tracking-wider text-[var(--text-primary)]">
              Kirim Bukti Pembayaran Pesanan ({formatRupiah(activeOrder.totalAmount)})
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-display text-[11px] uppercase tracking-wider text-[var(--text-primary)] mb-1">
                  Metode Bayar
                </label>
                <select
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                  className="w-full ds-input px-2.5 py-1.5 text-xs"
                >
                  <option value="transfer_bank">Transfer Bank</option>
                  <option value="qris">QRIS BSB</option>
                  <option value="cod">Bayar di Tempat (COD)</option>
                </select>
              </div>
              <div>
                <label className="block font-display text-[11px] uppercase tracking-wider text-[var(--text-primary)] mb-1">
                  Nama Pengirim / Rekening
                </label>
                <input
                  type="text"
                  value={payDetail}
                  onChange={(e) => setPayDetail(e.target.value)}
                  placeholder="Bank Jateng / a.n. Pemesan"
                  className="w-full ds-input px-2.5 py-1.5 text-xs"
                />
              </div>
              <div>
                <label className="block font-display text-[11px] uppercase tracking-wider text-[var(--text-primary)] mb-1">
                  No. Referensi Transfer
                </label>
                <input
                  type="text"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                  placeholder="TRF-..."
                  className="w-full ds-input px-2.5 py-1.5 text-xs"
                />
              </div>
            </div>
            {payMethod === 'qris' && (
              <QrisPreviewCard
                config={paymentConfig}
                amount={payQrisAmount || activeOrder.totalAmount}
                editableAmount={paymentConfig.qrisAllowCustomAmount !== false}
                onAmountChange={setPayQrisAmount}
                compact
                title="Scan QRIS BSB (Uji Coba)"
              />
            )}
            {payMethod === 'transfer_bank' && (
              <p className="text-xs text-[var(--text-muted)] bg-[var(--bg)] px-3 py-2 border-[3px] border-[var(--border)]">
                Tujuan transfer: <strong className="text-[var(--text-primary)]">{paymentConfig.bankName}</strong>{' '}
                (<span className="font-mono font-bold text-[var(--text-primary)]">{paymentConfig.accountNumber}</span> · a.n. {paymentConfig.accountHolder})
              </p>
            )}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPayFormOrderId(null)}
                className="px-3 py-1.5 text-xs cprep-btn-glass cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submittingPay}
                className="px-3.5 py-1.5 text-xs cprep-btn-primary cursor-pointer"
              >
                {submittingPay ? 'Mengirim...' : 'Kirim Konfirmasi Bayar'}
              </button>
            </div>
          </form>
        )}

        {/* 4-Stage Pipeline */}
        {activeOrder.status === 'dibatalkan' ? (
          <div className="p-4 ds-status-err flex items-center gap-2.5 text-xs font-semibold">
            <XCircle className="w-5 h-5 shrink-0" />
            <span>Pesanan ini telah dibatalkan.</span>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {PIPELINE.map((step, index) => {
              const currentIdx = getStepIndex(activeOrder.status);
              const reached = index <= currentIdx;
              return (
                <div
                  key={step.key}
                  className={`p-3 border-[3px] text-center ${
                    reached
                      ? 'bg-[var(--surface-inverted)] border-[var(--border)] text-[var(--on-inverted)] font-bold'
                      : 'bg-[var(--bg)] border-[var(--border)] text-[var(--text-muted)]'
                  }`}
                >
                  <div className="flex justify-center mb-1">
                    {step.key === 'pesan' && <Clock className="w-4 h-4" />}
                    {step.key === 'proses' && <Package className="w-4 h-4" />}
                    {step.key === 'antar' && <Truck className="w-4 h-4" />}
                    {step.key === 'selesai' && <CheckCircle2 className="w-4 h-4" />}
                  </div>
                  <span className="font-ui text-xs font-semibold uppercase tracking-wide block">{step.label}</span>
                </div>
              );
            })}
          </div>
        )}

        {/* Itemized breakdown */}
        <div className="border-[3px] border-[var(--border)] divide-y-[2px] divide-[var(--border)] text-xs overflow-hidden">
          {activeOrder.items.map((item) => (
            <div
              key={item.productId}
              className="px-4 py-2.5 flex items-center justify-between gap-2 bg-[var(--bg)]"
            >
              <span className="text-[var(--text-secondary)]">
                {item.productName} × <strong className="text-[var(--text-primary)]">{item.quantity}</strong>
              </span>
              <span className="font-mono font-semibold text-[var(--text-primary)] tabular-nums">
                {formatRupiah(item.subtotal)}
              </span>
            </div>
          ))}
          <div className="px-4 py-2.5 bg-[var(--surface-inverted)] text-[var(--on-inverted)] flex items-center justify-between font-bold">
            <span className="font-display uppercase text-xs tracking-wider">Total</span>
            <span className="font-mono tabular-nums">
              {formatRupiah(activeOrder.totalAmount)}
            </span>
          </div>
        </div>

        {/* Route Map */}
        <div>
          <h4 className="font-ui text-xs font-medium text-[var(--text-muted)] mb-2">
            Peta Rute Pengiriman dari BSB Kasilib
          </h4>
          <DeliveryMapView
            mode="tracker"
            selectedLat={activeOrder.deliveryLat}
            selectedLng={activeOrder.deliveryLng}
            heightClass="h-[260px]"
          />
        </div>
      </div>
    </div>
  );
};
