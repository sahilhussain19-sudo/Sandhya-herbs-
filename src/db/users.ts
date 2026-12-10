import crypto from 'node:crypto';
import { eq, ilike, or } from 'drizzle-orm';
import { db } from './index.ts';
import { genealogyNodes, notifications, users } from './schema.ts';
import { BOOTSTRAP_ADMIN_EMAIL } from '../middleware/auth.ts';

export function makeServerMemberCode(uid: string): string {
  const clean = uid.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  return `KC-${clean.slice(0, 6) || '1099'}`;
}

export function extractNameCodePrefix(displayName: string): string {
  const words = (displayName || '')
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .toUpperCase()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'SH';
  let prefix = words[0];
  if (prefix.length < 3 && words.length > 1) {
    prefix = `${prefix}${words[1]}`;
  }
  const clean = prefix.replace(/[^A-Z0-9]/g, '').slice(0, 7);
  return clean.length >= 2 ? clean : 'SH';
}

export async function generateUniqueMemberCode(displayName: string, fallbackSeed = ''): Promise<string> {
  const prefix = extractNameCodePrefix(displayName);
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const suffix =
      attempt < 6
        ? String(crypto.randomInt(100, 1000))
        : attempt < 10
          ? String(crypto.randomInt(1000, 10000))
          : crypto.randomBytes(2).toString('hex').toUpperCase();
    const candidate = `${prefix}-${suffix}`.slice(0, 20);
    const [existingUser] = await db
      .select({ uid: users.uid })
      .from(users)
      .where(ilike(users.memberCode, candidate))
      .limit(1);
    if (existingUser) continue;
    const [existingNode] = await db
      .select({ uid: genealogyNodes.uid })
      .from(genealogyNodes)
      .where(ilike(genealogyNodes.memberCode, candidate))
      .limit(1);
    if (!existingNode) {
      return candidate;
    }
  }
  const tail = (fallbackSeed || crypto.randomBytes(2).toString('hex'))
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 4);
  return `${prefix}-${tail || crypto.randomBytes(2).toString('hex').toUpperCase()}`.slice(0, 20);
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

export function extractSponsorInputToken(rawInput: string): string {
  const trimmed = (rawInput || '').trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed) || /[?&](?:ref|sponsor)=/i.test(trimmed)) {
    try {
      const normalizedUrl = /^https?:\/\//i.test(trimmed)
        ? trimmed
        : `https://sandhyaherbs.in/${trimmed.startsWith('?') ? trimmed : `?${trimmed}`}`;
      const parsed = new URL(normalizedUrl);
      const refVal = parsed.searchParams.get('ref') || parsed.searchParams.get('sponsor') || '';
      if (refVal.trim()) {
        return refVal.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24);
      }
    } catch {
      const match = trimmed.match(/(?:ref|sponsor)=([a-zA-Z0-9_-]+)/i);
      if (match?.[1]) {
        return match[1].trim().toUpperCase().slice(0, 24);
      }
    }
  }
  return trimmed.toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24);
}

export interface ResolvedSponsorInfo {
  uid: string;
  memberCode: string;
  displayName: string;
}

