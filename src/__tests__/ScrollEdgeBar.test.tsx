import { Platform, Text, View } from 'react-native';
import renderer, { act } from 'react-test-renderer';

import { ScrollEdgeBar, scrollEdgeEffectSupported } from '../index';
import * as Mock from '../jest';

jest.mock('../ScrollEdgeBarNativeComponent', () => {
  const React = require('react');
  return {
    __esModule: true,
    default: jest.fn((props) => React.createElement('PCScrollEdgeBar', props)),
  };
});

const NativeScrollEdgeBar = jest.requireMock('../ScrollEdgeBarNativeComponent')
  .default as jest.Mock;

function lastNativeProps() {
  const calls = NativeScrollEdgeBar.mock.calls;
  return calls[calls.length - 1][0];
}

function render(element: React.ReactElement) {
  let tree: ReturnType<typeof renderer.create> | undefined;
  act(() => {
    tree = renderer.create(element);
  });
  return tree!;
}

describe('ScrollEdgeBar', () => {
  const originalOS = Platform.OS;

  beforeEach(() => {
    NativeScrollEdgeBar.mockClear();
    Platform.OS = 'ios';
  });

  afterAll(() => {
    Platform.OS = originalOS;
  });

  it('renders the native bar with its children on iOS', () => {
    const tree = render(
      <ScrollEdgeBar scrollViewNativeID="feed" testID="header">
        <Text>Title</Text>
      </ScrollEdgeBar>
    );

    expect(NativeScrollEdgeBar).toHaveBeenCalledTimes(1);
    expect(lastNativeProps()).toMatchObject({
      scrollViewNativeID: 'feed',
      edge: 'top',
      effectStyle: '',
      hideAtRest: false,
      testID: 'header',
    });
    expect(tree.root.findAllByType(Text)).toHaveLength(1);
    act(() => tree.unmount());
  });

  it('passes the edge, the effect style and hideAtRest', () => {
    const tree = render(
      <ScrollEdgeBar
        scrollViewNativeID="feed"
        edge="bottom"
        effectStyle="soft"
        hideAtRest
      />
    );

    expect(lastNativeProps()).toMatchObject({
      edge: 'bottom',
      effectStyle: 'soft',
      hideAtRest: true,
    });
    act(() => tree.unmount());
  });

  it('is a plain View with the view props on Android', () => {
    Platform.OS = 'android';
    const tree = render(
      <ScrollEdgeBar
        scrollViewNativeID="feed"
        effectStyle="hard"
        testID="header"
        style={{ height: 44 }}
      >
        <Text>Title</Text>
      </ScrollEdgeBar>
    );

    expect(NativeScrollEdgeBar).not.toHaveBeenCalled();
    const view = tree.root.findByType(View);
    expect(view.props).toMatchObject({
      testID: 'header',
      style: { height: 44 },
    });
    expect(view.props.scrollViewNativeID).toBeUndefined();
    expect(view.props.effectStyle).toBeUndefined();
    expect(tree.root.findAllByType(Text)).toHaveLength(1);
    act(() => tree.unmount());
  });

  it('reports no scroll edge effect outside iOS 26', () => {
    expect(typeof scrollEdgeEffectSupported).toBe('boolean');
    expect(Mock.scrollEdgeEffectSupported).toBe(false);
  });

  it('has a Jest mock that renders the children in a View', () => {
    const tree = render(
      <Mock.ScrollEdgeBar scrollViewNativeID="feed" testID="header">
        <Text>Title</Text>
      </Mock.ScrollEdgeBar>
    );

    const view = tree.root.findByType(View);
    expect(view.props.testID).toBe('header');
    expect(view.props.scrollViewNativeID).toBeUndefined();
    expect(tree.root.findAllByType(Text)).toHaveLength(1);
    act(() => tree.unmount());
  });
});
