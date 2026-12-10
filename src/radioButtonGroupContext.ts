// radioButtonGroupContext.ts
//
// What a RadioButtonGroup gives the RadioButtons inside it. Internal: shared
// by the native, web and Jest RadioButtons.
import { createContext, useContext } from 'react';

export type RadioButtonGroupContextValue = {
  /** The group's chosen value; undefined / null = none. */
  value?: string | null;
  onValueChange?: (value: string) => void;
  /** A name the group's web inputs share, for the browser's arrow keys. */
  name: string;
};

export const RadioButtonGroupContext =
  createContext<RadioButtonGroupContextValue | null>(null);

/**
 * A RadioButton's `selected` and `onSelect`, filled in from the group around
 * it when it has a `value`. An explicit `selected` wins; the button's own
 * `onSelect` runs before the group's `onValueChange`.
 */
export function useRadioButtonSelection(props: {
  value?: string;
  selected?: boolean;
  onSelect?: () => void;
}): { selected: boolean; onSelect?: () => void; name?: string } {
  const group = useContext(RadioButtonGroupContext);
  const { value, selected, onSelect } = props;
  if (!group || value === undefined) {
    return { selected: !!selected, onSelect };
  }
  return {
    selected: selected ?? (group.value != null && group.value === value),
    onSelect: () => {
      onSelect?.();
      group.onValueChange?.(value);
    },
    name: group.name,
  };
}