export async function resolveSponsorReference(
  rawInput: string,
  excludeUid?: string,
): Promise<ResolvedSponsorInfo | null> {
  const rawTrimmed = (rawInput || '').trim();
  if (!rawTrimmed) return null;

  const token = extractSponsorInputToken(rawTrimmed);
  const candidates = new Set<string>();
  if (token) {
    candidates.add(token);
    if (!token.startsWith('KC-') && /^[A-Z0-9]{4,12}$/.test(token)) {
      candidates.add(`KC-${token}`);
    }
    const nameDigitsMatch = /^([A-Z]{2,10})(\d{3,5})$/.exec(token);
    if (nameDigitsMatch) {
      candidates.add(`${nameDigitsMatch[1]}-${nameDigitsMatch[2]}`);
    }
  }

  for (const code of candidates) {
    const [matchedUser] = await db
      .select({
        uid: users.uid,
        memberCode: users.memberCode,
        displayName: users.displayName,
      })
      .from(users)
      .where(ilike(users.memberCode, code))
      .limit(1);
    if (matchedUser && matchedUser.uid !== excludeUid) {
      return {
        uid: matchedUser.uid,
        memberCode: matchedUser.memberCode,
        displayName: matchedUser.displayName,
      };
    }

    const [matchedNode] = await db
      .select({
        uid: genealogyNodes.uid,
        memberCode: genealogyNodes.memberCode,
        displayName: genealogyNodes.displayName,
      })
      .from(genealogyNodes)
      .where(ilike(genealogyNodes.memberCode, code))
      .limit(1);
    if (matchedNode && matchedNode.uid !== excludeUid) {
      return {
        uid: matchedNode.uid,
        memberCode: matchedNode.memberCode,
        displayName: matchedNode.displayName,
      };
    }
  }

  // Fallback: match 10-digit mobile number if entered instead of Partner ID
  if (!/[a-zA-Z]/.test(rawTrimmed)) {
    const digits = rawTrimmed.replace(/\D/g, '');
    if (digits.length >= 10) {
      const phone10 = digits.slice(-10);
      const [phoneUser] = await db
        .select({
          uid: users.uid,
          memberCode: users.memberCode,
          displayName: users.displayName,
        })
        .from(users)
        .where(eq(users.phone, phone10))
        .limit(1);
      if (phoneUser && phoneUser.uid !== excludeUid) {
        return {
          uid: phoneUser.uid,
          memberCode: phoneUser.memberCode,
          displayName: phoneUser.displayName,
        };
      }
    }
  }

  return null;
}

export async function ensureUserAndDirectsSyncedInGenealogy(
  uplineUser: {
    uid: string;
    memberCode: string;
    displayName: string;
    rank: string;
    sponsorUid: string | null;
    sponsorCode: string | null;
    leftSales: number;
    rightSales: number;
    personalSales: number;
    status: string;
    createdAt?: Date;
  },
): Promise<void> {
  const syncSingleUser = async (u: typeof uplineUser, resolvedSponsorUidOverride?: string) => {
    const effectiveSponsorUid =
      resolvedSponsorUidOverride !== undefined
        ? resolvedSponsorUidOverride
        : u.sponsorUid || '';
    const slot = attachUnilevelDirectSlot(effectiveSponsorUid);
    const joinedMonth = u.createdAt
      ? `${u.createdAt.getFullYear()}-${String(u.createdAt.getMonth() + 1).padStart(2, '0')}`
      : makeServerMonthKey();

    const [existingNode] = await db
      .select()
      .from(genealogyNodes)
      .where(eq(genealogyNodes.uid, u.uid))
      .limit(1);

    if (!existingNode) {
      await db
        .insert(genealogyNodes)
        .values({
          uid: u.uid,
          memberCode: u.memberCode,
          displayName: u.displayName,
          rank: u.rank || 'Associate',
          sponsorUid: effectiveSponsorUid,
          parentNodeId: slot.parentNodeId,
          leg: slot.leg,
          leftSales: u.leftSales || 0,
          rightSales: u.rightSales || 0,
          personalSales: u.personalSales || 0,
          status: u.status || 'pending',
          joinedMonth,
        })
        .onConflictDoNothing({ target: genealogyNodes.uid });
      return;
    }

    const patch: Partial<typeof genealogyNodes.$inferInsert> = {};
    if (effectiveSponsorUid && !existingNode.sponsorUid) {
      patch.sponsorUid = effectiveSponsorUid;
      patch.parentNodeId = effectiveSponsorUid;
      patch.leg = 'direct';
    }
    if (existingNode.status !== u.status) patch.status = u.status;
    if (existingNode.rank !== u.rank) patch.rank = u.rank;
    if (existingNode.displayName !== u.displayName) patch.displayName = u.displayName;
    if (Object.keys(patch).length > 0) {
      patch.updatedAt = new Date();
      await db.update(genealogyNodes).set(patch).where(eq(genealogyNodes.uid, u.uid));
    }
  };

  await syncSingleUser(uplineUser);

  const directUserRows = await db
    .select()
    .from(users)
    .where(
      or(
        eq(users.sponsorUid, uplineUser.uid),
        ilike(users.sponsorCode, uplineUser.memberCode),
      ),
    )
    .limit(1000);

  for (const child of directUserRows) {
    if (child.uid === uplineUser.uid) continue;
    if (!child.sponsorUid) {
      await db
        .update(users)
        .set({
          sponsorUid: uplineUser.uid,
          sponsorCode: uplineUser.memberCode,
          updatedAt: new Date(),
        })
        .where(eq(users.uid, child.uid));
    }
    await syncSingleUser(child, uplineUser.uid);
  }

  // Ensure deeper levels (Level 2–10) registered via referral links are also synced into genealogy_nodes
  await syncUsersToGenealogyNodes();
}

