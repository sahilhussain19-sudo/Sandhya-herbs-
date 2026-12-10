import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Layers,
  MapPin,
  Minus,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react';
import { useApp } from './AppContext';
import { formatINR } from './i18n';
import { compressImageFileToDataUrl } from './imageUpload';
import {
  clampFirestoreMapX,
  clampFirestoreMapY,
  resolveStateDistricts,
} from './franchiseMapUtils';
import { INDIA_REAL_STATE_MAPS } from './indiaDistrictMapsData';
import {
  DEFAULT_FRANCHISE_LEVELS,
  PRESET_GALLERY_IMAGES,
} from './seedData';
import type { FranchiseDistrictSlot, FranchiseLevelTier } from './types';

export const AdminFranchiseManager: React.FC = () => {
  const {
    isAdmin,
    systemConfig,
    franchiseDistricts,
    franchiseLevels,
    allFranchiseInquiries,
    adminUpdateSystemConfig,
    adminSaveFranchiseLevels,
    adminUpsertFranchiseDistrict,
    adminDeleteFranchiseDistrict,
    adminResetFranchiseMapToDhanbad,
    adminReviewFranchiseInquiry,
    showToast,
  } = useApp();

  const [packageFee, setPackageFee] = useState(String(systemConfig.franchisePackageFeeInr || 500000));
  const [outlookUrl, setOutlookUrl] = useState(
    systemConfig.franchiseOutlookImageUrl ||
      '/assets/aistudio/c26a3905-7de7-4bab-a44b-5a7cad44220e_5028bbd2.png',
  );
  const [savingPkg, setSavingPkg] = useState(false);

  const [levelDrafts, setLevelDrafts] = useState<FranchiseLevelTier[]>(
    franchiseLevels.length > 0 ? franchiseLevels : DEFAULT_FRANCHISE_LEVELS,
  );
  const [pkgDirty, setPkgDirty] = useState(false);
  const [pkgError, setPkgError] = useState<string | null>(null);
  const [levelsDirty, setLevelsDirty] = useState(false);
  const [levelsError, setLevelsError] = useState<string | null>(null);
  const [savingLevels, setSavingLevels] = useState(false);

  const [filterState, setFilterState] = useState('JH');
  const [resettingMap, setResettingMap] = useState(false);
  const [districtSearch, setDistrictSearch] = useState('');
  const [newDistrictName, setNewDistrictName] = useState('');
  const [newStatus, setNewStatus] = useState<'open' | 'vacant'>('open');
  const [newCentreName, setNewCentreName] = useState('');
  const [newCityAddr, setNewCityAddr] = useState('');
  const [savingDistrict, setSavingDistrict] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (pkgDirty) return;
    setPackageFee(String(systemConfig.franchisePackageFeeInr || 500000));
    if (systemConfig.franchiseOutlookImageUrl) {
      setOutlookUrl(systemConfig.franchiseOutlookImageUrl);
    }
  }, [systemConfig.franchisePackageFeeInr, systemConfig.franchiseOutlookImageUrl, pkgDirty]);

  useEffect(() => {
    if (levelsDirty) return;
    const src = franchiseLevels.length > 0 ? franchiseLevels : DEFAULT_FRANCHISE_LEVELS;
    const fiveOnly = [1, 2, 3, 4, 5].map((levelNum) => {
      const found = src.find((l) => l.level === levelNum);
      return found || DEFAULT_FRANCHISE_LEVELS.find((d) => d.level === levelNum)!;
    });
    setLevelDrafts(fiveOnly);
  }, [franchiseLevels, levelsDirty]);

  const parsedPackageFee = useMemo(
    () => Math.max(10000, Math.min(50000000, Number(packageFee) || 500000)),
    [packageFee],
  );

  const activeLevelsCount = useMemo(
    () => levelDrafts.filter((lvl) => (Number(lvl.commissionRatePct) || 0) > 0).length,
    [levelDrafts],
  );

  const totalFiveLevelRatePct = useMemo(
    () =>
      Math.round(
        levelDrafts.reduce((sum, lvl) => sum + (Number(lvl.commissionRatePct) || 0), 0) * 100,
      ) / 100,
    [levelDrafts],
  );

  const totalFiveLevelPoolInr = useMemo(
    () =>
      levelDrafts.reduce(
        (sum, lvl) =>
          sum + Math.round((parsedPackageFee * (Number(lvl.commissionRatePct) || 0)) / 100),
        0,
      ),
    [levelDrafts, parsedPackageFee],
  );

  const adjustLevelRate = (levelNum: number, delta: number) => {
    setLevelsDirty(true);
    setLevelsError(null);
    setLevelDrafts((prev) =>
      prev.map((x) => {
        if (x.level !== levelNum) return x;
        const next = Math.round(Math.max(0, Math.min(50, (Number(x.commissionRatePct) || 0) + delta)) * 100) / 100;
        return { ...x, commissionRatePct: next };
      }),
    );
  };

  const setLevelRateExact = (levelNum: number, value: number) => {
    setLevelsDirty(true);
    setLevelsError(null);
    const clamped = Number.isFinite(value)
      ? Math.round(Math.max(0, Math.min(50, value)) * 1000) / 1000
      : 0;
    setLevelDrafts((prev) =>
      prev.map((x) => (x.level === levelNum ? { ...x, commissionRatePct: clamped } : x)),
    );
  };

  const handleResetDefaultLevels = () => {
    setLevelsDirty(true);
    setLevelsError(null);
    setLevelDrafts(DEFAULT_FRANCHISE_LEVELS.map((d) => ({ ...d })));
    showToast('Default 5-level rates (6%, 4%, 3%, 2%, 1%) loaded. Click Save to publish.');
  };

  const activeStateGeo = useMemo(
    () => INDIA_REAL_STATE_MAPS.find((s) => s.stateCode === filterState) || INDIA_REAL_STATE_MAPS[0],
    [filterState],
  );

  const resolvedStateDistricts = useMemo(
    () => resolveStateDistricts(activeStateGeo, franchiseDistricts),
    [activeStateGeo, franchiseDistricts],
  );

  const filteredDistricts = useMemo(() => {
    const q = districtSearch.trim().toLowerCase();
    if (!q) return resolvedStateDistricts;
    return resolvedStateDistricts.filter(
      (entry) =>
        entry.slot.districtName.toLowerCase().includes(q) ||
        (entry.slot.centreName || '').toLowerCase().includes(q),
    );
  }, [resolvedStateDistricts, districtSearch]);

  const storedIds = useMemo(
    () => new Set(franchiseDistricts.map((d) => d.id)),
    [franchiseDistricts],
  );

  const handleSaveFranchiseConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setSavingPkg(true);
    setPkgError(null);
    try {
      await adminUpdateSystemConfig({
        directRatePct: systemConfig.directRatePct,
        clinicCashbackPct: systemConfig.clinicCashbackPct,
        minPayoutAmount: systemConfig.minPayoutAmount,
        minDepositAmount: systemConfig.minDepositAmount ?? 100,
        idActivationFeeInr: systemConfig.idActivationFeeInr ?? 1500,
        companyUpiId: systemConfig.companyUpiId || 'sandhyaherbs@sbi',
        companyBankName: systemConfig.companyBankName || 'State Bank of India',
        companyAccountName: systemConfig.companyAccountName || 'Sandhya Herbs Wellness Centre',
        companyAccountNumber: systemConfig.companyAccountNumber || '394810294810',
        companyIfsc: systemConfig.companyIfsc || 'SBIN0004128',
        depositQrUrl: systemConfig.depositQrUrl || '',
        franchisePackageFeeInr: Math.max(10000, Number(packageFee) || 500000),
        franchiseOutlookImageUrl: outlookUrl.trim(),
      });
      setPkgDirty(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to save franchise settings.';
      setPkgError(msg);
      showToast(msg);
    } finally {
      setSavingPkg(false);
    }
  };

  const handleUploadOutlook = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await compressImageFileToDataUrl(file);
      setPkgDirty(true);
      setPkgError(null);
      setOutlookUrl(dataUrl);
      showToast('Outlook photo compressed and ready to save.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to upload photo.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSaveLevels = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setSavingLevels(true);
    setLevelsError(null);
    try {
      await adminSaveFranchiseLevels(levelDrafts);
      setLevelsDirty(false);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to save 5-level franchise plan.';
      setLevelsError(msg);
      showToast(msg);
    } finally {
      setSavingLevels(false);
    }
  };

  const handleToggleDistrict = async (slot: FranchiseDistrictSlot, cx: number, cy: number) => {
    if (!isAdmin) return;
    const nextStatus = slot.status === 'open' ? 'vacant' : 'open';
    setBusyId(slot.id);
    try {
      await adminUpsertFranchiseDistrict({
        ...slot,
        status: nextStatus,
        mapX: clampFirestoreMapX(cx),
        mapY: clampFirestoreMapY(cy),
        centreName:
          nextStatus === 'open'
            ? slot.centreName || `Sandhya Herbs ${slot.districtName} Physiotherapy Centre`
            : slot.centreName,
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleAddDistrict = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !newDistrictName.trim()) return;
    const matchedGeo = resolvedStateDistricts.find(
      (r) => r.slot.districtName.toLowerCase() === newDistrictName.trim().toLowerCase(),
    );
    setSavingDistrict(true);
    try {
      const cleanSlug = newDistrictName
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      const id = matchedGeo?.slot.id || `${activeStateGeo.stateCode.toLowerCase()}-${cleanSlug || Date.now()}`;
      await adminUpsertFranchiseDistrict({
        id,
        stateCode: activeStateGeo.stateCode,
        stateName: activeStateGeo.stateName,
        districtName: matchedGeo?.slot.districtName || newDistrictName.trim(),
        status: newStatus,
        ...(newCentreName.trim()
          ? { centreName: newCentreName.trim() }
          : newStatus === 'open'
            ? { centreName: `Sandhya Herbs ${newDistrictName.trim()} Physiotherapy Centre` }
            : {}),
        ...(newCityAddr.trim() ? { cityAddress: newCityAddr.trim() } : {}),
        mapX: clampFirestoreMapX(matchedGeo?.cx ?? 220),
        mapY: clampFirestoreMapY(matchedGeo?.cy ?? 180),
      });
      setNewDistrictName('');
      setNewCentreName('');
      setNewCityAddr('');
    } finally {
      setSavingDistrict(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Separation Notice Banner */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#EAB308]/60 bg-[#FEFCE8] px-4 py-3 text-xs text-[#713F12]">
        <div className="flex items-center gap-2">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[#B45309]" />
          <span>
            <strong>Independent Franchise Model (5 Levels Only):</strong> Admin controls all 5 franchise levels, rates (%), titles, package fee, and district approvals separately from the 10-Level Product &amp; Clinic Plan.
          </span>
        </div>
        <span className="rounded-md bg-[#FEF3C7] px-2.5 py-1 font-mono text-[11px] font-bold text-[#92400E]">
          5-LEVEL ADMIN CONTROL
        </span>
      </div>

      {/* 1. Franchise Package & Outlook Image Settings */}
      <form
        onSubmit={handleSaveFranchiseConfig}
        className="rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="flex items-center gap-2 text-base font-semibold text-[#0F2417]">
              <Building2 className="h-4 w-4 text-[#14532D]" />
              Franchise Package &amp; Physiotherapy Outlook Photo
            </h3>
            <p className="text-xs text-[#43594A]">
              Update the clinic setup fee and storefront outlook image shown on the Franchise Portal.
            </p>
          </div>
          <button
            type="submit"
            disabled={!isAdmin || savingPkg}
            className="rounded-lg bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F3F22] disabled:opacity-50"
          >
            {savingPkg
              ? 'Saving...'
              : pkgDirty
                ? 'Save Franchise Settings *'
                : 'Save Franchise Settings'}
          </button>
        </div>

        {pkgError && (
          <div className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
            Save failed: {pkgError}
          </div>
        )}

        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#2E4B38]">
              Franchise Setup Package Fee (₹)
            </label>
            <input
              type="number"
              min={10000}
              max={50000000}
              value={packageFee}
              onChange={(e) => {
                setPkgDirty(true);
                setPkgError(null);
                setPackageFee(e.target.value);
              }}
              className="h-10 w-full rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 font-mono text-sm font-bold text-[#0F2417]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#2E4B38]">
              Clinic Outlook Image (Preset or Upload)
            </label>
            <div className="flex gap-2">
              <select
                value={PRESET_GALLERY_IMAGES.some((p) => p.url === outlookUrl) ? outlookUrl : ''}
                onChange={(e) => {
                  if (e.target.value) {
                    setPkgDirty(true);
                    setPkgError(null);
                    setOutlookUrl(e.target.value);
                  }
                }}
                className="h-10 flex-1 rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-2.5 text-xs text-[#0F2417]"
              >
                <option value="">Custom Uploaded Image</option>
                {PRESET_GALLERY_IMAGES.map((img) => (
                  <option key={img.url} value={img.url}>
                    {img.label}
                  </option>
                ))}
              </select>
              <label className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-xl border border-[#C7D7C0] bg-[#ECF2E8] px-3 text-xs font-semibold text-[#14532D]">
                <Upload className="h-3.5 w-3.5" />
                Upload
                <input type="file" accept="image/*" onChange={handleUploadOutlook} className="hidden" />
              </label>
            </div>
          </div>
        </div>
      </form>

      {/* 2. Dynamic 5-Level Franchise Referral Income Control */}
      <form
        onSubmit={handleSaveLevels}
        className="rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-base font-semibold text-[#0F2417]">
              <Layers className="h-4 w-4 text-[#14532D]" />
              Franchise Level Income Control (5 Levels)
            </h3>
            <p className="text-xs text-[#43594A]">
              Full Admin control over Level 1 to Level 5 commission rates (%), tier names, and benefit notes (set 0% to pause a level). Updates live on the Franchise Portal and payouts.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!isAdmin || savingLevels}
              onClick={handleResetDefaultLevels}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#C7D7C0] bg-[#FCFDFA] px-3 py-2 text-xs font-semibold text-[#2E4B38] hover:bg-[#ECF2E8] disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Defaults (6/4/3/2/1%)
            </button>
            <button
              type="submit"
              disabled={!isAdmin || savingLevels}
              className="rounded-lg bg-[#14532D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F3F22] disabled:opacity-50"
            >
              {savingLevels
                ? 'Saving...'
                : levelsDirty
                  ? 'Save 5-Level Franchise Plan *'
                  : 'Save 5-Level Franchise Plan'}
            </button>
          </div>
        </div>

        {levelsError && (
          <div className="rounded-xl border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-800">
            Save failed: {levelsError}
          </div>
        )}

        {/* Live 5-Level Payout Pool Summary */}
        <div className="grid gap-3 rounded-xl border border-[#14532D]/20 bg-[#0A3D12] p-4 text-white sm:grid-cols-3">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-[#A7F3D0]">Active Depth</p>
            <p className="mt-0.5 font-mono text-base font-bold text-[#FACC15]">
              {activeLevelsCount} of 5 Levels Active (L1–L5)
            </p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wider text-[#A7F3D0]">
              Total 5-Level Commission %
            </p>
            <p className="mt-0.5 font-mono text-base font-bold text-white">
              {totalFiveLevelRatePct}% of Setup Package
            </p>
          </div>
          <div>
            <p className="text-[11px] uppercase tracking-wider text-[#A7F3D0]">
              Total Pool Per Approved Centre
            </p>
            <p className="mt-0.5 font-mono text-base font-bold text-[#FACC15]">
              {formatINR(totalFiveLevelPoolInr)}{' '}
              <span className="text-[11px] font-normal text-[#D1FAE5]">
                on {formatINR(parsedPackageFee)}
              </span>
            </p>
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {levelDrafts.map((lvl) => {
            const rateNum = Number(lvl.commissionRatePct) || 0;
            const rupeePerFranchise = Math.round((parsedPackageFee * rateNum) / 100);
            const defaultRate = DEFAULT_FRANCHISE_LEVELS.find((d) => d.level === lvl.level)?.commissionRatePct ?? 1;
            return (
              <div
                key={lvl.id}
                className="flex flex-col justify-between rounded-xl border border-[#DCE6D6] bg-[#FCFDFA] p-3.5 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="rounded-md bg-[#ECF2E8] px-2 py-0.5 font-mono text-xs font-bold text-[#14532D]">
                      Level {lvl.level}
                    </span>
                    <button
                      type="button"
                      disabled={!isAdmin}
                      onClick={() => setLevelRateExact(lvl.level, rateNum > 0 ? 0 : defaultRate)}
                      className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold transition-colors ${
                        rateNum > 0
                          ? 'bg-[#DCFCE7] text-[#166534] hover:bg-[#BBF7D0]'
                          : 'bg-rose-100 text-rose-700 hover:bg-rose-200'
                      }`}
                    >
                      {rateNum > 0 ? 'Active' : 'Paused'}
                    </button>
                  </div>
                  <span className="font-mono text-xs font-bold text-[#15803D]">
                    {formatINR(rupeePerFranchise)} / centre
                  </span>
                </div>

                <div>
                  <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-[#43594A]">
                    Tier Title
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={lvl.tierLabel}
                    onChange={(e) => {
                      setLevelsDirty(true);
                      setLevelsError(null);
                      setLevelDrafts((prev) =>
                        prev.map((x) =>
                          x.level === lvl.level ? { ...x, tierLabel: e.target.value } : x,
                        ),
                      );
                    }}
                    className="h-9 w-full rounded-lg border border-[#C7D7C0] bg-[#F7FAF3] px-2.5 text-xs font-semibold text-[#0F2417]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-[#43594A]">
                    Benefit Description
                  </label>
                  <input
                    type="text"
                    maxLength={200}
                    value={lvl.benefitSummary}
                    onChange={(e) => {
                      setLevelsDirty(true);
                      setLevelsError(null);
                      setLevelDrafts((prev) =>
                        prev.map((x) =>
                          x.level === lvl.level ? { ...x, benefitSummary: e.target.value } : x,
                        ),
                      );
                    }}
                    className="h-9 w-full rounded-lg border border-[#C7D7C0] bg-[#F7FAF3] px-2.5 text-[11px] text-[#2E4B38]"
                  />
                </div>

                <div className="space-y-1.5 border-t border-[#EDF3EA] pt-2">
                  <div className="flex items-center justify-between">
                    <label className="text-[11px] font-semibold text-[#2E4B38]">
                      Commission Rate (%)
                    </label>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={!isAdmin || lvl.commissionRatePct <= 0}
                        onClick={() => adjustLevelRate(lvl.level, -0.5)}
                        aria-label={`Decrease Level ${lvl.level} rate`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#C7D7C0] bg-[#F7FAF3] text-[#14532D] hover:bg-[#ECF2E8] disabled:opacity-40"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <input
                        type="number"
                        step="any"
                        min={0}
                        max={50}
                        value={lvl.commissionRatePct}
                        onChange={(e) => setLevelRateExact(lvl.level, Number(e.target.value))}
                        className="h-8 w-16 rounded-lg border border-[#C7D7C0] bg-[#FCFDFA] px-1.5 text-center font-mono text-xs font-bold text-[#14532D]"
                      />
                      <button
                        type="button"
                        disabled={!isAdmin || lvl.commissionRatePct >= 50}
                        onClick={() => adjustLevelRate(lvl.level, 0.5)}
                        aria-label={`Increase Level ${lvl.level} rate`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#C7D7C0] bg-[#F7FAF3] text-[#14532D] hover:bg-[#ECF2E8] disabled:opacity-40"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={50}
                    step={0.5}
                    value={Math.min(50, Number(lvl.commissionRatePct) || 0)}
                    onChange={(e) => setLevelRateExact(lvl.level, Number(e.target.value))}
                    className="w-full accent-[#14532D]"
                  />
                </div>
              </div>
            );
          })}
        </div>
      </form>

      {/* 3. State & District Map Manager (Booked vs Vacant across all 22 States / 638 Real Districts) */}
      <div className="rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-base font-semibold text-[#0F2417]">
              <MapPin className="h-4 w-4 text-[#14532D]" />
              State Map Districts — Mark Booked / Vacant
            </h3>
            <p className="text-xs text-[#43594A]">
              Pick any of the 22 Indian states to toggle any real district between Booked and Vacant.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!isAdmin || resettingMap}
              onClick={async () => {
                setResettingMap(true);
                try {
                  setFilterState('JH');
                  await adminResetFranchiseMapToDhanbad();
                } finally {
                  setResettingMap(false);
                }
              }}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 text-xs font-semibold text-[#14532D] hover:bg-[#ECF2E8] disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {resettingMap ? 'Resetting...' : 'Reset: Dhanbad Only Booked'}
            </button>

            <select
              value={filterState}
              onChange={(e) => {
                setFilterState(e.target.value);
                setDistrictSearch('');
              }}
              className="h-10 rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 text-xs font-bold text-[#0F2417]"
            >
              {INDIA_REAL_STATE_MAPS.map((st) => (
                <option key={st.stateCode} value={st.stateCode}>
                  {st.stateName} ({st.districts.length} Districts)
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Update / Add District Centre Details Form */}
        <form onSubmit={handleAddDistrict} className="grid gap-2.5 rounded-xl border border-[#DCE6D6] bg-[#FCFDFA] p-3.5 sm:grid-cols-5">
          <input
            type="text"
            required
            list="admin-real-districts-datalist"
            value={newDistrictName}
            onChange={(e) => setNewDistrictName(e.target.value)}
            placeholder="District Name (e.g. Ranchi)"
            className="h-10 rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] px-3 text-xs"
          />
          <datalist id="admin-real-districts-datalist">
            {activeStateGeo.districts.map((d) => (
              <option key={d.name} value={d.name} />
            ))}
          </datalist>
          <select
            value={newStatus}
            onChange={(e) => setNewStatus(e.target.value as 'open' | 'vacant')}
            className="h-10 rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] px-3 text-xs font-semibold"
          >
            <option value="open">Outlet Booked</option>
            <option value="vacant">Vacant (Available)</option>
          </select>
          <input
            type="text"
            value={newCentreName}
            onChange={(e) => setNewCentreName(e.target.value)}
            placeholder="Centre Name (if open)"
            className="h-10 rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] px-3 text-xs"
          />
          <input
            type="text"
            value={newCityAddr}
            onChange={(e) => setNewCityAddr(e.target.value)}
            placeholder="City Address (optional)"
            className="h-10 rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] px-3 text-xs"
          />
          <button
            type="submit"
            disabled={!isAdmin || savingDistrict}
            className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#14532D] px-3 text-xs font-semibold text-white hover:bg-[#0F3F22]"
          >
            <Plus className="h-3.5 w-3.5" />
            Save District
          </button>
        </form>

        {/* Search Box */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <input
            type="text"
            value={districtSearch}
            onChange={(e) => setDistrictSearch(e.target.value)}
            placeholder={`Search ${resolvedStateDistricts.length} districts in ${activeStateGeo.stateName}...`}
            className="h-9 w-full max-w-sm rounded-xl border border-[#C7D7C0] bg-[#FCFDFA] px-3 text-xs text-[#0F2417]"
          />
          <span className="font-mono text-xs text-[#43594A]">
            Showing {filteredDistricts.length} of {resolvedStateDistricts.length} districts
          </span>
        </div>

        {/* All Real Districts List */}
        <div className="grid max-h-[380px] gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
          {filteredDistricts.map((entry) => {
            const slot = entry.slot;
            const isStored = storedIds.has(slot.id);
            return (
              <div
                key={slot.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-[#DCE6D6] bg-[#FCFDFA] p-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-[#0F2417]">{slot.districtName}</p>
                  <p className="truncate text-[11px] text-[#5A7261]">
                    {slot.status === 'open' ? slot.centreName || 'Outlet Booked' : 'Vacant (Available)'}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={!isAdmin || busyId === slot.id}
                    onClick={() => handleToggleDistrict(slot, entry.cx, entry.cy)}
                    className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-colors whitespace-nowrap ${
                      slot.status === 'open'
                        ? 'bg-[#DCFCE7] text-[#166534] hover:bg-[#BBF7D0]'
                        : 'bg-[#FEF3C7] text-[#92400E] hover:bg-[#FDE68A]'
                    }`}
                  >
                    {slot.status === 'open' ? 'Booked ✓' : 'Mark Booked'}
                  </button>
                  {isStored && (
                    <button
                      type="button"
                      disabled={!isAdmin}
                      onClick={() => adminDeleteFranchiseDistrict(slot.id)}
                      aria-label="Reset district"
                      className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 4. Franchise Applications Review Queue */}
      <div className="rounded-2xl border border-[#C7D7C0] bg-[#F7FAF3] p-5 space-y-3">
        <h3 className="text-base font-semibold text-[#0F2417]">
          Franchise Applications ({allFranchiseInquiries.length})
        </h3>

        {allFranchiseInquiries.length === 0 ? (
          <p className="text-xs text-[#5A7261]">No franchise applications submitted yet.</p>
        ) : (
          <div className="divide-y divide-[#DCE6D6]">
            {allFranchiseInquiries.map((inq) => (
              <div
                key={inq.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
              >
                <div>
                  <p className="font-bold text-[#0F2417]">
                    {inq.applicantName} · <span className="font-mono text-[#14532D]">{inq.phone}</span>
                  </p>
                  <p className="text-[#43594A]">
                    District: <strong>{inq.districtName}, {inq.stateName}</strong> · Sponsor:{' '}
                    <span className="font-mono">{inq.sponsorCode || 'Direct'}</span>
                  </p>
                  {inq.notes && <p className="text-[11px] text-[#5A7261]">Note: {inq.notes}</p>}
                </div>

                {inq.status === 'pending' ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={!isAdmin}
                      onClick={() => adminReviewFranchiseInquiry(inq.id, 'approved')}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#14532D] px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={!isAdmin}
                      onClick={() => adminReviewFranchiseInquiry(inq.id, 'rejected')}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Reject
                    </button>
                  </div>
                ) : (
                  <span
                    className={`rounded-md px-2.5 py-1 text-[11px] font-bold uppercase ${
                      inq.status === 'approved'
                        ? 'bg-[#DCFCE7] text-[#166534]'
                        : 'bg-rose-100 text-rose-700'
                    }`}
                  >
                    {inq.status}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
