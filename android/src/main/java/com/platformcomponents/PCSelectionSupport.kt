package com.platformcomponents

import android.content.Context
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.Typeface
import android.os.Build
import android.text.SpannableStringBuilder
import android.text.Spanned
import android.text.TextPaint
import android.text.style.AbsoluteSizeSpan
import android.text.style.ForegroundColorSpan
import android.text.style.MetricAffectingSpan
import android.util.TypedValue
import android.view.View
import android.view.accessibility.AccessibilityNodeInfo
import android.widget.CompoundButton
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import androidx.core.graphics.ColorUtils
import androidx.core.widget.TextViewCompat
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.WritableNativeMap
import com.facebook.react.uimanager.PixelUtil
import com.facebook.react.uimanager.ReactCompoundViewGroup
import com.facebook.react.uimanager.StateWrapper
import com.facebook.react.views.scroll.ReactScrollViewHelper
import com.platformcomponents.PCButtonSupport.doubleOr
import com.platformcomponents.PCButtonSupport.stringOr
import androidx.appcompat.R as AppCompatR
import com.google.android.material.R as MaterialR
import com.google.android.material.checkbox.MaterialCheckBox
import com.google.android.material.color.MaterialColors
import com.google.android.material.radiobutton.MaterialRadioButton

/**
 * Shared by Checkbox, RadioGroup and RadioButton: the error message, text
 * styling and button colors.
 */
internal object PCSelectionSupport {
  // Material 3 baseline error color, used when the theme has no colorError.
  private const val FALLBACK_ERROR_COLOR = 0xFFB3261E.toInt()

  /** Applies the theme's text appearance behind [attr], if it has one. */
  fun applyTextAppearance(view: TextView, attr: Int) {
    val value = TypedValue()
    if (view.context.theme.resolveAttribute(attr, value, true) && value.resourceId != 0) {
      TextViewCompat.setTextAppearance(view, value.resourceId)
    }
  }

  fun errorColor(view: View): Int =
    MaterialColors.getColor(view.context, AppCompatR.attr.colorError, FALLBACK_ERROR_COLOR)

  /**
   * The message under a control in the error state, in the theme's error
   * color and Material's supporting-text style (Body Small), as under a
   * Material text field.
   */
  fun createErrorText(context: Context): TextView =
    TextView(context).apply {
      applyTextAppearance(this, MaterialR.attr.textAppearanceBodySmall)
      setTextColor(errorColor(this))
      visibility = View.GONE
    }

