import { expect } from 'detox';
import { expect as jestExpect } from '@jest/globals';
import {
  expectDisabled,
  expectResourceIds,
  iosMajorVersion,
  isAndroid,
  pause,
  resetAppearance,
  selectDemo,
  selectMenuOption,
  setAppearance,
  shardIt,
  waitForPopoverElement,
} from './testHelpers';
import { startImageServer } from './imageServer';
import type { PNG } from 'pngjs';
import {
  colorShare,
  expectImageColors,
  readScreenshot,
} from './imageAssertions';

const expectText = async (testID: string, text: string) => {
  await waitFor(element(by.id(testID)))
    .toHaveText(text)
    .withTimeout(5000);
};

// Pick a case from the row of tabs, which scrolls: a tab out of view is
// brought in from the start (and the row has stopped, or the tap only stops
// the scroll)
const selectCase = async (value: string) => {
  const tab = element(by.id(`regression-case-${value}`));
  try {
    await expect(tab).toBeVisible(100);
  } catch {
    // From the row's start, step right until the whole tab shows
    await element(by.id('regression-cases')).scrollTo('left');
    await pause(300);
    await waitFor(tab)
      .toBeVisible(100)
      .whileElement(by.id('regression-cases'))
      .scroll(120, 'right');
    await pause(500);
  }
  await tab.tap();
};

// Inspect the native widget's selection, independently of the React event
// display. A callback alone cannot detect an incorrectly optimistic control.
const expectSelected = async (
  groupID: string,
  label: string,
  selected: boolean
) => {
  if (isAndroid()) {
    await expect(
      element(by.text(label).withAncestor(by.id(groupID)))
    ).toHaveToggleValue(selected);
  } else {
    const selectedControl = element(
      by
        .label(label)
        .and(by.traits(['selected']))
        .withAncestor(by.id(groupID))
    );
    if (selected) {
      await expect(selectedControl).toExist();
    } else {
      await expect(selectedControl).not.toExist();
    }
  }
};

