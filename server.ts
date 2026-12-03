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
const ADMIN_SESSION_SECRET =
  process.env.ADMIN_SESSION_SECRET || process.env.PAYMENT_HMAC_SECRET || crypto.randomBytes(32).toString('hex');
const BOOTSTRAP_ADMIN_EMAIL = 'sahilhussain19@gmail.com';

interface FirebaseAppletConfig {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId: string;
}

const firebaseConfig: FirebaseAppletConfig = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, 'firebase-applet-config.json'), 'utf8'),
) as FirebaseAppletConfig;

interface VerifiedCaller {
  uid: string;
  email: string;
  idToken: string;
}

interface AdminPermissions {
  canApprovePayments: boolean;
  canApproveWithdrawals: boolean;
}

interface AdminSessionClaims {
  uid: string;
  email: string;
  role: 'super_admin' | 'sub_admin';
  canApprovePayments: boolean;
  canApproveWithdrawals: boolean;
  exp: number;
}

function hashPasswordScrypt(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifyPasswordScrypt(password: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, 'hex');
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

function timingSafeCompareStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function issueAdminSessionToken(claims: Omit<AdminSessionClaims, 'exp'>): string {
  const payload: AdminSessionClaims = {
    ...claims,
    exp: Date.now() + 8 * 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', ADMIN_SESSION_SECRET).update(encoded).digest('hex');
  return `${encoded}.${sig}`;
}

function verifyAdminSessionToken(token: string | undefined, expectedUid: string): AdminSessionClaims | null {
  if (!token || typeof token !== 'string') return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const encoded = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!encoded || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', ADMIN_SESSION_SECRET).update(encoded).digest('hex');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as AdminSessionClaims;
    if (!parsed || parsed.uid !== expectedUid || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

async function verifyFirebaseIdToken(req: Request): Promise<VerifiedCaller | null> {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  const idToken = authHeader.slice(7).trim();
  if (!idToken || idToken.length > 4096) return null;

  try {
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      },
    );
    if (!lookupRes.ok) return null;
    const lookupJson = (await lookupRes.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const user = lookupJson.users?.[0];
    if (!user?.localId || !user.email || user.emailVerified !== true) return null;
    return {
      uid: user.localId,
      email: user.email.toLowerCase(),
      idToken,
    };
  } catch {
    return null;
  }
}

type FirestoreFieldValue = {
  stringValue?: string;
  booleanValue?: boolean;
  integerValue?: string;
  doubleValue?: number;
  timestampValue?: string;
};

function parseFirestoreFields(fields: Record<string, FirestoreFieldValue> | undefined): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!fields) return out;
  for (const [k, v] of Object.entries(fields)) {
    if (v.stringValue !== undefined) out[k] = v.stringValue;
    else if (v.booleanValue !== undefined) out[k] = v.booleanValue;
    else if (v.integerValue !== undefined) out[k] = Number(v.integerValue);
    else if (v.doubleValue !== undefined) out[k] = v.doubleValue;
    else if (v.timestampValue !== undefined) out[k] = v.timestampValue;
  }
  return out;
}

function getFirestoreDocBaseUrl(): string {
  return `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firebaseConfig.projectId)}/databases/${encodeURIComponent(firebaseConfig.firestoreDatabaseId)}/documents`;
}

async function fetchFirestoreDoc(
  docPath: string,
  idToken: string,
): Promise<{ exists: boolean; data: Record<string, unknown> | null }> {
  try {
    const res = await fetch(`${getFirestoreDocBaseUrl()}/${docPath}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${idToken}` },
    });
    if (!res.ok) {
      return { exists: false, data: null };
    }
    const docJson = (await res.json()) as { fields?: Record<string, FirestoreFieldValue> };
    return { exists: true, data: parseFirestoreFields(docJson.fields) };
  } catch {
    return { exists: false, data: null };
  }
}

