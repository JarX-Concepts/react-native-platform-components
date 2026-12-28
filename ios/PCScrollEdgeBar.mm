// PCScrollEdgeBar.mm
//
// An app's own header or footer over a scroll view's edge. On iOS 26 the view
// carries a UIScrollEdgeElementContainerInteraction, so the scroll view draws
// its edge effect under it as it does under UIKit's bars. The React children
// mount into this view as into a plain View.

#import "PCScrollEdgeBar.h"

#import <React/RCTFabricComponentsPlugins.h>
#import <React/RCTMountingTransactionObserving.h>

#import <react/renderer/components/PlatformComponentsViewSpec/ComponentDescriptors.h>
#import <react/renderer/components/PlatformComponentsViewSpec/Props.h>

#if __has_include(<PlatformComponents/PlatformComponents-Swift.h>)
#import <PlatformComponents/PlatformComponents-Swift.h>
#else
#import "PlatformComponents-Swift.h"
#endif

using namespace facebook::react;

@interface PCScrollEdgeBar () <RCTMountingTransactionObserving>
@end

static NSString *PCScrollEdgeBarString(const std::string &value) {
  return value.empty() ? @"" : [NSString stringWithUTF8String:value.c_str()];
}

@implementation PCScrollEdgeBar {
  PCScrollEdgeBarController *_controller;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider {
  return concreteComponentDescriptorProvider<PCScrollEdgeBarComponentDescriptor>();
}

- (instancetype)initWithFrame:(CGRect)frame {
  if (self = [super initWithFrame:frame]) {
    // Fabric views seed _props with their own defaults: RCTViewComponentView
    // asserts on it in debug builds of React Native core, and the first
    // updateProps would otherwise read the base ViewProps as these props.
    static const auto defaultProps = std::make_shared<const PCScrollEdgeBarProps>();
    _props = defaultProps;

    _controller = [[PCScrollEdgeBarController alloc] initWithHost:self];
  }
  return self;
}

- (void)updateProps:(Props::Shared const &)props
           oldProps:(Props::Shared const &)oldProps {
  const auto &newProps = *std::static_pointer_cast<const PCScrollEdgeBarProps>(props);
  const auto prevProps = std::static_pointer_cast<const PCScrollEdgeBarProps>(oldProps);

  [super updateProps:props oldProps:oldProps];

  if (!prevProps || newProps.edge != prevProps->edge) {
    _controller.edge = newProps.edge == "bottom" ? @"bottom" : @"top";
  }
  if (!prevProps || newProps.effectStyle != prevProps->effectStyle) {
    _controller.effectStyle = PCScrollEdgeBarString(newProps.effectStyle);
  }
  if (!prevProps || newProps.hideAtRest != prevProps->hideAtRest) {
    _controller.hideAtRest = newProps.hideAtRest;
  }
  // Last: linking applies the edge and style above
  if (!prevProps || newProps.scrollViewNativeID != prevProps->scrollViewNativeID) {
    _controller.scrollViewNativeID = PCScrollEdgeBarString(newProps.scrollViewNativeID);
  }
}

- (void)layoutSubviews {
  [super layoutSubviews];
  [_controller hostDidLayout];
}

- (void)didMoveToWindow {
  [super didMoveToWindow];
  [_controller hostDidMoveToWindow];
}

// A scroll view mounted in the same transaction as the bar's new id is in the
// window once the transaction has mounted; the controller looks again then
// if a lookup failed (#320).
- (void)mountingTransactionDidMount:(const MountingTransaction &)transaction
               withSurfaceTelemetry:(const SurfaceTelemetry &)surfaceTelemetry {
  [_controller hostTransactionDidMount];
}

- (void)prepareForRecycle {
  [super prepareForRecycle];
  [_controller prepareForRecycle];
}

@end

Class<RCTComponentViewProtocol> PCScrollEdgeBarCls(void) {
  return PCScrollEdgeBar.class;
}
