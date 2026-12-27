// PCSearchField.mm

#import "PCSearchField.h"

#import <React/RCTComponentViewFactory.h>
#import <React/RCTConversions.h>
#import <React/RCTFabricComponentsPlugins.h>

#import <react/renderer/components/PlatformComponentsViewSpec/ComponentDescriptors.h>
#import <react/renderer/components/PlatformComponentsViewSpec/EventEmitters.h>
#import <react/renderer/components/PlatformComponentsViewSpec/Props.h>
#import <react/renderer/components/PlatformComponentsViewSpec/RCTComponentViewHelpers.h>
#import <react/renderer/core/LayoutPrimitives.h>

#if __has_include(<PlatformComponents/PlatformComponents-Swift.h>)
#import <PlatformComponents/PlatformComponents-Swift.h>
#else
#import "PlatformComponents-Swift.h"
#endif

#import "PCSearchFieldComponentDescriptors-custom.h"
#import "PCSearchFieldShadowNode-custom.h"
#import "PCSearchFieldState-custom.h"
#import "PCStateSizeRequest.h"

using namespace facebook::react;

namespace {
static inline NSString *NSStringFromStd(const std::string &s, NSString *fallback) {
  return s.empty() ? fallback : [NSString stringWithUTF8String:s.c_str()];
}

static inline bool IconEqual(const PCSearchFieldTrailingIconStruct &a, const PCSearchFieldTrailingIconStruct &b) {
  return a.iconType == b.iconType && a.iconName == b.iconName && a.iconRequest == b.iconRequest && a.iconUri == b.iconUri &&
         a.iconScale == b.iconScale && a.iconTinted == b.iconTinted;
}
} // namespace

@interface PCSearchField () <RCTPCSearchFieldViewProtocol>

- (void)updateMeasurements;

@end

