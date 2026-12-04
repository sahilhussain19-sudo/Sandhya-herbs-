import React, { useEffect, useMemo, useState } from 'react';
import {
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
  User,
  UserPlus,
  X,
} from 'lucide-react';
import { type RegisteredPartnerSummary, useApp } from '../core/AppContext';
import { copyToClipboard } from '../core/clipboard';
import { DEMO_GENEALOGY_SEED } from '../core/seedData';
import { JoiningPackagesGrid } from './JoiningPackagesGrid';
import { SandhyaBrandMark } from './SandhyaLogo';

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
    showToast,
  } = useApp();

  const [tab, setTab] = useState<'signup' | 'signin'>(authModalMode);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [sponsorCode, setSponsorCode] = useState(authModalPrefillSponsor || incomingReferralCode);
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
    if (authModalOpen) {
      setTab(authModalMode);
      const nextCode = (authModalPrefillSponsor || incomingReferralCode || '').toUpperCase();
      if (nextCode) {
        setSponsorCode(nextCode);
      }
      setErrorMsg(null);
      setCreatedOther(null);
    }
  }, [authModalOpen, authModalMode, authModalPrefillSponsor, incomingReferralCode]);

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

  if (!authModalOpen || authUser) return null;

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
    await copyToClipboard(text);
    setCopiedCreds(true);
    showToast('Login details copied to share.');
    window.setTimeout(() => setCopiedCreds(false), 2000);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-portal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#071F10]/60 p-4 backdrop-blur-xs"
    >
      <div className="relative w-full max-w-md overflow-hidden rounded-3xl border border-[#C7D7C0] bg-[#FCFDFA] shadow-2xl">
        {/* Top Green Header */}
        <div className="bg-[#0B311A] px-6 py-4 text-white">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <SandhyaBrandMark className="h-8 w-8 shrink-0" />
              <div>
                <h2 id="auth-portal-title" className="font-display text-base font-bold text-white">
                  Sandhya Herbs Partner Portal
                </h2>
                <p className="text-[11px] text-[#C6DBC0]">
                  Physiotherapy, Ayurveda &amp; Direct Referral Network
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={closeAuthModal}
              aria-label="Close authentication modal"
              className="flex h-9 w-9 items-center justify-center rounded-xl text-[#D1E3CC] hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Tabs: Sign Up vs Sign In */}
          <div className="mt-4 grid grid-cols-2 gap-1.5 rounded-xl bg-[#072111] p-1">
            <button
              type="button"
              onClick={() => {
                setTab('signup');
                setErrorMsg(null);
              }}
              className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors ${
                tab === 'signup'
                  ? 'bg-[#EAB308] text-[#0B311A]'
                  : 'text-[#DCEAD8] hover:text-white'
              }`}
            >
              <UserPlus className="h-3.5 w-3.5" />
              Sign Up (Register)
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('signin');
                setErrorMsg(null);
              }}
              className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors ${
                tab === 'signin'
                  ? 'bg-[#EAB308] text-[#0B311A]'
                  : 'text-[#DCEAD8] hover:text-white'
              }`}
            >
              <LogIn className="h-3.5 w-3.5" />
              Sign In
            </button>
          </div>
        </div>

        <div className="max-h-[78vh] overflow-y-auto p-6">
          {tab === 'signup' ? (
            <form onSubmit={handleSignUp} className="space-y-3">
              {/* Referral Attribution Banner */}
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
                          ? `Referred by ${matchedSponsor.displayName} (${matchedSponsor.memberCode}). Placed under their referral tree.`
                          : 'New Partner ID will be linked directly under this referrer upon registration.'}
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-[#DCE5D5] bg-[#F4F7F0] px-3.5 py-2 text-[11px] text-[#375140]">
                  Enter a referrer&apos;s Partner Code below (or leave blank to connect under the clinic root network).
                </div>
              )}

              {createdOther && (
                <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-950">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-emerald-900">
                      Registered: {createdOther.summary.memberCode}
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

              <div>
                <label className="block text-xs font-semibold text-[#111827]">
                  Full Name <span className="text-rose-600">*</span>
                </label>
                <div className="relative mt-1">
                  <User className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#5A7261]" />
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Enter full name"
                    className="h-10 w-full rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] pl-9 pr-3 text-sm text-[#111827] focus:border-[#145A1A] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#111827]">
                  Mobile / WhatsApp Number <span className="text-rose-600">*</span>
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

              <div>
                <label className="block text-xs font-semibold text-[#111827]">
                  Email Address <span className="font-normal text-[#5A7261]">(Optional)</span>
                </label>
                <div className="relative mt-1">
                  <Mail className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#5A7261]" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Optional — mobile login works either way"
                    className="h-10 w-full rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] pl-9 pr-3 text-sm text-[#111827] focus:border-[#145A1A] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#111827]">
                  Create Password <span className="text-rose-600">*</span>
                </label>
                <div className="relative mt-1">
                  <KeyRound className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#5A7261]" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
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

              <div>
                <label className="flex items-center justify-between text-xs font-semibold text-[#111827]">
                  <span>Referrer / Sponsor Code</span>
                  {incomingReferralCode && normalizedCode === incomingReferralCode && (
                    <span className="font-mono text-[10px] font-bold text-[#145A1A]">
                      Auto-filled from link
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
                  Network Placement Leg
                </label>
                <div className="mt-1 grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'auto', label: 'Auto Balance' },
                      { id: 'left', label: 'Left Team' },
                      { id: 'right', label: 'Right Team' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPreferredLeg(opt.id)}
                      className={`h-9 rounded-xl border text-[11px] font-semibold transition-colors ${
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

              <label className="flex items-start gap-2 rounded-xl border border-[#DCE5D5] bg-[#F4F7F0] px-3 py-2 text-[11px] text-[#2E4B38] cursor-pointer">
                <input
                  type="checkbox"
                  checked={registerForOther}
                  onChange={(e) => setRegisterForOther(e.target.checked)}
                  className="mt-0.5 h-3.5 w-3.5 accent-[#145A1A]"
                />
                <span>
                  I am registering someone else from my mobile (stay on this screen and show their login details)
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
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#145A1A] text-sm font-bold text-white hover:bg-[#0E4413] disabled:opacity-60 transition-colors"
              >
                <UserPlus className="h-4 w-4 text-[#FACC15]" />
                {submitting
                  ? 'Creating Account...'
                  : registerForOther
                    ? 'Register Partner Account'
                    : 'Register with Mobile & Password'}
              </button>

              <div className="border-t border-[#E6EBE1] pt-3 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setTab('signin');
                    setErrorMsg(null);
                  }}
                  className="text-xs font-semibold text-[#145A1A] hover:underline"
                >
                  Already registered? Sign In with Mobile / Email
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handlePasswordSignIn} className="space-y-3.5">
              <div className="rounded-2xl border border-[#DCE5D5] bg-[#F4F7F0] px-3.5 py-2.5">
                <p className="text-xs font-bold text-[#111827]">Sign In to Your Account</p>
                <p className="mt-0.5 text-[11px] text-[#4B5563]">
                  Enter your registered 10-digit Mobile Number, Email, or Partner ID and Password.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#111827]">
                  Mobile Number, Email or Partner ID <span className="text-rose-600">*</span>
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
                  Password <span className="text-rose-600">*</span>
                </label>
                <div className="relative mt-1">
                  <KeyRound className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#5A7261]" />
                  <input
                    type={showLoginPassword ? 'text' : 'password'}
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="Enter your password"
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
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#145A1A] text-sm font-bold text-white hover:bg-[#0E4413] disabled:opacity-60 transition-colors"
              >
                <LogIn className="h-4 w-4 text-[#FACC15]" />
                {submitting ? 'Signing In...' : 'Sign In with Password'}
              </button>

              <div className="relative flex items-center py-1">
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
                Sign In with Google
              </button>

              <div className="border-t border-[#E6EBE1] pt-3 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setTab('signup');
                    setErrorMsg(null);
                  }}
                  className="text-xs font-semibold text-[#145A1A] hover:underline"
                >
                  New user or registering a partner? Create Account
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
