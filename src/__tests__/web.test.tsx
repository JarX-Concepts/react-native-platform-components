import { createRef } from 'react';
import { Image, StyleSheet, Text, TextInput } from 'react-native';
import renderer, {
  act,
  type ReactTestInstance,
  type ReactTestRenderer,
} from 'react-test-renderer';

import * as Native from '../index';
import * as Web from '../index.web';
import {
  ActionSheet,
  Button,
  ButtonGroup,
  Chip,
  ChipGroup,
  Checkbox,
  RadioGroup,
  RadioButton,
  RadioButtonGroup,
  PlatformComponentsProvider,
  ContextMenu,
  DatePicker,
  DateRangePicker,
  Dialog,
  FloatingActionButton,
  FormSection,
  GlassDisclosure,
  LiquidGlass,
  LiquidGlassContainer,
  NavigationRail,
  ProgressIndicator,
  SegmentedControl,
  SelectionMenu,
  Switch,
  TabBar,
  SearchField,
  TextField,
  setNativeTheme,
  useNativeTheme,
  type PlatformIcon,
  type SearchFieldRef,
  type TextFieldRef,
} from '../index.web';
import { nextSelection } from '../web/ButtonGroup';
import {
  formatInputValue,
  inputTypeForMode,
  parseInputValue,
} from '../web/dateInput';
import {
  cssFont,
  cssFontFamily,
  resetWarnings,
  SYSTEM_FONT,
  webIcon,
} from '../web/shared';

function render(element: React.ReactElement): ReactTestRenderer {
  let tree: ReactTestRenderer;
  act(() => {
    tree = renderer.create(element);
  });
  return tree!;
}

const click = (node: ReactTestInstance) => act(() => node.props.onClick());

describe('web entry point', () => {
  it('exports the same runtime API as the native entry point', () => {
    // Icon helpers that flatten icons for the native specs have no use on web.
    const nativeOnly = ['NO_ICON', 'resolveIcon', 'resolveSegmentIcon'];
    const nativeKeys = Object.keys(Native)
      .filter((key) => !nativeOnly.includes(key))
      .sort();
    expect(Object.keys(Web).sort()).toEqual(nativeKeys);
  });
});

