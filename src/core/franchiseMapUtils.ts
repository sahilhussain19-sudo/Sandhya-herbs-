import { INDIA_REAL_STATE_MAPS, type RealDistrictPolygon, type RealStateMapGeometry } from './indiaDistrictMapsData';
import type { FranchiseDistrictSlot } from './types';

export interface ResolvedDistrictMapEntry {
  slot: FranchiseDistrictSlot;
  polygon: RealDistrictPolygon | null;
  cx: number;
  cy: number;
  isSubZonePin?: boolean;
}

const DISTRICT_ALIAS_MAP: Record<string, string> = {
  'kanchanpur flagship': 'varanasi',
  'kanchanpur': 'varanasi',
  'noida g b nagar': 'gautam buddha nagar',
  'noida': 'gautam buddha nagar',
  'g b nagar': 'gautam buddha nagar',
  'mumbai suburban': 'mumbai',
  'haldwani nainital': 'nainital',
  'haldwani': 'nainital',
  'rishikesh': 'dehradun',
  'siliguri': 'darjeeling',
  'durgapur': 'paschim bardhaman',
  'allahabad': 'prayagraj',
  'faizabad': 'ayodhya',
  'gurgaon': 'gurugram',
  'osmanabad': 'dharashiv',
  'hugli': 'hooghly',
  'south delhi': 'delhi',
  'north delhi rohini': 'delhi',
  'west delhi dwarka': 'delhi',
  'east delhi': 'delhi',
};

