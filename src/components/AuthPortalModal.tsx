import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  GitBranch,
  LogIn,
  Phone,
  ShieldCheck,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import { useApp } from '../core/AppContext';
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
    registerWithPortal,
    loginWithGooglePortal,
    genealogyNodes,
    incomingReferralCode,
  } = useApp();

  const [tab, setTab] = useState<'signup' | 'signin'>(authModalMode);
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [sponsorCode, setSponsorCode] = useState(authModalPrefillSponsor || incomingReferralCode);
  const [preferredLeg, setPreferredLeg] = useState<'auto' | 'left' | 'right'>('auto');
  const [includeStarterPackage, setIncludeStarterPackage] = useState(true);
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
            <form onSubmit={handleSignUp} className="space-y-3.5">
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
                          ? `Referred by ${matchedSponsor.displayName} (${matchedSponsor.memberCode}). You will be placed directly under their referral tree.`
                          : 'Your new Partner ID will be linked directly under this referrer upon registration.'}
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-2xl border border-[#DCE5D5] bg-[#F4F7F0] px-3.5 py-2.5 text-[11px] text-[#375140]">
                  Enter a referrer&apos;s Partner Code below (or leave blank to connect under the clinic root network).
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
                    placeholder="Enter your full name"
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
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#145A1A] text-sm font-bold text-white hover:bg-[#0E4413] disabled:opacity-60 transition-colors"
              >
                <ShieldCheck className="h-4 w-4 text-[#FACC15]" />
                {submitting ? 'Creating Account...' : 'Register & Verify with Google'}
              </button>

              <p className="text-center text-[11px] leading-relaxed text-[#4B5563]">
                Verified Google sign-in issues your unique KC Partner ID and links your account under your referrer.
              </p>

              <div className="border-t border-[#E6EBE1] pt-3 text-center">
                <button
                  type="button"
                  onClick={() => {
                    setTab('signin');
                    setErrorMsg(null);
                  }}
                  className="text-xs font-semibold text-[#145A1A] hover:underline"
                >
                  Already registered? Sign In instead
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="rounded-2xl border border-[#DCE5D5] bg-[#F4F7F0] p-4">
                <p className="text-sm font-bold text-[#111827]">Welcome Back</p>
                <p className="mt-1 text-xs leading-relaxed text-[#4B5563]">
                  Sign in with your registered Google account to access your wallet balance, clinic bookings, referral link, and genealogy tree.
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
                className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#145A1A] text-sm font-bold text-white hover:bg-[#0E4413] disabled:opacity-60 transition-colors"
              >
                <ShieldCheck className="h-4 w-4 text-[#FACC15]" />
                {submitting ? 'Signing In...' : 'Sign In with Google'}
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
                  New user or have a referral code? Create Account (Sign Up)
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
