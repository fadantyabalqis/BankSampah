'use client';

import { Bell, CheckCheck, ChevronRight } from 'lucide-react';
import React from 'react';
import type { FeatureActivityItem } from '../../lib/featureNotifications';

export interface NotificationFeatureGroup<K extends string> {
  key: K;
  label: string;
  items: FeatureActivityItem[];
}

interface FeatureNotificationStripProps<K extends string> {
  groups: NotificationFeatureGroup<K>[];
  totalUnreadCount: number;
  onSelectFeature: (featureKey: K) => void;
  onMarkAllInspected: () => void;
}

export function FeatureNotificationStrip<K extends string>({
  groups,
  totalUnreadCount,
  onSelectFeature,
  onMarkAllInspected,
}: FeatureNotificationStripProps<K>) {
  const activeGroups = groups.filter((g) => g.items.length > 0);
  if (totalUnreadCount === 0 || activeGroups.length === 0) {
    return null;
  }

  return (
    <section
      aria-label="Notifikasi aktivitas baru"
      className="p-4 sm:p-5 cprep-card-elevated bg-[var(--surface-strong)] space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Bell className="w-5 h-5 text-[var(--text-primary)] shrink-0" />
          <div className="min-w-0">
            <h2 className="font-display text-sm sm:text-base uppercase text-[var(--text-primary)]">
              Aktivitas Baru Belum Diperiksa (
              <span className="font-mono tabular-nums">{totalUnreadCount}</span>)
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Klik fitur di bawah untuk langsung memeriksa detail dan menghilangkan notifikasi.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onMarkAllInspected}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 font-ui text-xs cprep-btn-secondary cursor-pointer whitespace-nowrap shrink-0"
        >
          <CheckCheck className="w-3.5 h-3.5" />
          <span>Tandai Semua Diperiksa</span>
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {activeGroups.map((group) => {
          const latest = group.items[0];
          return (
            <button
              key={group.key}
              type="button"
              onClick={() => onSelectFeature(group.key)}
              className="group inline-flex items-center gap-2 px-3 py-2 bg-[var(--surface)] border-[3px] border-[var(--border)] hover:bg-[var(--surface-inverted)] hover:text-[var(--on-inverted)] text-left transition-colors cursor-pointer max-w-full"
            >
              <span className="px-1.5 py-0.5 bg-[var(--surface-inverted)] text-[var(--on-inverted)] group-hover:bg-[var(--on-inverted)] group-hover:text-[var(--surface-inverted)] font-ui text-[11px] font-bold uppercase tabular-nums shrink-0">
                {group.items.length} baru
              </span>
              <span className="font-ui text-xs font-bold uppercase whitespace-nowrap shrink-0">
                {group.label}
              </span>
              {latest?.label && (
                <span className="hidden sm:inline font-ui text-xs opacity-80 truncate max-w-[220px]">
                  / {latest.label}
                </span>
              )}
              <ChevronRight className="w-3.5 h-3.5 shrink-0" />
            </button>
          );
        })}
      </div>
    </section>
  );
}
