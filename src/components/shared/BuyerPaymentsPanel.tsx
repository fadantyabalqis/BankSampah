'use client';

import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  Building2,
  CheckCircle2,
  CreditCard,
  QrCode,
  Send,
  Truck,
  X,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import {
  BSB_PAYMENT_CHANNELS,
  PAYMENT_METHOD_LABEL,
} from '../../data/bsbInitialData';
import { formatRupiah, paymentSubmissionSchema } from '../../lib/validators';
import type {
  Order,
  PaymentChannelSettings,
  PaymentDirection,
  PaymentMethod,
  PaymentRecordStatus,
  PaymentTransaction,
  UserProfile,
} from '../../types/bsb';
import { QrisPreviewCard } from './QrisPreviewCard';

interface BuyerPaymentsPanelProps {
  profile: UserProfile;
  orders: Order[];
  payments: PaymentTransaction[];
  paymentConfig?: PaymentChannelSettings;
  onSubmitOrderPayment: (
    orderId: string,
    payload: { method: PaymentMethod; referenceNumber?: string; detail?: string },
  ) => Promise<void>;
  onPayBill: (
    paymentId: string,
    payload: {
      method: PaymentMethod;
      accountInfo?: string;
      referenceNumber?: string;
      notes?: string;
    },
  ) => Promise<void>;
  onCreateDirectPayment: (payload: {
    direction: PaymentDirection;
    payerId: string;
    payerName: string;
    recipientId: string;
    recipientName: string;
    relatedType: PaymentTransaction['relatedType'];
    relatedId?: string;
    relatedCode?: string;
    description: string;
    amount: number;
    method: PaymentMethod;
    accountInfo?: string;
    referenceNumber?: string;
    status: PaymentTransaction['status'];
    notes?: string;
  }) => Promise<PaymentTransaction>;
  onConfirmPayment: (
    paymentId: string,
    decision: 'terkonfirmasi' | 'ditolak',
    notes?: string,
  ) => Promise<void>;
}

const STATUS_BADGE: Record<PaymentRecordStatus, { label: string; cls: string }> = {
  menunggu_pembayaran: {
    label: 'Menunggu Pembayaran',
    cls: 'ds-status-warn',
  },
  menunggu_konfirmasi: {
    label: 'Menunggu Konfirmasi',
    cls: 'ds-status-info',
  },
  terkonfirmasi: {
    label: 'Terkonfirmasi',
    cls: 'ds-status-ok',
  },
  ditolak: {
    label: 'Ditolak / Perlu Cek',
    cls: 'ds-status-err',
  },
};

