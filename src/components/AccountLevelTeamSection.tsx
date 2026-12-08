import React, { useMemo, useState } from 'react';
import { ArrowRight, Eye, RefreshCw, Users, X } from 'lucide-react';
import { useApp } from '../core/AppContext';
import { formatFranchisePayoutDate } from '../core/franchisePayoutUtils';
import { formatINR } from '../core/i18n';
import {
  computeRealLevelStats,
  countMemberDirects,
  isLevelUnlockedForDirects,
} from '../core/mlmUnlockRules';

interface AccountLevelTeamSectionProps {
  compact?: boolean;
  onOpenMlmPlan?: () => void;
}

type StatusFilter = 'all' | 'active' | 'non_active';

export const AccountLevelTeamSection: React.FC<AccountLevelTeamSectionProps> = ({
  compact = false,
  onOpenMlmPlan,
}) => {
  const {
    authUser,
    profile,
    mlmLevels,
    genealogyNodes,
    commissions,
    language,
    refreshWorkspace,
    showToast,
  } = useApp();
  const [detailLevel, setDetailLevel] = useState<number | null>(null);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [refreshing, setRefreshing] = useState(false);

  const handleManualSync = async () => {
    setRefreshing(true);
    try {
      await refreshWorkspace();
      showToast(language === 'hi' ? 'टीम रिकॉर्ड अपडेट हो गया।' : 'Team records synced.');
    } finally {
      setRefreshing(false);
    }
  };

  const realLevels = useMemo(
    () => computeRealLevelStats(profile?.uid, mlmLevels, genealogyNodes, commissions),
    [commissions, genealogyNodes, mlmLevels, profile?.uid],
  );

  const directCount = useMemo(
    () => countMemberDirects(profile?.uid, genealogyNodes),
    [genealogyNodes, profile?.uid],
  );

  const totals = useMemo(() => {
    return realLevels.reduce(
      (acc, row) => {
        acc.total += row.membersCount;
        acc.active += row.activeMembersCount;
        acc.nonActive += row.nonActiveMembersCount;
        acc.earned += row.earnedInr;
        return acc;
      },
      { total: 0, active: 0, nonActive: 0, earned: 0 },
    );
  }, [realLevels]);

  const selectedLevel = useMemo(
    () => realLevels.find((r) => r.level === detailLevel) || null,
    [realLevels, detailLevel],
  );

  const filteredMembers = useMemo(() => {
    if (!selectedLevel) return [];
    if (statusFilter === 'active') {
      return selectedLevel.members.filter((m) => m.status === 'active');
    }
    if (statusFilter === 'non_active') {
      return selectedLevel.members.filter((m) => m.status !== 'active');
    }
    return selectedLevel.members;
  }, [selectedLevel, statusFilter]);

  if (!authUser || !profile) {
    return null;
  }

  const openLevelDetail = (levelNum: number) => {
    setStatusFilter('all');
    setDetailLevel(levelNum);
  };

  const viewDetailLabel = language === 'hi' ? 'विवरण देखें' : 'View Detail';

  return (
    <>
      {compact ? (
        <section className="rounded-3xl border border-[#C7D7C0] bg-[#F7FAF3] p-4 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[#0F2417]">
                <Users className="h-4 w-4 shrink-0 text-[#14532D]" />
                <h3 className="text-sm font-bold">10-Level Team &amp; Active Status</h3>
              </div>
              <p className="mt-0.5 text-[11px] text-[#43594A]">
                See every registered referral per level — including Non-Active members who have not purchased yet.
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={refreshing}
                onClick={() => void handleManualSync()}
                aria-label="Refresh team records"
                className="inline-flex items-center gap-1 rounded-md border border-[#C7D7C0] bg-[#FCFDFA] px-2 py-1 text-[10px] font-semibold text-[#14532D] disabled:opacity-50"
              >
                <RefreshCw className={`h-3 w-3 ${refreshing ? 'animate-spin' : ''}`} />
              </button>
              <span className="shrink-0 rounded-md bg-[#E9F0E4] px-2 py-0.5 font-mono text-[10.5px] font-bold text-[#14532D]">
                {totals.total} Team
              </span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 rounded-2xl bg-[#0B311A] p-3 text-center text-white">
            <div>
              <span className="block text-[10px] text-[#B7D2B0]">Active</span>
              <span className="font-mono text-sm font-bold text-emerald-300 tabular-nums">
                {totals.active}
              </span>
            </div>
            <div>
              <span className="block text-[10px] text-[#B7D2B0]">Non-Active</span>
              <span className="font-mono text-sm font-bold text-amber-300 tabular-nums">
                {totals.nonActive}
              </span>
            </div>
            <div>
              <span className="block text-[10px] text-[#B7D2B0]">Level Income</span>
              <span className="font-mono text-sm font-bold text-[#FACC15] tabular-nums">
                {formatINR(totals.earned)}
              </span>
            </div>
          </div>

          <div className="divide-y divide-[#DCE6D6] rounded-2xl border border-[#DCE6D6] bg-[#FCFDFA] px-3">
            {realLevels.map((row) => {
              const isOpen = isLevelUnlockedForDirects(row, directCount);
              return (
                <div key={row.level} className="py-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-[#0F2417]">
                        Level {row.level} · {row.commissionRatePct}%
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[9.5px] font-bold ${
                          isOpen ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                        }`}
                      >
                        {isOpen ? 'OPEN' : 'LOCKED'}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px]">
                      <span className="font-mono font-semibold text-[#0F2417]">
                        Total: {row.membersCount}
                      </span>
                      <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono font-bold text-emerald-800">
                        Active: {row.activeMembersCount}
                      </span>
                      <span className="rounded bg-amber-100 px-1.5 py-0.5 font-mono font-bold text-amber-900">
                        Non-Active: {row.nonActiveMembersCount}
                      </span>
                    </div>
                  </div>

                  <div className="shrink-0 flex flex-col items-end gap-1">
                    <span className="font-mono text-xs font-bold text-[#14532D] tabular-nums">
                      {formatINR(row.earnedInr)}
                    </span>
                    <button
                      type="button"
                      onClick={() => openLevelDetail(row.level)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#14532D]/30 bg-[#EBF4E4] px-2.5 py-1 text-[10.5px] font-bold text-[#14532D] active:scale-[0.97]"
                    >
                      <Eye className="h-3 w-3" />
                      {viewDetailLabel}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {onOpenMlmPlan && (
            <button
              type="button"
              onClick={onOpenMlmPlan}
              className="flex h-10 w-full items-center justify-center gap-1.5 rounded-2xl border border-[#C7D7C0] bg-[#E9F0E4] text-xs font-bold text-[#14532D] active:scale-[0.98]"
            >
              Open Full 10-Level Chart
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          )}
        </section>
      ) : (
        <section className="rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] p-6">
          <div className="flex flex-col gap-4 border-b border-[#DCE6D6] pb-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex items-center gap-2 text-[#0F2417]">
                <Users className="h-4 w-4 text-[#14532D]" />
                <h3 className="text-base font-semibold">10-Level Referral Team &amp; Active / Non-Active Status</h3>
              </div>
              <p className="mt-1 text-xs text-[#43594A]">
                Every registered user in your downline across Levels 1–10 appears below, showing Active vs Non-Active (not purchased yet) counts and earned income.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <div className="rounded-lg border border-[#C7D7C0] bg-[#E9F0E4] px-3 py-1.5">
                <span className="block text-[10px] text-[#43594A]">Total Team</span>
                <span className="font-mono text-sm font-bold text-[#0F2417] tabular-nums">
                  {totals.total}
                </span>
              </div>
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5">
                <span className="block text-[10px] text-emerald-800">Active</span>
                <span className="font-mono text-sm font-bold text-emerald-800 tabular-nums">
                  {totals.active}
                </span>
              </div>
              <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5">
                <span className="block text-[10px] text-amber-900">Non-Active</span>
                <span className="font-mono text-sm font-bold text-amber-900 tabular-nums">
                  {totals.nonActive}
                </span>
              </div>
              <div className="rounded-lg border border-[#C7D7C0] bg-[#E9F0E4] px-3 py-1.5">
                <span className="block text-[10px] text-[#43594A]">Real Level Income</span>
                <span className="font-mono text-sm font-bold text-[#14532D] tabular-nums">
                  {formatINR(totals.earned)}
                </span>
              </div>
              <button
                type="button"
                disabled={refreshing}
                onClick={() => void handleManualSync()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 py-2 text-xs font-semibold text-[#14532D] hover:bg-[#E9F0E4] disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                {refreshing ? 'Syncing...' : 'Refresh'}
              </button>
              {onOpenMlmPlan && (
                <button
                  type="button"
                  onClick={onOpenMlmPlan}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#0D361E] px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-[#14532D] transition-colors shrink-0"
                >
                  Full 10-Level Chart
                  <ArrowRight className="h-3.5 w-3.5 text-[#FACC15]" />
                </button>
              )}
            </div>
          </div>

          <div className="mt-4 overflow-x-auto rounded-xl border border-[#DCE6D6] bg-[#FCFDFA]">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#C7D7C0] bg-[#E9F0E4] text-[#0F2417]">
                  <th className="px-4 py-2.5 font-semibold">Level &amp; Rate</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Total Users</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Active</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Non-Active</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Real Income (₹)</th>
                  <th className="px-4 py-2.5 text-right font-semibold">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#DCE6D6]">
                {realLevels.map((row) => {
                  const isOpen = isLevelUnlockedForDirects(row, directCount);
                  return (
                    <tr key={row.level} className="hover:bg-[#F3F8EE]">
                      <td className="px-4 py-2.5">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-[#14532D]">
                            Level {row.level} ({row.commissionRatePct}%)
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                              isOpen ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {isOpen ? 'OPEN' : 'LOCKED'}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#43594A]">
                          {language === 'hi' ? row.tierLabelHi : row.tierLabel}
                        </p>
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-semibold text-[#0F2417] tabular-nums">
                        {row.membersCount}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-bold text-emerald-700 tabular-nums">
                        {row.activeMembersCount}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-bold text-amber-700 tabular-nums">
                        {row.nonActiveMembersCount}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-bold text-[#14532D] tabular-nums">
                        {formatINR(row.earnedInr)}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => openLevelDetail(row.level)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#14532D]/30 bg-[#EBF4E4] px-2.5 py-1 text-[11px] font-bold text-[#14532D] hover:bg-[#14532D] hover:text-white transition-colors whitespace-nowrap"
                        >
                          <Eye className="h-3 w-3" />
                          {viewDetailLabel}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="border-t border-[#C7D7C0] bg-[#E9F0E4] font-bold text-[#0F2417]">
                  <td className="px-4 py-2.5 font-mono text-[#14532D]">L1–L10 Total</td>
                  <td className="px-4 py-2.5 text-right font-mono tabular-nums">{totals.total}</td>
                  <td className="px-4 py-2.5 text-right font-mono text-emerald-800 tabular-nums">
                    {totals.active}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-amber-800 tabular-nums">
                    {totals.nonActive}
                  </td>
                  <td className="px-4 py-2.5 text-right font-mono text-[#14532D] tabular-nums">
                    {formatINR(totals.earned)}
                  </td>
                  <td className="px-4 py-2.5" />
                </tr>
              </tfoot>
            </table>
          </div>
        </section>
      )}

      {selectedLevel && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Level ${selectedLevel.level} Team Details`}
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#071F10]/60 sm:items-center sm:p-4 backdrop-blur-xs"
        >
          <div className="max-h-[88vh] w-full max-w-3xl overflow-hidden rounded-t-3xl border border-[#C7D7C0] bg-[#FCFDFA] shadow-2xl sm:rounded-3xl">
            <div className="flex items-center justify-between border-b border-[#DCE5D5] bg-[#0A3D12] px-5 py-4 text-white">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#FACC15]">
                  Level {selectedLevel.level} · {selectedLevel.commissionRatePct}% Rate
                </p>
                <h3 className="font-display text-base font-bold sm:text-lg">
                  {language === 'hi' ? selectedLevel.tierLabelHi : selectedLevel.tierLabel} — Team &amp; Income
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDetailLevel(null)}
                aria-label="Close level team details"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-white hover:bg-white/25"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[72vh] overflow-y-auto p-4 sm:p-6 space-y-4">
              <div className="grid grid-cols-2 gap-2.5 rounded-2xl border border-[#DCE5D5] bg-[#F3F8EE] p-3.5 sm:grid-cols-4">
                <div>
                  <p className="text-[10.5px] font-semibold text-[#43594A]">Total Users</p>
                  <p className="font-mono text-base font-bold text-[#0F2417] tabular-nums">
                    {selectedLevel.membersCount}
                  </p>
                </div>
                <div>
                  <p className="text-[10.5px] font-semibold text-emerald-800">Active</p>
                  <p className="font-mono text-base font-bold text-emerald-700 tabular-nums">
                    {selectedLevel.activeMembersCount}
                  </p>
                </div>
                <div>
                  <p className="text-[10.5px] font-semibold text-amber-900">Non-Active</p>
                  <p className="font-mono text-base font-bold text-amber-700 tabular-nums">
                    {selectedLevel.nonActiveMembersCount}
                  </p>
                </div>
                <div>
                  <p className="text-[10.5px] font-semibold text-[#43594A]">Your Income</p>
                  <p className="font-mono text-base font-bold text-[#14532D] tabular-nums">
                    {formatINR(selectedLevel.earnedInr)}
                  </p>
                </div>
              </div>

              {/* Filter Tabs for Active vs Non-Active */}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#14532D]">
                  Team Members at Level {selectedLevel.level}
                </h4>
                <div className="inline-flex rounded-xl border border-[#C7D7C0] bg-[#E9F0E4] p-0.5 text-[11px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setStatusFilter('all')}
                    className={`rounded-lg px-2.5 py-1 transition-colors ${
                      statusFilter === 'all' ? 'bg-[#14532D] text-white' : 'text-[#2E4B38]'
                    }`}
                  >
                    All ({selectedLevel.membersCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatusFilter('active')}
                    className={`rounded-lg px-2.5 py-1 transition-colors ${
                      statusFilter === 'active' ? 'bg-emerald-700 text-white' : 'text-emerald-900'
                    }`}
                  >
                    Active ({selectedLevel.activeMembersCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setStatusFilter('non_active')}
                    className={`rounded-lg px-2.5 py-1 transition-colors ${
                      statusFilter === 'non_active' ? 'bg-amber-700 text-white' : 'text-amber-900'
                    }`}
                  >
                    Non-Active ({selectedLevel.nonActiveMembersCount})
                  </button>
                </div>
              </div>

              {filteredMembers.length === 0 ? (
                <div className="rounded-2xl border border-[#DCE5D5] bg-[#F7FAF3] p-5 text-center">
                  <p className="text-xs font-semibold text-[#0F2417]">
                    No members match this filter at Level {selectedLevel.level}.
                  </p>
                </div>
              ) : (
                <div className="grid gap-2 sm:grid-cols-2">
                  {filteredMembers.map((m) => {
                    const isActive = m.status === 'active';
                    return (
                      <div
                        key={m.uid}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[#DCE5D5] bg-white px-3.5 py-2.5 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <p className="truncate font-semibold text-[#0F2417]">{m.displayName}</p>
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
                          <p className="mt-0.5 font-mono text-[11px] font-bold text-[#14532D]">
                            {m.memberCode}
                            {m.joinedMonth ? ` · ${m.joinedMonth}` : ''}
                          </p>
                        </div>
                        <span className="shrink-0 font-mono text-[11px] font-bold text-[#43594A] tabular-nums">
                          {formatINR(m.personalSales)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              {selectedLevel.payouts.length > 0 && (
                <div className="space-y-2 border-t border-[#DCE6D6] pt-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#14532D]">
                    Real Commissions Received ({selectedLevel.payouts.length})
                  </h4>
                  <div className="space-y-2">
                    {selectedLevel.payouts.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-2 rounded-xl border border-[#DCE5D5] bg-[#F7FAF3] px-3.5 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-mono text-[11px] font-bold text-[#14532D]">
                            ID: {p.sourceMemberCode} · {p.sourceMemberName}
                          </p>
                          <p className="truncate text-[11px] text-[#43594A]">{p.description}</p>
                        </div>
                        <div className="shrink-0 text-right">
                          <p className="font-mono font-bold text-[#15803D] tabular-nums">
                            +{formatINR(p.amount)}
                          </p>
                          <p className="text-[10px] text-[#6B7280]">
                            {formatFranchisePayoutDate(p.createdAt)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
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
