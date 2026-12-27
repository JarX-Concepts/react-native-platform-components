package com.platformcomponents

import android.content.Context
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.Outline
import android.graphics.Rect
import android.util.Log
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.ViewOutlineProvider
import android.view.ViewTreeObserver
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.PopupWindow
import com.facebook.react.views.view.ReactViewGroup
import com.google.android.material.R as MaterialR
import com.google.android.material.bottomsheet.BottomSheetBehavior
import com.google.android.material.bottomsheet.BottomSheetDialog
import com.google.android.material.bottomsheet.BottomSheetDragHandleView
import com.google.android.material.shape.MaterialShapeDrawable
import com.google.android.material.shape.ShapeAppearanceModel
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt

/**
 * The Popover: React content (a PCPopoverContentView's container) shown
 * next to its anchor while `visible` is "open". The view itself hosts the
 * React children: the anchor, and the content's empty placeholder.
 *
 * Material has no popover with an arrow, so the popover takes the Material
 * surface that opens from a control:
 * - Expanded and medium windows (tablets, 600dp and wider): an anchored
 *   `PopupWindow` with a menu's surface (`colorSurfaceContainer`, the
 *   theme's extra small corner, elevation level 2), below the anchor, or
 *   on the permitted side with room. A tap outside and the back button
 *   dismiss it.
 * - Compact windows (phones): a Material 3 modal bottom sheet with a drag
 *   handle, sized to the content (`adaptiveStyle` "sheet", the default);
 *   with "popover" the anchored popup there too. A swipe down, a tap on the
 *   scrim and the back button dismiss it.
 *
 * The room the content has (the sheet's width, the height on screen) goes
 * back to JS through `onContentConstraints`, which lays it out to fit.
 */
class PCPopoverView(context: Context) : ReactViewGroup(context) {

  companion object {
    private const val TAG = "PCPopover"

    /** Material's compact window width class: below 600dp */
    private const val COMPACT_WIDTH_DP = 600
    /** Material's default popover width (the JS default too) */
    private const val DEFAULT_WIDTH_DP = 320.0
    /** Space kept between the popup and the screen's edges */
    private const val EDGE_MARGIN_DP = 8
    /** Space between the anchor and the popup */
    private const val ANCHOR_GAP_DP = 4
    /** Material 3's menu elevation (m3_menu_elevation, elevation level 2) */
    private const val MENU_ELEVATION_DP = 3f
    /** Material 3's menu corner when the theme has no extra small corner */
    private const val MENU_CORNER_DP = 4f
    /** Material 3's widest modal bottom sheet */
    private const val SHEET_MAX_WIDTH_DP = 640
    /** Room kept above a full-height sheet, under the status bar */
    private const val SHEET_TOP_MARGIN_DP = 56
    /** The drag handle's height (its 48dp touch target) */
    private const val DRAG_HANDLE_DP = 48
    /** Longest wait for the content to take the sheet's width before showing */
    private const val SHOW_TIMEOUT_MS = 300L
  }

  // --- Props ---
  var permittedArrowDirections: String = ""
    set(value) {
      if (field == value) return
      field = value
      reposition()
    }
  var adaptiveStyle: String = "sheet" // "sheet" | "popover"
  /** The content's requested width in dp; 0 = the default */
  var preferredWidth: Double = 0.0
  private var visible = "closed"

  // --- Events ---
  var onDismiss: (() -> Unit)? = null
  var onContentConstraints: ((width: Double, maxHeight: Double) -> Unit)? = null
  var onPresentationEnd: (() -> Unit)? = null

  // --- Internal ---
  /** The popup on screen, until it is dismissed */
  private var popup: PopupWindow? = null
  /** The sheet on screen (or about to show), until it is dismissed */
  private var sheet: BottomSheetDialog? = null
  /** The sheet's content view, which holds the container */
  private var sheetRoot: ViewGroup? = null
  /** The sheet waiting for the content to take its width */
  private var pendingSheet: Runnable? = null
  private var openToken = 0
  /** The constraints last sent to JS, in px; 0 = none */
  private var reportedWidth = 0
  private var reportedMaxHeight = 0
  private var listening = false
  private val layoutListener = ViewTreeObserver.OnGlobalLayoutListener { reposition() }
  private val nativeThemeListener = PCNativeTheme.Listener { presentAgainForTheme() }

  /** The content (PCPopoverContentView), while it is mounted */
  var content: PCPopoverContentView? = null
    set(value) {
      if (field === value) return
      field?.onContentSizeChange = null
      field = value
      value?.onContentSizeChange = { contentDidResize() }
      if (value == null) {
        // The content went away (the Popover is being unmounted)
        dismissIfNeeded()
      } else if (visible == "open") {
        presentIfNeeded(openToken)
      }
    }

