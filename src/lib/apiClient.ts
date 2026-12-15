'use client';

import type { VisitBooking } from '../types/bsb';
import type { PublicVisitLookupResult } from './localMockStore';

export type { PublicVisitLookupResult, VerifyHousingDepositInput } from './localMockStore';

/**
 * Token sesi disimpan HANYA di memori JS/React (bukan localStorage/sessionStorage).
 */
let inMemoryBearerToken: string | null = null;

export function setInMemorySessionToken(token: string | null): void {
  inMemoryBearerToken = token && token.trim() ? token.trim() : null;
}

export function getInMemorySessionToken(): string | null {
  return inMemoryBearerToken;
}

export function getInMemoryAuthHeaders(
  extra: Record<string, string> = {},
): Record<string, string> {
  if (!inMemoryBearerToken) {
    return { ...extra };
  }
  return {
    ...extra,
    Authorization: `Bearer ${inMemoryBearerToken}`,
  };
}

export async function apiRequest<T>(
  url: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = getInMemoryAuthHeaders({
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) ?? {}),
  });

  const res = await fetch(url, {
    ...options,
    headers,
    cache: 'no-store',
  });

  const data = (await res.json().catch(() => ({}))) as T & {
    ok?: boolean;
    error?: string;
  };

  if (!res.ok || data.ok === false) {
    throw new Error(
      data.error ?? `Permintaan server gagal (HTTP ${res.status}).`,
    );
  }
  return data;
}

/**
 * Mengajukan jadwal kunjungan publik tanpa login ke server database BSB.
 */
export async function submitVisitBooking(
  payload: Omit<VisitBooking, 'id' | 'status' | 'createdAt' | 'updatedAt'>,
): Promise<VisitBooking> {
  const res = await apiRequest<{ ok: true; visit: VisitBooking }>(
    '/api/public/visits',
    {
      method: 'POST',
      body: JSON.stringify(payload),
    },
  );
  return res.visit;
}

/**
 * Mengecek status persetujuan pengajuan kunjungan berdasarkan kode tiket BSB-VIS-*.
 */
export async function lookupVisitTicket(
  ticketCode: string,
): Promise<PublicVisitLookupResult | null> {
  const clean = ticketCode.trim().toUpperCase();
  if (!clean) return null;
  const res = await fetch(
    `/api/public/visits/lookup?ticketCode=${encodeURIComponent(clean)}`,
    { cache: 'no-store' },
  );
  if (res.status === 404) return null;
  const data = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    result?: PublicVisitLookupResult;
    error?: string;
  };
  if (!res.ok || !data.ok || !data.result) {
    throw new Error(data.error ?? 'Gagal memeriksa status tiket kunjungan.');
  }
  return data.result;
}
