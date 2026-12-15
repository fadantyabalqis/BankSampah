import { z } from 'zod';

/**
 * Strips potentially unsafe control/angle characters from text inputs
 * while preserving readable Indonesian punctuation.
 */
export function sanitizeText(value: string): string {
  return value
    .replace(/[<>]/g, '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .trim();
}

/**
 * Returns YYYY-MM-DD for today + offsetDays in local time.
 */
export function getDateISO(offsetDays = 0): string {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + offsetDays);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getMinVisitDateISO(): string {
  return getDateISO(3);
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

/**
 * Computes great-circle distance in kilometers between two coordinates.
 */
export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 100) / 100;
}

export function generateCode(
  prefix:
    | 'BSB-VIS'
    | 'BSB-ORD'
    | 'FSP'
    | 'BSB-PRH'
    | 'BSB-PAY'
    | 'BSB-IOT'
    | 'BSB-PKJ',
): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 6; i += 1) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `${prefix}-${suffix}`;
}

export function normalizePhoneDigits(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('62')) {
    return `0${digits.slice(2)}`;
  }
  return digits;
}

export function normalizeCategoryKey(category: string): string {
  const clean = category.trim().toLowerCase();
  if (clean === 'petasol') return 'petasol';
  if (clean === 'mesin_faspol' || clean === 'mesin faspol') return 'mesin_faspol';
  if (clean === 'turunan' || clean === 'produk turunan') return 'turunan';
  return clean;
}

export function formatProductCategoryLabel(category: string): string {
  const norm = normalizeCategoryKey(category);
  if (norm === 'petasol') return 'Petasol';
  if (norm === 'mesin_faspol') return 'Mesin FASPOL';
  if (norm === 'turunan') return 'Produk Turunan';
  return category.trim() || 'Lainnya';
}

function requiredSanitizedString(
  minLen: number,
  maxLen: number,
  minMsg: string,
  maxMsg?: string,
) {
  return z
    .string()
    .transform(sanitizeText)
    .refine((v) => v.length >= minLen, minMsg)
    .refine(
      (v) => v.length <= maxLen,
      maxMsg ?? `Maksimal ${maxLen} karakter.`,
    );
}

function optionalSanitizedString(maxLen: number) {
  return z
    .string()
    .transform(sanitizeText)
    .refine((v) => v.length <= maxLen, `Maksimal ${maxLen} karakter.`)
    .optional();
}

export const visitBookingSchema = z.object({
  picName: requiredSanitizedString(
    3,
    100,
    'Nama penanggung jawab minimal 3 karakter.',
    'Nama penanggung jawab maksimal 100 karakter.',
  ),
  institutionName: requiredSanitizedString(
    3,
    150,
    'Nama instansi/sekolah/komunitas minimal 3 karakter.',
    'Nama instansi maksimal 150 karakter.',
  ),
  institutionEmail: z
    .string()
    .transform((v) => sanitizeText(v).toLowerCase())
    .refine(
      (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
      'Format email instansi tidak valid.',
    )
    .refine((v) => v.length <= 160, 'Email maksimal 160 karakter.'),
  whatsapp: z
    .string()
    .transform((v) => sanitizeText(v).replace(/\s+/g, ''))
    .refine(
      (v) => /^[0-9+\-]{10,20}$/.test(v),
      'Nomor WhatsApp/kontak aktif minimal 10 digit angka.',
    ),
  visitDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal kunjungan wajib format YYYY-MM-DD.')
    .refine(
      (dateStr) => dateStr >= getMinVisitDateISO(),
      `Tanggal kunjungan minimal H-3 dari hari ini (${getMinVisitDateISO()}) agar jadwal dapat disiapkan tim BSB.`,
    ),
  participantCount: z.coerce
    .number()
    .int('Jumlah peserta harus berupa bilangan bulat.')
    .min(1, 'Minimal 1 peserta.')
    .max(300, 'Maksimal 300 peserta per sesi kunjungan.'),
  purpose: requiredSanitizedString(
    10,
    500,
    'Tuliskan tujuan kunjungan secara jelas (minimal 10 karakter).',
    'Tujuan kunjungan maksimal 500 karakter.',
  ),
});

export const orderCheckoutSchema = z
  .object({
    buyerName: requiredSanitizedString(
      2,
      120,
      'Nama penerima minimal 2 karakter.',
    ),
    buyerPhone: z
      .string()
      .transform((v) => sanitizeText(v).replace(/\s+/g, ''))
      .refine(
        (v) => /^[0-9+\-]{10,20}$/.test(v),
        'Nomor kontak/WhatsApp aktif minimal 10 digit.',
      ),
    deliveryAddress: requiredSanitizedString(
      5,
      350,
      'Alamat pengiriman lengkap minimal 5 karakter.',
    ),
    deliveryLat: z.number().min(-7.7).max(-7.05),
    deliveryLng: z.number().min(109.2).max(110.05),
    paymentMethod: z.enum(['transfer_bank', 'qris', 'cod']),
    paymentDetail: optionalSanitizedString(160),
    notes: optionalSanitizedString(300),
  })
  .superRefine((val, ctx) => {
    if (
      val.paymentMethod === 'transfer_bank' &&
      (!val.paymentDetail || val.paymentDetail.trim().length < 2)
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['paymentDetail'],
        message:
          'Isi nama pengirim / rekening asal untuk konfirmasi Transfer Bank.',
      });
    }
  });

