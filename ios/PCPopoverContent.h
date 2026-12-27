// PCPopoverContent.h

#import <React/RCTViewComponentView.h>
#import <UIKit/UIKit.h>

NS_ASSUME_NONNULL_BEGIN

@class PCPopoverContentView;

/// A Popover's content: its children mount into `container`, which the
/// parent PCPopover shows in the popover it presents.
@interface PCPopoverContent : RCTViewComponentView

@property (nonatomic, readonly) PCPopoverContentView *container;

@end

NS_ASSUME_NONNULL_END
