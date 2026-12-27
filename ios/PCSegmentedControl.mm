// PCSegmentedControl.mm

#import "PCSegmentedControl.h"

#import <React/RCTComponentViewFactory.h>
#import <React/RCTConversions.h>
#import <React/RCTFabricComponentsPlugins.h>
#import <React/RCTFont.h>

#import <react/renderer/components/PlatformComponentsViewSpec/ComponentDescriptors.h>
#import <react/renderer/components/PlatformComponentsViewSpec/EventEmitters.h>
#import <react/renderer/components/PlatformComponentsViewSpec/Props.h>
#import <react/renderer/core/LayoutPrimitives.h>

#if __has_include(<PlatformComponents/PlatformComponents-Swift.h>)
#import <PlatformComponents/PlatformComponents-Swift.h>
#else
#import "PlatformComponents-Swift.h"
#endif

#import "PCSegmentedControlComponentDescriptors-custom.h"
#import "PCSegmentedControlShadowNode-custom.h"
#import "PCSegmentedControlState-custom.h"
#import "PCLabelStyleFont.h"
#import "PCLayoutDirection.h"

using namespace facebook::react;

namespace {
static inline bool SegmentsEqual(
    const std::vector<facebook::react::PCSegmentedControlSegmentsStruct> &a,
    const std::vector<facebook::react::PCSegmentedControlSegmentsStruct> &b) {
  if (a.size() != b.size()) return false;
  for (size_t i = 0; i < a.size(); i++) {
    if (a[i].label != b[i].label) return false;
    if (a[i].value != b[i].value) return false;
    if (a[i].disabled != b[i].disabled) return false;
    if (a[i].iconType != b[i].iconType) return false;
    if (a[i].iconName != b[i].iconName) return false;
    if (a[i].iconRequest != b[i].iconRequest || a[i].iconUri != b[i].iconUri) return false;
    if (a[i].iconScale != b[i].iconScale) return false;
    if (a[i].iconTinted != b[i].iconTinted) return false;
    if (a[i].badge != b[i].badge) return false;
    if (a[i].accessibilityLabel != b[i].accessibilityLabel) return false;
    if (a[i].testID != b[i].testID) return false;
  }
  return true;
}

static inline NSString *NSStringFromStd(const std::string &s, NSString *fallback) {
  return s.empty() ? fallback : [NSString stringWithUTF8String:s.c_str()];
}

static inline bool LabelStyleEqual(
    const facebook::react::PCSegmentedControlLabelStyleStruct &a,
    const facebook::react::PCSegmentedControlLabelStyleStruct &b) {
  return a.fontFamily == b.fontFamily && a.fontSize == b.fontSize &&
         a.fontWeight == b.fontWeight && a.fontStyle == b.fontStyle;
}

/// The label font of a `labelStyle` over the control's titles at `weight`, or
/// nil when every field is unset so the control keeps the system font.
/// UISegmentedControl titles are 13pt, regular and medium when selected; a
/// lone fontWeight or fontStyle keeps that size, and without a fontWeight
/// each state keeps its weight.
static UIFont *FontFromLabelStyle(
    const facebook::react::PCSegmentedControlLabelStyleStruct &style,
    UIFontWeight weight) {
  return platformcomponents::PCLabelStyleFontOver([UIFont systemFontOfSize:13 weight:weight], style);
}
} // namespace

@interface PCSegmentedControl ()

- (void)updateMeasurements;

@end

