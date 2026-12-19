// web/SelectionMenu.tsx
import React, { useId } from 'react';
import { View } from 'react-native';

import type { SelectionMenuProps } from '../SelectionMenu';
import { ModalDialog } from './ModalDialog';
import { Icon } from './Icon';
import {
  FIELD_ERROR_COLOR,
  FieldLabel,
  FieldSupportingLine,
} from './fieldText';
import { cssColor, eventValue, usePrimaryColor, useWebFont } from './shared';

/**
 * `embedded` renders a `<select>` (labels only) carrying the `testID`, with
 * the `label` above it and the supporting or error line below, as the web
 * `TextField` draws them; `containerColor` fills it. Browsers scale text with
 * page zoom, so `maxFontSizeMultiplier` is ignored.
 * `modal` stays headless like on native: while `visible`, it opens the options in a `<dialog>`, with their
 * image icons and subtitles; picking one calls `onSelect`, and Escape or a
 * click outside calls `onRequestClose`. `android.searchable` is ignored.
 */
export function SelectionMenu(props: SelectionMenuProps): React.ReactElement {
  const {
    options,
    selected,
    disabled,
    placeholder,
    accessibilityLabel,
    presentation = 'modal',
    visible,
    onSelect,
    onRequestClose,
    minFieldHeight,
    fieldPaddingHorizontal,
    label: fieldLabel,
    supportingText,
    error,
    supportingTextTestID,
    reserveSupportingText,
    errorColor,
    containerColor,
    maxFontSizeMultiplier,
    ios,
    android,
    testID,
    style,
    ...viewProps
  } = props;

  const primary = usePrimaryColor();
  const font = useWebFont();
  const lineId = useId();
  // The modal menu has no field, so no field label
  const label =
    accessibilityLabel ??
    (presentation === 'embedded' && fieldLabel ? fieldLabel : undefined) ??
    placeholder ??
    'Select an option';

  const select = (index: number) => {
    const option = options[index];
    if (option && !disabled && !option.disabled)
      onSelect?.(option.data, option.label, index);
  };

  if (presentation === 'embedded') {
    const errorText = typeof error === 'string' ? error : undefined;
    const invalid = error !== undefined && error !== false && error !== '';
    const errorTint = errorColor ?? FIELD_ERROR_COLOR;
    const describedBy =
      (errorText ?? supportingText) ? `${lineId}-line` : undefined;
    return (
      <View
        {...viewProps}
        style={[
          fieldLabel || describedBy || reserveSupportingText
            ? { gap: 4 }
            : null,
          style,
        ]}
      >
        <FieldLabel text={fieldLabel} color={invalid ? errorTint : undefined} />
        {/* The testID is on the <select>, which has the label and the clicks */}
        <select
          data-testid={testID}
          aria-label={label}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          value={selected ?? ''}
          disabled={disabled}
          onChange={(event) => {
            const data = eventValue(event);
            select(options.findIndex((o) => o.data === data));
          }}
          style={{
            boxSizing: 'border-box',
            width: '100%',
            minHeight: minFieldHeight || 40,
            padding: `0 ${fieldPaddingHorizontal ?? 8}px`,
            border: `1px solid ${
              invalid
                ? cssColor(errorTint)
                : 'color-mix(in srgb, CanvasText 30%, transparent)'
            }`,
            borderRadius: 8,
            fontFamily: font,
            fontSize: 16,
            color: 'inherit',
            backgroundColor: cssColor(containerColor) ?? 'transparent',
            accentColor: primary,
          }}
        >
          {selected === null ? (
            <option value="" disabled>
              {placeholder ?? ''}
            </option>
          ) : null}
          {options.map((option) => (
            <option
              key={option.data}
              value={option.data}
              disabled={option.disabled}
            >
              {option.label}
            </option>
          ))}
        </select>
        <FieldSupportingLine
          supportingText={supportingText}
          errorText={errorText}
          errorColor={errorTint}
          reserved={reserveSupportingText}
          lineTestID={supportingTextTestID}
          lineId={describedBy}
        />
      </View>
    );
  }

  const dismiss = () => onRequestClose?.();

  return (
    <View {...viewProps} style={style} testID={testID}>
      {visible && !disabled ? (
        <ModalDialog label={label} onDismiss={dismiss}>
          <div
            role="listbox"
            aria-label={label}
            style={{ display: 'flex', flexDirection: 'column', minWidth: 200 }}
          >
            {options.map((option, index) => {
              const isSelected = option.data === selected;
              return (
                <button
                  key={option.data}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  disabled={option.disabled}
                  autoFocus={
                    !option.disabled &&
                    (isSelected ||
                      (selected === null &&
                        index === options.findIndex((item) => !item.disabled)))
                  }
                  onClick={() => select(index)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    minHeight: 44,
                    padding: '0 12px',
                    border: 'none',
                    borderRadius: 8,
                    fontFamily: font,
                    fontSize: 16,
                    fontWeight: isSelected ? 600 : 400,
                    textAlign: 'start',
                    color: isSelected ? primary : 'inherit',
                    backgroundColor: 'transparent',
                    cursor: 'pointer',
                  }}
                >
                  <Icon
                    icon={option.icon}
                    color={isSelected ? primary : 'CanvasText'}
                  />
                  <span style={{ display: 'flex', flexDirection: 'column' }}>
                    <span>{option.label}</span>
                    {option.subtitle ? (
                      <span style={{ fontSize: 13, opacity: 0.7 }}>
                        {option.subtitle}
                      </span>
                    ) : null}
                  </span>
                </button>
              );
            })}
          </div>
        </ModalDialog>
      ) : null}
    </View>
  );
}
