// RadioButton.tsx
import React, { useCallback, useMemo, useState } from 'react';
import type { ColorValue, ViewProps } from 'react-native';

import NativeRadioButton from './RadioButtonNativeComponent';
import { useFormSectionRow } from './FormSectionContext';
import type { Haptics } from './haptics';
import { normalizeLabelStyle, type LabelStyle } from './labelStyle';
import { useRadioButtonSelection } from './radioButtonGroupContext';

export interface RadioButtonProps extends ViewProps {
  /**
   * The controlled state. The radio button shows what the prop says: a tap
   * calls `onSelect`, and the button is selected once `selected` is (and
   * goes back if it isn't). In a {@link RadioButtonGroup}, a button with a
   * `value` takes it from the group's `value`; setting `selected` still
   * wins. Default: `false`.
   */
  selected?: boolean;

  /**
   * Called when the user picks the radio button while it isn't selected.
   * Tapping a selected radio button does nothing, as on both platforms. In
   * a {@link RadioButtonGroup}, the group's `onValueChange` is called after
   * it.
   */
  onSelect?: () => void;

  /**
   * The button's value in a {@link RadioButtonGroup}: the group's `value`
   * selects it, and a pick calls the group's `onValueChange` with it.
   * Ignored outside a group.
   */
  value?: string;

  /**
   * Text beside the control. It wraps onto as many lines as it needs, and
   * the whole row (control and label) is one touch target.
   */
  label?: string;

  /** Secondary text under the label, such as "Not enough funds available." */
  description?: string;

  /** Whether the radio button is disabled. */
  disabled?: boolean;

  /**
   * The error look, without a message (a group's message is the app's to
   * show). iOS: a red checkmark. Android: the control in the theme's
   * `colorError`, as Material's checkbox error state. Web: the input's
   * accent color.
   */
  error?: boolean;

  /**
   * Which edge of the row the control sits at on Android and web: `'leading'`
   * (default, as Material draws a radio button) or `'trailing'` (label
   * first, the control at the far edge, as in a filter sheet). iOS ignores
   * it: the checkmark of a UIKit list row is always trailing.
   */
  controlPosition?: 'leading' | 'trailing';

  /**
   * Color of the control while selected. Default: the theme's (iOS: the
   * tint color, which follows the brand color set with `useNativeTheme`;
   * Android: the Material theme's `colorPrimary`). Unselected and disabled
   * looks keep the theme's.
   */
  color?: ColorValue;

  /**
   * Label font, such as a larger, bolder label for a card's header. It
   * scales with Dynamic Type / the font scale (capped by
   * `maxFontSizeMultiplier`). The description keeps its own style.
   */
  labelStyle?: LabelStyle;

  /**
   * Haptic played when the user picks the radio button. Default: none, like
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
   * the selected state and the touches (the row on iOS, the
   * `MaterialRadioButton` on Android).
   */
  testID?: string;
}

export function RadioButton(props: RadioButtonProps): React.ReactElement {
  // In an iOS FormSection: a 44pt list row already, so the section's row
  // only adds the rest of its height
  useFormSectionRow('touchTarget');
  const {
    selected: selectedProp,
    onSelect: onSelectProp,
    value,
    label,
    description,
    disabled,
    error,
    controlPosition,
    color,
    labelStyle,
    haptics,
    maxFontSizeMultiplier,
    accessibilityLabel,
    testID,
    ...viewProps
  } = props;
  const { selected, onSelect } = useRadioButtonSelection({
    value,
    selected: selectedProp,
    onSelect: onSelectProp,
  });

  const nativeLabelStyle = useMemo(
    () => normalizeLabelStyle(labelStyle),
    [labelStyle]
  );

  // Controlled, like RadioGroup: every pick re-renders with a new event
  // count, so native applies `selected` again and a pick the parent didn't
  // take goes back.
  const [selectedEventCount, setSelectedEventCount] = useState(0);
  const handleSelect = useCallback(() => {
    setSelectedEventCount((count) => count + 1);
    onSelect?.();
  }, [onSelect]);

  return (
    <NativeRadioButton
      selected={selected}
      selectedEventCount={selectedEventCount}
      label={label ?? ''}
      description={description ?? ''}
      errorState={error ? 'error' : 'none'}
      interactivity={disabled ? 'disabled' : 'enabled'}
      controlPosition={controlPosition ?? 'leading'}
      color={color}
      labelStyle={nativeLabelStyle}
      maxFontSizeMultiplier={maxFontSizeMultiplier ?? 0}
      spokenLabel={accessibilityLabel ?? ''}
      haptics={haptics ?? ''}
      onRadioButtonSelect={handleSelect}
      testID={testID}
      {...viewProps}
    />
  );
}
