// web/TextField.tsx
import React, {
  forwardRef,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

import type {
  TextFieldChangeEvent,
  TextFieldEvent,
  TextFieldProps,
  TextFieldRef,
} from '../TextField';
import { resolveSubmitBehavior } from '../submitBehavior';
import { Icon } from './Icon';
import {
  cssFontFamily,
  usePrimaryColor,
  useWebFont,
  useWebFontOverride,
} from './shared';

const ERROR_COLOR = '#B3261E';
const MUTED_COLOR = 'rgba(128, 128, 128, 1)';
const OUTLINE_COLOR = 'rgba(128, 128, 128, 0.5)';

function textEvent(text: string): TextFieldEvent {
  return { nativeEvent: { text } } as TextFieldEvent;
}

/**
 * A text input with the TextField extras around it: a label above, prefix and
 * suffix, icons, a clear button, a password toggle, and supporting, error and
 * counter text below.
 */
export const TextField = forwardRef<TextFieldRef, TextFieldProps>(
  function TextFieldComponent(props, ref): React.ReactElement {
    const {
      value,
      defaultValue,
      onChangeText,
      onChange,
      onFocus,
      onBlur,
      onSubmitEditing,
      submitBehavior,
      onSelectionChange,
      selection,
      label,
      placeholder,
      supportingText,
      error,
      supportingTextTestID,
      reserveSupportingText,
      prefix,
      suffix,
      leadingIcon,
      trailingIcon,
      onTrailingIconPress,
      leadingIconTestID,
      leadingIconAccessibilityLabel,
      trailingIconTestID,
      trailingIconAccessibilityLabel,
      onPress,
      activeColor,
      outlineColor,
      errorColor,
      containerColor,
      textColor,
      placeholderTextColor,
      maxFontSizeMultiplier,
      textAlign,
      minLines,
      maxLines,
      minFieldHeight,
      fieldPaddingHorizontal,
      clearButtonMode = 'never',
      passwordToggle,
      showCharacterCount,
      maxLength,
      keyboardType,
      returnKeyType,
      autoCapitalize,
      autoCorrect,
      secureTextEntry,
      multiline,
      editable = true,
      autoFocus,
      selectTextOnFocus,
      autoComplete,
      keyboardAppearance,
      textStyle,
      accessibilityLabel,
      ios,
      android,
      style,
      testID,
      ...viewProps
    } = props;

    const primary = usePrimaryColor();
    const font = useWebFont();
    // The React Native Text around the input: the provider's family, else
    // React Native Web's own font as before
    const textFont = useWebFontOverride();
    const textFontStyle = textFont ? { fontFamily: textFont } : null;
    const inputRef = useRef<React.ComponentRef<typeof TextInput> | null>(null);
    const eventCount = useRef(0);
    const [uncontrolledText, setUncontrolledText] = useState(
      defaultValue ?? ''
    );
    const [focused, setFocused] = useState(false);
    const [revealed, setRevealed] = useState(false);

    const text = value ?? uncontrolledText;
    const errorText = typeof error === 'string' ? error : undefined;
    const invalid = error !== undefined && error !== false && error !== '';

    const changeText = (next: string) => {
      setUncontrolledText(next);
      eventCount.current += 1;
      onChangeText?.(next);
      onChange?.({
        nativeEvent: { text: next, eventCount: eventCount.current },
      } as TextFieldChangeEvent);
    };

    useImperativeHandle(ref, () => ({
      focus: () => inputRef.current?.focus(),
      blur: () => inputRef.current?.blur(),
      clear: () => changeText(''),
      isFocused: () => inputRef.current?.isFocused() ?? false,
      setSelection: (start: number, end?: number) => {
        // react-native-web's TextInput ref is the DOM input
        const node = inputRef.current as unknown as {
          setSelectionRange?: (start: number, end: number) => void;
        } | null;
        node?.setSelectionRange?.(start, end ?? start);
      },
    }));

    // The keyboard toolbar and password rules are iOS only
    const returnKey = resolveSubmitBehavior(submitBehavior, multiline);
    // react-native-web submits a multi-line field only when it also blurs;
    // Enter without Shift submits one that keeps focus
    const submitsOnEnter = multiline && returnKey === 'submit';

    const showClear =
      editable &&
      text.length > 0 &&
      (clearButtonMode === 'always' ||
        (clearButtonMode === 'while-editing' && focused) ||
        (clearButtonMode === 'unless-editing' && !focused));

    const errorTint = errorColor ?? ERROR_COLOR;
    const accent = invalid
      ? errorTint
      : focused
        ? (activeColor ?? primary)
        : undefined;
    // A read-only field with onPress acts as a button
    const actsAsButton = !editable && onPress != null;
    // A disabled Pressable marks every focusable descendant aria-disabled.
    // Editable inputs need a neutral container, including their icon actions.
    // https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-disabled
    const FieldContainer = actsAsButton ? Pressable : View;
    const lineHeight = (textStyle?.fontSize ?? 16) * 1.25;
    const bottomText = errorText ?? supportingText;
    const counter = showCharacterCount
      ? maxLength !== undefined
        ? `${text.length} / ${maxLength}`
        : `${text.length}`
      : undefined;

    return (
      <View {...viewProps} style={[{ gap: 4 }, style]}>
        {label ? (
          <Text
            style={[
              { fontSize: 13, color: accent ?? MUTED_COLOR },
              textFontStyle,
            ]}
          >
            {label}
          </Text>
        ) : null}
        <FieldContainer
          onPress={actsAsButton ? onPress : undefined}
          accessibilityLabel={
            actsAsButton ? (accessibilityLabel ?? label) : undefined
          }
          role={actsAsButton ? 'button' : undefined}
          style={{
            flexDirection: 'row',
            alignItems: multiline ? 'flex-start' : 'center',
            gap: 8,
            minHeight: minFieldHeight ?? 40,
            paddingHorizontal: fieldPaddingHorizontal ?? 12,
            borderWidth: 1,
            borderRadius: 8,
            borderColor: accent ?? outlineColor ?? OUTLINE_COLOR,
            backgroundColor: containerColor,
            opacity: editable || actsAsButton ? 1 : 0.6,
            cursor: actsAsButton ? 'pointer' : undefined,
          }}
        >
          <View
            testID={leadingIconTestID}
            accessibilityLabel={leadingIconAccessibilityLabel}
          >
            <Icon icon={leadingIcon} color={MUTED_COLOR} />
          </View>
          {prefix ? (
            <Text style={[{ color: MUTED_COLOR }, textFontStyle]}>
              {prefix}
            </Text>
          ) : null}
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
            onSubmitEditing={
              multiline && returnKey !== 'blurAndSubmit'
                ? undefined
                : () => onSubmitEditing?.(textEvent(text))
            }
            submitBehavior={returnKey}
            blurOnSubmit={returnKey === 'blurAndSubmit'}
            onKeyPress={
              submitsOnEnter
                ? (event) => {
                    const { key, shiftKey } = event.nativeEvent as {
                      key: string;
                      shiftKey?: boolean;
                    };
                    if (key !== 'Enter' || shiftKey) return;
                    event.preventDefault();
                    onSubmitEditing?.(textEvent(text));
                  }
                : undefined
            }
            selection={
              selection
                ? {
                    start: selection.start,
                    end: selection.end ?? selection.start,
                  }
                : undefined
            }
            onSelectionChange={onSelectionChange}
            placeholder={placeholder}
            placeholderTextColor={placeholderTextColor}
            maxLength={maxLength}
            keyboardType={keyboardType}
            returnKeyType={returnKeyType === 'none' ? undefined : returnKeyType}
            autoCapitalize={autoCapitalize}
            autoCorrect={autoCorrect}
            secureTextEntry={secureTextEntry && !revealed}
            multiline={multiline}
            numberOfLines={multiline ? minLines : undefined}
            editable={editable}
            // A read-only field is disabled, as on iOS and Android (its
            // button stand-in stays enabled)
            aria-disabled={!editable && !actsAsButton ? true : undefined}
            pointerEvents={actsAsButton ? 'none' : undefined}
            tabIndex={actsAsButton ? -1 : undefined}
            autoFocus={autoFocus}
            selectTextOnFocus={selectTextOnFocus}
            autoComplete={autoComplete}
            accessibilityLabel={accessibilityLabel ?? label}
            aria-invalid={invalid}
            style={{
              flex: 1,
              minWidth: 0,
              paddingVertical: 8,
              maxHeight:
                multiline && maxLines ? lineHeight * maxLines + 16 : undefined,
              textAlign,
              color: textColor,
              fontSize: textStyle?.fontSize ?? 16,
              fontFamily: textStyle?.fontFamily
                ? cssFontFamily(textStyle.fontFamily)
                : font,
              fontWeight: textStyle?.fontWeight,
              fontStyle: textStyle?.fontStyle,
              outlineWidth: 0,
            }}
          />
          {suffix ? (
            <Text style={[{ color: MUTED_COLOR }, textFontStyle]}>
              {suffix}
            </Text>
          ) : null}
          {showClear ? (
            <FieldButton label="Clear text" onPress={() => changeText('')}>
              ✕
            </FieldButton>
          ) : null}
          {passwordToggle ? (
            <FieldButton
              label={revealed ? 'Hide password' : 'Show password'}
              onPress={() => setRevealed((r) => !r)}
            >
              {revealed ? 'Hide' : 'Show'}
            </FieldButton>
          ) : null}
          {trailingIcon ? (
            onTrailingIconPress ? (
              <Pressable
                role="button"
                testID={trailingIconTestID}
                accessibilityLabel={trailingIconAccessibilityLabel}
                onPress={onTrailingIconPress}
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
        </FieldContainer>
        {bottomText || counter || reserveSupportingText ? (
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Text
              testID={supportingTextTestID}
              style={[
                {
                  flex: 1,
                  fontSize: 12,
                  // A reserved line keeps one line's height while it's empty
                  minHeight: 15,
                  color: errorText ? errorTint : MUTED_COLOR,
                },
                textFontStyle,
              ]}
            >
              {bottomText ?? ''}
            </Text>
            {counter ? (
              <Text
                style={[{ fontSize: 12, color: MUTED_COLOR }, textFontStyle]}
              >
                {counter}
              </Text>
            ) : null}
          </View>
        ) : null}
      </View>
    );
  }
);

function FieldButton({
  label,
  onPress,
  children,
}: {
  label: string;
  onPress: () => void;
  children: React.ReactNode;
}): React.ReactElement {
  const font = useWebFont();
  return (
    <button
      type="button"
      aria-label={label}
      // Keep focus in the input, so a clear button shown only while editing
      // is still there when the click lands.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onPress}
      style={{
        padding: '4px 6px',
        border: 'none',
        borderRadius: 4,
        fontFamily: font,
        fontSize: 13,
        color: MUTED_COLOR,
        backgroundColor: 'transparent',
        cursor: 'pointer',
      }}
    >
      {children}
    </button>
  );
}