describe('Button (web)', () => {
  it('renders a <button> that calls onPress', () => {
    const onPress = jest.fn();
    const tree = render(<Button label="Save" onPress={onPress} testID="b" />);
    const button = tree.root.findByType('button');

    expect(button.props.type).toBe('button');
    expect(button.props['aria-label']).toBe('Save');
    expect(button.props.children).toContain('Save');
    // The testID is on the element with the label and the clicks
    expect(button.props['data-testid']).toBe('b');

    click(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('is disabled with the disabled prop', () => {
    const tree = render(<Button label="Save" disabled />);
    expect(tree.root.findByType('button').props.disabled).toBe(true);
  });

  it('shows a spinner while loading and ignores clicks', () => {
    const onPress = jest.fn();
    const tree = render(<Button label="Save" loading onPress={onPress} />);
    const button = tree.root.findByType('button');

    expect(button.props['aria-busy']).toBe(true);
    expect(button.props.disabled).toBeFalsy();
    expect(button.props.onClick).toBeUndefined();
    // The label stays in the layout, hidden, so the width doesn't change
    const hidden = tree.root.findAll(
      (node) =>
        node.type === 'span' && node.props.style?.visibility === 'hidden'
    );
    expect(hidden).toHaveLength(1);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('uses custom disabled colors instead of fading', () => {
    const tree = render(
      <Button
        label="Save"
        disabled
        disabledColor="#cccccc"
        disabledTintColor="#333333"
      />
    );
    const style = tree.root.findByType('button').props.style;
    expect(style.backgroundColor).toBe('#cccccc');
    expect(style.color).toBe('#333333');
    expect(style.opacity).toBe(1);
  });

  it('places a trailing icon and applies a numeric corner radius', () => {
    const tree = render(
      <Button label="Next" iconPosition="trailing" cornerRadius={6} />
    );
    const style = tree.root.findByType('button').props.style;
    expect(style.flexDirection).toBe('row-reverse');
    expect(style.borderRadius).toBe(6);
  });

  it('stacks the icon for top and bottom placement', () => {
    const tree = render(<Button label="Share" iconPosition="top" />);
    let style = tree.root.findByType('button').props.style;
    expect(style.flexDirection).toBe('column');
    expect(style.height).toBeUndefined();
    act(() => tree.update(<Button label="Share" iconPosition="bottom" />));
    style = tree.root.findByType('button').props.style;
    expect(style.flexDirection).toBe('column-reverse');
  });

  it('is a toggle with aria-pressed', () => {
    const onSelectedChange = jest.fn();
    const tree = render(
      <Button
        label="Bold"
        selected={false}
        onSelectedChange={onSelectedChange}
      />
    );
    const button = tree.root.findByType('button');
    expect(button.props['aria-pressed']).toBe(false);
    click(button);
    expect(onSelectedChange).toHaveBeenCalledWith(true);

    act(() => tree.update(<Button label="Bold" selected />));
    expect(tree.root.findByType('button').props['aria-pressed']).toBe(true);
  });

  it('warns once about a menu and calls onPress', () => {
    resetWarnings();
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const onPress = jest.fn();
    const tree = render(
      <Button
        label="Sort"
        menu={[{ id: 'name', title: 'Name' }]}
        onPress={onPress}
      />
    );
    click(tree.root.findByType('button'));
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });

  it('uses the theme color for filled buttons', () => {
    function App() {
      useNativeTheme({ colors: { primary: '#123456' } });
      return <Button label="Save" />;
    }
    const tree = render(<App />);
    expect(tree.root.findByType('button').props.style.backgroundColor).toBe(
      '#123456'
    );
    act(() => setNativeTheme(null));
    expect(tree.root.findByType('button').props.style.backgroundColor).toBe(
      '#6750A4'
    );
  });
});

describe('ButtonGroup (web)', () => {
  const values = ['a', 'b', 'c'];

  it('computes the next selection like native', () => {
    expect(nextSelection(values, ['a'], 'b', 'single', true)).toEqual(['b']);
    expect(nextSelection(values, ['a'], 'a', 'single', true)).toEqual(['a']);
    expect(nextSelection(values, ['a'], 'a', 'single', false)).toEqual([]);
    expect(nextSelection(values, ['c'], 'a', 'multiple', false)).toEqual([
      'a',
      'c',
    ]);
    expect(nextSelection(values, ['a'], 'a', 'multiple', true)).toEqual(['a']);
  });

  it('reports presses and selection changes', () => {
    const onPress = jest.fn();
    const onSelectionChange = jest.fn();
    const tree = render(
      <ButtonGroup
        buttons={values.map((value) => ({ value, label: value }))}
        selection="multiple"
        selectedValues={['c']}
        onPress={onPress}
        onSelectionChange={onSelectionChange}
      />
    );
    const buttons = tree.root.findAllByType('button');
    expect(buttons.map((b) => b.props['aria-pressed'])).toEqual([
      false,
      false,
      true,
    ]);

    click(buttons[0]!);
    expect(onPress).toHaveBeenCalledWith('a', 0);
    expect(onSelectionChange).toHaveBeenCalledWith(['a', 'c']);
  });

  it('gives each <button> its testID, by default ${testID}-${value}', () => {
    const tree = render(
      <ButtonGroup
        testID="g"
        buttons={[
          { value: 'a', label: 'A' },
          { value: 'b', label: 'B', testID: 'own' },
        ]}
      />
    );
    expect(
      tree.root.findAllByType('button').map((b) => b.props['data-testid'])
    ).toEqual(['g-a', 'own']);
  });

  it('keeps maxFontSizeMultiplier off the DOM (page zoom has no cap)', () => {
    const tree = render(
      <ButtonGroup
        testID="g"
        maxFontSizeMultiplier={1.5}
        buttons={[{ value: 'a', label: 'A' }]}
      />
    );
    const group = tree.root.find(
      (node) => node.props.testID === 'g' && typeof node.type === 'string'
    );
    expect(group.props.maxFontSizeMultiplier).toBeUndefined();
  });
});

describe('Switch (web)', () => {
  it('is a checkbox with the switch role, controlled by value', () => {
    const onValueChange = jest.fn();
    const tree = render(
      <Switch
        testID="sync"
        value={false}
        accessibilityLabel="Sync"
        onValueChange={onValueChange}
      />
    );
    const input = tree.root.findByType('input');
    expect(input.props.type).toBe('checkbox');
    expect(input.props.role).toBe('switch');
    expect(input.props.switch).toBe('');
    expect(input.props['data-testid']).toBe('sync');
    expect(input.props.checked).toBe(false);
    expect(input.props['aria-checked']).toBe(false);
    expect(input.props['aria-label']).toBe('Sync');
    expect(tree.root.findAllByType('label')).toHaveLength(0);

    act(() => input.props.onChange({ target: { checked: true } }));
    expect(onValueChange).toHaveBeenCalledWith(true);
  });

  it('a label makes a <label> row around the text and the box', () => {
    const tree = render(<Switch testID="wifi" label="Wi-Fi" value disabled />);
    const label = tree.root.findByType('label');
    expect(label.findByType('span').props.children).toBe('Wi-Fi');
    const input = label.findByType('input');
    expect(input.props['data-testid']).toBe('wifi');
    expect(input.props.checked).toBe(true);
    expect(input.props.disabled).toBe(true);
  });

  it('sets the label font with labelStyle', () => {
    const tree = render(
      <Switch label="Wi-Fi" labelStyle={{ fontSize: 13, fontWeight: '600' }} />
    );
    const span = tree.root.findByType('label').findByType('span');
    expect(span.props.style).toEqual(
      expect.objectContaining({ fontSize: 13, fontWeight: '600' })
    );
  });

  it('tints the box with color, else the brand color', () => {
    const tree = render(<Switch color="#2E7D32" />);
    expect(tree.root.findByType('input').props.style.accentColor).toBe(
      '#2E7D32'
    );
    act(() => tree.update(<Switch />));
    expect(tree.root.findByType('input').props.style.accentColor).toEqual(
      expect.any(String)
    );
  });
});

describe('Chip and ChipGroup (web)', () => {
  it('Chip is a toggle <button> with a close <button> beside it', () => {
    const onPress = jest.fn();
    const onClose = jest.fn();
    const tree = render(
      <Chip
        testID="ada"
        label="Ada"
        selected
        onPress={onPress}
        onClose={onClose}
      />
    );
    const [chip, close] = tree.root.findAllByType('button');
    expect(chip!.props['data-testid']).toBe('ada');
    expect(chip!.props['aria-pressed']).toBe(true);
    expect(close!.props['data-testid']).toBe('ada-close');
    expect(close!.props['aria-label']).toBe('Remove Ada');

    click(chip!);
    click(close!);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('a plain chip has no pressed state and no close button', () => {
    const tree = render(<Chip label="Share" />);
    const buttons = tree.root.findAllByType('button');
    expect(buttons).toHaveLength(1);
    expect(buttons[0]!.props['aria-pressed']).toBeUndefined();
  });

  it('ChipGroup reports presses, selection changes and closes', () => {
    const onPress = jest.fn();
    const onSelectionChange = jest.fn();
    const onClose = jest.fn();
    const tree = render(
      <ChipGroup
        testID="diet"
        chips={['a', 'b', 'c'].map((value) => ({ value, label: value }))}
        selection="multiple"
        selectedValues={['c']}
        onPress={onPress}
        onSelectionChange={onSelectionChange}
        onClose={onClose}
      />
    );
    const chips = tree.root
      .findAllByType('button')
      .filter((b) => !String(b.props['data-testid']).endsWith('-close'));
    expect(chips.map((b) => b.props['aria-pressed'])).toEqual([
      false,
      false,
      true,
    ]);
    expect(chips.map((b) => b.props['data-testid'])).toEqual([
      'diet-a',
      'diet-b',
      'diet-c',
    ]);

    click(chips[0]!);
    expect(onPress).toHaveBeenCalledWith('a', 0);
    expect(onSelectionChange).toHaveBeenCalledWith(['a', 'c']);

    const close = tree.root
      .findAllByType('button')
      .find((b) => b.props['data-testid'] === 'diet-b-close');
    click(close!);
    expect(onClose).toHaveBeenCalledWith('b', 1);
  });

  it("sets the chip labels' font with labelStyle, not the close button's", () => {
    const style = {
      fontFamily: 'Segoe UI',
      fontSize: 18,
      fontWeight: '600' as const,
    };
    const expected = {
      fontFamily: '"Segoe UI",sans-serif',
      fontSize: 18,
      fontWeight: '600',
    };
    const chip = render(
      <Chip label="Ada" labelStyle={style} onClose={() => {}} />
    );
    const [button, close] = chip.root.findAllByType('button');
    expect(button!.findByType('span').props.style).toEqual(expected);
    expect(close!.findAllByType('span')).toHaveLength(0);
    expect(close!.props.style.fontFamily).toBe(SYSTEM_FONT);

    const group = render(
      <ChipGroup
        chips={['a', 'b'].map((value) => ({ value, label: value }))}
        labelStyle={style}
      />
    );
    const labels = group.root
      .findAllByType('span')
      .filter((n) => n.props.style?.fontSize === 18);
    expect(labels.map((n) => n.props.children)).toEqual(['a', 'b']);
    labels.forEach((n) => expect(n.props.style).toEqual(expected));
  });

  it('grows the chip for a larger label font', () => {
    const tree = render(<Chip label="Ada" labelStyle={{ fontSize: 28 }} />);
    const pill = tree.root.findAllByType('span')[0]!;
    expect(pill.props.style.minHeight).toBe(32);
    expect(pill.props.style.height).toBeUndefined();
  });
});

describe('Checkbox and RadioGroup (web)', () => {
  const change = (node: ReactTestInstance) => act(() => node.props.onChange());

  it('Checkbox is an <input type="checkbox"> inside its <label>', () => {
    const onCheckedChange = jest.fn();
    const tree = render(
      <Checkbox
        testID="terms"
        label="I agree"
        checked={false}
        error="You must agree"
        onCheckedChange={onCheckedChange}
      />
    );
    const label = tree.root.findByType('label');
    const input = label.findByType('input');
    expect(input.props.type).toBe('checkbox');
    expect(input.props['data-testid']).toBe('terms');
    expect(input.props.checked).toBe(false);
    expect(input.props['aria-invalid']).toBe(true);
    const description = tree.root.find(
      (n) => n.props.id === input.props['aria-describedby']
    );
    expect(description.props.children).toBe('You must agree');

    change(input);
    expect(onCheckedChange).toHaveBeenCalledWith(true);
  });

  it('an indeterminate checkbox checks on change', () => {
    const onCheckedChange = jest.fn();
    const tree = render(
      <Checkbox checked="indeterminate" onCheckedChange={onCheckedChange} />
    );
    const input = tree.root.findByType('input');
    expect(input.props.checked).toBe(false);
    expect(input.props['aria-invalid']).toBeUndefined();
    change(input);
    expect(onCheckedChange).toHaveBeenCalledWith(true);
  });

  it('RadioGroup is a radiogroup of <input type="radio">s sharing a name', () => {
    const onValueChange = jest.fn();
    const tree = render(
      <RadioGroup
        testID="delivery"
        accessibilityLabel="Delivery"
        options={[
          { value: 'standard', label: 'Standard', description: '3–5 days' },
          { value: 'express', label: 'Express' },
          { value: 'pickup', label: 'Pickup', disabled: true },
        ]}
        value="standard"
        error="Pick one"
        onValueChange={onValueChange}
      />
    );
    const group = tree.root.find((n) => n.props.role === 'radiogroup');
    expect(group.props['aria-label']).toBe('Delivery');
    const inputs = group.findAllByType('input');
    expect(inputs.map((i) => i.props.type)).toEqual([
      'radio',
      'radio',
      'radio',
    ]);
    expect(new Set(inputs.map((i) => i.props.name)).size).toBe(1);
    expect(inputs.map((i) => i.props['data-testid'])).toEqual([
      'delivery-standard',
      'delivery-express',
      'delivery-pickup',
    ]);
    expect(inputs.map((i) => i.props.checked)).toEqual([true, false, false]);
    expect(inputs[2]!.props.disabled).toBe(true);
    const message = tree.root.find(
      (n) => n.props.id === group.props['aria-describedby']
    );
    expect(message.props.children).toBe('Pick one');

    change(inputs[1]!);
    expect(onValueChange).toHaveBeenCalledWith('express', 1);
  });

  it('sets the label font with labelStyle, not the description or message', () => {
    const style = { fontSize: 13, fontStyle: 'italic' } as const;
    const styled = (tree: ReactTestRenderer) =>
      tree.root.findAll(
        (n) => n.type === 'span' && n.props.style?.fontStyle === 'italic'
      );

    const checkbox = render(
      <Checkbox
        checked={false}
        label="I agree"
        error="You must agree"
        labelStyle={style}
      />
    );
    expect(styled(checkbox).map((n) => n.props.children)).toEqual(['I agree']);
    expect(styled(checkbox)[0]!.props.style.fontSize).toBe(13);

    const group = render(
      <RadioGroup
        options={[
          { value: 'a', label: 'A', description: 'First' },
          { value: 'b', label: 'B' },
        ]}
        labelStyle={style}
      />
    );
    expect(styled(group).map((n) => n.props.children)).toEqual(['A', 'B']);
  });

  it('tints the inputs with color, except in the error state', () => {
    const accent = (tree: ReactTestRenderer) =>
      tree.root.findAllByType('input').map((i) => i.props.style.accentColor);
    const options = [
      { value: 'a', label: 'A' },
      { value: 'b', label: 'B' },
    ];

    const checkbox = render(<Checkbox checked color="#2E7D32" />);
    expect(accent(checkbox)).toEqual(['#2E7D32']);
    act(() => checkbox.update(<Checkbox checked color="#2E7D32" error />));
    expect(accent(checkbox)).toEqual(['#B3261E']);

    const group = render(
      <RadioGroup options={options} value="a" color="#2E7D32" />
    );
    expect(accent(group)).toEqual(['#2E7D32', '#2E7D32']);
    act(() =>
      group.update(
        <RadioGroup options={options} value="a" color="#2E7D32" error />
      )
    );
    expect(accent(group)).toEqual(['#B3261E', '#B3261E']);
  });
});

describe('RadioButton (web)', () => {
  const change = (node: ReactTestInstance) => act(() => node.props.onChange());

  it('is an <input type="radio"> inside its <label>, with the description', () => {
    const onSelect = jest.fn();
    const tree = render(
      <RadioButton
        testID="account"
        label="Account"
        description="Not enough funds available."
        selected={false}
        onSelect={onSelect}
      />
    );
    const label = tree.root.findByType('label');
    const input = label.findByType('input');
    expect(input.props.type).toBe('radio');
    expect(input.props['data-testid']).toBe('account');
    expect(input.props.checked).toBe(false);
    expect(input.props.name).toBeUndefined();
    expect(label.props.style.flexDirection).toBe('row');
    const text = label
      .findAllByType('span')
      .map((span) => span.props.children)
      .filter((child) => typeof child === 'string');
    expect(text).toEqual(['Account', 'Not enough funds available.']);

    change(input);
    expect(onSelect).toHaveBeenCalledTimes(1);
    act(() => tree.update(<RadioButton selected onSelect={onSelect} error />));
    change(tree.root.findByType('input'));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(tree.root.findByType('input').props['aria-invalid']).toBe(true);
  });

  it('puts the control at the trailing edge with controlPosition', () => {
    const tree = render(
      <RadioButton label="Newest first" controlPosition="trailing" />
    );
    const label = tree.root.findByType('label');
    expect(label.props.style.flexDirection).toBe('row-reverse');
    expect(label.props.style.justifyContent).toBe('space-between');
  });

  it('shares a name and the value of a RadioButtonGroup', () => {
    const onValueChange = jest.fn();
    const tree = render(
      <RadioButtonGroup
        accessibilityLabel="Payment"
        value="visa"
        onValueChange={onValueChange}
      >
        <RadioButton testID="visa" value="visa" label="Visa" />
        <RadioButton testID="account" value="account" label="Account" />
      </RadioButtonGroup>
    );
    const inputs = tree.root.findAllByType('input');
    expect(inputs.map((i) => i.props.checked)).toEqual([true, false]);
    expect(inputs[0]!.props.name).toBeTruthy();
    expect(inputs[0]!.props.name).toBe(inputs[1]!.props.name);
    change(inputs[1]!);
    expect(onValueChange).toHaveBeenCalledWith('account');
  });

  it('gives a replacement the resolved selected and onSelect', () => {
    const onValueChange = jest.fn();
    const Replacement = jest.fn((_props: { selected?: boolean }) => null);
    render(
      <PlatformComponentsProvider web={{ RadioButton: Replacement }}>
        <RadioButtonGroup value="b" onValueChange={onValueChange}>
          <RadioButton value="a" />
          <RadioButton value="b" />
        </RadioButtonGroup>
      </PlatformComponentsProvider>
    );
    const props = Replacement.mock.calls.map(([p]) => p);
    expect(props.map((p) => p.selected)).toEqual([false, true]);
    act(() => (props[0] as { onSelect: () => void }).onSelect());
    expect(onValueChange).toHaveBeenCalledWith('a');
  });
});

describe('FloatingActionButton (web)', () => {
  it('renders a <button> with the label while extended', () => {
    const onPress = jest.fn();
    const tree = render(
      <FloatingActionButton
        icon="pencil"
        label="Compose"
        onPress={onPress}
        testID="fab"
      />
    );
    const button = tree.root.findByType('button');
    expect(button.props['aria-label']).toBe('Compose');
    expect(button.props['data-testid']).toBe('fab');
    expect(button.props.children).toContain('Compose');
    click(button);
    expect(onPress).toHaveBeenCalledTimes(1);
    // Without onLongPress the browser keeps its context menu
    expect(button.props.onContextMenu).toBeUndefined();

    act(() =>
      tree.update(
        <FloatingActionButton icon="pencil" label="Compose" extended={false} />
      )
    );
    expect(tree.root.findByType('button').props.children).not.toContain(
      'Compose'
    );
  });
});

describe('FloatingActionButton long press (web)', () => {
  it('calls onLongPress on a right click, unless disabled', () => {
    const onLongPress = jest.fn();
    const preventDefault = jest.fn();
    const tree = render(
      <FloatingActionButton icon="pencil" onLongPress={onLongPress} />
    );
    act(() =>
      tree.root.findByType('button').props.onContextMenu({ preventDefault })
    );
    expect(onLongPress).toHaveBeenCalledTimes(1);
    expect(preventDefault).toHaveBeenCalledTimes(1);

    act(() =>
      tree.update(
        <FloatingActionButton
          icon="pencil"
          onLongPress={onLongPress}
          disabled
        />
      )
    );
    expect(tree.root.findByType('button').props.onContextMenu).toBeUndefined();
  });
});

describe('ProgressIndicator (web)', () => {
  // A segment's fill: its `data-progress-fill` is the fill, '' while
  // indeterminate
  const progressViews = (tree: ReactTestRenderer) =>
    tree.root
      .findAll(
        (node) =>
          node.type === 'div' && node.props['data-progress-fill'] !== undefined
      )
      .map((node) => ({
        node,
        value:
          node.props['data-progress-fill'] === ''
            ? undefined
            : Number(node.props['data-progress-fill']),
      }));

  it('renders a track and fill on a labeled progressbar view', () => {
    const tree = render(
      <ProgressIndicator
        testID="upload"
        progress={0.25}
        accessibilityLabel="Uploading"
      />
    );
    const host = tree.root.find(
      (node) =>
        node.props.testID === 'upload' &&
        node.props.accessibilityRole !== undefined
    );
    expect(host.props.accessibilityRole).toBe('progressbar');
    expect(host.props.accessibilityLabel).toBe('Uploading');
    expect(host.props.accessibilityValue).toEqual({
      min: 0,
      max: 100,
      now: 25,
    });
    const bars = progressViews(tree);
    expect(bars).toHaveLength(1);
    expect(bars[0]!.value).toBe(0.25);
    expect(bars[0]!.node.props.style.width).toBe('25%');

    // Indeterminate: a fill without a value
    act(() => tree.update(<ProgressIndicator />));
    expect(progressViews(tree)[0]!.value).toBeUndefined();
  });

  it('fills one segment per step', () => {
    const tree = render(<ProgressIndicator progress={0.5} segments={4} />);
    expect(progressViews(tree).map((bar) => bar.value)).toEqual([1, 1, 0, 0]);
  });

  // Chrome draws a styled <progress> fill green from its own stylesheet,
  // whatever the color: the fill must be an element we color
  it('colors the fill and the track itself', () => {
    const tree = render(
      <ProgressIndicator progress={0.5} color="#ff5500" trackColor="#eeeeee" />
    );
    expect(tree.root.findAll((node) => node.type === 'progress')).toHaveLength(
      0
    );
    const [bar] = progressViews(tree);
    expect(bar!.node.props.style.backgroundColor).toBe('#ff5500');
    const segment = tree.root.find(
      (node) =>
        node.type === 'div' && node.props['data-progress-segment'] !== undefined
    );
    expect(segment.props.style.backgroundColor).toBe('#eeeeee');
  });

  it("keeps the theme's track when only the bar color is set", () => {
    // As on Android, where Material keeps the theme's track color: an app
    // that wants a matching track passes trackColor
    const tree = render(<ProgressIndicator progress={0.5} color="#ff5500" />);
    const segment = tree.root.find(
      (node) =>
        node.type === 'div' && node.props['data-progress-segment'] !== undefined
    );
    expect(segment.props.style.backgroundColor).toBe(
      'color-mix(in srgb, #6750A4 24%, Canvas)'
    );
  });

  it('draws a ring for the circular and loading variants', () => {
    const tree = render(
      <ProgressIndicator variant="circular" progress={0.5} color="#ff0000" />
    );
    expect(progressViews(tree)).toHaveLength(0);
    const ring = tree.root.find(
      (node) => node.type === 'div' && node.props['aria-hidden']
    );
    expect(ring.props.style.background).toContain('#ff0000 180deg');
    act(() => tree.update(<ProgressIndicator variant="loading" />));
    expect(
      tree.root.find((node) => node.type === 'div' && node.props['aria-hidden'])
        .props.style.background
    ).toContain('270deg');
  });
});

describe('NavigationRail (web)', () => {
  it('selects and reselects destinations, with the header above', () => {
    const onSelect = jest.fn();
    const onReselect = jest.fn();
    const tree = render(
      <NavigationRail
        header={<button type="button">Compose</button>}
        items={[
          { label: 'Home', value: 'home', testID: 'rail-home' },
          { label: 'Inbox', value: 'inbox', badge: 2 },
        ]}
        selectedValue="home"
        onSelect={onSelect}
        onReselect={onReselect}
        labelVisibility="selected"
      />
    );
    const [compose, home, inbox] = tree.root.findAllByType('button');
    expect(compose!.props.children).toBe('Compose');
    expect(home!.props.role).toBe('tab');
    expect(home!.props['aria-selected']).toBe(true);
    expect(home!.props['data-testid']).toBe('rail-home');
    // Only the selected destination is labeled
    expect(inbox!.props.children).toContain(null);

    click(inbox!);
    expect(onSelect).toHaveBeenCalledWith('inbox', 1);
    click(home!);
    expect(onReselect).toHaveBeenCalledWith('home', 0);
  });
});

describe('TabBar (web)', () => {
  it('selects and reselects tabs on click', () => {
    const onSelect = jest.fn();
    const onReselect = jest.fn();
    const tree = render(
      <TabBar
        items={[
          { label: 'Home', value: 'home', testID: 'tab-home' },
          { label: 'Inbox', value: 'inbox', badge: 2 },
        ]}
        selectedValue="home"
        onSelect={onSelect}
        onReselect={onReselect}
      />
    );
    const [home, inbox] = tree.root.findAllByType('button');
    expect(home!.props.role).toBe('tab');
    expect(home!.props['aria-selected']).toBe(true);
    expect(home!.props['data-testid']).toBe('tab-home');
    expect(inbox!.props['aria-selected']).toBe(false);

    click(inbox!);
    expect(onSelect).toHaveBeenCalledWith('inbox', 1);
    click(home!);
    expect(onReselect).toHaveBeenCalledWith('home', 0);
  });
});

describe('SegmentedControl (web)', () => {
  it('selects a segment on click', () => {
    const onSelect = jest.fn();
    const tree = render(
      <SegmentedControl
        segments={[
          { label: 'One', value: '1' },
          { label: 'Two', value: '2', badge: 3 },
        ]}
        selectedValue="1"
        onSelect={onSelect}
      />
    );
    const [one, two] = tree.root.findAllByType('button');
    expect(one!.props['aria-checked']).toBe(true);
    expect(two!.props['aria-checked']).toBe(false);
    expect(tree.root.findByType('span').props.children).toBe(3);

    click(one!);
    expect(onSelect).not.toHaveBeenCalled();
    click(two!);
    expect(onSelect).toHaveBeenCalledWith('2', 1);
  });
});

describe('DatePicker (web)', () => {
  const date = new Date(2026, 8, 23, 14, 30);

  it('maps modes onto input types and values', () => {
    expect(inputTypeForMode(undefined)).toBe('date');
    expect(inputTypeForMode('time')).toBe('time');
    expect(inputTypeForMode('dateAndTime')).toBe('datetime-local');
    expect(formatInputValue(date, 'date')).toBe('2026-09-23');
    expect(formatInputValue(date, 'time')).toBe('14:30');
    expect(formatInputValue(date, 'datetime-local')).toBe('2026-09-23T14:30');
    expect(formatInputValue(null, 'date')).toBe('');
  });

  it('keeps the parts an input does not show', () => {
    expect(parseInputValue('2026-10-01', 'date', date)).toEqual(
      new Date(2026, 9, 1, 14, 30)
    );
    expect(parseInputValue('09:05', 'time', date)).toEqual(
      new Date(2026, 8, 23, 9, 5)
    );
    expect(parseInputValue('2026-10-01T08:00', 'datetime-local', null)).toEqual(
      new Date(2026, 9, 1, 8, 0)
    );
    expect(parseInputValue('', 'date', date)).toBeNull();
  });

  it('embedded: reports changes as confirmed', () => {
    const onConfirm = jest.fn();
    const tree = render(
      <DatePicker
        presentation="embedded"
        date={date}
        minDate={new Date(2026, 0, 1)}
        onConfirm={onConfirm}
      />
    );
    const input = tree.root.findByType('input');
    expect(input.props.type).toBe('date');
    expect(input.props.value).toBe('2026-09-23');
    expect(input.props.min).toBe('2026-01-01');

    act(() => input.props.onChange({ target: { value: '2026-09-24' } }));
    expect(onConfirm).toHaveBeenCalledWith(
      new Date(2026, 8, 24, 14, 30),
      true,
      0
    );
  });

  it('modal: opens a dialog while visible, with Cancel and Done', () => {
    const onConfirm = jest.fn();
    const onClosed = jest.fn();
    const tree = render(
      <DatePicker
        date={date}
        visible={false}
        onConfirm={onConfirm}
        onClosed={onClosed}
      />
    );
    expect(tree.root.findAllByType('dialog')).toHaveLength(0);

    act(() =>
      tree.update(
        <DatePicker
          date={date}
          visible
          onConfirm={onConfirm}
          onClosed={onClosed}
        />
      )
    );
    const input = tree.root.findByType('input');
    act(() => input.props.onChange({ target: { value: '2026-12-25' } }));
    const picked = new Date(2026, 11, 25, 14, 30);
    expect(onConfirm).toHaveBeenLastCalledWith(picked, false, 0);

    const [cancel, done] = tree.root.findAllByType('button');
    click(done!);
    expect(onConfirm).toHaveBeenLastCalledWith(picked, true, 0);

    click(cancel!);
    expect(onClosed).toHaveBeenCalledTimes(1);

    act(() => tree.root.findByType('dialog').props.onClose());
    expect(onClosed).toHaveBeenCalledTimes(2);
  });

  it('yearAndMonth: a month input that gives the first of the month', () => {
    expect(inputTypeForMode('yearAndMonth')).toBe('month');
    expect(formatInputValue(date, 'month')).toBe('2026-09');
    expect(parseInputValue('2027-02', 'month', date)).toEqual(
      new Date(2027, 1, 1, 14, 30)
    );
    expect(parseInputValue('2027-02-01', 'month', date)).toBeNull();
  });

  it('DateRangePicker: start and end inputs, Done reports the range', () => {
    const onConfirm = jest.fn();
    const onClosed = jest.fn();
    const tree = render(
      <DateRangePicker
        visible
        startDate={new Date(2026, 8, 24, 9, 0)}
        endDate={null}
        onConfirm={onConfirm}
        onClosed={onClosed}
      />
    );
    const [startInput, endInput] = tree.root.findAllByType('input');
    expect(startInput!.props.value).toBe('2026-09-24');
    expect(endInput!.props.min).toBe('2026-09-24');
    const done = () => tree.root.findAllByType('button')[1]!;
    // No end yet
    expect(done().props.disabled).toBe(true);

    act(() => endInput!.props.onChange({ target: { value: '2026-09-28' } }));
    click(done());
    expect(onConfirm).toHaveBeenCalledWith({
      startDate: new Date(2026, 8, 24),
      endDate: new Date(2026, 8, 28),
    });
    expect(onClosed).toHaveBeenCalledTimes(1);
  });

  it('countDownTimer: reports the time input as durationSeconds', () => {
    const onConfirm = jest.fn();
    const tree = render(
      <DatePicker
        presentation="embedded"
        mode="countDownTimer"
        date={date}
        onConfirm={onConfirm}
      />
    );
    const input = tree.root.findByType('input');
    expect(input.props.type).toBe('time');
    act(() => input.props.onChange({ target: { value: '01:30' } }));
    expect(onConfirm).toHaveBeenCalledWith(
      new Date(2026, 8, 23, 1, 30),
      true,
      5400
    );
  });
});

describe('SelectionMenu (web)', () => {
  const options = [
    { label: 'Red', data: 'r' },
    { label: 'Green', data: 'g' },
  ];

  it('embedded: renders a <select> with a placeholder', () => {
    const onSelect = jest.fn();
    const tree = render(
      <SelectionMenu
        presentation="embedded"
        options={options}
        selected={null}
        placeholder="Color"
        onSelect={onSelect}
      />
    );
    const select = tree.root.findByType('select');
    expect(select.props.value).toBe('');
    expect(
      tree.root.findAllByType('option').map((o) => o.props.children)
    ).toEqual(['Color', 'Red', 'Green']);

    act(() => select.props.onChange({ target: { value: 'g' } }));
    expect(onSelect).toHaveBeenCalledWith('g', 'Green', 1);
  });

  it('embedded: the testID is on the <select>, modal: on the view', () => {
    // Host elements carrying the testID
    const hostsWithTestID = (tree: ReactTestRenderer) =>
      tree.root.findAll(
        (node) => typeof node.type === 'string' && node.props.testID === 'color'
      );
    const embedded = render(
      <SelectionMenu
        testID="color"
        presentation="embedded"
        options={options}
        selected="r"
      />
    );
    expect(embedded.root.findByType('select').props['data-testid']).toBe(
      'color'
    );
    expect(hostsWithTestID(embedded)).toHaveLength(0);

    const modal = render(
      <SelectionMenu testID="color" options={options} selected="r" />
    );
    expect(modal.root.findAllByType('select')).toHaveLength(0);
    expect(hostsWithTestID(modal)).toHaveLength(1);
  });

  it('embedded: the label above, the supporting or error line below', () => {
    const tree = render(
      <SelectionMenu
        testID="color"
        presentation="embedded"
        label="Color"
        supportingText="Pick one"
        supportingTextTestID="color-line"
        containerColor="white"
        options={options}
        selected={null}
      />
    );
    const select = () => tree.root.findByType('select');
    const line = () => tree.root.findByProps({ testID: 'color-line' });
    const texts = () =>
      tree.root.findAllByType(Text).map((node) => node.props.children);
    expect(texts()).toContain('Color');
    expect(select().props['aria-label']).toBe('Color');
    expect(select().props['aria-invalid']).toBeUndefined();
    expect(select().props.style.backgroundColor).toBe('white');
    expect(line().props.children).toBe('Pick one');
    // The line describes the select
    expect(select().props['aria-describedby']).toBe(line().props.nativeID);

    act(() =>
      tree.update(
        <SelectionMenu
          testID="color"
          presentation="embedded"
          label="Color"
          supportingText="Pick one"
          supportingTextTestID="color-line"
          error="Pick a color"
          options={options}
          selected={null}
        />
      )
    );
    expect(line().props.children).toBe('Pick a color');
    expect(select().props['aria-invalid']).toBe(true);

    // Defaults: no label or line, as before
    const plain = render(
      <SelectionMenu presentation="embedded" options={options} selected="r" />
    );
    expect(plain.root.findAllByType(Text)).toHaveLength(0);
  });

  it('modal: lists the options in a dialog while visible', () => {
    const onSelect = jest.fn();
    const onRequestClose = jest.fn();
    const tree = render(
      <SelectionMenu
        options={options}
        selected="r"
        visible
        onSelect={onSelect}
        onRequestClose={onRequestClose}
      />
    );
    const items = tree.root.findAllByProps({ role: 'option' });
    expect(items.map((i) => i.props['aria-selected'])).toEqual([true, false]);

    click(items[1]!);
    expect(onSelect).toHaveBeenCalledWith('g', 'Green', 1);

    act(() => tree.root.findByType('dialog').props.onClose());
    expect(onRequestClose).toHaveBeenCalledTimes(1);
  });
});

describe('TextField (web)', () => {
  it('reports edits, shows supporting text and the counter', () => {
    const onChangeText = jest.fn();
    const tree = render(
      <TextField
        label="Name"
        supportingText="Your full name"
        showCharacterCount
        maxLength={20}
        defaultValue="Ada"
        onChangeText={onChangeText}
      />
    );
    const input = tree.root.findByType(TextInput);
    expect(input.props.value).toBe('Ada');
    expect(input.props.accessibilityLabel).toBe('Name');

    act(() => input.props.onChangeText('Ada L'));
    expect(onChangeText).toHaveBeenCalledWith('Ada L');
    expect(tree.root.findByType(TextInput).props.value).toBe('Ada L');

    const text = JSON.stringify(tree.toJSON());
    expect(text).toContain('Your full name');
    expect(text).toContain('5 / 20');
  });

  it('shows an error in place of the supporting text', () => {
    const tree = render(
      <TextField supportingText="Help" error="Required" value="" />
    );
    const text = JSON.stringify(tree.toJSON());
    expect(text).toContain('Required');
    expect(text).not.toContain('Help');
    expect(tree.root.findByType(TextInput).props['aria-invalid']).toBe(true);
  });

  it('puts the testID on the line below and can reserve it', () => {
    const tree = render(
      <TextField error="Required" supportingTextTestID="name.error" value="" />
    );
    expect(tree.root.findByProps({ testID: 'name.error' }).props.children).toBe(
      'Required'
    );
    act(() =>
      tree.update(<TextField supportingTextTestID="name.error" value="" />)
    );
    expect(tree.root.findAllByProps({ testID: 'name.error' })).toHaveLength(0);
    act(() =>
      tree.update(
        <TextField
          supportingTextTestID="name.error"
          reserveSupportingText
          value=""
        />
      )
    );
    expect(tree.root.findByProps({ testID: 'name.error' }).props.children).toBe(
      ''
    );
    act(() => tree.unmount());
  });

  it('clears through the clear button and the ref', () => {
    const onChangeText = jest.fn();
    const ref = createRef<TextFieldRef>();
    const tree = render(
      <TextField
        ref={ref}
        value="abc"
        clearButtonMode="always"
        onChangeText={onChangeText}
      />
    );
    click(tree.root.findByProps({ 'aria-label': 'Clear text' }));
    expect(onChangeText).toHaveBeenLastCalledWith('');

    onChangeText.mockClear();
    act(() => ref.current!.clear());
    expect(onChangeText).toHaveBeenCalledWith('');
  });

  it('maps submitBehavior onto the web TextInput', () => {
    const onSubmitEditing = jest.fn();
    let tree = render(<TextField onSubmitEditing={onSubmitEditing} />);
    let input = tree.root.findByType(TextInput);
    expect(input.props.submitBehavior).toBe('blurAndSubmit');
    expect(input.props.blurOnSubmit).toBe(true);

    tree = render(<TextField submitBehavior="submit" />);
    expect(tree.root.findByType(TextInput).props.blurOnSubmit).toBe(false);

    // A multi-line field that submits on Enter keeps Shift+Enter for newlines
    tree = render(
      <TextField
        multiline
        value="hi"
        submitBehavior="submit"
        onSubmitEditing={onSubmitEditing}
      />
    );
    input = tree.root.findByType(TextInput);
    const preventDefault = jest.fn();
    act(() =>
      input.props.onKeyPress({
        nativeEvent: { key: 'Enter', shiftKey: true },
        preventDefault,
      })
    );
    expect(onSubmitEditing).not.toHaveBeenCalled();
    act(() =>
      input.props.onKeyPress({ nativeEvent: { key: 'Enter' }, preventDefault })
    );
    expect(preventDefault).toHaveBeenCalledTimes(1);
    expect(onSubmitEditing.mock.calls[0][0].nativeEvent.text).toBe('hi');
  });

  it('toggles password visibility', () => {
    const tree = render(<TextField secureTextEntry passwordToggle />);
    expect(tree.root.findByType(TextInput).props.secureTextEntry).toBe(true);
    click(tree.root.findByProps({ 'aria-label': 'Show password' }));
    expect(tree.root.findByType(TextInput).props.secureTextEntry).toBe(false);
  });
});

describe('translatable labels (web)', () => {
  it('TextField: the password toggle and clear button take the app labels', () => {
    const tree = render(
      <TextField
        value="secret"
        secureTextEntry
        passwordToggle
        clearButtonMode="always"
        showPasswordAccessibilityLabel="Afficher le mot de passe"
        hidePasswordAccessibilityLabel="Masquer le mot de passe"
        web={{ clearButtonAccessibilityLabel: 'Effacer' }}
      />
    );
    tree.root.findByProps({ 'aria-label': 'Effacer' });
    const toggle = tree.root.findByProps({
      'aria-label': 'Afficher le mot de passe',
    });
    // An eye, not an English word, on screen
    expect(toggle.findAllByType('svg')).toHaveLength(1);
    expect(
      tree.root.findAll(
        (node) =>
          typeof node.props.children === 'string' &&
          /^(Show|Hide)$/.test(node.props.children)
      )
    ).toHaveLength(0);
    click(toggle);
    expect(tree.root.findByType(TextInput).props.secureTextEntry).toBe(false);
    click(tree.root.findByProps({ 'aria-label': 'Masquer le mot de passe' }));
    expect(tree.root.findByType(TextInput).props.secureTextEntry).toBe(true);
  });

  it('TextField: English defaults', () => {
    const tree = render(
      <TextField
        secureTextEntry
        passwordToggle
        clearButtonMode="always"
        value="x"
      />
    );
    tree.root.findByProps({ 'aria-label': 'Clear text' });
    click(tree.root.findByProps({ 'aria-label': 'Show password' }));
    tree.root.findByProps({ 'aria-label': 'Hide password' });
  });

  it('DatePicker: the input, dialog and buttons take the app labels', () => {
    const date = new Date(2026, 8, 23, 14, 30);
    const tree = render(
      <DatePicker
        date={date}
        visible
        web={{
          accessibilityLabel: 'Fecha',
          cancelTitle: 'Cancelar',
          doneTitle: 'Listo',
        }}
      />
    );
    expect(tree.root.findByType('dialog').props['aria-label']).toBe('Fecha');
    expect(tree.root.findByType('input').props['aria-label']).toBe('Fecha');
    const [cancel, done] = tree.root.findAllByType('button');
    expect(cancel!.props.children).toBe('Cancelar');
    expect(done!.props.children).toBe('Listo');

    act(() => tree.update(<DatePicker date={date} visible mode="time" />));
    expect(tree.root.findByType('input').props['aria-label']).toBe('Time');
    expect(
      tree.root.findAllByType('button').map((b) => b.props.children)
    ).toEqual(['Cancel', 'Done']);
  });

  it('DateRangePicker: the dialog, inputs and buttons take the app labels', () => {
    const tree = render(
      <DateRangePicker
        visible
        web={{
          accessibilityLabel: 'Période',
          startDateAccessibilityLabel: 'Début',
          endDateAccessibilityLabel: 'Fin',
          cancelTitle: 'Annuler',
          doneTitle: 'OK',
        }}
      />
    );
    expect(tree.root.findByType('dialog').props['aria-label']).toBe('Période');
    expect(
      tree.root.findAllByType('input').map((i) => i.props['aria-label'])
    ).toEqual(['Début', 'Fin']);
    expect(
      tree.root.findAllByType('button').map((b) => b.props.children)
    ).toEqual(['Annuler', 'OK']);
  });

  it('Dialog: accessibilityLabel names the dialog', () => {
    const actions = [{ id: 'ok', title: 'OK' }];
    let tree = render(
      <Dialog visible accessibilityLabel="Bestätigen" actions={actions} />
    );
    expect(tree.root.findByType('dialog').props['aria-label']).toBe(
      'Bestätigen'
    );
    act(() => tree.unmount());
    tree = render(<Dialog visible title="Delete?" actions={actions} />);
    expect(tree.root.findByType('dialog').props['aria-label']).toBe('Delete?');
    act(() => tree.unmount());
  });
});

describe('SearchField (web)', () => {
  const MIC: PlatformIcon = {
    ios: { type: 'sfSymbol', name: 'mic' },
    android: { type: 'drawable', name: 'mic' },
    web: { type: 'image', source: { uri: 'https://example.com/mic.png' } },
  };

  it('is a search input with a leading glass that reports edits', () => {
    const onChangeText = jest.fn();
    const onChange = jest.fn();
    const tree = render(
      <SearchField
        testID="search"
        placeholder="Search"
        defaultValue="te"
        accessibilityLabel="Search transactions"
        onChangeText={onChangeText}
        onChange={onChange}
      />
    );
    const input = tree.root.findByType(TextInput);
    // react-native-web renders these as <input type="search" enterkeyhint="search">
    expect(input.props.keyboardType).toBe('web-search');
    expect(input.props.returnKeyType).toBe('search');
    expect(input.props.testID).toBe('search');
    expect(input.props.placeholder).toBe('Search');
    expect(input.props.accessibilityLabel).toBe('Search transactions');
    expect(input.props.value).toBe('te');
    expect(tree.root.findAllByType('svg')).toHaveLength(1);

    act(() => input.props.onChangeText('tea'));
    expect(onChangeText).toHaveBeenCalledWith('tea');
    expect(onChange.mock.calls[0][0].nativeEvent).toEqual({
      text: 'tea',
      eventCount: 1,
    });
    expect(tree.root.findByType(TextInput).props.value).toBe('tea');
  });

  it('submits, and blurs unless submitBehavior is submit', () => {
    const onSubmitEditing = jest.fn();
    let tree = render(
      <SearchField value="tea" onSubmitEditing={onSubmitEditing} />
    );
    let input = tree.root.findByType(TextInput);
    expect(input.props.blurOnSubmit).toBe(true);
    act(() => input.props.onSubmitEditing());
    expect(onSubmitEditing.mock.calls[0][0].nativeEvent.text).toBe('tea');

    tree = render(<SearchField submitBehavior="submit" />);
    input = tree.root.findByType(TextInput);
    expect(input.props.blurOnSubmit).toBe(false);
    expect(input.props.submitBehavior).toBe('submit');
  });

  it('shows the trailing action only while empty and clears through the ref', () => {
    const onTrailingIconPress = jest.fn();
    const onChangeText = jest.fn();
    const ref = createRef<SearchFieldRef>();
    const tree = render(
      <SearchField
        ref={ref}
        defaultValue=""
        trailingIcon={MIC}
        trailingIconTestID="search-mic"
        trailingIconAccessibilityLabel="Dictate"
        onTrailingIconPress={onTrailingIconPress}
        onChangeText={onChangeText}
      />
    );
    const mic = tree.root.find(
      (node) =>
        typeof node.type !== 'string' && node.props.testID === 'search-mic'
    );
    expect(mic.props.accessibilityLabel).toBe('Dictate');
    act(() => mic.props.onPress());
    expect(onTrailingIconPress).toHaveBeenCalledTimes(1);

    act(() => tree.root.findByType(TextInput).props.onChangeText('tea'));
    expect(
      tree.root.findAll((node) => node.props.testID === 'search-mic')
    ).toHaveLength(0);

    act(() => ref.current?.clear());
    expect(onChangeText).toHaveBeenLastCalledWith('');
    expect(tree.root.findByType(TextInput).props.value).toBe('');
  });

  it('is read-only with editable false', () => {
    const tree = render(<SearchField editable={false} />);
    const input = tree.root.findByType(TextInput);
    expect(input.props.editable).toBe(false);
    expect(input.props['aria-disabled']).toBe(true);
  });
});

describe('ActionSheet (web)', () => {
  const actions = [
    { id: 'library', title: 'Photo Library', testID: 'source-library' },
    { id: 'camera', title: 'Take Photo', attributes: { disabled: true } },
    { id: 'secret', title: 'Secret', attributes: { hidden: true } },
    { id: 'remove', title: 'Remove', attributes: { destructive: true } },
  ];

  it('renders only its children while hidden', () => {
    const tree = render(
      <ActionSheet visible={false} actions={actions}>
        <Button label="Add" />
      </ActionSheet>
    );
    expect(tree.root.findAllByType('dialog')).toHaveLength(0);
    expect(tree.root.findByType('button').props['aria-label']).toBe('Add');
  });

  it('lists the actions in a dialog and reports picks and cancels', () => {
    const onSelect = jest.fn();
    const onCancel = jest.fn();
    const tree = render(
      <ActionSheet
        visible
        title="Add a file"
        message="Choose a source"
        actions={actions}
        cancelTitle="Not now"
        cancelTestID="source-cancel"
        onSelect={onSelect}
        onCancel={onCancel}
      />
    );
    const dialog = tree.root.findByType('dialog');
    expect(dialog.props['aria-label']).toBe('Add a file');
    const buttons = tree.root.findAllByType('button');
    expect(buttons.map((b) => b.props['data-testid'])).toEqual([
      'source-library',
      undefined,
      undefined,
      'source-cancel',
    ]);
    expect(buttons[1]!.props.disabled).toBe(true);
    expect(buttons[2]!.props.style.color).toBe('#B3261E');
    expect(buttons[3]!.props.children).toBe('Not now');

    click(buttons[0]!);
    click(buttons[1]!);
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith('library');

    click(buttons[3]!);
    act(() => dialog.props.onClose());
    expect(onCancel).toHaveBeenCalledTimes(2);
  });
});

describe('Dialog (web)', () => {
  const actions = [
    { id: 'cancel', title: 'Cancel', role: 'cancel' as const, testID: 'c' },
    { id: 'later', title: 'Later', disabled: true },
    { id: 'secret', title: 'Secret', hidden: true },
    {
      id: 'delete',
      title: 'Delete',
      role: 'destructive' as const,
      preferred: true,
      testID: 'd',
    },
  ];

  it('renders nothing while hidden', () => {
    const tree = render(<Dialog visible={false} actions={actions} />);
    expect(tree.toJSON()).toBeNull();
  });

  it('shows an alertdialog and reports picks, cancels, show and dismiss', () => {
    const onSelect = jest.fn();
    const onCancel = jest.fn();
    const onShow = jest.fn();
    const onDismiss = jest.fn();
    const dialog = (visible: boolean) => (
      <Dialog
        visible={visible}
        title="Delete?"
        message="It can't be undone."
        actions={actions}
        onSelect={onSelect}
        onCancel={onCancel}
        onShow={onShow}
        onDismiss={onDismiss}
      />
    );
    const tree = render(dialog(true));
    const element = tree.root.findByType('dialog');
    expect(element.props.role).toBe('alertdialog');
    expect(element.props['aria-label']).toBe('Delete?');
    expect(element.props['aria-describedby']).toBe(
      tree.root.findByType('p').props.id
    );
    expect(onShow).toHaveBeenCalledTimes(1);

    const buttons = tree.root.findAllByType('button');
    expect(buttons.map((b) => b.props['data-testid'])).toEqual([
      'c',
      undefined,
      'd',
    ]);
    expect(buttons[1]!.props.disabled).toBe(true);
    expect(buttons[2]!.props.style.color).toBe('#B3261E');
    expect(buttons[2]!.props.autoFocus).toBe(true);

    click(buttons[2]!);
    click(buttons[1]!);
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(onSelect).toHaveBeenCalledWith('delete');
    click(buttons[0]!);
    act(() => element.props.onClose());
    expect(onCancel).toHaveBeenCalledTimes(2);

    act(() => tree.update(dialog(false)));
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(tree.toJSON()).toBeNull();
  });

  it('keeps a dialog that is not dismissable open on Escape and outside clicks', () => {
    const onCancel = jest.fn();
    const tree = render(
      <Dialog
        visible
        dismissable={false}
        actions={actions}
        onCancel={onCancel}
      />
    );
    const element = tree.root.findByType('dialog');
    const preventDefault = jest.fn();
    act(() => element.props.onCancel({ preventDefault }));
    expect(preventDefault).toHaveBeenCalled();
    act(() =>
      element.props.onClick({ target: element, currentTarget: element })
    );
    expect(onCancel).not.toHaveBeenCalled();
    act(() => tree.unmount());
  });

  it('applies every change while open, without a warning', () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const onShow = jest.fn();
    const tree = render(
      <Dialog visible title="Checking…" actions={actions} onShow={onShow} />
    );
    act(() =>
      tree.update(
        <Dialog
          visible
          title="Checking…"
          message="Ready."
          actions={[{ id: 'install', title: 'Install', testID: 'i' }]}
          onShow={onShow}
        />
      )
    );
    expect(tree.root.findByType('p').props.children).toBe('Ready.');
    expect(
      tree.root.findAllByType('button').map((b) => b.props['data-testid'])
    ).toEqual(['i']);
    expect(onShow).toHaveBeenCalledTimes(1);
    expect(warn).not.toHaveBeenCalled();
    act(() => tree.unmount());
    warn.mockRestore();
  });

  it('reports busy for a second dialog while one is open', () => {
    const onPresentFailed = jest.fn();
    const onShow = jest.fn();
    const tree = render(
      <>
        <Dialog visible title="First" actions={actions} />
        <Dialog
          visible
          title="Second"
          actions={actions}
          onShow={onShow}
          onPresentFailed={onPresentFailed}
        />
      </>
    );
    expect(onPresentFailed).toHaveBeenCalledWith('busy');
    expect(onShow).not.toHaveBeenCalled();
    expect(tree.root.findAllByType('dialog')).toHaveLength(1);
    act(() => tree.unmount());

    // Once the first has gone, a dialog shows again
    const again = render(
      <Dialog visible title="Third" actions={actions} onShow={onShow} />
    );
    expect(onShow).toHaveBeenCalledTimes(1);
    act(() => again.unmount());
  });
});

describe('ContextMenu (web)', () => {
  it('renders its children and warns once', () => {
    resetWarnings();
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const tree = render(
      <ContextMenu actions={[{ id: 'a', title: 'A' }]}>
        <Button label="Inside" />
      </ContextMenu>
    );
    render(
      <ContextMenu actions={[]}>
        <Button label="Second" />
      </ContextMenu>
    );

    expect(tree.root.findByType('button').props['aria-label']).toBe('Inside');
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});

describe('LiquidGlass (web)', () => {
  const host = (tree: ReactTestRenderer, testID: string) =>
    tree.root.find(
      (node) => typeof node.type === 'string' && node.props.testID === testID
    );
  const radiusOf = (tree: ReactTestRenderer) =>
    StyleSheet.flatten(host(tree, 'glass').props.style)?.borderRadius;

  it('rounds a capsule fully and uses the radius otherwise', () => {
    expect(
      radiusOf(render(<LiquidGlass testID="glass" cornerStyle="capsule" />))
    ).toBe(9999);
    expect(
      radiusOf(
        render(
          <LiquidGlass
            testID="glass"
            cornerStyle="concentric"
            cornerRadius={8}
          />
        )
      )
    ).toBe(8);
    expect(
      radiusOf(render(<LiquidGlass testID="glass" cornerStyle={20} />))
    ).toBe(20);
  });

  it('renders the container as a plain view around its children', () => {
    const tree = render(
      <LiquidGlassContainer spacing={16} testID="group">
        <LiquidGlass testID="glass" />
      </LiquidGlassContainer>
    );
    const group = host(tree, 'group');
    expect(group.props.spacing).toBeUndefined();
    expect(host(tree, 'glass')).toBeDefined();
  });
});

describe('fonts (web)', () => {
  it("uses react-native-web's System stack, as its Text does", () => {
    expect(SYSTEM_FONT).toBe(
      '-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif'
    );
    expect(cssFontFamily(undefined)).toBe(SYSTEM_FONT);
    expect(cssFontFamily('')).toBe(SYSTEM_FONT);
    expect(cssFontFamily('System')).toBe(SYSTEM_FONT);
  });

  it('ends a family without a generic one in sans-serif, not the serif default', () => {
    expect(cssFontFamily('Georgia')).toBe('"Georgia",sans-serif');
    expect(cssFontFamily('Open Sans')).toBe('"Open Sans",sans-serif');
    expect(cssFontFamily('Inter, Helvetica')).toBe(
      '"Inter","Helvetica",sans-serif'
    );
    expect(cssFontFamily('Georgia, serif')).toBe('"Georgia",serif');
    expect(cssFontFamily('"Fira Code", monospace')).toBe(
      '"Fira Code",monospace'
    );
    expect(cssFontFamily('monospace')).toBe('monospace,monospace');
    expect(cssFontFamily('Inter, System')).toBe(`"Inter",${SYSTEM_FONT}`);
  });

  it('cssFont sets only the fields a labelStyle has', () => {
    expect(cssFont(undefined)).toEqual({});
    expect(cssFont({ fontSize: 13 })).toEqual({ fontSize: 13 });
    expect(
      cssFont({
        fontFamily: 'Georgia',
        fontWeight: '600',
        fontStyle: 'italic',
      })
    ).toEqual({
      fontFamily: '"Georgia",sans-serif',
      fontWeight: '600',
      fontStyle: 'italic',
    });
  });

  it('draws the DOM text in the system stack, not the page font', () => {
    const fontOf = (node: ReactTestInstance) => node.props.style.fontFamily;

    const checkbox = render(<Checkbox checked={false} label="I agree" />);
    expect(fontOf(checkbox.root.findByType('label'))).toBe(SYSTEM_FONT);

    const toggle = render(<Switch label="Wi-Fi" />);
    expect(fontOf(toggle.root.findByType('label'))).toBe(SYSTEM_FONT);

    const button = render(<Button label="Save" />);
    expect(fontOf(button.root.findByType('button'))).toBe(SYSTEM_FONT);

    // A labelStyle without a family keeps the stack
    const sized = render(<Button label="Save" labelStyle={{ fontSize: 13 }} />);
    expect(fontOf(sized.root.findByType('button'))).toBe(SYSTEM_FONT);
    const family = render(
      <Button label="Save" labelStyle={{ fontFamily: 'Inter' }} />
    );
    expect(fontOf(family.root.findByType('button'))).toBe('"Inter",sans-serif');
  });
});

describe('webFontFamily (web)', () => {
  const fontOf = (node: ReactTestInstance) => node.props.style.fontFamily;
  const SEGOE = '"Segoe UI",sans-serif';
  const actions = [{ id: 'ok', title: 'OK', testID: 'ok' }];

  it("sets the font of every adapter's DOM text", () => {
    const tree = render(
      <PlatformComponentsProvider webFontFamily="Segoe UI">
        <Checkbox checked={false} label="I agree" error="Required" />
        <Switch label="Wi-Fi" />
        <Button label="Save" />
        <Chip label="Ada" onClose={() => {}} />
        <SegmentedControl
          segments={[{ label: 'Day', value: 'day' }]}
          selectedValue="day"
        />
        <Dialog visible title="Delete?" actions={actions} />
      </PlatformComponentsProvider>
    );
    expect(fontOf(tree.root.findAllByType('label')[0]!)).toBe(SEGOE);
    expect(fontOf(tree.root.findAllByType('label')[1]!)).toBe(SEGOE);
    const error = tree.root.find((n) => n.props.children === 'Required');
    expect(fontOf(error)).toBe(SEGOE);
    for (const button of tree.root.findAllByType('button')) {
      expect(fontOf(button)).toBe(SEGOE);
    }
    expect(fontOf(tree.root.findByType('dialog'))).toBe(SEGOE);
    // One Dialog at a time: close it for the next test
    act(() => tree.unmount());
  });

  it('a labelStyle fontFamily still wins', () => {
    const tree = render(
      <PlatformComponentsProvider webFontFamily="Segoe UI">
        <Checkbox
          checked={false}
          label="I agree"
          labelStyle={{ fontFamily: 'Georgia' }}
        />
        <Chip label="Ada" labelStyle={{ fontFamily: 'Georgia' }} />
      </PlatformComponentsProvider>
    );
    const georgia = tree.root.findAll(
      (n) =>
        typeof n.type === 'string' &&
        n.props.style?.fontFamily === '"Georgia",sans-serif'
    );
    expect(georgia.map((n) => n.props.children)).toEqual(['I agree', 'Ada']);
  });

  it('a nested provider inherits the family unless it sets its own', () => {
    const checkbox = (testID: string) => (
      <Checkbox testID={testID} checked={false} label={testID} />
    );
    const tree = render(
      <PlatformComponentsProvider webFontFamily="Segoe UI">
        <PlatformComponentsProvider web={{}}>
          {checkbox('inherited')}
        </PlatformComponentsProvider>
        <PlatformComponentsProvider webFontFamily="Inter, Arial">
          {checkbox('own')}
        </PlatformComponentsProvider>
      </PlatformComponentsProvider>
    );
    const [inherited, own] = tree.root.findAllByType('label');
    expect(fontOf(inherited!)).toBe(SEGOE);
    expect(fontOf(own!)).toBe('"Inter","Arial",sans-serif');
  });

  it('keeps the system stack without a provider family', () => {
    const tree = render(
      <PlatformComponentsProvider>
        <Dialog visible title="Delete?" actions={actions} />
      </PlatformComponentsProvider>
    );
    expect(fontOf(tree.root.findByType('dialog'))).toBe(SYSTEM_FONT);
    for (const button of tree.root.findAllByType('button')) {
      expect(fontOf(button)).toBe(SYSTEM_FONT);
    }
    act(() => tree.unmount());
  });

  // The React Native Text the adapters render takes the provider family,
  // and keeps React Native Web's own font without one
  const textFonts = (element: React.ReactElement, family?: string) => {
    const tree = render(
      <PlatformComponentsProvider webFontFamily={family}>
        {element}
      </PlatformComponentsProvider>
    );
    const fonts = Object.fromEntries(
      tree.root
        .findAll(
          (n) =>
            n.type === Text &&
            typeof n.props.children === 'string' &&
            !n.props['aria-hidden']
        )
        .map((n) => [
          n.props.children,
          StyleSheet.flatten(n.props.style)?.fontFamily,
        ])
    );
    act(() => tree.unmount());
    return fonts;
  };

  it('reaches the React Native Text of FormSection, GlassDisclosure and TextField', () => {
    const section = (
      <FormSection header="Payee" footer="We'll mail it.">
        <TextField
          label="Amount"
          prefix="$"
          suffix="USD"
          supportingText="Up to 500"
          maxLength={6}
          showCharacterCount
        />
      </FormSection>
    );
    const disclosure = (
      <GlassDisclosure
        title="Filters"
        subtitle="3 active"
        expanded={false}
        onExpandedChange={() => {}}
      >
        {null}
      </GlassDisclosure>
    );
    expect(textFonts(section, 'Segoe UI')).toEqual({
      'Payee': SEGOE,
      "We'll mail it.": SEGOE,
      'Amount': SEGOE,
      '$': SEGOE,
      'USD': SEGOE,
      'Up to 500': SEGOE,
      '0 / 6': SEGOE,
    });
    expect(textFonts(disclosure, 'Segoe UI')).toEqual({
      'Filters': SEGOE,
      '3 active': SEGOE,
    });

    for (const fonts of [textFonts(section), textFonts(disclosure)]) {
      expect(Object.keys(fonts).length).toBeGreaterThan(1);
      expect(Object.values(fonts).every((f) => f === undefined)).toBe(true);
    }
  });

  it("is the TextField input's font unless textStyle sets one", () => {
    const fieldFont = (element: React.ReactElement) =>
      StyleSheet.flatten(
        render(
          <PlatformComponentsProvider webFontFamily="Segoe UI">
            {element}
          </PlatformComponentsProvider>
        ).root.findByType(TextInput).props.style
      ).fontFamily;
    expect(fieldFont(<TextField label="Name" />)).toBe(SEGOE);
    expect(
      fieldFont(
        <TextField label="Name" textStyle={{ fontFamily: 'monospace' }} />
      )
    ).toBe('monospace,monospace');
  });
});

describe('icons (web)', () => {
  const trashSvg = { uri: 'https://example.com/trash.svg' };
  const trashPng = { uri: 'https://example.com/trash.png' };

  it('draws the web image of a per-platform icon', () => {
    const tree = render(
      <Button
        label="Delete"
        icon={{
          ios: 'trash',
          android: { type: 'image', source: trashPng },
          web: { type: 'image', source: trashSvg, tinted: false },
        }}
      />
    );
    const image = tree.root.findByType(Image);
    expect(image.props.source).toBe(trashSvg);
    expect(image.props.style.tintColor).toBeUndefined();
  });

  it('falls back to an iOS or Android image', () => {
    expect(
      webIcon({ ios: 'trash', android: { type: 'image', source: trashPng } })
    ).toEqual({ source: trashPng, tinted: true });
  });

  it('warns once for an icon with nothing to draw', () => {
    resetWarnings();
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const icon = {
      ios: { type: 'sfSymbol' as const, name: 'trash' },
      android: 'delete',
    };
    const tree = render(<Button label="Delete" icon={icon} />);
    expect(tree.root.findAllByType(Image)).toHaveLength(0);
    act(() => tree.update(<Button label="Remove" icon={icon} />));
    expect(warn).toHaveBeenCalledTimes(1);
    expect(warn.mock.calls[0]![0]).toContain('"trash" / "delete"');

    // No icon, or an image, is nothing to warn about.
    webIcon(undefined);
    webIcon('');
    webIcon({ type: 'image', source: trashPng });
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});

describe('FormSection (web)', () => {
  it('renders the children as they are, under a heading and over the footer', () => {
    const tree = render(
      <FormSection
        testID="section"
        header="Payee"
        footer="We'll mail it."
        labelWidth={120}
        colors={{ card: 'navy' }}
        cornerRadius={8}
        maxFontSizeMultiplier={2}
      >
        <TextField testID="name" label="Name" />
      </FormSection>
    );
    const header = tree.root.find(
      (node) =>
        node.props.testID === 'section-header' && node.props.role === 'heading'
    );
    expect(header.props.children).toBe('Payee');
    const footer = tree.root.find(
      (node) => node.props.testID === 'section-footer'
    );
    expect(footer.props.children).toBe("We'll mail it.");
    // iOS-only props stay off the DOM
    const section = tree.root.find(
      (node) => node.props.testID === 'section' && typeof node.type === 'string'
    );
    expect(section.props.labelWidth).toBeUndefined();
    expect(section.props.colors).toBeUndefined();
    expect(section.props.cornerRadius).toBeUndefined();
    expect(section.props.maxFontSizeMultiplier).toBeUndefined();
  });

  it("exports Material 3's card radius, as on Android", () => {
    expect(FormSection.defaultCornerRadius).toBe(12);
    expect(FormSection.Row).toBeDefined();
  });
});

describe('GlassDisclosure (web)', () => {
  type KeyListener = (event: { key: string }) => void;
  const listeners = new Set<KeyListener>();
  const fakeDocument = {
    addEventListener: (_type: string, listener: KeyListener) =>
      listeners.add(listener),
    removeEventListener: (_type: string, listener: KeyListener) =>
      listeners.delete(listener),
  };
  const globals = globalThis as { document?: unknown };
  let previous: unknown;

  beforeEach(() => {
    previous = globals.document;
    globals.document = fakeDocument;
  });

  afterEach(() => {
    globals.document = previous;
    listeners.clear();
  });

  it('opens a card from the pill, and Escape asks to close it', async () => {
    const onExpandedChange = jest.fn();
    const element = (expanded: boolean) => (
      <GlassDisclosure
        testID="card"
        expanded={expanded}
        onExpandedChange={onExpandedChange}
        title="concept-plans"
      />
    );
    const tree = render(element(false));
    // The Reduce Motion setting arrives asynchronously
    await act(async () => {});
    const pill = tree.root.find(
      (node) =>
        node.props.testID === 'card-pill' &&
        typeof node.props.onPress === 'function'
    );
    act(() => pill.props.onPress());
    expect(onExpandedChange).toHaveBeenLastCalledWith(true);
    expect(listeners.size).toBe(0);

    act(() => tree.update(element(true)));
    expect(listeners.size).toBe(1);
    act(() => listeners.forEach((listener) => listener({ key: 'Escape' })));
    expect(onExpandedChange).toHaveBeenLastCalledWith(false);

    act(() => tree.update(element(false)));
    expect(listeners.size).toBe(0);
    act(() => tree.unmount());
  });
  it("draws the pill indicator: a chevron, or the icon's web image", async () => {
    const element = (pillIndicator: boolean | PlatformIcon) => (
      <GlassDisclosure
        testID="card"
        expanded={false}
        onExpandedChange={() => {}}
        title="concept-plans"
        pillIndicator={pillIndicator}
      />
    );
    const indicator = (tree: ReactTestRenderer) =>
      tree.root.findAll(
        (node) =>
          node.props.testID === 'card-indicator' &&
          typeof node.type === 'string'
      );

    // The chevron: a turned square's two borders, in the title's color
    const chevron = render(element(true));
    await act(async () => {});
    const [box] = indicator(chevron);
    expect(box!.props['aria-hidden']).toBe(true);
    const borders = box!.findAll(
      (node) =>
        typeof node.type === 'string' &&
        StyleSheet.flatten(node.props.style)?.borderColor === 'CanvasText'
    );
    expect(borders).toHaveLength(1);
    expect(chevron.root.findAllByType(Image)).toHaveLength(0);
    act(() => chevron.unmount());

    // A web image, tinted with the title's color
    const image = render(
      element({
        ios: 'chevron.down',
        web: { type: 'image', source: { uri: 'https://example.com/c.png' } },
      })
    );
    await act(async () => {});
    expect(indicator(image)).toHaveLength(1);
    const [icon] = image.root.findAllByType(Image);
    expect(StyleSheet.flatten(icon!.props.style).tintColor).toBe('CanvasText');
    act(() => image.unmount());

    // Nothing to draw on the web: no indicator, and the title alone
    const symbol = render(element('chevron.down'));
    await act(async () => {});
    expect(indicator(symbol)).toHaveLength(0);
    act(() => symbol.unmount());
  });
});
