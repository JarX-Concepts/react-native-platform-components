// PCIcon.mm

#import "PCIcon.h"

#import <React/RCTComponentViewFactory.h>
#import <React/RCTConversions.h>
#import <React/RCTFabricComponentsPlugins.h>

#import <react/renderer/components/PlatformComponentsViewSpec/ComponentDescriptors.h>
#import <react/renderer/components/PlatformComponentsViewSpec/Props.h>

#if __has_include(<PlatformComponents/PlatformComponents-Swift.h>)
#import <PlatformComponents/PlatformComponents-Swift.h>
#else
#import "PlatformComponents-Swift.h"
#endif

using namespace facebook::react;

namespace {
static inline NSString *NSStringFromStd(const std::string &s, NSString *fallback) {
  return s.empty() ? fallback : [NSString stringWithUTF8String:s.c_str()];
}

static inline bool IconEqual(const PCIconIconStruct &a, const PCIconIconStruct &b) {
  return a.iconType == b.iconType && a.iconName == b.iconName && a.iconRequest == b.iconRequest &&
         a.iconUri == b.iconUri && a.iconScale == b.iconScale && a.iconTinted == b.iconTinted;
}
} // namespace

@implementation PCIcon {
  PCIconView *_view;
}

+ (ComponentDescriptorProvider)componentDescriptorProvider {
  return concreteComponentDescriptorProvider<PCIconComponentDescriptor>();
}

- (instancetype)initWithFrame:(CGRect)frame {
  if (self = [super initWithFrame:frame]) {
    static const auto defaultProps = std::make_shared<const PCIconProps>();
    _props = defaultProps;

    _view = [[PCIconView alloc] initWithFrame:self.bounds];
    _view.autoresizingMask = UIViewAutoresizingFlexibleWidth | UIViewAutoresizingFlexibleHeight;
    [self addSubview:_view];
  }
  return self;
}

- (void)updateProps:(Props::Shared const &)props
           oldProps:(Props::Shared const &)oldProps {
  const auto &newProps = *std::static_pointer_cast<const PCIconProps>(props);
  const auto prevProps = std::static_pointer_cast<const PCIconProps>(oldProps);

  if (!prevProps || newProps.disclosure != prevProps->disclosure) {
    _view.disclosure = newProps.disclosure;
  }

  // icon: {iconType, iconName, iconRequest, iconUri, iconScale, iconTinted}
  if (!prevProps || !IconEqual(newProps.icon, prevProps->icon)) {
    const auto &icon = newProps.icon;
    [_view setIconWithType:NSStringFromStd(icon.iconType, @"")
                      name:NSStringFromStd(icon.iconName, @"")
                   request:NSStringFromStd(icon.iconRequest, @"")
                       uri:NSStringFromStd(icon.iconUri, @"")
                     scale:icon.iconScale
                    tinted:(icon.iconTinted != "false")];
  }

  // Colors arrive as SharedColor (already processed by React Native)
  if (!prevProps || newProps.color != prevProps->color) {
    _view.color = RCTUIColorFromSharedColor(newProps.color);
  }

  [super updateProps:props oldProps:oldProps];
}

@end

Class<RCTComponentViewProtocol> PCIconCls(void) {
  return PCIcon.class;
}
