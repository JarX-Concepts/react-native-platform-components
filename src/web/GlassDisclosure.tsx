// web/GlassDisclosure.tsx
import React, { useEffect, useMemo, useRef } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { GlassDisclosureProps } from '../GlassDisclosure';
import {
  GlassDisclosureCore,
  type GlassDisclosureCloseButtonProps,
  type GlassDisclosureIndicatorProps,
  type GlassDisclosureParts,
} from '../GlassDisclosureCore';
import { LiquidGlass, LiquidGlassContainer } from './containers';
import { Icon } from './Icon';
import { useWebFontOverride, webIcon } from './shared';

function CloseButton(
  props: GlassDisclosureCloseButtonProps
): React.ReactElement {
  return (
    <Pressable
      testID={props.testID}
      accessibilityRole="button"
      accessibilityLabel={props.accessibilityLabel}
      onPress={props.onPress}
      style={{
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(128, 128, 128, 0.16)',
      }}
    >
      <Text aria-hidden style={{ fontSize: 16, color: 'CanvasText' }}>
        ✕
      </Text>
    </Pressable>
  );
}

/**
 * The pill's indicator: for `true`, a chevron as Material's expand-more draws
 * it (two strokes, half the box wide), drawn with borders so it takes the
 * title's color; else the icon's web image.
 */
function Indicator(props: GlassDisclosureIndicatorProps): React.ReactElement {
  const { icon, color, size: box, style, testID } = props;
  // A square turned 45 degrees, its bottom and right borders showing: its
  // diagonal is the chevron's width, and the chevron fills its lower half
  const side = (box * 0.5) / Math.SQRT2;
  return (
    <View testID={testID} aria-hidden style={[style, indicatorStyles.box]}>
      {icon === true ? (
        <View
          style={{
            width: side,
            height: side,
            borderRightWidth: box * 0.08,
            borderBottomWidth: box * 0.08,
            borderColor: color,
            transform: [{ translateY: -box * 0.125 }, { rotate: '45deg' }],
          }}
        />
      ) : (
        <Icon
          icon={icon}
          color={typeof color === 'string' ? color : undefined}
          size={box}
        />
      )}
    </View>
  );
}

const indicatorStyles = StyleSheet.create({
  box: { alignItems: 'center', justifyContent: 'center' },
});

// The library builds without the DOM types
type KeyTarget = {
  addEventListener(
    type: 'keydown',
    listener: (event: { key: string }) => void
  ): void;
  removeEventListener(
    type: 'keydown',
    listener: (event: { key: string }) => void
  ): void;
};

const WEB_PARTS: GlassDisclosureParts = {
  glass: false,
  LiquidGlass,
  LiquidGlassContainer,
  CloseButton,
  Indicator,
  hasIndicator: (icon) => icon === true || webIcon(icon) !== undefined,
  // CSS system colors follow the page's color scheme
  colors: { surface: 'Canvas', title: 'CanvasText', subtitle: 'GrayText' },
};

/**
 * A pill that opens a card of React content, as on Android: there is no
 * Liquid Glass on web. Escape closes it too.
 */
export function GlassDisclosure(
  props: GlassDisclosureProps
): React.ReactElement {
  const { expanded } = props;
  const fontFamily = useWebFontOverride();
  const parts = useMemo(
    () => (fontFamily ? { ...WEB_PARTS, fontFamily } : WEB_PARTS),
    [fontFamily]
  );
  const onExpandedChange = useRef(props.onExpandedChange);
  onExpandedChange.current = props.onExpandedChange;

  useEffect(() => {
    const doc = (globalThis as { document?: KeyTarget }).document;
    if (!expanded || !doc) return;
    const onKeyDown = (event: { key: string }) => {
      if (event.key === 'Escape') onExpandedChange.current(false);
    };
    doc.addEventListener('keydown', onKeyDown);
    return () => doc.removeEventListener('keydown', onKeyDown);
  }, [expanded]);

  return <GlassDisclosureCore {...props} parts={parts} />;
}
