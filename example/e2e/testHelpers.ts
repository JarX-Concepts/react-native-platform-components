import { execFileSync } from 'child_process';
import { existsSync } from 'fs';
import { join } from 'path';
import { expect } from 'detox';

export const isAndroid = () => device.getPlatform() === 'android';

/**
 * E2E_TIMEOUT_SCALE multiplies every timeout of a test and its hooks. CI's
 * iOS 27 jobs set it: there a tap inside a popover goes through XCUITest
 * (tapPopoverElement), at 25 to 70 seconds a tap on a CI runner, and the
 * first launch on a newly booted simulator can take over two minutes.
 */
const timeoutScale = Number(process.env.E2E_TIMEOUT_SCALE ?? 1) || 1;
if (timeoutScale !== 1) {
  // testTimeout in e2e/jest.config.js; covers hooks and tests without a
  // timeout of their own
  jest.setTimeout(120000 * timeoutScale);
}

/**
 * CI splits the iOS flows across parallel jobs, each on a runner of its own:
 * with E2E_SHARD="2/3" a test file runs every third test from the second on
 * and skips the rest. Unset, every test runs. A test's own timeout is scaled
 * by E2E_TIMEOUT_SCALE.
 */
export const shardIt = (test: jest.It): jest.It => {
  const [index, count] = (process.env.E2E_SHARD ?? '1/1')
    .split('/')
    .map(Number);
  let next = 0;
  const sharded = (
    name: Parameters<jest.It>[0],
    fn?: Parameters<jest.It>[1],
    timeout?: number
  ) =>
    (next++ % count === index - 1 ? test : test.skip)(
      name,
      fn,
      timeout === undefined ? undefined : timeout * timeoutScale
    );
  return Object.assign(sharded, test);
};

export const pause = async (ms = 500) =>
  new Promise((resolve) => setTimeout(resolve, ms));

let contentSizeChanged = false;

/**
 * iOS: sets the simulator's text size (a UIContentSizeCategory name such as
 * `accessibility-extra-extra-extra-large`). The test file's afterEach calls
 * resetContentSize, so the size goes back to the default after a flow that
 * failed or timed out too. A `finally` in the flow isn't enough: when Jest
 * times a flow out, the flow is still waiting on Detox, and its `finally`
 * runs late or never. The size left behind then breaks the flows after it
 * (the demo menu clips at the accessibility sizes).
 */
export const setContentSize = (size: string) => {
  execFileSync('xcrun', ['simctl', 'ui', device.id, 'content_size', size]);
  contentSizeChanged = size !== 'large';
};

/** iOS: back to the default text size, if setContentSize changed it. */
export const resetContentSize = () => {
  if (contentSizeChanged) setContentSize('large');
};

let appearanceChanged = false;

/**
 * iOS: switches the simulator between light and dark mode at runtime. The
 * test file's afterEach calls resetAppearance, as with setContentSize, so a
 * flow that failed or timed out in dark mode doesn't leave it there.
 */
export const setAppearance = (mode: 'light' | 'dark') => {
  execFileSync('xcrun', ['simctl', 'ui', device.id, 'appearance', mode]);
  appearanceChanged = mode !== 'light';
};

/** iOS: back to light mode, if setAppearance changed it. */
export const resetAppearance = () => {
  if (appearanceChanged) setAppearance('light');
};

let iosMajor: number | undefined;

/** The iOS major version of the simulator under test; 0 on Android. */
export const iosMajorVersion = (): number => {
  if (isAndroid()) return 0;
  if (iosMajor === undefined) {
    const { devices } = JSON.parse(
      execFileSync('xcrun', ['simctl', 'list', 'devices', '-j']).toString()
    ) as { devices: Record<string, { udid: string }[]> };
    // Runtime keys read "com.apple.CoreSimulator.SimRuntime.iOS-27-0"
    const runtime = Object.keys(devices).find((key) =>
      devices[key]!.some(({ udid }) => udid === device.id)
    );
    iosMajor = Number(runtime?.match(/iOS-(\d+)/)?.[1] ?? 0);
  }
  return iosMajor;
};

/**
 * Whether Detox can see what lies under iOS 27's glass. iOS 27 draws a
 * popover (an anchored ActionSheet, the modal DatePicker) in a SwiftUI glass
 * container whose backdrop layer renders after the content, and a scroll
 * view's top edge effect (`ScrollEdgeEffectView`, the blur under the status
 * bar) the same way. Detox 20.51's visibility check paints those layers
 * opaque (wix/Detox#4982), so `toBeVisible`, `tap` and every other action
 * fail on the elements under them, although `by.id` and `by.label` find
 * them. On iOS 27 the helpers below wait for the element to exist and tap
 * the middle of its frame through XCUITest (`device.tap`, a few seconds a
 * tap). Elsewhere they are the usual `toBeVisible` and `tap`.
 */
