// ScrollEdgeBar.tsx
import React from 'react';
import { Platform, View, type ViewProps } from 'react-native';

import { resolveLiquidGlassSupport } from './liquidGlassSupport';
import NativeScrollEdgeBar from './ScrollEdgeBarNativeComponent';

/** The scroll view edge a ScrollEdgeBar sits over. */
export type ScrollEdgeBarEdge = 'top' | 'bottom';

/**
 * Style of the scroll edge effect (`UIScrollEdgeEffect.Style`): `'soft'`
 * fades the content out under the bar, `'hard'` cuts it off with a dividing
 * line, `'automatic'` lets UIKit choose.
 */
export type ScrollEdgeBarEffectStyle = 'automatic' | 'soft' | 'hard';

export interface ScrollEdgeBarProps extends ViewProps {
  /**
   * The `nativeID` of the ScrollView (or FlatList) the bar sits over. It can
   * be anywhere on screen: a navigation header and the screen under it are
   * in different subtrees. When the nativeID is on a wrapper (as with
   * react-native-keyboard-controller's `KeyboardAwareScrollView`), the first
   * scroll view inside it is used. A scroll view that mounts a moment later
   * is found then.
   */
  scrollViewNativeID: string;

  /**
   * The edge of the scroll view the bar sits over. Default: `'top'`.
   */
  edge?: ScrollEdgeBarEdge;

  /**
   * The style of the scroll view's edge effect under the bar. The scroll
   * view gets its own style back when the bar unlinks. Default: the scroll
   * view's own (`'automatic'` unless changed).
   */
  effectStyle?: ScrollEdgeBarEffectStyle;

  /**
   * Hides the effect while the content rests at the bar's edge (scrolled to
   * the top for a top bar, to the end for a bottom bar), and shows it once
   * the content moves under the bar. For content that is padded to clear
   * the bar instead of inset (`contentInset`), where the effect would
   * otherwise lie over its first (or last) lines at rest. Default: `false`.
   */
  hideAtRest?: boolean;

  /** The bar's content: a title, buttons, anything. */
  children?: React.ReactNode;
}

/**
 * Whether ScrollEdgeBar draws the iOS 26 scroll edge effect here: iOS 26 or
 * newer, built with the iOS 26 SDK, in an app that has the iOS 26 design
 * (see `isLiquidGlassSupported`). Where it is false, ScrollEdgeBar is a plain
 * View: keep your own fallback, such as a gradient, behind the content.
 */
export const scrollEdgeEffectSupported: boolean = resolveLiquidGlassSupport();

/**
 * A header or footer of your own that gets the iOS 26 scroll edge effect,
 * the soft fade UIKit draws under its navigation bars, toolbars and tab bars,
 * from the scroll view it sits over (`UIScrollEdgeElementContainerInteraction`).
 * Its children lay out as in a View. On Android, the web and before iOS 26
 * it is a plain View.
 */
export function ScrollEdgeBar(props: ScrollEdgeBarProps): React.ReactElement {
  const {
    scrollViewNativeID,
    edge,
    effectStyle,
    hideAtRest,
    children,
    ...viewProps
  } = props;

  if (Platform.OS !== 'ios') {
    return <View {...viewProps}>{children}</View>;
  }

  return (
    <NativeScrollEdgeBar
      scrollViewNativeID={scrollViewNativeID}
      edge={edge ?? 'top'}
      effectStyle={effectStyle ?? ''}
      hideAtRest={hideAtRest ?? false}
      {...viewProps}
    >
      {children}
    </NativeScrollEdgeBar>
  );
}
