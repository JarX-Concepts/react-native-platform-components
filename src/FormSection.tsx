// FormSection.tsx
import React, {
  Children,
  createContext,
  Fragment,
  isValidElement,
  useCallback,
  useContext,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Dimensions,
  Platform,
  PlatformColor,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type ColorValue,
  type NativeSyntheticEvent,
  type StyleProp,
  type ViewProps,
  type ViewStyle,
} from 'react-native';

import {
  FormSectionContext,
  type FormSectionMessageLine,
  type FormSectionRowContent,
  type FormSectionRowContext,
} from './FormSectionContext';
import { useFontScaleRemountKey } from './fontScaleKey';

export {
  useFormSectionMessage,
  type FormSectionMessageOptions,
} from './FormSectionContext';
import NativeFormSectionGeometry, {
  type FormSectionGeometryEvent,
} from './FormSectionGeometryNativeComponent';
import * as LiquidGlass from './LiquidGlass';

/**
 * The colors of an iOS FormSection, for an app with its own palette. Each
 * defaults to the system color of the inset grouped list. A
 * `DynamicColorIOS` follows the light and dark appearance by itself.
 */
export interface FormSectionColors {
  /** The card behind the rows. Default: `secondarySystemGroupedBackground`. */
  card?: ColorValue;
  /**
   * The separators between the rows, and between a `RadioGroup`'s options
   * in a row. Default: `separator`.
   */
  separator?: ColorValue;
  /** The header and footer text. Default: `secondaryLabel`. */
  text?: ColorValue;
  /**
   * The rows' messages listed under the card (`error` strings,
   * `useFormSectionMessage`). The fields keep their own error look.
   * Default: `systemRed`.
   */
  message?: ColorValue;
}

export interface FormSectionProps extends Omit<ViewProps, 'children'> {
  /**
   * Text above the group: on iOS in Apple's section header style, inset to
   * line up with the rows. Plain text on Android and web.
   */
  header?: string;

  /**
   * Text below the group, such as an explanation of its settings: on iOS in
   * Apple's section footer style (footnote, secondary label), inset to line
   * up with the rows. Plain text on Android and web.
   */
  footer?: string;

  /**
   * iOS: the width of the leading label column of the `TextField` rows, so
   * their fields line up. A field's own `ios.labelWidth` wins. Default: the
   * TextField's (100).
   */
  labelWidth?: number;

  /**
   * iOS: the colors of the card, the separators, the header and footer text
   * and the rows' messages, in place of the system colors, for an app with
   * its own palette. Android and web have no card and ignore them.
   */
  colors?: FormSectionColors;

  /**
   * iOS: the corner radius of the card, in points, for an app whose own
   * cards have another radius. The corners stay continuous. Default:
   * `FormSection.defaultCornerRadius`, the inset grouped list's (26 with the
   * iOS 26 design, 10 before). Android and web have no card and ignore it.
   */
  cornerRadius?: number;

  /**
   * Largest scale the header and footer text can reach with the system text
   * size (Dynamic Type / font scale), as on `Text`. Unset or `0`: no cap.
   */
  maxFontSizeMultiplier?: number;

  /**
   * The rows: one per child. On iOS each child is a row of the card, with
   * a separator between rows; `null`, `false` and `undefined` children
   * make no row, and a fragment's children are rows of their own. A child
   * that renders `FormSection.Row`s, however deeply, is those rows
   * instead. A `TextField` defaults to the leading label and the
   * borderless field there. Android and web render the children as they
   * are.
   */
  children?: React.ReactNode;

  /** Style of the section, the header, card and footer together. */
  style?: StyleProp<ViewStyle>;

  /**
   * Test identifier of the section. Parts get suffixes: `-header`,
   * `-footer`, and on iOS `-card`, `-row-<index>` and `-separator-<index>`
   * (the separator under that row), counting the rows in order, and
   * `-message-<index>` for the rows' messages in the footer.
   */
  testID?: string;
}

