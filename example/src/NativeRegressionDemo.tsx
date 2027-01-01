import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  Animated,
  DynamicColorIOS,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  Button,
  ButtonGroup,
  Checkbox,
  Chip,
  DatePicker,
  FloatingActionButton,
  FloatingToolbar,
  LiquidGlass,
  LiquidGlassContainer,
  NavigationRail,
  RadioGroup,
  SegmentedControl,
  SelectionMenu,
  SplitButton,
  Switch,
  TabBar,
  TextField,
  type PlatformIcon,
  type TextFieldSelection,
  Popover,
} from 'react-native-platform-components';
import { ChipTabs, PillButton, Section, useDemoColors } from './DemoUI';

const CASES = [
  { label: 'Selection', value: 'selection' },
  { label: 'Date', value: 'date' },
  { label: 'Text', value: 'text' },
  { label: 'Options', value: 'options' },
  { label: 'Dropdown', value: 'dropdown' },
  { label: 'Menu unmount', value: 'menu-unmount' },
  { label: 'Popover anchor', value: 'popover-anchor' },
  { label: 'Images', value: 'images' },
  { label: 'Disabled', value: 'disabled' },
  { label: 'Test IDs', value: 'ids' },
  { label: 'Glass fade', value: 'fade' },
  { label: 'Loading', value: 'loading' },
  { label: 'Glass tint', value: 'glass-tint' },
  { label: 'Size', value: 'size' },
  { label: 'Recycle', value: 'recycle' },
  { label: 'Labels', value: 'labels' },
  { label: 'RTL', value: 'rtl' },
  { label: 'Stepper', value: 'stepper' },
] as const;

// #244: loading buttons, in every glass variant and two regular ones, as is,
// with a tint color, disabled, and disabled with custom disabled colors.
// The tint and the custom disabled foreground are magenta, so the spinner
// can be found in a screenshot.
const LOADING_VARIANTS = [
  'prominentGlass',
  'glass',
  'prominentClearGlass',
  'clearGlass',
  'filled',
  'tonal',
] as const;
// The last two start idle and load, disabled, after a press of Submit, as
// a form does while submitting
const LOADING_STATES = [
  'loading',
  'tint',
  'disabled',
  'custom',
  'submit',
  'submit-custom',
] as const;

const SEGMENTS = [
  { label: 'First segment', value: 'first' },
  { label: 'Second segment', value: 'second' },
];
const BUTTONS = [
  { label: 'First button', value: 'first' },
  { label: 'Second button', value: 'second' },
];
const OPTIONS = [
  { label: 'First option', data: 'first' },
  { label: 'Second option', data: 'second' },
];

// Separate data URIs exercise both asynchronous image callbacks without a
// network dependency. Each PNG is a 24-point colored square.
const LEADING_IMAGE: PlatformIcon = {
  type: 'image',
  source: {
    uri: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAAJUlEQVR4nGNQ6n72n5aYYdSCUQtGLRi1YNSCUQtGLRi1YGhYAADpH8jMH5oZfAAAAABJRU5ErkJggg==',
  },
  tinted: false,
};
const TRAILING_IMAGE: PlatformIcon = {
  type: 'image',
  source: {
    uri: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABgAAAAYCAYAAADgdz34AAAAJUlEQVR4nGN4Fav3n5aYYdSCUQtGLRi1YNSCUQtGLRi1YGhYAAArnoVMxz5kxQAAAABJRU5ErkJggg==',
  },
  tinted: false,
};

function Status({ id, children }: { id: string; children: React.ReactNode }) {
  const colors = useDemoColors();
  return (
    <Text testID={id} style={[styles.status, { color: colors.text }]}>
      {children}
    </Text>
  );
}

function ControlledSelectionCases() {
  const [segmentRequest, setSegmentRequest] = useState('none');
  const [groupRequest, setGroupRequest] = useState('none');
  const [menuRequest, setMenuRequest] = useState('none');

  return (
    <Section title="Rejected selection changes">
      <View style={styles.content}>
        <Status id="regression-selection-help">
          Each parent keeps the first choice selected after every request.
        </Status>
        <SegmentedControl
          testID="regression-segments"
          segments={SEGMENTS}
          selectedValue="first"
          onSelect={setSegmentRequest}
        />
        <Status id="regression-segment-request">{segmentRequest}</Status>
        <ButtonGroup
          testID="regression-buttons"
          buttons={BUTTONS}
          selection="single"
          selectedValues={['first']}
          onSelectionChange={(values) => setGroupRequest(values.join(','))}
        />
        <Status id="regression-button-request">{groupRequest}</Status>
        <SelectionMenu
          testID="regression-menu"
          options={OPTIONS}
          selected="first"
          presentation="embedded"
          onSelect={setMenuRequest}
          android={{ material: 'system' }}
        />
        <Status id="regression-menu-request">{menuRequest}</Status>
      </View>
    </Section>
  );
}

