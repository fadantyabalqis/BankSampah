'use client';

import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LocateFixed,
  MapPin,
  RotateCcw,
  Save,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { BSB_COORDS } from '../../data/bsbInitialData';
import {
  clampToBanjarnegara,
  findNearestBanjarnegaraDistrict,
  isWithinBanjarnegara,
} from '../../lib/banjarnegaraGeoJson';
import type { UpdateProfilePayload } from '../../lib/localMockStore';
import { passwordChangeSchema, profileUpdateSchema } from '../../lib/validators';
import type { UserProfile, UserRole } from '../../types/bsb';

interface ProfileAccountPanelProps {
  profile: UserProfile;
  onUpdateProfile: (payload: UpdateProfilePayload) => Promise<UserProfile>;
  onChangePassword: (
    currentPassword: string,
    newPassword: string,
  ) => Promise<void>;
  onResetDemoData?: () => Promise<void> | void;
}

const ROLE_LABEL: Record<UserRole, string> = {
  admin: 'Admin Utama BSB',
  sekretaris: 'Sekretaris Operasional BSB',
  perumahan: 'Pengurus Unit Perumahan (BSU)',
  pembeli: 'Pembeli / Mitra BSB',
};

export const ProfileAccountPanel: React.FC<ProfileAccountPanelProps> = ({
  profile,
  onUpdateProfile,
  onChangePassword,
  onResetDemoData,
}) => {
  const [displayName, setDisplayName] = useState(profile.displayName || '');
  const [email, setEmail] = useState(profile.email || '');
  const [picName, setPicName] = useState(profile.picName || '');
  const [phone, setPhone] = useState(profile.phone || '');
  const [address, setAddress] = useState(profile.address || '');
  const [bankAccountInfo, setBankAccountInfo] = useState(
    profile.bankAccountInfo || '',
  );
  const [latStr, setLatStr] = useState(
    String(profile.coordinates?.lat ?? BSB_COORDS.lat),
  );
  const [lngStr, setLngStr] = useState(
    String(profile.coordinates?.lng ?? BSB_COORDS.lng),
  );

  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({});
  const [profileFeedback, setProfileFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);
  const [savingProfile, setSavingProfile] = useState(false);
  const [locatingProfile, setLocatingProfile] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [pwdErrors, setPwdErrors] = useState<Record<string, string>>({});
  const [pwdFeedback, setPwdFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
  } | null>(null);
  const [savingPwd, setSavingPwd] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [resettingDemo, setResettingDemo] = useState(false);
  const lastProfileSigRef = useRef('');

  useEffect(() => {
    const sig = JSON.stringify([
      profile.uid,
      profile.displayName || '',
      profile.email || '',
      profile.picName || '',
      profile.phone || '',
      profile.address || '',
      profile.bankAccountInfo || '',
      profile.coordinates?.lat ?? BSB_COORDS.lat,
      profile.coordinates?.lng ?? BSB_COORDS.lng,
    ]);
    if (lastProfileSigRef.current === sig) return;
    lastProfileSigRef.current = sig;
    setDisplayName(profile.displayName || '');
    setEmail(profile.email || '');
    setPicName(profile.picName || '');
    setPhone(profile.phone || '');
    setAddress(profile.address || '');
    setBankAccountInfo(profile.bankAccountInfo || '');
    setLatStr(String(profile.coordinates?.lat ?? BSB_COORDS.lat));
    setLngStr(String(profile.coordinates?.lng ?? BSB_COORDS.lng));
  }, [profile]);

  const activeCoords = clampToBanjarnegara(
    Number(latStr) || BSB_COORDS.lat,
    Number(lngStr) || BSB_COORDS.lng,
  );
  const activeDistrict = findNearestBanjarnegaraDistrict(
    activeCoords.lat,
    activeCoords.lng,
  );

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileErrors({});
    setProfileFeedback(null);

    const hasLat = latStr.trim().length > 0;
    const hasLng = lngStr.trim().length > 0;
    const parsedLat = hasLat ? Number(latStr) : undefined;
    const parsedLng = hasLng ? Number(lngStr) : undefined;

    const parsed = profileUpdateSchema.safeParse({
      displayName,
      email,
      picName: picName || undefined,
      phone,
      address: address || undefined,
      bankAccountInfo: bankAccountInfo || undefined,
      lat: parsedLat,
      lng: parsedLng,
    });

    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const k = String(issue.path[0] ?? 'form');
        if (!errs[k]) errs[k] = issue.message;
      }
      setProfileErrors(errs);
      return;
    }

    setSavingProfile(true);
    try {
      const coords =
        parsed.data.lat !== undefined && parsed.data.lng !== undefined
          ? clampToBanjarnegara(parsed.data.lat, parsed.data.lng)
          : undefined;
      await onUpdateProfile({
        displayName: parsed.data.displayName,
        email: parsed.data.email,
        picName: parsed.data.picName,
        phone: parsed.data.phone || undefined,
        address: parsed.data.address || undefined,
        bankAccountInfo: parsed.data.bankAccountInfo || undefined,
        coordinates: coords,
      });
      setProfileFeedback({
        type: 'ok',
        text: 'Profil akun berhasil diperbarui dan tersimpan di database server.',
      });
    } catch (err) {
      setProfileFeedback({
        type: 'err',
        text:
          err instanceof Error
            ? err.message
            : 'Gagal menyimpan perubahan profil.',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdErrors({});
    setPwdFeedback(null);

    const parsed = passwordChangeSchema.safeParse({
      currentPassword,
      newPassword,
      confirmPassword,
    });

    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const k = String(issue.path[0] ?? 'form');
        if (!errs[k]) errs[k] = issue.message;
      }
      setPwdErrors(errs);
      return;
    }

    setSavingPwd(true);
    try {
      await onChangePassword(parsed.data.currentPassword, parsed.data.newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPwdFeedback({
        type: 'ok',
        text: 'Password akun berhasil diperbarui. Gunakan password baru pada login berikutnya.',
      });
    } catch (err) {
      setPwdFeedback({
        type: 'err',
        text:
          err instanceof Error
            ? err.message
            : 'Gagal memperbarui password akun.',
      });
    } finally {
      setSavingPwd(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Profile Summary Card */}
      <div className="cprep-card p-6 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-4 min-w-0">
          <div className="w-12 h-12 border-[3px] border-[var(--border)] bg-[var(--surface-inverted)] text-[var(--on-inverted)] flex items-center justify-center shrink-0">
            <UserCheck className="w-6 h-6" />
          </div>
          <div className="space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-display text-xl sm:text-2xl uppercase text-[var(--text-primary)] truncate">
                {profile.displayName}
              </h2>
              <span className="font-ui text-xs uppercase font-semibold tracking-wide text-[var(--text-muted)]">
                · {ROLE_LABEL[profile.role]}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[var(--text-muted)]">
              Email: <strong className="text-[var(--text-primary)]">{profile.email}</strong>
              {profile.picName ? (
                <>
                  {' '}
                  · PIC / Pengelola:{' '}
                  <strong className="text-[var(--text-primary)]">{profile.picName}</strong>
                </>
              ) : null}
              {profile.phone ? (
                <>
                  {' '}
                  · Kontak:{' '}
                  <span className="font-ui tabular-nums text-[var(--text-primary)]">{profile.phone}</span>
                </>
              ) : null}
            </p>
            <p className="text-xs sm:text-sm text-[var(--text-muted)]">
              {profile.address || 'Alamat belum dilengkapi'}{' '}
              {profile.coordinates ? (
                <span className="font-ui text-xs text-[var(--text-primary)] font-semibold">
                  · Kec. {activeDistrict}, Banjarnegara (
                  <span className="font-mono tabular-nums">
                    {profile.coordinates.lat.toFixed(4)}, {profile.coordinates.lng.toFixed(4)}
                  </span>
                  )
                </span>
              ) : null}
            </p>
          </div>
        </div>

        {onResetDemoData && (
          <div className="shrink-0">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs cprep-btn-glass cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset Data Uji Coba</span>
              </button>
            ) : (
              <div className="flex items-center gap-2 p-2.5 ds-status-warn">
                <span className="text-xs font-bold uppercase">Pulihkan data awal?</span>
                <button
                  type="button"
                  disabled={resettingDemo}
                  onClick={async () => {
                    setResettingDemo(true);
                    try {
                      await onResetDemoData();
                      setConfirmReset(false);
                      setProfileFeedback({
                        type: 'ok',
                        text: 'Seluruh data uji coba di server telah dipulihkan ke kondisi awal.',
                      });
                    } catch (err) {
                      setConfirmReset(false);
                      setProfileFeedback({
                        type: 'err',
                        text:
                          err instanceof Error
                            ? err.message
                            : 'Gagal memulihkan data uji coba.',
                      });
                    } finally {
                      setResettingDemo(false);
                    }
                  }}
                  className="px-2.5 py-1 cprep-btn-primary text-xs cursor-pointer whitespace-nowrap disabled:opacity-60"
                >
                  {resettingDemo ? 'Memulihkan...' : 'Ya, Reset'}
                </button>
                <button
                  type="button"
                  disabled={resettingDemo}
                  onClick={() => setConfirmReset(false)}
                  className="px-2.5 py-1 text-xs raw-btn-ghost cursor-pointer"
                >
                  Batal
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* 2-Column Forms: Edit Profil & Ubah Password */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSaveProfile}
          noValidate
          className="lg:col-span-7 cprep-card p-6 space-y-4"
        >
          <div className="pb-3 border-b-[3px] border-[var(--border)]">
            <h3 className="font-display text-lg sm:text-xl uppercase text-[var(--text-primary)]">
              Edit Profil &amp; Identitas Akun
            </h3>
            <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-0.5">
              Perubahan langsung memperbarui identitas pada form checkout, setoran
              perumahan, atau catatan staf.
            </p>
          </div>

          {profileFeedback && (
            <div
              role={profileFeedback.type === 'err' ? 'alert' : 'status'}
              className={`p-3 text-xs sm:text-sm font-semibold flex items-center gap-2 ${
                profileFeedback.type === 'err' ? 'ds-status-err' : 'ds-status-ok'
              }`}
            >
              {profileFeedback.type === 'err' ? (
                <AlertCircle className="w-4 h-4 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              )}
              <span>{profileFeedback.text}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="prof-name"
                className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1"
              >
                {profile.role === 'perumahan'
                  ? 'Nama Unit Perumahan / BSU *'
                  : 'Nama Lengkap / Kelompok *'}
              </label>
              <input
                id="prof-name"
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3.5 py-2 text-sm ds-input"
                required
              />
              {profileErrors.displayName && (
                <p className="text-xs text-[var(--err-text)] mt-1">
                  {profileErrors.displayName}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="prof-email"
                className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1"
              >
                Email Akun *
              </label>
              <input
                id="prof-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2 text-sm ds-input"
                required
              />
              {profileErrors.email && (
                <p className="text-xs text-[var(--err-text)] mt-1">
                  {profileErrors.email}
                </p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="prof-pic"
                className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1"
              >
                Nama Penanggung Jawab / PIC
              </label>
              <input
                id="prof-pic"
                type="text"
                value={picName}
                onChange={(e) => setPicName(e.target.value)}
                placeholder="Contoh: Ibu Ratna Dewi"
                className="w-full px-3.5 py-2 text-sm ds-input"
              />
              {profileErrors.picName && (
                <p className="text-xs text-[var(--err-text)] mt-1">
                  {profileErrors.picName}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="prof-phone"
                className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1"
              >
                Nomor Kontak / WhatsApp
              </label>
              <input
                id="prof-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="081234567890"
                className="w-full px-3.5 py-2 text-sm tabular-nums ds-input"
              />
              {profileErrors.phone && (
                <p className="text-xs text-[var(--err-text)] mt-1">
                  {profileErrors.phone}
                </p>
              )}
            </div>
          </div>

          <div>
            <label
              htmlFor="prof-address"
              className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1"
            >
              Alamat Wilayah Kab. Banjarnegara
            </label>
            <textarea
              id="prof-address"
              rows={2}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Desa/Kelurahan, Kecamatan, Kabupaten Banjarnegara"
              className="w-full px-3.5 py-2 text-sm ds-input"
            />
            {profileErrors.address && (
              <p className="text-xs text-[var(--err-text)] mt-1">
                {profileErrors.address}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="prof-bank"
              className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1"
            >
              Rekening Bank / E-Wallet Penerima Pembayaran (Opsional)
            </label>
            <input
              id="prof-bank"
              type="text"
              value={bankAccountInfo}
              onChange={(e) => setBankAccountInfo(e.target.value)}
              placeholder="Contoh: Bank Jateng · 3-014-55210-8 a.n. BSU Griya Asri"
              className="w-full px-3.5 py-2 text-sm ds-input"
            />
            {profileErrors.bankAccountInfo && (
              <p className="text-xs text-[var(--err-text)] mt-1">
                {profileErrors.bankAccountInfo}
              </p>
            )}
          </div>

          <div className="space-y-2 pt-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-display text-xs uppercase tracking-wider text-[var(--text-primary)]">
                Titik Koordinat Lokasi (Kab. Banjarnegara)
              </span>
              <button
                type="button"
                disabled={locatingProfile}
                onClick={() => {
                  if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
                    setProfileFeedback({
                      type: 'err',
                      text: 'Browser Anda tidak mendukung deteksi lokasi GPS.',
                    });
                    return;
                  }
                  if (typeof window !== 'undefined' && !window.isSecureContext) {
                    setProfileFeedback({
                      type: 'err',
                      text: 'Deteksi lokasi memerlukan koneksi HTTPS yang aman.',
                    });
                    return;
                  }
                  setLocatingProfile(true);
                  navigator.geolocation.getCurrentPosition(
                    (pos) => {
                      const rawLat = Math.round(pos.coords.latitude * 10000) / 10000;
                      const rawLng = Math.round(pos.coords.longitude * 10000) / 10000;
                      const inside = isWithinBanjarnegara(rawLat, rawLng);
                      const target = inside
                        ? { lat: rawLat, lng: rawLng }
                        : clampToBanjarnegara(rawLat, rawLng);
                      setLatStr(String(target.lat));
                      setLngStr(String(target.lng));
                      setProfileFeedback({
                        type: 'ok',
                        text: inside
                          ? `Lokasi Anda terdeteksi di Kec. ${findNearestBanjarnegaraDistrict(target.lat, target.lng)} (${target.lat}, ${target.lng}).`
                          : `GPS terdeteksi di (${rawLat}, ${rawLng}) di luar Kab. Banjarnegara; koordinat disesuaikan ke batas Kec. ${findNearestBanjarnegaraDistrict(target.lat, target.lng)}.`,
                      });
                      setLocatingProfile(false);
                    },
                    (err) => {
                      const inIframe =
                        typeof window !== 'undefined' && window.self !== window.top;
                      setProfileFeedback({
                        type: 'err',
                        text:
                          err.code === err.PERMISSION_DENIED
                            ? inIframe
                              ? 'Izin lokasi ditolak atau diblokir oleh frame preview. Muat ulang halaman atau buka URL aplikasi di tab browser baru agar izin lokasi dapat diaktifkan.'
                              : 'Izin akses lokasi ditolak oleh browser. Aktifkan izin lokasi di pengaturan situs browser lalu coba lagi.'
                            : 'Gagal mendeteksi lokasi GPS perangkat saat ini.',
                      });
                      setLocatingProfile(false);
                    },
                    { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
                  );
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs cprep-btn-glass cursor-pointer disabled:opacity-60"
              >
                {locatingProfile ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <LocateFixed className="w-3.5 h-3.5" />
                )}
                {locatingProfile ? 'Mendeteksi...' : 'Deteksi Lokasi Saya'}
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="prof-lat" className="sr-only">
                  Latitude Banjarnegara
                </label>
                <div className="relative">
                  <MapPin className="w-3.5 h-3.5 text-[var(--text-primary)] absolute left-3 top-2.5" />
                  <input
                    id="prof-lat"
                    type="text"
                    value={latStr}
                    onChange={(e) => setLatStr(e.target.value)}
                    className="w-full pl-8 pr-3 py-2 text-xs font-mono tabular-nums ds-input"
                  />
                </div>
                {profileErrors.lat && (
                  <p className="text-xs text-[var(--err-text)] mt-1">
                    {profileErrors.lat}
                  </p>
                )}
              </div>
              <div>
                <label htmlFor="prof-lng" className="sr-only">
                  Longitude Banjarnegara
                </label>
                <input
                  id="prof-lng"
                  type="text"
                  value={lngStr}
                  onChange={(e) => setLngStr(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono tabular-nums ds-input"
                />
                {profileErrors.lng && (
                  <p className="text-xs text-[var(--err-text)] mt-1">
                    {profileErrors.lng}
                  </p>
                )}
              </div>
            </div>
            <p className="text-xs text-[var(--text-muted)]">
              Terpetakan di wilayah{' '}
              <strong className="text-[var(--accent-text)]">Kec. {activeDistrict}</strong>,
              Kab. Banjarnegara.
            </p>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 cprep-btn-primary text-xs sm:text-sm cursor-pointer whitespace-nowrap"
            >
              <Save className="w-4 h-4" />
              <span>{savingProfile ? 'Menyimpan...' : 'Simpan Perubahan Profil'}</span>
            </button>
          </div>
        </form>

        <form
          onSubmit={handleSavePassword}
          noValidate
          className="lg:col-span-5 cprep-card p-6 space-y-4"
        >
          <div className="pb-3 border-b-[3px] border-[var(--border)] flex items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-lg sm:text-xl uppercase text-[var(--text-primary)] flex items-center gap-2">
                <KeyRound className="w-4 h-4 shrink-0" />
                <span>Ubah Password Akun</span>
              </h3>
              <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-0.5">
                Minimal 6 karakter dan harus berbeda dari password lama.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowPasswords((prev) => !prev)}
              className="p-2 cprep-btn-glass cursor-pointer shrink-0"
              aria-label={showPasswords ? 'Sembunyikan password' : 'Lihat password'}
            >
              {showPasswords ? (
                <EyeOff className="w-4 h-4" />
              ) : (
                <Eye className="w-4 h-4" />
              )}
            </button>
          </div>

          {pwdFeedback && (
            <div
              role={pwdFeedback.type === 'err' ? 'alert' : 'status'}
              className={`p-3 text-xs sm:text-sm font-semibold flex items-center gap-2 ${
                pwdFeedback.type === 'err' ? 'ds-status-err' : 'ds-status-ok'
              }`}
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>{pwdFeedback.text}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="pwd-current"
              className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1"
            >
              Password Saat Ini *
            </label>
            <input
              id="pwd-current"
              type={showPasswords ? 'text' : 'password'}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full px-3.5 py-2 text-sm ds-input"
              required
            />
            {pwdErrors.currentPassword && (
              <p className="text-xs text-[var(--err-text)] mt-1">
                {pwdErrors.currentPassword}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="pwd-new"
              className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1"
            >
              Password Baru (Min. 6 Karakter) *
            </label>
            <input
              id="pwd-new"
              type={showPasswords ? 'text' : 'password'}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full px-3.5 py-2 text-sm ds-input"
              required
            />
            {pwdErrors.newPassword && (
              <p className="text-xs text-[var(--err-text)] mt-1">
                {pwdErrors.newPassword}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="pwd-confirm"
              className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1"
            >
              Konfirmasi Password Baru *
            </label>
            <input
              id="pwd-confirm"
              type={showPasswords ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full px-3.5 py-2 text-sm ds-input"
              required
            />
            {pwdErrors.confirmPassword && (
              <p className="text-xs text-[var(--err-text)] mt-1">
                {pwdErrors.confirmPassword}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={savingPwd}
            className="w-full py-2.5 cprep-btn-secondary text-xs sm:text-sm cursor-pointer whitespace-nowrap"
          >
            {savingPwd ? 'Memperbarui Password...' : 'Perbarui Password'}
          </button>
        </form>
      </div>
    </div>
  );
};
