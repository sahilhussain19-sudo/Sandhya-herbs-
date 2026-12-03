import React, { useMemo, useState } from 'react';
import {
  Building2,
  CheckCircle2,
  Compass,
  MapPin,
  Navigation,
  Search,
  Sparkles,
} from 'lucide-react';
import {
  computeAllIndiaFranchiseSummary,
  resolveStateDistricts,
  type ResolvedDistrictMapEntry,
} from './franchiseMapUtils';
import { INDIA_REAL_STATE_MAPS } from './indiaDistrictMapsData';
import type { FranchiseDistrictSlot, LanguageCode } from './types';

interface IndiaStateMapProps {
  districts: FranchiseDistrictSlot[];
  language: LanguageCode;
  selectedStateCode: string;
  onSelectStateCode: (code: string) => void;
  selectedDistrictId: string | null;
  onSelectDistrict: (slot: FranchiseDistrictSlot) => void;
  onApplyForVacantDistrict: (slot: FranchiseDistrictSlot) => void;
  compact?: boolean;
}

export const IndiaStateMap: React.FC<IndiaStateMapProps> = ({
  districts,
  language,
  selectedStateCode,
  onSelectStateCode,
  selectedDistrictId,
  onSelectDistrict,
  onApplyForVacantDistrict,
  compact = false,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'vacant'>('all');
  const [districtSearch, setDistrictSearch] = useState('');
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const activeState = useMemo(
    () =>
      INDIA_REAL_STATE_MAPS.find((s) => s.stateCode === selectedStateCode) ||
      INDIA_REAL_STATE_MAPS[0],
    [selectedStateCode],
  );

  const allIndiaSummary = useMemo(
    () => computeAllIndiaFranchiseSummary(districts),
    [districts],
  );

  const resolvedEntries = useMemo(
    () => resolveStateDistricts(activeState, districts),
    [activeState, districts],
  );

  const openCount = useMemo(
    () => resolvedEntries.filter((e) => e.slot.status === 'open').length,
    [resolvedEntries],
  );
  const vacantCount = resolvedEntries.length - openCount;

  const filteredEntries = useMemo(() => {
    const q = districtSearch.trim().toLowerCase();
    return resolvedEntries.filter((entry) => {
      if (statusFilter !== 'all' && entry.slot.status !== statusFilter) return false;
      if (!q) return true;
      return (
        entry.slot.districtName.toLowerCase().includes(q) ||
        (entry.slot.centreName || '').toLowerCase().includes(q)
      );
    });
  }, [resolvedEntries, statusFilter, districtSearch]);

  const activeEntry = useMemo(
    () =>
      resolvedEntries.find((e) => e.slot.id === selectedDistrictId) ||
      resolvedEntries.find((e) => e.slot.status === 'open') ||
      resolvedEntries[0] ||
      null,
    [resolvedEntries, selectedDistrictId],
  );

  const hoveredEntry = useMemo(
    () => (hoveredId ? resolvedEntries.find((e) => e.slot.id === hoveredId) || null : null),
    [resolvedEntries, hoveredId],
  );

  // Determine which markers receive floating SVG name pills (open + active + hovered) without cluttering all 75 districts
  const labeledEntries = useMemo(() => {
    const list: Array<ResolvedDistrictMapEntry & { labelDy: number }> = [];
    const seen = new Set<string>();

    const candidates: ResolvedDistrictMapEntry[] = [];
    for (const e of resolvedEntries) {
      if (e.slot.status === 'open') candidates.push(e);
    }
    if (activeEntry) candidates.push(activeEntry);
    if (hoveredEntry) candidates.push(hoveredEntry);

    for (const item of candidates) {
      if (seen.has(item.slot.id)) continue;
      seen.add(item.slot.id);

      // Stagger vertical offset if another label is nearby
      let labelDy = -12;
      const nearby = list.some(
        (prev) => Math.abs(prev.cx - item.cx) < 54 && Math.abs(prev.cy + prev.labelDy - (item.cy + labelDy)) < 14,
      );
      if (nearby) {
        labelDy = 16;
      }
      list.push({ ...item, labelDy });
    }
    return list;
  }, [resolvedEntries, activeEntry, hoveredEntry]);

  const handleStateChange = (code: string) => {
    setDistrictSearch('');
    setHoveredId(null);
    onSelectStateCode(code);
  };

  const inspectTarget = hoveredEntry || activeEntry;

  return (
    <div className="space-y-4">
      {/* State Selector Strip + 22-State Dropdown */}
      <div className="flex flex-col gap-3 rounded-2xl border border-[#DCE5D5] bg-[#FCFDFA] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#145A1A]">
              {`Interactive District Map (${allIndiaSummary.totalStates} States · ${allIndiaSummary.totalDistricts} Districts)`}
            </p>
            <h3 className="mt-0.5 font-display text-lg font-bold text-[#111827]">
              {activeState.stateName}{' '}
              <span className="font-mono text-xs font-semibold text-[#4B5563]">
                ({openCount} Booked · {vacantCount} Vacant / {resolvedEntries.length} Districts)
              </span>
            </h3>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="franchise-state-select" className="text-xs font-semibold text-[#374151]">
              State:
            </label>
            <select
              id="franchise-state-select"
              value={activeState.stateCode}
              onChange={(e) => handleStateChange(e.target.value)}
              className="h-10 rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] px-3 text-xs font-bold text-[#111827] focus:border-[#145A1A] focus:outline-none"
            >
              {INDIA_REAL_STATE_MAPS.map((st) => {
                const counts = allIndiaSummary.byState[st.stateCode];
                return (
                  <option key={st.stateCode} value={st.stateCode}>
                    {st.stateName} ({counts?.open || 0} Booked · {counts?.vacant || 0} Vacant)
                  </option>
                );
              })}
            </select>
          </div>
        </div>

        {/* Scrollable Quick State Pills (All 22 States) */}
        <div className="flex gap-1.5 overflow-x-auto pb-1">
          {INDIA_REAL_STATE_MAPS.map((st) => {
            const isSelected = st.stateCode === activeState.stateCode;
            const counts = allIndiaSummary.byState[st.stateCode];
            return (
              <button
                key={st.stateCode}
                type="button"
                onClick={() => handleStateChange(st.stateCode)}
                className={`shrink-0 rounded-xl border px-3 py-1.5 text-left transition-colors whitespace-nowrap ${
                  isSelected
                    ? 'border-[#145A1A] bg-[#145A1A] text-white'
                    : 'border-[#DCE5D5] bg-[#F5F8F1] text-[#1F2937] hover:border-[#145A1A]/50'
                }`}
              >
                <span className="block text-xs font-bold">{st.stateName}</span>
                <span
                  className={`block font-mono text-[10px] ${
                    isSelected ? 'text-[#FACC15]' : 'text-[#4B5563]'
                  }`}
                >
                  {counts?.open || 0} Booked · {counts?.vacant || 0} Vacant
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Real GeoJSON SVG State Map + Inspector */}
      <div className={`grid gap-5 ${compact ? 'grid-cols-1' : 'lg:grid-cols-12'}`}>
        {/* Left: Real Multi-District SVG State Map */}
        <div
          className={`${
            compact ? '' : 'lg:col-span-7'
          } rounded-2xl border border-[#DCE5D5] bg-[#F4F8EF] p-4`}
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold">
              <span className="inline-flex items-center gap-1.5 text-[#145A1A]">
                <span className="h-3 w-3 rounded-sm bg-[#15803D] ring-1 ring-[#145A1A]" />
                Outlet Booked
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#4B5563]">
                <span className="h-3 w-3 rounded-sm border border-[#A7BE9E] bg-[#E5EFE0]" />
                Vacant Slot
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#92400E]">
                <span className="h-3 w-3 rounded-sm border border-[#B45309] bg-[#FDE047]" />
                Selected
              </span>
            </div>

            <div className="flex items-center gap-1 rounded-lg border border-[#DCE5D5] bg-[#FCFDFA] p-0.5 text-[11px] font-semibold">
              {(
                [
                  { id: 'all', label: `All (${resolvedEntries.length})` },
                  { id: 'open', label: `Booked (${openCount})` },
                  { id: 'vacant', label: `Vacant (${vacantCount})` },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setStatusFilter(f.id)}
                  className={`rounded-md px-2.5 py-1 transition-colors whitespace-nowrap ${
                    statusFilter === f.id
                      ? 'bg-[#145A1A] text-white'
                      : 'text-[#4B5563] hover:text-[#111827]'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="relative overflow-hidden rounded-2xl border border-[#C7D7C0] bg-[#FAFDF7]">
            {/* Top-left live HUD tooltip */}
            {inspectTarget && (
              <div className="pointer-events-none absolute left-3 top-3 z-10 flex items-center gap-2 rounded-xl border border-[#DCE5D5] bg-[#FCFDFA]/95 px-2.5 py-1.5 shadow-sm backdrop-blur-xs">
                <span
                  className={`h-2.5 w-2.5 rounded-full ${
                    inspectTarget.slot.status === 'open' ? 'bg-[#16A34A]' : 'bg-[#D97706]'
                  }`}
                />
                <span className="text-xs font-bold text-[#111827]">
                  {inspectTarget.slot.districtName}
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    inspectTarget.slot.status === 'open'
                      ? 'bg-[#DCFCE7] text-[#166534]'
                      : 'bg-[#FEF3C7] text-[#92400E]'
                  }`}
                >
                  {inspectTarget.slot.status === 'open' ? 'Outlet Booked' : 'Vacant'}
                </span>
              </div>
            )}

            {/* Top-right Capital & Compass tag */}
            <div className="pointer-events-none absolute right-3 top-3 z-10 hidden items-center gap-1.5 rounded-xl border border-[#DCE5D5] bg-[#FCFDFA]/95 px-2.5 py-1 text-[10px] font-semibold text-[#374151] sm:flex">
              <Compass className="h-3 w-3 text-[#145A1A]" />
              {activeState.stateCode} · Capital: {activeState.capital}
            </div>

            <svg
              viewBox="0 0 440 360"
              role="img"
              aria-label={`${activeState.stateName} real district map showing open and vacant physiotherapy franchise districts`}
              className="h-auto w-full select-none"
            >
              <defs>
                <pattern id="stateMapGrid" width="22" height="22" patternUnits="userSpaceOnUse">
                  <path
                    d="M 22 0 L 0 0 0 22"
                    fill="none"
                    stroke="#EAF1E3"
                    strokeWidth="0.65"
                  />
                </pattern>
              </defs>

              <rect width="440" height="360" fill="url(#stateMapGrid)" />

              {/* Real District Polygons */}
              {resolvedEntries
                .filter((e) => e.polygon !== null && !e.isSubZonePin)
                .map((entry) => {
                  const poly = entry.polygon!;
                  const isOpen = entry.slot.status === 'open';
                  const isSelected = activeEntry?.slot.id === entry.slot.id;
                  const isHovered = hoveredId === entry.slot.id;
                  const matchesSearch =
                    districtSearch.trim().length > 0 &&
                    entry.slot.districtName.toLowerCase().includes(districtSearch.trim().toLowerCase());

                  let fill = '#E5EFE0';
                  let stroke = '#FFFFFF';
                  let strokeWidth = 0.85;

                  if (isOpen) {
                    fill = isSelected ? '#0A3D12' : isHovered ? '#166534' : '#15803D';
                    stroke = isSelected ? '#FACC15' : '#FFFFFF';
                    strokeWidth = isSelected ? 2 : 1.05;
                  } else if (isSelected || matchesSearch) {
                    fill = '#FDE047';
                    stroke = '#0A3D12';
                    strokeWidth = 2;
                  } else if (isHovered) {
                    fill = '#FEF08A';
                    stroke = '#B45309';
                    strokeWidth = 1.3;
                  } else if (statusFilter === 'open') {
                    fill = '#F2F6EE';
                    stroke = '#DCE5D5';
                    strokeWidth = 0.65;
                  } else if (statusFilter === 'vacant') {
                    fill = '#FEF3C7';
                    stroke = '#F59E0B';
                    strokeWidth = 0.75;
                  }

                  return (
                    <path
                      key={`poly-${entry.slot.id}`}
                      d={poly.svgPath}
                      fill={fill}
                      stroke={stroke}
                      strokeWidth={strokeWidth}
                      strokeLinejoin="round"
                      onMouseEnter={() => setHoveredId(entry.slot.id)}
                      onMouseLeave={() => setHoveredId((prev) => (prev === entry.slot.id ? null : prev))}
                      onClick={() => onSelectDistrict(entry.slot)}
                      className="cursor-pointer transition-colors duration-150"
                    >
                      <title>
                        {entry.slot.districtName} —{' '}
                        {isOpen ? 'Outlet Booked' : 'Vacant (Available)'}
                      </title>
                    </path>
                  );
                })}

              {/* Special Outer Polygon for Delhi NCR (1 GeoJSON Polygon + 4 Zone Pins) */}
              {activeState.stateCode === 'DL' && activeState.districts[0] && (
                <path
                  d={activeState.districts[0].svgPath}
                  fill="#E5EFE0"
                  stroke="#145A1A"
                  strokeWidth="1.8"
                  strokeLinejoin="round"
                />
              )}

              {/* Sub-zone pins (e.g. Delhi NCR zones) & Highlighted Marker Pins */}
              {resolvedEntries
                .filter((e) => e.isSubZonePin || e.slot.status === 'open' || activeEntry?.slot.id === e.slot.id)
                .map((entry) => {
                  const isSelected = activeEntry?.slot.id === entry.slot.id;
                  const isOpen = entry.slot.status === 'open';
                  return (
                    <g
                      key={`pin-${entry.slot.id}`}
                      transform={`translate(${entry.cx}, ${entry.cy})`}
                      onMouseEnter={() => setHoveredId(entry.slot.id)}
                      onMouseLeave={() => setHoveredId((prev) => (prev === entry.slot.id ? null : prev))}
                      onClick={() => onSelectDistrict(entry.slot)}
                      className="cursor-pointer"
                    >
                      {isSelected && (
                        <circle
                          r="11"
                          fill={isOpen ? '#FACC15' : '#0A3D12'}
                          fillOpacity="0.25"
                          stroke={isOpen ? '#FACC15' : '#0A3D12'}
                          strokeWidth="1.4"
                        />
                      )}
                      <circle
                        r={isSelected ? 5.5 : isOpen ? 4.2 : 3.5}
                        fill={isOpen ? '#FACC15' : '#D97706'}
                        stroke="#0A3D12"
                        strokeWidth="1.4"
                      />
                    </g>
                  );
                })}

              {/* Crisp Non-Overlapping Floating District Name Labels (Open + Selected + Hovered only) */}
              {labeledEntries.map((item) => {
                const isSelected = activeEntry?.slot.id === item.slot.id;
                const isOpen = item.slot.status === 'open';
                const label =
                  item.slot.districtName.length > 16
                    ? `${item.slot.districtName.slice(0, 15)}…`
                    : item.slot.districtName;
                const boxWidth = Math.max(54, label.length * 5.2 + 12);
                const clampedX = Math.max(boxWidth / 2 + 6, Math.min(434 - boxWidth / 2, item.cx));
                const labelY = Math.max(18, Math.min(346, item.cy + item.labelDy));

                return (
                  <g
                    key={`lbl-${item.slot.id}`}
                    transform={`translate(${clampedX}, ${labelY})`}
                    className="pointer-events-none"
                  >
                    <rect
                      x={-boxWidth / 2}
                      y="-7.5"
                      width={boxWidth}
                      height="15"
                      rx="4"
                      fill={isSelected ? '#0A3D12' : '#FCFDFA'}
                      fillOpacity="0.96"
                      stroke={isOpen ? '#15803D' : '#D97706'}
                      strokeWidth={isSelected ? '1.3' : '0.9'}
                    />
                    <text
                      x="0"
                      y="2.5"
                      textAnchor="middle"
                      fontSize="8.2"
                      fontWeight="700"
                      fill={isSelected ? '#FACC15' : '#111827'}
                    >
                      {label}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          <p className="mt-2.5 flex items-center gap-1.5 text-[11px] text-[#4B5563]">
            <Navigation className="h-3.5 w-3.5 shrink-0 text-[#145A1A]" />
            Click or hover any district polygon on the {activeState.stateName} map to check live centre status or reserve a vacant district.
          </p>
        </div>

        {/* Right: Active Selected District Card + Searchable All-Districts List */}
        <div className={`${compact ? '' : 'lg:col-span-5'} flex flex-col gap-3`}>
          {activeEntry && (
            <div
              className={`rounded-2xl border p-4 ${
                activeEntry.slot.status === 'open'
                  ? 'border-[#16A34A]/40 bg-[#ECFDF5]'
                  : 'border-[#D97706]/45 bg-[#FFFBEB]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase ${
                      activeEntry.slot.status === 'open'
                        ? 'bg-[#15803D] text-white'
                        : 'bg-[#B45309] text-white'
                    }`}
                  >
                    {activeEntry.slot.status === 'open' ? (
                      <>
                        <CheckCircle2 className="h-3 w-3" />
                        Outlet Booked · Active
                      </>
                    ) : (
                      <>
                        <Sparkles className="h-3 w-3" />
                        Vacant · Franchise Available
                      </>
                    )}
                  </span>
                  <h4 className="mt-2 font-display text-lg font-bold text-[#111827]">
                    {activeEntry.slot.districtName}, {activeState.stateName}
                  </h4>
                </div>
                <MapPin
                  className={`h-5 w-5 shrink-0 ${
                    activeEntry.slot.status === 'open' ? 'text-[#15803D]' : 'text-[#B45309]'
                  }`}
                />
              </div>

              {activeEntry.slot.status === 'open' ? (
                <div className="mt-2.5 space-y-1 text-xs text-[#1F2937]">
                  <p className="flex items-center gap-1.5 font-semibold text-[#145A1A]">
                    <Building2 className="h-3.5 w-3.5 shrink-0" />
                    {activeEntry.slot.centreName ||
                      `Sandhya Herbs ${activeEntry.slot.districtName} Physiotherapy Centre`}
                  </p>
                  {activeEntry.slot.cityAddress && (
                    <p className="text-[#4B5563]">{activeEntry.slot.cityAddress}</p>
                  )}
                  <p className="pt-1 text-[11px] font-medium text-[#166534]">
                    Booked District Outlet — official Physiotherapy &amp; Ayurveda Centre assigned to {activeEntry.slot.districtName}.
                  </p>
                </div>
              ) : (
                <div className="mt-2.5 space-y-3">
                  <p className="text-xs leading-relaxed text-[#78350F]">
                    {`${activeEntry.slot.districtName} district slot is currently vacant. Reserve exclusive district rights or refer a clinic partner here.`}
                  </p>
                  <button
                    type="button"
                    onClick={() => onApplyForVacantDistrict(activeEntry.slot)}
                    className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-[#145A1A] px-4 text-xs font-bold text-white hover:bg-[#0E4413] active:scale-[0.99]"
                  >
                    Book {activeEntry.slot.districtName} Franchise
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Searchable Real District Grid for Selected State */}
          <div className="rounded-2xl border border-[#DCE5D5] bg-[#FCFDFA] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#111827]">
                All Districts in {activeState.stateName} ({filteredEntries.length})
              </p>
              <span className="font-mono text-[10px] text-[#4B5563]">
                {openCount} Booked · {vacantCount} Vacant
              </span>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6B7280]" />
              <input
                type="text"
                value={districtSearch}
                onChange={(e) => setDistrictSearch(e.target.value)}
                placeholder={`Search district in ${activeState.stateName}...`}
                className="h-9 w-full rounded-xl border border-[#DCE5D5] bg-[#F7FAF3] pl-8 pr-3 text-xs text-[#111827] placeholder:text-[#6B7280] focus:border-[#145A1A] focus:outline-none"
              />
            </div>

            <div className="grid max-h-[290px] grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
              {filteredEntries.map((entry) => {
                const slot = entry.slot;
                const isSelected = activeEntry?.slot.id === slot.id;
                const isOpen = slot.status === 'open';
                return (
                  <button
                    key={slot.id}
                    type="button"
                    onMouseEnter={() => setHoveredId(slot.id)}
                    onMouseLeave={() => setHoveredId((prev) => (prev === slot.id ? null : prev))}
                    onClick={() => onSelectDistrict(slot)}
                    className={`flex min-h-[46px] items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition-colors ${
                      isSelected
                        ? 'border-[#145A1A] bg-[#EBF3E6]'
                        : 'border-[#E6EBE1] bg-[#FAFBF8] hover:border-[#145A1A]/40'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[#111827]">{slot.districtName}</p>
                      <p className="truncate text-[10px] text-[#4B5563]">
                        {isOpen ? slot.centreName || 'Outlet Booked' : 'Vacant · Available'}
                      </p>
                    </div>
                    <span
                      className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                        isOpen
                          ? 'bg-[#DCFCE7] text-[#166534]'
                          : 'bg-[#FEF3C7] text-[#92400E]'
                      }`}
                    >
                      {isOpen ? 'Booked' : 'Vacant'}
                    </span>
                  </button>
                );
              })}

              {filteredEntries.length === 0 && (
                <p className="col-span-full py-6 text-center text-xs text-[#6B7280]">
                  No district matching &ldquo;{districtSearch}&rdquo; in {activeState.stateName}.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
