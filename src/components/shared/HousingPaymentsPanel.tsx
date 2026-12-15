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
  UserCheck,
  X,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import {
  BSB_PAYMENT_CHANNELS,
  HOUSING_MATERIAL_RATES,
  PAYMENT_METHOD_LABEL,
} from '../../data/bsbInitialData';
import { formatRupiah, paymentSubmissionSchema } from '../../lib/validators';
import type {
  HousingDeposit,
  PaymentChannelSettings,
  PaymentDirection,
  PaymentMethod,
  PaymentRecordStatus,
  PaymentTransaction,
  UserProfile,
} from '../../types/bsb';
import { QrisPreviewCard } from './QrisPreviewCard';

interface HousingPaymentsPanelProps {
  profile: UserProfile;
  deposits: HousingDeposit[];
  payments: PaymentTransaction[];
  paymentConfig?: PaymentChannelSettings;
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
  onGoToProfile: () => void;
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
    label: 'Perlu Cek Ulang',
    cls: 'ds-status-err',
  },
};

export const HousingPaymentsPanel: React.FC<HousingPaymentsPanelProps> = ({
  profile,
  deposits,
  payments,
  paymentConfig = BSB_PAYMENT_CHANNELS,
  onPayBill,
  onCreateDirectPayment,
  onConfirmPayment,
  onGoToProfile,
}) => {
  const [historyFilter, setHistoryFilter] = useState<'all' | 'masuk' | 'keluar'>('all');
  const [selectedBillId, setSelectedBillId] = useState<string>('direct');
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

  const incomingFromBsb = useMemo(
    () => payments.filter((p) => p.direction === 'bsb_ke_perumahan'),
    [payments],
  );

  const outgoingToBsb = useMemo(
    () => payments.filter((p) => p.direction === 'perumahan_ke_bsb'),
    [payments],
  );

  const openOutgoingBills = useMemo(
    () =>
      outgoingToBsb.filter((p) => p.status === 'menunggu_pembayaran'),
    [outgoingToBsb],
  );

  const verifiedUnpaidDeposits = useMemo(
    () =>
      deposits.filter(
        (d) =>
          d.status === 'tertimbang_tercatat' &&
          d.incentivePaymentStatus !== 'terbayar' &&
          !incomingFromBsb.some(
            (p) =>
              p.relatedType === 'housing_deposit' &&
              p.relatedCode === d.depositCode &&
              (p.status === 'menunggu_konfirmasi' || p.status === 'terkonfirmasi'),
          ),
      ),
    [deposits, incomingFromBsb],
  );

  const summary = useMemo(() => {
    const receivedConfirmedRp = incomingFromBsb
      .filter((p) => p.status === 'terkonfirmasi')
      .reduce((s, p) => s + p.amount, 0);
    const awaitingHousingConfirmCount = incomingFromBsb.filter(
      (p) => p.status === 'menunggu_konfirmasi',
    ).length;
    const unpaidIncentiveRp = verifiedUnpaidDeposits.reduce(
      (s, d) => s + (d.actualValueRp ?? d.estimatedValueRp),
      0,
    );
    const openBillsRp = openOutgoingBills.reduce((s, p) => s + p.amount, 0);

    return {
      receivedConfirmedRp,
      awaitingHousingConfirmCount,
      unpaidIncentiveRp,
      openBillsRp,
    };
  }, [incomingFromBsb, verifiedUnpaidDeposits, openOutgoingBills]);

  const visibleHistory = useMemo(() => {
    if (historyFilter === 'masuk') return incomingFromBsb;
    if (historyFilter === 'keluar') return outgoingToBsb;
    return payments;
  }, [payments, incomingFromBsb, outgoingToBsb, historyFilter]);

  const handleSelectBill = (value: string) => {
    setSelectedBillId(value);
    setFeedback(null);
    if (value === 'direct') {
      setDescription('');
      setAmountStr('');
      setReferenceNumber('');
      return;
    }
    const found = openOutgoingBills.find((b) => b.id === value);
    if (found) {
      setDescription(found.description);
      setAmountStr(String(found.amount));
      setMethod(found.method ?? 'transfer_bank');
      setAccountInfo(profile.bankAccountInfo || found.accountInfo || '');
      setReferenceNumber(found.referenceNumber || '');
    }
  };

  const handleConfirmReceive = async (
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
          ? `Insentif diterima penuh oleh unit ${profile.displayName}.`
          : `Unit ${profile.displayName} melaporkan dana belum masuk rekening unit.`,
      );
      setFeedback({
        type: 'ok',
        text:
          decision === 'terkonfirmasi'
            ? `Penerimaan insentif ${pay.paymentCode} dikonfirmasi dan status setoran diperbarui Terbayar.`
            : `Insentif ${pay.paymentCode} ditandai belum masuk agar Admin BSB menindaklanjuti.`,
      });
    } catch {
      setFeedback({
        type: 'err',
        text: 'Gagal memperbarui konfirmasi penerimaan insentif.',
      });
    } finally {
      setConfirmingId(null);
    }
  };

  const handlePayToBsb = async (e: React.FormEvent) => {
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
        text: parsed.error.issues[0]?.message ?? 'Periksa kembali detail pembayaran.',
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
        text: 'Cantumkan rekening pengirim unit atau nomor referensi transfer.',
      });
      return;
    }

    setSubmitting(true);
    try {
      if (selectedBillId !== 'direct') {
        const bill = openOutgoingBills.find((b) => b.id === selectedBillId);
        const customNominalNote =
          parsed.data.method === 'qris' &&
          bill &&
          parsed.data.amount !== bill.amount
            ? `Nominal QRIS dibayar: ${formatRupiah(parsed.data.amount)}`
            : '';
        const mergedNotes = [customNominalNote, parsed.data.notes]
          .filter(Boolean)
          .join(' · ');
        await onPayBill(selectedBillId, {
          method: parsed.data.method,
          accountInfo: parsed.data.accountInfo,
          referenceNumber: parsed.data.referenceNumber,
          notes: mergedNotes || undefined,
        });
        setFeedback({
          type: 'ok',
          text: 'Pembayaran tagihan ke BSB Kasilib berhasil dikirim dan menunggu verifikasi Admin.',
        });
      } else {
        await onCreateDirectPayment({
          direction: 'perumahan_ke_bsb',
          payerId: profile.uid,
          payerName: profile.displayName,
          recipientId: 'bsb-kasilib',
          recipientName: 'Bank Sampah Banjarnegara (BSB Kasilib)',
          relatedType: 'tagihan_perumahan',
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
          text: 'Pembayaran baru dari unit ke BSB berhasil dikirim dan menunggu konfirmasi Admin.',
        });
      }

      setSelectedBillId('direct');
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
            : 'Gagal mengirim pembayaran ke BSB Kasilib.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="cprep-card p-5">
          <p className="text-xs text-[var(--text-muted)]">Insentif Diterima (Terkonfirmasi)</p>
          <p className="font-mono text-2xl font-bold text-[var(--ok-text)] tabular-nums mt-1">
            {formatRupiah(summary.receivedConfirmedRp)}
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-1.5">
            Sudah dikonfirmasi masuk ke kas unit
          </p>
        </div>
        <div className="cprep-card p-5">
          <p className="text-xs text-[var(--text-muted)]">Perlu Konfirmasi Terima Dana</p>
          <p className="font-mono text-2xl font-bold text-[var(--accent-text)] tabular-nums mt-1">
            {summary.awaitingHousingConfirmCount} Transfer
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-1.5">
            Dikirim Admin BSB, menunggu konfirmasi unit
          </p>
        </div>
        <div className="cprep-card p-5">
          <p className="text-xs text-[var(--text-muted)]">Insentif Tertimbang Belum Dibayar</p>
          <p className="font-mono text-2xl font-bold text-[var(--warn-text)] tabular-nums mt-1">
            {formatRupiah(summary.unpaidIncentiveRp)}
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-1.5">
            {verifiedUnpaidDeposits.length} setoran tertimbang menunggu pencairan BSB
          </p>
        </div>
        <div className="cprep-card p-5">
          <p className="text-xs text-[var(--text-muted)]">Tagihan Unit ke BSB Terbuka</p>
          <p className="font-mono text-2xl font-bold text-[var(--err-text)] tabular-nums mt-1">
            {formatRupiah(summary.openBillsRp)}
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-1.5">
            {openOutgoingBills.length} tagihan perlengkapan / pembelian aktif
          </p>
        </div>
      </div>

      {/* Bank Account Alert / Info */}
      <div className="p-4 cprep-surface-strong flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-2.5 text-sm">
          <UserCheck className="w-4 h-4 text-[var(--accent-text)] shrink-0 mt-0.5" />
          <div>
            <p className="font-bold text-[var(--text-primary)]">
              Rekening / E-Wallet Penerima Insentif Unit:
            </p>
            {profile.bankAccountInfo ? (
              <p className="font-mono text-xs text-[var(--accent-text)] font-semibold mt-0.5">
                {profile.bankAccountInfo}
              </p>
            ) : (
              <p className="text-xs text-[var(--warn-text)] mt-0.5">
                Belum diatur — lengkapi rekening bank atau e-wallet agar Admin BSB mudah mentransfer insentif setoran.
              </p>
            )}
          </div>
        </div>
        <button
          type="button"
          onClick={onGoToProfile}
          className="px-3.5 py-2 cprep-btn-glass text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
        >
          {profile.bankAccountInfo ? 'Ubah Rekening Unit' : 'Lengkapi di Profil Saya'}
        </button>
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Section 1: Receive Incentives from BSB */}
        <div className="lg:col-span-6 space-y-6">
          <div className="cprep-card overflow-hidden">
            <div className="px-6 py-4 border-b-[3px] border-[var(--border)] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <ArrowDownLeft className="w-4 h-4 text-[var(--ok-text)]" />
                <h2 className="font-display text-base sm:text-lg uppercase text-[var(--text-primary)]">
                  Terima Pembayaran Insentif dari BSB
                </h2>
              </div>
              <span className="font-mono text-xs text-[var(--text-primary)] font-bold tabular-nums">
                {incomingFromBsb.length} kiriman
              </span>
            </div>

            <div className="divide-y-[2px] divide-[var(--border)]">
              {incomingFromBsb.map((pay) => {
                const badge = STATUS_BADGE[pay.status];
                return (
                  <div key={pay.id} className="p-5 space-y-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs">
                          <span className="font-mono font-bold text-[var(--text-primary)]">
                            {pay.paymentCode}
                          </span>
                          {pay.relatedCode && (
                            <span className="font-mono text-[var(--text-muted)]">
                              · Setoran {pay.relatedCode}
                            </span>
                          )}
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
                          {pay.accountInfo ? ` · ${pay.accountInfo}` : ''}
                          {pay.referenceNumber ? ` · Ref: ${pay.referenceNumber}` : ''}
                        </p>
                      </div>
                      <span className="font-mono text-base font-bold text-[var(--ok-text)] tabular-nums shrink-0">
                        {formatRupiah(pay.amount)}
                      </span>
                    </div>

                    {pay.status === 'menunggu_konfirmasi' && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <button
                          type="button"
                          disabled={confirmingId === pay.id}
                          onClick={() =>
                            void handleConfirmReceive(pay, 'terkonfirmasi')
                          }
                          className="px-3.5 py-2 cprep-btn-secondary text-xs cursor-pointer whitespace-nowrap"
                        >
                          Konfirmasi Dana Diterima
                        </button>
                        <button
                          type="button"
                          disabled={confirmingId === pay.id}
                          onClick={() => void handleConfirmReceive(pay, 'ditolak')}
                          className="px-3 py-2 text-xs raw-btn-destructive cursor-pointer whitespace-nowrap"
                        >
                          Laporkan Belum Masuk
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}

              {incomingFromBsb.length === 0 && (
                <div className="p-6 text-center text-sm text-[var(--text-muted)]">
                  Belum ada transfer pembayaran insentif dari Admin BSB.
                </div>
              )}
            </div>
          </div>

          {verifiedUnpaidDeposits.length > 0 && (
            <div className="cprep-card overflow-hidden">
              <div className="px-6 py-4 border-b-[3px] border-[var(--border)] flex items-center justify-between gap-2">
                <h3 className="font-display text-base uppercase text-[var(--text-primary)]">
                  Setoran Tertimbang Menunggu Pencairan BSB
                </h3>
                <span className="font-mono text-xs text-[var(--warn-text)] font-bold tabular-nums">
                  {verifiedUnpaidDeposits.length} setoran
                </span>
              </div>
              <div className="divide-y-[2px] divide-[var(--border)]">
                {verifiedUnpaidDeposits.map((dep) => {
                  const val = dep.actualValueRp ?? dep.estimatedValueRp;
                  const kg = dep.verifiedWeightKg ?? dep.estimatedWeightKg;
                  return (
                    <div
                      key={dep.id}
                      className="px-5 py-3.5 flex items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <span className="font-mono font-bold text-[var(--text-primary)]">
                          {dep.depositCode}
                        </span>
                        <p className="text-sm font-semibold text-[var(--text-primary)]">
                          {HOUSING_MATERIAL_RATES[dep.materialType]?.label ??
                            dep.materialType}{' '}
                          ({kg} kg)
                        </p>
                      </div>
                      <span className="font-mono text-sm font-bold text-[var(--warn-text)] tabular-nums shrink-0">
                        {formatRupiah(val)}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Section 2: Pay Bills or Direct Payment to BSB */}
        <form
          onSubmit={handlePayToBsb}
          noValidate
          className="lg:col-span-6 cprep-card p-6 space-y-4"
        >
          <div className="flex items-start gap-2.5">
            <ArrowUpRight className="w-5 h-5 text-[var(--text-primary)] shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display text-lg sm:text-xl uppercase text-[var(--text-primary)]">
                Bayar Tagihan / Kirim Pembayaran ke BSB
              </h2>
              <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-0.5">
                Lunasi tagihan perlengkapan cluster (karung pilah, stiker, atau produk BSB) ataupun kirim pembayaran langsung.
              </p>
            </div>
          </div>

          {openOutgoingBills.length > 0 && (
            <div className="p-3.5 ds-status-warn space-y-2">
              <p className="font-display text-xs uppercase tracking-wider">
                Tagihan Terbuka dari BSB ({openOutgoingBills.length})
              </p>
              <div className="space-y-2">
                {openOutgoingBills.map((bill) => (
                  <div
                    key={bill.id}
                    className="flex flex-wrap items-center justify-between gap-2 bg-[var(--surface)] p-2.5 border-[3px] border-[var(--border)] text-xs"
                  >
                    <div>
                      <span className="font-mono font-bold text-[var(--text-primary)]">
                        {bill.relatedCode || bill.paymentCode}
                      </span>
                      <p className="font-semibold text-[var(--text-primary)]">{bill.description}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono font-bold text-[var(--text-primary)] tabular-nums">
                        {formatRupiah(bill.amount)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleSelectBill(bill.id)}
                        className="px-2.5 py-1 cprep-btn-primary text-xs cursor-pointer"
                      >
                        Bayar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="prh-pay-target"
              className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1"
            >
              Jenis Pembayaran *
            </label>
            <select
              id="prh-pay-target"
              value={selectedBillId}
              onChange={(e) => handleSelectBill(e.target.value)}
              className="w-full px-3.5 py-2 text-sm ds-input"
            >
              <option value="direct">Kirim Pembayaran Baru ke BSB Kasilib</option>
              {openOutgoingBills.map((b) => (
                <option key={b.id} value={b.id}>
                  Lunasi Tagihan {b.relatedCode || b.paymentCode} — {formatRupiah(b.amount)}
                </option>
              ))}
            </select>
          </div>

          <div className="p-3.5 cprep-surface-strong space-y-1.5 text-xs">
            <p className="font-display uppercase tracking-wider text-[var(--text-primary)] flex items-center gap-1.5">
              <Building2 className="w-3.5 h-3.5" />
              <span>Rekening Resmi Penerima (BSB Kasilib)</span>
            </p>
            <p className="text-[var(--text-primary)]">
              {paymentConfig.bankName}:{' '}
              <strong className="font-mono">{paymentConfig.accountNumber}</strong>{' '}
              ({paymentConfig.accountHolder})
            </p>
            <p className="text-[var(--text-muted)]">
              {paymentConfig.secondaryBank} · QRIS NMID:{' '}
              <span className="font-mono text-[var(--text-primary)]">{paymentConfig.qrisNmid}</span>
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
                className={`p-2.5 border-[3px] text-left text-xs transition-colors cursor-pointer ${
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
                className={`p-2.5 border-[3px] text-left text-xs transition-colors cursor-pointer ${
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
                className={`p-2.5 border-[3px] text-left text-xs transition-colors cursor-pointer ${
                  method === 'cod'
                    ? 'border-[var(--border)] bg-[var(--surface-inverted)] text-[var(--on-inverted)] font-bold'
                    : 'border-[var(--border)] bg-[var(--bg)] text-[var(--text-primary)] hover:bg-[var(--surface-strong)]'
                }`}
              >
                <Truck className="w-3.5 h-3.5 mb-1" />
                <span className="uppercase tracking-wide">Tunai / Kurir</span>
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
                htmlFor="prh-pay-desc"
                className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1"
              >
                Keterangan Pembayaran *
              </label>
              <input
                id="prh-pay-desc"
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                readOnly={selectedBillId !== 'direct'}
                placeholder="Contoh: Pembelian karung pilah & Petasol"
                className="w-full px-3 py-2 text-sm ds-input"
              />
            </div>

            <div>
              <label
                htmlFor="prh-pay-amount"
                className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1"
              >
                Nominal (Rp) *
              </label>
              <input
                id="prh-pay-amount"
                type="number"
                min={1000}
                step="500"
                value={amountStr}
                onChange={(e) => setAmountStr(e.target.value)}
                readOnly={
                  selectedBillId !== 'direct' &&
                  !(method === 'qris' && paymentConfig.qrisAllowCustomAmount !== false)
                }
                placeholder="125000"
                className="w-full px-3 py-2 text-sm font-mono tabular-nums ds-input"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="prh-pay-acc"
                className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1"
              >
                Rekening Pengirim Unit
              </label>
              <input
                id="prh-pay-acc"
                type="text"
                value={accountInfo}
                onChange={(e) => setAccountInfo(e.target.value)}
                placeholder="Bank Jateng BSU / Kas Tunai"
                className="w-full px-3 py-2 text-sm ds-input"
              />
            </div>
            <div>
              <label
                htmlFor="prh-pay-ref"
                className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1"
              >
                Nomor Referensi / Bukti
              </label>
              <input
                id="prh-pay-ref"
                type="text"
                value={referenceNumber}
                onChange={(e) => setReferenceNumber(e.target.value)}
                placeholder="Contoh: TRF-PRH-2612"
                className="w-full px-3 py-2 text-sm font-mono ds-input"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="prh-pay-notes"
              className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1"
            >
              Catatan Tambahan (Opsional)
            </label>
            <input
              id="prh-pay-notes"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Catatan untuk Admin BSB..."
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
              {submitting ? 'Mengirim Pembayaran...' : 'Kirim Pembayaran ke BSB'}
            </span>
          </button>
        </form>
      </div>

      {/* Section 3: All Housing Payment History */}
      <div className="cprep-card overflow-hidden">
        <div className="px-6 py-4 border-b-[3px] border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-base sm:text-lg uppercase text-[var(--text-primary)]">
              Riwayat Transaksi Pembayaran Masuk &amp; Keluar Unit
            </h3>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Seluruh catatan insentif dari BSB maupun pembayaran tagihan unit ke BSB Kasilib.
            </p>
          </div>
          <div className="flex flex-wrap border-[3px] border-[var(--border)] bg-[var(--bg)]">
            {(
              [
                { key: 'all', label: 'Semua' },
                { key: 'masuk', label: 'Masuk dari BSB' },
                { key: 'keluar', label: 'Keluar ke BSB' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setHistoryFilter(opt.key)}
                className={`px-3 py-1.5 font-display text-[11px] uppercase tracking-wider cursor-pointer ${
                  historyFilter === opt.key
                    ? 'bg-[var(--surface-inverted)] text-[var(--on-inverted)]'
                    : 'text-[var(--text-primary)] hover:bg-[var(--surface-strong)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="ds-table-head text-xs">
              <tr>
                <th className="px-5 py-3 font-semibold">Kode &amp; Referensi</th>
                <th className="px-4 py-3 font-semibold">Arus Dana</th>
                <th className="px-4 py-3 font-semibold">Keterangan</th>
                <th className="px-4 py-3 font-semibold">Metode &amp; Rekening</th>
                <th className="px-4 py-3 font-semibold text-right">Nominal</th>
                <th className="px-5 py-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y-[2px] divide-[var(--border)]">
              {visibleHistory.map((pay) => {
                const badge = STATUS_BADGE[pay.status];
                const isMasuk = pay.direction === 'bsb_ke_perumahan';
                return (
                  <tr
                    key={pay.id}
                    className="hover:bg-[var(--surface-strong)] transition-colors"
                  >
                    <td className="px-5 py-3 align-top">
                      <span className="font-mono text-xs font-bold text-[var(--accent-text)] block">
                        {pay.paymentCode}
                      </span>
                      {pay.relatedCode && (
                        <span className="font-mono text-xs text-[var(--text-muted)]">
                          {pay.relatedCode}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 align-top text-xs font-semibold">
                      <span
                        className={
                          isMasuk ? 'text-[var(--ok-text)]' : 'text-[var(--warn-text)]'
                        }
                      >
                        {isMasuk ? 'BSB → Unit' : 'Unit → BSB'}
                      </span>
                    </td>
                    <td className="px-4 py-3 align-top text-xs text-[var(--text-primary)]">
                      <p className="font-semibold">{pay.description}</p>
                      {pay.notes && (
                        <p className="text-[var(--text-muted)] mt-0.5">{pay.notes}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 align-top text-xs text-[var(--text-muted)]">
                      <p className="font-semibold text-[var(--text-primary)]">
                        {PAYMENT_METHOD_LABEL[pay.method]}
                      </p>
                      {pay.accountInfo && <p>{pay.accountInfo}</p>}
                      {pay.referenceNumber && (
                        <p className="font-mono">Ref: {pay.referenceNumber}</p>
                      )}
                    </td>
                    <td
                      className={`px-4 py-3 align-top text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                        isMasuk ? 'text-[var(--ok-text)]' : 'text-[var(--text-primary)]'
                      }`}
                    >
                      {isMasuk ? '+' : '-'}
                      {formatRupiah(pay.amount)}
                    </td>
                    <td className="px-5 py-3 align-top text-xs">
                      <span
                        className={`inline-block px-2 py-0.5 text-[11px] font-semibold uppercase tracking-[1px] ${badge.cls}`}
                      >
                        {badge.label}
                      </span>
                      {pay.confirmedBy && (
                        <span className="block text-[11px] text-[var(--text-muted)] mt-1">
                          Oleh: {pay.confirmedBy}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
              {visibleHistory.length === 0 && (
                <tr>
                  <td
                    colSpan={6}
                    className="p-8 text-center text-sm text-[var(--text-muted)]"
                  >
                    Belum ada transaksi pembayaran pada filter ini.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
