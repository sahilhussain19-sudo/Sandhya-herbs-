import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Building2,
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
import { SandhyaBrandMark } from '../components/SandhyaLogo';
import { useApp } from '../core/AppContext';
import { LANGUAGE_LABELS, SUPPORTED_LANGUAGES, t } from '../core/i18n';
import { MobileDashboardApp } from './MobileDashboardApp';
import { MobileFranchiseApp } from './MobileFranchiseApp';
import { MobileGenealogyApp } from './MobileGenealogyApp';
import { MobileHomeApp, type MobileTab } from './MobileHomeApp';
import { MobileMlmPlanApp } from './MobileMlmPlanApp';
import { MobileCheckoutSheet, MobileNotificationsSheet } from './MobileSheets';
import { MobileShopApp } from './MobileShopApp';

export const MobileAppShell: React.FC = () => {
  const {
    authUser,
    profile,
    openAuthModal,
    language,
    setLanguage,
    cartCount,
    unreadCount,
    logout,
  } = useApp();

  const [tab, setTab] = useState<MobileTab>(() => (authUser ? 'wallet' : 'home'));
  const [cartOpen, setCartOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchSignal, setSearchSignal] = useState(0);
  const prevAuthUidRef = useRef<string | null>(authUser?.uid || null);

  useEffect(() => {
    const nextUid = authUser?.uid || null;
    if (nextUid && prevAuthUidRef.current !== nextUid) {
      setTab('wallet');
    } else if (!nextUid && prevAuthUidRef.current) {
      setTab('home');
    }
    prevAuthUidRef.current = nextUid;
  }, [authUser]);

  const openSearch = () => {
    setTab('shop');
    setSearchSignal((s) => s + 1);
  };

  const tabTitle: Record<MobileTab, string> = {
    home: t(language, 'brand'),
    services: 'Physiotherapy Services',
    shop: 'Ayurvedic Shop',
    tree: t(language, 'navNetwork'),
    wallet: 'Member Account',
    plan: t(language, 'navMlmPlan'),
    franchise: `${t(language, 'navFranchise')} Portal`,
  };

  return (
    <div className="min-h-screen bg-[#FAFBF8] text-[#111827]">
      {/* Compact 52px Mobile Top App Bar matching Reference Header */}
      <header className="sticky top-0 z-30 flex h-[52px] items-center justify-between border-b border-[#E6EBE1] bg-[#FCFDFA]/95 px-2 text-[#111827] backdrop-blur-md pt-safe">
        <div className="flex items-center gap-1 min-w-0">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open menu"
            className="flex h-11 w-10 shrink-0 items-center justify-center rounded-xl text-[#111827] active:bg-[#EEF3E8]"
          >
            <Menu className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={() => setTab('home')}
            className="flex items-center gap-1.5 min-w-0 text-left"
          >
            <SandhyaBrandMark className="h-7 w-7 shrink-0" />
            <div className="min-w-0 leading-none">
              {tab === 'home' ? (
                <>
                  <p className="truncate font-display text-[15px] font-bold tracking-tight">
                    <span className="text-[#145A1A]">Sandhya</span>{' '}
                    <span className="text-[#4E2A14]">Herbs</span>
                    <sup className="ml-0.5 text-[9px] text-[#4E2A14]">®</sup>
                  </p>
                  <p className="mt-0.5 truncate text-[9px] font-medium text-[#4B5563]">
                    Ayurveda | Physiotherapy | Wellness
                  </p>
                </>
              ) : (
                <p className="truncate font-display text-sm font-bold text-[#145A1A]">
                  {tabTitle[tab]}
                </p>
              )}
            </div>
          </button>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => setTab('franchise')}
            className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2 text-[10.5px] font-bold transition-colors whitespace-nowrap shrink-0 ${
              tab === 'franchise'
                ? 'border-[#145A1A] bg-[#145A1A] text-[#FACC15]'
                : 'border-[#EAB308]/80 bg-[#FEF9C3] text-[#713F12]'
            }`}
          >
            <Building2 className="h-3 w-3 shrink-0" />
            <span>{t(language, 'navFranchise')}</span>
          </button>

          <button
            type="button"
            onClick={openSearch}
            aria-label="Search treatments and products"
            className="flex h-11 w-8 items-center justify-center rounded-xl text-[#111827] active:bg-[#EEF3E8]"
          >
            <Search className="h-[18px] w-[18px]" />
          </button>

          <button
            type="button"
            onClick={() => setNotifOpen(true)}
            aria-label="Activity alerts"
            className="relative flex h-11 w-9 items-center justify-center rounded-xl text-[#111827] active:bg-[#EEF3E8]"
          >
            <Bell className="h-[19px] w-[19px]" />
            {unreadCount > 0 && (
              <span className="absolute right-1 top-2 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#145A1A] px-1 font-mono text-[9px] font-bold text-white">
                {unreadCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setCartOpen(true)}
            aria-label="Checkout bag"
            className="relative flex h-11 w-9 items-center justify-center rounded-xl text-[#111827] active:bg-[#EEF3E8]"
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
            onOpenCart={() => setCartOpen(true)}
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
          <div className="flex h-full w-72 flex-col justify-between border-r border-[#DCE5D5] bg-[#FCFDFA] p-5">
            <div>
              <div className="flex items-center justify-between border-b border-[#E6EBE1] pb-4">
                <div className="flex items-center gap-2">
                  <SandhyaBrandMark className="h-7 w-7" />
                  <span className="font-display text-base font-bold text-[#145A1A]">Sandhya Herbs</span>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close menu"
                  className="flex h-10 w-10 items-center justify-center rounded-xl text-[#4B5563]"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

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
                    { id: 'franchise', label: `⭐ ${t(language, 'navFranchise')} (6-Level & Map)` },
                    { id: 'services', label: 'Physiotherapy Services' },
                    { id: 'shop', label: 'Ayurvedic Shop' },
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

            <div className="space-y-3 border-t border-[#E6EBE1] pt-4">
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
