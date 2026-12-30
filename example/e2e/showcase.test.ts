import { execFileSync } from 'child_process';
import {
  adbPath,
  cleanStatusBar,
  isAndroid,
  pause,
  selectDemo,
  setAppearance,
  resetAppearance,
} from './testHelpers';

// Screenshots of the Showcase demo for the social card and the README
// visuals (scripts/visuals), in light and dark mode. Off unless
// E2E_SHOWCASE=1, so the regular suite doesn't run it:
//
//   E2E_SHOWCASE=1 DETOX_CONFIGURATION=ios.sim.release yarn jest:e2e e2e/showcase.test.ts
//
// The PNGs land in artifacts/<configuration>.<timestamp>/<this test>/.
const describeShowcase = process.env.E2E_SHOWCASE ? describe : describe.skip;

describeShowcase('Showcase', () => {
  beforeAll(async () => {
    await cleanStatusBar();
    await device.launchApp({ newInstance: true });
  });

  const dark = (on: boolean) => {
    if (isAndroid()) {
      const mode = on ? 'yes' : 'no';
      execFileSync(adbPath(), [
        '-s',
        device.id,
        'shell',
        'cmd',
        'uimode',
        'night',
        mode,
      ]);
    } else if (on) {
      setAppearance('dark');
    } else {
      resetAppearance();
    }
  };

  afterAll(() => {
    dark(false);
  });

  it('captures the showcase screen', async () => {
    await selectDemo('Showcase');
    await waitFor(element(by.id('showcase')))
      .toBeVisible()
      .withTimeout(10000);
    // The photo comes from the network
    await pause(4000);
    await device.takeScreenshot('showcase-light');
    dark(true);
    await pause(2500);
    await device.takeScreenshot('showcase-dark');
  });
});
