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

/// The font of a `labelStyle` over the label's default font, `base`, given at
/// the default text size; nil when every field is unset so the label keeps
/// its default. Unset fields keep `base`'s: its size, its weight (a medium
/// tab title or selected segment stays medium with only a fontStyle, #229)
/// and its slant. A fontFamily without a fontWeight takes the family's regular face,
/// as on Android: RCTFont would otherwise pick the face closest to `base`'s
/// weight, which for a medium label is often the bold (Georgia Bold).
template <typename Style>
UIFont *PCLabelStyleFontOver(UIFont *base, const Style &style) {
  if (style.fontFamily.empty() && style.fontSize <= 0 && style.fontWeight.empty() &&
      style.fontStyle.empty()) {
    return nil;
  }
  if (!style.fontFamily.empty() && style.fontWeight.empty()) {
    // The regular weight to match the family's faces against. A font name
    // (Georgia-Bold) still keeps its own face.
    base = [UIFont systemFontOfSize:base.pointSize weight:UIFontWeightRegular];
  }
  return [RCTFont updateFont:base
                  withFamily:PCLabelStyleString(style.fontFamily)
                        size:style.fontSize > 0 ? @(style.fontSize) : nil
                      weight:PCLabelStyleString(style.fontWeight)
                       style:PCLabelStyleString(style.fontStyle)
                     variant:nil
             scaleMultiplier:1.0];
}

/// The system font at the size `textStyle` has at the default text size.
inline UIFont *PCDefaultSizeSystemFont(UIFontTextStyle textStyle, UIFontWeight weight) {
  UITraitCollection *defaultSize = [UITraitCollection
      traitCollectionWithPreferredContentSizeCategory:UIContentSizeCategoryLarge];
  CGFloat size = [UIFont preferredFontForTextStyle:textStyle
                     compatibleWithTraitCollection:defaultSize].pointSize;
  return [UIFont systemFontOfSize:size weight:weight];
}

/// The label font of a `labelStyle` over the body style, the default of
/// button titles and selection-control labels, built at the default text
/// size (the body style's size without a fontSize), or nil when every field
/// is unset so the label keeps the body style. The view scales it with
/// Dynamic Type, capped at maxFontSizeMultiplier.
template <typename Style>
UIFont *PCBodyLabelFont(const Style &style) {
  UITraitCollection *defaultSize = [UITraitCollection
      traitCollectionWithPreferredContentSizeCategory:UIContentSizeCategoryLarge];
  return PCLabelStyleFontOver([UIFont preferredFontForTextStyle:UIFontTextStyleBody
                                  compatibleWithTraitCollection:defaultSize],
                              style);
}

/// The label font of a chip's `labelStyle` (Chip, ChipGroup), built at the
/// default text size over the chip's own font, the subheadline style at
/// medium weight; nil when every field is unset so the chip keeps that font.
/// PCChipCell scales it with Dynamic Type, capped at maxFontSizeMultiplier.
template <typename Style>
UIFont *PCChipLabelFont(const Style &style) {
  return PCLabelStyleFontOver(PCDefaultSizeSystemFont(UIFontTextStyleSubheadline, UIFontWeightMedium),
                              style);
}

} // namespace platformcomponents
