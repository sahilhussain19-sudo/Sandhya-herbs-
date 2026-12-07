import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  GitBranch,
  Home,
  LayoutGrid,
  LogOut,
  Menu,
  Search,
  ShoppingCart,
  User,
  X,
} from 'lucide-react';
import { SandhyaBrandLockup, SandhyaBrandMark } from '../components/SandhyaLogo';
import { useApp } from '../core/AppContext';
import { LANGUAGE_LABELS, SUPPORTED_LANGUAGES, t } from '../core/i18n';
import { MobileDashboardApp } from './MobileDashboardApp';
import { MobileFranchiseApp } from './MobileFranchiseApp';
import { MobileGenealogyApp } from './MobileGenealogyApp';
import { MobileHomeApp, type MobileTab } from './MobileHomeApp';
import { MobileMlmPlanApp } from './MobileMlmPlanApp';
import { MobileCheckoutSheet, MobileNotificationsSheet } from './MobileSheets';
import { MobileShopApp } from './MobileShopApp';

const MOBILE_TAB_STORAGE_KEY = 'sandhya_mobile_tab';
const VALID_MOBILE_TABS: MobileTab[] = ['home', 'services', 'shop', 'tree', 'wallet', 'plan', 'franchise'];

function readInitialMobileTab(): MobileTab {
  if (typeof window === 'undefined') return 'home';
  try {
    const saved = window.sessionStorage.getItem(MOBILE_TAB_STORAGE_KEY) as MobileTab | null;
    if (saved && VALID_MOBILE_TABS.includes(saved)) {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return 'home';
}

export const MobileAppShell: React.FC = () => {
  const {
    authUser,
    authReady,
    profile,
    openAuthModal,
    language,
    setLanguage,
    cartCount,
    unreadCount,
    logout,
  } = useApp();

  const [tab, setTab] = useState<MobileTab>(() => readInitialMobileTab());
  const [cartOpen, setCartOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchSignal, setSearchSignal] = useState(0);
  const prevAuthUidRef = useRef<string | null>(authUser?.uid || null);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(MOBILE_TAB_STORAGE_KEY, tab);
    } catch {
      // ignore storage errors
    }
  }, [tab]);

  useEffect(() => {
    if (!authReady) return;
    const nextUid = authUser?.uid || null;
    if (!nextUid && prevAuthUidRef.current) {
      setTab('home');
    }
    prevAuthUidRef.current = nextUid;
  }, [authReady, authUser]);

  const openSearch = () => {
    setTab('shop');
    setSearchSignal((s) => s + 1);
  };

  const tabTitle: Record<MobileTab, string> = {
    home: t(language, 'brand'),
    services: 'Physiotherapy Services',
    shop: 'Wellness Store',
    tree: t(language, 'navNetwork'),
    wallet: 'Member Account',
    plan: t(language, 'navMlmPlan'),
    franchise: `${t(language, 'navFranchise')} Portal`,
  };

  return (
    <div className="min-h-screen bg-[#FAFBF8] text-[#111827]">
      {/* Compact 56px Mobile Top App Bar matching Reference Brand Banner */}
      <header className="sticky top-0 z-30 flex h-[56px] items-center justify-between border-b border-[#346444] bg-sandhya-banner px-2 text-[#DCE7DD] shadow-xs pt-safe">
        <div className="flex items-center gap-1 min-w-0">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open menu"
            className="flex h-11 w-10 shrink-0 items-center justify-center rounded-xl text-[#DCE7DD] active:bg-white/10"
          >
            <Menu className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={() => setTab('home')}
            className="flex items-center gap-2 min-w-0 text-left"
          >
            {tab === 'home' ? (
              <SandhyaBrandLockup compact />
            ) : (
              <>
                <SandhyaBrandMark className="h-8 w-8 shrink-0" />
                <p className="truncate font-brand text-sm font-black text-[#D8A473]">
                  {tabTitle[tab]}
                </p>
              </>
            )}
          </button>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={openSearch}
            aria-label="Search treatments and products"
            className="flex h-11 w-8 items-center justify-center rounded-xl text-[#DCE7DD] active:bg-white/10"
          >
            <Search className="h-[18px] w-[18px]" />
          </button>

          <button
            type="button"
            onClick={() => setNotifOpen(true)}
            aria-label="Activity alerts"
            className="relative flex h-11 w-9 items-center justify-center rounded-xl text-[#DCE7DD] active:bg-white/10"
          >
            <Bell className="h-[19px] w-[19px]" />
            {unreadCount > 0 && (
              <span className="absolute right-1 top-2 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#D8A473] px-1 font-mono text-[9px] font-bold text-[#173420]">
                {unreadCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setCartOpen(true)}
            aria-label="Checkout bag"
            className="relative flex h-11 w-9 items-center justify-center rounded-xl text-[#DCE7DD] active:bg-white/10"
          >
            <ShoppingCart className="h-[19px] w-[19px]" />
            <span className="absolute right-0.5 top-2 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#DC2626] px-1 font-mono text-[9px] font-bold text-white">
              {cartCount}
            </span>
          </button>
        </div>
      </header>

      {/* Scrollable App Body */}
      <main className="pb-16">
        {tab === 'home' && (
          <MobileHomeApp onSelectTab={setTab} onOpenCart={() => setCartOpen(true)} />
        )}
        {tab === 'services' && (
          <MobileShopApp
            onOpenCart={() => setCartOpen(true)}
            initialFilter="service"
            searchSignal={searchSignal}
          />
        )}
        {tab === 'shop' && (
          <MobileShopApp
            onOpenCart={() => setCartOpen(true)}
            initialFilter="product"
            searchSignal={searchSignal}
          />
        )}
        {tab === 'tree' && <MobileGenealogyApp />}
        {tab === 'wallet' && (
          <MobileDashboardApp
            onOpenMlmPlan={() => setTab('plan')}
            onOpenTree={() => setTab('tree')}
            onOpenFranchise={() => setTab('franchise')}
            onOpenCart={() => setCartOpen(true)}
            onOpenShop={() => setTab('shop')}
          />
        )}
        {tab === 'plan' && (
          <MobileMlmPlanApp
            onBackToAccount={() => setTab('wallet')}
            onOpenCart={() => setCartOpen(true)}
          />
        )}
        {tab === 'franchise' && <MobileFranchiseApp onBackHome={() => setTab('home')} />}
      </main>

      {/* Fixed Bottom Thumb-Zone Tab Bar (60px Deep Forest Green matching Reference) */}
      <nav
        aria-label="Mobile App Navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#145A1A] bg-[#0A3D12] pb-safe"
      >
        <div className="grid h-[60px] grid-cols-5 items-center">
          <button
            type="button"
            onClick={() => setTab('home')}
            className={`flex min-h-[44px] flex-col items-center justify-center ${
              tab === 'home' ? 'text-[#FACC15]' : 'text-[#ECFDF5]'
            }`}
          >
            <Home className="h-5 w-5" />
            <span className="mt-1 text-[10px] font-semibold tracking-tight">Home</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('services')}
            className={`flex min-h-[44px] flex-col items-center justify-center ${
              tab === 'services' ? 'text-[#FACC15]' : 'text-[#ECFDF5]'
            }`}
          >
            <LayoutGrid className="h-5 w-5" />
            <span className="mt-1 text-[10px] font-semibold tracking-tight">Services</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('shop')}
            className={`flex min-h-[44px] flex-col items-center justify-center ${
              tab === 'shop' ? 'text-[#FACC15]' : 'text-[#ECFDF5]'
            }`}
          >
            <ShoppingCart className="h-5 w-5" />
            <span className="mt-1 text-[10px] font-semibold tracking-tight">Shop</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('tree')}
            className={`flex min-h-[44px] flex-col items-center justify-center ${
              tab === 'tree' ? 'text-[#FACC15]' : 'text-[#ECFDF5]'
            }`}
          >
            <GitBranch className="h-5 w-5" />
            <span className="mt-1 text-[10px] font-semibold tracking-tight">Tree</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('wallet')}
            className={`flex min-h-[44px] flex-col items-center justify-center ${
              tab === 'wallet' || tab === 'plan' ? 'text-[#FACC15]' : 'text-[#ECFDF5]'
            }`}
          >
            <User className="h-5 w-5" />
            <span className="mt-1 text-[10px] font-semibold tracking-tight">Account</span>
          </button>
        </div>
      </nav>

      {/* Navigation Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex bg-[#071F10]/55 backdrop-blur-xs">
          <div className="flex h-full w-72 flex-col justify-between border-r border-[#DCE5D5] bg-[#FCFDFA]">
            <div>
              <div className="flex items-center justify-between border-b border-[#346444] bg-sandhya-banner px-4 py-4">
                <SandhyaBrandLockup compact />
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close menu"
                  className="flex h-10 w-10 items-center justify-center rounded-xl text-[#DCE7DD] hover:bg-white/10"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="px-5 pb-5">

              {!authUser ? (
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      openAuthModal('signup');
                    }}
                    className="h-10 rounded-xl bg-[#145A1A] text-xs font-bold text-white"
                  >
                    {t(language, 'signUp')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      openAuthModal('signin');
                    }}
                    className="h-10 rounded-xl border border-[#C7D7C0] bg-[#F7FAF3] text-xs font-bold text-[#145A1A]"
                  >
                    {t(language, 'signIn')}
                  </button>
                </div>
              ) : (
                profile && (
                  <div className="mt-3 rounded-xl border border-[#DCE5D5] bg-[#F4F7F0] px-3 py-2 text-xs">
                    <p className="font-bold text-[#111827]">{profile.displayName}</p>
                    <p className="font-mono text-[11px] text-[#145A1A]">{profile.memberCode}</p>
                  </div>
                )
              )}

              <div className="mt-4 space-y-1">
                {(
                  [
                    { id: 'home', label: 'Home' },
                    { id: 'franchise', label: `⭐ ${t(language, 'navFranchise')} (5-Level & Map)` },
                    { id: 'services', label: 'Physiotherapy Services' },
                    { id: 'shop', label: 'Wellness Store' },
                    { id: 'tree', label: t(language, 'navNetwork') },
                    { id: 'wallet', label: 'Member Account & Wallet' },
                    { id: 'plan', label: t(language, 'openMlmPlan') },
                  ] as { id: MobileTab; label: string }[]
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setTab(item.id);
                      setDrawerOpen(false);
                    }}
                    className={`flex h-11 w-full items-center rounded-xl px-3 text-left text-sm font-semibold ${
                      tab === item.id
                        ? 'bg-[#145A1A] text-white'
                        : 'text-[#111827] hover:bg-[#F1F5EC]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              </div>
            </div>

            <div className="space-y-3 border-t border-[#E6EBE1] p-5">
              <div>
                <p className="mb-1.5 text-[11px] font-semibold text-[#4B5563]">
                  {t(language, 'languageLabel')}
                </p>
                <div className="grid grid-cols-2 gap-1 rounded-xl bg-[#EEF3E8] p-1">
                  {SUPPORTED_LANGUAGES.map((code) => (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setLanguage(code)}
                      className={`h-9 rounded-lg text-xs font-semibold ${
                        language === code ? 'bg-[#145A1A] text-white' : 'text-[#374151]'
                      }`}
                    >
                      {LANGUAGE_LABELS[code]}
                    </button>
                  ))}
                </div>
              </div>

              {authUser && (
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    logout();
                  }}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#DCE5D5] bg-[#F4F7F0] text-xs font-semibold text-[#111827]"
                >
                  <LogOut className="h-4 w-4 text-[#145A1A]" />
                  {t(language, 'signOut')}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <MobileCheckoutSheet open={cartOpen} onClose={() => setCartOpen(false)} />
      <MobileNotificationsSheet open={notifOpen} onClose={() => setNotifOpen(false)} />
    </div>
  );
};