export const productSchema = z.object({
  name: requiredSanitizedString(2, 120, 'Nama produk minimal 2 karakter.'),
  category: requiredSanitizedString(
    2,
    60,
    'Kategori produk minimal 2 karakter.',
    'Kategori produk maksimal 60 karakter.',
  ),
  description: requiredSanitizedString(
    5,
    600,
    'Deskripsi produk minimal 5 karakter.',
  ),
  price: z.coerce.number().min(0).max(10000000000),
  unit: requiredSanitizedString(1, 30, 'Satuan produk wajib diisi.'),
  stock: z.coerce.number().min(0).max(1000000),
  isActive: z.boolean(),
  lkppInfo: optionalSanitizedString(200),
  imageUrl: z
    .string()
    .trim()
    .max(1500000, 'Ukuran data gambar terlalu besar.')
    .optional(),
});

export const paymentSubmissionSchema = z.object({
  description: requiredSanitizedString(
    3,
    250,
    'Keterangan pembayaran minimal 3 karakter.',
  ),
  amount: z.coerce
    .number()
    .positive('Nominal pembayaran harus lebih dari Rp 0.')
    .max(10000000000, 'Nominal pembayaran melebihi batas.'),
  method: z.enum(['transfer_bank', 'qris', 'cod']),
  accountInfo: optionalSanitizedString(160),
  referenceNumber: optionalSanitizedString(100),
  notes: optionalSanitizedString(300),
});

export const paymentChannelSchema = z.object({
  bankName: requiredSanitizedString(2, 120, 'Nama bank utama wajib diisi.'),
  accountNumber: requiredSanitizedString(3, 60, 'Nomor rekening utama wajib diisi.'),
  accountHolder: requiredSanitizedString(2, 120, 'Nama pemilik rekening wajib diisi.'),
  secondaryBank: requiredSanitizedString(2, 140, 'Info rekening alternatif wajib diisi.'),
  qrisMerchantName: requiredSanitizedString(
    2,
    60,
    'Nama Merchant QRIS minimal 2 karakter.',
  ),
  qrisMerchantCity: requiredSanitizedString(
    2,
    40,
    'Kota Merchant QRIS minimal 2 karakter.',
  ),
  qrisNmid: requiredSanitizedString(4, 40, 'NMID QRIS minimal 4 karakter.'),
  qrisPayload: requiredSanitizedString(
    10,
    1000,
    'Payload / konten QRIS minimal 10 karakter.',
  ),
  qrisAllowCustomAmount: z.boolean().optional(),
  qrisNotes: optionalSanitizedString(300),
  codNote: requiredSanitizedString(4, 300, 'Catatan COD wajib diisi.'),
});

