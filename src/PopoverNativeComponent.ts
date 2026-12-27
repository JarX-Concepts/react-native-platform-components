// PopoverNativeComponent.ts
import type { HostComponent, ViewProps } from 'react-native';
import { codegenNativeComponent } from 'react-native';
import type {
  BubblingEventHandler,
  DirectEventHandler,
  Double,
} from './codegenTypes';

/**
 * The room native gives the content once it is presented: the width to lay
 * it out at and the most height it can show. 0 = no constraint (the
 * component's own `preferredWidth` / `maxHeight`).
 */
export type PopoverContentConstraintsEvent = Readonly<{
  width: Double;
  maxHeight: Double;
}>;

/** Visibility state (no booleans for codegen). */
export type PopoverVisible = 'open' | 'closed';

export interface PopoverNativeProps extends ViewProps {
  /** 'open' presents the popover, 'closed' dismisses it. */
  visible?: string; // PopoverVisible

  /** Width the content asks for, in points / dp; 0 = the default */
  preferredWidth?: Double;

  /** Most height the content takes, in points / dp; 0 = no cap */
  maxHeight?: Double;

  /**
   * Comma-separated arrow directions the popover may use:
   * 'up' | 'down' | 'left' | 'right'; '' = any
   */
  permittedArrowDirections?: string;

  /** How the popover adapts in compact width: 'sheet' | 'popover' */
  adaptiveStyle?: string;

  /** Fired when the user dismisses the popover (tap outside, swipe, back). */
  onDismiss?: BubblingEventHandler<Readonly<{}>>;

  /** Fired when the room for the content changes while it is presented. */
  onContentConstraints?: DirectEventHandler<PopoverContentConstraintsEvent>;

  /** Fired once the popover has gone from the screen, however it went. */
  onPresentationEnd?: DirectEventHandler<Readonly<{}>>;
}

export default codegenNativeComponent<PopoverNativeProps>(
  'PCPopover'
) as HostComponent<PopoverNativeProps>;
