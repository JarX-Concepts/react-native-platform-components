// SelectionMenu.tsx
import React, { useCallback, useMemo } from 'react';
import { Platform, type ColorValue, type ViewProps } from 'react-native';

import { useFormSectionMessage, useFormSectionRow } from './FormSectionContext';
import NativeSelectionMenu, {
  type SelectionMenuNativeOption,
  type SelectionMenuSelectEvent,
} from './SelectionMenuNativeComponent';
import { resolveIcon, type PlatformIcon } from './icons';
import { warnSelectionIdentifiers } from './selectionIdentifiers';

import type { Haptics } from './haptics';
import type { AndroidMaterialMode, Presentation } from './sharedTypes';

/**
 * A single option: a label and its data payload, with an optional icon and
 * second line.
 */
export interface SelectionMenuOption {
  /** Display text */
  label: string;
  /** Unique, non-empty payload returned by `onSelect` and matched by `selected`. */
  data: string;
  /** Keeps the option visible but prevents the user from choosing it. */
  disabled?: boolean;
  /**
   * Secondary text under the label.
   * - iOS: `UIAction.subtitle` in the system menu.
   * - Android: a second line in the rows of the embedded `m3` dropdown.
   *   The modal `PopupMenu` and the `system` Spinner have one line per item,
   *   so it's not shown there.
   */
  subtitle?: string;
  /**
   * Icon next to the label. See {@link PlatformIcon}.
   * - iOS: `UIAction.image`.
   * - Android: the modal `PopupMenu` item icon and a leading icon in the
   *   rows of the embedded `m3` dropdown. The `system` Spinner shows labels
   *   only.
   */
  icon?: PlatformIcon;
}

export interface SelectionMenuProps extends ViewProps {
  /** Options are label + data (payload) */
  options: readonly SelectionMenuOption[];

  /**
   * Controlled selection by the option's `data`.
   * Use `null` for "no selection".
   */
  selected: string | null;

  disabled?: boolean;
  placeholder?: string;

  /**
   * Presentation mode:
   * - 'modal' (default): Headless mode, controlled by `visible` prop.
   * - 'embedded': Native renders its own inline anchor and manages open/close internally.
   */
  presentation?: Presentation;

  /**
   * Modal mode only (presentation === 'modal'):
   * controls whether the native menu UI is presented.
   */
  visible?: boolean;

  /**
   * Haptic played when the user picks an option. Default: none beyond the
   * system menu's own feedback. See {@link Haptics}.
   */
  haptics?: Haptics;

  /**
   * Called when the user selects an option.
   * Receives the selected `data` payload, plus label/index for convenience.
   */
  onSelect?: (data: string, label: string, index: number) => void;

  /**
   * Called when the user dismisses without selecting.
   */
  onRequestClose?: () => void;

  /**
   * Embedded only: smallest height of the field in points (dp), as on
   * `TextField`. Default: 44pt for the borderless iOS button, UIKit's 34pt
   * rounded rect with `ios.borderStyle: 'roundedRect'`, the Material field's
   * 56dp (dense: 48dp) and the Spinner's own height on Android. The extra
   * height goes above and below the text, which stays centered.
   */
  minFieldHeight?: number;

  /**
   * Embedded only: space in points (dp) between the field's sides and its
   * text, as on `TextField`. Default: none for the borderless iOS button, 7pt
   * in the rounded rect, Material's 16dp, and the Spinner's own padding at
   * its start (the end keeps room for the arrow).
   */
  fieldPaddingHorizontal?: number;

  /**
   * Embedded only: the field's label, as on `TextField`.
   * - iOS: a caption above the field (the rounded rect or the pop-up
   *   button). In a `FormSection` row, the label at the row's leading edge
   *   and the value at its trailing edge, as a native form picker (see
   *   `ios.labelPlacement`). It is the field's accessibility label, with
   *   the shown option as its value, unless `accessibilityLabel` is set.
   * - Android `m3`: the Material floating label; the `placeholder` then
   *   shows inside the field only while the label is floated, as on
   *   `TextField`.
   * - Android `system`: the Spinner has no label: it shows the
   *   `placeholder`, else the label, while nothing is selected, as the
   *   platform `TextField` does, and the label is its accessibility label.
   * - Web: a caption above the `<select>`, which it labels.
   */
  label?: string;

