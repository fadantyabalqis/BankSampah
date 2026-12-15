'use client';

import {
  ArrowRight,
  CalendarCheck2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { INITIAL_HERO_SLIDES } from '../../data/bsbInitialData';
import { useRouter } from '../../lib/router';
import type { HeroSlide, SiteMetric } from '../../types/bsb';

interface HeroProfileProps {
  metrics: SiteMetric;
  slides?: HeroSlide[];
  onJumpToSection: (sectionId: string) => void;
}

export const HeroProfile: React.FC<HeroProfileProps> = ({
  metrics,
  slides,
  onJumpToSection,
}) => {
  const router = useRouter();

  const activeSlides =
    slides && slides.length > 0 ? slides : INITIAL_HERO_SLIDES;

  const [currentIndex, setCurrentIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const safeIndex =
    activeSlides.length > 0 ? currentIndex % activeSlides.length : 0;
  const activeSlide = activeSlides[safeIndex] ?? INITIAL_HERO_SLIDES[0];

  useEffect(() => {
    if (activeSlides.length <= 1 || isPaused) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % activeSlides.length);
    }, 5500);

    return () => window.clearInterval(timer);
  }, [activeSlides.length, isPaused]);

  const handlePrev = () => {
    if (activeSlides.length <= 1) return;
    setCurrentIndex(
      (prev) => (prev - 1 + activeSlides.length) % activeSlides.length,
    );
  };

  const handleNext = () => {
    if (activeSlides.length <= 1) return;
    setCurrentIndex((prev) => (prev + 1) % activeSlides.length);
  };

  return (
    <section
      id="beranda"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      onFocus={() => setIsPaused(true)}
      onBlur={() => setIsPaused(false)}
      className="relative overflow-hidden border-b border-[var(--border)] bg-[#0F241A] text-white"
    >
      {/* Full-bleed Sliding Background Photo Carousel */}
      <div className="absolute inset-0 overflow-hidden bg-[#0F241A]">
        {activeSlides.map((slide, idx) => {
          const hasFailed = Boolean(failedImages[slide.id]);
          const isActive = idx === safeIndex;
          const prevIdx =
            (safeIndex - 1 + activeSlides.length) % activeSlides.length;
          const positionClass = isActive
            ? 'translate-x-0 opacity-100 z-10'
            : idx === prevIdx
              ? '-translate-x-full opacity-0 z-0'
              : 'translate-x-full opacity-0 z-0';

          return (
            <div
              key={slide.id}
              aria-hidden={!isActive}
              className={`absolute inset-0 transition-all duration-700 ease-out ${positionClass}`}
            >
              {!hasFailed && slide.imageUrl ? (
                <img
                  src={slide.imageUrl}
                  alt={slide.title || 'Workshop Fast Pyrolysis BSB Kasilib'}
                  referrerPolicy="no-referrer"
                  onError={() =>
                    setFailedImages((prev) => ({ ...prev, [slide.id]: true }))
                  }
                  className="w-full h-full object-cover object-center"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#0F241A] via-[#133828] to-[#1B5E3A]" />
              )}
            </div>
          );
        })}

        {/* Measured Contrast Scrims over Photos */}
        <div
          aria-hidden="true"
          className="absolute inset-0 z-10 bg-gradient-to-r from-[#0B1B13]/92 via-[#133828]/80 to-[#0F241A]/55"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 z-10 bg-gradient-to-t from-[#0B1B13]/95 via-[#0B1B13]/25 to-[#0B1B13]/45"
        />
      </div>

      {/* Foreground Hero Content Overlaid on Sliding Photos */}
      <div className="relative z-20 mx-auto max-w-[1200px] px-4 sm:px-6 pt-12 pb-12 md:pt-16 md:pb-16 lg:pt-20 lg:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
          <div className="lg:col-span-8">
            <p className="inline-block rounded-md bg-[#0B1B13]/70 backdrop-blur-sm text-[#E3EFE8] border border-white/25 font-ui text-xs font-semibold uppercase tracking-[0.06em] px-3 py-1.5 mb-5">
              Desa Kasilib · Kec. Wanadadi · Kab. Banjarnegara
            </p>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-[54px] text-white leading-[1.03] uppercase text-balance mb-5">
              Sampah Plastik Jadi Bahan Bakar Petasol
            </h1>

            <p className="text-base sm:text-[17px] text-[#E3EFE8] leading-[1.65] max-w-2xl mb-8">
              Bank Sampah Banjarnegara (BSB) mengoperasikan reaktor{' '}
              <strong className="font-bold text-white">
                Fast Pyrolysis (FASPOL)
              </strong>{' '}
              yang mengubah fraksi plastik bernilai rendah menjadi bahan bakar
              setara solar{' '}
              <strong className="font-bold text-[#FBBF24] underline underline-offset-4 decoration-2 decoration-[#FBBF24]">
                Petasol (Cetane Number 54)
              </strong>{' '}
              hasil riset bersama BRIN dan Baperlitbang Kabupaten Banjarnegara.
            </p>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => router.push('/edukasi')}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-5 sm:px-6 py-3.5 rounded-md bg-[#1B5E3A] hover:bg-[#14472B] text-white border border-white/25 font-ui text-xs sm:text-sm font-semibold uppercase tracking-[0.06em] transition-colors text-center sm:whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Buka Game &amp; Edukasi FASPOL</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => onJumpToSection('booking')}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 sm:px-6 py-3.5 rounded-md bg-white/95 hover:bg-white text-[#0F241A] border border-white font-ui text-xs sm:text-sm font-semibold uppercase tracking-[0.06em] transition-colors text-center sm:whitespace-nowrap shrink-0 cursor-pointer"
              >
                <CalendarCheck2 className="w-4 h-4 text-[#1B5E3A] shrink-0" />
                <span>Ajukan Kunjungan ↗</span>
              </button>
            </div>
          </div>

          {/* Slide Caption & Carousel Controls overlaid at bottom-right of hero area */}
          <div className="lg:col-span-4 flex flex-col lg:items-end justify-end">
            <div className="w-full lg:max-w-[360px] rounded-lg bg-[#0B1B13]/80 backdrop-blur-md border border-white/20 p-4 space-y-3">
              <div className="min-h-[44px]">
                <p className="font-ui text-xs uppercase tracking-[0.05em] text-[#FBBF24] font-bold truncate">
                  {activeSlide.title}
                </p>
                {activeSlide.caption && (
                  <p className="text-xs text-[#C7D8CE] leading-snug mt-1 line-clamp-2">
                    {activeSlide.caption}
                  </p>
                )}
              </div>

              {activeSlides.length > 1 && (
                <div className="pt-2.5 border-t border-white/15 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {activeSlides.map((slide, idx) => (
                      <button
                        key={slide.id}
                        type="button"
                        onClick={() => setCurrentIndex(idx)}
                        aria-label={`Tampilkan foto slide ${idx + 1}: ${slide.title}`}
                        className={`h-2 rounded-full transition-all cursor-pointer ${
                          idx === safeIndex
                            ? 'w-6 bg-[#FBBF24]'
                            : 'w-2 bg-white/35 hover:bg-white/65'
                        }`}
                      />
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={handlePrev}
                      aria-label="Foto beranda sebelumnya"
                      className="p-1.5 rounded-md bg-white/10 hover:bg-white/20 text-white border border-white/20 transition-colors cursor-pointer"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={handleNext}
                      aria-label="Foto beranda berikutnya"
                      className="p-1.5 rounded-md bg-white/10 hover:bg-white/20 text-white border border-white/20 transition-colors cursor-pointer"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Full-width 3-column metrics strip overlaid at bottom */}
        <div className="mt-10 sm:mt-12 rounded-xl bg-[#0B1B13]/82 backdrop-blur-md border border-white/20 p-5 sm:p-6 grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div className="flex flex-col">
            <span className="font-display text-xs uppercase tracking-[0.08em] text-[#C7D8CE]">
              Total Plastik Terolah
            </span>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-mono text-3xl sm:text-4xl font-bold text-white tabular-nums">
                {metrics.plasticProcessedTons.toLocaleString('id-ID', {
                  minimumFractionDigits: 1,
                  maximumFractionDigits: 1,
                })}
              </span>
              <span className="font-mono text-sm uppercase font-bold text-[#6EE7B7]">
                Ton
              </span>
            </div>
            <span className="mt-1.5 text-xs text-[#C7D8CE]">
              Fraksi PP, HDPE, dan PE dari rumah tangga &amp; pertanian
            </span>
          </div>

          <div className="flex flex-col sm:border-l sm:border-white/15 sm:pl-6">
            <span className="font-display text-xs uppercase tracking-[0.08em] text-[#C7D8CE]">
              Produksi Petasol
            </span>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-mono text-3xl sm:text-4xl font-bold text-white tabular-nums">
                {metrics.petasolProducedLiters.toLocaleString('id-ID')}
              </span>
              <span className="font-mono text-sm uppercase font-bold text-[#FBBF24]">
                Liter
              </span>
            </div>
            <span className="mt-1.5 text-xs text-[#C7D8CE]">
              Disalurkan untuk traktor petani &amp; perahu nelayan
            </span>
          </div>

          <div className="flex flex-col sm:border-l sm:border-white/15 sm:pl-6">
            <span className="font-display text-xs uppercase tracking-[0.08em] text-[#C7D8CE]">
              Mitra Replikasi FASPOL
            </span>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="font-mono text-3xl sm:text-4xl font-bold text-white tabular-nums">
                {metrics.replicationPartnersCount}
              </span>
              <span className="font-mono text-sm uppercase font-bold text-[#6EE7B7]">
                Unit Mitra
              </span>
            </div>
            <span className="mt-1.5 text-xs text-[#C7D8CE]">
              TPS3R, BUMDes, Koperasi Nelayan &amp; Bank Sampah Induk
            </span>
          </div>
        </div>
      </div>
    </section>
  );
};
