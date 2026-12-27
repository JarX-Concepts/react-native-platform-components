---
title: 'SelectionMenu'
description: 'Native selection menu for React Native: system menus on iOS, Material exposed dropdown or Spinner on Android, with icons, subtitles and a searchable dropdown.'
---

<table>
  <tr>
    <td align="center"><strong>iOS</strong></td>
    <td align="center"><strong>Android</strong></td>
  </tr>
  <tr>
    <td><img src="https://cdn.jsdelivr.net/gh/JarX-Concepts/react-native-platform-components@main/assets/ios-selectionmenu.gif" height="480" alt="SelectionMenu on iOS" /></td>
    <td><img src="https://cdn.jsdelivr.net/gh/JarX-Concepts/react-native-platform-components@main/assets/android-selectionmenu.gif" height="480" alt="SelectionMenu on Android" /></td>
  </tr>
</table>

Native selection menu with **modal** and **embedded** modes.

### Props

| Prop                     | Type                                                                                           | Description                                                                                                                              |
| ------------------------ | ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `options`                | `SelectionMenuOption[]`                                                                        | Options to display. See [SelectionMenuOption](#selectionmenuoption)                                                                      |
| `selected`               | `string \| null`                                                                               | Currently selected option's `data` value                                                                                                 |
| `disabled`               | `boolean`                                                                                      | Disables the menu                                                                                                                        |
| `placeholder`            | `string`                                                                                       | Placeholder text when no selection. Without one, an embedded iOS menu shows only its chevron. See [Empty field](#empty-field)            |
| `presentation`           | `'modal' \| 'embedded'`                                                                        | Presentation mode (default: `'modal'`)                                                                                                   |
| `visible`                | `boolean`                                                                                      | Controls modal mode menu visibility                                                                                                      |
| `haptics`                | `'selection' \| 'light' \| 'medium' \| 'heavy' \| 'success' \| 'warning' \| 'error' \| 'none'` | Haptic played when the user picks an option. See [Haptics](/guides/haptics). Default: none                                               |
| `onSelect`               | `(data, label, index) => void`                                                                 | Called when user selects an option                                                                                                       |
| `onRequestClose`         | `() => void`                                                                                   | Called when menu is dismissed without selection                                                                                          |
| `android.material`       | `'system' \| 'm3'`                                                                             | Material Design style preference                                                                                                         |
| `android.searchable`     | `boolean`                                                                                      | Embedded `m3` only: typing filters the options. See [Searchable dropdown](#searchable-dropdown-android)                                  |
| `minFieldHeight`         | `number`                                                                                       | Embedded only: smallest height of the field in points (dp). See [Form field](#form-field)                                                |
| `fieldPaddingHorizontal` | `number`                                                                                       | Embedded only: space between the field's sides and its text in points (dp). See [Form field](#form-field)                                |
| `ios.borderStyle`        | `'none' \| 'roundedRect'`                                                                      | Embedded only: a borderless pop-up button (default) or a field box. See [Form field](#form-field)                                        |
| `android.variant`        | `'outlined' \| 'filled'`                                                                       | Embedded `m3` only: the Material exposed dropdown style (default: `'outlined'`)                                                          |
| `android.dense`          | `boolean`                                                                                      | Embedded `m3` only: the dense, shorter field                                                                                             |
| `label`                  | `string`                                                                                       | Embedded only: the field's label, as on TextField. See [Label, supporting text and errors](#label-supporting-text-and-errors)                                     |
| `supportingText`         | `string`                                                                                       | Embedded only: helper text below the field                                                                                              |
| `error`                  | `boolean \| string`                                                                            | Embedded only: error state; a string is the message, in place of the supporting text. See [Label, supporting text and errors](#label-supporting-text-and-errors)  |
| `supportingTextTestID`   | `string`                                                                                       | Embedded only: test identifier of the line below the field (supporting text or error)                                                  |
| `reserveSupportingText`  | `boolean`                                                                                      | Embedded only: keep the line below the field while it's empty, so the layout doesn't move. Default: `false`                            |
| `errorColor`             | `ColorValue`                                                                                   | Embedded only: color of the error state, as on TextField. Default: the platform's error red                                            |
| `containerColor`         | `ColorValue`                                                                                   | Embedded only: the field's background, as on TextField. Ignored by the Android `system` Spinner                                        |
| `maxFontSizeMultiplier`  | `number`                                                                                       | Embedded only: cap on the system text size scale, as on `Text`. Unset or `0`: no cap. Ignored on web                                   |
| `ios.labelPlacement`     | `'above' \| 'leading'`                                                                         | Embedded only: the label above the field, or in a leading column beside it. Default: `'leading'` in a FormSection, else `'above'`. See [In a FormSection](#in-a-formsection) |
| `ios.labelWidth`         | `number`                                                                                       | Embedded only: width of the leading label column. Not used by a borderless menu's FormSection row. Default: the FormSection's `labelWidth`, else 100 |
| `ios.leadingFallback`    | `'above' \| 'none'`                                                                            | Embedded only: a leading label that doesn't fit moves above the field (default), or stays and wraps. Not used by a borderless menu's FormSection row |
| `testID`                 | `string`                                                                                       | Embedded: on the field, which also has the label and takes the touches. Modal: on the component's view. See [Testing](#testing)          |
| `accessibilityLabel`     | `string`                                                                                       | Embedded: the field's label, with the shown option as its value. Default: the field is labeled by what it shows. See [Testing](#testing) |

### SelectionMenuOption

| Property   | Type                     | Description                                                                         |
| ---------- | ------------------------ | ----------------------------------------------------------------------------------- |
| `label`    | `string`                 | Display text                                                                        |
| `data`     | `string`                 | Payload returned by `onSelect`; what `selected` matches                             |
| `disabled` | `boolean`                | Keeps the option visible but prevents user selection (default: `false`)             |
| `subtitle` | `string`                 | Secondary text under the label. See [Icons and subtitles](#icons-and-subtitles)     |
| `icon`     | `string \| PlatformIcon` | Icon next to the label, the same shapes as [Button icons](/components/button#icons) |

### Modes

- **Modal mode** (default): Menu visibility controlled by `visible` prop. Use for custom trigger UI.
- **Embedded mode** (`presentation="embedded"`): Native picker UI rendered inline. Menu managed internally.

On Android, opening an embedded menu that can't be typed in (the `system` Spinner, or an `m3` dropdown that isn't `searchable`) hides a keyboard another field left up, and the list opens once it has gone, so it gets the whole window as the platform's pickers do. A `searchable` dropdown keeps the keyboard for typing.

### Modal mode

In modal mode the component is invisible and takes no touches; it only marks where the menu opens. Place it next to your own trigger, set `visible` to open the menu, and close it again from `onSelect` and `onRequestClose`:

```tsx
const [open, setOpen] = useState(false);

<Pressable onPress={() => setOpen(true)}>
  <Text>{selected ?? 'Pick a state'}</Text>
</Pressable>
<SelectionMenu
  options={STATES}
  selected={selected}
  visible={open}
  onSelect={(data) => {
    setSelected(data);
    setOpen(false);
  }}
  onRequestClose={() => setOpen(false)}
/>
```

- **iOS 17.4+**: a real system `UIMenu`, with the system look (Liquid Glass on iOS 26), scrolling and the checkmark on the selected option. It hangs off an invisible `UIButton` over the component's frame (`showsMenuAsPrimaryAction`), which `visible` opens with `UIControl.performPrimaryAction()`. A tap outside dismisses it and calls `onRequestClose`; setting `visible` back to `false` closes it without a callback. On iOS 26 that dismissing tap also reaches the view underneath.
- **iOS 15.1 to 17.3**: UIKit has no public way to open a menu without a touch, so modal mode falls back to a popover styled like a system menu (a blurred material panel), with the checkmark on the selected row. It shows labels only: no icons or subtitles.
- **Android**: a `PopupMenu` anchored to the component, with a radio indicator on the selected option.

| iOS 26                                                                                            | iOS 18                                                                                              | Android                                                                                   |
| ------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| ![The system menu opened from modal mode on iOS 26](/img/components/selectionmenu/modal-ios.webp) | ![The system menu opened from modal mode on iOS 18](/img/components/selectionmenu/modal-ios18.webp) | ![The popup menu with icons on Android](/img/components/selectionmenu/modal-android.webp) |

### Selected option

The option matching `selected` is marked natively when the menu is open:

- **iOS** (both modes): a single-selection `UIMenu` with the system checkmark on the selected action. Before iOS 17.4, modal mode's popover draws the checkmark in the leading position like a system menu.
- **Android modal**: a single-choice `PopupMenu` group with the selected item checked (radio indicator).
- **Android embedded, `m3`**: the exposed dropdown highlights the selected item and opens scrolled to it. Its list opens below the field, or above the field and its floating label when it doesn't fit below and there's more room above, and is no taller than the room on that side: a long list scrolls instead of covering the field. Up to 1.17.0, a long list or a field low on the screen could open over the field.
- **Android embedded, `system`**: the Spinner shows the selected label, or `placeholder` when `selected` is `null`. The placeholder is not a selectable option.

Selection stays controlled: the mark follows the `selected` prop, not the last tap.

### Empty field

With nothing selected, the embedded field shows `placeholder`. Without a placeholder it shows no text, as no platform has a translated word for it:

- **iOS:** only the chevron (and the rounded rect with `ios.borderStyle: 'roundedRect'`), as a SwiftUI `Picker` with no matching selection does. Up to 1.23.1 it showed the English "Select".
- **Android:** the `m3` field is empty; the `system` Spinner shows the `label`, if there is one.
- **Web:** the `<select>` shows an empty, disabled first option.

Give the field a `placeholder` or a `label` in the app's language, so it says what to pick. Without a `label` or `accessibilityLabel`, the field's screen-reader name is the placeholder on iOS; on the web it falls back to the English "Select an option", so set `accessibilityLabel` there in an app that isn't in English.

Use a unique, non-empty `data` string for each option. Native controls reserve
the empty string for no selection; use `selected={null}` to clear the choice.
Development builds warn about empty or duplicate identifiers without logging
their contents.

Set `disabled: true` on an option to show an unavailable choice. It remains in
the list and keeps its original callback index; the Android searchable dropdown
also preserves its disabled state while filtering. The parent can still select
a disabled option programmatically through `selected`. Reopen an already open
native menu after changing its options to refresh the visible menu snapshot.

```tsx
<SelectionMenu
  presentation="embedded"
  selected={plan}
  onSelect={setPlan}
  options={[
    { label: 'Basic', data: 'basic' },
    { label: 'Team — currently unavailable', data: 'team', disabled: true },
    { label: 'Enterprise', data: 'enterprise' },
  ]}
/>
```

### Icons and subtitles

Each option can carry an `icon` and a `subtitle`:

```tsx
const OPTIONS = [
  {
    label: 'Push',
    data: 'push',
    subtitle: 'On this device',
    icon: { type: 'image', source: require('./bell.png') },
  },
  {
    label: 'Email',
    data: 'email',
    subtitle: 'A daily digest',
    icon: { ios: 'envelope', android: 'send' },
  },
  {
    label: 'Off',
    data: 'off',
    subtitle: 'No notifications',
    icon: { ios: 'bell.slash', android: 'remove_circle' },
  },
];
```

- **iOS**: `UIAction.image` and `UIAction.subtitle`, in both modes (from iOS 17.4 in modal mode).
- **Android modal**: the `PopupMenu` shows the icons (`setForceShowIcon`). Its rows have a single line, so subtitles aren't shown there.
- **Android embedded, `m3`**: the exposed dropdown's rows get a leading icon and a second line, laid out like Material list items. The closed field shows the label.
- **Android embedded, `system`**: labels only. The platform Spinner sizes its list to the widest row and anchors it at the field's start, so rich rows would run off the edge of the screen.

Image sources are drawn as templates in the menu's icon color unless `tinted: false`; on Android they sit in the 24dp icon box, scaled down if larger.

| Android embedded (`m3`)                                                                                                  |
| ------------------------------------------------------------------------------------------------------------------------ |
| ![Dropdown rows with icons and subtitles in the M3 exposed dropdown](/img/components/selectionmenu/rich-m3-android.webp) |

### Form field

In a form, the embedded menu can take the same size as a [TextField](/components/textfield) beside it.

- **iOS:** `ios.borderStyle: 'roundedRect'` draws the field box, a copy of `UITextField`'s rounded rect (34pt, a hairline border, 7pt of padding). The selected option shows in the label color, the placeholder in the placeholder color, and a chevron sits at the trailing edge. The default, `'none'`, is the borderless pop-up button, 44pt tall: the selected option in the tint color, the placeholder in the placeholder color (as a TextField's beside it, so an empty picker doesn't look answered), and the chevron in the tint color either way.
- **Android:** `android.material: 'm3'` is the Material 3 exposed dropdown menu. `android.variant` (`'outlined'` or `'filled'`) and `android.dense` select the same styles as on TextField: 56dp, or 48dp dense. The `placeholder` is the field's floating label, as a TextField's `label` is. The default `'system'` Spinner is as tall as Material's 48dp touch target.

`minFieldHeight` and `fieldPaddingHorizontal` work as they do on TextField. `minFieldHeight` is the smallest height of the field: the extra space goes above and below the text, which stays centered, and Material's resting label stays level with it. `fieldPaddingHorizontal` is the space between the field's leading side and its text; the trailing side keeps room for the arrow or chevron. A `style` height taller than the field centers it on Android; on iOS the box takes the full height.

```tsx
<TextField label="City" value={city} onChangeText={setCity} />
<SelectionMenu
  presentation="embedded"
  options={STATES}
  selected={state}
  placeholder="State"
  onSelect={setState}
  ios={{ borderStyle: 'roundedRect' }}
  android={{ material: 'm3' }}
/>
```

| iOS 26                                                                                                                                | Android                                                                                                                                |
| ------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| ![A TextField and a SelectionMenu with the rounded rect, the same size, on iOS 26](/img/components/selectionmenu/form-field-ios.webp) | ![A Material TextField and an exposed dropdown menu, the same size, on Android](/img/components/selectionmenu/form-field-android.webp) |

### Label, supporting text and errors

The embedded field takes TextField's field text, with the same props, types and defaults: `label`, `supportingText`, `error`, `supportingTextTestID`, `reserveSupportingText`, `errorColor`, `containerColor` and `maxFontSizeMultiplier`. The new lines sit outside the field: `minFieldHeight` is still the height of the field itself. Modal mode ignores them.

- **iOS:** the `label` is a caption above the field (subheadline); in a [FormSection](/components/formsection) it is the row's label, as in a native form picker (see [In a FormSection](#in-a-formsection)). The supporting text or the error message is a footnote line below the field. In the error state the caption and the line turn red; with `ios.borderStyle: 'roundedRect'` and a `containerColor` (or a `fieldPaddingHorizontal`) the box's outline does too, as TextField's drawn box does. VoiceOver reads the label, the shown option as its value, and the line as its hint.
- **Android `m3`:** the label is the exposed dropdown's floating label, and the supporting text and error are `TextInputLayout`'s helper text and error, as on TextField. With a `label`, the `placeholder` shows in the field only while the label is floated, as a TextField's does; without one, the placeholder is the floating label, as before.
- **Android `system`:** a `Spinner` has no label of its own. It shows the `placeholder` while nothing is selected, else the `label`, and TalkBack reads the `label` as the field's label. The supporting text or error is a line below it, in the theme's secondary or error color, as on TextField's platform field. `containerColor` is ignored.
- **Web:** the label is a caption above the `<select>`, which it also names, and the line below is linked to it with `aria-describedby`; the error sets `aria-invalid` and a red border. `maxFontSizeMultiplier` is ignored, as it is on web TextFields.

`error={true}` turns the field and its supporting text red without a message. A string is the message, shown in place of the supporting text. `reserveSupportingText` keeps the line's height while it's empty, so a message that comes and goes doesn't move the form.

```tsx
<SelectionMenu
  presentation="embedded"
  label="Ship from"
  placeholder="Select a state"
  supportingText="Where the package starts"
  error={submitted && !state ? 'Pick a state to ship from.' : undefined}
  supportingTextTestID="ship-from-line"
  reserveSupportingText
  options={STATES}
  selected={state}
  onSelect={setState}
  ios={{ borderStyle: 'roundedRect' }}
  android={{ material: 'm3' }}
/>
```

| iOS 26 | Android |
| --- | --- |
| ![Ship from and Size menus on iOS 26 with captions above them, the Select a size placeholder in gray, the Ship from box tinted with a red outline, and a FormSection Delivery card with Carrier and Speed rows, their labels at the leading edge and the placeholder Choose in light gray and the value Standard in the darker gray of a row's value at the trailing edge, in the error state: red captions, Pick a state to ship from under the box, the Size supporting text in red, and Choose a carrier under the card](/img/components/selectionmenu/field-text-ios.webp) | ![The same menus on Android: Material exposed dropdowns labeled Ship from, Size and Carrier in the error state, with red outlines, Pick a state to ship from under Ship from, the Size supporting text in red, and Choose a carrier under the Carrier dropdown](/img/components/selectionmenu/field-text-android.webp) |

#### In a FormSection

On iOS an embedded menu with a `label` in a [FormSection](/components/formsection) is a native form picker row, as SwiftUI draws a `Picker` in a `Form` (iOS 26 and earlier):

- The label sits at the row's leading edge in the label color, at its own width: the section's `labelWidth` and `ios.leadingFallback` don't apply to it.
- The value and its chevron sit at the trailing edge in the secondary label color, like the values of the rows around them, as in Settings; a placeholder is in the placeholder color. The menu opens from them. Outside a FormSection the borderless pop-up stays in the tint color.
- When the label and the value don't fit on one line, and at every accessibility text size, the value moves under the label, indented, and wraps if it has to.
- `ios={{ labelPlacement: 'above' }}` keeps the caption above the pop-up instead. A `roundedRect` menu keeps TextField's leading label column, with the section's `labelWidth`.
- Without a `label`, the menu is placed in the row as any other view.

A string `error` goes under the card with the section's other [validation messages](/components/formsection#validation-messages), in row order, carrying the `supportingTextTestID`; the caption stays red and VoiceOver still reads the message as the field's hint. Android and web show the menu as it is, with its own line.

### Searchable dropdown (Android)

With `presentation="embedded"`, `android.material="m3"` and `android.searchable`, the exposed dropdown's field takes typing and filters the options as the user types: an option matches when its label, or one of its words, starts with the text (case-insensitive, as Android's `ArrayAdapter` filters).

```tsx
<SelectionMenu
  presentation="embedded"
  options={STATES}
  selected={selected}
  placeholder="State"
  android={{ material: 'm3', searchable: true }}
  onSelect={(data) => setSelected(data)}
/>
```

- Tapping the field selects its text, so typing replaces it, and opens the full list.
- Picking an option calls `onSelect`. The text is only a query: `selected` stays the source of truth.
- When the field loses focus (the keyboard's Done key, a tap outside the open list, or a pick), the query goes and the field shows the selected option's label again, or the placeholder when nothing is selected. Text that matches nothing never becomes a selection.

`searchable` is ignored in modal mode, by the `system` Spinner and on iOS, where menus aren't searchable.

| Android                                                                                                                      |
| ---------------------------------------------------------------------------------------------------------------------------- |
| ![The M3 exposed dropdown filtered to the states starting with "new"](/img/components/selectionmenu/searchable-android.webp) |

### Testing

In embedded mode, `testID` is on the field: the native view that shows the selected option (or the placeholder), has the accessibility label and opens the menu when tapped. An end-to-end test can find it by ID, read its label as the selection changes and tap it:

```ts
// Detox
await waitFor(element(by.id('state-menu')))
  .toHaveLabel('Select a state')
  .withTimeout(6000);
await element(by.id('state-menu')).tap();
await element(by.text('Arizona')).atIndex(0).tap();
await waitFor(element(by.id('state-menu')))
  .toHaveLabel('Arizona')
  .withTimeout(6000);
```

| Field                         | View with the `testID`                         | Label                                                                                                                                                                                                                                                                                |
| ----------------------------- | ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| iOS (both `ios.borderStyle`s) | The menu `UIButton`, the size of the field     | The shown option or placeholder; with `accessibilityLabel` or `label`, that label and the shown text as its value                                                                                                                                                                             |
| Android `m3` exposed dropdown | The dropdown's text field (an `EditText`)      | With `accessibilityLabel`, that label (its content description) and the selected option as its state description. Without one, TalkBack reads the text with the placeholder (Material's floating label), and Detox's `toHaveLabel` finds no label: check the value with `toHaveText` |
| Android `system` Spinner      | The `Spinner`                                  | The shown option or placeholder; with `accessibilityLabel`, that label and the shown option as its state description                                                                                                                                                                 |

On Android, the open list of the `system` Spinner and of the `m3` dropdown is a `DropDownListView` in a modal popup, a window with focus, which Espresso (and so Detox) searches. Scope the option to it, so the field's own text doesn't match too:

```ts
// Detox, Android
await element(by.id('state-menu')).tap();
await element(
  by.text('Arizona').withAncestor(by.type('android.widget.DropDownListView'))
).tap();
await waitFor(element(by.id('state-menu')))
  .toHaveText('Arizona') // the m3 field; toHaveLabel for the Spinner
  .withTimeout(6000);
```

With `android.searchable`, the list stays in the dropdown's own popup: the field keeps the focus and the keyboard while the user types, so the list is in a window without focus, which Espresso doesn't search. Tap an option there by its position on screen, for example from the bounds `adb shell uiautomator dump --windows` reports, or with UI Automator, Appium or Maestro, which see every window. Up to 1.16.0, the list of every `m3` dropdown was in a window without focus.

The host view React Native creates carries neither the ID nor the label, so VoiceOver and TalkBack announce the field once. In modal mode the component has no field of its own: `testID` and `accessibilityLabel` stay on its invisible view, and your trigger carries its own.

With a `label`, check it with `toHaveLabel` on iOS. On Android `m3` it is the floating label (the text field's hint), and on the `system` Spinner the content description. The line below the field (supporting text or error) carries `supportingTextTestID`, so `expect(element(by.id('ship-from-line'))).toHaveText('Pick a state to ship from.')` works on both platforms; in an iOS FormSection the message under the card carries it.

Up to 1.9.0, the embedded `testID` was on the component's container. Tests that reached the field through it, such as `element(by.type('android.widget.EditText').withAncestor(by.id('state-menu')))`, find it with `element(by.id('state-menu'))` now.

See [Test IDs in end-to-end tests](/guides/testing#test-ids-in-end-to-end-tests). The [Jest mock](/guides/testing) renders the embedded field as a view with the `button` role, carrying `testID` and the same label.
