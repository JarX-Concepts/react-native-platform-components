import { createRef } from 'react';
import renderer, { act } from 'react-test-renderer';

import { SearchField, type SearchFieldRef } from '../index';

jest.mock('../SearchFieldNativeComponent', () => {
  const React = require('react');
  // A forwardRef host stand-in; renderSpy records the props of every render
  const renderSpy = jest.fn();
  const Native = React.forwardRef((props: object, ref: unknown) => {
    renderSpy(props);
    return React.createElement('PCSearchField', { ...props, ref });
  });
  return {
    __esModule: true,
    default: Native,
    renderSpy,
    Commands: {
      focus: jest.fn(),
      blur: jest.fn(),
      clear: jest.fn(),
      setText: jest.fn(),
    },
  };
});

jest.mock('react-native/Libraries/Components/TextInput/TextInputState', () => {
  let focused: object | null = null;
  const inputs = new Set<object>();
  return {
    __esModule: true,
    default: {
      currentlyFocusedInput: () => focused,
      focusInput: (input: object | null) => {
        focused = input;
      },
      blurInput: (input: object | null) => {
        if (focused === input) focused = null;
      },
      registerInput: (input: object) => inputs.add(input),
      unregisterInput: (input: object) => inputs.delete(input),
      isTextInput: (input: object) => inputs.has(input),
      // Test helper: the most recently registered host node
      __lastRegistered: () => Array.from(inputs).pop() ?? null,
    },
  };
});

const renderSpy = jest.requireMock('../SearchFieldNativeComponent')
  .renderSpy as jest.Mock;
const Commands = jest.requireMock('../SearchFieldNativeComponent').Commands as {
  focus: jest.Mock;
  blur: jest.Mock;
  clear: jest.Mock;
  setText: jest.Mock;
};
const TextInputState = jest.requireMock(
  'react-native/Libraries/Components/TextInput/TextInputState'
).default as {
  currentlyFocusedInput: () => object | null;
  isTextInput: (input: object) => boolean;
  __lastRegistered: () => object | null;
};

function lastNativeProps() {
  const calls = renderSpy.mock.calls;
  return calls[calls.length - 1][0];
}

function render(element: React.ReactElement) {
  let tree: ReturnType<typeof renderer.create> | undefined;
  act(() => {
    // Host refs are null in the test renderer unless a node mock is supplied
    tree = renderer.create(element, {
      createNodeMock: (el) => ({ type: el.type }),
    });
  });
  return tree!;
}

/** The host node the field registered, which is also its ref target. */
function nativeNode() {
  const node = TextInputState.__lastRegistered();
  expect(node).not.toBeNull();
  return node as object;
}

