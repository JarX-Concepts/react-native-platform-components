// PCPopoverContent.mm

#import "PCPopoverContent.h"

#import <React/RCTConversions.h>
#import <React/RCTFabricComponentsPlugins.h>
#import <React/RCTSurfaceTouchHandler.h>

#import <react/renderer/components/PlatformComponentsViewSpec/ComponentDescriptors.h>
#import <react/renderer/components/PlatformComponentsViewSpec/Props.h>

#if __has_include(<PlatformComponents/PlatformComponents-Swift.h>)
#import <PlatformComponents/PlatformComponents-Swift.h>
#else
#import "PlatformComponents-Swift.h"
#endif

#import "PCPopoverContentComponentDescriptors-custom.h"

using namespace facebook::react;

/// A Popover's content. The React children mount into a container view
/// (PCPopoverContentView) that the parent PCPopover moves into the view
/// controller it presents; this view stays behind as an empty placeholder,
/// laid out where Yoga puts the content, at the content's size.
///
/// The container is outside the React root view while presented, so it has
/// a touch handler of its own, as <Modal>'s controller does. It reports
/// touches from the container's corner, and the content's shadow node is a
/// root (PCPopoverContentShadowNode-custom.h), so `measure` inside it agrees.
@implementation PCPopoverContent {
  PCPopoverContentView *_container;
  RCTSurfaceTouchHandler *_touchHandler;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider {
  return concreteComponentDescriptorProvider<PCPopoverContentRootComponentDescriptor>();
}

- (instancetype)initWithFrame:(CGRect)frame {
  if (self = [super initWithFrame:frame]) {
    // Fabric views seed _props with their own defaults: RCTViewComponentView
    // asserts on it in debug builds of React Native core, and the first
    // updateProps would otherwise read the base ViewProps as these props.
    static const auto defaultProps = std::make_shared<const PCPopoverContentProps>();
    _props = defaultProps;

    _container = [PCPopoverContentView new];
    _touchHandler = [RCTSurfaceTouchHandler new];
    [_touchHandler attachToView:_container];
  }
  return self;
}

- (PCPopoverContentView *)container {
  return _container;
}

// The children live in the container, wherever it is
- (void)mountChildComponentView:(UIView<RCTComponentViewProtocol> *)childComponentView index:(NSInteger)index {
  [_container insertSubview:childComponentView atIndex:index];
}

- (void)unmountChildComponentView:(UIView<RCTComponentViewProtocol> *)childComponentView index:(NSInteger)index {
  [childComponentView removeFromSuperview];
}

- (void)updateLayoutMetrics:(const LayoutMetrics &)layoutMetrics
           oldLayoutMetrics:(const LayoutMetrics &)oldLayoutMetrics {
  [super updateLayoutMetrics:layoutMetrics oldLayoutMetrics:oldLayoutMetrics];
  _container.contentSize = RCTCGSizeFromSize(layoutMetrics.frame.size);
}

/// The placeholder is empty: touches go through to the anchor under it.
- (UIView *)hitTest:(CGPoint)point withEvent:(UIEvent *)event {
  return nil;
}

- (void)prepareForRecycle {
  [super prepareForRecycle];
  [_container detach];
}

@end

Class<RCTComponentViewProtocol> PCPopoverContentCls(void) {
  return PCPopoverContent.class;
}
