// ScrollEdgeBarNativeComponent.ts
import type { HostComponent, ViewProps } from 'react-native';
import { codegenNativeComponent } from 'react-native';
import type { WithDefault } from './codegenTypes';

export interface ScrollEdgeBarNativeProps extends ViewProps {
  /** nativeID of the ScrollView the bar sits over; '' = not linked. */
  scrollViewNativeID?: string;

  /** The scroll view edge the bar sits over: 'top' | 'bottom' */
  edge?: string;

  /** '' (the scroll view's own) | 'automatic' | 'soft' | 'hard' */
  effectStyle?: string;

  /** Hide the effect while the content rests at the bar's edge. */
  hideAtRest?: WithDefault<boolean, false>;
}

export default codegenNativeComponent<ScrollEdgeBarNativeProps>(
  'PCScrollEdgeBar',
  // Only iOS 26 draws scroll edge effects; Android renders a plain view
  { excludedPlatforms: ['android'] }
) as HostComponent<ScrollEdgeBarNativeProps>;
