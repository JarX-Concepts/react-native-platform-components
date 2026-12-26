// PCButton.mm

#import "PCButton.h"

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

#import "PCButtonComponentDescriptors-custom.h"
#import "PCButtonShadowNode-custom.h"
#import "PCButtonState-custom.h"
#import "PCMenuItems.h"
#import "PCStateSizeRequest.h"

using namespace facebook::react;
using namespace platformcomponents;

namespace {
static inline NSString *NSStringFromStd(const std::string &s, NSString *fallback) {
  return s.empty() ? fallback : [NSString stringWithUTF8String:s.c_str()];
}

static inline bool IconEqual(const PCButtonIconStruct &a, const PCButtonIconStruct &b) {
  return a.iconType == b.iconType && a.iconName == b.iconName && a.iconRequest == b.iconRequest && a.iconUri == b.iconUri &&
         a.iconScale == b.iconScale && a.iconTinted == b.iconTinted;
}

static inline bool LabelStyleEqual(
    const PCButtonLabelStyleStruct &a,
    const PCButtonLabelStyleStruct &b) {
  return a.fontFamily == b.fontFamily && a.fontSize == b.fontSize &&
         a.fontWeight == b.fontWeight && a.fontStyle == b.fontStyle;
}

/// Builds the label font from RN-style font props, or nil when every field is
/// unset so the button keeps the configuration's font. The font is built at
/// the default text size (the body style's size without a fontSize); the view
/// scales it with Dynamic Type, capped at maxFontSizeMultiplier.
static UIFont *FontFromLabelStyle(const PCButtonLabelStyleStruct &style) {
  if (style.fontFamily.empty() && style.fontSize <= 0 &&
      style.fontWeight.empty() && style.fontStyle.empty()) {
    return nil;
  }
  // UIButton titles default to the body text style; start there so a lone
  // fontWeight or fontStyle doesn't change the size.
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

@interface PCButton ()

- (void)updateMeasurements;

@end

@implementation PCButton {
  PCButtonView *_view;
  MeasuringPCButtonShadowNode::ConcreteState::Shared _state;
  platformcomponents::PCStateSizeRequest<PCButtonStateFrameSize> _sizeRequest;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider {
  return concreteComponentDescriptorProvider<MeasuringPCButtonComponentDescriptor>();
}

// Fabric hands an unmounted view to the next button that mounts. It would
// keep the last button's UIButton state (configuration, menu, toggle, large
// content, menu callbacks still on their way), and UIKit can animate from that
// look to the new one (#291). Every button gets its own view.
+ (BOOL)shouldBeRecycled {
  return NO;
}

- (instancetype)initWithFrame:(CGRect)frame {
  if (self = [super initWithFrame:frame]) {
    // Fabric views seed _props with their own defaults: RCTViewComponentView
    // asserts on it in debug builds of React Native core, and the first
    // updateProps would otherwise read the base ViewProps as PCButtonProps.
    static const auto defaultProps = std::make_shared<const PCButtonProps>();
    _props = defaultProps;

    _view = [PCButtonView new];
    self.contentView = _view;

    __weak __typeof(self) weakSelf = self;

    _view.onPress = ^{
      __typeof(self) strongSelf = weakSelf;
      if (!strongSelf) return;

      [strongSelf->_view.haptics performIn:strongSelf->_view];

      auto eventEmitter =
          std::static_pointer_cast<const PCButtonEventEmitter>(strongSelf->_eventEmitter);
      if (!eventEmitter) return;

      eventEmitter->onButtonPress({});
    };

    _view.onSelectedChange = ^(BOOL selected) {
      __typeof(self) strongSelf = weakSelf;
      if (!strongSelf) return;

      auto eventEmitter =
          std::static_pointer_cast<const PCButtonEventEmitter>(strongSelf->_eventEmitter);
      if (!eventEmitter) return;

      eventEmitter->onSelectedChange({.selected = (bool)selected});
    };

    _view.onMenuSelect = ^(NSString *itemId, NSString *title) {
      __typeof(self) strongSelf = weakSelf;
      if (!strongSelf) return;

      auto eventEmitter =
          std::static_pointer_cast<const PCButtonEventEmitter>(strongSelf->_eventEmitter);
      if (!eventEmitter) return;

      eventEmitter->onMenuSelect({.id = itemId.UTF8String, .title = title.UTF8String});
    };

    _view.onMenuOpen = ^{
      __typeof(self) strongSelf = weakSelf;
      if (!strongSelf) return;

      auto eventEmitter =
          std::static_pointer_cast<const PCButtonEventEmitter>(strongSelf->_eventEmitter);
      if (!eventEmitter) return;

      eventEmitter->onMenuOpen({});
    };

    _view.onMenuClose = ^{
      __typeof(self) strongSelf = weakSelf;
      if (!strongSelf) return;

      auto eventEmitter =
          std::static_pointer_cast<const PCButtonEventEmitter>(strongSelf->_eventEmitter);
      if (!eventEmitter) return;

      eventEmitter->onMenuClose({});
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
  const auto &newProps = *std::static_pointer_cast<const PCButtonProps>(props);
  const auto prevProps = std::static_pointer_cast<const PCButtonProps>(oldProps);

  if (!prevProps || newProps.label != prevProps->label) {
    _view.label = NSStringFromStd(newProps.label, @"");
  }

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

  if (!prevProps || newProps.iconPosition != prevProps->iconPosition) {
    _view.iconPosition = NSStringFromStd(newProps.iconPosition, @"leading");
  }

  if (!prevProps || newProps.variant != prevProps->variant) {
    _view.variant = NSStringFromStd(newProps.variant, @"filled");
  }

  if (!prevProps || newProps.size != prevProps->size) {
    _view.size = NSStringFromStd(newProps.size, @"small");
  }

  if (!prevProps || newProps.shape != prevProps->shape) {
    _view.shape = NSStringFromStd(newProps.shape, @"");
  }

  if (!prevProps || newProps.cornerRadius != prevProps->cornerRadius) {
    _view.cornerRadius = newProps.cornerRadius;
  }

  if (!prevProps || newProps.interactivity != prevProps->interactivity) {
    _view.interactivity = NSStringFromStd(newProps.interactivity, @"enabled");
  }

  if (!prevProps || newProps.loading != prevProps->loading) {
    _view.loading = newProps.loading == "true";
  }

  // Colors arrive as SharedColor (already processed by React Native)
  if (!prevProps || newProps.color != prevProps->color) {
    _view.containerColor = RCTUIColorFromSharedColor(newProps.color);
  }

  if (!prevProps || newProps.foregroundColor != prevProps->foregroundColor) {
    _view.foregroundColor = RCTUIColorFromSharedColor(newProps.foregroundColor);
  }

  if (!prevProps || newProps.disabledColor != prevProps->disabledColor) {
    _view.disabledContainerColor = RCTUIColorFromSharedColor(newProps.disabledColor);
  }

  if (!prevProps || newProps.disabledForegroundColor != prevProps->disabledForegroundColor) {
    _view.disabledForegroundColor = RCTUIColorFromSharedColor(newProps.disabledForegroundColor);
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

  // selected: '' (not a toggle) | 'true' | 'false'. Applied again after
  // every onSelectedChange (selectedEventCount), so a toggle JS didn't take
  // goes back.
  if (!prevProps || newProps.selected != prevProps->selected ||
      newProps.selectedEventCount != prevProps->selectedEventCount) {
    [_view syncSelected:NSStringFromStd(newProps.selected, @"")];
  }

  // menu: the flattened menu items
  if (!prevProps || !PCMenuItemsEqual(newProps.menu, prevProps->menu)) {
    _view.menuItems = PCMenuItemsToArray(newProps.menu);
  }

  // ios: {symbolEffect, symbolEffectTrigger, colorScheme}
  if (!prevProps || newProps.ios.symbolEffect != prevProps->ios.symbolEffect ||
      newProps.ios.symbolEffectTrigger != prevProps->ios.symbolEffectTrigger) {
    [_view setSymbolEffect:NSStringFromStd(newProps.ios.symbolEffect, @"")
                   trigger:NSStringFromStd(newProps.ios.symbolEffectTrigger, @"")];
  }

  if (!prevProps || newProps.ios.colorScheme != prevProps->ios.colorScheme) {
    _view.colorScheme = NSStringFromStd(newProps.ios.colorScheme, @"system");
  }

  if (!prevProps || newProps.haptics != prevProps->haptics) {
    _view.haptics.kind = NSStringFromStd(newProps.haptics, @"");
  }

  // androidRippleColor / androidStrokeColor: Android only

  const bool testIdChanged = !prevProps || newProps.testId != prevProps->testId;

  [super updateProps:props oldProps:oldProps];

  // testID belongs on the inner UIButton, which carries the label (the title
  // or spokenLabel) and takes the touches; two views with one id would be
  // ambiguous
  if (testIdChanged) {
    _view.buttonTestID = NSStringFromStd(newProps.testId, @"");
    self.accessibilityIdentifier = nil;
  }

  // Update measurements when props change that affect layout
  [self updateMeasurements];
}

#pragma mark - State (Measuring)

- (void)updateLayoutMetrics:(const LayoutMetrics &)layoutMetrics
           oldLayoutMetrics:(const LayoutMetrics &)oldLayoutMetrics {
  [super updateLayoutMetrics:layoutMetrics oldLayoutMetrics:oldLayoutMetrics];
  // A new width changes how many lines the title wraps onto
  if (layoutMetrics.frame.size.width != oldLayoutMetrics.frame.size.width) {
    [self updateMeasurements];
  }
}

- (void)updateState:(const State::Shared &)state
           oldState:(const State::Shared &)oldState {
  _state = std::static_pointer_cast<const MeasuringPCButtonShadowNode::ConcreteState>(state);

  if (oldState == nullptr) {
    // First time: compute initial size.
    _sizeRequest.reset();
    [self updateMeasurements];
  }

  [super updateState:state oldState:oldState];
}

- (void)updateMeasurements {
  if (_state == nullptr)
    return;

  // The width of the button with its title on one line, and the height at
  // the current width (a long title wraps when Yoga narrows the button)
  CGSize size = [_view sizeForLayoutWithConstrainedTo:CGSizeMake(self.bounds.size.width, 0)];

  PCButtonStateFrameSize next;
  next.frameSize = {(Float)size.width, (Float)size.height};
  _sizeRequest.send(_state, std::move(next));
}

@end

Class<RCTComponentViewProtocol> PCButtonCls(void) {
  return PCButton.class;
}
