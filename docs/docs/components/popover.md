---
title: 'Popover'
description: 'Native popover for React Native: React content in a UIPopoverPresentationController with an arrow on iPad, a sheet sized to the content on iPhone, an anchored Material popup on Android tablets and a Material 3 bottom sheet on phones.'
---

<table>
  <tr>
    <td align="center"><strong>iOS</strong></td>
    <td align="center"><strong>Android</strong></td>
  </tr>
  <tr>
    <td><img src="https://cdn.jsdelivr.net/gh/JarX-Concepts/react-native-platform-components@main/assets/ios-popover.gif" height="480" alt="Popover on iOS" /></td>
    <td><img src="https://cdn.jsdelivr.net/gh/JarX-Concepts/react-native-platform-components@main/assets/android-popover.gif" height="480" alt="Popover on Android" /></td>
  </tr>
</table>

A panel of your own React content that opens from a control and points at it: a notifications list from a toolbar button, a filter form, a color picker. Unlike [ActionSheet](/components/actionsheet) and [Dialog](/components/dialog), which show a list of actions, the popover shows any views, and taps, scrolling and text input work inside it.

- **iOS**: a view controller hosting the content, presented as a popover (`UIPopoverPresentationController`). On iPad it is the popover with an arrow pointing at the component's children, without dimming; a tap outside dismisses it. In compact width (iPhone, an iPad app in a narrow split) it becomes a sheet sized to the content, unless `adaptiveStyle` is `'popover'`.
- **Android**: Material has no popover with an arrow, so it takes the surface that opens from a control. On tablets (windows 600dp and wider) an anchored popup next to the children, with the surface, shape and elevation of a Material 3 menu. On phones a Material 3 modal bottom sheet with a drag handle, sized to the content, unless `adaptiveStyle` is `'popover'`.
- **Web**: a panel with an arrow, positioned next to the children.

```tsx
import { Button, Popover } from 'react-native-platform-components';

const [open, setOpen] = useState(false);

<Popover
  visible={open}
  onDismiss={() => setOpen(false)}
  preferredWidth={340}
  maxHeight={480}
  content={
    <View style={{ flexShrink: 1, paddingTop: 12 }}>
      <Text>Notifications</Text>
      <ScrollView nestedScrollEnabled>
        {notifications.map((item) => (
          <Pressable key={item.id} onPress={() => markRead(item.id)}>
            <Text>{item.title}</Text>
          </Pressable>
        ))}
      </ScrollView>
      <TextField label="Note" value={note} onChangeText={setNote} />
    </View>
  }
  testID="notifications"
>
  <Button
    icon={{ ios: 'bell', android: 'notifications' }}
    accessibilityLabel="Notifications"
    onPress={() => setOpen(!open)}
  />
</Popover>;
```

The popover is controlled: `visible` presents it, and the app sets it back to `false` in `onDismiss`. Setting `visible` to `false` while it is up dismisses it without a callback, and unmounting the component dismisses it too.

### Props

