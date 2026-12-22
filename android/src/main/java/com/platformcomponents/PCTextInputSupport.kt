package com.platformcomponents

import android.content.Context
import android.content.res.ColorStateList
import android.os.Build
import android.text.StaticLayout
import android.text.TextPaint
import android.util.TypedValue
import android.view.View
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.TextView
import androidx.appcompat.R as AppCompatR
import androidx.core.text.TextDirectionHeuristicsCompat
import androidx.core.widget.TextViewCompat
import com.google.android.material.R as MaterialR
import com.google.android.material.textfield.TextInputLayout

/** Shared by TextField and SelectionMenu, which both build a Material TextInputLayout. */
internal object PCTextInputSupport {
  /**
   * Stands in for an empty helper or error text: Material turns the line off
   * for an empty one. Shown blank (see [SupportingLine]).
   */
  private const val LINE_PLACEHOLDER = " "

  /** The text of the line below a field: the supporting text and the error state. */
  data class LineText(
    val supportingText: String,
    /** "none" | "error" */
    val errorState: String,
    val errorText: String,
    /** Keep the line, one line tall, while it's empty */
    val reserved: Boolean,
    /** testID of the view that shows the line */
    val testID: String
  ) {
    val showsError: Boolean get() = errorState == "error"
  }

  /**
   * The supporting / error line of a Material field: Material's helper text
   * and error. Holds the indicator row it hid, to show it again.
   */
  class SupportingLine {
    private var hiddenIndicatorRow: View? = null

    /** Sets the helper text and error of [til], then [refresh]es the line. */
    fun apply(til: TextInputLayout, line: LineText, characterCount: Boolean) {
      // An empty helper text turns the line off, so a reserved line holds a
      // placeholder (shown blank, see refresh)
      til.helperText = line.supportingText.ifEmpty { if (line.reserved) LINE_PLACEHOLDER else null }
      if (line.showsError) {
        // No message: the supporting text turns to the error color, as the
        // Material spec shows. Material only shows the error state (outline,
        // label and icon colors, "invalid" for accessibility) with a non-empty
        // error, so a placeholder stands in when there's nothing to show.
        til.isErrorEnabled = true
        til.error = line.errorText.ifEmpty { line.supportingText.ifEmpty { LINE_PLACEHOLDER } }
      } else {
        til.error = null
        til.isErrorEnabled = false
      }
      refresh(til, line, characterCount)
    }

    /**
     * The line below a Material field, once Material has set it up:
     *
     * - An error with nothing to show only changes the field's colors (#174).
     *   Its placeholder would take a line below the box, so the indicator row
     *   holding it is hidden, unless the line is reserved or shows the counter.
     * - Placeholders show blank: an empty TextView keeps its one-line height,
     *   and its text is what tests read (`toHaveText('')`).
     * - The testID goes on the view that shows the line, the error's or the
     *   helper text's, so it never matches two views. Material creates them
     *   when the error or the helper text turns on.
     */
    fun refresh(til: TextInputLayout, line: LineText, characterCount: Boolean) {
      val errorView = til.findViewById<TextView>(MaterialR.id.textinput_error)
      val helperView = til.findViewById<TextView>(MaterialR.id.textinput_helper_text)
      listOfNotNull(errorView, helperView).forEach {
        if (it.text?.toString() == LINE_PLACEHOLDER) it.text = ""
      }
      val showsError = errorView != null && line.showsError
      PCTestID.apply(errorView, if (showsError) line.testID else null)
      PCTestID.apply(helperView, if (showsError) null else line.testID)

      // Material's indicator row: error and helper sit in a caption frame in it
      val row = errorView?.parent?.parent as? View
      val blank = showsError && line.errorText.isEmpty() && line.supportingText.isEmpty()
      if (row != null && row.parent === til && blank && !line.reserved && !characterCount) {
        row.visibility = View.GONE
        hiddenIndicatorRow = row
      } else {
        // Material shows the row while it has an indicator in it
        hiddenIndicatorRow?.let { hidden ->
          val hasIndicator = errorView != null || helperView != null ||
            til.findViewById<View>(MaterialR.id.textinput_counter) != null
          if (hidden.parent === til && hasIndicator) hidden.visibility = View.VISIBLE
        }
        hiddenIndicatorRow = null
      }
    }
  }

  /** The supporting-text line below a platform (non-Material) field. */
  fun createSystemHelper(context: Context): TextView =
    TextView(context).apply {
      val density = context.resources.displayMetrics.density
      layoutParams = LinearLayout.LayoutParams(
        LinearLayout.LayoutParams.MATCH_PARENT,
        LinearLayout.LayoutParams.WRAP_CONTENT
      ).apply {
        marginStart = (4 * density).toInt()
        topMargin = (2 * density).toInt()
      }
      TextViewCompat.setTextAppearance(this, android.R.style.TextAppearance_Material_Small)
      visibility = View.GONE
    }

