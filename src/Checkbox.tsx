// Checkbox.tsx
import React, { useCallback, useMemo, useState } from 'react';
import type { ColorValue, ViewProps } from 'react-native';

import NativeCheckbox, {
  type CheckboxChangeEvent,
} from './CheckboxNativeComponent';
import { useFormSectionMessage, useFormSectionRow } from './FormSectionContext';
import type { Haptics } from './haptics';
import { normalizeLabelStyle, type LabelStyle } from './labelStyle';

/**
 * A checkbox's state. `'indeterminate'` is the mixed state of a parent
 * checkbox whose children are partly checked.
 */
export type CheckboxState = boolean | 'indeterminate';

/** Android-only props. */
export interface CheckboxAndroidProps {
  /**
   * Color of the check mark (and the indeterminate dash) inside the box
   * while checked or indeterminate: the checked and indeterminate states of
   * the `MaterialCheckBox`'s `buttonIconTintList`, as Compose's
   * `CheckboxColors.checkmarkColor`. Default: black or white, whichever
   * contrasts more with `color`; with `color` unset, the theme's
   * (`colorOnPrimary`). The disabled and error looks keep the theme's.
   *
   * Android only: iOS's mark is cut out of the `checkmark.circle.fill`
   * symbol, and browsers pick a mark that contrasts with `accent-color`.
   */
  checkmarkColor?: ColorValue;
}

export interface CheckboxProps extends ViewProps {
  /**
   * The controlled state. The checkbox shows what the prop says: a tap
   * calls `onCheckedChange`, and the box changes once `checked` does (and
   * goes back if it doesn't).
   */
  checked: CheckboxState;

  /**
   * Called when the user toggles the checkbox, with the state asked for:
   * the opposite of `checked`, and `true` from `'indeterminate'` (as
   * Material, UIKit lists and the web do).
   */
  onCheckedChange?: (checked: boolean) => void;

  /**
   * Text beside the box. It wraps onto as many lines as it needs, and the
   * whole row (box and label) is one touch target.
   */
  label?: string;

  /** Whether the checkbox is disabled. */
  disabled?: boolean;

  /**
   * Color of the box while checked or indeterminate. Default: the theme's
   * (iOS: the tint color, which follows the brand color set with
   * `useNativeTheme`; Android: the Material theme's `colorPrimary`). The
   * unchecked, disabled and error looks keep the theme's.
   *
   * iOS: the color of the `checkmark.circle.fill` / `minus.circle.fill`
   * symbol. Android: `buttonTintList` (checked and indeterminate), with a
   * black or white check mark, whichever contrasts more with `color`
   * (`android.checkmarkColor` sets your own).
   */
  color?: ColorValue;

  /**
   * Error state. `true` shows the error look (Material 3's error colors on
   * Android, a red symbol on iOS). A string also shows that message under
   * the label, and screen readers announce it with the checkbox. In an iOS
   * `FormSection` the message is listed under the card instead, in the
   * section footer, and VoiceOver still reads it with the checkbox.
   */
  error?: boolean | string;

  /**
   * Label font, such as a 13pt label to match the legal text above an
   * agreement checkbox. Each field falls back to the platform's (iOS: the
   * body style; Android: the Material theme's). It scales with Dynamic Type
   * / the font scale (capped by `maxFontSizeMultiplier`). The box and the
   * error message keep their own size.
   */
  labelStyle?: LabelStyle;

  /**
   * Haptic played when the user toggles the checkbox. Default: none, like
   * the native controls. See {@link Haptics}.
   */
  haptics?: Haptics;

  /**
   * Largest scale the label's font can reach with the system text size
   * (Dynamic Type / font scale), as on `Text`: `undefined` or `0` means no
   * cap; values of 1 or more cap it.
   */
  maxFontSizeMultiplier?: number;

  /** Screen-reader label. Defaults to `label`. */
  accessibilityLabel?: string;

  /**
   * Test identifier. It lands on the native element that carries the label,
   * the checked state and the touches (the row on iOS, the
   * `MaterialCheckBox` on Android).
   */
  testID?: string;

  /** Android-only props. */
  android?: CheckboxAndroidProps;
}

export function Checkbox(props: CheckboxProps): React.ReactElement {
  // In an iOS FormSection: a 44pt list row already, so the section's row
  // only adds the rest of its height
  useFormSectionRow('touchTarget');
  const {
    checked,
    onCheckedChange,
    label,
    disabled,
    color,
    error,
    labelStyle,
    haptics,
    maxFontSizeMultiplier,
    accessibilityLabel,
    testID,
    android,
    ...viewProps
  } = props;

  // In an iOS FormSection the message is listed under the card; VoiceOver
  // still reads it with the checkbox
  const inFooter = useFormSectionMessage(
    error && typeof error === 'string' ? error : null
  );

  const nativeLabelStyle = useMemo(
    () => normalizeLabelStyle(labelStyle),
    [labelStyle]
  );

  // Controlled, like React Native's Switch: every toggle re-renders with a
  // new event count, so native applies `checked` again and a toggle the
  // parent didn't take goes back.
  const [checkedEventCount, setCheckedEventCount] = useState(0);
  const handleToggle = useCallback(
    (e: { nativeEvent: CheckboxChangeEvent }) => {
      setCheckedEventCount((count) => count + 1);
      onCheckedChange?.(e.nativeEvent.checked);
    },
    [onCheckedChange]
  );

  return (
    <NativeCheckbox
      checked={
        checked === 'indeterminate'
          ? 'indeterminate'
          : checked
            ? 'true'
            : 'false'
      }
      checkedEventCount={checkedEventCount}
      label={label ?? ''}
      errorState={error ? 'error' : 'none'}
      errorText={typeof error === 'string' ? error : ''}
      errorTextDisplay={inFooter ? 'accessibility' : 'inline'}
      interactivity={disabled ? 'disabled' : 'enabled'}
      color={color}
      checkmarkColor={android?.checkmarkColor}
      labelStyle={nativeLabelStyle}
      maxFontSizeMultiplier={maxFontSizeMultiplier ?? 0}
      spokenLabel={accessibilityLabel ?? ''}
      haptics={haptics ?? ''}
      onCheckboxToggle={handleToggle}
      testID={testID}
      {...viewProps}
    />
  );
}