  /** Embedded only: helper text below the field, as on `TextField`. */
  supportingText?: string;

  /**
   * Embedded only: error state, as on `TextField`. A string is shown below
   * the field in place of the supporting text; `true` marks the field as
   * invalid and keeps the supporting text, in the error color. With no
   * message and no supporting text, `true` only changes the field's colors
   * and adds nothing below it.
   *
   * In an iOS `FormSection` a string is listed under the card instead, in
   * the section footer, as in UIKit's grouped lists, so the row keeps its
   * height; the field keeps its error colors and its supporting text, and
   * VoiceOver reads the message as the field's hint.
   */
  error?: boolean | string;

  /**
   * Embedded only: test identifier of the line below the field: the
   * supporting text, or the error message in its place. Its text is the
   * message, so `toHaveText` works on it. In an iOS `FormSection`, while
   * the error message is listed under the card, it identifies the message
   * there.
   */
  supportingTextTestID?: string;

  /**
   * Embedded only: keep the line below the field even while it's empty, so
   * an error or supporting text appearing doesn't change the field's height
   * and the form below doesn't move. Default: `false`.
   */
  reserveSupportingText?: boolean;

  /**
   * Embedded only: color of the label, message and (where the field draws
   * an outline in the error state) the outline in the error state. Default:
   * the system red / Material error color.
   */
  errorColor?: ColorValue;

  /**
   * Embedded only: background of the field's box, as on `TextField`: the
   * iOS rounded rect (or the borderless button's area) and the Material
   * dropdown's outlined or filled box. The Android `system` Spinner has no
   * box and ignores it. The host `style.backgroundColor` paints the whole
   * view.
   */
  containerColor?: ColorValue;

  /**
   * Embedded only: largest scale the field's text may reach with the
   * system text size (Dynamic Type / font scale), as on React Native
   * `Text` and `TextField`: `2` caps a 17pt font at 34pt. Unset or `0`: no
   * cap. Applies to the shown option or placeholder, the label and the
   * supporting text; the open menu is the system's and keeps the system
   * size.
   */
  maxFontSizeMultiplier?: number;

  /**
   * iOS-specific configuration.
   */
  ios?: {
    /**
     * Embedded only: `'none'` (default), a borderless pop-up button: the
     * selected option in the tint color, the placeholder in the placeholder
     * color, and a tinted chevron. Or `'roundedRect'`, a field box drawn like
     * `TextField`'s rounded rect, so a picker row lines up with text fields.
     */
    borderStyle?: 'none' | 'roundedRect';

    /**
     * Embedded only: where the `label` sits, as on `TextField`: above the
     * field (default), or in a leading column with the field beside it,
     * the layout of the grouped forms in Contacts and Settings.
     *
     * In a `FormSection` the default is `'leading'`, and a borderless menu
     * is drawn as a native form picker (SwiftUI's menu `Picker` in a
     * `Form`): the label at the row's leading edge at its own width, the
     * value and chevron at the trailing edge, and the value under the label
     * when the two don't fit on one line or the text size is an
     * accessibility size. `labelWidth` and `leadingFallback` don't apply to
     * that row. A `'roundedRect'` menu keeps the leading column of a
     * `TextField` row, with the section's `labelWidth`.
     */
    labelPlacement?: 'above' | 'leading';

    /**
     * Embedded only: width of the leading label column, in points. A
     * borderless menu's `FormSection` row has no column: its label takes
     * its own width. Default: the `FormSection`'s `labelWidth`, else 100.
     */
    labelWidth?: number;

    /**
     * Embedded only: what a `'leading'` label does when it doesn't fit
     * beside the field, as on `TextField`. `'above'` (default) moves it
     * above the field when it is wider than `labelWidth` or the text size
     * setting is an accessibility size, as Apple's lists do. `'none'` keeps
     * the column and wraps the label inside it. A borderless menu's
     * `FormSection` row follows the native form instead.
     */
    leadingFallback?: 'above' | 'none';
  };