export function normalizeDistrictKey(name: string): string {
  return name
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function slugifyDistrictId(stateCode: string, districtName: string): string {
  const slug = districtName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `${stateCode.toLowerCase()}-${slug || 'district'}`;
}

export function clampFirestoreMapX(cx: number): number {
  return Math.max(0, Math.min(420, Math.round(cx)));
}

export function clampFirestoreMapY(cy: number): number {
  return Math.max(0, Math.min(360, Math.round(cy)));
}

/**
 * Matches a stored Firestore slot name to a real GeoJSON district name within the same state.
 */
function findMatchingFirestoreSlot(
  stateCode: string,
  realDistrictName: string,
  stateSlots: FranchiseDistrictSlot[],
): FranchiseDistrictSlot | undefined {
  const targetNorm = normalizeDistrictKey(realDistrictName);

  // 1. Exact normalized match
  const exact = stateSlots.find((s) => normalizeDistrictKey(s.districtName) === targetNorm);
  if (exact) return exact;

  // 2. Alias match (excluding Kanchanpur flagship unless Varanasi has no direct Varanasi slot)
  const aliased = stateSlots.filter((s) => {
    const key = normalizeDistrictKey(s.districtName);
    if (stateCode === 'MH' && key === 'aurangabad' && targetNorm === 'chhatrapati sambhajinagar') {
      return true;
    }
    return DISTRICT_ALIAS_MAP[key] === targetNorm;
  });

  if (aliased.length > 0) {
    // Prefer open slot if multiple aliases map to the same polygon
    return aliased.find((s) => s.status === 'open') || aliased[0];
  }

  return undefined;
}

/**
 * Builds the complete list of real districts for a state, merging GeoJSON boundaries with
 * live Firestore status records (`open` vs `vacant`).
 */
export function resolveStateDistricts(
  stateGeo: RealStateMapGeometry,
  allFirestoreSlots: FranchiseDistrictSlot[],
): ResolvedDistrictMapEntry[] {
  const stateSlots = allFirestoreSlots.filter((d) => d.stateCode === stateGeo.stateCode);
  const usedSlotIds = new Set<string>();
  const entries: ResolvedDistrictMapEntry[] = [];

  // Special handling for Delhi NCR (single GeoJSON polygon + 4 crisp NCR sub-zones)
  if (stateGeo.stateCode === 'DL' && stateGeo.districts.length === 1) {
    const delhiPoly = stateGeo.districts[0];
    const subOffsets: Record<string, { dx: number; dy: number }> = {
      'north delhi rohini': { dx: -16, dy: -62 },
      'west delhi dwarka': { dx: -68, dy: 8 },
      'east delhi': { dx: 64, dy: -8 },
      'south delhi': { dx: 14, dy: 64 },
    };

    if (stateSlots.length > 0) {
      for (const slot of stateSlots) {
        const norm = normalizeDistrictKey(slot.districtName);
        const off = subOffsets[norm] || { dx: 0, dy: 0 };
        entries.push({
          slot,
          polygon: delhiPoly,
          cx: Math.max(40, Math.min(400, delhiPoly.cx + off.dx)),
          cy: Math.max(30, Math.min(330, delhiPoly.cy + off.dy)),
          isSubZonePin: true,
        });
      }
      return entries;
    }
  }

  for (const poly of stateGeo.districts) {
    const matched = findMatchingFirestoreSlot(stateGeo.stateCode, poly.name, stateSlots);
    if (matched) {
      usedSlotIds.add(matched.id);
      // Display canonical district name if Firestore had an old alias like "Noida / G.B. Nagar" -> keep friendly or show canonical
      entries.push({
        slot: {
          ...matched,
          mapX: clampFirestoreMapX(poly.cx),
          mapY: clampFirestoreMapY(poly.cy),
        },
        polygon: poly,
        cx: poly.cx,
        cy: poly.cy,
      });
    } else {
      entries.push({
        slot: {
          id: slugifyDistrictId(stateGeo.stateCode, poly.name),
          stateCode: stateGeo.stateCode,
          stateName: stateGeo.stateName,
          districtName: poly.name,
          status: 'vacant',
          mapX: clampFirestoreMapX(poly.cx),
          mapY: clampFirestoreMapY(poly.cy),
        },
        polygon: poly,
        cx: poly.cx,
        cy: poly.cy,
      });
    }
  }

  // Include any extra custom Firestore slots (like Kanchanpur Flagship HQ) that didn't claim their own polygon
  for (const extra of stateSlots) {
    if (usedSlotIds.has(extra.id)) continue;
    const norm = normalizeDistrictKey(extra.districtName);
    const aliasTarget = DISTRICT_ALIAS_MAP[norm];
    const targetPoly = aliasTarget
      ? stateGeo.districts.find((p) => normalizeDistrictKey(p.name) === aliasTarget) || null
      : null;
    const cx = targetPoly ? Math.max(24, targetPoly.cx - 10) : Math.min(410, Math.max(30, extra.mapX));
    const cy = targetPoly ? Math.min(340, targetPoly.cy + 12) : Math.min(340, Math.max(25, extra.mapY));
    entries.push({
      slot: extra,
      polygon: null,
      cx,
      cy,
      isSubZonePin: true,
    });
  }

  // Sort: Open centres first, then alphabetical
  return entries.sort((a, b) => {
    if (a.slot.status !== b.slot.status) {
      return a.slot.status === 'open' ? -1 : 1;
    }
    return a.slot.districtName.localeCompare(b.slot.districtName);
  });
}

export function computeAllIndiaFranchiseSummary(allFirestoreSlots: FranchiseDistrictSlot[]): {
  totalStates: number;
  totalDistricts: number;
  openCount: number;
  vacantCount: number;
  byState: Record<string, { open: number; vacant: number; total: number }>;
} {
  const byState: Record<string, { open: number; vacant: number; total: number }> = {};
  let totalDistricts = 0;
  let openCount = 0;
  let vacantCount = 0;

  for (const st of INDIA_REAL_STATE_MAPS) {
    const resolved = resolveStateDistricts(st, allFirestoreSlots);
    const open = resolved.filter((r) => r.slot.status === 'open').length;
    const vacant = resolved.length - open;
    byState[st.stateCode] = { open, vacant, total: resolved.length };
    totalDistricts += resolved.length;
    openCount += open;
    vacantCount += vacant;
  }

  return {
    totalStates: INDIA_REAL_STATE_MAPS.length,
    totalDistricts,
    openCount,
    vacantCount,
    byState,
  };
}
