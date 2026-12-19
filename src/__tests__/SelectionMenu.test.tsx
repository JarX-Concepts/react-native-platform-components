import { Image, Platform } from 'react-native';
import renderer, { act } from 'react-test-renderer';

import { SelectionMenu } from '../index';

jest.mock('../SelectionMenuNativeComponent', () => {
  const React = require('react');
  return {
    __esModule: true,
    default: jest.fn((props) => React.createElement('PCSelectionMenu', props)),
  };
});

const NativeSelectionMenu = jest.requireMock('../SelectionMenuNativeComponent')
  .default as jest.Mock;

function lastNativeProps() {
  const calls = NativeSelectionMenu.mock.calls;
  return calls[calls.length - 1][0];
}

function render(element: React.ReactElement) {
  let tree: ReturnType<typeof renderer.create> | undefined;
  act(() => {
    tree = renderer.create(element);
  });
  return tree!;
}

describe('SelectionMenu', () => {
  beforeEach(() => {
    NativeSelectionMenu.mockClear();
    Platform.OS = 'ios';
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('flattens options with their subtitles and icons', () => {
    jest
      .spyOn(Image, 'resolveAssetSource')
      .mockReturnValue({ uri: 'file:///bell.png', scale: 3 } as never);
    const tree = render(
      <SelectionMenu
        selected={null}
        options={[
          { label: 'Red', data: 'r' },
          {
            label: 'Push',
            data: 'push',
            subtitle: 'On this device',
            icon: { type: 'image', source: 1 },
          },
          { label: 'Mail', data: 'mail', icon: { ios: 'envelope' } },
        ]}
      />
    );
    const [red, push, mail] = lastNativeProps().options;
    expect(red).toEqual({
      label: 'Red',
      data: 'r',
      disabled: 'false',
      subtitle: '',
      iconType: '',
      iconName: '',
      iconRequest: '',
      iconUri: '',
      iconScale: 1,
      iconTinted: 'true',
    });
    expect(push).toMatchObject({
      subtitle: 'On this device',
      iconType: 'image',
      iconRequest: '',
      iconUri: 'file:///bell.png',
      iconScale: 3,
    });
    expect(mail).toMatchObject({ iconType: 'sfSymbol', iconName: 'envelope' });
    act(() => tree.unmount());
  });

  it('preserves disabled option indexes and rejects disabled or stale selections', () => {
    const onSelect = jest.fn();
    const options = [
      { label: 'Unavailable', data: 'blocked', disabled: true },
      { label: 'Available', data: 'ok' },
    ];
    const tree = render(
      <SelectionMenu selected={null} options={options} onSelect={onSelect} />
    );
    expect(
      lastNativeProps().options.map(
        (option: { disabled: string }) => option.disabled
      )
    ).toEqual(['true', 'false']);
    const select = (index: number, data: string) =>
      act(() =>
        lastNativeProps().onSelect({
          nativeEvent: {
            index,
            data,
            label: options[index]?.label ?? 'Unknown',
          },
        })
      );
    select(0, 'blocked');
    select(1, 'old-data');
    select(9, 'unknown');
    expect(onSelect).not.toHaveBeenCalled();
    select(1, 'ok');
    expect(onSelect).toHaveBeenLastCalledWith('ok', 'Available', 1);
    onSelect.mockClear();
    act(() =>
      tree.update(
        <SelectionMenu
          selected="ok"
          disabled
          options={options}
          onSelect={onSelect}
        />
      )
    );
    select(1, 'ok');
    expect(onSelect).not.toHaveBeenCalled();
    act(() =>
      tree.update(
        <SelectionMenu
          selected="blocked"
          options={options.map((option) => ({ ...option, disabled: false }))}
          onSelect={onSelect}
        />
      )
    );
    expect(lastNativeProps().selectedData).toBe('blocked');
    select(0, 'blocked');
    expect(onSelect).toHaveBeenLastCalledWith('blocked', 'Unavailable', 0);
    act(() => tree.unmount());
  });

  it('gives the embedded field the field props, as TextField does', () => {
    const tree = render(
      <SelectionMenu
        selected={null}
        options={[]}
        presentation="embedded"
        label="State"
        supportingText="Where you live"
        supportingTextTestID="state-line"
        reserveSupportingText
        errorColor="red"
        containerColor="white"
        maxFontSizeMultiplier={1.5}
        ios={{ labelPlacement: 'leading', labelWidth: 80 }}
      />
    );
    expect(lastNativeProps()).toMatchObject({
      label: 'State',
      supportingText: 'Where you live',
      errorState: 'none',
      errorText: '',
      errorTextDisplay: 'inline',
      supportingTextTestID: 'state-line',
      supportingLine: 'reserved',
      errorColor: 'red',
      containerColor: 'white',
      maxFontSizeMultiplier: 1.5,
      ios: {
        borderStyle: 'none',
        labelPlacement: 'leading',
        labelWidth: 80,
        leadingFallback: '',
      },
    });

    // A string is the message; `true` only the error state
    act(() =>
      tree.update(
        <SelectionMenu
          selected={null}
          options={[]}
          presentation="embedded"
          error="Pick a state"
        />
      )
    );
    expect(lastNativeProps()).toMatchObject({
      label: '',
      errorState: 'error',
      errorText: 'Pick a state',
      supportingLine: 'auto',
      maxFontSizeMultiplier: 0,
    });
    act(() =>
      tree.update(
        <SelectionMenu
          selected={null}
          options={[]}
          presentation="embedded"
          error
        />
      )
    );
    expect(lastNativeProps()).toMatchObject({
      errorState: 'error',
      errorText: '',
    });
    act(() => tree.unmount());
  });

  it('leaves the field props out of the modal menu, which has no field', () => {
    const tree = render(
      <SelectionMenu
        selected={null}
        options={[]}
        visible
        label="State"
        error="Pick a state"
        supportingText="Where you live"
        containerColor="white"
      />
    );
    const props = lastNativeProps();
    for (const key of [
      'label',
      'supportingText',
      'errorState',
      'errorText',
      'supportingLine',
      'containerColor',
      'maxFontSizeMultiplier',
    ]) {
      expect(props).not.toHaveProperty(key);
    }
    expect(props.ios).toBeUndefined();
    act(() => tree.unmount());
  });

  it('maps android.searchable to a string flag', () => {
    Platform.OS = 'android';
    const tree = render(
      <SelectionMenu
        selected={null}
        options={[]}
        presentation="embedded"
        android={{ material: 'm3', searchable: true }}
      />
    );
    expect(lastNativeProps().android).toEqual({
      material: 'm3',
      searchable: 'true',
      variant: 'outlined',
      density: 'standard',
    });

    act(() =>
      tree.update(
        <SelectionMenu
          selected={null}
          options={[]}
          presentation="embedded"
          android={{ material: 'm3' }}
        />
      )
    );
    expect(lastNativeProps().android).toEqual({
      material: 'm3',
      searchable: 'false',
      variant: 'outlined',
      density: 'standard',
    });
    act(() => tree.unmount());
  });

  it('passes the field size and style to native', () => {
    Platform.OS = 'android';
    const tree = render(
      <SelectionMenu
        selected={null}
        options={[]}
        presentation="embedded"
        minFieldHeight={44}
        fieldPaddingHorizontal={12}
        ios={{ borderStyle: 'roundedRect' }}
        android={{ material: 'm3', variant: 'filled', dense: true }}
      />
    );
    const props = lastNativeProps();
    expect(props.minFieldHeight).toBe(44);
    expect(props.fieldPaddingHorizontal).toBe(12);
    expect(props.ios).toEqual({
      borderStyle: 'roundedRect',
      labelPlacement: '',
      labelWidth: 0,
      leadingFallback: '',
    });
    expect(props.android).toMatchObject({
      variant: 'filled',
      density: 'dense',
    });
    act(() => tree.unmount());
  });

  it('leaves the field size to the platform by default', () => {
    const tree = render(
      <SelectionMenu selected={null} options={[]} presentation="embedded" />
    );
    const props = lastNativeProps();
    expect(props.minFieldHeight).toBe(0);
    expect(props.fieldPaddingHorizontal).toBe(-1);
    expect(props.ios).toBeUndefined();
    act(() => tree.unmount());
  });
  it('puts an embedded accessibilityLabel on the field, a modal one on the view', () => {
    const tree = render(
      <SelectionMenu
        testID="state"
        accessibilityLabel="US State"
        selected={null}
        options={[]}
        presentation="embedded"
      />
    );
    let props = lastNativeProps();
    // The testID reaches native as a view prop, which puts it on the field
    expect(props.testID).toBe('state');
    expect(props.spokenLabel).toBe('US State');
    expect(props.accessibilityLabel).toBeUndefined();

    act(() =>
      tree.update(
        <SelectionMenu
          testID="state"
          accessibilityLabel="US State"
          selected={null}
          options={[]}
          visible={false}
        />
      )
    );
    props = lastNativeProps();
    expect(props.testID).toBe('state');
    expect(props.spokenLabel).toBe('');
    expect(props.accessibilityLabel).toBe('US State');
    act(() => tree.unmount());
  });
});
