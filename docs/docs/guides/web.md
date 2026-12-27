---
title: 'Web'
description: 'Connect your web design system through typed component adapters while keeping the same shared screens, props and callbacks.'
---

The package focuses on native iOS and Android widgets. On web you can connect
your application's own controls with `PlatformComponentsProvider`, using the
same imports and public props throughout shared screens. You can register one
component or a complete set. Components without a registration retain the
existing fallbacks described below.

The web build must resolve this package's `browser` entry and alias
`react-native` to [react-native-web](https://necolas.github.io/react-native-web/).
Expo web handles this setup. For a custom bundler, follow
[React Native Web's setup instructions](https://necolas.github.io/react-native-web/docs/setup/)
and enable the `browser` export condition. Do not import the package's native
source files or generated native components directly in a browser bundle.

Jump to [connect your web components](#connect-your-web-components) for the setup.

## Built-in fallbacks

The web entry point takes the same props as iOS and Android and uses the same types, so shared screens need no `Platform.OS` checks. Where the browser has a control of its own, the component renders that control, which is the web's own platform widget:

| Component              | Web rendering                                                                                                                                                                      |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `TextField`            | react-native-web's `TextInput` (an `<input>` or `<textarea>`), with the label, prefix, suffix, clear button, password toggle, supporting and error text, and counter around it     |
| `SearchField`          | react-native-web's `TextInput` with `keyboardType="web-search"` (an `<input type="search">`, with the browser's clear button and the search enter key) in a rounded box with a magnifying glass; the trailing action while empty. The iOS Cancel button has no web counterpart |
| `DatePicker`           | `<input type="date">`, `"time"`, `"datetime-local"` or `"month"`. `embedded` renders it in place; `modal` opens it in a `<dialog>` with Cancel and Done                            |
| `DateRangePicker`      | A `<dialog>` with start and end date inputs; Done confirms a complete range within the configured bounds                                                                           |
| `SelectionMenu`        | `embedded` renders a `<select>`; `modal` opens the options in a `<dialog>`                                                                                                         |
| `Button`               | A `<button>` in the Material 3 variants and sizes. A toggle (`selected`) sets `aria-pressed`. There is no web menu: a button with a `menu` calls `onPress` and logs a warning once |
| `FloatingActionButton` | A `<button>` styled after the Material 3 FAB, with the label while extended. `scrollViewNativeID` is ignored                                                                       |
| `ButtonGroup`          | A row of `<button>`s, with toggle semantics (`aria-pressed`, or radios for single selection) when `selection` is set                                                               |
| `SplitButton`          | The main button alone: there is no web menu (a warning is logged once)                                                                                                             |
| `Switch`               | A checkbox with `role="switch"` (a native switch in Safari 17.4+), tinted with `color`; with a `label`, a `<label>` row around the text and the box |
| `Chip`, `ChipGroup`    | Pill-shaped toggle `<button>`s (`aria-pressed` when selectable) in a wrapping row, or one scrolling row with `wrap={false}`; a close `<button>` beside each removable chip |
| `Checkbox`             | A native `<input type="checkbox">` inside its `<label>`, tinted with `color`; `indeterminate` is the input's DOM flag, and the error message its description |
| `RadioGroup`           | Native `<input type="radio">`s sharing one name in a `role="radiogroup"`, each in a `<label>` with its description, tinted with `color`; the validation message is a polite live region |
| `RadioButton`          | A native `<input type="radio">` inside its `<label>` with its description, tinted with `color`; `controlPosition: 'trailing'` puts the input at the far edge. In a `RadioButtonGroup` (a `role="radiogroup"` view) the inputs share one name, so the arrow keys move between them |
| `SegmentedControl`     | A radio group of `<button>`s in a track, like the iOS control                                                                                                                      |
| `TabBar`               | A `tablist` of `<button>` tabs, icon over label, the selected icon in a pill                                                                                                       |
| `NavigationRail`       | A vertical `tablist` of `<button>` destinations, icon over label (beside it when expanded), with the header above                                                                  |
| `FloatingToolbar`      | A pill-shaped surface that lays out its children                                                                                                                                   |
| `FormSection`          | Its children as they are, as on Android, under a heading (`header`) and over small text (`footer`) |
| `GlassDisclosure`      | A pill that opens a card over a dimmed backdrop, as on Android; Escape closes it                                                                                                   |
| `LiquidGlass`          | A plain view. `isLiquidGlassSupported` is `false`, as on Android                                                                                                                   |
| `ActionSheet`          | Its children; while `visible`, a `<dialog>` with the title, message, a `<button>` per action and a cancel button                                                                   |
| `Dialog`               | While `visible`, a modal `<dialog role="alertdialog">` with the title, message and a `<button>` per action                                                                       |
| `ContextMenu`          | Its children, without a menu (see below)                                                                                                                                           |

## Behavior

Events and controlled props work the way they do on native:

- **`DatePicker`**: `embedded` reports every change with `confirmed: true`. `modal` works like the iOS popover: changes report `confirmed: false`, **Done** reports `confirmed: true`, and **Cancel**, Escape or a click outside the dialog call `onClosed`. Close the dialog by setting `visible` to `false`. Changing `date` also updates an already open dialog; recreating the same date value preserves the user's pending edits. `minDate` and `maxDate` constrain both typed dates and confirmed selections. Bounds compare the fields shown by the input: days for date inputs, months for month inputs, and times of day for time inputs. `ios.minuteInterval` sets the step for time and date-time inputs only. Dates are in the browser's local time zone; `timeZoneName` is ignored.
- **`DateRangePicker`**: Done stays disabled until both dates are set, ordered, and within `minDate` / `maxDate`. Confirmation reports the start of each day in the browser’s local time zone, then calls `onClosed`. `timeZoneName` and Android dialog options are ignored.
- **`SelectionMenu`**: `modal` stays headless. While `visible`, picking an option calls `onSelect`, and Escape or a click outside calls `onRequestClose`. `accessibilityLabel` names the actual select or dialog; it defaults to the embedded `label`, then the placeholder, or “Select an option”. Embedded, the `label` is a caption above the `<select>` and the supporting text or error a line below it, as on TextField; `maxFontSizeMultiplier` is ignored.
- **`ActionSheet`**: picking an action calls `onSelect`; the cancel button (`cancelTitle`, default “Cancel”), Escape or a click outside call `onCancel`. Each button carries its action's `testID` as `data-testid`. Only image icons render; destructive actions use the Material 3 error red.
- **`Dialog`**: the cancel action, Escape and a click outside call `onCancel` (Escape and the click do nothing with `dismissable={false}`); the other actions call `onSelect`. `onShow` follows the dialog opening and `onDismiss` its closing through `visible`. Like Android, a dialog asked for while another `Dialog` is open calls `onPresentFailed('busy')`. Each button carries its action's `testID` as `data-testid`; the preferred action is bold and focused, destructive ones use the Material 3 error red, and more than three actions stack.
- **`Chip`, `ChipGroup`**: selection follows the native rules and stays controlled. Each chip button carries its `testID` and each close button its `closeTestID` as `data-testid`. Only image icons render.
- **`Switch`**: controlled: React puts back a change the parent didn't take. The input carries the `testID` as `data-testid`; `trackColor`, `thumbColor` and `android.thumbIcon` are ignored.
- **`Checkbox`, `RadioGroup`, `RadioButton`**: controlled like the native ones: React puts the input back when the parent doesn't update. `testID` (and each option's `testID`) lands on the `<input>` as `data-testid`. Browsers scale text with page zoom, so `maxFontSizeMultiplier` is ignored, as are `haptics`.
- **`SegmentedControl`**: as on iOS, clicking the selected segment keeps it selected. `labelVisibility: 'auto'` shows both the icon and the label.
- **`TabBar`**: clicking the selected tab calls `onReselect`. `labelVisibility: 'auto'` labels every tab.

## Keyboard support

The browser handles keyboard input for embedded date fields and selection menus. Custom button controls support Tab to focus and Enter or Space to activate. `TabBar`, `NavigationRail`, `SegmentedControl`, single-selection `ButtonGroup`, and modal `SelectionMenu` currently do not implement arrow-key navigation within their groups. The modal selection menu also lacks type-ahead search. Use your own web component when your application requires those keyboard interactions.

## Translated labels

The browser has no translated strings for the labels the web components add themselves, so they default to English. Every one of them can be set through a prop; an app that isn't in English should set them. The web fallbacks draw no English words of their own on screen apart from the date dialogs' Cancel and Done buttons and the ActionSheet's cancel button, which these props also replace.

| Component         | Default (English)                                                                | Prop                                                                                     |
| ----------------- | -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `TextField`       | Password toggle: "Show password" / "Hide password" (an eye on screen)            | `showPasswordAccessibilityLabel`, `hidePasswordAccessibilityLabel`                       |
| `TextField`       | Clear button: "Clear text" (a ✕ on screen)                                       | `web.clearButtonAccessibilityLabel`                                                      |
| `DatePicker`      | Input and dialog name: "Date", "Time", "Date and time", "Month" or "Duration"    | `web.accessibilityLabel`                                                                 |
| `DatePicker`      | Modal buttons: "Cancel", "Done"                                                  | `web.cancelTitle`, `web.doneTitle`                                                       |
| `DateRangePicker` | Dialog name "Date range"; inputs "Start date", "End date"; buttons "Cancel", "Done" | `web.accessibilityLabel`, `web.startDateAccessibilityLabel`, `web.endDateAccessibilityLabel`, `web.cancelTitle`, `web.doneTitle` |
| `SelectionMenu`   | Name of the `<select>` or menu dialog without a `label` or `placeholder`: "Select an option" | `accessibilityLabel` (or `label`, `placeholder`)                              |
| `ActionSheet`     | Cancel button: "Cancel"; dialog name without a `title`: "Actions"                | `cancelTitle`, `accessibilityLabel`                                                      |
| `Dialog`          | Dialog name without a `title` or `message`: "Dialog"                             | `accessibilityLabel`                                                                     |
| `Chip`, `ChipGroup` | Close button: "Remove {label}"                                                 | `closeAccessibilityLabel`                                                                |
| `GlassDisclosure` | Close button: "Close"                                                            | `closeAccessibilityLabel`                                                                |

iOS and Android use the system's translated strings wherever the platform has one. Where it doesn't (the iOS password toggle and chip close button), the component pages say so next to the prop that sets them.

## Theme, fonts and icons

### Fonts

The text the web components draw in their own DOM elements (labels, buttons, inputs, menus, dialogs) uses React Native Web's system font stack, the font its `Text` uses (`-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`), so it matches the rest of the screen whatever the page's own font is.

To draw them in your app's font instead, set `webFontFamily` on `PlatformComponentsProvider`. It covers every built-in web component at once, including the ones without a `labelStyle`:

```tsx
<PlatformComponentsProvider webFontFamily="Segoe UI">
  <App />
</PlatformComponentsProvider>
```

It reaches all the text the library draws on the web:

- **DOM text**: the labels, buttons and messages of `Button`, `ButtonGroup`, `SplitButton`, `FloatingActionButton`, `Chip`, `ChipGroup`, `Checkbox`, `RadioGroup`, `RadioButton`, `Switch`, `SegmentedControl`, `TabBar` and `NavigationRail`; the `Dialog`, `ActionSheet`, `DatePicker` and `DateRangePicker` dialogs and the date inputs; the `SelectionMenu` `<select>` and its modal options; the `TextField` input and its clear and password buttons.
- **React Native `Text`**: the `FormSection` header and footer, the `GlassDisclosure` title and subtitle (pill and panel), and the `TextField` label, prefix, suffix, supporting or error text and counter. Without `webFontFamily` these keep React Native Web's own `Text` font, as before.

Icon glyphs, such as the `GlassDisclosure` close button's ✕, keep their font.

A component's `labelStyle.fontFamily` (or a TextField's `textStyle.fontFamily`) still wins over it. Nested providers inherit the family unless they set their own. Load the font itself as usual (an `@font-face` or a font service); `webFontFamily` only names it. On iOS and Android the provider ignores it.

