import { createRef } from 'react';
import { Text, TextInput } from 'react-native';
import renderer, {
  act,
  type ReactTestInstance,
  type ReactTestRenderer,
} from 'react-test-renderer';

import * as Native from '../index';
import * as Mock from '../jest';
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
  ContextMenu,
  DatePicker,
  Dialog,
  FloatingActionButton,
  FormSection,
  ProgressIndicator,
  GlassDisclosure,
  LiquidGlass,
  LiquidGlassContainer,
  NavigationRail,
  SegmentedControl,
  SelectionMenu,
  Switch,
  TabBar,
  SearchField,
  TextField,
  isLiquidGlassSupported,
  normalizeLabelStyle,
  type SearchFieldRef,
  type TextFieldRef,
} from '../jest';

function render(element: React.ReactElement): ReactTestRenderer {
  let tree: ReactTestRenderer;
  act(() => {
    tree = renderer.create(element);
  });
  return tree!;
}

// Like @testing-library/react-native: getByTestId returns the host element,
// and fireEvent walks up from it to the nearest handler.
const byTestID = (tree: ReactTestRenderer, testID: string) =>
  tree.root.find(
    (node) => typeof node.type === 'string' && node.props.testID === testID
  );

function fire(node: ReactTestInstance, event: string, ...args: unknown[]) {
  const name = `on${event[0]!.toUpperCase()}${event.slice(1)}`;
  let current: ReactTestInstance | null = node;
  while (current && typeof current.props[name] !== 'function') {
    current = current.parent;
  }
  if (!current) throw new Error(`No ${name} handler`);
  act(() => current!.props[name](...args));
}

const press = (node: ReactTestInstance) => fire(node, 'press');

const texts = (tree: ReactTestRenderer) =>
  tree.root.findAllByType(Text).map((t) => t.props.children);

describe('jest mock', () => {
  it('exports the same runtime API as the native entry point', () => {
    expect(Object.keys(Mock).sort()).toEqual(Object.keys(Native).sort());
  });

  it('re-exports the real helpers', () => {
    expect(normalizeLabelStyle).toBe(Native.normalizeLabelStyle);
    expect(Mock.resolveIcon).toBe(Native.resolveIcon);
    expect(isLiquidGlassSupported).toBe(false);
    expect(() => Mock.setNativeTheme(null)).not.toThrow();
  });
});

