#pragma once

#include <react/renderer/core/ConcreteComponentDescriptor.h>

// Forward declaration to avoid circular includes
namespace facebook::react {
class MeasuringPCButtonGroupShadowNode;
}

// Include the actual shadow node definition
#include "PCButtonGroupShadowNode-custom.h"

namespace facebook::react {

/**
 * Custom component descriptor that uses our measuring shadow node
 * instead of the generated one, and hands it the context container it
 * measures the native group with before the group reports its size.
 */
class MeasuringPCButtonGroupComponentDescriptor final
    : public ConcreteComponentDescriptor<MeasuringPCButtonGroupShadowNode> {
 public:
  using ConcreteComponentDescriptor::ConcreteComponentDescriptor;

  void adopt(ShadowNode& shadowNode) const override {
    ConcreteComponentDescriptor::adopt(shadowNode);
    static_cast<MeasuringPCButtonGroupShadowNode&>(shadowNode)
        .setContextContainer(contextContainer_);
  }
};

} // namespace facebook::react
