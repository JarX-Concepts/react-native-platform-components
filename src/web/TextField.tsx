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
  FIELD_ERROR_COLOR as ERROR_COLOR,
  FIELD_MUTED_COLOR as MUTED_COLOR,
  FIELD_OUTLINE_COLOR as OUTLINE_COLOR,
  FieldLabel,
  FieldSupportingLine,
  useFieldTextFont,
} from './fieldText';
import { cssFontFamily, usePrimaryColor, useWebFont } from './shared';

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
      showPasswordAccessibilityLabel,
      hidePasswordAccessibilityLabel,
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
      web,
      style,
      testID,
      ...viewProps
    } = props;

    const primary = usePrimaryColor();
    const font = useWebFont();
    // The React Native Text around the input: the provider's family, else
    // React Native Web's own font as before
    const textFontStyle = useFieldTextFont();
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
    const counter = showCharacterCount
      ? maxLength !== undefined
        ? `${text.length} / ${maxLength}`
        : `${text.length}`
      : undefined;

    return (
      <View {...viewProps} style={[{ gap: 4 }, style]}>
        <FieldLabel text={label} color={accent} />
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
            <FieldButton
              label={web?.clearButtonAccessibilityLabel ?? 'Clear text'}
              onPress={() => changeText('')}
            >
              ✕
            </FieldButton>
          ) : null}
          {passwordToggle ? (
            // An eye, as on iOS and Android, so no untranslated word is
            // drawn; the labels are the app's, else English
            <FieldButton
              label={
                revealed
                  ? (hidePasswordAccessibilityLabel ?? 'Hide password')
                  : (showPasswordAccessibilityLabel ?? 'Show password')
              }
              onPress={() => setRevealed((r) => !r)}
            >
              <EyeIcon crossed={revealed} />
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
        <FieldSupportingLine
          supportingText={supportingText}
          errorText={errorText}
          errorColor={errorTint}
          reserved={reserveSupportingText}
          lineTestID={supportingTextTestID}
          counter={counter}
        />
      </View>
    );
  }
);

/** Material's visibility icons: an eye, crossed out while the text shows. */
const EYE_PATH =
  'M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5zM12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z';
const EYE_OFF_PATH =
  'M12 7c2.76 0 5 2.24 5 5 0 .65-.13 1.26-.36 1.83l2.92 2.92c1.51-1.26 2.7-2.89 3.43-4.75-1.73-4.39-6-7.5-11-7.5-1.4 0-2.74.25-3.98.7l2.16 2.16C10.74 7.13 11.35 7 12 7zM2 4.27l2.28 2.28.46.46C3.08 8.3 1.78 10.02 1 12c1.73 4.39 6 7.5 11 7.5 1.55 0 3.03-.3 4.38-.84l.42.42L19.73 22 21 20.73 3.27 3 2 4.27zM7.53 9.8l1.55 1.55c-.05.21-.08.43-.08.65 0 1.66 1.34 3 3 3 .22 0 .44-.03.65-.08l1.55 1.55c-.67.33-1.41.53-2.2.53-2.76 0-5-2.24-5-5 0-.79.2-1.53.53-2.2zm4.31-.78l3.15 3.15.02-.16c0-1.66-1.34-3-3-3l-.17.01z';

function EyeIcon({ crossed }: { crossed: boolean }): React.ReactElement {
  return (
    <svg
      width={18}
      height={18}
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      focusable="false"
      style={{ display: 'block' }}
    >
      <path d={crossed ? EYE_OFF_PATH : EYE_PATH} />
    </svg>
  );
}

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
