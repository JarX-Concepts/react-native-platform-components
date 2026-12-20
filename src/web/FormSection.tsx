// web/FormSection.tsx
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { FormSectionProps, FormSectionRowProps } from '../FormSection';
import { useWebFontOverride } from './shared';

/**
 * The children as they are, as on Android, with the header above them (a
 * heading) and the footer below in the page's text colors. `labelWidth`,
 * `colors` and `cornerRadius` only apply to the iOS card.
 */
export function FormSection(props: FormSectionProps): React.ReactElement {
  const {
    header,
    footer,
    // No card on the web, as on Android
    labelWidth: _labelWidth,
    colors: _colors,
    cornerRadius: _cornerRadius,
    // Browsers scale text with page zoom, which has no cap
    maxFontSizeMultiplier: _maxFontSizeMultiplier,
    children,
    testID,
    ...viewProps
  } = props;
  const part = (suffix: string) => (testID ? `${testID}-${suffix}` : undefined);
  const fontFamily = useWebFontOverride();
  const font = fontFamily ? { fontFamily } : null;
  return (
    <View testID={testID} {...viewProps}>
      {header ? (
        <Text
          testID={part('header')}
          role="heading"
          style={[styles.header, font]}
        >
          {header}
        </Text>
      ) : null}
      {children}
      {footer ? (
        <Text testID={part('footer')} style={[styles.footer, font]}>
          {footer}
        </Text>
      ) : null}
    </View>
  );
}

// As on Android: Material 3's card corners (the medium shape)
export const WEB_CARD_CORNER_RADIUS = 12;

/** The children as they are, as on Android. */
export function FormSectionRow(props: FormSectionRowProps): React.ReactElement {
  return <>{props.children}</>;
}

// CSS system colors follow the page's color scheme
const styles = StyleSheet.create({
  header: {
    color: 'CanvasText',
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600',
    paddingBottom: 8,
  },
  footer: {
    color: 'GrayText',
    fontSize: 12,
    lineHeight: 16,
    paddingTop: 8,
  },
});