  android?: {
    /** Material preference ('system' | 'm3'). */
    material?: AndroidMaterialMode;
    /**
     * Embedded `m3` dropdown only: the field accepts typing and filters the
     * options by label (case-insensitive prefix of the label or of any word
     * in it). Picking an option still goes through `onSelect`, and `selected`
     * stays the source of truth: when the field loses focus, its text goes
     * back to the selected option's label (or empty, showing the
     * placeholder). Default `false`.
     */
    searchable?: boolean;
    /**
     * Embedded `m3` dropdown: the Material 3 exposed dropdown menu style,
     * `'outlined'` (default) or `'filled'`, as `TextField`'s `variant`.
     */
    variant?: 'outlined' | 'filled';
    /** Embedded `m3` dropdown: the dense style, a shorter field. */
    dense?: boolean;
  };

  /**
   * Test identifier.
   * - `embedded`: on the field, the native view that shows the value (or the
   *   placeholder), carries the accessibility label and opens the menu when
   *   tapped: the iOS menu button, the Material dropdown's text field or the
   *   Android Spinner.
   * - `modal`: on the component's own (invisible) view.
   */
  testID?: string;

  /**
   * Label read by screen readers. Embedded, it goes on the field (with the
   * `testID`), and the field's value becomes its accessibility value; by
   * default the field is labeled by what it shows.
   */
  accessibilityLabel?: string;
}

/** Flattens options for native: icons resolved, every field set. */
function normalizeSelectionMenuOptions(
  options: readonly SelectionMenuOption[]
): SelectionMenuNativeOption[] {
  warnSelectionIdentifiers(
    'SelectionMenu',
    options.map((option) => option.data)
  );
  return options.map((option) => ({
    label: option.label,
    data: option.data,
    disabled: option.disabled ? 'true' : 'false',
    subtitle: option.subtitle ?? '',
    ...resolveIcon(option.icon),
  }));
}

function normalizeSelectedData(selected: string | null): string {
  return selected ?? '';
}

function normalizeNativeVisible(
  presentation: Presentation | undefined,
  visible: boolean | undefined
): 'open' | 'closed' | undefined {
  // Embedded mode ignores visible; keep it undefined so native isn't spammed.
  if (presentation === 'embedded') return undefined;
  return visible ? 'open' : 'closed';
}

