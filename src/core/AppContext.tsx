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
  DEFAULT_MONTHLY_REPORTS,
  DEFAULT_RANK_REWARDS,
  DEFAULT_SYSTEM_CONFIG,
  DEMO_GENEALOGY_SEED,
  HERO_SLIDES,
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
  DeviceViewMode,
  GenealogyNode,
  HeroSlide,
  LanguageCode,
  MemberRank,
  MlmLevelTier,
  MonthlyReport,
  NotificationAlert,
  OrderRecord,
  PaymentMethod,
  RankReward,
  SystemConfig,
  UserProfile,
  UserRole,
} from './types';

interface AppContextValue {
  authUser: User | null;
  authReady: boolean;
  profile: UserProfile | null;
  isAdmin: boolean;
  isStaffOrAdmin: boolean;
  language: LanguageCode;
  setLanguage: (lang: LanguageCode) => void;
  deviceViewMode: DeviceViewMode;
  setDeviceViewMode: (mode: DeviceViewMode) => void;
  catalog: CatalogItem[];
  heroSlides: HeroSlide[];
  mlmLevels: MlmLevelTier[];
  rankRewards: RankReward[];
  genealogyNodes: GenealogyNode[];
  orders: OrderRecord[];
  commissions: CommissionEntry[];
  notifications: NotificationAlert[];
  unreadCount: number;
  monthlyReports: MonthlyReport[];
  allMembers: UserProfile[];
  allOrders: OrderRecord[];
  systemConfig: SystemConfig;
  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  cartDirectCommission: number;
  pushPermission: NotificationPermission | 'unsupported';
  toastMessage: string | null;
  clearToast: () => void;
  showToast: (msg: string) => void;
  loginWithGooglePortal: (sponsorCode?: string) => Promise<void>;
  logout: () => Promise<void>;
  addToCart: (item: CatalogItem, appointmentDate?: string) => void;
  updateCartQuantity: (itemId: string, delta: number) => void;
  clearCart: () => void;
  checkoutCart: (params: {
    paymentMethod: PaymentMethod;
    payerReference: string;
    appointmentDate?: string;
  }) => Promise<OrderRecord>;
  requestWithdrawal: (amount: number) => Promise<void>;
  placeDownlineMember: (params: {
    displayName: string;
    parentNodeId: string;
    leg: 'left' | 'right';
  }) => Promise<void>;
  enablePushNotifications: () => Promise<void>;
  markNotificationRead: (notifId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  adminUpsertCatalogItem: (item: Omit<CatalogItem, 'createdAt' | 'updatedAt'>) => Promise<void>;
  adminDeleteCatalogItem: (itemId: string) => Promise<void>;
  adminUpsertHeroSlide: (slide: Omit<HeroSlide, 'updatedAt'>) => Promise<void>;
  adminDeleteHeroSlide: (slideId: string) => Promise<void>;
  adminSaveMlmLevels: (levels: Omit<MlmLevelTier, 'updatedAt'>[]) => Promise<void>;
  adminUpsertRankReward: (reward: Omit<RankReward, 'updatedAt'>) => Promise<void>;
  adminDeleteRankReward: (rankId: string) => Promise<void>;
  adminUpdateMemberRole: (
    targetUid: string,
    role: UserRole,
    status: UserProfile['status'],
    rank?: MemberRank,
  ) => Promise<void>;
  adminApprovePayout: (commissionId: string) => Promise<void>;
  adminUpdateSystemConfig: (cfg: Omit<SystemConfig, 'id' | 'updatedBy' | 'updatedAt'>) => Promise<void>;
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

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [language, setLanguageState] = useState<LanguageCode>('en');
  const [deviceViewMode, setDeviceViewMode] = useState<DeviceViewMode>('auto');

  const [catalog, setCatalog] = useState<CatalogItem[]>(DEFAULT_CATALOG);
  const [heroSlides, setHeroSlides] = useState<HeroSlide[]>(HERO_SLIDES);
  const [mlmLevels, setMlmLevels] = useState<MlmLevelTier[]>(TEN_LEVEL_MLM_CHART);
  const [rankRewards, setRankRewards] = useState<RankReward[]>(DEFAULT_RANK_REWARDS);
  const [genealogyNodes, setGenealogyNodes] = useState<GenealogyNode[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [commissions, setCommissions] = useState<CommissionEntry[]>([]);
  const [notifications, setNotifications] = useState<NotificationAlert[]>([]);
  const [monthlyReports, setMonthlyReports] = useState<MonthlyReport[]>(
    DEFAULT_MONTHLY_REPORTS.map((r) => ({ ...r, updatedAt: null })),
  );
  const [allMembers, setAllMembers] = useState<UserProfile[]>([]);
  const [allOrders, setAllOrders] = useState<OrderRecord[]>([]);
  const [systemConfig, setSystemConfig] = useState<SystemConfig>({
    ...DEFAULT_SYSTEM_CONFIG,
    updatedAt: null,
  });

  const [cart, setCart] = useState<CartItem[]>([]);
  const [pushPermission, setPushPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    getBrowserPushPermission(),
  );
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [incomingReferralCode] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    const raw = new URLSearchParams(window.location.search).get('ref') || '';
    return raw.trim().toUpperCase();
  });
  const seenNotifIdsRef = useRef<Set<string>>(new Set());
  const pendingSponsorCodeRef = useRef<string>(incomingReferralCode);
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