function DisabledOptionsCase() {
  const [unavailable, setUnavailable] = useState(true);
  const [modal, setModal] = useState(false);
  const [visible, setVisible] = useState(false);
  const [selected, setSelected] = useState('ready');
  const [reported, setReported] = useState('none');
  return (
    <Section title="Disabled menu options">
      <View style={styles.content}>
        <PillButton
          testID="regression-menu-mode"
          label={modal ? 'Use embedded' : 'Use modal'}
          onPress={() => setModal(!modal)}
        />
        <PillButton
          testID="regression-menu-enable"
          label={unavailable ? 'Enable choice' : 'Disable choice'}
          onPress={() => setUnavailable(!unavailable)}
        />
        {modal && (
          <PillButton
            testID="regression-menu-open"
            label="Open options"
            onPress={() => setVisible(true)}
          />
        )}
        <SelectionMenu
          testID="regression-disabled-menu"
          options={[
            { label: 'Ready choice', data: 'ready' },
            {
              label: 'Unavailable choice',
              data: 'unavailable',
              disabled: unavailable,
            },
            { label: 'Another choice', data: 'another' },
          ]}
          selected={selected}
          presentation={modal ? 'modal' : 'embedded'}
          visible={visible}
          android={{ material: 'system' }}
          onSelect={(data, _label, index) => {
            setSelected(data);
            setReported(`${data}:${index}`);
            setVisible(false);
          }}
          onRequestClose={() => setVisible(false)}
        />
        <Status id="regression-disabled-request">{reported}</Status>
      </View>
    </Section>
  );
}

// The Material exposed dropdown: its list is a modal popup (#233), which
// Espresso, and so Detox, can search and tap like the Spinner's
function MaterialDropdownCase() {
  const [selected, setSelected] = useState('first');
  const [reported, setReported] = useState('none');
  const [calls, setCalls] = useState(0);
  return (
    <Section title="Material dropdown">
      <View style={styles.content}>
        <SelectionMenu
          testID="regression-m3-menu"
          options={OPTIONS}
          selected={selected}
          presentation="embedded"
          android={{ material: 'm3' }}
          onSelect={(data, _label, index) => {
            setSelected(data);
            setReported(`${data}:${index}`);
            setCalls((count) => count + 1);
          }}
        />
        <Status id="regression-m3-request">{reported}</Status>
        <Status id="regression-m3-calls">{String(calls)}</Status>
      </View>
    </Section>
  );
}

// #257: long Material dropdowns, one near the top of the screen and one in
// its lower half, each with an option near the end selected. The list opens
// below the field, or above it when there's no room below, never over it,
// scrolled to the selected option.
const LONG_OPTIONS = Array.from({ length: 50 }, (_, index) => ({
  label: `Option ${index + 1}`,
  data: `option-${index + 1}`,
}));

function LongDropdownCase() {
  const [top, setTop] = useState('option-46');
  const [bottom, setBottom] = useState('option-48');
  return (
    <Section title="Long Material dropdowns">
      <View style={styles.content}>
        <SelectionMenu
          testID="regression-long-top"
          options={LONG_OPTIONS}
          selected={top}
          presentation="embedded"
          label="Top"
          android={{ material: 'm3' }}
          onSelect={(data) => setTop(data)}
        />
        <Status id="regression-long-top-value">{top}</Status>
        <View style={styles.longSpacer} />
        <SelectionMenu
          testID="regression-long-bottom"
          options={LONG_OPTIONS}
          selected={bottom}
          presentation="embedded"
          label="Bottom"
          android={{ material: 'm3' }}
          onSelect={(data) => setBottom(data)}
        />
        <Status id="regression-long-bottom-value">{bottom}</Status>
      </View>
    </Section>
  );
}

function ImageRequestCase() {
  const [account, setAccount] = useState('first');
  const [generation, setGeneration] = useState(0);
  const [cache, setCache] = useState<'default' | 'reload' | 'only-if-cached'>(
    'default'
  );
  return (
    <Section title="Authenticated image requests">
      <View style={styles.content}>
        <Status id="regression-network-help">
          Requires the local E2E image server on port 18763.
        </Status>
        <TextField
          key={generation}
          defaultValue="Authenticated image"
          leadingIcon={{
            type: 'image',
            tinted: false,
            source: {
              uri: `http://${Platform.OS === 'android' ? '10.0.2.2' : 'localhost'}:18763/icon`,
              headers: { Authorization: `Bearer ${account}` },
              method: 'POST',
              body: 'size=small',
              cache,
            },
          }}
          leadingIconTestID="regression-request-image"
          leadingIconAccessibilityLabel="Authenticated icon"
        />
        <Status id="regression-request-account">{account}</Status>
        <PillButton
          testID="regression-request-switch"
          label="Switch account"
          onPress={() => setAccount(account === 'first' ? 'second' : 'first')}
        />
        <PillButton
          testID="regression-request-cache"
          label="Use cached image"
          onPress={() => {
            setCache('only-if-cached');
            setGeneration(generation + 1);
          }}
        />
        <PillButton
          testID="regression-request-reload"
          label="Reload image"
          onPress={() => {
            setCache('reload');
            setGeneration(generation + 1);
          }}
        />
      </View>
    </Section>
  );
}

function MenuImageRequestCase() {
  const [account, setAccount] = useState('first');
  const image = (path: string, reload = false): PlatformIcon => ({
    type: 'image',
    tinted: false,
    source: {
      uri: `http://${Platform.OS === 'android' ? '10.0.2.2' : 'localhost'}:18763/menu/${path}`,
      ...(path === 'account'
        ? { headers: { Authorization: `Bearer ${account}` } }
        : {}),
      ...(reload ? { cache: 'reload' as const } : {}),
    },
  });
  return (
    <Section title="Menu image requests">
      <View style={styles.content}>
        <PillButton
          testID="regression-menu-account"
          label="Replace account image"
          onPress={() => setAccount('second')}
        />
        <Button
          label="Request menu"
          menu={[
            {
              id: 'reload',
              title: 'Reload icon',
              image: image('reload', true),
            },
            {
              id: 'no-store',
              title: 'No-store icon',
              image: image('no-store'),
            },
            { id: 'account', title: 'Account icon', image: image('account') },
          ]}
        />
      </View>
    </Section>
  );
}

