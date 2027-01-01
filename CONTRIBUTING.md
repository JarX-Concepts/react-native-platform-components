# Contributing

Contributions are welcome. This library provides native UI components for React Native (TextField, DatePicker, ContextMenu, ActionSheet, Dialog, SelectionMenu, SegmentedControl, TabBar, NavigationRail, Button, ButtonGroup, Chip, ChipGroup, Switch, Checkbox, RadioGroup, RadioButton, FloatingActionButton, FloatingToolbar, FormSection, GlassDisclosure, ProgressIndicator, LiquidGlass, LiquidGlassContainer) built on Fabric and Codegen, on the platform's own UI toolkit: UIKit on iOS, Material Components on Android.

Before contributing, please read the [code of conduct](./CODE_OF_CONDUCT.md).

Looking for something to pick up? Issues labeled [good first issue](https://github.com/JarX-Concepts/react-native-platform-components/labels/good%20first%20issue) are scoped for a first contribution.

## Development workflow

This project is a monorepo managed with [Yarn workspaces](https://yarnpkg.com/features/workspaces):

- Library source in the root directory (`src/`, `ios/`, `android/`, `shared/`, `plugin/`)
- Bare React Native example app in `example/` (also hosts the Detox tests)
- Expo example app in `example-expo/` (exercises the config plugin)
- Documentation site in `docs/` (`yarn docs start` to preview)

### Prerequisites

- Node.js (see [`.nvmrc`](./.nvmrc) for the version)
- Yarn 4.x (specified in `packageManager`)
- Xcode (for iOS development)
- Android Studio with an emulator (for Android development)

### Setup

```sh
yarn
```

> This project uses Yarn workspaces. npm is not supported.

### Running the bare example app

```sh
yarn example start     # Metro
yarn example ios
yarn example android
```

JavaScript changes reflect immediately. Native code changes require a rebuild.

### Running the Expo example app

The library does not run in Expo Go, so the Expo example uses a dev client:

```sh
yarn build:plugin              # compile the config plugin used by prebuild
yarn example-expo prebuild
yarn example-expo ios
yarn example-expo android
```

Re-run `prebuild` after changing the config plugin or `example-expo/app.json`.

## Project layout

| Path                                                                       | What lives there                                                                                                                              |
| -------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/<Component>.tsx`                                                      | Public TypeScript component and its props                                                                                                     |
| `src/<Component>NativeComponent.ts`                                        | Codegen spec for the Fabric view                                                                                                              |
| `src/index.tsx`, `src/index.web.tsx`                                       | Public exports for native and web                                                                                                             |
| `ios/PC<Component>.swift`                                                  | iOS implementation (UIKit)                                                                                                                    |
| `ios/PC<Component>.h`, `ios/PC<Component>.mm`                              | Fabric component view bridging into the Swift implementation                                                                                  |
| `android/src/main/java/com/platformcomponents/PC<Component>View.kt`        | Android implementation                                                                                                                        |
| `android/src/main/java/com/platformcomponents/PC<Component>ViewManager.kt` | Android view manager (props, events, Fabric state)                                                                                            |
| `android/src/main/java/com/platformcomponents/PCThemeSupport.kt`           | Theme guards: build Material widgets through `PCThemeSupport.materialContext(...)` so an AppCompat app theme falls back instead of crashing   |
| `android/src/main/res/values/styles.xml`                                   | Bundled Material 3 dialog themes used by that fallback                                                                                        |
| `shared/`                                                                  | Custom C++ shadow nodes and component descriptors for components that measure themselves natively                                             |
| `plugin/src/index.ts`                                                      | Expo config plugin (compiled to `plugin/build` by `yarn build:plugin`)                                                                        |
| `docs/docs/`                                                               | Documentation site content (Docusaurus). The README stays short and links here; document props and behavior on the component pages            |
| `example/e2e/`                                                             | Detox flows for all components                                                                                                                |
| `scripts/generate-readme-gifs.sh`                                          | Regenerates the README GIFs from Detox recordings                                                                                             |
| `scripts/visuals/`                                                         | Builds the README hero grid, social card and showreel from those recordings (ffmpeg + headless Chrome); `yarn generate:visuals` runs it alone |

### Editing native code

**iOS (Swift / Objective-C++):** open `example/ios/PlatformComponentsExample.xcworkspace` in Xcode. The library sources are under `Pods > Development Pods > react-native-platform-components`.

**Android (Kotlin):** open `example/android` in Android Studio. The library module is `react-native-platform-components`.

Both example apps run with the New Architecture. Confirm it in Metro's logs:

```
Running "PlatformComponentsExample" with {"fabric":true,"initialProps":{"concurrentRoot":true},"rootTag":1}
```

### Adding a component

1. Codegen spec in `src/<Name>NativeComponent.ts`, public wrapper in `src/<Name>.tsx`, and export from `src/index.tsx`. Add its web fallback to `src/web/<Name>.tsx`, its public props to `WebComponentProps` in `src/webComponents.ts`, and its typed wrapper to `src/web/components.tsx` and `src/index.web.tsx`. Document web limitations and preserve consumer overrides (see the [web guide](./docs/docs/guides/web.md)).
2. iOS: `ios/PC<Name>.swift` plus the `.h`/`.mm` Fabric view, and an entry in `codegenConfig.ios.componentProvider` in `package.json`.
3. Android: `PC<Name>View.kt` and `PC<Name>ViewManager.kt`, registered in `PlatformComponentsPackage.kt`. Build Material widgets from `PCThemeSupport.materialContext(...)`.
4. Demo in `example/src/<Name>Demo.tsx` and `example-expo/src/App.tsx`, a Detox flow in `example/e2e/component.test.ts`, unit tests for the native wrapper and web implementation, component documentation in `docs/docs/components/`, and visuals.

### Sizing props

Let the platform decide. Use a named size only when a platform defines that scale, and map each name onto it. The platform's size sets the font, icon, padding, corner shape and touch target together, so the same name may give different heights on iOS and Android. Examples: `Button`'s `size` uses `UIButton.Configuration.Size` and the Material 3 Expressive sizes, `FloatingActionButton`'s `size` uses the Material FAB sizes, and `TextField`'s `android.dense` uses Material density. Don't invent a scale the platforms don't have.

Everywhere else, take numbers in points (dp), named after what they set. Field-like controls use `minFieldHeight` and `fieldPaddingHorizontal`, as `TextField` does. Other boxes use `minHeight` and a padding prop. Keep the platform's own size as the default, and let a `style` height override a named size when exact alignment matters.

## Scripts

| Command                   | Description                                                                  |
| ------------------------- | ---------------------------------------------------------------------------- |
| `yarn`                    | Install dependencies                                                         |
| `yarn typecheck`          | Type-check with TypeScript                                                   |
| `yarn lint`               | Lint with ESLint (`yarn lint --fix` to auto-fix)                             |
| `yarn test`               | Unit tests (Jest), including the config plugin tests                         |
| `yarn build:plugin`       | Compile the Expo config plugin                                               |
| `yarn example <cmd>`      | Run a script in the bare example app                                         |
| `yarn example-expo <cmd>` | Run a script in the Expo example app                                         |
| `yarn generate:gifs`      | Regenerate the README GIFs (runs the full Detox suite on both platforms)     |
| `yarn generate:visuals`   | Rebuild the README hero, social card and showreel from the newest recordings |
| `yarn clean`              | Clean build artifacts                                                        |

### E2E testing (Detox)

Full suites:

```sh
yarn example test:e2e:ios
yarn example test:e2e:android
```

To run a single flow, build once and call Jest directly (Yarn 4 rejects the argument forwarding that `detox test` relies on):

```sh
cd example
yarn detox build --configuration android.emu.release
DETOX_CONFIGURATION=android.emu.release yarn jest:e2e -t "Segmented Control"
```

Use `ios.sim.release` for iOS. Recordings land in `example/artifacts/<configuration>.<timestamp>/`.

To turn those recordings into just that component's GIFs, name them:
`SKIP_E2E=1 GIFS=ios-segmentedcontrol,android-segmentedcontrol ./scripts/generate-readme-gifs.sh`
(`TRIM_<GIF NAME>=<s>` sets where a GIF starts). Each GIF is capped at 45 s
on iOS and 30 s on Android (`MAX_<GIF NAME>=<s>` overrides one) and at 5 MiB,
past which it is re-encoded at a lower frame rate. The script header lists
these settings.

`example/e2e/native-regressions.test.ts` covers controlled selections, date
dialog lifecycle, disabled menu options, the Material dropdown of an embedded
SelectionMenu and TextField accessory/focus behavior.
Image cases start a local HTTP server on port 18763, verify the native requests
and assert rendered image colors, including cache isolation and iOS menu reloads.
The **Native Regressions** demo exposes the same cases for manual inspection;
network image cases require that test server.

`example/e2e/long-labels.test.ts` opens the **Long Labels** demo in German,
Finnish, Vietnamese, Thai and Arabic and checks from the element frames that no
control, segment, tab, destination, button, chip or dialog action spills out of
its container or overlaps its neighbor. To look at the demo right to left on
Android, set the app's locale with
`adb shell cmd locale set-app-locales platformcomponents.example --locales ar`
(and `--locales ""` to undo it); on iOS, launch the app with the arguments
`-RCTI18nUtil_forceRTL YES -AppleLanguages "(ar)" -NSForceRightToLeftWritingDirection YES`
(Detox: `launchArgs`).

Android also has native widget tests for dialog ownership, filtered text,
icon colors, placeholders and touch events. With an emulator running:

```sh
cd example/android
./gradlew :app:connectedReleaseAndroidTest -DtestBuildType=release \
  -Pandroid.testInstrumentationRunnerArguments.class=platformcomponents.example.NativeRegressionTest
```

Run `yarn tsc -p example/tsconfig.json` from the repository root to check the
example and Detox tests. Root `yarn typecheck` checks the library. Build the
documentation with `yarn docs build` to catch broken links and invalid pages.

After `yarn prepare`, run `node scripts/check-web-consumer-types.js` to validate
the published browser declarations under bundler and NodeNext resolution. This
checks accepted and rejected props, adapters and field refs through the package
exports, independently of the source aliases used by the examples. CI runs this
check after building the package.

Jest's React Native mocks cannot verify native rendering or browser semantics.
For UI changes, inspect the affected native demo and the real web controls in
a browser, including keyboard operation and narrow layouts.

## Commit message convention

We use [conventional commits](https://www.conventionalcommits.org/en). The type decides the next version:

- `fix`: bug fixes (patch)
- `feat`: new features (minor)
- `refactor`, `docs`, `test`, `chore`, `ci`: no release on their own

Pre-commit hooks (via [lefthook](https://github.com/evilmartians/lefthook)) lint staged files and verify the commit message format.

## Pull requests

- Keep PRs focused on a single change
- Ensure `yarn typecheck`, `yarn lint` and `yarn test` pass
- Add tests when possible
- CI on a pull request runs only lint, types, unit tests and the package build. Run the full Detox suites on iOS and Android locally before a merge: [AGENTS.md](AGENTS.md) lists every step. The full CI workflow (native builds, both e2e suites, iOS 27.2) runs on demand: `gh workflow run ci.yml --ref <branch>`
- For API or architectural changes, open an issue first to discuss

> **First time contributing?** See [How to Contribute to an Open Source Project on GitHub](https://app.egghead.io/playlists/how-to-contribute-to-an-open-source-project-on-github).

## Releases

Releases are cut from `main` by the maintainer through the **Release** GitHub Action (Actions → Release → Run workflow). [release-it](https://github.com/release-it/release-it) computes the version from the conventional commits since the last tag, updates `CHANGELOG.md`, publishes to npm, and creates the GitHub release. Contributors do not bump versions.
