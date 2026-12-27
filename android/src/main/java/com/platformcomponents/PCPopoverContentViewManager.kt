package com.platformcomponents

import android.view.View
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.UIManagerHelper
import com.facebook.react.uimanager.ViewGroupManager
import com.facebook.react.uimanager.ViewManagerDelegate
import com.facebook.react.uimanager.common.UIManagerType
import com.facebook.react.viewmanagers.PCPopoverContentManagerDelegate
import com.facebook.react.viewmanagers.PCPopoverContentManagerInterface

/**
 * A Popover's content: its children mount into the view's container, which
 * the parent Popover shows in its popup or sheet (see PCPopoverContentView).
 */
class PCPopoverContentViewManager :
  ViewGroupManager<PCPopoverContentView>(),
  PCPopoverContentManagerInterface<PCPopoverContentView> {

  private val delegate: ViewManagerDelegate<PCPopoverContentView> =
    PCPopoverContentManagerDelegate(this)

  override fun getName(): String = "PCPopoverContent"

  override fun getDelegate(): ViewManagerDelegate<PCPopoverContentView> = delegate

  override fun createViewInstance(reactContext: ThemedReactContext): PCPopoverContentView =
    PCPopoverContentView(reactContext).also {
      it.container.eventDispatcher =
        UIManagerHelper.getEventDispatcher(reactContext, UIManagerType.FABRIC)
    }

  override fun onDropViewInstance(view: PCPopoverContentView) {
    super.onDropViewInstance(view)
    view.onContentSizeChange = null
    view.detachContainer()
  }

  // --- The children live in the container ---
  override fun addView(parent: PCPopoverContentView, child: View, index: Int) {
    parent.container.addView(child, index)
  }

  override fun removeViewAt(parent: PCPopoverContentView, index: Int) {
    parent.container.removeViewAt(index)
  }

  override fun removeAllViews(parent: PCPopoverContentView) {
    parent.container.removeAllViews()
  }

  override fun getChildCount(parent: PCPopoverContentView): Int = parent.container.childCount

  override fun getChildAt(parent: PCPopoverContentView, index: Int): View? =
    parent.container.getChildAt(index)
}