  /** The platform field's supporting / error line, in the theme's secondary or error color. */
  fun applySystemHelper(helper: TextView, line: LineText, errorColor: Int?) {
    val message = if (line.showsError && line.errorText.isNotEmpty()) line.errorText else line.supportingText
    helper.text = message
    helper.visibility = if (message.isEmpty() && !line.reserved) View.GONE else View.VISIBLE
    PCTestID.apply(helper, line.testID)
    val color = if (line.showsError) {
      errorColor ?: themeColor(helper.context, AppCompatR.attr.colorError, 0xFFB3261E.toInt())
    } else {
      themeColor(helper.context, android.R.attr.textColorSecondary, 0xFF757575.toInt())
    }
    helper.setTextColor(color)
  }

  /** The error color props of a Material field: its message, outline, icon and cursor. */
  fun applyErrorColor(til: TextInputLayout, errorColor: Int?) {
    errorColor ?: return
    val list = ColorStateList.valueOf(errorColor)
    til.setErrorTextColor(list)
    til.setBoxStrokeErrorColor(list)
    til.setErrorIconTintList(list)
    // setCursorErrorColor needs EditText.getTextCursorDrawable (API 29);
    // below that the cursor keeps the theme's color.
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) til.cursorErrorColor = list
  }

  /** The containerColor prop: the outlined or filled box's fill (a field without a box has none). */
  fun applyContainerColor(til: TextInputLayout, containerColor: Int?) {
    containerColor ?: return
    if (til.boxBackgroundMode != TextInputLayout.BOX_BACKGROUND_NONE) til.boxBackgroundColor = containerColor
  }

  fun themeColor(context: Context, attr: Int, fallback: Int): Int {
    val value = TypedValue()
    if (!context.theme.resolveAttribute(attr, value, true)) return fallback
    return if (value.resourceId != 0) context.getColor(value.resourceId) else value.data
  }

  /**
   * Lets a label too long for one line wrap, at rest and floated, instead of
   * ending in "…". Call after the layout has been measured at its real width;
   * true when the line limit changed, and the layout has to be measured again.
   *
   * Material cuts the label at hintMaxLines, one line by default. Allowing
   * more changes how it lays out every label, even one that fits a line: a
   * filled box gets other padding, an outlined label's notch another offset.
   * So only a label wider than its room gets more lines, and a field whose
   * label fits looks as it always did.
   *
   * Material draws a right-to-left label on one line whatever the limit
   * (CollapsingTextHelper.shouldDrawMultiline), so it stays at one there:
   * more lines would only make room it doesn't use.
   *
   * [staysFloated] when the label never rests, over a dropdown's selected
   * option: one that fits the floated line keeps to it.
   */
  fun fitHintLines(layout: TextInputLayout, edit: EditText, staysFloated: Boolean = false): Boolean {
    val label = if (layout.isHintEnabled) layout.hint else null
    // The room the resting label is laid out in; the floated label is smaller
    val room = edit.measuredWidth - edit.compoundPaddingLeft - edit.compoundPaddingRight
    if (room <= 0) return false
    val wraps = !label.isNullOrEmpty() &&
      !isRtl(layout, label) &&
      edit.paint.measureText(label, 0, label.length) > room &&
      !(staysFloated && fitsFloated(layout, edit, label))
    val lines = if (wraps) Int.MAX_VALUE else 1
    if (wraps && label != null) padRestingLabel(layout, edit, label, room)
    if (layout.hintMaxLines == lines) return false
    layout.hintMaxLines = lines
    return true
  }

  /**
   * Whether [label] fits one line floated, in Material's Body Small. On an
   * outlined box that line runs over the icons' room, on a filled one it
   * ends before them.
   */
  private fun fitsFloated(layout: TextInputLayout, edit: EditText, label: CharSequence): Boolean {
    val probe = TextView(layout.context)
    PCSelectionSupport.applyTextAppearance(probe, MaterialR.attr.textAppearanceBodySmall)
    val padding = if (layout.boxBackgroundMode == TextInputLayout.BOX_BACKGROUND_OUTLINE) {
      edit.paddingLeft + edit.paddingRight
    } else {
      edit.compoundPaddingLeft + edit.compoundPaddingRight
    }
    return probe.paint.measureText(label, 0, label.length) <= edit.measuredWidth - padding
  }

  /**
   * Material makes an outlined field's edit text as tall as a resting label
   * on more than one line, without the padding it then lays that label out
   * inside of: the label ran into the box's top and bottom. The padding is
   * added here; Material only ever raises the height.
   */
  private fun padRestingLabel(layout: TextInputLayout, edit: EditText, label: CharSequence, room: Int) {
    if (layout.boxBackgroundMode != TextInputLayout.BOX_BACKGROUND_OUTLINE) return
    val lines = StaticLayout.Builder.obtain(label, 0, label.length, TextPaint(edit.paint), room).build()
    val height = lines.height + edit.compoundPaddingTop + edit.compoundPaddingBottom
    if (edit.minimumHeight < height) edit.minimumHeight = height
  }

  private fun isRtl(layout: TextInputLayout, text: CharSequence): Boolean {
    val heuristic = if (layout.layoutDirection == View.LAYOUT_DIRECTION_RTL) {
      TextDirectionHeuristicsCompat.FIRSTSTRONG_RTL
    } else {
      TextDirectionHeuristicsCompat.FIRSTSTRONG_LTR
    }
    return heuristic.isRtl(text, 0, text.length)
  }
}
