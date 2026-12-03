import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAP_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
  testConnection,
} from './firebase';
import {
  DEFAULT_CATALOG,
  DEFAULT_FRANCHISE_DISTRICTS,
  DEFAULT_FRANCHISE_LEVELS,
  DEFAULT_MONTHLY_REPORTS,
  DEFAULT_RANK_REWARDS,
  DEFAULT_SYSTEM_CONFIG,
  DEMO_GENEALOGY_SEED,
  HERO_SLIDES,
  JOINING_PACKAGES,
  LOCKED_PACKAGE_IDS,
  STARTER_PACKAGE_CATALOG_ITEM,
  TEN_LEVEL_MLM_CHART,
} from './seedData';
import {
  dispatchBrowserPushNotification,
  getBrowserPushPermission,
  requestBrowserPushPermission,
} from './notifications';
import { createPaymentIntent, verifyPaymentIntent } from './paymentClient';
import type {
  CartItem,
  CatalogItem,
  CommissionEntry,
  DepositPaymentMode,
  DepositRequest,
  FranchiseDistrictSlot,
  FranchiseInquiry,
  FranchiseLevelTier,
  GenealogyNode,
  HeroSlide,
  JoiningPackage,
  LanguageCode,
  MemberRank,
  MlmLevelTier,
  MonthlyReport,
  NotificationAlert,
  OrderRecord,
  PaymentMethod,
  RankReward,
  SubAdminRecord,
  SystemConfig,
  UserProfile,
  UserRole,
  WithdrawalRequest,
} from './types';

interface AppContextValue {
  authUser: User | null;
  authReady: boolean;
  profile: UserProfile | null;
  isAdmin: boolean;
  isSubAdmin: boolean;
  subAdminRecord: SubAdminRecord | null;
  allSubAdmins: SubAdminRecord[];
  canApprovePayments: boolean;
  canApproveWithdrawals: boolean;
  isStaffOrAdmin: boolean;
  adminUnlocked: boolean;
  adminAuthChecking: boolean;
  adminNeedsMasterSetup: boolean;
  adminEnvPasscodeActive: boolean;
  adminPortalOpen: boolean;
  exitAdminPortal: () => void;
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  catalog: CatalogItem[];
  heroSlides: HeroSlide[];
  mlmLevels: MlmLevelTier[];
  rankRewards: RankReward[];
  genealogyNodes: GenealogyNode[];
  orders: OrderRecord[];
  commissions: CommissionEntry[];
  depositRequests: DepositRequest[];
  withdrawalRequests: WithdrawalRequest[];
  notifications: NotificationAlert[];
  unreadCount: number;
  monthlyReports: MonthlyReport[];
  allMembers: UserProfile[];
  allOrders: OrderRecord[];
  allDeposits: DepositRequest[];
  allWithdrawals: WithdrawalRequest[];
  franchiseDistricts: FranchiseDistrictSlot[];
  franchiseLevels: FranchiseLevelTier[];
  franchiseInquiries: FranchiseInquiry[];
  allFranchiseInquiries: FranchiseInquiry[];
  systemConfig: SystemConfig;
  joiningPackages: JoiningPackage[];
  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  cartDirectCommission: number;
  pushPermission: NotificationPermission | 'unsupported';
  toastMessage: string | null;
  clearToast: () => void;
  showToast: (msg: string) => void;
  authModalOpen: boolean;
  authModalMode: 'signup' | 'signin';
  authModalPrefillSponsor: string;
  openAuthModal: (mode?: 'signup' | 'signin', prefillSponsorCode?: string) => void;
  closeAuthModal: () => void;
  depositModalOpen: boolean;
  depositModalAmount: number;
  depositModalInitialTab: 'deposit' | 'withdraw';
  depositModalContextLabel: string;
  openPackageDepositModal: (opts?: {
    amount?: number;
    tab?: 'deposit' | 'withdraw';
    contextLabel?: string;
  }) => void;
  closePackageDepositModal: () => void;
  registerWithPortal: (params: {
    displayName: string;
    phone?: string;
    sponsorCode?: string;
    preferredLeg?: 'auto' | 'left' | 'right';
    includeStarterPackage?: boolean;
  }) => Promise<void>;
  loginWithGooglePortal: (sponsorCode?: string) => Promise<void>;
  logout: () => Promise<void>;
  addToCart: (item: CatalogItem, appointmentDate?: string) => void;
  activateStarterPackage: () => void;
  updateCartQuantity: (itemId: string, delta: number) => void;
  clearCart: () => void;
  checkoutCart: (params: {
    paymentMethod: PaymentMethod;
    payerReference: string;
    appointmentDate?: string;
  }) => Promise<OrderRecord>;
  submitManualOrder: (params: {
    paymentMode: DepositPaymentMode;
    utrNumber: string;
    senderNote?: string;
    proofImageUrl?: string;
    appointmentDate?: string;
  }) => Promise<OrderRecord>;
  requestDeposit: (params: {
    amount: number;
    paymentMode: DepositPaymentMode;
    utrNumber: string;
    senderNote?: string;
    proofImageUrl?: string;
  }) => Promise<void>;
  requestWithdrawal: (params: {
    amount: number;
    payoutMethod: 'upi' | 'bank';
    upiId?: string;
    accountHolder?: string;
    bankName?: string;
    accountNumber?: string;
    ifscCode?: string;
  }) => Promise<void>;
  placeDownlineMember: (params: {
    displayName: string;
    parentNodeId: string;
    leg: 'left' | 'right';
  }) => Promise<void>;
  submitFranchiseInquiry: (params: {
    applicantName: string;
    phone: string;
    stateCode: string;
    stateName: string;
    districtName: string;
    sponsorCode?: string;
    notes?: string;
  }) => Promise<void>;
  enablePushNotifications: () => Promise<void>;
  markNotificationRead: (notifId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  adminUpsertCatalogItem: (item: Omit<CatalogItem, 'createdAt' | 'updatedAt'>) => Promise<void>;
  adminToggleCatalogStock: (itemId: string, inStock: boolean) => Promise<void>;
  adminDeleteCatalogItem: (itemId: string) => Promise<void>;
  adminSetOrderStatus: (orderId: string, status: 'completed' | 'cancelled') => Promise<void>;
  adminUpsertHeroSlide: (slide: Omit<HeroSlide, 'updatedAt'>) => Promise<void>;
  adminDeleteHeroSlide: (slideId: string) => Promise<void>;
  adminSaveMlmLevels: (levels: Omit<MlmLevelTier, 'updatedAt'>[]) => Promise<void>;
  adminUpsertRankReward: (reward: Omit<RankReward, 'updatedAt'>) => Promise<void>;
  adminDeleteRankReward: (rankId: string) => Promise<void>;
  adminUpsertFranchiseDistrict: (district: Omit<FranchiseDistrictSlot, 'updatedAt'>) => Promise<void>;
  adminDeleteFranchiseDistrict: (districtId: string) => Promise<void>;
  adminResetFranchiseMapToDhanbad: () => Promise<void>;
  adminSaveFranchiseLevels: (levels: Omit<FranchiseLevelTier, 'updatedAt'>[]) => Promise<void>;
  adminReviewFranchiseInquiry: (
    inquiryId: string,
    decision: 'approved' | 'rejected',
    adminNote?: string,
  ) => Promise<void>;
  adminUpdateMemberRole: (
    targetUid: string,
    role: UserRole,
    status: UserProfile['status'],
    rank?: MemberRank,
  ) => Promise<void>;
  adminApprovePayout: (commissionId: string) => Promise<void>;
  adminReviewDeposit: (
    depositId: string,
    decision: 'approved' | 'rejected',
    adminNote?: string,
  ) => Promise<void>;
  adminReviewWithdrawal: (
    withdrawalId: string,
    decision: 'approved' | 'rejected',
    settlementRef?: string,
    adminNote?: string,
  ) => Promise<void>;
  adminUpdateSystemConfig: (cfg: Omit<SystemConfig, 'id' | 'updatedBy' | 'updatedAt'>) => Promise<void>;
  setupMasterAdminPassword: (password: string) => Promise<void>;
  unlockAdminWithPassword: (password: string) => Promise<void>;
  lockAdminSession: () => void;
  changeMasterAdminPassword: (currentPassword: string, newPassword: string) => Promise<void>;
  adminUpsertSubAdmin: (params: {
    uid: string;
    email: string;
    displayName: string;
    memberCode: string;
    canApprovePayments: boolean;
    canApproveWithdrawals: boolean;
    active: boolean;
    password?: string;
  }) => Promise<void>;
  adminToggleSubAdminActive: (subAdminUid: string, active: boolean) => Promise<void>;
  adminDeleteSubAdmin: (subAdminUid: string) => Promise<void>;
  incomingReferralCode: string;
  getReferralLink: (code?: string) => string;
}

const AppContext = createContext<AppContextValue | null>(null);

function makeMemberCode(uid: string): string {
  const clean = uid.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  return `KC-${clean.slice(0, 6) || '1099'}`;
}

function makeCurrentMonthKey(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function makeCurrentMonthLabel(): string {
  return new Date().toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

export const PRIMARY_DOMAIN = 'sandhyaharbs.in';
export const PRIMARY_SITE_URL = `https://${PRIMARY_DOMAIN}`;
export const ADMIN_PORTAL_URL = `https://${PRIMARY_DOMAIN}/admin`;

function checkIsAdminUrl(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  const path = window.location.pathname.toLowerCase();
  const isAdminHost = host === `admin.${PRIMARY_DOMAIN}` || host === 'admin.localhost';
  const isAdminPath = path === '/admin' || path === '/admin/' || path.startsWith('/admin/');
  return isAdminHost || isAdminPath;
}

const REFERRAL_STORAGE_KEY = 'sandhya_referral_code';

function extractReferralCodeFromUrl(): string {
  if (typeof window === 'undefined') return '';
  try {
    const searchParams = new URLSearchParams(window.location.search);
    const fromSearch = searchParams.get('ref') || searchParams.get('sponsor') || '';
    if (fromSearch.trim()) {
      const clean = fromSearch.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24);
      if (clean) {
        window.sessionStorage.setItem(REFERRAL_STORAGE_KEY, clean);
        return clean;
      }
    }
    const hash = window.location.hash || '';
    const hashQueryMatch = hash.match(/(?:ref|sponsor)=([a-zA-Z0-9_-]+)/i);
    if (hashQueryMatch?.[1]) {
      const clean = hashQueryMatch[1].trim().toUpperCase().slice(0, 24);
      window.sessionStorage.setItem(REFERRAL_STORAGE_KEY, clean);
      return clean;
    }
    const stored = window.sessionStorage.getItem(REFERRAL_STORAGE_KEY) || '';
    return stored.trim().toUpperCase().slice(0, 24);
  } catch {
    return '';
  }
}

interface PendingRegistrationDraft {
  mode: 'signup' | 'signin';
  displayName?: string;
  phone?: string;
  sponsorCode?: string;
  preferredLeg?: 'auto' | 'left' | 'right';
  includeStarterPackage?: boolean;
}

function findAvailableBinarySlot(
  nodes: Pick<GenealogyNode, 'uid' | 'parentNodeId' | 'leg'>[],
  sponsorUid: string,
  preferredLeg: 'auto' | 'left' | 'right' = 'auto',
): { parentNodeId: string; leg: 'left' | 'right' } {
  const fallbackLeg: 'left' | 'right' = preferredLeg === 'right' ? 'right' : 'left';
  if (!sponsorUid) {
    return { parentNodeId: 'kc-root-director', leg: fallbackLeg };
  }

  const childrenMap = new Map<string, { left?: string; right?: string }>();
  const knownUids = new Set<string>();
  for (const n of nodes) {
    knownUids.add(n.uid);
    if (!n.parentNodeId) continue;
    const entry = childrenMap.get(n.parentNodeId) || {};
    if (n.leg === 'left' && !entry.left) entry.left = n.uid;
    if (n.leg === 'right' && !entry.right) entry.right = n.uid;
    childrenMap.set(n.parentNodeId, entry);
  }

  if (!knownUids.has(sponsorUid)) {
    return { parentNodeId: sponsorUid, leg: fallbackLeg };
  }

  const legOrder: ('left' | 'right')[] = preferredLeg === 'right' ? ['right', 'left'] : ['left', 'right'];
  const queue: string[] = [sponsorUid];
  const visited = new Set<string>();

  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (visited.has(curr)) continue;
    visited.add(curr);

    const slots = childrenMap.get(curr) || {};
    for (const candidateLeg of legOrder) {
      if (!slots[candidateLeg]) {
        return { parentNodeId: curr, leg: candidateLeg };
      }
    }
    for (const candidateLeg of legOrder) {
      const childUid = slots[candidateLeg];
      if (childUid && !visited.has(childUid)) {
        queue.push(childUid);
      }
    }
  }

  return { parentNodeId: sponsorUid, leg: fallbackLeg };
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [adminPortalOpen, setAdminPortalOpen] = useState<boolean>(() => checkIsAdminUrl());
  const [language, setLanguageState] = useState<LanguageCode>('en');

  const [catalog, setCatalog] = useState<CatalogItem[]>(DEFAULT_CATALOG);
  const [heroSlides, setHeroSlides] = useState<HeroSlide[]>(HERO_SLIDES);
  const [mlmLevels, setMlmLevels] = useState<MlmLevelTier[]>(TEN_LEVEL_MLM_CHART);
  const [rankRewards, setRankRewards] = useState<RankReward[]>(DEFAULT_RANK_REWARDS);
  const [genealogyNodes, setGenealogyNodes] = useState<GenealogyNode[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [commissions, setCommissions] = useState<CommissionEntry[]>([]);
  const [depositRequests, setDepositRequests] = useState<DepositRequest[]>([]);
  const [withdrawalRequests, setWithdrawalRequests] = useState<WithdrawalRequest[]>([]);
  const [notifications, setNotifications] = useState<NotificationAlert[]>([]);
  const [monthlyReports, setMonthlyReports] = useState<MonthlyReport[]>(
    DEFAULT_MONTHLY_REPORTS.map((r) => ({ ...r, updatedAt: null })),
  );
  const [allMembers, setAllMembers] = useState<UserProfile[]>([]);
  const [allOrders, setAllOrders] = useState<OrderRecord[]>([]);
  const [allDeposits, setAllDeposits] = useState<DepositRequest[]>([]);
  const [allWithdrawals, setAllWithdrawals] = useState<WithdrawalRequest[]>([]);
  const [subAdminRecord, setSubAdminRecord] = useState<SubAdminRecord | null>(null);
  const [allSubAdmins, setAllSubAdmins] = useState<SubAdminRecord[]>([]);
  const [adminSessionToken, setAdminSessionToken] = useState<string | null>(null);
  const [adminAuthChecking, setAdminAuthChecking] = useState<boolean>(false);
  const [adminNeedsMasterSetup, setAdminNeedsMasterSetup] = useState<boolean>(false);
  const [adminEnvPasscodeActive, setAdminEnvPasscodeActive] = useState<boolean>(false);
  const [franchiseDistricts, setFranchiseDistricts] = useState<FranchiseDistrictSlot[]>(DEFAULT_FRANCHISE_DISTRICTS);
  const [franchiseLevels, setFranchiseLevels] = useState<FranchiseLevelTier[]>(DEFAULT_FRANCHISE_LEVELS);
  const [franchiseInquiries, setFranchiseInquiries] = useState<FranchiseInquiry[]>([]);
  const [allFranchiseInquiries, setAllFranchiseInquiries] = useState<FranchiseInquiry[]>([]);
  const [systemConfig, setSystemConfig] = useState<SystemConfig>({
    ...DEFAULT_SYSTEM_CONFIG,
    updatedAt: null,
  });

  const [cart, setCart] = useState<CartItem[]>([]);
  const [pushPermission, setPushPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    getBrowserPushPermission(),
  );
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [incomingReferralCode, setIncomingReferralCode] = useState<string>(() => extractReferralCodeFromUrl());
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [authModalMode, setAuthModalMode] = useState<'signup' | 'signin'>('signup');
  const [authModalPrefillSponsor, setAuthModalPrefillSponsor] = useState<string>(() =>
    extractReferralCodeFromUrl(),
  );
  const [depositModalOpen, setDepositModalOpen] = useState<boolean>(false);
  const [depositModalAmount, setDepositModalAmount] = useState<number>(1500);
  const [depositModalInitialTab, setDepositModalInitialTab] = useState<'deposit' | 'withdraw'>('deposit');
  const [depositModalContextLabel, setDepositModalContextLabel] = useState<string>(
    '₹1,500 Starter Wellness Package',
  );
  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const pendingSponsorCodeRef = useRef<string>(incomingReferralCode);
  const pendingRegistrationRef = useRef<PendingRegistrationDraft | null>(null);
  const autoOpenedRefModalRef = useRef<boolean>(false);
  const liveNodeIdsRef = useRef<Set<string>>(new Set());
  const liveReportKeysRef = useRef<Set<string>>(new Set());

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  const clearToast = useCallback(() => {
    setToastMessage(null);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 4200);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  useEffect(() => {
    testConnection().catch(() => {});
  }, []);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const hashLower = window.location.hash.toLowerCase();
      const params = new URLSearchParams(window.location.search);
      if (hashLower.startsWith('#/admin') || hashLower === '#admin' || params.get('portal') === 'admin') {
        const cleanUrl = new URL(window.location.href);
        if (hashLower.startsWith('#/admin') || hashLower === '#admin') {
          cleanUrl.hash = '';
        }
        if (cleanUrl.searchParams.get('portal') === 'admin') {
          cleanUrl.searchParams.delete('portal');
        }
        window.history.replaceState({}, '', cleanUrl.toString());
      }
    }
    const syncRoute = () => setAdminPortalOpen(checkIsAdminUrl());
    syncRoute();
    window.addEventListener('hashchange', syncRoute);
    window.addEventListener('popstate', syncRoute);
    return () => {
      window.removeEventListener('hashchange', syncRoute);
      window.removeEventListener('popstate', syncRoute);
    };
  }, []);

