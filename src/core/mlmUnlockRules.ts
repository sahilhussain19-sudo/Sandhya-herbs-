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

export interface RealLevelStat extends MlmLevelTier {
  membersCount: number;
  activeMembersCount: number;
  levelSales: number;
  earnedInr: number;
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
  if (uid && commissions.length > 0) {
    for (const entry of commissions) {
      if (entry.type !== 'direct' || entry.status === 'rejected') continue;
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
      }
    }
  }

  return sorted.map((tier) => {
    const members = nodesByLevel.get(tier.level) || [];
    const activeMembersCount = members.filter((m) => m.status === 'active').length;
    const levelSales = members.reduce((sum, m) => sum + Number(m.personalSales || 0), 0);
    const earnedInr = earnedByLevel.get(tier.level) || 0;
    return {
      ...tier,
      membersCount: members.length,
      activeMembersCount,
      levelSales,
      earnedInr,
    };
  });
}

