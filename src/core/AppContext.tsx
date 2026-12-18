import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, BOOTSTRAP_ADMIN_EMAIL, signInWithGoogle, signOutUser } from './firebase';
import {
  DEFAULT_CATALOG,
  DEFAULT_FRANCHISE_DISTRICTS,
  DEFAULT_FRANCHISE_LEVELS,
  DEFAULT_RANK_REWARDS,
  DEFAULT_SYSTEM_CONFIG,
  HERO_SLIDES,
  JOINING_PACKAGES,
  LOCKED_PACKAGE_IDS,
  TEN_LEVEL_MLM_CHART,
} from './seedData';
import {
  dispatchBrowserPushNotification,
  getBrowserPushPermission,
  requestBrowserPushPermission,
} from './notifications';
import { createPaymentIntent } from './paymentClient';
import {
  JOINT_CARE_PACKAGES,
  JOINT_CARE_PACKAGE_IDS,
  toJointCareCatalogItem,
  type JointCarePlanPackage,
} from './jointCarePackages';
import type {
  AdminMemberDetailsPayload,
  CartItem,
  CatalogItem,
  CommissionEntry,
  DepositPaymentMode,
  DepositPurchaseLock,
  DepositRequest,
  FranchiseDistrictSlot,
  FranchiseInquiry,
  FranchiseLevelTier,
  FranchisePayoutDetail,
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

export interface SessionUser {
  uid: string;
  email: string;
  displayName?: string;
  authProvider: 'firebase' | 'password';
}

export interface RegisteredPartnerSummary {
  uid: string;
  memberCode: string;
  displayName: string;
  phone: string;
  loginEmail: string;
  hasCustomEmail: boolean;
  sponsorCode: string;
  leg: string;
}

export interface WalletPartnerLookup {
  uid: string;
  memberCode: string;
  displayName: string;
  status: 'active' | 'pending' | 'suspended';
  rank: string;
  sponsorCode: string;
}

interface AppContextValue {
  authUser: SessionUser | null;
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
  updateMyEmail: (email: string) => Promise<UserProfile>;
  catalog: CatalogItem[];
  heroSlides: HeroSlide[];
  mlmLevels: MlmLevelTier[];
  rankRewards: RankReward[];
  genealogyNodes: GenealogyNode[];
  orders: OrderRecord[];
  commissions: CommissionEntry[];
  franchisePayoutDetails: FranchisePayoutDetail[];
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
  jointCarePackages: JointCarePlanPackage[];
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
  depositModalLockAmount: boolean;
  depositModalPurchaseLock: DepositPurchaseLock | null;
  depositModalInitialTab: 'deposit' | 'withdraw';
  depositModalContextLabel: string;
  openPackageDepositModal: (opts?: {
    amount?: number;
    lockAmount?: boolean;
    purchaseLock?: DepositPurchaseLock | null;
    tab?: 'deposit' | 'withdraw';
    contextLabel?: string;
  }) => void;
  closePackageDepositModal: () => void;
  registerWithPortal: (params: {
    displayName: string;
    phone?: string;
    sponsorCode?: string;
    includeStarterPackage?: boolean;
  }) => Promise<void>;
  registerWithPassword: (params: {
    displayName: string;
    phone: string;
    email?: string;
    password: string;
    sponsorCode?: string;
    includeStarterPackage?: boolean;
    staySignedOut?: boolean;
  }) => Promise<RegisteredPartnerSummary>;
  signupReceipt: {
    summary: RegisteredPartnerSummary;
    password: string;
    forTeamMember?: boolean;
  } | null;
  clearSignupReceipt: () => void;
  loginWithPassword: (identifier: string, password: string) => Promise<void>;
  loginWithGooglePortal: (sponsorCode?: string) => Promise<void>;
  loginAdminDirect: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  addToCart: (item: CatalogItem, appointmentDate?: string) => void;
  activateStarterPackage: () => void;
  selectJointCarePackageForCheckout: (pkg: JointCarePlanPackage) => void;
  buyJointCarePackageWithWallet: (pkg: JointCarePlanPackage) => Promise<OrderRecord>;
  submitJointCarePackageUtr: (params: {
    pkg: JointCarePlanPackage;
    paymentMode: DepositPaymentMode;
    utrNumber: string;
    senderNote?: string;
    proofImageUrl?: string;
  }) => Promise<OrderRecord>;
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
    purchaseLock?: DepositPurchaseLock;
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
  lookupPartnerForActivation: (query: string) => Promise<WalletPartnerLookup>;
  activateIdWithWallet: (params?: {
    partnerCode?: string;
    targetUid?: string;
  }) => Promise<{
    activatedMemberCode: string;
    activatedName: string;
    amount: number;
    gatewayRef: string;
  }>;
  placeDownlineMember: (params: {
    displayName: string;
    parentNodeId: string;
  }) => Promise<void>;
  submitFranchiseInquiry: (params: {
    applicantName: string;
    phone: string;
    stateCode: string;
    stateName: string;
    districtName: string;
    packageAmountInr: number;
    sponsorCode?: string;
    notes?: string;
  }) => Promise<void>;
  enablePushNotifications: () => Promise<void>;
  markNotificationRead: (notifId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  adminUpsertCatalogItem: (item: Omit<CatalogItem, 'createdAt' | 'updatedAt'>) => Promise<void>;
  adminToggleCatalogStock: (itemId: string, inStock: boolean) => Promise<void>;
  adminDeleteCatalogItem: (itemId: string) => Promise<void>;
  adminUpsertPackage: (
    pkg: Omit<JointCarePlanPackage, 'shortIncludes'> & { shortIncludes?: string },
  ) => Promise<void>;
  adminTogglePackageActive: (pkgId: string, active: boolean) => Promise<void>;
  adminDeletePackage: (pkgId: string) => Promise<void>;
  adminSetOrderStatus: (orderId: string, status: 'completed' | 'cancelled') => Promise<void>;
  adminUpsertHeroSlide: (slide: Omit<HeroSlide, 'updatedAt'>) => Promise<void>;
  adminDeleteHeroSlide: (slideId: string) => Promise<void>;
  adminSaveMlmLevels: (levels: Omit<MlmLevelTier, 'updatedAt'>[]) => Promise<void>;
  adminUpsertRankReward: (reward: Omit<RankReward, 'updatedAt'>) => Promise<void>;
  adminToggleRankRewardActive: (rankId: string, active: boolean) => Promise<void>;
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
  adminExportFranchiseInquiriesCsv: () => Promise<void>;
  adminUpdateMemberRole: (
    targetUid: string,
    role: UserRole,
    status: UserProfile['status'],
    rank?: MemberRank,
  ) => Promise<void>;
  adminFetchMemberDetails: (targetUid: string) => Promise<AdminMemberDetailsPayload>;
  adminResetMemberPassword: (targetUid: string, newPassword: string) => Promise<void>;
  adminUpdateMemberEmail: (targetUid: string, email: string) => Promise<UserProfile>;
  adminImpersonateMember: (targetUid: string) => Promise<void>;
  adminDeleteMember: (targetUid: string) => Promise<void>;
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
  refreshWorkspace: () => Promise<void>;
  refreshAdminDashboard: (
    explicitSessionToken?: string,
    opts?: { notifyOnError?: boolean },
  ) => Promise<boolean>;
  resolveSponsorLookup: (
    rawCode: string,
  ) => Promise<{ found: boolean; memberCode?: string; displayName?: string }>;
}

const AppContext = createContext<AppContextValue | null>(null);

export const PRIMARY_DOMAIN = 'sandhyaherbs.in';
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

export function parseSponsorInput(rawInput: string): string {
  const trimmed = (rawInput || '').trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed) || /[?&](?:ref|sponsor)=/i.test(trimmed)) {
    try {
      const normalizedUrl = /^https?:\/\//i.test(trimmed)
        ? trimmed
        : `https://sandhyaherbs.in/${trimmed.startsWith('?') ? trimmed : `?${trimmed}`}`;
      const parsed = new URL(normalizedUrl);
      const refVal = parsed.searchParams.get('ref') || parsed.searchParams.get('sponsor') || '';
      if (refVal.trim()) {
        return refVal.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 24);
      }
    } catch {
      const match = trimmed.match(/(?:ref|sponsor)=([a-zA-Z0-9_-]+)/i);
      if (match?.[1]) {
        return match[1].trim().toUpperCase().slice(0, 24);
      }
    }
  }
  return trimmed.toUpperCase();
}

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