function ImageCases() {
  const [menu, setMenu] = useState(false);
  return (
    <>
      <PillButton
        testID="regression-image-mode"
        label={menu ? 'Accessory image' : 'Menu images'}
        onPress={() => setMenu(!menu)}
      />
      {menu ? <MenuImageRequestCase /> : <ImageRequestCase />}
    </>
  );
}

function MenuLifecycleCase() {
  const [mounted, setMounted] = useState<'modal' | 'embedded'>();

  useEffect(() => {
    if (!mounted) return undefined;
    // An open menu blocks the page, so a timer removes its host while it is
    // still open. The menu must go with it.
    const timer = setTimeout(() => setMounted(undefined), 8000);
    return () => clearTimeout(timer);
  }, [mounted]);

  return (
    <Section title="Selection menu unmounted while open">
      <View style={styles.content}>
        <PillButton
          testID="regression-mount-modal-menu"
          label="Mount open modal menu"
          disabled={mounted !== undefined}
          onPress={() => setMounted('modal')}
        />
        <PillButton
          testID="regression-mount-embedded-menu"
          label="Mount embedded menu"
          disabled={mounted !== undefined}
          onPress={() => setMounted('embedded')}
        />
        <Status id="regression-menu-state">
          {mounted ? 'mounted' : 'unmounted'}
        </Status>
        {mounted && (
          <SelectionMenu
            testID="regression-unmount-menu"
            presentation={mounted}
            visible={mounted === 'modal' ? true : undefined}
            options={[
              { label: 'Unmount one', data: 'one' },
              { label: 'Unmount two', data: 'two' },
            ]}
            selected="one"
            android={{ material: 'm3' }}
          />
        )}
      </View>
    </Section>
  );
}

function DateLifecycleCase() {
  const [mounted, setMounted] = useState(false);
  const [closedCount, setClosedCount] = useState(0);

  useEffect(() => {
    if (!mounted) return undefined;
    // The native modal blocks the page, so a timer removes its host while
    // it is still open. Unmounting must dismiss it without a cancel event.
    const timer = setTimeout(() => setMounted(false), 8000);
    return () => clearTimeout(timer);
  }, [mounted]);

  return (
    <Section title="Initially visible date picker">
      <View style={styles.content}>
        <Status id="regression-date-help">
          Mounts open, then unmounts after eight seconds. On iOS the picker has
          no Cancel or Done toolbar.
        </Status>
        <PillButton
          testID="regression-mount-date"
          label="Mount open picker"
          disabled={mounted}
          onPress={() => setMounted(true)}
        />
        <Status id="regression-date-state">
          {mounted ? 'mounted' : 'unmounted'}
        </Status>
        <Status id="regression-date-closed">{String(closedCount)}</Status>
        {mounted && (
          <DatePicker
            testID="regression-date"
            date={new Date('2025-06-15T12:30:00Z')}
            presentation="modal"
            visible
            mode="time"
            locale="en_GB"
            timeZoneName="UTC"
            is24Hour
            ios={{ preferredStyle: 'wheels', showConfirmToolbar: false }}
            android={{ material: 'system', dialogTitle: 'Regression time' }}
            onClosed={() => setClosedCount((count) => count + 1)}
          />
        )}
      </View>
    </Section>
  );
}

function TextLifecycleCase() {
  const [multiline, setMultiline] = useState(false);
  const [selection, setSelection] = useState<TextFieldSelection>();
  const [lastSelection, setLastSelection] = useState('none');
  const [focused, setFocused] = useState(false);
  const [iconPresses, setIconPresses] = useState(0);

  const selectWord = () => {
    setSelection({ start: 6, end: 11 });
  };
  const toggleMultiline = () => {
    // Stop controlling the range before rebuilding. The native input must
    // retain it; sending it again from JS would conceal a native regression.
    setSelection(undefined);
    setMultiline((current) => !current);
  };

  return (
    <Section title="Text input lifecycle">
      <View style={styles.content}>
        <TextField
          testID="regression-text"
          defaultValue="Hello there"
          multiline={multiline}
          selection={selection}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onSelectionChange={(event) => {
            const { start, end } = event.nativeEvent.selection;
            setLastSelection(`${start}-${end}`);
          }}
          ios={{
            keyboardToolbar: {
              items: [
                {
                  id: 'select',
                  title: 'Select word',
                  testID: 'regression-select-word',
                },
                {
                  id: 'toggle',
                  title: 'Toggle lines',
                  testID: 'regression-toggle-lines',
                },
              ],
              onItemPress: (id) => {
                if (id === 'select') selectWord();
                if (id === 'toggle') toggleMultiline();
              },
              done: true,
              doneTestID: 'regression-text-done',
            },
          }}
        />
        <Status id="regression-text-mode">
          {multiline ? 'multiline' : 'single line'}
        </Status>
        <Status id="regression-text-focus">
          {focused ? 'focused' : 'blurred'}
        </Status>
        <Status id="regression-text-selection">{lastSelection}</Status>
        {Platform.OS === 'android' && (
          <View style={styles.actions}>
            <PillButton
              testID="regression-select-word"
              label="Select word"
              onPress={selectWord}
            />
            <PillButton
              testID="regression-toggle-lines"
              label="Toggle lines"
              onPress={toggleMultiline}
            />
          </View>
        )}
        <TextField
          testID="regression-images"
          defaultValue="Both image accessories"
          leadingIcon={LEADING_IMAGE}
          trailingIcon={TRAILING_IMAGE}
          leadingIconTestID="regression-leading-image"
          trailingIconTestID="regression-trailing-image"
          leadingIconAccessibilityLabel="Blue image"
          trailingIconAccessibilityLabel="Orange image"
          onTrailingIconPress={() => setIconPresses((count) => count + 1)}
        />
        <Status id="regression-image-presses">{String(iconPresses)}</Status>
      </View>
    </Section>
  );
}

