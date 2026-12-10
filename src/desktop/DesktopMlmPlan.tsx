import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Check,
  Copy,
  Eye,
  Layers,
  MessageSquareShare,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useApp } from '../core/AppContext';
import { buildReferralInviteText, copyToClipboard } from '../core/clipboard';
import { formatFranchisePayoutDate } from '../core/franchisePayoutUtils';
import { formatINR, t } from '../core/i18n';
import {
  computeRealLevelStats,
  countMemberDirects,
  getOpenLevelsSummary,
  isLevelUnlockedForDirects,
} from '../core/mlmUnlockRules';

interface DesktopMlmPlanProps {
  onBackToAccount: () => void;
  onOpenCart?: () => void;
}

export const DesktopMlmPlan: React.FC<DesktopMlmPlanProps> = ({ onBackToAccount }) => {
  const {
    authUser,
    profile,
    systemConfig,
    mlmLevels,
    genealogyNodes,
    commissions,
    rankRewards,
    language,
    getReferralLink,
    showToast,
    openAuthModal,
  } = useApp();

  const [copiedType, setCopiedType] = useState<'link' | 'invite' | null>(null);
  const [detailLevel, setDetailLevel] = useState<number | null>(null);
  const [memberFilter, setMemberFilter] = useState<'all' | 'active' | 'non_active'>('all');

  const referralCode = profile?.memberCode || '';
  const referralUrl = getReferralLink(referralCode);
  const myDirectCount = useMemo(
    () => countMemberDirects(profile?.uid, genealogyNodes),
    [genealogyNodes, profile?.uid],
  );
  const openSummary = useMemo(
    () => getOpenLevelsSummary(mlmLevels, myDirectCount),
    [mlmLevels, myDirectCount],
  );

  const realLevels = useMemo(
    () => computeRealLevelStats(profile?.uid, mlmLevels, genealogyNodes, commissions),
    [commissions, genealogyNodes, mlmLevels, profile?.uid],
  );

  const selectedLevelDetail = useMemo(
    () => realLevels.find((r) => r.level === detailLevel) || null,
    [realLevels, detailLevel],
  );

  const activeRanks = useMemo(
    () => rankRewards.filter((r) => r.active !== false),
    [rankRewards],
  );

  const totalRealIncome = useMemo(
    () => realLevels.reduce((sum, row) => sum + row.earnedInr, 0),
    [realLevels],
  );

  const totalTeamMembers = useMemo(
    () => realLevels.reduce((sum, row) => sum + row.membersCount, 0),
    [realLevels],
  );

  const totalActiveMembers = useMemo(
    () => realLevels.reduce((sum, row) => sum + row.activeMembersCount, 0),
    [realLevels],
  );

  const totalNonActiveMembers = totalTeamMembers - totalActiveMembers;

  const totalTeamSales = useMemo(
    () => realLevels.reduce((sum, row) => sum + row.levelSales, 0),
    [realLevels],
  );

  const handleCopyLink = async () => {
    const ok = await copyToClipboard(referralUrl);
    if (ok) {
      setCopiedType('link');
      showToast(t(language, 'referralCopied'));
      window.setTimeout(() => setCopiedType(null), 2000);
    }
  };

  const handleCopyInvite = async () => {
    const msg = buildReferralInviteText(referralCode, referralUrl);
    const ok = await copyToClipboard(msg);
    if (ok) {
      setCopiedType('invite');
      showToast('Invite message with referral link copied.');
      window.setTimeout(() => setCopiedType(null), 2000);
    }
  };

  return (
    <div className="space-y-8">
      {/* Top Action Bar & Title */}
      <div className="flex flex-col gap-4 border-b border-[#C7D7C0] pb-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <button
            type="button"
            onClick={onBackToAccount}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#145A1A] hover:underline underline-offset-4"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            {t(language, 'backToAccount')}
          </button>
          <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-[#0F2417]">
            {t(language, 'tenLevelChartTitle')}
          </h1>
          <p className="mt-1 text-sm text-[#43594A]">
            100% Unilevel plan with unlimited direct referrals — earn transparent Rupee (₹) commissions across 10 levels on physiotherapy sessions and Ayurvedic wellness products.
          </p>
        </div>

        <div className="flex items-center gap-4 text-xs text-[#43594A]">
          <div>
            <span className="block">Level 1 Direct Rate</span>
            <span className="font-mono text-base font-bold text-[#145A1A] tabular-nums">
              {systemConfig.directRatePct}%
            </span>
          </div>
          <div className="h-8 w-px bg-[#C7D7C0]" />
          <div>
            <span className="block">Self Clinic Cashback</span>
            <span className="font-mono text-base font-bold text-[#0F2417] tabular-nums">
              {systemConfig.clinicCashbackPct}%
            </span>
          </div>
          <div className="h-8 w-px bg-[#C7D7C0]" />
          <div>
            <span className="block">Min Bank/UPI Payout</span>
            <span className="font-mono text-base font-bold text-[#0F2417] tabular-nums">
              {formatINR(systemConfig.minPayoutAmount)}
            </span>
          </div>
        </div>
      </div>

      {/* Personal Shareable Referral Link Section */}
      <section className="rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-semibold text-[#0F2417]">{t(language, 'referralLinkTitle')}</h2>
            <p className="mt-1 text-xs text-[#43594A]">
              {authUser && profile
                ? `Share this link with friends or clinic patients. Anyone joining with your link automatically connects under Partner ID ${profile.memberCode}.`
                : 'Sign in or create an account to activate your personal Partner ID and referral link.'}
            </p>
            {referralCode && (
              <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                <div className="flex-1 truncate rounded-lg border border-[#C7D7C0] bg-[#FCFDFA] px-3.5 py-2.5 font-mono text-xs text-[#145A1A]">
                  {referralUrl}
                </div>
                <span className="font-mono text-xs font-semibold text-[#0F2417] whitespace-nowrap shrink-0">
                  Code: {referralCode}
                </span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {referralCode && (
              <>
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#145A1A] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#0E4413] transition-colors whitespace-nowrap shrink-0"
                >
                  {copiedType === 'link' ? <Check className="h-4 w-4 text-[#FACC15]" /> : <Copy className="h-4 w-4 text-[#FACC15]" />}
                  {copiedType === 'link' ? 'Copied Link' : t(language, 'copyReferralLink')}
                </button>

                <button
                  type="button"
                  onClick={handleCopyInvite}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-4 py-2.5 text-xs font-semibold text-[#0F2417] hover:bg-[#E9F0E4] transition-colors whitespace-nowrap shrink-0"
                >
                  {copiedType === 'invite' ? <Check className="h-4 w-4 text-[#145A1A]" /> : <MessageSquareShare className="h-4 w-4 text-[#145A1A]" />}
                  {copiedType === 'invite' ? 'Copied Invite' : t(language, 'copyInviteText')}
                </button>
              </>
            )}

            {!authUser && (
              <>
                <button
                  type="button"
                  onClick={() => openAuthModal('signup')}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#0A3D12] px-4 py-2.5 text-xs font-semibold text-[#FACC15] hover:bg-[#145A1A] transition-colors whitespace-nowrap shrink-0"
                >
                  <ShieldCheck className="h-4 w-4" />
                  {t(language, 'signUp')}
                </button>
                <button
                  type="button"
                  onClick={() => openAuthModal('signin')}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-4 py-2.5 text-xs font-semibold text-[#0F2417] hover:bg-[#E9F0E4] transition-colors whitespace-nowrap shrink-0"
                >
                  {t(language, 'signIn')}
                </button>
              </>
            )}
          </div>
        </div>
      </section>

      {/* How the Sandhya Herbs Direct Rupee MLM Works */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-4">
        <div className="rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] p-5">
          <p className="font-mono text-xs font-semibold text-[#145A1A]">01. Join Free</p>
          <h3 className="mt-1.5 text-sm font-semibold text-[#0F2417]">Get Your KC Partner Code</h3>
          <p className="mt-1 text-xs leading-relaxed text-[#43594A]">
            Register to receive your unique Partner ID and instant referral link.
          </p>
        </div>
        <div className="rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] p-5">
          <p className="font-mono text-xs font-semibold text-[#145A1A]">02. Share &amp; Refer</p>
          <h3 className="mt-1.5 text-sm font-semibold text-[#0F2417]">Invite Patients &amp; Buyers</h3>
          <p className="mt-1 text-xs leading-relaxed text-[#43594A]">
            Refer people who need physiotherapy sessions, Joint Care Kits, Relief Oil, or Gond Siyaah Row.
          </p>
        </div>
        <div className="rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] p-5">
          <p className="font-mono text-xs font-semibold text-[#145A1A]">03. Direct ₹ Earnings</p>
          <h3 className="mt-1.5 text-sm font-semibold text-[#0F2417]">Earn Up to 10 Levels</h3>
          <p className="mt-1 text-xs leading-relaxed text-[#43594A]">
            Every verified ₹ order pays direct Rupee commission across levels 1 to 10—zero complex formulas.
          </p>
        </div>
        <div className="rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] p-5">
          <p className="font-mono text-xs font-semibold text-[#145A1A]">04. Withdraw ₹</p>
          <h3 className="mt-1.5 text-sm font-semibold text-[#0F2417]">Bank / UPI Settlement</h3>
          <p className="mt-1 text-xs leading-relaxed text-[#43594A]">
            Request withdrawal anytime starting at ₹{systemConfig.minPayoutAmount} directly from your account wallet.
          </p>
        </div>
      </section>

      {/* Real 10-Level Income Chart */}
      <section className="rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] p-6">
        <div className="flex flex-col gap-4 border-b border-[#DCE6D6] pb-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2 text-[#0F2417]">
              <Layers className="h-4 w-4 text-[#145A1A]" />
              <h2 className="text-base font-semibold">10-Level Real Income &amp; Team Ledger</h2>
            </div>
            <p className="mt-1 text-xs text-[#43594A]">
              Live breakdown of your actual registered team members, verified level sales, and real Rupee (₹) commission credited across Levels 1 to 10.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <div className="rounded-lg border border-[#C7D7C0] bg-[#E9F0E4] px-3.5 py-2">
              <span className="block text-[10px] text-[#43594A]">Team (L1–L10)</span>
              <span className="font-mono text-sm font-bold text-[#0F2417] tabular-nums">
                {totalTeamMembers.toLocaleString('en-IN')} members
              </span>
              <span className="block text-[10px] font-semibold text-[#2E4B38] tabular-nums">
                {totalActiveMembers} Active · {totalNonActiveMembers} Non-Active
              </span>
            </div>
            <div className="rounded-lg border border-[#C7D7C0] bg-[#E9F0E4] px-3.5 py-2">
              <span className="block text-[10px] text-[#43594A]">Total Real Level Income</span>
              <span className="font-mono text-sm font-bold text-[#145A1A] tabular-nums">
                {formatINR(totalRealIncome)}
              </span>
            </div>
          </div>
        </div>

        {authUser && profile && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#C7D7C0] bg-[#EBF4E4] px-4 py-2.5 text-xs">
            <span className="font-semibold text-[#0F2417]">
              {language === 'hi'
                ? `आपके कुल Direct: ${myDirectCount} · खुले हुए लेवल: ${openSummary.openCount}/${mlmLevels.length}`
                : `Your Direct Referrals: ${myDirectCount} · Levels Open: ${openSummary.openCount}/${mlmLevels.length}`}
            </span>
            <span className="text-[#145A1A] font-medium">
              {openSummary.nextRequiredDirects !== null
                ? language === 'hi'
                  ? `अगले लेवल के लिए कुल ${openSummary.nextRequiredDirects} Direct पूरे करें`
                  : `Reach ${openSummary.nextRequiredDirects} total Directs to unlock next level`
                : language === 'hi'
                  ? 'आपके सभी 10 लेवल खुले हैं!'
                  : 'All 10 levels unlocked!'}
            </span>
          </div>
        )}

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#C7D7C0] text-xs text-[#43594A]">
                <th className="py-2.5 font-medium">Level</th>
                <th className="py-2.5 font-medium">Partner Tier</th>
                <th className="py-2.5 text-right font-medium">Commission Rate</th>
                <th className="py-2.5 text-right font-medium">Team Members</th>
                <th className="py-2.5 text-right font-medium">Level Sales (₹)</th>
                <th className="py-2.5 text-right font-medium">Real Income (₹)</th>
                <th className="py-2.5 pl-6 font-medium">Directs Needed &amp; Status</th>
                <th className="py-2.5 pl-4 text-right font-medium">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE6D6]">
              {realLevels.map((row) => {
                const reqDirects = Math.max(0, Number(row.requiredDirects ?? 0));
                const isOpen = authUser ? isLevelUnlockedForDirects(row, myDirectCount) : reqDirects === 0;
                return (
                  <tr key={row.level} className="hover:bg-[#E9F0E4]">
                    <td className="py-3 font-mono text-xs font-bold text-[#145A1A] tabular-nums">
                      Level {row.level}
                    </td>
                    <td className="py-3 text-xs font-medium text-[#0F2417]">
                      {language === 'hi' ? row.tierLabelHi : row.tierLabel}
                    </td>
                    <td className="py-3 text-right font-mono text-xs text-[#2E4B38] tabular-nums">
                      {row.commissionRatePct}%
                    </td>
                    <td className="py-3 text-right font-mono text-xs text-[#0F2417] tabular-nums">
                      <div>
                        <span className="font-bold">{row.membersCount.toLocaleString('en-IN')}</span>
                        <div className="mt-0.5 flex justify-end gap-1 text-[10px]">
                          <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-bold text-emerald-800">
                            A:{row.activeMembersCount}
                          </span>
                          <span className="rounded bg-amber-100 px-1.5 py-0.5 font-bold text-amber-900">
                            NA:{row.nonActiveMembersCount}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 text-right font-mono text-xs text-[#43594A] tabular-nums">
                      {formatINR(row.levelSales)}
                    </td>
                    <td className="py-3 text-right font-mono text-xs font-bold text-[#166534] tabular-nums">
                      {formatINR(row.earnedInr)}
                    </td>
                    <td className="py-3 pl-6 text-xs text-[#43594A]">
                      <div className="flex flex-wrap items-center gap-2">
                        <span>{language === 'hi' ? row.unlockRequirementHi : row.unlockRequirement}</span>
                        {authUser && (
                          <span
                            className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${
                              isOpen ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {isOpen ? 'OPEN' : `Need ${Math.max(0, reqDirects - myDirectCount)} more`}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 pl-4 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setMemberFilter('all');
                          setDetailLevel(row.level);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#145A1A]/30 bg-[#FCFDFA] px-2.5 py-1 text-[11px] font-semibold text-[#145A1A] hover:bg-[#145A1A] hover:text-white transition-colors whitespace-nowrap"
                      >
                        <Eye className="h-3 w-3" />
                        {language === 'hi' ? 'विवरण देखें' : 'View Detail'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-[#C7D7C0] bg-[#E9F0E4]/75 font-semibold">
                <td colSpan={3} className="py-3 pl-2 text-xs text-[#0F2417]">
                  Total 10-Level Actual Summary
                </td>
                <td className="py-3 text-right font-mono text-xs text-[#0F2417] tabular-nums">
                  <span>{totalTeamMembers.toLocaleString('en-IN')} members</span>
                  <span className="block text-[10px] font-bold text-[#2E4B38]">
                    {totalActiveMembers} Active · {totalNonActiveMembers} Non-Active
                  </span>
                </td>
                <td className="py-3 text-right font-mono text-xs text-[#0F2417] tabular-nums">
                  {formatINR(totalTeamSales)}
                </td>
                <td className="py-3 text-right font-mono text-sm font-bold text-[#145A1A] tabular-nums">
                  {formatINR(totalRealIncome)}
                </td>
                <td colSpan={2} className="py-3 pl-6 text-xs text-[#43594A]">
                  Verified ₹ commission ledger
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {/* Rank Allowance & Royalty Section (Live Admin Controlled) */}
      <section className="rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-[#0F2417]">
            <Award className="h-4 w-4 text-[#145A1A]" />
            <h2 className="font-display text-lg font-bold tracking-tight">
              Rank allowance and royalty
            </h2>
          </div>
          <span className="text-xs font-medium text-[#43594A]">
            Live rates controlled by Admin
          </span>
        </div>

        <div className="mt-4 overflow-x-auto rounded-xl border border-[#C7D7C0] bg-[#FCFDFA]">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="bg-[#1B4326] text-xs text-white">
                <th className="px-4 py-3 font-semibold">Level</th>
                <th className="px-4 py-3 font-semibold">Rank</th>
                <th className="px-4 py-3 text-center font-semibold">
                  Monthly allowance ({activeRanks[0]?.allowanceMonths ? `for ${activeRanks[0].allowanceMonths} months` : 'for 6 months'})
                </th>
                <th className="px-4 py-3 text-center font-semibold">
                  Royalty (% of company turnover)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE6D6]">
              {activeRanks.map((rk, idx) => {
                const royalty = Number(rk.royaltyPct ?? 0);
                const levelText = rk.levelLabel?.trim() || `Level ${rk.order}`;
                const months = Math.max(1, Number(rk.allowanceMonths ?? 6));
                const showMonthsNote =
                  activeRanks[0]?.allowanceMonths && months !== activeRanks[0].allowanceMonths;
                return (
                  <tr
                    key={rk.id}
                    className={idx % 2 === 0 ? 'bg-[#F8F6EE] hover:bg-[#ECF3E6]' : 'bg-[#FCFDFA] hover:bg-[#ECF3E6]'}
                  >
                    <td className="px-4 py-3 text-xs font-medium text-[#0F2417] whitespace-nowrap">
                      {levelText}
                    </td>
                    <td className="px-4 py-3 text-xs font-bold text-[#0F2417]">
                      {rk.rankName}
                      {rk.minDirectReferrals > 0 || rk.minTeamSales > 0 ? (
                        <span className="ml-2 font-normal text-[11px] text-[#43594A]">
                          {rk.minDirectReferrals > 0 ? `(${rk.minDirectReferrals} directs` : '('}
                          {rk.minTeamSales > 0
                            ? `${rk.minDirectReferrals > 0 ? ' · ' : ''}${formatINR(rk.minTeamSales)} sales)`
                            : ')'}
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-center font-mono text-xs font-bold text-[#C2410C] tabular-nums">
                      {formatINR(rk.rewardBonusInr)}
                      {showMonthsNote ? (
                        <span className="ml-1 font-sans text-[10px] font-normal text-[#43594A]">
                          / {months}m
                        </span>
                      ) : null}
                    </td>
                    <td className="px-4 py-3 text-center font-mono text-xs font-semibold text-[#0F2417] tabular-nums">
                      {royalty > 0 ? `${royalty}%` : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <p className="mt-3 text-center text-xs italic text-[#43594A]">
          Rank qualification, MFA and royalty are as per company policy and the agreement.
        </p>
      </section>

      {/* Level Payout Details Modal */}
      {selectedLevelDetail && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Level ${selectedLevelDetail.level} Income Details`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-3xl overflow-hidden rounded-3xl border border-[#C7D7C0] bg-[#FCFDFA] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#DCE5D5] bg-[#0A3D12] px-6 py-4 text-white">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#FACC15]">
                  Level {selectedLevelDetail.level} · {selectedLevelDetail.commissionRatePct}% Rate
                </p>
                <h3 className="font-display text-lg font-bold">
                  {language === 'hi' ? selectedLevelDetail.tierLabelHi : selectedLevelDetail.tierLabel}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDetailLevel(null)}
                aria-label="Close level details"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-white hover:bg-white/25"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[75vh] overflow-y-auto p-6 space-y-5">
              <div className="grid gap-3 rounded-2xl border border-[#DCE5D5] bg-[#F3F8EE] p-4 sm:grid-cols-4">
                <div>
                  <p className="text-[11px] font-semibold text-[#4B5563]">Commission Rate</p>
                  <p className="font-mono text-lg font-bold text-[#145A1A] tabular-nums">
                    {selectedLevelDetail.commissionRatePct}%
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-emerald-800">Active Users</p>
                  <p className="font-mono text-lg font-bold text-emerald-700 tabular-nums">
                    {selectedLevelDetail.activeMembersCount}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-amber-900">Non-Active Users</p>
                  <p className="font-mono text-lg font-bold text-amber-700 tabular-nums">
                    {selectedLevelDetail.nonActiveMembersCount}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-[#4B5563]">Real Level {selectedLevelDetail.level} Income</p>
                  <p className="font-mono text-lg font-bold text-[#15803D] tabular-nums">
                    {formatINR(selectedLevelDetail.earnedInr)}
                  </p>
                </div>
              </div>

              {!authUser ? (
                <div className="rounded-2xl border border-[#DCE5D5] bg-[#F7FAF3] p-6 text-center space-y-3">
                  <p className="text-sm font-semibold text-[#111827]">
                    Sign in to view which Partner ID generated your Level {selectedLevelDetail.level} commissions.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setDetailLevel(null);
                      openAuthModal('signin');
                    }}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#145A1A] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#0E4413]"
                  >
                    Sign In
                  </button>
                </div>
              ) : (
                <>
                  <div className="space-y-2">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#145A1A]">
                      Commission Received From Partner IDs ({selectedLevelDetail.payouts.length})
                    </h4>
                    {selectedLevelDetail.payouts.length === 0 ? (
                      <div className="rounded-2xl border border-[#DCE5D5] bg-[#F7FAF3] p-5 text-center">
                        <p className="text-xs font-semibold text-[#111827]">
                          No commission credited at Level {selectedLevelDetail.level} yet.
                        </p>
                        <p className="mt-1 text-[11px] text-[#4B5563]">
                          When a partner at Level {selectedLevelDetail.level} places a product order or activates an ID, their Partner ID and your credited ₹ income appear here.
                        </p>
                      </div>
                    ) : (
                      <div className="overflow-x-auto rounded-2xl border border-[#DCE5D5]">
                        <table className="w-full text-left text-xs">
                          <thead>
                            <tr className="border-b border-[#DCE5D5] bg-[#F3F8EE] text-[#145A1A]">
                              <th className="px-4 py-2.5 font-bold">Partner ID</th>
                              <th className="px-4 py-2.5 font-bold">Partner Name</th>
                              <th className="px-4 py-2.5 font-bold">Activity / Order</th>
                              <th className="px-4 py-2.5 text-right font-bold">Your Income</th>
                              <th className="px-4 py-2.5 text-right font-bold">Date</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-[#E6EBE1]">
                            {selectedLevelDetail.payouts.map((p) => (
                              <tr key={p.id} className="hover:bg-[#F7FAF3]">
                                <td className="px-4 py-2.5 font-mono font-bold text-[#145A1A]">
                                  {p.sourceMemberCode}
                                </td>
                                <td className="px-4 py-2.5 font-medium text-[#111827]">
                                  {p.sourceMemberName}
                                </td>
                                <td className="px-4 py-2.5 text-[#4B5563]">{p.description}</td>
                                <td className="px-4 py-2.5 text-right font-mono font-bold text-[#15803D] tabular-nums">
                                  +{formatINR(p.amount)}
                                </td>
                                <td className="px-4 py-2.5 text-right text-[11px] text-[#4B5563]">
                                  {formatFranchisePayoutDate(p.createdAt)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {selectedLevelDetail.members.length > 0 && (() => {
                    const filteredMembers =
                      memberFilter === 'active'
                        ? selectedLevelDetail.members.filter((m) => m.status === 'active')
                        : memberFilter === 'non_active'
                          ? selectedLevelDetail.members.filter((m) => m.status !== 'active')
                          : selectedLevelDetail.members;
                    return (
                      <div className="space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h4 className="text-xs font-bold uppercase tracking-wider text-[#145A1A]">
                            Registered Team IDs at Level {selectedLevelDetail.level} ({selectedLevelDetail.members.length})
                          </h4>
                          <div className="inline-flex rounded-xl border border-[#C7D7C0] bg-[#E9F0E4] p-0.5 text-[11px] font-semibold">
                            <button
                              type="button"
                              onClick={() => setMemberFilter('all')}
                              className={`rounded-lg px-2.5 py-1 ${
                                memberFilter === 'all' ? 'bg-[#145A1A] text-white' : 'text-[#2E4B38]'
                              }`}
                            >
                              All ({selectedLevelDetail.membersCount})
                            </button>
                            <button
                              type="button"
                              onClick={() => setMemberFilter('active')}
                              className={`rounded-lg px-2.5 py-1 ${
                                memberFilter === 'active' ? 'bg-emerald-700 text-white' : 'text-emerald-900'
                              }`}
                            >
                              Active ({selectedLevelDetail.activeMembersCount})
                            </button>
                            <button
                              type="button"
                              onClick={() => setMemberFilter('non_active')}
                              className={`rounded-lg px-2.5 py-1 ${
                                memberFilter === 'non_active' ? 'bg-amber-700 text-white' : 'text-amber-900'
                              }`}
                            >
                              Non-Active ({selectedLevelDetail.nonActiveMembersCount})
                            </button>
                          </div>
                        </div>
                        <div className="grid gap-2 sm:grid-cols-2">
                          {filteredMembers.map((m) => {
                            const isActive = m.status === 'active';
                            return (
                              <div
                                key={m.uid}
                                className="flex items-center justify-between gap-2 rounded-xl border border-[#DCE5D5] bg-[#F7FAF3] px-3.5 py-2 text-xs"
                              >
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <p className="truncate font-semibold text-[#111827]">{m.displayName}</p>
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
                                  <p className="font-mono text-[11px] font-bold text-[#145A1A]">{m.memberCode}</p>
                                </div>
                                <span className="shrink-0 font-mono text-[11px] font-bold text-[#4B5563] tabular-nums">
                                  Sales: {formatINR(m.personalSales)}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })()}
                </>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setDetailLevel(null)}
                  className="rounded-xl bg-[#145A1A] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#0E4413]"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
