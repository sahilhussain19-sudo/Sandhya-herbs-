import React from 'react';
import { ArrowRight, CheckCircle2, Clock, Lock, QrCode, Sparkles, Wallet } from 'lucide-react';
import { useApp } from '../core/AppContext';
import { formatINR } from '../core/i18n';

interface JoiningPackagesGridProps {
  variant?: 'compact' | 'full';
  onActivateStarter?: () => void;
  autoAddStarter?: boolean;
  onToggleAutoAddStarter?: (checked: boolean) => void;
}

export const JoiningPackagesGrid: React.FC<JoiningPackagesGridProps> = ({
  variant = 'full',
  onActivateStarter,
  autoAddStarter = true,
  onToggleAutoAddStarter,
}) => {
  const {
    authUser,
    profile,
    orders,
    depositRequests,
    language,
    joiningPackages,
    activateStarterPackage,
    openPackageDepositModal,
    openAuthModal,
  } = useApp();

  const hasStarterActivated =
    Boolean(authUser) &&
    (orders.some((o) => o.summary.includes('1,500 Starter') || o.subtotal === 1500) ||
      (profile?.personalSales ?? 0) >= 1500);

  const pendingStarterDeposit = authUser
    ? depositRequests.find((d) => d.status === 'pending' && d.amount === 1500)
    : undefined;

  const canPayFromWallet = Boolean(authUser && profile && profile.walletBalance >= 1500 && !hasStarterActivated);

  const handleOpenDepositForPackage = () => {
    if (!authUser) {
      openAuthModal('signup');
      return;
    }
    openPackageDepositModal({
      amount: 1500,
      lockAmount: true,
      purchaseLock: { type: 'starter_package' },
      tab: 'deposit',
      contextLabel: '₹1,500 Starter Wellness Package',
    });
  };

  const handleConfirmFromWallet = () => {
    activateStarterPackage();
    if (onActivateStarter) {
      onActivateStarter();
    }
  };

  if (variant === 'compact') {
    return (
      <div className="rounded-xl border border-[#DCE5D5] bg-[#F4F7F0] p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-bold text-[#0F2417]">
            Concept Joining Packages (4 Tiers)
          </p>
          <span className="rounded-md bg-[#145A1A] px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-[#FACC15]">
            ONLY ₹1,500 ACTIVE
          </span>
        </div>

        <div className="mt-2 grid grid-cols-2 gap-1.5">
          {joiningPackages.map((pkg) => {
            const tierName =
              language === 'hi' ? pkg.tierNameHi : language === 'hg' ? pkg.tierNameHg : pkg.tierName;

            if (pkg.active) {
              return (
                <div
                  key={pkg.id}
                  className="rounded-lg border-2 border-[#145A1A] bg-[#FCFDFA] p-2 shadow-2xs"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono text-xs font-extrabold text-[#145A1A] tabular-nums">
                      {formatINR(pkg.priceInr)}
                    </span>
                    <span className="inline-flex items-center gap-0.5 rounded-md bg-[#EBF4E4] px-1 py-0.5 text-[9px] font-bold text-[#145A1A]">
                      <CheckCircle2 className="h-2.5 w-2.5" />
                      ACTIVE
                    </span>
                  </div>
                  <p className="mt-1 truncate text-[10px] font-bold text-[#111827]">{tierName}</p>
                  <p className="text-[9px] font-medium text-[#166534]">
                    QR/UPI Deposit + UTR
                  </p>
                </div>
              );
            }

            return (
              <button
                key={pkg.id}
                type="button"
                disabled
                aria-disabled="true"
                title="Locked — Coming Soon"
                className="cursor-not-allowed rounded-lg border border-[#DCE5D5] bg-[#EEF2EB] p-2 text-left opacity-75"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono text-xs font-bold text-[#4B5563] tabular-nums">
                    {formatINR(pkg.priceInr)}
                  </span>
                  <span className="inline-flex items-center gap-0.5 rounded-md bg-[#DDE4DA] px-1 py-0.5 text-[9px] font-semibold text-[#4B5563]">
                    <Lock className="h-2.5 w-2.5" />
                    LOCKED
                  </span>
                </div>
                <p className="mt-1 truncate text-[10px] font-semibold text-[#374151]">{tierName}</p>
                <p className="text-[9px] text-[#6B7280]">Coming Soon</p>
              </button>
            );
          })}
        </div>

        {onToggleAutoAddStarter && (
          <label className="mt-2.5 flex cursor-pointer items-center gap-2 rounded-lg border border-[#C7D7C0] bg-[#FCFDFA] px-2.5 py-1.5 text-[10.5px] font-medium text-[#111827]">
            <input
              type="checkbox"
              checked={autoAddStarter}
              onChange={(e) => onToggleAutoAddStarter(e.target.checked)}
              className="h-3.5 w-3.5 rounded accent-[#145A1A]"
            />
            <span>Open ₹1,500 QR &amp; UTR deposit form immediately after signup</span>
          </label>
        )}
      </div>
    );
  }

  return (
    <section className="rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] p-5 sm:p-6">
      <div className="flex flex-col gap-3 border-b border-[#DCE6D6] pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-md bg-[#EBF4E4] px-2.5 py-1 text-[11px] font-bold text-[#145A1A]">
            <Sparkles className="h-3.5 w-3.5 text-[#CA8A04]" />
            <span>4-Tier Joining Packages</span>
          </div>
          <h2 className="mt-2 font-display text-xl font-bold tracking-tight text-[#0F2417] sm:text-2xl">
            {language === 'hi' ? 'कॉन्सेप्ट जॉइनिंग पैकेज चुनें' : 'Concept Joining Packages'}
          </h2>
          <p className="mt-1 text-xs text-[#43594A] sm:text-sm">
            {language === 'hi'
              ? 'अभी केवल ₹1,500 स्टार्टर पैकेज सक्रिय है। जॉइन करने पर QR कोड, कॉपी करने योग्य UPI और UTR सबमिट करने का डिपॉज़िट फॉर्म खुलेगा।'
              : 'Only the ₹1,500 Starter Wellness Package is active. Joining opens the verified QR/UPI deposit & UTR form for Admin approval.'}
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="rounded-md border border-[#145A1A]/30 bg-[#EBF4E4] px-2.5 py-1 font-mono font-bold text-[#145A1A]">
            1 Active · 3 Locked
          </span>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {joiningPackages.map((pkg) => {
          const tierName = language === 'hi' ? pkg.tierNameHi : pkg.tierName;
          const tagline = language === 'hi' ? pkg.taglineHi : pkg.tagline;
          const badge = language === 'hi' ? pkg.badgeLabelHi : pkg.badgeLabel;

          if (pkg.active) {
            return (
              <div
                key={pkg.id}
                className="relative flex flex-col justify-between rounded-2xl border-2 border-[#145A1A] bg-gradient-to-b from-[#EEF7E7] to-[#FCFDFA] p-4 shadow-md ring-2 ring-[#EAB308]/45"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 rounded-md bg-[#145A1A] px-2 py-0.5 text-[10px] font-bold tracking-wide text-[#FACC15]">
                      <CheckCircle2 className="h-3 w-3" />
                      {badge}
                    </span>
                    {hasStarterActivated && (
                      <span className="rounded-md bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                        Activated
                      </span>
                    )}
                  </div>

                  <p className="mt-3 font-mono text-2xl font-extrabold text-[#0F2417] tabular-nums">
                    {formatINR(pkg.priceInr)}
                  </p>
                  <h3 className="mt-1 text-sm font-bold text-[#145A1A]">{tierName}</h3>
                  <p className="mt-1 text-[11px] leading-snug text-[#374151]">{tagline}</p>

                  <div className="mt-3 rounded-lg border border-[#CBE0BD] bg-[#EBF4E4] px-2.5 py-1.5 font-mono text-[11px] font-semibold text-[#145A1A]">
                    Sponsor Direct: +{formatINR(pkg.directCommissionInr)}
                  </div>

                  {pendingStarterDeposit && (
                    <div className="mt-2.5 flex items-start gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 text-[10.5px] font-semibold text-amber-900">
                      <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
                      <span>
                        UTR <span className="font-mono">{pendingStarterDeposit.utrNumber}</span> pending Admin approval
                      </span>
                    </div>
                  )}

                  <ul className="mt-3 space-y-1.5">
                    {pkg.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-1.5 text-[11px] text-[#1F2937]">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#145A1A]" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="mt-4 space-y-2">
                  <button
                    type="button"
                    onClick={handleOpenDepositForPackage}
                    className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[#145A1A] px-3 text-xs font-bold text-white hover:bg-[#0E4413] active:scale-[0.98] transition-colors"
                  >
                    <QrCode className="h-3.5 w-3.5 text-[#FACC15]" />
                    <span>
                      {!authUser
                        ? 'Join ₹1,500 (QR & UTR)'
                        : pendingStarterDeposit
                          ? 'Submit Another UTR / Status'
                          : 'Deposit ₹1,500 (QR & UTR)'}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5 text-[#FACC15]" />
                  </button>

                  {canPayFromWallet && (
                    <button
                      type="button"
                      onClick={handleConfirmFromWallet}
                      className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-[#145A1A] bg-[#EBF4E4] px-3 text-[11px] font-bold text-[#145A1A] hover:bg-[#DCEAD2]"
                    >
                      <Wallet className="h-3.5 w-3.5" />
                      <span>Confirm Kit from Wallet ({formatINR(profile?.walletBalance || 0)})</span>
                    </button>
                  )}
                </div>
              </div>
            );
          }

          return (
            <div
              key={pkg.id}
              className="flex flex-col justify-between rounded-2xl border border-[#D4DED0] bg-[#EFF3EB] p-4 opacity-80"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-md bg-[#DCE3D8] px-2 py-0.5 text-[10px] font-bold tracking-wide text-[#4B5563]">
                    <Lock className="h-3 w-3" />
                    {badge}
                  </span>
                  <span className="font-mono text-[10px] font-semibold text-[#6B7280]">LOCKED</span>
                </div>

                <p className="mt-3 font-mono text-2xl font-bold text-[#4B5563] tabular-nums">
                  {formatINR(pkg.priceInr)}
                </p>
                <h3 className="mt-1 text-sm font-bold text-[#374151]">{tierName}</h3>
                <p className="mt-1 text-[11px] leading-snug text-[#5B665D]">{tagline}</p>

                <div className="mt-3 rounded-lg border border-[#DCE4D5] bg-[#E6ECE2] px-2.5 py-1.5 font-mono text-[11px] font-medium text-[#5B665D]">
                  Preview Sponsor: +{formatINR(pkg.directCommissionInr)}
                </div>

                <ul className="mt-3 space-y-1.5">
                  {pkg.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-1.5 text-[11px] text-[#5B665D]">
                      <Lock className="mt-0.5 h-3 w-3 shrink-0 text-[#6B7280]" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                disabled
                aria-disabled="true"
                className="mt-4 flex h-10 w-full cursor-not-allowed items-center justify-center gap-1.5 rounded-xl border border-[#CBD5C6] bg-[#DDE4DA] px-3 text-xs font-semibold text-[#5B665D]"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>Locked (Inactive)</span>
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
};
