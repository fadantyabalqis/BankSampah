'use client';

import {
  ArrowDown,
  ArrowUp,
  Check,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
} from 'lucide-react';
import React, { useMemo, useRef, useState } from 'react';
import { BSB_MEDIA } from '../../data/bsbInitialData';
import type { HeroSlide } from '../../types/bsb';

interface HeroSlidesManagerProps {
  slides: HeroSlide[];
  onSaveSlides: (slides: HeroSlide[]) => Promise<HeroSlide[]>;
  onResetSlides: () => Promise<HeroSlide[]>;
  onPreviewHome?: () => void;
}

const PRESET_GALLERY: { label: string; url: string; defaultCaption: string }[] = [
  {
    label: 'Workshop FASPOL',
    url: BSB_MEDIA.heroWorkshop,
    defaultCaption: 'Riset BRIN & Baperlitbang Banjarnegara · Cetane Number 54',
  },
  {
    label: 'Reaktor Stainless',
    url: BSB_MEDIA.faspolReactor,
    defaultCaption: 'Konversi fraksi plastik PP, HDPE & PE menjadi energi alternatif',
  },
  {
    label: 'BBM Petasol',
    url: BSB_MEDIA.petasolFuel,
    defaultCaption: 'Disalurkan untuk traktor petani & perahu nelayan Banjarnegara',
  },
  {
    label: 'Pemilahan Warga',
    url: BSB_MEDIA.communitySorting,
    defaultCaption: 'Kolaborasi bank sampah perumahan & ekonomi sirkular daerah',
  },
  {
    label: 'Produk Turunan',
    url: BSB_MEDIA.derivativeCrafts,
    defaultCaption: 'Hasil olahan kreatif dan produk sirkular Bank Sampah Banjarnegara',
  },
];

async function compressImageFileToDataUrl(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Pilih berkas gambar (JPG, PNG, atau WebP).');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(new Error('Gagal membaca berkas gambar.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Format gambar tidak dapat dimuat.'));
    image.src = rawDataUrl;
  });

  const maxWidth = 1440;
  const maxHeight = 900;
  let { width, height } = img;

  if (width > maxWidth || height > maxHeight) {
    const ratio = Math.min(maxWidth / width, maxHeight / height);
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
  ctx.drawImage(img, 0, 0, width, height);
  return canvas.toDataURL('image/jpeg', 0.8);
}