// The iOS inset grouped list, measured on UITableView(style: .insetGrouped)
// and SwiftUI's Form: iOS 26.5 (iPhone SE, 16, 17 Pro, Air, 17 Pro Max) and
// iOS 18.5 (iPhone SE, 16, 16 Pro).
interface GroupedMetrics {
  /** Corner radius of the card (continuous corners). */
  cornerRadius: number;
  /** Height of a one-line row at the default text size. */
  minRowHeight: number;
  /**
   * Space above and below the content of a row that isn't a TextField:
   * the gap that centers UISwitch in a one-line row.
   */
  rowPaddingVertical: number;
  /**
   * The same for a control already 44pt tall, UIKit's touch target
   * (Checkbox, RadioGroup, an embedded SelectionMenu): the rest of the row
   * height.
   */
  touchTargetPaddingVertical: number;
  /** Thickness of the separators between rows. */
  separatorWidth: number;
  /** Separators stop short of the trailing edge by the row inset. */
  separatorTrailingInset: boolean;
  /** Header: font size and weight, Dynamic Type style, capitals. */
  headerFontSize: number;
  headerFontWeight: '400' | '600';
  headerRamp: 'headline' | 'footnote';
  headerUppercase: boolean;
  /** Space between the header and the card, the card and the footer. */
  headerGap: number;
  footerGap: number;
}

// iOS 26: a 26pt card, 52pt rows, 1pt separators inset at both ends, and
// headers in the body size, semibold, in sentence case
const IOS_26: GroupedMetrics = {
  cornerRadius: 26,
  minRowHeight: 52,
  // (52 - 28pt UISwitch) / 2
  rowPaddingVertical: 12,
  touchTargetPaddingVertical: 4,
  separatorWidth: 1,
  separatorTrailingInset: true,
  headerFontSize: 17,
  headerFontWeight: '600',
  headerRamp: 'headline',
  headerUppercase: false,
  headerGap: 6.33,
  footerGap: 7.33,
};

// Before iOS 26: a 10pt card, 44pt rows, hairlines to the trailing edge and
// footnote headers in capitals
const IOS_18: GroupedMetrics = {
  cornerRadius: 10,
  minRowHeight: 44,
  // (44 - 31pt UISwitch) / 2
  rowPaddingVertical: 6.5,
  touchTargetPaddingVertical: 0,
  separatorWidth: StyleSheet.hairlineWidth,
  separatorTrailingInset: false,
  headerFontSize: 13,
  headerFontWeight: '400',
  headerRamp: 'footnote',
  headerUppercase: true,
  headerGap: 7,
  footerGap: 7.33,
};

const FOOTER_FONT_SIZE = 13;

// Material 3's card: the medium shape, 12dp corners
const MATERIAL_CARD_CORNER_RADIUS = 12;

// The side margins of an inset grouped list's card, inside the safe area:
// 20pt on lists 360pt wide and wider (16 on narrower ones, where the row
// inset is 16 anyway)
const CARD_MARGIN = 20;

// The row inset of UITableView(style: .insetGrouped): where the rows'
// content, the separators and the header and footer text start, measured
// from the card's edge. Measured (#196) on iOS 26.5 (iPhone 17 portrait and
// landscape, iPad Pro 11-inch, iPad mini) and iOS 18.5 (iPhone 16 portrait
// and landscape, iPad Pro 11-inch), on tables 300pt to 1400pt wide, with
// regular and compact size classes and text sizes XS to AX5. Neither the
// size class nor the text size changes it.
//
// iOS 26 goes by the list's width: 16 up to 402pt (the card and its 20pt
// margins), 20 above, except that a list running under the safe area on
// both sides (an iPhone in landscape, full width) is back to 16. Before iOS
// 26 it goes by the device and the card's width: 16 on iPad and on 375pt
// phones (iPhone SE, mini) at any width, and on cards 320pt wide or
// narrower; 20 otherwise.
//
// The margins follow the OS, not the design: an app that keeps the iOS 18
// design (UIDesignRequiresCompatibility) has iOS 26 margins on iOS 26.5 and 27
// (16pt on a 402pt phone), so `ios26Margins` is the OS version.
//
// `section` is the card's place in its window, from the native view over
// the card. Until it reports, the card is taken to fill the window less
// the margins.
function rowInset(
  section: FormSectionGeometryEvent | null,
  windowWidth: number,
  ios26Margins: boolean
): number {
  const width = section?.width ?? windowWidth - 2 * CARD_MARGIN;
  if (ios26Margins) {
    if (width + 2 * CARD_MARGIN <= 402) return 16;
    return section != null && spansSafeArea(section) ? 16 : 20;
  }
  if (Platform.OS === 'ios' && Platform.isPad) return 16;
  const screen = Dimensions.get('screen');
  if (Math.min(screen.width, screen.height) <= 375) return 16;
  return width > 320 ? 20 : 16;
}

