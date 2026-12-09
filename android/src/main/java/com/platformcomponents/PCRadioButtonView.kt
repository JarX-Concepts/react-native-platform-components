package com.platformcomponents

import android.content.Context
import android.content.res.ColorStateList
import android.graphics.drawable.Drawable
import android.widget.LinearLayout
import androidx.core.widget.CompoundButtonCompat
import androidx.core.widget.TextViewCompat

/**
 * A Material 3 radio button on its own (RadioButton): one
 * `MaterialRadioButton`, the same widget as a RadioGroup option, so the app
 * can put other content between the options. Its text is the label and,
 * under it, the description (Body Small in `colorOnSurfaceVariant`), so the
 * whole row is one touch target with Material's ripple, in the app's
 * Material theme.
 *
 * `controlPosition: 'trailing'` moves the radio's drawable to the end of the
 * text (a relative compound drawable, as a single-choice list row draws its
 * check mark), so the label comes first and the control sits at the far
 * edge; the widget, its states and its touch target stay the same.
 *
 * Controlled: a tap on an unselected button checks it natively and reports
 * it, and the manager applies `selected` again once JS has answered
 * (selectedEventCount), so a pick the parent didn't take goes back. A tap on
 * a selected radio button does nothing, as RadioButton.toggle() does.
 */
class PCRadioButtonView(context: Context) : PCSelectionHostView(context) {

  // --- Props ---
  // Declared above init: rebuildUI() reads them.
  var checked: Boolean = false // the `selected` prop (View has its own `selected`)
  var label: String = ""
  var description: String = ""
  var errorState: String = "none" // "none" | "error"
  var interactivity: String = "enabled" // "enabled" | "disabled"
  var controlPosition: String = "leading" // "leading" | "trailing"
  var color: Int? = null // the control while selected; null = the theme's
  var spokenLabel: String = ""
  var testID: String = ""
  var maxFontSizeMultiplier: Float = 0f // < 1 = no cap
  var labelFontFamily: String = ""
  var labelFontSize: Float = 0f
  var labelFontWeight: String = ""
  var labelFontStyle: String = ""

  /** The `haptics` prop: the manager plays it on a pick. */
  var haptics: String = ""

  // --- Events ---
  var onSelect: (() -> Unit)? = null

  // --- UI ---
  private var radio: PCDescribedRadioButton? = null
  private var suppressCallbacks = false

  /** Set by the apply* calls that need a new radio button; see commit(). */
  private var needsRebuild = false

  /** The theme's tint of the radio button, captured when it is built. */
  private var themeButtonTint: ColorStateList? = null

  /** The theme's typeface of the text, before labelStyle, for the description. */
  private var themeTypeface: android.graphics.Typeface? = null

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

  fun applySelected(value: Boolean) {
    checked = value
  }

  fun applyLabel(value: String) {
    if (label == value) return
    label = value
    applyText()
  }

  fun applyDescription(value: String) {
    if (description == value) return
    description = value
    applyText()
  }

  fun applyErrorState(value: String?) {
    val next = if (value == "error") "error" else "none"
    if (errorState == next) return
    errorState = next
    applyButtonTint()
  }

  fun applyInteractivity(value: String?) {
    val next = if (value == "disabled") "disabled" else "enabled"
    if (interactivity == next) return
    interactivity = next
    radio?.isEnabled = next == "enabled"
    // The description's color follows the enabled state
    applyText()
  }

  fun applyControlPosition(value: String?) {
    val next = if (value == "trailing") "trailing" else "leading"
    if (controlPosition == next) return
    controlPosition = next
    needsRebuild = true
  }

  fun applyColor(value: Int?) {
    if (color == value) return
    color = value
    applyButtonTint()
  }

  fun applySpokenLabel(value: String) {
    if (spokenLabel == value) return
    spokenLabel = value
    applyAccessibility()
  }

  /** The testID goes on the MaterialRadioButton, the view with the label and the touches. */
  fun applyTestID(value: String) {
    if (testID == value) return
    testID = value
    PCTestID.apply(radio, value)
  }

  fun applyMaxFontSizeMultiplier(value: Float) {
    if (maxFontSizeMultiplier == value) return
    maxFontSizeMultiplier = value
    needsRebuild = true
  }

  fun applyLabelStyle(fontFamily: String, fontSize: Float, fontWeight: String, fontStyle: String) {
    if (labelFontFamily == fontFamily && labelFontSize == fontSize &&
      labelFontWeight == fontWeight && labelFontStyle == fontStyle
    ) return
    labelFontFamily = fontFamily
    labelFontSize = fontSize
    labelFontWeight = fontWeight
    labelFontStyle = fontStyle
    needsRebuild = true
  }

