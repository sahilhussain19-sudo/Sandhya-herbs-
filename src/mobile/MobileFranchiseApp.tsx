import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Copy,
  Eye,
  Layers,
  MapPin,
  ShieldCheck,
  Sparkles,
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

interface MobileFranchiseAppProps {
  onBackHome: () => void;
}

export const MobileFranchiseApp: React.FC<MobileFranchiseAppProps> = ({ onBackHome }) => {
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
  const totalOpen = allIndiaSummary.openCount;
  const totalVacant = allIndiaSummary.vacantCount;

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
    document.getElementById('mobile-franchise-apply')?.scrollIntoView({ behavior: 'smooth' });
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

  return (
    <div className="space-y-4 bg-[#FAFBF8] px-3 pb-10 pt-3">
      {/* Top Back Row */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBackHome}
          className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-[#DCE5D5] bg-[#FCFDFA] px-3 text-xs font-bold text-[#145A1A] active:scale-[0.98]"
        >
          <ArrowLeft className="h-4 w-4" />
          Home
        </button>

        <button
          type="button"
          onClick={async () => {
            const link = getReferralLink(profile?.memberCode);
            await copyToClipboard(`SandhyaHerbs Physiotherapy Franchise (5-Level ₹ Plan): ${link}`);
            showToast('Franchise referral link copied.');
          }}
          className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-[#FEF9C3] border border-[#EAB308]/60 px-3 text-xs font-bold text-[#713F12] active:scale-[0.98]"
        >
          <Copy className="h-3.5 w-3.5" />
          Share Franchise Link
        </button>
      </div>

      {/* Physiotherapy Centre Outlook & Treatment Carousel */}
      <section className="rounded-3xl border border-[#DCE5D5] bg-[#FCFDFA] p-3 space-y-3">
        <FranchiseClinicCarousel compact primaryOutletUrl={outlookImage} />

        <div className="px-1 pb-1 space-y-3">
          <span className="inline-flex items-center gap-1 rounded-md bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-bold text-[#92400E]">
            <Building2 className="h-3 w-3" />
            Separate Franchise Plan · Strictly 5 Levels
          </span>

          <h1 className="font-display text-xl font-bold leading-snug text-[#111827]">
            District Physiotherapy &amp; Ayurveda Franchise
          </h1>

          <p className="text-xs leading-relaxed text-[#4B5563]">
            Launch an official district Physiotherapy Centre or earn strictly 5-level direct Rupee referral commissions.
          </p>

          <div className="grid grid-cols-3 gap-2 rounded-2xl border border-[#E6EBE1] bg-[#F4F8EF] p-3 text-center">
            <div>
              <p className="font-mono text-sm font-bold text-[#145A1A]">{formatINR(packageFee)}</p>
              <p className="text-[10px] text-[#4B5563]">Franchise Fee</p>
            </div>
            <div>
              <p className="font-mono text-sm font-bold text-[#15803D]">{totalOpen}</p>
              <p className="text-[10px] text-[#4B5563]">Outlets Booked</p>
            </div>
            <div>
              <p className="font-mono text-sm font-bold text-[#B45309]">{totalVacant}</p>
              <p className="text-[10px] text-[#4B5563]">Vacant Slots</p>
            </div>
          </div>
        </div>
      </section>

      {/* Owner Benefits */}
      <section className="rounded-3xl border border-[#DCE5D5] bg-[#FCFDFA] p-4 space-y-3">
        <div className="flex items-center gap-2 text-[#145A1A]">
          <ShieldCheck className="h-4 w-4" />
          <h2 className="font-display text-base font-bold text-[#111827]">
            Benefits of Opening a Franchise
          </h2>
        </div>

        <div className="space-y-2.5">
          {FRANCHISE_OWNER_BENEFITS.map((ben, idx) => (
            <div key={ben.id} className="rounded-2xl border border-[#E6EBE1] bg-[#F7FAF3] p-3">
              <p className="text-xs font-bold text-[#145A1A]">
                0{idx + 1}. {ben.title}
              </p>
              <p className="mt-1 text-[11px] leading-relaxed text-[#4B5563]">
                {ben.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Strictly 5-Level Real Franchise Income Tracker */}
      <section className="rounded-3xl border border-[#145A1A]/25 bg-[#0A3D12] p-4 text-white space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[#FACC15]">
            <Layers className="h-4 w-4 shrink-0" />
            <h2 className="font-display text-base font-bold">
              Your 5-Level Real Income
            </h2>
          </div>
          <span className="rounded-md bg-[#0E4A18] px-2 py-0.5 font-mono text-[10.5px] font-bold text-[#A7F3D0]">
            Total {totalFiveLevelRatePct}% Rate
          </span>
        </div>

        <p className="text-[11px] text-[#D1FAE5]">
          Shows your real credited Rupee earnings per level across 5 Admin-controlled levels. Tap View Details to see which Partner ID took the franchise, package price, and your income.
        </p>

        <div className="space-y-2">
          {levelBreakdown.map(({ levelTier, totalEarned, entries, partnerIds }) => (
            <div
              key={levelTier.id}
              className="rounded-2xl bg-[#0E4A18] px-3.5 py-3 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#FACC15]">
                    Level {levelTier.level} · {levelTier.commissionRatePct}%
                  </p>
                  <p className="truncate text-[10.5px] text-[#ECFDF5]">
                    {levelTier.tierLabel}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-mono text-sm font-bold text-white">
                    {authUser ? formatINR(totalEarned) : '₹0'}
                  </p>
                  <p className="text-[10px] text-[#A7F3D0]">
                    {entries.length} {entries.length === 1 ? 'franchise' : 'franchises'}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-white/10 pt-2">
                <div className="flex flex-wrap items-center gap-1 min-w-0">
                  {!authUser ? (
                    <span className="text-[10px] text-[#D1FAE5]/80">Sign in to see Partner IDs</span>
                  ) : partnerIds.length === 0 ? (
                    <span className="text-[10px] text-[#D1FAE5]/75">No franchise payout yet</span>
                  ) : (
                    partnerIds.slice(0, 2).map((code) => (
                      <span
                        key={code}
                        className="rounded bg-[#072B0D] px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#FACC15]"
                      >
                        {code}
                      </span>
                    ))
                  )}
                  {partnerIds.length > 2 && (
                    <span className="text-[10px] text-[#A7F3D0]">+{partnerIds.length - 2}</span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setDetailLevelModal(levelTier.level)}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#FACC15] px-2.5 py-1 text-[10.5px] font-bold text-[#0A3D12] active:scale-[0.97] shrink-0"
                >
                  <Eye className="h-3 w-3" />
                  View Details
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Total Real Franchise Earnings Summary */}
        <div className="rounded-2xl border border-white/15 bg-[#072B0D] p-3.5 flex items-center justify-between">
          <div>
            <p className="text-[10.5px] uppercase tracking-wider text-[#A7F3D0]">
              Total Real 5-Level Earnings
            </p>
            <p className="text-[11px] text-[#D1FAE5]">
              {authUser
                ? `${realFranchisePayouts.length} Verified Franchise Payout${realFranchisePayouts.length === 1 ? '' : 's'}`
                : 'Sign in to inspect your real payouts'}
            </p>
          </div>
          <span className="font-mono text-lg font-bold text-[#FACC15]">
            {authUser ? formatINR(totalRealFranchiseEarned) : '₹0'}
          </span>
        </div>
      </section>

      {/* Interactive State Map & District List */}
      <section className="space-y-3">
        <div className="px-1">
          <p className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#145A1A]">
            <MapPin className="h-3.5 w-3.5" />
            State Map &amp; District Availability
          </p>
          <h2 className="font-display text-lg font-bold text-[#111827]">
            Booked Outlets &amp; Vacant Districts
          </h2>
        </div>

        <IndiaStateMap
          compact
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

      {/* District Application Form */}
      <section
        id="mobile-franchise-apply"
        className="rounded-3xl border border-[#DCE5D5] bg-[#FCFDFA] p-4 space-y-3"
      >
        <h2 className="font-display text-base font-bold text-[#111827]">
          Apply for {appDistrict} ({selectedState.stateName})
        </h2>

        {!authUser ? (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => openAuthModal('signup', appSponsor)}
              className="flex h-12 items-center justify-center gap-1.5 rounded-2xl bg-[#145A1A] text-xs font-bold text-white"
            >
              Sign Up &amp; Apply
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => openAuthModal('signin', appSponsor)}
              className="flex h-12 items-center justify-center gap-1.5 rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] text-xs font-bold text-[#145A1A]"
            >
              Sign In
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmitInquiry} className="space-y-2.5">
            <input
              type="text"
              required
              value={appName}
              onChange={(e) => setAppName(e.target.value)}
              placeholder="Your Full Name"
              className="h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] px-3 text-xs"
            />
            <input
              type="tel"
              required
              value={appPhone}
              onChange={(e) => setAppPhone(e.target.value)}
              placeholder="10-Digit Mobile Number"
              className="h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] px-3 font-mono text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={selectedStateCode}
                onChange={(e) => handleSelectState(e.target.value)}
                className="h-11 rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] px-2.5 text-xs font-semibold"
              >
                {INDIA_REAL_STATE_MAPS.map((st) => (
                  <option key={st.stateCode} value={st.stateCode}>
                    {st.stateName}
                  </option>
                ))}
              </select>
              <input
                type="text"
                required
                list="mobile-franchise-district-list"
                value={appDistrict}
                onChange={(e) => setAppDistrict(e.target.value)}
                placeholder="District"
                className="h-11 rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] px-3 text-xs"
              />
              <datalist id="mobile-franchise-district-list">
                {selectedState.districts.map((d) => (
                  <option key={d.name} value={d.name} />
                ))}
              </datalist>
            </div>
            <input
              type="text"
              value={appSponsor}
              onChange={(e) => setAppSponsor(e.target.value.toUpperCase())}
              placeholder="Sponsor Code (Optional)"
              className="h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] px-3 font-mono text-xs font-bold text-[#145A1A]"
            />
            <input
              type="text"
              value={appNotes}
              onChange={(e) => setAppNotes(e.target.value)}
              placeholder="Clinic space / query note (optional)"
              className="h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] px-3 text-xs"
            />

            {submitError && (
              <p className="rounded-xl bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
                {submitError}
              </p>
            )}
            {submittedOk && (
              <p className="flex items-center gap-1.5 rounded-xl bg-[#DCFCE7] px-3 py-2 text-xs font-semibold text-[#166534]">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                Request submitted! Track status below.
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#145A1A] text-xs font-bold text-white disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4 text-[#FACC15]" />
              {submitting ? 'Submitting...' : `Book ${appDistrict} Franchise`}
            </button>
          </form>
        )}

        {franchiseInquiries.length > 0 && (
          <div className="space-y-1.5 border-t border-[#E6EBE1] pt-3">
            <p className="text-[11px] font-bold text-[#145A1A]">Your Applications</p>
            {franchiseInquiries.slice(0, 3).map((inq) => (
              <div
                key={inq.id}
                className="flex items-center justify-between rounded-xl bg-[#F4F8EF] px-3 py-2 text-xs"
              >
                <span className="font-semibold text-[#111827]">
                  {inq.districtName}, {inq.stateCode}
                </span>
                <span className="rounded-md bg-white px-2 py-0.5 text-[10px] font-bold uppercase text-[#145A1A]">
                  {inq.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Mobile Bottom Sheet Modal: View Level Details */}
      {selectedLevelDetail && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Level ${selectedLevelDetail.levelTier.level} Details`}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-xs"
        >
          <div className="max-h-[85vh] w-full max-w-lg overflow-hidden rounded-t-3xl border-t border-[#C7D7C0] bg-[#FCFDFA] shadow-2xl">
            <div className="flex items-center justify-between bg-[#0A3D12] px-4 py-3.5 text-white">
              <div>
                <p className="text-[10.5px] font-bold uppercase tracking-wider text-[#FACC15]">
                  Level {selectedLevelDetail.levelTier.level} · {selectedLevelDetail.levelTier.commissionRatePct}% Rate
                </p>
                <h3 className="font-display text-sm font-bold">
                  {selectedLevelDetail.levelTier.tierLabel}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDetailLevelModal(null)}
                aria-label="Close level details"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="max-h-[70vh] overflow-y-auto p-4 space-y-3">
              <div className="grid grid-cols-3 gap-2 rounded-2xl border border-[#DCE5D5] bg-[#F3F8EE] p-3 text-center">
                <div>
                  <p className="text-[10px] text-[#4B5563]">Rate</p>
                  <p className="font-mono text-sm font-bold text-[#145A1A]">
                    {selectedLevelDetail.levelTier.commissionRatePct}%
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-[#4B5563]">Franchises</p>
                  <p className="font-mono text-sm font-bold text-[#111827]">
                    {selectedLevelDetail.entries.length}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] text-[#4B5563]">Your Income</p>
                  <p className="font-mono text-sm font-bold text-[#15803D]">
                    {formatINR(selectedLevelDetail.totalEarned)}
                  </p>
                </div>
              </div>

              {!authUser ? (
                <div className="rounded-2xl border border-[#DCE5D5] bg-[#F7FAF3] p-5 text-center space-y-2.5">
                  <p className="text-xs font-semibold text-[#111827]">
                    Sign in to see Partner IDs, franchise amounts, and your real commission earned at Level {selectedLevelDetail.levelTier.level}.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setDetailLevelModal(null);
                      openAuthModal('signin');
                    }}
                    className="inline-flex items-center justify-center rounded-xl bg-[#145A1A] px-5 py-2.5 text-xs font-bold text-white"
                  >
                    Sign In
                  </button>
                </div>
              ) : selectedLevelDetail.entries.length === 0 ? (
                <div className="rounded-2xl border border-[#DCE5D5] bg-[#F7FAF3] p-5 text-center">
                  <p className="text-xs font-semibold text-[#111827]">
                    No approved franchise payouts at Level {selectedLevelDetail.levelTier.level} yet.
                  </p>
                  <p className="mt-1 text-[11px] text-[#4B5563]">
                    Partner IDs, franchise package amount, and your earned ₹ commission will appear here once Admin approves a franchise at this level.
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {selectedLevelDetail.entries.map((entry) => (
                    <div
                      key={entry.id}
                      className="rounded-2xl border border-[#DCE5D5] bg-white p-3 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="inline-block rounded-md bg-[#ECFDF5] px-2 py-0.5 font-mono text-[11px] font-bold text-[#145A1A]">
                            ID: {entry.buyerMemberCode}
                          </span>
                          <p className="mt-1 text-xs font-bold text-[#111827]">{entry.buyerName}</p>
                          <p className="text-[11px] text-[#4B5563]">
                            {entry.districtName}, {entry.stateName} · {formatFranchisePayoutDate(entry.createdAt)}
                          </p>
                        </div>
                        <span className="font-mono text-sm font-bold text-[#15803D]">
                          +{formatINR(entry.earnedAmount)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between border-t border-[#E6EBE1] pt-2 text-[11px] text-[#4B5563]">
                        <span>Franchise Value: <strong className="font-mono text-[#111827]">{formatINR(entry.franchiseAmount)}</strong></span>
                        <span>Rate: <strong className="font-mono text-[#15803D]">{entry.ratePct || selectedLevelDetail.levelTier.commissionRatePct}%</strong></span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <button
                type="button"
                onClick={() => setDetailLevelModal(null)}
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
