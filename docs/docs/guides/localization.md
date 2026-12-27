---
title: 'Localization and RTL'
description: "Translating react-native-platform-components: the app languages iOS needs declared, keeping Material's translations on Android, the props your app translates, locale props, switching language in the app, and right-to-left layouts."
---

The components are native widgets, so they speak the platform's language, not your JavaScript translation library's. There are three kinds of text:

- **Text you pass in props**: labels, titles, placeholders, messages, action titles, accessibility labels. Your app translates these, as it would any `<Text>`.
- **Text the platform supplies**: UIKit's Cancel and Done, the Search tab title, Material's "Show password" and "Remove …". These come in the platform's translations, provided the app is set up for them (below).
- **Dates and times** inside the pickers: formatted by the platform for the app's locale. See [Locale props](#locale-props).

## iOS: declare your app's languages

UIKit shows its own titles in a language only when **your app** declares that language. A new React Native app declares just English, so on a phone set to Spanish, an ActionSheet still reads "Cancel", and a DatePicker modal reads "Cancel" and "Done". Once Spanish is declared, the same build reads "Cancelar" and "OK". This applies to every UIKit-supplied string:

- ActionSheet's Cancel.
- DatePicker's modal Cancel and Done.
- TabBar's `role: 'search'` and `systemItem` titles.
- TextField toolbar `systemItem`s and Done.
- Keyboard return keys.
- Screen-reader descriptions of system controls.

Declaring a language also decides right-to-left on iOS: React Native lays the app out right to left only when the app's language is an RTL language it declares (see [Right to left](#right-to-left)).

**Bare React Native**: add the languages in Xcode (Project → Info → Localizations), or list them in `Info.plist`:

```xml
<key>CFBundleLocalizations</key>
<array>
  <string>en</string>
  <string>es</string>
  <string>de</string>
  <string>ar</string>
</array>
```

**Expo**: set the same key through the config, then run a new prebuild or build:

```json
{
  "expo": {
    "ios": {
      "infoPlist": {
        "CFBundleLocalizations": ["en", "es", "de", "ar"]
      }
    }
  }
}
```

Expo's `locales` config (localized app names) also declares each language it lists, because it writes a `<language>.lproj` folder into the app.

## Android: keep Material's translations

Material Components ship translations for their own text, including:

- the password field's "Show password",
- a chip's "Remove …",
- the date and time pickers' titles and OK and Cancel buttons,
- the checkbox error's "Error: invalid".

They follow the app's language with no setup. The one way to lose them is stripping languages from the build: `androidResources.localeFilters` (formerly `resConfigs` / `resourceConfigurations`) in `android/app/build.gradle` removes every language it doesn't list, Material's included. If you set it, list every language your app supports.

`android:supportsRtl="true"` in `AndroidManifest.xml` (on by default in React Native and Expo templates) enables right-to-left layouts.

## Props your app translates

Anything you pass as text is shown as is. That includes:

- labels, placeholders, `helperText` and `error` messages,
- action and option titles,
- menu titles,
- dialog titles, messages and buttons,
- tab and segment labels,
- badge text,
- `cancelTitle`,
- DatePicker's `android.dialogTitle`, `positiveButtonTitle` and `negativeButtonTitle`,
- every `accessibilityLabel` and `*AccessibilityLabel` prop.

Format numbers in badges and values yourself, for example with `Intl.NumberFormat`. The components don't parse or reformat the strings you give them.

When you leave an optional text prop out, the component falls back to the platform's translated default where there is one. For example:

- ActionSheet's cancel title,
- Material's chip "Remove {label}",
- Material's date picker buttons.

A few defaults have no platform translation and are English. Pass the prop to translate them:

