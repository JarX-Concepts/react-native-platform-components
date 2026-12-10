// PCLabelStyleFont.h
//
// Bridges a `labelStyle` (src/labelStyle.ts) from its codegen struct to a
// UIFont. Codegen makes a struct per component, so these are templates over
// any struct with the four font fields.

#pragma once

#import <React/RCTFont.h>
#import <UIKit/UIKit.h>

#include <string>

namespace platformcomponents {

template <typename Style>
bool PCLabelStyleEqual(const Style &a, const Style &b) {
  return a.fontFamily == b.fontFamily && a.fontSize == b.fontSize &&
         a.fontWeight == b.fontWeight && a.fontStyle == b.fontStyle;
}

inline NSString *PCLabelStyleString(const std::string &value) {
  return value.empty() ? nil : [NSString stringWithUTF8String:value.c_str()];
}

/// The label font of a `labelStyle`, built at the default text size (the body
/// style's size without a fontSize), or nil when every field is unset so the
/// label keeps the body style. The view scales it with Dynamic Type, capped
/// at maxFontSizeMultiplier.
template <typename Style>
UIFont *PCBodyLabelFont(const Style &style) {
  if (style.fontFamily.empty() && style.fontSize <= 0 && style.fontWeight.empty() &&
      style.fontStyle.empty()) {
    return nil;
  }
  UITraitCollection *defaultSize = [UITraitCollection
      traitCollectionWithPreferredContentSizeCategory:UIContentSizeCategoryLarge];
  return [RCTFont updateFont:[UIFont preferredFontForTextStyle:UIFontTextStyleBody
                                 compatibleWithTraitCollection:defaultSize]
                  withFamily:PCLabelStyleString(style.fontFamily)
                        size:style.fontSize > 0 ? @(style.fontSize) : nil
                      weight:PCLabelStyleString(style.fontWeight)
                       style:PCLabelStyleString(style.fontStyle)
                     variant:nil
             scaleMultiplier:1.0];
}

} // namespace platformcomponents
