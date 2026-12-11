import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Lock,
  QrCode,
  ShieldCheck,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import { useApp } from '../core/AppContext';
import { copyToClipboard } from '../core/clipboard';
import { DepositQrCard } from '../core/DepositQrCard';
import { formatINR } from '../core/i18n';
import { compressImageFileToDataUrl } from '../core/imageUpload';
import {
  JOINT_CARE_BENEFITS,
  type JointCarePlanPackage,
} from '../core/jointCarePackages';
import type { DepositPaymentMode, OrderRecord } from '../core/types';
import { SandhyaBrandMark } from './SandhyaLogo';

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
    jointCarePackages,
    systemConfig,
    buyJointCarePackageWithWallet,
    submitJointCarePackageUtr,
    selectJointCarePackageForCheckout,
    openAuthModal,
    showToast,
  } = useApp();

  const [selectedId, setSelectedId] = useState<string>('pkg-joint-1');
  const [activeModalPkg, setActiveModalPkg] = useState<JointCarePlanPackage | null>(null);
  const [benefitsExpanded, setBenefitsExpanded] = useState<boolean>(!compact);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<OrderRecord | null>(null);

  // Modal Deposit / UTR state
  const [forceQrMode, setForceQrMode] = useState(false);
  const [depMode, setDepMode] = useState<DepositPaymentMode>('upi');
  const [utrNumber, setUtrNumber] = useState('');
  const [senderNote, setSenderNote] = useState('');
  const [proofImageUrl, setProofImageUrl] = useState('');
  const [utrSubmittedOrder, setUtrSubmittedOrder] = useState<{
    order: OrderRecord;
    utr: string;
  } | null>(null);
  const [copiedType, setCopiedType] = useState<'upi' | 'bank' | 'ifsc' | null>(null);

  const activePackages = useMemo(
    () => jointCarePackages.filter((p) => p.active !== false),
    [jointCarePackages],
  );

  const selectedPkg = useMemo(() => {
    const chosen = activePackages.find((p) => p.id === selectedId);
    return chosen ?? activePackages[0] ?? jointCarePackages[0] ?? null;
  }, [activePackages, jointCarePackages, selectedId]);

  const hasActiveSelectedPkg = Boolean(selectedPkg && selectedPkg.active !== false);

  const isSignedIn = Boolean(authUser && profile);
  const walletBalance = profile?.walletBalance ?? 0;
  const directRatePct = systemConfig.directRatePct ?? 12;
  const cashbackPct = systemConfig.clinicCashbackPct ?? 5;
  const canPayWithWallet = Boolean(
    hasActiveSelectedPkg && selectedPkg && isSignedIn && walletBalance >= selectedPkg.priceInr,
  );
  const sponsorBonus = selectedPkg ? Math.round((selectedPkg.priceInr * directRatePct) / 100) : 0;
  const selfCashback = selectedPkg ? Math.round((selectedPkg.priceInr * cashbackPct) / 100) : 0;

  const companyUpi = systemConfig.companyUpiId || 'sandhyaherbs@sbi';
  const companyBankName = systemConfig.companyBankName || 'State Bank of India';
  const companyAccountName = systemConfig.companyAccountName || 'Sandhya Herbs Wellness Centre';
  const companyAccountNumber = systemConfig.companyAccountNumber || '394810294810';
  const companyIfsc = systemConfig.companyIfsc || 'SBIN0004128';

  useEffect(() => {
    if (!activeModalPkg) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setActiveModalPkg(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeModalPkg]);

  // Match any orders placed for Joint Care Packages
  const packageOrders = useMemo(
    () =>
      orders.filter((ord) =>
        jointCarePackages.some((pkg) => ord.summary.startsWith(`${pkg.name} —`)),
      ),
    [jointCarePackages, orders],
  );

  const purchasedPkgNames = useMemo(() => {
    const map = new Map<string, 'paid' | 'pending'>();
    for (const ord of packageOrders) {
      const matched = jointCarePackages.find((pkg) => ord.summary.startsWith(`${pkg.name} —`));
      if (!matched) continue;
      if (ord.paymentStatus === 'paid') {
        map.set(matched.id, 'paid');
      } else if (ord.paymentStatus === 'pending' && !map.has(matched.id)) {
        map.set(matched.id, 'pending');
      }
    }
    return map;
  }, [jointCarePackages, packageOrders]);

  const handleSelectPkg = (pkg: JointCarePlanPackage) => {
    if (!pkg.active) {
      showToast(`${pkg.name} is currently deactivated. Choose an active package.`);
      return;
    }
    setSelectedId(pkg.id);
    setActiveModalPkg(pkg);
    setForceQrMode(false);
    setErrorMsg(null);
    setConfirmedOrder(null);
    setUtrSubmittedOrder(null);
    setUtrNumber('');
    setSenderNote('');
    setProofImageUrl('');
  };

  const handleWalletBuy = async (targetPkg: JointCarePlanPackage = selectedPkg) => {
    setErrorMsg(null);
    setConfirmedOrder(null);
    setSubmitting(true);
    try {
      const ord = await buyJointCarePackageWithWallet(targetPkg);
      setConfirmedOrder(ord);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to complete wallet package purchase.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopy = async (text: string, type: 'upi' | 'bank' | 'ifsc', toastMsg: string) => {
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedType(type);
      showToast(toastMsg);
      window.setTimeout(() => setCopiedType(null), 2000);
    }
  };

  const handleProofUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      setProofImageUrl(dataUrl);
      showToast('Payment screenshot attached.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to attach image.');
    } finally {
      e.target.value = '';
    }
  };

  const handlePackageUtrSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeModalPkg) return;
    setErrorMsg(null);
    setUtrSubmittedOrder(null);
    setSubmitting(true);
    try {
      const cleanUtr = utrNumber.trim().replace(/\s+/g, '').toUpperCase();
      const ord = await submitJointCarePackageUtr({
        pkg: activeModalPkg,
        paymentMode: depMode,
        utrNumber: cleanUtr,
        senderNote: senderNote.trim(),
        proofImageUrl,
      });
      setUtrSubmittedOrder({ order: ord, utr: cleanUtr });
      setUtrNumber('');
      setSenderNote('');
      setProofImageUrl('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to submit UTR deposit.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQrCheckout = () => {
    if (!selectedPkg || !selectedPkg.active) {
      showToast('This package is currently deactivated.');
      return;
    }
    setErrorMsg(null);
    setConfirmedOrder(null);
    if (isSignedIn) {
      setActiveModalPkg(selectedPkg);
      setForceQrMode(true);
      setUtrSubmittedOrder(null);
      return;
    }
    if (onOpenCart) {
      selectJointCarePackageForCheckout(selectedPkg);
      onOpenCart();
      return;
    }
    setActiveModalPkg(selectedPkg);
  };

  const highlightCalloutPkgs = useMemo(() => {
    const flagged = jointCarePackages.filter((p) => p.highlight === 'recommended' || p.highlight === 'complete');
    if (flagged.length > 0) return flagged;
    return jointCarePackages.slice(0, 2);
  }, [jointCarePackages]);

  const modalCanPayWithWallet = Boolean(
    activeModalPkg && activeModalPkg.active && isSignedIn && walletBalance >= activeModalPkg.priceInr,
  );
  const modalSelfCashback = activeModalPkg
    ? Math.round((activeModalPkg.priceInr * cashbackPct) / 100)
    : 0;
  const modalSponsorBonus = activeModalPkg
    ? Math.round((activeModalPkg.priceInr * directRatePct) / 100)
    : 0;

  return (
    <section
      className={`min-w-0 w-full border border-[#DFD5BC] bg-[#F7F1E3] ${
        compact ? 'rounded-2xl px-2.5 py-3.5 space-y-3.5' : 'rounded-2xl p-5 space-y-6'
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
              Traditional Ayurvedic + physiotherapy support ·{' '}
              <strong className="text-[#1B3A26]">
                {activePackages.length} Active / {jointCarePackages.length} Total Packages
              </strong>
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
      <div className="min-w-0 border-t border-[#E3D8BE] pt-5">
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
        <div className={`mt-5 grid gap-4 ${compact ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-12 items-start'}`}>
          {/* 7-Row Joint Care Package Comparison Table */}
          <div className={`${compact ? '' : 'lg:col-span-9'} min-w-0 space-y-1.5`}>
            {compact && (
              <p className="text-[10.5px] font-medium text-[#5B5342]">
                ← Swipe left / right to view all package columns →
              </p>
            )}
            <div className="w-full min-w-0 overflow-x-auto touch-auto rounded-xl border border-[#DFD5BC] bg-[#FFFDF8]">
              <table className={`w-full border-collapse text-left ${compact ? 'min-w-[660px]' : ''}`}>
                <thead>
                  <tr className="bg-[#1F4A2E] text-white">
                    <th className={`${compact ? 'px-3 py-2.5 text-[11px]' : 'px-4 py-3 text-xs'} font-semibold whitespace-nowrap`}>
                      Package
                    </th>
                    <th className={`${compact ? 'px-3 py-2.5 text-[11px]' : 'px-4 py-3 text-xs'} font-semibold whitespace-nowrap`}>
                      Includes
                    </th>
                    <th className={`${compact ? 'px-3 py-2.5 text-[11px]' : 'px-4 py-3 text-xs'} font-semibold whitespace-nowrap`}>
                      Kit lasts
                    </th>
                    <th className={`${compact ? 'px-3 py-2.5 text-[11px]' : 'px-4 py-3 text-xs'} text-right font-semibold whitespace-nowrap`}>
                      Price
                    </th>
                    <th className={`${compact ? 'px-3 py-2.5 text-[11px]' : 'px-4 py-3 text-xs'} text-right font-semibold whitespace-nowrap`}>
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E7DEC8]">
                  {jointCarePackages.map((pkg, idx) => {
                    const isPkgActive = pkg.active !== false;
                    const isHighlighted = Boolean(pkg.highlight);
                    const isSelected = Boolean(selectedPkg && pkg.id === selectedPkg.id && isPkgActive);
                    const purchasedState = purchasedPkgNames.get(pkg.id);

                    return (
                      <tr
                        key={pkg.id}
                        onClick={() => isPkgActive && handleSelectPkg(pkg)}
                        className={`transition-colors ${
                          !isPkgActive
                            ? 'bg-[#F3EFE4]/70 opacity-60 cursor-not-allowed'
                            : isHighlighted
                              ? 'cursor-pointer bg-[#F6DFCE] hover:bg-[#F3D3BC]'
                              : idx % 2 === 0
                                ? 'cursor-pointer bg-[#FFFDF8] hover:bg-[#FBF4E5]'
                                : 'cursor-pointer bg-[#FAF4E7] hover:bg-[#F4EBDA]'
                        } ${isSelected ? 'ring-2 ring-inset ring-[#1F4A2E]' : ''}`}
                      >
                        <td className={`${compact ? 'px-3 py-3 text-xs' : 'px-4 py-3 text-sm'} font-bold text-[#1B3A26] whitespace-nowrap`}>
                          <span className="inline-flex items-center gap-1.5">
                            <span>{pkg.name}</span>
                            {!isPkgActive ? (
                              <span className="rounded bg-[#E5DEC9] px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#5B5342]">
                                Deactive
                              </span>
                            ) : (
                              purchasedState === 'paid' && (
                                <CheckCircle2 className="h-3.5 w-3.5 text-[#1F4A2E]" aria-label="Purchased" />
                              )
                            )}
                          </span>
                        </td>
                        <td className={`${compact ? 'px-3.5 py-3 text-[11.5px] min-w-[235px]' : 'px-4 py-3 text-sm'} text-[#2F352E]`}>
                          <span>{pkg.includes}</span>
                        </td>
                        <td className={`${compact ? 'px-3 py-3 text-[11px]' : 'px-4 py-3 text-sm'} text-[#2F352E] whitespace-nowrap`}>
                          {pkg.kitLasts}
                        </td>
                        <td
                          className={`${compact ? 'px-3 py-3 text-xs' : 'px-4 py-3 text-sm'} text-right font-mono font-bold tabular-nums whitespace-nowrap ${
                            !isPkgActive
                              ? 'text-[#6A604E]'
                              : isHighlighted
                                ? 'text-[#D96832]'
                                : 'text-[#1B3A26]'
                          }`}
                        >
                          {formatINR(pkg.priceInr)}
                        </td>
                        <td className={`${compact ? 'px-3 py-3' : 'px-4 py-3'} text-right whitespace-nowrap`}>
                        {isPkgActive ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleSelectPkg(pkg);
                            }}
                            className={`inline-flex min-h-[34px] items-center justify-center rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                              purchasedState === 'paid'
                                ? 'border border-[#1F4A2E] bg-[#ECF4EB] text-[#1F4A2E]'
                                : isSelected
                                  ? 'bg-[#1F4A2E] text-white'
                                  : 'border border-[#C9BEA4] bg-white text-[#1B3A26] hover:bg-[#1F4A2E] hover:text-white'
                            }`}
                          >
                            {purchasedState === 'paid'
                              ? 'Active · Reorder'
                              : purchasedState === 'pending'
                                ? 'Pending UTR'
                                : 'Activate'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled
                            aria-disabled="true"
                            className="inline-flex min-h-[34px] cursor-not-allowed items-center justify-center gap-1 rounded-lg border border-[#D4CCB5] bg-[#EAE4D4] px-2.5 py-1 text-[10.5px] font-semibold text-[#6A604E] whitespace-nowrap shrink-0"
                          >
                            <Lock className="h-3 w-3" />
                            Coming Soon
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Right Highlight Callout Cards */}
          <div
            className={`${
              compact
                ? 'min-w-0 flex gap-3 overflow-x-auto snap-x snap-mandatory touch-auto pb-1'
                : 'lg:col-span-3 space-y-4'
            }`}
          >
            {highlightCalloutPkgs.map((cardPkg) => {
              const isPkgActive = cardPkg.active !== false;
              const isCardSelected = Boolean(selectedPkg && selectedPkg.id === cardPkg.id && isPkgActive);
              return (
                <button
                  key={cardPkg.id}
                  type="button"
                  disabled={!isPkgActive}
                  onClick={() => isPkgActive && handleSelectPkg(cardPkg)}
                  className={`flex items-stretch gap-3.5 rounded-xl border p-4 text-left transition-all ${
                    compact ? 'min-w-[92%] sm:min-w-0 sm:flex-1 shrink-0 snap-start' : 'w-full'
                  } ${
                    !isPkgActive
                      ? 'cursor-not-allowed border-[#E5DEC9] bg-[#F7F3E8] opacity-65'
                      : isCardSelected
                        ? 'border-[#1F4A2E] bg-white ring-2 ring-[#1F4A2E]/25'
                        : 'border-[#E5DEC9] bg-white hover:border-[#DF6D36]'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`w-1 shrink-0 rounded-full ${isPkgActive ? 'bg-[#DF6D36]' : 'bg-[#B9AF98]'}`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className={`text-xs font-bold ${isPkgActive ? 'text-[#DF6D36]' : 'text-[#6A604E]'}`}>
                        {cardPkg.calloutTitle || cardPkg.name}
                      </p>
                      {!isPkgActive && (
                        <span className="inline-flex items-center gap-1 rounded bg-[#E5DEC9] px-1.5 py-0.5 text-[9.5px] font-bold uppercase text-[#5B5342]">
                          <Lock className="h-2.5 w-2.5" />
                          Deactive
                        </span>
                      )}
                    </div>
                    <p className="mt-1 font-display text-3xl font-bold text-[#1B3A26] tabular-nums">
                      {formatINR(cardPkg.priceInr)}
                    </p>
                    <p className="mt-0.5 text-xs font-bold text-[#1B3A26]">
                      {cardPkg.shortIncludes}
                    </p>
                    {cardPkg.calloutNote && (
                      <p className="mt-1.5 text-xs leading-relaxed text-[#5B5342]">
                        {cardPkg.calloutNote}
                      </p>
                    )}
                    <span className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-bold text-[#1F4A2E]">
                      {isPkgActive ? (
                        <>
                          <ShieldCheck className="h-3.5 w-3.5" />
                          Tap to Activate with Wallet / Deposit
                        </>
                      ) : (
                        <>
                          <Lock className="h-3.5 w-3.5 text-[#6A604E]" />
                          <span className="text-[#6A604E]">Currently Deactivated · Coming Soon</span>
                        </>
                      )}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Bottom Interactive Activation Bar for Currently Selected Active Package */}
        <div className="mt-5 rounded-xl border border-[#DFD5BC] bg-white p-4 sm:p-5">
          {hasActiveSelectedPkg && selectedPkg ? (
            <>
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
                      disabled={submitting}
                      onClick={() => {
                        if (canPayWithWallet) {
                          setActiveModalPkg(selectedPkg);
                          setForceQrMode(false);
                        } else {
                          handleSelectPkg(selectedPkg);
                        }
                      }}
                      className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#1F4A2E] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#143721] disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
                    >
                      <Wallet className="h-4 w-4 text-[#FACC15]" />
                      {canPayWithWallet
                        ? `Buy with Wallet (${formatINR(selectedPkg.priceInr)})`
                        : `Activate / Deposit (${formatINR(selectedPkg.priceInr)})`}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openAuthModal('signin')}
                      className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#1F4A2E] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#143721] transition-colors whitespace-nowrap shrink-0"
                    >
                      <Wallet className="h-4 w-4 text-[#FACC15]" />
                      Sign In to Activate Package
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={handleQrCheckout}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#DF6D36] bg-[#FDF5EF] px-4 py-2.5 text-xs font-semibold text-[#B44B19] hover:bg-[#F9E8DB] transition-colors whitespace-nowrap shrink-0"
                  >
                    <QrCode className="h-4 w-4" />
                    Deposit / Pay via QR + UTR
                  </button>
                </div>
              </div>

              {!isSignedIn ? (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E5DEC9] bg-[#FAF5E8] px-3 py-2 text-xs text-[#4F4737]">
                  <span>
                    Tap any active package row above to open payment options — activate instantly from Wallet or deposit via <strong>QR / UPI + UTR</strong> for Admin approval.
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
                      Wallet balance ({formatINR(walletBalance)}) is {formatINR(selectedPkg.priceInr - walletBalance)} short for instant wallet deduction. Tap <strong>Deposit / Pay via QR + UTR</strong> — Admin approval will automatically activate your Partner ID.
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
            </>
          ) : (
            <div className="flex items-center gap-2 text-xs text-[#5B5342]">
              <Lock className="h-4 w-4 text-[#6A604E]" />
              <span>All multi-kit packages are currently deactivated by Admin.</span>
            </div>
          )}

          {confirmedOrder && !activeModalPkg && (
            <div className="mt-3 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-900">
              <Check className="h-4 w-4 shrink-0 text-[#1F4A2E]" />
              <span>
                <strong>{confirmedOrder.summary}</strong> confirmed via Wallet · Ref{' '}
                <strong className="font-mono">{confirmedOrder.gatewayRef}</strong> · Self Cashback +
                {formatINR(selfCashback)} credited.
              </span>
            </div>
          )}

          {errorMsg && !activeModalPkg && (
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

      {/* Instant Interactive Package Activation & Deposit Modal on Package Click */}
      {activeModalPkg && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="joint-care-pkg-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveModalPkg(null);
          }}
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#071F10]/65 p-0 backdrop-blur-xs sm:items-center sm:p-4"
        >
          <div className="relative flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-[#DFD5BC] bg-[#FCFDFA] shadow-2xl sm:rounded-3xl">
            {/* Deep Botanical Banner Header */}
            <div className="bg-sandhya-banner px-5 py-4 text-white">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <SandhyaBrandMark className="h-9 w-9 shrink-0" />
                  <div className="min-w-0">
                    <h3
                      id="joint-care-pkg-modal-title"
                      className="truncate font-display text-base font-bold text-white"
                    >
                      {activeModalPkg.name} · {formatINR(activeModalPkg.priceInr)}
                    </h3>
                    <p className="truncate text-[11px] text-[#D8A473]">
                      {activeModalPkg.includes} ({activeModalPkg.kitLasts})
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveModalPkg(null)}
                  aria-label="Close package payment dialog"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#D1E3CC] hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[#072111] px-3 py-2 text-[11px]">
                <span className="text-[#DCEAD8]">
                  Cashback <strong className="font-mono text-[#FACC15]">+{formatINR(modalSelfCashback)}</strong>
                  <span aria-hidden="true"> · </span>
                  Sponsor Direct <strong className="font-mono text-white">+{formatINR(modalSponsorBonus)}</strong>
                </span>
                <span className="font-semibold text-[#FACC15]">
                  {profile?.status === 'pending'
                    ? 'Pending ID -> Active on Approval'
                    : isSignedIn
                      ? `ID: ${profile?.memberCode} (Active)`
                      : 'Sign In to Activate ID'}
                </span>
              </div>
            </div>

            {/* Scrollable Modal Body */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4">
              {!isSignedIn ? (
                <div className="rounded-2xl border border-[#DFD5BC] bg-[#F7F1E3] p-5 text-center space-y-3">
                  <Wallet className="mx-auto h-8 w-8 text-[#1F4A2E]" />
                  <p className="font-display text-base font-bold text-[#1B3A26]">
                    Sign In or Register to Activate {activeModalPkg.name}
                  </p>
                  <p className="text-xs leading-relaxed text-[#4F4737]">
                    Sign in to deduct <strong>{formatINR(activeModalPkg.priceInr)}</strong> directly from your Wallet balance, or deposit via QR / UPI + UTR — as soon as Admin approves, your Partner ID & package become Active.
                  </p>
                  <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveModalPkg(null);
                        openAuthModal('signin');
                      }}
                      className="flex min-h-[44px] items-center justify-center rounded-xl bg-[#1F4A2E] px-4 text-xs font-bold text-white hover:bg-[#143721]"
                    >
                      Sign In Now
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveModalPkg(null);
                        openAuthModal('signup');
                      }}
                      className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#C9BEA4] bg-white px-4 text-xs font-bold text-[#1B3A26] hover:bg-[#FAF4E7]"
                    >
                      <ShieldCheck className="h-3.5 w-3.5 text-[#1F4A2E]" />
                      Create Partner Account
                    </button>
                  </div>
                </div>
              ) : confirmedOrder ? (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-emerald-950 space-y-2">
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#1F4A2E]" />
                      <div className="space-y-1 text-xs">
                        <p className="text-sm font-bold text-[#145A1A]">
                          {activeModalPkg.name} Activated via Wallet!
                        </p>
                        <p>
                          <strong>{formatINR(activeModalPkg.priceInr)}</strong> deducted from your Wallet balance. Order Ref:{' '}
                          <strong className="font-mono">{confirmedOrder.gatewayRef}</strong>
                        </p>
                        <p>
                          Partner ID <strong>{profile?.memberCode}</strong> is{' '}
                          <strong className="text-[#145A1A]">ACTIVE</strong> and Self Cashback{' '}
                          <strong className="font-mono">+{formatINR(modalSelfCashback)}</strong> credited.
                        </p>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveModalPkg(null)}
                    className="flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#1F4A2E] text-xs font-bold text-white hover:bg-[#143721]"
                  >
                    Done
                  </button>
                </div>
              ) : utrSubmittedOrder ? (
                <div className="space-y-4">
                  <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-emerald-950 space-y-2">
                    <div className="flex items-start gap-2.5">
                      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#1F4A2E]" />
                      <div className="space-y-1 text-xs leading-relaxed">
                        <p className="text-sm font-bold text-[#145A1A]">
                          UTR Deposit Submitted for Admin Approval!
                        </p>
                        <p>
                          Package: <strong>{activeModalPkg.name} ({formatINR(activeModalPkg.priceInr)})</strong> · UTR:{' '}
                          <strong className="font-mono">{utrSubmittedOrder.utr}</strong>
                        </p>
                        <p>
                          Your package and Partner ID (<strong>{profile?.memberCode}</strong>) will activate once Admin approves your deposit.
                        </p>
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveModalPkg(null)}
                    className="flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#1F4A2E] text-xs font-bold text-white hover:bg-[#143721]"
                  >
                    Done
                  </button>
                </div>
              ) : modalCanPayWithWallet && !forceQrMode ? (
                /* Signed-in with sufficient Wallet Balance -> Instant Wallet Deduction */
                <div className="space-y-4">
                  <div className="rounded-2xl border border-[#C7D7C0] bg-[#ECF4EB] p-4 space-y-2.5">
                    <div className="flex items-center justify-between text-xs text-[#2E4B38]">
                      <span>Available Wallet Balance</span>
                      <strong className="font-mono text-sm text-[#145A1A] tabular-nums">
                        {formatINR(walletBalance)}
                      </strong>
                    </div>
                    <div className="flex items-center justify-between text-xs text-[#2E4B38]">
                      <span>Package Deduction</span>
                      <strong className="font-mono text-sm text-[#B44B19] tabular-nums">
                        -{formatINR(activeModalPkg.priceInr)}
                      </strong>
                    </div>
                    <div className="border-t border-[#C7D7C0] pt-2 flex items-center justify-between text-xs font-bold text-[#1B3A26]">
                      <span>Balance After + Cashback ({cashbackPct}%)</span>
                      <span className="font-mono text-sm text-[#145A1A] tabular-nums">
                        {formatINR(walletBalance - activeModalPkg.priceInr + modalSelfCashback)}
                      </span>
                    </div>
                  </div>

                  {errorMsg && (
                    <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                      {errorMsg}
                    </p>
                  )}

                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void handleWalletBuy(activeModalPkg)}
                    className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#1F4A2E] px-4 text-sm font-bold text-white hover:bg-[#143721] disabled:opacity-50 transition-colors"
                  >
                    <Wallet className="h-4 w-4 text-[#FACC15]" />
                    {submitting
                      ? 'Deducting Wallet & Activating ID...'
                      : `Pay ${formatINR(activeModalPkg.priceInr)} from Wallet & Activate`}
                  </button>

                  <div className="text-center">
                    <button
                      type="button"
                      onClick={() => {
                        setErrorMsg(null);
                        setForceQrMode(true);
                      }}
                      className="text-xs font-semibold text-[#5B5342] underline underline-offset-2 hover:text-[#1B3A26]"
                    >
                      Or deposit & pay via QR / UPI + UTR instead
                    </button>
                  </div>
                </div>
              ) : (
                /* Insufficient Wallet Balance OR QR Deposit Mode -> Direct QR/UPI + UTR Form */
                <div className="space-y-3.5">
                  {!modalCanPayWithWallet ? (
                    <div className="rounded-xl border border-amber-200 bg-[#FFFBEB] p-3 text-xs text-amber-950 space-y-1">
                      <div className="flex items-center justify-between gap-2 font-bold">
                        <span>Wallet Balance: {formatINR(walletBalance)}</span>
                        <span className="text-[#B44B19]">
                          Short by {formatINR(activeModalPkg.priceInr - walletBalance)}
                        </span>
                      </div>
                      <p className="text-[11px] leading-relaxed">
                        Your account balance is too low. Pay <strong>{formatINR(activeModalPkg.priceInr)}</strong> via QR / UPI below — your ID activates on Admin approval.
                      </p>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between rounded-xl border border-[#C7D7C0] bg-[#ECF4EB] px-3 py-2 text-xs">
                      <span className="text-[#145A1A] font-semibold">
                        Wallet Balance Available: {formatINR(walletBalance)}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setErrorMsg(null);
                          setForceQrMode(false);
                        }}
                        className="font-bold text-[#1F4A2E] underline underline-offset-2"
                      >
                        Use Wallet Instead
                      </button>
                    </div>
                  )}

                  {/* Step 1: Company QR & Copyable Bank / UPI Details */}
                  <div className="rounded-2xl border border-[#145A1A]/25 bg-[#E9F0E4] p-4 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#145A1A]">
                        <QrCode className="h-4 w-4" />
                        Step 1: Pay {formatINR(activeModalPkg.priceInr)} on QR / UPI
                      </span>
                      <span className="rounded-md bg-[#145A1A] px-2 py-0.5 font-mono text-[10px] font-bold text-[#FACC15]">
                        {profile?.memberCode}
                      </span>
                    </div>

                    <div className="flex flex-col items-center gap-3.5 sm:flex-row sm:items-center">
                      <DepositQrCard
                        upiId={companyUpi}
                        accountName={companyAccountName}
                        depositQrUrl={systemConfig.depositQrUrl}
                        amount={activeModalPkg.priceInr}
                        size={132}
                        className="shrink-0"
                      />

                      <div className="w-full min-w-0 flex-1 space-y-2">
                        <div className="rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] p-2.5">
                          <span className="block text-[10px] font-bold uppercase tracking-wide text-[#43594A]">
                            Company UPI ID
                          </span>
                          <div className="mt-1 flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => handleCopy(companyUpi, 'upi', `UPI ID ${companyUpi} copied.`)}
                              className="min-w-0 truncate text-left font-mono text-xs font-bold text-[#0F2417]"
                            >
                              {companyUpi}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleCopy(companyUpi, 'upi', `UPI ID ${companyUpi} copied.`)}
                              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#145A1A] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#0E4413]"
                            >
                              {copiedType === 'upi' ? (
                                <Check className="h-3 w-3 text-[#FACC15]" />
                              ) : (
                                <Copy className="h-3 w-3 text-[#FACC15]" />
                              )}
                              {copiedType === 'upi' ? 'Copied' : 'Copy UPI'}
                            </button>
                          </div>
                        </div>

                        <div className="space-y-1 text-[11px] text-[#2E4B38]">
                          <p className="truncate">
                            Bank: <strong className="text-[#0F2417]">{companyBankName}</strong>
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 font-mono">
                            <span>
                              A/c: <strong className="text-[#0F2417]">{companyAccountNumber}</strong>
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopy(companyAccountNumber, 'bank', 'Account number copied.')}
                              className="rounded border border-[#C7D7C0] bg-white px-1.5 py-0.5 text-[10px] font-bold text-[#14532D]"
                            >
                              {copiedType === 'bank' ? 'Copied' : 'Copy A/c'}
                            </button>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 font-mono">
                            <span>
                              IFSC: <strong className="text-[#0F2417]">{companyIfsc}</strong>
                            </span>
                            <button
                              type="button"
                              onClick={() => handleCopy(companyIfsc, 'ifsc', 'IFSC code copied.')}
                              className="rounded border border-[#C7D7C0] bg-white px-1.5 py-0.5 text-[10px] font-bold text-[#14532D]"
                            >
                              {copiedType === 'ifsc' ? 'Copied' : 'Copy IFSC'}
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Step 2: UTR Form */}
                  <form onSubmit={handlePackageUtrSubmit} className="space-y-3">
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-semibold text-[#2E4B38]">
                          Payment Mode
                        </label>
                        <select
                          value={depMode}
                          onChange={(e) => setDepMode(e.target.value as DepositPaymentMode)}
                          className="mt-1 h-10 w-full rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] px-2.5 text-xs font-medium text-[#0F2417] focus:border-[#145A1A] focus:bg-white focus:outline-none"
                        >
                          <option value="upi">UPI (GPay / PhonePe / Paytm)</option>
                          <option value="imps">IMPS</option>
                          <option value="neft">NEFT</option>
                          <option value="bank">Bank Transfer</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#2E4B38]">
                          Payable Amount
                        </label>
                        <div className="mt-1 flex h-10 items-center rounded-xl border border-[#C7D7C0] bg-[#F2F6EE] px-3 font-mono text-sm font-bold text-[#145A1A] tabular-nums">
                          {formatINR(activeModalPkg.priceInr)}
                        </div>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#2E4B38]">
                        Step 2: Enter UTR / Transaction Ref Number <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="text"
                        value={utrNumber}
                        onChange={(e) => setUtrNumber(e.target.value.toUpperCase())}
                        placeholder="e.g. 432819204812 (12-digit UTR number)"
                        className="mt-1 h-11 w-full rounded-xl border border-[#145A1A]/45 bg-[#F7FAF3] px-3.5 font-mono text-sm font-bold uppercase text-[#0F2417] focus:border-[#145A1A] focus:bg-white focus:outline-none"
                        required
                      />
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <input
                        type="text"
                        value={senderNote}
                        onChange={(e) => setSenderNote(e.target.value)}
                        placeholder="Sender Name / UPI (Optional)"
                        className="h-10 w-full rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] px-3 text-xs focus:border-[#145A1A] focus:bg-white focus:outline-none"
                      />
                      <label className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#C7D7C0] bg-[#ECF2E8] px-3 text-xs font-semibold text-[#145A1A] hover:bg-[#DCE7D6]">
                        <Upload className="h-3.5 w-3.5" />
                        {proofImageUrl ? 'Screenshot Attached' : 'Upload Payment Photo'}
                        <input type="file" accept="image/*" className="hidden" onChange={handleProofUpload} />
                      </label>
                    </div>

                    {errorMsg && (
                      <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                        {errorMsg}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#145A1A] px-4 text-sm font-bold text-white hover:bg-[#0E4413] disabled:opacity-50 transition-colors"
                    >
                      <ShieldCheck className="h-4 w-4 text-[#FACC15]" />
                      {submitting
                        ? 'Submitting Package UTR...'
                        : `Submit ${formatINR(activeModalPkg.priceInr)} UTR & Activate on Approval`}
                    </button>

                    {onOpenDeposit && (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveModalPkg(null);
                          onOpenDeposit();
                        }}
                        className="flex min-h-[38px] w-full items-center justify-center rounded-xl border border-[#DFD5BC] bg-white text-xs font-semibold text-[#1B3A26] hover:bg-[#FAF4E7]"
                      >
                        Or Add Custom Balance to Wallet First
                      </button>
                    )}
                  </form>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
