// PCFloatingActionButton.mm

#import "PCFloatingActionButton.h"

#import <React/RCTComponentViewFactory.h>
#import <React/RCTConversions.h>
#import <React/RCTFabricComponentsPlugins.h>

#import <react/renderer/components/PlatformComponentsViewSpec/ComponentDescriptors.h>
#import <react/renderer/components/PlatformComponentsViewSpec/EventEmitters.h>
#import <react/renderer/components/PlatformComponentsViewSpec/Props.h>
#import <react/renderer/core/LayoutPrimitives.h>

#if __has_include(<PlatformComponents/PlatformComponents-Swift.h>)
#import <PlatformComponents/PlatformComponents-Swift.h>
#else
#import "PlatformComponents-Swift.h"
#endif

#import "PCFloatingActionButtonComponentDescriptors-custom.h"
#import "PCFloatingActionButtonShadowNode-custom.h"
#import "PCFloatingActionButtonState-custom.h"
#import "PCStateSizeRequest.h"
#import "PCLayoutDirection.h"

using namespace facebook::react;

namespace {
static inline NSString *NSStringFromStd(const std::string &s, NSString *fallback) {
  return s.empty() ? fallback : [NSString stringWithUTF8String:s.c_str()];
}

static inline bool IconEqual(
    const PCFloatingActionButtonIconStruct &a,
    const PCFloatingActionButtonIconStruct &b) {
  return a.iconType == b.iconType && a.iconName == b.iconName && a.iconRequest == b.iconRequest && a.iconUri == b.iconUri &&
         a.iconScale == b.iconScale && a.iconTinted == b.iconTinted;
}
} // namespace

@interface PCFloatingActionButton ()

- (void)updateMeasurements;

@end