  const exitAdminPortal = useCallback(() => {
    setAdminSessionToken(null);
    if (typeof window !== 'undefined') {
      const host = window.location.hostname.toLowerCase();
      if (host === `admin.${PRIMARY_DOMAIN}` || host.startsWith('admin.')) {
        window.location.href = PRIMARY_SITE_URL;
        return;
      }
      const url = new URL(window.location.href);
      url.searchParams.delete('portal');
      url.hash = '';
      if (url.pathname.toLowerCase().includes('/admin')) {
        url.pathname = '/';
      }
      window.history.replaceState({}, '', url.toString());
    }
    setAdminPortalOpen(false);
  }, []);

  // Subscribe to public catalog, heroSlides, mlmLevels, rankRewards, and systemConfig
  useEffect(() => {
    const q = query(collection(db, 'catalog'), where('price', '>', 0), limit(80));
    const unsubCatalog = onSnapshot(
      q,
      (snap) => {
        if (!snap.empty) {
          const list = snap.docs.map((d) => {
            const raw = d.data() as CatalogItem;
            return {
              ...raw,
              directCommission:
                typeof raw.directCommission === 'number'
                  ? raw.directCommission
                  : Math.round((raw.price * (raw.commissionPct || 12)) / 100),
            };
          });
          setCatalog(list);
        }
      },
      () => {},
    );

    const unsubSlides = onSnapshot(
      query(collection(db, 'heroSlides'), where('order', '>=', 0), limit(20)),
      (snap) => {
        if (!snap.empty) {
          const slides = snap.docs.map((d) => d.data() as HeroSlide);
          slides.sort((a, b) => a.order - b.order);
          setHeroSlides(slides);
        }
      },
      () => {},
    );

    const unsubLevels = onSnapshot(
      query(collection(db, 'mlmLevels'), where('level', '>=', 1), limit(20)),
      (snap) => {
        if (!snap.empty) {
          const levels = snap.docs.map((d) => d.data() as MlmLevelTier);
          levels.sort((a, b) => a.level - b.level);
          setMlmLevels(levels);
        }
      },
      () => {},
    );

    const unsubRanks = onSnapshot(
      query(collection(db, 'rankRewards'), where('order', '>=', 1), limit(20)),
      (snap) => {
        if (!snap.empty) {
          const ranks = snap.docs.map((d) => d.data() as RankReward);
          ranks.sort((a, b) => a.order - b.order);
          setRankRewards(ranks);
        }
      },
      () => {},
    );

    const unsubConfig = onSnapshot(
      doc(db, 'systemConfig', 'default'),
      (snap) => {
        if (snap.exists()) {
          setSystemConfig(snap.data() as SystemConfig);
        }
      },
      () => {},
    );

    const unsubFranchiseDistricts = onSnapshot(
      query(collection(db, 'franchiseDistricts'), where('status', 'in', ['open', 'vacant']), limit(250)),
      (snap) => {
        if (!snap.empty) {
          const list = snap.docs.map((d) => d.data() as FranchiseDistrictSlot);
          const isPreMigrationSeed =
            list.some((d) => d.id === 'up-kanchanpur') &&
            !list.some((d) => d.id === 'jh-dhanbad');
          if (isPreMigrationSeed) {
            setFranchiseDistricts(DEFAULT_FRANCHISE_DISTRICTS);
            return;
          }
          list.sort((a, b) => a.stateName.localeCompare(b.stateName) || a.districtName.localeCompare(b.districtName));
          setFranchiseDistricts(list);
        }
      },
      () => {},
    );

    const unsubFranchiseLevels = onSnapshot(
      query(
        collection(db, 'franchiseLevels'),
        where('level', '>=', 1),
        where('level', '<=', 6),
        limit(6),
      ),
      (snap) => {
        if (!snap.empty) {
          const list = snap.docs
            .map((d) => d.data() as FranchiseLevelTier)
            .filter((lvl) => lvl.level >= 1 && lvl.level <= 6);
          list.sort((a, b) => a.level - b.level);
          if (list.length > 0) setFranchiseLevels(list);
        }
      },
      () => {},
    );

    return () => {
      unsubCatalog();
      unsubSlides();
      unsubLevels();
      unsubRanks();
      unsubConfig();
      unsubFranchiseDistricts();
      unsubFranchiseLevels();
    };
  }, []);

  const isBootstrapAdmin = useMemo(
    () => Boolean(authUser?.email && authUser.email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase()),
    [authUser],
  );

  const isAdmin = useMemo(
    () => isBootstrapAdmin || profile?.role === 'admin',
    [isBootstrapAdmin, profile?.role],
  );

  const isSubAdmin = useMemo(
    () =>
      !isAdmin &&
      Boolean(
        subAdminRecord?.active &&
          (subAdminRecord.canApprovePayments || subAdminRecord.canApproveWithdrawals),
      ),
    [isAdmin, subAdminRecord],
  );

  const isStaffOrAdmin = useMemo(
    () => isAdmin || isSubAdmin || profile?.role === 'therapist',
    [isAdmin, isSubAdmin, profile?.role],
  );

  const canApprovePayments = useMemo(
    () => isAdmin || Boolean(isSubAdmin && subAdminRecord?.canApprovePayments),
    [isAdmin, isSubAdmin, subAdminRecord?.canApprovePayments],
  );

  const canApproveWithdrawals = useMemo(
    () => isAdmin || Boolean(isSubAdmin && subAdminRecord?.canApproveWithdrawals),
    [isAdmin, isSubAdmin, subAdminRecord?.canApproveWithdrawals],
  );

  const adminUnlocked = Boolean(adminSessionToken);

