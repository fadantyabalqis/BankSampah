'use client';

import {
  BSB_COORDS,
  BSB_PAYMENT_CHANNELS,
  DEMO_BUYER_INITIAL_ORDERS,
  HOUSING_MATERIAL_RATES,
  INITIAL_EQUIPMENT_CHECKS,
  INITIAL_HERO_SLIDES,
  INITIAL_HOUSING_DEPOSITS,
  INITIAL_IOT_DEVICES,
  INITIAL_LEDGER_ENTRIES,
  INITIAL_PARTNERS,
  INITIAL_PAYMENT_TRANSACTIONS,
  INITIAL_PRODUCTION_BATCHES,
  INITIAL_PRODUCTS,
  INITIAL_RAW_STOCKS,
  INITIAL_SITE_METRICS,
  PAYMENT_METHOD_LABEL,
} from '../data/bsbInitialData';
import type {
  BsbWorker,
  Distribution,
  EquipmentStatus,
  FinancialLedgerEntry,
  GeoCoordinates,
  HeroSlide,
  HousingDeposit,
  IncentivePaymentStatus,
  IoTConnectionMode,
  IoTConnectionStatus,
  IoTDeviceTelemetry,
  MaterialType,
  Order,
  OrderStatus,
  Partner,
  PaymentChannelSettings,
  PaymentDirection,
  PaymentMethod,
  PaymentTransaction,
  Product,
  ProductionBatch,
  ProductionEquipmentCheck,
  RawMaterialStock,
  SiteMetric,
  UserProfile,
  UserRole,
  VisitBooking,
  VisitStatus,
  WorkerVerificationStatus,
  WorkerWorkStatus,
} from '../types/bsb';
import { clampToBanjarnegara } from './banjarnegaraGeoJson';
import { clearAllFeatureNotificationsStorage } from './featureNotifications';
import {
  evaluateEquipmentAlert,
  generateCode,
  getDateISO,
  normalizePhoneDigits,
} from './validators';

export const MOCK_DB_STORAGE_KEY = 'bsb_mock_db_v1';
export const MOCK_ACCOUNTS_STORAGE_KEY = 'bsb_mock_accounts_v1';
export const MOCK_SESSION_STORAGE_KEY = 'bsb_mock_session_uid_v1';
export const MOCK_STORE_EVENT = 'bsb-mock-store-updated';

export interface MockAccountRecord {
  profile: UserProfile;
  passwordDigest: string;
}

export interface MockDatabaseSnapshot {
  products: Product[];
  partners: Partner[];
  metrics: SiteMetric;
  orders: Order[];
  visits: VisitBooking[];
  rawStocks: RawMaterialStock[];
  batches: ProductionBatch[];
  distributions: Distribution[];
  ledger: FinancialLedgerEntry[];
  housingDeposits: HousingDeposit[];
  payments: PaymentTransaction[];
  paymentConfig: PaymentChannelSettings;
  iotDevices: IoTDeviceTelemetry[];
  equipmentChecks: ProductionEquipmentCheck[];
  heroSlides: HeroSlide[];
  workers: BsbWorker[];
}

export interface VerifyHousingDepositInput {
  nextStatus: 'dijemput_diterima' | 'tertimbang_tercatat';
  verifiedWeightKg?: number;
  actualUnitPriceRp?: number;
  actualValueRp?: number;
  incentivePaymentStatus?: IncentivePaymentStatus;
  adminNotes: string;
}

export interface UpdateProfilePayload {
  displayName: string;
  email: string;
  picName?: string;
  phone?: string;
  address?: string;
  bankAccountInfo?: string;
  coordinates?: GeoCoordinates;
}

function hashLocalPassword(password: string, uid: string): string {
  const input = `bsb-local-v1:${uid}:${password}`;
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i += 1) {
    const ch = input.charCodeAt(i);
    h1 ^= ch;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= ch + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  return `${(h1 >>> 0).toString(16).padStart(8, '0')}${(h2 >>> 0).toString(16).padStart(8, '0')}`;
}

export const DEMO_QUICK_ACCOUNTS: {
  role: UserRole;
  uid: string;
  label: string;
  email: string;
  passwordHint: string;
  description: string;
}[] = [
  {
    role: 'admin',
    uid: 'mock-admin-kasilib',
    label: 'Admin Utama BSB',
    email: 'admin@bsb.id',
    passwordHint: 'bsbadmin123',
    description: 'Akses penuh produk, FASPOL, pesanan, setoran perumahan, pembayaran & kas',
  },
  {
    role: 'sekretaris',
    uid: 'mock-sekretaris-kasilib',
    label: 'Sekretaris BSB',
    email: 'sekretaris@bsb.id',
    passwordHint: 'bsbstaf123',
    description:
      'Administrasi kunjungan & salur, setoran perumahan, buku kas & laporan, akun & mitra, data pekerja, serta mode pantau pesanan/pembayaran/bahan baku',
  },
  {
    role: 'perumahan',
    uid: 'demo-perumahan-kasilib',
    label: 'Pengurus Perumahan (BSU)',
    email: 'bsu.griyaasri@bsb.id',
    passwordHint: 'perumahan123',
    description: 'Catat pemilahan plastik warga & ajukan setor/jemput ke BSB Kasilib',
  },
  {
    role: 'pembeli',
    uid: 'demo-buyer-wanadadi',
    label: 'Pembeli (Poktan Wanadadi)',
    email: 'poktan.uji@bsb.id',
    passwordHint: 'pembeli123',
    description: 'Pesan Petasol & produk turunan, pilih titik Banjarnegara & metode bayar',
  },
];

function buildDefaultAccounts(): MockAccountRecord[] {
  return [
    {
      profile: {
        uid: 'mock-admin-kasilib',
        displayName: 'Admin Utama BSB Kasilib',
        email: 'admin@bsb.id',
        picName: 'H. Ahmad Fauzi',
        phone: '08112625111',
        address: 'Workshop BSB Desa Kasilib, Kec. Wanadadi, Kab. Banjarnegara',
        coordinates: { lat: BSB_COORDS.lat, lng: BSB_COORDS.lng },
        role: 'admin',
      },
      passwordDigest: hashLocalPassword('bsbadmin123', 'mock-admin-kasilib'),
    },
    {
      profile: {
        uid: 'mock-sekretaris-kasilib',
        displayName: 'Sekretaris Operasional BSB',
        email: 'sekretaris@bsb.id',
        picName: 'Siti Aminah',
        phone: '081226003344',
        address: 'Kantor Administrasi BSB, Desa Kasilib, Kec. Wanadadi, Kab. Banjarnegara',
        coordinates: { lat: BSB_COORDS.lat, lng: BSB_COORDS.lng },
        role: 'sekretaris',
      },
      passwordDigest: hashLocalPassword('bsbstaf123', 'mock-sekretaris-kasilib'),
    },
    {
      profile: {
        uid: 'demo-perumahan-kasilib',
        displayName: 'BSU Griya Asri Kasilib',
        email: 'bsu.griyaasri@bsb.id',
        picName: 'Ibu Ratna Dewi',
        phone: '081229901122',
        address: 'Perumahan Griya Asri Blok C-12, Desa Kasilib, Wanadadi, Banjarnegara',
        bankAccountInfo: 'Bank Jateng · 3-014-55210-8 a.n. BSU Griya Asri Kasilib',
        coordinates: { lat: -7.3912, lng: 109.6225 },
        role: 'perumahan',
      },
      passwordDigest: hashLocalPassword('perumahan123', 'demo-perumahan-kasilib'),
    },
    {
      profile: {
        uid: 'demo-buyer-wanadadi',
        displayName: 'Kelompok Tani Karya Makmur',
        email: 'poktan.uji@bsb.id',
        picName: 'Bapak Slamet Riyadi',
        phone: '081234567890',
        address: 'Dusun Krajan RT 02/03, Kec. Wanadadi, Kab. Banjarnegara',
        coordinates: { lat: -7.386, lng: 109.633 },
        role: 'pembeli',
      },
      passwordDigest: hashLocalPassword('pembeli123', 'demo-buyer-wanadadi'),
    },
  ];
}

const INITIAL_VISITS: VisitBooking[] = [
  {
    id: 'visit-seed-1',
    ticketCode: 'BSB-VIS-8812SM',
    picName: 'Drs. Hendra Wijaya',
    institutionName: 'SMKN 1 Wanadadi Banjarnegara',
    institutionEmail: 'humas@smkn1wanadadi.sch.id',
    whatsapp: '081327788990',
    visitDate: getDateISO(5),
    participantCount: 40,
    purpose: 'Kunjungan edukasi pemilahan plastik PP/HDPE dan pengamatan reaktor FASPOL.',
    status: 'menunggu',
    createdAt: new Date().toISOString(),
  },
];

const INITIAL_DISTRIBUTIONS: Distribution[] = [
  {
    id: 'dist-seed-1',
    productId: 'prod-petasol-liter',
    productName: 'Petasol Curah Pertanian & Nelayan (Per Liter)',
    recipientName: 'Poktan Subur Makmur Banjarmangu',
    recipientType: 'petani',
    quantity: 120,
    unit: 'liter',
    destinationAddress: 'Desa Banjarmangu RT 03/01, Kec. Banjarmangu, Banjarnegara',
    notes: 'Penyaluran subsidi program irigasi pompa air petani.',
    recordedBy: 'Sekretaris Operasional BSB',
    createdAt: new Date().toISOString(),
  },
];

const INITIAL_WORKERS: BsbWorker[] = [
  {
    id: 'wrk-seed-1',
    workerCode: 'BSB-PKJ-4102AB',
    fullName: 'Teguh Santoso',
    position: 'Operator Reaktor FASPOL',
    phone: '081227441100',
    address: 'Desa Kasilib RT 03/02, Kec. Wanadadi, Kab. Banjarnegara',
    joinDate: '2024-03-12',
    workStatus: 'aktif',
    verificationStatus: 'terverifikasi',
    emergencyContactName: 'Siti Rahayu (Istri)',
    emergencyContactPhone: '081327449988',
    notes: 'Penanggung jawab shift pagi unit FASPOL-01.',
    submissionSource: 'manual_staf',
    verifiedBy: 'Admin Utama BSB Kasilib',
    verifiedAt: new Date(Date.now() - 86400000 * 30).toISOString(),
    createdAt: new Date(Date.now() - 86400000 * 30).toISOString(),
  },
  {
    id: 'wrk-seed-2',
    workerCode: 'BSB-PKJ-5209CD',
    fullName: 'Rina Kusuma',
    position: 'Pemilahan & Sortir Plastik',
    phone: '085226778812',
    address: 'Desa Tapen RT 01/04, Kec. Wanadadi, Kab. Banjarnegara',
    joinDate: '2024-08-05',
    workStatus: 'aktif',
    verificationStatus: 'terverifikasi',
    emergencyContactName: 'Bambang Kusuma (Ayah)',
    emergencyContactPhone: '085226778801',
    notes: 'Koordinator sortir plastik PP/HDPE dari unit perumahan.',
    submissionSource: 'manual_staf',
    verifiedBy: 'Sekretaris Operasional BSB',
    verifiedAt: new Date(Date.now() - 86400000 * 14).toISOString(),
    createdAt: new Date(Date.now() - 86400000 * 14).toISOString(),
  },
  {
    id: 'wrk-seed-3',
    workerCode: 'BSB-PKJ-7731EF',
    fullName: 'Bagas Pratama',
    position: 'Logistik & Kurir Armada',
    phone: '081903445566',
    address: 'Kelurahan Kutabanjarnegara, Kec. Banjarnegara',
    joinDate: getDateISO(0),
    workStatus: 'aktif',
    verificationStatus: 'menunggu_verifikasi',
    emergencyContactName: 'Yulianti (Ibu)',
    emergencyContactPhone: '081903445500',
    notes: 'Mengisi data mandiri untuk driver armada jemput BSU.',
    submissionSource: 'form_mandiri',
    createdAt: new Date(Date.now() - 3600000 * 3).toISOString(),
  },
];