interface PendingGoogleDraft {
  mode: 'signup' | 'signin';
  displayName?: string;
  phone?: string;
  sponsorCode?: string;
  includeStarterPackage?: boolean;
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authUser, setAuthUser] = useState<SessionUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [adminPortalOpen, setAdminPortalOpen] = useState<boolean>(() => checkIsAdminUrl());
  const [language, setLanguageState] = useState<LanguageCode>('en');

  const [catalog, setCatalog] = useState<CatalogItem[]>(DEFAULT_CATALOG);
  const [jointCarePackages, setJointCarePackages] = useState<JointCarePlanPackage[]>(JOINT_CARE_PACKAGES);
  const [heroSlides, setHeroSlides] = useState<HeroSlide[]>(HERO_SLIDES);
  const [mlmLevels, setMlmLevels] = useState<MlmLevelTier[]>(TEN_LEVEL_MLM_CHART);
  const [rankRewards, setRankRewards] = useState<RankReward[]>(DEFAULT_RANK_REWARDS);
  const [genealogyNodes, setGenealogyNodes] = useState<GenealogyNode[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [commissions, setCommissions] = useState<CommissionEntry[]>([]);
  const [franchisePayoutDetails, setFranchisePayoutDetails] = useState<FranchisePayoutDetail[]>([]);
  const [depositRequests, setDepositRequests] = useState<DepositRequest[]>([]);
  const [withdrawalRequests, setWithdrawalRequests] = useState<WithdrawalRequest[]>([]);
  const [notifications, setNotifications] = useState<NotificationAlert[]>([]);
  const [monthlyReports, setMonthlyReports] = useState<MonthlyReport[]>([]);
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
  const [adminRoleOverride, setAdminRoleOverride] = useState<'super_admin' | 'sub_admin' | null>(null);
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
  const [depositModalAmount, setDepositModalAmount] = useState<number>(1499);
  const [depositModalLockAmount, setDepositModalLockAmount] = useState<boolean>(false);
  const [depositModalPurchaseLock, setDepositModalPurchaseLock] = useState<DepositPurchaseLock | null>(null);
  const [depositModalInitialTab, setDepositModalInitialTab] = useState<'deposit' | 'withdraw'>('deposit');
  const [depositModalContextLabel, setDepositModalContextLabel] = useState<string>(
    'Package 1 — 1 kit only (₹1,499)',
  );
  const [signupReceipt, setSignupReceipt] = useState<{
    summary: RegisteredPartnerSummary;
    password: string;
    forTeamMember?: boolean;
  } | null>(null);

  // Store bearer tokens exclusively in React memory (never localStorage)
  const bearerTokenRef = useRef<string | null>(null);
  const firebaseUserRef = useRef<User | null>(null);
  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const bootstrapSeqRef = useRef<number>(0);
  const pendingGoogleDraftRef = useRef<PendingGoogleDraft | null>(null);
  const autoOpenedRefModalRef = useRef<boolean>(false);
  const languageRef = useRef(language);
  languageRef.current = language;
  const incomingReferralCodeRef = useRef(incomingReferralCode);
  incomingReferralCodeRef.current = incomingReferralCode;
  const jointCarePackagesRef = useRef(jointCarePackages);
  jointCarePackagesRef.current = jointCarePackages;
  const directRatePctRef = useRef(systemConfig.directRatePct);
  directRatePctRef.current = systemConfig.directRatePct;

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  const clearSignupReceipt = useCallback(() => {
    setSignupReceipt(null);
  }, []);

  const clearToast = useCallback(() => {
    setToastMessage(null);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 4200);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const getValidBearerToken = useCallback(async (): Promise<string | null> => {
    if (firebaseUserRef.current && authUser?.authProvider === 'firebase') {
      try {
        const fresh = await firebaseUserRef.current.getIdToken();
        bearerTokenRef.current = fresh;
        return fresh;
      } catch {
        return bearerTokenRef.current;
      }
    }
    return bearerTokenRef.current;
  }, [authUser?.authProvider]);

  const apiFetch = useCallback(
    async <T = unknown,>(
      url: string,
      options: {
        method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
        body?: unknown;
        requireAuthHeader?: boolean;
        adminToken?: string | null;
      } = {},
    ): Promise<T> => {
      const headers: Record<string, string> = {
        'X-Requested-With': 'XMLHttpRequest',
      };
      if (options.body !== undefined) {
        headers['Content-Type'] = 'application/json';
      }
      if (options.requireAuthHeader !== false) {
        const token = await getValidBearerToken();
        if (token) {
          headers.Authorization = `Bearer ${token}`;
        }
      }
      const admTok = options.adminToken !== undefined ? options.adminToken : adminSessionToken;
      if (admTok) {
        headers['X-Admin-Session'] = admTok;
      }

      const res = await fetch(url, {
        method: options.method || 'GET',
        credentials: 'include',
        cache: 'no-store',
        headers,
        body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
      });

      const data = (await res.json().catch(() => ({}))) as T & { error?: string };
      if (!res.ok) {
        const apiErr = new Error(data.error || `Request failed (${res.status}).`) as Error & {
          status?: number;
        };
        apiErr.status = res.status;
        throw apiErr;
      }
      return data;
    },
    [adminSessionToken, getValidBearerToken],
  );

  const refreshPublicBootstrap = useCallback(async () => {
    const seq = ++bootstrapSeqRef.current;
    try {
      const data = await apiFetch<{
        catalog?: CatalogItem[];
        jointCarePackages?: JointCarePlanPackage[];
        heroSlides?: HeroSlide[];
        mlmLevels?: MlmLevelTier[];
        rankRewards?: RankReward[];
        systemConfig?: SystemConfig | null;
        franchiseDistricts?: FranchiseDistrictSlot[];
        franchiseLevels?: FranchiseLevelTier[];
        genealogyNodes?: GenealogyNode[];
      }>('/api/public/bootstrap', { requireAuthHeader: false });

      if (seq !== bootstrapSeqRef.current) return;

      if (data.catalog && data.catalog.length > 0) setCatalog(data.catalog);
      if (data.jointCarePackages && data.jointCarePackages.length > 0) {
        setJointCarePackages(data.jointCarePackages);
      }
      if (data.heroSlides && data.heroSlides.length > 0) setHeroSlides(data.heroSlides);
      if (data.mlmLevels && data.mlmLevels.length > 0) setMlmLevels(data.mlmLevels);
      if (data.rankRewards && data.rankRewards.length > 0) setRankRewards(data.rankRewards);
      if (data.systemConfig) setSystemConfig(data.systemConfig);
      if (data.franchiseDistricts && data.franchiseDistricts.length > 0) {
        setFranchiseDistricts(data.franchiseDistricts);
      }
      if (data.franchiseLevels && data.franchiseLevels.length > 0) {
        setFranchiseLevels(data.franchiseLevels);
      }
      if (data.genealogyNodes && data.genealogyNodes.length > 0) {
        setGenealogyNodes(data.genealogyNodes);
      }
    } catch {
      // Keep fallback seed display if initial bootstrap retries
    }
  }, [apiFetch]);

  const refreshMemberState = useCallback(async () => {
    if (!bearerTokenRef.current) return;
    try {
      const data = await apiFetch<{
        profile: UserProfile;
        genealogyNodes: GenealogyNode[];
        orders: OrderRecord[];
        commissions: CommissionEntry[];
        franchisePayoutDetails?: FranchisePayoutDetail[];
        depositRequests: DepositRequest[];
        withdrawalRequests: WithdrawalRequest[];
        notifications: NotificationAlert[];
        monthlyReports: MonthlyReport[];
        franchiseInquiries: FranchiseInquiry[];
      }>('/api/me/state');

      if (data.profile) {
        setProfile(data.profile);
        if (data.profile.language) {
          setLanguageState(data.profile.language === 'hi' ? 'hi' : 'en');
        }
      }
      if (Array.isArray(data.genealogyNodes)) {
        setGenealogyNodes(data.genealogyNodes);
      }
      if (data.orders) setOrders(data.orders);
      if (data.commissions) setCommissions(data.commissions);
      if (Array.isArray(data.franchisePayoutDetails)) {
        setFranchisePayoutDetails(data.franchisePayoutDetails);
      }
      if (data.depositRequests) setDepositRequests(data.depositRequests);
      if (data.withdrawalRequests) setWithdrawalRequests(data.withdrawalRequests);
      if (data.monthlyReports && data.monthlyReports.length > 0) setMonthlyReports(data.monthlyReports);
      if (data.franchiseInquiries) setFranchiseInquiries(data.franchiseInquiries);
      if (data.notifications) {
        for (const n of data.notifications) {
          if (!seenNotifIdsRef.current.has(n.id) && seenNotifIdsRef.current.size > 0 && !n.read) {
            dispatchBrowserPushNotification(n.title, n.body);
          }
          seenNotifIdsRef.current.add(n.id);
        }
        setNotifications(data.notifications);
      }
    } catch {
      // Ignore transient network failures during background poll
    }
  }, [apiFetch]);

  const refreshAdminDashboard = useCallback(
    async (explicitSessionToken?: string, opts?: { notifyOnError?: boolean }): Promise<boolean> => {
      const tok = explicitSessionToken || adminSessionToken;
      if (!tok) {
        if (opts?.notifyOnError) {
          showToast('Admin session locked. Please unlock Admin Panel again.');
        }
        return false;
      }
      try {
        await getValidBearerToken();
        const data = await apiFetch<{
          allMembers: UserProfile[];
          allSubAdmins: SubAdminRecord[];
          allFranchiseInquiries: FranchiseInquiry[];
          allOrders: OrderRecord[];
          allDeposits: DepositRequest[];
          allWithdrawals: WithdrawalRequest[];
        }>('/api/admin/dashboard', { adminToken: tok });

        setAllMembers(data.allMembers || []);
        setAllSubAdmins(data.allSubAdmins || []);
        setAllFranchiseInquiries(data.allFranchiseInquiries || []);
        setAllOrders(data.allOrders || []);
        setAllDeposits(data.allDeposits || []);
        setAllWithdrawals(data.allWithdrawals || []);
        return true;
      } catch (err) {
        const status = (err as { status?: number })?.status;
        if (status === 401 || status === 403) {
          setAdminSessionToken(null);
          showToast('Admin session expired or switched. Please unlock Admin Panel again.');
        } else if (opts?.notifyOnError) {
          showToast(err instanceof Error ? err.message : 'Unable to refresh Admin requests.');
        }
        return false;
      }
    },
    [adminSessionToken, apiFetch, getValidBearerToken, showToast],
  );

  useEffect(() => {
    refreshPublicBootstrap();
  }, [refreshPublicBootstrap]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const hashLower = window.location.hash.toLowerCase();
      const params = new URLSearchParams(window.location.search);
      if (hashLower.startsWith('#/admin') || hashLower === '#admin' || params.get('portal') === 'admin') {
        const cleanUrl = new URL(window.location.href);
        if (hashLower.startsWith('#/admin') || hashLower === '#admin') cleanUrl.hash = '';
        if (cleanUrl.searchParams.get('portal') === 'admin') cleanUrl.searchParams.delete('portal');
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

  const restorePartnerSession = useCallback(async (): Promise<boolean> => {
    try {
      const data = await apiFetch<{
        authenticated: boolean;
        token?: string;
        user?: UserProfile;
        adminSessionToken?: string;
        adminRole?: 'super_admin' | 'sub_admin';
      }>('/api/auth/session', { requireAuthHeader: false });

      if (data.authenticated && data.token && data.user) {
        bearerTokenRef.current = data.token;
        setProfile(data.user);
        setAuthUser({
          uid: data.user.uid,
          email: data.user.email,
          displayName: data.user.displayName,
          authProvider: 'password',
        });
        if (data.adminSessionToken) {
          setAdminSessionToken(data.adminSessionToken);
        }
        if (data.adminRole) {
          setAdminRoleOverride(data.adminRole);
        }
        await refreshMemberState();
        return true;
      }
    } catch {
      // No active cookie session
    }
    return false;
  }, [apiFetch, refreshMemberState]);

  const refreshMemberStateRef = useRef(refreshMemberState);
  refreshMemberStateRef.current = refreshMemberState;
  const restorePartnerSessionRef = useRef(restorePartnerSession);
  restorePartnerSessionRef.current = restorePartnerSession;

  // Firebase Google Auth listener + HttpOnly cookie session restoration across page refreshes
  useEffect(() => {
    let active = true;
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      firebaseUserRef.current = fbUser;
      if (fbUser) {
        try {
          const idToken = await fbUser.getIdToken();
          bearerTokenRef.current = idToken;
          const draft = pendingGoogleDraftRef.current;
          const res = await fetch('/api/auth/google-session', {
            method: 'POST',
            credentials: 'include',
            headers: {
              'Content-Type': 'application/json',
              'X-Requested-With': 'XMLHttpRequest',
              Authorization: `Bearer ${idToken}`,
            },
            body: JSON.stringify({
              displayName: draft?.displayName || fbUser.displayName || undefined,
              phone: draft?.phone,
              sponsorCode: draft?.sponsorCode || incomingReferralCodeRef.current || undefined,
              language: languageRef.current,
            }),
          });
          if (res.ok && active) {
            const payload = (await res.json()) as {
              user: UserProfile;
              token?: string;
              adminSessionToken?: string;
              adminRole?: 'super_admin' | 'sub_admin';
            };
            setProfile(payload.user);
            setAuthUser({
              uid: fbUser.uid,
              email: fbUser.email || payload.user.email,
              displayName: payload.user.displayName,
              authProvider: 'firebase',
            });
            if (payload.adminSessionToken) {
              setAdminSessionToken(payload.adminSessionToken);
            }
            if (payload.adminRole) {
              setAdminRoleOverride(payload.adminRole);
            }
            await refreshMemberStateRef.current();
            setAuthModalOpen(false);
            if (draft?.mode === 'signup' && draft.includeStarterPackage !== false && payload.user.role !== 'admin') {
              const firstActivePkg =
                jointCarePackagesRef.current.find((p) => p.active !== false) || JOINT_CARE_PACKAGES[0];
              if (firstActivePkg) {
                const pkgItem = toJointCareCatalogItem(firstActivePkg, directRatePctRef.current);
                const pkgPrice = Math.round(firstActivePkg.priceInr);
                setCart((prev) =>
                  prev.some((c) => c.item.id === pkgItem.id)
                    ? prev
                    : [...prev, { item: pkgItem, quantity: 1 }],
                );
                setDepositModalAmount(pkgPrice);
                setDepositModalLockAmount(true);
                setDepositModalPurchaseLock({ type: 'catalog_item', itemId: firstActivePkg.id, quantity: 1 });
                setDepositModalInitialTab('deposit');
                setDepositModalContextLabel(`${firstActivePkg.name} — ${firstActivePkg.includes} (₹${pkgPrice.toLocaleString('en-IN')})`);
                setDepositModalOpen(true);
              }
            }
          }
          pendingGoogleDraftRef.current = null;
        } catch {
          // Ignore sync failure
        }
      } else if (!bearerTokenRef.current || !bearerTokenRef.current.startsWith('sh1.')) {
        const restored = await restorePartnerSessionRef.current();
        if (!restored && active) {
          bearerTokenRef.current = null;
          setAuthUser(null);
          setProfile(null);
          setSubAdminRecord(null);
          setAllSubAdmins([]);
          setAdminSessionToken(null);
          setAdminRoleOverride(null);
          setOrders([]);
          setCommissions([]);
          setFranchisePayoutDetails([]);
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
      }
      if (active) {
        setAuthReady(true);
      }
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  const refreshWorkspace = useCallback(async () => {
    await Promise.all([refreshMemberState(), refreshPublicBootstrap()]);
    if (adminPortalOpen && adminSessionToken) {
      await refreshAdminDashboard();
    }
  }, [adminPortalOpen, adminSessionToken, refreshAdminDashboard, refreshMemberState, refreshPublicBootstrap]);

  const resolveSponsorLookup = useCallback(
    async (
      rawCode: string,
    ): Promise<{ found: boolean; memberCode?: string; displayName?: string }> => {
      const parsed = parseSponsorInput(rawCode);
      if (!parsed) return { found: false };
      const compactParsed = parsed.replace(/-/g, '');
      const localMatch = genealogyNodes.find(
        (n) =>
          n.memberCode.toUpperCase() === parsed ||
          n.memberCode.toUpperCase().replace(/-/g, '') === compactParsed ||
          (!parsed.startsWith('KC-') && n.memberCode.toUpperCase() === `KC-${parsed}`),
      );
      if (localMatch) {
        return {
          found: true,
          memberCode: localMatch.memberCode,
          displayName: localMatch.displayName,
        };
      }
      try {
        const res = await apiFetch<{
          found: boolean;
          memberCode?: string;
          displayName?: string;
        }>(`/api/auth/resolve-sponsor?code=${encodeURIComponent(parsed)}`, {
          requireAuthHeader: false,
        });
        return res;
      } catch {
        return { found: false };
      }
    },
    [apiFetch, genealogyNodes],
  );

  // Periodic background sync + instant window focus/visibility sync when authenticated
  useEffect(() => {
    if (!authReady || !authUser) return;
    const syncAll = () => {
      refreshMemberState();
      refreshPublicBootstrap();
      if (adminPortalOpen && adminSessionToken) {
        refreshAdminDashboard();
      }
    };
    const pollMs = adminPortalOpen && adminSessionToken ? 8000 : 20000;
    const timer = window.setInterval(syncAll, pollMs);
    const onFocus = () => syncAll();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncAll();
      }
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [
    adminPortalOpen,
    adminSessionToken,
    authReady,
    authUser,
    refreshAdminDashboard,
    refreshMemberState,
    refreshPublicBootstrap,
  ]);

  // Auto-open referral signup modal when arriving via ?ref=CODE
  useEffect(() => {
    if (!authReady || authUser || adminPortalOpen) return;
    if (incomingReferralCode && !autoOpenedRefModalRef.current) {
      autoOpenedRefModalRef.current = true;
      setAuthModalPrefillSponsor(incomingReferralCode);
      setAuthModalMode('signup');
      setAuthModalOpen(true);
    }
  }, [authReady, authUser, adminPortalOpen, incomingReferralCode]);

  const isBootstrapAdmin = useMemo(
    () => Boolean(authUser?.email && authUser.email.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase()),
    [authUser?.email],
  );

  const isAdmin = useMemo(
    () => isBootstrapAdmin || profile?.role === 'admin' || adminRoleOverride === 'super_admin',
    [adminRoleOverride, isBootstrapAdmin, profile?.role],
  );

  const isSubAdmin = useMemo(
    () =>
      !isAdmin &&
      (adminRoleOverride === 'sub_admin' ||
        profile?.role === 'sub_admin' ||
        Boolean(
          subAdminRecord?.active &&
            (subAdminRecord.canApprovePayments || subAdminRecord.canApproveWithdrawals),
        )),
    [adminRoleOverride, isAdmin, profile?.role, subAdminRecord],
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

  // Check Admin authorization & lock status on Admin Portal URL
  useEffect(() => {
    if (!authReady || !authUser || !adminPortalOpen) {
      setAdminNeedsMasterSetup(false);
      setAdminEnvPasscodeActive(false);
      setAdminAuthChecking(false);
      return;
    }

    let cancelled = false;
    setAdminAuthChecking(true);
    (async () => {
      try {
        const data = await apiFetch<{
          authorized: boolean;
          role: 'super_admin' | 'sub_admin' | null;
          needsMasterSetup: boolean;
          envPasscodeActive: boolean;
          permissions: { canApprovePayments: boolean; canApproveWithdrawals: boolean };
        }>('/api/admin/auth-status');
        if (cancelled) return;
        setAdminRoleOverride(data.role);
        setAdminNeedsMasterSetup(Boolean(data.needsMasterSetup));
        setAdminEnvPasscodeActive(Boolean(data.envPasscodeActive));
        if (data.role === 'sub_admin' && profile) {
          setSubAdminRecord({
            uid: profile.uid,
            email: profile.email,
            displayName: profile.displayName,
            memberCode: profile.memberCode,
            canApprovePayments: data.permissions.canApprovePayments,
            canApproveWithdrawals: data.permissions.canApproveWithdrawals,
            active: true,
            passwordHash: '',
            grantedBy: 'admin',
          });
        }
      } catch {
        // ignore
      } finally {
        if (!cancelled) setAdminAuthChecking(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [adminPortalOpen, apiFetch, authReady, authUser, profile]);

  useEffect(() => {
    if (adminPortalOpen && adminUnlocked && authUser && (isAdmin || isSubAdmin)) {
      refreshAdminDashboard();
    }
  }, [adminPortalOpen, adminUnlocked, authUser, isAdmin, isSubAdmin, refreshAdminDashboard]);

  const setLanguage = useCallback(
    async (lang: LanguageCode) => {
      setLanguageState(lang);
      if (authUser) {
        try {
          await apiFetch('/api/me/preferences', {
            method: 'PATCH',
            body: { language: lang },
          });
        } catch {
          // keep local state
        }
      }
    },
    [apiFetch, authUser],
  );

  const updateMyEmail = useCallback(
    async (email: string): Promise<UserProfile> => {
      const res = await apiFetch<{
        ok: boolean;
        profile: UserProfile | null;
        token?: string;
      }>('/api/me/email', {
        method: 'PATCH',
        body: { email: email.trim().toLowerCase() },
      });
      if (!res.profile) {
        throw new Error('Unable to update email address.');
      }
      if (res.token) {
        bearerTokenRef.current = res.token;
      }
      setProfile(res.profile);
      setAuthUser((prev) =>
        prev
          ? {
              ...prev,
              email: res.profile!.email,
            }
          : prev,
      );
      showToast(`Email updated to ${res.profile.email}.`);
      return res.profile;
    },
    [apiFetch, showToast],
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
    (opts?: {
      amount?: number;
      lockAmount?: boolean;
      purchaseLock?: DepositPurchaseLock | null;
      tab?: 'deposit' | 'withdraw';
      contextLabel?: string;
    }) => {
      const firstActivePkg = jointCarePackages.find((p) => p.active !== false) || JOINT_CARE_PACKAGES[0];
      const fallbackAmount = Math.round(firstActivePkg?.priceInr || 1499);
      const nextAmount = opts?.amount && opts.amount > 0 ? Math.round(opts.amount) : fallbackAmount;
      const nextLock = Boolean(opts?.lockAmount || (opts?.purchaseLock && opts.purchaseLock.type !== 'custom'));
      const inferredPurchaseLock: DepositPurchaseLock | null =
        opts?.purchaseLock !== undefined
          ? opts.purchaseLock
          : nextLock && firstActivePkg
            ? { type: 'catalog_item', itemId: firstActivePkg.id, quantity: 1 }
            : null;
      setDepositModalAmount(nextAmount);
      setDepositModalLockAmount(nextLock);
      setDepositModalPurchaseLock(inferredPurchaseLock);
      setDepositModalInitialTab(opts?.tab || 'deposit');
      setDepositModalContextLabel(
        opts?.contextLabel ||
          (firstActivePkg
            ? `${firstActivePkg.name} — ${firstActivePkg.includes} (₹${fallbackAmount.toLocaleString('en-IN')})`
            : 'Active Joint Care Package'),
      );
      setDepositModalOpen(true);
    },
    [jointCarePackages],
  );

  const closePackageDepositModal = useCallback(() => {
    setDepositModalOpen(false);
  }, []);

  const registerWithPortal = useCallback(
    async ({
      displayName,
      phone,
      sponsorCode,
      includeStarterPackage = true,
    }: {
      displayName: string;
      phone?: string;
      sponsorCode?: string;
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
      pendingGoogleDraftRef.current = {
        mode: 'signup',
        displayName: cleanName,
        phone: cleanPhone,
        sponsorCode: cleanSponsor,
        includeStarterPackage,
      };
      await signInWithGoogle();
    },
    [incomingReferralCode],
  );

  const registerWithPassword = useCallback(
    async ({
      displayName,
      phone,
      email,
      password,
      sponsorCode,
      includeStarterPackage: _includeStarterPackage = false,
      staySignedOut = false,
    }: {
      displayName: string;
      phone: string;
      email?: string;
      password: string;
      sponsorCode?: string;
      includeStarterPackage?: boolean;
      staySignedOut?: boolean;
    }): Promise<RegisteredPartnerSummary> => {
      const cleanName = displayName.trim();
      if (cleanName.length < 2) {
        throw new Error('Please enter full name (at least 2 characters).');
      }
      const phoneDigits = phone.replace(/\D/g, '');
      if (phoneDigits.length < 10) {
        throw new Error('Please enter a valid 10-digit mobile / WhatsApp number.');
      }
      if (password.length < 6) {
        throw new Error('Password must be at least 6 characters long.');
      }
      const cleanEmail = (email || '').trim().toLowerCase();
      if (cleanEmail && !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(cleanEmail)) {
        throw new Error('Please enter a valid email address or leave email blank.');
      }

      const cleanSponsor = parseSponsorInput(
        sponsorCode?.trim() ||
          (authUser ? profile?.memberCode : '') ||
          incomingReferralCode ||
          '',
      );

      const data = await apiFetch<
        RegisteredPartnerSummary & { token?: string; user?: UserProfile }
      >('/api/auth/register-partner', {
        method: 'POST',
        body: {
          displayName: cleanName,
          phone: phoneDigits.slice(-10),
          email: cleanEmail,
          password,
          sponsorCode: cleanSponsor,
          language,
          staySignedOut: Boolean(staySignedOut),
        },
      });

      const summary: RegisteredPartnerSummary = {
        uid: data.uid,
        memberCode: data.memberCode,
        displayName: data.displayName || cleanName,
        phone: data.phone || phoneDigits.slice(-10),
        loginEmail: data.loginEmail,
        hasCustomEmail: Boolean(data.hasCustomEmail),
        sponsorCode: data.sponsorCode || '',
        leg: data.leg || 'direct',
      };

      await refreshPublicBootstrap();

      if (!staySignedOut && !authUser && data.token && data.user) {
        bearerTokenRef.current = data.token;
        setProfile(data.user);
        setAuthUser({
          uid: data.user.uid,
          email: data.user.email,
          displayName: data.user.displayName,
          authProvider: 'password',
        });
        await refreshMemberState();
        setAuthModalOpen(false);
        setSignupReceipt({
          summary,
          password,
          forTeamMember: false,
        });
        showToast(`Account saved permanently! Partner ID ${summary.memberCode}.`);
      } else {
        if (authUser) {
          await refreshMemberState();
        }
        setSignupReceipt({
          summary,
          password,
          forTeamMember: true,
        });
        showToast(
          summary.sponsorCode
            ? `Partner ${summary.displayName} (${summary.memberCode}) saved permanently under ${summary.sponsorCode}.`
            : `Partner ${summary.displayName} (${summary.memberCode}) saved permanently.`,
        );
      }

      return summary;
    },
    [apiFetch, authUser, incomingReferralCode, language, profile?.memberCode, refreshMemberState, refreshPublicBootstrap, showToast],
  );

  const loginWithPassword = useCallback(
    async (identifier: string, password: string) => {
      const cleanIdentifier = identifier.trim();
      if (!cleanIdentifier || !password) {
        throw new Error('Please enter your mobile number or email and password.');
      }
      const data = await apiFetch<{
        token: string;
        user: UserProfile;
      }>('/api/auth/password-login', {
        method: 'POST',
        requireAuthHeader: false,
        body: { identifier: cleanIdentifier, password },
      });

      bearerTokenRef.current = data.token;
      setProfile(data.user);
      setAuthUser({
        uid: data.user.uid,
        email: data.user.email,
        displayName: data.user.displayName,
        authProvider: 'password',
      });
      await Promise.all([refreshMemberState(), refreshPublicBootstrap()]);
      setAuthModalOpen(false);
      showToast(`Signed in as ${data.user.displayName} (${data.user.memberCode}).`);
    },
    [apiFetch, refreshMemberState, refreshPublicBootstrap, showToast],
  );

  const loginWithGooglePortal = useCallback(
    async (sponsorCode?: string) => {
      const cleanSponsor = sponsorCode?.trim() || incomingReferralCode || '';
      pendingGoogleDraftRef.current = {
        mode: 'signin',
        sponsorCode: cleanSponsor,
      };
      await signInWithGoogle();
      showToast('Signed in to Sandhya Herbs.');
    },
    [incomingReferralCode, showToast],
  );

  const loginAdminDirect = useCallback(
    async (email: string, password: string) => {
      const data = await apiFetch<{
        token: string;
        sessionToken: string;
        role: 'super_admin' | 'sub_admin';
        user: UserProfile;
      }>('/api/admin/direct-login', {
        method: 'POST',
        requireAuthHeader: false,
        body: { email, password },
      });
      bearerTokenRef.current = data.token;
      setAdminSessionToken(data.sessionToken);
      setAdminRoleOverride(data.role);
      setProfile(data.user);
      setAuthUser({
        uid: data.user.uid,
        email: data.user.email,
        displayName: data.user.displayName,
        authProvider: 'password',
      });
      await Promise.all([refreshMemberState(), refreshAdminDashboard(data.sessionToken)]);
      showToast(data.role === 'super_admin' ? 'Main Admin Console unlocked.' : 'Admin Console unlocked.');
    },
    [apiFetch, refreshAdminDashboard, refreshMemberState, showToast],
  );

  const getReferralLink = useCallback(
    (code?: string) => {
      const targetCode = code || profile?.memberCode || '';
      const suffix = targetCode ? `/?ref=${encodeURIComponent(targetCode)}` : '/';
      if (typeof window === 'undefined') return `${PRIMARY_SITE_URL}${suffix}`;
      const host = window.location.hostname.toLowerCase();
      if (host === `admin.${PRIMARY_DOMAIN}` || host.startsWith('admin.')) {
        return `${PRIMARY_SITE_URL}${suffix}`;
      }
      return `${window.location.origin}${suffix}`;
    },
    [profile?.memberCode],
  );

  const logout = useCallback(async () => {
    bearerTokenRef.current = null;
    setAdminSessionToken(null);
    setAdminRoleOverride(null);
    setAuthUser(null);
    setProfile(null);
    setSubAdminRecord(null);
    setAllSubAdmins([]);
    setOrders([]);
    setCommissions([]);
    setFranchisePayoutDetails([]);
    setDepositRequests([]);
    setWithdrawalRequests([]);
    setNotifications([]);
    setAllMembers([]);
    setAllOrders([]);
    setAllDeposits([]);
    setAllWithdrawals([]);
    setFranchiseInquiries([]);
    setAllFranchiseInquiries([]);
    setSignupReceipt(null);
    seenNotifIdsRef.current.clear();
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
        headers: { 'X-Requested-With': 'XMLHttpRequest' },
      });
    } catch {
      // Ignore network errors on logout cookie clear
    }
    try {
      await signOutUser();
    } catch {
      // ignore if signed in via password only
    }
    showToast('Signed out safely.');
  }, [showToast]);

  const addToCart = useCallback(
    (item: CatalogItem, appointmentDate?: string) => {
      if (LOCKED_PACKAGE_IDS.has(item.id) || item.id === 'pkg-1500-starter') {
        showToast('This package is currently deactivated by Admin.');
        return;
      }
      const isJointPackage = JOINT_CARE_PACKAGE_IDS.has(item.id) || item.id.startsWith('pkg-joint-');
      if (!isJointPackage && item.type === 'service') {
        showToast('Clinic slot booking is currently unavailable.');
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
    const firstActivePkg = jointCarePackages.find((p) => p.active !== false);
    if (!firstActivePkg) {
      showToast('No package is currently active. Please contact Admin.');
      return;
    }
    const pkgItem = toJointCareCatalogItem(firstActivePkg, systemConfig.directRatePct);
    const allPkgIds = new Set([...JOINT_CARE_PACKAGE_IDS, ...jointCarePackages.map((p) => p.id)]);
    setCart((prev) => {
      const filtered = prev.filter((c) => !allPkgIds.has(c.item.id));
      return [...filtered, { item: pkgItem, quantity: 1 }];
    });
    showToast(`${firstActivePkg.name} (₹${Math.round(firstActivePkg.priceInr).toLocaleString('en-IN')}) ready in checkout bag.`);
  }, [jointCarePackages, showToast, systemConfig.directRatePct]);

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
      appointmentDate,
    }: {
      paymentMethod: PaymentMethod;
      payerReference: string;
      appointmentDate?: string;
    }): Promise<OrderRecord> => {
      if (!authUser || !profile) throw new Error('Please sign in first to complete checkout.');
      if (cart.length === 0) throw new Error('Your checkout bag is empty.');
      if (cart.some((c) => LOCKED_PACKAGE_IDS.has(c.item.id) || c.item.id === 'pkg-1500-starter')) {
        throw new Error('Inactive package found in bag. Only Admin-active packages can be purchased.');
      }
      if (
        cart.some(
          (c) =>
            !JOINT_CARE_PACKAGE_IDS.has(c.item.id) &&
            !c.item.id.startsWith('pkg-joint-') &&
            c.item.type === 'service',
        )
      ) {
        throw new Error('Clinic slot booking is currently unavailable. Please remove clinic sessions from bag.');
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

      const token = await getValidBearerToken();
      const intent = await createPaymentIntent(authUser.uid, cart, token);
      const res = await apiFetch<{ order: OrderRecord }>('/api/orders/wallet-checkout', {
        method: 'POST',
        body: {
          intentId: intent.intentId,
          intentToken: intent.intentToken,
          appointmentDate,
        },
      });

      await refreshMemberState();
      setCart([]);
      showToast(`Order confirmed (${res.order.gatewayRef})`);
      return res.order;
    },
    [apiFetch, authUser, cart, cartSubtotal, getValidBearerToken, profile, refreshMemberState, showToast],
  );

  const selectJointCarePackageForCheckout = useCallback(
    (pkg: JointCarePlanPackage) => {
      if (!pkg.active) {
        showToast(`${pkg.name} is currently deactivated.`);
        return;
      }
      const catItem = toJointCareCatalogItem(pkg, systemConfig.directRatePct);
      const allPkgIds = new Set([...JOINT_CARE_PACKAGE_IDS, ...jointCarePackages.map((p) => p.id)]);
      setCart((prev) => {
        const withoutJointPkgs = prev.filter((c) => !allPkgIds.has(c.item.id));
        return [...withoutJointPkgs, { item: catItem, quantity: 1 }];
      });
      showToast(`${pkg.name} (₹${pkg.priceInr.toLocaleString('en-IN')}) ready in checkout.`);
    },
    [jointCarePackages, showToast, systemConfig.directRatePct],
  );

  const buyJointCarePackageWithWallet = useCallback(
    async (pkg: JointCarePlanPackage): Promise<OrderRecord> => {
      if (!pkg.active) {
        throw new Error(`${pkg.name} is currently deactivated by Admin.`);
      }
      if (!authUser || !profile) {
        throw new Error('Please sign in first to purchase this package.');
      }
      if (profile.walletBalance < pkg.priceInr) {
        throw new Error(
          `Insufficient wallet balance (Available: ₹${profile.walletBalance.toLocaleString('en-IN')}, Package: ₹${pkg.priceInr.toLocaleString('en-IN')}).`,
        );
      }
      const catItem = toJointCareCatalogItem(pkg, systemConfig.directRatePct);
      const token = await getValidBearerToken();
      const intent = await createPaymentIntent(authUser.uid, [{ item: catItem, quantity: 1 }], token);
      const res = await apiFetch<{ order: OrderRecord }>('/api/orders/wallet-checkout', {
        method: 'POST',
        body: {
          intentId: intent.intentId,
          intentToken: intent.intentToken,
        },
      });
      await Promise.all([refreshMemberState(), refreshPublicBootstrap()]);
      showToast(`${pkg.name} (${pkg.includes}) activated via Wallet · ${res.order.gatewayRef}`);
      return res.order;
    },
    [
      apiFetch,
      authUser,
      getValidBearerToken,
      profile,
      refreshMemberState,
      refreshPublicBootstrap,
      showToast,
      systemConfig.directRatePct,
    ],
  );

  const submitJointCarePackageUtr = useCallback(
    async ({
      pkg,
      paymentMode,
      utrNumber,
      senderNote,
      proofImageUrl,
    }: {
      pkg: JointCarePlanPackage;
      paymentMode: DepositPaymentMode;
      utrNumber: string;
      senderNote?: string;
      proofImageUrl?: string;
    }): Promise<OrderRecord> => {
      if (!pkg.active) {
        throw new Error(`${pkg.name} is currently deactivated by Admin.`);
      }
      if (!authUser || !profile) {
        throw new Error('Please sign in first to submit package deposit UTR.');
      }
      const catItem = toJointCareCatalogItem(pkg, systemConfig.directRatePct);
      const res = await apiFetch<{ order: OrderRecord; deposit?: DepositRequest }>('/api/orders/manual-utr', {
        method: 'POST',
        body: {
          items: [
            {
              id: catItem.id,
              title: catItem.title,
              price: catItem.price,
              directCommission: catItem.directCommission,
              quantity: 1,
              type: catItem.type,
            },
          ],
          paymentMode,
          utrNumber,
          senderNote: senderNote || `${pkg.name} Package Activation`,
          proofImageUrl,
        },
      });
      if (res.order) {
        setOrders((prev) => [res.order, ...prev.filter((o) => o.id !== res.order.id)]);
      }
      if (res.deposit) {
        const createdDep = res.deposit;
        setDepositRequests((prev) => [createdDep, ...prev.filter((d) => d.id !== createdDep.id)]);
      }
      await Promise.all([refreshMemberState(), refreshPublicBootstrap()]);
      showToast(
        `${pkg.name} order & UTR sent to Admin. Once approved, your Partner ID & package become Active!`,
      );
      return res.order;
    },
    [
      apiFetch,
      authUser,
      profile,
      refreshMemberState,
      refreshPublicBootstrap,
      showToast,
      systemConfig.directRatePct,
    ],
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
      if (!authUser || !profile) throw new Error('Please sign in first to submit your order & UTR.');
      if (cart.length === 0) throw new Error('Your checkout bag is empty.');
      if (
        cart.some(
          (c) =>
            !JOINT_CARE_PACKAGE_IDS.has(c.item.id) &&
            !c.item.id.startsWith('pkg-joint-') &&
            c.item.type === 'service',
        )
      ) {
        throw new Error('Clinic slot booking is currently unavailable. Please remove clinic sessions from bag.');
      }

      const res = await apiFetch<{ order: OrderRecord; deposit?: DepositRequest }>('/api/orders/manual-utr', {
        method: 'POST',
        body: {
          items: cart.map((entry) => ({
            id: entry.item.id,
            title: entry.item.title,
            price: entry.item.price,
            directCommission: entry.item.directCommission,
            quantity: entry.quantity,
            type: entry.item.type,
          })),
          paymentMode,
          utrNumber,
          senderNote,
          proofImageUrl,
          appointmentDate,
        },
      });

      if (res.order) {
        setOrders((prev) => [res.order, ...prev.filter((o) => o.id !== res.order.id)]);
      }
      if (res.deposit) {
        const createdDep = res.deposit;
        setDepositRequests((prev) => [createdDep, ...prev.filter((d) => d.id !== createdDep.id)]);
      }
      await refreshMemberState();
      setCart([]);
      showToast(`Order & UTR submitted to Admin for approval.`);
      return res.order;
    },
    [apiFetch, authUser, cart, profile, refreshMemberState, showToast],
  );

  const requestDeposit = useCallback(
    async (params: {
      amount: number;
      paymentMode: DepositPaymentMode;
      utrNumber: string;
      senderNote?: string;
      proofImageUrl?: string;
      purchaseLock?: DepositPurchaseLock;
    }) => {
      if (!authUser || !profile) throw new Error('Sign in required.');
      const res = await apiFetch<{ ok: boolean; deposit?: DepositRequest }>('/api/deposits', {
        method: 'POST',
        body: params,
      });
      if (res.deposit) {
        const createdDep = res.deposit;
        setDepositRequests((prev) => [createdDep, ...prev.filter((d) => d.id !== createdDep.id)]);
      }
      await refreshMemberState();
      showToast(`Deposit request ₹${Math.round(params.amount)} submitted (UTR: ${params.utrNumber.toUpperCase()}).`);
    },
    [apiFetch, authUser, profile, refreshMemberState, showToast],
  );

  const requestWithdrawal = useCallback(
    async (params: {
      amount: number;
      payoutMethod: 'upi' | 'bank';
      upiId?: string;
      accountHolder?: string;
      bankName?: string;
      accountNumber?: string;
      ifscCode?: string;
    }) => {
      if (!authUser || !profile) throw new Error('Sign in required.');
      if (profile.status !== 'active') {
        throw new Error(
          profile.status === 'suspended'
            ? 'Your partner account is suspended. Contact clinic support.'
            : 'Your Partner ID is Pending Activation. Please activate your own ID first before requesting a withdrawal.',
        );
      }
      await apiFetch('/api/withdrawals', { method: 'POST', body: params });
      await refreshMemberState();
      showToast(`Withdrawal request for ₹${Math.round(params.amount)} submitted.`);
    },
    [apiFetch, authUser, profile, refreshMemberState, showToast],
  );

  const lookupPartnerForActivation = useCallback(
    async (query: string): Promise<WalletPartnerLookup> => {
      if (!authUser) throw new Error('Sign in required.');
      const res = await apiFetch<{ partner: WalletPartnerLookup }>(
        `/api/wallet/lookup-partner?q=${encodeURIComponent(query.trim())}`,
      );
      return res.partner;
    },
    [apiFetch, authUser],
  );

  const activateIdWithWallet = useCallback(
    async (params?: { partnerCode?: string; targetUid?: string }) => {
      if (!authUser || !profile) throw new Error('Sign in required.');
      const res = await apiFetch<{
        ok: boolean;
        activatedUid: string;
        activatedMemberCode: string;
        activatedName: string;
        amount: number;
        gatewayRef: string;
      }>('/api/wallet/activate-id', {
        method: 'POST',
        body: params || {},
      });
      await Promise.all([refreshMemberState(), refreshPublicBootstrap()]);
      showToast(
        `${res.activatedName} (${res.activatedMemberCode}) ID Activated via Wallet · ₹${res.amount}`,
      );
      return res;
    },
    [apiFetch, authUser, profile, refreshMemberState, refreshPublicBootstrap, showToast],
  );

  const placeDownlineMember = useCallback(
    async (params: { displayName: string; parentNodeId: string }) => {
      if (!authUser || !profile) throw new Error('Sign in required.');
      const res = await apiFetch<{ memberCode: string; displayName: string }>('/api/genealogy/place', {
        method: 'POST',
        body: params,
      });
      await Promise.all([refreshMemberState(), refreshPublicBootstrap()]);
      showToast(`${res.displayName} (${res.memberCode}) added directly to your Unilevel team.`);
    },
    [apiFetch, authUser, profile, refreshMemberState, refreshPublicBootstrap, showToast],
  );

  const submitFranchiseInquiry = useCallback(
    async (params: {
      applicantName: string;
      phone: string;
      stateCode: string;
      stateName: string;
      districtName: string;
      packageAmountInr: number;
      sponsorCode?: string;
      notes?: string;
    }) => {
      if (!authUser) throw new Error('Please sign in first to submit your district franchise application.');
      await apiFetch('/api/franchise/inquiries', { method: 'POST', body: params });
      await refreshMemberState();
      showToast(
        `Franchise request (₹${params.packageAmountInr.toLocaleString('en-IN')}) submitted for ${params.districtName}, ${params.stateName}.`,
      );
    },
    [apiFetch, authUser, refreshMemberState, showToast],
  );

  const enablePushNotifications = useCallback(async () => {
    const perm = await requestBrowserPushPermission();
    setPushPermission(perm);
    if (authUser) {
      await apiFetch('/api/me/preferences', {
        method: 'PATCH',
        body: { pushEnabled: perm === 'granted' },
      }).catch(() => {});
    }
    showToast(perm === 'granted' ? 'Push notifications enabled.' : 'In-app activity alerts remain active.');
  }, [apiFetch, authUser, showToast]);

  const markNotificationRead = useCallback(
    async (notifId: string) => {
      await apiFetch(`/api/me/notifications/${encodeURIComponent(notifId)}/read`, { method: 'POST' });
      setNotifications((prev) => prev.map((n) => (n.id === notifId ? { ...n, read: true } : n)));
    },
    [apiFetch],
  );

  const markAllNotificationsRead = useCallback(async () => {
    await apiFetch('/api/me/notifications/read-all', { method: 'POST' });
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
  }, [apiFetch]);

  // Admin & Sub-Admin Controls
  const adminUpsertCatalogItem = useCallback(
    async (item: Omit<CatalogItem, 'createdAt' | 'updatedAt'>) => {
      await apiFetch('/api/admin/catalog', { method: 'PUT', body: item });
      await refreshPublicBootstrap();
      showToast(`${item.title} saved.`);
    },
    [apiFetch, refreshPublicBootstrap, showToast],
  );

  const adminToggleCatalogStock = useCallback(
    async (itemId: string, inStock: boolean) => {
      await apiFetch(`/api/admin/catalog/${encodeURIComponent(itemId)}/stock`, {
        method: 'PATCH',
        body: { inStock },
      });
      await refreshPublicBootstrap();
      showToast(`Catalog item marked as ${inStock ? 'Live on Sale' : 'Coming Soon (Locked)'}.`);
    },
    [apiFetch, refreshPublicBootstrap, showToast],
  );

  const adminDeleteCatalogItem = useCallback(
    async (itemId: string) => {
      await apiFetch(`/api/admin/catalog/${encodeURIComponent(itemId)}`, { method: 'DELETE' });
      await refreshPublicBootstrap();
      showToast('Catalog item deleted.');
    },
    [apiFetch, refreshPublicBootstrap, showToast],
  );

  const adminUpsertPackage = useCallback(
    async (pkg: Omit<JointCarePlanPackage, 'shortIncludes'> & { shortIncludes?: string }) => {
      await apiFetch('/api/admin/packages', { method: 'PUT', body: pkg });
      await refreshPublicBootstrap();
      showToast(`${pkg.name} (${pkg.active ? 'Active' : 'Deactivated'}) saved.`);
    },
    [apiFetch, refreshPublicBootstrap, showToast],
  );

  const adminTogglePackageActive = useCallback(
    async (pkgId: string, active: boolean) => {
      await apiFetch(`/api/admin/packages/${encodeURIComponent(pkgId)}/status`, {
        method: 'PATCH',
        body: { active },
      });
      await refreshPublicBootstrap();
      showToast(`Package marked as ${active ? 'Active' : 'Deactivated'}.`);
    },
    [apiFetch, refreshPublicBootstrap, showToast],
  );

  const adminDeletePackage = useCallback(
    async (pkgId: string) => {
      await apiFetch(`/api/admin/packages/${encodeURIComponent(pkgId)}`, { method: 'DELETE' });
      await refreshPublicBootstrap();
      showToast('Package deleted.');
    },
    [apiFetch, refreshPublicBootstrap, showToast],
  );

  const adminSetOrderStatus = useCallback(
    async (orderId: string, status: 'completed' | 'cancelled') => {
      await apiFetch(`/api/admin/orders/${encodeURIComponent(orderId)}/status`, {
        method: 'PATCH',
        body: { status },
      });
      await refreshAdminDashboard();
      showToast(`Order marked as ${status}.`);
    },
    [apiFetch, refreshAdminDashboard, showToast],
  );

  const adminUpsertHeroSlide = useCallback(
    async (slide: Omit<HeroSlide, 'updatedAt'>) => {
      await apiFetch('/api/admin/hero-slides', { method: 'PUT', body: slide });
      await refreshPublicBootstrap();
      showToast('Hero slide updated live.');
    },
    [apiFetch, refreshPublicBootstrap, showToast],
  );

  const adminDeleteHeroSlide = useCallback(
    async (slideId: string) => {
      await apiFetch(`/api/admin/hero-slides/${encodeURIComponent(slideId)}`, { method: 'DELETE' });
      await refreshPublicBootstrap();
      showToast('Hero slide removed.');
    },
    [apiFetch, refreshPublicBootstrap, showToast],
  );

  const adminSaveMlmLevels = useCallback(
    async (levels: Omit<MlmLevelTier, 'updatedAt'>[]) => {
      const res = await apiFetch<{
        ok: boolean;
        mlmLevels?: MlmLevelTier[];
        systemConfig?: SystemConfig;
      }>('/api/admin/mlm-levels', { method: 'PUT', body: { levels } });
      if (res.mlmLevels && res.mlmLevels.length > 0) {
        setMlmLevels(res.mlmLevels);
      }
      if (res.systemConfig) {
        setSystemConfig(res.systemConfig);
      }
      await refreshPublicBootstrap();
      showToast('10-level commission rates saved.');
    },
    [apiFetch, refreshPublicBootstrap, showToast],
  );

  const adminUpsertRankReward = useCallback(
    async (reward: Omit<RankReward, 'updatedAt'>) => {
      const res = await apiFetch<{ ok: boolean; rankRewards?: RankReward[] }>(
        '/api/admin/rank-rewards',
        { method: 'PUT', body: reward },
      );
      if (res.rankRewards && res.rankRewards.length > 0) {
        setRankRewards(res.rankRewards);
      }
      await refreshPublicBootstrap();
      showToast(`${reward.rankName} rank reward saved.`);
    },
    [apiFetch, refreshPublicBootstrap, showToast],
  );

  const adminToggleRankRewardActive = useCallback(
    async (rankId: string, active: boolean) => {
      const res = await apiFetch<{ ok: boolean; rankRewards?: RankReward[] }>(
        `/api/admin/rank-rewards/${encodeURIComponent(rankId)}/status`,
        { method: 'PATCH', body: { active } },
      );
      if (res.rankRewards && res.rankRewards.length > 0) {
        setRankRewards(res.rankRewards);
      }
      await refreshPublicBootstrap();
      showToast(`Rank ${active ? 'activated' : 'hidden'} on public plan.`);
    },
    [apiFetch, refreshPublicBootstrap, showToast],
  );

  const adminDeleteRankReward = useCallback(
    async (rankId: string) => {
      const res = await apiFetch<{ ok: boolean; rankRewards?: RankReward[] }>(
        `/api/admin/rank-rewards/${encodeURIComponent(rankId)}`,
        { method: 'DELETE' },
      );
      if (res.rankRewards && res.rankRewards.length > 0) {
        setRankRewards(res.rankRewards);
      }
      await refreshPublicBootstrap();
      showToast('Rank reward removed.');
    },
    [apiFetch, refreshPublicBootstrap, showToast],
  );

  const adminUpsertFranchiseDistrict = useCallback(
    async (district: Omit<FranchiseDistrictSlot, 'updatedAt'>) => {
      await apiFetch('/api/admin/franchise-districts', { method: 'PUT', body: district });
      await refreshPublicBootstrap();
      showToast(`${district.districtName} (${district.stateCode}) updated.`);
    },
    [apiFetch, refreshPublicBootstrap, showToast],
  );

  const adminDeleteFranchiseDistrict = useCallback(
    async (districtId: string) => {
      await apiFetch(`/api/admin/franchise-districts/${encodeURIComponent(districtId)}`, {
        method: 'DELETE',
      });
      await refreshPublicBootstrap();
      showToast('Franchise district removed.');
    },
    [apiFetch, refreshPublicBootstrap, showToast],
  );

  const adminResetFranchiseMapToDhanbad = useCallback(async () => {
    await apiFetch('/api/admin/franchise-districts/reset-dhanbad', { method: 'POST' });
    await refreshPublicBootstrap();
    showToast('Map reset: Only Dhanbad (Jharkhand) is marked Booked; all other districts are Vacant.');
  }, [apiFetch, refreshPublicBootstrap, showToast]);

  const adminSaveFranchiseLevels = useCallback(
    async (levels: Omit<FranchiseLevelTier, 'updatedAt'>[]) => {
      const res = await apiFetch<{ ok: boolean; franchiseLevels?: FranchiseLevelTier[] }>(
        '/api/admin/franchise-levels',
        { method: 'PUT', body: { levels } },
      );
      if (res.franchiseLevels && res.franchiseLevels.length > 0) {
        setFranchiseLevels(res.franchiseLevels);
      }
      await refreshPublicBootstrap();
      showToast('5-Level Franchise referral plan updated live.');
    },
    [apiFetch, refreshPublicBootstrap, showToast],
  );

  const adminReviewFranchiseInquiry = useCallback(
    async (inquiryId: string, decision: 'approved' | 'rejected', adminNote?: string) => {
      const res = await apiFetch<{
        districtName: string;
      }>(`/api/admin/franchise-inquiries/${encodeURIComponent(inquiryId)}/review`, {
        method: 'POST',
        body: { decision, adminNote },
      });
      await Promise.all([refreshAdminDashboard(), refreshMemberState()]);
      showToast(`Franchise query ${decision} for ${res.districtName}.`);
    },
    [apiFetch, refreshAdminDashboard, refreshMemberState, showToast],
  );

  const adminExportFranchiseInquiriesCsv = useCallback(async () => {
    const headers: Record<string, string> = {
      'X-Requested-With': 'XMLHttpRequest',
    };
    const token = await getValidBearerToken();
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
    if (adminSessionToken) {
      headers['X-Admin-Session'] = adminSessionToken;
    }

    const res = await fetch('/api/admin/franchise-inquiries/export-csv', {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
      headers,
    });
    if (!res.ok) {
      const errBody = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(errBody.error || `CSV download failed (${res.status}).`);
    }

    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `franchise-queries-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    showToast('Franchise queries CSV downloaded.');
  }, [adminSessionToken, getValidBearerToken, showToast]);

  const adminUpdateMemberRole = useCallback(
    async (targetUid: string, role: UserRole, status: UserProfile['status'], rank?: MemberRank) => {
      await apiFetch(`/api/admin/members/${encodeURIComponent(targetUid)}`, {
        method: 'PATCH',
        body: { role, status, rank },
      });
      await Promise.all([refreshAdminDashboard(), refreshPublicBootstrap()]);
      showToast('Member access & rank updated.');
    },
    [apiFetch, refreshAdminDashboard, refreshPublicBootstrap, showToast],
  );

  const adminFetchMemberDetails = useCallback(
    async (targetUid: string): Promise<AdminMemberDetailsPayload> => {
      return apiFetch<AdminMemberDetailsPayload>(
        `/api/admin/members/${encodeURIComponent(targetUid)}/details`,
      );
    },
    [apiFetch],
  );

  const adminResetMemberPassword = useCallback(
    async (targetUid: string, newPassword: string) => {
      const res = await apiFetch<{ ok: boolean; memberCode: string; displayName: string }>(
        `/api/admin/members/${encodeURIComponent(targetUid)}/reset-password`,
        {
          method: 'POST',
          body: { newPassword },
        },
      );
      showToast(`New login password set for ${res.displayName} (${res.memberCode}).`);
    },
    [apiFetch, showToast],
  );

  const adminUpdateMemberEmail = useCallback(
    async (targetUid: string, email: string): Promise<UserProfile> => {
      const res = await apiFetch<{ ok: boolean; member: UserProfile | null }>(
        `/api/admin/members/${encodeURIComponent(targetUid)}/email`,
        {
          method: 'PATCH',
          body: { email: email.trim().toLowerCase() },
        },
      );
      if (!res.member) {
        throw new Error('Unable to update member email.');
      }
      setAllMembers((prev) => prev.map((m) => (m.uid === res.member!.uid ? res.member! : m)));
      setAllSubAdmins((prev) =>
        prev.map((s) => (s.uid === res.member!.uid ? { ...s, email: res.member!.email } : s)),
      );
      if (profile?.uid === res.member.uid) {
        setProfile(res.member);
      }
      showToast(`Email updated for ${res.member.displayName} (${res.member.memberCode}).`);
      return res.member;
    },
    [apiFetch, profile?.uid, showToast],
  );

  const adminImpersonateMember = useCallback(
    async (targetUid: string) => {
      const data = await apiFetch<{ token: string; user: UserProfile }>(
        `/api/admin/members/${encodeURIComponent(targetUid)}/impersonate`,
        { method: 'POST' },
      );

      bearerTokenRef.current = data.token;
      setAdminSessionToken(null);
      setAdminRoleOverride(null);
      setSubAdminRecord(null);
      setAllMembers([]);
      setAllOrders([]);
      setAllDeposits([]);
      setAllWithdrawals([]);
      setAllSubAdmins([]);
      setAllFranchiseInquiries([]);
      seenNotifIdsRef.current.clear();

      setProfile(data.user);
      setAuthUser({
        uid: data.user.uid,
        email: data.user.email,
        displayName: data.user.displayName,
        authProvider: 'password',
      });

      if (typeof window !== 'undefined') {
        try {
          window.sessionStorage.setItem('sandhya_desktop_route', 'dashboard');
          window.sessionStorage.setItem('sandhya_mobile_tab', 'wallet');
        } catch {
          // ignore storage errors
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
      await Promise.all([refreshMemberState(), refreshPublicBootstrap()]);
      showToast(`Opened account: ${data.user.displayName} (${data.user.memberCode}).`);
    },
    [apiFetch, refreshMemberState, refreshPublicBootstrap, showToast],
  );

  const adminDeleteMember = useCallback(
    async (targetUid: string) => {
      const res = await apiFetch<{
        ok: boolean;
        deletedUid: string;
        memberCode: string;
        displayName: string;
      }>(`/api/admin/members/${encodeURIComponent(targetUid)}`, {
        method: 'DELETE',
      });
      await Promise.all([refreshAdminDashboard(), refreshPublicBootstrap()]);
      showToast(
        `User permanently deleted from database: ${res.displayName} (${res.memberCode}).`,
      );
    },
    [apiFetch, refreshAdminDashboard, refreshPublicBootstrap, showToast],
  );

  const adminApprovePayout = useCallback(
    async (commissionId: string) => {
      await apiFetch(`/api/admin/commissions/${encodeURIComponent(commissionId)}/approve`, {
        method: 'POST',
      });
      await refreshMemberState();
      showToast('Payout marked as settled.');
    },
    [apiFetch, refreshMemberState, showToast],
  );

  const adminReviewDeposit = useCallback(
    async (depositId: string, decision: 'approved' | 'rejected', adminNote?: string) => {
      const res = await apiFetch<{ amount: number; memberCode: string; isOrder: boolean }>(
        `/api/admin/deposits/${encodeURIComponent(depositId)}/review`,
        { method: 'POST', body: { decision, adminNote } },
      );
      await Promise.all([refreshAdminDashboard(), refreshMemberState(), refreshPublicBootstrap()]);
      showToast(
        decision === 'approved'
          ? res.isOrder
            ? `Order ₹${res.amount} approved & confirmed for ${res.memberCode}.`
            : `Deposit ₹${res.amount} approved & credited to ${res.memberCode}.`
          : `Request rejected (${res.memberCode}).`,
      );
    },
    [apiFetch, refreshAdminDashboard, refreshMemberState, refreshPublicBootstrap, showToast],
  );

  const adminReviewWithdrawal = useCallback(
    async (
      withdrawalId: string,
      decision: 'approved' | 'rejected',
      settlementRef?: string,
      adminNote?: string,
    ) => {
      const res = await apiFetch<{ amount: number; memberCode: string }>(
        `/api/admin/withdrawals/${encodeURIComponent(withdrawalId)}/review`,
        { method: 'POST', body: { decision, settlementRef, adminNote } },
      );
      await Promise.all([refreshAdminDashboard(), refreshMemberState()]);
      showToast(
        decision === 'approved'
          ? `Withdrawal ₹${res.amount} marked Paid for ${res.memberCode}.`
          : `Withdrawal ₹${res.amount} rejected & refunded to ${res.memberCode}.`,
      );
    },
    [apiFetch, refreshAdminDashboard, refreshMemberState, showToast],
  );

  const adminUpdateSystemConfig = useCallback(
    async (cfg: Omit<SystemConfig, 'id' | 'updatedBy' | 'updatedAt'>) => {
      const res = await apiFetch<{
        ok: boolean;
        systemConfig?: SystemConfig;
        mlmLevels?: MlmLevelTier[];
      }>('/api/admin/system-config', { method: 'PUT', body: cfg });
      bootstrapSeqRef.current += 1;
      if (res.systemConfig) {
        setSystemConfig(res.systemConfig);
      }
      if (res.mlmLevels && res.mlmLevels.length > 0) {
        setMlmLevels(res.mlmLevels);
      }
      await refreshPublicBootstrap();
      showToast('System & Wallet configuration saved.');
    },
    [apiFetch, refreshPublicBootstrap, showToast],
  );

  const setupMasterAdminPassword = useCallback(
    async (password: string) => {
      const res = await apiFetch<{ sessionToken: string }>('/api/admin/setup-master-password', {
        method: 'POST',
        body: { password },
      });
      setAdminSessionToken(res.sessionToken);
      setAdminNeedsMasterSetup(false);
      await refreshAdminDashboard(res.sessionToken);
      showToast('Main Admin password configured and Admin Panel unlocked.');
    },
    [apiFetch, refreshAdminDashboard, showToast],
  );

  const unlockAdminWithPassword = useCallback(
    async (password: string) => {
      const res = await apiFetch<{ sessionToken: string; role: 'super_admin' | 'sub_admin' }>(
        '/api/admin/verify-password',
        { method: 'POST', body: { password } },
      );
      setAdminSessionToken(res.sessionToken);
      await refreshAdminDashboard(res.sessionToken);
      showToast(res.role === 'super_admin' ? 'Main Admin Console unlocked.' : 'Admin Console unlocked.');
    },
    [apiFetch, refreshAdminDashboard, showToast],
  );

  const lockAdminSession = useCallback(() => {
    setAdminSessionToken(null);
    showToast('Admin Panel locked.');
  }, [showToast]);

  const changeMasterAdminPassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      const res = await apiFetch<{ sessionToken?: string }>('/api/admin/change-master-password', {
        method: 'POST',
        body: { currentPassword, newPassword },
      });
      if (res.sessionToken) setAdminSessionToken(res.sessionToken);
      showToast('Main Admin password updated.');
    },
    [apiFetch, showToast],
  );

  const adminUpsertSubAdmin = useCallback(
    async (params: {
      uid: string;
      email: string;
      displayName: string;
      memberCode: string;
      canApprovePayments: boolean;
      canApproveWithdrawals: boolean;
      active: boolean;
      password?: string;
    }) => {
      await apiFetch('/api/admin/subadmins', { method: 'PUT', body: params });
      await refreshAdminDashboard();
      showToast(`Sub-Admin ${params.displayName} (${params.memberCode}) saved.`);
    },
    [apiFetch, refreshAdminDashboard, showToast],
  );

  const adminToggleSubAdminActive = useCallback(
    async (subAdminUid: string, active: boolean) => {
      await apiFetch(`/api/admin/subadmins/${encodeURIComponent(subAdminUid)}/active`, {
        method: 'PATCH',
        body: { active },
      });
      await refreshAdminDashboard();
      showToast(active ? 'Sub-Admin activated.' : 'Sub-Admin paused.');
    },
    [apiFetch, refreshAdminDashboard, showToast],
  );

  const adminDeleteSubAdmin = useCallback(
    async (subAdminUid: string) => {
      await apiFetch(`/api/admin/subadmins/${encodeURIComponent(subAdminUid)}`, {
        method: 'DELETE',
      });
      await refreshAdminDashboard();
      showToast('Sub-Admin access revoked.');
    },
    [apiFetch, refreshAdminDashboard, showToast],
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
    updateMyEmail,
    catalog,
    heroSlides,
    mlmLevels,
    rankRewards,
    genealogyNodes,
    orders,
    commissions,
    franchisePayoutDetails,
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
    jointCarePackages,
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
    depositModalLockAmount,
    depositModalPurchaseLock,
    depositModalInitialTab,
    depositModalContextLabel,
    openPackageDepositModal,
    closePackageDepositModal,
    registerWithPortal,
    registerWithPassword,
    signupReceipt,
    clearSignupReceipt,
    loginWithPassword,
    loginWithGooglePortal,
    loginAdminDirect,
    logout,
    addToCart,
    activateStarterPackage,
    selectJointCarePackageForCheckout,
    buyJointCarePackageWithWallet,
    submitJointCarePackageUtr,
    updateCartQuantity,
    clearCart,
    checkoutCart,
    submitManualOrder,
    requestDeposit,
    requestWithdrawal,
    lookupPartnerForActivation,
    activateIdWithWallet,
    placeDownlineMember,
    submitFranchiseInquiry,
    enablePushNotifications,
    markNotificationRead,
    markAllNotificationsRead,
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
    adminUpsertFranchiseDistrict,
    adminDeleteFranchiseDistrict,
    adminResetFranchiseMapToDhanbad,
    adminSaveFranchiseLevels,
    adminReviewFranchiseInquiry,
    adminExportFranchiseInquiriesCsv,
    adminUpdateMemberRole,
    adminFetchMemberDetails,
    adminResetMemberPassword,
    adminUpdateMemberEmail,
    adminImpersonateMember,
    adminDeleteMember,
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
    refreshWorkspace,
    refreshAdminDashboard,
    resolveSponsorLookup,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
