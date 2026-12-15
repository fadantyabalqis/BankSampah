'use client';

import { CheckCircle2, Copy, Printer, Search } from 'lucide-react';
import React, { useState } from 'react';
import {
  lookupVisitTicket,
  submitVisitBooking,
  type PublicVisitLookupResult,
} from '../../lib/apiClient';
import {
  generateCode,
  getMinVisitDateISO,
  visitBookingSchema,
} from '../../lib/validators';
import type { VisitBooking } from '../../types/bsb';

interface VisitBookingFormProps {
  onBookingCreated?: (booking: VisitBooking) => void;
}

export const VisitBookingForm: React.FC<VisitBookingFormProps> = ({
  onBookingCreated,
}) => {
  const minDate = getMinVisitDateISO();

  const [picName, setPicName] = useState('');
  const [institutionName, setInstitutionName] = useState('');
  const [institutionEmail, setInstitutionEmail] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [visitDate, setVisitDate] = useState(minDate);
  const [participantCount, setParticipantCount] = useState('15');
  const [purpose, setPurpose] = useState('');

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState<VisitBooking | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  const [panelMode, setPanelMode] = useState<'form' | 'lookup'>('form');
  const [lookupCode, setLookupCode] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState('');
  const [lookupResult, setLookupResult] = useState<PublicVisitLookupResult | null>(
    null,
  );
  const [lookupSearched, setLookupSearched] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFieldErrors({});
    setSubmitError('');

    const parsed = visitBookingSchema.safeParse({
      picName,
      institutionName,
      institutionEmail,
      whatsapp,
      visitDate,
      participantCount,
      purpose,
    });

    if (!parsed.success) {
      const errs: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? 'form');
        if (!errs[key]) errs[key] = issue.message;
      }
      setFieldErrors(errs);
      return;
    }

    setIsSubmitting(true);
    try {
      const ticketCode = generateCode('BSB-VIS');
      const created = await submitVisitBooking({
        ticketCode,
        ...parsed.data,
      });
      setConfirmedBooking(created);
      onBookingCreated?.(created);
      setPicName('');
      setInstitutionName('');
      setInstitutionEmail('');
      setWhatsapp('');
      setVisitDate(minDate);
      setParticipantCount('15');
      setPurpose('');
    } catch {
      setSubmitError(
        'Pengajuan gagal dikirim ke server. Periksa koneksi internet Anda lalu coba kembali.',
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Clipboard fallback ignored cleanly
    }
  };

  const handleLookupSubmit = async (e: React.FormEvent, codeOverride?: string) => {
    e.preventDefault();
    const targetCode = (codeOverride ?? lookupCode).trim().toUpperCase();
    setLookupError('');
    setLookupSearched(false);
    if (!targetCode) {
      setLookupError('Masukkan kode tiket booking (contoh: BSB-VIS-8812SM).');
      return;
    }
    setLookupLoading(true);
    try {
      const found = await lookupVisitTicket(targetCode);
      setLookupResult(found);
      setLookupSearched(true);
      if (codeOverride) setLookupCode(targetCode);
    } catch {
      setLookupError('Gagal memeriksa status tiket kunjungan.');
    } finally {
      setLookupLoading(false);
    }
  };

  const VISIT_STATUS_INFO: Record<
    VisitBooking['status'],
    { label: string; cls: string; note: string }
  > = {
    menunggu: {
      label: 'Menunggu Persetujuan Sekretaris BSB',
      cls: 'ds-status-warn',
      note: 'Pengajuan Anda sudah tercatat dan sedang ditinjau jadwalnya oleh Sekretaris BSB.',
    },
    disetujui: {
      label: 'Disetujui · Jadwal Terkonfirmasi',
      cls: 'ds-status-ok',
      note: 'Kunjungan Anda disetujui. Harap datang sesuai tanggal terjadwal di Workshop BSB Kasilib.',
    },
    ditolak: {
      label: 'Jadwal Tidak Tersedia / Ditolak',
      cls: 'ds-status-err',
      note: 'Silakan ajukan ulang pada tanggal alternatif atau hubungi WhatsApp Sekretaris BSB.',
    },
    selesai: {
      label: 'Kunjungan Telah Terlaksana',
      cls: 'ds-status-info',
      note: 'Terima kasih telah berkunjung ke Workshop Bank Sampah Banjarnegara.',
    },
  };

  return (
    <section id="booking" className="py-16 bg-[var(--bg)]">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left info column */}
          <div className="lg:col-span-5">
            <p className="font-ui text-xs uppercase tracking-[0.08em] font-semibold text-[var(--accent-text)] mb-2">
              [ 04 ] Kunjungan Edukasi &amp; Studi Tiru (Tanpa Login)
            </p>
            <h2 className="font-display text-3xl sm:text-5xl text-[var(--text-primary)] leading-[1.05] uppercase text-balance">
              Ajukan Jadwal Kunjungan Kasilib
            </h2>
            <p className="text-sm sm:text-base text-[var(--text-muted)] mt-3 leading-relaxed">
              Sekolah, perguruan tinggi, dinas daerah, maupun kelompok masyarakat
              dapat mengajukan kunjungan studi lapangan tanpa membuat akun. Sistem
              menerapkan validasi anti-iseng untuk menjaga ketertiban jadwal
              operasional reaktor.
            </p>

            <div className="mt-6 p-6 cprep-card space-y-3 text-sm">
              <h3 className="font-display text-lg uppercase text-[var(--text-primary)]">
                Ketentuan Validasi Pengajuan
              </h3>
              <ul className="space-y-2 text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
                <li className="raw-list-item">
                  Tanggal kunjungan minimal{' '}
                  <strong className="text-[var(--text-primary)]">H-3</strong> ({minDate}{' '}
                  atau setelahnya), tidak menerima pengajuan mendadak.
                </li>
                <li className="raw-list-item">
                  Wajib menyertakan email instansi valid dan nomor WhatsApp aktif
                  minimal 10 digit untuk konfirmasi sekretaris BSB.
                </li>
                <li className="pt-2">
                  Setelah terkirim, simpan{' '}
                  <strong className="text-[var(--text-primary)]">Kode Tiket Booking</strong>{' '}
                  unik sebagai bukti pengajuan jadwal.
                </li>
              </ul>
            </div>
          </div>

          {/* Right form or ticket confirmation / status lookup */}
          <div className="lg:col-span-7 space-y-4">
            <div className="grid grid-cols-2 rounded-md overflow-hidden border border-[var(--border)] bg-[var(--surface)]">
              <button
                type="button"
                onClick={() => setPanelMode('form')}
                className={`py-3 px-2 sm:px-3 font-ui text-[11px] sm:text-xs uppercase tracking-[0.04em] sm:tracking-[0.06em] font-semibold transition-colors cursor-pointer text-center leading-tight border-r border-[var(--border)] ${
                  panelMode === 'form'
                    ? 'bg-[var(--accent)] text-[var(--on-accent)]'
                    : 'bg-[var(--surface)] text-[var(--text-primary)] hover:bg-[var(--surface-strong)]'
                }`}
              >
                Ajukan Jadwal Baru
              </button>
              <button
                type="button"
                onClick={() => {
                  setPanelMode('lookup');
                  if (confirmedBooking && !lookupCode) {
                    setLookupCode(confirmedBooking.ticketCode);
                  }
                }}
                className={`py-3 px-2 sm:px-3 font-ui text-[11px] sm:text-xs uppercase tracking-[0.04em] sm:tracking-[0.06em] font-semibold transition-colors cursor-pointer inline-flex items-center justify-center gap-1.5 text-center leading-tight ${
                  panelMode === 'lookup'
                    ? 'bg-[var(--accent)] text-[var(--on-accent)]'
                    : 'bg-[var(--surface)] text-[var(--text-primary)] hover:bg-[var(--surface-strong)]'
                }`}
              >
                <Search className="w-3.5 h-3.5 shrink-0" />
                <span>Cek Status Tiket</span>
              </button>
            </div>

            {panelMode === 'lookup' ? (
              <div className="cprep-card-elevated p-6 md:p-8 space-y-5">
                <div>
                  <h3 className="font-display text-xl sm:text-2xl uppercase text-[var(--text-primary)]">
                    Lacak Persetujuan Kunjungan
                  </h3>
                  <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1">
                    Masukkan Kode Tiket Booking (<span className="font-mono">BSB-VIS-...</span>)
                    untuk memeriksa status verifikasi dan catatan Sekretaris BSB tanpa perlu login.
                  </p>
                </div>

                <form
                  onSubmit={(e) => void handleLookupSubmit(e)}
                  noValidate
                  className="flex flex-col sm:flex-row gap-2.5"
                >
                  <input
                    type="text"
                    value={lookupCode}
                    onChange={(e) => setLookupCode(e.target.value)}
                    placeholder="Contoh: BSB-VIS-8812SM"
                    className="flex-1 ds-input px-3.5 py-2.5 text-sm font-mono uppercase"
                  />
                  <button
                    type="submit"
                    disabled={lookupLoading}
                    className="px-5 py-2.5 cprep-btn-primary text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Search className="w-3.5 h-3.5" />
                    <span>{lookupLoading ? 'Memeriksa...' : 'Cek Status Tiket'}</span>
                  </button>
                </form>

                <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                  <span>Contoh tiket terdaftar:</span>
                  <button
                    type="button"
                    onClick={(e) => void handleLookupSubmit(e, 'BSB-VIS-8812SM')}
                    className="font-mono text-[var(--link)] font-bold underline cursor-pointer"
                  >
                    BSB-VIS-8812SM
                  </button>
                </div>

                {lookupError && (
                  <div role="alert" className="p-3.5 ds-status-err text-xs">
                    {lookupError}
                  </div>
                )}

                {lookupSearched && !lookupResult && (
                  <div className="p-4 ds-status-warn text-xs leading-relaxed">
                    <span className="text-[var(--text-primary)]">
                      Kode tiket <strong className="font-mono">{lookupCode.trim().toUpperCase()}</strong>{' '}
                      tidak ditemukan di data pengajuan aktif. Pastikan penulisan huruf dan
                      tanda hubung sudah sesuai.
                    </span>
                  </div>
                )}

                {lookupResult && (
                  <div className="p-5 cprep-surface-strong space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-mono text-xs font-bold uppercase">
                          {lookupResult.ticketCode}
                        </p>
                        <h4 className="font-display text-lg text-[var(--text-primary)] mt-0.5">
                          {lookupResult.institutionName}
                        </h4>
                        <p className="text-xs text-[var(--text-muted)]">
                          Penanggung Jawab: {lookupResult.picName}
                        </p>
                      </div>
                      <span
                        className={`px-3 py-1 font-ui font-semibold text-[11px] uppercase tracking-wider ${VISIT_STATUS_INFO[lookupResult.status].cls}`}
                      >
                        {VISIT_STATUS_INFO[lookupResult.status].label}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-3 border-t border-[var(--border)]">
                      <div>
                        <span className="font-ui font-medium uppercase tracking-wide text-[var(--text-muted)] block">
                          Tanggal Kunjungan
                        </span>
                        <span className="font-mono font-bold tabular-nums text-[var(--text-primary)]">
                          {lookupResult.visitDate}
                        </span>
                      </div>
                      <div>
                        <span className="font-ui font-medium uppercase tracking-wide text-[var(--text-muted)] block">
                          Jumlah Peserta
                        </span>
                        <span className="font-mono font-bold tabular-nums text-[var(--text-primary)]">
                          {lookupResult.participantCount} orang
                        </span>
                      </div>
                    </div>

                    <p className="text-xs text-[var(--text-primary)] leading-relaxed rounded-md bg-[var(--surface)] border border-[var(--border)] p-3">
                      {lookupResult.adminNotes
                        ? `Catatan Sekretaris BSB: ${lookupResult.adminNotes}`
                        : VISIT_STATUS_INFO[lookupResult.status].note}
                    </p>
                  </div>
                )}
              </div>
            ) : confirmedBooking ? (
              <div className="cprep-card-elevated p-6 md:p-8">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="w-6 h-6 text-[var(--ok-text)] shrink-0 mt-0.5" />
                  <div>
                    <h3 className="font-display text-xl uppercase text-[var(--text-primary)]">
                      Pengajuan Kunjungan Tercatat
                    </h3>
                    <p className="text-xs sm:text-sm text-[var(--text-muted)] mt-1">
                      Tim Sekretaris Bank Sampah Banjarnegara akan meninjau jadwal
                      Anda dan menghubungi nomor WhatsApp tertera.
                    </p>
                  </div>
                </div>

                <div className="mt-6 p-5 rounded-lg bg-[var(--surface-inverted)] text-[var(--on-inverted)] border border-[var(--border)] flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <span className="block font-ui font-semibold text-xs uppercase tracking-wider text-[#FBBF24]">
                      Kode Tiket Booking Anda
                    </span>
                    <span className="font-mono text-2xl font-bold tracking-wide">
                      {confirmedBooking.ticketCode}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopyCode(confirmedBooking.ticketCode)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 cprep-btn-secondary text-xs cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>{copiedCode ? 'Tersalin' : 'Salin Kode'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-1.5 px-3 py-2 cprep-btn-secondary text-xs cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Cetak</span>
                    </button>
                  </div>
                </div>

                <dl className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm border-t border-[var(--border)] pt-5">
                  <div>
                    <dt className="font-ui font-medium text-xs uppercase tracking-wide text-[var(--text-muted)]">
                      Penanggung Jawab
                    </dt>
                    <dd className="font-bold text-[var(--text-primary)]">
                      {confirmedBooking.picName}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-ui font-medium text-xs uppercase tracking-wide text-[var(--text-muted)]">
                      Instansi / Lembaga
                    </dt>
                    <dd className="font-bold text-[var(--text-primary)]">
                      {confirmedBooking.institutionName}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-ui font-medium text-xs uppercase tracking-wide text-[var(--text-muted)]">
                      Tanggal &amp; Peserta
                    </dt>
                    <dd className="font-mono font-bold text-[var(--text-primary)] tabular-nums">
                      {confirmedBooking.visitDate} · {confirmedBooking.participantCount}{' '}
                      orang
                    </dd>
                  </div>
                  <div>
                    <dt className="font-ui font-medium text-xs uppercase tracking-wide text-[var(--text-muted)]">
                      Status Awal
                    </dt>
                    <dd className="font-ui text-xs font-semibold uppercase tracking-wide text-[var(--warn-text)]">
                      Menunggu Persetujuan Sekretaris
                    </dd>
                  </div>
                </dl>

                <button
                  type="button"
                  onClick={() => setConfirmedBooking(null)}
                  className="mt-6 px-5 py-3 cprep-btn-primary text-xs cursor-pointer"
                >
                  Ajukan Jadwal Kunjungan Lain
                </button>
              </div>
            ) : (
              <form
                onSubmit={handleSubmit}
                noValidate
                className="cprep-card-elevated p-6 md:p-8 space-y-5"
              >
                {submitError && (
                  <div
                    role="alert"
                    className="p-3.5 ds-status-err text-xs"
                  >
                    {submitError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="visit-pic"
                      className="block font-display text-xs uppercase text-[var(--text-primary)] mb-1"
                    >
                      Nama Penanggung Jawab *
                    </label>
                    <input
                      id="visit-pic"
                      type="text"
                      value={picName}
                      onChange={(e) => setPicName(e.target.value)}
                      placeholder="Contoh: Budi Santoso"
                      className="w-full px-3.5 py-2.5 text-sm ds-input"
                      required
                    />
                    {fieldErrors.picName && (
                      <p className="text-xs text-[var(--err-text)] mt-1">
                        {fieldErrors.picName}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="visit-inst"
                      className="block font-ui text-xs font-medium text-[var(--text-secondary)] mb-1.5"
                    >
                      Nama Instansi / Sekolah / Komunitas *
                    </label>
                    <input
                      id="visit-inst"
                      type="text"
                      value={institutionName}
                      onChange={(e) => setInstitutionName(e.target.value)}
                      placeholder="Contoh: SMKN 1 Wanadadi"
                      className="w-full px-3.5 py-2.5 text-sm ds-input"
                      required
                    />
                    {fieldErrors.institutionName && (
                      <p className="text-xs text-[var(--err-text)] mt-1">
                        {fieldErrors.institutionName}
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="visit-email"
                      className="block font-ui text-xs font-medium text-[var(--text-secondary)] mb-1.5"
                    >
                      Email Instansi *
                    </label>
                    <input
                      id="visit-email"
                      type="email"
                      value={institutionEmail}
                      onChange={(e) => setInstitutionEmail(e.target.value)}
                      placeholder="humas@instansi.go.id"
                      className="w-full px-3.5 py-2.5 text-sm ds-input"
                      required
                    />
                    {fieldErrors.institutionEmail && (
                      <p className="text-xs text-[var(--err-text)] mt-1">
                        {fieldErrors.institutionEmail}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="visit-wa"
                      className="block font-ui text-xs font-medium text-[var(--text-secondary)] mb-1.5"
                    >
                      Nomor Kontak / WhatsApp Aktif *
                    </label>
                    <input
                      id="visit-wa"
                      type="tel"
                      value={whatsapp}
                      onChange={(e) => setWhatsapp(e.target.value)}
                      placeholder="081234567890"
                      className="w-full px-3.5 py-2.5 text-sm font-mono ds-input"
                      required
                    />
                    {fieldErrors.whatsapp && (
                      <p className="text-xs text-[var(--err-text)] mt-1">
                        {fieldErrors.whatsapp}
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label
                      htmlFor="visit-date"
                      className="block font-ui text-xs font-medium text-[var(--text-secondary)] mb-1.5"
                    >
                      Tanggal Kunjungan (Minimal H-3) *
                    </label>
                    <input
                      id="visit-date"
                      type="date"
                      min={minDate}
                      value={visitDate}
                      onChange={(e) => setVisitDate(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm font-mono ds-input"
                      required
                    />
                    {fieldErrors.visitDate && (
                      <p className="text-xs text-[var(--err-text)] mt-1">
                        {fieldErrors.visitDate}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="visit-count"
                      className="block font-ui text-xs font-medium text-[var(--text-secondary)] mb-1.5"
                    >
                      Jumlah Peserta *
                    </label>
                    <input
                      id="visit-count"
                      type="number"
                      min={1}
                      max={300}
                      value={participantCount}
                      onChange={(e) => setParticipantCount(e.target.value)}
                      className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums ds-input"
                      required
                    />
                    {fieldErrors.participantCount && (
                      <p className="text-xs text-[var(--err-text)] mt-1">
                        {fieldErrors.participantCount}
                      </p>
                    )}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="visit-purpose"
                    className="block font-ui text-xs font-medium text-[var(--text-secondary)] mb-1.5"
                  >
                    Tujuan Kunjungan &amp; Topik yang Ingin Dipelajari *
                  </label>
                  <textarea
                    id="visit-purpose"
                    rows={3}
                    value={purpose}
                    onChange={(e) => setPurpose(e.target.value)}
                    placeholder="Contoh: Studi tiru operasional mesin FASPOL skala desa dan pemilahan plastik untuk persiapan TPS3R."
                    className="w-full px-3.5 py-2.5 text-sm ds-input"
                    required
                  />
                  {fieldErrors.purpose && (
                    <p className="text-xs text-[var(--err-text)] mt-1">
                      {fieldErrors.purpose}
                    </p>
                  )}
                </div>

                <div className="pt-2 flex flex-wrap items-center justify-between gap-4">
                  <p className="text-xs text-[var(--text-muted)]">
                    Seluruh data dikirim tervalidasi ke sistem jadwal BSB.
                  </p>
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="px-5 py-2.5 cprep-btn-primary text-[13px] cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {isSubmitting ? 'Mengirim Pengajuan...' : 'Kirim Pengajuan Kunjungan'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
