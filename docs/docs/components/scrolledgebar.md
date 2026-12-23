---
title: "ScrollEdgeBar"
description: "The iOS 26 scroll edge effect under your own React Native header or footer: UIScrollEdgeElementContainerInteraction, and a plain View on Android, web and older iOS."
---

On iOS 26, UIKit's navigation bars, toolbars and tab bars get a **scroll edge effect** (`UIScrollEdgeEffect`): the content scrolling under the bar fades out (or is cut off with a line) so that the bar's title and buttons stay legible. `ScrollEdgeBar` gives that effect to a header or footer of your own: a translucent screen header, or a floating row of buttons over the end of a list. It is a View with a `UIScrollEdgeElementContainerInteraction` linked to the scroll view under it, so UIKit draws the effect itself, shaped around the bar's content and with the same blur as under its own bars.

On Android, the web and before iOS 26 it is a plain View. Check `scrollEdgeEffectSupported` to keep a fallback of your own there, such as a background color or a gradient.

```tsx
import {
  Button,
  ScrollEdgeBar,
  scrollEdgeEffectSupported,
} from 'react-native-platform-components';

<View style={{ flex: 1 }}>
  <ScrollView
    nativeID="inbox"
    contentContainerStyle={{ paddingTop: 56, paddingBottom: 68 }}
  >
    {/* rows */}
  </ScrollView>

  <ScrollEdgeBar
    scrollViewNativeID="inbox"
    edge="top"
    hideAtRest
    style={[
      { position: 'absolute', top: 0, left: 0, right: 0, height: 56 },
      !scrollEdgeEffectSupported && { backgroundColor: 'white' },
    ]}
  >
    <Text>Inbox</Text>
  </ScrollEdgeBar>

  <ScrollEdgeBar
    scrollViewNativeID="inbox"
    edge="bottom"
    style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 68 }}
  >
    <Button label="Reply" variant="prominentGlass" onPress={reply} />
  </ScrollEdgeBar>
</View>
```

### Props

| Prop                 | Type                               | Description                                                                                                                       |
| -------------------- | ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `scrollViewNativeID` | `string`                           | The `nativeID` of the ScrollView (or FlatList) the bar sits over. See [Linking the scroll view](#linking-the-scroll-view). Required |
| `edge`               | `'top' \| 'bottom'`                | The edge of the scroll view the bar sits over. Default: `'top'`                                                                   |
| `effectStyle`        | `'automatic' \| 'soft' \| 'hard'`  | The scroll view's edge effect style under the bar. See [Effect style](#effect-style). Default: the scroll view's own              |
| `hideAtRest`         | `boolean`                          | Hide the effect while the content rests at the bar's edge. See [Padded content](#padded-content-hideatrest). Default: `false`      |
| `children`           | `ReactNode`                        | The bar's content: a title, buttons, anything                                                                                     |

`ScrollEdgeBar` also takes the View props (`style`, `testID`, `pointerEvents`, …). Its children lay out as in a View.

### Constants

| Constant                    | Type      | Description                                                                                                                                                                                                      |
| --------------------------- | --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `scrollEdgeEffectSupported` | `boolean` | Whether the bar draws the effect here: iOS 26 or newer, built with the iOS 26 SDK, in an app with the iOS 26 design. The same answer as [`isLiquidGlassSupported`](/components/liquidglass). `false` on Android and web |

### Linking the scroll view

The bar finds the scroll view by its `nativeID`, anywhere in the window, so a navigation header and the screen under it can be in different subtrees. A few details:

- **Wrapped scroll views.** When the `nativeID` lands on a wrapper rather than the scroll view itself (react-native-keyboard-controller's `KeyboardAwareScrollView` does this), the bar uses the first scroll view inside it.
- **Late scroll views.** A header often gets the focused screen's id a frame or two before that screen's views are in the window. The bar looks again every 100 ms for up to 3 seconds, and again on its next layout.
- **Unmounted or recycled scroll views.** The bar re-links on layout when its scroll view has left the window, and when `scrollViewNativeID` changes. When it unlinks, the scroll view gets its own edge effect style back.
- **One bar per edge.** UIKit shapes an edge's effect around the bars linked to it; give each scroll view at most one bar per edge, as with UIKit's own bars. Don't link a `ScrollEdgeBar` to an edge a [FloatingToolbar](/components/floatingtoolbar) is already linked to.

### Effect style

`effectStyle` sets the style of the linked edge's `UIScrollEdgeEffect` while the bar is linked:

- **`'soft'`**: the content fades out under the bar, as under a navigation bar.
- **`'hard'`**: the content is cut off with a dividing line, for bars with text-heavy or dense controls.
- **`'automatic'`**: UIKit chooses, which is usually soft.

Without it, the scroll view keeps its own style (`'automatic'` unless you changed it).

### Padded content (`hideAtRest`)

The effect covers the scroll view's edge whether or not content is under the bar. Content that clears the bar with `contentInset` starts below the effect, but content padded to clear it (`paddingTop` on the content container, which is what most React Native screens do) has its first lines under the effect at rest, slightly faded. `hideAtRest` hides the effect while the content rests at the bar's edge (scrolled to the top for a top bar, within 4 pt of the end for a bottom bar) and shows it as soon as the content moves under the bar.

### Glass buttons in the bar

The bar is the place for Liquid Glass buttons: the floating control layer above the content. Keep the buttons inside the scrolling content `filled` instead; every glass view samples what moves behind it, so glass in the scroll content adds render work to each frame of a scroll. See [Button](/components/button#liquid-glass).

### Platform behavior

| Feature            | iOS 26+                                               | iOS < 26 | Android    | Web        |
| ------------------ | ----------------------------------------------------- | -------- | ---------- | ---------- |
| Scroll edge effect | `UIScrollEdgeElementContainerInteraction` on the view | None     | None       | None       |
| Layout             | A View                                                | A View   | A View     | A View     |
| `effectStyle`      | The linked edge's `UIScrollEdgeEffect.style`          | Ignored  | Ignored    | Ignored    |
| `hideAtRest`       | The linked edge's `UIScrollEdgeEffect.isHidden`       | Ignored  | Ignored    | Ignored    |

Under the [Jest mock](/guides/testing) the bar is a View and `scrollEdgeEffectSupported` is `false`.
