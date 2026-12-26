---
title: "Button"
description: "Native button for React Native: Material 3 Expressive on Android (five sizes, round or square, shape morphing on press), UIButton on iOS."
---

<table>
  <tr>
    <td align="center"><strong>iOS</strong></td>
    <td align="center"><strong>Android</strong></td>
  </tr>
  <tr>
    <td><img src="https://raw.githubusercontent.com/JarX-Concepts/react-native-platform-components/main/assets/ios-button.gif" height="480" alt="Button on iOS" /></td>
    <td><img src="https://raw.githubusercontent.com/JarX-Concepts/react-native-platform-components/main/assets/android-button.gif" height="480" alt="Button on Android" /></td>
  </tr>
</table>

Native button using **MaterialButton** with the Material 3 Expressive styles on Android and **UIButton** with a `UIButton.Configuration` on iOS. Each platform draws its own button: Android gets the Expressive shapes, sizes and press morph, iOS gets the system button of the iOS version it runs on.

```tsx
import { Button } from 'react-native-platform-components';

<Button label="Save" onPress={save} />
<Button label="Cancel" variant="text" onPress={cancel} />
<Button icon="plus" variant="tonal" accessibilityLabel="Add" onPress={add} />
```

### Props

| Prop                 | Type                                                     | Description                                                                              |
| -------------------- | -------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `label`              | `string`                                                 | Button text. Omit for an icon-only button                                                |
| `icon`               | `PlatformIcon`                                           | Icon next to the label, or alone. See [Icons](#icons)                                    |
| `iconPosition`       | `'leading' \| 'trailing' \| 'top' \| 'bottom'`            | Where the icon sits relative to the label. See [Icon placement](#icon-placement). Default: `'leading'` |
| `variant`            | `'filled' \| 'tonal' \| 'outlined' \| 'text' \| 'elevated' \| 'glass' \| 'prominentGlass' \| 'clearGlass' \| 'prominentClearGlass'` | Emphasis. See [Variants](#variants). Default: `'filled'`                                 |
| `size`               | `'xsmall' \| 'small' \| 'medium' \| 'large' \| 'xlarge'` | Size. See [Sizes](#sizes). Default: `'small'`                                            |
| `shape`              | `'round' \| 'square'`                                    | Corner shape. See [Shape](#shape). Default: platform default                             |
| `cornerRadius`       | `number`                                                 | Corner radius in points (dp). Overrides `shape`. See [Shape](#shape)                     |
| `disabled`           | `boolean`                                                | Disables the button                                                                      |
| `loading`            | `boolean`                                                | Shows a spinner in place of the label and icon and ignores presses. See [Loading](#loading) |
| `color`              | `ColorValue`                                             | Container (background) color                                                             |
| `tintColor`          | `ColorValue`                                             | Label and icon color                                                                     |
| `disabledColor`      | `ColorValue`                                             | Container color while disabled. Unset keeps the platform's disabled look                 |
| `disabledTintColor`  | `ColorValue`                                             | Label and icon color while disabled. Unset keeps the platform's disabled look            |
| `labelStyle`         | `{ fontFamily?, fontSize?, fontWeight?, fontStyle? }`    | Label font. See [Styling](#styling)                                                      |
| `maxFontSizeMultiplier` | `number`                                              | Cap on the label's text-size scaling, as on `Text`, and on iOS on the SF Symbol's. `0` / unset = no cap. See [Styling](#styling) |
| `accessibilityLabel` | `string`                                                 | Screen-reader label. Defaults to `label`; give icon-only buttons one                     |
| `haptics`            | `'selection' \| 'light' \| 'medium' \| 'heavy' \| 'success' \| 'warning' \| 'error' \| 'none'` | Haptic played on a press (a toggle's included) and on a menu pick, not when a menu opens or while `loading` or disabled. See [Haptics](/guides/haptics). Default: none |
| `onPress`            | `() => void`                                             | Called when the button is pressed. A button with a `menu` opens the menu instead         |
| `selected`           | `boolean`                                                | Makes the button a toggle, with this as its controlled state. See [Toggle](#toggle)     |
| `onSelectedChange`   | `(selected: boolean) => void`                            | Called when a toggle is pressed, with the state it asks for                             |
| `menu`               | `ContextMenuAction[]`                                    | A menu the button opens when pressed. See [Menu](#menu)                                 |
| `onMenuSelect`       | `(id: string, title: string) => void`                    | Called when a menu item is picked                                                       |
| `onMenuOpen`         | `() => void`                                             | Called when the menu opens                                                              |
| `onMenuClose`        | `() => void`                                             | Called when the menu closes                                                             |
| `testID`             | `string`                                                 | Test ID of the native button, which also has the label and takes the touches. See [Testing](#testing) |

### iOS Props (`ios`)

| Prop                  | Type                 | Description                                                                                                 |
| --------------------- | -------------------- | ----------------------------------------------------------------------------------------------------------- |
| `symbolEffect`        | `'bounce' \| 'pulse' \| 'variableColor' \| 'wiggle' \| 'rotate' \| 'breathe'` | Animates the SF Symbol icon. See [Symbol effects](#symbol-effects-ios) |
| `symbolEffectTrigger` | `number \| string`   | Plays `symbolEffect` once each time it changes. Unset, the effect repeats                                   |
| `colorScheme`         | `'light' \| 'dark' \| 'system'` | Draws the button in the light or dark appearance whatever the app's (`overrideUserInterfaceStyle`). See [Over fixed artwork](#over-fixed-artwork-ios). Default: `'system'` |

### Android Props (`android`)

| Prop          | Type                     | Description                                                                                               |
| ------------- | ------------------------ | --------------------------------------------------------------------------------------------------------- |
| `rippleColor` | `ColorValue`             | Ripple shown while pressing                                                                               |
| `strokeColor` | `ColorValue`             | Outline color (`outlined` variant)                                                                        |
| `material`    | `'m3' \| 'expressive'`  | Material style: Material 3 Expressive (default) or the classic Material 3 button. See [Material style](#material-style) |

### Variants

Five levels of emphasis, from highest to lowest. Android uses the Material 3 Expressive button styles; iOS uses the closest `UIButton.Configuration`, so buttons look like every other button on that iOS version.

| Variant    | Android                                                             | iOS           |
| ---------- | ------------------------------------------------------------------- | ------------- |
| `filled`   | Filled button (`materialButtonStyle`)                               | `.filled()`   |
| `tonal`    | Filled tonal button (`materialButtonTonalStyle`)                    | `.tinted()`   |
| `outlined` | Outlined button (`materialButtonOutlinedStyle`)                     | `.bordered()` |
| `text`     | Text button (`borderlessButtonStyle`)                               | `.plain()`    |
| `elevated` | Elevated button (`materialButtonElevatedStyle`)                     | `.gray()`     |

#### Liquid Glass

Four more variants give the iOS 26 Liquid Glass buttons. Earlier iOS versions and Android fall back to the closest regular style, so the same code works everywhere.

| Variant               | iOS 26+                  | Before iOS 26 | Android |
| --------------------- | ------------------------ | ------------- | ------- |
| `glass`               | `.glass()`               | `.gray()`     | Tonal   |
| `prominentGlass`      | `.prominentGlass()`      | `.filled()`   | Filled  |
| `clearGlass`          | `.clearGlass()`          | `.gray()`     | Tonal   |
| `prominentClearGlass` | `.prominentClearGlass()` | `.filled()`   | Filled  |

`color` tints the prominent glass (`baseBackgroundColor`) and `tintColor` colors the label and icon, as for `filled`. Pressed and disabled states follow the system glass behavior; a `disabledColor` fills a disabled glass button, as it does a filled one. In a [ButtonGroup](/components/buttongroup), selected glass buttons (clear or not) use the prominent glass style.

**Clear glass** is the more transparent Liquid Glass, for buttons over photos, maps and video, where the regular glass would hide too much of the content. UIKit draws `prominentClearGlass` untinted unless you give it a `color`.

**Glass is for controls that float above content**: toolbars, headers, footers, overlays, a button over a photo. Inside scrolling content, such as the cards of a list or a feed, use `filled` (or `tonal`, `outlined`) instead. Each glass view samples what moves behind it, so the render server redoes that work on every frame of a scroll for every glass button in it: a screen with a few glass buttons in its scrolling cards can hitch where the same screen with `filled` buttons scrolls smoothly. This is how UIKit's own glass works, and Apple's guidance keeps Liquid Glass to the navigation and control layer above the content. `prominentGlass` is not the iOS 26 default for a primary button; `filled` is.

```tsx
<Button label="Done" variant="prominentGlass" color="#0A84FF" tintColor="white" />
<Button icon="xmark" variant="glass" accessibilityLabel="Close" />
<Button icon="square.and.arrow.up" variant="clearGlass" accessibilityLabel="Share" />
```

| Clear glass (top) and regular glass (bottom) over a photo, iOS 26 |
| --- |
| ![Clear glass buttons above regular glass buttons over a photo on iOS 26](/img/components/button/clear-glass-ios.webp) |

**Don't fade glass buttons with `opacity`.** Apple's guidance is to leave a glass view's alpha, and its ancestors', at 1, and let the glass animate its own appearance. A glass button that sits in a faded view (a tab faded in with `Animated` or Reanimated, a "pop" on its wrapper) still appears: UIKit gives no glass to a button added while an ancestor's opacity is below 0.01, and React Native's opacity changes don't tell UIKit when it's visible again, so the button notices the fade passing 0.01 and has UIKit materialize its glass then. See [Glass and opacity](/components/liquidglass#glass-and-opacity).

#### Over fixed artwork (iOS)

Glass follows the app's appearance. Over artwork that looks the same in both modes, such as a welcome screen's light illustration, the dark glass of dark mode turns muddy. `ios.colorScheme` draws a button in one appearance whatever the app's, through the view's `overrideUserInterfaceStyle`:

```tsx
<Button label="Get Started" variant="prominentGlass" ios={{ colorScheme: 'light' }} />
<Button label="Sign In" variant="glass" ios={{ colorScheme: 'light' }} />
```

- `'light'` / `'dark'` force that appearance on the button and what it draws: the glass, the label, the icon and system colors given as `color` or `tintColor` (`PlatformColor`, `DynamicColorIOS`).
- `'system'` (default) follows the app.
- It changes in place: switching it restyles the button without a remount.
- Glass on iOS 26 also takes a light or dark look from what is behind it, so over light artwork it is often light already and only the tint changes. iOS 27's glass follows the appearance, as do the regular styles before iOS 26 (a `glass` button's `.gray()` fallback turns dark gray).
- [ButtonGroup and SplitButton](/components/buttongroup), [FloatingActionButton](/components/floatingactionbutton), [Chip and ChipGroup](/components/chip) and [FloatingToolbar](/components/floatingtoolbar) take the same prop, and so do [LiquidGlass](/components/liquidglass#appearance) and [GlassDisclosure](/components/glassdisclosure). A FloatingToolbar passes its appearance on to the buttons in it.
- Android and the web ignore it.

| Dark mode, `'system'` (iOS 27) | Dark mode, `'light'` (iOS 27) |
| --- | --- |
| ![Glass buttons over light artwork in dark mode on iOS 27: the glass is dark and muddy](/img/components/button/color-scheme-system-ios.webp) | ![The same buttons with ios.colorScheme light: light glass and dark labels](/img/components/button/color-scheme-light-ios.webp) |

### Sizes

Material 3 Expressive defines five button sizes; iOS maps them onto `UIButton.Configuration.Size`.

| Size     | Android height | iOS       |
| -------- | -------------- | --------- |
| `xsmall` | 32dp           | `.mini`   |
| `small`  | 40dp (default) | `.small`  |
| `medium` | 56dp           | `.medium` |
| `large`  | 96dp           | `.large`  |
| `xlarge` | 136dp          | `.large`  |

The button wraps its content. Give it `alignSelf: 'stretch'` or a `width` style to make it fill. On Android a label too long for the width the button gets wraps onto more lines and the button grows taller, as a `MaterialButton` does.

### Shape

Material 3 Expressive buttons come in two shapes: `round` (a pill, the default) and `square` (rounded corners). On Android the shape **morphs when pressed**, the signature Expressive interaction, and selected buttons in a [ButtonGroup](/components/buttongroup) morph too. On iOS `round` sets the capsule corner style and `square` the large one; unset keeps UIKit's dynamic corners.

```tsx
<Button label="Round" shape="round" size="medium" />
<Button label="Square" shape="square" size="medium" />
```

When a design specifies a radius, set `cornerRadius` (points on iOS, dp on Android). It overrides `shape`: iOS uses the fixed corner style with `background.cornerRadius`, Android sets the corner size on the button's `shapeAppearanceModel`, which turns off the Expressive press morph.

```tsx
<Button label="Radius 6" cornerRadius={6} />
```

### Loading

`loading` swaps the label and icon for the platform's spinner while a request is in flight. The button keeps its size, so the layout doesn't jump, keeps its enabled colors, and ignores presses. It also sets `accessibilityState.busy`, merged with any `accessibilityState` you pass. On iOS, a button that is also `disabled`, as a form's submit button often is while it submits, draws its spinner in `disabledTintColor` when you set one, as it would its label.

```tsx
<Button label="Save" loading={saving} onPress={save} />
```

| Platform | Spinner |
| -------- | ------- |
| iOS      | `UIButton.Configuration.showsActivityIndicator`, centred in the button's idle size |
| Android  | A Material circular progress indicator (`IndeterminateDrawable`) at the icon size, drawn as the button icon in the label color; the label is hidden and the width kept |

### Icons

`icon` accepts the same shapes as [SegmentedControl](/components/segmentedcontrol#icon-support): an SF Symbol or drawable name, an image asset, or an `{ ios, android, web }` set (the web draws images only; see [Icons](/guides/icons#web)).

```tsx
// Native symbol on each platform
<Button
  label="Share"
  icon={{
    ios: { type: 'sfSymbol', name: 'square.and.arrow.up' },
    android: { type: 'drawable', name: 'share' },
  }}
/>

// One image asset for both, drawn as a tinted template
<Button label="Alerts" icon={{ type: 'image', source: require('./bell.png') }} />
```

The icon sits before the label by default. `iconPosition="trailing"` puts it after the label (iOS `imagePlacement = .trailing`, Android `iconGravity = textEnd`):

```tsx
<Button label="Next" icon="chevron.right" iconPosition="trailing" />
```

#### Icon placement

`iconPosition="top"` and `"bottom"` stack the icon above or below the label, and the button measures itself taller to fit both.

| `iconPosition` | iOS (`imagePlacement`) | Android (`iconGravity`) |
| -------------- | ---------------------- | ----------------------- |
| `leading`      | `.leading`             | `start`                 |
| `trailing`     | `.trailing`            | `textEnd`               |
| `top`          | `.top`                 | `textTop`               |
| `bottom`       | `.bottom`              | `textTop`: Material has no bottom gravity, so the icon goes on top |

```tsx
<Button label="Share" icon="square.and.arrow.up" iconPosition="top" variant="tonal" />
```

| iOS 26 | Android |
| --- | --- |
| ![Buttons with the icon above and below the label on iOS 26](/img/components/button/icon-top-ios.webp) | ![Buttons with the icon above the label on Android](/img/components/button/icon-top-android.webp) |

A button with an icon and no label is an **icon button**: on Android it uses the Material 3 Expressive icon button styles (a square container that keeps the `variant`), on iOS an image-only `UIButton`. Always give it an `accessibilityLabel`.

On iOS an icon button shows the **Large Content Viewer** on a long press at the accessibility text sizes, as UIKit's bar buttons do: the icon, enlarged, with the `accessibilityLabel` under it. A bar button in a fixed frame should also set `maxFontSizeMultiplier`, which caps the SF Symbol's growth with Dynamic Type so it stays inside the frame (see [Styling](#styling)):

```tsx
<Button
  icon="bell"
  variant="glass"
  shape="round"
  size="medium"
  maxFontSizeMultiplier={1.5}
  accessibilityLabel="Alerts"
  style={{ width: 44, height: 44 }}
/>
```

### Toggle

`selected` makes the button a toggle, like Bold in a text editor or a favorite star. It is controlled: a press calls `onSelectedChange` with the opposite of `selected`, and the button shows the new state once `selected` changes. A press the parent doesn't take goes back, as React Native's `Switch` does. `onPress` is still called on every press.

```tsx
const [bold, setBold] = useState(false);

<Button label="Bold" selected={bold} onSelectedChange={setBold} />
```

| Platform | Toggle |
| -------- | ------ |
| iOS      | `changesSelectionAsPrimaryAction` and `isSelected`, with UIKit's selected look for the configuration: `tonal` becomes filled, and `outlined`, `text`, `elevated` and `glass` become tinted. UIKit has no selected look for `filled`, `prominentGlass` and the clear glass variants, so while off those show `.gray()`, `.glass()` and `.clearGlass()`, and selected clear glass takes `.prominentGlass()`. VoiceOver reads the selected state. |
| Android  | A checkable `MaterialButton` (`isCheckable`, `isChecked`): the Material 3 toggle button colors, and the Expressive shape morph between the round and square shapes. TalkBack reads the checked state. |

| iOS 26 | Android |
| --- | --- |
| ![Toggle buttons on and off on iOS 26](/img/components/button/toggle-ios.webp) | ![Toggle buttons on and off on Android](/img/components/button/toggle-android.webp) |

### Menu

`menu` gives the button a menu that opens when it is pressed, in place of `onPress`, with the same items as [ContextMenu](/components/contextmenu): sections, submenus, icons, checkmarks and destructive actions. `onMenuSelect` reports the picked item's `id` and `title`.

```tsx
<Button
  label="Sort"
  icon="arrow.up.arrow.down"
  variant="tonal"
  menu={[
    {
      id: 'sort-by',
      title: 'Sort by',
      displayInline: true,
      subactions: [
        { id: 'name', title: 'Name', state: sortBy === 'name' ? 'on' : 'off' },
        { id: 'date', title: 'Date', state: sortBy === 'date' ? 'on' : 'off' },
      ],
    },
    { id: 'reset', title: 'Reset', attributes: { destructive: true } },
  ]}
  onMenuSelect={(id) => setSortBy(id)}
/>
```

| Platform | Menu |
| -------- | ---- |
| iOS      | `UIButton.menu` with `showsMenuAsPrimaryAction`, so the system menu opens from the button on touch down. `keepsMenuPresented` actions update the open menu in place |
| Android  | A `PopupMenu` anchored to the button, with icons shown. It closes on every pick, as Android menus do |

A button with a menu isn't a toggle: a press opens the menu, so leave `selected` unset. The menu stays closed while the button is `disabled` or `loading`.

An item's `testID` lands on its menu row, so end-to-end tests can tap it by ID (Detox `by.id`). See [Testing menu actions](/components/contextmenu#testing-menu-actions).

| iOS 26 | Android |
| --- | --- |
| ![The button's menu open on iOS 26](/img/components/button/menu-ios.webp) | ![The button's popup menu open on Android](/img/components/button/menu-android.webp) |

### Symbol effects (iOS)

`ios.symbolEffect` animates an SF Symbol icon with `UIImageView.addSymbolEffect`. Without `ios.symbolEffectTrigger` the effect repeats until you unset it, for a state such as syncing or recording. With a trigger, it plays once each time the trigger changes (the first value doesn't play), for feedback on an event:

```tsx
// Repeats while syncing
<Button label="Syncing" icon="arrow.triangle.2.circlepath" ios={{ symbolEffect: syncing ? 'rotate' : undefined }} />

// Bounces once per new message
<Button icon="bell" accessibilityLabel="Inbox" ios={{ symbolEffect: 'bounce', symbolEffectTrigger: unread }} />
```

| Effect          | iOS  | Repeating                  | Once |
| --------------- | ---- | -------------------------- | ---- |
| `bounce`        | 17+  | 18+ (repeated bounce on 17) | ✓   |
| `pulse`         | 17+  | ✓                          | ✓    |
| `variableColor` | 17+  | ✓                          | ✓    |
| `wiggle`        | 18+  | ✓                          | ✓    |
| `rotate`        | 18+  | ✓                          | ✓    |
| `breathe`       | 18+  | ✓                          | ✓    |

Effects the running iOS doesn't have do nothing, and so do image icons (only SF Symbols animate). A repeating effect stops while `loading`. Android has no symbol effects; the prop is ignored there.

### Styling

Colors take any React Native `ColorValue`. Fonts follow the `Text` style conventions.

```tsx
<Button
  label="Brand"
  color="#FF6B35"
  tintColor="white"
  labelStyle={{ fontWeight: '700', fontSize: 15 }}
  android={{ rippleColor: 'rgba(255, 255, 255, 0.3)' }}
/>
```

| Prop                  | Android                        | iOS                   |
| --------------------- | ------------------------------ | --------------------- |
| `color`               | `backgroundTint`               | `baseBackgroundColor` |
| `tintColor`           | Text color and `iconTint`      | `baseForegroundColor` |
| `disabledColor`       | Disabled state of `backgroundTint` | Background color while `!isEnabled` (`configurationUpdateHandler`); on glass the background color the glass takes |
| `disabledTintColor`   | Disabled state of the text color and `iconTint` | Title, image and loading spinner color while `!isEnabled` |
| `labelStyle`          | Typeface and size              | Title font            |
| `maxFontSizeMultiplier` | Scaled sp size capped at the multiplier | Dynamic Type size of the title and SF Symbol capped at the multiplier |
| `android.rippleColor` | Press ripple                   | —                     |
| `android.strokeColor` | Outline (`outlined` variant)   | —                     |

Each `labelStyle` field you leave out keeps the label's own. A `fontStyle` or `fontSize` alone keeps the label's weight: Material's medium on Android, UIKit's regular title on iOS. A `fontFamily` without a `fontWeight` takes the family's regular face on both platforms; set `fontWeight` for another face. The same holds for every component with a `labelStyle`.

The label grows with the system text size (Dynamic Type on iOS, font scale on Android). `maxFontSizeMultiplier` caps that growth with the `Text` semantics: `2` lets the label reach twice its default size and no more; unset or `0` means no cap. On iOS a `labelStyle.fontSize` scales with Dynamic Type as a `Text` fontSize does (along the body text style's curve), and the cap applies to it as it does to the system title font. On iOS the cap also applies to an SF Symbol icon, which UIKit scales with the button size's text style: the symbol stops growing at the multiplier times its default size, so an icon and its label stay in proportion and an icon button in a fixed frame keeps its symbol inside it. Android sizes button icons in dp, so they don't follow the font scale.

A label longer than the width the button gets wraps onto more lines, as UIKit's own button titles do, rather than being cut off: the button reports the width of its label on one line, and takes the height of the wrapped label when its container makes it narrower. This matters most at the accessibility text sizes.

```tsx
<Button label="Continue" maxFontSizeMultiplier={1.5} />
```

A disabled button keeps the platform's disabled look (Material's disabled colors on Android, UIKit's on iOS) unless you set `disabledColor` / `disabledTintColor`, for example to keep the brand color at reduced opacity:

```tsx
<Button
  label="Brand"
  color="#FF6B35"
  tintColor="white"
  disabledColor="rgba(255, 107, 53, 0.4)"
  disabledTintColor="rgba(255, 255, 255, 0.8)"
  disabled
/>
```

Without these props the button takes its colors from the theme: the app's Material 3 theme or the brand color set with [`useNativeTheme`](/guides/theming) on Android, the tint color on iOS.

### Inside a FloatingToolbar

Buttons placed in a [FloatingToolbar](/components/floatingtoolbar) pick up the toolbar's button styles on Android, as Material's own toolbar children do: `filled` and `text` buttons become the toolbar's flat buttons, icon-only `text` buttons become the toolbar's icon buttons, and `tonal` keeps its container for an emphasized action.

### Material style

`android.material` picks the Android design generation: `'expressive'` (default) gives the Material 3 Expressive styles with their five sizes, two shapes and press morph; `'m3'` gives the classic Material 3 button, which has one size and shape, so `size` and `shape` are ignored. Use `'m3'` on screens that keep the older Material 3 look. Buttons inside a [FloatingToolbar](/components/floatingtoolbar) always take the toolbar's Expressive styles. [SegmentedControl](/components/segmentedcontrol#material-style) and [ButtonGroup](/components/buttongroup) take the same prop.

### Testing

`testID` is on the native button (`UIButton`, `MaterialButton`), the view that also has the label (`accessibilityLabel`, else `label`) and takes the touches. An end-to-end test can find the button by ID, read its label, even as it changes, and tap it:

```ts
// Detox
await waitFor(element(by.id('statement-submit')))
  .toHaveLabel('Parse Statement')
  .withTimeout(10000);
await element(by.id('statement-submit')).tap();
```

See [Test IDs in end-to-end tests](/guides/testing#test-ids-in-end-to-end-tests). The [Jest mock](/guides/testing) renders a `Pressable` with the `button` role.

### Android theme

The Expressive look is a set of widget styles applied over your app theme, so your colors (and `useNativeTheme`) are kept. It works with a `Theme.Material3` app theme and with the library's Material 3 fallback; see [Android Theme Configuration](/guides/android-theme).
