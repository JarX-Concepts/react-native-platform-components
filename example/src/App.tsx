// App.tsx
import React, { useEffect, useMemo, useState } from 'react';
import {
  Appearance,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  SelectionMenu,
  useNativeTheme,
} from 'react-native-platform-components';
import { ActionSheetDemo } from './ActionSheetDemo';
import { ButtonDemo } from './ButtonDemo';
import { ChipDemo } from './ChipDemo';
import { CheckboxDemo } from './CheckboxDemo';
import { ContextMenuDemo } from './ContextMenuDemo';
import { DatePickerDemo } from './DatePickerDemo';
import { DialogDemo } from './DialogDemo';
import { FloatingActionButtonDemo } from './FloatingActionButtonDemo';
import { FloatingToolbarDemo } from './FloatingToolbarDemo';
import { FormSectionDemo } from './FormSectionDemo';
import { GlassDisclosureDemo } from './GlassDisclosureDemo';
import { LiquidGlassDemo } from './LiquidGlassDemo';
import { LongLabelsDemo } from './LongLabelsDemo';
import { NavigationRailDemo } from './NavigationRailDemo';
import { NativeRegressionDemo } from './NativeRegressionDemo';
import { PopoverDemo } from './PopoverDemo';
import { ProgressIndicatorDemo } from './ProgressIndicatorDemo';
import { ScrollEdgeBarDemo } from './ScrollEdgeBarDemo';
import { SearchFieldDemo } from './SearchFieldDemo';
import { SHOWCASE_BRAND, ShowcaseDemo } from './ShowcaseDemo';
import { RadioButtonDemo } from './RadioButtonDemo';
import { SelectionMenuDemo } from './SelectionMenuDemo';
import { SegmentedControlDemo } from './SegmentedControlDemo';
import { SwitchDemo } from './SwitchDemo';
import { TabBarDemo } from './TabBarDemo';
import { TextFieldDemo } from './TextFieldDemo';
import { Screen, useDemoColors } from './DemoUI';
import {
  BRAND_COLORS,
  ThemeDemo,
  type AppearanceSetting,
  type BrandColor,
} from './ThemeDemo';

type DemoKey =
  | 'datePicker'
  | 'selectionMenu'
  | 'contextMenu'
  | 'actionSheet'
  | 'popover'
  | 'dialog'
  | 'segmentedControl'
  | 'tabBar'
  | 'navigationRail'
  | 'button'
  | 'chip'
  | 'switch'
  | 'checkbox'
  | 'radioButton'
  | 'floatingActionButton'
  | 'floatingToolbar'
  | 'formSection'
  | 'glassDisclosure'
  | 'progressIndicator'
  | 'textField'
  | 'searchField'
  | 'liquidGlass'
  | 'scrollEdgeBar'
  | 'longLabels'
  | 'nativeRegressions'
  | 'showcase'
  | 'theme';

const COMPONENT_DEMOS = [
  { label: 'Text Field', data: 'textField' },
  { label: 'Search Field', data: 'searchField' },
  { label: 'Date Picker', data: 'datePicker' },
  { label: 'Selection Menu', data: 'selectionMenu' },
  { label: 'Context Menu', data: 'contextMenu' },
  { label: 'Action Sheet', data: 'actionSheet' },
  { label: 'Popover', data: 'popover' },
  { label: 'Dialog', data: 'dialog' },
  { label: 'Segmented Control', data: 'segmentedControl' },
  { label: 'Tab Bar', data: 'tabBar' },
  { label: 'Navigation Rail', data: 'navigationRail' },
  { label: 'Button', data: 'button' },
  { label: 'Chip', data: 'chip' },
  { label: 'Switch', data: 'switch' },
  { label: 'Checkbox & Radio Group', data: 'checkbox' },
  { label: 'Radio Button', data: 'radioButton' },
  { label: 'Floating Action Button', data: 'floatingActionButton' },
  { label: 'Floating Toolbar', data: 'floatingToolbar' },
  { label: 'Form Section', data: 'formSection' },
  { label: 'Glass Disclosure', data: 'glassDisclosure' },
  { label: 'Progress Indicator', data: 'progressIndicator' },
];

// LiquidGlass and the scroll edge effect are iOS 26+ only, so hide their
// demos on Android
const IOS_ONLY_DEMOS = [
  { label: 'Liquid Glass', data: 'liquidGlass' },
  { label: 'Scroll Edge Bar', data: 'scrollEdgeBar' },
];

const THEME_DEMO = { label: 'Theme', data: 'theme' };

