#pragma once

#include <react/renderer/components/view/ConcreteViewShadowNode.h>

// Only include what we need for the shadow node definition
// Do NOT include ComponentDescriptors.h here to avoid circular dependency
#include <react/renderer/components/PlatformComponentsViewSpec/EventEmitters.h>
#include <react/renderer/components/PlatformComponentsViewSpec/Props.h>
#include <react/renderer/components/PlatformComponentsViewSpec/States.h>

namespace facebook::react {

extern const char PCPopoverContentComponentName[];

/**
 * ShadowNode for a Popover's content.
 *
 * The content is laid out by Yoga where the Popover renders it (out of the
 * flow, at the popover's width), but native shows it somewhere else: in the
 * presented view controller on iOS, in a popup window or bottom sheet on
 * Android. Touches there are reported from the corner of the content (the
 * content's own touch handler is rooted at it), so the content measures
 * itself from there too: like <Modal>'s host, the node is a root, and
 * `measure` inside it (Pressable's press rect, for one) stops at it instead
 * of adding the anchor's position on the screen.
 */
class PCPopoverContentRootShadowNode final
    : public ConcreteViewShadowNode<
          PCPopoverContentComponentName,
          PCPopoverContentProps,
          PCPopoverContentEventEmitter,
          PCPopoverContentState> {
 public:
  using ConcreteViewShadowNode::ConcreteViewShadowNode;

  static ShadowNodeTraits BaseTraits() {
    auto traits = ConcreteViewShadowNode::BaseTraits();
    traits.set(ShadowNodeTraits::Trait::RootNodeKind);
    return traits;
  }
};

} // namespace facebook::react
