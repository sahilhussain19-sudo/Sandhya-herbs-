import React from 'react';
import { QRCodeSVG } from 'qrcode.react';

interface DepositQrCardProps {
  upiId: string;
  accountName: string;
  depositQrUrl?: string;
  amount?: number;
  size?: number;
  className?: string;
}

export const buildUpiPayUri = (upiId: string, accountName: string, amount?: number): string => {
  const pa = (upiId || 'sandhyaherbs@sbi').trim();
  const pn = (accountName || 'Sandhya Herbs Wellness Centre').trim();
  const base = `upi://pay?pa=${encodeURIComponent(pa)}&pn=${encodeURIComponent(pn)}&cu=INR`;
  if (amount && Number.isFinite(amount) && amount > 0) {
    return `${base}&am=${Math.round(amount)}`;
  }
  return base;
};

const SAFE_QR_SRC_RE = /^(\/(?!\/)|https?:\/\/|data:image\/(png|jpeg|jpg|webp|gif);base64,)/i;

export const DepositQrCard: React.FC<DepositQrCardProps> = ({
  upiId,
  accountName,
  depositQrUrl,
  amount,
  size = 128,
  className = '',
}) => {
  const trimmedQr = typeof depositQrUrl === 'string' ? depositQrUrl.trim() : '';
  const hasCustomQr = Boolean(trimmedQr && SAFE_QR_SRC_RE.test(trimmedQr));
  const upiUri = buildUpiPayUri(upiId, accountName, amount);

  return (
    <div
      className={`inline-flex flex-col items-center justify-center rounded-2xl border border-[#C7D7C0] bg-white p-2.5 shadow-xs ${className}`}
    >
      {hasCustomQr ? (
        <img
          src={trimmedQr}
          alt="Company UPI Deposit QR"
          referrerPolicy="no-referrer"
          style={{ width: size, height: size }}
          className="rounded-lg object-contain"
        />
      ) : (
        <QRCodeSVG
          value={upiUri}
          size={size}
          level="M"
          bgColor="#FFFFFF"
          fgColor="#0F2417"
          includeMargin={false}
        />
      )}
      <span className="mt-1.5 text-[10px] font-semibold tracking-wide text-[#14532D]">
        {hasCustomQr ? 'Scan Verified QR' : 'Scan UPI QR'}
      </span>
    </div>
  );
};
