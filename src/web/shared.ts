// web/shared.ts
//
// Helpers shared by the web implementations. The web entry point renders
// through react-native-web: `style` and the rest of the view props go on a
// `View`, and the browser's own controls (`<button>`, `<input>`, `<select>`,
// `<dialog>`) are rendered inside it.
import { createContext, useContext, useSyncExternalStore } from 'react';
import type { ColorValue, ImageSourcePropType } from 'react-native';

import type { PlatformIcon, PlatformIconSource } from '../icons';
import type { LabelStyle } from '../labelStyle';

/** A CSS style object for a DOM element. */
export type CSSStyle = Record<string, string | number | undefined>;

/** The Material 3 baseline primary color, used until a theme is set. */
const DEFAULT_PRIMARY = '#6750A4';

let themePrimary: string | undefined;
const themeListeners = new Set<() => void>();

/** Sets the brand color the web components use; `undefined` restores the default. */
export function setThemePrimary(primary: string | undefined): void {
  if (primary === themePrimary) return;
  themePrimary = primary;
  themeListeners.forEach((listener) => listener());
}

function subscribeTheme(listener: () => void): () => void {
  themeListeners.add(listener);
  return () => {
    themeListeners.delete(listener);
  };
}

function getThemePrimary(): string {
  return themePrimary ?? DEFAULT_PRIMARY;
}

/** The current brand color, from `setNativeTheme` / `useNativeTheme`. */
export function usePrimaryColor(): string {
  return useSyncExternalStore(subscribeTheme, getThemePrimary, getThemePrimary);
}

/**
 * A color prop as CSS. `PlatformColor` and `DynamicColorIOS` have no web
 * equivalent and fall back to the default.
 */
export function cssColor(color: ColorValue | undefined): string | undefined {
  return typeof color === 'string' ? color : undefined;
}

/**
 * The font of the text these components draw in DOM elements (`<label>`,
 * `<span>`, `<button>`, `<input>`): React Native Web's `System` stack, the
 * font of its `Text` (`font: 14px System` in react-native-web's Text). The
 * DOM text would otherwise take the page's font, which is the browser's
 * default serif on a page that sets none, as React Native Web's own pages
 * don't. Form controls don't inherit a font at all.
 */
export const SYSTEM_FONT =
  '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif';

const GENERIC_FAMILIES = new Set([
  'serif',
  'sans-serif',
  'monospace',
  'cursive',
  'fantasy',
  'system-ui',
  'ui-serif',
  'ui-sans-serif',
  'ui-monospace',
  'ui-rounded',
  'math',
  'emoji',
  'fangsong',
]);

/**
 * A `fontFamily` prop as CSS. As React Native Web does, `System` is its
 * system stack and `monospace` the browser's monospace. A font list that
 * doesn't end in a generic family gets `sans-serif`, so a web font that
 * hasn't loaded (or a native-only family) falls back to a sans-serif font
 * rather than the browser's default serif. No family: {@link SYSTEM_FONT}.
 */