    return () => {
      unsubCatalog();
      unsubSlides();
      unsubLevels();
      unsubRanks();
      unsubConfig();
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

  const isStaffOrAdmin = useMemo(
    () => isAdmin || profile?.role === 'therapist',
    [isAdmin, profile?.role],
  );

  // Seed baseline Firestore data when bootstrap admin signs in
  const ensureAdminBaselineSeed = useCallback(async (uid: string, email: string) => {
    try {
      const catSnap = await getDocs(query(collection(db, 'catalog'), where('price', '>', 0), limit(1)));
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
      }

      const slidesSnap = await getDocs(query(collection(db, 'heroSlides'), where('order', '>=', 0), limit(1)));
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

      if (!existingSnap.exists()) {
        const code = makeMemberCode(user.uid);
        const sponsorInput = pendingSponsorCodeRef.current.trim().toUpperCase();
        let sponsorUid = 'kc-root-director';
        let sponsorCode = sponsorInput || 'KC-1001';
        let placementLeg: 'left' | 'right' = Math.random() > 0.5 ? 'left' : 'right';

        if (sponsorInput) {
          try {
            const spSnap = await getDocs(
              query(collection(db, 'genealogyNodes'), where('memberCode', '==', sponsorInput), limit(1)),
            );
            if (!spSnap.empty) {
              sponsorUid = spSnap.docs[0].id;
            }
          } catch {
            // Fallback to root director
          }
        }

        const newProfile = {
          uid: user.uid,
          email: user.email || 'member@sandhyaherbs.app',
          displayName: user.displayName || 'Wellness Partner',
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

        const batch = writeBatch(db);
        batch.set(userRef, newProfile);
        batch.set(doc(db, 'genealogyNodes', user.uid), {
          uid: user.uid,
          memberCode: code,
          displayName: newProfile.displayName,
          rank: newProfile.rank,
          sponsorUid,
          parentNodeId: isRootAdmin ? '' : sponsorUid,
          leg: isRootAdmin ? 'root' : placementLeg,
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
          body: `Your partner ID ${code} is active. Book clinic sessions or share your referral code to earn direct ₹ commissions.`,
          category: 'system',
          read: false,
          createdAt: serverTimestamp(),
        });

        try {
          await batch.commit();
        } catch (err) {
          handleFirestoreError(err, OperationType.WRITE, `users/${user.uid}`);
        }
      }
    },
    [ensureAdminBaselineSeed, language],
  );

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setAuthUser(user);
      if (user) {
        await ensureUserProvisioned(user);
      } else {
        setProfile(null);
        setOrders([]);
        setCommissions([]);
        setNotifications([]);
        setAllMembers([]);
        setAllOrders([]);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, [ensureUserProvisioned]);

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
          if (normalized.language) setLanguageState(normalized.language);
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

    return () => {
      unsubProfile();
      unsubTree();
      unsubOrders();
      unsubCommissions();
      unsubNotifs();
      unsubReports();
    };
  }, [authReady, authUser]);

  // Admin-only real-time collections (Bootstrap Admin lists all users & orders)
  useEffect(() => {
    if (!authReady || !authUser || !isBootstrapAdmin) return;

    const unsubAllUsers = onSnapshot(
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
    );

    const unsubAllOrders = onSnapshot(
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
    );

    return () => {
      unsubAllUsers();
      unsubAllOrders();
    };
  }, [authReady, authUser, isBootstrapAdmin]);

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

