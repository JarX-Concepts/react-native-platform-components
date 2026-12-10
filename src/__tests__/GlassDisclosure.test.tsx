import {
  AccessibilityInfo,
  BackHandler,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import renderer, { act } from 'react-test-renderer';

import {
  GlassDisclosureCore,
  type GlassDisclosureParts,
} from '../GlassDisclosureCore';
import type { GlassDisclosureProps } from '../GlassDisclosure';
import type { LiquidGlassProps } from '../LiquidGlass';
import type { LiquidGlassContainerProps } from '../LiquidGlassContainer';

function StubGlass(props: LiquidGlassProps) {
  return <View testID="glass" {...props} />;
}

function StubContainer(props: LiquidGlassContainerProps) {
  return <View testID="glass-container" {...props} />;
}

function parts(liquidGlass: boolean): GlassDisclosureParts {
  return {
    glass: liquidGlass,
    LiquidGlass: StubGlass,
    LiquidGlassContainer: StubContainer,
    CloseButton: (props) => <Pressable {...props} />,
    colors: { surface: 'white', title: 'black', subtitle: 'gray' },
  };
}

type Props = Partial<GlassDisclosureProps> & { glass?: boolean };

function element(props: Props) {
  const { glass: liquidGlass = true, ...rest } = props;
  return (
    <GlassDisclosureCore
      testID="disclosure"
      expanded={false}
      onExpandedChange={() => {}}
      title="concept-plans"
      subtitle="5 members • 3 tabs"
      {...rest}
      parts={parts(liquidGlass)}
    >
      <Text>Panel content</Text>
    </GlassDisclosureCore>
  );
}

function render(props: Props) {
  let tree: ReturnType<typeof renderer.create> | undefined;
  act(() => {
    tree = renderer.create(element(props));
  });
  return tree!;
}

function rerender(tree: renderer.ReactTestRenderer, props: Props) {
  act(() => {
    tree.update(element(props));
  });
}

function settle() {
  act(() => {
    jest.advanceTimersByTime(2000);
  });
}

// Host views: one per rendered view, where props reach the native side
function byTestID(tree: renderer.ReactTestRenderer, testID: string) {
  return tree.root.findAll(
    (node) => node.props.testID === testID && typeof node.type === 'string'
  );
}

// The outermost element with the testID, which holds the press handlers
function press(tree: renderer.ReactTestRenderer, testID: string) {
  const node = tree.root.findAll(
    (candidate) =>
      candidate.props.testID === testID &&
      candidate.type !== GlassDisclosureCore
  )[0]!;
  act(() => node.props.onPress());
}

// Whether the backdrop takes touches: its layer passes them through while
// the panel is closed
function backdropTakesTouches(tree: renderer.ReactTestRenderer) {
  let node: renderer.ReactTestInstance | null = byTestID(
    tree,
    'disclosure-backdrop'
  )[0]!.parent;
  while (node && node.props.pointerEvents === undefined) node = node.parent;
  return node?.props.pointerEvents === 'auto';
}

// The test IDs of the overlay's direct children, in order
function overlayChildren(tree: renderer.ReactTestRenderer): unknown[] {
  const find = (
    node:
      renderer.ReactTestRendererJSON | renderer.ReactTestRendererJSON[] | null
  ): renderer.ReactTestRendererJSON | undefined => {
    if (!node) return undefined;
    if (Array.isArray(node)) {
      for (const child of node) {
        const found = find(child);
        if (found) return found;
      }
      return undefined;
    }
    if (node.props.testID === 'disclosure') return node;
    return find(
      (node.children ?? []).filter(
        (child): child is renderer.ReactTestRendererJSON =>
          typeof child !== 'string'
      )
    );
  };
  return (find(tree.toJSON())?.children ?? []).map((child) =>
    typeof child === 'string' ? child : (child.props.testID ?? child.type)
  );
}

function glass(tree: renderer.ReactTestRenderer) {
  return byTestID(tree, 'glass');
}

function containers(tree: renderer.ReactTestRenderer) {
  return byTestID(tree, 'glass-container');
}

function texts(tree: renderer.ReactTestRenderer) {
  return tree.root.findAllByType(Text).map((node) => node.props.children);
}

describe('GlassDisclosure', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest
      .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
      .mockResolvedValue(false);
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('shows the pill as a button that asks to expand', () => {
    const onExpandedChange = jest.fn();
    const tree = render({ onExpandedChange });

    const pill = byTestID(tree, 'disclosure-pill')[0]!;
    expect(byTestID(tree, 'disclosure-pill')).toHaveLength(1);
    expect(pill.props.accessibilityRole).toBe('button');
    expect(pill.props.accessibilityState).toEqual({ expanded: false });
    expect(pill.props.accessibilityLabel).toBe(
      'concept-plans, 5 members • 3 tabs'
    );
    expect(texts(tree)).not.toContain('Panel content');
    expect(backdropTakesTouches(tree)).toBe(false);

    press(tree, 'disclosure-pill');
    expect(onExpandedChange).toHaveBeenCalledWith(true);
  });

  it('morphs one capsule glass into a concentric panel with Liquid Glass', () => {
    const tree = render({});

    expect(containers(tree)).toHaveLength(1);
    expect(glass(tree)).toHaveLength(1);
    expect(glass(tree)[0]!.props.cornerStyle).toBe('capsule');

    rerender(tree, { expanded: true });
    expect(glass(tree)).toHaveLength(1);
    expect(glass(tree)[0]!.props.cornerStyle).toBe('concentric');
    expect(texts(tree)).toContain('Panel content');
    expect(backdropTakesTouches(tree)).toBe(true);
  });

  it('opens without moving or reparenting the glass container', () => {
    // Fabric moves a view that gets a new sibling ahead of it, and mounts the
    // children of a flattened view into its parent; glass laid out while it
    // is detached jumps instead of morphing
    const tree = render({});
    const overlay = byTestID(tree, 'disclosure')[0]!;
    expect(overlay.props.collapsable).toBe(false);
    const before = overlayChildren(tree);
    rerender(tree, { expanded: true });
    expect(overlayChildren(tree)).toEqual(before);
    settle();
    rerender(tree, { expanded: false });
    settle();
    expect(overlayChildren(tree)).toEqual(before);
  });

  it('sizes the glass container to the pill while closed', () => {
    // A container across the overlay would cover the views beside the pill
    // (iOS visibility checks count it, though it passes touches through)
    const alignSelf = (tree: renderer.ReactTestRenderer) =>
      StyleSheet.flatten(containers(tree)[0]!.props.style).alignSelf;
    const tree = render({});
    expect(alignSelf(tree)).toBe('center');

    rerender(tree, { expanded: true });
    expect(alignSelf(tree)).toBe('stretch');

    // It shrinks with the glass, once the panel's content has faded
    rerender(tree, { expanded: false });
    expect(alignSelf(tree)).toBe('stretch');
    settle();
    expect(alignSelf(tree)).toBe('center');
  });

  it('keeps the panel until its content has faded, then shrinks to the pill', () => {
    const tree = render({ expanded: true });
    rerender(tree, { expanded: false });
    expect(texts(tree)).toContain('Panel content');

    settle();
    expect(texts(tree)).not.toContain('Panel content');
    expect(byTestID(tree, 'disclosure-pill')).toHaveLength(1);
    expect(backdropTakesTouches(tree)).toBe(false);
    expect(glass(tree)[0]!.props.cornerStyle).toBe('capsule');
  });

  it('closes from the close button and the backdrop', () => {
    const onExpandedChange = jest.fn();
    const tree = render({ expanded: true, onExpandedChange });

    press(tree, 'disclosure-close');
    press(tree, 'disclosure-backdrop');
    expect(onExpandedChange.mock.calls).toEqual([[false], [false]]);
  });

  it('closes on VoiceOver escape and Android back', () => {
    const onExpandedChange = jest.fn();
    const remove = jest.fn();
    type Handler = Parameters<typeof BackHandler.addEventListener>[1];
    let backHandler: Handler | undefined;
    jest
      .spyOn(BackHandler, 'addEventListener')
      .mockImplementation((_event, handler) => {
        backHandler = handler;
        return { remove };
      });

    const tree = render({ expanded: true, onExpandedChange });
    act(() =>
      byTestID(tree, 'disclosure-panel')[0]!.props.onAccessibilityEscape()
    );
    expect(backHandler?.(undefined as never)).toBe(true);
    expect(onExpandedChange.mock.calls).toEqual([[false], [false]]);

    rerender(tree, { expanded: false, onExpandedChange });
    expect(remove).toHaveBeenCalled();
  });

  it('puts the panel header first and makes the overlay modal while open', () => {
    const tree = render({ expanded: true, headerRight: <Text>More</Text> });
    const overlay = byTestID(tree, 'disclosure')[0]!;
    expect(overlay.props.accessibilityViewIsModal).toBe(true);
    expect(texts(tree)).toEqual([
      'concept-plans',
      '5 members • 3 tabs',
      'More',
      'Panel content',
    ]);
    expect(
      tree.root.findAll(
        (node) =>
          typeof node.type === 'string' &&
          node.props.accessibilityRole === 'header'
      )
    ).toHaveLength(1);
  });

  it('opens a card over the pill without Liquid Glass', () => {
    const tree = render({ glass: false });
    expect(glass(tree)).toHaveLength(0);
    expect(containers(tree)).toHaveLength(0);

    rerender(tree, { glass: false, expanded: true });
    expect(texts(tree)).toContain('Panel content');
    // The pill stays underneath, hidden from screen readers
    expect(byTestID(tree, 'disclosure-pill')).toHaveLength(1);

    rerender(tree, { glass: false, expanded: false });
    settle();
    expect(texts(tree)).not.toContain('Panel content');
  });

  it('caps the titles and subtitles with maxFontSizeMultiplier', () => {
    const caps = (tree: renderer.ReactTestRenderer) =>
      tree.root
        .findAllByType(Text)
        .filter((node) => node.props.children !== 'Panel content')
        .map((node) => node.props.maxFontSizeMultiplier);
    const tree = render({ maxFontSizeMultiplier: 1.5 });
    expect(caps(tree)).toEqual([1.5, 1.5]);

    rerender(tree, { maxFontSizeMultiplier: 1.5, expanded: true });
    expect(caps(tree)).toEqual([1.5, 1.5]);
  });

  it("limits the closed pill's title lines, not the panel's", () => {
    const title = 'Traditional IRA (*6789)';
    // numberOfLines and ellipsizeMode of the Text that shows the title
    const titleLines = (tree: renderer.ReactTestRenderer) =>
      tree.root
        .findAllByType(Text)
        .filter((node) => node.props.children === title)
        .map((node) => [node.props.numberOfLines, node.props.ellipsizeMode]);

    for (const glassSupported of [true, false]) {
      // Default: two lines, truncated at the tail
      const tree = render({
        title,
        subtitle: undefined,
        glass: glassSupported,
      });
      expect(titleLines(tree)).toEqual([[2, 'tail']]);

      const oneLine = {
        title,
        subtitle: undefined,
        glass: glassSupported,
        pillNumberOfLines: 1,
        pillEllipsizeMode: 'middle' as const,
      };
      const pill = render(oneLine);
      expect(titleLines(pill)).toEqual([[1, 'middle']]);
      // The label keeps the full title
      expect(
        byTestID(pill, 'disclosure-pill')[0]!.props.accessibilityLabel
      ).toBe(title);

      // The panel's title keeps two lines. The card opens over the pill,
      // which stays laid out under it
      rerender(pill, { ...oneLine, expanded: true });
      settle();
      expect(titleLines(pill)).toEqual(
        glassSupported
          ? [[2, undefined]]
          : [
              [1, 'middle'],
              [2, undefined],
            ]
      );
    }
  });

  it('applies pillStyle to the closed pill only', () => {
    const pillStyle = { maxWidth: 200 };
    // The host views styled with pillStyle, as the parts they hold
    const styled = (tree: renderer.ReactTestRenderer) =>
      tree.root
        .findAll(
          (node) =>
            typeof node.type === 'string' &&
            StyleSheet.flatten(node.props.style)?.maxWidth === 200
        )
        .map((node) => ({
          pill:
            node.findAll((n) => n.props.testID === 'disclosure-pill').length >
            0,
          panel:
            node.findAll((n) => n.props.testID === 'disclosure-panel').length >
            0,
        }));

    // Liquid Glass: the container is the pill's size while closed
    const tree = render({ pillStyle });
    expect(styled(tree)).toEqual([{ pill: true, panel: false }]);
    rerender(tree, { pillStyle, expanded: true });
    expect(styled(tree)).toEqual([]);

    // The card opens over the pill, across the overlay's width
    const card = render({ pillStyle, glass: false });
    expect(styled(card)).toEqual([{ pill: true, panel: false }]);
    rerender(card, { pillStyle, glass: false, expanded: true });
    expect(styled(card)).toEqual([{ pill: true, panel: false }]);
  });

  it('crossfades a card instead of morphing with Reduce Motion', async () => {
    jest
      .spyOn(AccessibilityInfo, 'isReduceMotionEnabled')
      .mockResolvedValue(true);
    const tree = render({});
    await act(async () => {});

    expect(containers(tree)).toHaveLength(0);
    // Two glass surfaces once open: the pill, and the panel over it
    rerender(tree, { expanded: true });
    expect(glass(tree)).toHaveLength(2);
  });
});
