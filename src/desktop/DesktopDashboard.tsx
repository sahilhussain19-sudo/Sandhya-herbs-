import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Layers,
  Lock,
  MessageSquareShare,
  QrCode,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Upload,
  UserCheck,
  Wallet,
} from 'lucide-react';
import { useApp, type WalletPartnerLookup } from '../core/AppContext';
import { buildReferralInviteText, copyToClipboard } from '../core/clipboard';
import { buildDepositTargetOptions, resolveLockedDepositOption } from '../core/depositTargets';
import { formatINR, t } from '../core/i18n';
import { compressImageFileToDataUrl } from '../core/imageUpload';
import { DepositQrCard } from '../core/DepositQrCard';
import { computeRealLevelStats, countMemberDirects, getOpenLevelsSummary } from '../core/mlmUnlockRules';
import type { DepositPaymentMode } from '../core/types';
import { AccountLevelTeamSection } from '../components/AccountLevelTeamSection';
import { PartnerRegistrationCard } from '../components/PartnerRegistrationCard';
import { AccountEmailCard } from '../components/AccountEmailCard';

interface DesktopDashboardProps {
  onOpenMlmPlan?: () => void;
  onOpenFranchise?: () => void;
  onOpenCart?: () => void;
  onOpenStore?: () => void;
}

