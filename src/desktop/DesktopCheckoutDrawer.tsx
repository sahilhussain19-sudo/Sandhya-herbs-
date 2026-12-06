import React, { useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Minus,
  Plus,
  QrCode,
  ShieldCheck,
  Trash2,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import { useApp } from '../core/AppContext';
import { copyToClipboard } from '../core/clipboard';
import { DepositQrCard } from '../core/DepositQrCard';
import { formatINR, t } from '../core/i18n';
import { compressImageFileToDataUrl } from '../core/imageUpload';
import type { DepositPaymentMode, OrderRecord } from '../core/types';
import { ResilientImage } from '../components/ResilientImage';

interface DesktopCheckoutDrawerProps {
  open: boolean;
  onClose: () => void;
}

export const DesktopCheckoutDrawer: React.FC<DesktopCheckoutDrawerProps> = ({ open, onClose }) => {
  const {
    authUser,
    profile,
    cart,
    cartSubtotal,
    cartDirectCommission,
    systemConfig,
    language,
    updateCartQuantity,
    clearCart,
    checkoutCart,
    submitManualOrder,
    openAuthModal,
    showToast,
  } = useApp();

  const [payTab, setPayTab] = useState<'manual' | 'wallet'>('manual');
  const [paymentMode, setPaymentMode] = useState<DepositPaymentMode>('upi');
  const [utrNumber, setUtrNumber] = useState('');
  const [senderNote, setSenderNote] = useState('');
  const [proofImageUrl, setProofImageUrl] = useState('');
  const [appointmentDate, setAppointmentDate] = useState('2026-11-26 10:30');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [submittedOrder, setSubmittedOrder] = useState<OrderRecord | null>(null);
  const [copiedType, setCopiedType] = useState<'upi' | 'bank' | 'ifsc' | null>(null);

  const walletBal = profile?.walletBalance ?? 0;
  const canUseWallet = walletBal >= cartSubtotal;

  useEffect(() => {
    if (open && cartSubtotal > 0 && walletBal >= cartSubtotal) {
      setPayTab('wallet');
    } else if (open && walletBal < cartSubtotal) {
      setPayTab('manual');
    }
  }, [open, cartSubtotal, walletBal]);

  if (!open) return null;

  const hasClinicService = cart.some((c) => c.item.type === 'service');
  const companyUpi = systemConfig.companyUpiId || 'sandhyaherbs@sbi';
  const companyBankName = systemConfig.companyBankName || 'State Bank of India';
  const companyAccountName = systemConfig.companyAccountName || 'Sandhya Herbs Wellness Centre';
  const companyAccountNumber = systemConfig.companyAccountNumber || '394810294810';
  const companyIfsc = systemConfig.companyIfsc || 'SBIN0004128';

  const handleCopy = async (text: string, type: 'upi' | 'bank' | 'ifsc', msg: string) => {
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedType(type);
      showToast(msg);
      window.setTimeout(() => setCopiedType(null), 2000);
    }
  };

  const handleProofUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      setProofImageUrl(dataUrl);
      showToast('Payment screenshot attached.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to attach screenshot.');
    } finally {
      e.target.value = '';
    }
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      if (payTab === 'manual') {
        const order = await submitManualOrder({
          paymentMode,
          utrNumber,
          senderNote,
          proofImageUrl,
          appointmentDate: hasClinicService ? appointmentDate : undefined,
        });
        setSubmittedOrder(order);
        setUtrNumber('');
        setSenderNote('');
        setProofImageUrl('');
      } else {
        const order = await checkoutCart({
          paymentMethod: 'wallet',
          payerReference: `WALLET-${profile?.memberCode || 'USER'}`,
          appointmentDate: hasClinicService ? appointmentDate : undefined,
        });
        setSubmittedOrder(order);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to submit order.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#071F10]/45 backdrop-blur-xs">
      <div className="flex h-full w-full max-w-lg flex-col bg-[#F7FAF3] border-l border-[#C7D7C0] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#C7D7C0] px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-[#0F2417]">{t(language, 'cartTitle')}</h2>
            <p className="text-xs text-[#43594A]">
              Manual QR/UPI + UTR Payment (Admin Approved) &amp; Direct ₹ Commission
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setSubmittedOrder(null);
              onClose();
            }}
            aria-label="Close bag"
            className="rounded-lg p-2 text-[#43594A] hover:bg-[#E9F0E4] hover:text-[#0F2417] transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {submittedOrder ? (
            <div
              className={`rounded-xl border p-6 ${
                submittedOrder.paymentStatus === 'paid'
                  ? 'border-[#B9D9B0] bg-[#F1F7ED]'
                  : 'border-amber-300 bg-[#FFFBEB]'
              }`}
            >
              <div className="flex items-center gap-3 text-[#0F2417]">
                {submittedOrder.paymentStatus === 'paid' ? (
                  <CheckCircle2 className="h-6 w-6 shrink-0 text-[#14532D]" />
                ) : (
                  <Clock className="h-6 w-6 shrink-0 text-amber-700" />
                )}
                <div>
                  <h3 className="text-base font-semibold">
                    {submittedOrder.paymentStatus === 'paid'
                      ? 'Order Confirmed via Wallet'
                      : 'Order & UTR Sent to Admin'}
                  </h3>
                  <p className="font-mono text-xs text-[#43594A]">Ref: {submittedOrder.gatewayRef}</p>
                </div>
              </div>

              {submittedOrder.paymentStatus !== 'paid' && (
                <p className="mt-3 rounded-lg border border-amber-200 bg-white px-3 py-2 text-xs text-amber-950">
                  Admin will verify your UTR in the bank statement and approve this order. Once approved, your order confirms and referral commission is credited automatically.
                </p>
              )}

              <div className="mt-4 space-y-2 border-t border-[#DCE6D8] pt-4 text-sm text-[#2E4B38]">
                <div className="flex justify-between">
                  <span>Summary</span>
                  <span className="font-medium text-right max-w-[60%]">{submittedOrder.summary}</span>
                </div>
                <div className="flex justify-between">
                  <span>Order Amount</span>
                  <span className="font-mono font-semibold tabular-nums">
                    {formatINR(submittedOrder.subtotal)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Sponsor Direct Commission</span>
                  <span className="font-mono font-semibold text-[#14532D] tabular-nums">
                    +{formatINR(submittedOrder.directCommission)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Verification Status</span>
                  <span className="font-semibold uppercase text-xs text-amber-800">
                    {submittedOrder.paymentStatus === 'paid' ? 'Verified & Confirmed' : 'Pending Admin Check'}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSubmittedOrder(null);
                  onClose();
                }}
                className="mt-6 w-full rounded-xl bg-[#14532D] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#0F3F22] transition-colors"
              >
                Done
              </button>
            </div>
          ) : cart.length === 0 ? (
            <div className="flex h-64 flex-col items-center justify-center text-center">
              <p className="max-w-xs text-sm text-[#43594A]">{t(language, 'emptyCart')}</p>
            </div>
          ) : (
            <div className="space-y-4">
              {cart.map(({ item, quantity }) => (
                <div
                  key={item.id}
                  className="flex items-center gap-4 rounded-xl border border-[#DCE6D8] bg-[#FCFDFA] p-3"
                >
                  <ResilientImage
                    src={item.imageUrl}
                    alt={item.title}
                    fallbackTitle={item.title}
                    className="h-16 w-20 shrink-0 rounded-lg object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-[#0F2417]">{item.title}</p>
                    <p className="text-xs text-[#43594A]">
                      {formatINR(item.price)} <span aria-hidden="true">·</span> +{formatINR(item.directCommission)} Comm.
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateCartQuantity(item.id, -1)}
                      aria-label="Decrease quantity"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#DCE6D8] text-[#2E4B38] hover:bg-[#F1F7ED]"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-6 text-center font-mono text-sm tabular-nums">{quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateCartQuantity(item.id, 1)}
                      aria-label="Increase quantity"
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#DCE6D8] text-[#2E4B38] hover:bg-[#F1F7ED]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={clearCart}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#43594A] hover:text-rose-700"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Clear bag
                </button>
              </div>

              <form id="desktop-checkout-form" onSubmit={handleCheckout} className="space-y-4 border-t border-[#DCE6D8] pt-4">
                {hasClinicService && (
                  <div>
                    <label className="block text-xs font-medium text-[#2E4B38]">
                      {t(language, 'appointmentDate')}
                    </label>
                    <input
                      type="text"
                      value={appointmentDate}
                      onChange={(e) => setAppointmentDate(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-[#DCE6D8] bg-[#FCFDFA] px-3.5 py-2 text-sm text-[#0F2417] focus:border-[#14532D] focus:outline-none"
                      placeholder="YYYY-MM-DD HH:MM"
                      required
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-[#2E4B38]">
                    Select Payment Method
                  </label>
                  <div className="mt-1.5 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setPayTab('manual');
                        setErrorMsg(null);
                      }}
                      className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-bold transition-colors ${
                        payTab === 'manual'
                          ? 'border-[#14532D] bg-[#DCE7D6] text-[#14532D]'
                          : 'border-[#C7D7C0] bg-[#ECF2E8] text-[#43594A]'
                      }`}
                    >
                      <QrCode className="h-3.5 w-3.5" />
                      Manual QR / UPI + UTR
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setPayTab('wallet');
                        setErrorMsg(null);
                      }}
                      className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-bold transition-colors ${
                        payTab === 'wallet'
                          ? 'border-[#14532D] bg-[#DCE7D6] text-[#14532D]'
                          : 'border-[#C7D7C0] bg-[#ECF2E8] text-[#43594A]'
                      }`}
                    >
                      <Wallet className="h-3.5 w-3.5" />
                      Wallet ({formatINR(walletBal)})
                    </button>
                  </div>
                </div>

                {payTab === 'manual' ? (
                  <div className="space-y-3">
                    <div className="rounded-xl border border-[#14532D]/25 bg-[#E9F0E4] p-3.5 space-y-3">
                      <p className="text-xs font-bold text-[#14532D]">
                        Step 1: Pay {formatINR(cartSubtotal)} via QR or Copy UPI / Bank
                      </p>
                      <div className="flex items-center gap-3">
                        <DepositQrCard
                          upiId={companyUpi}
                          accountName={companyAccountName}
                          depositQrUrl={systemConfig.depositQrUrl}
                          amount={cartSubtotal}
                          size={112}
                          className="shrink-0"
                        />
                        <div className="min-w-0 flex-1 space-y-1.5 text-[11px]">
                          <div className="flex items-center justify-between gap-1.5 rounded-lg border border-[#C7D7C0] bg-[#FCFDFA] px-2.5 py-1.5">
                            <span className="truncate font-mono font-bold text-[#0F2417]">{companyUpi}</span>
                            <button
                              type="button"
                              onClick={() => handleCopy(companyUpi, 'upi', `UPI ID ${companyUpi} copied.`)}
                              className="inline-flex shrink-0 items-center gap-1 rounded bg-[#14532D] px-2 py-1 text-[10px] font-bold text-white"
                            >
                              {copiedType === 'upi' ? <Check className="h-3 w-3 text-[#FACC15]" /> : <Copy className="h-3 w-3 text-[#FACC15]" />}
                              {copiedType === 'upi' ? 'Copied' : 'Copy'}
                            </button>
                          </div>
                          <p className="truncate text-[#2E4B38]">
                            {companyBankName} · {companyAccountName}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10.5px] text-[#0F2417]">
                            <span>A/c: <strong>{companyAccountNumber}</strong></span>
                            <button
                              type="button"
                              onClick={() => handleCopy(companyAccountNumber, 'bank', 'Account number copied.')}
                              className="rounded border border-[#C7D7C0] bg-white px-1.5 py-0.5 text-[10px] font-bold text-[#14532D]"
                            >
                              {copiedType === 'bank' ? 'Copied' : 'Copy'}
                            </button>
                            <span>IFSC: <strong>{companyIfsc}</strong></span>
                            <button
                              type="button"
                              onClick={() => handleCopy(companyIfsc, 'ifsc', 'IFSC copied.')}
                              className="rounded border border-[#C7D7C0] bg-white px-1.5 py-0.5 text-[10px] font-bold text-[#14532D]"
                            >
                              {copiedType === 'ifsc' ? 'Copied' : 'Copy'}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      <div>
                        <label className="block text-[11px] font-semibold text-[#2E4B38]">Mode</label>
                        <select
                          value={paymentMode}
                          onChange={(e) => setPaymentMode(e.target.value as DepositPaymentMode)}
                          className="mt-1 h-10 w-full rounded-xl border border-[#DCE6D8] bg-[#FCFDFA] px-2 text-xs font-medium"
                        >
                          <option value="upi">UPI</option>
                          <option value="imps">IMPS</option>
                          <option value="neft">NEFT</option>
                          <option value="bank">Bank</option>
                        </select>
                      </div>
                      <div className="col-span-2">
                        <label className="block text-[11px] font-semibold text-[#2E4B38]">
                          Step 2: UTR / Ref Number *
                        </label>
                        <input
                          type="text"
                          value={utrNumber}
                          onChange={(e) => setUtrNumber(e.target.value.toUpperCase())}
                          placeholder="e.g. 432819204812"
                          className="mt-1 h-10 w-full rounded-xl border border-[#14532D]/45 bg-[#FCFDFA] px-3 font-mono text-xs font-bold uppercase text-[#0F2417] focus:border-[#14532D] focus:outline-none"
                          required
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={senderNote}
                        onChange={(e) => setSenderNote(e.target.value)}
                        placeholder="Sender Name / Note (Optional)"
                        className="h-9 rounded-xl border border-[#DCE6D8] bg-[#FCFDFA] px-3 text-xs"
                      />
                      <label className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#C7D7C0] bg-[#ECF2E8] px-2.5 text-xs font-semibold text-[#14532D] hover:bg-[#DCE7D6]">
                        <Upload className="h-3.5 w-3.5" />
                        {proofImageUrl ? 'Screenshot Ready' : 'Upload Photo'}
                        <input type="file" accept="image/*" className="hidden" onChange={handleProofUpload} />
                      </label>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-[#C7D7C0] bg-[#ECF2E8] p-3.5 text-xs space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[#2E4B38]">Approved Wallet Balance</span>
                      <span className="font-mono text-sm font-bold text-[#0F2417]">{formatINR(walletBal)}</span>
                    </div>
                    {!canUseWallet ? (
                      <p className="text-[11px] text-amber-800">
                        Wallet balance is lower than {formatINR(cartSubtotal)}. Please use <strong>Manual QR / UPI + UTR</strong> above so Admin can approve your order.
                      </p>
                    ) : (
                      <p className="text-[11px] text-[#166534]">
                        Your wallet has verified funds. Order confirms immediately using your approved wallet balance.
                      </p>
                    )}
                  </div>
                )}

                {errorMsg && (
                  <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                    {errorMsg}
                  </p>
                )}
              </form>
            </div>
          )}
        </div>

        {!submittedOrder && cart.length > 0 && (
          <div className="border-t border-[#C7D7C0] bg-[#E9F0E4] p-6">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-[#43594A]">
                <span>Sponsor Direct Commission</span>
                <span className="font-mono font-semibold text-[#14532D] tabular-nums">
                  +{formatINR(cartDirectCommission)}
                </span>
              </div>
              <div className="flex justify-between text-base font-semibold text-[#0F2417]">
                <span>Total Payable</span>
                <span className="font-mono tabular-nums">{formatINR(cartSubtotal)}</span>
              </div>
            </div>

            {authUser ? (
              <button
                type="submit"
                form="desktop-checkout-form"
                disabled={submitting || (payTab === 'wallet' && !canUseWallet)}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#14532D] px-4 py-3 text-sm font-medium text-white hover:bg-[#0F3F22] disabled:opacity-50 transition-colors"
              >
                {payTab === 'manual' ? (
                  <QrCode className="h-4 w-4 text-[#EAB308]" />
                ) : (
                  <Wallet className="h-4 w-4 text-[#EAB308]" />
                )}
                {submitting
                  ? 'Submitting...'
                  : payTab === 'manual'
                    ? 'Submit Order & UTR for Admin Approval'
                    : `Confirm Order with Wallet (${formatINR(cartSubtotal)})`}
              </button>
            ) : (
              <div className="mt-4 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => openAuthModal('signup')}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-[#14532D] px-3 py-3 text-xs font-semibold text-white hover:bg-[#0F3F22] transition-colors"
                >
                  <ShieldCheck className="h-4 w-4 text-[#EAB308]" />
                  {t(language, 'signUp')} to Order
                </button>
                <button
                  type="button"
                  onClick={() => openAuthModal('signin')}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 py-3 text-xs font-semibold text-[#0F2417] hover:bg-[#DCE7D6] transition-colors"
                >
                  {t(language, 'signIn')}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
