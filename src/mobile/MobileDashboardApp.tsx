import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  GitBranch,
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
  X,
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

const ProgressRing: React.FC<{
  value: number;
  max: number;
  label: string;
  displayValue?: string;
}> = ({ value, max, label, displayValue }) => {
  const pct = Math.min(100, Math.round((value / Math.max(max, 1)) * 100));
  const r = 22;
  const c = 2 * Math.PI * r;
  const offset = c - (pct / 100) * c;

  return (
    <div className="flex items-center gap-3 rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] p-3.5">
      <svg width="56" height="56" viewBox="0 0 56 56" className="shrink-0">
        <circle cx="28" cy="28" r={r} fill="none" stroke="#C7D7C0" strokeWidth="5" />
        <circle
          cx="28"
          cy="28"
          r={r}
          fill="none"
          stroke="#14532D"
          strokeWidth="5"
          strokeDasharray={c}
          strokeDashoffset={offset}
          strokeLinecap="round"
          transform="rotate(-90 28 28)"
        />
        <text
          x="28"
          y="32"
          textAnchor="middle"
          className="fill-[#0F2417] font-mono text-[11px] font-bold"
        >
          {pct}%
        </text>
      </svg>
      <div className="min-w-0">
        <p className="truncate text-[11px] text-[#43594A]">{label}</p>
        <p className="font-mono text-sm font-bold text-[#0F2417] tabular-nums">
          {displayValue ?? formatINR(value)}
        </p>
      </div>
    </div>
  );
};

interface MobileDashboardAppProps {
  onOpenMlmPlan?: () => void;
  onOpenTree?: () => void;
  onOpenFranchise?: () => void;
  onOpenCart?: () => void;
  onOpenShop?: () => void;
}

