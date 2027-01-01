---
title: "Overview"
sidebar_label: "Overview"
slug: /
description: "Real native UI components for React Native: text fields, date pickers, menus, dialogs, tabs, buttons and more. UIKit on iOS, Material on Android, one typed API. Supports Liquid Glass and Material 3 Expressive."
---

**Real native UI components for React Native.** 25 components, from text fields and date pickers to menus, dialogs, tabs and forms. Each one is built on the platform's own UI toolkit (UIKit on iOS, Material Components on Android) behind one typed, declarative API. No JavaScript re-implementations. Your app looks and behaves like the OS it runs on, including Liquid Glass on iOS 26 and Material 3 Expressive on Android.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://cdn.jsdelivr.net/gh/JarX-Concepts/react-native-platform-components@main/assets/hero-dark.webp" />
    <img src="https://cdn.jsdelivr.net/gh/JarX-Concepts/react-native-platform-components@main/assets/hero-light.webp" alt="DatePicker, TextField, SearchField, Popover, SegmentedControl, Button, TabBar, NavigationRail, FloatingActionButton, Chip, Dialog, Switch, Checkbox, RadioGroup, ProgressIndicator, ContextMenu, ActionSheet, GlassDisclosure, FloatingToolbar, LiquidGlass and SelectionMenu on iOS and Android, and the dark mode from useNativeTheme" />
  </picture>
</p>
<p align="center"><sub>Every tile is the platform's own widget, captured from the example app. Each component page has full recordings on both platforms; <a href="/components/liquidglass">LiquidGlass</a> is iOS 26 only.</sub></p>

<p align="center">
  <video src="/react-native-platform-components/video/showreel.mp4" poster="/react-native-platform-components/video/showreel.jpg" width="100%" autoplay loop muted playsinline controls></video>
</p>
<p align="center"><sub>iOS on the left, Android on the right: the native theme changing brand color and switching to dark mode, then each component in use. Recorded by the Detox suite in <code>example/</code>.</sub></p>

```sh
npm install react-native-platform-components
```

```tsx
import { SegmentedControl } from 'react-native-platform-components';

<SegmentedControl
  segments={[
    { label: 'Day', value: 'day' },
    { label: 'Week', value: 'week' },
  ]}
  selectedValue={range}
  onSelect={setRange}
/>;
```

That renders `UISegmentedControl` on iOS and Material 3 segmented buttons (`MaterialButtonToggleGroup`) on Android. The library needs the New Architecture: React Native 0.81+, or Expo SDK 54+ with a dev client (not Expo Go). See [Installation](/installation).

## Why native widgets

- **The platform's behavior, not an imitation.** VoiceOver and TalkBack, Dynamic Type and font scaling, dark mode, right-to-left layouts, haptics and keyboard handling come from the OS.
- **Current with every OS release.** iOS 26 Liquid Glass and Material 3 Expressive come from UIKit and Material Components, so your app follows the platform when it changes.
- **One package, one API shape.** Platform-only props go under `ios={{ }}` and `android={{ }}`. It comes with Fabric and Codegen bindings, TypeScript types and an Expo config plugin: one install instead of four or five packages with their own conventions and upgrade cadences.
- **Tested on both platforms.** Every component has Detox end-to-end flows on an iOS simulator and an Android emulator, and the package ships a Jest mock for your own tests ([Testing](/guides/testing)).
- **Web too.** Built-in fallbacks under react-native-web, or connect your own web components ([Web](/guides/web)).

## Works before iOS 26 too

Liquid Glass and Material 3 Expressive are part of what the platforms offer, not a requirement:

