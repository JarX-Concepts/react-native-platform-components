// RadioButtonGroup.tsx
import React, { useId, useMemo } from 'react';
import { View, type ViewProps } from 'react-native';

import { RadioButtonGroupContext } from './radioButtonGroupContext';

export interface RadioButtonGroupProps extends ViewProps {
  /**
   * Value of the chosen button (controlled). `undefined` / `null`: none
   * chosen yet. A `RadioButton` with a `value` inside the group is selected
   * when it matches, unless it sets `selected` itself.
   */
  value?: string | null;

  /**
   * Called with a button's `value` when the user picks it, after the
   * button's own `onSelect`.
   */
  onValueChange?: (value: string) => void;

  /**
   * Screen-reader name of the group, such as "Payment method": the
   * container's label, with `accessibilityRole="radiogroup"`.
   */
  accessibilityLabel?: string;

  /** Buttons and any other content, laid out like a `View`'s children. */
  children?: React.ReactNode;
}

/**
 * A container for `RadioButton`s laid out with other content between them
 * (cards, buttons, notes). It is a `View` with
 * `accessibilityRole="radiogroup"`, not a native control: it hands its
 * `value` / `onValueChange` to the `RadioButton`s with a `value` inside it,
 * at any depth, and on web gives their inputs one `name`, so the browser's
 * arrow keys move between them.
 */
export function RadioButtonGroup(
  props: RadioButtonGroupProps
): React.ReactElement {
  const { value, onValueChange, accessibilityLabel, children, ...viewProps } =
    props;
  const name = useId();
  const context = useMemo(
    () => ({ value, onValueChange, name }),
    [value, onValueChange, name]
  );
  return (
    <RadioButtonGroupContext.Provider value={context}>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={accessibilityLabel}
        {...viewProps}
      >
        {children}
      </View>
    </RadioButtonGroupContext.Provider>
  );
}
