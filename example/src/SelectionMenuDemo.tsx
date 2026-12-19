// SelectionMenuDemo.tsx
import React, { useMemo, useState } from 'react';
import { Platform, StyleSheet, Switch, View } from 'react-native';
import {
  FormSection,
  SelectionMenu,
  TextField,
  type AndroidMaterialMode,
  type SelectionMenuOption,
} from 'react-native-platform-components';
import {
  ActionField,
  Divider,
  PillButton,
  Row,
  Section,
  ui,
  useDemoColors,
} from './DemoUI';

const US_STATES = [
  'Alabama',
  'Alaska',
  'Arizona',
  'Arkansas',
  'California',
  'Colorado',
  'Connecticut',
  'Delaware',
  'Florida',
  'Georgia',
  'Hawaii',
  'Idaho',
  'Illinois',
  'Indiana',
  'Iowa',
  'Kansas',
  'Kentucky',
  'Louisiana',
  'Maine',
  'Maryland',
  'Massachusetts',
  'Michigan',
  'Minnesota',
  'Mississippi',
  'Missouri',
  'Montana',
  'Nebraska',
  'Nevada',
  'New Hampshire',
  'New Jersey',
  'New Mexico',
  'New York',
  'North Carolina',
  'North Dakota',
  'Ohio',
  'Oklahoma',
  'Oregon',
  'Pennsylvania',
  'Rhode Island',
  'South Carolina',
  'South Dakota',
  'Tennessee',
  'Texas',
  'Utah',
  'Vermont',
  'Virginia',
  'Washington',
  'West Virginia',
  'Wisconsin',
  'Wyoming',
] as const;

const STATE_OPTIONS = US_STATES.map((s) => ({ label: s, data: s }));

const SIZE_OPTIONS = [
  { label: 'Small', data: 's' },
  { label: 'Medium', data: 'm' },
  { label: 'Large', data: 'l' },
];

const CARRIER_OPTIONS = [
  { label: 'USPS', data: 'usps' },
  { label: 'UPS', data: 'ups' },
  { label: 'FedEx', data: 'fedex' },
];

const SPEED_OPTIONS = [
  { label: 'Standard', data: 'standard' },
  { label: 'Express', data: 'express' },
  { label: 'Overnight', data: 'overnight' },
];

// Options with icons (SF Symbols / drawables and an image asset) and subtitles
const NOTIFY_OPTIONS: SelectionMenuOption[] = [
  {
    label: 'Push',
    data: 'push',
    subtitle: 'On this device',
    icon: { type: 'image', source: require('./assets/bell.png') },
  },
  {
    label: 'Email',
    data: 'email',
    subtitle: 'A daily digest',
    icon: { ios: 'envelope', android: 'send' },
  },
  {
    label: 'Calendar',
    data: 'calendar',
    subtitle: 'Events only',
    icon: { ios: 'calendar', android: 'calendar' },
  },
  {
    label: 'Off',
    data: 'off',
    subtitle: 'No notifications',
    icon: { ios: 'bell.slash', android: 'remove_circle' },
  },
];

