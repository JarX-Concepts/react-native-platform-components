// What the README visuals show: for every component, the moment of each
// platform's Detox recording to use, and the part of the screen to keep.
//
// Crops are fractions of the frame ({ x, y, w, h } from the top-left), so
// they hold across simulator and emulator resolutions. Times are seconds into
// the recording. The flows navigate from the Date Picker demo first, so most
// times sit after the first few seconds.
//
// Stills feed the hero grid and the social card; clips feed the showreel.

export const COMPONENTS = [
  {
    key: 'theme',
    name: 'Theme',
    test: 'Theme',
    native: { ios: 'useNativeTheme()', android: 'brand color and appearance, app-wide' },
    caption: 'Brand color and dark mode from JavaScript, applied to every component',
    // The brand color moving through the Buttons, Switch, Checkbox,
    // RadioGroup, ProgressIndicator and Chips at the top of the demo:
    // Default, Teal, Indigo, Orange, then dark mode and Teal again while
    // dark. The flows wait 2-10 s between those steps (and toggle the Switch
    // and pick a segment before going dark), so each clip is cut from
    // segments around the changes; the content holds still between them, so
    // the cuts barely show. Segment starts are the recordings' own
    // timestamps, not -ss positions (see showreel.mjs).
    clip: {
      duration: 9.0,
      ios: {
        segments: [
          { start: 9.25, duration: 1.7 }, // Teal at 9.78
          { start: 12.4, duration: 1.5 }, // Indigo at 12.76
          { start: 15.35, duration: 1.6 }, // Orange at 15.76
          { start: 25.55, duration: 2.1 }, // dark at 26.30
          { start: 28.75, duration: 2.1 }, // Teal at 29.29
        ],
        crop: { x: 0.03, y: 0.12, w: 0.94, h: 0.84 },
      },
      android: {
        segments: [
          { start: 12.4, duration: 1.7 }, // Teal at 13.0
          { start: 14.45, duration: 1.5 }, // Indigo at 14.9
          { start: 17.5, duration: 1.6 }, // Orange at 17.9
          { start: 24.2, duration: 4.2 }, // dark at 25.2, Teal at 27.2
        ],
        crop: { x: 0.03, y: 0.14, w: 0.94, h: 0.82 },
      },
    },
  },
  {
    key: 'datepicker',
    name: 'DatePicker',
    test: 'Date Picker',
    native: { ios: 'UIDatePicker', android: 'MaterialDatePicker' },
    still: {
      // The modal pickers over the page, each fitted whole on the color
      // around it: the iOS calendar popup, and the Material date dialog in its
      // text input mode with a custom title and buttons on Android.
      ios: { time: 9.2, crop: { x: 0.145, y: 0.553, w: 0.71, h: 0.392 }, bg: '#e3e7e9' },
      android: { time: 10.5, crop: { x: 0.04, y: 0.35, w: 0.92, h: 0.32 }, bg: '#9ea3a2' },
    },
    // The social card's tile is wider than tall: the dialog fitted whole
    social: {
      android: { time: 10.5, crop: { x: 0.04, y: 0.35, w: 0.92, h: 0.32 }, bg: '#9ea3a2', fit: 'contain' },
    },
    clip: {
      ios: { start: 8.0, crop: { x: 0.03, y: 0.36, w: 0.94, h: 0.6 } },
      android: { start: 8.4, crop: { x: 0.03, y: 0.14, w: 0.94, h: 0.78 } },
    },
  },
  {
    key: 'textfield',
    name: 'TextField',
    test: 'Text Field',
    native: { ios: 'UITextField', android: 'TextInputLayout' },
    still: {
      ios: { time: 28.2, crop: { x: 0.03, y: 0.085, w: 0.94, h: 0.585 } },
      // Below the Name section (first, middle and last fields)
      android: { time: 20.0, crop: { x: 0.03, y: 0.43, w: 0.94, h: 0.47 } },
    },
    clip: {
      ios: { start: 24.3, crop: { x: 0.03, y: 0.085, w: 0.94, h: 0.55 } },
      android: { start: 16.9, crop: { x: 0.03, y: 0.43, w: 0.94, h: 0.5 } },
    },
  },
  {
    key: 'searchfield',
    name: 'SearchField',
    test: 'Search Field',
    native: { ios: 'UISearchTextField', android: 'Material 3 SearchBar' },
    // The still: the field with its camera action above the bar with Cancel
    // (a glass ✕ since iOS 26), typed into, with its clear button; on
    // Android the pill with text and its clear button. The clips type a
    // query and the matches below narrow to it.
    still: {
      ios: { time: 27.3, crop: { x: 0.03, y: 0.135, w: 0.94, h: 0.45 } },
      android: { time: 15.6, crop: { x: 0.03, y: 0.135, w: 0.94, h: 0.45 } },
    },
    clip: {
      ios: { start: 8.6, crop: { x: 0.03, y: 0.135, w: 0.94, h: 0.42 } },
      android: { start: 8.0, crop: { x: 0.03, y: 0.135, w: 0.94, h: 0.42 } },
    },
  },
  {
    key: 'segmentedcontrol',
    name: 'SegmentedControl',
    test: 'Segmented Control',
    native: { ios: 'UISegmentedControl', android: 'MaterialButtonToggleGroup' },
    still: {
      ios: { time: 11.0, crop: { x: 0.03, y: 0.14, w: 0.94, h: 0.52 } },
      android: { time: 9.4, crop: { x: 0.03, y: 0.14, w: 0.94, h: 0.58 } },
    },
    clip: {
      ios: { start: 4.0, crop: { x: 0.03, y: 0.14, w: 0.94, h: 0.4 } },
      android: { start: 7.0, crop: { x: 0.03, y: 0.14, w: 0.94, h: 0.43 } },
    },
  },
  {
    key: 'tabbar',
    name: 'TabBar',
    test: 'Tab Bar',
    native: { ios: 'UITabBar', android: 'BottomNavigationView' },
    // Stills: the bar and its selection rows, wide like the hero row. Clips
    // also take in the floating bar below: the iOS 26 Liquid Glass capsule,
    // the Material bar in a FloatingToolbar on Android.
    still: {
      ios: { time: 28.0, crop: { x: 0.03, y: 0.485, w: 0.94, h: 0.165 } },
      android: { time: 22.3, crop: { x: 0.03, y: 0.655, w: 0.94, h: 0.175 } },
    },
    // The social card's tile is squarer: the rows around the bar too
    social: {
      ios: { time: 28.0, crop: { x: 0.03, y: 0.41, w: 0.94, h: 0.32 } },
    },
    clip: {
      ios: { start: 6.0, crop: { x: 0.03, y: 0.13, w: 0.94, h: 0.36 } },
      android: { start: 8.2, crop: { x: 0.03, y: 0.14, w: 0.94, h: 0.4 } },
    },
  },
  {
    key: 'navigationrail',
    name: 'NavigationRail',
    test: 'Navigation Rail',
    native: { ios: 'tab-style UIButtons', android: 'NavigationRailView' },
    // The rail beside the destination it shows. iOS has no rail: it falls
    // back to a column of tab-style buttons.
    still: {
      ios: { time: 4.2, crop: { x: 0.03, y: 0.165, w: 0.94, h: 0.45 } },
      android: { time: 7.0, crop: { x: 0, y: 0.19, w: 1, h: 0.49 } },
    },
    clip: {
      ios: { start: 4.0, crop: { x: 0.03, y: 0.15, w: 0.94, h: 0.5 } },
      android: { start: 7.8, crop: { x: 0.02, y: 0.19, w: 0.96, h: 0.51 } },
    },
  },
  {
    key: 'button',
    name: 'Button',
    test: 'Button',
    native: { ios: 'UIButton', android: 'MaterialButton' },
    still: {
      ios: { time: 41.5, crop: { x: 0.03, y: 0.155, w: 0.94, h: 0.6 } },
      android: { time: 38.5, crop: { x: 0.03, y: 0.445, w: 0.94, h: 0.52 } },
    },
    clip: {
      ios: { start: 4.0, crop: { x: 0.03, y: 0.14, w: 0.94, h: 0.4 } },
      android: { start: 8.2, crop: { x: 0.03, y: 0.14, w: 0.94, h: 0.46 } },
    },
  },
  {
    key: 'chip',
    name: 'Chip',
    test: 'Chip',
    flow: 'Chip group selection',
    native: { ios: 'capsule UIButtons', android: 'Material Chip / ChipGroup' },
    // The single-select time frame, the scrolling row and the multi-select
    // filters with their input chips. The clip runs longer than the others
    // so it reaches the filters; the Android recording ends a little before
    // it does, and its last frame holds.
    still: {
      ios: { time: 12.6, crop: { x: 0.03, y: 0.135, w: 0.94, h: 0.5 } },
      android: { time: 12.5, crop: { x: 0.03, y: 0.135, w: 0.94, h: 0.5 } },
    },
    clip: {
      duration: 6.0,
      ios: { start: 6.0, crop: { x: 0.03, y: 0.135, w: 0.94, h: 0.5 } },
      android: { start: 7.1, crop: { x: 0.03, y: 0.135, w: 0.94, h: 0.5 } },
    },
  },
  {
    key: 'switch',
    name: 'Switch',
    test: 'Switch',
    native: { ios: 'UISwitch', android: 'MaterialSwitch' },
    // The settings rows (one line, wrapping, disabled), the standalone
    // switches and the custom colors. The clip turns Wi-Fi off and on again.
    still: {
      ios: { time: 12.8, crop: { x: 0.03, y: 0.135, w: 0.94, h: 0.47 } },
      android: { time: 10.9, crop: { x: 0.03, y: 0.135, w: 0.94, h: 0.45 } },
    },
    clip: {
      ios: { start: 7.4, crop: { x: 0.03, y: 0.135, w: 0.94, h: 0.3 } },
      android: { start: 7.6, crop: { x: 0.03, y: 0.135, w: 0.94, h: 0.3 } },
    },
  },
  {
    key: 'checkbox',
    name: 'Checkbox',
    test: 'Checkbox',
    native: { ios: 'circle SF Symbols in a list row', android: 'MaterialCheckBox' },
    // The agreement in its error state above the small legal text
    // (labelStyle). The clip submits unchecked, checks the agreement, then
    // checks every child from the indeterminate parent below. The iOS flow
    // waits longer between those steps, so its clip is cut from segments
    // around them (recording timestamps, as for Theme).
    still: {
      ios: { time: 10.8, crop: { x: 0.03, y: 0.135, w: 0.94, h: 0.47 } },
      android: { time: 9.9, crop: { x: 0.03, y: 0.135, w: 0.94, h: 0.45 } },
    },
    clip: {
      duration: 4.0,
      ios: {
        segments: [
          { start: 9.8, duration: 1.3 }, // the error at 10.3
          { start: 11.7, duration: 1.2 }, // the agreement checked at 12.3
          { start: 13.6, duration: 1.5 }, // every child checked at 14.3
        ],
        crop: { x: 0.03, y: 0.135, w: 0.94, h: 0.655 },
      },
      android: { start: 8.6, crop: { x: 0.03, y: 0.135, w: 0.94, h: 0.6 } },
    },
  },
  {
    key: 'radiogroup',
    name: 'RadioGroup',
    test: 'Radio Group',
    flow: 'Radio Group selection',
    native: { ios: 'list rows with a checkmark', android: 'MaterialRadioButton' },
    // The delivery options with Express chosen, fitted whole on the page's
    // color; the flow scrolls the group to the bottom of the screen. The clip
    // shows the validation message, then a choice.
    still: {
      ios: { time: 13.4, crop: { x: 0.03, y: 0.632, w: 0.94, h: 0.358 }, bg: '#ebf0f1' },
      android: { time: 13.8, crop: { x: 0.03, y: 0.64, w: 0.94, h: 0.318 }, bg: '#ebf0ef' },
    },
    clip: {
      ios: { start: 11.0, crop: { x: 0.03, y: 0.6, w: 0.94, h: 0.39 } },
      android: { start: 11.0, crop: { x: 0.03, y: 0.62, w: 0.94, h: 0.36 } },
    },
  },
  {
    key: 'floatingactionbutton',
    name: 'FloatingActionButton',
    test: 'Floating Action Button',
    native: { ios: 'round prominent UIButton', android: 'FloatingActionButton' },
    // The four sizes and the extended button; the clips shrink it to its
    // icon and extend it again
    still: {
      ios: { time: 10.0, crop: { x: 0.03, y: 0.14, w: 0.94, h: 0.455 } },
      android: { time: 13.5, crop: { x: 0.03, y: 0.13, w: 0.94, h: 0.455 } },
    },
    clip: {
      ios: { start: 14.2, crop: { x: 0.03, y: 0.135, w: 0.94, h: 0.485 } },
      android: { start: 17.6, crop: { x: 0.03, y: 0.13, w: 0.94, h: 0.5 } },
    },
  },
  {
    key: 'progressindicator',
    name: 'ProgressIndicator',
    test: 'Progress Indicator',
    native: { ios: 'UIProgressView', android: 'Material 3 progress indicators' },
    // The clips run the demo's simulated upload from 0 to 100%
    still: {
      ios: { time: 18.25, crop: { x: 0.03, y: 0.475, w: 0.94, h: 0.47 } },
      android: { time: 18.3, crop: { x: 0.03, y: 0.47, w: 0.94, h: 0.45 } },
    },
    clip: {
      duration: 4.5,
      ios: { start: 14.4, crop: { x: 0.03, y: 0.14, w: 0.94, h: 0.56 } },
      android: { start: 15.2, crop: { x: 0.03, y: 0.135, w: 0.94, h: 0.6 } },
    },
  },
  {
    key: 'contextmenu',
    name: 'ContextMenu',
    test: 'Context Menu',
    native: { ios: 'UIContextMenuInteraction', android: 'PopupMenu' },
    still: {
      // The submenu with its destructive row, cut to the hero's three-column
      // tiles, a little taller than wide
      ios: { time: 12.3, crop: { x: 0.28, y: 0.37, w: 0.7, h: 0.4 } },
      android: { time: 10.25, crop: { x: 0.3, y: 0.31, w: 0.66, h: 0.36 } },
    },
    // The social card's tile is wider than tall: the whole row too
    social: {
      ios: { time: 12.3, crop: { x: 0.03, y: 0.4, w: 0.94, h: 0.32 } },
    },
    clip: {
      ios: { start: 6.2, crop: { x: 0.03, y: 0.22, w: 0.97, h: 0.48 } },
      android: { start: 8.2, crop: { x: 0.03, y: 0.3, w: 0.94, h: 0.4 } },
    },
  },
  {
    key: 'actionsheet',
    name: 'ActionSheet',
    test: 'Action Sheet',
    native: { ios: 'UIAlertController', android: 'BottomSheetDialog' },
    // iOS 26 shows the anchored sheet as a popover pointing at its button;
    // Android, the Material modal bottom sheet with icons and the
    // destructive Remove File row. The clips pick a source, then reopen
    // the sheet with the file set and remove it.
    still: {
      ios: { time: 9.5, crop: { x: 0.05, y: 0.075, w: 0.9, h: 0.38 } },
      android: { time: 17.0, crop: { x: 0, y: 0.612, w: 1, h: 0.388 } },
    },
    clip: {
      ios: { start: 6.0, crop: { x: 0.03, y: 0.075, w: 0.94, h: 0.42 } },
      // The file row at the top, the sheet at the bottom
      android: { start: 7.7, crop: { x: 0, y: 0.12, w: 1, h: 0.88 } },
    },
  },
  {
    key: 'popover',
    name: 'Popover',
    test: 'Popover',
    native: { ios: 'UIPopoverPresentationController', android: 'PopupWindow or BottomSheetDialog' },
    caption: 'React content in a popover pointing at its control (a sheet by default on phones)',
    // Kept a popover on the phone (adaptiveStyle 'popover'): on iOS the
    // popover over the toolbar with its arrow at the bell, on Android the
    // anchored Material popup. The clips open it and tap a notification.
    still: {
      ios: { time: 21.5, crop: { x: 0, y: 0.065, w: 1, h: 0.52 } },
      android: { time: 14.1, crop: { x: 0, y: 0.17, w: 1, h: 0.56 } },
    },
    clip: {
      duration: 2.6,
      ios: { start: 19.0, crop: { x: 0, y: 0.065, w: 1, h: 0.45 } },
      android: { start: 12.9, crop: { x: 0, y: 0.17, w: 1, h: 0.45 } },
    },
  },
  {
    key: 'dialog',
    name: 'Dialog',
    test: 'Dialog',
    native: { ios: 'UIAlertController', android: 'MaterialAlertDialogBuilder' },
    // The delete confirmation over the dimmed page. The clips delete, and the
    // next dialog opens from onDismiss.
    still: {
      ios: { time: 7.0, crop: { x: 0.05, y: 0.31, w: 0.9, h: 0.42 } },
      android: { time: 8.4, crop: { x: 0.05, y: 0.3, w: 0.9, h: 0.44 } },
    },
    clip: {
      ios: { start: 5.2, crop: { x: 0.03, y: 0.14, w: 0.94, h: 0.5 } },
      android: { start: 7.5, crop: { x: 0.03, y: 0.17, w: 0.94, h: 0.5 } },
    },
  },
  {
    key: 'selectionmenu',
    name: 'SelectionMenu',
    test: 'Selection Menu',
    native: { ios: 'UIMenu', android: 'Material exposed dropdown' },
    still: {
      ios: { time: 19.0, crop: { x: 0.22, y: 0.25, w: 0.75, h: 0.41 } },
      android: { time: 10.5, crop: { x: 0.2, y: 0.47, w: 0.75, h: 0.32 } },
    },
    clip: {
      ios: { start: 4.0, crop: { x: 0.03, y: 0.24, w: 0.94, h: 0.6 } },
      android: { start: 8.2, crop: { x: 0.03, y: 0.3, w: 0.94, h: 0.66 } },
    },
  },
  {
    key: 'floatingtoolbar',
    name: 'FloatingToolbar',
    test: 'Floating Toolbar',
    native: { ios: 'UIGlassEffect capsule', android: 'FloatingToolbarLayout' },
    // iOS shows the view switcher: a segmented control sharing a floating
    // capsule with a button, the arrangement iOS 26 uses for a bottom bar.
    // Android shows the Expressive FloatingToolbarLayout instead, because the
    // segmented control inside the toolbar there renders as plain Material 3.
    // The demo's tint toggle turns the toolbar orange near the end of each
    // flow (from about 16 s on iOS and 20 s on Android), so the clips stay
    // clear of it.
    still: {
      // Tight around the bars, fitted whole into the tiles on the screen's
      // own color, so the capsules keep their ends
      ios: { time: 9.0, crop: { x: 0.115, y: 0.8375, w: 0.8, h: 0.099 }, bg: '#f3f3f5' },
      android: { time: 10.4, crop: { x: 0.1, y: 0.468, w: 0.8, h: 0.105 }, bg: '#eff2f2' },
    },
    clip: {
      ios: { start: 9.0, crop: { x: 0.03, y: 0.42, w: 0.94, h: 0.55 } },
      android: { start: 12.0, crop: { x: 0.03, y: 0.14, w: 0.94, h: 0.66 } },
    },
  },
  {
    key: 'glassdisclosure',
    name: 'GlassDisclosure',
    test: 'Glass Disclosure',
    native: { ios: 'one morphing UIGlassEffect shape', android: 'Material 3 card' },
    caption: 'A Liquid Glass pill that opens into a panel of React content (a Material card on Android)',
    // The open panel over the dimmed chat. The clips tap the header buttons,
    // then open the pill: one glass shape morphs into the panel on iOS 26.
    still: {
      ios: { time: 13.8, crop: { x: 0.03, y: 0.13, w: 0.94, h: 0.5 } },
      android: { time: 14.3, crop: { x: 0.03, y: 0.13, w: 0.94, h: 0.45 } },
    },
    clip: {
      duration: 4.0,
      ios: { start: 7.6, crop: { x: 0.03, y: 0.13, w: 0.94, h: 0.45 } },
      android: { start: 10.9, crop: { x: 0.03, y: 0.13, w: 0.94, h: 0.45 } },
    },
  },
  {
    key: 'liquidglass',
    name: 'LiquidGlass',
    test: 'Liquid Glass',
    iosOnly: true,
    native: { ios: 'UIGlassEffect, iOS 26', android: 'fallback View' },
    // The clip turns the regular glass clear. The still is the glass card
    // alone, for the hero's shallow row.
    still: {
      ios: { time: 19.0, crop: { x: 0.03, y: 0.175, w: 0.94, h: 0.19 } },
    },
    clip: {
      ios: { start: 15.2, crop: { x: 0.03, y: 0.155, w: 0.94, h: 0.22 } },
    },
  },
];

/**
 * The Theme demo in dark appearance with the Teal brand color, for the
 * hero's dark-mode tiles: the Components card from the Buttons down (the
 * Switch, Checkbox, RadioGroup, ProgressIndicator and Chips, and on iOS the
 * segments and the selection menu too).
 */
export const THEME_DARK = {
  ios: { time: 31.0, crop: { x: 0.03, y: 0.414, w: 0.94, h: 0.47 } },
  android: { time: 28.0, crop: { x: 0.03, y: 0.433, w: 0.94, h: 0.44 } },
};

/** The same, in light appearance with the same brand color (Teal). */
export const THEME_LIGHT = {
  ios: { time: 10.6, crop: { x: 0.03, y: 0.414, w: 0.94, h: 0.47 } },
  android: { time: 14.0, crop: { x: 0.03, y: 0.433, w: 0.94, h: 0.44 } },
};

export const byKey = Object.fromEntries(COMPONENTS.map((c) => [c.key, c]));

/**
 * The Detox flow a component's visuals come from, as its title reads after
 * "should test": "<test> functionality" unless the component names another
 * `flow`.
 */
export const flowOf = (c) => c.flow ?? `${c.test} functionality`;
