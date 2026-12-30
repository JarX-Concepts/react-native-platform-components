import { execSync } from 'child_process';
import { expect } from 'detox';
import {
  detoxSeesUnderGlass,
  expectDisabled,
  expectPopoverElement,
  iosMajorVersion,
  resetAppearance,
  resetContentSize,
  setAppearance,
  setContentSize,
  shardIt,
  tapPopoverElement,
  waitForPopoverElement,
} from './testHelpers';
import { colorShare, meanLuminance, readScreenshot } from './imageAssertions';
import type { PNG } from 'pngjs';

const isAndroid = () => device.getPlatform() === 'android';

const pause = async (ms = 500) =>
  new Promise((resolve) => setTimeout(resolve, ms));

// Scroll the demo screen until an element is visible. `startX` is where
// across the page each drag starts (0 to 1; default the middle).
const scrollToId = async (
  testID: string,
  direction: 'down' | 'up' = 'down',
  startX = NaN
) => {
  await waitFor(element(by.id(testID)))
    .toBeVisible()
    .whileElement(by.id('demo-scroll'))
    .scroll(200, direction, startX);
};

// A drag that starts on some controls moves the control instead of the
// page: on iOS 26 a UISegmentedControl's selection, and on every version a
// wheel picker's wheels. And a slow drag that starts on a context menu's
// view can open its menu (a long press). Those demos are scrolled from the
// page's right margin, outside the cards
const PAGE_MARGIN_START_X = isAndroid() ? NaN : 0.97;

// The Tab Bar demo's section titles, top to bottom. Its feeds are
// ScrollViews of their own and its bars take drags, so a scroll of the page
// that starts on one of those moves that instead: on iOS only the feed, on
// Android the feed first (hiding its bar) and the page with what's left. A
// drag that starts on a title moves only the page.
const TAB_BAR_SECTIONS = [
  'TAB BAR',
  'FLOATING',
  'MINIMIZE ON SCROLL',
  'ACCESSORY',
  'CONTROLS',
];

const isVisible = async (matcher: Detox.NativeMatcher, pct?: number) => {
  try {
    await expect(element(matcher)).toBeVisible(pct);
    return true;
  } catch {
    return false;
  }
};

// Scrolls the demo screen until an element is visible, from wherever it is
const scrollIntoView = async (testID: string) => {
  if (await isVisible(by.id(testID))) return;
  try {
    await scrollToId(testID, 'down');
  } catch {
    // It was above: the scroll down stopped at the end of the page
    await scrollToId(testID, 'up');
  }
};

// iOS: moves the Tab Bar demo by about `amount` of the screen, swiping on a
// section title: the lowest one on screen to go down, the highest to go up.
const swipeTabBarDemo = async (direction: 'down' | 'up', amount = 0.3) => {
  const titles =
    direction === 'down' ? [...TAB_BAR_SECTIONS].reverse() : TAB_BAR_SECTIONS;
  for (const title of titles) {
    if (await isVisible(by.text(title))) {
      await element(by.text(title)).swipe(
        direction === 'down' ? 'up' : 'down',
        'slow',
        amount
      );
      // Let the page come to rest: a tap on a decelerating page only stops it
      await pause(1000);
      return;
    }
  }
  await element(by.id('demo-scroll')).scroll(200, direction);
};

const swipeTabBarDemoTo = async (
  testID: string,
  direction: 'down' | 'up' = 'down'
) => {
  if (isAndroid()) {
    await androidTabBarDemoTo([testID]);
    return;
  }
  for (let step = 0; step < 12; step++) {
    if (await isVisible(by.id(testID))) return;
    await swipeTabBarDemo(direction);
  }
  await expect(element(by.id(testID))).toBeVisible();
};

// Screen frame of an element: in pixels on Android
const frameOf = async (matcher: Detox.NativeMatcher) =>
  ((await element(matcher).getAttributes()) as Detox.AndroidElementAttributes)
    .frame;

// Android: moves the Tab Bar demo until the elements with `ids` lie inside
// the page, clear of its top and bottom tenth (the status bar and the gesture
// area). Where the page drags start decides the state the demo's feeds end up
// in (see TAB_BAR_SECTIONS), so each drag starts on a section title, measured
// afresh, and moves the page by the distance still needed with Detox's
// fling-free scroll. The feeds then only move when the flow scrolls them.
const androidTabBarDemoTo = async (ids: string[]) => {
  const page = await frameOf(by.id('demo-scroll'));
  const top = page.y + page.height * 0.1;
  const bottom = page.y + page.height * 0.9;
  // Detox scrolls by dp; the demo's feeds are 360dp tall
  const density = (await frameOf(by.id('tab-feed'))).height / 360;
  let last: number | undefined;
  for (let step = 0; step < 8; step++) {
    let regionTop = Infinity;
    let regionBottom = -Infinity;
    for (const id of ids) {
      const frame = await frameOf(by.id(id));
      regionTop = Math.min(regionTop, frame.y);
      regionBottom = Math.max(regionBottom, frame.y + frame.height);
    }
    // At the page's end the region stops moving
    if (regionTop === last) break;
    last = regionTop;
    // Up the screen (Detox scrolls 'down') or down it, a little past the
    // margin so rounding doesn't leave it a pixel short
    const needed =
      regionBottom > bottom
        ? regionBottom - bottom + 8 * density
        : regionTop < top
          ? regionTop - top - 8 * density
          : 0;
    if (needed === 0) return;
    const down = needed > 0;
    // The title with the most room for the drag between the margins: the
    // lowest one inside them to move the page up, the highest to move it down
    const titles = down ? [...TAB_BAR_SECTIONS].reverse() : TAB_BAR_SECTIONS;
    let anchor: number | undefined;
    for (const title of titles) {
      const frame = await frameOf(by.text(title));
      const middle = frame.y + frame.height / 2;
      if (middle > top && middle < bottom) {
        anchor = middle;
        break;
      }
    }
    if (anchor === undefined) break;
    const room = down ? anchor - top : bottom - anchor;
    await element(by.id('demo-scroll')).scroll(
      Math.max(1, Math.round(Math.min(Math.abs(needed), room) / density)),
      down ? 'down' : 'up',
      0.5,
      (anchor - page.y) / page.height
    );
    await pause(200);
  }
  for (const id of ids) {
    await expect(element(by.id(id))).toBeVisible();
  }
};

// Android: shows a feed of the Tab Bar demo (with `ids` around it) at its
// first row, where its bar shows. The page moves never touch the feeds, so
// this is a check more than a step. A feed found scrolled goes back up:
// Detox's scroll does nothing once the feed is at its top, and only the scroll
// that reaches the top hands what's left of it on to the page, which then
// moves back into place.
const androidTabBarFeedAtTop = async (
  feedId: string,
  firstRow: string,
  ids: string[]
) => {
  for (let round = 0; round < 6; round++) {
    await androidTabBarDemoTo(ids);
    if (await isVisible(by.text(firstRow), 100)) return;
    for (let step = 0; step < 4; step++) {
      await element(by.id(feedId)).scroll(300, 'up', NaN, 0.5);
    }
  }
  await expect(element(by.text(firstRow))).toBeVisible(100);
};

// Tap a segment by its spoken label, which works for text and icon segments.
const tapSegment = async (label: string) => {
  if (isAndroid()) {
    // MaterialButton content description
    await element(by.label(label)).atIndex(0).tap();
  } else {
    // A UISegment forwards hit-tests to its UISegmentedControl, which Detox
    // rejects as "not hittable"; its inner label / image view passes.
    await element(by.type('UIView').withAncestor(by.label(label)))
      .atIndex(0)
      .tap();
  }
};

// Pick a demo from the header menu (a headless SelectionMenu)
export const selectDemo = async (label: string) => {
  if (isAndroid()) {
    // Scroll to top first so the header is visible (iOS tests start at the top,
    // and scrolling an already-top ScrollView there stalls the app)
    await element(
      by.type('com.facebook.react.views.scroll.ReactScrollView')
    ).scrollTo('top');
    await pause(200);
  }
  await element(by.id('demo-picker')).tap();
  await pause(500);
  // Later demos are below the menu's initial viewport (the iOS system menu,
  // and on Android a PopupMenu taller than the emulator's screen); swipe the
  // menu until the item is shown, since Espresso taps need the row 75% shown
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      await waitFor(element(by.text(label)).atIndex(0))
        .toBeVisible()
        .withTimeout(1000);
      break;
    } catch {
      if (isAndroid()) {
        await element(by.type('android.widget.ListView')).swipe(
          'up',
          'slow',
          0.4
        );
      } else {
        // A fifth of the screen moves the menu about seven rows: a longer
        // swipe flung it past the rows just below its first screen (Chip).
        // It swipes by a row that is shown at each step; a row whose text
        // is also the shown demo's title can match that title behind the
        // menu, so another row is tried then
        for (const row of ['Dialog', 'Button', 'Glass Disclosure']) {
          try {
            await element(by.text(row)).atIndex(0).swipe('up', 'slow', 0.2);
            break;
          } catch {
            // the next row
          }
        }
      }
      await pause(500);
    }
  }
  await element(by.text(label)).atIndex(0).tap();
  // Let the demo mount and settle; the README GIFs are trimmed to start here
  await pause(1000);
};

// An embedded SelectionMenu's testID is on its field (the iOS menu button,
// the Android Spinner or Material text field), which a tap opens
export const selectMenuOption = async (menuId: string, optionLabel: string) => {
  if (isAndroid()) {
    await element(by.id(menuId)).tap();
    // The selected label remains in the activity behind the popup. Scope the
    // choice to the dropdown so picking the current option cannot reopen it.
    const option = element(
      by
        .text(optionLabel)
        .withAncestor(by.type('android.widget.DropDownListView'))
    );
    await waitFor(option).toBeVisible().withTimeout(5000);
    await option.tap();
    await waitFor(option).not.toExist().withTimeout(5000);
  } else {
    // iOS: Tap the menu to open it (UIButton pull-down menu)
    await element(by.id(menuId)).tap();
    await pause(500);
    // Menu options are presented inside a system context menu overlay.
    // Scope the search to _UIContextMenuContainerView so we don't accidentally
    // hit the button's own title label or tab labels behind the overlay.
    await element(
      by.text(optionLabel).withAncestor(by.type('_UIContextMenuContainerView'))
    )
      .atIndex(0)
      .tap();
  }
};

// The platform text input inside a TextField host view
// A TextField's testID is on its inner input (UITextField / UITextView,
// EditText), so the id alone finds the view to type into
const inputOf = (fieldId: string) => element(by.id(fieldId));

// Espresso's key injection doesn't reach the Material field on the emulator,
// so Android sets the text directly: still a native edit, reported to JS
// like typing, but without focusing the field or opening the keyboard.
// Focus and blur are exercised through the demo's buttons there.
const typeInto = async (fieldId: string, text: string) => {
  const input = inputOf(fieldId);
  if (isAndroid()) {
    await input.replaceText(text);
  } else {
    await input.tap();
    await pause(300);
    await input.typeText(text);
  }
  await pause(300);
};

// Leaves a field. iOS presses the return key, which submits and blurs a
// single-line field. On Android the keyboard is only up after the demo's
// Focus button, and the Blur button (the ref's blur) closes it; leaving
// another field first moves the focus to the Name field by tapping it.
const pressReturn = async (fieldId: string) => {
  if (isAndroid()) {
    if (fieldId !== 'field-name') {
      await scrollToId('field-name', 'up');
      await inputOf('field-name').tap();
      await pause(800);
    }
    // The keyboard resizes the window and the list scrolls to the focused
    // field; let that finish before the button is located and tapped
    await pause(800);
    await scrollToId('field-blur');
    await pause(400);
    await element(by.id('field-blur')).tap();
    await pause(700);
  } else {
    await inputOf(fieldId).tapReturnKey();
    await pause(700);
  }
};

// Text assertions after an action poll, so a slow CI emulator gets its time
const expectText = async (testID: string, text: string) => {
  await waitFor(element(by.id(testID)))
    .toHaveText(text)
    .withTimeout(8000);
};

// The view that carries a testID also carries the label (the title, or the
// accessibilityLabel when there is one) and takes the touches, so finding it
// by id, reading its label and tapping it all reach one element. Waits, so a
// label that changes at runtime can be checked as it lands.
const expectLabel = async (
  target: string | Detox.NativeElement,
  label: string
) => {
  const el = typeof target === 'string' ? element(by.id(target)) : target;
  await waitFor(el).toHaveLabel(label).withTimeout(6000);
};

// Checkbox / RadioGroup state, read from the element that carries the
// testID, the label and the touches. Android: the MaterialCheckBox's /
// MaterialRadioButton's checked state. iOS has no checkbox or radio trait,
// so the row's accessibility value says it, as React Native's
// accessibilityRole="checkbox" / "radio" does.
const expectCheckbox = async (
  testID: string,
  state: boolean | 'mixed',
  error = ''
) => {
  if (isAndroid()) {
    // Indeterminate isn't checked
    await expectToggle(testID, state === true);
    return;
  }
  const word = state === 'mixed' ? 'mixed' : state ? 'checked' : 'unchecked';
  await waitFor(element(by.id(testID)))
    .toHaveValue(['checkbox', word, error].filter(Boolean).join(', '))
    .withTimeout(8000);
};

const expectRadio = async (
  testID: string,
  chosen: boolean,
  description = ''
) => {
  if (isAndroid()) {
    await expectToggle(testID, chosen);
    return;
  }
  const word = chosen ? 'checked' : 'unchecked';
  await waitFor(element(by.id(testID)))
    .toHaveValue([description, 'radio button', word].filter(Boolean).join(', '))
    .withTimeout(8000);
};

// A view's width (points on iOS, pixels on Android)
const widthOf = async (testID: string): Promise<number> => {
  const attributes = (await element(by.id(testID)).getAttributes()) as {
    width?: number;
    frame?: { width: number };
  };
  return attributes.frame?.width ?? attributes.width ?? 0;
};

// Polls a view's width until it passes the check
const waitForWidth = async (
  testID: string,
  check: (width: number) => boolean,
  timeout = 8000
) => {
  const start = Date.now();
  let width = await widthOf(testID);
  while (!check(width)) {
    if (Date.now() - start > timeout) {
      throw new Error(`${testID}: width ${width} never passed the check`);
    }
    await pause(250);
    width = await widthOf(testID);
  }
};

// The smallest touch target of a control's row: 44pt on iOS; 48dp on
// Android, in pixels as Detox reports frames there
const minTouchTarget = (): number => {
  if (!isAndroid()) return 44;
  const output = execSync(
    `"${adbPath()}" -s ${device.id} shell wm density`
  ).toString();
  // "Physical density: 420", and "Override density: …" when one is set
  const dpi = Number(output.trim().split('\n').pop()?.split(':')[1]);
  return Math.floor(48 * (dpi / 160));
};

// A view's height (points on iOS, pixels on Android)
const heightOf = async (testID: string): Promise<number> => {
  const attributes = (await element(by.id(testID)).getAttributes()) as {
    height?: number;
    frame?: { height: number };
  };
  return attributes.frame?.height ?? attributes.height ?? 0;
};

// A view's height once it is no longer `from`, after something changed it
// (the last height read when it doesn't change within the timeout)
const heightChange = async (
  testID: string,
  from: number,
  timeout = 5000
): Promise<number> => {
  const start = Date.now();
  let height = await heightOf(testID);
  while (height === from && Date.now() - start < timeout) {
    await pause(250);
    height = await heightOf(testID);
  }
  // Let the layout settle
  await pause(300);
  return heightOf(testID);
};

// Polls a Switch's on / off state (Detox's waitFor has no toggle check).
// Android: the element is Checkable. iOS: a settings row isn't a UISwitch,
// which toHaveToggleValue requires, so read its accessibility value, "1" or
// "0" as UISwitch reports it (and as a bare Switch, a UISwitch, does).
const expectToggle = async (testID: string, on: boolean, timeout = 8000) => {
  const start = Date.now();
  for (;;) {
    try {
      if (isAndroid()) {
        await expect(element(by.id(testID))).toHaveToggleValue(on);
      } else {
        await expect(element(by.id(testID))).toHaveValue(on ? '1' : '0');
      }
      return;
    } catch (error) {
      if (Date.now() - start > timeout) throw error;
      await pause(250);
    }
  }
};

// Waits for a check that passes once an iOS menu has finished closing. UIKit
// animates a menu away on the main thread and reports the close (onMenuClose,
// SelectionMenu's onRequestClose) when that animation completes. A waitFor
// re-checks the whole view hierarchy on the main thread every 0.1 s, which on
// a slow CI simulator starved the animation: its completion came only after
// an 8 s wait had given up. Checks a second apart leave the main thread to the
// menu.
const waitForMenuClosed = async (
  check: () => Promise<unknown>,
  timeout = 8000
) => {
  const start = Date.now();
  for (;;) {
    await pause(1000);
    try {
      await check();
      return;
    } catch (error) {
      if (Date.now() - start > timeout) throw error;
    }
  }
};

// Dismisses an open iOS menu with a tap away from it, in the page's empty left
// margin. An in-app tap: device.tap() starts an XCUITest runner, which takes
// tens of seconds on CI. iOS 26 passes the dismissing tap on to the view
// underneath (the page's scroll view there); before iOS 26 the menu's
// full-screen container takes it.
// With `item`, waits for the menu to stop showing it (see waitForMenuClosed).
// A tap that lands while UIKit is still updating an open menu in place (an
// action that keeps it presented) can be swallowed on a slow CI simulator, so
// it is tapped once more before failing.
const tapOutsideMenu = async (item?: string) => {
  for (let attempt = 1; ; attempt++) {
    try {
      await element(by.id('demo-scroll')).tap({ x: 8, y: 600 });
    } catch {
      await element(by.type('_UIContextMenuContainerView'))
        .atIndex(0)
        .tap({ x: 8, y: 600 });
    }
    if (!item) return;
    try {
      await waitForMenuClosed(
        () => expect(element(by.text(item))).not.toBeVisible(),
        attempt === 1 ? 3000 : 6000
      );
      return;
    } catch (error) {
      if (attempt >= 2) throw error;
    }
  }
};

// An item of an open menu. On iOS it is looked up inside the menu, clear of
// a (hidden) button with the same title, such as one folded into an overflow
// menu.
const menuItem = (label: string) =>
  isAndroid()
    ? element(by.text(label))
    : element(
        by.text(label).withAncestor(by.type('_UIContextMenuContainerView'))
      );

// Long-presses a context menu target until the menu shows `item`. On a slow
// CI simulator the first long press can land while the page is still
// settling (just after switching demos) and open nothing; one longer press
// is retried before failing.
const openMenuByLongPress = async (targetID: string, item: string) => {
  for (let attempt = 1; ; attempt++) {
    const target = element(by.id(targetID));
    if (attempt === 1) {
      await target.longPress();
    } else {
      await target.longPress(1500);
    }
    try {
      await waitFor(element(by.text(item)))
        .toBeVisible()
        .withTimeout(6000);
      return;
    } catch (error) {
      if (attempt >= 2) throw error;
    }
  }
};

// Swipes the picker wheel at `wheelX` (a fraction of the picker's width)
// until the value it reports changes from `unset`. A
// single short swipe on a slow CI simulator sometimes settles back on the same
// row; three swipes that change nothing still fail.
const swipeWheelUntilSet = async (
  valueID: string,
  wheelX: number,
  unset = '(none)'
) => {
  for (let attempt = 1; ; attempt++) {
    await element(by.id('date-picker')).swipe('up', 'slow', 0.15, wheelX, 0.5);
    try {
      await waitFor(element(by.id(valueID)))
        .not.toHaveText(unset)
        .withTimeout(5000);
      return;
    } catch (error) {
      if (attempt >= 3) throw error;
    }
  }
};

// The demo's ActionField carries its testID on the pressable around the text.
// On iOS 27 a menu can leave the page scrolled so that the field sits under
// the scroll view's top edge effect, which Detox can't see through
// (detoxSeesUnderGlass); the text is checked there without its visibility
const expectFieldText = async (testID: string, text: string) => {
  const fieldText = element(by.text(text).withAncestor(by.id(testID)));
  if (detoxSeesUnderGlass()) {
    await waitFor(fieldText).toBeVisible().withTimeout(8000);
  } else {
    await waitFor(fieldText).toExist().withTimeout(8000);
  }
};

export const ensureModalMode = async (enabled: boolean) => {
  const toggle = element(by.id('modal-switch'));
  const button = element(by.id('picker-toggle-button'));

  // The switch's own value says which mode the demo is in. The Open/Close
  // button it mounts can be there but covered (by a popover or menu that is
  // still going away), which a visibility check reads as "not modal".
  const isOn = async () => {
    try {
      await expect(toggle).toHaveToggleValue(true);
      return true;
    } catch {
      return false;
    }
  };

  if ((await isOn()) === enabled) return;
  await toggle.tap();
  // A tap that lands while the screen is still settling can be dropped;
  // the switch shows it, so tap once more
  if ((await isOn()) !== enabled) {
    await pause(500);
    if ((await isOn()) !== enabled) await toggle.tap();
  }
  // React re-renders before the button appears or goes, so poll for it rather
  // than asserting straight after the tap
  if (enabled) {
    await waitFor(button).toBeVisible().withTimeout(10000);
  } else {
    await waitFor(button).not.toExist().withTimeout(10000);
  }
};

// A button of the open dialog, by its testID. iOS: the alert carries the
// identifier on more than one of its views
const dialogAction = (testID: string) =>
  isAndroid() ? element(by.id(testID)) : element(by.id(testID)).atIndex(0);

// Opens a Dialog demo dialog and waits for one of its buttons
const openDialog = async (name: string, button: string) => {
  await element(by.id(`dialog-open-${name}`)).tap();
  await waitFor(dialogAction(button)).toBeVisible().withTimeout(6000);
};

// Waits for the dialog with `button` to go. On Android, Espresso reads the
// page behind a dialog only once it has closed
const waitForDialogToClose = async (button: string) => {
  await waitFor(element(by.id(button)))
    .not.toExist()
    .withTimeout(6000);
};

// An action of the open Action Sheet demo sheet, by its testID. iOS: the
// alert carries the identifier on more than one of its views
const sheetAction = (testID: string) =>
  isAndroid() ? element(by.id(testID)) : element(by.id(testID)).atIndex(0);

// Taps an action of the open sheet. On iOS 27 the anchored sheet is a glass
// popover, whose content Detox can find but not see (see tapPopoverElement)
const tapSheetAction = (testID: string) =>
  tapPopoverElement(sheetAction(testID));

const openSheet = async (first = 'source-library') => {
  await element(by.id('actionsheet-open')).tap();
  await waitForPopoverElement(sheetAction(first));
};

const waitForSheetToClose = async () => {
  await waitFor(element(by.id('source-library')))
    .not.toExist()
    .withTimeout(6000);
};

// Dismisses the open sheet without a pick. Android: the back button (swipe
// down and the scrim also cancel). iOS: the Cancel row, found by
// cancelTestID, where UIKit shows one: the sheet at the bottom of an iPhone
// before iOS 26, or in the middle of it on iOS 26 without an anchor. A
// popover (iPad, and an anchored iPhone sheet from iOS 26) hides the row,
// and a tap outside it cancels.
const cancelSheet = async () => {
  if (isAndroid()) {
    await device.pressBack();
    return;
  }
  try {
    await expectPopoverElement(sheetAction('source-cancel'));
  } catch {
    await tapOutsideMenu();
    return;
  }
  await tapSheetAction('source-cancel');
};

// The Popover demo's panel opens next to the bell (iPad, Android tablets)
// or in a sheet (phones). On iOS 27 a popover is glass, whose content
// Detox can find but not see (see tapPopoverElement)
const openPopover = async () => {
  await element(by.id('popover-open')).tap();
  await waitForPopoverElement(element(by.id('popover-item-build')));
};

// The panel unmounts once the popover has gone from the screen
const waitForPopoverToClose = async () => {
  await waitFor(element(by.id('popover-panel')))
    .not.toExist()
    .withTimeout(6000);
};

// A tap outside the popover, near the top of the page. Android: the tap
// goes to the screen (adb), where the sheet's scrim or the popup's outside
// touch takes it. iOS: the touch lands on the dimming view, which dismisses
// the popover or the sheet. Where the dimming view is in a layer of its own
// (an iPad popover), Detox finds the page hittable under it and taps the
// page. Over the page (a sheet), the tap goes to the dimming view itself,
// at the same place on the screen. An iPhone popover's dimming view is
// partly under the popover, which Detox's visibility check refuses: the
// tap goes through XCUITest there (the app fills the screen on an iPhone,
// so the page's coordinates are the screen's).
const tapOutsidePopover = async () => {
  const point = { x: 8, y: 120 };
  if (isAndroid()) {
    // Through adb: Detox injects device.tap into the focused window, which
    // is the popup itself (a tap there lands on its content)
    const adb = `"${adbPath()}" -s ${device.id}`;
    const output = execSync(`${adb} shell wm density`).toString();
    const scale = Number(output.trim().split('\n').pop()?.split(':')[1]) / 160;
    execSync(
      `${adb} shell input tap ${Math.round(24 * scale)} ${Math.round(160 * scale)}`
    );
    return;
  }
  try {
    await element(by.id('demo-scroll')).tap(point);
    return;
  } catch {
    // Covered by the dimming view
  }
  try {
    const dimming = element(by.id('PopoverDismissRegion')).atIndex(0);
    const { frame } = (await dimming.getAttributes()) as {
      frame: { x: number; y: number };
    };
    await dimming.tap({ x: point.x - frame.x, y: point.y - frame.y });
  } catch {
    await device.tap(point);
  }
};

// A tap outside, then the popover closes. On a CI simulator the first
// XCUITest tap of a shard (an iPhone popover's, above) can go nowhere while
// the runner starts, and the flow timed out waiting for the popover to close
// (main 835ecdb): if it's still open, tap once more. A second tap at that
// place on the page does nothing.
const dismissByTappingOutside = async () => {
  await tapOutsidePopover();
  try {
    await waitForPopoverToClose();
  } catch {
    await tapOutsidePopover();
    await waitForPopoverToClose();
  }
};

const adbPath = () =>
  process.env.ANDROID_HOME
    ? `${process.env.ANDROID_HOME}/platform-tools/adb`
    : 'adb';

