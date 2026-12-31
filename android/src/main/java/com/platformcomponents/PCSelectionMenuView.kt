package com.platformcomponents

import android.annotation.SuppressLint
import android.content.Context
import android.content.res.ColorStateList
import android.graphics.drawable.ColorDrawable
import android.graphics.drawable.Drawable
import android.graphics.drawable.RippleDrawable
import android.text.InputType
import android.text.TextUtils
import android.util.Log
import android.util.TypedValue
import android.view.ContextThemeWrapper
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.ViewTreeObserver
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import android.widget.AdapterView
import android.widget.ArrayAdapter
import android.widget.BaseAdapter
import android.widget.Filter
import android.widget.Filterable
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.Spinner
import android.widget.TextView
import androidx.appcompat.widget.PopupMenu
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.core.widget.TextViewCompat
import com.facebook.react.bridge.WritableNativeMap
import com.facebook.react.uimanager.PixelUtil
import com.facebook.react.uimanager.StateWrapper
import com.facebook.react.views.scroll.ReactScrollViewHelper
import com.google.android.material.R as MaterialR
import com.google.android.material.color.MaterialColors
import com.google.android.material.textfield.MaterialAutoCompleteTextView
import com.google.android.material.textfield.TextInputLayout
import java.util.Locale

class PCSelectionMenuView(context: Context) : FrameLayout(context), ReactScrollViewHelper.HasStateWrapper {

  data class Option(
    val label: String,
    val data: String,
    val subtitle: String = "",
    val icon: PCButtonSupport.Icon = PCButtonSupport.NO_ICON,
    val disabled: Boolean = false
  ) {
    /** Has content beyond a label, which needs the rich dropdown rows. */
    val isRich: Boolean get() = subtitle.isNotEmpty() || icon.isPresent
  }

  companion object {
    /** The system Spinner's minimum height: Material's touch target. */
    private const val SPINNER_MIN_HEIGHT_DP = 48f
    private const val TAG = "PCSelectionMenu"
    private const val HEADLESS_GROUP_ID = 0
    /** The longest wait for a keyboard to hide before a list opens anyway. */
    private const val KEYBOARD_HIDE_TIMEOUT_MS = 600L
  }

  // --- State Wrapper for Fabric state updates ---
  override var stateWrapper: StateWrapper? = null

  private var lastReportedWidth: Float = 0f
  private var lastReportedHeight: Float = 0f

  // --- Props ---
  var options: List<Option> = emptyList()
  var selectedData: String = "" // sentinel for none

  var interactivity: String = "enabled" // "enabled" | "disabled"
  var placeholder: String? = null

  var anchorMode: String = "headless" // "inline" | "headless"
  var visible: String = "closed"      // "open" | "closed" (headless only)

  // Only used to choose inline rendering style.
  var androidMaterial: String? = "system" // "system" | "m3"

  // Embedded M3 only: the field accepts typing and filters the options.
  var androidSearchable: Boolean = false

  // Embedded M3 only: the exposed dropdown style.
  var androidVariant: String = "outlined" // "outlined" | "filled"
  var androidDense: Boolean = false

  // Embedded: the field size in dp, as on TextField; 0 / negative = the widget's.
  var minFieldHeight: Float = 0f
  var fieldPaddingHorizontal: Float = -1f

  /** The field's padding as its style set it, which the field size adjusts. */
  private var stylePadding = IntArray(4)
  /** The Spinner's minimum height without minFieldHeight (at least 48dp). */
  private var spinnerStyleMinHeight = 0

  /** The `haptics` prop; the manager plays it with the user's action (see PCHaptics). */
  var haptics: String = ""

  /**
   * The `testID` (see the manager's setTestId). Embedded, it is the view tag
   * of the field (the dropdown's text field or the Spinner), which carries
   * the label and takes the touches; headless, of this view.
   */
  var menuTestID: String = ""

  /** Embedded: the `accessibilityLabel`, on the field; "" = the field's own. */
  var spokenLabel: String = ""

  // Embedded: the field around the menu, as on TextField
  var label: String = ""
  var supportingText: String = ""
  var errorState: String = "none" // "none" | "error"
  var errorText: String = ""
  /** testID of the line below the field (the supporting text or the error) */
  var supportingTextTestID: String = ""
  /** Keep the line below the field while it's empty */
  var reserveSupportingText: Boolean = false
  var errorColor: Int? = null
  var containerColor: Int? = null
  var maxFontSizeMultiplier: Float = 0f // < 1 = no cap

  // --- Events ---
  var onSelect: ((index: Int, label: String, data: String) -> Unit)? = null
  var onRequestClose: (() -> Unit)? = null

  // --- Inline UI ---
  /** The embedded field's outermost view: the TextInputLayout, or the Spinner's column. */
  private var inlineWidget: View? = null
  private var inlineLayout: TextInputLayout? = null
  /** The supporting / error line under the Spinner */
  private var inlineHelper: TextView? = null
  /** The Material field's helper text and error, as on TextField */
  private val supportingLine = PCTextInputSupport.SupportingLine()
  private var inlineText: MaterialAutoCompleteTextView? = null
  private var inlineSpinner: Spinner? = null
  private var inlineDropdownOverlay: View? = null
  private var inlineSpinnerSuppressCount = 0
  private var inlineSpinnerPendingSelection: String? = null
  private var inlineSpinnerHasPlaceholder = false

  // --- Headless UI (true picker) ---
  private var headlessMenu: PopupMenu? = null

  /** An open waiting for another field's keyboard to go (hideKeyboardThen). */
  private var pendingOpen: Any? = null
  private var headlessMenuShowing = false
  private var headlessDismissProgrammatic = false
  private var headlessDismissAfterSelect = false
  private var headlessOpenToken = 0

  // --- Native theme ---
  // Widgets read theme colors when they are created, so they are rebuilt when the
  // native theme changes (brand color, light/dark switch).
  private var builtThemeVersion = PCNativeTheme.version
  private val nativeThemeListener = PCNativeTheme.Listener {
    PCThemeSupport.clearColorStateListCaches(this)
    rebuildUI()
  }

  init {
    minimumHeight = 0
    minimumWidth = 0
    // Allow content to draw outside bounds if Yoga assigns less space than needed
    clipChildren = false
    clipToPadding = false
    rebuildUI()
  }

  // Track if we've requested a layout update after first measure
  private var hasRequestedLayoutUpdate = false

  // Headless needs a non-zero anchor rect for dropdown
  override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
    if (anchorMode == "headless") {
      val w = MeasureSpec.getSize(widthMeasureSpec)
      setMeasuredDimension(if (w > 0) w else 1, 1)
      return
    }

    // Inline mode: Always measure children with UNSPECIFIED height to get intrinsic size.
    // This ensures TextInputLayout/Spinner can report their true desired height
    // regardless of what constraints React Native passed.
    val unconstrainedHeightSpec = MeasureSpec.makeMeasureSpec(0, MeasureSpec.UNSPECIFIED)
    super.onMeasure(widthMeasureSpec, unconstrainedHeightSpec)
    if (MeasureSpec.getSize(widthMeasureSpec) > 0) {
      repeat(fitPlaceholderLines()) { super.onMeasure(widthMeasureSpec, unconstrainedHeightSpec) }
    }

    val intrinsicHeight = measuredHeight