export function SelectionMenuDemo(): React.JSX.Element {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);

  const [disabled, setDisabled] = useState(false);
  const [embedded, setEmbedded] = useState(false);

  const [material, setMaterial] = useState<AndroidMaterialMode>('system');
  const [searchable, setSearchable] = useState(false);

  const [notify, setNotify] = useState<string | null>('push');
  const [notifyOpen, setNotifyOpen] = useState(false);

  // A picker in a form, the same size as the text field above it
  const [city, setCity] = useState('');
  const [formState, setFormState] = useState<string | null>(null);
  const [tallFields, setTallFields] = useState(false);
  const [denseFields, setDenseFields] = useState(false);
  // Taller than each platform's field: 34pt on iOS, 56dp on Android
  const fieldHeight = tallFields
    ? Platform.select({ ios: 50, default: 64 })
    : undefined;

  // The field around an embedded menu: a label, supporting text and an
  // error message, as on TextField
  const colors = useDemoColors();
  const [showErrors, setShowErrors] = useState(false);
  const [shipFrom, setShipFrom] = useState<string | null>(null);
  const [size, setSize] = useState<string | null>(null);
  const [carrier, setCarrier] = useState<string | null>(null);
  const [speed, setSpeed] = useState<string | null>('standard');

  const selectedLabel = useMemo(() => selected ?? 'None', [selected]);

  const materialOptions = useMemo(
    () =>
      [
        { label: 'System', data: 'system' },
        { label: 'M3', data: 'm3' },
      ] as const,
    []
  );

  return (
    <>
      <Section title="Controls">
        <Row label="Embedded">
          <Switch
            style={ui.alignEnd}
            testID="embedded-switch"
            value={embedded}
            onValueChange={(v) => {
              setEmbedded(v);
              if (v) setOpen(false);
            }}
          />
        </Row>

        <Divider />

        <Row label="Disabled">
          <Switch
            style={ui.alignEnd}
            testID="disabled-switch"
            value={disabled}
            onValueChange={(v) => {
              setDisabled(v);
              if (v) setOpen(false);
            }}
          />
        </Row>

        {Platform.OS === 'android' && (
          <>
            <Divider />
            <Row label="Material">
              <SelectionMenu
                testID="android-material-menu"
                style={ui.alignEnd}
                options={materialOptions}
                selected={material}
                presentation="embedded"
                placeholder="Material"
                onSelect={(data) => setMaterial(data as AndroidMaterialMode)}
              />
            </Row>
            <Divider />
            <Row label="Searchable">
              <Switch
                style={ui.alignEnd}
                testID="searchable-switch"
                value={searchable}
                onValueChange={setSearchable}
              />
            </Row>
          </>
        )}
      </Section>

      <Section title="Picker">
        <Row
          label="US State"
          right={
            <PillButton
              testID="clear-state-button"
              label="Clear"
              disabled={!selected || disabled}
              onPress={() => {
                if (disabled) return;
                setSelected(null);
                setOpen(false);
              }}
            />
          }
        >
          {embedded ? (
            // ✅ Embedded anchor lives INSIDE the row → feels attached
            <SelectionMenu
              testID="state-menu-embedded"
              style={ui.alignEnd}
              options={STATE_OPTIONS}
              haptics="selection"
              selected={selected}
              disabled={disabled}
              placeholder="Select a state"
              presentation="embedded"
              android={
                Platform.OS === 'android' ? { material, searchable } : undefined
              }
              // modal-only props omitted on purpose
              onSelect={(data) => setSelected(data)}
            />
          ) : (
            // ✅ Headless row anchor
            <ActionField
              testID="state-field-headless"
              text={selectedLabel}
              placeholder="Select a state"
              disabled={disabled || !STATE_OPTIONS.length}
              onPress={() => {
                if (disabled) return;
                setOpen(true);
              }}
            />
          )}
        </Row>

        {!embedded && (
          <>
            <Divider />
            <Row
              label="Menu"
              right={
                <PillButton
                  testID="menu-toggle-button"
                  label={open ? 'Close' : 'Open'}
                  disabled={disabled}
                  onPress={() => {
                    if (disabled) return;
                    setOpen((p) => !p);
                  }}
                />
              }
            >
              <ActionField
                testID="menu-toggle-field"
                text={open ? 'open' : 'closed'}
                disabled={disabled}
                onPress={() => {
                  if (disabled) return;
                  setOpen((p) => !p);
                }}
              />

              <SelectionMenu
                testID="state-menu-modal"
                options={STATE_OPTIONS}
                haptics="selection"
                selected={selected}
                disabled={disabled}
                placeholder="Select a state"
                presentation="modal"
                visible={open}
                android={Platform.OS === 'android' ? { material } : undefined}
                onSelect={(data) => {
                  console.log('Selected:', data);
                  setSelected(data);
                  setOpen(false);
                }}
                onRequestClose={() => {
                  console.log('cancelled');
                  setOpen(false);
                }}
              />
            </Row>
          </>
        )}
      </Section>

      <Section title="Rich Options">
        <Row label="Notify">
          {embedded ? (
            <SelectionMenu
              testID="notify-menu-embedded"
              // Read with the shown option as its value
              accessibilityLabel="Notify"
              style={ui.alignEnd}
              options={NOTIFY_OPTIONS}
              selected={notify}
              disabled={disabled}
              placeholder="Notify by"
              presentation="embedded"
              android={Platform.OS === 'android' ? { material } : undefined}
              onSelect={(data) => setNotify(data)}
            />
          ) : (
            <>
              <ActionField
                testID="notify-field"
                text={
                  NOTIFY_OPTIONS.find((o) => o.data === notify)?.label ?? 'None'
                }
                disabled={disabled}
                onPress={() => {
                  if (disabled) return;
                  setNotifyOpen(true);
                }}
              />
              <SelectionMenu
                testID="notify-menu-modal"
                options={NOTIFY_OPTIONS}
                selected={notify}
                disabled={disabled}
                presentation="modal"
                visible={notifyOpen}
                onSelect={(data) => {
                  setNotify(data);
                  setNotifyOpen(false);
                }}
                onRequestClose={() => setNotifyOpen(false)}
              />
            </>
          )}
        </Row>
      </Section>

      <Section title="Form Field">
        {/* iOS: the rounded rect box. Android: the Material 3 field */}
        <View style={styles.form}>
          <TextField
            testID="form-city"
            // The Material dropdown's placeholder is a floating label, as a
            // TextField's label is
            label={Platform.OS === 'android' ? 'City' : undefined}
            placeholder={Platform.OS === 'android' ? undefined : 'City'}
            value={city}
            onChangeText={setCity}
            minFieldHeight={fieldHeight}
            android={{ dense: denseFields }}
          />
          <SelectionMenu
            testID="form-state"
            options={STATE_OPTIONS}
            selected={formState}
            placeholder="State"
            presentation="embedded"
            minFieldHeight={fieldHeight}
            ios={{ borderStyle: 'roundedRect' }}
            android={{ material: 'm3', dense: denseFields }}
            onSelect={(data) => setFormState(data)}
          />
        </View>
        <Divider />
        <Row label="Taller">
          <Switch
            style={ui.alignEnd}
            testID="form-tall-switch"
            value={tallFields}
            onValueChange={setTallFields}
          />
        </Row>
        {Platform.OS === 'android' && (
          <>
            <Divider />
            <Row label="Dense">
              <Switch
                style={ui.alignEnd}
                testID="form-dense-switch"
                value={denseFields}
                onValueChange={setDenseFields}
              />
            </Row>
          </>
        )}
      </Section>

      <Section title="Field Text">
        {/* A label above, supporting text below, and the error message in
            its place: the iOS rounded rect, the Material dropdown, on a
            tinted field */}
        <View style={styles.form}>
          <SelectionMenu
            testID="field-ship-from"
            label="Ship from"
            options={STATE_OPTIONS}
            selected={shipFrom}
            placeholder="Select a state"
            supportingText="Where the package starts"
            supportingTextTestID="field-ship-from-line"
            error={
              showErrors && !shipFrom ? 'Pick a state to ship from.' : undefined
            }
            reserveSupportingText
            containerColor={colors.fill}
            presentation="embedded"
            ios={{ borderStyle: 'roundedRect' }}
            android={{ material: 'm3' }}
            onSelect={(data) => setShipFrom(data)}
          />
          {/* The borderless pop-up on iOS, the Material toggle's style on
              Android, with its text capped at 1.5x */}
          <SelectionMenu
            testID="field-size"
            label="Size"
            options={SIZE_OPTIONS}
            selected={size}
            placeholder="Select a size"
            supportingTextTestID="field-size-line"
            error={showErrors && !size}
            supportingText="Boxes up to 20 lb"
            maxFontSizeMultiplier={1.5}
            presentation="embedded"
            android={Platform.OS === 'android' ? { material } : undefined}
            onSelect={(data) => setSize(data)}
          />
        </View>
        <Divider />
        <Row label="Show errors">
          <Switch
            style={ui.alignEnd}
            testID="field-errors-switch"
            value={showErrors}
            onValueChange={setShowErrors}
          />
        </Row>
      </Section>

      {/* iOS: native form picker rows, the label at the leading edge and
          the value at the trailing edge, and the error under the card.
          Android shows the menus as they are. */}
      <FormSection
        testID="field-section"
        header="Delivery"
        footer="Carriers pick up on weekdays."
        style={styles.section}
      >
        <SelectionMenu
          testID="field-carrier"
          label="Carrier"
          options={CARRIER_OPTIONS}
          selected={carrier}
          placeholder="Choose"
          supportingTextTestID="field-carrier-error"
          error={showErrors && !carrier ? 'Choose a carrier.' : undefined}
          presentation="embedded"
          android={{ material: 'm3' }}
          onSelect={(data) => setCarrier(data)}
        />
        <SelectionMenu
          testID="field-speed"
          label="Speed"
          options={SPEED_OPTIONS}
          selected={speed}
          presentation="embedded"
          android={{ material: 'm3' }}
          onSelect={(data) => setSpeed(data)}
        />
      </FormSection>
    </>
  );
}

const styles = StyleSheet.create({
  form: { gap: 8, padding: 12 },
  section: { marginTop: 8, marginBottom: 16 },
});
