import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Download } from 'lucide-react';

interface QrPassProps {
  bookingId: string;
  pickupCode: string;
  title: string;
  compact?: boolean;
}

export function QrPass({ bookingId, pickupCode, title, compact = false }: QrPassProps) {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    const payload = `HARVESTSHARE|${pickupCode}|${bookingId}`;
    QRCode.toDataURL(payload, {
      width: compact ? 132 : 200,
      margin: 1,
      color: {
        dark: '#214530',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [bookingId, pickupCode, compact]);

  if (!dataUrl) return null;

  return (
    <div className={`qr-pass${compact ? ' qr-pass-compact' : ''}`}>
      <img
        src={dataUrl}
        alt={`QR pickup pass for ${title}, code ${pickupCode}`}
        className="qr-pass-img"
      />
      {!compact && (
        <a
          href={dataUrl}
          download={`harvestshare-${pickupCode}.png`}
          className="btn btn-secondary btn-sm"
          style={{ marginBlockStart: '0.6rem' }}
        >
          <Download size={14} aria-hidden="true" />
          Save QR pass
        </a>
      )}
    </div>
  );
}
