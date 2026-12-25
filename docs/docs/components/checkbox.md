---
title: 'Checkbox'
description: 'A native checkbox for React Native: Material 3 MaterialCheckBox with its error and indeterminate states on Android, the iOS list idiom (a circle that fills into checkmark.circle.fill) on iOS, with a wrapping label, an error message, haptics and controlled state.'
---

<table>
  <tr>
    <td align="center"><strong>iOS</strong></td>
    <td align="center"><strong>Android</strong></td>
  </tr>
  <tr>
    <td><img src="https://raw.githubusercontent.com/JarX-Concepts/react-native-platform-components/main/assets/ios-checkbox.gif" height="480" alt="Checkbox on iOS" /></td>
    <td><img src="https://raw.githubusercontent.com/JarX-Concepts/react-native-platform-components/main/assets/android-checkbox.gif" height="480" alt="Checkbox on Android" /></td>
  </tr>
</table>

A checkbox with a label that wraps, for agreements ("I have read the …") and lists of options that can each be on or off. The box and the label are one touch target, and one element for screen readers and tests.

- **Android**: Material 3 `MaterialCheckBox`, with the label as the widget's own text, in the app's Material theme. `checked: 'indeterminate'` is its indeterminate state, and `error` its error state (`isErrorShown`).
- **iOS**: there is no system checkbox. The component draws the list idiom: a row with a leading `circle` that fills into `checkmark.circle.fill` in the tint color when checked (`minus.circle.fill` when indeterminate), as in Reminders. The row highlights while pressed like a list cell. In the error state the symbol turns red and the message sits under the label.
- **Web**: a native `<input type="checkbox">` inside its `<label>`.

| iOS 26                                                                                                                                                          | Android                                                                                                                                                              |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ![An agreement checkbox with a long label and an error message, and a parent checkbox over its children, on iOS 26](/img/components/checkbox/checkbox-ios.webp) | ![Material 3 checkboxes: an agreement in the error state, and an indeterminate parent over its children, on Android](/img/components/checkbox/checkbox-android.webp) |
| ![The same checkboxes in dark mode on iOS 26](/img/components/checkbox/checkbox-ios-dark.webp)                                                                  | ![The same Material 3 checkboxes in dark mode on Android](/img/components/checkbox/checkbox-android-dark.webp)                                                       |

```tsx
import { Checkbox } from 'react-native-platform-components';

const [accepted, setAccepted] = useState(false);
const [error, setError] = useState<string>();

<Checkbox
  label="I have read and agree to the Terms of Service and the Privacy Policy."
  checked={accepted}
  onCheckedChange={(checked) => {
    setAccepted(checked);
    if (checked) setError(undefined);
  }}
  error={error}
/>

<Button
  title="Create account"
  onPress={() => {
    if (!accepted) setError('Accept the terms to create your account');
  }}
/>
```

### Props

