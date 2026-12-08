import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Eye,
  EyeOff,
  GitBranch,
  HelpCircle,
  KeyRound,
  LogIn,
  Mail,
  Phone,
  Share2,
  ShieldCheck,
  Store,
  User,
  UserPlus,
  Users,
} from 'lucide-react';
import { parseSponsorInput, type RegisteredPartnerSummary, useApp } from '../core/AppContext';
import { copyToClipboard } from '../core/clipboard';
import { LANGUAGE_LABELS, SUPPORTED_LANGUAGES } from '../core/i18n';
import { SandhyaBrandLockup } from './SandhyaLogo';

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
    resolveSponsorLookup,
    language,
    setLanguage,
    showToast,
  } = useApp();

  const [tab, setTab] = useState<'signin' | 'signup'>(incomingReferralCode ? 'signup' : 'signin');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [sponsorCode, setSponsorCode] = useState(incomingReferralCode);
  const [registerForOther, setRegisterForOther] = useState(false);
  const [showOptionalFields, setShowOptionalFields] = useState(false);
  const [verifiedSponsor, setVerifiedSponsor] = useState<{
    found: boolean;
    memberCode?: string;
    displayName?: string;
    checkedCode?: string;
  } | null>(null);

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
      setSponsorCode(parseSponsorInput(incomingReferralCode));
      setTab('signup');
    }
  }, [incomingReferralCode]);

  const normalizedCode = parseSponsorInput(sponsorCode);
  const phoneDigits = phone.replace(/\D/g, '').slice(-10);
  const isPhoneValid = phoneDigits.length === 10;
  const isPasswordValid = password.length >= 6;

  const localMatchedSponsor = useMemo(() => {
    if (!normalizedCode) return null;
    const compactCode = normalizedCode.replace(/-/g, '');
    return (
      genealogyNodes.find(
        (n) =>
          n.memberCode.toUpperCase() === normalizedCode ||
          n.memberCode.toUpperCase().replace(/-/g, '') === compactCode ||
          (!normalizedCode.startsWith('KC-') && n.memberCode.toUpperCase() === `KC-${normalizedCode}`),
      ) || null
    );
  }, [genealogyNodes, normalizedCode]);

  useEffect(() => {
    if (!normalizedCode || normalizedCode.length < 4) {
      setVerifiedSponsor(null);
      return;
    }
    if (localMatchedSponsor) {
      setVerifiedSponsor({
        found: true,
        memberCode: localMatchedSponsor.memberCode,
        displayName: localMatchedSponsor.displayName,
        checkedCode: normalizedCode,
      });
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      const res = await resolveSponsorLookup(normalizedCode);
      if (!cancelled) {
        setVerifiedSponsor({ ...res, checkedCode: normalizedCode });
      }
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [localMatchedSponsor, normalizedCode, resolveSponsorLookup]);

  const matchedSponsor = localMatchedSponsor || (verifiedSponsor?.found ? verifiedSponsor : null);

  const isHi = language === 'hi';

  const handlePhoneChange = (raw: string) => {
    const digitsOnly = raw.replace(/\D/g, '');
    if (digitsOnly.length > 10 && digitsOnly.startsWith('91')) {
      setPhone(digitsOnly.slice(2, 12));
      return;
    }
    setPhone(digitsOnly.slice(0, 10));
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setCreatedOther(null);

    if (fullName.trim().length < 2) {
      setErrorMsg(isHi ? 'कृपया पूरा नाम लिखें (कम से कम 2 अक्षर)।' : 'Please enter full name (at least 2 characters).');
      return;
    }
    if (!isPhoneValid) {
      setErrorMsg(isHi ? 'कृपया सही 10 अंकों का मोबाइल नंबर डालें।' : 'Please enter a valid 10-digit mobile number.');
      return;
    }
    if (!isPasswordValid) {
      setErrorMsg(isHi ? 'पासवर्ड कम से कम 6 अक्षर का होना चाहिए।' : 'Password must be at least 6 characters.');
      return;
    }

    if (normalizedCode) {
      const check = await resolveSponsorLookup(normalizedCode);
      if (!check.found) {
        setErrorMsg(
          isHi
            ? 'यह स्पॉन्सर / रेफरल कोड नहीं मिला। सही Partner ID (जैसे RAHUL-482) या अपलाइन का 10 अंकों का मोबाइल नंबर डालें।'
            : 'Referral / Sponsor Code not found. Enter a valid Partner ID (e.g. RAHUL-482) or upline 10-digit mobile number.',
        );
        return;
      }
    }

    setSubmitting(true);
    try {
      const summary = await registerWithPassword({
        displayName: fullName,
        phone: phoneDigits,
        email,
        password,
        sponsorCode: normalizedCode,
        includeStarterPackage: false,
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
      setErrorMsg(
        err instanceof Error
          ? err.message
          : isHi
            ? 'मोबाइल नंबर, ईमेल या पासवर्ड गलत है।'
            : 'Invalid mobile number, email, or password.',
      );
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

  const buildShareText = (summary: RegisteredPartnerSummary, pwd: string) =>
    [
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

  const handleCopyOther = async () => {
    if (!createdOther) return;
    await copyToClipboard(buildShareText(createdOther.summary, createdOther.password));
    setCopiedCreds(true);
    showToast(isHi ? 'पार्टनर लॉगिन विवरण कॉपी हो गया।' : 'Partner login details copied.');
    window.setTimeout(() => setCopiedCreds(false), 2000);
  };

  const handleShareOther = async () => {
    if (!createdOther) return;
    const text = buildShareText(createdOther.summary, createdOther.password);
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: 'Sandhya Herbs Login Details', text });
        return;
      } catch {
        // Fallback to copy if share sheet dismissed
      }
    }
    await handleCopyOther();
  };

  return (
    <div className="min-h-screen bg-[#F5F7F2] text-[#0F2417]">
      {/* Clean Sticky Top Brand Header */}
      <header className="sticky top-0 z-30 border-b border-[#346444] bg-sandhya-banner text-[#DCE7DD]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <SandhyaBrandLockup compact />

          <div className="flex items-center gap-2 shrink-0">
            <div
              role="group"
              aria-label="Language selector"
              className="grid grid-cols-2 gap-0.5 rounded-xl bg-[#193723] p-1"
            >
              {SUPPORTED_LANGUAGES.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLanguage(code)}
                  className={`min-h-[36px] rounded-lg px-3 text-xs font-semibold transition-colors ${
                    language === code ? 'bg-[#D8A473] text-[#173420]' : 'text-[#DCE7DD] hover:text-white'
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
                className="hidden sm:inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3.5 text-xs font-semibold text-white hover:bg-white/20 transition-colors"
              >
                <Store className="h-4 w-4 text-[#D8A473]" />
                {isHi ? 'क्लिनिक और स्टोर देखें' : 'Browse Clinic & Store'}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content: Mobile puts Form FIRST above the fold; Desktop uses balanced 2-column layout */}
      <main className="mx-auto max-w-6xl px-4 py-5 sm:px-6 lg:py-10">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start lg:gap-8">
          {/* Form Card: Order 1 on Mobile for instant access, Order 2 on Desktop */}
          <div className="order-1 lg:order-2 lg:col-span-7">
            <div className="overflow-hidden rounded-3xl border border-[#D4E0CD] bg-[#FCFDFA] shadow-lg">
              {/* Friendly Segmented Tab Bar */}
              <div className="border-b border-[#E6EBE1] bg-[#F7FAF3] p-3 sm:px-6 sm:py-4">
                <div className="grid grid-cols-2 gap-2 rounded-2xl bg-[#E8EFE2] p-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setTab('signin');
                      setErrorMsg(null);
                    }}
                    className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl text-sm font-bold transition-all ${
                      tab === 'signin'
                        ? 'bg-[#145A1A] text-white shadow-sm'
                        : 'text-[#374151] hover:text-[#0F2417]'
                    }`}
                  >
                    <LogIn className="h-4 w-4" />
                    <span>{isHi ? 'लॉगिन (Login)' : 'Login'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTab('signup');
                      setErrorMsg(null);
                    }}
                    className={`flex min-h-[44px] items-center justify-center gap-2 rounded-xl text-sm font-bold transition-all ${
                      tab === 'signup'
                        ? 'bg-[#145A1A] text-white shadow-sm'
                        : 'text-[#374151] hover:text-[#0F2417]'
                    }`}
                  >
                    <UserPlus className="h-4 w-4" />
                    <span>{isHi ? 'नया रजिस्टर (Register)' : 'Register'}</span>
                  </button>
                </div>
              </div>

              <div className="p-5 sm:p-7">
                {tab === 'signin' ? (
                  <form onSubmit={handlePasswordSignIn} className="space-y-4">
                    <div>
                      <h1 style={{ textWrap: 'balance' }} className="font-display text-xl font-bold text-[#0F2417] sm:text-2xl">
                        {isHi ? 'अपने खाते में लॉगिन करें' : 'Welcome back, Partner'}
                      </h1>
                      <p className="mt-1 text-sm text-[#4B5563]">
                        {isHi
                          ? 'अपना 10 अंकों का मोबाइल नंबर, Partner ID या ईमेल डालें।'
                          : 'Sign in with your 10-digit Mobile Number, Partner ID, or Email.'}
                      </p>
                    </div>

                    <div>
                      <label htmlFor="auth-login-id" className="block text-sm font-semibold text-[#111827]">
                        {isHi ? 'मोबाइल नंबर, Partner ID या ईमेल' : 'Mobile Number, Partner ID or Email'}
                      </label>
                      <div className="relative mt-1.5">
                        <Phone className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-[#5A7261]" />
                        <input
                          id="auth-login-id"
                          type="text"
                          required
                          autoComplete="username"
                          value={loginIdentifier}
                          onChange={(e) => setLoginIdentifier(e.target.value)}
                          placeholder={isHi ? 'जैसे 9876543210 या Partner ID' : 'e.g. 9876543210 or Partner ID'}
                          className="h-12 w-full rounded-xl border border-[#C7D7C0] bg-[#FAFBF8] pl-11 pr-4 text-base text-[#111827] placeholder:text-[#7A8C7F] focus:border-[#145A1A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#145A1A]/15 sm:text-sm"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="auth-login-pwd" className="block text-sm font-semibold text-[#111827]">
                        {isHi ? 'पासवर्ड' : 'Password'}
                      </label>
                      <div className="relative mt-1.5">
                        <KeyRound className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-[#5A7261]" />
                        <input
                          id="auth-login-pwd"
                          type={showLoginPassword ? 'text' : 'password'}
                          required
                          autoComplete="current-password"
                          value={loginPassword}
                          onChange={(e) => setLoginPassword(e.target.value)}
                          placeholder={isHi ? 'अपना पासवर्ड डालें' : 'Enter your password'}
                          className="h-12 w-full rounded-xl border border-[#C7D7C0] bg-[#FAFBF8] pl-11 pr-12 text-base text-[#111827] placeholder:text-[#7A8C7F] focus:border-[#145A1A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#145A1A]/15 sm:text-sm"
                        />
                        <button
                          type="button"
                          onClick={() => setShowLoginPassword((prev) => !prev)}
                          className="absolute right-1 top-1 flex h-10 w-10 items-center justify-center rounded-lg text-[#5A7261] hover:bg-[#EEF3E8] hover:text-[#111827]"
                          aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                        >
                          {showLoginPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                        </button>
                      </div>
                    </div>

                    {errorMsg && (
                      <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
                        {errorMsg}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#145A1A] text-sm font-bold text-white shadow-sm hover:bg-[#0E4413] active:scale-[0.99] disabled:opacity-60 transition-all"
                    >
                      <LogIn className="h-4 w-4 text-[#FACC15]" />
                      <span>
                        {submitting
                          ? isHi
                            ? 'लॉगिन हो रहा है...'
                            : 'Signing In...'
                          : isHi
                            ? 'लॉगिन करें'
                            : 'Sign In to Dashboard'}
                      </span>
                      <ArrowRight className="h-4 w-4 text-[#FACC15]" />
                    </button>

                    <div className="relative flex items-center py-1">
                      <div className="grow border-t border-[#E2E9DC]" />
                      <span className="mx-3 text-xs font-medium text-[#6B7280]">
                        {isHi ? 'या' : 'or'}
                      </span>
                      <div className="grow border-t border-[#E2E9DC]" />
                    </div>

                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleGoogleSignIn}
                      className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#C7D7C0] bg-[#FAFBF8] text-sm font-semibold text-[#0F2417] hover:bg-[#EDF3E7] disabled:opacity-60 transition-colors"
                    >
                      <ShieldCheck className="h-4 w-4 text-[#145A1A]" />
                      {isHi ? 'Google से लॉगिन करें' : 'Continue with Google'}
                    </button>

                    <div className="flex items-start gap-2 rounded-xl bg-[#F4F7F0] px-3.5 py-2.5 text-xs text-[#43594A]">
                      <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#145A1A]" />
                      <span>
                        {isHi
                          ? 'पासवर्ड भूल गए? कृपया अपने स्पॉन्सर या क्लिनिक सपोर्ट से संपर्क करें।'
                          : 'Forgot your password? Ask your Sponsor or Clinic Support to reset your access.'}
                      </span>
                    </div>

                    <div className="flex flex-col items-center justify-between gap-2 border-t border-[#E6EBE1] pt-4 sm:flex-row">
                      <button
                        type="button"
                        onClick={() => {
                          setTab('signup');
                          setErrorMsg(null);
                        }}
                        className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-bold text-[#145A1A] hover:underline"
                      >
                        <UserPlus className="h-4 w-4" />
                        {isHi ? 'नए यूज़र हैं? नया खाता बनाएं' : 'New here? Create a free Partner Account'}
                      </button>

                      {onBrowseStore && (
                        <button
                          type="button"
                          onClick={onBrowseStore}
                          className="inline-flex min-h-[44px] items-center text-xs font-semibold text-[#4B5563] hover:text-[#145A1A] hover:underline"
                        >
                          {isHi ? 'क्लिनिक और स्टोर देखें →' : 'Browse Clinic & Store →'}
                        </button>
                      )}
                    </div>
                  </form>
                ) : (
                  <form onSubmit={handleSignUp} className="space-y-4">
                    <div>
                      <h1 style={{ textWrap: 'balance' }} className="font-display text-xl font-bold text-[#0F2417] sm:text-2xl">
                        {isHi ? 'आसान 1-स्टेप रजिस्ट्रेशन' : 'Create Your Partner Account'}
                      </h1>
                      <p className="mt-1 text-sm text-[#4B5563]">
                        {isHi
                          ? 'बस नाम, मोबाइल नंबर और पासवर्ड डालें — तुरंत Partner ID पाएं।'
                          : 'Just enter name, mobile number, and password to get started in seconds.'}
                      </p>
                    </div>

                    {/* Simple Who Are You Registering Selector */}
                    <div className="grid grid-cols-2 gap-2 rounded-2xl border border-[#DCE5D5] bg-[#F4F7F0] p-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setRegisterForOther(false);
                          setCreatedOther(null);
                        }}
                        className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-bold transition-colors sm:text-sm ${
                          !registerForOther
                            ? 'bg-white text-[#145A1A] shadow-xs border border-[#C7D7C0]'
                            : 'text-[#4B5563] hover:text-[#0F2417]'
                        }`}
                      >
                        <User className="h-4 w-4 shrink-0" />
                        <span>{isHi ? 'खुद के लिए' : 'For Myself'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setRegisterForOther(true);
                          setShowOptionalFields(true);
                        }}
                        className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-bold transition-colors sm:text-sm ${
                          registerForOther
                            ? 'bg-white text-[#145A1A] shadow-xs border border-[#C7D7C0]'
                            : 'text-[#4B5563] hover:text-[#0F2417]'
                        }`}
                      >
                        <Users className="h-4 w-4 shrink-0" />
                        <span>{isHi ? 'टीम सदस्य के लिए' : 'For a Team Member'}</span>
                      </button>
                    </div>

                    {registerForOther && (
                      <p className="rounded-xl bg-[#EBF4E4] px-3.5 py-2 text-xs text-[#1B4323]">
                        {isHi
                          ? 'रजिस्ट्रेशन के बाद आप इसी स्क्रीन पर रहेंगे और नए सदस्य का लॉगिन विवरण कॉपी/शेयर कर पाएंगे।'
                          : 'You will stay on this screen after registration with a ready-to-share login card for your new member.'}
                      </p>
                    )}

                    {/* Applied Sponsor Banner */}
                    {normalizedCode && (
                      <div
                        className={`rounded-2xl border px-4 py-3 ${
                          verifiedSponsor?.checkedCode === normalizedCode && !matchedSponsor
                            ? 'border-amber-300 bg-amber-50'
                            : 'border-[#145A1A]/25 bg-[#EBF4E4]'
                        }`}
                      >
                        <div className="flex items-start gap-2.5">
                          {verifiedSponsor?.checkedCode === normalizedCode && !matchedSponsor ? (
                            <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                          ) : (
                            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#145A1A]" />
                          )}
                          <div className="min-w-0 text-xs">
                            <p
                              className={`font-bold ${
                                verifiedSponsor?.checkedCode === normalizedCode && !matchedSponsor
                                  ? 'text-amber-900'
                                  : 'text-[#145A1A]'
                              }`}
                            >
                              {isHi ? 'स्पॉन्सर कोड:' : 'Referral Code:'}{' '}
                              <span className="font-mono">
                                {matchedSponsor?.memberCode || normalizedCode}
                              </span>
                            </p>
                            <p
                              className={`mt-0.5 ${
                                verifiedSponsor?.checkedCode === normalizedCode && !matchedSponsor
                                  ? 'text-amber-800'
                                  : 'text-[#2E4B38]'
                              }`}
                            >
                              {matchedSponsor
                                ? isHi
                                  ? `सत्यापित अपलाइन: ${matchedSponsor.displayName} (${matchedSponsor.memberCode})`
                                  : `Verified Upline: ${matchedSponsor.displayName} (${matchedSponsor.memberCode})`
                                : verifiedSponsor?.checkedCode === normalizedCode
                                  ? isHi
                                    ? 'यह कोड नहीं मिला — सही Partner ID (जैसे RAHUL-482) या अपलाइन का मोबाइल नंबर जांचें।'
                                    : 'Not found yet — check Partner ID (e.g. RAHUL-482) or upline 10-digit mobile.'
                                  : isHi
                                    ? 'नया Partner ID इस रेफरल कोड से जुड़ेगा।'
                                    : 'Checking referrer code...'}
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Success Card when Registering a Team Member */}
                    {createdOther && (
                      <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4 text-xs text-emerald-950">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="flex items-center gap-1.5 text-sm font-bold text-emerald-900">
                            <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                            {isHi ? 'सदस्य जुड़ गए:' : 'Partner Registered:'}{' '}
                            <span className="font-mono">{createdOther.summary.memberCode}</span>
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={handleCopyOther}
                              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-emerald-800 px-3 text-xs font-semibold text-white hover:bg-emerald-900"
                            >
                              {copiedCreds ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                              {copiedCreds ? (isHi ? 'कॉपी हुआ' : 'Copied') : isHi ? 'कॉपी करें' : 'Copy'}
                            </button>
                            <button
                              type="button"
                              onClick={handleShareOther}
                              className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-emerald-700 bg-white px-3 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
                            >
                              <Share2 className="h-3.5 w-3.5" />
                              {isHi ? 'शेयर' : 'Share'}
                            </button>
                          </div>
                        </div>
                        <div className="mt-2 grid grid-cols-1 gap-1 font-mono text-xs sm:grid-cols-2">
                          <p>Mobile: {createdOther.summary.phone}</p>
                          <p>Password: {createdOther.password}</p>
                        </div>
                      </div>
                    )}

                    {/* Core 3 Essential Fields */}
                    <div>
                      <label htmlFor="auth-signup-name" className="block text-sm font-semibold text-[#111827]">
                        {isHi ? 'पूरा नाम' : 'Full Name'} <span className="text-rose-600">*</span>
                      </label>
                      <div className="relative mt-1.5">
                        <User className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-[#5A7261]" />
                        <input
                          id="auth-signup-name"
                          type="text"
                          required
                          autoComplete="name"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          placeholder={isHi ? 'जैसे: रमेश कुमार' : 'e.g. Ramesh Kumar'}
                          className="h-12 w-full rounded-xl border border-[#C7D7C0] bg-[#FAFBF8] pl-11 pr-4 text-base text-[#111827] placeholder:text-[#7A8C7F] focus:border-[#145A1A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#145A1A]/15 sm:text-sm"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <label htmlFor="auth-signup-phone" className="block text-sm font-semibold text-[#111827]">
                            {isHi ? 'मोबाइल नंबर' : 'Mobile Number'} <span className="text-rose-600">*</span>
                          </label>
                          {isPhoneValid && (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#145A1A]">
                              <Check className="h-3 w-3" /> 10 digits
                            </span>
                          )}
                        </div>
                        <div className="relative mt-1.5 flex">
                          <span className="inline-flex h-12 items-center rounded-l-xl border border-r-0 border-[#C7D7C0] bg-[#EEF3E8] px-3 font-mono text-sm font-semibold text-[#1B4323]">
                            +91
                          </span>
                          <input
                            id="auth-signup-phone"
                            type="tel"
                            inputMode="numeric"
                            autoComplete="tel-national"
                            required
                            maxLength={12}
                            value={phone}
                            onChange={(e) => handlePhoneChange(e.target.value)}
                            placeholder="9876543210"
                            className="h-12 w-full rounded-r-xl border border-[#C7D7C0] bg-[#FAFBF8] px-3.5 font-mono text-base text-[#111827] placeholder:text-[#7A8C7F] focus:border-[#145A1A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#145A1A]/15 sm:text-sm"
                          />
                        </div>
                      </div>

                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <label htmlFor="auth-signup-pwd" className="block text-sm font-semibold text-[#111827]">
                            {isHi ? 'पासवर्ड बनाएं' : 'Create Password'} <span className="text-rose-600">*</span>
                          </label>
                          {password.length > 0 && (
                            <span
                              className={`text-[11px] font-semibold ${
                                isPasswordValid ? 'text-[#145A1A]' : 'text-amber-700'
                              }`}
                            >
                              {isPasswordValid
                                ? isHi
                                  ? 'तैयार ✓'
                                  : 'Ready ✓'
                                : isHi
                                  ? `${password.length}/6 अक्षर`
                                  : `${password.length}/6 chars`}
                            </span>
                          )}
                        </div>
                        <div className="relative mt-1.5">
                          <KeyRound className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-[#5A7261]" />
                          <input
                            id="auth-signup-pwd"
                            type={showPassword ? 'text' : 'password'}
                            required
                            minLength={6}
                            autoComplete="new-password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder={isHi ? 'कम से कम 6 अक्षर' : 'Min 6 characters'}
                            className="h-12 w-full rounded-xl border border-[#C7D7C0] bg-[#FAFBF8] pl-11 pr-12 text-base text-[#111827] placeholder:text-[#7A8C7F] focus:border-[#145A1A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#145A1A]/15 sm:text-sm"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((prev) => !prev)}
                            className="absolute right-1 top-1 flex h-10 w-10 items-center justify-center rounded-lg text-[#5A7261] hover:bg-[#EEF3E8] hover:text-[#111827]"
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                          >
                            {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Always-Visible Sponsor / Referral Code Field */}
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <label htmlFor="auth-signup-sponsor" className="block text-sm font-semibold text-[#111827]">
                          {isHi ? 'स्पॉन्सर / रेफरल कोड (Partner ID या मोबाइल)' : 'Sponsor / Referral Code (Partner ID or Mobile)'}
                        </label>
                        <span className="text-[11px] font-medium text-[#5A7261]">
                          {isHi ? 'अपलाइन से जुड़ने हेतु' : 'Links to upline'}
                        </span>
                      </div>
                      <div className="relative mt-1.5">
                        <GitBranch className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-[#5A7261]" />
                        <input
                          id="auth-signup-sponsor"
                          type="text"
                          value={sponsorCode}
                          onChange={(e) => setSponsorCode(parseSponsorInput(e.target.value))}
                          placeholder={isHi ? 'जैसे RAHUL-482 या अपलाइन मोबाइल नंबर' : 'e.g. RAHUL-482 or upline mobile'}
                          className="h-12 w-full rounded-xl border border-[#C7D7C0] bg-[#FAFBF8] pl-11 pr-4 font-mono text-sm uppercase text-[#111827] placeholder:text-[#7A8C7F] focus:border-[#145A1A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#145A1A]/15"
                        />
                      </div>
                    </div>

                    {/* Optional Email Toggle */}
                    <div className="rounded-2xl border border-[#DCE5D5] bg-[#F7FAF3]">
                      <button
                        type="button"
                        onClick={() => setShowOptionalFields((prev) => !prev)}
                        className="flex min-h-[42px] w-full items-center justify-between px-4 py-2 text-left text-xs font-semibold text-[#1B4323] hover:bg-[#EEF3E8]/60 rounded-2xl transition-colors"
                      >
                        <span>
                          {isHi ? 'ईमेल जोड़ें (वैकल्पिक)' : 'Add Email Address (Optional)'}
                        </span>
                        {showOptionalFields ? (
                          <ChevronUp className="h-4 w-4 shrink-0 text-[#145A1A]" />
                        ) : (
                          <ChevronDown className="h-4 w-4 shrink-0 text-[#145A1A]" />
                        )}
                      </button>

                      {showOptionalFields && (
                        <div className="border-t border-[#DCE5D5] px-4 py-3.5">
                          <label htmlFor="auth-signup-email" className="block text-xs font-semibold text-[#111827]">
                            {isHi ? 'ईमेल पता (वैकल्पिक)' : 'Email Address (Optional)'}
                          </label>
                          <div className="relative mt-1">
                            <Mail className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-[#5A7261]" />
                            <input
                              id="auth-signup-email"
                              type="email"
                              autoComplete="email"
                              value={email}
                              onChange={(e) => setEmail(e.target.value)}
                              placeholder={isHi ? 'वैकल्पिक — मोबाइल लॉगिन भी चलेगा' : 'Optional — mobile login always works'}
                              className="h-11 w-full rounded-xl border border-[#C7D7C0] bg-white pl-9 pr-3 text-sm text-[#111827] focus:border-[#145A1A] focus:outline-none"
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {errorMsg && (
                      <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800">
                        {errorMsg}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={submitting}
                      className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#145A1A] text-sm font-bold text-white shadow-sm hover:bg-[#0E4413] active:scale-[0.99] disabled:opacity-60 transition-all"
                    >
                      <UserPlus className="h-4 w-4 text-[#FACC15]" />
                      <span>
                        {submitting
                          ? isHi
                            ? 'खाता बन रहा है...'
                            : 'Creating Account...'
                          : registerForOther
                            ? isHi
                              ? 'नया टीम सदस्य रजिस्टर करें'
                              : 'Register Team Member'
                            : isHi
                              ? 'मेरा खाता बनाएं (Sign Up)'
                              : 'Create My Account'}
                      </span>
                    </button>

                    <div className="flex flex-col items-center justify-between gap-2 border-t border-[#E6EBE1] pt-4 sm:flex-row">
                      <button
                        type="button"
                        onClick={() => {
                          setTab('signin');
                          setErrorMsg(null);
                        }}
                        className="inline-flex min-h-[44px] items-center gap-1.5 text-sm font-bold text-[#145A1A] hover:underline"
                      >
                        <LogIn className="h-4 w-4" />
                        {isHi ? 'पहले से खाता है? यहाँ लॉगिन करें' : 'Already have an account? Login here'}
                      </button>

                      {onBrowseStore && (
                        <button
                          type="button"
                          onClick={onBrowseStore}
                          className="inline-flex min-h-[44px] items-center text-xs font-semibold text-[#4B5563] hover:text-[#145A1A] hover:underline"
                        >
                          {isHi ? 'पहले क्लिनिक व स्टोर देखें →' : 'Explore Clinic & Shop first →'}
                        </button>
                      )}
                    </div>
                  </form>
                )}
              </div>
            </div>
          </div>

          {/* Welcome & Key Benefits Panel: Order 2 on Mobile (below form), Order 1 on Desktop */}
          <div className="order-2 lg:order-1 lg:col-span-5 space-y-4">
            <div className="rounded-3xl border border-[#C7D7C0] bg-[#0B311A] p-6 text-white shadow-lg sm:p-7">
              <p className="text-xs font-semibold tracking-wide text-[#FACC15]">
                {isHi ? 'संध्या हर्ब्स · पार्टनर और क्लिनिक पोर्टल' : 'SANDHYA HERBS · PARTNER & CLINIC PORTAL'}
              </p>

              <h2 style={{ textWrap: 'balance' }} className="mt-2.5 font-display text-2xl font-bold leading-snug text-white sm:text-[26px]">
                {isHi
                  ? 'आयुर्वेद, फिजियोथेरेपी और 10-लेवल टीम नेटवर्क — एक जगह'
                  : 'Wellness Care & 10-Level Partner Network in One Place'}
              </h2>

              <p className="mt-2.5 text-sm leading-relaxed text-[#D0E2CB]">
                {isHi
                  ? 'अपने मोबाइल नंबर और पासवर्ड से कुछ ही सेकंड में जुड़ें, ऑर्डर ट्रैक करें और अपनी टीम बढ़ाएं।'
                  : 'Sign in quickly with your mobile number, Partner ID, or email to manage your orders, team genealogy, and wallet.'}
              </p>

              <div className="mt-5 space-y-3 border-t border-white/15 pt-4 text-sm text-[#E8F2E4]">
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#FACC15]" />
                  <span>
                    {isHi
                      ? 'तुरंत नाम-आधारित Partner ID और पर्सनल रेफरल लिंक पाएं'
                      : 'Instant name-based Partner ID & shareable referral link'}
                  </span>
                </div>
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#FACC15]" />
                  <span>
                    {isHi
                      ? 'बिना लॉग-आउट किए अपने फोन से नए सदस्य जोड़ें'
                      : 'Register team members right from your phone without signing out'}
                  </span>
                </div>
                <div className="flex items-start gap-3">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#FACC15]" />
                  <span>
                    {isHi
                      ? 'मोबाइल नंबर, ईमेल या Partner ID से आसान लॉगिन'
                      : 'Simple login via Mobile Number, Partner ID, or Email'}
                  </span>
                </div>
              </div>

              {onBrowseStore && (
                <button
                  type="button"
                  onClick={onBrowseStore}
                  className="mt-5 flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-4 text-xs font-semibold text-white hover:bg-white/15 sm:hidden"
                >
                  <Store className="h-4 w-4 text-[#FACC15]" />
                  {isHi ? 'क्लिनिक और स्टोर देखें' : 'Browse Clinic & Store as Guest'}
                </button>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