// Whether the card sits where a full-width list puts it on a window with a
// safe area on both sides: no more than the list margin inside the safe
// area at either end (or out under it). A native list there runs under the
// safe area, edge to edge.
function spansSafeArea(section: FormSectionGeometryEvent): boolean {
  const near = (gap: number, safeArea: number) =>
    safeArea > 0 && gap <= safeArea + CARD_MARGIN + 0.5;
  return (
    near(section.windowLeft, section.safeAreaLeft) &&
    near(section.windowRight, section.safeAreaRight)
  );
}

function iosMajorVersion(): number {
  return parseInt(String(Platform.Version), 10) || 0;
}

// The gaps around the header and footer grow with the text, a little less
// than the text does: at the largest accessibility size UIKit's are about
// 2.5x
function scaledGap(gap: number, fontScale: number): number {
  return gap * (1 + (fontScale - 1) * 0.6);
}

/**
 * The children as rows: without `null`, `false` and `undefined`, and with a
 * fragment's children in its place.
 */
function rowsOf(children: React.ReactNode): React.ReactNode[] {
  const rows: React.ReactNode[] = [];
  Children.forEach(children, (child) => {
    if (child == null || typeof child === 'boolean') return;
    if (isValidElement(child) && child.type === Fragment) {
      const fragment = child as React.ReactElement<{
        children?: React.ReactNode;
      }>;
      rows.push(...rowsOf(fragment.props.children));
      return;
    }
    rows.push(child);
  });
  return rows;
}

// What an iOS FormSection gives the FormSection.Rows in it: the row look,
// where each Row is among the rows, and the registries
interface SectionRows {
  metrics: GroupedMetrics;
  inset: number;
  labelWidth: number | undefined;
  /** `colors.separator`; unset: the system separator color. */
  separatorColor: ColorValue | undefined;
  /** Each FormSection.Row's index in row order, by its id. */
  rowIndex: ReadonlyMap<string, number>;
  rowCount: number;
  part: (suffix: string) => string | undefined;
  registerRow: (id: string, slot: string, node: () => unknown) => () => void;
  checkRowOrder: () => void;
  setMessage: SetMessage;
}

type SetMessage = (
  owner: string,
  id: string,
  message: string | null,
  line?: FormSectionMessageLine
) => void;

const SectionRowsContext = createContext<SectionRows | null>(null);

// The key of the section's direct child a component is in, `null` inside
// a FormSection.Row: a Row in a Row is content, not a row of its own
const SlotContext = createContext<string | null>(null);

// A FormSection.Row: the direct child it's in, its host view, and when it
// registered
interface RowEntry {
  slot: string;
  node: () => unknown;
  sequence: number;
}

// The Rows of each direct child, by the child's key, in row order
type RowOrder = Readonly<Record<string, readonly string[]>>;

// A message for the footer: the row it belongs to (a Row's id, or a direct
// child's `slot:` key) and its line
interface FooterMessage {
  owner: string;
  text: string;
  testID: string | undefined;
}

// The parts of a host instance used to order the Rows
interface HostNode {
  compareDocumentPosition?: (other: HostNode) => number;
  measureInWindow?: (
    callback: (x: number, y: number, width: number, height: number) => void
  ) => void;
}

const DOCUMENT_POSITION_PRECEDING = 2;
const DOCUMENT_POSITION_FOLLOWING = 4;

