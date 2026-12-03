/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { AuthPortalModal } from './components/AuthPortalModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PackageDepositModal } from './components/PackageDepositModal';
import { UserAuthGate } from './components/UserAuthGate';
import { AppProvider, useApp } from './core/AppContext';
import { useViewport } from './core/useViewport';
import { IsolatedAdminPortal } from './admin/IsolatedAdminPortal';
import { DesktopApp } from './desktop/DesktopApp';
import { MobileAppShell } from './mobile/MobileAppShell';

const AppRouter: React.FC = () => {
  const { authReady, authUser, adminPortalOpen, toastMessage, clearToast } = useApp();
  const { isMobileViewport } = useViewport();
  const [browsingStoreAsGuest, setBrowsingStoreAsGuest] = useState(false);

  useEffect(() => {
    if (authUser) {
      setBrowsingStoreAsGuest(false);
    }
  }, [authUser]);

  return (
    <>
      {adminPortalOpen ? (
        <IsolatedAdminPortal />
      ) : !authReady ? (
        <div className="flex min-h-screen items-center justify-center bg-[radial-gradient(ellipse_at_top,#F4F8EF_0%,#E9F0E4_62%,#E1EBD8_100%)] p-6 text-[#0F2417]">
          <div className="rounded-2xl border border-[#C7D7C0] bg-[#FCFDFA] px-8 py-6 text-center shadow-lg">
            <ShieldCheck className="mx-auto h-8 w-8 animate-pulse text-[#145A1A]" />
            <p className="mt-3 text-sm font-semibold">Loading Sandhya Herbs...</p>
          </div>
        </div>
      ) : !authUser && !browsingStoreAsGuest ? (
        <UserAuthGate onBrowseStore={() => setBrowsingStoreAsGuest(true)} />
      ) : isMobileViewport ? (
        <MobileAppShell />
      ) : (
        <DesktopApp />
      )}

      {!adminPortalOpen && browsingStoreAsGuest && <AuthPortalModal />}
      {!adminPortalOpen && <PackageDepositModal />}

      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-20 right-4 z-50 flex items-center gap-3 rounded-xl bg-[#0B311A] px-4 py-2.5 text-xs font-medium text-white shadow-lg border border-[#EAB308]/40 md:bottom-6 md:right-6"
        >
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={clearToast}
            className="text-amber-300 hover:text-white"
            aria-label="Dismiss notification"
          >
            ×
          </button>
        </div>
      )}
    </>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppRouter />
      </AppProvider>
    </ErrorBoundary>
  );
}