    // A taller height from Yoga (an app's style height) is kept, and the
    // field sits centered in it. A shorter one would clip the field, so the
    // field's own height wins over it.
    val exact = MeasureSpec.getMode(heightMeasureSpec) == MeasureSpec.EXACTLY
    val height = if (exact) maxOf(MeasureSpec.getSize(heightMeasureSpec), intrinsicHeight) else intrinsicHeight
    if (height != intrinsicHeight) {
      super.onMeasure(widthMeasureSpec, MeasureSpec.makeMeasureSpec(height, MeasureSpec.EXACTLY))
    }
    setMeasuredDimension(measuredWidth, height)
  }

  /**
   * Lets a placeholder too long for one line wrap, as a TextField's label
   * does (see PCTextInputSupport.fitHintLines), after a measure at the
   * field's real width. Over a selected option it is always floated.
   * Returns how many more measures the field needs.
   */
  private fun fitPlaceholderLines(): Int {
    val til = inlineLayout ?: return 0
    val actv = inlineText ?: return 0
    val changed = PCTextInputSupport.fitHintLines(til, actv, staysFloated = selectedLabel().isNotEmpty())
    if (til.hintMaxLines == 1) {
      // Material never undoes the room it made for more lines; fresh
      // widgets lay a placeholder that fits again out as any other
      if (changed) post { if (inlineLayout === til) rebuildUI() }
      return 0
    }
    // Material works out the room for the lines at the end of a measure,
    // for the next one to use; two when the limit only just changed
    return if (changed) 2 else 1
  }

  // Override requestLayout to handle React Native's layout timing.
  // This ensures that after children are added/measured, we trigger
  // a re-layout that React Native's Yoga can pick up.
  override fun requestLayout() {
    super.requestLayout()
    // Post a measure/layout pass to ensure the view is properly sized
    // after React Native's initial layout pass
    if (!hasRequestedLayoutUpdate && anchorMode == "inline") {
      hasRequestedLayoutUpdate = true
      measureAndLayoutPending = true
      // Before the next frame draws, or that frame shows the rebuilt field blank
      PCManualLayout.beforeNextDraw(this) {
        if (measureAndLayoutPending) measureAndLayout.run()
      }
    }
  }

  private var measureAndLayoutPending = false

  private val measureAndLayout = Runnable {
    measureAndLayoutPending = false
    if (!isAttachedToWindow || anchorMode != "inline") return@Runnable

    // Re-measure to get correct intrinsic height
    measure(
      MeasureSpec.makeMeasureSpec(width, MeasureSpec.EXACTLY),
      MeasureSpec.makeMeasureSpec(0, MeasureSpec.UNSPECIFIED)
    )
    // Force layout with at least the measured height - this overrides a
    // shorter height from Yoga to ensure the component isn't clipped
    layout(left, top, right, top + maxOf(height, measuredHeight))
  }

  /**
   * Lays the field out again in place. React Native's root ignores
   * requestLayout after the first pass, and Material swaps the helper text
   * for the error (and floats the label) inside a field that keeps its
   * height, so nothing else would measure the new views.
   */
  private fun relayoutInline() {
    if (anchorMode != "inline" || measureAndLayoutPending) return
    measureAndLayoutPending = true
    PCManualLayout.beforeNextDraw(this) {
      if (measureAndLayoutPending) measureAndLayout.run()
    }
  }

  override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) {
    if (anchorMode != "inline") {
      super.onLayout(changed, left, top, right, bottom)
      return
    }

    // For inline mode, we may need to override Yoga's assigned height.
    // First, measure ourselves to get intrinsic height.
    val widthSpec = MeasureSpec.makeMeasureSpec(right - left, MeasureSpec.EXACTLY)
    val heightSpec = MeasureSpec.makeMeasureSpec(0, MeasureSpec.UNSPECIFIED)
    measure(widthSpec, heightSpec)

    val intrinsicHeight = measuredHeight
    val assignedHeight = bottom - top

    // If Yoga gave us less height than we need, resize
    val actualBottom = if (assignedHeight < intrinsicHeight) {
      top + intrinsicHeight
    } else {
      bottom
    }

    // Layout children with the correct bounds
    super.onLayout(changed, left, top, right, actualBottom)
    // Material creates the helper, error and placeholder views as they are
    // needed; cap the new ones, as TextField does
    inlineWidget?.let { PCThemeSupport.capTextSizes(it, maxFontSizeMultiplier) }

    // Update Fabric state with measured dimensions
    updateFrameSizeState()

    // If we resized, update our own bounds
    if (actualBottom != bottom) {
      // Use setFrame to update our bounds without triggering another layout pass
      post {
        if (isAttachedToWindow && anchorMode == "inline") {
          layout(left, top, right, actualBottom)
        }
      }
    }
  }

  /**
   * Update Fabric state with the measured frame size.
   * This allows the shadow node to use actual measured dimensions for Yoga layout.
   */
  private fun updateFrameSizeState() {
    if (anchorMode != "inline") return
    val wrapper = stateWrapper ?: return

    // Get the actual inline widget
    val inlineWidget: View = inlineWidget ?: return

    val density = resources.displayMetrics.density

    // Use AT_MOST with a large upper bound rather than UNSPECIFIED.
    // TextInputLayout (and other composite views) can return incorrect
    // intrinsic widths with UNSPECIFIED because their children don't
    // handle that mode reliably. AT_MOST mirrors normal layout behavior.
    val maxPx = (10000 * density).toInt()
    val widthSpec = MeasureSpec.makeMeasureSpec(maxPx, MeasureSpec.AT_MOST)
    val heightSpec = MeasureSpec.makeMeasureSpec(0, MeasureSpec.UNSPECIFIED)
    inlineWidget.measure(widthSpec, heightSpec)
    val intrinsicWidthPx = inlineWidget.measuredWidth
    var intrinsicHeightPx = inlineWidget.measuredHeight

    // Measure the widget again at the size it is laid out at, or a later
    // layout pass places it at its natural width (a full-width field's box
    // shrank to its text)
    if (inlineWidget.width > 0 && inlineWidget.height > 0) {
      if ((inlineLayout?.hintMaxLines ?: 1) != 1) {
        // A placeholder on more than one line takes the height it has at the
        // field's width; the wide measure above fits it on one. Twice, as
        // Material sizes the room for the lines at the end of a measure.
        repeat(2) {
          inlineWidget.measure(MeasureSpec.makeMeasureSpec(inlineWidget.width, MeasureSpec.EXACTLY), heightSpec)
        }
        intrinsicHeightPx = inlineWidget.measuredHeight
      }
      inlineWidget.measure(
        MeasureSpec.makeMeasureSpec(inlineWidget.width, MeasureSpec.EXACTLY),
        MeasureSpec.makeMeasureSpec(inlineWidget.height, MeasureSpec.EXACTLY)
      )
    }

    val widthDp = PixelUtil.toDIPFromPixel(intrinsicWidthPx.toFloat())
    val rawHeightDp = PixelUtil.toDIPFromPixel(intrinsicHeightPx.toFloat())

    Log.d(TAG, "updateFrameSizeState: widget=${inlineWidget.javaClass.simpleName}, intrinsicWidthPx=$intrinsicWidthPx, widthDp=$widthDp, intrinsicHeightPx=$intrinsicHeightPx, rawHeightDp=$rawHeightDp, minimumHeight=$minimumHeight, density=$density")

    // Only update if changed
    if (widthDp != lastReportedWidth || rawHeightDp != lastReportedHeight) {
      lastReportedWidth = widthDp
      lastReportedHeight = rawHeightDp

      val stateData = WritableNativeMap().apply {
        putDouble("width", widthDp.toDouble())
        putDouble("height", rawHeightDp.toDouble())
      }
      wrapper.updateState(stateData)
    }
  }

  // ---- Public apply* (called by manager) ----

  fun applyOptions(newOptions: List<Option>) {
    if (options == newOptions) return
    options = newOptions
    Log.d(TAG, "applyOptions size=${options.size}")
    refreshAdapters()
    refreshSelections()
  }

  fun applySelectedData(data: String?) {
    val next = data ?: ""
    if (selectedData == next) return
    selectedData = next
    Log.d(TAG, "applySelectedData")
    refreshSelections()
  }

  fun applyInteractivity(value: String?) {
    interactivity = if (value == "disabled") "disabled" else "enabled"
    Log.d(TAG, "applyInteractivity interactivity=$interactivity")
    updateEnabledState()

    // If disabled while open, request close.
    if (interactivity != "enabled" && visible == "open") {
      Log.d(TAG, "applyInteractivity disabled while open -> requestClose")
      if (anchorMode == "headless" && headlessMenuShowing) {
        headlessDismissProgrammatic = true
        headlessMenu?.dismiss()
      } else {
        onRequestClose?.invoke()
      }
    }
  }

  fun applyPlaceholder(value: String?) {
    if (placeholder == value) return
    placeholder = value
    applyHintAndPlaceholder()
    if (inlineSpinner != null) {
      refreshAdapters()
      refreshSelections()
    }

    // Re-measure after placeholder change
    if (anchorMode == "inline") {
      post { updateFrameSizeState() }
    }
  }

  fun applyAnchorMode(value: String?) {
    val newMode = when (value) {
      "inline", "headless" -> value
      else -> "headless"
    }
    if (anchorMode == newMode) return
    anchorMode = newMode
    Log.d(TAG, "applyAnchorMode anchorMode=$anchorMode")
    if (anchorMode != "headless") {
      headlessOpenToken += 1
      if (headlessMenuShowing) {
        headlessDismissProgrammatic = true
        headlessMenu?.dismiss()
      }
    }
    rebuildUI()
  }

  fun applyVisible(value: String?) {
    visible = when (value) {
      "open", "closed" -> value
      else -> "closed"
    }
    Log.d(TAG, "applyVisible visible=$visible anchorMode=$anchorMode")
    headlessOpenToken += 1
    val token = headlessOpenToken

    if (anchorMode != "headless") return

    if (visible == "open") {
      presentHeadlessIfNeeded(token)
    } else {
      Log.d(TAG, "applyVisible close -> dismiss")
      if (headlessMenuShowing) {
        headlessDismissProgrammatic = true
        headlessMenu?.dismiss()
      }
    }
  }

  fun applyAndroidMaterial(value: String?) {
    val newValue = value ?: "system"
    if (androidMaterial == newValue) return
    androidMaterial = newValue
    if (anchorMode == "inline") rebuildUI()
  }

  fun applyAndroidSearchable(value: Boolean) {
    if (androidSearchable == value) return
    androidSearchable = value
    if (anchorMode == "inline" && parseMaterial(androidMaterial) == MaterialMode.M3) rebuildUI()
  }

  fun applyAndroidStyle(variant: String?, dense: Boolean) {
    val newVariant = if (variant == "filled") "filled" else "outlined"
    if (androidVariant == newVariant && androidDense == dense) return
    androidVariant = newVariant
    androidDense = dense
    if (anchorMode == "inline" && parseMaterial(androidMaterial) == MaterialMode.M3) rebuildUI()
  }

  fun applyTestID(value: String) {
    if (menuTestID == value) return
    menuTestID = value
    applyFieldAccessibility()
  }

  fun applySpokenLabel(value: String) {
    if (spokenLabel == value) return
    spokenLabel = value
    applyFieldAccessibility()
  }

  fun applyLabel(value: String) {
    if (label == value) return
    label = value
    applyHintAndPlaceholder()
    // The Spinner shows the label while nothing is selected, without a placeholder
    if (inlineSpinner != null) {
      refreshAdapters()
      refreshSelections()
    }
    applyFieldAccessibility()
    if (anchorMode == "inline") post { updateFrameSizeState() }
  }

  fun applySupportingLine(supporting: String, state: String, message: String, testID: String, reserved: Boolean) {
    val nextState = if (state == "error") "error" else "none"
    if (supportingText == supporting && errorState == nextState && errorText == message &&
      supportingTextTestID == testID && reserveSupportingText == reserved
    ) return
    supportingText = supporting
    errorState = nextState
    errorText = message
    supportingTextTestID = testID
    reserveSupportingText = reserved
    applyHelperAndError()
  }

  fun applyFieldColors(error: Int?, container: Int?) {
    if (errorColor == error && containerColor == container) return
    // A color taken away goes back to the style's: fresh widgets have it
    val cleared = (errorColor != null && error == null) || (containerColor != null && container == null)
    errorColor = error
    containerColor = container
    if (cleared) {
      if (anchorMode == "inline") rebuildUI()
    } else {
      applyFieldColorProps()
    }
  }

  fun applyMaxFontSizeMultiplier(value: Float) {
    if (maxFontSizeMultiplier == value) return
    maxFontSizeMultiplier = value
    // Fresh widgets start from their uncapped sizes
    if (anchorMode == "inline") rebuildUI()
  }

  /** The line below the field: the supporting text and the error state. */
  private val lineText: PCTextInputSupport.LineText
    get() = PCTextInputSupport.LineText(
      supportingText, errorState, errorText, reserveSupportingText, supportingTextTestID
    )

  /**
   * The Material field's label, as on TextField: with one, the layout floats
   * it and shows the placeholder while it is floated; without one the
   * placeholder is the floating label, as before labels existed.
   */
  private fun applyHintAndPlaceholder() {
    val til = inlineLayout ?: return
    if (label.isNotEmpty()) {
      til.hint = label
      til.placeholderText = placeholder?.ifEmpty { null }
    } else {
      til.placeholderText = null
      til.hint = placeholder
    }
    requestLayout()
    relayoutInline()
  }

  /** The supporting / error line below the field, as on TextField. */
  private fun applyHelperAndError() {
    inlineLayout?.let { supportingLine.apply(it, lineText, characterCount = false) }
    inlineHelper?.let { PCTextInputSupport.applySystemHelper(it, lineText, errorColor) }
    if (anchorMode == "inline") {
      requestLayout()
      relayoutInline()
      post { updateFrameSizeState() }
    }
  }

  /** errorColor and containerColor over the Material style's colors. */
  private fun applyFieldColorProps() {
    val til = inlineLayout
    if (til != null) {
      PCTextInputSupport.applyErrorColor(til, errorColor)
      PCTextInputSupport.applyContainerColor(til, containerColor)
    }
    inlineHelper?.let { PCTextInputSupport.applySystemHelper(it, lineText, errorColor) }
  }

  /** What the Spinner shows while nothing is selected: the placeholder, else the label. */
  private val spinnerHint: String
    get() = placeholder.orEmpty().ifEmpty { label }

  /**
   * The embedded field is the one view with the testID (its view tag and
   * resource-id, see PCTestID) and the label, so finding it by ID, reading its label and
   * tapping it reach one element, and TalkBack announces it once.
   * - The dropdown's text field: TalkBack reads its text (the selected
   *   option) with Material's floating label (the placeholder); `spokenLabel`
   *   is its content description, as on TextField, which is also what
   *   Detox's toHaveLabel reads on an EditText.
   * - The Spinner: its content description is `spokenLabel`, else the shown
   *   option or placeholder (what TalkBack read from its row before).
   * With `spokenLabel`, the shown option is the field's state description.
   */
  private fun applyFieldAccessibility() {
    val field: View? = inlineText ?: inlineSpinner
    val id = menuTestID.ifEmpty { null }
    // React Native's test-id key gives the host view its resource-id
    if (anchorMode == "inline" && field != null) {
      tag = null
      setTag(com.facebook.react.R.id.react_test_id, null)
      PCTestID.apply(field, id)
    } else {
      tag = id
      setTag(com.facebook.react.R.id.react_test_id, id)
    }
    val shown = options.firstOrNull { it.data == selectedData }?.label
    inlineText?.let { actv ->
      // The Material layout gives TalkBack the label (or placeholder) and the error
      actv.contentDescription = spokenLabel.ifEmpty { null }
      ViewCompat.setStateDescription(actv, if (spokenLabel.isEmpty()) null else shown)
    }
    inlineSpinner?.let { sp ->
      val text = shown ?: spinnerHint
      // Labeled as TextField is: accessibilityLabel, else the label
      val spoken = spokenLabel.ifEmpty { label }
      sp.contentDescription = spoken.ifEmpty { text }.ifEmpty { null }
      ViewCompat.setStateDescription(sp, if (spoken.isEmpty()) null else text.ifEmpty { null })
    }
  }

  fun applyFieldSize(minHeight: Float, paddingHorizontal: Float) {
    if (minFieldHeight == minHeight && fieldPaddingHorizontal == paddingHorizontal) return
    minFieldHeight = minHeight
    fieldPaddingHorizontal = paddingHorizontal
    applyFieldMetrics()
  }

  /**
   * minFieldHeight and fieldPaddingHorizontal, as TextField applies them: as
   * padding on the field's text, so a taller field keeps its text centered
   * (and Material's resting label level with it). The end keeps the style's
   * padding, which leaves room for the dropdown arrow.
   */
  private fun applyFieldMetrics() {
    val (start, top, end, bottom) = stylePadding
    val horizontal =
      if (fieldPaddingHorizontal >= 0) PixelUtil.toPixelFromDIP(fieldPaddingHorizontal).toInt() else start
    inlineText?.let { field ->
      var extra = 0
      if (minFieldHeight > 0) {
        // The height of one line, as the text's layout gives it
        val metrics = field.paint.fontMetricsInt
        val line = if (field.includeFontPadding) metrics.bottom - metrics.top else metrics.descent - metrics.ascent
        extra = maxOf(0, PixelUtil.toPixelFromDIP(minFieldHeight).toInt() - (top + bottom + line))
      }
      field.setPaddingRelative(horizontal, top + extra / 2, end, bottom + extra - extra / 2)
    }
    inlineSpinner?.let { spinner ->
      spinner.setPaddingRelative(horizontal, top, end, bottom)
      spinner.minimumHeight =
        if (minFieldHeight > 0) PixelUtil.toPixelFromDIP(minFieldHeight).toInt() else spinnerStyleMinHeight
    }
    requestLayout()
  }

  /** The embedded M3 field takes typing to filter the options. */
  private val isSearchable: Boolean
    get() = androidSearchable && anchorMode == "inline" && parseMaterial(androidMaterial) == MaterialMode.M3

  // ---- UI building ----

  private fun rebuildUI() {
    builtThemeVersion = PCNativeTheme.version
    if (headlessMenuShowing) {
      headlessDismissProgrammatic = true
      headlessMenu?.dismiss()
    }
    inlineText?.dismissDropDown()
    detachInlineDropdownOverlay()
    inlineDropdownOverlay = null
    removeAllViews()
    inlineWidget = null
    inlineLayout = null
    inlineHelper = null
    inlineText = null
    inlineSpinner = null
    inlineSpinnerSuppressCount = 0
    inlineSpinnerPendingSelection = null
    inlineSpinnerHasPlaceholder = false
    headlessMenu = null
    headlessMenuShowing = false
    headlessDismissProgrammatic = false
    headlessDismissAfterSelect = false
    hasRequestedLayoutUpdate = false
    lastReportedWidth = 0f
    lastReportedHeight = 0f

    // Headless should be invisible but anchorable.
    alpha = if (anchorMode == "headless") 0.01f else 1f
    Log.d(TAG, "rebuildUI anchorMode=$anchorMode alpha=$alpha")

    if (anchorMode == "inline") {
      buildInline()
    } else {
      buildHeadless()
    }

    refreshAdapters()
    refreshSelections()
    updateEnabledState()
    if (anchorMode == "inline") {
      applyHelperAndError()
      applyFieldColorProps()
    }
    applyFieldAccessibility()
    requestLayout()
  }

  private fun buildInline() {
    val mode = parseMaterial(androidMaterial)

    // The widget's own height decides (minFieldHeight can raise it)
    minimumHeight = 0

    if (mode == MaterialMode.M3) {
      // M3 exposed dropdown menu - the standard Material 3 way. The style
      // (outlined or filled, dense or not) comes from the textInputStyle of a
      // theme overlay, and sets the box mode the dropdown icon needs.
      // Material widgets need a Material theme; fall back to Material 3 defaults instead of crashing.
      val base = PCThemeSupport.materialContext(context, "SelectionMenu")
      val styleOverlay = when {
        androidVariant == "filled" && androidDense -> R.style.PCSelectionMenu_Filled_Dense
        androidVariant == "filled" -> R.style.PCSelectionMenu_Filled
        androidDense -> R.style.PCSelectionMenu_Outlined_Dense
        else -> R.style.PCSelectionMenu_Outlined
      }
      val til = TextInputLayout(ContextThemeWrapper(base, styleOverlay)).apply {
        // The field fills the width it gets (its content's, unless the app
        // sets one) and sits centered in a taller row
        layoutParams = FrameLayout.LayoutParams(
          FrameLayout.LayoutParams.MATCH_PARENT,
          FrameLayout.LayoutParams.WRAP_CONTENT,
          Gravity.CENTER_VERTICAL
        )
        // The label, else the placeholder (see applyHintAndPlaceholder)
        hint = label.ifEmpty { placeholder }
        endIconMode = TextInputLayout.END_ICON_DROPDOWN_MENU
      }

      val actv = InlineAutoCompleteTextView(til.context)
      inlineText = actv
      actv.apply {
        layoutParams = LinearLayout.LayoutParams(
          ViewGroup.LayoutParams.MATCH_PARENT,
          ViewGroup.LayoutParams.WRAP_CONTENT
        )

        if (isSearchable) {
          // Typing filters the options (see OptionAdapter). The text is only a
          // query: selection still comes from picking an option.
          inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS
          imeOptions = EditorInfo.IME_ACTION_DONE
          // The first tap selects the label, so typing replaces it
          setSelectAllOnFocus(true)
          setOnEditorActionListener { _, actionId, _ ->
            if (actionId == EditorInfo.IME_ACTION_DONE) {
              clearFocus()
              true
            } else {
              false
            }
          }
        } else {
          // Keep it a real text editor so the popup behaves modally
          inputType = InputType.TYPE_CLASS_TEXT

          // Prevent keyboard
          showSoftInputOnFocus = false

          // Optional: keep it from being typed into
          keyListener = null
          isCursorVisible = false
        }

        // Highlight the selected option in the dropdown, like the M3 exposed dropdown menu.
        // The adapter from setSimpleItems() marks the item whose text matches the field.
        simpleItemSelectedColor = MaterialColors.getColor(
          til.context,
          com.google.android.material.R.attr.colorSecondaryContainer,
          0
        )

        // Nice UX: click anywhere opens dropdown
        setOnClickListener { showDropDown() }

        setOnItemClickListener { _, _, position, _ ->
          // A filtered list's positions differ from the options'
          val opt = (adapter as? OptionAdapter)?.getItem(position)
            ?: options.getOrNull(position)
            ?: return@setOnItemClickListener
          val index = options.indexOf(opt)
          if (interactivity != "enabled" || opt.disabled) {
            post { refreshSelections() }
            return@setOnItemClickListener
          }
          onSelect?.invoke(index, opt.label, opt.data)
          post { refreshSelections() }
          detachInlineDropdownOverlay()
          if (isSearchable) clearFocus()
        }

        setOnTouchListener { _, e ->
          if (e.action == android.view.MotionEvent.ACTION_UP) {
            showDropDown()
          }
          false // let default handling run
        }
      }

      // Before it joins the layout, which sizes the resting label from it
      PCThemeSupport.capTextSize(actv, maxFontSizeMultiplier)
      til.addView(actv)
      if (isSearchable) {
        // Set after the field joins the layout, whose dropdown icon installs its
        // own focus listener; that one still runs first.
        val materialFocusListener = actv.onFocusChangeListener
        actv.setOnFocusChangeListener { view, hasFocus ->
          materialFocusListener?.onFocusChange(view, hasFocus)
          if (hasFocus) return@setOnFocusChangeListener
          // Leaving the field: the query goes, and the field shows the
          // selected option again (or the placeholder)
          actv.dismissDropDown()
          showSelectedText()
          val imm = context.getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
          imm?.hideSoftInputFromWindow(view.windowToken, 0)
        }
      }
      addView(til)
      inlineLayout = til
      inlineWidget = til
      applyHintAndPlaceholder()
      stylePadding = intArrayOf(actv.paddingStart, actv.paddingTop, actv.paddingEnd, actv.paddingBottom)
    } else {
      // SYSTEM mode: Use custom Spinner with dropdown mode to ensure callbacks fire
      // The platform Spinner on purpose: we style it ourselves, and
      // AppCompatSpinner would change its background tint and popup.
      @SuppressLint("AppCompatCustomView")
      val sp = object : Spinner(context, null, android.R.attr.spinnerStyle, Spinner.MODE_DROPDOWN) {
        override fun setSelection(position: Int, animate: Boolean) {
          val oldPos = selectedItemPosition
          val selectionAdapter = adapter
          super.setSelection(position, animate)

          // Manually trigger onItemSelectedListener if selection changed
          // This is needed because Spinner doesn't always trigger the callback when
          // the selection changes via user interaction with the dropdown
          if (position != oldPos && onItemSelectedListener != null) {
            post {
              if (adapter !== selectionAdapter || selectedItemPosition != position) return@post
              onItemSelectedListener?.onItemSelected(
                this,
                selectedView,
                position,
                getItemIdAtPosition(position)
              )
            }
          }
        }

        override fun setSelection(position: Int) {
          val oldPos = selectedItemPosition
          val selectionAdapter = adapter
          super.setSelection(position)

          // Manually trigger onItemSelectedListener if selection changed
          if (position != oldPos && onItemSelectedListener != null) {
            post {
              if (adapter !== selectionAdapter || selectedItemPosition != position) return@post
              onItemSelectedListener?.onItemSelected(
                this,
                selectedView,
                position,
                getItemIdAtPosition(position)
              )
            }
          }
        }

        // The list gets the whole window, as below for the dropdown (#278)
        override fun performClick(): Boolean {
          if (pendingOpen != null) return true
          hideKeyboardThen(this) { super.performClick() }
          return true
        }
      }

      // Set listener FIRST, before adapter
      sp.onItemSelectedListener = object : AdapterView.OnItemSelectedListener {
        override fun onItemSelected(
          parent: AdapterView<*>,
          view: View?,
          position: Int,
          id: Long
        ) {
          // If suppress count > 0, this is a programmatic change (ignore it)
          if (inlineSpinnerSuppressCount > 0) return

          if (interactivity != "enabled") return
          // Spinner can notify both synchronously and on its next layout; the
          // fallback in setSelection must not duplicate a single user selection.
          if (position != sp.selectedItemPosition) return

          val index = position - if (inlineSpinnerHasPlaceholder) 1 else 0
          val opt = options.getOrNull(index) ?: return
          if (opt.disabled) {
            post { refreshSelections() }
            return
          }

          // Only fire callback if selection actually changed
          if (opt.data == selectedData) return
          if (inlineSpinnerPendingSelection == opt.data) return
          inlineSpinnerPendingSelection = opt.data

          // Don't update selectedData here - let applySelectedData handle it
          // This ensures refreshSelections() is called to update the Spinner's display
          onSelect?.invoke(index, opt.label, opt.data)
          post {
            if (inlineSpinner === sp) {
              refreshSelections()
              inlineSpinnerPendingSelection = null
            }
          }
        }

        override fun onNothingSelected(parent: AdapterView<*>) {
          // No-op
        }
      }

      sp.apply {
        layoutParams = LinearLayout.LayoutParams(
          LinearLayout.LayoutParams.WRAP_CONTENT,
          LinearLayout.LayoutParams.WRAP_CONTENT
        )
        visibility = View.VISIBLE
      }

      // The Spinner over its supporting / error line, as the platform
      // TextField's; the line is gone while it has nothing to show
      val helper = PCTextInputSupport.createSystemHelper(context)
      val column = LinearLayout(context).apply {
        orientation = LinearLayout.VERTICAL
        layoutParams = FrameLayout.LayoutParams(
          FrameLayout.LayoutParams.WRAP_CONTENT,
          FrameLayout.LayoutParams.WRAP_CONTENT,
          Gravity.CENTER_VERTICAL
        )
        addView(sp)
        addView(helper)
      }
      PCThemeSupport.capTextSize(helper, maxFontSizeMultiplier)

      addView(column)
      inlineWidget = column
      inlineHelper = helper
      inlineSpinner = sp
      stylePadding = intArrayOf(sp.paddingStart, sp.paddingTop, sp.paddingEnd, sp.paddingBottom)
      // At least Material's 48dp touch target: the Spinner itself is only as
      // tall as its text
      spinnerStyleMinHeight =
        maxOf(sp.minimumHeight, (SPINNER_MIN_HEIGHT_DP * resources.displayMetrics.density).toInt())
    }
    applyFieldMetrics()
  }

  private fun buildHeadless() {
    val popup = PopupMenu(context, this@PCSelectionMenuView).apply {
      setOnMenuItemClickListener { item ->
        val index = item.itemId
        if (interactivity != "enabled" || options.getOrNull(index)?.disabled != false) {
          return@setOnMenuItemClickListener false
        }
        Log.d(TAG, "headless onMenuItemClick index=$index")
        headlessDismissAfterSelect = true
        handleHeadlessSelection(index)
        true
      }
      setOnDismissListener {
        val programmatic = headlessDismissProgrammatic || headlessDismissAfterSelect
        headlessDismissProgrammatic = false
        headlessDismissAfterSelect = false
        headlessMenuShowing = false
        if (programmatic) {
          Log.d(TAG, "headless onDismiss programmatic")
        } else {
          Log.d(TAG, "headless onDismiss -> requestClose")
          onRequestClose?.invoke()
        }
      }
    }

    headlessMenu = popup
    Log.d(TAG, "buildHeadless menu=${System.identityHashCode(popup)}")
    refreshHeadlessMenu()
  }

  private fun updateEnabledState() {
    val enabled = interactivity == "enabled"
    inlineLayout?.isEnabled = enabled
    inlineText?.isEnabled = enabled
    inlineSpinner?.isEnabled = enabled
  }

  private fun refreshAdapters() {
    val labels = options.map { it.label }
    val rich = options.any { it.isRich }

    inlineText?.let { actv ->
      if (rich || isSearchable || options.any { it.disabled }) {
        // Icon + label + subtitle rows, filtered by the typed query
        actv.setAdapter(OptionAdapter(actv.context, options))
      } else {
        // Material's simple-item adapter highlights the selected option (simpleItemSelectedColor).
        actv.setSimpleItems(labels.toTypedArray())
      }
    }

    inlineSpinner?.let { sp ->
      suppressInlineSpinnerCallbacks(sp)
      // The platform Spinner keeps its own rows (labels only): its dropdown is
      // sized to its widest row and anchored at the field's start, so rich
      // rows would run off the screen's edge.
      // Spinner needs a selected row even for null. Use a normal disabled
      // placeholder until a value is selected, then show only real options.
      // ListView measures zero-height rows with UNSPECIFIED height, so a GONE
      // placeholder can leave a full-height row with unreliable touch bounds.
      val hasPlaceholder = options.none { it.data == selectedData }
      inlineSpinnerHasPlaceholder = hasPlaceholder
      val adapter = object : ArrayAdapter<String>(
        sp.context, android.R.layout.simple_spinner_item,
        if (hasPlaceholder) listOf(spinnerHint) + labels else labels
      ) {
        override fun areAllItemsEnabled() = !hasPlaceholder && options.none { it.disabled }

        // https://developer.android.com/reference/android/widget/BaseAdapter#isEnabled(int)
        override fun isEnabled(position: Int) =
          options.getOrNull(position - if (hasPlaceholder) 1 else 0)?.disabled == false

        override fun getDropDownView(position: Int, convertView: View?, parent: ViewGroup): View {
          val enabled = isEnabled(position)
          return super.getDropDownView(position, convertView, parent).apply {
            isEnabled = enabled
            alpha = if (enabled) 1f else 0.38f
          }
        }

        override fun getView(position: Int, convertView: View?, parent: ViewGroup): View =
          (super.getView(position, convertView, parent) as TextView).apply {
            if (hasPlaceholder && position == 0) text = ""
            hint = if (hasPlaceholder && position == 0) spinnerHint.ifEmpty { null } else null
            PCThemeSupport.capTextSize(this, maxFontSizeMultiplier)
          }
      }
      adapter.setDropDownViewResource(android.R.layout.simple_spinner_dropdown_item)
      sp.adapter = adapter
    }

    refreshHeadlessMenu()

    // Re-measure after adapter change so Fabric state reflects new content width
    if (anchorMode == "inline") {
      post { updateFrameSizeState() }
    }
  }

  private fun refreshSelections() {
    val idx = options.indexOfFirst { it.data == selectedData }

    // A searchable field keeps the user's query while it has focus
    if (!(isSearchable && inlineText?.hasFocus() == true)) showSelectedText()

    inlineSpinner?.let { sp ->
      if (inlineSpinnerHasPlaceholder != (idx < 0)) refreshAdapters()
      val target = if (inlineSpinnerHasPlaceholder) 0 else idx
      // Always call setSelection to ensure the view is refreshed
      // Even if the position hasn't changed, we need to update the displayed text
      suppressInlineSpinnerCallbacks(sp)
      sp.setSelection(target, false)
    }

    // Update headless menu checked state
    refreshHeadlessMenu()

    // The field's label follows the shown option
    applyFieldAccessibility()

    // Re-measure after selection change so Fabric state reflects new text width
    if (anchorMode == "inline") {
      post { updateFrameSizeState() }
    }
  }

  private fun selectedLabel(): String = options.firstOrNull { it.data == selectedData }?.label ?: ""

  /** The embedded M3 field shows the selected option's label, or empty for the placeholder. */
  private fun showSelectedText() {
    val actv = inlineText ?: return
    actv.setText(selectedLabel(), false)
    // The next open lists every option until the user types again
    (actv.adapter as? OptionAdapter)?.resetFilter()
  }

  // ---- Rich dropdown rows ----

  /**
   * Rows for the M3 exposed dropdown when options have icons or subtitles, or
   * the field is searchable: a leading icon, the label and a second line,
   * laid out like a Material list item. The selected row is highlighted like
   * Material's simple items, and the list filters by the typed query (a
   * case-insensitive prefix of the label or of any word in it, as
   * ArrayAdapter does).
   */
  private inner class OptionAdapter(
    private val themed: Context,
    private val all: List<Option>
  ) : BaseAdapter(), Filterable {
    private var shown: List<Option> = all
    private val showsIcons = all.any { it.icon.isPresent }
    private val icons = HashMap<Int, Drawable?>()
    private val density = themed.resources.displayMetrics.density

    init {
      // Resolve icons up front; ones that load in the background redraw the list
      all.forEachIndexed { index, option ->
        if (!option.icon.isPresent) return@forEachIndexed
        var sync = true
        PCMenuSupport.loadIcon(themed, option.icon) { drawable ->
          icons[index] = drawable
          if (!sync) notifyDataSetChanged()
        }
        sync = false
      }
    }

    fun resetFilter() {
      if (shown === all) return
      shown = all
      notifyDataSetChanged()
    }

    override fun getCount(): Int = shown.size
    override fun getItem(position: Int): Option? = shown.getOrNull(position)
    override fun getItemId(position: Int): Long = position.toLong()
    override fun areAllItemsEnabled(): Boolean = shown.none { it.disabled }
    override fun isEnabled(position: Int): Boolean = shown.getOrNull(position)?.disabled == false

    override fun getView(position: Int, convertView: View?, parent: ViewGroup): View {
      val option = shown[position]
      val holder = (convertView?.tag as? RowHolder) ?: RowHolder()
      val selected = option.data == selectedData && selectedData.isNotEmpty()

      holder.icon.visibility = if (showsIcons) View.VISIBLE else View.GONE
      holder.icon.setImageDrawable(icons[all.indexOf(option)])
      holder.label.text = option.label
      holder.subtitle.text = option.subtitle
      holder.subtitle.visibility = if (option.subtitle.isEmpty()) View.GONE else View.VISIBLE
      holder.root.minimumHeight = dp(if (option.subtitle.isEmpty()) 48 else 64)
      holder.root.background = if (selected) selectedBackground() else itemBackground()
      holder.root.isSelected = selected
      holder.root.isEnabled = !option.disabled
      holder.label.isEnabled = !option.disabled
      holder.subtitle.isEnabled = !option.disabled
      holder.root.alpha = if (option.disabled) 0.38f else 1f
      return holder.root
    }

    private fun dp(value: Int): Int = (value * density).toInt()

    private fun selectedBackground(): Drawable {
      val color = MaterialColors.getColor(themed, MaterialR.attr.colorSecondaryContainer, 0)
      val ripple = MaterialColors.getColor(themed, MaterialR.attr.colorOnSecondaryContainer, 0)
      return RippleDrawable(
        ColorStateList.valueOf(ripple and 0x1FFFFFFF),
        ColorDrawable(color),
        null
      )
    }

    private fun itemBackground(): Drawable? {
      val value = TypedValue()
      if (!themed.theme.resolveAttribute(android.R.attr.selectableItemBackground, value, true)) return null
      return themed.getDrawable(value.resourceId)
    }

    private fun textAppearance(attr: Int, fallback: Int): Int {
      val value = TypedValue()
      return if (themed.theme.resolveAttribute(attr, value, true) && value.resourceId != 0) {
        value.resourceId
      } else {
        fallback
      }
    }

    private inner class RowHolder {
      val icon = ImageView(themed).apply {
        layoutParams = LinearLayout.LayoutParams(dp(24), dp(24)).apply { marginEnd = dp(16) }
        scaleType = ImageView.ScaleType.FIT_CENTER
        importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
      }
      val label = TextView(themed).apply {
        TextViewCompat.setTextAppearance(
          this,
          textAppearance(MaterialR.attr.textAppearanceBodyLarge, android.R.style.TextAppearance_Material_Subhead)
        )
        maxLines = 1
        ellipsize = TextUtils.TruncateAt.END
      }
      val subtitle = TextView(themed).apply {
        TextViewCompat.setTextAppearance(
          this,
          textAppearance(MaterialR.attr.textAppearanceBodyMedium, android.R.style.TextAppearance_Material_Body1)
        )
        MaterialColors.getColor(themed, MaterialR.attr.colorOnSurfaceVariant, 0)
          .takeIf { it != 0 }
          ?.let { setTextColor(it) }
        maxLines = 1
        ellipsize = TextUtils.TruncateAt.END
      }
      val root = LinearLayout(themed).apply {
        orientation = LinearLayout.HORIZONTAL
        gravity = Gravity.CENTER_VERTICAL
        setPaddingRelative(dp(16), dp(8), dp(16), dp(8))
        layoutParams = ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
        addView(icon)
        addView(
          LinearLayout(themed).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
            addView(label)
            addView(subtitle)
          }
        )
        tag = this@RowHolder
      }
    }

    override fun getFilter(): Filter = object : Filter() {
      override fun performFiltering(constraint: CharSequence?): FilterResults {
        val query = constraint?.toString()?.trim()?.lowercase(Locale.getDefault()).orEmpty()
        val matches = if (!isSearchable || query.isEmpty()) all else all.filter { matches(it.label, query) }
        return FilterResults().apply {
          values = matches
          count = matches.size
        }
      }

      @Suppress("UNCHECKED_CAST")
      override fun publishResults(constraint: CharSequence?, results: FilterResults?) {
        shown = (results?.values as? List<Option>) ?: all
        if (shown.isNotEmpty()) notifyDataSetChanged() else notifyDataSetInvalidated()
      }

      override fun convertResultToString(resultValue: Any?): CharSequence =
        (resultValue as? Option)?.label ?: ""
    }

    /** ArrayAdapter's rule: the label, or one of its words, starts with the query. */
    private fun matches(label: String, query: String): Boolean {
      val lower = label.lowercase(Locale.getDefault())
      return lower.startsWith(query) || lower.split(' ').any { it.startsWith(query) }
    }
  }

  // ---- Inline dropdown overlay ----

  private inner class InlineAutoCompleteTextView(context: Context) :
    MaterialAutoCompleteTextView(context) {
    /**
     * The list of a field that isn't searchable: a modal (focusable) popup,
     * as Material presents it under TalkBack and Switch Access. The field's
     * own popup is a window without focus, which Espresso (and so Detox)
     * can't search. A searchable field keeps it: it holds the focus and the
     * keyboard for typing.
     */
    private var modalPopup: android.widget.ListPopupWindow? = null

    /** The field's dismiss listener (Material's dropdown icon state). */
    private var dismissListener: android.widget.AutoCompleteTextView.OnDismissListener? = null

    override fun setOnDismissListener(listener: android.widget.AutoCompleteTextView.OnDismissListener?) {
      super.setOnDismissListener(listener)
      dismissListener = listener
    }

    override fun <T> setAdapter(adapter: T?) where T : android.widget.ListAdapter?, T : Filterable? {
      super.setAdapter(adapter)
      modalPopup?.setAdapter(this.adapter)
    }

    override fun showDropDown() {
      if (interactivity != "enabled" || !isEnabled) return
      if (!isSearchable) {
        // Another field's keyboard would leave the list only the room above
        // it (#278). A searchable field keeps it: typing filters the list.
        if (pendingOpen != null) return
        hideKeyboardThen(this) { showModalDropDown() }
        return
      }
      attachInlineDropdownOverlay()
      super.showDropDown()
      post {
        if (!isPopupShowing) {
          detachInlineDropdownOverlay()
        }
      }
    }

    override fun dismissDropDown() {
      modalPopup?.takeIf { it.isShowing }?.dismiss()
      super.dismissDropDown()
      detachInlineDropdownOverlay()
    }

    override fun isPopupShowing(): Boolean = modalPopup?.isShowing == true || super.isPopupShowing()

    override fun onWindowFocusChanged(hasWindowFocus: Boolean) {
      // The modal list takes the window's focus, which would dismiss it
      if (!hasWindowFocus && modalPopup?.isShowing == true) return
      super.onWindowFocusChanged(hasWindowFocus)
    }

    /**
     * Shows the list as the field's own popup would, with its style and
     * background, beside the field (see placeModalDropDown) and at the
     * selected option. Being focusable, the popup takes the touches outside
     * it (which dismiss it) and the Back key.
     */
    private fun showModalDropDown() {
      val popup = modalPopup ?: createModalPopup().also { modalPopup = it }
      val wasShowing = popup.isShowing
      val field = dropDownAnchor.takeIf { it != View.NO_ID }
        ?.let { rootView.findViewById<View>(it) } ?: this
      popup.setBackgroundDrawable(dropDownBackground)
      placeModalDropDown(popup, field)
      popup.show()
      popup.listView?.overScrollMode = View.OVER_SCROLL_ALWAYS
      if (!wasShowing) {
        // Open at the selected option, as the Spinner's list does
        val selected = options.indexOfFirst { it.data == selectedData }
        if (selected >= 0 && selected < (adapter?.count ?: 0)) popup.setSelection(selected)
      }
    }

    /**
     * Places the list where Material's exposed dropdown has it: below the
     * field, or above the field and its floating label when the list doesn't
     * fit below and there's more room above, no taller than the room on that
     * side (#257). Left to itself, ListPopupWindow measures the room of a
     * popup that doesn't take the keyboard (INPUT_METHOD_NOT_NEEDED) to the
     * bottom of the display, past the navigation bar and the keyboard, then
     * moves a list too tall for the screen over the field to fit it. The
     * field's own popup measures the visible part of the window, as here.
     */
    private fun placeModalDropDown(popup: android.widget.ListPopupWindow, field: View) {
      // The style's gap between the field and the list
      val gap = dropDownVerticalOffset
      // The field with its floating label
      val box = inlineLayout?.takeIf { field === this } ?: field
      val frame = android.graphics.Rect()
      field.getWindowVisibleDisplayFrame(frame)
      val fieldOnScreen = IntArray(2).also { field.getLocationOnScreen(it) }
      val boxOnScreen = IntArray(2).also { box.getLocationOnScreen(it) }
      val width = if (dropDownWidth == ViewGroup.LayoutParams.WRAP_CONTENT) field.width else dropDownWidth
      val below = frame.bottom - (fieldOnScreen[1] + field.height) - gap
      val above = boxOnScreen[1] - gap - frame.top
      val needed = listHeight(width, maxOf(below, above))
      popup.width = width
      if (needed <= below || below >= above) {
        popup.anchorView = field
        popup.horizontalOffset = 0
        popup.verticalOffset = gap
        // A list that fits is measured by the popup itself, as before
        popup.height = if (needed <= below) ViewGroup.LayoutParams.WRAP_CONTENT else below.coerceAtLeast(1)
      } else {
        // Its bottom edge is placed at the anchor's top plus the offset
        popup.anchorView = box
        popup.horizontalOffset = fieldOnScreen[0] - boxOnScreen[0]
        popup.verticalOffset = -gap
        popup.height = minOf(needed, above).coerceAtLeast(1)
      }
    }

    /**
     * The height of the popup window showing every option (or more than
     * [limit]), as ListPopupWindow measures it: the rows and dividers of a
     * dropdown list, with its padding and the background's.
     */
    private fun listHeight(width: Int, limit: Int): Int {
      val adapter = adapter ?: return 0
      val list = android.widget.ListView(context, null, android.R.attr.dropDownListViewStyle)
      val background = android.graphics.Rect()
      dropDownBackground?.getPadding(background)
      val rowWidth = width - background.left - background.right - list.paddingLeft - list.paddingRight
      val widthSpec = MeasureSpec.makeMeasureSpec(rowWidth.coerceAtLeast(0), MeasureSpec.EXACTLY)
      var height = background.top + background.bottom + list.paddingTop + list.paddingBottom
      var row: View? = null
      var rowType = -1
      for (position in 0 until adapter.count) {
        val type = adapter.getItemViewType(position)
        if (type != rowType) {
          row = null
          rowType = type
        }
        val view = adapter.getView(position, row, list)
        row = view
        val rowHeight = view.layoutParams?.height ?: 0
        view.measure(
          widthSpec,
          if (rowHeight > 0) {
            MeasureSpec.makeMeasureSpec(rowHeight, MeasureSpec.EXACTLY)
          } else {
            MeasureSpec.makeMeasureSpec(0, MeasureSpec.UNSPECIFIED)
          }
        )
        if (position > 0 && list.divider != null) height += list.dividerHeight
        height += view.measuredHeight
        if (height > limit) break
      }
      return height
    }

    private fun createModalPopup(): android.widget.ListPopupWindow {
      // The style the field's own popup reads (AutoCompleteTextView's)
      val style = androidx.appcompat.R.attr.autoCompleteTextViewStyle
      return android.widget.ListPopupWindow(context, null, style, 0).apply {
        isModal = true
        inputMethodMode = android.widget.ListPopupWindow.INPUT_METHOD_NOT_NEEDED
        val attrs = context.obtainStyledAttributes(null, intArrayOf(android.R.attr.dropDownSelector), style, 0)
        attrs.getDrawable(0)?.let { setListSelector(it) }
        attrs.recycle()
        setAdapter(this@InlineAutoCompleteTextView.adapter)
        // As the field's own popup completes a pick
        setOnItemClickListener { parent, view, position, id ->
          val item = this@InlineAutoCompleteTextView.adapter?.getItem(position)
          setText(convertSelectionToString(item), false)
          onItemClickListener?.onItemClick(parent, view, position, id)
          dismissDropDown()
        }
        setOnDismissListener { dismissListener?.onDismiss() }
      }
    }
  }

  /**
   * Runs [open] with no soft keyboard up. A field that can't be typed in
   * never shows the keyboard, but taking the focus leaves up the one another
   * field showed, and the list would get only the room above it (#278). As
   * the platform's own pickers do, this hides it first and opens the list
   * once it has gone, since the list is sized from the window's visible part
   * when it opens (a short wait: the keyboard's exit animation, at most
   * [KEYBOARD_HIDE_TIMEOUT_MS]).
   */
  private fun hideKeyboardThen(view: View, open: () -> Unit) {
    val ime = WindowInsetsCompat.Type.ime()
    if (ViewCompat.getRootWindowInsets(view)?.isVisible(ime) != true) {
      open()
      return
    }
    val imm = context.getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
    imm?.hideSoftInputFromWindow(view.windowToken, 0)
    val token = Any()
    pendingOpen = token
    val deadline = android.os.SystemClock.uptimeMillis() + KEYBOARD_HIDE_TIMEOUT_MS
    var gone = false
    lateinit var check: Runnable
    check = Runnable {
      if (pendingOpen !== token) return@Runnable
      if (!view.isAttachedToWindow) {
        pendingOpen = null
        return@Runnable
      }
      val up = ViewCompat.getRootWindowInsets(view)?.isVisible(ime) == true
      if (!up && !gone) {
        // One more frame, for the visible display frame to catch up
        gone = true
        view.postOnAnimation(check)
      } else if (gone || android.os.SystemClock.uptimeMillis() >= deadline) {
        pendingOpen = null
        open()
      } else {
        view.postOnAnimation(check)
      }
    }
    view.postOnAnimation(check)
  }

  private fun attachInlineDropdownOverlay() {
    if (inlineDropdownOverlay?.parent != null) return
    val parent = findInlineOverlayParent() ?: return
    // Fullscreen touch guard to dismiss without leaking taps to underlying views.
    val overlay = inlineDropdownOverlay
      ?: View(parent.context).apply {
        layoutParams = ViewGroup.LayoutParams(
          ViewGroup.LayoutParams.MATCH_PARENT,
          ViewGroup.LayoutParams.MATCH_PARENT
        )
        isClickable = true
        importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
        setOnTouchListener { _, event ->
          if (event.action == android.view.MotionEvent.ACTION_DOWN) {
            inlineText?.dismissDropDown()
            detachInlineDropdownOverlay()
            // A tap outside also leaves a searchable field
            if (isSearchable) inlineText?.clearFocus()
          }
          true
        }
      }.also { inlineDropdownOverlay = it }
    parent.addView(overlay)
  }

  private fun detachInlineDropdownOverlay() {
    val overlay = inlineDropdownOverlay ?: return
    (overlay.parent as? ViewGroup)?.removeView(overlay)
  }

  private fun findInlineOverlayParent(): ViewGroup? {
    val activity = context.findActivity()
    val contentRoot = activity?.findViewById<ViewGroup>(android.R.id.content)
    if (contentRoot != null) return contentRoot
    val activityRoot = activity?.window?.decorView as? ViewGroup
    if (activityRoot != null) return activityRoot
    return rootView as? ViewGroup
  }

  // ---- Headless open ----

  private fun presentHeadlessIfNeeded(token: Int) {
    val popup = headlessMenu ?: return
    if (interactivity != "enabled") {
      Log.d(TAG, "presentHeadlessIfNeeded interactivity=$interactivity -> requestClose")
      onRequestClose?.invoke()
      return
    }
    post {
      if (token != headlessOpenToken) {
        Log.d(TAG, "presentHeadlessIfNeeded stale token -> skip")
        return@post
      }
      if (anchorMode != "headless" || visible != "open") {
        Log.d(TAG, "presentHeadlessIfNeeded no longer open -> skip")
        return@post
      }
      if (interactivity != "enabled") {
        Log.d(TAG, "presentHeadlessIfNeeded disabled -> skip")
        return@post
      }
      if (!isAttachedToWindow) {
        Log.d(TAG, "presentHeadlessIfNeeded not attached -> requestClose")
        onRequestClose?.invoke()
        return@post
      }
      Log.d(
        TAG,
        "presentHeadlessIfNeeded attached width=${this@PCSelectionMenuView.width} alpha=$alpha"
      )

      refreshHeadlessMenu()
      if (!headlessMenuShowing) {
        Log.d(TAG, "presentHeadlessIfNeeded show items=${options.size}")
        headlessDismissProgrammatic = false
        headlessDismissAfterSelect = false
        headlessMenuShowing = true
        popup.show()
      }
    }
  }

  private fun handleHeadlessSelection(position: Int) {
    val opt = options.getOrNull(position) ?: return
    if (interactivity != "enabled" || opt.disabled) return
    Log.d(TAG, "handleHeadlessSelection pos=$position")
    onSelect?.invoke(position, opt.label, opt.data)
  }

  private fun refreshHeadlessMenu() {
    val popup = headlessMenu ?: return
    val menu = popup.menu
    menu.clear()
    val selectedIdx = options.indexOfFirst { it.data == selectedData }
    options.forEachIndexed { index, opt ->
      val item = menu.add(HEADLESS_GROUP_ID, index, index, opt.label)
      item.isEnabled = !opt.disabled
      item.isChecked = index == selectedIdx
      // PopupMenu rows have one line, so only the icon is shown (no subtitle)
      if (opt.icon.isPresent) {
        PCMenuSupport.loadIcon(context, opt.icon) { drawable ->
          if (drawable != null && headlessMenu === popup) item.icon = drawable
        }
      }
    }
    // Single-choice group: the menu draws a native radio indicator on each row.
    menu.setGroupCheckable(HEADLESS_GROUP_ID, true, true)
    popup.setForceShowIcon(options.any { it.icon.isPresent })
  }

  private fun suppressInlineSpinnerCallbacks(sp: Spinner) {
    inlineSpinnerSuppressCount += 1
    val posted = sp.post {
      inlineSpinnerSuppressCount = (inlineSpinnerSuppressCount - 1).coerceAtLeast(0)
    }
    if (!posted) {
      inlineSpinnerSuppressCount = (inlineSpinnerSuppressCount - 1).coerceAtLeast(0)
    }
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    PCNativeTheme.addListener(nativeThemeListener)
    PCNativeTheme.attach(context)
    if (builtThemeVersion != PCNativeTheme.version) nativeThemeListener.onNativeThemeChanged()
    // When attached, trigger a measure/layout pass to ensure correct sizing
    if (anchorMode == "inline") {
      // Use ViewTreeObserver to wait until after the first layout pass
      viewTreeObserver.addOnGlobalLayoutListener(object : ViewTreeObserver.OnGlobalLayoutListener {
        override fun onGlobalLayout() {
          viewTreeObserver.removeOnGlobalLayoutListener(this)

          if (!isAttachedToWindow || anchorMode != "inline") return

          // Measure to get intrinsic height
          measure(
            MeasureSpec.makeMeasureSpec(width.coerceAtLeast(1), MeasureSpec.EXACTLY),
            MeasureSpec.makeMeasureSpec(0, MeasureSpec.UNSPECIFIED)
          )

          val intrinsicHeight = measuredHeight.coerceAtLeast(minimumHeight)

          // If current height is too small, force layout with correct height
          if (height < intrinsicHeight) {
            layout(left, top, right, top + intrinsicHeight)
          }
        }
      })
    }
  }

  override fun onDetachedFromWindow() {
    detachInlineDropdownOverlay()
    // The modal menu is a window of its own, so it would outlive this view.
    // Closing it asks to close (onRequestClose), like a tap outside: a view
    // only taken off screen would otherwise keep `visible` with no menu.
    if (headlessMenuShowing) headlessMenu?.dismiss()
    PCNativeTheme.removeListener(nativeThemeListener)
    super.onDetachedFromWindow()
  }

  // ---- Helpers ----

  private enum class MaterialMode { SYSTEM, M3 }

  private fun parseMaterial(value: String?): MaterialMode =
    when (value) {
      "m3" -> MaterialMode.M3
      "system", null -> MaterialMode.SYSTEM
      else -> MaterialMode.SYSTEM
    }
}