function buildDefaultDatabase(): MockDatabaseSnapshot {
  return {
    products: INITIAL_PRODUCTS.map((p) => ({ ...p })),
    partners: INITIAL_PARTNERS.map((p) => ({ ...p })),
    metrics: { ...INITIAL_SITE_METRICS },
    orders: DEMO_BUYER_INITIAL_ORDERS.map((o) => ({
      ...o,
      items: o.items.map((i) => ({ ...i })),
      createdAt: o.createdAt ?? new Date().toISOString(),
    })),
    visits: INITIAL_VISITS.map((v) => ({ ...v })),
    rawStocks: INITIAL_RAW_STOCKS.map((r) => ({ ...r })),
    batches: INITIAL_PRODUCTION_BATCHES.map((b) => ({ ...b })),
    distributions: INITIAL_DISTRIBUTIONS.map((d) => ({ ...d })),
    ledger: INITIAL_LEDGER_ENTRIES.map((l) => ({ ...l })),
    housingDeposits: INITIAL_HOUSING_DEPOSITS.map((h) => ({ ...h })),
    payments: INITIAL_PAYMENT_TRANSACTIONS.map((p) => ({ ...p })),
    paymentConfig: { ...BSB_PAYMENT_CHANNELS },
    iotDevices: INITIAL_IOT_DEVICES.map((d) => ({ ...d })),
    equipmentChecks: INITIAL_EQUIPMENT_CHECKS.map((c) => ({ ...c })),
    heroSlides: INITIAL_HERO_SLIDES.map((s) => ({ ...s })),
    workers: INITIAL_WORKERS.map((w) => ({ ...w })),
  };
}

function createId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${Date.now()}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function notifyMockStoreChanged(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(MOCK_STORE_EVENT));
  }
}

function readLocalAccounts(): MockAccountRecord[] {
  if (typeof window === 'undefined') return buildDefaultAccounts();
  try {
    const raw = window.localStorage.getItem(MOCK_ACCOUNTS_STORAGE_KEY);
    if (!raw) {
      const defaults = buildDefaultAccounts();
      window.localStorage.setItem(MOCK_ACCOUNTS_STORAGE_KEY, JSON.stringify(defaults));
      return defaults;
    }
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed as MockAccountRecord[];
    }
  } catch {
    // Fallback to defaults if corrupted
  }
  const defaults = buildDefaultAccounts();
  try {
    window.localStorage.setItem(MOCK_ACCOUNTS_STORAGE_KEY, JSON.stringify(defaults));
  } catch {
    // Ignore storage error
  }
  return defaults;
}

function writeLocalAccounts(accounts: MockAccountRecord[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MOCK_ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts));
  } catch {
    // Ignore quota issues cleanly
  }
  notifyMockStoreChanged();
}

export function readMockDatabase(): MockDatabaseSnapshot {
  if (typeof window === 'undefined') return buildDefaultDatabase();
  try {
    const raw = window.localStorage.getItem(MOCK_DB_STORAGE_KEY);
    if (!raw) {
      const defaults = buildDefaultDatabase();
      window.localStorage.setItem(MOCK_DB_STORAGE_KEY, JSON.stringify(defaults));
      return defaults;
    }
    const parsed = JSON.parse(raw) as Partial<MockDatabaseSnapshot>;
    const defaults = buildDefaultDatabase();
    return {
      products: Array.isArray(parsed.products) ? parsed.products : defaults.products,
      partners: Array.isArray(parsed.partners) ? parsed.partners : defaults.partners,
      metrics: parsed.metrics ?? defaults.metrics,
      orders: Array.isArray(parsed.orders)
        ? parsed.orders.map((o) => ({
            ...o,
            paymentMethod: o.paymentMethod ?? 'cod',
          }))
        : defaults.orders,
      visits: Array.isArray(parsed.visits) ? parsed.visits : defaults.visits,
      rawStocks: Array.isArray(parsed.rawStocks) ? parsed.rawStocks : defaults.rawStocks,
      batches: Array.isArray(parsed.batches) ? parsed.batches : defaults.batches,
      distributions: Array.isArray(parsed.distributions)
        ? parsed.distributions
        : defaults.distributions,
      ledger: Array.isArray(parsed.ledger) ? parsed.ledger : defaults.ledger,
      housingDeposits: Array.isArray(parsed.housingDeposits)
        ? parsed.housingDeposits
        : defaults.housingDeposits,
      payments: Array.isArray(parsed.payments) ? parsed.payments : defaults.payments,
      paymentConfig: parsed.paymentConfig
        ? { ...BSB_PAYMENT_CHANNELS, ...parsed.paymentConfig }
        : { ...BSB_PAYMENT_CHANNELS },
      iotDevices: Array.isArray(parsed.iotDevices)
        ? parsed.iotDevices.map((d) => ({
            ...d,
            connectionMode: d.connectionMode ?? 'http_push',
            connectionStatus: d.connectionStatus ?? 'terhubung',
            deviceToken:
              d.deviceToken ??
              `bsb-iot-${d.deviceCode.toLowerCase().replace(/[^a-z0-9]/g, '')}-uji`,
            pollIntervalSec: d.pollIntervalSec ?? 4,
            lastPayloadSource: d.lastPayloadSource ?? 'hardware_api',
          }))
        : defaults.iotDevices,
      equipmentChecks: Array.isArray(parsed.equipmentChecks)
        ? parsed.equipmentChecks
        : defaults.equipmentChecks,
      heroSlides:
        Array.isArray(parsed.heroSlides) && parsed.heroSlides.length > 0
          ? [...parsed.heroSlides].sort((a, b) => a.order - b.order)
          : defaults.heroSlides,
      workers: Array.isArray(parsed.workers) ? parsed.workers : defaults.workers,
    };
  } catch {
    return buildDefaultDatabase();
  }
}

function writeMockDatabase(dbSnap: MockDatabaseSnapshot): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MOCK_DB_STORAGE_KEY, JSON.stringify(dbSnap));
  } catch {
    // Ignore storage quota issues cleanly
  }
  notifyMockStoreChanged();
}

export function getActiveSessionProfile(): UserProfile | null {
  if (typeof window === 'undefined') return null;
  try {
    const uid = window.localStorage.getItem(MOCK_SESSION_STORAGE_KEY);
    if (!uid) return null;
    const accounts = readLocalAccounts();
    return accounts.find((a) => a.profile.uid === uid)?.profile ?? null;
  } catch {
    return null;
  }
}

export function getSafePortalUsers(): UserProfile[] {
  return readLocalAccounts().map((a) => ({ ...a.profile }));
}

export function setActiveSessionUid(uid: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (!uid) {
      window.localStorage.removeItem(MOCK_SESSION_STORAGE_KEY);
    } else {
      window.localStorage.setItem(MOCK_SESSION_STORAGE_KEY, uid);
    }
  } catch {
    // Ignore storage error
  }
  notifyMockStoreChanged();
}

export function loginQuickAccount(role: UserRole): UserProfile {
  const accounts = readLocalAccounts();
  const match =
    accounts.find((a) => a.profile.role === role) ??
    buildDefaultAccounts().find((a) => a.profile.role === role)!;
  setActiveSessionUid(match.profile.uid);
  return match.profile;
}

export function loginWithMockCredentials(
  email: string,
  password: string,
): UserProfile {
  const cleanEmail = email.trim().toLowerCase();
  const accounts = readLocalAccounts();
  const match = accounts.find(
    (a) => a.profile.email.toLowerCase() === cleanEmail,
  );
  if (!match) {
    throw new Error(
      `Email "${cleanEmail}" belum terdaftar di daftar akun uji coba.`,
    );
  }
  const digest = hashLocalPassword(password, match.profile.uid);
  if (digest !== match.passwordDigest) {
    throw new Error('Password uji coba tidak sesuai. Periksa kembali password Anda.');
  }
  setActiveSessionUid(match.profile.uid);
  return match.profile;
}

export function registerMockAccount(payload: {
  displayName: string;
  email: string;
  password: string;
  role: 'pembeli' | 'perumahan';
  phone?: string;
  address?: string;
}): UserProfile {
  const cleanEmail = payload.email.trim().toLowerCase();
  const accounts = readLocalAccounts();
  if (accounts.some((a) => a.profile.email.toLowerCase() === cleanEmail)) {
    throw new Error('Email ini sudah digunakan oleh akun uji coba lain.');
  }
  const uid = createId(payload.role === 'perumahan' ? 'mock-prh' : 'mock-buy');
  const profile: UserProfile = {
    uid,
    displayName: payload.displayName,
    email: cleanEmail,
    picName: payload.role === 'perumahan' ? payload.displayName : undefined,
    phone: payload.phone ?? '',
    address: payload.address ?? 'Kab. Banjarnegara, Jawa Tengah',
    coordinates: { lat: BSB_COORDS.lat, lng: BSB_COORDS.lng },
    role: payload.role,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  const next: MockAccountRecord[] = [
    ...accounts,
    {
      profile,
      passwordDigest: hashLocalPassword(payload.password, uid),
    },
  ];
  writeLocalAccounts(next);
  setActiveSessionUid(uid);
  return profile;
}

export function updateMockProfile(
  uid: string,
  payload: UpdateProfilePayload,
): UserProfile {
  const accounts = readLocalAccounts();
  const idx = accounts.findIndex((a) => a.profile.uid === uid);
  if (idx === -1) {
    throw new Error('Akun aktif tidak ditemukan.');
  }
  const cleanEmail = payload.email.trim().toLowerCase();
  const duplicateEmail = accounts.some(
    (a) => a.profile.uid !== uid && a.profile.email.toLowerCase() === cleanEmail,
  );
  if (duplicateEmail) {
    throw new Error('Email sudah digunakan akun lain.');
  }

  const existing = accounts[idx].profile;
  const nextCoords = payload.coordinates
    ? clampToBanjarnegara(payload.coordinates.lat, payload.coordinates.lng)
    : existing.coordinates;

  const updated: UserProfile = {
    ...existing,
    displayName: payload.displayName,
    email: cleanEmail,
    picName: payload.picName !== undefined ? payload.picName : existing.picName,
    phone: payload.phone !== undefined ? payload.phone : existing.phone,
    address: payload.address !== undefined ? payload.address : existing.address,
    bankAccountInfo:
      payload.bankAccountInfo !== undefined
        ? payload.bankAccountInfo
        : existing.bankAccountInfo,
    coordinates: nextCoords,
    updatedAt: new Date().toISOString(),
  };

  const nextAccounts = [...accounts];
  nextAccounts[idx] = { ...accounts[idx], profile: updated };
  writeLocalAccounts(nextAccounts);
  return updated;
}

export function changeMockPassword(
  uid: string,
  currentPassword: string,
  newPassword: string,
): void {
  const accounts = readLocalAccounts();
  const idx = accounts.findIndex((a) => a.profile.uid === uid);
  if (idx === -1) {
    throw new Error('Akun aktif tidak ditemukan.');
  }
  const currDigest = hashLocalPassword(currentPassword, uid);
  if (currDigest !== accounts[idx].passwordDigest) {
    throw new Error('Password saat ini tidak cocok.');
  }
  const nextAccounts = [...accounts];
  nextAccounts[idx] = {
    ...accounts[idx],
    passwordDigest: hashLocalPassword(newPassword, uid),
  };
  writeLocalAccounts(nextAccounts);
}

export function resetAllMockData(): {
  db: MockDatabaseSnapshot;
  activeProfile: UserProfile | null;
} {
  const defaultAccounts = buildDefaultAccounts();
  const defaultDb = buildDefaultDatabase();
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(
      MOCK_ACCOUNTS_STORAGE_KEY,
      JSON.stringify(defaultAccounts),
    );
    window.localStorage.setItem(MOCK_DB_STORAGE_KEY, JSON.stringify(defaultDb));
    clearAllFeatureNotificationsStorage();
  }
  const activeProfile = getActiveSessionProfile();
  notifyMockStoreChanged();
  return { db: defaultDb, activeProfile };
}

