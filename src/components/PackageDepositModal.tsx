import React, { useEffect, useState } from 'react';
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  Copy,
  Lock,
  QrCode,
  ShieldCheck,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import { useApp } from '../core/AppContext';
import { copyToClipboard } from '../core/clipboard';
import { DepositQrCard } from '../core/DepositQrCard';
import { formatINR, t } from '../core/i18n';
import { compressImageFileToDataUrl } from '../core/imageUpload';
import type { DepositPaymentMode } from '../core/types';
import { SandhyaBrandMark } from './SandhyaLogo';

export const PackageDepositModal: React.FC = () => {
  const {
    authUser,
    profile,
    catalog,
    jointCarePackages,
    depositModalOpen,
    depositModalAmount,
    depositModalLockAmount,
    depositModalPurchaseLock,
    depositModalInitialTab,
    depositModalContextLabel,
    closePackageDepositModal,
    openAuthModal,
    systemConfig,
    depositRequests,
    withdrawalRequests,
    requestDeposit,
    requestWithdrawal,
    language,
    showToast,
  } = useApp();

  const [tab, setTab] = useState<'deposit' | 'withdraw'>(depositModalInitialTab);

  // Deposit form state
  const [depAmount, setDepAmount] = useState(String(depositModalAmount || 1500));
  const [depMode, setDepMode] = useState<DepositPaymentMode>('upi');
  const [utrNumber, setUtrNumber] = useState('');
  const [senderNote, setSenderNote] = useState('');
  const [proofImageUrl, setProofImageUrl] = useState('');
  const [depSubmitting, setDepSubmitting] = useState(false);
  const [depError, setDepError] = useState<string | null>(null);
  const [submittedUtr, setSubmittedUtr] = useState<string | null>(null);

  // Withdrawal form state
  const [wdAmount, setWdAmount] = useState(String(systemConfig.minPayoutAmount || 500));
  const [payoutMethod, setPayoutMethod] = useState<'upi' | 'bank'>('upi');
  const [upiId, setUpiId] = useState('');
  const [accountHolder, setAccountHolder] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [ifscCode, setIfscCode] = useState('');
  const [wdSubmitting, setWdSubmitting] = useState(false);
  const [wdError, setWdError] = useState<string | null>(null);
  const [wdSuccessMsg, setWdSuccessMsg] = useState<string | null>(null);

  const [copiedType, setCopiedType] = useState<'upi' | 'bank' | 'ifsc' | null>(null);

  useEffect(() => {
    if (depositModalOpen) {
      setTab(depositModalInitialTab);
      setDepAmount(String(depositModalAmount || 1500));
      setWdAmount(String(systemConfig.minPayoutAmount || 500));
      setDepError(null);
      setWdError(null);
      setSubmittedUtr(null);
      setWdSuccessMsg(null);
    }
  }, [depositModalOpen, depositModalInitialTab, depositModalAmount, systemConfig.minPayoutAmount]);

  if (!depositModalOpen) return null;

  const companyUpi = systemConfig.companyUpiId || 'sandhyaherbs@sbi';
  const companyBankName = systemConfig.companyBankName || 'State Bank of India';
  const companyAccountName = systemConfig.companyAccountName || 'Sandhya Herbs Wellness Centre';
  const companyAccountNumber = systemConfig.companyAccountNumber || '394810294810';
  const companyIfsc = systemConfig.companyIfsc || 'SBIN0004128';
  const minDeposit = systemConfig.minDepositAmount ?? 100;
  const minPayout = systemConfig.minPayoutAmount ?? 500;
  const activationFee = Math.max(100, Math.round(systemConfig.idActivationFeeInr ?? 1500));

  const isAmountLocked = Boolean(
    depositModalLockAmount || (depositModalPurchaseLock && depositModalPurchaseLock.type !== 'custom'),
  );

  const lockedExactAmount = (() => {
    if (!isAmountLocked) return null;
    if (depositModalPurchaseLock?.type === 'starter_package') {
      const starterRow = catalog.find((c) => c.id === 'pkg-1500-starter');
      return Math.round(starterRow?.price ?? 1500);
    }
    if (depositModalPurchaseLock?.type === 'id_activation' && profile) {
      const shortfall = Math.round(activationFee - profile.walletBalance);
      return shortfall > 0 ? shortfall : Math.max(1, Math.round(depositModalAmount || activationFee));
    }
    if (depositModalPurchaseLock?.type === 'catalog_item') {
      const qty = Math.max(1, Math.round(depositModalPurchaseLock.quantity ?? 1));
      const catItem = catalog.find((c) => c.id === depositModalPurchaseLock.itemId);
      const jointPkg = jointCarePackages.find((p) => p.id === depositModalPurchaseLock.itemId);
      const unitPrice = catItem?.price ?? jointPkg?.priceInr;
      if (unitPrice && unitPrice > 0) {
        return Math.round(unitPrice * qty);
      }
    }
    return Math.max(1, Math.round(depositModalAmount || 1500));
  })();

  const effectiveDepAmount = lockedExactAmount !== null ? lockedExactAmount : Math.round(Number(depAmount) || 0);

  const handleCopy = async (text: string, type: 'upi' | 'bank' | 'ifsc', toastMsg: string) => {
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopiedType(type);
      showToast(toastMsg);
      window.setTimeout(() => setCopiedType(null), 2000);
    }
  };

  const handleProofUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      setProofImageUrl(dataUrl);
      showToast('Payment screenshot attached.');
    } catch (err) {
      setDepError(err instanceof Error ? err.message : 'Unable to attach image.');
    } finally {
      e.target.value = '';
    }
  };

  const handleDepositSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setDepError(null);
    setSubmittedUtr(null);
    const submitAmount = lockedExactAmount !== null ? lockedExactAmount : Math.round(Number(depAmount));
    if (lockedExactAmount !== null && submitAmount !== lockedExactAmount) {
      setDepError(`Exact ${formatINR(lockedExactAmount)} deposit is required (neither less nor more).`);
      return;
    }
    setDepSubmitting(true);
    try {
      const cleanUtr = utrNumber.trim().replace(/\s+/g, '').toUpperCase();
      const contextPrefix = depositModalContextLabel ? `[${depositModalContextLabel}] ` : '';
      const combinedNote = `${contextPrefix}${senderNote.trim()}`.trim().slice(0, 200);

      await requestDeposit({
        amount: submitAmount,
        paymentMode: depMode,
        utrNumber: cleanUtr,
        senderNote: combinedNote,
        proofImageUrl,
        purchaseLock: depositModalPurchaseLock || undefined,
      });
      setSubmittedUtr(cleanUtr);
      setUtrNumber('');
      setSenderNote('');
      setProofImageUrl('');
    } catch (err) {
      setDepError(err instanceof Error ? err.message : 'Unable to submit deposit UTR.');
    } finally {
      setDepSubmitting(false);
    }
  };

  const handleWithdrawSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setWdError(null);
    setWdSuccessMsg(null);
    setWdSubmitting(true);
    try {
      const reqAmount = Number(wdAmount);
      await requestWithdrawal({
        amount: reqAmount,
        payoutMethod,
        upiId,
        accountHolder,
        bankName,
        accountNumber,
        ifscCode,
      });
      setWdSuccessMsg(`Withdrawal request for ${formatINR(reqAmount)} sent to Admin for approval.`);
      setWdAmount(String(minPayout));
      setUpiId('');
      setAccountHolder('');
      setBankName('');
      setAccountNumber('');
      setIfscCode('');
    } catch (err) {
      setWdError(err instanceof Error ? err.message : 'Unable to submit withdrawal request.');
    } finally {
      setWdSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="package-deposit-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#071F10]/60 p-0 backdrop-blur-xs sm:items-center sm:p-4"
    >
      <div className="relative flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-[#C7D7C0] bg-[#FCFDFA] shadow-2xl sm:rounded-3xl">
        {/* Top Forest Green Header */}
        <div className="bg-sandhya-banner px-5 py-4 text-white">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <SandhyaBrandMark className="h-9 w-9 shrink-0" />
              <div className="min-w-0">
                <h2
                  id="package-deposit-modal-title"
                  className="truncate font-display text-base font-bold text-white"
                >
                  {tab === 'deposit' ? 'Package Deposit (QR & UTR)' : 'Income Withdrawal Request'}
                </h2>
                <p className="truncate text-[11px] text-[#FACC15]">
                  {depositModalContextLabel}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={closePackageDepositModal}
              aria-label="Close deposit & withdrawal modal"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#D1E3CC] hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Deposit vs Withdraw Tabs */}
          <div className="mt-3.5 grid grid-cols-2 gap-1.5 rounded-xl bg-[#072111] p-1">
            <button
              type="button"
              onClick={() => {
                setTab('deposit');
                setDepError(null);
              }}
              className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors ${
                tab === 'deposit'
                  ? 'bg-[#EAB308] text-[#0B311A]'
                  : 'text-[#DCEAD8] hover:text-white'
              }`}
            >
              <QrCode className="h-3.5 w-3.5" />
              Deposit (QR &amp; UTR)
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('withdraw');
                setWdError(null);
              }}
              className={`flex h-9 items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors ${
                tab === 'withdraw'
                  ? 'bg-[#EAB308] text-[#0B311A]'
                  : 'text-[#DCEAD8] hover:text-white'
              }`}
            >
              <ArrowUpRight className="h-3.5 w-3.5" />
              Withdraw Income
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {!authUser || !profile ? (
            <div className="rounded-2xl border border-[#C7D7C0] bg-[#F4F7F0] p-5 text-center space-y-3">
              <Wallet className="mx-auto h-8 w-8 text-[#145A1A]" />
              <p className="text-sm font-bold text-[#0F2417]">Sign Up / Sign In to Continue</p>
              <p className="text-xs text-[#43594A]">
                Create your partner account first so your ₹1,500 UTR deposit and wallet balance link directly to your Member ID.
              </p>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    closePackageDepositModal();
                    openAuthModal('signup');
                  }}
                  className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#145A1A] text-xs font-bold text-white"
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-[#FACC15]" />
                  {t(language, 'signUp')}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    closePackageDepositModal();
                    openAuthModal('signin');
                  }}
                  className="flex h-10 items-center justify-center rounded-xl border border-[#C7D7C0] bg-white text-xs font-bold text-[#145A1A]"
                >
                  {t(language, 'signIn')}
                </button>
              </div>
            </div>
          ) : tab === 'deposit' ? (
            <>
              {/* Step 1: Live Company QR + Copyable UPI & Bank */}
              <div className="rounded-2xl border border-[#145A1A]/25 bg-[#E9F0E4] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#145A1A]">
                    <QrCode className="h-4 w-4" />
                    Step 1: Scan QR or Copy UPI ID to Pay
                  </span>
                  <span className="rounded-md bg-[#145A1A] px-2 py-0.5 font-mono text-[10px] font-bold text-[#FACC15]">
                    {profile.memberCode}
                  </span>
                </div>

                <div className="flex flex-col items-center gap-3.5 sm:flex-row sm:items-center">
                  <DepositQrCard
                    upiId={companyUpi}
                    accountName={companyAccountName}
                    depositQrUrl={systemConfig.depositQrUrl}
                    amount={effectiveDepAmount}
                    size={136}
                    className="shrink-0"
                  />

                  <div className="w-full min-w-0 flex-1 space-y-2">
                    <div className="rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] p-2.5">
                      <span className="block text-[10px] font-bold uppercase tracking-wide text-[#43594A]">
                        Company UPI ID (Tap Copy)
                      </span>
                      <div className="mt-1 flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => handleCopy(companyUpi, 'upi', `UPI ID ${companyUpi} copied.`)}
                          className="min-w-0 truncate text-left font-mono text-xs font-bold text-[#0F2417] hover:text-[#145A1A]"
                        >
                          {companyUpi}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopy(companyUpi, 'upi', `UPI ID ${companyUpi} copied.`)}
                          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#145A1A] px-2.5 py-1.5 text-[11px] font-bold text-white hover:bg-[#0E4413]"
                        >
                          {copiedType === 'upi' ? (
                            <Check className="h-3 w-3 text-[#FACC15]" />
                          ) : (
                            <Copy className="h-3 w-3 text-[#FACC15]" />
                          )}
                          {copiedType === 'upi' ? 'Copied' : 'Copy UPI'}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1 text-[11px] text-[#2E4B38]">
                      <p className="truncate">
                        Bank: <strong className="text-[#0F2417]">{companyBankName}</strong> ({companyAccountName})
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 font-mono">
                        <span>
                          A/c: <strong className="text-[#0F2417]">{companyAccountNumber}</strong>
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy(companyAccountNumber, 'bank', 'Account number copied.')}
                          className="rounded border border-[#C7D7C0] bg-white px-1.5 py-0.5 text-[10px] font-bold text-[#14532D]"
                        >
                          {copiedType === 'bank' ? 'Copied' : 'Copy A/c'}
                        </button>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 font-mono">
                        <span>
                          IFSC: <strong className="text-[#0F2417]">{companyIfsc}</strong>
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy(companyIfsc, 'ifsc', 'IFSC code copied.')}
                          className="rounded border border-[#C7D7C0] bg-white px-1.5 py-0.5 text-[10px] font-bold text-[#14532D]"
                        >
                          {copiedType === 'ifsc' ? 'Copied' : 'Copy IFSC'}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Step 2: UTR Submission Form */}
              <form onSubmit={handleDepositSubmit} className="space-y-3">
                {isAmountLocked && lockedExactAmount !== null && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-[#145A1A]/35 bg-[#EBF4E4] px-3 py-2 text-[11.5px] font-semibold text-[#145A1A]">
                    <span className="inline-flex items-center gap-1.5">
                      <Lock className="h-3.5 w-3.5 shrink-0" />
                      Exact Amount Locked · न कम, न ज़्यादा
                    </span>
                    <span className="font-mono font-extrabold text-[#0F2417]">
                      {formatINR(lockedExactAmount)}
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="flex items-center gap-1 text-xs font-semibold text-[#2E4B38]">
                      <span>Deposit Amount (₹)</span>
                      {isAmountLocked && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-[#145A1A] px-1.5 py-0.5 text-[9px] font-bold text-[#FACC15]">
                          <Lock className="h-2.5 w-2.5" />
                          LOCKED
                        </span>
                      )}
                    </label>
                    <input
                      type="number"
                      min={isAmountLocked && lockedExactAmount !== null ? lockedExactAmount : minDeposit}
                      max={isAmountLocked && lockedExactAmount !== null ? lockedExactAmount : 500000}
                      value={lockedExactAmount !== null ? String(lockedExactAmount) : depAmount}
                      readOnly={isAmountLocked}
                      aria-readonly={isAmountLocked}
                      onChange={(e) => {
                        if (!isAmountLocked) setDepAmount(e.target.value);
                      }}
                      className={`mt-1 h-10 w-full rounded-xl border px-3 font-mono text-sm font-bold focus:outline-none ${
                        isAmountLocked
                          ? 'cursor-not-allowed border-[#145A1A]/45 bg-[#E9F0E4] text-[#145A1A]'
                          : 'border-[#C7D7C0] bg-[#F7FAF3] text-[#0F2417] focus:border-[#145A1A] focus:bg-white'
                      }`}
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#2E4B38]">
                      Payment Mode
                    </label>
                    <select
                      value={depMode}
                      onChange={(e) => setDepMode(e.target.value as DepositPaymentMode)}
                      className="mt-1 h-10 w-full rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] px-2.5 text-xs font-medium text-[#0F2417] focus:border-[#145A1A] focus:bg-white focus:outline-none"
                    >
                      <option value="upi">UPI (GPay / PhonePe / Paytm)</option>
                      <option value="imps">IMPS</option>
                      <option value="neft">NEFT</option>
                      <option value="bank">Bank Transfer</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#2E4B38]">
                    Step 2: Enter UTR / Transaction Ref Number <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    value={utrNumber}
                    onChange={(e) => setUtrNumber(e.target.value.toUpperCase())}
                    placeholder="e.g. 432819204812 (12-digit UTR number)"
                    className="mt-1 h-11 w-full rounded-xl border border-[#145A1A]/45 bg-[#F7FAF3] px-3.5 font-mono text-sm font-bold uppercase text-[#0F2417] focus:border-[#145A1A] focus:bg-white focus:outline-none"
                    required
                  />
                </div>

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <input
                    type="text"
                    value={senderNote}
                    onChange={(e) => setSenderNote(e.target.value)}
                    placeholder="Sender Name / UPI ID (Optional)"
                    className="h-10 w-full rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] px-3 text-xs focus:border-[#145A1A] focus:bg-white focus:outline-none"
                  />
                  <label className="inline-flex h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#C7D7C0] bg-[#ECF2E8] px-3 text-xs font-semibold text-[#145A1A] hover:bg-[#DCE7D6]">
                    <Upload className="h-3.5 w-3.5" />
                    {proofImageUrl ? 'Screenshot Attached' : 'Upload Payment Photo'}
                    <input type="file" accept="image/*" className="hidden" onChange={handleProofUpload} />
                  </label>
                </div>

                {depError && (
                  <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                    {depError}
                  </p>
                )}

                {submittedUtr && (
                  <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-950">
                    <div className="flex items-start gap-2">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                      <div>
                        <p className="font-bold">Deposit Request Sent to Admin!</p>
                        <p className="mt-0.5 text-[11px]">
                          UTR <span className="font-mono font-bold">{submittedUtr}</span> is pending Admin verification. Once Admin checks and approves it, your wallet balance updates automatically.
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={depSubmitting}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#145A1A] text-sm font-bold text-white hover:bg-[#0E4413] disabled:opacity-50 transition-colors"
                >
                  <ShieldCheck className="h-4 w-4 text-[#FACC15]" />
                  {depSubmitting ? 'Sending UTR to Admin...' : 'Submit Payment UTR to Admin'}
                </button>
              </form>

              {/* Recent Deposit Request Status */}
              {depositRequests.length > 0 && (
                <div className="border-t border-[#DCE6D6] pt-3">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-[#2E4B38]">
                    Your Recent Deposit Requests
                  </p>
                  <div className="mt-2 divide-y divide-[#DCE6D6] rounded-xl border border-[#C7D7C0] bg-[#F7FAF3]">
                    {depositRequests.slice(0, 3).map((dep) => (
                      <div key={dep.id} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                        <div className="min-w-0">
                          <p className="truncate font-mono font-bold text-[#0F2417]">
                            UTR: {dep.utrNumber}
                          </p>
                          <p className="truncate text-[10.5px] text-[#43594A]">
                            {dep.adminNote || 'Waiting for Admin UTR verification'}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-mono font-bold text-[#145A1A]">+{formatINR(dep.amount)}</p>
                          <span
                            className={`inline-block rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                              dep.status === 'approved'
                                ? 'bg-emerald-100 text-emerald-800'
                                : dep.status === 'rejected'
                                  ? 'bg-rose-100 text-rose-800'
                                  : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {dep.status === 'pending' ? 'Pending Admin' : dep.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            <>
              {/* Withdrawal Tab */}
              <div className="flex items-center justify-between rounded-2xl border border-[#C7D7C0] bg-[#E9F0E4] px-4 py-3 text-xs">
                <div>
                  <span className="block text-[10.5px] font-semibold text-[#43594A]">Available Wallet Balance</span>
                  <span className="font-mono text-lg font-extrabold text-[#0F2417] tabular-nums">
                    {formatINR(profile.walletBalance)}
                  </span>
                </div>
                <div className="text-right">
                  <span className="block text-[10.5px] font-semibold text-[#43594A]">Minimum Payout</span>
                  <span className="font-mono text-sm font-bold text-[#145A1A] tabular-nums">
                    {formatINR(minPayout)}
                  </span>
                </div>
              </div>

              {profile.status !== 'active' && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-950">
                  <p className="font-bold">Withdrawal Locked — Activate Your ID First</p>
                  <p className="mt-0.5 text-[11px] text-amber-900">
                    {profile.status === 'suspended'
                      ? 'Your Partner ID is currently suspended. Contact clinic support.'
                      : 'Your Partner ID is Pending Activation. Please activate your own ID first before requesting a withdrawal.'}
                  </p>
                </div>
              )}

              <form onSubmit={handleWithdrawSubmit} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-[#2E4B38]">
                    {t(language, 'payoutAmount')}
                  </label>
                  <input
                    type="number"
                    min={minPayout}
                    max={Math.max(profile.walletBalance, minPayout)}
                    value={wdAmount}
                    onChange={(e) => setWdAmount(e.target.value)}
                    className="mt-1 h-10 w-full rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] px-3 font-mono text-sm font-bold text-[#0F2417] focus:border-[#145A1A] focus:bg-white focus:outline-none"
                    required
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#2E4B38]">Receive Payout In</label>
                  <div className="mt-1 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPayoutMethod('upi')}
                      className={`h-10 rounded-xl border text-xs font-bold ${
                        payoutMethod === 'upi'
                          ? 'border-[#145A1A] bg-[#DCE7D6] text-[#145A1A]'
                          : 'border-[#C7D7C0] bg-white text-[#43594A]'
                      }`}
                    >
                      UPI ID
                    </button>
                    <button
                      type="button"
                      onClick={() => setPayoutMethod('bank')}
                      className={`h-10 rounded-xl border text-xs font-bold ${
                        payoutMethod === 'bank'
                          ? 'border-[#145A1A] bg-[#DCE7D6] text-[#145A1A]'
                          : 'border-[#C7D7C0] bg-white text-[#43594A]'
                      }`}
                    >
                      Bank Account (IMPS)
                    </button>
                  </div>
                </div>

                {payoutMethod === 'upi' ? (
                  <div>
                    <label className="block text-xs font-semibold text-[#2E4B38]">Your UPI ID</label>
                    <input
                      type="text"
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      placeholder="e.g. yourname@okaxis / 9876543210@ybl"
                      className="mt-1 h-10 w-full rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] px-3 text-sm focus:border-[#145A1A] focus:bg-white focus:outline-none"
                      required
                    />
                  </div>
                ) : (
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={accountHolder}
                      onChange={(e) => setAccountHolder(e.target.value)}
                      placeholder="Account Holder Full Name"
                      className="h-10 w-full rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] px-3 text-xs"
                      required
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="text"
                        value={bankName}
                        onChange={(e) => setBankName(e.target.value)}
                        placeholder="Bank Name"
                        className="h-10 w-full rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] px-3 text-xs"
                      />
                      <input
                        type="text"
                        value={ifscCode}
                        onChange={(e) => setIfscCode(e.target.value.toUpperCase())}
                        placeholder="IFSC Code"
                        className="h-10 w-full rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] px-3 font-mono text-xs uppercase"
                        required
                      />
                    </div>
                    <input
                      type="text"
                      value={accountNumber}
                      onChange={(e) => setAccountNumber(e.target.value)}
                      placeholder="Bank Account Number"
                      className="h-10 w-full rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] px-3 font-mono text-xs"
                      required
                    />
                  </div>
                )}

                {profile.walletBalance < minPayout && (
                  <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
                    Minimum wallet balance of {formatINR(minPayout)} is required to request a payout.
                  </p>
                )}

                {wdError && (
                  <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                    {wdError}
                  </p>
                )}

                {wdSuccessMsg && (
                  <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-950">
                    <p className="font-bold">{wdSuccessMsg}</p>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={wdSubmitting || profile.status !== 'active' || profile.walletBalance < minPayout}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#145A1A] text-sm font-bold text-white hover:bg-[#0E4413] disabled:opacity-50 transition-colors"
                >
                  <ArrowUpRight className="h-4 w-4 text-[#FACC15]" />
                  {profile.status !== 'active'
                    ? 'Activate Your ID to Withdraw'
                    : wdSubmitting
                      ? 'Sending Request to Admin...'
                      : 'Submit Withdrawal Request to Admin'}
                </button>
              </form>

              {withdrawalRequests.length > 0 && (
                <div className="border-t border-[#DCE6D6] pt-3">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-[#2E4B38]">
                    Your Recent Withdrawal Requests
                  </p>
                  <div className="mt-2 divide-y divide-[#DCE6D6] rounded-xl border border-[#C7D7C0] bg-[#F7FAF3]">
                    {withdrawalRequests.slice(0, 3).map((wd) => (
                      <div key={wd.id} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-[#0F2417]">
                            {wd.payoutMethod === 'upi' ? `UPI: ${wd.upiId}` : `Bank: ${wd.accountNumber}`}
                          </p>
                          <p className="truncate text-[10.5px] text-[#43594A]">
                            {wd.settlementRef ? `Ref: ${wd.settlementRef}` : wd.adminNote || 'Pending Admin payout'}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-mono font-bold text-amber-800">-{formatINR(wd.amount)}</p>
                          <span
                            className={`inline-block rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                              wd.status === 'approved'
                                ? 'bg-emerald-100 text-emerald-800'
                                : wd.status === 'rejected'
                                  ? 'bg-rose-100 text-rose-800'
                                  : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {wd.status === 'approved'
                              ? 'Paid'
                              : wd.status === 'rejected'
                                ? 'Refunded'
                                : 'Pending Admin'}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