// Disabled items next to enabled ones, for components whose demos show no
// disabled state. The element with the testID tells VoiceOver ("dimmed")
// and TalkBack ("disabled").
const DISABLED_TABS = [
  {
    label: 'Home',
    value: 'home',
    icon: { ios: 'house', android: 'home' },
    testID: 'regression-tab-home',
  },
  {
    label: 'Saved',
    value: 'saved',
    icon: { ios: 'star', android: 'star' },
    disabled: true,
    testID: 'regression-tab-saved',
  },
];
const DISABLED_DESTINATIONS = [
  {
    label: 'Inbox',
    value: 'inbox',
    icon: { ios: 'tray', android: 'notifications' },
    testID: 'regression-rail-inbox',
  },
  {
    label: 'Archive',
    value: 'archive',
    icon: { ios: 'archivebox', android: 'archive' },
    disabled: true,
    testID: 'regression-rail-archive',
  },
];

const DISABLED_ACTIONS = [
  { id: 'copy', title: 'Copy', testID: 'regression-action-copy' },
  {
    id: 'delete',
    title: 'Delete',
    attributes: { disabled: true },
    testID: 'regression-action-delete',
  },
];

function DisabledStatesCase() {
  return (
    <Section title="Disabled states">
      <View style={styles.content}>
        <TextField
          testID="regression-readonly-field"
          label="Read only"
          defaultValue="Can't edit"
          editable={false}
        />
        <TextField
          testID="regression-readonly-notes"
          label="Read-only notes"
          defaultValue="Can't edit these lines"
          multiline
          editable={false}
        />
        <Button
          testID="regression-actions"
          label="Actions"
          menu={DISABLED_ACTIONS}
        />
        <TabBar
          testID="regression-tabs"
          items={DISABLED_TABS}
          selectedValue="home"
          onSelect={() => {}}
        />
        <View style={styles.rail}>
          <NavigationRail
            testID="regression-rail"
            items={DISABLED_DESTINATIONS}
            selectedValue="inbox"
            onSelect={() => {}}
          />
        </View>
      </View>
    </Section>
  );
}

// One of each component whose testID sits on an element inside it. On
// Android that element's view tag (Detox) and resource-id (UI Automator,
// Maestro, Appium) are both the testID, and it has the label.
function TestIDsCase() {
  const [remember, setRemember] = useState(false);
  const [contact, setContact] = useState('email');
  const [wifi, setWifi] = useState(false);
  const [view, setView] = useState('list');
  const [range, setRange] = useState(['day']);
  const [sort, setSort] = useState<string | null>('first');
  return (
    <Section title="Test IDs">
      <View style={styles.content}>
        <View style={styles.actions}>
          <Button testID="regression-id-button" label="Save" />
          <FloatingActionButton
            testID="regression-id-fab"
            icon={{ ios: 'plus', android: 'add' }}
            size="small"
            accessibilityLabel="Compose"
          />
          <Chip testID="regression-id-chip" label="Ada" onClose={() => {}} />
        </View>
        <SplitButton
          testID="regression-id-split"
          label="Reply"
          menu={[{ id: 'all', title: 'Reply All' }]}
          menuAccessibilityLabel="Reply options"
        />
        <ButtonGroup
          testID="regression-id-group"
          buttons={[
            { label: 'Day', value: 'day' },
            { label: 'Week', value: 'week' },
          ]}
          selection="single"
          selectedValues={range}
          onSelectionChange={setRange}
        />
        <SegmentedControl
          testID="regression-id-segments"
          segments={[
            { label: 'List', value: 'list', testID: 'regression-id-list' },
            { label: 'Grid', value: 'grid', testID: 'regression-id-grid' },
          ]}
          selectedValue={view}
          onSelect={setView}
        />
        <Checkbox
          testID="regression-id-checkbox"
          label="Remember me"
          checked={remember}
          onCheckedChange={setRemember}
        />
        <RadioGroup
          testID="regression-id-radio"
          options={[
            { label: 'Email', value: 'email' },
            { label: 'Phone', value: 'phone', disabled: true },
          ]}
          value={contact}
          onValueChange={setContact}
        />
        <Switch
          testID="regression-id-switch"
          label="Wi-Fi"
          value={wifi}
          onValueChange={setWifi}
        />
        <TextField
          testID="regression-id-field"
          label="Search"
          trailingIcon={{
            ios: { type: 'sfSymbol', name: 'paperplane' },
            android: { type: 'drawable', name: 'send' },
          }}
          trailingIconTestID="regression-id-field-send"
          trailingIconAccessibilityLabel="Send"
        />
        <SelectionMenu
          testID="regression-id-menu"
          options={OPTIONS}
          selected={sort}
          presentation="embedded"
          onSelect={setSort}
          android={{ material: 'system' }}
        />
      </View>
    </Section>
  );
}

