import React, { useEffect, useMemo, useState } from 'react';
import { Download, Pencil, ShieldCheck, Trash2, Upload } from 'lucide-react';
import { useApp } from '../core/AppContext';
import { formatINR, t } from '../core/i18n';
import { compressImageFileToDataUrl } from '../core/imageUpload';
import { PRESET_GALLERY_IMAGES } from '../core/seedData';
import type { HeroSlide, MemberRank, MlmLevelTier, RankReward, UserRole } from '../core/types';

type MobileAdminTab = 'reports' | 'hero' | 'catalog' | 'mlm' | 'ranks' | 'rbac';

export const MobileAdminApp: React.FC = () => {
  const {
    isAdmin,
    isStaffOrAdmin,
    language,
    monthlyReports,
    allMembers,
    genealogyNodes,
    catalog,
    heroSlides,
    mlmLevels,
    rankRewards,
    commissions,
    systemConfig,
    adminUpsertCatalogItem,
    adminDeleteCatalogItem,
    adminUpsertHeroSlide,
    adminDeleteHeroSlide,
    adminSaveMlmLevels,
    adminUpsertRankReward,
    adminDeleteRankReward,
    adminUpdateMemberRole,
    adminApprovePayout,
    adminUpdateSystemConfig,
    showToast,
  } = useApp();

  const [tab, setTab] = useState<MobileAdminTab>('reports');

  // Global MLM & 10-Level state
  const [directPct, setDirectPct] = useState(String(systemConfig.directRatePct));
  const [cashbackPct, setCashbackPct] = useState(String(systemConfig.clinicCashbackPct));
  const [minPayout, setMinPayout] = useState(String(systemConfig.minPayoutAmount));
  const [levelDrafts, setLevelDrafts] = useState<MlmLevelTier[]>(mlmLevels);
  const [levelsSaving, setLevelsSaving] = useState(false);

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
        inStock: true,
      });
      setEditingCatId(null);
      setCatTitle('');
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

  const pendingPayouts = commissions.filter((c) => c.type === 'withdrawal' && c.status === 'pending_payout');

  return (
    <div className="space-y-4 px-4 pt-3 pb-24">
      {/* Scrollable Horizontal Admin Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto rounded-2xl bg-[#DCE7D6] p-1">
        {(
          [
            { id: 'reports', label: 'Reports' },
            { id: 'hero', label: 'Hero' },
            { id: 'catalog', label: 'Products' },
            { id: 'mlm', label: 'MLM Levels' },
            { id: 'ranks', label: 'Rank Rewards' },
            { id: 'rbac', label: 'Members' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`h-10 shrink-0 rounded-xl px-3.5 text-xs font-semibold whitespace-nowrap ${
              tab === item.id ? 'bg-[#14532D] text-white shadow-xs' : 'text-[#2E4B38]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'reports' && (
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

            <button
              type="submit"
              disabled={!isAdmin || catSaving}
              className="h-11 w-full rounded-2xl bg-[#14532D] text-xs font-bold text-white"
            >
              {catSaving ? 'Saving...' : editingCatId ? 'Update Product' : 'Save Product'}
            </button>
          </form>

          <div className="rounded-3xl border border-[#C7D7C0] bg-[#F7FAF3] p-4 divide-y divide-[#DCE6D6]">
            {catalog.map((item) => (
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
                      {formatINR(item.price)} · Comm +{formatINR(item.directCommission)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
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
            ))}
          </div>
        </div>
      )}

      {tab === 'mlm' && (
        <div className="space-y-4">
          <div className="rounded-3xl border border-[#C7D7C0] bg-[#F7FAF3] p-4">
            <h3 className="text-sm font-bold text-[#0F2417]">Global MLM Commission Settings</h3>
            <div className="mt-3 grid grid-cols-3 gap-2">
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
            </div>
            <button
              type="button"
              disabled={!isAdmin}
              onClick={() =>
                adminUpdateSystemConfig({
                  directRatePct: Number(directPct),
                  clinicCashbackPct: Number(cashbackPct),
                  minPayoutAmount: Number(minPayout),
                })
              }
              className="mt-3 h-11 w-full rounded-2xl bg-[#0B311A] text-xs font-semibold text-white"
            >
              Save MLM Settings
            </button>
          </div>

          <div className="rounded-3xl border border-[#C7D7C0] bg-[#F7FAF3] p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#0F2417]">10-Level Commission Rates (%)</h3>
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

            <div className="divide-y divide-[#DCE6D6]">
              {levelDrafts.map((lvl) => (
                <div key={lvl.level} className="flex items-center justify-between gap-2 py-2.5">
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
                  <div className="w-20 shrink-0">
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
                      className="mt-0.5 h-9 w-full rounded-lg border border-[#C7D7C0] bg-[#FCFDFA] px-2 font-mono text-xs tabular-nums"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-[#C7D7C0] bg-[#F7FAF3] p-4">
            <h3 className="text-sm font-bold text-[#0F2417]">Pending Payouts ({pendingPayouts.length})</h3>
            {pendingPayouts.length === 0 ? (
              <p className="py-4 text-xs text-[#43594A]">No pending payout requests.</p>
            ) : (
              <div className="mt-2 space-y-2">
                {pendingPayouts.map((p) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-2xl border border-[#C7D7C0] bg-[#E9F0E4] p-3"
                  >
                    <div>
                      <p className="text-xs font-semibold text-[#0F2417]">{p.sourceMemberCode}</p>
                      <p className="font-mono text-xs text-[#2E4B38]">{formatINR(p.amount)}</p>
                    </div>
                    <button
                      type="button"
                      disabled={!isAdmin}
                      onClick={() => adminApprovePayout(p.id)}
                      className="h-10 rounded-xl bg-[#14532D] px-3 text-xs font-semibold text-white"
                    >
                      Approve
                    </button>
                  </div>
                ))}
              </div>
            )}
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

      {tab === 'rbac' && (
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
                  <option value="admin">admin</option>
                </select>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
