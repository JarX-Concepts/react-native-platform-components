import { Platform } from 'react-native';
import renderer, { act } from 'react-test-renderer';

import { FloatingActionButton } from '../index';

jest.mock('../FloatingActionButtonNativeComponent', () => {
  const React = require('react');
  return {
    __esModule: true,
    default: jest.fn((props) =>
      React.createElement('PCFloatingActionButton', props)
    ),
  };
});

const NativeFloatingActionButton = jest.requireMock(
  '../FloatingActionButtonNativeComponent'
).default as jest.Mock;

function lastNativeProps() {
  const calls = NativeFloatingActionButton.mock.calls;
  return calls[calls.length - 1][0];
}

function render(element: React.ReactElement) {
  let tree: ReturnType<typeof renderer.create> | undefined;
  act(() => {
    tree = renderer.create(element);
  });
  return tree!;
}

describe('FloatingActionButton', () => {
  beforeEach(() => {
    NativeFloatingActionButton.mockClear();
    Platform.OS = 'ios';
  });

  it('applies the defaults: regular, extended, enabled', () => {
    const tree = render(
      <FloatingActionButton icon="plus" accessibilityLabel="Compose" />
    );

    const props = lastNativeProps();
    expect(props.label).toBe('');
    expect(props.size).toBe('regular');
    expect(props.extended).toBe('true');
    expect(props.interactivity).toBe('enabled');
    expect(props.spokenLabel).toBe('Compose');
    expect(props.scrollViewNativeID).toBe('');
    expect(props.icon).toEqual({
      iconType: 'sfSymbol',
      iconName: 'plus',
      iconRequest: '',
      iconUri: '',
      iconScale: 1,
      iconTinted: 'true',
    });
    expect(props.onFabPress).toBeUndefined();
    // No long press: it counts as a plain press, as before
    expect(props.longPress).toBe('false');
    expect(props.longPressSpokenLabel).toBe('');
    expect(props.onFabLongPress).toBeUndefined();
    act(() => tree.unmount());
  });

  it('maps the extended button, size, colors and scroll link', () => {
    const tree = render(
      <FloatingActionButton
        icon={{ ios: 'pencil', android: 'edit' }}
        label="Compose"
        extended={false}
        size="large"
        color="#FFE0D1"
        tintColor="#5B1A00"
        disabled
        scrollViewNativeID="feed"
      />
    );

    const props = lastNativeProps();
    expect(props.label).toBe('Compose');
    expect(props.extended).toBe('false');
    expect(props.size).toBe('large');
    expect(props.color).toBe('#FFE0D1');
    expect(props.foregroundColor).toBe('#5B1A00');
    expect(props.interactivity).toBe('disabled');
    expect(props.spokenLabel).toBe('');
    expect(props.scrollViewNativeID).toBe('feed');
    expect(props.icon.iconName).toBe('pencil');
    act(() => tree.unmount());
  });

  it('resolves the Android icon on Android', () => {
    Platform.OS = 'android';
    const tree = render(
      <FloatingActionButton icon={{ ios: 'pencil', android: 'edit' }} />
    );
    expect(lastNativeProps().icon).toMatchObject({
      iconType: 'drawable',
      iconName: 'edit',
    });
    act(() => tree.unmount());
  });

  it('calls onPress', () => {
    const onPress = jest.fn();
    const tree = render(
      <FloatingActionButton icon="plus" label="New" onPress={onPress} />
    );
    act(() => lastNativeProps().onFabPress({ nativeEvent: {} }));
    expect(onPress).toHaveBeenCalledTimes(1);
    act(() => tree.unmount());
  });

  it('calls onLongPress, named for screen readers', () => {
    const onPress = jest.fn();
    const onLongPress = jest.fn();
    const tree = render(
      <FloatingActionButton
        icon="plus"
        label="New"
        onPress={onPress}
        onLongPress={onLongPress}
        longPressAccessibilityLabel="Show team card"
      />
    );
    const props = lastNativeProps();
    expect(props.longPress).toBe('true');
    expect(props.longPressSpokenLabel).toBe('Show team card');
    act(() => props.onFabLongPress({ nativeEvent: {} }));
    expect(onLongPress).toHaveBeenCalledTimes(1);
    expect(onPress).not.toHaveBeenCalled();
    act(() => tree.unmount());
  });

  it('passes the iOS color scheme, system by default', () => {
    const tree = render(<FloatingActionButton icon="plus" />);
    expect(lastNativeProps().ios).toEqual({ colorScheme: 'system' });
    act(() =>
      tree.update(
        <FloatingActionButton icon="plus" ios={{ colorScheme: 'light' }} />
      )
    );
    expect(lastNativeProps().ios).toEqual({ colorScheme: 'light' });
    act(() => tree.unmount());
  });
});