// Glass added under a transparent ancestor (#232): a tab-like panel toggled
// with display: 'none' and faded in with the native driver, which sets the
// ancestor's layer opacity, as Reanimated does. UIKit gave the glass views
// added while it was at 0 no glass once it was back at 1.
function LoadingCase() {
  const [submitting, setSubmitting] = useState(false);
  return (
    <Section title="Loading buttons">
      <View style={styles.content}>
        <View style={styles.actions}>
          <PillButton
            testID="regression-loading-submit"
            label={submitting ? 'Done' : 'Submit'}
            onPress={() => setSubmitting((value) => !value)}
          />
        </View>
      </View>
      <View style={[styles.content, styles.loadingPanel]}>
        {LOADING_STATES.map((state) => (
          <View key={state} style={styles.loadingRow}>
            {LOADING_VARIANTS.map((variant) => (
              <Button
                key={variant}
                testID={`regression-loading-${variant}-${state}`}
                label="Save"
                variant={variant}
                loading={state.startsWith('submit') ? submitting : true}
                disabled={
                  state.startsWith('submit')
                    ? submitting
                    : state === 'disabled' || state === 'custom'
                }
                tintColor={state === 'tint' ? '#FF00FF' : undefined}
                disabledColor={state.endsWith('custom') ? '#2E7D32' : undefined}
                disabledTintColor={
                  state.endsWith('custom') ? '#FF00FF' : undefined
                }
              />
            ))}
          </View>
        ))}
      </View>
    </Section>
  );
}

const GLASS_TINT_VARIANTS = [
  'glass',
  'clearGlass',
  'prominentGlass',
  'prominentClearGlass',
] as const;
// Magenta in light mode, green in dark mode
const DYNAMIC_TINT =
  Platform.OS === 'ios'
    ? DynamicColorIOS({ light: '#FF00FF', dark: '#00FF00' })
    : '#FF00FF';
const GLASS_TINT_COLORS = { magenta: '#FF00FF', white: '#FFFFFF' } as const;

/**
 * Glass picks a light or dark look from what is behind it, so each variant
 * is over a light and a dark panel (#333).
 */
function GlassTintCase() {
  const [disabled, setDisabled] = useState(false);
  return (
    <Section title="Glass buttons with a tintColor">
      <View style={styles.content}>
        <PillButton
          testID="regression-tint-toggle"
          label={disabled ? 'Enable' : 'Disable'}
          onPress={() => setDisabled((value) => !value)}
        />
      </View>
      {(['light', 'dark'] as const).map((panel) => (
        <View
          key={panel}
          style={[
            styles.content,
            panel === 'light' ? styles.tintPanelLight : styles.tintPanelDark,
          ]}
        >
          {(['magenta', 'white'] as const).map((color) => (
            <View key={color} style={styles.loadingRow}>
              {GLASS_TINT_VARIANTS.map((variant) => (
                <Button
                  key={variant}
                  testID={`regression-tint-${panel}-${color}-${variant}-icon`}
                  accessibilityLabel="Save"
                  icon={{ ios: 'heart.fill', android: 'favorite' }}
                  variant={variant}
                  tintColor={GLASS_TINT_COLORS[color]}
                  disabled={disabled}
                />
              ))}
              {GLASS_TINT_VARIANTS.map((variant) => (
                <Button
                  key={`${variant}-label`}
                  testID={`regression-tint-${panel}-${color}-${variant}-label`}
                  label="Save"
                  icon={{ ios: 'heart.fill', android: 'favorite' }}
                  variant={variant}
                  tintColor={GLASS_TINT_COLORS[color]}
                  disabled={disabled}
                />
              ))}
            </View>
          ))}
          <Button
            testID={`regression-tint-${panel}-dynamic`}
            label="Save"
            icon={{ ios: 'heart.fill', android: 'favorite' }}
            variant="glass"
            tintColor={DYNAMIC_TINT}
            disabled={disabled}
          />
          <ButtonGroup
            testID={`regression-tint-${panel}-group`}
            variant="glass"
            tintColor="#FF00FF"
            disabled={disabled}
            buttons={[
              { label: 'Day', value: 'day' },
              {
                value: 'like',
                accessibilityLabel: 'Like',
                icon: { ios: 'heart.fill', android: 'favorite' },
              },
            ]}
          />
        </View>
      ))}
    </Section>
  );
}

function GlassFadeCase() {
  const [shown, setShown] = useState(true);
  const [mountKey, setMountKey] = useState(0);
  const [presses, setPresses] = useState(0);
  const opacity = useRef(new Animated.Value(1)).current;
  const fadeFrom = (from: number) => {
    opacity.setValue(from);
    Animated.timing(opacity, {
      toValue: 1,
      duration: 180,
      useNativeDriver: true,
    }).start();
  };
  return (
    <Section title="Glass under a fading ancestor">
      <View style={styles.content}>
        <View style={styles.actions}>
          <PillButton
            testID="regression-fade-hide"
            label="Hide"
            onPress={() => setShown(false)}
          />
          <PillButton
            testID="regression-fade-show"
            label="Show"
            onPress={() => {
              setShown(true);
              fadeFrom(0);
            }}
          />
          <PillButton
            testID="regression-fade-remount"
            label="Remount"
            onPress={() => {
              // New views under opacity 0, then opacity 1 without a fade
              setMountKey((key) => key + 1);
              opacity.setValue(0);
              setTimeout(() => opacity.setValue(1), 300);
            }}
          />
        </View>
        <Status id="regression-fade-presses">Presses: {presses}</Status>
        <Animated.View
          key={mountKey}
          testID="regression-fade-panel"
          style={[styles.fadePanel, { opacity }, !shown && styles.hidden]}
        >
          <Button
            testID="regression-fade-button"
            label="Continue"
            variant="prominentGlass"
            onPress={() => setPresses((count) => count + 1)}
          />
          <Button
            testID="regression-fade-glass"
            label="Later"
            variant="glass"
          />
          <LiquidGlass
            testID="regression-fade-liquid"
            cornerStyle="capsule"
            style={styles.fadeGlass}
          >
            <Text style={styles.fadeGlassText}>Glass</Text>
          </LiquidGlass>
          <ButtonGroup
            testID="regression-fade-group"
            variant="glass"
            buttons={[
              { label: 'Day', value: 'day' },
              { label: 'Week', value: 'week' },
            ]}
          />
          <Chip testID="regression-fade-chip" label="Chip" />
          <FloatingActionButton
            testID="regression-fade-fab"
            icon={{ ios: 'plus', android: 'add' }}
            size="small"
            accessibilityLabel="Add"
          />
          <LiquidGlassContainer
            testID="regression-fade-container"
            style={styles.fadeContainer}
          >
            <LiquidGlass cornerStyle="capsule" style={styles.fadeGlass}>
              <Text style={styles.fadeGlassText}>One</Text>
            </LiquidGlass>
            <LiquidGlass cornerStyle="capsule" style={styles.fadeGlass}>
              <Text style={styles.fadeGlassText}>Two</Text>
            </LiquidGlass>
          </LiquidGlassContainer>
          <FloatingToolbar
            testID="regression-fade-toolbar"
            style={styles.fadeToolbar}
          >
            <Button label="Edit" variant="text" />
          </FloatingToolbar>
        </Animated.View>
      </View>
    </Section>
  );
}

