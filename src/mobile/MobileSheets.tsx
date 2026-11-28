import React, { useState } from 'react';
import { CheckCircle2, CreditCard, Minus, Plus, ShieldCheck, Trash2, X } from 'lucide-react';
import { useApp } from '../core/AppContext';
import { formatINR, t } from '../core/i18n';
import type { OrderRecord, PaymentMethod } from '../core/types';
import { ResilientImage } from '../components/ResilientImage';

export const MobileCheckoutSheet: React.FC<{ open: boolean; onClose: () => void }> = ({
  open,
  onClose,
}) => {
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

  const hasService = cart.some((c) => c.item.type === 'service');

  const handlePay = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const ord = await checkoutCart({
        paymentMethod,
        payerReference: payerReference.trim() || 'KC-MOBILE',
        appointmentDate: hasService ? appointmentDate : undefined,
      });
      setConfirmedOrder(ord);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Payment failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end bg-[#071F10]/55 backdrop-blur-xs">
      <div className="flex max-h-[88vh] w-full flex-col rounded-t-3xl bg-[#F7FAF3] pb-safe shadow-2xl">
        <div className="mx-auto my-2.5 h-1.5 w-10 rounded-full bg-[#B9CCB1]" />
        <div className="flex items-center justify-between border-b border-[#DCE6D6] px-5 pb-3">
          <div>
            <h2 className="text-base font-bold text-[#0F2417]">{t(language, 'cartTitle')}</h2>
            <p className="text-[11px] text-[#43594A]">Server-verified payment &amp; direct ₹ commission</p>
          </div>
          <button
            type="button"
            onClick={() => {
              setConfirmedOrder(null);
              onClose();
            }}
            aria-label="Close checkout"
            className="flex h-11 w-11 items-center justify-center rounded-full text-[#43594A] active:bg-[#F1F7ED]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {confirmedOrder ? (
            <div className="rounded-2xl border border-[#B9CCB1] bg-[#F1F7ED] p-5">
              <div className="flex items-center gap-3 text-[#14532D]">
                <CheckCircle2 className="h-6 w-6 shrink-0" />
                <div>
                  <h3 className="text-sm font-bold">Payment Verified</h3>
                  <p className="font-mono text-xs">{confirmedOrder.gatewayRef}</p>
                </div>
              </div>
              <div className="mt-4 space-y-2 border-t border-[#DCE6D8] pt-3 text-xs text-[#2E4B38]">
                <div className="flex justify-between">
                  <span>Amount Paid</span>
                  <span className="font-mono font-semibold tabular-nums">
                    {formatINR(confirmedOrder.subtotal)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Direct Commission</span>
                  <span className="font-mono font-semibold text-[#14532D] tabular-nums">
                    +{formatINR(confirmedOrder.directCommission)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setConfirmedOrder(null);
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
                  className="flex items-center gap-3 rounded-2xl border border-[#DCE6D8] p-2.5"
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
                      className="mt-1 h-11 w-full rounded-xl border border-[#DCE6D8] px-3 text-sm text-[#0F2417] focus:border-[#14532D] focus:outline-none"
                      required
                    />
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-[#2E4B38]">
                    {t(language, 'paymentMethod')}
                  </label>
                  <div className="mt-1 grid grid-cols-4 gap-2">
                    {(['upi', 'card', 'netbanking', 'wallet'] as PaymentMethod[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setPaymentMethod(m)}
                        className={`h-11 rounded-xl border text-xs font-semibold uppercase ${
                          paymentMethod === m
                            ? 'border-[#14532D] bg-[#F1F7ED] text-[#14532D]'
                            : 'border-[#DCE6D8] text-[#43594A]'
                        }`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#2E4B38]">Payment Reference</label>
                  <input
                    type="text"
                    value={payerReference}
                    onChange={(e) => setPayerReference(e.target.value)}
                    className="mt-1 h-11 w-full rounded-xl border border-[#DCE6D8] px-3 text-sm text-[#0F2417] focus:border-[#14532D] focus:outline-none"
                    required
                  />
                </div>

                {errorMsg && (
                  <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                    {errorMsg}
                  </p>
                )}
              </form>
            </div>
          )}
        </div>

        {!confirmedOrder && cart.length > 0 && (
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
                disabled={submitting}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#14532D] text-sm font-semibold text-white active:scale-[0.98] disabled:opacity-60"
              >
                <CreditCard className="h-4 w-4 text-[#EAB308]" />
                {submitting ? 'Verifying...' : t(language, 'proceedPay')}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => loginWithGooglePortal()}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#0B311A] text-sm font-semibold text-white active:scale-[0.98]"
              >
                <ShieldCheck className="h-4 w-4 text-[#EAB308]" />
                {t(language, 'signInGoogle')}
              </button>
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