  private val density: Float
    get() = resources.displayMetrics.density

  private fun dp(value: Int): Int = (value * density).roundToInt()

  // ---- Public apply* (called by manager) ----

  fun applyVisible(value: String?) {
    val next = if (value == "open") "open" else "closed"
    if (next == visible) return
    visible = next
    openToken += 1
    if (visible == "open") {
      presentIfNeeded(openToken)
    } else {
      dismissIfNeeded()
    }
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    PCNativeTheme.addListener(nativeThemeListener)
    PCNativeTheme.attach(context)
    if (visible == "open") presentIfNeeded(openToken)
  }

  override fun onDetachedFromWindow() {
    PCNativeTheme.removeListener(nativeThemeListener)
    // Unmounted, or its screen went away: the popover goes too, without a
    // callback.
    dismissIfNeeded()
    super.onDetachedFromWindow()
  }

  // ---- Presentation ----

  /** Presents after the current layout pass, so the content is laid out. */
  private fun presentIfNeeded(token: Int) {
    post {
      if (token != openToken || visible != "open") return@post
      if (popup != null || sheet != null) return@post
      val content = content ?: return@post
      if (!isAttachedToWindow) {
        Log.d(TAG, "presentIfNeeded: not attached -> skip")
        return@post
      }
      present(content)
    }
  }

  /** Dismisses without onDismiss; onPresentationEnd fires once it has gone. */
  private fun dismissIfNeeded() {
    popup?.let { window ->
      popup = null
      window.dismiss()
    }
    sheet?.let { dialog ->
      sheet = null
      val pending = pendingSheet
      if (pending != null) {
        // Never shown: nothing to wait for
        pendingSheet = null
        removeCallbacks(pending)
        presentationDidEnd(sheetRoot)
      } else {
        dialog.dismiss()
      }
    }
  }

  private fun present(content: PCPopoverContentView) {
    val activity = PCNativeTheme.findActivity(context)
    if (activity == null || activity.isFinishing) {
      Log.w(TAG, "present: no activity")
      return
    }
    // The app's Material theme, or Material 3 defaults when it has none
    val ctx = PCThemeSupport.materialContext(activity, "Popover")
    val compact = activity.resources.configuration.screenWidthDp < COMPACT_WIDTH_DP
    if (compact && adaptiveStyle != "popover") {
      presentSheet(ctx, content)
    } else {
      presentPopup(ctx, content)
    }
  }

  /**
   * A light/dark switch or a new brand color while it is up: the popup or
   * sheet resolved its surface colors when it was created, so a new one
   * opens in its place, and the old one goes without callbacks.
   */
  private fun presentAgainForTheme() {
    val oldPopup = popup
    val oldSheet = sheet
    if (oldPopup == null && oldSheet == null) return
    val content = content ?: return
    // Their listeners see they are no longer the presentation
    popup = null
    sheet = null
    pendingSheet?.let { removeCallbacks(it) }
    pendingSheet = null
    present(content)
    oldPopup?.dismiss()
    oldSheet?.dismiss()
    if (popup == null && sheet == null) presentationDidEnd(null)
  }

  /** The presentation has gone: the content leaves it, and JS hears of it. */
  private fun presentationDidEnd(host: ViewGroup?) {
    val container = content?.container
    if (host != null && container != null && container.parent === host) {
      host.removeView(container)
    }
    if (popup != null || sheet != null) return
    stopListening()
    reportedWidth = 0
    reportedMaxHeight = 0
    onPresentationEnd?.invoke()
  }

  private fun contentDidResize() {
    if (popup != null) reposition()
    // A sheet wraps its content: it re-measures by itself. One waiting for
    // the content to take its width shows now.
    val pending = pendingSheet ?: return
    val content = content ?: return
    if (abs(content.width - reportedWidth) <= 1) {
      removeCallbacks(pending)
      pending.run()
    }
  }

  /** Sends JS the room the content has (px), when it changed. */
  private fun report(widthPx: Int, maxHeightPx: Int) {
    if (widthPx == reportedWidth && maxHeightPx == reportedMaxHeight) return
    reportedWidth = widthPx
    reportedMaxHeight = maxHeightPx
    onContentConstraints?.invoke(widthPx / density.toDouble(), maxHeightPx / density.toDouble())
  }

  // ---- Sheet (compact windows) ----

