import express from 'express';
import fs from 'node:fs';
import dns from 'node:dns/promises';
import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer as createViteServer } from 'vite';
import { z } from 'zod';
import { HOUSING_MATERIAL_RATES } from './src/data/bsbInitialData.ts';
import {
  getPortalStateForUser,
  getPublicBootstrapData,
  loadServerDatabase,
  serverAddDistribution,
  serverAddLedgerEntry,
  serverAddProductionBatch,
  serverAddRawMaterial,
  serverApplyHardwareTelemetry,
  serverCancelBuyerOrder,
  serverChangePassword,
  serverConfirmOrderPaymentStaff,
  serverConfirmPaymentTransaction,
  serverCreateBuyerOrder,
  serverCreateHousingDeposit,
  serverCreatePaymentTransaction,
  serverCreateWorkerStaff,
  serverDeleteHousingDeposit,
  serverDeleteProduct,
  serverDeleteWorkerAdmin,
  serverLoginQuickRole,
  serverLoginWithCredentials,
  serverLookupVisitByTicket,
  serverPayBillTransaction,
  serverPayHousingIncentive,
  serverPollIotDeviceTelemetry,
  serverRecordEquipmentCheck,
  serverRegisterAccount,
  serverRegisterIotDevice,
  serverResetDemoData,
  serverResetHeroSlides,
  serverResetPaymentConfig,
  serverSaveHeroSlides,
  serverSaveProduct,
  serverSubmitOrderPayment,
  serverSubmitPublicWorker,
  serverSubmitVisitBooking,
  serverUpdateHousingDepositStaff,
  serverUpdateHousingIncentiveStatus,
  serverUpdateIotDeviceConnection,
  serverUpdateOrderStatusStaff,
  serverUpdatePaymentConfig,
  serverUpdateProfile,
  serverUpdateVisitStatus,
  serverUpdateWorkerStaff,
  verifySessionToken,
} from './src/lib/bsbServerStore.ts';
import {
  getBridgeDeviceEntry,
  listSanitizedBridgeDevices,
  queryBridgeTelemetry,
  recordBridgeTelemetry,
  safeTokenMatches,
  upsertBridgeDevices,
} from './src/lib/iotServerBridge.ts';
import {
  bsbWorkerSchema,
  distributionSchema,
  equipmentCheckSchema,
  haversineDistanceKm,
  housingDepositSchema,
  housingVerificationSchema,
  iotDeviceRegistrationSchema,
  iotTelemetryIngestSchema,
  ledgerEntrySchema,
  mockLoginSchema,
  orderCheckoutSchema,
  passwordChangeSchema,
  paymentChannelSchema,
  paymentSubmissionSchema,
  productSchema,
  productionBatchSchema,
  profileUpdateSchema,
  rawStockSchema,
  sanitizeText,
  visitBookingSchema,
} from './src/lib/validators.ts';
import type { UserProfile, UserRole } from './src/types/bsb.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type AuthenticatedRequest = express.Request & { authUser?: UserProfile };

function extractBearerToken(req: express.Request): string {
  const auth = req.header('authorization')?.trim() ?? '';
  if (auth.toLowerCase().startsWith('bearer ')) {
    return auth.slice(7).trim();
  }
  return '';
}

function requireAuth(
  req: AuthenticatedRequest,
  res: express.Response,
  next: express.NextFunction,
) {
  const token = extractBearerToken(req);
  const user = verifySessionToken(token);
  if (!user) {
    return res.status(401).json({
      ok: false,
      error: 'Sesi login tidak valid atau telah berakhir. Silakan masuk kembali.',
    });
  }
  req.authUser = user;
  return next();
}

function requireRoles(...roles: UserRole[]) {
  return (
    req: AuthenticatedRequest,
    res: express.Response,
    next: express.NextFunction,
  ) => {
    const user = req.authUser;
    if (!user) {
      return res.status(401).json({
        ok: false,
        error: 'Autentikasi diperlukan.',
      });
    }
    if (!roles.includes(user.role)) {
      return res.status(403).json({
        ok: false,
        error: 'Akses ditolak (403): Peran akun Anda tidak memiliki izin untuk aksi ini.',
      });
    }
    return next();
  };
}

const syncDevicesSchema = z.object({
  devices: z
    .array(
      z.object({
        deviceCode: z
          .string()
          .transform((v) => sanitizeText(v).toUpperCase())
          .refine((v) => /^[A-Z0-9_-]{3,40}$/.test(v)),
        deviceName: z.string().min(2).max(120),
        connectionMode: z.enum(['http_push', 'http_pull', 'simulasi']),
        deviceToken: z.string().min(6).max(128),
        externalEndpointUrl: z.string().max(400).optional(),
      }),
    )
    .max(50),
});

const pullRequestSchema = z.object({
  deviceCode: z.string().min(3).max(40),
  externalEndpointUrl: z.string().url().max(400),
});

function isPrivateOrBlockedIp(ip: string): boolean {
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((p) => Number.isNaN(p))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(ip)) {
    const lower = ip.toLowerCase();
    if (
      lower === '::1' ||
      lower === '::' ||
      lower.startsWith('fe80:') ||
      lower.startsWith('fc') ||
      lower.startsWith('fd')
    ) {
      return true;
    }
    return false;
  }
  return true;
}

async function validatePublicHttpsUrl(rawUrl: string): Promise<URL> {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'https:') {
    throw new Error('Endpoint eksternal wajib menggunakan HTTPS.');
  }
  const hostname = parsed.hostname.toLowerCase();
  if (
    !hostname ||
    hostname === 'localhost' ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal')
  ) {
    throw new Error('Alamat lokal/internal tidak diizinkan untuk penarikan eksternal.');
  }
  if (net.isIP(hostname)) {
    if (isPrivateOrBlockedIp(hostname)) {
      throw new Error('Alamat IP privat atau loopback tidak diizinkan.');
    }
    return parsed;
  }
  const resolved = await dns.lookup(hostname, { all: true });
  if (!resolved.length || resolved.some((r) => isPrivateOrBlockedIp(r.address))) {
    throw new Error('Host tujuan mengarah ke jaringan internal yang diblokir.');
  }
  return parsed;
}

