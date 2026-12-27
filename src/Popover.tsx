// Popover.tsx
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  StyleSheet,
  type NativeSyntheticEvent,
  type ViewProps,
} from 'react-native';

import NativePopover, {
  type PopoverContentConstraintsEvent,
} from './PopoverNativeComponent';
import NativePopoverContent from './PopoverContentNativeComponent';
import { permittedDirections, popoverWidth } from './popoverSupport';

/**
 * A direction the popover's arrow may point, as UIKit names them: `'up'`
 * puts the popover below its anchor, `'down'` above it, `'left'` to its
 * right and `'right'` to its left.
 */
export type PopoverArrowDirection = 'up' | 'down' | 'left' | 'right';

/**
 * What the popover becomes in compact width (an iPhone, an Android phone,
 * an iPad app in a narrow split):
 * - `'sheet'`: a sheet sized to the content. iOS: the sheet UIKit adapts a
 *   popover to (`UISheetPresentationController`, with a detent fitted to
 *   the content). Android: a Material 3 modal bottom sheet.
 * - `'popover'`: stays an anchored popover. iOS: the popover with its arrow
 *   (`adaptivePresentationStyle` `.none`). Android: the anchored popup.
 */
export type PopoverAdaptiveStyle = 'sheet' | 'popover';

export interface PopoverProps extends ViewProps {
  /**
   * Whether the popover is presented. Controlled: set it back to `false` in
   * `onDismiss`. Setting it to `false` while the popover is up dismisses it
   * without a callback.
   */
  visible: boolean;

  /**
   * Called when the user dismisses the popover: a tap outside it, a swipe
   * down on a sheet, the back button, or the VoiceOver escape gesture. Set
   * `visible` to `false`.
   */
  onDismiss?: () => void;

  /**
   * What the popover shows: any React content, laid out at the popover's
   * width (`preferredWidth`, or the sheet's width), as tall as it is, up to
   * `maxHeight` and the room on screen. Put long content in a `ScrollView`
   * (with `nestedScrollEnabled` on Android, so it scrolls inside a bottom
   * sheet), and give the views around it `flexShrink: 1`: they shrink to
   * the height cap, and the list scrolls in the room left. Mounted while
   * the popover is presented, and unmounted once it has gone.
   */
  content: React.ReactNode;

  /**
   * Width of the content in a popover, in points (dp on Android); the
   * screen's width caps it. Default 320. A sheet's content takes the
   * sheet's width.
   */
  preferredWidth?: number;

  /**
   * Most height of the content, in points (dp on Android). Default: the room
   * on screen.
   */
  maxHeight?: number;

  /**
   * Where the popover may sit, by the direction of its arrow. See
   * {@link PopoverArrowDirection}. Default: any; UIKit picks the side with
   * the most room, Android and the web prefer below, then above. Android
   * popups and sheets have no arrow; the directions only choose the side.
   */
  permittedArrowDirections?: readonly PopoverArrowDirection[];

  /**
   * What the popover becomes in compact width. Default `'sheet'`. See
   * {@link PopoverAdaptiveStyle}. The web always shows the popover.
   */
  adaptiveStyle?: PopoverAdaptiveStyle;

  /**
   * The anchor, rendered in place: the popover points at these views (for
   * example the toolbar button that opens it).
   */
  children?: React.ReactNode;

  /** Test identifier of the anchor's wrapper */
  testID?: string;
}

type Constraints = { width: number; maxHeight: number };

const NO_CONSTRAINTS: Constraints = { width: 0, maxHeight: 0 };

export function Popover(props: PopoverProps): React.ReactElement {
  const {
    visible,
    onDismiss,
    content,
    preferredWidth,
    maxHeight,
    permittedArrowDirections,
    adaptiveStyle,
    children,
    ...viewProps
  } = props;

  // The content is mounted while the popover is presented and until native
  // reports it gone, so it stays on screen through the dismissal animation.
  const [mounted, setMounted] = useState(visible);
  if (visible && !mounted) setMounted(true);
  const visibleRef = useRef(visible);
  // Native reported the presentation gone while `visible` was still true
  // (a user dismissal: onPresentationEnd can arrive before the app's
  // onDismiss handler has set `visible` to false)
  const endedRef = useRef(false);
  useEffect(() => {
    visibleRef.current = visible;
    if (visible) {
      endedRef.current = false;
    } else if (endedRef.current) {
      endedRef.current = false;
      setMounted(false);
    }
  }, [visible]);

  // The room native reports for the presented content (a sheet's width, the
  // height on screen); none until it is presented.
  const [constraints, setConstraints] = useState<Constraints>(NO_CONSTRAINTS);

  const handleConstraints = useCallback(
    (event: NativeSyntheticEvent<PopoverContentConstraintsEvent>) => {
      const { width, maxHeight: height } = event.nativeEvent;
      setConstraints((current) =>
        current.width === width && current.maxHeight === height
          ? current
          : { width, maxHeight: height }
      );
    },
    []
  );

  const handlePresentationEnd = useCallback(() => {
    setConstraints(NO_CONSTRAINTS);
    if (visibleRef.current) {
      endedRef.current = true;
    } else {
      setMounted(false);
    }
  }, []);

  const handleDismiss = useCallback(() => onDismiss?.(), [onDismiss]);

  const width =
    constraints.width > 0 ? constraints.width : popoverWidth(preferredWidth);
  const caps = [maxHeight ?? 0, constraints.maxHeight].filter((h) => h > 0);
  const contentHeightCap = caps.length > 0 ? Math.min(...caps) : undefined;

  return (
    <NativePopover
      visible={visible ? 'open' : 'closed'}
      preferredWidth={preferredWidth ?? 0}
      maxHeight={maxHeight ?? 0}
      permittedArrowDirections={permittedDirections(
        permittedArrowDirections
      ).join(',')}
      adaptiveStyle={adaptiveStyle ?? 'sheet'}
      onDismiss={handleDismiss}
      onContentConstraints={handleConstraints}
      onPresentationEnd={handlePresentationEnd}
      {...viewProps}
    >
      {children}
      {mounted ? (
        <NativePopoverContent
          // The content's place in the layout: out of the flow, at the
          // popover's width. Native shows its children in the popover, and
          // this view stays behind empty, letting touches through.
          collapsable={false}
          pointerEvents="box-none"
          style={[styles.content, { width, maxHeight: contentHeightCap }]}
        >
          {content}
        </NativePopoverContent>
      ) : null}
    </NativePopover>
  );
}

const styles = StyleSheet.create({
  content: {
    position: 'absolute',
    left: 0,
    top: 0,
    overflow: 'hidden',
  },
});
