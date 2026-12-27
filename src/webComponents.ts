import type { ComponentType, ReactNode, RefAttributes } from 'react';
import type { ActionSheetProps } from './ActionSheet';
import type { ButtonProps } from './Button';
import type { ButtonGroupProps } from './ButtonGroup';
import type { SplitButtonProps } from './SplitButton';
import type { ChipProps } from './Chip';
import type { ChipGroupProps } from './ChipGroup';
import type { CheckboxProps } from './Checkbox';
import type { RadioButtonProps } from './RadioButton';
import type { RadioGroupProps } from './RadioGroup';
import type { ContextMenuProps } from './ContextMenu';
import type { DatePickerProps, DateRangePickerProps } from './DatePicker';
import type { DialogProps } from './Dialog';
import type { FloatingActionButtonProps } from './FloatingActionButton';
import type { FloatingToolbarProps } from './FloatingToolbar';
import type { FormSectionProps } from './FormSection';
import type { GlassDisclosureProps } from './GlassDisclosure';
import type { LiquidGlassProps } from './LiquidGlass';
import type { LiquidGlassContainerProps } from './LiquidGlassContainer';
import type { NavigationRailProps } from './NavigationRail';
import type { PopoverProps } from './Popover';
import type { ProgressIndicatorProps } from './ProgressIndicator';
import type { SearchFieldProps, SearchFieldRef } from './SearchField';
import type { SegmentedControlProps } from './SegmentedControl';
import type { SelectionMenuProps } from './SelectionMenu';
import type { SwitchProps } from './Switch';
import type { TabBarProps } from './TabBar';
import type { TextFieldProps, TextFieldRef } from './TextField';

/** Public contracts accepted by consumer-supplied web components. */
export interface WebComponentProps {
  ActionSheet: ActionSheetProps;
  Button: ButtonProps;
  ButtonGroup: ButtonGroupProps;
  SplitButton: SplitButtonProps;
  Chip: ChipProps;
  ChipGroup: ChipGroupProps;
  Checkbox: CheckboxProps;
  RadioGroup: RadioGroupProps;
  RadioButton: RadioButtonProps;
  ContextMenu: ContextMenuProps;
  DatePicker: DatePickerProps;
  DateRangePicker: DateRangePickerProps;
  Dialog: DialogProps;
  FloatingActionButton: FloatingActionButtonProps;
  FloatingToolbar: FloatingToolbarProps;
  FormSection: FormSectionProps;
  GlassDisclosure: GlassDisclosureProps;
  LiquidGlass: LiquidGlassProps;
  LiquidGlassContainer: LiquidGlassContainerProps;
  NavigationRail: NavigationRailProps;
  Popover: PopoverProps;
  ProgressIndicator: ProgressIndicatorProps;
  SearchField: SearchFieldProps & RefAttributes<SearchFieldRef>;
  SegmentedControl: SegmentedControlProps;
  SelectionMenu: SelectionMenuProps;
  Switch: SwitchProps;
  TabBar: TabBarProps;
  TextField: TextFieldProps & RefAttributes<TextFieldRef>;
}

/** Implement one or more entries with the same props, callbacks and ref contract. */
export type WebComponents = {
  [Name in keyof WebComponentProps]: ComponentType<WebComponentProps[Name]>;
};

export interface PlatformComponentsProviderProps {
  /** Web overrides for this subtree; ignored on iOS and Android. */
  web?: Partial<WebComponents>;
  /**
   * Font family of the text the built-in web components draw, in their own
   * DOM elements (labels, buttons, inputs, menus, dialogs) and in React
   * Native `Text` (FormSection's header and footer, GlassDisclosure's title
   * and subtitle, TextField's label and supporting text), such as the app's
   * web font: `'Segoe UI'`, or a list like `'Inter, Arial'`. Default:
   * React Native Web's system font stack. A name with spaces is quoted and
   * `sans-serif` is added after a list without a generic family. A
   * component's `labelStyle.fontFamily` (TextField: `textStyle.fontFamily`)
   * still wins. Nested providers inherit it unless they set their own.
   * Web only: ignored on iOS and Android.
   */
  webFontFamily?: string;
  children?: ReactNode;
}