export const detoxSeesUnderGlass = () => iosMajorVersion() < 27;

export const waitForPopoverElement = async (
  popoverElement: Detox.IndexableNativeElement | Detox.NativeElement,
  timeout = 6000
) => {
  if (detoxSeesUnderGlass()) {
    await waitFor(popoverElement).toBeVisible().withTimeout(timeout);
  } else {
    await waitFor(popoverElement).toExist().withTimeout(timeout);
  }
};

export const expectPopoverElement = async (
  popoverElement: Detox.IndexableNativeElement | Detox.NativeElement
) => {
  if (detoxSeesUnderGlass()) {
    await expect(popoverElement).toBeVisible();
  } else {
    await expect(popoverElement).toExist();
  }
};

export const tapPopoverElement = async (
  popoverElement: Detox.IndexableNativeElement | Detox.NativeElement
) => {
  if (detoxSeesUnderGlass()) {
    await popoverElement.tap();
    return;
  }
  const { frame } = (await popoverElement.getAttributes()) as {
    frame: { x: number; y: number; width: number; height: number };
  };
  const point = {
    x: Math.round(frame.x + frame.width / 2),
    y: Math.round(frame.y + frame.height / 2),
  };
  // On a CI simulator the first XCUITest call can fail before it taps:
  // "Failed to get list of active applications: Accessibility error
  // -25218". Nothing was tapped then, so the tap is tried again
  for (let attempt = 1; ; attempt++) {
    try {
      await device.tap(point);
      return;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      if (
        attempt === 3 ||
        !message.includes('Failed to get list of active applications')
      ) {
        throw error;
      }
      await pause(3000);
    }
  }
};

/**
 * The element with the testID (or the matcher) tells the screen reader it is
 * disabled, or that it isn't. Android: the view isn't enabled (TalkBack
 * "disabled"; Detox's `enabled` attribute). iOS: the notEnabled trait
 * (VoiceOver "dimmed"); Detox's `enabled` there only reflects touch handling
 * and stays true on UIKit's own alert and menu rows. Waits, since the state
 * can land after the step that changes it.
 */
export const expectDisabled = async (
  target: string | Detox.NativeMatcher,
  disabled = true
) => {
  const matcher = typeof target === 'string' ? by.id(target) : target;
  if (isAndroid()) {
    let enabled: boolean | undefined;
    for (const deadline = Date.now() + 5000; ; await pause(250)) {
      const attributes = await element(matcher).atIndex(0).getAttributes();
      enabled = 'enabled' in attributes ? attributes.enabled : undefined;
      if (enabled === !disabled || Date.now() > deadline) break;
    }
    if (enabled !== !disabled) {
      const name = typeof target === 'string' ? target : 'the element';
      throw new Error(
        `Expected ${name} to be ${disabled ? 'disabled' : 'enabled'}`
      );
    }
  } else {
    const dimmed = element(matcher.and(by.traits(['notEnabled'])));
    if (disabled) {
      await waitFor(dimmed.atIndex(0)).toExist().withTimeout(5000);
    } else {
      await waitFor(dimmed).not.toExist().withTimeout(5000);
    }
  }
};

export type ResourceIdExpectation = {
  /** The node's content description or text. */
  label: string;
  /** Default: true. */
  enabled?: boolean;
  /**
   * Default: true. A popup menu row's title reports false: the tap on it
   * lands on the row around it.
   */
  clickable?: boolean;
};

type AccessibilityNode = Record<string, string>;

const decodeXml = (value: string) =>
  value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)))
    .replace(/&amp;/g, '&');

/** The SDK's adb, as Detox finds it (CI doesn't put adb on the PATH). */
export const adbPath = () => {
  const sdk = process.env.ANDROID_SDK_ROOT ?? process.env.ANDROID_HOME;
  const adb = sdk ? join(sdk, 'platform-tools', 'adb') : '';
  return adb && existsSync(adb) ? adb : 'adb';
};

/** Every node of every window on screen, as UI Automator reports it. */
const dumpAccessibilityNodes = (): AccessibilityNode[] => {
  const xml = execFileSync(
    adbPath(),
    [
      '-s',
      device.id,
      'exec-out',
      'uiautomator',
      'dump',
      '--windows',
      '/dev/tty',
    ],
    { encoding: 'utf8', timeout: 30000 }
  );
  return [...xml.matchAll(/<node\s([^>]*?)\/?>/g)].map(([, attributes]) =>
    Object.fromEntries(
      [...attributes!.matchAll(/([\w-]+)="([^"]*)"/g)].map(([, k, v]) => [
        k!,
        decodeXml(v!),
      ])
    )
  );
};

