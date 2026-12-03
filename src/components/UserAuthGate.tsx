import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  GitBranch,
  LogIn,
  Phone,
  ShieldCheck,
  Store,
  User,
  UserPlus,
} from 'lucide-react';
import { useApp } from '../core/AppContext';
import { LANGUAGE_LABELS, SUPPORTED_LANGUAGES } from '../core/i18n';
import { DEMO_GENEALOGY_SEED } from '../core/seedData';
import { JoiningPackagesGrid } from './JoiningPackagesGrid';
import { SandhyaBrandMark } from './SandhyaLogo';

interface UserAuthGateProps {
  onBrowseStore?: () => void;
}

export const UserAuthGate: React.FC<UserAuthGateProps> = ({ onBrowseStore }) => {
  const {
    registerWithPortal,
    loginWithGooglePortal,
    genealogyNodes,
    incomingReferralCode,
    language,
    setLanguage,
  } = useApp();

  const [tab, setTab] = useState<'signup' | 'signin'>('signup');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [sponsorCode, setSponsorCode] = useState(incomingReferralCode);
  const [preferredLeg, setPreferredLeg] = useState<'auto' | 'left' | 'right'>('auto');
  const [includeStarterPackage, setIncludeStarterPackage] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (incomingReferralCode) {
      setSponsorCode(incomingReferralCode);
      setTab('signup');
    }
  }, [incomingReferralCode]);

  const normalizedCode = sponsorCode.trim().toUpperCase();

  const matchedSponsor = useMemo(() => {
    if (!normalizedCode) return null;
    const pool = genealogyNodes.length > 0 ? genealogyNodes : DEMO_GENEALOGY_SEED;
    return (
      pool.find((n) => n.memberCode.toUpperCase() === normalizedCode) ||
      DEMO_GENEALOGY_SEED.find((n) => n.memberCode.toUpperCase() === normalizedCode) ||
      null
    );
  }, [genealogyNodes, normalizedCode]);

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await registerWithPortal({
        displayName: fullName,
        phone,
        sponsorCode: normalizedCode,
        preferredLeg,
        includeStarterPackage,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to complete registration.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignIn = async () => {
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await loginWithGooglePortal(normalizedCode);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to sign in with Google.');
    } finally {
      setSubmitting(false);
    }
  };

  const isHi = language === 'hi';

  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,#F4F8EF_0%,#E9F0E4_62%,#E1EBD8_100%)] text-[#0F2417]">
      {/* Clean Brand Header */}
      <header className="border-b border-[#DCE5D5] bg-[#FCFDFA]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <SandhyaBrandMark className="h-8 w-8 shrink-0" />
            <div className="min-w-0">
              <p className="truncate font-display text-base font-bold tracking-tight sm:text-lg">
                <span className="text-[#145A1A]">Sandhya</span>{' '}
                <span className="text-[#4E2A14]">Herbs®</span>
              </p>
              <p className="truncate text-[10px] font-medium text-[#4B5563]">
                Ayurveda · Physiotherapy · Partner Dashboard
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="grid grid-cols-2 gap-0.5 rounded-lg bg-[#EEF3E8] p-0.5">
              {SUPPORTED_LANGUAGES.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLanguage(code)}
                  className={`rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    language === code ? 'bg-[#145A1A] text-white' : 'text-[#374151] hover:text-[#0F2417]'
                  }`}
                >
                  {LANGUAGE_LABELS[code]}
                </button>
              ))}
            </div>

            {onBrowseStore && (
              <button
                type="button"
                onClick={onBrowseStore}
                className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-[#C7D7C0] bg-[#F7FAF3] px-3 py-1.5 text-xs font-semibold text-[#145A1A] hover:bg-[#E9F0E4]"
              >
                <Store className="h-3.5 w-3.5" />
                {isHi ? 'क्लिनिक और स्टोर देखें' : 'Browse Clinic & Store'}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Entry Section: Sign Up First, Login Option if Already Signed Up */}
      <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:py-10">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
          {/* Left Welcome Summary */}
          <div className="lg:col-span-5 space-y-5">
            <div className="rounded-3xl border border-[#C7D7C0] bg-[#0B311A] p-6 text-white shadow-xl sm:p-7">
              <span className="inline-flex items-center gap-1.5 rounded-md bg-[#175732] px-2.5 py-1 text-[11px] font-bold text-[#FACC15]">
                <ShieldCheck className="h-3.5 w-3.5" />
                {isHi ? 'पार्टनर और क्लिनिक पोर्टल' : 'Sandhya Herbs Member Portal'}
              </span>

              <h1 className="mt-4 font-display text-2xl font-bold leading-snug text-white sm:text-3xl">
                {isHi
                  ? 'पहले साइन अप करें या लॉगिन करके अपना डैशबोर्ड खोलें'
                  : 'Create Your Account or Sign In to Open Your Dashboard'}
              </h1>

              <p className="mt-2.5 text-xs leading-relaxed text-[#D0E2CB] sm:text-sm">
                {isHi
                  ? 'नए उपयोगकर्ता साइन अप फॉर्म भरकर अपनी पार्टनर ID और रेफरल ट्री शुरू करें। यदि आप पहले से साइन अप हैं, तो सीधे लॉगिन विकल्प चुनें।'
                  : 'New members can register below with their sponsor code to generate a Partner ID. If you already signed up, switch to Login to enter your User Dashboard.'}
              </p>

              <div className="mt-5 space-y-2.5 border-t border-white/15 pt-4 text-xs text-[#E4EFE0]">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#FACC15]" />
                  <span>
                    {isHi
                      ? '₹1,500 स्टार्टर पैकेज · QR/UPI + UTR द्वारा मैन्युअल सत्यापन'
                      : '₹1,500 Active Starter Package · QR/UPI + UTR Verification'}
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#FACC15]" />
                  <span>
                    {isHi
                      ? 'लाइव 10-लेवल नेटवर्क आय और रेफरल लिंक डैशबोर्ड'
                      : 'Live Referral Genealogy Tree, Wallet & 10-Level Earnings'}
                  </span>
                </div>
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#FACC15]" />
                  <span>
                    {isHi
                      ? 'फिजियोथेरेपी अपॉइंटमेंट और आयुर्वेदिक उत्पाद ऑर्डर'
                      : 'Physiotherapy Clinic Bookings & Herbal Wellness Orders'}
                  </span>
                </div>
              </div>

              {onBrowseStore && (
                <button
                  type="button"
                  onClick={onBrowseStore}
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 py-2.5 text-xs font-semibold text-white hover:bg-white/15 sm:hidden"
                >
                  <Store className="h-3.5 w-3.5 text-[#FACC15]" />
                  {isHi ? 'क्लिनिक और स्टोर देखें' : 'Browse Clinic & Store'}
                </button>
              )}
            </div>
          </div>

          {/* Right Auth Card: Sign Up First + Login Tab */}
          <div className="lg:col-span-7">
            <div className="overflow-hidden rounded-3xl border border-[#C7D7C0] bg-[#FCFDFA] shadow-xl">
              {/* Top Switcher Bar */}
              <div className="bg-[#0B311A] p-3 sm:px-6 sm:py-4">
                <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#072111] p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setTab('signup');
                      setErrorMsg(null);
                    }}
                    className={`flex h-10 items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors sm:text-sm ${
                      tab === 'signup'
                        ? 'bg-[#EAB308] text-[#0B311A]'
                        : 'text-[#DCEAD8] hover:text-white'
                    }`}
                  >
                    <UserPlus className="h-4 w-4" />
                    {isHi ? 'नया साइन अप (Sign Up)' : 'Sign Up (New User)'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTab('signin');
                      setErrorMsg(null);
                    }}
                    className={`flex h-10 items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors sm:text-sm ${
                      tab === 'signin'
                        ? 'bg-[#EAB308] text-[#0B311A]'
                        : 'text-[#DCEAD8] hover:text-white'
                    }`}
                  >
                    <LogIn className="h-4 w-4" />
                    {isHi ? 'लॉगिन (Login)' : 'Login (Existing User)'}
                  </button>
                </div>
              </div>

              <div className="p-5 sm:p-6">
                {tab === 'signup' ? (
                  <form onSubmit={handleSignUp} className="space-y-4">
                    {normalizedCode ? (
                      <div className="rounded-2xl border border-[#145A1A]/30 bg-[#EBF4E4] px-3.5 py-2.5">
                        <div className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#145A1A]" />
                          <div className="min-w-0 text-xs">
                            <p className="font-bold text-[#145A1A]">
                              Referral Code Applied:{' '}
                              <span className="font-mono text-[#0B311A]">{normalizedCode}</span>
                            </p>
                            <p className="mt-0.5 text-[11px] text-[#2E4B38]">
                              {matchedSponsor
                                ? `Referred by ${matchedSponsor.displayName} (${matchedSponsor.memberCode}). You will be placed under their team.`
                                : 'Your new Partner ID will be linked under this referrer upon registration.'}
                            </p>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-2xl border border-[#DCE5D5] bg-[#F4F7F0] px-3.5 py-2.5 text-[11px] text-[#375140]">
                        {isHi
                          ? 'यदि किसी ने आपको रेफर किया है तो उनका कोड डालें (या खाली छोड़ें)।'
                          : 'Enter your referrer’s Sponsor Code below if you were invited (or leave blank to join under the clinic root).'}
                      </div>
                    )}

                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                      <div>
                        <label className="block text-xs font-semibold text-[#111827]">
                          {isHi ? 'पूरा नाम' : 'Full Name'} <span className="text-rose-600">*</span>
                        </label>
                        <div className="relative mt-1">
                          <User className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#5A7261]" />
                          <input
                            type="text"
                            required
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            placeholder={isHi ? 'अपना पूरा नाम लिखें' : 'Enter your full name'}
                            className="h-10 w-full rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] pl-9 pr-3 text-sm text-[#111827] focus:border-[#145A1A] focus:bg-white focus:outline-none"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#111827]">
                          {isHi ? 'मोबाइल / WhatsApp नंबर' : 'Mobile / WhatsApp'}{' '}
                          <span className="text-rose-600">*</span>
                        </label>
                        <div className="relative mt-1">
                          <Phone className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#5A7261]" />
                          <input
                            type="tel"
                            required
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="10-digit mobile number"
                            className="h-10 w-full rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] pl-9 pr-3 font-mono text-sm text-[#111827] focus:border-[#145A1A] focus:bg-white focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                      <div>
                        <label className="flex items-center justify-between text-xs font-semibold text-[#111827]">
                          <span>{isHi ? 'रेफरल / स्पॉन्सर कोड' : 'Referrer / Sponsor Code'}</span>
                          {incomingReferralCode && normalizedCode === incomingReferralCode && (
                            <span className="font-mono text-[10px] font-bold text-[#145A1A]">
                              Auto-filled
                            </span>
                          )}
                        </label>
                        <div className="relative mt-1">
                          <GitBranch className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#5A7261]" />
                          <input
                            type="text"
                            value={sponsorCode}
                            onChange={(e) => setSponsorCode(e.target.value.toUpperCase())}
                            placeholder="e.g. KC-1001"
                            className="h-10 w-full rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] pl-9 pr-3 font-mono text-sm uppercase text-[#111827] focus:border-[#145A1A] focus:bg-white focus:outline-none"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#111827]">
                          {isHi ? 'टीम प्लेसमेंट' : 'Network Placement Leg'}
                        </label>
                        <div className="mt-1 grid grid-cols-3 gap-1.5">
                          {(
                            [
                              { id: 'auto', label: 'Auto' },
                              { id: 'left', label: 'Left' },
                              { id: 'right', label: 'Right' },
                            ] as const
                          ).map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setPreferredLeg(opt.id)}
                              className={`h-10 rounded-xl border text-xs font-semibold transition-colors ${
                                preferredLeg === opt.id
                                  ? 'border-[#145A1A] bg-[#EBF4E4] text-[#145A1A]'
                                  : 'border-[#DCE5D5] bg-[#F7FAF3] text-[#4B5563] hover:bg-[#EEF3E8]'
                              }`}
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    <JoiningPackagesGrid
                      variant="compact"
                      autoAddStarter={includeStarterPackage}
                      onToggleAutoAddStarter={setIncludeStarterPackage}
                    />

                    {errorMsg && (
                      <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                        {errorMsg}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#145A1A] text-sm font-bold text-white hover:bg-[#0E4413] disabled:opacity-60 transition-colors"
                    >
                      <ShieldCheck className="h-4 w-4 text-[#FACC15]" />
                      {submitting
                        ? isHi
                          ? 'खाता बन रहा है...'
                          : 'Creating Account...'
                        : isHi
                          ? 'साइन अप करें और डैशबोर्ड खोलें'
                          : 'Sign Up & Verify with Google'}
                    </button>

                    <div className="flex flex-col items-center justify-between gap-2 border-t border-[#E6EBE1] pt-3 sm:flex-row">
                      <button
                        type="button"
                        onClick={() => {
                          setTab('signin');
                          setErrorMsg(null);
                        }}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#145A1A] hover:underline"
                      >
                        <LogIn className="h-3.5 w-3.5" />
                        {isHi
                          ? 'पहले से साइन अप है? यहाँ से लॉगिन करें'
                          : 'Already Signed Up? Click here to Login'}
                      </button>

                      {onBrowseStore && (
                        <button
                          type="button"
                          onClick={onBrowseStore}
                          className="text-xs font-medium text-[#4B5563] hover:text-[#145A1A] hover:underline"
                        >
                          {isHi ? 'पहले क्लिनिक व प्रोडक्ट देखें →' : 'Explore Clinic & Shop first →'}
                        </button>
                      )}
                    </div>
                  </form>
                ) : (
                  <div className="space-y-4 py-2">
                    <div className="rounded-2xl border border-[#DCE5D5] bg-[#F4F7F0] p-5">
                      <h2 className="text-base font-bold text-[#111827]">
                        {isHi ? 'पंजीकृत सदस्य लॉगिन' : 'Registered Member Login'}
                      </h2>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#4B5563]">
                        {isHi
                          ? 'अपने पंजीकृत Google खाते से लॉगिन करें और सीधे अपना यूज़र डैशबोर्ड, वॉलेट और रेफरल नेटवर्क खोलें।'
                          : 'Sign in with your registered Google account to immediately open your User Dashboard, wallet balance, UTR deposits, and referral network.'}
                      </p>
                    </div>

                    {errorMsg && (
                      <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                        {errorMsg}
                      </p>
                    )}

                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleSignIn}
                      className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#145A1A] text-sm font-bold text-white hover:bg-[#0E4413] disabled:opacity-60 transition-colors"
                    >
                      <ShieldCheck className="h-4 w-4 text-[#FACC15]" />
                      {submitting
                        ? isHi
                          ? 'लॉगिन हो रहा है...'
                          : 'Signing In...'
                        : isHi
                          ? 'Google से लॉगिन करें और डैशबोर्ड खोलें'
                          : 'Login with Google & Open Dashboard'}
                      <ArrowRight className="h-4 w-4 text-[#FACC15]" />
                    </button>

                    <div className="flex flex-col items-center justify-between gap-2 border-t border-[#E6EBE1] pt-3 sm:flex-row">
                      <button
                        type="button"
                        onClick={() => {
                          setTab('signup');
                          setErrorMsg(null);
                        }}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#145A1A] hover:underline"
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        {isHi
                          ? 'नए यूज़र हैं? नया साइन अप करें'
                          : 'New user? Create an Account (Sign Up)'}
                      </button>

                      {onBrowseStore && (
                        <button
                          type="button"
                          onClick={onBrowseStore}
                          className="text-xs font-medium text-[#4B5563] hover:text-[#145A1A] hover:underline"
                        >
                          {isHi ? 'क्लिनिक और स्टोर देखें →' : 'Browse Clinic & Store →'}
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
