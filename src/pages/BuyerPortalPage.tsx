'use client';

import {
  ArrowLeft,
  Bell,
  CreditCard,
  LogOut,
  Package,
  ShoppingCart,
  Truck,
  User,
} from 'lucide-react';
import { useRouter } from '../lib/router';
import React, { useEffect, useMemo, useState } from 'react';
import { OrderCartCheckout } from '../components/phase2/OrderCartCheckout';
import { OrderStatusTracker } from '../components/phase2/OrderStatusTracker';
import { ProductCatalog } from '../components/phase2/ProductCatalog';
import { BuyerPaymentsPanel } from '../components/shared/BuyerPaymentsPanel';
import { FeatureNotificationStrip } from '../components/shared/FeatureNotificationStrip';
import { ProfileAccountPanel } from '../components/shared/ProfileAccountPanel';
import { ThemeToggle } from '../components/shared/ThemeToggle';
import { useBsbPlatform } from '../context/BsbPlatformContext';
import {
  useFeatureNotifications,
  type FeatureActivitiesMap,
} from '../lib/featureNotifications';
import { generateCode } from '../lib/validators';
import type { OrderItem, PaymentMethod, Product } from '../types/bsb';

type BuyerTab = 'katalog' | 'keranjang' | 'lacak' | 'pembayaran' | 'profil';

const NAV_ITEMS: { key: BuyerTab; label: string; icon: React.ReactNode }[] = [
  {
    key: 'katalog',
    label: 'Katalog Produk',
    icon: <Package className="w-4 h-4" />,
  },
  {
    key: 'keranjang',
    label: 'Keranjang',
    icon: <ShoppingCart className="w-4 h-4" />,
  },
  {
    key: 'lacak',
    label: 'Pesanan',
    icon: <Truck className="w-4 h-4" />,
  },
  {
    key: 'pembayaran',
    label: 'Pembayaran',
    icon: <CreditCard className="w-4 h-4" />,
  },
  {
    key: 'profil',
    label: 'Profil',
    icon: <User className="w-4 h-4" />,
  },
];

