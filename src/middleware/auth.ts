import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { adminAuth } from '../lib/firebase-admin.ts';

export const BOOTSTRAP_ADMIN_EMAIL = 'sahilhussain19@gmail.com';

const SESSION_SECRET =
  process.env.USER_SESSION_SECRET ||
  process.env.ADMIN_SESSION_SECRET ||
  process.env.PAYMENT_HMAC_SECRET ||
  crypto.randomBytes(32).toString('hex');

export interface AuthenticatedUserClaims {
  uid: string;
  email: string;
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
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('hex');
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
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('hex');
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
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }

  const token = authHeader.slice(7).trim();
  if (!token || token.length > 4096) {
    return null;
  }

  if (token.startsWith('sh1.')) {
    const partner = verifyPartnerSessionToken(token);
    if (!partner) return null;
    return {
      uid: partner.uid,
      email: (partner.email || '').toLowerCase(),
      name: partner.name,
      authProvider: 'password',
    };
  }

  try {
    const decoded = await adminAuth.verifyIdToken(token);
    return {
      uid: decoded.uid,
      email: (decoded.email || '').toLowerCase(),
      name: typeof decoded.name === 'string' ? decoded.name : undefined,
      authProvider: 'firebase',
    };
  } catch {
    return null;
  }
}

export const requireAuth = async (req: AuthRequest, res: Response, next: NextFunction) => {
  const user = await resolveBearerUser(req);
  if (!user) {
    return res.status(401).json({ error: 'Unauthorized: Valid sign-in session required.' });
  }
  req.user = user;
  next();
};
