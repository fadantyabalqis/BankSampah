'use client';

import { Plus, ShoppingBag } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import {
  formatProductCategoryLabel,
  formatRupiah,
  normalizeCategoryKey,
} from '../../lib/validators';
import type { Product } from '../../types/bsb';

interface ProductCatalogProps {
  products: Product[];
  onAddToCart: (product: Product) => void;
}

type SortOption = 'default' | 'price_asc' | 'price_desc' | 'stock_desc';

export const ProductCatalog: React.FC<ProductCatalogProps> = ({
  products,
  onAddToCart,
}) => {
  const [category, setCategory] = useState<string>('all');
  const [productTypeFilter, setProductTypeFilter] = useState<string>('all');
  const [stockFilter, setStockFilter] = useState<'all' | 'ready'>('all');
  const [sortBy, setSortBy] = useState<SortOption>('default');
  const [search, setSearch] = useState('');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [addedFeedbackId, setAddedFeedbackId] = useState<string | null>(null);

  const activeProducts = useMemo(
    () => products.filter((p) => p.isActive),
    [products],
  );

  const categoryTabs = useMemo(() => {
    const counts = new Map<string, { key: string; label: string; count: number }>();
    for (const p of activeProducts) {
      const key = normalizeCategoryKey(p.category);
      const existing = counts.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        counts.set(key, {
          key,
          label: formatProductCategoryLabel(p.category),
          count: 1,
        });
      }
    }
    return Array.from(counts.values());
  }, [activeProducts]);

  const effectiveCategory =
    category === 'all' || categoryTabs.some((c) => c.key === category)
      ? category
      : 'all';

  const productTypesInCategory = useMemo(() => {
    const pool =
      effectiveCategory === 'all'
        ? activeProducts
        : activeProducts.filter(
            (p) => normalizeCategoryKey(p.category) === effectiveCategory,
          );
    const seen = new Set<string>();
    const options: string[] = [];
    for (const p of pool) {
      const unitClean = p.unit.trim();
      if (unitClean && !seen.has(unitClean.toLowerCase())) {
        seen.add(unitClean.toLowerCase());
        options.push(unitClean);
      }
    }
    return options;
  }, [activeProducts, effectiveCategory]);

  const effectiveTypeFilter =
    productTypeFilter === 'all' ||
    productTypesInCategory.some(
      (u) => u.toLowerCase() === productTypeFilter.toLowerCase(),
    )
      ? productTypeFilter
      : 'all';

  const visibleProducts = useMemo(() => {
    const filtered = activeProducts.filter((p) => {
      if (
        effectiveCategory !== 'all' &&
        normalizeCategoryKey(p.category) !== effectiveCategory
      ) {
        return false;
      }
      if (
        effectiveTypeFilter !== 'all' &&
        p.unit.trim().toLowerCase() !== effectiveTypeFilter.toLowerCase()
      ) {
        return false;
      }
      if (stockFilter === 'ready' && p.stock <= 0) {
        return false;
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const catLabel = formatProductCategoryLabel(p.category).toLowerCase();
        if (
          !p.name.toLowerCase().includes(q) &&
          !p.description.toLowerCase().includes(q) &&
          !catLabel.includes(q) &&
          !p.unit.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });

    if (sortBy === 'price_asc') {
      return [...filtered].sort((a, b) => a.price - b.price);
    }
    if (sortBy === 'price_desc') {
      return [...filtered].sort((a, b) => b.price - a.price);
    }
    if (sortBy === 'stock_desc') {
      return [...filtered].sort((a, b) => b.stock - a.stock);
    }
    return filtered;
  }, [
    activeProducts,
    effectiveCategory,
    effectiveTypeFilter,
    stockFilter,
    search,
    sortBy,
  ]);

  const handleAdd = (product: Product) => {
    onAddToCart(product);
    setAddedFeedbackId(product.id);
    window.setTimeout(() => {
      setAddedFeedbackId((prev) => (prev === product.id ? null : prev));
    }, 1200);
  };

  return (
    <div className="space-y-6">
      <div className="cprep-card p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          {/* Dynamic Category Filter Chips */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setCategory('all');
                setProductTypeFilter('all');
              }}
              className={`px-3 py-1.5 rounded-md font-ui text-xs uppercase tracking-[0.04em] border transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                effectiveCategory === 'all'
                  ? 'bg-[var(--surface-inverted)] text-[var(--on-inverted)] border-[var(--surface-inverted)] font-bold'
                  : 'bg-[var(--surface)] text-[var(--text-primary)] border-[var(--border)] hover:bg-[var(--surface-strong)] font-semibold'
              }`}
            >
              Semua ({activeProducts.length})
            </button>
            {categoryTabs.map((cat) => (
              <button
                key={cat.key}
                type="button"
                onClick={() => {
                  setCategory(cat.key);
                  setProductTypeFilter('all');
                }}
                className={`px-3 py-1.5 rounded-md font-ui text-xs uppercase tracking-[0.04em] border transition-colors cursor-pointer whitespace-nowrap shrink-0 tabular-nums ${
                  effectiveCategory === cat.key
                    ? 'bg-[var(--surface-inverted)] text-[var(--on-inverted)] border-[var(--surface-inverted)] font-bold'
                    : 'bg-[var(--surface)] text-[var(--text-primary)] border-[var(--border)] hover:bg-[var(--surface-strong)] font-semibold'
                }`}
              >
                {cat.label} ({cat.count})
              </button>
            ))}
          </div>

          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama / kategori / satuan..."
            className="w-full sm:w-64 ds-input px-3.5 py-2 text-xs"
          />
        </div>

        {/* Secondary Filter Bar: Jenis/Satuan, Ketersediaan Stok & Urutan */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t-2 border-[var(--border)]">
          <div className="flex flex-wrap items-center gap-2">
            <label
              htmlFor="cat-type-filter"
              className="font-ui text-xs uppercase font-semibold text-[var(--text-primary)]"
            >
              Satuan:
            </label>
            <select
              id="cat-type-filter"
              value={effectiveTypeFilter}
              onChange={(e) => setProductTypeFilter(e.target.value)}
              className="ds-input px-3 py-1.5 text-xs cursor-pointer"
            >
              <option value="all">Semua Jenis Satuan</option>
              {productTypesInCategory.map((u) => (
                <option key={u} value={u}>
                  Per {u}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() =>
                setStockFilter((prev) => (prev === 'all' ? 'ready' : 'all'))
              }
              className={`px-3 py-1.5 rounded-md font-ui text-xs uppercase tracking-[0.04em] border transition-colors cursor-pointer whitespace-nowrap ${
                stockFilter === 'ready'
                  ? 'bg-[var(--surface-inverted)] text-[var(--on-inverted)] border-[var(--surface-inverted)] font-bold'
                  : 'bg-[var(--surface)] text-[var(--text-primary)] border-[var(--border)] hover:bg-[var(--surface-strong)] font-semibold'
              }`}
            >
              {stockFilter === 'ready' ? 'Hanya Stok Tersedia' : 'Semua Status Stok'}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="cat-sort"
              className="font-ui text-xs uppercase font-semibold text-[var(--text-primary)]"
            >
              Urutkan:
            </label>
            <select
              id="cat-sort"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="ds-input px-3 py-1.5 text-xs cursor-pointer"
            >
              <option value="default">Bawaan Katalog</option>
              <option value="price_asc">Harga Terendah</option>
              <option value="price_desc">Harga Tertinggi</option>
              <option value="stock_desc">Stok Terbanyak</option>
            </select>
          </div>
        </div>
      </div>

      {visibleProducts.length === 0 ? (
        <div className="p-10 text-center cprep-card text-sm text-[var(--text-muted)] space-y-3">
          <p>Tidak ada produk yang cocok dengan filter atau pencarian Anda.</p>
          <button
            type="button"
            onClick={() => {
              setCategory('all');
              setProductTypeFilter('all');
              setStockFilter('all');
              setSearch('');
            }}
            className="px-4 py-2 text-xs cprep-btn-secondary cursor-pointer"
          >
            Reset Semua Filter
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {visibleProducts.map((product) => {
            const outOfStock = product.stock <= 0;
            const imgKey = `${product.id}:${product.imageUrl ?? ''}`;
            const hasFailedImg = !product.imageUrl || failedImages[imgKey];
            const isAdded = addedFeedbackId === product.id;

            return (
              <article
                key={product.id}
                className="flex flex-col justify-between cprep-card overflow-hidden"
              >
                <div>
                  <div className="relative aspect-[4/3] bg-[var(--surface-strong)] overflow-hidden border-b-[3px] border-[var(--border)]">
                    {!hasFailedImg ? (
                      <img
                        src={product.imageUrl}
                        alt={product.name}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({ ...prev, [imgKey]: true }))
                        }
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center p-6 text-[var(--text-primary)]">
                        <ShoppingBag className="w-8 h-8 mb-2" />
                        <span className="font-display text-lg uppercase text-center">
                          {product.name}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="p-6">
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                      <span className="font-ui text-xs uppercase font-bold text-[var(--accent-text)]">
                        {formatProductCategoryLabel(product.category)}
                      </span>
                      <span
                        className={`px-2 py-0.5 font-ui font-semibold text-[11px] uppercase tracking-[0.04em] tabular-nums ${
                          outOfStock ? 'ds-status-err' : 'ds-status-ok'
                        }`}
                      >
                        {outOfStock
                          ? 'Stok Habis'
                          : `Stok ${product.stock} ${product.unit}`}
                      </span>
                    </div>
                    <h3 className="font-display text-lg uppercase text-[var(--text-primary)] leading-tight">
                      {product.name}
                    </h3>
                    <p className="text-xs text-[var(--text-muted)] mt-2 leading-relaxed line-clamp-3">
                      {product.description}
                    </p>
                  </div>
                </div>

                <div className="px-6 py-4 border-t-[3px] border-[var(--border)] bg-[var(--surface-strong)] flex items-center justify-between gap-3">
                  <div>
                    <span className="block font-ui text-[11px] uppercase font-medium text-[var(--text-muted)]">
                      Per {product.unit}
                    </span>
                    <span className="font-mono text-base font-bold text-[var(--text-primary)] tabular-nums">
                      {formatRupiah(product.price)}
                    </span>
                  </div>

                  <button
                    type="button"
                    disabled={outOfStock}
                    onClick={() => handleAdd(product)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs whitespace-nowrap shrink-0 cursor-pointer ${
                      isAdded ? 'cprep-btn-secondary' : 'cprep-btn-primary'
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{isAdded ? 'Ditambahkan' : 'Tambah'}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