export default function BuyerPortalPage() {
  const router = useRouter();
  const {
    authReady,
    products,
    userProfile,
    demoMode,
    buyerOrders,
    buyerPayments,
    paymentConfig,
    preselectedProductId,
    setPreselectedProductId,
    createOrder,
    cancelOrder,
    submitOrderPayment,
    payBillTransaction,
    createPaymentTransaction,
    confirmPaymentTransaction,
    updateCurrentProfile,
    changeCurrentPassword,
    resetDemoData,
    signOutPortal,
  } = useBsbPlatform();

  const isAuthorizedBuyer =
    demoMode === 'buyer' || userProfile?.role === 'pembeli';

  useEffect(() => {
    if (!authReady) return;
    if (!isAuthorizedBuyer) {
      if (userProfile?.role === 'perumahan') {
        router.replace('/perumahan');
      } else if (
        userProfile?.role === 'admin' ||
        userProfile?.role === 'sekretaris'
      ) {
        router.replace('/admin');
      } else {
        router.replace('/masuk?tab=buyer');
      }
    }
  }, [authReady, isAuthorizedBuyer, userProfile, router]);

  const [activeTab, setActiveTab] = useState<BuyerTab>(
    preselectedProductId ? 'keranjang' : 'katalog',
  );
  const [cartItems, setCartItems] = useState<OrderItem[]>([]);

  useEffect(() => {
    if (!preselectedProductId) return;
    const found = products.find((p) => p.id === preselectedProductId);
    if (found && found.stock > 0 && found.isActive) {
      setCartItems((prev) => {
        if (prev.some((i) => i.productId === found.id)) return prev;
        return [
          ...prev,
          {
            productId: found.id,
            productName: found.name,
            unit: found.unit,
            unitPrice: found.price,
            quantity: 1,
            subtotal: found.price,
          },
        ];
      });
      setActiveTab('keranjang');
    }
    setPreselectedProductId(null);
  }, [preselectedProductId, products, setPreselectedProductId]);

  const activitiesByFeature = useMemo<FeatureActivitiesMap<BuyerTab>>(
    () => ({
      lacak: buyerOrders.map((o) => ({
        token: `ord:${o.id}:${o.status}:${o.paymentStatus ?? ''}:${String(o.updatedAt ?? o.createdAt ?? '')}`,
        label: `${o.orderCode} (${o.status})`,
        initialUnread: o.status === 'antar' || o.status === 'proses',
      })),
      keranjang: cartItems.map((c) => ({
        token: `cart:${c.productId}:${c.quantity}`,
        label: `${c.productName} × ${c.quantity}`,
        initialUnread: false,
      })),
      katalog: products.map((p) => ({
        token: `prd:${p.id}:${p.price}:${p.stock}:${p.isActive}:${String(p.updatedAt ?? '')}`,
        label: `${p.name} (Stok ${p.stock})`,
        initialUnread: false,
      })),
      pembayaran: buyerPayments.map((p) => ({
        token: `pay:${p.id}:${p.status}:${p.paidAt ?? ''}:${p.confirmedAt ?? ''}:${String(p.updatedAt ?? p.createdAt ?? '')}`,
        label: `${p.paymentCode} (${p.status})`,
        initialUnread:
          p.status === 'menunggu_pembayaran' ||
          p.status === 'ditolak' ||
          (p.recipientId === userProfile?.uid && p.status === 'menunggu_konfirmasi'),
      })),
    }),
    [buyerOrders, buyerPayments, cartItems, products, userProfile?.uid],
  );

  const {
    unreadByFeature,
    totalUnreadCount,
    markFeatureInspected,
    markAllInspected,
  } = useFeatureNotifications(
    userProfile ? `buyer_${userProfile.uid}` : '',
    activeTab,
    activitiesByFeature,
    Boolean(authReady && isAuthorizedBuyer && userProfile),
  );

  const selectTab = (tab: BuyerTab) => {
    markFeatureInspected(tab);
    setActiveTab(tab);
  };

  if (!authReady || !isAuthorizedBuyer || !userProfile) {
    return (
      <div className="min-h-[100dvh] bg-[var(--bg)] flex items-center justify-center text-sm font-ui text-[var(--accent-text)]">
        Memeriksa akses Portal Pembeli BSB...
      </div>
    );
  }

  const handleAddToCart = (product: Product) => {
    setCartItems((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        const nextQty = Math.min(existing.quantity + 1, product.stock);
        return prev.map((i) =>
          i.productId === product.id
            ? { ...i, quantity: nextQty, subtotal: nextQty * i.unitPrice }
            : i,
        );
      }
      return [
        ...prev,
        {
          productId: product.id,
          productName: product.name,
          unit: product.unit,
          unitPrice: product.price,
          quantity: 1,
          subtotal: product.price,
        },
      ];
    });
  };

  const handleUpdateQty = (productId: string, delta: number) => {
    const product = products.find((p) => p.id === productId);
    const maxStock = product?.stock ?? 999;
    setCartItems((prev) =>
      prev
        .map((item) => {
          if (item.productId !== productId) return item;
          const nextQty = Math.min(Math.max(item.quantity + delta, 0), maxStock);
          return {
            ...item,
            quantity: nextQty,
            subtotal: nextQty * item.unitPrice,
          };
        })
        .filter((item) => item.quantity > 0),
    );
  };

  const handleRemoveItem = (productId: string) => {
    setCartItems((prev) => prev.filter((i) => i.productId !== productId));
  };

  const handleSubmitOrder = async (payload: {
    buyerName: string;
    buyerPhone: string;
    deliveryAddress: string;
    deliveryLat: number;
    deliveryLng: number;
    distanceKm: number;
    paymentMethod: PaymentMethod;
    paymentDetail?: string;
    notes?: string;
  }) => {
    for (const item of cartItems) {
      const liveProd = products.find((p) => p.id === item.productId);
      if (!liveProd || !liveProd.isActive) {
        throw new Error(`Produk "${item.productName}" sedang tidak tersedia.`);
      }
      if (item.quantity > liveProd.stock) {
        throw new Error(
          `Stok "${item.productName}" tersisa ${liveProd.stock} ${liveProd.unit}. Kurangi jumlah pesanan terlebih dahulu.`,
        );
      }
    }
    const totalAmount = cartItems.reduce((sum, i) => sum + i.subtotal, 0);
    await createOrder({
      orderCode: generateCode('BSB-ORD'),
      buyerId: userProfile.uid,
      buyerName: payload.buyerName,
      buyerPhone: payload.buyerPhone,
      buyerEmail: userProfile.email,
      deliveryAddress: payload.deliveryAddress,
      deliveryLat: payload.deliveryLat,
      deliveryLng: payload.deliveryLng,
      distanceKm: payload.distanceKm,
      items: cartItems,
      totalAmount,
      paymentMethod: payload.paymentMethod,
      paymentDetail: payload.paymentDetail,
      paymentStatus: 'menunggu_verifikasi',
      status: 'pesan',
      notes: payload.notes,
    });
    setCartItems([]);
    selectTab('lacak');
  };

  const totalCartCount = cartItems.reduce((sum, i) => sum + i.quantity, 0);
  const notificationGroups: { key: BuyerTab; label: string; items: typeof unreadByFeature.lacak }[] = [
    { key: 'katalog', label: 'Katalog Produk', items: unreadByFeature.katalog ?? [] },
    { key: 'keranjang', label: 'Keranjang & Peta Kirim', items: unreadByFeature.keranjang ?? [] },
    { key: 'lacak', label: 'Lacak Pesanan', items: unreadByFeature.lacak ?? [] },
    { key: 'pembayaran', label: 'Pembayaran', items: unreadByFeature.pembayaran ?? [] },
  ];
  const firstUnreadFeature = notificationGroups.find((g) => g.items.length > 0)?.key;

  const activeNav = NAV_ITEMS.find((n) => n.key === activeTab);

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[var(--bg)] text-[var(--text-primary)]">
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
            <span className="text-[var(--border)] font-bold hidden sm:inline">|</span>
            <span className="font-display font-bold uppercase text-[var(--text-primary)] text-xs sm:text-base tracking-wider truncate">
              Portal Pembeli BSB
            </span>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {totalUnreadCount > 0 && firstUnreadFeature && (
              <button
                type="button"
                onClick={() => selectTab(firstUnreadFeature)}
                className="inline-flex items-center gap-1.5 px-2.5 py-2 cprep-btn-primary text-xs cursor-pointer whitespace-nowrap shrink-0"
              >
                <Bell className="w-3.5 h-3.5" />
                <span className="font-mono tabular-nums">
                  {totalUnreadCount} Baru
                </span>
              </button>
            )}
            <ThemeToggle compact />
            <button
              type="button"
              onClick={() => selectTab('profil')}
              className={`hidden md:inline-flex items-center gap-1.5 px-3 py-2 text-xs cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === 'profil' ? 'cprep-btn-primary' : 'cprep-btn-secondary'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              <span className="truncate max-w-[140px]">
                {userProfile.displayName}
                {demoMode === 'buyer' ? ' (Uji Coba)' : ''}
              </span>
            </button>
            <button
              type="button"
              onClick={() => selectTab('keranjang')}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 cprep-btn-secondary text-xs cursor-pointer whitespace-nowrap shrink-0"
            >
              <ShoppingCart className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Keranjang</span>
              <span className="font-mono tabular-nums font-bold">
                ({totalCartCount})
              </span>
            </button>
            <button
              type="button"
              onClick={async () => {
                await signOutPortal();
                router.push('/');
              }}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-xs cprep-btn-secondary cursor-pointer whitespace-nowrap shrink-0"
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
          <nav className="p-2.5 sm:p-3 flex lg:flex-col gap-1.5 overflow-x-auto">
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.key;
              const unreadCount = unreadByFeature[item.key]?.length ?? 0;
              const hasUnread = unreadCount > 0;
              const labelWithCount =
                item.key === 'keranjang'
                  ? `${item.label} (${totalCartCount})`
                  : item.key === 'lacak'
                    ? `${item.label} (${buyerOrders.length})`
                    : item.label;

              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => selectTab(item.key)}
                  className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-md font-ui text-xs font-semibold uppercase tracking-wide border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isActive
                      ? 'bg-[var(--accent)] text-[var(--on-accent)] border-[var(--accent)] font-bold'
                      : hasUnread
                        ? 'bg-[var(--surface-strong)] border-[var(--border)] text-[var(--text-primary)] hover:border-[var(--accent)] hover:text-[var(--accent-text)]'
                        : 'bg-transparent border-transparent text-[var(--text-primary)] hover:border-[var(--border)] hover:bg-[var(--surface-strong)]'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    {item.icon}
                    <span>{labelWithCount}</span>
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
            })}
          </nav>
        </aside>

        {/* Main Workspace */}
        <main className="flex-1 p-4 sm:p-6 space-y-6 max-w-[1320px] w-full min-w-0">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 font-ui text-xs uppercase tracking-wide text-[var(--text-muted)] min-w-0">
                <span className="hidden sm:inline font-medium">
                  Pemesanan Produk &amp; Petasol BSB
                </span>
                <span className="hidden sm:inline">/</span>
                <h1 className="font-display font-bold text-[var(--text-primary)] text-xl sm:text-2xl uppercase tracking-tight truncate">
                  {activeNav?.label}
                </h1>
              </div>
              <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1">
                Pilih produk Petasol atau turunan, tentukan titik kirim pada peta,
                dan pantau status pengiriman secara langsung.
              </p>
            </div>
          </div>

          <FeatureNotificationStrip
            groups={notificationGroups}
            totalUnreadCount={totalUnreadCount}
            onSelectFeature={selectTab}
            onMarkAllInspected={markAllInspected}
          />

          {activeTab === 'katalog' && (
            <div className="space-y-4">
              {totalCartCount > 0 && (
                <div className="p-4 raw-inverted flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs sm:text-sm font-ui font-semibold uppercase tracking-wide">
                    <strong className="font-mono tabular-nums">{totalCartCount} ITEM</strong> SIAP DIPESAN DI KERANJANG ANDA.
                  </p>
                  <button
                    type="button"
                    onClick={() => selectTab('keranjang')}
                    className="px-4 py-2 cprep-btn-secondary text-xs cursor-pointer whitespace-nowrap"
                  >
                    Lanjut ke Keranjang &amp; Peta Kirim →
                  </button>
                </div>
              )}
              <ProductCatalog products={products} onAddToCart={handleAddToCart} />
            </div>
          )}

        {activeTab === 'keranjang' && (
          <OrderCartCheckout
            items={cartItems}
            products={products}
            paymentConfig={paymentConfig}
            defaultName={userProfile.displayName}
            defaultPhone={userProfile.phone}
            defaultAddress={userProfile.address}
            defaultCoordinates={userProfile.coordinates}
            onUpdateQty={handleUpdateQty}
            onRemoveItem={handleRemoveItem}
            onSubmitOrder={handleSubmitOrder}
          />
        )}

        {activeTab === 'lacak' && (
          <OrderStatusTracker
            orders={buyerOrders}
            paymentConfig={paymentConfig}
            onCancelOrder={cancelOrder}
            onSubmitOrderPayment={submitOrderPayment}
          />
        )}

        {activeTab === 'pembayaran' && (
          <BuyerPaymentsPanel
            profile={userProfile}
            orders={buyerOrders}
            payments={buyerPayments}
            paymentConfig={paymentConfig}
            onSubmitOrderPayment={submitOrderPayment}
            onPayBill={payBillTransaction}
            onCreateDirectPayment={createPaymentTransaction}
            onConfirmPayment={confirmPaymentTransaction}
          />
        )}

          {activeTab === 'profil' && (
            <ProfileAccountPanel
              profile={userProfile}
              onUpdateProfile={updateCurrentProfile}
              onChangePassword={changeCurrentPassword}
              onResetDemoData={resetDemoData}
            />
          )}
        </main>
      </div>
    </div>
  );
}
