import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BarChart3,
  Building2,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Eye,
  Image as ImageIcon,
  Layers,
  PackageCheck,
  PackagePlus,
  Pencil,
  QrCode,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  Users,
  Wallet,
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

type AdminTab = 'analytics' | 'wallet' | 'hero' | 'catalog' | 'packages' | 'mlm' | 'ranks' | 'franchise' | 'rbac';

export const DesktopAdmin: React.FC = () => {
  const {
    profile,
    isAdmin,
    isSubAdmin,
    canApprovePayments,
    canApproveWithdrawals,
    isStaffOrAdmin,
    language,
    monthlyReports,
    allMembers,
    allOrders,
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
    adminSetOrderStatus,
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

  const [activeTab, setActiveTab] = useState<AdminTab>(() => (isAdmin ? 'analytics' : 'wallet'));
  const [hoveredMonth, setHoveredMonth] = useState<string | null>(null);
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
    if (!isAdmin && activeTab !== 'wallet') {
      setActiveTab('wallet');
    }
  }, [isAdmin, activeTab]);

  useEffect(() => {
    if (activeTab === 'wallet') {
      void refreshAdminDashboard();
    }
  }, [activeTab, refreshAdminDashboard]);

  // Catalog form state (Add or Edit)
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [catTitle, setCatTitle] = useState('');
  const [catSubtitle, setCatSubtitle] = useState('');
  const [catType, setCatType] = useState<'service' | 'product'>('product');
  const [catCategory, setCatCategory] = useState('Ayurvedic Formulation');
  const [catPrice, setCatPrice] = useState('1500');
  const [catCommission, setCatCommission] = useState('200');
  const [catStock, setCatStock] = useState('50');
  const [catImageUrl, setCatImageUrl] = useState(PRESET_GALLERY_IMAGES[4].url);
  const [catInStock, setCatInStock] = useState(true);
  const [catSaving, setCatSaving] = useState(false);

  // Treatment / Wellness Package form state (Add, Edit, Activate/Deactivate)
  const [editingPkgId, setEditingPkgId] = useState<string | null>(null);
  const [pkgOrder, setPkgOrder] = useState('8');
  const [pkgName, setPkgName] = useState('');
  const [pkgIncludes, setPkgIncludes] = useState('');
  const [pkgShortIncludes, setPkgShortIncludes] = useState('');
  const [pkgKitsCount, setPkgKitsCount] = useState('1');
  const [pkgSessionsCount, setPkgSessionsCount] = useState('0');
  const [pkgKitLasts, setPkgKitLasts] = useState('1 month');
  const [pkgPriceInr, setPkgPriceInr] = useState('1499');
  const [pkgHighlight, setPkgHighlight] = useState<'none' | 'recommended' | 'complete'>('none');
  const [pkgCalloutTitle, setPkgCalloutTitle] = useState('');
  const [pkgCalloutNote, setPkgCalloutNote] = useState('');
  const [pkgActive, setPkgActive] = useState(true);
  const [pkgSaving, setPkgSaving] = useState(false);

  // Hero Slide form state (Add or Edit)
  const [editingSlideId, setEditingSlideId] = useState<string | null>(null);
  const [slideOrder, setSlideOrder] = useState('1');
  const [slideTitleEn, setSlideTitleEn] = useState('');
  const [slideTitleHi, setSlideTitleHi] = useState('');
  const [slideTagEn, setSlideTagEn] = useState('Physiotherapy + Ayurveda');
  const [slideDescEn, setSlideDescEn] = useState('');
  const [slideCtaEn, setSlideCtaEn] = useState('Book Physiotherapy Session');
  const [slideImageUrl, setSlideImageUrl] = useState(PRESET_GALLERY_IMAGES[0].url);
  const [slideTarget, setSlideTarget] = useState<HeroSlide['filterTarget']>('service');
  const [slideActive, setSlideActive] = useState(true);
  const [slideSaving, setSlideSaving] = useState(false);

  // MLM System Config, Company Deposit Account & 10-Level Rates state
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

  // Per-row deposit & withdrawal admin notes / payout refs & compact list filters
  const [depNotes, setDepNotes] = useState<Record<string, string>>({});
  const [wdRefs, setWdRefs] = useState<Record<string, string>>({});
  const [wdNotes, setWdNotes] = useState<Record<string, string>>({});
  const [previewProofUrl, setPreviewProofUrl] = useState<string | null>(null);
  const [busyReviewId, setBusyReviewId] = useState<string | null>(null);
  const [depStatusFilter, setDepStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [depSearch, setDepSearch] = useState('');
  const [expandedDepId, setExpandedDepId] = useState<string | null>(null);
  const [wdStatusFilter, setWdStatusFilter] = useState<'all' | 'pending' | 'approved' | 'rejected'>('all');
  const [wdSearch, setWdSearch] = useState('');
  const [expandedWdId, setExpandedWdId] = useState<string | null>(null);
  const [memberSearch, setMemberSearch] = useState('');
  const [inspectMemberUid, setInspectMemberUid] = useState<string | null>(null);
  const [deleteMemberTarget, setDeleteMemberTarget] = useState<AdminDeletableMemberPreview | null>(null);

  const [levelDrafts, setLevelDrafts] = useState<MlmLevelTier[]>(mlmLevels);
  const [levelsDirty, setLevelsDirty] = useState(false);
  const [levelsSaving, setLevelsSaving] = useState(false);
  const [levelsError, setLevelsError] = useState<string | null>(null);
  const [ruleFreeBase, setRuleFreeBase] = useState('1');
  const [ruleDirectsStep, setRuleDirectsStep] = useState('1');
  const [ruleLevelsStep, setRuleLevelsStep] = useState('1');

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

  // Rank & Reward form state
  const [editingRankId, setEditingRankId] = useState<string | null>(null);
  const [rankOrder, setRankOrder] = useState('9');
  const [rankLevelLabel, setRankLevelLabel] = useState('');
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

  const totals = useMemo(() => {
    return monthlyReports.reduce(
      (acc, r) => ({
        productRev: acc.productRev + r.productRevenue,
        clinicRev: acc.clinicRev + r.clinicRevenue,
        commissions: acc.commissions + r.totalCommissionPaid,
        orders: acc.orders + r.ordersCount,
        members: acc.members + r.newMembers,
      }),
      { productRev: 0, clinicRev: 0, commissions: 0, orders: 0, members: 0 },
    );
  }, [monthlyReports]);

  const maxChartVal = useMemo(() => {
    let max = 100000;
    for (const r of monthlyReports) {
      max = Math.max(max, r.productRevenue, r.clinicRevenue, r.totalCommissionPaid);
    }
    return max;
  }, [monthlyReports]);

  if (!isStaffOrAdmin) {
    return (
      <div className="rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] p-10 text-center">
        <ShieldCheck className="mx-auto h-8 w-8 text-[#5A7261]" />
        <h2 className="mt-3 text-lg font-semibold text-[#0F2417]">Restricted Admin &amp; Staff Console</h2>
        <p className="mx-auto mt-1 max-w-md text-sm text-[#43594A]">
          Role-Based Access Control (RBAC) requires an Administrator or Therapist account to access system management and website controls.
        </p>
      </div>
    );
  }

  const handleExportCsv = () => {
    const header = [
      'MonthKey',
      'Label',
      'ProductRevenueINR',
      'ClinicRevenueINR',
      'TotalCommissionPaidINR',
      'NewMembers',
      'OrdersCount',
      'PayoutsApproved',
    ].join(',');
    const rows = monthlyReports.map((r) =>
      [
        r.monthKey,
        `"${r.label}"`,
        r.productRevenue,
        r.clinicRevenue,
        r.totalCommissionPaid,
        r.newMembers,
        r.ordersCount,
        r.payoutsApproved,
      ].join(','),
    );
    const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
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
      showToast('Image compressed and ready to save.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to process image.');
    } finally {
      e.target.value = '';
    }
  };

  const handleUpdateDepositQr = async (nextQrUrl: string) => {
    if (!isAdmin) return;
    setDepositQrUrl(nextQrUrl);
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
        depositQrUrl: nextQrUrl.trim(),
      });
      setCfgDirty(false);
    } catch (err) {
      setDepositQrUrl(systemConfig.depositQrUrl || '');
      const msg = err instanceof Error ? err.message : 'Unable to save Deposit QR & account settings.';
      setCfgError(msg);
      showToast(msg);
    } finally {
      setCfgSaving(false);
    }
  };

  const resetCatalogForm = () => {
    setEditingCatId(null);
    setCatTitle('');
    setCatSubtitle('');
    setCatType('product');
    setCatCategory('Ayurvedic Formulation');
    setCatPrice('1500');
    setCatCommission('200');
    setCatStock('50');
    setCatImageUrl(PRESET_GALLERY_IMAGES[4].url);
    setCatInStock(true);
  };

  const startEditCatalog = (itemId: string) => {
    const found = catalog.find((c) => c.id === itemId);
    if (!found) return;
    setEditingCatId(found.id);
    setCatTitle(found.title);
    setCatSubtitle(found.subtitle || '');
    setCatType(found.type);
    setCatCategory(found.category);
    setCatPrice(String(found.price));
    setCatCommission(String(found.directCommission));
    setCatStock(String(found.stock));
    setCatImageUrl(found.imageUrl);
    setCatInStock(found.inStock);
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
        subtitle: catSubtitle.trim() || `${catCategory} offering with ₹${commAmt} direct commission.`,
        category: catCategory.trim(),
        price: Math.max(1, Number(catPrice) || 100),
        directCommission: commAmt,
        durationMin: catType === 'service' ? 40 : 0,
        stock: Math.max(0, Number(catStock) || 0),
        imageUrl: catImageUrl.trim() || PRESET_GALLERY_IMAGES[4].url,
        inStock: catInStock,
      });
      resetCatalogForm();
    } finally {
      setCatSaving(false);
    }
  };

  const resetPackageForm = () => {
    setEditingPkgId(null);
    setPkgOrder(String(jointCarePackages.length + 1));
    setPkgName('');
    setPkgIncludes('');
    setPkgShortIncludes('');
    setPkgKitsCount('1');
    setPkgSessionsCount('0');
    setPkgKitLasts('1 month');
    setPkgPriceInr('1499');
    setPkgHighlight('none');
    setPkgCalloutTitle('');
    setPkgCalloutNote('');
    setPkgActive(true);
  };

  const startEditPackage = (pkg: JointCarePlanPackage) => {
    setEditingPkgId(pkg.id);
    setPkgOrder(String(pkg.order ?? 1));
    setPkgName(pkg.name);
    setPkgIncludes(pkg.includes);
    setPkgShortIncludes(pkg.shortIncludes || pkg.includes);
    setPkgKitsCount(String(pkg.kitsCount));
    setPkgSessionsCount(String(pkg.sessionsCount));
    setPkgKitLasts(pkg.kitLasts);
    setPkgPriceInr(String(pkg.priceInr));
    setPkgHighlight(pkg.highlight || 'none');
    setPkgCalloutTitle(pkg.calloutTitle || '');
    setPkgCalloutNote(pkg.calloutNote || '');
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
        shortIncludes: pkgShortIncludes.trim() || pkgIncludes.trim(),
        kitsCount: Math.max(0, Math.round(Number(pkgKitsCount) || 0)),
        sessionsCount: Math.max(0, Math.round(Number(pkgSessionsCount) || 0)),
        kitLasts: pkgKitLasts.trim() || '1 month',
        priceInr: Math.max(1, Math.round(Number(pkgPriceInr) || 1499)),
        highlight: pkgHighlight === 'none' ? null : pkgHighlight,
        calloutTitle: pkgCalloutTitle.trim() || null,
        calloutNote: pkgCalloutNote.trim() || null,
        active: pkgActive,
      });
      resetPackageForm();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save package.');
    } finally {
      setPkgSaving(false);
    }
  };

  const resetHeroForm = () => {
    setEditingSlideId(null);
    setSlideOrder(String(heroSlides.length + 1));
    setSlideTitleEn('');
    setSlideTitleHi('');
    setSlideTagEn('Physiotherapy + Ayurveda');
    setSlideDescEn('');
    setSlideCtaEn('Book Physiotherapy Session');
    setSlideImageUrl(PRESET_GALLERY_IMAGES[0].url);
    setSlideTarget('service');
    setSlideActive(true);
  };

  const startEditSlide = (slide: HeroSlide) => {
    setEditingSlideId(slide.id);
    setSlideOrder(String(slide.order));
    setSlideTitleEn(slide.titleEn);
    setSlideTitleHi(slide.titleHi);
    setSlideTagEn(slide.tagEn);
    setSlideDescEn(slide.descEn);
    setSlideCtaEn(slide.ctaEn);
    setSlideImageUrl(slide.imageUrl);
    setSlideTarget(slide.filterTarget);
    setSlideActive(slide.active);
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
        titleHi: slideTitleHi.trim() || slideTitleEn.trim(),
        titleHg: existing?.titleHg || slideTitleEn.trim(),
        descEn: slideDescEn.trim() || 'Expert physiotherapy & authentic herbal wellness formulations.',
        descHi: existing?.descHi || slideDescEn.trim(),
        descHg: existing?.descHg || slideDescEn.trim(),
        ctaEn: slideCtaEn.trim() || 'Explore Offerings',
        ctaHi: existing?.ctaHi || slideCtaEn.trim(),
        ctaHg: existing?.ctaHg || slideCtaEn.trim(),
        filterTarget: slideTarget,
        active: slideActive,
      });
      resetHeroForm();
    } finally {
      setSlideSaving(false);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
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
        depositQrUrl: depositQrUrl.trim(),
      });
      setCfgDirty(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to save MLM & company deposit settings.';
      setCfgError(msg);
      showToast(msg);
    } finally {
      setCfgSaving(false);
    }
  };

  const handleLevelDraftChange = (levelNum: number, field: keyof MlmLevelTier, value: string | number) => {
    setLevelsDirty(true);
    setLevelsError(null);
    setLevelDrafts((prev) =>
      prev.map((lvl) => {
        if (lvl.level !== levelNum) return lvl;
        if (field === 'requiredDirects') {
          const cleanReq = Math.max(0, Math.min(1000, Math.round(Number(value) || 0)));
          const formatted = formatUnlockRequirementText(cleanReq);
          return {
            ...lvl,
            requiredDirects: cleanReq,
            unlockRequirement: formatted.en,
            unlockRequirementHi: formatted.hi,
          };
        }
        return { ...lvl, [field]: value };
      }),
    );
  };

  const applyCustomUnlockRule = (freeBase: number, directsPerStep: number, levelsPerStep: number) => {
    setLevelsDirty(true);
    setLevelsError(null);
    setRuleFreeBase(String(freeBase));
    setRuleDirectsStep(String(directsPerStep));
    setRuleLevelsStep(String(levelsPerStep));
    setLevelDrafts((prev) =>
      applyDirectUnlockRule(prev, {
        freeBaseLevels: freeBase,
        directsPerStep,
        levelsPerStep,
      }),
    );
  };

  const handleSaveAllLevels = async (e: React.FormEvent) => {
    e.preventDefault();
    setLevelsSaving(true);
    setLevelsError(null);
    try {
      await adminSaveMlmLevels(levelDrafts);
      setLevelsDirty(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to save 10-level commission settings.';
      setLevelsError(msg);
      showToast(msg);
    } finally {
      setLevelsSaving(false);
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

  const startEditRank = (rk: RankReward) => {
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
  const pendingWithdrawals = allWithdrawals.filter((w) => w.status === 'pending');
  const pendingWalletCount =
    (canApprovePayments ? pendingDeposits.length : 0) +
    (canApproveWithdrawals ? pendingWithdrawals.length : 0);

  const filteredDeposits = useMemo(() => {
    const q = depSearch.trim().toLowerCase();
    return [...allDeposits]
      .filter((d) => (depStatusFilter === 'all' ? true : d.status === depStatusFilter))
      .filter((d) => {
        if (!q) return true;
        return (
          d.userName.toLowerCase().includes(q) ||
          d.memberCode.toLowerCase().includes(q) ||
          d.utrNumber.toLowerCase().includes(q) ||
          (d.userEmail || '').toLowerCase().includes(q)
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
          (w.accountNumber || '').toLowerCase().includes(q) ||
          (w.settlementRef || '').toLowerCase().includes(q)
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
            email: 'network-node',
            phone: '',
            memberCode: n.memberCode,
            sponsorCode: '',
            rank: n.rank,
            walletBalance: 0,
            personalSales: n.personalSales,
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
        (m.email || '').toLowerCase().includes(q) ||
        (m.sponsorCode || '').toLowerCase().includes(q),
    );
  }, [allMembers, genealogyNodes, memberSearch]);

  const handleReviewDep = async (id: string, decision: 'approved' | 'rejected') => {
    setBusyReviewId(id);
    try {
      await adminReviewDeposit(id, decision, depNotes[id]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to review deposit.');
    } finally {
      setBusyReviewId(null);
    }
  };

  const handleReviewWd = async (id: string, decision: 'approved' | 'rejected') => {
    setBusyReviewId(id);
    try {
      await adminReviewWithdrawal(id, decision, wdRefs[id], wdNotes[id]);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to process withdrawal.');
    } finally {
      setBusyReviewId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Admin Control Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] p-4">
        <div className="flex flex-wrap items-center gap-3">
          <div>
            <h2 className="text-lg font-bold text-[#0F2417]">{t(language, 'adminPanel')}</h2>
            <p className="text-xs text-[#43594A]">
              {isAdmin ? 'Full website CMS & Wallet/MLM control' : 'Limited Approval Workspace'}{' '}
              <span aria-hidden="true">·</span>{' '}
              {isAdmin
                ? 'Super Admin'
                : isSubAdmin
                  ? `Operations Desk (${[
                      canApprovePayments ? 'Payments' : null,
                      canApproveWithdrawals ? 'Withdrawals' : null,
                    ]
                      .filter(Boolean)
                      .join(' + ')})`
                  : 'Clinic Therapist'}
            </p>
          </div>
          <button
            type="button"
            disabled={refreshingAdmin}
            onClick={() => void handleRefreshAdmin(false)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#C7D7C0] bg-white px-3 py-1.5 text-xs font-semibold text-[#14532D] hover:bg-[#ECF2E8] disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshingAdmin ? 'animate-spin' : ''}`} />
            {refreshingAdmin ? 'Syncing...' : 'Refresh'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#DCE7D6] p-1">
          {(isAdmin
            ? ([
                { id: 'analytics', label: 'Reports', icon: BarChart3 },
                {
                  id: 'wallet',
                  label: pendingWalletCount > 0 ? `Wallet (${pendingWalletCount})` : 'Deposits & Payouts',
                  icon: Wallet,
                },
                { id: 'hero', label: 'Hero Slider', icon: ImageIcon },
                { id: 'catalog', label: 'Products & Price', icon: PackagePlus },
                { id: 'packages', label: 'Packages', icon: PackageCheck },
                { id: 'mlm', label: 'MLM & 10-Levels', icon: Layers },
                { id: 'ranks', label: 'Rank Rewards', icon: Award },
                { id: 'franchise', label: 'Franchise & Map', icon: Building2 },
                { id: 'rbac', label: 'Admins & Members', icon: Users },
              ] as const)
            : ([
                {
                  id: 'wallet',
                  label: pendingWalletCount > 0 ? `Approvals (${pendingWalletCount})` : 'Deposits & Payouts',
                  icon: Wallet,
                },
              ] as const)
          ).map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  activeTab === tab.id
                    ? 'bg-[#14532D] text-white shadow-xs'
                    : tab.id === 'wallet' && pendingWalletCount > 0
                      ? 'bg-[#FEF3C7] text-[#92400E] font-semibold'
                      : 'text-[#2E4B38] hover:text-[#0F2417]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: MONTHLY ANALYTICS */}
      {activeTab === 'analytics' && (
        <div className="space-y-6">
          {pendingWalletCount > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-300 bg-amber-50 px-5 py-3.5">
              <div className="text-xs text-amber-950">
                <strong>Action Required:</strong> {pendingDeposits.length} Deposit UTR submission(s) and{' '}
                {pendingWithdrawals.length} Income Withdrawal request(s) waiting for Admin verification.
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('wallet')}
                className="rounded-lg bg-[#14532D] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#0F3F22]"
              >
                Review Deposits &amp; Payouts
              </button>
            </div>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] p-5">
              <p className="text-xs text-[#43594A]">Product Revenue (6M)</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#0F2417] tabular-nums">
                {formatINR(totals.productRev)}
              </p>
            </div>
            <div className="rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] p-5">
              <p className="text-xs text-[#43594A]">Clinic Revenue (6M)</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#14532D] tabular-nums">
                {formatINR(totals.clinicRev)}
              </p>
            </div>
            <div className="rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] p-5">
              <p className="text-xs text-[#43594A]">Commissions Disbursed</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#0F2417] tabular-nums">
                {formatINR(totals.commissions)}
              </p>
            </div>
            <div className="rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] p-5">
              <p className="text-xs text-[#43594A]">Verified Orders &amp; New Partners</p>
              <p className="mt-1 font-mono text-2xl font-semibold text-[#0F2417] tabular-nums">
                {totals.orders} / +{totals.members}
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-semibold text-[#0F2417]">{t(language, 'monthlyAnalytics')}</h3>
                <p className="text-xs text-[#43594A]">
                  Product Sales vs Clinic Bookings vs Direct Commission Payouts
                </p>
              </div>
              <div className="flex items-center gap-4 text-xs">
                <span className="inline-flex items-center gap-1.5 text-[#2E4B38]">
                  <span className="h-2.5 w-2.5 rounded-xs bg-[#0B311A]" /> Product
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#2E4B38]">
                  <span className="h-2.5 w-2.5 rounded-xs bg-[#166534]" /> Clinic
                </span>
                <span className="inline-flex items-center gap-1.5 text-[#2E4B38]">
                  <span className="h-2.5 w-2.5 rounded-xs bg-[#D99B16]" /> Commission
                </span>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#C7D7C0] bg-[#ECF2E8] px-3 py-1.5 font-medium text-[#2E4B38] hover:bg-[#DCE7D6]"
                >
                  <Download className="h-3.5 w-3.5" />
                  {t(language, 'exportCsv')}
                </button>
              </div>
            </div>

            <div className="mt-6 overflow-x-auto">
              <svg viewBox="0 0 720 240" className="h-60 w-full min-w-[540px]">
                {[0.25, 0.5, 0.75, 1].map((step) => {
                  const y = 200 - step * 170;
                  return (
                    <g key={step}>
                      <line x1="56" y1={y} x2="700" y2={y} stroke="#DCE6D8" strokeDasharray="3 3" />
                      <text x="4" y={y + 4} className="fill-[#6B8573] text-[10px] font-mono">
                        {Math.round((maxChartVal * step) / 1000)}k
                      </text>
                    </g>
                  );
                })}
                {monthlyReports.map((rep, idx) => {
                  const groupX = 76 + idx * 104;
                  const pHeight = Math.max(4, (rep.productRevenue / maxChartVal) * 170);
                  const cHeight = Math.max(4, (rep.clinicRevenue / maxChartVal) * 170);
                  const mHeight = Math.max(4, (rep.totalCommissionPaid / maxChartVal) * 170);
                  const isHover = hoveredMonth === rep.monthKey;

                  return (
                    <g
                      key={rep.monthKey}
                      onMouseEnter={() => setHoveredMonth(rep.monthKey)}
                      onMouseLeave={() => setHoveredMonth(null)}
                      className="cursor-pointer"
                    >
                      <rect
                        x={groupX}
                        y={200 - pHeight}
                        width="20"
                        height={pHeight}
                        rx="3"
                        fill={isHover ? '#071F10' : '#0B311A'}
                      />
                      <rect
                        x={groupX + 24}
                        y={200 - cHeight}
                        width="20"
                        height={cHeight}
                        rx="3"
                        fill={isHover ? '#14532D' : '#166534'}
                      />
                      <rect
                        x={groupX + 48}
                        y={200 - mHeight}
                        width="20"
                        height={mHeight}
                        rx="3"
                        fill="#D99B16"
                      />
                      <text x={groupX + 34} y="222" textAnchor="middle" className="fill-[#43594A] text-[11px]">
                        {rep.label}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            <div className="mt-6 overflow-x-auto border-t border-[#DCE6D6] pt-4">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#C7D7C0] text-xs text-[#43594A]">
                    <th className="py-2 font-medium">Month</th>
                    <th className="py-2 text-right font-medium">Product Sales</th>
                    <th className="py-2 text-right font-medium">Clinic Revenue</th>
                    <th className="py-2 text-right font-medium">Commissions</th>
                    <th className="py-2 text-right font-medium">New Members</th>
                    <th className="py-2 text-right font-medium">Orders</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE6D6]">
                  {monthlyReports.map((r) => (
                    <tr key={r.monthKey} className="hover:bg-[#E9F0E4]">
                      <td className="py-2.5 text-xs font-semibold text-[#0F2417]">{r.label}</td>
                      <td className="py-2.5 text-right font-mono text-xs text-[#2E4B38] tabular-nums">
                        {formatINR(r.productRevenue)}
                      </td>
                      <td className="py-2.5 text-right font-mono text-xs text-[#14532D] tabular-nums">
                        {formatINR(r.clinicRevenue)}
                      </td>
                      <td className="py-2.5 text-right font-mono text-xs text-amber-700 tabular-nums">
                        {formatINR(r.totalCommissionPaid)}
                      </td>
                      <td className="py-2.5 text-right font-mono text-xs text-[#2E4B38] tabular-nums">
                        +{r.newMembers}
                      </td>
                      <td className="py-2.5 text-right font-mono text-xs text-[#0F2417] tabular-nums">
                        {r.ordersCount}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB: WALLET APPROVALS (COMPANY QR CONTROL FOR MAIN ADMIN + DEPOSITS/WITHDRAWALS BY PERMISSION) */}
      {activeTab === 'wallet' && (
        <div className="space-y-6">
          {/* Admin Quick Deposit UPI QR & Bank Control (Main Admin Only) */}
          {isAdmin && (
          <form
            onSubmit={handleSaveConfig}
            className="rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] p-5"
          >
            <div className="flex flex-col gap-5 lg:flex-row lg:items-center">
              <div className="flex items-center gap-4 shrink-0">
                <DepositQrCard
                  upiId={companyUpiId}
                  accountName={companyAccountName}
                  depositQrUrl={depositQrUrl}
                  size={104}
                />
                <div className="space-y-2">
                  <div className="flex items-center gap-1.5 text-sm font-semibold text-[#0F2417]">
                    <QrCode className="h-4 w-4 text-[#14532D]" />
                    <span>Company Deposit QR &amp; UPI Control</span>
                  </div>
                  <p className="max-w-xs text-[11px] text-[#43594A]">
                    Users see this live QR &amp; copiable UPI ID when depositing. Upload your PhonePe/GPay/Bank QR photo or use the auto-generated UPI QR.
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#C7D7C0] bg-[#ECF2E8] px-3 py-1.5 text-xs font-semibold text-[#14532D] hover:bg-[#DCE7D6]">
                      <Upload className="h-3.5 w-3.5" />
                      {depositQrUrl ? 'Change QR Photo' : 'Upload Custom QR'}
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
                        className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-100"
                      >
                        Reset to Auto QR
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid flex-1 grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <label className="block text-[11px] font-medium text-[#2E4B38]">Company UPI ID</label>
                  <input
                    type="text"
                    value={companyUpiId}
                    onChange={(e) => {
                      setCfgDirty(true);
                      setCfgError(null);
                      setCompanyUpiId(e.target.value);
                    }}
                    placeholder="sandhyaherbs@sbi"
                    className="mt-1 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 py-1.5 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#2E4B38]">Account Holder</label>
                  <input
                    type="text"
                    value={companyAccountName}
                    onChange={(e) => {
                      setCfgDirty(true);
                      setCfgError(null);
                      setCompanyAccountName(e.target.value);
                    }}
                    className="mt-1 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#2E4B38]">Bank Name</label>
                  <input
                    type="text"
                    value={companyBankName}
                    onChange={(e) => {
                      setCfgDirty(true);
                      setCfgError(null);
                      setCompanyBankName(e.target.value);
                    }}
                    className="mt-1 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 py-1.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#2E4B38]">Account Number</label>
                  <input
                    type="text"
                    value={companyAccountNumber}
                    onChange={(e) => {
                      setCfgDirty(true);
                      setCfgError(null);
                      setCompanyAccountNumber(e.target.value);
                    }}
                    className="mt-1 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 py-1.5 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-[#2E4B38]">IFSC Code</label>
                  <input
                    type="text"
                    value={companyIfsc}
                    onChange={(e) => {
                      setCfgDirty(true);
                      setCfgError(null);
                      setCompanyIfsc(e.target.value.toUpperCase());
                    }}
                    className="mt-1 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 py-1.5 font-mono text-xs uppercase"
                  />
                </div>
                <div className="flex items-end">
                  <button
                    type="submit"
                    disabled={!isAdmin || cfgSaving}
                    className="w-full rounded-xl bg-[#0B311A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#14532D] disabled:opacity-50"
                  >
                    {cfgSaving
                      ? 'Saving...'
                      : cfgDirty
                        ? 'Save QR & UPI Details *'
                        : 'Save QR & UPI Details'}
                  </button>
                </div>
              </div>
            </div>
            {cfgError && (
              <p className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                {cfgError}
              </p>
            )}
          </form>
          )}

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Deposit Requests — Compact Scrollable List */}
            {canApprovePayments ? (
            <div className="lg:col-span-6 rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-[#0F2417]">
                    Deposit Requests — UTR List ({pendingDeposits.length} Pending)
                  </h3>
                  <p className="text-[11px] text-[#43594A]">
                    Click any row to review UTR, screenshot &amp; approve/reject.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-semibold text-[#14532D]">
                    Total: {allDeposits.length}
                  </span>
                  <button
                    type="button"
                    disabled={refreshingAdmin}
                    onClick={() => void handleRefreshAdmin(false)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#C7D7C0] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#14532D] hover:bg-[#ECF2E8] disabled:opacity-50"
                  >
                    <RefreshCw className={`h-3 w-3 ${refreshingAdmin ? 'animate-spin' : ''}`} />
                    {refreshingAdmin ? '...' : 'Refresh'}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[160px]">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5A7261]" />
                  <input
                    type="text"
                    value={depSearch}
                    onChange={(e) => setDepSearch(e.target.value)}
                    placeholder="Search name, ID or UTR..."
                    className="h-8 w-full rounded-lg border border-[#C7D7C0] bg-white pl-8 pr-2.5 text-xs"
                  />
                </div>
                <div className="flex items-center gap-1">
                  {(['all', 'pending', 'approved', 'rejected'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setDepStatusFilter(st)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold capitalize transition-colors ${
                        depStatusFilter === st
                          ? 'bg-[#14532D] text-white'
                          : 'bg-[#ECF2E8] text-[#2E4B38] hover:bg-[#DCE7D6]'
                      }`}
                    >
                      {st === 'pending' ? `Pending (${pendingDeposits.length})` : st}
                    </button>
                  ))}
                </div>
              </div>

              {filteredDeposits.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#43594A]">No deposit requests match this filter.</p>
              ) : (
                <div className="max-h-[460px] overflow-y-auto divide-y divide-[#DCE6D6] rounded-xl border border-[#C7D7C0] bg-white">
                  {filteredDeposits.map((dep) => {
                    const isOrderDeposit = Boolean(dep.senderNote?.includes('[OrderID:'));
                    const isExpanded = expandedDepId === dep.id;
                    return (
                      <div
                        key={dep.id}
                        className={dep.status === 'pending' ? 'bg-[#FFFDF5]' : 'bg-white'}
                      >
                        <div className="flex items-center justify-between gap-2 px-3 py-2.5 text-xs hover:bg-[#F7FAF3]">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="truncate font-semibold text-[#0F2417]">{dep.userName}</span>
                              <span className="font-mono text-[11px] font-bold text-[#14532D]">
                                ({dep.memberCode})
                              </span>
                              <span
                                className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                                  isOrderDeposit
                                    ? 'bg-[#14532D] text-[#FACC15]'
                                    : 'bg-[#ECF2E8] text-[#14532D]'
                                }`}
                              >
                                {isOrderDeposit ? 'Order' : 'Wallet'}
                              </span>
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-[#43594A]">
                              <span className="font-mono font-semibold text-[#0F2417]">
                                UTR: {dep.utrNumber}
                              </span>
                              <button
                                type="button"
                                onClick={async () => {
                                  await copyToClipboard(dep.utrNumber);
                                  showToast(`UTR ${dep.utrNumber} copied.`);
                                }}
                                title="Copy UTR"
                                className="inline-flex items-center gap-0.5 rounded bg-[#ECF2E8] px-1.5 py-0.5 text-[10px] font-semibold text-[#14532D] hover:bg-[#DCE7D6]"
                              >
                                <Copy className="h-2.5 w-2.5" /> Copy
                              </button>
                              {dep.proofImageUrl && (
                                <button
                                  type="button"
                                  onClick={() => setPreviewProofUrl(dep.proofImageUrl || null)}
                                  className="inline-flex items-center gap-0.5 rounded bg-[#ECF2E8] px-1.5 py-0.5 text-[10px] font-semibold text-[#14532D] hover:bg-[#DCE7D6]"
                                >
                                  <ImageIcon className="h-2.5 w-2.5" /> Photo
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <div className="text-right">
                              <p className="font-mono text-xs font-bold text-[#14532D] tabular-nums">
                                {formatINR(dep.amount)}
                              </p>
                              <span
                                className={`inline-block rounded px-1.5 py-0.5 text-[9.5px] font-bold uppercase ${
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
                              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold ${
                                dep.status === 'pending'
                                  ? 'bg-[#14532D] text-white hover:bg-[#0F3F22]'
                                  : 'border border-[#C7D7C0] bg-[#F7FAF3] text-[#14532D] hover:bg-[#ECF2E8]'
                              }`}
                            >
                              {dep.status === 'pending' ? 'Review' : 'Details'}
                              {isExpanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                            </button>
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="border-t border-[#DCE6D6] bg-[#F7FAF3] px-3.5 py-3 text-xs space-y-2">
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#43594A]">
                              <span>Email: {dep.userEmail || '—'}</span>
                              <span>Mode: {dep.paymentMode.toUpperCase()}</span>
                            </div>
                            {dep.senderNote && (
                              <p className="text-[11px] text-[#0F2417]">Sender Note: {dep.senderNote}</p>
                            )}
                            {dep.status === 'pending' ? (
                              <div className="space-y-2 pt-1">
                                <input
                                  type="text"
                                  value={depNotes[dep.id] || ''}
                                  onChange={(e) => setDepNotes((p) => ({ ...p, [dep.id]: e.target.value }))}
                                  placeholder="Admin remark (e.g. UTR matched in SBI statement)"
                                  className="w-full rounded-lg border border-[#C7D7C0] bg-white px-3 py-1.5 text-xs"
                                />
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    disabled={!canApprovePayments || busyReviewId === dep.id}
                                    onClick={() => handleReviewDep(dep.id, 'approved')}
                                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#14532D] py-1.5 text-xs font-semibold text-white hover:bg-[#0F3F22] disabled:opacity-50"
                                  >
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    Approve &amp; Credit {formatINR(dep.amount)}
                                  </button>
                                  <button
                                    type="button"
                                    disabled={!canApprovePayments || busyReviewId === dep.id}
                                    onClick={() => handleReviewDep(dep.id, 'rejected')}
                                    className="inline-flex items-center justify-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                                  >
                                    <XCircle className="h-3.5 w-3.5" />
                                    Reject
                                  </button>
                                </div>
                              </div>
                            ) : (
                              dep.adminNote && (
                                <p className="text-[11px] text-[#43594A]">Admin Note: {dep.adminNote}</p>
                              )
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
            ) : (
              <div className="lg:col-span-6 rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] p-6 text-xs text-[#43594A]">
                <h3 className="text-base font-semibold text-[#0F2417]">Deposit &amp; Order UTR Approvals</h3>
                <p className="mt-2">
                  Access limited: Your account is assigned to Withdrawal Approvals only.
                </p>
              </div>
            )}

            {/* Withdrawal Requests — Compact Scrollable List */}
            {canApproveWithdrawals ? (
            <div className="lg:col-span-6 rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base font-semibold text-[#0F2417]">
                    Income Withdrawal List ({pendingWithdrawals.length} Pending)
                  </h3>
                  <p className="text-[11px] text-[#43594A]">
                    Click Review on any pending row to copy account, enter Ref &amp; pay.
                  </p>
                </div>
                <span className="font-mono text-xs font-semibold text-[#14532D]">
                  Total: {allWithdrawals.length}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative flex-1 min-w-[160px]">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5A7261]" />
                  <input
                    type="text"
                    value={wdSearch}
                    onChange={(e) => setWdSearch(e.target.value)}
                    placeholder="Search name, ID, UPI or A/c..."
                    className="h-8 w-full rounded-lg border border-[#C7D7C0] bg-white pl-8 pr-2.5 text-xs"
                  />
                </div>
                <div className="flex items-center gap-1">
                  {(['all', 'pending', 'approved', 'rejected'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setWdStatusFilter(st)}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold capitalize transition-colors ${
                        wdStatusFilter === st
                          ? 'bg-[#14532D] text-white'
                          : 'bg-[#ECF2E8] text-[#2E4B38] hover:bg-[#DCE7D6]'
                      }`}
                    >
                      {st === 'pending'
                        ? `Pending (${pendingWithdrawals.length})`
                        : st === 'approved'
                          ? 'Paid'
                          : st === 'rejected'
                            ? 'Refunded'
                            : 'All'}
                    </button>
                  ))}
                </div>
              </div>

              {filteredWithdrawals.length === 0 ? (
                <p className="py-6 text-center text-xs text-[#43594A]">No withdrawal requests match this filter.</p>
              ) : (
                <div className="max-h-[460px] overflow-y-auto divide-y divide-[#DCE6D6] rounded-xl border border-[#C7D7C0] bg-white">
                  {filteredWithdrawals.map((wd) => {
                    const isExpanded = expandedWdId === wd.id;
                    const payoutCopyText =
                      wd.payoutMethod === 'upi'
                        ? wd.upiId || ''
                        : `${wd.accountHolder || ''} | ${wd.accountNumber || ''} | ${wd.ifscCode || ''}`;
                    return (
                      <div
                        key={wd.id}
                        className={wd.status === 'pending' ? 'bg-[#FFFDF5]' : 'bg-white'}
                      >
                        <div className="flex items-center justify-between gap-2 px-3 py-2.5 text-xs hover:bg-[#F7FAF3]">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="truncate font-semibold text-[#0F2417]">{wd.userName}</span>
                              <span className="font-mono text-[11px] font-bold text-[#14532D]">
                                ({wd.memberCode})
                              </span>
                              <span className="rounded bg-[#ECF2E8] px-1.5 py-0.5 text-[9px] font-bold uppercase text-[#14532D]">
                                {wd.payoutMethod}
                              </span>
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-[#43594A]">
                              <span className="truncate font-mono font-semibold text-[#0F2417]">
                                {wd.payoutMethod === 'upi'
                                  ? wd.upiId
                                  : `A/c ${wd.accountNumber} · ${wd.ifscCode}`}
                              </span>
                              <button
                                type="button"
                                onClick={async () => {
                                  await copyToClipboard(payoutCopyText);
                                  showToast('Payout account details copied.');
                                }}
                                title="Copy payout details"
                                className="inline-flex items-center gap-0.5 rounded bg-[#ECF2E8] px-1.5 py-0.5 text-[10px] font-semibold text-[#14532D] hover:bg-[#DCE7D6]"
                              >
                                <Copy className="h-2.5 w-2.5" /> Copy
                              </button>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <div className="text-right">
                              <p className="font-mono text-xs font-bold text-amber-800 tabular-nums">
                                {formatINR(wd.amount)}
                              </p>
                              <span
                                className={`inline-block rounded px-1.5 py-0.5 text-[9.5px] font-bold uppercase ${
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
                              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold ${
                                wd.status === 'pending'
                                  ? 'bg-[#14532D] text-white hover:bg-[#0F3F22]'
                                  : 'border border-[#C7D7C0] bg-[#F7FAF3] text-[#14532D] hover:bg-[#ECF2E8]'
                              }`}
                            >
                              {wd.status === 'pending' ? 'Review' : 'Details'}
                              {isExpanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                            </button>
                          </div>
                        </div>

                        {isExpanded && (
                          <div className="border-t border-[#DCE6D6] bg-[#F7FAF3] px-3.5 py-3 text-xs space-y-2">
                            <div className="text-[11px] text-[#0F2417]">
                              {wd.payoutMethod === 'upi' ? (
                                <p>UPI ID: <strong className="font-mono">{wd.upiId}</strong></p>
                              ) : (
                                <p>
                                  Holder: <strong>{wd.accountHolder}</strong> {wd.bankName ? `(${wd.bankName})` : ''} · A/c:{' '}
                                  <strong className="font-mono">{wd.accountNumber}</strong> · IFSC:{' '}
                                  <strong className="font-mono">{wd.ifscCode}</strong>
                                </p>
                              )}
                            </div>

                            {wd.status === 'pending' ? (
                              <div className="space-y-2 pt-1">
                                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                                  <input
                                    type="text"
                                    value={wdRefs[wd.id] || ''}
                                    onChange={(e) => setWdRefs((p) => ({ ...p, [wd.id]: e.target.value }))}
                                    placeholder="Payout UTR / Settlement Ref (Optional)"
                                    className="w-full rounded-lg border border-[#C7D7C0] bg-white px-3 py-1.5 font-mono text-xs"
                                  />
                                  <input
                                    type="text"
                                    value={wdNotes[wd.id] || ''}
                                    onChange={(e) => setWdNotes((p) => ({ ...p, [wd.id]: e.target.value }))}
                                    placeholder="Remark / Rejection Reason"
                                    className="w-full rounded-lg border border-[#C7D7C0] bg-white px-3 py-1.5 text-xs"
                                  />
                                </div>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    disabled={!canApproveWithdrawals || busyReviewId === wd.id}
                                    onClick={() => handleReviewWd(wd.id, 'approved')}
                                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#14532D] py-1.5 text-xs font-semibold text-white hover:bg-[#0F3F22] disabled:opacity-50"
                                  >
                                    <CheckCircle2 className="h-3.5 w-3.5" />
                                    Approve &amp; Mark Paid
                                  </button>
                                  <button
                                    type="button"
                                    disabled={!canApproveWithdrawals || busyReviewId === wd.id}
                                    onClick={() => handleReviewWd(wd.id, 'rejected')}
                                    className="inline-flex items-center justify-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                                  >
                                    <XCircle className="h-3.5 w-3.5" />
                                    Reject &amp; Refund
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <p className="text-[11px] text-[#43594A]">
                                {wd.settlementRef ? `Settlement Ref: ${wd.settlementRef} · ` : ''}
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
            ) : (
              <div className="lg:col-span-6 rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] p-6 text-xs text-[#43594A]">
                <h3 className="text-base font-semibold text-[#0F2417]">Income Withdrawal Approvals</h3>
                <p className="mt-2">
                  Access limited: Your account is assigned to Payment UTR approvals only.
                </p>
              </div>
            )}
          </div>

          {/* Customer Orders Queue (Manual Payment Status & Fulfillment) */}
          {canApprovePayments && (
          <div className="rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-[#0F2417]">
                  Customer Product &amp; Clinic Orders ({allOrders.length})
                </h3>
                <p className="text-xs text-[#43594A]">
                  Orders paid via QR/UPI + UTR confirm automatically when you approve their UTR above; mark Confirmed orders Completed once fulfilled/shipped.
                </p>
              </div>
            </div>
            {allOrders.length === 0 ? (
              <p className="mt-4 text-sm text-[#43594A]">No orders placed yet.</p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#C7D7C0] text-[#43594A]">
                      <th className="py-2 font-medium">Customer</th>
                      <th className="py-2 font-medium">Items</th>
                      <th className="py-2 font-medium">UTR / Ref</th>
                      <th className="py-2 text-right font-medium">Amount</th>
                      <th className="py-2 text-right font-medium">Payment</th>
                      <th className="py-2 text-right font-medium">Order Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#DCE6D6]">
                    {allOrders.slice(0, 25).map((ord) => (
                      <tr key={ord.id} className="hover:bg-[#E9F0E4]">
                        <td className="py-2.5">
                          <span className="font-semibold text-[#0F2417]">{ord.customerName}</span>{' '}
                          <span className="font-mono text-[11px] text-[#14532D]">({ord.memberCode})</span>
                        </td>
                        <td className="py-2.5 max-w-[220px] truncate text-[#2E4B38]">{ord.summary}</td>
                        <td className="py-2.5 font-mono text-[#0F2417]">{ord.gatewayRef}</td>
                        <td className="py-2.5 text-right font-mono font-bold text-[#0F2417] tabular-nums">
                          {formatINR(ord.subtotal)}
                        </td>
                        <td className="py-2.5 text-right">
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                              ord.paymentStatus === 'paid'
                                ? 'bg-emerald-100 text-emerald-800'
                                : ord.paymentStatus === 'failed'
                                  ? 'bg-rose-100 text-rose-800'
                                  : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {ord.paymentStatus === 'pending' ? 'Pending UTR' : ord.paymentStatus}
                          </span>
                        </td>
                        <td className="py-2.5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <span className="font-semibold capitalize text-[#0F2417]">{ord.status}</span>
                            {ord.status === 'confirmed' && ord.paymentStatus === 'paid' && (
                              <button
                                type="button"
                                disabled={!isAdmin}
                                onClick={() => adminSetOrderStatus(ord.id, 'completed')}
                                className="rounded bg-[#14532D] px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-[#0F3F22]"
                              >
                                Mark Completed
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          )}
        </div>
      )}

      {/* TAB 2: HERO SECTION MANAGER */}
      {activeTab === 'hero' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5 rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#0F2417]">
                {editingSlideId ? 'Edit Hero Slide' : 'Add New Hero Slide'}
              </h3>
              {editingSlideId && (
                <button
                  type="button"
                  onClick={resetHeroForm}
                  className="text-xs font-semibold text-[#14532D] hover:underline"
                >
                  + New Slide
                </button>
              )}
            </div>

            <form onSubmit={handleSaveSlide} className="mt-4 space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#2E4B38]">Slide Order</label>
                  <input
                    type="number"
                    min="0"
                    max="50"
                    value={slideOrder}
                    onChange={(e) => setSlideOrder(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#DCE6D8] bg-[#FCFDFA] px-3 py-2 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2E4B38]">CTA Target</label>
                  <select
                    value={slideTarget}
                    onChange={(e) => setSlideTarget(e.target.value as HeroSlide['filterTarget'])}
                    className="mt-1 w-full rounded-xl border border-[#DCE6D8] bg-[#FCFDFA] px-3 py-2 text-sm"
                  >
                    <option value="service">Clinic Sessions</option>
                    <option value="product">Products Shop</option>
                    <option value="plan">10-Level MLM Plan</option>
                    <option value="tree">Genealogy Tree</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#2E4B38]">Headline (English)</label>
                <input
                  type="text"
                  value={slideTitleEn}
                  onChange={(e) => setSlideTitleEn(e.target.value)}
                  placeholder="e.g. Ayurvedic Joint & Spine Relief"
                  className="mt-1 w-full rounded-xl border border-[#DCE6D8] bg-[#FCFDFA] px-3 py-2 text-sm"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#2E4B38]">Headline (Hindi)</label>
                <input
                  type="text"
                  value={slideTitleHi}
                  onChange={(e) => setSlideTitleHi(e.target.value)}
                  placeholder="हिन्दी शीर्षक (वैकल्पिक)"
                  className="mt-1 w-full rounded-xl border border-[#DCE6D8] bg-[#FCFDFA] px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#2E4B38]">Badge / Tagline</label>
                  <input
                    type="text"
                    value={slideTagEn}
                    onChange={(e) => setSlideTagEn(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#DCE6D8] bg-[#FCFDFA] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2E4B38]">CTA Button Label</label>
                  <input
                    type="text"
                    value={slideCtaEn}
                    onChange={(e) => setSlideCtaEn(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#DCE6D8] bg-[#FCFDFA] px-3 py-2 text-sm"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#2E4B38]">Subtitle Description</label>
                <textarea
                  rows={2}
                  value={slideDescEn}
                  onChange={(e) => setSlideDescEn(e.target.value)}
                  placeholder="Short description shown on hero banner..."
                  className="mt-1 w-full rounded-xl border border-[#DCE6D8] bg-[#FCFDFA] px-3 py-2 text-sm"
                />
              </div>

              {/* Hero Image Upload + URL + Preset */}
              <div>
                <label className="block text-xs font-medium text-[#2E4B38]">Hero Banner Image</label>
                <div className="mt-1.5 flex items-center gap-3">
                  <img
                    src={slideImageUrl}
                    alt="Hero slide preview"
                    referrerPolicy="no-referrer"
                    className="h-14 w-24 shrink-0 rounded-lg border border-[#C7D7C0] object-cover bg-[#E9F0E4]"
                  />
                  <div className="flex-1 space-y-1.5">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#C7D7C0] bg-[#ECF2E8] px-3 py-1.5 text-xs font-semibold text-[#14532D] hover:bg-[#DCE7D6]">
                      <Upload className="h-3.5 w-3.5" />
                      Upload Photo
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleUploadImage(e, setSlideImageUrl)}
                      />
                    </label>
                    <select
                      value=""
                      onChange={(e) => e.target.value && setSlideImageUrl(e.target.value)}
                      className="block w-full rounded-lg border border-[#DCE6D8] bg-[#FCFDFA] px-2.5 py-1 text-xs"
                    >
                      <option value="">Or pick preset gallery photo...</option>
                      {PRESET_GALLERY_IMAGES.map((img) => (
                        <option key={img.url} value={img.url}>
                          {img.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <input
                  type="text"
                  value={slideImageUrl}
                  onChange={(e) => setSlideImageUrl(e.target.value)}
                  placeholder="Paste image URL or upload above"
                  className="mt-1.5 w-full rounded-xl border border-[#DCE6D8] bg-[#FCFDFA] px-3 py-1.5 font-mono text-xs"
                  required
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-[#0F2417]">
                <input
                  type="checkbox"
                  checked={slideActive}
                  onChange={(e) => setSlideActive(e.target.checked)}
                  className="h-4 w-4 rounded border-[#C7D7C0] text-[#14532D]"
                />
                Slide visible on public homepage
              </label>

              <button
                type="submit"
                disabled={!isAdmin || slideSaving}
                className="w-full rounded-xl bg-[#14532D] py-2.5 text-sm font-medium text-white hover:bg-[#0F3F22] disabled:opacity-50"
              >
                {slideSaving ? 'Saving Slide...' : editingSlideId ? 'Update Hero Slide' : 'Publish Hero Slide'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] p-6">
            <h3 className="text-base font-semibold text-[#0F2417]">
              Live Hero Slider Banners ({heroSlides.length})
            </h3>
            <div className="mt-4 divide-y divide-[#DCE6D6]">
              {heroSlides.map((slide) => (
                <div key={slide.id} className="flex items-center justify-between gap-4 py-3.5">
                  <div className="flex min-w-0 items-center gap-3">
                    <img
                      src={slide.imageUrl}
                      alt={slide.titleEn}
                      referrerPolicy="no-referrer"
                      className="h-14 w-24 shrink-0 rounded-lg border border-[#C7D7C0] object-cover bg-[#E9F0E4]"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#0F2417]">
                        #{slide.order} · {slide.titleEn}
                      </p>
                      <p className="truncate text-xs text-[#43594A]">
                        CTA: {slide.ctaEn} · Target: {slide.filterTarget} ·{' '}
                        <span className={slide.active ? 'text-[#166534] font-semibold' : 'text-amber-700'}>
                          {slide.active ? 'Active' : 'Hidden'}
                        </span>
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => startEditSlide(slide)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#C7D7C0] bg-[#FCFDFA] px-2.5 py-1.5 text-xs font-medium text-[#0F2417] hover:bg-[#E9F0E4]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={!isAdmin || heroSlides.length <= 1}
                      onClick={() => adminDeleteHeroSlide(slide.id)}
                      aria-label="Delete slide"
                      className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100 disabled:opacity-40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: PRODUCTS & SERVICES CATALOG WITH IMAGE, PRICE, COMMISSION */}
      {activeTab === 'catalog' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5 rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#0F2417]">
                {editingCatId ? 'Edit Product / Clinic Service' : 'Add Product or Service'}
              </h3>
              {editingCatId && (
                <button
                  type="button"
                  onClick={resetCatalogForm}
                  className="text-xs font-semibold text-[#14532D] hover:underline"
                >
                  + Add New
                </button>
              )}
            </div>

            <form onSubmit={handleSaveCatalog} className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-medium text-[#2E4B38]">Product / Service Name</label>
                <input
                  type="text"
                  value={catTitle}
                  onChange={(e) => setCatTitle(e.target.value)}
                  placeholder="e.g. Sandhya Herbs Ashwagandha Joint Oil"
                  className="mt-1 w-full rounded-xl border border-[#DCE6D8] bg-[#FCFDFA] px-3 py-2 text-sm"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#2E4B38]">Description</label>
                <input
                  type="text"
                  value={catSubtitle}
                  onChange={(e) => setCatSubtitle(e.target.value)}
                  placeholder="Short clinical or herbal formulation details"
                  className="mt-1 w-full rounded-xl border border-[#DCE6D8] bg-[#FCFDFA] px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#2E4B38]">Type</label>
                  <select
                    value={catType}
                    onChange={(e) => setCatType(e.target.value as 'service' | 'product')}
                    className="mt-1 w-full rounded-xl border border-[#DCE6D8] bg-[#FCFDFA] px-3 py-2 text-sm"
                  >
                    <option value="product">Herbal / Therapy Product</option>
                    <option value="service">Clinic Service</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2E4B38]">Category</label>
                  <input
                    type="text"
                    value={catCategory}
                    onChange={(e) => setCatCategory(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#DCE6D8] bg-[#FCFDFA] px-3 py-2 text-sm"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#2E4B38]">Price (₹)</label>
                  <input
                    type="number"
                    min="1"
                    value={catPrice}
                    onChange={(e) => setCatPrice(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#DCE6D8] bg-[#FCFDFA] px-3 py-2 font-mono text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2E4B38]">Direct Comm (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={catCommission}
                    onChange={(e) => setCatCommission(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#DCE6D8] bg-[#FCFDFA] px-3 py-2 font-mono text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2E4B38]">Stock Qty</label>
                  <input
                    type="number"
                    min="0"
                    value={catStock}
                    onChange={(e) => setCatStock(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#DCE6D8] bg-[#FCFDFA] px-3 py-2 font-mono text-sm"
                    required
                  />
                </div>
              </div>

              {/* Product Image Upload + URL + Preset */}
              <div>
                <label className="block text-xs font-medium text-[#2E4B38]">Product Image</label>
                <div className="mt-1.5 flex items-center gap-3">
                  <img
                    src={catImageUrl}
                    alt="Product preview"
                    referrerPolicy="no-referrer"
                    className="h-14 w-16 shrink-0 rounded-lg border border-[#C7D7C0] object-cover bg-[#E9F0E4]"
                  />
                  <div className="flex-1 space-y-1.5">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#C7D7C0] bg-[#ECF2E8] px-3 py-1.5 text-xs font-semibold text-[#14532D] hover:bg-[#DCE7D6]">
                      <Upload className="h-3.5 w-3.5" />
                      Upload Image
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={(e) => handleUploadImage(e, setCatImageUrl)}
                      />
                    </label>
                    <select
                      value=""
                      onChange={(e) => e.target.value && setCatImageUrl(e.target.value)}
                      className="block w-full rounded-lg border border-[#DCE6D8] bg-[#FCFDFA] px-2.5 py-1 text-xs"
                    >
                      <option value="">Or choose preset image...</option>
                      {PRESET_GALLERY_IMAGES.map((img) => (
                        <option key={img.url} value={img.url}>
                          {img.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <input
                  type="text"
                  value={catImageUrl}
                  onChange={(e) => setCatImageUrl(e.target.value)}
                  placeholder="Paste image URL or upload file"
                  className="mt-1.5 w-full rounded-xl border border-[#DCE6D8] bg-[#FCFDFA] px-3 py-1.5 font-mono text-xs"
                  required
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-[#0F2417]">
                <input
                  type="checkbox"
                  checked={catInStock}
                  onChange={(e) => setCatInStock(e.target.checked)}
                  className="h-4 w-4 rounded border-[#C7D7C0] text-[#14532D]"
                />
                Available &amp; in stock on storefront
              </label>

              <button
                type="submit"
                disabled={!isAdmin || catSaving}
                className="w-full rounded-xl bg-[#14532D] py-2.5 text-sm font-medium text-white hover:bg-[#0F3F22] disabled:opacity-50"
              >
                {catSaving ? 'Saving...' : editingCatId ? 'Update Product / Service' : 'Add to Live Storefront'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-[#0F2417]">Active Catalog ({catalog.length})</h3>
                <p className="text-xs text-[#43594A]">
                  {catalog.filter((c) => c.type === 'product' && c.inStock && c.stock > 0).length} product(s) live on sale right now — enable or add more products anytime.
                </p>
              </div>
            </div>
            <div className="mt-4 divide-y divide-[#DCE6D6]">
              {catalog.map((item) => {
                const isLive = item.inStock && item.stock > 0;
                return (
                <div key={item.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <img
                      src={item.imageUrl}
                      alt={item.title}
                      referrerPolicy="no-referrer"
                      className="h-12 w-12 shrink-0 rounded-lg border border-[#C7D7C0] object-cover bg-[#E9F0E4]"
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-semibold text-[#0F2417]">{item.title}</p>
                        <span
                          className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                            isLive
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-[#E2E8DF] text-[#4B5563]'
                          }`}
                        >
                          {isLive ? 'Live on Sale' : 'Coming Soon'}
                        </span>
                      </div>
                      <p className="truncate text-xs text-[#43594A]">
                        {item.type} · {item.category} · Price:{' '}
                        <span className="font-mono font-semibold text-[#0F2417]">
                          {formatINR(item.price)}
                        </span>{' '}
                        · Comm:{' '}
                        <span className="font-mono font-semibold text-[#166534]">
                          +{formatINR(item.directCommission)}
                        </span>
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={!isAdmin}
                      onClick={() => adminToggleCatalogStock(item.id, !item.inStock)}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-40 ${
                        isLive
                          ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                          : 'border-[#14532D]/35 bg-[#EBF4E4] text-[#14532D] hover:bg-[#DCE7D6]'
                      }`}
                    >
                      {isLive ? 'Set Coming Soon' : 'Enable Sale'}
                    </button>
                    <button
                      type="button"
                      onClick={() => startEditCatalog(item.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#C7D7C0] bg-[#FCFDFA] px-2.5 py-1.5 text-xs font-medium text-[#0F2417] hover:bg-[#E9F0E4]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={!isAdmin}
                      onClick={() => adminDeleteCatalogItem(item.id)}
                      aria-label="Delete item"
                      className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100 disabled:opacity-40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3B: TREATMENT & KIT PACKAGES MANAGEMENT (ADD, EDIT, ACTIVATE / DEACTIVATE) */}
      {activeTab === 'packages' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5 rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#0F2417]">
                {editingPkgId ? 'Edit Wellness Package' : 'Add New Wellness Package'}
              </h3>
              {editingPkgId && (
                <button
                  type="button"
                  onClick={resetPackageForm}
                  className="text-xs font-semibold text-[#14532D] hover:underline"
                >
                  + Add New
                </button>
              )}
            </div>
            <p className="mt-1 text-xs text-[#43594A]">
              Create new packages or control which packages customers can buy on the home page &amp; deposit menu.
            </p>

            <form onSubmit={handleSavePackage} className="mt-4 space-y-3">
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-[#2E4B38]">Package Name</label>
                  <input
                    type="text"
                    value={pkgName}
                    onChange={(e) => setPkgName(e.target.value)}
                    placeholder="e.g. Package 8"
                    className="mt-1 w-full rounded-xl border border-[#DCE6D8] bg-[#FCFDFA] px-3 py-2 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2E4B38]">Order #</label>
                  <input
                    type="number"
                    min="1"
                    value={pkgOrder}
                    onChange={(e) => setPkgOrder(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#DCE6D8] bg-[#FCFDFA] px-3 py-2 font-mono text-sm"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#2E4B38]">What&apos;s Included</label>
                <input
                  type="text"
                  value={pkgIncludes}
                  onChange={(e) => setPkgIncludes(e.target.value)}
                  placeholder="e.g. 1 kit + 10 physio sessions"
                  className="mt-1 w-full rounded-xl border border-[#DCE6D8] bg-[#FCFDFA] px-3 py-2 text-sm"
                  required
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#2E4B38]">Price (₹)</label>
                  <input
                    type="number"
                    min="1"
                    value={pkgPriceInr}
                    onChange={(e) => setPkgPriceInr(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#DCE6D8] bg-[#FCFDFA] px-3 py-2 font-mono text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2E4B38]">Kits</label>
                  <input
                    type="number"
                    min="0"
                    value={pkgKitsCount}
                    onChange={(e) => setPkgKitsCount(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#DCE6D8] bg-[#FCFDFA] px-3 py-2 font-mono text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2E4B38]">Sessions</label>
                  <input
                    type="number"
                    min="0"
                    value={pkgSessionsCount}
                    onChange={(e) => setPkgSessionsCount(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#DCE6D8] bg-[#FCFDFA] px-3 py-2 font-mono text-sm"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#2E4B38]">Kit Lasts</label>
                  <input
                    type="text"
                    value={pkgKitLasts}
                    onChange={(e) => setPkgKitLasts(e.target.value)}
                    placeholder="e.g. 1 month"
                    className="mt-1 w-full rounded-xl border border-[#DCE6D8] bg-[#FCFDFA] px-3 py-2 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2E4B38]">Highlight Badge</label>
                  <select
                    value={pkgHighlight}
                    onChange={(e) =>
                      setPkgHighlight(e.target.value as 'none' | 'recommended' | 'complete')
                    }
                    className="mt-1 w-full rounded-xl border border-[#DCE6D8] bg-[#FCFDFA] px-3 py-2 text-sm"
                  >
                    <option value="none">Standard</option>
                    <option value="recommended">Most Balanced</option>
                    <option value="complete">Full Care</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#2E4B38]">Short Label (Optional)</label>
                  <input
                    type="text"
                    value={pkgShortIncludes}
                    onChange={(e) => setPkgShortIncludes(e.target.value)}
                    placeholder="Short table summary"
                    className="mt-1 w-full rounded-xl border border-[#DCE6D8] bg-[#FCFDFA] px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2E4B38]">Callout Note (Optional)</label>
                  <input
                    type="text"
                    value={pkgCalloutNote}
                    onChange={(e) => setPkgCalloutNote(e.target.value)}
                    placeholder="Short highlight note"
                    className="mt-1 w-full rounded-xl border border-[#DCE6D8] bg-[#FCFDFA] px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-[#0F2417]">
                <input
                  type="checkbox"
                  checked={pkgActive}
                  onChange={(e) => setPkgActive(e.target.checked)}
                  className="h-4 w-4 rounded border-[#C7D7C0] text-[#14532D]"
                />
                Active (customers can view &amp; buy this package)
              </label>

              <button
                type="submit"
                disabled={!isAdmin || pkgSaving}
                className="w-full rounded-xl bg-[#14532D] py-2.5 text-sm font-medium text-white hover:bg-[#0F3F22] disabled:opacity-50"
              >
                {pkgSaving
                  ? 'Saving...'
                  : editingPkgId
                    ? 'Update Package'
                    : 'Add New Package'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-base font-semibold text-[#0F2417]">
                  Joint Care &amp; Therapy Packages ({jointCarePackages.length})
                </h3>
                <p className="text-xs text-[#43594A]">
                  {jointCarePackages.filter((p) => p.active).length} active right now ·{' '}
                  {jointCarePackages.filter((p) => !p.active).length} deactivated (locked from user purchase).
                </p>
              </div>
            </div>

            <div className="mt-4 divide-y divide-[#DCE6D6]">
              {jointCarePackages.map((pkg) => (
                <div key={pkg.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded bg-[#E9F0E4] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#2E4B38]">
                        #{pkg.order ?? '-'}
                      </span>
                      <p className="truncate text-sm font-semibold text-[#0F2417]">{pkg.name}</p>
                      <span
                        className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                          pkg.active
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-amber-100 text-amber-900'
                        }`}
                      >
                        {pkg.active ? 'Active' : 'Deactive'}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-[#43594A]">
                      {pkg.includes} · <span className="font-mono font-semibold text-[#0F2417]">{formatINR(pkg.priceInr)}</span> ·{' '}
                      {pkg.kitsCount} kit{pkg.kitsCount === 1 ? '' : 's'}
                      {pkg.sessionsCount > 0 ? ` · ${pkg.sessionsCount} sessions` : ''} · {pkg.kitLasts}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={!isAdmin}
                      onClick={() => adminTogglePackageActive(pkg.id, !pkg.active)}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-40 ${
                        pkg.active
                          ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                          : 'border-[#14532D]/35 bg-[#EBF4E4] text-[#14532D] hover:bg-[#DCE7D6]'
                      }`}
                    >
                      {pkg.active ? 'Deactivate' : 'Activate'}
                    </button>
                    <button
                      type="button"
                      onClick={() => startEditPackage(pkg)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#C7D7C0] bg-[#FCFDFA] px-2.5 py-1.5 text-xs font-medium text-[#0F2417] hover:bg-[#E9F0E4]"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={!isAdmin}
                      onClick={() => adminDeletePackage(pkg.id)}
                      aria-label={`Delete ${pkg.name}`}
                      className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100 disabled:opacity-40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: MLM GLOBAL SETTINGS, COMPANY DEPOSIT ACCOUNT & 10-LEVEL COMMISSION EDITOR */}
      {activeTab === 'mlm' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-6 rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] p-6">
              <h3 className="text-base font-semibold text-[#0F2417]">
                Global MLM Rates &amp; Company Deposit Account
              </h3>
              <form onSubmit={handleSaveConfig} className="mt-4 space-y-3">
                {cfgDirty && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950">
                    <span>Unsaved edits ready — click Save to apply permanently.</span>
                    <button
                      type="button"
                      onClick={() => {
                        setCfgDirty(false);
                        setCfgError(null);
                      }}
                      className="font-semibold text-amber-900 underline"
                    >
                      Discard
                    </button>
                  </div>
                )}
                {cfgError && (
                  <div className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
                    Save failed: {cfgError}
                  </div>
                )}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                  <div>
                    <label className="block text-[11px] font-medium text-[#2E4B38]">Direct Rate (%)</label>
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
                      className="mt-1 w-full rounded-xl border border-[#C7D7C0] bg-[#ECF2E8] px-3 py-2 font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#2E4B38]">Cashback (%)</label>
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
                      className="mt-1 w-full rounded-xl border border-[#C7D7C0] bg-[#ECF2E8] px-3 py-2 font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#2E4B38]">Min Payout (₹)</label>
                    <input
                      type="number"
                      min="100"
                      max="50000"
                      value={minPayout}
                      onChange={(e) => {
                        setCfgDirty(true);
                        setCfgError(null);
                        setMinPayout(e.target.value);
                      }}
                      className="mt-1 w-full rounded-xl border border-[#C7D7C0] bg-[#ECF2E8] px-3 py-2 font-mono text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#2E4B38]">Min Deposit (₹)</label>
                    <input
                      type="number"
                      min="50"
                      max="500000"
                      value={minDeposit}
                      onChange={(e) => {
                        setCfgDirty(true);
                        setCfgError(null);
                        setMinDeposit(e.target.value);
                      }}
                      className="mt-1 w-full rounded-xl border border-[#C7D7C0] bg-[#ECF2E8] px-3 py-2 font-mono text-sm"
                    />
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <label className="block text-[11px] font-medium text-[#14532D]">ID Active Fee (₹)</label>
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
                      className="mt-1 w-full rounded-xl border border-[#C7D7C0] bg-[#ECF2E8] px-3 py-2 font-mono text-sm"
                    />
                  </div>
                </div>
                <p className="text-[11px] text-[#43594A]">
                  Sponsor Direct Rate (%) automatically stays synced with Level 1 commission in the 10-Level chart below.
                </p>

                <div className="border-t border-[#DCE6D6] pt-3 space-y-2.5">
                  <p className="text-xs font-semibold text-[#14532D]">
                    Company Deposit Receiving Details (Shown to Users on Deposit Screen)
                  </p>
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <div>
                      <label className="block text-[11px] font-medium text-[#2E4B38]">Company UPI ID</label>
                      <input
                        type="text"
                        value={companyUpiId}
                        onChange={(e) => {
                          setCfgDirty(true);
                          setCfgError(null);
                          setCompanyUpiId(e.target.value);
                        }}
                        placeholder="sandhyaherbs@sbi"
                        className="mt-1 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 py-2 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#2E4B38]">Bank Name</label>
                      <input
                        type="text"
                        value={companyBankName}
                        onChange={(e) => {
                          setCfgDirty(true);
                          setCfgError(null);
                          setCompanyBankName(e.target.value);
                        }}
                        className="mt-1 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#2E4B38]">Account Holder Name</label>
                      <input
                        type="text"
                        value={companyAccountName}
                        onChange={(e) => {
                          setCfgDirty(true);
                          setCfgError(null);
                          setCompanyAccountName(e.target.value);
                        }}
                        className="mt-1 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#2E4B38]">Account Number</label>
                      <input
                        type="text"
                        value={companyAccountNumber}
                        onChange={(e) => {
                          setCfgDirty(true);
                          setCfgError(null);
                          setCompanyAccountNumber(e.target.value);
                        }}
                        className="mt-1 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 py-2 font-mono text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#2E4B38]">IFSC Code</label>
                      <input
                        type="text"
                        value={companyIfsc}
                        onChange={(e) => {
                          setCfgDirty(true);
                          setCfgError(null);
                          setCompanyIfsc(e.target.value.toUpperCase());
                        }}
                        className="mt-1 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 py-2 font-mono text-xs uppercase"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-[#2E4B38]">Deposit QR Photo (Custom or Auto UPI QR)</label>
                      <div className="mt-1 flex items-center gap-2">
                        <DepositQrCard
                          upiId={companyUpiId}
                          accountName={companyAccountName}
                          depositQrUrl={depositQrUrl}
                          size={44}
                          className="!p-1 shrink-0"
                        />
                        <label className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-[#C7D7C0] bg-[#ECF2E8] py-2 text-xs font-semibold text-[#14532D] hover:bg-[#DCE7D6]">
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
                            className="rounded-lg border border-rose-200 bg-rose-50 px-2 py-2 text-[11px] text-rose-700"
                          >
                            Reset
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={!isAdmin || cfgSaving}
                  className="w-full rounded-xl bg-[#0B311A] py-2.5 text-sm font-medium text-white hover:bg-[#14532D] disabled:opacity-50"
                >
                  {cfgSaving
                    ? 'Updating...'
                    : cfgDirty
                      ? 'Save MLM & Company Deposit Settings *'
                      : 'Save MLM & Company Deposit Settings'}
                </button>
              </form>
            </div>

            <div className="lg:col-span-6 rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] p-6">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-base font-semibold text-[#0F2417]">
                  Pending Wallet Queue &amp; Orders ({allOrders.length})
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveTab('wallet')}
                  className="rounded-lg bg-[#14532D] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#0F3F22]"
                >
                  Open Wallet Approvals ({pendingWalletCount})
                </button>
              </div>
              <p className="mt-2 text-xs text-[#43594A]">
                Pending Deposits (UTR): <strong>{pendingDeposits.length}</strong> · Pending Withdrawals:{' '}
                <strong>{pendingWithdrawals.length}</strong>
              </p>

              {allOrders.length > 0 && (
                <div className="mt-4 border-t border-[#EDF3EA] pt-4">
                  <p className="text-xs font-medium text-[#43594A]">Latest Verified Orders</p>
                  <div className="mt-2 divide-y divide-[#EDF3EA]">
                    {allOrders.slice(0, 6).map((o) => (
                      <div key={o.id} className="flex items-center justify-between py-2 text-xs">
                        <span className="text-[#0F2417]">
                          {o.customerName} ({o.memberCode}) · {o.gatewayRef}
                        </span>
                        <span className="font-mono font-semibold text-[#14532D] tabular-nums">
                          {formatINR(o.subtotal)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 10-Level Commission Editor */}
          <form onSubmit={handleSaveAllLevels} className="rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#DCE6D6] pb-4">
              <div>
                <h3 className="text-base font-semibold text-[#0F2417]">
                  10-Level Product &amp; Clinic MLM Plan
                </h3>
                <p className="text-xs text-[#43594A]">
                  Edit tier names, commission percentages, and unlock targets across all 10 MLM levels.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="submit"
                  disabled={!isAdmin || levelsSaving}
                  className="rounded-xl bg-[#14532D] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#0F3F22] disabled:opacity-50"
                >
                  {levelsSaving
                    ? 'Saving 10 Levels...'
                    : levelsDirty
                      ? 'Save All 10 Levels *'
                      : 'Save All 10 Levels'}
                </button>
              </div>
            </div>

            {levelsDirty && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs text-amber-950">
                <span>
                  Changes edited hain — permanent save karne ke liye <strong>Save All 10 Levels</strong> click karein.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setLevelDrafts(mlmLevels);
                    setLevelsDirty(false);
                    setLevelsError(null);
                  }}
                  className="font-semibold text-amber-900 underline"
                >
                  Discard Unsaved
                </button>
              </div>
            )}

            {levelsError && (
              <div className="mt-3 rounded-xl border border-rose-300 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
                Save failed: {levelsError}
              </div>
            )}

            {/* Direct Referral -> Level Open Rule Builder */}
            <div className="mt-4 rounded-xl border border-[#C7D7C0] bg-[#EDF4E8] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-semibold text-[#0F2417]">
                    Direct Referral → Level Open Rules (कितने Direct पर कितने Level Open हों)
                  </h4>
                  <p className="text-xs text-[#43594A]">
                    Set how many Direct referrals unlock Levels 1–10 automatically, or customize each level row below before saving.
                  </p>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-end gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-[#2E4B38]">
                    0 Direct Open Levels
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="10"
                    value={ruleFreeBase}
                    onChange={(e) => setRuleFreeBase(e.target.value)}
                    className="mt-1 h-9 w-28 rounded-lg border border-[#C7D7C0] bg-white px-2.5 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#2E4B38]">
                    Every (X) Directs
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="50"
                    value={ruleDirectsStep}
                    onChange={(e) => setRuleDirectsStep(e.target.value)}
                    className="mt-1 h-9 w-28 rounded-lg border border-[#C7D7C0] bg-white px-2.5 font-mono text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-[#2E4B38]">
                    Opens (Y) Level(s)
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={ruleLevelsStep}
                    onChange={(e) => setRuleLevelsStep(e.target.value)}
                    className="mt-1 h-9 w-28 rounded-lg border border-[#C7D7C0] bg-white px-2.5 font-mono text-xs"
                  />
                </div>
                <button
                  type="button"
                  disabled={!isAdmin}
                  onClick={() =>
                    applyCustomUnlockRule(
                      Number(ruleFreeBase) || 0,
                      Math.max(1, Number(ruleDirectsStep) || 1),
                      Math.max(1, Number(ruleLevelsStep) || 1),
                    )
                  }
                  className="h-9 rounded-lg bg-[#14532D] px-4 text-xs font-semibold text-white hover:bg-[#0F3F22] disabled:opacity-50"
                >
                  Apply Rule to 10 Levels
                </button>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={!isAdmin}
                  onClick={() => applyCustomUnlockRule(1, 1, 1)}
                  className="rounded-lg border border-[#C7D7C0] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#14532D] hover:bg-[#F7FAF3]"
                >
                  1 Direct = 1 Level (L1 Free)
                </button>
                <button
                  type="button"
                  disabled={!isAdmin}
                  onClick={() => applyCustomUnlockRule(1, 1, 2)}
                  className="rounded-lg border border-[#C7D7C0] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#14532D] hover:bg-[#F7FAF3]"
                >
                  1 Direct = 2 Levels (L1 Free)
                </button>
                <button
                  type="button"
                  disabled={!isAdmin}
                  onClick={() => applyCustomUnlockRule(1, 2, 9)}
                  className="rounded-lg border border-[#C7D7C0] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#14532D] hover:bg-[#F7FAF3]"
                >
                  2 Directs = All 10 Levels
                </button>
                <button
                  type="button"
                  disabled={!isAdmin}
                  onClick={() => applyCustomUnlockRule(10, 1, 1)}
                  className="rounded-lg border border-[#C7D7C0] bg-white px-2.5 py-1.5 text-[11px] font-semibold text-[#14532D] hover:bg-[#F7FAF3]"
                >
                  All 10 Free Open (0 Directs)
                </button>
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#C7D7C0] text-xs text-[#43594A]">
                    <th className="py-2 font-medium">Level</th>
                    <th className="py-2 font-medium">Tier Label</th>
                    <th className="py-2 font-medium">Rate (%)</th>
                    <th className="py-2 font-medium">Directs to Open</th>
                    <th className="py-2 font-medium">Unlock Display Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE6D6]">
                  {levelDrafts.map((lvl) => (
                    <tr key={lvl.level}>
                      <td className="py-2.5 font-mono text-xs font-bold text-[#14532D] whitespace-nowrap">
                        Level {lvl.level}
                      </td>
                      <td className="py-2 pr-3">
                        <input
                          type="text"
                          value={lvl.tierLabel}
                          onChange={(e) => handleLevelDraftChange(lvl.level, 'tierLabel', e.target.value)}
                          className="w-full min-w-[170px] rounded-lg border border-[#DCE6D8] bg-[#FCFDFA] px-2.5 py-1.5 text-xs"
                        />
                      </td>
                      <td className="py-2 pr-3">
                        <input
                          type="number"
                          step="any"
                          min="0"
                          max="50"
                          value={Number.isNaN(lvl.commissionRatePct) ? '' : lvl.commissionRatePct}
                          onChange={(e) => {
                            const raw = e.target.value;
                            handleLevelDraftChange(
                              lvl.level,
                              'commissionRatePct',
                              raw === '' ? 0 : Number(raw),
                            );
                          }}
                          className="w-20 rounded-lg border border-[#DCE6D8] bg-[#FCFDFA] px-2.5 py-1.5 font-mono text-xs tabular-nums"
                        />
                      </td>
                      <td className="py-2 pr-3">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            min="0"
                            max="1000"
                            value={lvl.requiredDirects ?? 0}
                            onChange={(e) =>
                              handleLevelDraftChange(lvl.level, 'requiredDirects', Number(e.target.value))
                            }
                            className="w-20 rounded-lg border border-[#C7D7C0] bg-white px-2.5 py-1.5 font-mono text-xs font-semibold text-[#14532D] tabular-nums"
                          />
                          <span className="text-[11px] text-[#43594A] whitespace-nowrap">
                            {(lvl.requiredDirects ?? 0) === 0 ? 'Free' : 'Directs'}
                          </span>
                        </div>
                      </td>
                      <td className="py-2">
                        <input
                          type="text"
                          value={lvl.unlockRequirement}
                          onChange={(e) =>
                            handleLevelDraftChange(lvl.level, 'unlockRequirement', e.target.value)
                          }
                          className="w-full min-w-[200px] rounded-lg border border-[#DCE6D8] bg-[#FCFDFA] px-2.5 py-1.5 text-xs"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#DCE6D6] pt-4">
              <p className="text-xs text-[#43594A]">
                {levelsDirty
                  ? 'Unsaved edits ready — click Save All 10 Levels to update database & member charts.'
                  : 'All 10 levels synced with database.'}
              </p>
              <button
                type="submit"
                disabled={!isAdmin || levelsSaving}
                className="rounded-xl bg-[#14532D] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#0F3F22] disabled:opacity-50"
              >
                {levelsSaving
                  ? 'Saving 10 Levels...'
                  : levelsDirty
                    ? 'Save All 10 Levels *'
                    : 'Save All 10 Levels'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 5: RANK ALLOWANCE & ROYALTY MANAGER */}
      {activeTab === 'ranks' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5 rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] p-6">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-[#0F2417]">
                {editingRankId ? 'Edit Rank Allowance & Royalty' : 'Add Rank Allowance & Royalty'}
              </h3>
              {editingRankId && (
                <button
                  type="button"
                  onClick={resetRankForm}
                  className="text-xs font-semibold text-[#14532D] hover:underline"
                >
                  + New Rank
                </button>
              )}
            </div>
            <p className="mt-1 text-xs text-[#43594A]">
              Change any rank name, level, monthly allowance (₹), duration, or company turnover royalty (%) anytime.
            </p>

            <form onSubmit={handleSaveRank} className="mt-4 space-y-3">
              {rankError && (
                <div className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
                  {rankError}
                </div>
              )}

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#2E4B38]">Order #</label>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    value={rankOrder}
                    onChange={(e) => setRankOrder(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#DCE6D8] bg-[#FCFDFA] px-3 py-2 font-mono text-sm"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-[#2E4B38]">Level Label</label>
                  <input
                    type="text"
                    value={rankLevelLabel}
                    onChange={(e) => setRankLevelLabel(e.target.value)}
                    placeholder="e.g. Level 3"
                    className="mt-1 w-full rounded-xl border border-[#DCE6D8] bg-[#FCFDFA] px-3 py-2 text-sm"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#2E4B38]">Rank Name</label>
                <input
                  type="text"
                  value={rankName}
                  onChange={(e) => setRankName(e.target.value)}
                  placeholder="e.g. Foundation, Growth, Scale..."
                  className="mt-1 w-full rounded-xl border border-[#DCE6D8] bg-[#FCFDFA] px-3 py-2 text-sm"
                  required
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#2E4B38]">Monthly ₹</label>
                  <input
                    type="number"
                    min="0"
                    value={rankBonusInr}
                    onChange={(e) => setRankBonusInr(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#DCE6D8] bg-[#FCFDFA] px-3 py-2 font-mono text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2E4B38]">Months</label>
                  <input
                    type="number"
                    min="1"
                    max="120"
                    value={rankAllowanceMonths}
                    onChange={(e) => setRankAllowanceMonths(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#DCE6D8] bg-[#FCFDFA] px-3 py-2 font-mono text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2E4B38]">Royalty (%)</label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={rankRoyaltyPct}
                    onChange={(e) => setRankRoyaltyPct(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#DCE6D8] bg-[#FCFDFA] px-3 py-2 font-mono text-sm"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#2E4B38]">Min Directs (Optional)</label>
                  <input
                    type="number"
                    min="0"
                    value={rankDirectRefs}
                    onChange={(e) => setRankDirectRefs(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#DCE6D8] bg-[#FCFDFA] px-3 py-2 font-mono text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#2E4B38]">Team Sales ₹ (Optional)</label>
                  <input
                    type="number"
                    min="0"
                    value={rankTeamSales}
                    onChange={(e) => setRankTeamSales(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#DCE6D8] bg-[#FCFDFA] px-3 py-2 font-mono text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#2E4B38]">Policy / Note (Optional)</label>
                <input
                  type="text"
                  value={rankRewardTitle}
                  onChange={(e) => setRankRewardTitle(e.target.value)}
                  placeholder="Leave blank to auto-generate summary"
                  className="mt-1 w-full rounded-xl border border-[#DCE6D8] bg-[#FCFDFA] px-3 py-2 text-sm"
                />
              </div>

              <label className="flex items-center gap-2 text-xs font-medium text-[#0F2417]">
                <input
                  type="checkbox"
                  checked={rankActive}
                  onChange={(e) => setRankActive(e.target.checked)}
                  className="h-4 w-4 rounded border-[#C7D7C0] text-[#14532D]"
                />
                Active &amp; visible in public Rank allowance and royalty chart
              </label>

              <button
                type="submit"
                disabled={!isAdmin || rankSaving}
                className="w-full rounded-xl bg-[#14532D] py-2.5 text-sm font-medium text-white hover:bg-[#0F3F22] disabled:opacity-50"
              >
                {rankSaving ? 'Saving...' : editingRankId ? 'Update Rank Reward' : 'Add Rank Reward'}
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] p-6">
            <h3 className="text-base font-semibold text-[#0F2417]">
              Rank Allowance &amp; Royalty Schedule ({rankRewards.length})
            </h3>
            <p className="mt-0.5 text-xs text-[#43594A]">
              Click Edit on any row to adjust monthly allowance (₹), months, or royalty %, or toggle Hide/Show.
            </p>
            <div className="mt-4 divide-y divide-[#DCE6D6]">
              {rankRewards.map((rk) => {
                const royalty = Number(rk.royaltyPct ?? 0);
                const months = Math.max(1, Number(rk.allowanceMonths ?? 6));
                return (
                  <div key={rk.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-[#E9F0E4] px-1.5 py-0.5 font-mono text-[10px] font-semibold text-[#2E4B38]">
                          {rk.levelLabel || `Level ${rk.order}`}
                        </span>
                        <p className="text-sm font-semibold text-[#14532D]">
                          {rk.rankName}
                        </p>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                            rk.active
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {rk.active ? 'Active' : 'Hidden'}
                        </span>
                      </div>
                      <p className="mt-0.5 font-mono text-xs text-[#0F2417]">
                        Allowance: <span className="font-bold text-[#C2410C]">{formatINR(rk.rewardBonusInr)}</span>/mo ({months}m) · Royalty:{' '}
                        <span className="font-bold">{royalty > 0 ? `${royalty}%` : '—'}</span>
                        {rk.minDirectReferrals > 0 ? ` · Directs: ${rk.minDirectReferrals}` : ''}
                        {rk.minTeamSales > 0 ? ` · Sales: ${formatINR(rk.minTeamSales)}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={!isAdmin}
                        onClick={() => adminToggleRankRewardActive(rk.id, !rk.active)}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-40 ${
                          rk.active
                            ? 'border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100'
                            : 'border-[#14532D]/35 bg-[#EBF4E4] text-[#14532D] hover:bg-[#DCE7D6]'
                        }`}
                      >
                        {rk.active ? 'Hide' : 'Show'}
                      </button>
                      <button
                        type="button"
                        onClick={() => startEditRank(rk)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#C7D7C0] bg-[#FCFDFA] px-2.5 py-1.5 text-xs font-medium text-[#0F2417] hover:bg-[#E9F0E4]"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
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
                        className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100 disabled:opacity-40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 6B: FRANCHISE & STATE MAP */}
      {activeTab === 'franchise' && <AdminFranchiseManager />}

      {/* TAB 7: MEMBERS RBAC, PASSWORD SECURITY & SUB-ADMIN MANAGEMENT (Main Admin Only) */}
      {activeTab === 'rbac' && isAdmin && (
        <div className="space-y-6">
          <AdminSecurityManager />

          <div className="rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-[#0F2417]">
                  Member Directory, Inspector, Login-As-User &amp; RBAC ({filteredMembers.length})
                </h3>
                <p className="mt-0.5 text-xs text-[#43594A]">
                  Click <strong>Inspect / Login</strong> on any user to view full details, referrals, set a new password, or open their account.
                </p>
              </div>
              <div className="relative w-full sm:w-72">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#5A7261]" />
                <input
                  type="text"
                  value={memberSearch}
                  onChange={(e) => setMemberSearch(e.target.value)}
                  placeholder="Search Name, ID, Mobile, Sponsor..."
                  className="h-9 w-full rounded-xl border border-[#C7D7C0] bg-white pl-9 pr-3 text-xs"
                />
              </div>
            </div>

            <div className="mt-4 max-h-[520px] overflow-auto rounded-xl border border-[#C7D7C0] bg-white">
              <table className="w-full text-left text-sm">
                <thead className="sticky top-0 bg-[#ECF2E8] z-10">
                  <tr className="border-b border-[#C7D7C0] text-xs text-[#2E4B38]">
                    <th className="px-3 py-2.5 font-semibold">Partner &amp; Contact</th>
                    <th className="px-3 py-2.5 font-semibold">User ID / Sponsor</th>
                    <th className="px-3 py-2.5 text-center font-semibold">Directs</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Wallet</th>
                    <th className="px-3 py-2.5 font-semibold">Rank</th>
                    <th className="px-3 py-2.5 font-semibold">Role</th>
                    <th className="px-3 py-2.5 font-semibold">Status</th>
                    <th className="px-3 py-2.5 text-right font-semibold">Actions (Inspect / Delete)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#DCE6D6]">
                  {filteredMembers.map((m) => {
                    const directCnt = countMemberDirects(m.uid, genealogyNodes);
                    return (
                      <tr key={m.uid} className="hover:bg-[#F7FAF3]">
                        <td className="px-3 py-2.5 text-xs font-medium text-[#0F2417]">
                          {m.displayName}
                          <span className="block text-[11px] text-[#5A7261]">
                            {m.phone ? `${m.phone} · ` : ''}
                            {m.email}
                          </span>
                        </td>
                        <td className="px-3 py-2.5 text-xs">
                          <span className="font-mono font-bold text-[#14532D]">{m.memberCode}</span>
                          {m.sponsorCode && (
                            <span className="block text-[10px] text-[#5A7261]">
                              Upline: {m.sponsorCode}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-center font-mono text-xs font-bold text-[#0F2417]">
                          {directCnt}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono text-xs text-[#14532D] tabular-nums">
                          {formatINR(m.walletBalance)}
                        </td>
                        <td className="px-3 py-2.5">
                          <select
                            disabled={!isAdmin || allMembers.length === 0}
                            value={m.rank}
                            onChange={(e) =>
                              adminUpdateMemberRole(m.uid, m.role, m.status, e.target.value as MemberRank)
                            }
                            className="rounded-lg border border-[#C7D7C0] bg-[#ECF2E8] px-2 py-1 text-xs text-[#0F2417]"
                          >
                            {(memberRankOptions.includes(m.rank) ? memberRankOptions : [...memberRankOptions, m.rank]).map(
                              (rk) => (
                                <option key={rk} value={rk}>
                                  {rk}
                                </option>
                              ),
                            )}
                          </select>
                        </td>
                        <td className="px-3 py-2.5">
                          <select
                            disabled={!isAdmin || allMembers.length === 0}
                            value={m.role}
                            onChange={(e) =>
                              adminUpdateMemberRole(m.uid, e.target.value as UserRole, m.status, m.rank)
                            }
                            className="rounded-lg border border-[#C7D7C0] bg-[#ECF2E8] px-2 py-1 text-xs text-[#0F2417]"
                          >
                            <option value="member">member</option>
                            <option value="therapist">therapist</option>
                            <option value="sub_admin" disabled>sub_admin (managed above)</option>
                            <option value="admin">admin</option>
                          </select>
                        </td>
                        <td className="px-3 py-2.5">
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
                            className="rounded-lg border border-[#C7D7C0] bg-[#ECF2E8] px-2 py-1 text-xs text-[#0F2417]"
                          >
                            <option value="active">active</option>
                            <option value="pending">pending</option>
                            <option value="suspended">suspended</option>
                          </select>
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              disabled={allMembers.length === 0}
                              onClick={() => setInspectMemberUid(m.uid)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#14532D] px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-[#0F3F22] disabled:opacity-40"
                            >
                              <Eye className="h-3.5 w-3.5" /> Inspect / Login
                            </button>
                            <button
                              type="button"
                              disabled={
                                !isAdmin ||
                                allMembers.length === 0 ||
                                m.role === 'admin' ||
                                m.uid === profile?.uid
                              }
                              title={
                                m.role === 'admin' || m.uid === profile?.uid
                                  ? 'Protected Admin account'
                                  : `Delete ${m.displayName} permanently from database`
                              }
                              onClick={() => setDeleteMemberTarget(m)}
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-[11px] font-semibold text-rose-700 hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Trash2 className="h-3.5 w-3.5" /> Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Member Details, Password Reset & Login-As-User Modal */}
      <AdminMemberInspectorModal
        targetUid={inspectMemberUid}
        memberPreview={allMembers.find((m) => m.uid === inspectMemberUid) || null}
        onClose={() => setInspectMemberUid(null)}
        onSwitchMember={(uid) => setInspectMemberUid(uid)}
      />

      {/* Separate Permanent Database Delete Confirmation Modal */}
      <AdminDeleteMemberModal
        member={deleteMemberTarget}
        onClose={() => setDeleteMemberTarget(null)}
        onDeleted={(uid) => {
          if (inspectMemberUid === uid) setInspectMemberUid(null);
        }}
      />

      {/* Payment Proof Screenshot Modal */}
      {previewProofUrl && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setPreviewProofUrl(null)}
        >
          <div
            className="max-h-[90vh] max-w-lg overflow-hidden rounded-2xl bg-white p-3 space-y-2"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-1">
              <p className="text-xs font-bold text-[#0F2417]">User Payment Proof Screenshot</p>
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
              alt="Payment Screenshot"
              className="max-h-[75vh] w-full rounded-xl object-contain bg-slate-100"
            />
          </div>
        </div>
      )}
    </div>
  );
};
