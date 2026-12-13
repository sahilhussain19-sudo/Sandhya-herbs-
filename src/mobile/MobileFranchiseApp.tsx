import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Copy,
  MapPin,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { FranchiseClinicCarousel } from '../components/FranchiseClinicCarousel';
import { useApp } from '../core/AppContext';
import { copyToClipboard } from '../core/clipboard';
import {
  FRANCHISE_PACKAGE_TIERS,
  OUTLET_REFERENCE_PATH,
  resolveFranchisePackageTier,
} from '../core/franchisePayoutUtils';
import { formatINR } from '../core/i18n';
import { IndiaStateMap } from '../core/IndiaStateMap';
import {
  computeAllIndiaFranchiseSummary,
  resolveStateDistricts,
} from '../core/franchiseMapUtils';
import { INDIA_REAL_STATE_MAPS } from '../core/indiaDistrictMapsData';
import { FRANCHISE_OWNER_BENEFITS } from '../core/seedData';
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
    franchiseInquiries,
    genealogyNodes,
    incomingReferralCode,
    openAuthModal,
    submitFranchiseInquiry,
    getReferralLink,
    showToast,
  } = useApp();

  const [selectedPkgAmount, setSelectedPkgAmount] = useState<number>(
    FRANCHISE_PACKAGE_TIERS[0].amountInr,
  );
  const selectedTier = useMemo(
    () => resolveFranchisePackageTier(selectedPkgAmount) || FRANCHISE_PACKAGE_TIERS[0],
    [selectedPkgAmount],
  );
  const packageFee = selectedTier.amountInr;
  const outlookImage = systemConfig.franchiseOutlookImageUrl || OUTLET_REFERENCE_PATH;

  const [selectedStateCode, setSelectedStateCode] = useState<string>('JH');
  const [selectedDistrictId, setSelectedDistrictId] = useState<string | null>('jh-dhanbad');

  const mySponsorMemberCode = useMemo(() => {
    if (profile?.sponsorUid && profile.sponsorUid !== profile.uid) {
      const sp = genealogyNodes.find((n) => n.uid === profile.sponsorUid);
      if (sp?.memberCode) return sp.memberCode;
    }
    return incomingReferralCode || '';
  }, [genealogyNodes, incomingReferralCode, profile?.sponsorUid, profile?.uid]);

  const [appName, setAppName] = useState(profile?.displayName || '');
  const [appPhone, setAppPhone] = useState(profile?.phone || '');
  const [appDistrict, setAppDistrict] = useState('Ranchi');
  const [appSponsor, setAppSponsor] = useState(mySponsorMemberCode);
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
        packageAmountInr: selectedTier.amountInr,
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
            await copyToClipboard(`SandhyaHerbs Physiotherapy Franchise Plans & Query: ${link}`);
            showToast('Franchise link copied.');
          }}
          className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-[#FEF9C3] border border-[#EAB308]/60 px-3 text-xs font-bold text-[#713F12] active:scale-[0.98]"
        >
          <Copy className="h-3.5 w-3.5" />
          Share Link
        </button>
      </div>

      {/* Physiotherapy Centre Outlook & Treatment Carousel */}
      <section className="rounded-3xl border border-[#DCE5D5] bg-[#FCFDFA] p-3 space-y-3">
        <FranchiseClinicCarousel compact primaryOutletUrl={outlookImage} />

        <div className="px-1 pb-1 space-y-3">
          <span className="inline-flex items-center gap-1 rounded-md bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-bold text-[#92400E]">
            <Building2 className="h-3 w-3" />
            3 Franchise Plans · View &amp; Query
          </span>

          <h1 className="font-display text-xl font-bold leading-snug text-[#111827]">
            District Physiotherapy &amp; Ayurveda Franchise
          </h1>

          <p className="text-xs leading-relaxed text-[#4B5563]">
            View clinic outlook, compare ₹1.5L / ₹3.5L / ₹5L plans, check vacant districts, and send your franchise query.
          </p>

          <div className="rounded-2xl border border-[#C7D7C0] bg-[#F4F8EF] p-2.5">
            <label
              htmlFor="mobile-hero-franchise-package"
              className="mb-1 block text-[10px] font-bold uppercase tracking-wider text-[#145A1A]"
            >
              Franchise Package Plan (3 Types)
            </label>
            <select
              id="mobile-hero-franchise-package"
              value={selectedTier.amountInr}
              onChange={(e) => setSelectedPkgAmount(Number(e.target.value))}
              className="h-10 w-full rounded-xl border border-[#C7D7C0] bg-white px-2.5 text-xs font-bold text-[#145A1A]"
            >
              {FRANCHISE_PACKAGE_TIERS.map((tier) => (
                <option key={tier.id} value={tier.amountInr}>
                  {tier.shortLabel} — {tier.label}
                </option>
              ))}
            </select>
            <p className="mt-1 text-[10px] text-[#4B5563]">{selectedTier.tagline}</p>
          </div>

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
            <div>
              <label
                htmlFor="mobile-form-franchise-package"
                className="mb-1 block text-[11px] font-semibold text-[#145A1A]"
              >
                Select Franchise Plan
              </label>
              <select
                id="mobile-form-franchise-package"
                value={selectedTier.amountInr}
                onChange={(e) => setSelectedPkgAmount(Number(e.target.value))}
                className="h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] px-3 text-xs font-bold text-[#145A1A]"
              >
                {FRANCHISE_PACKAGE_TIERS.map((tier) => (
                  <option key={tier.id} value={tier.amountInr}>
                    {tier.shortLabel} — {tier.label}
                  </option>
                ))}
              </select>
            </div>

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
              placeholder="Reference Code (Optional)"
              className="h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] px-3 font-mono text-xs font-bold text-[#145A1A]"
            />
            <input
              type="text"
              value={appNotes}
              onChange={(e) => setAppNotes(e.target.value)}
              placeholder="Write your franchise query / clinic space details"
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
                Query submitted! Track status below.
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#145A1A] text-xs font-bold text-white disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4 text-[#FACC15]" />
              {submitting ? 'Submitting...' : `Send ${selectedTier.label} Query (${selectedTier.shortLabel})`}
            </button>
          </form>
        )}

        {franchiseInquiries.length > 0 && (
          <div className="space-y-1.5 border-t border-[#E6EBE1] pt-3">
            <p className="text-[11px] font-bold text-[#145A1A]">Your Queries</p>
            {franchiseInquiries.slice(0, 3).map((inq) => (
              <div
                key={inq.id}
                className="flex items-center justify-between rounded-xl bg-[#F4F8EF] px-3 py-2 text-xs"
              >
                <span className="font-semibold text-[#111827]">
                  {inq.districtName}, {inq.stateCode} ·{' '}
                  <span className="font-mono text-[#145A1A]">
                    {formatINR(inq.packageAmountInr || 500000)}
                  </span>
                </span>
                <span className="rounded-md bg-white px-2 py-0.5 text-[10px] font-bold uppercase text-[#145A1A]">
                  {inq.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