// A size that changes and changes back before the first change lands. The
// helper text shows for one commit, whose layout effect holds the JS thread
// until the native field has drawn it and asked for its taller height, then
// takes the text away again. The field must end at its first height (the
// reference field's), not the one in between.
function SizeRoundTripCase() {
  const [helper, setHelper] = useState(false);
  const [rounds, setRounds] = useState(0);
  useLayoutEffect(() => {
    if (!helper) return;
    const until = Date.now() + 300;
    while (Date.now() < until) {
      // Hold the JS thread, so the size request waits behind this task
    }
    setHelper(false);
  }, [helper]);
  return (
    <Section title="Size round trip">
      <View style={styles.content}>
        <View style={styles.actions}>
          <PillButton
            testID="regression-size-flip"
            label="Show helper for one commit"
            onPress={() => {
              setHelper(true);
              setRounds((count) => count + 1);
            }}
          />
        </View>
        <Status id="regression-size-rounds">Rounds: {rounds}</Status>
        <View style={styles.sizeRow}>
          <View
            testID="regression-size-reference"
            collapsable={false}
            style={styles.sizeField}
          >
            <TextField label="Reference" />
          </View>
          <View
            testID="regression-size-field"
            collapsable={false}
            style={styles.sizeField}
          >
            <TextField
              label="Round trip"
              supportingText={helper ? 'Shown for one commit' : undefined}
            />
          </View>
        </View>
      </View>
    </Section>
  );
}

