# Agent guide

## Before merging into main: run every test locally

CI on pushes and pull requests runs only the quick Linux checks: lint, types,
unit tests and the package build. It doesn't build the native apps or run the
Detox suites. Those run on your machine, and **a branch merges into main only
after all of the steps below pass locally on its final commit**. If you change
anything after a run, run the affected steps again.

From the repository root:

```sh
yarn install
```

### 1. Lint and types

```sh
yarn lint
node scripts/check-ios-swift-header-imports.js
yarn typecheck
yarn tsc -p example/tsconfig.json
yarn tsc -p example-expo/tsconfig.json
```

### 2. Unit tests

```sh
yarn test
```

### 3. Package and docs build

```sh
yarn prepare
node scripts/check-web-consumer-types.js
yarn docs build
```

### 4. iOS end-to-end suite

Release build on an iPhone 17 Pro Max simulator (iOS 26):

```sh
cd example
bundle install
bundle exec pod install --project-directory=ios
yarn detox build --configuration ios.sim.release
DETOX_CONFIGURATION=ios.sim.release yarn jest:e2e
```

### 5. Android end-to-end suite

Release build on the `Pixel_9_API_35` emulator:

```sh
cd example
yarn detox build --configuration android.emu.release
DETOX_CONFIGURATION=android.emu.release yarn jest:e2e
```

`yarn jest:e2e` with no filter runs every flow in `example/e2e/`:
`component.test.ts`, `native-regressions.test.ts` and `long-labels.test.ts`.
Call Jest directly, as above. Under Yarn 4, `detox test` rejects the
arguments it forwards.

### What counts as passing

- Every flow passes on both platforms. A skipped or `.only` flow doesn't count.
- If a flow fails, run it once more on its own
  (`-t "<flow name>"`) to rule out the machine. If it fails twice, fix it
  before merging. Don't raise a timeout to get a slow flow through without
  finding out why it slowed.
- In the pull request description, list the steps you ran, on which
  simulator and emulator, with the pass counts.

### Changes that need more than the local suite

The full CI workflow still exists and runs on demand on any branch. Start it
(`gh workflow run ci.yml --ref <branch>`) when a change affects:

- **iOS 27 behavior.** It runs the iOS suite on iOS 27.2, built with Xcode 27.
  Locally, that needs Xcode 27 and `E2E_TIMEOUT_SCALE=4`.
- **Native build setup.** This means the podspec, Gradle files, the Expo
  config plugin, or the minimum React Native or Expo version. It builds the
  Expo examples, the Expo SDK 54 floor app, the Android RN 0.76 build and the
  Xcode 16.4 build.

## Running Detox next to other agents

- Give each agent its own simulator or emulator, and run one Detox run per
  device at a time. Pin an iOS simulator with
  `DETOX_DEVICE_NAME="iPhone 17 Pro Max,iOS 26.2"`. For Android, start the
  emulator yourself on a free port
  (`emulator -avd Pixel_9_API_35 -port <port>`) and run the suite against it
  with `DETOX_CONFIGURATION=android.att.release DETOX_DEVICE_NAME=emulator-<port>`.
  `android.emu.release` accepts only an AVD name there.
- Stop only the processes you started, by PID. Never `pkill` Jest,
  simulators, emulators or Xcode, and never run `gradlew --stop`.
- Delete your build output and worktrees when you finish:
  `example/ios/build/Build`, `example/ios/build/Logs`, `example/artifacts`.
  Keep `example/ios/build/generated`, which `pod install` writes and the
  next build needs.

## Commits

Use [conventional commits](https://www.conventionalcommits.org/en). The type
sets the next version (see CONTRIBUTING.md). The pre-commit hooks lint the
staged files and check the message.
