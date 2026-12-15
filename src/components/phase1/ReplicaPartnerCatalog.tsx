'use client';

import { ArrowUpRight, PackageCheck } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import {
  formatProductCategoryLabel,
  formatRupiah,
  normalizeCategoryKey,
} from '../../lib/validators';
import type { Partner, Product } from '../../types/bsb';

interface ReplicaPartnerCatalogProps {
  products: Product[];
  partners: Partner[];
  onOrderProduct: (productId: string) => void;
}

const PARTNER_TYPE_LABEL: Record<Partner['partnerType'], string> = {
  replikasi_faspol: 'Mitra Replikasi FASPOL',
  riset: 'Lembaga Riset',
  pemerintah: 'Instansi Daerah',
  komunitas: 'Bank Sampah Jejaring',
};

export const ReplicaPartnerCatalog: React.FC<ReplicaPartnerCatalogProps> = ({
  products,
  partners,
  onOrderProduct,
}) => {
  const [filter, setFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const activeProducts = useMemo(
    () => products.filter((p) => p.isActive),
    [products],
  );

  const dynamicCategories = useMemo(() => {
    const map = new Map<string, { key: string; label: string; count: number }>();
    for (const p of activeProducts) {
      const key = normalizeCategoryKey(p.category);
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        map.set(key, {
          key,
          label: formatProductCategoryLabel(p.category),
          count: 1,
        });
      }
    }
    return Array.from(map.values());
  }, [activeProducts]);

  const effectiveFilter =
    filter === 'all' || dynamicCategories.some((c) => c.key === filter)
      ? filter
      : 'all';

  const filteredProducts = activeProducts.filter((p) => {
    if (
      effectiveFilter !== 'all' &&
      normalizeCategoryKey(p.category) !== effectiveFilter
    ) {
      return false;
    }
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      return (
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        formatProductCategoryLabel(p.category).toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <section
      id="katalog"
      className="py-16 border-b border-[var(--border)] bg-[var(--bg)]"
    >
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-6 mb-8">
          <div>
            <p className="font-ui text-xs uppercase tracking-[0.08em] font-semibold text-[var(--accent-text)] mb-2">
              [ 02 ] Hilirisasi &amp; Pengadaan Resmi
            </p>
            <h2 className="font-display text-3xl sm:text-5xl text-[var(--text-primary)] leading-[1.05] uppercase">
              Katalog Produk &amp; Mitra
            </h2>
            <p className="text-sm sm:text-base text-[var(--text-muted)] mt-3 max-w-2xl">
              Unit replika mesin FASPOL tersedia untuk pengadaan pemerintah daerah,
              BUMDes, dan TPS3R melalui e-Katalog LKPP beserta produk turunan BSB.
            </p>
          </div>

          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari jenis atau kategori produk..."
            className="w-full sm:w-72 px-3.5 py-2.5 ds-input"
          />
        </div>

        {/* Category Filter Chips */}
        <div className="mb-8 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`px-3 py-1.5 rounded-md font-ui text-xs uppercase tracking-[0.04em] border transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
              effectiveFilter === 'all'
                ? 'bg-[var(--accent)] text-[var(--on-accent)] border-[var(--accent)] font-bold'
                : 'bg-[var(--surface)] text-[var(--text-primary)] border-[var(--border)] hover:bg-[var(--surface-strong)] hover:border-[var(--accent)] font-semibold'
            }`}
          >
            Semua ({activeProducts.length})
          </button>
          {dynamicCategories.map((cat) => (
            <button
              key={cat.key}
              type="button"
              onClick={() => setFilter(cat.key)}
              className={`px-3 py-1.5 rounded-md font-ui text-xs uppercase tracking-[0.04em] border transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                effectiveFilter === cat.key
                  ? 'bg-[var(--accent)] text-[var(--on-accent)] border-[var(--accent)] font-bold'
                  : 'bg-[var(--surface)] text-[var(--text-primary)] border-[var(--border)] hover:bg-[var(--surface-strong)] hover:border-[var(--accent)] font-semibold'
              }`}
            >
              {cat.label} ({cat.count})
            </button>
          ))}
        </div>

        {/* Product Catalog Grid */}
        {filteredProducts.length === 0 ? (
          <div className="cprep-card p-10 text-center text-sm sm:text-base text-[var(--text-muted)]">
            Tidak ada produk pada kategori atau pencarian ini.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredProducts.map((product) => {
              const imgKey = `${product.id}:${product.imageUrl ?? ''}`;
              const hasFailedImg = !product.imageUrl || failedImages[imgKey];
              return (
                <article
                  key={product.id}
                  className="flex flex-col justify-between cprep-card overflow-hidden"
                >
                  <div>
                    <div className="relative aspect-[4/3] bg-[var(--surface-strong)] overflow-hidden border-b border-[var(--border)]">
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
                        <div className="w-full h-full flex flex-col items-center justify-center p-6 bg-[var(--surface-strong)] text-[var(--text-primary)]">
                          <PackageCheck className="w-8 h-8 mb-2 text-[var(--accent-text)]" />
                          <span className="font-ui text-xs font-bold uppercase text-center">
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
                            product.stock <= 0 ? 'ds-status-err' : 'ds-status-ok'
                          }`}
                        >
                          {product.stock <= 0
                            ? 'Stok Habis'
                            : `Stok ${product.stock} ${product.unit}`}
                        </span>
                      </div>
                      <h3 className="font-display text-lg sm:text-xl text-[var(--text-primary)] leading-tight">
                        {product.name}
                      </h3>
                      <p className="text-sm text-[var(--text-muted)] mt-2 leading-relaxed line-clamp-3">
                        {product.description}
                      </p>
                      {product.lkppInfo && (
                        <p className="mt-3 pt-3 border-t border-[var(--border)] font-ui text-xs text-[var(--text-secondary)]">
                          {product.lkppInfo}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="px-6 py-4 border-t border-[var(--border)] bg-[var(--surface-strong)]/60 flex items-center justify-between gap-3">
                    <div>
                      <span className="block font-ui text-[11px] uppercase font-medium text-[var(--text-muted)]">
                        Harga / {product.unit}
                      </span>
                      <span className="font-mono text-lg font-bold text-[var(--text-primary)] tabular-nums">
                        {formatRupiah(product.price)}
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={product.stock <= 0}
                      onClick={() => onOrderProduct(product.id)}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 cprep-btn-primary text-xs whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>{product.stock <= 0 ? 'Stok Habis' : 'Pesan'}</span>
                      {product.stock > 0 && <ArrowUpRight className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Partners & Replication Registry */}
        <div className="mt-16 pt-12 border-t border-[var(--border)]">
          <div className="mb-6">
            <h3 className="font-display text-2xl sm:text-3xl text-[var(--text-primary)] uppercase">
              Mitra Riset &amp; Replikasi FASPOL
            </h3>
            <p className="text-sm text-[var(--text-muted)] mt-1">
              Daftar kolaborator riset serta daerah/lembaga yang mengoperasikan unit
              replikasi teknologi Bank Sampah Banjarnegara.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {partners.map((partner) => (
              <div key={partner.id} className="p-5 cprep-surface-strong flex flex-col justify-between gap-2">
                <div>
                  <p className="font-ui text-xs uppercase font-semibold text-[var(--accent-text)]">
                    {PARTNER_TYPE_LABEL[partner.partnerType]} ·{' '}
                    <span className="font-mono tabular-nums">{partner.yearJoined}</span>
                  </p>
                  <h4 className="font-display text-base text-[var(--text-primary)] mt-1.5">
                    {partner.name}
                  </h4>
                  <p className="font-ui text-xs font-medium mt-1 text-[var(--text-secondary)] underline underline-offset-2">
                    {partner.region}
                  </p>
                </div>
                <p className="text-xs text-[var(--text-muted)] mt-2 pt-2 border-t border-[var(--border)] leading-relaxed">
                  {partner.capacityInfo}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
