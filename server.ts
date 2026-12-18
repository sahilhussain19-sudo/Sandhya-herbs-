import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { and, asc, count, desc, eq, gt, gte, ilike, inArray, lte, ne, or, sql } from 'drizzle-orm';
import express from 'express';
import type { Request, Response } from 'express';
import { db } from './src/db/index.ts';
import {
  adminCredentials,
  catalog,
  commissions,
  depositRequests,
  franchiseDistricts,
  franchiseInquiries,
  franchiseLevels,
  genealogyNodes,
  heroSlides,
  jointCarePackages,
  mlmLevels,
  monthlyReports,
  notifications,
  orders,
  rankRewards,
  subAdmins,
  systemConfig,
  users,
  withdrawalRequests,
} from './src/db/schema.ts';
import { ensureSeedData, SEED_FRANCHISE_DISTRICTS } from './src/db/seedDefaults.ts';
import {
  attachUnilevelDirectSlot,
  ensureUserAndDirectsSyncedInGenealogy,
  generateUniqueMemberCode,
  getOrCreateGoogleUser,
  getUserByUid,
  makeServerMemberCode,
  makeServerMonthKey,
  makeServerMonthLabel,
  resolveSponsorReference,
  sanitizePublicUser,
} from './src/db/users.ts';
import {
  ADMIN_SESSION_COOKIE,
  BOOTSTRAP_ADMIN_EMAIL,
  PARTNER_SESSION_COOKIE,
  getSessionSecret,
  initPersistentSessionSecret,
  isTrustedCookieRequest,
  issuePartnerSessionToken,
  parseCookies,
  requireAuth,
  resolveBearerUser,
  type AuthRequest,
} from './src/middleware/auth.ts';
import { JOINT_CARE_PACKAGES } from './src/core/jointCarePackages.ts';
import {
  FRANCHISE_PACKAGE_TIERS,
  resolveFranchisePackageTier,
} from './src/core/franchisePayoutUtils.ts';
import { adminAuth } from './src/lib/firebase-admin.ts';


const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const PAYMENT_SECRET = process.env.PAYMENT_HMAC_SECRET || crypto.randomBytes(32).toString('hex');

function getAdminSessionSecret(): string {
  return (process.env.ADMIN_SESSION_SECRET || process.env.PAYMENT_HMAC_SECRET || getSessionSecret()).trim();
}

function isHttpsRequest(req: Request): boolean {
  const proto = (req.headers['x-forwarded-proto'] || '').toString().split(',')[0].trim().toLowerCase();
  return Boolean(req.secure || proto === 'https');
}

function formatCookieHeader(name: string, value: string, maxAgeSec: number, isHttps: boolean): string {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
  ];
  if (maxAgeSec <= 0) {
    parts.push('Max-Age=0');
  }
  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  return parts.join('; ');
}

function setPartnerCookie(req: Request, res: Response, token: string): void {
  res.append('Set-Cookie', formatCookieHeader(PARTNER_SESSION_COOKIE, token, 7 * 24 * 60 * 60, isHttpsRequest(req)));
}

function setAdminCookie(req: Request, res: Response, token: string): void {
  res.append('Set-Cookie', formatCookieHeader(ADMIN_SESSION_COOKIE, token, 8 * 60 * 60, isHttpsRequest(req)));
}

function clearSessionCookies(req: Request, res: Response): void {
  const isHttps = isHttpsRequest(req);
  res.append('Set-Cookie', formatCookieHeader(PARTNER_SESSION_COOKIE, '', 0, isHttps));
  res.append('Set-Cookie', formatCookieHeader(ADMIN_SESSION_COOKIE, '', 0, isHttps));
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

function escapeCsvCell(val: unknown): string {
  const raw = val === null || val === undefined ? '' : String(val);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function issueAdminSessionToken(claims: Omit<AdminSessionClaims, 'exp'>): string {
  const payload: AdminSessionClaims = {
    ...claims,
    exp: Date.now() + 8 * 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getAdminSessionSecret()).update(encoded).digest('hex');
  return `${encoded}.${sig}`;
}

function verifyAdminSessionToken(token: string | undefined, expectedUid: string): AdminSessionClaims | null {
  if (!token || typeof token !== 'string') return null;
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const encoded = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!encoded || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', getAdminSessionSecret()).update(encoded).digest('hex');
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

function normalizePhone10(rawPhone: string): string {
  const digits = rawPhone.replace(/\D/g, '');
  if (digits.length < 10) return '';
  return digits.slice(-10);
}

const loginAttemptBuckets = new Map<string, { count: number; resetAt: number }>();

function checkLoginRateLimit(ipKey: string, maxAttempts = 35): boolean {
  const now = Date.now();
  if (loginAttemptBuckets.size > 2000) {
    for (const [key, bucket] of loginAttemptBuckets.entries()) {
      if (bucket.resetAt < now) {
        loginAttemptBuckets.delete(key);
      }
    }
  }
  const existing = loginAttemptBuckets.get(ipKey);
  if (!existing || existing.resetAt < now) {
    loginAttemptBuckets.set(ipKey, { count: 1, resetAt: now + 10 * 60 * 1000 });
    return true;
  }
  if (existing.count >= maxAttempts) {
    return false;
  }
  existing.count += 1;
  return true;
}

const SAFE_MEDIA_URL_RE = /^(\/(?!\/)|https?:\/\/|data:image\/(png|jpeg|jpg|webp|gif);base64,)/i;

function sanitizeSafeMediaUrl(raw: unknown, maxLen: number): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (!SAFE_MEDIA_URL_RE.test(trimmed)) return null;
  return trimmed.slice(0, maxLen);
}

async function resolveAdminAccessFromDb(
  uid: string,
  email: string,
  emailVerified = true,
): Promise<{
  authorized: boolean;
  role: 'super_admin' | 'sub_admin' | null;
  permissions: AdminPermissions;
  subAdminHash?: string;
}> {
  const cleanEmail = (email || '').trim().toLowerCase();
  if (emailVerified && cleanEmail === BOOTSTRAP_ADMIN_EMAIL) {
    return {
      authorized: true,
      role: 'super_admin',
      permissions: { canApprovePayments: true, canApproveWithdrawals: true },
    };
  }
  const userRow = await getUserByUid(uid);
  if (userRow?.role === 'admin') {
    return {
      authorized: true,
      role: 'super_admin',
      permissions: { canApprovePayments: true, canApproveWithdrawals: true },
    };
  }
  const [subRow] = await db.select().from(subAdmins).where(eq(subAdmins.uid, uid)).limit(1);
  if (subRow && subRow.active && subRow.passwordHash && (subRow.canApprovePayments || subRow.canApproveWithdrawals)) {
    return {
      authorized: true,
      role: 'sub_admin',
      permissions: {
        canApprovePayments: subRow.canApprovePayments,
        canApproveWithdrawals: subRow.canApproveWithdrawals,
      },
      subAdminHash: subRow.passwordHash,
    };
  }
  return {
    authorized: false,
    role: null,
    permissions: { canApprovePayments: false, canApproveWithdrawals: false },
  };
}

function getAdminSessionFromReq(req: AuthRequest): AdminSessionClaims | null {
  if (!req.user) return null;
  const header = req.headers['x-admin-session'];
  const headerToken = typeof header === 'string' ? header : '';
  if (headerToken) {
    return verifyAdminSessionToken(headerToken, req.user.uid);
  }
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[ADMIN_SESSION_COOKIE];
  if (!cookieToken) return null;
  const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase());
  if (isMutation && !isTrustedCookieRequest(req)) {
    return null;
  }
  return verifyAdminSessionToken(cookieToken, req.user.uid);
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
  activatesPartnerId: boolean;
  summary: string;
  createdAt: number;
  expiresAt: number;
}

function isPackageCatalogItem(params: {
  itemId: string;
  hasJointPkg: boolean;
}): boolean {
  const { itemId, hasJointPkg } = params;
  if (hasJointPkg) return true;
  if (itemId.startsWith('pkg-joint-')) return true;
  return false;
}

function sanitizeUserSenderNote(raw: unknown, maxLen = 140): string {
  if (typeof raw !== 'string') return '';
  return raw
    .replace(/\[(?:PackageActivation|Starter\s*Package|ID\s*Activation|Package:|Product:|Item:|OrderID:)[^\]]*\]/gi, '')
    .trim()
    .slice(0, maxLen);
}

const JOINT_CARE_MAP = new Map(JOINT_CARE_PACKAGES.map((pkg) => [pkg.id, pkg]));

const FALLBACK_PRICES: Record<string, { price: number; directCommission: number; type: 'product' | 'service' }> = {
  'svc-spine-decompression': { price: 1800, directCommission: 220, type: 'service' },
  'svc-sports-rehab': { price: 1400, directCommission: 150, type: 'service' },
  'svc-laser-electro': { price: 1200, directCommission: 120, type: 'service' },
  'prd-complete-joint-care-kit': { price: 1499, directCommission: 180, type: 'product' },
  'prd-joint-relief-oil': { price: 799, directCommission: 96, type: 'product' },
  'prd-gond-siyaah-row': { price: 899, directCommission: 108, type: 'product' },
  'pkg-1500-starter': { price: 1500, directCommission: 180, type: 'product' },
  ...Object.fromEntries(
    JOINT_CARE_PACKAGES.map((pkg) => [
      pkg.id,
      {
        price: pkg.priceInr,
        directCommission: Math.round((pkg.priceInr * 12) / 100),
        type: (pkg.sessionsCount > 0 ? 'service' : 'product') as 'product' | 'service',
      },
    ]),
  ),
};