function extractDeviceToken(req: express.Request, bodyToken?: string): string {
  const headerToken = req.header('x-device-token')?.trim();
  if (headerToken) return headerToken;
  const authHeader = req.header('authorization')?.trim();
  if (authHeader && authHeader.toLowerCase().startsWith('bearer ')) {
    return authHeader.slice(7).trim();
  }
  return bodyToken?.trim() ?? '';
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  // Ensure server DB initialized on boot
  loadServerDatabase();

  /* ==================== PUBLIC ROUTES ==================== */

  app.get('/api/public/bootstrap', (_req, res) => {
    return res.json({ ok: true, data: getPublicBootstrapData() });
  });

  app.post('/api/public/visits', (req, res) => {
    try {
      const parsed = visitBookingSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          ok: false,
          error: parsed.error.issues[0]?.message ?? 'Data pengajuan kunjungan tidak valid.',
        });
      }
      const ticketCode =
        typeof req.body?.ticketCode === 'string' && /^BSB-VIS-[A-Z0-9]{4,10}$/.test(req.body.ticketCode.trim())
          ? req.body.ticketCode.trim()
          : `BSB-VIS-${Math.random().toString(36).slice(2, 8).toUpperCase()}`;
      const visit = serverSubmitVisitBooking({
        ...parsed.data,
        ticketCode,
      });
      return res.status(201).json({ ok: true, visit });
    } catch (err) {
      return res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Gagal menyimpan pengajuan kunjungan.',
      });
    }
  });

  app.get('/api/public/visits/lookup', (req, res) => {
    const ticket = typeof req.query.ticketCode === 'string' ? req.query.ticketCode : '';
    const found = serverLookupVisitByTicket(ticket);
    if (!found) {
      return res.status(404).json({
        ok: false,
        error: 'Kode tiket kunjungan tidak ditemukan.',
      });
    }
    return res.json({ ok: true, result: found });
  });

  app.post('/api/public/workers', (req, res) => {
    try {
      const parsed = bsbWorkerSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          ok: false,
          error: parsed.error.issues[0]?.message ?? 'Data formulir pekerja tidak valid.',
        });
      }
      const worker = serverSubmitPublicWorker(parsed.data);
      return res.status(201).json({ ok: true, worker });
    } catch (err) {
      return res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Gagal mengirim data pekerja.',
      });
    }
  });

  const roadRouteCache = new Map<
    string,
    {
      coordinates: [number, number][];
      distanceKm: number;
      durationMin: number;
      steps: { instruction: string; distanceText: string }[];
      source: 'osrm' | 'fallback';
    }
  >();

  function formatRoadStepDistance(meters: number): string {
    if (meters >= 1000) {
      return `${(meters / 1000).toFixed(1)} km`;
    }
    return `${Math.max(10, Math.round(meters / 10) * 10)} m`;
  }

  function translateOsrmManeuver(step: {
    maneuver?: { type?: string; modifier?: string };
    name?: string;
    distance?: number;
  }): string {
    const type = step.maneuver?.type ?? '';
    const mod = step.maneuver?.modifier ?? '';
    const road = step.name?.trim() ? sanitizeText(step.name.trim()) : 'jalan tanpa nama';
    if (type === 'depart') return `Mulai dari ${road}`;
    if (type === 'arrive') return 'Tiba di lokasi tujuan';
    if (type === 'roundabout' || type === 'rotary') return `Masuk bundaran ke ${road}`;
    if (mod.includes('sharp right')) return `Belok tajam kanan ke ${road}`;
    if (mod.includes('slight right')) return `Serong kanan ke ${road}`;
    if (mod.includes('right')) return `Belok kanan ke ${road}`;
    if (mod.includes('sharp left')) return `Belok tajam kiri ke ${road}`;
    if (mod.includes('slight left')) return `Serong kiri ke ${road}`;
    if (mod.includes('left')) return `Belok kiri ke ${road}`;
    if (mod === 'uturn') return `Putar balik di ${road}`;
    return `Ikuti ${road}`;
  }

  app.get('/api/public/route', async (req, res) => {
    const schema = z.object({
      fromLat: z.coerce.number().min(-11).max(6).default(-7.394),
      fromLng: z.coerce.number().min(94).max(142).default(109.619),
      toLat: z.coerce.number().min(-11).max(6),
      toLng: z.coerce.number().min(94).max(142),
    });

    const parsed = schema.safeParse(req.query);
    if (!parsed.success) {
      return res.status(400).json({
        ok: false,
        error: 'Koordinat asal/tujuan tidak valid untuk perhitungan rute.',
      });
    }

    const fromLat = Math.round(parsed.data.fromLat * 10000) / 10000;
    const fromLng = Math.round(parsed.data.fromLng * 10000) / 10000;
    const toLat = Math.round(parsed.data.toLat * 10000) / 10000;
    const toLng = Math.round(parsed.data.toLng * 10000) / 10000;

    const cacheKey = `${fromLat},${fromLng}->${toLat},${toLng}`;
    const cached = roadRouteCache.get(cacheKey);
    if (cached) {
      return res.json({ ok: true, route: cached });
    }

    const fallbackDist = haversineDistanceKm(fromLat, fromLng, toLat, toLng);
    const fallbackRoute = {
      coordinates: [
        [fromLat, fromLng],
        [toLat, toLng],
      ] as [number, number][],
      distanceKm: fallbackDist,
      durationMin: Math.max(1, Math.round((fallbackDist / 30) * 60)),
      steps: [] as { instruction: string; distanceText: string }[],
      source: 'fallback' as const,
    };

    // If same point, return zero route without calling OSRM
    if (Math.abs(fromLat - toLat) < 0.0002 && Math.abs(fromLng - toLng) < 0.0002) {
      return res.json({
        ok: true,
        route: {
          coordinates: [[fromLat, fromLng], [toLat, toLng]],
          distanceKm: 0,
          durationMin: 1,
          steps: [{ instruction: 'Sudah berada di lokasi Workshop BSB', distanceText: '0 m' }],
          source: 'osrm' as const,
        },
      });
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    try {
      const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${fromLng},${fromLat};${toLng},${toLat}?overview=full&geometries=geojson&steps=true`;
      const upstream = await fetch(osrmUrl, {
        signal: controller.signal,
        headers: { Accept: 'application/json' },
      });
      if (!upstream.ok) {
        return res.json({ ok: true, route: fallbackRoute });
      }
      const data = (await upstream.json()) as {
        code?: string;
        routes?: {
          distance?: number;
          duration?: number;
          geometry?: { coordinates?: [number, number][] };
          legs?: {
            steps?: {
              distance?: number;
              name?: string;
              maneuver?: { type?: string; modifier?: string };
            }[];
          }[];
        }[];
      };
      const best = data.routes?.[0];
      const rawCoords = best?.geometry?.coordinates;
      if (data.code !== 'Ok' || !best || !Array.isArray(rawCoords) || rawCoords.length < 2) {
        return res.json({ ok: true, route: fallbackRoute });
      }

      const coordinates: [number, number][] = rawCoords.map(([lng, lat]) => [lat, lng]);
      const distanceKm = Math.round(((best.distance ?? 0) / 1000) * 100) / 100;
      const durationMin = Math.max(1, Math.round((best.duration ?? 0) / 60));
      const rawSteps = best.legs?.[0]?.steps ?? [];
      const steps = rawSteps
        .filter((s, idx) => idx === 0 || idx === rawSteps.length - 1 || (s.distance ?? 0) >= 35)
        .slice(0, 14)
        .map((s) => ({
          instruction: translateOsrmManeuver(s),
          distanceText:
            s.maneuver?.type === 'arrive'
              ? 'Tujuan'
              : formatRoadStepDistance(s.distance ?? 0),
        }));

      const resolved = {
        coordinates,
        distanceKm,
        durationMin,
        steps,
        source: 'osrm' as const,
      };
      if (roadRouteCache.size >= 250) {
        const firstKey = roadRouteCache.keys().next().value;
        if (firstKey) roadRouteCache.delete(firstKey);
      }
      roadRouteCache.set(cacheKey, resolved);
      return res.json({ ok: true, route: resolved });
    } catch {
      return res.json({ ok: true, route: fallbackRoute });
    } finally {
      clearTimeout(timer);
    }
  });

  /* ==================== AUTHENTICATION ROUTES ==================== */

  app.post('/api/auth/login', (req, res) => {
    try {
      const parsed = mockLoginSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          ok: false,
          error: parsed.error.issues[0]?.message ?? 'Email atau password tidak valid.',
        });
      }
      const result = serverLoginWithCredentials(parsed.data.email, parsed.data.password);
      return res.json({ ok: true, ...result });
    } catch (err) {
      return res.status(401).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Login gagal.',
      });
    }
  });

  app.post('/api/auth/demo-login', (req, res) => {
    if (process.env.DISABLE_DEMO_LOGIN === 'true') {
      return res.status(403).json({
        ok: false,
        error: 'Mode login cepat demo dinonaktifkan oleh konfigurasi server.',
      });
    }
    try {
      const roleSchema = z.enum(['admin', 'sekretaris', 'perumahan', 'pembeli']);
      const parsed = roleSchema.safeParse(req.body?.role);
      if (!parsed.success) {
        return res.status(400).json({ ok: false, error: 'Peran demo tidak valid.' });
      }
      const result = serverLoginQuickRole(parsed.data);
      return res.json({ ok: true, ...result });
    } catch (err) {
      return res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Gagal masuk ke akun demo.',
      });
    }
  });

  app.post('/api/auth/register', (req, res) => {
    try {
      const regSchema = z.object({
        displayName: z.string().transform(sanitizeText).refine((v) => v.length >= 2 && v.length <= 120, 'Nama minimal 2 karakter.'),
        email: z.string().transform((v) => sanitizeText(v).toLowerCase()).refine((v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'Format email tidak valid.'),
        password: z.string().min(6, 'Password minimal 6 karakter.').max(64),
        role: z.enum(['pembeli', 'perumahan']),
        phone: z.string().max(24).optional(),
        address: z.string().max(300).optional(),
      });
      const parsed = regSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          ok: false,
          error: parsed.error.issues[0]?.message ?? 'Data pendaftaran tidak valid.',
        });
      }
      const result = serverRegisterAccount(parsed.data);
      return res.status(201).json({ ok: true, ...result });
    } catch (err) {
      return res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Gagal mendaftarkan akun.',
      });
    }
  });

  app.post('/api/auth/reset-demo', (req: AuthenticatedRequest, res) => {
    if (process.env.DISABLE_DEMO_LOGIN === 'true') {
      const token = extractBearerToken(req);
      const user = verifySessionToken(token);
      if (!user || user.role !== 'admin') {
        return res.status(403).json({
          ok: false,
          error: 'Reset data hanya diizinkan oleh Admin.',
        });
      }
    }
    serverResetDemoData();
    return res.json({ ok: true, publicData: getPublicBootstrapData() });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
    return res.json({ ok: true, profile: req.authUser });
  });

  app.put('/api/auth/profile', requireAuth, (req: AuthenticatedRequest, res) => {
    try {
      const parsed = profileUpdateSchema.safeParse({
        ...req.body,
        lat: req.body?.coordinates?.lat ?? req.body?.lat,
        lng: req.body?.coordinates?.lng ?? req.body?.lng,
      });
      if (!parsed.success) {
        return res.status(400).json({
          ok: false,
          error: parsed.error.issues[0]?.message ?? 'Data profil tidak valid.',
        });
      }
      const updated = serverUpdateProfile(req.authUser!.uid, {
        displayName: parsed.data.displayName,
        email: parsed.data.email,
        picName: parsed.data.picName,
        phone: parsed.data.phone,
        address: parsed.data.address,
        bankAccountInfo: parsed.data.bankAccountInfo,
        coordinates:
          parsed.data.lat !== undefined && parsed.data.lng !== undefined
            ? { lat: parsed.data.lat, lng: parsed.data.lng }
            : undefined,
      });
      return res.json({ ok: true, profile: updated });
    } catch (err) {
      return res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Gagal memperbarui profil.',
      });
    }
  });

  app.post('/api/auth/change-password', requireAuth, (req: AuthenticatedRequest, res) => {
    try {
      const parsed = passwordChangeSchema.safeParse({
        currentPassword: req.body?.currentPassword,
        newPassword: req.body?.newPassword,
        confirmPassword: req.body?.confirmPassword ?? req.body?.newPassword,
      });
      if (!parsed.success) {
        return res.status(400).json({
          ok: false,
          error: parsed.error.issues[0]?.message ?? 'Data ubah password tidak valid.',
        });
      }
      serverChangePassword(
        req.authUser!.uid,
        parsed.data.currentPassword,
        parsed.data.newPassword,
      );
      return res.json({ ok: true });
    } catch (err) {
      return res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Gagal mengganti password.',
      });
    }
  });

  /* ==================== PORTAL STATE SYNC ==================== */

  app.get('/api/portal/state', requireAuth, (req: AuthenticatedRequest, res) => {
    return res.json({ ok: true, state: getPortalStateForUser(req.authUser!) });
  });

  /* ==================== BUYER ORDERS ==================== */

  app.post(
    '/api/orders',
    requireAuth,
    requireRoles('pembeli', 'admin'),
    (req: AuthenticatedRequest, res) => {
      try {
        const parsed = orderCheckoutSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            ok: false,
            error: parsed.error.issues[0]?.message ?? 'Data pesanan tidak valid.',
          });
        }
        const itemsSchema = z
          .array(
            z.object({
              productId: z.string().min(1),
              productName: z.string().min(1),
              unit: z.string().min(1),
              unitPrice: z.number().min(0),
              quantity: z.number().positive(),
              subtotal: z.number().min(0),
            }),
          )
          .min(1, 'Keranjang belanja tidak boleh kosong.');
        const parsedItems = itemsSchema.safeParse(req.body?.items);
        if (!parsedItems.success) {
          return res.status(400).json({
            ok: false,
            error: parsedItems.error.issues[0]?.message ?? 'Item pesanan tidak valid.',
          });
        }

        const db = loadServerDatabase();
        let computedTotal = 0;
        const verifiedItems = parsedItems.data.map((item) => {
          const prod = db.products.find((p) => p.id === item.productId);
          if (!prod || !prod.isActive) {
            throw new Error(`Produk "${item.productName}" tidak tersedia.`);
          }
          const subtotal = Math.round(prod.price * item.quantity);
          computedTotal += subtotal;
          return {
            productId: prod.id,
            productName: prod.name,
            unit: prod.unit,
            unitPrice: prod.price,
            quantity: item.quantity,
            subtotal,
          };
        });

        const order = serverCreateBuyerOrder({
          orderCode:
            typeof req.body?.orderCode === 'string' && req.body.orderCode.trim()
              ? sanitizeText(req.body.orderCode)
              : `BSB-ORD-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
          buyerId: req.authUser!.uid,
          buyerName: parsed.data.buyerName,
          buyerPhone: parsed.data.buyerPhone,
          buyerEmail: req.authUser!.email,
          deliveryAddress: parsed.data.deliveryAddress,
          deliveryLat: parsed.data.deliveryLat,
          deliveryLng: parsed.data.deliveryLng,
          distanceKm: Number(req.body?.distanceKm) || 0,
          items: verifiedItems,
          totalAmount: computedTotal,
          paymentMethod: parsed.data.paymentMethod,
          paymentDetail: parsed.data.paymentDetail,
          paymentReference:
            typeof req.body?.paymentReference === 'string'
              ? sanitizeText(req.body.paymentReference)
              : undefined,
          paymentStatus: 'menunggu_verifikasi',
          status: 'pesan',
          notes: parsed.data.notes,
        });
        return res.status(201).json({ ok: true, order });
      } catch (err) {
        return res.status(400).json({
          ok: false,
          error: err instanceof Error ? err.message : 'Gagal membuat pesanan.',
        });
      }
    },
  );

  app.post('/api/orders/:id/cancel', requireAuth, (req: AuthenticatedRequest, res) => {
    try {
      serverCancelBuyerOrder(String(req.params.id), req.authUser!.uid);
      return res.json({ ok: true });
    } catch (err) {
      return res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Gagal membatalkan pesanan.',
      });
    }
  });

  app.post('/api/orders/:id/payment', requireAuth, (req: AuthenticatedRequest, res) => {
    try {
      const schema = z.object({
        method: z.enum(['transfer_bank', 'qris', 'cod']),
        referenceNumber: z.string().max(100).optional(),
        detail: z.string().max(160).optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ ok: false, error: 'Payload pembayaran tidak valid.' });
      }
      const order = serverSubmitOrderPayment(
        String(req.params.id),
        req.authUser!.uid,
        req.authUser!.role === 'admin',
        parsed.data,
      );
      return res.json({ ok: true, order });
    } catch (err) {
      return res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Gagal mengirim bukti pembayaran.',
      });
    }
  });

  app.patch(
    '/api/orders/:id/status',
    requireAuth,
    requireRoles('admin'),
    (req: AuthenticatedRequest, res) => {
      try {
        const schema = z.object({
          status: z.enum(['pesan', 'proses', 'antar', 'selesai', 'dibatalkan']),
          notes: z.string().max(300).optional(),
        });
        const parsed = schema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({ ok: false, error: 'Status pesanan tidak valid.' });
        }
        const out = serverUpdateOrderStatusStaff(
          String(req.params.id),
          parsed.data.status,
          parsed.data.notes,
          req.authUser!.displayName,
        );
        return res.json({ ok: true, ...out });
      } catch (err) {
        return res.status(400).json({
          ok: false,
          error: err instanceof Error ? err.message : 'Gagal memperbarui status pesanan.',
        });
      }
    },
  );

  app.post(
    '/api/orders/:id/confirm-payment',
    requireAuth,
    requireRoles('admin'),
    (req: AuthenticatedRequest, res) => {
      try {
        const schema = z.object({
          decision: z.enum(['terkonfirmasi', 'ditolak']),
          notes: z.string().max(300).optional(),
        });
        const parsed = schema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({ ok: false, error: 'Keputusan pembayaran tidak valid.' });
        }
        serverConfirmOrderPaymentStaff(
          String(req.params.id),
          parsed.data.decision,
          req.authUser!.displayName,
          parsed.data.notes,
        );
        return res.json({ ok: true });
      } catch (err) {
        return res.status(400).json({
          ok: false,
          error: err instanceof Error ? err.message : 'Gagal mengonfirmasi pembayaran pesanan.',
        });
      }
    },
  );

  /* ==================== HOUSING DEPOSITS ==================== */

  app.post(
    '/api/housing-deposits',
    requireAuth,
    requireRoles('perumahan', 'admin'),
    (req: AuthenticatedRequest, res) => {
      try {
        const parsed = housingDepositSchema.safeParse({
          ...req.body,
          lat: req.body?.coordinates?.lat ?? req.body?.lat,
          lng: req.body?.coordinates?.lng ?? req.body?.lng,
        });
        if (!parsed.success) {
          return res.status(400).json({
            ok: false,
            error: parsed.error.issues[0]?.message ?? 'Data setoran perumahan tidak valid.',
          });
        }
        const rateInfo = HOUSING_MATERIAL_RATES[parsed.data.materialType];
        const serverUnitPriceRp = rateInfo?.ratePerKg ?? 2800;
        const serverIsFaspol = rateInfo?.faspolCompatible ?? true;
        const serverEstimatedValueRp = Math.round(
          parsed.data.estimatedWeightKg * serverUnitPriceRp,
        );
        const created = serverCreateHousingDeposit({
          depositCode:
            typeof req.body?.depositCode === 'string' && req.body.depositCode.trim()
              ? sanitizeText(req.body.depositCode)
              : `BSB-PRH-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
          housingUnitId: req.authUser!.uid,
          housingName: parsed.data.housingName,
          picName: parsed.data.picName,
          phone: parsed.data.phone,
          materialType: parsed.data.materialType,
          isFaspol: serverIsFaspol,
          estimatedWeightKg: parsed.data.estimatedWeightKg,
          isActualWeight: false,
          estimatedUnitPriceRp: serverUnitPriceRp,
          estimatedValueRp: serverEstimatedValueRp,
          pickupMethod: parsed.data.pickupMethod,
          plannedDate: parsed.data.plannedDate,
          address: parsed.data.address,
          coordinates:
            parsed.data.lat !== undefined && parsed.data.lng !== undefined
              ? { lat: parsed.data.lat, lng: parsed.data.lng }
              : req.authUser!.coordinates,
          notes: parsed.data.notes,
          status: 'diajukan',
        });
        return res.status(201).json({ ok: true, deposit: created });
      } catch (err) {
        return res.status(400).json({
          ok: false,
          error: err instanceof Error ? err.message : 'Gagal mengajukan setoran perumahan.',
        });
      }
    },
  );

  app.delete(
    '/api/housing-deposits/:id',
    requireAuth,
    requireRoles('perumahan', 'admin'),
    (req: AuthenticatedRequest, res) => {
      try {
        serverDeleteHousingDeposit(String(req.params.id), req.authUser!.uid);
        return res.json({ ok: true });
      } catch (err) {
        return res.status(400).json({
          ok: false,
          error: err instanceof Error ? err.message : 'Gagal membatalkan pengajuan setoran.',
        });
      }
    },
  );

  app.post(
    '/api/housing-deposits/:id/verify',
    requireAuth,
    requireRoles('admin', 'sekretaris'),
    (req: AuthenticatedRequest, res) => {
      try {
        const nextStatus = req.body?.nextStatus;
        if (nextStatus === 'dijemput_diterima') {
          const out = serverUpdateHousingDepositStaff(
            String(req.params.id),
            {
              nextStatus: 'dijemput_diterima',
              adminNotes: sanitizeText(String(req.body?.adminNotes ?? '')),
            },
            req.authUser!.displayName,
          );
          return res.json({ ok: true, ...out });
        }

        const parsed = housingVerificationSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            ok: false,
            error: parsed.error.issues[0]?.message ?? 'Data verifikasi bobot tidak valid.',
          });
        }
        const out = serverUpdateHousingDepositStaff(
          String(req.params.id),
          {
            nextStatus: 'tertimbang_tercatat',
            ...parsed.data,
          },
          req.authUser!.displayName,
        );
        return res.json({ ok: true, ...out });
      } catch (err) {
        return res.status(400).json({
          ok: false,
          error: err instanceof Error ? err.message : 'Gagal memverifikasi setoran perumahan.',
        });
      }
    },
  );

  app.patch(
    '/api/housing-deposits/:id/incentive-status',
    requireAuth,
    requireRoles('admin', 'sekretaris'),
    (req: AuthenticatedRequest, res) => {
      try {
        const schema = z.object({
          paymentStatus: z.enum(['menunggu_pembayaran', 'terbayar']),
        });
        const parsed = schema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({ ok: false, error: 'Status insentif tidak valid.' });
        }
        serverUpdateHousingIncentiveStatus(
          String(req.params.id),
          parsed.data.paymentStatus,
          req.authUser!.displayName,
        );
        return res.json({ ok: true });
      } catch (err) {
        return res.status(400).json({
          ok: false,
          error: err instanceof Error ? err.message : 'Gagal memperbarui status insentif.',
        });
      }
    },
  );

  app.post(
    '/api/housing-deposits/:id/pay-incentive',
    requireAuth,
    requireRoles('admin'),
    (req: AuthenticatedRequest, res) => {
      try {
        const schema = z.object({
          method: z.enum(['transfer_bank', 'qris', 'cod']),
          accountInfo: z.string().max(180).optional(),
          referenceNumber: z.string().max(100).optional(),
          notes: z.string().max(300).optional(),
        });
        const parsed = schema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({ ok: false, error: 'Data pembayaran insentif tidak valid.' });
        }
        const deposit = serverPayHousingIncentive(
          String(req.params.id),
          parsed.data,
          req.authUser!.displayName,
        );
        return res.json({ ok: true, deposit });
      } catch (err) {
        return res.status(400).json({
          ok: false,
          error: err instanceof Error ? err.message : 'Gagal memproses pembayaran insentif.',
        });
      }
    },
  );

  /* ==================== PAYMENTS ==================== */

  app.post('/api/payments', requireAuth, (req: AuthenticatedRequest, res) => {
    try {
      const parsed = paymentSubmissionSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          ok: false,
          error: parsed.error.issues[0]?.message ?? 'Data transaksi pembayaran tidak valid.',
        });
      }
      const directionSchema = z.enum([
        'pembeli_ke_bsb',
        'perumahan_ke_bsb',
        'bsb_ke_perumahan',
      ]);
      const dirParsed = directionSchema.safeParse(req.body?.direction);
      if (!dirParsed.success) {
        return res.status(400).json({ ok: false, error: 'Arah pembayaran tidak valid.' });
      }
      const isAdmin = req.authUser!.role === 'admin';
      const direction = dirParsed.data;
      if (direction === 'bsb_ke_perumahan' && !isAdmin) {
        return res.status(403).json({
          ok: false,
          error: 'Hanya Admin yang dapat mencatat pembayaran keluar dari BSB.',
        });
      }

      const status =
        isAdmin && req.body?.status === 'terkonfirmasi'
          ? 'terkonfirmasi'
          : isAdmin && req.body?.status === 'menunggu_pembayaran'
            ? 'menunggu_pembayaran'
            : 'menunggu_konfirmasi';

      const created = serverCreatePaymentTransaction({
        direction,
        payerId: isAdmin && req.body?.payerId ? String(req.body.payerId) : req.authUser!.uid,
        payerName:
          isAdmin && req.body?.payerName
            ? sanitizeText(String(req.body.payerName))
            : req.authUser!.displayName,
        recipientId:
          isAdmin && req.body?.recipientId ? String(req.body.recipientId) : 'bsb-kasilib',
        recipientName:
          isAdmin && req.body?.recipientName
            ? sanitizeText(String(req.body.recipientName))
            : 'Bank Sampah Banjarnegara (BSB Kasilib)',
        relatedType: req.body?.relatedType ?? 'pembayaran_langsung',
        relatedId: req.body?.relatedId ? String(req.body.relatedId) : undefined,
        relatedCode: req.body?.relatedCode ? sanitizeText(String(req.body.relatedCode)) : undefined,
        description: parsed.data.description,
        amount: parsed.data.amount,
        method: parsed.data.method,
        accountInfo: parsed.data.accountInfo,
        referenceNumber: parsed.data.referenceNumber,
        status,
        notes: parsed.data.notes,
        confirmedBy: status === 'terkonfirmasi' ? req.authUser!.displayName : undefined,
      });
      return res.status(201).json({ ok: true, payment: created });
    } catch (err) {
      return res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Gagal membuat transaksi pembayaran.',
      });
    }
  });

  app.post('/api/payments/:id/pay', requireAuth, (req: AuthenticatedRequest, res) => {
    try {
      const schema = z.object({
        method: z.enum(['transfer_bank', 'qris', 'cod']),
        accountInfo: z.string().max(180).optional(),
        referenceNumber: z.string().max(100).optional(),
        notes: z.string().max(300).optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ ok: false, error: 'Data pembayaran tagihan tidak valid.' });
      }
      const updated = serverPayBillTransaction(
        String(req.params.id),
        req.authUser!.uid,
        req.authUser!.role === 'admin',
        parsed.data,
      );
      return res.json({ ok: true, payment: updated });
    } catch (err) {
      return res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Gagal membayar tagihan.',
      });
    }
  });

  app.post('/api/payments/:id/confirm', requireAuth, (req: AuthenticatedRequest, res) => {
    try {
      const schema = z.object({
        decision: z.enum(['terkonfirmasi', 'ditolak']),
        notes: z.string().max(300).optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({ ok: false, error: 'Keputusan konfirmasi tidak valid.' });
      }
      const updated = serverConfirmPaymentTransaction(
        String(req.params.id),
        req.authUser!.uid,
        req.authUser!.role === 'admin',
        parsed.data.decision,
        req.authUser!.displayName,
        parsed.data.notes,
      );
      return res.json({ ok: true, payment: updated });
    } catch (err) {
      return res.status(400).json({
        ok: false,
        error: err instanceof Error ? err.message : 'Gagal mengonfirmasi pembayaran.',
      });
    }
  });

  app.put(
    '/api/payment-config',
    requireAuth,
    requireRoles('admin'),
    (req: AuthenticatedRequest, res) => {
      try {
        const parsed = paymentChannelSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            ok: false,
            error: parsed.error.issues[0]?.message ?? 'Konfigurasi saluran pembayaran tidak valid.',
          });
        }
        const config = serverUpdatePaymentConfig(
          {
            ...parsed.data,
            qrisCustomImageUrl:
              typeof req.body?.qrisCustomImageUrl === 'string'
                ? req.body.qrisCustomImageUrl
                : undefined,
          },
          req.authUser!.displayName,
        );
        return res.json({ ok: true, config });
      } catch (err) {
        return res.status(400).json({
          ok: false,
          error: err instanceof Error ? err.message : 'Gagal menyimpan pengaturan QRIS/rekening.',
        });
      }
    },
  );

  app.post(
    '/api/payment-config/reset',
    requireAuth,
    requireRoles('admin'),
    (req: AuthenticatedRequest, res) => {
      const config = serverResetPaymentConfig(req.authUser!.displayName);
      return res.json({ ok: true, config });
    },
  );

  /* ==================== PRODUCTS, RAW STOCK, PRODUCTION, HERO, VISITS, LEDGER, WORKERS ==================== */

  app.post(
    '/api/products',
    requireAuth,
    requireRoles('admin'),
    (req: AuthenticatedRequest, res) => {
      try {
        const parsed = productSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            ok: false,
            error: parsed.error.issues[0]?.message ?? 'Data produk tidak valid.',
          });
        }
        const id =
          typeof req.body?.id === 'string' && req.body.id.trim()
            ? req.body.id.trim()
            : `prod-${Date.now()}`;
        serverSaveProduct({
          id,
          ...parsed.data,
        });
        return res.json({ ok: true });
      } catch (err) {
        return res.status(400).json({
          ok: false,
          error: err instanceof Error ? err.message : 'Gagal menyimpan produk.',
        });
      }
    },
  );

  app.delete(
    '/api/products/:id',
    requireAuth,
    requireRoles('admin'),
    (req: AuthenticatedRequest, res) => {
      serverDeleteProduct(String(req.params.id));
      return res.json({ ok: true });
    },
  );

  app.post(
    '/api/raw-stocks',
    requireAuth,
    requireRoles('admin'),
    (req: AuthenticatedRequest, res) => {
      try {
        const parsed = rawStockSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            ok: false,
            error: parsed.error.issues[0]?.message ?? 'Data stok bahan baku tidak valid.',
          });
        }
        const created = serverAddRawMaterial({
          ...parsed.data,
          recordedBy: req.authUser!.displayName,
        });
        return res.status(201).json({ ok: true, entry: created });
      } catch (err) {
        return res.status(400).json({
          ok: false,
          error: err instanceof Error ? err.message : 'Gagal mencatat stok bahan baku.',
        });
      }
    },
  );

  app.post(
    '/api/production-batches',
    requireAuth,
    requireRoles('admin'),
    (req: AuthenticatedRequest, res) => {
      try {
        const parsed = productionBatchSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            ok: false,
            error: parsed.error.issues[0]?.message ?? 'Data batch produksi tidak valid.',
          });
        }
        const created = serverAddProductionBatch(parsed.data);
        return res.status(201).json({ ok: true, batch: created });
      } catch (err) {
        return res.status(400).json({
          ok: false,
          error: err instanceof Error ? err.message : 'Gagal menyimpan batch produksi.',
        });
      }
    },
  );

  app.patch(
    '/api/visits/:id/status',
    requireAuth,
    requireRoles('admin', 'sekretaris'),
    (req: AuthenticatedRequest, res) => {
      try {
        const schema = z.object({
          status: z.enum(['menunggu', 'disetujui', 'ditolak', 'selesai']),
          adminNotes: z.string().max(300).optional(),
        });
        const parsed = schema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({ ok: false, error: 'Status kunjungan tidak valid.' });
        }
        serverUpdateVisitStatus(
          String(req.params.id),
          parsed.data.status,
          parsed.data.adminNotes,
        );
        return res.json({ ok: true });
      } catch (err) {
        return res.status(400).json({
          ok: false,
          error: err instanceof Error ? err.message : 'Gagal memperbarui status kunjungan.',
        });
      }
    },
  );

  app.post(
    '/api/distributions',
    requireAuth,
    requireRoles('admin', 'sekretaris'),
    (req: AuthenticatedRequest, res) => {
      try {
        const parsed = distributionSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            ok: false,
            error: parsed.error.issues[0]?.message ?? 'Data penyaluran tidak valid.',
          });
        }
        const created = serverAddDistribution({
          ...parsed.data,
          productId: req.body?.productId ? String(req.body.productId) : undefined,
          recordedBy: req.authUser!.displayName,
        });
        return res.status(201).json({ ok: true, distribution: created });
      } catch (err) {
        return res.status(400).json({
          ok: false,
          error: err instanceof Error ? err.message : 'Gagal mencatat penyaluran.',
        });
      }
    },
  );

  app.post(
    '/api/ledger',
    requireAuth,
    requireRoles('admin', 'sekretaris'),
    (req: AuthenticatedRequest, res) => {
      try {
        const parsed = ledgerEntrySchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            ok: false,
            error: parsed.error.issues[0]?.message ?? 'Data entri buku kas tidak valid.',
          });
        }
        const created = serverAddLedgerEntry({
          ...parsed.data,
          recordedBy: req.authUser!.displayName,
        });
        return res.status(201).json({ ok: true, entry: created });
      } catch (err) {
        return res.status(400).json({
          ok: false,
          error: err instanceof Error ? err.message : 'Gagal mencatat entri buku kas.',
        });
      }
    },
  );

  app.put(
    '/api/hero-slides',
    requireAuth,
    requireRoles('admin'),
    (req: AuthenticatedRequest, res) => {
      try {
        const schema = z.array(
          z.object({
            id: z.string().optional(),
            title: z.string().max(140),
            caption: z.string().max(260),
            imageUrl: z.string().min(1).max(2000000),
            isActive: z.boolean(),
            order: z.number().optional(),
          }),
        );
        const parsed = schema.safeParse(req.body?.slides);
        if (!parsed.success) {
          return res.status(400).json({ ok: false, error: 'Format slide beranda tidak valid.' });
        }
        const slides = serverSaveHeroSlides(
          parsed.data.map((s, idx) => ({
            id: s.id ?? `hero-${idx + 1}`,
            title: s.title,
            caption: s.caption,
            imageUrl: s.imageUrl,
            isActive: s.isActive,
            order: s.order ?? idx + 1,
          })),
        );
        return res.json({ ok: true, slides });
      } catch (err) {
        return res.status(400).json({
          ok: false,
          error: err instanceof Error ? err.message : 'Gagal menyimpan slide beranda.',
        });
      }
    },
  );

  app.post(
    '/api/hero-slides/reset',
    requireAuth,
    requireRoles('admin'),
    (_req, res) => {
      const slides = serverResetHeroSlides();
      return res.json({ ok: true, slides });
    },
  );

  app.post(
    '/api/workers',
    requireAuth,
    requireRoles('admin', 'sekretaris'),
    (req: AuthenticatedRequest, res) => {
      try {
        const parsed = bsbWorkerSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            ok: false,
            error: parsed.error.issues[0]?.message ?? 'Data pekerja tidak valid.',
          });
        }
        const created = serverCreateWorkerStaff(
          {
            ...parsed.data,
            workStatus: req.body?.workStatus,
            verificationStatus: req.body?.verificationStatus,
          },
          req.authUser!.displayName,
        );
        return res.status(201).json({ ok: true, worker: created });
      } catch (err) {
        return res.status(400).json({
          ok: false,
          error: err instanceof Error ? err.message : 'Gagal menambahkan data pekerja.',
        });
      }
    },
  );

  app.patch(
    '/api/workers/:id',
    requireAuth,
    requireRoles('admin', 'sekretaris'),
    (req: AuthenticatedRequest, res) => {
      try {
        const updated = serverUpdateWorkerStaff(
          String(req.params.id),
          req.body ?? {},
          req.authUser!.displayName,
        );
        return res.json({ ok: true, worker: updated });
      } catch (err) {
        return res.status(400).json({
          ok: false,
          error: err instanceof Error ? err.message : 'Gagal memperbarui data pekerja.',
        });
      }
    },
  );

  app.post(
    '/api/workers/:id/verify',
    requireAuth,
    requireRoles('admin', 'sekretaris'),
    (req: AuthenticatedRequest, res) => {
      try {
        const updated = serverUpdateWorkerStaff(
          String(req.params.id),
          { verificationStatus: 'terverifikasi' },
          req.authUser!.displayName,
        );
        return res.json({ ok: true, worker: updated });
      } catch (err) {
        return res.status(400).json({
          ok: false,
          error: err instanceof Error ? err.message : 'Gagal memverifikasi pekerja.',
        });
      }
    },
  );

  app.delete(
    '/api/workers/:id',
    requireAuth,
    requireRoles('admin'),
    (req: AuthenticatedRequest, res) => {
      serverDeleteWorkerAdmin(String(req.params.id));
      return res.json({ ok: true });
    },
  );

  /* ==================== IOT EQUIPMENT & AUTHENTICATED BRIDGE ROUTES ==================== */

  app.post(
    '/api/iot/checks',
    requireAuth,
    requireRoles('admin'),
    (req: AuthenticatedRequest, res) => {
      try {
        const parsed = equipmentCheckSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            ok: false,
            error: parsed.error.issues[0]?.message ?? 'Data pengecekan alat tidak valid.',
          });
        }
        const check = serverRecordEquipmentCheck(parsed.data, req.authUser!.displayName);
        return res.status(201).json({ ok: true, check });
      } catch (err) {
        return res.status(400).json({
          ok: false,
          error: err instanceof Error ? err.message : 'Gagal mencatat inspeksi alat.',
        });
      }
    },
  );

  app.post(
    '/api/iot/devices/register',
    requireAuth,
    requireRoles('admin'),
    (req: AuthenticatedRequest, res) => {
      try {
        const parsed = iotDeviceRegistrationSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            ok: false,
            error: parsed.error.issues[0]?.message ?? 'Data registrasi unit IoT tidak valid.',
          });
        }
        const device = serverRegisterIotDevice(parsed.data, req.authUser!.displayName);
        return res.status(201).json({ ok: true, device });
      } catch (err) {
        return res.status(400).json({
          ok: false,
          error: err instanceof Error ? err.message : 'Gagal mendaftarkan unit IoT.',
        });
      }
    },
  );

  app.patch(
    '/api/iot/devices/:id/connection',
    requireAuth,
    requireRoles('admin'),
    (req: AuthenticatedRequest, res) => {
      try {
        const device = serverUpdateIotDeviceConnection(String(req.params.id), req.body ?? {});
        return res.json({ ok: true, device });
      } catch (err) {
        return res.status(400).json({
          ok: false,
          error: err instanceof Error ? err.message : 'Gagal memperbarui koneksi IoT.',
        });
      }
    },
  );

  app.post(
    '/api/iot/devices/:id/poll',
    requireAuth,
    requireRoles('admin'),
    (req: AuthenticatedRequest, res) => {
      try {
        const device = serverPollIotDeviceTelemetry(
          String(req.params.id),
          req.body?.patch,
        );
        return res.json({ ok: true, device });
      } catch (err) {
        return res.status(400).json({
          ok: false,
          error: err instanceof Error ? err.message : 'Gagal membaca simulasi telemetri IoT.',
        });
      }
    },
  );

  app.get(
    '/api/iot/devices',
    requireAuth,
    requireRoles('admin', 'sekretaris'),
    (_req, res) => {
      res.json({
        ok: true,
        devices: listSanitizedBridgeDevices(),
      });
    },
  );

  app.post(
    '/api/iot/devices',
    requireAuth,
    requireRoles('admin'),
    (req, res) => {
      try {
        const parsed = syncDevicesSchema.safeParse(req.body);
        if (!parsed.success) {
          return res.status(400).json({
            ok: false,
            error: 'Format registrasi unit IoT tidak valid.',
          });
        }
        upsertBridgeDevices(parsed.data.devices);
        return res.json({
          ok: true,
          syncedCount: parsed.data.devices.length,
          devices: listSanitizedBridgeDevices(),
        });
      } catch {
        return res.status(400).json({
          ok: false,
          error: 'Gagal memproses payload sinkronisasi unit IoT.',
        });
      }
    },
  );

  app.get(
    '/api/iot/telemetry',
    requireAuth,
    requireRoles('admin', 'sekretaris'),
    (req, res) => {
      const deviceCode =
        typeof req.query.deviceCode === 'string' ? req.query.deviceCode : undefined;
      const since = typeof req.query.since === 'string' ? req.query.since : undefined;
      const result = queryBridgeTelemetry({ deviceCode, since });
      res.json({
        ok: true,
        serverTime: new Date().toISOString(),
        ...result,
      });
    },
  );

  // Device hardware push endpoint (authenticated via x-device-token)
  app.post('/api/iot/telemetry', (req, res) => {
    try {
      const parsed = iotTelemetryIngestSchema.safeParse(req.body);
      if (!parsed.success) {
        return res.status(400).json({
          ok: false,
          error:
            parsed.error.issues[0]?.message ?? 'Data telemetri IoT tidak sesuai skema.',
        });
      }
      const payload = parsed.data;
      const deviceEntry = getBridgeDeviceEntry(payload.deviceCode);
      if (!deviceEntry) {
        return res.status(404).json({
          ok: false,
          error: `Unit ${payload.deviceCode} belum terdaftar. Daftarkan unit di dashboard BSB terlebih dahulu.`,
        });
      }
      const providedToken = extractDeviceToken(req, payload.deviceToken);
      if (!safeTokenMatches(deviceEntry.deviceToken, providedToken)) {
        return res.status(401).json({
          ok: false,
          error:
            'Token perangkat (x-device-token) tidak valid atau tidak cocok dengan unit terdaftar.',
        });
      }
      const snapshot = recordBridgeTelemetry(payload, 'http_push');
      try {
        serverApplyHardwareTelemetry(snapshot.deviceCode, {
          ...snapshot,
          sourceLabel: 'http_push',
        });
      } catch {
        // Bridge snapshot still recorded
      }
      return res.json({
        ok: true,
        message: `Telemetri unit ${snapshot.deviceCode} diterima.`,
        snapshot,
      });
    } catch {
      return res.status(400).json({
        ok: false,
        error: 'Payload JSON telemetri tidak valid.',
      });
    }
  });

  app.post(
    '/api/iot/pull',
    requireAuth,
    requireRoles('admin'),
    async (req, res) => {
      try {
        const parsedReq = pullRequestSchema.safeParse(req.body);
        if (!parsedReq.success) {
          return res.status(400).json({
            ok: false,
            error: 'Parameter permintaan penarikan gateway IoT tidak valid.',
          });
        }
        const code = parsedReq.data.deviceCode.trim().toUpperCase();
        const entry = getBridgeDeviceEntry(code);
        if (!entry) {
          return res.status(404).json({
            ok: false,
            error: `Unit ${code} belum terdaftar.`,
          });
        }
        const safeUrl = await validatePublicHttpsUrl(parsedReq.data.externalEndpointUrl);
        const upstreamRes = await fetch(safeUrl.toString(), {
          method: 'GET',
          headers: { Accept: 'application/json' },
          redirect: 'error',
          signal: AbortSignal.timeout(6000),
        });
        if (!upstreamRes.ok) {
          return res.status(502).json({
            ok: false,
            error: `Gateway IoT eksternal merespons status HTTP ${upstreamRes.status}.`,
          });
        }
        const upstreamJson = (await upstreamRes.json()) as Record<string, unknown>;
        const parsedTelemetry = iotTelemetryIngestSchema.safeParse({
          ...upstreamJson,
          deviceCode: code,
        });
        if (!parsedTelemetry.success) {
          return res.status(422).json({
            ok: false,
            error:
              parsedTelemetry.error.issues[0]?.message ??
              'Format JSON dari endpoint IoT eksternal tidak sesuai skema sensor FASPOL.',
          });
        }
        const snapshot = recordBridgeTelemetry(parsedTelemetry.data, 'http_pull');
        try {
          serverApplyHardwareTelemetry(snapshot.deviceCode, {
            ...snapshot,
            sourceLabel: 'http_pull',
          });
        } catch {
          // Bridge snapshot still recorded
        }
        return res.json({
          ok: true,
          message: `Data sensor unit ${snapshot.deviceCode} berhasil ditarik dari gateway HTTPS.`,
          snapshot,
        });
      } catch (err) {
        return res.status(400).json({
          ok: false,
          error:
            err instanceof Error
              ? err.message
              : 'Gagal menarik data dari gateway IoT eksternal.',
        });
      }
    },
  );

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexHtml = path.join(distDir, 'index.html');
      if (fs.existsSync(indexHtml)) {
        res.sendFile(indexHtml);
      } else {
        res.status(404).send('Build output not found');
      }
    });
  }

  app.listen(3000, '0.0.0.0', () => {
    console.log('Bank Sampah Banjarnegara server running on http://0.0.0.0:3000');
  });
}

startServer();
