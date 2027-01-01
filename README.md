# react-native-platform-components

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://cdn.jsdelivr.net/gh/JarX-Concepts/react-native-platform-components@main/assets/banner-dark.webp" />
    <img src="https://cdn.jsdelivr.net/gh/JarX-Concepts/react-native-platform-components@main/assets/banner-light.webp" alt="The same travel screen built with LiquidGlass, ChipGroup, SegmentedControl, Switch, Checkbox, Button and TabBar on iOS and Android, in light and dark mode" />
  </picture>
</p>

[![npm version](https://img.shields.io/npm/v/react-native-platform-components.svg)](https://www.npmjs.com/package/react-native-platform-components)
[![npm downloads](https://img.shields.io/npm/dm/react-native-platform-components.svg)](https://www.npmjs.com/package/react-native-platform-components)
[![CI](https://github.com/JarX-Concepts/react-native-platform-components/actions/workflows/ci.yml/badge.svg?branch=main&event=push)](https://github.com/JarX-Concepts/react-native-platform-components/actions/workflows/ci.yml?query=branch%3Amain+event%3Apush)
[![docs](https://img.shields.io/badge/docs-site-blue.svg)](https://jarx-concepts.github.io/react-native-platform-components)
[![license](https://img.shields.io/npm/l/react-native-platform-components.svg)](./LICENSE)

**Real native UI components for React Native.** 25 components, from text fields and date pickers to menus, dialogs, tabs and forms. Each one is built on the platform's own UI toolkit (UIKit on iOS, Material Components on Android) behind one typed, declarative API. No JavaScript re-implementations. Your app looks and behaves like the OS it runs on, including Liquid Glass on iOS 26 and Material 3 Expressive on Android.

<p align="center">
  <a href="https://jarx-concepts.github.io/react-native-platform-components"><b>Documentation</b></a> ·
  <a href="#components">Components</a> ·
  <a href="https://jarx-concepts.github.io/react-native-platform-components/quick-start">Quick Start</a> ·
  <a href="#installation">Installation</a> ·
  <a href="https://github.com/JarX-Concepts/react-native-platform-components/discussions">Discussions</a>
</p>

<p align="center">
  <a href="https://jarx-concepts.github.io/react-native-platform-components">
    <picture>
      <source media="(prefers-color-scheme: dark)" srcset="https://cdn.jsdelivr.net/gh/JarX-Concepts/react-native-platform-components@main/assets/hero-dark.webp" />
      <img src="https://cdn.jsdelivr.net/gh/JarX-Concepts/react-native-platform-components@main/assets/hero-light.webp" alt="DatePicker, TextField, SearchField, Popover, SegmentedControl, Button, TabBar, NavigationRail, FloatingActionButton, Chip, Dialog, Switch, Checkbox, RadioGroup, ProgressIndicator, ContextMenu, ActionSheet, GlassDisclosure, FloatingToolbar, LiquidGlass and SelectionMenu on iOS and Android, and the dark mode from useNativeTheme" />
    </picture>
  </a>
</p>
<p align="center"><sub>Every tile is the platform's own widget, captured from the example app. The <a href="https://jarx-concepts.github.io/react-native-platform-components">docs site</a> has full recordings of each component on both platforms; <a href="https://jarx-concepts.github.io/react-native-platform-components/components/liquidglass">LiquidGlass</a> is iOS 26 only.</sub></p>

<p align="center">
  <a href="https://jarx-concepts.github.io/react-native-platform-components"><img src="https://cdn.jsdelivr.net/gh/JarX-Concepts/react-native-platform-components@main/assets/showreel.webp" width="640" alt="Showreel: the native theme changing brand color and switching to dark mode, then DatePicker, TextField, SearchField, SegmentedControl, TabBar, NavigationRail, Button, Chip, Switch, Checkbox, RadioGroup, FloatingActionButton, ProgressIndicator, ContextMenu, ActionSheet, Popover, Dialog, SelectionMenu, FloatingToolbar, GlassDisclosure and LiquidGlass in use, iOS on the left and Android on the right" /></a>
</p>
<p align="center"><sub>iOS on the left, Android on the right. Recorded by the Detox suite in <code>example/</code>.</sub></p>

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

That renders `UISegmentedControl` on iOS and Material 3 segmented buttons (`MaterialButtonToggleGroup`) on Android. The library needs the New Architecture: React Native 0.81+, or Expo SDK 54+ with a dev client (not Expo Go). See [Installation](#installation) and the [documentation site](https://jarx-concepts.github.io/react-native-platform-components).

## Why native widgets

- **The platform's behavior, not an imitation.** VoiceOver and TalkBack, Dynamic Type and font scaling, dark mode, right-to-left layouts, haptics and keyboard handling come from the OS.
- **Current with every OS release.** iOS 26 Liquid Glass and Material 3 Expressive come from UIKit and Material Components, so your app follows the platform when it changes.
- **One package, one API shape.** Platform-only props go under `ios={{ }}` and `android={{ }}`. It comes with Fabric and Codegen bindings, TypeScript types and an Expo config plugin: one install instead of four or five packages with their own conventions and upgrade cadences.
- **Tested on both platforms.** Every component has Detox end-to-end flows on an iOS simulator and an Android emulator, and the package ships a Jest mock for your own tests ([Testing](https://jarx-concepts.github.io/react-native-platform-components/guides/testing)).
- **Web too.** Built-in fallbacks under react-native-web, or connect your own web components ([Web](#web)).

## Works before iOS 26 too

Liquid Glass and Material 3 Expressive are part of what the platforms offer, not a requirement:

- **iOS 26 and later:** tab bars, switches, menus and other system controls take the Liquid Glass look when you build with Xcode 26. [Button](https://jarx-concepts.github.io/react-native-platform-components/components/button#liquid-glass) has glass variants, and [LiquidGlass](https://jarx-concepts.github.io/react-native-platform-components/components/liquidglass) puts the effect on your own views.
- **iOS 15.1 to 18:** the same components use that version's standard UIKit look. Glass buttons become the closest regular style, and `LiquidGlass` is a plain view.
- **Android 7.0 and later:** Material Components is bundled, so Material 3 doesn't depend on the OS version. [Button](https://jarx-concepts.github.io/react-native-platform-components/components/button), [ButtonGroup](https://jarx-concepts.github.io/react-native-platform-components/components/buttongroup) and [SegmentedControl](https://jarx-concepts.github.io/react-native-platform-components/components/segmentedcontrol) use the Expressive styles by default; `android={{ material: 'm3' }}` gives the classic ones.

## Components

| Component                                                                                                                    | iOS                                                                                                                                                                             | Android                                                                                                                                    | Instead of                                                                                            |
| ---------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| [**TextField**](https://jarx-concepts.github.io/react-native-platform-components/components/textfield)                       | `UITextField` / `UITextView`, with Writing Tools and the iOS 17–18 text traits                                                                                                  | Material 3 `TextInputLayout`: outlined or filled, floating label, supporting text, counter                                                 | `TextInput` (a bare `EditText` on Android); `react-native-paper` (drawn in JavaScript)                |
| [**SearchField**](https://jarx-concepts.github.io/react-native-platform-components/components/searchfield)                   | `UISearchTextField`, or `UISearchBar` with its localized Cancel button                                                                                                          | Material 3 `SearchBar` pill, edited in place                                                                                               | `TextInput` with a hand-drawn icon; `react-native-paper` `Searchbar` (drawn in JavaScript)            |
| [**DatePicker**](https://jarx-concepts.github.io/react-native-platform-components/components/datepicker)                     | `UIDatePicker`, modal or embedded                                                                                                                                               | `MaterialDatePicker` / `MaterialTimePicker`, or the AppCompat dialogs                                                                      | `@react-native-community/datetimepicker` (no Material 3 pickers)                                      |
| [**SelectionMenu**](https://jarx-concepts.github.io/react-native-platform-components/components/selectionmenu)               | System menus                                                                                                                                                                    | Material exposed dropdown or `Spinner`                                                                                                     | `@react-native-picker/picker` (wheel or dialog, no menu)                                              |
| [**ContextMenu**](https://jarx-concepts.github.io/react-native-platform-components/components/contextmenu)                   | `UIContextMenuInteraction`                                                                                                                                                      | `PopupMenu`                                                                                                                                | `zeego` (through two more native packages)                                                            |
| [**ActionSheet**](https://jarx-concepts.github.io/react-native-platform-components/components/actionsheet)                   | `UIAlertController` (`.actionSheet`), a popover pointing at its trigger on iPad and iOS 26                                                                                      | Material 3 modal bottom sheet (`BottomSheetDialog`) with icons                                                                             | `react-native-actions-sheet` (drawn in JavaScript); `ActionSheetIOS` (iOS only, no testIDs or anchor) |
| [**Popover**](https://jarx-concepts.github.io/react-native-platform-components/components/popover)                           | `UIPopoverPresentationController` with an arrow at its anchor, a sheet fitted to the content on iPhone                                                                          | An anchored popup with the Material menu surface on tablets, a Material 3 modal bottom sheet on phones                                     | `react-native-popover-view` (drawn in JavaScript, no system popover)                                  |
| [**Dialog**](https://jarx-concepts.github.io/react-native-platform-components/components/dialog)                             | `UIAlertController` (`.alert`)                                                                                                                                                  | Material 3 alert dialog (`MaterialAlertDialogBuilder`), any number of buttons                                                              | React Native's `Alert` (no testIDs, AppCompat dialog on Android)                                      |
| [**SegmentedControl**](https://jarx-concepts.github.io/react-native-platform-components/components/segmentedcontrol)         | `UISegmentedControl`                                                                                                                                                            | Material 3 Expressive connected buttons, or classic segmented buttons                                                                      | `@react-native-segmented-control/segmented-control` (JavaScript on Android)                           |
| [**TabBar**](https://jarx-concepts.github.io/react-native-platform-components/components/tabbar)                             | `UITabBar`, the floating Liquid Glass bar on iOS 26                                                                                                                             | Material 3 navigation bar                                                                                                                  | React Navigation's bottom tabs (JavaScript); `react-native-bottom-tabs` (tied to its navigator)       |
| [**NavigationRail**](https://jarx-concepts.github.io/react-native-platform-components/components/navigationrail)             | A column of tab-style `UIButton`s (iOS has no rail; use TabBar on iPhone)                                                                                                       | Material 3 Expressive `NavigationRailView`: header, badges, menu gravity, expanded rail                                                    | React Navigation's drawer or a custom view (JavaScript)                                               |
| [**Button**](https://jarx-concepts.github.io/react-native-platform-components/components/button)                             | `UIButton` configurations, Liquid Glass variants on iOS 26                                                                                                                      | Material 3 Expressive `MaterialButton`: five sizes, shape morph                                                                            | `react-native-paper` (Material 3, not Expressive, in JavaScript)                                      |
| [**ButtonGroup**](https://jarx-concepts.github.io/react-native-platform-components/components/buttongroup)                   | A row of `UIButton`s with a "…" overflow menu; SplitButton: a button and a chevron `UIMenu` button                                                                              | Material 3 Expressive button groups, single or multiple selection, overflow menu; `MaterialSplitButton`                                    | `react-native-paper` segmented buttons (JavaScript)                                                   |
| [**Chip**](https://jarx-concepts.github.io/react-native-platform-components/components/chip)                                 | Capsule `UIButton`s (iOS has no chip): Liquid Glass on iOS 26, prominent glass with the tint color while selected; a wrapping flow layout or a scrolling row                    | Material 3 `Chip` (assist, filter, input, suggestion) in a `ChipGroup`: single or multiple selection, wrapping or single line, close icons | Pills drawn by hand with `Pressable` (no native press feedback, haptics or selection traits)          |
| [**Switch**](https://jarx-concepts.github.io/react-native-platform-components/components/switch)                             | `UISwitch` (Liquid Glass on iOS 26); with a `label`, a settings row that toggles as a whole                                                                                     | Material 3 `MaterialSwitch`: the wider track, thumb icons, Material motion; the same settings row                                          | React Native's `Switch` (the pre-Material 3 `SwitchCompat` on Android)                                |
| [**Checkbox**](https://jarx-concepts.github.io/react-native-platform-components/components/checkbox)                         | A row with a leading `circle` / `checkmark.circle.fill` SF Symbol in the tint color (iOS has no checkbox), as in Reminders                                                      | Material 3 `MaterialCheckBox`: indeterminate and error states, wrapping label                                                              | Icons swapped by hand in a `Pressable` (no Material state layers, accessibility role wired by hand)   |
| [**RadioGroup**](https://jarx-concepts.github.io/react-native-platform-components/components/radiogroup)                     | List rows with a trailing `checkmark` on the chosen one, as in Settings (iOS has no radio button)                                                                               | Material 3 `MaterialRadioButton`s in a `RadioGroup`, with descriptions and a validation message                                            | The same hand-drawn rows                                                                              |
| [**RadioButton**](https://jarx-concepts.github.io/react-native-platform-components/components/radiobutton)                   | One of those rows on its own (label leading, `checkmark` trailing), for options spread out with other content between them                                                      | One `MaterialRadioButton`, the control leading or trailing; `RadioButtonGroup` gives scattered buttons one value                           | A JS radio button                                                                                     |
| [**FloatingActionButton**](https://jarx-concepts.github.io/react-native-platform-components/components/floatingactionbutton) | A round prominent `UIButton`, Liquid Glass on iOS 26 (iOS has no FAB)                                                                                                           | Material `FloatingActionButton` / `ExtendedFloatingActionButton`: four sizes, shrink on scroll                                             | `react-native-paper` FAB (drawn in JavaScript)                                                        |
| [**FloatingToolbar**](https://jarx-concepts.github.io/react-native-platform-components/components/floatingtoolbar)           | Liquid Glass capsule on iOS 26, blur before                                                                                                                                     | Material 3 Expressive `FloatingToolbarLayout`                                                                                              | A custom view                                                                                         |
| [**FormSection**](https://jarx-concepts.github.io/react-native-platform-components/components/formsection)                   | The inset grouped card of Settings: rows on a rounded `secondarySystemGroupedBackground` card with separators, a header and a footer; TextFields become leading-label list rows | The children as they are, with the header and footer as text                                                                               | A hand-built card, separators and label column                                                        |
| [**GlassDisclosure**](https://jarx-concepts.github.io/react-native-platform-components/components/glassdisclosure)           | One Liquid Glass shape that morphs from a pill into a panel of React content on iOS 26; a card before                                                                           | A card in Material 3 surface colors that fades and scales in                                                                               | A hand-built overlay and animation                                                                    |
| [**ProgressIndicator**](https://jarx-concepts.github.io/react-native-platform-components/components/progressindicator)       | `UIProgressView` and `UIActivityIndicatorView`; a ring for determinate circular progress                                                                                        | Material 3 linear and circular indicators, the Expressive wavy shape and `LoadingIndicator`; segmented step bars                           | `ActivityIndicator` (the old Android spinner) and bars drawn with `Animated`                          |
| [**LiquidGlass**](https://jarx-concepts.github.io/react-native-platform-components/components/liquidglass)                   | `UIGlassEffect` on iOS 26+; `LiquidGlassContainer` merges and morphs it (`UIGlassContainerEffect`)                                                                              | A fallback `View`                                                                                                                          | `@callstack/liquid-glass`, `expo-glass-effect`                                                        |
| [**ScrollEdgeBar**](https://jarx-concepts.github.io/react-native-platform-components/components/scrolledgebar)               | The iOS 26 scroll edge effect under your own header or footer (`UIScrollEdgeElementContainerInteraction`)                                                                       | A plain `View`                                                                                                                             | A JS gradient (no blur)                                                                               |

**Missing a component?** Suggest it in [Ideas](https://github.com/JarX-Concepts/react-native-platform-components/discussions/categories/ideas), with the native APIs it would use on iOS and Android.

**Shipping it in an app?** Post it in [Show and tell](https://github.com/JarX-Concepts/react-native-platform-components/discussions/categories/show-and-tell) so others can see it in production.

---

## Web

Connect your existing web UI through `PlatformComponentsProvider`: register typed
web adapters once, then keep the same component imports, props and callbacks in
shared screens. Override only the controls you need; the others keep the existing
web fallbacks. iOS and Android continue using their native widgets.

See the [web integration guide](https://jarx-concepts.github.io/react-native-platform-components/guides/web)
for setup, adapter examples, field refs and current fallback limitations.

## Installation

```sh
npm install react-native-platform-components
# or
yarn add react-native-platform-components
```

**iOS:** `cd ios && pod install`. Nothing else to configure.

**Android:** nothing to configure. The components work with the default AppCompat app theme; give the app a Material 3 theme to have `SegmentedControl` and the Material pickers use your colors. See [Android Theme Configuration](https://jarx-concepts.github.io/react-native-platform-components/guides/android-theme).

**Expo:** needs a dev client or EAS Build (native code, so not Expo Go). The config plugin sets up the Material 3 theme for you:

```json
{
  "expo": {
    "plugins": [
      [
        "react-native-platform-components/app.plugin",
        { "android": { "theme": "material3" } }
      ]
    ]
  }
}
```

Either form of the reference works: `react-native-platform-components/app.plugin`
as above, or the bare package name.

```sh
npx expo install react-native-platform-components
npx expo prebuild
npx expo run:ios   # or run:android
```

The library is built for the New Architecture (Fabric + Codegen) and does not support the old architecture.

**Compatibility:**

| Platform     | Minimum                                                   |
| ------------ | --------------------------------------------------------- |
| React Native | 0.81 with the New Architecture enabled                    |
| Expo SDK     | 54, with a dev client or EAS Build (not Expo Go)          |
| React        | 19                                                        |
| iOS          | 15.1 (LiquidGlass needs iOS 26)                           |
| Android      | API 24 (Android 7.0); Material Components 1.14 is bundled |

React Native 0.81 / Expo SDK 54 is the supported minimum. The full CI run
builds that combination with both Xcode 26 and Xcode 16.4; Liquid Glass is
compiled out when the iOS 26 SDK is unavailable. Android is also built against
React Native 0.76 to check native compatibility below the supported minimum.
The example apps and the end-to-end suites run on the latest release, React
Native 0.88 / Expo SDK 58, and the example uses the UIScene life cycle that
apps built with the iOS 27 SDK require.

Full details: [Installation](https://jarx-concepts.github.io/react-native-platform-components/installation).

## Documentation

Everything else lives on the [documentation site](https://jarx-concepts.github.io/react-native-platform-components):

- [Quick Start](https://jarx-concepts.github.io/react-native-platform-components/quick-start): copy-paste examples for every component
- Component pages: props, platform options and behavior. Each name in the [table above](#components) links to its page.
- Guides: [Android Theme](https://jarx-concepts.github.io/react-native-platform-components/guides/android-theme), [Theming and Colors](https://jarx-concepts.github.io/react-native-platform-components/guides/theming) (`useNativeTheme`), [Icons](https://jarx-concepts.github.io/react-native-platform-components/guides/icons), [Haptics](https://jarx-concepts.github.io/react-native-platform-components/guides/haptics), [Localization](https://jarx-concepts.github.io/react-native-platform-components/guides/localization), [Testing](https://jarx-concepts.github.io/react-native-platform-components/guides/testing), [Web](https://jarx-concepts.github.io/react-native-platform-components/guides/web), [Troubleshooting](https://jarx-concepts.github.io/react-native-platform-components/guides/troubleshooting)
- For AI coding assistants: [llms.txt](https://jarx-concepts.github.io/react-native-platform-components/llms.txt) and [llms-full.txt](https://jarx-concepts.github.io/react-native-platform-components/llms-full.txt)

## Community

- **Questions:** ask in [Q&A](https://github.com/JarX-Concepts/react-native-platform-components/discussions/categories/q-a).
- **Bugs:** [open an issue](https://github.com/JarX-Concepts/react-native-platform-components/issues/new/choose).
- **Contributing:** see the [contributing guide](CONTRIBUTING.md), and the [good first issues](https://github.com/JarX-Concepts/react-native-platform-components/issues?q=is%3Aopen+label%3A%22good+first+issue%22) to start with.
- **Releases:** the [changelog](CHANGELOG.md), or watch the repository for releases.

If the library saves you time, a star on GitHub helps other developers find it.

## License

MIT

---

## Author

**Andrew Tosh** — Santa Barbara, California

Full-stack developer with deep experience across entertainment and defense industries, specializing in simulation, visualization, and cross-platform mobile development. Technical focus areas include React Native, Rust, C++, real-time 3D visualization, and game engine technologies.

**Available for contract work** — Always interested in connecting with new clients for mobile development, visualization systems, and related projects. Hit me up at [andrew.tosh@jarxconcepts.com](mailto:andrew.tosh@jarxconcepts.com).

[LinkedIn](https://www.linkedin.com/in/atosh/) · [JarX Concepts](https://github.com/JarX-Concepts)