/**
 * The entries in the order of their host views in the tree, which in a
 * column is the order on screen. React Native 0.82 and newer compare the
 * views (DOM node APIs); 0.81 has no such API, so the views' places in the
 * window, which Fabric measures synchronously, stand in. Views that can't
 * be compared keep the order they registered in.
 */
function inTreeOrder<T extends { node: () => unknown; sequence: number }>(
  entries: readonly T[]
): T[] {
  const nodes = entries.map((entry) => entry.node() as HostNode | null);
  const indices = entries.map((_, index) => index);
  const bySequence = (a: number, b: number) =>
    entries[a]!.sequence - entries[b]!.sequence;
  if (
    nodes.every((node) => typeof node?.compareDocumentPosition === 'function')
  ) {
    indices.sort((a, b) => {
      const relation = nodes[a]!.compareDocumentPosition!(nodes[b]!);
      // eslint-disable-next-line no-bitwise
      if (relation & DOCUMENT_POSITION_FOLLOWING) return -1;
      // eslint-disable-next-line no-bitwise
      if (relation & DOCUMENT_POSITION_PRECEDING) return 1;
      return bySequence(a, b);
    });
  } else {
    const tops = nodes.map((node) => {
      let top: number | undefined;
      node?.measureInWindow?.((_x, y) => {
        top = y;
      });
      return top;
    });
    indices.sort((a, b) => {
      const topA = tops[a];
      const topB = tops[b];
      return topA != null && topB != null && topA !== topB
        ? topA - topB
        : bySequence(a, b);
    });
  }
  return indices.map((index) => entries[index]!);
}

function orderRows(registry: ReadonlyMap<string, RowEntry>): RowOrder {
  const bySlot = new Map<string, Array<RowEntry & { id: string }>>();
  for (const [id, entry] of registry) {
    const entries = bySlot.get(entry.slot) ?? [];
    entries.push({ id, ...entry });
    bySlot.set(entry.slot, entries);
  }
  const order: Record<string, string[]> = {};
  for (const [slot, entries] of bySlot) {
    order[slot] = inTreeOrder(entries).map((entry) => entry.id);
  }
  return order;
}

function sameRowOrder(a: RowOrder, b: RowOrder): boolean {
  const slots = Object.keys(a);
  if (slots.length !== Object.keys(b).length) return false;
  return slots.every((slot) => {
    const rowsA = a[slot]!;
    const rowsB = b[slot];
    return (
      rowsB != null &&
      rowsA.length === rowsB.length &&
      rowsA.every((id, index) => rowsB[index] === id)
    );
  });
}

const slotOwner = (slot: string) => `slot:${slot}`;

function GroupedRow(props: {
  metrics: GroupedMetrics;
  inset: number;
  labelWidth: number | undefined;
  separatorColor: ColorValue | undefined;
  /**
   * `false`: a direct child made of FormSection.Rows, which are the rows;
   * it adds no inset, height or separator of its own.
   */
  chrome: boolean;
  separator: boolean;
  testID: string | undefined;
  separatorTestID: string | undefined;
  /** The direct child's key, for the Rows inside; `null` in a Row. */
  slot: string | null;
  showMessage: FormSectionRowContext['showMessage'];
  /** A Row's view, which the section reads to order the Rows */
  rowRef?: React.RefObject<React.ElementRef<typeof View> | null>;
  children: React.ReactNode;
}): React.ReactElement {
  const {
    metrics,
    inset,
    labelWidth,
    separatorColor,
    chrome,
    separator,
    showMessage,
  } = props;
  const separatorEnd = metrics.separatorTrailingInset ? inset : 0;
  // TextFields and the 44pt controls in the row register here: a field
  // takes the row height as its minFieldHeight, so the row adds none; the
  // controls have most of it already
  const [contents, setContents] = useState<
    Record<FormSectionRowContent, number>
  >({ field: 0, touchTarget: 0 });
  const register = useCallback((content: FormSectionRowContent) => {
    const add = (delta: number) =>
      setContents((counts) => ({
        ...counts,
        [content]: counts[content] + delta,
      }));
    add(1);
    return () => add(-1);
  }, []);
  const context = useMemo<FormSectionRowContext>(
    () => ({
      labelWidth,
      minFieldHeight: metrics.minRowHeight,
      separatorColor,
      register,
      showMessage,
    }),
    [labelWidth, metrics.minRowHeight, separatorColor, register, showMessage]
  );

  // The same views with or without the row look, so the content stays
  // mounted when its Rows come and go
  return (
    <View
      ref={props.rowRef}
      testID={chrome ? props.testID : undefined}
      style={
        chrome
          ? [
              styles.row,
              { paddingHorizontal: inset },
              contents.field === 0 && {
                minHeight: metrics.minRowHeight,
                paddingVertical:
                  contents.touchTarget > 0
                    ? metrics.touchTargetPaddingVertical
                    : metrics.rowPaddingVertical,
              },
            ]
          : undefined
      }
    >
      <SlotContext.Provider value={props.slot}>
        <FormSectionContext.Provider value={context}>
          {props.children}
        </FormSectionContext.Provider>
      </SlotContext.Provider>
      {chrome && separator ? (
        <View
          testID={props.separatorTestID}
          style={[
            styles.separator,
            {
              height: metrics.separatorWidth,
              start: inset,
              end: separatorEnd,
            },
            separatorColor != null && { backgroundColor: separatorColor },
          ]}
        />
      ) : null}
    </View>
  );
}