export const HeroSlidesManager: React.FC<HeroSlidesManagerProps> = ({
  slides,
  onSaveSlides,
  onResetSlides,
  onPreviewHome,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [isActive, setIsActive] = useState(true);

  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [previewIdx, setPreviewIdx] = useState(0);
  const [previewImgError, setPreviewImgError] = useState<Record<string, boolean>>({});

  const activeSlides = useMemo(
    () => slides.filter((s) => s.isActive),
    [slides],
  );
  const previewSlides = activeSlides.length > 0 ? activeSlides : slides;
  const safePreviewIdx =
    previewSlides.length > 0 ? previewIdx % previewSlides.length : 0;
  const currentPreviewSlide = previewSlides[safePreviewIdx];

  const resetForm = () => {
    setEditingId(null);
    setTitle('');
    setCaption('');
    setImageUrl('');
    setIsActive(true);
    setError('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleEdit = (slide: HeroSlide) => {
    setEditingId(slide.id);
    setTitle(slide.title);
    setCaption(slide.caption);
    setImageUrl(slide.imageUrl);
    setIsActive(slide.isActive);
    setError('');
    setFeedback('');
  };

  const persistSlides = async (
    nextSlides: HeroSlide[],
    successMessage: string,
  ): Promise<boolean> => {
    setError('');
    setFeedback('');
    setSaving(true);
    try {
      await onSaveSlides(nextSlides);
      setFeedback(successMessage);
      return true;
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan daftar foto beranda.',
      );
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      const compressed = await compressImageFileToDataUrl(file);
      setImageUrl(compressed);
      if (!title.trim()) {
        const cleanName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ');
        setTitle(cleanName || 'Foto Kegiatan BSB Kasilib');
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal memproses file foto.',
      );
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');

    const cleanTitle = title.trim();
    const cleanUrl = imageUrl.trim();
    if (!cleanTitle) {
      setError('Judul foto beranda wajib diisi.');
      return;
    }
    if (!cleanUrl) {
      setError('Unggah foto dari perangkat, pilih galeri, atau isi tautan gambar terlebih dahulu.');
      return;
    }

    if (editingId) {
      const next = slides.map((s) =>
        s.id === editingId
          ? {
              ...s,
              title: cleanTitle,
              caption: caption.trim(),
              imageUrl: cleanUrl,
              isActive,
            }
          : s,
      );
      const ok = await persistSlides(
        next,
        `Foto "${cleanTitle}" berhasil diperbarui.`,
      );
      if (ok) resetForm();
    } else {
      const newSlide: HeroSlide = {
        id: `hero-${Date.now()}`,
        title: cleanTitle,
        caption: caption.trim(),
        imageUrl: cleanUrl,
        isActive,
        order: slides.length + 1,
      };
      const ok = await persistSlides(
        [...slides, newSlide],
        `Foto "${cleanTitle}" berhasil ditambahkan ke slider beranda.`,
      );
      if (ok) resetForm();
    }
  };

  const handleMove = async (index: number, delta: -1 | 1) => {
    const target = index + delta;
    if (target < 0 || target >= slides.length) return;
    const next = [...slides];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    await persistSlides(next, 'Urutan slide beranda diperbarui.');
  };

  const handleToggleActive = async (slide: HeroSlide) => {
    if (slide.isActive && activeSlides.length <= 1) {
      setError('Minimal harus ada 1 foto aktif agar latar beranda tetap tampil.');
      return;
    }
    const next = slides.map((s) =>
      s.id === slide.id ? { ...s, isActive: !s.isActive } : s,
    );
    await persistSlides(
      next,
      !slide.isActive
        ? `"${slide.title}" ditampilkan di slider beranda.`
        : `"${slide.title}" disembunyikan dari slider beranda.`,
    );
  };

  const handleDelete = async (slide: HeroSlide) => {
    if (slides.length <= 1) {
      setError(
        'Minimal sisakan 1 foto beranda, atau klik "Pulihkan Foto Default" untuk kembali ke awal.',
      );
      return;
    }
    if (slide.isActive && activeSlides.length <= 1) {
      setError(
        'Aktifkan minimal satu foto lain sebelum menghapus satu-satunya slide aktif.',
      );
      return;
    }
    const next = slides.filter((s) => s.id !== slide.id);
    if (editingId === slide.id) {
      resetForm();
    }
    await persistSlides(next, `Foto "${slide.title}" dihapus dari daftar.`);
  };

  const handleResetDefaults = async () => {
    setError('');
    setFeedback('');
    setSaving(true);
    try {
      await onResetSlides();
      resetForm();
      setPreviewIdx(0);
      setPreviewImgError({});
      setFeedback('Foto latar beranda berhasil dipulihkan ke pengaturan awal.');
    } catch {
      setError('Gagal memulihkan foto bawaan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Live Hero Slider Preview Banner */}
      <div className="cprep-card overflow-hidden">
        <div className="px-6 py-4 border-b border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base sm:text-lg font-bold uppercase text-[var(--text-primary)]">
              Pratinjau Langsung Latar Beranda ({activeSlides.length} Foto Aktif)
            </h2>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Foto bergeser otomatis sebagai latar belakang penuh di bagian atas beranda dengan teks dan fitur menimpa di atasnya.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onPreviewHome && (
              <button
                type="button"
                onClick={onPreviewHome}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 cprep-btn-secondary text-xs cursor-pointer whitespace-nowrap"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Lihat Beranda Publik</span>
              </button>
            )}
            <button
              type="button"
              disabled={saving}
              onClick={handleResetDefaults}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 cprep-btn-glass text-xs cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Pulihkan Foto Default</span>
            </button>
          </div>
        </div>

        <div className="relative h-56 sm:h-64 bg-[#0F241A] text-white overflow-hidden">
          {currentPreviewSlide &&
          !previewImgError[currentPreviewSlide.id] &&
          currentPreviewSlide.imageUrl ? (
            <img
              src={currentPreviewSlide.imageUrl}
              alt={currentPreviewSlide.title}
              referrerPolicy="no-referrer"
              onError={() =>
                setPreviewImgError((prev) => ({
                  ...prev,
                  [currentPreviewSlide.id]: true,
                }))
              }
              className="w-full h-full object-cover transition-opacity duration-500"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#0F241A] via-[#133828] to-[#1B5E3A]" />
          )}

          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-r from-[#0B1B13]/90 via-[#133828]/75 to-[#0F241A]/50"
          />

          <div className="absolute inset-0 p-5 sm:p-7 flex flex-col justify-between">
            <div className="max-w-xl">
              <span className="inline-block rounded bg-white/15 border border-white/25 px-2.5 py-1 font-ui text-[11px] font-semibold uppercase tracking-wider text-[#E3EFE8]">
                Slide <span className="font-mono tabular-nums">{safePreviewIdx + 1} / {previewSlides.length}</span> ·{' '}
                {currentPreviewSlide?.isActive ? 'Aktif' : 'Tersembunyi'}
              </span>
              <h3 className="font-display text-xl sm:text-2xl uppercase mt-2.5 leading-tight text-white">
                Sampah Plastik Jadi Bahan Bakar Petasol
              </h3>
              <p className="text-xs sm:text-sm text-[#E3EFE8] mt-1.5 line-clamp-2">
                {currentPreviewSlide?.title}
                {currentPreviewSlide?.caption
                  ? ` — ${currentPreviewSlide.caption}`
                  : ''}
              </p>
            </div>

            {previewSlides.length > 1 && (
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-1.5">
                  {previewSlides.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setPreviewIdx(idx)}
                      aria-label={`Pratinjau slide ${idx + 1}`}
                      className={`h-2 rounded-full transition-all cursor-pointer ${
                        idx === safePreviewIdx
                          ? 'w-6 bg-[#FBBF24]'
                          : 'w-2 bg-white/40 hover:bg-white/75'
                      }`}
                    />
                  ))}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewIdx(
                        (prev) =>
                          (prev - 1 + previewSlides.length) %
                          previewSlides.length,
                      )
                    }
                    aria-label="Pratinjau sebelumnya"
                    className="p-1.5 rounded-md bg-white/15 hover:bg-white/25 text-white border border-white/25 cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewIdx((prev) => (prev + 1) % previewSlides.length)
                    }
                    aria-label="Pratinjau berikutnya"
                    className="p-1.5 rounded-md bg-white/15 hover:bg-white/25 text-white border border-white/25 cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {feedback && (
        <div className="p-3.5 ds-status-ok text-xs font-medium flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}
      {error && (
        <div className="p-3.5 ds-status-err text-xs font-medium">{error}</div>
      )}

      {/* Split Workspace: Slide List + Add/Edit Form */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Slide List */}
        <div className="xl:col-span-7 cprep-card overflow-hidden">
          <div className="px-6 py-4 border-b border-[var(--border)] flex items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-bold uppercase text-[var(--text-primary)]">
                Daftar Foto Slider Beranda
              </h3>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Atur urutan tampil, sembunyikan sementara, atau ganti foto latar utama.
              </p>
            </div>
            <span className="font-mono text-xs font-bold text-[var(--text-primary)] tabular-nums shrink-0">
              {slides.length} Foto
            </span>
          </div>

          <div className="divide-y divide-[var(--border)]">
            {slides.map((slide, index) => (
              <div
                key={slide.id}
                className={`p-4 flex flex-col sm:flex-row sm:items-center gap-4 transition-colors ${
                  editingId === slide.id ? 'bg-[var(--surface-strong)]' : ''
                }`}
              >
                <div className="w-full sm:w-32 h-24 sm:h-20 rounded-md overflow-hidden border border-[var(--border)] bg-[var(--surface-strong)] shrink-0 relative">
                  {slide.imageUrl ? (
                    <img
                      src={slide.imageUrl}
                      alt={slide.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-[var(--text-muted)]">
                      <ImageIcon className="w-5 h-5" />
                    </div>
                  )}
                  <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-[#0F241A]/85 text-white font-mono text-[10px] font-bold tabular-nums">
                    #{index + 1}
                  </span>
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-display text-sm font-bold text-[var(--text-primary)] truncate">
                      {slide.title}
                    </p>
                    <span
                      className={`font-ui text-[11px] font-semibold ${
                        slide.isActive
                          ? 'text-[var(--ok-text)]'
                          : 'text-[var(--text-muted)]'
                      }`}
                    >
                      · {slide.isActive ? 'Tampil' : 'Disembunyikan'}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--text-secondary)] mt-1 line-clamp-2">
                    {slide.caption || 'Tanpa keterangan tambahan.'}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                  <button
                    type="button"
                    disabled={saving || index === 0}
                    onClick={() => handleMove(index, -1)}
                    aria-label={`Geser naik ${slide.title}`}
                    title="Geser lebih awal"
                    className="p-2 cprep-btn-glass cursor-pointer disabled:opacity-40"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={saving || index === slides.length - 1}
                    onClick={() => handleMove(index, 1)}
                    aria-label={`Geser turun ${slide.title}`}
                    title="Geser lebih akhir"
                    className="p-2 cprep-btn-glass cursor-pointer disabled:opacity-40"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleToggleActive(slide)}
                    aria-label={
                      slide.isActive
                        ? `Sembunyikan ${slide.title}`
                        : `Tampilkan ${slide.title}`
                    }
                    title={slide.isActive ? 'Sembunyikan' : 'Tampilkan'}
                    className="p-2 cprep-btn-glass cursor-pointer"
                  >
                    {slide.isActive ? (
                      <Eye className="w-3.5 h-3.5 text-[var(--ok-text)]" />
                    ) : (
                      <EyeOff className="w-3.5 h-3.5 text-[var(--text-muted)]" />
                    )}
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleEdit(slide)}
                    aria-label={`Ubah ${slide.title}`}
                    title="Ubah slide"
                    className="p-2 cprep-btn-glass cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleDelete(slide)}
                    aria-label={`Hapus ${slide.title}`}
                    title="Hapus slide"
                    className="p-2 raw-btn-destructive cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Add / Edit Slide Form */}
        <form
          onSubmit={handleSubmit}
          className="xl:col-span-5 cprep-card p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-base font-bold uppercase text-[var(--text-primary)]">
              {editingId ? 'Ubah Foto Slide Beranda' : 'Tambah Foto Beranda Baru'}
            </h3>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="raw-link text-xs cursor-pointer"
              >
                Batal Ubah
              </button>
            )}
          </div>

          <div>
            <label
              htmlFor="hero-slide-title"
              className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1"
            >
              Judul Foto *
            </label>
            <input
              id="hero-slide-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Contoh: Kegiatan Pirolisis BSB Kasilib"
              className="w-full ds-input px-3 py-2 text-sm"
              required
            />
          </div>

          <div>
            <label
              htmlFor="hero-slide-caption"
              className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1"
            >
              Keterangan Singkat (Opsional)
            </label>
            <textarea
              id="hero-slide-caption"
              rows={2}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="Deskripsi singkat yang tampil di sudut kartu info hero"
              className="w-full ds-input px-3 py-2 text-sm"
            />
          </div>

          {/* Upload or URL Image Source */}
          <div className="space-y-3 pt-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-display text-xs uppercase tracking-wider text-[var(--text-primary)]">
                Sumber Foto *
              </span>
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 cprep-btn-secondary text-xs cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>
                  {uploading ? 'Memproses Foto...' : 'Unggah dari Perangkat'}
                </span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </div>

            <div>
              <label
                htmlFor="hero-slide-url"
                className="block text-[11px] font-ui font-medium text-[var(--text-muted)] mb-1"
              >
                Atau tempel tautan gambar (URL / path lokal):
              </label>
              <input
                id="hero-slide-url"
                type="text"
                readOnly={imageUrl.startsWith('data:image/')}
                value={
                  imageUrl.startsWith('data:image/')
                    ? '[Foto berhasil diunggah dari perangkat]'
                    : imageUrl
                }
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="/images/hero_bsb_faspol_1797041401574.jpg atau https://..."
                className="w-full ds-input px-3 py-2 text-xs font-mono"
              />
              {imageUrl.startsWith('data:image/') && (
                <button
                  type="button"
                  onClick={() => setImageUrl('')}
                  className="mt-1 text-[11px] raw-link cursor-pointer"
                >
                  Hapus foto unggahan &amp; ganti sumber lain
                </button>
              )}
            </div>

            {/* Quick BSB Gallery Presets */}
            <div>
              <p className="text-[11px] font-ui font-medium text-[var(--text-muted)] mb-1.5">
                Atau pilih cepat dari dokumentasi BSB:
              </p>
              <div className="grid grid-cols-5 gap-1.5">
                {PRESET_GALLERY.map((preset) => {
                  const selected = imageUrl === preset.url;
                  return (
                    <button
                      key={preset.url}
                      type="button"
                      onClick={() => {
                        setImageUrl(preset.url);
                        if (!title.trim()) setTitle(preset.label);
                        if (!caption.trim()) setCaption(preset.defaultCaption);
                      }}
                      title={preset.label}
                      className={`group rounded overflow-hidden border transition-all cursor-pointer ${
                        selected
                          ? 'border-[var(--accent)] ring-2 ring-[var(--accent)]'
                          : 'border-[var(--border)] hover:border-[var(--accent)]'
                      }`}
                    >
                      <img
                        src={preset.url}
                        alt={preset.label}
                        className="w-full h-11 object-cover"
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Selected Image Preview */}
            {imageUrl && (
              <div className="rounded-md overflow-hidden border border-[var(--border)] h-36 bg-[#0F241A]">
                <img
                  src={imageUrl}
                  alt="Pratinjau foto pilihan"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            )}
          </div>

          <label className="flex items-center gap-2 text-xs text-[var(--text-primary)] font-medium cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
            />
            <span>Tampilkan foto ini pada slider beranda utama</span>
          </label>

          <button
            type="submit"
            disabled={saving || uploading}
            className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 cprep-btn-primary text-xs cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>
              {saving
                ? 'Menyimpan...'
                : editingId
                  ? 'Simpan Perubahan Foto'
                  : 'Tambahkan ke Slider Beranda'}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
};