  const loginWithGooglePortal = useCallback(
    async (sponsorCode?: string) => {
      pendingSponsorCodeRef.current = sponsorCode?.trim() || incomingReferralCode || '';
      await signInWithGoogle();
      showToast('Signed in to Sandhya Herbs.');
    },
    [incomingReferralCode, showToast],
  );

  const getReferralLink = useCallback(
    (code?: string) => {
      const targetCode = code || profile?.memberCode || 'KC-1001';
      if (typeof window === 'undefined') return `https://sandhyaherbs.app/?ref=${targetCode}`;
      return `${window.location.origin}/?ref=${encodeURIComponent(targetCode)}`;
    },
    [profile?.memberCode],
  );

  const logout = useCallback(async () => {
    await signOutUser();
    seenNotifIdsRef.current.clear();
    showToast('Signed out safely.');
  }, [showToast]);

  const addToCart = useCallback(
    (item: CatalogItem, appointmentDate?: string) => {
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

      const batch = writeBatch(db);
      batch.set(doc(db, 'orders', orderId), orderPayload);

      // Update buyer's personal sales & clinic cashback
      batch.update(doc(db, 'users', authUser.uid), {
        personalSales: (profile.personalSales || 0) + verified.subtotal,
        walletBalance: profile.walletBalance + cashbackAmt,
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
    [authUser, cart, genealogyNodes, monthlyReports, profile, showToast, systemConfig],
  );

  const requestWithdrawal = useCallback(
    async (amount: number) => {
      if (!authUser || !profile) throw new Error('Sign in required.');
      if (!Number.isFinite(amount) || amount < systemConfig.minPayoutAmount) {
        throw new Error(`Minimum withdrawal is ₹${systemConfig.minPayoutAmount}.`);
      }
      if (amount > profile.walletBalance) {
        throw new Error('Insufficient wallet balance.');
      }

      const commId = `com-wd-${Date.now()}`;
      const notifId = `notif-wd-${Date.now()}`;
      const monthKey = makeCurrentMonthKey();

      const batch = writeBatch(db);
      batch.update(doc(db, 'users', authUser.uid), {
        walletBalance: profile.walletBalance - amount,
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'commissions', commId), {
        id: commId,
        userId: authUser.uid,
        sourceMemberCode: profile.memberCode,
        type: 'withdrawal',
        amount,
        description: `Payout withdrawal request by ${profile.memberCode}`,
        status: 'pending_payout',
        monthKey,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'notifications', notifId), {
        id: notifId,
        userId: authUser.uid,
        title: 'Payout Request Submitted',
        body: `₹${amount} withdrawal queued for admin settlement.`,
        category: 'commission',
        read: false,
        createdAt: serverTimestamp(),
      });

      try {
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `commissions/${commId}`);
      }
      showToast(`Payout request for ₹${amount} submitted.`);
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

  const adminUpdateSystemConfig = useCallback(
    async (cfg: Omit<SystemConfig, 'id' | 'updatedBy' | 'updatedAt'>) => {
      if (!isAdmin || !authUser) throw new Error('Admin privileges required.');
      try {
        await setDoc(doc(db, 'systemConfig', 'default'), {
          id: 'default',
          ...cfg,
          updatedBy: authUser.uid,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'systemConfig/default');
      }
      showToast('Commission configuration saved.');
    },
    [authUser, isAdmin, showToast],
  );

  const unreadCount = useMemo(() => notifications.filter((n) => !n.read).length, [notifications]);

  const value: AppContextValue = {
    authUser,
    authReady,
    profile,
    isAdmin,
    isStaffOrAdmin,
    language,
    setLanguage,
    deviceViewMode,
    setDeviceViewMode,
    catalog,
    heroSlides,
    mlmLevels,
    rankRewards,
    genealogyNodes: genealogyNodes.length > 0 ? genealogyNodes : DEMO_GENEALOGY_SEED.map((n) => ({ ...n, createdAt: null, updatedAt: null })),
    orders,
    commissions,
    notifications,
    unreadCount,
    monthlyReports,
    allMembers,
    allOrders,
    systemConfig,
    cart,
    cartCount,
    cartSubtotal,
    cartDirectCommission,
    pushPermission,
    toastMessage,
    clearToast,
    showToast,
    loginWithGooglePortal,
    logout,
    addToCart,
    updateCartQuantity,
    clearCart,
    checkoutCart,
    requestWithdrawal,
    placeDownlineMember,
    enablePushNotifications,
    markNotificationRead,
    markAllNotificationsRead,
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
