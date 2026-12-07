import { eq } from 'drizzle-orm';
import { db } from './index.ts';
import { genealogyNodes, notifications, users } from './schema.ts';
import { BOOTSTRAP_ADMIN_EMAIL } from '../middleware/auth.ts';

export function makeServerMemberCode(uid: string): string {
  const clean = uid.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  return `KC-${clean.slice(0, 6) || '1099'}`;
}

export function makeServerMonthKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function makeServerMonthLabel(): string {
  return new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

export function sanitizePublicUser<T extends { passwordHash?: string | null }>(
  row: T,
): Omit<T, 'passwordHash'> {
  const { passwordHash: _ignored, ...safe } = row;
  return safe;
}

export async function getUserByUid(uid: string) {
  try {
    const rows = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
    return rows[0] || null;
  } catch (error) {
    console.error('Database query failed (getUserByUid):', error);
    throw new Error('Database query failed. Please try again later.', { cause: error });
  }
}

export async function getOrCreateGoogleUser(params: {
  uid: string;
  email: string;
  displayName?: string;
  phone?: string;
  sponsorCode?: string;
  preferredLeg?: 'auto' | 'left' | 'right';
  language?: string;
}) {
  const cleanEmail = (params.email || 'member@sandhyaherbs.in').trim().toLowerCase();
  const isBootstrapAdmin = cleanEmail === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();
  const existing = await getUserByUid(params.uid);
  if (existing) {
    if (isBootstrapAdmin && existing.role !== 'admin') {
      const updated = await db
        .update(users)
        .set({ role: 'admin', rank: 'Diamond', updatedAt: new Date() })
        .where(eq(users.uid, params.uid))
        .returning();
      return updated[0] || existing;
    }
    return existing;
  }

  const memberCode = makeServerMemberCode(params.uid);
  const cleanName = (params.displayName || (isBootstrapAdmin ? 'Main Admin' : 'Wellness Partner'))
    .trim()
    .slice(0, 120);
  const sponsorInput = (params.sponsorCode || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 24);

  let sponsorUid = '';
  let sponsorCode = '';
  let sponsorDisplayName = '';

  const activeNodes = await db.select().from(genealogyNodes);
  if (!isBootstrapAdmin && sponsorInput) {
    const matched = activeNodes.find((n) => n.memberCode.toUpperCase() === sponsorInput);
    if (matched && matched.uid !== params.uid) {
      sponsorUid = matched.uid;
      sponsorCode = matched.memberCode;
      sponsorDisplayName = matched.displayName;
    } else {
      const [userSponsor] = await db
        .select()
        .from(users)
        .where(eq(users.memberCode, sponsorInput))
        .limit(1);
      if (userSponsor && userSponsor.uid !== params.uid) {
        sponsorUid = userSponsor.uid;
        sponsorCode = userSponsor.memberCode;
        sponsorDisplayName = userSponsor.displayName;
      }
    }
  }

  const slot = isBootstrapAdmin
    ? { parentNodeId: '', leg: 'root' as const }
    : attachUnilevelDirectSlot(sponsorUid);

  try {
    const inserted = await db
      .insert(users)
      .values({
        uid: params.uid,
        email: cleanEmail,
        phone: params.phone || null,
        displayName: cleanName,
        role: isBootstrapAdmin ? 'admin' : 'member',
        memberCode,
        sponsorUid: sponsorUid || null,
        sponsorCode,
        rank: isBootstrapAdmin ? 'Diamond' : 'Associate',
        language: params.language === 'hi' ? 'hi' : 'en',
        status: isBootstrapAdmin ? 'active' : 'pending',
        pushEnabled: false,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: cleanEmail,
          updatedAt: new Date(),
        },
      })
      .returning();

    await db
      .insert(genealogyNodes)
      .values({
        uid: params.uid,
        memberCode,
        displayName: cleanName,
        rank: isBootstrapAdmin ? 'Diamond' : 'Associate',
        sponsorUid,
        parentNodeId: slot.parentNodeId,
        leg: slot.leg,
        leftSales: 0,
        rightSales: 0,
        personalSales: 0,
        status: isBootstrapAdmin ? 'active' : 'pending',
        joinedMonth: makeServerMonthKey(),
      })
      .onConflictDoNothing({ target: genealogyNodes.uid });

    await db
      .insert(notifications)
      .values({
        id: `notif-${params.uid}-welcome`,
        userId: params.uid,
        title: 'Welcome to Sandhya Herbs',
        body: isBootstrapAdmin
          ? `Your Admin partner ID ${memberCode} is active.`
          : sponsorCode
            ? `Your partner ID ${memberCode} is registered (Pending Activation) under ${sponsorDisplayName} (${sponsorCode}). Activate via Wallet or Deposit.`
            : `Your partner ID ${memberCode} is registered (Pending Activation). Activate via Wallet or Deposit.`,
        category: 'system',
        read: false,
      })
      .onConflictDoNothing({ target: notifications.id });

    return inserted[0];
  } catch (error) {
    console.error('Database query failed (getOrCreateGoogleUser):', error);
    throw new Error('Failed to provision user profile.', { cause: error });
  }
}

export function attachUnilevelDirectSlot(sponsorUid: string): {
  parentNodeId: string;
  leg: 'direct' | 'root';
} {
  return {
    parentNodeId: sponsorUid || '',
    leg: sponsorUid ? 'direct' : 'root',
  };
}
