// liquidGlassSupport.ts
import { Platform } from 'react-native';

import NativePlatformComponentsTheme from './NativePlatformComponentsTheme';

/**
 * Whether UIKit draws the iOS 26 design here (Liquid Glass, scroll edge
 * effects). Behind `isLiquidGlassSupported` and `scrollEdgeEffectSupported`.
 */
export function resolveLiquidGlassSupport(): boolean {
  if (Platform.OS !== 'ios') {
    return false;
  }
  try {
    // The native module answers for this app: Liquid Glass is compiled out
    // when the library is built with an Xcode that predates the iOS 26 SDK,
    // and UIKit draws no glass when the app keeps the iOS 18 design with
    // UIDesignRequiresCompatibility. Then no device version makes it available.
    const supported = NativePlatformComponentsTheme?.isLiquidGlassSupported();
    if (typeof supported === 'boolean') {
      return supported;
    }
  } catch {
    // Native module not available (web, tests): fall back to the OS version.
  }
  return parseInt(String(Platform.Version), 10) >= 26;
}
