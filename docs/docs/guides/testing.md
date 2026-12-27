---
title: 'Testing with Jest'
description: 'Mock the library in Jest with one line: interactive TextInput, Pressable and View stand-ins that React Native Testing Library can query and drive.'
---

The components are native views, so they can't render under Jest. The package ships a mock at `react-native-platform-components/jest` that rebuilds each component from React Native primitives (`TextInput`, `Pressable`, `Text`, `View`). Your component tests can then find fields by test ID or label, type into them and press buttons with [React Native Testing Library](https://callstack.github.io/react-native-testing-library/).

## Setup

Add one line to a file listed in your Jest `setupFiles` (or `setupFilesAfterEnv`):

```js title="jest.setup.js"
jest.mock('react-native-platform-components', () =>
  require('react-native-platform-components/jest')
);
```

```json title="package.json"
{
  "jest": {
    "setupFiles": ["./jest.setup.js"]
  }
}
```

The mock exports everything the real module does, under the same names and with the same prop types. The label-style and icon helpers are the real ones.

## Example

```tsx
import { fireEvent, render, screen } from '@testing-library/react-native';

test('saves the form', () => {
  const onSave = jest.fn();
  render(<ProfileForm onSave={onSave} />);

  fireEvent.changeText(screen.getByTestId('name'), 'Ada');
  fireEvent.press(screen.getByText('Pro'));
  fireEvent.press(screen.getByRole('button', { name: 'Save' }));

  expect(onSave).toHaveBeenCalledWith({ name: 'Ada', plan: 'pro' });
});
```

## What each mock renders

