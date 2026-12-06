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

        <span className="font-mono text-xs font-bold text-[#0F2417]">
          Code: {referralCode}
        </span>
      </div>

      {/* Referral Link Card */}
      <section className="rounded-3xl bg-[#0B311A] p-4 text-white">
        <p className="text-xs font-semibold text-[#FACC15]">{t(language, 'referralLinkTitle')}</p>
        <p className="mt-1 text-[11px] leading-relaxed text-[#D1E3CC]">
          {authUser && profile
            ? `Share this link to refer patients or partners under ${profile.memberCode} and earn direct ₹ commissions.`
            : 'Sign in with Google to activate your personal referral URL, or test copying the sample link below.'}
        </p>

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

      {/* 10-Level Income Chart with Simulator */}
      <section className="rounded-3xl border border-[#C7D7C0] bg-[#F7FAF3] p-4">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-[#145A1A]" />
          <h2 className="text-sm font-bold text-[#0F2417]">{t(language, 'tenLevelChartTitle')}</h2>
        </div>
        <p className="mt-1 text-[11px] text-[#43594A]">
          Unilevel plan (add unlimited direct referrals — no Left/Right matching). Payouts credited in direct ₹ across Levels 1 to 10.
        </p>

        {/* Interactive Controls */}
        <div className="mt-3 space-y-2">
          <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#E9F0E4] p-1">
            {([2, 3, 5] as const).map((mult) => (
              <button
                key={mult}
                type="button"
                onClick={() => setTeamMultiplier(mult)}
                className={`h-9 rounded-lg text-[11px] font-semibold transition-colors ${
                  teamMultiplier === mult ? 'bg-[#145A1A] text-white' : 'text-[#2E4B38]'
                }`}
              >
                {mult}× Team
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-1 rounded-xl bg-[#E9F0E4] p-1">
            {([1500, 2000, 3000] as const).map((ord) => (
              <button
                key={ord}
                type="button"
                onClick={() => setAvgOrderAmount(ord)}
                className={`h-9 rounded-lg font-mono text-[11px] font-semibold transition-colors tabular-nums ${
                  avgOrderAmount === ord ? 'bg-[#0A3D12] text-[#FACC15]' : 'text-[#2E4B38]'
                }`}
              >
                {formatINR(ord)} Ord
              </button>
            ))}
          </div>
        </div>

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

        {/* Total Projection Summary */}
        <div className="mt-3 flex items-center justify-between rounded-2xl bg-[#E9F0E4] px-3.5 py-2.5">
          <span className="text-xs font-semibold text-[#0F2417]">10-Level Total ({teamMultiplier}×)</span>
          <span className="font-mono text-sm font-bold text-[#145A1A] tabular-nums">
            {formatINR(totalProjectedIncome)}
          </span>
        </div>

        {/* 10 Levels Tap List */}
        <div className="mt-2 divide-y divide-[#DCE6D6]">
          {calculatedLevels.map((row) => {
            const reqDirects = Math.max(0, Number(row.requiredDirects ?? 0));
            const isOpen = authUser ? isLevelUnlockedForDirects(row, myDirectCount) : reqDirects === 0;
            return (
              <div key={row.level} className="flex items-center justify-between py-3">
                <div className="min-w-0 pr-2">
                  <div className="flex items-center gap-1.5">
                    <p className="text-xs font-bold text-[#0F2417]">
                      Level {row.level} · {row.commissionRatePct}% ({formatINR(row.perOrderRupees)}/ord)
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
                    {language === 'hi' ? row.tierLabelHi : row.tierLabel} · {row.teamCount.toLocaleString('en-IN')} members
                  </p>
                  <p className="mt-0.5 truncate text-[10px] text-[#2E4B38]">
                    {language === 'hi' ? row.unlockRequirementHi : row.unlockRequirement}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <span className="font-mono text-xs font-bold text-[#166534] tabular-nums">
                    {formatINR(row.projectedIncome)}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Demo Referrals Examples */}
      <section className="rounded-3xl border border-[#C7D7C0] bg-[#F7FAF3] p-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[#145A1A]" />
            <h2 className="text-sm font-bold text-[#0F2417]">{t(language, 'demoReferralsTitle')}</h2>
          </div>
          <span className="font-mono text-xs font-bold text-[#145A1A] tabular-nums">
            +{formatINR(totalDemoEarnings)}
          </span>
        </div>
        <p className="mt-1 text-[11px] text-[#43594A]">
          Example orders across Levels 1–5 showing how referral commissions credit directly in ₹.
        </p>

        <div className="mt-2 divide-y divide-[#DCE6D6]">
          {DEMO_REFERRAL_EXAMPLES.map((demo) => (
            <div key={demo.id} className="flex items-center justify-between py-3">
              <div className="min-w-0 pr-2">
                <p className="truncate text-xs font-semibold text-[#0F2417]">
                  {demo.name} · <span className="font-mono text-[#145A1A]">{demo.memberCode}</span>
                </p>
                <p className="truncate text-[11px] text-[#43594A]">
                  Level {demo.level} ({demo.commissionRatePct}%) · {demo.itemBought}
                </p>
                <p className="text-[10px] text-[#43594A]">
                  {demo.city} · Order {formatINR(demo.orderAmount)} · {demo.joinedLabel}
                </p>
              </div>
              <span className="shrink-0 font-mono text-xs font-bold text-[#166534] tabular-nums">
                +{formatINR(demo.yourDirectCommission)}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* Rank & Rewards Section */}
      <section className="rounded-3xl border border-[#C7D7C0] bg-[#F7FAF3] p-4">
        <div className="flex items-center gap-2">
          <Award className="h-4 w-4 text-[#145A1A]" />
          <h2 className="text-sm font-bold text-[#0F2417]">Rank &amp; Rewards (₹ Targets)</h2>
        </div>
        <p className="mt-1 text-[11px] text-[#43594A]">
          Direct Rupee sales milestones and partner bonuses managed by Admin.
        </p>

        <div className="mt-2 divide-y divide-[#DCE6D6]">
          {activeRanks.map((rk) => (
            <div key={rk.id} className="flex items-center justify-between py-3">
              <div className="min-w-0 pr-2">
                <p className="text-xs font-bold text-[#145A1A]">
                  {rk.rankName} · Team Sales {formatINR(rk.minTeamSales)}
                </p>
                <p className="mt-0.5 text-[11px] text-[#0F2417]">
                  {language === 'hi' && rk.rewardTitleHi ? rk.rewardTitleHi : rk.rewardTitle}
                </p>
                <p className="text-[10px] text-[#43594A]">
                  Min {rk.minDirectReferrals} Direct Referrals
                </p>
              </div>
              <span className="shrink-0 font-mono text-xs font-bold text-[#166534] tabular-nums">
                {rk.rewardBonusInr > 0 ? `+${formatINR(rk.rewardBonusInr)}` : 'Kit'}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