export const MobileDashboardApp: React.FC<MobileDashboardAppProps> = ({
  onOpenMlmPlan,
  onOpenTree,
  onOpenCart,
  onOpenShop,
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
    logout,
    getReferralLink,
    refreshWorkspace,
    showToast,
  } = useApp();
  const [refreshingTeam, setRefreshingTeam] = useState(false);

  const activeJointPackages = jointCarePackages.filter((p) => p.active !== false);
  const primaryPkg = activeJointPackages[0] || null;
  const primaryPkgPrice = primaryPkg ? Math.round(primaryPkg.priceInr) : 0;

  // Withdrawal sheet state
  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [amount, setAmount] = useState(String(systemConfig.minPayoutAmount));
  const [payoutMethod, setPayoutMethod] = useState<'upi' | 'bank'>('upi');
  const [upiId, setUpiId] = useState('');
  const [accountHolder, setAccountHolder] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [ifscCode, setIfscCode] = useState('');
  const [wdSubmitting, setWdSubmitting] = useState(false);
  const [wdError, setWdError] = useState<string | null>(null);

  // Deposit (UTR) sheet state
  const [depositOpen, setDepositOpen] = useState(false);
  const [depTarget, setDepTarget] = useState<string>(() =>
    profile?.status === 'pending' && primaryPkg ? `item:${primaryPkg.id}` : 'custom',
  );
  const [depQty, setDepQty] = useState<number>(1);
  const [depAmount, setDepAmount] = useState('1000');
  const [depMode, setDepMode] = useState<DepositPaymentMode>('upi');
  const [utrNumber, setUtrNumber] = useState('');
  const [senderNote, setSenderNote] = useState('');
  const [proofImageUrl, setProofImageUrl] = useState('');
  const [depSubmitting, setDepSubmitting] = useState(false);
  const [depError, setDepError] = useState<string | null>(null);
  const [depSubmitted, setDepSubmitted] = useState<{ amount: number; utr: string } | null>(null);
  const syncedDepUidRef = useRef<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    if (syncedDepUidRef.current === `${profile.uid}:${primaryPkg?.id || ''}`) return;
    syncedDepUidRef.current = `${profile.uid}:${primaryPkg?.id || ''}`;
    if (profile.status === 'pending' && primaryPkg) {
      setDepTarget(`item:${primaryPkg.id}`);
    } else {
      setDepTarget('custom');
    }
  }, [profile, primaryPkg]);

  // ID Activation sheet state
  const [activateOpen, setActivateOpen] = useState(false);
  const [lookupInput, setLookupInput] = useState('');
  const [lookedUpPartner, setLookedUpPartner] = useState<WalletPartnerLookup | null>(null);
  const [lookupBusy, setLookupBusy] = useState(false);
  const [actSubmitting, setActSubmitting] = useState(false);
  const [actError, setActError] = useState<string | null>(null);
  const [actSuccessMsg, setActSuccessMsg] = useState<string | null>(null);

  const [copiedType, setCopiedType] = useState<'link' | 'invite' | 'upi' | 'bank' | 'ifsc' | null>(null);
  const [reqTab, setReqTab] = useState<'deposits' | 'withdrawals'>('deposits');
  const [reqFilter, setReqFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');

  if (!authReady) {
    return (
      <div className="p-4 pt-8">
        <div className="rounded-3xl border border-[#C7D7C0] bg-[#F7FAF3] p-6 text-center">
          <p className="text-xs font-medium text-[#43594A]">Restoring your partner workspace...</p>
        </div>
      </div>
    );
  }

  if (!authUser || !profile) {
    return (
      <div className="p-4 pt-8">
        <div className="rounded-3xl border border-[#C7D7C0] bg-[#F7FAF3] p-6 text-center">
          <Wallet className="mx-auto h-8 w-8 text-[#14532D]" />
          <h2 className="mt-3 text-base font-bold text-[#0F2417]">{t(language, 'loginTitle')}</h2>
          <p className="mt-1 text-xs text-[#43594A]">{t(language, 'loginSubtitle')}</p>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => openAuthModal('signup')}
              className="h-12 rounded-2xl bg-[#14532D] text-xs font-semibold text-white active:scale-[0.98]"
            >
              {t(language, 'signUp')}
            </button>
            <button
              type="button"
              onClick={() => openAuthModal('signin')}
              className="h-12 rounded-2xl border border-[#C7D7C0] bg-[#FCFDFA] text-xs font-semibold text-[#14532D] active:scale-[0.98]"
            >
              {t(language, 'signIn')}
            </button>
          </div>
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
  const resolvedDeposit = resolveLockedDepositOption(depositTargetOptions, depTarget, depQty);
  const effectiveDepAmount =
    resolvedDeposit.isLocked && resolvedDeposit.exactAmount !== null
      ? resolvedDeposit.exactAmount
      : Math.round(Number(depAmount) || 0);

  const handleBuyWithWallet = () => {
    if (cartCount > 0 && onOpenCart) {
      onOpenCart();
    } else if (onOpenShop) {
      onOpenShop();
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
        `${res.activatedName} (${res.activatedMemberCode}) Activated · ${formatINR(res.amount)} paid · Ref ${res.gatewayRef}`,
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
        amount: Number(amount),
        payoutMethod,
        upiId,
        accountHolder,
        bankName,
        accountNumber,
        ifscCode,
      });
      setWithdrawOpen(false);
      setUpiId('');
      setAccountHolder('');
      setBankName('');
      setAccountNumber('');
      setIfscCode('');
    } catch (err) {
      setWdError(err instanceof Error ? err.message : 'Unable to request payout.');
    } finally {
      setWdSubmitting(false);
    }
  };

  const handleDeposit = async (e: React.FormEvent) => {
    e.preventDefault();
    setDepError(null);
    setDepSubmitted(null);
    const submitAmount =
      resolvedDeposit.isLocked && resolvedDeposit.exactAmount !== null
        ? resolvedDeposit.exactAmount
        : Math.round(Number(depAmount));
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
        paymentMode: depMode,
        utrNumber,
        senderNote,
        proofImageUrl,
        purchaseLock: resolvedDeposit.purchaseLock,
      });
      setDepSubmitted({ amount: submitAmount, utr: utrNumber.trim().toUpperCase() });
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
      showToast('Screenshot attached.');
    } catch (err) {
      setDepError(err instanceof Error ? err.message : 'Could not attach image.');
    } finally {
      e.target.value = '';
    }
  };

  const referralUrl = getReferralLink(profile.memberCode);

  const handleCopy = async (
    text: string,
    type: 'link' | 'invite' | 'upi' | 'bank' | 'ifsc',
    msg: string,
  ) => {
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedType(type);
      showToast(msg);
      window.setTimeout(() => setCopiedType(null), 2000);
    }
  };

  return (
    <div className="space-y-4 px-4 pt-3 pb-24">
      {/* Pending ID Alert Banner */}
      {profile.status === 'pending' && (
        <div className="rounded-3xl border border-amber-300 bg-[#FFFBEB] p-3.5 text-xs">
          <div className="flex items-start gap-2.5 text-amber-950">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div className="min-w-0 flex-1">
              <p className="font-bold">ID {profile.memberCode} — Pending Activation</p>
              <p className="mt-0.5 text-[11px] text-amber-900">
                Purchase an active Joint Care Package ({primaryPkg ? `${primaryPkg.name} · ${formatINR(primaryPkgPrice)}` : 'Admin-approved package'}) OR get a District Franchise approved by Admin to activate your ID (regular products do not activate your ID).
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setActError(null);
                    setActSuccessMsg(null);
                    setActivateOpen(true);
                  }}
                  className="h-9 rounded-xl bg-[#14532D] px-3 text-[11px] font-bold text-white"
                >
                  {primaryPkg ? `Activate via ${primaryPkg.name}` : 'View Packages'}
                </button>
                {primaryPkg && (
                  <button
                    type="button"
                    onClick={() => {
                      setDepTarget(`item:${primaryPkg.id}`);
                      setDepQty(1);
                      setDepError(null);
                      setDepositOpen(true);
                    }}
                    className="h-9 rounded-xl border border-amber-400 bg-white px-3 text-[11px] font-bold text-amber-950"
                  >
                    + Pay {formatINR(primaryPkgPrice)} UTR
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Wallet Hero Card */}
      <div className="rounded-3xl bg-[#0B311A] p-5 text-white">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <p className="text-xs text-[#B7D2B0]">{t(language, 'walletBalance')}</p>
            <span
              className={`rounded px-1.5 py-0.5 text-[9.5px] font-bold uppercase ${
                profile.status === 'active'
                  ? 'bg-emerald-400/20 text-emerald-200'
                  : 'bg-amber-400/25 text-[#FACC15]'
              }`}
            >
              {profile.status}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs text-[#FACC15]">{profile.memberCode}</span>
            <button
              type="button"
              onClick={() => logout()}
              className="text-[11px] font-medium text-[#D3E3CE] underline-offset-2 hover:underline"
            >
              {t(language, 'signOut')}
            </button>
          </div>
        </div>
        <p className="mt-1 font-mono text-3xl font-bold tabular-nums">
          {formatINR(profile.walletBalance)}
        </p>
        <p className="mt-1 text-xs text-[#D1E3CC]">
          {t(language, 'totalEarned')}: {formatINR(profile.totalEarned)} · {profile.rank} · Directs:{' '}
          {countMemberDirects(profile.uid, genealogyNodes)} · Levels Open:{' '}
          {getOpenLevelsSummary(mlmLevels, countMemberDirects(profile.uid, genealogyNodes)).openCount}/
          {mlmLevels.length}
        </p>

        <div className="mt-4 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              setActError(null);
              setActSuccessMsg(null);
              setActivateOpen(true);
            }}
            className="flex h-11 items-center justify-center gap-1.5 rounded-2xl bg-[#166534] border border-[#22C55E]/40 text-xs font-bold text-white active:scale-[0.98]"
          >
            <UserCheck className="h-3.5 w-3.5 text-[#FACC15]" />
            ID Active
          </button>
          <button
            type="button"
            onClick={() => setWithdrawOpen(true)}
            className="h-11 rounded-2xl bg-[#EAB308] text-xs font-bold text-[#0B311A] active:scale-[0.98]"
          >
            {t(language, 'withdrawIncome')}
          </button>
          <button
            type="button"
            onClick={handleBuyWithWallet}
            className="flex h-10 items-center justify-center gap-1.5 rounded-2xl border border-white/20 bg-white/10 text-[11px] font-bold text-white active:scale-[0.98]"
          >
            <ShoppingBag className="h-3.5 w-3.5 text-[#FACC15]" />
            {cartCount > 0 ? `Pay Bag (${cartCount})` : 'Buy Products'}
          </button>
          <button
            type="button"
            onClick={() => {
              if (profile.status === 'pending' && primaryPkg) {
                setDepTarget(`item:${primaryPkg.id}`);
                setDepQty(1);
              }
              setDepError(null);
              setDepositOpen(true);
            }}
            className="h-10 rounded-2xl border border-white/20 bg-white/10 text-[11px] font-bold text-[#FACC15] active:scale-[0.98]"
          >
            + Deposit (UTR)
          </button>
        </div>
      </div>

      {/* Unilevel Team & Direct Progress Rings */}
      {(() => {
        const directCount = countMemberDirects(profile.uid, genealogyNodes);
        const levelStats = computeRealLevelStats(profile.uid, mlmLevels, genealogyNodes, commissions);
        const totalTeam = levelStats.reduce((sum, l) => sum + l.membersCount, 0);
        const activeTeam = levelStats.reduce((sum, l) => sum + l.activeMembersCount, 0);
        const nonActiveTeam = Math.max(0, totalTeam - activeTeam);
        return (
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 gap-3">
              <ProgressRing
                value={profile.leftSales + profile.rightSales}
                max={Math.max(profile.leftSales + profile.rightSales, 25000)}
                label={t(language, 'leftTeamSales')}
              />
              <ProgressRing
                value={getOpenLevelsSummary(mlmLevels, directCount).openCount}
                max={Math.max(mlmLevels.length, 10)}
                label={t(language, 'rightTeamSales')}
                displayValue={`${directCount} Directs · ${totalTeam} Team`}
              />
            </div>
            <div className="grid grid-cols-3 gap-2 rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] p-2.5 text-center">
              <div className="rounded-xl bg-white py-1.5 px-2">
                <p className="text-[10px] text-[#43594A]">Direct / Team</p>
                <p className="font-mono text-xs font-bold text-[#0F2417] tabular-nums">
                  {directCount} / {totalTeam}
                </p>
              </div>
              <div className="rounded-xl bg-emerald-50 py-1.5 px-2">
                <p className="text-[10px] text-emerald-800">Active IDs</p>
                <p className="font-mono text-xs font-bold text-emerald-800 tabular-nums">{activeTeam}</p>
              </div>
              <div className="rounded-xl bg-amber-50 py-1.5 px-2">
                <p className="text-[10px] text-amber-800">Non-Active IDs</p>
                <p className="font-mono text-xs font-bold text-amber-800 tabular-nums">{nonActiveTeam}</p>
              </div>
            </div>
          </div>
        );
      })()}

      {/* Compact Scrollable Deposit & Withdrawal Request List */}
      {(depositRequests.length > 0 || withdrawalRequests.length > 0) && (
        <section className="rounded-3xl border border-[#C7D7C0] bg-[#F7FAF3] p-4 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[#0F2417]">My Requests List</h3>
            <div className="flex items-center gap-1 rounded-xl bg-[#DCE7D6] p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setReqTab('deposits')}
                className={`rounded-lg px-2 py-1 font-semibold ${
                  reqTab === 'deposits' ? 'bg-[#14532D] text-white' : 'text-[#2E4B38]'
                }`}
              >
                Deposits ({depositRequests.length})
              </button>
              <button
                type="button"
                onClick={() => setReqTab('withdrawals')}
                className={`rounded-lg px-2 py-1 font-semibold ${
                  reqTab === 'withdrawals' ? 'bg-[#14532D] text-white' : 'text-[#2E4B38]'
                }`}
              >
                Withdrawals ({withdrawalRequests.length})
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1 overflow-x-auto">
            {(['all', 'pending', 'approved', 'rejected'] as const).map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setReqFilter(st)}
                className={`shrink-0 rounded-lg px-2.5 py-1 text-[10.5px] font-semibold capitalize ${
                  reqFilter === st ? 'bg-[#14532D] text-white' : 'bg-[#ECF2E8] text-[#2E4B38]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          {reqTab === 'deposits' ? (
            (() => {
              const list = depositRequests.filter((d) =>
                reqFilter === 'all' ? true : d.status === reqFilter,
              );
              return list.length === 0 ? (
                <p className="py-3 text-center text-xs text-[#43594A]">No deposit requests.</p>
              ) : (
                <div className="max-h-[240px] overflow-y-auto divide-y divide-[#DCE6D6] rounded-xl border border-[#C7D7C0] bg-white px-2.5">
                  {list.map((dep) => (
                    <div key={dep.id} className="flex items-center justify-between gap-2 py-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[#0F2417]">
                          UTR <span className="font-mono text-[#14532D]">{dep.utrNumber}</span>
                        </p>
                        <p className="truncate text-[10.5px] text-[#43594A]">
                          {dep.adminNote || `${dep.paymentMode.toUpperCase()} · Pending check`}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-mono text-xs font-bold text-[#166534]">+{formatINR(dep.amount)}</p>
                        <span
                          className={`inline-block rounded px-1.5 py-0.5 text-[9.5px] font-semibold capitalize ${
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
                reqFilter === 'all' ? true : w.status === reqFilter,
              );
              return list.length === 0 ? (
                <p className="py-3 text-center text-xs text-[#43594A]">No withdrawal requests.</p>
              ) : (
                <div className="max-h-[240px] overflow-y-auto divide-y divide-[#DCE6D6] rounded-xl border border-[#C7D7C0] bg-white px-2.5">
                  {list.map((wd) => (
                    <div key={wd.id} className="flex items-center justify-between gap-2 py-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[#0F2417]">
                          {wd.payoutMethod === 'upi' ? wd.upiId : `${wd.accountNumber} (${wd.ifscCode})`}
                        </p>
                        <p className="truncate text-[10.5px] text-[#43594A]">
                          {wd.settlementRef ? `Ref: ${wd.settlementRef}` : wd.adminNote || 'Pending Admin payout'}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-mono text-xs font-bold text-amber-800">-{formatINR(wd.amount)}</p>
                        <span
                          className={`inline-block rounded px-1.5 py-0.5 text-[9.5px] font-semibold capitalize ${
                            wd.status === 'approved'
                              ? 'bg-emerald-100 text-emerald-800'
                              : wd.status === 'rejected'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {wd.status === 'approved' ? 'Paid' : wd.status === 'rejected' ? 'Refunded' : 'Pending'}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              );
            })()
          )}
        </section>
      )}

      {/* Shareable Referral Link Card */}
      <section className="rounded-3xl border border-[#C7D7C0] bg-[#F7FAF3] p-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-[#0F2417]">{t(language, 'referralLinkTitle')}</h3>
          <span className="font-mono text-xs font-bold text-[#14532D]">{profile.memberCode}</span>
        </div>
        <p className="mt-1 text-[11px] text-[#43594A]">
          Share your link to register downline partners and earn direct ₹ commission on every order.
        </p>

        <div className="mt-2.5 truncate rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 py-2 font-mono text-[11px] text-[#14532D]">
          {referralUrl}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => handleCopy(referralUrl, 'link', t(language, 'referralCopied'))}
            className="flex h-11 items-center justify-center gap-1.5 rounded-2xl bg-[#14532D] px-3 text-xs font-semibold text-white active:scale-[0.98]"
          >
            {copiedType === 'link' ? (
              <Check className="h-4 w-4 text-[#FACC15]" />
            ) : (
              <Copy className="h-4 w-4 text-[#FACC15]" />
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
            className="flex h-11 items-center justify-center gap-1.5 rounded-2xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 text-xs font-semibold text-[#0F2417] active:scale-[0.98]"
          >
            {copiedType === 'invite' ? (
              <Check className="h-4 w-4 text-[#14532D]" />
            ) : (
              <MessageSquareShare className="h-4 w-4 text-[#14532D]" />
            )}
            {copiedType === 'invite' ? 'Copied' : 'Invite Text'}
          </button>
        </div>

        {(() => {
          const directReferrals = genealogyNodes.filter(
            (n) => n.sponsorUid === profile.uid && n.uid !== profile.uid,
          );
          const activeDirectCount = directReferrals.filter((n) => n.status === 'active').length;
          const nonActiveDirectCount = directReferrals.length - activeDirectCount;
          return (
            <div className="mt-3 border-t border-[#DCE6D6] pt-3">
              <div className="flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-bold text-[#0F2417]">
                    Direct Referrals ({directReferrals.length})
                  </span>
                  <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-emerald-800">
                    Active: {activeDirectCount}
                  </span>
                  <span className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-amber-900">
                    Non-Active: {nonActiveDirectCount}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-[#43594A]">
                    Sponsor: <strong className="font-mono text-[#14532D]">{profile.sponsorCode || 'Direct'}</strong>
                  </span>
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
                    className="inline-flex items-center gap-1 rounded-lg border border-[#C7D7C0] bg-[#FCFDFA] px-2 py-1 text-[10.5px] font-semibold text-[#14532D] active:scale-[0.97] disabled:opacity-50"
                  >
                    <RefreshCw className={`h-3 w-3 ${refreshingTeam ? 'animate-spin' : ''}`} />
                    {refreshingTeam ? '...' : 'Refresh'}
                  </button>
                </div>
              </div>
              {directReferrals.length === 0 ? (
                <p className="mt-1 text-[11px] text-[#43594A]">
                  Anyone registering with your link opens Signup pre-filled with {profile.memberCode} and joins directly under you.
                </p>
              ) : (
                <div className="mt-2 space-y-1.5">
                  {directReferrals.map((refMember) => {
                    const isActive = refMember.status === 'active';
                    return (
                      <div
                        key={refMember.uid}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[#DCE6D6] bg-[#FCFDFA] px-3 py-2 text-xs"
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
                          <p className="font-mono text-[10px] text-[#14532D]">
                            {refMember.memberCode} · Direct Partner
                          </p>
                        </div>
                        <span className="font-mono text-[11px] font-bold text-[#14532D] shrink-0">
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
      </section>

      <AccountLevelTeamSection compact onOpenMlmPlan={onOpenMlmPlan} />

      <PartnerRegistrationCard compact />

      <AccountEmailCard compact />

      {/* Account Menu: 10-Level MLM Chart & Network Tree */}
      {(onOpenMlmPlan || onOpenTree) && (
        <section className="rounded-3xl border border-[#C7D7C0] bg-[#F7FAF3] px-4 py-2">
          <div className="divide-y divide-[#DCE6D6]">
            {onOpenMlmPlan && (
              <button
                type="button"
                onClick={onOpenMlmPlan}
                className="flex min-h-[58px] w-full items-center justify-between gap-3 py-2 text-left active:opacity-75"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#E9F0E4] text-[#14532D]">
                    <Layers className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-[#0F2417]">{t(language, 'openMlmPlan')}</p>
                    <p className="truncate text-[11px] text-[#43594A]">
                      Full ₹ payout breakdown across Levels 1–10
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-[#43594A]" />
              </button>
            )}

            {onOpenTree && (
              <button
                type="button"
                onClick={onOpenTree}
                className="flex min-h-[58px] w-full items-center justify-between gap-3 py-2 text-left active:opacity-75"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#E9F0E4] text-[#14532D]">
                    <GitBranch className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-[#0F2417]">{t(language, 'genealogyTitle')}</p>
                    <p className="truncate text-[11px] text-[#43594A]">
                      View your real-time downline placement tree
                    </p>
                  </div>
                </div>
                <ChevronRight className="h-4 w-4 shrink-0 text-[#43594A]" />
              </button>
            )}
          </div>
        </section>
      )}

      {/* Commission Ledger Tap List */}
      <section className="rounded-3xl border border-[#C7D7C0] bg-[#F7FAF3] p-4">
        <h3 className="text-sm font-bold text-[#0F2417]">{t(language, 'commissionLedger')}</h3>
        {commissions.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#43594A]">No earnings or deposit entries yet.</p>
        ) : (
          <div className="mt-2 divide-y divide-[#DCE6D6]">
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
                <div key={entry.id} className="flex items-center justify-between py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#E9F0E4]">
                      {isDebit ? (
                        <ArrowUpRight className="h-4 w-4 text-amber-600" />
                      ) : (
                        <ArrowDownLeft className="h-4 w-4 text-[#166534]" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[#0F2417] capitalize">
                        {typeLabel} · {entry.status.replace('_', ' ')}
                      </p>
                      <p className="truncate text-[11px] text-[#43594A]">{entry.description}</p>
                    </div>
                  </div>
                  <span
                    className={`ml-2 shrink-0 font-mono text-xs font-bold tabular-nums ${
                      isDebit ? 'text-amber-700' : 'text-[#166534]'
                    }`}
                  >
                    {isDebit ? '-' : '+'}
                    {formatINR(entry.amount)}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Recent Orders */}
      <section className="rounded-3xl border border-[#C7D7C0] bg-[#F7FAF3] p-4">
        <h3 className="text-sm font-bold text-[#0F2417]">{t(language, 'recentOrders')}</h3>
        {orders.length === 0 ? (
          <p className="py-6 text-center text-xs text-[#43594A]">No orders or bookings yet.</p>
        ) : (
          <div className="mt-2 divide-y divide-[#DCE6D6]">
            {orders.map((ord) => (
              <div key={ord.id} className="flex items-center justify-between py-3">
                <div className="min-w-0">
                  <p className="truncate text-xs font-semibold text-[#0F2417]">{ord.summary}</p>
                  <p className="font-mono text-[11px] text-[#43594A]">
                    {ord.gatewayRef} · Comm: +{formatINR(ord.directCommission)}
                  </p>
                </div>
                <div className="ml-2 shrink-0 text-right">
                  <span className="block font-mono text-xs font-bold text-[#0F2417] tabular-nums">
                    {formatINR(ord.subtotal)}
                  </span>
                  <span
                    className={`mt-0.5 inline-block rounded px-1.5 py-0.5 text-[9.5px] font-bold uppercase ${
                      ord.paymentStatus === 'pending'
                        ? 'bg-amber-100 text-amber-800'
                        : ord.paymentStatus === 'failed' || ord.status === 'cancelled'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {ord.paymentStatus === 'pending' ? 'Pending UTR' : ord.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Deposit (UTR) Bottom Sheet */}
      {depositOpen && (
        <div className="fixed inset-0 z-50 flex items-end bg-[#071F10]/55 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full overflow-y-auto rounded-t-3xl bg-[#F7FAF3] p-5 pb-safe">
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#B9CCB1]" />
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#0F2417]">{t(language, 'depositFunds')}</h3>
              <button
                type="button"
                onClick={() => setDepositOpen(false)}
                aria-label="Close"
                className="flex h-11 w-11 items-center justify-center rounded-full text-[#43594A]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-3 rounded-2xl border border-[#14532D]/25 bg-[#E9F0E4] p-3.5 text-xs space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 font-bold text-[#14532D]">
                  <QrCode className="h-3.5 w-3.5" /> Scan QR or Copy UPI to Pay
                </span>
              </div>

              <div className="flex justify-center">
                <DepositQrCard
                  upiId={companyUpi}
                  accountName={companyAccountName}
                  depositQrUrl={systemConfig.depositQrUrl}
                  amount={effectiveDepAmount}
                  size={140}
                />
              </div>

              <div className="flex items-center justify-between gap-2 rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 py-2">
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
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#14532D] px-3 py-1.5 text-[11px] font-bold text-white"
                >
                  {copiedType === 'upi' ? <Check className="h-3 w-3 text-[#FACC15]" /> : <Copy className="h-3 w-3 text-[#FACC15]" />}
                  {copiedType === 'upi' ? 'Copied' : 'Copy UPI'}
                </button>
              </div>

              <div className="space-y-1 text-[11px] text-[#2E4B38]">
                <p>
                  {companyBankName} ({companyAccountName})
                </p>
                <div className="flex flex-wrap items-center gap-2 font-mono">
                  <span>
                    A/c: <strong className="text-[#0F2417]">{companyAccountNumber}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(companyAccountNumber, 'bank', 'Account Number copied.')}
                    className="rounded border border-[#C7D7C0] bg-white px-2 py-0.5 text-[10px] font-bold text-[#14532D]"
                  >
                    {copiedType === 'bank' ? 'Copied' : 'Copy A/c'}
                  </button>
                  <span>
                    IFSC: <strong className="text-[#0F2417]">{companyIfsc}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(companyIfsc, 'ifsc', 'IFSC code copied.')}
                    className="rounded border border-[#C7D7C0] bg-white px-2 py-0.5 text-[10px] font-bold text-[#14532D]"
                  >
                    {copiedType === 'ifsc' ? 'Copied' : 'Copy IFSC'}
                  </button>
                </div>
              </div>
            </div>

            {depSubmitted && (
              <div className="mt-3 rounded-2xl border border-emerald-300 bg-emerald-50 p-3.5 text-xs text-emerald-950 space-y-2">
                <p className="font-bold text-[#145A1A]">
                  UTR Submitted for Admin Approval!
                </p>
                <p>
                  Amount: <strong className="font-mono">{formatINR(depSubmitted.amount)}</strong> · UTR:{' '}
                  <strong className="font-mono">{depSubmitted.utr}</strong>
                </p>
                <p className="text-[11px] text-[#2E4B38]">
                  Status: <strong>Pending Admin</strong> — visible in Admin Panel under Deposits &amp; Payouts.
                </p>
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setDepSubmitted(null);
                      setDepositOpen(false);
                    }}
                    className="flex-1 h-10 rounded-xl bg-[#14532D] text-xs font-bold text-white"
                  >
                    Done
                  </button>
                  <button
                    type="button"
                    onClick={() => setDepSubmitted(null)}
                    className="h-10 rounded-xl border border-[#C7D7C0] bg-white px-3 text-xs font-semibold text-[#14532D]"
                  >
                    New UTR
                  </button>
                </div>
              </div>
            )}

            <form onSubmit={handleDeposit} className="mt-3 space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-[#2E4B38]">
                  Deposit For (Package / Product / Top-Up)
                </label>
                <div className="mt-1 flex gap-2">
                  <select
                    value={resolvedDeposit.option.value}
                    onChange={(e) => {
                      setDepTarget(e.target.value);
                      setDepQty(1);
                      setDepError(null);
                      setDepSubmitted(null);
                    }}
                    className="h-11 flex-1 rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-2.5 text-xs font-semibold text-[#0F2417]"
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
                      value={depQty}
                      onChange={(e) => setDepQty(Math.max(1, Number(e.target.value)))}
                      className="h-11 w-16 rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-2 font-mono text-xs font-bold text-[#0F2417]"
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

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="flex items-center gap-1 text-[11px] font-semibold text-[#2E4B38]">
                    <span>Amount (₹)</span>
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
                        : depAmount
                    }
                    readOnly={resolvedDeposit.isLocked}
                    aria-readonly={resolvedDeposit.isLocked}
                    onChange={(e) => {
                      if (!resolvedDeposit.isLocked) setDepAmount(e.target.value);
                    }}
                    className={`mt-1 h-11 w-full rounded-xl border px-3 font-mono text-sm font-bold ${
                      resolvedDeposit.isLocked
                        ? 'cursor-not-allowed border-[#145A1A]/45 bg-[#E9F0E4] text-[#145A1A]'
                        : 'border-[#C7D7C0] bg-[#FCFDFA] text-[#0F2417]'
                    }`}
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#2E4B38]">Mode</label>
                  <select
                    value={depMode}
                    onChange={(e) => setDepMode(e.target.value as DepositPaymentMode)}
                    className="mt-1 h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-2.5 text-xs"
                  >
                    <option value="upi">UPI</option>
                    <option value="imps">IMPS</option>
                    <option value="neft">NEFT</option>
                    <option value="bank">Bank Transfer</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[#2E4B38]">
                  {t(language, 'utrNumberLabel')} *
                </label>
                <input
                  type="text"
                  value={utrNumber}
                  onChange={(e) => setUtrNumber(e.target.value.toUpperCase())}
                  placeholder="Enter 12-digit UTR / Ref No."
                  className="mt-1 h-12 w-full rounded-2xl border border-[#14532D]/40 bg-[#FCFDFA] px-4 font-mono text-sm font-bold uppercase text-[#0F2417]"
                  required
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={senderNote}
                  onChange={(e) => setSenderNote(e.target.value)}
                  placeholder="Your UPI / Bank Name (Optional)"
                  className="h-11 flex-1 rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 text-xs"
                />
                <label className="inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-xl border border-[#C7D7C0] bg-[#ECF2E8] px-3 text-xs font-semibold text-[#14532D]">
                  <Upload className="h-4 w-4" />
                  {proofImageUrl ? 'Attached' : 'Photo'}
                  <input type="file" accept="image/*" className="hidden" onChange={handleProofUpload} />
                </label>
              </div>

              {depError && (
                <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700">{depError}</p>
              )}

              <button
                type="submit"
                disabled={depSubmitting}
                className="h-12 w-full rounded-2xl bg-[#14532D] text-sm font-bold text-white active:scale-[0.98]"
              >
                {depSubmitting ? 'Sending UTR...' : 'Submit Deposit & UTR for Approval'}
              </button>
            </form>

            {depositRequests.length > 0 && (
              <div className="mt-4 border-t border-[#DCE6D6] pt-3">
                <p className="text-[11px] font-bold uppercase tracking-wide text-[#2E4B38]">
                  Recent UTR Requests ({depositRequests.length})
                </p>
                <div className="mt-2 divide-y divide-[#DCE6D6] rounded-2xl border border-[#C7D7C0] bg-white">
                  {depositRequests.slice(0, 3).map((dep) => (
                    <div key={dep.id} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                      <div className="min-w-0">
                        <p className="truncate font-mono font-bold text-[#0F2417]">
                          UTR: {dep.utrNumber}
                        </p>
                        <p className="truncate text-[10.5px] text-[#43594A]">
                          {dep.adminNote || 'Sent to Admin for verification'}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-mono font-bold text-[#14532D]">+{formatINR(dep.amount)}</p>
                        <span
                          className={`inline-block rounded px-1.5 py-0.5 text-[9.5px] font-bold uppercase ${
                            dep.status === 'approved'
                              ? 'bg-emerald-100 text-emerald-800'
                              : dep.status === 'rejected'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {dep.status === 'pending' ? 'Pending Admin' : dep.status}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Withdrawal Bottom Sheet */}
      {withdrawOpen && (
        <div className="fixed inset-0 z-50 flex items-end bg-[#071F10]/55 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full overflow-y-auto rounded-t-3xl bg-[#F7FAF3] p-5 pb-safe">
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#B9CCB1]" />
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#0F2417]">{t(language, 'withdrawIncome')}</h3>
              <button
                type="button"
                onClick={() => setWithdrawOpen(false)}
                aria-label="Close"
                className="flex h-11 w-11 items-center justify-center rounded-full text-[#43594A]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleWithdraw} className="mt-3 space-y-3">
              {profile.status !== 'active' && (
                <div className="space-y-2 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                  <p className="font-bold">Withdrawal Locked — Activate Your ID First</p>
                  <p className="text-[11px] text-amber-900">
                    {profile.status === 'suspended'
                      ? 'Your Partner ID is currently suspended. Contact clinic support.'
                      : 'Your Partner ID is Pending Activation. Please activate your own ID first before requesting a withdrawal.'}
                  </p>
                  {profile.status === 'pending' && (
                    <button
                      type="button"
                      onClick={() => {
                        setWithdrawOpen(false);
                        setActError(null);
                        setActSuccessMsg(null);
                        setActivateOpen(true);
                      }}
                      className="h-9 w-full rounded-xl bg-[#14532D] text-xs font-bold text-white active:scale-[0.98]"
                    >
                      Activate My ID Now
                    </button>
                  )}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-[#2E4B38]">
                  {t(language, 'payoutAmount')} (Available: {formatINR(profile.walletBalance)})
                </label>
                <input
                  type="number"
                  min={systemConfig.minPayoutAmount}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="mt-1 h-12 w-full rounded-2xl border border-[#C7D7C0] bg-[#ECF2E8] px-4 font-mono text-base text-[#0F2417] focus:border-[#14532D] focus:bg-[#F7FAF3] focus:outline-none"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPayoutMethod('upi')}
                  className={`h-11 rounded-xl border text-xs font-bold ${
                    payoutMethod === 'upi'
                      ? 'border-[#14532D] bg-[#DCE7D6] text-[#14532D]'
                      : 'border-[#C7D7C0] bg-[#FCFDFA] text-[#43594A]'
                  }`}
                >
                  UPI Transfer
                </button>
                <button
                  type="button"
                  onClick={() => setPayoutMethod('bank')}
                  className={`h-11 rounded-xl border text-xs font-bold ${
                    payoutMethod === 'bank'
                      ? 'border-[#14532D] bg-[#DCE7D6] text-[#14532D]'
                      : 'border-[#C7D7C0] bg-[#FCFDFA] text-[#43594A]'
                  }`}
                >
                  Bank Account
                </button>
              </div>

              {payoutMethod === 'upi' ? (
                <input
                  type="text"
                  value={upiId}
                  onChange={(e) => setUpiId(e.target.value)}
                  placeholder="Enter your UPI ID (e.g. name@okaxis)"
                  className="h-12 w-full rounded-2xl border border-[#C7D7C0] bg-[#FCFDFA] px-4 text-sm"
                  required
                />
              ) : (
                <div className="space-y-2">
                  <input
                    type="text"
                    value={accountHolder}
                    onChange={(e) => setAccountHolder(e.target.value)}
                    placeholder="Account Holder Full Name"
                    className="h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 text-sm"
                    required
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      placeholder="Bank Name"
                      className="h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 text-xs"
                    />
                    <input
                      type="text"
                      value={ifscCode}
                      onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
                      placeholder="IFSC Code"
                      className="h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 font-mono text-xs uppercase"
                      required
                    />
                  </div>
                  <input
                    type="text"
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value)}
                    placeholder="Bank Account Number"
                    className="h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 font-mono text-sm"
                    required
                  />
                </div>
              )}

              {wdError && (
                <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700">{wdError}</p>
              )}
              <button
                type="submit"
                disabled={
                  wdSubmitting ||
                  profile.status !== 'active' ||
                  profile.walletBalance < systemConfig.minPayoutAmount
                }
                className="h-12 w-full rounded-2xl bg-[#14532D] text-sm font-semibold text-white active:scale-[0.98] disabled:opacity-50"
              >
                {profile.status !== 'active'
                  ? 'Activate Your ID to Withdraw'
                  : wdSubmitting
                    ? 'Submitting...'
                    : t(language, 'requestPayout')}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ID Activation Bottom Sheet */}
      {activateOpen && (
        <div className="fixed inset-0 z-50 flex items-end bg-[#071F10]/55 backdrop-blur-xs">
          <div className="max-h-[90vh] w-full overflow-y-auto rounded-t-3xl bg-[#F7FAF3] p-5 pb-safe space-y-3">
            <div className="mx-auto mb-1 h-1.5 w-10 rounded-full bg-[#B9CCB1]" />
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <UserCheck className="h-5 w-5 text-[#14532D]" />
                <h3 className="text-base font-bold text-[#0F2417]">Activate ID via Wallet</h3>
              </div>
              <button
                type="button"
                onClick={() => setActivateOpen(false)}
                aria-label="Close"
                className="flex h-11 w-11 items-center justify-center rounded-full text-[#43594A]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="rounded-2xl border border-[#C7D7C0] bg-[#ECF2E8] p-3.5 text-xs space-y-1">
              <div className="flex justify-between">
                <span className="text-[#2E4B38]">Available Wallet</span>
                <span className="font-mono font-bold text-[#0F2417]">{formatINR(profile.walletBalance)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#2E4B38]">Active Joining Package</span>
                <span className="font-mono font-bold text-[#14532D]">
                  {primaryPkg ? `${primaryPkg.name} · ${formatINR(primaryPkgPrice)}` : 'None Active'}
                </span>
              </div>
            </div>

            {profile.status === 'pending' && (
              <div className="rounded-2xl border border-amber-300 bg-[#FFFBEB] p-3.5 text-xs space-y-2.5">
                <div>
                  <p className="font-bold text-amber-950">
                    Your ID ({profile.memberCode}) Activates Upon Active Package Purchase &amp; Admin Approval
                  </p>
                  <p className="mt-0.5 text-[11px] text-amber-900">
                    Select an Admin-active package below (regular products do not activate IDs).
                  </p>
                </div>
                {activeJointPackages.length === 0 ? (
                  <p className="rounded-xl border border-amber-200 bg-white px-3 py-2 text-[11px] text-amber-900">
                    No packages are active right now. Admin can activate packages from the Admin panel.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {activeJointPackages.map((pkg) => {
                      const pkgPrice = Math.round(pkg.priceInr);
                      const canBuyWallet = profile.walletBalance >= pkgPrice;
                      return (
                        <div
                          key={pkg.id}
                          className="rounded-xl border border-[#C7D7C0] bg-white p-3 space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <p className="font-bold text-[#0F2417]">{pkg.name} — {pkg.includes}</p>
                              <p className="text-[11px] text-[#43594A]">Kit lasts {pkg.kitLasts}</p>
                            </div>
                            <span className="font-mono text-sm font-bold text-[#14532D] shrink-0">
                              {formatINR(pkgPrice)}
                            </span>
                          </div>
                          <div className="grid grid-cols-1 gap-1.5">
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
                                    `${pkg.name} purchased via Wallet · ID ${profile.memberCode} Active · Ref ${ord.gatewayRef}`,
                                  );
                                } catch (err) {
                                  setActError(err instanceof Error ? err.message : 'Unable to purchase package.');
                                } finally {
                                  setActSubmitting(false);
                                }
                              }}
                              className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[#14532D] text-[11px] font-bold text-white disabled:opacity-50"
                            >
                              <UserCheck className="h-3.5 w-3.5 text-[#FACC15]" />
                              {canBuyWallet
                                ? `Buy via Wallet & Activate (${formatINR(pkgPrice)})`
                                : `Need ${formatINR(pkgPrice)} Wallet`}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setActivateOpen(false);
                                setDepTarget(`item:${pkg.id}`);
                                setDepQty(1);
                                setDepError(null);
                                setDepositOpen(true);
                              }}
                              className="flex h-10 w-full items-center justify-center rounded-xl border border-[#14532D] bg-[#ECF2E8] text-[11px] font-bold text-[#14532D]"
                            >
                              Pay {formatINR(pkgPrice)} via QR / UTR (Admin Approves)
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
              <label className="block text-[11px] font-semibold text-[#2E4B38]">
                Activate Any Partner ID (Partner Code or Mobile)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={lookupInput}
                  onChange={(e) => setLookupInput(e.target.value.toUpperCase())}
                  placeholder="RAHUL-482 or 9876543210"
                  className="h-11 flex-1 rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 font-mono text-xs uppercase text-[#0F2417]"
                />
                <button
                  type="submit"
                  disabled={lookupBusy}
                  className="inline-flex h-11 items-center gap-1 rounded-xl border border-[#14532D] bg-[#ECF2E8] px-4 text-xs font-bold text-[#14532D] disabled:opacity-50"
                >
                  <Search className="h-3.5 w-3.5" />
                  {lookupBusy ? '...' : 'Find'}
                </button>
              </div>
            </form>

            {lookedUpPartner && (
              <div className="rounded-2xl border border-[#14532D]/30 bg-[#FCFDFA] p-3.5 text-xs space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-bold text-[#0F2417]">{lookedUpPartner.displayName}</p>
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
                    className="h-11 w-full rounded-xl bg-[#14532D] text-xs font-bold text-white disabled:opacity-50"
                  >
                    {actSubmitting
                      ? 'Activating...'
                      : `Pay ${formatINR(activationFee)} from Wallet & Activate`}
                  </button>
                ) : (
                  <p className="text-[11px] text-[#166534]">
                    Partner ID is already {lookedUpPartner.status}.
                  </p>
                )}
              </div>
            )}

            {pendingTeamNodes.length > 0 && (
              <div className="space-y-1.5 border-t border-[#DCE6D6] pt-2.5">
                <p className="text-[11px] font-bold text-[#2E4B38]">
                  Pending Team IDs ({pendingTeamNodes.length})
                </p>
                <div className="max-h-40 space-y-1.5 overflow-y-auto">
                  {pendingTeamNodes.slice(0, 6).map((node) => (
                    <div
                      key={node.uid}
                      className="flex items-center justify-between gap-2 rounded-xl border border-[#DCE6D6] bg-[#FCFDFA] px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-[#0F2417]">{node.displayName}</p>
                        <p className="font-mono text-[10.5px] text-[#43594A]">{node.memberCode} · Pending</p>
                      </div>
                      <button
                        type="button"
                        disabled={actSubmitting || profile.walletBalance < activationFee}
                        onClick={() => void handleActivateId({ targetUid: node.uid })}
                        className="h-9 shrink-0 rounded-xl bg-[#14532D] px-3 text-[11px] font-bold text-white disabled:opacity-50"
                      >
                        Activate {formatINR(activationFee)}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {primaryPkg && profile.walletBalance < primaryPkgPrice && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
                <span>Pay {formatINR(primaryPkgPrice)} via QR &amp; UTR for {primaryPkg.name}.</span>
                <button
                  type="button"
                  onClick={() => {
                    setActivateOpen(false);
                    setDepTarget(`item:${primaryPkg.id}`);
                    setDepQty(1);
                    setDepError(null);
                    setDepositOpen(true);
                  }}
                  className="font-bold text-[#14532D] underline"
                >
                  Deposit UTR
                </button>
              </div>
            )}

            {actSuccessMsg && (
              <p className="flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>{actSuccessMsg}</span>
              </p>
            )}
            {actError && (
              <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700">{actError}</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
