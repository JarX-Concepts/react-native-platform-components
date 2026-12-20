// PCStateSizeRequest.h
//
// Sends a measured size from a native view to its shadow node's state, once
// per change. Each measuring component view holds one, keyed by its
// `<Component>StateFrameSize` struct.

#pragma once

#include <utility>

namespace platformcomponents {

template <typename Data>
class PCStateSizeRequest {
 public:
  /// Forgets the last request. Call it when the view gets a new state
  /// (`oldState == nullptr`: first mount or a recycled view).
  void reset() { hasRequested_ = false; }

  /// Asks the state for `next` unless it is the size already asked for.
  ///
  /// The comparison is with the size last asked for, not the state's data:
  /// that is the committed size until a request on its way lands, so a size
  /// that changes and changes back before then (A -> B -> A) would be
  /// skipped on the way back and the view would keep B.
  template <typename SharedState>
  void send(const SharedState &state, Data next) {
    const Data &current = hasRequested_ ? requested_ : state->getData();
    if (current != next) {
      requested_ = next;
      hasRequested_ = true;
      state->updateState(std::move(next));
    }
  }

 private:
  Data requested_{};
  bool hasRequested_ = false;
};

} // namespace platformcomponents
