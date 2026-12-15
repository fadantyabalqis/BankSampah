'use client';

import { Banknote, Building2, Minus, Plus, QrCode, Trash2 } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import {
  BSB_COORDS,
  BSB_PAYMENT_CHANNELS,
  PAYMENT_METHOD_LABEL,
} from '../../data/bsbInitialData';
import { clampToBanjarnegara } from '../../lib/banjarnegaraGeoJson';
import {
  formatRupiah,
  haversineDistanceKm,
  orderCheckoutSchema,
} from '../../lib/validators';
import type {
  GeoCoordinates,
  OrderItem,
  PaymentChannelSettings,
  PaymentMethod,
  Product,
} from '../../types/bsb';
import { QrisPreviewCard } from '../shared/QrisPreviewCard';
import { DeliveryMapView } from './DeliveryMapView';

interface OrderCartCheckoutProps {
  items: OrderItem[];
  products?: Product[];
  paymentConfig?: PaymentChannelSettings;
  defaultName: string;
  defaultPhone?: string;
  defaultAddress?: string;
  defaultCoordinates?: GeoCoordinates;
  onUpdateQty: (productId: string, delta: number) => void;
  onRemoveItem: (productId: string) => void;
  onSubmitOrder: (payload: {
    buyerName: string;
    buyerPhone: string;
    deliveryAddress: string;
    deliveryLat: number;
    deliveryLng: number;
    distanceKm: number;
    paymentMethod: PaymentMethod;
    paymentDetail?: string;
    notes?: string;
  }) => Promise<void>;
}

const PAYMENT_OPTIONS: {
  id: PaymentMethod;
  title: string;
  subtitle: string;
}[] = [
  {
    id: 'transfer_bank',
    title: PAYMENT_METHOD_LABEL.transfer_bank,
    subtitle: 'Bank Jateng / BRI BSB',
  },
  {
    id: 'qris',
    title: PAYMENT_METHOD_LABEL.qris,
    subtitle: 'Scan QRIS NMID Resmi BSB',
  },
  {
    id: 'cod',
    title: PAYMENT_METHOD_LABEL.cod,
    subtitle: 'Bayar ke kurir saat kirim',
  },
];