export const rawStockSchema = z.object({
  materialType: z.enum(['PP', 'HDPE', 'PE', 'Campuran']),
  sourceName: requiredSanitizedString(
    2,
    140,
    'Sumber/pemasok bahan baku minimal 2 karakter.',
  ),
  weightKg: z.coerce
    .number()
    .positive('Berat harus lebih dari 0 kg.')
    .max(100000),
  notes: optionalSanitizedString(300),
});

export const productionBatchSchema = z.object({
  batchCode: requiredSanitizedString(4, 40, 'Kode batch minimal 4 karakter.'),
  materialType: z.enum(['PP', 'HDPE', 'PE', 'Campuran']),
  inputWeightKg: z.coerce.number().positive().max(50000),
  outputPetasolLiters: z.coerce.number().min(0).max(50000),
  outputResidueKg: z.coerce.number().min(0).max(50000),
  productId: z.string().min(1).max(128),
  operatorName: requiredSanitizedString(
    2,
    100,
    'Nama operator minimal 2 karakter.',
  ),
  notes: optionalSanitizedString(300),
});

export const equipmentCheckSchema = z.object({
  deviceId: z.string().min(2, 'Pilih unit alat produksi terlebih dahulu.'),
  batchCode: optionalSanitizedString(40),
  materialType: z.enum(['PP', 'HDPE', 'PE', 'Campuran']),
  inputWeightKg: z.coerce
    .number()
    .positive('Berat bahan baku dimasukkan harus lebih dari 0 kg.')
    .max(50000, 'Berat bahan baku terlalu besar.'),
  reactorTempC: z.coerce
    .number()
    .min(0, 'Suhu reaktor tidak boleh negatif.')
    .max(1200, 'Suhu reaktor melebihi batas sensor 1200°C.'),
  condenserTempC: z.coerce
    .number()
    .min(0, 'Suhu kondensor tidak boleh negatif.')
    .max(500, 'Suhu kondensor melebihi batas sensor 500°C.'),
  burnerTempC: z.coerce
    .number()
    .min(0, 'Suhu tungku tidak boleh negatif.')
    .max(1500, 'Suhu tungku melebihi batas sensor 1500°C.'),
  machineStatus: z.enum([
    'siaga',
    'pemanasan',
    'pirolisis_aktif',
    'pendinginan',
    'perawatan',
  ]),
  cleanOutputLiters: z.coerce
    .number()
    .min(0, 'Output produk bersih tidak boleh negatif.')
    .max(50000),
  dirtyOutputLiters: z.coerce
    .number()
    .min(0, 'Output produk kotor tidak boleh negatif.')
    .max(50000),
  reprocessOutputLiters: z.coerce
    .number()
    .min(0, 'Output masak ulang tidak boleh negatif.')
    .max(50000),
  residueKg: z.coerce
    .number()
    .min(0, 'Residu arang tidak boleh negatif.')
    .max(50000),
  source: z.enum(['iot_sensor', 'inspeksi_lapangan']),
  notes: optionalSanitizedString(300),
});

export function evaluateEquipmentAlert(params: {
  reactorTempC: number;
  condenserTempC: number;
  burnerTempC: number;
  machineStatus:
    | 'siaga'
    | 'pemanasan'
    | 'pirolisis_aktif'
    | 'pendinginan'
    | 'perawatan';
}): 'normal' | 'waspada' | 'kritis' {
  const { reactorTempC, condenserTempC, burnerTempC, machineStatus } = params;
  if (reactorTempC >= 510 || condenserTempC >= 110 || burnerTempC >= 650) {
    return 'kritis';
  }
  if (
    reactorTempC >= 485 ||
    condenserTempC >= 88 ||
    (machineStatus === 'pirolisis_aktif' && reactorTempC < 380)
  ) {
    return 'waspada';
  }
  return 'normal';
}

