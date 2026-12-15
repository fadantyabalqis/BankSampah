'use client';

import {
  ArrowLeft,
  Bell,
  Boxes,
  CalendarCheck2,
  Cpu,
  CreditCard,
  Database,
  Eye,
  Flame,
  HardHat,
  Home,
  Image as ImageIcon,
  LayoutDashboard,
  Lock,
  LogOut,
  Package,
  Receipt,
  RotateCcw,
  ShieldAlert,
  Truck,
  User,
  Users,
} from 'lucide-react';
import { useRouter, useSearchParams } from '../lib/router';
import React, { useEffect, useMemo, useState } from 'react';
import { AdminPaymentsPanel } from '../components/phase3/AdminPaymentsPanel';
import { AdminPortalDirectory } from '../components/phase3/AdminPortalDirectory';
import { DistributionVisits } from '../components/phase3/DistributionVisits';
import { HeroSlidesManager } from '../components/phase3/HeroSlidesManager';
import { HousingDepositsPanel } from '../components/phase3/HousingDepositsPanel';
import { IoTMonitorPanel } from '../components/phase3/IoTMonitorPanel';
import { LedgerReports } from '../components/phase3/LedgerReports';
import { OrderDispatchPanel } from '../components/phase3/OrderDispatchPanel';
import { ProductPriceManager } from '../components/phase3/ProductPriceManager';
import { RawStockProduction } from '../components/phase3/RawStockProduction';
import { SalesPurchaseStats } from '../components/phase3/SalesPurchaseStats';
import { WorkersManagerPanel } from '../components/phase3/WorkersManagerPanel';
import { ProfileAccountPanel } from '../components/shared/ProfileAccountPanel';
import { ThemeToggle } from '../components/shared/ThemeToggle';
import { useBsbPlatform } from '../context/BsbPlatformContext';
import {
  useFeatureNotifications,
  type FeatureActivitiesMap,
} from '../lib/featureNotifications';
import { formatRupiah } from '../lib/validators';

type AdminTab =
  | 'overview'
  | 'hero'
  | 'products'
  | 'production'
  | 'iot'
  | 'orders'
  | 'perumahan'
  | 'payments'
  | 'visits'
  | 'ledger'
  | 'directory'
  | 'workers'
  | 'profile';

const ALL_VALID_TABS: ReadonlySet<AdminTab> = new Set([
  'overview',
  'hero',
  'products',
  'production',
  'iot',
  'orders',
  'perumahan',
  'payments',
  'visits',
  'ledger',
  'directory',
  'workers',
  'profile',
]);

const NAV_ITEMS: { key: AdminTab; label: string; icon: React.ReactNode }[] = [
  {
    key: 'overview',
    label: 'Ringkasan',
    icon: <LayoutDashboard className="w-4 h-4" />,
  },
  {
    key: 'hero',
    label: 'Kelola Beranda',
    icon: <ImageIcon className="w-4 h-4" />,
  },
  {
    key: 'products',
    label: 'Produk & Harga',
    icon: <Package className="w-4 h-4" />,
  },
  {
    key: 'production',
    label: 'Bahan Baku & FASPOL',
    icon: <Flame className="w-4 h-4" />,
  },
  {
    key: 'iot',
    label: 'Monitor Alat & IoT',
    icon: <Cpu className="w-4 h-4" />,
  },
  {
    key: 'orders',
    label: 'Pesanan & Peta Kirim',
    icon: <Truck className="w-4 h-4" />,
  },
  {
    key: 'perumahan',
    label: 'Setoran Perumahan',
    icon: <Home className="w-4 h-4" />,
  },
  {
    key: 'payments',
    label: 'Pembayaran',
    icon: <CreditCard className="w-4 h-4" />,
  },
  {
    key: 'visits',
    label: 'Kunjungan & Salur',
    icon: <CalendarCheck2 className="w-4 h-4" />,
  },
  {
    key: 'ledger',
    label: 'Saldo & Laporan',
    icon: <Receipt className="w-4 h-4" />,
  },
  {
    key: 'directory',
    label: 'Akun & Mitra',
    icon: <Users className="w-4 h-4" />,
  },
  {
    key: 'workers',
    label: 'Data Pekerja',
    icon: <HardHat className="w-4 h-4" />,
  },
];

const SECRETARY_NAV_ITEMS: {
  key: AdminTab;
  label: string;
  icon: React.ReactNode;
  access: 'full' | 'readonly';
}[] = [
  {
    key: 'overview',
    label: 'Ringkasan',
    icon: <LayoutDashboard className="w-4 h-4" />,
    access: 'full',
  },
  {
    key: 'visits',
    label: 'Kunjungan & Salur',
    icon: <CalendarCheck2 className="w-4 h-4" />,
    access: 'full',
  },
  {
    key: 'perumahan',
    label: 'Setoran Perumahan',
    icon: <Home className="w-4 h-4" />,
    access: 'full',
  },
  {
    key: 'ledger',
    label: 'Saldo & Laporan',
    icon: <Receipt className="w-4 h-4" />,
    access: 'full',
  },
  {
    key: 'directory',
    label: 'Akun & Mitra',
    icon: <Users className="w-4 h-4" />,
    access: 'full',
  },
  {
    key: 'workers',
    label: 'Data Pekerja',
    icon: <HardHat className="w-4 h-4" />,
    access: 'full',
  },
  {
    key: 'orders',
    label: 'Pesanan & Peta Kirim',
    icon: <Truck className="w-4 h-4" />,
    access: 'readonly',
  },
  {
    key: 'payments',
    label: 'Pembayaran',
    icon: <CreditCard className="w-4 h-4" />,
    access: 'readonly',
  },
  {
    key: 'production',
    label: 'Bahan Baku & FASPOL',
    icon: <Flame className="w-4 h-4" />,
    access: 'readonly',
  },
];

