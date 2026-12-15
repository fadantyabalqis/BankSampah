export type UserRole = 'pembeli' | 'perumahan' | 'sekretaris' | 'admin';

export type ProductCategory = string;

export type OrderStatus = 'pesan' | 'proses' | 'antar' | 'selesai' | 'dibatalkan';

export type PaymentMethod = 'transfer_bank' | 'qris' | 'cod';

export type PaymentDirection =
  | 'pembeli_ke_bsb'
  | 'perumahan_ke_bsb'
  | 'bsb_ke_perumahan';

export type PaymentRecordStatus =
  | 'menunggu_pembayaran'
  | 'menunggu_konfirmasi'
  | 'terkonfirmasi'
  | 'ditolak';

export type VisitStatus = 'menunggu' | 'disetujui' | 'ditolak' | 'selesai';

export type MaterialType = 'PP' | 'HDPE' | 'PE' | 'Campuran';

export type HousingMaterialType =
  | 'PP'
  | 'HDPE'
  | 'PE'
  | 'PET_NonFaspol'
  | 'PVC_NonFaspol'
  | 'Campuran_Terpilah';

export type HousingDepositStatus =
  | 'diajukan'
  | 'dijemput_diterima'
  | 'tertimbang_tercatat';

export type HousingPickupMethod = 'antar_bsb' | 'jemput_bsb';

export type IncentivePaymentStatus = 'menunggu_pembayaran' | 'terbayar';

export type RecipientType = 'petani' | 'nelayan' | 'masyarakat' | 'mitra' | 'instansi';

