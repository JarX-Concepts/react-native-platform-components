---
title: 'Chip'
description: 'Native chips for React Native: Material 3 Chip and ChipGroup (assist, filter, input and suggestion) on Android, capsule UIButtons with Liquid Glass on iOS 26, with single and multiple selection, wrapping or scrolling rows, removable chips and testIDs for the close icon.'
---

<table>
  <tr>
    <td align="center"><strong>iOS</strong></td>
    <td align="center"><strong>Android</strong></td>
  </tr>
  <tr>
    <td><img src="https://cdn.jsdelivr.net/gh/JarX-Concepts/react-native-platform-components@main/assets/ios-chip.gif" height="480" alt="Chip on iOS" /></td>
    <td><img src="https://cdn.jsdelivr.net/gh/JarX-Concepts/react-native-platform-components@main/assets/android-chip.gif" height="480" alt="Chip on Android" /></td>
  </tr>
</table>

Compact elements for a set of options, filters, entered items or suggestions. `ChipGroup` lays out a set of chips, wrapping them onto rows or scrolling one row, with single or multiple selection; `Chip` is one chip on its own.

- **Android**: Material 3 `Chip` in the style of its type (`Widget.Material3.Chip.Assist`, `.Filter`, `.Input`, `.Suggestion`), in a Material `ChipGroup` (`isSingleSelection`, `isSelectionRequired`, `isSingleLine`), in the app's Material theme.
- **iOS**: there is no system chip. Each chip is a capsule `UIButton` (`UIButton.Configuration`): Liquid Glass (`.glass()`) on iOS 26, and prominent glass with the tint color while selected; gray, and filled while selected, before iOS 26. The close icon is an xmark button at the trailing end. A group is a flow layout of those buttons, or one row in a horizontal `UIScrollView`.
- **Web**: a wrapping row of toggle `<button>`s, each with a close button beside it.

| iOS 26                                                                                                                              | Android                                                                                                      |
| ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| ![Filter chips, a scrolling row and removable input chips on iOS 26, as Liquid Glass capsules](/img/components/chip/chips-ios.webp) | ![Material 3 filter, input, assist and suggestion chips on Android](/img/components/chip/chips-android.webp) |

```tsx
import { Chip, ChipGroup } from 'react-native-platform-components';

// A single-select filter, such as a report's time frame
const [timeFrame, setTimeFrame] = useState(['month']);

<ChipGroup
  chips={[
    { value: 'week', label: 'Last week' },
    { value: 'month', label: 'Last month' },
    { value: '6months', label: 'Last 6 months' },
    { value: 'year', label: 'Last year' },
    { value: 'all', label: 'All time' },
    { value: 'custom', label: 'Custom range…' },
  ]}
  selection="single"
  selectionRequired
  selectedValues={timeFrame}
  onSelectionChange={setTimeFrame}
/>

// The active filters, each with a ✕ to remove it
<ChipGroup
  variant="input"
  chips={filters.map((f) => ({ value: f.id, label: f.name }))}
  onClose={(value) => removeFilter(value)}
/>

// One chip
<Chip
  label="Add to calendar"
  icon={{ ios: 'calendar', android: 'calendar' }}
  onPress={addToCalendar}
/>
```

### ChipGroup props

