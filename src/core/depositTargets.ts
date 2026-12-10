import type { JointCarePlanPackage } from './jointCarePackages';
import { LOCKED_PACKAGE_IDS } from './seedData';
import type { CatalogItem, DepositPurchaseLock, SystemConfig, UserProfile } from './types';

export interface DepositTargetOption {
  value: string;
  label: string;
  exactUnitPrice: number | null;
  supportsQty: boolean;
  purchaseLock: DepositPurchaseLock;
}

export function buildDepositTargetOptions(params: {
  profile: UserProfile | null;
  catalog: CatalogItem[];
  jointCarePackages: JointCarePlanPackage[];
  systemConfig: SystemConfig;
}): DepositTargetOption[] {
  const { profile, catalog, jointCarePackages, systemConfig } = params;
  const activationFee = Math.max(100, Math.round(systemConfig.idActivationFeeInr ?? 1500));
  const minDeposit = systemConfig.minDepositAmount ?? 100;
  const options: DepositTargetOption[] = [];

  if (profile && profile.status === 'pending' && profile.walletBalance < activationFee) {
    const shortfall = Math.max(1, Math.round(activationFee - profile.walletBalance));
    options.push({
      value: 'id_activation',
      label: `ID Activation Shortfall (₹${shortfall.toLocaleString('en-IN')}) — Exact Locked`,
      exactUnitPrice: shortfall,
      supportsQty: false,
      purchaseLock: { type: 'id_activation' },
    });
  }

  const seenIds = new Set<string>(['pkg-1500-starter']);

  for (const pkg of jointCarePackages) {
    if (!pkg.active || seenIds.has(pkg.id)) continue;
    seenIds.add(pkg.id);
    const price = Math.round(pkg.priceInr);
    options.push({
      value: `item:${pkg.id}`,
      label: `${pkg.name} — ${pkg.includes} (₹${price.toLocaleString('en-IN')}) — Exact Locked`,
      exactUnitPrice: price,
      supportsQty: true,
      purchaseLock: { type: 'catalog_item', itemId: pkg.id, quantity: 1 },
    });
  }

  for (const item of catalog) {
    if (!item.inStock || item.stock <= 0 || LOCKED_PACKAGE_IDS.has(item.id) || seenIds.has(item.id)) {
      continue;
    }
    seenIds.add(item.id);
    const price = Math.round(item.price);
    options.push({
      value: `item:${item.id}`,
      label: `${item.title} (₹${price.toLocaleString('en-IN')}) — Exact Locked`,
      exactUnitPrice: price,
      supportsQty: true,
      purchaseLock: { type: 'catalog_item', itemId: item.id, quantity: 1 },
    });
  }

  options.push({
    value: 'custom',
    label: `General Wallet Top-Up (Min ₹${minDeposit.toLocaleString('en-IN')})`,
    exactUnitPrice: null,
    supportsQty: false,
    purchaseLock: { type: 'custom' },
  });

  return options;
}

export function resolveLockedDepositOption(
  options: DepositTargetOption[],
  selectedValue: string,
  quantity: number,
): {
  option: DepositTargetOption;
  isLocked: boolean;
  exactAmount: number | null;
  purchaseLock: DepositPurchaseLock;
} {
  const option = options.find((opt) => opt.value === selectedValue) || options[options.length - 1];
  const qty = Math.max(1, Math.min(20, Math.round(quantity || 1)));
  if (!option || option.exactUnitPrice === null || option.value === 'custom') {
    return {
      option: option || {
        value: 'custom',
        label: 'General Wallet Top-Up',
        exactUnitPrice: null,
        supportsQty: false,
        purchaseLock: { type: 'custom' },
      },
      isLocked: false,
      exactAmount: null,
      purchaseLock: { type: 'custom' },
    };
  }

  const exactAmount = option.supportsQty ? Math.round(option.exactUnitPrice * qty) : option.exactUnitPrice;
  const purchaseLock: DepositPurchaseLock =
    option.purchaseLock.type === 'catalog_item'
      ? { type: 'catalog_item', itemId: option.purchaseLock.itemId, quantity: qty }
      : option.purchaseLock;

  return {
    option,
    isLocked: true,
    exactAmount,
    purchaseLock,
  };
}
