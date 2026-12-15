'use client';

import { AlertCircle, CheckCircle2, Eye } from 'lucide-react';
import React, { useState } from 'react';
import { PAYMENT_METHOD_LABEL } from '../../data/bsbInitialData';
import { formatRupiah } from '../../lib/validators';
import type { Order, OrderStatus } from '../../types/bsb';
import { DeliveryMapView, type MapDestinationPin } from '../phase2/DeliveryMapView';

interface OrderDispatchPanelProps {
  orders: Order[];
  readOnly?: boolean;
  onUpdateOrderStatus: (
    orderId: string,
    status: OrderStatus,
    notes?: string,
  ) => Promise<void>;
  onConfirmOrderPayment?: (
    orderId: string,
    decision: 'terkonfirmasi' | 'ditolak',
    notes?: string,
  ) => Promise<void>;
}

const STATUS_LABEL: Record<OrderStatus, string> = {
  pesan: 'Pesan (Menunggu)',
  proses: 'Proses (Dikemas)',
  antar: 'Antar (Kurir BSB)',
  selesai: 'Selesai',
  dibatalkan: 'Dibatalkan',
};

const ALLOWED_NEXT_OPTIONS: Record<OrderStatus, { value: OrderStatus; label: string }[]> = {
  pesan: [
    { value: 'proses', label: 'Proses & Potong Stok' },
    { value: 'dibatalkan', label: 'Batalkan Pesanan' },
  ],
  proses: [
    { value: 'antar', label: 'Kirim / Antar Kurir BSB' },
    { value: 'selesai', label: 'Selesai & Catat Kas' },
    { value: 'dibatalkan', label: 'Batalkan & Kembalikan Stok' },
  ],
  antar: [
    { value: 'selesai', label: 'Selesai & Catat Kas' },
    { value: 'dibatalkan', label: 'Batalkan & Kembalikan Stok' },
  ],
  selesai: [],
  dibatalkan: [],
};