export const iotDeviceRegistrationSchema = z
  .object({
    deviceCode: z
      .string()
      .transform((v) => sanitizeText(v).toUpperCase().replace(/\s+/g, '-'))
      .refine(
        (v) => /^[A-Z0-9_-]{4,32}$/.test(v),
        'Kode unit alat 4–32 karakter (huruf kapital, angka, tanda hubung).',
      ),
    deviceName: requiredSanitizedString(
      3,
      120,
      'Nama unit alat minimal 3 karakter.',
    ),
    location: requiredSanitizedString(
      3,
      160,
      'Lokasi pemasangan alat minimal 3 karakter.',
    ),
    capacityKg: z.coerce
      .number()
      .positive('Kapasitas bahan baku harus lebih dari 0 kg.')
      .max(10000, 'Kapasitas unit maksimal 10.000 kg.'),
    connectionMode: z.enum(['http_push', 'http_pull', 'simulasi']),
    externalEndpointUrl: z
      .string()
      .transform((v) => sanitizeText(v))
      .optional(),
  })
  .superRefine((val, ctx) => {
    if (val.connectionMode === 'http_pull') {
      const urlText = val.externalEndpointUrl?.trim() ?? '';
      if (!urlText) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['externalEndpointUrl'],
          message: 'Masukkan URL endpoint HTTPS gateway IoT untuk mode HTTP Pull.',
        });
      } else {
        try {
          const parsed = new URL(urlText);
          if (parsed.protocol !== 'https:') {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['externalEndpointUrl'],
              message: 'Endpoint eksternal wajib menggunakan protokol HTTPS yang aman.',
            });
          }
        } catch {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['externalEndpointUrl'],
            message: 'Format URL endpoint gateway IoT tidak valid.',
          });
        }
      }
    }
  });

export const iotTelemetryIngestSchema = z.object({
  deviceCode: z
    .string()
    .transform((v) => sanitizeText(v).toUpperCase())
    .refine((v) => /^[A-Z0-9_-]{3,40}$/.test(v), 'Kode unit alat tidak valid.'),
  deviceToken: z.string().min(6).max(128).optional(),
  reactorTempC: z.coerce.number().min(0).max(1200),
  condenserTempC: z.coerce.number().min(0).max(500),
  burnerTempC: z.coerce.number().min(0).max(1500),
  pressureBar: z.coerce.number().min(0).max(50).optional(),
  machineStatus: z
    .enum(['siaga', 'pemanasan', 'pirolisis_aktif', 'pendinginan', 'perawatan'])
    .optional(),
  materialType: z.enum(['PP', 'HDPE', 'PE', 'Campuran']).optional(),
  inputWeightKg: z.coerce.number().min(0).max(50000).optional(),
  cleanOutputLiters: z.coerce.number().min(0).max(50000).optional(),
  dirtyOutputLiters: z.coerce.number().min(0).max(50000).optional(),
  reprocessOutputLiters: z.coerce.number().min(0).max(50000).optional(),
  residueKg: z.coerce.number().min(0).max(50000).optional(),
  batchCode: optionalSanitizedString(40),
  notes: optionalSanitizedString(300),
  saveCheckLog: z.boolean().optional(),
});

export const distributionSchema = z.object({
  productName: requiredSanitizedString(2, 120, 'Nama produk minimal 2 karakter.'),
  recipientName: requiredSanitizedString(
    2,
    140,
    'Nama penerima minimal 2 karakter.',
  ),
  recipientType: z.enum([
    'petani',
    'nelayan',
    'masyarakat',
    'mitra',
    'instansi',
  ]),
  quantity: z.coerce.number().positive().max(1000000),
  unit: requiredSanitizedString(1, 30, 'Satuan wajib diisi.'),
  destinationAddress: requiredSanitizedString(
    3,
    250,
    'Alamat tujuan minimal 3 karakter.',
  ),
  notes: optionalSanitizedString(300),
});

