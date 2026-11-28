import React, { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Check,
  ChevronRight,
  Copy,
  GitBranch,
  Layers,
  MessageSquareShare,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { useApp } from '../core/AppContext';
import { buildReferralInviteText, copyToClipboard } from '../core/clipboard';
import { formatINR, t } from '../core/i18n';

const ProgressRing: React.FC<{ value: number; max: number; label: string }> = ({
  value,
  max,
  label,
}) => {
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
        <p className="font-mono text-sm font-bold text-[#0F2417] tabular-nums">{formatINR(value)}</p>
      </div>
    </div>
  );
};

interface MobileDashboardAppProps {
  onOpenAdmin?: () => void;
  onOpenMlmPlan?: () => void;
  onOpenTree?: () => void;
}

export const MobileDashboardApp: React.FC<MobileDashboardAppProps> = ({
  onOpenAdmin,
  onOpenMlmPlan,
  onOpenTree,
}) => {
  const {
    authUser,
    profile,
    isStaffOrAdmin,
    orders,
    commissions,
    systemConfig,
    language,
    requestWithdrawal,
    loginWithGooglePortal,
    logout,
    getReferralLink,
    showToast,
  } = useApp();

  const [withdrawOpen, setWithdrawOpen] = useState(false);
  const [amount, setAmount] = useState(String(systemConfig.minPayoutAmount));
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedType, setCopiedType] = useState<'link' | 'invite' | null>(null);

  if (!authUser || !profile) {
    return (
      <div className="p-4 pt-8">
        <div className="rounded-3xl border border-[#C7D7C0] bg-[#F7FAF3] p-6 text-center">
          <Wallet className="mx-auto h-8 w-8 text-[#14532D]" />
          <h2 className="mt-3 text-base font-bold text-[#0F2417]">{t(language, 'loginTitle')}</h2>
          <p className="mt-1 text-xs text-[#43594A]">{t(language, 'loginSubtitle')}</p>
          <button
            type="button"
            onClick={() => loginWithGooglePortal()}
            className="mt-4 h-12 w-full rounded-2xl bg-[#14532D] text-sm font-semibold text-white active:scale-[0.98]"
          >
            {t(language, 'signInGoogle')}
          </button>
        </div>
      </div>
    );
  }

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await requestWithdrawal(Number(amount));
      setWithdrawOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to request payout.');
    } finally {
      setSubmitting(false);
    }
  };

  const referralUrl = getReferralLink(profile.memberCode);

  const handleCopyReferral = async () => {
    const ok = await copyToClipboard(referralUrl);
    if (ok) {
      setCopiedType('link');
      showToast(t(language, 'referralCopied'));
      window.setTimeout(() => setCopiedType(null), 2000);
    }
  };

  const handleCopyInvite = async () => {
    const ok = await copyToClipboard(buildReferralInviteText(profile.memberCode, referralUrl));
    if (ok) {
      setCopiedType('invite');
      showToast('Invite message with referral link copied.');
      window.setTimeout(() => setCopiedType(null), 2000);
    }
  };

  return (
    <div className="space-y-4 px-4 pt-3 pb-24">
      {/* Wallet Hero Card */}
      <div className="rounded-3xl bg-[#0B311A] p-5 text-white">
        <div className="flex items-center justify-between">
          <p className="text-xs text-[#B7D2B0]">{t(language, 'walletBalance')}</p>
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
          {t(language, 'totalEarned')}: {formatINR(profile.totalEarned)} · {profile.rank}
        </p>

        <div className="mt-4 flex gap-2">
          <button
            type="button"
            onClick={() => setWithdrawOpen(true)}
            className="h-11 flex-1 rounded-2xl bg-[#EAB308] text-xs font-bold text-[#0B311A] active:scale-[0.98]"
          >
            {t(language, 'requestPayout')}
          </button>
          {isStaffOrAdmin && onOpenAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="h-11 rounded-2xl border border-white/25 px-4 text-xs font-semibold text-white active:scale-[0.98]"
            >
              {t(language, 'navAdmin')}
            </button>
          )}
        </div>
      </div>

      {/* Team Sales Progress Rings */}
      <div className="grid grid-cols-2 gap-3">
        <ProgressRing
          value={profile.leftSales}
          max={Math.max(profile.leftSales, profile.rightSales, 10000)}
          label={t(language, 'leftTeamSales')}
        />
        <ProgressRing
          value={profile.rightSales}
          max={Math.max(profile.leftSales, profile.rightSales, 10000)}
          label={t(language, 'rightTeamSales')}
        />
      </div>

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
            onClick={handleCopyReferral}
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
            onClick={handleCopyInvite}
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
      </section>

      {/* Account Menu: 10-Level MLM Chart & Demo Referrals */}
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

            {onOpenMlmPlan && (
              <button
                type="button"
                onClick={onOpenMlmPlan}
                className="flex min-h-[58px] w-full items-center justify-between gap-3 py-2 text-left active:opacity-75"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#E9F0E4] text-[#14532D]">
                    <Users className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-[#0F2417]">{t(language, 'demoReferralsTitle')}</p>
                    <p className="truncate text-[11px] text-[#43594A]">
                      Live example orders &amp; team income simulator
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
          <p className="py-6 text-center text-xs text-[#43594A]">No earnings entries yet.</p>
        ) : (
          <div className="mt-2 divide-y divide-[#DCE6D6]">
            {commissions.map((entry) => {
              const isDebit = entry.type === 'withdrawal';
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
                        {entry.type} · {entry.status.replace('_', ' ')}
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
                <span className="ml-2 shrink-0 font-mono text-xs font-bold text-[#0F2417] tabular-nums">
                  {formatINR(ord.subtotal)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Withdrawal Bottom Sheet */}
      {withdrawOpen && (
        <div className="fixed inset-0 z-50 flex items-end bg-[#071F10]/55 backdrop-blur-xs">
          <div className="w-full rounded-t-3xl bg-[#F7FAF3] p-5 pb-safe">
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-[#B9CCB1]" />
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#0F2417]">{t(language, 'requestPayout')}</h3>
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
              <div>
                <label className="block text-xs font-medium text-[#2E4B38]">
                  {t(language, 'payoutAmount')}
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
              {errorMsg && (
                <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700">{errorMsg}</p>
              )}
              <button
                type="submit"
                disabled={submitting}
                className="h-12 w-full rounded-2xl bg-[#14532D] text-sm font-semibold text-white active:scale-[0.98]"
              >
                {submitting ? 'Submitting...' : t(language, 'requestPayout')}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