// A direct child of the section: a row, or, when it renders
// FormSection.Rows, the views around them
function SlotRow(props: {
  section: SectionRows;
  slot: string;
  /** Its index in row order; `null` when its Rows are the rows. */
  index: number | null;
  children: React.ReactNode;
}): React.ReactElement {
  const { section, slot, index } = props;
  const { setMessage } = section;
  const owner = slotOwner(slot);
  const showMessage = useCallback(
    (id: string, message: string | null, line?: FormSectionMessageLine) =>
      setMessage(owner, id, message, line),
    [setMessage, owner]
  );
  return (
    <GroupedRow
      metrics={section.metrics}
      inset={section.inset}
      labelWidth={section.labelWidth}
      separatorColor={section.separatorColor}
      chrome={index != null}
      separator={index != null && index < section.rowCount - 1}
      testID={index != null ? section.part(`row-${index}`) : undefined}
      separatorTestID={
        index != null ? section.part(`separator-${index}`) : undefined
      }
      slot={slot}
      showMessage={showMessage}
    >
      {props.children}
    </GroupedRow>
  );
}

// A FormSection.Row inside a direct child of an iOS section
function NestedRow(props: {
  section: SectionRows;
  slot: string;
  children: React.ReactNode;
}): React.ReactElement {
  const { section, slot } = props;
  const { registerRow, checkRowOrder, setMessage } = section;
  const id = useId();
  const ref = useRef<React.ElementRef<typeof View>>(null);
  useLayoutEffect(
    () => registerRow(id, slot, () => ref.current),
    [registerRow, id, slot]
  );
  // Rows can trade places without remounting: check after every render
  useLayoutEffect(() => {
    checkRowOrder();
  });
  const showMessage = useCallback(
    (
      messageID: string,
      message: string | null,
      line?: FormSectionMessageLine
    ) => setMessage(id, messageID, message, line),
    [setMessage, id]
  );
  // Until the section has placed it (before the first paint), a row
  // without a separator
  const index = section.rowIndex.get(id);
  return (
    <GroupedRow
      rowRef={ref}
      metrics={section.metrics}
      inset={section.inset}
      labelWidth={section.labelWidth}
      separatorColor={section.separatorColor}
      chrome
      separator={index != null && index < section.rowCount - 1}
      testID={index != null ? section.part(`row-${index}`) : undefined}
      separatorTestID={
        index != null ? section.part(`separator-${index}`) : undefined
      }
      slot={null}
      showMessage={showMessage}
    >
      {props.children}
    </GroupedRow>
  );
}

export interface FormSectionRowProps {
  /** The row's content: a field, a control, or your own views. */
  children?: React.ReactNode;
}

