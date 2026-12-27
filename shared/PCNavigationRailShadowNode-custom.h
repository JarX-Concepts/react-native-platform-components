#pragma once

#include <react/renderer/components/view/ConcreteViewShadowNode.h>

// Only include what we need for the shadow node definition
// Do NOT include ComponentDescriptors.h here to avoid circular dependency
#include <react/renderer/components/PlatformComponentsViewSpec/EventEmitters.h>
#include <react/renderer/components/PlatformComponentsViewSpec/Props.h>

#include "PCNavigationRailState-custom.h"

namespace facebook::react {

extern const char PCNavigationRailComponentName[];

/**
 * Custom ShadowNode for NavigationRail.
 *
 * The rail hosts React children (its header), so it can't be a measured leaf
 * node like the other components. Native measures the rail and reports its
 * natural width through state instead, and the component descriptor turns
 * that width into horizontal padding (see
 * PCNavigationRailComponentDescriptors-custom.h). The header is absolutely
 * positioned, so the padding alone gives the node its width; the height is
 * left to the app's layout.
 */
class MeasuringPCNavigationRailShadowNode final
    : public ConcreteViewShadowNode<
          PCNavigationRailComponentName,
          PCNavigationRailProps,
          PCNavigationRailEventEmitter,
          PCNavigationRailStateFrameSize> {
 public:
  using ConcreteViewShadowNode::ConcreteViewShadowNode;

  // Width used until native reports one: the Material 3 Expressive collapsed
  // rail, and the iOS fallback's column of buttons
  static constexpr float kFallbackWidthIOS = 80.0f;
  static constexpr float kFallbackWidthAndroid = 96.0f;

  /// Gives the node `width` as horizontal padding, half at each edge.
  ///
  /// The padding goes on the start and end edges, not left and right (as
  /// `setPadding` does): in a right-to-left app React moves left and right
  /// padding to start and end before each layout (`doLeftAndRightSwapInRTL`),
  /// and Yoga prefers start and end, so a later width set on left and right
  /// lost to the first one moved there.
  void setWidthPadding(Float width) const {
    ensureUnsealed();
    auto style = yogaNode_.style();
    const auto half = yoga::StyleLength::points(width / 2);
    if (style.padding(yoga::Edge::Start) != half || style.padding(yoga::Edge::End) != half) {
      style.setPadding(yoga::Edge::Start, half);
      style.setPadding(yoga::Edge::End, half);
      yogaNode_.setStyle(style);
      yogaNode_.setDirty(true);
    }
  }
};

} // namespace facebook::react
