import React, { useState } from 'react';
import {
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Database,
  Edit3,
  Share2,
  ShieldCheck,
  UserCheck,
  X,
} from 'lucide-react';
import { type RegisteredPartnerSummary, useApp } from '../core/AppContext';
import { copyToClipboard } from '../core/clipboard';
import { SandhyaBrandMark } from './SandhyaLogo';

export interface SignupDraftValues {
  displayName: string;
  phone: string;
  email: string;
  password: string;
  sponsorCode: string;
}

interface SignupReviewBoxProps {
  draft: SignupDraftValues;
  submitting: boolean;
  errorMsg?: string | null;
  forTeamMember?: boolean;
  compact?: boolean;
  onEdit: () => void;
  onConfirmSave: () => void;
}

export const SignupReviewBox: React.FC<SignupReviewBoxProps> = ({
  draft,
  submitting,
  errorMsg,
  forTeamMember = false,
  compact = false,
  onEdit,
  onConfirmSave,
}) => {
  const { language, showToast } = useApp();
  const isHi = language === 'hi';
  const [copied, setCopied] = useState(false);

  const phone10 = draft.phone.replace(/\D/g, '').slice(-10);
  const sponsorDisplay = draft.sponsorCode.trim().toUpperCase() || 'Direct';

  const handleCopyDraft = async () => {
    const text = [
      'Sandhya Herbs Registration Details',
      `Name: ${draft.displayName.trim()}`,
      `Mobile Login: ${phone10}`,
      `Password: ${draft.password}`,
      `Sponsor Code: ${sponsorDisplay}`,
      draft.email.trim() ? `Email: ${draft.email.trim().toLowerCase()}` : '',
      'Website: https://sandhyaherbs.in',
    ]
      .filter(Boolean)
      .join('\n');
    await copyToClipboard(text);
    setCopied(true);
    showToast(isHi ? 'विवरण कॉपी हो गया — अब Confirm दबाएं।' : 'Details copied — tap Confirm & Save below.');
    window.setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="rounded-2xl border-2 border-[#145A1A] bg-[#FAFDF7] p-3.5 shadow-sm space-y-3">
      <div className="flex items-start justify-between gap-2 border-b border-[#DCE6D6] pb-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <SandhyaBrandMark className="h-7 w-7 shrink-0" />
          <div className="min-w-0">
            <p className="font-display text-sm font-bold text-[#0F2417]">
              {isHi ? 'स्क्रीनशॉट लें और कन्फर्म करें' : 'Take Screenshot & Confirm'}
            </p>
            <p className="text-[11px] text-[#375140]">
              {forTeamMember
                ? isHi
                  ? 'टीम सदस्य का विवरण जांचें, फिर डेटाबेस में सेव करें'
                  : 'Verify member details & password before saving to database'
                : isHi
                  ? 'पासवर्ड के साथ स्क्रीनशॉट लें, फिर खाता सेव करें'
                  : 'Screenshot your details & password, then save permanently'}
            </p>
          </div>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-md bg-[#EBF4E4] px-2 py-1 text-[10px] font-bold text-[#145A1A]">
          <Camera className="h-3 w-3" />
          {isHi ? 'Screenshot Ready' : 'Step 2 / 2'}
        </span>
      </div>

      <div className={`grid gap-2 text-xs ${compact ? 'grid-cols-1' : 'grid-cols-2'}`}>
        <div className="rounded-xl border border-[#DCE5D5] bg-white px-3 py-2">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-[#5A7261]">
            {isHi ? 'पूरा नाम' : 'Full Name'}
          </p>
          <p className="mt-0.5 truncate font-bold text-[#0F2417]">{draft.displayName.trim()}</p>
        </div>

        <div className="rounded-xl border border-[#DCE5D5] bg-white px-3 py-2">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-[#5A7261]">
            {isHi ? 'मोबाइल नंबर (Login ID)' : 'Mobile Number'}
          </p>
          <p className="mt-0.5 font-mono font-bold text-[#0F2417]">+91 {phone10}</p>
        </div>

        <div
          className={`rounded-xl border border-[#145A1A]/35 bg-[#EEF7E8] px-3 py-2 ${
            compact ? '' : 'col-span-2'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <p className="text-[10px] font-bold uppercase tracking-wide text-[#145A1A]">
              {isHi ? 'आपका पासवर्ड (Password)' : 'Your Login Password'}
            </p>
            <button
              type="button"
              onClick={handleCopyDraft}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-[#145A1A] hover:underline"
            >
              {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
              {copied ? (isHi ? 'कॉपी हुआ' : 'Copied') : isHi ? 'कॉपी करें' : 'Copy All'}
            </button>
          </div>
          <p className="mt-0.5 break-all font-mono text-base font-extrabold tracking-wide text-[#0B311A]">
            {draft.password}
          </p>
        </div>

        <div className="rounded-xl border border-[#DCE5D5] bg-white px-3 py-2">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-[#5A7261]">
            {isHi ? 'स्पॉन्सर कोड' : 'Sponsor Code'}
          </p>
          <p className="mt-0.5 font-mono font-bold text-[#145A1A]">{sponsorDisplay}</p>
        </div>

        <div className="rounded-xl border border-[#DCE5D5] bg-white px-3 py-2">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-[#5A7261]">
            {isHi ? 'ईमेल' : 'Email'}
          </p>
          <p className="mt-0.5 truncate font-medium text-[#111827]">
            {draft.email.trim() || (isHi ? 'मोबाइल लॉगिन' : 'Optional (Mobile Login)')}
          </p>
        </div>
      </div>

      {errorMsg && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
          {errorMsg}
        </p>
      )}

      <div className="grid grid-cols-3 gap-2 pt-0.5">
        <button
          type="button"
          disabled={submitting}
          onClick={onEdit}
          className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#C7D7C0] bg-white px-2.5 text-xs font-bold text-[#111827] hover:bg-[#F4F7F0] disabled:opacity-50"
        >
          <Edit3 className="h-3.5 w-3.5" />
          <span>{isHi ? 'बदलें' : 'Edit'}</span>
        </button>

        <button
          type="button"
          disabled={submitting}
          onClick={onConfirmSave}
          className="col-span-2 flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#145A1A] px-3 text-xs font-bold text-white hover:bg-[#0E4413] disabled:opacity-60"
        >
          <Database className="h-3.5 w-3.5 text-[#FACC15]" />
          <span>
            {submitting
              ? isHi
                ? 'सेव हो रहा है...'
                : 'Saving to Database...'
              : isHi
                ? 'कन्फर्म और सेव करें'
                : 'Confirm & Save Account'}
          </span>
        </button>
      </div>
    </div>
  );
};

export interface SignupReceiptData {
  summary: RegisteredPartnerSummary;
  password: string;
  forTeamMember?: boolean;
}

export const SignupReceiptModal: React.FC = () => {
  const { signupReceipt, clearSignupReceipt, language, showToast } = useApp();
  const [copied, setCopied] = useState(false);

  if (!signupReceipt) return null;

  const isHi = language === 'hi';
  const { summary, password, forTeamMember } = signupReceipt;

  const shareText = [
    'Sandhya Herbs — Account Saved Details',
    `Name: ${summary.displayName}`,
    `Partner ID: ${summary.memberCode}`,
    `Sponsor Code: ${summary.sponsorCode}`,
    `Mobile Login: +91 ${summary.phone}`,
    summary.hasCustomEmail ? `Email Login: ${summary.loginEmail}` : '',
    `Password: ${password}`,
    'Website: https://sandhyaherbs.in',
  ]
    .filter(Boolean)
    .join('\n');

  const handleCopy = async () => {
    await copyToClipboard(shareText);
    setCopied(true);
    showToast(isHi ? 'Partner ID और पासवर्ड कॉपी हो गया।' : 'Partner ID & Password copied.');
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: 'Sandhya Herbs Account Details', text: shareText });
        return;
      } catch {
        // Fallback to copy
      }
    }
    await handleCopy();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="signup-receipt-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#071F10]/65 p-0 backdrop-blur-xs sm:items-center sm:p-4"
    >
      <div className="w-full max-w-md overflow-hidden rounded-t-3xl border border-[#C7D7C0] bg-[#FCFDFA] shadow-2xl sm:rounded-3xl">
        <div className="border-b border-[#346444] bg-sandhya-banner px-5 py-4 text-white">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <SandhyaBrandMark className="h-9 w-9 shrink-0" />
              <div className="min-w-0">
                <h2 id="signup-receipt-title" className="truncate font-display text-base font-bold text-white">
                  {forTeamMember
                    ? isHi
                      ? 'टीम सदस्य खाता सेव हो गया'
                      : 'Team Member Account Saved'
                    : isHi
                      ? 'आपका खाता स्थायी रूप से सेव हो गया'
                      : 'Account Saved Permanently'}
                </h2>
                <p className="truncate text-[11px] text-[#DCE7DD]">
                  <span className="font-brand font-bold text-[#D8A473]">SandhyaHerbs</span> · sandhyaherbs.in
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={clearSignupReceipt}
              aria-label="Close account card"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-[#D1E3CC] hover:bg-white/10 hover:text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="max-h-[82vh] overflow-y-auto p-5 space-y-4">
          <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-950">
            <div className="flex items-center gap-2 font-bold text-emerald-900">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-[#145A1A]" />
              <span>
                {isHi ? 'डेटाबेस में स्थायी रूप से सुरक्षित ✓' : 'Stored Permanently in Database ✓'}
              </span>
            </div>
            <span className="font-mono text-xs font-extrabold text-[#0B311A]">
              {summary.memberCode}
            </span>
          </div>

          {/* High-Contrast Screenshot Card */}
          <div className="rounded-2xl border-2 border-[#145A1A] bg-[#FAFDF7] p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-[#DCE6D6] pb-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#145A1A]">
                <Camera className="h-4 w-4" />
                {isHi ? 'स्क्रीनशॉट के लिए सेव कार्ड' : 'Screenshot & Keep Safe'}
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#375140]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#145A1A]" />
                {isHi ? 'Verified ID' : 'Partner ID'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <div className="rounded-xl border border-[#DCE5D5] bg-white px-3 py-2">
                <p className="text-[10px] font-semibold uppercase text-[#5A7261]">Partner ID</p>
                <p className="mt-0.5 font-mono text-sm font-extrabold text-[#145A1A]">
                  {summary.memberCode}
                </p>
              </div>

              <div className="rounded-xl border border-[#DCE5D5] bg-white px-3 py-2">
                <p className="text-[10px] font-semibold uppercase text-[#5A7261]">
                  {isHi ? 'पूरा नाम' : 'Full Name'}
                </p>
                <p className="mt-0.5 truncate font-bold text-[#0F2417]">{summary.displayName}</p>
              </div>

              <div className="rounded-xl border border-[#DCE5D5] bg-white px-3 py-2">
                <p className="text-[10px] font-semibold uppercase text-[#5A7261]">
                  {isHi ? 'मोबाइल लॉगिन' : 'Mobile Login'}
                </p>
                <p className="mt-0.5 font-mono font-bold text-[#0F2417]">+91 {summary.phone}</p>
              </div>

              <div className="rounded-xl border border-[#DCE5D5] bg-white px-3 py-2">
                <p className="text-[10px] font-semibold uppercase text-[#5A7261]">
                  {isHi ? 'स्पॉन्सर कोड' : 'Sponsor Code'}
                </p>
                <p className="mt-0.5 font-mono font-bold text-[#145A1A]">{summary.sponsorCode}</p>
              </div>

              <div className="col-span-2 rounded-xl border border-[#145A1A]/35 bg-[#EEF7E8] px-3 py-2.5">
                <p className="text-[10px] font-bold uppercase text-[#145A1A]">
                  {isHi ? 'लॉगिन पासवर्ड (Password)' : 'Login Password'}
                </p>
                <p className="mt-0.5 break-all font-mono text-lg font-extrabold tracking-wide text-[#0B311A]">
                  {password}
                </p>
              </div>

              {summary.hasCustomEmail && (
                <div className="col-span-2 rounded-xl border border-[#DCE5D5] bg-white px-3 py-2">
                  <p className="text-[10px] font-semibold uppercase text-[#5A7261]">
                    {isHi ? 'ईमेल लॉगिन' : 'Email Login'}
                  </p>
                  <p className="mt-0.5 truncate font-mono text-xs font-semibold text-[#111827]">
                    {summary.loginEmail}
                  </p>
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleCopy}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#C7D7C0] bg-white px-3 text-xs font-bold text-[#145A1A] hover:bg-[#F4F7F0]"
            >
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              <span>{copied ? (isHi ? 'कॉपी हुआ' : 'Copied') : isHi ? 'डिटेल्स कॉपी करें' : 'Copy Details'}</span>
            </button>

            <button
              type="button"
              onClick={handleShare}
              className="flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border border-[#C7D7C0] bg-white px-3 text-xs font-bold text-[#111827] hover:bg-[#F4F7F0]"
            >
              <Share2 className="h-4 w-4 text-[#145A1A]" />
              <span>{isHi ? 'शेयर करें' : 'Share'}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={clearSignupReceipt}
            className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-[#145A1A] px-4 text-sm font-bold text-white hover:bg-[#0E4413]"
          >
            <UserCheck className="h-4 w-4 text-[#FACC15]" />
            <span>
              {isHi
                ? 'मैंने स्क्रीनशॉट ले लिया — आगे बढ़ें'
                : 'Done — I Saved My Screenshot'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