/* ==================== BUSINESS MUTATIONS ==================== */

export function mockSubmitVisitBooking(
  payload: Omit<VisitBooking, 'id' | 'status' | 'createdAt' | 'updatedAt'>,
): VisitBooking {
  const dbSnap = readMockDatabase();
  const newVisit: VisitBooking = {
    id: createId('vis'),
    ...payload,
    status: 'menunggu',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  writeMockDatabase({
    ...dbSnap,
    visits: [newVisit, ...dbSnap.visits],
  });
  return newVisit;
}

export function mockCreateBuyerOrder(
  orderInput: Omit<Order, 'id' | 'createdAt' | 'updatedAt'>,
): Order {
  const dbSnap = readMockDatabase();
  const nextProducts = [...dbSnap.products];
  const nowIso = new Date().toISOString();
  for (const item of orderInput.items) {
    const pIdx = nextProducts.findIndex((p) => p.id === item.productId);
    const prod = pIdx >= 0 ? nextProducts[pIdx] : undefined;
    if (!prod || !prod.isActive) {
      throw new Error(`Produk "${item.productName}" tidak tersedia atau nonaktif.`);
    }
    if (prod.stock < item.quantity) {
      throw new Error(
        `Stok "${item.productName}" tersisa ${prod.stock} ${prod.unit}. Kurangi jumlah pesanan Anda.`,
      );
    }
    nextProducts[pIdx] = {
      ...prod,
      stock: Math.max(prod.stock - item.quantity, 0),
      updatedAt: nowIso,
    };
  }
  const clamped = clampToBanjarnegara(
    orderInput.deliveryLat,
    orderInput.deliveryLng,
  );
  const created: Order = {
    id: createId('ord'),
    ...orderInput,
    deliveryLat: clamped.lat,
    deliveryLng: clamped.lng,
    paymentMethod: orderInput.paymentMethod ?? 'cod',
    paymentStatus: 'menunggu_verifikasi',
    paidAt: orderInput.paymentMethod !== 'cod' && orderInput.paymentDetail ? nowIso : undefined,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  const newPayment: PaymentTransaction = {
    id: createId('pay'),
    paymentCode: generateCode('BSB-PAY'),
    direction: 'pembeli_ke_bsb',
    payerId: orderInput.buyerId,
    payerName: orderInput.buyerName,
    recipientId: 'bsb-kasilib',
    recipientName: 'Bank Sampah Banjarnegara (BSB Kasilib)',
    relatedType: 'order',
    relatedId: created.id,
    relatedCode: created.orderCode,
    description: `Pembayaran pesanan ${created.orderCode} (${created.items.map((i) => `${i.productName} × ${i.quantity}`).join(', ')})`,
    amount: created.totalAmount,
    method: created.paymentMethod,
    accountInfo: orderInput.paymentDetail,
    referenceNumber: orderInput.paymentReference,
    status:
      created.paymentMethod === 'cod'
        ? 'menunggu_pembayaran'
        : orderInput.paymentDetail || orderInput.paymentReference
          ? 'menunggu_konfirmasi'
          : 'menunggu_pembayaran',
    createdAt: nowIso,
    updatedAt: nowIso,
    paidAt: created.paidAt,
  };
  writeMockDatabase({
    ...dbSnap,
    products: nextProducts,
    orders: [created, ...dbSnap.orders],
    payments: [newPayment, ...dbSnap.payments],
  });
  return created;
}

export function mockCancelBuyerOrder(orderId: string): void {
  const dbSnap = readMockDatabase();
  const target = dbSnap.orders.find((o) => o.id === orderId);
  if (!target) {
    throw new Error('Pesanan tidak ditemukan.');
  }
  if (target.status !== 'pesan') {
    throw new Error(
      'Pesanan hanya dapat dibatalkan oleh pembeli saat status masih Pesan.',
    );
  }
  const nowIso = new Date().toISOString();
  const nextProducts = [...dbSnap.products];
  for (const item of target.items) {
    const pIdx = nextProducts.findIndex((p) => p.id === item.productId);
    if (pIdx >= 0) {
      nextProducts[pIdx] = {
        ...nextProducts[pIdx],
        stock: nextProducts[pIdx].stock + item.quantity,
        updatedAt: nowIso,
      };
    }
  }
  writeMockDatabase({
    ...dbSnap,
    products: nextProducts,
    orders: dbSnap.orders.map((o) =>
      o.id === orderId
        ? {
            ...o,
            status: 'dibatalkan',
            paymentStatus: o.paymentStatus === 'terkonfirmasi' ? o.paymentStatus : 'ditolak',
            updatedAt: nowIso,
          }
        : o,
    ),
    payments: dbSnap.payments.map((p) =>
      p.relatedType === 'order' &&
      p.relatedCode === target.orderCode &&
      p.status !== 'terkonfirmasi'
        ? {
            ...p,
            status: 'ditolak' as const,
            notes: p.notes
              ? `${p.notes} (Pesanan dibatalkan oleh pembeli)`
              : 'Pesanan dibatalkan oleh pembeli',
            updatedAt: nowIso,
          }
        : p,
    ),
  });
}

const VALID_ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  pesan: ['proses', 'dibatalkan'],
  proses: ['antar', 'selesai', 'dibatalkan'],
  antar: ['selesai', 'dibatalkan'],
  selesai: [],
  dibatalkan: [],
};

export function mockUpdateOrderStatusStaff(
  orderId: string,
  nextStatus: OrderStatus,
  notes: string | undefined,
  recordedBy: string,
): { ledgerAdded?: FinancialLedgerEntry } {
  const dbSnap = readMockDatabase();
  const idx = dbSnap.orders.findIndex((o) => o.id === orderId);
  if (idx === -1) throw new Error('Pesanan tidak ditemukan.');

  const liveOrder = dbSnap.orders[idx];
  if (liveOrder.status === nextStatus) return {};

  const allowed = VALID_ORDER_TRANSITIONS[liveOrder.status] ?? [];
  if (!allowed.includes(nextStatus)) {
    throw new Error(
      `Transisi status pesanan dari "${liveOrder.status}" ke "${nextStatus}" tidak valid.`,
    );
  }

  const nextProducts = [...dbSnap.products];
  if (nextStatus === 'dibatalkan') {
    for (const item of liveOrder.items) {
      const pIdx = nextProducts.findIndex((p) => p.id === item.productId);
      if (pIdx === -1) continue;
      nextProducts[pIdx] = {
        ...nextProducts[pIdx],
        stock: nextProducts[pIdx].stock + item.quantity,
        updatedAt: new Date().toISOString(),
      };
    }
  }

  let nextLedger = [...dbSnap.ledger];
  let ledgerAdded: FinancialLedgerEntry | undefined;

  if (nextStatus === 'selesai' && liveOrder.totalAmount > 0) {
    const alreadyPosted = nextLedger.some(
      (l) => l.referenceCode === liveOrder.orderCode,
    );
    if (!alreadyPosted) {
      const hasFaspol = liveOrder.items.some((i) =>
        i.productName.toLowerCase().includes('faspol'),
      );
      const hasPetasol = liveOrder.items.some((i) =>
        i.productName.toLowerCase().includes('petasol'),
      );
      const payLabel = PAYMENT_METHOD_LABEL[liveOrder.paymentMethod ?? 'cod'];
      ledgerAdded = {
        id: createId('led'),
        type: 'pemasukan',
        category: hasFaspol
          ? 'Penjualan Mesin FASPOL'
          : hasPetasol
            ? 'Penjualan Petasol'
            : 'Penjualan Produk Daur Ulang',
        description: `Pelunasan pesanan ${liveOrder.buyerName} [${payLabel}] (${liveOrder.items
          .map((i) => `${i.quantity} ${i.unit}`)
          .join(', ')})`,
        amount: liveOrder.totalAmount,
        referenceCode: liveOrder.orderCode,
        entryDate: getDateISO(0),
        recordedBy,
        createdAt: new Date().toISOString(),
      };
      nextLedger = [ledgerAdded, ...nextLedger];
    }
  }

  const nowIso = new Date().toISOString();
  const nextOrders = [...dbSnap.orders];
  nextOrders[idx] = {
    ...liveOrder,
    status: nextStatus,
    notes: notes ?? liveOrder.notes,
    paymentStatus:
      nextStatus === 'selesai'
        ? 'terkonfirmasi'
        : nextStatus === 'dibatalkan' && liveOrder.paymentStatus !== 'terkonfirmasi'
          ? 'ditolak'
          : liveOrder.paymentStatus,
    paymentConfirmedAt:
      nextStatus === 'selesai' && !liveOrder.paymentConfirmedAt
        ? nowIso
        : liveOrder.paymentConfirmedAt,
    paymentConfirmedBy:
      nextStatus === 'selesai' && !liveOrder.paymentConfirmedBy
        ? recordedBy
        : liveOrder.paymentConfirmedBy,
    updatedAt: nowIso,
  };

  const nextPayments =
    nextStatus === 'selesai'
      ? dbSnap.payments.map((p) =>
          p.relatedCode === liveOrder.orderCode && p.status !== 'terkonfirmasi'
            ? {
                ...p,
                status: 'terkonfirmasi' as const,
                confirmedAt: nowIso,
                confirmedBy: recordedBy,
                updatedAt: nowIso,
              }
            : p,
        )
      : nextStatus === 'dibatalkan'
        ? dbSnap.payments.map((p) =>
            p.relatedType === 'order' &&
            p.relatedCode === liveOrder.orderCode &&
            p.status !== 'terkonfirmasi'
              ? {
                  ...p,
                  status: 'ditolak' as const,
                  notes: notes || p.notes || 'Pesanan dibatalkan oleh staf BSB',
                  updatedAt: nowIso,
                }
              : p,
          )
        : dbSnap.payments;

  writeMockDatabase({
    ...dbSnap,
    products: nextProducts,
    orders: nextOrders,
    ledger: nextLedger,
    payments: nextPayments,
  });

  return { ledgerAdded };
}

export function mockSaveProduct(product: Product): void {
  const dbSnap = readMockDatabase();
  const idx = dbSnap.products.findIndex((p) => p.id === product.id);
  const nextProducts = [...dbSnap.products];
  const updated: Product = { ...product, updatedAt: new Date().toISOString() };
  if (idx >= 0) {
    nextProducts[idx] = updated;
  } else {
    nextProducts.unshift(updated);
  }
  writeMockDatabase({ ...dbSnap, products: nextProducts });
}

export function mockDeleteProduct(productId: string): void {
  const dbSnap = readMockDatabase();
  writeMockDatabase({
    ...dbSnap,
    products: dbSnap.products.filter((p) => p.id !== productId),
  });
}

export function mockAddRawMaterial(
  entry: Omit<RawMaterialStock, 'id' | 'createdAt'>,
): RawMaterialStock {
  const dbSnap = readMockDatabase();
  const created: RawMaterialStock = {
    id: createId('raw'),
    ...entry,
    createdAt: new Date().toISOString(),
  };
  writeMockDatabase({
    ...dbSnap,
    rawStocks: [created, ...dbSnap.rawStocks],
  });
  return created;
}

export function mockAddProductionBatch(
  batch: Omit<ProductionBatch, 'id' | 'createdAt'>,
): ProductionBatch {
  const dbSnap = readMockDatabase();
  const created: ProductionBatch = {
    id: createId('batch'),
    ...batch,
    createdAt: new Date().toISOString(),
  };

  const nextProducts = dbSnap.products.map((p) => {
    if (p.id !== batch.productId) return p;
    const isJerigen20L =
      p.unit.toLowerCase().includes('20l') ||
      p.name.toLowerCase().includes('20 liter') ||
      p.id.toLowerCase().includes('20l');
    const stockDelta = isJerigen20L
      ? Math.floor(batch.outputPetasolLiters / 20)
      : Math.round(batch.outputPetasolLiters);
    return {
      ...p,
      stock: p.stock + stockDelta,
      updatedAt: new Date().toISOString(),
    };
  });

  const nextMetrics: SiteMetric = {
    ...dbSnap.metrics,
    plasticProcessedTons:
      Math.round(
        (dbSnap.metrics.plasticProcessedTons + batch.inputWeightKg / 1000) * 100,
      ) / 100,
    petasolProducedLiters:
      dbSnap.metrics.petasolProducedLiters + batch.outputPetasolLiters,
    updatedAt: new Date().toISOString(),
  };

  writeMockDatabase({
    ...dbSnap,
    batches: [created, ...dbSnap.batches],
    products: nextProducts,
    metrics: nextMetrics,
  });
  return created;
}

export function mockUpdateVisitStatus(
  bookingId: string,
  status: VisitStatus,
  adminNotes?: string,
): void {
  const dbSnap = readMockDatabase();
  const target = dbSnap.visits.find((v) => v.id === bookingId);
  if (!target) {
    throw new Error('Data kunjungan tidak ditemukan.');
  }
  if (target.status === 'selesai') {
    throw new Error(
      'Kunjungan yang sudah berstatus Selesai otomatis terkunci dan tidak dapat diubah lagi.',
    );
  }
  writeMockDatabase({
    ...dbSnap,
    visits: dbSnap.visits.map((v) =>
      v.id === bookingId
        ? { ...v, status, adminNotes, updatedAt: new Date().toISOString() }
        : v,
    ),
  });
}

export function mockAddDistribution(
  dist: Omit<Distribution, 'id' | 'createdAt'>,
): Distribution {
  const dbSnap = readMockDatabase();
  let nextProducts = [...dbSnap.products];
  if (dist.productId) {
    const pIdx = nextProducts.findIndex((p) => p.id === dist.productId);
    if (pIdx >= 0) {
      if (nextProducts[pIdx].stock < dist.quantity) {
        throw new Error(
          `Stok "${nextProducts[pIdx].name}" hanya tersisa ${nextProducts[pIdx].stock} ${nextProducts[pIdx].unit}.`,
        );
      }
      nextProducts[pIdx] = {
        ...nextProducts[pIdx],
        stock: Math.max(nextProducts[pIdx].stock - dist.quantity, 0),
        updatedAt: new Date().toISOString(),
      };
    }
  }
  const created: Distribution = {
    id: createId('dist'),
    ...dist,
    createdAt: new Date().toISOString(),
  };
  writeMockDatabase({
    ...dbSnap,
    products: nextProducts,
    distributions: [created, ...dbSnap.distributions],
  });
  return created;
}

export function mockAddLedgerEntry(
  entry: Omit<FinancialLedgerEntry, 'id' | 'createdAt'>,
): FinancialLedgerEntry {
  const dbSnap = readMockDatabase();
  const created: FinancialLedgerEntry = {
    id: createId('led'),
    ...entry,
    createdAt: new Date().toISOString(),
  };
  writeMockDatabase({
    ...dbSnap,
    ledger: [created, ...dbSnap.ledger],
  });
  return created;
}

export function mockCreateHousingDeposit(
  depositInput: Omit<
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
): HousingDeposit {
  const dbSnap = readMockDatabase();
  const coords = depositInput.coordinates
    ? clampToBanjarnegara(depositInput.coordinates.lat, depositInput.coordinates.lng)
    : undefined;
  const created: HousingDeposit = {
    id: createId('prh'),
    ...depositInput,
    coordinates: coords,
    isActualWeight: false,
    status: 'diajukan',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  writeMockDatabase({
    ...dbSnap,
    housingDeposits: [created, ...dbSnap.housingDeposits],
  });
  return created;
}

export function mockDeleteHousingDeposit(
  depositId: string,
  requesterUid: string,
): void {
  const dbSnap = readMockDatabase();
  const target = dbSnap.housingDeposits.find((d) => d.id === depositId);
  if (!target) {
    throw new Error('Data setoran tidak ditemukan.');
  }
  if (target.housingUnitId !== requesterUid) {
    throw new Error('Anda hanya dapat membatalkan pengajuan milik unit Anda sendiri.');
  }
  if (target.status !== 'diajukan') {
    throw new Error('Hanya pengajuan berstatus Diajukan yang dapat dibatalkan.');
  }
  writeMockDatabase({
    ...dbSnap,
    housingDeposits: dbSnap.housingDeposits.filter((d) => d.id !== depositId),
  });
}

export function mockUpdateHousingDepositStaff(
  deposit: HousingDeposit,
  input: VerifyHousingDepositInput,
  recorderName: string,
): {
  rawAdded?: RawMaterialStock;
  ledgerAdded?: FinancialLedgerEntry;
  alreadyVerified?: boolean;
} {
  const dbSnap = readMockDatabase();
  const idx = dbSnap.housingDeposits.findIndex((d) => d.id === deposit.id);
  if (idx === -1) throw new Error('Data setoran perumahan tidak ditemukan.');

  const liveDeposit = dbSnap.housingDeposits[idx];

  if (input.nextStatus === 'dijemput_diterima') {
    if (liveDeposit.status === 'tertimbang_tercatat') {
      return { alreadyVerified: true };
    }
    const nextDeposits = [...dbSnap.housingDeposits];
    nextDeposits[idx] = {
      ...liveDeposit,
      status: 'dijemput_diterima',
      adminNotes: input.adminNotes || liveDeposit.adminNotes,
      updatedAt: new Date().toISOString(),
    };
    writeMockDatabase({ ...dbSnap, housingDeposits: nextDeposits });
    return {};
  }

  if (liveDeposit.status === 'tertimbang_tercatat') {
    return { alreadyVerified: true };
  }

  const finalWeight =
    input.verifiedWeightKg && input.verifiedWeightKg > 0
      ? input.verifiedWeightKg
      : liveDeposit.estimatedWeightKg;
  const fallbackRate =
    HOUSING_MATERIAL_RATES[liveDeposit.materialType]?.ratePerKg ?? 2800;
  const finalRate =
    input.actualUnitPriceRp !== undefined
      ? input.actualUnitPriceRp
      : liveDeposit.estimatedUnitPriceRp ?? fallbackRate;
  const finalValue =
    input.actualValueRp !== undefined
      ? input.actualValueRp
      : Math.round(finalWeight * finalRate);
  const paymentStatus: IncentivePaymentStatus =
    input.incentivePaymentStatus ?? 'menunggu_pembayaran';

  const nextDeposits = [...dbSnap.housingDeposits];
  nextDeposits[idx] = {
    ...liveDeposit,
    status: 'tertimbang_tercatat',
    verifiedWeightKg: finalWeight,
    isActualWeight: true,
    actualUnitPriceRp: finalRate,
    actualValueRp: finalValue,
    estimatedValueRp: finalValue,
    incentivePaymentStatus: paymentStatus,
    adminNotes: input.adminNotes,
    updatedAt: new Date().toISOString(),
  };

  let nextRawStocks = [...dbSnap.rawStocks];
  let rawAdded: RawMaterialStock | undefined;
  if (liveDeposit.isFaspol) {
    const mappedMaterial: MaterialType =
      liveDeposit.materialType === 'PP' ||
      liveDeposit.materialType === 'HDPE' ||
      liveDeposit.materialType === 'PE'
        ? liveDeposit.materialType
        : 'Campuran';
    rawAdded = {
      id: createId('raw'),
      materialType: mappedMaterial,
      sourceName: `Perumahan: ${liveDeposit.housingName} (${liveDeposit.depositCode})`,
      weightKg: finalWeight,
      notes: `Verifikasi aktual BSB · ${input.adminNotes}`,
      recordedBy: recorderName,
      createdAt: new Date().toISOString(),
    };
    nextRawStocks = [rawAdded, ...nextRawStocks];
  }

  let nextLedger = [...dbSnap.ledger];
  let ledgerAdded: FinancialLedgerEntry | undefined;
  if (
    paymentStatus === 'terbayar' &&
    finalValue > 0 &&
    !nextLedger.some((l) => l.referenceCode === liveDeposit.depositCode)
  ) {
    ledgerAdded = {
      id: createId('led'),
      type: 'pengeluaran',
      category: 'Pembelian Bahan Baku Perumahan',
      description: `Pembayaran insentif ${liveDeposit.housingName} — ${finalWeight} kg ${liveDeposit.materialType} (${
        liveDeposit.isFaspol ? 'FASPOL' : 'Non-FASPOL'
      })`,
      amount: finalValue,
      referenceCode: liveDeposit.depositCode,
      entryDate: getDateISO(0),
      recordedBy: recorderName,
      createdAt: new Date().toISOString(),
    };
    nextLedger = [ledgerAdded, ...nextLedger];
  }

  let nextPayments = [...dbSnap.payments];
  const nowIso = new Date().toISOString();
  if (
    finalValue > 0 &&
    !nextPayments.some(
      (p) => p.relatedType === 'housing_deposit' && p.relatedCode === liveDeposit.depositCode,
    )
  ) {
    nextPayments = [
      {
        id: createId('pay'),
        paymentCode: generateCode('BSB-PAY'),
        direction: 'bsb_ke_perumahan',
        payerId: 'bsb-kasilib',
        payerName: 'Bank Sampah Banjarnegara (BSB Kasilib)',
        recipientId: liveDeposit.housingUnitId,
        recipientName: liveDeposit.housingName,
        relatedType: 'housing_deposit',
        relatedId: liveDeposit.id,
        relatedCode: liveDeposit.depositCode,
        description: `Insentif setoran ${liveDeposit.depositCode} (${finalWeight} kg ${liveDeposit.materialType})`,
        amount: finalValue,
        method: 'transfer_bank',
        status: paymentStatus === 'terbayar' ? 'menunggu_konfirmasi' : 'menunggu_pembayaran',
        createdAt: nowIso,
        updatedAt: nowIso,
        paidAt: paymentStatus === 'terbayar' ? nowIso : undefined,
      },
      ...nextPayments,
    ];
  }

  writeMockDatabase({
    ...dbSnap,
    housingDeposits: nextDeposits,
    rawStocks: nextRawStocks,
    ledger: nextLedger,
    payments: nextPayments,
  });

  return { rawAdded, ledgerAdded };
}

export function mockUpdateHousingIncentiveStatus(
  depositId: string,
  paymentStatus: IncentivePaymentStatus,
): void {
  const dbSnap = readMockDatabase();
  const target = dbSnap.housingDeposits.find((d) => d.id === depositId);
  const nowIso = new Date().toISOString();
  writeMockDatabase({
    ...dbSnap,
    housingDeposits: dbSnap.housingDeposits.map((d) =>
      d.id === depositId
        ? {
            ...d,
            incentivePaymentStatus: paymentStatus,
            incentivePaidAt: paymentStatus === 'terbayar' ? d.incentivePaidAt ?? nowIso : undefined,
            updatedAt: nowIso,
          }
        : d,
    ),
    payments: target
      ? dbSnap.payments.map((p) =>
          p.relatedType === 'housing_deposit' && p.relatedCode === target.depositCode
            ? {
                ...p,
                status:
                  paymentStatus === 'terbayar'
                    ? ('terkonfirmasi' as const)
                    : ('menunggu_pembayaran' as const),
                paidAt: paymentStatus === 'terbayar' ? p.paidAt ?? nowIso : undefined,
                confirmedAt: paymentStatus === 'terbayar' ? p.confirmedAt ?? nowIso : undefined,
                updatedAt: nowIso,
              }
            : p,
        )
      : dbSnap.payments,
  });
}

/* ==================== CROSS-PORTAL PAYMENT MUTATIONS ==================== */

export function mockSubmitOrderPayment(
  orderId: string,
  payload: {
    method: PaymentMethod;
    referenceNumber?: string;
    detail?: string;
  },
): Order {
  const dbSnap = readMockDatabase();
  const idx = dbSnap.orders.findIndex((o) => o.id === orderId);
  if (idx === -1) {
    throw new Error('Pesanan tidak ditemukan.');
  }
  const order = dbSnap.orders[idx];
  const nowIso = new Date().toISOString();
  const updatedOrder: Order = {
    ...order,
    paymentMethod: payload.method,
    paymentDetail: payload.detail || order.paymentDetail,
    paymentReference: payload.referenceNumber || order.paymentReference,
    paymentStatus: 'menunggu_verifikasi',
    paidAt: nowIso,
    updatedAt: nowIso,
  };
  const nextOrders = [...dbSnap.orders];
  nextOrders[idx] = updatedOrder;

  const existingPayIdx = dbSnap.payments.findIndex(
    (p) => p.relatedType === 'order' && p.relatedCode === order.orderCode,
  );
  const nextPayments = [...dbSnap.payments];
  if (existingPayIdx >= 0) {
    nextPayments[existingPayIdx] = {
      ...nextPayments[existingPayIdx],
      method: payload.method,
      accountInfo: payload.detail || nextPayments[existingPayIdx].accountInfo,
      referenceNumber:
        payload.referenceNumber || nextPayments[existingPayIdx].referenceNumber,
      status: 'menunggu_konfirmasi',
      paidAt: nowIso,
      updatedAt: nowIso,
    };
  } else {
    nextPayments.unshift({
      id: createId('pay'),
      paymentCode: generateCode('BSB-PAY'),
      direction: 'pembeli_ke_bsb',
      payerId: order.buyerId,
      payerName: order.buyerName,
      recipientId: 'bsb-kasilib',
      recipientName: 'Bank Sampah Banjarnegara (BSB Kasilib)',
      relatedType: 'order',
      relatedId: order.id,
      relatedCode: order.orderCode,
      description: `Pembayaran pesanan ${order.orderCode}`,
      amount: order.totalAmount,
      method: payload.method,
      accountInfo: payload.detail,
      referenceNumber: payload.referenceNumber,
      status: 'menunggu_konfirmasi',
      createdAt: nowIso,
      paidAt: nowIso,
      updatedAt: nowIso,
    });
  }

  writeMockDatabase({
    ...dbSnap,
    orders: nextOrders,
    payments: nextPayments,
  });
  return updatedOrder;
}

export function mockConfirmOrderPaymentStaff(
  orderId: string,
  decision: 'terkonfirmasi' | 'ditolak',
  confirmedBy: string,
  notes?: string,
): void {
  const dbSnap = readMockDatabase();
  const idx = dbSnap.orders.findIndex((o) => o.id === orderId);
  if (idx === -1) throw new Error('Pesanan tidak ditemukan.');
  const order = dbSnap.orders[idx];
  if (order.status === 'dibatalkan' && decision === 'terkonfirmasi') {
    throw new Error('Tidak dapat mengonfirmasi pembayaran untuk pesanan yang sudah dibatalkan.');
  }
  const nowIso = new Date().toISOString();

  const nextOrders = [...dbSnap.orders];
  nextOrders[idx] = {
    ...order,
    paymentStatus: decision,
    paymentConfirmedAt: decision === 'terkonfirmasi' ? nowIso : undefined,
    paymentConfirmedBy: confirmedBy,
    updatedAt: nowIso,
  };

  let nextPayments = [...dbSnap.payments];
  const payIdx = nextPayments.findIndex(
    (p) => p.relatedType === 'order' && p.relatedCode === order.orderCode,
  );
  if (payIdx >= 0) {
    nextPayments[payIdx] = {
      ...nextPayments[payIdx],
      status: decision === 'terkonfirmasi' ? 'terkonfirmasi' : 'ditolak',
      confirmedAt: decision === 'terkonfirmasi' ? nowIso : undefined,
      confirmedBy,
      notes: notes || nextPayments[payIdx].notes,
      updatedAt: nowIso,
    };
  } else {
    nextPayments = [
      {
        id: createId('pay'),
        paymentCode: generateCode('BSB-PAY'),
        direction: 'pembeli_ke_bsb',
        payerId: order.buyerId,
        payerName: order.buyerName,
        recipientId: 'bsb-kasilib',
        recipientName: 'Bank Sampah Banjarnegara (BSB Kasilib)',
        relatedType: 'order',
        relatedId: order.id,
        relatedCode: order.orderCode,
        description: `Pembayaran pesanan ${order.orderCode}`,
        amount: order.totalAmount,
        method: order.paymentMethod ?? 'cod',
        accountInfo: order.paymentDetail,
        referenceNumber: order.paymentReference,
        status: decision === 'terkonfirmasi' ? 'terkonfirmasi' : 'ditolak',
        createdAt: nowIso,
        paidAt: order.paidAt ?? nowIso,
        confirmedAt: decision === 'terkonfirmasi' ? nowIso : undefined,
        confirmedBy,
        notes,
        updatedAt: nowIso,
      },
      ...nextPayments,
    ];
  }

  let nextLedger = [...dbSnap.ledger];
  if (
    decision === 'terkonfirmasi' &&
    order.totalAmount > 0 &&
    !nextLedger.some((l) => l.referenceCode === order.orderCode)
  ) {
    const hasFaspol = order.items.some((i) =>
      i.productName.toLowerCase().includes('faspol'),
    );
    const hasPetasol = order.items.some((i) =>
      i.productName.toLowerCase().includes('petasol'),
    );
    const payLabel = PAYMENT_METHOD_LABEL[order.paymentMethod ?? 'cod'];
    nextLedger = [
      {
        id: createId('led'),
        type: 'pemasukan',
        category: hasFaspol
          ? 'Penjualan Mesin FASPOL'
          : hasPetasol
            ? 'Penjualan Petasol'
            : 'Penjualan Produk Daur Ulang',
        description: `Penerimaan pembayaran ${order.buyerName} [${payLabel}]`,
        amount: order.totalAmount,
        referenceCode: order.orderCode,
        entryDate: getDateISO(0),
        recordedBy: confirmedBy,
        createdAt: nowIso,
      },
      ...nextLedger,
    ];
  }

  writeMockDatabase({
    ...dbSnap,
    orders: nextOrders,
    payments: nextPayments,
    ledger: nextLedger,
  });
}

export function mockCreatePaymentTransaction(payload: {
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
  confirmedBy?: string;
}): PaymentTransaction {
  const dbSnap = readMockDatabase();
  const nowIso = new Date().toISOString();
  const created: PaymentTransaction = {
    id: createId('pay'),
    paymentCode: generateCode('BSB-PAY'),
    ...payload,
    createdAt: nowIso,
    updatedAt: nowIso,
    paidAt: payload.status !== 'menunggu_pembayaran' ? nowIso : undefined,
    confirmedAt: payload.status === 'terkonfirmasi' ? nowIso : undefined,
  };

  let nextLedger = [...dbSnap.ledger];
  if (created.status === 'terkonfirmasi' && created.amount > 0) {
    const refKey = created.relatedCode || created.paymentCode;
    if (!nextLedger.some((l) => l.referenceCode === refKey)) {
      const isIncome =
        created.direction === 'pembeli_ke_bsb' ||
        created.direction === 'perumahan_ke_bsb';
      nextLedger = [
        {
          id: createId('led'),
          type: isIncome ? 'pemasukan' : 'pengeluaran',
          category:
            created.direction === 'bsb_ke_perumahan'
              ? 'Pembayaran Insentif Perumahan'
              : created.direction === 'perumahan_ke_bsb'
                ? 'Penerimaan Pembayaran Perumahan'
                : 'Penjualan & Pembayaran Langsung',
          description: `${created.description} (${
            isIncome ? created.payerName : created.recipientName
          })`,
          amount: created.amount,
          referenceCode: refKey,
          entryDate: getDateISO(0),
          recordedBy: payload.confirmedBy || 'Sistem Pembayaran BSB',
          createdAt: nowIso,
        },
        ...nextLedger,
      ];
    }
  }

  writeMockDatabase({
    ...dbSnap,
    payments: [created, ...dbSnap.payments],
    ledger: nextLedger,
  });
  return created;
}

export function mockPayBillTransaction(
  paymentId: string,
  payload: {
    method: PaymentMethod;
    accountInfo?: string;
    referenceNumber?: string;
    notes?: string;
  },
): PaymentTransaction {
  const dbSnap = readMockDatabase();
  const idx = dbSnap.payments.findIndex((p) => p.id === paymentId);
  if (idx === -1) throw new Error('Data tagihan pembayaran tidak ditemukan.');
  const nowIso = new Date().toISOString();
  const updated: PaymentTransaction = {
    ...dbSnap.payments[idx],
    method: payload.method,
    accountInfo: payload.accountInfo || dbSnap.payments[idx].accountInfo,
    referenceNumber: payload.referenceNumber || dbSnap.payments[idx].referenceNumber,
    notes: payload.notes || dbSnap.payments[idx].notes,
    status: 'menunggu_konfirmasi',
    paidAt: nowIso,
    updatedAt: nowIso,
  };
  const nextPayments = [...dbSnap.payments];
  nextPayments[idx] = updated;
  writeMockDatabase({ ...dbSnap, payments: nextPayments });
  return updated;
}

export function mockConfirmPaymentTransaction(
  paymentId: string,
  decision: 'terkonfirmasi' | 'ditolak',
  confirmedBy: string,
  notes?: string,
): PaymentTransaction {
  const dbSnap = readMockDatabase();
  const idx = dbSnap.payments.findIndex((p) => p.id === paymentId);
  if (idx === -1) throw new Error('Data transaksi pembayaran tidak ditemukan.');
  const current = dbSnap.payments[idx];
  const nowIso = new Date().toISOString();
  const updated: PaymentTransaction = {
    ...current,
    status: decision,
    confirmedAt: decision === 'terkonfirmasi' ? nowIso : undefined,
    confirmedBy,
    notes: notes || current.notes,
    updatedAt: nowIso,
  };
  const nextPayments = [...dbSnap.payments];
  nextPayments[idx] = updated;

  // Sync linked Order if any
  let nextOrders = [...dbSnap.orders];
  if (current.relatedType === 'order' && current.relatedCode) {
    const linkedOrder = nextOrders.find((o) => o.orderCode === current.relatedCode);
    if (linkedOrder?.status === 'dibatalkan' && decision === 'terkonfirmasi') {
      throw new Error(
        `Pesanan ${linkedOrder.orderCode} sudah dibatalkan sehingga pembayarannya tidak dapat dikonfirmasi.`,
      );
    }
    nextOrders = nextOrders.map((o) =>
      o.orderCode === current.relatedCode
        ? {
            ...o,
            paymentStatus: decision,
            paymentConfirmedAt: decision === 'terkonfirmasi' ? nowIso : undefined,
            paymentConfirmedBy: confirmedBy,
            updatedAt: nowIso,
          }
        : o,
    );
  }

  // Sync linked HousingDeposit if any
  let nextDeposits = [...dbSnap.housingDeposits];
  if (current.relatedType === 'housing_deposit' && current.relatedCode) {
    nextDeposits = nextDeposits.map((d) =>
      d.depositCode === current.relatedCode
        ? {
            ...d,
            incentivePaymentStatus:
              decision === 'terkonfirmasi' ? 'terbayar' : 'menunggu_pembayaran',
            incentiveConfirmedByHousing: decision === 'terkonfirmasi',
            incentiveConfirmedAt: decision === 'terkonfirmasi' ? nowIso : undefined,
            updatedAt: nowIso,
          }
        : d,
    );
  }

  // Record in ledger if confirmed and not duplicated
  let nextLedger = [...dbSnap.ledger];
  const refKey = current.relatedCode || current.paymentCode;
  if (
    decision === 'terkonfirmasi' &&
    current.amount > 0 &&
    !nextLedger.some((l) => l.referenceCode === refKey)
  ) {
    const isIncome =
      current.direction === 'pembeli_ke_bsb' ||
      current.direction === 'perumahan_ke_bsb';
    nextLedger = [
      {
        id: createId('led'),
        type: isIncome ? 'pemasukan' : 'pengeluaran',
        category:
          current.direction === 'bsb_ke_perumahan'
            ? 'Pembayaran Insentif Perumahan'
            : current.direction === 'perumahan_ke_bsb'
              ? 'Penerimaan Pembayaran Perumahan'
              : 'Penjualan Produk BSB',
        description: `${current.description} (${
          isIncome ? current.payerName : current.recipientName
        })`,
        amount: current.amount,
        referenceCode: refKey,
        entryDate: getDateISO(0),
        recordedBy: confirmedBy,
        createdAt: nowIso,
      },
      ...nextLedger,
    ];
  }

  writeMockDatabase({
    ...dbSnap,
    payments: nextPayments,
    orders: nextOrders,
    housingDeposits: nextDeposits,
    ledger: nextLedger,
  });

  return updated;
}

export function mockPayHousingIncentive(
  depositId: string,
  payload: {
    method: PaymentMethod;
    accountInfo?: string;
    referenceNumber?: string;
    notes?: string;
  },
  paidBy: string,
): HousingDeposit {
  const dbSnap = readMockDatabase();
  const idx = dbSnap.housingDeposits.findIndex((d) => d.id === depositId);
  if (idx === -1) throw new Error('Data setoran perumahan tidak ditemukan.');
  const dep = dbSnap.housingDeposits[idx];
  const nowIso = new Date().toISOString();
  const amount =
    dep.isActualWeight && dep.actualValueRp !== undefined
      ? dep.actualValueRp
      : dep.estimatedValueRp;

  const updatedDep: HousingDeposit = {
    ...dep,
    incentivePaymentStatus: 'terbayar',
    incentivePaymentMethod: payload.method,
    incentivePaymentAccount: payload.accountInfo,
    incentivePaymentRef: payload.referenceNumber,
    incentivePaidAt: nowIso,
    incentiveConfirmedByHousing: false,
    updatedAt: nowIso,
  };
  const nextDeposits = [...dbSnap.housingDeposits];
  nextDeposits[idx] = updatedDep;

  const existingPayIdx = dbSnap.payments.findIndex(
    (p) => p.relatedType === 'housing_deposit' && p.relatedCode === dep.depositCode,
  );
  const nextPayments = [...dbSnap.payments];
  const payEntry: PaymentTransaction = {
    id: existingPayIdx >= 0 ? nextPayments[existingPayIdx].id : createId('pay'),
    paymentCode:
      existingPayIdx >= 0
        ? nextPayments[existingPayIdx].paymentCode
        : generateCode('BSB-PAY'),
    direction: 'bsb_ke_perumahan',
    payerId: 'bsb-kasilib',
    payerName: 'Bank Sampah Banjarnegara (BSB Kasilib)',
    recipientId: dep.housingUnitId,
    recipientName: dep.housingName,
    relatedType: 'housing_deposit',
    relatedId: dep.id,
    relatedCode: dep.depositCode,
    description: `Pembayaran insentif setoran ${dep.depositCode} (${
      dep.verifiedWeightKg ?? dep.estimatedWeightKg
    } kg ${dep.materialType})`,
    amount,
    method: payload.method,
    accountInfo: payload.accountInfo,
    referenceNumber: payload.referenceNumber,
    status: 'menunggu_konfirmasi',
    createdAt:
      existingPayIdx >= 0 ? nextPayments[existingPayIdx].createdAt : nowIso,
    paidAt: nowIso,
    notes: payload.notes,
    updatedAt: nowIso,
  };
  if (existingPayIdx >= 0) {
    nextPayments[existingPayIdx] = payEntry;
  } else {
    nextPayments.unshift(payEntry);
  }

  let nextLedger = [...dbSnap.ledger];
  if (
    amount > 0 &&
    !nextLedger.some((l) => l.referenceCode === dep.depositCode)
  ) {
    nextLedger = [
      {
        id: createId('led'),
        type: 'pengeluaran',
        category: 'Pembelian Bahan Baku Perumahan',
        description: `Pembayaran insentif ${dep.housingName} (${dep.depositCode})`,
        amount,
        referenceCode: dep.depositCode,
        entryDate: getDateISO(0),
        recordedBy: paidBy,
        createdAt: nowIso,
      },
      ...nextLedger,
    ];
  }

  writeMockDatabase({
    ...dbSnap,
    housingDeposits: nextDeposits,
    payments: nextPayments,
    ledger: nextLedger,
  });
  return updatedDep;
}

export function mockUpdatePaymentConfig(
  partial: Partial<PaymentChannelSettings>,
  updatedBy: string,
): PaymentChannelSettings {
  const dbSnap = readMockDatabase();
  const nextConfig: PaymentChannelSettings = {
    ...dbSnap.paymentConfig,
    ...partial,
    updatedAt: new Date().toISOString(),
    updatedBy,
  };
  writeMockDatabase({
    ...dbSnap,
    paymentConfig: nextConfig,
  });
  return nextConfig;
}

export function mockResetPaymentConfig(
  updatedBy: string,
): PaymentChannelSettings {
  const dbSnap = readMockDatabase();
  const nextConfig: PaymentChannelSettings = {
    ...BSB_PAYMENT_CHANNELS,
    updatedAt: new Date().toISOString(),
    updatedBy,
  };
  writeMockDatabase({
    ...dbSnap,
    paymentConfig: nextConfig,
  });
  return nextConfig;
}

/* ==================== IOT PRODUCTION EQUIPMENT MONITOR ==================== */

export interface RecordEquipmentCheckInput {
  deviceId: string;
  batchCode?: string;
  materialType: MaterialType;
  inputWeightKg: number;
  reactorTempC: number;
  condenserTempC: number;
  burnerTempC: number;
  machineStatus: EquipmentStatus;
  cleanOutputLiters: number;
  dirtyOutputLiters: number;
  reprocessOutputLiters: number;
  residueKg: number;
  source: 'iot_sensor' | 'inspeksi_lapangan';
  notes?: string;
}

export function mockRecordEquipmentCheck(
  input: RecordEquipmentCheckInput,
  checkedBy: string,
): ProductionEquipmentCheck {
  const dbSnap = readMockDatabase();
  const deviceIdx = dbSnap.iotDevices.findIndex((d) => d.id === input.deviceId);
  if (deviceIdx === -1) {
    throw new Error('Unit alat produksi tidak ditemukan.');
  }
  const device = dbSnap.iotDevices[deviceIdx];
  const nowIso = new Date().toISOString();
  const alertLevel = evaluateEquipmentAlert({
    reactorTempC: input.reactorTempC,
    condenserTempC: input.condenserTempC,
    burnerTempC: input.burnerTempC,
    machineStatus: input.machineStatus,
  });

  const check: ProductionEquipmentCheck = {
    id: createId('chk'),
    checkCode: generateCode('BSB-IOT'),
    deviceId: device.id,
    deviceCode: device.deviceCode,
    deviceName: device.deviceName,
    batchCode: input.batchCode?.trim() || undefined,
    materialType: input.materialType,
    inputWeightKg: input.inputWeightKg,
    reactorTempC: input.reactorTempC,
    condenserTempC: input.condenserTempC,
    burnerTempC: input.burnerTempC,
    machineStatus: input.machineStatus,
    alertLevel,
    cleanOutputLiters: input.cleanOutputLiters,
    dirtyOutputLiters: input.dirtyOutputLiters,
    reprocessOutputLiters: input.reprocessOutputLiters,
    residueKg: input.residueKg,
    source: input.source,
    notes: input.notes?.trim() || undefined,
    checkedBy,
    checkedAt: nowIso,
  };

  const nextDevices = [...dbSnap.iotDevices];
  nextDevices[deviceIdx] = {
    ...device,
    status: input.machineStatus,
    reactorTempC: input.reactorTempC,
    condenserTempC: input.condenserTempC,
    burnerTempC: input.burnerTempC,
    currentMaterialType: input.materialType,
    currentInputWeightKg: input.inputWeightKg,
    cleanOutputLiters: input.cleanOutputLiters,
    dirtyOutputLiters: input.dirtyOutputLiters,
    reprocessOutputLiters: input.reprocessOutputLiters,
    residueKg: input.residueKg,
    operatorName: checkedBy,
    lastHeartbeatAt: nowIso,
  };

  writeMockDatabase({
    ...dbSnap,
    iotDevices: nextDevices,
    equipmentChecks: [check, ...dbSnap.equipmentChecks],
  });

  return check;
}

export function mockPollIotDeviceTelemetry(
  deviceId: string,
  patch?: Partial<
    Pick<
      IoTDeviceTelemetry,
      | 'status'
      | 'reactorTempC'
      | 'condenserTempC'
      | 'burnerTempC'
      | 'pressureBar'
      | 'currentMaterialType'
      | 'currentInputWeightKg'
      | 'cleanOutputLiters'
      | 'dirtyOutputLiters'
      | 'reprocessOutputLiters'
      | 'residueKg'
      | 'isOnline'
    >
  >,
): IoTDeviceTelemetry {
  const dbSnap = readMockDatabase();
  const idx = dbSnap.iotDevices.findIndex((d) => d.id === deviceId);
  if (idx === -1) {
    throw new Error('Perangkat IoT FASPOL tidak ditemukan.');
  }
  const current = dbSnap.iotDevices[idx];
  const nextStatus = patch?.status ?? current.status;
  const nowIso = new Date().toISOString();

  // Compute realistic sensor drift when polling without explicit values
  const jitter = (range: number) =>
    Math.round((Math.random() * range * 2 - range) * 10) / 10;

  let nextReactor = current.reactorTempC;
  let nextCondenser = current.condenserTempC;
  let nextBurner = current.burnerTempC;
  let nextClean = current.cleanOutputLiters;
  let nextDirty = current.dirtyOutputLiters;
  let nextReprocess = current.reprocessOutputLiters;
  let nextPressure = current.pressureBar;

  if (!patch) {
    if (nextStatus === 'pirolisis_aktif') {
      nextReactor = Math.min(495, Math.max(415, Math.round(current.reactorTempC + jitter(6))));
      nextCondenser = Math.min(95, Math.max(52, Math.round(current.condenserTempC + jitter(3))));
      nextBurner = Math.min(585, Math.max(480, Math.round(current.burnerTempC + jitter(7))));
      nextPressure = Math.round(Math.min(1.25, Math.max(1.01, current.pressureBar + jitter(0.03))) * 100) / 100;
      const maxCapLiters = current.currentInputWeightKg * 0.85;
      const totalLiquid = nextClean + nextDirty + nextReprocess;
      if (totalLiquid < maxCapLiters) {
        nextClean = Math.round((nextClean + 0.6) * 10) / 10;
        if (Math.random() > 0.55) {
          nextDirty = Math.round((nextDirty + 0.2) * 10) / 10;
        }
        if (Math.random() > 0.72) {
          nextReprocess = Math.round((nextReprocess + 0.1) * 10) / 10;
        }
      }
    } else if (nextStatus === 'pemanasan') {
      nextReactor = Math.min(420, Math.round(current.reactorTempC + 14));
      nextCondenser = Math.min(62, Math.round(current.condenserTempC + 2));
      nextBurner = Math.min(510, Math.round(current.burnerTempC + 18));
      nextPressure = 1.03;
    } else if (nextStatus === 'pendinginan') {
      nextReactor = Math.max(34, Math.round(current.reactorTempC - 16));
      nextCondenser = Math.max(30, Math.round(current.condenserTempC - 3));
      nextBurner = Math.max(32, Math.round(current.burnerTempC - 22));
      nextPressure = 1.0;
    } else {
      nextReactor = Math.max(28, Math.round(30 + Math.abs(jitter(2))));
      nextCondenser = Math.max(27, Math.round(28 + Math.abs(jitter(1))));
      nextBurner = Math.max(28, Math.round(30 + Math.abs(jitter(2))));
      nextPressure = 1.0;
    }
  }

  const updated: IoTDeviceTelemetry = {
    ...current,
    ...patch,
    status: nextStatus,
    connectionStatus: 'terhubung',
    lastPayloadSource: patch ? current.lastPayloadSource : 'simulasi',
    reactorTempC: patch?.reactorTempC ?? nextReactor,
    condenserTempC: patch?.condenserTempC ?? nextCondenser,
    burnerTempC: patch?.burnerTempC ?? nextBurner,
    pressureBar: patch?.pressureBar ?? nextPressure,
    cleanOutputLiters: patch?.cleanOutputLiters ?? nextClean,
    dirtyOutputLiters: patch?.dirtyOutputLiters ?? nextDirty,
    reprocessOutputLiters: patch?.reprocessOutputLiters ?? nextReprocess,
    lastHeartbeatAt: nowIso,
  };

  const nextDevices = [...dbSnap.iotDevices];
  nextDevices[idx] = updated;
  writeMockDatabase({
    ...dbSnap,
    iotDevices: nextDevices,
  });
  return updated;
}

export function generateIotDeviceToken(deviceCode: string): string {
  const cleanCode = deviceCode
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 10);
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  let rand = '';
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const arr = new Uint8Array(12);
    window.crypto.getRandomValues(arr);
    for (let i = 0; i < arr.length; i += 1) {
      rand += chars[arr[i] % chars.length];
    }
  } else {
    rand = `${Math.random().toString(36).slice(2, 8)}${Math.random().toString(36).slice(2, 8)}`;
  }
  return `bsb-iot-${cleanCode}-${rand}`;
}