describe('SearchField', () => {
  beforeEach(() => {
    renderSpy.mockClear();
    Object.values(Commands).forEach((command) => command.mockClear());
  });

  it('applies the defaults', () => {
    const tree = render(<SearchField />);

    const props = lastNativeProps();
    expect(props.initialText).toBe('');
    expect(props.placeholder).toBe('');
    expect(props.submitBehavior).toBe('blurAndSubmit');
    expect(props.interactivity).toBe('enabled');
    expect(props.autoFocus).toBe('none');
    expect(props.spokenLabel).toBe('');
    expect(props.trailingIcon.iconType).toBe('');
    expect(props.trailingIconTestID).toBe('');
    expect(props.trailingIconSpokenLabel).toBe('');
    expect(props.maxFontSizeMultiplier).toBe(0);
    expect(props.ios).toEqual({ cancelButton: 'never' });
    // Only the handlers that are wanted reach native
    expect(props.onFieldChange).toEqual(expect.any(Function));
    expect(props.onFieldSubmit).toBeUndefined();
    expect(props.onCancelPress).toBeUndefined();
    expect(props.onTrailingIconPress).toBeUndefined();

    act(() => tree.unmount());
  });

  it('maps the props to the native spec', () => {
    const onTrailingIconPress = jest.fn();
    render(
      <SearchField
        testID="search"
        defaultValue="cof"
        placeholder="Search"
        submitBehavior="submit"
        editable={false}
        autoFocus
        accessibilityLabel="Search transactions"
        trailingIcon={{
          ios: { type: 'sfSymbol', name: 'mic' },
          android: { type: 'drawable', name: 'mic' },
        }}
        trailingIconTestID="search-mic"
        trailingIconAccessibilityLabel="Dictate"
        onTrailingIconPress={onTrailingIconPress}
        tintColor="#ff0000"
        containerColor="#eeeeee"
        textColor="#111111"
        placeholderTextColor="#999999"
        maxFontSizeMultiplier={1.5}
        ios={{ showsCancelButton: 'while-editing' }}
      />
    );

    const props = lastNativeProps();
    expect(props.testID).toBe('search');
    expect(props.initialText).toBe('cof');
    expect(props.placeholder).toBe('Search');
    expect(props.submitBehavior).toBe('submit');
    expect(props.interactivity).toBe('disabled');
    expect(props.autoFocus).toBe('focus');
    expect(props.spokenLabel).toBe('Search transactions');
    expect(props.trailingIcon.iconType).toBe('sfSymbol');
    expect(props.trailingIcon.iconName).toBe('mic');
    expect(props.trailingIconTestID).toBe('search-mic');
    expect(props.trailingIconSpokenLabel).toBe('Dictate');
    expect(props.tintColor).toBe('#ff0000');
    expect(props.containerColor).toBe('#eeeeee');
    expect(props.textColor).toBe('#111111');
    expect(props.placeholderTextColor).toBe('#999999');
    expect(props.maxFontSizeMultiplier).toBe(1.5);
    expect(props.ios).toEqual({ cancelButton: 'whileEditing' });

    act(() => props.onTrailingIconPress({ nativeEvent: {} }));
    expect(onTrailingIconPress).toHaveBeenCalledTimes(1);
  });

  it('maps showsCancelButton true to an always-shown Cancel button', () => {
    render(<SearchField ios={{ showsCancelButton: true }} />);
    expect(lastNativeProps().ios).toEqual({ cancelButton: 'always' });
    render(<SearchField ios={{ showsCancelButton: false }} />);
    expect(lastNativeProps().ios).toEqual({ cancelButton: 'never' });
  });

  it('reports edits and pushes a controlled value with the latest count', () => {
    const onChangeText = jest.fn();
    const onChange = jest.fn();
    let setValue: (next: string) => void = () => {};
    function Controlled() {
      const [text, setText] = require('react').useState('');
      setValue = setText;
      return (
        <SearchField
          value={text}
          onChangeText={(next: string) => {
            onChangeText(next);
            setText(next);
          }}
          onChange={onChange}
        />
      );
    }
    const tree = render(<Controlled />);
    const node = nativeNode();

    act(() =>
      lastNativeProps().onFieldChange({
        nativeEvent: { text: 'tea', eventCount: 3 },
      })
    );
    expect(onChangeText).toHaveBeenCalledWith('tea');
    expect(onChange.mock.calls[0][0].nativeEvent).toEqual({
      text: 'tea',
      eventCount: 3,
    });
    // The value now matches what native has, so nothing is pushed back
    expect(Commands.setText).not.toHaveBeenCalled();

    // A value from JS goes down with the last event count native reported
    act(() => setValue('coffee'));
    expect(Commands.setText).toHaveBeenCalledWith(node, 3, 'coffee');
    act(() => tree.unmount());
  });

  it('routes focus, blur, submit and cancel, and tracks focus in the registry', () => {
    const onFocus = jest.fn();
    const onBlur = jest.fn();
    const onSubmitEditing = jest.fn();
    const onCancel = jest.fn();
    const ref = createRef<SearchFieldRef>();
    render(
      <SearchField
        ref={ref}
        onFocus={onFocus}
        onBlur={onBlur}
        onSubmitEditing={onSubmitEditing}
        onCancel={onCancel}
        ios={{ showsCancelButton: true }}
      />
    );
    const node = nativeNode();
    expect(TextInputState.isTextInput(node)).toBe(true);

    act(() => lastNativeProps().onFieldFocus({ nativeEvent: { text: '' } }));
    expect(onFocus).toHaveBeenCalledTimes(1);
    expect(ref.current?.isFocused()).toBe(true);
    expect(TextInputState.currentlyFocusedInput()).toBe(node);

    act(() =>
      lastNativeProps().onFieldSubmit({ nativeEvent: { text: 'tea' } })
    );
    expect(onSubmitEditing.mock.calls[0][0].nativeEvent.text).toBe('tea');

    act(() => lastNativeProps().onFieldBlur({ nativeEvent: { text: 'tea' } }));
    expect(onBlur).toHaveBeenCalledTimes(1);
    expect(ref.current?.isFocused()).toBe(false);
    expect(TextInputState.currentlyFocusedInput()).toBeNull();

    act(() => lastNativeProps().onCancelPress({ nativeEvent: { text: '' } }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('exposes focus, blur and clear through the ref', () => {
    const ref = createRef<SearchFieldRef>();
    render(<SearchField ref={ref} />);
    const node = nativeNode();

    act(() => ref.current?.focus());
    act(() => ref.current?.blur());
    act(() => ref.current?.clear());
    expect(Commands.focus).toHaveBeenCalledWith(node);
    expect(Commands.blur).toHaveBeenCalledWith(node);
    expect(Commands.clear).toHaveBeenCalledWith(node);
  });

  it('unregisters from the focus registry when it unmounts', () => {
    const tree = render(<SearchField />);
    const node = nativeNode();
    act(() => lastNativeProps().onFieldFocus({ nativeEvent: { text: '' } }));
    expect(TextInputState.currentlyFocusedInput()).toBe(node);
    act(() => tree.unmount());
    expect(TextInputState.isTextInput(node)).toBe(false);
    expect(TextInputState.currentlyFocusedInput()).toBeNull();
  });
});
