package com.platformcomponents

import android.annotation.SuppressLint
import android.content.Context
import android.view.MotionEvent
import android.view.View
import com.facebook.react.uimanager.JSTouchDispatcher
import com.facebook.react.uimanager.PointerEvents
import com.facebook.react.uimanager.RootView
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.events.EventDispatcher
import com.facebook.react.views.view.ReactViewGroup

/**
 * A Popover's content. The React children mount into [container] (see
 * PCPopoverContentViewManager), which the parent PCPopoverView shows in the
 * popup window or bottom sheet it presents; this view stays behind as an
 * empty placeholder, laid out where Yoga puts the content, at its size. It
 * draws nothing and takes no touches (box-none): the anchor under it gets
 * them.
 */
class PCPopoverContentView(context: Context) : ReactViewGroup(context) {

  /** The view the content's children mount into, wherever it is shown */
  val container = PCPopoverContainer(context)

  /** Called when the content's size (this view's, from Yoga) changes. */
  var onContentSizeChange: (() -> Unit)? = null

  init {
    // Box-none: the placeholder covers the anchor, and neither a native tap
    // nor a JS touch may land on it. (A ViewGroupManager doesn't apply the
    // pointerEvents prop.)
    pointerEvents = PointerEvents.BOX_NONE
  }

  override fun setId(id: Int) {
    super.setId(id)
    // Touches on the container's own background target the content
    container.id = id
  }

  override fun onSizeChanged(w: Int, h: Int, oldw: Int, oldh: Int) {
    super.onSizeChanged(w, h, oldw, oldh)
    container.setContentSize(w, h)
    onContentSizeChange?.invoke()
  }

  /** Takes the container out of whatever window showed it. */
  fun detachContainer() {
    (container.parent as? android.view.ViewGroup)?.removeView(container)
  }
}

/**
 * The container a Popover's content mounts into. Shown in a window of its
 * own (a popup or a dialog), outside the React root view, so it is a root
 * itself, as React Native's Modal content is: it sends the touches on it to
 * JS (coordinates from its corner, which the content's root shadow node
 * measures from too), and native gestures inside it (a ScrollView's drag)
 * cancel the JS touch through it. Its size is the content's.
 */
class PCPopoverContainer(context: Context) : ReactViewGroup(context), RootView {

  /** Fabric's event dispatcher, set by the view manager */
  var eventDispatcher: EventDispatcher? = null

  private val touchDispatcher = JSTouchDispatcher(this)
  private var contentWidth = 0
  private var contentHeight = 0

  /** The content's size in px, as Yoga laid it out. */
  fun setContentSize(width: Int, height: Int) {
    if (width == contentWidth && height == contentHeight) return
    contentWidth = width
    contentHeight = height
    requestLayout()
  }

  override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
    setMeasuredDimension(contentWidth, contentHeight)
  }

  override fun onLayout(changed: Boolean, l: Int, t: Int, r: Int, b: Int) {
    // The children are laid out by Fabric
  }

  override fun onInterceptTouchEvent(ev: MotionEvent): Boolean {
    eventDispatcher?.let { touchDispatcher.handleTouchEvent(ev, it) }
    return super.onInterceptTouchEvent(ev)
  }

  @SuppressLint("ClickableViewAccessibility")
  override fun onTouchEvent(ev: MotionEvent): Boolean {
    eventDispatcher?.let { touchDispatcher.handleTouchEvent(ev, it) }
    super.onTouchEvent(ev)
    // Keep the rest of a gesture no child wanted, as a root view does
    return true
  }

  override fun onChildStartedNativeGesture(childView: View?, ev: MotionEvent) {
    eventDispatcher?.let { touchDispatcher.onChildStartedNativeGesture(ev, it) }
  }

  @Deprecated("Use onChildStartedNativeGesture with a childView parameter.")
  override fun onChildStartedNativeGesture(ev: MotionEvent) {
    onChildStartedNativeGesture(null, ev)
  }

  override fun onChildEndedNativeGesture(childView: View, ev: MotionEvent) {
    eventDispatcher?.let { touchDispatcher.onChildEndedNativeGesture(ev, it) }
  }

  override fun handleException(t: Throwable) {
    (context as? ThemedReactContext)?.reactApplicationContext?.handleException(RuntimeException(t))
  }

  override fun requestDisallowInterceptTouchEvent(disallowIntercept: Boolean) {
    // Still sees every touch (onInterceptTouchEvent) to report it to JS, as
    // a root view does; the sheet or popup around it is told, so a scroll
    // inside doesn't also drag the sheet.
    parent?.requestDisallowInterceptTouchEvent(disallowIntercept)
  }
}
