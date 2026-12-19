// GlassDisclosure.tsx
import React, { useMemo } from 'react';
import {
  Platform,
  PlatformColor,
  type ColorValue,
  type StyleProp,
  type ViewProps,
  type ViewStyle,
} from 'react-native';

import { Button } from './Button';
import {
  GlassDisclosureCore,
  type GlassDisclosureCloseButtonProps,
  type GlassDisclosureIndicatorProps,
  type GlassDisclosureParts,
} from './GlassDisclosureCore';
import { NO_ICON, resolveIcon, type PlatformIcon } from './icons';
import IconNativeComponent from './IconNativeComponent';
import {
  LiquidGlass,
  isLiquidGlassSupported,
  type LiquidGlassColorScheme,
} from './LiquidGlass';
import { LiquidGlassContainer } from './LiquidGlassContainer';

export interface GlassDisclosureProps extends Omit<ViewProps, 'children'> {
  /** Whether the panel is open. Controlled: change it in `onExpandedChange`. */
  expanded: boolean;

  /**
   * Called with `true` when the pill is tapped, and with `false` when the
   * panel is dismissed: the close button, a tap on the backdrop, Android
   * back, or VoiceOver's escape gesture.
   */
  onExpandedChange: (expanded: boolean) => void;

  /** Shown in the pill, and in the panel's header. */
  title: string;

  /** Second line under the title, in the pill and the panel's header. */
  subtitle?: string;

  /**
   * Trailing content of the panel's header, such as a `Button` with an
   * `ellipsis` menu. The close button leads.
   */
  headerRight?: React.ReactNode;

  /**
   * The panel's content, under its header: any React content. For content
   * that can be taller than the screen, give `panelStyle` a `maxHeight` and
   * put the content in a ScrollView.
   */
  children?: React.ReactNode;

  /**
   * The overlay the component fills: by default all of its parent
   * (`StyleSheet.absoluteFill`). The pill sits at its top, centered, and the
   * panel opens down from there across its width, so pad it to place them
   * (the safe area, the screen's margins). Place the component last in a
   * screen-sized parent: the backdrop covers that parent, and React Native
   * views can't take touches outside their parent.
   */
  style?: StyleProp<ViewStyle>;

  /** Style of the expanded panel, such as `maxHeight` or `padding`. */
  panelStyle?: StyleProp<ViewStyle>;

  /**
   * Style of the collapsed pill, such as `maxWidth` or `marginHorizontal`:
   * keeps the pill clear of a header's buttons while the panel still opens
   * across the component's width. The title wraps, then truncates, to fit.
   */
  pillStyle?: StyleProp<ViewStyle>;

  /**
   * Most lines of the closed pill's title before it truncates. Default: 2.
   * Give `1` in a navigation-bar slot, so the pill keeps the header row's
   * height at large text sizes, as a navigation title does. The panel's
   * title and the pill's accessibility label keep the full title.
   */
  pillNumberOfLines?: number;

  /**
   * Where the closed pill's title truncates, as `Text`'s `ellipsizeMode`.
   * Default: `'tail'`. `'middle'` keeps the end of the title, such as an
   * account number, visible. Web truncates at the tail.
   */
  pillEllipsizeMode?: 'head' | 'middle' | 'tail';

  /**
   * A disclosure indicator after the closed pill's title, so the pill reads
   * as something that opens. Default: none.
   *
   * - `true`: the platform's own. iOS draws the chevron of a navigation
   *   title menu (`UINavigationItem.titleMenuProvider`): `chevron.down.circle.fill`
   *   in the secondary label colors. Android draws Material's expand-more
   *   chevron, and web a chevron, in the title's color.
   * - A `PlatformIcon`: that icon, in the title's color. Symbols are as
   *   heavy as the title; images fit a 20-point box.
   *
   * It scales with the title (Dynamic Type, font scale) up to
   * `maxFontSizeMultiplier`, sits centered on the title's lines, and stays
   * visible when the title truncates. Decorative: screen readers don't
   * announce it. Hidden while the panel is open.
   */
  pillIndicator?: boolean | PlatformIcon;

  /**
   * Largest scale of the pill's and the panel's title and subtitle at large
   * text sizes, as on `Text`.
   */
  maxFontSizeMultiplier?: number;

  /** Color of the layer behind the panel. Default: black at 20%. */
  backdropColor?: ColorValue;

  /** Screen-reader label of the close button. Default: `'Close'`. */
  closeAccessibilityLabel?: string;

  /**
   * iOS-specific configuration
   */
  ios?: {
    /** Glass style on iOS 26. Default: `'regular'`. */
    effect?: 'regular' | 'clear';

    /** Tint color of the glass on iOS 26. */
    tintColor?: string;

    /** Forces a light or dark glass. Default: `'system'`. */
    colorScheme?: LiquidGlassColorScheme;
  };

  /**
   * Color of the pill and the panel where there is no Liquid Glass: Android,
   * iOS before 26, and web. Default: the platform's surface, Material 3
   * `colorSurfaceContainerHigh` on Android and
   * `secondarySystemGroupedBackground` on iOS.
   */
  fallbackColor?: ColorValue;

  /**
   * Test identifier. Parts get suffixes: `-pill`, `-panel`, `-close` and
   * `-backdrop`, and `-indicator` for `pillIndicator` while the pill is
   * closed.
   */
  testID?: string;
}

function CloseButton(
  props: GlassDisclosureCloseButtonProps
): React.ReactElement {
  return (
    <Button
      testID={props.testID}
      icon={{ ios: 'xmark', android: 'pc_ic_close' }}
      accessibilityLabel={props.accessibilityLabel}
      variant={Platform.OS === 'ios' ? 'glass' : 'text'}
      shape="round"
      onPress={props.onPress}
    />
  );
}

function Indicator(props: GlassDisclosureIndicatorProps): React.ReactElement {
  const { icon } = props;
  const fields = useMemo(
    () => (icon === true ? NO_ICON : resolveIcon(icon)),
    [icon]
  );
  return (
    <IconNativeComponent
      testID={props.testID}
      style={props.style}
      disclosure={icon === true}
      icon={fields}
      color={props.color}
      size={props.baseSize}
      maxFontSizeMultiplier={props.maxFontSizeMultiplier ?? 0}
      // Decorative: the pill is the button, labeled with the title
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      pointerEvents="none"
    />
  );
}

const NATIVE_PARTS: GlassDisclosureParts = {
  // Read when rendering, not when the module loads
  get glass() {
    return isLiquidGlassSupported;
  },
  LiquidGlass,
  LiquidGlassContainer,
  CloseButton,
  Indicator,
  // An icon with only another platform's source draws nothing here
  hasIndicator: (icon) => icon === true || resolveIcon(icon).iconType !== '',
  colors: Platform.select({
    ios: {
      surface: PlatformColor('secondarySystemGroupedBackground'),
      title: PlatformColor('label'),
      subtitle: PlatformColor('secondaryLabel'),
    },
    default: {
      surface: PlatformColor('?attr/colorSurfaceContainerHigh'),
      title: PlatformColor('?attr/colorOnSurface'),
      subtitle: PlatformColor('?attr/colorOnSurfaceVariant'),
    },
  }),
};

/**
 * A pill that expands into a panel of React content: on iOS 26 one Liquid
 * Glass shape that grows out of the pill and shrinks back into it, under a
 * dimmed backdrop. Android, older iOS and web show a card that fades and
 * scales in, as does iOS 26 with Reduce Motion on.
 */
export function GlassDisclosure(props: GlassDisclosureProps) {
  return <GlassDisclosureCore {...props} parts={NATIVE_PARTS} />;
}