- **iOS 26 and later:** tab bars, switches, menus and other system controls take the Liquid Glass look when you build with Xcode 26. [Button](/components/button#liquid-glass) has glass variants, and [LiquidGlass](/components/liquidglass) puts the effect on your own views.
- **iOS 15.1 to 18:** the same components use that version's standard UIKit look. Glass buttons become the closest regular style, and `LiquidGlass` is a plain view.
- **Android 7.0 and later:** Material Components is bundled, so Material 3 doesn't depend on the OS version. [Button](/components/button), [ButtonGroup](/components/buttongroup) and [SegmentedControl](/components/segmentedcontrol) use the Expressive styles by default; `android={{ material: 'm3' }}` gives the classic ones.

## Components

| Component | iOS | Android | Instead of |
| --- | --- | --- | --- |
| [**TextField**](/components/textfield) | `UITextField` / `UITextView`, with Writing Tools and the iOS 17–18 text traits | Material 3 `TextInputLayout`: outlined or filled, floating label, supporting text, counter | `TextInput` (a bare `EditText` on Android); `react-native-paper` (drawn in JavaScript) |
| [**SearchField**](/components/searchfield) | `UISearchTextField`, or `UISearchBar` with its localized Cancel button | Material 3 `SearchBar` pill, edited in place | `TextInput` with a hand-drawn icon; `react-native-paper` `Searchbar` (drawn in JavaScript) |
| [**DatePicker**](/components/datepicker) | `UIDatePicker`, modal or embedded | `MaterialDatePicker` / `MaterialTimePicker`, or the AppCompat dialogs | `@react-native-community/datetimepicker` (no Material 3 pickers) |
| [**SelectionMenu**](/components/selectionmenu) | System menus | Material exposed dropdown or `Spinner` | `@react-native-picker/picker` (wheel or dialog, no menu) |
| [**ContextMenu**](/components/contextmenu) | `UIContextMenuInteraction` | `PopupMenu` | `zeego` (through two more native packages) |
| [**ActionSheet**](/components/actionsheet) | `UIAlertController` (`.actionSheet`), a popover pointing at its trigger on iPad and iOS 26 | Material 3 modal bottom sheet (`BottomSheetDialog`) with icons | `react-native-actions-sheet` (drawn in JavaScript); `ActionSheetIOS` (iOS only, no testIDs or anchor) |
| [**Popover**](/components/popover) | `UIPopoverPresentationController` with an arrow at its anchor, a sheet fitted to the content on iPhone | An anchored popup with the Material menu surface on tablets, a Material 3 modal bottom sheet on phones | `react-native-popover-view` (drawn in JavaScript, no system popover) |
| [**Dialog**](/components/dialog) | `UIAlertController` (`.alert`) | Material 3 alert dialog (`MaterialAlertDialogBuilder`), any number of buttons | React Native's `Alert` (no testIDs, AppCompat dialog on Android) |
| [**SegmentedControl**](/components/segmentedcontrol) | `UISegmentedControl` | Material 3 Expressive connected buttons, or classic segmented buttons | `@react-native-segmented-control/segmented-control` (JavaScript on Android) |
| [**TabBar**](/components/tabbar) | `UITabBar`, the floating Liquid Glass bar on iOS 26 | Material 3 navigation bar | React Navigation's bottom tabs (JavaScript); `react-native-bottom-tabs` (tied to its navigator) |
| [**NavigationRail**](/components/navigationrail) | A column of tab-style `UIButton`s (iOS has no rail; use TabBar on iPhone) | Material 3 Expressive `NavigationRailView`: header, badges, menu gravity, expanded rail | React Navigation's drawer or a custom view (JavaScript) |
| [**Button**](/components/button) | `UIButton` configurations, Liquid Glass variants on iOS 26 | Material 3 Expressive `MaterialButton`: five sizes, shape morph | `react-native-paper` (Material 3, not Expressive, in JavaScript) |
| [**ButtonGroup**](/components/buttongroup) | A row of `UIButton`s with a "…" overflow menu; SplitButton: a button and a chevron `UIMenu` button | Material 3 Expressive button groups, single or multiple selection, overflow menu; `MaterialSplitButton` | `react-native-paper` segmented buttons (JavaScript) |
| [**Chip**](/components/chip) | Capsule `UIButton`s (iOS has no chip): Liquid Glass on iOS 26, prominent glass with the tint color while selected; a wrapping flow layout or a scrolling row | Material 3 `Chip` (assist, filter, input, suggestion) in a `ChipGroup`: single or multiple selection, wrapping or single line, close icons | Pills drawn by hand with `Pressable` (no native press feedback, haptics or selection traits) |
| [**Switch**](/components/switch) | `UISwitch` (Liquid Glass on iOS 26); with a `label`, a settings row that toggles as a whole | Material 3 `MaterialSwitch`: the wider track, thumb icons, Material motion; the same settings row | React Native's `Switch` (the pre-Material 3 `SwitchCompat` on Android) |
| [**Checkbox**](/components/checkbox) | A row with a leading `circle` / `checkmark.circle.fill` SF Symbol in the tint color (iOS has no checkbox), as in Reminders | Material 3 `MaterialCheckBox`: indeterminate and error states, wrapping label | Icons swapped by hand in a `Pressable` (no Material state layers, accessibility role wired by hand) |
| [**RadioGroup**](/components/radiogroup) | List rows with a trailing `checkmark` on the chosen one, as in Settings (iOS has no radio button) | Material 3 `MaterialRadioButton`s in a `RadioGroup`, with descriptions and a validation message | The same hand-drawn rows |
| [**RadioButton**](/components/radiobutton) | One of those rows on its own (label leading, `checkmark` trailing), for options spread out with other content between them | One `MaterialRadioButton`, the control leading or trailing; `RadioButtonGroup` gives scattered buttons one value | A JS radio button |
| [**FloatingActionButton**](/components/floatingactionbutton) | A round prominent `UIButton`, Liquid Glass on iOS 26 (iOS has no FAB) | Material `FloatingActionButton` / `ExtendedFloatingActionButton`: four sizes, shrink on scroll | `react-native-paper` FAB (drawn in JavaScript) |
| [**FloatingToolbar**](/components/floatingtoolbar) | Liquid Glass capsule on iOS 26, blur before | Material 3 Expressive `FloatingToolbarLayout` | A custom view |
| [**FormSection**](/components/formsection) | The inset grouped card of Settings: rows on a rounded `secondarySystemGroupedBackground` card with separators, a header and a footer; TextFields become leading-label list rows | The children as they are, with the header and footer as text | A hand-built card, separators and label column |
| [**GlassDisclosure**](/components/glassdisclosure) | One Liquid Glass shape that morphs from a pill into a panel of React content on iOS 26; a card before | A card in Material 3 surface colors that fades and scales in | A hand-built overlay and animation |
| [**ProgressIndicator**](/components/progressindicator) | `UIProgressView` and `UIActivityIndicatorView`; a ring for determinate circular progress | Material 3 linear and circular indicators, the Expressive wavy shape and `LoadingIndicator`; segmented step bars | `ActivityIndicator` (the old Android spinner) and bars drawn with `Animated` |
| [**LiquidGlass**](/components/liquidglass) | `UIGlassEffect` on iOS 26+; `LiquidGlassContainer` merges and morphs it (`UIGlassContainerEffect`) | A fallback `View` | `@callstack/liquid-glass`, `expo-glass-effect` |
| [**ScrollEdgeBar**](/components/scrolledgebar) | The iOS 26 scroll edge effect under your own header or footer (`UIScrollEdgeElementContainerInteraction`) | A plain `View` | A JS gradient (no blur) |

**Missing a component?** Suggest it in [Ideas](https://github.com/JarX-Concepts/react-native-platform-components/discussions/categories/ideas), with the native APIs it would use on iOS and Android.

**Shipping it in an app?** Post it in [Show and tell](https://github.com/JarX-Concepts/react-native-platform-components/discussions/categories/show-and-tell) so others can see it in production.

## Community

- **Questions:** ask in [Q&A](https://github.com/JarX-Concepts/react-native-platform-components/discussions/categories/q-a).
- **Bugs:** [open an issue](https://github.com/JarX-Concepts/react-native-platform-components/issues/new/choose).
- **Contributing:** see the [contributing guide](https://github.com/JarX-Concepts/react-native-platform-components/blob/main/CONTRIBUTING.md), and the [good first issues](https://github.com/JarX-Concepts/react-native-platform-components/issues?q=is%3Aopen+label%3A%22good+first+issue%22) to start with.
- **Releases:** the [changelog](https://github.com/JarX-Concepts/react-native-platform-components/blob/main/CHANGELOG.md), or watch the repository for releases.

If the library saves you time, a [star on GitHub](https://github.com/JarX-Concepts/react-native-platform-components) helps other developers find it.
