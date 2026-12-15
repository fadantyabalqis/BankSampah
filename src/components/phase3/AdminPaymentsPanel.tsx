'use client';

import {
  AlertCircle,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle2,
  Eye,
  PlusCircle,
  QrCode,
  RotateCcw,
  Save,
  Trash2,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import React, { useEffect, useMemo, useState } from 'react';
import {
  BSB_PAYMENT_CHANNELS,
  HOUSING_MATERIAL_RATES,
  PAYMENT_METHOD_LABEL,
} from '../../data/bsbInitialData';
import { buildTestQrisPayload } from '../../lib/qris';
import {
  formatRupiah,
  paymentChannelSchema,
  paymentSubmissionSchema,
} from '../../lib/validators';
import type {
  HousingDeposit,
  Order,
  PaymentChannelSettings,
  PaymentDirection,
  PaymentMethod,
  PaymentRecordStatus,
  PaymentTransaction,
  UserProfile,
} from '../../types/bsb';
import { QrisPreviewCard } from '../shared/QrisPreviewCard';

interface AdminPaymentsPanelProps {
  orders: Order[];
  deposits: HousingDeposit[];
  payments: PaymentTransaction[];
  portalUsers: UserProfile[];
  readOnly?: boolean;
  onConfirmOrderPayment: (
    orderId: string,
    decision: 'terkonfirmasi' | 'ditolak',
    notes?: string,
  ) => Promise<void>;
  onCreatePayment: (payload: {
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
  onPayHousingIncentive: (
    depositId: string,
    payload: {
      method: PaymentMethod;
      accountInfo?: string;
      referenceNumber?: string;
      notes?: string;
    },
  ) => Promise<void>;
  paymentConfig?: PaymentChannelSettings;
  onUpdatePaymentConfig?: (
    config: Partial<PaymentChannelSettings>,
  ) => Promise<PaymentChannelSettings>;
  onResetPaymentConfig?: () => Promise<PaymentChannelSettings>;
}

const DIRECTION_LABEL: Record<PaymentDirection, string> = {
  pembeli_ke_bsb: 'Pembeli → BSB',
  perumahan_ke_bsb: 'Perumahan → BSB',
  bsb_ke_perumahan: 'BSB → Perumahan',
};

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
    label: 'Ditolak',
    cls: 'ds-status-err',
  },
};

export const AdminPaymentsPanel: React.FC<AdminPaymentsPanelProps> = ({
  orders,
  deposits,
  payments,
  portalUsers,
  readOnly = false,
  onConfirmOrderPayment,
  onCreatePayment,
  onConfirmPayment,
  onPayHousingIncentive,
  paymentConfig = BSB_PAYMENT_CHANNELS,
  onUpdatePaymentConfig,
  onResetPaymentConfig,
}) => {
  const [subTab, setSubTab] = useState<'masuk' | 'keluar' | 'semua' | 'qris'>('masuk');
  const [dirFilter, setDirFilter] = useState<'all' | PaymentDirection>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | PaymentRecordStatus>('all');
  const [actingId, setActingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );

  // Editable Payment Channel & Test QRIS Config state
  const [draftConfig, setDraftConfig] = useState<PaymentChannelSettings>(paymentConfig);
  const [previewQrisAmount, setPreviewQrisAmount] = useState<number>(210000);
  const [savingConfig, setSavingConfig] = useState(false);

  useEffect(() => {
    setDraftConfig(paymentConfig);
  }, [paymentConfig]);

  // Create invoice (tagihan ke pembeli / perumahan)
  const [billDirection, setBillDirection] = useState<'perumahan_ke_bsb' | 'pembeli_ke_bsb'>(
    'perumahan_ke_bsb',
  );
  const [billTargetUid, setBillTargetUid] = useState('');
  const [billCustomName, setBillCustomName] = useState('');
  const [billRefCode, setBillRefCode] = useState('');
  const [billDesc, setBillDesc] = useState('');
  const [billAmount, setBillAmount] = useState('');
  const [billMethod, setBillMethod] = useState<PaymentMethod>('transfer_bank');
  const [billNotes, setBillNotes] = useState('');
  const [creatingBill, setCreatingBill] = useState(false);

  // Pay housing incentive modal
  const [payDepositTarget, setPayDepositTarget] = useState<HousingDeposit | null>(null);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('transfer_bank');
  const [payAccountInfo, setPayAccountInfo] = useState('');
  const [payRefNumber, setPayRefNumber] = useState('');
  const [payNotes, setPayNotes] = useState('');

  // Direct outgoing payment form (Admin -> Perumahan/Pembeli)
  const [outTargetUid, setOutTargetUid] = useState('');
  const [outDesc, setOutDesc] = useState('');
  const [outAmount, setOutAmount] = useState('');
  const [outMethod, setOutMethod] = useState<PaymentMethod>('transfer_bank');
  const [outAccount, setOutAccount] = useState('');
  const [outRef, setOutRef] = useState('');
  const [creatingOut, setCreatingOut] = useState(false);

  const housingUsers = useMemo(
    () => portalUsers.filter((u) => u.role === 'perumahan'),
    [portalUsers],
  );
  const buyerUsers = useMemo(
    () => portalUsers.filter((u) => u.role === 'pembeli'),
    [portalUsers],
  );

  const incomingAwaitingConfirm = useMemo(
    () =>
      payments.filter(
        (p) =>
          (p.direction === 'pembeli_ke_bsb' ||
            p.direction === 'perumahan_ke_bsb') &&
          p.status === 'menunggu_konfirmasi',
      ),
    [payments],
  );

  // Orders waiting payment verification that don't already have an awaiting payment transaction
  const unmatchedPendingOrders = useMemo(
    () =>
      orders.filter(
        (o) =>
          o.status !== 'dibatalkan' &&
          o.paymentStatus === 'menunggu_verifikasi' &&
          !payments.some(
            (p) =>
              p.relatedType === 'order' &&
              p.relatedCode === o.orderCode &&
              p.status === 'menunggu_konfirmasi',
          ),
      ),
    [orders, payments],
  );

  const unpaidHousingDeposits = useMemo(
    () =>
      deposits.filter(
        (d) =>
          d.status === 'tertimbang_tercatat' &&
          d.incentivePaymentStatus !== 'terbayar',
      ),
    [deposits],
  );

  const summary = useMemo(() => {
    const incomingConfirmedRp = payments
      .filter(
        (p) =>
          (p.direction === 'pembeli_ke_bsb' ||
            p.direction === 'perumahan_ke_bsb') &&
          p.status === 'terkonfirmasi',
      )
      .reduce((s, p) => s + p.amount, 0);
    const outgoingConfirmedRp = payments
      .filter(
        (p) =>
          p.direction === 'bsb_ke_perumahan' && p.status === 'terkonfirmasi',
      )
      .reduce((s, p) => s + p.amount, 0);
    const unpaidIncentiveRp = unpaidHousingDeposits.reduce(
      (s, d) => s + (d.actualValueRp ?? d.estimatedValueRp),
      0,
    );
    return {
      awaitingConfirmCount:
        incomingAwaitingConfirm.length + unmatchedPendingOrders.length,
      unpaidDepositsCount: unpaidHousingDeposits.length,
      unpaidIncentiveRp,
      incomingConfirmedRp,
      outgoingConfirmedRp,
    };
  }, [
    payments,
    incomingAwaitingConfirm,
    unmatchedPendingOrders,
    unpaidHousingDeposits,
  ]);

  const filteredAllPayments = useMemo(
    () =>
      payments.filter((p) => {
        if (dirFilter !== 'all' && p.direction !== dirFilter) return false;
        if (statusFilter !== 'all' && p.status !== statusFilter) return false;
        return true;
      }),
    [payments, dirFilter, statusFilter],
  );

  const openPayDepositModal = (dep: HousingDeposit) => {
    const matchedUser = portalUsers.find((u) => u.uid === dep.housingUnitId);
    setPayDepositTarget(dep);
    setPayMethod(dep.incentivePaymentMethod ?? 'transfer_bank');
    setPayAccountInfo(
      dep.incentivePaymentAccount ||
        matchedUser?.bankAccountInfo ||
        `${dep.housingName} (${dep.picName})`,
    );
    setPayRefNumber(dep.incentivePaymentRef || '');
    setPayNotes(`Pembayaran insentif setoran ${dep.depositCode}`);
  };

  const handleConfirmPayTx = async (
    pay: PaymentTransaction,
    decision: 'terkonfirmasi' | 'ditolak',
  ) => {
    setFeedback(null);
    setActingId(pay.id);
    try {
      await onConfirmPayment(
        pay.id,
        decision,
        decision === 'terkonfirmasi'
          ? 'Pembayaran diterima dan diverifikasi oleh Admin BSB.'
          : 'Pembayaran ditolak oleh Admin BSB (dana belum sesuai/belum masuk).',
      );
      setFeedback({
        type: 'ok',
        text:
          decision === 'terkonfirmasi'
            ? `Pembayaran ${pay.paymentCode} dikonfirmasi lunas dan tercatat di Buku Kas.`
            : `Pembayaran ${pay.paymentCode} ditandai ditolak.`,
      });
    } catch {
      setFeedback({
        type: 'err',
        text: 'Gagal memproses konfirmasi pembayaran.',
      });
    } finally {
      setActingId(null);
    }
  };

  const handleConfirmOrderPay = async (
    ord: Order,
    decision: 'terkonfirmasi' | 'ditolak',
  ) => {
    setFeedback(null);
    setActingId(ord.id);
    try {
      await onConfirmOrderPayment(
        ord.id,
        decision,
        decision === 'terkonfirmasi'
          ? `Pembayaran pesanan ${ord.orderCode} diverifikasi lunas.`
          : `Bukti pembayaran pesanan ${ord.orderCode} ditolak.`,
      );
      setFeedback({
        type: 'ok',
        text:
          decision === 'terkonfirmasi'
            ? `Pembayaran pesanan ${ord.orderCode} dikonfirmasi lunas dan masuk ke Buku Kas.`
            : `Pembayaran pesanan ${ord.orderCode} ditolak.`,
      });
    } catch {
      setFeedback({
        type: 'err',
        text: 'Gagal mengonfirmasi pembayaran pesanan.',
      });
    } finally {
      setActingId(null);
    }
  };

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const parsed = paymentSubmissionSchema.safeParse({
      description: billDesc,
      amount: billAmount,
      method: billMethod,
      notes: billNotes,
    });
    if (!parsed.success) {
      setFeedback({
        type: 'err',
        text: parsed.error.issues[0]?.message ?? 'Periksa isian tagihan pembayaran.',
      });
      return;
    }

    const candidates = billDirection === 'perumahan_ke_bsb' ? housingUsers : buyerUsers;
    const selectedUser = candidates.find((u) => u.uid === billTargetUid);
    const payerId = selectedUser?.uid || `ext-${Date.now()}`;
    const payerName = selectedUser?.displayName || billCustomName.trim();

    if (!payerName) {
      setFeedback({
        type: 'err',
        text: 'Pilih akun penerima tagihan atau ketikkan nama pihak tertagih.',
      });
      return;
    }

    setCreatingBill(true);
    try {
      await onCreatePayment({
        direction: billDirection,
        payerId,
        payerName,
        recipientId: 'bsb-kasilib',
        recipientName: 'Bank Sampah Banjarnegara (BSB Kasilib)',
        relatedType:
          billDirection === 'perumahan_ke_bsb'
            ? 'tagihan_perumahan'
            : 'pembelian_langsung',
        relatedCode: billRefCode.trim() || undefined,
        description: parsed.data.description,
        amount: parsed.data.amount,
        method: parsed.data.method,
        accountInfo: `${paymentConfig.bankName} · ${paymentConfig.accountNumber}`,
        status: 'menunggu_pembayaran',
        notes: parsed.data.notes,
      });
      setFeedback({
        type: 'ok',
        text: `Tagihan pembayaran untuk ${payerName} berhasil dikirim ke portal terkait.`,
      });
      setBillTargetUid('');
      setBillCustomName('');
      setBillRefCode('');
      setBillDesc('');
      setBillAmount('');
      setBillNotes('');
    } catch {
      setFeedback({ type: 'err', text: 'Gagal membuat tagihan pembayaran.' });
    } finally {
      setCreatingBill(false);
    }
  };

  const handleSubmitPayDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payDepositTarget) return;
    setFeedback(null);
    setActingId(payDepositTarget.id);
    try {
      await onPayHousingIncentive(payDepositTarget.id, {
        method: payMethod,
        accountInfo: payAccountInfo.trim() || undefined,
        referenceNumber: payRefNumber.trim() || undefined,
        notes: payNotes.trim() || undefined,
      });
      setFeedback({
        type: 'ok',
        text: `Pembayaran insentif ${payDepositTarget.depositCode} dikirim ke ${payDepositTarget.housingName} dan menunggu konfirmasi unit.`,
      });
      setPayDepositTarget(null);
    } catch {
      setFeedback({
        type: 'err',
        text: 'Gagal mencatat pembayaran insentif setoran perumahan.',
      });
    } finally {
      setActingId(null);
    }
  };

  const handleCreateDirectOutgoing = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const parsed = paymentSubmissionSchema.safeParse({
      description: outDesc,
      amount: outAmount,
      method: outMethod,
      accountInfo: outAccount,
      referenceNumber: outRef,
    });
    if (!parsed.success) {
      setFeedback({
        type: 'err',
        text: parsed.error.issues[0]?.message ?? 'Periksa kembali nominal dan keterangan pembayaran.',
      });
      return;
    }
    const targetUser = portalUsers.find((u) => u.uid === outTargetUid);
    if (!targetUser) {
      setFeedback({
        type: 'err',
        text: 'Pilih penerima pembayaran keluar (unit perumahan / pembeli).',
      });
      return;
    }

    setCreatingOut(true);
    try {
      await onCreatePayment({
        direction: 'bsb_ke_perumahan',
        payerId: 'bsb-kasilib',
        payerName: 'Bank Sampah Banjarnegara (BSB Kasilib)',
        recipientId: targetUser.uid,
        recipientName: targetUser.displayName,
        relatedType: 'housing_deposit',
        description: parsed.data.description,
        amount: parsed.data.amount,
        method: parsed.data.method,
        accountInfo: parsed.data.accountInfo || targetUser.bankAccountInfo,
        referenceNumber: parsed.data.referenceNumber,
        status: 'menunggu_konfirmasi',
      });
      setFeedback({
        type: 'ok',
        text: `Pembayaran keluar untuk ${targetUser.displayName} berhasil dikirim dan menunggu konfirmasi penerima.`,
      });
      setOutTargetUid('');
      setOutDesc('');
      setOutAmount('');
      setOutAccount('');
      setOutRef('');
    } catch {
      setFeedback({ type: 'err', text: 'Gagal mengirim pembayaran keluar.' });
    } finally {
      setCreatingOut(false);
    }
  };

  const handleSaveChannelConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdatePaymentConfig) return;
    setFeedback(null);

    const parsed = paymentChannelSchema.safeParse({
      bankName: draftConfig.bankName,
      accountNumber: draftConfig.accountNumber,
      accountHolder: draftConfig.accountHolder,
      secondaryBank: draftConfig.secondaryBank,
      qrisMerchantName: draftConfig.qrisMerchantName,
      qrisMerchantCity: draftConfig.qrisMerchantCity,
      qrisNmid: draftConfig.qrisNmid,
      qrisPayload: draftConfig.qrisPayload,
      qrisAllowCustomAmount: draftConfig.qrisAllowCustomAmount !== false,
      qrisNotes: draftConfig.qrisNotes,
      codNote: draftConfig.codNote,
    });

    if (!parsed.success) {
      setFeedback({
        type: 'err',
        text:
          parsed.error.issues[0]?.message ??
          'Periksa kembali isian QRIS uji coba & saluran pembayaran.',
      });
      return;
    }

    setSavingConfig(true);
    try {
      await onUpdatePaymentConfig({
        ...parsed.data,
        qrisAllowCustomAmount: draftConfig.qrisAllowCustomAmount !== false,
        qrisCustomImageUrl: draftConfig.qrisCustomImageUrl,
      });
      setFeedback({
        type: 'ok',
        text: 'Pengaturan QRIS Uji Coba & saluran pembayaran BSB disimpan dan langsung aktif di portal Pembeli serta Perumahan.',
      });
    } catch {
      setFeedback({
        type: 'err',
        text: 'Gagal menyimpan pengaturan QRIS & saluran pembayaran.',
      });
    } finally {
      setSavingConfig(false);
    }
  };

  const handleResetChannelConfig = async () => {
    if (!onResetPaymentConfig) return;
    setFeedback(null);
    setSavingConfig(true);
    try {
      const next = await onResetPaymentConfig();
      setDraftConfig(next);
      setFeedback({
        type: 'ok',
        text: 'Pengaturan QRIS Uji Coba & rekening BSB dipulihkan ke nilai awal.',
      });
    } catch {
      setFeedback({
        type: 'err',
        text: 'Gagal mereset pengaturan QRIS & rekening.',
      });
    } finally {
      setSavingConfig(false);
    }
  };

  const handleUploadCustomQris = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setFeedback({
        type: 'err',
        text: 'Pilih berkas gambar (PNG, JPG, atau WEBP) untuk kode QRIS.',
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) return;
      const img = new Image();
      img.onload = () => {
        const maxSize = 480;
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          const dataUrl = canvas.toDataURL('image/png', 0.9);
          setDraftConfig((prev) => ({
            ...prev,
            qrisCustomImageUrl: dataUrl,
          }));
        }
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      {readOnly && (
        <div className="p-4 ds-status-info flex items-start gap-3 text-xs sm:text-sm">
          <Eye className="w-4 h-4 shrink-0 mt-0.5 text-[var(--accent-text)]" />
          <div>
            <p className="font-bold text-[var(--text-primary)]">
              Mode Pantau Pembayaran Sekretaris (Read-Only)
            </p>
            <p className="text-[var(--text-muted)] mt-0.5">
              Anda dapat memantau status pembayaran pembeli, antrean insentif perumahan, serta seluruh riwayat transaksi. Pengaturan saluran QRIS/rekening BSB, pencairan dana, dan rekonsiliasi utama dikunci untuk peran Admin.
            </p>
          </div>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="cprep-card p-5">
          <p className="text-xs text-[var(--text-muted)]">Konfirmasi Terima Pembayaran</p>
          <p className="font-mono text-2xl font-bold text-[var(--accent-text)] tabular-nums mt-1">
            {summary.awaitingConfirmCount} Menunggu
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-1.5">
            Transfer pembeli &amp; unit perlu diverifikasi
          </p>
        </div>

        <div className="cprep-card p-5">
          <p className="text-xs text-[var(--text-muted)]">Insentif Setoran Perlu Dibayar</p>
          <p className="font-mono text-2xl font-bold text-[var(--warn-text)] tabular-nums mt-1">
            {formatRupiah(summary.unpaidIncentiveRp)}
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-1.5">
            {summary.unpaidDepositsCount} setoran tertimbang belum dibayar
          </p>
        </div>

        <div className="cprep-card p-5">
          <p className="text-xs text-[var(--text-muted)]">Total Terima Terkonfirmasi</p>
          <p className="font-mono text-2xl font-bold text-[var(--ok-text)] tabular-nums mt-1">
            {formatRupiah(summary.incomingConfirmedRp)}
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-1.5">
            Dari Pembeli &amp; Perumahan masuk kas BSB
          </p>
        </div>

        <div className="cprep-card p-5">
          <p className="text-xs text-[var(--text-muted)]">Total Bayar Keluar Terkonfirmasi</p>
          <p className="font-mono text-2xl font-bold text-[var(--text-primary)] tabular-nums mt-1">
            {formatRupiah(summary.outgoingConfirmedRp)}
          </p>
          <p className="text-xs text-[var(--text-muted)] mt-1.5">
            Insentif perumahan dikonfirmasi diterima
          </p>
        </div>
      </div>

      {feedback && (
        <div
          role={feedback.type === 'err' ? 'alert' : 'status'}
          className={`p-3.5 text-sm flex items-center justify-between gap-2 ${
            feedback.type === 'err' ? 'ds-status-err' : 'ds-status-info'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'err' ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-[var(--ok-text)] shrink-0" />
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

      {/* Sub-tab switcher */}
      <div className="flex flex-wrap border-[3px] border-[var(--border)] bg-[var(--bg)] divide-x-[2px] divide-[var(--border)] w-fit">
        <button
          type="button"
          onClick={() => setSubTab('masuk')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 font-ui text-xs font-semibold uppercase tracking-wide tabular-nums cursor-pointer transition-colors ${
            subTab === 'masuk'
              ? 'bg-[var(--surface-inverted)] text-[var(--on-inverted)]'
              : 'text-[var(--text-primary)] hover:bg-[var(--surface-inverted)] hover:text-[var(--on-inverted)]'
          }`}
        >
          <ArrowDownLeft className="w-3.5 h-3.5" />
          <span>Terima Pembayaran &amp; Buat Tagihan ({summary.awaitingConfirmCount})</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('keluar')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 font-ui text-xs font-semibold uppercase tracking-wide tabular-nums cursor-pointer transition-colors ${
            subTab === 'keluar'
              ? 'bg-[var(--surface-inverted)] text-[var(--on-inverted)]'
              : 'text-[var(--text-primary)] hover:bg-[var(--surface-inverted)] hover:text-[var(--on-inverted)]'
          }`}
        >
          <ArrowUpRight className="w-3.5 h-3.5" />
          <span>Bayar Insentif Perumahan ({summary.unpaidDepositsCount})</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('semua')}
          className={`inline-flex items-center gap-1.5 px-4 py-2 font-ui text-xs font-semibold uppercase tracking-wide tabular-nums cursor-pointer transition-colors ${
            subTab === 'semua'
              ? 'bg-[var(--surface-inverted)] text-[var(--on-inverted)]'
              : 'text-[var(--text-primary)] hover:bg-[var(--surface-inverted)] hover:text-[var(--on-inverted)]'
          }`}
        >
          <Wallet className="w-3.5 h-3.5" />
          <span>Semua Transaksi ({payments.length})</span>
        </button>
        {!readOnly && (
          <button
            type="button"
            onClick={() => setSubTab('qris')}
            className={`inline-flex items-center gap-1.5 px-4 py-2 font-ui text-xs font-semibold uppercase tracking-wide cursor-pointer transition-colors ${
              subTab === 'qris'
                ? 'bg-[var(--surface-inverted)] text-[var(--on-inverted)]'
                : 'text-[var(--text-primary)] hover:bg-[var(--surface-inverted)] hover:text-[var(--on-inverted)]'
            }`}
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>Pengaturan QRIS &amp; Rekening</span>
          </button>
        )}
      </div>

      {/* SubTab 1: Terima Pembayaran & Buat Tagihan */}
      {subTab === 'masuk' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className={`${readOnly ? 'lg:col-span-12' : 'lg:col-span-7'} cprep-card overflow-hidden`}>
            <div className="px-6 py-4 border-b-[3px] border-[var(--border)] flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold uppercase text-[var(--text-primary)]">
                  Antrean Konfirmasi Terima Pembayaran
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Verifikasi bukti pembayaran dari Pembeli maupun Unit Perumahan agar tercatat ke Buku Kas.
                </p>
              </div>
              <span className="font-mono text-xs text-[var(--text-primary)] font-bold tabular-nums">
                {summary.awaitingConfirmCount} item
              </span>
            </div>

            <div className="divide-y-[2px] divide-[var(--border)]">
              {incomingAwaitingConfirm.map((pay) => (
                <div key={pay.id} className="p-5 space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono font-bold text-[var(--accent-text)]">
                          {pay.paymentCode}
                        </span>
                        <span className="text-[var(--text-muted)]">
                          {DIRECTION_LABEL[pay.direction]}
                        </span>
                        {pay.relatedCode && (
                          <span className="font-mono text-[var(--text-primary)]">
                            · {pay.relatedCode}
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-bold text-[var(--text-primary)] mt-1">
                        {pay.payerName} — {pay.description}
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

                  {!readOnly && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={actingId === pay.id}
                        onClick={() => void handleConfirmPayTx(pay, 'terkonfirmasi')}
                        className="px-3.5 py-2 cprep-btn-secondary text-xs font-bold cursor-pointer whitespace-nowrap"
                      >
                        Terima &amp; Konfirmasi Lunas
                      </button>
                      <button
                        type="button"
                        disabled={actingId === pay.id}
                        onClick={() => void handleConfirmPayTx(pay, 'ditolak')}
                        className="px-3 py-2 text-xs raw-btn-destructive cursor-pointer whitespace-nowrap"
                      >
                        Tolak Pembayaran
                      </button>
                    </div>
                  )}
                </div>
              ))}

              {unmatchedPendingOrders.map((ord) => (
                <div key={ord.id} className="p-5 space-y-2.5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono font-bold text-[var(--accent-text)]">
                          {ord.orderCode}
                        </span>
                        <span className="text-[var(--text-muted)]">Pesanan Pembeli</span>
                      </div>
                      <p className="text-sm font-bold text-[var(--text-primary)] mt-1">
                        {ord.buyerName} —{' '}
                        {ord.items.map((i) => `${i.productName} (${i.quantity})`).join(', ')}
                      </p>
                      <p className="text-xs text-[var(--text-muted)] mt-0.5">
                        {PAYMENT_METHOD_LABEL[ord.paymentMethod ?? 'cod']}
                        {ord.paymentDetail ? ` · ${ord.paymentDetail}` : ''}
                        {ord.paymentReference ? ` · Ref: ${ord.paymentReference}` : ''}
                      </p>
                    </div>
                    <span className="font-mono text-base font-bold text-[var(--ok-text)] tabular-nums shrink-0">
                      {formatRupiah(ord.totalAmount)}
                    </span>
                  </div>

                  {!readOnly && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={actingId === ord.id}
                        onClick={() =>
                          void handleConfirmOrderPay(ord, 'terkonfirmasi')
                        }
                        className="px-3.5 py-2 cprep-btn-secondary text-xs font-bold cursor-pointer whitespace-nowrap"
                      >
                        Terima &amp; Konfirmasi Lunas
                      </button>
                      <button
                        type="button"
                        disabled={actingId === ord.id}
                        onClick={() => void handleConfirmOrderPay(ord, 'ditolak')}
                        className="px-3 py-2 text-xs raw-btn-destructive cursor-pointer whitespace-nowrap"
                      >
                        Tolak Pembayaran
                      </button>
                    </div>
                  )}
                </div>
              ))}

              {summary.awaitingConfirmCount === 0 && (
                <div className="p-8 text-center text-sm text-[var(--text-muted)]">
                  Seluruh pembayaran masuk telah dikonfirmasi. Tidak ada antrean tertunda.
                </div>
              )}
            </div>
          </div>

          {/* Create Invoice Form */}
          {!readOnly && (
          <form
            onSubmit={handleCreateInvoice}
            noValidate
            className="lg:col-span-5 cprep-card p-6 space-y-4"
          >
            <div className="flex items-start gap-2">
              <PlusCircle className="w-5 h-5 text-[var(--accent-text)] shrink-0 mt-0.5" />
              <div>
                <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
                  Buat Tagihan Pembayaran ke Pembeli / Perumahan
                </h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Tagihan akan muncul otomatis di tab Pembayaran pada portal terkait.
                </p>
              </div>
            </div>

            <div>
              <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                Pihak Tertagih *
              </label>
              <select
                value={billDirection}
                onChange={(e) => {
                  setBillDirection(
                    e.target.value as 'perumahan_ke_bsb' | 'pembeli_ke_bsb',
                  );
                  setBillTargetUid('');
                }}
                className="ds-input w-full px-3 py-2 text-sm"
              >
                <option value="perumahan_ke_bsb">Unit Perumahan / BSU</option>
                <option value="pembeli_ke_bsb">Pembeli Produk / Mitra</option>
              </select>
            </div>

            <div>
              <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                Pilih Akun Terdaftar
              </label>
              <select
                value={billTargetUid}
                onChange={(e) => setBillTargetUid(e.target.value)}
                className="ds-input w-full px-3 py-2 text-sm"
              >
                <option value="">-- Ketik nama pihak secara manual --</option>
                {(billDirection === 'perumahan_ke_bsb' ? housingUsers : buyerUsers).map(
                  (u) => (
                    <option key={u.uid} value={u.uid}>
                      {u.displayName} ({u.email})
                    </option>
                  ),
                )}
              </select>
            </div>

            {!billTargetUid && (
              <div>
                <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                  Nama Pihak Tertagih *
                </label>
                <input
                  type="text"
                  value={billCustomName}
                  onChange={(e) => setBillCustomName(e.target.value)}
                  placeholder="Contoh: BSU Melati Wanadadi"
                  className="ds-input w-full px-3 py-2 text-sm"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                  No. Tagihan (Opsional)
                </label>
                <input
                  type="text"
                  value={billRefCode}
                  onChange={(e) => setBillRefCode(e.target.value)}
                  placeholder="INV-PRH-2613"
                  className="ds-input w-full px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                  Nominal Tagihan (Rp) *
                </label>
                <input
                  type="number"
                  min={1000}
                  step="500"
                  value={billAmount}
                  onChange={(e) => setBillAmount(e.target.value)}
                  placeholder="150000"
                  className="ds-input w-full px-3 py-2 text-sm font-mono tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                Keterangan Tagihan *
              </label>
              <input
                type="text"
                value={billDesc}
                onChange={(e) => setBillDesc(e.target.value)}
                placeholder="Pengadaan karung pilah berlabel atau biaya logistik..."
                className="ds-input w-full px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                  Metode Disarankan
                </label>
                <select
                  value={billMethod}
                  onChange={(e) => setBillMethod(e.target.value as PaymentMethod)}
                  className="ds-input w-full px-3 py-2 text-sm"
                >
                  <option value="transfer_bank">Transfer Bank</option>
                  <option value="qris">QRIS BSB</option>
                  <option value="cod">Bayar di Tempat / Tunai</option>
                </select>
              </div>
              <div>
                <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                  Catatan
                </label>
                <input
                  type="text"
                  value={billNotes}
                  onChange={(e) => setBillNotes(e.target.value)}
                  placeholder="Jatuh tempo / instruksi..."
                  className="ds-input w-full px-3 py-2 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={creatingBill}
              className="w-full py-2.5 cprep-btn-primary text-xs font-bold cursor-pointer"
            >
              {creatingBill ? 'Mengirim Tagihan...' : 'Kirim Tagihan Pembayaran'}
            </button>
          </form>
          )}
        </div>
      )}

      {/* SubTab 2: Bayar Insentif Perumahan & Pembayaran Keluar */}
      {subTab === 'keluar' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className={`${readOnly ? 'lg:col-span-12' : 'lg:col-span-7'} cprep-card overflow-hidden`}>
            <div className="px-6 py-4 border-b-[3px] border-[var(--border)] flex items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-bold uppercase text-[var(--text-primary)]">
                  Insentif Setoran Perumahan Siap Dibayar
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Setoran yang sudah tertimbang dan menunggu pencairan insentif ke unit perumahan.
                </p>
              </div>
              <span className="font-mono text-xs text-[var(--warn-text)] font-bold tabular-nums">
                {unpaidHousingDeposits.length} setoran
              </span>
            </div>

            <div className="divide-y-[2px] divide-[var(--border)]">
              {unpaidHousingDeposits.map((dep) => {
                const kg = dep.verifiedWeightKg ?? dep.estimatedWeightKg;
                const val = dep.actualValueRp ?? dep.estimatedValueRp;
                const unitProfile = portalUsers.find(
                  (u) => u.uid === dep.housingUnitId,
                );
                return (
                  <div key={dep.id} className="p-5 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono font-bold text-[var(--accent-text)]">
                          {dep.depositCode}
                        </span>
                        <span className="text-[var(--text-muted)] font-mono">{dep.plannedDate}</span>
                      </div>
                      <p className="text-sm font-bold text-[var(--text-primary)] mt-1">
                        {dep.housingName}
                      </p>
                      <p className="text-xs text-[var(--text-muted)] mt-0.5">
                        {HOUSING_MATERIAL_RATES[dep.materialType]?.label ?? dep.materialType} ·{' '}
                        <strong className="font-mono text-[var(--text-primary)]">{kg} kg</strong>
                      </p>
                      {unitProfile?.bankAccountInfo && (
                        <p className="text-[11px] font-ui tabular-nums text-[var(--accent-text)] mt-1">
                          Rekening unit: {unitProfile.bankAccountInfo}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono text-base font-bold text-[var(--warn-text)] tabular-nums">
                        {formatRupiah(val)}
                      </span>
                      {!readOnly && (
                        <button
                          type="button"
                          onClick={() => openPayDepositModal(dep)}
                          className="px-3.5 py-2 cprep-btn-secondary text-xs font-bold cursor-pointer whitespace-nowrap"
                        >
                          Bayar Insentif
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
              {unpaidHousingDeposits.length === 0 && (
                <div className="p-8 text-center text-sm text-[var(--text-muted)]">
                  Semua insentif setoran perumahan yang sudah tertimbang telah diproses pembayarannya.
                </div>
              )}
            </div>
          </div>

          {/* Direct Outgoing Payout */}
          {!readOnly && (
          <form
            onSubmit={handleCreateDirectOutgoing}
            noValidate
            className="lg:col-span-5 cprep-card p-6 space-y-4"
          >
            <div>
              <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
                Kirim Pembayaran Keluar Langsung
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Catat pembayaran bonus/insentif tambahan atau pengembalian dana ke unit perumahan maupun pembeli.
              </p>
            </div>

            <div>
              <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                Akun Penerima *
              </label>
              <select
                value={outTargetUid}
                onChange={(e) => {
                  const uid = e.target.value;
                  setOutTargetUid(uid);
                  const found = portalUsers.find((u) => u.uid === uid);
                  if (found?.bankAccountInfo) setOutAccount(found.bankAccountInfo);
                }}
                className="ds-input w-full px-3 py-2 text-sm"
              >
                <option value="">-- Pilih unit perumahan atau pembeli --</option>
                {portalUsers.map((u) => (
                  <option key={u.uid} value={u.uid}>
                    [{u.role.toUpperCase()}] {u.displayName}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                  Nominal (Rp) *
                </label>
                <input
                  type="number"
                  min={1000}
                  step="500"
                  value={outAmount}
                  onChange={(e) => setOutAmount(e.target.value)}
                  placeholder="250000"
                  className="ds-input w-full px-3 py-2 text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                  Metode Bayar *
                </label>
                <select
                  value={outMethod}
                  onChange={(e) => setOutMethod(e.target.value as PaymentMethod)}
                  className="ds-input w-full px-3 py-2 text-sm"
                >
                  <option value="transfer_bank">Transfer Bank</option>
                  <option value="qris">QRIS / E-Wallet</option>
                  <option value="cod">Tunai Langsung</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                Keterangan Pembayaran *
              </label>
              <input
                type="text"
                value={outDesc}
                onChange={(e) => setOutDesc(e.target.value)}
                placeholder="Bonus pemilahan terbaik bulan ini / refund..."
                className="ds-input w-full px-3 py-2 text-sm"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                  Rekening Tujuan
                </label>
                <input
                  type="text"
                  value={outAccount}
                  onChange={(e) => setOutAccount(e.target.value)}
                  placeholder="Bank / E-Wallet tujuan"
                  className="ds-input w-full px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                  No. Referensi Transfer
                </label>
                <input
                  type="text"
                  value={outRef}
                  onChange={(e) => setOutRef(e.target.value)}
                  placeholder="TRF-OUT-01"
                  className="ds-input w-full px-3 py-2 text-sm font-mono"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={creatingOut}
              className="w-full py-2.5 cprep-btn-secondary text-xs font-bold cursor-pointer"
            >
              {creatingOut ? 'Mengirim Pembayaran...' : 'Kirim Pembayaran Keluar'}
            </button>
          </form>
          )}
        </div>
      )}

      {/* SubTab 3: All Payment Records */}
      {subTab === 'semua' && (
        <div className="cprep-card overflow-hidden">
          <div className="px-6 py-4 border-b-[3px] border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-display text-lg font-bold uppercase text-[var(--text-primary)]">
              Daftar Lengkap Transaksi Pembayaran BSB
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={dirFilter}
                onChange={(e) =>
                  setDirFilter(e.target.value as 'all' | PaymentDirection)
                }
                className="ds-input px-3 py-1.5 text-xs font-semibold"
              >
                <option value="all">Semua Arah Dana</option>
                <option value="pembeli_ke_bsb">Pembeli → BSB</option>
                <option value="perumahan_ke_bsb">Perumahan → BSB</option>
                <option value="bsb_ke_perumahan">BSB → Perumahan</option>
              </select>
              <select
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as 'all' | PaymentRecordStatus)
                }
                className="ds-input px-3 py-1.5 text-xs font-semibold"
              >
                <option value="all">Semua Status</option>
                <option value="menunggu_pembayaran">Menunggu Pembayaran</option>
                <option value="menunggu_konfirmasi">Menunggu Konfirmasi</option>
                <option value="terkonfirmasi">Terkonfirmasi</option>
                <option value="ditolak">Ditolak</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="ds-table-head text-xs">
                <tr>
                  <th className="px-5 py-3 font-semibold">Kode</th>
                  <th className="px-4 py-3 font-semibold">Arah &amp; Pihak</th>
                  <th className="px-4 py-3 font-semibold">Keterangan</th>
                  <th className="px-4 py-3 font-semibold">Metode</th>
                  <th className="px-4 py-3 font-semibold text-right">Nominal</th>
                  <th className="px-5 py-3 font-semibold">Status &amp; Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y-[2px] divide-[var(--border)]">
                {filteredAllPayments.map((pay) => {
                  const badge = STATUS_BADGE[pay.status];
                  const isOut = pay.direction === 'bsb_ke_perumahan';
                  return (
                    <tr key={pay.id} className="hover:bg-[var(--surface-hover)] transition-colors">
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
                      <td className="px-4 py-3 align-top text-xs">
                        <span
                          className={`font-semibold block ${
                            isOut ? 'text-[var(--warn-text)]' : 'text-[var(--accent-text)]'
                          }`}
                        >
                          {DIRECTION_LABEL[pay.direction]}
                        </span>
                        <span className="text-[var(--text-primary)]">
                          {isOut ? pay.recipientName : pay.payerName}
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
                        {pay.referenceNumber && (
                          <p className="font-mono">Ref: {pay.referenceNumber}</p>
                        )}
                      </td>
                      <td
                        className={`px-4 py-3 align-top text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                          isOut ? 'text-[var(--warn-text)]' : 'text-[var(--ok-text)]'
                        }`}
                      >
                        {isOut ? '-' : '+'}
                        {formatRupiah(pay.amount)}
                      </td>
                      <td className="px-5 py-3 align-top text-xs space-y-1.5">
                        <span
                          className={`inline-block px-2 py-0.5 text-[11px] font-ui font-semibold uppercase tracking-wide ${badge.cls}`}
                        >
                          {badge.label}
                        </span>
                        {!readOnly && !isOut && pay.status === 'menunggu_konfirmasi' && (
                          <div className="flex flex-wrap gap-1 pt-0.5">
                            <button
                              type="button"
                              disabled={actingId === pay.id}
                              onClick={() =>
                                void handleConfirmPayTx(pay, 'terkonfirmasi')
                              }
                              className="px-2 py-1 cprep-btn-secondary text-[11px] font-bold cursor-pointer"
                            >
                              Terima
                            </button>
                            <button
                              type="button"
                              disabled={actingId === pay.id}
                              onClick={() => void handleConfirmPayTx(pay, 'ditolak')}
                              className="px-2 py-1 text-[11px] raw-btn-destructive cursor-pointer"
                            >
                              Tolak
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {filteredAllPayments.length === 0 && (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-sm text-[var(--text-muted)]">
                      Tidak ada transaksi pembayaran yang sesuai dengan filter ini.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SubTab 4: Pengaturan QRIS Uji Coba & Saluran Pembayaran */}
      {!readOnly && subTab === 'qris' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleSaveChannelConfig}
            noValidate
            className="lg:col-span-7 cprep-card p-6 space-y-5"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
                  Ubah QRIS Uji Coba &amp; Rekening Resmi BSB
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Perubahan langsung tampil di halaman checkout, pelacakan pesanan, portal Pembeli, dan portal Perumahan.
                </p>
              </div>
              {onResetPaymentConfig && (
                <button
                  type="button"
                  disabled={savingConfig}
                  onClick={() => void handleResetChannelConfig()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 cprep-btn-glass text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Default</span>
                </button>
              )}
            </div>

            <div className="p-4 bg-[var(--bg)] border-[3px] border-[var(--border)] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-display text-xs uppercase tracking-wider text-[var(--text-primary)]">
                  Identitas &amp; Kode QRIS (Uji Coba)
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const generated = buildTestQrisPayload({
                      merchantName: draftConfig.qrisMerchantName,
                      merchantCity: draftConfig.qrisMerchantCity,
                      nmid: draftConfig.qrisNmid,
                    });
                    setDraftConfig((prev) => ({
                      ...prev,
                      qrisPayload: generated,
                    }));
                  }}
                  className="px-2.5 py-1 cprep-btn-glass text-[11px] font-semibold cursor-pointer"
                >
                  Buat Payload Uji Coba
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                    Nama Merchant QRIS *
                  </label>
                  <input
                    type="text"
                    value={draftConfig.qrisMerchantName}
                    onChange={(e) =>
                      setDraftConfig((prev) => ({
                        ...prev,
                        qrisMerchantName: e.target.value,
                      }))
                    }
                    className="ds-input w-full px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                    Kota Merchant *
                  </label>
                  <input
                    type="text"
                    value={draftConfig.qrisMerchantCity}
                    onChange={(e) =>
                      setDraftConfig((prev) => ({
                        ...prev,
                        qrisMerchantCity: e.target.value,
                      }))
                    }
                    className="ds-input w-full px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                  NMID QRIS *
                </label>
                <input
                  type="text"
                  value={draftConfig.qrisNmid}
                  onChange={(e) =>
                    setDraftConfig((prev) => ({
                      ...prev,
                      qrisNmid: e.target.value,
                    }))
                  }
                  className="ds-input w-full px-3 py-2 text-sm font-mono"
                />
              </div>

              <div>
                <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                  String Payload QRIS (otomatis dibuat atau tempel payload QRIS) *
                </label>
                <textarea
                  rows={3}
                  value={draftConfig.qrisPayload}
                  onChange={(e) =>
                    setDraftConfig((prev) => ({
                      ...prev,
                      qrisPayload: e.target.value,
                    }))
                  }
                  className="ds-input w-full px-3 py-2 text-xs font-mono"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 cprep-btn-glass text-xs font-semibold cursor-pointer">
                  <Upload className="w-3.5 h-3.5 text-[var(--text-primary)]" />
                  <span>Unggah Gambar QRIS Kustom (Opsional)</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleUploadCustomQris}
                    className="sr-only"
                  />
                </label>
                {draftConfig.qrisCustomImageUrl && (
                  <button
                    type="button"
                    onClick={() =>
                      setDraftConfig((prev) => ({
                        ...prev,
                        qrisCustomImageUrl: undefined,
                      }))
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs raw-btn-destructive cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Pakai QR Otomatis dari Payload</span>
                  </button>
                )}
              </div>

              <div>
                <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                  Instruksi / Catatan QRIS untuk Pengguna
                </label>
                <input
                  type="text"
                  value={draftConfig.qrisNotes ?? ''}
                  onChange={(e) =>
                    setDraftConfig((prev) => ({
                      ...prev,
                      qrisNotes: e.target.value,
                    }))
                  }
                  placeholder="Contoh: Scan QRIS Uji Coba lalu masukkan nomor referensi..."
                  className="ds-input w-full px-3 py-2 text-sm"
                />
              </div>

              <label className="flex items-start gap-2.5 p-3 bg-[var(--surface)] border-[3px] border-[var(--border)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={draftConfig.qrisAllowCustomAmount !== false}
                  onChange={(e) =>
                    setDraftConfig((prev) => ({
                      ...prev,
                      qrisAllowCustomAmount: e.target.checked,
                    }))
                  }
                  className="mt-0.5"
                />
                <div className="text-xs">
                  <span className="font-bold text-[var(--text-primary)] block">
                    Izinkan Pembeli / Pengguna Menuliskan Nominal QRIS Sendiri
                  </span>
                  <span className="text-[var(--text-muted)]">
                    Jika aktif, pengguna dapat mengetik atau menyesuaikan nominal transaksi pada QRIS BSB sebelum memindai kode QR.
                  </span>
                </div>
              </label>
            </div>

            <div className="space-y-3">
              <p className="font-display text-xs uppercase tracking-wider text-[var(--text-primary)]">
                Saluran Transfer Bank &amp; COD Resmi
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                    Bank Utama *
                  </label>
                  <input
                    type="text"
                    value={draftConfig.bankName}
                    onChange={(e) =>
                      setDraftConfig((prev) => ({
                        ...prev,
                        bankName: e.target.value,
                      }))
                    }
                    className="ds-input w-full px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                    Nomor Rekening Utama *
                  </label>
                  <input
                    type="text"
                    value={draftConfig.accountNumber}
                    onChange={(e) =>
                      setDraftConfig((prev) => ({
                        ...prev,
                        accountNumber: e.target.value,
                      }))
                    }
                    className="ds-input w-full px-3 py-2 text-sm font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                    Atas Nama Rekening *
                  </label>
                  <input
                    type="text"
                    value={draftConfig.accountHolder}
                    onChange={(e) =>
                      setDraftConfig((prev) => ({
                        ...prev,
                        accountHolder: e.target.value,
                      }))
                    }
                    className="ds-input w-full px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                    Rekening Alternatif *
                  </label>
                  <input
                    type="text"
                    value={draftConfig.secondaryBank}
                    onChange={(e) =>
                      setDraftConfig((prev) => ({
                        ...prev,
                        secondaryBank: e.target.value,
                      }))
                    }
                    className="ds-input w-full px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                  Catatan Pembayaran COD *
                </label>
                <input
                  type="text"
                  value={draftConfig.codNote}
                  onChange={(e) =>
                    setDraftConfig((prev) => ({
                      ...prev,
                      codNote: e.target.value,
                    }))
                  }
                  className="ds-input w-full px-3 py-2 text-sm"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={savingConfig || !onUpdatePaymentConfig}
              className="w-full py-2.5 cprep-btn-primary text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              <span>
                {savingConfig
                  ? 'Menyimpan Pengaturan...'
                  : 'Simpan Pengaturan QRIS & Rekening'}
              </span>
            </button>
          </form>

          {/* Live Preview */}
          <div className="lg:col-span-5 space-y-4">
            <div className="cprep-card p-6 space-y-4">
              <div>
                <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
                  Pratinjau Tampilan QRIS untuk Pengguna
                </h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Tampilan ini akan dilihat Pembeli &amp; Unit Perumahan saat memilih metode QRIS.
                </p>
              </div>

              <QrisPreviewCard
                config={draftConfig}
                amount={previewQrisAmount}
                editableAmount={draftConfig.qrisAllowCustomAmount !== false}
                onAmountChange={setPreviewQrisAmount}
                title="QRIS Uji Coba BSB"
              />

              <div className="p-3.5 cprep-surface-strong text-xs space-y-1">
                <p className="font-bold text-[var(--text-primary)]">
                  Transfer Bank Aktif: {draftConfig.bankName}
                </p>
                <p className="font-mono font-bold text-[var(--accent-text)]">
                  {draftConfig.accountNumber} · a.n. {draftConfig.accountHolder}
                </p>
                <p className="text-[var(--text-muted)]">{draftConfig.secondaryBank}</p>
              </div>

              {paymentConfig.updatedAt && (
                <p className="text-[11px] font-ui text-[var(--text-muted)] tabular-nums">
                  Terakhir diperbarui oleh {paymentConfig.updatedBy ?? 'Admin'} (
                  {new Date(paymentConfig.updatedAt).toLocaleString('id-ID')})
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Bayar Insentif Setoran Perumahan */}
      {payDepositTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#000000]/75 flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSubmitPayDeposit}
            className="w-full max-w-md cprep-card-elevated p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-xl font-bold uppercase text-[var(--text-primary)]">
                  Bayar Insentif Setoran Perumahan
                </h3>
                <p className="text-xs font-ui text-[var(--text-muted)] mt-0.5">
                  <span className="font-mono">{payDepositTarget.depositCode}</span> · {payDepositTarget.housingName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPayDepositTarget(null)}
                className="p-1.5 cprep-btn-glass cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 cprep-surface-strong flex items-center justify-between text-xs">
              <span className="text-[var(--text-muted)]">Nominal Insentif Aktual</span>
              <span className="font-mono text-base font-bold text-[var(--ok-text)] tabular-nums">
                {formatRupiah(
                  payDepositTarget.actualValueRp ?? payDepositTarget.estimatedValueRp,
                )}
              </span>
            </div>

            <div>
              <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                Metode Pembayaran
              </label>
              <select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                className="ds-input w-full px-3 py-2 text-sm"
              >
                <option value="transfer_bank">Transfer Bank</option>
                <option value="qris">QRIS / E-Wallet</option>
                <option value="cod">Tunai Langsung</option>
              </select>
            </div>

            <div>
              <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                Rekening / E-Wallet Penerima Unit
              </label>
              <input
                type="text"
                value={payAccountInfo}
                onChange={(e) => setPayAccountInfo(e.target.value)}
                className="ds-input w-full px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                Nomor Referensi / Bukti Transfer
              </label>
              <input
                type="text"
                value={payRefNumber}
                onChange={(e) => setPayRefNumber(e.target.value)}
                placeholder="Contoh: INS-BSB-2612"
                className="ds-input w-full px-3 py-2 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                Catatan untuk Pengurus Unit
              </label>
              <input
                type="text"
                value={payNotes}
                onChange={(e) => setPayNotes(e.target.value)}
                className="ds-input w-full px-3 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPayDepositTarget(null)}
                className="px-4 py-2 text-xs font-semibold cprep-btn-glass cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={actingId === payDepositTarget.id}
                className="cprep-btn-secondary px-4 py-2 text-xs font-bold cursor-pointer"
              >
                {actingId === payDepositTarget.id
                  ? 'Memproses...'
                  : 'Kirim Pembayaran Insentif'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