export const OrderCartCheckout: React.FC<OrderCartCheckoutProps> = ({
  items,
  products = [],
  paymentConfig = BSB_PAYMENT_CHANNELS,
  defaultName,
  defaultPhone = '',
  defaultAddress = '',
  defaultCoordinates,
  onUpdateQty,
  onRemoveItem,
  onSubmitOrder,
}) => {
  const initialCoords = clampToBanjarnegara(
    defaultCoordinates?.lat ?? -7.386,
    defaultCoordinates?.lng ?? 109.633,
  );
  const [buyerName, setBuyerName] = useState(defaultName);
  const [buyerPhone, setBuyerPhone] = useState(defaultPhone);
  const [deliveryAddress, setDeliveryAddress] = useState(defaultAddress);
  const [deliveryLat, setDeliveryLat] = useState(initialCoords.lat);
  const [deliveryLng, setDeliveryLng] = useState(initialCoords.lng);
  const [distanceKm, setDistanceKm] = useState(() =>
    haversineDistanceKm(
      BSB_COORDS.lat,
      BSB_COORDS.lng,
      initialCoords.lat,
      initialCoords.lng,
    ),
  );
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('transfer_bank');
  const [paymentDetail, setPaymentDetail] = useState('');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const lastDefaultsRef = useRef({
    defaultName,
    defaultPhone,
    defaultAddress,
    coordSig: defaultCoordinates
      ? `${defaultCoordinates.lat},${defaultCoordinates.lng}`
      : '',
  });

  useEffect(() => {
    const prev = lastDefaultsRef.current;
    const coordSig = defaultCoordinates
      ? `${defaultCoordinates.lat},${defaultCoordinates.lng}`
      : '';
    if (prev.defaultName !== defaultName) {
      setBuyerName(defaultName);
    }
    if (prev.defaultPhone !== defaultPhone) {
      setBuyerPhone(defaultPhone);
    }
    if (prev.defaultAddress !== defaultAddress) {
      setDeliveryAddress(defaultAddress);
    }
    if (coordSig && prev.coordSig !== coordSig && defaultCoordinates) {
      const clamped = clampToBanjarnegara(
        defaultCoordinates.lat,
        defaultCoordinates.lng,
      );
      setDeliveryLat(clamped.lat);
      setDeliveryLng(clamped.lng);
      setDistanceKm(
        haversineDistanceKm(BSB_COORDS.lat, BSB_COORDS.lng, clamped.lat, clamped.lng),
      );
    }
    lastDefaultsRef.current = {
      defaultName,
      defaultPhone,
      defaultAddress,
      coordSig,
    };
  }, [defaultName, defaultPhone, defaultAddress, defaultCoordinates]);

  const totalAmount = items.reduce((sum, item) => sum + item.subtotal, 0);
  const [customQrisAmount, setCustomQrisAmount] = useState<number>(totalAmount);

  useEffect(() => {
    setCustomQrisAmount(totalAmount);
  }, [totalAmount]);

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setSubmitError('');

    if (items.length === 0) {
      setSubmitError('Keranjang belanja masih kosong. Pilih produk terlebih dahulu.');
      return;
    }

    const clampedCoords = clampToBanjarnegara(deliveryLat, deliveryLng);
    const parsed = orderCheckoutSchema.safeParse({
      buyerName,
      buyerPhone,
      deliveryAddress,
      deliveryLat: clampedCoords.lat,
      deliveryLng: clampedCoords.lng,
      paymentMethod,
      paymentDetail: paymentDetail.trim() || undefined,
      notes,
    });

    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!errs[key]) errs[key] = issue.message;
      }
      setErrors(errs);
      return;
    }

    setSubmitting(true);
    try {
      const qrisNominalPart =
        parsed.data.paymentMethod === 'qris' && customQrisAmount > 0
          ? `Nominal QRIS: ${formatRupiah(customQrisAmount)}`
          : '';
      const resolvedPaymentDetail =
        parsed.data.paymentMethod === 'qris'
          ? [parsed.data.paymentDetail, qrisNominalPart || `QRIS ${paymentConfig.qrisNmid}`]
              .filter(Boolean)
              .join(' · ')
          : parsed.data.paymentDetail ||
            (parsed.data.paymentMethod === 'cod'
              ? 'Bayar tunai / transfer saat kurir tiba'
              : undefined);

      await onSubmitOrder({
        buyerName: parsed.data.buyerName,
        buyerPhone: parsed.data.buyerPhone,
        deliveryAddress: parsed.data.deliveryAddress,
        deliveryLat: parsed.data.deliveryLat,
        deliveryLng: parsed.data.deliveryLng,
        distanceKm,
        paymentMethod: parsed.data.paymentMethod,
        paymentDetail: resolvedPaymentDetail,
        notes: parsed.data.notes,
      });
      setPaymentDetail('');
      setNotes('');
    } catch (err) {
      const msg =
        err instanceof Error && err.message
          ? err.message
          : 'Gagal mengirim pesanan. Periksa koneksi Anda dan coba kembali.';
      setSubmitError(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      {/* Left: Cart items + Delivery Map */}
      <div className="lg:col-span-7 space-y-6">
        <div className="cprep-card p-6">
          <h3 className="font-display text-lg font-bold text-[var(--text-primary)] mb-4">
            Daftar Keranjang Belanja
          </h3>

          {items.length === 0 ? (
            <p className="text-sm text-[var(--text-muted)] py-6 text-center">
              Belum ada produk di keranjang. Silakan tambahkan produk dari tab Katalog.
            </p>
          ) : (
            <div className="divide-y-[3px] divide-[var(--border)]">
              {items.map((item) => {
                const liveProd = products.find((p) => p.id === item.productId);
                const maxStock = liveProd?.stock ?? 999;
                const atStockLimit = item.quantity >= maxStock;
                return (
                <div
                  key={item.productId}
                  className="py-4 flex flex-wrap items-center justify-between gap-3 sm:gap-4"
                >
                  <div className="basis-full sm:basis-auto min-w-0 sm:min-w-[200px] flex-1 flex items-center gap-3">
                    {liveProd?.imageUrl && (
                      <img
                        src={liveProd.imageUrl}
                        alt={item.productName}
                        referrerPolicy="no-referrer"
                        className="w-12 h-12 rounded border border-[var(--border)] object-cover shrink-0 bg-[var(--surface-strong)]"
                      />
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[var(--text-primary)]">
                        {item.productName}
                      </p>
                      <p className="text-xs font-mono text-[var(--text-muted)] tabular-nums mt-0.5">
                        {formatRupiah(item.unitPrice)} / {item.unit}
                        {liveProd ? ` · Stok tersedia: ${liveProd.stock} ${liveProd.unit}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onUpdateQty(item.productId, -1)}
                      aria-label="Kurangi jumlah"
                      className="p-1.5 cprep-btn-glass cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-8 text-center font-mono text-sm font-bold tabular-nums text-[var(--text-primary)]">
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      disabled={atStockLimit}
                      onClick={() => onUpdateQty(item.productId, 1)}
                      aria-label="Tambah jumlah"
                      className="p-1.5 cprep-btn-glass cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="text-right min-w-0 sm:min-w-[110px] ml-auto sm:ml-0">
                    <p className="text-sm font-bold text-[var(--accent-text)] tabular-nums">
                      {formatRupiah(item.subtotal)}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onRemoveItem(item.productId)}
                    aria-label="Hapus item"
                    className="p-1.5 text-[var(--text-muted)] hover:text-[var(--err-text)] cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                );
              })}
            </div>
          )}

          {items.length > 0 && (
            <div className="mt-4 pt-4 border-t-[3px] border-[var(--border)] flex items-center justify-between">
              <span className="font-display text-xs uppercase tracking-wider text-[var(--text-muted)]">
                Total Estimasi Belanja
              </span>
              <span className="font-mono text-xl font-bold text-[var(--text-primary)] tabular-nums">
                {formatRupiah(totalAmount)}
              </span>
            </div>
          )}
        </div>

        <div className="cprep-card p-6">
          <h3 className="font-display text-lg font-bold text-[var(--text-primary)] mb-1">
            Peta Penentuan Titik Lokasi Pengiriman
          </h3>
          <p className="text-xs text-[var(--text-muted)] mb-4">
            Tentukan koordinat lokasi penerima untuk menghitung estimasi jarak dari
            Workshop BSB Desa Kasilib, Wanadadi.
          </p>

          <DeliveryMapView
            mode="picker"
            selectedLat={deliveryLat}
            selectedLng={deliveryLng}
            onSelectLocation={(lat, lng, dist) => {
              setDeliveryLat((prev) => (prev === lat ? prev : lat));
              setDeliveryLng((prev) => (prev === lng ? prev : lng));
              setDistanceKm((prev) => (prev === dist ? prev : dist));
            }}
          />
        </div>
      </div>

      {/* Right: Receiver details & checkout action */}
      <form
        onSubmit={handleCheckout}
        noValidate
        className="lg:col-span-5 cprep-card p-6 space-y-4 sticky top-20"
      >
        <h3 className="font-display text-lg uppercase text-[var(--text-primary)]">
          Detail Penerima &amp; Checkout
        </h3>

        {submitError && (
          <div
            role="alert"
            className="p-3 ds-status-err text-xs font-semibold"
          >
            {submitError}
          </div>
        )}

        <div>
          <label
            htmlFor="chk-name"
            className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1"
          >
            Nama Penerima / Kelompok *
          </label>
          <input
            id="chk-name"
            type="text"
            value={buyerName}
            onChange={(e) => setBuyerName(e.target.value)}
            className="w-full ds-input px-3.5 py-2 text-sm"
            required
          />
          {errors.buyerName && (
            <p className="text-xs text-[var(--err-text)] mt-1">{errors.buyerName}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="chk-phone"
            className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1"
          >
            Nomor Kontak / WhatsApp Aktif *
          </label>
          <input
            id="chk-phone"
            type="tel"
            value={buyerPhone}
            onChange={(e) => setBuyerPhone(e.target.value)}
            placeholder="081234567890"
            className="w-full ds-input px-3.5 py-2 text-sm"
            required
          />
          {errors.buyerPhone && (
            <p className="text-xs text-[var(--err-text)] mt-1">{errors.buyerPhone}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="chk-address"
            className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1"
          >
            Alamat Pengiriman Lengkap *
          </label>
          <textarea
            id="chk-address"
            rows={3}
            value={deliveryAddress}
            onChange={(e) => setDeliveryAddress(e.target.value)}
            placeholder="Desa, RT/RW, Kecamatan, Kabupaten Banjarnegara"
            className="w-full ds-input px-3.5 py-2 text-sm"
            required
          />
          {errors.deliveryAddress && (
            <p className="text-xs text-[var(--err-text)] mt-1">{errors.deliveryAddress}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="chk-notes"
            className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1"
          >
            Catatan Tambahan (Opsional)
          </label>
          <input
            id="chk-notes"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Contoh: Kirim pagi hari sebelum jam 10.00"
            className="w-full ds-input px-3.5 py-2 text-sm"
          />
        </div>

        {/* Payment Method Selector */}
        <div className="pt-3 space-y-3 border-t-[3px] border-[var(--border)]">
          <div>
            <span className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)]">
              Metode Pembayaran *
            </span>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Pilih cara pembayaran ke kas Bank Sampah Banjarnegara.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {PAYMENT_OPTIONS.map((opt) => {
              const selected = paymentMethod === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setPaymentMethod(opt.id);
                    setErrors((prev) => {
                      const next = { ...prev };
                      delete next.paymentDetail;
                      return next;
                    });
                  }}
                  className={`p-2.5 border-[3px] text-left transition-colors cursor-pointer ${
                    selected
                      ? 'border-[var(--border)] bg-[var(--surface-inverted)] text-[var(--on-inverted)]'
                      : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-primary)] hover:bg-[var(--surface-strong)]'
                  }`}
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide">
                    {opt.id === 'transfer_bank' && (
                      <Building2 className="w-3.5 h-3.5 shrink-0" />
                    )}
                    {opt.id === 'qris' && (
                      <QrCode className="w-3.5 h-3.5 shrink-0" />
                    )}
                    {opt.id === 'cod' && (
                      <Banknote className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span className="truncate">{opt.title}</span>
                  </div>
                  <p className={`text-[11px] mt-1 leading-snug ${selected ? 'text-[var(--on-inverted)]' : 'text-[var(--text-muted)]'}`}>
                    {opt.subtitle}
                  </p>
                </button>
              );
            })}
          </div>

          {paymentMethod === 'transfer_bank' && (
            <div className="p-3.5 cprep-surface-strong space-y-2.5 text-xs">
              <div>
                <p className="font-bold text-[var(--text-primary)] text-sm">
                  {paymentConfig.bankName}
                </p>
                <p className="text-sm font-mono font-bold text-[var(--text-primary)] mt-0.5 tabular-nums">
                  {paymentConfig.accountNumber}
                </p>
                <p className="text-xs text-[var(--text-muted)]">
                  a.n. {paymentConfig.accountHolder}
                </p>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Alternatif: {paymentConfig.secondaryBank}
                </p>
              </div>
              <div>
                <label
                  htmlFor="chk-pay-detail"
                  className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1"
                >
                  Nama Pengirim / Rekening Asal *
                </label>
                <input
                  id="chk-pay-detail"
                  type="text"
                  value={paymentDetail}
                  onChange={(e) => setPaymentDetail(e.target.value)}
                  placeholder="Contoh: Poktan Karya Makmur (BRI)"
                  className="w-full ds-input px-3 py-1.5 text-xs"
                />
                {errors.paymentDetail && (
                  <p className="text-xs text-[var(--err-text)] mt-1">{errors.paymentDetail}</p>
                )}
              </div>
            </div>
          )}

          {paymentMethod === 'qris' && (
            <div className="space-y-2.5">
              <QrisPreviewCard
                config={paymentConfig}
                amount={customQrisAmount}
                editableAmount={paymentConfig.qrisAllowCustomAmount !== false}
                onAmountChange={setCustomQrisAmount}
                compact
                title="Scan QRIS BSB (Uji Coba)"
              />
              <input
                type="text"
                value={paymentDetail}
                onChange={(e) => setPaymentDetail(e.target.value)}
                placeholder="Catatan ref e-wallet/QRIS setelah scan (opsional)"
                className="w-full ds-input px-3 py-2 text-xs"
              />
            </div>
          )}

          {paymentMethod === 'cod' && (
            <div className="p-3.5 cprep-surface-strong space-y-2 text-xs">
              <p className="text-xs text-[var(--text-primary)] leading-relaxed">
                {paymentConfig.codNote}
              </p>
              <input
                type="text"
                value={paymentDetail}
                onChange={(e) => setPaymentDetail(e.target.value)}
                placeholder="Catatan pembayaran COD (misal: Tunai pas / siapkan kembalian)"
                className="w-full ds-input px-2.5 py-1.5 text-xs"
              />
            </div>
          )}
        </div>

        <div className="pt-3 border-t-[3px] border-[var(--border)] space-y-2 text-xs text-[var(--text-muted)]">
          <div className="flex justify-between">
            <span>Estimasi Jarak Kirim</span>
            <span className="font-mono font-bold text-[var(--text-primary)] tabular-nums">
              {distanceKm} km
            </span>
          </div>
          <div className="flex justify-between text-sm font-bold text-[var(--text-primary)]">
            <span className="font-display uppercase text-xs">Total Tagihan Produk</span>
            <span className="font-mono text-[var(--text-primary)] tabular-nums">
              {formatRupiah(totalAmount)}
            </span>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting || items.length === 0}
          className="w-full py-3 cprep-btn-primary text-xs cursor-pointer whitespace-nowrap"
        >
          {submitting ? 'Membuat Pesanan...' : 'Buat Pesanan Sekarang'}
        </button>
      </form>
    </div>
  );
};