// #291: Fabric hands a view that unmounted to the next one of its kind that
// mounts. Each swap unmounts one set of controls as the other mounts, which
// is when a recycled view would pass one set's look to the other. None may
// show the other set's look, even for a frame: record the screen while
// swapping to check.
const RECYCLE_MENU = [{ id: 'copy', title: 'Copy' }];
const RECYCLE_TABS = [
  {
    label: 'Set A',
    value: 'a',
    testID: 'regression-recycle-tab-a',
    icon: { ios: 'a.circle', android: 'looks_one' },
  },
  {
    label: 'Set B',
    value: 'b',
    testID: 'regression-recycle-tab-b',
    icon: { ios: 'b.circle', android: 'looks_two' },
  },
];
function RecycleCase() {
  const [screen, setScreen] = useState<'a' | 'b'>('a');
  const [auto, setAuto] = useState(false);
  const [swaps, setSwaps] = useState(0);
  useEffect(() => {
    if (!auto) return;
    const timer = setInterval(() => {
      setScreen((value) => (value === 'a' ? 'b' : 'a'));
      setSwaps((count) => count + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [auto]);
  return (
    <Section title="Recycled views">
      <View style={styles.content}>
        <View style={styles.actions}>
          <PillButton
            testID="regression-recycle-swap"
            label={screen === 'a' ? 'Show B' : 'Show A'}
            onPress={() => {
              setScreen((value) => (value === 'a' ? 'b' : 'a'));
              setSwaps((count) => count + 1);
            }}
          />
          <PillButton
            testID="regression-recycle-auto"
            label={auto ? 'Stop' : 'Swap every second'}
            onPress={() => setAuto((value) => !value)}
          />
        </View>
        {/* A tab bar switches the set, as an app's tabs do */}
        <TabBar
          testID="regression-recycle-tabs"
          items={RECYCLE_TABS}
          selectedValue={screen}
          onSelect={(value) => {
            setScreen(value === 'b' ? 'b' : 'a');
            setSwaps((count) => count + 1);
          }}
          labelVisibility="labeled"
        />
        <Status id="regression-recycle-screen">
          Screen: {screen.toUpperCase()} · swaps: {swaps}
        </Status>
      </View>
      {screen === 'a' ? (
        <View key="a" testID="regression-recycle-a" style={styles.content}>
          <View style={styles.loadingRow}>
            <Button
              testID="regression-recycle-a-pay"
              label="Pay bill now"
              color="#00897B"
              haptics="success"
            />
            <Button
              testID="regression-recycle-a-icon"
              icon={{ ios: 'heart.fill', android: 'favorite' }}
              accessibilityLabel="Like"
              color="#00897B"
              shape="round"
            />
            <Button
              testID="regression-recycle-a-toggle"
              label="Following"
              icon={{ ios: 'checkmark', android: 'check' }}
              variant="tonal"
              selected
              onSelectedChange={() => {}}
            />
            <Button
              testID="regression-recycle-a-menu"
              label="Share"
              color="#C2185B"
              menu={RECYCLE_MENU}
            />
          </View>
          <View style={styles.loadingRow}>
            <Chip
              testID="regression-recycle-a-chip"
              label="Selected chip"
              variant="filter"
              selected
              onPress={() => {}}
            />
            <Chip
              testID="regression-recycle-a-chip-close"
              label="Closable"
              closeIcon
              onClose={() => {}}
            />
          </View>
          <ButtonGroup
            testID="regression-recycle-a-group"
            buttons={BUTTONS}
            selection="single"
            selectedValues={['first']}
            color="#00897B"
          />
          <SplitButton
            testID="regression-recycle-a-split"
            label="Send now"
            color="#00897B"
            menu={RECYCLE_MENU}
          />
          <View style={styles.loadingRow}>
            <Switch testID="regression-recycle-a-switch" value />
            <Checkbox testID="regression-recycle-a-checkbox" checked />
          </View>
          <FloatingActionButton
            testID="regression-recycle-a-fab"
            icon={{ ios: 'pencil', android: 'edit' }}
            label="Compose email"
            extended
            color="#00897B"
            onLongPress={() => {}}
          />
        </View>
      ) : (
        <View key="b" testID="regression-recycle-b" style={styles.content}>
          <View style={styles.loadingRow}>
            <Button
              testID="regression-recycle-b-schedule"
              label="Schedule a meeting"
              variant="text"
            />
            <Button
              testID="regression-recycle-b-settings"
              icon={{ ios: 'gearshape', android: 'settings' }}
              accessibilityLabel="Settings"
              variant="text"
            />
            <Button
              testID="regression-recycle-b-later"
              label="Later"
              variant="text"
            />
            <Button
              testID="regression-recycle-b-more"
              label="More"
              variant="outlined"
            />
          </View>
          <View style={styles.loadingRow}>
            <Chip
              testID="regression-recycle-b-chip"
              label="Plain chip"
              variant="filter"
              selected={false}
              onPress={() => {}}
            />
            <Chip testID="regression-recycle-b-chip-plain" label="Assist" />
          </View>
          <ButtonGroup
            testID="regression-recycle-b-group"
            buttons={BUTTONS}
            variant="outlined"
          />
          <SplitButton
            testID="regression-recycle-b-split"
            label="Save draft"
            variant="outlined"
            menu={RECYCLE_MENU}
          />
          <View style={styles.loadingRow}>
            <Switch testID="regression-recycle-b-switch" value={false} />
            <Checkbox testID="regression-recycle-b-checkbox" checked={false} />
          </View>
          <FloatingActionButton
            testID="regression-recycle-b-fab"
            icon={{ ios: 'plus', android: 'add' }}
            accessibilityLabel="Add"
            size="small"
          />
        </View>
      )}
    </Section>
  );
}

// #299: labels an app sets in its own language, and the defaults where the
// platform has no translated string
function TranslatedLabelsCase() {
  const [password, setPassword] = useState('hunter22');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerClosed, setPickerClosed] = useState(0);
  return (
    <Section title="Translated labels">
      <View style={styles.content}>
        <Status id="regression-labels-help">
          The password toggle reads the app's labels, and the menu with no
          placeholder and no selection shows no English word.
        </Status>
        <TextField
          testID="regression-password"
          label="Mot de passe"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          passwordToggle
          showPasswordAccessibilityLabel="Afficher le mot de passe"
          hidePasswordAccessibilityLabel="Masquer le mot de passe"
        />
        <SelectionMenu
          testID="regression-empty-menu"
          options={OPTIONS}
          selected={null}
          presentation="embedded"
          android={{ material: 'system' }}
        />
        <SelectionMenu
          testID="regression-empty-boxed-menu"
          options={OPTIONS}
          selected={null}
          presentation="embedded"
          ios={{ borderStyle: 'roundedRect' }}
          android={{ material: 'm3' }}
        />
        <PillButton
          testID="regression-open-datetime"
          label="Date and time"
          onPress={() => setPickerOpen(true)}
        />
        <Status id="regression-datetime-closed">{String(pickerClosed)}</Status>
        <DatePicker
          testID="regression-datetime"
          date={new Date('2025-06-15T12:30:00Z')}
          presentation="modal"
          visible={pickerOpen}
          mode="dateAndTime"
          timeZoneName="UTC"
          android={{ material: 'system' }}
          onClosed={() => {
            setPickerOpen(false);
            setPickerClosed((count) => count + 1);
          }}
        />
      </View>
    </Section>
  );
}

// #311: a `direction: 'rtl'` subtree in a left-to-right app. React lays it
// out right to left; the native views inside mirror with it, as they do
// when the app's language is right to left.
const RTL_SEGMENTS = [
  { label: 'One', value: 'one', testID: 'regression-rtl-segment-one' },
  { label: 'Two', value: 'two', testID: 'regression-rtl-segment-two' },
  { label: 'Three', value: 'three', testID: 'regression-rtl-segment-three' },
];

function RightToLeftCase() {
  const [segment, setSegment] = useState('one');
  return (
    <Section title="Right to left subtree">
      <View style={[styles.content, styles.rtl]}>
        <SegmentedControl
          testID="regression-rtl-segments"
          segments={RTL_SEGMENTS}
          selectedValue={segment}
          onSelect={setSegment}
        />
        <View style={styles.actions}>
          <Chip
            testID="regression-rtl-chip"
            label="Removable"
            closeIcon
            onClose={() => {}}
          />
        </View>
        <View testID="regression-rtl-field-box" collapsable={false}>
          <TextField
            testID="regression-rtl-field"
            label="Name"
            supportingText="Help"
            supportingTextTestID="regression-rtl-field-help"
            ios={{ labelPlacement: 'leading' }}
          />
        </View>
      </View>
    </Section>
  );
}

// #317: an unsized connected group of icon buttons beside a flexible field.
// Its first frame is already at its own size, so the field never reflows.
const STEPPER_BUTTONS: {
  value: string;
  icon: PlatformIcon;
  accessibilityLabel: string;
  testID: string;
}[] = [
  {
    value: 'dec',
    icon: {
      ios: { type: 'sfSymbol', name: 'minus' },
      android: { type: 'drawable', name: 'remove_circle' },
    },
    accessibilityLabel: 'Decrease',
    testID: 'regression-stepper-dec',
  },
  {
    value: 'inc',
    icon: {
      ios: { type: 'sfSymbol', name: 'plus' },
      android: { type: 'drawable', name: 'add' },
    },
    accessibilityLabel: 'Increase',
    testID: 'regression-stepper-inc',
  },
];

function StepperCase() {
  const [percent, setPercent] = useState(50);
  return (
    <Section title="Stepper row">
      <View style={[styles.content, styles.stepperRow]}>
        <View style={styles.stepperField}>
          <TextField
            testID="regression-stepper-field"
            value={`${percent}%`}
            onChangeText={() => {}}
          />
        </View>
        <ButtonGroup
          testID="regression-stepper"
          connected
          variant="outlined"
          size="small"
          buttons={STEPPER_BUTTONS}
          onPress={(value) =>
            setPercent((p) =>
              Math.max(0, Math.min(100, p + (value === 'inc' ? 10 : -10)))
            )
          }
        />
      </View>
    </Section>
  );
}

/** Isolated edge cases for native regression tests and manual inspection. */
export function NativeRegressionDemo() {
  const [activeCase, setActiveCase] =
    useState<(typeof CASES)[number]['value']>('selection');
  return (
    <>
      {/* More cases than fit across a phone */}
      <ScrollView
        testID="regression-cases"
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.cases}
      >
        <ChipTabs
          testID="regression-case"
          value={activeCase}
          options={CASES}
          onChange={setActiveCase}
        />
      </ScrollView>
      {activeCase === 'selection' && <ControlledSelectionCases />}
      {activeCase === 'date' && <DateLifecycleCase />}
      {activeCase === 'text' && <TextLifecycleCase />}
      {activeCase === 'options' && (
        <>
          <DisabledOptionsCase />
          <MaterialDropdownCase />
        </>
      )}
      {activeCase === 'dropdown' && <LongDropdownCase />}
      {activeCase === 'glass-tint' && <GlassTintCase />}
      {activeCase === 'menu-unmount' && <MenuLifecycleCase />}
      {activeCase === 'popover-anchor' && <PopoverAnchorCase />}
      {activeCase === 'images' && <ImageCases />}
      {activeCase === 'disabled' && <DisabledStatesCase />}
      {activeCase === 'ids' && <TestIDsCase />}
      {activeCase === 'fade' && <GlassFadeCase />}
      {activeCase === 'loading' && <LoadingCase />}
      {activeCase === 'size' && <SizeRoundTripCase />}
      {activeCase === 'recycle' && <RecycleCase />}
      {activeCase === 'labels' && <TranslatedLabelsCase />}
      {activeCase === 'rtl' && <RightToLeftCase />}
      {activeCase === 'stepper' && <StepperCase />}
    </>
  );
}

// Without maxHeight, the anchor's wrapper was 0 high: the button drew, but no
// tap reached it
function PopoverAnchorCase(): React.JSX.Element {
  const [open, setOpen] = useState(false);
  return (
    <Section title="Popover without maxHeight">
      <View style={styles.content}>
        <Popover
          visible={open}
          onDismiss={() => setOpen(false)}
          content={
            <Text testID="regression-popover-content" style={styles.content}>
              Popover content
            </Text>
          }
        >
          <Button
            testID="regression-popover-open"
            label="Open popover"
            onPress={() => setOpen(true)}
          />
        </Popover>
      </View>
    </Section>
  );
}

const styles = StyleSheet.create({
  content: { padding: 12, gap: 8 },
  rtl: { direction: 'rtl' },
  status: { fontSize: 13 },
  actions: { flexDirection: 'row', gap: 8 },
  rail: { height: 220, flexDirection: 'row' },
  cases: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 12 },
  fadePanel: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    backgroundColor: '#F2C94C',
  },
  fadeGlass: { paddingHorizontal: 16, paddingVertical: 10 },
  fadeContainer: { flexDirection: 'row', gap: 4 },
  fadeToolbar: { alignSelf: 'auto' },
  hidden: { display: 'none' },
  tintPanelLight: { backgroundColor: '#DDEBF7', gap: 10 },
  tintPanelDark: { backgroundColor: '#20303C', gap: 10 },
  loadingPanel: { backgroundColor: '#7F8C99' },
  loadingRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  fadeGlassText: { fontSize: 15, color: '#000' },
  sizeRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  sizeField: { flex: 1 },
  longSpacer: { height: 340 },
  stepperRow: { flexDirection: 'row', alignItems: 'center' },
  stepperField: { flex: 1, minWidth: 72 },
});
