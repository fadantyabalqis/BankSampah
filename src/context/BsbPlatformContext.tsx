'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import {
  BSB_PAYMENT_CHANNELS,
  INITIAL_HERO_SLIDES,
  INITIAL_PARTNERS,
  INITIAL_PRODUCTS,
  INITIAL_SITE_METRICS,
} from '../data/bsbInitialData';
import {
  apiRequest,
  getInMemorySessionToken,
  setInMemorySessionToken,
} from '../lib/apiClient';
import type {
  HardwareTelemetryPayload,
  RecordEquipmentCheckInput,
  RegisterIotDeviceInput,
  UpdateIotDeviceConnectionPatch,
  UpdateProfilePayload,
  VerifyHousingDepositInput,
  WorkerInputPayload,
} from '../lib/localMockStore';
import type {
  BsbWorker,
  Distribution,
  FinancialLedgerEntry,
  HeroSlide,
  HousingDeposit,
  IncentivePaymentStatus,
  IoTDeviceTelemetry,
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
} from '../types/bsb';

export type PortalTarget = 'buyer' | 'perumahan' | 'staff';

interface PublicBootstrapPayload {
  products: Product[];
  partners: Partner[];
  metrics: SiteMetric;
  heroSlides: HeroSlide[];
  paymentConfig: PaymentChannelSettings;
}

interface PortalStatePayload extends PublicBootstrapPayload {
  userProfile: UserProfile;
  buyerOrders: Order[];
  housingDeposits: HousingDeposit[];
  buyerPayments: PaymentTransaction[];
  housingPayments: PaymentTransaction[];
  adminProducts?: Product[];
  adminOrders?: Order[];
  adminVisits?: VisitBooking[];
  adminRawStocks?: RawMaterialStock[];
  adminBatches?: ProductionBatch[];
  adminDistributions?: Distribution[];
  adminLedger?: FinancialLedgerEntry[];
  adminHousingDeposits?: HousingDeposit[];
  adminPayments?: PaymentTransaction[];
  adminIotDevices?: IoTDeviceTelemetry[];
  adminEquipmentChecks?: ProductionEquipmentCheck[];
  adminHeroSlides?: HeroSlide[];
  adminWorkers?: BsbWorker[];
  portalUsers?: UserProfile[];
}

interface BsbPlatformContextValue {
  authReady: boolean;
  userProfile: UserProfile | null;
  demoMode: 'buyer' | 'perumahan' | null;
  isSigningIn: boolean;
  authError: string;
  clearAuthError: () => void;
  preselectedProductId: string | null;
  setPreselectedProductId: (id: string | null) => void;

  // Public Data
  products: Product[];
  partners: Partner[];
  metrics: SiteMetric;
  heroSlides: HeroSlide[];
  reloadPublicData: () => Promise<void>;

  // Auth & Server Store actions
  loginQuickRole: (role: UserRole) => Promise<UserProfile>;
  loginWithPassword: (email: string, password: string) => Promise<UserProfile>;
  registerLocalAccount: (payload: {
    displayName: string;
    email: string;
    password: string;
    role: 'pembeli' | 'perumahan';
    phone?: string;
    address?: string;
  }) => Promise<UserProfile>;
  loginDemoBuyer: () => Promise<void>;
  loginDemoPerumahan: () => Promise<void>;
  signOutPortal: () => Promise<void>;
  updateCurrentProfile: (payload: UpdateProfilePayload) => Promise<UserProfile>;
  changeCurrentPassword: (currentPassword: string, newPassword: string) => Promise<void>;
  resetDemoData: () => Promise<void>;

