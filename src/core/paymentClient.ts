import type { CartItem, PaymentMethod } from './types';

export interface PaymentIntentResponse {
  intentId: string;
  intentToken: string;
  subtotal: number;
  directCommission: number;
  itemsCount: number;
  itemType: 'product' | 'service' | 'mixed';
  summary: string;
  expiresAt: number;
}

export interface PaymentVerifyResponse {
  verified: boolean;
  paymentStatus: 'paid';
  gatewayRef: string;
  paymentSignature: string;
  subtotal: number;
  directCommission: number;
  itemsCount: number;
  itemType: 'product' | 'service' | 'mixed';
  summary: string;
}

export async function createPaymentIntent(
  userId: string,
  cart: CartItem[],
  bearerToken?: string | null,
): Promise<PaymentIntentResponse> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (bearerToken) {
    headers.Authorization = `Bearer ${bearerToken}`;
  }

  const res = await fetch('/api/payments/create-intent', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      userId,
      items: cart.map((entry) => ({
        id: entry.item.id,
        title: entry.item.title,
        price: entry.item.price,
        directCommission:
          typeof entry.item.directCommission === 'number'
            ? entry.item.directCommission
            : Math.round((entry.item.price * (entry.item.commissionPct || 12)) / 100),
        quantity: entry.quantity,
        type: entry.item.type,
      })),
    }),
  });

  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Unable to create payment intent.');
  }

  return (await res.json()) as PaymentIntentResponse;
}

export async function verifyPaymentIntent(params: {
  intentId: string;
  intentToken: string;
  userId: string;
  paymentMethod: PaymentMethod;
  payerReference: string;
  bearerToken?: string | null;
}): Promise<PaymentVerifyResponse> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (params.bearerToken) {
    headers.Authorization = `Bearer ${params.bearerToken}`;
  }

  const res = await fetch('/api/payments/verify', {
    method: 'POST',
    headers,
    body: JSON.stringify({
      intentId: params.intentId,
      intentToken: params.intentToken,
      userId: params.userId,
      paymentMethod: params.paymentMethod,
      payerReference: params.payerReference,
    }),
  });

  if (!res.ok) {
    const err = (await res.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Payment verification failed.');
  }

  return (await res.json()) as PaymentVerifyResponse;
}
