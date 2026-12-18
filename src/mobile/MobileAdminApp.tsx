import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Eye,
  Image as ImageIcon,
  Pencil,
  QrCode,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import {
  AdminDeleteMemberModal,
  type AdminDeletableMemberPreview,
} from '../core/AdminDeleteMemberModal';
import { AdminFranchiseManager } from '../core/AdminFranchiseManager';
import { AdminMemberInspectorModal } from '../core/AdminMemberInspectorModal';
import { AdminSecurityManager } from '../core/AdminSecurityManager';
import { useApp } from '../core/AppContext';
import { copyToClipboard } from '../core/clipboard';
import { formatINR, t } from '../core/i18n';
import { compressImageFileToDataUrl } from '../core/imageUpload';
import { DepositQrCard } from '../core/DepositQrCard';
import { applyDirectUnlockRule, countMemberDirects, formatUnlockRequirementText } from '../core/mlmUnlockRules';
import { PRESET_GALLERY_IMAGES } from '../core/seedData';
import type { JointCarePlanPackage } from '../core/jointCarePackages';
import type { HeroSlide, MemberRank, MlmLevelTier, RankReward, UserRole } from '../core/types';

type MobileAdminTab = 'reports' | 'wallet' | 'hero' | 'catalog' | 'packages' | 'mlm' | 'ranks' | 'franchise' | 'rbac';

