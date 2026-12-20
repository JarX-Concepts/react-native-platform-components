// FormSectionDemo.tsx
import React, { useState } from 'react';
import {
  DynamicColorIOS,
  Platform,
  PlatformColor,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  Button,
  Checkbox,
  FormSection,
  RadioGroup,
  SelectionMenu,
  Switch,
  TextField,
  useFormSectionMessage,
  type TextFieldProps,
} from 'react-native-platform-components';
import { useDemoColors } from './DemoUI';

// The grouped forms of Settings and Contacts on iOS: TextField rows with the
// label in a leading column, settings rows and a header and footer on a
// rounded card. Android and web show the same children as they are.
export function FormSectionDemo(): React.JSX.Element {
  const colors = useDemoColors();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [overnight, setOvernight] = useState(false);
  const [memo, setMemo] = useState(false);
  const [memoText, setMemoText] = useState('');
  const [receipt, setReceipt] = useState(true);
  const [signature, setSignature] = useState(false);
  const [carrier, setCarrier] = useState<string | null>('usps');

  return (
    <View style={styles.page}>
      <FormSection
        testID="form-payee"
        header="Payee"
        footer="We'll mail the check to this address. Overnight mail arrives the next business day."
        labelWidth={90}
        style={styles.section}
      >
        <TextField
          testID="form-name"
          label="Name"
          placeholder="Required"
          value={name}
          onChangeText={setName}
          autoComplete="name"
          autoCapitalize="words"
        />
        <TextField
          testID="form-phone"
          label="Phone"
          placeholder="Optional"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          autoComplete="tel"
        />
        <Switch
          testID="form-overnight"
          label="Overnight mail"
          value={overnight}
          onValueChange={setOvernight}
        />
        <Switch
          testID="form-memo-switch"
          label="Add a memo"
          value={memo}
          onValueChange={setMemo}
        />
        {/* A row that comes and goes: the separators follow */}
        {memo && (
          <TextField
            testID="form-memo"
            label="Memo"
            placeholder="Printed on the check"
            value={memoText}
            onChangeText={setMemoText}
          />
        )}
      </FormSection>

      <FormSection
        testID="form-delivery"
        header="Delivery confirmation"
        maxFontSizeMultiplier={2}
        style={styles.section}
      >
        <Switch
          testID="form-signature"
          label="Ask for a signature when the check is delivered to the payee"
          value={signature}
          onValueChange={setSignature}
        />
        {/* Any view is a row: your own label beside a menu */}
        <View style={styles.menuRow}>
          <Text style={[styles.menuLabel, { color: colors.text }]}>
            Carrier
          </Text>
          <SelectionMenu
            testID="form-carrier"
            options={CARRIERS}
            selected={carrier}
            presentation="embedded"
            onSelect={(data) => setCarrier(data)}
          />
        </View>
        <Checkbox
          testID="form-receipt"
          label="Email me a receipt"
          checked={receipt}
          onCheckedChange={setReceipt}
        />
      </FormSection>

      <ShippingForm />

      <Text style={[styles.note, { color: colors.placeholder }]}>
        {Platform.OS === 'ios'
          ? "The second section's header stops growing at twice the default text size (maxFontSizeMultiplier)."
          : 'Android shows the rows as they are, with the header and footer as text.'}
      </Text>

      <CornerForm />

      <PaletteForm />
    </View>
  );
}

// An app card next to a section, both at the app's 8pt radius, or both at
// the platform's (FormSection.defaultCornerRadius). The radius is iOS
// only: Android and web have no card.
const APP_RADIUS = 8;