  /**
   * A radio button's text: the label, and the description under it in the
   * secondary text style (Body Small in `colorOnSurfaceVariant`, at Material's
   * disabled opacity when [radio] is disabled). [descriptionTypeface] keeps
   * the description in the theme's typeface when the label has its own.
   */
  fun labelWithDescription(
    radio: TextView,
    label: String,
    description: String,
    maxFontSizeMultiplier: Float,
    descriptionTypeface: Typeface? = null
  ): CharSequence {
    if (description.isEmpty()) return label
    val probe = TextView(radio.context)
    applyTextAppearance(probe, MaterialR.attr.textAppearanceBodySmall)
    PCThemeSupport.capTextSize(probe, maxFontSizeMultiplier)
    var color = MaterialColors.getColor(radio, MaterialR.attr.colorOnSurfaceVariant)
    if (!radio.isEnabled) {
      // Material's disabled content opacity
      color = ColorUtils.setAlphaComponent(color, (0.38f * 255).toInt())
    }
    return SpannableStringBuilder(label).apply {
      append('\n')
      val start = length
      append(description)
      setSpan(AbsoluteSizeSpan(probe.textSize.toInt()), start, length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
      setSpan(ForegroundColorSpan(color), start, length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
      if (descriptionTypeface != null) {
        setSpan(TypefaceSpanCompat(descriptionTypeface), start, length, Spanned.SPAN_EXCLUSIVE_EXCLUSIVE)
      }
    }
  }

  /** A span that sets a [Typeface] (TypefaceSpan takes one only from API 28). */
  private class TypefaceSpanCompat(private val typeface: Typeface) : MetricAffectingSpan() {
    override fun updateDrawState(paint: TextPaint) {
      paint.typeface = typeface
    }

    override fun updateMeasureState(paint: TextPaint) {
      paint.typeface = typeface
    }
  }

  /**
   * The theme's tint of a checkbox's box or a radio button's circle, read when
   * the widget is built. A Material 2 theme sets it only once the widget is
   * attached (`useMaterialThemeColors`); this sets it now, as Material would,
   * so [withCheckedColor] keeps those colors.
   */
  fun themeButtonTint(button: CompoundButton): ColorStateList? {
    if (button.buttonTintList == null) {
      when (button) {
        is MaterialCheckBox -> if (button.isUseMaterialThemeColors) button.isUseMaterialThemeColors = true
        is MaterialRadioButton -> if (button.isUseMaterialThemeColors) button.isUseMaterialThemeColors = true
      }
    }
    return button.buttonTintList
  }

  /**
   * [base] (the theme's button tint) with the enabled checked and
   * indeterminate color replaced by [color]. The unchecked, disabled and error
   * (Material's `state_error`) colors stay the theme's. Returns [base] when
   * [color] is null.
   */
  fun withCheckedColor(base: ColorStateList?, color: Int?): ColorStateList? {
    if (color == null) return base
    val fallback = base?.defaultColor ?: Color.GRAY
    fun theme(vararg state: Int): Int = base?.getColorForState(state, fallback) ?: fallback
    val enabled = android.R.attr.state_enabled
    val checked = android.R.attr.state_checked
    val indeterminate = MaterialR.attr.state_indeterminate
    val error = MaterialR.attr.state_error
    return ColorStateList(
      arrayOf(
        intArrayOf(-enabled, checked),
        intArrayOf(-enabled, indeterminate),
        intArrayOf(-enabled),
        intArrayOf(error, checked),
        intArrayOf(error, indeterminate),
        intArrayOf(error),
        intArrayOf(checked),
        intArrayOf(indeterminate),
        intArrayOf()
      ),
      intArrayOf(
        theme(checked),
        theme(indeterminate),
        theme(),
        theme(enabled, error, checked),
        theme(enabled, error, indeterminate),
        theme(enabled, error),
        color,
        color,
        theme(enabled)
      )
    )
  }

  /**
   * A radio button's tint: [base] (the theme's) with [color] while checked
   * ([withCheckedColor]), or, when [error], the theme's colorError in every
   * enabled state, as Material's checkbox in its error state (Material
   * defines no error state for radio buttons). Disabled keeps the theme's.
   */
  fun radioTint(view: View, base: ColorStateList?, color: Int?, error: Boolean): ColorStateList? =
    if (error) errorTint(base, errorColor(view)) else withCheckedColor(base, color)

  /** [base] with every enabled state in [error]; disabled keeps the theme's. */
  private fun errorTint(base: ColorStateList?, error: Int): ColorStateList {
    val enabled = android.R.attr.state_enabled
    val checked = android.R.attr.state_checked
    val fallback = base?.defaultColor ?: error
    fun theme(vararg state: Int): Int = base?.getColorForState(state, fallback) ?: fallback
    return ColorStateList(
      arrayOf(intArrayOf(-enabled, checked), intArrayOf(-enabled), intArrayOf()),
      intArrayOf(theme(checked), theme(), error)
    )
  }

  /**
   * The check mark for a box drawn in [color]: black or white, whichever
   * contrasts more. The theme's mark (`colorOnPrimary`) is chosen to go with
   * `colorPrimary`, not with a color set from JS. Null when [color] is null.
   */
  fun checkMarkColor(color: Int?): Int? {
    if (color == null) return null
    val opaque = ColorUtils.setAlphaComponent(color, 255)
    val onBlack = ColorUtils.calculateContrast(Color.BLACK, opaque)
    val onWhite = ColorUtils.calculateContrast(Color.WHITE, opaque)
    return if (onBlack > onWhite) Color.BLACK else Color.WHITE
  }
}

/** A MaterialRadioButton whose description TalkBack reads as its hint. */
internal open class PCDescribedRadioButton(context: Context) : MaterialRadioButton(context) {
  var description: String = ""

  override fun onInitializeAccessibilityNodeInfo(info: AccessibilityNodeInfo) {
    super.onInitializeAccessibilityNodeInfo(info)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && description.isNotEmpty()) {
      info.hintText = description
    }
  }
}

/**
 * Base of the Checkbox, RadioGroup and RadioButton host views: a vertical column of
 * Material widgets that React Native lays out at the width Yoga gives it.
 * It reports its one-line width and its height at the laid-out width to
 * Fabric (the labels wrap), lays itself out when its subtree changes, and
 * claims touches for itself, since its widgets may carry generated view ids
 * that React Native's touch handling would take for React tags.
 */
abstract class PCSelectionHostView(context: Context) :
  FrameLayout(context),
  ReactScrollViewHelper.HasStateWrapper,
  ReactCompoundViewGroup {

  // --- State Wrapper for Fabric state updates ---
  override var stateWrapper: StateWrapper? = null

  private var lastReportedWidth: Float = 0f
  private var lastReportedHeight: Float = 0f

  /** The content, rebuilt by subclasses; null before the first build. */
  protected var column: LinearLayout? = null

  /** Lines up the error message with the labels before each measure. */
  protected open fun alignContent() {}

  override fun interceptsTouchEvent(touchX: Float, touchY: Float): Boolean = true

  override fun reactTagForTouch(touchX: Float, touchY: Float): Int = id

  /** A fresh column replacing the old one. */
  protected fun newColumn(): LinearLayout {
    removeAllViews()
    val c = LinearLayout(context).apply { orientation = LinearLayout.VERTICAL }
    addView(c, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT))
    column = c
    return c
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
    // onLayout reports the height a new label or message gives this width
    layout(left, top, right, bottom)
  }

