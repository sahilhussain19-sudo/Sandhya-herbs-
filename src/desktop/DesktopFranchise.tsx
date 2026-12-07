import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Building2,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  Eye,
  Layers,
  MapPin,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Users,
  X,
} from 'lucide-react';
import { FranchiseClinicCarousel } from '../components/FranchiseClinicCarousel';
import { useApp } from '../core/AppContext';
import { copyToClipboard } from '../core/clipboard';
import {
  formatFranchisePayoutDate,
  groupFranchisePayoutsByLevel,
  OUTLET_REFERENCE_PATH,
  resolveFranchisePayouts,
} from '../core/franchisePayoutUtils';
import { formatINR } from '../core/i18n';
import { IndiaStateMap } from '../core/IndiaStateMap';
import {
  computeAllIndiaFranchiseSummary,
  resolveStateDistricts,
} from '../core/franchiseMapUtils';
import { INDIA_REAL_STATE_MAPS } from '../core/indiaDistrictMapsData';
import {
  DEFAULT_FRANCHISE_LEVELS,
  FRANCHISE_OWNER_BENEFITS,
} from '../core/seedData';
import type { FranchiseDistrictSlot } from '../core/types';

interface DesktopFranchiseProps {
  onBackToClinic: () => void;
  onOpenDashboard: () => void;
}

