import type { CatalogItem } from './types';

export interface JointCareBenefit {
  id: string;
  title: string;
  description: string;
  accent: 'green' | 'terracotta';
}

export interface JointCarePlanPackage {
  id: string;
  order?: number;
  name: string;
  includes: string;
  shortIncludes: string;
  kitsCount: number;
  sessionsCount: number;
  kitLasts: string;
  priceInr: number;
  active: boolean;
  highlight?: 'recommended' | 'complete' | null;
  calloutTitle?: string | null;
  calloutNote?: string | null;
}

export const JOINT_CARE_BENEFITS: JointCareBenefit[] = [
  {
    id: 'joint-comfort',
    title: 'Joint comfort',
    description: 'Gentle support for everyday stiffness and movement',
    accent: 'green',
  },
  {
    id: 'strong-bones-muscles',
    title: 'Strong bones and muscles',
    description: 'Traditional support for bone and muscle strength',
    accent: 'terracotta',
  },
  {
    id: 'feeling-of-relief',
    title: 'A feeling of relief',
    description: 'Massage brings a soothing, comforting feeling',
    accent: 'green',
  },
  {
    id: 'strength-stamina',
    title: 'Strength and stamina',
    description: 'Traditionally used to keep up strength and stamina',
    accent: 'terracotta',
  },
  {
    id: 'flexibility',
    title: 'Flexibility',
    description: 'An easy, flexible feeling in daily movement',
    accent: 'green',
  },
  {
    id: 'simple-routine',
    title: 'A simple routine',
    description: 'Easy steps to follow every morning or evening',
    accent: 'terracotta',
  },
];

export const JOINT_CARE_PACKAGES: JointCarePlanPackage[] = [
  {
    id: 'pkg-joint-1',
    order: 1,
    name: 'Package 1',
    includes: '1 kit only',
    shortIncludes: '1 kit only',
    kitsCount: 1,
    sessionsCount: 0,
    kitLasts: '1 month',
    priceInr: 1499,
    active: true,
  },
  {
    id: 'pkg-joint-2',
    order: 2,
    name: 'Package 2',
    includes: '1 kit + 2 therapy sessions',
    shortIncludes: '1 kit + 2 sessions',
    kitsCount: 1,
    sessionsCount: 2,
    kitLasts: '1 month',
    priceInr: 2999,
    active: false,
  },
  {
    id: 'pkg-joint-3',
    order: 3,
    name: 'Package 3',
    includes: '1 kit + 4 therapy sessions',
    shortIncludes: '1 kit + 4 sessions',
    kitsCount: 1,
    sessionsCount: 4,
    kitLasts: '1 month',
    priceInr: 4599,
    active: false,
    highlight: 'recommended',
    calloutTitle: 'Recommended: Package 3',
    calloutNote: 'A low-risk first step, under ₹5,000, with a full month of kit.',
  },
  {
    id: 'pkg-joint-4',
    order: 4,
    name: 'Package 4',
    includes: '2 kits + 4 therapy sessions',
    shortIncludes: '2 kits + 4 sessions',
    kitsCount: 2,
    sessionsCount: 4,
    kitLasts: '2 months',
    priceInr: 6099,
    active: false,
  },
  {
    id: 'pkg-joint-5',
    order: 5,
    name: 'Package 5',
    includes: '2 kits + 8 therapy sessions',
    shortIncludes: '2 kits + 8 sessions',
    kitsCount: 2,
    sessionsCount: 8,
    kitLasts: '2 months',
    priceInr: 8999,
    active: false,
  },
  {
    id: 'pkg-joint-6',
    order: 6,
    name: 'Package 6',
    includes: '3 kits + 6 therapy sessions',
    shortIncludes: '3 kits + 6 sessions',
    kitsCount: 3,
    sessionsCount: 6,
    kitLasts: '3 months',
    priceInr: 9199,
    active: false,
  },
  {
    id: 'pkg-joint-7',
    order: 7,
    name: 'Package 7',
    includes: '3 kits + 12 therapy sessions',
    shortIncludes: '3 kits + 12 sessions',
    kitsCount: 3,
    sessionsCount: 12,
    kitLasts: '3 months',
    priceInr: 13999,
    active: false,
    highlight: 'complete',
    calloutTitle: 'Most complete: Package 7',
    calloutNote: 'Weekly sessions through the 3 months the kit lasts.',
  },
];

export const JOINT_CARE_PACKAGE_IDS = new Set(JOINT_CARE_PACKAGES.map((p) => p.id));

export function toJointCareCatalogItem(
  pkg: JointCarePlanPackage,
  directRatePct = 12,
): CatalogItem {
  const safeRate = Math.max(0, Math.min(40, Number(directRatePct) || 12));
  const directCommission = Math.round((pkg.priceInr * safeRate) / 100);
  return {
    id: pkg.id,
    type: pkg.sessionsCount > 0 ? 'service' : 'product',
    title: `${pkg.name} — ${pkg.includes}`,
    subtitle: `Joint Care Plan · Kit lasts ${pkg.kitLasts}`,
    category: 'Joint Care Package',
    price: pkg.priceInr,
    directCommission,
    commissionPct: safeRate,
    durationMin: pkg.sessionsCount > 0 ? pkg.sessionsCount * 45 : undefined,
    stock: pkg.active ? 999 : 0,
    imageUrl: '/assets/products/complete_joint_care_kit.png',
    inStock: pkg.active,
  };
}
