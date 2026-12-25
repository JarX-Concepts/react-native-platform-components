package com.platformcomponents

import android.content.Context
import android.content.res.ColorStateList
import android.view.View
import android.widget.LinearLayout
import android.widget.TextView
import com.google.android.material.checkbox.MaterialCheckBox

/**
 * A Material 3 checkbox (Checkbox): a `MaterialCheckBox` with its label as
 * the widget's own text (it wraps, and the box and label are one touch
 * target with Material's ripple), in the app's Material theme. Its checked,
 * unchecked and indeterminate states are `checkedState`, and `error` is
 * Material's error state (`isErrorShown`). An error message goes under the
 * label in the theme's error color; TalkBack reads it with the checkbox
 * (`errorAccessibilityLabel`).
 *
 * Controlled: a tap toggles the box natively and reports the new state, and
 * the manager applies `checked` again once JS has answered
 * (checkedEventCount), so a toggle the parent didn't take goes back.
 */
class PCCheckboxView(context: Context) : PCSelectionHostView(context) {

  // --- Props ---
  // Declared above init: rebuildUI() reads them.
  var checked: String = "false" // "true" | "false" | "indeterminate"
  var label: String = ""
  var errorState: String = "none" // "none" | "error"
  var errorText: String = ""
  var interactivity: String = "enabled" // "enabled" | "disabled"
  var color: Int? = null // the box while checked or indeterminate; null = the theme's
  var checkmarkColor: Int? = null // the mark while checked or indeterminate; null = black/white against color
  var spokenLabel: String = ""
  var testID: String = ""
  var maxFontSizeMultiplier: Float = 0f // < 1 = no cap
  var labelStyle: PCLabelStyle = PCLabelStyle()

  /** The `haptics` prop: the manager plays it on a toggle. */
  var haptics: String = ""

  // --- Events ---
  var onToggle: ((checked: Boolean) -> Unit)? = null

  // --- UI ---
  private var checkbox: MaterialCheckBox? = null
  private var errorView: TextView? = null
  private var suppressCallbacks = false

  /** Set by the apply* calls that need a new checkbox; see commit(). */
  private var needsRebuild = false

  /** The style's errorAccessibilityLabel (Material's localized "Error: invalid"). */
  private var defaultErrorAccessibilityLabel: CharSequence? = null

  /** The theme's tint of the box, captured when it is built, under `color`. */
  private var themeButtonTint: ColorStateList? = null

  /** The theme's tint of the check mark, captured with [themeButtonTint]. */
  private var themeIconTint: ColorStateList? = null

  // --- Native theme ---
  // Widgets read theme colors when they are created, so they are rebuilt when the
  // native theme changes (brand color, light/dark switch).
  private var builtThemeVersion = PCNativeTheme.version
  private val nativeThemeListener = PCNativeTheme.Listener {
    PCThemeSupport.clearColorStateListCaches(this)
    rebuildUI()
  }

  init {
    rebuildUI()
  }

  // ---- Public apply* (called by manager) ----

  fun applyChecked(value: String?) {
    checked = when (value) {
      "true", "indeterminate" -> value
      else -> "false"
    }
    syncChecked()
  }

  fun applyLabel(value: String) {
    if (label == value) return
    label = value
    checkbox?.text = value
    applyAccessibility()
  }

  fun applyError(state: String?, text: String) {
    val nextState = if (state == "error") "error" else "none"
    if (errorState == nextState && errorText == text) return
    errorState = nextState
    errorText = text
    applyErrorState()
  }

  fun applyInteractivity(value: String?) {
    val next = if (value == "disabled") "disabled" else "enabled"
    if (interactivity == next) return
    interactivity = next
    checkbox?.isEnabled = next == "enabled"
    errorView?.isEnabled = next == "enabled"
  }

  fun applyColor(value: Int?) {
    if (color == value) return
    color = value
    applyButtonTint()
  }

  fun applyCheckmarkColor(value: Int?) {
    if (checkmarkColor == value) return
    checkmarkColor = value
    applyButtonTint()
  }

  fun applySpokenLabel(value: String) {
    if (spokenLabel == value) return
    spokenLabel = value
    applyAccessibility()
  }

  /** The testID goes on the MaterialCheckBox, the view with the label and the touches. */
  fun applyTestID(value: String) {
    if (testID == value) return
    testID = value
    PCTestID.apply(checkbox, value)
  }

  fun applyMaxFontSizeMultiplier(value: Float) {
    if (maxFontSizeMultiplier == value) return
    maxFontSizeMultiplier = value
    needsRebuild = true
  }

