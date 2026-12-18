import React, { useEffect, useState } from 'react';
import { CheckCircle2, Mail } from 'lucide-react';
import { useApp } from '../core/AppContext';

interface AccountEmailCardProps {
  compact?: boolean;
}

export const AccountEmailCard: React.FC<AccountEmailCardProps> = ({ compact = false }) => {
  const { profile, updateMyEmail } = useApp();
  const [editing, setEditing] = useState(false);
  const [emailInput, setEmailInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedEmail, setSavedEmail] = useState<string | null>(null);

  const isPlaceholderEmail = Boolean(
    profile?.email && profile.email.toLowerCase().endsWith('@member.sandhyaherbs.in'),
  );

  useEffect(() => {
    if (!profile) return;
    if (isPlaceholderEmail) {
      setEmailInput('');
    } else {
      setEmailInput(profile.email);
    }
  }, [profile, isPlaceholderEmail]);

  if (!profile) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedEmail(null);
    const cleaned = emailInput.trim().toLowerCase();
    if (!/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(cleaned)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (cleaned.endsWith('@member.sandhyaherbs.in')) {
      setError('Please enter your personal email address.');
      return;
    }
    setSaving(true);
    try {
      const updated = await updateMyEmail(cleaned);
      setSavedEmail(updated.email);
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update email address.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className={`border border-[#C7D7C0] bg-[#F7FAF3] ${
        compact ? 'rounded-3xl p-4' : 'rounded-xl p-5'
      } space-y-3`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#ECF2E8] text-[#14532D]">
            <Mail className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-[#0F2417]">
              Account Email / Login ID
            </h3>
            <p className="truncate font-mono text-xs text-[#43594A]">
              {isPlaceholderEmail ? 'Not added yet (using phone login ID)' : profile.email}
            </p>
          </div>
        </div>
        {!editing && (
          <button
            type="button"
            onClick={() => {
              setError(null);
              setSavedEmail(null);
              setEditing(true);
            }}
            className="rounded-lg border border-[#C7D7C0] bg-white px-3 py-1.5 text-xs font-semibold text-[#14532D] hover:bg-[#ECF2E8] transition-colors shrink-0"
          >
            {isPlaceholderEmail ? 'Add Email' : 'Update Email'}
          </button>
        )}
      </div>

      {savedEmail && !editing && (
        <div className="flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-900">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-700" />
          <span>
            Email saved: <strong className="font-mono">{savedEmail}</strong>
          </span>
        </div>
      )}

      {editing && (
        <form onSubmit={handleSubmit} className="space-y-2.5 pt-1">
          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              type="email"
              value={emailInput}
              onChange={(e) => setEmailInput(e.target.value)}
              placeholder="Enter your email (e.g. name@gmail.com)"
              required
              className="h-10 flex-1 rounded-xl border border-[#C7D7C0] bg-white px-3 text-xs text-[#0F2417] focus:border-[#14532D] focus:outline-none"
            />
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="submit"
                disabled={saving}
                className="h-10 flex-1 sm:flex-none rounded-xl bg-[#14532D] px-4 text-xs font-semibold text-white hover:bg-[#0F3F22] disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save Email'}
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  setEditing(false);
                  setError(null);
                  setEmailInput(isPlaceholderEmail ? '' : profile.email);
                }}
                className="h-10 rounded-xl border border-[#C7D7C0] bg-white px-3 text-xs font-semibold text-[#43594A] hover:bg-[#ECF2E8]"
              >
                Cancel
              </button>
            </div>
          </div>
          {error && (
            <p className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs text-rose-700">
              {error}
            </p>
          )}
        </form>
      )}
    </div>
  );
};