export default function App(): React.ReactElement {
  const colors = useDemoColors();
  const [demo, setDemo] = useState<DemoKey>('datePicker');
  const [demoMenuOpen, setDemoMenuOpen] = useState(false);
  const [brand, setBrand] = useState<BrandColor>('default');
  const [appearance, setAppearance] = useState<AppearanceSetting>('system');

  const demos = useMemo(
    () => [
      ...COMPONENT_DEMOS,
      ...(Platform.OS === 'ios' ? IOS_ONLY_DEMOS : []),
      THEME_DEMO,
      // Translated labels in fixed-width components
      { label: 'Long Labels', data: 'longLabels' },
      { label: 'Native Regressions', data: 'nativeRegressions' },
      // A staged screen for the README visuals and the social card
      { label: 'Showcase', data: 'showcase' },
    ],
    []
  );

  // The native theme is app-wide, so it lives here rather than in ThemeDemo.
  useNativeTheme(
    demo === 'showcase'
      ? { colors: { primary: SHOWCASE_BRAND } }
      : brand === 'default'
        ? null
        : { colors: { primary: BRAND_COLORS[brand] } }
  );

  useEffect(() => {
    Appearance.setColorScheme(appearance === 'system' ? 'auto' : appearance);
  }, [appearance]);

  if (demo === 'showcase') {
    return <ShowcaseDemo onExit={() => setDemo('datePicker')} />;
  }

  return (
    <Screen title="Platform Components" subtitle="Demo">
      <Pressable
        testID="demo-picker"
        accessibilityRole="button"
        accessibilityHint="Choose a demo"
        onPress={() => setDemoMenuOpen(true)}
        style={({ pressed }) => [
          styles.header,
          pressed && styles.headerPressed,
        ]}
      >
        <Text style={[styles.caption, { color: colors.placeholder }]}>
          Platform Components
        </Text>
        <View style={styles.titleRow}>
          <Text
            testID="demo-picker-title"
            style={[styles.title, { color: colors.text }]}
          >
            {demos.find((d) => d.data === demo)?.label}
          </Text>
          <Text style={[styles.chevron, { color: colors.placeholder }]}>▾</Text>
        </View>
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <SelectionMenu
            testID="demo-menu"
            style={styles.menuAnchor}
            options={demos}
            selected={demo}
            presentation="modal"
            visible={demoMenuOpen}
            onSelect={(data) => {
              setDemo(data as DemoKey);
              setDemoMenuOpen(false);
            }}
            onRequestClose={() => setDemoMenuOpen(false)}
          />
        </View>
      </Pressable>

      {demo === 'datePicker' && <DatePickerDemo />}
      {demo === 'selectionMenu' && <SelectionMenuDemo />}
      {demo === 'contextMenu' && <ContextMenuDemo />}
      {demo === 'actionSheet' && <ActionSheetDemo />}
      {demo === 'popover' && <PopoverDemo />}
      {demo === 'dialog' && <DialogDemo />}
      {demo === 'segmentedControl' && <SegmentedControlDemo />}
      {demo === 'tabBar' && <TabBarDemo />}
      {demo === 'navigationRail' && <NavigationRailDemo />}
      {demo === 'button' && <ButtonDemo />}
      {demo === 'chip' && <ChipDemo />}
      {demo === 'switch' && <SwitchDemo />}
      {demo === 'checkbox' && <CheckboxDemo />}
      {demo === 'radioButton' && <RadioButtonDemo />}
      {demo === 'floatingActionButton' && <FloatingActionButtonDemo />}
      {demo === 'floatingToolbar' && <FloatingToolbarDemo />}
      {demo === 'scrollEdgeBar' && <ScrollEdgeBarDemo />}
      {demo === 'formSection' && <FormSectionDemo />}
      {demo === 'glassDisclosure' && <GlassDisclosureDemo />}
      {demo === 'progressIndicator' && <ProgressIndicatorDemo />}
      {demo === 'textField' && <TextFieldDemo />}
      {demo === 'searchField' && <SearchFieldDemo />}
      {demo === 'liquidGlass' && <LiquidGlassDemo />}
      {demo === 'longLabels' && <LongLabelsDemo />}
      {demo === 'nativeRegressions' && <NativeRegressionDemo />}
      {demo === 'theme' && (
        <ThemeDemo
          brand={brand}
          onBrandChange={setBrand}
          appearance={appearance}
          onAppearanceChange={setAppearance}
        />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    alignSelf: 'flex-start',
    marginTop: 4,
    marginBottom: 4,
    marginLeft: 4,
  },
  headerPressed: { opacity: 0.6 },
  caption: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  title: { fontSize: 28, fontWeight: '700' },
  chevron: { fontSize: 20, marginTop: 4 },
  // The menu anchors to this view: the bottom edge of the header.
  menuAnchor: { position: 'absolute', left: 0, right: 0, bottom: 0, height: 1 },
});
