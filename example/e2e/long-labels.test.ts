import { expect } from 'detox';
import { isAndroid, pause, selectDemo, shardIt } from './testHelpers';

// The Long Labels demo in each of its languages: German and Finnish run 30
// to 40 % longer than English, Vietnamese and Thai stack marks above and
// below the line, and Arabic is written right to left. Where a label is too
// long the platform wraps or truncates it (UIKit truncates a segment title,
// Material a tab label); these flows check that nothing spills out of its
// container or overlaps its neighbor instead. Frames are pt on iOS and px on
// Android, so the checks compare frames with each other only.

type Frame = { x: number; y: number; width: number; height: number };

const LANGUAGES = [
  { value: 'de', name: 'German', segment: 'Benachrichtigungen' },
  { value: 'fi', name: 'Finnish', segment: 'Ilmoitukset' },
  { value: 'vi', name: 'Vietnamese', segment: 'Thông báo' },
  { value: 'th', name: 'Thai', segment: 'การแจ้งเตือน' },
  { value: 'ar', name: 'Arabic', segment: 'الإشعارات' },
] as const;

// Rounding of frames converted between pt (dp) and px
const SLACK = isAndroid() ? 2 : 1;

const frameOf = async (matcher: Detox.NativeMatcher): Promise<Frame> =>
  ((await element(matcher).atIndex(0).getAttributes()) as { frame: Frame })
    .frame;

const describeFrame = ({ x, y, width, height }: Frame) =>
  `(${Math.round(x)}, ${Math.round(y)}) ${Math.round(width)}×${Math.round(height)}`;

const expectInside = (
  what: string,
  child: Frame,
  parent: Frame,
  axes: 'both' | 'horizontal' | 'vertical' = 'both'
) => {
  const horizontal =
    child.x >= parent.x - SLACK &&
    child.x + child.width <= parent.x + parent.width + SLACK;
  const vertical =
    child.y >= parent.y - SLACK &&
    child.y + child.height <= parent.y + parent.height + SLACK;
  if (
    (axes !== 'vertical' && !horizontal) ||
    (axes !== 'horizontal' && !vertical)
  ) {
    throw new Error(
      `${what} ${describeFrame(child)} spills out of its container ${describeFrame(parent)}`
    );
  }
};

const overlap = (a: Frame, b: Frame) =>
  a.x < b.x + b.width - SLACK &&
  b.x < a.x + a.width - SLACK &&
  a.y < b.y + b.height - SLACK &&
  b.y < a.y + a.height - SLACK;

const expectApart = (what: string, frames: Frame[]) => {
  frames.forEach((a, i) =>
    frames.slice(i + 1).forEach((b, j) => {
      if (overlap(a, b)) {
        throw new Error(
          `${what} ${i} ${describeFrame(a)} overlaps ${what} ${i + j + 1} ${describeFrame(b)}`
        );
      }
    })
  );
};

const ids = (prefix: string, count: number) =>
  Array.from({ length: count }, (_, i) => `${prefix}-${i}`);

const framesOf = async (testIDs: string[]) => {
  const frames: Frame[] = [];
  for (const id of testIDs) frames.push(await frameOf(by.id(id)));
  return frames;
};

const scrollToId = async (testID: string) => {
  // iOS: from the page's right margin, so the drag doesn't start on a
  // segmented control or a chip row
  await waitFor(element(by.id(testID)))
    .toBeVisible()
    .whileElement(by.id('demo-scroll'))
    .scroll(250, 'down', isAndroid() ? NaN : 0.97);
};

// Each control in its box, and each part of it in the control
const checkPage = async () => {
  const segments = await frameOf(by.id('long-segments'));
  expectInside(
    'The segmented control',
    segments,
    await frameOf(by.id('long-segments-box'))
  );
  const segmentFrames = await framesOf(ids('long-segment', 3));
  segmentFrames.forEach((frame, i) =>
    expectInside(`Segment ${i}`, frame, segments)
  );
  expectApart('Segment', segmentFrames);

  // iOS 26 tab buttons overlap a little at their edges: only the bar is
  // checked for them
  const tabs = await frameOf(by.id('long-tabs'));
  expectInside('The tab bar', tabs, await frameOf(by.id('long-tabs-box')));
  (await framesOf(ids('long-tab', 4))).forEach((frame, i) =>
    expectInside(`Tab ${i}`, frame, tabs)
  );

  const rail = await frameOf(by.id('long-rail'));
  expectInside('The rail', rail, await frameOf(by.id('long-rail-box')));
  const destinations = await framesOf(ids('long-rail', 4));
  destinations.forEach((frame, i) =>
    expectInside(`Destination ${i}`, frame, rail)
  );
  expectApart('Destination', destinations);

  const buttons = await frameOf(by.id('long-buttons'));
  expectInside(
    'The button group',
    buttons,
    await frameOf(by.id('long-buttons-box'))
  );
  const buttonFrames = await framesOf(ids('long-buttons', 3));
  buttonFrames.forEach((frame, i) =>
    expectInside(`Button ${i}`, frame, buttons)
  );
  expectApart('Button', buttonFrames);
  // Squeezed, the labels wrap between words or truncate (#310): no button
  // is left so narrow that its label runs down it a letter or two per line
  const shortest = Math.min(...buttonFrames.map((frame) => frame.height));
  buttonFrames.forEach((frame, i) => {
    if (frame.height > shortest * 2.5) {
      throw new Error(
        `Button ${i} ${describeFrame(frame)} is over 2.5 times as tall as the shortest button: its label is broken up`
      );
    }
  });

  // A single scrolling row: every chip on it, within the row's height
  const chips = await frameOf(by.id('long-chips'));
  expectInside('The chip row', chips, await frameOf(by.id('long-chips-box')));
  (await framesOf(ids('long-chip', 5))).forEach((frame, i) =>
    expectInside(`Chip ${i}`, frame, chips, 'vertical')
  );

  expectInside(
    'The menu field',
    await frameOf(by.id('long-menu')),
    await frameOf(by.id('long-menu-box'))
  );

  const fieldBox = await frameOf(by.id('long-field-box'));
  const field = await frameOf(by.id('long-field'));
  const supporting = await frameOf(by.id('long-field-supporting'));
  expectInside('The text field', field, fieldBox);
  expectInside('The supporting text', supporting, fieldBox);
  expectApart('Text field part', [field, supporting]);

  expectInside(
    'The FAB',
    await frameOf(by.id('long-fab')),
    await frameOf(by.id('long-fab-box'))
  );
};

