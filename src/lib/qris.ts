import type { PaymentChannelSettings } from '../types/bsb';

function tlv(tag: string, value: string): string {
  const clean = value.trim();
  const len = String(clean.length).padStart(2, '0');
  return `${tag}${len}${clean}`;
}

export function crc16Ccitt(input: string): string {
  let crc = 0xffff;
  for (let i = 0; i < input.length; i += 1) {
    crc ^= (input.charCodeAt(i) & 0xff) << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

interface EmvTlvEntry {
  tag: string;
  value: string;
}

function parseEmvTlv(payload: string): EmvTlvEntry[] | null {
  if (!payload || !payload.startsWith('000201')) return null;
  const entries: EmvTlvEntry[] = [];
  let idx = 0;
  while (idx + 4 <= payload.length) {
    const tag = payload.slice(idx, idx + 2);
    const lenStr = payload.slice(idx + 2, idx + 4);
    if (!/^\d{2}$/.test(lenStr)) return null;
    const len = Number(lenStr);
    const start = idx + 4;
    const end = start + len;
    if (end > payload.length) return null;
    entries.push({ tag, value: payload.slice(start, end) });
    idx = end;
  }
  return idx === payload.length ? entries : null;
}

/**
 * Updates or injects EMVCo Tag 54 (Transaction Amount) + Tag 01 (Point of Initiation)
 * and recalculates Tag 63 (CRC16-CCITT) on standard QRIS strings.
 */
export function upsertEmvQrisAmount(payload: string, amount?: number): string {
  const entries = parseEmvTlv(payload.trim());
  if (!entries) return payload.trim();

  const cleanAmount =
    typeof amount === 'number' && Number.isFinite(amount) && amount > 0
      ? Math.round(amount)
      : 0;
  const hasAmount = cleanAmount > 0;

  const filtered = entries.filter((e) => e.tag !== '54' && e.tag !== '63');
  const nextEntries: EmvTlvEntry[] = [];
  let inserted54 = false;

  for (const entry of filtered) {
    if (entry.tag === '01') {
      nextEntries.push({ tag: '01', value: hasAmount ? '12' : '11' });
      continue;
    }
    if (hasAmount && !inserted54 && entry.tag > '54') {
      nextEntries.push({ tag: '54', value: String(cleanAmount) });
      inserted54 = true;
    }
    nextEntries.push(entry);
    if (hasAmount && !inserted54 && entry.tag === '53') {
      nextEntries.push({ tag: '54', value: String(cleanAmount) });
      inserted54 = true;
    }
  }

  if (hasAmount && !inserted54) {
    nextEntries.push({ tag: '54', value: String(cleanAmount) });
  }

  const body = `${nextEntries.map((e) => tlv(e.tag, e.value)).join('')}6304`;
  return `${body}${crc16Ccitt(body)}`;
}

export function buildTestQrisPayload(params: {
  merchantName: string;
  merchantCity: string;
  nmid: string;
  amount?: number;
}): string {
  const safeName = (params.merchantName.trim() || 'BSB KASILIB PETASOL').slice(0, 25);
  const safeCity = (params.merchantCity.trim() || 'BANJARNEGARA').slice(0, 15);
  const safeNmid = (params.nmid.trim() || 'ID1020260458912').slice(0, 24);
  const hasAmount =
    typeof params.amount === 'number' && Number.isFinite(params.amount) && params.amount > 0;

  const merchantAccountInfo = [
    tlv('00', 'ID.CO.QRIS.WWW'),
    tlv('01', '936009143000012345'),
    tlv('02', safeNmid),
    tlv('03', 'UMI'),
  ].join('');

  const additionalData = tlv('07', 'BSB01');

  const body = [
    tlv('00', '01'),
    tlv('01', hasAmount ? '12' : '11'),
    tlv('26', merchantAccountInfo),
    tlv('52', '5999'),
    tlv('53', '360'),
    hasAmount ? tlv('54', String(Math.round(params.amount!))) : '',
    tlv('58', 'ID'),
    tlv('59', safeName),
    tlv('60', safeCity),
    tlv('61', '53461'),
    tlv('62', additionalData),
    '6304',
  ].join('');

  return `${body}${crc16Ccitt(body)}`;
}

export function resolveEffectiveQrisPayload(
  config: Pick<
    PaymentChannelSettings,
    'qrisMerchantName' | 'qrisMerchantCity' | 'qrisNmid' | 'qrisPayload'
  >,
  amount?: number,
): string {
  const raw = config.qrisPayload?.trim();
  if (!raw) {
    return buildTestQrisPayload({
      merchantName: config.qrisMerchantName,
      merchantCity: config.qrisMerchantCity,
      nmid: config.qrisNmid,
      amount,
    });
  }
  return upsertEmvQrisAmount(raw, amount);
}