export async function syncUsersToGenealogyNodes(): Promise<void> {
  try {
    const [allUsers, allNodes] = await Promise.all([
      db.select().from(users),
      db.select().from(genealogyNodes),
    ]);

    const userByUid = new Map(allUsers.map((u) => [u.uid, u]));
    const userByCode = new Map(
      allUsers
        .filter((u) => Boolean(u.memberCode))
        .map((u) => [u.memberCode.trim().toUpperCase(), u]),
    );
    const nodeByUid = new Map(allNodes.map((n) => [n.uid, n]));
    const nodeByCode = new Map(
      allNodes
        .filter((n) => Boolean(n.memberCode))
        .map((n) => [n.memberCode.trim().toUpperCase(), n]),
    );

    for (const u of allUsers) {
      let resolvedSponsorUid = u.sponsorUid || '';
      let resolvedSponsorCode = (u.sponsorCode || '').trim().toUpperCase();

      if (!resolvedSponsorUid && resolvedSponsorCode) {
        const spUser = userByCode.get(resolvedSponsorCode);
        const spNode = nodeByCode.get(resolvedSponsorCode);
        if (spUser && spUser.uid !== u.uid) {
          resolvedSponsorUid = spUser.uid;
          resolvedSponsorCode = spUser.memberCode;
        } else if (spNode && spNode.uid !== u.uid) {
          resolvedSponsorUid = spNode.uid;
          resolvedSponsorCode = spNode.memberCode;
        }
      }

      if (resolvedSponsorUid === u.uid) {
        resolvedSponsorUid = '';
        resolvedSponsorCode = '';
      }

      if (resolvedSponsorUid && (!u.sponsorUid || u.sponsorCode !== resolvedSponsorCode)) {
        const spUser = userByUid.get(resolvedSponsorUid);
        const finalCode = resolvedSponsorCode || spUser?.memberCode || '';
        await db
          .update(users)
          .set({
            sponsorUid: resolvedSponsorUid,
            sponsorCode: finalCode,
            updatedAt: new Date(),
          })
          .where(eq(users.uid, u.uid));
      }

      const existingNode = nodeByUid.get(u.uid);
      const slot = attachUnilevelDirectSlot(resolvedSponsorUid);
      const joinedMonth = u.createdAt
        ? `${u.createdAt.getFullYear()}-${String(u.createdAt.getMonth() + 1).padStart(2, '0')}`
        : makeServerMonthKey();

      if (!existingNode) {
        await db
          .insert(genealogyNodes)
          .values({
            uid: u.uid,
            memberCode: u.memberCode,
            displayName: u.displayName,
            rank: u.rank || 'Associate',
            sponsorUid: resolvedSponsorUid,
            parentNodeId: slot.parentNodeId,
            leg: slot.leg,
            leftSales: u.leftSales || 0,
            rightSales: u.rightSales || 0,
            personalSales: u.personalSales || 0,
            status: u.status || 'pending',
            joinedMonth,
          })
          .onConflictDoNothing({ target: genealogyNodes.uid });
      } else {
        const effectiveSponsorUid =
          resolvedSponsorUid || existingNode.sponsorUid || existingNode.parentNodeId || '';
        const patch: Partial<typeof genealogyNodes.$inferInsert> = {};
        if (effectiveSponsorUid && existingNode.sponsorUid !== effectiveSponsorUid) {
          patch.sponsorUid = effectiveSponsorUid;
        }
        if (effectiveSponsorUid && !existingNode.parentNodeId) {
          patch.parentNodeId = effectiveSponsorUid;
          patch.leg = 'direct';
        }
        if (existingNode.status !== u.status) patch.status = u.status;
        if (existingNode.rank !== u.rank) patch.rank = u.rank;
        if (existingNode.displayName !== u.displayName) patch.displayName = u.displayName;
        if (Object.keys(patch).length > 0) {
          patch.updatedAt = new Date();
          await db.update(genealogyNodes).set(patch).where(eq(genealogyNodes.uid, u.uid));
        }
      }
    }

    // Repair any standalone genealogy nodes where parentNodeId is populated without sponsorUid
    for (const node of allNodes) {
      if (!node.sponsorUid && node.parentNodeId && node.parentNodeId !== node.uid) {
        await db
          .update(genealogyNodes)
          .set({ sponsorUid: node.parentNodeId, leg: 'direct', updatedAt: new Date() })
          .where(eq(genealogyNodes.uid, node.uid));
      }
    }
  } catch (err) {
    console.warn('Skipping users->genealogy sync warning:', err);
  }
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
  emailVerified?: boolean;
  displayName?: string;
  phone?: string;
  sponsorCode?: string;
  preferredLeg?: 'auto' | 'left' | 'right';
  language?: string;
}) {
  const cleanEmail = (params.email || 'member@sandhyaherbs.in').trim().toLowerCase();
  const isBootstrapAdmin =
    params.emailVerified !== false && cleanEmail === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();
  const existing = await getUserByUid(params.uid);
  if (existing) {
    let activeRow = existing;
    if (isBootstrapAdmin && existing.role !== 'admin') {
      const updated = await db
        .update(users)
        .set({ role: 'admin', rank: 'Diamond', updatedAt: new Date() })
        .where(eq(users.uid, params.uid))
        .returning();
      activeRow = updated[0] || existing;
    }

    if (!isBootstrapAdmin && !activeRow.sponsorUid && params.sponsorCode?.trim()) {
      const resolved = await resolveSponsorReference(params.sponsorCode, activeRow.uid);
      if (resolved) {
        const updated = await db
          .update(users)
          .set({
            sponsorUid: resolved.uid,
            sponsorCode: resolved.memberCode,
            updatedAt: new Date(),
          })
          .where(eq(users.uid, activeRow.uid))
          .returning();
        activeRow = updated[0] || activeRow;
      }
    }

    await ensureUserAndDirectsSyncedInGenealogy(activeRow);
    return activeRow;
  }

  const cleanName = (params.displayName || (isBootstrapAdmin ? 'Main Admin' : 'Wellness Partner'))
    .trim()
    .slice(0, 120);
  const memberCode = await generateUniqueMemberCode(cleanName, params.uid);

  let sponsorUid = '';
  let sponsorCode = '';
  let sponsorDisplayName = '';

  if (!isBootstrapAdmin && params.sponsorCode?.trim()) {
    const resolved = await resolveSponsorReference(params.sponsorCode, params.uid);
    if (resolved) {
      sponsorUid = resolved.uid;
      sponsorCode = resolved.memberCode;
      sponsorDisplayName = resolved.displayName;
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