@implementation PCSegmentedControl {
  PCSegmentedControlView *_view;
  MeasuringPCSegmentedControlShadowNode::ConcreteState::Shared _state;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider {
  return concreteComponentDescriptorProvider<
      MeasuringPCSegmentedControlComponentDescriptor>();
}

- (instancetype)initWithFrame:(CGRect)frame {
  if (self = [super initWithFrame:frame]) {
    // Fabric views seed _props with their own defaults: RCTViewComponentView
    // asserts on it in debug builds of React Native core, and the first
    // updateProps would otherwise read the base ViewProps as PCSegmentedControlProps.
    static const auto defaultProps = std::make_shared<const PCSegmentedControlProps>();
    _props = defaultProps;

    _view = [PCSegmentedControlView new];
    self.contentView = _view;

    __weak __typeof(self) weakSelf = self;

    _view.onSelect = ^(NSInteger index, NSString *value) {
      __typeof(self) strongSelf = weakSelf;
      if (!strongSelf) return;

      [strongSelf->_view.haptics performIn:strongSelf->_view];

      auto eventEmitter =
          std::static_pointer_cast<const PCSegmentedControlEventEmitter>(
              strongSelf->_eventEmitter);
      if (!eventEmitter) return;

      PCSegmentedControlEventEmitter::OnSelect payload = {
          .index = (int)index,
          .value = value.UTF8String,
      };

      eventEmitter->onSelect(payload);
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
  const auto &newProps =
      *std::static_pointer_cast<const PCSegmentedControlProps>(props);
  const auto prevProps =
      std::static_pointer_cast<const PCSegmentedControlProps>(oldProps);

  // segments: [{label, value, disabled, iconType, iconName, iconUri, iconScale,
  //             iconTinted, accessibilityLabel, testID}]
  if (!prevProps || !SegmentsEqual(newProps.segments, prevProps->segments)) {
    NSMutableArray *arr = [NSMutableArray new];
    for (const auto &seg : newProps.segments) {
      [arr addObject:@{
        @"label": NSStringFromStd(seg.label, @""),
        @"value": NSStringFromStd(seg.value, @""),
        @"disabled": NSStringFromStd(seg.disabled, @"enabled"),
        @"iconType": NSStringFromStd(seg.iconType, @""),
        @"iconName": NSStringFromStd(seg.iconName, @""),
        @"iconRequest": NSStringFromStd(seg.iconRequest, @""),
        @"iconUri": NSStringFromStd(seg.iconUri, @""),
        @"iconScale": @(seg.iconScale),
        @"iconTinted": NSStringFromStd(seg.iconTinted, @"true"),
        @"badge": NSStringFromStd(seg.badge, @""),
        @"accessibilityLabel": NSStringFromStd(seg.accessibilityLabel, @""),
        @"testID": NSStringFromStd(seg.testID, @""),
      }];
    }
    _view.segments = arr;
  }

  // labelVisibility: "auto" | "labeled" | "unlabeled"
  if (!prevProps || newProps.labelVisibility != prevProps->labelVisibility) {
    _view.labelVisibility = NSStringFromStd(newProps.labelVisibility, @"auto");
  }

  // selectedValue (default "")
  if (!prevProps || newProps.selectedValue != prevProps->selectedValue) {
    if (!newProps.selectedValue.empty()) {
      _view.selectedValue =
          [NSString stringWithUTF8String:newProps.selectedValue.c_str()];
    } else {
      _view.selectedValue = @""; // sentinel for no selection
    }
  }

  // interactivity: "enabled" | "disabled"
  if (!prevProps || newProps.interactivity != prevProps->interactivity) {
    if (!newProps.interactivity.empty()) {
      _view.interactivity =
          [NSString stringWithUTF8String:newProps.interactivity.c_str()];
    } else {
      _view.interactivity = @"enabled";
    }
  }

  // iOS-specific props
  const auto &newIos = newProps.ios;
  const auto &oldIos =
      prevProps ? prevProps->ios : PCSegmentedControlIosStruct{};

  if (!prevProps || newIos.momentary != oldIos.momentary) {
    _view.momentary = (newIos.momentary == "true");
  }

  if (!prevProps || newIos.apportionsSegmentWidthsByContent != oldIos.apportionsSegmentWidthsByContent) {
    _view.apportionsSegmentWidthsByContent = (newIos.apportionsSegmentWidthsByContent == "true");
  }

  // Colors arrive as SharedColor (already processed by React Native)
  if (!prevProps || newProps.selectedSegmentColor != prevProps->selectedSegmentColor) {
    _view.selectedSegmentColor = RCTUIColorFromSharedColor(newProps.selectedSegmentColor);
  }

  if (!prevProps || newProps.activeTintColor != prevProps->activeTintColor) {
    _view.activeTintColor = RCTUIColorFromSharedColor(newProps.activeTintColor);
  }

  if (!prevProps || newProps.inactiveTintColor != prevProps->inactiveTintColor) {
    _view.inactiveTintColor = RCTUIColorFromSharedColor(newProps.inactiveTintColor);
  }

  // labelStyle: {fontFamily, fontSize, fontWeight, fontStyle}
  if (!prevProps || !LabelStyleEqual(newProps.labelStyle, prevProps->labelStyle)) {
    _view.selectedLabelFont = FontFromLabelStyle(newProps.labelStyle, UIFontWeightMedium);
    _view.labelFont = FontFromLabelStyle(newProps.labelStyle, UIFontWeightRegular);
  }

  if (!prevProps || newProps.haptics != prevProps->haptics) {
    _view.haptics.kind = NSStringFromStd(newProps.haptics, @"");
  }

  if (!prevProps || newProps.controlMinHeight != prevProps->controlMinHeight) {
    _view.controlMinHeight = newProps.controlMinHeight;
  }

  if (!prevProps || newProps.badgeBackgroundColor != prevProps->badgeBackgroundColor) {
    _view.badgeBackgroundColor = RCTUIColorFromSharedColor(newProps.badgeBackgroundColor);
  }

  if (!prevProps || newProps.badgeTextColor != prevProps->badgeTextColor) {
    _view.badgeTextColor = RCTUIColorFromSharedColor(newProps.badgeTextColor);
  }

  [super updateProps:props oldProps:oldProps];

  // Update measurements when props change that affect layout
  [self updateMeasurements];
}

#pragma mark - State (Measuring)

- (void)updateState:(const State::Shared &)state
           oldState:(const State::Shared &)oldState {
  _state = std::static_pointer_cast<
      const MeasuringPCSegmentedControlShadowNode::ConcreteState>(state);

  if (oldState == nullptr) {
    // First time: compute initial size.
    [self updateMeasurements];
  }

  [super updateState:state oldState:oldState];
}

- (void)updateMeasurements {
  if (_state == nullptr)
    return;

  // The height at the width Yoga gave us (0 before the first layout: the
  // control's own width). The reported width is always the control's own.
  const CGFloat w = self.bounds.size.width > 1 ? self.bounds.size.width : 0;

  CGSize size = [_view sizeForLayoutWithConstrainedTo:CGSizeMake(w, 0)];

  PCSegmentedControlStateFrameSize next;
  next.frameSize = {(Float)size.width, (Float)size.height};
  _state->updateState(std::move(next));
}

#pragma mark - Touch target

// The control can be shorter than 44pt (UIKit's own height), and
// PCSegmentedControlView takes taps up to 44pt tall; let those through this
// view's bounds as well. The parent still has to contain the point.
- (BOOL)pointInside:(CGPoint)point withEvent:(UIEvent *)event {
  if ([super pointInside:point withEvent:event]) {
    return YES;
  }
  return [_view pointInside:[self convertPoint:point toView:_view] withEvent:event];
}

- (void)updateLayoutMetrics:(const LayoutMetrics &)layoutMetrics
           oldLayoutMetrics:(const LayoutMetrics &)oldLayoutMetrics {
  [super updateLayoutMetrics:layoutMetrics oldLayoutMetrics:oldLayoutMetrics];
  platformcomponents::applyLayoutDirection(_view, layoutMetrics.layoutDirection);
}

@end