export const DesktopFranchise: React.FC<DesktopFranchiseProps> = ({
  onBackToClinic,
  onOpenDashboard,
}) => {
  const {
    authUser,
    profile,
    language,
    systemConfig,
    franchiseDistricts,
    franchiseLevels,
    franchiseInquiries,
    commissions,
    franchisePayoutDetails,
    openAuthModal,
    submitFranchiseInquiry,
    getReferralLink,
    showToast,
  } = useApp();

  const packageFee = systemConfig.franchisePackageFeeInr || 500000;
  const outlookImage = systemConfig.franchiseOutlookImageUrl || OUTLET_REFERENCE_PATH;

  const activeLevels = useMemo(() => {
    const list = franchiseLevels.length > 0 ? franchiseLevels : DEFAULT_FRANCHISE_LEVELS;
    return [...list].filter((l) => l.level >= 1 && l.level <= 5).sort((a, b) => a.level - b.level);
  }, [franchiseLevels]);

  const [selectedStateCode, setSelectedStateCode] = useState<string>('JH');
  const [selectedDistrictId, setSelectedDistrictId] = useState<string | null>('jh-dhanbad');
  const [detailLevelModal, setDetailLevelModal] = useState<number | null>(null);

  const totalFiveLevelRatePct = useMemo(
    () =>
      Math.round(
        activeLevels.reduce((sum, lvl) => sum + (Number(lvl.commissionRatePct) || 0), 0) * 100,
      ) / 100,
    [activeLevels],
  );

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

  const selectedLevelDetail = useMemo(
    () => levelBreakdown.find((b) => b.levelTier.level === detailLevelModal) || null,
    [levelBreakdown, detailLevelModal],
  );

  // Application form state
  const [appName, setAppName] = useState(profile?.displayName || '');
  const [appPhone, setAppPhone] = useState(profile?.phone || '');
  const [appDistrict, setAppDistrict] = useState('Ranchi');
  const [appSponsor, setAppSponsor] = useState(profile?.memberCode || '');
  const [appNotes, setAppNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submittedOk, setSubmittedOk] = useState(false);

  const selectedState = useMemo(
    () =>
      INDIA_REAL_STATE_MAPS.find((s) => s.stateCode === selectedStateCode) ||
      INDIA_REAL_STATE_MAPS[0],
    [selectedStateCode],
  );

  const allIndiaSummary = useMemo(
    () => computeAllIndiaFranchiseSummary(franchiseDistricts),
    [franchiseDistricts],
  );
  const totalOpenCentres = allIndiaSummary.openCount;
  const totalVacantDistricts = allIndiaSummary.vacantCount;

  const handleSelectState = (code: string) => {
    setSelectedStateCode(code);
    const st = INDIA_REAL_STATE_MAPS.find((s) => s.stateCode === code) || INDIA_REAL_STATE_MAPS[0];
    const resolved = resolveStateDistricts(st, franchiseDistricts);
    const firstVacant = resolved.find((r) => r.slot.status === 'vacant');
    const pick = firstVacant || resolved[0] || null;
    setSelectedDistrictId(pick ? pick.slot.id : null);
    if (pick) setAppDistrict(pick.slot.districtName);
  };

  const handleApplyForDistrict = (slot: FranchiseDistrictSlot) => {
    setSelectedStateCode(slot.stateCode);
    setSelectedDistrictId(slot.id);
    setAppDistrict(slot.districtName);
    document.getElementById('franchise-apply-form')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSubmitInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    setSubmittedOk(false);
    setSubmitting(true);
    try {
      await submitFranchiseInquiry({
        applicantName: appName || profile?.displayName || '',
        phone: appPhone,
        stateCode: selectedState.stateCode,
        stateName: selectedState.stateName,
        districtName: appDistrict,
        sponsorCode: appSponsor,
        notes: appNotes,
      });
      setSubmittedOk(true);
      setAppNotes('');
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to submit application.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyFranchiseInvite = async () => {
    const link = getReferralLink(profile?.memberCode);
    const codePart = profile?.memberCode ? ` with my code ${profile.memberCode}` : '';
    await copyToClipboard(
      `Open a SandhyaHerbs Physiotherapy & Ayurveda Franchise in your district and earn across 5 levels in ₹ Rupees! Join${codePart}: ${link}`,
    );
    showToast('Franchise referral link copied.');
  };

  return (
    <div className="min-h-screen bg-[#FAFBF8] text-[#111827]">
      {/* Standalone Franchise Top Header */}
      <header className="sticky top-0 z-30 border-b border-[#E6EBE1] bg-[#FCFDFA]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-6 py-3.5">
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={onBackToClinic}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#DCE5D5] bg-[#F7FAF3] px-3 py-1.5 text-xs font-semibold text-[#145A1A] hover:bg-[#EBF3E6] whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Clinic
            </button>
            <span className="font-brand text-lg font-black tracking-tight whitespace-nowrap shrink-0">
              <span className="text-[#254D32]">SandhyaHerbs</span>{' '}
              <span className="text-[#4E2A14]">Franchise Portal</span>
            </span>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => document.getElementById('franchise-map-section')?.scrollIntoView({ behavior: 'smooth' })}
              className="rounded-lg border border-[#EAB308]/60 bg-[#FEF9C3] px-3.5 py-2 text-xs font-bold text-[#713F12] hover:bg-[#FEF08A] whitespace-nowrap"
            >
              State Map
            </button>
            <button
              type="button"
              onClick={onOpenDashboard}
              className="rounded-lg bg-[#145A1A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0E4413] whitespace-nowrap"
            >
              {authUser ? 'Partner Dashboard' : 'Member Login'}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-12 px-6 py-8">
        {/* SECTION 1: HERO + PHYSIOTHERAPY OUTLOOK PHOTO */}
        <section className="grid gap-8 rounded-3xl border border-[#DCE5D5] bg-[#FCFDFA] p-6 lg:grid-cols-12 lg:p-8">
          <div className="flex flex-col justify-between space-y-6 lg:col-span-5">
            <div>
              <p className="inline-flex items-center gap-1.5 rounded-md border border-[#EAB308]/50 bg-[#FEFCE8] px-2.5 py-1 text-[11px] font-bold text-[#854D0E]">
                <Building2 className="h-3.5 w-3.5" />
                Separate Franchise Model · Strictly 5-Level ₹ Income
              </p>

              <h1 className="mt-3 font-display text-3xl font-bold leading-tight text-[#111827] lg:text-[2.55rem]">
                Open a Certified <span className="text-[#145A1A]">Physiotherapy &amp; Ayurveda</span> Centre in Your District
              </h1>

              <p className="mt-3 text-sm leading-relaxed text-[#374151]">
                Complete clinic exterior outlook, equipment blueprint, exclusive district rights, and a dedicated 5-level direct Rupee referral structure for sponsors.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-3 border-y border-[#E6EBE1] py-4">
              <div>
                <p className="font-mono text-lg font-bold text-[#145A1A]">{formatINR(packageFee)}</p>
                <p className="text-[11px] text-[#4B5563]">Setup Package</p>
              </div>
              <div>
                <p className="font-mono text-lg font-bold text-[#15803D]">{totalOpenCentres}</p>
                <p className="text-[11px] text-[#4B5563]">Outlets Booked</p>
              </div>
              <div>
                <p className="font-mono text-lg font-bold text-[#B45309]">{totalVacantDistricts}</p>
                <p className="text-[11px] text-[#4B5563]">Vacant Slots</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => document.getElementById('franchise-map-section')?.scrollIntoView({ behavior: 'smooth' })}
                className="inline-flex items-center gap-2 rounded-xl bg-[#145A1A] px-5 py-3 text-xs font-bold text-white hover:bg-[#0E4413]"
              >
                <MapPin className="h-4 w-4 text-[#FACC15]" />
                Check State Map (Booked / Vacant)
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleCopyFranchiseInvite}
                className="inline-flex items-center gap-2 rounded-xl border border-[#C7D7C0] bg-[#F5F8F1] px-4 py-3 text-xs font-bold text-[#145A1A] hover:bg-[#E9F0E4]"
              >
                <Copy className="h-4 w-4" />
                Copy Referral Link
              </button>
            </div>
          </div>

          {/* Physiotherapy Centre Outlet & Treatment Carousel */}
          <div className="lg:col-span-7">
            <FranchiseClinicCarousel primaryOutletUrl={outlookImage} />
          </div>
        </section>

        {/* SECTION 2: FRANCHISE OWNER BENEFITS */}
        <section className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#145A1A]">
                01 · Franchise Owner Benefits
              </p>
              <h2 className="mt-1 font-display text-2xl font-bold text-[#111827]">
                What Benefits Does a Franchise Owner Receive?
              </h2>
            </div>
            <span className="text-xs font-semibold text-[#4B5563]">
              Turnkey District Clinic Setup · Zero Hidden Royalty
            </span>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {FRANCHISE_OWNER_BENEFITS.map((item, idx) => (
              <div
                key={item.id}
                className="flex flex-col justify-between rounded-2xl border border-[#DCE5D5] bg-[#FCFDFA] p-5"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-[#145A1A]">0{idx + 1}</span>
                    {idx === 0 && <ShieldCheck className="h-5 w-5 text-[#145A1A]" />}
                    {idx === 1 && <Stethoscope className="h-5 w-5 text-[#145A1A]" />}
                    {idx === 2 && <Award className="h-5 w-5 text-[#145A1A]" />}
                    {idx === 3 && <ClipboardCheck className="h-5 w-5 text-[#145A1A]" />}
                  </div>
                  <h3 className="mt-3 font-display text-base font-bold text-[#111827]">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#4B5563]">
                    {item.desc}
                  </p>
                </div>
                <p className="mt-4 border-t border-[#E6EBE1] pt-3 text-[11px] font-semibold text-[#15803D]">
                  Included in {formatINR(packageFee)} Package
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* SECTION 3: FRANCHISE REFERRAL BENEFITS — REAL 5-LEVEL EARNINGS & DRILLDOWN */}
        <section className="rounded-3xl border border-[#C7D7C0] bg-[#F3F8EE] p-6 lg:p-8">
          <div className="grid gap-8 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-8">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <p className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#145A1A]">
                    <Layers className="h-4 w-4" />
                    02 · Real 5-Level Franchise Income Tracker
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-bold text-[#111827]">
                    Your 5-Level Real Franchise Earnings
                  </h2>
                  <p className="mt-1.5 text-xs text-[#374151]">
                    Shows only your verified real Rupees (₹) earned across 5 Admin-controlled levels. Click View Details on any level to inspect which Partner ID opened a franchise, the franchise amount, and your earned commission.
                  </p>
                </div>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-[#DCE5D5] bg-[#FCFDFA]">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#DCE5D5] bg-[#0A3D12] text-white">
                      <th className="px-4 py-3 font-semibold">Level</th>
                      <th className="px-4 py-3 text-right font-semibold">Rate (%)</th>
                      <th className="px-4 py-3 font-semibold">Earned From Partner IDs</th>
                      <th className="px-4 py-3 text-right font-semibold">Your Real Income (₹)</th>
                      <th className="px-4 py-3 text-right font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E6EBE1]">
                    {levelBreakdown.map(({ levelTier, totalEarned, entries, partnerIds }) => (
                      <tr key={levelTier.id} className="hover:bg-[#F5F9F0]">
                        <td className="px-4 py-3.5 align-top">
                          <p className="font-mono font-bold text-[#145A1A]">
                            Level {levelTier.level}
                          </p>
                          <p className="text-[11px] text-[#4B5563]">{levelTier.tierLabel}</p>
                        </td>
                        <td className="px-4 py-3.5 text-right align-top font-mono font-bold text-[#15803D]">
                          {levelTier.commissionRatePct}%
                        </td>
                        <td className="px-4 py-3.5 align-top">
                          {!authUser ? (
                            <span className="text-[11px] text-[#6B7280]">Sign in to view IDs</span>
                          ) : entries.length === 0 ? (
                            <span className="text-[11px] text-[#6B7280]">No payout at this level yet</span>
                          ) : (
                            <div className="space-y-1">
                              <div className="flex flex-wrap gap-1">
                                {partnerIds.slice(0, 3).map((code) => (
                                  <span
                                    key={code}
                                    className="inline-flex rounded-md border border-[#C7D7C0] bg-[#ECFDF5] px-2 py-0.5 font-mono text-[10.5px] font-bold text-[#145A1A]"
                                  >
                                    {code}
                                  </span>
                                ))}
                                {partnerIds.length > 3 && (
                                  <span className="text-[10.5px] font-semibold text-[#4B5563]">
                                    +{partnerIds.length - 3} more
                                  </span>
                                )}
                              </div>
                              <p className="text-[10.5px] text-[#4B5563]">
                                {entries.length} approved franchise{entries.length === 1 ? '' : 's'}
                              </p>
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-right align-top font-mono font-bold text-[#111827]">
                          {authUser ? formatINR(totalEarned) : '₹0'}
                        </td>
                        <td className="px-4 py-3.5 text-right align-top">
                          <button
                            type="button"
                            onClick={() => setDetailLevelModal(levelTier.level)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#145A1A]/30 bg-[#F4F8EF] px-2.5 py-1.5 text-[11px] font-bold text-[#145A1A] hover:bg-[#145A1A] hover:text-white transition-colors whitespace-nowrap"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View Details
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-[#C7D7C0] bg-[#ECF2E8] font-bold text-[#0F2417]">
                      <td className="px-4 py-3 font-mono text-[#145A1A]">L1–L5 Total</td>
                      <td className="px-4 py-3 text-right font-mono text-[#15803D]">
                        {totalFiveLevelRatePct}%
                      </td>
                      <td className="px-4 py-3 text-xs text-[#374151]">
                        {authUser
                          ? `${realFranchisePayouts.length} Verified Franchise Payout${realFranchisePayouts.length === 1 ? '' : 's'}`
                          : 'Real Payout Total'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-[#145A1A]">
                        {formatINR(totalRealFranchiseEarned)}
                      </td>
                      <td className="px-4 py-3" />
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>

            {/* Right: Real Database Franchise Overview & Actual Earned Commissions */}
            <div className="flex flex-col justify-between rounded-2xl border border-[#145A1A]/25 bg-[#0A3D12] p-6 text-white lg:col-span-4">
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-[#FACC15]">
                  <ShieldCheck className="h-5 w-5" />
                  <h3 className="font-display text-base font-bold">
                    Live Franchise Payout Ledger
                  </h3>
                </div>
                <p className="text-xs text-[#D1FAE5]">
                  100% real data only — Admin controls all 5 level percentages and approvals. Zero estimate or projection figures.
                </p>

                <div className="grid grid-cols-2 gap-3 rounded-xl bg-[#0D4A18] p-4">
                  <div>
                    <p className="text-[10.5px] uppercase tracking-wider text-[#A7F3D0]">
                      Setup Package
                    </p>
                    <p className="mt-0.5 font-mono text-base font-bold text-[#FACC15]">
                      {formatINR(packageFee)}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10.5px] uppercase tracking-wider text-[#A7F3D0]">
                      5-Level Total Rate
                    </p>
                    <p className="mt-0.5 font-mono text-base font-bold text-white">
                      {totalFiveLevelRatePct}%
                    </p>
                  </div>
                  <div>
                    <p className="text-[10.5px] uppercase tracking-wider text-[#A7F3D0]">
                      Outlets Booked
                    </p>
                    <p className="mt-0.5 font-mono text-sm font-bold text-white">
                      {totalOpenCentres} Active
                    </p>
                  </div>
                  <div>
                    <p className="text-[10.5px] uppercase tracking-wider text-[#A7F3D0]">
                      Vacant Districts
                    </p>
                    <p className="mt-0.5 font-mono text-sm font-bold text-[#FACC15]">
                      {totalVacantDistricts} Open
                    </p>
                  </div>
                </div>

                {authUser ? (
                  <div className="space-y-2 rounded-xl bg-[#072B0D] p-4">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#A7F3D0]">Recent ID Payouts</span>
                      <span className="font-mono text-xs font-bold text-[#FACC15]">
                        {realFranchisePayouts.length} Entries
                      </span>
                    </div>
                    {realFranchisePayouts.length === 0 ? (
                      <p className="text-[11px] text-[#D1FAE5]/85">
                        ₹0 credited yet. Once an approved district franchise links to your upline levels 1–5, exact Partner ID &amp; income details appear here.
                      </p>
                    ) : (
                      <div className="max-h-44 space-y-1.5 overflow-y-auto pr-1 text-[11px]">
                        {realFranchisePayouts.slice(0, 6).map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => setDetailLevelModal(p.level)}
                            className="flex w-full items-center justify-between gap-2 rounded-lg bg-[#0D4A18] px-2.5 py-2 text-left hover:bg-[#145A1A] transition-colors"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-white">
                                L{p.level} · {p.buyerMemberCode}
                              </p>
                              <p className="truncate text-[10px] text-[#A7F3D0]">
                                {p.districtName} · Pkg {formatINR(p.franchiseAmount)}
                              </p>
                            </div>
                            <span className="font-mono font-bold text-[#FACC15] shrink-0">
                              +{formatINR(p.earnedAmount)}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-xl bg-[#072B0D] p-4 space-y-2.5">
                    <p className="text-xs font-semibold text-[#FACC15]">
                      Track Your Verified Franchise Commissions
                    </p>
                    <p className="text-[11px] text-[#D1FAE5]/90">
                      Sign in to inspect your real Level 1–5 income, which Partner ID took each franchise, and its exact package value.
                    </p>
                    <button
                      type="button"
                      onClick={() => openAuthModal('signin')}
                      className="w-full rounded-lg bg-[#FACC15] px-3 py-2 text-xs font-bold text-[#0F2417] hover:bg-[#FDE047]"
                    >
                      Sign In Now
                    </button>
                  </div>
                )}
              </div>

              <div className="mt-5 border-t border-white/20 pt-4">
                <p className="text-[11px] uppercase tracking-wider text-[#A7F3D0]">
                  Your Total Real Franchise Income
                </p>
                <p className="mt-1 font-mono text-2xl font-bold text-[#FACC15]">
                  {authUser ? formatINR(totalRealFranchiseEarned) : '₹0'}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 4: INTERACTIVE STATE MAP & DISTRICT AVAILABILITY */}
        <section id="franchise-map-section" className="space-y-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#145A1A]">
              03 · State Map &amp; District Availability
            </p>
            <h2 className="mt-1 font-display text-2xl font-bold text-[#111827]">
              Check Booked Outlets vs Vacant Districts
            </h2>
          </div>

          <IndiaStateMap
            districts={franchiseDistricts}
            language={language}
            selectedStateCode={selectedStateCode}
            onSelectStateCode={handleSelectState}
            selectedDistrictId={selectedDistrictId}
            onSelectDistrict={(slot) => {
              setSelectedDistrictId(slot.id);
              setAppDistrict(slot.districtName);
            }}
            onApplyForVacantDistrict={handleApplyForDistrict}
          />
        </section>

        {/* SECTION 5: DISTRICT FRANCHISE BOOKING / INQUIRY FORM */}
        <section
          id="franchise-apply-form"
          className="grid gap-8 rounded-3xl border border-[#DCE5D5] bg-[#FCFDFA] p-6 lg:grid-cols-12 lg:p-8"
        >
          <div className="space-y-4 lg:col-span-5">
            <p className="text-xs font-bold uppercase tracking-wider text-[#145A1A]">
              04 · Apply for District Franchise
            </p>
            <h2 className="font-display text-2xl font-bold text-[#111827]">
              Reserve Your District or Refer a Clinic Owner
            </h2>
            <p className="text-xs leading-relaxed text-[#4B5563]">
              Submit your selected state &amp; district along with your referral sponsor code. Our Franchise Team &amp; Admin will verify availability and schedule your clinic site inspection.
            </p>

            {franchiseInquiries.length > 0 && (
              <div className="rounded-2xl border border-[#C7D7C0] bg-[#F5F8F1] p-4 space-y-2.5">
                <p className="text-xs font-bold text-[#145A1A]">
                  Your Submitted Franchise Requests ({franchiseInquiries.length})
                </p>
                {franchiseInquiries.slice(0, 4).map((inq) => (
                  <div
                    key={inq.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#DCE5D5] bg-[#FCFDFA] px-3 py-2 text-xs"
                  >
                    <div>
                      <p className="font-bold text-[#111827]">
                        {inq.districtName}, {inq.stateName}
                      </p>
                      <p className="text-[11px] text-[#4B5563]">
                        {inq.adminNote || `Ref Sponsor: ${inq.sponsorCode || 'Direct'}`}
                      </p>
                    </div>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                        inq.status === 'approved'
                          ? 'bg-[#DCFCE7] text-[#166534]'
                          : inq.status === 'rejected'
                            ? 'bg-rose-100 text-rose-700'
                            : 'bg-[#FEF3C7] text-[#92400E]'
                      }`}
                    >
                      {inq.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-7">
            {!authUser ? (
              <div className="flex h-full flex-col items-center justify-center rounded-2xl border border-[#C7D7C0] bg-[#F4F8EF] p-8 text-center">
                <Users className="h-9 w-9 text-[#145A1A]" />
                <h3 className="mt-3 font-display text-lg font-bold text-[#111827]">
                  Sign In to Submit District Franchise Application
                </h3>
                <p className="mt-1 max-w-md text-xs text-[#4B5563]">
                  Quick sign-in links your application to your account and tracks Admin approval updates &amp; 5-level sponsor attribution.
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => openAuthModal('signup', appSponsor)}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#145A1A] px-6 py-3 text-xs font-bold text-white hover:bg-[#0E4413]"
                  >
                    Sign Up &amp; Apply
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openAuthModal('signin', appSponsor)}
                    className="inline-flex items-center gap-2 rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-6 py-3 text-xs font-bold text-[#145A1A] hover:bg-[#E9F0E4]"
                  >
                    Sign In
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmitInquiry} className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#374151]">
                    Applicant Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={appName}
                    onChange={(e) => setAppName(e.target.value)}
                    placeholder="Enter applicant full name"
                    className="h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] px-3 text-xs font-medium text-[#111827]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#374151]">
                    Mobile Number
                  </label>
                  <input
                    type="tel"
                    required
                    value={appPhone}
                    onChange={(e) => setAppPhone(e.target.value)}
                    placeholder="10-digit mobile number"
                    className="h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] px-3 font-mono text-xs text-[#111827]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#374151]">
                    Selected State
                  </label>
                  <select
                    value={selectedStateCode}
                    onChange={(e) => handleSelectState(e.target.value)}
                    className="h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] px-3 text-xs font-semibold text-[#111827]"
                  >
                    {INDIA_REAL_STATE_MAPS.map((st) => (
                      <option key={st.stateCode} value={st.stateCode}>
                        {st.stateName} ({st.districts.length} Districts)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#374151]">
                    District
                  </label>
                  <input
                    type="text"
                    required
                    list="desktop-franchise-district-list"
                    value={appDistrict}
                    onChange={(e) => setAppDistrict(e.target.value)}
                    placeholder="Select or type district"
                    className="h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] px-3 text-xs font-medium text-[#111827]"
                  />
                  <datalist id="desktop-franchise-district-list">
                    {selectedState.districts.map((d) => (
                      <option key={d.name} value={d.name} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#374151]">
                    Sponsor / Introducer Code (For 5-Level Benefit)
                  </label>
                  <input
                    type="text"
                    value={appSponsor}
                    onChange={(e) => setAppSponsor(e.target.value.toUpperCase())}
                    placeholder="Optional partner code"
                    className="h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] px-3 font-mono text-xs font-bold text-[#145A1A]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#374151]">
                    Clinic Space / Notes (Optional)
                  </label>
                  <input
                    type="text"
                    value={appNotes}
                    onChange={(e) => setAppNotes(e.target.value)}
                    placeholder="Optional clinic space details"
                    className="h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] px-3 text-xs text-[#111827]"
                  />
                </div>

                {submitError && (
                  <p className="sm:col-span-2 rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                    {submitError}
                  </p>
                )}

                {submittedOk && (
                  <p className="sm:col-span-2 flex items-center gap-2 rounded-xl bg-[#DCFCE7] px-3 py-2.5 text-xs font-semibold text-[#166534]">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    Application sent to SandhyaHerbs Admin for district verification!
                  </p>
                )}

                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#145A1A] px-6 text-xs font-bold text-white hover:bg-[#0E4413] disabled:opacity-60"
                  >
                    <Sparkles className="h-4 w-4 text-[#FACC15]" />
                    {submitting ? 'Submitting Application...' : `Apply for ${appDistrict} Franchise`}
                  </button>
                </div>
              </form>
            )}
          </div>
        </section>
      </main>

      {/* Level Payout Details Drilldown Modal */}
      {selectedLevelDetail && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Level ${selectedLevelDetail.levelTier.level} Franchise Income Details`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-3xl overflow-hidden rounded-3xl border border-[#C7D7C0] bg-[#FCFDFA] shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#DCE5D5] bg-[#0A3D12] px-6 py-4 text-white">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#FACC15]">
                  Level {selectedLevelDetail.levelTier.level} · {selectedLevelDetail.levelTier.commissionRatePct}% Rate
                </p>
                <h3 className="font-display text-lg font-bold">
                  {selectedLevelDetail.levelTier.tierLabel} — Payout Breakdown
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDetailLevelModal(null)}
                aria-label="Close level details"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-white hover:bg-white/25"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="grid gap-3 rounded-2xl border border-[#DCE5D5] bg-[#F3F8EE] p-4 sm:grid-cols-3">
                <div>
                  <p className="text-[11px] font-semibold text-[#4B5563]">Commission Rate</p>
                  <p className="font-mono text-lg font-bold text-[#145A1A]">
                    {selectedLevelDetail.levelTier.commissionRatePct}%
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-[#4B5563]">Franchises Count</p>
                  <p className="font-mono text-lg font-bold text-[#111827]">
                    {selectedLevelDetail.entries.length}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold text-[#4B5563]">Your Real Level {selectedLevelDetail.levelTier.level} Income</p>
                  <p className="font-mono text-lg font-bold text-[#15803D]">
                    {formatINR(selectedLevelDetail.totalEarned)}
                  </p>
                </div>
              </div>

              {!authUser ? (
                <div className="rounded-2xl border border-[#DCE5D5] bg-[#F7FAF3] p-6 text-center space-y-3">
                  <p className="text-sm font-semibold text-[#111827]">
                    Sign in to view Partner IDs and real franchise payouts for Level {selectedLevelDetail.levelTier.level}.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setDetailLevelModal(null);
                      openAuthModal('signin');
                    }}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#145A1A] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#0E4413]"
                  >
                    Sign In
                  </button>
                </div>
              ) : selectedLevelDetail.entries.length === 0 ? (
                <div className="rounded-2xl border border-[#DCE5D5] bg-[#F7FAF3] p-6 text-center">
                  <p className="text-sm font-semibold text-[#111827]">
                    No approved franchise income at Level {selectedLevelDetail.levelTier.level} yet.
                  </p>
                  <p className="mt-1 text-xs text-[#4B5563]">
                    When a member on your Level {selectedLevelDetail.levelTier.level} opens a district franchise and Admin approves it, their Partner ID, franchise package amount, and your earned commission will display here.
                  </p>
                </div>
              ) : (
                <div className="max-h-80 overflow-auto rounded-2xl border border-[#DCE5D5]">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#DCE5D5] bg-[#F3F8EE] text-[#145A1A]">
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
                          <td className="px-4 py-3 font-mono font-bold text-[#145A1A]">
                            {entry.buyerMemberCode}
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-[#111827]">{entry.buyerName}</p>
                            <p className="text-[11px] text-[#4B5563]">
                              {entry.districtName}, {entry.stateName}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-semibold text-[#111827]">
                            {formatINR(entry.franchiseAmount)}
                          </td>
                          <td className="px-4 py-3 text-right font-mono text-[#15803D]">
                            {entry.ratePct || selectedLevelDetail.levelTier.commissionRatePct}%
                          </td>
                          <td className="px-4 py-3 text-right font-mono font-bold text-[#15803D]">
                            +{formatINR(entry.earnedAmount)}
                          </td>
                          <td className="px-4 py-3 text-right text-[11px] text-[#4B5563]">
                            {formatFranchisePayoutDate(entry.createdAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setDetailLevelModal(null)}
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