/**
 * A row of the enclosing `FormSection`, from any component inside it,
 * however deeply nested: `<FormSection.Row>{field}</FormSection.Row>`. On
 * iOS it gets the look of a direct child's row (inset, height, padding, the
 * TextField defaults) and the separators between rows. A direct child of
 * the section that renders Rows isn't a row itself: its Rows are, in their
 * order on screen, and anything it renders outside them sits between them
 * as it is, the card's full width with no inset or separator.
 *
 * Android and web, and outside a `FormSection`: the children as they are.
 * A Row inside another Row is plain content of that row.
 */
export function FormSectionRow(props: FormSectionRowProps): React.ReactElement {
  const section = useContext(SectionRowsContext);
  const slot = useContext(SlotContext);
  if (section == null || slot == null) return <>{props.children}</>;
  return (
    <NestedRow section={section} slot={slot}>
      {props.children}
    </NestedRow>
  );
}

/**
 * A group of form rows. On iOS, the inset grouped card of Settings and
 * Contacts: the rows on a rounded `secondarySystemGroupedBackground` card
 * with separators between them, under a header and over a footer in
 * Apple's style. A `TextField` in it defaults to the leading label and the
 * borderless field of a list row, sharing the section's `labelWidth`. Put
 * the section on a `systemGroupedBackground` screen, or give it your
 * palette with `colors`.
 *
 * Each child is a row; a child can instead declare its rows with
 * `FormSection.Row`, from any depth. Validation messages of the rows
 * (`error` strings, `useFormSectionMessage`) are listed under the card.
 *
 * Android and web have no such card: the children render as they are, with
 * the header and footer as plain text, so one screen's code works
 * everywhere.
 */