describe('TextField (mock)', () => {
  it('is a TextInput that reports edits', () => {
    const onChangeText = jest.fn();
    const onChange = jest.fn();
    const tree = render(
      <TextField
        testID="name"
        label="Name"
        supportingText="Your full name"
        placeholder="Ada"
        defaultValue="A"
        onChangeText={onChangeText}
        onChange={onChange}
      />
    );
    const input = tree.root.findByType(TextInput);
    expect(input.props.testID).toBe('name');
    expect(input.props.value).toBe('A');
    expect(input.props.placeholder).toBe('Ada');
    expect(input.props.accessibilityLabel).toBe('Name');
    expect(texts(tree)).toEqual(['Name', 'Your full name']);

    fire(input, 'changeText', 'Ada');
    expect(onChangeText).toHaveBeenCalledWith('Ada');
    expect(onChange.mock.calls[0][0].nativeEvent).toEqual({
      text: 'Ada',
      eventCount: 1,
    });
    expect(tree.root.findByType(TextInput).props.value).toBe('Ada');
  });

  it('renders the password toggle with its labels', () => {
    const tree = render(
      <TextField
        testID="password"
        secureTextEntry
        passwordToggle
        showPasswordAccessibilityLabel="Afficher le mot de passe"
        hidePasswordAccessibilityLabel="Masquer le mot de passe"
      />
    );
    const toggle = () => byTestID(tree, 'password-password-toggle');
    expect(toggle().props.accessibilityLabel).toBe('Afficher le mot de passe');
    expect(tree.root.findByType(TextInput).props.secureTextEntry).toBe(true);
    press(toggle());
    expect(tree.root.findByType(TextInput).props.secureTextEntry).toBe(false);
    expect(toggle().props.accessibilityLabel).toBe('Masquer le mot de passe');

    act(() =>
      tree.update(
        <TextField testID="password" secureTextEntry passwordToggle />
      )
    );
    expect(toggle().props.accessibilityLabel).toBe('Hide password');
    press(toggle());
    expect(toggle().props.accessibilityLabel).toBe('Show password');
    act(() => tree.unmount());
  });

  it('puts the testID on the line below and can reserve it', () => {
    const tree = render(
      <TextField error="Required" supportingTextTestID="name.error" />
    );
    expect(tree.root.findByProps({ testID: 'name.error' }).props.children).toBe(
      'Required'
    );
    act(() =>
      tree.update(
        <TextField supportingTextTestID="name.error" reserveSupportingText />
      )
    );
    expect(tree.root.findByProps({ testID: 'name.error' }).props.children).toBe(
      ''
    );
    act(() => tree.unmount());
  });

  it('shows the error, submits with the text and clears through the ref', () => {
    const onSubmitEditing = jest.fn();
    const onChangeText = jest.fn();
    const ref = createRef<TextFieldRef>();
    const tree = render(
      <TextField
        ref={ref}
        value="abc"
        supportingText="Help"
        error="Required"
        onSubmitEditing={onSubmitEditing}
        onChangeText={onChangeText}
      />
    );
    expect(texts(tree)).toEqual(['Required']);

    act(() => tree.root.findByType(TextInput).props.onSubmitEditing());
    expect(onSubmitEditing.mock.calls[0][0].nativeEvent.text).toBe('abc');

    act(() => ref.current!.focus());
    expect(ref.current!.isFocused()).toBe(true);
    act(() => ref.current!.clear());
    expect(onChangeText).toHaveBeenCalledWith('');
  });

  it('makes the trailing icon pressable', () => {
    const onTrailingIconPress = jest.fn();
    const tree = render(
      <TextField
        testID="search"
        trailingIcon="xmark"
        onTrailingIconPress={onTrailingIconPress}
      />
    );
    press(byTestID(tree, 'search-trailing-icon'));
    expect(onTrailingIconPress).toHaveBeenCalledTimes(1);
  });

  it('uses the icon test IDs and presses a read-only field', () => {
    const onPress = jest.fn();
    const onTrailingIconPress = jest.fn();
    const tree = render(
      <TextField
        testID="due"
        editable={false}
        onPress={onPress}
        leadingIconTestID="due-leading"
        trailingIcon="calendar"
        trailingIconTestID="due-picker"
        onTrailingIconPress={onTrailingIconPress}
      />
    );
    expect(byTestID(tree, 'due-leading')).toBeTruthy();
    press(byTestID(tree, 'due-picker'));
    expect(onTrailingIconPress).toHaveBeenCalledTimes(1);
    press(byTestID(tree, 'due'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('passes submitBehavior and selection, and presses toolbar buttons', () => {
    const onItemPress = jest.fn();
    const onBlur = jest.fn();
    const onSelectionChange = jest.fn();
    const tree = render(
      <TextField
        testID="qty"
        multiline
        submitBehavior="submit"
        selection={{ start: 1 }}
        onSelectionChange={onSelectionChange}
        onBlur={onBlur}
        ios={{
          keyboardToolbar: {
            items: ['flexibleSpace', { id: 'plus', icon: 'plus' }],
            done: true,
            onItemPress,
          },
        }}
      />
    );
    const input = tree.root.findByType(TextInput);
    expect(input.props.submitBehavior).toBe('submit');
    expect(input.props.selection).toEqual({ start: 1, end: 1 });
    expect(input.props.onSelectionChange).toBe(onSelectionChange);

    press(byTestID(tree, 'qty-toolbar-plus'));
    expect(onItemPress).toHaveBeenCalledWith('plus');
    press(byTestID(tree, 'qty-toolbar-done'));
    expect(onBlur).toHaveBeenCalledTimes(1);
  });
});

describe('SearchField (mock)', () => {
  it('is a search TextInput that reports edits and submits', () => {
    const onChangeText = jest.fn();
    const onSubmitEditing = jest.fn();
    const tree = render(
      <SearchField
        testID="search"
        placeholder="Search"
        onChangeText={onChangeText}
        onSubmitEditing={onSubmitEditing}
      />
    );
    const input = byTestID(tree, 'search');
    expect(input.props.placeholder).toBe('Search');
    expect(input.props.returnKeyType).toBe('search');

    fire(input, 'changeText', 'tea');
    expect(onChangeText).toHaveBeenCalledWith('tea');
    expect(byTestID(tree, 'search').props.value).toBe('tea');

    fire(byTestID(tree, 'search'), 'submitEditing');
    expect(onSubmitEditing.mock.calls[0][0].nativeEvent.text).toBe('tea');
  });

  it('cancels like the iOS search bar: clears, blurs and calls onCancel', () => {
    const onChangeText = jest.fn();
    const onBlur = jest.fn();
    const onCancel = jest.fn();
    const tree = render(
      <SearchField
        testID="search"
        defaultValue="tea"
        onChangeText={onChangeText}
        onBlur={onBlur}
        onCancel={onCancel}
        ios={{ showsCancelButton: true }}
      />
    );
    press(byTestID(tree, 'search-cancel'));
    expect(onChangeText).toHaveBeenCalledWith('');
    expect(onBlur).toHaveBeenCalledTimes(1);
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(byTestID(tree, 'search').props.value).toBe('');
  });

  it('shows the trailing action while empty and clears through the ref', () => {
    const onTrailingIconPress = jest.fn();
    const ref = createRef<SearchFieldRef>();
    const tree = render(
      <SearchField
        ref={ref}
        testID="search"
        defaultValue="tea"
        onTrailingIconPress={onTrailingIconPress}
      />
    );
    expect(
      tree.root.findAll((node) => node.props.testID === 'search-trailing-icon')
    ).toHaveLength(0);
    act(() => ref.current?.clear());
    press(byTestID(tree, 'search-trailing-icon'));
    expect(onTrailingIconPress).toHaveBeenCalledTimes(1);
  });
});

describe('Button (mock)', () => {
  it('is a pressable with its label', () => {
    const onPress = jest.fn();
    const tree = render(
      <Button testID="save" label="Save" onPress={onPress} />
    );
    const button = byTestID(tree, 'save');
    expect(button.props.accessibilityRole).toBe('button');
    expect(texts(tree)).toEqual(['Save']);

    press(button);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('respects disabled', () => {
    const tree = render(<Button testID="save" label="Save" disabled />);
    const button = byTestID(tree, 'save');
    expect(button.props.accessibilityState).toMatchObject({ disabled: true });
  });

  it('reports busy while loading', () => {
    const tree = render(<Button testID="save" label="Save" loading />);
    const button = byTestID(tree, 'save');
    expect(button.props.accessibilityState).toMatchObject({ busy: true });
  });

  it('is a toggle button with selected', () => {
    const onSelectedChange = jest.fn();
    const onPress = jest.fn();
    const tree = render(
      <Button
        testID="bold"
        label="Bold"
        selected={false}
        onSelectedChange={onSelectedChange}
        onPress={onPress}
      />
    );
    const button = byTestID(tree, 'bold');
    expect(button.props.accessibilityRole).toBe('togglebutton');
    expect(button.props.accessibilityState).toMatchObject({ checked: false });

    press(button);
    expect(onSelectedChange).toHaveBeenCalledWith(true);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('takes menu events through fireEvent, not presses', () => {
    const onPress = jest.fn();
    const onMenuSelect = jest.fn();
    const tree = render(
      <Button
        testID="sort"
        label="Sort"
        menu={[{ id: 'name', title: 'Name' }]}
        onPress={onPress}
        onMenuSelect={onMenuSelect}
      />
    );
    const button = byTestID(tree, 'sort');
    press(button);
    expect(onPress).not.toHaveBeenCalled();

    fire(button, 'menuSelect', 'name', 'Name');
    expect(onMenuSelect).toHaveBeenCalledWith('name', 'Name');
  });
});

describe('ProgressIndicator (mock)', () => {
  it('is a progressbar with the label and value on the testID view', () => {
    const tree = render(
      <ProgressIndicator
        testID="upload"
        progress={0.5}
        accessibilityLabel="Uploading"
      />
    );
    const view = byTestID(tree, 'upload');
    expect(view.props.accessibilityRole).toBe('progressbar');
    expect(view.props.accessibilityLabel).toBe('Uploading');
    expect(view.props.accessibilityValue).toEqual({
      min: 0,
      max: 100,
      now: 50,
    });

    act(() => tree.update(<ProgressIndicator testID="upload" />));
    expect(byTestID(tree, 'upload').props.accessibilityState).toEqual({
      busy: true,
    });
  });
});

describe('FloatingActionButton (mock)', () => {
  it('is a pressable labeled by its label', () => {
    const onPress = jest.fn();
    const tree = render(
      <FloatingActionButton
        testID="compose"
        icon="pencil"
        label="Compose"
        onPress={onPress}
      />
    );
    const fab = byTestID(tree, 'compose');
    expect(fab.props.accessibilityRole).toBe('button');
    expect(fab.props.accessibilityLabel).toBe('Compose');
    expect(texts(tree)).toEqual(['Compose']);

    press(fab);
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('calls onLongPress on a long press', () => {
    const onPress = jest.fn();
    const onLongPress = jest.fn();
    const tree = render(
      <FloatingActionButton
        testID="compose"
        icon="pencil"
        onPress={onPress}
        onLongPress={onLongPress}
      />
    );
    fire(byTestID(tree, 'compose'), 'longPress');
    expect(onLongPress).toHaveBeenCalledTimes(1);
    expect(onPress).not.toHaveBeenCalled();
  });

  it('hides the label when shrunk and respects disabled', () => {
    const tree = render(
      <FloatingActionButton
        testID="compose"
        icon="pencil"
        label="Compose"
        extended={false}
        disabled
      />
    );
    expect(texts(tree)).toEqual([]);
    expect(byTestID(tree, 'compose').props.accessibilityState).toMatchObject({
      disabled: true,
    });
  });
});

describe('NavigationRail (mock)', () => {
  it('renders the header and selects destinations', () => {
    const onSelect = jest.fn();
    const onReselect = jest.fn();
    const tree = render(
      <NavigationRail
        testID="rail"
        header={<Text>Compose</Text>}
        items={[
          { label: 'Home', value: 'home', testID: 'rail-home' },
          { label: 'Inbox', value: 'inbox', badge: 2 },
        ]}
        selectedValue="home"
        onSelect={onSelect}
        onReselect={onReselect}
      />
    );
    expect(texts(tree)).toEqual(['Compose', 'Home', 'Inbox', '2']);
    press(byTestID(tree, 'rail-inbox'));
    expect(onSelect).toHaveBeenCalledWith('inbox', 1);
    press(byTestID(tree, 'rail-home'));
    expect(onReselect).toHaveBeenCalledWith('home', 0);
  });
});

describe('TabBar (mock)', () => {
  it('selects and reselects tabs', () => {
    const onSelect = jest.fn();
    const onReselect = jest.fn();
    const tree = render(
      <TabBar
        testID="tabs"
        items={[
          { label: 'Home', value: 'home', testID: 'tab-home' },
          { label: 'Inbox', value: 'inbox', badge: 2 },
        ]}
        selectedValue="home"
        onSelect={onSelect}
        onReselect={onReselect}
      />
    );
    press(byTestID(tree, 'tabs-inbox'));
    expect(onSelect).toHaveBeenCalledWith('inbox', 1);
    press(byTestID(tree, 'tab-home'));
    expect(onReselect).toHaveBeenCalledWith('home', 0);
    expect(texts(tree)).toContain('2');
  });
});

describe('SegmentedControl (mock)', () => {
  it('uses a segment testID when given', () => {
    const onSelect = jest.fn();
    const tree = render(
      <SegmentedControl
        testID="tabs"
        segments={[
          { label: 'Home', value: 'home', testID: 'tab-home' },
          { label: 'Invest', value: 'invest' },
        ]}
        selectedValue="invest"
        onSelect={onSelect}
      />
    );
    press(byTestID(tree, 'tab-home'));
    expect(onSelect).toHaveBeenCalledWith('home', 0);
    expect(byTestID(tree, 'tabs-invest')).toBeTruthy();
  });

  const segments = [
    { label: 'One', value: '1' },
    { label: 'Two', value: '2' },
    { label: 'Three', value: '3', disabled: true },
  ];

  it('selects a segment', () => {
    const onSelect = jest.fn();
    const tree = render(
      <SegmentedControl
        testID="seg"
        segments={segments}
        selectedValue="1"
        onSelect={onSelect}
      />
    );
    expect(texts(tree)).toEqual(['One', 'Two', 'Three']);
    expect(byTestID(tree, 'seg-1').props.accessibilityState.selected).toBe(
      true
    );
    expect(byTestID(tree, 'seg-3').props.accessibilityState.disabled).toBe(
      true
    );

    press(byTestID(tree, 'seg-1'));
    expect(onSelect).not.toHaveBeenCalled();
    press(byTestID(tree, 'seg-2'));
    expect(onSelect).toHaveBeenCalledWith('2', 1);
  });

  it('deselects when the selection is optional', () => {
    const onDeselect = jest.fn();
    const tree = render(
      <SegmentedControl
        testID="seg"
        segments={segments}
        selectedValue="1"
        onDeselect={onDeselect}
        android={{ selectionRequired: false }}
      />
    );
    press(byTestID(tree, 'seg-1'));
    expect(onDeselect).toHaveBeenCalledTimes(1);
  });
});

describe('ButtonGroup (mock)', () => {
  it('reports presses and selection changes', () => {
    const onPress = jest.fn();
    const onSelectionChange = jest.fn();
    const tree = render(
      <ButtonGroup
        testID="group"
        buttons={['a', 'b', 'c'].map((value) => ({ value, label: value }))}
        selection="multiple"
        selectedValues={['c']}
        onPress={onPress}
        onSelectionChange={onSelectionChange}
      />
    );
    press(byTestID(tree, 'group-a'));
    expect(onPress).toHaveBeenCalledWith('a', 0);
    expect(onSelectionChange).toHaveBeenCalledWith(['a', 'c']);
  });
});

describe('Switch (mock)', () => {
  it('is a switch-role Pressable that reports the other value', () => {
    const onValueChange = jest.fn();
    const tree = render(
      <Switch
        testID="wifi"
        label="Wi-Fi"
        value={false}
        onValueChange={onValueChange}
      />
    );
    const row = byTestID(tree, 'wifi');
    expect(row.props.accessibilityRole).toBe('switch');
    expect(row.props.accessibilityLabel).toBe('Wi-Fi');
    expect(row.props.accessibilityState).toEqual({
      checked: false,
      disabled: false,
    });
    expect(texts(tree)).toEqual(['Wi-Fi']);

    press(row);
    expect(onValueChange).toHaveBeenCalledWith(true);
    // Controlled: the mock shows `value` only
    expect(byTestID(tree, 'wifi').props.accessibilityState.checked).toBe(false);

    // As with React Native's Switch
    fire(byTestID(tree, 'wifi'), 'valueChange', false);
    expect(onValueChange).toHaveBeenLastCalledWith(false);
  });

  it('uses accessibilityLabel and reports the disabled state', () => {
    const tree = render(
      <Switch testID="s" value accessibilityLabel="Sync" disabled />
    );
    const node = byTestID(tree, 's');
    expect(node.props.accessibilityLabel).toBe('Sync');
    expect(node.props.accessibilityState).toEqual({
      checked: true,
      disabled: true,
    });
  });
});

describe('Chip and ChipGroup (mock)', () => {
  it('Chip reports presses and closes, and keeps selected controlled', () => {
    const onPress = jest.fn();
    const onClose = jest.fn();
    const tree = render(
      <Chip
        testID="ada"
        label="Ada"
        selected={false}
        onPress={onPress}
        onClose={onClose}
      />
    );
    const chip = byTestID(tree, 'ada');
    expect(chip.props.accessibilityRole).toBe('togglebutton');
    expect(chip.props.accessibilityState).toEqual({
      disabled: false,
      checked: false,
    });
    press(chip);
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(byTestID(tree, 'ada').props.accessibilityState.checked).toBe(false);

    const close = byTestID(tree, 'ada-close');
    expect(close.props.accessibilityLabel).toBe('Remove Ada');
    press(close);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('ChipGroup follows the native selection rules and closes chips', () => {
    const onPress = jest.fn();
    const onSelectionChange = jest.fn();
    const onClose = jest.fn();
    const tree = render(
      <ChipGroup
        testID="diet"
        chips={[
          { value: 'veg', label: 'Vegetarian' },
          { value: 'vegan', label: 'Vegan', closeTestID: 'no-vegan' },
          { value: 'nuts', label: 'Nut free', disabled: true },
        ]}
        selection="single"
        selectedValues={['veg']}
        onPress={onPress}
        onSelectionChange={onSelectionChange}
        onClose={onClose}
      />
    );
    press(byTestID(tree, 'diet-vegan'));
    expect(onPress).toHaveBeenCalledWith('vegan', 1);
    expect(onSelectionChange).toHaveBeenCalledWith(['vegan']);

    // Single selection is required by default: the selected chip stays
    onSelectionChange.mockClear();
    press(byTestID(tree, 'diet-veg'));
    expect(onSelectionChange).not.toHaveBeenCalled();

    expect(byTestID(tree, 'diet-nuts').props.accessibilityState.disabled).toBe(
      true
    );

    press(byTestID(tree, 'no-vegan'));
    press(byTestID(tree, 'diet-veg-close'));
    expect(onClose.mock.calls).toEqual([
      ['vegan', 1],
      ['veg', 0],
    ]);
  });
});

describe('Checkbox and RadioGroup (mock)', () => {
  it('Checkbox reports the state asked for and stays controlled', () => {
    const onCheckedChange = jest.fn();
    const tree = render(
      <Checkbox
        testID="terms"
        label="I agree"
        checked="indeterminate"
        error="Required"
        onCheckedChange={onCheckedChange}
      />
    );
    const box = byTestID(tree, 'terms');
    expect(box.props.accessibilityRole).toBe('checkbox');
    expect(box.props.accessibilityLabel).toBe('I agree');
    expect(box.props.accessibilityState).toEqual({
      disabled: false,
      checked: 'mixed',
    });
    expect(tree.root.findAllByType(Text).map((t) => t.props.children)).toEqual([
      'I agree',
      'Required',
    ]);

    press(box);
    expect(onCheckedChange).toHaveBeenCalledWith(true);
    expect(byTestID(tree, 'terms').props.accessibilityState.checked).toBe(
      'mixed'
    );
  });

  it('RadioGroup reports picks of other enabled options', () => {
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
    expect(byTestID(tree, 'delivery').props.accessibilityRole).toBe(
      'radiogroup'
    );
    const standard = byTestID(tree, 'delivery-standard');
    expect(standard.props.accessibilityRole).toBe('radio');
    expect(standard.props.accessibilityState.checked).toBe(true);

    press(standard);
    expect(onValueChange).not.toHaveBeenCalled();
    press(byTestID(tree, 'delivery-express'));
    expect(onValueChange).toHaveBeenCalledWith('express', 1);
    expect(
      byTestID(tree, 'delivery-pickup').props.accessibilityState.disabled
    ).toBe(true);
    expect(
      tree.root.findAllByType(Text).map((t) => t.props.children)
    ).toContain('Pick one');
  });
});

describe('RadioButton and RadioButtonGroup (mock)', () => {
  it('RadioButton reports a pick when unselected and stays controlled', () => {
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
    const radio = byTestID(tree, 'account');
    expect(radio.props.accessibilityRole).toBe('radio');
    expect(radio.props.accessibilityLabel).toBe('Account');
    expect(radio.props.accessibilityState).toEqual({
      disabled: false,
      checked: false,
    });
    expect(tree.root.findAllByType(Text).map((t) => t.props.children)).toEqual([
      'Account',
      'Not enough funds available.',
    ]);
    press(radio);
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(byTestID(tree, 'account').props.accessibilityState.checked).toBe(
      false
    );
  });

  it('RadioButtonGroup hands its value to the buttons inside it', () => {
    const onValueChange = jest.fn();
    const tree = render(
      <RadioButtonGroup
        testID="payment"
        accessibilityLabel="Payment"
        value="visa"
        onValueChange={onValueChange}
      >
        <RadioButton testID="visa" value="visa" label="Visa" />
        <Text>Add card</Text>
        <RadioButton testID="account" value="account" label="Account" />
      </RadioButtonGroup>
    );
    expect(byTestID(tree, 'payment').props.accessibilityRole).toBe(
      'radiogroup'
    );
    expect(byTestID(tree, 'visa').props.accessibilityState.checked).toBe(true);
    press(byTestID(tree, 'visa'));
    expect(onValueChange).not.toHaveBeenCalled();
    press(byTestID(tree, 'account'));
    expect(onValueChange).toHaveBeenCalledWith('account');
  });
});

describe('menus, pickers and containers (mock)', () => {
  it('SelectionMenu lists options while open', () => {
    const onSelect = jest.fn();
    const tree = render(
      <SelectionMenu
        testID="color"
        presentation="embedded"
        options={[
          { label: 'Red', data: 'r' },
          { label: 'Green', data: 'g' },
        ]}
        selected="r"
        onSelect={onSelect}
      />
    );
    press(byTestID(tree, 'color-g'));
    expect(onSelect).toHaveBeenCalledWith('g', 'Green', 1);
  });

  it('SelectionMenu puts an embedded testID on the field, with its label', () => {
    const onSelect = jest.fn();
    const options = [
      { label: 'Red', data: 'r' },
      { label: 'Green', data: 'g' },
    ];
    const tree = render(
      <SelectionMenu
        testID="color"
        presentation="embedded"
        options={options}
        selected="r"
        onSelect={onSelect}
      />
    );
    let field = byTestID(tree, 'color');
    expect(field.props.accessibilityRole).toBe('button');
    expect(field.props.accessibilityLabel).toBe('Red');
    expect(field.props.accessibilityValue).toBeUndefined();
    // fireEvent from the field still reaches the menu's handlers
    fire(field, 'select', 'g', 'Green', 1);
    expect(onSelect).toHaveBeenCalledWith('g', 'Green', 1);

    act(() =>
      tree.update(
        <SelectionMenu
          testID="color"
          presentation="embedded"
          accessibilityLabel="Color"
          placeholder="Pick one"
          options={options}
          selected={null}
        />
      )
    );
    field = byTestID(tree, 'color');
    expect(field.props.accessibilityLabel).toBe('Color');
    expect(field.props.accessibilityValue).toEqual({ text: 'Pick one' });

    // Modal: the testID stays on the menu's own view
    act(() =>
      tree.update(
        <SelectionMenu testID="color" options={options} selected="r" />
      )
    );
    expect(byTestID(tree, 'color').props.accessibilityRole).toBeUndefined();
  });

  it('SelectionMenu draws the embedded field text, as TextField does', () => {
    const options = [{ label: 'Red', data: 'r' }];
    const tree = render(
      <SelectionMenu
        testID="color"
        presentation="embedded"
        label="Color"
        supportingText="Pick one"
        supportingTextTestID="color-line"
        options={options}
        selected="r"
      />
    );
    // Labeled by the label, with the shown option as its value
    const field = byTestID(tree, 'color');
    expect(field.props.accessibilityLabel).toBe('Color');
    expect(field.props.accessibilityValue).toEqual({ text: 'Red' });
    expect(byTestID(tree, 'color-line').props.children).toBe('Pick one');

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
    expect(byTestID(tree, 'color-line').props.children).toBe('Pick a color');
    expect(byTestID(tree, 'color').props['aria-invalid']).toBe(true);
  });

  it('ActionSheet lists its actions while visible', () => {
    const onSelect = jest.fn();
    const onCancel = jest.fn();
    const actions = [
      { id: 'library', title: 'Photo Library', testID: 'source-library' },
      { id: 'camera', title: 'Take Photo', attributes: { disabled: true } },
      { id: 'secret', title: 'Secret', attributes: { hidden: true } },
    ];
    const tree = render(
      <ActionSheet
        testID="sheet"
        visible={false}
        title="Add a file"
        actions={actions}
        onSelect={onSelect}
        onCancel={onCancel}
      >
        <Button label="Add" />
      </ActionSheet>
    );
    expect(texts(tree)).toEqual(['Add']);

    act(() =>
      tree.update(
        <ActionSheet
          testID="sheet"
          visible
          title="Add a file"
          actions={actions}
          onSelect={onSelect}
          onCancel={onCancel}
        >
          <Button label="Add" />
        </ActionSheet>
      )
    );
    expect(texts(tree)).toEqual([
      'Add',
      'Add a file',
      'Photo Library',
      'Take Photo',
      'Cancel',
    ]);
    press(byTestID(tree, 'source-library'));
    expect(onSelect).toHaveBeenCalledWith('library');
    expect(byTestID(tree, 'sheet-camera').props.accessibilityState).toEqual({
      disabled: true,
    });
    press(byTestID(tree, 'sheet-cancel'));
    expect(onCancel).toHaveBeenCalledTimes(1);
    fire(byTestID(tree, 'sheet'), 'select', 'camera');
    expect(onSelect).toHaveBeenLastCalledWith('camera');
  });

  it('Dialog lists its actions while visible and reports show and dismiss', () => {
    const onSelect = jest.fn();
    const onCancel = jest.fn();
    const onShow = jest.fn();
    const onDismiss = jest.fn();
    const actions = [
      { id: 'cancel', title: 'Cancel', role: 'cancel' as const },
      { id: 'later', title: 'Later', disabled: true },
      { id: 'secret', title: 'Secret', hidden: true },
      { id: 'delete', title: 'Delete', testID: 'dialog-delete' },
    ];
    const dialog = (visible: boolean) => (
      <Dialog
        testID="dialog"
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
    const tree = render(dialog(false));
    expect(texts(tree)).toEqual([]);
    expect(onShow).not.toHaveBeenCalled();
    expect(onDismiss).not.toHaveBeenCalled();

    act(() => tree.update(dialog(true)));
    expect(onShow).toHaveBeenCalledTimes(1);
    expect(
      tree.root.findByProps({ accessibilityRole: 'alert' }).props
        .accessibilityLabel
    ).toBeUndefined();
    expect(texts(tree)).toEqual([
      'Delete?',
      "It can't be undone.",
      'Cancel',
      'Later',
      'Delete',
    ]);
    press(byTestID(tree, 'dialog-delete'));
    expect(onSelect).toHaveBeenCalledWith('delete');
    press(byTestID(tree, 'dialog-cancel'));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(byTestID(tree, 'dialog-later').props.accessibilityState).toEqual({
      disabled: true,
    });
    fire(byTestID(tree, 'dialog'), 'select', 'later');
    expect(onSelect).toHaveBeenLastCalledWith('later');

    act(() => tree.update(dialog(false)));
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(texts(tree)).toEqual([]);
  });

  it('Dialog takes an accessibilityLabel', () => {
    const tree = render(
      <Dialog
        visible
        accessibilityLabel="Bestätigen"
        actions={[{ id: 'ok', title: 'OK' }]}
      />
    );
    expect(
      tree.root.findByProps({ accessibilityRole: 'alert' }).props
        .accessibilityLabel
    ).toBe('Bestätigen');
    act(() => tree.unmount());
  });

  it('ContextMenu renders its children and exposes its callbacks', () => {
    const onPressAction = jest.fn();
    const tree = render(
      <ContextMenu
        testID="menu"
        actions={[{ id: 'delete', title: 'Delete' }]}
        onPressAction={onPressAction}
      >
        <Button label="Inside" />
      </ContextMenu>
    );
    expect(texts(tree)).toEqual(['Inside']);
    const menu = byTestID(tree, 'menu');
    fire(menu, 'pressAction', 'delete', 'Delete');
    expect(onPressAction).toHaveBeenCalledWith('delete', 'Delete');
  });

  it('ContextMenu lists its actions while visible', () => {
    const onPressAction = jest.fn();
    const actions = [
      {
        id: 'files',
        title: 'Files',
        subactions: [{ id: 'pdf', title: 'PDF', testID: 'source-pdf' }],
      },
      { id: 'camera', title: 'Camera' },
      { id: 'secret', title: 'Secret', attributes: { hidden: true } },
    ];
    const tree = render(
      <ContextMenu
        testID="source"
        trigger="none"
        visible={false}
        actions={actions}
        onPressAction={onPressAction}
      >
        <Button label="Inside" />
      </ContextMenu>
    );
    expect(texts(tree)).toEqual(['Inside']);

    act(() =>
      tree.update(
        <ContextMenu
          testID="source"
          trigger="none"
          visible
          actions={actions}
          onPressAction={onPressAction}
        >
          <Button label="Inside" />
        </ContextMenu>
      )
    );
    expect(texts(tree)).toEqual(['Inside', 'PDF', 'Camera']);
    press(byTestID(tree, 'source-pdf'));
    expect(onPressAction).toHaveBeenCalledWith('pdf', 'PDF');
    press(byTestID(tree, 'source-camera'));
    expect(onPressAction).toHaveBeenCalledWith('camera', 'Camera');
  });

  it('DateRangePicker renders a view that takes onConfirm', () => {
    expect(Mock.isDateRangePickerSupported).toBe(true);
    const onConfirm = jest.fn();
    const tree = render(
      <Mock.DateRangePicker testID="range" visible onConfirm={onConfirm} />
    );
    const range = {
      startDate: new Date(2026, 8, 24),
      endDate: new Date(2026, 8, 28),
    };
    fire(byTestID(tree, 'range'), 'confirm', range);
    expect(onConfirm).toHaveBeenCalledWith(range);
  });

  it('DatePicker and LiquidGlass render views', () => {
    const onConfirm = jest.fn();
    const onPress = jest.fn();
    const tree = render(
      <LiquidGlassContainer testID="group" spacing={20}>
        <LiquidGlass testID="glass" cornerStyle="capsule" onPress={onPress}>
          <DatePicker testID="date" date={null} onConfirm={onConfirm} />
        </LiquidGlass>
      </LiquidGlassContainer>
    );
    expect(byTestID(tree, 'group').props.spacing).toBeUndefined();
    press(byTestID(tree, 'glass'));
    expect(onPress).toHaveBeenCalledWith({ x: 0, y: 0 });
    const date = new Date(2026, 8, 23);
    fire(byTestID(tree, 'date'), 'confirm', date, true);
    expect(onConfirm).toHaveBeenCalledWith(date, true);
  });
});

describe('FormSection mock', () => {
  it('renders the header, the children and the footer', () => {
    const tree = render(
      <FormSection testID="section" header="Payee" footer="We'll mail it.">
        <TextField testID="name" label="Name" />
        <Switch testID="overnight" label="Overnight mail" />
      </FormSection>
    );
    expect(byTestID(tree, 'section-header').props.children).toBe('Payee');
    expect(byTestID(tree, 'section-header').props.accessibilityRole).toBe(
      'header'
    );
    expect(byTestID(tree, 'section-footer').props.children).toBe(
      "We'll mail it."
    );
    expect(byTestID(tree, 'name')).toBeTruthy();
    expect(byTestID(tree, 'overnight')).toBeTruthy();
  });
});

describe('GlassDisclosure mock', () => {
  it('shows the pill, or the panel while expanded, and asks to change', () => {
    const onExpandedChange = jest.fn();
    const element = (expanded: boolean) => (
      <GlassDisclosure
        testID="card"
        expanded={expanded}
        onExpandedChange={onExpandedChange}
        title="concept-plans"
        subtitle="5 members"
        headerRight={<Text>More</Text>}
      >
        <Text>Members</Text>
      </GlassDisclosure>
    );
    const tree = render(element(false));
    expect(texts(tree)).toEqual(['concept-plans', '5 members']);
    press(byTestID(tree, 'card-pill'));
    expect(onExpandedChange).toHaveBeenLastCalledWith(true);

    act(() => tree.update(element(true)));
    expect(texts(tree)).toEqual([
      'concept-plans',
      '5 members',
      'More',
      'Members',
    ]);
    press(byTestID(tree, 'card-close'));
    expect(onExpandedChange).toHaveBeenLastCalledWith(false);
  });
  it('renders the pill indicator while the pill is closed', () => {
    const element = (expanded: boolean) => (
      <GlassDisclosure
        testID="card"
        expanded={expanded}
        onExpandedChange={() => {}}
        title="concept-plans"
        pillIndicator
      />
    );
    const tree = render(element(false));
    expect(byTestID(tree, 'card-indicator')).toBeDefined();
    act(() => tree.update(element(true)));
    expect(
      tree.root.findAll((node) => node.props.testID === 'card-indicator')
    ).toHaveLength(0);
  });
});
