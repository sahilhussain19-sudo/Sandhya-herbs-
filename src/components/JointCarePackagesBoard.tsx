import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  QrCode,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { useApp } from '../core/AppContext';
import { formatINR } from '../core/i18n';
import {
  JOINT_CARE_BENEFITS,
  JOINT_CARE_PACKAGES,
  type JointCarePlanPackage,
} from '../core/jointCarePackages';
import type { OrderRecord } from '../core/types';

interface JointCarePackagesBoardProps {
  compact?: boolean;
  onOpenCart?: () => void;
  onOpenDeposit?: () => void;
}

export const JointCarePackagesBoard: React.FC<JointCarePackagesBoardProps> = ({
  compact = false,
  onOpenCart,
  onOpenDeposit,
}) => {
  const {
    authUser,
    profile,
    orders,
    systemConfig,
    buyJointCarePackageWithWallet,
    selectJointCarePackageForCheckout,
    openAuthModal,
  } = useApp();

  const [selectedId, setSelectedId] = useState<string>('pkg-joint-3');
  const [benefitsExpanded, setBenefitsExpanded] = useState<boolean>(!compact);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);

  const selectedPkg = useMemo(
    () => JOINT_CARE_PACKAGES.find((p) => p.id === selectedId) ?? JOINT_CARE_PACKAGES[2],
    [selectedId],
  );

  const isSignedIn = Boolean(authUser && profile);
  const walletBalance = profile?.walletBalance ?? 0;
  const directRatePct = systemConfig.directRatePct ?? 12;
  const cashbackPct = systemConfig.clinicCashbackPct ?? 5;
  const canPayWithWallet = isSignedIn && walletBalance >= selectedPkg.priceInr;
  const sponsorBonus = Math.round((selectedPkg.priceInr * directRatePct) / 100);
  const selfCashback = Math.round((selectedPkg.priceInr * cashbackPct) / 100);

  // Match any orders placed for Joint Care Packages (`Package 1 — ...` through `Package 7 — ...`)
  const packageOrders = useMemo(
    () =>
      orders.filter((ord) =>
        JOINT_CARE_PACKAGES.some((pkg) => ord.summary.startsWith(`${pkg.name} —`)),
      ),
    [orders],
  );

  const purchasedPkgNames = useMemo(() => {
    const map = new Map<string, 'paid' | 'pending'>();
    for (const ord of packageOrders) {
      const matched = JOINT_CARE_PACKAGES.find((pkg) => ord.summary.startsWith(`${pkg.name} —`));
      if (!matched) continue;
      if (ord.paymentStatus === 'paid') {
        map.set(matched.id, 'paid');
      } else if (ord.paymentStatus === 'pending' && !map.has(matched.id)) {
        map.set(matched.id, 'pending');
      }
    }
    return map;
  }, [packageOrders]);

  const handleSelectPkg = (pkg: JointCarePlanPackage) => {
    setSelectedId(pkg.id);
    setErrorMsg(null);
    setConfirmedOrder(null);
  };

  const handleWalletBuy = async () => {
    setErrorMsg(null);
    setConfirmedOrder(null);
    setSubmitting(true);
    try {
      const ord = await buyJointCarePackageWithWallet(selectedPkg);
      setConfirmedOrder(ord);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to complete wallet package purchase.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQrCheckout = () => {
    setErrorMsg(null);
    setConfirmedOrder(null);
    selectJointCarePackageForCheckout(selectedPkg);
    onOpenCart?.();
  };

  const recommendedPkg = JOINT_CARE_PACKAGES.find((p) => p.highlight === 'recommended')!;
  const completePkg = JOINT_CARE_PACKAGES.find((p) => p.highlight === 'complete')!;

  return (
    <section
      className={`border border-[#DFD5BC] bg-[#F7F1E3] ${
        compact ? 'rounded-3xl p-4 space-y-4' : 'rounded-2xl p-6 space-y-6'
      }`}
    >
      {/* Benefits Overview Section (Matches Top Half of Reference Brochure) */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h3
              className={`font-display font-bold text-[#1B3A26] ${
                compact ? 'text-base' : 'text-lg'
              }`}
            >
              Joint Care Program Benefits
            </h3>
            <p className="text-[11px] text-[#5B5342]">
              Traditional Ayurvedic + physiotherapy support included across all 7 packages
            </p>
          </div>
          <button
            type="button"
            onClick={() => setBenefitsExpanded((v) => !v)}
            className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-lg border border-[#DFD5BC] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1B3A26] hover:bg-[#FAF5E8] whitespace-nowrap"
          >
            <span>{benefitsExpanded ? 'Hide Benefits' : 'View 6 Benefits'}</span>
            {benefitsExpanded ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
          </button>
        </div>

        {benefitsExpanded && (
          <div className="space-y-2.5">
            <div
              className={`grid gap-2.5 ${
                compact ? 'grid-cols-1 sm:grid-cols-2' : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
              }`}
            >
              {JOINT_CARE_BENEFITS.map((benefit) => (
                <div
                  key={benefit.id}
                  className="rounded-xl border border-[#E5DEC9] bg-white p-3.5"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      aria-hidden="true"
                      className={`h-6 w-6 shrink-0 rounded-full ${
                        benefit.accent === 'green' ? 'bg-[#1F4A2E]' : 'bg-[#DF6D36]'
                      }`}
                    />
                    <h4 className="font-display text-sm font-bold text-[#1B3A26]">
                      {benefit.title}
                    </h4>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[#4F4737]">
                    {benefit.description}
                  </p>
                </div>
              ))}
            </div>
            <p className="text-center text-[11px] italic text-[#6D6350]">
              Based on traditional use. Not a cure or a medicine. Please read the pack for directions.
            </p>
          </div>
        )}
      </div>

      {/* Main Package Heading + Diamond Rule (Exact Reference Match) */}
      <div className="border-t border-[#E3D8BE] pt-5">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2
              className={`font-display font-bold tracking-tight text-[#1B3A26] ${
                compact ? 'text-2xl' : 'text-3xl'
              }`}
            >
              Our joint care packages
            </h2>
            <div className="mt-2 flex items-center gap-0 max-w-[220px]">
              <div className="h-[1.5px] flex-1 bg-[#B69877]" />
              <div className="h-2.5 w-2.5 rotate-45 bg-[#B69877]" />
              <div className="h-[1.5px] flex-1 bg-[#B69877]" />
            </div>
          </div>

          <div className="text-xs text-[#4F4737]">
            {isSignedIn && (
              <>
                <span>Wallet: </span>
                <strong className="font-mono text-[#1B3A26] tabular-nums">
                  {formatINR(walletBalance)}
                </strong>
                <span aria-hidden="true"> · </span>
              </>
            )}
            <span>Direct {directRatePct}%</span>
            <span aria-hidden="true"> · </span>
            <span>Cashback {cashbackPct}%</span>
          </div>
        </div>

        {/* Table + Side Callout Highlight Cards */}
        <div className={`mt-5 grid gap-5 ${compact ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-12 items-start'}`}>
          {/* 7-Row Joint Care Package Comparison Table */}
          <div className={`${compact ? '' : 'lg:col-span-8'} overflow-hidden rounded-xl border border-[#DFD5BC] bg-[#FFFDF8]`}>
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="bg-[#1F4A2E] text-white">
                  <th className={`${compact ? 'px-2.5 py-2.5 text-[11px]' : 'px-4 py-3 text-xs'} font-semibold`}>
                    Package
                  </th>
                  <th className={`${compact ? 'px-2 py-2.5 text-[11px]' : 'px-4 py-3 text-xs'} font-semibold`}>
                    Includes
                  </th>
                  {!compact && (
                    <th className="px-4 py-3 text-xs font-semibold whitespace-nowrap">Kit lasts</th>
                  )}
                  <th className={`${compact ? 'px-2.5 py-2.5 text-[11px]' : 'px-4 py-3 text-xs'} text-right font-semibold`}>
                    Price
                  </th>
                  <th className={`${compact ? 'px-2 py-2.5 text-[11px]' : 'px-4 py-3 text-xs'} text-right font-semibold`}>
                    Plan
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7DEC8]">
                {JOINT_CARE_PACKAGES.map((pkg, idx) => {
                  const isHighlighted = Boolean(pkg.highlight);
                  const isSelected = pkg.id === selectedPkg.id;
                  const purchasedState = purchasedPkgNames.get(pkg.id);

                  return (
                    <tr
                      key={pkg.id}
                      onClick={() => handleSelectPkg(pkg)}
                      className={`cursor-pointer transition-colors ${
                        isHighlighted
                          ? 'bg-[#F6DFCE] hover:bg-[#F3D3BC]'
                          : idx % 2 === 0
                            ? 'bg-[#FFFDF8] hover:bg-[#FBF4E5]'
                            : 'bg-[#FAF4E7] hover:bg-[#F4EBDA]'
                      } ${isSelected ? 'ring-2 ring-inset ring-[#1F4A2E]' : ''}`}
                    >
                      <td className={`${compact ? 'px-2.5 py-3 text-xs' : 'px-4 py-3 text-sm'} font-bold text-[#1B3A26] whitespace-nowrap`}>
                        <span className="inline-flex items-center gap-1.5">
                          <span>{pkg.name}</span>
                          {purchasedState === 'paid' && (
                            <CheckCircle2 className="h-3.5 w-3.5 text-[#1F4A2E]" aria-label="Purchased" />
                          )}
                        </span>
                      </td>
                      <td className={`${compact ? 'px-2 py-3 text-[11px]' : 'px-4 py-3 text-sm'} text-[#2F352E]`}>
                        <span>{pkg.includes}</span>
                        {compact && (
                          <span className="block text-[10px] text-[#6A604E]">
                            Kit lasts {pkg.kitLasts}
                          </span>
                        )}
                      </td>
                      {!compact && (
                        <td className="px-4 py-3 text-sm text-[#2F352E] whitespace-nowrap">
                          {pkg.kitLasts}
                        </td>
                      )}
                      <td
                        className={`${compact ? 'px-2.5 py-3 text-xs' : 'px-4 py-3 text-sm'} text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                          isHighlighted ? 'text-[#D96832]' : 'text-[#1B3A26]'
                        }`}
                      >
                        {formatINR(pkg.priceInr)}
                      </td>
                      <td className={`${compact ? 'px-2 py-3' : 'px-4 py-3'} text-right whitespace-nowrap`}>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSelectPkg(pkg);
                          }}
                          className={`inline-flex min-h-[34px] items-center justify-center rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                            isSelected
                              ? 'bg-[#1F4A2E] text-white'
                              : 'border border-[#C9BEA4] bg-white text-[#1B3A26] hover:bg-[#EBF1E6]'
                          }`}
                        >
                          {isSelected ? 'Selected' : 'Select'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Right Highlight Callout Cards: Recommended Package 3 & Most Complete Package 7 */}
          <div className={`${compact ? 'grid grid-cols-1 gap-3 sm:grid-cols-2' : 'lg:col-span-4 space-y-4'}`}>
            {[recommendedPkg, completePkg].map((cardPkg) => {
              const isCardSelected = selectedPkg.id === cardPkg.id;
              return (
                <button
                  key={cardPkg.id}
                  type="button"
                  onClick={() => handleSelectPkg(cardPkg)}
                  className={`flex w-full items-stretch gap-3.5 rounded-xl border bg-white p-4 text-left transition-all ${
                    isCardSelected
                      ? 'border-[#1F4A2E] ring-2 ring-[#1F4A2E]/25'
                      : 'border-[#E5DEC9] hover:border-[#DF6D36]'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className="w-1 shrink-0 rounded-full bg-[#DF6D36]"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-[#DF6D36]">
                      {cardPkg.calloutTitle}
                    </p>
                    <p className="mt-1 font-display text-3xl font-bold text-[#1B3A26] tabular-nums">
                      {formatINR(cardPkg.priceInr)}
                    </p>
                    <p className="mt-0.5 text-xs font-bold text-[#1B3A26]">
                      {cardPkg.shortIncludes}
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#5B5342]">
                      {cardPkg.calloutNote}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Working Interactive Activation & Checkout Panel for Selected Package */}
        <div className="mt-5 rounded-xl border border-[#DFD5BC] bg-white p-4 sm:p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#5B5342]">
                <span className="font-bold text-[#1B3A26]">
                  {selectedPkg.name} · {selectedPkg.includes}
                </span>
                <span aria-hidden="true">·</span>
                <span>Kit lasts {selectedPkg.kitLasts}</span>
                {profile?.status === 'pending' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-[#1F4A2E]">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      Activates Your Partner ID
                    </span>
                  </>
                )}
              </div>
              <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                <p className="font-mono text-xl font-bold text-[#1B3A26] tabular-nums">
                  {formatINR(selectedPkg.priceInr)}
                </p>
                <p className="text-xs text-[#2E4B38]">
                  Sponsor Direct ({directRatePct}%):{' '}
                  <strong className="font-mono text-[#1F4A2E]">+{formatINR(sponsorBonus)}</strong>
                  <span aria-hidden="true"> · </span>
                  Self Cashback ({cashbackPct}%):{' '}
                  <strong className="font-mono text-[#1F4A2E]">+{formatINR(selfCashback)}</strong>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {isSignedIn ? (
                <button
                  type="button"
                  disabled={submitting || !canPayWithWallet}
                  onClick={() => void handleWalletBuy()}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#1F4A2E] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#143721] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                >
                  <Wallet className="h-4 w-4 text-[#FACC15]" />
                  {submitting
                    ? 'Activating Package...'
                    : `Buy with Wallet (${formatINR(selectedPkg.priceInr)})`}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => openAuthModal('signin')}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#1F4A2E] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#143721] transition-colors whitespace-nowrap shrink-0"
                >
                  <Wallet className="h-4 w-4 text-[#FACC15]" />
                  Sign In to Buy with Wallet
                </button>
              )}

              <button
                type="button"
                onClick={handleQrCheckout}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#DF6D36] bg-[#FDF5EF] px-4 py-2.5 text-xs font-semibold text-[#B44B19] hover:bg-[#F9E8DB] transition-colors whitespace-nowrap shrink-0"
              >
                <QrCode className="h-4 w-4" />
                Pay via QR / UPI + UTR
              </button>
            </div>
          </div>

          {!isSignedIn ? (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E5DEC9] bg-[#FAF5E8] px-3 py-2 text-xs text-[#4F4737]">
              <span>
                Select any of the 7 packages above, then sign in to activate with Wallet or continue directly to <strong>QR / UPI + UTR</strong> checkout.
              </span>
              <button
                type="button"
                onClick={() => openAuthModal('signup')}
                className="font-bold text-[#1F4A2E] underline underline-offset-2 whitespace-nowrap shrink-0"
              >
                Create Partner Account
              </button>
            </div>
          ) : (
            !canPayWithWallet && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-[#FFFBEB] px-3 py-2 text-xs text-amber-950">
                <span>
                  Wallet balance ({formatINR(walletBalance)}) is {formatINR(selectedPkg.priceInr - walletBalance)} short for instant wallet activation. Pay directly via <strong>QR / UPI + UTR</strong> or deposit funds first.
                </span>
                {onOpenDeposit && (
                  <button
                    type="button"
                    onClick={onOpenDeposit}
                    className="font-bold text-[#1F4A2E] underline underline-offset-2 whitespace-nowrap shrink-0"
                  >
                    Deposit to Wallet
                  </button>
                )}
              </div>
            )
          )}

          {confirmedOrder && (
            <div className="mt-3 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-900">
              <Check className="h-4 w-4 shrink-0 text-[#1F4A2E]" />
              <span>
                <strong>{confirmedOrder.summary}</strong> confirmed via Wallet · Ref{' '}
                <strong className="font-mono">{confirmedOrder.gatewayRef}</strong> · Self Cashback +
                {formatINR(selfCashback)} credited.
              </span>
            </div>
          )}

          {errorMsg && (
            <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {errorMsg}
            </p>
          )}
        </div>

        {/* Active / Pending Purchased Package Orders Summary */}
        {packageOrders.length > 0 && (
          <div className="mt-4 rounded-xl border border-[#DFD5BC] bg-[#FFFDF8] p-4 space-y-2">
            <p className="text-xs font-bold text-[#1B3A26]">
              Your Joint Care Package Orders ({packageOrders.length})
            </p>
            <div className="divide-y divide-[#ECE3CE]">
              {packageOrders.slice(0, 4).map((ord) => (
                <div
                  key={ord.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#1B3A26]">{ord.summary}</p>
                    <p className="font-mono text-[11px] text-[#5B5342]">
                      {ord.gatewayRef} · {ord.paymentMethod.toUpperCase()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="font-mono font-bold text-[#1B3A26] tabular-nums">
                      {formatINR(ord.subtotal)}
                    </span>
                    <span
                      className={`text-[11px] font-semibold ${
                        ord.paymentStatus === 'paid'
                          ? 'text-[#1F4A2E]'
                          : ord.paymentStatus === 'failed'
                            ? 'text-rose-700'
                            : 'text-amber-700'
                      }`}
                    >
                      {ord.paymentStatus === 'paid'
                        ? 'Active · Paid'
                        : ord.paymentStatus === 'failed'
                          ? 'Rejected'
                          : 'Pending UTR'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