  /** Rebuilds the radio button if a prop needs it, then applies `selected`. */
  fun commit() {
    if (needsRebuild) {
      needsRebuild = false
      rebuildUI()
    } else {
      syncSelected()
    }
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
    val base = PCThemeSupport.materialContext(context, "RadioButton")
    val c = newColumn()

    val r = PCDescribedRadioButton(base).apply {
      isEnabled = interactivity == "enabled"
      PCTestID.apply(this, testID)
      themeTypeface = typeface
      PCButtonSupport.applyFont(this, labelFontFamily, labelFontSize, labelFontWeight, labelFontStyle)
      PCThemeSupport.capTextSize(this, maxFontSizeMultiplier)
      setOnCheckedChangeListener { _, isChecked ->
        if (suppressCallbacks || !isChecked) return@setOnCheckedChangeListener
        onSelect?.invoke()
      }
    }
    c.addView(r, LinearLayout.LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT))
    radio = r
    themeButtonTint = PCSelectionSupport.themeButtonTint(r)
    if (controlPosition == "trailing") moveControlToEnd(r)
    applyButtonTint()
    applyText()

    syncSelected()
    // The new button shows its state as it is, without animating it in
    r.jumpDrawablesToCurrentState()
    requestLayout()
  }

  /**
   * The radio's drawable as the text's end drawable instead of its button,
   * so the label leads. The compound drawable gets the button's states
   * (checked, enabled) from the widget, and the button's tint is applied to
   * it in applyButtonTint().
   */
  private fun moveControlToEnd(r: PCDescribedRadioButton) {
    val drawable: Drawable = CompoundButtonCompat.getButtonDrawable(r) ?: return
    val startPadding = r.compoundPaddingStart - r.paddingStart
    r.buttonDrawable = null
    r.setCompoundDrawablesRelativeWithIntrinsicBounds(null, null, drawable, null)
    // The gap the button kept from the text, now between the text and the control
    r.compoundDrawablePadding = maxOf(0, startPadding - drawable.intrinsicWidth)
  }

  private fun applyText() {
    val r = radio ?: return
    val customTypeface = labelFontFamily.isNotEmpty() || labelFontWeight.isNotEmpty() ||
      labelFontStyle.isNotEmpty()
    r.text = PCSelectionSupport.labelWithDescription(
      r, label, description, maxFontSizeMultiplier,
      descriptionTypeface = if (customTypeface) themeTypeface else null
    )
    r.description = description
    applyAccessibility()
    requestLayout()
  }

  /**
   * `color` while selected; the theme's colorError in the error state (as
   * Material's checkbox error state, since Material defines none for radio
   * buttons); the theme's in every other state.
   */
  private fun applyButtonTint() {
    val r = radio ?: return
    val tint = if (errorState == "error") {
      errorTint(themeButtonTint, PCSelectionSupport.errorColor(r))
    } else {
      PCSelectionSupport.withCheckedColor(themeButtonTint, color)
    }
    if (controlPosition == "trailing") {
      TextViewCompat.setCompoundDrawableTintList(r, tint)
    } else {
      r.buttonTintList = tint
    }
  }

  /** [base] with every enabled state in [error]; disabled keeps the theme's. */
  private fun errorTint(base: ColorStateList?, error: Int): ColorStateList {
    val enabled = android.R.attr.state_enabled
    val stateChecked = android.R.attr.state_checked
    val fallback = base?.defaultColor ?: error
    fun theme(vararg state: Int): Int = base?.getColorForState(state, fallback) ?: fallback
    return ColorStateList(
      arrayOf(intArrayOf(-enabled, stateChecked), intArrayOf(-enabled), intArrayOf()),
      intArrayOf(theme(stateChecked), theme(), error)
    )
  }

  private fun applyAccessibility() {
    // TalkBack reads the label, then the description as the hint, so the
    // label alone is the button's accessibility label
    radio?.contentDescription = when {
      spokenLabel.isNotEmpty() -> spokenLabel
      description.isNotEmpty() -> label
      else -> null
    }
  }

  /** Applies `selected` again, after JS answered a pick. */
  private fun syncSelected() {
    val r = radio ?: return
    if (r.isChecked == checked) return
    suppressCallbacks = true
    r.isChecked = checked
    suppressCallbacks = false
  }
}
