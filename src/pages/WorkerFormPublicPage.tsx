'use client';

import {
  AlertCircle,
  ArrowLeft,
  BadgeCheck,
  Briefcase,
  Camera,
  CheckCircle2,
  MapPin,
  Phone,
  ShieldAlert,
  Trash2,
  User,
  UserCheck,
  Users,
} from 'lucide-react';
import React, { useEffect, useState } from 'react';
import { ThemeToggle } from '../components/shared/ThemeToggle';
import { useBsbPlatform } from '../context/BsbPlatformContext';
import { useRouter } from '../lib/router';
import {
  BSB_WORKER_POSITIONS,
  bsbWorkerSchema,
  compressProfilePhotoToDataUrl,
} from '../lib/validators';
import type { BsbWorker } from '../types/bsb';

export default function WorkerFormPublicPage() {
  const router = useRouter();
  const { userProfile, submitPublicWorker } = useBsbPlatform();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [positionSelect, setPositionSelect] = useState<string>(
    BSB_WORKER_POSITIONS[0],
  );
  const [customPosition, setCustomPosition] = useState('');
  const [emergencyContactName, setEmergencyContactName] = useState('');
  const [emergencyContactPhone, setEmergencyContactPhone] = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [notes, setNotes] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submittedWorker, setSubmittedWorker] = useState<BsbWorker | null>(
    null,
  );
  const [redirectSeconds, setRedirectSeconds] = useState<number>(3);

  const isStaffUser =
    userProfile?.role === 'admin' || userProfile?.role === 'sekretaris';

  const backDestination =
    userProfile?.role === 'admin' || userProfile?.role === 'sekretaris'
      ? {
          path: '/admin?tab=workers',
          desktopLabel:
            userProfile.role === 'sekretaris'
              ? 'Kembali ke Halaman Sekretaris'
              : 'Kembali ke Halaman Admin',
          mobileLabel: 'Kembali',
        }
      : userProfile?.role === 'perumahan'
        ? {
            path: '/perumahan',
            desktopLabel: 'Kembali ke Portal Perumahan',
            mobileLabel: 'Portal',
          }
        : userProfile?.role === 'pembeli'
          ? {
              path: '/pembeli',
              desktopLabel: 'Kembali ke Portal Pembeli',
              mobileLabel: 'Portal',
            }
          : {
              path: '/',
              desktopLabel: 'Beranda BSB',
              mobileLabel: 'Beranda',
            };

  useEffect(() => {
    if (!submittedWorker) return;
    setRedirectSeconds(3);
    const interval = window.setInterval(() => {
      setRedirectSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [submittedWorker]);

  useEffect(() => {
    if (submittedWorker && redirectSeconds === 0) {
      router.push('/');
    }
  }, [submittedWorker, redirectSeconds, router]);

  const resolvedPosition =
    positionSelect === 'Staf Umum / Lainnya' && customPosition.trim().length > 0
      ? customPosition.trim()
      : positionSelect;

  const handleUploadPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    setUploadingPhoto(true);
    try {
      const compressed = await compressProfilePhotoToDataUrl(file);
      setPhotoUrl(compressed);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Gagal mengunggah foto profil pekerja.',
      );
    } finally {
      setUploadingPhoto(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setFieldErrors({});

    const parsed = bsbWorkerSchema.safeParse({
      fullName,
      phone,
      address,
      position: resolvedPosition,
      emergencyContactName,
      emergencyContactPhone,
      photoUrl: photoUrl || undefined,
      notes: notes || undefined,
    });

    if (!parsed.success) {
      const nextErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!nextErrors[key]) {
          nextErrors[key] = issue.message;
        }
      }
      setFieldErrors(nextErrors);
      setErrorMsg(
        parsed.error.issues[0]?.message ??
          'Periksa kembali kolom wajib pada formulir data diri pekerja.',
      );
      return;
    }

    setSubmitting(true);
    try {
      const created = await submitPublicWorker({
        fullName: parsed.data.fullName,
        phone: parsed.data.phone,
        address: parsed.data.address,
        position: parsed.data.position,
        emergencyContactName: parsed.data.emergencyContactName,
        emergencyContactPhone: parsed.data.emergencyContactPhone,
        photoUrl: parsed.data.photoUrl,
        notes: parsed.data.notes,
      });
      setSubmittedWorker(created);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Gagal mengirim data pekerja. Silakan coba kembali.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[100dvh] bg-[var(--bg)] text-[var(--text-primary)] flex flex-col">
      {/* Header: Role-aware exit button (Admin/Sekretaris returns to user dashboard, guest goes to Beranda) */}
      <header className="sticky top-0 z-30 bg-[var(--surface)] border-b border-[var(--border)]">
        <div className="mx-auto max-w-[960px] px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-4">
          <button
            type="button"
            onClick={() => router.push(backDestination.path)}
            className="nav-box-item cursor-pointer px-2.5 sm:px-3"
          >
            <ArrowLeft className="w-3.5 h-3.5 mr-1.5" />
            <span className="hidden sm:inline">
              {backDestination.desktopLabel}
            </span>
            <span className="sm:hidden">{backDestination.mobileLabel}</span>
          </button>

          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <span className="font-display font-bold uppercase text-xs sm:text-sm text-[var(--text-primary)] tracking-tight truncate">
              Pendataan Diri Pekerja BSB
            </span>
            <ThemeToggle compact />
          </div>
        </div>
      </header>

      <main className="flex-1 py-4 sm:py-8 px-3 sm:px-6">
        <div className="mx-auto max-w-2xl space-y-4">
          {submittedWorker ? (
            <div className="cprep-card-elevated p-5 sm:p-8 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start gap-4">
                {submittedWorker.photoUrl ? (
                  <img
                    src={submittedWorker.photoUrl}
                    alt={submittedWorker.fullName}
                    className="w-16 h-16 rounded-full object-cover border-[2px] border-[var(--accent)] shrink-0"
                  />
                ) : (
                  <div className="w-14 h-14 rounded-full bg-[var(--ok-bg)] text-[var(--ok-text)] border border-[var(--ok-border)] flex items-center justify-center shrink-0">
                    <CheckCircle2 className="w-7 h-7" />
                  </div>
                )}

                <div className="min-w-0">
                  <span className="inline-block px-2.5 py-0.5 text-[11px] font-ui font-semibold uppercase tracking-wide ds-status-ok">
                    Data Diri Terkirim
                  </span>
                  <h1 className="font-display text-xl sm:text-2xl font-bold text-[var(--text-primary)] mt-2">
                    Terima kasih sudah mengirim data diri Anda!
                  </h1>
                  <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1 leading-relaxed">
                    Data atas nama{' '}
                    <strong className="text-[var(--text-primary)]">
                      {submittedWorker.fullName}
                    </strong>{' '}
                    berhasil dicatat ke sistem BSB Kasilib dan menunggu verifikasi
                    Sekretaris/Admin.
                  </p>
                </div>
              </div>

              <div className="p-4 cprep-surface-strong space-y-2.5 text-xs sm:text-sm">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[var(--border)]">
                  <span className="text-[var(--text-muted)]">
                    Kode Pekerja Anda
                  </span>
                  <span className="font-mono text-base font-bold text-[var(--accent-text)]">
                    {submittedWorker.workerCode}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <span className="text-[var(--text-muted)] block text-xs">
                      Posisi / Bagian
                    </span>
                    <span className="font-semibold text-[var(--text-primary)]">
                      {submittedWorker.position}
                    </span>
                  </div>
                  <div>
                    <span className="text-[var(--text-muted)] block text-xs">
                      WhatsApp / HP
                    </span>
                    <span className="font-mono font-semibold text-[var(--text-primary)]">
                      {submittedWorker.phone}
                    </span>
                  </div>
                </div>
              </div>

              <div className="p-3.5 ds-status-info text-xs sm:text-sm flex items-center justify-between gap-2">
                <span>
                  Otomatis masuk ke <strong>Beranda BSB</strong> dalam{' '}
                  <strong className="font-mono tabular-nums">
                    {redirectSeconds}
                  </strong>{' '}
                  detik...
                </span>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => router.push('/')}
                  className="flex-1 py-3 px-4 cprep-btn-primary text-xs font-bold cursor-pointer inline-flex items-center justify-center gap-2"
                >
                  <span>Masuk ke Beranda BSB Sekarang</span>
                </button>
                {isStaffUser && (
                  <button
                    type="button"
                    onClick={() => router.push('/admin?tab=workers')}
                    className="py-3 px-4 cprep-btn-secondary text-xs font-semibold cursor-pointer"
                  >
                    Kembali ke Data Pekerja
                  </button>
                )}
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              noValidate
              className="cprep-card-elevated p-5 sm:p-7 space-y-5"
            >
              {/* Direct Form Header */}
              <div className="flex items-start gap-3 pb-4 border-b border-[var(--border)]">
                <div className="w-10 h-10 rounded-md bg-[var(--accent)] text-[var(--on-accent)] flex items-center justify-center shrink-0">
                  <Users className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <p className="font-ui text-[11px] font-semibold uppercase tracking-wider text-[var(--accent-text)]">
                    Bank Sampah Banjarnegara · BSB Kasilib
                  </p>
                  <h1 className="font-display text-lg sm:text-2xl font-bold uppercase text-[var(--text-primary)] mt-0.5">
                    Form Pengisian Data Diri Pekerja BSB
                  </h1>
                  <p className="text-xs text-[var(--text-muted)] mt-1 leading-relaxed">
                    Silakan langsung lengkapi data diri dan foto profil Anda di bawah ini tanpa perlu login.
                  </p>
                </div>
              </div>

              {errorMsg && (
                <div
                  role="alert"
                  className="p-3.5 ds-status-err text-xs sm:text-sm flex items-start gap-2.5"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Foto Profil Pekerja */}
              <div className="p-4 cprep-surface-strong flex flex-col sm:flex-row items-center gap-4">
                <div className="w-20 h-20 rounded-full border-[2px] border-[var(--border)] bg-[var(--surface)] overflow-hidden flex items-center justify-center shrink-0">
                  {photoUrl ? (
                    <img
                      src={photoUrl}
                      alt="Pratinjau foto profil pekerja"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <User className="w-8 h-8 text-[var(--text-muted)]" />
                  )}
                </div>

                <div className="flex-1 text-center sm:text-left space-y-2 min-w-0">
                  <div>
                    <p className="font-display text-xs uppercase tracking-wider text-[var(--text-primary)] font-bold">
                      Foto Profil Pekerja (Opsional)
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Unggah foto wajah terbaru dari galeri atau kamera HP agar mudah dikenali tim BSB.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 cprep-btn-secondary text-xs font-semibold cursor-pointer">
                      <Camera className="w-3.5 h-3.5" />
                      <span>
                        {uploadingPhoto
                          ? 'Memproses foto...'
                          : photoUrl
                            ? 'Ganti Foto Profil'
                            : 'Unggah Foto Profil'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        disabled={uploadingPhoto}
                        onChange={handleUploadPhoto}
                        className="sr-only"
                      />
                    </label>

                    {photoUrl && (
                      <button
                        type="button"
                        onClick={() => setPhotoUrl('')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs raw-btn-destructive cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Biodata Utama */}
              <div className="space-y-4">
                <h2 className="font-display text-sm uppercase tracking-wider text-[var(--accent-text)] flex items-center gap-2 border-b border-[var(--border)] pb-2">
                  <UserCheck className="w-4 h-4" />
                  <span>1. Identitas Pekerja</span>
                </h2>

                <div>
                  <label
                    htmlFor="wrk-fullname"
                    className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1"
                  >
                    Nama Lengkap *
                  </label>
                  <input
                    id="wrk-fullname"
                    type="text"
                    autoFocus
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Contoh: Budi Santoso"
                    className="ds-input w-full px-3.5 py-2.5 text-sm"
                    required
                  />
                  {fieldErrors.fullName && (
                    <p className="text-xs text-[var(--err-text)] mt-1">
                      {fieldErrors.fullName}
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="wrk-phone"
                      className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1"
                    >
                      Nomor WhatsApp / HP Aktif *
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-3 pointer-events-none" />
                      <input
                        id="wrk-phone"
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="081234567890"
                        className="ds-input w-full pl-9 pr-3.5 py-2.5 text-sm font-mono tabular-nums"
                        required
                      />
                    </div>
                    {fieldErrors.phone && (
                      <p className="text-xs text-[var(--err-text)] mt-1">
                        {fieldErrors.phone}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="wrk-position"
                      className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1"
                    >
                      Posisi / Bagian Kerja di BSB *
                    </label>
                    <div className="relative">
                      <Briefcase className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-3 pointer-events-none" />
                      <select
                        id="wrk-position"
                        value={positionSelect}
                        onChange={(e) => setPositionSelect(e.target.value)}
                        className="ds-input w-full pl-9 pr-3.5 py-2.5 text-sm"
                      >
                        {BSB_WORKER_POSITIONS.map((pos) => (
                          <option key={pos} value={pos}>
                            {pos}
                          </option>
                        ))}
                      </select>
                    </div>
                    {fieldErrors.position && (
                      <p className="text-xs text-[var(--err-text)] mt-1">
                        {fieldErrors.position}
                      </p>
                    )}
                  </div>
                </div>

                {positionSelect === 'Staf Umum / Lainnya' && (
                  <div>
                    <label
                      htmlFor="wrk-custom-pos"
                      className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1"
                    >
                      Sebutkan Bagian Kerja Spesifik (Opsional)
                    </label>
                    <input
                      id="wrk-custom-pos"
                      type="text"
                      value={customPosition}
                      onChange={(e) => setCustomPosition(e.target.value)}
                      placeholder="Contoh: Penjaga Malam / Kebersihan Area Workshop"
                      className="ds-input w-full px-3.5 py-2.5 text-sm"
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="wrk-address"
                    className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1"
                  >
                    Alamat Lengkap / Kecamatan *
                  </label>
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-3 pointer-events-none" />
                    <input
                      id="wrk-address"
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Contoh: Desa Kasilib RT 02/01, Kec. Wanadadi, Banjarnegara"
                      className="ds-input w-full pl-9 pr-3.5 py-2.5 text-sm"
                      required
                    />
                  </div>
                  {fieldErrors.address && (
                    <p className="text-xs text-[var(--err-text)] mt-1">
                      {fieldErrors.address}
                    </p>
                  )}
                </div>
              </div>

              {/* Kontak Darurat */}
              <div className="space-y-4 pt-1">
                <h2 className="font-display text-sm uppercase tracking-wider text-[var(--warn-text)] flex items-center gap-2 border-b border-[var(--border)] pb-2">
                  <ShieldAlert className="w-4 h-4" />
                  <span>2. Kontak Darurat Keluarga / Kerabat</span>
                </h2>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="wrk-emg-name"
                      className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1"
                    >
                      Nama Kontak Darurat *
                    </label>
                    <input
                      id="wrk-emg-name"
                      type="text"
                      value={emergencyContactName}
                      onChange={(e) => setEmergencyContactName(e.target.value)}
                      placeholder="Contoh: Ibu Siti (Istri/Orang Tua)"
                      className="ds-input w-full px-3.5 py-2.5 text-sm"
                      required
                    />
                    {fieldErrors.emergencyContactName && (
                      <p className="text-xs text-[var(--err-text)] mt-1">
                        {fieldErrors.emergencyContactName}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="wrk-emg-phone"
                      className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1"
                    >
                      No. Telepon / WA Darurat *
                    </label>
                    <input
                      id="wrk-emg-phone"
                      type="tel"
                      value={emergencyContactPhone}
                      onChange={(e) => setEmergencyContactPhone(e.target.value)}
                      placeholder="0813xxxxxxxx"
                      className="ds-input w-full px-3.5 py-2.5 text-sm font-mono tabular-nums"
                      required
                    />
                    {fieldErrors.emergencyContactPhone && (
                      <p className="text-xs text-[var(--err-text)] mt-1">
                        {fieldErrors.emergencyContactPhone}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Catatan Tambahan */}
              <div>
                <label
                  htmlFor="wrk-notes"
                  className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1"
                >
                  Catatan Tambahan (Opsional)
                </label>
                <textarea
                  id="wrk-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Contoh: Pengalaman kerja, jam shift yang tersedia, atau keterangan SIM..."
                  className="ds-input w-full px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="p-3.5 cprep-surface-strong text-xs text-[var(--text-muted)] flex items-start gap-2">
                <BadgeCheck className="w-4 h-4 text-[var(--accent-text)] shrink-0 mt-0.5" />
                <span>
                  Setelah mengirim data diri, Anda akan menerima konfirmasi dan
                  langsung diarahkan ke <strong>Beranda BSB</strong>.
                </span>
              </div>

              <button
                type="submit"
                disabled={submitting || uploadingPhoto}
                className="w-full py-3.5 px-4 cprep-btn-primary text-xs sm:text-sm font-bold cursor-pointer"
              >
                {submitting ? 'Mengirim Data Diri...' : 'Kirim Data Diri Pekerja'}
              </button>
            </form>
          )}
        </div>
      </main>
    </div>
  );
}
