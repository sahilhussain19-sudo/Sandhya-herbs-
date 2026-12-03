import { useEffect, useState } from 'react';

export function useViewport() {
  const [isMobileViewport, setIsMobileViewport] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.matchMedia('(max-width: 767px)').matches;
  });

  useEffect(() => {
    const mediaQuery = window.matchMedia('(max-width: 767px)');
    const handleChange = () => {
      setIsMobileViewport(mediaQuery.matches);
    };
    handleChange();
    mediaQuery.addEventListener('change', handleChange);
    window.addEventListener('resize', handleChange);
    return () => {
      mediaQuery.removeEventListener('change', handleChange);
      window.removeEventListener('resize', handleChange);
    };
  }, []);

  const resolvedMode: 'mobile' | 'desktop' = isMobileViewport ? 'mobile' : 'desktop';

  return {
    isMobileViewport,
    resolvedMode,
    isMobileApp: isMobileViewport,
  };
}
