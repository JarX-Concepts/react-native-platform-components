#pragma once

#include <react/renderer/components/view/ConcreteViewShadowNode.h>

// Only include what we need for the shadow node definition
// Do NOT include ComponentDescriptors.h here to avoid circular dependency
#include <react/renderer/components/PlatformComponentsViewSpec/EventEmitters.h>
#include <react/renderer/components/PlatformComponentsViewSpec/Props.h>

#include "PCSearchFieldState-custom.h"

namespace facebook::react {

extern const char PCSearchFieldComponentName[];

/**
 * Custom ShadowNode for SearchField that supports Yoga measurement.
 *
 * - The field takes the width Yoga offers (a search field fills its row)
 * - Native measures the height at that width and updates state with it
 * - Falls back to platform-specific heights until native has reported
 */
class MeasuringPCSearchFieldShadowNode final : public ConcreteViewShadowNode<
                                          PCSearchFieldComponentName,
                                          PCSearchFieldProps,
                                          PCSearchFieldEventEmitter,
                                          PCSearchFieldStateFrameSize> {
 public:
  using ConcreteViewShadowNode::ConcreteViewShadowNode;

  // Fallback heights used when native hasn't reported measurements yet
  // iOS: a UISearchTextField at the default text size
  static constexpr float kFallbackHeightIOS = 36.0f;

  // Android: a Material 3 search bar
  static constexpr float kFallbackHeightAndroid = 56.0f;

  static constexpr float kFallbackWidth = 200.0f;

  static ShadowNodeTraits BaseTraits() {
    auto traits = ConcreteViewShadowNode::BaseTraits();
    traits.set(ShadowNodeTraits::Trait::LeafYogaNode);
    traits.set(ShadowNodeTraits::Trait::MeasurableYogaNode);
    return traits;
  }

  /**
   * Called by Yoga when it needs the intrinsic size of the component.
   */
  Size measureContent(
      const LayoutContext& layoutContext,
      const LayoutConstraints& layoutConstraints) const override;
};

} // namespace facebook::react
