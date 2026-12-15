'use client';

import { CalendarCheck2, Lock, Truck } from 'lucide-react';
import React, { useState } from 'react';
import { distributionSchema } from '../../lib/validators';
import type {
  Distribution,
  Product,
  RecipientType,
  VisitBooking,
  VisitStatus,
} from '../../types/bsb';

interface DistributionVisitsProps {
  visits: VisitBooking[];
  distributions: Distribution[];
  products: Product[];
  recorderName: string;
  onUpdateVisitStatus: (
    bookingId: string,
    status: VisitStatus,
    adminNotes?: string,
  ) => Promise<void>;
  onAddDistribution: (
    dist: Omit<Distribution, 'id' | 'createdAt'>,
  ) => Promise<void>;
}

export const DistributionVisits: React.FC<DistributionVisitsProps> = ({
  visits,
  distributions,
  products,
  recorderName,
  onUpdateVisitStatus,
  onAddDistribution,
}) => {
  const [visitNotesDraft, setVisitNotesDraft] = useState<Record<string, string>>({});
  const [visitFilter, setVisitFilter] = useState<'all' | VisitStatus>('all');
  const [visitFeedback, setVisitFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null,
  );
  const [updatingVisitId, setUpdatingVisitId] = useState<string | null>(null);

  const visibleVisits = visits.filter(
    (v) => visitFilter === 'all' || v.status === visitFilter,
  );

  const [productName, setProductName] = useState(
    products[0]?.name ?? 'Petasol Bahan Bakar Alternatif',
  );
  const [recipientName, setRecipientName] = useState('');
  const [recipientType, setRecipientType] = useState<RecipientType>('petani');
  const [quantity, setQuantity] = useState('50');
  const [unit, setUnit] = useState(products[0]?.unit ?? 'liter');
  const [destinationAddress, setDestinationAddress] = useState('');
  const [distNotes, setDistNotes] = useState('');
  const [distError, setDistError] = useState('');
  const [savingDist, setSavingDist] = useState(false);

  const selectedProduct = products.find((p) => p.name === productName);

  const handleAddDist = async (e: React.FormEvent) => {
    e.preventDefault();
    setDistError('');
    const parsed = distributionSchema.safeParse({
      productName,
      recipientName,
      recipientType,
      quantity,
      unit,
      destinationAddress,
      notes: distNotes || undefined,
    });
    if (!parsed.success) {
      setDistError(parsed.error.issues[0]?.message ?? 'Data penyaluran tidak valid.');
      return;
    }

    const matchedProd = products.find((p) => p.name === parsed.data.productName);
    if (matchedProd && parsed.data.quantity > matchedProd.stock) {
      setDistError(
        `Stok "${matchedProd.name}" tersisa ${matchedProd.stock} ${matchedProd.unit}, tidak mencukupi untuk penyaluran ${parsed.data.quantity} ${parsed.data.unit}.`,
      );
      return;
    }
    setSavingDist(true);
    try {
      await onAddDistribution({
        ...parsed.data,
        productId: matchedProd?.id,
        recordedBy: recorderName,
      });
      setRecipientName('');
      setDestinationAddress('');
      setDistNotes('');
    } catch (err) {
      setDistError(
        err instanceof Error ? err.message : 'Gagal mencatat penyaluran produk.',
      );
    } finally {
      setSavingDist(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Section 1: Fase 1 Visit Bookings Management */}
      <div className="cprep-card overflow-hidden">
        <div className="px-6 py-4 border-b-[3px] border-[var(--border)] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <CalendarCheck2 className="w-5 h-5 text-[var(--ok-text)] shrink-0" />
            <div>
              <h2 className="font-display text-lg font-bold uppercase text-[var(--text-primary)]">
                Persetujuan Booking Kunjungan (Dari Halaman Publik)
              </h2>
              <p className="text-xs text-[var(--text-muted)]">
                Tinjau kelengkapan data instansi dan tetapkan persetujuan jadwal
                kunjungan.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex flex-wrap border-[3px] border-[var(--border)] bg-[var(--bg)] divide-x-[2px] divide-[var(--border)]">
              {(['all', 'menunggu', 'disetujui', 'ditolak', 'selesai'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setVisitFilter(st)}
                  className={`px-3 py-1.5 font-ui text-xs font-semibold uppercase tracking-wide tabular-nums cursor-pointer whitespace-nowrap transition-colors ${
                    visitFilter === st
                      ? 'bg-[var(--surface-inverted)] text-[var(--on-inverted)]'
                      : 'text-[var(--text-primary)] hover:bg-[var(--surface-inverted)] hover:text-[var(--on-inverted)]'
                  }`}
                >
                  {st === 'all' ? `Semua (${visits.length})` : st.charAt(0).toUpperCase() + st.slice(1)}
                </button>
              ))}
            </div>
          </div>
        </div>

        {visitFeedback && (
          <div
            role={visitFeedback.type === 'err' ? 'alert' : 'status'}
            className={`mx-6 mt-4 p-3 text-xs ${
              visitFeedback.type === 'err' ? 'ds-status-err' : 'ds-status-info'
            }`}
          >
            {visitFeedback.text}
          </div>
        )}

        {visibleVisits.length === 0 ? (
          <div className="p-8 text-center text-sm text-[var(--text-muted)]">
            {visits.length === 0
              ? 'Belum ada pengajuan booking kunjungan masuk.'
              : 'Tidak ada pengajuan kunjungan dengan status ini.'}
          </div>
        ) : (
          <div className="divide-y-[2px] divide-[var(--border)]">
            {visibleVisits.map((v) => {
              const isLocked = v.status === 'selesai';
              return (
                <div
                  key={v.id}
                  className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-[var(--surface-hover)] transition-colors"
                >
                  <div className="space-y-1 max-w-2xl">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-[var(--accent-text)]">
                        {v.ticketCode}
                      </span>
                      <span className="text-[var(--border)]">·</span>
                      <span className="text-[var(--text-primary)] tabular-nums">
                        Tanggal: {v.visitDate}
                      </span>
                      <span className="text-[var(--border)]">·</span>
                      <span className="font-mono font-semibold text-[var(--ok-text)] tabular-nums">
                        {v.participantCount} peserta
                      </span>
                      {isLocked && (
                        <>
                          <span className="text-[var(--border)]">·</span>
                          <span className="inline-flex items-center gap-1 font-ui font-semibold text-[var(--ok-text)]">
                            <Lock className="w-3 h-3" />
                            <span>Selesai (Terkunci)</span>
                          </span>
                        </>
                      )}
                    </div>
                    <h3 className="font-display font-bold text-[var(--text-primary)] text-base">
                      {v.institutionName} — PJ: {v.picName}
                    </h3>
                    <p className="text-xs text-[var(--text-muted)]">
                      Email: <span className="text-[var(--text-primary)]">{v.institutionEmail}</span> · WA:{' '}
                      <span className="text-[var(--text-primary)]">{v.whatsapp}</span>
                    </p>
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed pt-1">
                      Tujuan: {v.purpose}
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                    <input
                      type="text"
                      placeholder={isLocked ? 'Terkunci setelah selesai' : 'Catatan konfirmasi sekretaris...'}
                      value={visitNotesDraft[v.id] ?? v.adminNotes ?? ''}
                      disabled={isLocked}
                      onChange={(e) =>
                        setVisitNotesDraft((prev) => ({
                          ...prev,
                          [v.id]: e.target.value,
                        }))
                      }
                      className="ds-input px-3 py-2 text-xs w-full sm:w-52"
                    />

                    {isLocked ? (
                      <div
                        title="Kunjungan berstatus Selesai otomatis terkunci dan tidak dapat diubah lagi"
                        className="inline-flex items-center justify-center gap-1.5 px-3 py-2 ds-status-ok text-xs font-semibold whitespace-nowrap shrink-0"
                      >
                        <Lock className="w-3.5 h-3.5 shrink-0" />
                        <span>Selesai · Terkunci</span>
                      </div>
                    ) : (
                      <select
                        value={v.status}
                        disabled={updatingVisitId === v.id}
                        onChange={async (e) => {
                          const next = e.target.value as VisitStatus;
                          setVisitFeedback(null);
                          setUpdatingVisitId(v.id);
                          try {
                            await onUpdateVisitStatus(
                              v.id,
                              next,
                              visitNotesDraft[v.id] ?? v.adminNotes,
                            );
                            setVisitFeedback({
                              type: 'ok',
                              text:
                                next === 'selesai'
                                  ? `Status tiket ${v.ticketCode} (${v.institutionName}) ditandai SELESAI dan otomatis dikunci.`
                                  : `Status tiket ${v.ticketCode} (${v.institutionName}) diperbarui menjadi ${next.toUpperCase()}.`,
                            });
                          } catch (err) {
                            setVisitFeedback({
                              type: 'err',
                              text:
                                err instanceof Error
                                  ? err.message
                                  : 'Gagal memperbarui status kunjungan.',
                            });
                          } finally {
                            setUpdatingVisitId(null);
                          }
                        }}
                        className="ds-input px-3 py-2 text-xs font-semibold cursor-pointer"
                      >
                        <option value="menunggu">Menunggu</option>
                        <option value="disetujui">Disetujui</option>
                        <option value="ditolak">Ditolak</option>
                        <option value="selesai">Selesai (Kunci Otomatis)</option>
                      </select>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Section 2: Direct Product Distributions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleAddDist}
          noValidate
          className="lg:col-span-5 cprep-card p-6 space-y-4"
        >
          <div className="flex items-center gap-2 pb-3 border-b-[3px] border-[var(--border)]">
            <Truck className="w-5 h-5 text-[var(--text-primary)]" />
            <h3 className="font-display text-lg font-bold uppercase text-[var(--text-primary)]">
              Catat Penyaluran Produk Langsung
            </h3>
          </div>

          {distError && (
            <div className="p-3 ds-status-err text-xs">
              {distError}
            </div>
          )}

          <div>
            <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
              Produk Disalurkan *
            </label>
            <select
              value={productName}
              onChange={(e) => {
                const nextName = e.target.value;
                setProductName(nextName);
                const found = products.find((p) => p.name === nextName);
                if (found) setUnit(found.unit);
              }}
              className="w-full ds-input px-3 py-2 text-sm"
            >
              {products.map((p) => (
                <option key={p.id} value={p.name}>
                  {p.name} (Stok: {p.stock} {p.unit})
                </option>
              ))}
            </select>
            {selectedProduct && (
              <p className="text-xs text-[var(--text-muted)] mt-1">
                Penyaluran akan otomatis mengurangi stok tersisa ({selectedProduct.stock}{' '}
                {selectedProduct.unit}).
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                Penerima *
              </label>
              <input
                type="text"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder="Poktan / Koperasi..."
                className="w-full ds-input px-3 py-2 text-sm"
                required
              />
            </div>
            <div>
              <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                Kelompok *
              </label>
              <select
                value={recipientType}
                onChange={(e) => setRecipientType(e.target.value as RecipientType)}
                className="w-full ds-input px-3 py-2 text-sm"
              >
                <option value="petani">Petani</option>
                <option value="nelayan">Nelayan</option>
                <option value="masyarakat">Masyarakat</option>
                <option value="mitra">Mitra Replikasi</option>
                <option value="instansi">Instansi</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                Jumlah *
              </label>
              <input
                type="number"
                min={1}
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full ds-input px-3 py-2 text-xs tabular-nums"
                required
              />
            </div>
            <div>
              <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                Satuan *
              </label>
              <input
                type="text"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                className="w-full ds-input px-3 py-2 text-sm"
                required
              />
            </div>
          </div>

          <div>
            <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
              Alamat / Wilayah Penyaluran *
            </label>
            <input
              type="text"
              value={destinationAddress}
              onChange={(e) => setDestinationAddress(e.target.value)}
              placeholder="Kec. Wanadadi, Banjarnegara"
              className="w-full ds-input px-3 py-2 text-sm"
              required
            />
          </div>

          <div>
            <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
              Catatan (Opsional)
            </label>
            <input
              type="text"
              value={distNotes}
              onChange={(e) => setDistNotes(e.target.value)}
              className="w-full ds-input px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={savingDist}
            className="cprep-btn-primary w-full py-2.5 text-xs cursor-pointer whitespace-nowrap shrink-0"
          >
            {savingDist ? 'Mencatat...' : 'Catat Penyaluran Produk'}
          </button>
        </form>

        <div className="lg:col-span-7 cprep-card overflow-hidden">
          <div className="px-5 py-4 border-b-[3px] border-[var(--border)] font-display text-lg font-bold uppercase text-[var(--text-primary)]">
            Riwayat Penyaluran Produk BSB
          </div>
          {distributions.length === 0 ? (
            <div className="p-8 text-center text-sm text-[var(--text-muted)]">
              Belum ada catatan penyaluran langsung yang tersimpan.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="ds-table-head">
                  <tr>
                    <th className="px-4 py-2.5 font-semibold">Penerima</th>
                    <th className="px-4 py-2.5 font-semibold">Produk</th>
                    <th className="px-4 py-2.5 font-semibold text-right">Volume</th>
                    <th className="px-4 py-2.5 font-semibold">Wilayah</th>
                  </tr>
                </thead>
                <tbody className="divide-y-[2px] divide-[var(--border)]">
                  {distributions.map((d) => (
                    <tr key={d.id} className="hover:bg-[var(--surface-hover)] transition-colors">
                      <td className="px-4 py-3">
                        <span className="font-semibold text-[var(--text-primary)] block">
                          {d.recipientName}
                        </span>
                        <span className="text-[11px] text-[var(--text-muted)] capitalize">
                          {d.recipientType}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-[var(--text-primary)]">{d.productName}</td>
                      <td className="px-4 py-3 text-right tabular-nums font-bold text-[var(--accent-text)] whitespace-nowrap">
                        {d.quantity} {d.unit}
                      </td>
                      <td className="px-4 py-3 text-[var(--text-muted)]">
                        {d.destinationAddress}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
