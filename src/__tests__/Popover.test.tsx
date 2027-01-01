import { Text } from 'react-native';
import renderer, { act } from 'react-test-renderer';

import { Popover } from '../index';
import * as Web from '../index.web';
import * as Mock from '../jest';
import { placePopover } from '../web/Popover';

jest.mock('../PopoverNativeComponent', () => {
  const React = require('react');
  return {
    __esModule: true,
    default: jest.fn((props) => React.createElement('PCPopover', props)),
  };
});

jest.mock('../PopoverContentNativeComponent', () => {
  const React = require('react');
  return {
    __esModule: true,
    default: jest.fn((props) => React.createElement('PCPopoverContent', props)),
  };
});

const NativePopover = jest.requireMock('../PopoverNativeComponent')
  .default as jest.Mock;

function lastNativeProps() {
  const calls = NativePopover.mock.calls;
  return calls[calls.length - 1][0];
}

function render(element: React.ReactElement) {
  let tree: ReturnType<typeof renderer.create> | undefined;
  act(() => {
    tree = renderer.create(element);
  });
  return tree!;
}

const content = <Text>Panel</Text>;
const anchor = <Text>Bell</Text>;

describe('Popover', () => {
  beforeEach(() => {
    NativePopover.mockClear();
  });

  it('maps its props for native', () => {
    render(
      <Popover
        testID="popover"
        visible
        content={content}
        preferredWidth={340}
        maxHeight={480}
        permittedArrowDirections={['down', 'up']}
        adaptiveStyle="popover"
      >
        {anchor}
      </Popover>
    );
    const props = lastNativeProps();
    expect(props.visible).toBe('open');
    expect(props.preferredWidth).toBe(340);
    // The content's cap only: as a prop of the native view, Yoga takes it as
    // the style and caps the anchor's height too
    expect(props).not.toHaveProperty('maxHeight');
    // UIKit's order, whatever the order given
    expect(props.permittedArrowDirections).toBe('up,down');
    expect(props.adaptiveStyle).toBe('popover');
    expect(props.testID).toBe('popover');
  });

  it('defaults to any direction, a sheet in compact width and 320 wide', () => {
    const tree = render(
      <Popover visible content={content}>
        {anchor}
      </Popover>
    );
    const props = lastNativeProps();
    expect(props.visible).toBe('open');
    expect(props.permittedArrowDirections).toBe('');
    expect(props.adaptiveStyle).toBe('sheet');
    expect(props.preferredWidth).toBe(0);
    expect(props).not.toHaveProperty('maxHeight');
    const host = tree.root.findByType('PCPopoverContent' as never);
    expect(host.props.style).toEqual([
      expect.objectContaining({ position: 'absolute' }),
      { width: 320, maxHeight: undefined },
    ]);
  });

  it('warns about directions it does not know, and permits any', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <Popover
        visible
        content={content}
        permittedArrowDirections={['sideways' as never]}
      />
    );
    expect(lastNativeProps().permittedArrowDirections).toBe('');
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('permittedArrowDirections')
    );
    warn.mockRestore();
  });

  it('mounts the content while presented, until native reports it gone', () => {
    const tree = render(
      <Popover visible={false} content={content}>
        {anchor}
      </Popover>
    );
    expect(tree.root.findAllByType('PCPopoverContent' as never)).toHaveLength(
      0
    );

    act(() =>
      tree.update(
        <Popover visible content={content}>
          {anchor}
        </Popover>
      )
    );
    const host = tree.root.findByType('PCPopoverContent' as never);
    // Out of the flow, letting touches through to the anchor under it
    expect(host.props.pointerEvents).toBe('box-none');
    expect(host.props.collapsable).toBe(false);
    expect(host.findByType(Text).props.children).toBe('Panel');

    // Closed: still mounted while the dismissal animates
    act(() =>
      tree.update(
        <Popover visible={false} content={content}>
          {anchor}
        </Popover>
      )
    );
    expect(lastNativeProps().visible).toBe('closed');
    expect(tree.root.findAllByType('PCPopoverContent' as never)).toHaveLength(
      1
    );
    act(() => lastNativeProps().onPresentationEnd({ nativeEvent: {} }));
    expect(tree.root.findAllByType('PCPopoverContent' as never)).toHaveLength(
      0
    );
  });

  it('keeps the content when it reopens before the old popover has gone', () => {
    const tree = render(<Popover visible content={content} />);
    act(() => tree.update(<Popover visible={false} content={content} />));
    act(() => tree.update(<Popover visible content={content} />));
    act(() => lastNativeProps().onPresentationEnd({ nativeEvent: {} }));
    expect(tree.root.findAllByType('PCPopoverContent' as never)).toHaveLength(
      1
    );
  });

  it('unmounts the content when the app closes it after a user dismissal', () => {
    // A tap outside: native reports the presentation gone before the app's
    // onDismiss handler has set visible to false
    const tree = render(<Popover visible content={content} />);
    act(() => lastNativeProps().onDismiss({ nativeEvent: {} }));
    act(() => lastNativeProps().onPresentationEnd({ nativeEvent: {} }));
    expect(tree.root.findAllByType('PCPopoverContent' as never)).toHaveLength(
      1
    );
    act(() => tree.update(<Popover visible={false} content={content} />));
    expect(tree.root.findAllByType('PCPopoverContent' as never)).toHaveLength(
      0
    );
  });

  it('lays the content out in the room native reports', () => {
    const tree = render(
      <Popover visible content={content} preferredWidth={340} maxHeight={480} />
    );
    const style = () =>
      tree.root.findByType('PCPopoverContent' as never).props.style[1];
    expect(style()).toEqual({ width: 340, maxHeight: 480 });

    // A sheet: its width, and the most height it has
    act(() =>
      lastNativeProps().onContentConstraints({
        nativeEvent: { width: 402, maxHeight: 778 },
      })
    );
    expect(style()).toEqual({ width: 402, maxHeight: 480 });

    // Less room than maxHeight on screen
    act(() =>
      lastNativeProps().onContentConstraints({
        nativeEvent: { width: 0, maxHeight: 300 },
      })
    );
    expect(style()).toEqual({ width: 340, maxHeight: 300 });

    // Gone: back to its own size
    act(() => lastNativeProps().onPresentationEnd({ nativeEvent: {} }));
    expect(style()).toEqual({ width: 340, maxHeight: 480 });
  });

  it('reports a dismissal by the user', () => {
    const onDismiss = jest.fn();
    render(<Popover visible content={content} onDismiss={onDismiss} />);
    act(() => lastNativeProps().onDismiss({ nativeEvent: {} }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});

describe('Popover (web)', () => {
  type Node = renderer.ReactTestInstance;
  const panelOf = (tree: renderer.ReactTestRenderer) =>
    tree.root.findAll(
      (node: Node) => node.type === 'div' && node.props.role === 'dialog'
    );

  it('renders only the anchor while hidden', () => {
    const tree = render(
      <Web.Popover visible={false} content={content}>
        {anchor}
      </Web.Popover>
    );
    expect(panelOf(tree)).toHaveLength(0);
    expect(tree.root.findByType(Text).props.children).toBe('Bell');
  });

  it('shows the content in a non-modal dialog panel while visible', () => {
    const tree = render(
      <Web.Popover
        visible
        content={content}
        preferredWidth={280}
        maxHeight={200}
        accessibilityLabel="Notifications"
      >
        {anchor}
      </Web.Popover>
    );
    const [panel] = panelOf(tree);
    expect(panel!.props['aria-label']).toBe('Notifications');
    expect(panel!.props.tabIndex).toBe(-1);
    expect(panel!.props.style).toEqual(
      expect.objectContaining({
        position: 'fixed',
        width: 280,
        maxHeight: 200,
      })
    );
    expect(
      tree.root.findAllByType(Text).map((node) => node.props.children)
    ).toEqual(['Bell', 'Panel']);
  });
});

describe('placePopover', () => {
  const viewport = { width: 1000, height: 800 };
  const anchorAt = (left: number, top: number) => ({
    left,
    top,
    right: left + 40,
    bottom: top + 40,
    width: 40,
    height: 40,
  });

  it('goes below the anchor when it fits, centered on it', () => {
    const placement = placePopover(
      anchorAt(480, 100),
      { width: 300, height: 200 },
      viewport,
      []
    );
    expect(placement.arrow).toBe('up');
    expect(placement.top).toBe(148);
    expect(placement.left).toBe(350);
    expect(placement.arrowOffset).toBe(150);
  });

  it('goes above when there is no room below, and stays on screen', () => {
    const placement = placePopover(
      anchorAt(950, 700),
      { width: 300, height: 200 },
      viewport,
      []
    );
    expect(placement.arrow).toBe('down');
    expect(placement.top).toBe(700 - 8 - 200);
    expect(placement.left).toBe(1000 - 8 - 300);
  });

  it('keeps to the permitted directions', () => {
    const placement = placePopover(
      anchorAt(480, 100),
      { width: 300, height: 200 },
      viewport,
      ['left']
    );
    expect(placement.arrow).toBe('left');
    expect(placement.left).toBe(528);
  });

  it('takes the side with the most room when it fits nowhere', () => {
    const placement = placePopover(
      anchorAt(480, 500),
      { width: 300, height: 900 },
      viewport,
      ['up', 'down']
    );
    expect(placement.arrow).toBe('down');
    expect(placement.maxHeight).toBe(500 - 8 - 8);
  });
});

describe('Popover (jest mock)', () => {
  it('shows the content while visible and fires onDismiss', () => {
    const onDismiss = jest.fn();
    const tree = render(
      <Mock.Popover
        testID="popover"
        visible={false}
        content={content}
        onDismiss={onDismiss}
      >
        {anchor}
      </Mock.Popover>
    );
    const texts = () =>
      tree.root.findAllByType(Text).map((node) => node.props.children);
    expect(texts()).toEqual(['Bell']);

    act(() =>
      tree.update(
        <Mock.Popover
          testID="popover"
          visible
          content={content}
          onDismiss={onDismiss}
        >
          {anchor}
        </Mock.Popover>
      )
    );
    expect(texts()).toEqual(['Bell', 'Panel']);
    const host = tree.root.find(
      (node) => node.props.testID === 'popover' && String(node.type) === 'View'
    );
    expect(host.props.accessibilityState).toEqual({ expanded: true });
    expect(
      tree.root.findAll(
        (node) =>
          node.props.testID === 'popover-content' &&
          String(node.type) === 'View'
      )
    ).toHaveLength(1);
    act(() => host.props.onDismiss());
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
