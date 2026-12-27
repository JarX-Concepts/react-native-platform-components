// TextFieldDemo.tsx
import React, { useRef, useState } from 'react';
import { Platform, StyleSheet, Switch, Text, View } from 'react-native';
import {
  Button,
  FormSection,
  TextField,
  type PlatformIcon,
  type TextFieldRef,
  type TextFieldSelection,
} from 'react-native-platform-components';
import { Divider, PillButton, Row, Section, ui } from './DemoUI';

// Icons take a native symbol per platform, or one image asset for both.
const PERSON_ICON: PlatformIcon = {
  ios: { type: 'sfSymbol', name: 'person' },
  android: { type: 'drawable', name: 'person' },
};
const SEARCH_ICON: PlatformIcon = {
  ios: { type: 'sfSymbol', name: 'magnifyingglass' },
  android: { type: 'drawable', name: 'search' },
};
const SEND_ICON: PlatformIcon = {
  ios: { type: 'sfSymbol', name: 'paperplane' },
  android: { type: 'drawable', name: 'send' },
};
const CALENDAR_ICON: PlatformIcon = {
  ios: { type: 'sfSymbol', name: 'calendar' },
  android: { type: 'drawable', name: 'calendar' },
};
// A field level with the button beside it: large on iOS, medium (56dp,
// the Material field's height) on Android
const JOIN_SIZE = Platform.select({ ios: 'large', default: 'medium' } as const);
const FIELD_HEIGHT = Platform.select({ ios: 50, default: 56 });
const DUE_DATES = ['Today', 'Tomorrow', 'Next week'];
const BIG_AMOUNT_STYLE = { fontSize: 36, fontWeight: '600' } as const;
const LONG_EMAIL = 'j.appleseed@example-company.com';

const LONG_PLACEHOLDER =
  'What happened, what you expected instead, and the steps that lead to it';
// Rules for the strong password iOS offers, unlike its default
// xxxxxx-xxxxxx-xxxxxx format
const PASSWORD_RULES =
  'minlength: 20; required: lower; required: upper; required: digit; required: [#$%&!];';

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

