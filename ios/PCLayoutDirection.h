// PCLayoutDirection.h
//
// Makes a component's native views lay out in React Native's direction.
//
// React Native lays each view out in the direction Yoga resolves for it:
// right to left with `I18nManager.forceRTL(true)`, in a `direction: 'rtl'`
// subtree, or when the app's language is right to left. It only tells UIKit
// through the component view's own `semanticContentAttribute`, which UIKit
// doesn't pass down: a subview's `effectiveUserInterfaceLayoutDirection`
// follows its trait collection, that is the app's language. So without this
// a native control mirrors only when the two agree.
//
// Call it from `updateLayoutMetrics` with the content view (the native view
// the component wraps).

#pragma once

#import <UIKit/UIKit.h>

#include <react/renderer/core/LayoutMetrics.h>

namespace platformcomponents {

/// Lays `view` and its subviews out in `direction`: its
/// `semanticContentAttribute`, and on iOS 17+ the trait collection's layout
/// direction, which UIKit's own controls (labels, buttons, segmented
/// controls, tab bars, text fields) and their subviews follow.
inline void applyLayoutDirection(UIView *view, facebook::react::LayoutDirection direction) {
  if (view == nil || direction == facebook::react::LayoutDirection::Undefined) {
    return;
  }
  const BOOL rtl = direction == facebook::react::LayoutDirection::RightToLeft;
  BOOL changed = NO;

  const UISemanticContentAttribute attribute =
      rtl ? UISemanticContentAttributeForceRightToLeft : UISemanticContentAttributeForceLeftToRight;
  if (view.semanticContentAttribute != attribute) {
    view.semanticContentAttribute = attribute;
    changed = YES;
  }

  if (@available(iOS 17.0, *)) {
    const UITraitEnvironmentLayoutDirection traitDirection =
        rtl ? UITraitEnvironmentLayoutDirectionRightToLeft : UITraitEnvironmentLayoutDirectionLeftToRight;
    if (![view.traitOverrides containsTrait:[UITraitLayoutDirection class]] ||
        view.traitOverrides.layoutDirection != traitDirection) {
      view.traitOverrides.layoutDirection = traitDirection;
      changed = YES;
    }
  }

  if (changed) {
    // Frames placed for the other direction are placed again
    NSMutableArray<UIView *> *pending = [NSMutableArray arrayWithObject:view];
    while (pending.count > 0) {
      UIView *next = pending.lastObject;
      [pending removeLastObject];
      [next setNeedsLayout];
      [pending addObjectsFromArray:next.subviews];
    }
  }
}

} // namespace platformcomponents
