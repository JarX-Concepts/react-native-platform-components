// FormSectionContext.ts
//
// What a FormSection's rows tell the components inside them, on iOS only.
// A module of its own so components can read it without importing
// FormSection.

import { createContext, useContext, useId, useLayoutEffect } from 'react';
import type { ColorValue } from 'react-native';

/**
 * What a component in a row is, for the row's height:
 * - `'field'`: a TextField, which takes the row height as its
 *   `minFieldHeight`; the row adds no height of its own.
 * - `'touchTarget'`: a control at least UIKit's 44pt touch target tall
 *   (Checkbox and RadioGroup rows, an embedded SelectionMenu); the row adds
 *   the rest of its height.
 */
export type FormSectionRowContent = 'field' | 'touchTarget';

/** A line of the section footer, from `useFormSectionMessage`. */
export interface FormSectionMessageLine {
  /** Test identifier of the line's text, besides the section's own. */
  testID?: string;
}

export interface FormSectionRowContext {
  /** The section's `labelWidth`, the default for its TextFields. */
  labelWidth?: number;

  /** The native row height, the default `minFieldHeight` of its TextFields. */
  minFieldHeight: number;

  /**
   * The section's `colors.separator`, for the hairlines a component draws
   * between its own rows (RadioGroup); unset: the system separator color.
   */
  separatorColor?: ColorValue;

  /**
   * Called by a component when it mounts in the row, so the row sizes
   * itself for it. Returns the unregister function.
   */
  register: (content: FormSectionRowContent) => () => void;

  /**
   * Lists `message` in the section footer under the card, in the row's
   * place, under `id`; `null` takes it away.
   */
  showMessage: (
    id: string,
    message: string | null,
    line?: FormSectionMessageLine
  ) => void;
}

export const FormSectionContext = createContext<FormSectionRowContext | null>(
  null
);

/**
 * The FormSection row this component is in (iOS), registering it as
 * `content` (`null`: nothing to register); `null` outside a FormSection.
 */
export function useFormSectionRow(
  content: FormSectionRowContent | null
): FormSectionRowContext | null {
  const row = useContext(FormSectionContext);
  const register = row?.register;
  useLayoutEffect(
    () => (register && content ? register(content) : undefined),
    [register, content]
  );
  return row;
}

/** Options of `useFormSectionMessage`. */
export interface FormSectionMessageOptions {
  /**
   * Test identifier of the message's line in the section footer, besides
   * the section's `<testID>-message-<n>`: the field's own error testID, so
   * a test finds the message where it is shown.
   */
  testID?: string;
}

/**
 * Lists a row's validation message in the section footer, under the card,
 * as UIKit's inset grouped lists do: the row keeps its height. In an iOS
 * `FormSection` a non-empty `message` is shown there, in row order, for as
 * long as the component is mounted with it; `null`, `undefined` or `''`
 * shows nothing.
 *
 * Returns whether the section shows the message, so the component leaves
 * its own in-row text out. Outside an iOS `FormSection` (Android, web, no
 * section) it does nothing and returns `false`: show the message in the
 * row there.
 *
 * TextField, Checkbox and RadioGroup do this for a string `error`; use it
 * for your own fields.
 */
export function useFormSectionMessage(
  message: string | null | undefined,
  options?: FormSectionMessageOptions
): boolean {
  const row = useContext(FormSectionContext);
  const id = useId();
  const showMessage = row?.showMessage;
  const text = typeof message === 'string' && message !== '' ? message : null;
  const testID = options?.testID;
  useLayoutEffect(() => {
    if (showMessage == null || text == null) return undefined;
    showMessage(id, text, { testID });
    return () => showMessage(id, null);
  }, [showMessage, id, text, testID]);
  return showMessage != null && text != null;
}
