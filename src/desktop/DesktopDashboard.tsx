import React, { useState } from 'react';
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  Copy,
  Layers,
  MessageSquareShare,
  Wallet,
} from 'lucide-react';
import { useApp } from '../core/AppContext';
import { buildReferralInviteText, copyToClipboard } from '../core/clipboard';
import { formatINR, t } from '../core/i18n';

interface DesktopDashboardProps {
  onOpenMlmPlan?: () => void;
}

export const DesktopDashboard: React.FC<DesktopDashboardProps> = ({ onOpenMlmPlan }) => {
  const {
    authUser,
    profile,
    orders,
    commissions,
    systemConfig,
    language,
    requestWithdrawal,
    loginWithGooglePortal,
    getReferralLink,
    showToast,
  } = useApp();

  const [withdrawAmount, setWithdrawAmount] = useState('500');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedType, setCopiedType] = useState<'link' | 'invite' | null>(null);

  if (!authUser || !profile) {
    return (
      <div className="rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] p-10 text-center">
        <h2 className="text-xl font-bold text-[#0F2417]">{t(language, 'loginTitle')}</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-[#43594A]">
          {t(language, 'loginSubtitle')}
        </p>
        <button
          type="button"
          onClick={() => loginWithGooglePortal()}
          className="mt-5 rounded-xl bg-[#14532D] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#0F3F22] transition-colors"
        >
          {t(language, 'signInGoogle')}
        </button>
      </div>
    );
  }

  const handleWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await requestWithdrawal(Number(withdrawAmount));
      setWithdrawAmount(String(systemConfig.minPayoutAmount));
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
    <div className="space-y-6">
      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] p-5">
          <p className="text-xs text-[#43594A]">{t(language, 'walletBalance')}</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold text-[#0F2417] tabular-nums">
            {formatINR(profile.walletBalance)}
          </p>
          <p className="mt-1 text-xs text-[#166534]">Min payout: {formatINR(systemConfig.minPayoutAmount)}</p>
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
          <p className="text-xs text-[#43594A]">
            {t(language, 'leftTeamSales')} / {t(language, 'rightTeamSales')}
          </p>
          <p className="mt-1.5 font-mono text-xl font-semibold text-[#0F2417] tabular-nums">
            {formatINR(profile.leftSales)} / {formatINR(profile.rightSales)}
          </p>
          <p className="mt-1 text-xs text-[#43594A]">
            {t(language, 'directBonus')}: {formatINR(profile.directBonus)}
          </p>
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
                  onClick={handleCopyReferral}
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
                  onClick={handleCopyInvite}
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
      </div>

      {/* Payout Request + Orders Grid */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-4 rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] p-6">
          <div className="flex items-center gap-2 text-[#0F2417]">
            <Wallet className="h-4 w-4 text-[#14532D]" />
            <h3 className="text-base font-semibold">{t(language, 'requestPayout')}</h3>
          </div>
          <p className="mt-1 text-xs text-[#43594A]">
            Withdraw available earnings directly to your registered bank / UPI account.
          </p>

          <form onSubmit={handleWithdraw} className="mt-4 space-y-3">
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
                className="mt-1.5 w-full rounded-xl border border-[#C7D7C0] bg-[#ECF2E8] px-3.5 py-2 font-mono text-sm text-[#0F2417] focus:border-[#14532D] focus:bg-[#F7FAF3] focus:outline-none"
                required
              />
            </div>

            {errorMsg && (
              <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {errorMsg}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting || profile.walletBalance < systemConfig.minPayoutAmount}
              className="w-full rounded-xl bg-[#14532D] px-4 py-2.5 text-sm font-medium text-white hover:bg-[#0F3F22] disabled:opacity-50 transition-colors"
            >
              {submitting ? 'Submitting...' : t(language, 'requestPayout')}
            </button>
          </form>
        </div>

        <div className="lg:col-span-8 rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] p-6">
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
                      <td className="py-2.5 text-xs text-[#0F2417] max-w-[240px] truncate">{ord.summary}</td>
                      <td className="py-2.5 text-xs uppercase text-[#43594A]">{ord.paymentMethod}</td>
                      <td className="py-2.5 text-right font-mono text-xs text-[#166534] tabular-nums">
                        +{formatINR(ord.directCommission)}
                      </td>
                      <td className="py-2.5 text-right font-mono text-xs font-semibold text-[#0F2417] tabular-nums">
                        {formatINR(ord.subtotal)}
                      </td>
                      <td className="py-2.5 text-right text-xs font-medium text-[#15803D] capitalize">
                        {ord.status}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Commission Ledger */}
      <div className="rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] p-6">
        <h3 className="text-base font-semibold text-[#0F2417]">{t(language, 'commissionLedger')}</h3>
        {commissions.length === 0 ? (
          <p className="mt-3 text-sm text-[#43594A]">
            Commissions and cashback entries appear here in real time after verified orders.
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
                  const isDebit = entry.type === 'withdrawal';
                  return (
                    <tr key={entry.id} className="hover:bg-[#E9F0E4]">
                      <td className="py-2.5 text-xs font-medium capitalize text-[#0F2417]">
                        <span className="inline-flex items-center gap-1">
                          {isDebit ? (
                            <ArrowUpRight className="h-3.5 w-3.5 text-amber-600" />
                          ) : (
                            <ArrowDownLeft className="h-3.5 w-3.5 text-[#166534]" />
                          )}
                          {entry.type}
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
