// SelectionMenuNativeComponent.ts
import type { ColorValue, HostComponent, ViewProps } from 'react-native';
import { codegenNativeComponent } from 'react-native';
import type {
  BubblingEventHandler,
  Double,
  Int32,
  WithDefault,
} from './codegenTypes';

/**
 * A single option in the menu. Icons are pre-resolved on the JS side (see
 * icons.ts); empty strings mean "none".
 */
export type SelectionMenuNativeOption = Readonly<{
  label: string;
  data: string;
  disabled: string; // 'true' | 'false'
  subtitle: string;
  iconType: string; // '' | 'sfSymbol' | 'drawable' | 'image'
  iconName: string;
  iconRequest: string;
  iconUri: string;
  iconScale: Double;
  iconTinted: string; // 'true' | 'false'
}>;

/**
 * Event emitted when the user selects an option.
 */
export type SelectionMenuSelectEvent = Readonly<{
  /** Selected option index (implementation detail; stable for this render) */
  index: Int32;

  /** Selected option label */
  label: string;

  /** Selected option data payload (source of truth) */
  data: string;
}>;

/** Visibility state (headless mode only). */
export type SelectionMenuVisible = 'open' | 'closed';

/** Interactivity state (no booleans). */
export type SelectionMenuInteractivity = 'enabled' | 'disabled';

/** Anchor behavior (no booleans). */
export type SelectionMenuAnchorMode = 'inline' | 'headless';

/**
 * iOS-specific configuration.
 */
export type IOSProps = Readonly<{
  /** Embedded: 'none' (borderless button) | 'roundedRect' (field box) */
  borderStyle?: string;
  /**
   * Embedded: '' | 'above' | 'leading' | 'formRow': where the label sits.
   * 'formRow': a FormSection row, as a native form picker (the value at the
   * trailing edge); a rounded-rect menu takes it as 'leading'.
   */
  labelPlacement?: string;
  /** Embedded: width of a leading label column in points; 0 = default */
  labelWidth?: Double;
  /** Embedded: '' | 'above' | 'none': a leading label that doesn't fit moves above */
  leadingFallback?: string;
}>;

/**
 * Android-specific configuration.
 */
export type AndroidProps = Readonly<{
  material?: string; // AndroidMaterialMode
  /** Embedded M3 dropdown: accept typing to filter the options */
  searchable?: string; // 'true' | 'false'
  /** Embedded M3 dropdown: 'outlined' | 'filled' */
  variant?: string;
  /** Embedded M3 dropdown: 'standard' | 'dense' */
  density?: string;
}>;

export interface SelectionMenuProps extends ViewProps {
  /**
   * Menu options.
   */
  options: ReadonlyArray<SelectionMenuNativeOption>;

  /**
   * Controlled selection by `data`.
   *
   * - Empty string means "no selection".
   * - Native should treat this as the single source of truth.
   */
  selectedData?: WithDefault<string, ''>;

  /**
   * Enabled / disabled state.
   */
  interactivity?: string; // SelectionMenuInteractivity

  /**
   * Placeholder text shown when selectedData === "".
   */
  placeholder?: string;

  /**
   * Inline vs headless behavior.
   */
  anchorMode?: string; // SelectionMenuAnchorMode

  /**
   * Headless mode only:
   * controls visibility.
   */
  visible?: string; // SelectionMenuVisible

  /**
   * Haptic played when the user picks an option: '' (none added) | 'none' | 'selection' |
   * 'light' | 'medium' | 'heavy' | 'success' | 'warning' | 'error'
   */
  haptics?: string;

  /**
   * Embedded only: smallest height of the field in points (dp); 0 = the
   * platform's.
   */
  minFieldHeight?: Double;

  /**
   * Embedded only: space between the field's sides and its content in
   * points (dp); negative = the platform's.
   */
  fieldPaddingHorizontal?: Double;

  /**
   * Embedded only: the `accessibilityLabel`, on the field (the view that
   * carries the `testID` and takes the touches); '' = the field's own label.
   */
  spokenLabel?: string;

  /**
   * Embedded only, as on TextField: the field's label (iOS: a caption above
   * the field or in a leading column; Android `m3`: the floating label).
   */
  label?: string;

  /** Embedded only: helper text below the field. */
  supportingText?: string;

  /** Embedded only: 'none' | 'error' */
  errorState?: string;

  /** Embedded only: error message shown instead of the supporting text. */
  errorText?: string;

  /**
   * Embedded only: 'inline' | 'accessibility': 'accessibility' leaves the
   * error message out of the view (an iOS FormSection lists it under the
   * card) and gives it to VoiceOver with the field. iOS only.
   */
  errorTextDisplay?: string;

  /** Embedded only: E2E identifier of the supporting / error line. */
  supportingTextTestID?: string;

  /** Embedded only: 'reserved' | 'auto': keep the line below the field while it's empty. */
  supportingLine?: string;

  /** Embedded only: error label, outline and message color. */
  errorColor?: ColorValue;

  /** Embedded only: background of the field's box. */
  containerColor?: ColorValue;

  /** Embedded only: largest font scale the field's text may reach; 0 = no cap. */
  maxFontSizeMultiplier?: Double;

  /**
   * Fired when the user selects an option.
   */
  onSelect?: BubblingEventHandler<SelectionMenuSelectEvent>;

  /**
   * Fired when dismissed without selection.
   */
  onRequestClose?: BubblingEventHandler<Readonly<{}>>;

  ios?: IOSProps;
  android?: AndroidProps;
}

export default codegenNativeComponent<SelectionMenuProps>(
  'PCSelectionMenu'
) as HostComponent<SelectionMenuProps>;