function CornerForm(): React.JSX.Element {
  const colors = useDemoColors();
  const [systemCorners, setSystemCorners] = useState(false);
  const [saveCard, setSaveCard] = useState(true);
  const radius = systemCorners ? FormSection.defaultCornerRadius : APP_RADIUS;
  return (
    <View style={styles.corners}>
      <View
        testID="form-corners-fees"
        style={[
          styles.feeCard,
          { borderRadius: radius },
          Platform.OS !== 'ios' && { backgroundColor: colors.card },
        ]}
      >
        <Text style={[styles.feeLine, { color: colors.text }]}>
          Transfer fee: $0.00
        </Text>
        <Text
          testID="form-corners-radius"
          style={[styles.note, { color: colors.placeholder }]}
        >
          {`Corner radius: ${radius}`}
        </Text>
      </View>
      <FormSection
        testID="form-corners"
        header="Payment method"
        footer="The card and the section share one corner radius."
        cornerRadius={systemCorners ? undefined : APP_RADIUS}
        style={styles.section}
      >
        <Switch
          testID="form-corners-system"
          label="System corners"
          value={systemCorners}
          onValueChange={setSystemCorners}
        />
        <Switch
          testID="form-corners-save"
          label="Save this card"
          value={saveCard}
          onValueChange={setSaveCard}
        />
      </FormSection>
    </View>
  );
}

// A form built from the app's own components: an address component with
// four fields and a suggestions row that comes and goes, and a section
// component shown on a condition, with a custom field one level down. Each
// field wraps itself in a FormSection.Row; validation messages go under the
// card on iOS and stay in the rows on Android.
interface Address {
  street: string;
  city: string;
  state: string;
  zip: string;
}

type Errors = Partial<Record<keyof Address | 'company' | 'taxID', string>>;

const EMPTY_ADDRESS: Address = { street: '', city: '', state: '', zip: '' };

const SUGGESTION: Address = {
  street: '1 Infinite Loop',
  city: 'Cupertino',
  state: 'CA',
  zip: '95014',
};

function validate(address: Address, business: boolean, taxID: string) {
  const errors: Errors = {};
  if (!address.street.trim()) errors.street = 'Enter a street address.';
  if (!address.city.trim()) errors.city = 'Enter a city.';
  if (!/^[A-Za-z]{2}$/.test(address.state)) {
    errors.state = 'Enter a two-letter state code.';
  }
  if (!/^\d{5}$/.test(address.zip)) errors.zip = 'Enter a five-digit ZIP code.';
  if (business && !/^\d{2}-\d{7}$/.test(taxID)) {
    errors.taxID = 'Enter the tax ID as 12-3456789.';
  }
  return errors;
}

function ShippingForm(): React.JSX.Element {
  const [address, setAddress] = useState(EMPTY_ADDRESS);
  const [business, setBusiness] = useState(false);
  const [company, setCompany] = useState('');
  const [taxID, setTaxID] = useState('');
  // Messages show once the form has been checked, and update as you type
  const [checked, setChecked] = useState(false);
  const errors = checked ? validate(address, business, taxID) : {};

  return (
    <View style={styles.shipping}>
      <FormSection
        testID="form-ship"
        header="Shipping address"
        footer="We ship within the United States."
        labelWidth={90}
        style={styles.section}
      >
        <Switch
          testID="form-ship-business"
          label="Business address"
          value={business}
          onValueChange={setBusiness}
        />
        <AddressFields value={address} onChange={setAddress} errors={errors} />
        {business && (
          <BusinessFields
            company={company}
            onCompanyChange={setCompany}
            taxID={taxID}
            onTaxIDChange={setTaxID}
            errors={errors}
          />
        )}
      </FormSection>
      <View style={styles.buttons}>
        <Button
          testID="form-ship-check"
          label="Check"
          variant="tonal"
          onPress={() => setChecked(true)}
        />
        <Button
          testID="form-ship-reset"
          label="Reset"
          variant="text"
          onPress={() => {
            setChecked(false);
            setAddress(EMPTY_ADDRESS);
            setTaxID('');
            setCompany('');
          }}
        />
      </View>
    </View>
  );
}

// The app's field wrapper: a FormSection row with a TextField, its error
// string listed under the card on iOS
function FormField(props: TextFieldProps): React.JSX.Element {
  return (
    <FormSection.Row>
      <TextField
        {...props}
        supportingTextTestID={
          props.testID ? `${props.testID}-error` : undefined
        }
      />
    </FormSection.Row>
  );
}

