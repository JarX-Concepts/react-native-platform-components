---
title: "GlassDisclosure"
description: "A Liquid Glass pill that expands into a panel of React content in React Native: one glass shape that morphs on iOS 26, an animated Material card on Android."
---

<table>
  <tr>
    <td align="center"><strong>iOS</strong></td>
    <td align="center"><strong>Android</strong></td>
  </tr>
  <tr>
    <td><img src="https://raw.githubusercontent.com/JarX-Concepts/react-native-platform-components/main/assets/ios-glassdisclosure.gif" height="480" alt="GlassDisclosure on iOS" /></td>
    <td><img src="https://raw.githubusercontent.com/JarX-Concepts/react-native-platform-components/main/assets/android-glassdisclosure.gif" height="480" alt="GlassDisclosure on Android" /></td>
  </tr>
</table>

A pill with a title and subtitle that opens into a panel of any React content, like the channel card at the top of a chat app. On iOS 26 the pill and the panel are one [Liquid Glass](/components/liquidglass) shape: it grows out of the pill and shrinks back into it. The content fades in once the glass has started to grow, and out before it shrinks.

Use it for what a [ContextMenu](/components/contextmenu) can't draw: a header with buttons, values laid out at the end of a row, switches, a search field, a list with chevrons. When a menu is enough, use the menu.

```tsx
import { Button, GlassDisclosure } from 'react-native-platform-components';

function ChannelScreen() {
  const [open, setOpen] = useState(false);
  const insets = useSafeAreaInsets();

  return (
    <View style={{ flex: 1 }}>
      <MessageList />

      {/* Last, so it covers the screen */}
      <GlassDisclosure
        style={{ paddingTop: insets.top + 8, paddingHorizontal: 12 }}
        expanded={open}
        onExpandedChange={setOpen}
        title="concept-plans"
        subtitle="5 members • 3 tabs"
        headerRight={
          <Button
            icon="ellipsis"
            variant="glass"
            shape="round"
            accessibilityLabel="More"
            menu={[{ id: 'leave', title: 'Leave channel' }]}
            onMenuSelect={leave}
          />
        }
      >
        <Row label="Members" value="5" onPress={showMembers} />
        <Row label="Tabs" value="3" onPress={showTabs} />
        <Switch value={notify} onValueChange={setNotify} />
      </GlassDisclosure>
    </View>
  );
}
```

### Placement

The component fills its parent (`StyleSheet.absoluteFill`) and is transparent to touches while the pill is closed: only the pill takes them. Nothing it draws reaches past the closed pill, so views beside the pill, such as a screen header's buttons, stay tappable and visible to UI tests (Detox `toBeVisible()`). The pill sits at the top, centered, and the panel opens down from there across the full width. Pad the component through `style` to place them: the safe area at the top, the screen's margins at the sides.

Between a header's buttons, keep the pill clear of them with `pillStyle`, which applies to the closed pill only, so the panel still opens across the full width. At large text sizes the title wraps onto a second line, then truncates, inside that width; `maxFontSizeMultiplier` caps how large the titles grow, as it does for the header's other text:

```tsx
<GlassDisclosure
  style={{ paddingTop: insets.top + 8, paddingHorizontal: 12 }}
  pillStyle={{ marginHorizontal: 52 }} // a 44pt button and its spacing on each side
  maxFontSizeMultiplier={1.5}
  ...
/>
```

Render it last in a screen-sized parent. The backdrop behind the open panel covers that parent, and a React Native view can't take touches outside its parent, so a GlassDisclosure inside a small view can only dim and dismiss from that view.

| In a screen header: the pill between the header's buttons, then open over them. iOS 26 (top) and Android (bottom), light and dark |
| --- |
| ![Four iOS shots and four Android shots: the closed pill between a menu button and a search button above a chat, the open panel over the dimmed chat, then the same two in dark mode](/img/components/glassdisclosure/header-light-dark.webp) |

#### One line in a navigation bar

The pill is an overlay, so a second title line makes it taller than the row it sits in, and it covers the content below. When the pill takes the place of a navigation title, in a header row with content right under it, keep its title on one line with `pillNumberOfLines={1}`, as a navigation title does. With `maxFontSizeMultiplier={1.5}`, a pill with a title and no subtitle then stays at its 44-point height at every text size; a subtitle adds its own line. `pillEllipsizeMode="middle"` keeps the end of the title visible, such as an account number:

```tsx
<GlassDisclosure
  pillStyle={{ marginHorizontal: 52 }}
  pillNumberOfLines={1}
  pillEllipsizeMode="middle" // "Traditi…(*6789)" when it doesn't fit
  maxFontSizeMultiplier={1.5}
  title="Traditional IRA (*6789)"
  ...
/>
```

