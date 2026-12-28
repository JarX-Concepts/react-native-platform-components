package com.platformcomponents

import android.content.Context
import android.content.res.ColorStateList
import android.icu.text.BreakIterator
import android.text.Layout
import android.text.TextUtils
import android.util.AttributeSet
import android.view.ContextThemeWrapper
import android.view.Gravity
import android.view.View
import android.view.ViewGroup.MarginLayoutParams
import android.widget.FrameLayout
import androidx.appcompat.widget.PopupMenu
import androidx.core.content.ContextCompat
import com.facebook.react.bridge.WritableNativeMap
import com.facebook.react.uimanager.PixelUtil
import com.facebook.react.uimanager.ReactCompoundViewGroup
import com.facebook.react.uimanager.StateWrapper
import com.facebook.react.views.scroll.ReactScrollViewHelper
import com.google.android.material.R as MaterialR
import com.google.android.material.button.MaterialButton
import com.google.android.material.button.MaterialButtonGroup
import com.google.android.material.button.MaterialButtonToggleGroup
import com.google.android.material.button.MaterialSplitButton
import kotlin.math.ceil

/**
 * A Material 3 Expressive button group: MaterialButtonGroup for plain actions,
 * MaterialButtonToggleGroup for single / multiple selection, and
 * MaterialSplitButton in split mode (SplitButton). Rebuilt whenever a prop the
 * widgets read at construction changes.
 */