export const BuyerPaymentsPanel: React.FC<BuyerPaymentsPanelProps> = ({
  profile,
  orders,
  payments,
  paymentConfig = BSB_PAYMENT_CHANNELS,
  onSubmitOrderPayment,
  onPayBill,
  onCreateDirectPayment,
  onConfirmPayment,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | PaymentRecordStatus>('all');
  const [targetSelection, setTargetSelection] = useState<string>('direct');
  const [method, setMethod] = useState<PaymentMethod>('transfer_bank');
  const [description, setDescription] = useState('');
  const [amountStr, setAmountStr] = useState('');
  const [accountInfo, setAccountInfo] = useState(profile.bankAccountInfo || '');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );

  const unpaidOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.status !== 'dibatalkan' && o.paymentStatus !== 'terkonfirmasi',
      ),
    [orders],
  );

  const openBills = useMemo(
    () =>
      payments.filter(
        (p) =>
          p.payerId === profile.uid && p.status === 'menunggu_pembayaran',
      ),
    [payments, profile.uid],
  );

  const incomingToBuyer = useMemo(
    () =>
      payments.filter(
        (p) => p.recipientId === profile.uid && p.payerId !== profile.uid,
      ),
    [payments, profile.uid],
  );

  const summary = useMemo(() => {
    const confirmedOut = payments
      .filter(
        (p) => p.payerId === profile.uid && p.status === 'terkonfirmasi',
      )
      .reduce((s, p) => s + p.amount, 0);
    const pendingOut = payments
      .filter(
        (p) =>
          p.payerId === profile.uid &&
          (p.status === 'menunggu_konfirmasi' ||
            p.status === 'menunggu_pembayaran'),
      )
      .reduce((s, p) => s + p.amount, 0);
    const openBillsAmount = openBills.reduce((s, p) => s + p.amount, 0);
    const unpaidOrderAmount = unpaidOrders
      .filter(
        (o) =>
          !payments.some(
            (p) => p.relatedType === 'order' && p.relatedCode === o.orderCode,
          ),
      )
      .reduce((s, o) => s + o.totalAmount, 0);

    return {
      confirmedOut,
      pendingOut: pendingOut + unpaidOrderAmount,
      openItemsCount: openBills.length + unpaidOrders.length,
      openBillsAmount,
    };
  }, [payments, openBills, unpaidOrders, profile.uid]);

  const filteredPayments = useMemo(() => {
    if (statusFilter === 'all') return payments;
    return payments.filter((p) => p.status === statusFilter);
  }, [payments, statusFilter]);

  const handleSelectTarget = (value: string) => {
    setTargetSelection(value);
    setFeedback(null);
    if (value.startsWith('order:')) {
      const orderId = value.slice(6);
      const ord = orders.find((o) => o.id === orderId);
      if (ord) {
        setDescription(`Pembayaran pesanan ${ord.orderCode}`);
        setAmountStr(String(ord.totalAmount));
        setMethod(ord.paymentMethod ?? 'transfer_bank');
        setAccountInfo(ord.paymentDetail || profile.bankAccountInfo || '');
        setReferenceNumber(ord.paymentReference || '');
      }
    } else if (value.startsWith('bill:')) {
      const payId = value.slice(5);
      const bill = payments.find((p) => p.id === payId);
      if (bill) {
        setDescription(bill.description);
        setAmountStr(String(bill.amount));
        setMethod(bill.method ?? 'transfer_bank');
        setAccountInfo(profile.bankAccountInfo || bill.accountInfo || '');
        setReferenceNumber(bill.referenceNumber || '');
      }
    } else {
      setDescription('');
      setAmountStr('');
    }
  };

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const parsed = paymentSubmissionSchema.safeParse({
      description,
      amount: amountStr,
      method,
      accountInfo,
      referenceNumber,
      notes,
    });

    if (!parsed.success) {
      setFeedback({
        type: 'err',
        text: parsed.error.issues[0]?.message ?? 'Periksa kembali data pembayaran.',
      });
      return;
    }

    if (
      parsed.data.method === 'transfer_bank' &&
      !parsed.data.accountInfo &&
      !parsed.data.referenceNumber
    ) {
      setFeedback({
        type: 'err',
        text: 'Untuk Transfer Bank, cantumkan rekening pengirim atau nomor referensi transfer.',
      });
      return;
    }

    setSubmitting(true);
    try {
      if (targetSelection.startsWith('order:')) {
        const orderId = targetSelection.slice(6);
        const ord = orders.find((o) => o.id === orderId);
        const customNominalNote =
          parsed.data.method === 'qris' &&
          ord &&
          parsed.data.amount !== ord.totalAmount
            ? `Nominal QRIS dibayar: ${formatRupiah(parsed.data.amount)}`
            : '';
        const mergedDetail = [
          parsed.data.accountInfo,
          customNominalNote,
          parsed.data.notes,
        ]
          .filter(Boolean)
          .join(' · ');
        await onSubmitOrderPayment(orderId, {
          method: parsed.data.method,
          referenceNumber: parsed.data.referenceNumber,
          detail: mergedDetail || undefined,
        });
        setFeedback({
          type: 'ok',
          text: 'Bukti pembayaran pesanan berhasil dikirim dan menunggu konfirmasi Admin BSB.',
        });
      } else if (targetSelection.startsWith('bill:')) {
        const billId = targetSelection.slice(5);
        const bill = payments.find((p) => p.id === billId);
        const customNominalNote =
          parsed.data.method === 'qris' &&
          bill &&
          parsed.data.amount !== bill.amount
            ? `Nominal QRIS dibayar: ${formatRupiah(parsed.data.amount)}`
            : '';
        const mergedNotes = [customNominalNote, parsed.data.notes]
          .filter(Boolean)
          .join(' · ');
        await onPayBill(billId, {
          method: parsed.data.method,
          accountInfo: parsed.data.accountInfo,
          referenceNumber: parsed.data.referenceNumber,
          notes: mergedNotes || undefined,
        });
        setFeedback({
          type: 'ok',
          text: 'Pembayaran tagihan terkirim dan menunggu verifikasi Admin BSB.',
        });
      } else {
        await onCreateDirectPayment({
          direction: 'pembeli_ke_bsb',
          payerId: profile.uid,
          payerName: profile.displayName,
          recipientId: 'bsb-kasilib',
          recipientName: 'Bank Sampah Banjarnegara (BSB Kasilib)',
          relatedType: 'pembelian_langsung',
          description: parsed.data.description,
          amount: parsed.data.amount,
          method: parsed.data.method,
          accountInfo: parsed.data.accountInfo,
          referenceNumber: parsed.data.referenceNumber,
          status: 'menunggu_konfirmasi',
          notes: parsed.data.notes,
        });
        setFeedback({
          type: 'ok',
          text: 'Pembayaran langsung ke BSB Kasilib berhasil dicatat dan menunggu konfirmasi Admin.',
        });
      }
      setTargetSelection('direct');
      setDescription('');
      setAmountStr('');
      setReferenceNumber('');
      setNotes('');
    } catch (err) {
      setFeedback({
        type: 'err',
        text:
          err instanceof Error
            ? err.message
            : 'Gagal mengirim data pembayaran. Coba kembali.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmIncoming = async (
    pay: PaymentTransaction,
    decision: 'terkonfirmasi' | 'ditolak',
  ) => {
    setFeedback(null);
    setConfirmingId(pay.id);
    try {
      await onConfirmPayment(
        pay.id,
        decision,
        decision === 'terkonfirmasi'
          ? `Dana dikonfirmasi diterima oleh ${profile.displayName}.`
          : `Dana dilaporkan belum diterima oleh ${profile.displayName}.`,
      );
      setFeedback({
        type: 'ok',
        text:
          decision === 'terkonfirmasi'
            ? `Penerimaan dana ${pay.paymentCode} dikonfirmasi.`
            : `Transaksi ${pay.paymentCode} ditandai perlu dicek kembali oleh Admin BSB.`,
      });
    } catch {
      setFeedback({
        type: 'err',
        text: 'Gagal memperbarui status penerimaan pembayaran.',
      });
    } finally {
      setConfirmingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="cprep-card p-5">
          <p className="font-ui text-xs text-[var(--text-muted)]">
            Tagihan / Pesanan Perlu Dibayar
          </p>
          <p className="font-mono text-2xl font-bold text-[var(--warn-text)] tabular-nums mt-1">
            {summary.openItemsCount} Item
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-1.5">
            {openBills.length} tagihan terbuka · {unpaidOrders.length} pesanan belum lunas
          </p>
        </div>
        <div className="cprep-card p-5">
          <p className="font-ui text-xs text-[var(--text-muted)]">
            Menunggu Verifikasi / Bayar
          </p>
          <p className="font-mono text-2xl font-bold text-[var(--accent-text)] tabular-nums mt-1">
            {formatRupiah(summary.pendingOut)}
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-1.5">
            Nominal pesanan &amp; tagihan dalam proses verifikasi
          </p>
        </div>
        <div className="cprep-card p-5">
          <p className="font-ui text-xs text-[var(--text-muted)]">
            Pembayaran Terkonfirmasi
          </p>
          <p className="font-mono text-2xl font-bold text-[var(--ok-text)] tabular-nums mt-1">
            {formatRupiah(summary.confirmedOut)}
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-1.5">
            Terverifikasi masuk ke kas BSB Kasilib
          </p>
        </div>
      </div>

      {feedback && (
        <div
          role={feedback.type === 'err' ? 'alert' : 'status'}
          className={`p-3.5 text-xs sm:text-sm font-semibold flex items-center justify-between gap-2 ${
            feedback.type === 'err' ? 'ds-status-err' : 'ds-status-ok'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'err' ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="p-1 cprep-btn-glass cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Actionable: Incoming payments for buyer (if any) */}
      {incomingToBuyer.length > 0 && (
        <div className="cprep-card overflow-hidden">
          <div className="px-6 py-4 border-b-[3px] border-[var(--border)] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ArrowDownLeft className="w-4 h-4 text-[var(--ok-text)]" />
              <h2 className="font-display text-base sm:text-lg uppercase text-[var(--text-primary)]">
                Terima Pembayaran / Pengembalian Dana dari BSB
              </h2>
            </div>
            <span className="font-mono text-xs text-[var(--text-primary)] font-bold tabular-nums">
              {incomingToBuyer.length} transaksi
            </span>
          </div>
          <div className="divide-y-[2px] divide-[var(--border)]">
            {incomingToBuyer.map((pay) => {
              const badge = STATUS_BADGE[pay.status];
              return (
                <div
                  key={pay.id}
                  className="p-5 flex flex-wrap items-center justify-between gap-4"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-bold text-[var(--text-primary)]">
                        {pay.paymentCode}
                      </span>
                      <span
                        className={`px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-[var(--text-primary)] mt-1">
                      {pay.description}
                    </p>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                      {PAYMENT_METHOD_LABEL[pay.method]}
                      {pay.referenceNumber ? ` · Ref: ${pay.referenceNumber}` : ''}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="font-mono text-base font-bold text-[var(--ok-text)] tabular-nums">
                      {formatRupiah(pay.amount)}
                    </span>
                    {pay.status === 'menunggu_konfirmasi' && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={confirmingId === pay.id}
                          onClick={() =>
                            void handleConfirmIncoming(pay, 'terkonfirmasi')
                          }
                          className="px-3.5 py-2 cprep-btn-secondary text-xs cursor-pointer whitespace-nowrap"
                        >
                          Konfirmasi Diterima
                        </button>
                        <button
                          type="button"
                          disabled={confirmingId === pay.id}
                          onClick={() => void handleConfirmIncoming(pay, 'ditolak')}
                          className="px-3 py-2 text-xs raw-btn-destructive cursor-pointer whitespace-nowrap"
                        >
                          Belum Masuk
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Make Payment Form */}
        <form
          onSubmit={handleSubmitPayment}
          noValidate
          className="lg:col-span-6 cprep-card p-6 space-y-4"
        >
          <div className="flex items-start gap-2.5">
            <ArrowUpRight className="w-5 h-5 text-[var(--text-primary)] shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display text-lg sm:text-xl uppercase text-[var(--text-primary)]">
                Bayar Pesanan atau Kirim Pembayaran ke BSB
              </h2>
              <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-0.5">
                Pilih pesanan/tagihan yang belum terbayar atau ajukan pembayaran langsung ke rekening resmi BSB Kasilib.
              </p>
            </div>
          </div>

          <div>
            <label
              htmlFor="buyer-pay-target"
              className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1"
            >
              Tujuan Pembayaran *
            </label>
            <select
              id="buyer-pay-target"
              value={targetSelection}
              onChange={(e) => handleSelectTarget(e.target.value)}
              className="w-full px-3.5 py-2 text-sm ds-input"
            >
              <option value="direct">Pembayaran Langsung / DP Lainnya ke BSB</option>
              {openBills.map((b) => (
                <option key={b.id} value={`bill:${b.id}`}>
                  Tagihan {b.relatedCode || b.paymentCode} — {formatRupiah(b.amount)}
                </option>
              ))}
              {unpaidOrders.map((o) => (
                <option key={o.id} value={`order:${o.id}`}>
                  Pesanan {o.orderCode} ({o.paymentStatus === 'ditolak' ? 'Ditolak - Kirim Ulang' : 'Belum Lunas'}) — {formatRupiah(o.totalAmount)}
                </option>
              ))}
            </select>
          </div>

          {/* Official BSB Payment Info */}
          <div className="p-3.5 cprep-surface-strong space-y-2 text-xs">
            <p className="font-display uppercase tracking-wider text-[var(--text-primary)] flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5" />
              <span>Saluran Pembayaran Resmi BSB Kasilib</span>
            </p>
            <p className="text-[var(--text-primary)]">
              {paymentConfig.bankName}:{' '}
              <strong className="font-mono text-[var(--text-primary)]">
                {paymentConfig.accountNumber}
              </strong>{' '}
              ({paymentConfig.accountHolder})
            </p>
            <p className="text-[var(--text-muted)]">
              Alternatif: {paymentConfig.secondaryBank} · QRIS NMID:{' '}
              <span className="font-mono text-[var(--text-primary)]">
                {paymentConfig.qrisNmid}
              </span>
            </p>
          </div>

          <div>
            <span className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1.5">
              Metode Pembayaran *
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setMethod('transfer_bank')}
                className={`p-2.5 border-[3px] text-left font-ui text-xs transition-colors cursor-pointer ${
                  method === 'transfer_bank'
                    ? 'border-[var(--border)] bg-[var(--surface-inverted)] text-[var(--on-inverted)] font-bold'
                    : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-primary)] hover:bg-[var(--surface-strong)]'
                }`}
              >
                <CreditCard className="w-3.5 h-3.5 mb-1" />
                <span className="uppercase tracking-wide">Transfer Bank</span>
              </button>
              <button
                type="button"
                onClick={() => setMethod('qris')}
                className={`p-2.5 border-[3px] text-left font-ui text-xs transition-colors cursor-pointer ${
                  method === 'qris'
                    ? 'border-[var(--border)] bg-[var(--surface-inverted)] text-[var(--on-inverted)] font-bold'
                    : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-primary)] hover:bg-[var(--surface-strong)]'
                }`}
              >
                <QrCode className="w-3.5 h-3.5 mb-1" />
                <span className="uppercase tracking-wide">QRIS BSB</span>
              </button>
              <button
                type="button"
                onClick={() => setMethod('cod')}
                className={`p-2.5 border-[3px] text-left font-ui text-xs transition-colors cursor-pointer ${
                  method === 'cod'
                    ? 'border-[var(--border)] bg-[var(--surface-inverted)] text-[var(--on-inverted)] font-bold'
                    : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-primary)] hover:bg-[var(--surface-strong)]'
                }`}
              >
                <Truck className="w-3.5 h-3.5 mb-1" />
                <span className="uppercase tracking-wide">Bayar COD</span>
              </button>
            </div>
          </div>

          {method === 'qris' && (
            <QrisPreviewCard
              config={paymentConfig}
              amount={Number(amountStr) > 0 ? Number(amountStr) : undefined}
              editableAmount={paymentConfig.qrisAllowCustomAmount !== false}
              onAmountChange={(val) => setAmountStr(val > 0 ? String(val) : '')}
              compact
              title="Scan QRIS BSB (Uji Coba)"
            />
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="buyer-pay-desc"
                className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1"
              >
                Keterangan Pembayaran *
              </label>
              <input
                id="buyer-pay-desc"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                readOnly={targetSelection !== 'direct'}
                placeholder="Contoh: Pelunasan 2 jerigen Petasol"
                className="w-full px-3 py-2 text-sm ds-input"
              />
            </div>

            <div>
              <label
                htmlFor="buyer-pay-amount"
                className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1"
              >
                Nominal (Rp) *
              </label>
              <input
                id="buyer-pay-amount"
                type="number"
                min={1000}
                step="500"
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                readOnly={
                  targetSelection !== 'direct' &&
                  !(method === 'qris' && paymentConfig.qrisAllowCustomAmount !== false)
                }
                placeholder="210000"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums ds-input"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="buyer-pay-account"
                className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1"
              >
                Nama Pengirim / Rekening Asal
              </label>
              <input
                id="buyer-pay-account"
                type="text"
                value={accountInfo}
                onChange={(e) => setAccountInfo(e.target.value)}
                placeholder="Bank Jateng a.n. Budi / E-Wallet"
                className="w-full px-3 py-2 text-sm ds-input"
              />
            </div>
            <div>
              <label
                htmlFor="buyer-pay-ref"
                className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1"
              >
                No. Referensi / Bukti Transfer
              </label>
              <input
                id="buyer-pay-ref"
                type="text"
                value={referenceNumber}
                onChange={(e) => setReferenceNumber(e.target.value)}
                placeholder="Contoh: TRF-2612-0911"
                className="w-full px-3 py-2 text-sm font-mono ds-input"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="buyer-pay-notes"
              className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1"
            >
              Catatan Tambahan (Opsional)
            </label>
            <input
              id="buyer-pay-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Catatan waktu transfer atau permintaan kuitansi..."
              className="w-full px-3 py-2 text-sm ds-input"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 cprep-btn-primary text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            <span>
              {submitting ? 'Mengirim Pembayaran...' : 'Kirim Konfirmasi Pembayaran'}
            </span>
          </button>
        </form>

        {/* Right: Quick Pay Open Queue & Payment History */}
        <div className="lg:col-span-6 space-y-6">
          {(openBills.length > 0 || unpaidOrders.length > 0) && (
            <div className="cprep-card overflow-hidden">
              <div className="px-6 py-4 border-b-[3px] border-[var(--border)] flex items-center justify-between gap-2">
                <h3 className="font-display text-base sm:text-lg uppercase text-[var(--text-primary)]">
                  Tagihan &amp; Pesanan Belum Lunas
                </h3>
                <span className="font-mono text-xs text-[var(--warn-text)] font-bold tabular-nums">
                  {openBills.length + unpaidOrders.length} perlu aksi
                </span>
              </div>
              <div className="divide-y-[2px] divide-[var(--border)]">
                {openBills.map((bill) => (
                  <div
                    key={bill.id}
                    className="p-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <span className="font-mono text-xs font-bold text-[var(--accent-text)]">
                        {bill.relatedCode || bill.paymentCode}
                      </span>
                      <p className="text-sm font-semibold text-[var(--text-primary)]">
                        {bill.description}
                      </p>
                      <p className="text-xs text-[var(--text-muted)]">
                        Dari: {bill.recipientName}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="font-mono text-sm font-bold text-[var(--text-primary)] tabular-nums">
                        {formatRupiah(bill.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleSelectTarget(`bill:${bill.id}`)}
                        className="px-3 py-1.5 cprep-btn-secondary text-xs cursor-pointer whitespace-nowrap"
                      >
                        Bayar Tagihan
                      </button>
                    </div>
                  </div>
                ))}
                {unpaidOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="p-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <span className="font-mono text-xs font-bold text-[var(--accent-text)]">
                        {ord.orderCode}
                      </span>
                      <p className="text-sm font-semibold text-[var(--text-primary)]">
                        {ord.items.map((i) => `${i.productName} (${i.quantity})`).join(', ')}
                      </p>
                      <p
                        className={`text-xs ${
                          ord.paymentStatus === 'ditolak'
                            ? 'text-[var(--err-text)]'
                            : 'text-[var(--warn-text)]'
                        }`}
                      >
                        {ord.paymentStatus === 'ditolak'
                          ? 'Bukti pembayaran ditolak, silakan kirim ulang'
                          : 'Menunggu pembayaran / verifikasi admin'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5 shrink-0">
                      <span className="font-mono text-sm font-bold text-[var(--text-primary)] tabular-nums">
                        {formatRupiah(ord.totalAmount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleSelectTarget(`order:${ord.id}`)}
                        className="px-3 py-1.5 cprep-btn-primary text-xs cursor-pointer whitespace-nowrap"
                      >
                        Kirim Bukti Bayar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* History */}
          <div className="cprep-card overflow-hidden">
            <div className="px-6 py-4 border-b-[3px] border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-display text-base sm:text-lg uppercase text-[var(--text-primary)]">
                Riwayat Pembayaran Anda
              </h3>
              <div className="flex flex-wrap border-[3px] border-[var(--border)] bg-[var(--bg)]">
                {(
                  [
                    { key: 'all', label: 'Semua' },
                    { key: 'menunggu_konfirmasi', label: 'Menunggu' },
                    { key: 'terkonfirmasi', label: 'Lunas' },
                    { key: 'ditolak', label: 'Ditolak' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setStatusFilter(tab.key)}
                    className={`px-3 py-1.5 font-display text-[11px] uppercase tracking-wider cursor-pointer ${
                      statusFilter === tab.key
                        ? 'bg-[var(--surface-inverted)] text-[var(--on-inverted)]'
                        : 'text-[var(--text-primary)] hover:bg-[var(--surface-strong)]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="divide-y-[2px] divide-[var(--border)]">
              {filteredPayments.map((pay) => {
                const badge = STATUS_BADGE[pay.status];
                const isIncoming = pay.recipientId === profile.uid;
                return (
                  <div key={pay.id} className="p-4 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono font-bold text-[var(--text-primary)]">
                          {pay.paymentCode}
                        </span>
                        {pay.relatedCode && (
                          <span className="font-mono text-[var(--text-muted)]">
                            · Ref: {pay.relatedCode}
                          </span>
                        )}
                        <span
                          className={`px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                      </div>
                      <span
                        className={`font-mono text-sm font-bold tabular-nums ${
                          isIncoming ? 'text-[var(--ok-text)]' : 'text-[var(--text-primary)]'
                        }`}
                      >
                        {isIncoming ? '+' : ''}
                        {formatRupiah(pay.amount)}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-[var(--text-primary)]">
                      {pay.description}
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                      <span>
                        {PAYMENT_METHOD_LABEL[pay.method]}
                        {pay.accountInfo ? ` · ${pay.accountInfo}` : ''}
                        {pay.referenceNumber ? ` · No.Ref ${pay.referenceNumber}` : ''}
                      </span>
                      {pay.confirmedBy && (
                        <span className="text-[var(--ok-text)] font-semibold">
                          Dikonfirmasi: {pay.confirmedBy}
                        </span>
                      )}
                    </div>
                    {pay.notes && (
                      <p className="text-xs text-[var(--text-primary)] bg-[var(--surface-strong)] px-2.5 py-1.5 border-[2px] border-[var(--border)]">
                        {pay.notes}
                      </p>
                    )}
                  </div>
                );
              })}

              {filteredPayments.length === 0 && (
                <div className="p-8 text-center text-sm text-[var(--text-muted)]">
                  Belum ada transaksi pembayaran pada filter ini.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