| Export                             | Renders                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `TextField`                        | A `TextInput` carrying `testID`, `value`/`defaultValue`, `placeholder`, `editable`, `multiline`, `secureTextEntry`, `maxLength`, `keyboardType` and `accessibilityLabel` (defaults to `label`). The label, prefix, suffix, supporting or error text and character count are `Text`. Each edit calls `onChange` and `onChangeText`; the ref has `focus`, `blur`, `clear` and `isFocused`. A trailing icon is a button with the test ID `trailingIconTestID` (else `${testID}-trailing-icon`) that calls `onTrailingIconPress`; `leadingIconTestID` renders a view with that ID. Pressing a non-editable field calls `onPress` |
| `SearchField`                      | A `TextInput` carrying `testID`, `value`/`defaultValue`, `placeholder`, `editable` and `accessibilityLabel`, with the `search` return key. Each edit calls `onChange` and `onChangeText`; the ref has `focus`, `blur`, `clear` and `isFocused`. While the field is empty, a trailing icon is a button with the test ID `trailingIconTestID` (else `${testID}-trailing-icon`). With `ios.showsCancelButton`, on any platform, a Cancel button (`${testID}-cancel`) clears the text, calls `onBlur` and then `onCancel` |
| `Button`                           | A `Pressable` with the `button` role, `testID`, `disabled` and the label as `Text`. While `loading` it can't be pressed and `accessibilityState.busy` is `true`. With `selected` it has the `togglebutton` role and `accessibilityState.checked`, and a press calls `onSelectedChange(!selected)`. A button with a `menu` doesn't call `onPress`; its menu callbacks are reached with `fireEvent` (see [Menu and picker events](#menu-and-picker-events)) |
| `SegmentedControl`                 | A `tablist` view carrying `testID`, with a `Pressable` tab per segment: the label as `Text`, the segment's `testID` (else `${testID}-${value}`), and `accessibilityState.selected`. Pressing a segment calls `onSelect(value, index)`; pressing the selected one does nothing, or calls `onDeselect` when `android.selectionRequired` is `false`. Disabled segments and a disabled control can't be pressed                                                                                                                                                                                                                  |
| `TabBar`                           | A `tablist` view carrying `testID`, with a `Pressable` tab per item: the label as `Text`, the item's `testID` (else `${testID}-${value}`), and `accessibilityState.selected`. Pressing a tab calls `onSelect(value, index)`, or `onReselect` for the selected one                                                                                                                                                                                                                                                                                                                                                            |
| `NavigationRail`                   | A view carrying `testID` with the `header`, then a `tablist` view with a `Pressable` per destination: the label (and badge) as `Text`, the item's `testID` (else `${testID}-${value}`), and `accessibilityState.selected`. Pressing a destination calls `onSelect(value, index)`, or `onReselect` for the selected one |
| `FloatingActionButton`             | A `Pressable` with the `button` role, `testID` and `disabled`, labeled by `accessibilityLabel` or `label`, that calls `onPress`, and `onLongPress` on a long press; the label shows as `Text` while extended |
| `ButtonGroup`                      | A view carrying `testID`, with a `Pressable` per button (the button's `testID`, else `${testID}-${value}`). Presses call `onPress(value, index)` and, with `selection`, `onSelectionChange` with the next selection, following the native rules                                                                                                                                                                                                                                                                                                                                                                                                  |
| `SplitButton`                      | A `Pressable` with the `button` role, `testID` and the label as `Text`, for the main button. Pressing it calls `onPress`; the menu isn't rendered (see [Menu and picker events](#menu-and-picker-events))                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `Chip`                             | A `Pressable` with `testID` and the label as `Text` (a `togglebutton` with `accessibilityState.checked` when `selected` is set) that calls `onPress`; it doesn't change `selected`. With a close icon, a separate `Pressable` with `closeTestID` (else `${testID}-close`), labeled "Remove {label}", calls `onClose` |
| `Switch`                           | A `Pressable` with the `switch` role, `testID`, `accessibilityState.checked` and the label as `Text`, labeled by `accessibilityLabel` or `label`. Pressing it calls `onValueChange(!value)`, and `fireEvent(element, 'valueChange', true)` works as with React Native's `Switch`; it shows `value` only |
| `ChipGroup`                        | A view carrying `testID`, with a chip per item as in `Chip` (test IDs `${testID}-${value}` and `${testID}-${value}-close` unless the item sets its own). Presses call `onPress(value, index)` and, with `selection`, `onSelectionChange` with the next selection, following the native rules; close presses call `onClose(value, index)` |
| `Checkbox`                         | A `Pressable` with the checkbox role, `testID`, the label (and the error message) as `Text`, and `accessibilityState.checked` (`'mixed'` when indeterminate). Pressing it calls `onCheckedChange` with the state asked for; it doesn't change `checked` |
| `RadioGroup`                       | A view with the radiogroup role and `testID`, and a `Pressable` per option with the radio role, its `testID` (else `${testID}-${value}`), the label and description as `Text` and `accessibilityState.checked`. Pressing another enabled option calls `onValueChange(value, index)`; the validation message is `Text` |
| `RadioButton`                      | A `Pressable` with the radio role, `testID`, the label and description as `Text` and `accessibilityState.checked`. Pressing it while unselected calls `onSelect` (and, in a `RadioButtonGroup`, the group's `onValueChange`); it doesn't change `selected`. `RadioButtonGroup` is the real one, a view with the radiogroup role |
| `SelectionMenu`                    | Embedded: a view with the `button` role carrying `testID`, labeled by the selected option's label or the placeholder (or by `accessibilityLabel` or `label`, with that text as its value), with the `label` as text above it and the supporting text or error as text below it (`supportingTextTestID`). Modal: a view carrying `testID` that shows the same text. While open (`embedded`, or `modal` with `visible`), each option is a `Pressable` with the test ID `${testID}-${data}` that calls `onSelect(data, label, index)`                                                                                                                                                                                                                                                                                                                                                                          |
| `ActionSheet`                      | Its children in a view carrying `testID`. While `visible`, the title and message as `Text`, then each shown action as a `Pressable` with its `testID` (else `${testID}-${id}`) that calls `onSelect(id)` (disabled actions can't be pressed), and a cancel `Pressable` with `cancelTestID` (else `${testID}-cancel`) that calls `onCancel` |
| `Popover`                          | Its children in a view carrying `testID`, with `accessibilityState.expanded` set to `visible`. While `visible`, the content in a view with the testID `${testID}-content`. `fireEvent(popover, 'dismiss')` calls `onDismiss` |
| `Dialog`                           | A view carrying `testID`. While `visible`, the title and message as `Text`, then each shown action as a `Pressable` with its `testID` (else `${testID}-${id}`): the cancel action calls `onCancel`, the others `onSelect(id)` (disabled actions can't be pressed). `onShow` is called when `visible` turns `true` and `onDismiss` when it turns `false`; `onPresentFailed` is never called |
| `ProgressIndicator`                | A view with the `progressbar` role carrying `testID` and `accessibilityLabel`, with the progress as `accessibilityValue` (`{ min: 0, max: 100, now }`), or `accessibilityState.busy` while indeterminate |
| `DatePicker`                       | An empty view carrying `testID` and `style`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `ContextMenu`                      | Its children in a view carrying `testID`. While `visible` is `true`, each action follows them as a `Pressable` with the `menuitem` role and the action's `testID` (else `${testID}-${id}`), which calls `onPressAction(id, title)`; submenus and sections list their actions. Otherwise the menu isn't rendered |
| `FloatingToolbar`, `LiquidGlass`   | A view with the `style`, `testID` and children. `LiquidGlass` with `onPress` is a `Pressable` that calls it with `{ x, y }`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `isLiquidGlassSupported`           | `false`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `FormSection`                      | A view carrying `testID` with the header (a `header`-role `Text`, `<testID>-header`), the children and the footer (`<testID>-footer`). No card or separators |
| `GlassDisclosure`                  | The pill: a `Pressable` (`<testID>-pill`) with the title and subtitle. While `expanded`, the panel (`<testID>-panel`) instead: a close `Pressable` (`<testID>-close`), the title, subtitle, `headerRight` and children. No animation or backdrop                                                                                                                                                                                                                                                                                                                                                                             |
| `useNativeTheme`, `setNativeTheme` | No-ops                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |

## Menu and picker events

The date picker and the menus have no UI to press under Jest, so their callbacks sit on the view that carries `testID`. `fireEvent` reaches them by event name:

```tsx
fireEvent(
  screen.getByTestId('birthday'),
  'confirm',
  new Date(2000, 0, 1),
  true
);
fireEvent(screen.getByTestId('birthday'), 'closed');

fireEvent(screen.getByTestId('color'), 'select', 'g', 'Green', 1);
fireEvent(screen.getByTestId('color'), 'requestClose');

fireEvent(screen.getByTestId('row-menu'), 'pressAction', 'delete', 'Delete');
fireEvent(screen.getByTestId('row-menu'), 'menuOpen');

fireEvent(screen.getByTestId('file-source'), 'select', 'camera');
fireEvent(screen.getByTestId('file-source'), 'cancel');

fireEvent(screen.getByTestId('delete-dialog'), 'select', 'delete');
fireEvent(screen.getByTestId('delete-dialog'), 'presentFailed', 'busy');

fireEvent(screen.getByTestId('sort'), 'menuSelect', 'date', 'Date');

fireEvent(screen.getByTestId('reply'), 'menuSelect', 'forward', 'Forward');
```

## Menu actions in end-to-end tests

Under Jest a menu renders only while a `ContextMenu` has `visible` set, but in an end-to-end test it opens for real. Give the actions of a `ContextMenu`, a `Button` menu or a `SplitButton` menu a `testID` and the test can tap them by ID once the menu is open, whatever language the titles are in:

```tsx
<Button
  testID="sort"
  label={t('sort')}
  menu={[
    { id: 'date', title: t('date'), testID: 'sort-date' },
    { id: 'name', title: t('name'), testID: 'sort-name' },
  ]}
  onMenuSelect={setSortBy}
/>
```

```ts
// Detox
await element(by.id('sort')).tap();
await waitFor(element(by.id('sort-date'))).toBeVisible().withTimeout(6000);
await element(by.id('sort-date')).tap();
```

On iOS the ID is the menu row's accessibility identifier; on Android 10+ it is the view tag of the popup row's title, which Detox and Espresso match, and its `resource-id`, which Maestro and Appium match. See [Testing menu actions](/components/contextmenu#testing-menu-actions).

## Test IDs in end-to-end tests

On a device every component follows one rule: **the native view that carries a `testID` also carries the accessibility label and takes the touches.** Finding an element by ID, reading its label, checking that it is visible and tapping it all reach the same view, so a test can wait for a label that changes:

```tsx
<Button
  testID="statement-submit"
  label={file ? 'Parse Statement' : 'Upload'}
  onPress={file ? parse : pickFile}
/>
```

```ts
// Detox
await element(by.id('statement-submit')).tap();
await waitFor(element(by.id('statement-submit')))
  .toHaveLabel('Parse Statement')
  .withTimeout(10000);
```

The label is the `accessibilityLabel` when there is one, else the visible title. The host view React Native creates for the component carries neither the ID nor the label, so a screen reader still announces the control once.

The same view also reports a **disabled** state (`disabled`, a disabled item or action, or a `TextField` with `editable={false}`): VoiceOver reads it as dimmed (the `notEnabled` trait) and TalkBack as disabled (the view isn't enabled). On web the element with `data-testid` has `disabled` or `aria-disabled`.

```ts
// Detox, Android: the view's enabled state
const attributes = await element(by.id('save')).getAttributes();
expect('enabled' in attributes && attributes.enabled).toBe(false);

// Detox, iOS: the trait VoiceOver reads. Detox's `enabled` there only
// reflects touch handling, and stays true on UIKit's alert and menu rows
await expect(element(by.id('save').and(by.traits(['notEnabled'])))).toExist();
```

### Maestro, Appium and other UI Automator tools

The rule holds for UI Automator's `resource-id` on Android too, which is what Maestro's `id:` and Appium's `id` / `resource-id` locators match. The node whose `resource-id` is the `testID` is the one with the label (its `content-desc` or `text`), the touches and the `enabled` state, the same view Detox finds by `by.id`, and it is the only node with that `resource-id`: the host view doesn't report it.

```yaml
# Maestro
- tapOn:
    id: statement-submit
- assertVisible:
    id: statement-submit
    text: Parse Statement
- assertVisible:
    id: save
    enabled: false
```

This covers the IDs the components set on views inside them: buttons, chips and their close icons, `ButtonGroup` buttons, segments, tabs and destinations, checkbox and radio rows, `TextField` inputs and icons, embedded `SelectionMenu` fields, and the rows and buttons of open menus, action sheets and dialogs. A popup menu row's ID is on its title, which reports `clickable="false"`: tapping it (by its bounds, as Maestro and Appium do) lands on the row. Components whose `testID` stays on their own view get the `resource-id` from React Native, as any view does.

Two iOS exceptions: a segment's accessibility element is the `UISegment` around the view with the `testID`, so match it with `by.type('UISegment').withDescendant(by.id(id))`; and iOS 26's tab bar button greys out a disabled tab and refuses its touches (`enabled: false`) but doesn't give it the `notEnabled` trait, which no public API can add.

| Component | Where the `testID` goes |
| --- | --- |
| `Button`, `FloatingActionButton`, `Chip` | The native button (`UIButton`, `MaterialButton`, the Material FAB or `Chip`) |
| `SplitButton` | The main button; the menu button gets `${testID}-menu` |
| `ButtonGroup`, `ChipGroup`, `SegmentedControl`, `TabBar`, `NavigationRail` | The group itself; each button, chip, segment, tab or destination has its own `testID` (by default `${testID}-${value}` for `ButtonGroup` and `ChipGroup`). A `ButtonGroup` button folded into the overflow menu is found by its label. On iOS its button is still there, hidden: Detox 20.51's `getAttributes()` on it crashes the app (an infinite number in the attributes' JSON), so check `not.toBeVisible()` before reading a button's frame |
| `Chip` / `ChipGroup` close icons | `closeTestID` (default `${testID}-close`, `${testID}-${value}-close`), labeled `closeAccessibilityLabel` or "Remove {label}" |
| `TextField` | The text input, where the test types |
| `SearchField` | The search text input (`UISearchTextField`, the `EditText` in the Material search bar); `trailingIconTestID` the trailing action |
| `SelectionMenu` (embedded) | The field: the iOS menu button, or the Android dropdown's text field or `Spinner`. See [SelectionMenu testing](/components/selectionmenu#testing) |
| Menu actions (`ContextMenu`, `Button` and `SplitButton` menus), `ActionSheet` and `Dialog` actions | The action's row or button |
| `Popover` | The anchor's wrapper; the content's views carry their own `testID`s |
| `GlassDisclosure` | The parts: `-pill`, `-panel`, `-close`, `-backdrop` |
| `DatePicker` (iOS modal toolbar) | Cancel gets `${testID}-cancel` and Done `${testID}-done`; the `testID` itself stays on the component's view |
| `DatePicker`, `SelectionMenu` (modal), `ContextMenu`, `FloatingToolbar`, `LiquidGlass`, `ActionSheet`, `Dialog` | The component's own view. Give it an `accessibilityLabel` to read one there |

A few platform details:

- **iOS alerts.** `UIAlertController` puts an action's identifier on more than one of its views; match the first with `element(by.id(id)).atIndex(0)`.
- **iOS 27 popovers.** An anchored `ActionSheet`, a `Popover` and the modal `DatePicker` are glass popovers on iOS 27. Detox 20.51 finds their contents by ID but can't see them, so `toBeVisible()` and `tap()` fail there; see [Detox can't see inside a popover on iOS 27](/guides/troubleshooting#detox-cant-see-inside-a-popover-on-ios-27).
- **Android text fields.** Detox's `toHaveLabel` reads an `EditText`'s content description, which is the `accessibilityLabel` when there is one, not the text in the field (`by.label` does match the text). Check a value with `toHaveText`. This applies to `TextField` and to the `m3` embedded `SelectionMenu`, whose placeholder is Material's floating label.
- **Badges.** On iOS a tab's or destination's label includes its badge (`"Inbox, 3"`); on Android the badge isn't part of the label.
- **Android before 10.** Menu rows aren't tagged (see above); find them by text.

## Overriding an export

Spread the mock and replace what a test needs:

```js
jest.mock('react-native-platform-components', () => ({
  ...require('react-native-platform-components/jest'),
  isLiquidGlassSupported: true,
}));
```