const resourceIdProblems = (
  nodes: AccessibilityNode[],
  expected: Record<string, ResourceIdExpectation>
) =>
  Object.entries(expected).flatMap(([testID, want]) => {
    const matches = nodes.filter((node) => node['resource-id'] === testID);
    if (matches.length !== 1) {
      return [`${testID}: ${matches.length} nodes have this resource-id`];
    }
    const node = matches[0]!;
    const problems: string[] = [];
    const label = [node['content-desc'], node.text];
    if (!label.includes(want.label)) {
      problems.push(`label ${JSON.stringify(label)}, expected "${want.label}"`);
    }
    if (node.enabled !== String(want.enabled ?? true)) {
      problems.push(`enabled=${node.enabled}`);
    }
    if (node.clickable !== String(want.clickable ?? true)) {
      problems.push(`clickable=${node.clickable}`);
    }
    return problems.map((problem) => `${testID} (${node.class}): ${problem}`);
  });

/**
 * Android: the node that UI Automator reports with `resource-id == testID`
 * (what Maestro's `id:` and Appium's id locators match) is the only one, and
 * it is the element with the label, the touches and the enabled state, the
 * same element Detox's `by.id` finds by view tag. Waits for the screen to
 * settle; no-op on iOS, where `accessibilityIdentifier` serves both.
 */
export const expectResourceIds = async (
  expected: Record<string, ResourceIdExpectation>
) => {
  if (!isAndroid()) return;
  let problems: string[] = [];
  for (const deadline = Date.now() + 8000; ; await pause(500)) {
    try {
      problems = resourceIdProblems(dumpAccessibilityNodes(), expected);
    } catch (error) {
      // "could not get idle state" while something animates
      problems = [`uiautomator dump failed: ${error}`];
    }
    if (problems.length === 0 || Date.now() > deadline) break;
  }
  if (problems.length > 0) {
    throw new Error(`Resource ids:\n  ${problems.join('\n  ')}`);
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

const isTextField = async (testID: string) => {
  if (!isAndroid()) return false;
  try {
    await expect(
      element(by.id(testID).and(by.type('android.widget.EditText')))
    ).toExist();
    return true;
  } catch {
    return false;
  }
};

export const selectMenuOption = async (
  menuId: string,
  optionLabel: string,
  currentLabel?: string
) => {
  // An embedded SelectionMenu's testID is on its field (the iOS menu button,
  // the Android Spinner or Material text field), labeled by what it shows.
  // The Material (`m3`) field is an EditText, whose label Detox reads from
  // its content description: its text shows the option.
  if (currentLabel) {
    const field = waitFor(element(by.id(menuId)));
    await (
      (await isTextField(menuId))
        ? field.toHaveText(currentLabel)
        : field.toHaveLabel(currentLabel)
    ).withTimeout(5000);
  }
  await element(by.id(menuId)).tap();
  if (isAndroid()) {
    // The Spinner's list and the Material dropdown's (a modal popup, which
    // Espresso searches) are both a DropDownListView
    const option = element(
      by
        .text(optionLabel)
        .withAncestor(by.type('android.widget.DropDownListView'))
    );
    await waitFor(option).toBeVisible().withTimeout(5000);
    await option.tap();
    await waitFor(option).not.toExist().withTimeout(5000);
  } else {
    const option = element(
      by.text(optionLabel).withAncestor(by.type('_UIContextMenuContainerView'))
    ).atIndex(0);
    await waitFor(option).toBeVisible().withTimeout(5000);
    await option.tap();
  }
};

export const ensureModalMode = async (enabled: boolean) => {
  const toggle = element(by.id('modal-switch'));

  if (enabled) {
    try {
      await expect(element(by.id('picker-toggle-button'))).toBeVisible();
      return;
    } catch {
      await toggle.tap();
      await expect(element(by.id('picker-toggle-button'))).toBeVisible();
    }
  } else {
    try {
      await expect(element(by.id('picker-toggle-button'))).toBeVisible();
      await toggle.tap();
    } catch {
      // Already disabled.
    }
  }
};

// A fixed clock, full battery and signal, no notification icons: the status
// bars of recordings made for the README (E2E_CLEAN_STATUS_BAR=1, set by
// scripts/generate-readme-gifs.sh) then match across flows and platforms.
export const cleanStatusBar = async () => {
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
      execFileSync(adb, ['-s', device.id, 'shell', command]);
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