  fun applyLabelStyle(value: PCLabelStyle) {
    if (labelStyle == value) return
    labelStyle = value
    needsRebuild = true
  }

  /** Rebuilds the checkbox if a prop needs it, then applies `checked`. */
  fun commit() {
    if (needsRebuild) {
      needsRebuild = false
      rebuildUI()
    } else {
      syncChecked()
    }
  }

  /** Applies `checked` again, after JS answered a toggle. */
  fun syncChecked() {
    val c = checkbox ?: return
    val wanted = when (checked) {
      "true" -> MaterialCheckBox.STATE_CHECKED
      "indeterminate" -> MaterialCheckBox.STATE_INDETERMINATE
      else -> MaterialCheckBox.STATE_UNCHECKED
    }
    if (c.checkedState == wanted) return
    suppressCallbacks = true
    c.checkedState = wanted
    suppressCallbacks = false
  }

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    PCNativeTheme.addListener(nativeThemeListener)
    PCNativeTheme.attach(context)
    if (builtThemeVersion != PCNativeTheme.version) nativeThemeListener.onNativeThemeChanged()
  }

  override fun onDetachedFromWindow() {
    PCNativeTheme.removeListener(nativeThemeListener)
    super.onDetachedFromWindow()
  }

  // ---- UI Building ----

  private fun rebuildUI() {
    builtThemeVersion = PCNativeTheme.version
    // Material widgets need a Material theme; fall back to Material 3 defaults instead of crashing.
    val base = PCThemeSupport.materialContext(context, "Checkbox")
    val c = newColumn()

    val box = MaterialCheckBox(base).apply {
      text = label
      isEnabled = interactivity == "enabled"
      PCTestID.apply(this, testID)
      labelStyle.applyTo(this)
      PCThemeSupport.capTextSize(this, maxFontSizeMultiplier)
      addOnCheckedStateChangedListener { _, state ->
        if (suppressCallbacks) return@addOnCheckedStateChangedListener
        onToggle?.invoke(state == MaterialCheckBox.STATE_CHECKED)
      }
    }
    c.addView(box, LinearLayout.LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT))
    checkbox = box
    defaultErrorAccessibilityLabel = box.errorAccessibilityLabel
    themeButtonTint = PCSelectionSupport.themeButtonTint(box)
    themeIconTint = box.buttonIconTintList
    applyButtonTint()

    val error = PCSelectionSupport.createErrorText(base).apply {
      PCThemeSupport.capTextSize(this, maxFontSizeMultiplier)
      // Read with the checkbox (errorAccessibilityLabel), not on its own
      importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
    }
    c.addView(error, LinearLayout.LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT))
    errorView = error

    syncChecked()
    // The new box shows its state as it is, without animating the check in
    box.jumpDrawablesToCurrentState()
    applyErrorState()
    applyAccessibility()
    requestLayout()
  }

  private fun applyErrorState() {
    val box = checkbox ?: return
    val shows = errorState == "error"
    box.isErrorShown = shows
    // What TalkBack adds to the checkbox in the error state; Material's
    // default ("Error: invalid", localized) without a message
    box.errorAccessibilityLabel = errorText.ifEmpty { defaultErrorAccessibilityLabel }
    errorView?.let {
      it.text = errorText
      it.visibility = if (shows && errorText.isNotEmpty()) View.VISIBLE else View.GONE
    }
    requestLayout()
  }

  /**
   * `color` while checked or indeterminate, with `checkmarkColor` or else a
   * check mark that contrasts with `color`; the theme's in every other state.
   */
  private fun applyButtonTint() {
    val box = checkbox ?: return
    box.buttonTintList = PCSelectionSupport.withCheckedColor(themeButtonTint, color)
    val mark = checkmarkColor ?: PCSelectionSupport.checkMarkColor(color)
    // A theme without a check mark tint keeps Material's own drawing,
    // unless the mark has a color of its own
    val iconTint = themeIconTint
    if (iconTint == null && checkmarkColor == null) return
    box.buttonIconTintList = PCSelectionSupport.withCheckedColor(iconTint, mark)
  }

  private fun applyAccessibility() {
    checkbox?.contentDescription = spokenLabel.ifEmpty { null }
  }

  /** The message starts where the label does, past the box. */
  override fun alignContent() {
    val box = checkbox ?: return
    val error = errorView ?: return
    val start = box.compoundPaddingStart
    val end = box.compoundPaddingEnd
    if (error.paddingStart != start || error.paddingEnd != end) {
      error.setPaddingRelative(start, 0, end, error.paddingBottom)
    }
  }
}
