'use client';

import {
  ArrowLeft,
  CheckCircle2,
  Home,
  KeyRound,
  RotateCcw,
  ShieldCheck,
  ShoppingBag,
  UserPlus,
} from 'lucide-react';
import { useRouter, useSearchParams } from '../lib/router';
import React, { Suspense, useEffect, useState } from 'react';
import { ThemeToggle } from '../components/shared/ThemeToggle';
import { useBsbPlatform, type PortalTarget } from '../context/BsbPlatformContext';
import { DEMO_QUICK_ACCOUNTS } from '../lib/localMockStore';
import { mockLoginSchema } from '../lib/validators';
import type { UserRole } from '../types/bsb';

function routeForRole(role: UserRole): string {
  if (role === 'admin' || role === 'sekretaris') return '/admin';
  if (role === 'perumahan') return '/perumahan';
  return '/pembeli';
}

function defaultCredentialsForMode(target: PortalTarget): {
  email: string;
  password: string;
} {
  if (target === 'perumahan') {
    return { email: 'bsu.griyaasri@bsb.id', password: 'perumahan123' };
  }
  if (target === 'staff') {
    return { email: 'admin@bsb.id', password: 'bsbadmin123' };
  }
  return { email: 'poktan.uji@bsb.id', password: 'pembeli123' };
}

function MasukPortalInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTabParam = searchParams.get('tab');
  const productParam = searchParams.get('product');

  const initialMode: PortalTarget =
    initialTabParam === 'perumahan'
      ? 'perumahan'
      : initialTabParam === 'staff'
        ? 'staff'
        : 'buyer';

  const [mode, setMode] = useState<PortalTarget>(initialMode);
  const [authSubMode, setAuthSubMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState(() => defaultCredentialsForMode(initialMode).email);
  const [password, setPassword] = useState(
    () => defaultCredentialsForMode(initialMode).password,
  );
  const [regName, setRegName] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regAddress, setRegAddress] = useState('');
  const [formError, setFormError] = useState('');
  const [resetNotice, setResetNotice] = useState('');

  const {
    userProfile,
    isSigningIn,
    authError,
    clearAuthError,
    setPreselectedProductId,
    loginQuickRole,
    loginWithPassword,
    registerLocalAccount,
    resetDemoData,
  } = useBsbPlatform();

  useEffect(() => {
    if (productParam) {
      setPreselectedProductId(productParam);
    }
  }, [productParam, setPreselectedProductId]);

  useEffect(() => {
    const resolved: PortalTarget =
      initialTabParam === 'perumahan'
        ? 'perumahan'
        : initialTabParam === 'staff'
          ? 'staff'
          : 'buyer';
    setMode(resolved);
    setAuthSubMode('login');
    const creds = defaultCredentialsForMode(resolved);
    setEmail(creds.email);
    setPassword(creds.password);
  }, [initialTabParam]);

  useEffect(() => {
    if (!userProfile) return;
    router.replace(routeForRole(userProfile.role));
  }, [userProfile, router]);

  const handleSwitchMode = (nextMode: PortalTarget) => {
    clearAuthError();
    setFormError('');
    setResetNotice('');
    setMode(nextMode);
    setAuthSubMode('login');
    const creds = defaultCredentialsForMode(nextMode);
    setEmail(creds.email);
    setPassword(creds.password);
  };

  const handleQuickLogin = async (role: UserRole) => {
    clearAuthError();
    setFormError('');
    try {
      const prof = await loginQuickRole(role);
      router.push(routeForRole(prof.role));
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Gagal masuk ke akun demo.',
      );
    }
  };

  const handleCredentialSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAuthError();
    setFormError('');
    setResetNotice('');

    if (authSubMode === 'register' && mode !== 'staff') {
      if (regName.trim().length < 2) {
        setFormError('Nama lengkap atau nama unit minimal 2 karakter.');
        return;
      }
      const parsed = mockLoginSchema.safeParse({ email, password });
      if (!parsed.success) {
        setFormError(parsed.error.issues[0]?.message ?? 'Input akun tidak valid.');
        return;
      }
      try {
        const prof = await registerLocalAccount({
          displayName: regName.trim(),
          email: parsed.data.email,
          password: parsed.data.password,
          role: mode === 'perumahan' ? 'perumahan' : 'pembeli',
          phone: regPhone.trim(),
          address: regAddress.trim() || 'Kab. Banjarnegara, Jawa Tengah',
        });
        router.push(routeForRole(prof.role));
      } catch (err) {
        setFormError(
          err instanceof Error ? err.message : 'Gagal mendaftarkan akun uji coba.',
        );
      }
      return;
    }

    const parsed = mockLoginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Email atau password tidak valid.');
      return;
    }

    try {
      const prof = await loginWithPassword(parsed.data.email, parsed.data.password);
      router.push(routeForRole(prof.role));
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Email atau password uji coba salah.',
      );
    }
  };

  const handleResetDemo = async () => {
    try {
      await resetDemoData();
      setFormError('');
      clearAuthError();
      setResetNotice(
        'Seluruh data uji coba di server (akun, password awal, katalog, pesanan, setoran perumahan, dan buku kas) berhasil dikembalikan ke kondisi awal.',
      );
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Gagal mereset data uji coba.',
      );
    }
  };

  const visibleError = formError || authError;

  return (
    <div className="min-h-[100dvh] bg-[var(--bg)] text-[var(--text-primary)] flex flex-col">
      <header className="sticky top-0 z-30 bg-[var(--surface)] border-b border-[var(--border)]">
        <div className="mx-auto max-w-[1200px] px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
          <button
            type="button"
            onClick={() => router.push('/')}
            className="nav-box-item cursor-pointer px-2.5 sm:px-3"
          >
            <ArrowLeft className="w-3.5 h-3.5 mr-1.5" />
            <span className="hidden sm:inline">Kembali ke Beranda BSB</span>
            <span className="sm:hidden">Beranda</span>
          </button>

          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <span className="hidden sm:inline font-display uppercase text-[var(--text-primary)] text-sm sm:text-base tracking-tight truncate">
              Bank Sampah Banjarnegara · Portal Akses
            </span>
            <ThemeToggle compact />
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center p-3 sm:p-6">
        <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
          {/* Left: Login / Register Uji Coba Form */}
          <div className="lg:col-span-7 cprep-card-elevated p-4 sm:p-8 space-y-5">
            <div className="grid grid-cols-3 rounded-md overflow-hidden border border-[var(--border)] bg-[var(--surface)]">
              <button
                type="button"
                onClick={() => handleSwitchMode('buyer')}
                className={`py-2.5 px-1.5 sm:px-2 font-ui text-[11px] sm:text-xs uppercase tracking-[0.03em] font-semibold transition-colors cursor-pointer text-center leading-tight border-r border-[var(--border)] ${
                  mode === 'buyer'
                    ? 'bg-[var(--accent)] text-[var(--on-accent)]'
                    : 'bg-[var(--surface)] text-[var(--text-primary)] hover:bg-[var(--surface-strong)]'
                }`}
              >
                Pembeli
              </button>
              <button
                type="button"
                onClick={() => handleSwitchMode('perumahan')}
                className={`py-2.5 px-1.5 sm:px-2 font-ui text-[11px] sm:text-xs uppercase tracking-[0.03em] font-semibold transition-colors cursor-pointer text-center leading-tight border-r border-[var(--border)] ${
                  mode === 'perumahan'
                    ? 'bg-[var(--accent)] text-[var(--on-accent)]'
                    : 'bg-[var(--surface)] text-[var(--text-primary)] hover:bg-[var(--surface-strong)]'
                }`}
              >
                Perumahan
              </button>
              <button
                type="button"
                onClick={() => handleSwitchMode('staff')}
                className={`py-2.5 px-1.5 sm:px-2 font-ui text-[11px] sm:text-xs uppercase tracking-[0.03em] font-semibold transition-colors cursor-pointer text-center leading-tight ${
                  mode === 'staff'
                    ? 'bg-[var(--accent)] text-[var(--on-accent)]'
                    : 'bg-[var(--surface)] text-[var(--text-primary)] hover:bg-[var(--surface-strong)]'
                }`}
              >
                Admin &amp; Staf
              </button>
            </div>

            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h1 className="font-display text-2xl sm:text-3xl uppercase text-[var(--text-primary)] leading-tight">
                  {mode === 'buyer'
                    ? 'Portal Pembeli BSB'
                    : mode === 'perumahan'
                      ? 'Portal Perumahan / BSU'
                      : 'Dashboard Staf & Admin'}
                </h1>
                <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1.5 leading-relaxed">
                  {mode === 'buyer'
                    ? 'Masuk dengan akun uji coba lokal untuk memesan Petasol, memilih titik kirim Banjarnegara, dan memilih metode pembayaran.'
                    : mode === 'perumahan'
                      ? 'Masuk sebagai pengurus BSU/RT-RW perumahan untuk mencatat pemilahan plastik dan pengajuan setor/jemput.'
                      : 'Masuk sebagai Admin untuk akses penuh operasional BSB, atau Sekretaris untuk administrasi kunjungan, setoran perumahan, saldo & laporan, akun & mitra, data pekerja, dan pantau operasional.'}
                </p>
              </div>
              {mode !== 'staff' && (
                <button
                  type="button"
                  onClick={() => {
                    setFormError('');
                    setAuthSubMode((prev) =>
                      prev === 'login' ? 'register' : 'login',
                    );
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs cprep-btn-secondary cursor-pointer whitespace-nowrap shrink-0"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>{authSubMode === 'login' ? 'Daftar Baru' : 'Sudah Punya Akun'}</span>
                </button>
              )}
            </div>

            {visibleError && (
              <div
                role="alert"
                className="p-3.5 ds-status-err text-xs sm:text-sm leading-relaxed"
              >
                {visibleError}
              </div>
            )}

            {resetNotice && (
              <div
                role="status"
                className="p-3.5 ds-status-ok text-xs sm:text-sm flex items-start gap-2"
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{resetNotice}</span>
              </div>
            )}

            <form onSubmit={handleCredentialSubmit} noValidate className="space-y-4">
              {authSubMode === 'register' && mode !== 'staff' && (
                <>
                  <div>
                    <label
                      htmlFor="auth-reg-name"
                      className="block font-display text-xs uppercase text-[var(--text-primary)] mb-1"
                    >
                      {mode === 'perumahan'
                        ? 'Nama Perumahan / BSU / RT-RW *'
                        : 'Nama Pembeli / Kelompok Tani *'}
                    </label>
                    <input
                      id="auth-reg-name"
                      type="text"
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder={
                        mode === 'perumahan'
                          ? 'Contoh: BSU Pesona Wanadadi'
                          : 'Contoh: Poktan Maju Jaya'
                      }
                      className="w-full px-3.5 py-2.5 text-sm ds-input"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="auth-reg-phone"
                        className="block font-display text-xs uppercase text-[var(--text-primary)] mb-1"
                      >
                        Nomor WhatsApp
                      </label>
                      <input
                        id="auth-reg-phone"
                        type="tel"
                        value={regPhone}
                        onChange={(e) => setRegPhone(e.target.value)}
                        placeholder="081234567890"
                        className="w-full px-3.5 py-2.5 text-sm tabular-nums ds-input"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="auth-reg-addr"
                        className="block font-display text-xs uppercase text-[var(--text-primary)] mb-1"
                      >
                        Alamat Banjarnegara
                      </label>
                      <input
                        id="auth-reg-addr"
                        type="text"
                        value={regAddress}
                        onChange={(e) => setRegAddress(e.target.value)}
                        placeholder="Desa/Kecamatan..."
                        className="w-full px-3.5 py-2.5 text-sm ds-input"
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label
                  htmlFor="auth-email"
                  className="block font-display text-xs uppercase text-[var(--text-primary)] mb-1"
                >
                  Email Akun Uji Coba *
                </label>
                <input
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@bsb.id"
                  className="w-full px-3.5 py-2.5 text-sm ds-input"
                  required
                />
              </div>

              <div>
                <label
                  htmlFor="auth-password"
                  className="block font-display text-xs uppercase text-[var(--text-primary)] mb-1"
                >
                  Password *
                </label>
                <input
                  id="auth-password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 6 karakter"
                  className="w-full px-3.5 py-2.5 text-sm ds-input"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={isSigningIn}
                className="w-full py-3.5 px-4 cprep-btn-primary text-xs cursor-pointer inline-flex items-center justify-center gap-2 text-center sm:whitespace-nowrap"
              >
                <KeyRound className="w-4 h-4 shrink-0" />
                <span>
                  {isSigningIn
                    ? 'Memverifikasi...'
                    : authSubMode === 'register' && mode !== 'staff'
                      ? 'Buat & Masuk Akun Uji Coba'
                      : 'Masuk dengan Email & Password'}
                </span>
              </button>
            </form>

            <div className="pt-4 border-t border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
              <p className="font-ui text-xs text-[var(--text-muted)]">
                Penyimpanan aktif: Database Server Terpusat.
              </p>
              <button
                type="button"
                onClick={() => void handleResetDemo()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs cprep-btn-secondary cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Data Uji Coba</span>
              </button>
            </div>
          </div>

          {/* Right: 1-Click Quick Demo Role Cards */}
          <div className="lg:col-span-5 cprep-card p-4 sm:p-6 space-y-4">
            <div>
              <h2 className="font-display text-xl uppercase text-[var(--text-primary)]">
                Login Cepat (1-Klik)
              </h2>
              <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1">
                Pilih langsung akun contoh tiap role atau salin email/password di bawah
                untuk menguji form login dan fitur ganti password.
              </p>
            </div>

            <div className="space-y-3">
              {DEMO_QUICK_ACCOUNTS.map((acc) => (
                <div
                  key={acc.uid}
                  className="p-3.5 sm:p-4 cprep-surface-strong space-y-2"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                        {acc.role === 'admin' || acc.role === 'sekretaris' ? (
                          <ShieldCheck className="w-4 h-4 shrink-0 text-[var(--accent-text)]" />
                        ) : acc.role === 'perumahan' ? (
                          <Home className="w-4 h-4 shrink-0 text-[var(--accent-text)]" />
                        ) : (
                          <ShoppingBag className="w-4 h-4 shrink-0 text-[var(--accent-warm)]" />
                        )}
                        <span className="truncate">{acc.label}</span>
                      </p>
                      <p className="text-xs text-[var(--text-muted)] mt-0.5 leading-snug">
                        {acc.description}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleQuickLogin(acc.role)}
                      disabled={isSigningIn}
                      className="px-3 py-1.5 cprep-btn-primary text-xs whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Masuk
                    </button>
                  </div>
                  <p className="text-[11px] font-ui text-[var(--text-muted)] pt-2 border-t border-[var(--border)] break-all sm:break-normal">
                    {acc.email} · sandi:{' '}
                    <strong className="font-mono text-[var(--text-primary)]">{acc.passwordHint}</strong>
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default function MasukPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[100dvh] bg-[var(--bg)] flex items-center justify-center text-sm font-ui text-[var(--accent-text)]">
          Memuat halaman akses portal BSB...
        </div>
      }
    >
      <MasukPortalInner />
    </Suspense>
  );
}
