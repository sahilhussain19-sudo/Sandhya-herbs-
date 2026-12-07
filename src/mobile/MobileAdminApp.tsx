import React, { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Copy, Download, Image as ImageIcon, Pencil, QrCode, ShieldCheck, Trash2, Upload, XCircle } from 'lucide-react';
import { AdminFranchiseManager } from '../core/AdminFranchiseManager';
import { AdminSecurityManager } from '../core/AdminSecurityManager';
import { useApp } from '../core/AppContext';
import { copyToClipboard } from '../core/clipboard';
import { formatINR, t } from '../core/i18n';
import { compressImageFileToDataUrl } from '../core/imageUpload';
import { DepositQrCard } from '../core/DepositQrCard';
import { applyDirectUnlockRule, formatUnlockRequirementText } from '../core/mlmUnlockRules';
import { PRESET_GALLERY_IMAGES } from '../core/seedData';
import type { HeroSlide, MemberRank, MlmLevelTier, RankReward, UserRole } from '../core/types';

type MobileAdminTab = 'reports' | 'wallet' | 'hero' | 'catalog' | 'mlm' | 'ranks' | 'franchise' | 'rbac';

export const MobileAdminApp: React.FC = () => {
  const {
    isAdmin,
    canApprovePayments,
    canApproveWithdrawals,
    isStaffOrAdmin,
    language,
    monthlyReports,
    allMembers,
    allDeposits,
    allWithdrawals,
    genealogyNodes,
    catalog,
    heroSlides,
    mlmLevels,
    rankRewards,
    systemConfig,
    adminUpsertCatalogItem,
    adminToggleCatalogStock,
    adminDeleteCatalogItem,
    adminUpsertHeroSlide,
    adminDeleteHeroSlide,
    adminSaveMlmLevels,
    adminUpsertRankReward,
    adminDeleteRankReward,
    adminUpdateMemberRole,
    adminReviewDeposit,
    adminReviewWithdrawal,
    adminUpdateSystemConfig,
    showToast,
  } = useApp();

  const [tab, setTab] = useState<MobileAdminTab>(() => (isAdmin ? 'reports' : 'wallet'));

  useEffect(() => {
    if (!isAdmin && tab !== 'wallet') {
      setTab('wallet');
    }
  }, [isAdmin, tab]);

  // Global MLM, Deposit Account & 10-Level state
  const [directPct, setDirectPct] = useState(String(systemConfig.directRatePct));
  const [cashbackPct, setCashbackPct] = useState(String(systemConfig.clinicCashbackPct));
  const [minPayout, setMinPayout] = useState(String(systemConfig.minPayoutAmount));
  const [minDeposit, setMinDeposit] = useState(String(systemConfig.minDepositAmount ?? 100));
  const [idActivationFee, setIdActivationFee] = useState(String(systemConfig.idActivationFeeInr ?? 1500));
  const [companyUpiId, setCompanyUpiId] = useState(systemConfig.companyUpiId || 'sandhyaherbs@sbi');
  const [companyBankName, setCompanyBankName] = useState(systemConfig.companyBankName || 'State Bank of India');
  const [companyAccountName, setCompanyAccountName] = useState(
    systemConfig.companyAccountName || 'Sandhya Herbs Wellness Centre',
  );
  const [companyAccountNumber, setCompanyAccountNumber] = useState(
    systemConfig.companyAccountNumber || '394810294810',
  );
  const [companyIfsc, setCompanyIfsc] = useState(systemConfig.companyIfsc || 'SBIN0004128');
  const [depositQrUrl, setDepositQrUrl] = useState(systemConfig.depositQrUrl || '');
  const [levelDrafts, setLevelDrafts] = useState<MlmLevelTier[]>(mlmLevels);
  const [levelsSaving, setLevelsSaving] = useState(false);
  const [ruleFreeBase, setRuleFreeBase] = useState('1');
  const [ruleDirectsStep, setRuleDirectsStep] = useState('1');
  const [ruleLevelsStep, setRuleLevelsStep] = useState('1');

  // Per-row deposit / withdrawal review inputs
  const [depNotes, setDepNotes] = useState<Record<string, string>>({});
  const [wdRefs, setWdRefs] = useState<Record<string, string>>({});
  const [wdNotes, setWdNotes] = useState<Record<string, string>>({});
  const [previewProofUrl, setPreviewProofUrl] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Hero editor state
  const [editingSlideId, setEditingSlideId] = useState<string | null>(null);
  const [slideOrder, setSlideOrder] = useState('1');
  const [slideTitleEn, setSlideTitleEn] = useState('');
  const [slideTagEn, setSlideTagEn] = useState('Physiotherapy + Ayurveda');
  const [slideDescEn, setSlideDescEn] = useState('');
  const [slideCtaEn, setSlideCtaEn] = useState('Book Physiotherapy Session');
  const [slideImageUrl, setSlideImageUrl] = useState(PRESET_GALLERY_IMAGES[0].url);
  const [slideTarget, setSlideTarget] = useState<HeroSlide['filterTarget']>('service');
  const [slideActive, setSlideActive] = useState(true);
  const [slideSaving, setSlideSaving] = useState(false);

  // Product/Service editor state
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catTitle, setCatTitle] = useState('');
  const [catType, setCatType] = useState<'product' | 'service'>('product');
  const [catCategory, setCatCategory] = useState('Ayurvedic Formulation');
  const [catPrice, setCatPrice] = useState('1500');
  const [catCommission, setCatCommission] = useState('200');
  const [catImageUrl, setCatImageUrl] = useState(PRESET_GALLERY_IMAGES[4].url);
  const [catInStock, setCatInStock] = useState(true);
  const [catSaving, setCatSaving] = useState(false);

  // Rank reward editor state
  const [editingRankId, setEditingRankId] = useState<string | null>(null);
  const [rankOrder, setRankOrder] = useState('6');
  const [rankName, setRankName] = useState('');
  const [rankTeamSales, setRankTeamSales] = useState('50000');
  const [rankDirectRefs, setRankDirectRefs] = useState('5');
  const [rankRewardTitle, setRankRewardTitle] = useState('');
  const [rankBonusInr, setRankBonusInr] = useState('5000');
  const [rankSaving, setRankSaving] = useState(false);

  useEffect(() => {
    setLevelDrafts(mlmLevels);
  }, [mlmLevels]);

  useEffect(() => {
    setDirectPct(String(systemConfig.directRatePct));
    setCashbackPct(String(systemConfig.clinicCashbackPct));
    setMinPayout(String(systemConfig.minPayoutAmount));
    setMinDeposit(String(systemConfig.minDepositAmount ?? 100));
    setIdActivationFee(String(systemConfig.idActivationFeeInr ?? 1500));
    if (systemConfig.companyUpiId !== undefined) setCompanyUpiId(systemConfig.companyUpiId);
    if (systemConfig.companyBankName !== undefined) setCompanyBankName(systemConfig.companyBankName);
    if (systemConfig.companyAccountName !== undefined) setCompanyAccountName(systemConfig.companyAccountName);
    if (systemConfig.companyAccountNumber !== undefined) setCompanyAccountNumber(systemConfig.companyAccountNumber);
    if (systemConfig.companyIfsc !== undefined) setCompanyIfsc(systemConfig.companyIfsc);
    if (systemConfig.depositQrUrl !== undefined) setDepositQrUrl(systemConfig.depositQrUrl);
  }, [systemConfig]);

  const maxVal = useMemo(() => {
    let m = 100000;
    for (const r of monthlyReports) {
      m = Math.max(m, r.productRevenue + r.clinicRevenue);
    }
    return m;
  }, [monthlyReports]);

  if (!isStaffOrAdmin) {
    return (
      <div className="p-4 pt-8">
        <div className="rounded-3xl border border-[#C7D7C0] bg-[#F7FAF3] p-6 text-center">
          <ShieldCheck className="mx-auto h-8 w-8 text-[#5A7261]" />
          <h2 className="mt-2 text-base font-bold text-[#0F2417]">Admin Access Only</h2>
          <p className="mt-1 text-xs text-[#43594A]">
            Role-based access control restricts this screen to Clinic Therapists and Admins.
          </p>
        </div>
      </div>
    );
  }

  const exportCsv = () => {
    const header = 'Month,Label,ProductRevenue,ClinicRevenue,Commissions,Orders\n';
    const rows = monthlyReports
      .map(
        (r) =>
          `${r.monthKey},"${r.label}",${r.productRevenue},${r.clinicRevenue},${r.totalCommissionPaid},${r.ordersCount}`,
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sandhya-herbs-monthly-analytics.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleUploadImage = async (
    e: React.ChangeEvent<HTMLInputElement>,
    onResult: (url: string) => void,
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      onResult(dataUrl);
      showToast('Photo compressed and ready.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to process image.');
    } finally {
      e.target.value = '';
    }
  };

  const handleUpdateDepositQr = async (nextQrUrl: string) => {
    setDepositQrUrl(nextQrUrl);
    if (!isAdmin) return;
    await adminUpdateSystemConfig({
      directRatePct: Number(directPct),
      clinicCashbackPct: Number(cashbackPct),
      minPayoutAmount: Number(minPayout),
      minDepositAmount: Math.max(50, Number(minDeposit) || 100),
      idActivationFeeInr: Math.max(100, Math.round(Number(idActivationFee) || 1500)),
      companyUpiId: companyUpiId.trim(),
      companyBankName: companyBankName.trim(),
      companyAccountName: companyAccountName.trim(),
      companyAccountNumber: companyAccountNumber.trim(),
      companyIfsc: companyIfsc.trim().toUpperCase(),
      depositQrUrl: nextQrUrl.trim(),
    });
  };

  const handleSaveSlide = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!slideTitleEn.trim()) return;
    setSlideSaving(true);
    try {
      const id = editingSlideId || `slide-${Date.now()}`;
      const existing = heroSlides.find((s) => s.id === editingSlideId);
      await adminUpsertHeroSlide({
        id,
        order: Math.max(0, Number(slideOrder) || 1),
        imageUrl: slideImageUrl.trim() || PRESET_GALLERY_IMAGES[0].url,
        tagEn: slideTagEn.trim() || 'Sandhya Herbs Wellness',
        tagHi: existing?.tagHi || slideTagEn.trim(),
        tagHg: existing?.tagHg || slideTagEn.trim(),
        titleEn: slideTitleEn.trim(),
        titleHi: existing?.titleHi || slideTitleEn.trim(),
        titleHg: existing?.titleHg || slideTitleEn.trim(),
        descEn: slideDescEn.trim() || 'Physiotherapy & authentic herbal care.',
        descHi: existing?.descHi || slideDescEn.trim(),
        descHg: existing?.descHg || slideDescEn.trim(),
        ctaEn: slideCtaEn.trim() || 'Explore',
        ctaHi: existing?.ctaHi || slideCtaEn.trim(),
        ctaHg: existing?.ctaHg || slideCtaEn.trim(),
        filterTarget: slideTarget,
        active: slideActive,
      });
      setEditingSlideId(null);
      setSlideTitleEn('');
      setSlideDescEn('');
    } finally {
      setSlideSaving(false);
    }
  };

  const handleSaveCatalog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catTitle.trim()) return;
    setCatSaving(true);
    try {
      const id = editingCatId || `${catType === 'service' ? 'svc' : 'prd'}-${Date.now()}`;
      const commAmt = Math.max(0, Number(catCommission) || 0);
      await adminUpsertCatalogItem({
        id,
        type: catType,
        title: catTitle.trim(),
        subtitle: `${catCategory} · Direct Comm ₹${commAmt}`,
        category: catCategory.trim(),
        price: Math.max(1, Number(catPrice) || 100),
        directCommission: commAmt,
        durationMin: catType === 'service' ? 40 : 0,
        stock: 50,
        imageUrl: catImageUrl.trim() || PRESET_GALLERY_IMAGES[4].url,
        inStock: catInStock,
      });
      setEditingCatId(null);
      setCatTitle('');
      setCatInStock(true);
    } finally {
      setCatSaving(false);
    }
  };

  const handleSaveRank = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rankName.trim() || !rankRewardTitle.trim()) return;
    setRankSaving(true);
    try {
      const id = editingRankId || `rank-${Date.now()}`;
      await adminUpsertRankReward({
        id,
        order: Math.max(1, Number(rankOrder) || 1),
        rankName: rankName.trim(),
        minTeamSales: Math.max(0, Number(rankTeamSales) || 0),
        minDirectReferrals: Math.max(0, Number(rankDirectRefs) || 0),
        rewardTitle: rankRewardTitle.trim(),
        rewardTitleHi: rankRewardTitle.trim(),
        rewardBonusInr: Math.max(0, Number(rankBonusInr) || 0),
        active: true,
      });
      setEditingRankId(null);
      setRankName('');
      setRankRewardTitle('');
    } finally {
      setRankSaving(false);
    }
  };

  const pendingDeposits = allDeposits.filter((d) => d.status === 'pending');
  const pendingPayouts = allWithdrawals.filter((w) => w.status === 'pending');
  const pendingWalletCount =
    (canApprovePayments ? pendingDeposits.length : 0) +
    (canApproveWithdrawals ? pendingPayouts.length : 0);

  const handleReviewDep = async (id: string, decision: 'approved' | 'rejected') => {
    setBusyId(id);
    try {
      await adminReviewDeposit(id, decision, depNotes[id]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to review deposit.');
    } finally {
      setBusyId(null);
    }
  };

  const handleReviewWd = async (id: string, decision: 'approved' | 'rejected') => {
    setBusyId(id);
    try {
      await adminReviewWithdrawal(id, decision, wdRefs[id], wdNotes[id]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to process withdrawal.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4 px-4 pt-3 pb-24">
      {/* Scrollable Horizontal Admin Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto rounded-2xl bg-[#DCE7D6] p-1">
        {(isAdmin
          ? ([
              { id: 'reports', label: 'Reports' },
              { id: 'wallet', label: pendingWalletCount > 0 ? `Wallet (${pendingWalletCount})` : 'Wallet' },
              { id: 'hero', label: 'Hero' },
              { id: 'catalog', label: 'Products' },
              { id: 'mlm', label: 'MLM Levels' },
              { id: 'ranks', label: 'Rank Rewards' },
              { id: 'franchise', label: 'Franchise & Map' },
              { id: 'rbac', label: 'Admins & Members' },
            ] as const)
          : ([
              {
                id: 'wallet',
                label: pendingWalletCount > 0 ? `Approvals (${pendingWalletCount})` : 'Deposits & Payouts',
              },
            ] as const)
        ).map((item) => {
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`h-10 shrink-0 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap ${
                tab === item.id
                  ? 'bg-[#14532D] text-white shadow-xs'
                  : item.id === 'wallet' && pendingWalletCount > 0
                    ? 'bg-[#FEF3C7] text-[#92400E]'
                    : 'text-[#2E4B38]'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {tab === 'reports' && (
        <div className="space-y-3">
          {pendingWalletCount > 0 && (
            <div className="flex items-center justify-between gap-2 rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-xs text-amber-950">
              <span>
                <strong>{pendingDeposits.length}</strong> UTR deposits ·{' '}
                <strong>{pendingPayouts.length}</strong> withdrawals pending
              </span>
              <button
                type="button"
                onClick={() => setTab('wallet')}
                className="shrink-0 rounded-xl bg-[#14532D] px-3 py-1.5 text-[11px] font-bold text-white"
              >
                Review Now
              </button>
            </div>
          )}

          <div className="rounded-3xl border border-[#C7D7C0] bg-[#F7FAF3] p-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0F2417]">{t(language, 'monthlyAnalytics')}</h3>
              <button
                type="button"
                onClick={exportCsv}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#C7D7C0] bg-[#ECF2E8] px-3 text-xs font-semibold text-[#2E4B38]"
              >
                <Download className="h-3.5 w-3.5" />
                CSV
              </button>
            </div>

            <div className="mt-4 space-y-2.5">
              {monthlyReports.map((r) => {
                const totalRev = r.productRevenue + r.clinicRevenue;
                const widthPct = Math.round((totalRev / maxVal) * 100);
                return (
                  <div key={r.monthKey} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-semibold text-[#2E4B38]">{r.label}</span>
                      <span className="font-mono font-bold text-[#0F2417] tabular-nums">
                        {formatINR(totalRev)}
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#EDF3EA]">
                      <div style={{ width: `${widthPct}%` }} className="h-full rounded-full bg-[#14532D]" />
                    </div>
                    <p className="font-mono text-[10px] text-[#43594A]">
                      Orders: {r.ordersCount} · Commissions: {formatINR(r.totalCommissionPaid)}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {tab === 'wallet' && (
        <div className="space-y-4">
          {/* Admin Quick Deposit UPI QR & Account Control (Main Admin Only) */}
          {isAdmin && (
          <div className="rounded-3xl border border-[#C7D7C0] bg-[#F7FAF3] p-4 space-y-3">
            <div className="flex items-center gap-2 text-sm font-bold text-[#0F2417]">
              <QrCode className="h-4 w-4 text-[#14532D]" />
              <span>Company Deposit QR &amp; UPI Control</span>
            </div>

            <div className="flex items-center gap-3">
              <DepositQrCard
                upiId={companyUpiId}
                accountName={companyAccountName}
                depositQrUrl={depositQrUrl}
                size={88}
                className="shrink-0"
              />
              <div className="min-w-0 flex-1 space-y-2">
                <p className="text-[11px] text-[#43594A]">
                  Upload your custom QR image or leave blank to auto-generate a scannable QR for your UPI ID.
                </p>
                <div className="flex flex-wrap gap-2">
                  <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-[#C7D7C0] bg-[#ECF2E8] px-3 text-[11px] font-semibold text-[#14532D]">
                    <Upload className="h-3.5 w-3.5" />
                    {depositQrUrl ? 'Change QR' : 'Upload QR'}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleUploadImage(e, (url) => { void handleUpdateDepositQr(url); })}
                    />
                  </label>
                  {depositQrUrl && (
                    <button
                      type="button"
                      onClick={() => { void handleUpdateDepositQr(''); }}
                      className="h-9 rounded-xl border border-rose-200 bg-rose-50 px-2.5 text-[11px] font-semibold text-rose-700"
                    >
                      Reset Auto QR
                    </button>
                  )}
                </div>
              </div>
            </div>

            <input
              type="text"
              value={companyUpiId}
              onChange={(e) => setCompanyUpiId(e.target.value)}
              placeholder="Company UPI ID (e.g. sandhyaherbs@sbi)"
              className="h-10 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 font-mono text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={companyAccountNumber}
                onChange={(e) => setCompanyAccountNumber(e.target.value)}
                placeholder="Account Number"
                className="h-10 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 font-mono text-xs"
              />
              <input
                type="text"
                value={companyIfsc}
                onChange={(e) => setCompanyIfsc(e.target.value.toUpperCase())}
                placeholder="IFSC Code"
                className="h-10 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 font-mono text-xs uppercase"
              />
            </div>

            <button
              type="button"
              disabled={!isAdmin}
              onClick={() =>
                adminUpdateSystemConfig({
                  directRatePct: Number(directPct),
                  clinicCashbackPct: Number(cashbackPct),
                  minPayoutAmount: Number(minPayout),
                  minDepositAmount: Math.max(50, Number(minDeposit) || 100),
                  idActivationFeeInr: Math.max(100, Math.round(Number(idActivationFee) || 1500)),
                  companyUpiId: companyUpiId.trim(),
                  companyBankName: companyBankName.trim(),
                  companyAccountName: companyAccountName.trim(),
                  companyAccountNumber: companyAccountNumber.trim(),
                  companyIfsc: companyIfsc.trim().toUpperCase(),
                  depositQrUrl: depositQrUrl.trim(),
                })
              }
              className="h-10 w-full rounded-2xl bg-[#0B311A] text-xs font-semibold text-white disabled:opacity-50"
            >
              Save QR &amp; UPI Details
            </button>
          </div>
          )}

          {/* Deposit Requests (UTR Check) */}
          {canApprovePayments && (
          <div className="rounded-3xl border border-[#C7D7C0] bg-[#F7FAF3] p-4 space-y-3">
            <h3 className="text-sm font-bold text-[#0F2417]">
              Deposit UTR Requests ({pendingDeposits.length} Pending)
            </h3>
            {allDeposits.length === 0 ? (
              <p className="text-xs text-[#43594A]">No member deposit requests yet.</p>
            ) : (
              <div className="space-y-2.5">
                {allDeposits.map((dep) => {
                  const isOrderDeposit = Boolean(dep.senderNote?.includes('[OrderID:'));
                  return (
                  <div
                    key={dep.id}
                    className={`rounded-2xl border p-3.5 text-xs space-y-2 ${
                      dep.status === 'pending'
                        ? 'border-amber-300 bg-[#FFFDF4]'
                        : 'border-[#C7D7C0] bg-[#FCFDFA]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="font-bold text-[#0F2417]">
                            {dep.userName} ({dep.memberCode})
                          </p>
                          <span
                            className={`rounded px-1.5 py-0.5 text-[9.5px] font-bold ${
                              isOrderDeposit ? 'bg-[#14532D] text-[#FACC15]' : 'bg-[#DCE7D6] text-[#14532D]'
                            }`}
                          >
                            {isOrderDeposit ? 'Order UTR' : 'Wallet Deposit'}
                          </span>
                        </div>
                        <p className="text-[11px] text-[#43594A]">{dep.userEmail}</p>
                      </div>
                      <div className="text-right">
                        <p className="font-mono text-sm font-bold text-[#14532D]">{formatINR(dep.amount)}</p>
                        <span
                          className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                            dep.status === 'approved'
                              ? 'bg-emerald-100 text-emerald-800'
                              : dep.status === 'rejected'
                                ? 'bg-rose-100 text-rose-800'
                                : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {dep.status}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 rounded-xl bg-[#ECF2E8] px-3 py-2">
                      <div>
                        <span className="text-[10px] uppercase text-[#43594A]">UTR ({dep.paymentMode})</span>
                        <p className="font-mono text-xs font-bold text-[#0F2417]">{dep.utrNumber}</p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await copyToClipboard(dep.utrNumber);
                          showToast(`UTR ${dep.utrNumber} copied.`);
                        }}
                        className="inline-flex h-8 items-center gap-1 rounded-lg bg-white px-2.5 text-[11px] font-semibold text-[#14532D]"
                      >
                        <Copy className="h-3 w-3" /> Copy
                      </button>
                    </div>

                    {dep.proofImageUrl && (
                      <button
                        type="button"
                        onClick={() => setPreviewProofUrl(dep.proofImageUrl || null)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#C7D7C0] bg-white px-3 text-[11px] font-semibold text-[#14532D]"
                      >
                        <ImageIcon className="h-3.5 w-3.5" /> View Payment Screenshot
                      </button>
                    )}

                    {dep.status === 'pending' ? (
                      <div className="space-y-2 border-t border-[#DCE6D6] pt-2">
                        <input
                          type="text"
                          value={depNotes[dep.id] || ''}
                          onChange={(e) => setDepNotes((p) => ({ ...p, [dep.id]: e.target.value }))}
                          placeholder="Remark (e.g. UTR matched)"
                          className="h-10 w-full rounded-xl border border-[#C7D7C0] bg-white px-3 text-xs"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={!canApprovePayments || busyId === dep.id}
                            onClick={() => handleReviewDep(dep.id, 'approved')}
                            className="flex h-10 flex-1 items-center justify-center gap-1 rounded-xl bg-[#14532D] text-xs font-bold text-white"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                          </button>
                          <button
                            type="button"
                            disabled={!canApprovePayments || busyId === dep.id}
                            onClick={() => handleReviewDep(dep.id, 'rejected')}
                            className="flex h-10 items-center justify-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-bold text-rose-700"
                          >
                            <XCircle className="h-3.5 w-3.5" /> Reject
                          </button>
                        </div>
                      </div>
                    ) : (
                      dep.adminNote && <p className="text-[11px] text-[#43594A]">Note: {dep.adminNote}</p>
                    )}
                  </div>
                  );
                })}
              </div>
            )}
          </div>
          )}

          {/* Withdrawal Requests */}
          {canApproveWithdrawals && (
          <div className="rounded-3xl border border-[#C7D7C0] bg-[#F7FAF3] p-4 space-y-3">
            <h3 className="text-sm font-bold text-[#0F2417]">
              Income Withdrawal Requests ({pendingPayouts.length} Pending)
            </h3>
            {allWithdrawals.length === 0 ? (
              <p className="text-xs text-[#43594A]">No member withdrawal requests yet.</p>
            ) : (
              <div className="space-y-2.5">
                {allWithdrawals.map((wd) => {
                  const copyVal =
                    wd.payoutMethod === 'upi'
                      ? wd.upiId || ''
                      : `${wd.accountHolder || ''} | ${wd.accountNumber || ''} | ${wd.ifscCode || ''}`;
                  return (
                    <div
                      key={wd.id}
                      className={`rounded-2xl border p-3.5 text-xs space-y-2 ${
                        wd.status === 'pending'
                          ? 'border-amber-300 bg-[#FFFDF4]'
                          : 'border-[#C7D7C0] bg-[#FCFDFA]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-bold text-[#0F2417]">
                            {wd.userName} ({wd.memberCode})
                          </p>
                          <p className="text-[11px] text-[#43594A]">{wd.userEmail}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-mono text-sm font-bold text-amber-800">{formatINR(wd.amount)}</p>
                          <span
                            className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                              wd.status === 'approved'
                                ? 'bg-emerald-100 text-emerald-800'
                                : wd.status === 'rejected'
                                  ? 'bg-rose-100 text-rose-800'
                                  : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {wd.status === 'approved' ? 'Paid' : wd.status === 'rejected' ? 'Refunded' : 'Pending'}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-2 rounded-xl bg-[#ECF2E8] px-3 py-2">
                        <div className="min-w-0">
                          <span className="text-[10px] uppercase text-[#14532D]">{wd.payoutMethod}</span>
                          {wd.payoutMethod === 'upi' ? (
                            <p className="truncate font-mono text-xs font-bold text-[#0F2417]">{wd.upiId}</p>
                          ) : (
                            <p className="font-mono text-[11px] text-[#0F2417]">
                              {wd.accountHolder} · {wd.accountNumber} · {wd.ifscCode}
                            </p>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            await copyToClipboard(copyVal);
                            showToast('Payout account details copied.');
                          }}
                          className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg bg-white px-2.5 text-[11px] font-semibold text-[#14532D]"
                        >
                          <Copy className="h-3 w-3" /> Copy
                        </button>
                      </div>

                      {wd.status === 'pending' ? (
                        <div className="space-y-2 border-t border-[#DCE6D6] pt-2">
                          <input
                            type="text"
                            value={wdRefs[wd.id] || ''}
                            onChange={(e) => setWdRefs((p) => ({ ...p, [wd.id]: e.target.value }))}
                            placeholder="Payout UTR / Settlement Ref"
                            className="h-10 w-full rounded-xl border border-[#C7D7C0] bg-white px-3 font-mono text-xs"
                          />
                          <input
                            type="text"
                            value={wdNotes[wd.id] || ''}
                            onChange={(e) => setWdNotes((p) => ({ ...p, [wd.id]: e.target.value }))}
                            placeholder="Admin note / rejection reason"
                            className="h-10 w-full rounded-xl border border-[#C7D7C0] bg-white px-3 text-xs"
                          />
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={!canApproveWithdrawals || busyId === wd.id}
                              onClick={() => handleReviewWd(wd.id, 'approved')}
                              className="flex h-10 flex-1 items-center justify-center gap-1 rounded-xl bg-[#14532D] text-xs font-bold text-white"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" /> Approve &amp; Paid
                            </button>
                            <button
                              type="button"
                              disabled={!canApproveWithdrawals || busyId === wd.id}
                              onClick={() => handleReviewWd(wd.id, 'rejected')}
                              className="flex h-10 items-center justify-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-bold text-rose-700"
                            >
                              <XCircle className="h-3.5 w-3.5" /> Refund
                            </button>
                          </div>
                        </div>
                      ) : (
                        <p className="text-[11px] text-[#43594A]">
                          {wd.settlementRef ? `Ref: ${wd.settlementRef} · ` : ''}
                          {wd.adminNote}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          )}
        </div>
      )}

      {tab === 'hero' && (
        <div className="space-y-4">
          <form onSubmit={handleSaveSlide} className="rounded-3xl border border-[#C7D7C0] bg-[#F7FAF3] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0F2417]">
                {editingSlideId ? 'Edit Hero Slide' : 'Add Hero Slide'}
              </h3>
              {editingSlideId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingSlideId(null);
                    setSlideTitleEn('');
                    setSlideDescEn('');
                  }}
                  className="text-xs font-semibold text-[#14532D]"
                >
                  + New
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                value={slideOrder}
                onChange={(e) => setSlideOrder(e.target.value)}
                placeholder="Order"
                className="h-11 rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 font-mono text-xs"
              />
              <select
                value={slideTarget}
                onChange={(e) => setSlideTarget(e.target.value as HeroSlide['filterTarget'])}
                className="h-11 rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 text-xs"
              >
                <option value="service">Clinic Sessions</option>
                <option value="product">Products Shop</option>
                <option value="plan">10-Level Plan</option>
                <option value="tree">Genealogy Tree</option>
              </select>
            </div>

            <input
              type="text"
              value={slideTitleEn}
              onChange={(e) => setSlideTitleEn(e.target.value)}
              placeholder="Hero Headline Title"
              className="h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 text-xs"
              required
            />

            <input
              type="text"
              value={slideDescEn}
              onChange={(e) => setSlideDescEn(e.target.value)}
              placeholder="Hero Subtitle Description"
              className="h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 text-xs"
            />

            <input
              type="text"
              value={slideCtaEn}
              onChange={(e) => setSlideCtaEn(e.target.value)}
              placeholder="Button Text"
              className="h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 text-xs"
              required
            />

            <div className="flex items-center gap-3">
              <img
                src={slideImageUrl}
                alt="Hero preview"
                referrerPolicy="no-referrer"
                className="h-12 w-20 shrink-0 rounded-xl border border-[#C7D7C0] object-cover"
              />
              <label className="inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#C7D7C0] bg-[#ECF2E8] text-xs font-semibold text-[#14532D]">
                <Upload className="h-4 w-4" />
                Upload Hero Photo
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleUploadImage(e, setSlideImageUrl)}
                />
              </label>
            </div>

            <input
              type="text"
              value={slideImageUrl}
              onChange={(e) => setSlideImageUrl(e.target.value)}
              placeholder="Or paste Image URL"
              className="h-10 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 font-mono text-[11px]"
            />

            <button
              type="submit"
              disabled={!isAdmin || slideSaving}
              className="h-11 w-full rounded-2xl bg-[#14532D] text-xs font-bold text-white"
            >
              {slideSaving ? 'Saving...' : editingSlideId ? 'Update Hero Slide' : 'Publish Hero Slide'}
            </button>
          </form>

          <div className="rounded-3xl border border-[#C7D7C0] bg-[#F7FAF3] p-4 divide-y divide-[#DCE6D6]">
            {heroSlides.map((slide) => (
              <div key={slide.id} className="flex items-center justify-between gap-2 py-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <img
                    src={slide.imageUrl}
                    alt={slide.titleEn}
                    referrerPolicy="no-referrer"
                    className="h-11 w-16 shrink-0 rounded-lg border border-[#C7D7C0] object-cover"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-[#0F2417]">#{slide.order} · {slide.titleEn}</p>
                    <p className="truncate text-[10px] text-[#43594A]">{slide.ctaEn}</p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingSlideId(slide.id);
                      setSlideOrder(String(slide.order));
                      setSlideTitleEn(slide.titleEn);
                      setSlideTagEn(slide.tagEn);
                      setSlideDescEn(slide.descEn);
                      setSlideCtaEn(slide.ctaEn);
                      setSlideImageUrl(slide.imageUrl);
                      setSlideTarget(slide.filterTarget);
                      setSlideActive(slide.active);
                    }}
                    aria-label="Edit slide"
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#C7D7C0] bg-[#FCFDFA]"
                  >
                    <Pencil className="h-4 w-4 text-[#14532D]" />
                  </button>
                  <button
                    type="button"
                    disabled={!isAdmin || heroSlides.length <= 1}
                    onClick={() => adminDeleteHeroSlide(slide.id)}
                    aria-label="Delete slide"
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-700 disabled:opacity-40"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'catalog' && (
        <div className="space-y-4">
          <form onSubmit={handleSaveCatalog} className="rounded-3xl border border-[#C7D7C0] bg-[#F7FAF3] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0F2417]">
                {editingCatId ? 'Edit Product / Service' : 'Add Product with Image & Price'}
              </h3>
              {editingCatId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingCatId(null);
                    setCatTitle('');
                  }}
                  className="text-xs font-semibold text-[#14532D]"
                >
                  + Add New
                </button>
              )}
            </div>

            <input
              type="text"
              value={catTitle}
              onChange={(e) => setCatTitle(e.target.value)}
              placeholder="Product / Service Title"
              className="h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 text-xs"
              required
            />

            <div className="grid grid-cols-2 gap-2">
              <select
                value={catType}
                onChange={(e) => setCatType(e.target.value as 'product' | 'service')}
                className="h-11 rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 text-xs"
              >
                <option value="product">Product</option>
                <option value="service">Clinic Service</option>
              </select>
              <input
                type="text"
                value={catCategory}
                onChange={(e) => setCatCategory(e.target.value)}
                placeholder="Category"
                className="h-11 rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] text-[#43594A]">Price (₹)</label>
                <input
                  type="number"
                  value={catPrice}
                  onChange={(e) => setCatPrice(e.target.value)}
                  className="mt-0.5 h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 font-mono text-xs"
                  required
                />
              </div>
              <div>
                <label className="block text-[10px] text-[#43594A]">Direct Comm (₹)</label>
                <input
                  type="number"
                  value={catCommission}
                  onChange={(e) => setCatCommission(e.target.value)}
                  className="mt-0.5 h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 font-mono text-xs"
                  required
                />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <img
                src={catImageUrl}
                alt="Product preview"
                referrerPolicy="no-referrer"
                className="h-12 w-12 shrink-0 rounded-xl border border-[#C7D7C0] object-cover"
              />
              <label className="inline-flex h-11 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#C7D7C0] bg-[#ECF2E8] text-xs font-semibold text-[#14532D]">
                <Upload className="h-4 w-4" />
                Upload Product Photo
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => handleUploadImage(e, setCatImageUrl)}
                />
              </label>
            </div>

            <input
              type="text"
              value={catImageUrl}
              onChange={(e) => setCatImageUrl(e.target.value)}
              placeholder="Or paste Image URL"
              className="h-10 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 font-mono text-[11px]"
            />

            <label className="flex items-center gap-2 text-xs font-medium text-[#0F2417]">
              <input
                type="checkbox"
                checked={catInStock}
                onChange={(e) => setCatInStock(e.target.checked)}
                className="h-4 w-4 rounded accent-[#14532D]"
              />
              Live for sale on storefront (uncheck for Coming Soon)
            </label>

            <button
              type="submit"
              disabled={!isAdmin || catSaving}
              className="h-11 w-full rounded-2xl bg-[#14532D] text-xs font-bold text-white"
            >
              {catSaving ? 'Saving...' : editingCatId ? 'Update Product' : 'Save Product'}
            </button>
          </form>

          <div className="rounded-3xl border border-[#C7D7C0] bg-[#F7FAF3] p-4 divide-y divide-[#DCE6D6]">
            {catalog.map((item) => {
              const isLive = item.inStock && item.stock > 0;
              return (
              <div key={item.id} className="flex items-center justify-between gap-2 py-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    referrerPolicy="no-referrer"
                    className="h-11 w-11 shrink-0 rounded-lg border border-[#C7D7C0] object-cover"
                  />
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-[#0F2417]">{item.title}</p>
                    <p className="font-mono text-[11px] text-[#14532D]">
                      {formatINR(item.price)} · {isLive ? 'Live' : 'Coming Soon'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={!isAdmin}
                    onClick={() => adminToggleCatalogStock(item.id, !item.inStock)}
                    className={`h-10 rounded-xl border px-2.5 text-[11px] font-bold ${
                      isLive
                        ? 'border-amber-300 bg-amber-50 text-amber-900'
                        : 'border-[#14532D]/35 bg-[#EBF4E4] text-[#14532D]'
                    }`}
                  >
                    {isLive ? 'Pause' : 'Live'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingCatId(item.id);
                      setCatTitle(item.title);
                      setCatType(item.type);
                      setCatCategory(item.category);
                      setCatPrice(String(item.price));
                      setCatCommission(String(item.directCommission));
                      setCatImageUrl(item.imageUrl);
                      setCatInStock(item.inStock);
                    }}
                    aria-label="Edit item"
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#C7D7C0] bg-[#FCFDFA]"
                  >
                    <Pencil className="h-4 w-4 text-[#14532D]" />
                  </button>
                  <button
                    type="button"
                    disabled={!isAdmin}
                    onClick={() => adminDeleteCatalogItem(item.id)}
                    aria-label="Delete item"
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'mlm' && (
        <div className="space-y-4">
          <div className="rounded-3xl border border-[#C7D7C0] bg-[#F7FAF3] p-4 space-y-3">
            <h3 className="text-sm font-bold text-[#0F2417]">Global MLM &amp; Company Deposit Account</h3>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] text-[#43594A]">Direct %</label>
                <input
                  type="number"
                  value={directPct}
                  onChange={(e) => setDirectPct(e.target.value)}
                  className="mt-1 h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#ECF2E8] px-2.5 font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-[10px] text-[#43594A]">Cashback %</label>
                <input
                  type="number"
                  value={cashbackPct}
                  onChange={(e) => setCashbackPct(e.target.value)}
                  className="mt-1 h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#ECF2E8] px-2.5 font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-[10px] text-[#43594A]">Min Payout ₹</label>
                <input
                  type="number"
                  value={minPayout}
                  onChange={(e) => setMinPayout(e.target.value)}
                  className="mt-1 h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#ECF2E8] px-2.5 font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-[10px] text-[#43594A]">Min Deposit ₹</label>
                <input
                  type="number"
                  value={minDeposit}
                  onChange={(e) => setMinDeposit(e.target.value)}
                  className="mt-1 h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#ECF2E8] px-2.5 font-mono text-sm"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-[10px] font-semibold text-[#14532D]">
                  Wallet ID Active Fee ₹ (Self / Partner Activation)
                </label>
                <input
                  type="number"
                  min="100"
                  max="500000"
                  value={idActivationFee}
                  onChange={(e) => setIdActivationFee(e.target.value)}
                  className="mt-1 h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#ECF2E8] px-2.5 font-mono text-sm"
                />
              </div>
            </div>

            <div className="space-y-2 border-t border-[#DCE6D6] pt-2">
              <p className="text-[11px] font-bold text-[#14532D]">Company UPI / Bank (Shown on Deposit Screen)</p>
              <input
                type="text"
                value={companyUpiId}
                onChange={(e) => setCompanyUpiId(e.target.value)}
                placeholder="Company UPI ID"
                className="h-10 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 font-mono text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={companyBankName}
                  onChange={(e) => setCompanyBankName(e.target.value)}
                  placeholder="Bank Name"
                  className="h-10 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 text-xs"
                />
                <input
                  type="text"
                  value={companyAccountName}
                  onChange={(e) => setCompanyAccountName(e.target.value)}
                  placeholder="Account Holder"
                  className="h-10 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={companyAccountNumber}
                  onChange={(e) => setCompanyAccountNumber(e.target.value)}
                  placeholder="Account No."
                  className="h-10 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 font-mono text-xs"
                />
                <input
                  type="text"
                  value={companyIfsc}
                  onChange={(e) => setCompanyIfsc(e.target.value.toUpperCase())}
                  placeholder="IFSC Code"
                  className="h-10 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 font-mono text-xs uppercase"
                />
              </div>
              <div className="flex items-center gap-2.5">
                <DepositQrCard
                  upiId={companyUpiId}
                  accountName={companyAccountName}
                  depositQrUrl={depositQrUrl}
                  size={52}
                  className="!p-1 shrink-0"
                />
                <label className="inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#C7D7C0] bg-[#ECF2E8] text-xs font-semibold text-[#14532D]">
                  <Upload className="h-4 w-4" />
                  {depositQrUrl ? 'Change Custom QR' : 'Upload Custom QR'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleUploadImage(e, (url) => { void handleUpdateDepositQr(url); })}
                  />
                </label>
                {depositQrUrl && (
                  <button
                    type="button"
                    onClick={() => { void handleUpdateDepositQr(''); }}
                    className="h-10 rounded-xl border border-rose-200 bg-rose-50 px-2.5 text-[11px] font-semibold text-rose-700"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>

            <button
              type="button"
              disabled={!isAdmin}
              onClick={() =>
                adminUpdateSystemConfig({
                  directRatePct: Number(directPct),
                  clinicCashbackPct: Number(cashbackPct),
                  minPayoutAmount: Number(minPayout),
                  minDepositAmount: Math.max(50, Number(minDeposit) || 100),
                  idActivationFeeInr: Math.max(100, Math.round(Number(idActivationFee) || 1500)),
                  companyUpiId: companyUpiId.trim(),
                  companyBankName: companyBankName.trim(),
                  companyAccountName: companyAccountName.trim(),
                  companyAccountNumber: companyAccountNumber.trim(),
                  companyIfsc: companyIfsc.trim().toUpperCase(),
                  depositQrUrl: depositQrUrl.trim(),
                })
              }
              className="h-11 w-full rounded-2xl bg-[#0B311A] text-xs font-semibold text-white"
            >
              Save MLM &amp; Deposit Account Settings
            </button>
          </div>

          <div className="rounded-3xl border border-[#C7D7C0] bg-[#F7FAF3] p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#0F2417]">10-Level MLM Rates (%)</h3>
                <p className="text-[10.5px] text-[#43594A]">
                  Product/Clinic MLM only (separate from 5-Level Franchise).
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setTab('franchise')}
                  className="h-9 rounded-xl border border-[#C7D7C0] bg-[#ECF2E8] px-2.5 text-[11px] font-semibold text-[#14532D]"
                >
                  5-Level Franchise
                </button>
                <button
                  type="button"
                  disabled={!isAdmin || levelsSaving}
                  onClick={async () => {
                    setLevelsSaving(true);
                    try {
                      await adminSaveMlmLevels(levelDrafts);
                    } finally {
                      setLevelsSaving(false);
                    }
                  }}
                  className="h-9 rounded-xl bg-[#14532D] px-3 text-xs font-bold text-white"
                >
                  {levelsSaving ? 'Saving...' : 'Save Levels'}
                </button>
              </div>
            </div>

            {/* Mobile Direct -> Level Open Rule Builder */}
            <div className="rounded-2xl border border-[#C7D7C0] bg-[#EDF4E8] p-3 space-y-2.5">
              <div>
                <p className="text-xs font-bold text-[#0F2417]">
                  Direct → Level Open Rule
                </p>
                <p className="text-[10.5px] text-[#43594A]">
                  Set how many Direct referrals open Levels 1–10.
                </p>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[10px] font-semibold text-[#2E4B38]">0 Direct Open</label>
                  <input
                    type="number"
                    min="0"
                    max="10"
                    value={ruleFreeBase}
                    onChange={(e) => setRuleFreeBase(e.target.value)}
                    className="mt-0.5 h-9 w-full rounded-lg border border-[#C7D7C0] bg-white px-2 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-[#2E4B38]">Every Directs</label>
                  <input
                    type="number"
                    min="1"
                    max="50"
                    value={ruleDirectsStep}
                    onChange={(e) => setRuleDirectsStep(e.target.value)}
                    className="mt-0.5 h-9 w-full rounded-lg border border-[#C7D7C0] bg-white px-2 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-semibold text-[#2E4B38]">Opens Levels</label>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={ruleLevelsStep}
                    onChange={(e) => setRuleLevelsStep(e.target.value)}
                    className="mt-0.5 h-9 w-full rounded-lg border border-[#C7D7C0] bg-white px-2 font-mono text-xs"
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  disabled={!isAdmin}
                  onClick={() =>
                    setLevelDrafts((prev) =>
                      applyDirectUnlockRule(prev, {
                        freeBaseLevels: Number(ruleFreeBase) || 0,
                        directsPerStep: Math.max(1, Number(ruleDirectsStep) || 1),
                        levelsPerStep: Math.max(1, Number(ruleLevelsStep) || 1),
                      }),
                    )
                  }
                  className="h-8 rounded-lg bg-[#14532D] px-3 text-[11px] font-semibold text-white"
                >
                  Apply Rule
                </button>
                <button
                  type="button"
                  disabled={!isAdmin}
                  onClick={() => {
                    setRuleFreeBase('1');
                    setRuleDirectsStep('1');
                    setRuleLevelsStep('2');
                    setLevelDrafts((prev) =>
                      applyDirectUnlockRule(prev, {
                        freeBaseLevels: 1,
                        directsPerStep: 1,
                        levelsPerStep: 2,
                      }),
                    );
                  }}
                  className="h-8 rounded-lg border border-[#C7D7C0] bg-white px-2.5 text-[10.5px] font-semibold text-[#14532D]"
                >
                  1 Direct = 2 Levels
                </button>
                <button
                  type="button"
                  disabled={!isAdmin}
                  onClick={() => {
                    setRuleFreeBase('10');
                    setLevelDrafts((prev) =>
                      applyDirectUnlockRule(prev, {
                        freeBaseLevels: 10,
                        directsPerStep: 1,
                        levelsPerStep: 1,
                      }),
                    );
                  }}
                  className="h-8 rounded-lg border border-[#C7D7C0] bg-white px-2.5 text-[10.5px] font-semibold text-[#14532D]"
                >
                  All 10 Free
                </button>
              </div>
            </div>

            <div className="divide-y divide-[#DCE6D6]">
              {levelDrafts.map((lvl) => (
                <div key={lvl.level} className="flex items-end justify-between gap-2 py-2.5">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-[#14532D]">Level {lvl.level}</p>
                    <input
                      type="text"
                      value={lvl.tierLabel}
                      onChange={(e) =>
                        setLevelDrafts((prev) =>
                          prev.map((x) => (x.level === lvl.level ? { ...x, tierLabel: e.target.value } : x)),
                        )
                      }
                      className="mt-0.5 h-9 w-full rounded-lg border border-[#C7D7C0] bg-[#FCFDFA] px-2 text-[11px]"
                    />
                  </div>
                  <div className="w-16 shrink-0">
                    <label className="block text-[10px] text-[#43594A]">Rate %</label>
                    <input
                      type="number"
                      step="0.25"
                      value={lvl.commissionRatePct}
                      onChange={(e) =>
                        setLevelDrafts((prev) =>
                          prev.map((x) =>
                            x.level === lvl.level
                              ? { ...x, commissionRatePct: Number(e.target.value) }
                              : x,
                          ),
                        )
                      }
                      className="mt-0.5 h-9 w-full rounded-lg border border-[#C7D7C0] bg-[#FCFDFA] px-1.5 font-mono text-xs tabular-nums"
                    />
                  </div>
                  <div className="w-16 shrink-0">
                    <label className="block text-[10px] font-semibold text-[#14532D]">Directs</label>
                    <input
                      type="number"
                      min="0"
                      max="1000"
                      value={lvl.requiredDirects ?? 0}
                      onChange={(e) => {
                        const cleanReq = Math.max(0, Math.min(1000, Math.round(Number(e.target.value) || 0)));
                        const formatted = formatUnlockRequirementText(cleanReq);
                        setLevelDrafts((prev) =>
                          prev.map((x) =>
                            x.level === lvl.level
                              ? {
                                  ...x,
                                  requiredDirects: cleanReq,
                                  unlockRequirement: formatted.en,
                                  unlockRequirementHi: formatted.hi,
                                }
                              : x,
                          ),
                        );
                      }}
                      className="mt-0.5 h-9 w-full rounded-lg border border-[#C7D7C0] bg-white px-1.5 font-mono text-xs font-semibold text-[#14532D] tabular-nums"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-[#C7D7C0] bg-[#F7FAF3] p-4 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-[#0F2417]">Pending Deposits &amp; Payouts ({pendingWalletCount})</h3>
              <p className="text-[11px] text-[#43594A]">
                {pendingDeposits.length} UTR deposits · {pendingPayouts.length} withdrawals
              </p>
            </div>
            <button
              type="button"
              onClick={() => setTab('wallet')}
              className="h-10 rounded-xl bg-[#14532D] px-3.5 text-xs font-bold text-white"
            >
              Open Wallet
            </button>
          </div>
        </div>
      )}

      {tab === 'ranks' && (
        <div className="space-y-4">
          <form onSubmit={handleSaveRank} className="rounded-3xl border border-[#C7D7C0] bg-[#F7FAF3] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0F2417]">
                {editingRankId ? 'Edit Rank Reward' : 'Add Rank & Reward'}
              </h3>
              {editingRankId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingRankId(null);
                    setRankName('');
                    setRankRewardTitle('');
                  }}
                  className="text-xs font-semibold text-[#14532D]"
                >
                  + New
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                value={rankOrder}
                onChange={(e) => setRankOrder(e.target.value)}
                placeholder="Order"
                className="h-11 rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 font-mono text-xs"
              />
              <input
                type="text"
                value={rankName}
                onChange={(e) => setRankName(e.target.value)}
                placeholder="Rank Name (e.g. Gold)"
                className="h-11 rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 text-xs"
                required
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] text-[#43594A]">Team Sales Target ₹</label>
                <input
                  type="number"
                  value={rankTeamSales}
                  onChange={(e) => setRankTeamSales(e.target.value)}
                  className="mt-0.5 h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 font-mono text-xs"
                  required
                />
              </div>
              <div>
                <label className="block text-[10px] text-[#43594A]">Cash Bonus ₹</label>
                <input
                  type="number"
                  value={rankBonusInr}
                  onChange={(e) => setRankBonusInr(e.target.value)}
                  className="mt-0.5 h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 font-mono text-xs"
                  required
                />
              </div>
            </div>

            <input
              type="text"
              value={rankRewardTitle}
              onChange={(e) => setRankRewardTitle(e.target.value)}
              placeholder="Reward Title (e.g. ₹8,000 Cash + Wellness Kit)"
              className="h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 text-xs"
              required
            />

            <button
              type="submit"
              disabled={!isAdmin || rankSaving}
              className="h-11 w-full rounded-2xl bg-[#14532D] text-xs font-bold text-white"
            >
              {rankSaving ? 'Saving...' : editingRankId ? 'Update Rank Reward' : 'Save Rank Reward'}
            </button>
          </form>

          <div className="rounded-3xl border border-[#C7D7C0] bg-[#F7FAF3] p-4 divide-y divide-[#DCE6D6]">
            {rankRewards.map((rk) => (
              <div key={rk.id} className="flex items-center justify-between gap-2 py-3">
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#14532D]">
                    #{rk.order} · {rk.rankName} ({formatINR(rk.minTeamSales)})
                  </p>
                  <p className="truncate text-[11px] text-[#0F2417]">{rk.rewardTitle}</p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingRankId(rk.id);
                      setRankOrder(String(rk.order));
                      setRankName(rk.rankName);
                      setRankTeamSales(String(rk.minTeamSales));
                      setRankDirectRefs(String(rk.minDirectReferrals));
                      setRankRewardTitle(rk.rewardTitle);
                      setRankBonusInr(String(rk.rewardBonusInr));
                    }}
                    aria-label="Edit rank"
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#C7D7C0] bg-[#FCFDFA]"
                  >
                    <Pencil className="h-4 w-4 text-[#14532D]" />
                  </button>
                  <button
                    type="button"
                    disabled={!isAdmin || rankRewards.length <= 1}
                    onClick={() => adminDeleteRankReward(rk.id)}
                    aria-label="Delete rank"
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-700 disabled:opacity-40"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'franchise' && <AdminFranchiseManager />}

      {tab === 'rbac' && isAdmin && (
        <div className="space-y-4">
          <AdminSecurityManager />

          <div className="space-y-2.5">
            {(allMembers.length > 0
              ? allMembers
              : genealogyNodes.map((n) => ({
                  uid: n.uid,
                  displayName: n.displayName,
                  memberCode: n.memberCode,
                  rank: n.rank,
                  role: 'member' as UserRole,
                  status: n.status,
                }))
            ).map((m) => (
              <div
                key={m.uid}
                className="flex items-center justify-between gap-2 rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] p-3.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[#0F2417]">{m.displayName}</p>
                  <p className="font-mono text-xs text-[#14532D]">
                    {m.memberCode} · {m.rank}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <select
                    disabled={!isAdmin || allMembers.length === 0}
                    value={m.rank}
                    onChange={(e) =>
                      adminUpdateMemberRole(m.uid, m.role, m.status, e.target.value as MemberRank)
                    }
                    className="h-10 rounded-xl border border-[#C7D7C0] bg-[#ECF2E8] px-2 text-xs font-medium text-[#0F2417]"
                  >
                    {(['Associate', 'Silver', 'Gold', 'Platinum', 'Diamond'] as MemberRank[]).map((rk) => (
                      <option key={rk} value={rk}>
                        {rk}
                      </option>
                    ))}
                  </select>
                  <select
                    disabled={!isAdmin || allMembers.length === 0}
                    value={m.role}
                    onChange={(e) =>
                      adminUpdateMemberRole(m.uid, e.target.value as UserRole, m.status, m.rank)
                    }
                    className="h-10 rounded-xl border border-[#C7D7C0] bg-[#ECF2E8] px-2 text-xs font-medium text-[#0F2417]"
                  >
                    <option value="member">member</option>
                    <option value="therapist">therapist</option>
                    <option value="sub_admin" disabled>sub_admin (above)</option>
                    <option value="admin">admin</option>
                  </select>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {previewProofUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setPreviewProofUrl(null)}
        >
          <div
            className="max-h-[85vh] w-full max-w-md overflow-hidden rounded-2xl bg-white p-3 space-y-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-1">
              <p className="text-xs font-bold text-[#0F2417]">Payment Screenshot Proof</p>
              <button
                type="button"
                onClick={() => setPreviewProofUrl(null)}
                className="rounded-lg bg-[#ECF2E8] px-3 py-1 text-xs font-semibold text-[#14532D]"
              >
                Close
              </button>
            </div>
            <img
              src={previewProofUrl}
              alt="Payment proof"
              className="max-h-[70vh] w-full rounded-xl object-contain bg-slate-100"
            />
          </div>
        </div>
      )}
    </div>
  );
};