// Android: checks the floating label of an empty Material field. TextInputLayout
// owns the hint (the EditText's own is empty) and reports it, followed by the
// helper text, as the empty field's accessibility text, which uiautomator
// dumps.
const expectAndroidHint = async (testID: string, hint: string) => {
  const adb = `"${adbPath()}" -s ${device.id}`;
  let found: string | undefined;
  for (let attempt = 0; attempt < 5; attempt++) {
    execSync(`${adb} shell uiautomator dump /sdcard/pc-hint.xml`);
    const dump = execSync(`${adb} shell cat /sdcard/pc-hint.xml`).toString();
    const node = [...dump.matchAll(/<node\s([^>]*?)\/?>/g)]
      .map(([, attributes]) => attributes!)
      .find((attributes) => attributes.includes(`resource-id="${testID}"`));
    found = node?.match(/\btext="([^"]*)"/)?.[1];
    if (found === hint || found?.startsWith(`${hint}, `)) return;
    await pause(500);
  }
  throw new Error(
    `${testID} reads ${JSON.stringify(found)}, not the hint "${hint}"`
  );
};

// Android: taps the view showing `text` in any window, through adb. A
// dropdown is a window without focus, which Espresso can't search, and it
// opens above or below its field depending on the room there; the dump of
// every window (--windows) finds it either way.
const tapTextThroughAdb = (text: string) => {
  const adb = `"${adbPath()}" -s ${device.id}`;
  execSync(`${adb} shell uiautomator dump --windows /sdcard/pc-window.xml`);
  const dump = execSync(`${adb} shell cat /sdcard/pc-window.xml`).toString();
  const node = dump.match(
    new RegExp(
      `text="${text}"[^>]*bounds="\\[(\\d+),(\\d+)\\]\\[(\\d+),(\\d+)\\]"`
    )
  );
  if (!node) throw new Error(`No "${text}" on screen`);
  const [left, top, right, bottom] = node.slice(1).map(Number);
  const x = Math.round((left + right) / 2);
  const y = Math.round((top + bottom) / 2);
  execSync(`${adb} shell input tap ${x} ${y}`);
};

// A fixed clock, full battery and signal, no notification icons: the status
// bars of recordings made for the README (E2E_CLEAN_STATUS_BAR=1, set by
// scripts/generate-readme-gifs.sh) then match across flows and platforms.
const cleanStatusBar = async () => {
  if (isAndroid()) {
    const adb = adbPath();
    for (const command of [
      'settings put global sysui_demo_allowed 1',
      'am broadcast -a com.android.systemui.demo -e command enter',
      'am broadcast -a com.android.systemui.demo -e command clock -e hhmm 0941',
      'am broadcast -a com.android.systemui.demo -e command battery -e level 100 -e plugged false',
      // Full Wi-Fi without the "no internet" mark, and no mobile meter: the
      // emulator's SIM otherwise shows an empty "3G" meter
      'am broadcast -a com.android.systemui.demo -e command network -e wifi show -e level 4 -e fully true',
      'am broadcast -a com.android.systemui.demo -e command network -e mobile hide',
      'am broadcast -a com.android.systemui.demo -e command notifications -e visible false',
    ]) {
      execSync(`"${adb}" -s ${device.id} shell ${command}`);
    }
  } else {
    await device.setStatusBar({
      time: '9:41',
      dataNetwork: 'wifi',
      wifiMode: 'active',
      wifiBars: '3',
      cellularMode: 'active',
      cellularBars: '4',
      batteryState: 'charged',
      batteryLevel: '100',
    });
  }
};

// Text Field demo: a drag from near the top of the list, which also puts
// the keyboard away as it does for a TextInput. Near the end of the content
// there is less to scroll than asked, which is fine here.
const dragList = async (distance: number) => {
  try {
    await element(by.id('demo-scroll')).scroll(distance, 'down', NaN, 0.15);
  } catch {
    // At the end of the content
  }
};

// Text Field demo: scrolls a field into view. On iOS it then goes into the
// upper part of the screen, clear of the keyboard and its toolbar, in one
// drag sized from the frame the field reports (the screens differ).
// Scrolling to an anchor further down first keeps that drag short.
const liftField = async (fieldId: string, anchorId = fieldId) => {
  await scrollToId(anchorId);
  if (isAndroid()) return;
  const { frame } = (await element(by.id(fieldId)).getAttributes()) as {
    frame: { y: number };
  };
  const distance = Math.round(frame.y - 200);
  if (distance > 40) await dragList(distance);
  await pause(300);
};