@implementation PCSearchField {
  PCSearchFieldView *_view;
  MeasuringPCSearchFieldShadowNode::ConcreteState::Shared _state;
  platformcomponents::PCStateSizeRequest<PCSearchFieldStateFrameSize> _sizeRequest;
  // While updateProps applies the props: the view's own remeasure requests
  // wait for the one at the end.
  BOOL _applyingProps;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider {
  return concreteComponentDescriptorProvider<MeasuringPCSearchFieldComponentDescriptor>();
}

// A first responder with typed text is not something to hand to another
// element; keep every field its own view.
+ (BOOL)shouldBeRecycled {
  return NO;
}

- (instancetype)initWithFrame:(CGRect)frame {
  if (self = [super initWithFrame:frame]) {
    // Fabric views seed _props with their own defaults: RCTViewComponentView
    // asserts on it in debug builds of React Native core, and the first
    // updateProps would otherwise read the base ViewProps as PCSearchFieldProps.
    static const auto defaultProps = std::make_shared<const PCSearchFieldProps>();
    _props = defaultProps;

    _view = [PCSearchFieldView new];
    self.contentView = _view;

    __weak __typeof(self) weakSelf = self;

    _view.onChange = ^(NSString *text, NSInteger eventCount) {
      __typeof(self) strongSelf = weakSelf;
      if (!strongSelf) return;
      auto eventEmitter =
          std::static_pointer_cast<const PCSearchFieldEventEmitter>(strongSelf->_eventEmitter);
      if (!eventEmitter) return;
      PCSearchFieldEventEmitter::OnFieldChange payload = {
          .text = text.UTF8String,
          .eventCount = (int)eventCount,
      };
      eventEmitter->onFieldChange(payload);
    };

    _view.onFocusChange = ^(BOOL focused, NSString *text) {
      __typeof(self) strongSelf = weakSelf;
      if (!strongSelf) return;
      auto eventEmitter =
          std::static_pointer_cast<const PCSearchFieldEventEmitter>(strongSelf->_eventEmitter);
      if (!eventEmitter) return;
      if (focused) {
        eventEmitter->onFieldFocus({.text = text.UTF8String});
      } else {
        eventEmitter->onFieldBlur({.text = text.UTF8String});
      }
    };

    _view.onSubmit = ^(NSString *text) {
      __typeof(self) strongSelf = weakSelf;
      if (!strongSelf) return;
      auto eventEmitter =
          std::static_pointer_cast<const PCSearchFieldEventEmitter>(strongSelf->_eventEmitter);
      if (!eventEmitter) return;
      eventEmitter->onFieldSubmit({.text = text.UTF8String});
    };

    _view.onCancel = ^(NSString *text) {
      __typeof(self) strongSelf = weakSelf;
      if (!strongSelf) return;
      auto eventEmitter =
          std::static_pointer_cast<const PCSearchFieldEventEmitter>(strongSelf->_eventEmitter);
      if (!eventEmitter) return;
      eventEmitter->onCancelPress({.text = text.UTF8String});
    };

    _view.onTrailingIconPress = ^{
      __typeof(self) strongSelf = weakSelf;
      if (!strongSelf) return;
      auto eventEmitter =
          std::static_pointer_cast<const PCSearchFieldEventEmitter>(strongSelf->_eventEmitter);
      if (!eventEmitter) return;
      eventEmitter->onTrailingIconPress({});
    };

    _view.onNeedsRemeasure = ^{
      __typeof(self) strongSelf = weakSelf;
      if (!strongSelf || strongSelf->_applyingProps) return;
      [strongSelf updateMeasurements];
    };
  }
  return self;
}

- (void)updateProps:(Props::Shared const &)props
           oldProps:(Props::Shared const &)oldProps {
  _applyingProps = YES;
  const auto &newProps = *std::static_pointer_cast<const PCSearchFieldProps>(props);
  const auto prevProps = std::static_pointer_cast<const PCSearchFieldProps>(oldProps);

  // The bar or the field first: the other props apply to the one in use
  if (!prevProps || newProps.ios.cancelButton != prevProps->ios.cancelButton) {
    _view.cancelButton = NSStringFromStd(newProps.ios.cancelButton, @"never");
  }

  // Only the first value counts; later text arrives through setText
  if (!prevProps || newProps.initialText != prevProps->initialText) {
    [_view applyInitialText:NSStringFromStd(newProps.initialText, @"")];
  }

  if (!prevProps || newProps.placeholder != prevProps->placeholder) {
    _view.placeholder = NSStringFromStd(newProps.placeholder, @"");
  }

  if (!prevProps || newProps.submitBehavior != prevProps->submitBehavior) {
    _view.submitBehavior = NSStringFromStd(newProps.submitBehavior, @"blurAndSubmit");
  }

  if (!prevProps || newProps.interactivity != prevProps->interactivity) {
    _view.interactivity = NSStringFromStd(newProps.interactivity, @"enabled");
  }

  if (!prevProps || newProps.spokenLabel != prevProps->spokenLabel) {
    _view.spokenLabel = NSStringFromStd(newProps.spokenLabel, @"");
  }

  if (!prevProps || !IconEqual(newProps.trailingIcon, prevProps->trailingIcon)) {
    const auto &icon = newProps.trailingIcon;
    [_view setTrailingIconWithType:NSStringFromStd(icon.iconType, @"")
                              name:NSStringFromStd(icon.iconName, @"")
                           request:NSStringFromStd(icon.iconRequest, @"")
                               uri:NSStringFromStd(icon.iconUri, @"")
                             scale:icon.iconScale
                            tinted:(icon.iconTinted != "false")];
  }

  if (!prevProps || newProps.trailingIconTestID != prevProps->trailingIconTestID) {
    _view.trailingIconTestID = NSStringFromStd(newProps.trailingIconTestID, @"");
  }
  if (!prevProps || newProps.trailingIconSpokenLabel != prevProps->trailingIconSpokenLabel) {
    _view.trailingIconSpokenLabel = NSStringFromStd(newProps.trailingIconSpokenLabel, @"");
  }

  // Colors arrive as SharedColor (already processed by React Native)
  if (!prevProps || newProps.tintColor != prevProps->tintColor) {
    _view.accentColor = RCTUIColorFromSharedColor(newProps.tintColor);
  }
  if (!prevProps || newProps.containerColor != prevProps->containerColor) {
    _view.containerColor = RCTUIColorFromSharedColor(newProps.containerColor);
  }
  if (!prevProps || newProps.textColor != prevProps->textColor) {
    _view.textColor = RCTUIColorFromSharedColor(newProps.textColor);
  }
  if (!prevProps || newProps.placeholderTextColor != prevProps->placeholderTextColor) {
    _view.placeholderTextColor = RCTUIColorFromSharedColor(newProps.placeholderTextColor);
  }

  if (!prevProps || newProps.maxFontSizeMultiplier != prevProps->maxFontSizeMultiplier) {
    _view.maxFontSizeMultiplier = newProps.maxFontSizeMultiplier;
  }

  // autoFocus last, once the field is configured
  if (!prevProps || newProps.autoFocus != prevProps->autoFocus) {
    _view.autoFocus = newProps.autoFocus == "focus";
  }

  const bool testIdChanged = !prevProps || newProps.testId != prevProps->testId;

  [super updateProps:props oldProps:oldProps];

  // testID belongs on the inner field: Detox types into and clears a
  // UITextField, and two views with one id would be ambiguous
  if (testIdChanged) {
    _view.inputTestID = NSStringFromStd(newProps.testId, @"");
    self.accessibilityIdentifier = nil;
  }

  _applyingProps = NO;
  [self updateMeasurements];
}

#pragma mark - Commands

- (void)handleCommand:(const NSString *)commandName args:(const NSArray *)args {
  RCTPCSearchFieldHandleCommand(self, commandName, args);
}

- (void)focus {
  [_view focus];
}

- (void)blur {
  [_view blur];
}

- (void)clear {
  [_view clear];
}

- (void)setText:(NSInteger)eventCount text:(NSString *)text {
  [_view setText:text ?: @"" eventCount:eventCount];
}

#pragma mark - State (Measuring)

- (void)updateState:(const State::Shared &)state
           oldState:(const State::Shared &)oldState {
  _state = std::static_pointer_cast<const MeasuringPCSearchFieldShadowNode::ConcreteState>(state);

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
  if (layoutMetrics.frame.size.width != oldLayoutMetrics.frame.size.width) {
    [self updateMeasurements];
  }
}

- (void)updateMeasurements {
  if (_state == nullptr)
    return;

  // The height the field needs at its current width; the width itself is
  // whatever Yoga offers (see the shadow node).
  CGSize size = [_view sizeForLayoutWithConstrainedTo:CGSizeMake(self.bounds.size.width, 0)];

  PCSearchFieldStateFrameSize next;
  next.frameSize = {(Float)size.width, (Float)size.height};
  _sizeRequest.send(_state, std::move(next));
}

@end

Class<RCTComponentViewProtocol> PCSearchFieldCls(void) {
  return PCSearchField.class;
}
