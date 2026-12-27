import { withWebComponent } from './PlatformComponentsProvider';
import { useRadioButtonSelection } from '../radioButtonGroupContext';
import type { WebComponents } from '../webComponents';
import { ActionSheet as DefaultActionSheet } from './ActionSheet';
import { Button as DefaultButton } from './Button';
import { ButtonGroup as DefaultButtonGroup } from './ButtonGroup';
import { SplitButton as DefaultSplitButton } from './SplitButton';
import { Chip as DefaultChip, ChipGroup as DefaultChipGroup } from './Chip';
import {
  Checkbox as DefaultCheckbox,
  RadioButton as DefaultRadioButton,
  RadioGroup as DefaultRadioGroup,
} from './Checkbox';
import { DatePicker as DefaultDatePicker } from './DatePicker';
import { DateRangePicker as DefaultDateRangePicker } from './DateRangePicker';
import { Dialog as DefaultDialog } from './Dialog';
import { FloatingActionButton as DefaultFloatingActionButton } from './FloatingActionButton';
import {
  FormSection as DefaultFormSection,
  FormSectionRow,
  WEB_CARD_CORNER_RADIUS,
} from './FormSection';
import { GlassDisclosure as DefaultGlassDisclosure } from './GlassDisclosure';
import { NavigationRail as DefaultNavigationRail } from './NavigationRail';
import { Popover as DefaultPopover } from './Popover';
import { ProgressIndicator as DefaultProgressIndicator } from './ProgressIndicator';
import { SearchField as DefaultSearchField } from './SearchField';
import { SegmentedControl as DefaultSegmentedControl } from './SegmentedControl';
import { SelectionMenu as DefaultSelectionMenu } from './SelectionMenu';
import { Switch as DefaultSwitch } from './Switch';
import { TabBar as DefaultTabBar } from './TabBar';
import { TextField as DefaultTextField } from './TextField';
import {
  ContextMenu as DefaultContextMenu,
  FloatingToolbar as DefaultFloatingToolbar,
  LiquidGlass as DefaultLiquidGlass,
  LiquidGlassContainer as DefaultLiquidGlassContainer,
} from './containers';

// Explicit types keep published declarations tied to a resolvable type import.
export const ActionSheet: WebComponents['ActionSheet'] = withWebComponent(
  'ActionSheet',
  DefaultActionSheet
);
export const Button: WebComponents['Button'] = withWebComponent(
  'Button',
  DefaultButton
);
export const ButtonGroup: WebComponents['ButtonGroup'] = withWebComponent(
  'ButtonGroup',
  DefaultButtonGroup
);
export const SplitButton: WebComponents['SplitButton'] = withWebComponent(
  'SplitButton',
  DefaultSplitButton
);
export const Chip: WebComponents['Chip'] = withWebComponent(
  'Chip',
  DefaultChip
);
export const ChipGroup: WebComponents['ChipGroup'] = withWebComponent(
  'ChipGroup',
  DefaultChipGroup
);
export const Checkbox: WebComponents['Checkbox'] = withWebComponent(
  'Checkbox',
  DefaultCheckbox
);
export const RadioGroup: WebComponents['RadioGroup'] = withWebComponent(
  'RadioGroup',
  DefaultRadioGroup
);
// A RadioButton's selection comes from its RadioButtonGroup before an app's
// own web implementation sees the props, so a replacement gets the plain
// `selected` / `onSelect` contract.
const RadioButtonImplementation = withWebComponent(
  'RadioButton',
  DefaultRadioButton
);
export const RadioButton: WebComponents['RadioButton'] = function RadioButton(
  props
) {
  const { selected, onSelect } = useRadioButtonSelection(props);
  return (
    <RadioButtonImplementation
      {...props}
      selected={selected}
      onSelect={onSelect}
    />
  );
};
export const DatePicker: WebComponents['DatePicker'] = withWebComponent(
  'DatePicker',
  DefaultDatePicker
);
export const DateRangePicker: WebComponents['DateRangePicker'] =
  withWebComponent('DateRangePicker', DefaultDateRangePicker);
export const Dialog: WebComponents['Dialog'] = withWebComponent(
  'Dialog',
  DefaultDialog
);
export const FloatingActionButton: WebComponents['FloatingActionButton'] =
  withWebComponent('FloatingActionButton', DefaultFloatingActionButton);
export const NavigationRail: WebComponents['NavigationRail'] = withWebComponent(
  'NavigationRail',
  DefaultNavigationRail
);
export const Popover: WebComponents['Popover'] = withWebComponent(
  'Popover',
  DefaultPopover
);
export const ProgressIndicator: WebComponents['ProgressIndicator'] =
  withWebComponent('ProgressIndicator', DefaultProgressIndicator);
export const SegmentedControl: WebComponents['SegmentedControl'] =
  withWebComponent('SegmentedControl', DefaultSegmentedControl);
export const SelectionMenu: WebComponents['SelectionMenu'] = withWebComponent(
  'SelectionMenu',
  DefaultSelectionMenu
);
export const Switch: WebComponents['Switch'] = withWebComponent(
  'Switch',
  DefaultSwitch
);
export const TabBar: WebComponents['TabBar'] = withWebComponent(
  'TabBar',
  DefaultTabBar
);
export const TextField: WebComponents['TextField'] = withWebComponent(
  'TextField',
  DefaultTextField
);
export const SearchField: WebComponents['SearchField'] = withWebComponent(
  'SearchField',
  DefaultSearchField
);
export const ContextMenu: WebComponents['ContextMenu'] = withWebComponent(
  'ContextMenu',
  DefaultContextMenu
);
export const FloatingToolbar: WebComponents['FloatingToolbar'] =
  withWebComponent('FloatingToolbar', DefaultFloatingToolbar);
export const FormSection: WebComponents['FormSection'] & {
  Row: typeof FormSectionRow;
  defaultCornerRadius: number;
} = Object.assign(withWebComponent('FormSection', DefaultFormSection), {
  Row: FormSectionRow,
  defaultCornerRadius: WEB_CARD_CORNER_RADIUS,
});
export { FormSectionRow };
export const GlassDisclosure: WebComponents['GlassDisclosure'] =
  withWebComponent('GlassDisclosure', DefaultGlassDisclosure);
export const LiquidGlass: WebComponents['LiquidGlass'] = withWebComponent(
  'LiquidGlass',
  DefaultLiquidGlass
);
export const LiquidGlassContainer: WebComponents['LiquidGlassContainer'] =
  withWebComponent('LiquidGlassContainer', DefaultLiquidGlassContainer);
