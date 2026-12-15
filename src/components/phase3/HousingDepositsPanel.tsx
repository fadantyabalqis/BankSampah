'use client';

import {
  CheckCircle2,
  Home,
  Scale,
  Search,
  Truck,
  Wallet,
  X,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { BSB_COORDS, HOUSING_MATERIAL_RATES } from '../../data/bsbInitialData';
import type { VerifyHousingDepositInput } from '../../lib/apiClient';
import {
  formatRupiah,
  haversineDistanceKm,
  housingVerificationSchema,
} from '../../lib/validators';
import type {
  HousingDeposit,
  HousingDepositStatus,
  IncentivePaymentStatus,
  PaymentMethod,
  UserProfile,
} from '../../types/bsb';
import {
  DeliveryMapView,
  type MapDestinationPin,
} from '../phase2/DeliveryMapView';

interface HousingDepositsPanelProps {
  deposits: HousingDeposit[];
  portalUsers?: UserProfile[];
  onVerifyDeposit: (
    deposit: HousingDeposit,
    input: VerifyHousingDepositInput,
  ) => Promise<{ alreadyVerified?: boolean }>;
  onUpdatePaymentStatus: (
    depositId: string,
    paymentStatus: IncentivePaymentStatus,
  ) => Promise<void>;
  onPayIncentive?: (
    depositId: string,
    payload: {
      method: PaymentMethod;
      accountInfo?: string;
      referenceNumber?: string;
      notes?: string;
    },
  ) => Promise<void>;
}

const STATUS_LABEL: Record<HousingDepositStatus, string> = {
  diajukan: 'Diajukan',
  dijemput_diterima: 'Dijemput / Diterima',
  tertimbang_tercatat: 'Tertimbang & Tercatat',
};

const FILTER_OPTIONS: { value: 'all' | HousingDepositStatus; label: string }[] = [
  { value: 'all', label: 'Semua' },
  { value: 'diajukan', label: 'Diajukan' },
  { value: 'dijemput_diterima', label: 'Dijemput / Diterima' },
  { value: 'tertimbang_tercatat', label: 'Tertimbang & Tercatat' },
];

export const HousingDepositsPanel: React.FC<HousingDepositsPanelProps> = ({
  deposits,
  portalUsers = [],
  onVerifyDeposit,
  onUpdatePaymentStatus,
  onPayIncentive,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | HousingDepositStatus>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState('');

  // Inline pickup note modal / state
  const [pickupTarget, setPickupTarget] = useState<HousingDeposit | null>(null);
  const [pickupNote, setPickupNote] = useState('');

  // Verification modal state (for Tertimbang & Tercatat)
  const [verifyTarget, setVerifyTarget] = useState<HousingDeposit | null>(null);
  const [verifiedWeightStr, setVerifiedWeightStr] = useState('');
  const [actualUnitPriceStr, setActualUnitPriceStr] = useState('');
  const [actualValueStr, setActualValueStr] = useState('');
  const [paymentStatus, setPaymentStatus] =
    useState<IncentivePaymentStatus>('menunggu_pembayaran');
  const [adminVerifyNote, setAdminVerifyNote] = useState('');
  const [modalError, setModalError] = useState('');

  // Pay incentive modal state
  const [payTarget, setPayTarget] = useState<HousingDeposit | null>(null);
  const [payMethod, setPayMethod] = useState<PaymentMethod>('transfer_bank');
  const [payAccount, setPayAccount] = useState('');
  const [payRef, setPayRef] = useState('');
  const [payNote, setPayNote] = useState('');

  const filteredDeposits = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return deposits.filter((d) => {
      if (statusFilter !== 'all' && d.status !== statusFilter) return false;
      if (!q) return true;
      return (
        d.depositCode.toLowerCase().includes(q) ||
        d.housingName.toLowerCase().includes(q) ||
        d.picName.toLowerCase().includes(q)
      );
    });
  }, [deposits, statusFilter, searchTerm]);

  const counts = useMemo(() => {
    return {
      all: deposits.length,
      diajukan: deposits.filter((d) => d.status === 'diajukan').length,
      dijemput_diterima: deposits.filter((d) => d.status === 'dijemput_diterima').length,
      tertimbang_tercatat: deposits.filter((d) => d.status === 'tertimbang_tercatat')
        .length,
    };
  }, [deposits]);

  const housingMapPins: MapDestinationPin[] = useMemo(
    () =>
      filteredDeposits
        .filter((d) => Boolean(d.coordinates))
        .map((d) => ({
          id: d.id,
          label: `${d.depositCode} (${STATUS_LABEL[d.status]})`,
          sublabel: `${d.housingName} — ${d.estimatedWeightKg} kg ${d.materialType}`,
          lat: d.coordinates!.lat,
          lng: d.coordinates!.lng,
          pinColor:
            d.status === 'tertimbang_tercatat'
              ? '#1B5E3A'
              : d.status === 'dijemput_diterima'
                ? '#133828'
                : '#D97706',
        })),
    [filteredDeposits],
  );

  const openVerifyModal = (dep: HousingDeposit) => {
    const rate =
      dep.estimatedUnitPriceRp ??
      HOUSING_MATERIAL_RATES[dep.materialType]?.ratePerKg ??
      2800;
    const estWeight = dep.estimatedWeightKg;
    setVerifyTarget(dep);
    setVerifiedWeightStr(String(estWeight));
    setActualUnitPriceStr(String(rate));
    setActualValueStr(String(Math.round(estWeight * rate)));
    setPaymentStatus('menunggu_pembayaran');
    setAdminVerifyNote(
      dep.adminNotes ||
        `Timbangan aktual diterima di Workshop BSB Kasilib (${dep.materialType}).`,
    );
    setModalError('');
  };

  const handleWeightOrRateChange = (nextWeight: string, nextRate: string) => {
    setVerifiedWeightStr(nextWeight);
    setActualUnitPriceStr(nextRate);
    const w = Number(nextWeight);
    const r = Number(nextRate);
    if (Number.isFinite(w) && w > 0 && Number.isFinite(r) && r >= 0) {
      setActualValueStr(String(Math.round(w * r)));
    }
  };

  const handleMarkReceived = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pickupTarget) return;
    setFeedback('');
    setSavingId(pickupTarget.id);
    try {
      const note =
        pickupNote.trim() ||
        'Sudah dijemput armada BSB / diterima di Workshop Kasilib, menunggu timbang akhir.';
      await onVerifyDeposit(pickupTarget, {
        nextStatus: 'dijemput_diterima',
        adminNotes: note,
      });
      setFeedback(
        `Status ${pickupTarget.depositCode} diperbarui ke Dijemput / Diterima.`,
      );
      setPickupTarget(null);
      setPickupNote('');
    } catch {
      setFeedback('Gagal memperbarui status penjemputan/penerimaan.');
    } finally {
      setSavingId(null);
    }
  };

  const handleSubmitVerification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!verifyTarget) return;
    setModalError('');
    setFeedback('');

    const parsed = housingVerificationSchema.safeParse({
      verifiedWeightKg: verifiedWeightStr,
      actualUnitPriceRp: actualUnitPriceStr,
      actualValueRp: actualValueStr,
      incentivePaymentStatus: paymentStatus,
      adminNotes: adminVerifyNote,
    });

    if (!parsed.success) {
      setModalError(
        parsed.error.issues[0]?.message ?? 'Periksa kembali data timbangan aktual.',
      );
      return;
    }

    setSavingId(verifyTarget.id);
    try {
      const res = await onVerifyDeposit(verifyTarget, {
        nextStatus: 'tertimbang_tercatat',
        verifiedWeightKg: parsed.data.verifiedWeightKg,
        actualUnitPriceRp: parsed.data.actualUnitPriceRp,
        actualValueRp: parsed.data.actualValueRp,
        incentivePaymentStatus: parsed.data.incentivePaymentStatus,
        adminNotes: parsed.data.adminNotes,
      });

      if (res.alreadyVerified) {
        setFeedback(
          `Setoran ${verifyTarget.depositCode} sudah terverifikasi sebelumnya sehingga tidak diduplikasi.`,
        );
      } else {
        const stockText = verifyTarget.isFaspol
          ? 'Stok bahan baku FASPOL'
          : 'Aliran pemilahan Non-FASPOL (tidak masuk reaktor FASPOL)';
        const cashText =
          parsed.data.actualValueRp > 0
            ? 'dan catatan pembelian buku kas otomatis ditambahkan.'
            : 'tanpa pencatatan kas (nominal Rp 0).';
        setFeedback(
          `Verifikasi ${verifyTarget.depositCode} selesai (${parsed.data.verifiedWeightKg} kg · ${formatRupiah(parsed.data.actualValueRp)}). ${stockText} ${cashText}`,
        );
      }
      setVerifyTarget(null);
    } catch {
      setModalError(
        'Gagal menyimpan verifikasi timbangan. Periksa hak akses staf atau koneksi internet Anda.',
      );
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Filter Bar */}
      <div className="cprep-card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <Home className="w-5 h-5 text-[var(--accent-text)] shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display text-xl font-bold uppercase text-[var(--text-primary)]">
                Setoran Unit Perumahan Tersinkronisasi
              </h2>
              <p className="text-sm text-[var(--text-muted)] mt-1">
                Verifikasi ke <strong className="text-[var(--text-primary)]">Tertimbang &amp; Tercatat</strong> mewajibkan
                input timbangan aktual dan otomatis menambah stok bahan baku serta
                catatan pembelian di buku kas &amp; statistika.
              </p>
            </div>
          </div>
          <span className="font-mono text-xs text-[var(--text-primary)] font-bold tabular-nums">
            {filteredDeposits.length} dari {deposits.length} pengajuan
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t-[3px] border-[var(--border)]">
          <div className="flex flex-wrap items-center border-[3px] border-[var(--border)] bg-[var(--bg)] divide-x-[2px] divide-[var(--border)]">
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setStatusFilter(opt.value)}
                className={`px-3 py-1.5 font-ui text-xs font-semibold uppercase tracking-wide tabular-nums transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  statusFilter === opt.value
                    ? 'bg-[var(--surface-inverted)] text-[var(--on-inverted)]'
                    : 'text-[var(--text-primary)] hover:bg-[var(--surface-inverted)] hover:text-[var(--on-inverted)]'
                }`}
              >
                {opt.label} ({counts[opt.value]})
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3.5 top-3" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Cari kode (BSB-PRH) / nama unit..."
              className="ds-input w-full pl-9 pr-3 py-2 text-xs"
            />
          </div>
        </div>
      </div>

      {/* Map of Housing Pickup / Deposit Points in Banjarnegara */}
      <div className="cprep-card p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-lg font-bold text-[var(--text-primary)]">
              Peta Titik Jemput &amp; Setoran Perumahan (Kab. Banjarnegara)
            </h3>
            <p className="text-xs text-[var(--text-muted)] mt-0.5">
              Pantau sebaran lokasi posko perumahan relatif terhadap Workshop BSB Kasilib.
            </p>
          </div>
          <span className="font-mono text-xs font-semibold text-[var(--accent-text)] tabular-nums">
            {housingMapPins.length} titik posko perumahan
          </span>
        </div>
        <DeliveryMapView
          mode="dispatch"
          pins={housingMapPins}
          heightClass="h-[260px]"
        />
      </div>

      {feedback && (
        <div className="p-3.5 ds-status-info text-sm flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-[var(--ok-text)]" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Deposits List */}
      <div className="space-y-4">
        {filteredDeposits.map((dep) => {
          const isFinal = dep.status === 'tertimbang_tercatat';
          const rate =
            dep.isActualWeight && dep.actualUnitPriceRp !== undefined
              ? dep.actualUnitPriceRp
              : dep.estimatedUnitPriceRp ??
                HOUSING_MATERIAL_RATES[dep.materialType]?.ratePerKg ??
                2800;
          const displayWeight =
            dep.isActualWeight && dep.verifiedWeightKg
              ? dep.verifiedWeightKg
              : dep.estimatedWeightKg;
          const displayVal =
            dep.isActualWeight && dep.actualValueRp !== undefined
              ? dep.actualValueRp
              : dep.estimatedValueRp;

          return (
            <div key={dep.id} className="cprep-card p-6 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-mono font-bold text-[var(--accent-text)]">
                      {dep.depositCode}
                    </span>
                    <span className="text-[var(--border)]">·</span>
                    <span className="font-mono text-[var(--text-muted)] tabular-nums">
                      {dep.plannedDate}
                    </span>
                    <span className="text-[var(--border)]">·</span>
                    <span
                      className={`font-semibold ${
                        dep.isFaspol ? 'text-[var(--accent-text)]' : 'text-[var(--ok-text)]'
                      }`}
                    >
                      {dep.isFaspol ? 'Fraksi FASPOL' : 'Non-FASPOL'}
                    </span>
                  </div>
                  <h3 className="font-display text-lg font-bold text-[var(--text-primary)] mt-1">
                    {dep.housingName}
                  </h3>
                  <p className="text-sm text-[var(--text-muted)] mt-0.5">
                    PIC: {dep.picName} · WA:{' '}
                    <span className="font-mono text-[var(--text-primary)]">{dep.phone}</span> ·{' '}
                    {dep.pickupMethod === 'jemput_bsb'
                      ? 'Jemput Armada BSB'
                      : 'Antar ke Workshop Kasilib'}
                  </p>
                  <p className="text-xs text-[var(--text-muted)] mt-0.5">
                    {dep.address}
                    {dep.coordinates && (
                      <span className="font-mono text-[var(--accent-text)] font-medium">
                        {' '}
                        ·{' '}
                        {haversineDistanceKm(
                          BSB_COORDS.lat,
                          BSB_COORDS.lng,
                          dep.coordinates.lat,
                          dep.coordinates.lng,
                        )}{' '}
                        km dari BSB
                      </span>
                    )}
                  </p>
                </div>

                <div className="text-right space-y-0.5">
                  <p className="text-xs text-[var(--text-muted)] font-medium">
                    {HOUSING_MATERIAL_RATES[dep.materialType]?.label ??
                      dep.materialType}
                  </p>
                  <p className="font-mono text-base font-bold text-[var(--text-primary)] tabular-nums">
                    {displayWeight} kg{' '}
                    <span className="text-xs font-normal text-[var(--text-muted)]">
                      ({dep.isActualWeight ? 'Aktual' : 'Estimasi'})
                    </span>
                  </p>
                  <p className="font-mono text-sm font-bold text-[var(--accent-text)] tabular-nums">
                    {formatRupiah(displayVal)}{' '}
                    <span className="text-[11px] font-normal text-[var(--text-muted)]">
                      ({formatRupiah(rate)}/kg)
                    </span>
                  </p>
                  <p
                    className={`text-xs font-semibold ${
                      isFinal
                        ? 'text-[var(--ok-text)]'
                        : dep.status === 'dijemput_diterima'
                          ? 'text-[var(--accent-text)]'
                          : 'text-[var(--warn-text)]'
                    }`}
                  >
                    Status: {STATUS_LABEL[dep.status]}
                  </p>
                </div>
              </div>

              {(dep.notes || dep.adminNotes) && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {dep.notes && (
                    <div className="p-3.5 bg-[var(--bg)] border-[3px] border-[var(--border)] text-[var(--text-secondary)]">
                      <span className="font-display text-xs uppercase text-[var(--text-primary)] block mb-0.5">
                        Catatan Pengurus Perumahan:
                      </span>
                      {dep.notes}
                    </div>
                  )}
                  {dep.adminNotes && (
                    <div className="p-3.5 cprep-surface-strong text-[var(--text-primary)]">
                      <span className="font-display text-xs uppercase text-[var(--text-primary)] block mb-0.5">
                        Verifikasi Petugas BSB:
                      </span>
                      {dep.adminNotes}
                    </div>
                  )}
                </div>
              )}

              {/* Actions */}
              <div className="pt-3 border-t-[3px] border-[var(--border)] flex flex-wrap items-center justify-between gap-3">
                {isFinal ? (
                  <>
                    <div className="flex items-center gap-2 text-xs">
                      <Wallet className="w-4 h-4 text-[var(--accent-text)]" />
                      <span className="text-[var(--text-muted)]">Status Insentif Unit:</span>
                      <span
                        className={`font-semibold ${
                          dep.incentivePaymentStatus === 'terbayar'
                            ? 'text-[var(--ok-text)]'
                            : 'text-[var(--warn-text)]'
                        }`}
                      >
                        {dep.incentivePaymentStatus === 'terbayar'
                          ? 'Terbayar'
                          : 'Menunggu Pembayaran'}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {onPayIncentive && dep.incentivePaymentStatus !== 'terbayar' && (
                        <button
                          type="button"
                          onClick={() => {
                            const unitUser = portalUsers.find(
                              (u) => u.uid === dep.housingUnitId,
                            );
                            setPayTarget(dep);
                            setPayMethod(dep.incentivePaymentMethod ?? 'transfer_bank');
                            setPayAccount(
                              dep.incentivePaymentAccount ||
                                unitUser?.bankAccountInfo ||
                                `${dep.housingName} (${dep.picName})`,
                            );
                            setPayRef(dep.incentivePaymentRef || '');
                            setPayNote(`Pembayaran insentif setoran ${dep.depositCode}`);
                          }}
                          className="px-3.5 py-2 text-xs font-bold cprep-btn-secondary cursor-pointer whitespace-nowrap shrink-0"
                        >
                          Bayar Insentif
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={savingId === dep.id}
                        onClick={async () => {
                          setSavingId(dep.id);
                          setFeedback('');
                          try {
                            const nextState =
                              dep.incentivePaymentStatus === 'terbayar'
                                ? 'menunggu_pembayaran'
                                : 'terbayar';
                            await onUpdatePaymentStatus(dep.id, nextState);
                            setFeedback(
                              `Status insentif ${dep.depositCode} diperbarui menjadi ${
                                nextState === 'terbayar' ? 'Terbayar' : 'Menunggu Pembayaran'
                              }.`,
                            );
                          } catch (err) {
                            setFeedback(
                              err instanceof Error
                                ? err.message
                                : 'Gagal memperbarui status pembayaran insentif.',
                            );
                          } finally {
                            setSavingId(null);
                          }
                        }}
                        className="px-3.5 py-2 text-xs font-semibold cprep-btn-glass cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {dep.incentivePaymentStatus === 'terbayar'
                          ? 'Tandai Menunggu Pembayaran'
                          : 'Tandai Terbayar'}
                      </button>
                      <span className="text-xs font-semibold text-[var(--accent-text)]">
                        {dep.isFaspol
                          ? 'Tercatat di Stok FASPOL & Kas'
                          : 'Jalur Non-FASPOL & Buku Kas'}
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="w-full flex flex-wrap items-center justify-end gap-2">
                    {dep.status === 'diajukan' && (
                      <button
                        type="button"
                        disabled={savingId === dep.id}
                        onClick={() => {
                          setPickupTarget(dep);
                          setPickupNote(
                            dep.pickupMethod === 'jemput_bsb'
                              ? 'Armada BSB menjemput karung terpilah di posko perumahan.'
                              : 'Karung setoran diterima petugas di Workshop Kasilib, menunggu timbang akhir.',
                          );
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 cprep-btn-glass text-xs font-semibold cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Truck className="w-3.5 h-3.5 text-[var(--text-primary)]" />
                        <span>Ubah ke Dijemput / Diterima</span>
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={savingId === dep.id}
                      onClick={() => openVerifyModal(dep)}
                      className="cprep-btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Scale className="w-3.5 h-3.5" />
                      <span>Verifikasi Timbangan &amp; Catat</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {filteredDeposits.length === 0 && (
          <div className="cprep-card p-10 text-center text-base text-[var(--text-muted)]">
            Tidak ada pengajuan setoran yang sesuai dengan filter saat ini.
          </div>
        )}
      </div>

      {/* Modal: Mark Dijemput / Diterima */}
      {pickupTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#000000]/75 flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleMarkReceived}
            className="w-full max-w-md cprep-card-elevated p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-xl font-bold uppercase text-[var(--text-primary)]">
                  Konfirmasi Dijemput / Diterima
                </h3>
                <p className="text-xs font-ui text-[var(--text-muted)] mt-0.5">
                  <span className="font-mono">{pickupTarget.depositCode}</span> · {pickupTarget.housingName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPickupTarget(null)}
                className="p-1.5 cprep-btn-glass cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                Catatan Penerimaan / Penjemputan Petugas BSB
              </label>
              <textarea
                rows={3}
                value={pickupNote}
                onChange={(e) => setPickupNote(e.target.value)}
                className="ds-input w-full px-3 py-2 text-base"
                required
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPickupTarget(null)}
                className="px-4 py-2 text-xs font-semibold cprep-btn-glass cursor-pointer whitespace-nowrap shrink-0"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingId === pickupTarget.id}
                className="cprep-btn-primary px-4 py-2 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
              >
                {savingId === pickupTarget.id ? 'Menyimpan...' : 'Simpan Status'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Verifikasi Timbangan Aktual & Insentif */}
      {verifyTarget && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#000000]/75 flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSubmitVerification}
            noValidate
            className="w-full max-w-lg cprep-card-elevated p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-xl font-bold uppercase text-[var(--text-primary)]">
                  Verifikasi Timbangan Aktual &amp; Catat ke Stok / Kas
                </h3>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  {verifyTarget.depositCode} · {verifyTarget.housingName} (Estimasi:{' '}
                  <span className="font-mono text-[var(--text-primary)]">{verifyTarget.estimatedWeightKg} kg</span>)
                </p>
              </div>
              <button
                type="button"
                onClick={() => setVerifyTarget(null)}
                className="p-1.5 cprep-btn-glass cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {modalError && (
              <div
                role="alert"
                className="p-3 ds-status-err text-sm"
              >
                {modalError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                  Berat Timbangan Aktual (kg) *
                </label>
                <input
                  type="number"
                  min={0.1}
                  step="0.5"
                  value={verifiedWeightStr}
                  onChange={(e) =>
                    handleWeightOrRateChange(e.target.value, actualUnitPriceStr)
                  }
                  className="ds-input w-full px-3 py-2 text-sm font-mono tabular-nums"
                  required
                />
              </div>

              <div>
                <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                  Harga Satuan Aktual (Rp/kg) *
                </label>
                <input
                  type="number"
                  min={0}
                  step="50"
                  value={actualUnitPriceStr}
                  onChange={(e) =>
                    handleWeightOrRateChange(verifiedWeightStr, e.target.value)
                  }
                  className="ds-input w-full px-3 py-2 text-sm font-mono tabular-nums"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                  Nilai Insentif Aktual (Rp) *
                </label>
                <input
                  type="number"
                  min={0}
                  step="100"
                  value={actualValueStr}
                  onChange={(e) => setActualValueStr(e.target.value)}
                  className="ds-input w-full px-3 py-2 text-sm font-mono font-bold text-[var(--text-primary)] tabular-nums"
                  required
                />
              </div>

              <div>
                <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                  Status Insentif Unit Perumahan *
                </label>
                <select
                  value={paymentStatus}
                  onChange={(e) =>
                    setPaymentStatus(e.target.value as IncentivePaymentStatus)
                  }
                  className="ds-input w-full px-3 py-2 text-base"
                >
                  <option value="menunggu_pembayaran">Menunggu Pembayaran</option>
                  <option value="terbayar">Terbayar</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                Catatan Verifikasi Petugas BSB *
              </label>
              <textarea
                rows={3}
                value={adminVerifyNote}
                onChange={(e) => setAdminVerifyNote(e.target.value)}
                placeholder="Catat hasil cek kadar air/kebersihan dan timbangan aktual..."
                className="ds-input w-full px-3 py-2 text-base"
                required
              />
            </div>

            <div
              className={`p-3.5 text-xs leading-relaxed ${
                verifyTarget.isFaspol
                  ? 'ds-status-info'
                  : 'ds-status-warn'
              }`}
            >
              {verifyTarget.isFaspol ? (
                <>
                  Fraksi <strong>FASPOL</strong>: Mengonfirmasi formulir ini akan
                  otomatis menambah <strong>{verifiedWeightStr || '0'} kg</strong> ke
                  stok Bahan Baku &amp; FASPOL
                </>
              ) : (
                <>
                  Fraksi <strong>Non-FASPOL ({verifyTarget.materialType})</strong>:
                  Berat <strong>{verifiedWeightStr || '0'} kg</strong>{' '}
                  <strong>tidak</strong> dimasukkan ke stok reaktor FASPOL (disalurkan
                  ke daur ulang mekanik/khusus)
                </>
              )}
              {(Number(actualValueStr) || 0) > 0
                ? ` serta mencatat pengeluaran pembelian sebesar ${formatRupiah(Number(actualValueStr) || 0)} di Buku Kas & Statistika.`
                : ' tanpa pencatatan kas keluar (Rp 0).'}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setVerifyTarget(null)}
                className="px-4 py-2 text-xs font-semibold cprep-btn-glass cursor-pointer whitespace-nowrap shrink-0"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingId === verifyTarget.id}
                className="cprep-btn-secondary px-4 py-2 text-xs font-bold cursor-pointer whitespace-nowrap shrink-0"
              >
                {savingId === verifyTarget.id
                  ? 'Menyimpan Verifikasi...'
                  : 'Simpan Timbangan & Catat'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal: Bayar Insentif Setoran Perumahan */}
      {payTarget && onPayIncentive && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#000000]/75 flex items-center justify-center p-4"
        >
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSavingId(payTarget.id);
              setFeedback('');
              try {
                await onPayIncentive(payTarget.id, {
                  method: payMethod,
                  accountInfo: payAccount.trim() || undefined,
                  referenceNumber: payRef.trim() || undefined,
                  notes: payNote.trim() || undefined,
                });
                setFeedback(
                  `Pembayaran insentif ${payTarget.depositCode} dikirim ke ${payTarget.housingName} dan menunggu konfirmasi penerimaan unit.`,
                );
                setPayTarget(null);
              } catch (err) {
                setFeedback(
                  err instanceof Error
                    ? err.message
                    : 'Gagal mengirim pembayaran insentif unit perumahan.',
                );
                setPayTarget(null);
              } finally {
                setSavingId(null);
              }
            }}
            className="w-full max-w-md cprep-card-elevated p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="font-display text-xl font-bold uppercase text-[var(--text-primary)]">
                  Bayar Insentif Setoran Unit
                </h3>
                <p className="text-xs font-ui text-[var(--text-muted)] mt-0.5">
                  <span className="font-mono">{payTarget.depositCode}</span> · {payTarget.housingName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPayTarget(null)}
                className="p-1.5 cprep-btn-glass cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 cprep-surface-strong flex items-center justify-between text-xs">
              <span className="text-[var(--text-muted)]">Nominal Insentif</span>
              <span className="font-mono text-base font-bold text-[var(--ok-text)] tabular-nums">
                {formatRupiah(payTarget.actualValueRp ?? payTarget.estimatedValueRp)}
              </span>
            </div>

            <div>
              <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                Metode Pembayaran
              </label>
              <select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                className="ds-input w-full px-3 py-2 text-sm"
              >
                <option value="transfer_bank">Transfer Bank</option>
                <option value="qris">QRIS / E-Wallet</option>
                <option value="cod">Tunai Langsung</option>
              </select>
            </div>

            <div>
              <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                Rekening / E-Wallet Tujuan Unit
              </label>
              <input
                type="text"
                value={payAccount}
                onChange={(e) => setPayAccount(e.target.value)}
                className="ds-input w-full px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                Nomor Referensi Transfer
              </label>
              <input
                type="text"
                value={payRef}
                onChange={(e) => setPayRef(e.target.value)}
                placeholder="Contoh: INS-BSB-2612"
                className="ds-input w-full px-3 py-2 text-sm font-mono"
              />
            </div>

            <div>
              <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                Catatan Pembayaran
              </label>
              <input
                type="text"
                value={payNote}
                onChange={(e) => setPayNote(e.target.value)}
                className="ds-input w-full px-3 py-2 text-sm"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setPayTarget(null)}
                className="px-4 py-2 text-xs font-semibold cprep-btn-glass cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingId === payTarget.id}
                className="cprep-btn-secondary px-4 py-2 text-xs font-bold cursor-pointer"
              >
                {savingId === payTarget.id
                  ? 'Mengirim...'
                  : 'Kirim Pembayaran Insentif'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
