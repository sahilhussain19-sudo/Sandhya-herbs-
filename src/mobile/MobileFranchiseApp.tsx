import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Copy,
  Layers,
  MapPin,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { ResilientImage } from '../components/ResilientImage';
import { useApp } from '../core/AppContext';
import { copyToClipboard } from '../core/clipboard';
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
    openAuthModal,
    submitFranchiseInquiry,
    getReferralLink,
    showToast,
  } = useApp();

  const packageFee = systemConfig.franchisePackageFeeInr || 500000;
  const outlookImage =
    systemConfig.franchiseOutlookImageUrl ||
    '/src/assets/images/tier3_franchise_outlet_1796432317812.jpg';

  const activeLevels = useMemo(() => {
    const list = franchiseLevels.length > 0 ? franchiseLevels : DEFAULT_FRANCHISE_LEVELS;
    return [...list].filter((l) => l.level >= 1 && l.level <= 5).sort((a, b) => a.level - b.level);
  }, [franchiseLevels]);

  const [selectedStateCode, setSelectedStateCode] = useState<string>('JH');
  const [selectedDistrictId, setSelectedDistrictId] = useState<string | null>('jh-dhanbad');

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

  const realFranchiseCommissions = useMemo(
    () =>
      commissions.filter(
        (c) => c.id.startsWith('com-fr-') || c.description.startsWith('Franchise Level'),
      ),
    [commissions],
  );
  const totalRealFranchiseEarned = useMemo(
    () => realFranchiseCommissions.reduce((sum, c) => sum + (Number(c.amount) || 0), 0),
    [realFranchiseCommissions],
  );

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

      {/* Physiotherapy Centre Outlook Photo Card */}
      <section className="overflow-hidden rounded-3xl border border-[#DCE5D5] bg-[#FCFDFA]">
        <div className="relative">
          <ResilientImage
            src={outlookImage}
            alt="SandhyaHerbs Physiotherapy Clinic Outlook"
            fallbackTitle="Physiotherapy Centre Outlook"
            className="aspect-[16/9] w-full object-cover"
          />
          <div className="bg-[#0A3D12] px-4 py-2 text-white flex items-center justify-between text-[11px]">
            <span className="font-bold text-[#FACC15]">Physiotherapy Centre Outlook</span>
            <span className="font-mono">{formatINR(packageFee)} Setup</span>
          </div>
        </div>

        <div className="p-4 space-y-3">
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

          <div className="grid grid-cols-2 gap-2">
            <div className="overflow-hidden rounded-xl border border-[#DCE5D5]">
              <ResilientImage
                src="/src/assets/images/clinic_reception_ref_1795795016083.jpg"
                alt="Reception Interior"
                fallbackTitle="Reception"
                className="aspect-[16/9] w-full object-cover"
              />
              <p className="p-1.5 text-[10px] font-semibold text-[#1F2937]">Clinic Reception View</p>
            </div>
            <div className="overflow-hidden rounded-xl border border-[#DCE5D5]">
              <ResilientImage
                src="/src/assets/images/hero_physio_clinic_1795497438438.jpg"
                alt="Therapy Room"
                fallbackTitle="Therapy Zone"
                className="aspect-[16/9] w-full object-cover"
              />
              <p className="p-1.5 text-[10px] font-semibold text-[#1F2937]">Therapy Room Setup</p>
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

      {/* Strictly 5-Level Referral Benefits */}
      <section className="rounded-3xl border border-[#145A1A]/25 bg-[#0A3D12] p-4 text-white space-y-3">
        <div className="flex items-center gap-2 text-[#FACC15]">
          <Layers className="h-4 w-4" />
          <h2 className="font-display text-base font-bold">
            Franchise Referral Income (5 Levels Only)
          </h2>
        </div>
        <p className="text-[11px] text-[#D1FAE5]">
          Direct Rupee (₹) commission across 5 Admin-controlled levels only, credited on approved franchise onboarding.
        </p>

        <div className="space-y-2">
          {activeLevels.map((lvl) => {
            const rupeePer = Math.round((packageFee * lvl.commissionRatePct) / 100);
            return (
              <div
                key={lvl.id}
                className="flex items-center justify-between gap-2 rounded-2xl bg-[#0E4A18] px-3 py-2.5"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#FACC15]">
                    Level {lvl.level} · {lvl.commissionRatePct}%
                  </p>
                  <p className="truncate text-[10px] text-[#ECFDF5]">
                    {lvl.tierLabel}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="font-mono text-xs font-bold text-white">{formatINR(rupeePer)}</p>
                  <p className="text-[9.5px] text-[#A7F3D0]">per centre</p>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex items-center justify-between rounded-2xl border border-white/15 bg-[#072B0D] px-3.5 py-2.5 text-xs">
          <span className="font-semibold text-[#A7F3D0]">
            Total 5-Level Pool (
            {Math.round(
              activeLevels.reduce((sum, lvl) => sum + (Number(lvl.commissionRatePct) || 0), 0) * 100,
            ) / 100}
            %)
          </span>
          <span className="font-mono font-bold text-[#FACC15]">
            {formatINR(
              activeLevels.reduce(
                (sum, lvl) =>
                  sum + Math.round((packageFee * (Number(lvl.commissionRatePct) || 0)) / 100),
                0,
              ),
            )}
          </span>
        </div>

        {/* Real Franchise Payouts Earned */}
        <div className="rounded-2xl bg-[#072B0D] p-3 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#FACC15]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Your Real Franchise Earnings
            </span>
            <span className="font-mono font-bold text-white">
              {authUser ? formatINR(totalRealFranchiseEarned) : 'Sign in to view'}
            </span>
          </div>
          {authUser ? (
            realFranchiseCommissions.length === 0 ? (
              <p className="text-[10.5px] text-[#D1FAE5]/85">
                ₹0 credited yet. Approved franchise payouts linked to your sponsor code appear here automatically.
              </p>
            ) : (
              <div className="space-y-1 text-[10.5px]">
                {realFranchiseCommissions.slice(0, 4).map((c) => (
                  <div key={c.id} className="flex items-center justify-between gap-2 text-[#ECFDF5]">
                    <span className="truncate">{c.description}</span>
                    <span className="font-mono font-bold text-[#FACC15] shrink-0">+{formatINR(c.amount)}</span>
                  </div>
                ))}
              </div>
            )
          ) : (
            <p className="text-[10.5px] text-[#D1FAE5]/85">
              Sign in to view your real franchise referral payouts and district application status.
            </p>
          )}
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
    </div>
  );
};