export const DesktopDashboard: React.FC<DesktopDashboardProps> = ({
  onOpenMlmPlan,
  onOpenCart,
  onOpenStore,
}) => {
  const {
    authUser,
    authReady,
    profile,
    catalog,
    jointCarePackages,
    genealogyNodes,
    orders,
    commissions,
    depositRequests,
    withdrawalRequests,
    mlmLevels,
    systemConfig,
    cartCount,
    language,
    requestDeposit,
    requestWithdrawal,
    lookupPartnerForActivation,
    activateIdWithWallet,
    buyJointCarePackageWithWallet,
    openAuthModal,
    openPackageDepositModal,
    getReferralLink,
    refreshWorkspace,
    showToast,
  } = useApp();
  const [refreshingTeam, setRefreshingTeam] = useState(false);
  const walletHubRef = useRef<HTMLDivElement | null>(null);

  const activeJointPackages = jointCarePackages.filter((p) => p.active !== false);
  const primaryPkg = activeJointPackages[0] || null;
  const primaryPkgPrice = primaryPkg ? Math.round(primaryPkg.priceInr) : 0;

  const [walletActionTab, setWalletActionTab] = useState<'activate' | 'withdraw' | 'deposit'>(() =>
    profile?.status === 'pending' ? 'activate' : 'activate',
  );
  const [lookupInput, setLookupInput] = useState('');
  const [lookedUpPartner, setLookedUpPartner] = useState<WalletPartnerLookup | null>(null);
  const [lookupBusy, setLookupBusy] = useState(false);
  const [actSubmitting, setActSubmitting] = useState(false);
  const [actError, setActError] = useState<string | null>(null);
  const [actSuccessMsg, setActSuccessMsg] = useState<string | null>(null);

  // Withdrawal form state
  const [withdrawAmount, setWithdrawAmount] = useState(String(systemConfig.minPayoutAmount || 500));
  const [payoutMethod, setPayoutMethod] = useState<'upi' | 'bank'>('upi');
  const [upiId, setUpiId] = useState('');
  const [accountHolder, setAccountHolder] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [ifscCode, setIfscCode] = useState('');
  const [wdSubmitting, setWdSubmitting] = useState(false);
  const [wdError, setWdError] = useState<string | null>(null);

  // Deposit (UTR) form state
  const [depositTarget, setDepositTarget] = useState<string>(() =>
    profile?.status === 'pending' && primaryPkg ? `item:${primaryPkg.id}` : 'custom',
  );
  const [depositQty, setDepositQty] = useState<number>(1);
  const [depositAmount, setDepositAmount] = useState('1000');
  const [depositMode, setDepositMode] = useState<DepositPaymentMode>('upi');
  const [utrNumber, setUtrNumber] = useState('');
  const [senderNote, setSenderNote] = useState('');
  const [proofImageUrl, setProofImageUrl] = useState('');
  const [depSubmitting, setDepSubmitting] = useState(false);
  const [depError, setDepError] = useState<string | null>(null);
  const syncedDepositUidRef = useRef<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    if (syncedDepositUidRef.current === `${profile.uid}:${primaryPkg?.id || ''}`) return;
    syncedDepositUidRef.current = `${profile.uid}:${primaryPkg?.id || ''}`;
    if (profile.status === 'pending' && primaryPkg) {
      setDepositTarget(`item:${primaryPkg.id}`);
    } else {
      setDepositTarget('custom');
    }
  }, [profile, primaryPkg]);

  const [copiedType, setCopiedType] = useState<'link' | 'invite' | 'upi' | 'bank' | 'ifsc' | null>(null);
  const [reqTab, setReqTab] = useState<'deposits' | 'withdrawals'>('deposits');
  const [reqStatusFilter, setReqStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');

  if (!authReady) {
    return (
      <div className="rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] p-10 text-center">
        <p className="text-sm font-medium text-[#43594A]">Restoring your partner workspace...</p>
      </div>
    );
  }

  if (!authUser || !profile) {
    return (
      <div className="rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] p-10 text-center">
        <h2 className="text-xl font-bold text-[#0F2417]">{t(language, 'loginTitle')}</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-[#43594A]">
          {t(language, 'loginSubtitle')}
        </p>
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => openAuthModal('signup')}
            className="rounded-xl bg-[#14532D] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#0F3F22] transition-colors"
          >
            {t(language, 'signUp')}
          </button>
          <button
            type="button"
            onClick={() => openAuthModal('signin')}
            className="rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-6 py-2.5 text-sm font-medium text-[#0F2417] hover:bg-[#E9F0E4] transition-colors"
          >
            {t(language, 'signIn')}
          </button>
        </div>
      </div>
    );
  }

  const companyUpi = systemConfig.companyUpiId || 'sandhyaherbs@sbi';
  const companyBankName = systemConfig.companyBankName || 'State Bank of India';
  const companyAccountName = systemConfig.companyAccountName || 'Sandhya Herbs Wellness Centre';
  const companyAccountNumber = systemConfig.companyAccountNumber || '394810294810';
  const companyIfsc = systemConfig.companyIfsc || 'SBIN0004128';
  const minDeposit = systemConfig.minDepositAmount ?? 100;
  const activationFee = systemConfig.idActivationFeeInr ?? 1500;
  const pendingTeamNodes = genealogyNodes.filter((n) => n.status === 'pending' && n.uid !== profile.uid);
  const depositTargetOptions = buildDepositTargetOptions({
    profile,
    catalog,
    jointCarePackages,
    systemConfig,
  });
  const resolvedDeposit = resolveLockedDepositOption(depositTargetOptions, depositTarget, depositQty);
  const effectiveDepositAmount =
    resolvedDeposit.isLocked && resolvedDeposit.exactAmount !== null
      ? resolvedDeposit.exactAmount
      : Math.round(Number(depositAmount) || 0);

  const handleBuyWithWallet = () => {
    if (cartCount > 0 && onOpenCart) {
      onOpenCart();
    } else if (onOpenStore) {
      onOpenStore();
    } else if (onOpenCart) {
      onOpenCart();
    }
  };

  const handleLookupPartner = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setActError(null);
    setActSuccessMsg(null);
    if (!lookupInput.trim()) {
      setActError('Enter Partner ID (e.g. RAHUL-482) or 10-digit mobile number.');
      return;
    }
    setLookupBusy(true);
    try {
      const partner = await lookupPartnerForActivation(lookupInput);
      setLookedUpPartner(partner);
    } catch (err) {
      setLookedUpPartner(null);
      setActError(err instanceof Error ? err.message : 'Unable to find Partner ID.');
    } finally {
      setLookupBusy(false);
    }
  };

  const handleActivateId = async (target: { partnerCode?: string; targetUid?: string }) => {
    setActError(null);
    setActSuccessMsg(null);
    setActSubmitting(true);
    try {
      const res = await activateIdWithWallet(target);
      setActSuccessMsg(
        `${res.activatedName} (${res.activatedMemberCode}) ID Activated · ${formatINR(res.amount)} debited · Ref ${res.gatewayRef}`,
      );
      setLookedUpPartner(null);
      setLookupInput('');
    } catch (err) {
      setActError(err instanceof Error ? err.message : 'Unable to activate Partner ID.');
    } finally {
      setActSubmitting(false);
    }
  };

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    setWdError(null);
    setWdSubmitting(true);
    try {
      await requestWithdrawal({
        amount: Number(withdrawAmount),
        payoutMethod,
        upiId,
        accountHolder,
        bankName,
        accountNumber,
        ifscCode,
      });
      setWithdrawAmount(String(systemConfig.minPayoutAmount));
      setUpiId('');
      setAccountHolder('');
      setBankName('');
      setAccountNumber('');
      setIfscCode('');
    } catch (err) {
      setWdError(err instanceof Error ? err.message : 'Unable to submit withdrawal request.');
    } finally {
      setWdSubmitting(false);
    }
  };

  const handleDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    setDepError(null);
    const submitAmount =
      resolvedDeposit.isLocked && resolvedDeposit.exactAmount !== null
        ? resolvedDeposit.exactAmount
        : Math.round(Number(depositAmount));
    if (
      resolvedDeposit.isLocked &&
      resolvedDeposit.exactAmount !== null &&
      submitAmount !== resolvedDeposit.exactAmount
    ) {
      setDepError(
        `Exact ${formatINR(resolvedDeposit.exactAmount)} deposit is required (neither less nor more).`,
      );
      return;
    }
    setDepSubmitting(true);
    try {
      await requestDeposit({
        amount: submitAmount,
        paymentMode: depositMode,
        utrNumber,
        senderNote,
        proofImageUrl,
        purchaseLock: resolvedDeposit.purchaseLock,
      });
      setUtrNumber('');
      setSenderNote('');
      setProofImageUrl('');
    } catch (err) {
      setDepError(err instanceof Error ? err.message : 'Unable to submit deposit UTR.');
    } finally {
      setDepSubmitting(false);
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
      setDepError(err instanceof Error ? err.message : 'Could not attach image.');
    } finally {
      e.target.value = '';
    }
  };

  const referralUrl = getReferralLink(profile.memberCode);

  const handleCopy = async (text: string, type: 'link' | 'invite' | 'upi' | 'bank' | 'ifsc', msg: string) => {
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedType(type);
      showToast(msg);
      window.setTimeout(() => setCopiedType(null), 2000);
    }
  };

  return (
    <div className="space-y-6">
      {/* Pending Activation Alert Banner */}
      {profile.status === 'pending' && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-[#FFFBEB] px-5 py-3.5 text-xs">
          <div className="flex items-center gap-2.5 text-amber-950">
            <ShieldCheck className="h-5 w-5 shrink-0 text-amber-700" />
            <div>
              <p className="font-semibold">
                Partner ID {profile.memberCode} — Pending Activation
              </p>
              <p className="text-[11px] text-amber-900">
                Purchase an active Joint Care Package ({primaryPkg ? `${primaryPkg.name} · ${formatINR(primaryPkgPrice)}` : 'Admin-approved package'}) OR get a District Franchise approved by Admin to activate your ID (regular products alone do not activate your ID).
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setWalletActionTab('activate');
                walletHubRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }}
              className="rounded-lg bg-[#14532D] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0F3F22]"
            >
              {primaryPkg ? `Activate via ${primaryPkg.name}` : 'View Packages'}
            </button>
            {primaryPkg && (
              <button
                type="button"
                onClick={() => {
                  setWalletActionTab('deposit');
                  setDepositTarget(`item:${primaryPkg.id}`);
                  setDepositQty(1);
                  openPackageDepositModal({
                    amount: primaryPkgPrice,
                    lockAmount: true,
                    purchaseLock: { type: 'catalog_item', itemId: primaryPkg.id, quantity: 1 },
                    tab: 'deposit',
                    contextLabel: `${primaryPkg.name} — ${primaryPkg.includes} (${profile.memberCode})`,
                  });
                }}
                className="rounded-lg border border-amber-400 bg-white px-3 py-2 text-xs font-semibold text-amber-950 hover:bg-amber-100"
              >
                Pay {formatINR(primaryPkgPrice)} UTR
              </button>
            )}
          </div>
        </div>
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] p-5">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-[#43594A]">{t(language, 'walletBalance')}</p>
            <span
              className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                profile.status === 'active'
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-amber-100 text-amber-800'
              }`}
            >
              ID: {profile.status}
            </span>
          </div>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-[#0F2417] tabular-nums">
            {formatINR(profile.walletBalance)}
          </p>
          <p className="mt-1 text-xs text-[#166534]">
            ID Active · Withdraw · Product Buy
          </p>
        </div>

        <div className="rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] p-5">
          <p className="text-xs text-[#43594A]">{t(language, 'totalEarned')}</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-[#0F2417] tabular-nums">
            {formatINR(profile.totalEarned)}
          </p>
          <p className="mt-1 text-xs text-[#43594A]">
            Direct {formatINR(profile.directBonus)} <span aria-hidden="true">·</span> Cashback{' '}
            {formatINR(profile.clinicCashback)}
          </p>
        </div>

        <div className="rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] p-5">
          <p className="text-xs text-[#43594A]">{t(language, 'personalSales')}</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-[#14532D] tabular-nums">
            {formatINR(profile.personalSales)}
          </p>
          <p className="mt-1 text-xs text-[#43594A]">
            {t(language, 'rankLabel')}: {profile.rank}
          </p>
        </div>

        <div className="rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] p-5">
          {(() => {
            const directCount = countMemberDirects(profile.uid, genealogyNodes);
            const levelStats = computeRealLevelStats(profile.uid, mlmLevels, genealogyNodes, commissions);
            const totalTeam = levelStats.reduce((sum, l) => sum + l.membersCount, 0);
            const activeTeam = levelStats.reduce((sum, l) => sum + l.activeMembersCount, 0);
            const nonActiveTeam = Math.max(0, totalTeam - activeTeam);
            return (
              <>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs text-[#43594A]">Unilevel Team &amp; Referrals</p>
                  <button
                    type="button"
                    onClick={async () => {
                      setRefreshingTeam(true);
                      await refreshWorkspace();
                      setRefreshingTeam(false);
                    }}
                    title="Refresh Team"
                    className="inline-flex items-center gap-1 rounded border border-[#C7D7C0] bg-white px-1.5 py-0.5 text-[10px] font-medium text-[#14532D] hover:bg-[#EEF3E8]"
                  >
                    <RefreshCw className={`h-3 w-3 ${refreshingTeam ? 'animate-spin' : ''}`} />
                  </button>
                </div>
                <p className="mt-1.5 font-mono text-2xl font-semibold text-[#0F2417] tabular-nums">
                  {formatINR(profile.leftSales + profile.rightSales)}
                </p>
                <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="font-semibold text-[#0F2417]">
                    Directs: {directCount} · Team: {totalTeam}
                  </span>
                  <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-semibold text-emerald-800">
                    Active {activeTeam}
                  </span>
                  <span className="rounded bg-amber-100 px-1.5 py-0.5 font-semibold text-amber-800">
                    Non-Active {nonActiveTeam}
                  </span>
                </div>
              </>
            );
          })()}
        </div>
      </div>

      {/* Shareable Referral Link & Account Menu for 10-Level MLM Plan */}
      <div className="rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#43594A]">
              <span className="font-semibold text-[#0F2417]">{t(language, 'referralLinkTitle')}</span>
              <span aria-hidden="true">·</span>
              <span>
                Partner Code: <strong className="font-mono text-[#14532D]">{profile.memberCode}</strong>
              </span>
            </div>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="flex-1 truncate rounded-lg border border-[#C7D7C0] bg-[#FCFDFA] px-3 py-2 font-mono text-xs text-[#14532D]">
                {referralUrl}
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => handleCopy(referralUrl, 'link', t(language, 'referralCopied'))}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#14532D] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#0F3F22] transition-colors whitespace-nowrap"
                >
                  {copiedType === 'link' ? (
                    <Check className="h-3.5 w-3.5 text-[#FACC15]" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-[#FACC15]" />
                  )}
                  {copiedType === 'link' ? 'Copied' : t(language, 'copyReferralLink')}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleCopy(
                      buildReferralInviteText(profile.memberCode, referralUrl),
                      'invite',
                      'Invite message with referral link copied.',
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#C7D7C0] bg-[#FCFDFA] px-3.5 py-2 text-xs font-medium text-[#0F2417] hover:bg-[#E9F0E4] transition-colors whitespace-nowrap"
                >
                  {copiedType === 'invite' ? (
                    <Check className="h-3.5 w-3.5 text-[#14532D]" />
                  ) : (
                    <MessageSquareShare className="h-3.5 w-3.5 text-[#14532D]" />
                  )}
                  {copiedType === 'invite' ? 'Copied' : t(language, 'copyInviteText')}
                </button>
              </div>
            </div>
          </div>

          {onOpenMlmPlan && (
            <button
              type="button"
              onClick={onOpenMlmPlan}
              className="inline-flex items-center justify-between gap-3 rounded-xl bg-[#0D361E] px-4 py-3 text-left text-xs font-semibold text-white hover:bg-[#14532D] transition-colors shrink-0"
            >
              <span className="inline-flex items-center gap-2">
                <Layers className="h-4 w-4 text-[#FACC15]" />
                <span>{t(language, 'openMlmPlan')}</span>
              </span>
              <ArrowRight className="h-4 w-4 text-[#FACC15]" />
            </button>
          )}
        </div>

        {/* Direct Referrals & Sponsor Attribution */}
        {(() => {
          const directReferrals = genealogyNodes.filter(
            (n) => n.sponsorUid === profile.uid && n.uid !== profile.uid,
          );
          const activeDirectCount = directReferrals.filter((n) => n.status === 'active').length;
          const nonActiveDirectCount = directReferrals.length - activeDirectCount;
          return (
            <div className="mt-4 border-t border-[#DCE6D6] pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold text-[#0F2417]">
                    Members Registered Under You ({directReferrals.length})
                  </p>
                  <span className="rounded bg-emerald-100 px-2 py-0.5 font-mono text-[10.5px] font-bold text-emerald-800">
                    Active: {activeDirectCount}
                  </span>
                  <span className="rounded bg-amber-100 px-2 py-0.5 font-mono text-[10.5px] font-bold text-amber-900">
                    Non-Active: {nonActiveDirectCount}
                  </span>
                  <span className="text-[#145A1A] font-medium">
                    · Levels Open: {getOpenLevelsSummary(mlmLevels, directReferrals.length).openCount}/
                    {mlmLevels.length}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-[#43594A]">
                    Your Sponsor:{' '}
                    <span className="font-mono font-semibold text-[#14532D]">
                      {profile.sponsorCode || 'Direct'}
                    </span>
                  </p>
                  <button
                    type="button"
                    disabled={refreshingTeam}
                    onClick={async () => {
                      setRefreshingTeam(true);
                      try {
                        await refreshWorkspace();
                        showToast('Team list synced.');
                      } finally {
                        setRefreshingTeam(false);
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#C7D7C0] bg-[#FCFDFA] px-2.5 py-1 text-[11px] font-semibold text-[#14532D] hover:bg-[#E9F0E4] disabled:opacity-50"
                  >
                    <RefreshCw className={`h-3 w-3 ${refreshingTeam ? 'animate-spin' : ''}`} />
                    {refreshingTeam ? 'Syncing...' : 'Refresh'}
                  </button>
                </div>
              </div>
              {directReferrals.length === 0 ? (
                <p className="mt-1.5 text-xs text-[#43594A]">
                  Share your referral link above. When someone signs up with your link, their registration opens pre-filled with <span className="font-mono font-semibold text-[#14532D]">{profile.memberCode}</span> and they appear right here under you.
                </p>
              ) : (
                <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {directReferrals.map((refMember) => {
                    const isActive = refMember.status === 'active';
                    return (
                      <div
                        key={refMember.uid}
                        className="flex items-center justify-between gap-2 rounded-lg border border-[#DCE6D6] bg-[#FCFDFA] px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="truncate font-semibold text-[#0F2417]">{refMember.displayName}</p>
                            <span
                              className={`shrink-0 rounded px-1.5 py-0.5 text-[9.5px] font-bold uppercase ${
                                isActive
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-amber-100 text-amber-900'
                              }`}
                            >
                              {isActive ? 'Active' : 'Non-Active'}
                            </span>
                          </div>
                          <p className="font-mono text-[11px] text-[#14532D]">
                            {refMember.memberCode} · Direct Partner
                          </p>
                        </div>
                        <span className="font-mono text-[11px] font-semibold text-[#375140] shrink-0">
                          {formatINR(refMember.personalSales)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })()}
      </div>

      <AccountLevelTeamSection onOpenMlmPlan={onOpenMlmPlan} />

      <PartnerRegistrationCard />

      <AccountEmailCard />

      {/* Wallet Use Hub: ID Active, Withdrawal, Product Buying + Deposit (UTR) */}
      <div id="wallet-use-center" ref={walletHubRef} className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5 rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-[#0F2417]">
              <Wallet className="h-4 w-4 text-[#14532D]" />
              <h3 className="text-base font-semibold">Wallet Use Center</h3>
            </div>
            <button
              type="button"
              onClick={handleBuyWithWallet}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#14532D]/30 bg-[#ECF2E8] px-2.5 py-1.5 text-xs font-semibold text-[#14532D] hover:bg-[#DCE7D6] transition-colors"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              {cartCount > 0 ? `Pay Bag (${cartCount}) via Wallet` : 'Buy Products with Wallet'}
            </button>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-1 rounded-lg bg-[#DCE7D6] p-1">
            <button
              type="button"
              onClick={() => setWalletActionTab('activate')}
              className={`rounded-md px-2 py-1.5 text-xs font-semibold transition-colors ${
                walletActionTab === 'activate' ? 'bg-[#14532D] text-white' : 'text-[#2E4B38]'
              }`}
            >
              ID Active
            </button>
            <button
              type="button"
              onClick={() => setWalletActionTab('withdraw')}
              className={`rounded-md px-2 py-1.5 text-xs font-semibold transition-colors ${
                walletActionTab === 'withdraw' ? 'bg-[#14532D] text-white' : 'text-[#2E4B38]'
              }`}
            >
              Withdraw ₹
            </button>
            <button
              type="button"
              onClick={() => setWalletActionTab('deposit')}
              className={`rounded-md px-2 py-1.5 text-xs font-semibold transition-colors ${
                walletActionTab === 'deposit' ? 'bg-[#14532D] text-white' : 'text-[#2E4B38]'
              }`}
            >
              Deposit UTR
            </button>
          </div>

          {walletActionTab === 'activate' ? (
            <div className="mt-4 space-y-3">
              <div className="rounded-xl border border-[#C7D7C0] bg-[#ECF2E8] p-3 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[#2E4B38]">Available Wallet</span>
                  <span className="font-mono font-bold text-[#0F2417]">{formatINR(profile.walletBalance)}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#2E4B38]">Active Joining Package</span>
                  <span className="font-mono font-bold text-[#14532D]">
                    {primaryPkg ? `${primaryPkg.name} · ${formatINR(primaryPkgPrice)}` : 'None Active'}
                  </span>
                </div>
              </div>

              {profile.status === 'pending' && (
                <div className="rounded-xl border border-amber-300 bg-[#FFFBEB] p-3 text-xs space-y-2.5">
                  <div>
                    <p className="font-semibold text-amber-950">
                      Your ID ({profile.memberCode}) Activates Upon Active Package Purchase &amp; Admin Approval
                    </p>
                    <p className="text-[11px] text-amber-900 mt-0.5">
                      Choose an Admin-active package below (regular products do not activate IDs).
                    </p>
                  </div>
                  {activeJointPackages.length === 0 ? (
                    <p className="rounded-lg border border-amber-200 bg-white px-3 py-2 text-[11px] text-amber-900">
                      No Joint Care Packages are currently active. Admin can activate packages from the Admin panel.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {activeJointPackages.map((pkg) => {
                        const pkgPrice = Math.round(pkg.priceInr);
                        const canBuyWallet = profile.walletBalance >= pkgPrice;
                        return (
                          <div
                            key={pkg.id}
                            className="rounded-lg border border-[#C7D7C0] bg-white p-2.5 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <p className="font-semibold text-[#0F2417]">{pkg.name} — {pkg.includes}</p>
                                <p className="text-[11px] text-[#43594A]">Kit lasts {pkg.kitLasts}</p>
                              </div>
                              <span className="font-mono text-sm font-bold text-[#14532D] shrink-0">
                                {formatINR(pkgPrice)}
                              </span>
                            </div>
                            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                              <button
                                type="button"
                                disabled={actSubmitting || !canBuyWallet}
                                onClick={async () => {
                                  setActError(null);
                                  setActSuccessMsg(null);
                                  setActSubmitting(true);
                                  try {
                                    const ord = await buyJointCarePackageWithWallet(pkg);
                                    setActSuccessMsg(
                                      `${pkg.name} purchased via Wallet · Partner ID ${profile.memberCode} Active · Ref ${ord.gatewayRef}`,
                                    );
                                  } catch (err) {
                                    setActError(err instanceof Error ? err.message : 'Unable to purchase package.');
                                  } finally {
                                    setActSubmitting(false);
                                  }
                                }}
                                className="flex items-center justify-center gap-1 rounded-lg bg-[#14532D] px-2.5 py-2 text-[11px] font-semibold text-white hover:bg-[#0F3F22] disabled:opacity-50"
                              >
                                <UserCheck className="h-3.5 w-3.5 text-[#FACC15]" />
                                {canBuyWallet
                                  ? `Buy via Wallet (${formatINR(pkgPrice)})`
                                  : `Need ${formatINR(pkgPrice)} Wallet`}
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setDepositTarget(`item:${pkg.id}`);
                                  setDepositQty(1);
                                  setWalletActionTab('deposit');
                                }}
                                className="rounded-lg border border-[#14532D] bg-[#ECF2E8] px-2.5 py-2 text-[11px] font-semibold text-[#14532D] hover:bg-[#DCE7D6]"
                              >
                                Pay {formatINR(pkgPrice)} QR / UTR
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <form onSubmit={handleLookupPartner} className="space-y-2">
                <label className="block text-xs font-medium text-[#2E4B38]">
                  Activate Any Partner ID (Partner Code or 10-Digit Mobile)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={lookupInput}
                    onChange={(e) => setLookupInput(e.target.value.toUpperCase())}
                    placeholder="e.g. RAHUL-482 or 9876543210"
                    className="flex-1 rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 py-2 font-mono text-xs uppercase text-[#0F2417] focus:border-[#14532D] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={lookupBusy}
                    className="inline-flex items-center gap-1 rounded-xl border border-[#14532D] bg-[#ECF2E8] px-3 py-2 text-xs font-semibold text-[#14532D] hover:bg-[#DCE7D6] disabled:opacity-50"
                  >
                    <Search className="h-3.5 w-3.5" />
                    {lookupBusy ? '...' : 'Find'}
                  </button>
                </div>
              </form>

              {lookedUpPartner && (
                <div className="rounded-xl border border-[#14532D]/30 bg-[#FCFDFA] p-3 text-xs space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <p className="font-semibold text-[#0F2417]">{lookedUpPartner.displayName}</p>
                      <p className="font-mono text-[11px] text-[#14532D]">
                        {lookedUpPartner.memberCode} · Sponsor {lookedUpPartner.sponsorCode}
                      </p>
                    </div>
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                        lookedUpPartner.status === 'active'
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {lookedUpPartner.status}
                    </span>
                  </div>
                  {lookedUpPartner.status === 'pending' ? (
                    <button
                      type="button"
                      disabled={actSubmitting || profile.walletBalance < activationFee}
                      onClick={() => void handleActivateId({ targetUid: lookedUpPartner.uid })}
                      className="w-full rounded-lg bg-[#14532D] py-2 text-xs font-semibold text-white hover:bg-[#0F3F22] disabled:opacity-50"
                    >
                      {actSubmitting
                        ? 'Activating...'
                        : `Pay ${formatINR(activationFee)} from Wallet & Activate`}
                    </button>
                  ) : (
                    <p className="text-[11px] text-[#166534]">
                      This Partner ID is already {lookedUpPartner.status}.
                    </p>
                  )}
                </div>
              )}

              {pendingTeamNodes.length > 0 && (
                <div className="space-y-1.5 border-t border-[#DCE6D6] pt-2.5">
                  <p className="text-[11px] font-semibold text-[#2E4B38]">
                    Pending Team IDs ({pendingTeamNodes.length})
                  </p>
                  <div className="max-h-40 space-y-1.5 overflow-y-auto pr-1">
                    {pendingTeamNodes.slice(0, 6).map((node) => (
                      <div
                        key={node.uid}
                        className="flex items-center justify-between gap-2 rounded-lg border border-[#DCE6D6] bg-[#FCFDFA] px-2.5 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-[#0F2417]">{node.displayName}</p>
                          <p className="font-mono text-[10.5px] text-[#43594A]">{node.memberCode} · Pending</p>
                        </div>
                        <button
                          type="button"
                          disabled={actSubmitting || profile.walletBalance < activationFee}
                          onClick={() => void handleActivateId({ targetUid: node.uid })}
                          className="shrink-0 rounded-lg bg-[#14532D] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#0F3F22] disabled:opacity-50"
                        >
                          Activate {formatINR(activationFee)}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {primaryPkg && profile.walletBalance < primaryPkgPrice && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
                  <span>
                    Pay {formatINR(primaryPkgPrice)} via QR &amp; UTR for {primaryPkg.name} to activate after Admin approval.
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setDepositTarget(`item:${primaryPkg.id}`);
                      setDepositQty(1);
                      setWalletActionTab('deposit');
                    }}
                    className="font-bold text-[#14532D] underline underline-offset-2"
                  >
                    Deposit via UTR
                  </button>
                </div>
              )}

              {actSuccessMsg && (
                <p className="flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span>{actSuccessMsg}</span>
                </p>
              )}
              {actError && (
                <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {actError}
                </p>
              )}
            </div>
          ) : walletActionTab === 'withdraw' ? (
            <form onSubmit={handleWithdraw} className="mt-4 space-y-3">
              {profile.status !== 'active' && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950">
                  <div>
                    <p className="font-bold">Withdrawal Locked — Activate Your ID First</p>
                    <p className="text-[11px] text-amber-900">
                      {profile.status === 'suspended'
                        ? 'Your Partner ID is currently suspended. Contact clinic support.'
                        : 'Your Partner ID is Pending Activation. Please activate your own ID before requesting a withdrawal.'}
                    </p>
                  </div>
                  {profile.status === 'pending' && (
                    <button
                      type="button"
                      onClick={() => setWalletActionTab('activate')}
                      className="rounded-lg bg-[#14532D] px-3 py-1.5 text-[11px] font-bold text-white hover:bg-[#0F3F22]"
                    >
                      Activate My ID
                    </button>
                  )}
                </div>
              )}

              <p className="text-xs text-[#43594A]">
                Withdraw available wallet income ({formatINR(profile.walletBalance)}) to your UPI or Bank Account. Admin verifies &amp; pays.
              </p>

              <div>
                <label className="block text-xs font-medium text-[#2E4B38]">
                  {t(language, 'payoutAmount')}
                </label>
                <input
                  type="number"
                  min={systemConfig.minPayoutAmount}
                  max={Math.max(profile.walletBalance, systemConfig.minPayoutAmount)}
                  value={withdrawAmount}
                  onChange={(e) => setWithdrawAmount(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#C7D7C0] bg-[#ECF2E8] px-3.5 py-2 font-mono text-sm text-[#0F2417] focus:border-[#14532D] focus:bg-[#FCFDFA] focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#2E4B38]">Receive Money In</label>
                <div className="mt-1 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPayoutMethod('upi')}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                      payoutMethod === 'upi'
                        ? 'border-[#14532D] bg-[#DCE7D6] text-[#14532D]'
                        : 'border-[#C7D7C0] bg-[#FCFDFA] text-[#43594A]'
                    }`}
                  >
                    UPI ID
                  </button>
                  <button
                    type="button"
                    onClick={() => setPayoutMethod('bank')}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                      payoutMethod === 'bank'
                        ? 'border-[#14532D] bg-[#DCE7D6] text-[#14532D]'
                        : 'border-[#C7D7C0] bg-[#FCFDFA] text-[#43594A]'
                    }`}
                  >
                    Bank Account (IMPS)
                  </button>
                </div>
              </div>

              {payoutMethod === 'upi' ? (
                <div>
                  <label className="block text-xs font-medium text-[#2E4B38]">Your UPI ID</label>
                  <input
                    type="text"
                    value={upiId}
                    onChange={(e) => setUpiId(e.target.value)}
                    placeholder="e.g. yourname@okaxis / 9876543210@ybl"
                    className="mt-1 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3.5 py-2 text-sm text-[#0F2417] focus:border-[#14532D] focus:outline-none"
                    required
                  />
                </div>
              ) : (
                <div className="space-y-2.5">
                  <input
                    type="text"
                    value={accountHolder}
                    onChange={(e) => setAccountHolder(e.target.value)}
                    placeholder="Account Holder Full Name"
                    className="w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3.5 py-2 text-sm"
                    required
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      placeholder="Bank Name (e.g. SBI)"
                      className="w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 py-2 text-sm"
                    />
                    <input
                      type="text"
                      value={ifscCode}
                      onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
                      placeholder="IFSC (e.g. SBIN0001234)"
                      className="w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 py-2 font-mono text-sm uppercase"
                      required
                    />
                  </div>
                  <input
                    type="text"
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value)}
                    placeholder="Bank Account Number"
                    className="w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3.5 py-2 font-mono text-sm"
                    required
                  />
                </div>
              )}

              {profile.walletBalance < systemConfig.minPayoutAmount && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
                  <span>
                    Min {formatINR(systemConfig.minPayoutAmount)} balance needed to withdraw (Available:{' '}
                    {formatINR(profile.walletBalance)}).
                  </span>
                  <button
                    type="button"
                    onClick={() => setWalletActionTab('deposit')}
                    className="font-bold text-[#14532D] underline underline-offset-2"
                  >
                    Deposit via QR &amp; UTR
                  </button>
                </div>
              )}

              {wdError && (
                <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {wdError}
                </p>
              )}

              <button
                type="submit"
                disabled={
                  wdSubmitting ||
                  profile.status !== 'active' ||
                  profile.walletBalance < systemConfig.minPayoutAmount
                }
                className="w-full rounded-xl bg-[#14532D] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#0F3F22] disabled:opacity-50 transition-colors"
              >
                {profile.status !== 'active'
                  ? 'Activate Your ID to Withdraw'
                  : wdSubmitting
                    ? 'Submitting to Admin...'
                    : t(language, 'requestPayout')}
              </button>
            </form>
          ) : (
            <form onSubmit={handleDeposit} className="mt-4 space-y-3">
              {/* Company UPI QR & Copiable Deposit Info */}
              <div className="rounded-xl border border-[#14532D]/25 bg-[#E9F0E4] p-3.5 text-xs space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#14532D]">
                    <QrCode className="h-3.5 w-3.5" />
                    Step 1: Scan QR or Copy UPI ID to Pay
                  </span>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <DepositQrCard
                    upiId={companyUpi}
                    accountName={companyAccountName}
                    depositQrUrl={systemConfig.depositQrUrl}
                    amount={effectiveDepositAmount}
                    size={124}
                    className="mx-auto shrink-0 sm:mx-0"
                  />

                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="rounded-lg border border-[#C7D7C0] bg-[#FCFDFA] p-2">
                      <span className="block text-[10px] font-semibold uppercase text-[#43594A]">
                        UPI Address (Tap Copy)
                      </span>
                      <div className="mt-1 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => handleCopy(companyUpi, 'upi', `UPI ID ${companyUpi} copied.`)}
                          className="truncate font-mono text-xs font-bold text-[#0F2417] hover:text-[#14532D] text-left"
                          title="Click to copy UPI ID"
                        >
                          {companyUpi}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopy(companyUpi, 'upi', `UPI ID ${companyUpi} copied.`)}
                          className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[#14532D] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#0F3F22]"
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
                        Bank: <strong className="text-[#0F2417]">{companyBankName}</strong> ({companyAccountName})
                      </p>
                      <div className="flex flex-wrap items-center gap-2 font-mono">
                        <span>
                          A/c: <strong className="text-[#0F2417]">{companyAccountNumber}</strong>
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy(companyAccountNumber, 'bank', 'Bank Account Number copied.')}
                          className="inline-flex items-center gap-0.5 rounded border border-[#C7D7C0] bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#14532D]"
                        >
                          {copiedType === 'bank' ? 'Copied' : 'Copy A/c'}
                        </button>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 font-mono">
                        <span>
                          IFSC: <strong className="text-[#0F2417]">{companyIfsc}</strong>
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy(companyIfsc, 'ifsc', 'IFSC code copied.')}
                          className="inline-flex items-center gap-0.5 rounded border border-[#C7D7C0] bg-white px-1.5 py-0.5 text-[10px] font-semibold text-[#14532D]"
                        >
                          {copiedType === 'ifsc' ? 'Copied' : 'Copy IFSC'}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#2E4B38]">
                  Deposit For (Package / Product / Top-Up)
                </label>
                <div className="mt-1 flex gap-2">
                  <select
                    value={resolvedDeposit.option.value}
                    onChange={(e) => {
                      setDepositTarget(e.target.value);
                      setDepositQty(1);
                      setDepError(null);
                    }}
                    className="flex-1 rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 py-2 text-xs font-semibold text-[#0F2417]"
                  >
                    {depositTargetOptions.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  {resolvedDeposit.option.supportsQty && (
                    <select
                      aria-label="Quantity"
                      value={depositQty}
                      onChange={(e) => setDepositQty(Math.max(1, Number(e.target.value)))}
                      className="w-20 rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-2 py-2 font-mono text-xs font-bold text-[#0F2417]"
                    >
                      {[1, 2, 3, 4, 5, 10].map((q) => (
                        <option key={q} value={q}>
                          x{q}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                {resolvedDeposit.isLocked && resolvedDeposit.exactAmount !== null && (
                  <p className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-[#EBF4E4] px-2.5 py-1 text-[11px] font-semibold text-[#145A1A]">
                    <Lock className="h-3 w-3 shrink-0" />
                    Exact Amount Locked ({formatINR(resolvedDeposit.exactAmount)}) · न कम, न ज़्यादा
                  </p>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="flex items-center gap-1 text-xs font-medium text-[#2E4B38]">
                    <span>Deposit Amount (₹)</span>
                    {resolvedDeposit.isLocked && (
                      <span className="inline-flex items-center gap-0.5 rounded bg-[#145A1A] px-1.5 py-0.5 text-[9px] font-bold text-[#FACC15]">
                        <Lock className="h-2.5 w-2.5" />
                        LOCKED
                      </span>
                    )}
                  </label>
                  <input
                    type="number"
                    min={
                      resolvedDeposit.isLocked && resolvedDeposit.exactAmount !== null
                        ? resolvedDeposit.exactAmount
                        : minDeposit
                    }
                    max={
                      resolvedDeposit.isLocked && resolvedDeposit.exactAmount !== null
                        ? resolvedDeposit.exactAmount
                        : 500000
                    }
                    value={
                      resolvedDeposit.isLocked && resolvedDeposit.exactAmount !== null
                        ? String(resolvedDeposit.exactAmount)
                        : depositAmount
                    }
                    readOnly={resolvedDeposit.isLocked}
                    aria-readonly={resolvedDeposit.isLocked}
                    onChange={(e) => {
                      if (!resolvedDeposit.isLocked) setDepositAmount(e.target.value);
                    }}
                    className={`mt-1 w-full rounded-xl border px-3 py-2 font-mono text-sm font-bold ${
                      resolvedDeposit.isLocked
                        ? 'cursor-not-allowed border-[#145A1A]/45 bg-[#E9F0E4] text-[#145A1A]'
                        : 'border-[#C7D7C0] bg-[#FCFDFA] text-[#0F2417]'
                    }`}
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2E4B38]">Payment Mode</label>
                  <select
                    value={depositMode}
                    onChange={(e) => setDepositMode(e.target.value as DepositPaymentMode)}
                    className="mt-1 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 py-2 text-sm text-[#0F2417]"
                  >
                    <option value="upi">UPI (GPay/PhonePe/Paytm)</option>
                    <option value="imps">IMPS</option>
                    <option value="neft">NEFT</option>
                    <option value="bank">Bank Transfer</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#2E4B38]">
                  Step 2: Enter {t(language, 'utrNumberLabel')} *
                </label>
                <input
                  type="text"
                  value={utrNumber}
                  onChange={(e) => setUtrNumber(e.target.value.toUpperCase())}
                  placeholder="e.g. 432819204812 (12-digit UPI / Bank UTR)"
                  className="mt-1 w-full rounded-xl border border-[#14532D]/40 bg-[#FCFDFA] px-3.5 py-2 font-mono text-sm font-semibold uppercase text-[#0F2417] focus:border-[#14532D] focus:outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  value={senderNote}
                  onChange={(e) => setSenderNote(e.target.value)}
                  placeholder="Sender UPI / Bank Name (Optional)"
                  className="w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 py-2 text-xs"
                />
                <label className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#C7D7C0] bg-[#ECF2E8] px-3 py-2 text-xs font-semibold text-[#14532D] hover:bg-[#DCE7D6]">
                  <Upload className="h-3.5 w-3.5" />
                  {proofImageUrl ? 'Screenshot Attached' : 'Upload Payment Screenshot'}
                  <input type="file" accept="image/*" className="hidden" onChange={handleProofUpload} />
                </label>
              </div>

              {depError && (
                <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {depError}
                </p>
              )}

              <button
                type="submit"
                disabled={depSubmitting}
                className="w-full rounded-xl bg-[#0D361E] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#14532D] disabled:opacity-50 transition-colors"
              >
                {depSubmitting ? 'Submitting UTR...' : 'Submit Deposit & UTR for Admin Approval'}
              </button>
            </form>
          )}
        </div>

        {/* Deposit & Withdrawal Status Tracker — Compact Filterable Scrollable List */}
        <div className="lg:col-span-7 space-y-6">
          <div className="rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-[#14532D]" />
                <h3 className="text-base font-semibold text-[#0F2417]">
                  My Deposit (UTR) &amp; Withdrawal List
                </h3>
              </div>
              <div className="flex items-center gap-1 rounded-lg bg-[#DCE7D6] p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setReqTab('deposits')}
                  className={`rounded-md px-2.5 py-1 font-semibold ${
                    reqTab === 'deposits' ? 'bg-[#14532D] text-white' : 'text-[#2E4B38]'
                  }`}
                >
                  Deposits ({depositRequests.length})
                </button>
                <button
                  type="button"
                  onClick={() => setReqTab('withdrawals')}
                  className={`rounded-md px-2.5 py-1 font-semibold ${
                    reqTab === 'withdrawals' ? 'bg-[#14532D] text-white' : 'text-[#2E4B38]'
                  }`}
                >
                  Withdrawals ({withdrawalRequests.length})
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(['all', 'pending', 'approved', 'rejected'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setReqStatusFilter(st)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold capitalize ${
                    reqStatusFilter === st
                      ? 'bg-[#14532D] text-white'
                      : 'bg-[#ECF2E8] text-[#2E4B38] hover:bg-[#DCE7D6]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>

            {reqTab === 'deposits' ? (
              (() => {
                const list = depositRequests.filter((d) =>
                  reqStatusFilter === 'all' ? true : d.status === reqStatusFilter,
                );
                return list.length === 0 ? (
                  <p className="py-5 text-center text-xs text-[#43594A]">
                    No deposit UTR requests found. Use the form on the left to submit a UTR.
                  </p>
                ) : (
                  <div className="max-h-[290px] overflow-y-auto divide-y divide-[#DCE6D6] rounded-xl border border-[#C7D7C0] bg-[#FCFDFA]">
                    {list.map((dep) => (
                      <div key={dep.id} className="flex items-center justify-between gap-2 px-3 py-2 text-xs hover:bg-[#F7FAF3]">
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-[#0F2417]">
                            UTR: <span className="font-mono text-[#14532D]">{dep.utrNumber}</span>{' '}
                            <span className="uppercase text-[10px] text-[#43594A]">({dep.paymentMode})</span>
                          </p>
                          {dep.adminNote && (
                            <p className="truncate text-[10px] text-[#43594A]">{dep.adminNote}</p>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono font-bold text-[#0F2417] tabular-nums">
                            +{formatINR(dep.amount)}
                          </span>
                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-semibold capitalize ${
                              dep.status === 'approved'
                                ? 'bg-emerald-100 text-emerald-800'
                                : dep.status === 'rejected'
                                  ? 'bg-rose-100 text-rose-800'
                                  : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {dep.status === 'pending' ? 'Pending' : dep.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })()
            ) : (
              (() => {
                const list = withdrawalRequests.filter((w) =>
                  reqStatusFilter === 'all' ? true : w.status === reqStatusFilter,
                );
                return list.length === 0 ? (
                  <p className="py-5 text-center text-xs text-[#43594A]">
                    No withdrawal requests found.
                  </p>
                ) : (
                  <div className="max-h-[290px] overflow-y-auto divide-y divide-[#DCE6D6] rounded-xl border border-[#C7D7C0] bg-[#FCFDFA]">
                    {list.map((wd) => (
                      <div key={wd.id} className="flex items-center justify-between gap-2 px-3 py-2 text-xs hover:bg-[#F7FAF3]">
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-[#0F2417]">
                            {wd.payoutMethod === 'upi'
                              ? `UPI: ${wd.upiId}`
                              : `Bank: ${wd.accountNumber} (${wd.ifscCode})`}
                          </p>
                          {(wd.settlementRef || wd.adminNote) && (
                            <p className="truncate text-[10px] text-[#43594A]">
                              {wd.settlementRef ? `Ref: ${wd.settlementRef} · ` : ''}
                              {wd.adminNote}
                            </p>
                          )}
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="font-mono font-bold text-amber-800 tabular-nums">
                            -{formatINR(wd.amount)}
                          </span>
                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-semibold capitalize ${
                              wd.status === 'approved'
                                ? 'bg-emerald-100 text-emerald-800'
                                : wd.status === 'rejected'
                                  ? 'bg-rose-100 text-rose-800'
                                  : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {wd.status === 'approved'
                              ? 'Paid'
                              : wd.status === 'rejected'
                                ? 'Refunded'
                                : 'Pending'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                );
              })()
            )}
          </div>

          <div className="rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] p-6">
            <h3 className="text-base font-semibold text-[#0F2417]">{t(language, 'recentOrders')}</h3>
            {orders.length === 0 ? (
              <p className="mt-4 text-sm text-[#43594A]">
                No clinic bookings or product orders yet. Visit the Clinic &amp; Products tab to book or order.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-[#C7D7C0] text-xs text-[#43594A]">
                      <th className="py-2 font-medium">Reference</th>
                      <th className="py-2 font-medium">Items</th>
                      <th className="py-2 font-medium">Method</th>
                      <th className="py-2 text-right font-medium">Direct Comm.</th>
                      <th className="py-2 text-right font-medium">Amount</th>
                      <th className="py-2 text-right font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DCE6D6]">
                    {orders.map((ord) => (
                      <tr key={ord.id} className="hover:bg-[#E9F0E4]">
                        <td className="py-2.5 font-mono text-xs text-[#2E4B38]">{ord.gatewayRef}</td>
                        <td className="py-2.5 text-xs text-[#0F2417] max-w-[200px] truncate">{ord.summary}</td>
                        <td className="py-2.5 text-xs uppercase text-[#43594A]">{ord.paymentMethod}</td>
                        <td className="py-2.5 text-right font-mono text-xs text-[#166534] tabular-nums">
                          +{formatINR(ord.directCommission)}
                        </td>
                        <td className="py-2.5 text-right font-mono text-xs font-semibold text-[#0F2417] tabular-nums">
                          {formatINR(ord.subtotal)}
                        </td>
                        <td className="py-2.5 text-right">
                          <span
                            className={`inline-block rounded px-2 py-0.5 text-[10.5px] font-bold uppercase ${
                              ord.paymentStatus === 'pending'
                                ? 'bg-amber-100 text-amber-800'
                                : ord.paymentStatus === 'failed' || ord.status === 'cancelled'
                                  ? 'bg-rose-100 text-rose-800'
                                  : 'bg-emerald-100 text-emerald-800'
                            }`}
                          >
                            {ord.paymentStatus === 'pending'
                              ? 'Pending Admin UTR'
                              : ord.paymentStatus === 'failed'
                                ? 'Payment Rejected'
                                : ord.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Commission Ledger */}
      <div className="rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] p-6">
        <h3 className="text-base font-semibold text-[#0F2417]">{t(language, 'commissionLedger')}</h3>
        {commissions.length === 0 ? (
          <p className="mt-3 text-sm text-[#43594A]">
            Commissions, deposits, and payout entries appear here in real time.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-[#C7D7C0] text-xs text-[#43594A]">
                  <th className="py-2 font-medium">Type</th>
                  <th className="py-2 font-medium">Description</th>
                  <th className="py-2 font-medium">Month</th>
                  <th className="py-2 text-right font-medium">Amount (₹)</th>
                  <th className="py-2 text-right font-medium">Settlement</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE6D6]">
                {commissions.map((entry) => {
                  const isDebit =
                    entry.type === 'withdrawal' ||
                    entry.type === 'wallet_order' ||
                    entry.type === 'id_activation';
                  const typeLabel =
                    entry.type === 'wallet_order'
                      ? 'Product Buy'
                      : entry.type === 'id_activation'
                        ? 'ID Active'
                        : entry.type;
                  return (
                    <tr key={entry.id} className="hover:bg-[#E9F0E4]">
                      <td className="py-2.5 text-xs font-medium capitalize text-[#0F2417]">
                        <span className="inline-flex items-center gap-1">
                          {isDebit ? (
                            <ArrowUpRight className="h-3.5 w-3.5 text-amber-600" />
                          ) : (
                            <ArrowDownLeft className="h-3.5 w-3.5 text-[#166534]" />
                          )}
                          {typeLabel}
                        </span>
                      </td>
                      <td className="py-2.5 text-xs text-[#43594A]">{entry.description}</td>
                      <td className="py-2.5 font-mono text-xs text-[#43594A]">{entry.monthKey}</td>
                      <td
                        className={`py-2.5 text-right font-mono text-xs font-semibold tabular-nums ${
                          isDebit ? 'text-amber-700' : 'text-[#166534]'
                        }`}
                      >
                        {isDebit ? '-' : '+'}
                        {formatINR(entry.amount)}
                      </td>
                      <td className="py-2.5 text-right text-xs text-[#43594A] capitalize">
                        {entry.status.replace('_', ' ')}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
