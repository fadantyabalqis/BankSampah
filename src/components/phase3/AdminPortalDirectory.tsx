'use client';

import { Building2, Home, MapPin, Phone, ShieldCheck, ShoppingBag, Users, Wallet } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import type { Partner, UserProfile, UserRole } from '../../types/bsb';

interface AdminPortalDirectoryProps {
  users: UserProfile[];
  partners: Partner[];
  workersCount?: number;
  pendingWorkersCount?: number;
  onOpenWorkersTab?: () => void;
}

const ROLE_LABEL: Record<UserRole, { label: string; cls: string }> = {
  perumahan: { label: 'Unit Perumahan / BSU', cls: 'ds-status-ok' },
  pembeli: { label: 'Pembeli / Poktan', cls: 'ds-status-info' },
  admin: { label: 'Admin BSB', cls: 'ds-status-warn' },
  sekretaris: { label: 'Sekretaris BSB', cls: 'ds-status-warn' },
};

const PARTNER_TYPE_LABEL: Record<Partner['partnerType'], string> = {
  replikasi_faspol: 'Mitra Replikasi FASPOL',
  riset: 'Lembaga Riset',
  pemerintah: 'Instansi Daerah',
  komunitas: 'Bank Sampah Jejaring',
};

export const AdminPortalDirectory: React.FC<AdminPortalDirectoryProps> = ({
  users,
  partners,
  workersCount,
  pendingWorkersCount = 0,
  onOpenWorkersTab,
}) => {
  const [roleFilter, setRoleFilter] = useState<'all' | 'perumahan' | 'pembeli' | 'staff'>('all');
  const [search, setSearch] = useState('');

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (roleFilter === 'perumahan' && u.role !== 'perumahan') return false;
      if (roleFilter === 'pembeli' && u.role !== 'pembeli') return false;
      if (roleFilter === 'staff' && u.role !== 'admin' && u.role !== 'sekretaris') return false;
      if (q) {
        return (
          u.displayName.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          (u.address ?? '').toLowerCase().includes(q) ||
          (u.phone ?? '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [users, roleFilter, search]);

  const housingCount = users.filter((u) => u.role === 'perumahan').length;
  const buyerCount = users.filter((u) => u.role === 'pembeli').length;
  const staffCount = users.filter((u) => u.role === 'admin' || u.role === 'sekretaris').length;

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="cprep-card p-5">
          <p className="text-xs text-[var(--text-muted)]">Unit Perumahan / BSU</p>
          <p className="font-mono text-2xl font-bold text-[var(--ok-text)] tabular-nums mt-1">
            {housingCount}
          </p>
        </div>
        <div className="cprep-card p-5">
          <p className="text-xs text-[var(--text-muted)]">Pembeli / Poktan Terdaftar</p>
          <p className="font-mono text-2xl font-bold text-[var(--accent-text)] tabular-nums mt-1">
            {buyerCount}
          </p>
        </div>
        <div className="cprep-card p-5">
          <p className="text-xs text-[var(--text-muted)]">Staf Admin &amp; Sekretaris</p>
          <p className="font-mono text-2xl font-bold text-[var(--text-primary)] tabular-nums mt-1">
            {staffCount}
          </p>
        </div>
        <div className="cprep-card p-5">
          <p className="text-xs text-[var(--text-muted)]">Mitra Riset &amp; Replikasi</p>
          <p className="font-mono text-2xl font-bold text-[var(--text-primary)] tabular-nums mt-1">
            {partners.length}
          </p>
        </div>
      </div>

      {onOpenWorkersTab && (
        <div className="cprep-card p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-0.5">
            <p className="font-display text-sm font-bold uppercase text-[var(--text-primary)]">
              Data Pekerja &amp; Kru Operasional BSB ({workersCount ?? 0} Orang)
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              Kelola biodata pekerja, verifikasi pengisian form mandiri tanpa login, dan salin tautan formulir.
              {pendingWorkersCount > 0 && (
                <strong className="ml-1 text-[var(--warn-text)]">
                  ({pendingWorkersCount} data baru menunggu verifikasi)
                </strong>
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenWorkersTab}
            className="px-4 py-2 cprep-btn-secondary text-xs font-bold cursor-pointer whitespace-nowrap"
          >
            Buka Menu Data Pekerja →
          </button>
        </div>
      )}

      {/* Registered Portal Users Directory */}
      <div className="cprep-card overflow-hidden">
        <div className="px-6 py-4 border-b-[3px] border-[var(--border)] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-[var(--text-primary)] shrink-0" />
            <div>
              <h2 className="font-display text-lg font-bold uppercase text-[var(--text-primary)]">
                Direktori Akun Nasabah BSU, Pembeli &amp; Staf
              </h2>
              <p className="text-xs text-[var(--text-muted)] mt-0.5">
                Memantau kontak WhatsApp, alamat pengiriman/penjemputan, dan rekening tujuan insentif unit.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, email, atau alamat..."
              className="ds-input px-3 py-1.5 text-xs w-full sm:w-56"
            />
            <div className="grid grid-cols-2 sm:flex sm:flex-wrap w-full sm:w-auto rounded-md overflow-hidden border border-[var(--border)] bg-[var(--border)] gap-px">
              {(
                [
                  { id: 'all', label: `Semua (${users.length})` },
                  { id: 'perumahan', label: `Perumahan (${housingCount})` },
                  { id: 'pembeli', label: `Pembeli (${buyerCount})` },
                  { id: 'staff', label: `Staf (${staffCount})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setRoleFilter(tab.id)}
                  className={`px-3 py-1.5 font-ui text-xs font-semibold uppercase tracking-wide cursor-pointer text-center whitespace-nowrap transition-colors ${
                    roleFilter === tab.id
                      ? 'bg-[var(--surface-inverted)] text-[var(--on-inverted)]'
                      : 'bg-[var(--surface)] text-[var(--text-primary)] hover:bg-[var(--surface-inverted)] hover:text-[var(--on-inverted)]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredUsers.length === 0 ? (
          <div className="p-8 text-center text-sm text-[var(--text-muted)]">
            Tidak ada akun portal yang cocok dengan filter atau pencarian ini.
          </div>
        ) : (
          <div className="divide-y-[2px] divide-[var(--border)]">
            {filteredUsers.map((u) => {
              const badge = ROLE_LABEL[u.role];
              return (
                <div
                  key={u.uid}
                  className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[var(--surface-hover)] transition-colors"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className={`px-2.5 py-0.5 text-[11px] font-ui font-semibold uppercase tracking-wide ${badge.cls}`}>
                        {badge.label}
                      </span>
                      <span className="font-ui text-xs text-[var(--text-muted)]">
                        {u.email}
                      </span>
                    </div>
                    <h3 className="font-display text-base font-bold text-[var(--text-primary)] flex items-center gap-2">
                      {u.role === 'perumahan' ? (
                        <Home className="w-4 h-4 text-[var(--ok-text)] shrink-0" />
                      ) : u.role === 'pembeli' ? (
                        <ShoppingBag className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
                      ) : (
                        <ShieldCheck className="w-4 h-4 text-[var(--warn-text)] shrink-0" />
                      )}
                      <span>{u.displayName}</span>
                    </h3>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--text-muted)]">
                      {u.phone && (
                        <span className="inline-flex items-center gap-1 font-mono text-[var(--text-primary)]">
                          <Phone className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                          {u.phone}
                        </span>
                      )}
                      {u.address && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                          {u.address}
                        </span>
                      )}
                    </div>
                  </div>

                  {u.bankAccountInfo && (
                    <div className="px-3.5 py-2.5 cprep-surface-strong text-xs shrink-0 md:max-w-xs">
                      <span className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                        <Wallet className="w-3.5 h-3.5 text-[var(--accent-text)]" />
                        Rekening / E-Wallet Unit
                      </span>
                      <span className="block text-[var(--text-muted)] mt-0.5 font-ui tabular-nums">
                        {u.bankAccountInfo}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Mitra Riset & Replikasi FASPOL */}
      <div className="cprep-card p-6 space-y-4">
        <div>
          <h3 className="font-display text-lg font-bold uppercase text-[var(--text-primary)]">
            Jejaring Mitra Riset &amp; Replikasi Teknologi FASPOL
          </h3>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            Daftar mitra aktif yang ditampilkan di halaman katalog publik BSB Kasilib.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {partners.map((partner) => (
            <div key={partner.id} className="p-4 cprep-surface-strong space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs text-[var(--text-muted)]">
                <span>
                  {PARTNER_TYPE_LABEL[partner.partnerType]} · {partner.yearJoined}
                </span>
                <Building2 className="w-4 h-4 text-[var(--accent-text)] shrink-0" />
              </div>
              <h4 className="font-display text-sm font-bold text-[var(--text-primary)]">
                {partner.name}
              </h4>
              <p className="text-xs text-[var(--accent-text)]">{partner.region}</p>
              <p className="text-xs text-[var(--text-muted)] leading-relaxed">
                {partner.capacityInfo}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