| Prop                     | Type                                                                                           | Description                                                                                                                               |
| ------------------------ | ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `checked`                | `boolean \| 'indeterminate'`                                                                   | The controlled state (required). See [Controlled state](#controlled-state) and [Indeterminate](#indeterminate)                            |
| `onCheckedChange`        | `(checked: boolean) => void`                                                                   | Called when the user toggles the checkbox, with the state asked for: the opposite of `checked`, and `true` from `'indeterminate'`         |
| `label`                  | `string`                                                                                       | Text beside the box. It wraps onto as many lines as it needs                                                                              |
| `disabled`               | `boolean`                                                                                      | Disables the checkbox                                                                                                                     |
| `color`                  | `ColorValue`                                                                                   | Color of the box while checked or indeterminate. Default: the theme's. See [Colors](#colors)                                              |
| `error`                  | `boolean \| string`                                                                            | Error state. A string is also the message shown under the label. See [Error](#error)                                                      |
| `labelStyle`             | `LabelStyle`                                                                                   | The label's font (`fontFamily`, `fontSize`, `fontWeight`, `fontStyle`), as on [Button](/components/button). See [Label font](#label-font) |
| `haptics`                | `'selection' \| 'light' \| 'medium' \| 'heavy' \| 'success' \| 'warning' \| 'error' \| 'none'` | Haptic played when the user toggles the checkbox. See [Haptics](/guides/haptics). Default: none                                           |
| `maxFontSizeMultiplier`  | `number`                                                                                       | Largest scale the label may reach with the system text size (Dynamic Type / font scale), as on `Text`. Unset or `0`: no cap               |
| `accessibilityLabel`     | `string`                                                                                       | Screen-reader label. Defaults to `label`                                                                                                  |
| `testID`                 | `string`                                                                                       | Test identifier, on the element that carries the label, the state and the touches. See [Testing](#testing)                                |
| `android.checkmarkColor` | `ColorValue`                                                                                   | Android: color of the check mark while checked or indeterminate. See [Colors](#colors)                                                    |

### Controlled state

`checked` is controlled, like React Native's `Switch`: a tap calls `onCheckedChange`, and the box shows the new state once `checked` changes. If the parent doesn't update it, the checkbox goes back. On Android the `MaterialCheckBox` toggles (with its animation) as soon as it is tapped and returns to `checked` once JavaScript has answered; on iOS the row shows only what `checked` says.

### Indeterminate

`checked: 'indeterminate'` is the mixed state of a parent checkbox whose children are partly checked: Material's indeterminate box on Android, `minus.circle.fill` on iOS, the input's `indeterminate` flag on the web, and "mixed" for screen readers. A tap on an indeterminate checkbox asks for `true`, as on the other platforms.

```tsx
const all =
  selected.length === channels.length
    ? true
    : selected.length === 0
      ? false
      : 'indeterminate';

<Checkbox
  label="All notifications"
  checked={all}
  onCheckedChange={(checked) => setSelected(checked ? channels : [])}
/>;
```

### Error

`error` follows [TextField](/components/textfield)'s `error`: `true` shows the error look, and a string also shows that message. A string fits the usual form case, where the message says what is wrong ("Accept the terms to create your account") and appears only after a failed submit.

- **Android**: Material 3's error state (`isErrorShown`), which draws the box in the theme's `colorError`. The message goes under the label, lined up with its start, in `colorError` and Material's supporting-text style (Body Small). TalkBack reads it with the checkbox (`errorAccessibilityLabel`); with `error={true}` it reads Material's localized "Error: invalid".
- **iOS**: the symbol turns `systemRed`, and the message sits under the label in red (footnote), inside the row. VoiceOver reads it after the checkbox's state. In a [FormSection](/components/formsection#validation-messages) the message is listed under the card instead, in the section footer, and VoiceOver still reads it with the checkbox.

### Colors

Leave `color` unset to follow the theme: the tint color on iOS, which follows the brand color from [`useNativeTheme`](/guides/theming), and the Material theme's `colorPrimary` on Android. `color` replaces it while the box is checked or indeterminate, so a screen with its own palette can color its checkboxes to match. The unchecked, disabled and error looks keep the theme's colors.

```tsx
<Checkbox
  label="Remember me"
  checked={remember}
  onCheckedChange={setRemember}
  color="#2E7D32"
/>
```

- **iOS**: the color of the `checkmark.circle.fill` / `minus.circle.fill` symbol.
- **Android**: the checked and indeterminate states of the `MaterialCheckBox`'s `buttonTintList`. The check mark inside the box turns black or white, whichever contrasts more with `color`, so it stays readable in light and dark mode. For a branded mark, set `android.checkmarkColor` (Compose's `CheckboxColors.checkmarkColor`): it colors the check mark and the indeterminate dash, with or without `color`. The disabled and error looks keep the theme's.
- **Web**: the input's `accent-color`.

```tsx
<Checkbox
  label="Remember me"
  checked={remember}
  onCheckedChange={setRemember}
  color="#FFC107"
  android={{ checkmarkColor: '#3E2723' }}
/>
```

iOS has no check mark color: the mark is cut out of the symbol, so it shows what is behind the checkbox. Browsers pick a mark that contrasts with `accent-color`.

### Label font

`labelStyle` sets the label's font, as on [Button](/components/button#styling). Each field falls back to the platform's: UIKit's body style (17pt) on iOS, the Material theme's text appearance on Android. It fits a checkbox into smaller text, such as an agreement under a block of 13pt legal text, where a body-size label would read like a heading:

```tsx
<Text style={{ fontSize: 13 }}>{legalText}</Text>
<Checkbox
  label="I agree to the Terms of Service and the Privacy Policy"
  labelStyle={{ fontSize: 13 }}
  checked={agreed}
  onCheckedChange={setAgreed}
/>
```

- The font scales with Dynamic Type and the font scale from the size you give (on iOS along the body style's curve, as a `Text` `fontSize` does), capped by `maxFontSizeMultiplier`.
- Only the label changes. The box (the iOS symbol, Material's box) and the error message keep their platform size, and the row keeps its 44pt (iOS) / 48dp (Android) minimum height. A smaller label makes a shorter row once it wraps onto fewer lines.
- **Web**: the font goes on the label's `<span>`.

The label's color follows the platform (the label color, dimmed while disabled).

### Accessibility

The testID, the label and the touch target are one element, which carries the checkbox role and the checked state:

- **Android**: the `MaterialCheckBox`, a checkable view that TalkBack announces as a checkbox, checked, not checked or partially checked.
- **iOS**: the row. iOS has no checkbox trait, so, as React Native does for `accessibilityRole="checkbox"`, the row's accessibility value says it: "checkbox, checked", "checkbox, unchecked" or "checkbox, mixed", followed by the error message. These words are English, as React Native's are.
- **Web**: the `<input type="checkbox">`, with `aria-invalid` in the error state and the message as its description (`aria-describedby`).

The label follows Dynamic Type and the font scale (capped by `maxFontSizeMultiplier`), with or without a `labelStyle`, and the row lays out right to left in RTL languages.

### iOS: Switch or Checkbox

For a single on/off setting that applies at once, such as "Notifications", iOS uses a switch: React Native's `Switch` is a `UISwitch`. Use `Checkbox` where a form asks the user to confirm or pick items before submitting, such as an agreement or a list of channels, which is where Material uses a checkbox too.

### Testing

`testID` is what Detox's `by.id` matches, and that element has the label and takes the taps:

- **iOS**: the row's `accessibilityIdentifier`; the host view carries none.
- **Android**: the `MaterialCheckBox`'s view tag, and its `resource-id` for Maestro and Appium.

```ts
await expect(element(by.id('terms'))).toHaveLabel(
  'I have read and agree to the Terms of Service and the Privacy Policy.'
);
await element(by.id('terms')).tap();

// The state
if (device.getPlatform() === 'android') {
  await expect(element(by.id('terms'))).toHaveToggleValue(true);
} else {
  await expect(element(by.id('terms'))).toHaveValue('checkbox, checked');
}
```

In Jest, the [mock](/guides/testing) renders a `Pressable` with the checkbox role, `testID`, the label and `accessibilityState.checked` (`'mixed'` when indeterminate).

### Android theme

The checkbox is built from the app's Material theme, so it takes your colors (`colorPrimary`, `colorError`), and it follows [`useNativeTheme`](/guides/theming). With an AppCompat theme it falls back to Material 3 defaults and logs one warning, like the other Material components (see [Android Theme Configuration](/guides/android-theme)).
