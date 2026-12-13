import type {
  CommissionEntry,
  FranchiseLevelTier,
  FranchisePayoutDetail,
} from './types';

export const OUTLET_REFERENCE_PATH =
  '/assets/aistudio/c26a3905-7de7-4bab-a44b-5a7cad44220e_5028bbd2.png';

export interface FranchisePackageTier {
  id: 'fr-150k' | 'fr-350k' | 'fr-500k';
  amountInr: 150000 | 350000 | 500000;
  label: string;
  shortLabel: string;
  tagline: string;
}

export const FRANCHISE_PACKAGE_TIERS: readonly FranchisePackageTier[] = [
  {
    id: 'fr-150k',
    amountInr: 150000,
    label: 'Silver Franchise',
    shortLabel: '₹1,50,000',
    tagline: 'Compact Physiotherapy & Ayurveda Clinic Setup',
  },
  {
    id: 'fr-350k',
    amountInr: 350000,
    label: 'Gold Franchise',
    shortLabel: '₹3,50,000',
    tagline: 'Multi-Bed Physiotherapy Clinic & Stock Setup',
  },
  {
    id: 'fr-500k',
    amountInr: 500000,
    label: 'Diamond Franchise',
    shortLabel: '₹5,00,000',
    tagline: 'Full-Scale Physiotherapy & Wellness Centre',
  },
] as const;

export function resolveFranchisePackageTier(amountInput: unknown): FranchisePackageTier | null {
  const num = Number(amountInput);
  if (!Number.isFinite(num)) return null;
  return FRANCHISE_PACKAGE_TIERS.find((t) => t.amountInr === num) || null;
}

export interface FranchiseCarouselSlide {
  id: string;
  imageUrl: string;
  title: string;
  subtitle: string;
}

export function getFranchiseCarouselSlides(primaryOutletUrl?: string | null): FranchiseCarouselSlide[] {
  const isLegacyOutlet =
    !primaryOutletUrl ||
    primaryOutletUrl.includes('WhatsApp_Image_2026-12-02_at_7.50.42_AM') ||
    primaryOutletUrl.includes('sandhya_clinic_outlet_clean.jpg');
  const cleanOutlet = isLegacyOutlet ? OUTLET_REFERENCE_PATH : primaryOutletUrl;

  return [
    {
      id: 'outlet-facade',
      imageUrl: cleanOutlet,
      title: 'Official SandhyaHerbs Clinic Outlet',
      subtitle: 'Standardized storefront signage, reception desk & patient welcome zone',
    },
    {
      id: 'physio-knee',
      imageUrl: '/src/assets/images/physio_knee_session_1796640600688.jpg',
      title: 'Knee Pain & Joint Mobilization Therapy',
      subtitle: 'Certified physiotherapist-led mobility and arthritis rehabilitation care',
    },
    {
      id: 'physio-back',
      imageUrl: '/assets/physio_back_therapy_clean.jpg',
      title: 'Spine Alignment & Lower Back Physiotherapy',
      subtitle: 'Targeted lumbar therapy paired with authentic Ayurvedic recovery support',
    },
    {
      id: 'physio-shoulder',
      imageUrl: '/src/assets/images/physio_shoulder_cervical_1796640601414.jpg',
      title: 'Cervical Neck & Frozen Shoulder Rehabilitation',
      subtitle: 'Manual physiotherapy sessions inside a calm botanical wellness suite',
    },
  ];
}

export function isReferenceOutletImage(_url?: string | null): boolean {
  return false;
}

export function resolveFranchisePayouts(
  serverDetails: FranchisePayoutDetail[],
  commissions: CommissionEntry[],
  defaultPackageFee: number,
): FranchisePayoutDetail[] {
  if (serverDetails.length > 0) {
    return serverDetails;
  }

  return commissions
    .filter((c) => c.id.startsWith('com-fr-') || /^Franchise Level \d+/i.test(c.description))
    .map((c) => {
      const lvlMatch = c.description.match(/Franchise Level (\d+)/i) || c.id.match(/-l(\d+)-/i);
      const rateMatch = c.description.match(/\((\d+(?:\.\d+)?)%\)/);
      const pkgMatch = c.description.match(/Pkg\s*₹?([\d,]+)/i);
      const idMatch = c.description.match(/ID\s+([A-Z0-9-]+)/i);
      const locMatch = c.description.match(/(?:—|·)\s*([^,—·]+),\s*([A-Za-z\s]+)$/);

      const level = Math.max(1, Math.min(5, Number(lvlMatch?.[1]) || 1));
      const ratePct = Number(rateMatch?.[1]) || 0;
      const earnedAmount = Number(c.amount) || 0;
      const parsedPkg = pkgMatch ? Number(pkgMatch[1].replace(/,/g, '')) : 0;
      const franchiseAmount =
        parsedPkg > 0
          ? parsedPkg
          : ratePct > 0 && earnedAmount > 0
            ? Math.round((earnedAmount * 100) / ratePct)
            : defaultPackageFee;

      return {
        id: c.id,
        level,
        ratePct,
        earnedAmount,
        franchiseAmount,
        buyerMemberCode: idMatch?.[1] || c.sourceMemberCode || 'Franchise Partner',
        buyerName: 'Franchise Owner',
        districtName: locMatch?.[1]?.trim() || c.sourceMemberCode || 'District Centre',
        stateName: locMatch?.[2]?.trim() || 'India',
        status: c.status,
        createdAt: c.createdAt,
      };
    });
}

export interface FranchiseLevelBreakdown {
  levelTier: FranchiseLevelTier;
  totalEarned: number;
  entries: FranchisePayoutDetail[];
  partnerIds: string[];
}

export function groupFranchisePayoutsByLevel(
  activeLevels: FranchiseLevelTier[],
  payouts: FranchisePayoutDetail[],
): FranchiseLevelBreakdown[] {
  return activeLevels.map((lvl) => {
    const entries = payouts.filter((p) => p.level === lvl.level);
    const totalEarned = entries.reduce((sum, p) => sum + (Number(p.earnedAmount) || 0), 0);
    const partnerIds = Array.from(
      new Set(entries.map((p) => p.buyerMemberCode).filter(Boolean)),
    );
    return {
      levelTier: lvl,
      totalEarned,
      entries,
      partnerIds,
    };
  });
}

export function formatFranchisePayoutDate(val: unknown): string {
  if (!val) return '—';
  const d = val instanceof Date ? val : new Date(String(val));
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}
