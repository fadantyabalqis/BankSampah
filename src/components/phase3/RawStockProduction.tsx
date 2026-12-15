'use client';

import { Eye, Flame, PackagePlus } from 'lucide-react';
import React, { useEffect, useState } from 'react';
import {
  generateCode,
  productionBatchSchema,
  rawStockSchema,
} from '../../lib/validators';
import type {
  MaterialType,
  Product,
  ProductionBatch,
  RawMaterialStock,
} from '../../types/bsb';

interface RawStockProductionProps {
  rawStocks: RawMaterialStock[];
  batches: ProductionBatch[];
  products: Product[];
  operatorDisplayName: string;
  readOnly?: boolean;
  onAddRawStock: (
    entry: Omit<RawMaterialStock, 'id' | 'createdAt'>,
  ) => Promise<void>;
  onAddProductionBatch: (
    batch: Omit<ProductionBatch, 'id' | 'createdAt'>,
  ) => Promise<void>;
}

export const RawStockProduction: React.FC<RawStockProductionProps> = ({
  rawStocks,
  batches,
  products,
  operatorDisplayName,
  readOnly = false,
  onAddRawStock,
  onAddProductionBatch,
}) => {
  const [matType, setMatType] = useState<MaterialType>('PP');
  const [sourceName, setSourceName] = useState('');
  const [weightKg, setWeightKg] = useState('150');
  const [rawNotes, setRawNotes] = useState('');
  const [rawError, setRawError] = useState('');
  const [savingRaw, setSavingRaw] = useState(false);

  const [batchCode, setBatchCode] = useState(() => generateCode('FSP'));
  const [batchMatType, setBatchMatType] = useState<MaterialType>('PP');
  const [inputWeightKg, setInputWeightKg] = useState('100');
  const [outputPetasolLiters, setOutputPetasolLiters] = useState('80');
  const [outputResidueKg, setOutputResidueKg] = useState('10');
  const petasolProducts = products.filter((p) => p.category === 'petasol');
  const [targetProductId, setTargetProductId] = useState(
    petasolProducts[0]?.id ?? '',
  );
  const [batchOperator, setBatchOperator] = useState(operatorDisplayName);
  const [batchNotes, setBatchNotes] = useState('');
  const [batchError, setBatchError] = useState('');
  const [savingBatch, setSavingBatch] = useState(false);

  useEffect(() => {
    const valid = petasolProducts.some((p) => p.id === targetProductId);
    if (!valid) {
      setTargetProductId(petasolProducts[0]?.id ?? '');
    }
  }, [petasolProducts, targetProductId]);

  const totalRawInKg = rawStocks.reduce((sum, s) => sum + s.weightKg, 0);
  const totalUsedInKg = batches.reduce((sum, b) => sum + b.inputWeightKg, 0);
  const availableRawKg = Math.max(totalRawInKg - totalUsedInKg, 0);
  const totalProducedLiters = batches.reduce(
    (sum, b) => sum + b.outputPetasolLiters,
    0,
  );
  const selectedProduct = petasolProducts.find((p) => p.id === targetProductId);
  const previewOutNum = Number(outputPetasolLiters) || 0;
  const previewAddedUnits = selectedProduct
    ? selectedProduct.unit.toLowerCase().includes('20l') ||
      selectedProduct.name.toLowerCase().includes('20 liter') ||
      selectedProduct.id.toLowerCase().includes('20l')
      ? Math.floor(previewOutNum / 20)
      : Math.round(previewOutNum)
    : 0;

  const handleRawSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRawError('');
    const parsed = rawStockSchema.safeParse({
      materialType: matType,
      sourceName,
      weightKg,
      notes: rawNotes || undefined,
    });
    if (!parsed.success) {
      setRawError(parsed.error.issues[0]?.message ?? 'Data bahan baku tidak valid.');
      return;
    }

    setSavingRaw(true);
    try {
      await onAddRawStock({
        ...parsed.data,
        recordedBy: operatorDisplayName,
      });
      setSourceName('');
      setWeightKg('100');
      setRawNotes('');
    } catch {
      setRawError('Gagal mencatat stok bahan baku.');
    } finally {
      setSavingRaw(false);
    }
  };

  const handleBatchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBatchError('');
    const parsed = productionBatchSchema.safeParse({
      batchCode,
      materialType: batchMatType,
      inputWeightKg,
      outputPetasolLiters,
      outputResidueKg,
      productId: targetProductId,
      operatorName: batchOperator,
      notes: batchNotes || undefined,
    });
    if (!parsed.success) {
      setBatchError(parsed.error.issues[0]?.message ?? 'Data batch produksi tidak valid.');
      return;
    }
    if (parsed.data.inputWeightKg > availableRawKg) {
      setBatchError(
        `Stok bahan baku FASPOL tersedia saat ini ${availableRawKg.toLocaleString('id-ID')} kg, tidak mencukupi untuk input ${parsed.data.inputWeightKg} kg.`,
      );
      return;
    }

    setSavingBatch(true);
    try {
      await onAddProductionBatch(parsed.data);
      setBatchCode(generateCode('FSP'));
      setBatchNotes('');
    } catch {
      setBatchError('Gagal menyimpan log batch produksi.');
    } finally {
      setSavingBatch(false);
    }
  };

  return (
    <div className="space-y-6">
      {readOnly && (
        <div className="p-4 ds-status-info flex items-start gap-3 text-xs sm:text-sm">
          <Eye className="w-4 h-4 shrink-0 mt-0.5 text-[var(--accent-text)]" />
          <div>
            <p className="font-bold text-[var(--text-primary)]">
              Mode Pantau Sekretaris (Read-Only)
            </p>
            <p className="text-[var(--text-muted)] mt-0.5">
              Anda dapat memantau stok bahan baku plastik masuk, output Petasol, serta riwayat batch FASPOL untuk keperluan rekap laporan. Penginputan stok dan data master batch produksi dikunci untuk peran Admin.
            </p>
          </div>
        </div>
      )}

      {/* Stock Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="cprep-card p-5">
          <p className="text-xs text-[var(--text-muted)]">Total Bahan Baku Masuk</p>
          <p className="font-mono text-2xl font-bold text-[var(--text-primary)] tabular-nums mt-1">
            {totalRawInKg.toLocaleString('id-ID')} kg
          </p>
        </div>
        <div className="cprep-card p-5">
          <p className="text-xs text-[var(--text-muted)]">Estimasi Stok Bahan Baku Tersedia</p>
          <p className="font-mono text-2xl font-bold text-[var(--accent-text)] tabular-nums mt-1">
            {availableRawKg.toLocaleString('id-ID')} kg
          </p>
        </div>
        <div className="cprep-card p-5">
          <p className="text-xs text-[var(--text-muted)]">Total Output Petasol Tercatat</p>
          <p className="font-mono text-2xl font-bold text-[var(--ok-text)] tabular-nums mt-1">
            {totalProducedLiters.toLocaleString('id-ID')} L
          </p>
        </div>
      </div>

      {/* Forms Row */}
      {!readOnly && (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* Form 1: Raw Plastic Stock Intake */}
        <form
          onSubmit={handleRawSubmit}
          noValidate
          className="cprep-card p-6 space-y-4"
        >
          <div className="flex items-center gap-2.5 pb-3 border-b-[3px] border-[var(--border)]">
            <PackagePlus className="w-5 h-5 text-[var(--ok-text)]" />
            <h2 className="font-display text-lg font-bold uppercase text-[var(--text-primary)]">
              Catat Masuk Bahan Baku Plastik
            </h2>
          </div>

          {rawError && (
            <div className="p-3 ds-status-err text-xs">
              {rawError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                Fraksi Plastik *
              </label>
              <select
                value={matType}
                onChange={(e) => setMatType(e.target.value as MaterialType)}
                className="w-full ds-input px-3 py-2 text-sm"
              >
                <option value="PP">PP (Polipropilena)</option>
                <option value="HDPE">HDPE</option>
                <option value="PE">PE / LDPE</option>
                <option value="Campuran">Campuran PP/HDPE/PE</option>
              </select>
            </div>
            <div>
              <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                Berat Masuk (kg) *
              </label>
              <input
                type="number"
                min={1}
                step="0.5"
                value={weightKg}
                onChange={(e) => setWeightKg(e.target.value)}
                className="w-full ds-input px-3 py-2 text-xs tabular-nums"
                required
              />
            </div>
          </div>

          <div>
            <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
              Asal / Pemasok Bahan Baku *
            </label>
            <input
              type="text"
              value={sourceName}
              onChange={(e) => setSourceName(e.target.value)}
              placeholder="Contoh: Nasabah Bank Sampah Kasilib"
              className="w-full ds-input px-3 py-2 text-sm"
              required
            />
          </div>

          <div>
            <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
              Catatan Kondisi (Opsional)
            </label>
            <input
              type="text"
              value={rawNotes}
              onChange={(e) => setRawNotes(e.target.value)}
              placeholder="Sudah dicuci dan kering"
              className="w-full ds-input px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={savingRaw}
            className="w-full py-2.5 cprep-btn-secondary text-xs cursor-pointer whitespace-nowrap shrink-0"
          >
            {savingRaw ? 'Menyimpan...' : 'Simpan Bahan Baku Masuk'}
          </button>
        </form>

        {/* Form 2: FASPOL Production Batch Log */}
        <form
          onSubmit={handleBatchSubmit}
          noValidate
          className="cprep-card p-6 space-y-4"
        >
          <div className="flex items-center gap-2.5 pb-3 border-b-[3px] border-[var(--border)]">
            <Flame className="w-5 h-5 text-[var(--text-primary)]" />
            <h2 className="font-display text-lg font-bold uppercase text-[var(--text-primary)]">
              Catat Batch Produksi FASPOL
            </h2>
          </div>

          {batchError && (
            <div className="p-3 ds-status-err text-xs">
              {batchError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                Kode Batch *
              </label>
              <input
                type="text"
                value={batchCode}
                onChange={(e) => setBatchCode(e.target.value)}
                className="w-full ds-input px-3 py-2 text-xs"
                required
              />
            </div>
            <div>
              <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                Jenis Bahan Input *
              </label>
              <select
                value={batchMatType}
                onChange={(e) => setBatchMatType(e.target.value as MaterialType)}
                className="w-full ds-input px-3 py-2 text-sm"
              >
                <option value="PP">PP</option>
                <option value="HDPE">HDPE</option>
                <option value="PE">PE</option>
                <option value="Campuran">Campuran</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                Input Plastik (kg) *
              </label>
              <input
                type="number"
                min={1}
                value={inputWeightKg}
                onChange={(e) => setInputWeightKg(e.target.value)}
                className="w-full ds-input px-3 py-2 text-xs tabular-nums"
                required
              />
            </div>
            <div>
              <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                Output Petasol (L) *
              </label>
              <input
                type="number"
                min={0}
                value={outputPetasolLiters}
                onChange={(e) => setOutputPetasolLiters(e.target.value)}
                className="w-full ds-input px-3 py-2 text-xs tabular-nums"
                required
              />
            </div>
            <div>
              <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                Residu Arang (kg) *
              </label>
              <input
                type="number"
                min={0}
                value={outputResidueKg}
                onChange={(e) => setOutputResidueKg(e.target.value)}
                className="w-full ds-input px-3 py-2 text-xs tabular-nums"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                Tambahkan ke Stok Produk *
              </label>
              <select
                value={targetProductId}
                onChange={(e) => setTargetProductId(e.target.value)}
                disabled={petasolProducts.length === 0}
                className="w-full ds-input px-3 py-2 text-sm"
              >
                {petasolProducts.length === 0 ? (
                  <option value="">Belum ada produk Petasol aktif</option>
                ) : (
                  petasolProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))
                )}
              </select>
            </div>
            <div>
              <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                Operator Mesin *
              </label>
              <input
                type="text"
                value={batchOperator}
                onChange={(e) => setBatchOperator(e.target.value)}
                className="w-full ds-input px-3 py-2 text-sm"
                required
              />
            </div>
          </div>

          <div>
            <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
              Catatan Suhu &amp; Hasil (Opsional)
            </label>
            <input
              type="text"
              value={batchNotes}
              onChange={(e) => setBatchNotes(e.target.value)}
              placeholder="Contoh: Suhu puncak 460°C, hasil jernih"
              className="w-full ds-input px-3 py-2 text-sm"
            />
          </div>

          {selectedProduct && (
            <div className="p-3 cprep-surface-strong text-xs text-[var(--text-muted)]">
              Konversi stok produk: <strong className="text-[var(--text-primary)]">{previewOutNum} L</strong>{' '}
              → <strong className="text-[var(--ok-text)]">+{previewAddedUnits} {selectedProduct.unit}</strong>{' '}
              ({selectedProduct.name})
            </div>
          )}

          <button
            type="submit"
            disabled={savingBatch || petasolProducts.length === 0}
            className="w-full py-2.5 cprep-btn-primary text-xs cursor-pointer whitespace-nowrap shrink-0"
          >
            {savingBatch
              ? 'Memperbarui Stok & Batch...'
              : 'Catat Batch & Tambah Stok Petasol'}
          </button>
        </form>
      </div>
      )}

      {/* Logs Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="cprep-card overflow-hidden">
          <div className="px-5 py-3.5 border-b-[3px] border-[var(--border)] font-display text-base font-bold uppercase text-[var(--text-primary)]">
            Riwayat Bahan Baku Plastik Masuk
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="ds-table-head">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Fraksi</th>
                  <th className="px-4 py-2.5 font-semibold">Sumber</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Berat</th>
                </tr>
              </thead>
              <tbody className="divide-y-[2px] divide-[var(--border)]">
                {rawStocks.map((s) => (
                  <tr key={s.id} className="hover:bg-[var(--surface-hover)] transition-colors">
                    <td className="px-4 py-2.5 font-semibold text-[var(--text-primary)]">
                      {s.materialType}
                    </td>
                    <td className="px-4 py-2.5 text-[var(--text-muted)]">{s.sourceName}</td>
                    <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[var(--ok-text)] font-bold">
                      +{s.weightKg} kg
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="cprep-card overflow-hidden">
          <div className="px-5 py-3.5 border-b-[3px] border-[var(--border)] font-display text-base font-bold uppercase text-[var(--text-primary)]">
            Log Batch Produksi FASPOL
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="ds-table-head">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Batch</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Input</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Petasol</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Rendemen</th>
                </tr>
              </thead>
              <tbody className="divide-y-[2px] divide-[var(--border)]">
                {batches.map((b) => {
                  const pct =
                    b.inputWeightKg > 0
                      ? Math.round((b.outputPetasolLiters / b.inputWeightKg) * 100)
                      : 0;
                  return (
                    <tr key={b.id} className="hover:bg-[var(--surface-hover)] transition-colors">
                      <td className="px-4 py-2.5">
                        <span className="font-semibold text-[var(--text-primary)] block">
                          {b.batchCode}
                        </span>
                        <span className="text-[11px] text-[var(--text-muted)]">
                          {b.materialType} · {b.operatorName}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[var(--text-muted)]">
                        {b.inputWeightKg} kg
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[var(--accent-text)] font-bold">
                        {b.outputPetasolLiters} L
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono tabular-nums text-[var(--ok-text)] font-semibold">
                        {pct}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
