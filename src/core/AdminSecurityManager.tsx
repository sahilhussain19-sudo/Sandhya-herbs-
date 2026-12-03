import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  PauseCircle,
  Pencil,
  PlayCircle,
  ShieldCheck,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { useApp } from './AppContext';
import type { SubAdminRecord } from './types';

export const AdminSecurityManager: React.FC = () => {
  const {
    isAdmin,
    adminEnvPasscodeActive,
    allMembers,
    allSubAdmins,
    changeMasterAdminPassword,
    adminUpsertSubAdmin,
    adminToggleSubAdminActive,
    adminDeleteSubAdmin,
    showToast,
  } = useApp();

  // Master Password Change State
  const [currMasterPass, setCurrMasterPass] = useState('');
  const [newMasterPass, setNewMasterPass] = useState('');
  const [confirmMasterPass, setConfirmMasterPass] = useState('');
  const [showMasterPass, setShowMasterPass] = useState(false);
  const [masterBusy, setMasterBusy] = useState(false);

  // Sub-Admin Form State
  const eligibleMembers = useMemo(
    () => allMembers.filter((m) => m.role !== 'admin'),
    [allMembers],
  );
  const [selectedUid, setSelectedUid] = useState('');
  const [subPassword, setSubPassword] = useState('');
  const [showSubPass, setShowSubPass] = useState(false);
  const [allowPayments, setAllowPayments] = useState(true);
  const [allowWithdrawals, setAllowWithdrawals] = useState(false);
  const [subActive, setSubActive] = useState(true);
  const [subBusy, setSubBusy] = useState(false);
  const [busyUid, setBusyUid] = useState<string | null>(null);

  if (!isAdmin) return null;

  const selectedMember = eligibleMembers.find((m) => m.uid === selectedUid);
  const editingExisting = allSubAdmins.find((s) => s.uid === selectedUid);

  const handleChangeMasterPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newMasterPass.length < 6) {
      showToast('New Main Admin password must be at least 6 characters.');
      return;
    }
    if (newMasterPass !== confirmMasterPass) {
      showToast('New password and confirmation do not match.');
      return;
    }
    setMasterBusy(true);
    try {
      await changeMasterAdminPassword(currMasterPass, newMasterPass);
      setCurrMasterPass('');
      setNewMasterPass('');
      setConfirmMasterPass('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to change Main Admin password.');
    } finally {
      setMasterBusy(false);
    }
  };

  const handleSaveSubAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = selectedMember || editingExisting;
    if (!target) {
      showToast('Please select a registered user to assign as Sub-Admin.');
      return;
    }
    if (!allowPayments && !allowWithdrawals) {
      showToast('Select at least one Sub-Admin permission (Payments or Withdrawals).');
      return;
    }
    if (!editingExisting && subPassword.trim().length < 6) {
      showToast('Set a Sub-Admin password of at least 6 characters.');
      return;
    }
    if (subPassword.trim() && subPassword.trim().length < 6) {
      showToast('Sub-Admin password must be at least 6 characters.');
      return;
    }

    setSubBusy(true);
    try {
      await adminUpsertSubAdmin({
        uid: target.uid,
        email: target.email,
        displayName: target.displayName,
        memberCode: target.memberCode,
        canApprovePayments: allowPayments,
        canApproveWithdrawals: allowWithdrawals,
        active: subActive,
        password: subPassword.trim() || undefined,
      });
      setSelectedUid('');
      setSubPassword('');
      setAllowPayments(true);
      setAllowWithdrawals(false);
      setSubActive(true);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save Sub-Admin.');
    } finally {
      setSubBusy(false);
    }
  };

  const handleStartEditSubAdmin = (sub: SubAdminRecord) => {
    setSelectedUid(sub.uid);
    setAllowPayments(sub.canApprovePayments);
    setAllowWithdrawals(sub.canApproveWithdrawals);
    setSubActive(sub.active);
    setSubPassword('');
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Main Admin Password Control */}
        <div className="lg:col-span-5 rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] p-5 space-y-4">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0B311A] text-[#FACC15]">
              <KeyRound className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#0F2417]">Main Admin Password Security</h3>
              <p className="text-[11px] text-[#43594A]">
                Protects Main Admin access on sandhyaharbs.in/admin
              </p>
            </div>
          </div>

          {adminEnvPasscodeActive ? (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950 leading-relaxed">
              <p className="font-semibold">Environment Secret Lock Active</p>
              <p className="mt-1">
                Main Admin login is currently verified against your server <code className="font-mono">ADMIN_PANEL_PASSCODE</code> secret. Update that secret in your deployment environment to change it.
              </p>
            </div>
          ) : (
            <form onSubmit={handleChangeMasterPassword} className="space-y-2.5">
              <div>
                <label className="block text-[11px] font-medium text-[#2E4B38]">Current Admin Password</label>
                <div className="relative mt-1">
                  <input
                    type={showMasterPass ? 'text' : 'password'}
                    value={currMasterPass}
                    onChange={(e) => setCurrMasterPass(e.target.value)}
                    placeholder="Enter current password"
                    className="h-10 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 pr-9 text-xs"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowMasterPass((v) => !v)}
                    aria-label={showMasterPass ? 'Hide password' : 'Show password'}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#43594A]"
                  >
                    {showMasterPass ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#2E4B38]">New Admin Password (min 6 chars)</label>
                <input
                  type={showMasterPass ? 'text' : 'password'}
                  value={newMasterPass}
                  onChange={(e) => setNewMasterPass(e.target.value)}
                  placeholder="New password"
                  className="mt-1 h-10 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 text-xs"
                  required
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-[#2E4B38]">Confirm New Password</label>
                <input
                  type={showMasterPass ? 'text' : 'password'}
                  value={confirmMasterPass}
                  onChange={(e) => setConfirmMasterPass(e.target.value)}
                  placeholder="Confirm new password"
                  className="mt-1 h-10 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 text-xs"
                  required
                />
              </div>
              <button
                type="submit"
                disabled={masterBusy}
                className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[#0B311A] text-xs font-semibold text-white hover:bg-[#14532D] disabled:opacity-50"
              >
                <Lock className="h-3.5 w-3.5" />
                {masterBusy ? 'Updating...' : 'Update Main Admin Password'}
              </button>
            </form>
          )}
        </div>

        {/* Create / Edit Sub-Admin with Limited Powers */}
        <form
          onSubmit={handleSaveSubAdmin}
          className="lg:col-span-7 rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] p-5 space-y-3.5"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#14532D] text-[#FACC15]">
                <UserPlus className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-[#0F2417]">
                  {editingExisting ? `Edit Sub-Admin (${editingExisting.displayName})` : 'Create Password-Protected Sub-Admin'}
                </h3>
                <p className="text-[11px] text-[#43594A]">
                  Sub-Admins get their own password &amp; limited powers (Payment Approvals and/or Withdrawal Approvals only).
                </p>
              </div>
            </div>
            {editingExisting && (
              <button
                type="button"
                onClick={() => {
                  setSelectedUid('');
                  setSubPassword('');
                  setAllowPayments(true);
                  setAllowWithdrawals(false);
                  setSubActive(true);
                }}
                className="text-xs font-semibold text-[#14532D] hover:underline"
              >
                + New Sub-Admin
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-medium text-[#2E4B38]">Select Registered Member</label>
              <select
                value={selectedUid}
                onChange={(e) => {
                  const uid = e.target.value;
                  setSelectedUid(uid);
                  const existing = allSubAdmins.find((s) => s.uid === uid);
                  if (existing) {
                    setAllowPayments(existing.canApprovePayments);
                    setAllowWithdrawals(existing.canApproveWithdrawals);
                    setSubActive(existing.active);
                  }
                }}
                className="mt-1 h-10 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 text-xs text-[#0F2417]"
                required
              >
                <option value="">-- Choose Member Account --</option>
                {eligibleMembers.map((m) => (
                  <option key={m.uid} value={m.uid}>
                    {m.displayName} ({m.memberCode}) · {m.email}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-[#2E4B38]">
                {editingExisting ? 'Reset Sub-Admin Password (optional)' : 'Sub-Admin Password (min 6 chars)'}
              </label>
              <div className="relative mt-1">
                <input
                  type={showSubPass ? 'text' : 'password'}
                  value={subPassword}
                  onChange={(e) => setSubPassword(e.target.value)}
                  placeholder={editingExisting ? 'Leave blank to keep existing' : 'Create Sub-Admin password'}
                  className="h-10 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 pr-9 text-xs"
                  required={!editingExisting}
                />
                <button
                  type="button"
                  onClick={() => setShowSubPass((v) => !v)}
                  aria-label={showSubPass ? 'Hide sub-admin password' : 'Show sub-admin password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#43594A]"
                >
                  {showSubPass ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-[#DCE6D6] bg-[#FCFDFA] p-3 space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wide text-[#14532D]">
              Assign Limited Powers
            </p>
            <div className="flex flex-wrap gap-4">
              <label className="flex items-center gap-2 text-xs font-medium text-[#0F2417] cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowPayments}
                  onChange={(e) => setAllowPayments(e.target.checked)}
                  className="h-4 w-4 rounded border-[#C7D7C0] text-[#14532D]"
                />
                Approve Payment &amp; Order UTRs
              </label>
              <label className="flex items-center gap-2 text-xs font-medium text-[#0F2417] cursor-pointer">
                <input
                  type="checkbox"
                  checked={allowWithdrawals}
                  onChange={(e) => setAllowWithdrawals(e.target.checked)}
                  className="h-4 w-4 rounded border-[#C7D7C0] text-[#14532D]"
                />
                Approve Income Withdrawals
              </label>
              <label className="flex items-center gap-2 text-xs font-medium text-[#0F2417] cursor-pointer">
                <input
                  type="checkbox"
                  checked={subActive}
                  onChange={(e) => setSubActive(e.target.checked)}
                  className="h-4 w-4 rounded border-[#C7D7C0] text-[#14532D]"
                />
                Active immediately
              </label>
            </div>
            <p className="text-[11px] text-[#5A7261]">
              Sub-Admins cannot edit Hero Slides, Products, Prices, MLM Levels, Rank Rewards, Franchise Map, UPI/QR settings, or other Admins.
            </p>
          </div>

          <button
            type="submit"
            disabled={subBusy || eligibleMembers.length === 0}
            className="flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-[#14532D] text-xs font-bold text-white hover:bg-[#0F3F22] disabled:opacity-50"
          >
            <ShieldCheck className="h-4 w-4" />
            {subBusy
              ? 'Saving Sub-Admin...'
              : editingExisting
                ? 'Update Sub-Admin Permissions & Password'
                : 'Assign Password-Protected Sub-Admin'}
          </button>
        </form>
      </div>

      {/* Configured Sub-Admins List */}
      <div className="rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-[#0F2417]">
              Assigned Sub-Admins ({allSubAdmins.length})
            </h3>
            <p className="text-[11px] text-[#43594A]">
              Sub-Admins sign in at <span className="font-mono font-semibold text-[#14532D]">sandhyaharbs.in/admin</span> with their Google account and the Sub-Admin password you set.
            </p>
          </div>
        </div>

        {allSubAdmins.length === 0 ? (
          <p className="mt-3 text-xs text-[#5A7261]">
            No Sub-Admins assigned yet. Select any registered member above to delegate Payment or Withdrawal approvals.
          </p>
        ) : (
          <div className="mt-4 divide-y divide-[#DCE6D6]">
            {allSubAdmins.map((sub) => (
              <div
                key={sub.uid}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[#0F2417]">{sub.displayName}</span>
                    <span className="font-mono text-xs text-[#14532D]">{sub.memberCode}</span>
                    <span
                      className={`inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                        sub.active ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
                      }`}
                    >
                      {sub.active ? <CheckCircle2 className="h-3 w-3" /> : <PauseCircle className="h-3 w-3" />}
                      {sub.active ? 'Active' : 'Paused'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#43594A]">{sub.email}</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {sub.canApprovePayments && (
                      <span className="rounded bg-[#DCE7D6] px-2 py-0.5 text-[10px] font-semibold text-[#14532D]">
                        Payment &amp; Order UTR Approvals
                      </span>
                    )}
                    {sub.canApproveWithdrawals && (
                      <span className="rounded bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
                        Income Withdrawal Approvals
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleStartEditSubAdmin(sub)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#C7D7C0] bg-[#FCFDFA] px-2.5 py-1.5 text-xs font-medium text-[#0F2417] hover:bg-[#E9F0E4]"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit / Password
                  </button>
                  <button
                    type="button"
                    disabled={busyUid === sub.uid}
                    onClick={async () => {
                      setBusyUid(sub.uid);
                      try {
                        await adminToggleSubAdminActive(sub.uid, !sub.active);
                      } catch (err) {
                        showToast(err instanceof Error ? err.message : 'Action failed.');
                      } finally {
                        setBusyUid(null);
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#C7D7C0] bg-[#FCFDFA] px-2.5 py-1.5 text-xs font-medium text-[#14532D] hover:bg-[#E9F0E4] disabled:opacity-50"
                  >
                    {sub.active ? <PauseCircle className="h-3.5 w-3.5" /> : <PlayCircle className="h-3.5 w-3.5" />}
                    {sub.active ? 'Pause' : 'Activate'}
                  </button>
                  <button
                    type="button"
                    disabled={busyUid === sub.uid}
                    onClick={async () => {
                      setBusyUid(sub.uid);
                      try {
                        await adminDeleteSubAdmin(sub.uid);
                        if (selectedUid === sub.uid) setSelectedUid('');
                      } catch (err) {
                        showToast(err instanceof Error ? err.message : 'Unable to revoke Sub-Admin.');
                      } finally {
                        setBusyUid(null);
                      }
                    }}
                    aria-label="Revoke sub-admin"
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Revoke
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
