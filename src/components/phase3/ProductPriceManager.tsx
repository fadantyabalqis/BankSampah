'use client';

import {
  Check,
  Image as ImageIcon,
  Pencil,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
import React, { useMemo, useRef, useState } from 'react';
import { BSB_MEDIA } from '../../data/bsbInitialData';
import {
  formatProductCategoryLabel,
  formatRupiah,
  normalizeCategoryKey,
  productSchema,
} from '../../lib/validators';
import type { Product, UserRole } from '../../types/bsb';

interface ProductPriceManagerProps {
  products: Product[];
  staffRole: UserRole;
  onSaveProduct: (product: Product) => Promise<void>;
  onDeleteProduct: (productId: string) => Promise<void>;
}

const PRODUCT_IMAGE_PRESETS: { label: string; url: string }[] = [
  { label: 'BBM Petasol', url: BSB_MEDIA.petasolFuel },
  { label: 'Reaktor FASPOL', url: BSB_MEDIA.faspolReactor },
  { label: 'Produk Turunan', url: BSB_MEDIA.derivativeCrafts },
  { label: 'Workshop BSB', url: BSB_MEDIA.heroWorkshop },
  { label: 'Pemilahan Warga', url: BSB_MEDIA.communitySorting },
];

async function compressProductImageToDataUrl(file: File): Promise<string> {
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

  const maxWidth = 960;
  const maxHeight = 720;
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
  return canvas.toDataURL('image/jpeg', 0.82);
}

function getDefaultCategoryImage(cat: string): string {
  const catLower = cat.toLowerCase();
  if (catLower.includes('petasol')) return BSB_MEDIA.petasolFuel;
  if (catLower.includes('faspol') || catLower.includes('mesin')) {
    return BSB_MEDIA.faspolReactor;
  }
  return BSB_MEDIA.derivativeCrafts;
}

export const ProductPriceManager: React.FC<ProductPriceManagerProps> = ({
  products,
  staffRole,
  onSaveProduct,
  onDeleteProduct,
}) => {
  const formRef = useRef<HTMLFormElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [category, setCategory] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('10500');
  const [unit, setUnit] = useState('liter');
  const [stock, setStock] = useState('100');
  const [isActive, setIsActive] = useState(true);
  const [lkppInfo, setLkppInfo] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');
  const [saving, setSaving] = useState(false);
  const [filterCat, setFilterCat] = useState('all');
  const [failedThumbIds, setFailedThumbIds] = useState<Record<string, boolean>>({});

  const canManageProducts = staffRole === 'admin';

  const categoryChips = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of products) {
      const key = normalizeCategoryKey(p.category);
      if (!map.has(key)) {
        map.set(key, formatProductCategoryLabel(p.category));
      }
    }
    return Array.from(map.entries()).map(([key, label]) => ({ key, label }));
  }, [products]);

  const filteredProducts = useMemo(() => {
    if (filterCat === 'all') return products;
    return products.filter((p) => normalizeCategoryKey(p.category) === filterCat);
  }, [products, filterCat]);

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setCategory('');
    setDescription('');
    setPrice('10500');
    setUnit('liter');
    setStock('100');
    setIsActive(true);
    setLkppInfo('');
    setImageUrl('');
    setError('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleEdit = (p: Product) => {
    setConfirmDeleteId(null);
    setEditingId(p.id);
    setName(p.name);
    setCategory(formatProductCategoryLabel(p.category));
    setDescription(p.description);
    setPrice(String(p.price));
    setUnit(p.unit);
    setStock(String(p.stock));
    setIsActive(p.isActive);
    setLkppInfo(p.lkppInfo ?? '');
    setImageUrl(p.imageUrl ?? '');
    setError('');
    setFeedback('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const handleConfirmDelete = async (product: Product) => {
    setError('');
    setFeedback('');
    setDeletingId(product.id);
    try {
      await onDeleteProduct(product.id);
      if (editingId === product.id) {
        resetForm();
      }
      setConfirmDeleteId(null);
      setFeedback(`Produk "${product.name}" berhasil dihapus dari katalog.`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : `Gagal menghapus produk "${product.name}".`,
      );
    } finally {
      setDeletingId(null);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setUploadingImage(true);
    try {
      const compressed = await compressProductImageToDataUrl(file);
      setImageUrl(compressed);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal memproses foto produk.',
      );
    } finally {
      setUploadingImage(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setFeedback('');

    const parsed = productSchema.safeParse({
      name,
      category,
      description,
      price,
      unit,
      stock,
      isActive,
      lkppInfo: lkppInfo.trim() ? lkppInfo : undefined,
      imageUrl: imageUrl.trim() || undefined,
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Periksa kembali data produk.');
      return;
    }

    const resolvedImage =
      parsed.data.imageUrl && parsed.data.imageUrl.length > 0
        ? parsed.data.imageUrl
        : getDefaultCategoryImage(parsed.data.category);

    const isUpdate = Boolean(editingId);
    setSaving(true);
    try {
      await onSaveProduct({
        id: editingId ?? `prod-${Date.now()}`,
        ...parsed.data,
        imageUrl: resolvedImage,
      });
      setFeedback(
        isUpdate
          ? `Perubahan produk "${parsed.data.name}" berhasil disimpan dan langsung tampil di katalog.`
          : `Produk baru "${parsed.data.name}" berhasil ditambahkan ke katalog.`,
      );
      resetForm();
    } catch {
      setError('Gagal menyimpan produk ke basis data.');
    } finally {
      setSaving(false);
    }
  };

  const previewImgUrl =
    imageUrl.trim() ||
    (category.trim() ? getDefaultCategoryImage(category) : '');

  return (
    <div className="space-y-4">
      {feedback && (
        <div
          role="status"
          className="p-3.5 ds-status-ok text-xs font-medium flex items-center gap-2"
        >
          <Check className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Product List Table */}
        <div className="xl:col-span-8 cprep-card overflow-hidden">
          <div className="px-6 py-4 border-b-[3px] border-[var(--border)] space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold uppercase text-[var(--text-primary)]">
                  Daftar Produk, Harga, Foto &amp; Stok Siap Jual
                </h2>
                <p className="text-xs text-[var(--text-muted)] mt-0.5">
                  Perubahan nama, harga, stok, dan foto produk langsung tersinkron
                  ke katalog Publik serta Portal Pembeli.
                </p>
              </div>
              <span className="font-mono text-xs text-[var(--text-primary)] font-bold tabular-nums shrink-0">
                {filteredProducts.length} / {products.length} item
              </span>
            </div>

            {categoryChips.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t-[2px] border-[var(--border)]">
                <button
                  type="button"
                  onClick={() => setFilterCat('all')}
                  className={`px-2.5 py-1 border-[2px] border-[var(--border)] font-ui text-xs font-semibold uppercase tracking-wide cursor-pointer whitespace-nowrap transition-colors ${
                    filterCat === 'all'
                      ? 'bg-[var(--surface-inverted)] text-[var(--on-inverted)]'
                      : 'bg-[var(--bg)] text-[var(--text-primary)] hover:bg-[var(--surface-inverted)] hover:text-[var(--on-inverted)]'
                  }`}
                >
                  Semua
                </button>
                {categoryChips.map((chip) => (
                  <button
                    key={chip.key}
                    type="button"
                    onClick={() => setFilterCat(chip.key)}
                    className={`px-2.5 py-1 border-[2px] border-[var(--border)] font-ui text-xs font-semibold uppercase tracking-wide cursor-pointer whitespace-nowrap transition-colors ${
                      filterCat === chip.key
                        ? 'bg-[var(--surface-inverted)] text-[var(--on-inverted)]'
                        : 'bg-[var(--bg)] text-[var(--text-primary)] hover:bg-[var(--surface-inverted)] hover:text-[var(--on-inverted)]'
                    }`}
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {filteredProducts.length === 0 ? (
            <div className="p-8 text-center text-sm text-[var(--text-muted)]">
              Belum ada produk pada daftar atau kategori ini.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="ds-table-head">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Foto</th>
                    <th className="px-4 py-3 font-semibold">Produk</th>
                    <th className="px-4 py-3 font-semibold">Kategori</th>
                    <th className="px-4 py-3 font-semibold text-right">Harga</th>
                    <th className="px-4 py-3 font-semibold text-right">Stok</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-5 py-3 font-semibold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y-[2px] divide-[var(--border)]">
                  {filteredProducts.map((product) => {
                    const thumbKey = `${product.id}:${product.imageUrl ?? ''}`;
                    const hasThumb = Boolean(product.imageUrl && !failedThumbIds[thumbKey]);
                    const isEditingRow = editingId === product.id;
                    const isConfirmingDelete = confirmDeleteId === product.id;

                    return (
                      <tr
                        key={product.id}
                        className={`transition-colors ${
                          isEditingRow
                            ? 'bg-[var(--surface-strong)]'
                            : 'hover:bg-[var(--surface-hover)]'
                        }`}
                      >
                        <td className="px-4 py-3">
                          <div className="w-14 h-11 rounded border border-[var(--border)] bg-[var(--surface-strong)] overflow-hidden flex items-center justify-center shrink-0">
                            {hasThumb ? (
                              <img
                                src={product.imageUrl}
                                alt={product.name}
                                referrerPolicy="no-referrer"
                                onError={() =>
                                  setFailedThumbIds((prev) => ({
                                    ...prev,
                                    [thumbKey]: true,
                                  }))
                                }
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <ImageIcon className="w-4 h-4 text-[var(--text-muted)]" />
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3.5 max-w-[230px]">
                          <p className="font-semibold text-[var(--text-primary)] truncate">
                            {product.name}
                          </p>
                          <p className="text-[var(--text-muted)] truncate">
                            Satuan: {product.unit}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 text-[var(--text-muted)] whitespace-nowrap">
                          {formatProductCategoryLabel(product.category)}
                        </td>
                        <td className="px-4 py-3.5 text-right font-bold tabular-nums text-[var(--accent-text)] whitespace-nowrap">
                          {formatRupiah(product.price)}
                        </td>
                        <td className="px-4 py-3.5 text-right tabular-nums text-[var(--text-primary)] whitespace-nowrap">
                          {product.stock}
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <span
                            className={
                              product.isActive
                                ? 'text-[var(--ok-text)] font-semibold'
                                : 'text-[var(--text-muted)]'
                            }
                          >
                            {product.isActive ? 'Tampil' : 'Disembunyikan'}
                          </span>
                        </td>
                        <td className="px-5 py-3.5 text-right whitespace-nowrap">
                          {isConfirmingDelete ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                disabled={deletingId === product.id}
                                onClick={() => void handleConfirmDelete(product)}
                                className="px-2.5 py-1.5 raw-btn-destructive text-[11px] cursor-pointer whitespace-nowrap"
                              >
                                {deletingId === product.id ? 'Menghapus...' : 'Yakin Hapus'}
                              </button>
                              <button
                                type="button"
                                disabled={deletingId === product.id}
                                onClick={() => setConfirmDeleteId(null)}
                                className="px-2.5 py-1.5 cprep-btn-glass text-[11px] cursor-pointer whitespace-nowrap"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => handleEdit(product)}
                                aria-label={`Edit ${product.name}`}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 cprep-btn-glass text-[11px] cursor-pointer whitespace-nowrap"
                              >
                                <Pencil className="w-3 h-3" />
                                <span>Edit</span>
                              </button>
                              {canManageProducts && (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(product.id)}
                                  aria-label={`Hapus ${product.name}`}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 raw-btn-destructive text-[11px] cursor-pointer whitespace-nowrap"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  <span>Hapus</span>
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Add / Edit Product Form */}
        <form
          ref={formRef}
          onSubmit={handleSubmit}
          className="xl:col-span-4 cprep-card p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-lg font-bold uppercase text-[var(--text-primary)]">
              {editingId ? 'Edit Data Produk' : 'Tambah Produk Baru'}
            </h3>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="raw-link text-xs cursor-pointer whitespace-nowrap"
              >
                Batal Edit
              </button>
            )}
          </div>

          {error && (
            <div role="alert" className="p-3 ds-status-err text-xs">
              {error}
            </div>
          )}

          <div>
            <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
              Nama Produk *
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Petasol Jerigen 20L"
              className="w-full ds-input px-3 py-2 text-sm"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="prod-manual-category"
                className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1"
              >
                Kategori (Tulis Manual) *
              </label>
              <input
                id="prod-manual-category"
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="Contoh: Petasol / Alat Pilah"
                className="w-full ds-input px-3 py-2 text-sm"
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
                placeholder="liter / unit / kg"
                className="w-full ds-input px-3 py-2 text-sm"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                Harga (Rp) *
              </label>
              <input
                type="number"
                min={0}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full ds-input px-3 py-2 text-xs tabular-nums"
                required
              />
            </div>
            <div>
              <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
                Stok Tersedia *
              </label>
              <input
                type="number"
                min={0}
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="w-full ds-input px-3 py-2 text-xs tabular-nums"
                required
              />
            </div>
          </div>

          {/* Product Photo Upload / URL / Presets */}
          <div className="space-y-2.5 pt-1 border-t border-[var(--border)]">
            <div className="flex items-center justify-between gap-2 pt-2">
              <span className="font-display text-xs uppercase tracking-wider text-[var(--text-primary)]">
                Foto Produk (Tampil di Katalog)
              </span>
              <button
                type="button"
                disabled={uploadingImage}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 cprep-btn-secondary text-[11px] cursor-pointer whitespace-nowrap shrink-0"
              >
                <Upload className="w-3.5 h-3.5" />
                <span>
                  {uploadingImage ? 'Memproses...' : 'Unggah Foto'}
                </span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
              />
            </div>

            <div>
              <label
                htmlFor="prod-image-url"
                className="block text-[11px] font-ui font-medium text-[var(--text-muted)] mb-1"
              >
                Atau tempel URL / path foto produk:
              </label>
              <input
                id="prod-image-url"
                type="text"
                readOnly={imageUrl.startsWith('data:image/')}
                value={
                  imageUrl.startsWith('data:image/')
                    ? '[Foto produk berhasil diunggah dari perangkat]'
                    : imageUrl
                }
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="/images/product_petasol_fuel_1797041400927.jpg atau https://..."
                className="w-full ds-input px-3 py-2 text-xs font-mono"
              />
              {imageUrl && (
                <button
                  type="button"
                  onClick={() => {
                    setImageUrl('');
                    if (fileInputRef.current) fileInputRef.current.value = '';
                  }}
                  className="mt-1 text-[11px] raw-link cursor-pointer"
                >
                  Hapus foto pilihan (gunakan bawaan kategori)
                </button>
              )}
            </div>

            <div>
              <p className="text-[11px] font-ui font-medium text-[var(--text-muted)] mb-1.5">
                Atau pilih foto dokumentasi BSB:
              </p>
              <div className="grid grid-cols-5 gap-1.5">
                {PRODUCT_IMAGE_PRESETS.map((preset) => {
                  const selected = imageUrl === preset.url;
                  return (
                    <button
                      key={preset.url}
                      type="button"
                      onClick={() => setImageUrl(preset.url)}
                      title={preset.label}
                      className={`rounded overflow-hidden border transition-all cursor-pointer ${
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

            {previewImgUrl && (
              <div className="rounded-md overflow-hidden border border-[var(--border)] aspect-[4/3] bg-[var(--surface-strong)]">
                <img
                  src={previewImgUrl}
                  alt={name || 'Pratinjau foto produk'}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            )}
          </div>

          <div>
            <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
              Keterangan / Deskripsi *
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full ds-input px-3 py-2 text-sm"
              required
            />
          </div>

          <div>
            <label className="block font-display text-xs uppercase tracking-wider text-[var(--text-primary)] mb-1">
              Info e-Katalog LKPP (Opsional)
            </label>
            <input
              type="text"
              value={lkppInfo}
              onChange={(e) => setLkppInfo(e.target.value)}
              placeholder="Nomor/etalase e-Katalog LKPP"
              className="w-full ds-input px-3 py-2 text-sm"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-[var(--text-primary)] font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
            />
            <span>Tampilkan produk ini di katalog publik &amp; pembeli</span>
          </label>

          <button
            type="submit"
            disabled={saving || uploadingImage}
            className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 cprep-btn-primary text-xs cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>
              {saving
                ? 'Menyimpan...'
                : editingId
                  ? 'Simpan Perubahan Produk'
                  : 'Simpan Produk Baru'}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
};
