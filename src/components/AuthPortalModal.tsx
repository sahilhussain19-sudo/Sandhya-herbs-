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
  User,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { parseSponsorInput, type RegisteredPartnerSummary, useApp } from '../core/AppContext';
import { copyToClipboard } from '../core/clipboard';
import { SandhyaBrandMark } from './SandhyaLogo';
import { SignupReviewBox } from './SignupCredentialsCard';

export const AuthPortalModal: React.FC = () => {
  const {
    authUser,
    authModalOpen,
    authModalMode,
    authModalPrefillSponsor,
    closeAuthModal,
    registerWithPassword,
    loginWithPassword,
    loginWithGooglePortal,
    genealogyNodes,
    incomingReferralCode,
    resolveSponsorLookup,
    language,
    showToast,
  } = useApp();

  const [tab, setTab] = useState<'signup' | 'signin'>(authModalMode);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(true);
  const [sponsorCode, setSponsorCode] = useState(authModalPrefillSponsor || incomingReferralCode);
  const [registerForOther, setRegisterForOther] = useState(false);
  const [showOptionalFields, setShowOptionalFields] = useState(false);
  const [reviewingDraft, setReviewingDraft] = useState(false);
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
    if (authModalOpen) {
      setTab(authModalMode);
      const nextCode = parseSponsorInput(authModalPrefillSponsor || incomingReferralCode || '');
      if (nextCode) {
        setSponsorCode(nextCode);
      }
      setErrorMsg(null);
      setCreatedOther(null);
      setReviewingDraft(false);
    }
  }, [authModalOpen, authModalMode, authModalPrefillSponsor, incomingReferralCode]);

  const normalizedCode = parseSponsorInput(sponsorCode);
  const phoneDigits = phone.replace(/\D/g, '').slice(-10);
  const isPhoneValid = phoneDigits.length === 10;
  const isPasswordValid = password.length >= 6;
  const isHi = language === 'hi';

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

  if (!authModalOpen || authUser) return null;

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
    const cleanEmail = email.trim().toLowerCase();
    if (cleanEmail && !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(cleanEmail)) {
      setErrorMsg(isHi ? 'कृपया सही ईमेल पता डालें या खाली छोड़ दें।' : 'Please enter a valid email address or leave blank.');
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

    setReviewingDraft(true);
  };

  const handleConfirmSaveAccount = async () => {
    setErrorMsg(null);
    setCreatedOther(null);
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
      setReviewingDraft(false);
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
      `Sandhya Herbs Login Details`,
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
    showToast(isHi ? 'लॉगिन विवरण कॉपी हो गया।' : 'Login details copied to share.');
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
        // Fallback to copy
      }
    }
    await handleCopyOther();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-portal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#071F10]/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
    >
      <div className="relative w-full max-w-md overflow-hidden rounded-t-3xl border border-[#C7D7C0] bg-[#FCFDFA] shadow-2xl sm:rounded-3xl">
        {/* Clean Header */}
        <div className="border-b border-[#346444] bg-sandhya-banner px-5 py-4 text-white sm:px-6">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <SandhyaBrandMark className="h-10 w-10 shrink-0" />
              <div className="min-w-0 leading-none">
                <h2 id="auth-portal-title" className="truncate font-brand text-lg font-black tracking-[-0.01em] text-[#D8A473]">
                  SandhyaHerbs
                </h2>
                <p className="mt-1 truncate text-[9px] font-semibold uppercase tracking-[0.28em] text-[#DCE7DD]">
                  AYURVEDIC WELLNESS
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={closeAuthModal}
              aria-label="Close authentication modal"
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-[#DCE7DD] hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Segmented Mode Tabs */}
          <div className="mt-3.5 grid grid-cols-2 gap-1.5 rounded-xl bg-[#072111] p-1">
            <button
              type="button"
              onClick={() => {
                setTab('signin');
                setErrorMsg(null);
              }}
              className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors sm:text-sm ${
                tab === 'signin'
                  ? 'bg-[#EAB308] text-[#0B311A]'
                  : 'text-[#DCEAD8] hover:text-white'
              }`}
            >
              <LogIn className="h-4 w-4" />
              <span>{isHi ? 'लॉगिन (Login)' : 'Sign In'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('signup');
                setErrorMsg(null);
              }}
              className={`flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors sm:text-sm ${
                tab === 'signup'
                  ? 'bg-[#EAB308] text-[#0B311A]'
                  : 'text-[#DCEAD8] hover:text-white'
              }`}
            >
              <UserPlus className="h-4 w-4" />
              <span>{isHi ? 'नया खाता (Register)' : 'Register'}</span>
            </button>
          </div>
        </div>

        <div className="max-h-[78vh] overflow-y-auto p-5 sm:p-6">
          {tab === 'signup' ? (
            reviewingDraft ? (
              <div className="space-y-3">
                <SignupReviewBox
                  draft={{
                    displayName: fullName,
                    phone,
                    email,
                    password,
                    sponsorCode: normalizedCode,
                  }}
                  submitting={submitting}
                  errorMsg={errorMsg}
                  forTeamMember={registerForOther}
                  onEdit={() => {
                    setReviewingDraft(false);
                    setErrorMsg(null);
                  }}
                  onConfirmSave={() => void handleConfirmSaveAccount()}
                />
              </div>
            ) : (
            <form onSubmit={handleSignUp} className="space-y-3.5">
              {/* Self vs Team Member Switcher */}
              <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#DCE5D5] bg-[#F4F7F0] p-1">
                <button
                  type="button"
                  onClick={() => {
                    setRegisterForOther(false);
                    setCreatedOther(null);
                  }}
                  className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-bold transition-colors ${
                    !registerForOther
                      ? 'bg-white text-[#145A1A] border border-[#C7D7C0] shadow-2xs'
                      : 'text-[#4B5563] hover:text-[#111827]'
                  }`}
                >
                  <User className="h-3.5 w-3.5 shrink-0" />
                  <span>{isHi ? 'खुद के लिए' : 'For Myself'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRegisterForOther(true);
                    setShowOptionalFields(true);
                  }}
                  className={`flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-bold transition-colors ${
                    registerForOther
                      ? 'bg-white text-[#145A1A] border border-[#C7D7C0] shadow-2xs'
                      : 'text-[#4B5563] hover:text-[#111827]'
                  }`}
                >
                  <Users className="h-3.5 w-3.5 shrink-0" />
                  <span>{isHi ? 'टीम सदस्य' : 'Team Member'}</span>
                </button>
              </div>

              {normalizedCode && (
                <div
                  className={`rounded-xl border px-3.5 py-2.5 ${
                    verifiedSponsor?.checkedCode === normalizedCode && !matchedSponsor
                      ? 'border-amber-300 bg-amber-50'
                      : 'border-[#145A1A]/25 bg-[#EBF4E4]'
                  }`}
                >
                  <div className="flex items-start gap-2">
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
                        className={`mt-0.5 text-[11px] ${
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
                              ? 'नया खाता इस रेफरल कोड के अंतर्गत जुड़ेगा।'
                              : 'Checking referrer code...'}
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {createdOther && (
                <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-950">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-emerald-900">
                      {isHi ? 'पंजीकृत:' : 'Registered:'} {createdOther.summary.memberCode}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleCopyOther}
                        className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-emerald-800 px-2.5 text-[11px] font-semibold text-white"
                      >
                        {copiedCreds ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                        {copiedCreds ? 'Copied' : 'Copy'}
                      </button>
                      <button
                        type="button"
                        onClick={handleShareOther}
                        className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-emerald-700 bg-white px-2.5 text-[11px] font-semibold text-emerald-900"
                      >
                        <Share2 className="h-3 w-3" />
                        Share
                      </button>
                    </div>
                  </div>
                  <p className="mt-1 font-mono text-[11px]">
                    Mobile: {createdOther.summary.phone} · Password: {createdOther.password}
                  </p>
                </div>
              )}

              <div>
                <label htmlFor="modal-signup-name" className="block text-xs font-semibold text-[#111827]">
                  {isHi ? 'पूरा नाम' : 'Full Name'} <span className="text-rose-600">*</span>
                </label>
                <div className="relative mt-1">
                  <User className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-[#5A7261]" />
                  <input
                    id="modal-signup-name"
                    type="text"
                    required
                    autoComplete="name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder={isHi ? 'जैसे: रमेश कुमार' : 'Enter full name'}
                    className="h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#FAFBF8] pl-9 pr-3 text-base text-[#111827] focus:border-[#145A1A] focus:bg-white focus:outline-none sm:text-sm"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="modal-signup-phone" className="block text-xs font-semibold text-[#111827]">
                    {isHi ? 'मोबाइल / WhatsApp नंबर' : 'Mobile / WhatsApp Number'}{' '}
                    <span className="text-rose-600">*</span>
                  </label>
                  {isPhoneValid && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#145A1A]">
                      <Check className="h-3 w-3" /> 10 digits
                    </span>
                  )}
                </div>
                <div className="mt-1 flex">
                  <span className="inline-flex h-11 items-center rounded-l-xl border border-r-0 border-[#C7D7C0] bg-[#EEF3E8] px-2.5 font-mono text-xs font-semibold text-[#1B4323]">
                    +91
                  </span>
                  <input
                    id="modal-signup-phone"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    required
                    maxLength={12}
                    value={phone}
                    onChange={(e) => handlePhoneChange(e.target.value)}
                    placeholder="9876543210"
                    className="h-11 w-full rounded-r-xl border border-[#C7D7C0] bg-[#FAFBF8] px-3 font-mono text-base text-[#111827] focus:border-[#145A1A] focus:bg-white focus:outline-none sm:text-sm"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label htmlFor="modal-signup-pwd" className="block text-xs font-semibold text-[#111827]">
                    {isHi ? 'पासवर्ड बनाएं' : 'Create Password'} <span className="text-rose-600">*</span>
                  </label>
                  {password.length > 0 && (
                    <span className={`text-[11px] font-semibold ${isPasswordValid ? 'text-[#145A1A]' : 'text-amber-700'}`}>
                      {isPasswordValid ? 'Ready ✓' : `${password.length}/6 chars`}
                    </span>
                  )}
                </div>
                <div className="relative mt-1">
                  <KeyRound className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-[#5A7261]" />
                  <input
                    id="modal-signup-pwd"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={isHi ? 'कम से कम 6 अक्षर' : 'Minimum 6 characters'}
                    className="h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#FAFBF8] pl-9 pr-11 text-base text-[#111827] focus:border-[#145A1A] focus:bg-white focus:outline-none sm:text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-1 top-0.5 flex h-10 w-10 items-center justify-center rounded-lg text-[#5A7261] hover:text-[#111827]"
                    aria-label="Toggle password visibility"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {/* Always-Visible Sponsor / Referral Code Field */}
              <div>
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="modal-signup-sponsor" className="block text-xs font-semibold text-[#111827]">
                    {isHi ? 'स्पॉन्सर / रेफरल कोड (Partner ID या मोबाइल)' : 'Sponsor / Referral Code (Partner ID or Mobile)'}
                  </label>
                  <span className="text-[10.5px] font-medium text-[#5A7261]">
                    {isHi ? 'अपलाइन से जुड़ने हेतु' : 'Links to upline'}
                  </span>
                </div>
                <div className="relative mt-1">
                  <GitBranch className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-[#5A7261]" />
                  <input
                    id="modal-signup-sponsor"
                    type="text"
                    value={sponsorCode}
                    onChange={(e) => setSponsorCode(parseSponsorInput(e.target.value))}
                    placeholder={isHi ? 'जैसे RAHUL-482 या अपलाइन मोबाइल नंबर' : 'e.g. RAHUL-482 or upline mobile'}
                    className="h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#FAFBF8] pl-9 pr-3 font-mono text-sm uppercase text-[#111827] focus:border-[#145A1A] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              {/* Optional Email Accordion */}
              <div className="rounded-xl border border-[#DCE5D5] bg-[#F7FAF3]">
                <button
                  type="button"
                  onClick={() => setShowOptionalFields((prev) => !prev)}
                  className="flex min-h-[40px] w-full items-center justify-between px-3.5 py-2 text-left text-xs font-semibold text-[#1B4323]"
                >
                  <span>
                    {isHi ? 'ईमेल जोड़ें (वैकल्पिक)' : 'Add Email Address (Optional)'}
                  </span>
                  {showOptionalFields ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </button>

                {showOptionalFields && (
                  <div className="border-t border-[#DCE5D5] p-3.5">
                    <label htmlFor="modal-signup-email" className="block text-xs font-semibold text-[#111827]">
                      {isHi ? 'ईमेल पता (वैकल्पिक)' : 'Email Address (Optional)'}
                    </label>
                    <div className="relative mt-1">
                      <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#5A7261]" />
                      <input
                        id="modal-signup-email"
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder={isHi ? 'वैकल्पिक' : 'Optional — mobile login works either way'}
                        className="h-10 w-full rounded-xl border border-[#C7D7C0] bg-white pl-9 pr-3 text-sm text-[#111827] focus:border-[#145A1A] focus:outline-none"
                      />
                    </div>
                  </div>
                )}
              </div>

              {errorMsg && (
                <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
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
                      ? 'टीम सदस्य रजिस्टर करें'
                      : 'Register Team Member'
                    : isHi
                      ? 'खाता बनाएं (Sign Up)'
                      : 'Create Account'}
              </button>

              <div className="border-t border-[#E6EBE1] pt-3 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setTab('signin');
                    setErrorMsg(null);
                  }}
                  className="inline-flex min-h-[40px] items-center text-xs font-semibold text-[#145A1A] hover:underline"
                >
                  {isHi ? 'पहले से खाता है? लॉगिन करें' : 'Already registered? Sign In'}
                </button>
              </div>
            </form>
            )
          ) : (
            <form onSubmit={handlePasswordSignIn} className="space-y-4">
              <div>
                <h3 className="font-display text-lg font-bold text-[#0F2417]">
                  {isHi ? 'अपने खाते में लॉगिन करें' : 'Sign In to Your Account'}
                </h3>
                <p className="mt-1 text-xs text-[#4B5563]">
                  {isHi
                    ? 'अपना 10 अंकों का मोबाइल नंबर, Partner ID या ईमेल डालें।'
                    : 'Enter your registered Mobile Number, Partner ID, or Email.'}
                </p>
              </div>

              <div>
                <label htmlFor="modal-login-id" className="block text-xs font-semibold text-[#111827]">
                  {isHi ? 'मोबाइल नंबर, Partner ID या ईमेल' : 'Mobile Number, Partner ID or Email'}{' '}
                  <span className="text-rose-600">*</span>
                </label>
                <div className="relative mt-1">
                  <Phone className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-[#5A7261]" />
                  <input
                    id="modal-login-id"
                    type="text"
                    required
                    autoComplete="username"
                    value={loginIdentifier}
                    onChange={(e) => setLoginIdentifier(e.target.value)}
                    placeholder={isHi ? 'जैसे 9876543210 या Partner ID' : 'e.g. 9876543210 or Partner ID'}
                    className="h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#FAFBF8] pl-9 pr-3 text-base text-[#111827] focus:border-[#145A1A] focus:bg-white focus:outline-none sm:text-sm"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="modal-login-pwd" className="block text-xs font-semibold text-[#111827]">
                  {isHi ? 'पासवर्ड' : 'Password'} <span className="text-rose-600">*</span>
                </label>
                <div className="relative mt-1">
                  <KeyRound className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-[#5A7261]" />
                  <input
                    id="modal-login-pwd"
                    type={showLoginPassword ? 'text' : 'password'}
                    required
                    autoComplete="current-password"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder={isHi ? 'अपना पासवर्ड डालें' : 'Enter your password'}
                    className="h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#FAFBF8] pl-9 pr-11 text-base text-[#111827] focus:border-[#145A1A] focus:bg-white focus:outline-none sm:text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPassword((prev) => !prev)}
                    className="absolute right-1 top-0.5 flex h-10 w-10 items-center justify-center rounded-lg text-[#5A7261] hover:text-[#111827]"
                    aria-label="Toggle login password visibility"
                  >
                    {showLoginPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {errorMsg && (
                <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                  {errorMsg}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#145A1A] text-sm font-bold text-white hover:bg-[#0E4413] disabled:opacity-60 transition-colors"
              >
                <LogIn className="h-4 w-4 text-[#FACC15]" />
                {submitting ? (isHi ? 'लॉगिन हो रहा है...' : 'Signing In...') : isHi ? 'लॉगिन करें' : 'Sign In'}
                <ArrowRight className="h-4 w-4 text-[#FACC15]" />
              </button>

              <div className="relative flex items-center py-0.5">
                <div className="grow border-t border-[#DCE5D5]" />
                <span className="mx-3 text-[11px] font-medium text-[#6B7280]">{isHi ? 'या' : 'or'}</span>
                <div className="grow border-t border-[#DCE5D5]" />
              </div>

              <button
                type="button"
                disabled={submitting}
                onClick={handleGoogleSignIn}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#C7D7C0] bg-[#FAFBF8] text-xs font-semibold text-[#0F2417] hover:bg-[#E9F0E4] disabled:opacity-60 transition-colors"
              >
                <ShieldCheck className="h-4 w-4 text-[#145A1A]" />
                {isHi ? 'Google से लॉगिन करें' : 'Continue with Google'}
              </button>

              <div className="flex items-start gap-2 rounded-xl bg-[#F4F7F0] px-3 py-2 text-[11px] text-[#43594A]">
                <HelpCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#145A1A]" />
                <span>
                  {isHi
                    ? 'पासवर्ड भूल गए? अपने स्पॉन्सर या क्लिनिक सपोर्ट से संपर्क करें।'
                    : 'Forgot password? Ask your Sponsor or Clinic Support for assistance.'}
                </span>
              </div>

              <div className="border-t border-[#E6EBE1] pt-3 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setTab('signup');
                    setErrorMsg(null);
                  }}
                  className="inline-flex min-h-[40px] items-center text-xs font-semibold text-[#145A1A] hover:underline"
                >
                  {isHi ? 'नए यूज़र हैं? नया खाता बनाएं' : 'New user? Create an Account'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
