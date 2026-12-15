import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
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
import { upsertBridgeDevices } from './iotServerBridge';
import {
  evaluateEquipmentAlert,
  generateCode,
  getDateISO,
  normalizePhoneDigits,
} from './validators';

export interface ServerAccountRecord {
  profile: UserProfile;
  passwordHash: string; // scrypt "salt:hex"
}

export interface ServerDatabaseSnapshot {
  accounts: ServerAccountRecord[];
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

export interface RegisterIotDeviceInput {
  deviceCode: string;
  deviceName: string;
  location: string;
  capacityKg: number;
  connectionMode: IoTConnectionMode;
  externalEndpointUrl?: string;
}

export interface UpdateIotDeviceConnectionPatch {
  connectionMode?: IoTConnectionMode;
  connectionStatus?: IoTConnectionStatus;
  externalEndpointUrl?: string;
  pollIntervalSec?: number;
  rotateToken?: boolean;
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

const DB_FILE_PATH = path.join(os.tmpdir(), 'bsb-platform-db-v1.json');

declare global {
  var __bsbServerDbState: ServerDatabaseSnapshot | undefined;
  var __bsbSessionSecret: string | undefined;
}

function getSessionSecret(): string {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16) {
    return process.env.SESSION_SECRET.trim();
  }
  if (!globalThis.__bsbSessionSecret) {
    globalThis.__bsbSessionSecret = crypto.randomBytes(32).toString('hex');
  }
  return globalThis.__bsbSessionSecret;
}

export function hashServerPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyServerPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function issueSessionToken(user: UserProfile): string {
  const payloadObj = {
    uid: user.uid,
    role: user.role,
    iat: Date.now(),
    exp: Date.now() + 1000 * 60 * 60 * 12,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(payloadB64)
    .digest('base64url');
  return `${payloadB64}.${sig}`;
}

export function verifySessionToken(token: string): UserProfile | null {
  if (!token || !token.includes('.')) return null;
  const [payloadB64, sigB64] = token.split('.');
  if (!payloadB64 || !sigB64) return null;
  try {
    const expectedSig = crypto
      .createHmac('sha256', getSessionSecret())
      .update(payloadB64)
      .digest('base64url');
    const a = Buffer.from(sigB64, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }
    const decoded = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8'),
    ) as { uid?: string; exp?: number };
    if (!decoded.uid || typeof decoded.exp !== 'number' || Date.now() > decoded.exp) {
      return null;
    }
    const db = loadServerDatabase();
    const account = db.accounts.find((acc) => acc.profile.uid === decoded.uid);
    return account ? { ...account.profile } : null;
  } catch {
    return null;
  }
}

function createId(prefix: string): string {
  return `${prefix}-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
}

function buildDefaultAccounts(): ServerAccountRecord[] {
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
      passwordHash: hashServerPassword(process.env.DEMO_ADMIN_PASSWORD || 'bsbadmin123'),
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
      passwordHash: hashServerPassword(process.env.DEMO_STAFF_PASSWORD || 'bsbstaf123'),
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
      passwordHash: hashServerPassword('perumahan123'),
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
      passwordHash: hashServerPassword('pembeli123'),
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

function buildDefaultDatabase(): ServerDatabaseSnapshot {
  return {
    accounts: buildDefaultAccounts(),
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

function syncIotRegistryToBridge(devices: IoTDeviceTelemetry[]): void {
  upsertBridgeDevices(
    devices.map((d) => ({
      deviceCode: d.deviceCode,
      deviceName: d.deviceName,
      connectionMode: d.connectionMode,
      deviceToken: d.deviceToken,
      externalEndpointUrl: d.externalEndpointUrl,
    })),
  );
}

export function loadServerDatabase(): ServerDatabaseSnapshot {
  if (globalThis.__bsbServerDbState) {
    return globalThis.__bsbServerDbState;
  }

  let loaded: ServerDatabaseSnapshot | null = null;
  try {
    if (fs.existsSync(DB_FILE_PATH)) {
      const raw = fs.readFileSync(DB_FILE_PATH, 'utf8');
      const parsed = JSON.parse(raw) as Partial<ServerDatabaseSnapshot>;
      const defaults = buildDefaultDatabase();
      if (parsed && typeof parsed === 'object' && Array.isArray(parsed.accounts)) {
        loaded = {
          accounts: parsed.accounts.length > 0 ? parsed.accounts : defaults.accounts,
          products: Array.isArray(parsed.products) ? parsed.products : defaults.products,
          partners: Array.isArray(parsed.partners) ? parsed.partners : defaults.partners,
          metrics: parsed.metrics ?? defaults.metrics,
          orders: Array.isArray(parsed.orders) ? parsed.orders : defaults.orders,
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
            : defaults.paymentConfig,
          iotDevices: Array.isArray(parsed.iotDevices) ? parsed.iotDevices : defaults.iotDevices,
          equipmentChecks: Array.isArray(parsed.equipmentChecks)
            ? parsed.equipmentChecks
            : defaults.equipmentChecks,
          heroSlides:
            Array.isArray(parsed.heroSlides) && parsed.heroSlides.length > 0
              ? [...parsed.heroSlides].sort((a, b) => a.order - b.order)
              : defaults.heroSlides,
          workers: Array.isArray(parsed.workers) ? parsed.workers : defaults.workers,
        };
      }
    }
  } catch {
    loaded = null;
  }

  const db = loaded ?? buildDefaultDatabase();
  globalThis.__bsbServerDbState = db;
  syncIotRegistryToBridge(db.iotDevices);
  return db;
}

function persistServerDatabase(db: ServerDatabaseSnapshot): void {
  globalThis.__bsbServerDbState = db;
  try {
    fs.writeFileSync(DB_FILE_PATH, JSON.stringify(db), 'utf8');
  } catch {
    // Non-fatal in ephemeral containers
  }
}

export function getPublicBootstrapData() {
  const db = loadServerDatabase();
  return {
    products: db.products.filter((p) => p.isActive),
    partners: db.partners,
    metrics: db.metrics,
    heroSlides: [...db.heroSlides].filter((s) => s.isActive).sort((a, b) => a.order - b.order),
    paymentConfig: db.paymentConfig,
  };
}

export function getPortalStateForUser(user: UserProfile) {
  const db = loadServerDatabase();
  const isStaff = user.role === 'admin' || user.role === 'sekretaris';
  const isAdmin = user.role === 'admin';

  if (!isStaff) {
    return {
      userProfile: user,
      products: db.products.filter((p) => p.isActive),
      partners: db.partners,
      metrics: db.metrics,
      heroSlides: [...db.heroSlides].filter((s) => s.isActive).sort((a, b) => a.order - b.order),
      paymentConfig: db.paymentConfig,
      buyerOrders: db.orders.filter((o) => o.buyerId === user.uid),
      housingDeposits: db.housingDeposits.filter((d) => d.housingUnitId === user.uid),
      buyerPayments: db.payments.filter(
        (p) => p.payerId === user.uid || p.recipientId === user.uid,
      ),
      housingPayments: db.payments.filter(
        (p) => p.payerId === user.uid || p.recipientId === user.uid,
      ),
    };
  }

  return {
    userProfile: user,
    products: db.products.filter((p) => p.isActive),
    partners: db.partners,
    metrics: db.metrics,
    heroSlides: [...db.heroSlides].filter((s) => s.isActive).sort((a, b) => a.order - b.order),
    paymentConfig: db.paymentConfig,
    buyerOrders: db.orders.filter((o) => o.buyerId === user.uid),
    housingDeposits: db.housingDeposits.filter((d) => d.housingUnitId === user.uid),
    buyerPayments: db.payments.filter(
      (p) => p.payerId === user.uid || p.recipientId === user.uid,
    ),
    housingPayments: db.payments.filter(
      (p) => p.payerId === user.uid || p.recipientId === user.uid,
    ),
    adminProducts: db.products,
    adminOrders: db.orders,
    adminVisits: db.visits,
    adminRawStocks: db.rawStocks,
    adminBatches: db.batches,
    adminDistributions: db.distributions,
    adminLedger: db.ledger,
    adminHousingDeposits: db.housingDeposits,
    adminPayments: db.payments,
    adminIotDevices: isAdmin
      ? db.iotDevices
      : db.iotDevices.map((d) => ({ ...d, deviceToken: '••••••••' })),
    adminEquipmentChecks: db.equipmentChecks,
    adminHeroSlides: [...db.heroSlides].sort((a, b) => a.order - b.order),
    adminWorkers: db.workers,
    portalUsers: db.accounts.map((a) => ({ ...a.profile })),
  };
}

export function serverLoginWithCredentials(
  email: string,
  password: string,
): { profile: UserProfile; token: string } {
  const db = loadServerDatabase();
  const cleanEmail = email.trim().toLowerCase();
  const match = db.accounts.find((a) => a.profile.email.toLowerCase() === cleanEmail);
  if (!match || !verifyServerPassword(password, match.passwordHash)) {
    throw new Error('Email atau password tidak sesuai.');
  }
  const profile = { ...match.profile };
  return { profile, token: issueSessionToken(profile) };
}

export function serverLoginQuickRole(role: UserRole): { profile: UserProfile; token: string } {
  const db = loadServerDatabase();
  const match = db.accounts.find((a) => a.profile.role === role);
  if (!match) {
    throw new Error(`Akun demo untuk peran "${role}" tidak ditemukan.`);
  }
  const profile = { ...match.profile };
  return { profile, token: issueSessionToken(profile) };
}

export function serverRegisterAccount(payload: {
  displayName: string;
  email: string;
  password: string;
  role: 'pembeli' | 'perumahan';
  phone?: string;
  address?: string;
}): { profile: UserProfile; token: string } {
  const db = loadServerDatabase();
  const cleanEmail = payload.email.trim().toLowerCase();
  if (db.accounts.some((a) => a.profile.email.toLowerCase() === cleanEmail)) {
    throw new Error('Email ini sudah digunakan oleh akun lain.');
  }
  const uid = createId(payload.role === 'perumahan' ? 'srv-prh' : 'srv-buy');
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
  const nextDb: ServerDatabaseSnapshot = {
    ...db,
    accounts: [
      ...db.accounts,
      { profile, passwordHash: hashServerPassword(payload.password) },
    ],
  };
  persistServerDatabase(nextDb);
  return { profile, token: issueSessionToken(profile) };
}

export function serverUpdateProfile(
  uid: string,
  payload: UpdateProfilePayload,
): UserProfile {
  const db = loadServerDatabase();
  const idx = db.accounts.findIndex((a) => a.profile.uid === uid);
  if (idx === -1) throw new Error('Akun aktif tidak ditemukan.');

  const cleanEmail = payload.email.trim().toLowerCase();
  if (
    db.accounts.some(
      (a) => a.profile.uid !== uid && a.profile.email.toLowerCase() === cleanEmail,
    )
  ) {
    throw new Error('Email sudah digunakan akun lain.');
  }

  const existing = db.accounts[idx].profile;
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

  const nextAccounts = [...db.accounts];
  nextAccounts[idx] = { ...db.accounts[idx], profile: updated };
  persistServerDatabase({ ...db, accounts: nextAccounts });
  return updated;
}

export function serverChangePassword(
  uid: string,
  currentPassword: string,
  newPassword: string,
): void {
  const db = loadServerDatabase();
  const idx = db.accounts.findIndex((a) => a.profile.uid === uid);
  if (idx === -1) throw new Error('Akun aktif tidak ditemukan.');
  if (!verifyServerPassword(currentPassword, db.accounts[idx].passwordHash)) {
    throw new Error('Password saat ini tidak cocok.');
  }
  const nextAccounts = [...db.accounts];
  nextAccounts[idx] = {
    ...db.accounts[idx],
    passwordHash: hashServerPassword(newPassword),
  };
  persistServerDatabase({ ...db, accounts: nextAccounts });
}

export function serverResetDemoData(): ServerDatabaseSnapshot {
  const defaults = buildDefaultDatabase();
  persistServerDatabase(defaults);
  syncIotRegistryToBridge(defaults.iotDevices);
  return defaults;
}

/* ==================== VISITS ==================== */

export function serverSubmitVisitBooking(
  payload: Omit<VisitBooking, 'id' | 'status' | 'createdAt' | 'updatedAt'>,
): VisitBooking {
  const db = loadServerDatabase();
  const newVisit: VisitBooking = {
    id: createId('vis'),
    ...payload,
    status: 'menunggu',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };
  persistServerDatabase({ ...db, visits: [newVisit, ...db.visits] });
  return newVisit;
}

export function serverLookupVisitByTicket(ticketCode: string) {
  const normalized = ticketCode.trim().toUpperCase();
  if (!normalized) return null;
  const db = loadServerDatabase();
  const found = db.visits.find((v) => v.ticketCode.trim().toUpperCase() === normalized);
  if (!found) return null;
  return {
    ticketCode: found.ticketCode,
    institutionName: found.institutionName,
    picName: found.picName,
    visitDate: found.visitDate,
    participantCount: found.participantCount,
    status: found.status,
    adminNotes: found.adminNotes,
    updatedAt: typeof found.updatedAt === 'string' ? found.updatedAt : undefined,
  };
}

export function serverUpdateVisitStatus(
  bookingId: string,
  status: VisitStatus,
  adminNotes?: string,
): void {
  const db = loadServerDatabase();
  const target = db.visits.find((v) => v.id === bookingId);
  if (!target) throw new Error('Data kunjungan tidak ditemukan.');
  if (target.status === 'selesai') {
    throw new Error(
      'Kunjungan yang sudah berstatus Selesai otomatis terkunci dan tidak dapat diubah lagi.',
    );
  }
  persistServerDatabase({
    ...db,
    visits: db.visits.map((v) =>
      v.id === bookingId
        ? { ...v, status, adminNotes, updatedAt: new Date().toISOString() }
        : v,
    ),
  });
}

/* ==================== ORDERS & ATOMIC STOCK RESERVATION ==================== */

export function serverCreateBuyerOrder(
  orderInput: Omit<Order, 'id' | 'createdAt' | 'updatedAt'>,
): Order {
  const db = loadServerDatabase();
  const nextProducts = [...db.products];
  const nowIso = new Date().toISOString();

  // Validate and immediately reserve (deduct) stock upon checkout!
  for (const item of orderInput.items) {
    const pIdx = nextProducts.findIndex((p) => p.id === item.productId);
    if (pIdx === -1 || !nextProducts[pIdx].isActive) {
      throw new Error(`Produk "${item.productName}" tidak tersedia atau nonaktif.`);
    }
    if (nextProducts[pIdx].stock < item.quantity) {
      throw new Error(
        `Stok "${nextProducts[pIdx].name}" tersisa ${nextProducts[pIdx].stock} ${nextProducts[pIdx].unit}. Kurangi jumlah pesanan Anda.`,
      );
    }
    nextProducts[pIdx] = {
      ...nextProducts[pIdx],
      stock: Math.max(nextProducts[pIdx].stock - item.quantity, 0),
      updatedAt: nowIso,
    };
  }

  const clamped = clampToBanjarnegara(orderInput.deliveryLat, orderInput.deliveryLng);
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

  persistServerDatabase({
    ...db,
    products: nextProducts,
    orders: [created, ...db.orders],
    payments: [newPayment, ...db.payments],
  });
  return created;
}

export function serverCancelBuyerOrder(orderId: string, requesterUid: string): void {
  const db = loadServerDatabase();
  const target = db.orders.find((o) => o.id === orderId);
  if (!target) throw new Error('Pesanan tidak ditemukan.');
  if (target.buyerId !== requesterUid) {
    throw new Error('Anda hanya dapat membatalkan pesanan milik akun Anda sendiri.');
  }
  if (target.status !== 'pesan') {
    throw new Error('Pesanan hanya dapat dibatalkan oleh pembeli saat status masih Pesan.');
  }

  const nowIso = new Date().toISOString();
  const nextProducts = [...db.products];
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

  persistServerDatabase({
    ...db,
    products: nextProducts,
    orders: db.orders.map((o) =>
      o.id === orderId
        ? {
            ...o,
            status: 'dibatalkan',
            paymentStatus: o.paymentStatus === 'terkonfirmasi' ? o.paymentStatus : 'ditolak',
            updatedAt: nowIso,
          }
        : o,
    ),
    payments: db.payments.map((p) =>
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

export function serverUpdateOrderStatusStaff(
  orderId: string,
  nextStatus: OrderStatus,
  notes: string | undefined,
  recordedBy: string,
): { ledgerAdded?: FinancialLedgerEntry } {
  const db = loadServerDatabase();
  const idx = db.orders.findIndex((o) => o.id === orderId);
  if (idx === -1) throw new Error('Pesanan tidak ditemukan.');

  const liveOrder = db.orders[idx];
  if (liveOrder.status === nextStatus) return {};

  const allowed = VALID_ORDER_TRANSITIONS[liveOrder.status] ?? [];
  if (!allowed.includes(nextStatus)) {
    throw new Error(
      `Transisi status pesanan dari "${liveOrder.status}" ke "${nextStatus}" tidak valid.`,
    );
  }

  const nowIso = new Date().toISOString();
  const nextProducts = [...db.products];

  // Since stock is reserved at order creation ('pesan'), restore on cancellation from any active state
  if (nextStatus === 'dibatalkan') {
    for (const item of liveOrder.items) {
      const pIdx = nextProducts.findIndex((p) => p.id === item.productId);
      if (pIdx >= 0) {
        nextProducts[pIdx] = {
          ...nextProducts[pIdx],
          stock: nextProducts[pIdx].stock + item.quantity,
          updatedAt: nowIso,
        };
      }
    }
  }

  let nextLedger = [...db.ledger];
  let ledgerAdded: FinancialLedgerEntry | undefined;

  if (nextStatus === 'selesai' && liveOrder.totalAmount > 0) {
    const alreadyPosted = nextLedger.some((l) => l.referenceCode === liveOrder.orderCode);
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
        createdAt: nowIso,
      };
      nextLedger = [ledgerAdded, ...nextLedger];
    }
  }

  const nextOrders = [...db.orders];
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
      ? db.payments.map((p) =>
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
        ? db.payments.map((p) =>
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
        : db.payments;

  persistServerDatabase({
    ...db,
    products: nextProducts,
    orders: nextOrders,
    ledger: nextLedger,
    payments: nextPayments,
  });

  return { ledgerAdded };
}

/* ==================== PRODUCTS, RAW STOCK, PRODUCTION, DISTRIBUTIONS, LEDGER ==================== */

export function serverSaveProduct(product: Product): void {
  const db = loadServerDatabase();
  const idx = db.products.findIndex((p) => p.id === product.id);
  const nextProducts = [...db.products];
  const updated: Product = { ...product, updatedAt: new Date().toISOString() };
  if (idx >= 0) {
    nextProducts[idx] = updated;
  } else {
    nextProducts.unshift(updated);
  }
  persistServerDatabase({ ...db, products: nextProducts });
}

export function serverDeleteProduct(productId: string): void {
  const db = loadServerDatabase();
  persistServerDatabase({
    ...db,
    products: db.products.filter((p) => p.id !== productId),
  });
}

export function serverAddRawMaterial(
  entry: Omit<RawMaterialStock, 'id' | 'createdAt'>,
): RawMaterialStock {
  const db = loadServerDatabase();
  const created: RawMaterialStock = {
    id: createId('raw'),
    ...entry,
    createdAt: new Date().toISOString(),
  };
  persistServerDatabase({ ...db, rawStocks: [created, ...db.rawStocks] });
  return created;
}

export function serverAddProductionBatch(
  batch: Omit<ProductionBatch, 'id' | 'createdAt'>,
): ProductionBatch {
  const db = loadServerDatabase();
  const created: ProductionBatch = {
    id: createId('batch'),
    ...batch,
    createdAt: new Date().toISOString(),
  };

  const nextProducts = db.products.map((p) => {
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
    ...db.metrics,
    plasticProcessedTons:
      Math.round((db.metrics.plasticProcessedTons + batch.inputWeightKg / 1000) * 100) / 100,
    petasolProducedLiters: db.metrics.petasolProducedLiters + batch.outputPetasolLiters,
    updatedAt: new Date().toISOString(),
  };

  persistServerDatabase({
    ...db,
    batches: [created, ...db.batches],
    products: nextProducts,
    metrics: nextMetrics,
  });
  return created;
}

export function serverAddDistribution(
  dist: Omit<Distribution, 'id' | 'createdAt'>,
): Distribution {
  const db = loadServerDatabase();
  const nextProducts = [...db.products];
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
  persistServerDatabase({
    ...db,
    products: nextProducts,
    distributions: [created, ...db.distributions],
  });
  return created;
}

export function serverAddLedgerEntry(
  entry: Omit<FinancialLedgerEntry, 'id' | 'createdAt'>,
): FinancialLedgerEntry {
  const db = loadServerDatabase();
  const created: FinancialLedgerEntry = {
    id: createId('led'),
    ...entry,
    createdAt: new Date().toISOString(),
  };
  persistServerDatabase({ ...db, ledger: [created, ...db.ledger] });
  return created;
}

/* ==================== HOUSING DEPOSITS & ACCURATE CASH LEDGER ==================== */

export function serverCreateHousingDeposit(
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
  const db = loadServerDatabase();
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
  persistServerDatabase({
    ...db,
    housingDeposits: [created, ...db.housingDeposits],
  });
  return created;
}

export function serverDeleteHousingDeposit(depositId: string, requesterUid: string): void {
  const db = loadServerDatabase();
  const target = db.housingDeposits.find((d) => d.id === depositId);
  if (!target) throw new Error('Data setoran tidak ditemukan.');
  if (target.housingUnitId !== requesterUid) {
    throw new Error('Anda hanya dapat membatalkan pengajuan milik unit Anda sendiri.');
  }
  if (target.status !== 'diajukan') {
    throw new Error('Hanya pengajuan berstatus Diajukan yang dapat dibatalkan.');
  }
  persistServerDatabase({
    ...db,
    housingDeposits: db.housingDeposits.filter((d) => d.id !== depositId),
  });
}

export function serverUpdateHousingDepositStaff(
  depositId: string,
  input: VerifyHousingDepositInput,
  recorderName: string,
): {
  rawAdded?: RawMaterialStock;
  ledgerAdded?: FinancialLedgerEntry;
  alreadyVerified?: boolean;
} {
  const db = loadServerDatabase();
  const idx = db.housingDeposits.findIndex((d) => d.id === depositId);
  if (idx === -1) throw new Error('Data setoran perumahan tidak ditemukan.');

  const liveDeposit = db.housingDeposits[idx];

  if (input.nextStatus === 'dijemput_diterima') {
    if (liveDeposit.status === 'tertimbang_tercatat') {
      return { alreadyVerified: true };
    }
    const nextDeposits = [...db.housingDeposits];
    nextDeposits[idx] = {
      ...liveDeposit,
      status: 'dijemput_diterima',
      adminNotes: input.adminNotes || liveDeposit.adminNotes,
      updatedAt: new Date().toISOString(),
    };
    persistServerDatabase({ ...db, housingDeposits: nextDeposits });
    return {};
  }

  if (liveDeposit.status === 'tertimbang_tercatat') {
    return { alreadyVerified: true };
  }

  const finalWeight =
    input.verifiedWeightKg && input.verifiedWeightKg > 0
      ? input.verifiedWeightKg
      : liveDeposit.estimatedWeightKg;
  const fallbackRate = HOUSING_MATERIAL_RATES[liveDeposit.materialType]?.ratePerKg ?? 2800;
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
  const nowIso = new Date().toISOString();

  const nextDeposits = [...db.housingDeposits];
  nextDeposits[idx] = {
    ...liveDeposit,
    status: 'tertimbang_tercatat',
    verifiedWeightKg: finalWeight,
    isActualWeight: true,
    actualUnitPriceRp: finalRate,
    actualValueRp: finalValue,
    estimatedValueRp: finalValue,
    incentivePaymentStatus: paymentStatus,
    incentivePaidAt: paymentStatus === 'terbayar' ? nowIso : undefined,
    adminNotes: input.adminNotes,
    updatedAt: nowIso,
  };

  let nextRawStocks = [...db.rawStocks];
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
      createdAt: nowIso,
    };
    nextRawStocks = [rawAdded, ...nextRawStocks];
  }

  // Only record expense to ledger when incentive is actually marked as paid ('terbayar'),
  // NOT prematurely while status is still 'menunggu_pembayaran'!
  let nextLedger = [...db.ledger];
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
      createdAt: nowIso,
    };
    nextLedger = [ledgerAdded, ...nextLedger];
  }

  let nextPayments = [...db.payments];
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

  persistServerDatabase({
    ...db,
    housingDeposits: nextDeposits,
    rawStocks: nextRawStocks,
    ledger: nextLedger,
    payments: nextPayments,
  });

  return { rawAdded, ledgerAdded };
}

export function serverUpdateHousingIncentiveStatus(
  depositId: string,
  paymentStatus: IncentivePaymentStatus,
  recorderName: string,
): void {
  const db = loadServerDatabase();
  const target = db.housingDeposits.find((d) => d.id === depositId);
  if (!target) throw new Error('Data setoran perumahan tidak ditemukan.');
  const nowIso = new Date().toISOString();
  const amount =
    target.isActualWeight && target.actualValueRp !== undefined
      ? target.actualValueRp
      : target.estimatedValueRp;

  let nextLedger = [...db.ledger];
  if (
    paymentStatus === 'terbayar' &&
    amount > 0 &&
    !nextLedger.some((l) => l.referenceCode === target.depositCode)
  ) {
    nextLedger = [
      {
        id: createId('led'),
        type: 'pengeluaran',
        category: 'Pembelian Bahan Baku Perumahan',
        description: `Pembayaran insentif ${target.housingName} (${target.depositCode})`,
        amount,
        referenceCode: target.depositCode,
        entryDate: getDateISO(0),
        recordedBy: recorderName,
        createdAt: nowIso,
      },
      ...nextLedger,
    ];
  }

  persistServerDatabase({
    ...db,
    housingDeposits: db.housingDeposits.map((d) =>
      d.id === depositId
        ? {
            ...d,
            incentivePaymentStatus: paymentStatus,
            incentivePaidAt: paymentStatus === 'terbayar' ? d.incentivePaidAt ?? nowIso : undefined,
            updatedAt: nowIso,
          }
        : d,
    ),
    payments: db.payments.map((p) =>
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
    ),
    ledger: nextLedger,
  });
}

/* ==================== PAYMENTS ==================== */

export function serverSubmitOrderPayment(
  orderId: string,
  requesterUid: string,
  isStaff: boolean,
  payload: { method: PaymentMethod; referenceNumber?: string; detail?: string },
): Order {
  const db = loadServerDatabase();
  const idx = db.orders.findIndex((o) => o.id === orderId);
  if (idx === -1) throw new Error('Pesanan tidak ditemukan.');
  const order = db.orders[idx];
  if (!isStaff && order.buyerId !== requesterUid) {
    throw new Error('Anda tidak berhak mengirim bukti pembayaran untuk pesanan ini.');
  }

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
  const nextOrders = [...db.orders];
  nextOrders[idx] = updatedOrder;

  const existingPayIdx = db.payments.findIndex(
    (p) => p.relatedType === 'order' && p.relatedCode === order.orderCode,
  );
  const nextPayments = [...db.payments];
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

  persistServerDatabase({ ...db, orders: nextOrders, payments: nextPayments });
  return updatedOrder;
}

export function serverConfirmOrderPaymentStaff(
  orderId: string,
  decision: 'terkonfirmasi' | 'ditolak',
  confirmedBy: string,
  notes?: string,
): void {
  const db = loadServerDatabase();
  const idx = db.orders.findIndex((o) => o.id === orderId);
  if (idx === -1) throw new Error('Pesanan tidak ditemukan.');
  const order = db.orders[idx];
  if (order.status === 'dibatalkan' && decision === 'terkonfirmasi') {
    throw new Error('Tidak dapat mengonfirmasi pembayaran untuk pesanan yang sudah dibatalkan.');
  }
  const nowIso = new Date().toISOString();

  const nextOrders = [...db.orders];
  nextOrders[idx] = {
    ...order,
    paymentStatus: decision,
    paymentConfirmedAt: decision === 'terkonfirmasi' ? nowIso : undefined,
    paymentConfirmedBy: confirmedBy,
    updatedAt: nowIso,
  };

  let nextPayments = [...db.payments];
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

  let nextLedger = [...db.ledger];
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

  persistServerDatabase({
    ...db,
    orders: nextOrders,
    payments: nextPayments,
    ledger: nextLedger,
  });
}

export function serverCreatePaymentTransaction(payload: {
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
  const db = loadServerDatabase();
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

  let nextLedger = [...db.ledger];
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

  persistServerDatabase({
    ...db,
    payments: [created, ...db.payments],
    ledger: nextLedger,
  });
  return created;
}

export function serverPayBillTransaction(
  paymentId: string,
  requesterUid: string,
  isAdmin: boolean,
  payload: {
    method: PaymentMethod;
    accountInfo?: string;
    referenceNumber?: string;
    notes?: string;
  },
): PaymentTransaction {
  const db = loadServerDatabase();
  const idx = db.payments.findIndex((p) => p.id === paymentId);
  if (idx === -1) throw new Error('Data tagihan pembayaran tidak ditemukan.');
  const target = db.payments[idx];
  if (!isAdmin && target.payerId !== requesterUid) {
    throw new Error('Anda hanya dapat membayar tagihan milik akun Anda sendiri.');
  }

  const nowIso = new Date().toISOString();
  const updated: PaymentTransaction = {
    ...target,
    method: payload.method,
    accountInfo: payload.accountInfo || target.accountInfo,
    referenceNumber: payload.referenceNumber || target.referenceNumber,
    notes: payload.notes || target.notes,
    status: 'menunggu_konfirmasi',
    paidAt: nowIso,
    updatedAt: nowIso,
  };
  const nextPayments = [...db.payments];
  nextPayments[idx] = updated;
  persistServerDatabase({ ...db, payments: nextPayments });
  return updated;
}

export function serverConfirmPaymentTransaction(
  paymentId: string,
  requesterUid: string,
  isAdmin: boolean,
  decision: 'terkonfirmasi' | 'ditolak',
  confirmedBy: string,
  notes?: string,
): PaymentTransaction {
  const db = loadServerDatabase();
  const idx = db.payments.findIndex((p) => p.id === paymentId);
  if (idx === -1) throw new Error('Data transaksi pembayaran tidak ditemukan.');
  const current = db.payments[idx];

  // Only Admin or the designated recipient (e.g. Perumahan confirming BSB incentive) may confirm
  if (!isAdmin && current.recipientId !== requesterUid) {
    throw new Error('Anda tidak berhak mengonfirmasi transaksi pembayaran ini.');
  }

  const nowIso = new Date().toISOString();
  const updated: PaymentTransaction = {
    ...current,
    status: decision,
    confirmedAt: decision === 'terkonfirmasi' ? nowIso : undefined,
    confirmedBy,
    notes: notes || current.notes,
    updatedAt: nowIso,
  };
  const nextPayments = [...db.payments];
  nextPayments[idx] = updated;

  let nextOrders = [...db.orders];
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

  let nextDeposits = [...db.housingDeposits];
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

  let nextLedger = [...db.ledger];
  const refKey = current.relatedCode || current.paymentCode;
  if (
    decision === 'terkonfirmasi' &&
    current.amount > 0 &&
    !nextLedger.some((l) => l.referenceCode === refKey)
  ) {
    const isIncome =
      current.direction === 'pembeli_ke_bsb' || current.direction === 'perumahan_ke_bsb';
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

  persistServerDatabase({
    ...db,
    payments: nextPayments,
    orders: nextOrders,
    housingDeposits: nextDeposits,
    ledger: nextLedger,
  });

  return updated;
}

export function serverPayHousingIncentive(
  depositId: string,
  payload: {
    method: PaymentMethod;
    accountInfo?: string;
    referenceNumber?: string;
    notes?: string;
  },
  paidBy: string,
): HousingDeposit {
  const db = loadServerDatabase();
  const idx = db.housingDeposits.findIndex((d) => d.id === depositId);
  if (idx === -1) throw new Error('Data setoran perumahan tidak ditemukan.');
  const dep = db.housingDeposits[idx];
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
  const nextDeposits = [...db.housingDeposits];
  nextDeposits[idx] = updatedDep;

  const existingPayIdx = db.payments.findIndex(
    (p) => p.relatedType === 'housing_deposit' && p.relatedCode === dep.depositCode,
  );
  const nextPayments = [...db.payments];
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
    createdAt: existingPayIdx >= 0 ? nextPayments[existingPayIdx].createdAt : nowIso,
    paidAt: nowIso,
    notes: payload.notes,
    updatedAt: nowIso,
  };
  if (existingPayIdx >= 0) {
    nextPayments[existingPayIdx] = payEntry;
  } else {
    nextPayments.unshift(payEntry);
  }

  let nextLedger = [...db.ledger];
  if (amount > 0 && !nextLedger.some((l) => l.referenceCode === dep.depositCode)) {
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

  persistServerDatabase({
    ...db,
    housingDeposits: nextDeposits,
    payments: nextPayments,
    ledger: nextLedger,
  });
  return updatedDep;
}

export function serverUpdatePaymentConfig(
  partial: Partial<PaymentChannelSettings>,
  updatedBy: string,
): PaymentChannelSettings {
  const db = loadServerDatabase();
  const nextConfig: PaymentChannelSettings = {
    ...db.paymentConfig,
    ...partial,
    updatedAt: new Date().toISOString(),
    updatedBy,
  };
  persistServerDatabase({ ...db, paymentConfig: nextConfig });
  return nextConfig;
}

export function serverResetPaymentConfig(updatedBy: string): PaymentChannelSettings {
  const db = loadServerDatabase();
  const nextConfig: PaymentChannelSettings = {
    ...BSB_PAYMENT_CHANNELS,
    updatedAt: new Date().toISOString(),
    updatedBy,
  };
  persistServerDatabase({ ...db, paymentConfig: nextConfig });
  return nextConfig;
}

/* ==================== IOT PRODUCTION EQUIPMENT ==================== */

function generateIotDeviceToken(deviceCode: string): string {
  const cleanCode = deviceCode
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 10);
  return `bsb-iot-${cleanCode}-${crypto.randomBytes(6).toString('hex')}`;
}

export function serverRecordEquipmentCheck(
  input: RecordEquipmentCheckInput,
  checkedBy: string,
): ProductionEquipmentCheck {
  const db = loadServerDatabase();
  const deviceIdx = db.iotDevices.findIndex((d) => d.id === input.deviceId);
  if (deviceIdx === -1) throw new Error('Unit alat produksi tidak ditemukan.');
  const device = db.iotDevices[deviceIdx];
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

  const nextDevices = [...db.iotDevices];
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

  persistServerDatabase({
    ...db,
    iotDevices: nextDevices,
    equipmentChecks: [check, ...db.equipmentChecks],
  });
  return check;
}

export function serverPollIotDeviceTelemetry(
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
  const db = loadServerDatabase();
  const idx = db.iotDevices.findIndex((d) => d.id === deviceId);
  if (idx === -1) throw new Error('Perangkat IoT FASPOL tidak ditemukan.');
  const current = db.iotDevices[idx];
  const nextStatus = patch?.status ?? current.status;
  const nowIso = new Date().toISOString();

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
      nextPressure =
        Math.round(Math.min(1.25, Math.max(1.01, current.pressureBar + jitter(0.03))) * 100) / 100;
      const maxCapLiters = current.currentInputWeightKg * 0.85;
      const totalLiquid = nextClean + nextDirty + nextReprocess;
      if (totalLiquid < maxCapLiters) {
        nextClean = Math.round((nextClean + 0.6) * 10) / 10;
        if (Math.random() > 0.55) nextDirty = Math.round((nextDirty + 0.2) * 10) / 10;
        if (Math.random() > 0.72) nextReprocess = Math.round((nextReprocess + 0.1) * 10) / 10;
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

  const nextDevices = [...db.iotDevices];
  nextDevices[idx] = updated;
  persistServerDatabase({ ...db, iotDevices: nextDevices });
  return updated;
}

export function serverRegisterIotDevice(
  input: RegisterIotDeviceInput,
  operatorName: string,
): IoTDeviceTelemetry {
  const db = loadServerDatabase();
  const normalizedCode = input.deviceCode.trim().toUpperCase();
  if (db.iotDevices.some((d) => d.deviceCode.toUpperCase() === normalizedCode)) {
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
    connectionStatus: input.connectionMode === 'simulasi' ? 'terhubung' : 'menunggu_data',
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

  const nextDevices = [...db.iotDevices, created];
  persistServerDatabase({ ...db, iotDevices: nextDevices });
  syncIotRegistryToBridge(nextDevices);
  return created;
}

export function serverUpdateIotDeviceConnection(
  deviceId: string,
  patch: UpdateIotDeviceConnectionPatch,
): IoTDeviceTelemetry {
  const db = loadServerDatabase();
  const idx = db.iotDevices.findIndex((d) => d.id === deviceId);
  if (idx === -1) throw new Error('Unit alat IoT tidak ditemukan.');
  const current = db.iotDevices[idx];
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

  const nextDevices = [...db.iotDevices];
  nextDevices[idx] = updated;
  persistServerDatabase({ ...db, iotDevices: nextDevices });
  syncIotRegistryToBridge(nextDevices);
  return updated;
}

export function serverApplyHardwareTelemetry(
  deviceCode: string,
  payload: HardwareTelemetryPayload,
): { device: IoTDeviceTelemetry; createdCheck?: ProductionEquipmentCheck } {
  const db = loadServerDatabase();
  const code = deviceCode.trim().toUpperCase();
  const idx = db.iotDevices.findIndex((d) => d.deviceCode.toUpperCase() === code);
  if (idx === -1) throw new Error(`Unit ${code} tidak ditemukan.`);

  const current = db.iotDevices[idx];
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

  const nextDevices = [...db.iotDevices];
  nextDevices[idx] = updated;

  const alertLevel = evaluateEquipmentAlert({
    reactorTempC: updated.reactorTempC,
    condenserTempC: updated.condenserTempC,
    burnerTempC: updated.burnerTempC,
    machineStatus: updated.status,
  });

  const shouldSaveCheck = Boolean(payload.saveCheckLog || alertLevel !== 'normal');
  const alreadyExists = Boolean(
    payload.eventId && db.equipmentChecks.some((c) => c.id === payload.eventId),
  );

  let createdCheck: ProductionEquipmentCheck | undefined;
  let nextChecks = db.equipmentChecks;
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
    nextChecks = [createdCheck, ...db.equipmentChecks];
  }

  persistServerDatabase({
    ...db,
    iotDevices: nextDevices,
    equipmentChecks: nextChecks,
  });

  return { device: updated, createdCheck };
}

/* ==================== HERO SLIDES & WORKERS ==================== */

export function serverSaveHeroSlides(slides: HeroSlide[]): HeroSlide[] {
  const db = loadServerDatabase();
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
  persistServerDatabase({ ...db, heroSlides: normalized });
  return normalized;
}

export function serverResetHeroSlides(): HeroSlide[] {
  const db = loadServerDatabase();
  const defaults = INITIAL_HERO_SLIDES.map((s) => ({ ...s }));
  persistServerDatabase({ ...db, heroSlides: defaults });
  return defaults;
}

function findDuplicateWorkerByPhone(
  workers: BsbWorker[],
  phone: string,
  excludeId?: string,
): BsbWorker | undefined {
  const targetDigits = normalizePhoneDigits(phone);
  return workers.find(
    (w) => w.id !== excludeId && normalizePhoneDigits(w.phone) === targetDigits,
  );
}

export function serverSubmitPublicWorker(input: WorkerInputPayload): BsbWorker {
  const db = loadServerDatabase();
  const duplicate = findDuplicateWorkerByPhone(db.workers, input.phone);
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
  persistServerDatabase({ ...db, workers: [created, ...db.workers] });
  return created;
}

export function serverCreateWorkerStaff(
  input: WorkerInputPayload,
  staffName: string,
): BsbWorker {
  const db = loadServerDatabase();
  const duplicate = findDuplicateWorkerByPhone(db.workers, input.phone);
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
  persistServerDatabase({ ...db, workers: [created, ...db.workers] });
  return created;
}

export function serverUpdateWorkerStaff(
  workerId: string,
  patch: Partial<WorkerInputPayload>,
  staffName: string,
): BsbWorker {
  const db = loadServerDatabase();
  const idx = db.workers.findIndex((w) => w.id === workerId);
  if (idx === -1) throw new Error('Data pekerja tidak ditemukan.');
  const current = db.workers[idx];
  if (patch.phone !== undefined) {
    const duplicate = findDuplicateWorkerByPhone(db.workers, patch.phone, workerId);
    if (duplicate) {
      throw new Error(
        `Nomor WhatsApp/HP "${patch.phone}" sudah digunakan oleh pekerja lain (${duplicate.fullName}).`,
      );
    }
  }
  const nowIso = new Date().toISOString();
  const nextVerification = patch.verificationStatus ?? current.verificationStatus;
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
      patch.photoUrl !== undefined ? patch.photoUrl.trim() || undefined : current.photoUrl,
    notes: patch.notes !== undefined ? patch.notes.trim() || undefined : current.notes,
    workStatus: patch.workStatus ?? current.workStatus,
    verificationStatus: nextVerification,
    verifiedBy:
      nextVerification === 'terverifikasi' ? current.verifiedBy ?? staffName : undefined,
    verifiedAt:
      nextVerification === 'terverifikasi' ? current.verifiedAt ?? nowIso : undefined,
    updatedAt: nowIso,
  };
  const nextWorkers = [...db.workers];
  nextWorkers[idx] = updated;
  persistServerDatabase({ ...db, workers: nextWorkers });
  return updated;
}

export function serverDeleteWorkerAdmin(workerId: string): void {
  const db = loadServerDatabase();
  persistServerDatabase({
    ...db,
    workers: db.workers.filter((w) => w.id !== workerId),
  });
}
