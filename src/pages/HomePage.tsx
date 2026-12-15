'use client';

import {
  ArrowRight,
  Clock,
  Gamepad2,
  Home,
  MapPin,
  Menu,
  X,
} from 'lucide-react';
import Link from '../lib/router';
import { useRouter } from '../lib/router';
import React, { useEffect, useState } from 'react';
import { HeroProfile } from '../components/phase1/HeroProfile';
import { ReplicaPartnerCatalog } from '../components/phase1/ReplicaPartnerCatalog';
import { VisitBookingForm } from '../components/phase1/VisitBookingForm';
import { ThemeToggle } from '../components/shared/ThemeToggle';
import { useBsbPlatform } from '../context/BsbPlatformContext';
import { HOUSING_MATERIAL_RATES } from '../data/bsbInitialData';
import { formatRupiah } from '../lib/validators';

export default function PublicHomePage() {
  const router = useRouter();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<'beranda' | 'katalog' | 'setoran' | 'booking'>('beranda');
  const {
    products,
    partners,
    metrics,
    heroSlides,
    userProfile,
    demoMode,
    setPreselectedProductId,
  } = useBsbPlatform();

  useEffect(() => {
    const sectionIds: Array<'beranda' | 'katalog' | 'setoran' | 'booking'> = [
      'beranda',
      'katalog',
      'setoran',
      'booking',
    ];
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const id = entry.target.id as 'beranda' | 'katalog' | 'setoran' | 'booking';
            if (sectionIds.includes(id)) {
              setActiveSection(id);
            }
          }
        }
      },
      { rootMargin: '-30% 0px -55% 0px', threshold: 0.05 },
    );

    for (const id of sectionIds) {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    }

    return () => observer.disconnect();
  }, []);

  const scrollToSection = (id: string) => {
    if (id === 'beranda' || id === 'katalog' || id === 'setoran' || id === 'booking') {
      setActiveSection(id);
    }
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleOpenPortal = () => {
    if (userProfile?.role === 'admin' || userProfile?.role === 'sekretaris') {
      router.push('/admin');
      return;
    }
    if (userProfile?.role === 'perumahan' || demoMode === 'perumahan') {
      router.push('/perumahan');
      return;
    }
    if (userProfile?.role === 'pembeli' || demoMode === 'buyer') {
      router.push('/pembeli');
      return;
    }
    router.push('/masuk');
  };

  const handleOrderProduct = (productId: string) => {
    setPreselectedProductId(productId);
    if (userProfile?.role === 'pembeli' || demoMode === 'buyer') {
      router.push('/pembeli');
      return;
    }
    router.push(`/masuk?tab=buyer&product=${encodeURIComponent(productId)}`);
  };

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[var(--bg)] text-[var(--text-primary)]">
      {/* Top Navbar */}
      <header className="sticky top-0 z-30 bg-[var(--surface)] border-b border-[var(--border)]">
        <div className="mx-auto max-w-[1200px] px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
          <a
            href="#beranda"
            onClick={(e) => {
              e.preventDefault();
              scrollToSection('beranda');
            }}
            className="font-display text-xs sm:text-base uppercase tracking-tight text-[var(--text-primary)] truncate min-w-0"
          >
            Bank Sampah Banjarnegara
          </a>

          <nav className="hidden lg:flex items-center gap-2 shrink-0">
            <a
              href="#beranda"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('beranda');
              }}
              className={activeSection === 'beranda' ? 'nav-box-item-active' : 'nav-box-item'}
            >
              Beranda
            </a>
            <Link
              href="/edukasi"
              className="nav-box-item"
            >
              Edukasi &amp; Game
            </Link>
            <a
              href="#katalog"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('katalog');
              }}
              className={activeSection === 'katalog' ? 'nav-box-item-active' : 'nav-box-item'}
            >
              Katalog
            </a>
            <a
              href="#setoran"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('setoran');
              }}
              className={activeSection === 'setoran' ? 'nav-box-item-active' : 'nav-box-item'}
            >
              Setor Plastik
            </a>
            <a
              href="#booking"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('booking');
              }}
              className={activeSection === 'booking' ? 'nav-box-item-active' : 'nav-box-item'}
            >
              Kunjungan
            </a>
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <ThemeToggle compact />
            <button
              type="button"
              onClick={handleOpenPortal}
              className="px-2.5 sm:px-4 py-1.5 cprep-btn-primary text-[11px] sm:text-xs whitespace-nowrap shrink-0 cursor-pointer"
            >
              {userProfile ? 'Buka Portal →' : 'Portal Masuk →'}
            </button>
            <button
              type="button"
              aria-label={mobileMenuOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="lg:hidden p-1.5 cprep-btn-secondary cursor-pointer shrink-0"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <nav
            aria-label="Navigasi Mobile"
            className="lg:hidden border-t border-[var(--border)] bg-[var(--surface)] px-4 py-3 flex flex-col gap-2 font-ui text-xs uppercase"
          >
            <a
              href="#beranda"
              onClick={(e) => {
                e.preventDefault();
                setMobileMenuOpen(false);
                scrollToSection('beranda');
              }}
              className={`${activeSection === 'beranda' ? 'nav-box-item-active' : 'nav-box-item'} w-full justify-start`}
            >
              Beranda
            </a>
            <Link
              href="/edukasi"
              onClick={() => setMobileMenuOpen(false)}
              className="nav-box-item w-full justify-start"
            >
              Edukasi &amp; Game
            </Link>
            <a
              href="#katalog"
              onClick={(e) => {
                e.preventDefault();
                setMobileMenuOpen(false);
                scrollToSection('katalog');
              }}
              className={`${activeSection === 'katalog' ? 'nav-box-item-active' : 'nav-box-item'} w-full justify-start`}
            >
              Katalog
            </a>
            <a
              href="#setoran"
              onClick={(e) => {
                e.preventDefault();
                setMobileMenuOpen(false);
                scrollToSection('setoran');
              }}
              className={`${activeSection === 'setoran' ? 'nav-box-item-active' : 'nav-box-item'} w-full justify-start`}
            >
              Setor Plastik
            </a>
            <a
              href="#booking"
              onClick={(e) => {
                e.preventDefault();
                setMobileMenuOpen(false);
                scrollToSection('booking');
              }}
              className={`${activeSection === 'booking' ? 'nav-box-item-active' : 'nav-box-item'} w-full justify-start`}
            >
              Kunjungan
            </a>
          </nav>
        )}
      </header>

      <main className="flex-1">
        <HeroProfile
          metrics={metrics}
          slides={heroSlides}
          onJumpToSection={scrollToSection}
        />

        {/* Deep Forest Contrast Edukasi Section (#133828 surface / #FFFFFF text) */}
        <section
          id="edukasi"
          className="py-16 border-b border-[var(--border)] bg-[var(--surface-inverted)] text-[var(--on-inverted)]"
        >
          <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
            <div className="border border-white/20 rounded-xl bg-white/[0.03] p-6 md:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-7 space-y-4">
                <p className="font-ui text-xs uppercase tracking-[0.08em] font-semibold text-[#FBBF24]">
                  [ 01 ] Edukasi Sirkular &amp; Simulator Interaktif
                </p>
                <h2 className="font-display text-3xl sm:text-5xl leading-[1.05] uppercase text-balance">
                  Uji Pemahaman Pilah Plastik &amp; Reaktor FASPOL
                </h2>
                <p className="text-sm sm:text-base leading-[1.6] max-w-2xl text-white/85">
                  Pilah fraksi PP, HDPE, PE vs PET, PVC, dan organik dalam mini-game
                  interaktif beserta detail bacaan bahasa sederhana, glosarium istilah
                  teknis, dan simulator Petasol Cetane Number 54 hasil riset BRIN &amp;
                  Baperlitbang.
                </p>
                <div className="pt-3 flex flex-wrap items-center gap-3">
                  <Link
                    href="/edukasi"
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-3.5 rounded-md bg-[var(--accent)] text-white border border-white/20 font-ui text-xs font-semibold uppercase tracking-[0.06em] hover:bg-[var(--accent-hover)] transition-colors text-center sm:whitespace-nowrap"
                  >
                    <Gamepad2 className="w-4 h-4 shrink-0" />
                    <span>Masuk Halaman Edukasi &amp; Game</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </Link>
                  <Link
                    href="/edukasi?tab=encyclopedia"
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-3.5 rounded-md bg-white/10 text-white border border-white/30 font-ui text-xs font-semibold uppercase tracking-[0.06em] hover:bg-white/20 transition-colors text-center sm:whitespace-nowrap"
                  >
                    <span>Baca Panduan PP, HDPE &amp; Istilah</span>
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-5 grid grid-cols-1 gap-4">
                <Link
                  href="/edukasi"
                  className="p-5 rounded-lg border border-white/20 bg-white/[0.04] hover:bg-white/[0.1] hover:border-[#FBBF24]/70 transition-colors block"
                >
                  <p className="font-ui text-xs uppercase font-semibold tracking-[0.05em] text-[#FBBF24] mb-1">
                    Modul A · Mini-Game &amp; Bacaan
                  </p>
                  <h3 className="font-display text-lg uppercase">
                    Mini-Game &amp; Detail Polimer
                  </h3>
                  <p className="text-xs sm:text-sm mt-1.5 leading-relaxed text-white/80">
                    Tantangan FASPOL vs Non-FASPOL dilengkapi petunjuk pemula dan
                    artikel lengkap PP, HDPE, LDPE, PET, serta PVC.
                  </p>
                </Link>

                <Link
                  href="/edukasi?tab=glossary"
                  className="p-5 rounded-lg border border-white/20 bg-white/[0.04] hover:bg-white/[0.1] hover:border-[#FBBF24]/70 transition-colors block"
                >
                  <p className="font-ui text-xs uppercase font-semibold tracking-[0.05em] text-[#FBBF24] mb-1">
                    Modul B · Simulator &amp; Kamus
                  </p>
                  <h3 className="font-display text-lg uppercase">
                    Simulator FASPOL &amp; Glosarium
                  </h3>
                  <p className="text-xs sm:text-sm mt-1.5 leading-relaxed text-white/80">
                    Simulasi 4 tahap Pirolisis 420–480°C beserta kamus sederhana
                    untuk memahami istilah teknis seperti CN 54 dan Kondensor.
                  </p>
                </Link>
              </div>
            </div>
          </div>
        </section>

        <ReplicaPartnerCatalog
          products={products}
          partners={partners}
          onOrderProduct={handleOrderProduct}
        />

        {/* Housing & BSU Plastic Deposit Program Section */}
        <section
          id="setoran"
          className="py-16 border-b border-[var(--border)] bg-[var(--bg)]"
        >
          <div className="mx-auto max-w-[1200px] px-4 sm:px-6 space-y-8">
            <div className="flex flex-wrap items-end justify-between gap-6">
              <div className="max-w-2xl">
                <p className="font-ui text-xs uppercase tracking-[0.08em] font-semibold text-[var(--accent-text)] mb-2">
                  [ 03 ] Layanan Nasabah Perumahan, BSU &amp; RT/RW Banjarnegara
                </p>
                <h2 className="font-display text-3xl sm:text-5xl text-[var(--text-primary)] leading-[1.05] uppercase text-balance">
                  Setor Plastik Terpilah &amp; Tarif Resmi
                </h2>
                <p className="text-sm sm:text-base text-[var(--text-muted)] mt-3 leading-relaxed">
                  Pengurus Bank Sampah Unit (BSU), perumahan, maupun RT/RW di Kabupaten
                  Banjarnegara dapat mengajukan penjemputan armada BSB atau mengantar
                  karung terpilah langsung ke Workshop Kasilib dengan tarif acuan resmi.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
                <Link
                  href="/masuk?tab=perumahan"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-3.5 cprep-btn-primary text-xs text-center sm:whitespace-nowrap"
                >
                  <Home className="w-4 h-4 shrink-0" />
                  <span>Masuk Portal Perumahan / BSU</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {Object.entries(HOUSING_MATERIAL_RATES).map(([key, info]) => (
                <div
                  key={key}
                  className="cprep-card p-5 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`px-2.5 py-0.5 font-ui font-semibold text-[11px] uppercase tracking-[0.04em] ${
                          info.faspolCompatible ? 'ds-status-ok' : 'ds-status-warn'
                        }`}
                      >
                        {info.faspolCompatible ? 'FASPOL' : 'Daur Ulang'}
                      </span>
                      <span className="font-mono text-lg font-bold text-[var(--accent-text)] tabular-nums">
                        {formatRupiah(info.ratePerKg)}/kg
                      </span>
                    </div>
                    <h3 className="font-display text-base sm:text-lg text-[var(--text-primary)] pt-1">
                      {info.label}
                    </h3>
                  </div>
                  <p className="text-xs text-[var(--text-muted)] pt-2.5 border-t border-[var(--border)]">
                    {info.faspolCompatible
                      ? 'Diproses di reaktor pirolisis BSB menjadi bahan bakar Petasol.'
                      : 'Disalurkan ke mitra industri daur ulang mekanik terpisah dari reaktor.'}
                  </p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-5 cprep-surface-strong">
                <p className="font-ui text-xs uppercase font-bold tracking-[0.04em] text-[var(--accent-text)] mb-1">
                  Langkah <span className="font-mono tabular-nums">01</span>
                </p>
                <h4 className="font-display text-base text-[var(--text-primary)] uppercase">
                  Pilah Kering per Fraksi
                </h4>
                <p className="text-xs text-[var(--text-muted)] mt-1.5 leading-relaxed">
                  Pisahkan PP/HDPE/PE dari PET dan PVC agar kadar air tetap di bawah 5%.
                </p>
              </div>
              <div className="p-5 cprep-surface-strong">
                <p className="font-ui text-xs uppercase font-bold tracking-[0.04em] text-[var(--accent-text)] mb-1">
                  Langkah <span className="font-mono tabular-nums">02</span>
                </p>
                <h4 className="font-display text-base text-[var(--text-primary)] uppercase">
                  Ajukan Jemput / Antar
                </h4>
                <p className="text-xs text-[var(--text-muted)] mt-1.5 leading-relaxed">
                  Tentukan titik posko BSU pada peta Banjarnegara dan jadwal armada BSB.
                </p>
              </div>
              <div className="p-5 cprep-surface-strong">
                <p className="font-ui text-xs uppercase font-bold tracking-[0.04em] text-[var(--accent-text)] mb-1">
                  Langkah <span className="font-mono tabular-nums">03</span>
                </p>
                <h4 className="font-display text-base text-[var(--text-primary)] uppercase">
                  Timbang Aktual &amp; Insentif
                </h4>
                <p className="text-xs text-[var(--text-muted)] mt-1.5 leading-relaxed">
                  Timbangan diverifikasi staf BSB dan insentif dikirim transparan ke unit.
                </p>
              </div>
            </div>
          </div>
        </section>

        <VisitBookingForm />
      </main>

      <footer className="bg-[var(--surface-inverted)] text-[var(--on-inverted)] border-t border-[var(--border)] py-12">
        <div className="mx-auto max-w-[1200px] px-4 sm:px-6 grid grid-cols-1 md:grid-cols-12 gap-8 text-xs sm:text-sm">
          <div className="md:col-span-5 space-y-2.5">
            <p className="font-display text-lg uppercase tracking-tight">
              Bank Sampah Banjarnegara (BSB)
            </p>
            <p className="flex items-start gap-2 leading-relaxed text-white/85">
              <MapPin className="w-4 h-4 shrink-0 mt-0.5 text-[#FBBF24]" />
              <span>
                Workshop FASPOL &amp; Produksi Petasol: Desa Kasilib, Kecamatan
                Wanadadi, Kabupaten Banjarnegara, Jawa Tengah 53461
              </span>
            </p>
            <p className="flex items-center gap-2 font-ui text-xs text-white/80">
              <Clock className="w-4 h-4 shrink-0 text-[#FBBF24]" />
              <span>Senin – Sabtu, 08.00 – 16.00 WIB</span>
            </p>
          </div>

          <div className="md:col-span-4 space-y-2.5">
            <p className="font-ui text-xs font-bold uppercase tracking-[0.06em] text-[#FBBF24]">
              Layanan &amp; Navigasi Publik
            </p>
            <div className="flex flex-col gap-2 font-ui text-xs sm:text-[13px]">
              <Link href="/edukasi" className="underline hover:text-[#FBBF24] transition-colors w-fit">
                Edukasi Pilah Plastik &amp; Game FASPOL
              </Link>
              <button
                type="button"
                onClick={() => scrollToSection('katalog')}
                className="underline hover:text-[#FBBF24] transition-colors cursor-pointer text-left w-fit"
              >
                Katalog Petasol, FASPOL &amp; LKPP
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('setoran')}
                className="underline hover:text-[#FBBF24] transition-colors cursor-pointer text-left w-fit"
              >
                Program Setoran Perumahan &amp; Tarif Plastik
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('booking')}
                className="underline hover:text-[#FBBF24] transition-colors cursor-pointer text-left w-fit"
              >
                Booking Kunjungan &amp; Cek Tiket
              </button>
            </div>
          </div>

          <div className="md:col-span-3 space-y-2.5">
            <p className="font-ui text-xs font-bold uppercase tracking-[0.06em] text-[#FBBF24]">
              Akses Portal Pengguna
            </p>
            <div className="flex flex-col gap-2 font-ui text-xs sm:text-[13px]">
              <Link href="/masuk?tab=buyer" className="underline hover:text-[#FBBF24] transition-colors w-fit">
                Portal Pembeli Petasol &amp; Produk →
              </Link>
              <Link href="/masuk?tab=perumahan" className="underline hover:text-[#FBBF24] transition-colors w-fit">
                Portal Pengelola Perumahan / BSU →
              </Link>
              <Link href="/masuk?tab=staff" className="underline hover:text-[#FBBF24] transition-colors w-fit">
                Dashboard Admin &amp; Sekretaris BSB →
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
