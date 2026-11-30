import { useEffect } from 'react';
import { hydrateThemePreference } from '@/shared/theme';

export function useThemeBootstrap(): void {
  useEffect(() => {
    let active = true;
    void hydrateThemePreference(() => active);
    return () => {
      active = false;
    };
  }, []);
}