const SECRETARY_LOCKED_TABS: ReadonlySet<AdminTab> = new Set([
  'hero',
  'products',
  'iot',
]);

const LOCKED_TAB_LABELS: Record<'hero' | 'products' | 'iot', string> = {
  hero: 'Kelola Beranda',
  products: 'Produk & Harga',
  iot: 'Monitor Alat & IoT',
};

export default function AdminDashboardPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get('tab');

  const {
    authReady,
    userProfile,
    metrics,
    partners,
    adminProducts,
    adminOrders,
    adminVisits,
    adminRawStocks,
    adminBatches,
    adminDistributions,
    adminLedger,
    adminHousingDeposits,
    adminPayments,
    adminIotDevices,
    adminEquipmentChecks,
    adminHeroSlides,
    adminWorkers,
    paymentConfig,
    portalUsers,
    needsInitialSeed,
    adminLoaded,
    seedDatabase,
    saveHeroSlides,
    resetHeroSlides,
    saveProduct,
    deleteProduct,
    addRawStock,
    addProductionBatch,
    recordEquipmentCheck,
    pollIotDeviceTelemetry,
    registerIotDevice,
    updateIotDeviceConnection,
    applyHardwareTelemetry,
    updateOrderStatus,
    confirmOrderPayment,
    createPaymentTransaction,
    confirmPaymentTransaction,
    payHousingIncentive,
    updatePaymentConfig,
    resetPaymentConfig,
    updateVisitStatus,
    addDistribution,
    addLedgerEntry,
    verifyHousingDeposit,
    updateHousingIncentiveStatus,
    createWorkerStaff,
    updateWorkerStaff,
    verifyWorkerStaff,
    deleteWorkerAdmin,
    updateCurrentProfile,
    changeCurrentPassword,
    resetDemoData,
    signOutPortal,
  } = useBsbPlatform();

  const [activeTab, setActiveTab] = useState<AdminTab>(() => {
    if (tabParam && ALL_VALID_TABS.has(tabParam as AdminTab)) {
      return tabParam as AdminTab;
    }
    return 'overview';
  });
  const [seeding, setSeeding] = useState(false);
  const [resettingDemo, setResettingDemo] = useState(false);
  const [resetStatus, setResetStatus] = useState<'idle' | 'ok' | 'err'>('idle');

  const isSecretary = userProfile?.role === 'sekretaris';
  const isStaff = userProfile?.role === 'admin' || isSecretary;

  useEffect(() => {
    if (tabParam && ALL_VALID_TABS.has(tabParam as AdminTab)) {
      setActiveTab(tabParam as AdminTab);
    }
  }, [tabParam]);

  useEffect(() => {
    if (!authReady) return;
    if (!isStaff) {
      if (userProfile?.role === 'perumahan') {
        router.replace('/perumahan');
      } else if (userProfile?.role === 'pembeli') {
        router.replace('/pembeli');
      } else {
        router.replace('/masuk?tab=staff');
      }
    }
  }, [authReady, isStaff, userProfile, router]);

  const isLockedTabForSecretary =
    isSecretary && SECRETARY_LOCKED_TABS.has(activeTab);

  const visibleNavItems = isSecretary ? SECRETARY_NAV_ITEMS : NAV_ITEMS;

  const activitiesByFeature = useMemo<FeatureActivitiesMap<AdminTab>>(() => {
    const sharedStaffMap: FeatureActivitiesMap<AdminTab> = {
      perumahan: adminHousingDeposits.map((d) => ({
        token: `prh:${d.id}:${d.status}:${d.incentivePaymentStatus ?? ''}:${String(d.updatedAt ?? d.createdAt ?? '')}`,
        label: `${d.depositCode} · ${d.housingName}`,
        initialUnread: d.status !== 'tertimbang_tercatat',
      })),
      visits: [
        ...adminVisits.map((v) => ({
          token: `vis:${v.id}:${v.status}:${String(v.updatedAt ?? v.createdAt ?? '')}`,
          label: `Kunjungan ${v.institutionName}`,
          initialUnread: v.status === 'menunggu',
        })),
        ...adminDistributions.map((dist) => ({
          token: `dist:${dist.id}:${String(dist.createdAt ?? '')}`,
          label: `Penyaluran ${dist.recipientName}`,
          initialUnread: false,
        })),
      ],
      ledger: adminLedger.map((l) => ({
        token: `led:${l.id}:${String(l.createdAt ?? '')}`,
        label: `${l.category} (${formatRupiah(l.amount)})`,
        initialUnread: false,
      })),
      workers: adminWorkers.map((w) => ({
        token: `wrk:${w.id}:${w.verificationStatus}:${w.workStatus}:${String(w.updatedAt ?? w.createdAt ?? '')}`,
        label: `${w.fullName} (${w.position})`,
        initialUnread: w.verificationStatus === 'menunggu_verifikasi',
      })),
      orders: adminOrders.map((o) => ({
        token: `ord:${o.id}:${o.status}:${o.paymentStatus ?? ''}:${String(o.updatedAt ?? o.createdAt ?? '')}`,
        label: `${o.orderCode} · ${o.buyerName}`,
        initialUnread: o.status === 'pesan' || o.status === 'antar',
      })),
      payments: [
        ...adminPayments.map((p) => ({
          token: `pay:${p.id}:${p.status}:${p.paidAt ?? ''}:${p.confirmedAt ?? ''}:${String(p.updatedAt ?? p.createdAt ?? '')}`,
          label: `${p.paymentCode} (${p.payerName})`,
          initialUnread:
            (p.direction === 'pembeli_ke_bsb' ||
              p.direction === 'perumahan_ke_bsb') &&
            p.status === 'menunggu_konfirmasi',
        })),
        ...adminOrders
          .filter(
            (o) =>
              o.status !== 'dibatalkan' &&
              o.paymentStatus === 'menunggu_verifikasi' &&
              !adminPayments.some(
                (p) =>
                  p.relatedType === 'order' &&
                  p.relatedCode === o.orderCode &&
                  p.status === 'menunggu_konfirmasi',
              ),
          )
          .map((o) => ({
            token: `payord:${o.id}:${o.paymentStatus ?? ''}:${o.paidAt ?? ''}:${String(o.updatedAt ?? o.createdAt ?? '')}`,
            label: `Pembayaran ${o.orderCode}`,
            initialUnread: true,
          })),
      ],
      production: [
        ...adminRawStocks.map((r) => ({
          token: `raw:${r.id}:${String(r.createdAt ?? '')}`,
          label: `Bahan baku ${r.materialType} (${r.weightKg} kg)`,
          initialUnread: false,
        })),
        ...adminBatches.map((b) => ({
          token: `bat:${b.id}:${String(b.createdAt ?? '')}`,
          label: `Batch ${b.batchCode} (${b.outputPetasolLiters} L)`,
          initialUnread: false,
        })),
      ],
    };

    if (isSecretary) {
      return sharedStaffMap;
    }

    return {
      ...sharedStaffMap,
      iot: adminEquipmentChecks.map((c) => ({
        token: `iot:${c.id}:${c.alertLevel}:${c.checkedAt}`,
        label: `${c.deviceCode} (${c.reactorTempC}°C · Bersih ${c.cleanOutputLiters}L)`,
        initialUnread: c.alertLevel !== 'normal',
      })),
      products: adminProducts.map((p) => ({
        token: `prd:${p.id}:${p.price}:${p.stock}:${p.isActive}:${String(p.updatedAt ?? '')}`,
        label: `${p.name} (Stok ${p.stock})`,
        initialUnread: false,
      })),
    };
  }, [
    isSecretary,
    adminOrders,
    adminHousingDeposits,
    adminVisits,
    adminDistributions,
    adminRawStocks,
    adminBatches,
    adminProducts,
    adminEquipmentChecks,
    adminLedger,
    adminPayments,
    adminWorkers,
  ]);

  const { unreadByFeature, totalUnreadCount, markFeatureInspected } =
    useFeatureNotifications(
      userProfile ? `admin_${userProfile.uid}` : '',
      isLockedTabForSecretary ? 'overview' : activeTab,
      activitiesByFeature,
      Boolean(authReady && isStaff && userProfile),
    );

  const selectTab = (tab: AdminTab) => {
    if (isSecretary && SECRETARY_LOCKED_TABS.has(tab)) {
      setActiveTab(tab);
      return;
    }
    markFeatureInspected(tab);
    setActiveTab(tab);
  };

  if (!authReady || !isStaff || !userProfile) {
    return (
      <div className="min-h-[100dvh] bg-[var(--bg)] flex items-center justify-center text-sm font-ui text-[var(--accent-text)]">
        Memeriksa hak akses Dashboard Staf BSB...
      </div>
    );
  }

  const pendingOrdersCount = adminOrders.filter(
    (o) => o.status === 'pesan',
  ).length;
  const pendingVisitsCount = adminVisits.filter(
    (v) => v.status === 'menunggu',
  ).length;
  const pendingHousingCount = adminHousingDeposits.filter(
    (d) => d.status !== 'tertimbang_tercatat',
  ).length;
  const pendingWorkersCount = adminWorkers.filter(
    (w) => w.verificationStatus === 'menunggu_verifikasi',
  ).length;
  const activeWorkersCount = adminWorkers.filter(
    (w) => w.workStatus === 'aktif',
  ).length;
  const awaitingPaymentsCount = adminPayments.filter(
    (p) =>
      (p.direction === 'pembeli_ke_bsb' || p.direction === 'perumahan_ke_bsb') &&
      p.status === 'menunggu_konfirmasi',
  ).length;

  const balance =
    adminLedger
      .filter((e) => e.type === 'pemasukan')
      .reduce((s, e) => s + e.amount, 0) -
    adminLedger
      .filter((e) => e.type === 'pengeluaran')
      .reduce((s, e) => s + e.amount, 0);

  const todayISO = new Date().toISOString().slice(0, 10);
  const todayLedgerCount = adminLedger.filter(
    (e) => e.entryDate === todayISO,
  ).length;

  const activeNav =
    activeTab === 'profile'
      ? { key: 'profile' as AdminTab, label: 'Profil Saya' }
      : isLockedTabForSecretary
        ? {
            key: activeTab,
            label:
              LOCKED_TAB_LABELS[activeTab as 'hero' | 'products' | 'iot'] ??
              'Akses Terbatas',
          }
        : visibleNavItems.find((n) => n.key === activeTab) ??
          visibleNavItems[0];

  const notificationGroups = visibleNavItems
    .filter((item) => item.key !== 'overview')
    .map((item) => ({
      key: item.key,
      label: item.label,
      items: unreadByFeature[item.key] ?? [],
    }));

  const firstUnreadFeature = notificationGroups.find(
    (g) => g.items.length > 0,
  )?.key;

  const secretaryFullNav = SECRETARY_NAV_ITEMS.filter((n) => n.access === 'full');
  const secretaryReadOnlyNav = SECRETARY_NAV_ITEMS.filter(
    (n) => n.access === 'readonly',
  );

  const renderSidebarButton = (
    item: {
      key: AdminTab;
      label: string;
      icon: React.ReactNode;
      access?: 'full' | 'readonly';
    },
  ) => {
    const isActive = activeTab === item.key;
    const unreadCount = unreadByFeature[item.key]?.length ?? 0;
    const hasUnread = unreadCount > 0;
    return (
      <button
        key={item.key}
        type="button"
        onClick={() => selectTab(item.key)}
        className={`flex items-center justify-between gap-2 px-3 sm:px-3.5 py-2 sm:py-2.5 rounded-md font-ui text-xs font-semibold uppercase tracking-wide border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
          isActive
            ? 'bg-[var(--accent)] text-[var(--on-accent)] border-[var(--accent)] font-bold'
            : hasUnread
              ? 'bg-[var(--surface-strong)] border-[var(--border)] text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent-text)]'
              : 'bg-transparent border-transparent text-[var(--text-primary)] hover:border-[var(--border)] hover:bg-[var(--surface-strong)]'
        }`}
      >
        <span className="flex items-center gap-2 sm:gap-2.5">
          {item.icon}
          <span>{item.label}</span>
          {item.access === 'readonly' && (
            <span
              className={`hidden lg:inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-mono ${
                isActive
                  ? 'bg-white/20 text-[var(--on-accent)]'
                  : 'bg-[var(--surface-strong)] text-[var(--text-muted)] border border-[var(--border)]'
              }`}
              title="Mode Pantau (Read-Only)"
            >
              <Eye className="w-2.5 h-2.5" />
            </span>
          )}
        </span>
        {hasUnread && (
          <span
            title={`${unreadCount} aktivitas baru belum diperiksa`}
            className={`px-1.5 py-0.5 rounded font-mono text-[11px] font-bold tabular-nums shrink-0 border ${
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
  };

  return (
    <div className="min-h-[100dvh] bg-[var(--bg)] text-[var(--text-primary)] flex flex-col">
      {/* Unified Top Navbar */}
      <header className="sticky top-0 z-30 bg-[var(--surface)] border-b border-[var(--border)]">
        <div className="px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
          <div className="flex items-center gap-2 sm:gap-4 min-w-0">
            <button
              type="button"
              onClick={() => router.push('/')}
              className="nav-box-item cursor-pointer px-2 sm:px-3"
              aria-label="Kembali ke Halaman Publik"
            >
              <ArrowLeft className="w-3.5 h-3.5 sm:mr-1.5" />
              <span className="hidden sm:inline">Halaman Publik</span>
            </button>
            <span className="text-[var(--border)] font-bold hidden sm:inline">
              |
            </span>
            <span className="font-display font-bold text-[var(--text-primary)] text-xs sm:text-base uppercase tracking-wider truncate">
              {isSecretary ? 'Portal Sekretaris BSB' : 'Operasional BSB'}
            </span>
            <span className="hidden md:inline font-ui text-xs font-semibold uppercase tracking-wide text-[var(--accent-text)] shrink-0">
              · {userProfile.role}
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {totalUnreadCount > 0 && firstUnreadFeature && (
              <button
                type="button"
                onClick={() => selectTab(firstUnreadFeature)}
                className="inline-flex items-center gap-1.5 px-2.5 py-2 cprep-btn-secondary text-xs cursor-pointer whitespace-nowrap shrink-0"
              >
                <Bell className="w-3.5 h-3.5" />
                <span className="font-mono tabular-nums">
                  {totalUnreadCount} Baru
                </span>
              </button>
            )}

            <ThemeToggle compact />

            {/* High-risk action: Reset Data Uji Coba ONLY for Admin */}
            {!isSecretary && (
              <button
                type="button"
                disabled={resettingDemo}
                onClick={async () => {
                  setResettingDemo(true);
                  setResetStatus('idle');
                  try {
                    await resetDemoData();
                    setResetStatus('ok');
                  } catch {
                    setResetStatus('err');
                  } finally {
                    setResettingDemo(false);
                    window.setTimeout(() => setResetStatus('idle'), 3000);
                  }
                }}
                className="hidden xl:inline-flex items-center gap-1.5 px-3 py-2 cprep-btn-glass text-xs cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <RotateCcw className={`w-3.5 h-3.5 ${resettingDemo ? 'animate-spin' : ''}`} />
                <span>
                  {resettingDemo
                    ? 'Memulihkan...'
                    : resetStatus === 'ok'
                      ? 'Data Dipulihkan'
                      : resetStatus === 'err'
                        ? 'Gagal Reset'
                        : 'Reset Data Uji Coba'}
                </span>
              </button>
            )}

            {!isSecretary && needsInitialSeed && (
              <button
                type="button"
                disabled={seeding}
                onClick={async () => {
                  setSeeding(true);
                  try {
                    await seedDatabase();
                  } finally {
                    setSeeding(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 cprep-btn-primary text-xs cursor-pointer whitespace-nowrap shrink-0"
              >
                <Database className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">
                  {seeding ? 'Mengisi...' : 'Muat Data Awal'}
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => selectTab('profile')}
              className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-xs cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'profile'
                  ? 'cprep-btn-primary'
                  : 'cprep-btn-glass'
              }`}
              aria-label="Profil Saya"
            >
              <User
                className={`w-3.5 h-3.5 ${
                  activeTab === 'profile'
                    ? 'text-[var(--on-accent)]'
                    : 'text-[var(--accent-text)]'
                }`}
              />
              <span className="hidden sm:inline truncate max-w-[150px]">
                {userProfile.displayName}
              </span>
            </button>

            <button
              type="button"
              onClick={async () => {
                await signOutPortal();
                router.push('/');
              }}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-xs cprep-btn-glass cursor-pointer whitespace-nowrap shrink-0"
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
        <aside className="w-full lg:w-[270px] min-w-0 bg-[var(--surface)] border-b lg:border-b-0 lg:border-r border-[var(--border)] shrink-0 flex flex-col">
          {isSecretary ? (
            <nav className="p-2.5 sm:p-3 flex lg:flex-col gap-1.5 overflow-x-auto">
              {secretaryFullNav.map((item) => renderSidebarButton(item))}

              <div className="hidden lg:flex items-center gap-1.5 px-3 pt-3 pb-1 text-[10px] font-ui font-bold uppercase tracking-wider text-[var(--text-muted)] border-t border-[var(--border)] mt-1">
                <Eye className="w-3 h-3" />
                <span>Pantau Operasional (Read-Only)</span>
              </div>

              {secretaryReadOnlyNav.map((item) => renderSidebarButton(item))}
            </nav>
          ) : (
            <nav className="p-2.5 sm:p-3 flex lg:flex-col gap-1.5 overflow-x-auto">
              {NAV_ITEMS.map((item) => renderSidebarButton(item))}
            </nav>
          )}
        </aside>

        {/* Main Workspace */}
        <main className="flex-1 p-4 sm:p-6 space-y-5 sm:space-y-6 max-w-[1400px] w-full min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 font-ui text-xs uppercase tracking-wide text-[var(--text-muted)] min-w-0">
              <span className="hidden sm:inline font-medium">
                {isSecretary ? 'Dashboard Sekretaris BSB' : 'Dashboard Staf BSB'}
              </span>
              <span className="hidden sm:inline">/</span>
              <h1 className="font-display font-bold text-[var(--text-primary)] text-xl sm:text-2xl uppercase tracking-tight truncate">
                {activeNav?.label}
              </h1>
            </div>

            {!isSecretary && activeTab === 'overview' && (
              <button
                type="button"
                onClick={() => selectTab('hero')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 cprep-btn-secondary text-xs cursor-pointer whitespace-nowrap shrink-0"
              >
                <ImageIcon className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                <span>Kelola Beranda</span>
              </button>
            )}
          </div>

          {/* 403 Guard for Locked Admin-Only Routes when accessed by Sekretaris */}
          {isLockedTabForSecretary ? (
            <div
              role="alert"
              className="cprep-card-elevated p-6 sm:p-8 max-w-2xl space-y-4"
            >
              <div className="flex items-start gap-3">
                <div className="w-11 h-11 rounded-md bg-[var(--err-bg)] text-[var(--err-text)] border border-[var(--err-border)] flex items-center justify-center shrink-0">
                  <Lock className="w-5 h-5" />
                </div>
                <div>
                  <span className="inline-block px-2.5 py-0.5 text-[11px] font-ui font-bold uppercase tracking-wider ds-status-err">
                    403 · Akses Terbatas Khusus Admin
                  </span>
                  <h2 className="font-display text-xl font-bold uppercase text-[var(--text-primary)] mt-2">
                    Menu &ldquo;{activeNav?.label}&rdquo; Dikunci untuk Peran Sekretaris
                  </h2>
                  <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1.5 leading-relaxed">
                    Untuk menjaga keamanan konten publik, daftar harga produk, serta konfigurasi teknis mesin &amp; perangkat IoT FASPOL, akses ke menu{' '}
                    <strong>Kelola Beranda</strong>, <strong>Produk &amp; Harga</strong>, dan{' '}
                    <strong>Monitor Alat &amp; IoT</strong> hanya diberikan kepada{' '}
                    <strong>Admin Utama BSB</strong>.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => selectTab('overview')}
                  className="px-4 py-2.5 cprep-btn-primary text-xs font-bold cursor-pointer"
                >
                  Kembali ke Ringkasan Sekretaris
                </button>
                <button
                  type="button"
                  onClick={() => selectTab('workers')}
                  className="px-4 py-2.5 cprep-btn-secondary text-xs font-semibold cursor-pointer"
                >
                  Buka Data Pekerja
                </button>
              </div>
            </div>
          ) : null}

          {/* Dedicated Sekretaris Ringkasan (Administrative Queues & Daily Recap) */}
          {isSecretary && activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="p-4 sm:p-5 cprep-surface-strong flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
                <div className="flex items-start gap-2.5">
                  <ShieldAlert className="w-4 h-4 text-[var(--accent-text)] shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-[var(--text-primary)]">
                      Ringkasan Administrasi &amp; Antrean Sekretaris BSB
                    </p>
                    <p className="text-xs text-[var(--text-muted)] mt-0.5">
                      Fokus verifikasi kunjungan tamu, setoran perumahan, buku kas/laporan, direktori mitra, dan pendataan pekerja BSB.
                    </p>
                  </div>
                </div>
              </div>

              {/* Secretary KPI Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="cprep-card p-5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-display text-xs uppercase tracking-wider text-[var(--text-muted)]">
                      Booking Kunjungan Baru
                    </p>
                    {(unreadByFeature.visits?.length ?? 0) > 0 && (
                      <span className="font-mono text-[11px] font-bold text-[var(--info-text)] tabular-nums">
                        {unreadByFeature.visits.length} baru
                      </span>
                    )}
                  </div>
                  <p className="font-mono text-2xl font-bold text-[var(--text-primary)] tabular-nums mt-1">
                    {pendingVisitsCount}
                  </p>
                  <button
                    type="button"
                    onClick={() => selectTab('visits')}
                    className="mt-3 raw-link text-xs cursor-pointer"
                  >
                    Kelola Kunjungan &amp; Salur →
                  </button>
                </div>

                <div className="cprep-card p-5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-display text-xs uppercase tracking-wider text-[var(--text-muted)]">
                      Setoran Perumahan Menunggu
                    </p>
                    {(unreadByFeature.perumahan?.length ?? 0) > 0 && (
                      <span className="font-mono text-[11px] font-bold text-[var(--warn-text)] tabular-nums">
                        {unreadByFeature.perumahan.length} baru
                      </span>
                    )}
                  </div>
                  <p className="font-mono text-2xl font-bold text-[var(--warn-text)] tabular-nums mt-1">
                    {pendingHousingCount}
                  </p>
                  <button
                    type="button"
                    onClick={() => selectTab('perumahan')}
                    className="mt-3 raw-link text-xs cursor-pointer"
                  >
                    Verifikasi Setoran →
                  </button>
                </div>

                <div className="cprep-card p-5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-display text-xs uppercase tracking-wider text-[var(--text-muted)]">
                      Pekerja Menunggu Verifikasi
                    </p>
                    {(unreadByFeature.workers?.length ?? 0) > 0 && (
                      <span className="font-mono text-[11px] font-bold text-[var(--warn-text)] tabular-nums">
                        {unreadByFeature.workers.length} baru
                      </span>
                    )}
                  </div>
                  <p className="font-mono text-2xl font-bold text-[var(--accent-text)] tabular-nums mt-1">
                    {pendingWorkersCount}
                  </p>
                  <button
                    type="button"
                    onClick={() => selectTab('workers')}
                    className="mt-3 raw-link text-xs cursor-pointer"
                  >
                    Tinjau Data Pekerja →
                  </button>
                </div>

                <div className="cprep-card p-5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-display text-xs uppercase tracking-wider text-[var(--text-muted)]">
                      Saldo Kas Berjalan
                    </p>
                  </div>
                  <p className="font-mono text-2xl font-bold text-[var(--ok-text)] tabular-nums mt-1">
                    {formatRupiah(balance)}
                  </p>
                  <button
                    type="button"
                    onClick={() => selectTab('ledger')}
                    className="mt-3 raw-link text-xs cursor-pointer"
                  >
                    Buka Saldo &amp; Laporan →
                  </button>
                </div>
              </div>

              {/* Daily Operational Recap for Sekretaris */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="cprep-card p-5 sm:p-6 space-y-4">
                  <h2 className="font-display text-base sm:text-lg font-bold uppercase text-[var(--text-primary)]">
                    Rekap Harian &amp; Koordinasi Operasional
                  </h2>
                  <div className="divide-y-[2px] divide-[var(--border)] text-xs sm:text-sm">
                    <div className="py-2.5 flex items-center justify-between gap-2">
                      <span className="text-[var(--text-muted)]">
                        Transaksi Buku Kas Tercatat Hari Ini
                      </span>
                      <span className="font-mono font-bold text-[var(--text-primary)] tabular-nums">
                        {todayLedgerCount} entri
                      </span>
                    </div>
                    <div className="py-2.5 flex items-center justify-between gap-2">
                      <span className="text-[var(--text-muted)]">
                        Total Pekerja BSB Aktif
                      </span>
                      <span className="font-mono font-bold text-[var(--ok-text)] tabular-nums">
                        {activeWorkersCount} / {adminWorkers.length} orang
                      </span>
                    </div>
                    <div className="py-2.5 flex items-center justify-between gap-2">
                      <span className="text-[var(--text-muted)]">
                        Pesanan Pembeli Baru (Pantau)
                      </span>
                      <button
                        type="button"
                        onClick={() => selectTab('orders')}
                        className="font-mono font-bold text-[var(--accent-text)] tabular-nums raw-link cursor-pointer"
                      >
                        {pendingOrdersCount} pesanan →
                      </button>
                    </div>
                    <div className="py-2.5 flex items-center justify-between gap-2">
                      <span className="text-[var(--text-muted)]">
                        Pembayaran Menunggu Konfirmasi (Pantau)
                      </span>
                      <button
                        type="button"
                        onClick={() => selectTab('payments')}
                        className="font-mono font-bold text-[var(--warn-text)] tabular-nums raw-link cursor-pointer"
                      >
                        {awaitingPaymentsCount} transaksi →
                      </button>
                    </div>
                  </div>
                </div>

                <div className="cprep-card p-5 sm:p-6 space-y-4">
                  <h2 className="font-display text-base sm:text-lg font-bold uppercase text-[var(--text-primary)]">
                    Akses Cepat Tugas Sekretaris
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={() => selectTab('visits')}
                      className="p-3 cprep-surface-strong text-left hover:border-[var(--accent)] transition-colors cursor-pointer"
                    >
                      <span className="font-display text-xs uppercase font-bold text-[var(--text-primary)] block">
                        Kunjungan &amp; Salur
                      </span>
                      <span className="text-[11px] text-[var(--text-muted)]">
                        Konfirmasi tamu &amp; catat penyaluran
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => selectTab('perumahan')}
                      className="p-3 cprep-surface-strong text-left hover:border-[var(--accent)] transition-colors cursor-pointer"
                    >
                      <span className="font-display text-xs uppercase font-bold text-[var(--text-primary)] block">
                        Setoran Perumahan
                      </span>
                      <span className="text-[11px] text-[var(--text-muted)]">
                        Timbang aktual &amp; verifikasi BSU
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => selectTab('workers')}
                      className="p-3 cprep-surface-strong text-left hover:border-[var(--accent)] transition-colors cursor-pointer"
                    >
                      <span className="font-display text-xs uppercase font-bold text-[var(--text-primary)] block">
                        Data Pekerja BSB
                      </span>
                      <span className="text-[11px] text-[var(--text-muted)]">
                        Verifikasi form mandiri &amp; biodata
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => selectTab('production')}
                      className="p-3 cprep-surface-strong text-left hover:border-[var(--accent)] transition-colors cursor-pointer"
                    >
                      <span className="font-display text-xs uppercase font-bold text-[var(--text-primary)] block">
                        Pantau Bahan Baku
                      </span>
                      <span className="text-[11px] text-[var(--text-muted)]">
                        Mode baca stok &amp; batch FASPOL
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Admin Ringkasan (Unchanged Admin Overview + Workers quick access) */}
          {!isSecretary && activeTab === 'overview' && (
            <div className="space-y-6">
              {needsInitialSeed && (
                <div className="p-5 ds-status-warn flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display text-base sm:text-lg uppercase">
                      Basis Data Cloud Belum Berisi Data Awal
                    </h2>
                    <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
                      Klik tombol di samping untuk mengisi katalog Petasol, unit
                      FASPOL, daftar mitra, bahan baku awal, setoran perumahan,
                      dan buku kas ke Firestore.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={seeding}
                    onClick={async () => {
                      setSeeding(true);
                      try {
                        await seedDatabase();
                      } finally {
                        setSeeding(false);
                      }
                    }}
                    className="px-4 py-2 cprep-btn-primary text-xs cursor-pointer whitespace-nowrap"
                  >
                    {seeding ? 'Menyimpan...' : 'Muat Data Awal Sekarang'}
                  </button>
                </div>
              )}

              {/* KPI Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="cprep-card p-5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-display text-xs uppercase tracking-wider text-[var(--text-muted)]">
                      Pesanan Perlu Diproses
                    </p>
                    {(unreadByFeature.orders?.length ?? 0) > 0 && (
                      <span className="font-mono text-[11px] font-bold text-[var(--accent-text)] tabular-nums">
                        {unreadByFeature.orders.length} baru
                      </span>
                    )}
                  </div>
                  <p className="font-mono text-2xl font-bold text-[var(--text-primary)] tabular-nums mt-1">
                    {pendingOrdersCount}
                  </p>
                  <button
                    type="button"
                    onClick={() => selectTab('orders')}
                    className="mt-3 raw-link text-xs cursor-pointer"
                  >
                    Kelola Pesanan →
                  </button>
                </div>

                <div className="cprep-card p-5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-display text-xs uppercase tracking-wider text-[var(--text-muted)]">
                      Setoran Perumahan Menunggu
                    </p>
                    {(unreadByFeature.perumahan?.length ?? 0) > 0 && (
                      <span className="font-mono text-[11px] font-bold text-[var(--warn-text)] tabular-nums">
                        {unreadByFeature.perumahan.length} baru
                      </span>
                    )}
                  </div>
                  <p className="font-mono text-2xl font-bold text-[var(--warn-text)] tabular-nums mt-1">
                    {pendingHousingCount}
                  </p>
                  <button
                    type="button"
                    onClick={() => selectTab('perumahan')}
                    className="mt-3 raw-link text-xs cursor-pointer"
                  >
                    Verifikasi Setoran →
                  </button>
                </div>

                <div className="cprep-card p-5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-display text-xs uppercase tracking-wider text-[var(--text-muted)]">
                      Booking Kunjungan Baru
                    </p>
                    {(unreadByFeature.visits?.length ?? 0) > 0 && (
                      <span className="font-mono text-[11px] font-bold text-[var(--info-text)] tabular-nums">
                        {unreadByFeature.visits.length} baru
                      </span>
                    )}
                  </div>
                  <p className="font-mono text-2xl font-bold text-[var(--text-primary)] tabular-nums mt-1">
                    {pendingVisitsCount}
                  </p>
                  <button
                    type="button"
                    onClick={() => selectTab('visits')}
                    className="mt-3 raw-link text-xs cursor-pointer"
                  >
                    Tinjau Jadwal →
                  </button>
                </div>

                <div className="cprep-card p-5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-display text-xs uppercase tracking-wider text-[var(--text-muted)]">
                      Saldo Kas Berjalan
                    </p>
                    {(unreadByFeature.ledger?.length ?? 0) > 0 && (
                      <span className="font-mono text-[11px] font-bold text-[var(--ok-text)] tabular-nums">
                        {unreadByFeature.ledger.length} baru
                      </span>
                    )}
                  </div>
                  <p className="font-mono text-2xl font-bold text-[var(--ok-text)] tabular-nums mt-1">
                    {formatRupiah(balance)}
                  </p>
                  <button
                    type="button"
                    onClick={() => selectTab('ledger')}
                    className="mt-3 raw-link text-xs cursor-pointer"
                  >
                    Buka Buku Kas →
                  </button>
                </div>
              </div>

              {/* Embedded Statistika Penjualan & Pembelian */}
              <SalesPurchaseStats
                orders={adminOrders}
                ledger={adminLedger}
                rawStocks={adminRawStocks}
                batches={adminBatches}
                cloudLoaded={adminLoaded}
                compact
              />

              {/* Quick Product Stock Overview */}
              <div className="cprep-card overflow-hidden">
                <div className="px-6 py-4 border-b-[3px] border-[var(--border)] flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2 min-w-0">
                    <Boxes className="w-4 h-4 text-[var(--text-primary)] shrink-0" />
                    <h2 className="font-display text-base sm:text-lg font-bold uppercase text-[var(--text-primary)] truncate">
                      Ringkasan Stok Produk Siap Jual (Total Produksi:{' '}
                      <span className="font-mono tabular-nums text-[var(--ok-text)]">
                        {metrics.petasolProducedLiters.toLocaleString('id-ID')} L
                      </span>
                      )
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => selectTab('products')}
                    className="raw-link text-xs cursor-pointer whitespace-nowrap shrink-0"
                  >
                    Kelola Produk
                  </button>
                </div>
                <div className="divide-y-[2px] divide-[var(--border)]">
                  {adminProducts.map((p) => (
                    <div
                      key={p.id}
                      className="px-6 py-3 flex items-center justify-between gap-4 text-xs sm:text-sm"
                    >
                      <span className="text-[var(--text-primary)] font-medium truncate">
                        {p.name}
                      </span>
                      <span className="font-mono text-xs font-bold text-[var(--accent-text)] tabular-nums shrink-0">
                        {p.stock} {p.unit}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {!isSecretary && activeTab === 'hero' && (
            <HeroSlidesManager
              slides={adminHeroSlides}
              onSaveSlides={saveHeroSlides}
              onResetSlides={resetHeroSlides}
              onPreviewHome={() => router.push('/')}
            />
          )}

          {!isSecretary && activeTab === 'products' && (
            <ProductPriceManager
              products={adminProducts}
              staffRole={userProfile.role}
              onSaveProduct={saveProduct}
              onDeleteProduct={deleteProduct}
            />
          )}

          {activeTab === 'production' && (
            <RawStockProduction
              rawStocks={adminRawStocks}
              batches={adminBatches}
              products={adminProducts}
              operatorDisplayName={userProfile.displayName}
              readOnly={isSecretary}
              onAddRawStock={addRawStock}
              onAddProductionBatch={addProductionBatch}
            />
          )}

          {!isSecretary && activeTab === 'iot' && (
            <IoTMonitorPanel
              devices={adminIotDevices}
              checks={adminEquipmentChecks}
              batches={adminBatches}
              operatorDisplayName={userProfile.displayName}
              onRecordCheck={recordEquipmentCheck}
              onPollDevice={pollIotDeviceTelemetry}
              onRegisterDevice={registerIotDevice}
              onUpdateDeviceConnection={updateIotDeviceConnection}
              onApplyHardwareTelemetry={applyHardwareTelemetry}
            />
          )}

          {activeTab === 'orders' && (
            <OrderDispatchPanel
              orders={adminOrders}
              readOnly={isSecretary}
              onUpdateOrderStatus={updateOrderStatus}
              onConfirmOrderPayment={
                isSecretary ? undefined : confirmOrderPayment
              }
            />
          )}

          {activeTab === 'perumahan' && (
            <HousingDepositsPanel
              deposits={adminHousingDeposits}
              portalUsers={portalUsers}
              onVerifyDeposit={verifyHousingDeposit}
              onUpdatePaymentStatus={updateHousingIncentiveStatus}
              onPayIncentive={isSecretary ? undefined : payHousingIncentive}
            />
          )}

          {activeTab === 'payments' && (
            <AdminPaymentsPanel
              orders={adminOrders}
              deposits={adminHousingDeposits}
              payments={adminPayments}
              portalUsers={portalUsers}
              readOnly={isSecretary}
              onConfirmOrderPayment={confirmOrderPayment}
              onCreatePayment={createPaymentTransaction}
              onConfirmPayment={confirmPaymentTransaction}
              onPayHousingIncentive={payHousingIncentive}
              paymentConfig={paymentConfig}
              onUpdatePaymentConfig={updatePaymentConfig}
              onResetPaymentConfig={resetPaymentConfig}
            />
          )}

          {activeTab === 'visits' && (
            <DistributionVisits
              visits={adminVisits}
              distributions={adminDistributions}
              products={adminProducts}
              recorderName={userProfile.displayName}
              onUpdateVisitStatus={updateVisitStatus}
              onAddDistribution={addDistribution}
            />
          )}

          {activeTab === 'ledger' && (
            <LedgerReports
              ledger={adminLedger}
              orders={adminOrders}
              batches={adminBatches}
              visits={adminVisits}
              recorderName={userProfile.displayName}
              onAddLedgerEntry={addLedgerEntry}
            />
          )}

          {activeTab === 'directory' && (
            <AdminPortalDirectory
              users={portalUsers}
              partners={partners}
              workersCount={adminWorkers.length}
              pendingWorkersCount={pendingWorkersCount}
              onOpenWorkersTab={() => selectTab('workers')}
            />
          )}

          {activeTab === 'workers' && (
            <WorkersManagerPanel
              workers={adminWorkers}
              staffRole={userProfile.role}
              onCreateWorker={createWorkerStaff}
              onUpdateWorker={updateWorkerStaff}
              onVerifyWorker={verifyWorkerStaff}
              onDeleteWorker={isSecretary ? undefined : deleteWorkerAdmin}
              onOpenPublicForm={() => router.push('/form-pekerja-bsb?from=staff')}
            />
          )}

          {activeTab === 'profile' && (
            <ProfileAccountPanel
              profile={userProfile}
              onUpdateProfile={updateCurrentProfile}
              onChangePassword={changeCurrentPassword}
              onResetDemoData={isSecretary ? undefined : resetDemoData}
            />
          )}
        </main>
      </div>
    </div>
  );
}

