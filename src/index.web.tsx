// index.web.tsx
//
// Web entry point, for react-native-web. The components render the browser's
// own controls (see src/web). Types come from the native modules as
// type-only exports, which are erased at build time, so the native component
// specs are never imported on web and the two entry points share one API.

export type * from './DatePicker';
export type * from './SelectionMenu';
export type * from './ContextMenu';
export type * from './ActionSheet';
export type * from './Dialog';
export type * from './SegmentedControl';
export type * from './TabBar';
export type * from './FloatingActionButton';
export type * from './NavigationRail';
export type * from './Popover';
export type * from './Button';
export type * from './ButtonGroup';
export type * from './SplitButton';
export type * from './Chip';
export type * from './ChipGroup';
export type * from './Switch';
export type * from './Checkbox';
export type * from './RadioGroup';
export type * from './RadioButton';
export type * from './RadioButtonGroup';
export type * from './FloatingToolbar';
export type * from './FormSection';
export type * from './GlassDisclosure';
export type * from './LiquidGlass';
export type * from './LiquidGlassContainer';
export type * from './ProgressIndicator';
export type * from './ScrollEdgeBar';
export type * from './TextField';
export type * from './SearchField';
export type * from './icons';
export type * from './sharedTypes';
export type * from './haptics';
export type * from './NativeTheme';

export * from './labelStyle';

export type {
  PlatformComponentsProviderProps,
  WebComponents,
  WebComponentProps,
} from './webComponents';
export { PlatformComponentsProvider } from './web/PlatformComponentsProvider';
export { RadioButtonGroup } from './RadioButtonGroup';
export {
  ActionSheet,
  Button,
  ButtonGroup,
  SplitButton,
  Chip,
  ChipGroup,
  Checkbox,
  RadioGroup,
  RadioButton,
  ContextMenu,
  DatePicker,
  DateRangePicker,
  Dialog,
  FloatingActionButton,
  FloatingToolbar,
  FormSection,
  FormSectionRow,
  GlassDisclosure,
  LiquidGlass,
  LiquidGlassContainer,
  NavigationRail,
  Popover,
  ProgressIndicator,
  SearchField,
  SegmentedControl,
  SelectionMenu,
  Switch,
  TabBar,
  TextField,
} from './web/components';
export { isDateRangePickerSupported } from './web/DateRangePicker';
// Outside an iOS FormSection's card the hook does nothing and returns false
export { useFormSectionMessage } from './FormSectionContext';
export {
  isLiquidGlassSupported,
  ScrollEdgeBar,
  scrollEdgeEffectSupported,
} from './web/containers';
export { setNativeTheme, useNativeTheme } from './web/NativeTheme';