describe('Native regression cases', () => {
  const it = shardIt(globalThis.it);

  beforeEach(async () => {
    // A fresh process also empties the native image cache so the accessory
    // test continues to exercise asynchronous loads on repeated runs.
    await device.launchApp({ newInstance: true });
    await waitFor(element(by.id('demo-picker')))
      .toBeVisible()
      .withTimeout(15000);
    await selectDemo('Native Regressions');
  });

  it('keeps controlled selections when the parent rejects a change', async () => {
    await expectSelected('regression-segments', 'First segment', true);
    await element(by.text('Second segment')).tap();
    await expectText('regression-segment-request', 'second');
    await expectSelected('regression-segments', 'First segment', true);
    await expectSelected('regression-segments', 'Second segment', false);

    await expectSelected('regression-buttons', 'First button', true);
    await element(by.text('Second button')).tap();
    await expectText('regression-button-request', 'second');
    await expectSelected('regression-buttons', 'First button', true);
    await expectSelected('regression-buttons', 'Second button', false);

    await selectMenuOption('regression-menu', 'Second option', 'First option');
    await expectText('regression-menu-request', 'second');
    await expect(
      element(by.text('First option').withAncestor(by.id('regression-menu')))
    ).toBeVisible();
    await expect(
      element(by.text('Second option').withAncestor(by.id('regression-menu')))
    ).not.toExist();
  });

  it('presents with initial options and dismisses when its host unmounts', async () => {
    await selectCase('date');
    await element(by.id('regression-mount-date')).tap();

    const picker = isAndroid()
      ? element(by.text('Regression time'))
      : element(by.type('UIDatePicker'));
    // A slow CI simulator has taken over 5 s to present the picker; the wait
    // stays under the fixture's 8 s unmount timer. On iOS 27 the picker is in
    // a glass popover, whose content Detox finds but can't see
    await waitForPopoverElement(picker, 7000);
    if (!isAndroid()) {
      await expect(element(by.label('Done'))).not.toExist();
      await expect(element(by.label('Cancel'))).not.toExist();
    }

    // The fixture removes an open native modal after eight seconds, without
    // first changing visible to false or pressing a native dismiss button.
    await waitFor(picker).not.toExist().withTimeout(15000);
    await expectText('regression-date-state', 'unmounted');
    await expectText('regression-date-closed', '0');
    await expect(element(by.id('regression-mount-date'))).toBeVisible();
  });

  it('renders both independently loaded text field image accessories', async () => {
    await selectCase('text');
    await waitFor(element(by.id('regression-leading-image')))
      .toBeVisible()
      .withTimeout(5000);
    await waitFor(element(by.id('regression-trailing-image')))
      .toBeVisible()
      .withTimeout(5000);
    await expect(element(by.id('regression-leading-image'))).toHaveLabel(
      'Blue image'
    );
    await expect(element(by.id('regression-trailing-image'))).toHaveLabel(
      'Orange image'
    );
    await element(by.id('regression-trailing-image')).tap();
    await expectText('regression-image-presses', '1');
  });

  it('keeps unavailable options disabled in embedded and modal menus', async () => {
    await selectCase('options');
    let currentLabel = 'Ready choice';
    for (const modal of [false, true]) {
      if (modal) {
        await element(by.id('regression-menu-mode')).tap();
        await element(by.id('regression-menu-enable')).tap();
      }
      const open = async () => {
        if (modal) await element(by.id('regression-menu-open')).tap();
        else
          await element(
            by
              .text(currentLabel)
              .withAncestor(by.id('regression-disabled-menu'))
          ).tap();
        await waitFor(element(by.text('Unavailable choice')).atIndex(0))
          .toBeVisible()
          .withTimeout(5000);
      };
      await open();
      // PopupMenu's label stays enabled; its containing menu row owns the
      // disabled flag. Spinner applies that flag directly to its text row.
      const androidChoice = element(
        modal
          ? by
              .type('androidx.appcompat.view.menu.ListMenuItemView')
              .withDescendant(by.text('Unavailable choice'))
          : by.text('Unavailable choice')
      ).atIndex(0);
      if (isAndroid()) {
        const disabled = await androidChoice.getAttributes();
        jestExpect('enabled' in disabled && disabled.enabled).toBe(false);
      } else {
        await expect(
          element(
            by.label('Unavailable choice').and(by.traits(['notEnabled']))
          ).atIndex(0)
        ).toExist();
      }
      await element(by.text('Another choice')).atIndex(0).tap();
      await expectText('regression-disabled-request', 'another:2');
      currentLabel = 'Another choice';
      await element(by.id('regression-menu-enable')).tap();
      await open();
      if (isAndroid()) {
        const enabled = await androidChoice.getAttributes();
        jestExpect('enabled' in enabled && enabled.enabled).toBe(true);
      } else {
        await expect(
          element(by.label('Unavailable choice').and(by.traits(['notEnabled'])))
        ).not.toExist();
      }
      await element(by.text('Unavailable choice')).atIndex(0).tap();
      await expectText('regression-disabled-request', 'unavailable:1');
      currentLabel = 'Unavailable choice';
    }
  });

  // The Material exposed dropdown's list is a modal popup, which Espresso
  // searches as it does the Spinner's (#233)
  it('closes an open menu when its host unmounts', async () => {
    await selectCase('menu-unmount');
    const option = element(by.text('Unmount two'));

    for (const mode of ['modal', 'embedded']) {
      await element(by.id(`regression-mount-${mode}-menu`)).tap();
      if (mode === 'embedded') {
        await element(by.id('regression-unmount-menu')).tap();
      }
      await waitFor(option).toBeVisible().withTimeout(5000);

      // The fixture removes the menu eight seconds after it mounted, without
      // first closing it.
      await waitFor(option).not.toExist().withTimeout(15000);
      await expectText('regression-menu-state', 'unmounted');
    }
  });

  it('opens a popover without maxHeight from its anchor', async () => {
    await selectCase('popover-anchor');
    await element(by.id('regression-popover-open')).tap();
    await waitFor(element(by.id('regression-popover-content')))
      .toExist()
      .withTimeout(6000);
  });

  it('picks from and dismisses the Material dropdown of an embedded menu', async () => {
    if (!isAndroid()) {
      return;
    }
    await selectCase('options');
    const field = element(by.id('regression-m3-menu'));
    await selectMenuOption(
      'regression-m3-menu',
      'Second option',
      'First option'
    );
    await expectText('regression-m3-request', 'second:1');
    await expectText('regression-m3-calls', '1');
    await waitFor(field).toHaveText('Second option').withTimeout(5000);

    // Back closes the list without a pick
    await field.tap();
    const option = element(
      by
        .text('First option')
        .withAncestor(by.type('android.widget.DropDownListView'))
    );
    await waitFor(option).toBeVisible().withTimeout(5000);
    await device.pressBack();
    await waitFor(option).not.toExist().withTimeout(5000);
    await expect(field).toHaveText('Second option');
    await expectText('regression-m3-calls', '1');

    // and the field opens it again
    await selectMenuOption(
      'regression-m3-menu',
      'First option',
      'Second option'
    );
    await expectText('regression-m3-request', 'first:0');
    await expectText('regression-m3-calls', '2');
  });

  // A long Material list opens below its field, or above it when there's no
  // room below, never over the field or its label, and at the selected
  // option (#257)
  it('opens a long Material dropdown beside its field, at the selected option', async () => {
    if (!isAndroid()) {
      return;
    }
    await selectCase('dropdown');
    const cases = [
      { id: 'regression-long-top', selected: 'Option 46', pick: 'Option 47' },
      {
        id: 'regression-long-bottom',
        selected: 'Option 48',
        pick: 'Option 49',
      },
    ];
    for (const { id, selected, pick } of cases) {
      const field = element(by.id(id));
      await waitFor(field)
        .toBeVisible()
        .whileElement(by.id('demo-scroll'))
        .scroll(200, 'down');
      await waitFor(field).toHaveText(selected).withTimeout(5000);
      // The whole field: the text field and its floating label
      const { frame: fieldFrame } = (await element(
        by
          .type('com.google.android.material.textfield.TextInputLayout')
          .withDescendant(by.id(id))
      ).getAttributes()) as Detox.AndroidElementAttributes;
      await field.tap();
      const inList = (label: string) =>
        element(
          by
            .text(label)
            .withAncestor(by.type('android.widget.DropDownListView'))
        );
      const list = element(by.type('android.widget.DropDownListView'));
      await waitFor(list).toBeVisible().withTimeout(5000);
      await pause(500);
      // The list's surface: the popup's background, around the list
      const { frame: listFrame } = (await element(
        by.type('android.widget.PopupWindow$PopupBackgroundView')
      ).getAttributes()) as Detox.AndroidElementAttributes;
      const below = listFrame.y >= fieldFrame.y + fieldFrame.height;
      const above = listFrame.y + listFrame.height <= fieldFrame.y;
      jestExpect({ id, coversField: !below && !above }).toEqual({
        id,
        coversField: false,
      });
      // scrolled to the selected option
      await expect(inList(selected)).toBeVisible(100);
      await inList(pick).tap();
      await expectText(`${id}-value`, pick.replace('Option ', 'option-'));
      await waitFor(field).toHaveText(pick).withTimeout(5000);
    }
  });

  it('forwards image credentials and bodies and isolates cached accounts', async () => {
    const server = await startImageServer();
    try {
      await selectCase('images');
      await waitFor(element(by.id('regression-request-image')))
        .toBeVisible()
        .withTimeout(5000);
      jestExpect(server.requests).toEqual([
        { authorization: 'Bearer first', method: 'POST', body: 'size=small' },
      ]);
      const icon = element(by.id('regression-request-image'));
      await expectImageColors(
        () => icon.takeScreenshot('authenticated-icon-first'),
        ['blue'],
        ['orange']
      );
      await element(by.id('regression-request-switch')).tap();
      await waitFor(element(by.id('regression-request-image')))
        .toBeVisible()
        .withTimeout(5000);
      jestExpect(server.requests).toEqual([
        { authorization: 'Bearer first', method: 'POST', body: 'size=small' },
        { authorization: 'Bearer second', method: 'POST', body: 'size=small' },
      ]);
      await expectImageColors(
        () => icon.takeScreenshot('authenticated-icon-second'),
        ['orange'],
        ['blue']
      );
      await element(by.id('regression-request-cache')).tap();
      await expect(element(by.id('regression-request-image'))).toBeVisible();
      await expectImageColors(
        () => icon.takeScreenshot('authenticated-icon-cached'),
        ['orange'],
        ['blue']
      );
      jestExpect(server.requests).toHaveLength(2);
      await element(by.id('regression-request-reload')).tap();
      await waitFor(element(by.id('regression-request-image')))
        .toBeVisible()
        .withTimeout(5000);
      jestExpect(server.requests).toHaveLength(3);
      jestExpect(server.requests[2]).toEqual(server.requests[1]);
      await expectImageColors(
        () => icon.takeScreenshot('authenticated-icon-reloaded'),
        ['orange'],
        ['blue']
      );
    } finally {
      await server.close();
    }
  });

  const itOnIOS = isAndroid() ? it.skip : it;
  itOnIOS(
    'retains reload and no-store menu images without refetch loops',
    async () => {
      const server = await startImageServer();
      // Hold an old account response while replacing that same URI's credentials.
      // Synchronization is restored before inspecting the settled native menu.
      await device.disableSynchronization();
      try {
        await selectCase('images');
        // Unsynchronized, the tap returns before the case renders
        await waitFor(element(by.id('regression-image-mode')))
          .toBeVisible()
          .withTimeout(10000);
        await element(by.id('regression-image-mode')).tap();
        const waitForAccount = async (authorization: string) => {
          const deadline = Date.now() + 5000;
          while (
            !server.menuRequests.some(
              (entry) => entry.authorization === authorization
            ) &&
            Date.now() < deadline
          ) {
            await pause(100);
          }
          jestExpect(server.menuRequests).toContainEqual({
            path: '/menu/account',
            authorization,
          });
        };
        await waitForAccount('Bearer first');
        await element(by.id('regression-menu-account')).tap();
        await waitForAccount('Bearer second');
        server.releaseFirstMenuImage();
        await device.enableSynchronization();

        for (const opening of [1, 2]) {
          await element(by.text('Request menu')).tap();
          await waitFor(element(by.text('Reload icon')).atIndex(0))
            .toBeVisible()
            .withTimeout(5000);
          await expectImageColors(
            () => device.takeScreenshot(`request-menu-${opening}`),
            ['blue', 'orange', 'green'],
            ['purple']
          );
          await element(by.text('Reload icon')).atIndex(0).tap();
        }
        jestExpect(
          server.menuRequests.filter(({ path }) => path === '/menu/reload')
        ).toHaveLength(1);
        jestExpect(
          server.menuRequests.filter(({ path }) => path === '/menu/no-store')
        ).toHaveLength(1);
        jestExpect(
          server.menuRequests.filter(({ path }) => path === '/menu/account')
        ).toHaveLength(2);
      } finally {
        await server.close();
        await device.enableSynchronization();
      }
    }
  );

  itOnIOS(
    'retains focus and selection when switching the iOS input between line modes',
    async () => {
      await selectCase('text');
      const field = element(by.id('regression-text'));
      await field.tap();
      await expect(field).toBeFocused();
      await element(by.id('regression-select-word')).tap();
      await element(by.id('regression-toggle-lines')).tap();
      await expectText('regression-text-mode', 'multiline');
      await expect(field).toBeFocused();
      await expect(field).toHaveText('Hello there');
      // A tap inside the existing highlighted word opens the edit menu. It
      // does not create a selection; Cut is absent if the rebuild lost it.
      // This also works with the simulator's hardware keyboard connected.
      const cutSelectedWord = async () => {
        await field.tap({ x: 70, y: 17 });
        const cut = element(by.label('Cut')).atIndex(0);
        await waitFor(cut).toBeVisible().withTimeout(5000);
        await cut.tap();
        // UIKit's default smart deletion also removes the adjacent space.
        const attributes =
          (await field.getAttributes()) as Detox.IosElementAttributes;
        jestExpect(attributes.text).toBe('Hello');
      };
      await cutSelectedWord();

      await field.replaceText('Hello there');
      await element(by.id('regression-select-word')).tap();
      await element(by.id('regression-toggle-lines')).tap();
      await expectText('regression-text-mode', 'single line');
      await expect(field).toBeFocused();
      await expect(field).toHaveText('Hello there');
      await cutSelectedWord();
      await element(by.id('regression-text-done')).tap();
      await expect(field).not.toBeFocused();
    }
  );

  it('reports disabled states on the element with the testID', async () => {
    await selectCase('disabled');
    // TextField editable={false}: the UITextField / UITextView, the EditText
    await expectDisabled('regression-readonly-field');
    await expectDisabled('regression-readonly-notes');
    await expectResourceIds({
      'regression-readonly-field': { label: "Can't edit", enabled: false },
      'regression-readonly-notes': {
        label: "Can't edit these lines",
        enabled: false,
      },
      'regression-actions': { label: 'Actions' },
      // Material makes the selected item unclickable
      'regression-tab-home': { label: 'Home', clickable: false },
      'regression-tab-saved': { label: 'Saved', enabled: false },
      'regression-rail-inbox': { label: 'Inbox', clickable: false },
      'regression-rail-archive': { label: 'Archive', enabled: false },
    });

    // A disabled menu action, next to an enabled one
    await element(by.id('regression-actions')).tap();
    await waitFor(element(by.id('regression-action-copy')))
      .toBeVisible()
      .withTimeout(6000);
    await expectDisabled('regression-action-delete');
    await expectDisabled('regression-action-copy', false);
    await expectResourceIds({
      'regression-action-copy': { label: 'Copy', clickable: false },
      'regression-action-delete': {
        label: 'Delete',
        enabled: false,
        clickable: false,
      },
    });
    await element(by.id('regression-action-copy')).tap();
    await waitFor(element(by.id('regression-action-copy')))
      .not.toExist()
      .withTimeout(6000);

    await expectDisabled('regression-rail-archive');
    await expectDisabled('regression-rail-inbox', false);
    if (isAndroid()) {
      await expectDisabled('regression-tab-saved');
      await expectDisabled('regression-tab-home', false);
    } else {
      // iOS 26's tab button greys out but leaves notEnabled out of its
      // traits, whatever the item or the view is given; it does refuse
      // touches
      const tab = async (id: string) => {
        const attributes = await element(by.id(id)).getAttributes();
        return 'enabled' in attributes && attributes.enabled;
      };
      jestExpect(await tab('regression-tab-saved')).toBe(false);
      jestExpect(await tab('regression-tab-home')).toBe(true);
    }
  });

  it('exposes each testID as the Android resource-id of its element', async () => {
    // UI Automator's resource-id (Maestro `id:`, Appium) lands on the element
    // Detox finds by.id, with the label, the touches and the enabled state;
    // the component's host view doesn't report it too. iOS has one
    // identifier, accessibilityIdentifier, checked by the other flows.
    if (!isAndroid()) return;
    await selectCase('ids');
    await expectResourceIds({
      'regression-id-button': { label: 'Save' },
      'regression-id-fab': { label: 'Compose' },
      'regression-id-chip': { label: 'Ada' },
      'regression-id-chip-close': { label: 'Remove Ada' },
      'regression-id-split': { label: 'Reply' },
      'regression-id-split-menu': { label: 'Reply options' },
      'regression-id-group-day': { label: 'Day' },
      'regression-id-group-week': { label: 'Week' },
      'regression-id-list': { label: 'List' },
      'regression-id-grid': { label: 'Grid' },
      'regression-id-checkbox': { label: 'Remember me' },
      'regression-id-radio-email': { label: 'Email' },
      'regression-id-radio-phone': { label: 'Phone', enabled: false },
      'regression-id-switch': { label: 'Wi-Fi' },
    });
    await element(by.id('demo-scroll')).scrollTo('bottom');
    await expectResourceIds({
      'regression-id-field': { label: 'Search' },
      'regression-id-field-send': { label: 'Send' },
      'regression-id-menu': { label: 'First option' },
    });
  });

  it('draws glass added under a transparent ancestor', async () => {
    // #232: glass added while an ancestor's opacity was 0 stayed a hole,
    // title and all, once the ancestor was back at 1. The panel is yellow,
    // so glass that draws nothing leaves its frame panel yellow. Before iOS
    // 26 LiquidGlass draws nothing anyway.
    if (iosMajorVersion() < 26) return;
    await selectCase('fade');
    const panelYellow = [242, 201, 76] as const;
    const parts = [
      'button',
      'glass',
      'liquid',
      'group',
      'chip',
      'fab',
      'container',
      'toolbar',
    ];
    type Frame = { x: number; y: number; width: number; height: number };
    const frameOf = async (id: string) =>
      ((await element(by.id(id)).getAttributes()) as { frame: Frame }).frame;
    const pointsWide = (await frameOf('demo-scroll')).width;
    // The glass materializes over a few frames
    const expectDrawn = async (step: string) => {
      // One Detox call at a time
      const frames: Frame[] = [];
      for (const part of parts) {
        frames.push(await frameOf(`regression-fade-${part}`));
      }
      let holes: string[] = [];
      const deadline = Date.now() + 4000;
      do {
        const image = await readScreenshot(
          await device.takeScreenshot(`fade-${step}`)
        );
        holes = parts.flatMap((part, index) => {
          const { share } = colorShare(
            image,
            panelYellow,
            6,
            frames[index],
            pointsWide
          );
          return share > 0.5 ? [`${part} ${Math.round(share * 100)}%`] : [];
        });
        if (holes.length === 0) return;
        await pause(250);
      } while (Date.now() < deadline);
      throw new Error(
        `${step}: panel yellow fills the frame of ${holes.join(', ')}`
      );
    };
    await expectDrawn('initial');

    // Hidden with display: 'none', then shown again and faded in from 0.
    // #241: Animated's native driver can set the opacity back to 1 and then
    // to 0 in one update as the fade starts, which only some fades do, so
    // the cycle runs a few times.
    for (let round = 1; round <= 3; round++) {
      await element(by.id('regression-fade-hide')).tap();
      await waitFor(element(by.id('regression-fade-button')))
        .not.toExist()
        .withTimeout(3000);
      await element(by.id('regression-fade-show')).tap();
      await waitFor(element(by.text('Continue')))
        .toBeVisible()
        .withTimeout(3000);
      await expectDrawn(`shown ${round}`);
      await element(by.id('regression-fade-button')).tap();
      await expectText('regression-fade-presses', `Presses: ${round}`);
    }

    // New views under opacity 0, then opacity 1 without a fade
    await element(by.id('regression-fade-remount')).tap();
    await pause(500);
    await expectDrawn('remounted');
  });

  it('draws the loading spinner in the foreground color', async () => {
    // #244: a loading button drew its spinner in UIKit's own disabled gray,
    // ignoring disabledTintColor, so on a custom disabled container (a gray
    // capsule in dark mode) it vanished. The demo's tint and custom disabled
    // foreground are magenta; each loading button must show magenta spokes,
    // in every glass variant and two regular ones, loading from the start
    // or from a press of Submit, in light and dark mode.
    if (isAndroid()) return;
    await selectCase('loading');
    await element(by.id('regression-loading-submit')).tap();
    await pause(800);
    const variants = [
      'prominentGlass',
      'glass',
      'prominentClearGlass',
      'clearGlass',
      'filled',
      'tonal',
    ];
    const ids = ['tint', 'custom', 'submit-custom'].flatMap((state) =>
      variants.map((variant) => `regression-loading-${variant}-${state}`)
    );
    type Frame = { x: number; y: number; width: number; height: number };
    const frameOf = async (id: string) =>
      ((await element(by.id(id)).getAttributes()) as { frame: Frame }).frame;
    const pointsWide = (await frameOf('demo-scroll')).width;
    // One Detox call at a time
    const frames: Frame[] = [];
    for (const id of ids) frames.push(await frameOf(id));
    try {
      for (const mode of ['light', 'dark'] as const) {
        setAppearance(mode);
        await pause(1500);
        const image = await readScreenshot(
          await device.takeScreenshot(`loading-${mode}`)
        );
        const missing = ids.flatMap((id, index) => {
          const { count } = colorShare(
            image,
            [255, 0, 255],
            60,
            frames[index],
            pointsWide
          );
          return count < 20 ? [`${id} (${count} px)`] : [];
        });
        if (missing.length > 0) {
          throw new Error(
            `${mode}: no magenta spinner in ${missing.join(', ')}`
          );
        }
      }
    } finally {
      resetAppearance();
    }
  });

  it('draws a glass icon in the tintColor', async () => {
    // #333: plain glass drew the icon black or white, for what is behind it,
    // next to a label in the tintColor. The demo's tint is magenta, over a
    // light and a dark panel. The dynamic one is green in dark mode, and on
    // iOS 26 on glass that went dark for the panel behind it too: either
    // way, its icon and label must be the same color.
    if (isAndroid()) return;
    await selectCase('glass-tint');
    type Frame = { x: number; y: number; width: number; height: number };
    const frameOf = async (id: string) =>
      ((await element(by.id(id)).getAttributes()) as { frame: Frame }).frame;
    const pointsWide = (await frameOf('demo-scroll')).width;
    // The heart is about 2000 px and the label 800, so 1500 needs the icon
    const ids = ['light', 'dark'].flatMap((panel) =>
      [
        'magenta-glass-icon',
        'magenta-glass-label',
        'magenta-clearGlass-icon',
        'group',
        'dynamic',
      ].map((name) => `regression-tint-${panel}-${name}`)
    );
    const frames: Frame[] = [];
    for (const id of ids) frames.push(await frameOf(id));
    const tinted = async (name: string) => {
      const image = await readScreenshot(await device.takeScreenshot(name));
      const count = (color: [number, number, number], index: number) =>
        colorShare(image, color, 60, frames[index], pointsWide).count;
      return ids.filter((id, index) => {
        const magenta = count([255, 0, 255], index);
        return id.endsWith('dynamic')
          ? Math.max(magenta, count([0, 255, 0], index)) > 2400
          : magenta > 1500;
      });
    };
    try {
      for (const mode of ['light', 'dark'] as const) {
        setAppearance(mode);
        await pause(1500);
        jestExpect(await tinted(`glass-tint-${mode}`)).toEqual(ids);
      }
    } finally {
      resetAppearance();
    }

    // Disabled, the icons go gray with their labels, and come back
    await element(by.id('regression-tint-toggle')).tap();
    await pause(1500);
    jestExpect(await tinted('glass-tint-disabled')).toEqual([]);
    await element(by.id('regression-tint-toggle')).tap();
    await pause(1500);
    jestExpect(await tinted('glass-tint-enabled')).toEqual(ids);
  });

  it('fills a disabled button with disabledColor', async () => {
    // A disabled glass button ignored disabledColor: UIKit grays the glass
    // tint and skips the background color transformer that filled buttons
    // follow. The demo's custom disabled container is green; each disabled
    // button in the custom rows must be green-dominated, in light and dark.
    if (isAndroid()) return;
    await selectCase('loading');
    await element(by.id('regression-loading-submit')).tap();
    await pause(800);
    const variants = [
      'prominentGlass',
      'glass',
      'prominentClearGlass',
      'clearGlass',
      'filled',
      'tonal',
    ];
    const ids = ['custom', 'submit-custom'].flatMap((state) =>
      variants.map((variant) => `regression-loading-${variant}-${state}`)
    );
    type Frame = { x: number; y: number; width: number; height: number };
    const frameOf = async (id: string) =>
      ((await element(by.id(id)).getAttributes()) as { frame: Frame }).frame;
    const pointsWide = (await frameOf('demo-scroll')).width;
    const frames: Frame[] = [];
    for (const id of ids) frames.push(await frameOf(id));
    // The share of a frame's pixels that are clearly green (glass blends
    // the color with what's behind it, so no exact match)
    const greenShare = (image: PNG, frame: Frame) => {
      const scale = image.width / pointsWide;
      const x0 = Math.round(frame.x * scale);
      const x1 = Math.round((frame.x + frame.width) * scale);
      const y0 = Math.round(frame.y * scale);
      const y1 = Math.round((frame.y + frame.height) * scale);
      let green = 0;
      for (let y = y0; y < y1; y++) {
        for (let x = x0; x < x1; x++) {
          const i = (y * image.width + x) * 4;
          const [r, g, b] = [
            image.data[i]!,
            image.data[i + 1]!,
            image.data[i + 2]!,
          ];
          if (g > r + 30 && g > b + 30) green += 1;
        }
      }
      return green / Math.max(1, (x1 - x0) * (y1 - y0));
    };
    try {
      for (const mode of ['light', 'dark'] as const) {
        setAppearance(mode);
        await pause(1500);
        const image = await readScreenshot(
          await device.takeScreenshot(`disabled-color-${mode}`)
        );
        const gray = ids.flatMap((id, index) => {
          const share = greenShare(image, frames[index]!);
          return share < 0.4 ? [`${id} (${Math.round(share * 100)}%)`] : [];
        });
        if (gray.length > 0) {
          throw new Error(`${mode}: not in disabledColor: ${gray.join(', ')}`);
        }
      }
    } finally {
      resetAppearance();
    }
  });

  it('settles at its first size when a size changes and changes back', async () => {
    // A measuring iOS view compared a new size with its committed state,
    // which keeps the old size until a request on its way lands. A size that
    // changed and changed back before then (helper text shown for one
    // commit) was skipped on the way back, so the field kept the taller
    // height. The fix, first in SelectionMenu (#243), is shared by every
    // measuring view. Android views compare with the size they last reported.
    if (isAndroid()) return;
    await selectCase('size');
    type Frame = { height: number };
    const heightOf = async (id: string) =>
      ((await element(by.id(id)).getAttributes()) as { frame: Frame }).frame
        .height;
    const reference = await heightOf('regression-size-reference');
    jestExpect(await heightOf('regression-size-field')).toBeCloseTo(
      reference,
      0
    );
    for (let round = 1; round <= 3; round++) {
      await element(by.id('regression-size-flip')).tap();
      await expectText('regression-size-rounds', `Rounds: ${round}`);
      await pause(1000);
      jestExpect(await heightOf('regression-size-field')).toBeCloseTo(
        reference,
        0
      );
    }
  });

  it('reads the app labels and shows no untranslated English', async () => {
    // #299: the password toggle takes the app's labels, a menu with no
    // placeholder shows no "Select", and the Android system date and time
    // dialogs use the system's OK and Cancel
    await selectCase('labels');
    const show = element(by.label('Afficher le mot de passe'));
    await waitFor(show).toExist().withTimeout(5000);
    await expect(element(by.label('Show password'))).not.toExist();
    await show.atIndex(0).tap();
    await pause(500);
    if (isAndroid()) {
      // Material's toggle keeps one label, read with its checked state
      await expect(show.atIndex(0)).toExist();
    } else {
      await waitFor(element(by.label('Masquer le mot de passe')))
        .toExist()
        .withTimeout(3000);
      await expect(show).not.toExist();
    }
    await expect(element(by.label('Hide password'))).not.toExist();

    await expect(element(by.id('regression-empty-menu'))).toBeVisible();
    await expect(element(by.id('regression-empty-boxed-menu'))).toBeVisible();
    await expect(element(by.text('Select'))).not.toExist();
    await expect(element(by.label('Select'))).not.toExist();

    if (isAndroid()) {
      await element(by.id('regression-open-datetime')).tap();
      await waitFor(element(by.text('OK')))
        .toBeVisible()
        .withTimeout(7000);
      await expect(element(by.text('Next'))).not.toExist();
      await element(by.text('Cancel')).tap();
      await expectText('regression-datetime-closed', '1');
    }
  });

  it('mirrors native views in a right-to-left subtree', async () => {
    // #311: React lays a `direction: 'rtl'` subtree out right to left, but
    // only marks the component view; UIKit's own direction followed the
    // app's language, so native views inside stayed left to right. Android
    // views resolve their direction from the layout already.
    if (isAndroid()) return;
    await selectCase('rtl');
    type Frame = { x: number; y: number; width: number; height: number };
    const frameOf = async (id: string) =>
      ((await element(by.id(id)).getAttributes()) as { frame: Frame }).frame;

    // Segments run from the right
    const first = await frameOf('regression-rtl-segment-one');
    const last = await frameOf('regression-rtl-segment-three');
    jestExpect(first.x).toBeGreaterThan(last.x);

    // The chip's close button is at its left (trailing) end
    const chip = await frameOf('regression-rtl-chip');
    const close = await frameOf('regression-rtl-chip-close');
    jestExpect(close.x + close.width / 2).toBeLessThan(chip.x + chip.width / 2);

    // A leading label is at the field's right: the input (the element with
    // the testID) and the supporting text under it start at the left edge
    const box = await frameOf('regression-rtl-field-box');
    const input = await frameOf('regression-rtl-field');
    const help = await frameOf('regression-rtl-field-help');
    jestExpect(input.x).toBeCloseTo(box.x, 0);
    jestExpect(input.x + input.width).toBeLessThan(box.x + box.width - 50);
    jestExpect(help.x).toBeCloseTo(box.x, 0);
  });
});