  private fun presentSheet(ctx: Context, content: PCPopoverContentView) {
    // BottomSheetDialog adds the theme's bottomSheetDialogTheme overlay.
    val dialog = BottomSheetDialog(ctx)
    val sheetContext = dialog.context
    val root = LinearLayout(sheetContext).apply {
      orientation = LinearLayout.VERTICAL
    }
    sheetRoot = root
    // Material 3 modal sheets carry a drag handle; it also gives TalkBack a
    // way to dismiss the sheet.
    root.addView(
      BottomSheetDragHandleView(sheetContext),
      LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
    )
    content.detachContainer()
    root.addView(
      content.container,
      LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT)
    )
    dialog.setContentView(root)

    // Open fully, and a swipe down closes it instead of stopping half way.
    dialog.behavior.skipCollapsed = true
    dialog.behavior.state = BottomSheetBehavior.STATE_EXPANDED
    // A TextField in the content: the sheet stays above the keyboard
    @Suppress("DEPRECATION")
    dialog.window?.setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_ADJUST_RESIZE)

    // Swipe down, scrim tap and back: BottomSheetDialog cancels.
    dialog.setOnCancelListener {
      if (sheet !== dialog) return@setOnCancelListener
      sheet = null
      onDismiss?.invoke()
    }
    dialog.setOnDismissListener {
      if (sheet === dialog) sheet = null
      presentationDidEnd(root)
    }
    sheet = dialog

    // The sheet spans the window (up to Material's widest sheet); the
    // content takes its width, and the height below the status bar.
    val frame = Rect().also { getWindowVisibleDisplayFrame(it) }
    val width = min(frame.width(), dp(SHEET_MAX_WIDTH_DP))
    val maxHeight = max(0, frame.height() - dp(DRAG_HANDLE_DP) - dp(SHEET_TOP_MARGIN_DP))
    report(width, maxHeight)

    val show = Runnable {
      pendingSheet = null
      if (sheet !== dialog) return@Runnable
      try {
        dialog.show()
      } catch (e: WindowManager.BadTokenException) {
        Log.w(TAG, "presentSheet: the window is gone", e)
        sheet = null
        presentationDidEnd(root)
      }
    }
    if (abs(content.width - width) <= 1) {
      show.run()
    } else {
      // Shown once the content has taken the sheet's width (or soon anyway)
      pendingSheet = show
      postDelayed(show, SHOW_TIMEOUT_MS)
    }
  }

  // ---- Popup (medium and expanded windows) ----

  private fun presentPopup(ctx: Context, content: PCPopoverContentView) {
    val corner = menuCorner(ctx)
    val surface = MaterialShapeDrawable(
      ShapeAppearanceModel.builder().setAllCornerSizes(corner).build()
    ).apply {
      fillColor = ColorStateList.valueOf(
        PCMenuSupport.themeColor(ctx, MaterialR.attr.colorSurfaceContainer) ?: Color.WHITE
      )
    }

    // Clips the content to the surface's rounded corners
    val frame = FrameLayout(ctx).apply {
      outlineProvider = object : ViewOutlineProvider() {
        override fun getOutline(view: View, outline: Outline) {
          outline.setRoundRect(0, 0, view.width, view.height, corner)
        }
      }
      clipToOutline = true
    }
    content.detachContainer()
    frame.addView(
      content.container,
      FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT)
    )

    val placement = placePopup(content.width, content.height)
    report(placement.widthConstraint, placement.maxHeight)

    // Focusable: a TextField in it takes the keyboard, and the back button
    // and a tap outside dismiss it.
    val window = PopupWindow(frame, placement.width, placement.height, true).apply {
      setBackgroundDrawable(surface)
      elevation = MENU_ELEVATION_DP * density
      isOutsideTouchable = true
      inputMethodMode = PopupWindow.INPUT_METHOD_NEEDED
    }
    window.setOnDismissListener {
      if (popup === window) {
        popup = null
        onDismiss?.invoke()
      }
      presentationDidEnd(frame)
    }
    popup = window
    try {
      window.showAsDropDown(this, placement.xOffset, placement.yOffset, Gravity.TOP or Gravity.LEFT)
    } catch (e: WindowManager.BadTokenException) {
      Log.w(TAG, "presentPopup: the window is gone", e)
      popup = null
      presentationDidEnd(frame)
      return
    }
    startListening()
  }

  /** The theme's extra small corner (Material's menu shape), in px. */
  private fun menuCorner(ctx: Context): Float {
    val value = TypedValue()
    if (ctx.theme.resolveAttribute(MaterialR.attr.shapeAppearanceCornerExtraSmall, value, true) &&
      value.resourceId != 0
    ) {
      val model = ShapeAppearanceModel.builder(ctx, value.resourceId, 0).build()
      val size = model.topLeftCornerSize.getCornerSize(android.graphics.RectF(0f, 0f, 1000f, 1000f))
      if (size > 0f) return size
    }
    return MENU_CORNER_DP * density
  }

  /**
   * Where the popup goes, relative to this view's bottom-left corner (as
   * `showAsDropDown` takes it), and its size, in px.
   */
  private data class Placement(
    val xOffset: Int,
    val yOffset: Int,
    val width: Int,
    val height: Int,
    /** The width JS lays the content out at; 0 = its own */
    val widthConstraint: Int,
    /** The most height the content has on that side */
    val maxHeight: Int
  )

  /**
   * Places a [contentWidth] x [contentHeight] popup next to the anchor, in
   * the visible part of the window: on the first permitted side where it
   * fits (below, above, to the end, to the start, as the iOS arrow
   * directions up, down, left, right), else on the permitted side with the
   * most room, as tall as fits there. Below and above, its start edge lines
   * up with the anchor's, as a Material menu's does.
   */
  private fun placePopup(contentWidth: Int, contentHeight: Int): Placement {
    val frame = Rect().also { getWindowVisibleDisplayFrame(it) }
    val origin = IntArray(2).also { getLocationOnScreen(it) }
    val anchor = anchorRect().apply { offset(origin[0], origin[1]) }
    val margin = dp(EDGE_MARGIN_DP)
    val gap = dp(ANCHOR_GAP_DP)

    val widthCap = max(1, frame.width() - 2 * margin)
    val requested = ((if (preferredWidth > 0) preferredWidth else DEFAULT_WIDTH_DP) * density).roundToInt()
    val widthConstraint = if (requested > widthCap) widthCap else 0
    val width = min(max(contentWidth, 1), widthCap)
    val fullHeight = max(1, frame.height() - 2 * margin)

    val room = mapOf(
      "up" to frame.bottom - anchor.bottom - gap - margin,
      "down" to anchor.top - frame.top - gap - margin,
      "left" to frame.right - anchor.right - gap - margin,
      "right" to anchor.left - frame.left - gap - margin
    )
    val names = permittedArrowDirections.split(",").map { it.trim() }.filter { it in room }
    val directions = listOf("up", "down", "left", "right").filter { names.isEmpty() || it in names }
    val fits = { d: String ->
      if (d == "up" || d == "down") room.getValue(d) >= contentHeight else room.getValue(d) >= width
    }
    val direction = directions.firstOrNull(fits) ?: directions.maxBy { room.getValue(it) }

    val rtl = layoutDirection == View.LAYOUT_DIRECTION_RTL
    val left: Int
    val top: Int
    val maxHeight: Int
    if (direction == "up" || direction == "down") {
      maxHeight = max(1, room.getValue(direction))
      val height = min(max(contentHeight, 1), maxHeight)
      val start = if (rtl) anchor.right - width else anchor.left
      left = start.coerceIn(frame.left + margin, max(frame.left + margin, frame.right - margin - width))
      top = if (direction == "up") anchor.bottom + gap else anchor.top - gap - height
    } else {
      maxHeight = fullHeight
      val height = min(max(contentHeight, 1), maxHeight)
      // "left": the arrow would point left, at the anchor on the popup's left
      left = if (direction == "left") anchor.right + gap else anchor.left - gap - width
      top = anchor.top.coerceIn(frame.top + margin, max(frame.top + margin, frame.bottom - margin - height))
    }
    val height = min(max(contentHeight, 1), maxHeight)
    return Placement(
      xOffset = left - origin[0],
      yOffset = top - (origin[1] + this.height),
      width = width,
      height = height,
      widthConstraint = widthConstraint,
      maxHeight = maxHeight
    )
  }

  /**
   * The frame the anchor covers in this view: its React children but the
   * content's placeholder. Without an anchor, the view's own bounds.
   */
  private fun anchorRect(): Rect {
    var rect: Rect? = null
    for (i in 0 until childCount) {
      val child = getChildAt(i)
      if (child is PCPopoverContentView) continue
      val frame = Rect(child.left, child.top, child.right, child.bottom)
      rect = rect?.apply { union(frame) } ?: frame
    }
    return rect ?: Rect(0, 0, width, height)
  }

  /** The anchor moved, the window resized or the content did: the popup follows. */
  private fun reposition() {
    val window = popup ?: return
    val content = content ?: return
    if (!isAttachedToWindow) return
    val placement = placePopup(content.width, content.height)
    report(placement.widthConstraint, placement.maxHeight)
    window.update(this, placement.xOffset, placement.yOffset, placement.width, placement.height)
  }

  private fun startListening() {
    if (listening) return
    listening = true
    viewTreeObserver.addOnGlobalLayoutListener(layoutListener)
  }

  private fun stopListening() {
    if (!listening) return
    listening = false
    viewTreeObserver.removeOnGlobalLayoutListener(layoutListener)
  }
}
