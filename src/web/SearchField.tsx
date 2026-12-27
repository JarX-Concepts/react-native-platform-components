// web/SearchField.tsx
import React, {
  forwardRef,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { Pressable, TextInput, View } from 'react-native';

import type {
  SearchFieldChangeEvent,
  SearchFieldEvent,
  SearchFieldProps,
  SearchFieldRef,
} from '../SearchField';
import { Icon } from './Icon';
import { FIELD_MUTED_COLOR as MUTED_COLOR } from './fieldText';
import { cssColor, usePrimaryColor, useWebFont } from './shared';

function textEvent(text: string): SearchFieldEvent {
  return { nativeEvent: { text } } as SearchFieldEvent;
}

/** A light fill that reads on light and dark pages, as the native fields' gray. */
const CONTAINER_COLOR = 'rgba(128, 128, 128, 0.14)';

/**
 * A search input (react-native-web renders `keyboardType="web-search"` as
 * `<input type="search">`, with the browser's own clear button and the
 * search enter key) in a rounded box with a leading magnifying glass and the
 * optional trailing action, shown while the field is empty. The input
 * carries the `testID`. The iOS Cancel button has no web counterpart.
 */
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
      editable = true,
      autoFocus,
      trailingIcon,
      onTrailingIconPress,
      trailingIconTestID,
      trailingIconAccessibilityLabel,
      tintColor,
      containerColor,
      textColor,
      placeholderTextColor,
      // Browsers scale text with page zoom, which has no cap
      maxFontSizeMultiplier: _maxFontSizeMultiplier,
      accessibilityLabel,
      // iOS only: the search bar's Cancel button
      onCancel: _onCancel,
      ios: _ios,
      style,
      testID,
      ...viewProps
    } = props;

    const primary = usePrimaryColor();
    const font = useWebFont();
    const inputRef = useRef<React.ComponentRef<typeof TextInput> | null>(null);
    const eventCount = useRef(0);
    const [uncontrolledText, setUncontrolledText] = useState(
      defaultValue ?? ''
    );
    const [focused, setFocused] = useState(false);

    const text = value ?? uncontrolledText;

    const changeText = (next: string) => {
      setUncontrolledText(next);
      eventCount.current += 1;
      onChangeText?.(next);
      onChange?.({
        nativeEvent: { text: next, eventCount: eventCount.current },
      } as SearchFieldChangeEvent);
    };

    useImperativeHandle(ref, () => ({
      focus: () => inputRef.current?.focus(),
      blur: () => inputRef.current?.blur(),
      clear: () => changeText(''),
      isFocused: () => inputRef.current?.isFocused() ?? false,
    }));

    const blurAndSubmit = submitBehavior !== 'submit';
    const showTrailing = trailingIcon != null && text.length === 0;

    return (
      <View
        {...viewProps}
        style={[
          {
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            minHeight: 40,
            paddingHorizontal: 12,
            borderRadius: 20,
            borderWidth: 2,
            // The focus ring of the browser's input is off; the box shows it
            borderColor: focused
              ? (cssColor(tintColor) ?? primary)
              : 'transparent',
            backgroundColor: containerColor ?? CONTAINER_COLOR,
            opacity: editable ? 1 : 0.6,
          },
          style,
        ]}
      >
        <SearchGlyph />
        <TextInput
          ref={inputRef}
          testID={testID}
          value={text}
          onChangeText={changeText}
          onFocus={() => {
            setFocused(true);
            onFocus?.(textEvent(text));
          }}
          onBlur={() => {
            setFocused(false);
            onBlur?.(textEvent(text));
          }}
          onSubmitEditing={() => onSubmitEditing?.(textEvent(text))}
          submitBehavior={blurAndSubmit ? 'blurAndSubmit' : 'submit'}
          blurOnSubmit={blurAndSubmit}
          keyboardType="web-search"
          returnKeyType="search"
          placeholder={placeholder}
          placeholderTextColor={placeholderTextColor}
          editable={editable}
          aria-disabled={!editable ? true : undefined}
          autoFocus={autoFocus}
          accessibilityLabel={accessibilityLabel}
          style={{
            flex: 1,
            minWidth: 0,
            paddingVertical: 8,
            color: textColor,
            fontSize: 16,
            fontFamily: font,
            outlineWidth: 0,
          }}
        />
        {showTrailing ? (
          onTrailingIconPress ? (
            <Pressable
              role="button"
              testID={trailingIconTestID}
              accessibilityLabel={trailingIconAccessibilityLabel}
              onPress={onTrailingIconPress}
              disabled={!editable}
              style={{ padding: 4 }}
            >
              <Icon icon={trailingIcon} color={MUTED_COLOR} />
            </Pressable>
          ) : (
            <View
              testID={trailingIconTestID}
              accessibilityLabel={trailingIconAccessibilityLabel}
            >
              <Icon icon={trailingIcon} color={MUTED_COLOR} />
            </View>
          )
        ) : null}
      </View>
    );
  }
);

/** The leading magnifying glass, decorative: the input is a search box. */
function SearchGlyph(): React.ReactElement {
  return (
    <svg
      width={18}
      height={18}
      viewBox="0 0 24 24"
      aria-hidden="true"
      focusable="false"
      style={{ flexShrink: 0 }}
    >
      <path
        fill={MUTED_COLOR}
        d="M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"
      />
    </svg>
  );
}
