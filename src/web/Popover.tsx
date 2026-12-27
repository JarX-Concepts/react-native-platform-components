// web/Popover.tsx
import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { View } from 'react-native';

import type { PopoverArrowDirection, PopoverProps } from '../Popover';
import { permittedDirections, popoverWidth } from '../popoverSupport';
import { useWebFont } from './shared';

// The library builds without the DOM types: the little of them used here
type Rect = {
  left: number;
  top: number;
  right: number;
  bottom: number;
  width: number;
  height: number;
};
type DOMElement = {
  getBoundingClientRect(): Rect;
  contains(other: unknown): boolean;
  focus?: (options?: { preventScroll?: boolean }) => void;
  querySelector?: (selector: string) => DOMElement | null;
};
type EventTarget = {
  addEventListener(
    type: string,
    listener: (event: never) => void,
    capture?: boolean
  ): void;
  removeEventListener(
    type: string,
    listener: (event: never) => void,
    capture?: boolean
  ): void;
};
type Doc = EventTarget & { activeElement?: DOMElement | null };
type Win = EventTarget & { innerWidth: number; innerHeight: number };

/** Space kept between the popover and the edges of the viewport. */
const MARGIN = 8;
/** How far the arrow sticks out, and so the gap between anchor and panel. */
const ARROW = 8;

const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

type Placement = {
  /** Where the arrow points: at the anchor */
  arrow: PopoverArrowDirection;
  left: number;
  top: number;
  /** The arrow's offset along the panel's edge */
  arrowOffset: number;
  maxHeight: number;
};

/**
 * Places a `width` x `height` panel next to `anchor` in a viewport of
 * `viewport`, on the first permitted side with room: below (arrow up), above
 * (arrow down), right (arrow left), left (arrow right); else on the
 * permitted side with the most room, its height capped to fit.
 */
export function placePopover(
  anchor: Rect,
  size: { width: number; height: number },
  viewport: { width: number; height: number },
  permitted: readonly PopoverArrowDirection[]
): Placement {
  const directions: PopoverArrowDirection[] = (
    ['up', 'down', 'left', 'right'] as const
  ).filter((d) => permitted.length === 0 || permitted.includes(d));
  const room: Record<PopoverArrowDirection, number> = {
    up: viewport.height - anchor.bottom - ARROW - MARGIN,
    down: anchor.top - ARROW - MARGIN,
    left: viewport.width - anchor.right - ARROW - MARGIN,
    right: anchor.left - ARROW - MARGIN,
  };
  const fits = (d: PopoverArrowDirection) =>
    d === 'up' || d === 'down' ? room[d] >= size.height : room[d] >= size.width;
  const arrow =
    directions.find(fits) ??
    directions.reduce((best, d) => (room[d] > room[best] ? d : best));
  const clamp = (value: number, min: number, max: number) =>
    Math.max(min, Math.min(value, max));

  if (arrow === 'up' || arrow === 'down') {
    const left = clamp(
      anchor.left + anchor.width / 2 - size.width / 2,
      MARGIN,
      Math.max(MARGIN, viewport.width - MARGIN - size.width)
    );
    const maxHeight = Math.max(0, room[arrow]);
    const height = Math.min(size.height, maxHeight);
    const top =
      arrow === 'up' ? anchor.bottom + ARROW : anchor.top - ARROW - height;
    return {
      arrow,
      left,
      top,
      arrowOffset: clamp(
        anchor.left + anchor.width / 2 - left,
        16,
        size.width - 16
      ),
      maxHeight,
    };
  }
  const maxHeight = Math.max(0, viewport.height - 2 * MARGIN);
  const height = Math.min(size.height, maxHeight);
  const top = clamp(
    anchor.top + anchor.height / 2 - height / 2,
    MARGIN,
    Math.max(MARGIN, viewport.height - MARGIN - height)
  );
  return {
    arrow,
    left:
      arrow === 'left'
        ? anchor.right + ARROW
        : anchor.left - ARROW - size.width,
    top,
    arrowOffset: clamp(anchor.top + anchor.height / 2 - top, 16, height - 16),
    maxHeight,
  };
}

/** The arrow: a square turned 45 degrees, half of it out of the panel. */
function arrowStyle(placement: Placement): Record<string, string | number> {
  const side = ARROW * Math.SQRT2;
  const base = {
    position: 'absolute',
    width: side,
    height: side,
    backgroundColor: 'Canvas',
    transform: 'rotate(45deg)',
    boxShadow: '0 0 0 1px color-mix(in srgb, CanvasText 12%, transparent)',
  };
  const along = placement.arrowOffset - side / 2;
  switch (placement.arrow) {
    case 'up':
      return { ...base, top: -side / 2, left: along };
    case 'down':
      return { ...base, bottom: -side / 2, left: along };
    case 'left':
      return { ...base, left: -side / 2, top: along };
    case 'right':
      return { ...base, right: -side / 2, top: along };
  }
}

/**
 * Renders its children; while `visible`, the content opens in a panel with
 * an arrow next to them, positioned in the viewport (`position: fixed`) on
 * the first permitted side with room, and placed again on resize and
 * scroll. It is a non-modal `role="dialog"`: focus moves into it (its first
 * focusable element, else the panel) and goes back to where it was when it
 * closes; Escape and a click outside call `onDismiss`.
 */