The full title stays in the pill's accessibility label and in the panel's header, which still wraps onto two lines. Keep the default two lines where the pill has room to grow, such as over a full-screen map or a photo.

| At the largest text size, capped at 1.5x: two lines (left) cover the first message; one line (right) keeps the header row's height. iOS 26 (top) and Android (bottom) |
| --- |
| ![Four shots of a header with a menu button, the pill and a search button over a chat. On the left the pill's title "Traditional IRA (*6789)" wraps onto two lines and the pill reaches down over the first message; on the right it reads "Traditi…(*6789)" on one line, clear of the message](/img/components/glassdisclosure/one-line-ax5.webp) |

#### Disclosure indicator

A pill that opens a panel, such as an account switcher in a navigation title, reads as tappable with a disclosure indicator after its title. `pillIndicator` adds one to the closed pill:

```tsx
<GlassDisclosure
  pillIndicator // the platform's own chevron
  pillNumberOfLines={1}
  maxFontSizeMultiplier={1.5}
  title="Traditional IRA (*6789)"
  ...
/>
```

`true` draws the platform's indicator. On iOS it is the chevron UIKit draws after a navigation title menu's title (`UINavigationItem.titleMenuProvider`): `chevron.down.circle.fill`, a secondary-label chevron in a filled circle, 20 points at the default text size and 6 points after the title. Android draws Material's expand-more chevron, and web a chevron, in the title's color. Give a [`PlatformIcon`](/guides/icons) to draw your own, in the title's color: SF Symbols take the title's size and weight, and images fit the 20-point box. An icon with no source for a platform (an SF Symbol alone on Android, or no `web` image on web) draws no indicator there.

The indicator scales with the title (Dynamic Type, the font scale) up to `maxFontSizeMultiplier`, and is centered on the title's lines, as UIKit centers a title menu's chevron on the title; a subtitle stays centered under both. When the title doesn't fit `pillStyle`'s width or `pillNumberOfLines`, the title truncates and the indicator stays. It shows on the closed pill only: the panel has the close button.

| A one-line account title with `pillIndicator`, at the default text size (left) and the largest, capped at 1.5x (right): the title truncates, the indicator stays. iOS 26 (top) and Android (bottom) |
| --- |
| ![Four shots of a header with a menu button, the pill and a search button over a chat. The pill reads "Traditional I…over (*6789)" followed by a chevron at the default text size, and "Traditi…*6789)" followed by a larger chevron at the largest text size. On iOS the chevron is in a gray circle](/img/components/glassdisclosure/indicator.webp) |

### Props

| Prop                      | Type                         | Description                                                                                                  |
| ------------------------- | ---------------------------- | ------------------------------------------------------------------------------------------------------------ |
| `expanded`                | `boolean`                    | Whether the panel is open. Controlled                                                                        |
| `onExpandedChange`        | `(expanded: boolean) => void` | `true` when the pill is tapped; `false` from the close button, the backdrop, Android back or VoiceOver's escape gesture |
| `title`                   | `string`                     | Shown in the pill and the panel's header                                                                     |
| `subtitle`                | `string`                     | Second line under the title                                                                                  |
| `headerRight`             | `ReactNode`                  | Trailing content of the panel's header, such as a `Button` with a menu. The close button leads               |
| `children`                | `ReactNode`                  | The panel's content, under the header                                                                        |
| `style`                   | `ViewStyle`                  | The overlay the component fills. Default: all of its parent. Pad it to place the pill and the panel          |
| `panelStyle`              | `ViewStyle`                  | Style of the open panel, such as `maxHeight` or `padding`                                                    |
| `pillStyle`               | `ViewStyle`                  | Style of the closed pill, such as `maxWidth` or `marginHorizontal`. See [Placement](#placement)              |
| `pillNumberOfLines`       | `number`                     | Most lines of the closed pill's title before it truncates. Default: `2`. `1` in a navigation bar: see [One line in a navigation bar](#one-line-in-a-navigation-bar) |
| `pillEllipsizeMode`       | `'head' \| 'middle' \| 'tail'` | Where the closed pill's title truncates. Default: `'tail'`. On web it truncates at the tail: CSS has no middle truncation |
| `pillIndicator`           | `boolean \| PlatformIcon`    | A disclosure indicator after the closed pill's title. `true`: the platform's chevron; a `PlatformIcon`: that icon. Default: none. See [Disclosure indicator](#disclosure-indicator) |
| `maxFontSizeMultiplier`   | `number`                     | Largest scale of the titles and subtitles at large text sizes, as on `Text`                                  |
| `backdropColor`           | `ColorValue`                 | Color of the layer behind the panel. Default: black at 20%                                                   |
| `closeAccessibilityLabel` | `string`                     | Screen-reader label of the close button. Default: `'Close'`                                                  |
| `fallbackColor`           | `ColorValue`                 | Color of the pill and the panel where there is no Liquid Glass. Default: the platform's surface              |
| `testID`                  | `string`                     | Test identifier. The parts get suffixes: `-pill`, `-panel`, `-close`, `-backdrop`, and `-indicator` on the closed pill |

### iOS Props (`ios`)

| Prop          | Type                              | Description                                    |
| ------------- | --------------------------------- | ---------------------------------------------- |
| `effect`      | `'regular' \| 'clear'`            | Glass style on iOS 26. Default: `'regular'`    |
| `tintColor`   | `string`                          | Tint color of the glass on iOS 26              |
| `colorScheme` | `'light' \| 'dark' \| 'system'`   | Forces a light or dark glass. Default: `'system'` |

### Platform behavior

| Platform                 | Pill and panel                                                                                                   |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| iOS 26+                  | One `UIGlassEffect` in a `UIGlassContainerEffect`: its frame and corners spring from a capsule to the panel's concentric corners (0.45 s) |
| iOS 26+, Reduce Motion   | A glass capsule, and a glass panel that fades in over it instead of the morph                                    |
| iOS 15 – 18              | A capsule and a card in `secondarySystemGroupedBackground`; the card fades and scales in from the pill's top     |
| Android                  | A capsule and a Material 3 card in `colorSurfaceContainerHigh`, with elevation; the card fades and scales in     |
| Web                      | As Android, in the page's `Canvas` color; Escape also closes it                                                  |

On iOS 26 the closed pill's glass is interactive (`UIGlassEffect.isInteractive`): it grows and shimmers under a press, as a glass button does. The open panel holds content and stays still. The morph's glass switches between the two once a morph has finished, so the switch never cuts into it.

| iOS 26: the capsule grows into the panel, and the content fades in once the glass has grown |
| --- |
| ![The glass pill between a menu button and a search button over a chat, then a wider glass shape growing out of it, then the full panel with a close button, the title and rows of members, tabs, files and notifications](/img/components/glassdisclosure/morph-ios.webp) |

| iOS 18 (closed, open) | Android (closed, open) |
| --- | --- |
| ![A white capsule over the chat, and a white card with the header and rows over a dimmed chat](/img/components/glassdisclosure/card-ios18.webp) | ![A Material surface capsule, and a Material card with the header, rows and a switch over a dimmed chat](/img/components/glassdisclosure/card-android.webp) |

### Content

The panel sizes to its content. It has 12 points of padding and the header; change the padding with `panelStyle`. For content that can be taller than the screen, give the panel a `maxHeight` and put the content in a ScrollView:

```tsx
<GlassDisclosure panelStyle={{ maxHeight: 480 }} ...>
  <ScrollView>{members.map(renderMember)}</ScrollView>
</GlassDisclosure>
```

The ScrollView shrinks to the capped panel, under the header, and scrolls to its last row.

On iOS 26 the content is clipped to the glass while it grows, so it shows only as far as the glass has reached.

### Dismissal

The panel asks to close (`onExpandedChange(false)`) when the user:

- taps the close button at the start of the header;
- taps the backdrop around the panel;
- presses back on Android;
- makes VoiceOver's escape gesture (a two-finger Z) on iOS;
- presses Escape on web.

The component never closes itself: like a `Modal`, it stays open until `expanded` becomes `false`.

### Accessibility

- The pill is a button with an expanded state (`accessibilityState.expanded`) and the full title and subtitle as its label, however the title truncates.
- `pillIndicator` is decorative: screen readers don't announce it, and the pill's label stays the title and subtitle. That the pill opens comes from its button role and its expanded state, which is `aria-expanded="false"` on web and an expand action for TalkBack.
- When the panel opens, screen-reader focus moves to its header; when it closes, focus goes back to the pill.
- While the panel is open the component is modal for VoiceOver (`accessibilityViewIsModal`), so VoiceOver ignores the views beside it. On Android, TalkBack can still reach the screen behind the backdrop: hide it with `importantForAccessibility="no-hide-descendants"` while the panel is open if that matters.
- Reduce Motion replaces the morph with a crossfade, and drops the card's scale.

### Testing

The [Jest mock](/guides/testing) renders the pill as a button (`<testID>-pill`), with `<testID>-indicator` when `pillIndicator` is set, and, while `expanded`, the panel (`<testID>-panel`) with the close button (`<testID>-close`), `headerRight` and the children, without animation.

In UI tests, `<testID>-indicator` exists while the pill is closed and is gone while the panel is open.