export const ledgerEntrySchema = z.object({
  type: z.enum(['pemasukan', 'pengeluaran']),
  category: requiredSanitizedString(2, 80, 'Kategori minimal 2 karakter.'),
  description: requiredSanitizedString(
    3,
    250,
    'Keterangan transaksi minimal 3 karakter.',
  ),
  amount: z.coerce.number().positive().max(10000000000),
  referenceCode: optionalSanitizedString(50),
  entryDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD.'),
});

export const housingDepositSchema = z.object({
  housingName: requiredSanitizedString(
    2,
    140,
    'Nama perumahan / RT-RW minimal 2 karakter.',
  ),
  picName: requiredSanitizedString(
    2,
    100,
    'Nama penanggung jawab minimal 2 karakter.',
  ),
  phone: z
    .string()
    .transform((v) => sanitizeText(v).replace(/\s+/g, ''))
    .refine(
      (v) => /^[0-9+\-]{10,20}$/.test(v),
      'Nomor kontak/WhatsApp aktif minimal 10 digit.',
    ),
  materialType: z.enum([
    'PP',
    'HDPE',
    'PE',
    'PET_NonFaspol',
    'PVC_NonFaspol',
    'Campuran_Terpilah',
  ]),
  estimatedWeightKg: z.coerce
    .number()
    .positive('Estimasi berat harus lebih dari 0 kg.')
    .max(50000, 'Estimasi berat maksimal 50.000 kg.'),
  pickupMethod: z.enum(['antar_bsb', 'jemput_bsb']),
  plannedDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal rencana wajib format YYYY-MM-DD.')
    .refine(
      (d) => d >= getDateISO(0),
      'Tanggal rencana setor/jemput tidak boleh di masa lalu.',
    ),
  address: requiredSanitizedString(
    5,
    300,
    'Alamat perumahan minimal 5 karakter.',
  ),
  lat: z.coerce.number().min(-90).max(90).optional(),
  lng: z.coerce.number().min(-180).max(180).optional(),
  notes: optionalSanitizedString(300),
});

export const housingVerificationSchema = z.object({
  verifiedWeightKg: z.coerce
    .number()
    .positive('Berat aktual harus lebih dari 0 kg.')
    .max(50000, 'Berat aktual maksimal 50.000 kg.'),
  actualUnitPriceRp: z.coerce
    .number()
    .min(0, 'Harga satuan tidak boleh negatif.')
    .max(1000000, 'Harga satuan terlalu besar.'),
  actualValueRp: z.coerce
    .number()
    .min(0, 'Nilai insentif tidak boleh negatif.')
    .max(500000000, 'Nilai insentif melebihi batas.'),
  incentivePaymentStatus: z.enum(['menunggu_pembayaran', 'terbayar']),
  adminNotes: requiredSanitizedString(
    3,
    300,
    'Catatan verifikasi petugas BSB minimal 3 karakter.',
  ),
});

export const profileUpdateSchema = z.object({
  displayName: requiredSanitizedString(
    2,
    120,
    'Nama lengkap / unit minimal 2 karakter.',
  ),
  email: z
    .string()
    .transform((v) => sanitizeText(v).toLowerCase())
    .refine(
      (v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v),
      'Format email tidak valid.',
    )
    .refine((v) => v.length <= 160, 'Email maksimal 160 karakter.'),
  picName: optionalSanitizedString(100),
  phone: z
    .string()
    .transform((v) => sanitizeText(v).replace(/\s+/g, ''))
    .refine(
      (v) => v.length === 0 || /^[0-9+\-]{10,20}$/.test(v),
      'Nomor kontak/WhatsApp minimal 10 digit angka.',
    ),
  address: optionalSanitizedString(350),
  bankAccountInfo: optionalSanitizedString(180),
  lat: z.coerce.number().min(-7.7).max(-7.05).optional(),
  lng: z.coerce.number().min(109.2).max(110.05).optional(),
});

