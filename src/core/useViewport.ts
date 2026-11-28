import { useEffect, useState } from 'react';
import type { DeviceViewMode } from './types';

export function useViewport(overrideMode: DeviceViewMode = 'auto') {
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(max-width: 767px)').matches;
  });

  useEffect(() => {
    const mediaQuery = window.matchMedia('(max-width: 767px)');
    const handleChange = (event: MediaQueryListEvent) => {
      setIsMobileViewport(event.matches);
    };
    setIsMobileViewport(mediaQuery.matches);
    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, []);

  const resolvedMode: 'mobile' | 'desktop' =
    overrideMode === 'auto' ? (isMobileViewport ? 'mobile' : 'desktop') : overrideMode;

  return {
    isMobileViewport,
    resolvedMode,
    isMobileApp: resolvedMode === 'mobile',
  };
}
