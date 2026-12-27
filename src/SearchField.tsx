// SearchField.tsx
import React, {
  forwardRef,
  useCallback,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { ColorValue, NativeSyntheticEvent, ViewProps } from 'react-native';

import NativeSearchField, {
  Commands,
  type SearchFieldChangeEvent as NativeChangeEvent,
  type SearchFieldTextEvent as NativeTextEvent,
} from './SearchFieldNativeComponent';
import { resolveIcon, type PlatformIcon } from './icons';
import { focusRegistry } from './focusRegistry';

/** Focus, blur, submit and cancel events carry the text at that moment. */
export type SearchFieldEvent = NativeSyntheticEvent<{ text: string }>;

/** Change events carry the text and the native edit counter. */
export type SearchFieldChangeEvent = NativeSyntheticEvent<{
  text: string;
  eventCount: number;
}>;

/**
 * When the iOS search bar shows its Cancel button: `true` (always, as
 * `UISearchBar.showsCancelButton`), or `'while-editing'`, from when the
 * field gains focus until it loses it, as a search controller's bar does.
 */
export type SearchFieldCancelButton = boolean | 'while-editing';

/** Methods available through the `ref`. */
export interface SearchFieldRef {
  /** Focuses the field and shows the keyboard. */
  focus(): void;
  /** Removes focus and hides the keyboard. */
  blur(): void;
  /** Clears the text. Fires `onChangeText('')`. */
  clear(): void;
  /** Whether the field currently has focus. */
  isFocused(): boolean;
}

export interface SearchFieldProps extends Omit<
  ViewProps,
  'onFocus' | 'onBlur' | 'children'
> {
  /**
   * Controlled text. Native keeps what the user typed until the next
   * `onChangeText` round-trip, so updating state from `onChangeText` never
   * drops characters.
   */
  value?: string;

  /** Initial text of an uncontrolled field. */
  defaultValue?: string;

  /**
   * Called with the new text on every edit, including the field's clear
   * button.
   */
  onChangeText?: (text: string) => void;

  /** Called on every edit with the native event. */
  onChange?: (event: SearchFieldChangeEvent) => void;

  /** Called when the field gains focus. */
  onFocus?: (event: SearchFieldEvent) => void;

  /** Called when the field loses focus. */
  onBlur?: (event: SearchFieldEvent) => void;

  /** Called when the keyboard's search key is pressed. */
  onSubmitEditing?: (event: SearchFieldEvent) => void;

  /**
   * What the search key does: `'blurAndSubmit'` (default) calls
   * `onSubmitEditing` and dismisses the keyboard, `'submit'` calls it and
   * keeps the keyboard up, for search as you type.
   */
  submitBehavior?: 'submit' | 'blurAndSubmit';

  /**
   * Placeholder shown while the field is empty. Default: none; iOS search
   * fields are usually given "Search", in the app's language.
   */
  placeholder?: string;

  /** Whether the text can be edited. Default: `true`. */
  editable?: boolean;

  /** Focuses the field when it mounts. */
  autoFocus?: boolean;

  /**
   * An action at the end of the field (a microphone, a filter), shown while
   * the field is empty: the clear button takes its place once there is
   * text, as the bookmark button of an iOS search bar and the trailing
   * action of a Material search bar do. Pressing it calls
   * `onTrailingIconPress`.
   */
  trailingIcon?: PlatformIcon;

  /** Called when the trailing icon is pressed. */
  onTrailingIconPress?: () => void;

  /** Test identifier of the trailing icon. */
  trailingIconTestID?: string;

  /** Screen-reader label of the trailing icon; give one, it is a button. */
  trailingIconAccessibilityLabel?: string;

  /**
   * Color of the cursor and, on iOS, the Cancel button. Default: the tint /
   * Material primary color.
   */
  tintColor?: ColorValue;

  /**
   * Background of the field: the iOS search field's rounded box, the
   * Material search bar's pill. The host `style.backgroundColor` paints the
   * whole view.
   */
  containerColor?: ColorValue;

  /** Color of the typed text. */
  textColor?: ColorValue;

  /** Color of the placeholder. */
  placeholderTextColor?: ColorValue;

  /**
   * Largest scale the field's text may reach with the system text size
   * (Dynamic Type / font scale), as on React Native `Text`: `2` caps a 17pt
   * font at 34pt. Unset or `0`: no cap.
   */
  maxFontSizeMultiplier?: number;

  /**
   * Screen-reader label. Default: the platform's, which reads the
   * placeholder and says it is a search field.
   */
  accessibilityLabel?: string;

  /**
   * Called when the iOS Cancel button is pressed (see
   * `ios.showsCancelButton`), after the field has cleared its text
   * (`onChangeText('')`) and lost focus.
   */
  onCancel?: () => void;

  /** iOS-specific configuration. */
  ios?: {
    /**
     * Shows the search bar's Cancel button: the field is then a
     * `UISearchBar`, whose button has the system's title in the user's
     * language. Default: `false`, a `UISearchTextField`.
     */
    showsCancelButton?: SearchFieldCancelButton;
  };

  /**
   * Test identifier. It is set on the inner text input (the
   * `UISearchTextField` on iOS, the `EditText` on Android) rather than the
   * host view, so E2E drivers such as Detox can type into and clear the
   * field.
   */
  testID?: string;
}

type NativeSearchFieldInstance = React.ComponentRef<typeof NativeSearchField>;

function cancelButtonMode(value: SearchFieldCancelButton | undefined): string {
  if (value === 'while-editing') return 'whileEditing';
  return value ? 'always' : 'never';
}

export const SearchField = forwardRef<SearchFieldRef, SearchFieldProps>(
  function SearchFieldComponent(props, ref): React.ReactElement {
    const {
      value,
      defaultValue,
      onChangeText,
      onChange,
      onFocus,
      onBlur,
      onSubmitEditing,
      submitBehavior,
      placeholder,
      editable,
      autoFocus,
      trailingIcon,
      onTrailingIconPress,
      trailingIconTestID,
      trailingIconAccessibilityLabel,
      tintColor,
      containerColor,
      textColor,
      placeholderTextColor,
      maxFontSizeMultiplier,
      accessibilityLabel,
      onCancel,
      ios,
      ...viewProps
    } = props;

    const nativeRef = useRef<NativeSearchFieldInstance>(null);
    const focused = useRef(false);

    // The same synchronization as TextField and React Native's TextInput:
    // every native edit reports an event count, and a controlled value is
    // pushed with the last count JS has seen. Native drops the update when
    // the user has typed since, and the edit that follows brings JS back.
    const [mostRecentEventCount, setMostRecentEventCount] = useState(0);
    const [lastNativeText, setLastNativeText] = useState<string | undefined>(
      value ?? defaultValue
    );

    // Registered like a TextInput, so Keyboard.dismiss() and the ScrollView
    // keyboard props treat the field as one (see focusRegistry.ts)
    useLayoutEffect(() => {
      const node = nativeRef.current;
      if (node == null) return undefined;
      focusRegistry.register(node);
      return () => focusRegistry.unregister(node);
    }, []);

    useLayoutEffect(() => {
      const node = nativeRef.current;
      if (typeof value === 'string' && value !== lastNativeText) {
        setLastNativeText(value);
        if (node != null) {
          Commands.setText(node, mostRecentEventCount, value);
        }
      }
    }, [value, lastNativeText, mostRecentEventCount]);

    useImperativeHandle(
      ref,
      () => ({
        focus: () => {
          const node = nativeRef.current;
          if (node != null) Commands.focus(node);
        },
        blur: () => {
          const node = nativeRef.current;
          if (node != null) Commands.blur(node);
        },
        clear: () => {
          const node = nativeRef.current;
          if (node != null) Commands.clear(node);
        },
        isFocused: () => focused.current,
      }),
      []
    );

    const handleChange = useCallback(
      (event: NativeSyntheticEvent<NativeChangeEvent>) => {
        const { text, eventCount } = event.nativeEvent;
        setMostRecentEventCount(eventCount);
        setLastNativeText(text);
        onChange?.(event);
        onChangeText?.(text);
      },
      [onChange, onChangeText]
    );

    const handleFocus = useCallback(
      (event: NativeSyntheticEvent<NativeTextEvent>) => {
        focused.current = true;
        focusRegistry.focused(nativeRef.current);
        onFocus?.(event);
      },
      [onFocus]
    );

    const handleBlur = useCallback(
      (event: NativeSyntheticEvent<NativeTextEvent>) => {
        focused.current = false;
        focusRegistry.blurred(nativeRef.current);
        onBlur?.(event);
      },
      [onBlur]
    );

    const handleSubmit = useCallback(
      (event: NativeSyntheticEvent<NativeTextEvent>) => {
        onSubmitEditing?.(event);
      },
      [onSubmitEditing]
    );

    const handleCancel = useCallback(() => {
      onCancel?.();
    }, [onCancel]);

    const handleTrailingIconPress = useCallback(() => {
      onTrailingIconPress?.();
    }, [onTrailingIconPress]);

    const nativeTrailingIcon = useMemo(
      () => resolveIcon(trailingIcon),
      [trailingIcon]
    );

    const showsCancelButton = ios?.showsCancelButton;
    const nativeIOS = useMemo(
      () => ({ cancelButton: cancelButtonMode(showsCancelButton) }),
      [showsCancelButton]
    );

    return (
      <NativeSearchField
        ref={nativeRef}
        initialText={value ?? defaultValue ?? ''}
        placeholder={placeholder ?? ''}
        submitBehavior={
          submitBehavior === 'submit' ? 'submit' : 'blurAndSubmit'
        }
        interactivity={editable === false ? 'disabled' : 'enabled'}
        autoFocus={autoFocus ? 'focus' : 'none'}
        spokenLabel={accessibilityLabel ?? ''}
        trailingIcon={nativeTrailingIcon}
        trailingIconTestID={trailingIconTestID ?? ''}
        trailingIconSpokenLabel={trailingIconAccessibilityLabel ?? ''}
        tintColor={tintColor}
        containerColor={containerColor}
        textColor={textColor}
        placeholderTextColor={placeholderTextColor}
        maxFontSizeMultiplier={maxFontSizeMultiplier ?? 0}
        ios={nativeIOS}
        onFieldChange={handleChange}
        onFieldFocus={handleFocus}
        onFieldBlur={handleBlur}
        onFieldSubmit={onSubmitEditing ? handleSubmit : undefined}
        onCancelPress={onCancel ? handleCancel : undefined}
        onTrailingIconPress={
          onTrailingIconPress ? handleTrailingIconPress : undefined
        }
        {...viewProps}
      />
    );
  }
);

SearchField.displayName = 'SearchField';
