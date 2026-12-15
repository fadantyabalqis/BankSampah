'use client';

import { Check, Copy, Download, QrCode, RotateCcw } from 'lucide-react';
import QRCode from 'qrcode';
import React, { useEffect, useState } from 'react';
import { resolveEffectiveQrisPayload } from '../../lib/qris';
import { formatRupiah } from '../../lib/validators';
import type { PaymentChannelSettings } from '../../types/bsb';

interface QrisPreviewCardProps {
  config: PaymentChannelSettings;
  amount?: number;
  editableAmount?: boolean;
  onAmountChange?: (newAmount: number) => void;
  compact?: boolean;
  title?: string;
}

export const QrisPreviewCard: React.FC<QrisPreviewCardProps> = ({
  config,
  amount,
  editableAmount,
  onAmountChange,
  compact = false,
  title = 'QRIS Uji Coba BSB Kasilib',
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedNmid, setCopiedNmid] = useState(false);
  const [amountInputStr, setAmountInputStr] = useState<string>(
    typeof amount === 'number' && amount > 0 ? String(Math.round(amount)) : '',
  );

  const canEditAmount = editableAmount ?? (config.qrisAllowCustomAmount !== false);

  useEffect(() => {
    setAmountInputStr(
      typeof amount === 'number' && amount > 0 ? String(Math.round(amount)) : '',
    );
  }, [amount]);

  const numericAmount = canEditAmount
    ? Number(amountInputStr.replace(/[^0-9]/g, '')) || 0
    : typeof amount === 'number' && amount > 0
      ? Math.round(amount)
      : 0;

  const effectivePayload = resolveEffectiveQrisPayload(
    config,
    numericAmount > 0 ? numericAmount : undefined,
  );

  useEffect(() => {
    let active = true;
    if (config.qrisCustomImageUrl) {
      setQrDataUrl(config.qrisCustomImageUrl);
      return;
    }

    QRCode.toDataURL(effectivePayload, {
      width: compact ? 180 : 240,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#000000',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl('');
      });

    return () => {
      active = false;
    };
  }, [effectivePayload, config.qrisCustomImageUrl, compact]);

  const handleAmountInput = (raw: string) => {
    const digitsOnly = raw.replace(/[^0-9]/g, '');
    setAmountInputStr(digitsOnly);
    const parsed = digitsOnly ? Number(digitsOnly) : 0;
    onAmountChange?.(parsed);
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    const cleanMerchant = config.qrisMerchantName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    link.download = `qris-${cleanMerchant || 'bsb-kasilib'}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleCopyNmid = async () => {
    try {
      await navigator.clipboard.writeText(config.qrisNmid);
      setCopiedNmid(true);
      window.setTimeout(() => setCopiedNmid(false), 2000);
    } catch {
      // Clipboard may be restricted in non-HTTPS contexts
    }
  };

  return (
    <div className="p-4 bg-[var(--surface-strong)] border-[3px] border-[var(--border)] space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <QrCode className="w-4 h-4 text-[var(--text-primary)] shrink-0" />
          <span className="font-display text-xs uppercase tracking-wider text-[var(--text-primary)]">
            {title}
          </span>
        </div>
        <span className="px-2 py-0.5 ds-status-info text-[11px] font-ui font-semibold">
          QRIS UJI COBA
        </span>
      </div>

      <div
        className={`flex ${
          compact
            ? 'flex-col sm:flex-row items-center sm:items-start'
            : 'flex-col items-center text-center'
        } gap-4`}
      >
        {/* Keep crisp white quiet zone behind QR matrix for reliable camera scanning */}
        <div className="p-3 bg-[#ffffff] border-[3px] border-[#000000] shrink-0">
          {qrDataUrl ? (
            <img
              src={qrDataUrl}
              alt={`QRIS ${config.qrisMerchantName}`}
              className={compact ? 'w-32 h-32 object-contain' : 'w-44 h-44 object-contain'}
            />
          ) : (
            <div
              className={`${
                compact ? 'w-32 h-32' : 'w-44 h-44'
              } flex items-center justify-center text-xs font-ui text-[#000000]`}
            >
              Memuat QRIS...
            </div>
          )}
        </div>

        <div className={`flex-1 min-w-0 space-y-2 ${compact ? 'text-left w-full' : 'w-full'}`}>
          <div>
            <p className="font-display text-sm sm:text-base uppercase text-[var(--text-primary)] break-words">
              {config.qrisMerchantName}
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              Kota: <strong className="text-[var(--text-primary)]">{config.qrisMerchantCity}</strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="font-mono text-[var(--text-primary)] font-bold">
              NMID: {config.qrisNmid}
            </span>
            <button
              type="button"
              onClick={() => void handleCopyNmid()}
              className="inline-flex items-center gap-1 px-2 py-0.5 cprep-btn-glass text-[11px] cursor-pointer"
            >
              {copiedNmid ? (
                <>
                  <Check className="w-3 h-3 text-[var(--ok-text)]" />
                  <span>Tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="w-3 h-3" />
                  <span>Salin NMID</span>
                </>
              )}
            </button>
          </div>

          {canEditAmount ? (
            <div className="p-2.5 bg-[var(--surface)] border-[3px] border-[var(--border)] space-y-1.5 text-left">
              <div className="flex items-center justify-between gap-2">
                <label className="font-display text-xs uppercase tracking-wider text-[var(--text-primary)]">
                  Nominal QRIS (Rp) — Isi Sendiri
                </label>
                {numericAmount > 0 && (
                  <button
                    type="button"
                    onClick={() => handleAmountInput('')}
                    className="inline-flex items-center gap-1 font-ui text-[11px] text-[var(--link)] underline cursor-pointer"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Kosongkan</span>
                  </button>
                )}
              </div>
              <input
                type="number"
                min={0}
                step={500}
                value={amountInputStr}
                onChange={(e) => handleAmountInput(e.target.value)}
                placeholder="Ketik nominal transaksi (Rp)..."
                className="w-full px-3 py-1.5 text-sm font-mono font-bold tabular-nums ds-input"
              />
              <p className="text-[11px] font-mono tabular-nums text-[var(--text-primary)] font-semibold">
                {numericAmount > 0
                  ? `Nominal tersemat pada kode QR: ${formatRupiah(numericAmount)}`
                  : 'Mode QRIS terbuka: nominal dapat diisi sendiri saat pembayaran.'}
              </p>
            </div>
          ) : (
            numericAmount > 0 && (
              <p className="font-mono text-sm font-bold text-[var(--text-primary)] tabular-nums pt-0.5">
                Nominal Tagihan: {formatRupiah(numericAmount)}
              </p>
            )
          )}

          {config.qrisNotes && (
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              {config.qrisNotes}
            </p>
          )}

          <div className="pt-0.5">
            <button
              type="button"
              disabled={!qrDataUrl}
              onClick={handleDownloadQr}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 cprep-btn-glass text-xs cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh Gambar QRIS (PNG)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