export function SelectionMenu(props: SelectionMenuProps): React.ReactElement {
  const {
    style,
    options,
    selected,
    disabled,
    placeholder,
    presentation = 'modal',
    visible,
    haptics,
    onSelect,
    onRequestClose,
    minFieldHeight,
    fieldPaddingHorizontal,
    label,
    supportingText,
    error,
    supportingTextTestID,
    reserveSupportingText,
    errorColor,
    containerColor,
    maxFontSizeMultiplier,
    ios,
    android,
    accessibilityLabel,
    ...viewProps
  } = props;

  const embedded = presentation === 'embedded';
  // In an iOS FormSection: the embedded field is 44pt already, so the
  // section's row only adds the rest of its height
  const section = useFormSectionRow(embedded ? 'touchTarget' : null);
  // The error message of an embedded field in an iOS FormSection goes under
  // the card, as a TextField's does
  const inFooter = useFormSectionMessage(
    embedded && error && typeof error === 'string' ? error : null,
    { testID: supportingTextTestID }
  );

  const selectedData = useMemo(
    () => normalizeSelectedData(selected),
    [selected]
  );

  const nativeOptions = useMemo(
    () => normalizeSelectionMenuOptions(options),
    [options]
  );

  const nativeVisible = useMemo(
    () => normalizeNativeVisible(presentation, visible),
    [presentation, visible]
  );

  const handleSelect = useCallback(
    (e: { nativeEvent: SelectionMenuSelectEvent }) => {
      const { index, label: optionLabel, data } = e.nativeEvent;
      const option = options[index];
      if (disabled || !option || option.disabled || option.data !== data)
        return;
      onSelect?.(data, optionLabel, index);
    },
    [disabled, onSelect, options]
  );

  const handleRequestClose = useCallback(() => {
    onRequestClose?.();
  }, [onRequestClose]);

  // Keep android prop stable and codegen-friendly (string unions live in native spec).
  const nativeAndroid = useMemo(() => {
    if (!android) return undefined;
    return {
      material: android.material,
      searchable: android.searchable ? 'true' : 'false',
      variant: android.variant ?? 'outlined',
      density: android.dense ? 'dense' : 'standard',
    };
  }, [android]);

  // An iOS FormSection row: a native form picker ('formRow': the label at
  // the leading edge, the value at the trailing edge), or a rounded-rect
  // menu with TextField's leading label column, the section's labelWidth.
  // Unset outside a section and in modal mode.
  const nativeIos = useMemo(() => {
    const inSection = embedded && section != null;
    if (!ios && !inSection) return undefined;
    const placement = ios?.labelPlacement;
    return {
      borderStyle: ios?.borderStyle ?? 'none',
      labelPlacement: inSection
        ? placement === 'above'
          ? 'above'
          : 'formRow'
        : (placement ?? ''),
      labelWidth: ios?.labelWidth ?? (inSection ? section?.labelWidth : 0) ?? 0,
      leadingFallback: ios?.leadingFallback ?? '',
    };
  }, [ios, embedded, section]);

  // The field around the embedded menu, as on TextField. The modal menu has
  // no field: it gets none of it.
  const field = embedded
    ? {
        label: label ?? '',
        supportingText: supportingText ?? '',
        errorState: error ? 'error' : 'none',
        errorText: typeof error === 'string' ? error : '',
        errorTextDisplay: inFooter ? 'accessibility' : 'inline',
        supportingTextTestID: inFooter ? '' : (supportingTextTestID ?? ''),
        supportingLine: reserveSupportingText ? 'reserved' : 'auto',
        errorColor,
        containerColor,
        maxFontSizeMultiplier: maxFontSizeMultiplier ?? 0,
      }
    : undefined;

  // On Android, force a fresh native view when structural props change so the
  // widget gets a clean measurement cycle (TextInputLayout caches aggressively).
  const remountKey =
    Platform.OS === 'android'
      ? `${presentation}-${android?.material ?? 'system'}-${
          android?.variant ?? 'outlined'
        }-${android?.dense ? 'dense' : 'standard'}`
      : undefined;

  return (
    <NativeSelectionMenu
      key={remountKey}
      style={style}
      options={nativeOptions}
      selectedData={selectedData}
      interactivity={disabled ? 'disabled' : 'enabled'}
      placeholder={placeholder}
      anchorMode={embedded ? 'inline' : 'headless'}
      visible={nativeVisible}
      haptics={haptics ?? ''}
      minFieldHeight={minFieldHeight ?? 0}
      fieldPaddingHorizontal={fieldPaddingHorizontal ?? -1}
      {...field}
      onSelect={onSelect ? handleSelect : undefined}
      onRequestClose={onRequestClose ? handleRequestClose : undefined}
      ios={nativeIos}
      android={nativeAndroid}
      // Embedded, the label goes on the field, which also gets the testID
      // natively; the host view carries neither
      accessibilityLabel={embedded ? undefined : accessibilityLabel}
      spokenLabel={embedded ? (accessibilityLabel ?? '') : ''}
      {...viewProps}
    />
  );
}