export function TextFieldDemo(): React.JSX.Element {
  const [name, setName] = useState('');
  const [firstName, setFirstName] = useState('');
  const [middleName, setMiddleName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [username, setUsername] = useState('');
  const [emailTouched, setEmailTouched] = useState(false);
  const [password, setPassword] = useState('');
  const [amount, setAmount] = useState('');
  const [query, setQuery] = useState('');
  const [notes, setNotes] = useState('');
  const [dueIndex, setDueIndex] = useState(0);
  const [brand, setBrand] = useState('');
  const [bigAmount, setBigAmount] = useState('');
  const [code, setCode] = useState('');
  const [comment, setComment] = useState('');
  const [lastEvent, setLastEvent] = useState('(none)');
  const [editable, setEditable] = useState(true);
  const [filled, setFilled] = useState(false);
  const [dense, setDense] = useState(false);
  const [material, setMaterial] = useState(true);
  const [workEmail, setWorkEmail] = useState(LONG_EMAIL);
  const [shrink, setShrink] = useState(true);
  const [writingTools, setWritingTools] = useState(true);
  const [quantity, setQuantity] = useState('1');
  const [newPassword, setNewPassword] = useState('');
  const [message, setMessage] = useState('');
  const [sent, setSent] = useState<string[]>([]);
  const [greeting, setGreeting] = useState('Hello world');
  const [selection, setSelection] = useState<TextFieldSelection>({
    start: 0,
    end: 0,
  });
  const nameField = useRef<TextFieldRef>(null);

  const stepQuantity = (id: string) => {
    const current = Number.parseInt(quantity, 10) || 0;
    setQuantity(String(Math.max(0, current + (id === 'plus' ? 1 : -1))));
  };

  // A controlled selection: the last word of the text
  const selectLastWord = () => {
    const start = greeting.trimEnd().lastIndexOf(' ') + 1;
    setSelection({ start, end: greeting.trimEnd().length });
  };

  const sendMessage = () => {
    const text = message.trim();
    if (!text) return;
    setSent((previous) => [...previous, text]);
    setMessage('');
  };

  const emailError =
    emailTouched && email.length > 0 && !isValidEmail(email)
      ? 'Enter a valid email address'
      : undefined;

  const android = {
    material: material ? 'm3' : 'system',
    variant: filled ? 'filled' : 'outlined',
    dense,
  } as const;
  const common = { editable, android };

  // A leading label outside a FormSection, beside fields with their labels
  // above
  const formRow = {
    ios: { labelPlacement: 'leading', borderStyle: 'none' },
    ...common,
  } as const;

  return (
    <>
      {/* The grouped form of Contacts and Settings on iOS: in a FormSection
          a TextField has its label in a leading column and a borderless
          field beside it, one row per field. Android keeps its Material
          fields. */}
      <FormSection header="Name" style={styles.nameForm}>
        <TextField
          testID="field-first-name"
          label="First"
          value={firstName}
          onChangeText={setFirstName}
          autoComplete="given-name"
          autoCapitalize="words"
          returnKeyType="next"
          {...common}
        />
        <TextField
          testID="field-middle-name"
          label="Middle"
          placeholder="optional"
          value={middleName}
          onChangeText={setMiddleName}
          autoCapitalize="words"
          returnKeyType="next"
          {...common}
        />
        <TextField
          testID="field-last-name"
          label="Last"
          value={lastName}
          onChangeText={setLastName}
          autoComplete="family-name"
          autoCapitalize="words"
          returnKeyType="done"
          {...common}
        />
      </FormSection>

      <Section title="Basics">
        <View style={styles.fields}>
          <TextField
            testID="field-name"
            label="Name"
            placeholder="Ada Lovelace"
            supportingText="As it appears on your ID"
            value={name}
            onChangeText={setName}
            leadingIcon={PERSON_ICON}
            autoComplete="name"
            autoCapitalize="words"
            returnKeyType="next"
            onFocus={() => setLastEvent('focus: name')}
            onBlur={() => setLastEvent('blur: name')}
            onSubmitEditing={() => setLastEvent('submit: name')}
            ref={nameField}
            {...common}
          />
          <TextField
            testID="field-email"
            label="Email"
            placeholder="you@example.com"
            value={email}
            onChangeText={setEmail}
            onBlur={() => setEmailTouched(true)}
            error={emailError}
            supportingText="We never share it"
            supportingTextTestID="field-email-line"
            keyboardType="email-address"
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect={false}
            clearButtonMode="while-editing"
            {...common}
          />
          <TextField
            testID="field-password"
            label="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            passwordToggle
            autoComplete="password"
            supportingText="At least 8 characters"
            error={password.length > 0 && password.length < 8}
            {...common}
          />
        </View>
        <Divider />
        <Row label="Value">
          <Text testID="field-name-value" style={ui.valueText}>
            {name || '(empty)'}
          </Text>
        </Row>
        <Divider />
        <Row label="Last event">
          <Text testID="field-last-event" style={ui.valueText}>
            {lastEvent}
          </Text>
        </Row>
        <Divider />
        <View style={styles.actions}>
          <PillButton
            testID="field-focus"
            label="Focus name"
            onPress={() => nameField.current?.focus()}
          />
          <PillButton
            testID="field-blur"
            label="Blur"
            onPress={() => nameField.current?.blur()}
          />
          <PillButton
            testID="field-clear"
            label="Clear"
            onPress={() => nameField.current?.clear()}
          />
          <PillButton
            testID="field-set"
            label="Set 'Grace'"
            onPress={() => setName('Grace Hopper')}
          />
        </View>
      </Section>

      <Section title="Validation">
        <View style={styles.fields}>
          {/* error without a message: only the field's colors change */}
          <TextField
            testID="field-username"
            label="Username"
            value={username}
            onChangeText={setUsername}
            autoCapitalize="none"
            autoCorrect={false}
            error={username.length > 0 && username.length < 3}
            {...common}
          />
          {/* The line below is kept while empty, so the error appearing
              doesn't move what's under the field */}
          <TextField
            testID="field-invite"
            label="Invite code"
            value={inviteCode}
            onChangeText={setInviteCode}
            autoCapitalize="characters"
            autoCorrect={false}
            error={
              inviteCode.length > 0 && inviteCode.length !== 6
                ? 'Invite codes have 6 characters'
                : undefined
            }
            reserveSupportingText
            supportingTextTestID="field-invite-line"
            {...common}
          />
        </View>
      </Section>

      <Section title="Affixes and counters">
        <View style={styles.fields}>
          <TextField
            testID="field-amount"
            label="Amount"
            prefix="$"
            suffix="USD"
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
            {...common}
          />
          <TextField
            testID="field-search"
            placeholder="Search"
            value={query}
            onChangeText={setQuery}
            leadingIcon={SEARCH_ICON}
            trailingIcon={SEND_ICON}
            trailingIconTestID="field-search-send"
            trailingIconAccessibilityLabel="Search"
            onTrailingIconPress={() => setLastEvent(`search: ${query}`)}
            returnKeyType="search"
            onSubmitEditing={() => setLastEvent(`search: ${query}`)}
            {...common}
          />
          <TextField
            testID="field-notes"
            label="Notes"
            placeholder="Anything else?"
            value={notes}
            onChangeText={setNotes}
            multiline
            minLines={2}
            maxLines={5}
            maxLength={120}
            showCharacterCount
            ios={{ writingTools: writingTools ? 'default' : 'none' }}
            {...common}
          />
        </View>
      </Section>

      <Section title="Keyboard">
        <View style={styles.fields}>
          {/* A number pad has no return key: on iOS, a toolbar above the
              keyboard steps the value and dismisses it */}
          <TextField
            testID="field-quantity"
            label="Quantity"
            value={quantity}
            onChangeText={setQuantity}
            keyboardType="number-pad"
            returnKeyType="done"
            supportingText={
              Platform.OS === 'ios'
                ? 'Number pad with a keyboard toolbar'
                : 'Number pad; the action key is Done'
            }
            onFocus={() => setLastEvent('focus: quantity')}
            onBlur={() => setLastEvent('blur: quantity')}
            ios={{
              keyboardToolbar: {
                items: [
                  {
                    id: 'minus',
                    icon: 'minus',
                    accessibilityLabel: 'Decrease',
                    testID: 'toolbar-minus',
                  },
                  {
                    id: 'plus',
                    icon: 'plus',
                    accessibilityLabel: 'Increase',
                    testID: 'toolbar-plus',
                  },
                ],
                done: true,
                doneTestID: 'toolbar-done',
                onItemPress: stepQuantity,
              },
            }}
            android={android}
          />
          {/* Rules for the strong password iOS suggests */}
          <TextField
            testID="field-new-password"
            label="New password"
            value={newPassword}
            onChangeText={setNewPassword}
            secureTextEntry
            autoComplete="new-password"
            supportingText="20+ characters with a digit and one of #$%&!"
            ios={{ passwordRules: PASSWORD_RULES }}
            android={android}
          />
          {/* A chat composer: return sends and the keyboard stays up */}
          <TextField
            testID="field-chat"
            placeholder="Message"
            value={message}
            onChangeText={setMessage}
            multiline
            maxLines={4}
            submitBehavior="submit"
            returnKeyType="send"
            onSubmitEditing={sendMessage}
            onFocus={() => setLastEvent('focus: chat')}
            onBlur={() => setLastEvent('blur: chat')}
            android={android}
          />
          {/* Selection events, and a selection set from JS */}
          <TextField
            testID="field-selection"
            label="Selection"
            value={greeting}
            onChangeText={setGreeting}
            selection={selection}
            onSelectionChange={(event) =>
              setSelection(event.nativeEvent.selection)
            }
            autoCorrect={false}
            ios={{
              keyboardToolbar: {
                items: [
                  {
                    id: 'word',
                    title: 'Select last word',
                    testID: 'toolbar-select-word',
                  },
                ],
                done: true,
                doneTestID: 'toolbar-selection-done',
                onItemPress: selectLastWord,
              },
            }}
            android={android}
          />
        </View>
        <Divider />
        <Row label="Sent">
          <Text testID="field-chat-sent" style={ui.valueText}>
            {sent.length > 0 ? sent[sent.length - 1] : '(none)'}
          </Text>
        </Row>
        <Divider />
        <Row label="Selection">
          <Text testID="field-selection-value" style={ui.valueText}>
            {`${selection.start}–${selection.end}`}
          </Text>
        </Row>
        <Divider />
        <View style={styles.actions}>
          <PillButton
            testID="field-select-word"
            label="Select last word"
            onPress={selectLastWord}
          />
        </View>
      </Section>

      <Section title="Pickers and colors">
        <View style={styles.fields}>
          {/* A read-only field as a picker's anchor: presses, no keyboard */}
          <TextField
            testID="field-due"
            label="Due"
            value={DUE_DATES[dueIndex]}
            editable={false}
            onPress={() => {
              setDueIndex((i) => (i + 1) % DUE_DATES.length);
              setLastEvent('press: due');
            }}
            trailingIcon={CALENDAR_ICON}
            trailingIconTestID="field-due-icon"
            trailingIconAccessibilityLabel="Pick a date"
            onTrailingIconPress={() => setLastEvent('icon: due')}
          />
          <TextField
            testID="field-brand"
            label="Brand colors"
            placeholder="Focus me"
            value={brand}
            onChangeText={setBrand}
            error={brand.length > 12 ? 'Twelve characters at most' : undefined}
            activeColor="#7B1FA2"
            outlineColor="#CE93D8"
            errorColor="#E65100"
            containerColor="rgba(123, 31, 162, 0.06)"
            textColor="#4A148C"
            placeholderTextColor="#BA68C8"
            {...common}
          />
          <TextField
            testID="field-big-amount"
            placeholder="0.00"
            value={bigAmount}
            onChangeText={setBigAmount}
            keyboardType="decimal-pad"
            textAlign="center"
            textStyle={BIG_AMOUNT_STYLE}
            maxFontSizeMultiplier={1.3}
            ios={{ borderStyle: 'none' }}
            android={{ ...android, variant: 'plain' }}
            editable={editable}
          />
        </View>
      </Section>

      <Section title="Field size">
        <View style={styles.fields}>
          {/* A taller box with roomier padding, level with the button */}
          <View style={styles.inline}>
            <TextField
              testID="field-code"
              style={styles.grow}
              placeholder="Invite code"
              value={code}
              onChangeText={setCode}
              autoCapitalize="characters"
              minFieldHeight={FIELD_HEIGHT}
              fieldPaddingHorizontal={14}
              {...common}
            />
            <Button
              testID="field-code-join"
              label="Join"
              size={JOIN_SIZE}
              onPress={() => setLastEvent(`join: ${code}`)}
            />
          </View>
          <TextField
            testID="field-sized-search"
            label="Search"
            leadingIcon={SEARCH_ICON}
            minFieldHeight={FIELD_HEIGHT}
            fieldPaddingHorizontal={14}
            clearButtonMode="while-editing"
            {...common}
          />
          <TextField
            testID="field-comment"
            label="Comment"
            placeholder="Grows from one line"
            value={comment}
            onChangeText={setComment}
            multiline
            maxLines={4}
            minFieldHeight={FIELD_HEIGHT}
            fieldPaddingHorizontal={14}
            {...common}
          />
        </View>
      </Section>

      <Section title="Controls">
        <Row label="Editable">
          <Switch
            style={ui.alignEnd}
            testID="editable-switch"
            value={editable}
            onValueChange={setEditable}
          />
        </Row>
        {Platform.OS === 'android' && (
          <>
            <Divider />
            <Row label="Material 3">
              <Switch
                style={ui.alignEnd}
                testID="material-switch"
                value={material}
                onValueChange={setMaterial}
              />
            </Row>
            <Divider />
            <Row label="Filled">
              <Switch
                style={ui.alignEnd}
                testID="filled-switch"
                value={filled}
                onValueChange={setFilled}
              />
            </Row>
            <Divider />
            <Row label="Dense">
              <Switch
                style={ui.alignEnd}
                testID="dense-switch"
                value={dense}
                onValueChange={setDense}
              />
            </Row>
          </>
        )}
        {Platform.OS === 'ios' && (
          <>
            <Divider />
            <Row label="Writing Tools">
              <Switch
                style={ui.alignEnd}
                testID="writing-tools-switch"
                value={writingTools}
                onValueChange={setWritingTools}
              />
            </Row>
          </>
        )}
      </Section>

      {/* Labels wrap instead of being cut off. On iOS a leading label too
          wide for its column moves above the field, as every leading label
          does at the accessibility text sizes. */}
      <Section title="Long labels">
        <View style={styles.form}>
          <TextField
            testID="field-long-label"
            label="Quantity (number of shares, units, or other measures)"
            keyboardType="number-pad"
            {...common}
          />
          <Divider />
          <TextField
            testID="field-long-leading"
            label="Description of the company"
            placeholder="optional"
            {...formRow}
          />
          <Divider />
          {/* A grouped row with a size cap: the label still moves above at
              the accessibility sizes, and the row keeps its margins */}
          <View testID="row-capped-leading" collapsable={false}>
            <TextField
              testID="field-capped-leading"
              label="Account"
              placeholder="Checking"
              maxFontSizeMultiplier={1.5}
              minFieldHeight={Platform.OS === 'ios' ? 50 : undefined}
              {...formRow}
            />
          </View>
          <Divider />
          {/* An empty multi-line field is as tall as its placeholder */}
          <TextField
            testID="field-long-placeholder"
            label="Report"
            placeholder={LONG_PLACEHOLDER}
            multiline
            {...common}
          />
        </View>
      </Section>

      {/* iOS: a value wider than its field shrinks to fit, down to
          minimumFontScale, as in some of Apple's grouped forms */}
      <Section title="Long values">
        <View style={styles.form}>
          <TextField
            testID="field-long-value"
            label="Email"
            value={workEmail}
            onChangeText={setWorkEmail}
            keyboardType="email-address"
            autoCapitalize="none"
            textAlign="right"
            {...common}
            ios={{
              ...formRow.ios,
              minimumFontScale: shrink ? 0.6 : undefined,
            }}
          />
          <Divider />
          <Row label="Shrink to fit">
            <Switch
              style={ui.alignEnd}
              testID="field-long-value-shrink"
              value={shrink}
              onValueChange={setShrink}
            />
          </Row>
        </View>
      </Section>

      {/* 'left' and 'right' are physical edges, as on TextInput, also in RTL */}
      <Section title="Text alignment">
        <View style={styles.fields}>
          <TextField
            testID="field-align-left"
            label="Left"
            defaultValue="Sample text"
            textAlign="left"
            {...common}
          />
          <TextField
            testID="field-align-center"
            label="Center"
            defaultValue="Sample text"
            textAlign="center"
            {...common}
          />
          <TextField
            testID="field-align-right"
            label="Right"
            defaultValue="Sample text"
            textAlign="right"
            {...common}
          />
        </View>
      </Section>
    </>
  );
}

const styles = StyleSheet.create({
  fields: {
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 12,
  },
  form: Platform.select({
    ios: { paddingHorizontal: 16, paddingVertical: 4, gap: 6 },
    default: { paddingHorizontal: 12, paddingVertical: 12, gap: 12 },
  }),
  nameForm: Platform.select({
    ios: { marginTop: 12 },
    default: { marginTop: 10, gap: 12 },
  }),
  inline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  grow: {
    flex: 1,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
});
