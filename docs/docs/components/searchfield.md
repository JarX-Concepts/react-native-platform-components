---
title: 'SearchField'
description: 'Native search field for React Native: UISearchTextField on iOS (a UISearchBar with its localized Cancel button when asked), the Material 3 search bar on Android, edited in place.'
---

<table>
  <tr>
    <td align="center"><strong>iOS</strong></td>
    <td align="center"><strong>Android</strong></td>
  </tr>
  <tr>
    <td><img src="https://cdn.jsdelivr.net/gh/JarX-Concepts/react-native-platform-components@main/assets/ios-searchfield.gif" height="480" alt="SearchField on iOS" /></td>
    <td><img src="https://cdn.jsdelivr.net/gh/JarX-Concepts/react-native-platform-components@main/assets/android-searchfield.gif" height="480" alt="SearchField on Android" /></td>
  </tr>
</table>

Native search field, presented in place (not in the navigation bar): **UISearchTextField** on iOS, or a **UISearchBar** when the Cancel button is wanted, and the Material 3 **SearchBar** pill on Android, edited where it sits. It is the field every system app shows for search: the magnifying glass, the clear button, the search return key, enabled once there is text, and the search field's own background and corner radius.

```tsx
import { SearchField } from 'react-native-platform-components';

const [query, setQuery] = useState('');

<SearchField
  placeholder="Search transactions"
  value={query}
  onChangeText={setQuery}
  onSubmitEditing={(e) => runSearch(e.nativeEvent.text)}
/>;
```

The props that exist on `TextInput` and [TextField](/components/textfield) keep their names and meaning (`value`, `onChangeText`, `placeholder`, `onSubmitEditing`, `editable`, `focus()` and `blur()` on the ref).

### Props

