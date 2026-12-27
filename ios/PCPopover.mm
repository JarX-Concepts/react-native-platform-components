// PCPopover.mm

#import "PCPopover.h"
#import "PCPopoverContent.h"

#import <React/RCTComponentViewFactory.h>
#import <React/RCTConversions.h>
#import <React/RCTFabricComponentsPlugins.h>

#import <react/renderer/components/PlatformComponentsViewSpec/ComponentDescriptors.h>
#import <react/renderer/components/PlatformComponentsViewSpec/EventEmitters.h>
#import <react/renderer/components/PlatformComponentsViewSpec/Props.h>

#if __has_include(<PlatformComponents/PlatformComponents-Swift.h>)
#import <PlatformComponents/PlatformComponents-Swift.h>
#else
#import "PlatformComponents-Swift.h"
#endif

using namespace facebook::react;

namespace {
static inline NSString *ToNSString(const std::string &value) {
  return value.empty() ? @"" : [NSString stringWithUTF8String:value.c_str()];
}
} // namespace

/// The Popover. Its children are the anchor, mounted in place, and the
/// content (a PCPopoverContent), whose container the PCPopoverView presents
/// in a popover pointing at the anchor.
@implementation PCPopover {
  PCPopoverView *_view;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider {
  return concreteComponentDescriptorProvider<PCPopoverComponentDescriptor>();
}

- (instancetype)initWithFrame:(CGRect)frame {
  if (self = [super initWithFrame:frame]) {
    // Fabric views seed _props with their own defaults: RCTViewComponentView
    // asserts on it in debug builds of React Native core, and the first
    // updateProps would otherwise read the base ViewProps as PCPopoverProps.
    static const auto defaultProps = std::make_shared<const PCPopoverProps>();
    _props = defaultProps;

    // Covers the component's frame without taking touches; the anchor
    // mounts next to it, and the popover points at it.
    _view = [PCPopoverView new];
    self.contentView = _view;

    __weak __typeof(self) weakSelf = self;

    _view.onDismiss = ^{
      __typeof(self) strongSelf = weakSelf;
      if (!strongSelf) return;
      auto eventEmitter =
          std::static_pointer_cast<const PCPopoverEventEmitter>(strongSelf->_eventEmitter);
      if (!eventEmitter) return;
      eventEmitter->onDismiss({});
    };

    _view.onContentConstraints = ^(double width, double maxHeight) {
      __typeof(self) strongSelf = weakSelf;
      if (!strongSelf) return;
      auto eventEmitter =
          std::static_pointer_cast<const PCPopoverEventEmitter>(strongSelf->_eventEmitter);
      if (!eventEmitter) return;
      eventEmitter->onContentConstraints({.width = width, .maxHeight = maxHeight});
    };

    _view.onPresentationEnd = ^{
      __typeof(self) strongSelf = weakSelf;
      if (!strongSelf) return;
      auto eventEmitter =
          std::static_pointer_cast<const PCPopoverEventEmitter>(strongSelf->_eventEmitter);
      if (!eventEmitter) return;
      eventEmitter->onPresentationEnd({});
    };
  }
  return self;
}

- (void)mountChildComponentView:(UIView<RCTComponentViewProtocol> *)childComponentView index:(NSInteger)index {
  [super mountChildComponentView:childComponentView index:index];
  if ([childComponentView isKindOfClass:[PCPopoverContent class]]) {
    PCPopoverContent *content = (PCPopoverContent *)childComponentView;
    _view.contentPlaceholder = content;
    _view.content = content.container;
  }
}

- (void)unmountChildComponentView:(UIView<RCTComponentViewProtocol> *)childComponentView index:(NSInteger)index {
  if (childComponentView == _view.contentPlaceholder) {
    _view.content = nil;
    _view.contentPlaceholder = nil;
  }
  [super unmountChildComponentView:childComponentView index:index];
}

- (void)updateProps:(Props::Shared const &)props
           oldProps:(Props::Shared const &)oldProps {
  const auto &newProps = *std::static_pointer_cast<const PCPopoverProps>(props);
  const auto prevProps = std::static_pointer_cast<const PCPopoverProps>(oldProps);

  if (!prevProps || newProps.permittedArrowDirections != prevProps->permittedArrowDirections) {
    _view.permittedArrowDirections = ToNSString(newProps.permittedArrowDirections);
  }

  if (!prevProps || newProps.adaptiveStyle != prevProps->adaptiveStyle) {
    _view.adaptiveStyle = newProps.adaptiveStyle.empty() ? @"sheet" : ToNSString(newProps.adaptiveStyle);
  }

  // visible last, so a popover opened by this update has the new props.
  // "open" | "closed"
  if (!prevProps || newProps.visible != prevProps->visible) {
    _view.visible = newProps.visible.empty() ? @"closed" : ToNSString(newProps.visible);
  }

  [super updateProps:props oldProps:oldProps];
}

- (void)finalizeUpdates:(RNComponentViewUpdateMask)updateMask {
  [super finalizeUpdates:updateMask];
  // The anchor may have moved: the popover follows it
  [_view anchorDidChange];
}

- (void)prepareForRecycle {
  [super prepareForRecycle];
  [_view resetForRecycle];
}

@end

Class<RCTComponentViewProtocol> PCPopoverCls(void) {
  return PCPopover.class;
}