export const MobileAdminApp: React.FC = () => {
  const {
    profile,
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
    jointCarePackages,
    heroSlides,
    mlmLevels,
    rankRewards,
    systemConfig,
    adminUpsertCatalogItem,
    adminToggleCatalogStock,
    adminDeleteCatalogItem,
    adminUpsertPackage,
    adminTogglePackageActive,
    adminDeletePackage,
    adminUpsertHeroSlide,
    adminDeleteHeroSlide,
    adminSaveMlmLevels,
    adminUpsertRankReward,
    adminToggleRankRewardActive,
    adminDeleteRankReward,
    adminUpdateMemberRole,
    adminReviewDeposit,
    adminReviewWithdrawal,
    adminUpdateSystemConfig,
    refreshAdminDashboard,
    refreshWorkspace,
    showToast,
  } = useApp();

  const [tab, setTab] = useState<MobileAdminTab>(() => (isAdmin ? 'reports' : 'wallet'));
  const [refreshingAdmin, setRefreshingAdmin] = useState(false);

  const handleRefreshAdmin = async (silent = false) => {
    setRefreshingAdmin(true);
    try {
      const [ok] = await Promise.all([
        refreshAdminDashboard(undefined, { notifyOnError: !silent }),
        refreshWorkspace(),
      ]);
      if (ok && !silent) {
        showToast('Admin requests synced.');
      }
    } finally {
      setRefreshingAdmin(false);
    }
  };

  useEffect(() => {
    if (!isAdmin && tab !== 'wallet') {
      setTab('wallet');
    }
  }, [isAdmin, tab]);

  useEffect(() => {
    if (tab === 'wallet') {
      void refreshAdminDashboard();
    }
  }, [tab, refreshAdminDashboard]);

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
  const [cfgDirty, setCfgDirty] = useState(false);
  const [cfgSaving, setCfgSaving] = useState(false);
  const [cfgError, setCfgError] = useState<string | null>(null);
  const [levelDrafts, setLevelDrafts] = useState<MlmLevelTier[]>(mlmLevels);
  const [levelsDirty, setLevelsDirty] = useState(false);
  const [levelsSaving, setLevelsSaving] = useState(false);
  const [levelsError, setLevelsError] = useState<string | null>(null);
  const [ruleFreeBase, setRuleFreeBase] = useState('1');
  const [ruleDirectsStep, setRuleDirectsStep] = useState('1');
  const [ruleLevelsStep, setRuleLevelsStep] = useState('1');

  // Per-row deposit / withdrawal review inputs & compact filters
  const [depNotes, setDepNotes] = useState<Record<string, string>>({});
  const [wdRefs, setWdRefs] = useState<Record<string, string>>({});
  const [wdNotes, setWdNotes] = useState<Record<string, string>>({});
  const [previewProofUrl, setPreviewProofUrl] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [depStatusFilter, setDepStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [depSearch, setDepSearch] = useState('');
  const [expandedDepId, setExpandedDepId] = useState<string | null>(null);
  const [wdStatusFilter, setWdStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [wdSearch, setWdSearch] = useState('');
  const [expandedWdId, setExpandedWdId] = useState<string | null>(null);
  const [memberSearch, setMemberSearch] = useState('');
  const [inspectMemberUid, setInspectMemberUid] = useState<string | null>(null);
  const [deleteMemberTarget, setDeleteMemberTarget] = useState<AdminDeletableMemberPreview | null>(null);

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

  // Treatment / Wellness Package editor state
  const [editingPkgId, setEditingPkgId] = useState<string | null>(null);
  const [pkgOrder, setPkgOrder] = useState('8');
  const [pkgName, setPkgName] = useState('');
  const [pkgIncludes, setPkgIncludes] = useState('');
  const [pkgKitsCount, setPkgKitsCount] = useState('1');
  const [pkgSessionsCount, setPkgSessionsCount] = useState('0');
  const [pkgKitLasts, setPkgKitLasts] = useState('1 month');
  const [pkgPriceInr, setPkgPriceInr] = useState('1499');
  const [pkgHighlight, setPkgHighlight] = useState<'none' | 'recommended' | 'complete'>('none');
  const [pkgActive, setPkgActive] = useState(true);
  const [pkgSaving, setPkgSaving] = useState(false);

  // Rank reward editor state
  const [editingRankId, setEditingRankId] = useState<string | null>(null);
  const [rankOrder, setRankOrder] = useState('9');
  const [rankLevelLabel, setRankLevelLabel] = useState('Level 11');
  const [rankName, setRankName] = useState('');
  const [rankTeamSales, setRankTeamSales] = useState('0');
  const [rankDirectRefs, setRankDirectRefs] = useState('0');
  const [rankRewardTitle, setRankRewardTitle] = useState('');
  const [rankBonusInr, setRankBonusInr] = useState('2000');
  const [rankAllowanceMonths, setRankAllowanceMonths] = useState('6');
  const [rankRoyaltyPct, setRankRoyaltyPct] = useState('0');
  const [rankActive, setRankActive] = useState(true);
  const [rankSaving, setRankSaving] = useState(false);
  const [rankError, setRankError] = useState<string | null>(null);

  const memberRankOptions = useMemo(() => {
    const base = ['Associate', ...rankRewards.map((r) => r.rankName)];
    return Array.from(new Set(base.filter(Boolean)));
  }, [rankRewards]);

  useEffect(() => {
    if (!levelsDirty) {
      setLevelDrafts(mlmLevels);
    }
  }, [mlmLevels, levelsDirty]);

  useEffect(() => {
    if (cfgDirty) return;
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
  }, [systemConfig, cfgDirty]);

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

  const handleSaveSystemConfig = async (overrideQrUrl?: string) => {
    if (!isAdmin) return;
    setCfgSaving(true);
    setCfgError(null);
    try {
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
        depositQrUrl: (overrideQrUrl !== undefined ? overrideQrUrl : depositQrUrl).trim(),
      });
      setCfgDirty(false);
    } catch (err) {
      if (overrideQrUrl !== undefined) {
        setDepositQrUrl(systemConfig.depositQrUrl || '');
      }
      const msg = err instanceof Error ? err.message : 'Unable to save system settings.';
      setCfgError(msg);
      showToast(msg);
    } finally {
      setCfgSaving(false);
    }
  };

  const handleUpdateDepositQr = async (nextQrUrl: string) => {
    if (!isAdmin) return;
    setDepositQrUrl(nextQrUrl);
    await handleSaveSystemConfig(nextQrUrl);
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

  const resetPackageForm = () => {
    setEditingPkgId(null);
    setPkgOrder(String(jointCarePackages.length + 1));
    setPkgName('');
    setPkgIncludes('');
    setPkgKitsCount('1');
    setPkgSessionsCount('0');
    setPkgKitLasts('1 month');
    setPkgPriceInr('1499');
    setPkgHighlight('none');
    setPkgActive(true);
  };

  const startEditPackage = (pkg: JointCarePlanPackage) => {
    setEditingPkgId(pkg.id);
    setPkgOrder(String(pkg.order ?? 1));
    setPkgName(pkg.name);
    setPkgIncludes(pkg.includes);
    setPkgKitsCount(String(pkg.kitsCount));
    setPkgSessionsCount(String(pkg.sessionsCount));
    setPkgKitLasts(pkg.kitLasts);
    setPkgPriceInr(String(pkg.priceInr));
    setPkgHighlight(pkg.highlight || 'none');
    setPkgActive(pkg.active);
  };

  const handleSavePackage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pkgName.trim() || !pkgIncludes.trim()) return;
    setPkgSaving(true);
    try {
      const id = editingPkgId || `pkg-joint-${Date.now()}`;
      await adminUpsertPackage({
        id,
        order: Math.max(1, Math.round(Number(pkgOrder) || jointCarePackages.length + 1)),
        name: pkgName.trim(),
        includes: pkgIncludes.trim(),
        shortIncludes: pkgIncludes.trim(),
        kitsCount: Math.max(0, Math.round(Number(pkgKitsCount) || 0)),
        sessionsCount: Math.max(0, Math.round(Number(pkgSessionsCount) || 0)),
        kitLasts: pkgKitLasts.trim() || '1 month',
        priceInr: Math.max(1, Math.round(Number(pkgPriceInr) || 1499)),
        highlight: pkgHighlight === 'none' ? null : pkgHighlight,
        active: pkgActive,
      });
      resetPackageForm();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save package.');
    } finally {
      setPkgSaving(false);
    }
  };

  const resetRankForm = () => {
    setEditingRankId(null);
    const nextOrder = rankRewards.length + 1;
    setRankOrder(String(nextOrder));
    setRankLevelLabel(`Level ${nextOrder + 2}`);
    setRankName('');
    setRankTeamSales('0');
    setRankDirectRefs('0');
    setRankRewardTitle('');
    setRankBonusInr('2000');
    setRankAllowanceMonths('6');
    setRankRoyaltyPct('0');
    setRankActive(true);
    setRankError(null);
  };

  const handleSaveRank = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rankName.trim()) return;
    setRankSaving(true);
    setRankError(null);
    try {
      const id = editingRankId || `rank-${Date.now()}`;
      const allowance = Math.max(0, Math.round(Number(rankBonusInr) || 0));
      const months = Math.max(1, Math.round(Number(rankAllowanceMonths) || 6));
      const royalty = Math.max(0, Math.round((Number(rankRoyaltyPct) || 0) * 100) / 100);
      const levelLbl = rankLevelLabel.trim() || `Level ${Math.max(1, Number(rankOrder) || 1)}`;
      const fallbackTitle =
        royalty > 0
          ? `Monthly allowance ₹${allowance.toLocaleString('en-IN')} (for ${months} months) + ${royalty}% Company Turnover Royalty`
          : `Monthly allowance ₹${allowance.toLocaleString('en-IN')} (for ${months} months)`;
      const note = rankRewardTitle.trim() || fallbackTitle;

      await adminUpsertRankReward({
        id,
        order: Math.max(1, Math.round(Number(rankOrder) || 1)),
        levelLabel: levelLbl,
        rankName: rankName.trim(),
        minTeamSales: Math.max(0, Math.round(Number(rankTeamSales) || 0)),
        minDirectReferrals: Math.max(0, Math.round(Number(rankDirectRefs) || 0)),
        rewardTitle: note,
        rewardTitleHi: note,
        rewardBonusInr: allowance,
        allowanceMonths: months,
        royaltyPct: royalty,
        active: rankActive,
      });
      resetRankForm();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to save rank reward.';
      setRankError(msg);
      showToast(msg);
    } finally {
      setRankSaving(false);
    }
  };

  const pendingDeposits = allDeposits.filter((d) => d.status === 'pending');
  const pendingPayouts = allWithdrawals.filter((w) => w.status === 'pending');
  const pendingWalletCount =
    (canApprovePayments ? pendingDeposits.length : 0) +
    (canApproveWithdrawals ? pendingPayouts.length : 0);

  const filteredDeposits = useMemo(() => {
    const q = depSearch.trim().toLowerCase();
    return [...allDeposits]
      .filter((d) => (depStatusFilter === 'all' ? true : d.status === depStatusFilter))
      .filter((d) => {
        if (!q) return true;
        return (
          d.userName.toLowerCase().includes(q) ||
          d.memberCode.toLowerCase().includes(q) ||
          d.utrNumber.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.status === 'pending' && b.status !== 'pending') return -1;
        if (a.status !== 'pending' && b.status === 'pending') return 1;
        return 0;
      });
  }, [allDeposits, depSearch, depStatusFilter]);

  const filteredWithdrawals = useMemo(() => {
    const q = wdSearch.trim().toLowerCase();
    return [...allWithdrawals]
      .filter((w) => (wdStatusFilter === 'all' ? true : w.status === wdStatusFilter))
      .filter((w) => {
        if (!q) return true;
        return (
          w.userName.toLowerCase().includes(q) ||
          w.memberCode.toLowerCase().includes(q) ||
          (w.upiId || '').toLowerCase().includes(q) ||
          (w.accountNumber || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.status === 'pending' && b.status !== 'pending') return -1;
        if (a.status !== 'pending' && b.status === 'pending') return 1;
        return 0;
      });
  }, [allWithdrawals, wdSearch, wdStatusFilter]);

  const filteredMembers = useMemo(() => {
    const list =
      allMembers.length > 0
        ? allMembers
        : genealogyNodes.map((n) => ({
            uid: n.uid,
            displayName: n.displayName,
            phone: '',
            email: 'network-node',
            memberCode: n.memberCode,
            sponsorCode: '',
            walletBalance: 0,
            rank: n.rank,
            role: 'member' as UserRole,
            status: n.status,
          }));
    const q = memberSearch.trim().toLowerCase();
    if (!q) return list;
    return list.filter(
      (m) =>
        m.displayName.toLowerCase().includes(q) ||
        m.memberCode.toLowerCase().includes(q) ||
        (m.phone || '').toLowerCase().includes(q) ||
        (m.email || '').toLowerCase().includes(q),
    );
  }, [allMembers, genealogyNodes, memberSearch]);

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
      {/* Scrollable Horizontal Admin Tabs + Live Sync Button */}
      <div className="flex items-center gap-2">
        <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto rounded-2xl bg-[#DCE7D6] p-1">
          {(isAdmin
            ? ([
                { id: 'reports', label: 'Reports' },
                { id: 'wallet', label: pendingWalletCount > 0 ? `Wallet (${pendingWalletCount})` : 'Wallet' },
                { id: 'hero', label: 'Hero' },
                { id: 'catalog', label: 'Products' },
                { id: 'packages', label: 'Packages' },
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
        <button
          type="button"
          disabled={refreshingAdmin}
          onClick={() => void handleRefreshAdmin(false)}
          aria-label="Refresh Admin Requests"
          className="inline-flex h-11 shrink-0 items-center gap-1 rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] px-3 text-xs font-semibold text-[#14532D] active:scale-[0.97] disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshingAdmin ? 'animate-spin' : ''}`} />
          Sync
        </button>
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
              onChange={(e) => {
                setCfgDirty(true);
                setCfgError(null);
                setCompanyUpiId(e.target.value);
              }}
              placeholder="Company UPI ID (e.g. sandhyaherbs@sbi)"
              className="h-10 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 font-mono text-xs"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={companyAccountNumber}
                onChange={(e) => {
                  setCfgDirty(true);
                  setCfgError(null);
                  setCompanyAccountNumber(e.target.value);
                }}
                placeholder="Account Number"
                className="h-10 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 font-mono text-xs"
              />
              <input
                type="text"
                value={companyIfsc}
                onChange={(e) => {
                  setCfgDirty(true);
                  setCfgError(null);
                  setCompanyIfsc(e.target.value.toUpperCase());
                }}
                placeholder="IFSC Code"
                className="h-10 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 font-mono text-xs uppercase"
              />
            </div>

            {cfgError && (
              <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-medium text-rose-700">
                {cfgError}
              </p>
            )}

            <button
              type="button"
              disabled={!isAdmin || cfgSaving}
              onClick={() => {
                void handleSaveSystemConfig();
              }}
              className="h-10 w-full rounded-2xl bg-[#0B311A] text-xs font-semibold text-white disabled:opacity-50"
            >
              {cfgSaving ? 'Saving...' : cfgDirty ? 'Save QR & UPI Details *' : 'Save QR & UPI Details'}
            </button>
          </div>
          )}

          {/* Deposit Requests — Compact Scrollable List */}
          {canApprovePayments && (
          <div className="rounded-3xl border border-[#C7D7C0] bg-[#F7FAF3] p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#0F2417]">
                Deposit UTR List ({pendingDeposits.length} Pending)
              </h3>
              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] font-semibold text-[#14532D]">
                  {allDeposits.length} Total
                </span>
                <button
                  type="button"
                  disabled={refreshingAdmin}
                  onClick={() => void handleRefreshAdmin(false)}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#C7D7C0] bg-white px-2 py-1 text-[10.5px] font-semibold text-[#14532D] disabled:opacity-50"
                >
                  <RefreshCw className={`h-3 w-3 ${refreshingAdmin ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              </div>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5A7261]" />
              <input
                type="text"
                value={depSearch}
                onChange={(e) => setDepSearch(e.target.value)}
                placeholder="Search name, Partner ID or UTR..."
                className="h-9 w-full rounded-xl border border-[#C7D7C0] bg-white pl-8 pr-3 text-xs"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto">
              {(['all', 'pending', 'approved', 'rejected'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setDepStatusFilter(st)}
                  className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-semibold capitalize ${
                    depStatusFilter === st
                      ? 'bg-[#14532D] text-white'
                      : 'bg-[#ECF2E8] text-[#2E4B38]'
                  }`}
                >
                  {st === 'pending' ? `Pending (${pendingDeposits.length})` : st}
                </button>
              ))}
            </div>

            {filteredDeposits.length === 0 ? (
              <p className="py-4 text-center text-xs text-[#43594A]">No deposit requests match.</p>
            ) : (
              <div className="max-h-[380px] overflow-y-auto divide-y divide-[#DCE6D6] rounded-2xl border border-[#C7D7C0] bg-white">
                {filteredDeposits.map((dep) => {
                  const isOrderDeposit = Boolean(dep.senderNote?.includes('[OrderID:'));
                  const isExpanded = expandedDepId === dep.id;
                  return (
                    <div key={dep.id} className={dep.status === 'pending' ? 'bg-[#FFFDF5]' : 'bg-white'}>
                      <div className="flex items-center justify-between gap-2 px-3 py-2.5 text-xs">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <p className="truncate font-bold text-[#0F2417]">{dep.userName}</p>
                            <span className="font-mono text-[10px] font-bold text-[#14532D]">
                              {dep.memberCode}
                            </span>
                          </div>
                          <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[#43594A]">
                            <span className="font-mono font-semibold text-[#0F2417] truncate">
                              {dep.utrNumber}
                            </span>
                            <span className="rounded bg-[#ECF2E8] px-1 text-[9px] font-bold text-[#14532D]">
                              {isOrderDeposit ? 'Order' : 'Wallet'}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <div className="text-right">
                            <p className="font-mono text-xs font-bold text-[#14532D]">{formatINR(dep.amount)}</p>
                            <span
                              className={`inline-block rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${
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
                          <button
                            type="button"
                            onClick={() => setExpandedDepId(isExpanded ? null : dep.id)}
                            className={`inline-flex h-8 items-center gap-0.5 rounded-lg px-2 text-[11px] font-semibold ${
                              dep.status === 'pending'
                                ? 'bg-[#14532D] text-white'
                                : 'border border-[#C7D7C0] bg-[#F7FAF3] text-[#14532D]'
                            }`}
                          >
                            {dep.status === 'pending' ? 'Review' : 'Info'}
                            {isExpanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="border-t border-[#DCE6D6] bg-[#F7FAF3] p-3 text-xs space-y-2">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={async () => {
                                await copyToClipboard(dep.utrNumber);
                                showToast(`UTR ${dep.utrNumber} copied.`);
                              }}
                              className="inline-flex h-8 items-center gap-1 rounded-lg bg-white border border-[#C7D7C0] px-2.5 text-[11px] font-semibold text-[#14532D]"
                            >
                              <Copy className="h-3 w-3" /> Copy UTR ({dep.paymentMode.toUpperCase()})
                            </button>
                            {dep.proofImageUrl && (
                              <button
                                type="button"
                                onClick={() => setPreviewProofUrl(dep.proofImageUrl || null)}
                                className="inline-flex h-8 items-center gap-1 rounded-lg bg-white border border-[#C7D7C0] px-2.5 text-[11px] font-semibold text-[#14532D]"
                              >
                                <ImageIcon className="h-3 w-3" /> Photo
                              </button>
                            )}
                          </div>
                          {dep.senderNote && (
                            <p className="text-[11px] text-[#43594A]">{dep.senderNote}</p>
                          )}
                          {dep.status === 'pending' ? (
                            <div className="space-y-2 pt-1">
                              <input
                                type="text"
                                value={depNotes[dep.id] || ''}
                                onChange={(e) => setDepNotes((p) => ({ ...p, [dep.id]: e.target.value }))}
                                placeholder="Remark (e.g. UTR matched)"
                                className="h-9 w-full rounded-xl border border-[#C7D7C0] bg-white px-3 text-xs"
                              />
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  disabled={!canApprovePayments || busyId === dep.id}
                                  onClick={() => handleReviewDep(dep.id, 'approved')}
                                  className="flex h-9 flex-1 items-center justify-center gap-1 rounded-xl bg-[#14532D] text-xs font-bold text-white"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                                </button>
                                <button
                                  type="button"
                                  disabled={!canApprovePayments || busyId === dep.id}
                                  onClick={() => handleReviewDep(dep.id, 'rejected')}
                                  className="flex h-9 items-center justify-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-bold text-rose-700"
                                >
                                  <XCircle className="h-3.5 w-3.5" /> Reject
                                </button>
                              </div>
                            </div>
                          ) : (
                            dep.adminNote && <p className="text-[11px] text-[#43594A]">Note: {dep.adminNote}</p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          )}

          {/* Withdrawal Requests — Compact Scrollable List */}
          {canApproveWithdrawals && (
          <div className="rounded-3xl border border-[#C7D7C0] bg-[#F7FAF3] p-4 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#0F2417]">
                Withdrawal List ({pendingPayouts.length} Pending)
              </h3>
              <span className="font-mono text-[11px] font-semibold text-[#14532D]">
                {allWithdrawals.length} Total
              </span>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5A7261]" />
              <input
                type="text"
                value={wdSearch}
                onChange={(e) => setWdSearch(e.target.value)}
                placeholder="Search name, Partner ID, UPI or A/c..."
                className="h-9 w-full rounded-xl border border-[#C7D7C0] bg-white pl-8 pr-3 text-xs"
              />
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto">
              {(['all', 'pending', 'approved', 'rejected'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setWdStatusFilter(st)}
                  className={`shrink-0 rounded-lg px-2.5 py-1 text-[11px] font-semibold capitalize ${
                    wdStatusFilter === st
                      ? 'bg-[#14532D] text-white'
                      : 'bg-[#ECF2E8] text-[#2E4B38]'
                  }`}
                >
                  {st === 'pending'
                    ? `Pending (${pendingPayouts.length})`
                    : st === 'approved'
                      ? 'Paid'
                      : st === 'rejected'
                        ? 'Refunded'
                        : 'All'}
                </button>
              ))}
            </div>

            {filteredWithdrawals.length === 0 ? (
              <p className="py-4 text-center text-xs text-[#43594A]">No withdrawal requests match.</p>
            ) : (
              <div className="max-h-[380px] overflow-y-auto divide-y divide-[#DCE6D6] rounded-2xl border border-[#C7D7C0] bg-white">
                {filteredWithdrawals.map((wd) => {
                  const isExpanded = expandedWdId === wd.id;
                  const copyVal =
                    wd.payoutMethod === 'upi'
                      ? wd.upiId || ''
                      : `${wd.accountHolder || ''} | ${wd.accountNumber || ''} | ${wd.ifscCode || ''}`;
                  return (
                    <div key={wd.id} className={wd.status === 'pending' ? 'bg-[#FFFDF5]' : 'bg-white'}>
                      <div className="flex items-center justify-between gap-2 px-3 py-2.5 text-xs">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5">
                            <p className="truncate font-bold text-[#0F2417]">{wd.userName}</p>
                            <span className="font-mono text-[10px] font-bold text-[#14532D]">
                              {wd.memberCode}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate font-mono text-[11px] text-[#43594A]">
                            {wd.payoutMethod.toUpperCase()}:{' '}
                            {wd.payoutMethod === 'upi' ? wd.upiId : `${wd.accountNumber} · ${wd.ifscCode}`}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <div className="text-right">
                            <p className="font-mono text-xs font-bold text-amber-800">{formatINR(wd.amount)}</p>
                            <span
                              className={`inline-block rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${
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
                          <button
                            type="button"
                            onClick={() => setExpandedWdId(isExpanded ? null : wd.id)}
                            className={`inline-flex h-8 items-center gap-0.5 rounded-lg px-2 text-[11px] font-semibold ${
                              wd.status === 'pending'
                                ? 'bg-[#14532D] text-white'
                                : 'border border-[#C7D7C0] bg-[#F7FAF3] text-[#14532D]'
                            }`}
                          >
                            {wd.status === 'pending' ? 'Review' : 'Info'}
                            {isExpanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                          </button>
                        </div>
                      </div>

                      {isExpanded && (
                        <div className="border-t border-[#DCE6D6] bg-[#F7FAF3] p-3 text-xs space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-mono text-[11px] text-[#0F2417] truncate">
                              {wd.payoutMethod === 'upi'
                                ? wd.upiId
                                : `${wd.accountHolder} · ${wd.accountNumber} · ${wd.ifscCode}`}
                            </p>
                            <button
                              type="button"
                              onClick={async () => {
                                await copyToClipboard(copyVal);
                                showToast('Payout account details copied.');
                              }}
                              className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-[#C7D7C0] bg-white px-2.5 text-[11px] font-semibold text-[#14532D]"
                            >
                              <Copy className="h-3 w-3" /> Copy
                            </button>
                          </div>

                          {wd.status === 'pending' ? (
                            <div className="space-y-2 pt-1">
                              <input
                                type="text"
                                value={wdRefs[wd.id] || ''}
                                onChange={(e) => setWdRefs((p) => ({ ...p, [wd.id]: e.target.value }))}
                                placeholder="Payout UTR / Settlement Ref"
                                className="h-9 w-full rounded-xl border border-[#C7D7C0] bg-white px-3 font-mono text-xs"
                              />
                              <input
                                type="text"
                                value={wdNotes[wd.id] || ''}
                                onChange={(e) => setWdNotes((p) => ({ ...p, [wd.id]: e.target.value }))}
                                placeholder="Admin note / rejection reason"
                                className="h-9 w-full rounded-xl border border-[#C7D7C0] bg-white px-3 text-xs"
                              />
                              <div className="flex gap-2">
                                <button
                                  type="button"
                                  disabled={!canApproveWithdrawals || busyId === wd.id}
                                  onClick={() => handleReviewWd(wd.id, 'approved')}
                                  className="flex h-9 flex-1 items-center justify-center gap-1 rounded-xl bg-[#14532D] text-xs font-bold text-white"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" /> Approve &amp; Paid
                                </button>
                                <button
                                  type="button"
                                  disabled={!canApproveWithdrawals || busyId === wd.id}
                                  onClick={() => handleReviewWd(wd.id, 'rejected')}
                                  className="flex h-9 items-center justify-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 text-xs font-bold text-rose-700"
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

      {tab === 'packages' && (
        <div className="space-y-4">
          <form onSubmit={handleSavePackage} className="rounded-3xl border border-[#C7D7C0] bg-[#F7FAF3] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0F2417]">
                {editingPkgId ? 'Edit Wellness Package' : 'Add New Package'}
              </h3>
              {editingPkgId && (
                <button
                  type="button"
                  onClick={resetPackageForm}
                  className="text-xs font-semibold text-[#14532D]"
                >
                  + Add New
                </button>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                value={pkgName}
                onChange={(e) => setPkgName(e.target.value)}
                placeholder="Package Name"
                className="col-span-2 h-11 rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 text-xs"
                required
              />
              <input
                type="number"
                min="1"
                value={pkgOrder}
                onChange={(e) => setPkgOrder(e.target.value)}
                placeholder="Order"
                className="h-11 rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 font-mono text-xs"
                required
              />
            </div>

            <input
              type="text"
              value={pkgIncludes}
              onChange={(e) => setPkgIncludes(e.target.value)}
              placeholder="Includes (e.g. 1 kit + 10 sessions)"
              className="h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 text-xs"
              required
            />

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[10px] text-[#43594A]">Price (₹)</label>
                <input
                  type="number"
                  min="1"
                  value={pkgPriceInr}
                  onChange={(e) => setPkgPriceInr(e.target.value)}
                  className="mt-0.5 h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 font-mono text-xs"
                  required
                />
              </div>
              <div>
                <label className="block text-[10px] text-[#43594A]">Kits</label>
                <input
                  type="number"
                  min="0"
                  value={pkgKitsCount}
                  onChange={(e) => setPkgKitsCount(e.target.value)}
                  className="mt-0.5 h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 font-mono text-xs"
                  required
                />
              </div>
              <div>
                <label className="block text-[10px] text-[#43594A]">Sessions</label>
                <input
                  type="number"
                  min="0"
                  value={pkgSessionsCount}
                  onChange={(e) => setPkgSessionsCount(e.target.value)}
                  className="mt-0.5 h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 font-mono text-xs"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={pkgKitLasts}
                onChange={(e) => setPkgKitLasts(e.target.value)}
                placeholder="Kit Lasts (e.g. 1 month)"
                className="h-11 rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 text-xs"
                required
              />
              <select
                value={pkgHighlight}
                onChange={(e) =>
                  setPkgHighlight(e.target.value as 'none' | 'recommended' | 'complete')
                }
                className="h-11 rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 text-xs"
              >
                <option value="none">Standard</option>
                <option value="recommended">Most Balanced</option>
                <option value="complete">Full Care</option>
              </select>
            </div>

            <label className="flex items-center gap-2 text-xs font-medium text-[#0F2417]">
              <input
                type="checkbox"
                checked={pkgActive}
                onChange={(e) => setPkgActive(e.target.checked)}
                className="h-4 w-4 rounded accent-[#14532D]"
              />
              Active for customer purchase
            </label>

            <button
              type="submit"
              disabled={!isAdmin || pkgSaving}
              className="h-11 w-full rounded-2xl bg-[#14532D] text-xs font-bold text-white disabled:opacity-50"
            >
              {pkgSaving ? 'Saving...' : editingPkgId ? 'Update Package' : 'Add Package'}
            </button>
          </form>

          <div className="rounded-3xl border border-[#C7D7C0] bg-[#F7FAF3] p-4 divide-y divide-[#DCE6D6]">
            {jointCarePackages.map((pkg) => (
              <div key={pkg.id} className="flex items-center justify-between gap-2 py-3">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <p className="truncate text-xs font-bold text-[#0F2417]">{pkg.name}</p>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                        pkg.active
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-amber-100 text-amber-900'
                      }`}
                    >
                      {pkg.active ? 'Active' : 'Deactive'}
                    </span>
                  </div>
                  <p className="truncate text-[11px] text-[#43594A]">
                    <span className="font-mono font-semibold text-[#14532D]">{formatINR(pkg.priceInr)}</span> ·{' '}
                    {pkg.includes}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={!isAdmin}
                    onClick={() => adminTogglePackageActive(pkg.id, !pkg.active)}
                    className={`h-10 rounded-xl border px-2.5 text-[11px] font-bold ${
                      pkg.active
                        ? 'border-amber-300 bg-amber-50 text-amber-900'
                        : 'border-[#14532D]/35 bg-[#EBF4E4] text-[#14532D]'
                    }`}
                  >
                    {pkg.active ? 'Deactive' : 'Activate'}
                  </button>
                  <button
                    type="button"
                    onClick={() => startEditPackage(pkg)}
                    aria-label="Edit package"
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#C7D7C0] bg-[#FCFDFA]"
                  >
                    <Pencil className="h-4 w-4 text-[#14532D]" />
                  </button>
                  <button
                    type="button"
                    disabled={!isAdmin}
                    onClick={() => adminDeletePackage(pkg.id)}
                    aria-label="Delete package"
                    className="flex h-10 w-10 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-700"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'mlm' && (
        <div className="space-y-4">
          <div className="rounded-3xl border border-[#C7D7C0] bg-[#F7FAF3] p-4 space-y-3">
            <h3 className="text-sm font-bold text-[#0F2417]">Global MLM &amp; Company Deposit Account</h3>
            {cfgDirty && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] text-amber-950">
                <span>Unsaved changes — tap Save below.</span>
                <button
                  type="button"
                  onClick={() => {
                    setCfgDirty(false);
                    setCfgError(null);
                  }}
                  className="font-bold underline"
                >
                  Discard
                </button>
              </div>
            )}
            {cfgError && (
              <div className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-[11px] font-medium text-rose-800">
                Save failed: {cfgError}
              </div>
            )}
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] text-[#43594A]">Direct %</label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  max="40"
                  value={directPct}
                  onChange={(e) => {
                    setCfgDirty(true);
                    setCfgError(null);
                    setDirectPct(e.target.value);
                  }}
                  className="mt-1 h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#ECF2E8] px-2.5 font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-[10px] text-[#43594A]">Cashback %</label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  max="25"
                  value={cashbackPct}
                  onChange={(e) => {
                    setCfgDirty(true);
                    setCfgError(null);
                    setCashbackPct(e.target.value);
                  }}
                  className="mt-1 h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#ECF2E8] px-2.5 font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-[10px] text-[#43594A]">Min Payout ₹</label>
                <input
                  type="number"
                  value={minPayout}
                  onChange={(e) => {
                    setCfgDirty(true);
                    setCfgError(null);
                    setMinPayout(e.target.value);
                  }}
                  className="mt-1 h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#ECF2E8] px-2.5 font-mono text-sm"
                />
              </div>
              <div>
                <label className="block text-[10px] text-[#43594A]">Min Deposit ₹</label>
                <input
                  type="number"
                  value={minDeposit}
                  onChange={(e) => {
                    setCfgDirty(true);
                    setCfgError(null);
                    setMinDeposit(e.target.value);
                  }}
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
                  onChange={(e) => {
                    setCfgDirty(true);
                    setCfgError(null);
                    setIdActivationFee(e.target.value);
                  }}
                  className="mt-1 h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#ECF2E8] px-2.5 font-mono text-sm"
                />
              </div>
            </div>
            <p className="text-[10.5px] text-[#43594A]">
              Direct % auto-syncs with Level 1 Rate (%) in the 10-Level chart below.
            </p>

            <div className="space-y-2 border-t border-[#DCE6D6] pt-2">
              <p className="text-[11px] font-bold text-[#14532D]">Company UPI / Bank (Shown on Deposit Screen)</p>
              <input
                type="text"
                value={companyUpiId}
                onChange={(e) => {
                  setCfgDirty(true);
                  setCfgError(null);
                  setCompanyUpiId(e.target.value);
                }}
                placeholder="Company UPI ID"
                className="h-10 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 font-mono text-xs"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={companyBankName}
                  onChange={(e) => {
                    setCfgDirty(true);
                    setCfgError(null);
                    setCompanyBankName(e.target.value);
                  }}
                  placeholder="Bank Name"
                  className="h-10 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 text-xs"
                />
                <input
                  type="text"
                  value={companyAccountName}
                  onChange={(e) => {
                    setCfgDirty(true);
                    setCfgError(null);
                    setCompanyAccountName(e.target.value);
                  }}
                  placeholder="Account Holder"
                  className="h-10 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={companyAccountNumber}
                  onChange={(e) => {
                    setCfgDirty(true);
                    setCfgError(null);
                    setCompanyAccountNumber(e.target.value);
                  }}
                  placeholder="Account No."
                  className="h-10 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 font-mono text-xs"
                />
                <input
                  type="text"
                  value={companyIfsc}
                  onChange={(e) => {
                    setCfgDirty(true);
                    setCfgError(null);
                    setCompanyIfsc(e.target.value.toUpperCase());
                  }}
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
              disabled={!isAdmin || cfgSaving}
              onClick={() => {
                void handleSaveSystemConfig();
              }}
              className="h-11 w-full rounded-2xl bg-[#0B311A] text-xs font-semibold text-white disabled:opacity-50"
            >
              {cfgSaving
                ? 'Saving...'
                : cfgDirty
                  ? 'Save MLM & Deposit Account Settings *'
                  : 'Save MLM & Deposit Account Settings'}
            </button>
          </div>

          <div className="rounded-3xl border border-[#C7D7C0] bg-[#F7FAF3] p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold text-[#0F2417]">10-Level MLM Rates (%)</h3>
                <p className="text-[10.5px] text-[#43594A]">
                  Product/Clinic MLM levels only.
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={!isAdmin || levelsSaving}
                  onClick={async () => {
                    setLevelsSaving(true);
                    setLevelsError(null);
                    try {
                      await adminSaveMlmLevels(levelDrafts);
                      setLevelsDirty(false);
                    } catch (err) {
                      const msg =
                        err instanceof Error ? err.message : 'Unable to save 10-level settings.';
                      setLevelsError(msg);
                      showToast(msg);
                    } finally {
                      setLevelsSaving(false);
                    }
                  }}
                  className="h-9 rounded-xl bg-[#14532D] px-3 text-xs font-bold text-white disabled:opacity-50"
                >
                  {levelsSaving ? 'Saving...' : levelsDirty ? 'Save Levels *' : 'Save Levels'}
                </button>
              </div>
            </div>

            {levelsDirty && (
              <div className="flex items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-[11px] text-amber-950">
                <span>Unsaved changes — tap Save Levels to persist.</span>
                <button
                  type="button"
                  onClick={() => {
                    setLevelDrafts(mlmLevels);
                    setLevelsDirty(false);
                    setLevelsError(null);
                  }}
                  className="font-semibold underline"
                >
                  Reset
                </button>
              </div>
            )}

            {levelsError && (
              <div className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-[11px] font-medium text-rose-800">
                Save failed: {levelsError}
              </div>
            )}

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
                  onClick={() => {
                    setLevelsDirty(true);
                    setLevelsError(null);
                    setLevelDrafts((prev) =>
                      applyDirectUnlockRule(prev, {
                        freeBaseLevels: Number(ruleFreeBase) || 0,
                        directsPerStep: Math.max(1, Number(ruleDirectsStep) || 1),
                        levelsPerStep: Math.max(1, Number(ruleLevelsStep) || 1),
                      }),
                    );
                  }}
                  className="h-8 rounded-lg bg-[#14532D] px-3 text-[11px] font-semibold text-white"
                >
                  Apply Rule
                </button>
                <button
                  type="button"
                  disabled={!isAdmin}
                  onClick={() => {
                    setLevelsDirty(true);
                    setLevelsError(null);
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
                    setLevelsDirty(true);
                    setLevelsError(null);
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
                      onChange={(e) => {
                        setLevelsDirty(true);
                        setLevelsError(null);
                        setLevelDrafts((prev) =>
                          prev.map((x) => (x.level === lvl.level ? { ...x, tierLabel: e.target.value } : x)),
                        );
                      }}
                      className="mt-0.5 h-9 w-full rounded-lg border border-[#C7D7C0] bg-[#FCFDFA] px-2 text-[11px]"
                    />
                  </div>
                  <div className="w-16 shrink-0">
                    <label className="block text-[10px] text-[#43594A]">Rate %</label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      max="50"
                      value={Number.isNaN(lvl.commissionRatePct) ? '' : lvl.commissionRatePct}
                      onChange={(e) => {
                        const raw = e.target.value;
                        setLevelsDirty(true);
                        setLevelsError(null);
                        setLevelDrafts((prev) =>
                          prev.map((x) =>
                            x.level === lvl.level
                              ? { ...x, commissionRatePct: raw === '' ? 0 : Number(raw) }
                              : x,
                          ),
                        );
                      }}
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
                        setLevelsDirty(true);
                        setLevelsError(null);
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

            <button
              type="button"
              disabled={!isAdmin || levelsSaving}
              onClick={async () => {
                setLevelsSaving(true);
                setLevelsError(null);
                try {
                  await adminSaveMlmLevels(levelDrafts);
                  setLevelsDirty(false);
                } catch (err) {
                  const msg =
                    err instanceof Error ? err.message : 'Unable to save 10-level settings.';
                  setLevelsError(msg);
                  showToast(msg);
                } finally {
                  setLevelsSaving(false);
                }
              }}
              className="h-10 w-full rounded-xl bg-[#14532D] text-xs font-bold text-white disabled:opacity-50"
            >
              {levelsSaving
                ? 'Saving 10 Levels...'
                : levelsDirty
                  ? 'Save All 10 Levels *'
                  : 'Save All 10 Levels'}
            </button>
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
                {editingRankId ? 'Edit Rank Allowance & Royalty' : 'Add Rank Allowance & Royalty'}
              </h3>
              {editingRankId && (
                <button
                  type="button"
                  onClick={resetRankForm}
                  className="text-xs font-semibold text-[#14532D]"
                >
                  + New
                </button>
              )}
            </div>

            {rankError && (
              <div className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-[11px] font-medium text-rose-800">
                {rankError}
              </div>
            )}

            <div className="grid grid-cols-3 gap-2">
              <input
                type="number"
                min="1"
                value={rankOrder}
                onChange={(e) => setRankOrder(e.target.value)}
                placeholder="Order"
                className="h-11 rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 font-mono text-xs"
              />
              <input
                type="text"
                value={rankLevelLabel}
                onChange={(e) => setRankLevelLabel(e.target.value)}
                placeholder="Level (e.g. Level 3)"
                className="col-span-2 h-11 rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 text-xs"
                required
              />
            </div>

            <input
              type="text"
              value={rankName}
              onChange={(e) => setRankName(e.target.value)}
              placeholder="Rank Name (e.g. Foundation, Growth, Scale)"
              className="h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 text-xs"
              required
            />

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-[10px] text-[#43594A]">Monthly ₹</label>
                <input
                  type="number"
                  min="0"
                  value={rankBonusInr}
                  onChange={(e) => setRankBonusInr(e.target.value)}
                  className="mt-0.5 h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-2.5 font-mono text-xs"
                  required
                />
              </div>
              <div>
                <label className="block text-[10px] text-[#43594A]">Months</label>
                <input
                  type="number"
                  min="1"
                  max="120"
                  value={rankAllowanceMonths}
                  onChange={(e) => setRankAllowanceMonths(e.target.value)}
                  className="mt-0.5 h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-2.5 font-mono text-xs"
                  required
                />
              </div>
              <div>
                <label className="block text-[10px] text-[#43594A]">Royalty %</label>
                <input
                  type="number"
                  min="0"
                  max="100"
                  step="0.01"
                  value={rankRoyaltyPct}
                  onChange={(e) => setRankRoyaltyPct(e.target.value)}
                  className="mt-0.5 h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-2.5 font-mono text-xs"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[10px] text-[#43594A]">Min Directs (Opt.)</label>
                <input
                  type="number"
                  min="0"
                  value={rankDirectRefs}
                  onChange={(e) => setRankDirectRefs(e.target.value)}
                  className="mt-0.5 h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-2.5 font-mono text-xs"
                />
              </div>
              <div>
                <label className="block text-[10px] text-[#43594A]">Team Sales ₹ (Opt.)</label>
                <input
                  type="number"
                  min="0"
                  value={rankTeamSales}
                  onChange={(e) => setRankTeamSales(e.target.value)}
                  className="mt-0.5 h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-2.5 font-mono text-xs"
                />
              </div>
            </div>

            <input
              type="text"
              value={rankRewardTitle}
              onChange={(e) => setRankRewardTitle(e.target.value)}
              placeholder="Policy / Note (optional)"
              className="h-11 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 text-xs"
            />

            <label className="flex items-center gap-2 text-xs font-medium text-[#0F2417]">
              <input
                type="checkbox"
                checked={rankActive}
                onChange={(e) => setRankActive(e.target.checked)}
                className="h-4 w-4 rounded border-[#C7D7C0] text-[#14532D]"
              />
              Visible in public Rank allowance and royalty chart
            </label>

            <button
              type="submit"
              disabled={!isAdmin || rankSaving}
              className="h-11 w-full rounded-2xl bg-[#14532D] text-xs font-bold text-white disabled:opacity-50"
            >
              {rankSaving ? 'Saving...' : editingRankId ? 'Update Rank Reward' : 'Save Rank Reward'}
            </button>
          </form>

          <div className="rounded-3xl border border-[#C7D7C0] bg-[#F7FAF3] p-4 divide-y divide-[#DCE6D6]">
            {rankRewards.map((rk) => {
              const royalty = Number(rk.royaltyPct ?? 0);
              const months = Math.max(1, Number(rk.allowanceMonths ?? 6));
              return (
                <div key={rk.id} className="flex items-center justify-between gap-2 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-[#14532D]">
                      {rk.levelLabel || `Level ${rk.order}`} · {rk.rankName}
                      {!rk.active && (
                        <span className="ml-1.5 rounded bg-amber-100 px-1.5 py-0.5 text-[9.5px] font-bold text-amber-800">
                          Hidden
                        </span>
                      )}
                    </p>
                    <p className="font-mono text-[11px] text-[#0F2417]">
                      {formatINR(rk.rewardBonusInr)}/mo ({months}m) · Royalty {royalty > 0 ? `${royalty}%` : '—'}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={!isAdmin}
                      onClick={() => adminToggleRankRewardActive(rk.id, !rk.active)}
                      className={`h-10 rounded-xl border px-2 text-[11px] font-bold ${
                        rk.active
                          ? 'border-amber-300 bg-amber-50 text-amber-900'
                          : 'border-[#14532D]/35 bg-[#EBF4E4] text-[#14532D]'
                      }`}
                    >
                      {rk.active ? 'Hide' : 'Show'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingRankId(rk.id);
                        setRankOrder(String(rk.order));
                        setRankLevelLabel(rk.levelLabel || `Level ${rk.order}`);
                        setRankName(rk.rankName);
                        setRankTeamSales(String(rk.minTeamSales));
                        setRankDirectRefs(String(rk.minDirectReferrals));
                        setRankRewardTitle(rk.rewardTitle);
                        setRankBonusInr(String(rk.rewardBonusInr));
                        setRankAllowanceMonths(String(rk.allowanceMonths ?? 6));
                        setRankRoyaltyPct(String(rk.royaltyPct ?? 0));
                        setRankActive(rk.active);
                        setRankError(null);
                      }}
                      aria-label="Edit rank"
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#C7D7C0] bg-[#FCFDFA]"
                    >
                      <Pencil className="h-4 w-4 text-[#14532D]" />
                    </button>
                    <button
                      type="button"
                      disabled={!isAdmin || rankRewards.length <= 1}
                      onClick={async () => {
                        setRankError(null);
                        try {
                          await adminDeleteRankReward(rk.id);
                          if (editingRankId === rk.id) resetRankForm();
                        } catch (err) {
                          const msg = err instanceof Error ? err.message : 'Unable to delete rank reward.';
                          setRankError(msg);
                          showToast(msg);
                        }
                      }}
                      aria-label="Delete rank"
                      className="flex h-10 w-10 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-700 disabled:opacity-40"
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

      {tab === 'franchise' && <AdminFranchiseManager />}

      {tab === 'rbac' && isAdmin && (
        <div className="space-y-4">
          <AdminSecurityManager />

          <div className="rounded-3xl border border-[#C7D7C0] bg-[#F7FAF3] p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-[#0F2417]">
                Members ({filteredMembers.length}) — Inspect / Login
              </h3>
            </div>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5A7261]" />
              <input
                type="text"
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                placeholder="Search Name, Partner ID or Mobile..."
                className="h-10 w-full rounded-xl border border-[#C7D7C0] bg-white pl-9 pr-3 text-xs"
              />
            </div>

            <div className="max-h-[420px] overflow-y-auto space-y-2.5">
              {filteredMembers.map((m) => {
                const directCnt = countMemberDirects(m.uid, genealogyNodes);
                return (
                  <div
                    key={m.uid}
                    className="rounded-2xl border border-[#C7D7C0] bg-white p-3.5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#0F2417]">{m.displayName}</p>
                        <p className="font-mono text-xs font-bold text-[#14532D]">
                          {m.memberCode} · {directCnt} Directs · {formatINR(m.walletBalance)}
                        </p>
                        <p className="truncate text-[11px] text-[#43594A]">
                          {m.phone || m.email}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          disabled={allMembers.length === 0}
                          onClick={() => setInspectMemberUid(m.uid)}
                          className="inline-flex h-9 items-center gap-1 rounded-xl bg-[#14532D] px-2.5 text-[11px] font-bold text-white disabled:opacity-40"
                        >
                          <Eye className="h-3.5 w-3.5" /> Inspect
                        </button>
                        <button
                          type="button"
                          disabled={
                            !isAdmin ||
                            allMembers.length === 0 ||
                            m.role === 'admin' ||
                            m.uid === profile?.uid
                          }
                          aria-label={`Delete ${m.displayName}`}
                          onClick={() => setDeleteMemberTarget(m)}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-700 disabled:opacity-40"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <select
                        disabled={!isAdmin || allMembers.length === 0}
                        value={m.rank}
                        onChange={(e) =>
                          adminUpdateMemberRole(m.uid, m.role, m.status, e.target.value as MemberRank)
                        }
                        className="h-9 flex-1 rounded-xl border border-[#C7D7C0] bg-[#ECF2E8] px-2 text-xs font-medium text-[#0F2417]"
                      >
                        {(memberRankOptions.includes(m.rank) ? memberRankOptions : [...memberRankOptions, m.rank]).map((rk) => (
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
                        className="h-9 flex-1 rounded-xl border border-[#C7D7C0] bg-[#ECF2E8] px-2 text-xs font-medium text-[#0F2417]"
                      >
                        <option value="member">member</option>
                        <option value="therapist">therapist</option>
                        <option value="sub_admin" disabled>sub_admin (above)</option>
                        <option value="admin">admin</option>
                      </select>
                      <select
                        disabled={!isAdmin || allMembers.length === 0}
                        value={m.status}
                        onChange={(e) =>
                          adminUpdateMemberRole(
                            m.uid,
                            m.role,
                            e.target.value as 'active' | 'pending' | 'suspended',
                            m.rank,
                          )
                        }
                        className="h-9 flex-1 rounded-xl border border-[#C7D7C0] bg-[#ECF2E8] px-2 text-xs font-medium text-[#0F2417]"
                      >
                        <option value="active">active</option>
                        <option value="pending">pending</option>
                        <option value="suspended">suspended</option>
                      </select>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <AdminMemberInspectorModal
        targetUid={inspectMemberUid}
        memberPreview={allMembers.find((m) => m.uid === inspectMemberUid) || null}
        onClose={() => setInspectMemberUid(null)}
        onSwitchMember={(uid) => setInspectMemberUid(uid)}
      />

      <AdminDeleteMemberModal
        member={deleteMemberTarget}
        onClose={() => setDeleteMemberTarget(null)}
        onDeleted={(uid) => {
          if (inspectMemberUid === uid) setInspectMemberUid(null);
        }}
      />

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