| Prop                             | Type                          | Description                                                                                         |
| -------------------------------- | ----------------------------- | --------------------------------------------------------------------------------------------------- |
| `value`                          | `string`                      | Controlled text, synchronized as on [TextField](/components/textfield#controlled-text)              |
| `defaultValue`                   | `string`                      | Initial text of an uncontrolled field                                                               |
| `onChangeText`                   | `(text: string) => void`      | Called with the new text on every edit, the clear button and Cancel included                        |
| `onChange`                       | `(event) => void`             | Called on every edit with `nativeEvent.text` and `nativeEvent.eventCount`                           |
| `onFocus`, `onBlur`              | `(event) => void`             | Focus changes, with `nativeEvent.text`                                                              |
| `onSubmitEditing`                | `(event) => void`             | The search key was pressed, with `nativeEvent.text`                                                 |
| `submitBehavior`                 | `'submit' \| 'blurAndSubmit'` | `'blurAndSubmit'` (default) dismisses the keyboard on search; `'submit'` keeps it up                |
| `placeholder`                    | `string`                      | Shown while the field is empty. Give it in the app's language ("Search")                            |
| `editable`                       | `boolean`                     | Whether the text can be edited. Default: `true`                                                     |
| `autoFocus`                      | `boolean`                     | Focuses the field when it mounts                                                                    |
| `trailingIcon`                   | `PlatformIcon`                | An action at the end of the field, shown while it is empty. See [Trailing action](#trailing-action) |
| `onTrailingIconPress`            | `() => void`                  | The trailing icon was pressed                                                                       |
| `trailingIconTestID`             | `string`                      | Test identifier of the trailing icon                                                                |
| `trailingIconAccessibilityLabel` | `string`                      | Screen-reader label of the trailing icon                                                            |
| `onCancel`                       | `() => void`                  | iOS: the Cancel button was pressed, after the text was cleared and the field lost focus             |
| `tintColor`                      | `ColorValue`                  | Cursor and, on iOS, the Cancel button. See [Colors](#colors)                                        |
| `containerColor`                 | `ColorValue`                  | The field's rounded box (iOS) or pill (Android)                                                     |
| `textColor`                      | `ColorValue`                  | Typed text                                                                                          |
| `placeholderTextColor`           | `ColorValue`                  | Placeholder                                                                                         |
| `maxFontSizeMultiplier`          | `number`                      | Caps the system text size scale, as on `Text`. Unset: no cap                                        |
| `accessibilityLabel`             | `string`                      | Screen-reader label. Default: the platform's, which reads the placeholder                           |
| `testID`                         | `string`                      | Set on the inner text input. See [Testing](#testing)                                                |
| `ios`                            | `object`                      | iOS-specific options (below)                                                                        |

### Ref

| Method        | Description                                         |
| ------------- | --------------------------------------------------- |
| `focus()`     | Focuses the field and shows the keyboard            |
| `blur()`      | Removes focus and hides the keyboard                |
| `clear()`     | Clears the text; `onChangeText` is called with `''` |
| `isFocused()` | Whether the field has focus                         |

The field registers with React Native's focused-input tracking as a `TextInput` does, so `Keyboard.dismiss()`, a ScrollView's `keyboardDismissMode="on-drag"` and `keyboardShouldPersistTaps` and `KeyboardAvoidingView` treat it as one.

### iOS Props (`ios`)

| Prop                | Type                         | Description                                                                                                                                                                    |
| ------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `showsCancelButton` | `boolean \| 'while-editing'` | The search bar's Cancel button: always (`true`), or from when the field gains focus until it loses it (`'while-editing'`), as a search controller's bar does. Default: `false` |

### Cancel button (iOS)

Only `UISearchBar` has the system's Cancel button (a "Cancel" title before iOS 26, a glass ✕ read as "Close" since), translated into the user's language by iOS, so with `showsCancelButton` the field is a `UISearchBar` (the minimal style: its field without the bar's own background) around the same search field. Pressing Cancel ends the search as a search controller does: the text is cleared (`onChangeText('')`), the field loses focus (`onBlur`), then `onCancel` is called.

```tsx
<SearchField
  placeholder="Search"
  value={query}
  onChangeText={setQuery}
  onCancel={() => setResultsVisible(false)}
  ios={{ showsCancelButton: 'while-editing' }}
/>
```

The bar keeps UIKit's margins around its field: 8pt at the sides and a 56pt-tall bar at the default text size, where a `UISearchTextField` alone is 36pt and fills its width. UIKit has no public API for another Cancel title, so the title is always the system's. Android ignores the option: a Material search bar is left with the system back gesture or by clearing it.

![A UISearchBar with text and its clear button, and the glass close button beside it on iOS 26](/img/components/searchfield/cancel-ios.webp)

### Trailing action

`trailingIcon` adds an action at the end of the field, a microphone or a camera, shown while the field is empty. Once there is text the clear button takes its place, as on both platforms' own search bars: on iOS it is the search bar's bookmark button (or the field's right view without the Cancel button); on Android it is an action in the Material search bar's menu, with Material's clear button in its place.

```tsx
<SearchField
  placeholder="Search"
  value={query}
  onChangeText={setQuery}
  trailingIcon={{
    ios: { type: 'sfSymbol', name: 'mic' },
    android: { type: 'drawable', name: 'mic' },
  }}
  trailingIconAccessibilityLabel="Dictate"
  onTrailingIconPress={startDictation}
/>
```

### Android: the Material 3 search bar

Material's `SearchBar` shows its text in a plain `TextView`; typing happens in a full-screen `SearchView` it expands into. A field that is edited in place keeps everything else Material draws (the pill shape, `colorSurfaceContainerHigh`, the leading search icon and its tint, the ripple and the menu for trailing actions) and puts an `EditText` with the bar's own text appearance where that `TextView` sits. The full-screen `SearchView`, with suggestions, isn't part of this component.

![The Material 3 search bar pill on Android with text typed in place and the clear button](/img/components/searchfield/searchbar-android.webp)

The bar is 56dp tall at the default font scale and grows with large text; the margins Material gives a search bar in an app bar are off, so the component's style places it.

### Sizing

The field fills the width it is given; its height is the platform's for the current text size, and grows with Dynamic Type and the Android font scale. `maxFontSizeMultiplier` caps that growth, as on `Text`: with `1.5`, a 17pt search text stops at 25.5pt however large the system setting. A text size change while the app runs re-measures the field.

### Colors

By default the colors are the platform's: the tint color on iOS, the app's Material 3 theme or the brand color set with [`useNativeTheme`](/guides/theming) on Android.

| Prop                   | iOS                                 | Android                                                                  |
| ---------------------- | ----------------------------------- | ------------------------------------------------------------------------ |
| `tintColor`            | Cursor, selection and Cancel button | Cursor and selection handles (Android 10 and later), selection highlight |
| `containerColor`       | The search field's rounded box      | The pill                                                                 |
| `textColor`            | Typed text                          | Typed text                                                               |
| `placeholderTextColor` | Placeholder                         | Placeholder                                                              |

The host view's `style.backgroundColor` paints the whole component; `containerColor` is only the field.

### Accessibility

The field is announced as a search field with its placeholder, as the system's are: VoiceOver reads "Search, search field", TalkBack the placeholder and "edit box". `accessibilityLabel` replaces the placeholder in that. The clear button is the system's on iOS and carries Material's translated "Clear text" label on Android; the iOS Cancel button is the system's, in the user's language. Give `trailingIconAccessibilityLabel` when there is a trailing action: it is a button with an icon only. A field with `editable={false}` is announced as dimmed (iOS) or disabled (Android).

### Testing

`testID` is set on the inner text input, the `UISearchTextField` on iOS and the `EditText` on Android, so E2E drivers can type into and clear it by id (Detox `typeText`, `replaceText`, `clearText`). `trailingIconTestID` identifies the trailing action. The iOS Cancel button carries `${testID}-cancel` (its label is "Close" from iOS 26, "Cancel" before). The clear button is the platforms' own and is found by its label, "Clear text" on both.

```ts
await element(by.id('search')).typeText('coffee');
await element(by.id('search')).tapReturnKey(); // onSubmitEditing
await element(by.id('search-cancel')).tap(); // iOS, with showsCancelButton
await element(by.label('Clear text')).atIndex(0).tap(); // the clear button
```

For Jest, see [Testing](/guides/testing): the mock is a `TextInput` carrying `testID`, with the same `${testID}-cancel` Cancel button when `ios.showsCancelButton` is set.

### Web

`<input type="search">` (react-native-web's `TextInput` with `keyboardType="web-search"`) in a rounded box with a leading magnifying glass and the browser's own clear button; see [Web](/guides/web).

### Android theme

The bar is a Material 3 widget, so it works with a `Theme.Material3` app theme and with the library's Material 3 fallback; see [Android Theme Configuration](/guides/android-theme).
