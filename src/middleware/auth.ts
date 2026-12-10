import crypto from 'node:crypto';
import { eq } from 'drizzle-orm';
import type { NextFunction, Request, Response } from 'express';
import { db } from '../db/index.ts';
import { adminCredentials } from '../db/schema.ts';
import { adminAuth } from '../lib/firebase-admin.ts';

export const BOOTSTRAP_ADMIN_EMAIL = 'sahilhussain19@gmail.com';
export const PARTNER_SESSION_COOKIE = 'sh_session';
export const ADMIN_SESSION_COOKIE = 'sh_admin_session';

const ENV_SESSION_SECRET =
  (process.env.USER_SESSION_SECRET ||
    process.env.ADMIN_SESSION_SECRET ||
    process.env.PAYMENT_HMAC_SECRET ||
    '').trim();

let runtimeSessionSecret = ENV_SESSION_SECRET || crypto.randomBytes(32).toString('hex');
let secretInitPromise: Promise<string> | null = null;

export function getSessionSecret(): string {
  return runtimeSessionSecret;
}

export async function initPersistentSessionSecret(): Promise<string> {
  if (ENV_SESSION_SECRET) {
    runtimeSessionSecret = ENV_SESSION_SECRET;
    return runtimeSessionSecret;
  }
  if (!secretInitPromise) {
    secretInitPromise = (async () => {
      try {
        const [existing] = await db
          .select()
          .from(adminCredentials)
          .where(eq(adminCredentials.id, 'partner_session_secret'))
          .limit(1);
        if (existing?.passwordHash && existing.passwordHash.length >= 32) {
          runtimeSessionSecret = existing.passwordHash;
          return runtimeSessionSecret;
        }
        const generated = crypto.randomBytes(32).toString('hex');
        await db
          .insert(adminCredentials)
          .values({
            id: 'partner_session_secret',
            passwordHash: generated,
            updatedBy: 'system',
          })
          .onConflictDoNothing({ target: adminCredentials.id });
        const [saved] = await db
          .select()
          .from(adminCredentials)
          .where(eq(adminCredentials.id, 'partner_session_secret'))
          .limit(1);
        if (saved?.passwordHash && saved.passwordHash.length >= 32) {
          runtimeSessionSecret = saved.passwordHash;
        }
      } catch {
        // Keep in-memory random fallback if DB is temporarily unavailable
      }
      return runtimeSessionSecret;
    })();
  }
  return secretInitPromise;
}

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader || typeof cookieHeader !== 'string') return out;
  for (const part of cookieHeader.split(';')) {
    const eqIdx = part.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    const val = part.slice(eqIdx + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

export function isTrustedCookieRequest(req: Request): boolean {
  const xrw = req.headers['x-requested-with'];
  if (typeof xrw === 'string' && xrw.toLowerCase() === 'xmlhttprequest') {
    return true;
  }
  const origin = req.headers.origin;
  const hostHeader = (req.headers['x-forwarded-host'] || req.headers.host || '').toString().split(',')[0].trim().toLowerCase();
  if (typeof origin === 'string' && origin && hostHeader) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      return originHost === hostHeader;
    } catch {
      return false;
    }
  }
  return false;
}

export interface AuthenticatedUserClaims {
  uid: string;
  email: string;
  emailVerified: boolean;
  name?: string;
  authProvider: 'firebase' | 'password';
}

export interface AuthRequest extends Request {
  user?: AuthenticatedUserClaims;
}

interface PartnerTokenPayload {
  uid: string;
  email: string;
  name?: string;
  exp: number;
}

export function issuePartnerSessionToken(payload: Omit<PartnerTokenPayload, 'exp'>): string {
  const full: PartnerTokenPayload = {
    ...payload,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(full), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(encoded).digest('hex');
  return `sh1.${encoded}.${sig}`;
}

export function verifyPartnerSessionToken(token: string): PartnerTokenPayload | null {
  if (!token.startsWith('sh1.')) return null;
  const rest = token.slice(4);
  const dotIdx = rest.indexOf('.');
  if (dotIdx <= 0) return null;
  const encoded = rest.slice(0, dotIdx);
  const sig = rest.slice(dotIdx + 1);
  if (!encoded || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', getSessionSecret()).update(encoded).digest('hex');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as PartnerTokenPayload;
    if (!parsed || typeof parsed.uid !== 'string' || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function resolveBearerUser(req: Request): Promise<AuthenticatedUserClaims | null> {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token && token.length <= 4096) {
      if (token.startsWith('sh1.')) {
        const partner = verifyPartnerSessionToken(token);
        if (!partner) return null;
        return {
          uid: partner.uid,
          email: (partner.email || '').toLowerCase(),
          emailVerified: true,
          name: partner.name,
          authProvider: 'password',
        };
      }

      try {
        const decoded = await adminAuth.verifyIdToken(token);
        return {
          uid: decoded.uid,
          email: (decoded.email || '').toLowerCase(),
          emailVerified: Boolean(decoded.email_verified),
          name: typeof decoded.name === 'string' ? decoded.name : undefined,
          authProvider: 'firebase',
        };
      } catch {
        return null;
      }
    }
  }

  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[PARTNER_SESSION_COOKIE];
  if (cookieToken && cookieToken.startsWith('sh1.')) {
    const isMutation = ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method.toUpperCase());
    if (isMutation && !isTrustedCookieRequest(req)) {
      return null;
    }
    const partner = verifyPartnerSessionToken(cookieToken);
    if (!partner) return null;
    return {
      uid: partner.uid,
      email: (partner.email || '').toLowerCase(),
      emailVerified: true,
      name: partner.name,
      authProvider: 'password',
    };
  }

  return null;
}

export const requireAuth = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const user = await resolveBearerUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Unauthorized: Valid sign-in session required.' });
  }
  req.user = user;
  next();
};
