import type { GenealogyNode, MlmLevelTier } from './types';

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
