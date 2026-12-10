import React, { useEffect, useState } from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import { useApp } from './AppContext';
import { formatINR } from './i18n';
import type { UserProfile } from './types';

export type AdminDeletableMemberPreview = Pick<
  UserProfile,
  'uid' | 'displayName' | 'email' | 'memberCode' | 'rank' | 'walletBalance' | 'role' | 'status'
> & {
  phone?: string;
  sponsorCode?: string;
};

interface AdminDeleteMemberModalProps {
  member: AdminDeletableMemberPreview | null;
  onClose: () => void;
  onDeleted?: (uid: string) => void;
}

export const AdminDeleteMemberModal: React.FC<AdminDeleteMemberModalProps> = ({
  member,
  onClose,
  onDeleted,
}) => {
  const { adminDeleteMember, profile } = useApp();
  const [confirmText, setConfirmText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setConfirmText('');
    setBusy(false);
    setError(null);
  }, [member?.uid]);

  if (!member) return null;

  const isSelf = Boolean(profile && profile.uid === member.uid);
  const isProtectedAdmin = member.role === 'admin' || isSelf;
  const isConfirmed = confirmText.trim().toUpperCase() === 'DELETE';

  const handleConfirmDelete = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isProtectedAdmin || !isConfirmed || busy) return;
    setBusy(true);
    setError(null);
    try {
      await adminDeleteMember(member.uid);
      onDeleted?.(member.uid);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete user from database.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
      onClick={() => !busy && onClose()}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-2xl border border-rose-300 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 bg-rose-900 px-5 py-4 text-white">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-rose-200">
                Permanent Database Delete · Main Admin Power
              </p>
              <h3 className="mt-0.5 text-base font-bold">
                Delete {member.displayName}?
              </h3>
            </div>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={onClose}
            aria-label="Close delete modal"
            className="rounded-lg bg-white/15 p-1.5 text-white hover:bg-white/25 disabled:opacity-40"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleConfirmDelete} className="space-y-4 p-5">
          <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3.5 text-xs space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-rose-900/75">Partner Name:</span>
              <span className="font-bold text-rose-950">{member.displayName}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-rose-900/75">User ID / Code:</span>
              <span className="font-mono font-bold text-rose-950">{member.memberCode}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-rose-900/75">Phone / Email:</span>
              <span className="truncate font-mono text-rose-950">
                {member.phone || member.email}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-rose-900/75">Wallet Balance:</span>
              <span className="font-mono font-bold text-rose-950">
                {formatINR(member.walletBalance)}
              </span>
            </div>
          </div>

          {isProtectedAdmin ? (
            <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-medium text-amber-950">
              {isSelf
                ? 'Aap apna khud ka active Main Admin account delete nahi kar sakte.'
                : 'Protected Main Admin account direct delete nahi ho sakta. Pehle iska role "member" karein.'}
            </div>
          ) : (
            <>
              <p className="text-xs leading-relaxed text-[#43594A]">
                Is action se user ka account, orders, commissions, deposits, withdrawals, notifications aur genealogy entry <strong>pure database se permanently delete</strong> ho jayengi (unke downline members safely upline ke saath jud jayenge).
              </p>

              <div>
                <label className="block text-xs font-semibold text-rose-950">
                  Confirm karne ke liye <span className="font-mono underline">DELETE</span> type karein:
                </label>
                <input
                  type="text"
                  value={confirmText}
                  onChange={(e) => setConfirmText(e.target.value)}
                  placeholder="Type DELETE"
                  autoFocus
                  disabled={busy}
                  className="mt-1.5 h-10 w-full rounded-xl border border-rose-300 bg-white px-3 font-mono text-sm text-[#0F2417] focus:border-rose-600 focus:outline-none"
                />
              </div>
            </>
          )}

          {error && (
            <div className="rounded-xl border border-rose-300 bg-rose-50 p-3 text-xs font-medium text-rose-800">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              disabled={busy}
              onClick={onClose}
              className="h-10 rounded-xl border border-[#C7D7C0] bg-[#FAFBF8] px-4 text-xs font-semibold text-[#0F2417] hover:bg-[#ECF2E8] disabled:opacity-40"
            >
              Cancel
            </button>
            {!isProtectedAdmin && (
              <button
                type="submit"
                disabled={!isConfirmed || busy}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-rose-700 px-4 text-xs font-bold text-white hover:bg-rose-800 disabled:cursor-not-allowed disabled:opacity-40"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {busy ? 'Deleting...' : 'Permanently Delete User'}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
};
