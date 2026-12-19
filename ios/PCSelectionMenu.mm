// PCSelectionMenu.mm

#import "PCSelectionMenu.h"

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

#import "PCSelectionMenuComponentDescriptors-custom.h"
#import "PCSelectionMenuShadowNode-custom.h"
#import "PCSelectionMenuState-custom.h"

using namespace facebook::react;

namespace {
static inline bool OptionsEqual(
    const std::vector<facebook::react::PCSelectionMenuOptionsStruct> &a,
    const std::vector<facebook::react::PCSelectionMenuOptionsStruct> &b) {
  if (a.size() != b.size()) return false;
  for (size_t i = 0; i < a.size(); i++) {
    if (a[i].label != b[i].label) return false;
    if (a[i].data != b[i].data) return false;
    if (a[i].disabled != b[i].disabled) return false;
    if (a[i].subtitle != b[i].subtitle) return false;
    if (a[i].iconType != b[i].iconType) return false;
    if (a[i].iconName != b[i].iconName) return false;
    if (a[i].iconRequest != b[i].iconRequest || a[i].iconUri != b[i].iconUri) return false;
    if (a[i].iconScale != b[i].iconScale) return false;
    if (a[i].iconTinted != b[i].iconTinted) return false;
  }
  return true;
}

static inline NSString *ToNSString(const std::string &value) {
  return value.empty() ? @"" : [NSString stringWithUTF8String:value.c_str()];
}
} // namespace

@interface PCSelectionMenu ()

- (void)updateMeasurements;

@end