  // ---- Measurement ----

  private val unspecified = MeasureSpec.makeMeasureSpec(0, MeasureSpec.UNSPECIFIED)

  /** The content with every label on one line. */
  private fun naturalWidth(c: View): Int {
    alignContent()
    c.measure(unspecified, unspecified)
    return c.measuredWidth
  }

  /** The content's height at [width], the labels wrapping as they need. */
  private fun contentHeight(c: View, width: Int): Int {
    alignContent()
    c.measure(MeasureSpec.makeMeasureSpec(width, MeasureSpec.EXACTLY), unspecified)
    return c.measuredHeight
  }

  override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
    val c = column
    if (c == null) {
      setMeasuredDimension(0, 0)
      return
    }
    val width = resolveDimension(widthMeasureSpec, naturalWidth(c))
    val height = resolveDimension(heightMeasureSpec, contentHeight(c, width))
    c.measure(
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
   * Update Fabric state with the content's one-line width and its height at
   * the width it was laid out at, so the shadow node wraps its content in
   * Yoga layout and grows taller when the labels wrap.
   */
  protected fun updateFrameSizeState() {
    val wrapper = stateWrapper ?: return
    val c = column ?: return

    val natural = naturalWidth(c)
    val fitted = if (width in 1 until natural) width else natural
    val widthDp = PixelUtil.toDIPFromPixel(natural.toFloat())
    val heightDp = PixelUtil.toDIPFromPixel(contentHeight(c, fitted).toFloat())

    // Measuring re-wraps the labels; restore the laid-out size so they are
    // placed for the bounds they are drawn in.
    PCManualLayout.restoreLaidOutSize(c)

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
}

/**
 * The `labelStyle` of Checkbox, RadioGroup and Switch: the label's font
 * fields, empty / 0 = the theme's.
 */
data class PCLabelStyle(
  val fontFamily: String = "",
  val fontSize: Float = 0f,
  val fontWeight: String = "",
  val fontStyle: String = ""
) {
  /** Whether it sets the typeface, not only the size. */
  val setsTypeface: Boolean
    get() = fontFamily.isNotEmpty() || fontWeight.isNotEmpty() || fontStyle.isNotEmpty()

  /** Applies the fields that are set to [view]'s font; call before capping its size. */
  fun applyTo(view: TextView) =
    PCButtonSupport.applyFont(view, fontFamily, fontSize, fontWeight, fontStyle)

  companion object {
    /** Reads the prop's map; null = the theme's font. */
    fun from(map: ReadableMap?): PCLabelStyle {
      if (map == null) return PCLabelStyle()
      return PCLabelStyle(
        fontFamily = map.stringOr("fontFamily", ""),
        fontSize = map.doubleOr("fontSize", 0.0).toFloat(),
        fontWeight = map.stringOr("fontWeight", ""),
        fontStyle = map.stringOr("fontStyle", "")
      )
    }
  }
}
