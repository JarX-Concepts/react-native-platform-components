package com.platformcomponents

import android.view.View
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.WritableMap
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.UIManagerHelper
import com.facebook.react.uimanager.ViewGroupManager
import com.facebook.react.uimanager.ViewManagerDelegate
import com.facebook.react.uimanager.events.Event
import com.facebook.react.viewmanagers.PCPopoverManagerDelegate
import com.facebook.react.viewmanagers.PCPopoverManagerInterface

class PCPopoverViewManager :
  ViewGroupManager<PCPopoverView>(),
  PCPopoverManagerInterface<PCPopoverView> {

  private val delegate: ViewManagerDelegate<PCPopoverView> = PCPopoverManagerDelegate(this)

  override fun getName(): String = "PCPopover"

  override fun getDelegate(): ViewManagerDelegate<PCPopoverView> = delegate

  override fun createViewInstance(reactContext: ThemedReactContext): PCPopoverView =
    PCPopoverView(reactContext)

  override fun addEventEmitters(reactContext: ThemedReactContext, view: PCPopoverView) {
    fun dispatch(event: Event<*>) {
      UIManagerHelper.getEventDispatcherForReactTag(reactContext, view.id)?.dispatchEvent(event)
    }
    view.onDismiss = {
      dispatch(PopoverEvent(UIManagerHelper.getSurfaceId(view), view.id, "topDismiss"))
    }
    view.onContentConstraints = { width, maxHeight ->
      dispatch(
        PopoverEvent(UIManagerHelper.getSurfaceId(view), view.id, "topContentConstraints") {
          putDouble("width", width)
          putDouble("maxHeight", maxHeight)
        }
      )
    }
    view.onPresentationEnd = {
      dispatch(PopoverEvent(UIManagerHelper.getSurfaceId(view), view.id, "topPresentationEnd"))
    }
  }

  // "open" | "closed"
  override fun setVisible(view: PCPopoverView, value: String?) {
    view.applyVisible(value)
  }

  override fun setPreferredWidth(view: PCPopoverView, value: Double) {
    view.preferredWidth = value
  }

  // JS caps the content's height itself
  override fun setMaxHeight(view: PCPopoverView, value: Double) {}

  // Comma-separated "up" | "down" | "left" | "right"; "" = any
  override fun setPermittedArrowDirections(view: PCPopoverView, value: String?) {
    view.permittedArrowDirections = value ?: ""
  }

  // "sheet" | "popover"
  override fun setAdaptiveStyle(view: PCPopoverView, value: String?) {
    view.adaptiveStyle = if (value == "popover") "popover" else "sheet"
  }

  // --- ViewGroupManager child management: the anchor and the content's placeholder ---
  override fun addView(parent: PCPopoverView, child: View, index: Int) {
    parent.addView(child, index)
    if (child is PCPopoverContentView) parent.content = child
  }

  override fun removeViewAt(parent: PCPopoverView, index: Int) {
    val child = parent.getChildAt(index)
    if (child != null && child === parent.content) parent.content = null
    parent.removeViewAt(index)
  }

  override fun getChildCount(parent: PCPopoverView): Int = parent.childCount

  override fun getChildAt(parent: PCPopoverView, index: Int): View? = parent.getChildAt(index)

  // --- Events ---

  private class PopoverEvent(
    surfaceId: Int,
    viewTag: Int,
    private val name: String,
    private val payload: (WritableMap.() -> Unit)? = null
  ) : Event<PopoverEvent>(surfaceId, viewTag) {
    override fun canCoalesce(): Boolean = false

    override fun getEventName(): String = name

    // Fabric reads the payload from here
    override fun getEventData(): WritableMap = Arguments.createMap().apply { payload?.invoke(this) }
  }
}