@implementation PCSelectionMenu {
  PCSelectionMenuView *_view;
  MeasuringPCSelectionMenuShadowNode::ConcreteState::Shared _state;
  // The size last sent to the state (see updateMeasurements)
  PCSelectionMenuStateFrameSize _requestedSize;
  BOOL _hasRequestedSize;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider {
  return concreteComponentDescriptorProvider<
      MeasuringPCSelectionMenuComponentDescriptor>();
}

- (instancetype)initWithFrame:(CGRect)frame {
  if (self = [super initWithFrame:frame]) {
    // Fabric views seed _props with their own defaults: RCTViewComponentView
    // asserts on it in debug builds of React Native core, and the first
    // updateProps would otherwise read the base ViewProps as PCSelectionMenuProps.
    static const auto defaultProps = std::make_shared<const PCSelectionMenuProps>();
    _props = defaultProps;

    _view = [PCSelectionMenuView new];
    self.contentView = _view;

    __weak __typeof(self) weakSelf = self;

    _view.onSelect = ^(NSInteger index, NSString *label, NSString *data) {
      __typeof(self) strongSelf = weakSelf;
      if (!strongSelf) return;

      [strongSelf->_view.haptics performIn:strongSelf->_view];

      // The Swift view has already updated its content (selectedData + sync()).
      // Trigger measurement now so Yoga gets the new size before the React
      // round-trip, preventing a frame of clipped text.
      [strongSelf updateMeasurements];

      auto eventEmitter =
          std::static_pointer_cast<const PCSelectionMenuEventEmitter>(
              strongSelf->_eventEmitter);
      if (!eventEmitter) return;

      PCSelectionMenuEventEmitter::OnSelect payload = {
          .index = (int)index,
          .label = label.UTF8String,
          .data = data.UTF8String,
      };

      eventEmitter->onSelect(payload);
    };

    _view.onNeedsRemeasure = ^{
      __typeof(self) strongSelf = weakSelf;
      if (!strongSelf) return;
      [strongSelf updateMeasurements];
    };

    _view.onRequestClose = ^{
      __typeof(self) strongSelf = weakSelf;
      if (!strongSelf) return;

      auto eventEmitter =
          std::static_pointer_cast<const PCSelectionMenuEventEmitter>(
              strongSelf->_eventEmitter);
      if (!eventEmitter) return;

      eventEmitter->onRequestClose({});
    };
  }
  return self;
}

- (void)updateProps:(Props::Shared const &)props
           oldProps:(Props::Shared const &)oldProps {
  const auto &newProps =
      *std::static_pointer_cast<const PCSelectionMenuProps>(props);
  const auto prevProps =
      std::static_pointer_cast<const PCSelectionMenuProps>(oldProps);

  // options: [{label, data, subtitle, icon fields}]
  if (!prevProps || !OptionsEqual(newProps.options, prevProps->options)) {
    NSMutableArray *arr = [NSMutableArray new];
    for (const auto &opt : newProps.options) {
      [arr addObject:@{
        @"label" : ToNSString(opt.label),
        @"data" : ToNSString(opt.data),
        @"disabled" : ToNSString(opt.disabled),
        @"subtitle" : ToNSString(opt.subtitle),
        @"iconType" : ToNSString(opt.iconType),
        @"iconName" : ToNSString(opt.iconName),
        @"iconRequest" : ToNSString(opt.iconRequest),
        @"iconUri" : ToNSString(opt.iconUri),
        @"iconScale" : @(opt.iconScale),
        @"iconTinted" : ToNSString(opt.iconTinted),
      }];
    }
    _view.options = arr;
  }

  // selectedData (default "")
  if (!prevProps || newProps.selectedData != prevProps->selectedData) {
    if (!newProps.selectedData.empty()) {
      _view.selectedData =
          [NSString stringWithUTF8String:newProps.selectedData.c_str()];
    } else {
      _view.selectedData = @""; // sentinel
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

  // placeholder
  if (!prevProps || newProps.placeholder != prevProps->placeholder) {
    if (!newProps.placeholder.empty()) {
      _view.placeholder =
          [NSString stringWithUTF8String:newProps.placeholder.c_str()];
    } else {
      _view.placeholder = nil;
    }
  }

  // anchorMode: "inline" | "headless"
  if (!prevProps || newProps.anchorMode != prevProps->anchorMode) {
    if (!newProps.anchorMode.empty()) {
      _view.anchorMode =
          [NSString stringWithUTF8String:newProps.anchorMode.c_str()];
    } else {
      _view.anchorMode = @"headless";
    }
  }

  // visible: "open" | "closed"
  if (!prevProps || newProps.visible != prevProps->visible) {
    if (!newProps.visible.empty()) {
      _view.visible = [NSString stringWithUTF8String:newProps.visible.c_str()];
    } else {
      _view.visible = @"closed";
    }
  }

  if (!prevProps || newProps.haptics != prevProps->haptics) {
    _view.haptics.kind = [NSString stringWithUTF8String:newProps.haptics.c_str()];
  }

  if (!prevProps || newProps.minFieldHeight != prevProps->minFieldHeight) {
    _view.minFieldHeight = newProps.minFieldHeight;
  }

  if (!prevProps || newProps.fieldPaddingHorizontal != prevProps->fieldPaddingHorizontal) {
    _view.fieldPaddingHorizontal = newProps.fieldPaddingHorizontal;
  }

  const auto &newIos = newProps.ios;
  const auto &oldIos = prevProps ? prevProps->ios : PCSelectionMenuIosStruct{};
  if (!prevProps || newIos.borderStyle != oldIos.borderStyle) {
    _view.borderStyle = newIos.borderStyle == "roundedRect" ? @"roundedRect" : @"none";
  }
  if (!prevProps || newIos.labelPlacement != oldIos.labelPlacement) {
    _view.labelPlacement = ToNSString(newIos.labelPlacement);
  }
  if (!prevProps || newIos.labelWidth != oldIos.labelWidth) {
    _view.labelWidth = newIos.labelWidth;
  }
  if (!prevProps || newIos.leadingFallback != oldIos.leadingFallback) {
    _view.leadingFallback = ToNSString(newIos.leadingFallback);
  }

  // The field around the embedded menu, as on TextField
  if (!prevProps || newProps.label != prevProps->label) {
    _view.label = ToNSString(newProps.label);
  }
  if (!prevProps || newProps.supportingText != prevProps->supportingText) {
    _view.supportingText = ToNSString(newProps.supportingText);
  }
  if (!prevProps || newProps.errorState != prevProps->errorState) {
    _view.errorState = newProps.errorState == "error" ? @"error" : @"none";
  }
  if (!prevProps || newProps.errorText != prevProps->errorText) {
    _view.errorText = ToNSString(newProps.errorText);
  }
  if (!prevProps || newProps.errorTextDisplay != prevProps->errorTextDisplay) {
    _view.errorTextDisplay =
        newProps.errorTextDisplay == "accessibility" ? @"accessibility" : @"inline";
  }
  if (!prevProps || newProps.supportingTextTestID != prevProps->supportingTextTestID) {
    _view.supportingTextTestID = ToNSString(newProps.supportingTextTestID);
  }
  if (!prevProps || newProps.supportingLine != prevProps->supportingLine) {
    _view.reserveSupportingText = newProps.supportingLine == "reserved";
  }
  if (!prevProps || newProps.errorColor != prevProps->errorColor) {
    _view.errorColor = RCTUIColorFromSharedColor(newProps.errorColor);
  }
  if (!prevProps || newProps.containerColor != prevProps->containerColor) {
    _view.containerColor = RCTUIColorFromSharedColor(newProps.containerColor);
  }
  if (!prevProps || newProps.maxFontSizeMultiplier != prevProps->maxFontSizeMultiplier) {
    _view.maxFontSizeMultiplier = newProps.maxFontSizeMultiplier;
  }

  // android.material (plumbed through; iOS can ignore)
  const auto &newAndroid = newProps.android;
  const auto &oldAndroid =
      prevProps ? prevProps->android : PCSelectionMenuAndroidStruct{};
  if (!prevProps || newAndroid.material != oldAndroid.material) {
    if (!newAndroid.material.empty()) {
      _view.androidMaterial =
          [NSString stringWithUTF8String:newAndroid.material.c_str()];
    } else {
      _view.androidMaterial = nil;
    }
  }

  if (!prevProps || newProps.spokenLabel != prevProps->spokenLabel) {
    _view.spokenLabel = ToNSString(newProps.spokenLabel);
  }

  const bool testIdChanged = !prevProps || newProps.testId != prevProps->testId ||
      newProps.anchorMode != prevProps->anchorMode;

  [super updateProps:props oldProps:oldProps];

  // Embedded, the testID belongs on the menu button, which carries the label
  // (the shown value or spokenLabel) and takes the touches; two views with one
  // id would be ambiguous. The headless menu keeps it on this view.
  if (testIdChanged) {
    NSString *testId = ToNSString(newProps.testId);
    const bool inlineMode = newProps.anchorMode == "inline";
    _view.fieldTestID = inlineMode ? testId : @"";
    self.accessibilityIdentifier = (inlineMode || testId.length == 0) ? nil : testId;
  }

  // Update measurements when props change that affect layout
  [self updateMeasurements];
}

#pragma mark - State (Measuring)

- (void)updateLayoutMetrics:(const LayoutMetrics &)layoutMetrics
           oldLayoutMetrics:(const LayoutMetrics &)oldLayoutMetrics {
  [super updateLayoutMetrics:layoutMetrics oldLayoutMetrics:oldLayoutMetrics];
  // A new width changes how many lines a long value wraps onto
  if (layoutMetrics.frame.size.width != oldLayoutMetrics.frame.size.width) {
    [self updateMeasurements];
  }
}

- (void)updateState:(const State::Shared &)state
           oldState:(const State::Shared &)oldState {
  _state = std::static_pointer_cast<
      const MeasuringPCSelectionMenuShadowNode::ConcreteState>(state);

  if (oldState == nullptr) {
    // First time: compute initial size.
    _hasRequestedSize = NO;
    [self updateMeasurements];
  }

  [super updateState:state oldState:oldState];
}

- (void)updateMeasurements {
  if (_state == nullptr)
    return;

  // The field's width with its value on one line (Yoga's measureContent()
  // clamps it to the parent's constraints), and its height at the current
  // width, where a long value wraps
  CGSize size = [_view sizeForLayoutWithConstrainedTo:CGSizeMake(self.bounds.size.width, 0)];

  PCSelectionMenuStateFrameSize next;
  next.frameSize = {(Float)size.width, (Float)size.height};
  // Compared with the size last asked for, not the state this view holds:
  // that is the committed one until a request on its way lands, so a size
  // that changes and changes back before then (an error listed under a
  // FormSection's card, shown in the row for one render) would be skipped
  // and the field would keep the size in between.
  const auto &current = _hasRequestedSize ? _requestedSize : _state->getData();
  if (current != next) {
    _requestedSize = next;
    _hasRequestedSize = YES;
    _state->updateState(std::move(next));
  }
}

@end