async function writeMasterCredentialDoc(
  params: { passwordHash: string; updatedBy: string; isCreate: boolean },
  idToken: string,
): Promise<{ ok: boolean; error?: string }> {
  const docName = `projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents/adminCredentials/master`;
  const fields: Record<string, { stringValue: string }> = {
    id: { stringValue: 'master' },
    passwordHash: { stringValue: params.passwordHash },
    updatedBy: { stringValue: params.updatedBy },
  };
  const updateTransforms = params.isCreate
    ? [
        { fieldPath: 'createdAt', setToServerValue: 'REQUEST_TIME' },
        { fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' },
      ]
    : [{ fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME' }];

  const writeObj: Record<string, unknown> = {
    update: { name: docName, fields },
    updateTransforms,
    currentDocument: { exists: !params.isCreate },
  };
  if (!params.isCreate) {
    writeObj.updateMask = { fieldPaths: ['id', 'passwordHash', 'updatedBy'] };
  }

  try {
    const commitRes = await fetch(`${getFirestoreDocBaseUrl()}:commit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({ writes: [writeObj] }),
    });
    if (!commitRes.ok) {
      const errText = await commitRes.text().catch(() => '');
      return { ok: false, error: errText || `Firestore write failed (${commitRes.status})` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Unable to save admin credentials.' };
  }
}

async function resolveAdminAccess(
  caller: VerifiedCaller,
): Promise<{
  authorized: boolean;
  role: 'super_admin' | 'sub_admin' | null;
  permissions: AdminPermissions;
  subAdminHash?: string;
}> {
  if (caller.email === BOOTSTRAP_ADMIN_EMAIL) {
    return {
      authorized: true,
      role: 'super_admin',
      permissions: { canApprovePayments: true, canApproveWithdrawals: true },
    };
  }
  const adminDoc = await fetchFirestoreDoc(`admins/${caller.uid}`, caller.idToken);
  if (adminDoc.exists) {
    return {
      authorized: true,
      role: 'super_admin',
      permissions: { canApprovePayments: true, canApproveWithdrawals: true },
    };
  }
  const subDoc = await fetchFirestoreDoc(`subAdmins/${caller.uid}`, caller.idToken);
  if (subDoc.exists && subDoc.data?.active === true) {
    const canApprovePayments = Boolean(subDoc.data.canApprovePayments);
    const canApproveWithdrawals = Boolean(subDoc.data.canApproveWithdrawals);
    const subAdminHash = typeof subDoc.data.passwordHash === 'string' ? subDoc.data.passwordHash : '';
    if (subAdminHash && (canApprovePayments || canApproveWithdrawals)) {
      return {
        authorized: true,
        role: 'sub_admin',
        permissions: { canApprovePayments, canApproveWithdrawals },
        subAdminHash,
      };
    }
  }
  return {
    authorized: false,
    role: null,
    permissions: { canApprovePayments: false, canApproveWithdrawals: false },
  };
}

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

  app.get('/api/admin/auth-status', async (req: Request, res: Response) => {
    const caller = await verifyFirebaseIdToken(req);
    if (!caller) {
      res.status(401).json({ error: 'Valid Firebase session required.' });
      return;
    }
    const access = await resolveAdminAccess(caller);
    if (!access.authorized || !access.role) {
      res.json({
        authorized: false,
        role: null,
        needsMasterSetup: false,
        envPasscodeActive: Boolean((process.env.ADMIN_PANEL_PASSCODE || '').trim()),
        permissions: access.permissions,
      });
      return;
    }

    const envPasscodeActive = Boolean((process.env.ADMIN_PANEL_PASSCODE || '').trim());
    let needsMasterSetup = false;
    if (access.role === 'super_admin' && !envPasscodeActive) {
      const masterDoc = await fetchFirestoreDoc('adminCredentials/master', caller.idToken);
      needsMasterSetup = !masterDoc.exists || typeof masterDoc.data?.passwordHash !== 'string';
    }

    res.json({
      authorized: true,
      role: access.role,
      needsMasterSetup,
      envPasscodeActive,
      permissions: access.permissions,
    });
  });

  app.post('/api/admin/setup-master-password', async (req: Request, res: Response) => {
    const caller = await verifyFirebaseIdToken(req);
    if (!caller) {
      res.status(401).json({ error: 'Valid Firebase session required.' });
      return;
    }
    const access = await resolveAdminAccess(caller);
    if (!access.authorized || access.role !== 'super_admin') {
      res.status(403).json({ error: 'Only Main Admin can initialize the Admin Panel password.' });
      return;
    }
    if ((process.env.ADMIN_PANEL_PASSCODE || '').trim()) {
      res.status(409).json({ error: 'ADMIN_PANEL_PASSCODE environment secret is already active.' });
      return;
    }
    const existingCred = await fetchFirestoreDoc('adminCredentials/master', caller.idToken);
    if (existingCred.exists && typeof existingCred.data?.passwordHash === 'string') {
      res.status(409).json({ error: 'Main Admin password is already set. Verify your existing password.' });
      return;
    }

    const body = req.body as { password?: unknown };
    const password = typeof body.password === 'string' ? body.password : '';
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Admin password must be between 6 and 128 characters.' });
      return;
    }

    const passwordHash = hashPasswordScrypt(password);
    const saved = await writeMasterCredentialDoc(
      { passwordHash, updatedBy: caller.uid, isCreate: true },
      caller.idToken,
    );
    if (!saved.ok) {
      res.status(500).json({ error: saved.error || 'Could not save Main Admin password.' });
      return;
    }

    const sessionToken = issueAdminSessionToken({
      uid: caller.uid,
      email: caller.email,
      role: 'super_admin',
      canApprovePayments: true,
      canApproveWithdrawals: true,
    });
    res.json({
      sessionToken,
      role: 'super_admin',
      permissions: access.permissions,
    });
  });

  app.post('/api/admin/verify-password', async (req: Request, res: Response) => {
    const caller = await verifyFirebaseIdToken(req);
    if (!caller) {
      res.status(401).json({ error: 'Valid Firebase session required.' });
      return;
    }
    const access = await resolveAdminAccess(caller);
    if (!access.authorized || !access.role) {
      res.status(403).json({ error: 'Account is not authorized for Admin or Sub-Admin access.' });
      return;
    }

    const body = req.body as { password?: unknown };
    const password = typeof body.password === 'string' ? body.password : '';
    if (!password || password.length > 128) {
      res.status(400).json({ error: 'Please enter your Admin Panel password.' });
      return;
    }

    if (access.role === 'super_admin') {
      const envPasscode = (process.env.ADMIN_PANEL_PASSCODE || '').trim();
      if (envPasscode) {
        if (!timingSafeCompareStrings(password, envPasscode)) {
          res.status(403).json({ error: 'Incorrect Main Admin password.' });
          return;
        }
      } else {
        const masterDoc = await fetchFirestoreDoc('adminCredentials/master', caller.idToken);
        const storedHash = typeof masterDoc.data?.passwordHash === 'string' ? masterDoc.data.passwordHash : '';
        if (!masterDoc.exists || !storedHash) {
          res.status(409).json({ error: 'Main Admin password has not been configured yet.' });
          return;
        }
        if (!verifyPasswordScrypt(password, storedHash)) {
          res.status(403).json({ error: 'Incorrect Main Admin password.' });
          return;
        }
      }
    } else {
      const subHash = access.subAdminHash || '';
      if (!verifyPasswordScrypt(password, subHash)) {
        res.status(403).json({ error: 'Incorrect Sub-Admin password.' });
        return;
      }
    }

    const sessionToken = issueAdminSessionToken({
      uid: caller.uid,
      email: caller.email,
      role: access.role,
      canApprovePayments: access.permissions.canApprovePayments,
      canApproveWithdrawals: access.permissions.canApproveWithdrawals,
    });

    res.json({
      sessionToken,
      role: access.role,
      permissions: access.permissions,
    });
  });

  app.post('/api/admin/change-master-password', async (req: Request, res: Response) => {
    const caller = await verifyFirebaseIdToken(req);
    if (!caller) {
      res.status(401).json({ error: 'Valid Firebase session required.' });
      return;
    }
    const sessionHeader = req.headers['x-admin-session'];
    const sessionTokenIn = typeof sessionHeader === 'string' ? sessionHeader : '';
    const session = verifyAdminSessionToken(sessionTokenIn, caller.uid);
    if (!session || session.role !== 'super_admin') {
      res.status(403).json({ error: 'Unlocked Super Admin session required.' });
      return;
    }
    const envPasscode = (process.env.ADMIN_PANEL_PASSCODE || '').trim();
    if (envPasscode) {
      res.status(409).json({
        error: 'Password is managed via ADMIN_PANEL_PASSCODE environment secret. Update it in Secrets to change.',
      });
      return;
    }

    const body = req.body as { currentPassword?: unknown; newPassword?: unknown };
    const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
    if (newPassword.length < 6 || newPassword.length > 128) {
      res.status(400).json({ error: 'New password must be between 6 and 128 characters.' });
      return;
    }

    const masterDoc = await fetchFirestoreDoc('adminCredentials/master', caller.idToken);
    const storedHash = typeof masterDoc.data?.passwordHash === 'string' ? masterDoc.data.passwordHash : '';
    if (!masterDoc.exists || !storedHash || !verifyPasswordScrypt(currentPassword, storedHash)) {
      res.status(403).json({ error: 'Current Main Admin password is incorrect.' });
      return;
    }

    const nextHash = hashPasswordScrypt(newPassword);
    const saved = await writeMasterCredentialDoc(
      { passwordHash: nextHash, updatedBy: caller.uid, isCreate: false },
      caller.idToken,
    );
    if (!saved.ok) {
      res.status(500).json({ error: saved.error || 'Failed to update Main Admin password.' });
      return;
    }

    const freshSessionToken = issueAdminSessionToken({
      uid: caller.uid,
      email: caller.email,
      role: 'super_admin',
      canApprovePayments: true,
      canApproveWithdrawals: true,
    });
    res.json({ ok: true, sessionToken: freshSessionToken });
  });

  app.post('/api/admin/subadmins/hash-password', async (req: Request, res: Response) => {
    const caller = await verifyFirebaseIdToken(req);
    if (!caller) {
      res.status(401).json({ error: 'Valid Firebase session required.' });
      return;
    }
    const sessionHeader = req.headers['x-admin-session'];
    const sessionTokenIn = typeof sessionHeader === 'string' ? sessionHeader : '';
    const session = verifyAdminSessionToken(sessionTokenIn, caller.uid);
    if (!session || session.role !== 'super_admin') {
      res.status(403).json({ error: 'Unlocked Super Admin session required.' });
      return;
    }
    const access = await resolveAdminAccess(caller);
    if (!access.authorized || access.role !== 'super_admin') {
      res.status(403).json({ error: 'Only Main Admin can create or reset Sub-Admin passwords.' });
      return;
    }

    const body = req.body as { password?: unknown };
    const password = typeof body.password === 'string' ? body.password : '';
    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'Sub-Admin password must be between 6 and 128 characters.' });
      return;
    }
    res.json({ passwordHash: hashPasswordScrypt(password) });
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
