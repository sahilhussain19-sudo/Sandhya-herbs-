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

export const MobileCheckoutSheet: React.FC<{ open: boolean; onClose: () => void }> = ({
  open,
  onClose,
}) => {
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

  const hasService = cart.some((c) => c.item.type === 'service');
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
      showToast('Screenshot attached.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to attach screenshot.');
    } finally {
      e.target.value = '';
    }
  };

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      if (payTab === 'manual') {
        const ord = await submitManualOrder({
          paymentMode,
          utrNumber,
          senderNote,
          proofImageUrl,
          appointmentDate: hasService ? appointmentDate : undefined,
        });
        setSubmittedOrder(ord);
        setUtrNumber('');
        setSenderNote('');
        setProofImageUrl('');
      } else {
        const ord = await checkoutCart({
          paymentMethod: 'wallet',
          payerReference: `WALLET-${profile?.memberCode || 'MOBILE'}`,
          appointmentDate: hasService ? appointmentDate : undefined,
        });
        setSubmittedOrder(ord);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to submit order.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-[#071F10]/55 backdrop-blur-xs">
      <div className="flex max-h-[90vh] w-full flex-col rounded-t-3xl bg-[#F7FAF3] pb-safe shadow-2xl">
        <div className="mx-auto my-2.5 h-1.5 w-10 rounded-full bg-[#B9CCB1]" />
        <div className="flex items-center justify-between border-b border-[#DCE6D6] px-5 pb-3">
          <div>
            <h2 className="text-base font-bold text-[#0F2417]">{t(language, 'cartTitle')}</h2>
            <p className="text-[11px] text-[#43594A]">Manual QR/UPI + UTR (Admin Approval)</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setSubmittedOrder(null);
              onClose();
            }}
            aria-label="Close checkout"
            className="flex h-11 w-11 items-center justify-center rounded-full text-[#43594A] active:bg-[#F1F7ED]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {submittedOrder ? (
            <div
              className={`rounded-2xl border p-5 ${
                submittedOrder.paymentStatus === 'paid'
                  ? 'border-[#B9CCB1] bg-[#F1F7ED]'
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
                  <h3 className="text-sm font-bold">
                    {submittedOrder.paymentStatus === 'paid'
                      ? 'Order Confirmed via Wallet'
                      : 'Order & UTR Sent to Admin'}
                  </h3>
                  <p className="font-mono text-xs text-[#43594A]">{submittedOrder.gatewayRef}</p>
                </div>
              </div>
              {submittedOrder.paymentStatus !== 'paid' && (
                <p className="mt-3 rounded-xl border border-amber-200 bg-white px-3 py-2 text-[11px] text-amber-950">
                  Admin will check your UTR and approve your order. Commissions credit automatically upon approval.
                </p>
              )}
              <div className="mt-4 space-y-2 border-t border-[#DCE6D8] pt-3 text-xs text-[#2E4B38]">
                <div className="flex justify-between">
                  <span>Order Amount</span>
                  <span className="font-mono font-semibold tabular-nums">
                    {formatINR(submittedOrder.subtotal)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Direct Commission</span>
                  <span className="font-mono font-semibold text-[#14532D] tabular-nums">
                    +{formatINR(submittedOrder.directCommission)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSubmittedOrder(null);
                  onClose();
                }}
                className="mt-5 h-12 w-full rounded-xl bg-[#0B311A] text-sm font-semibold text-white active:scale-[0.98]"
              >
                Done
              </button>
            </div>
          ) : cart.length === 0 ? (
            <p className="py-10 text-center text-sm text-[#43594A]">{t(language, 'emptyCart')}</p>
          ) : (
            <div className="space-y-3">
              {cart.map(({ item, quantity }) => (
                <div
                  key={item.id}
                  className="flex items-center gap-3 rounded-2xl border border-[#DCE6D8] bg-[#FCFDFA] p-2.5"
                >
                  <ResilientImage
                    src={item.imageUrl}
                    alt={item.title}
                    fallbackTitle={item.title}
                    className="h-14 w-16 shrink-0 rounded-xl object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-[#0F2417]">{item.title}</p>
                    <p className="text-xs text-[#43594A]">
                      {formatINR(item.price)} · +{formatINR(item.directCommission)} Comm.
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => updateCartQuantity(item.id, -1)}
                      aria-label="Decrease"
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#DCE6D8] text-[#2E4B38] active:bg-[#F1F7ED]"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-6 text-center font-mono text-sm tabular-nums">{quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateCartQuantity(item.id, 1)}
                      aria-label="Increase"
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#DCE6D8] text-[#2E4B38] active:bg-[#F1F7ED]"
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
                  className="inline-flex h-10 items-center gap-1.5 px-2 text-xs font-medium text-[#43594A]"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Clear bag
                </button>
              </div>

              <form id="mobile-checkout-form" onSubmit={handlePay} className="space-y-3 border-t border-[#EDF3EA] pt-3">
                {hasService && (
                  <div>
                    <label className="block text-xs font-medium text-[#2E4B38]">
                      {t(language, 'appointmentDate')}
                    </label>
                    <input
                      type="text"
                      value={appointmentDate}
                      onChange={(e) => setAppointmentDate(e.target.value)}
                      className="mt-1 h-11 w-full rounded-xl border border-[#DCE6D8] bg-[#FCFDFA] px-3 text-sm text-[#0F2417] focus:border-[#14532D] focus:outline-none"
                      required
                    />
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPayTab('manual');
                      setErrorMsg(null);
                    }}
                    className={`flex h-11 items-center justify-center gap-1.5 rounded-xl border text-xs font-bold ${
                      payTab === 'manual'
                        ? 'border-[#14532D] bg-[#DCE7D6] text-[#14532D]'
                        : 'border-[#DCE6D8] bg-white text-[#43594A]'
                    }`}
                  >
                    <QrCode className="h-3.5 w-3.5" />
                    QR / UPI + UTR
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPayTab('wallet');
                      setErrorMsg(null);
                    }}
                    className={`flex h-11 items-center justify-center gap-1.5 rounded-xl border text-xs font-bold ${
                      payTab === 'wallet'
                        ? 'border-[#14532D] bg-[#DCE7D6] text-[#14532D]'
                        : 'border-[#DCE6D8] bg-white text-[#43594A]'
                    }`}
                  >
                    <Wallet className="h-3.5 w-3.5" />
                    Wallet ({formatINR(walletBal)})
                  </button>
                </div>

                {payTab === 'manual' ? (
                  <div className="space-y-3">
                    <div className="rounded-2xl border border-[#14532D]/25 bg-[#E9F0E4] p-3.5 space-y-2.5 text-xs">
                      <p className="font-bold text-[#14532D]">
                        Step 1: Pay {formatINR(cartSubtotal)} via QR or Copy UPI
                      </p>
                      <div className="flex justify-center">
                        <DepositQrCard
                          upiId={companyUpi}
                          accountName={companyAccountName}
                          depositQrUrl={systemConfig.depositQrUrl}
                          amount={cartSubtotal}
                          size={128}
                        />
                      </div>
                      <div className="flex items-center justify-between gap-2 rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 py-2">
                        <span className="truncate font-mono text-xs font-bold text-[#0F2417]">{companyUpi}</span>
                        <button
                          type="button"
                          onClick={() => handleCopy(companyUpi, 'upi', `UPI ID ${companyUpi} copied.`)}
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#14532D] px-2.5 py-1 text-[11px] font-bold text-white"
                        >
                          {copiedType === 'upi' ? <Check className="h-3 w-3 text-[#FACC15]" /> : <Copy className="h-3 w-3 text-[#FACC15]" />}
                          {copiedType === 'upi' ? 'Copied' : 'Copy UPI'}
                        </button>
                      </div>
                      <div className="text-[11px] text-[#2E4B38] space-y-0.5">
                        <p>{companyBankName} ({companyAccountName})</p>
                        <div className="flex flex-wrap items-center gap-2 font-mono">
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

                    <div className="grid grid-cols-3 gap-2">
                      <select
                        value={paymentMode}
                        onChange={(e) => setPaymentMode(e.target.value as DepositPaymentMode)}
                        className="h-11 rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-2 text-xs font-medium"
                      >
                        <option value="upi">UPI</option>
                        <option value="imps">IMPS</option>
                        <option value="neft">NEFT</option>
                        <option value="bank">Bank</option>
                      </select>
                      <input
                        type="text"
                        value={utrNumber}
                        onChange={(e) => setUtrNumber(e.target.value.toUpperCase())}
                        placeholder="Enter UTR / Ref No.*"
                        className="col-span-2 h-11 rounded-xl border border-[#14532D]/45 bg-[#FCFDFA] px-3 font-mono text-xs font-bold uppercase text-[#0F2417]"
                        required
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={senderNote}
                        onChange={(e) => setSenderNote(e.target.value)}
                        placeholder="Sender Name (Optional)"
                        className="h-10 flex-1 rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 text-xs"
                      />
                      <label className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1 rounded-xl border border-[#C7D7C0] bg-[#ECF2E8] px-3 text-xs font-semibold text-[#14532D]">
                        <Upload className="h-3.5 w-3.5" />
                        {proofImageUrl ? 'Attached' : 'Photo'}
                        <input type="file" accept="image/*" className="hidden" onChange={handleProofUpload} />
                      </label>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl border border-[#C7D7C0] bg-[#ECF2E8] p-3 text-xs space-y-1.5">
                    <div className="flex justify-between">
                      <span className="text-[#2E4B38]">Approved Wallet</span>
                      <span className="font-mono font-bold text-[#0F2417]">{formatINR(walletBal)}</span>
                    </div>
                    {!canUseWallet && (
                      <p className="text-[11px] text-amber-800">
                        Insufficient balance for {formatINR(cartSubtotal)}. Switch to <strong>QR / UPI + UTR</strong> to pay manually for Admin approval.
                      </p>
                    )}
                  </div>
                )}

                {errorMsg && (
                  <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                    {errorMsg}
                  </p>
                )}
              </form>
            </div>
          )}
        </div>

        {!submittedOrder && cart.length > 0 && (
          <div className="border-t border-[#C7D7C0] bg-[#E9F0E4] px-5 py-4">
            <div className="mb-3 flex items-center justify-between text-sm">
              <span className="text-[#43594A]">
                Total{' '}
                <span className="font-mono text-xs text-[#166534]">
                  (+{formatINR(cartDirectCommission)} comm.)
                </span>
              </span>
              <span className="font-mono text-lg font-bold text-[#0F2417] tabular-nums">
                {formatINR(cartSubtotal)}
              </span>
            </div>
            {authUser ? (
              <button
                type="submit"
                form="mobile-checkout-form"
                disabled={submitting || (payTab === 'wallet' && !canUseWallet)}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#14532D] text-sm font-semibold text-white active:scale-[0.98] disabled:opacity-50"
              >
                {payTab === 'manual' ? (
                  <QrCode className="h-4 w-4 text-[#EAB308]" />
                ) : (
                  <Wallet className="h-4 w-4 text-[#EAB308]" />
                )}
                {submitting
                  ? 'Submitting...'
                  : payTab === 'manual'
                    ? 'Submit Order & UTR to Admin'
                    : `Pay with Wallet (${formatINR(cartSubtotal)})`}
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => openAuthModal('signup')}
                  className="flex h-12 items-center justify-center gap-1.5 rounded-xl bg-[#14532D] text-xs font-semibold text-white active:scale-[0.98]"
                >
                  <ShieldCheck className="h-4 w-4 text-[#EAB308]" />
                  {t(language, 'signUp')}
                </button>
                <button
                  type="button"
                  onClick={() => openAuthModal('signin')}
                  className="flex h-12 items-center justify-center gap-1.5 rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] text-xs font-semibold text-[#0F2417] active:scale-[0.98]"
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

export const MobileNotificationsSheet: React.FC<{ open: boolean; onClose: () => void }> = ({
  open,
  onClose,
}) => {
  const {
    language,
    notifications,
    unreadCount,
    pushPermission,
    enablePushNotifications,
    markNotificationRead,
    markAllNotificationsRead,
  } = useApp();

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-[#071F10]/55 backdrop-blur-xs">
      <div className="flex max-h-[82vh] w-full flex-col rounded-t-3xl bg-[#F7FAF3] pb-safe shadow-2xl">
        <div className="mx-auto my-2.5 h-1.5 w-10 rounded-full bg-[#B9CCB1]" />
        <div className="flex items-center justify-between border-b border-[#DCE6D6] px-5 pb-3">
          <h2 className="text-base font-bold text-[#0F2417]">{t(language, 'notificationsTitle')}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close alerts"
            className="flex h-11 w-11 items-center justify-center rounded-full text-[#43594A] active:bg-[#E9F0E4]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex items-center justify-between bg-[#E9F0E4] px-5 py-2.5">
          <button
            type="button"
            onClick={() => enablePushNotifications()}
            className="h-10 rounded-xl bg-[#14532D] px-3.5 text-xs font-semibold text-white active:scale-[0.98]"
          >
            {pushPermission === 'granted' ? t(language, 'pushEnabled') : t(language, 'enablePush')}
          </button>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => markAllNotificationsRead()}
              className="h-10 px-2 text-xs font-medium text-[#2E4B38]"
            >
              {t(language, 'markAllRead')}
            </button>
          )}
        </div>

        <div className="flex-1 divide-y divide-[#DCE6D6] overflow-y-auto px-4 py-2">
          {notifications.length === 0 ? (
            <p className="py-12 text-center text-sm text-[#43594A]">{t(language, 'noNotifications')}</p>
          ) : (
            notifications.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => markNotificationRead(n.id)}
                className={`block w-full rounded-2xl px-3 py-3 text-left ${
                  n.read ? 'bg-[#F7FAF3]' : 'bg-[#E2ECE0]'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-[#0F2417]">{n.title}</span>
                  <span className="text-[11px] capitalize text-[#166534]">{n.category}</span>
                </div>
                <p className="mt-1 text-xs text-[#43594A]">{n.body}</p>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