@implementation PCFloatingActionButton {
  PCFloatingActionButtonView *_view;
  MeasuringPCFloatingActionButtonShadowNode::ConcreteState::Shared _state;
  platformcomponents::PCStateSizeRequest<PCFloatingActionButtonStateFrameSize> _sizeRequest;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider {
  return concreteComponentDescriptorProvider<MeasuringPCFloatingActionButtonComponentDescriptor>();
}

// Fabric hands an unmounted view to the next button that mounts. It would
// keep the last button's state (configuration, shrunk or extended, the linked
// ScrollView, the long press recognizer and action), and UIKit can animate
// from that look to the new one (#291). Every button gets its own view.
+ (BOOL)shouldBeRecycled {
  return NO;
}

- (instancetype)initWithFrame:(CGRect)frame {
  if (self = [super initWithFrame:frame]) {
    // Fabric views seed _props with their own defaults: RCTViewComponentView
    // asserts on it in debug builds of React Native core, and the first
    // updateProps would otherwise read the base ViewProps as the component's.
    static const auto defaultProps = std::make_shared<const PCFloatingActionButtonProps>();
    _props = defaultProps;

    _view = [PCFloatingActionButtonView new];
    self.contentView = _view;

    __weak __typeof(self) weakSelf = self;

    _view.onPress = ^{
      __typeof(self) strongSelf = weakSelf;
      if (!strongSelf) return;

      [strongSelf->_view.haptics performIn:strongSelf->_view];

      auto eventEmitter = std::static_pointer_cast<const PCFloatingActionButtonEventEmitter>(
          strongSelf->_eventEmitter);
      if (!eventEmitter) return;

      eventEmitter->onFabPress({});
    };

    _view.onLongPress = ^{
      __typeof(self) strongSelf = weakSelf;
      if (!strongSelf) return;

      // The haptic fires with the long press, as a context menu's does
      [strongSelf->_view.haptics performIn:strongSelf->_view];

      auto eventEmitter = std::static_pointer_cast<const PCFloatingActionButtonEventEmitter>(
          strongSelf->_eventEmitter);
      if (!eventEmitter) return;

      eventEmitter->onFabLongPress({});
    };

    _view.onNeedsRemeasure = ^{
      __typeof(self) strongSelf = weakSelf;
      if (!strongSelf) return;
      [strongSelf updateMeasurements];
    };
  }
  return self;
}

- (void)updateProps:(Props::Shared const &)props
           oldProps:(Props::Shared const &)oldProps {
  const auto &newProps = *std::static_pointer_cast<const PCFloatingActionButtonProps>(props);
  const auto prevProps = std::static_pointer_cast<const PCFloatingActionButtonProps>(oldProps);

  // icon: {iconType, iconName, iconUri, iconScale, iconTinted}
  if (!prevProps || !IconEqual(newProps.icon, prevProps->icon)) {
    const auto &icon = newProps.icon;
    [_view setIconWithType:NSStringFromStd(icon.iconType, @"")
                      name:NSStringFromStd(icon.iconName, @"")
                       request:NSStringFromStd(icon.iconRequest, @"")
                       uri:NSStringFromStd(icon.iconUri, @"")
                     scale:icon.iconScale
                    tinted:(icon.iconTinted != "false")];
  }

  if (!prevProps || newProps.size != prevProps->size) {
    _view.size = NSStringFromStd(newProps.size, @"regular");
  }

  // extended before the label, which shows in the state it gives
  if (!prevProps || newProps.extended != prevProps->extended) {
    _view.extended = newProps.extended != "false";
  }

  if (!prevProps || newProps.label != prevProps->label) {
    _view.label = NSStringFromStd(newProps.label, @"");
  }

  // Colors arrive as SharedColor (already processed by React Native)
  if (!prevProps || newProps.color != prevProps->color) {
    _view.containerColor = RCTUIColorFromSharedColor(newProps.color);
  }

  if (!prevProps || newProps.foregroundColor != prevProps->foregroundColor) {
    _view.foregroundColor = RCTUIColorFromSharedColor(newProps.foregroundColor);
  }

  if (!prevProps || newProps.interactivity != prevProps->interactivity) {
    _view.interactivity = NSStringFromStd(newProps.interactivity, @"enabled");
  }

  if (!prevProps || newProps.spokenLabel != prevProps->spokenLabel) {
    _view.spokenLabel = NSStringFromStd(newProps.spokenLabel, @"");
  }

  if (!prevProps || newProps.scrollViewNativeID != prevProps->scrollViewNativeID) {
    _view.scrollViewNativeID = NSStringFromStd(newProps.scrollViewNativeID, @"");
  }

  if (!prevProps || newProps.longPress != prevProps->longPress) {
    _view.longPressEnabled = newProps.longPress == "true";
  }

  if (!prevProps || newProps.longPressSpokenLabel != prevProps->longPressSpokenLabel) {
    _view.longPressSpokenLabel = NSStringFromStd(newProps.longPressSpokenLabel, @"");
  }

  if (!prevProps || newProps.haptics != prevProps->haptics) {
    _view.haptics.kind = NSStringFromStd(newProps.haptics, @"");
  }

  // ios: {colorScheme}
  if (!prevProps || newProps.ios.colorScheme != prevProps->ios.colorScheme) {
    _view.colorScheme = NSStringFromStd(newProps.ios.colorScheme, @"system");
  }

  const bool testIdChanged = !prevProps || newProps.testId != prevProps->testId;

  [super updateProps:props oldProps:oldProps];

  // testID belongs on the inner UIButton, which carries the label and takes
  // the touches; two views with one id would be ambiguous
  if (testIdChanged) {
    _view.buttonTestID = NSStringFromStd(newProps.testId, @"");
    self.accessibilityIdentifier = nil;
  }

  [self updateMeasurements];
}

#pragma mark - State (Measuring)

- (void)updateState:(const State::Shared &)state
           oldState:(const State::Shared &)oldState {
  _state = std::static_pointer_cast<const MeasuringPCFloatingActionButtonShadowNode::ConcreteState>(state);

  if (oldState == nullptr) {
    _sizeRequest.reset();
    [self updateMeasurements];
  }

  [super updateState:state oldState:oldState];
}

- (void)updateMeasurements {
  if (_state == nullptr) return;

  CGSize size = [_view sizeForLayoutWithConstrainedTo:CGSizeZero];

  PCFloatingActionButtonStateFrameSize next;
  next.frameSize = {(Float)size.width, (Float)size.height};
  _sizeRequest.send(_state, std::move(next));
}

- (void)updateLayoutMetrics:(const LayoutMetrics &)layoutMetrics
           oldLayoutMetrics:(const LayoutMetrics &)oldLayoutMetrics {
  [super updateLayoutMetrics:layoutMetrics oldLayoutMetrics:oldLayoutMetrics];
  platformcomponents::applyLayoutDirection(_view, layoutMetrics.layoutDirection);
}

@end

Class<RCTComponentViewProtocol> PCFloatingActionButtonCls(void) {
  return PCFloatingActionButton.class;
}