export function FormSection(props: FormSectionProps): React.ReactElement {
  const {
    header,
    footer,
    labelWidth,
    colors,
    cornerRadius,
    maxFontSizeMultiplier,
    children,
    style,
    testID,
    ...viewProps
  } = props;
  const { width, fontScale } = useWindowDimensions();
  // Remounts only the header and footer Text after a text-size change on
  // React Native < 0.87 (react/react-native#57512)
  const textKey = useFontScaleRemountKey();
  // iOS: the card's place in its window, for the row inset
  const [geometry, setGeometry] = useState<FormSectionGeometryEvent | null>(
    null
  );
  const onGeometryChange = useCallback(
    (event: NativeSyntheticEvent<FormSectionGeometryEvent>) =>
      setGeometry(event.nativeEvent),
    []
  );

  // iOS: the FormSection.Rows in the section and their order, set from the
  // Rows' layout effects, before the first paint
  const [rowRegistry] = useState(() => new Map<string, RowEntry>());
  const rowSequence = useRef(0);
  const [rowOrder, setRowOrder] = useState<RowOrder>({});
  const rowOrderRef = useRef(rowOrder);
  const checkRowOrder = useCallback(() => {
    const next = orderRows(rowRegistry);
    if (sameRowOrder(next, rowOrderRef.current)) return;
    rowOrderRef.current = next;
    setRowOrder(next);
  }, [rowRegistry]);
  const registerRow = useCallback(
    (id: string, slot: string, node: () => unknown) => {
      rowRegistry.set(id, { slot, node, sequence: rowSequence.current++ });
      checkRowOrder();
      return () => {
        rowRegistry.delete(id);
        checkRowOrder();
      };
    },
    [rowRegistry, checkRowOrder]
  );
  // iOS: the rows' messages for the footer, in the order they came
  const [messages, setMessages] = useState<ReadonlyMap<string, FooterMessage>>(
    () => new Map()
  );
  const setMessage = useCallback<SetMessage>((owner, id, text, line) => {
    setMessages((current) => {
      const old = current.get(id);
      if (text == null) {
        if (old == null) return current;
        const next = new Map(current);
        next.delete(id);
        return next;
      }
      const lineTestID = line?.testID;
      if (
        old != null &&
        old.owner === owner &&
        old.text === text &&
        old.testID === lineTestID
      ) {
        return current;
      }
      return new Map(current).set(id, { owner, text, testID: lineTestID });
    });
  }, []);

  const part = (suffix: string) => (testID ? `${testID}-${suffix}` : undefined);
  const textCap =
    maxFontSizeMultiplier != null && maxFontSizeMultiplier >= 1
      ? maxFontSizeMultiplier
      : undefined;

  if (Platform.OS !== 'ios') {
    return (
      <View testID={testID} style={style} {...viewProps}>
        {header ? (
          <Text
            key={`header:${textKey}`}
            testID={part('header')}
            accessibilityRole="header"
            maxFontSizeMultiplier={maxFontSizeMultiplier}
            style={[styles.materialHeader, MATERIAL_COLORS.header]}
          >
            {header}
          </Text>
        ) : null}
        {children}
        {footer ? (
          <Text
            key={`footer:${textKey}`}
            testID={part('footer')}
            maxFontSizeMultiplier={maxFontSizeMultiplier}
            style={[styles.materialFooter, MATERIAL_COLORS.footer]}
          >
            {footer}
          </Text>
        ) : null}
      </View>
    );
  }

  // The iOS 26 design comes with Liquid Glass: the iOS 26 SDK, iOS 26, and
  // no UIDesignRequiresCompatibility in the app's Info.plist that UIKit
  // honours (iOS 27 ignores it in builds made with the iOS 27 SDK)
  const ios26 = LiquidGlass.isLiquidGlassSupported;
  const metrics = ios26 ? IOS_26 : IOS_18;
  const inset = rowInset(geometry, width, ios26 || iosMajorVersion() >= 26);
  const gapScale = textCap != null ? Math.min(fontScale, textCap) : fontScale;
  const headerCase = metrics.headerUppercase ? 'uppercase' : 'none';

  // The rows in order: each direct child, or the Rows it renders in its
  // place. A message goes with its row; one from a child made of Rows but
  // outside them, after that child's Rows.
  const slots = rowsOf(children).map((child, index) => ({
    child,
    key:
      isValidElement(child) && child.key != null
        ? `key:${child.key}`
        : `index:${index}`,
  }));
  const slotIndex: Array<number | null> = [];
  const rowIndex = new Map<string, number>();
  const ownerRank = new Map<string, number>();
  let rowCount = 0;
  for (const slot of slots) {
    const nested = rowOrder[slot.key];
    if (nested != null && nested.length > 0) {
      for (const id of nested) {
        rowIndex.set(id, rowCount);
        ownerRank.set(id, rowCount);
        rowCount++;
      }
      slotIndex.push(null);
      ownerRank.set(slotOwner(slot.key), rowCount - 0.5);
    } else {
      slotIndex.push(rowCount);
      ownerRank.set(slotOwner(slot.key), rowCount);
      rowCount++;
    }
  }
  const sectionRows: SectionRows = {
    metrics,
    inset,
    labelWidth,
    separatorColor: colors?.separator,
    rowIndex,
    rowCount,
    part,
    registerRow,
    checkRowOrder,
    setMessage,
  };
  const rank = (owner: string) => ownerRank.get(owner) ?? Infinity;
  const lines = [...messages.entries()]
    .map(([id, message], order) => ({ id, order, ...message }))
    .sort((a, b) => rank(a.owner) - rank(b.owner) || a.order - b.order);
  const footerGap = scaledGap(metrics.footerGap, gapScale);
  // The footer text follows the messages without a gap, as one footer
  const footerTextGap = lines.length > 0 ? 0 : footerGap;
  // The app's colors over the system ones
  const textColor = colors?.text != null && { color: colors.text };
  const messageColor = colors?.message != null && { color: colors.message };
  const cardColor = colors?.card != null && { backgroundColor: colors.card };
  const cardRadius =
    cornerRadius != null && cornerRadius >= 0
      ? cornerRadius
      : metrics.cornerRadius;

  return (
    <View testID={testID} style={style} {...viewProps}>
      {header ? (
        <Text
          key={`header:${textKey}`}
          testID={part('header')}
          accessibilityRole="header"
          dynamicTypeRamp={metrics.headerRamp}
          maxFontSizeMultiplier={maxFontSizeMultiplier}
          style={[
            styles.groupedText,
            {
              fontSize: metrics.headerFontSize,
              fontWeight: metrics.headerFontWeight,
              textTransform: headerCase,
              paddingHorizontal: inset,
              paddingBottom: scaledGap(metrics.headerGap, gapScale),
            },
            textColor,
          ]}
        >
          {header}
        </Text>
      ) : null}
      <View
        testID={part('card')}
        style={[styles.card, { borderRadius: cardRadius }, cardColor]}
      >
        <NativeFormSectionGeometry
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
          onGeometryChange={onGeometryChange}
        />
        <SectionRowsContext.Provider value={sectionRows}>
          {slots.map((slot, index) => (
            <SlotRow
              key={slot.key}
              section={sectionRows}
              slot={slot.key}
              index={slotIndex[index]!}
            >
              {slot.child}
            </SlotRow>
          ))}
        </SectionRowsContext.Provider>
      </View>
      {lines.length > 0 ? (
        // The rows' messages, in the footer style in the error color, as
        // the footer of an inset grouped list
        <View style={{ paddingHorizontal: inset, paddingTop: footerGap }}>
          {lines.map((line, index) => (
            <View
              key={line.id}
              testID={part(`message-${index}`)}
              accessible
              accessibilityLabel={line.text}
            >
              <Text
                key={`message:${textKey}`}
                testID={line.testID}
                dynamicTypeRamp="footnote"
                maxFontSizeMultiplier={maxFontSizeMultiplier}
                style={[styles.message, messageColor]}
              >
                {line.text}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
      {footer ? (
        <Text
          key={`footer:${textKey}`}
          testID={part('footer')}
          dynamicTypeRamp="footnote"
          maxFontSizeMultiplier={maxFontSizeMultiplier}
          style={[
            styles.groupedText,
            {
              fontSize: FOOTER_FONT_SIZE,
              paddingHorizontal: inset,
              paddingTop: footerTextGap,
            },
            textColor,
          ]}
        >
          {footer}
        </Text>
      ) : null}
    </View>
  );
}

FormSection.Row = FormSectionRow;

// A getter: importing the library doesn't read isLiquidGlassSupported, so a
// test that mocks it (in a module factory, after the imports) still can
Object.defineProperty(FormSection, 'defaultCornerRadius', {
  enumerable: true,
  get: (): number =>
    Platform.OS === 'ios'
      ? (LiquidGlass.isLiquidGlassSupported ? IOS_26 : IOS_18).cornerRadius
      : MATERIAL_CARD_CORNER_RADIUS,
});

export declare namespace FormSection {
  /**
   * The corner radius of the platform's cards, in points, for an app's own
   * cards next to a FormSection. iOS: the inset grouped card's, which an
   * iOS FormSection has by default: 26 with the iOS 26 design (Liquid
   * Glass), 10 before. Android and web: Material 3's card (the medium
   * shape), 12.
   */
  const defaultCornerRadius: number;
}

// Android: Material's list subheader (titleSmall in the primary color) and
// supporting text (bodySmall in onSurfaceVariant). Read when rendering on
// Android only: PlatformColor names are per platform.
const MATERIAL_COLORS = {
  get header() {
    return { color: PlatformColor('?attr/colorPrimary') };
  },
  get footer() {
    return { color: PlatformColor('?attr/colorOnSurfaceVariant') };
  },
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: PlatformColor('secondarySystemGroupedBackground'),
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  row: {
    justifyContent: 'center',
  },
  separator: {
    position: 'absolute',
    bottom: 0,
    backgroundColor: PlatformColor('separator'),
  },
  groupedText: {
    color: PlatformColor('secondaryLabel'),
  },
  // TextField's error color on iOS
  message: {
    color: PlatformColor('systemRed'),
    fontSize: FOOTER_FONT_SIZE,
  },
  materialHeader: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '500',
    letterSpacing: 0.1,
    paddingBottom: 8,
  },
  materialFooter: {
    fontSize: 12,
    lineHeight: 16,
    letterSpacing: 0.4,
    paddingTop: 8,
  },
});
