// RadioGroupNativeComponent.ts
import type { ColorValue, HostComponent, ViewProps } from 'react-native';
import { codegenNativeComponent } from 'react-native';
import type { BubblingEventHandler, Double, Int32 } from './codegenTypes';

/** One option of the group. */
export type RadioGroupNativeOption = Readonly<{
  value: string;
  label: string;
  description: string; // Secondary text under the label; empty = none
  disabled: string; // 'enabled' | 'disabled'
  testID: string; // Test identifier of the option's row; empty = none
  accessibilityLabel: string; // Screen-reader label, empty = use label
}>;

/** Event emitted when the user picks an option. */
export type RadioGroupChangeEvent = Readonly<{
  index: Int32;
  value: string;
}>;

/**
 * Label font. Empty strings / 0 mean "platform default".
 */
export type RadioGroupLabelStyleProps = Readonly<{
  fontFamily?: string;
  fontSize?: Double;
  fontWeight?: string; // 'normal' | 'bold' | '100'..'900'
  fontStyle?: string; // 'normal' | 'italic'
}>;

export interface RadioGroupNativeProps extends ViewProps {
  /** Options to display, top to bottom. */
  options: ReadonlyArray<RadioGroupNativeOption>;

  /** Value of the chosen option; empty = none. */
  value?: string;

  /**
   * Bumped by JS after every pick, so native applies `value` again: a pick
   * the parent didn't accept goes back.
   */
  valueEventCount?: Int32;

  /** 'none' | 'error' */
  errorState?: string;

  /** Validation message shown under the group in the error state. */
  errorText?: string;

  /**
   * 'inline' | 'accessibility': 'accessibility' leaves the error message
   * out of the view (an iOS FormSection lists it under the card) and gives
   * it to VoiceOver with the control. iOS only.
   */
  errorTextDisplay?: string;

  /** 'enabled' | 'disabled' */
  interactivity?: string;

  /** Color of the chosen option's mark; unset = the theme's. */
  color?: ColorValue;

  /**
   * iOS: color of the hairlines between the options; unset = the system
   * separator color. Set by a FormSection's `colors.separator`.
   */
  separatorColor?: ColorValue;

  /** Font of the options' labels (not their descriptions). */
  labelStyle?: RadioGroupLabelStyleProps;

  /** Cap on the labels' font scaling; 0 (or below 1) = no cap. */
  maxFontSizeMultiplier?: Double;

  /** Screen-reader name of the group; empty = none. */
  groupLabel?: string;

  /**
   * Haptic played when the user picks an option: '' (none added) | 'none' |
   * 'selection' | 'light' | 'medium' | 'heavy' | 'success' | 'warning' |
   * 'error'
   */
  haptics?: string;

  /**
   * Fired when the user picks an option. Not `onValueChange`, which other
   * libraries' native inputs register: an event name can't be registered
   * twice.
   */
  onRadioGroupChange?: BubblingEventHandler<RadioGroupChangeEvent>;
}

export default codegenNativeComponent<RadioGroupNativeProps>(
  'PCRadioGroup'
) as HostComponent<RadioGroupNativeProps>;
