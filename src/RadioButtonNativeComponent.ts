// RadioButtonNativeComponent.ts
import type { ColorValue, HostComponent, ViewProps } from 'react-native';
import { codegenNativeComponent } from 'react-native';
import type { BubblingEventHandler, Double, Int32 } from './codegenTypes';

/** Event emitted when the user picks the radio button. */
export type RadioButtonSelectEvent = Readonly<{
  /** Always true: a pick asks for the button to be selected. */
  selected: boolean;
}>;

/**
 * Label font. Empty strings / 0 mean "platform default".
 */
export type RadioButtonLabelStyleProps = Readonly<{
  fontFamily?: string;
  fontSize?: Double;
  fontWeight?: string; // 'normal' | 'bold' | '100'..'900'
  fontStyle?: string; // 'normal' | 'italic'
}>;

export interface RadioButtonNativeProps extends ViewProps {
  /** The controlled state. */
  selected?: boolean;

  /**
   * Bumped by JS after every pick, so native applies `selected` again: a
   * pick the parent didn't accept goes back.
   */
  selectedEventCount?: Int32;

  /** Text beside the control; it wraps. */
  label?: string;

  /** Secondary text under the label; empty = none. */
  description?: string;

  /** 'none' | 'error' */
  errorState?: string;

  /** 'enabled' | 'disabled' */
  interactivity?: string;

  /**
   * 'leading' | 'trailing': the control's edge on Android (iOS keeps the
   * list's trailing checkmark).
   */
  controlPosition?: string;

  /** Color of the control while selected; unset = the theme's. */
  color?: ColorValue;

  /** Label font. */
  labelStyle?: RadioButtonLabelStyleProps;

  /** Cap on the label's font scaling; 0 (or below 1) = no cap. */
  maxFontSizeMultiplier?: Double;

  /**
   * Screen-reader label, applied to the native control rather than the host
   * view. Empty means "use the label".
   */
  spokenLabel?: string;

  /**
   * Haptic played when the user picks the radio button: '' (none added) |
   * 'none' | 'selection' | 'light' | 'medium' | 'heavy' | 'success' |
   * 'warning' | 'error'
   */
  haptics?: string;

  /**
   * Fired when the user picks the radio button. A name of its own: an event
   * name can't be registered twice across native components.
   */
  onRadioButtonSelect?: BubblingEventHandler<RadioButtonSelectEvent>;
}

export default codegenNativeComponent<RadioButtonNativeProps>(
  'PCRadioButton'
) as HostComponent<RadioButtonNativeProps>;