export interface RegisterIotDeviceInput {
  deviceCode: string;
  deviceName: string;
  location: string;
  capacityKg: number;
  connectionMode: IoTConnectionMode;
  externalEndpointUrl?: string;
}

export function mockRegisterIotDevice(
  input: RegisterIotDeviceInput,
  operatorName: string,
): IoTDeviceTelemetry {
  const dbSnap = readMockDatabase();
  const normalizedCode = input.deviceCode.trim().toUpperCase();
  if (dbSnap.iotDevices.some((d) => d.deviceCode.toUpperCase() === normalizedCode)) {
    throw new Error(`Kode unit ${normalizedCode} sudah terdaftar.`);
  }

  const nowIso = new Date().toISOString();
  const created: IoTDeviceTelemetry = {
    id: createId('dev'),
    deviceCode: normalizedCode,
    deviceName: input.deviceName.trim(),
    location: input.location.trim(),
    capacityKg: input.capacityKg,
    status: 'siaga',
    isOnline: input.connectionMode === 'simulasi',
    connectionMode: input.connectionMode,
    connectionStatus:
      input.connectionMode === 'simulasi' ? 'terhubung' : 'menunggu_data',
    deviceToken: generateIotDeviceToken(normalizedCode),
    externalEndpointUrl: input.externalEndpointUrl?.trim() || undefined,
    pollIntervalSec: 4,
    lastPayloadSource: input.connectionMode === 'simulasi' ? 'simulasi' : 'hardware_api',
    reactorTempC: 30,
    condenserTempC: 28,
    burnerTempC: 30,
    pressureBar: 1.0,
    currentMaterialType: 'PP',
    currentInputWeightKg: input.capacityKg,
    cleanOutputLiters: 0,
    dirtyOutputLiters: 0,
    reprocessOutputLiters: 0,
    residueKg: 0,
    operatorName,
    lastHeartbeatAt: nowIso,
  };

  writeMockDatabase({
    ...dbSnap,
    iotDevices: [...dbSnap.iotDevices, created],
  });
  return created;
}

