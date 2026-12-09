---
title: 'RadioButton'
description: 'A native radio button on its own for React Native: one Material 3 MaterialRadioButton on Android and one iOS list row with a trailing checkmark, for options spread out with other content between them, with RadioButtonGroup to give them one value.'
---

One option of a single choice, on its own, for screens where the options are spread out with other content between them: card rows and an "Add card" button in a payment picker, payee cards with the radio button as their header, or a filter sheet. It draws the same native control as one [RadioGroup](/components/radiogroup) option. When the options are a plain list, use RadioGroup.

- **Android**: one Material 3 `MaterialRadioButton` whose text is the label and, under it, the description, in the app's Material theme. The control is leading by default; `controlPosition: 'trailing'` puts it at the far edge.
- **iOS**: there is no system radio button. The component draws one row of the list idiom of Settings (a table cell's checkmark accessory): the label (and the description) leading and a `checkmark` trailing in the tint color while selected. The row highlights while pressed like a list cell.
- **Web**: a native `<input type="radio">` inside its `<label>`.

[`RadioButtonGroup`](#radiobuttongroup) gives scattered buttons one value, and one `radiogroup` for screen readers and the keyboard. A RadioButton works without a group too.

| iOS 26 | iOS 18 | Android |
| ------ | ------ | ------- |
| ![A payment picker on iOS 26: card rows with a trailing checkmark on Visa, an Add card button, and a disabled Account option with its note](/img/components/radiobutton/payment-ios.webp) | ![The same payment picker on iOS 18](/img/components/radiobutton/payment-ios18.webp) | ![The same payment picker on Android: Material 3 radio buttons, Visa checked](/img/components/radiobutton/payment-android.webp) |
| ![Payee cards on iOS 26, the radio button as each card's header with a larger label](/img/components/radiobutton/payees-ios.webp) | ![Payee cards on iOS 18](/img/components/radiobutton/payees-ios18.webp) | ![Payee cards on Android, a Material 3 radio button as each card's header](/img/components/radiobutton/payees-android.webp) |
| ![A sort list with the checkmark trailing, and the disabled, error and custom color looks on iOS 26](/img/components/radiobutton/sort-states-ios.webp) | | ![A sort list with controlPosition trailing, and the disabled, error and custom color looks on Android](/img/components/radiobutton/sort-states-android.webp) |

```tsx
import { Button, RadioButton, RadioButtonGroup } from 'react-native-platform-components';

const [payment, setPayment] = useState<string | null>('visa');

<RadioButtonGroup
  accessibilityLabel="Payment method"
  value={payment}
  onValueChange={setPayment}
>
  {cards.map((card) => (
    <RadioButton key={card.id} value={card.id} label={card.label} description={card.expires} />
  ))}
  <Button label="Add card" variant="tonal" onPress={addCard} />
  <Divider />
  <RadioButton
    value="account"
    label="Account"
    description="Not enough funds available."
    disabled
  />
  <RadioButton
    value="proceeds"
    label="Proceeds from sale"
    description="Funds from the sale arrive in 2–3 business days."
  />
</RadioButtonGroup>
```

### Props

| Prop                    | Type                                                                                           | Description                                                                                                                         |
| ----------------------- | ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `selected`              | `boolean`                                                                                      | The controlled state. Default: `false`, or what the group's `value` says. See [Controlled state](#controlled-state)                  |
| `onSelect`              | `() => void`                                                                                   | Called when the user picks the radio button while it isn't selected                                                                 |
| `value`                 | `string`                                                                                       | The button's value in a [RadioButtonGroup](#radiobuttongroup). Ignored outside a group                                              |
| `label`                 | `string`                                                                                       | Text beside the control. It wraps, and the control and the label are one touch target                                               |
| `description`           | `string`                                                                                       | Secondary text under the label, such as "Not enough funds available."                                                               |
| `disabled`              | `boolean`                                                                                      | Disables the radio button                                                                                                           |
| `error`                 | `boolean`                                                                                      | The error look, without a message. See [Error look](#error-look)                                                                     |
| `controlPosition`       | `'leading' \| 'trailing'`                                                                      | Where the control sits on Android and web. Default: `'leading'`. iOS ignores it. See [Control position](#control-position)           |
| `color`                 | `ColorValue`                                                                                   | Color of the control while selected. Default: the theme's. See [Colors](#colors)                                                    |
| `labelStyle`            | `LabelStyle`                                                                                   | The label's font (`fontFamily`, `fontSize`, `fontWeight`, `fontStyle`), as on [Button](/components/button). See [Label font](#label-font) |
| `haptics`               | `'selection' \| 'light' \| 'medium' \| 'heavy' \| 'success' \| 'warning' \| 'error' \| 'none'` | Haptic played when the user picks the radio button. See [Haptics](/guides/haptics). Default: none                                   |
| `maxFontSizeMultiplier` | `number`                                                                                       | Largest scale the label may reach with the system text size (Dynamic Type / font scale), as on `Text`. Unset or `0`: no cap         |
| `accessibilityLabel`    | `string`                                                                                       | Screen-reader label. Defaults to `label`                                                                                            |
| `testID`                | `string`                                                                                       | Test identifier, on the element with the label, the state and the touches. See [Testing](#testing)                                  |

### RadioButtonGroup

A `View` with `accessibilityRole="radiogroup"` for scattered radio buttons. It is not a native control: it hands its `value` and `onValueChange` to the `RadioButton`s with a `value` inside it, at any depth, so cards, buttons, dividers and notes can sit between them. On web it gives their inputs one `name`, so the browser's arrow keys move between them.

| Prop                 | Type                      | Description                                                                                                          |
| -------------------- | ------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| `value`              | `string \| null`          | Value of the chosen button (controlled). `null` / unset: none chosen yet                                             |
| `onValueChange`      | `(value: string) => void` | Called with a button's `value` when the user picks it, after the button's own `onSelect`                             |
| `accessibilityLabel` | `string`                  | Screen-reader name of the group, such as "Payment method"                                                            |
| `children`           | `ReactNode`               | The buttons and any other content                                                                                    |

It takes the other `View` props too (`style`, `testID`, …). A button's own `selected` wins over the group's `value`, for a button the app controls itself; a button without a `value` isn't part of the group.

### Controlled state

`selected` is controlled, as `value` is on RadioGroup: a tap calls `onSelect`, and the button is selected once `selected` is. If the parent doesn't update it, the button goes back. On Android the `MaterialRadioButton` checks at once (with Material's animation) and returns to `selected` once JavaScript has answered; on iOS the checkmark shows only when `selected` does. Tapping a selected radio button does nothing, as on both platforms, so `onSelect` is never called for it: a radio button can't be unselected by the user. To clear a group, set its `value` to `null`.

### Control position

Material draws a radio button with the control leading, and that is the default. For a list where the label comes first and the control sits at the far edge, such as a filter sheet, set `controlPosition: 'trailing'`:

```tsx
<RadioButtonGroup accessibilityLabel="Sort by" value={sort} onValueChange={setSort}>
  <RadioButton value="newest" label="Newest first" controlPosition="trailing" />
  <RadioButton value="priceLow" label="Price: low to high" controlPosition="trailing" />
</RadioButtonGroup>
```

- **Android**: the radio's drawable becomes the text's end drawable (as a single-choice list row draws its check mark), so the widget, its states, ripple and touch target stay the same. It follows RTL.
- **iOS**: ignored. The checkmark of a UIKit list row is always trailing.
- **Web**: the input moves to the end of its `<label>`.

### Label font

`labelStyle` sets the label's font, such as a larger, bolder label when the radio button is a card's header. It follows [Button](/components/button)'s `labelStyle`: each field falls back to the platform's, and the font scales with Dynamic Type and the font scale (capped by `maxFontSizeMultiplier`). The description keeps its own style, and the iOS checkmark stays the size of a list's accessory.

```tsx
<RadioButton value={payee.id} label={payee.name} labelStyle={{ fontSize: 20, fontWeight: '600' }} />
```

The label's color follows the platform (the label color, dimmed while disabled), as RadioGroup's does.

### Error look

`error` shows the error look without a message. A group's validation message is the app's to show, since the buttons are spread out; RadioGroup has a built-in one.

- **iOS**: the checkmark turns red, as in RadioGroup.
- **Android**: Material defines no error state for radio buttons, so the control takes the theme's `colorError` in every enabled state, as Material's checkbox does in its error state, and as in RadioGroup.
- **Web**: the input's `accent-color` is the error color, and it has `aria-invalid`.

### Colors

Leave `color` unset to follow the theme: the tint color on iOS, which follows the brand color from [`useNativeTheme`](/guides/theming), and the Material theme's `colorPrimary` on Android. `color` replaces it while the button is selected. Unselected and disabled buttons keep the theme's colors, and `error` wins over `color`.

- **iOS**: the color of the `checkmark`.
- **Android**: the checked state of the `MaterialRadioButton`'s button tint.
- **Web**: the input's `accent-color`.

### Accessibility

The testID, the label, the selected state and the touches are one element:

- **Android**: a `MaterialRadioButton` (TalkBack: "radio button, checked / not checked"). TalkBack reads the description after the label, as its hint. `RadioButtonGroup`'s view reports itself as a radio group (React Native's `radiogroup` role).
- **iOS**: a row. iOS has no radio button trait, so, as React Native does for `accessibilityRole="radio"`, the row's accessibility value says it: the description, then "radio button, checked" or "radio button, unchecked". These words are English, as React Native's are. A disabled button is not enabled (`notEnabled`).
- **Web**: a radio input labeled by its `<label>` (or `accessibilityLabel`), in a `role="radiogroup"` view when it is in a group.

The touch target is at least 44 points tall on iOS (a list row) and 48dp on Android (Material's minimum). The label follows Dynamic Type and the font scale, wraps at the largest sizes, and is measured again when the text size changes while the app runs. The row lays out right to left in RTL languages.

In an iOS [FormSection](/components/formsection), a RadioButton is a row like Checkbox: it is already a 44-point list row, so the section adds only the rest of its row height.

### Testing

`testID` is what Detox's `by.id` matches:

- **iOS**: the row's `accessibilityIdentifier`.
- **Android**: the `MaterialRadioButton`'s view tag, and its `resource-id` for Maestro and Appium.

```ts
await expect(element(by.id('pay-visa'))).toHaveLabel('Visa •••• 4242');
await element(by.id('pay-visa')).tap();

if (device.getPlatform() === 'android') {
  await expect(element(by.id('pay-visa'))).toHaveToggleValue(true);
} else {
  await expect(element(by.id('pay-visa'))).toHaveValue(
    'Expires 08/28, radio button, checked'
  );
}
```

In Jest, the [mock](/guides/testing) renders a `Pressable` with the radio role, its `testID` and `accessibilityState.checked`, and `RadioButtonGroup` is the real one.

### Android theme

The radio button is built from the app's Material theme, so it takes your colors, and it follows [`useNativeTheme`](/guides/theming). With an AppCompat theme it falls back to Material 3 defaults and logs one warning (see [Android Theme Configuration](/guides/android-theme)).
