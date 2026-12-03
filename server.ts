import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express from 'express';
import type { Request, Response } from 'express';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const PAYMENT_SECRET = process.env.PAYMENT_HMAC_SECRET || crypto.randomBytes(32).toString('hex');

interface IntentItemInput {
  id: string;
  title: string;
  price: number;
  directCommission: number;
  quantity: number;
  type: 'product' | 'service';
}

interface PendingIntent {
  intentId: string;
  userId: string;
  subtotal: number;
  directCommission: number;
  itemsCount: number;
  itemType: 'product' | 'service' | 'mixed';
  summary: string;
  createdAt: number;
  expiresAt: number;
}

const AUTHORITATIVE_PRICES: Record<
  string,
  { price: number; directCommission: number; type: 'product' | 'service' }
> = {
  'svc-spine-decompression': { price: 1800, directCommission: 220, type: 'service' },
  'svc-sports-rehab': { price: 1400, directCommission: 150, type: 'service' },
  'svc-laser-electro': { price: 1200, directCommission: 120, type: 'service' },
  'prd-tens-ems-pro': { price: 4200, directCommission: 630, type: 'product' },
  'prd-lumbar-traction': { price: 2950, directCommission: 420, type: 'product' },
  'prd-herbal-recovery': { price: 890, directCommission: 110, type: 'product' },
  'pkg-1500-starter': { price: 1500, directCommission: 180, type: 'product' },
};

const LOCKED_PACKAGE_IDS = new Set([
  'pkg-3000-silver',
  'pkg-6000-gold',
  'pkg-12000-platinum',
]);

const pendingIntents = new Map<string, PendingIntent>();

function cleanupExpiredIntents() {
  const now = Date.now();
  for (const [key, value] of pendingIntents.entries()) {
    if (value.expiresAt < now) {
      pendingIntents.delete(key);
    }
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', service: 'sandhya-herbs-api', timestamp: new Date().toISOString() });
  });

  app.post('/api/payments/create-intent', (req: Request, res: Response) => {
    cleanupExpiredIntents();
    const body = req.body as { userId?: unknown; items?: unknown };

    if (typeof body.userId !== 'string' || body.userId.trim().length < 2 || body.userId.length > 128) {
      res.status(400).json({ error: 'Authenticated userId is required.' });
      return;
    }

    if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 25) {
      res.status(400).json({ error: 'Cart must contain between 1 and 25 items.' });
      return;
    }

    let subtotal = 0;
    let directCommission = 0;
    let itemsCount = 0;
    let hasProduct = false;
    let hasService = false;
    const summaryParts: string[] = [];

    for (const rawItem of body.items) {
      const item = rawItem as Partial<IntentItemInput>;
      if (
        typeof item.id !== 'string' ||
        typeof item.title !== 'string' ||
        typeof item.quantity !== 'number' ||
        !Number.isInteger(item.quantity) ||
        item.quantity < 1 ||
        item.quantity > 20
      ) {
        res.status(400).json({ error: 'Invalid cart item payload.' });
        return;
      }

      if (LOCKED_PACKAGE_IDS.has(item.id)) {
        res.status(400).json({
          error: 'This joining package is currently inactive. Only the ₹1,500 Starter Package is active.',
        });
        return;
      }

      const catalogEntry = AUTHORITATIVE_PRICES[item.id];
      const unitPrice = catalogEntry ? catalogEntry.price : Number(item.price);
      const unitCommission = catalogEntry
        ? catalogEntry.directCommission
        : Number(item.directCommission ?? 0);
      const itemType = catalogEntry ? catalogEntry.type : item.type === 'service' ? 'service' : 'product';

      if (!Number.isFinite(unitPrice) || unitPrice <= 0 || unitPrice > 500000) {
        res.status(400).json({ error: 'Invalid item pricing detected.' });
        return;
      }
      if (!Number.isFinite(unitCommission) || unitCommission < 0 || unitCommission > 100000) {
        res.status(400).json({ error: 'Invalid direct commission amount detected.' });
        return;
      }

      subtotal += unitPrice * item.quantity;
      directCommission += unitCommission * item.quantity;
      itemsCount += item.quantity;
      if (itemType === 'product') hasProduct = true;
      if (itemType === 'service') hasService = true;
      summaryParts.push(`${item.title.slice(0, 48)} x${item.quantity}`);
    }

    const intentId = `INT-${crypto.randomBytes(8).toString('hex').toUpperCase()}`;
    const itemType: 'product' | 'service' | 'mixed' =
      hasProduct && hasService ? 'mixed' : hasService ? 'service' : 'product';
    const summary = summaryParts.join(', ').slice(0, 280);
    const createdAt = Date.now();
    const expiresAt = createdAt + 15 * 60 * 1000;

    pendingIntents.set(intentId, {
      intentId,
      userId: body.userId,
      subtotal,
      directCommission,
      itemsCount,
      itemType,
      summary,
      createdAt,
      expiresAt,
    });

    const intentToken = crypto
      .createHmac('sha256', PAYMENT_SECRET)
      .update(`${intentId}:${body.userId}:${subtotal}:${directCommission}`)
      .digest('hex');

    res.json({
      intentId,
      intentToken,
      subtotal,
      directCommission,
      itemsCount,
      itemType,
      summary,
      expiresAt,
    });
  });

  app.post('/api/payments/verify', (req: Request, res: Response) => {
    cleanupExpiredIntents();
    const body = req.body as {
      intentId?: unknown;
      intentToken?: unknown;
      userId?: unknown;
      paymentMethod?: unknown;
      payerReference?: unknown;
    };

    if (
      typeof body.intentId !== 'string' ||
      typeof body.intentToken !== 'string' ||
      typeof body.userId !== 'string' ||
      typeof body.paymentMethod !== 'string'
    ) {
      res.status(400).json({ error: 'Missing required payment verification fields.' });
      return;
    }

    if (body.paymentMethod !== 'wallet') {
      res.status(400).json({
        error: 'Direct payments require manual QR/UPI UTR submission and Admin verification.',
      });
      return;
    }

    const intent = pendingIntents.get(body.intentId);
    if (!intent || intent.userId !== body.userId) {
      res.status(404).json({ error: 'Payment intent not found or expired.' });
      return;
    }

    const expectedToken = crypto
      .createHmac('sha256', PAYMENT_SECRET)
      .update(`${intent.intentId}:${intent.userId}:${intent.subtotal}:${intent.directCommission}`)
      .digest('hex');

    const providedBuf = Buffer.from(body.intentToken, 'utf8');
    const expectedBuf = Buffer.from(expectedToken, 'utf8');
    if (providedBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(providedBuf, expectedBuf)) {
      res.status(403).json({ error: 'Invalid payment intent signature.' });
      return;
    }

    const gatewayRef = `KC-PAY-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
    const paymentSignature = crypto
      .createHmac('sha256', PAYMENT_SECRET)
      .update(`${intent.intentId}:${gatewayRef}:${intent.subtotal}:${body.paymentMethod}`)
      .digest('hex')
      .slice(0, 48);

    pendingIntents.delete(body.intentId);

    res.json({
      verified: true,
      paymentStatus: 'paid',
      gatewayRef,
      paymentSignature,
      subtotal: intent.subtotal,
      directCommission: intent.directCommission,
      itemsCount: intent.itemsCount,
      itemType: intent.itemType,
      summary: intent.summary,
    });
  });

  const distDir = path.resolve(__dirname, 'dist');
  const isProduction = process.env.NODE_ENV === 'production' && fs.existsSync(distDir);

  if (isProduction) {
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Sandhya Herbs server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
