#pragma once

#include <react/renderer/core/ConcreteComponentDescriptor.h>

// Include the actual shadow node definition
#include "PCPopoverContentShadowNode-custom.h"

namespace facebook::react {

/**
 * Component descriptor for a Popover's content: its shadow node is a root
 * (see PCPopoverContentShadowNode-custom.h).
 */
using PCPopoverContentRootComponentDescriptor =
    ConcreteComponentDescriptor<PCPopoverContentRootShadowNode>;

} // namespace facebook::react
