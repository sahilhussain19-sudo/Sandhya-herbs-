import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  GitBranch,
  KeyRound,
  LogIn,
  Mail,
  Phone,
  ShieldCheck,
  Store,
  User,
  UserPlus,
} from 'lucide-react';
import { type RegisteredPartnerSummary, useApp } from '../core/AppContext';
import { copyToClipboard } from '../core/clipboard';
import { LANGUAGE_LABELS, SUPPORTED_LANGUAGES } from '../core/i18n';
import { DEMO_GENEALOGY_SEED } from '../core/seedData';
import { JoiningPackagesGrid } from './JoiningPackagesGrid';
import { SandhyaBrandMark } from './SandhyaLogo';

interface UserAuthGateProps {
  onBrowseStore?: () => void;
}

export const UserAuthGate: React.FC<UserAuthGateProps> = ({ onBrowseStore }) => {
  const {
    registerWithPassword,
    loginWithPassword,
    loginWithGooglePortal,
    genealogyNodes,
    incomingReferralCode,
    language,
    setLanguage,
    showToast,
  } = useApp();

  const [tab, setTab] = useState<'signup' | 'signin'>('signup');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [sponsorCode, setSponsorCode] = useState(incomingReferralCode);
  const [preferredLeg, setPreferredLeg] = useState<'auto' | 'left' | 'right'>('auto');
  const [includeStarterPackage, setIncludeStarterPackage] = useState(true);
  const [registerForOther, setRegisterForOther] = useState(false);

  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  const [createdOther, setCreatedOther] = useState<{
    summary: RegisteredPartnerSummary;
    password: string;
  } | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);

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
    setCreatedOther(null);
    setSubmitting(true);
    try {
      const summary = await registerWithPassword({
        displayName: fullName,
        phone,
        email,
        password,
        sponsorCode: normalizedCode,
        preferredLeg,
        includeStarterPackage,
        staySignedOut: registerForOther,
      });
      if (registerForOther) {
        setCreatedOther({ summary, password });
        setFullName('');
        setPhone('');
        setEmail('');
        setPassword('');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to complete registration.');
    } finally {
      setSubmitting(false);
    }
  };

  const handlePasswordSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      await loginWithPassword(loginIdentifier, loginPassword);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid mobile number, email, or password.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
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

  const handleCopyOther = async () => {
    if (!createdOther) return;
    const { summary, password: pwd } = createdOther;
    const text = [
      `Sandhya Herbs Partner Account`,
      `Name: ${summary.displayName}`,
      `Partner ID: ${summary.memberCode}`,
      `Sponsor Code: ${summary.sponsorCode}`,
      `Website: https://sandhyaherbs.in`,
      `Mobile Login: ${summary.phone}`,
      summary.hasCustomEmail ? `Email Login: ${summary.loginEmail}` : '',
      `Password: ${pwd}`,
    ]
      .filter(Boolean)
      .join('\n');
    await copyToClipboard(text);
    setCopiedCreds(true);
    showToast('Partner login details copied.');
    window.setTimeout(() => setCopiedCreds(false), 2000);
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
                  ? 'मोबाइल नंबर / ईमेल और पासवर्ड से साइन अप या लॉगिन करें'
                  : 'Register or Sign In with Mobile / Email & Password'}
              </h1>

              <p className="mt-2.5 text-xs leading-relaxed text-[#D0E2CB] sm:text-sm">
                {isHi
                  ? 'आप अपने मोबाइल से किसी भी नए सदस्य का रजिस्ट्रेशन कर सकते हैं। बाद में वे अपने मोबाइल पर मोबाइल नंबर या ईमेल और पासवर्ड डालकर लॉगिन कर सकते हैं।'
                  : 'Register yourself or a new partner right from your phone. They can later sign in from any phone using their mobile number or email and password.'}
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
                      ? 'मोबाइल नंबर या ईमेल + पासवर्ड से आसान लॉगिन'
                      : 'Easy Mobile Number / Email & Password Login on Any Device'}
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
                                ? `Referred by ${matchedSponsor.displayName} (${matchedSponsor.memberCode}). Placed under their team.`
                                : 'New Partner ID will be linked under this referrer upon registration.'}
                            </p>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="rounded-2xl border border-[#DCE5D5] bg-[#F4F7F0] px-3.5 py-2.5 text-[11px] text-[#375140]">
                        {isHi
                          ? 'यदि किसी ने आपको रेफर किया है तो उनका कोड डालें (या खाली छोड़ें)।'
                          : 'Enter your referrer’s Sponsor Code below if invited (or leave blank to join under clinic root).'}
                      </div>
                    )}

                    {createdOther && (
                      <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-3.5 text-xs text-emerald-950">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-emerald-900">
                            Partner Registered: {createdOther.summary.memberCode}
                          </span>
                          <button
                            type="button"
                            onClick={handleCopyOther}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-800 px-2.5 py-1 text-[11px] font-semibold text-white"
                          >
                            {copiedCreds ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                            {copiedCreds ? 'Copied' : 'Copy Details'}
                          </button>
                        </div>
                        <p className="mt-1 font-mono text-[11px]">
                          Mobile: {createdOther.summary.phone} · Password: {createdOther.password}
                        </p>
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
                            placeholder={isHi ? 'पूरा नाम लिखें' : 'Enter full name'}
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
                        <label className="block text-xs font-semibold text-[#111827]">
                          {isHi ? 'ईमेल (वैकल्पिक)' : 'Email Address (Optional)'}
                        </label>
                        <div className="relative mt-1">
                          <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#5A7261]" />
                          <input
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder={isHi ? 'वैकल्पिक (मोबाइल से भी लॉगिन होगा)' : 'Optional email address'}
                            className="h-10 w-full rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] pl-9 pr-3 text-sm text-[#111827] focus:border-[#145A1A] focus:bg-white focus:outline-none"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-[#111827]">
                          {isHi ? 'पासवर्ड बनाएं' : 'Create Password'}{' '}
                          <span className="text-rose-600">*</span>
                        </label>
                        <div className="relative mt-1">
                          <KeyRound className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#5A7261]" />
                          <input
                            type={showPassword ? 'text' : 'password'}
                            required
                            minLength={6}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder={isHi ? 'कम से कम 6 अक्षर' : 'Min 6 characters'}
                            className="h-10 w-full rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] pl-9 pr-10 text-sm text-[#111827] focus:border-[#145A1A] focus:bg-white focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((prev) => !prev)}
                            className="absolute right-3 top-2.5 text-[#5A7261] hover:text-[#111827]"
                            aria-label="Toggle password visibility"
                          >
                            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                          </button>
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

                    <label className="flex items-start gap-2 rounded-xl border border-[#DCE5D5] bg-[#F4F7F0] px-3 py-2 text-[11px] text-[#2E4B38] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={registerForOther}
                        onChange={(e) => setRegisterForOther(e.target.checked)}
                        className="mt-0.5 h-3.5 w-3.5 accent-[#145A1A]"
                      />
                      <span>
                        {isHi
                          ? 'मैं अपने मोबाइल से किसी और व्यक्ति का रजिस्ट्रेशन कर रहा हूँ (रजिस्टर करने के बाद यही स्क्रीन खुली रखें)'
                          : 'I am registering someone else from my phone (stay on this screen and show their login details)'}
                      </span>
                    </label>

                    {!registerForOther && (
                      <JoiningPackagesGrid
                        variant="compact"
                        autoAddStarter={includeStarterPackage}
                        onToggleAutoAddStarter={setIncludeStarterPackage}
                      />
                    )}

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
                      <UserPlus className="h-4 w-4 text-[#FACC15]" />
                      {submitting
                        ? isHi
                          ? 'खाता बन रहा है...'
                          : 'Creating Account...'
                        : registerForOther
                          ? isHi
                            ? 'नया पार्टनर रजिस्टर करें'
                            : 'Register Partner Account'
                          : isHi
                            ? 'साइन अप करें (मोबाइल व पासवर्ड से)'
                            : 'Sign Up with Mobile & Password'}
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
                  <form onSubmit={handlePasswordSignIn} className="space-y-4 py-1">
                    <div className="rounded-2xl border border-[#DCE5D5] bg-[#F4F7F0] p-4">
                      <h2 className="text-base font-bold text-[#111827]">
                        {isHi ? 'पंजीकृत सदस्य लॉगिन' : 'Registered Member Login'}
                      </h2>
                      <p className="mt-1 text-xs leading-relaxed text-[#4B5563]">
                        {isHi
                          ? 'अपना पंजीकृत मोबाइल नंबर, ईमेल या पार्टनर ID (KC-...) और पासवर्ड डालकर लॉगिन करें।'
                          : 'Enter your registered 10-digit Mobile Number, Email, or Partner ID and Password to open your Dashboard.'}
                      </p>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#111827]">
                        {isHi ? 'मोबाइल नंबर, ईमेल या Partner ID' : 'Mobile Number, Email or Partner ID'}{' '}
                        <span className="text-rose-600">*</span>
                      </label>
                      <div className="relative mt-1">
                        <Phone className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#5A7261]" />
                        <input
                          type="text"
                          required
                          value={loginIdentifier}
                          onChange={(e) => setLoginIdentifier(e.target.value)}
                          placeholder="e.g. 9876543210, KC-1001 or name@email.com"
                          className="h-10 w-full rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] pl-9 pr-3 text-sm text-[#111827] focus:border-[#145A1A] focus:bg-white focus:outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#111827]">
                        {isHi ? 'पासवर्ड' : 'Password'} <span className="text-rose-600">*</span>
                      </label>
                      <div className="relative mt-1">
                        <KeyRound className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#5A7261]" />
                        <input
                          type={showLoginPassword ? 'text' : 'password'}
                          required
                          value={loginPassword}
                          onChange={(e) => setLoginPassword(e.target.value)}
                          placeholder={isHi ? 'अपना पासवर्ड डालें' : 'Enter your password'}
                          className="h-10 w-full rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] pl-9 pr-10 text-sm text-[#111827] focus:border-[#145A1A] focus:bg-white focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => setShowLoginPassword((prev) => !prev)}
                          className="absolute right-3 top-2.5 text-[#5A7261] hover:text-[#111827]"
                          aria-label="Toggle login password visibility"
                        >
                          {showLoginPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>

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
                      <LogIn className="h-4 w-4 text-[#FACC15]" />
                      {submitting
                        ? isHi
                          ? 'लॉगिन हो रहा है...'
                          : 'Signing In...'
                        : isHi
                          ? 'पासवर्ड से लॉगिन करें'
                          : 'Login with Password'}
                      <ArrowRight className="h-4 w-4 text-[#FACC15]" />
                    </button>

                    <div className="relative flex items-center">
                      <div className="grow border-t border-[#DCE5D5]" />
                      <span className="mx-3 text-[10px] font-semibold uppercase text-[#6B7280]">or</span>
                      <div className="grow border-t border-[#DCE5D5]" />
                    </div>

                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleGoogleSignIn}
                      className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] text-xs font-semibold text-[#0F2417] hover:bg-[#E9F0E4] disabled:opacity-60 transition-colors"
                    >
                      <ShieldCheck className="h-4 w-4 text-[#145A1A]" />
                      {isHi ? 'Google से लॉगिन करें' : 'Login with Google'}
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
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
