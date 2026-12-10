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

interface MobileMlmPlanAppProps {
  onBackToAccount: () => void;
  onOpenCart?: () => void;
}

export const MobileMlmPlanApp: React.FC<MobileMlmPlanAppProps> = ({ onBackToAccount }) => {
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

  const totalRealMembers = useMemo(
    () => realLevels.reduce((sum, row) => sum + row.membersCount, 0),
    [realLevels],
  );

  const totalActiveMembers = useMemo(
    () => realLevels.reduce((sum, row) => sum + row.activeMembersCount, 0),
    [realLevels],
  );

  const totalNonActiveMembers = totalRealMembers - totalActiveMembers;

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
    <div className="space-y-4 px-4 pt-3 pb-24">
      {/* Back to Account Header Row */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onBackToAccount}
          className="inline-flex h-11 items-center gap-1.5 rounded-xl px-2 text-xs font-semibold text-[#145A1A] active:bg-[#E9F0E4]"
        >
          <ArrowLeft className="h-4 w-4" />
          {t(language, 'backToAccount')}
        </button>

        {referralCode && (
          <span className="font-mono text-xs font-bold text-[#0F2417]">
            Code: {referralCode}
          </span>
        )}
      </div>

      {/* Referral Link Card */}
      <section className="rounded-3xl bg-[#0B311A] p-4 text-white">
        <p className="text-xs font-semibold text-[#FACC15]">{t(language, 'referralLinkTitle')}</p>
        <p className="mt-1 text-[11px] leading-relaxed text-[#D1E3CC]">
          {authUser && profile
            ? `Share this link to refer patients or partners under ${profile.memberCode} and earn direct ₹ commissions.`
            : 'Sign in or create an account to activate your personal Partner ID and referral link.'}
        </p>

        {referralCode && (
          <>
            <div className="mt-2.5 truncate rounded-xl border border-white/15 bg-[#072111] px-3 py-2 font-mono text-[11px] text-[#ECFDF5]">
              {referralUrl}
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleCopyLink}
                className="flex h-11 items-center justify-center gap-1.5 rounded-2xl bg-[#EAB308] px-3 text-xs font-bold text-[#0B311A] active:scale-[0.98]"
              >
                {copiedType === 'link' ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copiedType === 'link' ? 'Copied' : t(language, 'copyReferralLink')}
              </button>

              <button
                type="button"
                onClick={handleCopyInvite}
                className="flex h-11 items-center justify-center gap-1.5 rounded-2xl border border-white/25 px-3 text-xs font-semibold text-white active:scale-[0.98]"
              >
                {copiedType === 'invite' ? <Check className="h-4 w-4" /> : <MessageSquareShare className="h-4 w-4" />}
                {copiedType === 'invite' ? 'Copied' : 'Invite Text'}
              </button>
            </div>
          </>
        )}

        {!authUser && (
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => openAuthModal('signup')}
              className="flex h-11 items-center justify-center gap-1.5 rounded-2xl bg-[#145A1A] text-xs font-semibold text-white active:scale-[0.98]"
            >
              <ShieldCheck className="h-4 w-4 text-[#FACC15]" />
              {t(language, 'signUp')}
            </button>
            <button
              type="button"
              onClick={() => openAuthModal('signin')}
              className="flex h-11 items-center justify-center gap-1.5 rounded-2xl border border-white/25 text-xs font-semibold text-white active:scale-[0.98]"
            >
              {t(language, 'signIn')}
            </button>
          </div>
        )}
      </section>

      {/* Key Payout Rules Strip */}
      <div className="grid grid-cols-3 gap-2 text-center">
        <div className="rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] p-3">
          <p className="text-[10px] text-[#43594A]">Level 1 Direct</p>
          <p className="mt-0.5 font-mono text-sm font-bold text-[#145A1A] tabular-nums">
            {systemConfig.directRatePct}%
          </p>
        </div>
        <div className="rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] p-3">
          <p className="text-[10px] text-[#43594A]">Self Cashback</p>
          <p className="mt-0.5 font-mono text-sm font-bold text-[#0F2417] tabular-nums">
            {systemConfig.clinicCashbackPct}%
          </p>
        </div>
        <div className="rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] p-3">
          <p className="text-[10px] text-[#43594A]">Min Payout</p>
          <p className="mt-0.5 font-mono text-sm font-bold text-[#0F2417] tabular-nums">
            {formatINR(systemConfig.minPayoutAmount)}
          </p>
        </div>
      </div>

      {/* Real 10-Level Income Chart */}
      <section className="rounded-3xl border border-[#C7D7C0] bg-[#F7FAF3] p-4">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-[#145A1A]" />
          <h2 className="text-sm font-bold text-[#0F2417]">{t(language, 'tenLevelChartTitle')}</h2>
        </div>
        <p className="mt-1 text-[11px] text-[#43594A]">
          Actual registered team count, verified level sales, and real Rupee (₹) commission earned across Levels 1 to 10.
        </p>

        {authUser && profile && (
          <div className="mt-3 rounded-2xl border border-[#C7D7C0] bg-[#EBF4E4] px-3 py-2 text-[11px]">
            <p className="font-bold text-[#0F2417]">
              {language === 'hi'
                ? `आपके Direct: ${myDirectCount} · खुले लेवल: ${openSummary.openCount}/${mlmLevels.length}`
                : `Your Directs: ${myDirectCount} · Levels Open: ${openSummary.openCount}/${mlmLevels.length}`}
            </p>
            {openSummary.nextRequiredDirects !== null && (
              <p className="mt-0.5 text-[#145A1A]">
                {language === 'hi'
                  ? `अगले लेवल के लिए ${openSummary.nextRequiredDirects} Direct पूरे करें`
                  : `Need ${openSummary.nextRequiredDirects} total Directs for next level`}
              </p>
            )}
          </div>
        )}

        {/* Total Real Income Summary */}
        <div className="mt-3 flex items-center justify-between rounded-2xl bg-[#E9F0E4] px-3.5 py-2.5">
          <div>
            <span className="block text-xs font-semibold text-[#0F2417]">10-Level Real Income</span>
            <span className="text-[10px] text-[#43594A]">
              {totalRealMembers.toLocaleString('en-IN')} team (L1–L10) ·{' '}
              <strong className="text-emerald-800">{totalActiveMembers} Active</strong> ·{' '}
              <strong className="text-amber-800">{totalNonActiveMembers} Non-Active</strong>
            </span>
          </div>
          <span className="font-mono text-sm font-bold text-[#145A1A] tabular-nums">
            {formatINR(totalRealIncome)}
          </span>
        </div>

        {/* 10 Levels Real Stats List */}
        <div className="mt-2 divide-y divide-[#DCE6D6]">
          {realLevels.map((row) => {
            const reqDirects = Math.max(0, Number(row.requiredDirects ?? 0));
            const isOpen = authUser ? isLevelUnlockedForDirects(row, myDirectCount) : reqDirects === 0;
            return (
              <div key={row.level} className="flex items-center justify-between gap-2 py-3">
                <div className="min-w-0 pr-1">
                  <div className="flex items-center gap-1.5">
                    <p className="text-xs font-bold text-[#0F2417]">
                      Level {row.level} · {row.commissionRatePct}%
                    </p>
                    {authUser && (
                      <span
                        className={`rounded px-1.5 py-0.5 text-[9.5px] font-bold ${
                          isOpen ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {isOpen ? 'OPEN' : 'LOCKED'}
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 truncate text-[11px] text-[#43594A]">
                    {language === 'hi' ? row.tierLabelHi : row.tierLabel} · {row.membersCount.toLocaleString('en-IN')}{' '}
                    {row.membersCount === 1 ? 'member' : 'members'}
                    {row.levelSales > 0 ? ` · ${formatINR(row.levelSales)} sales` : ''}
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
                    <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono font-bold text-emerald-800">
                      Active: {row.activeMembersCount}
                    </span>
                    <span className="rounded bg-amber-100 px-1.5 py-0.5 font-mono font-bold text-amber-900">
                      Non-Active: {row.nonActiveMembersCount}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-[10px] text-[#2E4B38]">
                    {language === 'hi' ? row.unlockRequirementHi : row.unlockRequirement}
                  </p>
                </div>
                <div className="shrink-0 flex flex-col items-end gap-1.5">
                  <span className="font-mono text-xs font-bold text-[#166534] tabular-nums">
                    {formatINR(row.earnedInr)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setMemberFilter('all');
                      setDetailLevel(row.level);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#145A1A]/30 bg-white px-2.5 py-1 text-[10.5px] font-bold text-[#145A1A] active:scale-[0.97] whitespace-nowrap"
                  >
                    <Eye className="h-3 w-3" />
                    {language === 'hi' ? 'विवरण देखें' : 'View Detail'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Rank Allowance & Royalty Section */}
      <section className="rounded-3xl border border-[#C7D7C0] bg-[#F7FAF3] p-4">
        <div className="flex items-center gap-2">
          <Award className="h-4 w-4 text-[#145A1A]" />
          <h2 className="text-sm font-bold text-[#0F2417]">Rank allowance and royalty</h2>
        </div>
        <p className="mt-1 text-[11px] text-[#43594A]">
          Monthly allowance ({activeRanks[0]?.allowanceMonths ? `for ${activeRanks[0].allowanceMonths} months` : 'for 6 months'}) &amp; company turnover royalty.
        </p>

        <div className="mt-3 overflow-x-auto rounded-2xl border border-[#C7D7C0] bg-[#FCFDFA]">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="bg-[#1B4326] text-[10.5px] text-white">
                <th className="px-2.5 py-2.5 font-semibold">Level</th>
                <th className="px-2.5 py-2.5 font-semibold">Rank</th>
                <th className="px-2.5 py-2.5 text-right font-semibold">Allowance</th>
                <th className="px-2.5 py-2.5 text-right font-semibold">Royalty</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE6D6]">
              {activeRanks.map((rk, idx) => {
                const royalty = Number(rk.royaltyPct ?? 0);
                const levelText = rk.levelLabel?.trim() || `Level ${rk.order}`;
                return (
                  <tr key={rk.id} className={idx % 2 === 0 ? 'bg-[#F8F6EE]' : 'bg-[#FCFDFA]'}>
                    <td className="px-2.5 py-2.5 text-[11px] font-medium text-[#0F2417] whitespace-nowrap">
                      {levelText}
                    </td>
                    <td className="px-2.5 py-2.5 text-[11px] font-bold text-[#0F2417]">
                      {rk.rankName}
                    </td>
                    <td className="px-2.5 py-2.5 text-right font-mono text-[11px] font-bold text-[#C2410C] tabular-nums">
                      {formatINR(rk.rewardBonusInr)}
                    </td>
                    <td className="px-2.5 py-2.5 text-right font-mono text-[11px] font-semibold text-[#0F2417] tabular-nums">
                      {royalty > 0 ? `${royalty}%` : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <p className="mt-2.5 text-center text-[10.5px] italic text-[#43594A]">
          Rank qualification, MFA and royalty are as per company policy and the agreement.
        </p>
      </section>

      {/* Mobile Bottom Sheet Modal: View Level Details */}
      {selectedLevelDetail && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Level ${selectedLevelDetail.level} Income Details`}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-xs"
        >
          <div className="max-h-[85vh] w-full max-w-lg overflow-hidden rounded-t-3xl border-t border-[#C7D7C0] bg-[#FCFDFA] shadow-2xl">
            <div className="flex items-center justify-between bg-[#0A3D12] px-4 py-3.5 text-white">
              <div>
                <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#FACC15]">
                  Level {selectedLevelDetail.level} · {selectedLevelDetail.commissionRatePct}% Rate
                </p>
                <h3 className="font-display text-sm font-bold">
                  {language === 'hi' ? selectedLevelDetail.tierLabelHi : selectedLevelDetail.tierLabel}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDetailLevel(null)}
                aria-label="Close level details"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[70vh] overflow-y-auto p-4 space-y-3">
              <div className="grid grid-cols-4 gap-1.5 rounded-2xl border border-[#DCE5D5] bg-[#F3F8EE] p-3 text-center">
                <div>
                  <p className="text-[10px] text-[#4B5563]">Total</p>
                  <p className="font-mono text-sm font-bold text-[#111827]">
                    {selectedLevelDetail.membersCount}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-emerald-800">Active</p>
                  <p className="font-mono text-sm font-bold text-emerald-700">
                    {selectedLevelDetail.activeMembersCount}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-amber-900">Non-Active</p>
                  <p className="font-mono text-sm font-bold text-amber-700">
                    {selectedLevelDetail.nonActiveMembersCount}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-[#4B5563]">Income</p>
                  <p className="font-mono text-sm font-bold text-[#15803D]">
                    {formatINR(selectedLevelDetail.earnedInr)}
                  </p>
                </div>
              </div>

              {!authUser ? (
                <div className="rounded-2xl border border-[#DCE5D5] bg-[#F7FAF3] p-5 text-center space-y-2.5">
                  <p className="text-xs font-semibold text-[#111827]">
                    Sign in to see which Partner ID generated your Level {selectedLevelDetail.level} commissions.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setDetailLevel(null);
                      openAuthModal('signin');
                    }}
                    className="inline-flex items-center justify-center rounded-xl bg-[#145A1A] px-5 py-2.5 text-xs font-bold text-white"
                  >
                    Sign In
                  </button>
                </div>
              ) : (
                <>
                  <div className="space-y-2">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#145A1A]">
                      Commission From Partner IDs ({selectedLevelDetail.payouts.length})
                    </p>
                    {selectedLevelDetail.payouts.length === 0 ? (
                      <div className="rounded-2xl border border-[#DCE5D5] bg-[#F7FAF3] p-4 text-center">
                        <p className="text-xs font-semibold text-[#111827]">
                          No commission earned at Level {selectedLevelDetail.level} yet.
                        </p>
                        <p className="mt-1 text-[11px] text-[#4B5563]">
                          When a partner at Level {selectedLevelDetail.level} buys products or activates an ID, their Partner ID and your credited ₹ income appear here.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {selectedLevelDetail.payouts.map((p) => (
                          <div
                            key={p.id}
                            className="rounded-2xl border border-[#DCE5D5] bg-white p-3 space-y-1.5"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <span className="inline-block rounded-md bg-[#ECFDF5] px-2 py-0.5 font-mono text-[11px] font-bold text-[#145A1A]">
                                  ID: {p.sourceMemberCode}
                                </span>
                                <p className="mt-1 text-xs font-bold text-[#111827]">
                                  {p.sourceMemberName}
                                </p>
                              </div>
                              <span className="font-mono text-sm font-bold text-[#15803D] tabular-nums">
                                +{formatINR(p.amount)}
                              </span>
                            </div>
                            <p className="text-[11px] text-[#4B5563]">{p.description}</p>
                            <p className="text-[10px] text-[#6B7280]">
                              {formatFranchisePayoutDate(p.createdAt)} · {p.status.replace('_', ' ')}
                            </p>
                          </div>
                        ))}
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
                          <p className="text-[11px] font-bold uppercase tracking-wider text-[#145A1A]">
                            Registered Team IDs ({selectedLevelDetail.members.length})
                          </p>
                          <div className="inline-flex rounded-xl border border-[#C7D7C0] bg-[#E9F0E4] p-0.5 text-[10px] font-semibold">
                            <button
                              type="button"
                              onClick={() => setMemberFilter('all')}
                              className={`rounded-lg px-2 py-1 ${
                                memberFilter === 'all' ? 'bg-[#145A1A] text-white' : 'text-[#2E4B38]'
                              }`}
                            >
                              All ({selectedLevelDetail.membersCount})
                            </button>
                            <button
                              type="button"
                              onClick={() => setMemberFilter('active')}
                              className={`rounded-lg px-2 py-1 ${
                                memberFilter === 'active' ? 'bg-emerald-700 text-white' : 'text-emerald-900'
                              }`}
                            >
                              Active ({selectedLevelDetail.activeMembersCount})
                            </button>
                            <button
                              type="button"
                              onClick={() => setMemberFilter('non_active')}
                              className={`rounded-lg px-2 py-1 ${
                                memberFilter === 'non_active' ? 'bg-amber-700 text-white' : 'text-amber-900'
                              }`}
                            >
                              Non-Active ({selectedLevelDetail.nonActiveMembersCount})
                            </button>
                          </div>
                        </div>
                        <div className="space-y-1.5">
                          {filteredMembers.map((m) => {
                            const isActive = m.status === 'active';
                            return (
                              <div
                                key={m.uid}
                                className="flex items-center justify-between gap-2 rounded-xl border border-[#DCE5D5] bg-[#F7FAF3] px-3 py-2 text-xs"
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
                                  <p className="font-mono text-[10.5px] font-bold text-[#145A1A]">
                                    {m.memberCode}
                                  </p>
                                </div>
                                <span className="shrink-0 font-mono text-[11px] font-bold text-[#4B5563] tabular-nums">
                                  {formatINR(m.personalSales)}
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

              <button
                type="button"
                onClick={() => setDetailLevel(null)}
                className="flex h-11 w-full items-center justify-center rounded-xl bg-[#145A1A] text-xs font-bold text-white"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