// The overflow group: the buttons that fit and the overflow button, in the
// group. Detox's iOS getAttributes crashes the app on a folded (hidden)
// button, with an infinite number in its JSON, so the buttons are checked
// for visibility first, with the group on screen
const checkOverflowGroup = async () => {
  await scrollToId('long-toolbar-box');
  const group = await frameOf(by.id('long-toolbar'));
  expectInside(
    'The overflow button group',
    group,
    await frameOf(by.id('long-toolbar-box'))
  );
  const shown: Frame[] = [];
  for (const id of ids('long-toolbar', 6)) {
    let hidden = false;
    try {
      await expect(element(by.id(id))).not.toBeVisible();
      hidden = true;
    } catch {
      // Shown
    }
    if (!hidden) shown.push(await frameOf(by.id(id)));
  }
  if (shown.length === 0) throw new Error('No button of the group shows');
  if (shown.length < 6) {
    shown.push(
      await frameOf(
        by
          .label(isAndroid() ? 'Overflow menu' : 'More')
          .withAncestor(by.id('long-toolbar'))
      )
    );
  }
  shown.forEach((frame, i) =>
    expectInside(`Overflow group button ${i}`, frame, group)
  );
  expectApart('Overflow group button', shown);
};

const action = (testID: string) => element(by.id(testID)).atIndex(0);

// The actions of the open dialog or sheet: on the screen and apart
const checkActions = (what: string, frames: Frame[], screen: Frame) => {
  frames.forEach((frame, i) =>
    expectInside(`${what} action ${i}`, frame, screen)
  );
  expectApart(`${what} action`, frames);
};

const checkDialogAndSheet = async () => {
  await scrollToId('long-open-sheet');
  // Read before the dialog opens: on Android Espresso sees only the dialog's
  // window while it is up
  const screen = await frameOf(by.id('demo-scroll'));

  await element(by.id('long-open-dialog')).tap();
  await waitFor(action('long-dialog-save')).toBeVisible().withTimeout(6000);
  checkActions(
    'Dialog',
    await framesOf([
      'long-dialog-cancel',
      'long-dialog-discard',
      'long-dialog-save',
    ]),
    screen
  );
  await action('long-dialog-cancel').tap();
  await waitFor(element(by.id('long-dialog-cancel')))
    .not.toExist()
    .withTimeout(6000);

  await element(by.id('long-open-sheet')).tap();
  await waitFor(action('long-sheet-0')).toBeVisible().withTimeout(6000);
  // iOS: the Cancel row too
  checkActions(
    'Action sheet',
    await framesOf([
      ...ids('long-sheet', 3),
      ...(isAndroid() ? [] : ['long-sheet-cancel']),
    ]),
    screen
  );
  if (isAndroid()) {
    await device.pressBack();
  } else {
    await action('long-sheet-cancel').tap();
  }
  await waitFor(element(by.id('long-sheet-0')))
    .not.toExist()
    .withTimeout(6000);
};

describe('Long labels', () => {
  const it = shardIt(globalThis.it);

  beforeEach(async () => {
    await device.launchApp({ newInstance: true });
    await waitFor(element(by.id('demo-picker')))
      .toBeVisible()
      .withTimeout(15000);
    await selectDemo('Long Labels');
  });

  for (const language of LANGUAGES) {
    it(`Long labels in ${language.name}`, async () => {
      await element(by.id(`long-language-${language.value}`)).tap();
      // The demo mounts again in the language
      await waitFor(element(by.id('long-segment-1')))
        .toHaveLabel(language.segment)
        .withTimeout(5000);
      await pause(500);
      await checkPage();
      await checkOverflowGroup();
      await checkDialogAndSheet();
    });
  }
});
