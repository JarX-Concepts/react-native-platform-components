// popoverSupport.ts
//
// Helpers shared by the native and web Popover, kept out of Popover.tsx so
// the web entry point doesn't import the native component specs.
import type { PopoverArrowDirection } from './Popover';

/** UIKit's default popover width (`preferredContentSize`). */
export const POPOVER_DEFAULT_WIDTH = 320;

const ARROW_DIRECTIONS: readonly PopoverArrowDirection[] = [
  'up',
  'down',
  'left',
  'right',
];

/** The permitted directions, known ones only, in UIKit's order. */
export function permittedDirections(
  directions: readonly PopoverArrowDirection[] | undefined
): PopoverArrowDirection[] {
  if (!directions) return [];
  const known = ARROW_DIRECTIONS.filter((direction) =>
    directions.includes(direction)
  );
  if (__DEV__ && known.length === 0) {
    console.warn(
      '[Popover] permittedArrowDirections has no known direction; any direction is permitted.'
    );
  }
  return known;
}

/** The content's width: `preferredWidth` when set, else the default. */
export function popoverWidth(preferredWidth: number | undefined): number {
  return preferredWidth && preferredWidth > 0
    ? preferredWidth
    : POPOVER_DEFAULT_WIDTH;
}