- **TextField password toggle (iOS, web)**: "Show password" / "Hide password". Set `showPasswordAccessibilityLabel` and `hidePasswordAccessibilityLabel` ([Passwords](/components/textfield#passwords)).
- **Chip close button (iOS, web)**: "Remove {label}". Set `closeAccessibilityLabel`.
- **Web**: every default label and button title. The [web guide](/guides/web#translated-labels) lists each one with the prop that replaces it.

A SelectionMenu with no `placeholder` and no selection shows no title on iOS, rather than an English "Select".

## Locale props

DatePicker and DateRangePicker format with the app's locale. Override it per picker:

- **`locale`**: a BCP 47 tag such as `'de-DE'`. On iOS it sets the picker's locale. Android caveats are under [Android Caveats](/components/datepicker#android-caveats) (the Material 3 dialogs follow the app's locale, not this prop).
- **`is24Hour`**: the 12- or 24-hour clock; leave it out to follow the user's setting.
- **`timeZoneName`**: the time zone the picked value is in.
- **`android.firstDayOfWeek`**: the calendar's first day of the week.

## Switching language inside the app

The components follow the language the OS gives your app: the device language, or the per-app language the user picked. A JavaScript-only language switch (an i18next or react-intl language change) changes your props, but not what the platform supplies, which stays in the OS language. To switch everything, use the per-app language APIs. Both platforms then reload your UI.

- **Android 13 and later**: the user can pick a language for your app in system settings. You can also set it from native code with `AppCompatDelegate.setApplicationLocales(LocaleListCompat.forLanguageTags("de"))`, which also works on older Android with AppCompat's `autoStoreLocales` setting. To list your languages in system settings, add a `localeConfig` ([Android's per-app language guide](https://developer.android.com/guide/topics/resources/app-languages)).
  - On a change, Android recreates the activity, and React Native mounts your app again in the same process. Material's text then comes in the new language: tested with a per-app switch to German, which reads "Passwort anzeigen".
  - Keep navigation and form state somewhere that survives a remount, or restore it afterwards.
  - Don't add `locale` or `layoutDirection` to the activity's `android:configChanges`: the activity then isn't recreated, and views that are already shown keep the old language.
- **iOS 13 and later**: the user picks your app's language in the Settings app, under your app. Settings lists only the languages your app declares (above). Open it with `Linking.openSettings()`. iOS restarts the app when the language changes.

## Right to left

In Arabic, Hebrew and other RTL languages, the components lay out right to left as the platform widgets do. Rows, labels and icons are mirrored; for example:

- a checkbox or radio row puts its control on the right,
- ContextMenu's `anchorPosition: 'left'` anchors to the start edge.

TextField's `textAlign: 'left'` and `'right'` are physical edges, as in React Native's `TextInput`; leave `textAlign` unset (natural) for text that starts at the reading edge. See [TextField](/components/textfield).

The components follow React Native's layout direction (`I18nManager.isRTL`):

- **iOS**: RTL when the app's language is an RTL language **it declares**. A phone set to Arabic runs an app that declares only English left to right.
- **Android**: RTL when the app's locale is RTL and `supportsRtl` is on.
- **Both**: `I18nManager.forceRTL(true)` forces it after a restart, which is how you can test RTL before you have translations.
- **A subtree**: a `direction: 'rtl'` (or `'ltr'`) style on a parent view lays out the components inside it in that direction, on both platforms.

## Testing other languages

- **iOS Simulator**: launch with `-AppleLanguages "(ar)" -AppleLocale ar_SA`. In Detox: `device.launchApp({ languageAndLocale: { language: 'ar', locale: 'ar_SA' } })`. The app must declare the language for UIKit's strings and RTL to change.
- **Android emulator (Android 13 and later)**: `adb shell cmd locale set-app-locales <your.package> --locales ar`, and `--locales ""` to reset. For RTL without a language change, turn on Developer options → Force RTL layout direction (`adb shell settings put global debug.force_rtl 1`, then restart the app).
- **Long text**: German and Finnish run 30–40% longer than English. Check components with fixed or shared widths, such as segments, tabs, button groups and single-row chips, with your longest real translations, and at large text sizes.
