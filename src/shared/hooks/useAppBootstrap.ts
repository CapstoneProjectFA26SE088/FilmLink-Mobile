import { useAppFonts } from './useAppFonts';
import { useQueryLifecycleSync } from './useQueryLifecycleSync';
import { useSessionBootstrap } from './useSessionBootstrap';
import { useThemeBootstrap } from './useThemeBootstrap';

export function useAppBootstrap(): void {
  useAppFonts();
  useThemeBootstrap();
  useSessionBootstrap();
  useQueryLifecycleSync();
}