export function Popover(props: PopoverProps): React.ReactElement {
  const {
    visible,
    onDismiss,
    content,
    preferredWidth,
    maxHeight,
    permittedArrowDirections,
    adaptiveStyle,
    accessibilityLabel,
    children,
    ...viewProps
  } = props;

  const font = useWebFont();
  const anchorRef = useRef<DOMElement | null>(null);
  const panelRef = useRef<DOMElement | null>(null);
  const [placement, setPlacement] = useState<Placement | null>(null);
  const width = popoverWidth(preferredWidth);
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;
  const directionsKey = permittedDirections(permittedArrowDirections).join(',');
  const placeRef = useRef<() => void>(() => {});

  const place = useCallback(() => {
    const anchor = anchorRef.current;
    const panel = panelRef.current;
    const win = globalThis as unknown as Partial<Win>;
    if (!anchor || !panel || win.innerWidth === undefined) return;
    const contentHeight = panel.getBoundingClientRect().height;
    const next = placePopover(
      anchor.getBoundingClientRect(),
      {
        width: Math.min(width, win.innerWidth - 2 * MARGIN),
        height: contentHeight,
      },
      { width: win.innerWidth, height: win.innerHeight ?? 0 },
      directionsKey ? (directionsKey.split(',') as PopoverArrowDirection[]) : []
    );
    setPlacement((current) =>
      current &&
      current.arrow === next.arrow &&
      current.left === next.left &&
      current.top === next.top &&
      current.arrowOffset === next.arrowOffset &&
      current.maxHeight === next.maxHeight
        ? current
        : next
    );
  }, [width, directionsKey]);
  placeRef.current = place;

  // Placed before paint, and again when the content resizes
  useLayoutEffect(() => {
    if (!visible) {
      setPlacement(null);
      return;
    }
    place();
    const Observer = (
      globalThis as {
        ResizeObserver?: new (callback: () => void) => {
          observe(target: unknown): void;
          disconnect(): void;
        };
      }
    ).ResizeObserver;
    if (!Observer || !panelRef.current) return;
    const observer = new Observer(() => placeRef.current());
    observer.observe(panelRef.current);
    return () => observer.disconnect();
  }, [visible, place]);

  useEffect(() => {
    if (!visible) return;
    const win = globalThis as unknown as Partial<Win>;
    const doc = (globalThis as { document?: Doc }).document;
    if (!win.addEventListener || !doc) return;
    // Focus goes into the popover, and back to the trigger when it closes
    const previous = doc.activeElement ?? null;
    const panel = panelRef.current;
    const first = panel?.querySelector?.(FOCUSABLE) ?? panel;
    first?.focus?.({ preventScroll: true });

    const onKeyDown = (event: { key: string }) => {
      if (event.key === 'Escape') onDismissRef.current?.();
    };
    const onPointerDown = (event: { target: unknown }) => {
      const target = event.target;
      if (panelRef.current?.contains(target)) return;
      // A click on the anchor (the button that opens it) toggles it there
      if (anchorRef.current?.contains(target)) return;
      onDismissRef.current?.();
    };
    const onMove = () => placeRef.current();
    doc.addEventListener('keydown', onKeyDown);
    doc.addEventListener('pointerdown', onPointerDown, true);
    win.addEventListener('resize', onMove);
    win.addEventListener('scroll', onMove, true);
    return () => {
      doc.removeEventListener('keydown', onKeyDown);
      doc.removeEventListener('pointerdown', onPointerDown, true);
      win.removeEventListener?.('resize', onMove);
      win.removeEventListener?.('scroll', onMove, true);
      previous?.focus?.({ preventScroll: true });
    };
  }, [visible]);

  const heightCap = [maxHeight ?? 0, placement?.maxHeight ?? 0].filter(
    (h) => h > 0
  );

  return (
    <View
      {...viewProps}
      ref={(element: unknown) => {
        anchorRef.current = element as DOMElement | null;
      }}
    >
      {children}
      {visible ? (
        <div
          ref={(element) => {
            panelRef.current = element as unknown as DOMElement | null;
          }}
          role="dialog"
          aria-label={accessibilityLabel}
          tabIndex={-1}
          data-arrow={placement?.arrow}
          style={{
            position: 'fixed',
            left: placement?.left ?? 0,
            top: placement?.top ?? 0,
            // Measured, then shown where it goes
            visibility: placement ? 'visible' : 'hidden',
            zIndex: 1000,
            width,
            maxWidth: `calc(100vw - ${2 * MARGIN}px)`,
            maxHeight:
              heightCap.length > 0 ? Math.min(...heightCap) : undefined,
            display: 'flex',
            flexDirection: 'column',
            boxSizing: 'border-box',
            borderRadius: 12,
            backgroundColor: 'Canvas',
            color: 'CanvasText',
            fontFamily: font,
            boxShadow: '0 8px 32px rgba(0, 0, 0, 0.25)',
            outline: 'none',
          }}
        >
          {placement ? <div aria-hidden style={arrowStyle(placement)} /> : null}
          <div
            style={{
              position: 'relative',
              display: 'flex',
              flexDirection: 'column',
              minHeight: 0,
              borderRadius: 12,
              overflow: 'hidden',
              backgroundColor: 'Canvas',
            }}
          >
            {content}
          </div>
        </div>
      ) : null}
    </View>
  );
}
