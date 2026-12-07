import type { CommissionEntry, GenealogyNode, MlmLevelTier } from './types';

export function formatUnlockRequirementText(requiredDirects: number): {
  en: string;
  hi: string;
} {
  const clean = Math.max(0, Math.round(requiredDirects));
  if (clean === 0) {
    return {
      en: '0 Directs Required (Open)',
      hi: '0 डायरेक्ट जरूरी (तुरंत खुला)',
    };
  }
  return {
    en: `${clean} Direct Referral${clean === 1 ? '' : 's'}`,
    hi: `${clean} डायरेक्ट रेफरल`,
  };
}

export function applyDirectUnlockRule(
  levels: MlmLevelTier[],
  params: {
    freeBaseLevels: number;
    directsPerStep: number;
    levelsPerStep: number;
  },
): MlmLevelTier[] {
  const freeBase = Math.max(0, Math.min(20, Math.round(params.freeBaseLevels)));
  const directsStep = Math.max(1, Math.min(100, Math.round(params.directsPerStep)));
  const levelsStep = Math.max(1, Math.min(20, Math.round(params.levelsPerStep)));

  return levels.map((lvl) => {
    const requiredDirects =
      lvl.level <= freeBase
        ? 0
        : Math.ceil((lvl.level - freeBase) / levelsStep) * directsStep;
    const text = formatUnlockRequirementText(requiredDirects);
    return {
      ...lvl,
      requiredDirects,
      unlockRequirement: text.en,
      unlockRequirementHi: text.hi,
    };
  });
}

export function countMemberDirects(
  uid: string | undefined,
  genealogyNodes: GenealogyNode[],
): number {
  if (!uid) return 0;
  return genealogyNodes.filter((n) => n.sponsorUid === uid && n.uid !== uid).length;
}

export function isLevelUnlockedForDirects(
  level: MlmLevelTier,
  directCount: number,
): boolean {
  const req = Math.max(0, Number(level.requiredDirects ?? 0));
  return directCount >= req;
}

export function getOpenLevelsSummary(
  levels: MlmLevelTier[],
  directCount: number,
): { openCount: number; unlockedLevels: number[]; nextRequiredDirects: number | null } {
  const sorted = [...levels].sort((a, b) => a.level - b.level);
  const unlockedLevels: number[] = [];
  let nextRequiredDirects: number | null = null;

  for (const lvl of sorted) {
    const req = Math.max(0, Number(lvl.requiredDirects ?? 0));
    if (directCount >= req) {
      unlockedLevels.push(lvl.level);
    } else if (nextRequiredDirects === null || req < nextRequiredDirects) {
      nextRequiredDirects = req;
    }
  }

  return {
    openCount: unlockedLevels.length,
    unlockedLevels,
    nextRequiredDirects,
  };
}

export interface MlmLevelPayoutDetail {
  id: string;
  sourceMemberCode: string;
  sourceMemberName: string;
  amount: number;
  description: string;
  status: CommissionEntry['status'];
  createdAt: unknown;
}

export interface RealLevelStat extends MlmLevelTier {
  membersCount: number;
  activeMembersCount: number;
  nonActiveMembersCount: number;
  levelSales: number;
  earnedInr: number;
  members: GenealogyNode[];
  payouts: MlmLevelPayoutDetail[];
}

