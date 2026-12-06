import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Mail,
  Phone,
  User,
  UserPlus,
} from 'lucide-react';
import { type RegisteredPartnerSummary, useApp } from '../core/AppContext';
import { copyToClipboard } from '../core/clipboard';
import { SignupReviewBox } from './SignupCredentialsCard';

export const PartnerRegistrationCard: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { profile, registerWithPassword, showToast } = useApp();

  const [open, setOpen] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(true);
  const [reviewingDraft, setReviewingDraft] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [createdPartner, setCreatedPartner] = useState<{
    summary: RegisteredPartnerSummary;
    password: string;
  } | null>(null);
  const [copiedCreds, setCopiedCreds] = useState(false);

  if (!profile) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (displayName.trim().length < 2) {
      setErrorMsg('Please enter full name (at least 2 characters).');
      return;
    }
    if (phone.replace(/\D/g, '').length < 10) {
      setErrorMsg('Please enter a valid 10-digit mobile number.');
      return;
    }
    if (password.length < 6) {
      setErrorMsg('Password must be at least 6 characters.');
      return;
    }
    setReviewingDraft(true);
  };

  const handleConfirmSave = async () => {
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const summary = await registerWithPassword({
        displayName,
        phone,
        email,
        password,
        sponsorCode: profile.memberCode,
        includeStarterPackage: false,
        staySignedOut: true,
      });
      setCreatedPartner({ summary, password });
      setReviewingDraft(false);
      setDisplayName('');
      setPhone('');
      setEmail('');
      setPassword('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to register partner.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyCredentials = async () => {
    if (!createdPartner) return;
    const { summary, password: pwd } = createdPartner;
    const text = [
      `Sandhya Herbs Partner Account Ready`,
      `Name: ${summary.displayName}`,
      `Partner ID: ${summary.memberCode}`,
      `Sponsor Code: ${summary.sponsorCode} (Unilevel Direct)`,
      `Login Website: https://sandhyaherbs.in`,
      `Login Mobile: ${summary.phone}`,
      summary.hasCustomEmail ? `Login Email: ${summary.loginEmail}` : '',
      `Password: ${pwd}`,
    ]
      .filter(Boolean)
      .join('\n');
    await copyToClipboard(text);
    setCopiedCreds(true);
    showToast('Partner login details copied to share.');
    window.setTimeout(() => setCopiedCreds(false), 2000);
  };

  return (
    <section
      className={
        compact
          ? 'rounded-3xl border border-[#C7D7C0] bg-[#F7FAF3] p-4'
          : 'rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] p-5'
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#0D361E] text-[#FACC15]">
            <UserPlus className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-[#0F2417]">
              Register New Partner from Your Phone
            </h3>
            <p className="text-[11px] text-[#43594A]">
              Fill a member&apos;s details &amp; password to register them under{' '}
              <strong className="font-mono text-[#14532D]">{profile.memberCode}</strong> without signing out.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setOpen((prev) => !prev);
            setErrorMsg(null);
          }}
          className="rounded-xl bg-[#0D361E] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#14532D] transition-colors"
        >
          {open ? 'Hide Form' : '+ Register User'}
        </button>
      </div>

      {createdPartner && (
        <div className="mt-3 rounded-2xl border border-emerald-300 bg-emerald-50 p-3.5 text-xs text-emerald-950">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex items-center gap-1.5 font-bold text-emerald-900">
              <CheckCircle2 className="h-4 w-4 text-emerald-700" />
              Partner Registered Successfully
            </div>
            <button
              type="button"
              onClick={handleCopyCredentials}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-800 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-900"
            >
              {copiedCreds ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copiedCreds ? 'Copied' : 'Copy Login Details'}
            </button>
          </div>
          <div className="mt-2 grid grid-cols-1 gap-1 sm:grid-cols-2 font-mono text-[11px]">
            <p>
              Name: <span className="font-semibold">{createdPartner.summary.displayName}</span>
            </p>
            <p>
              Partner ID: <span className="font-semibold">{createdPartner.summary.memberCode}</span>
            </p>
            <p>
              Mobile Login: <span className="font-semibold">{createdPartner.summary.phone}</span>
            </p>
            <p>
              Password: <span className="font-semibold">{createdPartner.password}</span>
            </p>
            {createdPartner.summary.hasCustomEmail && (
              <p className="sm:col-span-2">
                Email Login: <span className="font-semibold">{createdPartner.summary.loginEmail}</span>
              </p>
            )}
          </div>
          <p className="mt-1.5 text-[11px] text-emerald-900">
            They can now open <span className="font-mono font-semibold">sandhyaherbs.in</span> on their own phone and sign in with their mobile/email and password.
          </p>
        </div>
      )}

      {open &&
        (reviewingDraft ? (
          <div className="mt-4 border-t border-[#DCE6D6] pt-4">
            <SignupReviewBox
              draft={{
                displayName,
                phone,
                email,
                password,
                sponsorCode: profile.memberCode,
              }}
              submitting={submitting}
              errorMsg={errorMsg}
              forTeamMember
              compact={compact}
              onEdit={() => {
                setReviewingDraft(false);
                setErrorMsg(null);
              }}
              onConfirmSave={() => void handleConfirmSave()}
            />
          </div>
        ) : (
        <form onSubmit={handleSubmit} className="mt-4 space-y-3 border-t border-[#DCE6D6] pt-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-semibold text-[#111827]">
                Full Name <span className="text-rose-600">*</span>
              </label>
              <div className="relative mt-1">
                <User className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#5A7261]" />
                <input
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Member full name"
                  className="h-9 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] pl-9 pr-3 text-xs text-[#111827] focus:border-[#145A1A] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#111827]">
                Mobile Number <span className="text-rose-600">*</span>
              </label>
              <div className="relative mt-1">
                <Phone className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#5A7261]" />
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="10-digit mobile number"
                  className="h-9 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] pl-9 pr-3 font-mono text-xs text-[#111827] focus:border-[#145A1A] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#111827]">
                Email Address (Optional)
              </label>
              <div className="relative mt-1">
                <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#5A7261]" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Optional (mobile login always works)"
                  className="h-9 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] pl-9 pr-3 text-xs text-[#111827] focus:border-[#145A1A] focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-[#111827]">
                Set Login Password <span className="text-rose-600">*</span>
              </label>
              <div className="relative mt-1">
                <KeyRound className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#5A7261]" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 6 characters"
                  className="h-9 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] pl-9 pr-9 text-xs text-[#111827] focus:border-[#145A1A] focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-2 text-[#5A7261] hover:text-[#111827]"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[11px] font-medium text-[#2E4B38]">
              Joins directly under <span className="font-mono font-bold text-[#14532D]">{profile.memberCode}</span> · Unlimited Directs (Unilevel)
            </p>

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#145A1A] px-4 text-xs font-bold text-white hover:bg-[#0E4413] disabled:opacity-60 transition-colors"
            >
              <UserPlus className="h-3.5 w-3.5 text-[#FACC15]" />
              {submitting ? 'Registering...' : 'Review & Save Partner'}
            </button>
          </div>

          {errorMsg && (
            <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {errorMsg}
            </p>
          )}
        </form>
        ))}
    </section>
  );
};