export interface UpdateIotDeviceConnectionPatch {
  connectionMode?: IoTConnectionMode;
  connectionStatus?: IoTConnectionStatus;
  externalEndpointUrl?: string;
  pollIntervalSec?: number;
  rotateToken?: boolean;
}

export function mockUpdateIotDeviceConnection(
  deviceId: string,
  patch: UpdateIotDeviceConnectionPatch,
): IoTDeviceTelemetry {
  const dbSnap = readMockDatabase();
  const idx = dbSnap.iotDevices.findIndex((d) => d.id === deviceId);
  if (idx === -1) {
    throw new Error('Unit alat IoT tidak ditemukan.');
  }
  const current = dbSnap.iotDevices[idx];
  const nextMode = patch.connectionMode ?? current.connectionMode;
  const updated: IoTDeviceTelemetry = {
    ...current,
    connectionMode: nextMode,
    connectionStatus:
      patch.connectionStatus ??
      (nextMode === 'simulasi' ? 'terhubung' : current.connectionStatus),
    externalEndpointUrl:
      patch.externalEndpointUrl !== undefined
        ? patch.externalEndpointUrl.trim() || undefined
        : current.externalEndpointUrl,
    pollIntervalSec: patch.pollIntervalSec ?? current.pollIntervalSec ?? 4,
    deviceToken: patch.rotateToken
      ? generateIotDeviceToken(current.deviceCode)
      : current.deviceToken,
  };

  const nextDevices = [...dbSnap.iotDevices];
  nextDevices[idx] = updated;
  writeMockDatabase({
    ...dbSnap,
    iotDevices: nextDevices,
  });
  return updated;
}

