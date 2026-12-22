---
title: "FormSection"
description: "The iOS inset grouped card for React Native forms: rows of TextFields, switches and checkboxes on a rounded card with separators, a header and a footer, measured against UIKit and SwiftUI on iOS 26 and iOS 18. Android and web render the children as they are."
---

A group of form rows. On iOS it is the inset grouped card of Settings and Contacts: the rows on a rounded card with separators between them, under a header and over a footer in Apple's style. A [TextField](/components/textfield) in it becomes a list row, its label in a leading column and a borderless field beside it, and the rows of one section share a label column so their fields line up. Android and web have no such card: the children render as they are, with the header and footer as text, so one screen's code works everywhere.

It is a JavaScript component: a `View` with the native controls inside it. On iOS an empty native view over the card reports where the card is in its window, so the rows get the inset of a native list in the same place.

| iOS 26 | iOS 26, dark | iOS 26, the largest text size |
| --- | --- | --- |
| ![A Payee section on iOS 26: a header, a rounded white card with Name and Phone fields beside their labels and two switch rows, separators between the rows, and a footer below the card; then a Delivery confirmation section with a switch, a carrier menu and a checkbox](/img/components/formsection/light-ios.webp) | ![The same sections in dark mode: dark gray cards on black](/img/components/formsection/dark-ios.webp) | ![The same Payee section at the largest accessibility text size: the field labels above their fields with the rows' margins kept, the switch rows taller for their wrapped labels, and the footer wrapping over several lines](/img/components/formsection/ax5-ios.webp) |

```tsx
import {
  FormSection,
  Switch,
  TextField,
} from 'react-native-platform-components';

<FormSection
  header="Payee"
  footer="We'll mail the check to this address."
  labelWidth={90}
>
  <TextField label="Name" placeholder="Required" value={name} onChangeText={setName} />
  <TextField label="Phone" keyboardType="phone-pad" value={phone} onChangeText={setPhone} />
  <Switch label="Overnight mail" value={overnight} onValueChange={setOvernight} />
</FormSection>
```

Put the section on the grouped background, `PlatformColor('systemGroupedBackground')` on iOS, as Settings does. The card is `secondarySystemGroupedBackground`, so both follow light and dark mode. An app with its own palette gives the section its colors with [`colors`](#matching-your-apps-palette).

### Props

| Prop                    | Type        | Description                                                                                                                           |
| ----------------------- | ----------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `header`                | `string`    | Text above the group. iOS: Apple's section header, inset to line up with the rows. Android and web: plain text                        |
| `footer`                | `string`    | Text below the group, such as an explanation of its settings. iOS: footnote in the secondary label color, inset to match            |
| `labelWidth`            | `number`    | iOS: width of the leading label column of the TextField rows, in points, so their fields line up. A field's own `ios.labelWidth` wins. Default: the TextField's, 100 |
| `colors`                | `FormSectionColors` | iOS: the app's colors in place of the system ones: `card`, `separator`, `text` (header and footer), `message` (the [messages](#validation-messages) under the card). See [Matching your app's palette](#matching-your-apps-palette). Android and web ignore it |
| `cornerRadius`          | `number`    | iOS: the corner radius of the card, in points, for an app whose own cards have another radius. The corners stay continuous. Default: [`FormSection.defaultCornerRadius`](#corner-radius) (26 with the iOS 26 design, 10 before). Android and web ignore it |
| `maxFontSizeMultiplier` | `number`    | Largest scale the header and footer text can reach with the system text size, as on `Text`. Unset or `0`: no cap                      |
| `children`              | `ReactNode` | The rows, one per child, or the [`FormSection.Row`s](#rows-from-your-own-components) a child renders. See [Rows](#rows)               |
| `style`                 | `ViewStyle` | Style of the section: the header, card and footer together                                                                            |
| `testID`                | `string`    | Test identifier of the section. Parts get suffixes: `-header`, `-footer`, and on iOS `-card`, `-row-<index>` and `-separator-<index>` (the separator under that row), counting the rows in order, and `-message-<index>` for the [messages](#validation-messages) under the card |

`FormSection` also takes the usual view props.

### Rows

On iOS each child is a row of the card, with a separator between it and the next. `null`, `false` and `undefined` children make no row, so a row shown on a condition (`{memo && <TextField ... />}`) brings its separator with it, and a fragment's children are rows of their own.

- **TextField**: a list row. It defaults to `ios.labelPlacement: 'leading'`, `ios.borderStyle: 'none'`, the section's `labelWidth`, and a `minFieldHeight` of the native row height, so the field is the row. Anything the field sets itself wins: `ios={{ labelPlacement: 'above' }}` keeps the label above the field in that row, and `minFieldHeight` a taller row. A TextField inside your own view in the row gets the same defaults. A tap on the row's label or around the field focuses it, as in Settings.
- **SelectionMenu** (embedded) with a `label`: a native form picker row, the label at the leading edge and the value and chevron at the trailing edge in the secondary label color, the value under the label at the accessibility text sizes. The section's `labelWidth` doesn't apply to it. See [SelectionMenu in a FormSection](/components/selectionmenu#in-a-formsection).
- **Switch, Checkbox, RadioGroup, RadioButton, SelectionMenu** (without a label) and any other view: placed in the row with the row's horizontal inset, centered in the native row height, and padded above and below so a row that grows (a wrapping label at a large text size) keeps its margins. A Switch with a `label` is a settings row of its own: the whole row toggles it.

The rows have no press highlight: rows that navigate somewhere are outside this component's scope.

### Rows from your own components

In a real form the fields usually live in shared components: an address component with a street, city, state and ZIP field, or your own field wrapper with validation and form state. Such a component is one child of the section, so by itself it would be one row. Let it declare its rows with `FormSection.Row` (also exported as `FormSectionRow`), at any depth:

```tsx
import { FormSection, TextField, type TextFieldProps } from 'react-native-platform-components';

// Your field wrapper: one row of the section it's in
function FormField(props: TextFieldProps) {
  return (
    <FormSection.Row>
      <TextField {...props} />
    </FormSection.Row>
  );
}

function AddressFields({ value, onChange, errors }: AddressFieldsProps) {
  return (
    <View>
      <FormField label="Street" value={value.street} error={errors.street} onChangeText={(street) => onChange({ ...value, street })} />
      {suggestions.length > 0 && (
        <FormSection.Row>
          <Suggestions items={suggestions} onPick={onChange} />
        </FormSection.Row>
      )}
      <FormField label="City" value={value.city} error={errors.city} onChangeText={(city) => onChange({ ...value, city })} />
      <FormField label="State" value={value.state} error={errors.state} onChangeText={(state) => onChange({ ...value, state })} />
      <FormField label="ZIP" value={value.zip} error={errors.zip} onChangeText={(zip) => onChange({ ...value, zip })} />
    </View>
  );
}

<FormSection header="Shipping address" labelWidth={90}>
  <Switch label="Business address" value={business} onValueChange={setBusiness} />
  <AddressFields value={address} onChange={setAddress} errors={errors} />
  {business && <BusinessFields />}
</FormSection>
```

- **A child that renders Rows** isn't a row itself: its Rows are, in their order on screen. A child without Rows is one row, exactly as before.
- **A Row** looks like any other row: the row inset, the native row height and padding, the TextField defaults and the section's `labelWidth`.
- **Separators** go between consecutive rows, in order across the children and their Rows, with none under the last row of the card. Rows that mount and unmount (a suggestions row, a section component shown on a condition) bring their separators with them, and `-row-<index>` and `-separator-<index>` keep counting in row order.
- **Anything else** a child renders outside its Rows (a heading, a hint) sits between the rows around it as it is: the card's full width, with no inset, padding or separator. Give it its own padding, or put it in a Row.
- A Row inside another Row is plain content of that row. Outside a FormSection, and on Android and web, a Row renders its children as they are.

The library's fields don't split themselves into rows: a TextField is a row only as a direct child or inside a Row.

### Validation messages

An inset grouped list in UIKit shows a row's error under the card, in the section footer, not inside the row. On iOS a [TextField](/components/textfield#validation), embedded [SelectionMenu](/components/selectionmenu#in-a-formsection), [Checkbox](/components/checkbox#error) or [RadioGroup](/components/radiogroup#validation-message) in a FormSection does the same with a string `error`:

- The message is listed under the card, in row order, above the section's `footer`, in the footer style (footnote, at the row inset) in red, the color of TextField's error state. It goes when the `error` is cleared or the row unmounts.
- The row keeps its height. The control keeps its error look (the red caption, symbol or checkmark), and VoiceOver still reads the message with it: as the TextField's or SelectionMenu's hint, after the Checkbox's state, after each RadioGroup option's state.
- Supporting text that isn't an error stays in the row, and `error={true}` only changes the colors, as elsewhere.

| iOS 27, messages under the card |
| --- |
| ![The Shipping address section on iOS 27 with Street, City, State, ZIP, Company and Tax ID rows, the field labels in red, and five red messages under the card in row order above the gray footer](/img/components/formsection/messages-ios.webp) |

For your own fields, `useFormSectionMessage(message, options?)` lists a message the same way. It returns whether the section shows it, so the field leaves out its own in-row text:

```tsx
import { FormSection, TextField, useFormSectionMessage } from 'react-native-platform-components';

function TaxIDField({ value, onChangeText, message }: TaxIDFieldProps) {
  // true in an iOS FormSection while `message` is non-empty
  const inFooter = useFormSectionMessage(message, { testID: 'tax-id.error' });
  return (
    <FormSection.Row>
      <TextField label="Tax ID" value={value} onChangeText={onChangeText} error={!!message} />
      {message && !inFooter ? <Text style={styles.error}>{message}</Text> : null}
    </FormSection.Row>
  );
}
```

| Argument | Type | Description |
| --- | --- | --- |
| `message` | `string \| null \| undefined` | The message, in the place of the row the component is in. `null`, `undefined` or `''`: none |
| `options.testID` | `string` | Test identifier of the message's text under the card, besides the section's `<testID>-message-<index>` |

Outside an iOS FormSection (Android, web, no section) the hook does nothing and returns `false`. Android and web keep every message in its row, as Material and the web do.

### Matching your app's palette

The card, separators and text are in the system colors of an inset grouped list, which match a screen on `systemGroupedBackground`. An app with its own palette, such as a branded dark theme, passes its colors instead. Each key is optional and falls back to the system color:

| Key | Colors | Default |
| --- | --- | --- |
| `card` | The card behind the rows | `secondarySystemGroupedBackground` |
| `separator` | The separators between the rows, and the hairlines between a RadioGroup's options in a row | `separator` |
| `text` | The header and footer text | `secondaryLabel` |
| `message` | The rows' messages under the card | `systemRed` |

A `DynamicColorIOS` gives one color per appearance, so the section follows the switch between light and dark mode without a re-render:

```tsx
import { DynamicColorIOS } from 'react-native';
import { FormSection, TextField } from 'react-native-platform-components';

const formColors = {
  card: DynamicColorIOS({ light: 'rgb(250, 251, 255)', dark: 'rgb(45, 70, 123)' }),
  separator: DynamicColorIOS({ light: 'rgb(200, 210, 232)', dark: 'rgb(78, 104, 158)' }),
  text: DynamicColorIOS({ light: 'rgb(66, 84, 128)', dark: 'rgb(166, 184, 224)' }),
  message: DynamicColorIOS({ light: 'rgb(194, 0, 0)', dark: 'rgb(255, 138, 128)' }),
};

<View style={{ backgroundColor: DynamicColorIOS({ light: 'rgb(226, 232, 245)', dark: 'rgb(3, 12, 51)' }) }}>
  <FormSection header="Team" colors={formColors}>
    <TextField label="Email" value={email} onChangeText={setEmail} error={emailError} />
  </FormSection>
</View>
```

A theme object works as well: pass `colors={{ card: theme.colors.card, message: theme.colors.error }}` and the section repaints when the theme changes. `DynamicColorIOS` exists only on iOS, so build such values in iOS-only code; Android and web ignore `colors`, since they have no card.

The rows stay transparent over the card, so it shows behind them. The components in the rows keep their own colors: a TextField's error look is its own (set it with the field's color props), and only the messages listed under the card take `message`.

| Custom colors, light | Custom colors, dark |
| --- | --- |
| ![A Custom colors section on a pale blue screen: a near-white card with Team and Email fields, a switch and two radio options, blue-gray separators and header, and a dark red message under the card](/img/components/formsection/palette-light-ios.webp) | ![The same section in dark mode on a navy screen: a lighter navy card, blue separators, light blue header and footer, and a salmon message under the card](/img/components/formsection/palette-dark-ios.webp) |

Android and web render the children unchanged, so space them as the platform does there (for example `style={{ gap: 12 }}` on Android, between outlined fields).

### Corner radius

The card has the corners of an inset grouped list: 26 points with the iOS 26 design, 10 before. When the screen also has the app's own cards with another radius, such as a fee summary above a payment section, give the section the same radius with `cornerRadius`, so the screen has one corner style. The corners stay continuous, and the rows, separators, header and footer stay where they are.

```tsx
<View style={{ borderRadius: 8, borderCurve: 'continuous', padding: 16, backgroundColor: theme.colors.card }}>
  <Text>Transfer fee: $0.00</Text>
</View>
<FormSection header="Payment method" cornerRadius={8} colors={{ card: theme.colors.card }}>
  <Switch label="Save this card" value={saveCard} onValueChange={setSaveCard} />
</FormSection>
```

The other way round, `FormSection.defaultCornerRadius` is the system radius the section uses by default (26 or 10, from the design the app runs with), for the app's own cards to match the sections without copying the numbers:

```tsx
<View style={{ borderRadius: FormSection.defaultCornerRadius, borderCurve: 'continuous' }} />
```

On Android and web, which have no card, `cornerRadius` is ignored and `FormSection.defaultCornerRadius` is 12, the corners of a Material 3 card (the medium shape).

### Platform behavior

The iOS values were measured on `UITableView(style: .insetGrouped)` and SwiftUI's `Form` on iPhone simulators (iPhone SE, 16, 17 Pro, Air and 17 Pro Max on iOS 26.5; iPhone SE, 16 and 16 Pro on iOS 18.5). The row inset was also measured on iPad (iPad Pro 11-inch and iPad mini on iOS 26.5, iPad Pro 11-inch on iOS 18.5), in landscape, and on tables from 300pt to 1400pt wide, with regular and compact size classes and text sizes from XS to AX5.

The row inset is where the rows' content, the separators and the header and footer text start, measured from the card's edge. It follows the section's own width, not the window's, so a section in a sheet, a split view column or a padded container lines up with a native list of the same width. The size class and the text size don't change it.

| | iOS 26 | iOS 15 – 18 | Android, web |
| --- | --- | --- | --- |
| Card | `secondarySystemGroupedBackground` (or `colors.card`), 26pt continuous corners (or `cornerRadius`) | The same color, 10pt corners (or `cornerRadius`) | None |
| Row height | 52pt at the default text size, growing with the content | 44pt | The children's own |
| Row inset | 16pt in a section 362pt wide or narrower (a list up to 402pt wide, with its 20pt margins), and on an iPhone in landscape when the section spans the safe area as a full-width list does; 20pt otherwise | 16pt on iPad, on 375pt phones (iPhone SE, mini) and in a section 320pt wide or narrower; 20pt otherwise | None |
| Separators | `separator` color (or `colors.separator`), 1pt, inset from both ends by the row inset | Hairline, from the row inset to the trailing edge | None |
| Header | Body size, semibold, sentence case, `secondaryLabel`; 6pt above the card | Footnote, capitals, `secondaryLabel`; 7pt above the card | Android: Material's title small in `colorPrimary`. Web: semibold text |
| Footer | Footnote, `secondaryLabel`; 7pt below the card | The same | Android: Material's body small in `colorOnSurfaceVariant`. Web: small text in `GrayText` |

The header and footer follow Dynamic Type with the text styles Apple's lists use (`headline` or `footnote`), and the gaps around them grow with the text.

The iOS 26 design comes with Liquid Glass: it is used when [`isLiquidGlassSupported`](/components/liquidglass) is `true` (iOS 26 or newer, in a build made with Xcode 26 or newer). An app that keeps the earlier design by setting `UIDesignRequiresCompatibility` to `YES` in its Info.plist gets the iOS 18 section on iOS 26, matching the lists UIKit draws there. Its row inset still follows iOS 26 (16pt on a 402pt phone), as UIKit's does. iOS 27 ignores the key in apps built with Xcode 27 (the iOS 27 SDK) and draws the new design, and so does `FormSection`; built with Xcode 26, the app keeps the earlier design on iOS 27 too.

| iOS 18 |
| --- |
| ![The Payee section on iOS 18: a capitalized footnote header, a card with 10pt corners, 44pt rows and hairline separators that run to the trailing edge](/img/components/formsection/light-ios18.webp) |

The section has no margins of its own: place it with `style` or its parent's padding. Apple's lists put the card 20 points inside the safe area (16 in lists narrower than 360 points), which isn't always the row inset: on a 402pt iPhone the card is 20 points from the screen's sides and its rows are inset 16. They leave about 30 points between one section's card and the next section's header.

### Large text

At the accessibility text sizes the rows grow with their text and the separators stay at the rows' edges. A TextField's leading label moves above its field, and its row keeps its margins above the label and below the field, as in Apple's lists (see [Grouped forms on iOS](/components/textfield#grouped-forms-on-ios)), and the header and footer wrap. `maxFontSizeMultiplier` caps the header and footer; the rows' own components have their own `maxFontSizeMultiplier`.

### Accessibility

The header is a header (`accessibilityRole="header"`, a heading on web), so VoiceOver's rotor and TalkBack's headings navigation reach the section. The rows are the components inside them, each with its own label and role; the card and separators are not accessibility elements.

### Testing

The [Jest mock](/guides/testing) renders a view with the header (a `header`-role `Text`, `<testID>-header`), the children and the footer (`<testID>-footer`), without the card or separators. In Detox on iOS, the rows (`<testID>-row-<index>`) and separators (`<testID>-separator-<index>`) have frames you can assert, counted in row order across direct children and `FormSection.Row`s. Each message under the card is `<testID>-message-<index>`, in order, with the message as its accessibility label; its text also carries the field's own error testID (a TextField's `supportingTextTestID`, or the hook's `testID` option), so a test that checks a field's message by that id keeps working. The Jest mock renders `FormSection.Row` as its children and leaves the messages in the rows, as Android does.