class PCButtonGroupView(context: Context) :
  FrameLayout(context),
  ReactScrollViewHelper.HasStateWrapper,
  ReactCompoundViewGroup {

  data class Item(
    val label: String,
    val value: String,
    val disabled: Boolean,
    val icon: PCButtonSupport.Icon,
    val accessibilityLabel: String,
    val testID: String = ""
  ) {
    /** What TalkBack announces for the button. */
    val spokenLabel: String get() = accessibilityLabel.ifEmpty { label }
  }

  companion object {
    private const val TAG = "PCButtonGroup"

    /** Minimum width of the split button's buttons (the touch target size). */
    private const val SPLIT_MIN_WIDTH_DP = 48
  }

  // --- State Wrapper for Fabric state updates ---
  override var stateWrapper: StateWrapper? = null

  private var lastReportedWidth: Float = 0f
  private var lastReportedHeight: Float = 0f

  // --- Props ---
  var items: List<Item> = emptyList()
  var variant: PCExpressive.Variant = PCExpressive.Variant.OUTLINED
  var size: String = "small"
  var shape: String = "round"
  var connected: Boolean = false
  var spacing: Float = -1f // dp; negative = style default
  var selection: String = "none" // "none" | "single" | "multiple"
  var selectedValues: List<String> = emptyList()
  var selectionRequired: Boolean = false
  var interactivity: String = "enabled" // "enabled" | "disabled"
  var overflow: String = "none" // "none" | "menu" | "wrap"
  var expressive: Boolean = true // android.material: "expressive" | "m3"
  var split: Boolean = false // MaterialSplitButton: the first button and a menu button
  /** The split button's flattened menu items (see PCMenuSupport) */
  var menuItems: List<PCMenuSupport.Item> = emptyList()
  var menuAccessibilityLabel: String = ""
  var menuTestID: String = ""

  // --- Styling (null / empty = Material theme default) ---
  var containerColor: Int? = null
  var foregroundColor: Int? = null
  var rippleColor: Int? = null
  var strokeColor: Int? = null
  var labelFontFamily: String = ""
  var labelFontSize: Float = 0f
  var labelFontWeight: String = ""
  var labelFontStyle: String = ""
  var maxFontSizeMultiplier: Float = 0f // < 1 = no cap; labels only, icons are dp

  /** The `haptics` prop: the manager plays it on a press (an overflow pick included), the split menu on a pick. */
  var haptics: String = ""

  // --- Events ---
  var onPress: ((index: Int, value: String) -> Unit)? = null
  var onSelectionChange: ((values: List<String>) -> Unit)? = null
  var onMenuSelect: ((id: String, title: String) -> Unit)? = null
  var onMenuOpen: (() -> Unit)? = null
  var onMenuClose: (() -> Unit)? = null

  // --- UI ---
  private var group: MaterialButtonGroup? = null
  private var popupMenu: PopupMenu? = null
  private val buttonIdToIndex: MutableMap<Int, Int> = mutableMapOf()
  private var suppressCallbacks = false
  private var selectionEmitPending = false

  /** Bumped on every rebuild so late image loads can't touch stale buttons. */
  private var rebuildGeneration = 0

  // --- Native theme ---
  private var builtThemeVersion = PCNativeTheme.version
  private val nativeThemeListener = PCNativeTheme.Listener {
    PCThemeSupport.clearColorStateListCaches(this)
    rebuildUI()
  }

  init {
    clipChildren = false
    clipToPadding = false
    rebuildUI()
  }

  // ---- Public apply* (called by manager) ----

  fun applyItems(value: List<Item>) {
    if (items == value) return
    items = value
    rebuildUI()
  }

  fun applyVariant(value: String?) {
    val parsed = PCExpressive.parseVariant(value)
    if (variant == parsed) return
    variant = parsed
    rebuildUI()
  }

  fun applySize(value: String?) {
    val parsed = PCExpressive.parseSize(value)
    if (size == parsed) return
    size = parsed
    rebuildUI()
  }

  fun applyShape(value: String?) {
    val parsed = PCExpressive.parseShape(value)
    if (shape == parsed) return
    shape = parsed
    rebuildUI()
  }

  fun applyConnected(value: Boolean) {
    if (connected == value) return
    connected = value
    rebuildUI()
  }

  fun applySpacing(value: Float) {
    if (spacing == value) return
    spacing = value
    rebuildUI()
  }

  fun applySelection(value: String?) {
    val parsed = when (value) {
      "single", "multiple" -> value
      else -> "none"
    }
    if (selection == parsed) return
    selection = parsed
    rebuildUI()
  }

  fun applySelectedValues(value: List<String>) {
    if (selectedValues == value) return
    selectedValues = value
    updateSelection()
  }

  fun applySelectionRequired(value: Boolean) {
    if (selectionRequired == value) return
    selectionRequired = value
    (group as? MaterialButtonToggleGroup)?.isSelectionRequired = value
  }

  fun applyInteractivity(value: String?) {
    val newValue = if (value == "disabled") "disabled" else "enabled"
    if (interactivity == newValue) return
    interactivity = newValue
    updateEnabled()
  }

  fun applyOverflow(value: String?) {
    val parsed = when (value) {
      "menu", "wrap" -> value
      else -> "none"
    }
    if (overflow == parsed) return
    overflow = parsed
    rebuildUI()
  }

  fun applySplit(value: Boolean) {
    if (split == value) return
    split = value
    rebuildUI()
  }

  fun applyMenu(value: List<PCMenuSupport.Item>) {
    menuItems = value
  }

  fun applyMenuAccessibilityLabel(value: String) {
    if (menuAccessibilityLabel == value) return
    menuAccessibilityLabel = value
    splitMenuButton()?.contentDescription = value.ifEmpty { null }
  }

  fun applyMenuTestID(value: String) {
    if (menuTestID == value) return
    menuTestID = value
    PCTestID.apply(splitMenuButton(), value)
  }

  fun applyMaterial(value: String?) {
    val parsed = PCExpressive.parseExpressive(value)
    if (expressive == parsed) return
    expressive = parsed
    rebuildUI()
  }

  fun applyColors(container: Int?, foreground: Int?, ripple: Int?, stroke: Int?) {
    if (containerColor == container && foregroundColor == foreground &&
      rippleColor == ripple && strokeColor == stroke
    ) return
    containerColor = container
    foregroundColor = foreground
    rippleColor = ripple
    strokeColor = stroke
    rebuildUI()
  }

  fun applyLabelStyle(fontFamily: String, fontSize: Float, fontWeight: String, fontStyle: String) {
    if (labelFontFamily == fontFamily && labelFontSize == fontSize &&
      labelFontWeight == fontWeight && labelFontStyle == fontStyle
    ) return
    labelFontFamily = fontFamily
    labelFontSize = fontSize
    labelFontWeight = fontWeight
    labelFontStyle = fontStyle
    rebuildUI()
  }

  fun applyMaxFontSizeMultiplier(value: Float) {
    if (maxFontSizeMultiplier == value) return
    maxFontSizeMultiplier = value
    rebuildUI()
  }

  // The buttons have generated view ids, which React Native's touch handling would
  // take for React tags and dispatch JS touch events to unrelated views. Claim the
  // touch for this view instead; the buttons still receive it natively.
  override fun interceptsTouchEvent(touchX: Float, touchY: Float): Boolean = true

  override fun reactTagForTouch(touchX: Float, touchY: Float): Int = id

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    PCNativeTheme.addListener(nativeThemeListener)
    PCNativeTheme.attach(context)
    if (builtThemeVersion != PCNativeTheme.version) nativeThemeListener.onNativeThemeChanged()
  }

  override fun onDetachedFromWindow() {
    PCNativeTheme.removeListener(nativeThemeListener)
    popupMenu?.dismiss()
    super.onDetachedFromWindow()
  }

  // ---- UI Building ----

  private var rebuildsDeferred = false
  private var rebuildPending = false

  /** Applies [block]'s prop changes with one rebuild at the end, not one per prop. */
  fun batchRebuilds(block: () -> Unit) {
    rebuildsDeferred = true
    try {
      block()
    } finally {
      rebuildsDeferred = false
      if (rebuildPending) {
        rebuildPending = false
        rebuildUI()
      }
    }
  }

  private fun rebuildUI() {
    if (rebuildsDeferred) {
      rebuildPending = true
      return
    }
    builtThemeVersion = PCNativeTheme.version
    removeAllViews()
    buttonIdToIndex.clear()
    rebuildGeneration += 1
    val generation = rebuildGeneration

    // Material widgets need a Material theme; fall back to Material 3 defaults instead of crashing.
    val base = PCThemeSupport.materialContext(context, "ButtonGroup")
    val toggle = selection != "none"

    // The group styles: a standard group (spacing, press size morph) or a
    // connected one (shared outline, small inner corners), Expressive or
    // classic Material 3.
    val overlay = when {
      expressive && toggle && !connected -> R.style.PCExpressiveOverlay_StandardToggleGroup
      expressive && !toggle && connected -> R.style.PCExpressiveOverlay_ConnectedGroup
      expressive -> R.style.PCExpressiveOverlay
      toggle && !connected -> R.style.PCM3Overlay_StandardToggleGroup
      !toggle && connected -> R.style.PCM3Overlay_ConnectedGroup
      else -> 0
    }
    val groupContext = if (overlay != 0) ContextThemeWrapper(base, overlay) else base

    val g: MaterialButtonGroup =
      if (split) {
        // Material's split button style (a small gap and inner corners that
        // round while the menu is open) over the Expressive widget styles
        MaterialSplitButton(if (expressive) ContextThemeWrapper(base, R.style.PCExpressiveOverlay) else base).apply {
          // Laid out like the other groups, without the style's vertical padding
          setPadding(0, 0, 0, 0)
        }
      } else if (toggle) {
        MaterialButtonToggleGroup(groupContext).apply {
          isSingleSelection = selection == "single"
          isSelectionRequired = selectionRequired
        }
      } else {
        MaterialButtonGroup(groupContext)
      }
    g.layoutParams = LayoutParams(LayoutParams.WRAP_CONTENT, LayoutParams.WRAP_CONTENT)
    g.clipChildren = false
    g.clipToPadding = false
    // The buttons line up by their tops, not by their text baselines: a
    // LinearLayout's baseline alignment pushed Material's overflow menu
    // button (an icon button, with no text) about 3dp below the labeled
    // buttons and out of the group's bounds
    g.isBaselineAligned = false
    if (spacing >= 0) {
      g.spacing = (spacing * resources.displayMetrics.density).toInt()
    }
    g.overflowMode = when (overflow) {
      "menu" -> if (split) MaterialButtonGroup.OVERFLOW_MODE_NONE else MaterialButtonGroup.OVERFLOW_MODE_MENU
      "wrap" -> if (split) MaterialButtonGroup.OVERFLOW_MODE_NONE else MaterialButtonGroup.OVERFLOW_MODE_WRAP
      else -> MaterialButtonGroup.OVERFLOW_MODE_NONE
    }

    // A split button is one button and its menu button
    val shown = if (split) items.take(1) else items
    for ((index, item) in shown.withIndex()) {
      val iconOnly = item.label.isEmpty() && item.icon.isPresent

      val button = PCExpressive.createButton(
        base, variant, size, shape, iconOnly, 0, expressive, ::GroupButton
      ).apply {
        id = View.generateViewId()
        text = item.label
        isAllCaps = false // Preserve original text casing
        // A label too long for the width wraps, as on any MaterialButton, and
        // the button grows taller (see fitButtons, updateFrameSizeState)
        contentDescription = item.spokenLabel.ifEmpty { null }
        // Detox's by.id matches the view tag: the button carries the label
        // and takes the touches, so all three are found under one id
        PCTestID.apply(this, item.testID)
        isEnabled = !item.disabled && interactivity == "enabled"
        if (iconOnly) {
          // Centre the icon instead of leaving it at the start edge
          iconGravity = MaterialButton.ICON_GRAVITY_TEXT_START
        }
        setOnClickListener { onPress?.invoke(index, item.value) }
      }

      PCButtonSupport.applyIcon(button, item.icon, { generation == rebuildGeneration }) { requestLayout() }
      PCButtonSupport.applyFont(button, labelFontFamily, labelFontSize, labelFontWeight, labelFontStyle)
      PCButtonSupport.applyMaxFontSizeMultiplier(button, maxFontSizeMultiplier)
      PCButtonSupport.applyColors(button, containerColor, foregroundColor, rippleColor, strokeColor, item.icon.tinted)

      buttonIdToIndex[button.id] = index
      // Buttons size to their content. Connected buttons also share any extra
      // width when the group is stretched (and any shortfall when it is
      // squeezed) equally; standard buttons keep their own width.
      val params = MaterialButtonGroup.LayoutParams(
        LayoutParams.WRAP_CONTENT,
        LayoutParams.WRAP_CONTENT,
        if (connected) 1f else 0f
      )
      params.overflowText = item.spokenLabel
      g.addView(button, params)
    }

    if (split && shown.isNotEmpty()) addSplitMenuButton(g as MaterialSplitButton, base, g.getChildAt(0) as MaterialButton)

    if (g is MaterialButtonToggleGroup) {
      g.addOnButtonCheckedListener { _, _, _ ->
        if (suppressCallbacks) return@addOnButtonCheckedListener
        // A single-selection switch reports the old button unchecked and the
        // new one checked in turn; report the final selection once.
        scheduleSelectionEmit()
      }
    }

    addView(g)
    group = g

    updateSelection()
    updateEnabled()
    requestLayout()
  }

  // ---- Split button ----

  /**
   * The trailing button of a split button: Material's chevron in a button of
   * the leading button's style, which MaterialSplitButton makes checkable.
   * Checking it opens the menu and turns the chevron; closing the menu
   * unchecks it. It keeps the leading button's colors while checked, as
   * Material's split button styles do, so only the chevron and the inner
   * corners change.
   */
  private fun addSplitMenuButton(g: MaterialSplitButton, base: Context, leading: MaterialButton) {
    val metrics = splitMetrics(if (expressive) size else "small")
    val density = resources.displayMetrics.density
    fun dp(value: Int) = (value * density).toInt()

    val menuButton = PCExpressive.createButton(base, variant, size, "round", false, 0, expressive, ::GroupButton).apply {
      id = View.generateViewId()
      icon = ContextCompat.getDrawable(context, MaterialR.drawable.m3_split_button_chevron_avd)
      iconSize = dp(metrics.iconSize)
      iconPadding = 0
      iconGravity = MaterialButton.ICON_GRAVITY_TEXT_START
      setPaddingRelative(dp(metrics.menuStart), paddingTop, dp(metrics.menuEnd), paddingBottom)
      // The touch target size, as Material's split button styles set, in
      // place of the button styles' minimum width
      minWidth = dp(SPLIT_MIN_WIDTH_DP)
      minimumWidth = dp(SPLIT_MIN_WIDTH_DP)
      contentDescription = menuAccessibilityLabel.ifEmpty { null }
      PCTestID.apply(this, menuTestID)
      isEnabled = interactivity == "enabled"
    }
    // The chevron button has no text, but its (empty) line sets its height:
    // capped like the leading button's label, the two stay the same height
    PCButtonSupport.applyMaxFontSizeMultiplier(menuButton, maxFontSizeMultiplier)
    leading.setPaddingRelative(dp(metrics.leadingStart), leading.paddingTop, dp(metrics.leadingEnd), leading.paddingBottom)
    leading.minWidth = dp(SPLIT_MIN_WIDTH_DP)
    leading.minimumWidth = dp(SPLIT_MIN_WIDTH_DP)

    g.addView(menuButton, MaterialButtonGroup.LayoutParams(LayoutParams.WRAP_CONTENT, LayoutParams.WRAP_CONTENT, 0f))
    menuButton.backgroundTintList = uncheckable(leading.backgroundTintList)
    menuButton.iconTint = uncheckable(leading.iconTint ?: leading.textColors)
    menuButton.strokeColor = uncheckable(leading.strokeColor)
    menuButton.strokeWidth = leading.strokeWidth
    menuButton.rippleColor = leading.rippleColor
    menuButton.addOnCheckedChangeListener { button, checked -> if (checked) showSplitMenu(button) }
  }

  /**
   * A button's enabled and disabled colors, without the checked states the
   * Material toggle colors add, so a checkable button keeps them.
   */
  private fun uncheckable(colors: ColorStateList?): ColorStateList? {
    colors ?: return null
    val disabled = intArrayOf(-android.R.attr.state_enabled)
    return ColorStateList(
      arrayOf(disabled, intArrayOf()),
      intArrayOf(
        colors.getColorForState(disabled, colors.defaultColor),
        colors.getColorForState(intArrayOf(android.R.attr.state_enabled), colors.defaultColor)
      )
    )
  }

  private fun splitMenuButton(): MaterialButton? =
    (group as? MaterialSplitButton)?.getChildAt(1) as? MaterialButton

  /** Spacing and icon size of the split button sizes, in dp (Material 1.14 tokens). */
  private data class SplitMetrics(
    val leadingStart: Int,
    val leadingEnd: Int,
    val iconSize: Int,
    val menuStart: Int,
    val menuEnd: Int
  )

  private fun splitMetrics(size: String): SplitMetrics = when (size) {
    "xsmall" -> SplitMetrics(12, 10, 22, 13, 13)
    "medium" -> SplitMetrics(24, 24, 26, 15, 15)
    "large" -> SplitMetrics(48, 48, 38, 29, 29)
    "xlarge" -> SplitMetrics(64, 64, 50, 43, 43)
    else -> SplitMetrics(16, 12, 22, 13, 13)
  }

  /** A PopupMenu anchored to the menu button, built like ContextMenu's. */
  private fun showSplitMenu(anchor: MaterialButton) {
    if (popupMenu != null) return
    val items = menuItems
    // Aligned to the split button's end edge
    val popup = PopupMenu(context, anchor, Gravity.END)
    popupMenu = popup
    val hasIcons = PCMenuSupport.populate(context, popup.menu, items) { popupMenu === popup }
    popup.setForceShowIcon(hasIcons)

    popup.setOnMenuItemClickListener { menuItem ->
      // Submenu headers open their submenu; they aren't picks
      val item = PCMenuSupport.itemFor(menuItem, items)
      if (item == null || !item.isAction) {
        post { PCMenuSupport.tagPopupRows(popup.menu, items) }
        return@setOnMenuItemClickListener false
      }
      PCHaptics.perform(this, item.haptics.ifEmpty { haptics })
      onMenuSelect?.invoke(item.id, item.title)
      true
    }
    popup.setOnDismissListener {
      if (popupMenu === popup) popupMenu = null
      // Turns the chevron back
      anchor.isChecked = false
      onMenuClose?.invoke()
    }

    onMenuOpen?.invoke()
    popup.show()
    PCMenuSupport.tagPopupRows(popup.menu, items)
  }

  private fun scheduleSelectionEmit() {
    if (selectionEmitPending) return
    selectionEmitPending = true
    post {
      selectionEmitPending = false
      emitSelection()
    }
  }

  private fun emitSelection() {
    val g = group as? MaterialButtonToggleGroup ?: return
    val values = g.checkedButtonIds
      .mapNotNull { buttonIdToIndex[it] }
      .sorted()
      .map { items[it].value }
    onSelectionChange?.invoke(values)
    // Keep the prop authoritative even when the parent declines the edit and
    // React therefore has no changed selection prop to send back.
    updateSelection()
  }

  private fun updateSelection() {
    val g = group as? MaterialButtonToggleGroup ?: return
    suppressCallbacks = true
    val selectedIds = buttonIdToIndex.filterValues { selectedValues.contains(items[it].value) }.keys
    if (selectedIds.isEmpty()) {
      // clearChecked also permits a controlled empty selection when user
      // deselection is disabled by selectionRequired.
      g.clearChecked()
    } else {
      // Check first so selectionRequired does not retain the previous last item.
      selectedIds.forEach { g.check(it) }
      for (id in buttonIdToIndex.keys) if (id !in selectedIds) g.uncheck(id)
    }
    suppressCallbacks = false
  }

  private fun updateEnabled() {
    val enabled = interactivity == "enabled"
    alpha = if (enabled) 1f else 0.5f

    val g = group ?: return
    for (i in 0 until g.childCount) {
      val button = g.getChildAt(i) as? MaterialButton ?: continue
      val index = buttonIdToIndex[button.id] ?: continue
      button.isEnabled = enabled && !items[index].disabled
    }
    splitMenuButton()?.isEnabled = enabled
  }

  // ---- Layout ----

  private var manualLayoutPending = false

  /**
   * React Native's root view ignores requestLayout after the initial pass, so
   * a native view that changes its own subtree later has to measure and lay
   * itself out. Coalesced to one pass per frame.
   */
  override fun requestLayout() {
    super.requestLayout()
    if (!manualLayoutPending) {
      manualLayoutPending = true
      PCManualLayout.beforeNextDraw(this) { if (manualLayoutPending) runManualLayout() }
    }
  }

  private fun runManualLayout() {
    manualLayoutPending = false
    // Nothing to do until Yoga has placed us; the regular pass covers that.
    if (width == 0 || height == 0) return
    measure(
      MeasureSpec.makeMeasureSpec(width, MeasureSpec.EXACTLY),
      MeasureSpec.makeMeasureSpec(height, MeasureSpec.EXACTLY)
    )
    layout(left, top, right, bottom)
  }

  // ---- Measurement ----

  private val unspecified = MeasureSpec.makeMeasureSpec(0, MeasureSpec.UNSPECIFIED)

  /**
   * The group's natural width: every button on one row, each at its own
   * width. The buttons are measured one by one and summed, with the group's
   * padding and their margins (its spacing): the group's own measure doesn't
   * give that. With an overflow mode, "wrap" refuses an AT_MOST width and
   * lays every button on its own row for UNSPECIFIED, and "menu" folds every
   * button into the menu for UNSPECIFIED (no room at all), so the group came
   * out as its menu button, as tall as that button rather than the labels
   * (clipped at large font scales); Material's overflow menu button is left
   * out. Without one, Material's size morph fixes each button's width at
   * the one it was laid out at, which a squeezed row narrowed.
   */
  private fun naturalWidth(child: MaterialButtonGroup): Int {
    val buttons = groupButtons(child)
    buttons.forEach { it.fittedWidth = 0 }
    // Lets the group set the buttons' margins (its spacing); the overflow
    // modes would fold or wrap them for an UNSPECIFIED width
    if (child.overflowMode == MaterialButtonGroup.OVERFLOW_MODE_NONE) {
      child.measure(unspecified, unspecified)
    }
    var total = child.paddingLeft + child.paddingRight
    for (button in buttons) {
      // Buttons the overflow menu folded away still count
      button.measure(unspecified, unspecified)
      val params = button.layoutParams as? MarginLayoutParams
      total += button.measuredWidth + (params?.leftMargin ?: 0) + (params?.rightMargin ?: 0)
    }
    if (child.overflowMode != MaterialButtonGroup.OVERFLOW_MODE_NONE && buttons.size > 1) {
      total += child.spacing * (buttons.size - 1)
    }
    return total
  }

  override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
    val child = group
    if (child == null) {
      setMeasuredDimension(0, 0)
      return
    }

    val natural = naturalWidth(child)
    val width = resolveDimension(widthMeasureSpec, natural)
    fitButtons(child, width)
    child.measure(MeasureSpec.makeMeasureSpec(minOf(width, natural), MeasureSpec.EXACTLY), unspecified)
    val height = resolveDimension(heightMeasureSpec, child.measuredHeight)

    child.measure(
      MeasureSpec.makeMeasureSpec(width, MeasureSpec.EXACTLY),
      MeasureSpec.makeMeasureSpec(height, MeasureSpec.EXACTLY)
    )
    setMeasuredDimension(width, height)
  }

  private fun resolveDimension(spec: Int, desired: Int): Int {
    val size = MeasureSpec.getSize(spec)
    return when (MeasureSpec.getMode(spec)) {
      // Fabric may give us 0 before the state is applied; keep the natural size then.
      MeasureSpec.EXACTLY -> if (size > 0) size else desired
      MeasureSpec.AT_MOST -> minOf(desired, size)
      else -> desired
    }
  }

  override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) {
    super.onLayout(changed, left, top, right, bottom)
    updateFrameSizeState()
  }

  /** Reports the intrinsic size to Fabric; called as soon as the state wrapper is available. */
  fun reportIntrinsicSize() = updateFrameSizeState()

  /**
   * Update Fabric state with the group's natural size, so the shadow node
   * wraps its content in Yoga layout.
   */
  private fun updateFrameSizeState() {
    val wrapper = stateWrapper ?: return
    val (widthDp, heightDp) = intrinsicSize(width) ?: return

    if (widthDp != lastReportedWidth || heightDp != lastReportedHeight) {
      lastReportedWidth = widthDp
      lastReportedHeight = heightDp

      val stateData = WritableNativeMap().apply {
        putDouble("width", widthDp.toDouble())
        putDouble("height", heightDp.toDouble())
      }
      wrapper.updateState(stateData)
    }
  }

  /**
   * The group's natural width, and its height at [availableWidth] (px) when
   * that is narrower (an overflow "wrap" group grows taller then), in dp;
   * 0 = no limit. Null before the group is built.
   */
  fun intrinsicSize(availableWidth: Int): Pair<Float, Float>? {
    val child = group ?: return null
    val naturalWidth = naturalWidth(child)
    val fittedWidth = if (availableWidth in 1 until naturalWidth) availableWidth else naturalWidth
    fitButtons(child, fittedWidth)
    child.measure(MeasureSpec.makeMeasureSpec(fittedWidth, MeasureSpec.EXACTLY), unspecified)
    val size = PixelUtil.toDIPFromPixel(naturalWidth.toFloat()) to
      PixelUtil.toDIPFromPixel(child.measuredHeight.toFloat())

    // Measuring re-wraps the labels; restore the laid-out size so they are
    // wrapped to the bounds they are drawn in.
    PCManualLayout.restoreLaidOutSize(child)
    return size
  }

  // ---- Squeezing ----

  /**
   * A group button whose width a squeezed row sets (see fitButtons). It is
   * set here rather than in the layout params, which Material's size morph
   * swaps for a copy of its own after a layout.
   */
  private class GroupButton(context: Context, attrs: AttributeSet?, defStyleAttr: Int) :
    MaterialButton(context, attrs, defStyleAttr) {

    /** The width in px in a squeezed row; 0 = the button's own. */
    var fittedWidth = 0
      set(value) {
        if (field == value) return
        field = value
        // Measured again, and so is the group, whose measure cache holds
        // the old width
        forceLayout()
        (parent as? View)?.forceLayout()
      }

    /** One line, cut off at the end, in place of wrapping (see fitButtons). */
    var truncates = false
      set(value) {
        if (field == value) return
        field = value
        maxLines = if (value) 1 else Int.MAX_VALUE
        ellipsize = if (value) TextUtils.TruncateAt.END else null
      }

    override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
      val fitted = when {
        fittedWidth <= 0 -> widthMeasureSpec
        MeasureSpec.getMode(widthMeasureSpec) == MeasureSpec.EXACTLY -> widthMeasureSpec
        MeasureSpec.getMode(widthMeasureSpec) == MeasureSpec.AT_MOST ->
          MeasureSpec.makeMeasureSpec(minOf(fittedWidth, MeasureSpec.getSize(widthMeasureSpec)), MeasureSpec.EXACTLY)
        else -> MeasureSpec.makeMeasureSpec(fittedWidth, MeasureSpec.EXACTLY)
      }
      super.onMeasure(fitted, heightMeasureSpec)
    }
  }

  /** The group's buttons (the split button's menu button included), not Material's overflow button. */
  private fun groupButtons(child: MaterialButtonGroup): List<GroupButton> =
    (0 until child.childCount).mapNotNull { child.getChildAt(it) as? GroupButton }

  /**
   * Shares the width of a row too narrow for its buttons on one line before
   * the group is measured at [width] (Material's own measure gives the
   * leading buttons their full width and the last what is left, down to a
   * letter per line). Each button keeps at least the width of the widest
   * word of its label (wordWrapWidth), so labels wrap between words, as a
   * MaterialButton's label does when it has the room; what is left goes to
   * the buttons whose labels are longer than that, in proportion to how much
   * longer. When not even the widest words fit, the buttons that need the
   * most room give it up first: they share what the others leave equally,
   * and their labels are cut off on one line with an ellipsis, as a
   * TextView's are, rather than running down the button a letter per line.
   * The overflow modes ("menu", "wrap") squeeze nothing.
   */
  private fun fitButtons(child: MaterialButtonGroup, width: Int) {
    val buttons = groupButtons(child).filter { it.visibility != View.GONE }
    buttons.forEach { it.fittedWidth = 0 }
    if (child.overflowMode != MaterialButtonGroup.OVERFLOW_MODE_NONE || width <= 0 || buttons.isEmpty()) {
      buttons.forEach { it.truncates = false }
      return
    }
    // Their margins (the group's spacing) as the group last measured them
    val margins = buttons.sumOf {
      val params = it.layoutParams as? MarginLayoutParams
      (params?.leftMargin ?: 0) + (params?.rightMargin ?: 0)
    }
    val available = width - child.paddingLeft - child.paddingRight - margins
    val naturals = buttons.map {
      it.measure(unspecified, unspecified)
      it.measuredWidth
    }
    val total = naturals.sum()
    if (total <= available) {
      buttons.forEach { it.truncates = false }
      return
    }
    val minimums = buttons.mapIndexed { i, button -> wordWrapWidth(button, naturals[i]) }
    val floor = minimums.sum()
    val widths = if (floor <= available) {
      // total > available >= floor, so some label is longer than its widest word
      val extra = (available - floor).toFloat()
      val longer = (total - floor).toFloat()
      wholePixels(minimums.mapIndexed { i, minimum -> minimum + extra * (naturals[i] - minimum) / longer }, available)
    } else {
      capped(minimums, maxOf(available, buttons.size))
    }
    buttons.forEachIndexed { i, button ->
      button.truncates = widths[i] < minimums[i]
      button.fittedWidth = widths[i]
    }
  }

  /** [shares] in whole pixels that add up to [total] (the last takes the rounding). */
  private fun wholePixels(shares: List<Float>, total: Int): List<Int> {
    val widths = shares.map { maxOf(it.toInt(), 1) }.toMutableList()
    widths[widths.size - 1] = maxOf(1, widths.last() + total - widths.sum())
    return widths
  }

  /**
   * [widths] cut down to add up to [total], the widest first: each is
   * capped at the same width, which the others leave.
   */
  private fun capped(widths: List<Int>, total: Int): List<Int> {
    var remaining = total
    var left = widths.size
    var cap = 0f
    for (width in widths.sorted()) {
      if (width.toLong() * left > remaining) {
        cap = remaining.toFloat() / left
        break
      }
      remaining -= width
      left -= 1
      cap = width.toFloat()
    }
    return wholePixels(widths.map { minOf(it.toFloat(), cap) }, total)
  }

  /**
   * The narrowest a button can be with its label wrapped only where the
   * text may break onto a new line (between words, after a hyphen; between
   * characters in Chinese or Japanese): its one-line width, less its
   * label's, plus the widest piece of the label between two line break
   * opportunities, in the button's text locale.
   */
  private fun wordWrapWidth(button: MaterialButton, natural: Int): Int {
    val text = button.text?.toString().orEmpty()
    if (text.isBlank()) return natural
    val paint = button.paint
    val breaks = BreakIterator.getLineInstance(button.textLocale)
    breaks.setText(text)
    var widest = 0f
    var start = breaks.first()
    var end = breaks.next()
    while (end != BreakIterator.DONE) {
      widest = maxOf(widest, Layout.getDesiredWidth(text.substring(start, end).trimEnd(), paint))
      start = end
      end = breaks.next()
    }
    val whole = Layout.getDesiredWidth(text, paint)
    // A pixel of slack, so the widest word isn't broken by rounding
    return minOf(natural, ceil(natural - whole + widest).toInt() + 1)
  }
}
