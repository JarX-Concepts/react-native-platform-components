import { I18nManager, StyleSheet, TextInput } from 'react-native';
import renderer, { act } from 'react-test-renderer';

import { TextField } from '../web/TextField';

afterEach(() => jest.restoreAllMocks());

function inputTextAlign(tree: ReturnType<typeof renderer.create>) {
  return StyleSheet.flatten(tree.root.findByType(TextInput).props.style)
    .textAlign;
}

it('keeps textAlign left and right physical in RTL, as react-native-web does', () => {
  // react-native-web keeps 'left' and 'right' physical (only 'start' and
  // 'end' follow the direction), so the web field passes them through
  jest.replaceProperty(I18nManager, 'isRTL', true);
  jest.replaceProperty(I18nManager, 'doLeftAndRightSwapInRTL', true);
  let tree: ReturnType<typeof renderer.create>;
  act(() => {
    tree = renderer.create(<TextField textAlign="left" />);
  });
  expect(inputTextAlign(tree!)).toBe('left');
  act(() => tree.update(<TextField textAlign="right" />));
  expect(inputTextAlign(tree!)).toBe('right');
  act(() => tree.update(<TextField textAlign="center" />));
  expect(inputTextAlign(tree!)).toBe('center');
  act(() => tree.unmount());
});