export interface HardwareTelemetryPayload {
  eventId?: string;
  reactorTempC: number;
  condenserTempC: number;
  burnerTempC: number;
  pressureBar?: number;
  machineStatus?: EquipmentStatus;
  materialType?: MaterialType;
  inputWeightKg?: number;
  cleanOutputLiters?: number;
  dirtyOutputLiters?: number;
  reprocessOutputLiters?: number;
  residueKg?: number;
  batchCode?: string;
  notes?: string;
  saveCheckLog?: boolean;
  receivedAt?: string;
  sourceLabel?: string;
}

export function mockApplyHardwareTelemetry(
  deviceCode: string,
  payload: HardwareTelemetryPayload,
): { device: IoTDeviceTelemetry; createdCheck?: ProductionEquipmentCheck } {
  const dbSnap = readMockDatabase();
  const code = deviceCode.trim().toUpperCase();
  const idx = dbSnap.iotDevices.findIndex((d) => d.deviceCode.toUpperCase() === code);
  if (idx === -1) {
    throw new Error(`Unit ${code} tidak ditemukan.`);
  }

  const current = dbSnap.iotDevices[idx];
  const nowIso = payload.receivedAt ?? new Date().toISOString();
  const nextStatus = payload.machineStatus ?? current.status;
  const nextMat = payload.materialType ?? current.currentMaterialType;
  const nextWeight = payload.inputWeightKg ?? current.currentInputWeightKg;
  const nextClean = payload.cleanOutputLiters ?? current.cleanOutputLiters;
  const nextDirty = payload.dirtyOutputLiters ?? current.dirtyOutputLiters;
  const nextReprocess = payload.reprocessOutputLiters ?? current.reprocessOutputLiters;
  const nextResidue = payload.residueKg ?? current.residueKg;

  const updated: IoTDeviceTelemetry = {
    ...current,
    status: nextStatus,
    isOnline: true,
    connectionStatus: 'terhubung',
    lastPayloadSource: 'hardware_api',
    reactorTempC: payload.reactorTempC,
    condenserTempC: payload.condenserTempC,
    burnerTempC: payload.burnerTempC,
    pressureBar: payload.pressureBar ?? current.pressureBar,
    currentMaterialType: nextMat,
    currentInputWeightKg: nextWeight,
    cleanOutputLiters: nextClean,
    dirtyOutputLiters: nextDirty,
    reprocessOutputLiters: nextReprocess,
    residueKg: nextResidue,
    lastHeartbeatAt: nowIso,
  };

  const nextDevices = [...dbSnap.iotDevices];
  nextDevices[idx] = updated;

  const alertLevel = evaluateEquipmentAlert({
    reactorTempC: updated.reactorTempC,
    condenserTempC: updated.condenserTempC,
    burnerTempC: updated.burnerTempC,
    machineStatus: updated.status,
  });

  const shouldSaveCheck = Boolean(payload.saveCheckLog || alertLevel !== 'normal');
  const alreadyExists = Boolean(
    payload.eventId && dbSnap.equipmentChecks.some((c) => c.id === payload.eventId),
  );

  let createdCheck: ProductionEquipmentCheck | undefined;
  let nextChecks = dbSnap.equipmentChecks;
  if (shouldSaveCheck && !alreadyExists) {
    createdCheck = {
      id: payload.eventId ?? createId('chk'),
      checkCode: generateCode('BSB-IOT'),
      deviceId: updated.id,
      deviceCode: updated.deviceCode,
      deviceName: updated.deviceName,
      batchCode: payload.batchCode || undefined,
      materialType: nextMat,
      inputWeightKg: nextWeight,
      reactorTempC: updated.reactorTempC,
      condenserTempC: updated.condenserTempC,
      burnerTempC: updated.burnerTempC,
      machineStatus: updated.status,
      alertLevel,
      cleanOutputLiters: nextClean,
      dirtyOutputLiters: nextDirty,
      reprocessOutputLiters: nextReprocess,
      residueKg: nextResidue,
      source: 'iot_sensor',
      notes:
        payload.notes ||
        `Data masuk otomatis dari perangkat lapangan (${payload.sourceLabel ?? 'API Hardware'}).`,
      checkedBy: `Sensor ${updated.deviceCode} (${payload.sourceLabel === 'http_pull' ? 'Gateway Pull' : 'HTTP Push'})`,
      checkedAt: nowIso,
    };
    nextChecks = [createdCheck, ...dbSnap.equipmentChecks];
  }

  writeMockDatabase({
    ...dbSnap,
    iotDevices: nextDevices,
    equipmentChecks: nextChecks,
  });

  return { device: updated, createdCheck };
}

