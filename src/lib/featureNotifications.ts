'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export const SEEN_FEATURES_STORAGE_PREFIX = 'bsb_seen_features_v1_';

export interface FeatureActivityItem {
  token: string;
  label: string;
  detail?: string;
  initialUnread?: boolean;
}

export type FeatureActivitiesMap<K extends string> = Partial<
  Record<K, FeatureActivityItem[]>
>;

type SeenTokensMap = Record<string, string[]>;

function getStorageKey(scopeKey: string): string {
  return `${SEEN_FEATURES_STORAGE_PREFIX}${scopeKey}`;
}

function readSeenTokens(scopeKey: string): SeenTokensMap | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(getStorageKey(scopeKey));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as SeenTokensMap;
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

function writeSeenTokens(scopeKey: string, seen: SeenTokensMap): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getStorageKey(scopeKey), JSON.stringify(seen));
  } catch {
    // Ignore storage write errors
  }
}

export function clearAllFeatureNotificationsStorage(): void {
  if (typeof window === 'undefined') return;
  try {
    const toRemove: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith(SEEN_FEATURES_STORAGE_PREFIX)) {
        toRemove.push(k);
      }
    }
    for (const k of toRemove) {
      window.localStorage.removeItem(k);
    }
  } catch {
    // Ignore storage clear errors
  }
}

export function useFeatureNotifications<K extends string>(
  scopeKey: string,
  activeTab: K,
  activitiesByFeature: FeatureActivitiesMap<K>,
  ready: boolean,
) {
  const [seenMap, setSeenMap] = useState<SeenTokensMap | null>(null);
  const loadedScopeRef = useRef<string | null>(null);

  // Initialize or load per-user seen tokens once data is ready
  useEffect(() => {
    if (!ready || !scopeKey) return;

    const existing = readSeenTokens(scopeKey);
    if (existing !== null) {
      if (loadedScopeRef.current !== scopeKey || seenMap === null) {
        loadedScopeRef.current = scopeKey;
        setSeenMap(existing);
      }
      return;
    }

    // First time this user opens this portal: mark non-actionable baseline items and active tab as seen,
    // leaving initial pending/actionable items as unread notifications so they are easy to notice.
    const initialSeen: SeenTokensMap = {};
    (Object.keys(activitiesByFeature) as K[]).forEach((featureKey) => {
      const items = activitiesByFeature[featureKey] ?? [];
      initialSeen[featureKey] = items
        .filter((item) => featureKey === activeTab || !item.initialUnread)
        .map((item) => item.token);
    });
    writeSeenTokens(scopeKey, initialSeen);
    loadedScopeRef.current = scopeKey;
    setSeenMap(initialSeen);
  }, [ready, scopeKey, activeTab, activitiesByFeature, seenMap]);

  useEffect(() => {
    if (!ready || !scopeKey || typeof window === 'undefined') return;
    const syncStorage = () => {
      const stored = readSeenTokens(scopeKey);
      if (stored === null) {
        setSeenMap(null);
      } else {
        setSeenMap(stored);
      }
    };
    const handleStorage = (ev: StorageEvent) => {
      if (ev.key === null || ev.key === getStorageKey(scopeKey)) {
        syncStorage();
      }
    };
    window.addEventListener('bsb-mock-store-updated', syncStorage);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('bsb-mock-store-updated', syncStorage);
      window.removeEventListener('storage', handleStorage);
    };
  }, [ready, scopeKey]);

  // Automatically mark the currently inspected tab as seen whenever new items arrive on it
  useEffect(() => {
    if (!ready || !scopeKey || seenMap === null) return;
    const currentItems = activitiesByFeature[activeTab] ?? [];
    if (currentItems.length === 0) return;

    const existingSet = new Set(seenMap[activeTab] ?? []);
    const hasUnseen = currentItems.some((item) => !existingSet.has(item.token));
    if (!hasUnseen) return;

    const nextTokens = Array.from(
      new Set([
        ...(seenMap[activeTab] ?? []),
        ...currentItems.map((i) => i.token),
      ]),
    );
    const nextMap: SeenTokensMap = { ...seenMap, [activeTab]: nextTokens };
    writeSeenTokens(scopeKey, nextMap);
    setSeenMap(nextMap);
  }, [ready, scopeKey, activeTab, activitiesByFeature, seenMap]);

  const markFeatureInspected = useCallback(
    (featureKey: K) => {
      if (!scopeKey) return;
      const currentItems = activitiesByFeature[featureKey] ?? [];
      setSeenMap((prev) => {
        const base = prev ?? readSeenTokens(scopeKey) ?? {};
        const nextTokens = Array.from(
          new Set([
            ...(base[featureKey] ?? []),
            ...currentItems.map((i) => i.token),
          ]),
        );
        const nextMap: SeenTokensMap = { ...base, [featureKey]: nextTokens };
        writeSeenTokens(scopeKey, nextMap);
        return nextMap;
      });
    },
    [scopeKey, activitiesByFeature],
  );

  const markAllInspected = useCallback(() => {
    if (!scopeKey) return;
    setSeenMap((prev) => {
      const base = prev ?? readSeenTokens(scopeKey) ?? {};
      const nextMap: SeenTokensMap = { ...base };
      (Object.keys(activitiesByFeature) as K[]).forEach((featureKey) => {
        const items = activitiesByFeature[featureKey] ?? [];
        nextMap[featureKey] = Array.from(
          new Set([
            ...(base[featureKey] ?? []),
            ...items.map((i) => i.token),
          ]),
        );
      });
      writeSeenTokens(scopeKey, nextMap);
      return nextMap;
    });
  }, [scopeKey, activitiesByFeature]);

  const unreadByFeature = useMemo(() => {
    const result = {} as Record<K, FeatureActivityItem[]>;
    if (!seenMap) return result;

    (Object.keys(activitiesByFeature) as K[]).forEach((featureKey) => {
      if (featureKey === activeTab) {
        result[featureKey] = [];
        return;
      }
      const seenSet = new Set(seenMap[featureKey] ?? []);
      const items = activitiesByFeature[featureKey] ?? [];
      result[featureKey] = items.filter((item) => !seenSet.has(item.token));
    });
    return result;
  }, [activitiesByFeature, seenMap, activeTab]);

  const totalUnreadCount = useMemo(() => {
    return (Object.keys(unreadByFeature) as K[]).reduce(
      (sum, key) => sum + (unreadByFeature[key]?.length ?? 0),
      0,
    );
  }, [unreadByFeature]);

  return {
    unreadByFeature,
    totalUnreadCount,
    markFeatureInspected,
    markAllInspected,
  };
}