export const OrderDispatchPanel: React.FC<OrderDispatchPanelProps> = ({
  orders,
  readOnly = false,
  onUpdateOrderStatus,
  onConfirmOrderPayment,
}) => {
  const [filterStatus, setFilterStatus] = useState<'all' | OrderStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );

  const visibleOrders = orders.filter((o) => {
    if (filterStatus !== 'all' && o.status !== filterStatus) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      return (
        o.orderCode.toLowerCase().includes(q) ||
        o.buyerName.toLowerCase().includes(q) ||
        o.deliveryAddress.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const mapPins: MapDestinationPin[] = visibleOrders
    .filter((o) => o.status !== 'dibatalkan')
    .map((o) => ({
      id: o.id,
      label: `${o.orderCode} (${o.status.toUpperCase()})`,
      sublabel: `${o.buyerName} — ${o.deliveryAddress}`,
      lat: o.deliveryLat,
      lng: o.deliveryLng,
    }));

  const handleTransition = async (order: Order, nextStatus: OrderStatus) => {
    setFeedback(null);
    setUpdatingId(order.id);
    try {
      await onUpdateOrderStatus(order.id, nextStatus, order.notes);
      const extra =
        order.status === 'pesan' && nextStatus === 'proses'
          ? ' Stok produk otomatis dikurangi.'
          : nextStatus === 'selesai'
            ? ' Pemasukan penjualan otomatis dicatat ke Buku Kas.'
            : (order.status === 'proses' || order.status === 'antar') &&
                nextStatus === 'dibatalkan'
              ? ' Stok produk otomatis dikembalikan.'
              : '';
      setFeedback({
        type: 'ok',
        text: `Pesanan ${order.orderCode} diperbarui ke ${STATUS_LABEL[nextStatus]}.${extra}`,
      });
    } catch (err) {
      setFeedback({
        type: 'err',
        text:
          err instanceof Error
            ? err.message
            : `Gagal mengubah status pesanan ${order.orderCode}.`,
      });
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {readOnly && (
        <div className="p-4 ds-status-info flex items-start gap-3 text-xs sm:text-sm">
          <Eye className="w-4 h-4 shrink-0 mt-0.5 text-[var(--accent-text)]" />
          <div>
            <p className="font-bold text-[var(--text-primary)]">
              Mode Pantau Sekretaris (Read-Only)
            </p>
            <p className="text-[var(--text-muted)] mt-0.5">
              Anda dapat memantau peta pengiriman, rincian alamat, dan status pesanan untuk koordinasi administrasi. Perubahan status pengiriman maupun konfirmasi pembayaran utama hanya dapat dilakukan oleh Admin.
            </p>
          </div>
        </div>
      )}

      {/* Live Dispatch Map */}
      <div className="cprep-card p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
              Peta Sebaran Titik Pengiriman Pemesan
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Menampilkan titik lokasi seluruh pesanan aktif dari Portal Pembeli
              relatif terhadap Workshop BSB Desa Kasilib.
            </p>
          </div>
          <span className="text-xs text-[var(--accent-text)] font-semibold tabular-nums">
            {mapPins.length} titik aktif
          </span>
        </div>

        <DeliveryMapView mode="dispatch" pins={mapPins} heightClass="h-[340px]" />
      </div>

      {feedback && (
        <div
          role={feedback.type === 'err' ? 'alert' : 'status'}
          className={`p-3.5 text-xs flex items-center gap-2 ${
            feedback.type === 'err'
              ? 'ds-status-err'
              : 'ds-status-info'
          }`}
        >
          {feedback.type === 'err' ? (
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-[var(--ok-text)]" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Orders Table */}
      <div className="cprep-card overflow-hidden">
        <div className="px-6 py-4 border-b-[3px] border-[var(--border)] flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="font-display text-lg font-bold uppercase text-[var(--text-primary)]">
              Kelola Pesanan &amp; Status Pengiriman
            </h3>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Status <strong className="text-[var(--text-primary)]">Proses</strong> memotong stok siap jual secara atomik,
              dan status <strong className="text-[var(--text-primary)]">Selesai</strong> mencatat pemasukan ke Buku Kas.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari kode / pemesan / alamat..."
              className="ds-input px-3 py-1.5 text-xs w-52"
            />
            <div className="flex flex-wrap border-[3px] border-[var(--border)] bg-[var(--bg)] divide-x-[2px] divide-[var(--border)]">
              {(['all', 'pesan', 'proses', 'antar', 'selesai', 'dibatalkan'] as const).map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setFilterStatus(st)}
                    className={`px-3 py-1.5 font-ui text-xs font-semibold uppercase tracking-wide transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      filterStatus === st
                        ? 'bg-[var(--surface-inverted)] text-[var(--on-inverted)]'
                        : 'text-[var(--text-primary)] hover:bg-[var(--surface-inverted)] hover:text-[var(--on-inverted)]'
                    }`}
                  >
                    {st === 'all' ? 'Semua' : st.charAt(0).toUpperCase() + st.slice(1)}
                  </button>
                ),
              )}
            </div>
          </div>
        </div>

        {visibleOrders.length === 0 ? (
          <div className="p-8 text-center text-sm text-[var(--text-muted)]">
            Belum ada pesanan pada kategori status ini.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="ds-table-head">
                <tr>
                  <th className="px-5 py-3 font-semibold">Kode &amp; Pemesan</th>
                  <th className="px-4 py-3 font-semibold">Item Pesanan</th>
                  <th className="px-4 py-3 font-semibold">Alamat &amp; Jarak</th>
                  <th className="px-4 py-3 font-semibold">Pembayaran</th>
                  <th className="px-4 py-3 font-semibold text-right">Total</th>
                  <th className="px-5 py-3 font-semibold">Alur Status &amp; Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y-[2px] divide-[var(--border)]">
                {visibleOrders.map((order) => {
                  const nextOpts = ALLOWED_NEXT_OPTIONS[order.status];
                  const isTerminal = nextOpts.length === 0;
                  const payMethod = order.paymentMethod ?? 'cod';
                  return (
                    <tr key={order.id} className="hover:bg-[var(--surface-hover)] transition-colors">
                      <td className="px-5 py-3.5 align-top">
                        <span className="font-semibold text-[var(--accent-text)] block">
                          {order.orderCode}
                        </span>
                        <span className="font-semibold text-[var(--text-primary)] block mt-0.5">
                          {order.buyerName}
                        </span>
                        <span className="text-[var(--text-muted)]">
                          {order.buyerPhone}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 align-top text-[var(--text-primary)]">
                        {order.items.map((item) => (
                          <div key={item.productId}>
                            {item.productName} ×{' '}
                            <strong className="text-[var(--accent-text)]">{item.quantity}</strong>
                          </div>
                        ))}
                      </td>
                      <td className="px-4 py-3.5 align-top text-[var(--text-muted)] max-w-[240px]">
                        <p>{order.deliveryAddress}</p>
                        <p className="text-[var(--text-muted)] mt-1 tabular-nums">
                          {order.distanceKm} km ({order.deliveryLat.toFixed(3)},{' '}
                          {order.deliveryLng.toFixed(3)})
                        </p>
                      </td>
                      <td className="px-4 py-3.5 align-top text-[var(--text-primary)] max-w-[200px]">
                        <span className="font-semibold text-[var(--text-primary)] block">
                          {PAYMENT_METHOD_LABEL[payMethod]}
                        </span>
                        {order.paymentDetail && (
                          <span className="text-[var(--text-muted)] block mt-0.5 break-words">
                            {order.paymentDetail}
                          </span>
                        )}
                        {order.paymentReference && (
                          <span className="text-[var(--accent-text)] block mt-0.5">
                            Ref: {order.paymentReference}
                          </span>
                        )}
                        <span
                          className={`inline-block mt-1 font-semibold ${
                            order.paymentStatus === 'terkonfirmasi'
                              ? 'text-[var(--ok-text)]'
                              : order.paymentStatus === 'ditolak'
                                ? 'text-[var(--err-text)]'
                                : 'text-[var(--warn-text)]'
                          }`}
                        >
                          {order.paymentStatus === 'terkonfirmasi'
                            ? 'Terkonfirmasi'
                            : order.paymentStatus === 'ditolak'
                              ? 'Ditolak'
                              : 'Menunggu Verifikasi'}
                        </span>
                        {!readOnly &&
                          onConfirmOrderPayment &&
                          order.status !== 'dibatalkan' &&
                          order.paymentStatus !== 'terkonfirmasi' && (
                            <div className="flex flex-wrap gap-1 mt-1.5">
                              <button
                                type="button"
                                disabled={updatingId === order.id}
                                onClick={async () => {
                                  setFeedback(null);
                                  setUpdatingId(order.id);
                                  try {
                                    await onConfirmOrderPayment(
                                      order.id,
                                      'terkonfirmasi',
                                    );
                                    setFeedback({
                                      type: 'ok',
                                      text: `Pembayaran pesanan ${order.orderCode} dikonfirmasi lunas.`,
                                    });
                                  } catch (err) {
                                    setFeedback({
                                      type: 'err',
                                      text:
                                        err instanceof Error
                                          ? err.message
                                          : 'Gagal mengonfirmasi pembayaran pesanan.',
                                    });
                                  } finally {
                                    setUpdatingId(null);
                                  }
                                }}
                                className="px-2 py-1 cprep-btn-secondary text-[11px] cursor-pointer"
                              >
                                Terima Bayar
                              </button>
                              <button
                                type="button"
                                disabled={updatingId === order.id}
                                onClick={async () => {
                                  setFeedback(null);
                                  setUpdatingId(order.id);
                                  try {
                                    await onConfirmOrderPayment(order.id, 'ditolak');
                                    setFeedback({
                                      type: 'ok',
                                      text: `Pembayaran pesanan ${order.orderCode} ditolak.`,
                                    });
                                  } catch (err) {
                                    setFeedback({
                                      type: 'err',
                                      text:
                                        err instanceof Error
                                          ? err.message
                                          : 'Gagal menolak pembayaran pesanan.',
                                    });
                                  } finally {
                                    setUpdatingId(null);
                                  }
                                }}
                                className="px-2 py-1 text-[11px] raw-btn-destructive cursor-pointer"
                              >
                                Tolak
                              </button>
                            </div>
                          )}
                      </td>
                      <td className="px-4 py-3.5 align-top text-right font-bold text-[var(--text-primary)] tabular-nums whitespace-nowrap">
                        {formatRupiah(order.totalAmount)}
                      </td>
                      <td className="px-5 py-3.5 align-top">
                        <div className="space-y-1.5">
                          <span
                            className={`inline-block font-semibold ${
                              order.status === 'selesai'
                                ? 'text-[var(--ok-text)]'
                                : order.status === 'dibatalkan'
                                  ? 'text-[var(--err-text)]'
                                  : order.status === 'antar'
                                    ? 'text-[var(--accent-text)]'
                                    : 'text-[var(--warn-text)]'
                            }`}
                          >
                            {STATUS_LABEL[order.status]}
                          </span>
                          {!isTerminal && !readOnly ? (
                            <select
                              aria-label={`Ubah status ${order.orderCode}`}
                              value=""
                              disabled={updatingId === order.id}
                              onChange={(e) => {
                                const next = e.target.value as OrderStatus;
                                if (next) void handleTransition(order, next);
                              }}
                              className="block w-full ds-input px-3 py-1.5 text-xs font-semibold cursor-pointer"
                            >
                              <option value="">
                                {updatingId === order.id
                                  ? 'Memproses...'
                                  : 'Pilih Tahap Berikutnya...'}
                              </option>
                              {nextOpts.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          ) : !isTerminal && readOnly ? (
                            <span className="block text-[11px] font-ui text-[var(--text-muted)]">
                              Mode pantau (aksi dikunci)
                            </span>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
