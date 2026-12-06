import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Check,
  Copy,
  Layers,
  MessageSquareShare,
  ShieldCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { useApp } from '../core/AppContext';
import { buildReferralInviteText, copyToClipboard } from '../core/clipboard';
import { formatINR, t } from '../core/i18n';
import {
  countMemberDirects,
  getOpenLevelsSummary,
  isLevelUnlockedForDirects,
} from '../core/mlmUnlockRules';
import { DEMO_REFERRAL_EXAMPLES } from '../core/seedData';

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
    rankRewards,
    language,
    getReferralLink,
    showToast,
    openAuthModal,
  } = useApp();

  const [teamMultiplier, setTeamMultiplier] = useState<2 | 3 | 5>(3);
  const [avgOrderAmount, setAvgOrderAmount] = useState<1500 | 2000 | 3000>(2000);
  const [copiedType, setCopiedType] = useState<'link' | 'invite' | null>(null);

  const referralCode = profile?.memberCode || 'KC-1001';
  const referralUrl = getReferralLink(referralCode);
  const myDirectCount = useMemo(
    () => countMemberDirects(profile?.uid, genealogyNodes),
    [genealogyNodes, profile?.uid],
  );
  const openSummary = useMemo(
    () => getOpenLevelsSummary(mlmLevels, myDirectCount),
    [mlmLevels, myDirectCount],
  );

  const calculatedLevels = useMemo(() => {
    return mlmLevels.map((tier) => {
      const teamCount = Math.pow(teamMultiplier, tier.level);
      const perOrderRupees = Math.round((avgOrderAmount * tier.commissionRatePct) / 100);
      const projectedIncome = teamCount * perOrderRupees;
      return {
        ...tier,
        teamCount,
        perOrderRupees,
        projectedIncome,
      };
    });
  }, [avgOrderAmount, mlmLevels, teamMultiplier]);

  const activeRanks = useMemo(
    () => rankRewards.filter((r) => r.active !== false),
    [rankRewards],
  );

  const totalProjectedIncome = useMemo(
    () => calculatedLevels.reduce((sum, row) => sum + row.projectedIncome, 0),
    [calculatedLevels],
  );

  const totalTeamMembers = useMemo(
    () => calculatedLevels.reduce((sum, row) => sum + row.teamCount, 0),
    [calculatedLevels],
  );

  const totalDemoEarnings = useMemo(
    () => DEMO_REFERRAL_EXAMPLES.reduce((sum, ex) => sum + ex.yourDirectCommission, 0),
    [],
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
                : 'Sign in with Google to activate your unique referral link, or preview how the partner referral link works below.'}
            </p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="flex-1 truncate rounded-lg border border-[#C7D7C0] bg-[#FCFDFA] px-3.5 py-2.5 font-mono text-xs text-[#145A1A]">
                {referralUrl}
              </div>
              <span className="font-mono text-xs font-semibold text-[#0F2417] whitespace-nowrap shrink-0">
                Code: {referralCode}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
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
            Sign in with Google to receive your unique KC member ID and instant referral URL.
          </p>
        </div>
        <div className="rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] p-5">
          <p className="font-mono text-xs font-semibold text-[#145A1A]">02. Share &amp; Refer</p>
          <h3 className="mt-1.5 text-sm font-semibold text-[#0F2417]">Invite Patients &amp; Buyers</h3>
          <p className="mt-1 text-xs leading-relaxed text-[#43594A]">
            Refer people who need physiotherapy sessions, TENS devices, belts, or herbal balms.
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

      {/* Interactive 10-Level Income Chart */}
      <section className="rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] p-6">
        <div className="flex flex-col gap-4 border-b border-[#DCE6D6] pb-5 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-2 text-[#0F2417]">
              <Layers className="h-4 w-4 text-[#145A1A]" />
              <h2 className="text-base font-semibold">10-Level Income Chart &amp; Duplication Simulator</h2>
            </div>
            <p className="mt-1 text-xs text-[#43594A]">
              Adjust referrals per partner and average order size (₹) to see projected earnings across all 10 levels.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1 rounded-lg bg-[#E9F0E4] p-1">
              {([2, 3, 5] as const).map((mult) => (
                <button
                  key={mult}
                  type="button"
                  onClick={() => setTeamMultiplier(mult)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                    teamMultiplier === mult
                      ? 'bg-[#145A1A] text-white'
                      : 'text-[#2E4B38] hover:text-[#0F2417]'
                  }`}
                >
                  {mult}× Referrals
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-[#E9F0E4] p-1">
              {([1500, 2000, 3000] as const).map((ord) => (
                <button
                  key={ord}
                  type="button"
                  onClick={() => setAvgOrderAmount(ord)}
                  className={`rounded-md px-3 py-1.5 font-mono text-xs font-medium transition-colors whitespace-nowrap shrink-0 tabular-nums ${
                    avgOrderAmount === ord
                      ? 'bg-[#0A3D12] text-[#FACC15]'
                      : 'text-[#2E4B38] hover:text-[#0F2417]'
                  }`}
                >
                  Avg {formatINR(ord)}
                </button>
              ))}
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
                <th className="py-2.5 text-right font-medium">Direct %</th>
                <th className="py-2.5 text-right font-medium">Per Order (₹)</th>
                <th className="py-2.5 text-right font-medium">Team ({teamMultiplier}×)</th>
                <th className="py-2.5 text-right font-medium">Level Income (₹)</th>
                <th className="py-2.5 pl-6 font-medium">Directs Needed &amp; Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE6D6]">
              {calculatedLevels.map((row) => {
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
                    <td className="py-3 text-right font-mono text-xs font-semibold text-[#0F2417] tabular-nums">
                      {formatINR(row.perOrderRupees)}
                    </td>
                    <td className="py-3 text-right font-mono text-xs text-[#43594A] tabular-nums">
                      {row.teamCount.toLocaleString('en-IN')}
                    </td>
                    <td className="py-3 text-right font-mono text-xs font-bold text-[#166534] tabular-nums">
                      {formatINR(row.projectedIncome)}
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
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-[#C7D7C0] bg-[#E9F0E4]/75 font-semibold">
                <td colSpan={4} className="py-3 pl-2 text-xs text-[#0F2417]">
                  Total 10-Level Projection ({teamMultiplier}× network · {formatINR(avgOrderAmount)} avg order)
                </td>
                <td className="py-3 text-right font-mono text-xs text-[#0F2417] tabular-nums">
                  {totalTeamMembers.toLocaleString('en-IN')} members
                </td>
                <td className="py-3 text-right font-mono text-sm font-bold text-[#145A1A] tabular-nums">
                  {formatINR(totalProjectedIncome)}
                </td>
                <td className="py-3 pl-6 text-xs text-[#43594A]">Direct ₹ payout calculation</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </section>

      {/* Demo Referrals Showcase */}
      <section className="rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] p-6">
        <div className="flex flex-col gap-2 border-b border-[#DCE6D6] pb-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-[#0F2417]">
              <Users className="h-4 w-4 text-[#145A1A]" />
              <h2 className="text-base font-semibold">{t(language, 'demoReferralsTitle')}</h2>
            </div>
            <p className="mt-1 text-xs text-[#43594A]">
              Sample multi-level referral chain showing exact Rupee commission generated when patients and members order.
            </p>
          </div>
          <div className="flex items-center gap-2 text-xs text-[#0F2417]">
            <Wallet className="h-4 w-4 text-[#145A1A]" />
            <span>Demo Chain Total Earned:</span>
            <span className="font-mono text-sm font-bold text-[#145A1A] tabular-nums">
              {formatINR(totalDemoEarnings)}
            </span>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#C7D7C0] text-xs text-[#43594A]">
                <th className="py-2 font-medium">Partner Name</th>
                <th className="py-2 font-medium">Member ID &amp; City</th>
                <th className="py-2 font-medium">MLM Level</th>
                <th className="py-2 font-medium">Session / Product Purchased</th>
                <th className="py-2 text-right font-medium">Order (₹)</th>
                <th className="py-2 text-right font-medium">Your Commission (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE6D6]">
              {DEMO_REFERRAL_EXAMPLES.map((demo) => (
                <tr key={demo.id} className="hover:bg-[#E9F0E4]">
                  <td className="py-3 text-xs font-semibold text-[#0F2417]">
                    {demo.name}
                    <span className="block text-[11px] font-normal text-[#43594A]">{demo.joinedLabel}</span>
                  </td>
                  <td className="py-3 text-xs text-[#43594A]">
                    <span className="font-mono font-medium text-[#145A1A]">{demo.memberCode}</span>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    <span>{demo.city}</span>
                  </td>
                  <td className="py-3 font-mono text-xs font-semibold text-[#0F2417]">
                    Level {demo.level} ({demo.commissionRatePct}%)
                  </td>
                  <td className="py-3 text-xs text-[#2E4B38]">{demo.itemBought}</td>
                  <td className="py-3 text-right font-mono text-xs text-[#0F2417] tabular-nums">
                    {formatINR(demo.orderAmount)}
                  </td>
                  <td className="py-3 text-right font-mono text-xs font-bold text-[#166534] tabular-nums">
                    +{formatINR(demo.yourDirectCommission)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Rank & Rewards Section (Live Admin Controlled) */}
      <section className="rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] p-6">
        <div className="flex items-center gap-2 text-[#0F2417]">
          <Award className="h-4 w-4 text-[#145A1A]" />
          <h2 className="text-base font-semibold">Partner Rank Milestones &amp; Rewards (₹)</h2>
        </div>
        <p className="mt-1 text-xs text-[#43594A]">
          Achieve direct Rupee team sales and referral goals to unlock partner ranks and cash or clinic rewards.
        </p>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-[#C7D7C0] text-xs text-[#43594A]">
                <th className="py-2 font-medium">Rank</th>
                <th className="py-2 text-right font-medium">Team Sales Target (₹)</th>
                <th className="py-2 text-right font-medium">Direct Referrals</th>
                <th className="py-2 pl-6 font-medium">Reward &amp; Recognition</th>
                <th className="py-2 text-right font-medium">Cash Bonus (₹)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#DCE6D6]">
              {activeRanks.map((rk) => (
                <tr key={rk.id} className="hover:bg-[#E9F0E4]">
                  <td className="py-3 text-xs font-bold text-[#145A1A]">{rk.rankName}</td>
                  <td className="py-3 text-right font-mono text-xs text-[#0F2417] tabular-nums">
                    {formatINR(rk.minTeamSales)}
                  </td>
                  <td className="py-3 text-right font-mono text-xs text-[#2E4B38] tabular-nums">
                    {rk.minDirectReferrals}
                  </td>
                  <td className="py-3 pl-6 text-xs text-[#0F2417]">
                    {language === 'hi' && rk.rewardTitleHi ? rk.rewardTitleHi : rk.rewardTitle}
                  </td>
                  <td className="py-3 text-right font-mono text-xs font-bold text-[#166534] tabular-nums">
                    {rk.rewardBonusInr > 0 ? `+${formatINR(rk.rewardBonusInr)}` : 'Kit Bonus'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