export interface GeoCoordinates {
  lat: number;
  lng: number;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  picName?: string;
  phone?: string;
  address?: string;
  coordinates?: GeoCoordinates;
  role: UserRole;
  bankAccountInfo?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StaffRole {
  uid: string;
  email: string;
  displayName: string;
  role: 'admin' | 'sekretaris';
  assignedAt?: unknown;
}

export interface Product {
  id: string;
  name: string;
  category: ProductCategory;
  description: string;
  price: number;
  unit: string;
  stock: number;
  isActive: boolean;
  lkppInfo?: string;
  imageUrl?: string;
  updatedAt?: unknown;
}

export interface Partner {
  id: string;
  name: string;
  region: string;
  partnerType: 'replikasi_faspol' | 'riset' | 'komunitas' | 'pemerintah';
  capacityInfo: string;
  yearJoined: number;
}

export interface VisitBooking {
  id: string;
  ticketCode: string;
  picName: string;
  institutionName: string;
  institutionEmail: string;
  whatsapp: string;
  visitDate: string;
  participantCount: number;
  purpose: string;
  status: VisitStatus;
  adminNotes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface RawMaterialStock {
  id: string;
  materialType: MaterialType;
  sourceName: string;
  weightKg: number;
  notes?: string;
  recordedBy: string;
  createdAt?: unknown;
}

export interface ProductionBatch {
  id: string;
  batchCode: string;
  materialType: MaterialType;
  inputWeightKg: number;
  outputPetasolLiters: number;
  outputResidueKg: number;
  productId: string;
  operatorName: string;
  notes?: string;
  createdAt?: unknown;
}

export interface OrderItem {
  productId: string;
  productName: string;
  unit: string;
  unitPrice: number;
  quantity: number;
  subtotal: number;
}

export interface Order {
  id: string;
  orderCode: string;
  buyerId: string;
  buyerName: string;
  buyerPhone: string;
  buyerEmail?: string;
  deliveryAddress: string;
  deliveryLat: number;
  deliveryLng: number;
  distanceKm: number;
  items: OrderItem[];
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentDetail?: string;
  paymentReference?: string;
  paymentStatus?: 'menunggu_verifikasi' | 'terkonfirmasi' | 'ditolak';
  paidAt?: string;
  paymentConfirmedAt?: string;
  paymentConfirmedBy?: string;
  status: OrderStatus;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Distribution {
  id: string;
  productId?: string;
  productName: string;
  recipientName: string;
  recipientType: RecipientType;
  quantity: number;
  unit: string;
  destinationAddress: string;
  lat?: number;
  lng?: number;
  notes?: string;
  recordedBy: string;
  createdAt?: unknown;
}

export interface FinancialLedgerEntry {
  id: string;
  type: 'pemasukan' | 'pengeluaran';
  category: string;
  description: string;
  amount: number;
  referenceCode?: string;
  entryDate: string;
  recordedBy: string;
  createdAt?: unknown;
}

export interface HousingDeposit {
  id: string;
  depositCode: string;
  housingUnitId: string;
  housingName: string;
  picName: string;
  phone: string;
  materialType: HousingMaterialType;
  isFaspol: boolean;
  estimatedWeightKg: number;
  verifiedWeightKg?: number;
  isActualWeight: boolean;
  estimatedUnitPriceRp: number;
  estimatedValueRp: number;
  actualUnitPriceRp?: number;
  actualValueRp?: number;
  incentivePaymentStatus?: IncentivePaymentStatus;
  incentivePaymentMethod?: PaymentMethod;
  incentivePaymentAccount?: string;
  incentivePaymentRef?: string;
  incentivePaidAt?: string;
  incentiveConfirmedByHousing?: boolean;
  incentiveConfirmedAt?: string;
  pickupMethod: HousingPickupMethod;
  plannedDate: string;
  address: string;
  coordinates?: GeoCoordinates;
  notes?: string;
  status: HousingDepositStatus;
  adminNotes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PaymentTransaction {
  id: string;
  paymentCode: string;
  direction: PaymentDirection;
  payerId: string;
  payerName: string;
  recipientId: string;
  recipientName: string;
  relatedType: 'order' | 'housing_deposit' | 'tagihan_perumahan' | 'pembelian_langsung';
  relatedId?: string;
  relatedCode?: string;
  description: string;
  amount: number;
  method: PaymentMethod;
  accountInfo?: string;
  referenceNumber?: string;
  status: PaymentRecordStatus;
  createdAt: string;
  updatedAt?: string;
  paidAt?: string;
  confirmedAt?: string;
  confirmedBy?: string;
  notes?: string;
}

export interface PaymentChannelSettings {
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  secondaryBank: string;
  qrisMerchantName: string;
  qrisMerchantCity: string;
  qrisNmid: string;
  qrisPayload: string;
  qrisAllowCustomAmount?: boolean;
  qrisCustomImageUrl?: string;
  qrisNotes?: string;
  codNote: string;
  updatedAt?: string;
  updatedBy?: string;
}

export type EquipmentStatus =
  | 'siaga'
  | 'pemanasan'
  | 'pirolisis_aktif'
  | 'pendinginan'
  | 'perawatan';

export type TemperatureAlertLevel = 'normal' | 'waspada' | 'kritis';

export type IoTConnectionMode = 'http_push' | 'http_pull' | 'simulasi';

export type IoTConnectionStatus = 'terhubung' | 'menunggu_data' | 'terputus';

export interface IoTDeviceTelemetry {
  id: string;
  deviceCode: string;
  deviceName: string;
  location: string;
  capacityKg: number;
  status: EquipmentStatus;
  isOnline: boolean;
  connectionMode: IoTConnectionMode;
  connectionStatus: IoTConnectionStatus;
  deviceToken: string;
  externalEndpointUrl?: string;
  pollIntervalSec?: number;
  lastPayloadSource?: 'hardware_api' | 'simulasi' | 'inspeksi_manual';
  reactorTempC: number;
  condenserTempC: number;
  burnerTempC: number;
  pressureBar: number;
  currentMaterialType: MaterialType;
  currentInputWeightKg: number;
  cleanOutputLiters: number;
  dirtyOutputLiters: number;
  reprocessOutputLiters: number;
  residueKg: number;
  operatorName: string;
  lastHeartbeatAt: string;
}

export interface ProductionEquipmentCheck {
  id: string;
  checkCode: string;
  deviceId: string;
  deviceCode: string;
  deviceName: string;
  batchCode?: string;
  materialType: MaterialType;
  inputWeightKg: number;
  reactorTempC: number;
  condenserTempC: number;
  burnerTempC: number;
  machineStatus: EquipmentStatus;
  alertLevel: TemperatureAlertLevel;
  cleanOutputLiters: number;
  dirtyOutputLiters: number;
  reprocessOutputLiters: number;
  residueKg: number;
  source: 'iot_sensor' | 'inspeksi_lapangan';
  notes?: string;
  checkedBy: string;
  checkedAt: string;
}

export interface SiteMetric {
  id: string;
  plasticProcessedTons: number;
  petasolProducedLiters: number;
  replicationPartnersCount: number;
  updatedAt?: unknown;
}

export interface SortingItem {
  id: string;
  name: string;
  polymerCode: string;
  exampleText: string;
  targetCategory: 'faspol' | 'non_faspol';
  technicalReason: string;
}

export interface FaspolStage {
  step: number;
  title: string;
  shortLabel: string;
  temperature: string;
  duration: string;
  yieldNote: string;
  description: string;
  technicalDetails: string[];
}

export interface HeroSlide {
  id: string;
  title: string;
  caption: string;
  imageUrl: string;
  isActive: boolean;
  order: number;
  updatedAt?: string;
}

export type WorkerWorkStatus = 'aktif' | 'nonaktif';

export type WorkerVerificationStatus = 'terverifikasi' | 'menunggu_verifikasi';

export type WorkerSubmissionSource = 'manual_staf' | 'form_mandiri';

export interface BsbWorker {
  id: string;
  workerCode: string;
  fullName: string;
  position: string;
  phone: string;
  address: string;
  joinDate: string;
  workStatus: WorkerWorkStatus;
  verificationStatus: WorkerVerificationStatus;
  emergencyContactName: string;
  emergencyContactPhone: string;
  photoUrl?: string;
  notes?: string;
  submissionSource: WorkerSubmissionSource;
  verifiedBy?: string;
  verifiedAt?: string;
  createdAt: string;
  updatedAt?: string;
}