  // Buyer data & actions
  buyerOrders: Order[];
  createOrder: (order: Omit<Order, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  cancelOrder: (orderId: string) => Promise<void>;

  // Perumahan data & actions
  housingDeposits: HousingDeposit[];
  submitHousingDeposit: (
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
  deleteHousingDeposit: (depositId: string) => Promise<void>;

  // Admin & Sekretaris workspace
  adminProducts: Product[];
  adminOrders: Order[];
  adminVisits: VisitBooking[];
  adminRawStocks: RawMaterialStock[];
  adminBatches: ProductionBatch[];
  adminDistributions: Distribution[];
  adminLedger: FinancialLedgerEntry[];
  adminHousingDeposits: HousingDeposit[];
  adminPayments: PaymentTransaction[];
  adminIotDevices: IoTDeviceTelemetry[];
  adminEquipmentChecks: ProductionEquipmentCheck[];
  adminHeroSlides: HeroSlide[];
  adminWorkers: BsbWorker[];
  saveHeroSlides: (slides: HeroSlide[]) => Promise<HeroSlide[]>;
  resetHeroSlides: () => Promise<HeroSlide[]>;
  submitPublicWorker: (input: WorkerInputPayload) => Promise<BsbWorker>;
  createWorkerStaff: (input: WorkerInputPayload) => Promise<BsbWorker>;
  updateWorkerStaff: (
    workerId: string,
    patch: Partial<WorkerInputPayload>,
  ) => Promise<BsbWorker>;
  verifyWorkerStaff: (workerId: string) => Promise<BsbWorker>;
  deleteWorkerAdmin: (workerId: string) => Promise<void>;
  buyerPayments: PaymentTransaction[];
  housingPayments: PaymentTransaction[];
  paymentConfig: PaymentChannelSettings;
  portalUsers: UserProfile[];
  needsInitialSeed: boolean;
  adminLoaded: boolean;
  reloadAdminData: () => Promise<PortalStatePayload | null | void>;
  seedDatabase: () => Promise<void>;
  saveProduct: (product: Product) => Promise<void>;
  deleteProduct: (productId: string) => Promise<void>;
  addRawStock: (entry: Omit<RawMaterialStock, 'id' | 'createdAt'>) => Promise<void>;
  addProductionBatch: (batch: Omit<ProductionBatch, 'id' | 'createdAt'>) => Promise<void>;
  updateOrderStatus: (orderId: string, status: OrderStatus, notes?: string) => Promise<void>;
  submitOrderPayment: (
    orderId: string,
    payload: { method: PaymentMethod; referenceNumber?: string; detail?: string },
  ) => Promise<void>;
  confirmOrderPayment: (
    orderId: string,
    decision: 'terkonfirmasi' | 'ditolak',
    notes?: string,
  ) => Promise<void>;
  createPaymentTransaction: (payload: {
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
  payBillTransaction: (
    paymentId: string,
    payload: {
      method: PaymentMethod;
      accountInfo?: string;
      referenceNumber?: string;
      notes?: string;
    },
  ) => Promise<void>;
  confirmPaymentTransaction: (
    paymentId: string,
    decision: 'terkonfirmasi' | 'ditolak',
    notes?: string,
  ) => Promise<void>;
  payHousingIncentive: (
    depositId: string,
    payload: {
      method: PaymentMethod;
      accountInfo?: string;
      referenceNumber?: string;
      notes?: string;
    },
  ) => Promise<void>;
  updateVisitStatus: (bookingId: string, status: VisitStatus, adminNotes?: string) => Promise<void>;
  addDistribution: (dist: Omit<Distribution, 'id' | 'createdAt'>) => Promise<void>;
  addLedgerEntry: (entry: Omit<FinancialLedgerEntry, 'id' | 'createdAt'>) => Promise<void>;
  verifyHousingDeposit: (
    deposit: HousingDeposit,
    input: VerifyHousingDepositInput,
  ) => Promise<{ alreadyVerified?: boolean }>;
  updateHousingIncentiveStatus: (
    depositId: string,
    paymentStatus: IncentivePaymentStatus,
  ) => Promise<void>;
  updatePaymentConfig: (
    config: Partial<PaymentChannelSettings>,
  ) => Promise<PaymentChannelSettings>;
  resetPaymentConfig: () => Promise<PaymentChannelSettings>;
  recordEquipmentCheck: (
    input: RecordEquipmentCheckInput,
  ) => Promise<ProductionEquipmentCheck>;
  pollIotDeviceTelemetry: (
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
  ) => Promise<IoTDeviceTelemetry>;
  registerIotDevice: (input: RegisterIotDeviceInput) => Promise<IoTDeviceTelemetry>;
  updateIotDeviceConnection: (
    deviceId: string,
    patch: UpdateIotDeviceConnectionPatch,
  ) => Promise<IoTDeviceTelemetry>;
  applyHardwareTelemetry: (
    deviceCode: string,
    payload: HardwareTelemetryPayload,
  ) => Promise<{ device: IoTDeviceTelemetry; createdCheck?: ProductionEquipmentCheck }>;
}

const BsbPlatformContext = createContext<BsbPlatformContextValue | null>(null);

export const BsbPlatformProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [authReady, setAuthReady] = useState(false);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [portalUsers, setPortalUsers] = useState<UserProfile[]>([]);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState('');
  const [preselectedProductId, setPreselectedProductId] = useState<string | null>(null);

  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [partners, setPartners] = useState<Partner[]>(INITIAL_PARTNERS);
  const [metrics, setMetrics] = useState<SiteMetric>(INITIAL_SITE_METRICS);
  const [heroSlides, setHeroSlides] = useState<HeroSlide[]>(INITIAL_HERO_SLIDES);
  const [paymentConfig, setPaymentConfig] = useState<PaymentChannelSettings>(
    BSB_PAYMENT_CHANNELS,
  );

  const [buyerOrders, setBuyerOrders] = useState<Order[]>([]);
  const [housingDeposits, setHousingDeposits] = useState<HousingDeposit[]>([]);
  const [buyerPayments, setBuyerPayments] = useState<PaymentTransaction[]>([]);
  const [housingPayments, setHousingPayments] = useState<PaymentTransaction[]>([]);

  const [adminProducts, setAdminProducts] = useState<Product[]>([]);
  const [adminOrders, setAdminOrders] = useState<Order[]>([]);
  const [adminVisits, setAdminVisits] = useState<VisitBooking[]>([]);
  const [adminRawStocks, setAdminRawStocks] = useState<RawMaterialStock[]>([]);
  const [adminBatches, setAdminBatches] = useState<ProductionBatch[]>([]);
  const [adminDistributions, setAdminDistributions] = useState<Distribution[]>([]);
  const [adminLedger, setAdminLedger] = useState<FinancialLedgerEntry[]>([]);
  const [adminHousingDeposits, setAdminHousingDeposits] = useState<HousingDeposit[]>([]);
  const [adminPayments, setAdminPayments] = useState<PaymentTransaction[]>([]);
  const [adminIotDevices, setAdminIotDevices] = useState<IoTDeviceTelemetry[]>([]);
  const [adminEquipmentChecks, setAdminEquipmentChecks] = useState<
    ProductionEquipmentCheck[]
  >([]);
  const [adminHeroSlides, setAdminHeroSlides] = useState<HeroSlide[]>(INITIAL_HERO_SLIDES);
  const [adminWorkers, setAdminWorkers] = useState<BsbWorker[]>([]);

  const applyPublicPayload = useCallback((data: PublicBootstrapPayload) => {
    setProducts(data.products);
    setPartners(data.partners);
    setMetrics(data.metrics);
    setHeroSlides(data.heroSlides);
    setPaymentConfig(data.paymentConfig);
  }, []);

  const clearProtectedState = useCallback(() => {
    setUserProfile(null);
    setPortalUsers([]);
    setBuyerOrders([]);
    setHousingDeposits([]);
    setBuyerPayments([]);
    setHousingPayments([]);
    setAdminProducts([]);
    setAdminOrders([]);
    setAdminVisits([]);
    setAdminRawStocks([]);
    setAdminBatches([]);
    setAdminDistributions([]);
    setAdminLedger([]);
    setAdminHousingDeposits([]);
    setAdminPayments([]);
    setAdminIotDevices([]);
    setAdminEquipmentChecks([]);
    setAdminWorkers([]);
  }, []);

  const reloadPublicData = useCallback(async () => {
    const res = await apiRequest<{ ok: true; data: PublicBootstrapPayload }>(
      '/api/public/bootstrap',
    );
    applyPublicPayload(res.data);
  }, [applyPublicPayload]);

  const syncPortalState = useCallback(
    async (options?: { throwOnError?: boolean }): Promise<PortalStatePayload | null> => {
      if (!getInMemorySessionToken()) {
        await reloadPublicData();
        return null;
      }
      try {
        const res = await apiRequest<{ ok: true; state: PortalStatePayload }>(
          '/api/portal/state',
        );
        const st = res.state;
        applyPublicPayload(st);
        setUserProfile(st.userProfile);
        setBuyerOrders(st.buyerOrders ?? []);
        setHousingDeposits(st.housingDeposits ?? []);
        setBuyerPayments(st.buyerPayments ?? []);
        setHousingPayments(st.housingPayments ?? []);
        setAdminProducts(st.adminProducts ?? []);
        setAdminOrders(st.adminOrders ?? []);
        setAdminVisits(st.adminVisits ?? []);
        setAdminRawStocks(st.adminRawStocks ?? []);
        setAdminBatches(st.adminBatches ?? []);
        setAdminDistributions(st.adminDistributions ?? []);
        setAdminLedger(st.adminLedger ?? []);
        setAdminHousingDeposits(st.adminHousingDeposits ?? []);
        setAdminPayments(st.adminPayments ?? []);
        setAdminIotDevices(st.adminIotDevices ?? []);
        setAdminEquipmentChecks(st.adminEquipmentChecks ?? []);
        setAdminHeroSlides(st.adminHeroSlides ?? st.heroSlides);
        setAdminWorkers(st.adminWorkers ?? []);
        setPortalUsers(st.portalUsers ?? []);
        return st;
      } catch (err) {
        setInMemorySessionToken(null);
        clearProtectedState();
        await reloadPublicData().catch(() => undefined);
        if (options?.throwOnError) {
          throw err;
        }
        return null;
      }
    },
    [applyPublicPayload, clearProtectedState, reloadPublicData],
  );

  useEffect(() => {
    let active = true;
    void syncPortalState()
      .catch(() => undefined)
      .finally(() => {
        if (active) setAuthReady(true);
      });
    return () => {
      active = false;
    };
  }, [syncPortalState]);

  const demoMode: 'buyer' | 'perumahan' | null =
    userProfile?.role === 'perumahan'
      ? 'perumahan'
      : userProfile?.role === 'pembeli'
        ? 'buyer'
        : null;

  const loginQuickRole = async (role: UserRole): Promise<UserProfile> => {
    setAuthError('');
    setIsSigningIn(true);
    try {
      const res = await apiRequest<{ ok: true; profile: UserProfile; token: string }>(
        '/api/auth/demo-login',
        {
          method: 'POST',
          body: JSON.stringify({ role }),
        },
      );
      setInMemorySessionToken(res.token);
      setUserProfile(res.profile);
      await syncPortalState({ throwOnError: true });
      return res.profile;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Login cepat gagal.';
      setAuthError(msg);
      throw err;
    } finally {
      setIsSigningIn(false);
    }
  };

  const loginWithPassword = async (
    email: string,
    password: string,
  ): Promise<UserProfile> => {
    setAuthError('');
    setIsSigningIn(true);
    try {
      const res = await apiRequest<{ ok: true; profile: UserProfile; token: string }>(
        '/api/auth/login',
        {
          method: 'POST',
          body: JSON.stringify({ email, password }),
        },
      );
      setInMemorySessionToken(res.token);
      setUserProfile(res.profile);
      await syncPortalState({ throwOnError: true });
      return res.profile;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Login gagal. Periksa input Anda.';
      setAuthError(msg);
      throw err;
    } finally {
      setIsSigningIn(false);
    }
  };

  const registerLocalAccount = async (payload: {
    displayName: string;
    email: string;
    password: string;
    role: 'pembeli' | 'perumahan';
    phone?: string;
    address?: string;
  }): Promise<UserProfile> => {
    setAuthError('');
    setIsSigningIn(true);
    try {
      const res = await apiRequest<{ ok: true; profile: UserProfile; token: string }>(
        '/api/auth/register',
        {
          method: 'POST',
          body: JSON.stringify(payload),
        },
      );
      setInMemorySessionToken(res.token);
      setUserProfile(res.profile);
      await syncPortalState({ throwOnError: true });
      return res.profile;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Pendaftaran akun gagal.';
      setAuthError(msg);
      throw err;
    } finally {
      setIsSigningIn(false);
    }
  };

  const loginDemoBuyer = async () => {
    await loginQuickRole('pembeli');
  };

  const loginDemoPerumahan = async () => {
    await loginQuickRole('perumahan');
  };

  const signOutPortal = async () => {
    setAuthError('');
    setInMemorySessionToken(null);
    setPreselectedProductId(null);
    clearProtectedState();
    await reloadPublicData().catch(() => undefined);
  };

  const updateCurrentProfile = async (
    payload: UpdateProfilePayload,
  ): Promise<UserProfile> => {
    const res = await apiRequest<{ ok: true; profile: UserProfile }>(
      '/api/auth/profile',
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
    );
    await syncPortalState();
    return res.profile;
  };

  const changeCurrentPassword = async (
    currentPassword: string,
    newPassword: string,
  ): Promise<void> => {
    await apiRequest<{ ok: true }>('/api/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({
        currentPassword,
        newPassword,
        confirmPassword: newPassword,
      }),
    });
  };