// An address component: one child of the section, five rows
function AddressFields(props: {
  value: Address;
  onChange: (value: Address) => void;
  errors: Errors;
}): React.JSX.Element {
  const { value, onChange, errors } = props;
  const colors = useDemoColors();
  const set = (part: Partial<Address>) => onChange({ ...value, ...part });
  // A suggestion for a partial street, in its own row under the street
  const query = value.street.trim().toLowerCase();
  const suggest =
    query.length > 0 &&
    value.street !== SUGGESTION.street &&
    SUGGESTION.street.toLowerCase().startsWith(query);
  return (
    <View>
      <FormField
        testID="form-ship-street"
        label="Street"
        placeholder="Required"
        value={value.street}
        onChangeText={(street) => set({ street })}
        autoComplete="off"
        error={errors.street}
      />
      {suggest && (
        <FormSection.Row>
          <Pressable
            testID="form-ship-suggestion"
            accessibilityRole="button"
            onPress={() => onChange(SUGGESTION)}
          >
            <Text style={[styles.suggestion, { color: colors.link }]}>
              {SUGGESTION.street}, {SUGGESTION.city}, {SUGGESTION.state}{' '}
              {SUGGESTION.zip}
            </Text>
          </Pressable>
        </FormSection.Row>
      )}
      <FormField
        testID="form-ship-city"
        label="City"
        placeholder="Required"
        value={value.city}
        onChangeText={(city) => set({ city })}
        error={errors.city}
      />
      <FormField
        testID="form-ship-state"
        label="State"
        placeholder="CA"
        value={value.state}
        onChangeText={(state) => set({ state })}
        autoCapitalize="characters"
        maxLength={2}
        error={errors.state}
      />
      <FormField
        testID="form-ship-zip"
        label="ZIP"
        placeholder="95014"
        value={value.zip}
        onChangeText={(zip) => set({ zip })}
        keyboardType="numbers-and-punctuation"
        error={errors.zip}
      />
    </View>
  );
}

// A section component shown on a condition, with a custom field inside
function BusinessFields(props: {
  company: string;
  onCompanyChange: (company: string) => void;
  taxID: string;
  onTaxIDChange: (taxID: string) => void;
  errors: Errors;
}): React.JSX.Element {
  return (
    <>
      <FormField
        testID="form-ship-company"
        label="Company"
        placeholder="Optional"
        value={props.company}
        onChangeText={props.onCompanyChange}
      />
      <View>
        <TaxIDField
          value={props.taxID}
          onChangeText={props.onTaxIDChange}
          message={props.errors.taxID}
        />
      </View>
    </>
  );
}

// A custom field: its own label and message, with useFormSectionMessage to
// list the message under the card on iOS
function TaxIDField(props: {
  value: string;
  onChangeText: (value: string) => void;
  message?: string;
}): React.JSX.Element {
  const inFooter = useFormSectionMessage(props.message, {
    testID: 'form-ship-tax-id-error',
  });
  return (
    <FormSection.Row>
      <View style={styles.taxID}>
        <TextField
          testID="form-ship-tax-id"
          label="Tax ID"
          placeholder="12-3456789"
          value={props.value}
          onChangeText={props.onChangeText}
          keyboardType="numbers-and-punctuation"
          error={!!props.message}
        />
        {props.message && !inFooter ? (
          <Text testID="form-ship-tax-id-error" style={styles.inlineError}>
            {props.message}
          </Text>
        ) : null}
      </View>
    </FormSection.Row>
  );
}

// An app with its own palette: a navy dark theme and its own error color.
// DynamicColorIOS pairs each light and dark color, so the section follows
// the appearance without a re-render. iOS only: Android and web have no
// card and ignore `colors`.
const PALETTE =
  Platform.OS === 'ios'
    ? {
        screen: DynamicColorIOS({
          light: 'rgb(226, 232, 245)',
          dark: 'rgb(3, 12, 51)',
        }),
        colors: {
          card: DynamicColorIOS({
            light: 'rgb(250, 251, 255)',
            dark: 'rgb(45, 70, 123)',
          }),
          separator: DynamicColorIOS({
            light: 'rgb(200, 210, 232)',
            dark: 'rgb(78, 104, 158)',
          }),
          text: DynamicColorIOS({
            light: 'rgb(66, 84, 128)',
            dark: 'rgb(166, 184, 224)',
          }),
          message: DynamicColorIOS({
            light: 'rgb(194, 0, 0)',
            dark: 'rgb(255, 138, 128)',
          }),
        },
      }
    : undefined;

