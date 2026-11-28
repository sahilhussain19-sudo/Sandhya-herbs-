/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppProvider, useApp } from './core/AppContext';
import { useViewport } from './core/useViewport';
import { DesktopApp } from './desktop/DesktopApp';
import { MobileAppShell } from './mobile/MobileAppShell';

const AppRouter: React.FC = () => {
  const { deviceViewMode, toastMessage, clearToast } = useApp();
  const { isMobileViewport, isMobileApp } = useViewport(deviceViewMode);

  return (
    <>
      {isMobileApp ? (
        isMobileViewport ? (
          <MobileAppShell />
        ) : (
          <div className="min-h-screen bg-[#E5ECE0] flex items-center justify-center py-6 px-4">
            <div className="relative h-[844px] w-[390px] overflow-y-auto rounded-[36px] border border-[#C7D7C0] bg-[#FAFBF8] shadow-2xl">
              <MobileAppShell isSimulatedDesktopPreview />
            </div>
          </div>
        )
      ) : (
        <DesktopApp />
      )}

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