export function cssFontFamily(family: string | undefined): string {
  const names = (family ?? '')
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean);
  if (names.length === 0) return SYSTEM_FONT;
  if (names.length === 1 && names[0] === 'monospace') {
    return 'monospace,monospace';
  }
  const stack = names.map((name) => {
    if (name === 'System') return SYSTEM_FONT;
    // Quoted, so a name with spaces or digits stays one family
    if (/^["']/.test(name) || GENERIC_FAMILIES.has(name)) return name;
    return `"${name.replace(/"/g, '\\"')}"`;
  });
  const last = names[names.length - 1]!;
  if (!GENERIC_FAMILIES.has(last) && last !== 'System') {
    stack.push('sans-serif');
  }
  return stack.join(',');
}

/**
 * The `webFontFamily` of the nearest `PlatformComponentsProvider`, as given
 * (a nested provider without one passes its parent's on).
 */
export const WebFontFamilyContext = createContext<string | undefined>(
  undefined
);

/**
 * The font of the DOM text the components draw: the provider's
 * `webFontFamily` as CSS (see {@link cssFontFamily}), else
 * {@link SYSTEM_FONT}. A `labelStyle.fontFamily` still goes on top of it.
 */
export function useWebFont(): string {
  return cssFontFamily(useContext(WebFontFamilyContext));
}

/**
 * The provider's `webFontFamily` as CSS, or `undefined` without one: the
 * font of the React Native `Text` the components render, which otherwise
 * keeps React Native Web's own font (its `System` stack).
 */
export function useWebFontOverride(): string | undefined {
  const family = useContext(WebFontFamilyContext);
  return family ? cssFontFamily(family) : undefined;
}

/** A label font as CSS: only the fields that are set. */
export function cssFont(labelStyle: LabelStyle | undefined): CSSStyle {
  const style: CSSStyle = {};
  if (!labelStyle) return style;
  if (labelStyle.fontFamily) {
    style.fontFamily = cssFontFamily(labelStyle.fontFamily);
  }
  if (labelStyle.fontSize !== undefined) style.fontSize = labelStyle.fontSize;
  if (labelStyle.fontWeight !== undefined) {
    style.fontWeight = labelStyle.fontWeight;
  }
  if (labelStyle.fontStyle !== undefined)
    style.fontStyle = labelStyle.fontStyle;
  return style;
}

/**
 * The image to draw for an icon on web. Only `{ type: 'image' }` sources
 * render: SF Symbols and Android drawables don't exist in a browser. A
 * per-platform icon draws its `web` image, else its `ios` or `android` one;
 * an icon with none of them logs a development warning once.
 */
export function webIcon(
  icon: PlatformIcon | undefined
): { source: ImageSourcePropType; tinted: boolean } | undefined {
  if (icon === undefined || icon === '') return undefined;
  const candidates: (PlatformIconSource | undefined)[] =
    typeof icon === 'string' || 'type' in icon
      ? [icon]
      : [icon.web, icon.ios, icon.android];
  for (const source of candidates) {
    if (source && typeof source !== 'string' && source.type === 'image') {
      return { source: source.source, tinted: source.tinted !== false };
    }
  }
  // Nothing to draw: name the SF Symbols and drawables that were left out.
  const names = candidates.flatMap((source) => {
    if (typeof source === 'string') return source ? [source] : [];
    return source && 'name' in source ? [source.name] : [];
  });
  if (names.length > 0) {
    const label = names.map((name) => `"${name}"`).join(' / ');
    warnOnce(
      `icon:${names.join('/')}`,
      `The icon ${label} renders nothing on the web, which has no SF Symbols ` +
        `or drawables. Add a web image: { ios, android, web: { type: 'image', source } }. ` +
        'See https://jarx-concepts.github.io/react-native-platform-components/guides/icons#web'
    );
  }
  return undefined;
}

const warned = new Set<string>();

function isDev(): boolean {
  if (typeof __DEV__ !== 'undefined') return __DEV__;
  return (
    typeof process !== 'undefined' && process.env?.NODE_ENV !== 'production'
  );
}

/** Logs a development warning once per key. */
export function warnOnce(key: string, message: string): void {
  if (warned.has(key) || !isDev()) return;
  warned.add(key);
  console.warn(`react-native-platform-components: ${message}`);
}

/** Resets `warnOnce`; for tests. */
export function resetWarnings(): void {
  warned.clear();
}

/** The value of the form control that fired a DOM event. */
export function eventValue(event: { target: unknown }): string {
  return (event.target as { value: string }).value;
}

/** Styles for the variants shared by Button and ButtonGroup. */
export function buttonColors(
  variant: string,
  primary: string,
  color: string | undefined,
  tintColor: string | undefined
): CSSStyle {
  switch (variant) {
    // Glass is an iOS 26 material; browsers get the Android mapping.
    case 'tonal':
    case 'glass':
    case 'clearGlass':
      return {
        backgroundColor: color ?? `color-mix(in srgb, ${primary} 18%, Canvas)`,
        color: tintColor ?? 'CanvasText',
        border: 'none',
      };
    case 'outlined':
      return {
        backgroundColor: color ?? 'transparent',
        color: tintColor ?? primary,
        border: '1px solid color-mix(in srgb, CanvasText 30%, transparent)',
      };
    case 'text':
      return {
        backgroundColor: color ?? 'transparent',
        color: tintColor ?? primary,
        border: 'none',
      };
    case 'elevated':
      return {
        backgroundColor: color ?? 'Canvas',
        color: tintColor ?? primary,
        border: 'none',
        boxShadow: '0 1px 3px rgba(0, 0, 0, 0.3)',
      };
    default:
      return {
        backgroundColor: color ?? primary,
        color: tintColor ?? '#fff',
        border: 'none',
      };
  }
}

/** Height and horizontal padding for each button size. */
export const BUTTON_SIZES: Record<
  string,
  { height: number; padding: number; fontSize: number }
> = {
  xsmall: { height: 32, padding: 12, fontSize: 14 },
  small: { height: 40, padding: 16, fontSize: 14 },
  medium: { height: 56, padding: 24, fontSize: 16 },
  large: { height: 96, padding: 48, fontSize: 24 },
  xlarge: { height: 136, padding: 64, fontSize: 32 },
};

/** Gap between a button's icon and its label. */
export const BUTTON_GAP = 8;

/**
 * Base style of a `<button>` rendered by these components, in `fontFamily`
 * (the components pass {@link useWebFont}'s).
 */
export function buttonBase(fontFamily: string): CSSStyle {
  return {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: BUTTON_GAP,
    boxSizing: 'border-box',
    fontFamily,
    fontWeight: 500,
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  };
}