| Prop                       | Type                                      | Description                                                                                                                                        |
| -------------------------- | ----------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `visible`                  | `boolean`                                 | Whether the popover is presented (required)                                                                                                        |
| `onDismiss`                | `() => void`                              | Called when the user dismisses it: a tap outside, a swipe down on a sheet, the back button, Escape on the web, or the VoiceOver escape gesture     |
| `content`                  | `ReactNode`                               | What the popover shows (required). See [Content and size](#content-and-size)                                                                       |
| `preferredWidth`           | `number`                                  | Width of the content in a popover, in points (dp on Android). The screen's width caps it. Default `320`. A sheet's content takes the sheet's width |
| `maxHeight`                | `number`                                  | Most height of the content, in points (dp on Android). Default: the room on screen                                                                 |
| `permittedArrowDirections` | `('up' \| 'down' \| 'left' \| 'right')[]` | Where the popover may sit, by the direction of its arrow. See [Placement](#placement). Default: any                                                |
| `adaptiveStyle`            | `'sheet' \| 'popover'`                    | What the popover becomes in compact width. See [Phones](#phones). Default `'sheet'`                                                                |
| `children`                 | `ReactNode`                               | The anchor, rendered in place: the popover points at it                                                                                            |
| `testID`                   | `string`                                  | Test identifier of the anchor's wrapper                                                                                                            |

The component also takes the other `View` props, which apply to the anchor's wrapper.

### Content and size

The content is ordinary React content: it renders in the popover's own window, with its own touch handling, so `Pressable`s, `ScrollView`s, `TextField`s and accessibility work as they do on the page. It is mounted while the popover is presented, and unmounted once the popover has gone (after the dismissal animation), so its state starts fresh each time it opens. Keep state you want to outlive the popover in the component around it.

The content is laid out at the popover's width: `preferredWidth` in a popover, the sheet's width in a sheet. Its height is its own, up to `maxHeight` and the room on screen, and the popover follows when it changes. When the content may be taller than that, put the long part in a `ScrollView` and give the views around it `flexShrink: 1`: they shrink to the cap, and the list scrolls in the room left. On Android, set `nestedScrollEnabled` on the `ScrollView` so it scrolls inside a bottom sheet.

Leave the content's background transparent: the popover's own surface shows through it, Liquid Glass on iOS 26 and Material's surface color on Android, in light and dark mode. On iOS the content sits inside the popover's safe area, clear of the arrow.

### Placement

`permittedArrowDirections` names the sides the popover may take by the direction its arrow points, as UIKit does: `'up'` puts it below the anchor, `'down'` above, `'left'` to its right and `'right'` to its left.

- **iOS**: UIKit picks among the permitted directions, the side with the most room first. The popover follows the anchor when the layout changes and when the device rotates.
- **Android**: the popup has no arrow. It goes on the first permitted side where it fits, in the order up, down, left, right (below, then above, by default), else on the permitted side with the most room. Below and above, its start edge lines up with the anchor's, as a Material menu's does, and it stays 8dp from the screen's edges. It follows the anchor on layout changes and rotation. Its corners are Material's standard 4dp; your app theme can [round them](/guides/android-theme#menu-and-popover-corners).
- **Web**: the same order as Android, with an arrow.

### Phones

On a phone a popover pointing at a small button leaves little room, so by default (`adaptiveStyle="sheet"`) it becomes a sheet:

- **iPhone**: the sheet UIKit adapts a popover to (`UISheetPresentationController`), with a detent fitted to the content (iOS 16 and later; medium and large before), a grabber, and the content at the sheet's width. A swipe down or a tap above the sheet dismisses it.
- **Android phones**: a Material 3 modal bottom sheet with a drag handle, opened fully expanded and sized to the content, up to 640dp wide. A swipe down, a tap on the scrim and the back button dismiss it. It stays above the keyboard while a `TextField` in it is focused.

| iPhone                                                                                                                      | Android phone                                                                                                                          |
| --------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| ![A notifications list in a sheet fitted to its content, with a grabber, on iOS 26](/img/components/popover/sheet-ios.webp) | ![The notifications list in a Material 3 modal bottom sheet with a drag handle on Android](/img/components/popover/sheet-android.webp) |

With `adaptiveStyle="popover"` it stays a popover there too: on iPhone the popover with its arrow, on Android phones the anchored popup.

| iPhone                                                                                                                                                       | Android phone                                                                                                                                   |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| ![The notifications list in a glass popover below the bell button on an iPhone, with text typed in its note field](/img/components/popover/popover-ios.webp) | ![The notifications list in an anchored Material 3 popup below the bell button on an Android phone](/img/components/popover/popup-android.webp) |

### Testing

Give the content's views `testID`s, as anywhere else; Detox and Espresso find them in the popover's window.

```ts
await element(by.id('notifications-open')).tap();
await waitFor(element(by.id('notification-build')))
  .toBeVisible()
  .withTimeout(6000);
await element(by.id('notification-build')).tap();
```

- **iOS 27**: the popover is glass, and Detox 20.51 can't see inside it: `by.id` finds the content, but `toBeVisible()` and `tap()` on it fail. Wait with `toExist()` and tap through `device.tap`, as shown in [Detox can't see inside a popover on iOS 27](/guides/troubleshooting#detox-cant-see-inside-a-popover-on-ios-27).
- **Android**: while the popover is up, Espresso only sees its window (the popup or the sheet's dialog); check the page after it has closed. Detox's `scrollTo` injects its swipe at the list's place in the window, which in a popup isn't its place on screen, and the swipe lands outside and dismisses the popup: scroll a list in a popup with `swipe` instead. A tap outside through `device.tap` goes to the popup's window too; tap the page through `adb shell input tap` to dismiss it.

In Jest, the [mock](/guides/testing) renders the children, and the content in a `View` with the testID `` `${testID}-content` `` while `visible`; `fireEvent(popover, 'dismiss')` calls `onDismiss`.