const LOCKED_PACKAGE_IDS = new Set([
  'pkg-1500-starter',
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

async function safeRunFranchiseInquiryQuery<T>(
  primaryFn: () => Promise<T[]>,
  fallbackFn: () => Promise<T[]>,
): Promise<T[]> {
  try {
    return await primaryFn();
  } catch (err: unknown) {
    const code = (err as { code?: string; cause?: { code?: string } })?.code ||
      (err as { cause?: { code?: string } })?.cause?.code;
    if (code === '42703') {
      try {
        await db.execute(
          sql`ALTER TABLE franchise_inquiries ADD COLUMN IF NOT EXISTS package_amount_inr integer NOT NULL DEFAULT 500000`,
        );
        await db.execute(
          sql`ALTER TABLE franchise_inquiries ADD COLUMN IF NOT EXISTS package_label text`,
        );
        return await primaryFn();
      } catch {
        return await fallbackFn().catch(() => []);
      }
    }
    throw err;
  }
}

const BASE_FRANCHISE_INQUIRY_COLS = {
  id: franchiseInquiries.id,
  userId: franchiseInquiries.userId,
  applicantName: franchiseInquiries.applicantName,
  phone: franchiseInquiries.phone,
  email: franchiseInquiries.email,
  stateCode: franchiseInquiries.stateCode,
  stateName: franchiseInquiries.stateName,
  districtName: franchiseInquiries.districtName,
  sponsorCode: franchiseInquiries.sponsorCode,
  notes: franchiseInquiries.notes,
  status: franchiseInquiries.status,
  adminNote: franchiseInquiries.adminNote,
  reviewedBy: franchiseInquiries.reviewedBy,
  createdAt: franchiseInquiries.createdAt,
  updatedAt: franchiseInquiries.updatedAt,
};

async function ensureSeedDataSafe(): Promise<void> {
  try {
    await ensureSeedData();
  } catch (seedErr) {
    console.warn('Database seed/sync deferred:', seedErr);
  }
}

async function startServer() {
  await ensureSeedDataSafe();
  await initPersistentSessionSecret();
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use((_req: Request, res: Response, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });
  app.use(express.json({ limit: '2mb' }));
  app.use('/api', (_req: Request, res: Response, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    next();
  });

  app.get('/api/health', async (_req: Request, res: Response) => {
    try {
      await db.execute(sql`SELECT 1`);
      const tableCountRes = await db.execute(
        sql`SELECT count(*)::int AS cnt FROM information_schema.tables WHERE table_schema = 'public'`,
      );
      const userCountRes = await db.select({ value: count() }).from(users);
      const nodeCountRes = await db.select({ value: count() }).from(genealogyNodes);
      const firstTableRow = (tableCountRes.rows?.[0] || {}) as { cnt?: number };
      res.json({
        status: 'ok',
        service: 'sandhya-herbs-api',
        database: 'postgresql',
        databaseConnected: true,
        tablesCount: Number(firstTableRow.cnt || 0),
        usersCount: Number(userCountRes[0]?.value || 0),
        genealogyNodesCount: Number(nodeCountRes[0]?.value || 0),
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      console.error('Health check database failure:', err);
      res.status(503).json({
        status: 'degraded',
        service: 'sandhya-herbs-api',
        database: 'postgresql',
        databaseConnected: false,
        timestamp: new Date().toISOString(),
      });
    }
  });

  // Public bootstrap data (catalog, hero slides, MLM chart, ranks, franchise slots & config)
  app.get('/api/public/bootstrap', async (_req: Request, res: Response) => {
    try {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
      await ensureSeedDataSafe();
      const [
        catalogRows,
        packageRows,
        slideRows,
        levelRows,
        rankRows,
        configRows,
        districtRows,
        frLevelRows,
        nodeRows,
      ] = await Promise.all([
        db.select().from(catalog).where(gt(catalog.price, 0)).limit(100),
        db
          .select()
          .from(jointCarePackages)
          .orderBy(asc(jointCarePackages.order), asc(jointCarePackages.priceInr))
          .limit(100)
          .catch(() => JOINT_CARE_PACKAGES.map((pkg, idx) => ({ ...pkg, order: pkg.order ?? idx + 1, updatedAt: new Date() }))),
        db.select().from(heroSlides).where(gte(heroSlides.order, 0)).orderBy(asc(heroSlides.order)).limit(30),
        db.select().from(mlmLevels).where(gte(mlmLevels.level, 1)).orderBy(asc(mlmLevels.level)).limit(20),
        db
          .select()
          .from(rankRewards)
          .where(gte(rankRewards.order, 1))
          .orderBy(asc(rankRewards.order))
          .limit(50)
          .catch(() => []),
        db.select().from(systemConfig).where(eq(systemConfig.id, 'default')).limit(1),
        db
          .select()
          .from(franchiseDistricts)
          .where(inArray(franchiseDistricts.status, ['open', 'vacant']))
          .limit(300),
        db
          .select()
          .from(franchiseLevels)
          .where(and(gte(franchiseLevels.level, 1), lte(franchiseLevels.level, 5)))
          .orderBy(asc(franchiseLevels.level))
          .limit(5),
        db
          .select()
          .from(genealogyNodes)
          .where(inArray(genealogyNodes.status, ['active', 'pending', 'suspended']))
          .orderBy(asc(genealogyNodes.createdAt))
          .limit(5000),
      ]);

      districtRows.sort(
        (a, b) => a.stateName.localeCompare(b.stateName) || a.districtName.localeCompare(b.districtName),
      );

      res.json({
        catalog: catalogRows,
        jointCarePackages: packageRows,
        heroSlides: slideRows,
        mlmLevels: levelRows,
        rankRewards: rankRows,
        systemConfig: configRows[0] || null,
        franchiseDistricts: districtRows,
        franchiseLevels: frLevelRows,
        genealogyNodes: nodeRows,
      });
    } catch (err) {
      console.error('Failed to load public bootstrap:', err);
      res.status(500).json({ error: 'Unable to load storefront data.' });
    }
  });

  // Lightweight public sponsor verification (returns Partner ID & display name only; no PII)
  app.get('/api/auth/resolve-sponsor', async (req: Request, res: Response) => {
    try {
      const rawCode = typeof req.query.code === 'string' ? req.query.code.trim().slice(0, 200) : '';
      if (!rawCode) {
        res.json({ found: false });
        return;
      }
      const resolved = await resolveSponsorReference(rawCode);
      if (!resolved) {
        res.json({ found: false });
        return;
      }
      res.json({
        found: true,
        memberCode: resolved.memberCode,
        displayName: resolved.displayName,
      });
    } catch (err) {
      console.error('Sponsor lookup failed:', err);
      res.status(500).json({ found: false, error: 'Unable to verify referral code right now.' });
    }
  });

  // Partner registration directly into PostgreSQL (works for self-signup AND upline registering downline users)
  app.post('/api/auth/register-partner', async (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkLoginRateLimit(`reg:${clientIp}`, 60)) {
      res.status(429).json({ error: 'Too many registration attempts. Please wait a few minutes and try again.' });
      return;
    }
    try {
      await ensureSeedDataSafe();
      const body = req.body as {
        displayName?: unknown;
        phone?: unknown;
        email?: unknown;
        password?: unknown;
        sponsorCode?: unknown;
        preferredLeg?: unknown;
        language?: unknown;
        staySignedOut?: unknown;
      };
      const staySignedOut = Boolean(body.staySignedOut);

      const cleanName = typeof body.displayName === 'string' ? body.displayName.trim().slice(0, 120) : '';
      if (cleanName.length < 2) {
        res.status(400).json({ error: 'Please enter full name (at least 2 characters).' });
        return;
      }

      const rawPhone = typeof body.phone === 'string' ? body.phone.trim() : '';
      const phone10 = normalizePhone10(rawPhone);
      if (!/^\d{10}$/.test(phone10)) {
        res.status(400).json({ error: 'Please enter a valid 10-digit mobile / WhatsApp number.' });
        return;
      }

      const password = typeof body.password === 'string' ? body.password : '';
      if (password.length < 6 || password.length > 72) {
        res.status(400).json({ error: 'Password must be between 6 and 72 characters.' });
        return;
      }

      const rawEmail = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const hasCustomEmail = rawEmail.length > 0;
      if (hasCustomEmail && !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(rawEmail)) {
        res.status(400).json({ error: 'Please enter a valid email address or leave email blank.' });
        return;
      }
      if (rawEmail === BOOTSTRAP_ADMIN_EMAIL) {
        res.status(403).json({ error: 'Reserved administrator email cannot be registered here.' });
        return;
      }

      const loginEmail = hasCustomEmail ? rawEmail.slice(0, 200) : `m${phone10}@member.sandhyaherbs.in`;

      const existingPhone = await db
        .select({ uid: users.uid })
        .from(users)
        .where(
          inArray(users.phone, [phone10, `+91${phone10}`, `91${phone10}`, `0${phone10}`]),
        )
        .limit(1);
      if (existingPhone.length > 0) {
        res.status(409).json({
          error: 'This mobile number is already registered. Please Sign In using your mobile number and password.',
        });
        return;
      }

      if (hasCustomEmail) {
        const existingEmail = await db
          .select({ uid: users.uid })
          .from(users)
          .where(ilike(users.email, loginEmail))
          .limit(1);
        if (existingEmail.length > 0) {
          res.status(409).json({
            error: 'This email address is already registered. Please Sign In instead.',
          });
          return;
        }
      }

      const caller = await resolveBearerUser(req);
      let callerSponsorCode = '';
      if (caller) {
        const callerRow = await getUserByUid(caller.uid);
        callerSponsorCode = callerRow?.memberCode || '';
      }

      const explicitSponsorRaw = typeof body.sponsorCode === 'string' ? body.sponsorCode.trim() : '';
      const hasExplicitSponsorInput = explicitSponsorRaw.length > 0;
      const effectiveSponsorInput = hasExplicitSponsorInput ? explicitSponsorRaw : callerSponsorCode;

      const language: 'en' | 'hi' | 'hg' =
        body.language === 'hi' || body.language === 'hg' ? body.language : 'en';

      const newUid = `usr-${crypto.randomBytes(8).toString('hex')}`;
      const memberCode = await generateUniqueMemberCode(cleanName, newUid.replace(/^usr-/, ''));
      const passwordHash = hashPasswordScrypt(password);
      const monthKey = makeServerMonthKey();

      let sponsorUid = '';
      let sponsorCode = '';
      let sponsorDisplayName = '';

      if (effectiveSponsorInput) {
        const resolvedSponsor = await resolveSponsorReference(effectiveSponsorInput, newUid);
        if (resolvedSponsor) {
          sponsorUid = resolvedSponsor.uid;
          sponsorCode = resolvedSponsor.memberCode;
          sponsorDisplayName = resolvedSponsor.displayName;
        } else if (hasExplicitSponsorInput) {
          res.status(400).json({
            error:
              'Referral / Sponsor Code not found. Please enter a valid Partner ID (e.g. RAHUL-482 or KC-...) or upline 10-digit mobile number, or leave it blank.',
          });
          return;
        }
      }

      const slot = attachUnilevelDirectSlot(sponsorUid);

      const createdUser = await db.transaction(async (tx) => {
        const [inserted] = await tx
          .insert(users)
          .values({
            uid: newUid,
            email: loginEmail,
            phone: phone10,
            passwordHash,
            displayName: cleanName,
            role: 'member',
            memberCode,
            sponsorUid: sponsorUid || null,
            sponsorCode,
            rank: 'Associate',
            status: 'pending',
            language,
            pushEnabled: false,
          })
          .returning();

        await tx.insert(genealogyNodes).values({
          uid: newUid,
          memberCode,
          displayName: cleanName,
          rank: 'Associate',
          sponsorUid,
          parentNodeId: slot.parentNodeId,
          leg: slot.leg,
          leftSales: 0,
          rightSales: 0,
          personalSales: 0,
          status: 'pending',
          joinedMonth: monthKey,
        });

        await tx.insert(notifications).values({
          id: `notif-${newUid}-welcome`,
          userId: newUid,
          title: 'Welcome to Sandhya Herbs',
          body: sponsorCode
            ? `Your partner ID ${memberCode} is registered (Pending Activation) under ${sponsorDisplayName} (${sponsorCode}). Activate via Wallet or Deposit.`
            : `Your partner ID ${memberCode} is registered (Pending Activation). Activate via Wallet or Deposit.`,
          category: 'system',
          read: false,
        });

        if (sponsorUid && sponsorUid !== newUid) {
          await tx.insert(notifications).values({
            id: `notif-ref-${newUid.slice(0, 12)}-${Date.now()}`,
            userId: sponsorUid,
            title: 'New Direct Referral Registered',
            body: `${cleanName} (${memberCode}) joined directly under ${sponsorCode}.`,
            category: 'genealogy',
            read: false,
          });
        }

        return inserted;
      });

      const token = issuePartnerSessionToken({
        uid: createdUser.uid,
        email: createdUser.email,
        name: createdUser.displayName,
      });

      if (!staySignedOut) {
        setPartnerCookie(req, res, token);
      }

      res.status(201).json({
        uid: createdUser.uid,
        memberCode: createdUser.memberCode,
        displayName: createdUser.displayName,
        phone: phone10,
        loginEmail,
        hasCustomEmail,
        sponsorCode,
        leg: slot.leg,
        token,
        user: sanitizePublicUser(createdUser),
      });
    } catch (err) {
      const pgCode = (err as { code?: string; cause?: { code?: string } } | null)?.code ||
        (err as { cause?: { code?: string } } | null)?.cause?.code;
      if (pgCode === '23505') {
        res.status(409).json({
          error: 'This mobile number or email is already registered. Please Sign In instead.',
        });
        return;
      }
      console.error('Partner registration error:', err);
      res.status(500).json({ error: 'Unable to register partner right now. Please try again.' });
    }
  });

  // Partner login via Mobile Number, Email, or Partner ID + Password
  app.post('/api/auth/password-login', async (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkLoginRateLimit(clientIp)) {
      res.status(429).json({ error: 'Too many login attempts. Please wait a few minutes and try again.' });
      return;
    }

    try {
      await ensureSeedDataSafe();
      const body = req.body as { identifier?: unknown; password?: unknown };
      const rawIdentifier = typeof body.identifier === 'string' ? body.identifier.trim() : '';
      const password = typeof body.password === 'string' ? body.password : '';

      if (!rawIdentifier || !password) {
        res.status(400).json({ error: 'Please enter your mobile number or email and password.' });
        return;
      }

      const compactIdentifier = rawIdentifier.replace(/\s+/g, '');
      let userRow = null;
      if (rawIdentifier.includes('@')) {
        const cleanEmail = rawIdentifier.toLowerCase();
        if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(cleanEmail)) {
          res.status(400).json({ error: 'Please enter a valid email address or 10-digit mobile number.' });
          return;
        }
        const rows = await db.select().from(users).where(ilike(users.email, cleanEmail)).limit(1);
        userRow = rows[0] || null;
      } else if (/[a-zA-Z]/.test(compactIdentifier) && /^[a-zA-Z0-9_-]{3,24}$/.test(compactIdentifier)) {
        const cleanCode = compactIdentifier.toUpperCase();
        const nameDigitsMatch = /^([A-Z]{2,10})(\d{3,5})$/.exec(cleanCode);
        const altCode = nameDigitsMatch ? `${nameDigitsMatch[1]}-${nameDigitsMatch[2]}` : cleanCode;
        const rows = await db
          .select()
          .from(users)
          .where(
            altCode !== cleanCode
              ? or(ilike(users.memberCode, cleanCode), ilike(users.memberCode, altCode))
              : ilike(users.memberCode, cleanCode),
          )
          .limit(1);
        userRow = rows[0] || null;
      } else {
        const phone10 = normalizePhone10(rawIdentifier);
        if (!/^\d{10}$/.test(phone10)) {
          res.status(400).json({ error: 'Please enter a valid 10-digit mobile number or email address.' });
          return;
        }
        const rows = await db
          .select()
          .from(users)
          .where(
            inArray(users.phone, [phone10, `+91${phone10}`, `91${phone10}`, `0${phone10}`]),
          )
          .limit(1);
        userRow = rows[0] || null;
      }

      if (!userRow) {
        res.status(401).json({ error: 'Invalid mobile number, email, or password.' });
        return;
      }
      if (!userRow.passwordHash) {
        res.status(401).json({
          error:
            'This account uses Google Sign-In and has no password set yet. Please tap "Continue with Google".',
        });
        return;
      }
      if (!verifyPasswordScrypt(password, userRow.passwordHash)) {
        res.status(401).json({ error: 'Invalid mobile number, email, or password.' });
        return;
      }

      if (userRow.status === 'suspended') {
        res.status(403).json({ error: 'This partner account is currently suspended. Contact clinic support.' });
        return;
      }

      const token = issuePartnerSessionToken({
        uid: userRow.uid,
        email: userRow.email,
        name: userRow.displayName,
      });

      setPartnerCookie(req, res, token);

      res.json({
        token,
        loginEmail: userRow.email,
        user: sanitizePublicUser(userRow),
      });
    } catch (err) {
      console.error('Password login error:', err);
      res.status(500).json({ error: 'Unable to verify credentials right now. Please try again.' });
    }
  });

  // Google Sign-In session synchronization into PostgreSQL
  app.post('/api/auth/google-session', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      await ensureSeedDataSafe();
      const body = req.body as {
        displayName?: unknown;
        phone?: unknown;
        sponsorCode?: unknown;
        preferredLeg?: unknown;
        language?: unknown;
      };
      const caller = req.user!;
      const profile = await getOrCreateGoogleUser({
        uid: caller.uid,
        email: caller.email,
        emailVerified: caller.emailVerified,
        displayName: typeof body.displayName === 'string' ? body.displayName : caller.name,
        phone: typeof body.phone === 'string' ? normalizePhone10(body.phone) || undefined : undefined,
        sponsorCode: typeof body.sponsorCode === 'string' ? body.sponsorCode : undefined,
        preferredLeg:
          body.preferredLeg === 'left' || body.preferredLeg === 'right' ? body.preferredLeg : 'auto',
        language: body.language === 'hi' ? 'hi' : 'en',
      });
      const token = issuePartnerSessionToken({
        uid: profile.uid,
        email: profile.email,
        name: profile.displayName,
      });
      setPartnerCookie(req, res, token);

      let adminSessionToken: string | undefined;
      let adminRole: 'super_admin' | 'sub_admin' | undefined;
      const cookies = parseCookies(req.headers.cookie);
      const rawAdminCookie = cookies[ADMIN_SESSION_COOKIE];
      if (rawAdminCookie) {
        const admClaims = verifyAdminSessionToken(rawAdminCookie, profile.uid);
        if (admClaims) {
          adminSessionToken = issueAdminSessionToken({
            uid: admClaims.uid,
            email: admClaims.email,
            role: admClaims.role,
            canApprovePayments: admClaims.canApprovePayments,
            canApproveWithdrawals: admClaims.canApproveWithdrawals,
          });
          adminRole = admClaims.role;
          setAdminCookie(req, res, adminSessionToken);
        }
      }

      res.json({
        user: sanitizePublicUser(profile),
        token,
        ...(adminSessionToken ? { adminSessionToken, adminRole } : {}),
      });
    } catch (err) {
      console.error('Google session sync failed:', err);
      res.status(500).json({ error: 'Unable to synchronize partner account.' });
    }
  });

  // Restore session silently from HttpOnly cookie or Bearer header across browser refreshes
  app.get('/api/auth/session', async (req: Request, res: Response) => {
    try {
      await ensureSeedDataSafe();
      const caller = await resolveBearerUser(req);
      if (!caller) {
        res.json({ authenticated: false });
        return;
      }
      const userRow = await getUserByUid(caller.uid);
      if (!userRow || userRow.status === 'suspended') {
        clearSessionCookies(req, res);
        res.json({ authenticated: false });
        return;
      }

      const token = issuePartnerSessionToken({
        uid: userRow.uid,
        email: userRow.email,
        name: userRow.displayName,
      });
      setPartnerCookie(req, res, token);

      let adminSessionToken: string | undefined;
      let adminRole: 'super_admin' | 'sub_admin' | undefined;
      const cookies = parseCookies(req.headers.cookie);
      const rawAdminCookie = cookies[ADMIN_SESSION_COOKIE];
      if (rawAdminCookie) {
        const admClaims = verifyAdminSessionToken(rawAdminCookie, userRow.uid);
        if (admClaims) {
          adminSessionToken = issueAdminSessionToken({
            uid: admClaims.uid,
            email: admClaims.email,
            role: admClaims.role,
            canApprovePayments: admClaims.canApprovePayments,
            canApproveWithdrawals: admClaims.canApproveWithdrawals,
          });
          adminRole = admClaims.role;
          setAdminCookie(req, res, adminSessionToken);
        }
      }

      res.json({
        authenticated: true,
        token,
        user: sanitizePublicUser(userRow),
        ...(adminSessionToken ? { adminSessionToken, adminRole } : {}),
      });
    } catch (err) {
      console.error('Session restore failed:', err);
      res.json({ authenticated: false });
    }
  });

  app.post('/api/auth/logout', (req: Request, res: Response) => {
    const cookies = parseCookies(req.headers.cookie);
    const hasSessionCookie = Boolean(cookies[PARTNER_SESSION_COOKIE] || cookies[ADMIN_SESSION_COOKIE]);
    if (hasSessionCookie && !isTrustedCookieRequest(req)) {
      res.status(403).json({ error: 'Invalid logout request origin.' });
      return;
    }
    clearSessionCookies(req, res);
    res.json({ ok: true });
  });

  // Authenticated member workspace state
  app.get('/api/me/state', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      await ensureSeedDataSafe();
      const caller = req.user!;
      let userRow = await getUserByUid(caller.uid);
      if (!userRow) {
        userRow = await getOrCreateGoogleUser({
          uid: caller.uid,
          email: caller.email,
          emailVerified: caller.emailVerified,
          displayName: caller.name,
        });
      } else {
        await ensureUserAndDirectsSyncedInGenealogy(userRow);
      }

      const [
        nodeRows,
        myOrders,
        myCommissions,
        myDeposits,
        myWithdrawals,
        myNotifs,
        reportRows,
        myFranchiseInquiries,
        cfgRows,
      ] = await Promise.all([
        db
          .select()
          .from(genealogyNodes)
          .where(inArray(genealogyNodes.status, ['active', 'pending', 'suspended']))
          .orderBy(asc(genealogyNodes.createdAt))
          .limit(5000),
        db.select().from(orders).where(eq(orders.userId, caller.uid)).orderBy(desc(orders.createdAt)).limit(100),
        db
          .select()
          .from(commissions)
          .where(eq(commissions.userId, caller.uid))
          .orderBy(desc(commissions.createdAt))
          .limit(100),
        db
          .select()
          .from(depositRequests)
          .where(eq(depositRequests.userId, caller.uid))
          .orderBy(desc(depositRequests.createdAt))
          .limit(100),
        db
          .select()
          .from(withdrawalRequests)
          .where(eq(withdrawalRequests.userId, caller.uid))
          .orderBy(desc(withdrawalRequests.createdAt))
          .limit(100),
        db
          .select()
          .from(notifications)
          .where(eq(notifications.userId, caller.uid))
          .orderBy(desc(notifications.createdAt))
          .limit(60),
        db.select().from(monthlyReports).orderBy(asc(monthlyReports.monthKey)).limit(24),
        safeRunFranchiseInquiryQuery(
          () =>
            db
              .select()
              .from(franchiseInquiries)
              .where(eq(franchiseInquiries.userId, caller.uid))
              .orderBy(desc(franchiseInquiries.createdAt))
              .limit(50),
          async () =>
            (
              await db
                .select(BASE_FRANCHISE_INQUIRY_COLS)
                .from(franchiseInquiries)
                .where(eq(franchiseInquiries.userId, caller.uid))
                .orderBy(desc(franchiseInquiries.createdAt))
                .limit(50)
            ).map((r) => ({ ...r, packageAmountInr: 500000, packageLabel: null })),
        ),
        db.select().from(systemConfig).where(eq(systemConfig.id, 'default')).limit(1),
      ]);

      const defaultPkgFee = Math.max(10000, Number(cfgRows[0]?.franchisePackageFeeInr) || 500000);
      const frCommissions = myCommissions.filter(
        (c) => c.id.startsWith('com-fr-') || /^Franchise Level \d+/i.test(c.description),
      );
      const linkedInqIds = Array.from(
        new Set(
          frCommissions
            .map((c) => c.sourceOrderId)
            .filter((v): v is string => typeof v === 'string' && v.length > 0),
        ),
      );

      const linkedInqRows =
        linkedInqIds.length > 0
          ? await safeRunFranchiseInquiryQuery(
              () => db.select().from(franchiseInquiries).where(inArray(franchiseInquiries.id, linkedInqIds)),
              async () =>
                (
                  await db
                    .select(BASE_FRANCHISE_INQUIRY_COLS)
                    .from(franchiseInquiries)
                    .where(inArray(franchiseInquiries.id, linkedInqIds))
                ).map((r) => ({ ...r, packageAmountInr: 500000, packageLabel: null })),
            )
          : [];
      const inquiryById = new Map(linkedInqRows.map((i) => [i.id, i]));

      const buyerUids = Array.from(new Set(linkedInqRows.map((i) => i.userId).filter(Boolean)));
      const buyerUsers =
        buyerUids.length > 0
          ? await db
              .select({
                uid: users.uid,
                memberCode: users.memberCode,
                displayName: users.displayName,
              })
              .from(users)
              .where(inArray(users.uid, buyerUids))
          : [];
      const buyerByUid = new Map(buyerUsers.map((u) => [u.uid, u]));

      const franchisePayoutDetails = frCommissions.map((c) => {
        const inq = c.sourceOrderId ? inquiryById.get(c.sourceOrderId) : undefined;
        const buyerUser = inq ? buyerByUid.get(inq.userId) : undefined;
        const lvlMatch = c.description.match(/Franchise Level (\d+)/i) || c.id.match(/-l(\d+)-/i);
        const rateMatch = c.description.match(/\((\d+(?:\.\d+)?)%\)/);
        const pkgMatch = c.description.match(/Pkg\s*₹?([\d,]+)/i);
        const idMatch = c.description.match(/ID\s+([A-Z0-9-]+)/i);
        const locMatch = c.description.match(/(?:—|·)\s*([^,—·]+),\s*([A-Za-z\s]+)$/);

        const level = Math.max(1, Math.min(5, Number(lvlMatch?.[1]) || 1));
        const ratePct = Number(rateMatch?.[1]) || 0;
        const earnedAmount = Number(c.amount) || 0;
        const parsedPkg = pkgMatch ? Number(pkgMatch[1].replace(/,/g, '')) : 0;
        const inqPkg = Number(inq?.packageAmountInr) || 0;
        const franchiseAmount =
          parsedPkg > 0
            ? parsedPkg
            : inqPkg > 0
              ? inqPkg
              : ratePct > 0 && earnedAmount > 0
                ? Math.round((earnedAmount * 100) / ratePct)
                : defaultPkgFee;

        const cleanSourceCode = c.sourceMemberCode?.trim() || '';
        const looksLikeMemberId = cleanSourceCode.length > 0 && cleanSourceCode !== inq?.districtName;
        const buyerMemberCode =
          buyerUser?.memberCode ||
          idMatch?.[1] ||
          (looksLikeMemberId ? cleanSourceCode : '') ||
          'Franchise Partner';

        return {
          id: c.id,
          level,
          ratePct,
          earnedAmount,
          franchiseAmount,
          buyerMemberCode,
          buyerName: inq?.applicantName || buyerUser?.displayName || 'Franchise Owner',
          districtName: inq?.districtName || locMatch?.[1]?.trim() || cleanSourceCode || 'District Centre',
          stateName: inq?.stateName || inq?.stateCode || locMatch?.[2]?.trim() || 'India',
          status: c.status,
          createdAt: c.createdAt,
        };
      });

      res.json({
        profile: sanitizePublicUser(userRow),
        genealogyNodes: nodeRows,
        orders: myOrders,
        commissions: myCommissions,
        franchisePayoutDetails,
        depositRequests: myDeposits,
        withdrawalRequests: myWithdrawals,
        notifications: myNotifs,
        monthlyReports: reportRows,
        franchiseInquiries: myFranchiseInquiries,
      });
    } catch (err) {
      console.error('Failed to fetch member state:', err);
      res.status(500).json({ error: 'Unable to load dashboard state.' });
    }
  });

  app.patch('/api/me/preferences', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const body = req.body as { language?: unknown; pushEnabled?: unknown };
      const updates: { language?: string; pushEnabled?: boolean; updatedAt: Date } = {
        updatedAt: new Date(),
      };
      if (body.language === 'en' || body.language === 'hi' || body.language === 'hg') {
        updates.language = body.language;
      }
      if (typeof body.pushEnabled === 'boolean') {
        updates.pushEnabled = body.pushEnabled;
      }
      const [updated] = await db
        .update(users)
        .set(updates)
        .where(eq(users.uid, req.user!.uid))
        .returning();
      res.json({ profile: updated ? sanitizePublicUser(updated) : null });
    } catch (err) {
      console.error('Preferences update error:', err);
      res.status(500).json({ error: 'Unable to update preferences.' });
    }
  });

  const EMAIL_FORMAT_RE = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;

  app.patch('/api/me/email', requireAuth, async (req: AuthRequest, res: Response) => {
    const callerUid = req.user!.uid;
    if (!checkLoginRateLimit(`email:${callerUid}`, 20)) {
      res.status(429).json({ error: 'Too many email update attempts. Please wait a few minutes.' });
      return;
    }
    try {
      await ensureSeedDataSafe();
      const body = req.body as { email?: unknown };
      const cleanEmail = typeof body.email === 'string' ? body.email.trim().toLowerCase().slice(0, 200) : '';
      if (!EMAIL_FORMAT_RE.test(cleanEmail)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      if (cleanEmail.endsWith('@member.sandhyaherbs.in')) {
        res.status(400).json({ error: 'Please enter your real email address (not @member.sandhyaherbs.in).' });
        return;
      }

      const [currentUser] = await db.select().from(users).where(eq(users.uid, callerUid)).limit(1);
      if (!currentUser) {
        res.status(404).json({ error: 'Account not found.' });
        return;
      }
      if (cleanEmail === BOOTSTRAP_ADMIN_EMAIL.toLowerCase() && currentUser.email.toLowerCase() !== cleanEmail) {
        res.status(403).json({ error: 'Reserved administrator email cannot be assigned here.' });
        return;
      }

      const [conflictUser] = await db
        .select({ uid: users.uid })
        .from(users)
        .where(and(ilike(users.email, cleanEmail), ne(users.uid, callerUid)))
        .limit(1);
      if (conflictUser) {
        res.status(409).json({ error: 'This email address is already linked to another account.' });
        return;
      }

      const [conflictSub] = await db
        .select({ uid: subAdmins.uid })
        .from(subAdmins)
        .where(and(ilike(subAdmins.email, cleanEmail), ne(subAdmins.uid, callerUid)))
        .limit(1);
      if (conflictSub) {
        res.status(409).json({ error: 'This email address is already linked to another Sub-Admin.' });
        return;
      }

      const updatedUser = await db.transaction(async (tx) => {
        const [u] = await tx
          .update(users)
          .set({ email: cleanEmail, updatedAt: new Date() })
          .where(eq(users.uid, callerUid))
          .returning();
        await tx
          .update(subAdmins)
          .set({ email: cleanEmail, updatedAt: new Date() })
          .where(eq(subAdmins.uid, callerUid));
        return u;
      });

      let refreshedToken: string | undefined;
      if (req.user!.authProvider === 'password' && updatedUser) {
        refreshedToken = issuePartnerSessionToken({
          uid: updatedUser.uid,
          email: updatedUser.email,
          name: updatedUser.displayName,
        });
        setPartnerCookie(req, res, refreshedToken);
      }

      res.json({
        ok: true,
        profile: updatedUser ? sanitizePublicUser(updatedUser) : null,
        token: refreshedToken,
      });
    } catch (err) {
      console.error('Update own email error:', err);
      res.status(500).json({ error: 'Unable to update email address.' });
    }
  });

  app.post('/api/me/notifications/:id/read', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const notifId = String(req.params.id || '').slice(0, 128);
      await db
        .update(notifications)
        .set({ read: true })
        .where(and(eq(notifications.id, notifId), eq(notifications.userId, req.user!.uid)));
      res.json({ ok: true });
    } catch (err) {
      console.error('Mark notification read error:', err);
      res.status(500).json({ error: 'Unable to update notification.' });
    }
  });

  app.post('/api/me/notifications/read-all', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      await db
        .update(notifications)
        .set({ read: true })
        .where(and(eq(notifications.userId, req.user!.uid), eq(notifications.read, false)));
      res.json({ ok: true });
    } catch (err) {
      console.error('Mark all notifications read error:', err);
      res.status(500).json({ error: 'Unable to update notifications.' });
    }
  });

  // Payment intent & wallet checkout
  app.post('/api/payments/create-intent', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      cleanupExpiredIntents();
      const body = req.body as { userId?: unknown; items?: unknown };
      const callerUid = req.user!.uid;

      if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 25) {
        res.status(400).json({ error: 'Cart must contain between 1 and 25 items.' });
        return;
      }

      const [dbCatalogRows, dbPackageRows] = await Promise.all([
        db.select().from(catalog),
        db.select().from(jointCarePackages),
      ]);
      const dbPriceMap = new Map(dbCatalogRows.map((c) => [c.id, c]));
      const dbPackageMap = new Map(dbPackageRows.map((p) => [p.id, p]));

      let subtotal = 0;
      let directCommission = 0;
      let itemsCount = 0;
      let hasProduct = false;
      let hasService = false;
      let hasPackage = false;
      const summaryParts: string[] = [];

      const [cfg] = await db.select().from(systemConfig).where(eq(systemConfig.id, 'default')).limit(1);
      const activeDirectPct = cfg?.directRatePct ?? 12;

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
            error: 'Please select an active Joint Care Package.',
          });
          return;
        }

        const dbItem = dbPriceMap.get(item.id);
        const dbPkg = dbPackageMap.get(item.id);
        const jointPkg = dbPkg || JOINT_CARE_MAP.get(item.id);
        const fallback = FALLBACK_PRICES[item.id];
        if (!dbItem && !jointPkg && !fallback) {
          res.status(400).json({ error: 'Unknown or unavailable catalog item in cart.' });
          return;
        }
        if (dbItem && (!dbItem.inStock || dbItem.stock <= 0)) {
          res.status(400).json({ error: `${dbItem.title} is currently Coming Soon / unavailable.` });
          return;
        }
        if (jointPkg && !jointPkg.active) {
          res.status(400).json({ error: `${jointPkg.name} is currently deactivated by Admin.` });
          return;
        }
        if (
          (dbItem && dbItem.type === 'service') ||
          (!dbItem && !jointPkg && fallback?.type === 'service')
        ) {
          res.status(400).json({ error: 'Clinic slot booking is currently unavailable.' });
          return;
        }

        const unitPrice = dbItem ? dbItem.price : jointPkg ? jointPkg.priceInr : fallback.price;
        const unitCommission = dbItem
          ? dbItem.directCommission
          : jointPkg
            ? Math.round((jointPkg.priceInr * activeDirectPct) / 100)
            : fallback.directCommission;
        const itemType = dbItem
          ? (dbItem.type as 'product' | 'service')
          : jointPkg
            ? (jointPkg.sessionsCount > 0 ? 'service' : 'product')
            : fallback.type;

        if (!Number.isFinite(unitPrice) || unitPrice <= 0 || unitPrice > 500000) {
          res.status(400).json({ error: 'Invalid item pricing detected.' });
          return;
        }
        if (!Number.isFinite(unitCommission) || unitCommission < 0 || unitCommission > 100000) {
          res.status(400).json({ error: 'Invalid direct commission amount detected.' });
          return;
        }

        const itemTitle = dbItem?.title || (jointPkg ? `${jointPkg.name} — ${jointPkg.includes}` : item.title);
        subtotal += unitPrice * item.quantity;
        directCommission += unitCommission * item.quantity;
        itemsCount += item.quantity;
        if (itemType === 'product') hasProduct = true;
        if (itemType === 'service') hasService = true;
        if (
          isPackageCatalogItem({
            itemId: item.id,
            hasJointPkg: Boolean(jointPkg),
          })
        ) {
          hasPackage = true;
        }
        summaryParts.push(`${itemTitle.slice(0, 48)} x${item.quantity}`);
      }

      const intentId = `INT-${crypto.randomBytes(8).toString('hex').toUpperCase()}`;
      const itemType: 'product' | 'service' | 'mixed' =
        hasProduct && hasService ? 'mixed' : hasService ? 'service' : 'product';
      const summary = summaryParts.join(', ').slice(0, 280);
      const createdAt = Date.now();
      const expiresAt = createdAt + 15 * 60 * 1000;

      pendingIntents.set(intentId, {
        intentId,
        userId: callerUid,
        subtotal,
        directCommission,
        itemsCount,
        itemType,
        activatesPartnerId: hasPackage,
        summary,
        createdAt,
        expiresAt,
      });

      const intentToken = crypto
        .createHmac('sha256', PAYMENT_SECRET)
        .update(`${intentId}:${callerUid}:${subtotal}:${directCommission}`)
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
    } catch (err) {
      console.error('Create payment intent failed:', err);
      res.status(500).json({ error: 'Unable to create payment intent.' });
    }
  });

  app.post('/api/payments/verify', requireAuth, (req: AuthRequest, res: Response) => {
    cleanupExpiredIntents();
    const callerUid = req.user!.uid;
    const body = req.body as {
      intentId?: unknown;
      intentToken?: unknown;
      paymentMethod?: unknown;
    };

    if (
      typeof body.intentId !== 'string' ||
      typeof body.intentToken !== 'string' ||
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
    if (!intent || intent.userId !== callerUid) {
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

  // Complete Wallet Checkout atomically in PostgreSQL
  app.post('/api/orders/wallet-checkout', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      await ensureSeedDataSafe();
      cleanupExpiredIntents();
      const callerUid = req.user!.uid;
      const body = req.body as {
        intentId?: unknown;
        intentToken?: unknown;
        appointmentDate?: unknown;
      };

      if (typeof body.intentId !== 'string' || typeof body.intentToken !== 'string') {
        res.status(400).json({ error: 'Missing payment intent verification.' });
        return;
      }

      const intent = pendingIntents.get(body.intentId);
      if (!intent || intent.userId !== callerUid) {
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
        .update(`${intent.intentId}:${gatewayRef}:${intent.subtotal}:wallet`)
        .digest('hex')
        .slice(0, 48);

      const monthKey = makeServerMonthKey();
      const orderId = `ord-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
      const appointmentDate =
        typeof body.appointmentDate === 'string' && body.appointmentDate.trim()
          ? body.appointmentDate.trim().slice(0, 40)
          : null;

      const createdOrder = await db.transaction(async (tx) => {
        const [buyer] = await tx.select().from(users).where(eq(users.uid, callerUid)).limit(1);
        if (!buyer) throw new Error('Partner profile not found.');
        if (buyer.walletBalance < intent.subtotal) {
          throw new Error(`Insufficient wallet balance (Available: ₹${buyer.walletBalance}).`);
        }

        const [cfg] = await tx.select().from(systemConfig).where(eq(systemConfig.id, 'default')).limit(1);
        const cashbackPct = cfg?.clinicCashbackPct ?? 5;
        const directPct = cfg?.directRatePct ?? 12;

        const cashbackAmt = Math.round((intent.subtotal * cashbackPct) / 100);
        const directAmt =
          intent.directCommission > 0
            ? intent.directCommission
            : Math.round((intent.subtotal * directPct) / 100);

        const [insertedOrder] = await tx
          .insert(orders)
          .values({
            id: orderId,
            userId: callerUid,
            memberCode: buyer.memberCode,
            customerName: buyer.displayName,
            itemType: intent.itemType,
            itemsCount: intent.itemsCount,
            summary: intent.summary,
            subtotal: intent.subtotal,
            directCommission: directAmt,
            paymentMethod: 'wallet',
            paymentStatus: 'paid',
            paymentSignature,
            gatewayRef,
            appointmentDate,
            status: 'confirmed',
            monthKey,
          })
          .returning();

        const [debitedBuyer] = await tx
          .update(users)
          .set({
            personalSales: buyer.personalSales + intent.subtotal,
            walletBalance: Math.max(0, buyer.walletBalance - intent.subtotal + cashbackAmt),
            totalEarned: buyer.totalEarned + cashbackAmt,
            clinicCashback: buyer.clinicCashback + cashbackAmt,
            status: intent.activatesPartnerId && buyer.status === 'pending' ? 'active' : buyer.status,
            updatedAt: new Date(),
          })
          .where(and(eq(users.uid, callerUid), gte(users.walletBalance, intent.subtotal)))
          .returning();

        if (!debitedBuyer) {
          throw new Error(`Insufficient wallet balance (Available: ₹${buyer.walletBalance}).`);
        }

        await tx.insert(commissions).values({
          id: `com-ord-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          userId: callerUid,
          sourceOrderId: orderId,
          sourceMemberCode: buyer.memberCode,
          type: 'wallet_order',
          amount: intent.subtotal,
          description: `Product/Clinic order via Wallet (${gatewayRef})`.slice(0, 240),
          status: 'paid_out',
          monthKey,
        });

        let totalUplinePaid = 0;
        const [buyerNode] = await tx
          .select()
          .from(genealogyNodes)
          .where(eq(genealogyNodes.uid, callerUid))
          .limit(1);

        if (buyerNode) {
          await tx
            .update(genealogyNodes)
            .set({
              personalSales: buyerNode.personalSales + intent.subtotal,
              status: intent.activatesPartnerId && buyerNode.status === 'pending' ? 'active' : buyerNode.status,
              updatedAt: new Date(),
            })
            .where(eq(genealogyNodes.uid, callerUid));
        }

        if (cashbackAmt > 0) {
          await tx.insert(commissions).values({
            id: `com-cb-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
            userId: callerUid,
            sourceOrderId: orderId,
            sourceMemberCode: buyer.memberCode,
            type: 'cashback',
            amount: cashbackAmt,
            description: `Self cashback (${cashbackPct}%) on ${gatewayRef}`,
            status: 'credited',
            monthKey,
          });
        }

        if (buyer.sponsorUid && buyer.sponsorUid !== callerUid) {
          const levelRows = await tx
            .select()
            .from(mlmLevels)
            .where(gte(mlmLevels.level, 1))
            .orderBy(asc(mlmLevels.level));
          const levelMap = new Map(levelRows.map((row) => [row.level, row]));
          const visited = new Set<string>([callerUid]);
          let curSponsorUid: string | null | undefined = buyer.sponsorUid;

          for (let lvlNum = 1; lvlNum <= Math.max(10, levelRows.length); lvlNum += 1) {
            if (!curSponsorUid || visited.has(curSponsorUid)) break;
            visited.add(curSponsorUid);

            const [ancestorUser] = await tx
              .select()
              .from(users)
              .where(eq(users.uid, curSponsorUid))
              .limit(1);
            if (!ancestorUser) break;

            const lvlCfg = levelMap.get(lvlNum);
            const [{ value: ancestorDirects }] = await tx
              .select({ value: count() })
              .from(users)
              .where(and(eq(users.sponsorUid, ancestorUser.uid), ne(users.uid, ancestorUser.uid)));

            const requiredDirects = Math.max(0, Number(lvlCfg?.requiredDirects ?? 0));
            const isLevelOpen = Number(ancestorDirects) >= requiredDirects;

            const levelCommAmt =
              lvlNum === 1
                ? directAmt
                : lvlCfg
                  ? Math.round((intent.subtotal * lvlCfg.commissionRatePct) / 100)
                  : 0;

            if (isLevelOpen && levelCommAmt > 0) {
              await tx
                .update(users)
                .set({
                  walletBalance: ancestorUser.walletBalance + levelCommAmt,
                  totalEarned: ancestorUser.totalEarned + levelCommAmt,
                  directBonus: ancestorUser.directBonus + levelCommAmt,
                  updatedAt: new Date(),
                })
                .where(eq(users.uid, ancestorUser.uid));

              await tx.insert(commissions).values({
                id: `com-l${lvlNum}-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
                userId: ancestorUser.uid,
                sourceOrderId: orderId,
                sourceMemberCode: buyer.memberCode,
                type: 'direct',
                amount: levelCommAmt,
                description:
                  lvlNum === 1
                    ? `Direct referral commission from ${buyer.memberCode}`
                    : `Level ${lvlNum} (${lvlCfg?.commissionRatePct ?? 0}%) commission from ${buyer.memberCode}`,
                status: 'credited',
                monthKey,
              });

              await tx.insert(notifications).values({
                id: `notif-l${lvlNum}-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
                userId: ancestorUser.uid,
                title: lvlNum === 1 ? 'New Direct Commission' : `Level ${lvlNum} Commission`,
                body: `${buyer.memberCode} generated ₹${levelCommAmt} (Level ${lvlNum}) on ₹${intent.subtotal} order.`,
                category: 'commission',
                read: false,
              });

              totalUplinePaid += levelCommAmt;
            }

            curSponsorUid = ancestorUser.sponsorUid;
          }

          const [sponsorNode] = await tx
            .select()
            .from(genealogyNodes)
            .where(eq(genealogyNodes.uid, buyer.sponsorUid))
            .limit(1);

          if (sponsorNode) {
            await tx
              .update(genealogyNodes)
              .set({
                leftSales: sponsorNode.leftSales + intent.subtotal,
                updatedAt: new Date(),
              })
              .where(eq(genealogyNodes.uid, sponsorNode.uid));
          }
        }

        await tx.insert(notifications).values({
          id: `notif-ord-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          userId: callerUid,
          title: 'Payment Verified & Order Confirmed',
          body: `Ref ${gatewayRef} · Order ₹${intent.subtotal} · Cashback ₹${cashbackAmt}`,
          category: intent.itemType === 'service' ? 'clinic' : 'order',
          read: false,
        });

        const [rep] = await tx
          .select()
          .from(monthlyReports)
          .where(eq(monthlyReports.monthKey, monthKey))
          .limit(1);
        const prodAdd = intent.itemType === 'service' ? 0 : intent.subtotal;
        const clinicAdd = intent.itemType === 'service' ? intent.subtotal : 0;

        if (rep) {
          await tx
            .update(monthlyReports)
            .set({
              productRevenue: rep.productRevenue + prodAdd,
              clinicRevenue: rep.clinicRevenue + clinicAdd,
              totalCommissionPaid: rep.totalCommissionPaid + cashbackAmt + totalUplinePaid,
              ordersCount: rep.ordersCount + 1,
              updatedAt: new Date(),
            })
            .where(eq(monthlyReports.monthKey, monthKey));
        } else {
          await tx.insert(monthlyReports).values({
            monthKey,
            label: makeServerMonthLabel(),
            productRevenue: prodAdd,
            clinicRevenue: clinicAdd,
            totalCommissionPaid: cashbackAmt + totalUplinePaid,
            newMembers: 0,
            ordersCount: 1,
            payoutsApproved: 0,
          });
        }

        return insertedOrder;
      });

      pendingIntents.delete(body.intentId);
      res.json({ order: createdOrder });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to complete wallet checkout.';
      const status = msg.includes('Insufficient wallet balance') ? 400 : 500;
      res.status(status).json({ error: msg });
    }
  });

  // Manual QR/UPI Order submission (Pending Admin approval)
  app.post('/api/orders/manual-utr', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      await ensureSeedDataSafe();
      const callerUid = req.user!.uid;
      const body = req.body as {
        items?: unknown;
        paymentMode?: unknown;
        utrNumber?: unknown;
        senderNote?: unknown;
        proofImageUrl?: unknown;
        appointmentDate?: unknown;
      };

      if (!Array.isArray(body.items) || body.items.length === 0 || body.items.length > 25) {
        res.status(400).json({ error: 'Your checkout bag is empty.' });
        return;
      }

      const rawMode = typeof body.paymentMode === 'string' ? body.paymentMode : 'upi';
      const paymentMode = ['upi', 'imps', 'neft', 'bank'].includes(rawMode) ? rawMode : 'upi';
      const cleanUtr =
        typeof body.utrNumber === 'string'
          ? body.utrNumber
              .trim()
              .replace(/^(?:UTR|TXN|TXNID|REF|UPI|IMPS|NEFT)[:#/\-\s]+/i, '')
              .replace(/[\s#]+/g, '')
              .toUpperCase()
          : '';
      if (!/^[A-Z0-9\-_/]{6,40}$/.test(cleanUtr)) {
        res.status(400).json({ error: 'Enter a valid 6–40 character UTR / Transaction Reference Number.' });
        return;
      }

      const [dbCatalogRows, dbPackageRows] = await Promise.all([
        db.select().from(catalog),
        db.select().from(jointCarePackages),
      ]);
      const dbPriceMap = new Map(dbCatalogRows.map((c) => [c.id, c]));
      const dbPackageMap = new Map(dbPackageRows.map((p) => [p.id, p]));

      let subtotal = 0;
      let directCommission = 0;
      let itemsCount = 0;
      let hasProduct = false;
      let hasService = false;
      let hasPackage = false;
      const summaryParts: string[] = [];

      const [cfg] = await db.select().from(systemConfig).where(eq(systemConfig.id, 'default')).limit(1);
      const activeDirectPct = cfg?.directRatePct ?? 12;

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
          res.status(400).json({ error: 'Inactive joining package found in bag.' });
          return;
        }
        const dbItem = dbPriceMap.get(item.id);
        const dbPkg = dbPackageMap.get(item.id);
        const jointPkg = dbPkg || JOINT_CARE_MAP.get(item.id);
        const fallback = FALLBACK_PRICES[item.id];
        if (!dbItem && !jointPkg && !fallback) {
          res.status(400).json({ error: 'Unknown or unavailable catalog item in bag.' });
          return;
        }
        if (dbItem && (!dbItem.inStock || dbItem.stock <= 0)) {
          res.status(400).json({ error: `${dbItem.title} is unavailable.` });
          return;
        }
        if (jointPkg && !jointPkg.active) {
          res.status(400).json({ error: `${jointPkg.name} is currently deactivated by Admin.` });
          return;
        }
        if (
          (dbItem && dbItem.type === 'service') ||
          (!dbItem && !jointPkg && fallback?.type === 'service')
        ) {
          res.status(400).json({ error: 'Clinic slot booking is currently unavailable.' });
          return;
        }
        const unitPrice = dbItem ? dbItem.price : jointPkg ? jointPkg.priceInr : fallback.price;
        const unitCommission = dbItem
          ? dbItem.directCommission
          : jointPkg
            ? Math.round((jointPkg.priceInr * activeDirectPct) / 100)
            : fallback.directCommission;
        const itemType = dbItem
          ? (dbItem.type as 'product' | 'service')
          : jointPkg
            ? (jointPkg.sessionsCount > 0 ? 'service' : 'product')
            : fallback.type;

        if (!Number.isFinite(unitPrice) || unitPrice <= 0 || unitPrice > 500000) {
          res.status(400).json({ error: 'Invalid item pricing.' });
          return;
        }
        const itemTitle = dbItem?.title || (jointPkg ? `${jointPkg.name} — ${jointPkg.includes}` : item.title);
        subtotal += unitPrice * item.quantity;
        directCommission += unitCommission * item.quantity;
        itemsCount += item.quantity;
        if (itemType === 'product') hasProduct = true;
        if (itemType === 'service') hasService = true;
        if (
          isPackageCatalogItem({
            itemId: item.id,
            hasJointPkg: Boolean(jointPkg),
          })
        ) {
          hasPackage = true;
        }
        summaryParts.push(`${itemTitle.slice(0, 48)} x${item.quantity}`);
      }

      if (!Number.isFinite(subtotal) || subtotal < 50 || subtotal > 500000) {
        res.status(400).json({ error: 'Order amount must be between ₹50 and ₹5,00,000.' });
        return;
      }

      const itemType: 'product' | 'service' | 'mixed' =
        hasProduct && hasService ? 'mixed' : hasService ? 'service' : 'product';
      const summary = summaryParts.join(', ').slice(0, 280);
      const orderId = `ord-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
      const depId = `dep-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
      const monthKey = makeServerMonthKey();
      const senderNote = sanitizeUserSenderNote(body.senderNote);
      const pkgFlag = hasPackage ? '[PackageActivation] ' : '';
      const orderTag = `${pkgFlag}[OrderID:${orderId}] ${summary.slice(0, 90)}`;
      const combinedNote = `${orderTag}${senderNote ? ` · ${senderNote}` : ''}`.slice(0, 200);
      const proofImageUrl = sanitizeSafeMediaUrl(body.proofImageUrl, 120000);
      const appointmentDate =
        typeof body.appointmentDate === 'string' && body.appointmentDate.trim()
          ? body.appointmentDate.trim().slice(0, 40)
          : null;

      const createdResult = await db.transaction(async (tx) => {
        const [buyer] = await tx.select().from(users).where(eq(users.uid, callerUid)).limit(1);
        if (!buyer) throw new Error('Partner profile not found.');

        const [cfg] = await tx.select().from(systemConfig).where(eq(systemConfig.id, 'default')).limit(1);
        const directPct = cfg?.directRatePct ?? 12;
        const directAmt =
          directCommission > 0 ? Math.round(directCommission) : Math.round((subtotal * directPct) / 100);

        const [insertedOrder] = await tx
          .insert(orders)
          .values({
            id: orderId,
            userId: callerUid,
            memberCode: buyer.memberCode,
            customerName: buyer.displayName,
            itemType,
            itemsCount,
            summary,
            subtotal: Math.round(subtotal),
            directCommission: directAmt,
            paymentMethod: paymentMode === 'upi' ? 'upi' : 'netbanking',
            paymentStatus: 'pending',
            paymentSignature: `MANUAL-UTR-PENDING-${orderId}`.slice(0, 128),
            gatewayRef: `UTR-${cleanUtr}`.slice(0, 128),
            appointmentDate,
            status: 'processing',
            monthKey,
          })
          .returning();

        const [insertedDeposit] = await tx
          .insert(depositRequests)
          .values({
            id: depId,
            userId: callerUid,
            memberCode: buyer.memberCode,
            userName: buyer.displayName,
            userEmail: buyer.email,
            amount: Math.round(subtotal),
            paymentMode,
            utrNumber: cleanUtr,
            senderNote: combinedNote,
            proofImageUrl,
            status: 'pending',
          })
          .returning();

        await tx.insert(notifications).values({
          id: `notif-mord-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          userId: callerUid,
          title: 'Order & UTR Submitted for Admin Approval',
          body: `₹${Math.round(subtotal)} order (${summary.slice(0, 70)}) with UTR ${cleanUtr} sent to Admin for verification.`,
          category: itemType === 'service' ? 'clinic' : 'order',
          read: false,
        });

        return { order: insertedOrder, deposit: insertedDeposit };
      });

      res.status(201).json({ order: createdResult.order, deposit: createdResult.deposit });
    } catch (err) {
      console.error('Manual UTR order error:', err);
      res.status(500).json({ error: 'Unable to submit order & UTR.' });
    }
  });

  // Wallet Deposit Request
  app.post('/api/deposits', requireAuth, async (req: AuthRequest, res: Response) => {
    class DepositValidationError extends Error {
      statusCode: number;
      constructor(message: string, statusCode = 400) {
        super(message);
        this.statusCode = statusCode;
      }
    }

    try {
      await ensureSeedDataSafe();
      const callerUid = req.user!.uid;
      const body = req.body as {
        amount?: unknown;
        paymentMode?: unknown;
        utrNumber?: unknown;
        senderNote?: unknown;
        proofImageUrl?: unknown;
        purchaseLock?: {
          type?: unknown;
          itemId?: unknown;
          quantity?: unknown;
        };
      };

      const amount = Math.round(Number(body.amount));
      if (!Number.isFinite(amount) || amount <= 0 || amount > 500000) {
        res.status(400).json({ error: 'Enter a valid deposit amount up to ₹5,00,000.' });
        return;
      }

      const rawMode = typeof body.paymentMode === 'string' ? body.paymentMode : 'upi';
      const paymentMode = ['upi', 'imps', 'neft', 'bank'].includes(rawMode) ? rawMode : 'upi';
      const cleanUtr =
        typeof body.utrNumber === 'string'
          ? body.utrNumber
              .trim()
              .replace(/^(?:UTR|TXN|TXNID|REF|UPI|IMPS|NEFT)[:#/\-\s]+/i, '')
              .replace(/[\s#]+/g, '')
              .toUpperCase()
          : '';
      if (!/^[A-Z0-9\-_/]{6,40}$/.test(cleanUtr)) {
        res.status(400).json({ error: 'Enter a valid 6–40 character UTR / Transaction Reference Number.' });
        return;
      }

      const rawLock = body.purchaseLock && typeof body.purchaseLock === 'object' ? body.purchaseLock : null;
      const lockType =
        rawLock && typeof rawLock.type === 'string' && ['starter_package', 'id_activation', 'catalog_item', 'custom'].includes(rawLock.type)
          ? (rawLock.type as 'starter_package' | 'id_activation' | 'catalog_item' | 'custom')
          : 'custom';

      const baseSenderNote = sanitizeUserSenderNote(body.senderNote);
      const proofImageUrl = sanitizeSafeMediaUrl(body.proofImageUrl, 120000);

      const createdDeposit = await db.transaction(async (tx) => {
        const [member] = await tx.select().from(users).where(eq(users.uid, callerUid)).limit(1);
        if (!member) throw new DepositValidationError('Partner profile not found.', 404);

        const [cfg] = await tx.select().from(systemConfig).where(eq(systemConfig.id, 'default')).limit(1);
        const minDep = cfg?.minDepositAmount ?? 100;
        let lockTag = '';

        if (lockType === 'starter_package' || lockType === 'id_activation') {
          throw new DepositValidationError(
            'Please select an active Joint Care Package from the package list to activate your ID.',
          );
        } else if (lockType === 'catalog_item') {
          const itemId = typeof rawLock?.itemId === 'string' ? rawLock.itemId.trim().slice(0, 80) : '';
          const qty = rawLock?.quantity === undefined ? 1 : Math.round(Number(rawLock.quantity));
          if (!itemId || !Number.isInteger(qty) || qty < 1 || qty > 20) {
            throw new DepositValidationError('Select a valid package or product (quantity 1–20).');
          }
          if (LOCKED_PACKAGE_IDS.has(itemId)) {
            throw new DepositValidationError('Please select an active Joint Care Package.');
          }
          const [dbItem] = await tx.select().from(catalog).where(eq(catalog.id, itemId)).limit(1);
          const [dbPkg] = await tx
            .select()
            .from(jointCarePackages)
            .where(eq(jointCarePackages.id, itemId))
            .limit(1);
          const jointPkg = dbPkg || JOINT_CARE_MAP.get(itemId);
          const fallback = FALLBACK_PRICES[itemId];
          if (!dbItem && !jointPkg && !fallback) {
            throw new DepositValidationError('Selected product or package was not found.');
          }
          if (dbItem && (!dbItem.inStock || dbItem.stock <= 0)) {
            throw new DepositValidationError(`${dbItem.title} is currently unavailable.`);
          }
          if ((dbItem && dbItem.type === 'service') || (!dbItem && !jointPkg && fallback?.type === 'service')) {
            throw new DepositValidationError('Clinic slot booking is currently unavailable.');
          }
          if (jointPkg && !jointPkg.active) {
            throw new DepositValidationError(`${jointPkg.name} is currently deactivated by Admin.`);
          }
          const unitPrice = Math.round(
            dbItem ? dbItem.price : jointPkg ? jointPkg.priceInr : fallback.price,
          );
          const expectedAmount = Math.round(unitPrice * qty);
          if (!Number.isFinite(expectedAmount) || expectedAmount < 1 || expectedAmount > 500000) {
            throw new DepositValidationError('Invalid package or product pricing.');
          }
          const itemTitle = dbItem?.title || (jointPkg ? jointPkg.name : itemId);
          if (amount !== expectedAmount) {
            throw new DepositValidationError(
              `${itemTitle} requires exact ₹${expectedAmount.toLocaleString('en-IN')} deposit (neither less nor more).`,
            );
          }
          const isCatalogPackage = isPackageCatalogItem({
            itemId,
            hasJointPkg: Boolean(jointPkg),
          });
          lockTag = `[${isCatalogPackage ? 'Package' : 'Product'}:${itemTitle.slice(0, 60)} x${qty} ₹${expectedAmount}]`;
        } else {
          if (amount < minDep || amount > 500000) {
            throw new DepositValidationError(`Deposit amount must be between ₹${minDep} and ₹5,00,000.`);
          }
        }

        const combinedNote =
          lockTag && !baseSenderNote.includes(lockTag)
            ? `${lockTag}${baseSenderNote ? ` ${baseSenderNote}` : ''}`.slice(0, 200)
            : baseSenderNote
              ? baseSenderNote.slice(0, 200)
              : null;

        const depId = `dep-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
        const [insertedDeposit] = await tx
          .insert(depositRequests)
          .values({
            id: depId,
            userId: callerUid,
            memberCode: member.memberCode,
            userName: member.displayName,
            userEmail: member.email,
            amount,
            paymentMode,
            utrNumber: cleanUtr,
            senderNote: combinedNote,
            proofImageUrl,
            status: 'pending',
          })
          .returning();

        await tx.insert(notifications).values({
          id: `notif-dep-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          userId: callerUid,
          title: 'Deposit Request Submitted',
          body: `₹${amount} deposit (UTR: ${cleanUtr}) sent to Admin for verification.`,
          category: 'commission',
          read: false,
        });

        return insertedDeposit;
      });

      res.status(201).json({ ok: true, deposit: createdDeposit });
    } catch (err) {
      if (err instanceof DepositValidationError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
      }
      console.error('Deposit request failed:', err);
      res.status(500).json({ error: 'Unable to submit deposit request.' });
    }
  });

  // Withdrawal Request (requires active Partner ID)
  app.post('/api/withdrawals', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      await ensureSeedDataSafe();
      const callerUid = req.user!.uid;
      const [memberStatusRow] = await db
        .select({ uid: users.uid, status: users.status })
        .from(users)
        .where(eq(users.uid, callerUid))
        .limit(1);
      if (!memberStatusRow) {
        res.status(404).json({ error: 'Partner profile not found.' });
        return;
      }
      if (memberStatusRow.status !== 'active') {
        res.status(403).json({
          error:
            memberStatusRow.status === 'suspended'
              ? 'Your partner account is suspended. Contact clinic support.'
              : 'Your Partner ID is Pending Activation. Please activate your own ID first before requesting a withdrawal.',
        });
        return;
      }

      const body = req.body as {
        amount?: unknown;
        payoutMethod?: unknown;
        upiId?: unknown;
        accountHolder?: unknown;
        bankName?: unknown;
        accountNumber?: unknown;
        ifscCode?: unknown;
      };

      const amount = Math.round(Number(body.amount));
      const payoutMethod = body.payoutMethod === 'bank' ? 'bank' : 'upi';
      const [cfg] = await db.select().from(systemConfig).where(eq(systemConfig.id, 'default')).limit(1);
      const minPayout = cfg?.minPayoutAmount ?? 500;

      if (!Number.isFinite(amount) || amount < minPayout) {
        res.status(400).json({ error: `Minimum withdrawal is ₹${minPayout}.` });
        return;
      }
      if (amount > 250000) {
        res.status(400).json({ error: 'Maximum single withdrawal is ₹2,50,000.' });
        return;
      }

      const cleanUpi = typeof body.upiId === 'string' ? body.upiId.trim().slice(0, 120) : '';
      const cleanHolder = typeof body.accountHolder === 'string' ? body.accountHolder.trim().slice(0, 120) : '';
      const cleanBank = typeof body.bankName === 'string' ? body.bankName.trim().slice(0, 120) : '';
      const cleanAcc = typeof body.accountNumber === 'string' ? body.accountNumber.trim().slice(0, 40) : '';
      const cleanIfsc =
        typeof body.ifscCode === 'string' ? body.ifscCode.trim().toUpperCase().slice(0, 24) : '';

      if (payoutMethod === 'upi' && !cleanUpi.includes('@')) {
        res.status(400).json({ error: 'Enter a valid UPI ID (e.g. name@okaxis).' });
        return;
      }
      if (payoutMethod === 'bank' && (cleanHolder.length < 2 || cleanAcc.length < 6 || cleanIfsc.length < 6)) {
        res.status(400).json({ error: 'Enter complete Bank Account Holder Name, Account Number, and IFSC code.' });
        return;
      }

      const targetDesc =
        payoutMethod === 'upi' ? `UPI (${cleanUpi})` : `Bank A/c ***${cleanAcc.slice(-4)} (${cleanIfsc})`;

      await db.transaction(async (tx) => {
        const [debitedMember] = await tx
          .update(users)
          .set({
            walletBalance: sql`GREATEST(0, ${users.walletBalance} - ${amount})`,
            updatedAt: new Date(),
          })
          .where(
            and(
              eq(users.uid, callerUid),
              eq(users.status, 'active'),
              gte(users.walletBalance, amount),
            ),
          )
          .returning();
        if (!debitedMember) {
          const [existsCheck] = await tx
            .select({ uid: users.uid, status: users.status })
            .from(users)
            .where(eq(users.uid, callerUid))
            .limit(1);
          if (!existsCheck) {
            throw new Error('Partner profile not found.');
          }
          if (existsCheck.status !== 'active') {
            throw new Error('Your Partner ID is Pending Activation. Please activate your own ID first before requesting a withdrawal.');
          }
          throw new Error('Insufficient wallet balance.');
        }
        const member = debitedMember;

        const wdId = `wd-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
        const commId = `com-wd-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;

        await tx.insert(withdrawalRequests).values({
          id: wdId,
          userId: callerUid,
          memberCode: member.memberCode,
          userName: member.displayName,
          userEmail: member.email,
          amount,
          payoutMethod,
          upiId: payoutMethod === 'upi' ? cleanUpi : null,
          accountHolder: payoutMethod === 'bank' ? cleanHolder : null,
          bankName: payoutMethod === 'bank' && cleanBank ? cleanBank : null,
          accountNumber: payoutMethod === 'bank' ? cleanAcc : null,
          ifscCode: payoutMethod === 'bank' ? cleanIfsc : null,
          commissionId: commId,
          status: 'pending',
        });

        await tx.insert(commissions).values({
          id: commId,
          userId: callerUid,
          sourceMemberCode: member.memberCode,
          type: 'withdrawal',
          amount,
          description: `Withdrawal to ${targetDesc}`,
          status: 'pending_payout',
          monthKey: makeServerMonthKey(),
        });

        await tx.insert(notifications).values({
          id: `notif-wd-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          userId: callerUid,
          title: 'Withdrawal Request Submitted',
          body: `₹${amount} payout to ${targetDesc} sent to Admin for approval.`,
          category: 'commission',
          read: false,
        });
      });

      res.status(201).json({ ok: true });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to submit withdrawal.';
      const status = msg.includes('Pending Activation')
        ? 403
        : msg.includes('Insufficient wallet balance')
          ? 400
          : 500;
      res.status(status).json({ error: msg });
    }
  });

  // Lookup partner by Member Code (KC-XXXX) or 10-digit Mobile for Wallet ID Activation
  app.get('/api/wallet/lookup-partner', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      await ensureSeedData();
      const rawQuery = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      if (!rawQuery) {
        res.status(400).json({ error: 'Enter Partner ID (e.g. RAHUL-482 or KC-2045) or 10-digit mobile number.' });
        return;
      }

      const upperCode = rawQuery.toUpperCase().replace(/[^A-Z0-9_-]/g, '');
      const nameDigitsMatch = /^([A-Z]{2,10})(\d{3,5})$/.exec(upperCode);
      const altCode = nameDigitsMatch ? `${nameDigitsMatch[1]}-${nameDigitsMatch[2]}` : upperCode;
      const phone10 = normalizePhone10(rawQuery);

      let matchedUser = null;
      if (/[A-Z]/.test(upperCode)) {
        const rows = await db
          .select()
          .from(users)
          .where(
            altCode !== upperCode
              ? or(ilike(users.memberCode, upperCode), ilike(users.memberCode, altCode))
              : ilike(users.memberCode, upperCode),
          )
          .limit(1);
        matchedUser = rows[0] || null;
      } else if (/^\d{10}$/.test(phone10)) {
        const rows = await db.select().from(users).where(eq(users.phone, phone10)).limit(1);
        matchedUser = rows[0] || null;
      } else if (upperCode) {
        const rows = await db
          .select()
          .from(users)
          .where(or(ilike(users.memberCode, upperCode), ilike(users.memberCode, `KC-${upperCode}`)))
          .limit(1);
        matchedUser = rows[0] || null;
      }

      if (matchedUser) {
        res.json({
          partner: {
            uid: matchedUser.uid,
            memberCode: matchedUser.memberCode,
            displayName: matchedUser.displayName,
            status: matchedUser.status,
            rank: matchedUser.rank,
            sponsorCode: matchedUser.sponsorCode || '',
          },
        });
        return;
      }

      if (upperCode) {
        const [node] = await db
          .select()
          .from(genealogyNodes)
          .where(
            altCode !== upperCode
              ? or(ilike(genealogyNodes.memberCode, upperCode), ilike(genealogyNodes.memberCode, altCode))
              : ilike(genealogyNodes.memberCode, upperCode),
          )
          .limit(1);
        if (node) {
          let sponsorCode = '';
          if (node.sponsorUid) {
            const [spNode] = await db
              .select()
              .from(genealogyNodes)
              .where(eq(genealogyNodes.uid, node.sponsorUid))
              .limit(1);
            if (spNode) sponsorCode = spNode.memberCode;
          }
          res.json({
            partner: {
              uid: node.uid,
              memberCode: node.memberCode,
              displayName: node.displayName,
              status: node.status,
              rank: node.rank,
              sponsorCode,
            },
          });
          return;
        }
      }

      res.status(404).json({ error: 'No Partner ID found with that code or mobile number.' });
    } catch (err) {
      console.error('Partner lookup error:', err);
      res.status(500).json({ error: 'Unable to verify Partner ID.' });
    }
  });

  // Activate Own ID or Team Partner ID using Wallet Balance atomically
  app.post('/api/wallet/activate-id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      await ensureSeedData();
      const callerUid = req.user!.uid;
      const body = req.body as { partnerCode?: unknown; targetUid?: unknown };
      const rawCode =
        typeof body.partnerCode === 'string'
          ? body.partnerCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24)
          : '';
      const rawUid = typeof body.targetUid === 'string' ? body.targetUid.trim().slice(0, 128) : '';

      const monthKey = makeServerMonthKey();
      const actRef = `KC-ACT-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
      const orderId = `ord-act-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;

      const result = await db.transaction(async (tx) => {
        const [payer] = await tx.select().from(users).where(eq(users.uid, callerUid)).limit(1);
        if (!payer) throw new Error('Partner profile not found.');

        const [cfg] = await tx.select().from(systemConfig).where(eq(systemConfig.id, 'default')).limit(1);
        const activationFee = Math.max(100, Math.round(cfg?.idActivationFeeInr ?? 1500));
        const directPct = cfg?.directRatePct ?? 12;

        let targetUser = null;
        let targetNode = null;

        if (rawUid) {
          const [u] = await tx.select().from(users).where(eq(users.uid, rawUid)).limit(1);
          const [n] = await tx.select().from(genealogyNodes).where(eq(genealogyNodes.uid, rawUid)).limit(1);
          targetUser = u || null;
          targetNode = n || null;
        } else if (rawCode) {
          const [u] = await tx.select().from(users).where(ilike(users.memberCode, rawCode)).limit(1);
          const [n] = await tx.select().from(genealogyNodes).where(ilike(genealogyNodes.memberCode, rawCode)).limit(1);
          targetUser = u || null;
          targetNode = n || null;
        } else {
          targetUser = payer;
          const [n] = await tx.select().from(genealogyNodes).where(eq(genealogyNodes.uid, payer.uid)).limit(1);
          targetNode = n || null;
        }

        if (!targetUser && !targetNode) {
          throw new Error('Target Partner ID not found.');
        }

        const resolvedUid = targetUser?.uid || targetNode!.uid;
        const resolvedCode = targetUser?.memberCode || targetNode!.memberCode;
        const resolvedName = targetUser?.displayName || targetNode!.displayName;
        const currentStatus = targetUser?.status || targetNode?.status || 'pending';

        if (currentStatus === 'suspended') {
          throw new Error(`Partner ID ${resolvedCode} is suspended and cannot be activated.`);
        }
        if (currentStatus === 'active') {
          throw new Error(`Partner ID ${resolvedCode} is already active.`);
        }

        if (payer.walletBalance < activationFee) {
          throw new Error(
            `Insufficient wallet balance (Available: ₹${payer.walletBalance}, Activation Fee: ₹${activationFee}).`,
          );
        }

        const isSelfActivation = resolvedUid === payer.uid;
        const [debitedPayer] = await tx
          .update(users)
          .set({
            walletBalance: payer.walletBalance - activationFee,
            ...(isSelfActivation
              ? {
                  status: 'active',
                  personalSales: payer.personalSales + activationFee,
                }
              : {}),
            updatedAt: new Date(),
          })
          .where(and(eq(users.uid, payer.uid), gte(users.walletBalance, activationFee)))
          .returning();

        if (!debitedPayer) {
          throw new Error(
            `Insufficient wallet balance (Available: ₹${payer.walletBalance}, Activation Fee: ₹${activationFee}).`,
          );
        }

        if (!isSelfActivation && targetUser) {
          await tx
            .update(users)
            .set({
              status: 'active',
              personalSales: targetUser.personalSales + activationFee,
              updatedAt: new Date(),
            })
            .where(eq(users.uid, targetUser.uid));
        }

        if (targetNode) {
          await tx
            .update(genealogyNodes)
            .set({
              status: 'active',
              personalSales: targetNode.personalSales + activationFee,
              updatedAt: new Date(),
            })
            .where(eq(genealogyNodes.uid, targetNode.uid));
        }

        const directAmt = Math.round((activationFee * directPct) / 100);
        const paymentSignature = crypto
          .createHmac('sha256', PAYMENT_SECRET)
          .update(`${orderId}:${actRef}:${activationFee}:id_activation`)
          .digest('hex')
          .slice(0, 48);

        await tx.insert(orders).values({
          id: orderId,
          userId: targetUser ? targetUser.uid : payer.uid,
          memberCode: resolvedCode,
          customerName: resolvedName,
          itemType: 'product',
          itemsCount: 1,
          summary: isSelfActivation
            ? `Self ID Activation (${resolvedCode})`
            : `ID Activation — ${resolvedName} (${resolvedCode}) paid by ${payer.memberCode}`,
          subtotal: activationFee,
          directCommission: directAmt,
          paymentMethod: 'wallet',
          paymentStatus: 'paid',
          paymentSignature,
          gatewayRef: actRef,
          status: 'confirmed',
          monthKey,
        });

        await tx.insert(commissions).values({
          id: `com-act-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          userId: payer.uid,
          sourceOrderId: orderId,
          sourceMemberCode: resolvedCode,
          type: 'id_activation',
          amount: activationFee,
          description: isSelfActivation
            ? `Self ID Activation (${resolvedCode}) via Wallet (${actRef})`
            : `ID Activation for ${resolvedCode} (${resolvedName}) via Wallet (${actRef})`,
          status: 'paid_out',
          monthKey,
        });

        let totalUplinePaid = 0;
        const targetSponsorUid = targetUser?.sponsorUid || targetNode?.sponsorUid;
        if (targetSponsorUid && targetSponsorUid !== resolvedUid) {
          const levelRows = await tx
            .select()
            .from(mlmLevels)
            .where(gte(mlmLevels.level, 1))
            .orderBy(asc(mlmLevels.level));
          const levelMap = new Map(levelRows.map((row) => [row.level, row]));
          const visited = new Set<string>([resolvedUid]);
          let curSponsorUid: string | null | undefined = targetSponsorUid;

          for (let lvlNum = 1; lvlNum <= Math.max(10, levelRows.length); lvlNum += 1) {
            if (!curSponsorUid || visited.has(curSponsorUid)) break;
            visited.add(curSponsorUid);

            const [ancestorUser] = await tx
              .select()
              .from(users)
              .where(eq(users.uid, curSponsorUid))
              .limit(1);
            if (!ancestorUser) break;

            const lvlCfg = levelMap.get(lvlNum);
            const [{ value: ancestorDirects }] = await tx
              .select({ value: count() })
              .from(users)
              .where(and(eq(users.sponsorUid, ancestorUser.uid), ne(users.uid, ancestorUser.uid)));

            const requiredDirects = Math.max(0, Number(lvlCfg?.requiredDirects ?? 0));
            const isLevelOpen = Number(ancestorDirects) >= requiredDirects;

            const levelCommAmt =
              lvlNum === 1
                ? directAmt
                : lvlCfg
                  ? Math.round((activationFee * lvlCfg.commissionRatePct) / 100)
                  : 0;

            if (isLevelOpen && levelCommAmt > 0) {
              await tx
                .update(users)
                .set({
                  walletBalance: ancestorUser.walletBalance + levelCommAmt,
                  totalEarned: ancestorUser.totalEarned + levelCommAmt,
                  directBonus: ancestorUser.directBonus + levelCommAmt,
                  updatedAt: new Date(),
                })
                .where(eq(users.uid, ancestorUser.uid));

              await tx.insert(commissions).values({
                id: `com-act-l${lvlNum}-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
                userId: ancestorUser.uid,
                sourceOrderId: orderId,
                sourceMemberCode: resolvedCode,
                type: 'direct',
                amount: levelCommAmt,
                description:
                  lvlNum === 1
                    ? `Direct ID activation commission from ${resolvedCode}`
                    : `Level ${lvlNum} (${lvlCfg?.commissionRatePct ?? 0}%) ID activation bonus from ${resolvedCode}`,
                status: 'credited',
                monthKey,
              });

              await tx.insert(notifications).values({
                id: `notif-act-l${lvlNum}-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
                userId: ancestorUser.uid,
                title: lvlNum === 1 ? 'New Direct ID Activation Bonus' : `Level ${lvlNum} Activation Bonus`,
                body: `${resolvedCode} activated via Wallet (₹${activationFee}) — +₹${levelCommAmt} credited.`,
                category: 'commission',
                read: false,
              });

              totalUplinePaid += levelCommAmt;
            }

            curSponsorUid = ancestorUser.sponsorUid;
          }

          const [spNode] = await tx
            .select()
            .from(genealogyNodes)
            .where(eq(genealogyNodes.uid, targetSponsorUid))
            .limit(1);
          if (spNode) {
            await tx
              .update(genealogyNodes)
              .set({
                leftSales: spNode.leftSales + activationFee,
                updatedAt: new Date(),
              })
              .where(eq(genealogyNodes.uid, spNode.uid));
          }
        }

        await tx.insert(notifications).values({
          id: `notif-act-payer-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          userId: payer.uid,
          title: 'ID Activated via Wallet',
          body: isSelfActivation
            ? `Your Partner ID ${resolvedCode} is now Active! Ref: ${actRef} · Paid: ₹${activationFee}.`
            : `Activated ${resolvedName} (${resolvedCode}) for ₹${activationFee} via Wallet (${actRef}).`,
          category: 'genealogy',
          read: false,
        });

        if (!isSelfActivation && targetUser) {
          await tx.insert(notifications).values({
            id: `notif-act-target-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
            userId: targetUser.uid,
            title: 'Your Partner ID Is Now Active',
            body: `Your Partner ID ${resolvedCode} was activated by ${payer.memberCode} via Wallet (${actRef}).`,
            category: 'system',
            read: false,
          });
        }

        const [rep] = await tx
          .select()
          .from(monthlyReports)
          .where(eq(monthlyReports.monthKey, monthKey))
          .limit(1);
        if (rep) {
          await tx
            .update(monthlyReports)
            .set({
              productRevenue: rep.productRevenue + activationFee,
              totalCommissionPaid: rep.totalCommissionPaid + totalUplinePaid,
              ordersCount: rep.ordersCount + 1,
              updatedAt: new Date(),
            })
            .where(eq(monthlyReports.monthKey, monthKey));
        }

        return {
          activatedUid: resolvedUid,
          activatedMemberCode: resolvedCode,
          activatedName: resolvedName,
          amount: activationFee,
          gatewayRef: actRef,
          walletBalance: debitedPayer.walletBalance,
        };
      });

      res.status(200).json({ ok: true, ...result });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to activate Partner ID.';
      const status =
        msg.includes('not found') ? 404 : msg.includes('Insufficient') || msg.includes('already') || msg.includes('suspended') ? 400 : 500;
      res.status(status).json({ error: msg });
    }
  });

  // Quick direct member placement in Unilevel Referral Tree (unlimited directs)
  app.post('/api/genealogy/place', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      await ensureSeedData();
      const callerUid = req.user!.uid;
      const body = req.body as { displayName?: unknown; parentNodeId?: unknown };
      const trimmed = typeof body.displayName === 'string' ? body.displayName.trim().slice(0, 120) : '';
      const parentNodeId = typeof body.parentNodeId === 'string' ? body.parentNodeId.trim() : callerUid;

      if (trimmed.length < 2) {
        res.status(400).json({ error: 'Enter partner full name.' });
        return;
      }
      if (!parentNodeId) {
        res.status(400).json({ error: 'Valid sponsor node is required.' });
        return;
      }

      const [parentNode] = await db
        .select()
        .from(genealogyNodes)
        .where(eq(genealogyNodes.uid, parentNodeId))
        .limit(1);
      if (!parentNode) {
        res.status(404).json({ error: 'Selected sponsor node not found.' });
        return;
      }

      if (parentNodeId !== callerUid) {
        const adminSession = getAdminSessionFromReq(req);
        const isSuperAdmin = adminSession?.role === 'super_admin';
        if (!isSuperAdmin) {
          const allNodes = await db
            .select({ uid: genealogyNodes.uid, sponsorUid: genealogyNodes.sponsorUid, parentNodeId: genealogyNodes.parentNodeId })
            .from(genealogyNodes)
            .limit(5000);
          const nodeMap = new Map(allNodes.map((n) => [n.uid, n]));
          let cursor: string | null | undefined = parentNodeId;
          const seen = new Set<string>();
          let isDownline = false;
          while (cursor && !seen.has(cursor)) {
            if (cursor === callerUid) {
              isDownline = true;
              break;
            }
            seen.add(cursor);
            const cur = nodeMap.get(cursor);
            cursor = cur?.sponsorUid || cur?.parentNodeId || null;
          }
          if (!isDownline) {
            res.status(403).json({ error: 'You can only place members under yourself or your downline team.' });
            return;
          }
        }
      }

      const uid = `kc-ref-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
      const memberCode = await generateUniqueMemberCode(trimmed, uid);
      const leg = 'direct';

      await db.transaction(async (tx) => {
        await tx.insert(genealogyNodes).values({
          uid,
          memberCode,
          displayName: trimmed,
          rank: 'Associate',
          sponsorUid: parentNodeId,
          parentNodeId,
          leg,
          leftSales: 0,
          rightSales: 0,
          personalSales: 0,
          status: 'pending',
          joinedMonth: makeServerMonthKey(),
        });

        await tx.insert(notifications).values({
          id: `notif-tree-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          userId: parentNodeId,
          title: 'New Unilevel Direct Added',
          body: `${trimmed} (${memberCode}) joined directly under ${parentNode.memberCode}.`,
          category: 'genealogy',
          read: false,
        });
      });

      res.status(201).json({ uid, memberCode, displayName: trimmed, leg });
    } catch (err) {
      console.error('Genealogy place error:', err);
      res.status(500).json({ error: 'Unable to place partner in tree.' });
    }
  });

  // Franchise Application
  app.post('/api/franchise/inquiries', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      await ensureSeedData();
      const callerUid = req.user!.uid;
      const body = req.body as {
        applicantName?: unknown;
        phone?: unknown;
        stateCode?: unknown;
        stateName?: unknown;
        districtName?: unknown;
        packageAmountInr?: unknown;
        sponsorCode?: unknown;
        notes?: unknown;
      };

      const cleanName = typeof body.applicantName === 'string' ? body.applicantName.trim().slice(0, 120) : '';
      const rawPhone = typeof body.phone === 'string' ? body.phone.trim() : '';
      const phoneDigits = rawPhone.replace(/\D/g, '');
      if (cleanName.length < 2) {
        res.status(400).json({ error: 'Enter your full name.' });
        return;
      }
      if (phoneDigits.length < 10) {
        res.status(400).json({ error: 'Enter a valid 10-digit mobile number.' });
        return;
      }

      const rawPkg = body.packageAmountInr;
      const selectedTier =
        rawPkg === undefined || rawPkg === null || rawPkg === ''
          ? FRANCHISE_PACKAGE_TIERS[0]
          : resolveFranchisePackageTier(rawPkg);
      if (!selectedTier) {
        res.status(400).json({
          error: 'Select a valid franchise package (₹1,50,000, ₹3,50,000, or ₹5,00,000).',
        });
        return;
      }

      const stateCode =
        typeof body.stateCode === 'string' ? body.stateCode.trim().toUpperCase().slice(0, 8) : '';
      const stateName = typeof body.stateName === 'string' ? body.stateName.trim().slice(0, 64) : '';
      const districtName = typeof body.districtName === 'string' ? body.districtName.trim().slice(0, 80) : '';
      if (!stateCode || !stateName || !districtName) {
        res.status(400).json({ error: 'Select state and district.' });
        return;
      }

      const sponsorCode =
        typeof body.sponsorCode === 'string' && body.sponsorCode.trim()
          ? body.sponsorCode.trim().toUpperCase().slice(0, 24)
          : null;
      const notes =
        typeof body.notes === 'string' && body.notes.trim() ? body.notes.trim().slice(0, 300) : null;

      await db.transaction(async (tx) => {
        const inqId = `frq-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`;
        await tx.insert(franchiseInquiries).values({
          id: inqId,
          userId: callerUid,
          applicantName: cleanName,
          phone: rawPhone.slice(0, 24),
          email: req.user!.email || null,
          stateCode,
          stateName,
          districtName,
          sponsorCode,
          packageAmountInr: selectedTier.amountInr,
          packageLabel: selectedTier.label,
          notes,
          status: 'pending',
        });

        await tx.insert(notifications).values({
          id: `notif-frq-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          userId: callerUid,
          title: 'Franchise Application Received',
          body: `Your ${selectedTier.shortLabel} (${selectedTier.label}) inquiry for ${districtName}, ${stateName} has been sent to Admin.`,
          category: 'system',
          read: false,
        });
      });

      res.status(201).json({ ok: true });
    } catch (err) {
      console.error('Franchise inquiry error:', err);
      res.status(500).json({ error: 'Unable to submit franchise inquiry.' });
    }
  });

  // ============ ADMIN & SUB-ADMIN AUTH & PORTAL ROUTES ============

  app.get('/api/admin/auth-status', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      await ensureSeedDataSafe();
      const caller = req.user!;
      const access = await resolveAdminAccessFromDb(caller.uid, caller.email, caller.emailVerified);
      const envPasscodeActive = Boolean((process.env.ADMIN_PANEL_PASSCODE || '').trim());

      if (!access.authorized || !access.role) {
        res.json({
          authorized: false,
          role: null,
          needsMasterSetup: false,
          envPasscodeActive,
          permissions: access.permissions,
        });
        return;
      }

      let needsMasterSetup = false;
      if (access.role === 'super_admin' && !envPasscodeActive) {
        const [masterRow] = await db
          .select()
          .from(adminCredentials)
          .where(eq(adminCredentials.id, 'master'))
          .limit(1);
        needsMasterSetup = !masterRow || !masterRow.passwordHash;
      }

      res.json({
        authorized: true,
        role: access.role,
        needsMasterSetup,
        envPasscodeActive,
        permissions: access.permissions,
      });
    } catch (err) {
      console.error('Admin auth-status error:', err);
      res.status(500).json({ error: 'Unable to verify admin status.' });
    }
  });

  app.post('/api/admin/setup-master-password', requireAuth, async (req: AuthRequest, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkLoginRateLimit(`admsetup:${clientIp}`, 15)) {
      res.status(429).json({ error: 'Too many attempts. Please wait a few minutes.' });
      return;
    }
    try {
      const caller = req.user!;
      if (caller.authProvider !== 'firebase' || !caller.emailVerified) {
        res.status(403).json({ error: 'Verified Google sign-in is required for first-time Main Admin password setup.' });
        return;
      }
      const access = await resolveAdminAccessFromDb(caller.uid, caller.email, caller.emailVerified);
      if (!access.authorized || access.role !== 'super_admin') {
        res.status(403).json({ error: 'Only Main Admin can initialize the Admin Panel password.' });
        return;
      }
      if ((process.env.ADMIN_PANEL_PASSCODE || '').trim()) {
        res.status(409).json({ error: 'ADMIN_PANEL_PASSCODE environment secret is already active.' });
        return;
      }
      const [existing] = await db
        .select()
        .from(adminCredentials)
        .where(eq(adminCredentials.id, 'master'))
        .limit(1);
      if (existing?.passwordHash) {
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
      await db
        .insert(adminCredentials)
        .values({
          id: 'master',
          passwordHash,
          updatedBy: caller.uid,
        })
        .onConflictDoNothing({ target: adminCredentials.id });

      const sessionToken = issueAdminSessionToken({
        uid: caller.uid,
        email: caller.email,
        role: 'super_admin',
        canApprovePayments: true,
        canApproveWithdrawals: true,
      });
      setAdminCookie(req, res, sessionToken);
      res.json({
        sessionToken,
        role: 'super_admin',
        permissions: access.permissions,
      });
    } catch (err) {
      console.error('Setup master admin password error:', err);
      res.status(500).json({ error: 'Could not save Main Admin password.' });
    }
  });

  app.post('/api/admin/verify-password', requireAuth, async (req: AuthRequest, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkLoginRateLimit(`admverify:${clientIp}`, 25)) {
      res.status(429).json({ error: 'Too many password verification attempts. Please wait a few minutes.' });
      return;
    }
    try {
      const caller = req.user!;
      const access = await resolveAdminAccessFromDb(caller.uid, caller.email, caller.emailVerified);
      if (!access.authorized || !access.role) {
        res.status(403).json({ error: 'Account is not authorized for Admin access.' });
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
          const [masterRow] = await db
            .select()
            .from(adminCredentials)
            .where(eq(adminCredentials.id, 'master'))
            .limit(1);
          if (!masterRow?.passwordHash) {
            res.status(409).json({ error: 'Main Admin password has not been configured yet.' });
            return;
          }
          if (!verifyPasswordScrypt(password, masterRow.passwordHash)) {
            res.status(403).json({ error: 'Incorrect Main Admin password.' });
            return;
          }
        }
      } else {
        if (!verifyPasswordScrypt(password, access.subAdminHash || '')) {
          res.status(403).json({ error: 'Incorrect Admin password.' });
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

      setAdminCookie(req, res, sessionToken);

      res.json({
        sessionToken,
        role: access.role,
        permissions: access.permissions,
      });
    } catch (err) {
      console.error('Verify admin password error:', err);
      res.status(500).json({ error: 'Unable to verify admin password.' });
    }
  });

  // Direct Admin/Sub-Admin email + panel password sign-in (works on custom domains like sandhyaherbs.in without Google popup)
  app.post('/api/admin/direct-login', async (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkLoginRateLimit(clientIp)) {
      res.status(429).json({ error: 'Too many attempts. Please wait a few minutes.' });
      return;
    }

    try {
      await ensureSeedDataSafe();
      const body = req.body as { email?: unknown; password?: unknown };
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
      const password = typeof body.password === 'string' ? body.password : '';
      if (!email || !password) {
        res.status(400).json({ error: 'Enter your Admin email and panel password.' });
        return;
      }

      const matchingUsers = await db
        .select()
        .from(users)
        .where(ilike(users.email, email))
        .orderBy(asc(users.createdAt))
        .limit(5);
      const existingUser =
        matchingUsers.find((u) => !u.uid.startsWith('admin-')) || matchingUsers[0];
      const isBootstrap = email === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();
      const isSuperAdmin = isBootstrap || existingUser?.role === 'admin';

      if (isSuperAdmin) {
        const envPasscode = (process.env.ADMIN_PANEL_PASSCODE || '').trim();
        let valid = false;
        if (envPasscode) {
          valid = timingSafeCompareStrings(password, envPasscode);
        } else {
          const [masterRow] = await db
            .select()
            .from(adminCredentials)
            .where(eq(adminCredentials.id, 'master'))
            .limit(1);
          if (!masterRow?.passwordHash) {
            res.status(409).json({
              error:
                'Main Admin panel password is not set yet. Sign in with Google once to create your Main Admin password, or set ADMIN_PANEL_PASSCODE.',
            });
            return;
          }
          valid = verifyPasswordScrypt(password, masterRow.passwordHash);
        }

        if (!valid) {
          res.status(403).json({ error: 'Incorrect Main Admin email or password.' });
          return;
        }

        const adminProfile =
          existingUser ||
          (await getOrCreateGoogleUser({
            uid: `admin-${crypto.createHash('sha256').update(email).digest('hex').slice(0, 16)}`,
            email,
            displayName: 'Main Admin',
          }));

        const token = issuePartnerSessionToken({
          uid: adminProfile.uid,
          email: adminProfile.email,
          name: adminProfile.displayName,
        });
        const sessionToken = issueAdminSessionToken({
          uid: adminProfile.uid,
          email: adminProfile.email,
          role: 'super_admin',
          canApprovePayments: true,
          canApproveWithdrawals: true,
        });

        setPartnerCookie(req, res, token);
        setAdminCookie(req, res, sessionToken);

        res.json({
          token,
          sessionToken,
          role: 'super_admin',
          user: sanitizePublicUser(adminProfile),
        });
        return;
      }

      const [subRow] = await db.select().from(subAdmins).where(eq(subAdmins.email, email)).limit(1);
      if (!subRow || !subRow.active || !verifyPasswordScrypt(password, subRow.passwordHash)) {
        res.status(403).json({ error: 'Incorrect Admin email or password.' });
        return;
      }

      const subUser =
        existingUser ||
        (await getUserByUid(subRow.uid)) ||
        (await getOrCreateGoogleUser({
          uid: subRow.uid,
          email: subRow.email,
          displayName: subRow.displayName,
        }));

      const token = issuePartnerSessionToken({
        uid: subUser.uid,
        email: subUser.email,
        name: subUser.displayName,
      });
      const sessionToken = issueAdminSessionToken({
        uid: subUser.uid,
        email: subUser.email,
        role: 'sub_admin',
        canApprovePayments: subRow.canApprovePayments,
        canApproveWithdrawals: subRow.canApproveWithdrawals,
      });

      setPartnerCookie(req, res, token);
      setAdminCookie(req, res, sessionToken);

      res.json({
        token,
        sessionToken,
        role: 'sub_admin',
        user: sanitizePublicUser(subUser),
      });
    } catch (err) {
      console.error('Admin direct login error:', err);
      res.status(500).json({ error: 'Unable to sign in to Admin Portal.' });
    }
  });

  app.post('/api/admin/change-master-password', requireAuth, async (req: AuthRequest, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkLoginRateLimit(`admchg:${clientIp}`, 15)) {
      res.status(429).json({ error: 'Too many password update attempts. Please wait a few minutes.' });
      return;
    }
    try {
      const caller = req.user!;
      const session = getAdminSessionFromReq(req);
      if (!session || session.role !== 'super_admin') {
        res.status(403).json({ error: 'Unlocked Super Admin session required.' });
        return;
      }
      if ((process.env.ADMIN_PANEL_PASSCODE || '').trim()) {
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

      const [masterRow] = await db
        .select()
        .from(adminCredentials)
        .where(eq(adminCredentials.id, 'master'))
        .limit(1);
      if (!masterRow?.passwordHash || !verifyPasswordScrypt(currentPassword, masterRow.passwordHash)) {
        res.status(403).json({ error: 'Current Main Admin password is incorrect.' });
        return;
      }

      const nextHash = hashPasswordScrypt(newPassword);
      await db
        .update(adminCredentials)
        .set({ passwordHash: nextHash, updatedBy: caller.uid, updatedAt: new Date() })
        .where(eq(adminCredentials.id, 'master'));

      const freshSessionToken = issueAdminSessionToken({
        uid: caller.uid,
        email: caller.email,
        role: 'super_admin',
        canApprovePayments: true,
        canApproveWithdrawals: true,
      });
      setAdminCookie(req, res, freshSessionToken);
      res.json({ ok: true, sessionToken: freshSessionToken });
    } catch (err) {
      console.error('Change master password error:', err);
      res.status(500).json({ error: 'Failed to update Main Admin password.' });
    }
  });

  // Scoped Admin / Sub-Admin Dashboard Data
  app.get('/api/admin/dashboard', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const session = getAdminSessionFromReq(req);
      if (!session) {
        res.status(403).json({ error: 'Unlocked Admin session required.' });
        return;
      }

      const isSuper = session.role === 'super_admin';
      const allowPayments = isSuper || session.canApprovePayments;
      const allowWithdrawals = isSuper || session.canApproveWithdrawals;

      const [memberRows, subAdminRows, inquiryRows, orderRows, depositRows, withdrawalRows] = await Promise.all([
        isSuper ? db.select().from(users).orderBy(desc(users.createdAt)).limit(1000) : Promise.resolve([]),
        isSuper ? db.select().from(subAdmins).limit(100) : Promise.resolve([]),
        isSuper
          ? safeRunFranchiseInquiryQuery(
              () => db.select().from(franchiseInquiries).orderBy(desc(franchiseInquiries.createdAt)).limit(1000),
              async () =>
                (
                  await db
                    .select(BASE_FRANCHISE_INQUIRY_COLS)
                    .from(franchiseInquiries)
                    .orderBy(desc(franchiseInquiries.createdAt))
                    .limit(1000)
                ).map((r) => ({ ...r, packageAmountInr: 500000, packageLabel: null })),
            )
          : Promise.resolve([]),
        allowPayments ? db.select().from(orders).orderBy(desc(orders.createdAt)).limit(300) : Promise.resolve([]),
        allowPayments
          ? db.select().from(depositRequests).orderBy(desc(depositRequests.createdAt)).limit(500)
          : Promise.resolve([]),
        allowWithdrawals
          ? db.select().from(withdrawalRequests).orderBy(desc(withdrawalRequests.createdAt)).limit(500)
          : Promise.resolve([]),
      ]);

      subAdminRows.sort((a, b) => a.displayName.localeCompare(b.displayName));

      res.json({
        allMembers: memberRows.map((m) => sanitizePublicUser(m)),
        allSubAdmins: subAdminRows.map((s) => ({ ...s, passwordHash: '' })),
        allFranchiseInquiries: inquiryRows,
        allOrders: orderRows,
        allDeposits: depositRows,
        allWithdrawals: withdrawalRows,
      });
    } catch (err) {
      console.error('Admin dashboard fetch failed:', err);
      res.status(500).json({ error: 'Unable to load admin console data.' });
    }
  });

  // Super Admin Catalog & Content Mutations
  app.put('/api/admin/catalog', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const session = getAdminSessionFromReq(req);
      if (!session || session.role !== 'super_admin') {
        res.status(403).json({ error: 'Unlocked Super Admin session required.' });
        return;
      }
      const item = req.body as Record<string, unknown>;
      const id = typeof item.id === 'string' ? item.id.trim().slice(0, 80) : '';
      const title = typeof item.title === 'string' ? item.title.trim().slice(0, 140) : '';
      const price = Math.round(Number(item.price));
      if (!id || !title || !Number.isFinite(price) || price <= 0) {
        res.status(400).json({ error: 'Invalid catalog item.' });
        return;
      }
      const values = {
        id,
        type: item.type === 'service' ? 'service' : 'product',
        title,
        titleHi: typeof item.titleHi === 'string' ? item.titleHi.slice(0, 160) : null,
        subtitle: typeof item.subtitle === 'string' ? item.subtitle.slice(0, 300) : null,
        subtitleHi: typeof item.subtitleHi === 'string' ? item.subtitleHi.slice(0, 300) : null,
        category: typeof item.category === 'string' ? item.category.slice(0, 80) : 'Wellness',
        price,
        directCommission: Math.max(0, Math.round(Number(item.directCommission || 0))),
        commissionPct: item.commissionPct != null ? Number(item.commissionPct) : null,
        durationMin: item.durationMin != null ? Math.round(Number(item.durationMin)) : null,
        stock: Math.max(0, Math.round(Number(item.stock ?? 50))),
        imageUrl: sanitizeSafeMediaUrl(item.imageUrl, 500) || '',
        inStock: Boolean(item.inStock),
        updatedAt: new Date(),
      };
      await db.insert(catalog).values(values).onConflictDoUpdate({ target: catalog.id, set: values });
      res.json({ ok: true });
    } catch (err) {
      console.error('Admin upsert catalog failed:', err);
      res.status(500).json({ error: 'Unable to save catalog item.' });
    }
  });

  app.patch('/api/admin/catalog/:id/stock', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const session = getAdminSessionFromReq(req);
      if (!session || session.role !== 'super_admin') {
        res.status(403).json({ error: 'Unlocked Super Admin session required.' });
        return;
      }
      const itemId = String(req.params.id || '').slice(0, 80);
      const inStock = Boolean((req.body as { inStock?: unknown }).inStock);
      const [existing] = await db.select().from(catalog).where(eq(catalog.id, itemId)).limit(1);
      if (!existing) {
        res.status(404).json({ error: 'Catalog item not found.' });
        return;
      }
      await db
        .update(catalog)
        .set({
          inStock,
          stock: inStock && existing.stock <= 0 ? 50 : existing.stock,
          updatedAt: new Date(),
        })
        .where(eq(catalog.id, itemId));
      res.json({ ok: true });
    } catch (err) {
      console.error('Toggle catalog stock failed:', err);
      res.status(500).json({ error: 'Unable to update stock status.' });
    }
  });

  app.delete('/api/admin/catalog/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const session = getAdminSessionFromReq(req);
      if (!session || session.role !== 'super_admin') {
        res.status(403).json({ error: 'Unlocked Super Admin session required.' });
        return;
      }
      await db.delete(catalog).where(eq(catalog.id, String(req.params.id || '').slice(0, 80)));
      res.json({ ok: true });
    } catch (err) {
      console.error('Delete catalog failed:', err);
      res.status(500).json({ error: 'Unable to delete catalog item.' });
    }
  });

  // Super Admin Package Management (Add / Edit / Activate / Deactivate / Delete)
  app.put('/api/admin/packages', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const session = getAdminSessionFromReq(req);
      if (!session || session.role !== 'super_admin') {
        res.status(403).json({ error: 'Unlocked Super Admin session required.' });
        return;
      }
      const pkg = req.body as Record<string, unknown>;
      const id = typeof pkg.id === 'string' ? pkg.id.trim().slice(0, 80) : '';
      const name = typeof pkg.name === 'string' ? pkg.name.trim().slice(0, 120) : '';
      const includes = typeof pkg.includes === 'string' ? pkg.includes.trim().slice(0, 200) : '';
      const priceInr = Math.round(Number(pkg.priceInr));
      if (!id || !name || !includes || !Number.isFinite(priceInr) || priceInr < 1 || priceInr > 500000) {
        res.status(400).json({ error: 'Enter valid package name, includes, and price (₹1–₹5,00,000).' });
        return;
      }
      const rawHighlight =
        pkg.highlight === 'recommended' || pkg.highlight === 'complete' ? pkg.highlight : null;
      const values = {
        id,
        order: Math.max(1, Math.round(Number(pkg.order || 1))),
        name,
        includes,
        shortIncludes:
          typeof pkg.shortIncludes === 'string' && pkg.shortIncludes.trim()
            ? pkg.shortIncludes.trim().slice(0, 120)
            : includes.slice(0, 120),
        kitsCount: Math.max(0, Math.round(Number(pkg.kitsCount ?? 1))),
        sessionsCount: Math.max(0, Math.round(Number(pkg.sessionsCount ?? 0))),
        kitLasts:
          typeof pkg.kitLasts === 'string' && pkg.kitLasts.trim()
            ? pkg.kitLasts.trim().slice(0, 60)
            : '1 month',
        priceInr,
        highlight: rawHighlight,
        calloutTitle:
          typeof pkg.calloutTitle === 'string' && pkg.calloutTitle.trim()
            ? pkg.calloutTitle.trim().slice(0, 120)
            : rawHighlight === 'recommended'
              ? `Recommended: ${name}`
              : rawHighlight === 'complete'
                ? `Most complete: ${name}`
                : null,
        calloutNote:
          typeof pkg.calloutNote === 'string' && pkg.calloutNote.trim()
            ? pkg.calloutNote.trim().slice(0, 240)
            : null,
        active: Boolean(pkg.active),
        updatedAt: new Date(),
      };
      await db
        .insert(jointCarePackages)
        .values(values)
        .onConflictDoUpdate({ target: jointCarePackages.id, set: values });
      res.json({ ok: true });
    } catch (err) {
      console.error('Admin upsert package failed:', err);
      res.status(500).json({ error: 'Unable to save package.' });
    }
  });

  app.patch('/api/admin/packages/:id/status', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const session = getAdminSessionFromReq(req);
      if (!session || session.role !== 'super_admin') {
        res.status(403).json({ error: 'Unlocked Super Admin session required.' });
        return;
      }
      const pkgId = String(req.params.id || '').slice(0, 80);
      const active = Boolean((req.body as { active?: unknown }).active);
      const [existing] = await db
        .select()
        .from(jointCarePackages)
        .where(eq(jointCarePackages.id, pkgId))
        .limit(1);
      if (!existing) {
        res.status(404).json({ error: 'Package not found.' });
        return;
      }
      await db
        .update(jointCarePackages)
        .set({ active, updatedAt: new Date() })
        .where(eq(jointCarePackages.id, pkgId));
      res.json({ ok: true, active });
    } catch (err) {
      console.error('Toggle package status failed:', err);
      res.status(500).json({ error: 'Unable to update package status.' });
    }
  });

  app.delete('/api/admin/packages/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const session = getAdminSessionFromReq(req);
      if (!session || session.role !== 'super_admin') {
        res.status(403).json({ error: 'Unlocked Super Admin session required.' });
        return;
      }
      await db
        .delete(jointCarePackages)
        .where(eq(jointCarePackages.id, String(req.params.id || '').slice(0, 80)));
      res.json({ ok: true });
    } catch (err) {
      console.error('Delete package failed:', err);
      res.status(500).json({ error: 'Unable to delete package.' });
    }
  });

  app.patch('/api/admin/orders/:id/status', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const session = getAdminSessionFromReq(req);
      if (!session || session.role !== 'super_admin') {
        res.status(403).json({ error: 'Unlocked Super Admin session required.' });
        return;
      }
      const status = (req.body as { status?: unknown }).status === 'cancelled' ? 'cancelled' : 'completed';
      await db
        .update(orders)
        .set({ status, updatedAt: new Date() })
        .where(eq(orders.id, String(req.params.id || '').slice(0, 80)));
      res.json({ ok: true });
    } catch (err) {
      console.error('Order status update failed:', err);
      res.status(500).json({ error: 'Unable to update order status.' });
    }
  });

  app.put('/api/admin/hero-slides', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const session = getAdminSessionFromReq(req);
      if (!session || session.role !== 'super_admin') {
        res.status(403).json({ error: 'Unlocked Super Admin session required.' });
        return;
      }
      const s = req.body as Record<string, unknown>;
      const id = typeof s.id === 'string' ? s.id.trim().slice(0, 80) : '';
      if (!id) {
        res.status(400).json({ error: 'Slide ID required.' });
        return;
      }
      const values = {
        id,
        order: Math.max(0, Math.round(Number(s.order || 0))),
        imageUrl: sanitizeSafeMediaUrl(s.imageUrl, 120000) || '',
        tagEn: String(s.tagEn || ''),
        tagHi: String(s.tagHi || ''),
        tagHg: String(s.tagHg || ''),
        titleEn: String(s.titleEn || ''),
        titleHi: String(s.titleHi || ''),
        titleHg: String(s.titleHg || ''),
        descEn: String(s.descEn || ''),
        descHi: String(s.descHi || ''),
        descHg: String(s.descHg || ''),
        ctaEn: String(s.ctaEn || ''),
        ctaHi: String(s.ctaHi || ''),
        ctaHg: String(s.ctaHg || ''),
        filterTarget: String(s.filterTarget || 'service'),
        active: Boolean(s.active),
        updatedAt: new Date(),
      };
      await db.insert(heroSlides).values(values).onConflictDoUpdate({ target: heroSlides.id, set: values });
      res.json({ ok: true });
    } catch (err) {
      console.error('Upsert hero slide failed:', err);
      res.status(500).json({ error: 'Unable to save hero slide.' });
    }
  });

  app.delete('/api/admin/hero-slides/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const session = getAdminSessionFromReq(req);
      if (!session || session.role !== 'super_admin') {
        res.status(403).json({ error: 'Unlocked Super Admin session required.' });
        return;
      }
      await db.delete(heroSlides).where(eq(heroSlides.id, String(req.params.id || '').slice(0, 80)));
      res.json({ ok: true });
    } catch (err) {
      console.error('Delete hero slide failed:', err);
      res.status(500).json({ error: 'Unable to delete hero slide.' });
    }
  });

  app.put('/api/admin/mlm-levels', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const session = getAdminSessionFromReq(req);
      if (!session || session.role !== 'super_admin') {
        res.status(403).json({ error: 'Unlocked Super Admin session required.' });
        return;
      }
      const body = req.body as { levels?: Array<Record<string, unknown>> };
      const levels = Array.isArray(body.levels) ? body.levels : [];
      if (levels.length === 0) {
        res.status(400).json({ error: 'No MLM levels payload provided.' });
        return;
      }

      const savedRows = await db.transaction(async (tx) => {
        for (const lvl of levels) {
          const levelNum = Math.round(Number(lvl.level));
          if (!Number.isFinite(levelNum) || levelNum < 1 || levelNum > 20) continue;
          const id = typeof lvl.id === 'string' && lvl.id.trim() ? lvl.id.trim() : `level-${levelNum}`;
          const parsedDirects = Number(lvl.requiredDirects ?? 0);
          const requiredDirects = Number.isFinite(parsedDirects)
            ? Math.max(0, Math.min(1000, Math.round(parsedDirects)))
            : 0;
          const parsedRate = Number(lvl.commissionRatePct ?? 0);
          const commissionRatePct = Number.isFinite(parsedRate)
            ? Math.max(0, Math.min(50, Math.round(parsedRate * 1000) / 1000))
            : 0;
          const defaultReqText =
            requiredDirects === 0
              ? '0 Directs Required (Open)'
              : `${requiredDirects} Direct Referral${requiredDirects === 1 ? '' : 's'}`;
          const defaultReqTextHi =
            requiredDirects === 0
              ? '0 डायरेक्ट जरूरी (तुरंत खुला)'
              : `${requiredDirects} डायरेक्ट रेफरल`;

          const updateFields = {
            tierLabel: String(lvl.tierLabel || `Level ${levelNum}`).slice(0, 120),
            tierLabelHi: String(lvl.tierLabelHi || lvl.tierLabel || `Level ${levelNum}`).slice(0, 120),
            commissionRatePct,
            requiredDirects,
            unlockRequirement: String(lvl.unlockRequirement || defaultReqText).slice(0, 200),
            unlockRequirementHi: String(
              lvl.unlockRequirementHi || lvl.unlockRequirement || defaultReqTextHi,
            ).slice(0, 200),
            updatedAt: new Date(),
          };

          const updated = await tx
            .update(mlmLevels)
            .set(updateFields)
            .where(eq(mlmLevels.level, levelNum))
            .returning({ id: mlmLevels.id });

          if (updated.length === 0) {
            await tx
              .insert(mlmLevels)
              .values({
                id,
                level: levelNum,
                ...updateFields,
              })
              .onConflictDoUpdate({
                target: mlmLevels.level,
                set: updateFields,
              });
          }
        }

        const savedList = await tx
          .select()
          .from(mlmLevels)
          .where(gte(mlmLevels.level, 1))
          .orderBy(asc(mlmLevels.level))
          .limit(20);

        const level1Row = savedList.find((row) => row.level === 1);
        let syncedConfig: typeof systemConfig.$inferSelect | null = null;
        if (level1Row) {
          const [existingCfg] = await tx
            .select()
            .from(systemConfig)
            .where(eq(systemConfig.id, 'default'))
            .limit(1);
          if (existingCfg) {
            const [updatedCfg] = await tx
              .update(systemConfig)
              .set({
                directRatePct: level1Row.commissionRatePct,
                updatedBy: req.user!.uid,
                updatedAt: new Date(),
              })
              .where(eq(systemConfig.id, 'default'))
              .returning();
            syncedConfig = updatedCfg || null;
          } else {
            const [insertedCfg] = await tx
              .insert(systemConfig)
              .values({
                id: 'default',
                directRatePct: level1Row.commissionRatePct,
                updatedBy: req.user!.uid,
                updatedAt: new Date(),
              })
              .returning();
            syncedConfig = insertedCfg || null;
          }
        }

        return { savedRows: savedList, syncedConfig };
      });

      res.json({
        ok: true,
        mlmLevels: savedRows.savedRows,
        ...(savedRows.syncedConfig ? { systemConfig: savedRows.syncedConfig } : {}),
      });
    } catch (err) {
      console.error('Save MLM levels failed:', err);
      res.status(500).json({ error: 'Unable to save MLM commission rates.' });
    }
  });

  app.put('/api/admin/rank-rewards', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const session = getAdminSessionFromReq(req);
      if (!session || session.role !== 'super_admin') {
        res.status(403).json({ error: 'Unlocked Super Admin session required.' });
        return;
      }
      const r = req.body as Record<string, unknown>;
      const id = typeof r.id === 'string' ? r.id.trim().slice(0, 80) : '';
      const rankName = typeof r.rankName === 'string' ? r.rankName.trim().slice(0, 80) : '';
      if (!id || !rankName) {
        res.status(400).json({ error: 'Rank ID and Rank Name are required.' });
        return;
      }
      const parsedOrder = Number(r.order);
      const order = Number.isFinite(parsedOrder) ? Math.max(1, Math.min(100, Math.round(parsedOrder))) : 1;
      const levelLabelRaw = typeof r.levelLabel === 'string' ? r.levelLabel.trim().slice(0, 40) : '';
      const levelLabel = levelLabelRaw || `Level ${order}`;
      const parsedAllowance = Number(r.rewardBonusInr ?? 0);
      const rewardBonusInr = Number.isFinite(parsedAllowance)
        ? Math.max(0, Math.min(10000000, Math.round(parsedAllowance)))
        : 0;
      const parsedMonths = Number(r.allowanceMonths ?? 6);
      const allowanceMonths = Number.isFinite(parsedMonths)
        ? Math.max(1, Math.min(120, Math.round(parsedMonths)))
        : 6;
      const parsedRoyalty = Number(r.royaltyPct ?? 0);
      const royaltyPct = Number.isFinite(parsedRoyalty)
        ? Math.max(0, Math.min(100, Math.round(parsedRoyalty * 100) / 100))
        : 0;
      const parsedTeamSales = Number(r.minTeamSales ?? 0);
      const minTeamSales = Number.isFinite(parsedTeamSales) ? Math.max(0, Math.round(parsedTeamSales)) : 0;
      const parsedDirects = Number(r.minDirectReferrals ?? 0);
      const minDirectReferrals = Number.isFinite(parsedDirects) ? Math.max(0, Math.round(parsedDirects)) : 0;

      const defaultTitle =
        royaltyPct > 0
          ? `Monthly allowance ₹${rewardBonusInr.toLocaleString('en-IN')} (for ${allowanceMonths} months) + ${royaltyPct}% Company Turnover Royalty`
          : `Monthly allowance ₹${rewardBonusInr.toLocaleString('en-IN')} (for ${allowanceMonths} months)`;
      const rawTitle = typeof r.rewardTitle === 'string' ? r.rewardTitle.trim().slice(0, 200) : '';
      const rewardTitle = rawTitle || defaultTitle;
      const rawTitleHi = typeof r.rewardTitleHi === 'string' ? r.rewardTitleHi.trim().slice(0, 200) : '';

      const values = {
        id,
        order,
        levelLabel,
        rankName,
        minTeamSales,
        minDirectReferrals,
        rewardTitle,
        rewardTitleHi: rawTitleHi || rewardTitle,
        rewardBonusInr,
        allowanceMonths,
        royaltyPct,
        active: Boolean(r.active),
        updatedAt: new Date(),
      };
      await db.insert(rankRewards).values(values).onConflictDoUpdate({ target: rankRewards.id, set: values });
      const savedRanks = await db
        .select()
        .from(rankRewards)
        .where(gte(rankRewards.order, 1))
        .orderBy(asc(rankRewards.order))
        .limit(50);
      res.json({ ok: true, rankRewards: savedRanks });
    } catch (err) {
      console.error('Save rank reward failed:', err);
      res.status(500).json({ error: 'Unable to save rank reward.' });
    }
  });

  app.patch('/api/admin/rank-rewards/:id/status', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const session = getAdminSessionFromReq(req);
      if (!session || session.role !== 'super_admin') {
        res.status(403).json({ error: 'Unlocked Super Admin session required.' });
        return;
      }
      const rankId = String(req.params.id || '').slice(0, 80);
      const active = Boolean((req.body as { active?: unknown }).active);
      const [existing] = await db
        .select()
        .from(rankRewards)
        .where(eq(rankRewards.id, rankId))
        .limit(1);
      if (!existing) {
        res.status(404).json({ error: 'Rank reward not found.' });
        return;
      }
      await db
        .update(rankRewards)
        .set({ active, updatedAt: new Date() })
        .where(eq(rankRewards.id, rankId));
      const savedRanks = await db
        .select()
        .from(rankRewards)
        .where(gte(rankRewards.order, 1))
        .orderBy(asc(rankRewards.order))
        .limit(50);
      res.json({ ok: true, rankRewards: savedRanks });
    } catch (err) {
      console.error('Toggle rank reward status failed:', err);
      res.status(500).json({ error: 'Unable to update rank status.' });
    }
  });

  app.delete('/api/admin/rank-rewards/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const session = getAdminSessionFromReq(req);
      if (!session || session.role !== 'super_admin') {
        res.status(403).json({ error: 'Unlocked Super Admin session required.' });
        return;
      }
      await db.delete(rankRewards).where(eq(rankRewards.id, String(req.params.id || '').slice(0, 80)));
      const savedRanks = await db
        .select()
        .from(rankRewards)
        .where(gte(rankRewards.order, 1))
        .orderBy(asc(rankRewards.order))
        .limit(50);
      res.json({ ok: true, rankRewards: savedRanks });
    } catch (err) {
      console.error('Delete rank reward failed:', err);
      res.status(500).json({ error: 'Unable to delete rank reward.' });
    }
  });

  app.put('/api/admin/franchise-districts', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const session = getAdminSessionFromReq(req);
      if (!session || session.role !== 'super_admin') {
        res.status(403).json({ error: 'Unlocked Super Admin session required.' });
        return;
      }
      const d = req.body as Record<string, unknown>;
      const id = typeof d.id === 'string' ? d.id.trim().slice(0, 80) : '';
      if (!id) {
        res.status(400).json({ error: 'District ID required.' });
        return;
      }
      const values = {
        id,
        stateCode: String(d.stateCode || '').toUpperCase().slice(0, 8),
        stateName: String(d.stateName || '').slice(0, 64),
        districtName: String(d.districtName || '').slice(0, 80),
        status: d.status === 'open' ? 'open' : 'vacant',
        centreName: typeof d.centreName === 'string' && d.centreName.trim() ? d.centreName.trim().slice(0, 140) : null,
        cityAddress:
          typeof d.cityAddress === 'string' && d.cityAddress.trim() ? d.cityAddress.trim().slice(0, 200) : null,
        contactPhone:
          typeof d.contactPhone === 'string' && d.contactPhone.trim() ? d.contactPhone.trim().slice(0, 32) : null,
        mapX: Number(d.mapX || 0),
        mapY: Number(d.mapY || 0),
        updatedAt: new Date(),
      };
      await db
        .insert(franchiseDistricts)
        .values(values)
        .onConflictDoUpdate({ target: franchiseDistricts.id, set: values });
      res.json({ ok: true });
    } catch (err) {
      console.error('Upsert franchise district failed:', err);
      res.status(500).json({ error: 'Unable to save franchise district.' });
    }
  });

  app.delete('/api/admin/franchise-districts/:id', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const session = getAdminSessionFromReq(req);
      if (!session || session.role !== 'super_admin') {
        res.status(403).json({ error: 'Unlocked Super Admin session required.' });
        return;
      }
      await db
        .delete(franchiseDistricts)
        .where(eq(franchiseDistricts.id, String(req.params.id || '').slice(0, 80)));
      res.json({ ok: true });
    } catch (err) {
      console.error('Delete franchise district failed:', err);
      res.status(500).json({ error: 'Unable to delete franchise district.' });
    }
  });

  app.post('/api/admin/franchise-districts/reset-dhanbad', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const session = getAdminSessionFromReq(req);
      if (!session || session.role !== 'super_admin') {
        res.status(403).json({ error: 'Unlocked Super Admin session required.' });
        return;
      }
      await db.transaction(async (tx) => {
        await tx.delete(franchiseDistricts);
        await tx.insert(franchiseDistricts).values(SEED_FRANCHISE_DISTRICTS);
      });
      res.json({ ok: true });
    } catch (err) {
      console.error('Reset franchise map failed:', err);
      res.status(500).json({ error: 'Unable to reset franchise map.' });
    }
  });

  app.put('/api/admin/franchise-levels', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const session = getAdminSessionFromReq(req);
      if (!session || session.role !== 'super_admin') {
        res.status(403).json({ error: 'Unlocked Super Admin session required.' });
        return;
      }
      const incoming = ((req.body as { levels?: Array<Record<string, unknown>> }).levels || []).slice(0, 5);
      const savedFranchiseLevels = await db.transaction(async (tx) => {
        await tx.delete(franchiseLevels).where(gt(franchiseLevels.level, 5));
        for (const lvl of incoming) {
          const levelNum = Math.round(Number(lvl.level));
          if (!Number.isFinite(levelNum) || levelNum < 1 || levelNum > 5) continue;
          const id = `fr-level-${levelNum}`;
          const parsedRate = Number(lvl.commissionRatePct ?? 0);
          const commissionRatePct = Number.isFinite(parsedRate)
            ? Math.max(0, Math.min(50, Math.round(parsedRate * 1000) / 1000))
            : 0;
          const updateFields = {
            tierLabel: String(lvl.tierLabel || `Level ${levelNum}`).slice(0, 120),
            tierLabelHi: String(lvl.tierLabelHi || lvl.tierLabel || `Level ${levelNum}`).slice(0, 120),
            commissionRatePct,
            benefitSummary: String(lvl.benefitSummary || '').slice(0, 200),
            benefitSummaryHi: String(lvl.benefitSummaryHi || lvl.benefitSummary || '').slice(0, 200),
            updatedAt: new Date(),
          };
          const updated = await tx
            .update(franchiseLevels)
            .set(updateFields)
            .where(eq(franchiseLevels.level, levelNum))
            .returning({ id: franchiseLevels.id });
          if (updated.length === 0) {
            await tx
              .insert(franchiseLevels)
              .values({
                id,
                level: levelNum,
                ...updateFields,
              })
              .onConflictDoUpdate({ target: franchiseLevels.level, set: updateFields });
          }
        }
        return tx
          .select()
          .from(franchiseLevels)
          .where(and(gte(franchiseLevels.level, 1), lte(franchiseLevels.level, 5)))
          .orderBy(asc(franchiseLevels.level))
          .limit(5);
      });
      res.json({ ok: true, franchiseLevels: savedFranchiseLevels });
    } catch (err) {
      console.error('Save franchise levels failed:', err);
      res.status(500).json({ error: 'Unable to save franchise commission tiers.' });
    }
  });

  app.get('/api/admin/franchise-inquiries/export-csv', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const session = getAdminSessionFromReq(req);
      if (!session || session.role !== 'super_admin') {
        res.status(403).json({ error: 'Unlocked Super Admin session required.' });
        return;
      }
      await ensureSeedDataSafe();
      const rows = await safeRunFranchiseInquiryQuery(
        () => db.select().from(franchiseInquiries).orderBy(desc(franchiseInquiries.createdAt)),
        async () =>
          (
            await db
              .select(BASE_FRANCHISE_INQUIRY_COLS)
              .from(franchiseInquiries)
              .orderBy(desc(franchiseInquiries.createdAt))
          ).map((r) => ({ ...r, packageAmountInr: 500000, packageLabel: null })),
      );

      const header = [
        'Inquiry ID',
        'Submitted At',
        'Applicant Name',
        'Mobile Number',
        'Email',
        'Franchise Plan (INR)',
        'Franchise Plan Name',
        'State Code',
        'State Name',
        'District Name',
        'Reference / Partner Code',
        'User Query / Notes',
        'Status',
        'Admin Note',
      ];

      const lines = [
        header.map(escapeCsvCell).join(','),
        ...rows.map((r) =>
          [
            r.id,
            r.createdAt ? new Date(r.createdAt).toISOString() : '',
            r.applicantName,
            r.phone,
            r.email || '',
            r.packageAmountInr || 500000,
            r.packageLabel || '',
            r.stateCode,
            r.stateName,
            r.districtName,
            r.sponsorCode || '',
            r.notes || '',
            r.status,
            r.adminNote || '',
          ]
            .map(escapeCsvCell)
            .join(','),
        ),
      ];

      const dateTag = new Date().toISOString().slice(0, 10);
      const csvContent = '\uFEFF' + lines.join('\r\n');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', `attachment; filename="franchise-queries-${dateTag}.csv"`);
      res.send(csvContent);
    } catch (err) {
      console.error('Export franchise CSV error:', err);
      res.status(500).json({ error: 'Unable to export franchise queries CSV.' });
    }
  });

  app.post('/api/admin/franchise-inquiries/:id/review', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const session = getAdminSessionFromReq(req);
      if (!session || session.role !== 'super_admin') {
        res.status(403).json({ error: 'Unlocked Super Admin session required.' });
        return;
      }
      const inquiryId = String(req.params.id || '').slice(0, 80);
      const body = req.body as { decision?: unknown; adminNote?: unknown };
      const decision = body.decision === 'approved' ? 'approved' : 'rejected';

      const result = await db.transaction(async (tx) => {
        const cleanNote =
          typeof body.adminNote === 'string' && body.adminNote.trim()
            ? body.adminNote.trim().slice(0, 240)
            : decision === 'approved'
              ? 'Franchise inquiry approved by Admin'
              : 'Franchise inquiry declined';

        const [inq] = await tx
          .update(franchiseInquiries)
          .set({
            status: decision,
            adminNote: cleanNote,
            reviewedBy: req.user!.uid,
            updatedAt: new Date(),
          })
          .where(and(eq(franchiseInquiries.id, inquiryId), eq(franchiseInquiries.status, 'pending')))
          .returning();

        if (!inq) {
          const [existingInq] = await tx
            .select({ status: franchiseInquiries.status })
            .from(franchiseInquiries)
            .where(eq(franchiseInquiries.id, inquiryId))
            .limit(1);
          throw new Error(existingInq ? `Franchise inquiry already ${existingInq.status}.` : 'Franchise inquiry not found.');
        }

        await tx.insert(notifications).values({
          id: `notif-frqrev-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          userId: inq.userId,
          title:
            decision === 'approved'
              ? 'Franchise Inquiry Approved!'
              : 'Franchise Inquiry Update',
          body:
            decision === 'approved'
              ? `Your Physiotherapy Franchise query for ${inq.districtName}, ${inq.stateName} has been approved. ${cleanNote}`
              : `Your query for ${inq.districtName} was declined: ${cleanNote}`,
          category: 'system',
          read: false,
        });

        return {
          districtName: inq.districtName,
          paidLevelsCount: 0,
          totalFranchisePayout: 0,
          activatedApplicantId: false,
        };
      });

      res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to review franchise inquiry.';
      res.status(msg.includes('already') ? 409 : 400).json({ error: msg });
    }
  });

  app.patch('/api/admin/members/:uid', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const session = getAdminSessionFromReq(req);
      if (!session || session.role !== 'super_admin') {
        res.status(403).json({ error: 'Unlocked Super Admin session required.' });
        return;
      }
      const targetUid = String(req.params.uid || '').slice(0, 128);
      const body = req.body as { role?: unknown; status?: unknown; rank?: unknown };
      const role = ['member', 'therapist', 'sub_admin', 'admin'].includes(String(body.role))
        ? String(body.role)
        : 'member';
      const status = ['active', 'pending', 'suspended'].includes(String(body.status))
        ? String(body.status)
        : 'active';
      const cleanRankInput = typeof body.rank === 'string' ? body.rank.trim().slice(0, 80) : '';
      const rank = cleanRankInput ? cleanRankInput : undefined;

      await db.transaction(async (tx) => {
        await tx
          .update(users)
          .set({
            role,
            status,
            ...(rank ? { rank } : {}),
            updatedAt: new Date(),
          })
          .where(eq(users.uid, targetUid));

        await tx
          .update(genealogyNodes)
          .set({
            status,
            ...(rank ? { rank } : {}),
            updatedAt: new Date(),
          })
          .where(eq(genealogyNodes.uid, targetUid));
      });

      res.json({ ok: true });
    } catch (err) {
      console.error('Update member role failed:', err);
      res.status(500).json({ error: 'Unable to update member.' });
    }
  });

  app.get('/api/admin/members/:uid/details', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const session = getAdminSessionFromReq(req);
      if (!session || session.role !== 'super_admin') {
        res.status(403).json({ error: 'Unlocked Super Admin session required.' });
        return;
      }
      const targetUid = String(req.params.uid || '').trim().slice(0, 128);
      if (!targetUid) {
        res.status(400).json({ error: 'Member UID required.' });
        return;
      }

      const [member] = await db.select().from(users).where(eq(users.uid, targetUid)).limit(1);
      if (!member) {
        res.status(404).json({ error: 'Member account not found.' });
        return;
      }

      const [directRows, allNodeRows, orderRows, commRows, depRows, wdRows] = await Promise.all([
        db
          .select()
          .from(users)
          .where(and(eq(users.sponsorUid, targetUid), ne(users.uid, targetUid)))
          .orderBy(desc(users.createdAt))
          .limit(500),
        db.select().from(genealogyNodes).orderBy(asc(genealogyNodes.createdAt)).limit(2000),
        db.select().from(orders).where(eq(orders.userId, targetUid)).orderBy(desc(orders.createdAt)).limit(100),
        db
          .select()
          .from(commissions)
          .where(eq(commissions.userId, targetUid))
          .orderBy(desc(commissions.createdAt))
          .limit(200),
        db
          .select()
          .from(depositRequests)
          .where(eq(depositRequests.userId, targetUid))
          .orderBy(desc(depositRequests.createdAt))
          .limit(100),
        db
          .select()
          .from(withdrawalRequests)
          .where(eq(withdrawalRequests.userId, targetUid))
          .orderBy(desc(withdrawalRequests.createdAt))
          .limit(100),
      ]);

      res.json({
        member: sanitizePublicUser(member),
        hasPassword: Boolean(member.passwordHash && member.passwordHash.startsWith('scrypt$')),
        directReferrals: directRows.map((d) => sanitizePublicUser(d)),
        genealogyNodes: allNodeRows,
        orders: orderRows,
        commissions: commRows,
        depositRequests: depRows,
        withdrawalRequests: wdRows,
      });
    } catch (err) {
      console.error('Fetch admin member details failed:', err);
      res.status(500).json({ error: 'Unable to load member details.' });
    }
  });

  app.post('/api/admin/members/:uid/reset-password', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const session = getAdminSessionFromReq(req);
      if (!session || session.role !== 'super_admin') {
        res.status(403).json({ error: 'Unlocked Super Admin session required.' });
        return;
      }
      const targetUid = String(req.params.uid || '').trim().slice(0, 128);
      const body = req.body as { newPassword?: unknown };
      const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
      if (!targetUid) {
        res.status(400).json({ error: 'Member UID required.' });
        return;
      }
      if (newPassword.length < 6 || newPassword.length > 128) {
        res.status(400).json({ error: 'New password must be 6 to 128 characters.' });
        return;
      }

      const [member] = await db.select().from(users).where(eq(users.uid, targetUid)).limit(1);
      if (!member) {
        res.status(404).json({ error: 'Member account not found.' });
        return;
      }

      await db
        .update(users)
        .set({
          passwordHash: hashPasswordScrypt(newPassword),
          updatedAt: new Date(),
        })
        .where(eq(users.uid, targetUid));

      res.json({
        ok: true,
        memberCode: member.memberCode,
        displayName: member.displayName,
      });
    } catch (err) {
      console.error('Admin reset member password failed:', err);
      res.status(500).json({ error: 'Unable to reset member password.' });
    }
  });

  app.patch('/api/admin/members/:uid/email', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const session = getAdminSessionFromReq(req);
      if (!session || session.role !== 'super_admin') {
        res.status(403).json({ error: 'Unlocked Super Admin session required.' });
        return;
      }
      const targetUid = String(req.params.uid || '').trim().slice(0, 128);
      const body = req.body as { email?: unknown };
      const cleanEmail = typeof body.email === 'string' ? body.email.trim().toLowerCase().slice(0, 200) : '';
      if (!targetUid) {
        res.status(400).json({ error: 'Member UID required.' });
        return;
      }
      if (!EMAIL_FORMAT_RE.test(cleanEmail)) {
        res.status(400).json({ error: 'Please enter a valid email address.' });
        return;
      }
      if (cleanEmail.endsWith('@member.sandhyaherbs.in')) {
        res.status(400).json({ error: 'Please enter a real email address (not @member.sandhyaherbs.in).' });
        return;
      }

      const [member] = await db.select().from(users).where(eq(users.uid, targetUid)).limit(1);
      if (!member) {
        res.status(404).json({ error: 'Member account not found.' });
        return;
      }
      if (cleanEmail === BOOTSTRAP_ADMIN_EMAIL.toLowerCase() && member.email.toLowerCase() !== cleanEmail) {
        res.status(403).json({ error: 'Reserved administrator email cannot be assigned to another member.' });
        return;
      }

      const [conflictUser] = await db
        .select({ uid: users.uid })
        .from(users)
        .where(and(ilike(users.email, cleanEmail), ne(users.uid, targetUid)))
        .limit(1);
      if (conflictUser) {
        res.status(409).json({ error: 'This email address is already linked to another member.' });
        return;
      }

      const [conflictSub] = await db
        .select({ uid: subAdmins.uid })
        .from(subAdmins)
        .where(and(ilike(subAdmins.email, cleanEmail), ne(subAdmins.uid, targetUid)))
        .limit(1);
      if (conflictSub) {
        res.status(409).json({ error: 'This email address is already linked to another Sub-Admin.' });
        return;
      }

      const updatedMember = await db.transaction(async (tx) => {
        const [u] = await tx
          .update(users)
          .set({ email: cleanEmail, updatedAt: new Date() })
          .where(eq(users.uid, targetUid))
          .returning();
        await tx
          .update(subAdmins)
          .set({ email: cleanEmail, updatedAt: new Date() })
          .where(eq(subAdmins.uid, targetUid));
        return u;
      });

      res.json({
        ok: true,
        member: updatedMember ? sanitizePublicUser(updatedMember) : null,
      });
    } catch (err) {
      console.error('Admin update member email failed:', err);
      res.status(500).json({ error: 'Unable to update member email.' });
    }
  });

  app.post('/api/admin/members/:uid/impersonate', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const session = getAdminSessionFromReq(req);
      if (!session || session.role !== 'super_admin') {
        res.status(403).json({ error: 'Unlocked Super Admin session required.' });
        return;
      }
      const targetUid = String(req.params.uid || '').trim().slice(0, 128);
      if (!targetUid) {
        res.status(400).json({ error: 'Member UID required.' });
        return;
      }

      const [member] = await db.select().from(users).where(eq(users.uid, targetUid)).limit(1);
      if (!member) {
        res.status(404).json({ error: 'Member account not found.' });
        return;
      }

      const partnerToken = issuePartnerSessionToken({
        uid: member.uid,
        email: member.email,
        name: member.displayName,
      });
      setPartnerCookie(req, res, partnerToken);
      res.append('Set-Cookie', formatCookieHeader(ADMIN_SESSION_COOKIE, '', 0, isHttpsRequest(req)));

      res.json({
        token: partnerToken,
        user: sanitizePublicUser(member),
      });
    } catch (err) {
      console.error('Admin impersonate member failed:', err);
      res.status(500).json({ error: 'Unable to open member session.' });
    }
  });

  // Permanent User Deletion from Entire Database (Unlocked Main Admin / super_admin ONLY)
  app.delete('/api/admin/members/:uid', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const session = getAdminSessionFromReq(req);
      if (!session || session.role !== 'super_admin') {
        res.status(403).json({ error: 'Unlocked Main Admin session required.' });
        return;
      }

      const targetUid = String(req.params.uid || '').trim().slice(0, 128);
      if (!targetUid) {
        res.status(400).json({ error: 'Member UID required.' });
        return;
      }

      if (targetUid === req.user!.uid) {
        res.status(403).json({ error: 'You cannot delete your own active Main Admin account.' });
        return;
      }

      const [target] = await db.select().from(users).where(eq(users.uid, targetUid)).limit(1);
      if (!target) {
        res.status(404).json({ error: 'Member account not found.' });
        return;
      }

      if (
        target.email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase() ||
        target.role === 'admin'
      ) {
        res.status(403).json({
          error: 'Protected Main Admin account cannot be deleted. Change role first if intended.',
        });
        return;
      }

      await db.transaction(async (tx) => {
        const nextSponsorUid =
          target.sponsorUid && target.sponsorUid !== targetUid ? target.sponsorUid : null;
        const nextSponsorCode = nextSponsorUid ? target.sponsorCode || '' : '';

        // 1. Re-link direct downline members & genealogy nodes to deleted user's upline (or root)
        await tx
          .update(users)
          .set({
            sponsorUid: nextSponsorUid,
            sponsorCode: nextSponsorCode,
            updatedAt: new Date(),
          })
          .where(and(eq(users.sponsorUid, targetUid), ne(users.uid, targetUid)));

        await tx
          .update(genealogyNodes)
          .set({
            sponsorUid: nextSponsorUid || '',
            updatedAt: new Date(),
          })
          .where(and(eq(genealogyNodes.sponsorUid, targetUid), ne(genealogyNodes.uid, targetUid)));

        await tx
          .update(genealogyNodes)
          .set({
            parentNodeId: nextSponsorUid || '',
            leg: nextSponsorUid ? 'direct' : 'root',
            updatedAt: new Date(),
          })
          .where(and(eq(genealogyNodes.parentNodeId, targetUid), ne(genealogyNodes.uid, targetUid)));

        // 2. Delete all dependent records referencing users.uid or belonging to this user
        await tx.delete(orders).where(eq(orders.userId, targetUid));
        await tx.delete(commissions).where(eq(commissions.userId, targetUid));
        await tx.delete(depositRequests).where(eq(depositRequests.userId, targetUid));
        await tx.delete(withdrawalRequests).where(eq(withdrawalRequests.userId, targetUid));
        await tx.delete(franchiseInquiries).where(eq(franchiseInquiries.userId, targetUid));
        await tx.delete(notifications).where(eq(notifications.userId, targetUid));
        await tx.delete(subAdmins).where(eq(subAdmins.uid, targetUid));
        await tx.delete(genealogyNodes).where(eq(genealogyNodes.uid, targetUid));

        // 3. Delete the primary user record
        await tx.delete(users).where(eq(users.uid, targetUid));
      });

      if (!targetUid.startsWith('usr-') && !targetUid.startsWith('kc-') && !targetUid.startsWith('sub-')) {
        adminAuth.deleteUser(targetUid).catch(() => undefined);
      }

      res.json({
        ok: true,
        deletedUid: targetUid,
        memberCode: target.memberCode,
        displayName: target.displayName,
      });
    } catch (err) {
      console.error('Delete member from database failed:', err);
      res.status(500).json({ error: 'Unable to delete member from database.' });
    }
  });

  app.post('/api/admin/commissions/:id/approve', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const session = getAdminSessionFromReq(req);
      if (!session || session.role !== 'super_admin') {
        res.status(403).json({ error: 'Unlocked Super Admin session required.' });
        return;
      }
      await db
        .update(commissions)
        .set({ status: 'paid_out', updatedAt: new Date() })
        .where(eq(commissions.id, String(req.params.id || '').slice(0, 80)));
      res.json({ ok: true });
    } catch (err) {
      console.error('Approve commission payout failed:', err);
      res.status(500).json({ error: 'Unable to approve payout.' });
    }
  });

  // Payment / Order UTR Review (Super Admin OR Sub-Admin with canApprovePayments)
  app.post('/api/admin/deposits/:id/review', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const session = getAdminSessionFromReq(req);
      if (!session || (session.role !== 'super_admin' && !session.canApprovePayments)) {
        res.status(403).json({ error: 'Unlocked Payment approval authorization required.' });
        return;
      }
      const depositId = String(req.params.id || '').slice(0, 80);
      const body = req.body as { decision?: unknown; adminNote?: unknown };
      const decision = body.decision === 'approved' ? 'approved' : 'rejected';

      const summary = await db.transaction(async (tx) => {
        const [existingDep] = await tx
          .select()
          .from(depositRequests)
          .where(eq(depositRequests.id, depositId))
          .limit(1);
        if (!existingDep) throw new Error('Deposit request not found.');
        if (existingDep.status !== 'pending') throw new Error(`Deposit already ${existingDep.status}.`);

        const orderIdMatch = existingDep.senderNote?.match(/\[OrderID:(ord-[a-zA-Z0-9\-_]+)\]/);
        const linkedOrderId = orderIdMatch ? orderIdMatch[1] : null;
        const [linkedOrder] = linkedOrderId
          ? await tx.select().from(orders).where(eq(orders.id, linkedOrderId)).limit(1)
          : [undefined];

        const cleanNote =
          typeof body.adminNote === 'string' && body.adminNote.trim()
            ? body.adminNote.trim().slice(0, 240)
            : decision === 'approved'
              ? linkedOrder
                ? 'Order UTR verified & confirmed'
                : 'UTR verified & credited'
              : 'UTR verification failed';

        const [dep] = await tx
          .update(depositRequests)
          .set({
            status: decision,
            adminNote: cleanNote,
            reviewedBy: req.user!.uid,
            updatedAt: new Date(),
          })
          .where(and(eq(depositRequests.id, depositId), eq(depositRequests.status, 'pending')))
          .returning();
        if (!dep) throw new Error('Deposit already processed.');

        if (linkedOrder && linkedOrder.paymentStatus === 'pending') {
          if (decision === 'approved') {
            const [cfg] = await tx.select().from(systemConfig).where(eq(systemConfig.id, 'default')).limit(1);
            const cashbackPct = cfg?.clinicCashbackPct ?? 5;
            const directPct = cfg?.directRatePct ?? 12;
            const monthKey = linkedOrder.monthKey || makeServerMonthKey();
            const cashbackAmt = Math.round((linkedOrder.subtotal * cashbackPct) / 100);
            const directAmt =
              linkedOrder.directCommission > 0
                ? linkedOrder.directCommission
                : Math.round((linkedOrder.subtotal * directPct) / 100);

            await tx
              .update(orders)
              .set({
                paymentStatus: 'paid',
                status: 'confirmed',
                paymentSignature: `ADMIN-VERIFIED-${dep.utrNumber}`.slice(0, 128),
                updatedAt: new Date(),
              })
              .where(eq(orders.id, linkedOrder.id));

            const pkgRowsForCheck = await tx.select({ name: jointCarePackages.name }).from(jointCarePackages);
            const isPackageLinkedOrder =
              Boolean(existingDep.senderNote?.startsWith('[PackageActivation]')) ||
              pkgRowsForCheck.some((pkg) => linkedOrder.summary.includes(`${pkg.name} —`)) ||
              JOINT_CARE_PACKAGES.some((pkg) => linkedOrder.summary.includes(`${pkg.name} —`));

            const [buyerProfile] = await tx.select().from(users).where(eq(users.uid, dep.userId)).limit(1);
            if (buyerProfile) {
              await tx
                .update(users)
                .set({
                  personalSales: buyerProfile.personalSales + linkedOrder.subtotal,
                  walletBalance: buyerProfile.walletBalance + cashbackAmt,
                  totalEarned: buyerProfile.totalEarned + cashbackAmt,
                  clinicCashback: buyerProfile.clinicCashback + cashbackAmt,
                  status:
                    isPackageLinkedOrder && buyerProfile.status === 'pending'
                      ? 'active'
                      : buyerProfile.status,
                  updatedAt: new Date(),
                })
                .where(eq(users.uid, dep.userId));
            }

            const [buyerNode] = await tx
              .select()
              .from(genealogyNodes)
              .where(eq(genealogyNodes.uid, dep.userId))
              .limit(1);
            if (buyerNode) {
              await tx
                .update(genealogyNodes)
                .set({
                  personalSales: buyerNode.personalSales + linkedOrder.subtotal,
                  status:
                    isPackageLinkedOrder && buyerNode.status === 'pending'
                      ? 'active'
                      : buyerNode.status,
                  updatedAt: new Date(),
                })
                .where(eq(genealogyNodes.uid, dep.userId));
            }

            if (cashbackAmt > 0) {
              await tx.insert(commissions).values({
                id: `com-cb-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
                userId: dep.userId,
                sourceOrderId: linkedOrder.id,
                sourceMemberCode: dep.memberCode,
                type: 'cashback',
                amount: cashbackAmt,
                description: `Self cashback (${cashbackPct}%) on UTR ${dep.utrNumber}`.slice(0, 240),
                status: 'credited',
                monthKey,
              });
            }

            let totalUplinePaid = 0;
            const sponsorUid = buyerProfile?.sponsorUid || buyerNode?.sponsorUid;
            if (sponsorUid && sponsorUid !== dep.userId) {
              const levelRows = await tx
                .select()
                .from(mlmLevels)
                .where(gte(mlmLevels.level, 1))
                .orderBy(asc(mlmLevels.level));
              const levelMap = new Map(levelRows.map((row) => [row.level, row]));
              const visited = new Set<string>([dep.userId]);
              let curSponsorUid: string | null | undefined = sponsorUid;

              for (let lvlNum = 1; lvlNum <= Math.max(10, levelRows.length); lvlNum += 1) {
                if (!curSponsorUid || visited.has(curSponsorUid)) break;
                visited.add(curSponsorUid);

                const [spUser] = await tx
                  .select()
                  .from(users)
                  .where(eq(users.uid, curSponsorUid))
                  .limit(1);
                if (!spUser) break;

                const lvlCfg = levelMap.get(lvlNum);
                const [{ value: ancestorDirects }] = await tx
                  .select({ value: count() })
                  .from(users)
                  .where(and(eq(users.sponsorUid, spUser.uid), ne(users.uid, spUser.uid)));

                const requiredDirects = Math.max(0, Number(lvlCfg?.requiredDirects ?? 0));
                const isLevelOpen = Number(ancestorDirects) >= requiredDirects;

                const levelCommAmt =
                  lvlNum === 1
                    ? directAmt
                    : lvlCfg
                      ? Math.round((linkedOrder.subtotal * lvlCfg.commissionRatePct) / 100)
                      : 0;

                if (isLevelOpen && levelCommAmt > 0) {
                  await tx
                    .update(users)
                    .set({
                      walletBalance: spUser.walletBalance + levelCommAmt,
                      totalEarned: spUser.totalEarned + levelCommAmt,
                      directBonus: spUser.directBonus + levelCommAmt,
                      updatedAt: new Date(),
                    })
                    .where(eq(users.uid, spUser.uid));

                  await tx.insert(commissions).values({
                    id: `com-l${lvlNum}-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
                    userId: spUser.uid,
                    sourceOrderId: linkedOrder.id,
                    sourceMemberCode: dep.memberCode,
                    type: 'direct',
                    amount: levelCommAmt,
                    description: (
                      lvlNum === 1
                        ? `Direct referral commission from ${dep.memberCode} (UTR: ${dep.utrNumber})`
                        : `Level ${lvlNum} (${lvlCfg?.commissionRatePct ?? 0}%) commission from ${dep.memberCode} (UTR: ${dep.utrNumber})`
                    ).slice(0, 240),
                    status: 'credited',
                    monthKey,
                  });

                  await tx.insert(notifications).values({
                    id: `notif-l${lvlNum}-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
                    userId: spUser.uid,
                    title: lvlNum === 1 ? 'New Direct Commission' : `Level ${lvlNum} Commission`,
                    body: `${dep.memberCode} order (₹${linkedOrder.subtotal}) approved by Admin — +₹${levelCommAmt} (Level ${lvlNum}) credited.`,
                    category: 'commission',
                    read: false,
                  });

                  totalUplinePaid += levelCommAmt;
                }

                curSponsorUid = spUser.sponsorUid;
              }

              const [spNode] = await tx
                .select()
                .from(genealogyNodes)
                .where(eq(genealogyNodes.uid, sponsorUid))
                .limit(1);
              if (spNode) {
                await tx
                  .update(genealogyNodes)
                  .set({
                    leftSales: spNode.leftSales + linkedOrder.subtotal,
                    updatedAt: new Date(),
                  })
                  .where(eq(genealogyNodes.uid, sponsorUid));
              }
            }

            const [rep] = await tx
              .select()
              .from(monthlyReports)
              .where(eq(monthlyReports.monthKey, monthKey))
              .limit(1);
            const prodAdd = linkedOrder.itemType === 'service' ? 0 : linkedOrder.subtotal;
            const clinicAdd = linkedOrder.itemType === 'service' ? linkedOrder.subtotal : 0;

            if (rep) {
              await tx
                .update(monthlyReports)
                .set({
                  productRevenue: rep.productRevenue + prodAdd,
                  clinicRevenue: rep.clinicRevenue + clinicAdd,
                  totalCommissionPaid: rep.totalCommissionPaid + cashbackAmt + totalUplinePaid,
                  ordersCount: rep.ordersCount + 1,
                  updatedAt: new Date(),
                })
                .where(eq(monthlyReports.monthKey, monthKey));
            } else {
              await tx.insert(monthlyReports).values({
                monthKey,
                label: makeServerMonthLabel(),
                productRevenue: prodAdd,
                clinicRevenue: clinicAdd,
                totalCommissionPaid: cashbackAmt + totalUplinePaid,
                newMembers: 0,
                ordersCount: 1,
                payoutsApproved: 0,
              });
            }

            const activatedViaLinkedOrder =
              isPackageLinkedOrder &&
              (buyerProfile?.status === 'pending' || buyerNode?.status === 'pending');
            await tx.insert(notifications).values({
              id: `notif-deprev-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
              userId: dep.userId,
              title: activatedViaLinkedOrder
                ? 'Partner ID Activated & Order Confirmed'
                : 'Payment Approved & Order Confirmed',
              body: `₹${linkedOrder.subtotal} (UTR: ${dep.utrNumber}) verified by Admin. ${
                activatedViaLinkedOrder ? 'Your Partner ID is now ACTIVE and order is confirmed' : 'Order confirmed'
              }${cashbackAmt > 0 ? ` + ₹${cashbackAmt} cashback added` : ''}.`,
              category: linkedOrder.itemType === 'service' ? 'clinic' : 'order',
              read: false,
            });
          } else {
            await tx
              .update(orders)
              .set({ paymentStatus: 'failed', status: 'cancelled', updatedAt: new Date() })
              .where(eq(orders.id, linkedOrder.id));

            await tx.insert(notifications).values({
              id: `notif-deprev-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
              userId: dep.userId,
              title: 'Order Payment Rejected',
              body: `₹${linkedOrder.subtotal} order (UTR: ${dep.utrNumber}) rejected by Admin: ${cleanNote}`,
              category: 'order',
              read: false,
            });
          }
        } else {
          let activatedStandaloneId = false;
          if (decision === 'approved') {
            const depNote = existingDep.senderNote || '';
            const isExplicitPackageDeposit = depNote.startsWith('[Package:');

            const [member] = await tx.select().from(users).where(eq(users.uid, dep.userId)).limit(1);
            const shouldActivatePending = Boolean(
              member && member.status === 'pending' && isExplicitPackageDeposit,
            );

            if (member) {
              if (shouldActivatePending) activatedStandaloneId = true;
              await tx
                .update(users)
                .set({
                  walletBalance: member.walletBalance + dep.amount,
                  status: shouldActivatePending ? 'active' : member.status,
                  updatedAt: new Date(),
                })
                .where(eq(users.uid, dep.userId));
            }

            if (shouldActivatePending) {
              const [memberNode] = await tx
                .select()
                .from(genealogyNodes)
                .where(eq(genealogyNodes.uid, dep.userId))
                .limit(1);
              if (memberNode && memberNode.status === 'pending') {
                await tx
                  .update(genealogyNodes)
                  .set({
                    status: 'active',
                    updatedAt: new Date(),
                  })
                  .where(eq(genealogyNodes.uid, dep.userId));
              }
            }

            await tx.insert(commissions).values({
              id: `com-dep-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
              userId: dep.userId,
              sourceMemberCode: dep.memberCode,
              type: 'deposit',
              amount: dep.amount,
              description: activatedStandaloneId
                ? `Wallet deposit approved & Partner ID activated (UTR: ${dep.utrNumber})`
                : `Wallet deposit approved (UTR: ${dep.utrNumber})`,
              status: 'credited',
              monthKey: makeServerMonthKey(),
            });
          }

          await tx.insert(notifications).values({
            id: `notif-deprev-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
            userId: dep.userId,
            title:
              decision === 'approved'
                ? activatedStandaloneId
                  ? 'Deposit Approved & Partner ID Active'
                  : 'Deposit Approved & Credited'
                : 'Deposit Request Rejected',
            body:
              decision === 'approved'
                ? activatedStandaloneId
                  ? `₹${dep.amount} (UTR: ${dep.utrNumber}) verified by Admin. Wallet credited and your Partner ID is now ACTIVE.`
                  : `₹${dep.amount} (UTR: ${dep.utrNumber}) verified by Admin and added to your wallet.`
                : `₹${dep.amount} deposit (UTR: ${dep.utrNumber}) rejected: ${cleanNote}`,
            category: 'commission',
            read: false,
          });
        }

        return { amount: dep.amount, memberCode: dep.memberCode, isOrder: Boolean(linkedOrder) };
      });

      res.json({ ok: true, ...summary });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to review deposit.';
      res.status(msg.includes('already') ? 409 : 400).json({ error: msg });
    }
  });

  // Withdrawal Review (Super Admin OR Sub-Admin with canApproveWithdrawals)
  app.post('/api/admin/withdrawals/:id/review', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const session = getAdminSessionFromReq(req);
      if (!session || (session.role !== 'super_admin' && !session.canApproveWithdrawals)) {
        res.status(403).json({ error: 'Unlocked Withdrawal approval authorization required.' });
        return;
      }
      const withdrawalId = String(req.params.id || '').slice(0, 80);
      const body = req.body as { decision?: unknown; settlementRef?: unknown; adminNote?: unknown };
      const decision = body.decision === 'approved' ? 'approved' : 'rejected';

      const summary = await db.transaction(async (tx) => {
        const cleanRef = typeof body.settlementRef === 'string' ? body.settlementRef.trim().slice(0, 64) : '';
        const cleanNote =
          typeof body.adminNote === 'string' && body.adminNote.trim()
            ? body.adminNote.trim().slice(0, 240)
            : decision === 'approved'
              ? cleanRef
                ? `Paid via Ref: ${cleanRef}`
                : 'Approved & settled by Admin'
              : 'Rejected & refunded to wallet';

        const [wd] = await tx
          .update(withdrawalRequests)
          .set({
            status: decision,
            adminNote: cleanNote,
            settlementRef: cleanRef || null,
            reviewedBy: req.user!.uid,
            updatedAt: new Date(),
          })
          .where(and(eq(withdrawalRequests.id, withdrawalId), eq(withdrawalRequests.status, 'pending')))
          .returning();

        if (!wd) {
          const [existingWd] = await tx
            .select({ status: withdrawalRequests.status })
            .from(withdrawalRequests)
            .where(eq(withdrawalRequests.id, withdrawalId))
            .limit(1);
          throw new Error(existingWd ? `Withdrawal already ${existingWd.status}.` : 'Withdrawal request not found.');
        }

        if (wd.commissionId) {
          await tx
            .update(commissions)
            .set({
              status: decision === 'approved' ? 'paid_out' : 'rejected',
              description:
                decision === 'approved'
                  ? `Withdrawal Paid (${cleanRef || wd.payoutMethod.toUpperCase()})`
                  : `Withdrawal Rejected & Refunded: ${cleanNote}`,
              updatedAt: new Date(),
            })
            .where(eq(commissions.id, wd.commissionId));
        }

        if (decision === 'rejected') {
          await tx
            .update(users)
            .set({
              walletBalance: sql`${users.walletBalance} + ${wd.amount}`,
              updatedAt: new Date(),
            })
            .where(eq(users.uid, wd.userId));
        }

        await tx.insert(notifications).values({
          id: `notif-wdrev-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          userId: wd.userId,
          title: decision === 'approved' ? 'Withdrawal Approved & Paid' : 'Withdrawal Rejected & Refunded',
          body:
            decision === 'approved'
              ? `₹${wd.amount} sent to your ${wd.payoutMethod.toUpperCase()} account.${
                  cleanRef ? ` Ref: ${cleanRef}` : ''
                }`
              : `₹${wd.amount} withdrawal rejected (${cleanNote}) and refunded to your wallet.`,
          category: 'commission',
          read: false,
        });

        return { amount: wd.amount, memberCode: wd.memberCode };
      });

      res.json({ ok: true, ...summary });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to review withdrawal.';
      res.status(msg.includes('already') ? 409 : 400).json({ error: msg });
    }
  });

  app.put('/api/admin/system-config', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const session = getAdminSessionFromReq(req);
      if (!session || session.role !== 'super_admin') {
        res.status(403).json({ error: 'Unlocked Super Admin session required.' });
        return;
      }
      const cfg = req.body as Record<string, unknown>;
      const result = await db.transaction(async (tx) => {
        const [existing] = await tx
          .select()
          .from(systemConfig)
          .where(eq(systemConfig.id, 'default'))
          .limit(1);

        const parsedDirect = Number(cfg.directRatePct ?? existing?.directRatePct ?? 12);
        const directRatePct = Number.isFinite(parsedDirect)
          ? Math.max(0, Math.min(50, Math.round(parsedDirect * 1000) / 1000))
          : (existing?.directRatePct ?? 12);

        const parsedCashback = Number(cfg.clinicCashbackPct ?? existing?.clinicCashbackPct ?? 5);
        const clinicCashbackPct = Number.isFinite(parsedCashback)
          ? Math.max(0, Math.min(50, Math.round(parsedCashback * 1000) / 1000))
          : (existing?.clinicCashbackPct ?? 5);

        const parsedMinPayout = Number(cfg.minPayoutAmount ?? existing?.minPayoutAmount ?? 500);
        const minPayoutAmount = Number.isFinite(parsedMinPayout)
          ? Math.max(50, Math.round(parsedMinPayout))
          : (existing?.minPayoutAmount ?? 500);

        const parsedMinDeposit = Number(cfg.minDepositAmount ?? existing?.minDepositAmount ?? 100);
        const minDepositAmount = Number.isFinite(parsedMinDeposit)
          ? Math.max(10, Math.round(parsedMinDeposit))
          : (existing?.minDepositAmount ?? 100);

        const parsedActivationFee = Number(cfg.idActivationFeeInr ?? existing?.idActivationFeeInr ?? 1500);
        const idActivationFeeInr = Number.isFinite(parsedActivationFee)
          ? Math.max(100, Math.min(500000, Math.round(parsedActivationFee)))
          : (existing?.idActivationFeeInr ?? 1500);

        const parsedFranchiseFee = Number(
          cfg.franchisePackageFeeInr ?? existing?.franchisePackageFeeInr ?? 500000,
        );
        const franchisePackageFeeInr = Number.isFinite(parsedFranchiseFee)
          ? Math.max(10000, Math.min(50000000, Math.round(parsedFranchiseFee)))
          : (existing?.franchisePackageFeeInr ?? 500000);

        const nextOutlookUrl =
          cfg.franchiseOutlookImageUrl !== undefined
            ? sanitizeSafeMediaUrl(cfg.franchiseOutlookImageUrl, 150000) ||
              existing?.franchiseOutlookImageUrl ||
              '/assets/aistudio/c26a3905-7de7-4bab-a44b-5a7cad44220e_5028bbd2.png'
            : existing?.franchiseOutlookImageUrl ||
              '/assets/aistudio/c26a3905-7de7-4bab-a44b-5a7cad44220e_5028bbd2.png';

        const nextDepositQrUrl =
          cfg.depositQrUrl !== undefined
            ? sanitizeSafeMediaUrl(cfg.depositQrUrl, 150000) || ''
            : existing?.depositQrUrl || '';

        const values = {
          id: 'default',
          directRatePct,
          clinicCashbackPct,
          minPayoutAmount,
          minDepositAmount,
          companyUpiId: String(
            cfg.companyUpiId !== undefined ? cfg.companyUpiId : (existing?.companyUpiId ?? 'sandhyaherbs@sbi'),
          ).slice(0, 120),
          companyBankName: String(
            cfg.companyBankName !== undefined
              ? cfg.companyBankName
              : (existing?.companyBankName ?? 'State Bank of India'),
          ).slice(0, 120),
          companyAccountName: String(
            cfg.companyAccountName !== undefined
              ? cfg.companyAccountName
              : (existing?.companyAccountName ?? 'Sandhya Herbs Wellness Centre'),
          ).slice(0, 140),
          companyAccountNumber: String(
            cfg.companyAccountNumber !== undefined
              ? cfg.companyAccountNumber
              : (existing?.companyAccountNumber ?? ''),
          ).slice(0, 40),
          companyIfsc: String(
            cfg.companyIfsc !== undefined ? cfg.companyIfsc : (existing?.companyIfsc ?? ''),
          )
            .toUpperCase()
            .slice(0, 24),
          depositQrUrl: nextDepositQrUrl,
          idActivationFeeInr,
          franchisePackageFeeInr,
          franchiseOutlookImageUrl: nextOutlookUrl,
          updatedBy: req.user!.uid,
          updatedAt: new Date(),
        };

        const [savedCfg] = await tx
          .insert(systemConfig)
          .values(values)
          .onConflictDoUpdate({ target: systemConfig.id, set: values })
          .returning();

        // Sync Level 1 rate in mlm_levels with Sponsor/Direct Rate (%)
        await tx
          .update(mlmLevels)
          .set({ commissionRatePct: directRatePct, updatedAt: new Date() })
          .where(eq(mlmLevels.level, 1));

        const updatedLevels = await tx
          .select()
          .from(mlmLevels)
          .where(gte(mlmLevels.level, 1))
          .orderBy(asc(mlmLevels.level))
          .limit(20);

        return { savedCfg, updatedLevels };
      });
      res.json({
        ok: true,
        systemConfig: result.savedCfg,
        mlmLevels: result.updatedLevels,
      });
    } catch (err) {
      console.error('Update system config failed:', err);
      res.status(500).json({ error: 'Unable to save system configuration.' });
    }
  });

  // Sub-Admin Management
  app.put('/api/admin/subadmins', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const session = getAdminSessionFromReq(req);
      if (!session || session.role !== 'super_admin') {
        res.status(403).json({ error: 'Unlocked Main Admin session required.' });
        return;
      }
      const body = req.body as {
        uid?: unknown;
        email?: unknown;
        displayName?: unknown;
        memberCode?: unknown;
        canApprovePayments?: unknown;
        canApproveWithdrawals?: unknown;
        active?: unknown;
        password?: unknown;
      };
      const targetUid = typeof body.uid === 'string' ? body.uid.trim().slice(0, 128) : '';
      const email = typeof body.email === 'string' ? body.email.trim().toLowerCase().slice(0, 200) : '';
      const displayName =
        typeof body.displayName === 'string' ? body.displayName.trim().slice(0, 120) : 'Sub-Admin';
      const memberCode =
        typeof body.memberCode === 'string' ? body.memberCode.trim().slice(0, 24) : 'KC-SUB';
      const allowPayments = Boolean(body.canApprovePayments);
      const allowWithdrawals = Boolean(body.canApproveWithdrawals);
      const active = Boolean(body.active);
      const rawPassword = typeof body.password === 'string' ? body.password.trim() : '';

      if (!targetUid || !email) {
        res.status(400).json({ error: 'Target member UID and email are required.' });
        return;
      }
      if (!allowPayments && !allowWithdrawals) {
        res.status(400).json({ error: 'Select at least one permission (Approve Payments or Approve Withdrawals).' });
        return;
      }

      const [existing] = await db.select().from(subAdmins).where(eq(subAdmins.uid, targetUid)).limit(1);
      let passwordHash = existing?.passwordHash || '';
      if (rawPassword) {
        if (rawPassword.length < 6 || rawPassword.length > 128) {
          res.status(400).json({ error: 'Sub-Admin password must be between 6 and 128 characters.' });
          return;
        }
        passwordHash = hashPasswordScrypt(rawPassword);
      }
      if (!passwordHash) {
        res.status(400).json({ error: 'Enter a password (minimum 6 characters) for this Sub-Admin.' });
        return;
      }

      await db.transaction(async (tx) => {
        await tx
          .insert(subAdmins)
          .values({
            uid: targetUid,
            email,
            displayName,
            memberCode,
            canApprovePayments: allowPayments,
            canApproveWithdrawals: allowWithdrawals,
            active,
            passwordHash,
            grantedBy: req.user!.uid,
          })
          .onConflictDoUpdate({
            target: subAdmins.uid,
            set: {
              email,
              displayName,
              memberCode,
              canApprovePayments: allowPayments,
              canApproveWithdrawals: allowWithdrawals,
              active,
              passwordHash,
              grantedBy: req.user!.uid,
              updatedAt: new Date(),
            },
          });

        const [targetUser] = await tx.select().from(users).where(eq(users.uid, targetUid)).limit(1);
        if (targetUser && targetUser.role !== 'admin') {
          await tx
            .update(users)
            .set({ role: active ? 'sub_admin' : 'member', updatedAt: new Date() })
            .where(eq(users.uid, targetUid));
        }
      });

      res.json({ ok: true });
    } catch (err) {
      console.error('Upsert subadmin failed:', err);
      res.status(500).json({ error: 'Unable to save Sub-Admin.' });
    }
  });

  app.patch('/api/admin/subadmins/:uid/active', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const session = getAdminSessionFromReq(req);
      if (!session || session.role !== 'super_admin') {
        res.status(403).json({ error: 'Unlocked Main Admin session required.' });
        return;
      }
      const targetUid = String(req.params.uid || '').slice(0, 128);
      const active = Boolean((req.body as { active?: unknown }).active);

      await db.transaction(async (tx) => {
        await tx
          .update(subAdmins)
          .set({ active, updatedAt: new Date() })
          .where(eq(subAdmins.uid, targetUid));
        const [targetUser] = await tx.select().from(users).where(eq(users.uid, targetUid)).limit(1);
        if (targetUser && targetUser.role !== 'admin') {
          await tx
            .update(users)
            .set({ role: active ? 'sub_admin' : 'member', updatedAt: new Date() })
            .where(eq(users.uid, targetUid));
        }
      });

      res.json({ ok: true });
    } catch (err) {
      console.error('Toggle subadmin active failed:', err);
      res.status(500).json({ error: 'Unable to update Sub-Admin status.' });
    }
  });

  app.delete('/api/admin/subadmins/:uid', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const session = getAdminSessionFromReq(req);
      if (!session || session.role !== 'super_admin') {
        res.status(403).json({ error: 'Unlocked Main Admin session required.' });
        return;
      }
      const targetUid = String(req.params.uid || '').slice(0, 128);
      await db.transaction(async (tx) => {
        await tx.delete(subAdmins).where(eq(subAdmins.uid, targetUid));
        const [targetUser] = await tx.select().from(users).where(eq(users.uid, targetUid)).limit(1);
        if (targetUser && targetUser.role === 'sub_admin') {
          await tx
            .update(users)
            .set({ role: 'member', updatedAt: new Date() })
            .where(eq(users.uid, targetUid));
        }
      });
      res.json({ ok: true });
    } catch (err) {
      console.error('Delete subadmin failed:', err);
      res.status(500).json({ error: 'Unable to revoke Sub-Admin.' });
    }
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({
      error: 'API route not found on running server. If you recently updated code, run: pm2 restart sandhyaherbs',
    });
  });

  const distDir = path.resolve(__dirname, 'dist');
  const isProduction = process.env.NODE_ENV === 'production' && fs.existsSync(distDir);

  if (isProduction) {
    app.use(express.static(distDir));
    app.get('*', (req: Request, res: Response, next) => {
      if (req.path.startsWith('/api/')) {
        next();
        return;
      }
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
