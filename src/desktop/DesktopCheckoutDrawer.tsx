import React, { useState } from 'react';
import { CheckCircle2, CreditCard, Minus, Plus, ShieldCheck, Trash2, X } from 'lucide-react';
import { useApp } from '../core/AppContext';
import { formatINR, t } from '../core/i18n';
import type { OrderRecord, PaymentMethod } from '../core/types';
import { ResilientImage } from '../components/ResilientImage';

interface DesktopCheckoutDrawerProps {
  open: boolean;
  onClose: () => void;
}

export const DesktopCheckoutDrawer: React.FC<DesktopCheckoutDrawerProps> = ({ open, onClose }) => {
  const {
    authUser,
    cart,
    cartSubtotal,
    cartDirectCommission,
    language,
    updateCartQuantity,
    clearCart,
    checkoutCart,
    loginWithGooglePortal,
  } = useApp();

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('upi');
  const [payerReference, setPayerReference] = useState('member@okaxis');
  const [appointmentDate, setAppointmentDate] = useState('2026-11-26 10:30');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);

  if (!open) return null;

  const hasClinicService = cart.some((c) => c.item.type === 'service');

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const order = await checkoutCart({
        paymentMethod,
        payerReference: payerReference.trim() || 'KC-DIRECT',
        appointmentDate: hasClinicService ? appointmentDate : undefined,
      });
      setConfirmedOrder(order);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Checkout failed.');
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
            <p className="text-xs text-[#43594A]">HMAC-verified payment gateway &amp; direct ₹ commission</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setConfirmedOrder(null);
              onClose();
            }}
            aria-label="Close bag"
            className="rounded-lg p-2 text-[#43594A] hover:bg-[#E9F0E4] hover:text-[#0F2417] transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {confirmedOrder ? (
            <div className="rounded-xl border border-[#B9D9B0] bg-[#F1F7ED] p-6">
              <div className="flex items-center gap-3 text-[#14532D]">
                <CheckCircle2 className="h-6 w-6 shrink-0" />
                <div>
                  <h3 className="text-base font-semibold">Order &amp; Payment Verified</h3>
                  <p className="text-xs text-[#166534]">Gateway Ref: {confirmedOrder.gatewayRef}</p>
                </div>
              </div>
              <div className="mt-4 space-y-2 border-t border-[#DCE6D8] pt-4 text-sm text-[#2E4B38]">
                <div className="flex justify-between">
                  <span>Summary</span>
                  <span className="font-medium text-right max-w-[60%]">{confirmedOrder.summary}</span>
                </div>
                <div className="flex justify-between">
                  <span>Amount Paid</span>
                  <span className="font-mono font-semibold tabular-nums">
                    {formatINR(confirmedOrder.subtotal)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Direct Referral Commission</span>
                  <span className="font-mono font-semibold text-[#14532D] tabular-nums">
                    +{formatINR(confirmedOrder.directCommission)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Verification Hash</span>
                  <span className="font-mono text-xs text-[#43594A] truncate max-w-[180px]">
                    {confirmedOrder.paymentSignature}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setConfirmedOrder(null);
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
                  className="flex items-center gap-4 rounded-xl border border-[#DCE6D8] p-3"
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
                      className="mt-1.5 w-full rounded-xl border border-[#DCE6D8] px-3.5 py-2 text-sm text-[#0F2417] focus:border-[#14532D] focus:outline-none"
                      placeholder="YYYY-MM-DD HH:MM"
                      required
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-[#2E4B38]">
                    {t(language, 'paymentMethod')}
                  </label>
                  <div className="mt-1.5 grid grid-cols-4 gap-2">
                    {(['upi', 'card', 'netbanking', 'wallet'] as PaymentMethod[]).map((method) => (
                      <button
                        key={method}
                        type="button"
                        onClick={() => setPaymentMethod(method)}
                        className={`rounded-lg border px-2 py-2 text-xs font-medium uppercase transition-colors ${
                          paymentMethod === method
                            ? 'border-[#14532D] bg-[#DCE7D6] text-[#14532D]'
                            : 'border-[#C7D7C0] bg-[#ECF2E8] text-[#43594A] hover:bg-[#E9F0E4]'
                        }`}
                      >
                        {method}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#2E4B38]">
                    {paymentMethod === 'upi'
                      ? 'UPI ID'
                      : paymentMethod === 'card'
                        ? 'Card Last 4 Digits / Token'
                        : 'Account Reference'}
                  </label>
                  <input
                    type="text"
                    value={payerReference}
                    onChange={(e) => setPayerReference(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-[#DCE6D8] px-3.5 py-2 text-sm text-[#0F2417] focus:border-[#14532D] focus:outline-none"
                    required
                  />
                </div>

                {errorMsg && (
                  <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                    {errorMsg}
                  </p>
                )}
              </form>
            </div>
          )}
        </div>

        {!confirmedOrder && cart.length > 0 && (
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
                disabled={submitting}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#14532D] px-4 py-3 text-sm font-medium text-white hover:bg-[#0F3F22] disabled:opacity-60 transition-colors"
              >
                <CreditCard className="h-4 w-4 text-[#EAB308]" />
                {submitting ? 'Verifying Signature...' : t(language, 'proceedPay')}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => loginWithGooglePortal()}
                className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-[#0B311A] px-4 py-3 text-sm font-medium text-white hover:bg-[#14532D] transition-colors"
              >
                <ShieldCheck className="h-4 w-4 text-[#EAB308]" />
                Sign In with Google to Pay
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
