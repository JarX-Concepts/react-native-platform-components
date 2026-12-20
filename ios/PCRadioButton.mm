// PCRadioButton.mm

#import "PCRadioButton.h"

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

#import "PCRadioButtonComponentDescriptors-custom.h"
#import "PCRadioButtonShadowNode-custom.h"
#import "PCRadioButtonState-custom.h"
#import "PCStateSizeRequest.h"

using namespace facebook::react;

namespace {
static inline NSString *NSStringFromStd(const std::string &s, NSString *fallback) {
  return s.empty() ? fallback : [NSString stringWithUTF8String:s.c_str()];
}

static inline bool LabelStyleEqual(
    const PCRadioButtonLabelStyleStruct &a,
    const PCRadioButtonLabelStyleStruct &b) {
  return a.fontFamily == b.fontFamily && a.fontSize == b.fontSize &&
         a.fontWeight == b.fontWeight && a.fontStyle == b.fontStyle;
}

/// Builds the label font from RN-style font props, or nil when every field is
/// unset so the row keeps the body style. The font is built at the default
/// text size (the body style's size without a fontSize); the row scales it
/// with Dynamic Type, capped at maxFontSizeMultiplier.
static UIFont *FontFromLabelStyle(const PCRadioButtonLabelStyleStruct &style) {
  if (style.fontFamily.empty() && style.fontSize <= 0 &&
      style.fontWeight.empty() && style.fontStyle.empty()) {
    return nil;
  }
  UITraitCollection *defaultSize =
      [UITraitCollection traitCollectionWithPreferredContentSizeCategory:UIContentSizeCategoryLarge];
  return [RCTFont updateFont:[UIFont preferredFontForTextStyle:UIFontTextStyleBody
                                 compatibleWithTraitCollection:defaultSize]
                  withFamily:NSStringFromStd(style.fontFamily, nil)
                        size:style.fontSize > 0 ? @(style.fontSize) : nil
                      weight:NSStringFromStd(style.fontWeight, nil)
                       style:NSStringFromStd(style.fontStyle, nil)
                     variant:nil
             scaleMultiplier:1.0];
}
} // namespace

@interface PCRadioButton ()

- (void)updateMeasurements;

@end

@implementation PCRadioButton {
  PCRadioButtonView *_view;
  MeasuringPCRadioButtonShadowNode::ConcreteState::Shared _state;
  platformcomponents::PCStateSizeRequest<PCRadioButtonStateFrameSize> _sizeRequest;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider {
  return concreteComponentDescriptorProvider<MeasuringPCRadioButtonComponentDescriptor>();
}

- (instancetype)initWithFrame:(CGRect)frame {
  if (self = [super initWithFrame:frame]) {
    // Fabric views seed _props with their own defaults: RCTViewComponentView
    // asserts on it in debug builds of React Native core, and the first
    // updateProps would otherwise read the base ViewProps as PCRadioButtonProps.
    static const auto defaultProps = std::make_shared<const PCRadioButtonProps>();
    _props = defaultProps;

    _view = [PCRadioButtonView new];
    self.contentView = _view;

    __weak __typeof(self) weakSelf = self;

    _view.onSelect = ^{
      __typeof(self) strongSelf = weakSelf;
      if (!strongSelf) return;

      auto eventEmitter =
          std::static_pointer_cast<const PCRadioButtonEventEmitter>(strongSelf->_eventEmitter);
      if (!eventEmitter) return;

      eventEmitter->onRadioButtonSelect({.selected = true});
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
  const auto &newProps = *std::static_pointer_cast<const PCRadioButtonProps>(props);
  const auto prevProps = std::static_pointer_cast<const PCRadioButtonProps>(oldProps);

  // The row shows only the prop, so a pick the parent didn't take changes
  // nothing (selectedEventCount is for Android's own checking).
  if (!prevProps || newProps.selected != prevProps->selected) {
    _view.selected = newProps.selected;
  }

  if (!prevProps || newProps.label != prevProps->label) {
    _view.label = NSStringFromStd(newProps.label, @"");
  }

  if (!prevProps || newProps.description != prevProps->description) {
    _view.detail = NSStringFromStd(newProps.description, @"");
  }

  if (!prevProps || newProps.errorState != prevProps->errorState) {
    _view.errorState = NSStringFromStd(newProps.errorState, @"none");
  }

  if (!prevProps || newProps.interactivity != prevProps->interactivity) {
    _view.interactivity = NSStringFromStd(newProps.interactivity, @"enabled");
  }

  // controlPosition: Android and web only; the list's checkmark is trailing

  // Colors arrive as SharedColor (already processed by React Native)
  if (!prevProps || newProps.color != prevProps->color) {
    _view.color = RCTUIColorFromSharedColor(newProps.color);
  }

  // labelStyle: {fontFamily, fontSize, fontWeight, fontStyle}
  if (!prevProps || !LabelStyleEqual(newProps.labelStyle, prevProps->labelStyle)) {
    _view.labelFont = FontFromLabelStyle(newProps.labelStyle);
  }

  if (!prevProps || newProps.maxFontSizeMultiplier != prevProps->maxFontSizeMultiplier) {
    _view.maxFontSizeMultiplier = newProps.maxFontSizeMultiplier;
  }

  if (!prevProps || newProps.spokenLabel != prevProps->spokenLabel) {
    _view.spokenLabel = NSStringFromStd(newProps.spokenLabel, @"");
  }

  if (!prevProps || newProps.haptics != prevProps->haptics) {
    _view.haptics.kind = NSStringFromStd(newProps.haptics, @"");
  }

  const bool testIdChanged = !prevProps || newProps.testId != prevProps->testId;

  [super updateProps:props oldProps:oldProps];

  // testID belongs on the row, the element that carries the label, the
  // state and the touches; two views with one id would be ambiguous
  if (testIdChanged) {
    _view.testID = NSStringFromStd(newProps.testId, @"");
    self.accessibilityIdentifier = nil;
  }

  // Update measurements when props change that affect layout
  [self updateMeasurements];
}

#pragma mark - State (Measuring)

- (void)updateState:(const State::Shared &)state
           oldState:(const State::Shared &)oldState {
  _state = std::static_pointer_cast<const MeasuringPCRadioButtonShadowNode::ConcreteState>(state);

  if (oldState == nullptr) {
    // First time: compute initial size.
    _sizeRequest.reset();
    [self updateMeasurements];
  }

  [super updateState:state oldState:oldState];
}

- (void)updateLayoutMetrics:(const LayoutMetrics &)layoutMetrics
           oldLayoutMetrics:(const LayoutMetrics &)oldLayoutMetrics {
  [super updateLayoutMetrics:layoutMetrics oldLayoutMetrics:oldLayoutMetrics];
  // A new width changes how many lines the label wraps onto
  if (layoutMetrics.frame.size.width != oldLayoutMetrics.frame.size.width) {
    [self updateMeasurements];
  }
}

- (void)updateMeasurements {
  if (_state == nullptr)
    return;

  // The width of the label and the checkmark on one line, and the height at
  // the current width
  CGSize size = [_view sizeForLayoutWithConstrainedTo:CGSizeMake(self.bounds.size.width, 0)];

  PCRadioButtonStateFrameSize next;
  next.frameSize = {(Float)size.width, (Float)size.height};
  _sizeRequest.send(_state, std::move(next));
}

@end

Class<RCTComponentViewProtocol> PCRadioButtonCls(void) {
  return PCRadioButton.class;
}