export function computeRealLevelStats(
  uid: string | undefined,
  levels: MlmLevelTier[],
  genealogyNodes: GenealogyNode[],
  commissions: CommissionEntry[],
): RealLevelStat[] {
  const sorted = [...levels].sort((a, b) => a.level - b.level);
  const maxLevel = sorted.reduce((m, l) => Math.max(m, l.level), 10);

  const nodesByLevel = new Map<number, GenealogyNode[]>();
  const levelByMemberCode = new Map<string, number>();
  const memberByCode = new Map<string, GenealogyNode>();

  for (const node of genealogyNodes) {
    if (node.memberCode) {
      memberByCode.set(node.memberCode.toUpperCase(), node);
    }
  }

  if (uid && genealogyNodes.length > 0) {
    const childrenMap = new Map<string, GenealogyNode[]>();
    for (const node of genealogyNodes) {
      const parentUid = node.sponsorUid || node.parentNodeId || '';
      if (!parentUid || parentUid === node.uid) continue;
      const arr = childrenMap.get(parentUid) || [];
      arr.push(node);
      childrenMap.set(parentUid, arr);
    }

    const visited = new Set<string>([uid]);
    let frontier: GenealogyNode[] = (childrenMap.get(uid) || []).filter((n) => !visited.has(n.uid));
    for (const n of frontier) visited.add(n.uid);

    for (let depth = 1; depth <= maxLevel && frontier.length > 0; depth += 1) {
      nodesByLevel.set(depth, frontier);
      const nextFrontier: GenealogyNode[] = [];
      for (const member of frontier) {
        if (member.memberCode) {
          levelByMemberCode.set(member.memberCode.toUpperCase(), depth);
        }
        const kids = childrenMap.get(member.uid) || [];
        for (const kid of kids) {
          if (!visited.has(kid.uid)) {
            visited.add(kid.uid);
            nextFrontier.push(kid);
          }
        }
      }
      frontier = nextFrontier;
    }
  }

  const earnedByLevel = new Map<number, number>();
  const payoutsByLevel = new Map<number, MlmLevelPayoutDetail[]>();

  if (uid && commissions.length > 0) {
    for (const entry of commissions) {
      if (entry.type !== 'direct' || entry.status === 'rejected') continue;
      if (
        (entry.id || '').startsWith('com-fr-') ||
        /^Franchise Level \d+/i.test(entry.description || '')
      ) {
        continue;
      }
      const amt = Number(entry.amount || 0);
      if (amt <= 0) continue;

      let lvlNum: number | null = null;
      const idMatch = /^com-(?:act-)?l(\d+)-/i.exec(entry.id || '');
      if (idMatch) {
        lvlNum = Number(idMatch[1]);
      } else {
        const descMatch = /\bLevel\s+(\d+)\b/i.exec(entry.description || '');
        if (descMatch) {
          lvlNum = Number(descMatch[1]);
        } else if (/^Direct\b/i.test(entry.description || '')) {
          lvlNum = 1;
        } else if (entry.sourceMemberCode) {
          lvlNum = levelByMemberCode.get(entry.sourceMemberCode.toUpperCase()) ?? 1;
        } else {
          lvlNum = 1;
        }
      }

      if (lvlNum >= 1 && lvlNum <= maxLevel) {
        earnedByLevel.set(lvlNum, (earnedByLevel.get(lvlNum) || 0) + amt);
        const fromMatch = /\bfrom\s+([A-Z0-9-]+)/i.exec(entry.description || '');
        const cleanCode = (entry.sourceMemberCode || fromMatch?.[1] || '').trim().toUpperCase();
        const linkedMember = cleanCode ? memberByCode.get(cleanCode) : undefined;
        const list = payoutsByLevel.get(lvlNum) || [];
        list.push({
          id: entry.id,
          sourceMemberCode: cleanCode || 'Direct Order',
          sourceMemberName: linkedMember?.displayName || 'Partner Order',
          amount: amt,
          description: entry.description || `Level ${lvlNum} Commission`,
          status: entry.status,
          createdAt: entry.createdAt,
        });
        payoutsByLevel.set(lvlNum, list);
      }
    }
  }

  return sorted.map((tier) => {
    const members = nodesByLevel.get(tier.level) || [];
    const activeMembersCount = members.filter((m) => m.status === 'active').length;
    const nonActiveMembersCount = members.length - activeMembersCount;
    const levelSales = members.reduce((sum, m) => sum + Number(m.personalSales || 0), 0);
    const earnedInr = earnedByLevel.get(tier.level) || 0;
    const payouts = payoutsByLevel.get(tier.level) || [];
    return {
      ...tier,
      membersCount: members.length,
      activeMembersCount,
      nonActiveMembersCount,
      levelSales,
      earnedInr,
      members,
      payouts,
    };
  });
}

