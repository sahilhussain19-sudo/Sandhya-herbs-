import React, { useMemo, useState } from 'react';
import { ArrowRight, Building2, Eye, X } from 'lucide-react';
import { useApp } from '../core/AppContext';
import {
  formatFranchisePayoutDate,
  groupFranchisePayoutsByLevel,
  resolveFranchisePayouts,
} from '../core/franchisePayoutUtils';
import { formatINR } from '../core/i18n';
import { DEFAULT_FRANCHISE_LEVELS } from '../core/seedData';

interface AccountFranchiseIncomeSectionProps {
  compact?: boolean;
  onOpenFranchise?: () => void;
}

export const AccountFranchiseIncomeSection: React.FC<AccountFranchiseIncomeSectionProps> = ({
  compact = false,
  onOpenFranchise,
}) => {
  const {
    authUser,
    franchiseLevels,
    franchisePayoutDetails,
    commissions,
    systemConfig,
    language,
  } = useApp();

  const [detailLevel, setDetailLevel] = useState<number | null>(null);

  const packageFee = systemConfig.franchisePackageFeeInr || 500000;

  const activeLevels = useMemo(() => {
    const list = franchiseLevels.length > 0 ? franchiseLevels : DEFAULT_FRANCHISE_LEVELS;
    return [...list]
      .filter((l) => l.level >= 1 && l.level <= 5)
      .sort((a, b) => a.level - b.level);
  }, [franchiseLevels]);

  const realFranchisePayouts = useMemo(
    () => resolveFranchisePayouts(franchisePayoutDetails, commissions, packageFee),
    [franchisePayoutDetails, commissions, packageFee],
  );

  const levelBreakdown = useMemo(
    () => groupFranchisePayoutsByLevel(activeLevels, realFranchisePayouts),
    [activeLevels, realFranchisePayouts],
  );

  const totalRealFranchiseEarned = useMemo(
    () => realFranchisePayouts.reduce((sum, p) => sum + (Number(p.earnedAmount) || 0), 0),
    [realFranchisePayouts],
  );

  const totalFiveLevelRatePct = useMemo(
    () =>
      Math.round(
        activeLevels.reduce((sum, lvl) => sum + (Number(lvl.commissionRatePct) || 0), 0) * 100,
      ) / 100,
    [activeLevels],
  );

  const selectedLevelDetail = useMemo(
    () => levelBreakdown.find((item) => item.levelTier.level === detailLevel) || null,
    [levelBreakdown, detailLevel],
  );

  const viewDetailLabel = language === 'hi' ? 'विवरण देखें' : 'View Detail';

  if (!authUser) {
    return null;
  }

  return (
    <>
      {compact ? (
        <section className="rounded-3xl border border-[#C7D7C0] bg-[#F7FAF3] p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[#0F2417]">
                <Building2 className="h-4 w-4 shrink-0 text-[#14532D]" />
                <h3 className="text-sm font-bold">5-Level Franchise Income</h3>
              </div>
              <p className="mt-0.5 text-[11px] text-[#43594A]">
                Real Rupees (₹) credited from approved district franchises. Tap View Detail to check Partner IDs.
              </p>
            </div>
            <span className="shrink-0 rounded-md bg-[#E9F0E4] px-2 py-0.5 font-mono text-[10.5px] font-bold text-[#14532D]">
              {totalFiveLevelRatePct}% Total
            </span>
          </div>

          <div className="flex items-center justify-between rounded-2xl bg-[#0B311A] px-3.5 py-2.5 text-white">
            <div>
              <span className="block text-[10.5px] text-[#B7D2B0]">
                Total Real Franchise Income
              </span>
              <span className="text-[11px] text-[#ECFDF5]">
                {realFranchisePayouts.length} Verified Franchise{' '}
                {realFranchisePayouts.length === 1 ? 'Payout' : 'Payouts'}
              </span>
            </div>
            <span className="font-mono text-base font-bold text-[#FACC15] tabular-nums">
              {formatINR(totalRealFranchiseEarned)}
            </span>
          </div>

          <div className="divide-y divide-[#DCE6D6] rounded-2xl border border-[#DCE6D6] bg-[#FCFDFA] px-3">
            {levelBreakdown.map(({ levelTier, totalEarned, entries, partnerIds }) => (
              <div key={levelTier.id} className="py-2.5 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-[#0F2417]">
                      Level {levelTier.level} ·{' '}
                      <span className="font-mono text-[#14532D]">{levelTier.commissionRatePct}%</span>
                    </p>
                    <p className="truncate text-[10.5px] text-[#43594A]">{levelTier.tierLabel}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono text-xs font-bold text-[#14532D] tabular-nums">
                      {formatINR(totalEarned)}
                    </p>
                    <p className="text-[10px] text-[#43594A]">
                      {entries.length} {entries.length === 1 ? 'franchise' : 'franchises'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1 min-w-0">
                    {partnerIds.length === 0 ? (
                      <span className="text-[10px] text-[#6B7280]">No franchise payout yet</span>
                    ) : (
                      <>
                        {partnerIds.slice(0, 2).map((code) => (
                          <span
                            key={code}
                            className="rounded border border-[#C7D7C0] bg-[#ECFDF5] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#14532D]"
                          >
                            {code}
                          </span>
                        ))}
                        {partnerIds.length > 2 && (
                          <span className="text-[10px] font-semibold text-[#43594A]">
                            +{partnerIds.length - 2}
                          </span>
                        )}
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setDetailLevel(levelTier.level)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#14532D]/30 bg-[#EBF4E4] px-2.5 py-1 text-[10.5px] font-bold text-[#14532D] active:scale-[0.97]"
                  >
                    <Eye className="h-3 w-3" />
                    {viewDetailLabel}
                  </button>
                </div>
              </div>
            ))}
          </div>

          {onOpenFranchise && (
            <button
              type="button"
              onClick={onOpenFranchise}
              className="flex h-10 w-full items-center justify-center gap-1.5 rounded-2xl border border-[#C7D7C0] bg-[#E9F0E4] text-xs font-bold text-[#14532D] active:scale-[0.98]"
            >
              Open Franchise Outlets &amp; Apply
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </section>
      ) : (
        <section className="rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] p-6">
          <div className="flex flex-col gap-4 border-b border-[#DCE6D6] pb-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex items-center gap-2 text-[#0F2417]">
                <Building2 className="h-4 w-4 text-[#14532D]" />
                <h3 className="text-base font-semibold">5-Level Real Franchise Income</h3>
              </div>
              <p className="mt-1 text-xs text-[#43594A]">
                100% real Rupees (₹) credited from Admin-approved district franchises across 5 levels. Click View Detail to inspect Partner IDs and franchise amounts.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs">
              <div className="rounded-lg border border-[#C7D7C0] bg-[#E9F0E4] px-3 py-1.5">
                <span className="block text-[10px] text-[#43594A]">5-Level Rate</span>
                <span className="font-mono text-sm font-bold text-[#0F2417]">
                  {totalFiveLevelRatePct}%
                </span>
              </div>
              <div className="rounded-lg border border-[#C7D7C0] bg-[#E9F0E4] px-3 py-1.5">
                <span className="block text-[10px] text-[#43594A]">Total Franchise Income</span>
                <span className="font-mono text-sm font-bold text-[#14532D] tabular-nums">
                  {formatINR(totalRealFranchiseEarned)}
                </span>
              </div>
              {onOpenFranchise && (
                <button
                  type="button"
                  onClick={onOpenFranchise}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0D361E] px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-[#14532D] transition-colors shrink-0"
                >
                  Franchise Portal
                  <ArrowRight className="h-3.5 w-3.5 text-[#FACC15]" />
                </button>
              )}
            </div>
          </div>

          <div className="mt-4 overflow-x-auto rounded-xl border border-[#DCE6D6] bg-[#FCFDFA]">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#C7D7C0] bg-[#E9F0E4] text-[#0F2417]">
                  <th className="px-4 py-2.5 font-semibold">Level</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Rate (%)</th>
                  <th className="px-4 py-2.5 font-semibold">Earned From Partner IDs</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Your Real Income (₹)</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE6D6]">
                {levelBreakdown.map(({ levelTier, totalEarned, entries, partnerIds }) => (
                  <tr key={levelTier.id} className="hover:bg-[#F3F8EE]">
                    <td className="px-4 py-3 align-top">
                      <p className="font-mono font-bold text-[#14532D]">Level {levelTier.level}</p>
                      <p className="text-[11px] text-[#43594A]">{levelTier.tierLabel}</p>
                    </td>
                    <td className="px-4 py-3 text-right align-top font-mono font-semibold text-[#14532D]">
                      {levelTier.commissionRatePct}%
                    </td>
                    <td className="px-4 py-3 align-top">
                      {entries.length === 0 ? (
                        <span className="text-[11px] text-[#6B7280]">No payout at this level yet</span>
                      ) : (
                        <div className="space-y-1">
                          <div className="flex flex-wrap gap-1">
                            {partnerIds.slice(0, 3).map((code) => (
                              <span
                                key={code}
                                className="inline-flex rounded border border-[#C7D7C0] bg-[#ECFDF5] px-2 py-0.5 font-mono text-[10.5px] font-bold text-[#14532D]"
                              >
                                {code}
                              </span>
                            ))}
                            {partnerIds.length > 3 && (
                              <span className="text-[10.5px] font-semibold text-[#43594A]">
                                +{partnerIds.length - 3} more
                              </span>
                            )}
                          </div>
                          <p className="text-[10.5px] text-[#43594A]">
                            {entries.length} approved franchise{entries.length === 1 ? '' : 's'}
                          </p>
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right align-top font-mono font-bold text-[#0F2417] tabular-nums">
                      {formatINR(totalEarned)}
                    </td>
                    <td className="px-4 py-3 text-right align-top">
                      <button
                        type="button"
                        onClick={() => setDetailLevel(levelTier.level)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#14532D]/30 bg-[#EBF4E4] px-2.5 py-1 text-[11px] font-bold text-[#14532D] hover:bg-[#14532D] hover:text-white transition-colors whitespace-nowrap"
                      >
                        <Eye className="h-3 w-3" />
                        {viewDetailLabel}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-[#C7D7C0] bg-[#E9F0E4] font-bold text-[#0F2417]">
                  <td className="px-4 py-2.5 font-mono text-[#14532D]">L1–L5 Total</td>
                  <td className="px-4 py-2.5 text-right font-mono text-[#14532D]">
                    {totalFiveLevelRatePct}%
                  </td>
                  <td className="px-4 py-2.5 text-xs text-[#43594A]">
                    {realFranchisePayouts.length} Verified Franchise{' '}
                    {realFranchisePayouts.length === 1 ? 'Payout' : 'Payouts'}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-[#14532D] tabular-nums">
                    {formatINR(totalRealFranchiseEarned)}
                  </td>
                  <td className="px-4 py-2.5" />
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
      )}

      {/* Franchise Level Payout Detail Modal (Desktop Modal + Mobile Bottom Sheet) */}
      {selectedLevelDetail && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Franchise Level ${selectedLevelDetail.levelTier.level} Details`}
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#071F10]/60 sm:items-center sm:p-4 backdrop-blur-xs"
        >
          <div className="max-h-[88vh] w-full max-w-3xl overflow-hidden rounded-t-3xl border border-[#C7D7C0] bg-[#FCFDFA] shadow-2xl sm:rounded-3xl">
            <div className="flex items-center justify-between border-b border-[#DCE5D5] bg-[#0A3D12] px-5 py-4 text-white">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#FACC15]">
                  Franchise Level {selectedLevelDetail.levelTier.level} ·{' '}
                  {selectedLevelDetail.levelTier.commissionRatePct}% Rate
                </p>
                <h3 className="font-display text-base font-bold sm:text-lg">
                  {selectedLevelDetail.levelTier.tierLabel} — Partner ID Breakdown
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDetailLevel(null)}
                aria-label="Close franchise level details"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-white hover:bg-white/25"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[72vh] overflow-y-auto p-4 sm:p-6 space-y-4">
              <div className="grid grid-cols-3 gap-2.5 rounded-2xl border border-[#DCE5D5] bg-[#F3F8EE] p-3.5 text-center sm:text-left">
                <div>
                  <p className="text-[10.5px] font-semibold text-[#43594A]">Rate</p>
                  <p className="font-mono text-base font-bold text-[#14532D] sm:text-lg">
                    {selectedLevelDetail.levelTier.commissionRatePct}%
                  </p>
                </div>
                <div>
                  <p className="text-[10.5px] font-semibold text-[#43594A]">Franchises</p>
                  <p className="font-mono text-base font-bold text-[#0F2417] sm:text-lg">
                    {selectedLevelDetail.entries.length}
                  </p>
                </div>
                <div>
                  <p className="text-[10.5px] font-semibold text-[#43594A]">Your Income</p>
                  <p className="font-mono text-base font-bold text-[#15803D] sm:text-lg">
                    {formatINR(selectedLevelDetail.totalEarned)}
                  </p>
                </div>
              </div>

              {selectedLevelDetail.entries.length === 0 ? (
                <div className="rounded-2xl border border-[#DCE5D5] bg-[#F7FAF3] p-6 text-center">
                  <p className="text-sm font-semibold text-[#0F2417]">
                    No approved franchise income at Level {selectedLevelDetail.levelTier.level} yet.
                  </p>
                  <p className="mt-1 text-xs text-[#43594A]">
                    When a member on your Level {selectedLevelDetail.levelTier.level} opens a district franchise and Admin approves it, their Partner ID, franchise package amount, and your earned commission will appear here.
                  </p>
                </div>
              ) : (
                <>
                  {/* Desktop Table */}
                  <div className="hidden sm:block max-h-72 overflow-auto rounded-2xl border border-[#DCE5D5]">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#DCE5D5] bg-[#F3F8EE] text-[#14532D]">
                          <th className="px-4 py-2.5 font-bold">Partner ID</th>
                          <th className="px-4 py-2.5 font-bold">Franchise Buyer &amp; District</th>
                          <th className="px-4 py-2.5 text-right font-bold">Franchise Amount</th>
                          <th className="px-4 py-2.5 text-right font-bold">Rate</th>
                          <th className="px-4 py-2.5 text-right font-bold">Your Income</th>
                          <th className="px-4 py-2.5 text-right font-bold">Date</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E6EBE1]">
                        {selectedLevelDetail.entries.map((entry) => (
                          <tr key={entry.id} className="hover:bg-[#F7FAF3]">
                            <td className="px-4 py-3 font-mono font-bold text-[#14532D]">
                              {entry.buyerMemberCode}
                            </td>
                            <td className="px-4 py-3">
                              <p className="font-semibold text-[#0F2417]">{entry.buyerName}</p>
                              <p className="text-[11px] text-[#43594A]">
                                {entry.districtName}, {entry.stateName}
                              </p>
                            </td>
                            <td className="px-4 py-3 text-right font-mono font-semibold text-[#0F2417]">
                              {formatINR(entry.franchiseAmount)}
                            </td>
                            <td className="px-4 py-3 text-right font-mono text-[#15803D]">
                              {entry.ratePct || selectedLevelDetail.levelTier.commissionRatePct}%
                            </td>
                            <td className="px-4 py-3 text-right font-mono font-bold text-[#15803D]">
                              +{formatINR(entry.earnedAmount)}
                            </td>
                            <td className="px-4 py-3 text-right text-[11px] text-[#43594A]">
                              {formatFranchisePayoutDate(entry.createdAt)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Card List */}
                  <div className="space-y-2 sm:hidden">
                    {selectedLevelDetail.entries.map((entry) => (
                      <div
                        key={entry.id}
                        className="rounded-2xl border border-[#DCE5D5] bg-white p-3 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <span className="inline-block rounded-md bg-[#ECFDF5] px-2 py-0.5 font-mono text-[11px] font-bold text-[#14532D]">
                              ID: {entry.buyerMemberCode}
                            </span>
                            <p className="mt-1 text-xs font-bold text-[#0F2417]">{entry.buyerName}</p>
                            <p className="text-[11px] text-[#43594A]">
                              {entry.districtName}, {entry.stateName} ·{' '}
                              {formatFranchisePayoutDate(entry.createdAt)}
                            </p>
                          </div>
                          <span className="font-mono text-sm font-bold text-[#15803D]">
                            +{formatINR(entry.earnedAmount)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between border-t border-[#E6EBE1] pt-2 text-[11px] text-[#43594A]">
                          <span>
                            Franchise Value:{' '}
                            <strong className="font-mono text-[#0F2417]">
                              {formatINR(entry.franchiseAmount)}
                            </strong>
                          </span>
                          <span>
                            Rate:{' '}
                            <strong className="font-mono text-[#15803D]">
                              {entry.ratePct || selectedLevelDetail.levelTier.commissionRatePct}%
                            </strong>
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setDetailLevel(null)}
                  className="w-full rounded-xl bg-[#14532D] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#0F3F22] sm:w-auto"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