export interface PublicVisitLookupResult {
  ticketCode: string;
  institutionName: string;
  picName: string;
  visitDate: string;
  participantCount: number;
  status: VisitBooking['status'];
  adminNotes?: string;
  updatedAt?: string;
}

export function mockLookupVisitByTicket(
  ticketCode: string,
): PublicVisitLookupResult | null {
  const normalized = ticketCode.trim().toUpperCase();
  if (!normalized) return null;
  const dbSnap = readMockDatabase();
  const found = dbSnap.visits.find(
    (v) => v.ticketCode.trim().toUpperCase() === normalized,
  );
  if (!found) return null;
  const rawTs = found.updatedAt ?? found.createdAt;
  let updatedAt: string | undefined;
  if (typeof rawTs === 'string') {
    updatedAt = rawTs;
  } else if (
    rawTs &&
    typeof rawTs === 'object' &&
    'toDate' in rawTs &&
    typeof (rawTs as { toDate?: () => Date }).toDate === 'function'
  ) {
    updatedAt = (rawTs as { toDate: () => Date }).toDate().toISOString();
  }
  return {
    ticketCode: found.ticketCode,
    institutionName: found.institutionName,
    picName: found.picName,
    visitDate: found.visitDate,
    participantCount: found.participantCount,
    status: found.status,
    adminNotes: found.adminNotes,
    updatedAt,
  };
}

