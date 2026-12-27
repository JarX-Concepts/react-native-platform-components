// SearchFieldNativeComponent.ts
import type * as React from 'react';
import type { ColorValue, HostComponent, ViewProps } from 'react-native';
import { codegenNativeCommands, codegenNativeComponent } from 'react-native';
import type { BubblingEventHandler, Double, Int32 } from './codegenTypes';

/**
 * Icon fields, pre-resolved on the JS side (see icons.ts).
 */
export type SearchFieldIconProps = Readonly<{
  iconType: string; // '' | 'sfSymbol' | 'drawable' | 'image'
  iconName: string; // SF Symbol (iOS) or drawable resource name (Android)
  iconRequest: string;
  iconUri: string; // Resolved image URI when iconType === 'image'
  iconScale: Double; // Resolved image scale when iconType === 'image'
  iconTinted: string; // 'true' | 'false' — draw the image as a tinted template
}>;

/**
 * Fired on every edit. `eventCount` is the native edit counter that JS hands
 * back with `setText`, so a stale controlled value can't overwrite what the
 * user typed since.
 */
export type SearchFieldChangeEvent = Readonly<{
  text: string;
  eventCount: Int32;
}>;

/** Focus, blur, submit and cancel carry the text at that moment. */
export type SearchFieldTextEvent = Readonly<{
  text: string;
}>;

/**
 * iOS-specific configuration. Every field is '' for the platform default.
 */
export type SearchFieldIOSProps = Readonly<{
  /**
   * 'never' | 'always' | 'whileEditing': the search bar's Cancel button.
   * Anything but 'never' makes the field a UISearchBar.
   */
  cancelButton?: string;
}>;

export interface SearchFieldNativeProps extends ViewProps {
  /**
   * Text applied when the native view is created. Later updates go through
   * the `setText` command so they can be checked against `eventCount`.
   */
  initialText?: string;

  /** Placeholder shown while the field is empty. */
  placeholder?: string;

  /** 'submit' | 'blurAndSubmit': what the search key does. */
  submitBehavior?: string;

  /** 'enabled' | 'disabled' */
  interactivity?: string;

  /** 'focus' | 'none': focus the field when it mounts. */
  autoFocus?: string;

  /**
   * Screen-reader label, applied to the native field rather than the host
   * view. Empty means "the platform's" (the placeholder).
   */
  spokenLabel?: string;

  /** An action at the end of the field, shown while it is empty. */
  trailingIcon?: SearchFieldIconProps;

  /** E2E identifier of the trailing icon. */
  trailingIconTestID?: string;

  /** Screen-reader label of the trailing icon. */
  trailingIconSpokenLabel?: string;

  /** Cursor, Cancel button and accent color. */
  tintColor?: ColorValue;

  /** Background of the field's rounded box / pill. */
  containerColor?: ColorValue;

  /** Typed text color. */
  textColor?: ColorValue;

  /** Placeholder color. */
  placeholderTextColor?: ColorValue;

  /** Largest font scale the text may reach; 0 = no cap. */
  maxFontSizeMultiplier?: Double;

  ios?: SearchFieldIOSProps;

  /** Fired on every user edit, the clear button included. */
  onFieldChange?: BubblingEventHandler<SearchFieldChangeEvent>;

  /** Fired when the field gains focus. */
  onFieldFocus?: BubblingEventHandler<SearchFieldTextEvent>;

  /** Fired when the field loses focus. */
  onFieldBlur?: BubblingEventHandler<SearchFieldTextEvent>;

  /** Fired when the search key is pressed. */
  onFieldSubmit?: BubblingEventHandler<SearchFieldTextEvent>;

  /** iOS: fired when the Cancel button is pressed. */
  onCancelPress?: BubblingEventHandler<SearchFieldTextEvent>;

  /** Fired when the trailing icon is pressed. */
  onTrailingIconPress?: BubblingEventHandler<Readonly<{}>>;
}

type NativeSearchFieldComponent = HostComponent<SearchFieldNativeProps>;

// `React.ElementRef` rather than `React.ComponentRef`: the codegen shipped with
// React Native 0.81 (and the 0.76 Android floor) only accepts the former.
interface NativeCommands {
  /** Focuses the field and shows the keyboard. */
  focus: (viewRef: React.ElementRef<NativeSearchFieldComponent>) => void;

  /** Removes focus and hides the keyboard. */
  blur: (viewRef: React.ElementRef<NativeSearchFieldComponent>) => void;

  /** Clears the text; fires onFieldChange like a user edit. */
  clear: (viewRef: React.ElementRef<NativeSearchFieldComponent>) => void;

  /**
   * Replaces the text, unless the user has edited since `eventCount` was
   * reported, in which case the update is dropped and the next edit event
   * brings JS back in sync.
   */
  setText: (
    viewRef: React.ElementRef<NativeSearchFieldComponent>,
    eventCount: Int32,
    text: string
  ) => void;
}

export const Commands: NativeCommands = codegenNativeCommands<NativeCommands>({
  supportedCommands: ['focus', 'blur', 'clear', 'setText'],
});

export default codegenNativeComponent<SearchFieldNativeProps>(
  'PCSearchField'
) as NativeSearchFieldComponent;