| Prop                    | Type                                                                                           | Description                                                                                                                                      |
| ----------------------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `chips`                 | `ChipGroupItem[]`                                                                              | Chips to display. See [ChipGroupItem](#chipgroupitem)                                                                                            |
| `variant`               | `'assist' \| 'filter' \| 'input' \| 'suggestion'`                                              | Material 3 chip type of every chip. See [Variants](#variants). Default: `'filter'` when selecting, `'assist'` otherwise                          |
| `selection`             | `'none' \| 'single' \| 'multiple'`                                                             | Selection behavior. See [Selection](#selection). Default: `'none'`                                                                               |
| `selectedValues`        | `string[]`                                                                                     | Values of the selected chips (controlled). Only the first is used with `single`                                                                  |
| `selectionRequired`     | `boolean`                                                                                      | Whether one chip must stay selected. Default: `true` for `single`, `false` for `multiple` (as in [ButtonGroup](/components/buttongroup))         |
| `wrap`                  | `boolean`                                                                                      | `true`: chips wrap onto more rows. `false`: one row that scrolls horizontally. See [Wrap or scroll](#wrap-or-scroll). Default: `true`            |
| `spacing`               | `number`                                                                                       | Gap between chips in points, across and between rows. Default: the platform's (8). See [Spacing](#spacing)                                       |
| `disabled`              | `boolean`                                                                                      | Disables every chip                                                                                                                              |
| `labelStyle`            | `LabelStyle`                                                                                   | Every chip's label font (`fontFamily`, `fontSize`, `fontWeight`, `fontStyle`), as on [Button](/components/button). See [Label font](#label-font) |
| `haptics`               | `'selection' \| 'light' \| 'medium' \| 'heavy' \| 'success' \| 'warning' \| 'error' \| 'none'` | Haptic played when a chip or a close icon is pressed. See [Haptics](/guides/haptics). Default: none                                              |
| `ios`                | `{ colorScheme?: 'light' \| 'dark' \| 'system' }` | iOS: draws the chips in the light or dark appearance whatever the app's (`overrideUserInterfaceStyle`), for glass over artwork that looks the same in both modes. Changes in place; ignored on Android and the web. See [Button: Over fixed artwork](/components/button#over-fixed-artwork-ios). Default: `'system'` |
| `maxFontSizeMultiplier` | `number`                                                                                       | Largest scale the labels may reach with the system text size (Dynamic Type / font scale), as on `Text`. Unset or `0`: no cap                     |
| `chipMinHeight`         | `number`                                                                                       | Smallest height of every chip in points (dp). Default: the platform's (30 on iOS, 32dp on Android). See [Sizing](#sizing)                        |
| `chipPaddingHorizontal` | `number`                                                                                       | Space in points (dp) between each chip's edges and its content. Default: the platform's. See [Sizing](#sizing)                                   |
| `onPress`               | `(value: string, index: number) => void`                                                       | Called when a chip is pressed, in every selection mode                                                                                           |
| `onSelectionChange`     | `(values: string[]) => void`                                                                   | Called when the selection changes, with the selected values in chip order                                                                        |
| `onClose`               | `(value: string, index: number) => void`                                                       | Called when a chip's close icon is pressed. Gives every chip a close icon unless the chip sets `closeIcon: false`                                |
| `testID`                | `string`                                                                                       | Test identifier of the group, and the prefix of the chips' default test IDs                                                                      |

### ChipGroupItem

| Property                  | Type           | Description                                                                                               |
| ------------------------- | -------------- | --------------------------------------------------------------------------------------------------------- |
| `value`                   | `string`       | Unique value returned in callbacks                                                                        |
| `label`                   | `string`       | Chip text                                                                                                 |
| `icon`                    | `PlatformIcon` | Optional leading icon. See [Button icons](/components/button#icons)                                       |
| `disabled`                | `boolean`      | Disables this chip                                                                                        |
| `closeIcon`               | `boolean`      | Shows the close icon. Default: `true` when the group has `onClose`                                        |
| `testID`                  | `string`       | Test identifier of the chip. Default: `` `${testID}-${value}` ``                                          |
| `closeTestID`             | `string`       | Test identifier of the close icon. Default: `` `${testID}-${value}-close` ``. See [Testing](#testing)     |
| `accessibilityLabel`      | `string`       | Screen-reader label. Defaults to `label`                                                                  |
| `closeAccessibilityLabel` | `string`       | Screen-reader label of the close icon. Default: "Remove {label}", translated on Android only. See [Close icon](#close-icon) |

### Chip props

| Prop                      | Type                                                                                           | Description                                                                                                                               |
| ------------------------- | ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| `label`                   | `string`                                                                                       | Chip text (required)                                                                                                                      |
| `icon`                    | `PlatformIcon`                                                                                 | Leading icon. See [Button icons](/components/button#icons)                                                                                |
| `variant`                 | `'assist' \| 'filter' \| 'input' \| 'suggestion'`                                              | Material 3 chip type. See [Variants](#variants). Default: `'filter'` when `selected` is set, `'assist'` otherwise                         |
| `selected`                | `boolean`                                                                                      | Makes the chip selectable, with this as its controlled state. See [Selection](#selection)                                                 |
| `onPress`                 | `() => void`                                                                                   | Called when the chip is pressed                                                                                                           |
| `closeIcon`               | `boolean`                                                                                      | Shows the close icon. Default: `true` when `onClose` is set                                                                               |
| `onClose`                 | `() => void`                                                                                   | Called when the close icon is pressed                                                                                                     |
| `closeAccessibilityLabel` | `string`                                                                                       | Screen-reader label of the close icon. Default: "Remove {label}", translated on Android only. See [Close icon](#close-icon)                |
| `disabled`                | `boolean`                                                                                      | Disables the chip and its close icon                                                                                                      |
| `labelStyle`              | `LabelStyle`                                                                                   | The label's font (`fontFamily`, `fontSize`, `fontWeight`, `fontStyle`), as on [Button](/components/button). See [Label font](#label-font) |
| `haptics`                 | `'selection' \| 'light' \| 'medium' \| 'heavy' \| 'success' \| 'warning' \| 'error' \| 'none'` | Haptic played when the chip or its close icon is pressed. See [Haptics](/guides/haptics). Default: none                                   |
| `ios`                | `{ colorScheme?: 'light' \| 'dark' \| 'system' }` | iOS: draws the chip in the light or dark appearance whatever the app's (`overrideUserInterfaceStyle`), for glass over artwork that looks the same in both modes. Changes in place; ignored on Android and the web. See [Button: Over fixed artwork](/components/button#over-fixed-artwork-ios). Default: `'system'` |
| `maxFontSizeMultiplier`   | `number`                                                                                       | Largest scale the label may reach with the system text size, as on `Text`. Unset or `0`: no cap                                           |
| `minHeight`               | `number`                                                                                       | Smallest height of the chip in points (dp). Default: the platform's (30 on iOS, 32dp on Android). See [Sizing](#sizing)                   |
| `paddingHorizontal`       | `number`                                                                                       | Space in points (dp) between the chip's edges and its content. Default: the platform's. See [Sizing](#sizing)                             |
| `accessibilityLabel`      | `string`                                                                                       | Screen-reader label. Defaults to `label`                                                                                                  |
| `testID`                  | `string`                                                                                       | Test identifier of the chip                                                                                                               |
| `closeTestID`             | `string`                                                                                       | Test identifier of the close icon. Default: `` `${testID}-close` ``. See [Testing](#testing)                                              |

### Variants

Material 3 has four chip types. `variant` picks the Android style; iOS has no system chip and draws every variant as the same capsule.

| `variant`    | Use                                                                             | Android                                                                                |
| ------------ | ------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `assist`     | A smart or automated action, such as "Add to calendar"                          | `Widget.Material3.Chip.Assist`: outlined, primary-colored icon                         |
| `filter`     | An option that filters content; toggles                                         | `Widget.Material3.Chip.Filter`: a checkmark and the secondary container while selected |
| `input`      | A piece of entered information, such as a person or a filter; usually removable | `Widget.Material3.Chip.Input`: tighter padding, a close icon                           |
| `suggestion` | A dynamically generated suggestion, such as a reply                             | `Widget.Material3.Chip.Suggestion`                                                     |

The defaults follow the Material guidance: chips you select are filter chips, and other chips are assist chips. Material's `chipStyle` default is the assist chip too.

| iOS 26                                                                                                                                                | Android                                                                                                                              |
| ----------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| ![Standalone chips with icons on iOS 26: assist, disabled, selected, suggestion and a removable input chip](/img/components/chip/standalone-ios.webp) | ![Material 3 assist, disabled, selected filter, suggestion and input chips on Android](/img/components/chip/standalone-android.webp) |

### Selection

| `selection`  | Behavior                                                                                                              |
| ------------ | --------------------------------------------------------------------------------------------------------------------- |
| `'none'`     | Plain chips; only `onPress` fires                                                                                     |
| `'single'`   | One chip selected at a time. Pressing the selected chip clears it unless `selectionRequired` (the default for single) |
| `'multiple'` | Any number of chips selected. With `selectionRequired`, the last selected chip can't be cleared                       |

Selection is controlled: pass `selectedValues` and update it from `onSelectionChange`. The chips show what the prop says. On Android the `ChipGroup` applies its own rules (`isSingleSelection`, `isSelectionRequired`) to a press and reports the result; once JavaScript has answered, the chips show `selectedValues` again, so a change the parent doesn't accept goes back. On iOS a press reports the selection it asks for, and the chips change when `selectedValues` does.

A standalone `Chip` works the same way with `selected`: a press calls `onPress`, and the chip shows the new state once `selected` changes.

```tsx
const [favorite, setFavorite] = useState(false);

<Chip
  label="Favorites"
  icon={{ ios: 'star', android: 'star' }}
  selected={favorite}
  onPress={() => setFavorite((value) => !value)}
/>;
```

Selected chips announce it: on iOS the button carries the selected trait (`isSelected`), on Android the chip is a checkable view (`isChecked`), and `ChipGroup` reports its selection mode to TalkBack.

### Wrap or scroll

With `wrap` (the default), chips that don't fit the group's width move onto the next row and the group grows taller. The height follows the width the group is laid out at, so it reflows when the width changes (rotation, split view, a resized window). The group reports the width of all its chips on one row, so in a row container it takes at most the space it is given.

With `wrap={false}` the chips stay on one row that scrolls horizontally: a `HorizontalScrollView` around a single-line `ChipGroup` on Android, a `UIScrollView` on iOS. Give the group a width (a column stretches it) and the row scrolls inside it.

```tsx
<ChipGroup
  chips={categories}
  wrap={false}
  selection="single"
  selectionRequired={false}
  selectedValues={category}
  onSelectionChange={setCategory}
/>
```

Right to left, rows start at the right edge on both platforms, and a scrolling row starts scrolled to its right end.

### Spacing

`spacing` is the gap between chips, across and between rows. On iOS it is the gap between the capsules (8 points by default). On Android it sets `ChipGroup`'s `chipSpacing`, the gap between the chips' views. Material chips are 32dp tall inside a 48dp touch target, so the visible gap between rows is `spacing` plus 16dp (24dp by default, as in a Material `ChipGroup`).

### Sizing

Material 3 has one chip size, and iOS has no system chip, so the chips take numbers rather than a named size: `minHeight` and `paddingHorizontal` on `Chip`, and `chipMinHeight` and `chipPaddingHorizontal` on `ChipGroup` for every chip. Leave them unset for each platform's own size. Use them for a touch-heavy filter row, or to match the height of the controls around the chips.

| iOS 26                                                                                            | Android                                                                                                           |
| ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| ![Chips at minHeight 44 and paddingHorizontal 20 on iOS 26](/img/components/chip/sizing-ios.webp) | ![Material 3 chips at minHeight 44 and paddingHorizontal 20 on Android](/img/components/chip/sizing-android.webp) |

A chip keeps its label to one line. On iOS a label longer than the chip's largest width (the group's, or the container's for a standalone chip) is cut off, and at the accessibility text sizes a long press on the chip shows the whole label in the Large Content Viewer.

- **`minHeight`** is the smallest height of the chip's shape. The label and icon stay centered, and the font keeps its size (it follows the system text size as usual). iOS: the capsule is at least this tall. Android: `chipMinHeight`. Material keeps a 48dp touch target around a chip, so a chip under 48dp still takes 48dp of layout.
- **`paddingHorizontal`** is the space between the chip's edges and its content: the leading icon or the label at the start, and the label or the close icon at the end. iOS: the button's leading and trailing content insets (12 points by default), and the close button moves in with it. Android: Material splits the edge padding across `chipStartPadding`, the icon and text paddings, and `chipEndPadding`, by variant (4 to 16dp). The chip padding takes up whatever the text and icon paddings leave, and it is applied again when a filter chip's checkmark appears or goes.

```tsx
<ChipGroup
  chips={FILTERS}
  selection="multiple"
  selectedValues={filters}
  onSelectionChange={setFilters}
  chipMinHeight={44}
  chipPaddingHorizontal={20}
/>
```

### Label font

`labelStyle` sets the label's font, as on [Button](/components/button#styling) and [Checkbox](/components/checkbox#label-font); on `ChipGroup` it applies to every chip. Use it to draw the chips in the app's own font. Each field falls back to the chip's own: the subheadline style at medium weight (15pt) on iOS, the Material 3 chip's label style (14sp, medium) on Android.

```tsx
<ChipGroup
  chips={FILTERS}
  selection="multiple"
  selectedValues={filters}
  onSelectionChange={setFilters}
  labelStyle={{ fontFamily: 'Georgia' }}
/>
```

- A `fontFamily` without a `fontWeight` takes the family's regular face; the medium weight belongs to the system font. Set `fontWeight` for another face.
- The font scales with Dynamic Type and the font scale from the size you give (on iOS along the subheadline style's curve, like the default chip label), capped by `maxFontSizeMultiplier`. The chip grows to fit the label, and stays at least its `minHeight`.
- Only the label changes: the icon and the close icon keep their size (on iOS they follow the label's size, as they do with the default font).
- **Android**: the size goes through `Chip.setTextSize` and the family, weight and style onto the chip's typeface, which the chip measures its label with.
- **Web**: the font goes on the label's `<span>` inside the chip's `<button>`, and the pill grows past its 32px height for a larger font. Without a `fontFamily` the label uses the system stack, or the provider's [`webFontFamily`](/guides/web#fonts).

### Close icon

`onClose` (on `Chip`, or on `ChipGroup` for every chip) shows a close icon at the trailing end of the chip; `closeIcon: false` hides it again. Pressing it calls `onClose` and nothing else: the chip stays until you remove it from `chips` (or unmount the `Chip`).

- **Android**: Material's close icon (`isCloseIconVisible`), announced as Material's localized "Remove {label}" unless `closeAccessibilityLabel` is set.
- **iOS**: an xmark button over the capsule's trailing padding, its own VoiceOver element labeled `closeAccessibilityLabel` or "Remove {label}".
- **Web**: a close `<button>` labeled `closeAccessibilityLabel` or "Remove {label}".

Only Material translates the default. UIKit and the browser have no system string for it, so on iOS and the web "Remove {label}" stays in English. An app that isn't in English should set `closeAccessibilityLabel` (on each `ChipGroup` item, or on the `Chip`):

```tsx
<ChipGroup
  chips={filters.map((f) => ({
    value: f.id,
    label: f.name,
    closeAccessibilityLabel: t('removeFilter', { name: f.name }),
  }))}
  onClose={removeFilter}
/>
```

### Testing

Each chip's `testID` and each close icon's `closeTestID` is what Detox's `by.id` matches, on a standalone `Chip` as in a `ChipGroup`. The view with the ID also has the label, so `toHaveLabel` reads the chip's label (or `accessibilityLabel`) and the close icon's "Remove {label}" (or `closeAccessibilityLabel`):

- **iOS**: the chip button's and the close button's `accessibilityIdentifier`.
- **Android**: the chip's view tag, and its `resource-id` for Maestro and Appium. Material draws the close icon as part of the chip and exposes it only as a virtual accessibility node, which `by.id` can't find, so the library lays a transparent view over the close icon carrying `closeTestID` (as its view tag and `resource-id`) and the close icon's label. It forwards its touches to the chip, so a Detox tap on it runs the chip's own close icon handling. TalkBack doesn't see it and uses the chip's close icon node as usual.

```ts
// Single selection
await element(by.id('time-frame-year')).tap();
await expect(element(by.id('time-frame-value'))).toHaveText('Last year');

// Remove an active filter
await element(by.id('active-filters-vegan-close')).tap();
```

In Jest, the [mock](/guides/testing) renders each chip as a `Pressable` with its `testID`, and the close icon as a separate `Pressable` with its `closeTestID`.

### Android theme

The chips are built from the app's Material theme, so they take your colors and shapes, and they follow [`useNativeTheme`](/guides/theming). With an AppCompat theme they fall back to Material 3 defaults and log one warning, like the other Material components (see [Android Theme Configuration](/guides/android-theme)).
