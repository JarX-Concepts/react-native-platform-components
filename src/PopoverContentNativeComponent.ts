// PopoverContentNativeComponent.ts
import type { HostComponent, ViewProps } from 'react-native';
import { codegenNativeComponent } from 'react-native';

/**
 * The content of a Popover. Its children mount into a native container that
 * the parent PCPopover moves into the presented popover (a view controller
 * on iOS, a popup window or bottom sheet on Android); this view itself stays
 * behind, empty, as the content's place in the layout. Its shadow node is a
 * root (see shared/PCPopoverContentShadowNode-custom.h), so the content
 * measures itself from the popover's corner, where the touches are reported.
 */
export interface PopoverContentNativeProps extends ViewProps {}

export default codegenNativeComponent<PopoverContentNativeProps>(
  'PCPopoverContent'
) as HostComponent<PopoverContentNativeProps>;