  // Seed baseline Firestore data when bootstrap admin signs in
  const ensureAdminBaselineSeed = useCallback(async (uid: string, email: string) => {
    try {
      const catSnap = await getDocs(query(collection(db, 'catalog'), where('price', '>', 0), limit(50)));
      if (catSnap.empty) {
        const batch = writeBatch(db);
        for (const item of DEFAULT_CATALOG) {
          batch.set(doc(db, 'catalog', item.id), {
            ...item,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        for (const rep of DEFAULT_MONTHLY_REPORTS) {
          batch.set(doc(db, 'monthlyReports', rep.monthKey), {
            ...rep,
            updatedAt: serverTimestamp(),
          });
        }
        for (const node of DEMO_GENEALOGY_SEED) {
          batch.set(doc(db, 'genealogyNodes', node.uid), {
            ...node,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        batch.set(doc(db, 'systemConfig', 'default'), {
          ...DEFAULT_SYSTEM_CONFIG,
          updatedBy: uid,
          updatedAt: serverTimestamp(),
        });
        batch.set(doc(db, 'admins', uid), {
          uid,
          email,
          grantedBy: 'bootstrap',
          createdAt: serverTimestamp(),
        });
        await batch.commit();
      } else {
        // One-time safe sync for untouched baseline products so only 1 product (prd-herbal-recovery) is active initially
        const lockTargets = ['prd-tens-ems-pro', 'prd-lumbar-traction'];
        const toLock = catSnap.docs.filter((d) => {
          if (!lockTargets.includes(d.id)) return false;
          const data = d.data() as CatalogItem & {
            createdAt?: { seconds?: number };
            updatedAt?: { seconds?: number };
          };
          const untouched =
            data.createdAt?.seconds !== undefined &&
            data.updatedAt?.seconds !== undefined &&
            Math.abs(data.updatedAt.seconds - data.createdAt.seconds) <= 2;
          return data.inStock === true && untouched;
        });
        if (toLock.length > 0) {
          const batch = writeBatch(db);
          for (const d of toLock) {
            batch.update(doc(db, 'catalog', d.id), {
              inStock: false,
              updatedAt: serverTimestamp(),
            });
          }
          await batch.commit();
        }
      }

      const slidesSnap = await getDocs(query(collection(db, 'heroSlides'), where('order', '>=', 0), limit(20)));
      if (slidesSnap.empty) {
        const batch = writeBatch(db);
        for (const s of HERO_SLIDES) {
          batch.set(doc(db, 'heroSlides', s.id), { ...s, updatedAt: serverTimestamp() });
        }
        for (const lvl of TEN_LEVEL_MLM_CHART) {
          const id = `level-${lvl.level}`;
          batch.set(doc(db, 'mlmLevels', id), { ...lvl, id, updatedAt: serverTimestamp() });
        }
        for (const rk of DEFAULT_RANK_REWARDS) {
          batch.set(doc(db, 'rankRewards', rk.id), { ...rk, updatedAt: serverTimestamp() });
        }
        await batch.commit();
      } else if (slidesSnap.size <= 3) {
        const existingIds = new Set(slidesSnap.docs.map((d) => d.id));
        const missingPainSlides = HERO_SLIDES.filter((s) => !existingIds.has(s.id));
        if (missingPainSlides.length > 0) {
          const batch = writeBatch(db);
          for (const s of HERO_SLIDES) {
            batch.set(doc(db, 'heroSlides', s.id), { ...s, updatedAt: serverTimestamp() });
          }
          await batch.commit();
        }
      }

      const frDistSnap = await getDocs(
        query(collection(db, 'franchiseDistricts'), where('status', 'in', ['open', 'vacant']), limit(250)),
      );
      const hasLegacySeed = frDistSnap.docs.some((d) => d.id === 'up-kanchanpur');
      const hasDhanbadOpen = frDistSnap.docs.some(
        (d) => d.id === 'jh-dhanbad' && (d.data() as FranchiseDistrictSlot).status === 'open',
      );
      if (frDistSnap.empty || hasLegacySeed || !hasDhanbadOpen) {
        const batch = writeBatch(db);
        for (const existingDoc of frDistSnap.docs) {
          batch.delete(doc(db, 'franchiseDistricts', existingDoc.id));
        }
        for (const d of DEFAULT_FRANCHISE_DISTRICTS) {
          batch.set(doc(db, 'franchiseDistricts', d.id), { ...d, updatedAt: serverTimestamp() });
        }
        await batch.commit();
      }

      const frLvlSnap = await getDocs(
        query(
          collection(db, 'franchiseLevels'),
          where('level', '>=', 1),
          where('level', '<=', 6),
          limit(6),
        ),
      );
      if (frLvlSnap.empty) {
        const batch = writeBatch(db);
        for (const lvl of DEFAULT_FRANCHISE_LEVELS) {
          batch.set(doc(db, 'franchiseLevels', lvl.id), { ...lvl, updatedAt: serverTimestamp() });
        }
        await batch.commit();
      }
    } catch (err) {
      console.warn('Seed baseline skipped:', err);
    }
  }, []);

  // Ensure user profile & genealogy node exist upon authentication
  const ensureUserProvisioned = useCallback(
    async (user: User) => {
      const userRef = doc(db, 'users', user.uid);
      let existingSnap;
      try {
        existingSnap = await getDoc(userRef);
      } catch (err) {
        handleFirestoreError(err, OperationType.GET, `users/${user.uid}`);
      }

      const isRootAdmin = user.email?.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();
      if (isRootAdmin) {
        await ensureAdminBaselineSeed(user.uid, user.email || BOOTSTRAP_ADMIN_EMAIL);
      }

      const draft = pendingRegistrationRef.current;

      if (!existingSnap.exists()) {
        const code = makeMemberCode(user.uid);
        const sponsorInput = (
          draft?.sponsorCode ||
          pendingSponsorCodeRef.current ||
          incomingReferralCode ||
          ''
        )
          .trim()
          .toUpperCase()
          .replace(/[^A-Z0-9_-]/g, '')
          .slice(0, 24);

        let sponsorUid = 'kc-root-director';
        let sponsorCode = sponsorInput || 'KC-1001';
        let sponsorDisplayName = 'Root Director';
        let activeNodesForPlacement: Pick<GenealogyNode, 'uid' | 'parentNodeId' | 'leg' | 'memberCode' | 'displayName'>[] =
          DEMO_GENEALOGY_SEED;

        try {
          const nodesSnap = await getDocs(
            query(collection(db, 'genealogyNodes'), where('status', 'in', ['active', 'pending', 'suspended']), limit(250)),
          );
          if (!nodesSnap.empty) {
            activeNodesForPlacement = nodesSnap.docs.map((d) => d.data() as GenealogyNode);
          }
        } catch {
          // Fallback to seed nodes if read unavailable
        }

        if (sponsorInput) {
          const matchedLive = activeNodesForPlacement.find(
            (n) => n.memberCode.toUpperCase() === sponsorInput,
          );
          const matchedSeed = DEMO_GENEALOGY_SEED.find(
            (n) => n.memberCode.toUpperCase() === sponsorInput,
          );
          const matched = matchedLive || matchedSeed;
          if (matched && matched.uid !== user.uid) {
            sponsorUid = matched.uid;
            sponsorCode = matched.memberCode;
            sponsorDisplayName = matched.displayName;
          } else {
            try {
              const spSnap = await getDocs(
                query(collection(db, 'genealogyNodes'), where('memberCode', '==', sponsorInput), limit(1)),
              );
              if (!spSnap.empty && spSnap.docs[0].id !== user.uid) {
                const spData = spSnap.docs[0].data() as GenealogyNode;
                sponsorUid = spSnap.docs[0].id;
                sponsorCode = spData.memberCode;
                sponsorDisplayName = spData.displayName;
              }
            } catch {
              // Keep root director fallback
            }
          }
        }

        const slot = isRootAdmin
          ? { parentNodeId: '', leg: 'left' as const }
          : findAvailableBinarySlot(activeNodesForPlacement, sponsorUid, draft?.preferredLeg || 'auto');

        const cleanName = (draft?.displayName || user.displayName || 'Wellness Partner').trim().slice(0, 120);
        const cleanPhone = (draft?.phone || '').trim().slice(0, 32);

        const newProfile: Record<string, unknown> = {
          uid: user.uid,
          email: user.email || 'member@sandhyaherbs.app',
          displayName: cleanName || 'Wellness Partner',
          role: isRootAdmin ? ('admin' as const) : ('member' as const),
          memberCode: code,
          sponsorUid,
          sponsorCode,
          rank: isRootAdmin ? ('Diamond' as const) : ('Associate' as const),
          walletBalance: 0,
          totalEarned: 0,
          directBonus: 0,
          clinicCashback: 0,
          personalSales: 0,
          leftSales: 0,
          rightSales: 0,
          status: 'active' as const,
          language,
          pushEnabled: getBrowserPushPermission() === 'granted',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (cleanPhone) {
          newProfile.phone = cleanPhone;
        }

        const batch = writeBatch(db);
        batch.set(userRef, newProfile);
        batch.set(doc(db, 'genealogyNodes', user.uid), {
          uid: user.uid,
          memberCode: code,
          displayName: newProfile.displayName,
          rank: newProfile.rank,
          sponsorUid,
          parentNodeId: isRootAdmin ? '' : slot.parentNodeId,
          leg: isRootAdmin ? 'root' : slot.leg,
          leftSales: 0,
          rightSales: 0,
          personalSales: 0,
          status: 'active',
          joinedMonth: makeCurrentMonthKey(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        const welcomeNotifId = `notif-${user.uid}-welcome`;
        batch.set(doc(db, 'notifications', welcomeNotifId), {
          id: welcomeNotifId,
          userId: user.uid,
          title: 'Welcome to Sandhya Herbs',
          body: isRootAdmin
            ? `Your Admin partner ID ${code} is active.`
            : `Your partner ID ${code} is active under sponsor ${sponsorDisplayName} (${sponsorCode}).`,
          category: 'system',
          read: false,
          createdAt: serverTimestamp(),
        });

        if (!isRootAdmin && sponsorUid && sponsorUid !== user.uid && /^[a-zA-Z0-9_\-]+$/.test(sponsorUid)) {
          const spNotifId = `notif-ref-${user.uid.slice(0, 16)}-${Date.now()}`;
          batch.set(doc(db, 'notifications', spNotifId), {
            id: spNotifId,
            userId: sponsorUid,
            title: 'New Referral Registered',
            body: `${newProfile.displayName} (${code}) signed up with your referral code ${sponsorCode} and joined your ${slot.leg.toUpperCase()} team.`,
            category: 'genealogy',
            read: false,
            createdAt: serverTimestamp(),
          });
        }

        try {
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
        }

        if (!isRootAdmin && draft?.includeStarterPackage !== false) {
          setCart((prev) =>
            prev.some((c) => c.item.id === STARTER_PACKAGE_CATALOG_ITEM.id)
              ? prev
              : [...prev, { item: STARTER_PACKAGE_CATALOG_ITEM, quantity: 1 }],
          );
          setDepositModalAmount(1500);
          setDepositModalInitialTab('deposit');
          setDepositModalContextLabel('₹1,500 Starter Wellness Package');
          setDepositModalOpen(true);
          showToast(
            `Account registered! Partner ID ${code} linked under ${sponsorCode}. Complete ₹1,500 deposit & UTR below.`,
          );
        } else {
          showToast(`Account registered! Partner ID ${code} linked under ${sponsorCode}.`);
        }
      } else {
        const existingData = existingSnap.data() as Partial<UserProfile>;
        if (draft?.mode === 'signup') {
          const updates: Record<string, unknown> = {};
          const trimmedName = draft.displayName?.trim().slice(0, 120);
          const trimmedPhone = draft.phone?.trim().slice(0, 32);
          if (trimmedName && trimmedName.length >= 2 && trimmedName !== existingData.displayName) {
            updates.displayName = trimmedName;
          }
          if (trimmedPhone && trimmedPhone !== existingData.phone) {
            updates.phone = trimmedPhone;
          }
          if (Object.keys(updates).length > 0) {
            updates.updatedAt = serverTimestamp();
            try {
              await updateDoc(userRef, updates);
            } catch {
              // Ignore optional profile refresh failure
            }
          }
          showToast(
            `Welcome back ${trimmedName || existingData.displayName || 'Partner'} (${existingData.memberCode || ''}).`,
          );
        }
      }

      pendingRegistrationRef.current = null;
      pendingSponsorCodeRef.current = '';
      setAuthModalOpen(false);
      if (typeof window !== 'undefined') {
        try {
          window.sessionStorage.removeItem(REFERRAL_STORAGE_KEY);
        } catch {
          // ignore
        }
      }
    },
    [ensureAdminBaselineSeed, incomingReferralCode, language, showToast],
  );

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      if (user) {
        await ensureUserProvisioned(user);
      } else {
        setProfile(null);
        setSubAdminRecord(null);
        setAllSubAdmins([]);
        setAdminSessionToken(null);
        setOrders([]);
        setCommissions([]);
        setDepositRequests([]);
        setWithdrawalRequests([]);
        setNotifications([]);
        setAllMembers([]);
        setAllOrders([]);
        setAllDeposits([]);
        setAllWithdrawals([]);
        setFranchiseInquiries([]);
        setAllFranchiseInquiries([]);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, [ensureUserProvisioned]);

  // Automatically open the Signup modal pre-filled with the referrer's code when arriving via ?ref=CODE
  useEffect(() => {
    if (!authReady || authUser || adminPortalOpen) return;
    if (incomingReferralCode && !autoOpenedRefModalRef.current) {
      autoOpenedRefModalRef.current = true;
      setAuthModalPrefillSponsor(incomingReferralCode);
      setAuthModalMode('signup');
      setAuthModalOpen(true);
    }
  }, [authReady, authUser, adminPortalOpen, incomingReferralCode]);

  // Authenticated Firestore real-time subscriptions
  useEffect(() => {
    if (!authReady || !authUser) return;

    const unsubProfile = onSnapshot(
      doc(db, 'users', authUser.uid),
      (snap) => {
        if (snap.exists()) {
          const raw = snap.data() as Partial<UserProfile>;
          const normalized: UserProfile = {
            ...(raw as UserProfile),
            walletBalance: raw.walletBalance ?? 0,
            totalEarned: raw.totalEarned ?? 0,
            directBonus: raw.directBonus ?? 0,
            clinicCashback: raw.clinicCashback ?? 0,
            personalSales: raw.personalSales ?? 0,
            leftSales: raw.leftSales ?? 0,
            rightSales: raw.rightSales ?? 0,
          };
          setProfile(normalized);
          if (normalized.language) {
            setLanguageState(normalized.language === 'hi' ? 'hi' : 'en');
          }
        }
      },
      (err) => handleFirestoreError(err, OperationType.GET, `users/${authUser.uid}`),
    );

    const unsubTree = onSnapshot(
      query(collection(db, 'genealogyNodes'), where('status', 'in', ['active', 'pending', 'suspended']), limit(150)),
      (snap) => {
        const nodes = snap.docs.map((d) => {
          const raw = d.data() as Partial<GenealogyNode>;
          return {
            ...(raw as GenealogyNode),
            leftSales: raw.leftSales ?? 0,
            rightSales: raw.rightSales ?? 0,
            personalSales: raw.personalSales ?? 0,
          };
        });
        liveNodeIdsRef.current = new Set(snap.docs.map((d) => d.id));
        setGenealogyNodes(nodes);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'genealogyNodes'),
    );

    const unsubOrders = onSnapshot(
      query(
        collection(db, 'orders'),
        where('userId', '==', authUser.uid),
        orderBy('createdAt', 'desc'),
        limit(50),
      ),
      (snap) => {
        setOrders(
          snap.docs.map((d) => {
            const raw = d.data() as Partial<OrderRecord>;
            return {
              ...(raw as OrderRecord),
              directCommission: raw.directCommission ?? 0,
            };
          }),
        );
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'orders'),
    );

    const unsubCommissions = onSnapshot(
      query(
        collection(db, 'commissions'),
        where('userId', '==', authUser.uid),
        orderBy('createdAt', 'desc'),
        limit(60),
      ),
      (snap) => {
        setCommissions(snap.docs.map((d) => d.data() as CommissionEntry));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'commissions'),
    );

    const unsubNotifs = onSnapshot(
      query(
        collection(db, 'notifications'),
        where('userId', '==', authUser.uid),
        orderBy('createdAt', 'desc'),
        limit(40),
      ),
      (snap) => {
        const list = snap.docs.map((d) => d.data() as NotificationAlert);
        for (const n of list) {
          if (!seenNotifIdsRef.current.has(n.id) && seenNotifIdsRef.current.size > 0 && !n.read) {
            dispatchBrowserPushNotification(n.title, n.body);
          }
          seenNotifIdsRef.current.add(n.id);
        }
        setNotifications(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'notifications'),
    );

    const unsubReports = onSnapshot(
      query(collection(db, 'monthlyReports'), where('ordersCount', '>=', 0), limit(24)),
      (snap) => {
        liveReportKeysRef.current = new Set(snap.docs.map((d) => d.id));
        if (!snap.empty) {
          const reps = snap.docs.map((d) => d.data() as MonthlyReport);
          reps.sort((a, b) => a.monthKey.localeCompare(b.monthKey));
          setMonthlyReports(reps);
        }
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'monthlyReports'),
    );

    const unsubDeposits = onSnapshot(
      query(
        collection(db, 'depositRequests'),
        where('userId', '==', authUser.uid),
        orderBy('createdAt', 'desc'),
        limit(50),
      ),
      (snap) => {
        setDepositRequests(snap.docs.map((d) => d.data() as DepositRequest));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'depositRequests'),
    );

    const unsubWithdrawals = onSnapshot(
      query(
        collection(db, 'withdrawalRequests'),
        where('userId', '==', authUser.uid),
        orderBy('createdAt', 'desc'),
        limit(50),
      ),
      (snap) => {
        setWithdrawalRequests(snap.docs.map((d) => d.data() as WithdrawalRequest));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'withdrawalRequests'),
    );

    const unsubMyFranchiseInquiries = onSnapshot(
      query(
        collection(db, 'franchiseInquiries'),
        where('userId', '==', authUser.uid),
        orderBy('createdAt', 'desc'),
        limit(30),
      ),
      (snap) => {
        setFranchiseInquiries(snap.docs.map((d) => d.data() as FranchiseInquiry));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'franchiseInquiries'),
    );

    return () => {
      unsubProfile();
      unsubTree();
      unsubOrders();
      unsubCommissions();
      unsubNotifs();
      unsubReports();
      unsubDeposits();
      unsubWithdrawals();
      unsubMyFranchiseInquiries();
    };
  }, [authReady, authUser]);

  // Subscribe to caller's own subAdmin permissions & check Admin lock status when on Admin URL
  useEffect(() => {
    if (!authReady || !authUser || !adminPortalOpen || isBootstrapAdmin) {
      if (!authUser || !adminPortalOpen) {
        setSubAdminRecord(null);
      }
      return;
    }

    const unsubOwnSubAdmin = onSnapshot(
      doc(db, 'subAdmins', authUser.uid),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as SubAdminRecord;
          setSubAdminRecord(data);
        } else {
          setSubAdminRecord(null);
        }
      },
      () => {
        setSubAdminRecord(null);
      },
    );

    return () => unsubOwnSubAdmin();
  }, [authReady, authUser, adminPortalOpen, isBootstrapAdmin]);

  useEffect(() => {
    if (!authReady || !authUser || !adminPortalOpen || (!isAdmin && !isSubAdmin)) {
      setAdminNeedsMasterSetup(false);
      setAdminEnvPasscodeActive(false);
      setAdminAuthChecking(false);
      return;
    }

    let cancelled = false;
    setAdminAuthChecking(true);
    (async () => {
      try {
        const idToken = await authUser.getIdToken();
        const res = await fetch('/api/admin/auth-status', {
          method: 'GET',
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          needsMasterSetup?: boolean;
          envPasscodeActive?: boolean;
        };
        if (!cancelled) {
          setAdminNeedsMasterSetup(Boolean(data.needsMasterSetup));
          setAdminEnvPasscodeActive(Boolean(data.envPasscodeActive));
        }
      } catch {
        // Keep defaults if offline check retries
      } finally {
        if (!cancelled) setAdminAuthChecking(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authReady, authUser, adminPortalOpen, isAdmin, isSubAdmin]);

  // Admin & Sub-Admin scoped real-time collections (Strict URL + Password Unlock Isolation)
  useEffect(() => {
    if (!authReady || !authUser || !adminPortalOpen || !adminUnlocked || (!isAdmin && !isSubAdmin)) {
      return;
    }

    const unsubs: Array<() => void> = [];

    if (isAdmin) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'users'), limit(150)),
          (snap) => {
            setAllMembers(
              snap.docs.map((d) => {
                const raw = d.data() as Partial<UserProfile>;
                return {
                  ...(raw as UserProfile),
                  personalSales: raw.personalSales ?? 0,
                  leftSales: raw.leftSales ?? 0,
                  rightSales: raw.rightSales ?? 0,
                };
              }),
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'users'),
        ),
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'subAdmins'), limit(50)),
          (snap) => {
            const list = snap.docs.map((d) => d.data() as SubAdminRecord);
            list.sort((a, b) => a.displayName.localeCompare(b.displayName));
            setAllSubAdmins(list);
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'subAdmins'),
        ),
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'franchiseInquiries'), orderBy('createdAt', 'desc'), limit(100)),
          (snap) => {
            setAllFranchiseInquiries(snap.docs.map((d) => d.data() as FranchiseInquiry));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'franchiseInquiries'),
        ),
      );
    }

    if (isAdmin || canApprovePayments) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'orders'), orderBy('createdAt', 'desc'), limit(100)),
          (snap) => {
            setAllOrders(
              snap.docs.map((d) => {
                const raw = d.data() as Partial<OrderRecord>;
                return {
                  ...(raw as OrderRecord),
                  directCommission: raw.directCommission ?? 0,
                };
              }),
            );
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'orders'),
        ),
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'depositRequests'), orderBy('createdAt', 'desc'), limit(100)),
          (snap) => {
            setAllDeposits(snap.docs.map((d) => d.data() as DepositRequest));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'depositRequests'),
        ),
      );
    }

    if (isAdmin || canApproveWithdrawals) {
      unsubs.push(
        onSnapshot(
          query(collection(db, 'withdrawalRequests'), orderBy('createdAt', 'desc'), limit(100)),
          (snap) => {
            setAllWithdrawals(snap.docs.map((d) => d.data() as WithdrawalRequest));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, 'withdrawalRequests'),
        ),
      );
    }

    return () => {
      for (const unsub of unsubs) unsub();
    };
  }, [
    authReady,
    authUser,
    adminPortalOpen,
    adminUnlocked,
    isAdmin,
    isSubAdmin,
    canApprovePayments,
    canApproveWithdrawals,
  ]);

  const setLanguage = useCallback(
    async (lang: LanguageCode) => {
      setLanguageState(lang);
      if (authUser && profile) {
        try {
          await updateDoc(doc(db, 'users', authUser.uid), {
            language: lang,
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `users/${authUser.uid}`);
        }
      }
    },
    [authUser, profile],
  );

  const openAuthModal = useCallback(
    (mode: 'signup' | 'signin' = 'signup', prefillSponsorCode?: string) => {
      const code = (prefillSponsorCode?.trim() || incomingReferralCode || '').toUpperCase();
      setAuthModalMode(mode);
      if (code) {
        setAuthModalPrefillSponsor(code);
        setIncomingReferralCode(code);
      } else {
        setAuthModalPrefillSponsor(incomingReferralCode);
      }
      setAuthModalOpen(true);
    },
    [incomingReferralCode],
  );

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
  }, []);

  const openPackageDepositModal = useCallback(
    (opts?: { amount?: number; tab?: 'deposit' | 'withdraw'; contextLabel?: string }) => {
      setDepositModalAmount(opts?.amount && opts.amount > 0 ? Math.round(opts.amount) : 1500);
      setDepositModalInitialTab(opts?.tab || 'deposit');
      setDepositModalContextLabel(opts?.contextLabel || '₹1,500 Starter Wellness Package');
      setDepositModalOpen(true);
    },
    [],
  );

  const closePackageDepositModal = useCallback(() => {
    setDepositModalOpen(false);
  }, []);

  const registerWithPortal = useCallback(
    async ({
      displayName,
      phone,
      sponsorCode,
      preferredLeg = 'auto',
      includeStarterPackage = true,
    }: {
      displayName: string;
      phone?: string;
      sponsorCode?: string;
      preferredLeg?: 'auto' | 'left' | 'right';
      includeStarterPackage?: boolean;
    }) => {
      const cleanName = displayName.trim();
      if (cleanName.length < 2) {
        throw new Error('Please enter your full name (at least 2 characters).');
      }
      const cleanPhone = (phone || '').trim();
      if (cleanPhone && cleanPhone.replace(/\D/g, '').length < 10) {
        throw new Error('Please enter a valid 10-digit mobile / WhatsApp number.');
      }
      const cleanSponsor = (sponsorCode?.trim() || incomingReferralCode || '').toUpperCase();
      pendingSponsorCodeRef.current = cleanSponsor;
      pendingRegistrationRef.current = {
        mode: 'signup',
        displayName: cleanName,
        phone: cleanPhone,
        sponsorCode: cleanSponsor,
        preferredLeg,
        includeStarterPackage,
      };
      await signInWithGoogle();
    },
    [incomingReferralCode],
  );

  const loginWithGooglePortal = useCallback(
    async (sponsorCode?: string) => {
      const cleanSponsor = sponsorCode?.trim() || incomingReferralCode || '';
      pendingSponsorCodeRef.current = cleanSponsor;
      pendingRegistrationRef.current = {
        mode: 'signin',
        sponsorCode: cleanSponsor,
      };
      await signInWithGoogle();
      showToast('Signed in to Sandhya Herbs.');
    },
    [incomingReferralCode, showToast],
  );

  const getReferralLink = useCallback(
    (code?: string) => {
      const targetCode = code || profile?.memberCode || 'KC-1001';
      if (typeof window === 'undefined') return `${PRIMARY_SITE_URL}/?ref=${encodeURIComponent(targetCode)}`;
      const host = window.location.hostname.toLowerCase();
      if (host === `admin.${PRIMARY_DOMAIN}` || host.startsWith('admin.')) {
        return `${PRIMARY_SITE_URL}/?ref=${encodeURIComponent(targetCode)}`;
      }
      return `${window.location.origin}/?ref=${encodeURIComponent(targetCode)}`;
    },
    [profile?.memberCode],
  );

  const logout = useCallback(async () => {
    setAdminSessionToken(null);
    await signOutUser();
    seenNotifIdsRef.current.clear();
    showToast('Signed out safely.');
  }, [showToast]);

  const addToCart = useCallback(
    (item: CatalogItem, appointmentDate?: string) => {
      if (LOCKED_PACKAGE_IDS.has(item.id)) {
        showToast('Only the ₹1,500 Starter Package is active right now. Other packages are currently locked.');
        return;
      }
      if (!item.inStock || item.stock <= 0) {
        showToast(`${item.title} is currently Coming Soon and not open for sale yet.`);
        return;
      }
      setCart((prev) => {
        const existing = prev.find((c) => c.item.id === item.id);
        if (existing) {
          return prev.map((c) =>
            c.item.id === item.id
              ? { ...c, quantity: Math.min(c.quantity + 1, 20), appointmentDate: appointmentDate || c.appointmentDate }
              : c,
          );
        }
        return [...prev, { item, quantity: 1, appointmentDate }];
      });
      showToast(`${item.title} added to bag.`);
    },
    [showToast],
  );

  const activateStarterPackage = useCallback(() => {
    setCart((prev) => {
      const existing = prev.find((c) => c.item.id === STARTER_PACKAGE_CATALOG_ITEM.id);
      if (existing) return prev;
      return [...prev, { item: STARTER_PACKAGE_CATALOG_ITEM, quantity: 1 }];
    });
    showToast('₹1,500 Starter Wellness Package ready in checkout bag.');
  }, [showToast]);

  const updateCartQuantity = useCallback((itemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => (c.item.id === itemId ? { ...c, quantity: c.quantity + delta } : c))
        .filter((c) => c.quantity > 0),
    );
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const cartCount = useMemo(() => cart.reduce((sum, c) => sum + c.quantity, 0), [cart]);
  const cartSubtotal = useMemo(() => cart.reduce((sum, c) => sum + c.item.price * c.quantity, 0), [cart]);
  const cartDirectCommission = useMemo(
    () =>
      cart.reduce(
        (sum, c) =>
          sum +
          (typeof c.item.directCommission === 'number'
            ? c.item.directCommission
            : Math.round((c.item.price * (c.item.commissionPct || 12)) / 100)) *
            c.quantity,
        0,
      ),
    [cart],
  );

  const checkoutCart = useCallback(
    async ({
      paymentMethod,
      payerReference,
      appointmentDate,
    }: {
      paymentMethod: PaymentMethod;
      payerReference: string;
      appointmentDate?: string;
    }): Promise<OrderRecord> => {
      if (!authUser || !profile) {
        throw new Error('Please sign in first to complete checkout.');
      }
      if (cart.length === 0) {
        throw new Error('Your checkout bag is empty.');
      }
      if (cart.some((c) => LOCKED_PACKAGE_IDS.has(c.item.id))) {
        throw new Error('Inactive joining package found in bag. Only the ₹1,500 Starter Package is active right now.');
      }
      if (cart.some((c) => !c.item.inStock || c.item.stock <= 0)) {
        throw new Error('An inactive or Coming Soon product is in your bag. Please remove it to continue.');
      }
      if (paymentMethod !== 'wallet') {
        throw new Error('Direct payments must be submitted via Manual QR/UPI & UTR for Admin approval.');
      }
      if (profile.walletBalance < cartSubtotal) {
        throw new Error(`Insufficient wallet balance (Available: ₹${profile.walletBalance}). Pay via Manual QR/UPI & UTR instead.`);
      }

      // 1. Create server-signed payment intent
      const intent = await createPaymentIntent(authUser.uid, cart);
      // 2. Verify payment via server HMAC signature
      const verified = await verifyPaymentIntent({
        intentId: intent.intentId,
        intentToken: intent.intentToken,
        userId: authUser.uid,
        paymentMethod,
        payerReference,
      });

      if (paymentMethod === 'wallet' && profile.walletBalance < verified.subtotal) {
        throw new Error('Insufficient wallet balance for this order.');
      }

      const orderId = `ord-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const monthKey = makeCurrentMonthKey();
      const cashbackAmt = Math.round((verified.subtotal * systemConfig.clinicCashbackPct) / 100);
      const directAmt =
        verified.directCommission > 0
          ? verified.directCommission
          : Math.round((verified.subtotal * systemConfig.directRatePct) / 100);

      const orderPayload: OrderRecord = {
        id: orderId,
        userId: authUser.uid,
        memberCode: profile.memberCode,
        customerName: profile.displayName,
        itemType: verified.itemType,
        itemsCount: verified.itemsCount,
        summary: verified.summary,
        subtotal: verified.subtotal,
        directCommission: directAmt,
        paymentMethod,
        paymentStatus: 'paid',
        paymentSignature: verified.paymentSignature,
        gatewayRef: verified.gatewayRef,
        ...(appointmentDate ? { appointmentDate } : {}),
        status: 'confirmed',
        monthKey,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      const walletSpend = paymentMethod === 'wallet' ? verified.subtotal : 0;
      const batch = writeBatch(db);
      batch.set(doc(db, 'orders', orderId), orderPayload);

      // Update buyer's personal sales & clinic cashback (deducting wallet spend if paid via wallet)
      batch.update(doc(db, 'users', authUser.uid), {
        personalSales: (profile.personalSales || 0) + verified.subtotal,
        walletBalance: Math.max(0, profile.walletBalance - walletSpend + cashbackAmt),
        totalEarned: profile.totalEarned + cashbackAmt,
        clinicCashback: profile.clinicCashback + cashbackAmt,
        updatedAt: serverTimestamp(),
      });

      // Update buyer's genealogy node personalSales if persisted
      const myNode = genealogyNodes.find((n) => n.uid === authUser.uid);
      if (myNode && liveNodeIdsRef.current.has(authUser.uid)) {
        batch.update(doc(db, 'genealogyNodes', authUser.uid), {
          personalSales: (myNode.personalSales || 0) + verified.subtotal,
          updatedAt: serverTimestamp(),
        });
      }

      // Cashback commission ledger entry
      if (cashbackAmt > 0) {
        const cbId = `com-cb-${Date.now()}`;
        batch.set(doc(db, 'commissions', cbId), {
          id: cbId,
          userId: authUser.uid,
          sourceOrderId: orderId,
          sourceMemberCode: profile.memberCode,
          type: 'cashback',
          amount: cashbackAmt,
          description: `Self cashback (${systemConfig.clinicCashbackPct}%) on ${verified.gatewayRef}`,
          status: 'credited',
          monthKey,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      // Direct referral commission for sponsor (atomic with order via existsAfter)
      if (profile.sponsorUid && profile.sponsorUid !== authUser.uid && directAmt > 0) {
        const dirId = `com-dir-${Date.now()}`;
        batch.set(doc(db, 'commissions', dirId), {
          id: dirId,
          userId: profile.sponsorUid,
          sourceOrderId: orderId,
          sourceMemberCode: profile.memberCode,
          type: 'direct',
          amount: directAmt,
          description: `Direct referral commission from ${profile.memberCode}`,
          status: 'credited',
          monthKey,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

        const sponsorNode = genealogyNodes.find((n) => n.uid === profile.sponsorUid);
        if (sponsorNode && liveNodeIdsRef.current.has(sponsorNode.uid)) {
          const isLeft = myNode?.leg === 'left';
          batch.update(doc(db, 'genealogyNodes', sponsorNode.uid), {
            leftSales: (sponsorNode.leftSales || 0) + (isLeft ? verified.subtotal : 0),
            rightSales: (sponsorNode.rightSales || 0) + (!isLeft ? verified.subtotal : 0),
            updatedAt: serverTimestamp(),
          });
        }

        const spNotifId = `notif-sp-${Date.now()}`;
        batch.set(doc(db, 'notifications', spNotifId), {
          id: spNotifId,
          userId: profile.sponsorUid,
          title: 'New Direct Commission',
          body: `${profile.memberCode} generated ₹${directAmt} direct commission on ₹${verified.subtotal} order.`,
          category: 'commission',
          read: false,
          createdAt: serverTimestamp(),
        });
      }

      // Buyer notification
      const buyerNotifId = `notif-ord-${Date.now()}`;
      batch.set(doc(db, 'notifications', buyerNotifId), {
        id: buyerNotifId,
        userId: authUser.uid,
        title: 'Payment Verified & Order Confirmed',
        body: `Ref ${verified.gatewayRef} · Order ₹${verified.subtotal} · Cashback ₹${cashbackAmt}`,
        category: verified.itemType === 'service' ? 'clinic' : 'order',
        read: false,
        createdAt: serverTimestamp(),
      });

      // Update monthly analytical report
      const currentReport = monthlyReports.find((r) => r.monthKey === monthKey);
      const prodAdd = verified.itemType === 'service' ? 0 : verified.subtotal;
      const clinicAdd = verified.itemType === 'service' ? verified.subtotal : 0;
      if (currentReport && liveReportKeysRef.current.has(monthKey)) {
        batch.update(doc(db, 'monthlyReports', monthKey), {
          productRevenue: currentReport.productRevenue + prodAdd,
          clinicRevenue: currentReport.clinicRevenue + clinicAdd,
          totalCommissionPaid: currentReport.totalCommissionPaid + cashbackAmt + directAmt,
          ordersCount: currentReport.ordersCount + 1,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(doc(db, 'monthlyReports', monthKey), {
          monthKey,
          label: makeCurrentMonthLabel(),
          productRevenue: (currentReport?.productRevenue || 0) + prodAdd,
          clinicRevenue: (currentReport?.clinicRevenue || 0) + clinicAdd,
          totalCommissionPaid: (currentReport?.totalCommissionPaid || 0) + cashbackAmt + directAmt,
          newMembers: currentReport?.newMembers || 0,
          ordersCount: (currentReport?.ordersCount || 0) + 1,
          payoutsApproved: currentReport?.payoutsApproved || 0,
          updatedAt: serverTimestamp(),
        });
      }

      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `orders/${orderId}`);
      }

      dispatchBrowserPushNotification(
        'Payment Confirmed',
        `Ref ${verified.gatewayRef} verified (₹${verified.subtotal}). Cashback ₹${cashbackAmt} added.`,
      );
      setCart([]);
      showToast(`Order confirmed (${verified.gatewayRef})`);
      return orderPayload;
    },
    [authUser, cart, cartSubtotal, genealogyNodes, monthlyReports, profile, showToast, systemConfig],
  );

  const submitManualOrder = useCallback(
    async ({
      paymentMode,
      utrNumber,
      senderNote,
      proofImageUrl,
      appointmentDate,
    }: {
      paymentMode: DepositPaymentMode;
      utrNumber: string;
      senderNote?: string;
      proofImageUrl?: string;
      appointmentDate?: string;
    }): Promise<OrderRecord> => {
      if (!authUser || !profile) {
        throw new Error('Please sign in first to submit your order & UTR.');
      }
      if (cart.length === 0) {
        throw new Error('Your checkout bag is empty.');
      }
      if (cart.some((c) => LOCKED_PACKAGE_IDS.has(c.item.id))) {
        throw new Error('Inactive joining package found in bag. Only the ₹1,500 Starter Package is active.');
      }
      if (cart.some((c) => !c.item.inStock || c.item.stock <= 0)) {
        throw new Error('An unavailable / Coming Soon product is in your bag. Please remove it.');
      }

      const cleanUtr = utrNumber.trim().replace(/\s+/g, '').toUpperCase();
      if (!/^[A-Z0-9\-_]{6,40}$/.test(cleanUtr)) {
        throw new Error('Enter a valid 6–40 character UTR / Transaction Reference Number.');
      }

      const subtotal = Math.round(cartSubtotal);
      if (!Number.isFinite(subtotal) || subtotal < 50 || subtotal > 500000) {
        throw new Error('Order amount must be between ₹50 and ₹5,00,000.');
      }

      const itemsCount = cart.reduce((sum, c) => sum + c.quantity, 0);
      const hasProduct = cart.some((c) => c.item.type === 'product');
      const hasService = cart.some((c) => c.item.type === 'service');
      const itemType: 'product' | 'service' | 'mixed' =
        hasProduct && hasService ? 'mixed' : hasService ? 'service' : 'product';
      const summary = cart
        .map((c) => `${c.item.title.slice(0, 48)} x${c.quantity}`)
        .join(', ')
        .slice(0, 280);
      const directAmt =
        cartDirectCommission > 0
          ? Math.round(cartDirectCommission)
          : Math.round((subtotal * systemConfig.directRatePct) / 100);

      const orderId = `ord-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const depId = `dep-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const notifId = `notif-mord-${Date.now()}`;
      const monthKey = makeCurrentMonthKey();

      const orderPayload: OrderRecord = {
        id: orderId,
        userId: authUser.uid,
        memberCode: profile.memberCode,
        customerName: profile.displayName,
        itemType,
        itemsCount,
        summary,
        subtotal,
        directCommission: directAmt,
        paymentMethod: paymentMode === 'upi' ? 'upi' : 'netbanking',
        paymentStatus: 'pending',
        paymentSignature: `MANUAL-UTR-PENDING-${orderId}`.slice(0, 128),
        gatewayRef: `UTR-${cleanUtr}`.slice(0, 128),
        ...(appointmentDate?.trim() ? { appointmentDate: appointmentDate.trim().slice(0, 40) } : {}),
        status: 'processing',
        monthKey,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      const orderTag = `[OrderID:${orderId}] ${summary.slice(0, 90)}`;
      const combinedNote = `${orderTag}${senderNote?.trim() ? ` · ${senderNote.trim()}` : ''}`.slice(0, 200);

      const depPayload: Record<string, unknown> = {
        id: depId,
        userId: authUser.uid,
        memberCode: profile.memberCode,
        userName: profile.displayName,
        userEmail: profile.email,
        amount: subtotal,
        paymentMode,
        utrNumber: cleanUtr,
        senderNote: combinedNote,
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (proofImageUrl?.trim()) {
        depPayload.proofImageUrl = proofImageUrl.trim().slice(0, 120000);
      }

      const batch = writeBatch(db);
      batch.set(doc(db, 'orders', orderId), orderPayload);
      batch.set(doc(db, 'depositRequests', depId), depPayload);
      batch.set(doc(db, 'notifications', notifId), {
        id: notifId,
        userId: authUser.uid,
        title: 'Order & UTR Submitted for Admin Approval',
        body: `₹${subtotal} order (${summary.slice(0, 70)}) with UTR ${cleanUtr} sent to Admin for verification.`,
        category: itemType === 'service' ? 'clinic' : 'order',
        read: false,
        createdAt: serverTimestamp(),
      });

      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `orders/${orderId}`);
      }

      dispatchBrowserPushNotification(
        'Order Submitted to Admin',
        `UTR ${cleanUtr} (₹${subtotal}) is pending Admin approval.`,
      );
      setCart([]);
      showToast(`Order & UTR ${cleanUtr} submitted to Admin for approval.`);
      return orderPayload;
    },
    [authUser, cart, cartDirectCommission, cartSubtotal, profile, showToast, systemConfig.directRatePct],
  );

  const requestDeposit = useCallback(
    async ({
      amount,
      paymentMode,
      utrNumber,
      senderNote,
      proofImageUrl,
    }: {
      amount: number;
      paymentMode: DepositPaymentMode;
      utrNumber: string;
      senderNote?: string;
      proofImageUrl?: string;
    }) => {
      if (!authUser || !profile) throw new Error('Sign in required.');
      const minDep = systemConfig.minDepositAmount ?? 100;
      if (!Number.isFinite(amount) || amount < minDep || amount > 500000) {
        throw new Error(`Deposit amount must be between ₹${minDep} and ₹5,00,000.`);
      }
      const cleanUtr = utrNumber.trim().replace(/\s+/g, '');
      if (!/^[a-zA-Z0-9\-_]{6,40}$/.test(cleanUtr)) {
        throw new Error('Enter a valid 6–40 character UTR / Transaction Reference Number (letters/numbers only).');
      }

      const depId = `dep-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const notifId = `notif-dep-${Date.now()}`;
      const batch = writeBatch(db);

      const depPayload: Record<string, unknown> = {
        id: depId,
        userId: authUser.uid,
        memberCode: profile.memberCode,
        userName: profile.displayName,
        userEmail: profile.email,
        amount: Math.round(amount),
        paymentMode,
        utrNumber: cleanUtr.toUpperCase(),
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (senderNote?.trim()) depPayload.senderNote = senderNote.trim().slice(0, 200);
      if (proofImageUrl?.trim()) depPayload.proofImageUrl = proofImageUrl.trim().slice(0, 120000);

      batch.set(doc(db, 'depositRequests', depId), depPayload);
      batch.set(doc(db, 'notifications', notifId), {
        id: notifId,
        userId: authUser.uid,
        title: 'Deposit Request Submitted',
        body: `₹${Math.round(amount)} deposit (UTR: ${cleanUtr.toUpperCase()}) sent to Admin for verification.`,
        category: 'commission',
        read: false,
        createdAt: serverTimestamp(),
      });

      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `depositRequests/${depId}`);
      }
      showToast(`Deposit request ₹${Math.round(amount)} submitted (UTR: ${cleanUtr.toUpperCase()}).`);
    },
    [authUser, profile, showToast, systemConfig.minDepositAmount],
  );

  const requestWithdrawal = useCallback(
    async ({
      amount,
      payoutMethod,
      upiId,
      accountHolder,
      bankName,
      accountNumber,
      ifscCode,
    }: {
      amount: number;
      payoutMethod: 'upi' | 'bank';
      upiId?: string;
      accountHolder?: string;
      bankName?: string;
      accountNumber?: string;
      ifscCode?: string;
    }) => {
      if (!authUser || !profile) throw new Error('Sign in required.');
      if (!Number.isFinite(amount) || amount < systemConfig.minPayoutAmount) {
        throw new Error(`Minimum withdrawal is ₹${systemConfig.minPayoutAmount}.`);
      }
      if (amount > profile.walletBalance) {
        throw new Error('Insufficient wallet balance.');
      }
      if (amount > 250000) {
        throw new Error('Maximum single withdrawal is ₹2,50,000.');
      }
      const cleanUpi = upiId?.trim() || '';
      const cleanHolder = accountHolder?.trim() || '';
      const cleanBank = bankName?.trim() || '';
      const cleanAcc = accountNumber?.trim() || '';
      const cleanIfsc = ifscCode?.trim().toUpperCase() || '';

      if (payoutMethod === 'upi' && !cleanUpi.includes('@')) {
        throw new Error('Enter a valid UPI ID (e.g. name@okaxis).');
      }
      if (payoutMethod === 'bank' && (cleanHolder.length < 2 || cleanAcc.length < 6 || cleanIfsc.length < 6)) {
        throw new Error('Enter complete Bank Account Holder Name, Account Number, and IFSC code.');
      }

      const wdId = `wd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const commId = `com-wd-${Date.now()}`;
      const notifId = `notif-wd-${Date.now()}`;
      const monthKey = makeCurrentMonthKey();
      const targetDesc =
        payoutMethod === 'upi' ? `UPI (${cleanUpi})` : `Bank A/c ***${cleanAcc.slice(-4)} (${cleanIfsc})`;

      const wdPayload: Record<string, unknown> = {
        id: wdId,
        userId: authUser.uid,
        memberCode: profile.memberCode,
        userName: profile.displayName,
        userEmail: profile.email,
        amount: Math.round(amount),
        payoutMethod,
        commissionId: commId,
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (payoutMethod === 'upi') {
        wdPayload.upiId = cleanUpi.slice(0, 120);
      } else {
        wdPayload.accountHolder = cleanHolder.slice(0, 120);
        if (cleanBank) wdPayload.bankName = cleanBank.slice(0, 120);
        wdPayload.accountNumber = cleanAcc.slice(0, 40);
        wdPayload.ifscCode = cleanIfsc.slice(0, 24);
      }

      const batch = writeBatch(db);
      batch.update(doc(db, 'users', authUser.uid), {
        walletBalance: profile.walletBalance - Math.round(amount),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'withdrawalRequests', wdId), wdPayload);
      batch.set(doc(db, 'commissions', commId), {
        id: commId,
        userId: authUser.uid,
        sourceMemberCode: profile.memberCode,
        type: 'withdrawal',
        amount: Math.round(amount),
        description: `Withdrawal to ${targetDesc}`,
        status: 'pending_payout',
        monthKey,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'notifications', notifId), {
        id: notifId,
        userId: authUser.uid,
        title: 'Withdrawal Request Submitted',
        body: `₹${Math.round(amount)} payout to ${targetDesc} sent to Admin for approval.`,
        category: 'commission',
        read: false,
        createdAt: serverTimestamp(),
      });

      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `withdrawalRequests/${wdId}`);
      }
      showToast(`Withdrawal request for ₹${Math.round(amount)} submitted.`);
    },
    [authUser, profile, showToast, systemConfig.minPayoutAmount],
  );

  const placeDownlineMember = useCallback(
    async ({
      displayName,
      parentNodeId,
      leg,
    }: {
      displayName: string;
      parentNodeId: string;
      leg: 'left' | 'right';
    }) => {
      if (!authUser || !profile) throw new Error('Sign in required.');
      const trimmed = displayName.trim();
      if (trimmed.length < 2) throw new Error('Enter partner full name.');

      const uid = `kc-ref-${Date.now()}`;
      const memberCode = `KC-${Math.floor(2000 + Math.random() * 7999)}`;
      const notifId = `notif-tree-${Date.now()}`;

      const batch = writeBatch(db);
      batch.set(doc(db, 'genealogyNodes', uid), {
        uid,
        memberCode,
        displayName: trimmed,
        rank: 'Associate',
        sponsorUid: authUser.uid,
        parentNodeId,
        leg,
        leftSales: 0,
        rightSales: 0,
        personalSales: 0,
        status: 'pending',
        joinedMonth: makeCurrentMonthKey(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'notifications', notifId), {
        id: notifId,
        userId: authUser.uid,
        title: 'New Genealogy Placement',
        body: `${trimmed} (${memberCode}) placed on ${leg.toUpperCase()} leg.`,
        category: 'genealogy',
        read: false,
        createdAt: serverTimestamp(),
      });

      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `genealogyNodes/${uid}`);
      }

      dispatchBrowserPushNotification('New Downline Placed', `${trimmed} joined on ${leg} leg.`);
      showToast(`${trimmed} (${memberCode}) placed in tree.`);
    },
    [authUser, profile, showToast],
  );

  const enablePushNotifications = useCallback(async () => {
    const perm = await requestBrowserPushPermission();
    setPushPermission(perm);
    if (authUser && profile) {
      try {
        await updateDoc(doc(db, 'users', authUser.uid), {
          pushEnabled: perm === 'granted',
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${authUser.uid}`);
      }
    }
    if (perm === 'granted') {
      dispatchBrowserPushNotification(
        'Sandhya Herbs Push Alerts Enabled',
        'You will receive live alerts for commissions, orders, and clinic bookings.',
      );
      showToast('Push notifications enabled.');
    } else {
      showToast('In-app activity alerts remain active.');
    }
  }, [authUser, profile, showToast]);

  const markNotificationRead = useCallback(async (notifId: string) => {
    try {
      await updateDoc(doc(db, 'notifications', notifId), { read: true });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `notifications/${notifId}`);
    }
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    const unread = notifications.filter((n) => !n.read);
    if (unread.length === 0) return;
    const batch = writeBatch(db);
    for (const n of unread) {
      batch.update(doc(db, 'notifications', n.id), { read: true });
    }
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, 'notifications');
    }
  }, [notifications]);

  const adminUpsertCatalogItem = useCallback(
    async (item: Omit<CatalogItem, 'createdAt' | 'updatedAt'>) => {
      if (!isAdmin) throw new Error('Admin privileges required.');
      const ref = doc(db, 'catalog', item.id);
      const existsSnap = await getDoc(ref);
      try {
        if (existsSnap.exists()) {
          await updateDoc(ref, { ...item, updatedAt: serverTimestamp() });
        } else {
          await setDoc(ref, {
            ...item,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `catalog/${item.id}`);
      }
      showToast(`${item.title} saved.`);
    },
    [isAdmin, showToast],
  );

  const adminToggleCatalogStock = useCallback(
    async (itemId: string, inStock: boolean) => {
      if (!isAdmin) throw new Error('Admin privileges required.');
      const target = catalog.find((c) => c.id === itemId);
      if (!target) throw new Error('Catalog item not found.');
      const ref = doc(db, 'catalog', itemId);
      const snap = await getDoc(ref);
      try {
        if (snap.exists()) {
          await updateDoc(ref, {
            inStock,
            stock: inStock && target.stock <= 0 ? 50 : target.stock,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(ref, {
            ...target,
            inStock,
            stock: inStock && target.stock <= 0 ? 50 : target.stock,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `catalog/${itemId}`);
      }
      showToast(`${target.title} marked as ${inStock ? 'Live on Sale' : 'Coming Soon (Locked)'}.`);
    },
    [catalog, isAdmin, showToast],
  );

  const adminDeleteCatalogItem = useCallback(
    async (itemId: string) => {
      if (!isAdmin) throw new Error('Admin privileges required.');
      try {
        await deleteDoc(doc(db, 'catalog', itemId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `catalog/${itemId}`);
      }
      showToast('Catalog item deleted.');
    },
    [isAdmin, showToast],
  );

  const adminSetOrderStatus = useCallback(
    async (orderId: string, status: 'completed' | 'cancelled') => {
      if (!isAdmin) throw new Error('Admin privileges required.');
      try {
        await updateDoc(doc(db, 'orders', orderId), {
          status,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
      }
      showToast(`Order marked as ${status}.`);
    },
    [isAdmin, showToast],
  );

  const adminUpsertHeroSlide = useCallback(
    async (slide: Omit<HeroSlide, 'updatedAt'>) => {
      if (!isAdmin) throw new Error('Admin privileges required.');
      try {
        await setDoc(doc(db, 'heroSlides', slide.id), {
          ...slide,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `heroSlides/${slide.id}`);
      }
      showToast('Hero slide updated live.');
    },
    [isAdmin, showToast],
  );

  const adminDeleteHeroSlide = useCallback(
    async (slideId: string) => {
      if (!isAdmin) throw new Error('Admin privileges required.');
      try {
        await deleteDoc(doc(db, 'heroSlides', slideId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `heroSlides/${slideId}`);
      }
      showToast('Hero slide removed.');
    },
    [isAdmin, showToast],
  );

  const adminSaveMlmLevels = useCallback(
    async (levels: Omit<MlmLevelTier, 'updatedAt'>[]) => {
      if (!isAdmin) throw new Error('Admin privileges required.');
      const batch = writeBatch(db);
      for (const lvl of levels) {
        const id = lvl.id || `level-${lvl.level}`;
        batch.set(doc(db, 'mlmLevels', id), {
          id,
          level: lvl.level,
          tierLabel: lvl.tierLabel,
          tierLabelHi: lvl.tierLabelHi || lvl.tierLabel,
          commissionRatePct: lvl.commissionRatePct,
          unlockRequirement: lvl.unlockRequirement,
          unlockRequirementHi: lvl.unlockRequirementHi || lvl.unlockRequirement,
          updatedAt: serverTimestamp(),
        });
      }
      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'mlmLevels');
      }
      showToast('10-level commission rates saved.');
    },
    [isAdmin, showToast],
  );

  const adminUpsertRankReward = useCallback(
    async (reward: Omit<RankReward, 'updatedAt'>) => {
      if (!isAdmin) throw new Error('Admin privileges required.');
      try {
        await setDoc(doc(db, 'rankRewards', reward.id), {
          ...reward,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `rankRewards/${reward.id}`);
      }
      showToast(`${reward.rankName} rank reward saved.`);
    },
    [isAdmin, showToast],
  );

  const adminDeleteRankReward = useCallback(
    async (rankId: string) => {
      if (!isAdmin) throw new Error('Admin privileges required.');
      try {
        await deleteDoc(doc(db, 'rankRewards', rankId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `rankRewards/${rankId}`);
      }
      showToast('Rank reward removed.');
    },
    [isAdmin, showToast],
  );

  const adminUpdateMemberRole = useCallback(
    async (targetUid: string, role: UserRole, status: UserProfile['status'], rank?: MemberRank) => {
      if (!isAdmin || !authUser) throw new Error('Admin privileges required.');
      const batch = writeBatch(db);
      const userUpdate: Record<string, unknown> = {
        role,
        status,
        updatedAt: serverTimestamp(),
      };
      if (rank) userUpdate.rank = rank;
      batch.update(doc(db, 'users', targetUid), userUpdate);
      const targetNode = genealogyNodes.find((n) => n.uid === targetUid);
      if (targetNode) {
        const nodeUpdate: Record<string, unknown> = {
          status,
          updatedAt: serverTimestamp(),
        };
        if (rank) nodeUpdate.rank = rank;
        batch.update(doc(db, 'genealogyNodes', targetUid), nodeUpdate);
      }
      if (role === 'admin') {
        const targetMember = allMembers.find((m) => m.uid === targetUid);
        batch.set(doc(db, 'admins', targetUid), {
          uid: targetUid,
          email: targetMember?.email || 'admin@sandhyaherbs.app',
          grantedBy: authUser.uid,
          createdAt: serverTimestamp(),
        });
      }
      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${targetUid}`);
      }
      showToast('Member access & rank updated.');
    },
    [allMembers, authUser, genealogyNodes, isAdmin, showToast],
  );

  const adminApprovePayout = useCallback(
    async (commissionId: string) => {
      if (!isAdmin) throw new Error('Admin privileges required.');
      try {
        await updateDoc(doc(db, 'commissions', commissionId), {
          status: 'paid_out',
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `commissions/${commissionId}`);
      }
      showToast('Payout marked as settled.');
    },
    [isAdmin, showToast],
  );

  const adminReviewDeposit = useCallback(
    async (depositId: string, decision: 'approved' | 'rejected', adminNote?: string) => {
      if (!canApprovePayments || !authUser || !adminUnlocked) {
        throw new Error('Unlocked Payment approval authorization required.');
      }
      const depRef = doc(db, 'depositRequests', depositId);
      const depSnap = await getDoc(depRef);
      if (!depSnap.exists()) throw new Error('Deposit request not found.');
      const dep = depSnap.data() as DepositRequest;
      if (dep.status !== 'pending') {
        throw new Error(`Deposit already ${dep.status}.`);
      }

      const orderIdMatch = dep.senderNote?.match(/\[OrderID:(ord-[a-zA-Z0-9\-_]+)\]/);
      const linkedOrderId = orderIdMatch ? orderIdMatch[1] : null;
      let linkedOrder: OrderRecord | null = null;
      if (linkedOrderId) {
        const ordSnap = await getDoc(doc(db, 'orders', linkedOrderId));
        if (ordSnap.exists()) {
          linkedOrder = ordSnap.data() as OrderRecord;
        }
      }

      const batch = writeBatch(db);
      const cleanNote =
        adminNote?.trim().slice(0, 240) ||
        (decision === 'approved'
          ? linkedOrder
            ? 'Order UTR verified & confirmed'
            : 'UTR verified & credited'
          : 'UTR verification failed');

      batch.update(depRef, {
        status: decision,
        adminNote: cleanNote,
        reviewedBy: authUser.uid,
        updatedAt: serverTimestamp(),
      });

      if (linkedOrder && linkedOrder.paymentStatus === 'pending') {
        const orderRef = doc(db, 'orders', linkedOrder.id);
        if (decision === 'approved') {
          const monthKey = linkedOrder.monthKey || makeCurrentMonthKey();
          const cashbackAmt = Math.round((linkedOrder.subtotal * systemConfig.clinicCashbackPct) / 100);
          const directAmt =
            linkedOrder.directCommission > 0
              ? linkedOrder.directCommission
              : Math.round((linkedOrder.subtotal * systemConfig.directRatePct) / 100);

          batch.update(orderRef, {
            paymentStatus: 'paid',
            status: 'confirmed',
            paymentSignature: `ADMIN-VERIFIED-${dep.utrNumber}`.slice(0, 128),
            updatedAt: serverTimestamp(),
          });

          const userRef = doc(db, 'users', dep.userId);
          const userSnap = await getDoc(userRef);
          let buyerProfile: UserProfile | null = null;
          if (userSnap.exists()) {
            buyerProfile = userSnap.data() as UserProfile;
            batch.update(userRef, {
              personalSales: Number(buyerProfile.personalSales || 0) + linkedOrder.subtotal,
              walletBalance: Number(buyerProfile.walletBalance || 0) + cashbackAmt,
              totalEarned: Number(buyerProfile.totalEarned || 0) + cashbackAmt,
              clinicCashback: Number(buyerProfile.clinicCashback || 0) + cashbackAmt,
              updatedAt: serverTimestamp(),
            });
          }

          const buyerNodeRef = doc(db, 'genealogyNodes', dep.userId);
          const buyerNodeSnap = await getDoc(buyerNodeRef);
          const buyerNode = buyerNodeSnap.exists() ? (buyerNodeSnap.data() as GenealogyNode) : null;
          if (buyerNode) {
            batch.update(buyerNodeRef, {
              personalSales: Number(buyerNode.personalSales || 0) + linkedOrder.subtotal,
              updatedAt: serverTimestamp(),
            });
          }

          if (cashbackAmt > 0) {
            const cbId = `com-cb-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
            batch.set(doc(db, 'commissions', cbId), {
              id: cbId,
              userId: dep.userId,
              sourceOrderId: linkedOrder.id,
              sourceMemberCode: dep.memberCode,
              type: 'cashback',
              amount: cashbackAmt,
              description: `Self cashback (${systemConfig.clinicCashbackPct}%) on UTR ${dep.utrNumber}`.slice(0, 240),
              status: 'credited',
              monthKey,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }

          const sponsorUid = buyerProfile?.sponsorUid || buyerNode?.sponsorUid;
          if (sponsorUid && sponsorUid !== dep.userId && directAmt > 0 && /^[a-zA-Z0-9_\-]+$/.test(sponsorUid)) {
            const spUserRef = doc(db, 'users', sponsorUid);
            const spUserSnap = await getDoc(spUserRef);
            if (spUserSnap.exists()) {
              const spData = spUserSnap.data() as UserProfile;
              batch.update(spUserRef, {
                walletBalance: Number(spData.walletBalance || 0) + directAmt,
                totalEarned: Number(spData.totalEarned || 0) + directAmt,
                directBonus: Number(spData.directBonus || 0) + directAmt,
                updatedAt: serverTimestamp(),
              });
            }

            const spNodeRef = doc(db, 'genealogyNodes', sponsorUid);
            const spNodeSnap = await getDoc(spNodeRef);
            if (spNodeSnap.exists()) {
              const spNode = spNodeSnap.data() as GenealogyNode;
              const isLeft = buyerNode?.leg === 'left';
              batch.update(spNodeRef, {
                leftSales: Number(spNode.leftSales || 0) + (isLeft ? linkedOrder.subtotal : 0),
                rightSales: Number(spNode.rightSales || 0) + (!isLeft ? linkedOrder.subtotal : 0),
                updatedAt: serverTimestamp(),
              });
            }

            const dirId = `com-dir-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
            batch.set(doc(db, 'commissions', dirId), {
              id: dirId,
              userId: sponsorUid,
              sourceOrderId: linkedOrder.id,
              sourceMemberCode: dep.memberCode,
              type: 'direct',
              amount: directAmt,
              description: `Direct referral commission from ${dep.memberCode} (UTR: ${dep.utrNumber})`.slice(0, 240),
              status: 'credited',
              monthKey,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });

            const spNotifId = `notif-sp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
            batch.set(doc(db, 'notifications', spNotifId), {
              id: spNotifId,
              userId: sponsorUid,
              title: 'New Direct Commission',
              body: `${dep.memberCode} order (₹${linkedOrder.subtotal}) approved by Admin — +₹${directAmt} credited.`,
              category: 'commission',
              read: false,
              createdAt: serverTimestamp(),
            });
          }

          const currentReport = monthlyReports.find((r) => r.monthKey === monthKey);
          const prodAdd = linkedOrder.itemType === 'service' ? 0 : linkedOrder.subtotal;
          const clinicAdd = linkedOrder.itemType === 'service' ? linkedOrder.subtotal : 0;
          if (currentReport && liveReportKeysRef.current.has(monthKey)) {
            batch.update(doc(db, 'monthlyReports', monthKey), {
              productRevenue: currentReport.productRevenue + prodAdd,
              clinicRevenue: currentReport.clinicRevenue + clinicAdd,
              totalCommissionPaid: currentReport.totalCommissionPaid + cashbackAmt + directAmt,
              ordersCount: currentReport.ordersCount + 1,
              updatedAt: serverTimestamp(),
            });
          } else {
            batch.set(doc(db, 'monthlyReports', monthKey), {
              monthKey,
              label: makeCurrentMonthLabel(),
              productRevenue: (currentReport?.productRevenue || 0) + prodAdd,
              clinicRevenue: (currentReport?.clinicRevenue || 0) + clinicAdd,
              totalCommissionPaid: (currentReport?.totalCommissionPaid || 0) + cashbackAmt + directAmt,
              newMembers: currentReport?.newMembers || 0,
              ordersCount: (currentReport?.ordersCount || 0) + 1,
              payoutsApproved: currentReport?.payoutsApproved || 0,
              updatedAt: serverTimestamp(),
            });
          }

          const notifId = `notif-deprev-${Date.now()}`;
          batch.set(doc(db, 'notifications', notifId), {
            id: notifId,
            userId: dep.userId,
            title: 'Payment Approved & Order Confirmed',
            body: `₹${linkedOrder.subtotal} (UTR: ${dep.utrNumber}) verified by Admin. Order confirmed${cashbackAmt > 0 ? ` + ₹${cashbackAmt} cashback added` : ''}.`,
            category: linkedOrder.itemType === 'service' ? 'clinic' : 'order',
            read: false,
            createdAt: serverTimestamp(),
          });
        } else {
          batch.update(orderRef, {
            paymentStatus: 'failed',
            status: 'cancelled',
            updatedAt: serverTimestamp(),
          });
          const notifId = `notif-deprev-${Date.now()}`;
          batch.set(doc(db, 'notifications', notifId), {
            id: notifId,
            userId: dep.userId,
            title: 'Order Payment Rejected',
            body: `₹${linkedOrder.subtotal} order (UTR: ${dep.utrNumber}) rejected by Admin: ${cleanNote}`,
            category: 'order',
            read: false,
            createdAt: serverTimestamp(),
          });
        }
      } else {
        if (decision === 'approved') {
          const userRef = doc(db, 'users', dep.userId);
          const userSnap = await getDoc(userRef);
          if (userSnap.exists()) {
            const currentBal = Number((userSnap.data() as UserProfile).walletBalance || 0);
            batch.update(userRef, {
              walletBalance: currentBal + dep.amount,
              updatedAt: serverTimestamp(),
            });
          }
          const commId = `com-dep-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
          batch.set(doc(db, 'commissions', commId), {
            id: commId,
            userId: dep.userId,
            sourceMemberCode: dep.memberCode,
            type: 'deposit',
            amount: dep.amount,
            description: `Wallet deposit approved (UTR: ${dep.utrNumber})`,
            status: 'credited',
            monthKey: makeCurrentMonthKey(),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }

        const notifId = `notif-deprev-${Date.now()}`;
        batch.set(doc(db, 'notifications', notifId), {
          id: notifId,
          userId: dep.userId,
          title: decision === 'approved' ? 'Deposit Approved & Credited' : 'Deposit Request Rejected',
          body:
            decision === 'approved'
              ? `₹${dep.amount} (UTR: ${dep.utrNumber}) verified by Admin and added to your wallet.`
              : `₹${dep.amount} deposit (UTR: ${dep.utrNumber}) rejected: ${cleanNote}`,
          category: 'commission',
          read: false,
          createdAt: serverTimestamp(),
        });
      }

      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `depositRequests/${depositId}`);
      }
      showToast(
        decision === 'approved'
          ? linkedOrder
            ? `Order ₹${dep.amount} approved & confirmed for ${dep.memberCode}.`
            : `Deposit ₹${dep.amount} approved & credited to ${dep.memberCode}.`
          : `Request rejected (${dep.memberCode}).`,
      );
    },
    [
      adminUnlocked,
      authUser,
      canApprovePayments,
      monthlyReports,
      showToast,
      systemConfig.clinicCashbackPct,
      systemConfig.directRatePct,
    ],
  );

  const adminReviewWithdrawal = useCallback(
    async (
      withdrawalId: string,
      decision: 'approved' | 'rejected',
      settlementRef?: string,
      adminNote?: string,
    ) => {
      if (!canApproveWithdrawals || !authUser || !adminUnlocked) {
        throw new Error('Unlocked Withdrawal approval authorization required.');
      }
      const wdRef = doc(db, 'withdrawalRequests', withdrawalId);
      const wdSnap = await getDoc(wdRef);
      if (!wdSnap.exists()) throw new Error('Withdrawal request not found.');
      const wd = wdSnap.data() as WithdrawalRequest;
      if (wd.status !== 'pending') {
        throw new Error(`Withdrawal already ${wd.status}.`);
      }

      const batch = writeBatch(db);
      const cleanRef = settlementRef?.trim().slice(0, 64) || '';
      const cleanNote =
        adminNote?.trim().slice(0, 240) ||
        (decision === 'approved'
          ? cleanRef
            ? `Paid via Ref: ${cleanRef}`
            : 'Approved & settled by Admin'
          : 'Rejected & refunded to wallet');

      const updatePayload: Record<string, unknown> = {
        status: decision,
        adminNote: cleanNote,
        reviewedBy: authUser.uid,
        updatedAt: serverTimestamp(),
      };
      if (cleanRef) updatePayload.settlementRef = cleanRef;
      batch.update(wdRef, updatePayload);

      if (wd.commissionId) {
        batch.update(doc(db, 'commissions', wd.commissionId), {
          status: decision === 'approved' ? 'paid_out' : 'rejected',
          description:
            decision === 'approved'
              ? `Withdrawal Paid (${cleanRef || wd.payoutMethod.toUpperCase()})`
              : `Withdrawal Rejected & Refunded: ${cleanNote}`,
          updatedAt: serverTimestamp(),
        });
      }

      if (decision === 'rejected') {
        const userRef = doc(db, 'users', wd.userId);
        const userSnap = await getDoc(userRef);
        if (userSnap.exists()) {
          const currentBal = Number((userSnap.data() as UserProfile).walletBalance || 0);
          batch.update(userRef, {
            walletBalance: currentBal + wd.amount,
            updatedAt: serverTimestamp(),
          });
        }
      }

      const notifId = `notif-wdrev-${Date.now()}`;
      batch.set(doc(db, 'notifications', notifId), {
        id: notifId,
        userId: wd.userId,
        title: decision === 'approved' ? 'Withdrawal Approved & Paid' : 'Withdrawal Rejected & Refunded',
        body:
          decision === 'approved'
            ? `₹${wd.amount} sent to your ${wd.payoutMethod.toUpperCase()} account.${cleanRef ? ` Ref: ${cleanRef}` : ''}`
            : `₹${wd.amount} withdrawal rejected (${cleanNote}) and refunded to your wallet.`,
        category: 'commission',
        read: false,
        createdAt: serverTimestamp(),
      });

      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `withdrawalRequests/${withdrawalId}`);
      }
      showToast(
        decision === 'approved'
          ? `Withdrawal ₹${wd.amount} marked Paid for ${wd.memberCode}.`
          : `Withdrawal ₹${wd.amount} rejected & refunded to ${wd.memberCode}.`,
      );
    },
    [adminUnlocked, authUser, canApproveWithdrawals, showToast],
  );

  const submitFranchiseInquiry = useCallback(
    async ({
      applicantName,
      phone,
      stateCode,
      stateName,
      districtName,
      sponsorCode,
      notes,
    }: {
      applicantName: string;
      phone: string;
      stateCode: string;
      stateName: string;
      districtName: string;
      sponsorCode?: string;
      notes?: string;
    }) => {
      if (!authUser) {
        throw new Error('Please sign in with Google first to submit your district franchise application.');
      }
      const cleanName = applicantName.trim();
      const cleanPhone = phone.trim();
      if (cleanName.length < 2) throw new Error('Enter your full name.');
      if (cleanPhone.replace(/\D/g, '').length < 10) throw new Error('Enter a valid 10-digit mobile number.');

      const inqId = `frq-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const notifId = `notif-frq-${Date.now()}`;
      const batch = writeBatch(db);

      const payload: Record<string, unknown> = {
        id: inqId,
        userId: authUser.uid,
        applicantName: cleanName.slice(0, 120),
        phone: cleanPhone.slice(0, 24),
        ...(authUser.email ? { email: authUser.email.slice(0, 200) } : {}),
        stateCode: stateCode.trim().toUpperCase().slice(0, 8),
        stateName: stateName.trim().slice(0, 64),
        districtName: districtName.trim().slice(0, 80),
        ...(sponsorCode?.trim() ? { sponsorCode: sponsorCode.trim().toUpperCase().slice(0, 24) } : {}),
        ...(notes?.trim() ? { notes: notes.trim().slice(0, 300) } : {}),
        status: 'pending',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      batch.set(doc(db, 'franchiseInquiries', inqId), payload);
      batch.set(doc(db, 'notifications', notifId), {
        id: notifId,
        userId: authUser.uid,
        title: 'Franchise Application Received',
        body: `Your Physiotherapy Franchise inquiry for ${districtName}, ${stateName} has been sent to Admin.`,
        category: 'system',
        read: false,
        createdAt: serverTimestamp(),
      });

      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `franchiseInquiries/${inqId}`);
      }
      showToast(`Franchise request submitted for ${districtName}, ${stateName}.`);
    },
    [authUser, showToast],
  );

  const adminUpsertFranchiseDistrict = useCallback(
    async (district: Omit<FranchiseDistrictSlot, 'updatedAt'>) => {
      if (!isAdmin) throw new Error('Admin privileges required.');
      const payload: Record<string, unknown> = {
        id: district.id,
        stateCode: district.stateCode,
        stateName: district.stateName,
        districtName: district.districtName,
        status: district.status,
        mapX: Number(district.mapX),
        mapY: Number(district.mapY),
        updatedAt: serverTimestamp(),
      };
      if (district.centreName?.trim()) payload.centreName = district.centreName.trim().slice(0, 140);
      if (district.cityAddress?.trim()) payload.cityAddress = district.cityAddress.trim().slice(0, 200);
      if (district.contactPhone?.trim()) payload.contactPhone = district.contactPhone.trim().slice(0, 32);

      try {
        await setDoc(doc(db, 'franchiseDistricts', district.id), payload);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `franchiseDistricts/${district.id}`);
      }
      showToast(
        `${district.districtName} (${district.stateCode}) marked as ${
          district.status === 'open' ? 'Open' : 'Vacant'
        }.`,
      );
    },
    [isAdmin, showToast],
  );

  const adminDeleteFranchiseDistrict = useCallback(
    async (districtId: string) => {
      if (!isAdmin) throw new Error('Admin privileges required.');
      try {
        await deleteDoc(doc(db, 'franchiseDistricts', districtId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `franchiseDistricts/${districtId}`);
      }
      showToast('Franchise district removed.');
    },
    [isAdmin, showToast],
  );

  const adminResetFranchiseMapToDhanbad = useCallback(async () => {
    if (!isAdmin) throw new Error('Admin privileges required.');
    const snap = await getDocs(
      query(collection(db, 'franchiseDistricts'), where('status', 'in', ['open', 'vacant']), limit(250)),
    );
    const batch = writeBatch(db);
    for (const existingDoc of snap.docs) {
      batch.delete(doc(db, 'franchiseDistricts', existingDoc.id));
    }
    for (const d of DEFAULT_FRANCHISE_DISTRICTS) {
      batch.set(doc(db, 'franchiseDistricts', d.id), { ...d, updatedAt: serverTimestamp() });
    }
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'franchiseDistricts');
    }
    showToast('Map reset: Only Dhanbad (Jharkhand) is marked Booked; all other districts are Vacant.');
  }, [isAdmin, showToast]);

  const adminSaveFranchiseLevels = useCallback(
    async (levels: Omit<FranchiseLevelTier, 'updatedAt'>[]) => {
      if (!isAdmin) throw new Error('Admin privileges required.');
      const normalizedLevels = [1, 2, 3, 4, 5, 6].map((levelNum) => {
        const fallback = DEFAULT_FRANCHISE_LEVELS.find((d) => d.level === levelNum)!;
        const incoming = levels.find((l) => Number(l.level) === levelNum);
        const rawRate = Number(incoming?.commissionRatePct);
        const clampedRate = Number.isFinite(rawRate)
          ? Math.round(Math.max(0, Math.min(50, rawRate)) * 100) / 100
          : fallback.commissionRatePct;
        const cleanTierLabel = (incoming?.tierLabel || '').trim();
        const tierLabel = (cleanTierLabel.length >= 2 ? cleanTierLabel : fallback.tierLabel).slice(0, 120);
        const cleanBenefit = (incoming?.benefitSummary || '').trim();
        const benefitSummary = (
          cleanBenefit.length >= 2 ? cleanBenefit : fallback.benefitSummary
        ).slice(0, 200);
        const cleanTierHi = (incoming?.tierLabelHi || tierLabel).trim().slice(0, 120);
        const cleanBenefitHi = (incoming?.benefitSummaryHi || benefitSummary).trim().slice(0, 200);

        return {
          id: `fr-level-${levelNum}`,
          level: levelNum,
          tierLabel,
          tierLabelHi: cleanTierHi,
          commissionRatePct: clampedRate,
          benefitSummary,
          benefitSummaryHi: cleanBenefitHi,
        };
      });

      const batch = writeBatch(db);
      for (const lvl of normalizedLevels) {
        batch.set(doc(db, 'franchiseLevels', lvl.id), {
          ...lvl,
          updatedAt: serverTimestamp(),
        });
      }
      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'franchiseLevels');
      }
      showToast('6-Level Franchise referral plan updated live.');
    },
    [isAdmin, showToast],
  );

  const adminReviewFranchiseInquiry = useCallback(
    async (inquiryId: string, decision: 'approved' | 'rejected', adminNote?: string) => {
      if (!isAdmin || !authUser) throw new Error('Admin privileges required.');
      const ref = doc(db, 'franchiseInquiries', inquiryId);
      const snap = await getDoc(ref);
      if (!snap.exists()) throw new Error('Franchise inquiry not found.');
      const inq = snap.data() as FranchiseInquiry;
      if (inq.status !== 'pending') {
        throw new Error(`Franchise inquiry already ${inq.status}.`);
      }

      const cleanNote =
        adminNote?.trim().slice(0, 240) ||
        (decision === 'approved'
          ? 'District approved for Sandhya Herbs Physiotherapy Centre'
          : 'Application declined');

      const batch = writeBatch(db);
      batch.update(ref, {
        status: decision,
        adminNote: cleanNote,
        reviewedBy: authUser.uid,
        updatedAt: serverTimestamp(),
      });

      const notifId = `notif-frqrev-${Date.now()}`;
      batch.set(doc(db, 'notifications', notifId), {
        id: notifId,
        userId: inq.userId,
        title:
          decision === 'approved' ? 'Franchise Application Approved!' : 'Franchise Application Update',
        body:
          decision === 'approved'
            ? `Your Physiotherapy Franchise for ${inq.districtName}, ${inq.stateName} has been approved. ${cleanNote}`
            : `Your inquiry for ${inq.districtName} was declined: ${cleanNote}`,
        category: 'system',
        read: false,
        createdAt: serverTimestamp(),
      });

      // Dynamic 6-Level Franchise Sponsor Referral Commission Payout on Approval
      let paidLevelsCount = 0;
      let totalFranchisePayout = 0;
      if (decision === 'approved' && inq.sponsorCode?.trim()) {
        const activeTierList = (
          franchiseLevels.length > 0 ? franchiseLevels : DEFAULT_FRANCHISE_LEVELS
        )
          .filter((l) => l.level >= 1 && l.level <= 6)
          .sort((a, b) => a.level - b.level);
        const packageFee = Math.max(10000, Number(systemConfig.franchisePackageFeeInr) || 500000);
        const monthKey = makeCurrentMonthKey();

        // Resolve Level 1 sponsor UID from memberCode
        const sponsorCodeUpper = inq.sponsorCode.trim().toUpperCase();
        const memberByCode = allMembers.find(
          (m) => m.memberCode?.toUpperCase() === sponsorCodeUpper,
        );
        const nodeByCode = genealogyNodes.find(
          (n) => n.memberCode?.toUpperCase() === sponsorCodeUpper,
        );
        let currentSponsorUid: string | undefined = memberByCode?.uid || nodeByCode?.uid;

        const visitedUids = new Set<string>([inq.userId]);
        for (let levelNum = 1; levelNum <= 6 && currentSponsorUid; levelNum += 1) {
          if (visitedUids.has(currentSponsorUid)) break;
          visitedUids.add(currentSponsorUid);

          const tier = activeTierList.find((t) => t.level === levelNum);
          const ratePct = Math.max(0, Math.min(50, Number(tier?.commissionRatePct) || 0));
          const computedAmount = Math.min(
            500000,
            Math.max(0, Math.round((packageFee * ratePct) / 100)),
          );

          const userRef = doc(db, 'users', currentSponsorUid);
          const userSnap = await getDoc(userRef);
          if (userSnap.exists() && computedAmount > 0) {
            const spUser = userSnap.data() as UserProfile;
            batch.update(userRef, {
              walletBalance: Number(spUser.walletBalance || 0) + computedAmount,
              totalEarned: Number(spUser.totalEarned || 0) + computedAmount,
              directBonus: Number(spUser.directBonus || 0) + computedAmount,
              updatedAt: serverTimestamp(),
            });

            const commId = `com-fr-${Date.now()}-l${levelNum}-${Math.random().toString(36).slice(2, 5)}`;
            batch.set(doc(db, 'commissions', commId), {
              id: commId,
              userId: currentSponsorUid,
              sourceOrderId: inq.id,
              sourceMemberCode: inq.districtName.slice(0, 24),
              type: 'direct',
              amount: computedAmount,
              description: `Franchise Level ${levelNum} (${ratePct}%) commission — ${inq.districtName}, ${inq.stateCode}`.slice(
                0,
                240,
              ),
              status: 'credited',
              monthKey,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });

            const spNotifId = `notif-frl${levelNum}-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
            batch.set(doc(db, 'notifications', spNotifId), {
              id: spNotifId,
              userId: currentSponsorUid,
              title: `Franchise Level ${levelNum} Commission Credited`,
              body: `₹${computedAmount} (${ratePct}%) credited for ${inq.districtName}, ${inq.stateName} franchise approval.`.slice(
                0,
                300,
              ),
              category: 'commission',
              read: false,
              createdAt: serverTimestamp(),
            });

            paidLevelsCount += 1;
            totalFranchisePayout += computedAmount;
          }

          // Walk up to next upline sponsor (max 6 franchise levels)
          const spMember = userSnap.exists()
            ? (userSnap.data() as UserProfile)
            : allMembers.find((m) => m.uid === currentSponsorUid);
          const spNode = genealogyNodes.find((n) => n.uid === currentSponsorUid);
          currentSponsorUid = spMember?.sponsorUid || spNode?.sponsorUid || undefined;
        }
      }

      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `franchiseInquiries/${inquiryId}`);
      }
      showToast(
        paidLevelsCount > 0
          ? `Franchise approved for ${inq.districtName}. Credited ₹${totalFranchisePayout.toLocaleString('en-IN')} across ${paidLevelsCount} sponsor level(s).`
          : `Franchise application ${decision} for ${inq.districtName}.`,
      );
    },
    [
      allMembers,
      authUser,
      franchiseLevels,
      genealogyNodes,
      isAdmin,
      showToast,
      systemConfig.franchisePackageFeeInr,
    ],
  );

  const adminUpdateSystemConfig = useCallback(
    async (cfg: Omit<SystemConfig, 'id' | 'updatedBy' | 'updatedAt'>) => {
      if (!isAdmin || !authUser) throw new Error('Admin privileges required.');
      try {
        await setDoc(
          doc(db, 'systemConfig', 'default'),
          {
            id: 'default',
            ...cfg,
            updatedBy: authUser.uid,
            updatedAt: serverTimestamp(),
          },
          { merge: true },
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'systemConfig/default');
      }
      showToast('System & Wallet configuration saved.');
    },
    [authUser, isAdmin, showToast],
  );

  const setupMasterAdminPassword = useCallback(
    async (password: string) => {
      if (!authUser || !isAdmin) throw new Error('Main Admin account required.');
      const idToken = await authUser.getIdToken();
      const res = await fetch('/api/admin/setup-master-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ password }),
      });
      const json = (await res.json()) as { error?: string; sessionToken?: string };
      if (!res.ok || !json.sessionToken) {
        throw new Error(json.error || 'Could not set Main Admin password.');
      }
      setAdminSessionToken(json.sessionToken);
      setAdminNeedsMasterSetup(false);
      showToast('Main Admin password configured and Admin Panel unlocked.');
    },
    [authUser, isAdmin, showToast],
  );

  const unlockAdminWithPassword = useCallback(
    async (password: string) => {
      if (!authUser) throw new Error('Sign in required.');
      const idToken = await authUser.getIdToken();
      const res = await fetch('/api/admin/verify-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ password }),
      });
      const json = (await res.json()) as {
        error?: string;
        sessionToken?: string;
        role?: 'super_admin' | 'sub_admin';
      };
      if (!res.ok || !json.sessionToken) {
        throw new Error(json.error || 'Invalid password.');
      }
      setAdminSessionToken(json.sessionToken);
      showToast(json.role === 'super_admin' ? 'Main Admin Console unlocked.' : 'Sub-Admin Console unlocked.');
    },
    [authUser, showToast],
  );

  const lockAdminSession = useCallback(() => {
    setAdminSessionToken(null);
    showToast('Admin Panel locked.');
  }, [showToast]);

  const changeMasterAdminPassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      if (!authUser || !isAdmin || !adminSessionToken) {
        throw new Error('Unlocked Super Admin session required.');
      }
      const idToken = await authUser.getIdToken();
      const res = await fetch('/api/admin/change-master-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
          'X-Admin-Session': adminSessionToken,
        },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const json = (await res.json()) as { error?: string; sessionToken?: string };
      if (!res.ok) {
        throw new Error(json.error || 'Unable to update Main Admin password.');
      }
      if (json.sessionToken) {
        setAdminSessionToken(json.sessionToken);
      }
      showToast('Main Admin password updated.');
    },
    [adminSessionToken, authUser, isAdmin, showToast],
  );

  const adminUpsertSubAdmin = useCallback(
    async ({
      uid,
      email,
      displayName,
      memberCode,
      canApprovePayments: allowPayments,
      canApproveWithdrawals: allowWithdrawals,
      active,
      password,
    }: {
      uid: string;
      email: string;
      displayName: string;
      memberCode: string;
      canApprovePayments: boolean;
      canApproveWithdrawals: boolean;
      active: boolean;
      password?: string;
    }) => {
      if (!isAdmin || !authUser || !adminSessionToken) {
        throw new Error('Unlocked Main Admin session required.');
      }
      if (!allowPayments && !allowWithdrawals) {
        throw new Error('Select at least one permission (Approve Payments or Approve Withdrawals).');
      }
      const existingSub = allSubAdmins.find((s) => s.uid === uid);
      let passwordHash = existingSub?.passwordHash || '';
      const trimmedPass = (password || '').trim();
      if (trimmedPass) {
        const idToken = await authUser.getIdToken();
        const res = await fetch('/api/admin/subadmins/hash-password', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
            'X-Admin-Session': adminSessionToken,
          },
          body: JSON.stringify({ password: trimmedPass }),
        });
        const json = (await res.json()) as { error?: string; passwordHash?: string };
        if (!res.ok || !json.passwordHash) {
          throw new Error(json.error || 'Unable to secure Sub-Admin password.');
        }
        passwordHash = json.passwordHash;
      }
      if (!passwordHash) {
        throw new Error('Enter a password (minimum 6 characters) for this Sub-Admin.');
      }

      const subRef = doc(db, 'subAdmins', uid);
      const batch = writeBatch(db);
      if (existingSub) {
        batch.update(subRef, {
          email: email.trim().toLowerCase(),
          displayName: displayName.trim().slice(0, 120),
          memberCode: memberCode.trim().slice(0, 24),
          canApprovePayments: allowPayments,
          canApproveWithdrawals: allowWithdrawals,
          active,
          passwordHash,
          grantedBy: authUser.uid,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(subRef, {
          uid,
          email: email.trim().toLowerCase(),
          displayName: displayName.trim().slice(0, 120),
          memberCode: memberCode.trim().slice(0, 24),
          canApprovePayments: allowPayments,
          canApproveWithdrawals: allowWithdrawals,
          active,
          passwordHash,
          grantedBy: authUser.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      const targetMember = allMembers.find((m) => m.uid === uid);
      if (targetMember && targetMember.role !== 'admin') {
        batch.update(doc(db, 'users', uid), {
          role: active ? 'sub_admin' : 'member',
          updatedAt: serverTimestamp(),
        });
      }

      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `subAdmins/${uid}`);
      }
      showToast(`Sub-Admin ${displayName} (${memberCode}) saved.`);
    },
    [adminSessionToken, allMembers, allSubAdmins, authUser, isAdmin, showToast],
  );

  const adminToggleSubAdminActive = useCallback(
    async (subAdminUid: string, active: boolean) => {
      if (!isAdmin || !authUser || !adminUnlocked) {
        throw new Error('Unlocked Main Admin session required.');
      }
      const batch = writeBatch(db);
      batch.update(doc(db, 'subAdmins', subAdminUid), {
        active,
        updatedAt: serverTimestamp(),
      });
      const targetMember = allMembers.find((m) => m.uid === subAdminUid);
      if (targetMember && targetMember.role !== 'admin') {
        batch.update(doc(db, 'users', subAdminUid), {
          role: active ? 'sub_admin' : 'member',
          updatedAt: serverTimestamp(),
        });
      }
      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `subAdmins/${subAdminUid}`);
      }
      showToast(active ? 'Sub-Admin activated.' : 'Sub-Admin paused.');
    },
    [adminUnlocked, allMembers, authUser, isAdmin, showToast],
  );

  const adminDeleteSubAdmin = useCallback(
    async (subAdminUid: string) => {
      if (!isAdmin || !authUser || !adminUnlocked) {
        throw new Error('Unlocked Main Admin session required.');
      }
      const batch = writeBatch(db);
      batch.delete(doc(db, 'subAdmins', subAdminUid));
      const targetMember = allMembers.find((m) => m.uid === subAdminUid);
      if (targetMember && targetMember.role === 'sub_admin') {
        batch.update(doc(db, 'users', subAdminUid), {
          role: 'member',
          updatedAt: serverTimestamp(),
        });
      }
      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `subAdmins/${subAdminUid}`);
      }
      showToast('Sub-Admin access revoked.');
    },
    [adminUnlocked, allMembers, authUser, isAdmin, showToast],
  );

  const unreadCount = useMemo(() => notifications.filter((n) => !n.read).length, [notifications]);

  const value: AppContextValue = {
    authUser,
    authReady,
    profile,
    isAdmin,
    isSubAdmin,
    subAdminRecord,
    allSubAdmins,
    canApprovePayments,
    canApproveWithdrawals,
    isStaffOrAdmin,
    adminUnlocked,
    adminAuthChecking,
    adminNeedsMasterSetup,
    adminEnvPasscodeActive,
    adminPortalOpen,
    exitAdminPortal,
    language,
    setLanguage,
    catalog,
    heroSlides,
    mlmLevels,
    rankRewards,
    genealogyNodes: genealogyNodes.length > 0 ? genealogyNodes : DEMO_GENEALOGY_SEED.map((n) => ({ ...n, createdAt: null, updatedAt: null })),
    orders,
    commissions,
    depositRequests,
    withdrawalRequests,
    notifications,
    unreadCount,
    monthlyReports,
    allMembers,
    allOrders,
    allDeposits,
    allWithdrawals,
    franchiseDistricts,
    franchiseLevels,
    franchiseInquiries,
    allFranchiseInquiries,
    systemConfig,
    joiningPackages: JOINING_PACKAGES,
    cart,
    cartCount,
    cartSubtotal,
    cartDirectCommission,
    pushPermission,
    toastMessage,
    clearToast,
    showToast,
    authModalOpen,
    authModalMode,
    authModalPrefillSponsor,
    openAuthModal,
    closeAuthModal,
    depositModalOpen,
    depositModalAmount,
    depositModalInitialTab,
    depositModalContextLabel,
    openPackageDepositModal,
    closePackageDepositModal,
    registerWithPortal,
    loginWithGooglePortal,
    logout,
    addToCart,
    activateStarterPackage,
    updateCartQuantity,
    clearCart,
    checkoutCart,
    submitManualOrder,
    requestDeposit,
    requestWithdrawal,
    placeDownlineMember,
    submitFranchiseInquiry,
    enablePushNotifications,
    markNotificationRead,
    markAllNotificationsRead,
    adminUpsertCatalogItem,
    adminToggleCatalogStock,
    adminDeleteCatalogItem,
    adminSetOrderStatus,
    adminUpsertHeroSlide,
    adminDeleteHeroSlide,
    adminSaveMlmLevels,
    adminUpsertRankReward,
    adminDeleteRankReward,
    adminUpsertFranchiseDistrict,
    adminDeleteFranchiseDistrict,
    adminResetFranchiseMapToDhanbad,
    adminSaveFranchiseLevels,
    adminReviewFranchiseInquiry,
    adminUpdateMemberRole,
    adminApprovePayout,
    adminReviewDeposit,
    adminReviewWithdrawal,
    adminUpdateSystemConfig,
    setupMasterAdminPassword,
    unlockAdminWithPassword,
    lockAdminSession,
    changeMasterAdminPassword,
    adminUpsertSubAdmin,
    adminToggleSubAdminActive,
    adminDeleteSubAdmin,
    incomingReferralCode,
    getReferralLink,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