export const passwordChangeSchema = z
  .object({
    currentPassword: z
      .string()
      .min(1, 'Password saat ini wajib diisi.'),
    newPassword: z
      .string()
      .min(6, 'Password baru minimal 6 karakter.')
      .max(64, 'Password baru maksimal 64 karakter.'),
    confirmPassword: z
      .string()
      .min(6, 'Konfirmasi password wajib diisi.'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    path: ['confirmPassword'],
    message: 'Konfirmasi password baru tidak sama.',
  })
  .refine((data) => data.currentPassword !== data.newPassword, {
    path: ['newPassword'],
    message: 'Password baru harus berbeda dari password saat ini.',
  });

export const mockLoginSchema = z.object({
  email: z
    .string()
    .transform((v) => sanitizeText(v).toLowerCase())
    .refine((v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'Format email tidak valid.'),
  password: z.string().min(4, 'Password minimal 4 karakter.'),
});

export const BSB_WORKER_POSITIONS = [
  'Operator Reaktor FASPOL',
  'Pemilahan & Sortir Plastik',
  'Logistik & Kurir Armada',
  'Administrasi & Pencatatan',
  'Teknisi & Pemeliharaan',
  'Staf Umum / Lainnya',
] as const;

export const bsbWorkerSchema = z.object({
  fullName: requiredSanitizedString(
    2,
    120,
    'Nama lengkap pekerja minimal 2 karakter.',
    'Nama lengkap maksimal 120 karakter.',
  ),
  phone: z
    .string()
    .transform((v) => sanitizeText(v).replace(/\s+/g, ''))
    .refine(
      (v) => /^[0-9+\-]{10,20}$/.test(v) && normalizePhoneDigits(v).length >= 10,
      'Nomor WhatsApp / HP aktif minimal 10 digit angka.',
    ),
  address: requiredSanitizedString(
    4,
    250,
    'Alamat / Kecamatan minimal 4 karakter.',
    'Alamat maksimal 250 karakter.',
  ),
  position: requiredSanitizedString(
    2,
    80,
    'Posisi / bagian kerja wajib dipilih atau diisi.',
    'Posisi kerja maksimal 80 karakter.',
  ),
  emergencyContactName: requiredSanitizedString(
    2,
    100,
    'Nama kontak darurat minimal 2 karakter.',
    'Nama kontak darurat maksimal 100 karakter.',
  ),
  emergencyContactPhone: z
    .string()
    .transform((v) => sanitizeText(v).replace(/\s+/g, ''))
    .refine(
      (v) => /^[0-9+\-]{9,20}$/.test(v) && normalizePhoneDigits(v).length >= 9,
      'Nomor telepon darurat minimal 9 digit angka.',
    ),
  joinDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Tanggal bergabung wajib format YYYY-MM-DD.')
    .optional(),
  photoUrl: z
    .string()
    .trim()
    .max(1500000, 'Ukuran foto profil pekerja terlalu besar.')
    .optional(),
  notes: optionalSanitizedString(300),
});

export async function compressProfilePhotoToDataUrl(
  file: File,
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Pilih berkas gambar (JPG, PNG, atau WebP) untuk foto profil.');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Gagal membaca berkas foto profil.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Format gambar tidak dapat dimuat.'));
    image.src = rawDataUrl;
  });

  const maxDim = 420;
  let { width, height } = img;
  if (width > maxDim || height > maxDim) {
    const ratio = Math.min(maxDim / width, maxDim / height);
    width = Math.max(1, Math.round(width * ratio));
    height = Math.max(1, Math.round(height * ratio));
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return rawDataUrl;
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);
  return canvas.toDataURL('image/jpeg', 0.82);
}

/**
 * Escapes CSV fields safely (mitigating formula injection).
 */
export function escapeCsvCell(value: string | number | undefined | null): string {
  const str = value === undefined || value === null ? '' : String(value);
  const formulaSafe = /^[=+\-@]/.test(str) ? `'${str}` : str;
  const escaped = formulaSafe.replace(/"/g, '""');
  return `"${escaped}"`;
}
