import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Building2,
  GitBranch,
  Layers,
  LayoutDashboard,
  LogOut,
  ShoppingBag,
  X,
} from 'lucide-react';
import { useApp } from '../core/AppContext';
import { LANGUAGE_LABELS, SUPPORTED_LANGUAGES, t } from '../core/i18n';
import { SandhyaBrandLockup } from '../components/SandhyaLogo';
import { DesktopCheckoutDrawer } from './DesktopCheckoutDrawer';
import { DesktopDashboard } from './DesktopDashboard';
import { DesktopFranchise } from './DesktopFranchise';
import { DesktopGenealogy } from './DesktopGenealogy';
import { DesktopLanding, type DesktopRoute } from './DesktopLanding';
import { DesktopMlmPlan } from './DesktopMlmPlan';

const DESKTOP_ROUTE_STORAGE_KEY = 'sandhya_desktop_route';
const VALID_DESKTOP_ROUTES: DesktopRoute[] = ['landing', 'dashboard', 'genealogy', 'plan', 'franchise'];

function readInitialDesktopRoute(): DesktopRoute {
  if (typeof window === 'undefined') return 'landing';
  try {
    const saved = window.sessionStorage.getItem(DESKTOP_ROUTE_STORAGE_KEY) as DesktopRoute | null;
    if (saved && VALID_DESKTOP_ROUTES.includes(saved)) {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return 'landing';
}

export const DesktopApp: React.FC = () => {
  const {
    authUser,
    authReady,
    profile,
    language,
    setLanguage,
    cartCount,
    notifications,
    unreadCount,
    pushPermission,
    enablePushNotifications,
    markNotificationRead,
    markAllNotificationsRead,
    logout,
  } = useApp();

  const [route, setRoute] = useState<DesktopRoute>(() => readInitialDesktopRoute());
  const [cartOpen, setCartOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const prevAuthUidRef = useRef<string | null>(authUser?.uid || null);

  useEffect(() => {
    try {
      window.sessionStorage.setItem(DESKTOP_ROUTE_STORAGE_KEY, route);
    } catch {
      // ignore storage errors
    }
  }, [route]);

  useEffect(() => {
    if (!authReady) return;
    const nextUid = authUser?.uid || null;
    if (!nextUid && prevAuthUidRef.current) {
      setRoute('landing');
    }
    prevAuthUidRef.current = nextUid;
  }, [authReady, authUser]);

  return (
    <>
      {route === 'landing' ? (
        <DesktopLanding onNavigate={setRoute} onOpenCart={() => setCartOpen(true)} />
      ) : route === 'franchise' ? (
        <DesktopFranchise
          onBackToClinic={() => setRoute('landing')}
          onOpenDashboard={() => setRoute('dashboard')}
        />
      ) : (
        <div className="flex min-h-screen bg-[radial-gradient(ellipse_at_top,#F4F8EF_0%,#E9F0E4_62%,#E1EBD8_100%)] text-[#0F2417]">
          {/* Desktop Workspace Sidebar */}
          <aside className="sticky top-0 flex h-screen w-64 shrink-0 flex-col justify-between border-r border-[#346444] bg-sandhya-banner p-5 text-white">
            <div>
              <button
                type="button"
                onClick={() => setRoute('landing')}
                className="text-left"
              >
                <SandhyaBrandLockup compact />
              </button>
              <p className="mt-2.5 text-xs text-[#DCE7DD]">
                {profile ? `${profile.displayName} · ${profile.memberCode}` : 'Partner Workspace'}
              </p>

              <nav className="mt-6 space-y-1">
                <button
                  type="button"
                  onClick={() => setRoute('dashboard')}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                    route === 'dashboard'
                      ? 'bg-[#175732] text-[#FACC15]'
                      : 'text-[#DCEAD8] hover:bg-[#144729] hover:text-white'
                  }`}
                >
                  <LayoutDashboard className="h-4 w-4" />
                  {t(language, 'navDashboard')}
                </button>
                <button
                  type="button"
                  onClick={() => setRoute('genealogy')}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                    route === 'genealogy'
                      ? 'bg-[#175732] text-[#FACC15]'
                      : 'text-[#DCEAD8] hover:bg-[#144729] hover:text-white'
                  }`}
                >
                  <GitBranch className="h-4 w-4" />
                  {t(language, 'navNetwork')}
                </button>
                <button
                  type="button"
                  onClick={() => setRoute('plan')}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                    route === 'plan'
                      ? 'bg-[#175732] text-[#FACC15]'
                      : 'text-[#DCEAD8] hover:bg-[#144729] hover:text-white'
                  }`}
                >
                  <Layers className="h-4 w-4" />
                  {t(language, 'navMlmPlan')}
                </button>
                <button
                  type="button"
                  onClick={() => setRoute('franchise')}
                  className="flex w-full items-center gap-2.5 rounded-xl border border-[#FACC15]/40 bg-[#144729] px-3 py-2.5 text-sm font-semibold text-[#FACC15] hover:bg-[#175732] transition-colors"
                >
                  <Building2 className="h-4 w-4" />
                  {t(language, 'navFranchise')}
                </button>
              </nav>
            </div>

            <div className="space-y-3 border-t border-white/15 pt-4">
              <div className="grid grid-cols-2 gap-1 rounded-lg bg-[#082414] p-1">
                {SUPPORTED_LANGUAGES.map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setLanguage(code)}
                    className={`rounded-md py-1 text-[11px] font-semibold transition-colors ${
                      language === code ? 'bg-[#EAB308] text-[#0B311A]' : 'text-[#C6DBC0] hover:text-white'
                    }`}
                  >
                    {LANGUAGE_LABELS[code]}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setRoute('landing')}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#EAB308] px-3 py-2 text-xs font-semibold text-[#0B311A] hover:bg-[#FACC15]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to Clinic Store
              </button>

              {authUser && (
                <button
                  type="button"
                  onClick={() => logout()}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/20 px-3 py-2 text-xs font-medium text-[#E4EFE0] hover:bg-white/10"
                >
                  <LogOut className="h-3.5 w-3.5 text-[#FACC15]" />
                  {t(language, 'signOut')}
                </button>
              )}
            </div>
          </aside>

          {/* Main Workspace Canvas */}
          <div className="flex-1 min-w-0">
            <header className="sticky top-0 z-20 flex items-center justify-between border-b border-[#C7D7C0] bg-[#F3F7EE]/92 px-8 py-4 backdrop-blur-sm">
              <p className="text-sm font-medium text-[#43594A]">
                <span className="font-brand font-black text-[#254D32]">SandhyaHerbs</span>{' '}
                <span className="mx-1.5 text-[#9BB493]">/</span>{' '}
                <span className="font-semibold text-[#0F2417] capitalize">{route}</span>
              </p>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setNotifOpen(true)}
                  className="relative inline-flex items-center gap-2 rounded-lg border border-[#C7D7C0] bg-[#F7FAF3] px-3 py-1.5 text-xs font-medium text-[#2E4B38] hover:bg-[#DCE7D6]"
                >
                  <Bell className="h-3.5 w-3.5" />
                  Alerts
                  {unreadCount > 0 && (
                    <span className="font-mono font-semibold text-[#14532D]">({unreadCount})</span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setCartOpen(true)}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#14532D] px-3.5 py-1.5 text-xs font-medium text-white hover:bg-[#0F3F22]"
                >
                  <ShoppingBag className="h-3.5 w-3.5 text-[#EAB308]" />
                  Bag ({cartCount})
                </button>
              </div>
            </header>

            <main className="mx-auto max-w-6xl p-8">
              {route === 'dashboard' && (
                <DesktopDashboard
                  onOpenMlmPlan={() => setRoute('plan')}
                  onOpenFranchise={() => setRoute('franchise')}
                  onOpenCart={() => setCartOpen(true)}
                  onOpenStore={() => setRoute('landing')}
                />
              )}
              {route === 'genealogy' && <DesktopGenealogy />}
              {route === 'plan' && (
                <DesktopMlmPlan
                  onBackToAccount={() => setRoute('dashboard')}
                  onOpenCart={() => setCartOpen(true)}
                />
              )}
            </main>
          </div>
        </div>
      )}

      {/* Slide-Over Notifications Drawer */}
      {notifOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#071F10]/45 backdrop-blur-xs">
          <div className="flex h-full w-full max-w-md flex-col border-l border-[#C7D7C0] bg-[#F7FAF3]">
            <div className="flex items-center justify-between border-b border-[#C7D7C0] px-6 py-4">
              <div>
                <h2 className="text-base font-semibold text-[#0F2417]">
                  {t(language, 'notificationsTitle')}
                </h2>
                <p className="text-xs text-[#43594A]">Live Firestore activity &amp; push alerts</p>
              </div>
              <button
                type="button"
                onClick={() => setNotifOpen(false)}
                aria-label="Close notifications"
                className="rounded-lg p-2 text-[#43594A] hover:bg-[#E9F0E4]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center justify-between border-b border-[#D5E1CE] bg-[#E9F0E4] px-6 py-3">
              <button
                type="button"
                onClick={() => enablePushNotifications()}
                className="rounded-lg bg-[#14532D] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#0F3F22]"
              >
                {pushPermission === 'granted'
                  ? t(language, 'pushEnabled')
                  : t(language, 'enablePush')}
              </button>

              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => markAllNotificationsRead()}
                  className="text-xs font-medium text-[#375140] hover:text-[#0F2417]"
                >
                  {t(language, 'markAllRead')}
                </button>
              )}
            </div>

            <div className="flex-1 divide-y divide-[#DCE6D6] overflow-y-auto p-4">
              {notifications.length === 0 ? (
                <p className="py-12 text-center text-sm text-[#43594A]">
                  {t(language, 'noNotifications')}
                </p>
              ) : (
                notifications.map((n) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => markNotificationRead(n.id)}
                    className={`block w-full rounded-xl p-3.5 text-left transition-colors ${
                      n.read ? 'bg-[#F7FAF3]' : 'bg-[#E2ECE0]'
                    } hover:bg-[#DCE7D6]`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#0F2417]">{n.title}</span>
                      <span className="text-[11px] capitalize text-[#166534]">{n.category}</span>
                    </div>
                    <p className="mt-1 text-xs text-[#43594A]">{n.body}</p>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      <DesktopCheckoutDrawer open={cartOpen} onClose={() => setCartOpen(false)} />
    </>
  );
};
