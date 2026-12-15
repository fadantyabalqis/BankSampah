'use client';

import {
  ArrowLeft,
  ArrowRight,
  Bell,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  FileSpreadsheet,
  Home,
  LayoutDashboard,
  LogOut,
  MapPin,
  PlusCircle,
  Scale,
  Trash2,
  Truck,
  User,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from '../../lib/router';
import {
  BSB_COORDS,
  HOUSING_MATERIAL_RATES,
  HOUSING_SORTING_GUIDE,
} from '../../data/bsbInitialData';
import { clampToBanjarnegara } from '../../lib/banjarnegaraGeoJson';
import {
  useFeatureNotifications,
  type FeatureActivitiesMap,
} from '../../lib/featureNotifications';
import type { UpdateProfilePayload } from '../../lib/localMockStore';
import {
  formatRupiah,
  generateCode,
  getDateISO,
  haversineDistanceKm,
  housingDepositSchema,
} from '../../lib/validators';
import type {
  HousingDeposit,
  HousingDepositStatus,
  HousingMaterialType,
  HousingPickupMethod,
  PaymentChannelSettings,
  PaymentDirection,
  PaymentMethod,
  PaymentTransaction,
  UserProfile,
} from '../../types/bsb';
import { DeliveryMapView } from '../phase2/DeliveryMapView';
import { FeatureNotificationStrip } from '../shared/FeatureNotificationStrip';
import { HousingPaymentsPanel } from '../shared/HousingPaymentsPanel';
import { ProfileAccountPanel } from '../shared/ProfileAccountPanel';
import { ThemeToggle } from '../shared/ThemeToggle';
import { PerumahanReportPanel } from './PerumahanReportPanel';

type PerumahanTab =
  | 'ringkasan'
  | 'ajukan'
  | 'riwayat'
  | 'pembayaran'
  | 'laporan'
  | 'panduan'
  | 'profil';

interface PerumahanWorkspaceProps {
  profile: UserProfile;
  isDemoMode: boolean;
  deposits: HousingDeposit[];
  payments: PaymentTransaction[];
  paymentConfig?: PaymentChannelSettings;
  onSubmitDeposit: (
    deposit: Omit<
      HousingDeposit,
      | 'id'
      | 'verifiedWeightKg'
      | 'actualUnitPriceRp'
      | 'actualValueRp'
      | 'incentivePaymentStatus'
      | 'adminNotes'
      | 'createdAt'
      | 'updatedAt'
    >,
  ) => Promise<HousingDeposit>;
  onDeleteDeposit: (depositId: string) => Promise<void>;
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
  onPayBill: (
    paymentId: string,
    payload: {
      method: PaymentMethod;
      accountInfo?: string;
      referenceNumber?: string;
      notes?: string;
    },
  ) => Promise<void>;
  onConfirmPayment: (
    paymentId: string,
    decision: 'terkonfirmasi' | 'ditolak',
    notes?: string,
  ) => Promise<void>;
  onUpdateProfile: (payload: UpdateProfilePayload) => Promise<UserProfile>;
  onChangePassword: (currentPassword: string, newPassword: string) => Promise<void>;
  onResetDemoData?: () => void;
  onBackPublic: () => void;
  onSignOut: () => Promise<void>;
}

const STATUS_LABEL: Record<HousingDepositStatus, string> = {
  diajukan: 'Diajukan',
  dijemput_diterima: 'Dijemput / Diterima',
  tertimbang_tercatat: 'Tertimbang & Tercatat',
};

const NAV_ITEMS: { key: PerumahanTab; label: string; icon: React.ReactNode }[] = [
  {
    key: 'ringkasan',
    label: 'Ringkasan Setoran',
    icon: <LayoutDashboard className="w-4 h-4" />,
  },
  {
    key: 'ajukan',
    label: 'Ajukan Setor / Jemput',
    icon: <PlusCircle className="w-4 h-4" />,
  },
  {
    key: 'riwayat',
    label: 'Riwayat & Status',
    icon: <ClipboardList className="w-4 h-4" />,
  },
  {
    key: 'pembayaran',
    label: 'Pembayaran',
    icon: <CreditCard className="w-4 h-4" />,
  },
  {
    key: 'laporan',
    label: 'Laporan & Cetak',
    icon: <FileSpreadsheet className="w-4 h-4" />,
  },
  {
    key: 'panduan',
    label: 'Panduan Pilah Plastik',
    icon: <BookOpen className="w-4 h-4" />,
  },
];

export const PerumahanWorkspace: React.FC<PerumahanWorkspaceProps> = ({
  profile,
  isDemoMode,
  deposits,
  payments,
  paymentConfig,
  onSubmitDeposit,
  onDeleteDeposit,
  onCreatePayment,
  onPayBill,
  onConfirmPayment,
  onUpdateProfile,
  onChangePassword,
  onResetDemoData,
  onBackPublic,
  onSignOut,
}) => {
  const [activeTab, setActiveTab] = useState<PerumahanTab>('ringkasan');

  const [housingName, setHousingName] = useState(profile.displayName || '');
  const [picName, setPicName] = useState(profile.picName || profile.displayName || '');
  const [phone, setPhone] = useState(profile.phone || '');
  const [materialType, setMaterialType] = useState<HousingMaterialType>('PP');
  const [estimatedWeightKg, setEstimatedWeightKg] = useState('45');
  const [pickupMethod, setPickupMethod] = useState<HousingPickupMethod>('jemput_bsb');
  const [plannedDate, setPlannedDate] = useState(() => getDateISO(1));
  const [address, setAddress] = useState(profile.address || '');
  const [latStr, setLatStr] = useState(
    String(profile.coordinates?.lat ?? BSB_COORDS.lat),
  );
  const [lngStr, setLngStr] = useState(
    String(profile.coordinates?.lng ?? BSB_COORDS.lng),
  );
  const [notes, setNotes] = useState('');
  const lastProfileUidRef = useRef(profile.uid);
  const lastProfileCoordsRef = useRef(
    `${profile.coordinates?.lat ?? BSB_COORDS.lat},${profile.coordinates?.lng ?? BSB_COORDS.lng}`,
  );

  useEffect(() => {
    const uidChanged = lastProfileUidRef.current !== profile.uid;
    lastProfileUidRef.current = profile.uid;
    const nextCoordsSig = profile.coordinates
      ? `${profile.coordinates.lat},${profile.coordinates.lng}`
      : '';
    const coordsChanged =
      Boolean(nextCoordsSig) && lastProfileCoordsRef.current !== nextCoordsSig;
    if (nextCoordsSig) {
      lastProfileCoordsRef.current = nextCoordsSig;
    }

    if (uidChanged) {
      setHousingName(profile.displayName || '');
      setPicName(profile.picName || profile.displayName || '');
      setPhone(profile.phone || '');
      setAddress(profile.address || '');
      setLatStr(String(profile.coordinates?.lat ?? BSB_COORDS.lat));
      setLngStr(String(profile.coordinates?.lng ?? BSB_COORDS.lng));
      return;
    }
    setHousingName((prev) => prev || profile.displayName || '');
    setPicName((prev) => prev || profile.picName || profile.displayName || '');
    setPhone((prev) => prev || profile.phone || '');
    setAddress((prev) => prev || profile.address || '');
    if (coordsChanged && profile.coordinates) {
      setLatStr(String(profile.coordinates.lat));
      setLngStr(String(profile.coordinates.lng));
    }
  }, [profile]);

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [createdDeposit, setCreatedDeposit] = useState<HousingDeposit | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [historyFeedback, setHistoryFeedback] = useState('');

  const summary = useMemo(() => {
    const byFraction: Record<HousingMaterialType, number> = {
      PP: 0,
      HDPE: 0,
      PE: 0,
      PET_NonFaspol: 0,
      PVC_NonFaspol: 0,
      Campuran_Terpilah: 0,
    };
    let totalWeight = 0;
    let verifiedValueRp = 0;
    let pendingValueRp = 0;
    let verifiedCount = 0;
    let activeCount = 0;

    for (const d of deposits) {
      const effectiveKg =
        d.isActualWeight && d.verifiedWeightKg
          ? d.verifiedWeightKg
          : d.estimatedWeightKg;
      const effectiveValueRp =
        d.isActualWeight && d.actualValueRp !== undefined
          ? d.actualValueRp
          : d.estimatedValueRp;
      byFraction[d.materialType] = (byFraction[d.materialType] || 0) + effectiveKg;
      totalWeight += effectiveKg;
      if (d.status === 'tertimbang_tercatat') {
        verifiedValueRp += effectiveValueRp;
        verifiedCount += 1;
      } else {
        pendingValueRp += effectiveValueRp;
        activeCount += 1;
      }
    }

    return {
      byFraction,
      totalWeight,
      verifiedValueRp,
      pendingValueRp,
      verifiedCount,
      activeCount,
    };
  }, [deposits]);

  const selectedMaterialInfo = HOUSING_MATERIAL_RATES[materialType];
  const previewRate = selectedMaterialInfo?.ratePerKg ?? 2800;
  const previewIsFaspol = selectedMaterialInfo?.faspolCompatible ?? true;
  const parsedWeightNum = Number(estimatedWeightKg);
  const previewValueRp =
    Number.isFinite(parsedWeightNum) && parsedWeightNum > 0
      ? Math.round(parsedWeightNum * previewRate)
      : 0;
  const parsedLatNum = Number(latStr);
  const parsedLngNum = Number(lngStr);
  const [roadDistanceKm, setRoadDistanceKm] = useState<number | null>(null);
  const previewDistanceKm =
    roadDistanceKm !== null
      ? roadDistanceKm
      : latStr.trim() &&
          lngStr.trim() &&
          Number.isFinite(parsedLatNum) &&
          Number.isFinite(parsedLngNum) &&
          parsedLatNum >= -11 &&
          parsedLatNum <= 6 &&
          parsedLngNum >= 95 &&
          parsedLngNum <= 141
        ? haversineDistanceKm(BSB_COORDS.lat, BSB_COORDS.lng, parsedLatNum, parsedLngNum)
        : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});
    setSubmitError('');

    const parsed = housingDepositSchema.safeParse({
      housingName,
      picName,
      phone,
      materialType,
      estimatedWeightKg,
      pickupMethod,
      plannedDate,
      address,
      lat: latStr.trim() ? latStr : undefined,
      lng: lngStr.trim() ? lngStr : undefined,
      notes: notes || undefined,
    });

    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!errs[key]) errs[key] = issue.message;
      }
      setFieldErrors(errs);
      return;
    }

    setSubmitting(true);
    try {
      const matInfo = HOUSING_MATERIAL_RATES[parsed.data.materialType];
      const unitRate = matInfo.ratePerKg;
      const estimatedValueRp = Math.round(parsed.data.estimatedWeightKg * unitRate);
      const depositCode = generateCode('BSB-PRH');
      const coords =
        parsed.data.lat !== undefined && parsed.data.lng !== undefined
          ? { lat: parsed.data.lat, lng: parsed.data.lng }
          : undefined;

      const created = await onSubmitDeposit({
        depositCode,
        housingUnitId: profile.uid,
        housingName: parsed.data.housingName,
        picName: parsed.data.picName,
        phone: parsed.data.phone,
        materialType: parsed.data.materialType,
        isFaspol: matInfo.faspolCompatible,
        estimatedWeightKg: parsed.data.estimatedWeightKg,
        isActualWeight: false,
        estimatedUnitPriceRp: unitRate,
        estimatedValueRp,
        pickupMethod: parsed.data.pickupMethod,
        plannedDate: parsed.data.plannedDate,
        address: parsed.data.address,
        coordinates: coords,
        notes: parsed.data.notes,
        status: 'diajukan',
      });
      setCreatedDeposit(created);
      setEstimatedWeightKg('45');
      setNotes('');
    } catch {
      setSubmitError(
        'Pengajuan setoran gagal disimpan. Periksa koneksi internet Anda lalu coba kembali.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelDeposit = async (dep: HousingDeposit) => {
    if (dep.status !== 'diajukan') return;
    setHistoryFeedback('');
    setDeletingId(dep.id);
    try {
      await onDeleteDeposit(dep.id);
      setHistoryFeedback(`Pengajuan ${dep.depositCode} berhasil dibatalkan.`);
    } catch {
      setHistoryFeedback(
        `Pengajuan ${dep.depositCode} tidak dapat dibatalkan karena sudah diproses atau terjadi gangguan koneksi.`,
      );
    } finally {
      setDeletingId(null);
    }
  };

  const activitiesByFeature = useMemo<FeatureActivitiesMap<PerumahanTab>>(
    () => ({
      riwayat: deposits.map((d) => ({
        token: `prh:${d.id}:${d.status}:${d.incentivePaymentStatus ?? ''}:${d.verifiedWeightKg ?? ''}:${d.adminNotes ?? ''}:${String(d.updatedAt ?? d.createdAt ?? '')}`,
        label: `${d.depositCode} (${STATUS_LABEL[d.status]})`,
        initialUnread: d.status === 'dijemput_diterima',
      })),
      ringkasan: deposits
        .filter((d) => d.status === 'tertimbang_tercatat')
        .map((d) => ({
          token: `ring:${d.id}:${d.status}:${d.incentivePaymentStatus ?? ''}:${String(d.updatedAt ?? d.createdAt ?? '')}`,
          label: `Verifikasi ${d.depositCode}`,
          initialUnread: false,
        })),
      pembayaran: payments.map((p) => ({
        token: `pay:${p.id}:${p.status}:${p.paidAt ?? ''}:${p.confirmedAt ?? ''}:${String(p.updatedAt ?? p.createdAt ?? '')}`,
        label: `${p.paymentCode} (${p.status})`,
        initialUnread:
          (p.direction === 'bsb_ke_perumahan' && p.status === 'menunggu_konfirmasi') ||
          (p.direction === 'perumahan_ke_bsb' && p.status === 'menunggu_pembayaran') ||
          p.status === 'ditolak',
      })),
    }),
    [deposits, payments],
  );

  const {
    unreadByFeature,
    totalUnreadCount,
    markFeatureInspected,
    markAllInspected,
  } = useFeatureNotifications(
    `perumahan_${profile.uid}`,
    activeTab,
    activitiesByFeature,
    Boolean(profile.uid),
  );

  const selectTab = (tab: PerumahanTab) => {
    markFeatureInspected(tab);
    setActiveTab(tab);
  };

  const activeNav =
    activeTab === 'profil'
      ? { key: 'profil' as PerumahanTab, label: 'Profil Saya' }
      : NAV_ITEMS.find((n) => n.key === activeTab);

  const notificationGroups = NAV_ITEMS.map((item) => ({
    key: item.key,
    label: item.label,
    items: unreadByFeature[item.key] ?? [],
  }));
  const firstUnreadFeature = notificationGroups.find((g) => g.items.length > 0)?.key;

  return (
    <div className="min-h-[100dvh] bg-[var(--bg)] text-[var(--text-primary)] flex flex-col">
      {/* Unified Top Navbar */}
      <header className="sticky top-0 z-30 bg-[var(--surface)] border-b border-[var(--border)] print-hidden">
        <div className="px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 sm:gap-4 min-w-0">
            <button
              type="button"
              onClick={onBackPublic}
              className="nav-box-item cursor-pointer px-2 sm:px-3"
              aria-label="Kembali ke Halaman Publik"
            >
              <ArrowLeft className="w-3.5 h-3.5 sm:mr-1.5" />
              <span className="hidden sm:inline">Halaman Publik</span>
            </button>
            <span className="text-[var(--border)] font-bold hidden sm:inline">|</span>
            <span className="font-display font-normal uppercase text-[var(--text-primary)] text-xs sm:text-base truncate">
              Portal Perumahan BSB
            </span>
            <span className="hidden md:inline font-ui text-xs font-semibold uppercase tracking-wide text-[var(--accent-text)] shrink-0">
              · Perumahan
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {totalUnreadCount > 0 && firstUnreadFeature && (
              <button
                type="button"
                onClick={() => selectTab(firstUnreadFeature)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 cprep-btn-secondary text-xs cursor-pointer whitespace-nowrap shrink-0"
              >
                <Bell className="w-3.5 h-3.5" />
                <span className="tabular-nums">
                  {totalUnreadCount} Baru
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => selectTab('ajukan')}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 cprep-btn-secondary text-xs cursor-pointer whitespace-nowrap shrink-0"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Ajukan Setor</span>
            </button>

            <button
              type="button"
              onClick={() => selectTab('profil')}
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'profil'
                  ? 'cprep-btn-primary'
                  : 'cprep-btn-glass'
              }`}
              aria-label="Profil Saya"
            >
              <User className="w-3.5 h-3.5" />
              <span className="hidden sm:inline truncate max-w-[110px] sm:max-w-[170px]">
                {profile.displayName}
                {isDemoMode ? ' (Uji Coba)' : ''}
              </span>
            </button>

            <ThemeToggle compact />

            <button
              type="button"
              onClick={() => void onSignOut()}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-xs cprep-btn-glass cursor-pointer whitespace-nowrap shrink-0"
              aria-label="Keluar"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>
      </header>

      <div className="flex-1 flex flex-col lg:flex-row min-w-0">
        {/* Sidebar: Feature Navigation Only */}
        <aside className="w-full lg:w-[270px] min-w-0 bg-[var(--surface)] border-b lg:border-b-0 lg:border-r border-[var(--border)] shrink-0 flex flex-col print-hidden">
          <nav className="p-2.5 sm:p-3 flex lg:flex-col gap-1.5 overflow-x-auto">
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.key;
              const unreadCount = unreadByFeature[item.key]?.length ?? 0;
              const hasUnread = unreadCount > 0;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => selectTab(item.key)}
                  className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-md text-xs font-semibold uppercase tracking-wider transition-colors whitespace-nowrap shrink-0 cursor-pointer border ${
                    isActive
                      ? 'bg-[var(--accent)] text-[var(--on-accent)] border-[var(--accent)] font-bold'
                      : hasUnread
                        ? 'bg-[var(--surface-strong)] border-[var(--border)] text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent-text)]'
                        : 'border-transparent text-[var(--text-primary)] hover:border-[var(--border)] hover:bg-[var(--surface-strong)]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    {item.icon}
                    <span>{item.label}</span>
                  </span>
                  {hasUnread && (
                    <span
                      title={`${unreadCount} aktivitas baru belum diperiksa`}
                      className={`px-1.5 py-0.5 rounded text-[11px] font-mono font-bold tabular-nums shrink-0 border ${
                        isActive
                          ? 'bg-white text-[var(--accent)] border-white'
                          : 'bg-[var(--accent-warm)] text-white border-[var(--accent-warm)]'
                      }`}
                    >
                      {unreadCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Workspace */}
        <main className="flex-1 p-4 sm:p-6 space-y-6 max-w-[1320px] w-full min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3 print-hidden">
            <div className="flex items-center gap-2 text-xs font-ui font-medium uppercase tracking-wide text-[var(--text-muted)] min-w-0">
              <span className="hidden sm:inline">Bank Sampah Unit Perumahan</span>
              <span className="hidden sm:inline">/</span>
              <h1 className="font-display font-normal uppercase text-[var(--text-primary)] text-xl sm:text-2xl truncate">
                {activeNav?.label}
              </h1>
            </div>
          </div>

          <div className="print-hidden">
            <FeatureNotificationStrip
              groups={notificationGroups}
              totalUnreadCount={totalUnreadCount}
              onSelectFeature={selectTab}
              onMarkAllInspected={markAllInspected}
            />
          </div>

          {activeTab === 'ringkasan' && (
            <div className="space-y-6">
              {/* Action banner */}
              <div className="p-5 sm:p-6 cprep-card-elevated bg-[var(--surface-inverted)] text-[var(--on-inverted)] flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="w-9 h-9 bg-[var(--bg)] text-[var(--text-primary)] border-[3px] border-[var(--bg)] flex items-center justify-center shrink-0">
                    <Home className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="font-display text-lg sm:text-xl uppercase leading-tight">
                      Setoran Sampah Terpilah Warga Cluster / RT-RW ke BSB Kasilib
                    </h2>
                    <p className="text-xs text-[var(--on-inverted)] mt-1">
                      Catat pemilahan fraksi FASPOL (PP, HDPE, PE) maupun Non-FASPOL
                      (PET, PVC) agar jadwal jemput dan verifikasi timbangan BSB
                      tersinkronisasi langsung.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => selectTab('ajukan')}
                  className="px-4 py-2 cprep-btn-secondary text-xs cursor-pointer whitespace-nowrap shrink-0"
                >
                  Catat &amp; Ajukan Setoran Baru
                </button>
              </div>

              {/* KPI Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="cprep-card p-5">
                  <p className="text-xs text-[var(--text-muted)]">Total Sampah Terpilah</p>
                  <p className="text-2xl font-bold text-[var(--text-primary)] tabular-nums mt-1">
                    {summary.totalWeight.toLocaleString('id-ID')} kg
                  </p>
                  <p className="text-xs text-[var(--text-muted)] mt-2">
                    Dari {deposits.length} pengiriman terdaftar
                  </p>
                </div>

                <div className="cprep-card p-5">
                  <p className="text-xs text-[var(--text-muted)]">Saldo Aktual Terverifikasi</p>
                  <p className="text-2xl font-bold text-[var(--accent-text)] tabular-nums mt-1">
                    {formatRupiah(summary.verifiedValueRp)}
                  </p>
                  <p className="text-xs text-[var(--text-muted)] mt-2">
                    {summary.verifiedCount} setoran sudah tertimbang
                  </p>
                </div>

                <div className="cprep-card p-5">
                  <p className="text-xs text-[var(--text-muted)]">Estimasi Dalam Proses</p>
                  <p className="font-mono text-2xl font-bold text-[var(--warn-text)] tabular-nums mt-1">
                    {formatRupiah(summary.pendingValueRp)}
                  </p>
                  <p className="text-xs text-[var(--text-muted)] mt-2">
                    {summary.activeCount} jadwal menunggu / dijemput
                  </p>
                </div>

                <div className="cprep-card p-5">
                  <p className="text-xs text-[var(--text-muted)]">Fraksi Masuk FASPOL</p>
                  <p className="font-mono text-2xl font-bold text-[var(--ok-text)] tabular-nums mt-1">
                    {(
                      summary.byFraction.PP +
                      summary.byFraction.HDPE +
                      summary.byFraction.PE +
                      summary.byFraction.Campuran_Terpilah
                    ).toLocaleString('id-ID')}{' '}
                    kg
                  </p>
                  <p className="text-xs text-[var(--text-muted)] mt-2">
                    Non-FASPOL (PET/PVC):{' '}
                    <span className="tabular-nums font-semibold text-[var(--text-primary)]">
                      {summary.byFraction.PET_NonFaspol +
                        summary.byFraction.PVC_NonFaspol}{' '}
                      kg
                    </span>
                  </p>
                </div>
              </div>

              {/* Breakdown by Polymer Fraction */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div className="lg:col-span-5 cprep-card overflow-hidden">
                  <div className="px-6 py-4 border-b-[3px] border-[var(--border)]">
                    <h2 className="font-display text-lg uppercase text-[var(--text-primary)]">
                      Komposisi Berat per Jenis Plastik
                    </h2>
                  </div>
                  <div className="divide-y-[2px] divide-[var(--border)]">
                    {(
                      Object.keys(HOUSING_MATERIAL_RATES) as HousingMaterialType[]
                    ).map((key) => {
                      const info = HOUSING_MATERIAL_RATES[key];
                      const kg = summary.byFraction[key] || 0;
                      const pct =
                        summary.totalWeight > 0
                          ? Math.round((kg / summary.totalWeight) * 100)
                          : 0;
                      return (
                        <div key={key} className="px-6 py-3.5 space-y-1.5">
                          <div className="flex items-center justify-between gap-3 text-xs">
                            <span className="font-semibold text-[var(--text-primary)] truncate">
                              {info.label}
                            </span>
                            <span className="font-mono font-bold text-[var(--text-primary)] tabular-nums shrink-0">
                              {kg} kg ({pct}%)
                            </span>
                          </div>
                          <div className="h-3.5 w-full bg-[var(--bg)] overflow-hidden border-[3px] border-[var(--border)]">
                            <div
                              className={`h-full ${
                                info.faspolCompatible
                                  ? 'bg-[var(--surface-inverted)]'
                                  : 'bg-[var(--warn-text)]'
                              }`}
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="lg:col-span-7 cprep-card overflow-hidden">
                  <div className="px-6 py-4 border-b-[3px] border-[var(--border)] flex items-center justify-between">
                    <h2 className="font-display text-lg uppercase text-[var(--text-primary)]">
                      Status Penyetoran Terbaru
                    </h2>
                    <button
                      type="button"
                      onClick={() => selectTab('riwayat')}
                      className="text-xs font-bold raw-link cursor-pointer"
                    >
                      Lihat Semua →
                    </button>
                  </div>
                  <div className="divide-y-[2px] divide-[var(--border)]">
                    {deposits.slice(0, 5).map((dep) => {
                      const displayKg =
                        dep.isActualWeight && dep.verifiedWeightKg
                          ? dep.verifiedWeightKg
                          : dep.estimatedWeightKg;
                      const displayVal =
                        dep.isActualWeight && dep.actualValueRp !== undefined
                          ? dep.actualValueRp
                          : dep.estimatedValueRp;
                      return (
                        <div
                          key={dep.id}
                          className="px-6 py-4 flex flex-wrap items-center justify-between gap-4 hover:bg-[var(--surface-hover)] transition-colors"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 text-xs">
                              <span className="font-bold text-[var(--accent-text)]">
                                {dep.depositCode}
                              </span>
                              <span className="text-[var(--border)]">·</span>
                              <span className="text-[var(--text-muted)] tabular-nums">
                                {dep.plannedDate}
                              </span>
                            </div>
                            <p className="text-sm font-semibold text-[var(--text-primary)] mt-1">
                              {HOUSING_MATERIAL_RATES[dep.materialType]?.label ??
                                dep.materialType}
                            </p>
                            <p className="text-xs text-[var(--text-muted)] mt-0.5">
                              {dep.isFaspol ? 'Fraksi FASPOL' : 'Non-FASPOL'} ·{' '}
                              {dep.pickupMethod === 'jemput_bsb'
                                ? 'Dijemput Armada BSB'
                                : 'Diantar Langsung ke Kasilib'}
                            </p>
                          </div>

                          <div className="text-right shrink-0">
                            <p className="text-sm font-bold text-[var(--text-primary)] tabular-nums">
                              {displayKg} kg{' '}
                              <span className="text-[11px] font-normal text-[var(--text-muted)]">
                                ({dep.isActualWeight ? 'Aktual' : 'Estimasi'})
                              </span>
                            </p>
                            <p className="text-xs text-[var(--text-muted)] tabular-nums">
                              {formatRupiah(displayVal)}
                            </p>
                            <p
                              className={`text-xs font-semibold mt-0.5 ${
                                dep.status === 'tertimbang_tercatat'
                                  ? 'text-[var(--ok-text)]'
                                  : dep.status === 'dijemput_diterima'
                                    ? 'text-[var(--accent-text)]'
                                    : 'text-[var(--warn-text)]'
                              }`}
                            >
                              {STATUS_LABEL[dep.status]}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                    {deposits.length === 0 && (
                      <div className="px-6 py-10 text-center text-xs text-[var(--text-muted)]">
                        Belum ada pengajuan setoran sampah dari unit perumahan Anda.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'ajukan' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-7 cprep-card p-6">
                {createdDeposit ? (
                  <div className="space-y-5">
                    <div className="flex items-start gap-3">
                      <CheckCircle2 className="w-6 h-6 text-[var(--ok-text)] shrink-0 mt-0.5" />
                      <div>
                        <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
                          Pengajuan Setoran Perumahan Tercatat
                        </h2>
                        <p className="text-xs text-[var(--text-muted)] mt-1">
                          Data langsung masuk ke antrean operasional Admin BSB Kasilib
                          dengan status awal <strong className="text-[var(--text-primary)]">Diajukan</strong> (berat{' '}
                          <strong className="text-[var(--text-primary)]">Estimasi</strong>).
                        </p>
                      </div>
                    </div>

                    <div className="p-4 cprep-surface-strong flex items-center justify-between gap-4">
                      <div>
                        <span className="block text-xs text-[var(--text-muted)]">
                          Kode Setoran Perumahan
                        </span>
                        <span className="text-xl font-bold text-[var(--accent-text)]">
                          {createdDeposit.depositCode}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="block text-xs text-[var(--text-muted)]">
                          Estimasi Insentif (Estimasi)
                        </span>
                        <span className="font-mono text-base font-bold text-[var(--ok-text)] tabular-nums">
                          {formatRupiah(createdDeposit.estimatedValueRp)}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={() => setCreatedDeposit(null)}
                        className="px-4 py-2 cprep-btn-primary text-xs cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Buat Pengajuan Setoran Lain
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setCreatedDeposit(null);
                          selectTab('riwayat');
                        }}
                        className="px-4 py-2 cprep-btn-secondary text-xs cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Pantau Status Penimbangan
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} noValidate className="space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
                          Formulir Pencatatan Pemilahan &amp; Pengajuan Setor / Jemput
                        </h2>
                        <p className="text-xs text-[var(--text-muted)] mt-1">
                          Identitas unit terisi otomatis dari akun Anda. Berat awal
                          dicatat sebagai estimasi hingga ditimbang petugas BSB.
                        </p>
                      </div>
                      <span className="text-[11px] text-[var(--text-muted)]">
                        ID Unit: {profile.uid.slice(0, 18)}
                      </span>
                    </div>

                    {submitError && (
                      <div
                        role="alert"
                        className="p-3 ds-status-err text-xs font-semibold"
                      >
                        {submitError}
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="prh-housing-name"
                          className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1"
                        >
                          Nama Perumahan / BSU / RT-RW *
                        </label>
                        <input
                          id="prh-housing-name"
                          type="text"
                          value={housingName}
                          onChange={(e) => setHousingName(e.target.value)}
                          placeholder="Contoh: BSU Griya Asri Kasilib"
                          className="w-full ds-input px-3.5 py-2 text-sm"
                        />
                        {fieldErrors.housingName && (
                          <p className="text-xs text-[var(--err-text)] mt-1">
                            {fieldErrors.housingName}
                          </p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="prh-pic-name"
                          className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1"
                        >
                          Nama Pengurus / PIC *
                        </label>
                        <input
                          id="prh-pic-name"
                          type="text"
                          value={picName}
                          onChange={(e) => setPicName(e.target.value)}
                          placeholder="Contoh: Ibu Ratna Dewi"
                          className="w-full ds-input px-3.5 py-2 text-sm"
                        />
                        {fieldErrors.picName && (
                          <p className="text-xs text-[var(--err-text)] mt-1">
                            {fieldErrors.picName}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="prh-phone"
                          className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1"
                        >
                          Nomor WhatsApp Pengurus *
                        </label>
                        <input
                          id="prh-phone"
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="081234567890"
                          className="w-full ds-input px-3.5 py-2 text-xs"
                        />
                        {fieldErrors.phone && (
                          <p className="text-xs text-[var(--err-text)] mt-1">
                            {fieldErrors.phone}
                          </p>
                        )}
                      </div>

                      <div>
                        <label
                          htmlFor="prh-date"
                          className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1"
                        >
                          Tanggal Rencana Setor / Jemput *
                        </label>
                        <input
                          id="prh-date"
                          type="date"
                          min={getDateISO(0)}
                          value={plannedDate}
                          onChange={(e) => setPlannedDate(e.target.value)}
                          className="w-full ds-input px-3.5 py-2 text-xs"
                        />
                        {fieldErrors.plannedDate && (
                          <p className="text-xs text-[var(--err-text)] mt-1">
                            {fieldErrors.plannedDate}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label
                          htmlFor="prh-material"
                          className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1"
                        >
                          Jenis Plastik Terpilah *
                        </label>
                        <select
                          id="prh-material"
                          value={materialType}
                          onChange={(e) =>
                            setMaterialType(e.target.value as HousingMaterialType)
                          }
                          className="w-full ds-input px-3.5 py-2 text-sm"
                        >
                          {(
                            Object.keys(
                              HOUSING_MATERIAL_RATES,
                            ) as HousingMaterialType[]
                          ).map((key) => (
                            <option key={key} value={key}>
                              {HOUSING_MATERIAL_RATES[key].label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="prh-weight"
                          className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1"
                        >
                          Estimasi Berat (kg) *
                        </label>
                        <input
                          id="prh-weight"
                          type="number"
                          min={1}
                          step="0.5"
                          value={estimatedWeightKg}
                          onChange={(e) => setEstimatedWeightKg(e.target.value)}
                          className="w-full ds-input px-3.5 py-2 text-xs tabular-nums"
                        />
                        {fieldErrors.estimatedWeightKg && (
                          <p className="text-xs text-[var(--err-text)] mt-1">
                            {fieldErrors.estimatedWeightKg}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Automatic FASPOL vs Non-FASPOL Classification Info */}
                    <div
                      className={`p-3.5 text-xs space-y-1 ${
                        previewIsFaspol
                          ? 'ds-status-info'
                          : materialType === 'PVC_NonFaspol'
                            ? 'ds-status-err'
                            : 'ds-status-warn'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span>
                          Klasifikasi Otomatis:{' '}
                          <strong>
                            {previewIsFaspol
                              ? 'Fraksi FASPOL (Siap Pirolisis Petasol)'
                              : 'Non-FASPOL (Pemilahan Khusus / Tidak Masuk Reaktor)'}
                          </strong>
                        </span>
                        <span className="font-mono font-bold tabular-nums">
                          Tarif Master: {formatRupiah(previewRate)}/kg
                        </span>
                      </div>
                      {materialType === 'PVC_NonFaspol' && (
                        <p className="text-xs font-semibold">
                          Wajib dikemas terpisah — DILARANG dicampur ke karung FASPOL karena klorin PVC merusak reaktor pirolisis.
                        </p>
                      )}
                    </div>

                    <div>
                      <span className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1.5">
                        Metode Penyerahan ke BSB *
                      </span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <button
                          type="button"
                          onClick={() => setPickupMethod('jemput_bsb')}
                          className={`p-3 border-[3px] text-left text-xs transition-colors cursor-pointer ${
                            pickupMethod === 'jemput_bsb'
                              ? 'border-[var(--border)] bg-[var(--surface-inverted)] text-[var(--on-inverted)] font-bold'
                              : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] hover:bg-[var(--surface-strong)]'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 uppercase tracking-wide">
                            <Truck className="w-3.5 h-3.5" />
                            <span>Dijemput Armada BSB</span>
                          </div>
                          <p className={`text-[11px] font-normal mt-1 ${pickupMethod === 'jemput_bsb' ? 'text-[var(--on-inverted)]' : 'text-[var(--text-muted)]'}`}>
                            Jadwal penjemputan ke posko perumahan
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPickupMethod('antar_bsb')}
                          className={`p-3 border-[3px] text-left text-xs transition-colors cursor-pointer ${
                            pickupMethod === 'antar_bsb'
                              ? 'border-[var(--border)] bg-[var(--surface-inverted)] text-[var(--on-inverted)] font-bold'
                              : 'border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] hover:bg-[var(--surface-strong)]'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 uppercase tracking-wide">
                            <Scale className="w-3.5 h-3.5" />
                            <span>Antar ke Workshop Kasilib</span>
                          </div>
                          <p className={`text-[11px] font-normal mt-1 ${pickupMethod === 'antar_bsb' ? 'text-[var(--on-inverted)]' : 'text-[var(--text-muted)]'}`}>
                            Diantar langsung oleh petugas cluster
                          </p>
                        </button>
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="prh-address"
                        className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1"
                      >
                        Alamat Posko / Titik Jemput Perumahan *
                      </label>
                      <input
                        id="prh-address"
                        type="text"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="Blok/RT/RW, Desa, Kecamatan..."
                        className="w-full ds-input px-3.5 py-2 text-sm"
                      />
                      {fieldErrors.address && (
                        <p className="text-xs text-[var(--err-text)] mt-1">
                          {fieldErrors.address}
                        </p>
                      )}
                    </div>

                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label
                            htmlFor="prh-lat"
                            className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1"
                          >
                            Koordinat Latitude (Banjarnegara)
                          </label>
                          <div className="relative">
                            <MapPin className="w-3.5 h-3.5 text-[var(--text-primary)] absolute left-3 top-2.5" />
                            <input
                              id="prh-lat"
                              type="text"
                              value={latStr}
                              onChange={(e) => {
                                setLatStr(e.target.value);
                                setRoadDistanceKm(null);
                              }}
                              className="w-full ds-input pl-8 pr-3 py-2 text-xs tabular-nums"
                            />
                          </div>
                        </div>
                        <div>
                          <label
                            htmlFor="prh-lng"
                            className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1"
                          >
                            Koordinat Longitude (Banjarnegara)
                          </label>
                          <input
                            id="prh-lng"
                            type="text"
                            value={lngStr}
                            onChange={(e) => {
                              setLngStr(e.target.value);
                              setRoadDistanceKm(null);
                            }}
                            className="w-full ds-input px-3 py-2 text-xs tabular-nums"
                          />
                        </div>
                      </div>
                      {previewDistanceKm !== null && (
                        <p className="text-xs text-[var(--text-muted)]">
                          Estimasi jarak dari Workshop BSB Kasilib:{' '}
                          <strong className="font-mono text-[var(--text-primary)] tabular-nums">
                            {previewDistanceKm} km
                          </strong>
                        </p>
                      )}
                      <div className="p-4 cprep-surface-strong space-y-2">
                        <p className="font-display text-xs uppercase tracking-wider text-[var(--text-primary)]">
                          Peta Titik Jemput / Posko Perumahan (Kab. Banjarnegara)
                        </p>
                        <DeliveryMapView
                          mode="picker"
                          selectedLat={
                            clampToBanjarnegara(
                              Number(latStr) || BSB_COORDS.lat,
                              Number(lngStr) || BSB_COORDS.lng,
                            ).lat
                          }
                          selectedLng={
                            clampToBanjarnegara(
                              Number(latStr) || BSB_COORDS.lat,
                              Number(lngStr) || BSB_COORDS.lng,
                            ).lng
                          }
                          pickerLabel="Titik Posko Perumahan"
                          heightClass="h-[240px]"
                          onSelectLocation={(lat, lng, dist) => {
                            setLatStr(lat.toFixed(4));
                            setLngStr(lng.toFixed(4));
                            setRoadDistanceKm(dist);
                          }}
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="prh-notes"
                        className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1"
                      >
                        Catatan Kondisi Karung / Kemasan (Opsional)
                      </label>
                      <textarea
                        id="prh-notes"
                        rows={2}
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Contoh: 4 karung PP bersih kering, bebas sisa makanan."
                        className="w-full ds-input px-3.5 py-2 text-sm"
                      />
                    </div>

                    <div className="pt-3 flex flex-wrap items-center justify-between gap-4 border-t-[3px] border-[var(--border)]">
                      <div>
                        <span className="block text-xs text-[var(--text-muted)]">
                          Estimasi Nilai Insentif ({formatRupiah(previewRate)}/kg)
                        </span>
                        <span className="font-mono text-lg font-bold text-[var(--ok-text)] tabular-nums">
                          {formatRupiah(previewValueRp)}
                        </span>
                      </div>
                      <button
                        type="submit"
                        disabled={submitting}
                        className="px-5 py-2.5 cprep-btn-primary text-xs cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {submitting ? 'Mengirim...' : 'Kirim Pengajuan Setoran'}
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Rate Card */}
              <div className="lg:col-span-5 cprep-card overflow-hidden">
                <div className="px-6 py-4 border-b-[3px] border-[var(--border)]">
                  <h3 className="font-display text-lg uppercase text-[var(--text-primary)]">
                    Master Tarif Bahan Baku Plastik Terpilah BSB
                  </h3>
                </div>
                <div className="divide-y-[2px] divide-[var(--border)]">
                  {(
                    Object.keys(HOUSING_MATERIAL_RATES) as HousingMaterialType[]
                  ).map((key) => {
                    const rateInfo = HOUSING_MATERIAL_RATES[key];
                    return (
                      <div
                        key={key}
                        className="px-6 py-3.5 flex items-center justify-between gap-4 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-[var(--text-primary)] text-sm">{rateInfo.label}</p>
                          <p
                            className={`text-[11px] mt-0.5 font-medium ${
                              rateInfo.faspolCompatible
                                ? 'text-[var(--accent-text)]'
                                : 'text-[var(--ok-text)]'
                            }`}
                          >
                            {rateInfo.faspolCompatible
                              ? 'Fraksi FASPOL · Konversi Petasol'
                              : key === 'PVC_NonFaspol'
                                ? 'Non-FASPOL · Wajib Pisah dari Reaktor (Klorin)'
                                : 'Non-FASPOL · Pemilahan Khusus'}
                          </p>
                        </div>
                        <span className="font-bold text-[var(--text-primary)] tabular-nums shrink-0">
                          {formatRupiah(rateInfo.ratePerKg)}/kg
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'riwayat' && (
            <div className="cprep-card overflow-hidden">
              <div className="px-6 py-4 border-b-[3px] border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg uppercase text-[var(--text-primary)]">
                    Riwayat Setoran &amp; Alur Verifikasi Timbangan BSB
                  </h2>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    Alur verifikasi: Diajukan → Dijemput / Diterima → Tertimbang &amp;
                    Tercatat. Pembatalan hanya tersedia selama status masih Diajukan.
                  </p>
                </div>
                <span className="font-mono text-xs text-[var(--text-primary)] font-bold tabular-nums">
                  {deposits.length} riwayat
                </span>
              </div>

              {historyFeedback && (
                <div className="mx-6 mt-4 p-3 cprep-surface-strong text-xs font-semibold text-[var(--text-primary)]">
                  {historyFeedback}
                </div>
              )}

              <div className="divide-y-[3px] divide-[var(--border)]">
                {deposits.map((dep) => {
                  const stepIdx =
                    dep.status === 'tertimbang_tercatat'
                      ? 2
                      : dep.status === 'dijemput_diterima'
                        ? 1
                        : 0;
                  const displayWeight =
                    dep.isActualWeight && dep.verifiedWeightKg
                      ? dep.verifiedWeightKg
                      : dep.estimatedWeightKg;
                  const displayUnitPrice =
                    dep.isActualWeight && dep.actualUnitPriceRp !== undefined
                      ? dep.actualUnitPriceRp
                      : dep.estimatedUnitPriceRp ??
                        HOUSING_MATERIAL_RATES[dep.materialType]?.ratePerKg ??
                        2800;
                  const displayValue =
                    dep.isActualWeight && dep.actualValueRp !== undefined
                      ? dep.actualValueRp
                      : dep.estimatedValueRp;

                  return (
                    <div key={dep.id} className="p-6 space-y-4">
                      <div className="flex flex-wrap items-start justify-between gap-4">
                        <div>
                          <div className="flex flex-wrap items-center gap-2 text-xs">
                            <span className="font-mono font-bold text-[var(--text-primary)]">
                              {dep.depositCode}
                            </span>
                            <span className="text-[var(--border)]">·</span>
                            <span className="font-mono text-[var(--text-muted)] tabular-nums">
                              Rencana: {dep.plannedDate}
                            </span>
                            <span className="text-[var(--border)]">·</span>
                            <span
                              className={`font-bold uppercase ${
                                dep.isFaspol ? 'text-[var(--info-text)]' : 'text-[var(--ok-text)]'
                              }`}
                            >
                              {dep.isFaspol ? 'FASPOL' : 'Non-FASPOL'}
                            </span>
                          </div>
                          <h3 className="font-display text-base uppercase text-[var(--text-primary)] mt-1">
                            {HOUSING_MATERIAL_RATES[dep.materialType]?.label ??
                              dep.materialType}
                          </h3>
                          <p className="text-xs text-[var(--text-muted)] mt-0.5">
                            PIC: {dep.picName} ·{' '}
                            {dep.pickupMethod === 'jemput_bsb'
                              ? 'Jemput Armada BSB'
                              : 'Antar ke Kasilib'}{' '}
                            · {dep.address}
                          </p>
                        </div>

                        <div className="text-right space-y-1">
                          <p className="font-mono text-sm font-bold text-[var(--text-primary)] tabular-nums">
                            {displayWeight} kg{' '}
                            <span className="text-xs font-medium text-[var(--text-muted)]">
                              ({dep.isActualWeight ? 'Aktual' : 'Estimasi'})
                            </span>
                          </p>
                          <p className="font-mono text-xs font-bold text-[var(--ok-text)] tabular-nums">
                            {formatRupiah(displayValue)}{' '}
                            <span className="text-[11px] font-normal text-[var(--text-muted)]">
                              ({formatRupiah(displayUnitPrice)}/kg)
                            </span>
                          </p>
                          {dep.status === 'tertimbang_tercatat' && (
                            <p
                              className={`text-xs font-bold uppercase ${
                                dep.incentivePaymentStatus === 'terbayar'
                                  ? 'text-[var(--ok-text)]'
                                  : 'text-[var(--warn-text)]'
                              }`}
                            >
                              Insentif:{' '}
                              {dep.incentivePaymentStatus === 'terbayar'
                                ? 'Terbayar'
                                : 'Menunggu Pembayaran'}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* 3-step pipeline bar */}
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        {(
                          [
                            'Diajukan',
                            'Dijemput / Diterima',
                            'Tertimbang & Tercatat',
                          ] as const
                        ).map((lbl, idx) => (
                          <div
                            key={lbl}
                            className={`px-3 py-2 border-[3px] font-ui text-xs uppercase font-semibold tracking-wide text-center ${
                              idx <= stepIdx
                                ? 'bg-[var(--surface-inverted)] border-[var(--border)] text-[var(--on-inverted)]'
                                : 'bg-[var(--bg)] border-[var(--border)] text-[var(--text-muted)]'
                            }`}
                          >
                            {lbl}
                          </div>
                        ))}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div className="p-3.5 bg-[var(--bg)] border-[3px] border-[var(--border)] text-[var(--text-muted)]">
                          <span className="font-display text-xs uppercase text-[var(--text-primary)] block mb-0.5">
                            Catatan Pengurus:
                          </span>
                          {dep.notes ? dep.notes : 'Tidak ada catatan tambahan.'}
                        </div>
                        <div className="p-3.5 cprep-surface-strong text-[var(--text-primary)]">
                          <span className="font-display text-xs uppercase text-[var(--text-primary)] block mb-0.5">
                            Verifikasi Petugas BSB:
                          </span>
                          {dep.adminNotes
                            ? dep.adminNotes
                            : 'Menunggu pemeriksaan / penimbangan petugas BSB Kasilib.'}
                        </div>
                      </div>

                      {dep.status === 'diajukan' && (
                        <div className="flex justify-end">
                          <button
                            type="button"
                            disabled={deletingId === dep.id}
                            onClick={() => void handleCancelDeposit(dep)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs raw-btn-destructive cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>
                              {deletingId === dep.id
                                ? 'Membatalkan...'
                                : 'Batalkan Pengajuan'}
                            </span>
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
                {deposits.length === 0 && (
                  <div className="p-10 text-center text-sm text-[var(--text-muted)]">
                    Belum ada riwayat setoran tercatat.
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'panduan' && (
            <div className="space-y-4">
              <div className="cprep-card p-6 flex flex-wrap items-start justify-between gap-4">
                <div className="max-w-2xl">
                  <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
                    Panduan Cepat Pemilahan Plastik Skala Perumahan &amp; RT/RW
                  </h2>
                  <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                    Pemilahan sejak dari rumah tangga memastikan fraksi plastik yang
                    masuk ke reaktor Fast Pyrolysis (FASPOL) bebas air, bebas klorin PVC,
                    dan menghasilkan Petasol Cetane Number 54 secara optimal.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href="/edukasi?tab=encyclopedia"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 cprep-btn-primary text-xs whitespace-nowrap"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Buka Ensiklopedia Polimer</span>
                  </Link>
                  <Link
                    href="/edukasi?tab=glossary"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 cprep-btn-glass text-xs whitespace-nowrap"
                  >
                    <span>Glosarium Istilah</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {HOUSING_SORTING_GUIDE.map((item, idx) => {
                  const guideLinks: { label: string; href: string }[] =
                    idx === 0
                      ? [
                          { label: 'Baca Detail PP (#5)', href: '/edukasi?tab=encyclopedia&guide=pp' },
                          { label: 'Baca Detail HDPE (#2)', href: '/edukasi?tab=encyclopedia&guide=hdpe' },
                        ]
                      : idx === 1
                        ? [{ label: 'Baca Detail LDPE / PE (#4)', href: '/edukasi?tab=encyclopedia&guide=ldpe' }]
                        : idx === 2
                          ? [{ label: 'Baca Detail PET (#1)', href: '/edukasi?tab=encyclopedia&guide=pet' }]
                          : [{ label: 'Baca Bahaya PVC (#3)', href: '/edukasi?tab=encyclopedia&guide=pvc' }];
                  return (
                    <div
                      key={item.code}
                      className="cprep-card p-5 space-y-2.5 flex flex-col justify-between"
                    >
                      <div className="space-y-2">
                        <h3 className="font-display text-base uppercase text-[var(--text-primary)]">
                          {item.code}
                        </h3>
                        <p className="text-xs text-[var(--text-secondary)]">
                          <strong className="text-[var(--text-primary)]">Contoh:</strong>{' '}
                          {item.examples}
                        </p>
                        <p className="text-xs text-[var(--text-primary)] bg-[var(--surface-strong)] border-[3px] border-[var(--border)] p-3 leading-relaxed">
                          <strong className="font-display uppercase text-[var(--text-primary)]">Aturan Penyiapan:</strong>{' '}
                          {item.rule}
                        </p>
                      </div>
                      <div className="pt-2 flex flex-wrap items-center gap-3">
                        {guideLinks.map((lnk) => (
                          <Link
                            key={lnk.href}
                            href={lnk.href}
                            className="inline-flex items-center gap-1 text-xs font-bold raw-link"
                          >
                            <span>{lnk.label}</span>
                            <ArrowRight className="w-3 h-3" />
                          </Link>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'pembayaran' && (
            <HousingPaymentsPanel
              profile={profile}
              deposits={deposits}
              payments={payments}
              paymentConfig={paymentConfig}
              onPayBill={onPayBill}
              onCreateDirectPayment={onCreatePayment}
              onConfirmPayment={onConfirmPayment}
              onGoToProfile={() => selectTab('profil')}
            />
          )}

          {activeTab === 'laporan' && (
            <PerumahanReportPanel
              profile={profile}
              deposits={deposits}
              payments={payments}
            />
          )}

          {activeTab === 'profil' && (
            <ProfileAccountPanel
              profile={profile}
              onUpdateProfile={onUpdateProfile}
              onChangePassword={onChangePassword}
              onResetDemoData={onResetDemoData}
            />
          )}
        </main>
      </div>
    </div>
  );
};