const ROLES = [
  { value: 'member', label: 'Member' },
  { value: 'admin', label: 'Admin' },
];

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// The custom colors: the card, separators (also a RadioGroup's), header and
// footer text and the footer messages, on the app's own screen color
function PaletteForm(): React.JSX.Element {
  const [team, setTeam] = useState('Design');
  const [email, setEmail] = useState('pat@example');
  const [notify, setNotify] = useState(true);
  const [role, setRole] = useState('member');
  const emailError = EMAIL.test(email)
    ? undefined
    : 'Enter an email address like name@example.com.';
  return (
    <View
      testID="form-palette-screen"
      style={[styles.palette, PALETTE && { backgroundColor: PALETTE.screen }]}
    >
      <FormSection
        testID="form-palette"
        header="Custom colors"
        footer="Invitations go out from your team's address."
        colors={PALETTE?.colors}
        labelWidth={90}
        style={styles.section}
      >
        <TextField
          testID="form-palette-team"
          label="Team"
          placeholder="Required"
          value={team}
          onChangeText={setTeam}
        />
        <TextField
          testID="form-palette-email"
          label="Email"
          placeholder="name@example.com"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="off"
          error={emailError}
          supportingTextTestID="form-palette-email-error"
        />
        <Switch
          testID="form-palette-notify"
          label="Email me when they join"
          value={notify}
          onValueChange={setNotify}
        />
        <RadioGroup
          testID="form-palette-role"
          options={ROLES}
          value={role}
          onValueChange={setRole}
        />
      </FormSection>
    </View>
  );
}

const CARRIERS = [
  { label: 'USPS', data: 'usps' },
  { label: 'UPS', data: 'ups' },
  { label: 'FedEx', data: 'fedex' },
];

const styles = StyleSheet.create({
  // iOS: the grouped background the card sits on, out to the screen's edges
  page: Platform.select({
    ios: {
      marginHorizontal: -20,
      marginTop: 8,
      paddingHorizontal: 20,
      paddingVertical: 20,
      gap: 32,
      backgroundColor: PlatformColor('systemGroupedBackground'),
    },
    default: { marginTop: 8, gap: 24 },
  }),
  // Android and web: the rows as they are, spaced out
  section: Platform.select({ ios: {}, default: { gap: 8 } }),
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  menuLabel: { flexShrink: 1, fontSize: 17 },
  note: { fontSize: 12, paddingHorizontal: 4 },
  shipping: { gap: 16 },
  // iOS: the app's own screen color around the section, out to the edges
  palette: Platform.select({
    ios: {
      marginHorizontal: -20,
      marginBottom: -20,
      paddingHorizontal: 20,
      paddingVertical: 24,
    },
    default: {},
  }),
  buttons: Platform.select({
    ios: { flexDirection: 'row', gap: 12, paddingHorizontal: 16 },
    default: { flexDirection: 'row', gap: 12 },
  }),
  suggestion: { fontSize: 15 },
  corners: { gap: 24 },
  // iOS: the card color of a FormSection, as an app's own card would be
  feeCard: {
    gap: 4,
    padding: 16,
    borderCurve: 'continuous',
    ...Platform.select({
      ios: {
        backgroundColor: PlatformColor('secondarySystemGroupedBackground'),
      },
      default: {},
    }),
  },
  feeLine: { fontSize: 17 },
  taxID: { gap: 4 },
  // Android and web: the message in the row, in Material's error color
  inlineError: {
    fontSize: 12,
    paddingHorizontal: 16,
    color:
      Platform.OS === 'android' ? PlatformColor('?attr/colorError') : '#B3261E',
  },
});
