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

  let sponsorUid = 'kc-root-director';
  let sponsorCode = sponsorInput || 'KC-1001';
  let sponsorDisplayName = 'Root Director';

  const activeNodes = await db.select().from(genealogyNodes);
  if (!isBootstrapAdmin && sponsorInput) {
    const matched = activeNodes.find((n) => n.memberCode.toUpperCase() === sponsorInput);
    if (matched && matched.uid !== params.uid) {
      sponsorUid = matched.uid;
      sponsorCode = matched.memberCode;
      sponsorDisplayName = matched.displayName;
    }
  }

  const preferredLeg = params.preferredLeg === 'right' ? 'right' : params.preferredLeg === 'left' ? 'left' : 'auto';
  const slot = isBootstrapAdmin
    ? { parentNodeId: '', leg: 'root' as const }
    : findBinarySlot(activeNodes, sponsorUid, preferredLeg);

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
        sponsorUid,
        sponsorCode,
        rank: isBootstrapAdmin ? 'Diamond' : 'Associate',
        language: params.language === 'hi' ? 'hi' : 'en',
        status: 'active',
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
        status: 'active',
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
          : `Your partner ID ${memberCode} is active under sponsor ${sponsorDisplayName} (${sponsorCode}).`,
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

export function findBinarySlot(
  nodes: Array<{ uid: string; parentNodeId: string | null; leg: string }>,
  sponsorUid: string,
  preferredLeg: 'auto' | 'left' | 'right' = 'auto',
): { parentNodeId: string; leg: 'left' | 'right' } {
  const fallbackLeg: 'left' | 'right' = preferredLeg === 'right' ? 'right' : 'left';
  if (!sponsorUid) {
    return { parentNodeId: 'kc-root-director', leg: fallbackLeg };
  }

  const childrenMap = new Map<string, { left?: string; right?: string }>();
  const knownUids = new Set<string>();
  for (const n of nodes) {
    knownUids.add(n.uid);
    if (!n.parentNodeId) continue;
    const entry = childrenMap.get(n.parentNodeId) || {};
    if (n.leg === 'left' && !entry.left) entry.left = n.uid;
    if (n.leg === 'right' && !entry.right) entry.right = n.uid;
    childrenMap.set(n.parentNodeId, entry);
  }

  if (!knownUids.has(sponsorUid)) {
    return { parentNodeId: sponsorUid, leg: fallbackLeg };
  }

  const legOrder: ('left' | 'right')[] = preferredLeg === 'right' ? ['right', 'left'] : ['left', 'right'];
  const queue: string[] = [sponsorUid];
  const visited = new Set<string>();

  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (visited.has(curr)) continue;
    visited.add(curr);

    const slots = childrenMap.get(curr) || {};
    for (const candidateLeg of legOrder) {
      if (!slots[candidateLeg]) {
        return { parentNodeId: curr, leg: candidateLeg };
      }
    }
    for (const candidateLeg of legOrder) {
      const childUid = slots[candidateLeg];
      if (childUid && !visited.has(childUid)) {
        queue.push(childUid);
      }
    }
  }

  return { parentNodeId: sponsorUid, leg: fallbackLeg };
}
