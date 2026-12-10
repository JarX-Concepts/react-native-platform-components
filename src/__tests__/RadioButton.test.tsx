import { Text } from 'react-native';
import renderer, { act } from 'react-test-renderer';

import { RadioButton, RadioButtonGroup } from '../index';

jest.mock('../RadioButtonNativeComponent', () => {
  const React = require('react');
  return {
    __esModule: true,
    default: jest.fn((props) => React.createElement('PCRadioButton', props)),
  };
});

const NativeRadioButton = jest.requireMock('../RadioButtonNativeComponent')
  .default as jest.Mock;

function render(element: React.ReactElement) {
  let tree: ReturnType<typeof renderer.create> | undefined;
  act(() => {
    tree = renderer.create(element);
  });
  return tree!;
}

/** The props of the last render of the native button with this testID. */
function nativeProps(testID: string) {
  const calls = NativeRadioButton.mock.calls.filter(
    ([props]) => props.testID === testID
  );
  return calls[calls.length - 1][0];
}

function select(testID: string) {
  act(() => {
    nativeProps(testID).onRadioButtonSelect({
      nativeEvent: { selected: true },
    });
  });
}

describe('RadioButton', () => {
  beforeEach(() => NativeRadioButton.mockClear());

  it('maps an unselected radio button with the defaults', () => {
    const tree = render(<RadioButton testID="r" />);
    const props = nativeProps('r');
    expect(props.selected).toBe(false);
    expect(props.selectedEventCount).toBe(0);
    expect(props.label).toBe('');
    expect(props.description).toBe('');
    expect(props.errorState).toBe('none');
    expect(props.interactivity).toBe('enabled');
    expect(props.controlPosition).toBe('leading');
    expect(props.color).toBeUndefined();
    expect(props.labelStyle).toBeUndefined();
    expect(props.maxFontSizeMultiplier).toBe(0);
    expect(props.spokenLabel).toBe('');
    expect(props.haptics).toBe('');
    expect(props.onRadioButtonSelect).toEqual(expect.any(Function));
    act(() => tree.unmount());
  });

  it('maps the label, description, states, color and label font', () => {
    const tree = render(
      <RadioButton
        testID="r"
        selected
        label="Account"
        description="Not enough funds available."
        disabled
        error
        controlPosition="trailing"
        color="#2E7D32"
        labelStyle={{ fontSize: 20, fontWeight: '600' }}
        haptics="selection"
        maxFontSizeMultiplier={1.5}
        accessibilityLabel="Pay from account"
      />
    );
    const props = nativeProps('r');
    expect(props.selected).toBe(true);
    expect(props.label).toBe('Account');
    expect(props.description).toBe('Not enough funds available.');
    expect(props.interactivity).toBe('disabled');
    expect(props.errorState).toBe('error');
    expect(props.controlPosition).toBe('trailing');
    expect(props.color).toBe('#2E7D32');
    expect(props.labelStyle).toEqual({
      fontFamily: '',
      fontSize: 20,
      fontWeight: '600',
      fontStyle: '',
    });
    expect(props.haptics).toBe('selection');
    expect(props.maxFontSizeMultiplier).toBe(1.5);
    expect(props.spokenLabel).toBe('Pay from account');
    act(() => tree.unmount());
  });

  it('reports a pick and bumps the event count so native re-applies selected', () => {
    const onSelect = jest.fn();
    const tree = render(
      <RadioButton testID="r" selected={false} onSelect={onSelect} />
    );
    select('r');
    expect(onSelect).toHaveBeenCalledTimes(1);
    // The parent didn't take it: still unselected, with a new count
    expect(nativeProps('r').selected).toBe(false);
    expect(nativeProps('r').selectedEventCount).toBe(1);
    act(() => tree.unmount());
  });
});

describe('RadioButtonGroup', () => {
  beforeEach(() => NativeRadioButton.mockClear());

  it('is a radiogroup view that hands its value to scattered buttons', () => {
    const onValueChange = jest.fn();
    const tree = render(
      <RadioButtonGroup
        testID="payment"
        accessibilityLabel="Payment method"
        value="visa"
        onValueChange={onValueChange}
      >
        <RadioButton testID="visa" value="visa" label="Visa" />
        <Text>Add card</Text>
        <RadioButton testID="account" value="account" label="Account" />
      </RadioButtonGroup>
    );
    const group = tree.root.find(
      (node) => node.props.testID === 'payment' && node.props.accessibilityRole
    );
    expect(group.props.accessibilityRole).toBe('radiogroup');
    expect(group.props.accessibilityLabel).toBe('Payment method');
    expect(nativeProps('visa').selected).toBe(true);
    expect(nativeProps('account').selected).toBe(false);

    select('account');
    expect(onValueChange).toHaveBeenCalledWith('account');

    // Controlled: the parent moves the choice
    act(() =>
      tree.update(
        <RadioButtonGroup value="account" onValueChange={onValueChange}>
          <RadioButton testID="visa" value="visa" label="Visa" />
          <RadioButton testID="account" value="account" label="Account" />
        </RadioButtonGroup>
      )
    );
    expect(nativeProps('visa').selected).toBe(false);
    expect(nativeProps('account').selected).toBe(true);
    act(() => tree.unmount());
  });

  it('lets a button set selected itself and calls its onSelect first', () => {
    const calls: string[] = [];
    const tree = render(
      <RadioButtonGroup
        value={null}
        onValueChange={(value) => calls.push(`group:${value}`)}
      >
        <RadioButton
          testID="pinned"
          value="pinned"
          selected
          onSelect={() => calls.push('button')}
        />
        <RadioButton
          testID="other"
          value="other"
          onSelect={() => calls.push('button')}
        />
        <RadioButton testID="loose" onSelect={() => calls.push('loose')} />
      </RadioButtonGroup>
    );
    expect(nativeProps('pinned').selected).toBe(true);
    expect(nativeProps('other').selected).toBe(false);

    select('other');
    expect(calls).toEqual(['button', 'group:other']);
    // A button without a value isn't part of the group
    select('loose');
    expect(calls).toEqual(['button', 'group:other', 'loose']);
    act(() => tree.unmount());
  });
});