A family name, from `webFontFamily` or a `labelStyle`, is quoted, so a name with spaces stays one family, and `sans-serif` goes after a list that doesn't end in a generic family, so a web font that hasn't loaded falls back to a sans-serif font rather than the browser's default serif. `System` stands for the system stack above.

### Theme and icons

`useNativeTheme` and `setNativeTheme` set the brand color the web components use for filled buttons, focus and selection, and the browser's own controls through `accent-color`. Without a theme they use the Material 3 baseline purple. `PlatformColor` and `DynamicColorIOS` values don't exist on the web and fall back to the defaults.

Only image icons (`{ type: 'image', source }`) render on the web. SF Symbols and Android drawables have no web equivalent, so give a per-platform icon a `web` image (`{ ios: 'trash', android: 'delete', web: { type: 'image', source } }`). An icon with nothing to draw is left out and logs a warning once in development. See [Icons](/guides/icons#web).

## ContextMenu

Browsers have no native menu to attach to a view, so on the web `ContextMenu` renders its children without a menu and logs a warning once in development.

## Connect your web components

### 1. Write a typed adapter

An adapter is a React component accepting the corresponding package props.
Translate those props into your web library's API, or use native HTML controls.
This small example implements labeled buttons, disabled state and controlled
toggles with the browser's own button:

```tsx
// AppWebButton.web.tsx
import { View } from 'react-native';
import type { ButtonProps } from 'react-native-platform-components';

export function AppWebButton({
  label,
  disabled,
  selected,
  onSelectedChange,
  onPress,
  accessibilityLabel,
  style,
  testID,
}: ButtonProps) {
  return (
    <View style={style}>
      <button
        type="button"
        data-testid={testID}
        aria-label={accessibilityLabel ?? label}
        aria-pressed={selected}
        disabled={disabled}
        onClick={() => {
          if (selected !== undefined) onSelectedChange?.(!selected);
          onPress?.();
        }}
      >
        {label}
      </button>
    </View>
  );
}
```

This example deliberately has a small support surface: it does not implement
icons, menus, haptics or visual variant props. Extend the mapping for the features
your screens use and document any unsupported props. The provider routes props;
it does not implement missing behavior inside a supplied component. React Native
styles belong on a `View` or need translation to CSS, rather than being spread
directly onto a DOM element.

### 2. Register once at the web root

Keep the registry and component definitions outside render functions so controls
retain their state and focus across parent renders:

```tsx
// PlatformComponentsRoot.web.tsx
import type { ReactNode } from 'react';
import {
  PlatformComponentsProvider,
  type WebComponents,
} from 'react-native-platform-components';
import { AppWebButton } from './AppWebButton.web';

const webComponents = {
  Button: AppWebButton,
  // TextField: AppWebTextField,
  // SelectionMenu: AppWebSelect,
  // ContextMenu: AppWebContextMenu,
} satisfies Partial<WebComponents>;

export function PlatformComponentsRoot({ children }: { children: ReactNode }) {
  return (
    <PlatformComponentsProvider web={webComponents}>
      {children}
    </PlatformComponentsProvider>
  );
}
```

For a shared Expo/Metro app, add the native counterpart:

```tsx
// PlatformComponentsRoot.tsx
export { PlatformComponentsProvider as PlatformComponentsRoot } from 'react-native-platform-components';
```

Metro's platform resolution chooses `.web.tsx` for web and the plain file for
native. A custom bundler must configure the equivalent resolution, or mount the
provider directly in its separate web entry point. Keep imports of your web-only
design system in that web module so they never enter native bundles. The native
provider simply renders its children and ignores web registrations.

### 3. Keep shared screens unchanged

Wrap the shared application once:

```tsx
import { PlatformComponentsRoot } from './PlatformComponentsRoot';
import { SharedScreens } from './SharedScreens';

export default function App() {
  return (
    <PlatformComponentsRoot>
      <SharedScreens />
    </PlatformComponentsRoot>
  );
}
```

Screens continue importing from this package:

```tsx
import { Button } from 'react-native-platform-components';

export function SaveAction({ save }: { save: () => void }) {
  return <Button label="Save" onPress={save} />;
}
```

That `Button` uses `AppWebButton` inside the web provider, and the native widget
on iOS and Android. There is no per-screen platform branch or custom import.

## Adapter contract

`WebComponents` accepts these keys: `ActionSheet`, `Button`, `ButtonGroup`,
`SplitButton`, `Chip`, `ChipGroup`, `Checkbox`, `RadioGroup`, `RadioButton`, `ContextMenu`, `DatePicker`, `DateRangePicker`, `Dialog`, `FloatingActionButton`,
`FloatingToolbar`, `FormSection`, `GlassDisclosure`, `LiquidGlass`, `LiquidGlassContainer`, `NavigationRail`,
`SegmentedControl`, `SelectionMenu`, `Switch`, `TabBar` and `TextField`.

Each entry is checked against that component's public props. `WebComponentProps`
also exposes the mapping, for example `WebComponentProps['TextField']`. Import
these as types so they add no native runtime imports to web bundles.

- **Controlled state:** render from the supplied value. Report a proposed change
  through the existing callback; do not permanently change the selection when
  the parent leaves its prop unchanged.
- **Callbacks:** translate your web library's events into the documented package
  arguments. For example, `SelectionMenu.onSelect` receives `(data, label, index)`,
  where `index` refers to the original options array, including disabled entries.
  Date picker confirmation and dismissal remain separate events.
- **Disabled choices and accessibility:** preserve disabled state, accessible
  names, keyboard operation and focus behavior in your adapter. Translate test
  identifiers to `data-testid` if your browser tests use them.
- **Platform props:** document how unsupported `ios` / `android` options, icons,
  styles and native effects map or are ignored. Do not spread these onto DOM nodes.
- **Composition:** register `SplitButton` to supply its complete web menu. Its
  built-in main-button-only fallback also respects a registered `Button`.
  Other compound controls are replaced as a whole, not by automatically
  replacing every HTML button inside them.
- **Avoid recursion:** an adapter must render your web implementation, not the
  same package component it replaces. Rendering the package's `Button` from its
  own registered `Button` adapter would recursively invoke the adapter.

### TextField refs

A `TextField` adapter must forward the public `TextFieldRef`, not a raw DOM node.
Use React's `forwardRef<TextFieldRef, TextFieldProps>` and `useImperativeHandle`
(or React 19's ref prop) to expose:

| Method                      | Required behavior                                                             |
| --------------------------- | ----------------------------------------------------------------------------- |
| `focus()`                   | Focus the underlying input.                                                   |
| `blur()`                    | Blur it.                                                                      |
| `clear()`                   | Clear it and call `onChangeText('')`, maintaining controlled-value semantics. |
| `isFocused()`               | Report whether the underlying input currently has focus.                      |
| `setSelection(start, end?)` | Set a clamped UTF-16 selection range; default `end` to `start`.               |

Read DOM state inside methods or effects, not at module initialization or during
server rendering. See the [TextField API](/components/textfield) for event and
selection details. The provider forwards the ref through the exported component.

## Scope, fallbacks and server rendering

Registrations belong to a React subtree. Nested providers replace the entries
they supply and inherit omitted or `undefined` entries, and the outer
`webFontFamily` unless they set their own (see [Fonts](#fonts)). Separate application
roots and separate server render requests do not share a mutable registry.
Removing a registration restores the nearest inherited component or the built-in
fallback. Changing the implementation component itself remounts that control.

No registration is required to use the existing fallbacks. Their limitations in
the table above still apply wherever you do not provide a replacement. Capability
constants such as `isLiquidGlassSupported` describe the built-in platform support;
they are not changed by registrations.

For server-rendered web apps, render the same registry and initial props on the
server and client. In Next.js App Router, put the provider and its registry inside
a client component (`'use client'` at the top of your web root module); do not pass
component functions from a Server Component across that boundary. The adapter
must itself support server rendering and hydration. There is no process-global
`register()` call.
