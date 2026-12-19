import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Check, Copy, Download } from 'lucide-react';

interface QrCodeDisplayProps {
  payload: string;
  handoverCode: string;
  itemTitle: string;
  size?: number;
}

export const QrCodeDisplay: React.FC<QrCodeDisplayProps> = ({
  payload,
  handoverCode,
  itemTitle,
  size = 192,
}) => {
  const [dataUrl, setDataUrl] = useState<string>('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    QRCode.toDataURL(payload, {
      width: size * 2,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#101828',
        light: '#FFFFFF',
      },
    })
      .then((url) => {
        if (!cancelled) setDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [payload, size]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(handoverCode);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored cleanly
    }
  };

  const handleDownload = () => {
    if (!dataUrl) return;
    const link = document.createElement('a');
    link.href = dataUrl;
    const slug = itemTitle
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 32);
    link.download = `claim-check-pass-${slug || 'handover'}.png`;
    link.click();
  };

  return (
    <div className="flex flex-col items-center">
      <div className="p-3 bg-white border border-line rounded-lg">
        {dataUrl ? (
          <img
            src={dataUrl}
            alt={`Handover QR code for ${itemTitle}`}
            width={size}
            height={size}
            className="block rounded-sm"
          />
        ) : (
          <div
            style={{ width: size, height: size }}
            className="flex items-center justify-center bg-surface-subtle text-xs text-ink-muted"
          >
            Generating pass...
          </div>
        )}
      </div>

      <div className="mt-4 text-center">
        <p className="text-xs text-ink-muted">6-digit handover code</p>
        <p className="mt-1 font-mono text-2xl font-semibold tracking-[0.18em] text-ink tabular-nums">
          {handoverCode}
        </p>
      </div>

      <div className="mt-4 flex items-center gap-2">
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-ink bg-white border border-line rounded-md hover:bg-surface-subtle transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-accent" /> : <Copy className="w-3.5 h-3.5" />}
          {copied ? 'Copied code' : 'Copy code'}
        </button>
        <button
          type="button"
          onClick={handleDownload}
          disabled={!dataUrl}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-ink bg-white border border-line rounded-md hover:bg-surface-subtle disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          Save QR PNG
        </button>
      </div>
    </div>
  );
};
