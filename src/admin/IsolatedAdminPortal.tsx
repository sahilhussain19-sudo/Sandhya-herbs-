import React, { useState } from 'react';
import { ArrowLeft, Check, Copy, Globe, Lock, LogOut, ShieldAlert, ShieldCheck } from 'lucide-react';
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
    isStaffOrAdmin,
    language,
    setLanguage,
    loginWithGooglePortal,
    logout,
    exitAdminPortal,
    showToast,
  } = useApp();

  const { isMobileViewport } = useViewport();
  const [copiedUrl, setCopiedUrl] = useState(false);

  const handleCopyAdminUrl = async () => {
    await copyToClipboard(ADMIN_PORTAL_URL);
    setCopiedUrl(true);
    showToast(`Admin URL copied: ${ADMIN_PORTAL_URL}`);
    window.setTimeout(() => setCopiedUrl(false), 2000);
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
        <div className="w-full max-w-md rounded-3xl border border-[#2C6B43] bg-[#0B2E19] p-8 shadow-2xl">
          <div className="flex items-center gap-3">
            <SandhyaBrandMark className="h-10 w-10 shrink-0" />
            <div>
              <p className="font-display text-lg font-bold text-[#FACC15]">Sandhya Herbs®</p>
              <p className="text-xs text-[#C4DAC0]">
                Isolated Admin Portal · <span className="font-mono">{PRIMARY_DOMAIN}/admin</span>
              </p>
            </div>
          </div>

          <div className="mt-6 rounded-2xl border border-white/10 bg-[#082212] p-4">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#FACC15]">
              <Lock className="h-4 w-4" />
              <span>Authorized Administrator Sign-In Required</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[#D0E2CB]">
              This workspace is 100% separated from the customer website &amp; user dashboard on{' '}
              <span className="font-mono font-semibold text-white">{PRIMARY_DOMAIN}</span>. Sign in with your verified Admin Google account.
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

          <button
            type="button"
            onClick={() => loginWithGooglePortal()}
            className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-[#EAB308] text-sm font-bold text-[#0B2E19] hover:bg-[#FACC15] transition-colors"
          >
            <ShieldCheck className="h-4 w-4" />
            Sign in with Admin Google Account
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

  // Gate 2: Non-Admin Authenticated User Strictly Blocked
  if (!isStaffOrAdmin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[radial-gradient(ellipse_at_top,#2B1215_0%,#0B1F14_75%)] p-6 text-white">
        <div className="w-full max-w-md rounded-3xl border border-rose-400/30 bg-[#0B2E19] p-8 shadow-2xl text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-rose-500/20 text-rose-300">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-lg font-bold text-white">Restricted Admin URL</h1>
          <p className="mt-2 text-xs leading-relaxed text-[#D0E2CB]">
            Signed in as <strong className="font-mono text-[#FACC15]">{authUser.email}</strong>. This account has Member access only and cannot access{' '}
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

  // Gate 3: Verified Isolated Admin Command Console
  return (
    <div className="min-h-screen bg-[radial-gradient(ellipse_at_top,#F4F8EF_0%,#E9F0E4_62%,#E1EBD8_100%)] text-[#0F2417]">
      {/* Isolated Admin Top Bar */}
      <header className="sticky top-0 z-30 border-b border-[#195331] bg-[#0B311A] text-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <SandhyaBrandMark className="h-8 w-8 shrink-0" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-display text-sm font-bold text-[#FACC15] sm:text-base">
                  Sandhya Herbs · Isolated Admin
                </span>
                <span className="rounded bg-[#175732] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[#FACC15]">
                  {isAdmin ? 'Super Admin' : 'Staff'}
                </span>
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