/* ==================== HERO SLIDES MANAGEMENT ==================== */

export function mockSaveHeroSlides(slides: HeroSlide[]): HeroSlide[] {
  const dbSnap = readMockDatabase();
  const nowIso = new Date().toISOString();
  const normalized: HeroSlide[] = slides.map((s, idx) => ({
    id: s.id || createId('hero'),
    title: s.title.trim() || `Slide Beranda ${idx + 1}`,
    caption: s.caption.trim(),
    imageUrl: s.imageUrl.trim(),
    isActive: Boolean(s.isActive),
    order: idx + 1,
    updatedAt: nowIso,
  }));

  const nextDb: MockDatabaseSnapshot = {
    ...dbSnap,
    heroSlides: normalized,
  };

  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(MOCK_DB_STORAGE_KEY, JSON.stringify(nextDb));
    } catch {
      throw new Error(
        'Ukuran gambar terlalu besar untuk penyimpanan browser. Gunakan gambar lebih kecil atau masukkan URL gambar.',
      );
    }
    notifyMockStoreChanged();
  }
  return normalized;
}

export function mockResetHeroSlides(): HeroSlide[] {
  const dbSnap = readMockDatabase();
  const defaults = INITIAL_HERO_SLIDES.map((s) => ({ ...s }));
  writeMockDatabase({
    ...dbSnap,
    heroSlides: defaults,
  });
  return defaults;
}

/* ==================== WORKER DATA MANAGEMENT ==================== */

export interface WorkerInputPayload {
  fullName: string;
  position: string;
  phone: string;
  address: string;
  joinDate?: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  photoUrl?: string;
  notes?: string;
  workStatus?: WorkerWorkStatus;
  verificationStatus?: WorkerVerificationStatus;
}

function findDuplicateWorkerByPhone(
  workers: BsbWorker[],
  phone: string,
  excludeId?: string,
): BsbWorker | undefined {
  const targetDigits = normalizePhoneDigits(phone);
  return workers.find(
    (w) =>
      w.id !== excludeId &&
      normalizePhoneDigits(w.phone) === targetDigits,
  );
}

export function mockSubmitPublicWorker(input: WorkerInputPayload): BsbWorker {
  const dbSnap = readMockDatabase();
  const duplicate = findDuplicateWorkerByPhone(dbSnap.workers, input.phone);
  if (duplicate) {
    throw new Error(
      `Nomor WhatsApp/HP "${input.phone}" sudah terdaftar atas nama ${duplicate.fullName} (${duplicate.workerCode}). Hubungi Sekretaris atau Admin BSB jika ingin memperbarui data.`,
    );
  }
  const nowIso = new Date().toISOString();
  const created: BsbWorker = {
    id: createId('wrk'),
    workerCode: generateCode('BSB-PKJ'),
    fullName: input.fullName.trim(),
    position: input.position.trim(),
    phone: input.phone.trim(),
    address: input.address.trim(),
    joinDate: input.joinDate || getDateISO(0),
    workStatus: 'aktif',
    verificationStatus: 'menunggu_verifikasi',
    emergencyContactName: input.emergencyContactName.trim(),
    emergencyContactPhone: input.emergencyContactPhone.trim(),
    photoUrl: input.photoUrl?.trim() || undefined,
    notes: input.notes?.trim() || undefined,
    submissionSource: 'form_mandiri',
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  writeMockDatabase({
    ...dbSnap,
    workers: [created, ...dbSnap.workers],
  });
  return created;
}

export function mockCreateWorkerStaff(
  input: WorkerInputPayload,
  staffName: string,
): BsbWorker {
  const dbSnap = readMockDatabase();
  const duplicate = findDuplicateWorkerByPhone(dbSnap.workers, input.phone);
  if (duplicate) {
    throw new Error(
      `Nomor WhatsApp/HP "${input.phone}" sudah terdaftar atas nama ${duplicate.fullName} (${duplicate.workerCode}).`,
    );
  }
  const nowIso = new Date().toISOString();
  const verificationStatus: WorkerVerificationStatus =
    input.verificationStatus ?? 'terverifikasi';
  const created: BsbWorker = {
    id: createId('wrk'),
    workerCode: generateCode('BSB-PKJ'),
    fullName: input.fullName.trim(),
    position: input.position.trim(),
    phone: input.phone.trim(),
    address: input.address.trim(),
    joinDate: input.joinDate || getDateISO(0),
    workStatus: input.workStatus ?? 'aktif',
    verificationStatus,
    emergencyContactName: input.emergencyContactName.trim(),
    emergencyContactPhone: input.emergencyContactPhone.trim(),
    photoUrl: input.photoUrl?.trim() || undefined,
    notes: input.notes?.trim() || undefined,
    submissionSource: 'manual_staf',
    verifiedBy: verificationStatus === 'terverifikasi' ? staffName : undefined,
    verifiedAt: verificationStatus === 'terverifikasi' ? nowIso : undefined,
    createdAt: nowIso,
    updatedAt: nowIso,
  };
  writeMockDatabase({
    ...dbSnap,
    workers: [created, ...dbSnap.workers],
  });
  return created;
}

export function mockUpdateWorkerStaff(
  workerId: string,
  patch: Partial<WorkerInputPayload>,
  staffName: string,
): BsbWorker {
  const dbSnap = readMockDatabase();
  const idx = dbSnap.workers.findIndex((w) => w.id === workerId);
  if (idx === -1) {
    throw new Error('Data pekerja tidak ditemukan.');
  }
  const current = dbSnap.workers[idx];
  if (patch.phone !== undefined) {
    const duplicate = findDuplicateWorkerByPhone(
      dbSnap.workers,
      patch.phone,
      workerId,
    );
    if (duplicate) {
      throw new Error(
        `Nomor WhatsApp/HP "${patch.phone}" sudah digunakan oleh pekerja lain (${duplicate.fullName}).`,
      );
    }
  }
  const nowIso = new Date().toISOString();
  const nextVerification =
    patch.verificationStatus ?? current.verificationStatus;
  const updated: BsbWorker = {
    ...current,
    fullName: patch.fullName !== undefined ? patch.fullName.trim() : current.fullName,
    position: patch.position !== undefined ? patch.position.trim() : current.position,
    phone: patch.phone !== undefined ? patch.phone.trim() : current.phone,
    address: patch.address !== undefined ? patch.address.trim() : current.address,
    joinDate: patch.joinDate !== undefined ? patch.joinDate : current.joinDate,
    emergencyContactName:
      patch.emergencyContactName !== undefined
        ? patch.emergencyContactName.trim()
        : current.emergencyContactName,
    emergencyContactPhone:
      patch.emergencyContactPhone !== undefined
        ? patch.emergencyContactPhone.trim()
        : current.emergencyContactPhone,
    photoUrl:
      patch.photoUrl !== undefined
        ? patch.photoUrl.trim() || undefined
        : current.photoUrl,
    notes:
      patch.notes !== undefined ? patch.notes.trim() || undefined : current.notes,
    workStatus: patch.workStatus ?? current.workStatus,
    verificationStatus: nextVerification,
    verifiedBy:
      nextVerification === 'terverifikasi'
        ? current.verifiedBy ?? staffName
        : undefined,
    verifiedAt:
      nextVerification === 'terverifikasi'
        ? current.verifiedAt ?? nowIso
        : undefined,
    updatedAt: nowIso,
  };
  const nextWorkers = [...dbSnap.workers];
  nextWorkers[idx] = updated;
  writeMockDatabase({
    ...dbSnap,
    workers: nextWorkers,
  });
  return updated;
}

export function mockVerifyWorkerStaff(
  workerId: string,
  verifierName: string,
): BsbWorker {
  return mockUpdateWorkerStaff(
    workerId,
    { verificationStatus: 'terverifikasi' },
    verifierName,
  );
}

export function mockDeleteWorkerAdmin(
  workerId: string,
  requesterRole: UserRole,
): void {
  if (requesterRole !== 'admin') {
    throw new Error(
      'Akses ditolak (403): Hanya Admin Utama yang berwenang menghapus permanen data pekerja.',
    );
  }
  const dbSnap = readMockDatabase();
  writeMockDatabase({
    ...dbSnap,
    workers: dbSnap.workers.filter((w) => w.id !== workerId),
  });
}


