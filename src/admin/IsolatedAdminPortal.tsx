import React, { useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  Lock,
  LogOut,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { SandhyaBrandMark } from '../components/SandhyaLogo';
import { ADMIN_PORTAL_URL, PRIMARY_DOMAIN, useApp } from '../core/AppContext';
import { copyToClipboard } from '../core/clipboard';
import { LANGUAGE_LABELS, SUPPORTED_LANGUAGES } from '../core/i18n';
import { useViewport } from '../core/useViewport';
import { DesktopAdmin } from '../desktop/DesktopAdmin';
import { MobileAdminApp } from '../mobile/MobileAdminApp';

export const IsolatedAdminPortal: React.FC = () => {
  const {
    authReady,
    authUser,
    profile,
    isAdmin,
    isSubAdmin,
    canApprovePayments,
    canApproveWithdrawals,
    adminUnlocked,
    adminAuthChecking,
    adminNeedsMasterSetup,
    adminEnvPasscodeActive,
    language,
    setLanguage,
    loginWithGooglePortal,
    loginAdminDirect,
    setupMasterAdminPassword,
    unlockAdminWithPassword,
    lockAdminSession,
    logout,
    exitAdminPortal,
    showToast,
  } = useApp();

  const { isMobileViewport } = useViewport();
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [directEmail, setDirectEmail] = useState('');
  const [directPassword, setDirectPassword] = useState('');
  const [showDirectPassword, setShowDirectPassword] = useState(false);
  const [directBusy, setDirectBusy] = useState(false);
  const [directError, setDirectError] = useState<string | null>(null);
  const [passwordInput, setPasswordInput] = useState('');
  const [confirmPasswordInput, setConfirmPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [lockBusy, setLockBusy] = useState(false);
  const [lockError, setLockError] = useState<string | null>(null);

  const handleCopyAdminUrl = async () => {
    await copyToClipboard(ADMIN_PORTAL_URL);
    setCopiedUrl(true);
    showToast(`Admin URL copied: ${ADMIN_PORTAL_URL}`);
    window.setTimeout(() => setCopiedUrl(false), 2000);
  };

  const handleDirectAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setDirectError(null);
    if (!directEmail.trim() || !directPassword) {
      setDirectError('Enter your Admin or Sub-Admin email and panel password.');
      return;
    }
    setDirectBusy(true);
    try {
      await loginAdminDirect(directEmail, directPassword);
      setDirectPassword('');
    } catch (err) {
      setDirectError(err instanceof Error ? err.message : 'Unable to sign in to Admin Panel.');
    } finally {
      setDirectBusy(false);
    }
  };

  const handleSetupMasterPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLockError(null);
    if (passwordInput.length < 6) {
      setLockError('Password must be at least 6 characters.');
      return;
    }
    if (passwordInput !== confirmPasswordInput) {
      setLockError('Passwords do not match.');
      return;
    }
    setLockBusy(true);
    try {
      await setupMasterAdminPassword(passwordInput);
      setPasswordInput('');
      setConfirmPasswordInput('');
    } catch (err) {
      setLockError(err instanceof Error ? err.message : 'Unable to save password.');
    } finally {
      setLockBusy(false);
    }
  };

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLockError(null);
    if (!passwordInput.trim()) {
      setLockError('Please enter your Admin Panel password.');
      return;
    }
    setLockBusy(true);
    try {
      await unlockAdminWithPassword(passwordInput);
      setPasswordInput('');
    } catch (err) {
      setLockError(err instanceof Error ? err.message : 'Incorrect password.');
    } finally {
      setLockBusy(false);
    }
  };

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#071D10] p-6 text-white">
        <div className="rounded-2xl border border-white/15 bg-[#0D361E] px-8 py-6 text-center">
          <ShieldCheck className="mx-auto h-8 w-8 animate-pulse text-[#FACC15]" />
          <p className="mt-3 text-sm font-semibold">Verifying Isolated Admin Session...</p>
        </div>
      </div>
    );
  }

  // Gate 1: Isolated Admin Sign-In Screen
  if (!authUser) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[radial-gradient(ellipse_at_top,#0F3D22_0%,#071F10_70%)] p-6 text-white">
        <div className="w-full max-w-md rounded-3xl border border-[#346444] bg-sandhya-banner p-8 shadow-2xl">
          <div className="flex items-center gap-3">
            <SandhyaBrandMark className="h-12 w-12 shrink-0" />
            <div>
              <p className="font-brand text-xl font-black text-[#D8A473]">SandhyaHerbs</p>
              <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-[#DCE7DD]">
                Isolated Admin Portal · <span className="font-mono tracking-normal lowercase">{PRIMARY_DOMAIN}/admin</span>
              </p>
            </div>
          </div>

          <div className="mt-6 rounded-2xl border border-white/10 bg-[#082212] p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#FACC15]">
              <Lock className="h-4 w-4" />
              <span>Password-Protected Admin &amp; Sub-Admin Portal</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[#D0E2CB]">
              This workspace is 100% separated from the customer website &amp; user dashboard on{' '}
              <span className="font-mono font-semibold text-white">{PRIMARY_DOMAIN}</span>. Sign in directly with your Admin email &amp; panel password or verified Google account.
            </p>
            <div className="mt-3 flex items-center justify-between rounded-xl border border-white/10 bg-[#0B2E19] px-3 py-2 text-[11px]">
              <span className="font-mono text-[#FACC15]">{ADMIN_PORTAL_URL}</span>
              <button
                type="button"
                onClick={handleCopyAdminUrl}
                className="inline-flex items-center gap-1 rounded-md bg-white/10 px-2 py-1 font-medium text-white hover:bg-white/20"
              >
                {copiedUrl ? <Check className="h-3 w-3 text-[#FACC15]" /> : <Copy className="h-3 w-3" />}
                {copiedUrl ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>

          <form onSubmit={handleDirectAdminLogin} className="mt-5 space-y-3">
            <div>
              <label className="block text-xs font-semibold text-[#DCEAD8]">
                Admin / Sub-Admin Email
              </label>
              <input
                type="email"
                required
                value={directEmail}
                onChange={(e) => setDirectEmail(e.target.value)}
                placeholder="admin@sandhyaherbs.in"
                className="mt-1 h-11 w-full rounded-xl border border-white/15 bg-[#072112] px-3.5 text-sm text-white placeholder:text-white/40 focus:border-[#FACC15] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#DCEAD8]">
                Panel Password
              </label>
              <div className="relative mt-1">
                <input
                  type={showDirectPassword ? 'text' : 'password'}
                  required
                  value={directPassword}
                  onChange={(e) => setDirectPassword(e.target.value)}
                  placeholder="Enter Main Admin or Sub-Admin password"
                  className="h-11 w-full rounded-xl border border-white/15 bg-[#072112] px-3.5 pr-10 text-sm text-white placeholder:text-white/40 focus:border-[#FACC15] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowDirectPassword((v) => !v)}
                  aria-label={showDirectPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-white/60 hover:text-white"
                >
                  {showDirectPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {directError && (
              <p className="rounded-xl border border-rose-400/30 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
                {directError}
              </p>
            )}

            <button
              type="submit"
              disabled={directBusy}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-[#EAB308] text-sm font-bold text-[#0B2E19] hover:bg-[#FACC15] disabled:opacity-50 transition-colors"
            >
              <KeyRound className="h-4 w-4" />
              {directBusy ? 'Verifying Credentials...' : 'Sign In with Email & Password'}
            </button>
          </form>

          <div className="my-4 flex items-center gap-2 text-[11px] text-[#9BB695]">
            <div className="h-px flex-1 bg-white/15" />
            <span>OR</span>
            <div className="h-px flex-1 bg-white/15" />
          </div>

          <button
            type="button"
            onClick={() => loginWithGooglePortal()}
            className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-[#2C6B43] bg-[#082212] text-xs font-bold text-[#FACC15] hover:bg-[#103A21] transition-colors"
          >
            <ShieldCheck className="h-4 w-4" />
            Sign in with Admin / Sub-Admin Google
          </button>

          <button
            type="button"
            onClick={exitAdminPortal}
            className="mt-3 flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-white/15 text-xs font-medium text-[#D0E2CB] hover:bg-white/10 transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Go to {PRIMARY_DOMAIN}
          </button>
        </div>
      </div>
    );
  }

  // Gate 2: Non-Admin / Non-Sub-Admin Authenticated User Strictly Blocked
  if (!isAdmin && !isSubAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[radial-gradient(ellipse_at_top,#2B1215_0%,#0B1F14_75%)] p-6 text-white">
        <div className="w-full max-w-md rounded-3xl border border-rose-400/30 bg-[#0B2E19] p-8 shadow-2xl text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-rose-500/20 text-rose-300">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-lg font-bold text-white">Restricted Admin URL</h1>
          <p className="mt-2 text-xs leading-relaxed text-[#D0E2CB]">
            Signed in as <strong className="font-mono text-[#FACC15]">{authUser.email}</strong>. This account is not an authorized Main Admin or Active Sub-Admin for{' '}
            <span className="font-mono text-white">{PRIMARY_DOMAIN}/admin</span>.
          </p>

          <div className="mt-6 space-y-2.5">
            <button
              type="button"
              onClick={exitAdminPortal}
              className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-[#EAB308] text-xs font-bold text-[#0B2E19] hover:bg-[#FACC15]"
            >
              <ArrowLeft className="h-4 w-4" />
              Go to {PRIMARY_DOMAIN}
            </button>
            <button
              type="button"
              onClick={() => logout()}
              className="flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-white/20 text-xs font-semibold text-white hover:bg-white/10"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out &amp; Switch Account
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Gate 2.5: Password Lock / First-Run Main Admin Password Setup Gate
  if (!adminUnlocked) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[radial-gradient(ellipse_at_top,#0F3D22_0%,#071F10_72%)] p-6 text-white">
        <div className="w-full max-w-md rounded-3xl border border-[#2C6B43] bg-[#0B2E19] p-8 shadow-2xl">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#EAB308]/15 text-[#FACC15]">
              <KeyRound className="h-6 w-6" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-base font-bold text-[#FACC15]">
                  {isAdmin && adminNeedsMasterSetup
                    ? 'Set Main Admin Password'
                    : isAdmin
                      ? 'Main Admin Password Lock'
                      : 'Sub-Admin Password Lock'}
                </h1>
                <span className="rounded bg-[#175732] px-2 py-0.5 text-[10px] font-bold uppercase text-[#FACC15]">
                  {isAdmin ? 'Super Admin' : 'Sub-Admin'}
                </span>
              </div>
              <p className="truncate font-mono text-[11px] text-[#C4DAC0]">{authUser.email}</p>
            </div>
          </div>

          {adminAuthChecking ? (
            <div className="mt-6 rounded-2xl border border-white/10 bg-[#082212] p-6 text-center">
              <ShieldCheck className="mx-auto h-7 w-7 animate-pulse text-[#FACC15]" />
              <p className="mt-2 text-xs text-[#D0E2CB]">Checking security lock...</p>
            </div>
          ) : isAdmin && adminNeedsMasterSetup ? (
            <form onSubmit={handleSetupMasterPassword} className="mt-6 space-y-3.5">
              <div className="rounded-2xl border border-[#2C6B43] bg-[#082212] p-3.5 text-xs leading-relaxed text-[#D0E2CB]">
                First-time setup: Create your strong Main Admin password (minimum 6 characters). Every Main Admin login on{' '}
                <span className="font-mono text-white">{PRIMARY_DOMAIN}/admin</span> will require this password.
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#DCEAD8]">New Main Admin Password</label>
                <div className="relative mt-1">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="Enter at least 6 characters"
                    className="h-11 w-full rounded-xl border border-white/15 bg-[#072112] px-3.5 pr-10 text-sm text-white placeholder:text-white/40 focus:border-[#FACC15] focus:outline-none"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-white/60 hover:text-white"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#DCEAD8]">Confirm Password</label>
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPasswordInput}
                  onChange={(e) => setConfirmPasswordInput(e.target.value)}
                  placeholder="Re-enter password"
                  className="mt-1 h-11 w-full rounded-xl border border-white/15 bg-[#072112] px-3.5 text-sm text-white placeholder:text-white/40 focus:border-[#FACC15] focus:outline-none"
                  required
                />
              </div>

              {lockError && (
                <p className="rounded-xl border border-rose-400/30 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
                  {lockError}
                </p>
              )}

              <button
                type="submit"
                disabled={lockBusy}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-[#EAB308] text-sm font-bold text-[#0B2E19] hover:bg-[#FACC15] disabled:opacity-50"
              >
                <Lock className="h-4 w-4" />
                {lockBusy ? 'Securing Admin Panel...' : 'Save Password & Unlock'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleUnlockSubmit} className="mt-6 space-y-3.5">
              {isSubAdmin && (
                <div className="rounded-2xl border border-[#2C6B43] bg-[#082212] p-3.5 text-xs text-[#D0E2CB]">
                  <p className="font-semibold text-[#FACC15]">Assigned Sub-Admin Powers:</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {canApprovePayments && (
                      <span className="rounded bg-[#175732] px-2 py-0.5 text-[11px] font-semibold text-white">
                        Approve Payment &amp; Order UTRs
                      </span>
                    )}
                    {canApproveWithdrawals && (
                      <span className="rounded bg-[#175732] px-2 py-0.5 text-[11px] font-semibold text-white">
                        Approve Income Withdrawals
                      </span>
                    )}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#DCEAD8]">
                  {isAdmin ? 'Enter Main Admin Password' : 'Enter Sub-Admin Password'}
                </label>
                <div className="relative mt-1">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={passwordInput}
                    onChange={(e) => setPasswordInput(e.target.value)}
                    placeholder="Enter password to unlock"
                    autoFocus
                    className="h-11 w-full rounded-xl border border-white/15 bg-[#072112] px-3.5 pr-10 text-sm text-white placeholder:text-white/40 focus:border-[#FACC15] focus:outline-none"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-white/60 hover:text-white"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {isAdmin && adminEnvPasscodeActive && (
                  <p className="mt-1.5 text-[11px] text-[#B8D2B2]">
                    Protected by environment Admin Passcode secret.
                  </p>
                )}
              </div>

              {lockError && (
                <p className="rounded-xl border border-rose-400/30 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
                  {lockError}
                </p>
              )}

              <button
                type="submit"
                disabled={lockBusy}
                className="flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-[#EAB308] text-sm font-bold text-[#0B2E19] hover:bg-[#FACC15] disabled:opacity-50"
              >
                <Lock className="h-4 w-4" />
                {lockBusy ? 'Verifying...' : 'Unlock Admin Panel'}
              </button>
            </form>
          )}

          <div className="mt-4 flex items-center gap-2">
            <button
              type="button"
              onClick={exitAdminPortal}
              className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/15 text-xs font-medium text-[#D0E2CB] hover:bg-white/10"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {PRIMARY_DOMAIN}
            </button>
            <button
              type="button"
              onClick={() => logout()}
              className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl border border-white/15 text-xs font-medium text-white hover:bg-white/10"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Gate 3: Verified & Password-Unlocked Isolated Admin / Sub-Admin Command Console
  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,#F4F8EF_0%,#E9F0E4_62%,#E1EBD8_100%)] text-[#0F2417]">
      {/* Isolated Admin Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#346444] bg-sandhya-banner text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <SandhyaBrandMark className="h-9 w-9 shrink-0" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-brand text-sm font-black text-[#D8A473] sm:text-base">
                  SandhyaHerbs · {isAdmin ? 'Main Admin' : 'Sub-Admin'}
                </span>
                <span className="rounded bg-[#193723] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#D8A473]">
                  {isAdmin ? 'Super Admin (Full Power)' : 'Sub-Admin (Limited Power)'}
                </span>
                {isSubAdmin && canApprovePayments && (
                  <span className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-200">
                    Payment Approvals
                  </span>
                )}
                {isSubAdmin && canApproveWithdrawals && (
                  <span className="rounded bg-amber-500/20 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                    Withdrawal Approvals
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleCopyAdminUrl}
                  title={`Click to copy isolated Admin URL (${ADMIN_PORTAL_URL})`}
                  className="hidden md:inline-flex items-center gap-1 rounded-md border border-white/15 bg-[#072112] px-2 py-0.5 font-mono text-[10px] text-[#DCEAD8] hover:border-[#FACC15]/50 hover:text-white"
                >
                  <Globe className="h-3 w-3 text-[#FACC15]" />
                  {PRIMARY_DOMAIN}/admin
                  {copiedUrl ? <Check className="h-2.5 w-2.5 text-[#FACC15]" /> : <Copy className="h-2.5 w-2.5 opacity-75" />}
                </button>
              </div>
              <p className="truncate font-mono text-[11px] text-[#C6DBC0]">
                {profile?.email || authUser.email}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="hidden sm:grid grid-cols-2 gap-0.5 rounded-lg bg-[#072112] p-0.5">
              {SUPPORTED_LANGUAGES.map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setLanguage(code)}
                  className={`rounded-md px-2 py-1 text-[11px] font-semibold transition-colors ${
                    language === code ? 'bg-[#EAB308] text-[#0B311A]' : 'text-[#C6DBC0] hover:text-white'
                  }`}
                >
                  {LANGUAGE_LABELS[code]}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={lockAdminSession}
              className="inline-flex items-center gap-1 rounded-xl border border-[#FACC15]/40 bg-[#082413] px-2.5 py-1.5 text-xs font-semibold text-[#FACC15] hover:bg-[#103B21]"
            >
              <Lock className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Lock Panel</span>
            </button>

            <button
              type="button"
              onClick={exitAdminPortal}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#EAB308] px-3 py-1.5 text-xs font-bold text-[#0B311A] hover:bg-[#FACC15]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              {PRIMARY_DOMAIN}
            </button>

            <button
              type="button"
              onClick={() => logout()}
              aria-label="Sign out of Admin"
              className="inline-flex items-center gap-1 rounded-xl border border-white/20 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-white/10"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Isolated Admin Content (Responsive Desktop or Mobile) */}
      {isMobileViewport ? (
        <main className="mx-auto max-w-md pb-12">
          <MobileAdminApp />
        </main>
      ) : (
        <main className="mx-auto max-w-7xl p-6 sm:p-8">
          <DesktopAdmin />
        </main>
      )}
    </div>
  );
};
