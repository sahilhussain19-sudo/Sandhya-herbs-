import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  LogIn,
  Mail,
  Phone,
  ShieldCheck,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useApp } from './AppContext';
import { copyToClipboard } from './clipboard';
import { formatINR } from './i18n';
import { computeRealLevelStats } from './mlmUnlockRules';
import type { AdminMemberDetailsPayload, UserProfile } from './types';

interface AdminMemberInspectorModalProps {
  targetUid: string | null;
  memberPreview?: UserProfile | null;
  onClose: () => void;
  onSwitchMember?: (uid: string) => void;
}

export const AdminMemberInspectorModal: React.FC<AdminMemberInspectorModalProps> = ({
  targetUid,
  memberPreview = null,
  onClose,
  onSwitchMember,
}) => {
  const {
    profile,
    mlmLevels,
    adminFetchMemberDetails,
    adminResetMemberPassword,
    adminUpdateMemberEmail,
    adminImpersonateMember,
    adminDeleteMember,
    showToast,
  } = useApp();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [details, setDetails] = useState<AdminMemberDetailsPayload | null>(null);
  const [subTab, setSubTab] = useState<'referrals' | 'levels' | 'finance'>('referrals');

  // Password reset state
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [resetBusy, setResetBusy] = useState(false);
  const [lastSetPassword, setLastSetPassword] = useState<string | null>(null);
  // Email update state
  const [emailInput, setEmailInput] = useState('');
  const [emailBusy, setEmailBusy] = useState(false);
  const [lastSavedEmail, setLastSavedEmail] = useState<string | null>(null);
  const emailDirtyRef = useRef(false);
  const [impersonating, setImpersonating] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);

  useEffect(() => {
    if (!targetUid) {
      setDetails(null);
      setError(null);
      setNewPassword('');
      setLastSetPassword(null);
      setEmailInput('');
      setLastSavedEmail(null);
      emailDirtyRef.current = false;
      setDeleteOpen(false);
      setDeleteConfirmText('');
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    setLastSetPassword(null);
    setNewPassword('');
    setLastSavedEmail(null);
    emailDirtyRef.current = false;
    setEmailInput(
      memberPreview?.email && !memberPreview.email.toLowerCase().endsWith('@member.sandhyaherbs.in')
        ? memberPreview.email
        : '',
    );
    setDeleteOpen(false);
    setDeleteConfirmText('');
    adminFetchMemberDetails(targetUid)
      .then((res) => {
        if (!cancelled) {
          setDetails(res);
          if (!emailDirtyRef.current) {
            const loadedEmail = res.member.email || '';
            setEmailInput(
              loadedEmail.toLowerCase().endsWith('@member.sandhyaherbs.in') ? '' : loadedEmail,
            );
          }
        }
      })
      .catch((err) => {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : 'Unable to load user details.';
          setError(
            msg.includes('404')
              ? 'Backend API route missing (404). Please restart backend on VPS: pm2 restart sandhyaherbs'
              : msg,
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [targetUid, adminFetchMemberDetails]);

  const activeMember = details?.member || memberPreview;

  const levelStats = useMemo(() => {
    if (!details) return [];
    return computeRealLevelStats(
      details.member.uid,
      mlmLevels,
      details.genealogyNodes,
      details.commissions,
    );
  }, [details, mlmLevels]);

  const summary = useMemo(() => {
    const directTotal = details?.directReferrals.length ?? 0;
    const directActive =
      details?.directReferrals.filter((d) => d.status === 'active').length ?? 0;
    const directPending = directTotal - directActive;
    const teamTotal = levelStats.reduce((s, l) => s + l.membersCount, 0);
    const teamActive = levelStats.reduce((s, l) => s + l.activeMembersCount, 0);
    const teamPending = levelStats.reduce((s, l) => s + l.nonActiveMembersCount, 0);
    return {
      directTotal,
      directActive,
      directPending,
      teamTotal,
      teamActive,
      teamPending,
    };
  }, [details, levelStats]);

  if (!targetUid) return null;

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMember) return;
    if (newPassword.length < 6) {
      setError('Password kam se kam 6 characters ka hona chahiye.');
      return;
    }
    setResetBusy(true);
    setError(null);
    try {
      await adminResetMemberPassword(activeMember.uid, newPassword);
      setLastSetPassword(newPassword);
      setNewPassword('');
      const refreshed = await adminFetchMemberDetails(activeMember.uid);
      setDetails(refreshed);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to update password.';
      setError(
        msg.includes('404')
          ? 'Backend API route missing (404). Please run: pm2 restart sandhyaherbs'
          : msg,
      );
    } finally {
      setResetBusy(false);
    }
  };

  const handleUpdateEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMember) return;
    const cleaned = emailInput.trim().toLowerCase();
    if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(cleaned)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (cleaned.endsWith('@member.sandhyaherbs.in')) {
      setError('Please enter a real email address (not @member.sandhyaherbs.in).');
      return;
    }
    setEmailBusy(true);
    setError(null);
    setLastSavedEmail(null);
    try {
      const updated = await adminUpdateMemberEmail(activeMember.uid, cleaned);
      setLastSavedEmail(updated.email);
      setEmailInput(updated.email);
      setDetails((prev) => (prev ? { ...prev, member: updated } : prev));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update member email.');
    } finally {
      setEmailBusy(false);
    }
  };

  const handleLoginAsUser = async () => {
    if (!activeMember) return;
    setImpersonating(true);
    setError(null);
    try {
      await adminImpersonateMember(activeMember.uid);
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to login as user.';
      setError(
        msg.includes('404')
          ? 'Backend API route missing (404). Please run: pm2 restart sandhyaherbs'
          : msg,
      );
      setImpersonating(false);
    }
  };

  const isSelf = Boolean(activeMember && profile && activeMember.uid === profile.uid);
  const isProtectedAdmin = Boolean(activeMember && (activeMember.role === 'admin' || isSelf));

  const handlePermanentDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMember || isProtectedAdmin || deleteConfirmText.trim().toUpperCase() !== 'DELETE') {
      return;
    }
    setDeleteBusy(true);
    setError(null);
    try {
      await adminDeleteMember(activeMember.uid);
      onClose();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to delete user from database.';
      setError(msg);
    } finally {
      setDeleteBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-3 sm:p-5"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#C7D7C0] bg-[#FAFBF8] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className="flex items-center justify-between gap-3 border-b border-[#C7D7C0] bg-[#0F3F22] px-4 py-3 text-white sm:px-5">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
              Admin Member Inspector
            </p>
            <h3 className="truncate text-base font-bold">
              {activeMember
                ? `${activeMember.displayName} (${activeMember.memberCode})`
                : 'Loading Member...'}
            </h3>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {activeMember && (
              <button
                type="button"
                disabled={impersonating}
                onClick={handleLoginAsUser}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3 py-1.5 text-xs font-bold text-[#0F2417] hover:bg-amber-300 disabled:opacity-60"
              >
                <LogIn className="h-3.5 w-3.5" />
                {impersonating ? 'Opening...' : 'Login as User'}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close member inspector"
              className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {loading && !details && !memberPreview ? (
            <div className="py-12 text-center text-sm text-[#43594A]">
              Loading full partner record, team referrals &amp; wallet history...
            </div>
          ) : error && !details && !memberPreview ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs font-medium text-rose-800">
              {error}
            </div>
          ) : activeMember ? (
            <>
              {error && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
                  {error}
                </div>
              )}

              {/* Identity + Credentials Overview */}
              <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] p-4 sm:grid-cols-2">
                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#43594A]">User / Partner ID:</span>
                    <button
                      type="button"
                      onClick={async () => {
                        await copyToClipboard(activeMember.memberCode);
                        showToast(`Partner ID ${activeMember.memberCode} copied.`);
                      }}
                      className="inline-flex items-center gap-1 font-mono font-bold text-[#14532D] hover:underline"
                    >
                      {activeMember.memberCode}
                      <Copy className="h-3 w-3" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#43594A]">Mobile Number:</span>
                    <span className="inline-flex items-center gap-1 font-mono font-semibold text-[#0F2417]">
                      <Phone className="h-3 w-3 text-[#14532D]" />
                      {activeMember.phone || 'Not added'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#43594A]">Login Email / ID:</span>
                    <span className="truncate font-mono text-[#0F2417]">{activeMember.email}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#43594A]">Sponsor / Upline:</span>
                    <span className="font-mono font-semibold text-[#0F2417]">
                      {activeMember.sponsorCode || 'Root / Direct'}
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#43594A]">Account Status:</span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-bold uppercase ${
                        activeMember.status === 'active'
                          ? 'bg-emerald-100 text-emerald-800'
                          : activeMember.status === 'suspended'
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {activeMember.status === 'active' ? 'Active' : activeMember.status === 'pending' ? 'Non-Active (Pending)' : 'Suspended'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#43594A]">Rank / Role:</span>
                    <span className="font-semibold text-[#0F2417]">
                      {activeMember.rank} · {activeMember.role}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#43594A]">Password Status:</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-[#14532D]">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      {details ? (details.hasPassword ? 'Set (Encrypted)' : 'Google / Not Set') : 'Encrypted (scrypt)'}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[#43594A]">Joined On:</span>
                    <span className="font-mono text-[11px] text-[#0F2417]">
                      {activeMember.createdAt
                        ? new Date(String(activeMember.createdAt)).toLocaleDateString('en-IN')
                        : '—'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Financial & Referral KPI Summary */}
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-xl border border-[#C7D7C0] bg-white p-3">
                  <p className="text-[11px] text-[#43594A]">Wallet Balance</p>
                  <p className="mt-0.5 font-mono text-base font-bold text-[#14532D] tabular-nums">
                    {formatINR(activeMember.walletBalance)}
                  </p>
                </div>
                <div className="rounded-xl border border-[#C7D7C0] bg-white p-3">
                  <p className="text-[11px] text-[#43594A]">Total Earned</p>
                  <p className="mt-0.5 font-mono text-base font-bold text-[#0F2417] tabular-nums">
                    {formatINR(activeMember.totalEarned)}
                  </p>
                </div>
                <div className="rounded-xl border border-[#C7D7C0] bg-white p-3">
                  <p className="text-[11px] text-[#43594A]">Direct Referrals</p>
                  <p className="mt-0.5 font-mono text-base font-bold text-[#0F2417] tabular-nums">
                    {details ? summary.directTotal : '—'}
                  </p>
                  {details && (
                    <p className="text-[10px] text-[#43594A]">
                      <span className="text-emerald-700 font-semibold">{summary.directActive} Active</span> ·{' '}
                      <span className="text-amber-700 font-semibold">{summary.directPending} Non-Active</span>
                    </p>
                  )}
                </div>
                <div className="rounded-xl border border-[#C7D7C0] bg-white p-3">
                  <p className="text-[11px] text-[#43594A]">Total 10-Level Team</p>
                  <p className="mt-0.5 font-mono text-base font-bold text-[#0F2417] tabular-nums">
                    {details ? summary.teamTotal : '—'}
                  </p>
                  {details && (
                    <p className="text-[10px] text-[#43594A]">
                      <span className="text-emerald-700 font-semibold">{summary.teamActive} Active</span> ·{' '}
                      <span className="text-amber-700 font-semibold">{summary.teamPending} Non-Active</span>
                    </p>
                  )}
                </div>
              </div>

              {/* Password Reset Box */}
              <div className="rounded-xl border border-[#C7D7C0] bg-[#ECF2E8] p-3.5 space-y-2">
                <div className="flex items-start gap-2">
                  <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-[#14532D]" />
                  <div>
                    <p className="text-xs font-bold text-[#0F2417]">
                      Member Password Reset / Set New Password
                    </p>
                    <p className="text-[11px] text-[#43594A]">
                      Security ke liye purana password encrypted (one-way scrypt hash) hota hai isliye dikhaya nahi ja sakta. Yahan se user ke liye naya login password set karein:
                    </p>
                  </div>
                </div>

                {lastSetPassword && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
                    <div className="flex items-center gap-1.5">
                      <CheckCircle2 className="h-4 w-4 text-emerald-700" />
                      <span>
                        New password saved: <strong className="font-mono">{lastSetPassword}</strong>
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        await copyToClipboard(
                          `Sandhya Herbs Login Details\nID: ${activeMember.memberCode}\nMobile: ${activeMember.phone || activeMember.email}\nPassword: ${lastSetPassword}`,
                        );
                        showToast('Login ID & new password copied.');
                      }}
                      className="inline-flex items-center gap-1 rounded-md bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-800 border border-emerald-200"
                    >
                      <Copy className="h-3 w-3" /> Copy Credentials
                    </button>
                  </div>
                )}

                <form onSubmit={handleResetPassword} className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 min-w-[200px]">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      minLength={6}
                      required
                      placeholder="Enter new password (min 6 chars)"
                      className="h-9 w-full rounded-lg border border-[#C7D7C0] bg-white pl-3 pr-9 text-xs text-[#0F2417]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#43594A]"
                    >
                      {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                  <button
                    type="submit"
                    disabled={resetBusy}
                    className="h-9 rounded-lg bg-[#14532D] px-3.5 text-xs font-semibold text-white hover:bg-[#0F3F22] disabled:opacity-50"
                  >
                    {resetBusy ? 'Saving...' : 'Set New Password'}
                  </button>
                </form>
              </div>

              {/* Update Member Email / Login ID Box */}
              <div className="rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] p-3.5 space-y-2">
                <div className="flex items-start gap-2">
                  <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[#14532D]" />
                  <div>
                    <p className="text-xs font-bold text-[#0F2417]">
                      Add / Update Member Email (Sub-Admin Login Email)
                    </p>
                    <p className="text-[11px] text-[#43594A]">
                      Current: <span className="font-mono font-semibold text-[#0F2417]">{activeMember.email}</span>
                      {activeMember.email.toLowerCase().endsWith('@member.sandhyaherbs.in')
                        ? ' (auto phone login ID — replace with real email below)'
                        : ''}
                    </p>
                  </div>
                </div>

                {lastSavedEmail && (
                  <div className="flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs text-emerald-900">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                    <span>
                      Email updated to <strong className="font-mono">{lastSavedEmail}</strong>
                    </span>
                  </div>
                )}

                <form onSubmit={handleUpdateEmail} className="flex flex-wrap items-center gap-2">
                  <input
                    type="email"
                    value={emailInput}
                    onChange={(e) => {
                      emailDirtyRef.current = true;
                      setEmailInput(e.target.value);
                    }}
                    required
                    placeholder="Enter real email (e.g. name@gmail.com)"
                    className="h-9 flex-1 min-w-[200px] rounded-lg border border-[#C7D7C0] bg-white px-3 text-xs text-[#0F2417]"
                  />
                  <button
                    type="submit"
                    disabled={emailBusy}
                    className="h-9 rounded-lg bg-[#14532D] px-3.5 text-xs font-semibold text-white hover:bg-[#0F3F22] disabled:opacity-50"
                  >
                    {emailBusy ? 'Saving...' : 'Save Email'}
                  </button>
                </form>
              </div>

              {!details ? (
                loading ? (
                  <div className="rounded-xl border border-[#C7D7C0] bg-white p-6 text-center text-xs text-[#43594A]">
                    Loading referrals, 10-level team &amp; wallet transactions...
                  </div>
                ) : null
              ) : (
                <>

              {/* Detail Sub-tabs */}
              <div className="flex flex-wrap items-center gap-2 border-b border-[#DCE6D6] pb-2">
                <button
                  type="button"
                  onClick={() => setSubTab('referrals')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    subTab === 'referrals'
                      ? 'bg-[#14532D] text-white'
                      : 'bg-[#ECF2E8] text-[#14532D]'
                  }`}
                >
                  Direct Referrals ({summary.directTotal})
                </button>
                <button
                  type="button"
                  onClick={() => setSubTab('levels')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    subTab === 'levels'
                      ? 'bg-[#14532D] text-white'
                      : 'bg-[#ECF2E8] text-[#14532D]'
                  }`}
                >
                  10-Level Team ({summary.teamTotal})
                </button>
                <button
                  type="button"
                  onClick={() => setSubTab('finance')}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    subTab === 'finance'
                      ? 'bg-[#14532D] text-white'
                      : 'bg-[#ECF2E8] text-[#14532D]'
                  }`}
                >
                  Orders, Deposits &amp; Withdrawals ({details.orders.length + details.depositRequests.length + details.withdrawalRequests.length})
                </button>
              </div>

              {subTab === 'referrals' && (
                <div className="rounded-xl border border-[#C7D7C0] bg-white overflow-hidden">
                  {details.directReferrals.length === 0 ? (
                    <div className="p-4 text-center text-xs text-[#43594A]">
                      <Users className="mx-auto mb-1 h-5 w-5 text-[#9BB39E]" />
                      Is user ne abhi tak kisi ko direct refer nahi kiya hai.
                    </div>
                  ) : (
                    <div className="max-h-[260px] overflow-y-auto divide-y divide-[#DCE6D6]">
                      {details.directReferrals.map((refUser) => (
                        <div
                          key={refUser.uid}
                          className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs hover:bg-[#F7FAF3]"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-[#0F2417]">
                              {refUser.displayName}{' '}
                              <span className="font-mono text-[#14532D]">({refUser.memberCode})</span>
                            </p>
                            <p className="text-[11px] text-[#43594A]">
                              {refUser.phone || refUser.email} · Sales: {formatINR(refUser.personalSales)}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                                refUser.status === 'active'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {refUser.status === 'active' ? 'Active' : 'Non-Active'}
                            </span>
                            {onSwitchMember && (
                              <button
                                type="button"
                                onClick={() => onSwitchMember(refUser.uid)}
                                className="rounded-md border border-[#C7D7C0] bg-[#ECF2E8] px-2 py-1 text-[11px] font-semibold text-[#14532D] hover:bg-[#DCE7D6]"
                              >
                                Inspect
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {subTab === 'levels' && (
                <div className="max-h-[260px] overflow-y-auto rounded-xl border border-[#C7D7C0] bg-white">
                  <table className="w-full text-left text-xs">
                    <thead className="sticky top-0 bg-[#ECF2E8] text-[#2E4B38]">
                      <tr>
                        <th className="px-3 py-2 font-semibold">Level</th>
                        <th className="px-3 py-2 text-right font-semibold">Members</th>
                        <th className="px-3 py-2 text-right font-semibold">Active</th>
                        <th className="px-3 py-2 text-right font-semibold">Non-Active</th>
                        <th className="px-3 py-2 text-right font-semibold">Earned</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#DCE6D6]">
                      {levelStats.map((lvl) => (
                        <tr key={lvl.level} className="hover:bg-[#F7FAF3]">
                          <td className="px-3 py-2 font-semibold text-[#0F2417]">
                            Level {lvl.level} ({lvl.commissionRatePct}%)
                          </td>
                          <td className="px-3 py-2 text-right font-mono">{lvl.membersCount}</td>
                          <td className="px-3 py-2 text-right font-mono text-emerald-700">
                            {lvl.activeMembersCount}
                          </td>
                          <td className="px-3 py-2 text-right font-mono text-amber-700">
                            {lvl.nonActiveMembersCount}
                          </td>
                          <td className="px-3 py-2 text-right font-mono font-semibold text-[#14532D]">
                            {formatINR(lvl.earnedInr)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {subTab === 'finance' && (
                <div className="max-h-[260px] overflow-y-auto space-y-2 rounded-xl border border-[#C7D7C0] bg-white p-3 text-xs">
                  {details.depositRequests.length === 0 &&
                  details.withdrawalRequests.length === 0 &&
                  details.orders.length === 0 ? (
                    <p className="py-4 text-center text-[#43594A]">
                      No orders, deposits, or withdrawals recorded yet for this user.
                    </p>
                  ) : (
                    <>
                      {details.orders.map((ord) => (
                        <div
                          key={ord.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-[#DCE6D6] bg-[#FAFBF8] px-3 py-2"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[#0F2417]">Order · {ord.summary}</p>
                            <p className="text-[11px] text-[#43594A]">
                              {ord.paymentMethod.toUpperCase()} · {ord.gatewayRef}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="font-mono font-bold text-[#14532D]">{formatINR(ord.subtotal)}</p>
                            <span className="text-[10px] uppercase text-[#43594A]">
                              {ord.paymentStatus} / {ord.status}
                            </span>
                          </div>
                        </div>
                      ))}
                      {details.depositRequests.map((dep) => (
                        <div
                          key={dep.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-[#DCE6D6] bg-[#FAFBF8] px-3 py-2"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[#0F2417]">
                              Deposit UTR: <span className="font-mono">{dep.utrNumber}</span>
                            </p>
                            <p className="text-[11px] text-[#43594A]">{dep.adminNote || dep.paymentMode.toUpperCase()}</p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="font-mono font-bold text-emerald-800">+{formatINR(dep.amount)}</p>
                            <span className="text-[10px] uppercase text-[#43594A]">{dep.status}</span>
                          </div>
                        </div>
                      ))}
                      {details.withdrawalRequests.map((wd) => (
                        <div
                          key={wd.id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-[#DCE6D6] bg-[#FAFBF8] px-3 py-2"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-[#0F2417]">
                              Withdraw · {wd.payoutMethod === 'upi' ? wd.upiId : `${wd.accountNumber}`}
                            </p>
                            <p className="text-[11px] text-[#43594A]">{wd.settlementRef || wd.adminNote || 'Withdrawal'}</p>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="font-mono font-bold text-amber-800">-{formatINR(wd.amount)}</p>
                            <span className="text-[10px] uppercase text-[#43594A]">{wd.status}</span>
                          </div>
                        </div>
                      ))}
                    </>
                  )}
                </div>
              )}
                </>
              )}

              {/* Separate Main Admin Danger Zone — Permanent Delete */}
              <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-700" />
                    <div>
                      <p className="text-xs font-bold text-rose-950">
                        Danger Zone · Permanent Database Delete
                      </p>
                      <p className="text-[11px] text-rose-800/85">
                        {isProtectedAdmin
                          ? isSelf
                            ? 'Aap apna khud ka active Main Admin account delete nahi kar sakte.'
                            : 'Protected Admin role account ko pehle member role me badle bina delete nahi kiya ja sakta.'
                          : 'Is user ka record, orders, wallet history aur genealogy pure database se permanently hatayein.'}
                      </p>
                    </div>
                  </div>
                  {!isProtectedAdmin && !deleteOpen && (
                    <button
                      type="button"
                      onClick={() => setDeleteOpen(true)}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-rose-700 px-3 text-xs font-bold text-white hover:bg-rose-800"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete User from DB
                    </button>
                  )}
                </div>

                {deleteOpen && !isProtectedAdmin && (
                  <form
                    onSubmit={handlePermanentDelete}
                    className="flex flex-wrap items-center gap-2 border-t border-rose-200 pt-2.5"
                  >
                    <input
                      type="text"
                      value={deleteConfirmText}
                      onChange={(e) => setDeleteConfirmText(e.target.value)}
                      placeholder="Confirm karne ke liye DELETE type karein"
                      disabled={deleteBusy}
                      className="h-9 flex-1 min-w-[210px] rounded-lg border border-rose-300 bg-white px-3 font-mono text-xs text-[#0F2417]"
                    />
                    <button
                      type="button"
                      disabled={deleteBusy}
                      onClick={() => {
                        setDeleteOpen(false);
                        setDeleteConfirmText('');
                      }}
                      className="h-9 rounded-lg border border-[#C7D7C0] bg-white px-3 text-xs font-semibold text-[#0F2417]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={deleteConfirmText.trim().toUpperCase() !== 'DELETE' || deleteBusy}
                      className="inline-flex h-9 items-center gap-1 rounded-lg bg-rose-700 px-3.5 text-xs font-bold text-white hover:bg-rose-800 disabled:opacity-40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {deleteBusy ? 'Deleting...' : 'Confirm Delete'}
                    </button>
                  </form>
                )}
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
};