  const resetDemoData = async () => {
    await apiRequest<{ ok: true; publicData: PublicBootstrapPayload }>(
      '/api/auth/reset-demo',
      { method: 'POST' },
    );
    await syncPortalState();
  };

  const value: BsbPlatformContextValue = {
    authReady,
    userProfile,
    demoMode,
    isSigningIn,
    authError,
    clearAuthError: () => setAuthError(''),
    preselectedProductId,
    setPreselectedProductId,

    products,
    partners,
    metrics,
    heroSlides,
    reloadPublicData,

    loginQuickRole,
    loginWithPassword,
    registerLocalAccount,
    loginDemoBuyer,
    loginDemoPerumahan,
    signOutPortal,
    updateCurrentProfile,
    changeCurrentPassword,
    resetDemoData,

    buyerOrders,
    createOrder: async (orderInput) => {
      await apiRequest('/api/orders', {
        method: 'POST',
        body: JSON.stringify(orderInput),
      });
      await syncPortalState();
    },
    cancelOrder: async (orderId) => {
      await apiRequest(`/api/orders/${encodeURIComponent(orderId)}/cancel`, {
        method: 'POST',
      });
      await syncPortalState();
    },

    housingDeposits,
    submitHousingDeposit: async (depositInput) => {
      const res = await apiRequest<{ ok: true; deposit: HousingDeposit }>(
        '/api/housing-deposits',
        {
          method: 'POST',
          body: JSON.stringify(depositInput),
        },
      );
      await syncPortalState();
      return res.deposit;
    },
    deleteHousingDeposit: async (depositId) => {
      await apiRequest(`/api/housing-deposits/${encodeURIComponent(depositId)}`, {
        method: 'DELETE',
      });
      await syncPortalState();
    },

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

    saveHeroSlides: async (slides) => {
      const res = await apiRequest<{ ok: true; slides: HeroSlide[] }>(
        '/api/hero-slides',
        {
          method: 'PUT',
          body: JSON.stringify({ slides }),
        },
      );
      await syncPortalState();
      return res.slides;
    },
    resetHeroSlides: async () => {
      const res = await apiRequest<{ ok: true; slides: HeroSlide[] }>(
        '/api/hero-slides/reset',
        { method: 'POST' },
      );
      await syncPortalState();
      return res.slides;
    },

    submitPublicWorker: async (input) => {
      const res = await apiRequest<{ ok: true; worker: BsbWorker }>(
        '/api/public/workers',
        {
          method: 'POST',
          body: JSON.stringify(input),
        },
      );
      if (getInMemorySessionToken()) {
        await syncPortalState();
      }
      return res.worker;
    },
    createWorkerStaff: async (input) => {
      const res = await apiRequest<{ ok: true; worker: BsbWorker }>('/api/workers', {
        method: 'POST',
        body: JSON.stringify(input),
      });
      await syncPortalState();
      return res.worker;
    },
    updateWorkerStaff: async (workerId, patch) => {
      const res = await apiRequest<{ ok: true; worker: BsbWorker }>(
        `/api/workers/${encodeURIComponent(workerId)}`,
        {
          method: 'PATCH',
          body: JSON.stringify(patch),
        },
      );
      await syncPortalState();
      return res.worker;
    },
    verifyWorkerStaff: async (workerId) => {
      const res = await apiRequest<{ ok: true; worker: BsbWorker }>(
        `/api/workers/${encodeURIComponent(workerId)}/verify`,
        { method: 'POST' },
      );
      await syncPortalState();
      return res.worker;
    },
    deleteWorkerAdmin: async (workerId) => {
      await apiRequest(`/api/workers/${encodeURIComponent(workerId)}`, {
        method: 'DELETE',
      });
      await syncPortalState();
    },

    buyerPayments,
    housingPayments,
    paymentConfig,
    portalUsers,
    needsInitialSeed: false,
    adminLoaded: authReady,
    reloadAdminData: syncPortalState,
    seedDatabase: resetDemoData,

    saveProduct: async (prod) => {
      await apiRequest('/api/products', {
        method: 'POST',
        body: JSON.stringify(prod),
      });
      await syncPortalState();
    },
    deleteProduct: async (productId) => {
      await apiRequest(`/api/products/${encodeURIComponent(productId)}`, {
        method: 'DELETE',
      });
      await syncPortalState();
    },
    addRawStock: async (entry) => {
      await apiRequest('/api/raw-stocks', {
        method: 'POST',
        body: JSON.stringify(entry),
      });
      await syncPortalState();
    },
    addProductionBatch: async (batch) => {
      await apiRequest('/api/production-batches', {
        method: 'POST',
        body: JSON.stringify(batch),
      });
      await syncPortalState();
    },
    updateOrderStatus: async (orderId, status, notes) => {
      await apiRequest(`/api/orders/${encodeURIComponent(orderId)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, notes }),
      });
      await syncPortalState();
    },
    submitOrderPayment: async (orderId, payload) => {
      await apiRequest(`/api/orders/${encodeURIComponent(orderId)}/payment`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      await syncPortalState();
    },
    confirmOrderPayment: async (orderId, decision, notes) => {
      await apiRequest(`/api/orders/${encodeURIComponent(orderId)}/confirm-payment`, {
        method: 'POST',
        body: JSON.stringify({ decision, notes }),
      });
      await syncPortalState();
    },
    createPaymentTransaction: async (payload) => {
      const res = await apiRequest<{ ok: true; payment: PaymentTransaction }>(
        '/api/payments',
        {
          method: 'POST',
          body: JSON.stringify(payload),
        },
      );
      await syncPortalState();
      return res.payment;
    },
    payBillTransaction: async (paymentId, payload) => {
      await apiRequest(`/api/payments/${encodeURIComponent(paymentId)}/pay`, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      await syncPortalState();
    },
    confirmPaymentTransaction: async (paymentId, decision, notes) => {
      await apiRequest(`/api/payments/${encodeURIComponent(paymentId)}/confirm`, {
        method: 'POST',
        body: JSON.stringify({ decision, notes }),
      });
      await syncPortalState();
    },
    payHousingIncentive: async (depositId, payload) => {
      await apiRequest(
        `/api/housing-deposits/${encodeURIComponent(depositId)}/pay-incentive`,
        {
          method: 'POST',
          body: JSON.stringify(payload),
        },
      );
      await syncPortalState();
    },
    updateVisitStatus: async (bookingId, status, adminNotes) => {
      await apiRequest(`/api/visits/${encodeURIComponent(bookingId)}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status, adminNotes }),
      });
      await syncPortalState();
    },
    addDistribution: async (dist) => {
      await apiRequest('/api/distributions', {
        method: 'POST',
        body: JSON.stringify(dist),
      });
      await syncPortalState();
    },
    addLedgerEntry: async (entry) => {
      await apiRequest('/api/ledger', {
        method: 'POST',
        body: JSON.stringify(entry),
      });
      await syncPortalState();
    },
    verifyHousingDeposit: async (deposit, input) => {
      const res = await apiRequest<{ ok: true; alreadyVerified?: boolean }>(
        `/api/housing-deposits/${encodeURIComponent(deposit.id)}/verify`,
        {
          method: 'POST',
          body: JSON.stringify(input),
        },
      );
      await syncPortalState();
      return { alreadyVerified: res.alreadyVerified };
    },
    updateHousingIncentiveStatus: async (depositId, paymentStatus) => {
      await apiRequest(
        `/api/housing-deposits/${encodeURIComponent(depositId)}/incentive-status`,
        {
          method: 'PATCH',
          body: JSON.stringify({ paymentStatus }),
        },
      );
      await syncPortalState();
    },
    updatePaymentConfig: async (config) => {
      const res = await apiRequest<{ ok: true; config: PaymentChannelSettings }>(
        '/api/payment-config',
        {
          method: 'PUT',
          body: JSON.stringify(config),
        },
      );
      await syncPortalState();
      return res.config;
    },
    resetPaymentConfig: async () => {
      const res = await apiRequest<{ ok: true; config: PaymentChannelSettings }>(
        '/api/payment-config/reset',
        { method: 'POST' },
      );
      await syncPortalState();
      return res.config;
    },
    recordEquipmentCheck: async (input) => {
      const res = await apiRequest<{ ok: true; check: ProductionEquipmentCheck }>(
        '/api/iot/checks',
        {
          method: 'POST',
          body: JSON.stringify(input),
        },
      );
      await syncPortalState();
      return res.check;
    },
    pollIotDeviceTelemetry: async (deviceId, patch) => {
      const res = await apiRequest<{ ok: true; device: IoTDeviceTelemetry }>(
        `/api/iot/devices/${encodeURIComponent(deviceId)}/poll`,
        {
          method: 'POST',
          body: JSON.stringify({ patch }),
        },
      );
      await syncPortalState();
      return res.device;
    },
    registerIotDevice: async (input) => {
      const res = await apiRequest<{ ok: true; device: IoTDeviceTelemetry }>(
        '/api/iot/devices/register',
        {
          method: 'POST',
          body: JSON.stringify(input),
        },
      );
      await syncPortalState();
      return res.device;
    },
    updateIotDeviceConnection: async (deviceId, patch) => {
      const res = await apiRequest<{ ok: true; device: IoTDeviceTelemetry }>(
        `/api/iot/devices/${encodeURIComponent(deviceId)}/connection`,
        {
          method: 'PATCH',
          body: JSON.stringify(patch),
        },
      );
      await syncPortalState();
      return res.device;
    },
    applyHardwareTelemetry: async (_deviceCode, _payload) => {
      // Telemetry push/pull already persisted server-side by Express IoT bridge;
      // refresh centralized portal state to reflect the latest device & alert logs.
      const st = await syncPortalState();
      const freshDevices = st?.adminIotDevices ?? adminIotDevices;
      const latest = freshDevices.find(
        (d) => d.deviceCode.toUpperCase() === _deviceCode.trim().toUpperCase(),
      );
      return { device: latest ?? freshDevices[0] };
    },
  };

  return (
    <BsbPlatformContext.Provider value={value}>
      {children}
    </BsbPlatformContext.Provider>
  );
};

export function useBsbPlatform(): BsbPlatformContextValue {
  const ctx = useContext(BsbPlatformContext);
  if (!ctx) {
    throw new Error('useBsbPlatform must be used within BsbPlatformProvider');
  }
  return ctx;
}