describe('Platform Components Example', () => {
  const it = shardIt(globalThis.it);
  const itOnIOS = isAndroid() ? it.skip : it;

  beforeAll(async () => {
    if (isAndroid()) {
      // Text is entered with replaceText (see typeInto), so the soft keyboard
      // has no part in the flows; keep it down so it never covers the demo's
      // buttons below a focused field, as it does on the CI emulator
      execSync(
        `"${adbPath()}" -s ${device.id} shell settings put secure show_ime_with_hard_keyboard 0`
      );
      // The searchable SelectionMenu takes typing; on a fresh emulator the
      // keyboard's first appearance otherwise opens Gboard's "Try out your
      // stylus" sheet over the app
      execSync(
        `"${adbPath()}" -s ${device.id} shell settings put secure stylus_handwriting_enabled 0`
      );
    }
    if (process.env.E2E_CLEAN_STATUS_BAR) {
      await cleanStatusBar();
    }
    await device.launchApp();
  });

  beforeEach(async () => {
    const appReady = () =>
      // Wait for app to fully load - look for a common element
      waitFor(element(by.text('BASICS')))
        .toBeVisible()
        .withTimeout(5000);
    // A failed flow can leave a UIKit context menu or sheet over the app,
    // which a reload keeps (see e2e/environment.js): start a new process
    const lastFlowFailed = (global as { __e2eFlowFailed?: boolean })
      .__e2eFlowFailed;
    (global as { __e2eFlowFailed?: boolean }).__e2eFlowFailed = false;
    try {
      if (lastFlowFailed) {
        throw new Error('the last flow failed');
      }
      await device.reloadReactNative();
      await appReady();
    } catch (error) {
      // The app lost its Detox connection (a freshly booted CI emulator can
      // restart adbd, dropping the adb reverse port) or a failed flow left it
      // stuck. Without a new process every later flow fails too.
      console.warn(`Relaunching the app after a failed reload: ${error}`);
      if (!isAndroid()) {
        // The CI runner has also shut the whole simulator down; boot it again
        // (a no-op when it is still up) and wait until it accepts the launch
        execSync(`xcrun simctl bootstatus ${device.id} -b`);
      }
      await device.launchApp({ newInstance: true });
      await appReady();
    }
  });

  // A flow that set the text size or the appearance and then failed or
  // timed out leaves it set (see setContentSize)
  afterEach(() => {
    resetContentSize();
    resetAppearance();
  });

  // The first flow runs on a simulator that is still cold, and CI's iOS
  // runner has taken 96 to 133 s for it, while its steps take about 27 s
  // locally (CI's log shows the app busy with layout and animations), so it
  // gets more than the 120 s default
  it('should test Date Picker functionality', async () => {
    // The demo titles the Android dialogs' negative button. On iOS the
    // picker presents in a popover, and the Cancel item of its own confirm
    // toolbar is the only control above the overlay. A tap aimed at the demo
    // behind it never lands: the app stops answering Detox, which waits on
    // that one tap until the test times out. The item takes its identifier
    // from the picker's testID (iOS 27 draws it as an ✕ glass button, in a
    // popover whose content Detox can find but not see: tapPopoverElement)
    const cancelControl = () =>
      isAndroid()
        ? element(by.text('Custom Cancel')).atIndex(0)
        : element(by.id('date-picker-cancel')).atIndex(0);

    // Opens the modal and waits for it, rather than for a fixed time
    const openModal = async () => {
      await element(by.id('picker-toggle-button')).tap();
      await waitForPopoverElement(cancelControl(), 10000);
    };

    const dismissModal = async () => {
      await tapPopoverElement(cancelControl());
      // The Open/Close button is hittable again only once the picker has gone
      await waitFor(element(by.id('picker-toggle-button')))
        .toBeVisible()
        .withTimeout(10000);
    };

    // The app opens on the Date Picker demo (beforeEach waits for it)

    // Enable DatePicker Tap
    await ensureModalMode(true);
    await expect(element(by.id('picker-toggle-field'))).toBeVisible();

    // Set mode to "Date"
    await selectMenuOption('mode-menu', 'Date');

    // Each platform has its own menu here. Asking for the other one's and
    // catching the failure costs a full matcher timeout on every run.
    if (isAndroid()) {
      await selectMenuOption('android-material-menu', 'M3');
      // The Material pickers open on their text fields
      await selectMenuOption('android-input-mode-menu', 'Text');
    } else {
      await selectMenuOption('ios-style-menu', 'Inline');
    }

    // Open the modal
    await openModal();

    if (isAndroid()) {
      await expect(
        element(
          by.type('com.google.android.material.textfield.TextInputEditText')
        ).atIndex(0)
      ).toBeVisible();
    } else {
      // The ✕ of iOS 27 still reads "Cancel"
      await expectLabel(cancelControl(), 'Cancel');
    }

    // Dismiss it
    await dismissModal();

    // Disable the modal mode
    await ensureModalMode(false);

    if (!isAndroid()) {
      await selectMenuOption('ios-style-menu', 'Wheels');
    }

    // Set mode to "Time"
    await selectMenuOption('mode-menu', 'Time');

    // Enable the modal mode
    await ensureModalMode(true);

    if (isAndroid()) {
      // A 24-hour clock: the keyboard entry has no AM/PM toggle
      await selectMenuOption('hour-format-menu', '24-hour');
    }

    // Open the modal
    await openModal();

    if (isAndroid()) {
      await expect(element(by.text('AM'))).not.toBeVisible();
    }

    // Dismiss it
    await dismissModal();

    if (isAndroid()) {
      // The Material range picker opens on its suggested range; saving it
      // reports both days
      await scrollToId('range-open-button');
      await element(by.id('range-open-button')).tap();
      await waitFor(element(by.text('Custom OK')))
        .toBeVisible()
        .withTimeout(10000);
      await element(by.text('Custom OK')).atIndex(0).tap();
      await waitFor(element(by.id('range-value')))
        .not.toHaveText('—')
        .withTimeout(8000);
    }
  }, 180000);

  // UIDatePicker's wheels-only modes (iOS), in a flow of their own to keep
  // the first flow short
  itOnIOS('should test Date Picker wheels', async () => {
    // The app opens on the Date Picker demo, embedded with the inline style
    // (beforeEach waits for it). Countdown from there (UIKit only has
    // countdown wheels), reporting the duration
    await selectMenuOption('mode-menu', 'Countdown');
    await pause(800);
    // Detox starts a downward drag near the bottom of the screen, in the
    // middle. On a 6.1–6.3" iPhone the countdown wheels are there, and they
    // take the drag, so the page doesn't move (#207). The drag starts in the
    // page's margin instead
    await scrollToId('date-picker', 'down', PAGE_MARGIN_START_X);
    // The wheels UIKit draws fill the height measured for the picker
    const measured = await heightOf('date-picker');
    const { frame: drawnFrame } = (await element(
      by.type('UIDatePicker').withAncestor(by.id('date-picker'))
    ).getAttributes()) as { frame: { height: number } };
    const drawn = drawnFrame.height;
    if (Math.abs(measured - drawn) > 1) {
      throw new Error(
        `date-picker is ${measured}pt tall, its countdown wheels ${drawn}pt`
      );
    }

    // A swiped wheel can leave a run loop block pending that Detox keeps
    // waiting on after the app has gone idle (the flow then stalled until
    // it timed out), so the wheel steps run unsynchronized and their checks
    // poll
    await device.disableSynchronization();
    try {
      await swipeWheelUntilSet('countdown-duration', 0.7);

      // Month and year wheels (iOS 17.4+), reporting the month picked
      await element(by.id('mode-menu')).tap();
      const yearAndMonth = element(
        by
          .text('Year & Month')
          .withAncestor(by.type('_UIContextMenuContainerView'))
      ).atIndex(0);
      await waitFor(yearAndMonth).toBeVisible().withTimeout(5000);
      await yearAndMonth.tap();
      await waitFor(element(by.id('year-month-value')))
        .toBeVisible()
        .withTimeout(5000);
      await pause(800);
      await swipeWheelUntilSet('year-month-value', 0.3);
      // The pending block belongs to the touch-tracking run loop mode; a
      // drag on the list runs that mode again and lets it go. On a tall
      // screen (iPad) the page fits and doesn't scroll; a short swipe still
      // drags it (it bounces)
      await element(by.id('demo-scroll'))
        .scroll(40, 'down', NaN, 0.15)
        .catch(() => element(by.id('demo-scroll')).scroll(40, 'up', NaN, 0.15))
        .catch(() =>
          element(by.id('demo-scroll')).swipe('up', 'slow', 0.05, 0.5, 0.15)
        );
      await pause(500);
    } finally {
      await device.enableSynchronization();
    }
  });

  // The compact style is the system date pill at UIKit's own height (about
  // 34pt, not stretched to 44), and it draws after a switch from inline
  itOnIOS('should test Date Picker compact style', async () => {
    // The app opens on the inline style (beforeEach waits for it)
    await selectMenuOption('ios-style-menu', 'Compact');
    await scrollToId('date-picker');
    // Visible only when the pill is inside the picker's bounds
    await waitFor(
      element(
        by
          .type('_UIDatePickerCompactDateLabel')
          .withAncestor(by.id('date-picker'))
      )
    )
      .toBeVisible()
      .withTimeout(5000);
    for (const id of ['date-picker', 'form-row-date-picker']) {
      const { frame } = (await element(by.id(id)).getAttributes()) as {
        frame: { height: number };
      };
      if (frame.height >= 44) {
        throw new Error(`${id} is ${frame.height}pt tall, expected the pill's`);
      }
    }
  });

  it('should test Selection Menu functionality', async () => {
    // Navigate to SelectionMenu tab
    await selectDemo('Selection Menu');

    // Verify we're on the SelectionMenu screen
    await expect(element(by.id('state-field-headless'))).toBeVisible();

    // Test opening the headless menu
    await element(by.id('state-field-headless')).tap();

    // Wait for the menu to appear and select California
    await waitFor(element(by.text('California')))
      .toBeVisible()
      .withTimeout(6000);
    await element(by.text('California')).atIndex(0).tap();

    // Verify selection was made (field should show "California"; the menu's
    // own row may still be fading out)
    await expectFieldText('state-field-headless', 'California');

    // Test clearing the selection
    await element(by.id('clear-state-button')).tap();

    // Verify selection was cleared
    await expect(element(by.text('None'))).toBeVisible();

    if (!isAndroid()) {
      // The headless menu is a system menu: a tap outside dismisses it and
      // onRequestClose sets the demo's state back to closed
      await element(by.id('menu-toggle-button')).tap();
      await waitFor(element(by.text('Alabama')))
        .toBeVisible()
        .withTimeout(6000);
      await tapOutsideMenu('Alabama');
      await waitForMenuClosed(() =>
        expect(
          element(by.text('closed').withAncestor(by.id('menu-toggle-field')))
        ).toBeVisible()
      );
    }

    // Options with icons and subtitles
    await scrollToId('notify-field');
    await element(by.id('notify-field')).tap();
    await waitFor(element(by.text('Email')))
      .toBeVisible()
      .withTimeout(6000);
    await element(by.text('Email')).atIndex(0).tap();
    await expectFieldText('notify-field', 'Email');
    await element(by.id('demo-scroll')).scrollTo('top');

    // Test embedded mode
    await element(by.id('embedded-switch')).tap();

    // In embedded mode, the embedded menu should exist (scroll to top first on Android)
    if (isAndroid()) {
      await element(
        by.type('com.facebook.react.views.scroll.ReactScrollView')
      ).scrollTo('top');
    }
    // iOS doesn't need explicit scroll - the element should be visible
    await waitFor(element(by.id('state-menu-embedded')))
      .toExist()
      .withTimeout(6000);

    // The testID is on the field: labeled by what it shows (the placeholder
    // until a state is picked), and a tap on it opens the menu
    await expectLabel('state-menu-embedded', 'Select a state');
    await element(by.id('state-menu-embedded')).tap();

    // Wait for the menu to appear and select Arizona (near top of list)
    await waitFor(element(by.text('Arizona')))
      .toBeVisible()
      .withTimeout(6000);
    await element(by.text('Arizona')).atIndex(0).tap();

    // The field's label follows the selection
    await expectLabel('state-menu-embedded', 'Arizona');

    // With an accessibilityLabel, the field is labeled by it, and the shown
    // option (Email, picked above) is its value
    await expectLabel('notify-menu-embedded', 'Notify');
    if (!isAndroid()) {
      await expect(element(by.id('notify-menu-embedded'))).toHaveValue('Email');
    }

    // Disabled: the field says so (VoiceOver "dimmed", TalkBack
    // "disabled"), and again once re-enabled
    await element(by.id('disabled-switch')).tap();
    await expectDisabled('state-menu-embedded');
    await expectDisabled('notify-menu-embedded');

    // Re-enable
    await element(by.id('disabled-switch')).tap();
    await expectDisabled('state-menu-embedded', false);

    // Toggle back to modal mode
    await element(by.id('embedded-switch')).tap();

    // Test that the headless menu still works
    await expect(element(by.id('state-field-headless'))).toBeVisible();
    await element(by.id('state-field-headless')).tap();

    // Wait for the menu to appear and select a visible state (Arkansas)
    await waitFor(element(by.text('Arkansas')))
      .toBeVisible()
      .withTimeout(6000);
    await element(by.text('Arkansas')).atIndex(0).tap();

    // Verify the selection
    await expectFieldText('state-field-headless', 'Arkansas');

    if (isAndroid()) {
      // The M3 exposed dropdown, searchable: typing filters the options
      await selectMenuOption('android-material-menu', 'M3');
      await element(by.id('embedded-switch')).tap();
      await element(by.id('searchable-switch')).tap();
      // The testID is on the dropdown's text field. Detox's toHaveLabel
      // reads an EditText's content description (accessibilityLabel), not
      // its text, so the value is checked with toHaveText
      const field = element(by.id('state-menu-embedded'));
      await waitFor(field).toBeVisible().withTimeout(6000);
      await waitFor(field).toHaveText('Arkansas').withTimeout(6000);
      await expectLabel('notify-menu-embedded', 'Notify');
      await expect(element(by.id('notify-menu-embedded'))).toHaveText('Email');
      await field.tap();
      // The keyboard comes up and the window resizes; let the list settle
      await pause(1000);
      await field.replaceText('new y');
      // The filtered list is re-laid out above the keyboard; Espresso doesn't
      // wait for that window
      await pause(1500);
      // The dropdown is a window without focus, which Espresso can't search,
      // so the one row left ("New York") is tapped through adb: it sits right
      // under the field, about half a field height down.
      const { frame } = (await field.getAttributes()) as {
        frame: { x: number; y: number; width: number; height: number };
      };
      const x = Math.round(frame.x + frame.width / 2);
      const y = Math.round(frame.y + frame.height * 1.55);
      execSync(`"${adbPath()}" -s ${device.id} shell input tap ${x} ${y}`);
      // The pick leaves the field and the keyboard goes down
      await pause(1500);
      await waitFor(field).toHaveText('New York').withTimeout(6000);

      // Text that matches nothing goes back to the selection on leaving
      await field.tap();
      await field.replaceText('zzz');
      await field.tapReturnKey();
      await pause(1500);
      await waitFor(field).toHaveText('New York').withTimeout(6000);
    }
  });

  // The embedded menu as a form field: the iOS rounded rect and the Material
  // dropdown, as wide and as tall as the text field above it, and taller
  // with minFieldHeight
  it('should test Selection Menu form field', async () => {
    await selectDemo('Selection Menu');
    await scrollToId('form-tall-switch');
    const city = await frameOf(by.id('form-city'));
    const state = await frameOf(by.id('form-state'));
    if (Math.round(state.width) !== Math.round(city.width)) {
      throw new Error(`Field widths ${city.width} and ${state.width}`);
    }
    // Both testIDs are on the field the user taps: the text input, the menu
    // button or the Material dropdown's text field
    if (Math.round(state.height) !== Math.round(city.height)) {
      throw new Error(`Field heights ${city.height} and ${state.height}`);
    }

    // Pick the first option through the field
    if (isAndroid()) {
      const field = element(by.id('form-state'));
      await field.tap();
      // Let the dropdown finish opening: a tap during its animation is lost
      await pause(1500);
      tapTextThroughAdb('Alabama');
      // Espresso's checks hold the main thread; let the pick land first
      await pause(1500);
      await waitFor(field).toHaveText('Alabama').withTimeout(6000);
    } else {
      await expectLabel('form-state', 'State');
      await element(by.id('form-state')).tap();
      const option = element(
        by.text('Alabama').withAncestor(by.type('_UIContextMenuContainerView'))
      ).atIndex(0);
      await waitFor(option).toBeVisible().withTimeout(5000);
      await option.tap();
      await expectLabel('form-state', 'Alabama');
    }

    await element(by.id('form-tall-switch')).tap();
    await pause(800);
    const tall = await frameOf(by.id('form-state'));
    if (tall.height <= state.height) {
      throw new Error(`minFieldHeight left the menu at ${tall.height}`);
    }
    if (!isAndroid() && Math.round(tall.height) !== 50) {
      throw new Error(`The taller iOS field is ${tall.height}pt, not 50`);
    }
  });

  // iOS: an embedded menu follows a text size change made while the demo is
  // open: at the largest size the placeholder no longer fits beside the row's
  // label and wraps onto a second line instead of being cut off.
  it('should test Selection Menu at large text sizes', async () => {
    if (isAndroid()) {
      return;
    }
    await selectDemo('Selection Menu');
    await element(by.id('embedded-switch')).tap();
    await pause(600);
    const contentSize = (size: string) =>
      execSync(`xcrun simctl ui ${device.id} content_size ${size}`);
    // The Notify menu shows a short value, on one line at every size
    const heights = async () => ({
      state: (await frameOf(by.id('state-menu-embedded'))).height,
      notify: (await frameOf(by.id('notify-menu-embedded'))).height,
    });
    const before = await heights();
    if (Math.abs(before.state - before.notify) > 1) {
      throw new Error(`One-line menus differ: ${JSON.stringify(before)}`);
    }
    let large: typeof before;
    try {
      contentSize('accessibility-extra-extra-extra-large');
      await pause(1500);
      large = await heights();
    } finally {
      contentSize('large');
    }
    if (
      large.notify < before.notify * 1.5 ||
      large.state < large.notify * 1.5
    ) {
      throw new Error(
        `At the largest text size ${JSON.stringify(large)}: the placeholder is cut off`
      );
    }
    await pause(1500);
    const after = await heights();
    if (JSON.stringify(after) !== JSON.stringify(before)) {
      throw new Error(
        `Back at the default size ${JSON.stringify(after)}, was ${JSON.stringify(before)}`
      );
    }
  });

  // The field around an embedded menu, as on TextField: the label, the
  // supporting text and the error message in its place, with the line's
  // testID; in an iOS FormSection the message goes under the card
  it('should test Selection Menu field text', async () => {
    await selectDemo('Selection Menu');
    await scrollToId('field-errors-switch');

    // The label: iOS draws it above the field and labels the field with it;
    // on Android it is the Material floating label, which TalkBack reads
    // as the field's hint
    if (isAndroid()) {
      await expectAndroidHint('field-ship-from', 'Ship from');
    } else {
      await expect(
        element(by.label('Ship from').and(by.type('UILabel')))
      ).toBeVisible();
      await expectLabel('field-ship-from', 'Ship from');
    }
    await expectText('field-ship-from-line', 'Where the package starts');
    await expectText('field-size-line', 'Boxes up to 20 lb');

    // A string error replaces the supporting text; `true` keeps it
    await element(by.id('field-errors-switch')).tap();
    await expectText('field-ship-from-line', 'Pick a state to ship from.');
    await expectText('field-size-line', 'Boxes up to 20 lb');
    await expect(element(by.id('field-ship-from-line'))).toBeVisible();

    // In a FormSection on iOS the message is listed under the card (its
    // testID is on the text there), and the row keeps its height
    await scrollToId('field-section-footer');
    await expectText('field-carrier-error', 'Choose a carrier.');
    if (!isAndroid()) {
      await expect(element(by.id('field-section-message-0'))).toHaveLabel(
        'Choose a carrier.'
      );
      await expectLabel('field-carrier', 'Carrier');
      // The Carrier row, with its message under the card, is as tall as the
      // Speed row without one
      const carrierRow = await heightOf('field-section-row-0');
      const speedRow = await heightOf('field-section-row-1');
      if (Math.abs(carrierRow - speedRow) > 0.5) {
        throw new Error(
          `The Carrier row is ${carrierRow} pt with its error under the card, the Speed row ${speedRow} pt`
        );
      }

      // A form picker row, as SwiftUI's in a Form: the placeholder in the
      // placeholder color, a chosen value in the secondary label color
      // (138 on white), as other rows' values; the chevron in the secondary
      // label color on both, nothing in the tint
      const tintedAndGray = async (
        id: string,
        image: PNG,
        pointsWide: number
      ) => {
        const { x, y, width, height } = await frameOf(by.id(id));
        const scale = image.width / pointsWide;
        let tinted = 0;
        let secondary = 0;
        let gray = 0;
        for (let py = Math.round(y * scale); py < (y + height) * scale; py++) {
          for (let px = Math.round(x * scale); px < (x + width) * scale; px++) {
            const i = (py * image.width + px) * 4;
            const [r, g, b] = [
              image.data[i]!,
              image.data[i + 1]!,
              image.data[i + 2]!,
            ];
            const neutral = Math.abs(r - g) < 8 && Math.abs(g - b) < 10;
            if (b > 200 && r < 120 && g > 80 && g < 190) tinted++;
            else if (neutral && r >= 128 && r <= 150) secondary++;
            else if (neutral && r > 180 && r < 225) gray++;
          }
        }
        return { tinted, secondary, gray };
      };
      {
        const image = await readScreenshot(
          await device.takeScreenshot('form-row-colors')
        );
        const row = await frameOf(by.id('field-section-row-0'));
        const pointsWide = row.x * 2 + row.width;
        const empty = await tintedAndGray('field-carrier', image, pointsWide);
        const chosen = await tintedAndGray('field-speed', image, pointsWide);
        if (
          empty.tinted > 5 ||
          chosen.tinted > 5 ||
          empty.gray < 100 ||
          empty.secondary < 10 ||
          chosen.secondary < 150 ||
          empty.secondary > chosen.secondary / 2
        ) {
          throw new Error(
            `Placeholder vs value colors: ${JSON.stringify({ empty, chosen })}`
          );
        }
      }

      // A native form picker row: the label at the leading edge, the value
      // and chevron (the menu button) at the trailing edge; at the largest
      // text size, the value under the label, indented
      const formRow = async () => ({
        row: await frameOf(by.id('field-section-row-1')),
        label: await frameOf(by.label('Speed').and(by.type('UILabel'))),
        value: await frameOf(by.id('field-speed')),
      });
      const rowAt = (size: string) => async () => {
        const { row, label, value } = await formRow();
        const rowEnd = row.x + row.width;
        const beside =
          label.x + label.width <= value.x &&
          Math.abs(label.y + label.height / 2 - (value.y + value.height / 2)) <
            2;
        const trailing = value.x + value.width > rowEnd - 24;
        const stacked =
          value.y >= label.y + label.height - 1 && value.x > label.x + 8;
        const ok = size === 'large' ? beside && trailing : stacked;
        if (!ok) {
          throw new Error(
            `Speed row at ${size}: ${JSON.stringify({ row, label, value })}`
          );
        }
      };
      await rowAt('large')();
      try {
        setContentSize('accessibility-extra-extra-extra-large');
        await pause(1500);
        await scrollToId('field-speed');
        await rowAt('accessibility')();
      } finally {
        resetContentSize();
      }
      await pause(1500);
      await scrollToId('field-section-footer');
      await rowAt('large')();
    }

    // Picking a value clears the error: the supporting text comes back
    await scrollToId('field-ship-from', 'up');
    if (isAndroid()) {
      await element(by.id('field-ship-from')).tap();
      // Let the dropdown finish opening: a tap during its animation is lost
      await pause(1500);
      tapTextThroughAdb('Alabama');
      await pause(1500);
    } else {
      await element(by.id('field-ship-from')).tap();
      const option = element(
        by.text('Alabama').withAncestor(by.type('_UIContextMenuContainerView'))
      ).atIndex(0);
      await waitFor(option).toBeVisible().withTimeout(5000);
      await option.tap();
    }
    await expectText('field-ship-from-line', 'Where the package starts');

    await scrollToId('field-errors-switch');
    await element(by.id('field-errors-switch')).tap();
    if (!isAndroid()) {
      await expect(element(by.id('field-section-message-0'))).not.toExist();
    }
  });

  it('should test Context Menu functionality', async () => {
    // Navigate to ContextMenu tab
    await selectDemo('Context Menu');

    // Verify we're on the ContextMenu screen
    await expect(element(by.text('Long-press me'))).toBeVisible();

    // Long-press the basic menu and check its actions
    await openMenuByLongPress('context-menu-basic', 'Copy');
    await expect(element(by.text('Paste'))).toBeVisible();
    await expect(element(by.text('Share'))).toBeVisible();

    if (isAndroid()) {
      // Select an action
      await element(by.text('Copy')).atIndex(0).tap();

      // Verify the action was recorded
      await waitFor(element(by.text('Copy (copy)')))
        .toBeVisible()
        .withTimeout(6000);
    } else {
      // Tapping the preview (on by default) fires onPreviewPress
      await element(
        by.label('Preview').withAncestor(by.type('_UIContextMenuContainerView'))
      )
        .atIndex(0)
        .tap();
      await expectFieldText('last-action-field', 'Preview pressed');
    }

    // Test context menu with submenu
    await openMenuByLongPress('context-menu-submenu', 'Edit');

    // On iOS, tap Edit to see submenu; on Android submenus work differently
    if (!isAndroid()) {
      await element(by.text('Edit')).tap();
      await waitFor(element(by.text('Cut')))
        .toBeVisible()
        .withTimeout(6000);
      await element(by.text('Cut')).tap();
    } else {
      // On Android, just select the Share action instead
      await element(by.text('Share')).atIndex(0).tap();
    }
    await pause(500);

    // Test destructive actions
    await openMenuByLongPress('context-menu-destructive', 'Delete Forever');

    // Dismiss the menu by tapping outside or selecting an action
    await element(by.text('Archive')).atIndex(0).tap();

    // Verify the action was recorded
    await waitFor(element(by.text('Archive (archive)')))
      .toBeVisible()
      .withTimeout(6000);

    // Test tap mode
    await element(by.id('context-menu-tap')).tap();

    // Wait for menu to appear; its actions carry test IDs
    await waitFor(element(by.id('menu-copy')))
      .toBeVisible()
      .withTimeout(6000);

    // Select an action by its test ID
    await element(by.id('menu-paste')).tap();

    // Verify the action was recorded
    await waitFor(element(by.text('Paste (paste)')))
      .toBeVisible()
      .withTimeout(6000);

    // Opened from JS: a button outside the menu sets `visible`
    await scrollToId('programmatic-toggle-button');
    await element(by.id('programmatic-toggle-button')).tap();
    await waitFor(element(by.id('menu-share')))
      .toBeVisible()
      .withTimeout(6000);
    await element(by.id('menu-share')).tap();
    // onMenuClose set it back; the Last Action field is scrolled away
    await waitForMenuClosed(() =>
      expect(element(by.id('programmatic-state'))).toHaveText('Menu Closed')
    );
    await waitFor(element(by.text('Share (share)')))
      .toExist()
      .withTimeout(6000);
  });

  // The rest of the Context Menu demo. Split from the flow above, which ran
  // 63 to 131 s on CI's iOS runner against the 120 s limit; that flow is the
  // one the README GIF is cut from
  it('should test Context Menu card, disabled state and sections', async () => {
    await selectDemo('Context Menu');

    // trigger 'none': the card's own buttons keep working, and Choose opens
    // the menu around the card
    await scrollToId('upload-remove');
    await element(by.id('upload-choose')).tap();
    await waitFor(element(by.id('source-document')))
      .toBeVisible()
      .withTimeout(6000);
    await expectLabel('source-document', 'Document');
    await element(by.id('source-document')).tap();
    await expectText('upload-file', 'Report.pdf');
    await element(by.id('upload-remove')).tap();
    await expectText('upload-file', 'No file');
    await scrollToId('disabled-switch', 'up');

    // Test disabled state
    await element(by.id('disabled-switch')).tap();
    await pause(300);

    // Long-press should not open menu when disabled
    // (We can't easily verify the menu doesn't open, but we ensure no crash)
    await element(by.id('context-menu-basic')).longPress();
    await pause(500);

    // Re-enable
    await element(by.id('disabled-switch')).tap();

    // Test iOS preview toggle (iOS only)
    if (!isAndroid()) {
      await element(by.id('preview-switch')).tap();

      // Long-press with preview enabled
      await openMenuByLongPress('context-menu-basic', 'Copy');

      // Dismiss
      await element(by.text('Share')).atIndex(0).tap();
    }

    // Inline sections, an image-asset icon (Remind Me) and a submenu inside a
    await scrollToId('context-menu-sections', 'down', PAGE_MARGIN_START_X);
    // section; the submenu and its action are tapped by test ID
    await openMenuByLongPress('context-menu-sections', 'Remind Me');
    await element(by.id('menu-send')).tap();
    await waitFor(element(by.id('menu-send-mail')))
      .toBeVisible()
      .withTimeout(6000);
    await element(by.id('menu-send-mail')).tap();
    await expectFieldText('last-action-field', 'Mail (send-mail)');

    // A stepper that keeps the menu open on iOS; Android closes it per press
    await scrollToId('context-menu-stepper', 'down', PAGE_MARGIN_START_X);
    await element(by.id('context-menu-stepper')).tap();
    await waitFor(element(by.text('Increase')))
      .toBeVisible()
      .withTimeout(6000);
    await element(by.text('Increase')).atIndex(0).tap();
    await expectText('stepper-value', 'Qty 2');
    if (!isAndroid()) {
      // Still open, and the section header shows the new value. While UIKit
      // updates the open menu in place, the header can briefly exist twice.
      await waitFor(element(by.text('Quantity: 2')).atIndex(0))
        .toBeVisible()
        .withTimeout(6000);
      await tapOutsideMenu('Increase');
    }
  });

  it('should test Context Menu inner buttons', async () => {
    await selectDemo('Context Menu');

    // Long-press mode: a tap on the inner button goes to the button alone
    await scrollToId('context-menu-inner', 'down', PAGE_MARGIN_START_X);
    await element(by.id('inner-like')).tap();
    await expectText('inner-likes', 'Likes 1');
    await pause(500);
    await expect(element(by.id('menu-copy'))).not.toExist();

    // A long press on the same button opens the menu, and the press it
    // started is cancelled rather than counted when the finger lifts
    await openMenuByLongPress('inner-like', 'Paste');
    await element(by.id('menu-share')).tap();
    // The Last Action field is scrolled away
    await waitFor(element(by.text('Share (share)')))
      .toExist()
      .withTimeout(6000);
    await expectText('inner-likes', 'Likes 1');

    // Tap mode: a tap on an inner button goes to the button, not the menu,
    // for a JS Pressable (Save) and a native Button (Pin) alike
    await scrollToId('context-menu-tap-inner', 'down', PAGE_MARGIN_START_X);
    await element(by.id('tap-inner-save')).tap();
    await expectText('tap-inner-count', 'Saved 1 · Pinned 0');
    await element(by.id('tap-inner-pin')).tap();
    await expectText('tap-inner-count', 'Saved 1 · Pinned 1');
    await pause(500);
    await expect(element(by.id('menu-copy'))).not.toExist();

    // A tap elsewhere on the card opens the menu
    await element(by.id('tap-inner-count')).tap();
    await waitFor(element(by.id('menu-copy')))
      .toBeVisible()
      .withTimeout(6000);
    await element(by.id('menu-copy')).tap();
    await waitFor(element(by.text('Copy (copy)')))
      .toExist()
      .withTimeout(6000);
    await expectText('tap-inner-count', 'Saved 1 · Pinned 1');
  });

  // A section of side-by-side quick actions (preferredElementSize 'medium')
  // and one of icon-only actions ('small'), picked by their test IDs. Android
  // lists the same actions one per row.
  it('should test Context Menu quick actions row', async () => {
    await selectDemo('Context Menu');
    await scrollToId('context-menu-channel', 'down', PAGE_MARGIN_START_X);
    await element(by.id('context-menu-channel')).tap();
    await waitFor(element(by.id('menu-channel-add')))
      .toBeVisible()
      .withTimeout(6000);
    await element(by.id('menu-channel-add')).tap();
    await expectFieldText('last-action-field', 'Add (channel-add)');
    await waitForMenuClosed(() =>
      expect(element(by.id('menu-channel-add'))).not.toBeVisible()
    );

    await element(by.id('context-menu-channel')).tap();
    await waitFor(element(by.id('menu-channel-copy-link')))
      .toBeVisible()
      .withTimeout(6000);
    await element(by.id('menu-channel-copy-link')).tap();
    await expectFieldText('last-action-field', 'Copy Link (channel-copy-link)');
  });

  it('should test Action Sheet functionality', async () => {
    await selectDemo('Action Sheet');
    await expect(element(by.id('actionsheet-open'))).toBeVisible();

    // Pick a source, found by its testID with its label
    await openSheet();
    await expectLabel(sheetAction('source-document'), 'Document');
    await tapSheetAction('source-document');
    await expectText('actionsheet-last-event', 'select: document');
    await expectText('actionsheet-file', 'Contract.pdf');
    await waitForSheetToClose();

    // With a file, the destructive Remove File shows
    await openSheet();
    await tapSheetAction('source-remove');
    await expectText('actionsheet-last-event', 'select: remove');
    await expectText('actionsheet-file', 'No file');
    await waitForSheetToClose();

    // Dismissed without a pick: onCancel
    await openSheet();
    await cancelSheet();
    await expectText('actionsheet-last-event', 'cancel');
    await waitForSheetToClose();

    // A disabled action can't be picked: the sheet stays up (a pick closes
    // it; on Android the page behind the dialog isn't readable meanwhile)
    await element(by.id('actionsheet-camera-switch')).tap();
    await openSheet();
    await expectDisabled('source-camera');
    await tapSheetAction('source-camera');
    await pause(800);
    await expectPopoverElement(sheetAction('source-library'));
    await tapSheetAction('source-library');
    await expectText('actionsheet-last-event', 'select: library');
    await waitForSheetToClose();
    await element(by.id('actionsheet-camera-switch')).tap();

    // The app closes the open sheet (visible = false), then unmounts it:
    // it goes without a callback, and opens again afterwards
    for (const [mode, event] of [
      ['close', 'closed by the app'],
      ['unmount', 'unmounted by the app'],
    ] as const) {
      await element(by.id(`actionsheet-timer-${mode}`)).tap();
      // Not openSheet(): the app takes the sheet away 2 s after it opens, and
      // on a loaded CI runner the tap alone has taken that long
      await element(by.id('actionsheet-open')).tap();
      await expectText('actionsheet-last-event', event);
      await waitForSheetToClose();
    }
    await element(by.id('actionsheet-timer-off')).tap();
    await openSheet();
    await tapSheetAction('source-document');
    await expectText('actionsheet-last-event', 'select: document');
    await waitForSheetToClose();

    if (!isAndroid()) {
      // Without children there is nothing to point at: the iPhone sheet has
      // its Cancel row, and the iPad shows a popover without an arrow
      await element(by.id('actionsheet-anchored-switch')).tap();
      await openSheet();
      await cancelSheet();
      await expectText('actionsheet-last-event', 'cancel');
      await waitForSheetToClose();
      await element(by.id('actionsheet-anchored-switch')).tap();
    }
  });

  it('should test Action Sheet updates while presented', async () => {
    await selectDemo('Action Sheet');
    await expect(element(by.id('actionsheet-open'))).toBeVisible();

    // The camera is unavailable when the sheet opens; 2 s later the app
    // makes it available and drops the title and message. The open sheet
    // shows both: the header goes, and Take Photo can be picked
    await element(by.id('actionsheet-camera-switch')).tap();
    await element(by.id('actionsheet-timer-update')).tap();
    await openSheet();
    await waitFor(element(by.text('Choose where the file comes from')))
      .not.toExist()
      .withTimeout(6000);
    await tapSheetAction('source-camera');
    await expectText('actionsheet-last-event', 'select: camera');
    await waitForSheetToClose();

    // And back: the header returns, and the camera is unavailable again
    await openSheet();
    await waitFor(element(by.text('Choose where the file comes from')))
      .toExist()
      .withTimeout(6000);
    await tapSheetAction('source-camera');
    await pause(800);
    await expectPopoverElement(sheetAction('source-library'));
    await cancelSheet();
    await expectText('actionsheet-last-event', 'cancel');
    await waitForSheetToClose();
  });

  it('should test Popover functionality', async () => {
    await selectDemo('Popover');
    await expect(element(by.id('popover-open'))).toBeVisible();

    // Taps inside the popover reach its React content
    await openPopover();
    await expectText('popover-panel-unread', '6 unread');
    await tapPopoverElement(element(by.id('popover-item-build')));
    await expectText('popover-panel-unread', '5 unread');

    // The list scrolls in the room the popover has, and a TextField inside
    // takes text. (Detox can't act under iOS 27 glass beyond taps.)
    const typed = isAndroid() || detoxSeesUnderGlass();
    if (typed) {
      if (isAndroid()) {
        // A swipe: Detox's scrollTo injects at the list's place in its
        // window, which in a popup isn't its place on screen
        await element(by.id('popover-list')).swipe('up', 'fast', 0.8);
      } else {
        await element(by.id('popover-list')).scrollTo('bottom');
      }
      await element(by.id('popover-item-invite')).tap();
      await expectText('popover-panel-unread', '4 unread');
      await typeInto('popover-note', 'Hello');
      if (!isAndroid()) {
        await inputOf('popover-note').tapReturnKey();
        await pause(500);
      }
    }

    // A tap outside dismisses it: onDismiss, and the content unmounts
    await dismissByTappingOutside();
    await expectText('popover-last-event', 'dismiss');
    await expectText('popover-dismiss-count', '1');
    await expectText('popover-unread', typed ? '4 unread' : '5 unread');
    if (typed && !isAndroid()) {
      await expectText('popover-saved-note', 'Hello');
    }

    // Closed by the app (its Done button sets visible to false): no
    // onDismiss
    await openPopover();
    await tapPopoverElement(element(by.id('popover-done')));
    await waitForPopoverToClose();
    await expectText('popover-last-event', 'done');
    await expectText('popover-dismiss-count', '1');
  });

  // Split from the flow above, which ran at the 120 s limit on CI. Its tap
  // outside an iPhone popover goes through XCUITest, whose first tap of a
  // shard waits for the runner to start: about a minute a tap on a CI
  // runner, and the tap may be tried twice. Hence the longer limit
  it('should test Popover in compact width and closed by the app', async () => {
    await selectDemo('Popover');
    await expect(element(by.id('popover-open'))).toBeVisible();

    // Kept a popover in compact width too (adaptiveStyle 'popover'): still
    // a popover pointing at the bell, and the same taps work
    await element(by.id('popover-keep-switch')).tap();
    await openPopover();
    await tapPopoverElement(element(by.id('popover-item-review')));
    await expectText('popover-panel-unread', '5 unread');
    await dismissByTappingOutside();
    await expectText('popover-last-event', 'dismiss');
    await expectText('popover-dismiss-count', '1');
    await element(by.id('popover-keep-switch')).tap();

    // The app closes the open popover (visible = false), then unmounts it:
    // it goes without onDismiss, and opens again afterwards
    for (const [mode, event] of [
      ['close', 'closed by the app'],
      ['unmount', 'unmounted by the app'],
    ] as const) {
      await element(by.id(`popover-timer-${mode}`)).tap();
      await element(by.id('popover-open')).tap();
      await expectText('popover-last-event', event);
      await waitForPopoverToClose();
    }
    await element(by.id('popover-timer-off')).tap();
    await openPopover();
    await tapPopoverElement(element(by.id('popover-done')));
    await waitForPopoverToClose();
    await expectText('popover-last-event', 'done');
    await expectText('popover-dismiss-count', '1');
  }, 240000);

  it('should test Dialog functionality', async () => {
    await selectDemo('Dialog');
    await expect(element(by.id('dialog-open-confirm'))).toBeVisible();

    // Delete (destructive, preferred), then the next dialog opens from
    // onDismiss; every event in order
    await openDialog('confirm', 'dialog-delete');
    await expectLabel(dialogAction('dialog-delete'), 'Delete');
    await dialogAction('dialog-delete').tap();
    await waitFor(dialogAction('dialog-ok')).toBeVisible().withTimeout(6000);
    await dialogAction('dialog-ok').tap();
    await waitForDialogToClose('dialog-ok');
    await expectText(
      'dialog-events',
      'show, select: delete, dismiss, show, select: ok, dismiss'
    );

    // The cancel action: onCancel, then onDismiss
    await openDialog('confirm', 'dialog-cancel');
    await dialogAction('dialog-cancel').tap();
    await waitForDialogToClose('dialog-cancel');
    await expectText('dialog-events', 'show, cancel, dismiss');

    // Five actions (stacked on Android): pick one, then cancel
    await openDialog('share', 'dialog-share-copy');
    await dialogAction('dialog-share-copy').tap();
    await waitForDialogToClose('dialog-share-copy');
    await expectText('dialog-events', 'show, select: copy, dismiss');
    await openDialog('share', 'dialog-share-cancel');
    await dialogAction('dialog-share-cancel').tap();
    await waitForDialogToClose('dialog-share-cancel');
    await expectText('dialog-events', 'show, cancel, dismiss');

    // A disabled action can't be picked: the dialog stays up (a pick closes
    // it; on Android the page behind the dialog isn't readable meanwhile)
    await openDialog('save', 'dialog-save');
    await expectDisabled('dialog-save');
    await dialogAction('dialog-save').tap();
    await pause(800);
    await expect(dialogAction('dialog-discard')).toBeVisible();
    await dialogAction('dialog-discard').tap();
    await waitForDialogToClose('dialog-discard');
    await expectText('dialog-events', 'show, select: discard, dismiss');
  });

  it('should test Dialog updates while presented', async () => {
    await selectDemo('Dialog');
    await expect(element(by.id('dialog-open-live'))).toBeVisible();

    // A second after it opens, the dialog gets a message and Install turns
    // enabled under a new testID (on Android a new dialog takes the place
    // of the first, which had no message). It still reports one show and
    // one dismiss
    await openDialog('live', 'dialog-live-cancel');
    await waitFor(dialogAction('dialog-live-install'))
      .toBeVisible()
      .withTimeout(6000);
    await expect(
      element(by.text('Version 2.0 is ready to install.')).atIndex(0)
    ).toBeVisible();
    await dialogAction('dialog-live-install').tap();
    await waitForDialogToClose('dialog-live-install');
    await expectText('dialog-events', 'show, select: install, dismiss');

    // The updated dialog still cancels (Android: the back button too)
    await openDialog('live', 'dialog-live-cancel');
    await waitFor(dialogAction('dialog-live-install'))
      .toBeVisible()
      .withTimeout(6000);
    if (isAndroid()) {
      await device.pressBack();
    } else {
      await dialogAction('dialog-live-cancel').tap();
    }
    await waitForDialogToClose('dialog-live-cancel');
    await expectText('dialog-events', 'show, cancel, dismiss');
  });

  it('should test Dialog dismissal', async () => {
    await selectDemo('Dialog');
    await expect(element(by.id('dialog-open-confirm'))).toBeVisible();

    if (isAndroid()) {
      // Back cancels a dismissable dialog
      await openDialog('confirm', 'dialog-cancel');
      await device.pressBack();
      await waitForDialogToClose('dialog-cancel');
      await expectText('dialog-events', 'show, cancel, dismiss');
    }

    // dismissable={false}: back does nothing (an iOS alert never closes on
    // a tap outside either); only its button closes it
    await openDialog('update', 'dialog-update');
    if (isAndroid()) {
      await device.pressBack();
      await pause(800);
      await expect(dialogAction('dialog-update')).toBeVisible();
    }
    await dialogAction('dialog-update').tap();
    await waitForDialogToClose('dialog-update');
    await expectText('dialog-events', 'show, select: update, dismiss');

    // A second dialog asked for while one is up doesn't show:
    // onPresentFailed('busy')
    await openDialog('two', 'dialog-cancel');
    await pause(1500);
    await expect(dialogAction('dialog-cancel')).toBeVisible();
    await dialogAction('dialog-cancel').tap();
    await waitForDialogToClose('dialog-cancel');
    await expectText('dialog-failure', 'busy');
    await expectText('dialog-events', 'show, cancel, dismiss');
    await expect(element(by.id('dialog-second-ok'))).not.toExist();

    // The app closes the open dialog (visible = false): only onDismiss.
    // Then it unmounts it, which reports nothing. Not openDialog(): the app
    // takes the dialog away 2 s after it opens, and on a loaded CI runner it
    // has come and gone before a wait for it saw it
    await element(by.id('dialog-timer-close')).tap();
    await element(by.id('dialog-open-confirm')).tap();
    await expectText('dialog-events', 'show, closed by the app, dismiss');
    await waitForDialogToClose('dialog-cancel');
    await element(by.id('dialog-timer-unmount')).tap();
    await element(by.id('dialog-open-confirm')).tap();
    await expectText('dialog-events', 'show, unmounted by the app');
    await waitForDialogToClose('dialog-cancel');
    await element(by.id('dialog-timer-off')).tap();

    // And it opens again afterwards
    await openDialog('confirm', 'dialog-delete');
    await dialogAction('dialog-delete').tap();
    await waitFor(dialogAction('dialog-ok')).toBeVisible().withTimeout(6000);
    await dialogAction('dialog-ok').tap();
    await waitForDialogToClose('dialog-ok');
  });

  it('should test Segmented Control functionality', async () => {
    // Navigate to SegmentedControl tab
    await selectDemo('Segmented Control');

    // Verify we're on the SegmentedControl demo
    await expect(element(by.id('segment-basic'))).toBeVisible();
    await expectLabel('segment-week', 'Week');

    // Cycle through the basic segments
    // Cycle 1: Day -> Week -> Month -> Year
    await element(by.text('Week')).atIndex(0).tap();
    await pause(350);

    await element(by.text('Month')).atIndex(0).tap();
    await pause(350);

    await element(by.text('Year')).atIndex(0).tap();
    await pause(350);

    // Cycle 2: Year -> Day -> Month -> Week
    await element(by.text('Day')).atIndex(0).tap();
    await pause(350);

    await element(by.text('Month')).atIndex(0).tap();
    await pause(350);

    await element(by.text('Week')).atIndex(0).tap();
    await pause(350);

    // A segment's own testID
    await element(by.id('segment-month')).tap();
    await expectText('segment-basic-value', 'month');
    await element(by.id('segment-week')).tap();
    await expectText('segment-basic-value', 'week');

    // Icons: the same segments render SF Symbols, drawables, and a shared PNG
    await scrollToId('segment-icons', 'down', PAGE_MARGIN_START_X);
    await tapSegment('Grid');
    await pause(400);
    await expect(element(by.id('segment-icons-value'))).toHaveText('grid');

    await tapSegment('Alerts');
    await pause(400);
    await expect(element(by.id('segment-icons-value'))).toHaveText('alerts');

    // Label visibility: labels only, icons only, then platform default
    await element(by.text('Labeled')).atIndex(0).tap();
    await pause(600);

    await tapSegment('List');
    await pause(400);
    await expect(element(by.id('segment-icons-value'))).toHaveText('list');

    await element(by.text('Icon only')).atIndex(0).tap();
    await pause(600);

    await tapSegment('Grid');
    await pause(400);
    await expect(element(by.id('segment-icons-value'))).toHaveText('grid');

    await element(by.text('Auto')).atIndex(0).tap();
    await pause(600);

    // Badges: bump the unread count, switch mailboxes, then clear it
    await scrollToId('segment-badges', 'down', PAGE_MARGIN_START_X);
    await element(by.id('badge-increment')).tap();
    await pause(400);
    await element(by.id('badge-increment')).tap();
    await pause(400);

    await element(by.text('Sent')).atIndex(0).tap();
    await pause(400);

    await element(by.text('Drafts')).atIndex(0).tap();
    await pause(400);

    await element(by.id('badge-clear')).tap();
    await pause(500);

    await element(by.text('Inbox')).atIndex(0).tap();
    await pause(400);

    // Styling: custom colors and font, then back to the platform defaults
    await scrollToId('segment-styled', 'down', PAGE_MARGIN_START_X);
    await element(by.text('High')).atIndex(0).tap();
    await pause(400);

    await element(by.text('Low')).atIndex(0).tap();
    await pause(400);

    await element(by.id('styled-switch')).tap();
    await pause(500);

    await element(by.text('Medium')).atIndex(0).tap();
    await pause(400);

    await element(by.id('styled-switch')).tap();
    await pause(500);

    // Test disabled state - toggle on and off
    await scrollToId('disabled-switch', 'down', PAGE_MARGIN_START_X);
    await element(by.id('disabled-switch')).tap();
    await pause(600);
    // A disabled segment. On iOS the segment's accessibility element is
    // the UISegment around the view with the testID (its title label)
    await expectDisabled(
      isAndroid()
        ? by.id('segment-disabled')
        : by.type('UISegment').withDescendant(by.id('segment-disabled'))
    );

    await element(by.id('disabled-switch')).tap();
    await pause(400);

    if (isAndroid()) {
      // Allow clearing the selection, then tap the selected segment to clear it
      await scrollToId(
        'selection-required-switch',
        'down',
        PAGE_MARGIN_START_X
      );
      await element(by.id('selection-required-switch')).tap();
      await pause(400);

      await scrollToId('segment-basic', 'up', PAGE_MARGIN_START_X);
      await element(by.text('Week')).atIndex(0).tap();
      await pause(400);
      await expect(element(by.id('segment-basic-value'))).toHaveText('(none)');

      await element(by.text('Day')).atIndex(0).tap();
      await pause(400);
      await expect(element(by.id('segment-basic-value'))).toHaveText('day');

      // Restore the default (selection required) and confirm a tap no longer clears
      await scrollToId(
        'selection-required-switch',
        'down',
        PAGE_MARGIN_START_X
      );
      await element(by.id('selection-required-switch')).tap();
      await pause(400);

      await scrollToId('segment-basic', 'up', PAGE_MARGIN_START_X);
      await element(by.text('Day')).atIndex(0).tap();
      await pause(400);
      await expect(element(by.id('segment-basic-value'))).toHaveText('day');

      // Classic Material 3 segmented buttons, then back to Expressive
      await scrollToId('expressive-switch', 'down', PAGE_MARGIN_START_X);
      await element(by.id('expressive-switch')).tap();
      await pause(400);
      await scrollToId('segment-basic', 'up', PAGE_MARGIN_START_X);
      await element(by.text('Month')).atIndex(0).tap();
      await pause(900);
      await scrollToId('expressive-switch', 'down', PAGE_MARGIN_START_X);
      await element(by.id('expressive-switch')).tap();
      await pause(400);
      await scrollToId('segment-basic', 'up', PAGE_MARGIN_START_X);
      await element(by.text('Week')).atIndex(0).tap();
      await pause(600);
    } else {
      // Final cycle: Week -> Year -> Day, back at the top of the page
      await scrollToId('segment-basic', 'up', PAGE_MARGIN_START_X);
      await element(by.text('Year')).atIndex(0).tap();
      await pause(300);

      await element(by.text('Day')).atIndex(0).tap();
      await pause(300);
    }
  });

  // The control's own height (UIKit's, not stretched to 44pt on iOS),
  // minHeight, and on iOS the 44pt touch target around a shorter control
  it('should test Segmented Control height', async () => {
    await selectDemo('Segmented Control');
    await scrollToId('segment-sized-value', 'down', PAGE_MARGIN_START_X);
    const own = await frameOf(by.id('segment-sized'));
    const tall = await frameOf(by.id('segment-sized-tall'));
    if (tall.height <= own.height) {
      throw new Error(`minHeight 44 left the control at ${tall.height}`);
    }
    if (!isAndroid()) {
      if (Math.round(own.height) >= 44 || Math.round(tall.height) !== 44) {
        throw new Error(
          `Heights ${own.height} and ${tall.height}, not ~32 and 44`
        );
      }
      // A tap 4pt above the control, inside its 44pt touch target, selects
      // the segment under it. Detox only taps inside an element, so the tap
      // goes to the row around the control.
      const row = await frameOf(by.id('segment-sized-row'));
      await element(by.id('segment-sized-row')).tap({
        x: own.x - row.x + own.width * 0.85,
        y: own.y - row.y - 4,
      });
      await expectText('segment-sized-value', 'high');
    }
    // The Styling section has a Medium segment too
    const medium = by.label('Medium').withAncestor(by.id('segment-sized-tall'));
    await (
      isAndroid()
        ? element(medium)
        : element(by.type('UIView').withAncestor(medium)).atIndex(0)
    ).tap();
    await expectText('segment-sized-value', 'medium');
  });

  // #194: in a row the control is as wide as its segments, so the field
  // beside it gets the rest; a control stretched by its column still fills it
  it('should test Segmented Control width in a row', async () => {
    await selectDemo('Segmented Control');
    await scrollToId('segment-unit-value', 'down', PAGE_MARGIN_START_X);
    const row = await frameOf(by.id('segment-unit-row'));
    const field = await frameOf(by.id('segment-unit-amount'));
    const control = await frameOf(by.id('segment-unit'));
    // Its own width: Android's buttons have Material's 88dp minimum each,
    // so two segments take a bit under half a phone-width row
    if (control.width > row.width * 0.6 || control.width < 60) {
      throw new Error(
        `Two-segment control ${control.width} wide in a ${row.width} row`
      );
    }
    // The field gets the rest, beside the control and not under it
    if (field.width < row.width / 3 || field.x + field.width > control.x) {
      throw new Error(
        `Field at x ${field.x}, ${field.width} wide, beside the control at x ${control.x}`
      );
    }
    await element(by.id('segment-unit-percent')).tap();
    await expectText('segment-unit-value', 'percent');

    // A column stretches the control across its row, inside the row's equal
    // padding (frames are pt on iOS, px on Android)
    await scrollToId('segment-sized-value', 'up', PAGE_MARGIN_START_X);
    const sizedRow = await frameOf(by.id('segment-sized-row'));
    const sized = await frameOf(by.id('segment-sized'));
    const leading = sized.x - sizedRow.x;
    const trailing = sizedRow.x + sizedRow.width - (sized.x + sized.width);
    if (
      sized.width < sizedRow.width * 0.9 ||
      Math.abs(leading - trailing) > 2
    ) {
      throw new Error(
        `Stretched control ${sized.width} wide in a ${sizedRow.width} row`
      );
    }
  });

  it('should test Tab Bar functionality', async () => {
    await selectDemo('Tab Bar');
    await expect(element(by.id('tab-bar'))).toBeVisible();
    await pause(600);
    await expectLabel('tab-home', 'Home');

    // Tabs by their testID; the Inbox badge clears once it is opened. Search
    // is the search tab (iOS 26: its own circle at the end of the bar)
    await element(by.id('tab-search')).tap();
    await expectText('tab-bar-value', 'search');
    await pause(500);
    await element(by.id('tab-inbox')).tap();
    await expectText('tab-bar-value', 'inbox');
    await pause(500);

    // Pressing the selected tab again is a reselect
    await element(by.id('tab-inbox')).tap();
    await expectText('tab-bar-last-event', 'reselect: inbox');
    await pause(400);
    await element(by.id('tab-profile')).tap();
    await expectText('tab-bar-value', 'profile');
    await pause(500);

    // The floating bar shares the selection
    await element(by.id('tab-home-floating')).tap();
    await expectText('tab-bar-value', 'home');
    await pause(600);

    // Minimize on scroll: scrolling the feed down minimizes the bar over it
    // (iOS 26: the system minimized bar; Android: the bar slides away), and
    // scrolling back up restores it
    if (isAndroid()) {
      // The feed from its top: the scroll down hides the bar, and the scroll
      // back up stops short of the top, so none of it moves the page
      await androidTabBarFeedAtTop('tab-feed', 'Post 1', ['tab-feed']);
      await element(by.id('tab-feed')).scroll(300, 'down', NaN, 0.5);
      // Slid away. (iOS 26 keeps the expanded buttons in its hierarchy while
      // minimized, and iOS before 26 has no minimized bar.)
      await waitFor(element(by.id('tab-search-minimize')))
        .not.toBeVisible()
        .withTimeout(5000);
      await element(by.id('tab-feed')).scroll(150, 'up', NaN, 0.5);
      await waitFor(element(by.id('tab-search-minimize')))
        .toBeVisible()
        .withTimeout(5000);
    } else {
      await scrollToId('tab-feed');
      await swipeTabBarDemo('down', 0.15);
      await pause(400);
      await element(by.id('tab-feed')).scroll(300, 'down', NaN, 0.5);
      await pause(1200);
      // Back up with a flick: the iPad's bar stays minimized through a slow
      // scroll back, all the way to the feed's top
      await element(by.id('tab-feed')).swipe('down', 'fast', 0.4, 0.5, 0.3);
      await pause(1200);
    }
    await element(by.id('tab-search-minimize')).tap();
    await expectText('tab-bar-value', 'search');
    await pause(600);

    // Accessory: a mini player on a bar with a system item and the search
    // tab. iOS 26 hosts it as the bar's bottom accessory, which moves inline
    // beside the minimized bar; elsewhere it's a row above the bar
    if (isAndroid()) {
      // The whole section, the feed at its top with the bar and player showing
      await androidTabBarFeedAtTop('tab-player-feed', 'Track 1', [
        'tab-player-feed',
        'tab-accessory-env',
      ]);
    } else {
      await swipeTabBarDemoTo('tab-accessory-env');
      // The page may still be springing back from its end, where a tap only
      // stops it
      await pause(1500);
    }
    await waitFor(element(by.id('tab-accessory-play')))
      .toBeVisible()
      .withTimeout(5000);
    await element(by.id('tab-accessory-play')).tap();
    await expectText('tab-accessory-state', 'playing, track 1');
    await pause(400);
    await element(by.id('tab-player-favorites')).tap();
    await expectText('tab-player-value', 'favorites');
    await pause(400);
    await element(by.id('tab-player-search')).tap();
    await expectText('tab-player-value', 'search');
    await pause(400);
    // Hosted (iOS 26), the content sits in the bar's own accessory view
    let hosted = false;
    if (!isAndroid()) {
      try {
        await expect(
          element(by.id('tab-accessory').withAncestor(by.id('tab-bar-player')))
        ).toExist();
        hosted = true;
      } catch {}
    }
    await element(by.id('tab-player-feed')).scroll(300, 'down', NaN, 0.5);
    await pause(1200);
    if (hosted) {
      // Inline beside the minimized bar, and still a player
      await expectText('tab-accessory-env', 'inline');
      await element(by.id('tab-accessory-play')).tap();
      await expectText('tab-accessory-state', 'paused, track 1');
    } else if (isAndroid()) {
      // Slid away with the bar. The feed scrolled from its top, so the
      // scroll down always hides them; the slide takes a moment.
      await waitFor(element(by.id('tab-accessory')))
        .not.toBeVisible()
        .withTimeout(5000);
      await expect(element(by.id('tab-player-listen'))).not.toBeVisible();
    }
    // Back up: expanded, the accessory regular again (short of the feed's
    // top, so Android doesn't hand the rest on to the page)
    if (isAndroid()) {
      await element(by.id('tab-player-feed')).scroll(150, 'up', NaN, 0.5);
    } else {
      // A flick, as above
      await element(by.id('tab-player-feed')).swipe(
        'down',
        'fast',
        0.25,
        0.5,
        0.3
      );
    }
    await pause(1200);
    await expectText('tab-accessory-env', 'regular');
    await waitFor(element(by.id('tab-accessory-next')))
      .toBeVisible()
      .withTimeout(4000);
    await element(by.id('tab-accessory-next')).tap();
    await expectText(
      'tab-accessory-state',
      `${hosted ? 'paused' : 'playing'}, track 2`
    );
    await pause(600);

    // Label visibility, badges and custom colors
    await swipeTabBarDemoTo('tab-labels-labeled');
    await element(by.id('tab-labels-labeled')).tap();
    await pause(700);
    await element(by.id('tab-labels-unlabeled')).tap();
    await pause(700);
    await element(by.id('tab-labels-auto')).tap();
    await pause(500);
    await swipeTabBarDemoTo('tab-unread-switch');
    await element(by.id('tab-unread-switch')).tap();
    await pause(600);
    await swipeTabBarDemoTo('tab-dot-switch');
    await element(by.id('tab-dot-switch')).tap();
    await pause(600);
    await swipeTabBarDemoTo('tab-styled-switch');
    await element(by.id('tab-styled-switch')).tap();
    await pause(900);
    if (isAndroid()) {
      // The Material active indicator: off and on, a circle, and icons
      // beside their labels
      await swipeTabBarDemoTo('tab-indicator-switch');
      await element(by.id('tab-indicator-switch')).tap();
      await pause(600);
      await element(by.id('tab-indicator-switch')).tap();
      await pause(400);
      await swipeTabBarDemoTo('tab-indicator-shape-circle');
      await element(by.id('tab-indicator-shape-circle')).tap();
      await pause(600);
      await swipeTabBarDemoTo('tab-item-layout-horizontal');
      await element(by.id('tab-item-layout-horizontal')).tap();
      await pause(900);
    }
    await swipeTabBarDemoTo('tab-bar', 'up');
    await element(by.id('tab-search')).tap();
    await expectText('tab-bar-value', 'search');
    await pause(900);
    // Five bars, a mini player and the Android controls: a long flow (80 s
    // on CI's Android emulator, 100 s on its iOS simulator)
  }, 180000);

  it('should test Navigation Rail functionality', async () => {
    await selectDemo('Navigation Rail');
    await expect(element(by.id('rail'))).toBeVisible();
    await expectLabel('rail-home', 'Home');
    await expectLabel('rail-header-button', 'Compose');

    // The rail's width, in points on iOS and pixels on Android
    const railWidth = async () => {
      const attributes = (await element(by.id('rail')).getAttributes()) as {
        width?: number;
        frame?: { width: number };
      };
      return attributes.frame?.width ?? attributes.width ?? 0;
    };
    const tapRailItem = async (testID: string) => {
      await waitFor(element(by.id(testID)))
        .toBeVisible()
        .whileElement(by.id('demo-scroll'))
        .scroll(200, 'up');
      await element(by.id(testID)).tap();
    };

    // Destinations by testID; the selected one again is a reselect, and
    // opening the Inbox clears its badge
    await tapRailItem('rail-search');
    await expectText('rail-value', 'search');
    await element(by.id('rail-search')).tap();
    await expectText('rail-last-event', 'reselect: search');
    await element(by.id('rail-inbox')).tap();
    await expectText('rail-value', 'inbox');
    await pause(500);

    // The header (a Button) sits in the rail and takes its own presses
    await element(by.id('rail-header-button')).tap();
    await expectText('rail-last-event', 'header: compose');

    // Menu gravity moves the destinations; they stay where the taps land
    for (const gravity of ['center', 'bottom', 'top']) {
      await scrollToId(`rail-gravity-${gravity}`);
      await element(by.id(`rail-gravity-${gravity}`)).tap();
      await pause(600);
      await tapRailItem('rail-profile');
      await expectText('rail-value', 'profile');
      await tapRailItem('rail-home');
      await expectText('rail-value', 'home');
    }

    // Expanded: the rail widens, and narrows again collapsed
    const collapsedWidth = await railWidth();
    await scrollToId('rail-expanded-switch');
    await element(by.id('rail-expanded-switch')).tap();
    await pause(1200);
    const expandedWidth = await railWidth();
    if (expandedWidth <= collapsedWidth * 1.5) {
      throw new Error(
        `rail: expanded width ${expandedWidth} vs collapsed ${collapsedWidth}`
      );
    }
    await tapRailItem('rail-photos');
    await expectText('rail-value', 'photos');
    await scrollToId('rail-expanded-switch');
    await element(by.id('rail-expanded-switch')).tap();
    await pause(1200);
    if ((await railWidth()) !== collapsedWidth) {
      throw new Error('rail: the collapsed width did not come back');
    }

    // Label modes, the header off and on, badges and custom colors
    await scrollToId('rail-labels-selected');
    await element(by.id('rail-labels-selected')).tap();
    await pause(600);
    await element(by.id('rail-labels-unlabeled')).tap();
    await pause(600);
    await element(by.id('rail-labels-auto')).tap();
    await pause(400);
    await scrollToId('rail-header-switch');
    await element(by.id('rail-header-switch')).tap();
    await pause(600);
    await element(by.id('rail-header-switch')).tap();
    await pause(600);
    await scrollToId('rail-unread-switch');
    await element(by.id('rail-unread-switch')).tap();
    await pause(500);
    await scrollToId('rail-styled-switch');
    await element(by.id('rail-styled-switch')).tap();
    await pause(900);
    await tapRailItem('rail-search');
    await expectText('rail-value', 'search');
    // tapRailItem scrolls up only until the header counts as visible, which
    // can leave it under the Android status bar, where the tap lands on the
    // system bar instead; scroll the page to the top
    await element(by.id('demo-scroll')).scrollTo('top');
    await element(by.id('rail-header-button')).tap();
    await expectText('rail-last-event', 'header: compose');
  });

  // iOS: as in a tab bar, the collapsed rail's labels keep their size at an
  // accessibility text size (a long press shows the Large Content Viewer
  // instead), so the rail keeps its width. The size changes while the demo
  // is open: the demo menu itself clips at the accessibility sizes.
  it('should test Navigation Rail at large text sizes', async () => {
    if (isAndroid()) {
      return;
    }
    await selectDemo('Navigation Rail');
    // The header is the app's own Button, which grows with the text like
    // any Button and widens the rail to fit; the rail's items don't
    await scrollToId('rail-header-switch');
    await element(by.id('rail-header-switch')).tap();
    await pause(600);
    const contentSize = (size: string) =>
      execSync(`xcrun simctl ui ${device.id} content_size ${size}`);
    const sizes = async () => ({
      rail: (await frameOf(by.id('rail'))).width,
      search: (await frameOf(by.id('rail-search'))).height,
    });
    const before = await sizes();
    let large: typeof before;
    try {
      contentSize('accessibility-extra-extra-extra-large');
      await pause(1500);
      large = await sizes();
    } finally {
      contentSize('large');
    }
    if (JSON.stringify(large) !== JSON.stringify(before)) {
      throw new Error(
        `At the largest text size ${JSON.stringify(large)}, default ${JSON.stringify(before)}: the rail grew`
      );
    }
  });

  it('should test Button functionality', async () => {
    await selectDemo('Button');
    await expect(element(by.id('button-filled'))).toBeVisible();

    // Every variant is a native button; pressing reports back to JS
    for (const variant of ['filled', 'tonal', 'outlined', 'text', 'elevated']) {
      await element(by.id(`button-${variant}`)).tap();
      await pause(350);
      await expect(element(by.id('button-last-pressed'))).toHaveText(variant);
    }

    // The view with the testID has the label: the title, then an
    // accessibilityLabel that comes and goes with the title
    await expectLabel('button-filled', 'Filled');
    await scrollToId('button-statement');
    await expectLabel('button-statement', 'Upload');
    await element(by.id('button-statement')).tap();
    await expectLabel('button-statement', 'Parse Statement');
    await expectText('button-last-pressed', 'upload');
    await element(by.id('button-statement')).tap();
    await expectLabel('button-statement', 'Upload');
    await expectText('button-last-pressed', 'parse');

    // Icon + label, and an icon-only button announced by its label
    await scrollToId('button-icon-label');
    await element(by.id('button-icon-label')).tap();
    await pause(350);
    await expect(element(by.id('button-last-pressed'))).toHaveText('edit');

    await expectLabel('icon-button-tonal', 'Share, tonal');
    await element(by.id('icon-button-tonal')).tap();
    await pause(350);
    await expect(element(by.id('button-last-pressed'))).toHaveText(
      'share (tonal)'
    );

    // Button groups: actions, single selection, multiple selection
    // Each button has `${testID}-${value}`, with its label
    await scrollToId('button-group-actions');
    await expectLabel('button-group-actions-copy', 'Copy');
    await element(by.id('button-group-actions-copy')).tap();
    await pause(350);
    await expect(element(by.id('button-last-pressed'))).toHaveText('copy');

    // The next group can still be partly below the fold (on a phone where the
    // system bars take their own space, such as Android before 15)
    await scrollToId('button-group-single');
    await expectLabel('button-group-single-month', 'Month');
    await element(by.id('button-group-single-month')).tap();
    await pause(500);
    await expect(element(by.id('button-group-value'))).toHaveText(
      'month · bold'
    );

    // The multi-select group sits below the fold on a phone. Its labels are
    // looked up inside it: the Toggle section has buttons with the same ones.
    const formatButton = (label: string) =>
      element(by.text(label).withAncestor(by.id('button-group-multiple')));
    await scrollToId('button-group-multiple');
    await formatButton('Italic').tap();
    await pause(500);
    await expect(element(by.id('button-group-value'))).toHaveText(
      'month · bold, italic'
    );

    await formatButton('Bold').tap();
    await pause(500);
    await expect(element(by.id('button-group-value'))).toHaveText(
      'month · italic'
    );

    // Toggle buttons report the state a press asks for; the locked one's
    // parent never takes it, so it stays off
    await scrollToId('button-toggle-value');
    await element(by.id('button-toggle')).tap();
    await expectText('button-toggle-value', 'favorite, bold · locked 0');
    await element(by.id('button-toggle-filled')).tap();
    await expectText('button-toggle-value', 'favorite · locked 0');
    await element(by.id('button-toggle-icon')).tap();
    await expectText('button-toggle-value', 'favorite, alerts · locked 0');
    await element(by.id('button-toggle-locked')).tap();
    await expectText('button-toggle-value', 'favorite, alerts · locked 1');

    // A button with a menu opens it instead of pressing
    await scrollToId('button-menu-value');
    await element(by.id('button-menu')).tap();
    await waitFor(element(by.id('sort-date')))
      .toBeVisible()
      .withTimeout(6000);
    // A menu row's testID is on the view with its title
    await expectLabel('sort-date', 'Date');
    if (!isAndroid()) {
      // On Android the popup window has the focus, and Espresso can't read
      // the page under it while it is open
      await expectText('button-menu-value', '(none) · open');
    }
    await element(by.id('sort-date')).tap();
    await waitForMenuClosed(() =>
      expect(element(by.id('button-menu-value'))).toHaveText('date · closed')
    );

    // A submenu and its actions are found by test ID too
    await element(by.id('button-menu')).tap();
    await waitFor(element(by.id('sort-view')))
      .toBeVisible()
      .withTimeout(6000);
    await element(by.id('sort-view')).tap();
    await waitFor(element(by.id('sort-view-grid')))
      .toBeVisible()
      .withTimeout(6000);
    await element(by.id('sort-view-grid')).tap();
    await waitForMenuClosed(() =>
      expect(element(by.id('button-menu-value'))).toHaveText('grid · closed')
    );

    // Icons above and below the label, and clear glass
    await scrollToId('button-icon-bottom');
    await element(by.id('button-icon-bottom')).tap();
    await expectText('button-last-pressed', 'edit (bottom)');
    await scrollToId('button-clear-glass');
    await element(by.id('button-clear-glass')).tap();
    await expectText('button-last-pressed', 'clear glass');

    if (!isAndroid()) {
      // A symbol effect with a trigger plays on every press
      await scrollToId('button-bounce-count');
      await element(by.id('button-symbol-bounce')).tap();
      await expectText('button-bounce-count', '1');
    }

    // Split button: the main button presses, the menu button opens its menu
    // On iOS, Detox's default start point can land on the Save menu arrow
    // below the Symbol Effects section. Start in the card's left padding so
    // the page gesture does not compete with a native menu gesture.
    await waitFor(element(by.id('split-value')))
      .toBeVisible()
      .whileElement(by.id('demo-scroll'))
      .scroll(200, 'down', isAndroid() ? undefined : 0.05);
    // The testID is on the main button, `${testID}-menu` on the menu button
    await expectLabel('split-button', 'Reply');
    await element(by.id('split-button')).tap();
    await expectText('split-value', 'reply');
    await expectLabel('split-button-menu', 'Reply options');
    await element(by.id('split-button-menu')).tap();
    await waitFor(element(by.id('reply-forward')))
      .toBeVisible()
      .withTimeout(6000);
    await element(by.id('reply-forward')).tap();
    await expectText('split-value', 'forward');

    // Buttons that don't fit fold into an overflow menu; a pick is a press.
    // A wide screen (iPad) has room for all of them.
    await scrollToId('overflow-value');
    const overflowButton = element(
      by
        .label(isAndroid() ? 'Overflow menu' : 'More')
        .withAncestor(by.id('button-group-overflow'))
    ).atIndex(0);
    let folded = true;
    try {
      await expect(overflowButton).toBeVisible();
    } catch {
      folded = false;
    }
    if (folded) {
      await overflowButton.tap();
      await waitFor(menuItem('Code')).toBeVisible().withTimeout(6000);
      await menuItem('Code').tap();
    } else {
      await element(
        by.text('Code').withAncestor(by.id('button-group-overflow'))
      )
        .atIndex(0)
        .tap();
    }
    await expectText('overflow-value', 'code');
    // Toggles, menus, split buttons and overflow: about 50-80 s on CI's
    // iOS simulator, over 120 s on a slow runner
  }, 180000);

  // The Button demo's controls. Split from the flow above, which ran 142 to
  // 183 s on CI's iOS runner against its 180 s limit; that flow is the one
  // the README GIF is cut from
  it('should test Button sizes, shapes and disabled state', async () => {
    await selectDemo('Button');

    // Sizes and shapes: cycle the size picker, then square corners. The
    // buttons above it change size and move it down or up, so bring it back
    // before every tap.
    for (const size of ['M', 'L', 'XL', 'XS', 'S']) {
      await scrollIntoView('size-picker');
      await element(by.text(size)).atIndex(0).tap();
      await pause(700);
    }
    await scrollToId('square-switch');
    await element(by.id('square-switch')).tap();
    await pause(900);
    await element(by.id('square-switch')).tap();
    await pause(600);

    // Disabled buttons don't report presses. Brand, just above the controls,
    // reports one while enabled and none once disabled. The scroll back up
    // stops with Brand at the top edge, which on an edge-to-edge Android
    // screen is under the status bar, where a tap lands on the system bar:
    // scroll a little more so it is clear of it, and let the page come to rest
    const bringBrandIntoReach = async () => {
      await scrollToId('button-styled', 'up');
      await element(by.id('demo-scroll')).scroll(200, 'up');
      await pause(500);
    };
    await bringBrandIntoReach();
    await element(by.id('button-styled')).tap();
    await waitFor(element(by.id('button-last-pressed')))
      .toHaveText('brand')
      .withTimeout(3000);
    await scrollToId('disabled-switch');
    await element(by.id('disabled-switch')).tap();
    await pause(600);
    await expectDisabled('button-group-single-day');
    await expectDisabled('split-button-menu');
    await bringBrandIntoReach();
    await expectDisabled('button-styled');
    await element(by.id('button-styled')).tap();
    await pause(350);
    await expect(element(by.id('button-last-pressed'))).toHaveText('brand');
  });

  // iOS: buttons follow a text size change made while the demo is open (the
  // demo menu itself clips at the accessibility sizes): a long label wraps
  // onto a second line rather than being cut off, in a Button and in a
  // squeezed ButtonGroup, and a labelStyle font grows with the rest.
  it('should test Button labels at large text sizes', async () => {
    if (isAndroid()) {
      return;
    }
    await selectDemo('Button');
    await scrollToId('button-group-long');
    const contentSize = (size: string) =>
      execSync(`xcrun simctl ui ${device.id} content_size ${size}`);
    const heights = async () => ({
      short: (await frameOf(by.id('button-short-label'))).height,
      long: (await frameOf(by.id('button-long-label'))).height,
      group: (await frameOf(by.id('button-group-long'))).height,
      styled: (await frameOf(by.id('button-styled'))).height,
    });
    const before = await heights();
    // One line each at the default size
    if (
      Math.abs(before.long - before.short) > 1 ||
      Math.abs(before.group - before.short) > 1
    ) {
      throw new Error(`One-line buttons differ: ${JSON.stringify(before)}`);
    }
    let large: typeof before;
    try {
      contentSize('accessibility-extra-extra-extra-large');
      await pause(1500);
      // Frames are read without scrolling: the page moves as the text grows
      large = await heights();
    } finally {
      contentSize('large');
    }
    if (
      large.short < before.short * 1.5 ||
      large.long < large.short * 1.6 ||
      large.group < large.short * 1.6 ||
      large.styled < before.styled * 1.5
    ) {
      throw new Error(
        `At the largest text size ${JSON.stringify(large)}, default ${JSON.stringify(before)}: ` +
          'a label is cut off or did not grow'
      );
    }
    await pause(1500);
    const after = await heights();
    if (JSON.stringify(after) !== JSON.stringify(before)) {
      throw new Error(
        `Back at the default size ${JSON.stringify(after)}, was ${JSON.stringify(before)}`
      );
    }
  });

  // iOS: an icon-only bar button in a fixed 44pt frame keeps its SF Symbol
  // inside the frame at the largest text size: maxFontSizeMultiplier caps the
  // symbol as well as the title. The symbol is read from the button's image
  // view, inside the inner UIButton that carries the testID.
  it('should test an icon-only Button symbol at large text sizes', async () => {
    if (isAndroid()) {
      return;
    }
    await selectDemo('Button');
    await scrollToId('button-bar-alerts');
    const contentSize = (size: string) =>
      execSync(`xcrun simctl ui ${device.id} content_size ${size}`);
    type Frame = { x: number; y: number; width: number; height: number };
    const measure = async () => {
      const button = await frameOf(by.id('button-bar-alerts'));
      const attributes = (await element(
        by.type('UIImageView').withAncestor(by.id('button-bar-alerts'))
      ).getAttributes()) as { frame: Frame } | { elements: { frame: Frame }[] };
      // The glass may draw image views of its own; the symbol's is the
      // largest
      const frames =
        'elements' in attributes
          ? attributes.elements.map((e) => e.frame)
          : [attributes.frame];
      const symbol = frames.reduce((a, b) =>
        b.width * b.height > a.width * a.height ? b : a
      );
      return { button, symbol };
    };
    const inside = ({ button, symbol }: { button: Frame; symbol: Frame }) =>
      symbol.x >= button.x - 0.5 &&
      symbol.y >= button.y - 0.5 &&
      symbol.x + symbol.width <= button.x + button.width + 0.5 &&
      symbol.y + symbol.height <= button.y + button.height + 0.5;
    type Measured = Awaited<ReturnType<typeof measure>>;
    // After a text size change the page lays out again, on a slow simulator
    // for longer than a fixed pause, and the button and its symbol are read
    // one after the other: frames from different layout passes don't line
    // up. Reads until `ready` holds and two reads in a row agree; past the
    // timeout returns the last read, for the checks below to report.
    const settled = async (ready: (m: Measured) => boolean) => {
      const start = Date.now();
      let last = await measure();
      for (;;) {
        await pause(500);
        const next = await measure();
        const stable = JSON.stringify(next) === JSON.stringify(last);
        if ((ready(next) && stable) || Date.now() - start > 15000) {
          return next;
        }
        last = next;
      }
    };
    const before = await measure();
    if (Math.abs(before.button.width - 44) > 0.5 || !inside(before)) {
      throw new Error(`At the default size: ${JSON.stringify(before)}`);
    }
    let large: Measured;
    try {
      contentSize('accessibility-extra-extra-extra-large');
      large = await settled((m) => m.symbol.height !== before.symbol.height);
    } finally {
      contentSize('large');
    }
    // The symbol grows with the text, up to 1.5 times its default size,
    // and stays inside the button's 44pt frame
    if (
      Math.abs(large.button.width - 44) > 0.5 ||
      !inside(large) ||
      large.symbol.height <= before.symbol.height ||
      large.symbol.height > before.symbol.height * 1.5 + 1
    ) {
      throw new Error(
        `At the largest text size ${JSON.stringify(large)}, default ${JSON.stringify(before)}: ` +
          'the symbol is not capped'
      );
    }
    const after = await settled((m) => m.symbol.height !== large.symbol.height);
    if (
      after.symbol.width !== before.symbol.width ||
      after.symbol.height !== before.symbol.height
    ) {
      throw new Error(
        `Back at the default size ${JSON.stringify(after)}, was ${JSON.stringify(before)}`
      );
    }
  });

  // iOS: ios.colorScheme 'light' draws glass over artwork that is light in
  // both modes in the light appearance while the app is dark, and a change
  // restyles it in place. Glass has no fixed colors (it shows what is behind
  // it), so the flow compares how light each part draws: forced light in the
  // dark app against the light app. iOS 26's glass takes its light or dark
  // look from what is behind it, so over light artwork it is light either
  // way and only the prominent button's tint changes; iOS 27's glass and the
  // gray fallback before iOS 26 follow the appearance, and turn dark. The
  // panel also holds a Chip, a FloatingActionButton and a FloatingToolbar
  // with the same prop.
  // Six screenshots and an appearance change on the Button demo, whose
  // main thread Detox waits on at the start: 70-90 s on a CI runner, and
  // past 120 s on a slow one (main a6dccd6). Hence the longer limit
  itOnIOS(
    'should test Button color scheme over light artwork',
    async () => {
      const PARTS = [
        'button-artwork-start',
        'button-artwork-sign-in',
        'button-artwork-glass',
        'button-artwork-chip',
        'button-artwork-fab',
        'button-artwork-toolbar',
      ] as const;
      await selectDemo('Button');
      await scrollToId('button-artwork-scheme');
      // Clear of the page's bottom edge, where iOS 26 fades the content
      await element(by.id('demo-scroll')).scroll(150, 'down');
      await pause(500);
      const pointsWide = (await frameOf(by.id('demo-scroll'))).width;
      const frames = {} as Record<
        (typeof PARTS)[number],
        Detox.AndroidElementAttributes['frame']
      >;
      for (const part of PARTS) frames[part] = await frameOf(by.id(part));
      const lightness = async (name: string) => {
        const image = await readScreenshot(await device.takeScreenshot(name));
        return PARTS.map((part) =>
          meanLuminance(image, frames[part], pointsWide)
        );
      };
      const pick = async (scheme: string) => {
        await element(by.id(`button-artwork-scheme-${scheme}`)).tap();
        await pause(1200);
      };
      const describe = (values: number[]) =>
        PARTS.map((part, i) => `${part} ${Math.round(values[i]!)}`).join(', ');
      const expectSame = (
        what: string,
        values: number[],
        expected: number[]
      ) => {
        if (values.some((value, i) => Math.abs(value - expected[i]!) > 2)) {
          throw new Error(
            `${what}: ${describe(values)}; expected ${describe(expected)}`
          );
        }
      };

      // Following the light app: the reference
      await pick('system');
      const light = await lightness('artwork-light-app');
      setAppearance('dark');
      await pause(1500);
      const dark = await lightness('artwork-dark-app');
      // Forced light, in place: as in the light app
      await pick('light');
      const forced = await lightness('artwork-forced-light');
      expectSame('Forced light in the dark app', forced, light);
      // How much each part darkens following the dark app (measured: on iOS
      // 26 only the tinted button and FAB; before iOS 26 the chip keeps its
      // fallback colors)
      const major = iosMajorVersion();
      const minChange =
        major === 26
          ? [4, 0, 0, 0, 3, 0]
          : major >= 27
            ? [4, 10, 10, 10, 10, 10]
            : [4, 10, 10, 0, 4, 10];
      if (
        dark.some((value, i) => Math.abs(value - light[i]!) < minChange[i]!)
      ) {
        throw new Error(
          `Following the dark app: ${describe(dark)}; light ${describe(light)}`
        );
      }
      // And back to following the app, in place
      await pick('system');
      expectSame(
        'Following the dark app again',
        await lightness('artwork-dark-again'),
        dark
      );
      setAppearance('light');
    },
    240000
  );

  // iOS: maxFontSizeMultiplier on ButtonGroup and SplitButton caps their SF
  // Symbols (the split button's chevron included) and titles, as on Button.
  // At the largest text size, set at runtime, each grows but stays within
  // 1.5 times its default size; without the cap the same buttons grow past
  // it. A symbol is read from the image view inside the native button that
  // carries the testID, a title from its label.
  it('should test Button Group and Split Button text size cap', async () => {
    if (isAndroid()) {
      return;
    }
    await selectDemo('Button');
    await scrollToId('text-cap-switch');
    type Frame = { x: number; y: number; width: number; height: number };
    const largest = async (type: string, testID: string) => {
      const attributes = (await element(
        by.type(type).withAncestor(by.id(testID))
      ).getAttributes()) as { frame: Frame } | { elements: { frame: Frame }[] };
      // A button may draw image views of its own (the glass, the
      // background); the symbol's is the largest
      const frames =
        'elements' in attributes
          ? attributes.elements.map((e) => e.frame)
          : [attributes.frame];
      return frames.reduce((a, b) =>
        b.width * b.height > a.width * a.height ? b : a
      ).height;
    };
    // Only heights are compared, so the page may move as the text grows
    const measure = async () => ({
      toolbar: await largest('UIImageView', 'button-group-toolbar-share'),
      send: await largest('UIImageView', 'split-button-capped'),
      chevron: await largest('UIImageView', 'split-button-capped-menu'),
      title: await largest('UILabel', 'split-button-capped'),
    });
    type Sizes = Awaited<ReturnType<typeof measure>>;
    const ratios = (large: Sizes, base: Sizes) =>
      (Object.keys(base) as (keyof Sizes)[]).map((key) => [
        key,
        large[key] / base[key],
      ]) as [keyof Sizes, number][];

    const before = await measure();
    setContentSize('accessibility-extra-extra-extra-large');
    await pause(1500);
    const capped = await measure();
    // Each grows with the text, up to 1.5 times its default size (a
    // label's line height rounds up, hence the point of slack)
    for (const [key, ratio] of ratios(capped, before)) {
      if (ratio <= 1.05 || capped[key] > before[key] * 1.5 + 1) {
        throw new Error(
          `${key} is not capped at the largest text size: ${JSON.stringify(capped)}, ` +
            `default ${JSON.stringify(before)}`
        );
      }
    }

    resetContentSize();
    await pause(1500);
    const after = await measure();
    if (JSON.stringify(after) !== JSON.stringify(before)) {
      throw new Error(
        `Back at the default size ${JSON.stringify(after)}, was ${JSON.stringify(before)}`
      );
    }

    // Without the cap the same buttons grow past it. The switch is flipped
    // at the default size: at the largest one the page can't scroll it into
    // view
    await scrollToId('text-cap-switch');
    await element(by.id('text-cap-switch')).tap();
    await pause(1000);
    setContentSize('accessibility-extra-extra-extra-large');
    await pause(1500);
    const uncapped = await measure();
    resetContentSize();
    await pause(1500);
    await element(by.id('text-cap-switch')).tap();
    for (const [key, ratio] of ratios(uncapped, before)) {
      if (ratio <= 1.6) {
        throw new Error(
          `${key} without the cap: ${JSON.stringify(uncapped)}, ` +
            `default ${JSON.stringify(before)}`
        );
      }
    }
  });

  it('should test Chip group selection', async () => {
    await selectDemo('Chip');
    await expect(element(by.id('chip-timeframe'))).toBeVisible();
    await expectText('chip-timeframe-value', 'Last month');

    // Single selection: a press selects the chip, found by its testID with
    // its label
    await expectLabel('chip-timeframe-year', 'Last year');
    await element(by.id('chip-timeframe-year')).tap();
    await expectText('chip-timeframe-value', 'Last year');

    // selectionRequired: pressing the selected chip keeps it selected
    await element(by.id('chip-timeframe-year')).tap();
    await pause(500);
    await expectText('chip-timeframe-value', 'Last year');
    await expectText('chip-last-event', 'press: year');

    // The one-row group isn't required: a second press clears it
    await element(by.id('chip-category-coffee')).tap();
    await expectText('chip-category-value', 'Coffee');
    await element(by.id('chip-category-coffee')).tap();
    await expectText('chip-category-value', 'Any');

    // Multiple selection adds and removes chips, reported in chip order
    await scrollToId('chip-filters-value');
    await element(by.id('chip-filters-gluten')).tap();
    await expectText('chip-filters-value', 'Vegetarian, Gluten free');
    await element(by.id('chip-filters-vegan')).tap();
    await expectText('chip-filters-value', 'Vegetarian, Vegan, Gluten free');
    await element(by.id('chip-filters-vegetarian')).tap();
    await expectText('chip-filters-value', 'Vegan, Gluten free');

    // A disabled chip in the group does nothing
    await expectDisabled('chip-filters-nuts');
    await element(by.id('chip-filters-nuts')).tap();
    await pause(500);
    await expectText('chip-filters-value', 'Vegan, Gluten free');
  });

  it('should test Chip close icons and standalone chips', async () => {
    await selectDemo('Chip');
    await scrollToId('chip-filters-value');
    await element(by.id('chip-filters-vegan')).tap();
    await expectText('chip-filters-value', 'Vegetarian, Vegan');

    // The active filters are input chips; the close icon (found by its
    // closeTestID) removes one
    await scrollToId('chip-reset');
    await element(by.id('chip-active-vegan-close')).tap();
    await expectText('chip-filters-value', 'Vegetarian');
    await expectText('chip-last-event', 'close: vegan');
    await element(by.id('chip-active-vegetarian-close')).tap();
    await expectText('chip-filters-value', 'None');
    await expect(element(by.id('chip-active-empty'))).toBeVisible();

    await element(by.id('chip-reset')).tap();
    await expectText('chip-filters-value', 'Vegetarian');
    await expectText('chip-last-event', 'reset');

    // Standalone chips: a disabled one does nothing
    await scrollToId('chip-last-event');
    await expectDisabled('chip-directions');
    await element(by.id('chip-directions')).tap();
    await pause(500);
    await expectText('chip-last-event', 'reset');

    await expectLabel('chip-calendar', 'Add to calendar');
    await element(by.id('chip-calendar')).tap();
    await expectText('chip-last-event', 'press: calendar');

    // A selectable chip reports the press; the parent flips `selected`
    await element(by.id('chip-favorite')).tap();
    await expectText('chip-last-event', 'press: favorite');

    // A standalone input chip's close icon, by its default closeTestID
    await expectLabel('chip-person-close', 'Remove Ada Lovelace');
    await element(by.id('chip-person-close')).tap();
    await expectText('chip-last-event', 'close: person');
  });

  // minHeight / paddingHorizontal: the Large size (44 tall, 20 of padding)
  // widens every chip, and a larger chip's close icon still works
  it('should test Chip sizing', async () => {
    await selectDemo('Chip');
    await scrollToId('chip-sized-person');
    const defaultWidth = await widthOf('chip-sized-open');
    await element(by.id('chip-size-large')).tap();
    // "Open now" has no icon: 4 more on each side on Android (16 by
    // default), 8 on iOS (12)
    await waitForWidth('chip-sized-open', (w) => w > defaultWidth + 6);
    if (!isAndroid()) {
      // Android keeps its 48dp touch target around a 44dp chip
      const { frame } = (await element(
        by.id('chip-sized-open')
      ).getAttributes()) as { frame: { height: number } };
      if (Math.round(frame.height) !== 44) {
        throw new Error(`A large chip is ${frame.height}pt tall, not 44`);
      }
    }
    await scrollToId('chip-sized-person-close');
    await element(by.id('chip-sized-person-close')).tap();
    await expectText('chip-last-event', 'close: Grace');
  });

  // labelStyle (#223): chips in another font keep their labels and taps, a
  // larger label font makes a larger chip, and it still follows the system
  // text size (AX5 on iOS, font scale 2.0 on Android)
  it('should test Chip label font', async () => {
    const goToFontSection = async () => {
      await selectDemo('Chip');
      await scrollToId('chip-font-large-value');
    };
    await goToFontSection();
    await expectLabel('chip-font-history', 'History');
    await element(by.id('chip-font-history')).tap();
    await expectText('chip-font-value', 'Poetry, History');

    // The 20pt label is taller and wider than a default-size one; Android
    // keeps its 48dp touch target around both, so only iOS compares heights
    const size = async () => ({
      width: await widthOf('chip-font-large'),
      height: await heightOf('chip-font-large'),
    });
    const before = await size();
    const groupChip = await heightOf('chip-font-history');
    if (!isAndroid() && before.height <= groupChip) {
      throw new Error(
        `The 20pt chip is ${before.height} tall, a default-size chip ${groupChip}`
      );
    }
    await expectLabel('chip-font-large', 'Bookmarked');
    await element(by.id('chip-font-large')).tap();
    await expectText('chip-font-large-value', 'Yes');

    const expectGrown = (large: typeof before) => {
      // Wider on both; taller on iOS (Android's 48dp touch target still
      // holds the larger label)
      const taller = isAndroid() || large.height >= before.height * 1.5;
      if (large.width < before.width * 1.3 || !taller) {
        throw new Error(
          `At the largest text size the chip is ${JSON.stringify(large)}, ` +
            `default ${JSON.stringify(before)}`
        );
      }
    };

    if (isAndroid()) {
      const fontScale = (scale: string) =>
        execSync(
          `"${adbPath()}" -s ${device.id} shell settings put system font_scale ${scale}`
        );
      try {
        fontScale('2.0');
        await device.launchApp({ newInstance: true });
        await waitFor(element(by.id('demo-picker')))
          .toBeVisible()
          .withTimeout(10000);
        await goToFontSection();
        expectGrown(await size());
        await element(by.id('chip-font-large')).tap();
        await expectText('chip-font-large-value', 'Yes');
        await element(by.id('chip-font-poetry')).tap();
        await expectText('chip-font-value', 'None');
      } finally {
        fontScale('1.0');
      }
      await device.launchApp({ newInstance: true });
      return;
    }

    // At runtime: the chip re-measures when the text size changes, and
    // again when it goes back. The frame is read without scrolling: the
    // page moves as the text grows
    setContentSize('accessibility-extra-extra-extra-large');
    await pause(1500);
    expectGrown(await size());
    // Still a button: back in view, a tap toggles it. The page is dragged
    // by its margin: at this size a drag down the middle lands on a chip
    await scrollToId('chip-font-large', 'down', PAGE_MARGIN_START_X);
    await element(by.id('chip-font-large')).tap();
    await expectText('chip-font-large-value', 'No');
    resetContentSize();
    await pause(1500);
    const after = await size();
    if (JSON.stringify(after) !== JSON.stringify(before)) {
      throw new Error(
        `Back at the default size the chip is ${JSON.stringify(after)}, was ${JSON.stringify(before)}`
      );
    }
  });

  // The element found by ID is the one with the label, the switch state and
  // the touches: the whole row with a label, the switch without one
  it('should test Switch functionality', async () => {
    await selectDemo('Switch');
    await expect(element(by.id('switch-wifi'))).toBeVisible();
    await expect(element(by.id('switch-wifi'))).toHaveLabel('Wi-Fi');
    await expectToggle('switch-wifi', true);

    // A tap on the row toggles it
    await element(by.id('switch-wifi')).tap();
    await expectText('switch-last-event', 'wifi: false');
    await expectToggle('switch-wifi', false);

    // So does a tap on its label, at the row's leading end
    await element(by.id('switch-wifi')).tap({ x: 30, y: 20 });
    await expectText('switch-last-event', 'wifi: true');
    await expectToggle('switch-wifi', true);

    // A long label wraps, and the row grows to fit it
    const rowHeight = await heightOf('switch-wifi');
    const wrappedHeight = await heightOf('switch-cellular');
    if (wrappedHeight <= rowHeight) {
      throw new Error(
        `The wrapped row is ${wrappedHeight} tall, the one-line row ${rowHeight}`
      );
    }
    await element(by.id('switch-cellular')).tap();
    await expectText('switch-last-event', 'cellular: true');
    await expectToggle('switch-cellular', true);

    // A disabled row does nothing
    await expectDisabled('switch-bluetooth');
    await element(by.id('switch-bluetooth')).tap();
    await pause(500);
    await expectText('switch-last-event', 'cellular: true');
    await expectToggle('switch-bluetooth', true);

    // A switch without a label, labeled by accessibilityLabel
    await scrollToId('switch-plain-disabled');
    await expect(element(by.id('switch-notifications'))).toHaveLabel(
      'Notifications'
    );
    await expectToggle('switch-notifications', false);
    await element(by.id('switch-notifications')).tap();
    await expectText('switch-notifications-value', 'On');
    await expectToggle('switch-notifications', true);

    await element(by.id('switch-plain-disabled')).tap();
    await pause(500);
    await expectText('switch-last-event', 'notifications: true');
    await expectToggle('switch-plain-disabled', false);

    // Controlled: the parent keeps this one off, so a toggle goes back
    await scrollToId('switch-last-event');
    await element(by.id('switch-locked')).tap();
    await expectText('switch-last-event', 'locked: true');
    await pause(500);
    await expectToggle('switch-locked', false);
  });

  it('should test Checkbox functionality', async () => {
    await selectDemo('Checkbox & Radio Group');
    // The testID, the label and the state are on one element (#149)
    await expect(element(by.id('checkbox-terms'))).toBeVisible();
    await expect(element(by.id('checkbox-terms'))).toHaveLabel(
      'I have read and agree to the Terms of Service and the Privacy ' +
        'Policy, and I agree to receive account notices by email.'
    );
    await expectCheckbox('checkbox-terms', false);

    // Submitting unchecked shows the error message under the label
    await element(by.id('checkbox-submit')).tap();
    const termsError = 'Accept the terms to create your account';
    await waitFor(element(by.text(termsError)))
      .toBeVisible()
      .withTimeout(8000);
    await expectCheckbox('checkbox-terms', false, termsError);
    await expectText('checkbox-terms-value', 'Not accepted · Not submitted');

    // A tap on the row (box or label) checks it and clears the error
    await element(by.id('checkbox-terms')).tap();
    await expectCheckbox('checkbox-terms', true);
    await expect(element(by.text(termsError))).not.toBeVisible();
    await element(by.id('checkbox-submit')).tap();
    await expectText('checkbox-terms-value', 'Accepted · Submitted');

    // Indeterminate parent: Email alone is checked
    await scrollToId('checkbox-channels-value');
    await expect(element(by.id('checkbox-all'))).toHaveLabel(
      'All notifications'
    );
    await expectCheckbox('checkbox-all', 'mixed');
    // From indeterminate a tap checks every child
    await element(by.id('checkbox-all')).tap();
    await expectText('checkbox-channels-value', 'email, push, sms');
    await expectCheckbox('checkbox-all', true);
    await expectCheckbox('checkbox-push', true);
    // Unchecking a child makes the parent indeterminate again
    await element(by.id('checkbox-push')).tap();
    await expectText('checkbox-channels-value', 'email, sms');
    await expectCheckbox('checkbox-push', false);
    await expectCheckbox('checkbox-all', 'mixed');
    await element(by.id('checkbox-all')).tap();
    await expectText('checkbox-channels-value', 'email, push, sms');
    await element(by.id('checkbox-all')).tap();
    await expectText('checkbox-channels-value', 'None');
    await expectCheckbox('checkbox-email', false);
  });

  it('should test Checkbox disabled and controlled states', async () => {
    await selectDemo('Checkbox & Radio Group');
    await scrollToId('checkbox-locked-value');

    // Controlled: the parent ignores the change, so the box goes back
    await element(by.id('checkbox-locked')).tap();
    await expectText('checkbox-locked-value', '1');
    await expectCheckbox('checkbox-locked', false);
    await element(by.id('checkbox-locked')).tap();
    await expectText('checkbox-locked-value', '2');
    await expectCheckbox('checkbox-locked', false);

    // Disabled checkboxes don't toggle
    await expectDisabled('checkbox-disabled');
    await element(by.id('checkbox-disabled')).tap();
    await pause(500);
    await expectCheckbox('checkbox-disabled', false);
    await expect(element(by.id('checkbox-disabled-checked'))).toHaveLabel(
      'Disabled and checked'
    );
    await expectCheckbox('checkbox-disabled-checked', true);

    // error={true}: the error look, no message
    await expectCheckbox('checkbox-error', false);
  });

  it('should test Radio Group selection', async () => {
    await selectDemo('Checkbox & Radio Group');
    await scrollToId('radio-submit');
    await expect(element(by.id('radio-delivery-standard'))).toHaveLabel(
      'Standard'
    );
    await expectRadio(
      'radio-delivery-standard',
      false,
      '3–5 business days · Free'
    );
    await expectText('radio-delivery-value', 'None');

    // Continuing with no choice shows the validation message
    await element(by.id('radio-submit')).tap();
    const deliveryError = 'Choose a delivery method';
    await waitFor(element(by.text(deliveryError)))
      .toBeVisible()
      .withTimeout(8000);

    // A pick moves the choice and clears the message
    await element(by.id('radio-delivery-express')).tap();
    await expectText('radio-delivery-value', 'Express');
    await expectRadio(
      'radio-delivery-express',
      true,
      'Next business day · $9.99'
    );
    await expectRadio(
      'radio-delivery-standard',
      false,
      '3–5 business days · Free'
    );
    await expect(element(by.text(deliveryError))).not.toBeVisible();

    // A disabled option can't be picked
    await expectDisabled('radio-delivery-sameDay');
    await element(by.id('radio-delivery-sameDay')).tap();
    await pause(500);
    await expectText('radio-delivery-value', 'Express');

    await scrollToId('radio-delivery-value');
    await element(by.id('radio-delivery-pickup')).tap();
    await expectText('radio-delivery-value', 'Pick up in store');
    await expectRadio('radio-delivery-pickup', true, 'Ready in 2 hours');
    await expectRadio(
      'radio-delivery-express',
      false,
      'Next business day · $9.99'
    );

    await element(by.id('radio-clear')).tap();
    await expectText('radio-delivery-value', 'None');
    await expectRadio('radio-delivery-pickup', false, 'Ready in 2 hours');

    // A disabled group doesn't change
    await scrollToId('checkbox-last-event');
    await element(by.id('radio-account-business')).tap();
    await pause(500);
    await expectRadio('radio-account-personal', true);
    await expectRadio('radio-account-business', false);
    await expectText('checkbox-last-event', 'delivery: pickup');
  });

  it('should test Radio Button selection', async () => {
    await selectDemo('Radio Button');
    // The testID, the label and the state are on one element
    await expect(element(by.id('rb-pay-visa'))).toBeVisible();
    await expect(element(by.id('rb-pay-visa'))).toHaveLabel('Visa •••• 4242');
    await expectRadio('rb-pay-visa', true, 'Expires 08/28');
    await expectRadio('rb-pay-mastercard', false, 'Expires 01/27');
    await expectText('rb-payment-value', 'Visa •••• 4242');

    // The choice moves between buttons with other content between them
    // (the Add card button, a divider)
    await scrollToId('rb-pay-proceeds');
    await element(by.id('rb-pay-proceeds')).tap();
    const proceedsNote = 'Funds from the sale arrive in 2–3 business days.';
    await expectText('rb-payment-value', 'Proceeds from sale');
    await expectRadio('rb-pay-proceeds', true, proceedsNote);
    await expectRadio('rb-pay-visa', false, 'Expires 08/28');

    // A disabled button can't be picked
    await expectDisabled('rb-pay-account');
    await expectRadio('rb-pay-account', false, 'Not enough funds available.');
    await element(by.id('rb-pay-account')).tap();
    await pause(500);
    await expectText('rb-payment-value', 'Proceeds from sale');
    await expectRadio('rb-pay-account', false, 'Not enough funds available.');

    // A button added to the group takes part in it
    await scrollToId('rb-add-card', 'up');
    await element(by.id('rb-add-card')).tap();
    await waitFor(element(by.id('rb-pay-amex')))
      .toBeVisible()
      .withTimeout(5000);
    await element(by.id('rb-pay-amex')).tap();
    await expectText('rb-payment-value', 'Amex •••• 1005');
    await expectRadio('rb-pay-amex', true, 'Expires 11/29');
    await expectRadio('rb-pay-proceeds', false, proceedsNote);

    // Payee cards: the radio button is each card's header
    await scrollToId('rb-payee-sam');
    await expect(element(by.id('rb-payee-sam'))).toHaveLabel('Sam Rivera');
    await element(by.id('rb-payee-sam')).tap();
    await expectText('rb-payee-value', 'Sam Rivera');
    await expectRadio('rb-payee-sam', true);
    await expectRadio('rb-payee-alex', false);
    // Content between the buttons: deleting another payee keeps the choice
    await element(by.id('rb-payee-alex-delete')).tap();
    await waitFor(element(by.id('rb-payee-alex')))
      .not.toExist()
      .withTimeout(5000);
    await expectText('rb-payee-value', 'Sam Rivera');
    // Tapping the selected button does nothing (no event after the delete's)
    await element(by.id('rb-payee-sam')).tap();
    await pause(500);
    await expectRadio('rb-payee-sam', true);
    await scrollToId('rb-last-event');
    await expectText('rb-last-event', 'deleted: alex');

    // Filter sheet: the controls at the trailing edge
    await scrollToId('rb-sort-newest', 'up');
    await expectRadio('rb-sort-newest', true);
    await element(by.id('rb-sort-distance')).tap();
    await expectText('rb-sort-value', 'Distance');
    await expectRadio('rb-sort-distance', true);
    await expectRadio('rb-sort-newest', false);

    // Without a group: the parent ignores the pick, so the button goes back
    await scrollToId('rb-locked-value');
    await element(by.id('rb-locked')).tap();
    await expectText('rb-locked-value', '1');
    await expectRadio('rb-locked', false);
    await element(by.id('rb-locked')).tap();
    await expectText('rb-locked-value', '2');
    await expectRadio('rb-locked', false);

    await expectRadio('rb-standalone', false);
    await element(by.id('rb-standalone')).tap();
    await expectRadio('rb-standalone', true);
    await expectText('rb-last-event', 'standalone: selected');

    await expectDisabled('rb-disabled-selected');
    await expectRadio('rb-disabled-selected', true);
    await expectRadio('rb-error', true);
    await expectRadio('rb-color', true);
  });

  // labelStyle on Checkbox, RadioGroup and Switch (#220): the font sets the
  // row's measured height, within the platform's touch target
  it('should test selection label styles', async () => {
    const touchTarget = minTouchTarget();
    await selectDemo('Checkbox & Radio Group');
    await scrollToId('checkbox-legal-size');
    // The agreement in the fine print's 13pt wraps onto fewer lines than the
    // same text in the default font
    const terms = await heightOf('checkbox-terms');
    const legal = await heightOf('checkbox-legal');
    if (legal >= terms || legal < touchTarget) {
      throw new Error(
        `13pt agreement ${legal} tall, the default-size one ${terms}, touch target ${touchTarget}`
      );
    }
    await expect(element(by.id('checkbox-legal'))).toHaveLabel(
      'I have read and agree to the Terms of Service and the Privacy ' +
        'Policy, and I agree to receive account notices by email.'
    );
    await element(by.id('checkbox-legal')).tap();
    await expectCheckbox('checkbox-legal', true);
    await expectText('checkbox-last-event', 'legal: true');

    // A new labelStyle is measured again
    await element(by.id('checkbox-legal-size')).tap();
    const larger = await heightChange('checkbox-legal', legal);
    if (larger <= legal) {
      throw new Error(
        `At 17pt the agreement is ${larger} tall, at 13pt ${legal}`
      );
    }
    await element(by.id('checkbox-legal-size')).tap();
    const back = await heightChange('checkbox-legal', larger);
    if (Math.abs(back - legal) > 1) {
      throw new Error(
        `Back at 13pt the agreement is ${back} tall, was ${legal}`
      );
    }

    // Radio group options: one line each, still the touch target, and no
    // taller than a default option
    await scrollToId('radio-sort-rating');
    const sortRow = await heightOf('radio-sort-newest');
    const defaultRow = await heightOf('radio-account-personal');
    if (sortRow < touchTarget || sortRow > defaultRow + 1) {
      throw new Error(
        `Styled option ${sortRow} tall, default option ${defaultRow}, touch target ${touchTarget}`
      );
    }
    await expect(element(by.id('radio-sort-price'))).toHaveLabel(
      'Price, low to high'
    );
    await element(by.id('radio-sort-price')).tap();
    await expectRadio('radio-sort-price', true);
    await expectRadio('radio-sort-newest', false);
    await expectText('checkbox-last-event', 'sort: price');

    // Switch: the same long label at 13pt makes a shorter row
    await element(by.id('demo-scroll')).scrollTo('top');
    await selectDemo('Switch');
    await scrollToId('switch-small');
    const small = await heightOf('switch-small');
    const cellular = await heightOf('switch-cellular');
    if (small >= cellular) {
      throw new Error(
        `13pt switch row ${small} tall, the default-size one ${cellular}`
      );
    }
    await element(by.id('switch-small')).tap();
    await expectToggle('switch-small', true);
    await expectText('switch-last-event', 'small: true');
  });

  // The styled labels still follow the system text size: they wrap onto more
  // lines at AX5 (iOS) / font scale 2.0 (Android)
  it('should test selection label styles at large text sizes', async () => {
    const heights = async () => ({
      legal: await heightOf('checkbox-legal'),
      sort: await heightOf('radio-sort-newest'),
    });
    // On Android a one-line option's text (30sp at font scale 2.0) still
    // fits the radio button's 48dp minimum height, so it doesn't grow there
    const fitsMinimum = (key: string) => isAndroid() && key === 'sort';
    const expectGrown = (
      large: { [key: string]: number },
      before: { [key: string]: number }
    ) => {
      for (const key of Object.keys(before)) {
        const factor = fitsMinimum(key) ? 1 : 1.5;
        if (large[key]! < before[key]! * factor) {
          throw new Error(
            `At the largest text size ${JSON.stringify(large)}, default ${JSON.stringify(before)}: ` +
              `${key} did not grow`
          );
        }
      }
    };

    if (isAndroid()) {
      const fontScale = (scale: string) =>
        execSync(
          `"${adbPath()}" -s ${device.id} shell settings put system font_scale ${scale}`
        );
      const measure = async () => {
        await waitFor(element(by.id('demo-picker')))
          .toBeVisible()
          .withTimeout(10000);
        await selectDemo('Checkbox & Radio Group');
        await scrollToId('radio-sort-rating');
        const selection = await heights();
        await selectDemo('Switch');
        await scrollToId('switch-small');
        return { ...selection, small: await heightOf('switch-small') };
      };
      const before = await measure();
      try {
        fontScale('2.0');
        await device.launchApp({ newInstance: true });
        expectGrown(await measure(), before);
      } finally {
        fontScale('1.0');
      }
      await device.launchApp({ newInstance: true });
      return;
    }

    const contentSize = (size: string) =>
      execSync(`xcrun simctl ui ${device.id} content_size ${size}`);
    // At runtime: the rows re-measure when the text size changes, and again
    // when it goes back. Frames are read without scrolling: the page moves
    // as the text grows
    const atLargestSize = async <T extends { [key: string]: number }>(
      read: () => Promise<T>
    ) => {
      const before = await read();
      try {
        contentSize('accessibility-extra-extra-extra-large');
        await pause(1500);
        expectGrown(await read(), before);
      } finally {
        contentSize('large');
      }
      await pause(1500);
      const after = await read();
      if (JSON.stringify(after) !== JSON.stringify(before)) {
        throw new Error(
          `Back at the default size ${JSON.stringify(after)}, was ${JSON.stringify(before)}`
        );
      }
    };

    await selectDemo('Checkbox & Radio Group');
    await scrollToId('radio-sort-rating');
    await atLargestSize(heights);

    await element(by.id('demo-scroll')).scrollTo('top');
    await selectDemo('Switch');
    await scrollToId('switch-small');
    await atLargestSize(async () => ({
      small: await heightOf('switch-small'),
    }));
  });

  it('should test Floating Action Button functionality', async () => {
    await selectDemo('Floating Action Button');
    await expect(element(by.id('fab-regular'))).toBeVisible();
    await expectLabel('fab-regular', 'Add (regular)');

    // Every size is a native button that reports presses
    for (const size of ['small', 'regular', 'medium', 'large']) {
      await element(by.id(`fab-${size}`)).tap();
      await expectText('fab-last-pressed', size);
      await pause(300);
    }

    // The extended button shrinks to its icon and extends again; the view
    // follows the button's width
    await scrollToId('fab-extended-switch');
    await expectLabel('fab-extended', 'Compose');
    const extendedWidth = await widthOf('fab-extended');
    await element(by.id('fab-extended-switch')).tap();
    await waitForWidth('fab-extended', (w) => w < extendedWidth * 0.7);
    await element(by.id('fab-extended')).tap();
    await expectText('fab-last-pressed', 'compose');
    // A long press reports the long press, and not a press when it lifts
    await element(by.id('fab-extended')).longPress(1200);
    await pause(500);
    await expectText('fab-last-pressed', 'compose (long press)');
    await element(by.id('fab-extended-switch')).tap();
    await waitForWidth('fab-extended', (w) => w >= extendedWidth - 1);

    // Custom colors, then disabled buttons don't report presses
    await element(by.id('fab-styled-switch')).tap();
    await pause(700);
    await element(by.id('fab-regular')).tap();
    await expectText('fab-last-pressed', 'regular');
    await scrollToId('fab-disabled-switch');
    await element(by.id('fab-disabled-switch')).tap();
    await pause(500);
    await element(by.id('fab-extended')).tap();
    await pause(500);
    await element(by.id('fab-extended')).longPress(1200);
    await pause(500);
    await expect(element(by.id('fab-last-pressed'))).toHaveText('regular');
    await element(by.id('fab-disabled-switch')).tap();
    await element(by.id('fab-styled-switch')).tap();
    await pause(500);

    // Scrolling the feed down shrinks the linked button (the same Compose
    // button as above), scrolling back up extends it
    if (isAndroid()) {
      await scrollToId('fab-feed');
      await element(by.id('demo-scroll')).scroll(200, 'down');
    } else {
      // Drag the page from the top of the screen: the feed fills the middle
      // and would take the swipe
      await element(by.id('demo-scroll')).scrollTo('bottom', 0.5, 0.15);
    }
    await pause(400);
    await element(by.id('fab-feed')).scroll(300, 'down', NaN, 0.5);
    await waitForWidth('fab-scroll', (w) => w < extendedWidth * 0.7);
    await element(by.id('fab-feed')).swipe('down', 'slow', 0.4, 0.5, 0.3);
    await waitForWidth('fab-scroll', (w) => w >= extendedWidth - 1);
    await element(by.id('fab-scroll')).tap();
    await expectText('fab-last-pressed', 'scroll');
    await pause(600);
  });

  it('should test Floating Toolbar functionality', async () => {
    await selectDemo('Floating Toolbar');
    await expect(element(by.id('toolbar'))).toBeVisible();

    // Toolbar actions are native buttons inside the native container
    await element(by.id('toolbar-share')).tap();
    await pause(400);
    await expect(element(by.id('toolbar-last-action'))).toHaveText('share');

    await element(by.id('toolbar-delete')).tap();
    await pause(400);
    await expect(element(by.id('toolbar-last-action'))).toHaveText('delete');

    await element(by.id('toolbar-send')).tap();
    await pause(400);
    await expect(element(by.id('toolbar-last-action'))).toHaveText('send');

    // Vertical orientation, tint, and (Android) the vibrant variant
    await element(by.id('vertical-switch')).tap();
    await pause(1000);
    await element(by.id('toolbar-edit')).tap();
    await pause(400);
    await expect(element(by.id('toolbar-last-action'))).toHaveText('edit');
    await element(by.id('vertical-switch')).tap();
    await pause(800);

    await element(by.id('tinted-switch')).tap();
    await pause(1000);
    await element(by.id('tinted-switch')).tap();
    await pause(600);

    if (isAndroid()) {
      await element(by.text('Vibrant')).atIndex(0).tap();
      await pause(1000);
      await element(by.text('Standard')).atIndex(0).tap();
      await pause(600);
    }

    // A SegmentedControl inside a toolbar: the view switcher
    await scrollToId('view-toolbar');
    await tapSegment('Months');
    await pause(600);
    await expect(element(by.id('toolbar-last-view'))).toHaveText('months');
    await tapSegment('Years');
    await pause(600);
    await expect(element(by.id('toolbar-last-view'))).toHaveText('years');
    await tapSegment('All');
    await pause(600);

    // A toolbar linked to a ScrollView. Scroll the page from its upper part:
    // a swipe starting on the nested ScrollView would scroll that instead
    await waitFor(
      element(
        by.id(isAndroid() ? 'hide-on-scroll-switch' : 'edge-effect-picker')
      )
    )
      .toBeVisible()
      .whileElement(by.id('demo-scroll'))
      .scroll(200, 'down', 0.5, 0.2);
    if (!isAndroid()) {
      // iOS 26 scroll edge effects under the toolbar, and interactive glass
      for (const effect of ['Soft', 'Hard', 'Hidden', 'Automatic']) {
        await tapSegment(effect);
        await pause(500);
      }
      await element(by.id('interactive-glass-switch')).tap();
      await pause(400);
    }

    // Hide on scroll: away while the content scrolls down, back as it
    // scrolls up, and usable again
    await element(by.id('hide-on-scroll-switch')).tap();
    await pause(400);
    await element(by.id('toolbar-feed')).scroll(250, 'down', 0.5, 0.4);
    await waitFor(element(by.id('feed-toolbar-share')))
      .not.toBeVisible()
      .withTimeout(3000);
    await element(by.id('toolbar-feed')).scroll(100, 'up', 0.5, 0.4);
    await waitFor(element(by.id('feed-toolbar-share')))
      .toBeVisible()
      .withTimeout(3000);
    await element(by.id('feed-toolbar-edit')).tap();
    await expectText('feed-last-action', 'edit');
  });

  it('should test Glass Disclosure functionality', async () => {
    await selectDemo('Glass Disclosure');
    const panelRow = element(by.id('disclosure-row-members'));
    const open = async () => {
      await element(by.id('disclosure-pill')).tap();
      // The content fades in once the glass has grown
      await waitFor(panelRow).toBeVisible().withTimeout(5000);
      await expectText('disclosure-last-event', 'Expanded');
    };
    // The header buttons on either side of the closed pill: nothing of the
    // disclosure covers them (#148)
    const headerButtons = [
      element(by.id('disclosure-header-channels')),
      element(by.id('disclosure-header-search')),
    ];
    const expectHeaderVisible = async () => {
      for (const button of headerButtons) {
        await waitFor(button).toBeVisible().withTimeout(5000);
      }
    };
    const expectClosed = async () => {
      await expectText('disclosure-last-event', 'Collapsed');
      await waitFor(element(by.id('disclosure-pill')))
        .toBeVisible()
        .withTimeout(5000);
      await expect(panelRow).not.toExist();
      await expectHeaderVisible();
    };

    await expectHeaderVisible();
    await headerButtons[0]!.tap();
    await expectText('disclosure-last-event', 'Channels');
    await headerButtons[1]!.tap();
    await expectText('disclosure-last-event', 'Search');

    // The pill opens into a panel of React content
    await expectLabel('disclosure-pill', 'concept-plans, 5 members • 3 tabs');
    await open();
    await panelRow.tap();
    await expectText('disclosure-last-event', 'Members');
    await element(by.id('disclosure-notifications')).tap();
    await expectText('disclosure-last-event', 'Notifications off');

    // The close button (a Button, labeled by closeAccessibilityLabel)
    await expectLabel('disclosure-close', 'Close');
    await element(by.id('disclosure-close')).tap();
    await expectClosed();

    // A tap on the backdrop, below the panel
    await open();
    await element(by.id('disclosure-stage')).tap({ x: 40, y: 500 });
    await expectClosed();

    // Controlled: the app opens the panel too
    await element(by.id('disclosure-open')).tap();
    await waitFor(panelRow).toBeVisible().withTimeout(5000);
    await expectText('disclosure-last-event', 'Expanded');
    await element(by.id('disclosure-close')).tap();
    await expectClosed();

    // Android back
    if (isAndroid()) {
      await open();
      await device.pressBack();
      await expectClosed();
    }
  });

  // iOS: at the largest text size the pill stays between the header's
  // buttons (pillStyle), which stay tappable, and its title is capped
  // (maxFontSizeMultiplier)
  it('should test Glass Disclosure at large text sizes', async () => {
    if (isAndroid()) {
      return;
    }
    await selectDemo('Glass Disclosure');
    const contentSize = (size: string) =>
      execSync(`xcrun simctl ui ${device.id} content_size ${size}`);
    const expectPillBetweenButtons = async () => {
      const pill = await frameOf(by.id('disclosure-pill'));
      const leading = await frameOf(by.id('disclosure-header-channels'));
      const trailing = await frameOf(by.id('disclosure-header-search'));
      if (
        pill.x < leading.x + leading.width ||
        pill.x + pill.width > trailing.x
      ) {
        throw new Error(
          `Pill ${JSON.stringify(pill)} overlaps the header buttons ` +
            `${JSON.stringify(leading)} and ${JSON.stringify(trailing)}`
        );
      }
      return pill;
    };
    const defaultPill = await expectPillBetweenButtons();
    try {
      contentSize('accessibility-extra-extra-extra-large');
      await pause(1500);
      // The header buttons stay tappable. Each tap is a React render that
      // leaves the pill alone: on React Native < 0.87 such a render brought
      // back the pill's text measured at the old size until the library
      // remounted its Text on a text-size change (react/react-native#57512)
      await element(by.id('disclosure-header-search')).tap();
      await expectText('disclosure-last-event', 'Search');
      await element(by.id('disclosure-header-channels')).tap();
      await expectText('disclosure-last-event', 'Channels');
      const pill = await expectPillBetweenButtons();
      // 1.5x: two title lines and the subtitle, not the 3.6x of AX5
      if (
        pill.height <= defaultPill.height ||
        pill.height > defaultPill.height * 2.5
      ) {
        throw new Error(
          `The pill is ${pill.height}pt tall (${defaultPill.height} at the default size): expected it to grow up to 1.5x text`
        );
      }
    } finally {
      contentSize('large');
    }
    await pause(1500);
    await expectPillBetweenButtons();
  });

  // #235: the account title's disclosure indicator (pillIndicator) is on the
  // closed pill, after the title and centered on it, and is gone while the
  // panel is open
  it('should test Glass Disclosure pill indicator', async () => {
    await selectDemo('Glass Disclosure');
    const indicator = element(by.id('disclosure-indicator'));
    const panelRow = element(by.id('disclosure-row-members'));
    const expectIndicatorOnPill = async () => {
      await waitFor(indicator).toExist().withTimeout(5000);
      const pill = await frameOf(by.id('disclosure-pill'));
      const frame = await frameOf(by.id('disclosure-indicator'));
      const middle = (f: typeof frame) => f.y + f.height / 2;
      if (
        frame.width <= 0 ||
        frame.x < pill.x + pill.width / 2 ||
        frame.x + frame.width > pill.x + pill.width ||
        Math.abs(middle(frame) - middle(pill)) > pill.height * 0.1
      ) {
        throw new Error(
          `The indicator ${JSON.stringify(frame)} isn't at the end of the ` +
            `pill ${JSON.stringify(pill)}, centered on its title`
        );
      }
    };

    // The channel card has none
    await expect(indicator).not.toExist();
    await scrollToId('disclosure-account-switch');
    await element(by.id('disclosure-account-switch')).tap();
    await scrollToId('disclosure-header-channels', 'up');
    await pause(800);
    await expectIndicatorOnPill();

    await element(by.id('disclosure-pill')).tap();
    await waitFor(panelRow).toBeVisible().withTimeout(5000);
    await expect(indicator).not.toExist();
    await element(by.id('disclosure-close')).tap();
    await expectText('disclosure-last-event', 'Collapsed');
    await expectIndicatorOnPill();
  });

  // #212: in a navigation-bar slot the pill's title stays on one line
  // (pillNumberOfLines={1}). At AX5 on iOS and font scale 2.0 on Android,
  // capped at 1.5x, the pill is no taller than at the default size and stays
  // clear of the first message under the header, and its label is still the
  // full title. With the default two lines the title wraps and overlaps it.
  // On Android a font scale change restarts the activity, so the demo is set
  // up again after each change.
  it('should test Glass Disclosure one-line pill at large text sizes', async () => {
    const title = 'Traditional IRA Rollover (*6789)';
    const toggle = async (testID: string) => {
      await scrollToId(testID);
      await element(by.id(testID)).tap();
      // Back up to the header, without scrolling a page already at the top
      await scrollToId('disclosure-header-channels', 'up');
      await pause(800);
    };
    const showAccount = async () => {
      await waitFor(element(by.id('demo-picker')))
        .toBeVisible()
        .withTimeout(10000);
      await selectDemo('Glass Disclosure');
      await toggle('disclosure-account-switch');
      await toggle('disclosure-one-line-switch');
      await expectLabel('disclosure-pill', title);
    };
    // The pill's frame, whether it ends above the first message, and its
    // indicator (#235), which the truncating title leaves inside the pill
    const measure = async () => {
      const pill = await frameOf(by.id('disclosure-pill'));
      const message = await frameOf(by.id('disclosure-first-message'));
      const indicator = await frameOf(by.id('disclosure-indicator'));
      if (
        indicator.x < pill.x ||
        indicator.x + indicator.width > pill.x + pill.width
      ) {
        throw new Error(
          `The indicator ${JSON.stringify(indicator)} is outside the pill ${JSON.stringify(pill)}`
        );
      }
      return { pill, indicator, clear: pill.y + pill.height <= message.y };
    };
    const textSize = (large: boolean) =>
      isAndroid()
        ? execSync(
            `"${adbPath()}" -s ${device.id} shell settings put system font_scale ${large ? '2.0' : '1.0'}`
          )
        : execSync(
            `xcrun simctl ui ${device.id} content_size ${large ? 'accessibility-extra-extra-extra-large' : 'large'}`
          );

    await showAccount();
    const normal = await measure();
    if (!normal.clear) {
      throw new Error(
        `At the default size the pill ${JSON.stringify(normal.pill)} overlaps the first message`
      );
    }
    try {
      textSize(true);
      if (isAndroid()) {
        await device.launchApp({ newInstance: true });
        await showAccount();
      } else {
        await pause(1500);
      }
      // One line: the header row's height, above the first message
      const large = await measure();
      if (large.pill.height > normal.pill.height + 1 || !large.clear) {
        throw new Error(
          `At the largest text size the one-line pill is ${JSON.stringify(large.pill)} ` +
            `(${JSON.stringify(normal.pill)} at the default size), clear of the first message: ${large.clear}`
        );
      }
      await expectLabel('disclosure-pill', title);
      // The indicator grows with the title, up to its 1.5x cap
      if (
        large.indicator.height <= normal.indicator.height ||
        large.indicator.height > normal.indicator.height * 1.6
      ) {
        throw new Error(
          `The indicator is ${large.indicator.height} tall at the largest text size ` +
            `(${normal.indicator.height} at the default size): expected 1.5x`
        );
      }

      // Two lines, the default: taller, over the first message
      await toggle('disclosure-one-line-switch');
      const wrapped = await measure();
      if (wrapped.pill.height <= large.pill.height || wrapped.clear) {
        throw new Error(
          `With two lines the pill is ${JSON.stringify(wrapped.pill)}: expected it to wrap over the first message`
        );
      }
      await expectLabel('disclosure-pill', title);
    } finally {
      textSize(false);
    }
    if (isAndroid()) {
      await device.launchApp({ newInstance: true });
    } else {
      await pause(1500);
    }
  });

  // #267: a ScrollView in a panel capped by panelStyle's maxHeight is cut to
  // the panel and scrolls to its last row. Before, the views between the
  // panel and the list didn't shrink, so the list ran past the panel's
  // clipped edge and its last rows couldn't be reached.
  it('should test Glass Disclosure capped panel scrolling', async () => {
    await selectDemo('Glass Disclosure');
    const list = element(by.id('capped-disclosure-list'));
    const lastRow = element(by.id('capped-disclosure-row-add'));
    // The whole stage on screen: the panel opens down across it
    await scrollToId('capped-disclosure-pill');
    await element(by.id('demo-scroll')).scrollTo('bottom');
    await element(by.id('capped-disclosure-pill')).tap();
    // All of the list shows: it ends at the panel's cap, under the header.
    // Before, it ran past the panel's bottom edge by the header's height,
    // which clipped its last rows out of reach
    await waitFor(list).toBeVisible(100).withTimeout(5000);
    await expect(lastRow).not.toBeVisible();

    await waitFor(lastRow)
      .toBeVisible()
      .whileElement(by.id('capped-disclosure-list'))
      .scroll(150, 'down');
    await lastRow.tap();
    await expectText('disclosure-last-event', 'Add channel');

    await element(by.id('capped-disclosure-close')).tap();
    await waitFor(lastRow).not.toExist().withTimeout(5000);
    await waitFor(element(by.id('capped-disclosure-pill')))
      .toBeVisible()
      .withTimeout(5000);
  });

  it('should test Progress Indicator functionality', async () => {
    await selectDemo('Progress Indicator');

    // The view with the testID is the one with the label and the value
    const expectProgress = async (testID: string, value: string) => {
      await waitFor(element(by.id(testID)))
        .toHaveValue(value)
        .withTimeout(8000);
    };
    // iOS reads the value out as a percentage ("busy" while
    // indeterminate); Android as a range, which Detox doesn't report, so
    // the demo's own value text stands in there
    const expectPercent = async (percent: string) => {
      await expectText('progress-value', percent);
      if (!isAndroid()) {
        await expectProgress(
          'progress-linear',
          percent === 'indeterminate' ? 'busy' : percent
        );
      }
    };

    const bar = element(by.id('progress-linear'));
    await expect(bar).toBeVisible();
    await expect(bar).toHaveLabel('Upload');
    await expectPercent('40%');

    // Value changes, and back to indeterminate
    await element(by.id('progress-set-100')).tap();
    await expectPercent('100%');
    await element(by.id('progress-set-0')).tap();
    await expectPercent('0%');
    await element(by.id('progress-set-indeterminate')).tap();
    await expectPercent('indeterminate');
    await expect(bar).toBeVisible();

    // A simulated upload animates from 0 to 100%
    await element(by.id('progress-simulate')).tap();
    await waitFor(element(by.id('progress-value')))
      .toHaveText('100%')
      .withTimeout(15000);
    await expectPercent('100%');

    await expect(element(by.id('progress-indeterminate'))).toHaveLabel(
      'Loading feed'
    );

    // Step progress: a segmented bar
    await scrollToId('progress-step-next');
    const steps = element(by.id('progress-steps'));
    await expect(steps).toBeVisible();
    // The demo reads the step out instead of the percentage. React Native
    // writes a text value into the content description on Android
    const expectStep = async (step: number) => {
      await expectText('progress-step-value', `${step} of 5`);
      if (isAndroid()) {
        await waitFor(steps)
          .toHaveLabel(`Checkout, Step ${step} of 5`)
          .withTimeout(8000);
      } else {
        await expect(steps).toHaveLabel('Checkout');
        await expectProgress('progress-steps', `Step ${step} of 5`);
      }
    };
    await expectStep(2);
    await element(by.id('progress-step-next')).tap();
    await expectStep(3);
    await element(by.id('progress-step-back')).tap();
    await element(by.id('progress-step-back')).tap();
    await expectStep(1);

    // Circular, loading and colored indicators render with their labels
    for (const [testID, label] of [
      ['progress-circular-small', 'Small spinner'],
      ['progress-circular-large', 'Large spinner'],
      ['progress-circular', 'Download'],
      ['progress-circular-wavy', 'Wavy download'],
      ['progress-loading', 'Loading'],
      ['progress-loading-contained', 'Loading (contained)'],
      ['progress-colors-circular', 'Custom colors ring'],
    ] as const) {
      await scrollToId(testID);
      await expect(element(by.id(testID))).toHaveLabel(label);
    }
    if (!isAndroid()) await expectProgress('progress-circular', '100%');
  });

  itOnIOS('should test Liquid Glass functionality', async () => {
    // Navigate to LiquidGlass tab
    await selectDemo('Liquid Glass');

    // Take initial screenshot of the glass effect
    await device.takeScreenshot('liquid-glass-initial');

    // Verify we're on the LiquidGlass demo
    await expect(element(by.id('liquid-glass-demo'))).toBeVisible();
    await pause(500);

    // Test iOS-only interactions
    if (!isAndroid()) {
      // Long press the main glass card to show interactive effect
      await element(by.id('liquid-glass-demo')).longPress(800);
      await pause(300);

      // Long press the small glass card
      await element(by.id('liquid-glass-demo-2')).longPress(600);
      await pause(300);

      // Long press main glass card again
      await element(by.id('liquid-glass-demo')).longPress(800);
      await pause(300);
      // Change effect to "Clear"
      try {
        await selectMenuOption('effect-menu', 'Clear');
        await pause(500);
        await device.takeScreenshot('liquid-glass-clear-effect');
      } catch {
        // Menu might not be accessible
      }

      // Long press glass cards with clear effect
      await element(by.id('liquid-glass-demo')).longPress(800);
      await pause(300);
      await element(by.id('liquid-glass-demo-2')).longPress(600);
      await pause(300);

      // Change color scheme to "Dark"
      try {
        await selectMenuOption('color-scheme-menu', 'Dark');
        await pause(500);
        await device.takeScreenshot('liquid-glass-dark-mode');
      } catch {
        // Menu might not be accessible
      }

      // Long press glass cards in dark mode
      await element(by.id('liquid-glass-demo')).longPress(800);
      await pause(300);

      // Change tint color to "Blue"
      try {
        await selectMenuOption('tint-color-menu', 'Blue');
        await pause(500);
        await device.takeScreenshot('liquid-glass-blue-tint');
      } catch {
        // Menu might not be accessible
      }

      // Long press glass cards with blue tint
      await element(by.id('liquid-glass-demo')).longPress(800);
      await pause(300);
      await element(by.id('liquid-glass-demo-2')).longPress(600);
      await pause(300);

      // Change effect back to "Regular"
      try {
        await selectMenuOption('effect-menu', 'Regular');
        await pause(500);
      } catch {
        // Menu might not be accessible
      }

      // Final long presses on glass cards
      await element(by.id('liquid-glass-demo')).longPress(800);
      await pause(300);
      await element(by.id('liquid-glass-demo-2')).longPress(600);
      await pause(300);
    }

    // Take final screenshot
    await device.takeScreenshot('liquid-glass-final');
  });

  // Split from the flow above, which took 79-97 s on CI's iOS simulator
  // and over 120 s on a slow runner
  itOnIOS('should test Liquid Glass container and corners', async () => {
    await selectDemo('Liquid Glass');

    // LiquidGlassContainer: a button materializes out of the group, the
    // first one widens, and both morph back
    await scrollToId('glass-expand-switch');
    await element(by.id('glass-extra-switch')).tap();
    await waitFor(element(by.id('glass-extra')))
      .toBeVisible()
      .withTimeout(3000);
    await element(by.id('glass-expand-switch')).tap();
    await waitFor(element(by.text('♥ Favorite')))
      .toBeVisible()
      .withTimeout(3000);
    await pause(600);
    await element(by.id('glass-extra-switch')).tap();
    await waitFor(element(by.id('glass-extra')))
      .not.toExist()
      .withTimeout(3000);
    await element(by.id('glass-expand-switch')).tap();
    await pause(600);

    // The system spacing keeps them apart; then the demo's 24 again
    await selectMenuOption('spacing-menu', 'Default');
    await pause(800);
    await selectMenuOption('spacing-menu', '24');
    await pause(600);

    // Concentric and capsule corners
    await scrollToId('corner-capsule');
    await expect(element(by.id('corner-concentric'))).toBeVisible();
  });

  // A header and a footer of the app's own over a ScrollView, with the iOS 26
  // scroll edge effect under them (#280)
  itOnIOS('should test Scroll Edge Bar', async () => {
    await selectDemo('Scroll Edge Bar');
    await expect(element(by.id('scroll-edge-supported'))).toHaveText(
      iosMajorVersion() >= 26 ? 'supported' : 'not supported'
    );
    await device.takeScreenshot('scroll-edge-bar-at-rest');

    // The bars' children lay out and take taps as in a View
    await element(by.id('scroll-edge-compose')).tap();
    await expect(element(by.id('scroll-edge-last-action'))).toHaveText(
      'compose'
    );

    // Content under both bars, then at the end
    await element(by.id('scroll-edge-feed')).scroll(200, 'down', 0.5, 0.6);
    await pause(400);
    await device.takeScreenshot('scroll-edge-bar-scrolled');
    await element(by.id('scroll-edge-reply')).tap();
    await expect(element(by.id('scroll-edge-last-action'))).toHaveText('reply');
    await element(by.id('scroll-edge-feed')).scroll(1200, 'down', 0.5, 0.6);
    await pause(400);
    await device.takeScreenshot('scroll-edge-bar-at-end');

    // Style and hideAtRest change in place
    await scrollToId('scroll-edge-style-picker');
    await tapSegment('Hard');
    await element(by.id('scroll-edge-hide-at-rest')).tap();
    await pause(400);
    await device.takeScreenshot('scroll-edge-bar-hard');
    await element(by.id('scroll-edge-archive')).tap();
    await expect(element(by.id('scroll-edge-last-action'))).toHaveText(
      'archive'
    );
  });

  it('should test Text Field functionality', async () => {
    await selectDemo('Text Field');
    await expect(element(by.id('field-name'))).toBeVisible();

    // Typing is a native edit reported through onChangeText. On iOS the
    // keyboard covers the buttons below, so a field is left through its
    // return key, which submits and blurs it.
    await typeInto('field-name', 'Ada');
    await expectText('field-name-value', 'Ada');
    if (!isAndroid()) {
      await expectText('field-last-event', 'focus: name');
      await pressReturn('field-name');
      await expectText('field-last-event', 'blur: name');
    }

    // A controlled value from JS reaches the native field
    await scrollToId('field-set');
    await element(by.id('field-set')).tap();
    await expectText('field-name-value', 'Grace Hopper');
    await expect(inputOf('field-name')).toHaveText('Grace Hopper');

    // Ref methods: focus, blur, then clear
    await scrollToId('field-focus');
    await element(by.id('field-focus')).tap();
    await pause(1200);
    await expectText('field-last-event', 'focus: name');
    await pressReturn('field-name');
    await expectText('field-last-event', 'blur: name');
    await scrollToId('field-clear');
    await element(by.id('field-clear')).tap();
    await expectText('field-name-value', '(empty)');

    // Validation: the error appears once the email field is left
    await scrollToId('field-email', 'up');
    if (isAndroid()) {
      // Focus it so that leaving it is a blur
      await inputOf('field-email').tap();
      await pause(800);
    }
    await typeInto('field-email', 'not-an-email');
    await pressReturn('field-email');
    // The error takes the supporting text's place, on the line's testID
    await expectText('field-email-line', 'Enter a valid email address');

    // A password with its toggle. On iOS the keyboard's prediction bar would
    // cover the toggle where the field sits; bring the field up first.
    if (!isAndroid()) {
      await element(by.id('demo-scroll')).scroll(250, 'down');
      await pause(400);
    }
    await scrollToId('field-password');
    await typeInto('field-password', 'hunter2');
    await element(by.label('Show password')).atIndex(0).tap();
    await pause(900);
    if (!isAndroid()) {
      await pressReturn('field-password');
    }

    // A reserved line under the field shows the error by its testID
    await scrollToId('field-invite');
    await typeInto('field-invite', 'AB');
    await expectText('field-invite-line', 'Invite codes have 6 characters');
    if (!isAndroid()) {
      await pressReturn('field-invite');
    }
  });

  // The fields below the Validation section: their own flow, since one flow
  // for the whole demo ran close to the 120 s test timeout on CI's slower
  // simulator
  it('should test Text Field affixes, variants and read-only fields', async () => {
    await selectDemo('Text Field');
    await expect(element(by.id('field-name'))).toBeVisible();

    // Affixes, and a multi-line field that grows with its counter
    await scrollToId('field-amount');
    await typeInto('field-amount', '42.50');
    if (!isAndroid()) {
      await pressReturn('field-amount');
    }
    await scrollToId('field-notes');
    await typeInto('field-notes', 'First line\nSecond line');
    await pause(700);

    // Leaving the multi-line field on iOS: a drag on the scroll view, which
    // dismisses the keyboard (and blurs the field) as it does for a
    // TextInput; the swipe starts near the top, above the keyboard.
    if (!isAndroid()) {
      await element(by.id('demo-scroll')).scroll(120, 'down', NaN, 0.15);
      await pause(700);
    }

    await scrollToId('editable-switch');

    if (isAndroid()) {
      // Material variants
      await scrollToId('filled-switch');
      await element(by.id('filled-switch')).tap();
      await pause(900);
      await scrollToId('dense-switch');
      await element(by.id('dense-switch')).tap();
      await pause(900);
      await scrollToId('filled-switch');
      await element(by.id('filled-switch')).tap();
      await pause(600);
      await scrollToId('dense-switch');
      await element(by.id('dense-switch')).tap();
      await pause(600);
      // The platform EditText, then back to Material
      await scrollToId('material-switch');
      await element(by.id('material-switch')).tap();
      await pause(900);
      await element(by.id('material-switch')).tap();
      await pause(600);
    }

    await scrollToId('editable-switch');

    // A read-only field with onPress acts as a button, and its trailing
    // icon has its own testID
    await scrollToId('field-due');
    await element(by.id('field-due')).tap();
    await expectText('field-last-event', 'press: due');
    await expect(element(by.id('field-due'))).toHaveText('Tomorrow');
    await element(by.id('field-due-icon')).tap();
    await expectText('field-last-event', 'icon: due');

    // Brand colors with an error showing: errorColor reaches the message,
    // the outline and, on Android 10 and later, the cursor (#266)
    await scrollToId('field-brand');
    await typeInto('field-brand', 'Thirteen char');
    await expect(element(by.text('Twelve characters at most'))).toBeVisible();
    if (!isAndroid()) {
      await pressReturn('field-brand');
    }
    await expectText('field-last-event', 'icon: due');

    // A non-editable field ignores taps
    await element(by.id('editable-switch')).tap();
    await pause(700);
    await scrollToId('field-name', 'up');
    await inputOf('field-name').tap();
    await pause(500);
    // No focus event: the last one is still the icon press above
    await expectText('field-last-event', 'icon: due');
  });

  // A tap on a field's label focuses it, as a tap anywhere on a text field
  // cell does in Settings and Contacts; a disabled field ignores it
  itOnIOS('should test Text Field label taps focus the field', async () => {
    await selectDemo('Text Field');
    const first = inputOf('field-first-name');
    const middle = inputOf('field-middle-name');
    const last = inputOf('field-last-name');
    await expect(middle).toBeVisible();

    // FormSection rows: the leading label of an empty row, then of the
    // other rows while a field is focused
    await element(by.text('Middle')).tap();
    await expect(middle).toBeFocused();
    await element(by.text('First')).tap();
    await expect(first).toBeFocused();
    await expect(middle).not.toBeFocused();
    await element(by.text('Last')).tap();
    await expect(last).toBeFocused();
    await pressReturn('field-last-name');
    await expect(last).not.toBeFocused();

    // A label above the field, outside a FormSection. The section header
    // "Name" is React Native text, not a UILabel.
    const nameLabel = element(by.text('Name').and(by.type('UILabel')));
    await nameLabel.tap();
    await expect(inputOf('field-name')).toBeFocused();
    await expectText('field-last-event', 'focus: name');
    await pressReturn('field-name');
    await expectText('field-last-event', 'blur: name');

    // Not editable: the label taps do nothing
    await scrollToId('editable-switch');
    await element(by.id('editable-switch')).tap();
    await pause(700);
    await scrollToId('field-middle-name', 'up');
    await element(by.text('Middle')).tap();
    await pause(500);
    await expect(middle).not.toBeFocused();
    await nameLabel.tap();
    await pause(500);
    await expect(inputOf('field-name')).not.toBeFocused();
    await expectText('field-last-event', 'blur: name');
  });

  // The Keyboard section: its own flow, since the Text Field flow is already
  // long on CI's slower emulator and simulator
  it('should test Text Field keyboard features', async () => {
    await selectDemo('Text Field');
    await expect(element(by.id('field-name'))).toBeVisible();

    // iOS: the number pad's toolbar steps the value, and Done dismisses it
    if (!isAndroid()) {
      await liftField('field-quantity', 'field-select-word');
      await inputOf('field-quantity').tap();
      await waitFor(element(by.id('toolbar-plus')))
        .toBeVisible()
        .withTimeout(4000);
      await element(by.id('toolbar-plus')).tap();
      await expect(inputOf('field-quantity')).toHaveText('2');
      await element(by.id('toolbar-done')).tap();
      await expectText('field-last-event', 'blur: quantity');
    }

    // A chat composer (submitBehavior 'submit'): return sends, and on iOS
    // the field keeps focus and the keyboard stays up. Android types the
    // return with a tap that focuses the field, and without a hardware
    // keyboard (CI) the soft keyboard then stays over the list, where the
    // scrolls start, so this is the flow's last step.
    await liftField('field-chat');
    await typeInto('field-chat', 'Hello');
    await inputOf('field-chat').tapReturnKey();
    await expectText('field-chat-sent', 'Hello');
    await expect(inputOf('field-chat')).toHaveText('');
    if (!isAndroid()) {
      await expectText('field-last-event', 'focus: chat');
    }
  });

  // Android: a label too long for one line wraps instead of ending in "…",
  // and the input grows for it, at the default font scale and at 2.0. The
  // fields' inputs carry the testIDs; the long label's is a line taller than
  // the one-line label's (two lines against one, then three against two),
  // where they were the same height while labels were cut at one line. A
  // font scale change restarts the activity, so the demo is opened again.
  // iOS: ios.minimumFontScale shrinks a long single-line value to fit its
  // field (UITextField.adjustsFontSizeToFitWidth), so the whole address
  // shows; off, it keeps its size and is cut off with an ellipsis
  itOnIOS('should test Text Field long values shrink to fit', async () => {
    await selectDemo('Text Field');
    await expect(element(by.id('field-name'))).toBeVisible();
    await scrollToId('field-long-value-shrink');
    // The height of the value's ink in the field
    const ink = async (label: string) => {
      await pause(800);
      const image = await readScreenshot(await device.takeScreenshot(label));
      const page = await frameOf(by.id('demo-scroll'));
      const scale = image.width / (page.x * 2 + page.width);
      const { x, y, width, height } = await frameOf(by.id('field-long-value'));
      let top = Infinity;
      let bottom = -Infinity;
      for (let py = Math.round(y * scale); py < (y + height) * scale; py++) {
        for (let px = Math.round(x * scale); px < (x + width) * scale; px++) {
          const i = (py * image.width + px) * 4;
          // The label color's text on the light background
          if (image.data[i]! + image.data[i + 1]! + image.data[i + 2]! < 240) {
            top = Math.min(top, py);
            bottom = Math.max(bottom, py);
          }
        }
      }
      return bottom - top + 1;
    };
    const shrunk = await ink('long-value-shrunk');
    await element(by.id('field-long-value-shrink')).tap();
    const full = await ink('long-value-full');
    await element(by.id('field-long-value-shrink')).tap();
    const again = await ink('long-value-shrunk-again');
    // Shrunk, the glyphs are smaller (the demo's value fits at about 0.8);
    // the switch turns it off and on again
    if (!(shrunk < full * 0.92) || Math.abs(again - shrunk) > 1) {
      throw new Error(
        `Long value ink: ${JSON.stringify({ shrunk, full, again })}`
      );
    }
  });

  it('should test Text Field long labels on Android', async () => {
    if (!isAndroid()) {
      return;
    }
    const fontScale = (scale: string) =>
      execSync(
        `"${adbPath()}" -s ${device.id} shell settings put system font_scale ${scale}`
      );
    const expectWrapped = async (scale: string) => {
      await waitFor(element(by.id('demo-picker')))
        .toBeVisible()
        .withTimeout(10000);
      await selectDemo('Text Field');
      await scrollToId('field-long-leading');
      const long = await heightOf('field-long-label');
      const short = await heightOf('field-long-leading');
      if (long < short + 30) {
        throw new Error(
          `At font scale ${scale}: long label input ${long} px, short ${short} px; the long label didn't wrap`
        );
      }
    };
    await expectWrapped('1.0');
    try {
      fontScale('2.0');
      await device.launchApp({ newInstance: true });
      await expectWrapped('2.0');
    } finally {
      fontScale('1.0');
    }
    await device.launchApp({ newInstance: true });
  });

  // Selection events from native, and a selection set from JS: on iOS by a
  // keyboard toolbar button, on Android by the demo's button. A flow of its
  // own: with the keyboard features, it ran past CI's 120 s limit.
  it('should test Text Field selection', async () => {
    await selectDemo('Text Field');
    await expect(element(by.id('field-name'))).toBeVisible();
    await liftField('field-selection');
    if (isAndroid()) {
      await typeInto('field-selection', 'Hello there');
      await scrollToId('field-select-word');
      await element(by.id('field-select-word')).tap();
      await expectText('field-selection-value', '6–11');
      // New text puts the cursor at the start, which native reports; no
      // tap, so no keyboard
      await typeInto('field-selection', 'Hi there');
      await expectText('field-selection-value', '0–0');
    } else {
      await inputOf('field-selection').tap();
      await waitFor(element(by.id('toolbar-select-word')))
        .toBeVisible()
        .withTimeout(4000);
      await element(by.id('toolbar-select-word')).tap();
      await expectText('field-selection-value', '6–11');
      // Detox taps the field before typing, which puts the cursor at the end
      await inputOf('field-selection').typeText('!');
      await expectText('field-selection-value', '12–12');
      await element(by.id('toolbar-selection-done')).tap();
      await pause(500);
    }
  });

  // iOS: at an accessibility text size the leading labels of the Name form
  // move above their fields, as in Apple's lists, and back at the default
  // size. The size changes while the demo is open: the demo menu itself
  // clips at the accessibility sizes.
  const LONG_LABEL = 'Quantity (number of shares, units, or other measures)';
  // Search Field demo: the trailing action while empty, typing, the search
  // key, the clear button, a value from JS, the ref's focus and blur, and on
  // iOS the search bar's Cancel button
  it('should test Search Field functionality', async () => {
    await selectDemo('Search Field');
    await expect(element(by.id('search-field'))).toBeVisible();

    // The trailing action shows while the field is empty
    await element(by.id('search-camera')).tap();
    await expectText('search-last-event', 'camera');

    // Typing is a native edit reported through onChangeText
    await typeInto('search-field', 'co');
    await expectText('search-value', 'co');
    await expectText('search-matches', 'Coffee shop');
    // The clear button has taken the trailing action's place
    await expect(element(by.id('search-camera'))).not.toBeVisible();
    if (!isAndroid()) {
      await expectText('search-last-event', 'focus');
      // The search key submits and blurs
      await inputOf('search-field').tapReturnKey();
      await pause(700);
      await expectText('search-submitted', 'co');
      await expectText('search-last-event', 'blur');
      // UIKit shows the clear button while editing
      await inputOf('search-field').tap();
      await pause(500);
    }
    await element(by.label('Clear text')).atIndex(0).tap();
    await expectText('search-value', '(empty)');
    await expect(element(by.id('search-camera'))).toBeVisible();
    if (isAndroid()) {
      // Material's clear leaves the field focused, so the next tap outside
      // only dismisses the keyboard (the focus registry blurs the field), as
      // with a core TextInput
      await expectText('search-last-event', 'focus');
      await element(by.id('search-blur')).tap();
      await pause(700);
      await expectText('search-last-event', 'blur');
    } else {
      await inputOf('search-field').typeText('x');
      await inputOf('search-field').tapReturnKey();
      await pause(700);
      await expectText('search-last-event', 'blur');
    }

    // A controlled value from JS reaches the native field
    await element(by.id('search-set')).tap();
    await expectText('search-value', 'rent');
    await expect(inputOf('search-field')).toHaveText('rent');
    await expectText('search-matches', 'Rent');

    // Ref methods: focus, then leave (iOS: the search key, which also
    // submits; Android: the ref's blur), then clear
    await element(by.id('search-focus')).tap();
    await pause(1000);
    await expectText('search-last-event', 'focus');
    if (isAndroid()) {
      // The search key submits from the focused field
      await inputOf('search-field').tapReturnKey();
      await pause(700);
      await expectText('search-submitted', 'rent');
      await element(by.id('search-focus')).tap();
      await pause(800);
      await element(by.id('search-blur')).tap();
    } else {
      await inputOf('search-field').tapReturnKey();
      await expectText('search-submitted', 'rent');
    }
    await pause(700);
    await expectText('search-last-event', 'blur');
    await element(by.id('search-clear')).tap();
    await expectText('search-value', '(empty)');

    // iOS: Cancel clears the text, blurs and calls onCancel
    if (!isAndroid()) {
      await scrollToId('search-cancel-event');
      await typeInto('search-cancel-field', 'tea');
      await expectText('search-cancel-value', 'tea');
      await expectText('search-cancel-event', 'focus');
      // The bar's Cancel button (a glass ✕ since iOS 26) carries
      // "<testID>-cancel"
      await element(by.id('search-cancel-field-cancel')).tap();
      await pause(700);
      await expectText('search-cancel-value', '(empty)');
      await expectText('search-cancel-event', 'cancel');
    }

    // A read-only field is disabled
    await scrollToId('search-disabled');
    await expectDisabled('search-disabled');
  });

  // The field grows with the text size (iOS: changed while the app runs, so
  // the field re-measures; Android: the font scale), and maxFontSizeMultiplier
  // caps it
  it('should test Search Field at large text sizes', async () => {
    const measure = async () => {
      await scrollToId('search-capped');
      return {
        field: await heightOf('search-colors'),
        capped: await heightOf('search-capped'),
      };
    };
    const setLarge = (large: boolean) => {
      if (isAndroid()) {
        execSync(
          `"${adbPath()}" -s ${device.id} shell settings put system font_scale ${large ? '2.0' : '1.0'}`
        );
      } else {
        setContentSize(
          large ? 'accessibility-extra-extra-extra-large' : 'large'
        );
      }
    };
    await selectDemo('Search Field');
    const before = await measure();
    try {
      setLarge(true);
      if (isAndroid()) {
        await device.launchApp({ newInstance: true });
        await waitFor(element(by.id('demo-picker')))
          .toBeVisible()
          .withTimeout(10000);
        await selectDemo('Search Field');
      } else {
        await pause(1500);
      }
      const after = await measure();
      if (after.field < before.field * 1.3) {
        throw new Error(
          `The field didn't grow with the text size: ${before.field} -> ${after.field}`
        );
      }
      if (after.capped >= after.field) {
        throw new Error(
          `maxFontSizeMultiplier didn't cap the field: ${after.capped} vs ${after.field}`
        );
      }
    } finally {
      setLarge(false);
    }
    if (isAndroid()) await device.launchApp({ newInstance: true });
  });

  it('should test Text Field labels at large text sizes', async () => {
    if (isAndroid()) {
      return;
    }
    await selectDemo('Text Field');
    const contentSize = (size: string) =>
      execSync(`xcrun simctl ui ${device.id} content_size ${size}`);
    const expectLabelBeside = async (
      beside: boolean,
      text = 'First',
      fieldId = 'field-first-name'
    ) => {
      const caption = await frameOf(by.text(text));
      const field = await frameOf(by.id(fieldId));
      const above = caption.y + caption.height <= field.y + 1;
      const leftOf = caption.x + caption.width <= field.x + 1;
      if (beside ? !leftOf || above : !above) {
        throw new Error(
          `Label ${JSON.stringify(caption)}, field ${JSON.stringify(field)}: ` +
            `expected the label ${beside ? 'beside' : 'above'} the field`
        );
      }
    };
    await expectLabelBeside(true);
    // A leading label too wide for its column is above its field already
    await scrollToId('field-long-leading');
    await expectLabelBeside(
      false,
      'Description of the company',
      'field-long-leading'
    );
    // A grouped row (borderless, 50pt) whose text is capped at 1.5x
    await scrollToId('row-capped-leading');
    await expectLabelBeside(true, 'Account', 'field-capped-leading');
    const cappedRow = await frameOf(by.id('row-capped-leading'));
    if (Math.abs(cappedRow.height - 50) > 1) {
      throw new Error(`The leading row is ${cappedRow.height}pt tall, not 50`);
    }
    try {
      contentSize('accessibility-extra-extra-extra-large');
      await pause(1500);
      // The size setting stacks the label even though the cap keeps the
      // text below the accessibility sizes, and the row keeps its margins
      // above the label and below the field
      await expectLabelBeside(false, 'Account', 'field-capped-leading');
      const row = await frameOf(by.id('row-capped-leading'));
      const label = await frameOf(by.text('Account'));
      const input = await frameOf(by.id('field-capped-leading'));
      const top = label.y - row.y;
      const bottom = row.y + row.height - (input.y + input.height);
      if (top < 10 || bottom < 10 || Math.abs(top - bottom) > 2) {
        throw new Error(
          `Stacked row ${JSON.stringify(row)}, label ${JSON.stringify(label)}, ` +
            `field ${JSON.stringify(input)}: margins ${top} above, ${bottom} below`
        );
      }
      // A long label wraps instead of being cut off at one line. Frames
      // are read without scrolling: the page moves as the text grows.
      const long = await frameOf(by.text(LONG_LABEL));
      const field = await frameOf(by.id('field-long-label'));
      const line = await frameOf(by.text('First'));
      if (
        long.height < 2 * line.height - 1 ||
        long.y + long.height > field.y + 1
      ) {
        throw new Error(
          `Long label ${JSON.stringify(long)} over ${JSON.stringify(field)}: not wrapped above the field`
        );
      }
      await expectLabelBeside(false);
    } finally {
      contentSize('large');
    }
    await pause(1500);
    await expectLabelBeside(true);
    await expectLabelBeside(true, 'Account', 'field-capped-leading');
    const restored = await frameOf(by.id('row-capped-leading'));
    if (Math.abs(restored.height - 50) > 1) {
      throw new Error(
        `The leading row is ${restored.height}pt tall again, not 50`
      );
    }
  });

  // iOS: an empty multi-line field is as tall as its wrapped placeholder, at
  // the default text size and after a change to the largest one
  const LONG_PLACEHOLDER =
    'What happened, what you expected instead, and the steps that lead to it';
  it('should test Text Field placeholder at large text sizes', async () => {
    if (isAndroid()) {
      return;
    }
    await selectDemo('Text Field');
    await scrollToId('field-long-placeholder');
    const contentSize = (size: string) =>
      execSync(`xcrun simctl ui ${device.id} content_size ${size}`);
    const expectPlaceholderInside = async () => {
      const field = await frameOf(by.id('field-long-placeholder'));
      const placeholder = await frameOf(by.text(LONG_PLACEHOLDER));
      if (placeholder.y + placeholder.height > field.y + field.height + 1) {
        throw new Error(
          `Placeholder ${JSON.stringify(placeholder)} runs past the field ${JSON.stringify(field)}`
        );
      }
      return placeholder.height;
    };
    const line = (await frameOf(by.text('Report'))).height;
    const height = await expectPlaceholderInside();
    if (height < line * 1.5) {
      throw new Error(`The placeholder is ${height}pt tall: not wrapped`);
    }
    try {
      contentSize('accessibility-extra-extra-extra-large');
      await pause(1500);
      // Frames are read without scrolling: the page moves as the text grows
      await expectPlaceholderInside();
    } finally {
      contentSize('large');
    }
  });

  // iOS: the inset grouped card. At the default size the rows are 52pt
  // (iOS 26), the separators sit at their bottoms, inset to line up with the
  // labels, and a row that comes and goes brings its separator with it. At
  // the largest accessibility size the rows grow with their text, the
  // footer wraps, the separators stay at the row bottoms and the capped
  // header stops growing. Android renders the children as they are.
  it('should test Form Section rows at large text sizes', async () => {
    await selectDemo('Form Section');
    await expect(element(by.id('form-payee-header'))).toBeVisible();
    await expect(element(by.id('form-name'))).toBeVisible();
    if (isAndroid()) {
      await expect(element(by.id('form-overnight'))).toBeVisible();
      await expect(element(by.id('form-payee-footer'))).toExist();
      return;
    }
    const contentSize = (size: string) =>
      execSync(`xcrun simctl ui ${device.id} content_size ${size}`);
    const near = (a: number, b: number, what: string, tolerance = 1) => {
      if (Math.abs(a - b) > tolerance) {
        throw new Error(`${what}: ${a}, expected ${b}`);
      }
    };
    // Every separator at the bottom of its row and at the same inset; the
    // last row has none
    const expectSeparators = async (rows: number) => {
      const card = await frameOf(by.id('form-payee-card'));
      let inset: number | undefined;
      for (let index = 0; index < rows - 1; index++) {
        const row = await frameOf(by.id(`form-payee-row-${index}`));
        const line = await frameOf(by.id(`form-payee-separator-${index}`));
        near(
          line.y + line.height,
          row.y + row.height,
          `Separator ${index} end`
        );
        inset ??= line.x - card.x;
        near(line.x - card.x, inset, `Separator ${index} inset`);
      }
      await expect(
        element(by.id(`form-payee-separator-${rows - 1}`))
      ).not.toExist();
      return inset ?? 0;
    };

    const name = await frameOf(by.id('form-payee-row-0'));
    const overnight = await frameOf(by.id('form-payee-row-2'));
    near(name.height, 52, 'TextField row height');
    near(overnight.height, 52, 'Switch row height');
    const inset = await expectSeparators(4);
    // The leading label lines up with the separators
    const card = await frameOf(by.id('form-payee-card'));
    const label = await frameOf(by.text('Name'));
    near(label.x - card.x, inset, 'Label inset');

    // A row that comes and goes
    await element(by.id('form-memo-switch')).tap();
    await expect(element(by.id('form-memo'))).toBeVisible();
    await expectSeparators(5);
    await element(by.id('form-memo-switch')).tap();
    await expect(element(by.id('form-memo'))).not.toExist();
    await expectSeparators(4);

    const footer = await frameOf(by.id('form-payee-footer'));
    const capped = await frameOf(by.id('form-delivery-header'));
    try {
      contentSize('accessibility-extra-extra-extra-large');
      await pause(1500);
      // Frames are read without scrolling: the page moves as the text grows
      const bigOvernight = await frameOf(by.id('form-payee-row-2'));
      if (bigOvernight.height < overnight.height * 2) {
        throw new Error(
          `Switch row ${bigOvernight.height}pt at AX5: didn't grow with its label`
        );
      }
      const bigFooter = await frameOf(by.id('form-payee-footer'));
      if (bigFooter.height < footer.height * 2) {
        throw new Error(`Footer ${bigFooter.height}pt at AX5: didn't wrap`);
      }
      await expectSeparators(4);
      // maxFontSizeMultiplier={2} on the second section
      const bigCapped = await frameOf(by.id('form-delivery-header'));
      if (bigCapped.height > capped.height * 2.6) {
        throw new Error(
          `Capped header ${bigCapped.height}pt at AX5, ${capped.height}pt at the default size`
        );
      }
    } finally {
      contentSize('large');
    }
    await pause(1500);
    near(
      (await frameOf(by.id('form-payee-row-2'))).height,
      52,
      'Switch row height back at the default size'
    );
  });

  // Rows declared with FormSection.Row from the app's own components: an
  // address component (one child of the section, four field rows and a
  // suggestions row that comes and goes) and a section component shown on a
  // condition. On iOS they get the row look and the separators between rows
  // in order, none under the last; the fields' error messages are listed
  // under the card in row order and the rows keep their height. Android
  // keeps the messages in the rows. Three flows: one would run past the
  // timeout on CI's iOS 26 runner, where every frame read takes about half
  // a second.
  const shipping = {
    rowHeight: () => (iosMajorVersion() >= 26 ? 52 : 44),
    near: (a: number, b: number, what: string, tolerance = 1) => {
      if (Math.abs(a - b) > tolerance) {
        throw new Error(`${what}: ${a}, expected ${b}`);
      }
    },
    row: (index: number) => frameOf(by.id(`form-ship-row-${index}`)),
    inside: async (id: string, index: number) => {
      const outer = await shipping.row(index);
      const inner = await frameOf(by.id(id));
      const middle = inner.y + inner.height / 2;
      if (middle < outer.y || middle > outer.y + outer.height) {
        throw new Error(
          `${id} ${JSON.stringify(inner)} is not in row ${index} ${JSON.stringify(outer)}`
        );
      }
    },
    // The rows stacked down the card with no gaps, in order; a separator at
    // the bottom of each but the last, all at one inset
    expectRows: async (count: number, height?: number) => {
      const { near, row } = shipping;
      const card = await frameOf(by.id('form-ship-card'));
      let y = card.y;
      let inset: number | undefined;
      for (let index = 0; index < count; index++) {
        const frame = await row(index);
        near(frame.y, y, `Row ${index} top`);
        if (height != null) near(frame.height, height, `Row ${index} height`);
        y = frame.y + frame.height;
        if (index === count - 1) break;
        const line = await frameOf(by.id(`form-ship-separator-${index}`));
        near(line.y + line.height, y, `Separator ${index} end`);
        inset ??= line.x - card.x;
        near(line.x - card.x, inset, `Separator ${index} inset`);
      }
      near(card.y + card.height, y, 'Card bottom');
      await expect(
        element(by.id(`form-ship-separator-${count - 1}`))
      ).not.toExist();
      await expect(element(by.id(`form-ship-row-${count}`))).not.toExist();
      return inset ?? 0;
    },
    // The footer lines, top to bottom, in row order, then the footer
    expectMessages: async (texts: string[]) => {
      let y = (await frameOf(by.id('form-ship-card'))).y;
      for (const [index, text] of texts.entries()) {
        const id = `form-ship-message-${index}`;
        const attributes = (await element(
          by.id(id)
        ).getAttributes()) as Detox.IosElementAttributes;
        if (attributes.label !== text) {
          throw new Error(`${id}: "${attributes.label}", expected "${text}"`);
        }
        if (attributes.frame.y < y) throw new Error(`${id} is out of order`);
        y = attributes.frame.y;
      }
      await expect(
        element(by.id(`form-ship-message-${texts.length}`))
      ).not.toExist();
      if (texts.length > 0) {
        const footer = await frameOf(by.id('form-ship-footer'));
        if (footer.y < y) throw new Error('The footer is above the messages');
      }
    },
    MESSAGES: [
      'Enter a street address.',
      'Enter a city.',
      'Enter a two-letter state code.',
      'Enter a five-digit ZIP code.',
    ],
    TAX_ID_MESSAGE: 'Enter the tax ID as 12-3456789.',
  };

  itOnIOS('should test Form Section nested rows', async () => {
    const { near, inside, expectRows } = shipping;
    const rowHeight = shipping.rowHeight();
    await selectDemo('Form Section');
    await scrollToId('form-ship-check');

    // Switch, Street, City, State and ZIP: five rows of the native height
    const inset = await expectRows(5, rowHeight);
    await inside('form-ship-street', 1);
    await inside('form-ship-zip', 4);
    const card = await frameOf(by.id('form-ship-card'));
    const label = await frameOf(by.text('Street'));
    near(label.x - card.x, inset, 'Label inset');

    // The suggestions row comes in under the street and goes again
    await typeInto('form-ship-street', '1 Inf');
    await waitFor(element(by.id('form-ship-suggestion')))
      .toExist()
      .withTimeout(4000);
    await expectRows(6);
    await inside('form-ship-suggestion', 2);
    await inside('form-ship-city', 3);
    // Off the keyboard, which can cover the row
    await pressReturn('form-ship-street');
    await scrollToId('form-ship-suggestion');
    await device.takeScreenshot('form-section-nested-rows');
    await element(by.id('form-ship-suggestion')).tap();
    await expect(element(by.id('form-ship-suggestion'))).not.toExist();
    await expectRows(5, rowHeight);
    await pause(300);
    const city = (await element(
      by.id('form-ship-city')
    ).getAttributes()) as Detox.IosElementAttributes;
    if (city.text !== 'Cupertino') {
      throw new Error(`City "${city.text}" after the suggestion`);
    }
  });

  it('should test Form Section footer messages', async () => {
    await selectDemo('Form Section');
    await scrollToId('form-ship-check');
    if (isAndroid()) {
      await element(by.id('form-ship-check')).tap();
      await expect(element(by.id('form-ship-street-error'))).toExist();
      await expect(element(by.id('form-ship-message-0'))).not.toExist();
      // The messages in the rows have moved the buttons down
      await scrollToId('form-ship-reset');
      await element(by.id('form-ship-reset')).tap();
      await expect(element(by.id('form-ship-street-error'))).not.toExist();
      return;
    }
    const { inside, expectRows, expectMessages, MESSAGES, TAX_ID_MESSAGE } =
      shipping;
    const rowHeight = shipping.rowHeight();

    // Messages under the card, in row order; the rows keep their height
    await element(by.id('form-ship-check')).tap();
    await expectMessages(MESSAGES);
    await expectRows(5, rowHeight);
    // The field's own error testID is the message's text
    await expectText('form-ship-street-error', MESSAGES[0]!);

    // The business rows: the custom field's message goes after the ZIP's
    await element(by.id('form-ship-business')).tap();
    await expect(element(by.id('form-ship-tax-id'))).toExist();
    await expectRows(7, rowHeight);
    await inside('form-ship-tax-id', 6);
    await expectMessages([...MESSAGES, TAX_ID_MESSAGE]);
    await expectText('form-ship-tax-id-error', TAX_ID_MESSAGE);
    await scrollToId('form-ship-check');
    await device.takeScreenshot('form-section-footer-messages');

    // A message goes when its field is fixed
    await typeInto('form-ship-zip', '95014');
    await pressReturn('form-ship-zip');
    const fixed = [...MESSAGES.slice(0, 3), TAX_ID_MESSAGE];
    await expectMessages(fixed);

    // The rows of the conditional section go with their separators, and
    // their messages with them
    await element(by.id('form-ship-business')).tap();
    await expect(element(by.id('form-ship-tax-id'))).not.toExist();
    await expectRows(5, rowHeight);
    await expectMessages(MESSAGES.slice(0, 3));
    await scrollToId('form-ship-reset');
    await element(by.id('form-ship-reset')).tap();
    await expectMessages([]);
  });

  // The largest text size: the rows grow, still in order with their
  // separators, and the messages wrap under the card
  itOnIOS(
    'should test Form Section footer messages at large text sizes',
    async () => {
      const { expectRows, expectMessages, row, MESSAGES, TAX_ID_MESSAGE } =
        shipping;
      const rowHeight = shipping.rowHeight();
      const messages = [...MESSAGES, TAX_ID_MESSAGE];
      await selectDemo('Form Section');
      await scrollToId('form-ship-check');
      await element(by.id('form-ship-check')).tap();
      await element(by.id('form-ship-business')).tap();
      await expect(element(by.id('form-ship-tax-id'))).toExist();

      setContentSize('accessibility-extra-extra-extra-large');
      await pause(1500);
      // Frames are read without scrolling: the page keeps its offset as the
      // text above the card grows
      await expectRows(7);
      if ((await row(1)).height < rowHeight * 1.5) {
        throw new Error('The street row did not grow at AX5');
      }
      await expectMessages(messages);
      // The card is now far below the screen: one scroll of the distance to
      // the messages instead of a dozen of scrollToId's steps, which ran
      // past the flow's timeout on CI's iOS 26 runner
      const page = await frameOf(by.id('demo-scroll'));
      const first = await frameOf(by.id('form-ship-message-0'));
      await element(by.id('demo-scroll')).scroll(
        first.y - page.y - page.height / 4,
        'down'
      );
      await expect(element(by.id('form-ship-message-3'))).toBeVisible();
      await device.takeScreenshot('form-section-footer-messages-ax5');

      resetContentSize();
      await pause(1500);
      await expectRows(7, rowHeight);
      await expectMessages(messages);
    }
  );

  // An app's own palette (colors): a navy card on a navy screen in dark mode
  // and their light counterparts, with the app's separator, text and message
  // colors. The rows are transparent over the card, so it shows behind each
  // row, and the card follows a runtime switch of the appearance
  // (DynamicColorIOS) without a remount. Detox can't read colors: the flows
  // cut each part's frame out of a screenshot and count its pixels. Two
  // flows, to keep each well inside the CI timeout: every frame read costs
  // about half a second there.
  const PALETTE_PARTS = [
    'screen',
    'card',
    'row-0',
    'row-1',
    'row-2',
    'row-3',
    'separator-0',
    'separator-1',
    'separator-2',
    'header',
    'footer',
    'message-0',
  ] as const;
  type PalettePart = (typeof PALETTE_PARTS)[number];
  // The section's parts on screen, read once by palette.open
  type PaletteLayout = {
    frames: Record<PalettePart, Detox.AndroidElementAttributes['frame']>;
    pointsWide: number;
  };
  const palette = {
    COLORS: {
      light: {
        screen: [226, 232, 245],
        card: [250, 251, 255],
        separator: [200, 210, 232],
        text: [66, 84, 128],
        message: [194, 0, 0],
      },
      dark: {
        screen: [3, 12, 51],
        card: [45, 70, 123],
        separator: [78, 104, 158],
        text: [166, 184, 224],
        message: [255, 138, 128],
      },
    } as const,
    MESSAGE: 'Enter an email address like name@example.com.',
    PARTS: PALETTE_PARTS,
    // The section on screen, its message shown, and the frames of its
    // parts, read once: an appearance change doesn't move them
    open: async (): Promise<PaletteLayout> => {
      await selectDemo('Form Section');
      await scrollToId('form-palette-footer');
      await expectText('form-palette-email-error', palette.MESSAGE);
      const frames = {} as PaletteLayout['frames'];
      for (const part of palette.PARTS) {
        frames[part] = await frameOf(by.id(`form-palette-${part}`));
      }
      const window = await frameOf(by.id('demo-scroll'));
      return { frames, pointsWide: window.width };
    },
    // Every part in the colors of `appearance`, from one screenshot
    expectColors: async (
      { frames, pointsWide }: PaletteLayout,
      appearance: 'light' | 'dark',
      name: string
    ) => {
      const colors = palette.COLORS[appearance];
      const image = await readScreenshot(await device.takeScreenshot(name));
      const share = (
        part: PalettePart,
        color: readonly [number, number, number],
        tolerance = 4,
        grow = 0
      ) => {
        const frame = frames[part];
        return colorShare(
          image,
          color,
          tolerance,
          {
            x: frame.x,
            y: frame.y - grow,
            width: frame.width,
            height: frame.height + 2 * grow,
          },
          pointsWide
        );
      };
      const fail = (what: string) => {
        throw new Error(`${appearance}: ${what}`);
      };
      if (share('screen', colors.screen).share < 0.2) {
        fail("the screen isn't the screen color");
      }
      const card = share('card', colors.card);
      if (card.share < 0.6) {
        fail(`${Math.round(card.share * 100)}% of the card is the card color`);
      }
      // No row draws a background of its own over the card
      for (const row of ['row-0', 'row-1', 'row-2', 'row-3'] as const) {
        const { share: rowShare } = share(row, colors.card);
        if (rowShare < 0.5) {
          fail(`${Math.round(rowShare * 100)}% of ${row} is the card color`);
        }
      }
      // The separators, 1pt (a hairline before iOS 26): a band half a point
      // taller each way is a quarter to a half separator color
      for (const line of [
        'separator-0',
        'separator-1',
        'separator-2',
      ] as const) {
        if (share(line, colors.separator, 6, 0.5).share < 0.2) {
          fail(`${line} isn't in the separator color`);
        }
      }
      // The radio group's hairline between its options
      if (share('row-3', colors.separator, 6).count < 20) {
        fail('no hairline in the separator color between the radio options');
      }
      // Text: the glyphs' cores are the text and message colors
      for (const [part, color] of [
        ['header', colors.text],
        ['footer', colors.text],
        ['message-0', colors.message],
      ] as const) {
        if (share(part, color, 8).count < 20) {
          fail(`the ${part} isn't in its palette color`);
        }
      }
    },
  };

  // An app card and a section at the app's 8pt radius, then both at the
  // platform's (FormSection.defaultCornerRadius): a few points in from the
  // top corners, the card color at 8pt, the screen behind it at 26pt
  itOnIOS('should test Form Section corner radius', async () => {
    const CARD = [255, 255, 255] as const;
    const SCREEN = [242, 242, 247] as const;
    await selectDemo('Form Section');
    await scrollToId('form-corners-footer');
    const fees = await frameOf(by.id('form-corners-fees'));
    const card = await frameOf(by.id('form-corners-card'));
    const { width: pointsWide } = await frameOf(by.id('demo-scroll'));
    // 4–7pt in from both top corners
    const corners = (frame: { x: number; y: number; width: number }) => [
      { x: frame.x + 4, y: frame.y + 4, width: 3, height: 3 },
      { x: frame.x + frame.width - 7, y: frame.y + 4, width: 3, height: 3 },
    ];
    const expectCorners = async (
      name: string,
      color: readonly [number, number, number],
      what: string
    ) => {
      const image = await readScreenshot(await device.takeScreenshot(name));
      for (const [part, frame] of [
        ['app card', fees],
        ['section card', card],
      ] as const) {
        for (const region of corners(frame)) {
          const { share } = colorShare(image, color, 4, region, pointsWide);
          if (share < 0.8) {
            throw new Error(
              `${name}: the ${part}'s corner is ${Math.round(share * 100)}% ${what}`
            );
          }
        }
      }
    };

    await expectText('form-corners-radius', 'Corner radius: 8');
    await expectCorners('form-corners-8', CARD, 'the card color');

    await element(by.id('form-corners-system')).tap();
    await expectToggle('form-corners-system', true);
    const system = iosMajorVersion() >= 26 ? 26 : 10;
    await expectText('form-corners-radius', `Corner radius: ${system}`);
    await pause(500);
    if (system === 26) {
      await expectCorners('form-corners-system', SCREEN, 'the screen color');
    }
    // The rows didn't move with the corners
    const after = await frameOf(by.id('form-corners-card'));
    if (Math.abs(after.height - card.height) > 0.5) {
      throw new Error(`The card is ${after.height}pt tall, was ${card.height}`);
    }
    await element(by.id('form-corners-system')).tap();
    await expectToggle('form-corners-system', false);
  });

  // The layout with the app's colors, in light mode: four rows down the
  // card with a separator under each but the last, the message between the
  // card and the footer; then the message goes when the field is fixed
  it('should test Form Section custom colors', async () => {
    if (isAndroid()) {
      await selectDemo('Form Section');
      await scrollToId('form-palette-footer');
      // No card: the colors are ignored and the message stays in its row
      await expect(element(by.id('form-palette-card'))).not.toExist();
      await expect(element(by.id('form-palette-email-error'))).toExist();
      await expect(element(by.id('form-palette-message-0'))).not.toExist();
      return;
    }
    const near = (a: number, b: number, what: string, tolerance = 1) => {
      if (Math.abs(a - b) > tolerance) {
        throw new Error(`${what}: ${a}, expected ${b}`);
      }
    };
    const section = await palette.open();
    const { frames } = section;
    const rowHeight = iosMajorVersion() >= 26 ? 52 : 44;
    let y = frames.card.y;
    for (let index = 0; index < 4; index++) {
      const row = frames[`row-${index}` as 'row-0'];
      near(row.y, y, `Row ${index} top`);
      if (index < 2) near(row.height, rowHeight, `Row ${index} height`);
      y = row.y + row.height;
      if (index === 3) break;
      const line = frames[`separator-${index}` as 'separator-0'];
      near(line.y + line.height, y, `Separator ${index} end`);
    }
    near(frames.card.y + frames.card.height, y, 'Card bottom');
    await expect(element(by.id('form-palette-separator-3'))).not.toExist();
    const message = frames['message-0'];
    if (message.y < y || frames.footer.y < message.y + message.height - 1) {
      throw new Error('The message is not between the card and the footer');
    }
    await palette.expectColors(section, 'light', 'palette-light');

    await typeInto('form-palette-email', '.com');
    await pressReturn('form-palette-email');
    await expect(element(by.id('form-palette-message-0'))).not.toExist();
  });

  // A runtime switch to dark mode: the same views take the dark colors
  // without a remount, and the light ones again on the way back
  itOnIOS('should test Form Section custom colors in dark mode', async () => {
    const section = await palette.open();
    setAppearance('dark');
    await pause(1500);
    await palette.expectColors(section, 'dark', 'palette-dark');
    setAppearance('light');
    await pause(1500);
    await palette.expectColors(section, 'light', 'palette-light-again');
  });

  it('should test Theme functionality', async () => {
    await selectDemo('Theme');
    await expect(element(by.id('native-theme-brand-default'))).toBeVisible();
    // The components that carry the brand color sit under the controls
    await expect(element(by.id('theme-button-filled'))).toBeVisible();
    await expect(element(by.id('theme-switch'))).toBeVisible();
    await pause(800);

    // Brand colors recolor the native components in place
    for (const brand of ['teal', 'indigo', 'orange']) {
      await element(by.id(`native-theme-brand-${brand}`)).tap();
      await pause(1200);
    }

    // Toggles keep the brand color across a change
    await element(by.id('theme-switch')).tap();
    await expectToggle('theme-switch', false);
    await pause(500);
    await element(by.id('theme-switch')).tap();
    await expectToggle('theme-switch', true);
    await pause(500);

    await scrollIntoView('theme-segmented-control');
    await tapSegment('Month');
    await pause(800);
    await element(by.id('demo-scroll')).scrollTo('top');
    await pause(500);

    // Dark mode, then a brand color change while dark
    await element(by.id('native-theme-appearance-dark')).tap();
    await pause(1200);
    await element(by.id('native-theme-brand-teal')).tap();
    await pause(1200);

    // Back to the defaults
    await element(by.id('native-theme-appearance-system')).tap();
    await pause(500);
    await element(by.id('native-theme-brand-default')).tap();
    await pause(800);
  });
});
