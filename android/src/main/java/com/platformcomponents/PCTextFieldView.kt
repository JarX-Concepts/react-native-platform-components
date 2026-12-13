package com.platformcomponents

import android.content.Context
import android.graphics.Rect
import android.graphics.drawable.BitmapDrawable
import android.graphics.drawable.Drawable
import android.os.Build
import android.text.Editable
import android.text.InputFilter
import android.text.InputType
import android.text.TextWatcher
import android.view.ContextThemeWrapper
import android.view.Gravity
import android.view.KeyEvent
import android.view.View
import android.view.ViewGroup
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputConnection
import android.view.inputmethod.InputMethodManager
import android.widget.FrameLayout
import android.widget.LinearLayout
import android.widget.TextView
import android.content.res.ColorStateList
import android.view.accessibility.AccessibilityNodeInfo
import android.widget.Button
import android.util.TypedValue
import android.view.MotionEvent
import androidx.core.widget.TextViewCompat
import androidx.appcompat.R as AppCompatR
import com.facebook.react.bridge.WritableNativeMap
import com.facebook.react.uimanager.PixelUtil
import com.facebook.react.uimanager.ReactCompoundViewGroup
import com.facebook.react.uimanager.StateWrapper
import com.facebook.react.views.imagehelper.ResourceDrawableIdHelper
import com.facebook.react.views.scroll.ReactScrollViewHelper
import com.google.android.material.textfield.TextInputEditText
import com.google.android.material.textfield.TextInputLayout
import com.google.android.material.R as MaterialR

/**
 * A Material 3 text field: a TextInputLayout (floating label, box, icons,
 * supporting text, counter) around a TextInputEditText. With
 * `android.material: 'system'` it is the platform EditText instead (the hint
 * as placeholder, compound-drawable icons, supporting text below), as the
 * other components' system mode gives the AppCompat widget.
 *
 * The widgets are rebuilt for the props they read at construction (the box
 * style, the native theme); everything else is applied to the live widgets.
 * Every prop is kept here and applied to fresh widgets, so a prop
 * transaction builds them once at its end (see commit()): a new field builds
 * them with its first props. The text and its edit counter live here too, so
 * a rebuild keeps them.
 *
 * Text flows one way at a time: user edits report an event count with the
 * text, and JS pushes a controlled value back with the last count it saw.
 * A push that is older than the latest edit is dropped, so a slow JS
 * round-trip can't erase what was typed meanwhile.
 */
class PCTextFieldView(context: Context) :
  FrameLayout(context),
  ReactScrollViewHelper.HasStateWrapper,
  ReactCompoundViewGroup {

  companion object {
    private const val TAG = "PCTextField"

    /** Holds the line below a Material field when there's no text for it. */
    private const val LINE_PLACEHOLDER = " "
  }

  // --- State Wrapper for Fabric state updates ---
  override var stateWrapper: StateWrapper? = null

  private var lastReportedHeight: Float = -1f

  // --- Props ---
  var label: String = ""
  var placeholder: String = ""
  var supportingText: String = ""
  var errorState: String = "none" // "none" | "error"
  var errorText: String = ""
  /** testID of the line below the field (the supporting text or the error) */
  var supportingTextTestID: String = ""
  /** Keep the line below the field while it's empty */
  var reserveSupportingText: Boolean = false
  var prefix: String = ""
  var suffix: String = ""
  var leadingIcon: PCButtonSupport.Icon = PCButtonSupport.NO_ICON
  var trailingIcon: PCButtonSupport.Icon = PCButtonSupport.NO_ICON
  var clearButtonMode: String = "never"
  var passwordToggle: Boolean = false
  var characterCount: Boolean = false
  var maxLength: Int = 0
  var keyboardType: String = "default"
  var returnKeyType: String = "default"
  var autoCapitalize: String = "sentences"
  var autoCorrect: Boolean = true
  var secure: Boolean = false
  var multiline: Boolean = false
  var submitBehavior: String = "" // "" | "submit" | "blurAndSubmit" | "newline"
  var fieldEnabled: Boolean = true
  var autoFocus: Boolean = false
  var selectTextOnFocus: Boolean = false
  var autoComplete: String = ""
  var spokenLabel: String = ""
  var fontFamily: String = ""
  var fontSize: Float = 0f
  var fontWeight: String = ""
  var fontStyle: String = ""
  var variant: String = "outlined" // "outlined" | "filled" | "plain"
  var dense: Boolean = false
  var materialMode: String = "m3" // "m3" | "system"
  var inputTestID: String = ""
  var leadingIconTestID: String = ""
  var leadingIconSpokenLabel: String = ""
  var trailingIconTestID: String = ""
  var trailingIconSpokenLabel: String = ""
  var activeColor: Int? = null
  var outlineColor: Int? = null
  var errorColor: Int? = null
  var containerColor: Int? = null
  var textColor: Int? = null
  var placeholderTextColor: Int? = null
  var maxFontSizeMultiplier: Float = 0f
  var textAlign: String = "" // "" | "left" | "center" | "right"
  var minLines: Int = 0
  var maxLines: Int = 0
  var pressable: Boolean = false
  var minFieldHeight: Float = 0f // dp; 0 = the style's height
  var fieldPaddingHorizontal: Float = -1f // dp; negative = the style's padding

  // --- Events ---
  var onChange: ((text: String, eventCount: Int) -> Unit)? = null
  var onFocusChange: ((focused: Boolean, text: String) -> Unit)? = null
  var onSubmit: ((text: String) -> Unit)? = null
  var onSelectionChange: ((start: Int, end: Int) -> Unit)? = null
  var onTrailingIconPress: (() -> Unit)? = null
  var onPress: (() -> Unit)? = null

  // --- Text state (survives rebuilds) ---
  private var text: String = ""
  private var nativeEventCount = 0
  private var settingTextInternally = false
  private var initialTextApplied = false
  private var autoFocusDone = false

  // The edit text's padding as built by the style, before the field size
  // props.
  private var stylePadding = IntArray(4)
  private var fieldMetricsApplied = false

  // The selection JS last heard of, so a change is reported once. Text and
  // selection set from JS update it without an event. The edit text reports
  // selections while rebuildUI() builds it.
  private var reportedSelectionStart = -1
  private var reportedSelectionEnd = -1
  private var applyingSelection = false

  // --- UI ---
  /** The top-level widget: the TextInputLayout, or the system field's column. */
  private var widget: View? = null
  private var layout: TextInputLayout? = null
  private var editText: FieldEditText? = null
  private var helperView: TextView? = null

  /** The Material style's error icon, shown in the end slot while there is an error. */
  private var defaultErrorIcon: Drawable? = null
  private var defaultStartIconTint: ColorStateList? = null
  private var defaultEndIconTint: ColorStateList? = null

  /** Bumped on every rebuild and icon change so late image loads can't touch stale widgets. */
  private var startIconGeneration = 0
  private var endIconGeneration = 0

  // --- Native theme ---
  // Widgets read theme colors when they are created, so they are rebuilt when the
  // native theme changes (brand color, light/dark switch).
  private var builtThemeVersion = PCNativeTheme.version
  private val nativeThemeListener = PCNativeTheme.Listener {
    PCThemeSupport.clearColorStateListCaches(this)
    rebuildUI()
  }

  private val textWatcher = object : TextWatcher {
    override fun beforeTextChanged(s: CharSequence?, start: Int, count: Int, after: Int) {}
    override fun onTextChanged(s: CharSequence?, start: Int, before: Int, count: Int) {}
    override fun afterTextChanged(s: Editable) {
      val next = s.toString()
      if (settingTextInternally) {
        text = next
        return
      }
      if (next == text) return
      text = next
      nativeEventCount += 1
      onChange?.invoke(next, nativeEventCount)
    }
  }

  private var manualLayoutPending = false

  /** Set by the apply* calls that need fresh widgets; see commit(). */
  private var needsRebuild = false

  // The widgets are built by the first commit(), once the first props are
  // in: Fabric gives a new view its props before its state, and the
  // manager's onAfterUpdateTransaction calls commit().
  init {
    clipChildren = false
    clipToPadding = false
  }

  /**
   * Builds the widgets at the end of a prop transaction, when there are none
   * yet or a prop needed fresh ones, so a field builds them once per
   * transaction whatever props it got.
   */
  fun commit() {
    if (widget != null && !needsRebuild) return
    val first = widget == null
    rebuildUI()
    // updateState reports the height once there are widgets to measure; if
    // the state came first, report it now
    if (first && stateWrapper != null) reportIntrinsicSize()
  }

  // ---- Public apply* (called by manager) ----

  /** The text the field starts with; only the first value is used (see setTextFromJS). */
  fun applyInitialText(value: String) {
    if (initialTextApplied) return
    initialTextApplied = true
    setTextInternal(value, moveCursorToEnd = true)
  }

  fun applyLabel(value: String) {
    if (label == value) return
    label = value
    applyHintAndPlaceholder()
  }

  fun applyPlaceholder(value: String) {
    if (placeholder == value) return
    placeholder = value
    applyHintAndPlaceholder()
  }

  fun applySupportingText(value: String) {
    if (supportingText == value) return
    supportingText = value
    applyHelperAndError()
  }

  fun applySupportingTextTestID(value: String) {
    if (supportingTextTestID == value) return
    supportingTextTestID = value
    applyHelperAndError()
  }

  fun applyReserveSupportingText(value: Boolean) {
    if (reserveSupportingText == value) return
    reserveSupportingText = value
    applyHelperAndError()
  }

  fun applyError(state: String, message: String) {
    val nextState = if (state == "error") "error" else "none"
    if (errorState == nextState && errorText == message) return
    errorState = nextState
    errorText = message
    applyHelperAndError()
  }

  fun applyPrefix(value: String) {
    if (prefix == value) return
    prefix = value
    layout?.prefixText = value.ifEmpty { null }
    applyFieldMetrics()
    requestLayout()
  }

  fun applySuffix(value: String) {
    if (suffix == value) return
    suffix = value
    layout?.suffixText = value.ifEmpty { null }
    applyFieldMetrics()
    requestLayout()
  }

  fun applyLeadingIcon(value: PCButtonSupport.Icon) {
    if (leadingIcon == value) return
    leadingIcon = value
    applyStartIcon()
    applyFieldMetrics()
  }

  fun applyTrailingIcon(value: PCButtonSupport.Icon) {
    if (trailingIcon == value) return
    trailingIcon = value
    applyEndIcon()
    applyFieldMetrics()
  }

  fun applyClearButtonMode(value: String) {
    if (clearButtonMode == value) return
    clearButtonMode = value
    applyEndIcon()
    applyFieldMetrics()
  }

  fun applyPasswordToggle(value: Boolean) {
    if (passwordToggle == value) return
    passwordToggle = value
    applyEndIcon()
    applyFieldMetrics()
  }

  fun applyCharacterCount(value: Boolean) {
    if (characterCount == value) return
    characterCount = value
    applyCounterAndLength()
  }

  fun applyMaxLength(value: Int) {
    if (maxLength == value) return
    maxLength = value
    applyCounterAndLength()
  }

  fun applyKeyboardType(value: String) {
    if (keyboardType == value) return
    keyboardType = value
    applyInputType()
  }

  fun applyReturnKeyType(value: String) {
    if (returnKeyType == value) return
    returnKeyType = value
    applyInputType()
  }

  fun applyAutoCapitalize(value: String) {
    if (autoCapitalize == value) return
    autoCapitalize = value
    applyInputType()
  }

  fun applyAutoCorrect(value: Boolean) {
    if (autoCorrect == value) return
    autoCorrect = value
    applyInputType()
  }

  fun applySecure(value: Boolean) {
    if (secure == value) return
    secure = value
    applyInputType()
  }

  fun applyMultiline(value: Boolean) {
    if (multiline == value) return
    multiline = value
    applyInputType()
  }

  fun applySubmitBehavior(value: String) {
    if (submitBehavior == value) return
    submitBehavior = value
    // The IME asks for the enter key's action when input starts
    val edit = editText ?: return
    if (multiline && edit.isFocused) {
      val imm = context.getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
      imm?.restartInput(edit)
    }
  }

  fun applyInteractivity(value: String?) {
    val next = value != "disabled"
    if (fieldEnabled == next) return
    fieldEnabled = next
    applyPressMode()
  }

  fun applyAutoFocus(value: Boolean) {
    autoFocus = value
    if (value && isAttachedToWindow) performAutoFocus()
  }

  fun applySelectTextOnFocus(value: Boolean) {
    if (selectTextOnFocus == value) return
    selectTextOnFocus = value
    editText?.setSelectAllOnFocus(value)
  }

  fun applyAutoComplete(value: String) {
    if (autoComplete == value) return
    autoComplete = value
    applyAutofill()
  }

  fun applySpokenLabel(value: String) {
    if (spokenLabel == value) return
    spokenLabel = value
    editText?.contentDescription = value.ifEmpty { null }
  }

  fun applyTextStyle(family: String, size: Float, weight: String, style: String) {
    if (fontFamily == family && fontSize == size && fontWeight == weight && fontStyle == style) return
    fontFamily = family
    fontSize = size
    fontWeight = weight
    fontStyle = style
    editText?.let { applyFont(it) }
    // minFieldHeight's padding is worked out from the height of a line
    applyFieldMetrics()
    requestLayout()
  }

  fun applyVariant(value: String?) {
    val next = when (value) {
      "filled", "plain" -> value
      else -> "outlined"
    }
    if (variant == next) return
    variant = next
    needsRebuild = true
  }

  fun applyDensity(value: String?) {
    val next = value == "dense"
    if (dense == next) return
    dense = next
    needsRebuild = true
  }

  fun applyMaterial(value: String?) {
    val next = if (value == "system") "system" else "m3"
    if (materialMode == next) return
    materialMode = next
    needsRebuild = true
  }

  fun applyInputTestID(value: String) {
    if (inputTestID == value) return
    inputTestID = value
    applyTestIDs()
  }

  fun applyIconAccessibility(leadingID: String, leadingLabel: String, trailingID: String, trailingLabel: String) {
    if (leadingIconTestID == leadingID && leadingIconSpokenLabel == leadingLabel &&
      trailingIconTestID == trailingID && trailingIconSpokenLabel == trailingLabel
    ) return
    leadingIconTestID = leadingID
    leadingIconSpokenLabel = leadingLabel
    trailingIconTestID = trailingID
    trailingIconSpokenLabel = trailingLabel
    applyTestIDs()
  }

  fun applyColors(active: Int?, outline: Int?, error: Int?, container: Int?, textValue: Int?, placeholderValue: Int?) {
    if (activeColor == active && outlineColor == outline && errorColor == error &&
      containerColor == container && textColor == textValue && placeholderTextColor == placeholderValue
    ) return
    // A color going back to the default needs fresh widgets; the rest applies live
    val cleared = (activeColor != null && active == null) || (outlineColor != null && outline == null) ||
      (errorColor != null && error == null) || (containerColor != null && container == null) ||
      (textColor != null && textValue == null) || (placeholderTextColor != null && placeholderValue == null)
    activeColor = active
    outlineColor = outline
    errorColor = error
    containerColor = container
    textColor = textValue
    placeholderTextColor = placeholderValue
    if (cleared) needsRebuild = true else applyColors()
  }

  fun applyMaxFontSizeMultiplier(value: Float) {
    if (maxFontSizeMultiplier == value) return
    maxFontSizeMultiplier = value
    // Fresh widgets start from their uncapped sizes
    needsRebuild = true
  }

  fun applyTextAlign(value: String) {
    if (textAlign == value) return
    textAlign = value
    applyInputType()
  }

  fun applyLineBounds(min: Int, max: Int) {
    if (minLines == min && maxLines == max) return
    minLines = min
    maxLines = max
    applyInputType()
  }

  fun applyPressable(value: Boolean) {
    if (pressable == value) return
    pressable = value
    applyPressMode()
  }

  fun applyFieldSize(minHeight: Float, paddingHorizontal: Float) {
    if (minFieldHeight == minHeight && fieldPaddingHorizontal == paddingHorizontal) return
    minFieldHeight = minHeight
    fieldPaddingHorizontal = paddingHorizontal
    applyFieldMetrics()
  }

  // ---- Commands ----

  fun focusFromJS() {
    val edit = editText ?: return
    edit.requestFocus()
    if (edit.isInTouchMode) showKeyboard(edit)
  }

  fun blurFromJS() {
    val edit = editText ?: return
    clearFocusAndMaybeRefocus(edit)
    hideKeyboard()
  }

  /** Clears the text as if the user had, so JS gets a change event. */
  fun clearFromJS() {
    val edit = editText ?: return
    if (edit.length() == 0) return
    edit.setText("")
  }

  /**
   * A controlled value from JS. Dropped when the user has edited since
   * [eventCount] was reported: the edit event that follows carries the text
   * JS should reconcile against.
   */
  fun setTextFromJS(eventCount: Int, value: String) {
    if (eventCount < nativeEventCount) return
    if (value == text) return
    setTextInternal(value, moveCursorToEnd = false)
  }

  /**
   * A selection from JS, clamped to the text. Dropped like a stale
   * [setTextFromJS] when the user has edited since [eventCount].
   */
  fun setSelectionFromJS(eventCount: Int, start: Int, end: Int) {
    if (eventCount < nativeEventCount) return
    val edit = editText ?: return
    val length = edit.length()
    val from = start.coerceIn(0, length)
    val to = end.coerceIn(from, length)
    applyingSelection = true
    edit.setSelection(from, to)
    applyingSelection = false
    reportedSelectionStart = edit.selectionStart
    reportedSelectionEnd = edit.selectionEnd
  }

  // ---- Touch ----

  // The widgets have generated view ids, which React Native's touch handling
  // would take for React tags and dispatch JS touch events to unrelated views.
  // Claim the touch for this view; the field still receives it natively.
  override fun interceptsTouchEvent(touchX: Float, touchY: Float): Boolean = true

  override fun reactTagForTouch(touchX: Float, touchY: Float): Int = id

  // ---- Lifecycle ----

  override fun onAttachedToWindow() {
    super.onAttachedToWindow()
    PCNativeTheme.addListener(nativeThemeListener)
    PCNativeTheme.attach(context)
    if (builtThemeVersion != PCNativeTheme.version) {
      nativeThemeListener.onNativeThemeChanged()
    }
    if (autoFocus) performAutoFocus()
  }

  override fun onDetachedFromWindow() {
    PCNativeTheme.removeListener(nativeThemeListener)
    super.onDetachedFromWindow()
  }

  private fun performAutoFocus() {
    if (autoFocusDone) return
    autoFocusDone = true
    post { focusFromJS() }
  }

  // ---- UI Building ----

  private fun rebuildUI() {
    needsRebuild = false
    builtThemeVersion = PCNativeTheme.version
    val wasFocused = editText?.isFocused == true
    val selection = editText?.selectionEnd ?: -1
    removeAllViews()
    startIconGeneration += 1
    endIconGeneration += 1
    layout = null
    helperView = null

    val edit: FieldEditText
    if (materialMode == "system") {
      // The platform field: an AppCompat EditText with a supporting-text line
      val column = LinearLayout(context).apply {
        orientation = LinearLayout.VERTICAL
        layoutParams = LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT)
      }
      edit = FieldEditText(context).apply {
        id = View.generateViewId()
        layoutParams = LinearLayout.LayoutParams(
          ViewGroup.LayoutParams.MATCH_PARENT,
          ViewGroup.LayoutParams.WRAP_CONTENT
        )
        compoundDrawablePadding = dp(8)
        setSelectAllOnFocus(selectTextOnFocus)
        contentDescription = spokenLabel.ifEmpty { null }
        isEnabled = fieldEnabled
      }
      val helper = TextView(context).apply {
        layoutParams = LinearLayout.LayoutParams(
          ViewGroup.LayoutParams.MATCH_PARENT,
          ViewGroup.LayoutParams.WRAP_CONTENT
        ).apply { marginStart = dp(4); topMargin = dp(2) }
        TextViewCompat.setTextAppearance(this, android.R.style.TextAppearance_Material_Small)
        visibility = View.GONE
      }
      column.addView(edit)
      column.addView(helper)
      addView(column)
      widget = column
      helperView = helper
      editText = edit
    } else {
      // Material widgets need a Material theme; fall back to Material 3 defaults instead of crashing.
      val base = PCThemeSupport.materialContext(context, "TextField")
      val styleOverlay = when {
        variant != "outlined" && dense -> R.style.PCTextField_Filled_Dense
        variant != "outlined" -> R.style.PCTextField_Filled
        dense -> R.style.PCTextField_Outlined_Dense
        else -> R.style.PCTextField_Outlined
      }

      val til = TextInputLayout(ContextThemeWrapper(base, styleOverlay)).apply {
        layoutParams = LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT)
      }

      // The layout's context carries the style's theme overlay for its edit text
      edit = FieldEditText(til.context).apply {
        id = View.generateViewId()
        layoutParams = LinearLayout.LayoutParams(
          ViewGroup.LayoutParams.MATCH_PARENT,
          ViewGroup.LayoutParams.WRAP_CONTENT
        )
        setSelectAllOnFocus(selectTextOnFocus)
        contentDescription = spokenLabel.ifEmpty { null }
      }
      // Before it joins the layout, which sizes the resting label from it
      applyFont(edit)
      // The plain variant is the filled field without its box or underline;
      // the mode must be set before the layout gives the edit text its box
      if (variant == "plain") {
        til.boxBackgroundMode = TextInputLayout.BOX_BACKGROUND_NONE
        edit.background = null
      }

      til.addView(edit)
      addView(til)
      widget = til
      layout = til
      editText = edit
      defaultErrorIcon = til.errorIconDrawable
      // TextInputLayout has tint setters but no getters. Resolve the same
      // styled attributes its constructor uses, preserving host theme state
      // colors so changing an image's template mode need not replace the input.
      // https://github.com/material-components/material-components-android/blob/1.14.0/lib/java/com/google/android/material/textfield/TextInputLayout.java
      val iconTints = til.context.obtainStyledAttributes(
        null,
        MaterialR.styleable.TextInputLayout,
        MaterialR.attr.textInputStyle,
        MaterialR.style.Widget_Design_TextInputLayout
      )
      try {
        defaultStartIconTint = iconTints.getColorStateList(MaterialR.styleable.TextInputLayout_startIconTint)
        defaultEndIconTint = iconTints.getColorStateList(MaterialR.styleable.TextInputLayout_endIconTint)
      } finally {
        iconTints.recycle()
      }
      til.prefixText = prefix.ifEmpty { null }
      til.suffixText = suffix.ifEmpty { null }
    }

    // The style's padding, which minFieldHeight and fieldPaddingHorizontal adjust
    stylePadding = intArrayOf(edit.paddingStart, edit.paddingTop, edit.paddingEnd, edit.paddingBottom)
    fieldMetricsApplied = false

    applyInputType()
    applyHintAndPlaceholder()
    applyHelperAndError()
    applyStartIcon()
    applyEndIcon()
    applyCounterAndLength()
    applyAutofill()
    applyColors()
    applyPressMode()
    applyTestIDs()

    // Restore the text without reporting it as an edit
    settingTextInternally = true
    edit.setText(text)
    text = edit.text?.toString().orEmpty()
    val length = edit.length()
    edit.setSelection(if (selection in 0..length) selection else length)
    settingTextInternally = false
    reportedSelectionStart = edit.selectionStart
    reportedSelectionEnd = edit.selectionEnd

    edit.addTextChangedListener(textWatcher)
    // Focus changes are reported from FieldEditText.onFocusChanged: the Material
    // end-icon delegates (clear text, for one) install their own
    // OnFocusChangeListener on the edit text, replacing any listener set here.
    edit.setOnEditorActionListener { _, actionId, event -> onEditorAction(actionId, event) }

    if (wasFocused) edit.requestFocus()
    requestLayout()
  }

  /** What the return key does; a single-line field has no newline to insert. */
  private val returnKeyBehavior: String
    get() = when {
      submitBehavior == "submit" -> "submit"
      multiline && submitBehavior != "blurAndSubmit" -> "newline"
      else -> "blurAndSubmit"
    }

  private fun onEditorAction(actionId: Int, event: KeyEvent?): Boolean {
    val behavior = returnKeyBehavior
    // Multi-line fields keep the return key for newlines unless they submit
    if (behavior == "newline") return false
    // A hardware / IME Enter reports IME_ACTION_UNSPECIFIED twice (key down and up)
    if (actionId == EditorInfo.IME_ACTION_UNSPECIFIED && event != null && event.action != KeyEvent.ACTION_DOWN) {
      return true
    }
    onSubmit?.invoke(text)
    // Fields blur on submit unless submitBehavior is 'submit', as the core
    // TextInput does; returning true keeps the keyboard up otherwise
    if (behavior == "blurAndSubmit") blurFromJS()
    return true
  }

  private fun selectionChanged(start: Int, end: Int) {
    if (settingTextInternally || applyingSelection) return
    if (start == reportedSelectionStart && end == reportedSelectionEnd) return
    reportedSelectionStart = start
    reportedSelectionEnd = end
    onSelectionChange?.invoke(start, end)
  }

  private fun setTextInternal(value: String, moveCursorToEnd: Boolean) {
    val edit = editText
    if (edit == null) {
      text = value
      return
    }
    settingTextInternally = true
    val wasAtEnd = edit.selectionEnd == edit.length()
    val cursor = edit.selectionStart
    edit.setText(value)
    // InputFilter (notably maxLength) can change the supplied value. Events
    // must report the text the user sees, including after a widget rebuild.
    text = edit.text?.toString().orEmpty()
    val length = edit.length()
    edit.setSelection(if (moveCursorToEnd || wasAtEnd) length else cursor.coerceIn(0, length))
    settingTextInternally = false
    // The cursor moved with the text; JS knows, so there is no event
    reportedSelectionStart = edit.selectionStart
    reportedSelectionEnd = edit.selectionEnd
  }

  // ---- Decorations ----

  /**
   * With a label the Material layout floats it and shows the placeholder
   * while focused; without one the placeholder is the edit text's own hint,
   * and the box shrinks to the height of a plain field.
   */
  private fun applyHintAndPlaceholder() {
    val edit = editText ?: return
    val til = layout
    if (til == null) {
      // The platform field has one hint: the placeholder, else the label
      edit.hint = placeholder.ifEmpty { label }.ifEmpty { null }
      requestLayout()
      return
    }
    if (label.isNotEmpty()) {
      edit.hint = null
      til.isHintEnabled = true
      til.hint = label
      til.placeholderText = placeholder.ifEmpty { null }
    } else {
      til.placeholderText = null
      til.hint = null
      til.isHintEnabled = false
      edit.hint = placeholder.ifEmpty { null }
    }
    requestLayout()
  }

  private fun applyHelperAndError() {
    val til = layout
    if (til == null) {
      applySystemHelper()
      return
    }
    // An empty helper text turns the line off, so a reserved line holds a
    // placeholder (shown blank, see applySupportingLine)
    til.helperText = supportingText.ifEmpty { if (reserveSupportingText) LINE_PLACEHOLDER else null }
    if (errorState == "error") {
      // No message: the supporting text turns to the error color, as the
      // Material spec shows. Material only shows the error state (outline,
      // label and icon colors, "invalid" for accessibility) with a non-empty
      // error, so a placeholder stands in when there's nothing to show.
      til.isErrorEnabled = true
      til.error = errorText.ifEmpty { supportingText.ifEmpty { LINE_PLACEHOLDER } }
    } else {
      til.error = null
      til.isErrorEnabled = false
    }
    applySupportingLine()
    requestLayout()
  }

  /** The indicator row this view hid, to show again (see applySupportingLine). */
  private var hiddenIndicatorRow: View? = null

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
  private fun applySupportingLine() {
    val til = layout ?: return
    val errorView = til.findViewById<TextView>(MaterialR.id.textinput_error)
    val helperView = til.findViewById<TextView>(MaterialR.id.textinput_helper_text)
    listOfNotNull(errorView, helperView).forEach {
      if (it.text?.toString() == LINE_PLACEHOLDER) it.text = ""
    }
    val showsError = errorView != null && errorState == "error"
    PCTestID.apply(errorView, if (showsError) supportingTextTestID else null)
    PCTestID.apply(helperView, if (showsError) null else supportingTextTestID)

    // Material's indicator row: error and helper sit in a caption frame in it
    val row = errorView?.parent?.parent as? View
    val blank = showsError && errorText.isEmpty() && supportingText.isEmpty()
    if (row != null && row.parent === til && blank && !reserveSupportingText && !characterCount) {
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

  /** The system field's supporting / error line, in the theme's secondary or error color. */
  private fun applySystemHelper() {
    val helper = helperView ?: return
    val showsError = errorState == "error"
    val message = if (showsError && errorText.isNotEmpty()) errorText else supportingText
    helper.text = message
    helper.visibility = if (message.isEmpty() && !reserveSupportingText) View.GONE else View.VISIBLE
    PCTestID.apply(helper, supportingTextTestID)
    val color = if (showsError) {
      errorColor ?: themeColor(AppCompatR.attr.colorError, 0xFFB3261E.toInt())
    } else {
      themeColor(android.R.attr.textColorSecondary, 0xFF757575.toInt())
    }
    helper.setTextColor(color)
    requestLayout()
  }

  private fun themeColor(attr: Int, fallback: Int): Int {
    val value = TypedValue()
    if (!context.theme.resolveAttribute(attr, value, true)) return fallback
    return if (value.resourceId != 0) context.getColor(value.resourceId) else value.data
  }

  private fun dp(value: Int): Int = (value * resources.displayMetrics.density).toInt()

  /** Icons of the system field: compound drawables, the trailing one tappable. */
  private var systemStart: Drawable? = null
  private var systemEnd: Drawable? = null

  private fun applySystemIcons() {
    val edit = editText ?: return
    val start = systemStart
    val end = systemEnd
    val tint = ColorStateList.valueOf(themeColor(android.R.attr.colorControlNormal, 0xFF757575.toInt()))
    // TextView's compound tint applies to every side. Each icon has its own
    // template preference, so put the tint on the drawable instead.
    // https://developer.android.com/reference/android/widget/TextView#setCompoundDrawableTintList(android.content.res.ColorStateList)
    start?.mutate()?.setTintList(if (leadingIcon.tinted) tint else null)
    end?.mutate()?.setTintList(if (trailingIcon.tinted) tint else null)
    edit.setCompoundDrawablesRelativeWithIntrinsicBounds(start, null, end, null)
    if (end != null) {
      edit.setOnTouchListener { v, event ->
        if (event.action == MotionEvent.ACTION_UP) {
          val width = end.bounds.width() + edit.compoundDrawablePadding
          val isRtl = v.layoutDirection == View.LAYOUT_DIRECTION_RTL
          val hit = if (isRtl) event.x <= v.paddingStart + width else event.x >= v.width - v.paddingEnd - width
          if (hit) {
            v.performClick()
            onTrailingIconPress?.invoke()
            return@setOnTouchListener true
          }
        }
        false
      }
    } else {
      edit.setOnTouchListener(null)
    }
    requestLayout()
  }

  private fun applyStartIcon() {
    startIconGeneration += 1
    val generation = startIconGeneration
    // No widgets yet, or fresh ones at the end of this transaction: the
    // build loads the icon, once
    if (widget == null || needsRebuild) return
    val til = layout
    if (til == null) {
      systemStart = null
      if (leadingIcon.isPresent) {
        loadIcon(leadingIcon) { drawable ->
          if (generation != startIconGeneration || layout != null) return@loadIcon
          systemStart = drawable
          applySystemIcons()
        }
      }
      applySystemIcons()
      return
    }
    if (!leadingIcon.isPresent) {
      til.startIconDrawable = null
      requestLayout()
      return
    }
    loadIcon(leadingIcon) { drawable ->
      if (generation != startIconGeneration || layout !== til) return@loadIcon
      til.setStartIconTintList(if (leadingIcon.tinted) defaultStartIconTint else null)
      til.startIconDrawable = drawable
      applyTestIDs()
      requestLayout()
    }
  }

  /**
   * The end icon slot, by priority: a custom trailing icon, the password
   * toggle, the clear button (shown while the focused field has text).
   */
  private fun applyEndIcon() {
    endIconGeneration += 1
    val generation = endIconGeneration
    if (widget == null || needsRebuild) return
    val til = layout
    if (til == null) {
      // The platform field has no clear button or password toggle
      systemEnd = null
      if (trailingIcon.isPresent) {
        loadIcon(trailingIcon) { drawable ->
          if (generation != endIconGeneration || layout != null) return@loadIcon
          systemEnd = drawable
          applySystemIcons()
        }
      }
      applySystemIcons()
      return
    }
    til.setEndIconTintList(if (trailingIcon.isPresent && !trailingIcon.tinted) null else defaultEndIconTint)
    when {
      trailingIcon.isPresent -> {
        til.endIconMode = TextInputLayout.END_ICON_CUSTOM
        til.setEndIconOnClickListener { onTrailingIconPress?.invoke() }
        loadIcon(trailingIcon) { drawable ->
          if (generation != endIconGeneration || layout !== til) return@loadIcon
          til.endIconDrawable = drawable
          applyTestIDs()
          requestLayout()
        }
      }
      passwordToggle -> til.endIconMode = TextInputLayout.END_ICON_PASSWORD_TOGGLE
      clearButtonMode != "never" -> til.endIconMode = TextInputLayout.END_ICON_CLEAR_TEXT
      else -> til.endIconMode = TextInputLayout.END_ICON_NONE
    }
    // Material replaces the end icon with its error icon while an error shows;
    // a password toggle or a custom icon stays, since the user still needs it
    til.errorIconDrawable = if (trailingIcon.isPresent || passwordToggle) null else defaultErrorIcon
    applyTestIDs()
    requestLayout()
  }

  // ---- Test ids, colors, font scale, press ----

  /**
   * testID sits on the EditText, where Espresso's typeText / clearText work
   * (Detox matches the view tag); the icon ids on the Material icon buttons.
   * The system field's icons are compound drawables and can't carry one.
   */
  private fun applyTestIDs() {
    val edit = editText ?: return
    PCTestID.apply(edit, inputTestID)
    val til = layout ?: return
    PCTestID.apply(til.findViewById(MaterialR.id.text_input_start_icon), leadingIconTestID)
    til.startIconContentDescription = leadingIconSpokenLabel.ifEmpty { null }
    // The password toggle and clear button keep Material's own descriptions
    if (trailingIcon.isPresent) {
      PCTestID.apply(til.findViewById(MaterialR.id.text_input_end_icon), trailingIconTestID)
      til.endIconContentDescription = trailingIconSpokenLabel.ifEmpty { null }
    } else {
      PCTestID.apply(til.findViewById(MaterialR.id.text_input_end_icon), null)
    }
  }

  /** Applies the color props over the style's colors; unset ones keep them. */
  private fun applyColors() {
    val edit = editText ?: return
    textColor?.let { edit.setTextColor(it) }
    placeholderTextColor?.let { edit.setHintTextColor(it) }
    val til = layout
    if (til == null) {
      // The platform field: the underline follows the focus state
      if (activeColor != null || outlineColor != null) {
        val normal = outlineColor ?: themeColor(android.R.attr.colorControlNormal, 0xFF757575.toInt())
        val focused = activeColor ?: themeColor(android.R.attr.colorControlActivated, normal)
        edit.backgroundTintList = ColorStateList(
          arrayOf(intArrayOf(android.R.attr.state_focused), intArrayOf()),
          intArrayOf(focused, normal)
        )
      }
      applySystemHelper()
      return
    }
    if (activeColor != null || outlineColor != null) {
      // The Material 3 stroke colors: outline (filled: on-surface-variant),
      // on-surface while hovered, on-surface at 38% while disabled
      fun attr(id: Int, fallback: Int): Int {
        val value = TypedValue()
        if (!til.context.theme.resolveAttribute(id, value, true)) return fallback
        return if (value.resourceId != 0) til.context.getColor(value.resourceId) else value.data
      }
      val onSurface = attr(MaterialR.attr.colorOnSurface, 0xFF1D1B20.toInt())
      val baseNormal = if (variant == "outlined") {
        attr(MaterialR.attr.colorOutline, 0xFF79747E.toInt())
      } else {
        attr(MaterialR.attr.colorOnSurfaceVariant, 0xFF49454F.toInt())
      }
      val normal = outlineColor ?: baseNormal
      val focused = activeColor ?: til.boxStrokeColor
      val hovered = outlineColor ?: onSurface
      val disabled = (onSurface and 0x00FFFFFF) or (0x61 shl 24)
      til.setBoxStrokeColorStateList(
        ColorStateList(
          arrayOf(
            intArrayOf(-android.R.attr.state_enabled),
            intArrayOf(android.R.attr.state_focused),
            intArrayOf(android.R.attr.state_hovered),
            intArrayOf()
          ),
          intArrayOf(disabled, focused, hovered, normal)
        )
      )
    }
    activeColor?.let {
      til.hintTextColor = ColorStateList.valueOf(it)
      til.cursorColor = ColorStateList.valueOf(it)
    }
    errorColor?.let {
      val list = ColorStateList.valueOf(it)
      til.setErrorTextColor(list)
      til.setBoxStrokeErrorColor(list)
      til.setErrorIconTintList(list)
      til.cursorErrorColor = list
    }
    containerColor?.let { if (til.boxBackgroundMode != TextInputLayout.BOX_BACKGROUND_NONE) til.boxBackgroundColor = it }
    placeholderTextColor?.let { til.placeholderTextColor = ColorStateList.valueOf(it) }
  }

  private val actsAsButton: Boolean
    get() = pressable && !fieldEnabled

  /**
   * Enabled state, or a non-editable field that acts as a button: enabled
   * look, no focus or keyboard, presses reported through onPress.
   */
  private fun applyPressMode() {
    val edit = editText ?: return
    val button = actsAsButton
    val enabled = fieldEnabled || button
    layout?.isEnabled = enabled
    if (layout == null) edit.isEnabled = enabled
    edit.isFocusable = !button
    edit.isFocusableInTouchMode = !button
    edit.isCursorVisible = !button
    edit.isLongClickable = !button
    if (button) {
      if (edit.isFocused) clearFocusAndMaybeRefocus(edit)
      edit.setOnClickListener { onPress?.invoke() }
    } else {
      edit.setOnClickListener(null)
    }
  }

  private fun applyCounterAndLength() {
    val edit = editText ?: return
    edit.filters = if (maxLength > 0) arrayOf(InputFilter.LengthFilter(maxLength)) else emptyArray()
    val til = layout ?: return
    til.counterMaxLength = maxLength
    til.isCounterEnabled = characterCount
    // The counter keeps the line below the field
    applySupportingLine()
    requestLayout()
  }

  private fun applyInputType() {
    val edit = editText ?: return

    var type = when (keyboardType) {
      "numeric" -> InputType.TYPE_CLASS_NUMBER or InputType.TYPE_NUMBER_FLAG_DECIMAL or InputType.TYPE_NUMBER_FLAG_SIGNED
      "number-pad" -> InputType.TYPE_CLASS_NUMBER
      "decimal-pad" -> InputType.TYPE_CLASS_NUMBER or InputType.TYPE_NUMBER_FLAG_DECIMAL
      "phone-pad" -> InputType.TYPE_CLASS_PHONE
      "email-address" -> InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_EMAIL_ADDRESS
      "url" -> InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_URI
      "visible-password" -> InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD
      else -> InputType.TYPE_CLASS_TEXT
    }
    val isText = (type and InputType.TYPE_MASK_CLASS) == InputType.TYPE_CLASS_TEXT
    val isNumber = (type and InputType.TYPE_MASK_CLASS) == InputType.TYPE_CLASS_NUMBER

    if (secure) {
      if (isText) {
        type = (type and InputType.TYPE_MASK_VARIATION.inv()) or InputType.TYPE_TEXT_VARIATION_PASSWORD
      } else if (isNumber) {
        type = type or InputType.TYPE_NUMBER_VARIATION_PASSWORD
      }
    }

    if (isText && !secure) {
      type = type or when (autoCapitalize) {
        "characters" -> InputType.TYPE_TEXT_FLAG_CAP_CHARACTERS
        "words" -> InputType.TYPE_TEXT_FLAG_CAP_WORDS
        "sentences" -> InputType.TYPE_TEXT_FLAG_CAP_SENTENCES
        else -> 0
      }
      type = type or if (autoCorrect) {
        InputType.TYPE_TEXT_FLAG_AUTO_CORRECT
      } else {
        InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS
      }
    }

    if (multiline && isText) {
      type = type or InputType.TYPE_TEXT_FLAG_MULTI_LINE
    }

    if (edit.inputType != type) {
      // Setting the input type resets the typeface (password fields default
      // to monospace) and the transformation; the font is re-applied below.
      edit.inputType = type
    }

    edit.imeOptions = when (returnKeyType) {
      "done" -> EditorInfo.IME_ACTION_DONE
      "go" -> EditorInfo.IME_ACTION_GO
      "next" -> EditorInfo.IME_ACTION_NEXT
      "search" -> EditorInfo.IME_ACTION_SEARCH
      "send" -> EditorInfo.IME_ACTION_SEND
      "previous" -> EditorInfo.IME_ACTION_PREVIOUS
      "none" -> EditorInfo.IME_ACTION_NONE
      else -> EditorInfo.IME_ACTION_UNSPECIFIED
    }

    val horizontal = when (textAlign) {
      "left" -> Gravity.LEFT
      "center" -> Gravity.CENTER_HORIZONTAL
      "right" -> Gravity.RIGHT
      else -> Gravity.START
    }
    if (multiline) {
      edit.gravity = Gravity.TOP or horizontal
      edit.minLines = if (minLines > 0) minLines else 1
      edit.maxLines = if (maxLines > 0) maxLines else Int.MAX_VALUE
    } else {
      edit.gravity = Gravity.CENTER_VERTICAL or horizontal
    }

    applyFont(edit)
    applyFieldMetrics()
    requestLayout()
  }

  /**
   * minFieldHeight and fieldPaddingHorizontal, as padding on the edit text.
   * The extra height goes above and below the first line, rather than into
   * minHeight, so the resting Material label stays level with the text (it
   * sits at the top padding, not at the centre of a taller edit text).
   * Sides with an icon, prefix or suffix keep the style's padding.
   */
  private fun applyFieldMetrics() {
    val edit = editText ?: return
    // Without the props the padding stays Material's, which it may change
    // itself (filled fields at large font scales)
    val (start, top, end, bottom) = stylePadding
    val sized = minFieldHeight > 0 || fieldPaddingHorizontal >= 0
    if (!sized && !fieldMetricsApplied) return
    fieldMetricsApplied = sized
    val horizontal = if (fieldPaddingHorizontal >= 0) PixelUtil.toPixelFromDIP(fieldPaddingHorizontal).toInt() else -1
    // Sides with an accessory keep the style's padding: Material lays the
    // text and the resting label out after the icon from it
    val startTaken = leadingIcon != PCButtonSupport.NO_ICON || prefix.isNotEmpty()
    val endTaken = trailingIcon != PCButtonSupport.NO_ICON || passwordToggle ||
      clearButtonMode != "never" || suffix.isNotEmpty()
    var extra = 0
    if (minFieldHeight > 0) {
      // The height of one line, as the edit text's layout gives it
      val metrics = edit.paint.fontMetricsInt
      val line = if (edit.includeFontPadding) metrics.bottom - metrics.top else metrics.descent - metrics.ascent
      val natural = top + bottom + line
      extra = maxOf(0, PixelUtil.toPixelFromDIP(minFieldHeight).toInt() - natural)
    }
    edit.setPaddingRelative(
      if (horizontal >= 0 && !startTaken) horizontal else start,
      top + extra / 2,
      if (horizontal >= 0 && !endTaken) horizontal else end,
      bottom + extra - extra / 2
    )
    // The prefix and suffix copy this padding as the layout measures
    requestLayout()
  }

  private fun applyFont(edit: TextInputEditText) {
    PCButtonSupport.applyFont(edit, fontFamily, fontSize, fontWeight, fontStyle)
    // A fresh size is capped from scratch. Without one the size stays the
    // one capped before, which capTextSize recognizes; capping that again
    // would shrink the text on every call.
    if (fontSize > 0) edit.setTag(R.id.pc_capped_text_size, null)
    PCThemeSupport.capTextSize(edit, maxFontSizeMultiplier)
  }

  private fun applyAutofill() {
    val edit = editText ?: return
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    when (autoComplete) {
      "" -> {
        edit.importantForAutofill = View.IMPORTANT_FOR_AUTOFILL_AUTO
        edit.setAutofillHints()
      }
      "off" -> {
        edit.importantForAutofill = View.IMPORTANT_FOR_AUTOFILL_NO
        edit.setAutofillHints()
      }
      else -> {
        val hint = autofillHint(autoComplete)
        edit.importantForAutofill = View.IMPORTANT_FOR_AUTOFILL_YES
        if (hint != null) edit.setAutofillHints(hint) else edit.setAutofillHints()
      }
    }
  }

  /**
   * React Native autoComplete values onto the Android autofill hints: the
   * core TextInput's map, plus the HTML names it leaves out. The values are
   * androidx.autofill HintConstants, spelled out because the React Native
   * floor ships an older androidx.autofill. Unknown values give no hint.
   */
  private fun autofillHint(value: String): String? = when (value) {
    "username" -> "username"
    "username-new" -> "newUsername"
    "password", "current-password" -> "password"
    "new-password", "password-new" -> "newPassword"
    "one-time-code", "sms-otp" -> "smsOTPCode"
    "email-otp" -> "emailOTPCode"
    "2fa-app-otp" -> "2faAppOTPCode"
    "email" -> "emailAddress"
    "name" -> "personName"
    "given-name", "name-given" -> "personGivenName"
    "family-name", "name-family" -> "personFamilyName"
    "additional-name", "name-middle" -> "personMiddleName"
    "name-middle-initial" -> "personMiddleInitial"
    "honorific-prefix", "name-prefix" -> "personNamePrefix"
    "honorific-suffix", "name-suffix" -> "personNameSuffix"
    "tel" -> "phoneNumber"
    "tel-country-code" -> "phoneCountryCode"
    "tel-national" -> "phoneNational"
    "tel-device" -> "phoneNumberDevice"
    "street-address", "address-line1" -> "streetAddress"
    "address-line2", "postal-address-extended" -> "extendedAddress"
    "postal-address" -> "postalAddress"
    "postal-address-country", "country" -> "addressCountry"
    "postal-address-extended-postal-code" -> "extendedPostalCode"
    "postal-address-locality" -> "addressLocality"
    "postal-address-region" -> "addressRegion"
    "postal-address-dependent-locality" -> "dependentLocality"
    "postal-address-unit" -> "aptNumber"
    "postal-code" -> "postalCode"
    "birthdate-full" -> "birthDateFull"
    "birthdate-day" -> "birthDateDay"
    "birthdate-month" -> "birthDateMonth"
    "birthdate-year" -> "birthDateYear"
    "gender" -> "gender"
    "cc-number" -> "creditCardNumber"
    "cc-exp" -> "creditCardExpirationDate"
    "cc-exp-day" -> "creditCardExpirationDay"
    "cc-exp-month" -> "creditCardExpirationMonth"
    "cc-exp-year" -> "creditCardExpirationYear"
    "cc-csc" -> "creditCardSecurityCode"
    "flight-number" -> "flightNumber"
    "flight-confirmation-code" -> "flightConfirmationCode"
    "gift-card-number" -> "giftCardNumber"
    "gift-card-pin" -> "giftCardPIN"
    "loyalty-account-number" -> "loyaltyAccountNumber"
    "promo-code" -> "promoCode"
    "upi-vpa" -> "upiVirtualPaymentAddress"
    "wifi-password" -> "wifiPassword"
    else -> null
  }

  /**
   * Resolves an icon. Drawable names and release-bundled assets (which React
   * Native ships as drawable resources) resolve synchronously; other image
   * URIs load in the background and are delivered when they arrive.
   */
  private fun loadIcon(icon: PCButtonSupport.Icon, onLoaded: (Drawable?) -> Unit) {
    when (icon.type) {
      "drawable" -> onLoaded(ResourceDrawableIdHelper.instance.getResourceDrawable(context, icon.name))
      "image" -> {
        val uri = icon.uri
        if (!uri.contains(':')) {
          onLoaded(ResourceDrawableIdHelper.instance.getResourceDrawable(context, uri))
        } else {
          PCImageLoader.load(context, uri, icon.scale, icon.request) { bitmap ->
            onLoaded(bitmap?.let { BitmapDrawable(context.resources, it) })
          }
        }
      }
      else -> onLoaded(null)
    }
  }

  // ---- Keyboard and focus ----

  private fun showKeyboard(view: View) {
    val imm = context.getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
    imm?.showSoftInput(view, 0)
  }

  private fun hideKeyboard() {
    val imm = context.getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
    imm?.hideSoftInputFromWindow(windowToken, 0)
  }

  /**
   * Drops focus. Android 9 and below would hand it to the next focusable
   * view (often another text field) when the root view refocuses; block
   * that, as the core TextInput does.
   */
  private fun clearFocusAndMaybeRefocus(edit: View) {
    if (Build.VERSION.SDK_INT > Build.VERSION_CODES.P || !edit.isInTouchMode) {
      edit.clearFocus()
      return
    }
    val root = rootView as? ViewGroup
    if (root == null) {
      edit.clearFocus()
      return
    }
    val previous = root.descendantFocusability
    root.descendantFocusability = ViewGroup.FOCUS_BLOCK_DESCENDANTS
    edit.clearFocus()
    root.descendantFocusability = previous
  }

  /**
   * The edit text. The keyboard's back key hides the keyboard; the field
   * drops focus with it so JS gets onBlur, as the core TextInput does not,
   * but a Material field with a focused label and no keyboard looks stuck.
   */
  private inner class FieldEditText(context: Context) : TextInputEditText(context) {
    override fun onFocusChanged(focused: Boolean, direction: Int, previouslyFocusedRect: Rect?) {
      super.onFocusChanged(focused, direction, previouslyFocusedRect)
      onFocusChange?.invoke(focused, this@PCTextFieldView.text)
    }

    override fun onSelectionChanged(selStart: Int, selEnd: Int) {
      super.onSelectionChanged(selStart, selEnd)
      selectionChanged(selStart, selEnd)
    }

    /**
     * A multi-line field that submits on return asks the IME for its action
     * key (Send, Done) in place of Enter, which TextView turns off for
     * multi-line input.
     */
    override fun onCreateInputConnection(outAttrs: EditorInfo): InputConnection? {
      val connection = super.onCreateInputConnection(outAttrs)
      if (multiline && returnKeyBehavior != "newline") {
        outAttrs.imeOptions = outAttrs.imeOptions and EditorInfo.IME_FLAG_NO_ENTER_ACTION.inv()
      }
      return connection
    }

    override fun onInitializeAccessibilityNodeInfo(info: AccessibilityNodeInfo) {
      super.onInitializeAccessibilityNodeInfo(info)
      if (actsAsButton) {
        info.className = Button::class.java.name
        info.isEditable = false
      }
    }

    /** A multi-line field capped at maxLines scrolls itself, not the ScrollView around it. */
    override fun onTouchEvent(event: MotionEvent): Boolean {
      if (multiline && maxLines > 0 && (canScrollVertically(1) || canScrollVertically(-1))) {
        when (event.actionMasked) {
          MotionEvent.ACTION_DOWN, MotionEvent.ACTION_MOVE -> parent?.requestDisallowInterceptTouchEvent(true)
        }
      }
      return super.onTouchEvent(event)
    }

    override fun onKeyPreIme(keyCode: Int, event: KeyEvent): Boolean {
      if (keyCode == KeyEvent.KEYCODE_BACK && event.action == KeyEvent.ACTION_UP && isFocused) {
        clearFocusAndMaybeRefocus(this)
      }
      return super.onKeyPreIme(keyCode, event)
    }
  }

  // ---- Layout ----

  /**
   * React Native's root view ignores requestLayout after the initial pass, so
   * a native view whose subtree changes later (a longer multi-line text, an
   * error message appearing) has to measure and lay itself out. Coalesced to
   * one pass per frame.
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

  override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
    val child = widget
    if (child == null) {
      setMeasuredDimension(0, 0)
      return
    }

    // The field fills the width it is given and takes the height its
    // content needs; Yoga catches up through the state update.
    val width = resolveWidth(widthMeasureSpec)
    measureWidget(child, width, fitLabel = MeasureSpec.getSize(widthMeasureSpec) > 0)
    val naturalHeight = child.measuredHeight
    val heightSize = MeasureSpec.getSize(heightMeasureSpec)
    val height = when (MeasureSpec.getMode(heightMeasureSpec)) {
      // Fabric may give us 0 before the state is applied; keep the natural size then.
      MeasureSpec.EXACTLY -> if (heightSize > 0) heightSize else naturalHeight
      MeasureSpec.AT_MOST -> minOf(naturalHeight, heightSize)
      else -> naturalHeight
    }
    setMeasuredDimension(width, height)
    reportHeight(naturalHeight)
  }

  /**
   * Measures the widget at [width], as tall as its content needs. [fitLabel]
   * when that is the field's real width, not the fallback used before Yoga
   * has placed it: the label's lines are worked out from it.
   */
  private fun measureWidget(child: View, width: Int, fitLabel: Boolean) {
    val widthSpec = MeasureSpec.makeMeasureSpec(width, MeasureSpec.EXACTLY)
    val heightSpec = MeasureSpec.makeMeasureSpec(0, MeasureSpec.UNSPECIFIED)
    child.measure(widthSpec, heightSpec)
    if (!fitLabel) return
    val til = layout ?: return
    val edit = editText ?: return
    val changed = PCTextInputSupport.fitHintLines(til, edit)
    if (til.hintMaxLines == 1) {
      // A label that fits a line again (a shorter label, a wider field).
      // Material never undoes the room it made for more lines, so fresh
      // widgets lay it out as any one-line label.
      if (changed) post { if (layout === til) rebuildUI() }
      return
    }
    // A label on more than one line: Material works out the room for it (the
    // label's margin, the edit text's height and padding) at the end of a
    // measure, for the next one to use; one more measure picks that up, and
    // two when the line limit only just changed.
    repeat(if (changed) 2 else 1) { child.measure(widthSpec, heightSpec) }
  }

  private fun resolveWidth(spec: Int): Int {
    val size = MeasureSpec.getSize(spec)
    return if (size > 0) size else (PCConstants.FALLBACK_WIDTH_DP * resources.displayMetrics.density).toInt()
  }

  override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) {
    val child = widget ?: return
    val edit = editText
    val compoundBefore = edit?.let { it.compoundPaddingStart to it.compoundPaddingEnd }
    // Keep the widget at its natural height even when Yoga hasn't caught up
    child.layout(0, 0, right - left, child.measuredHeight)
    // Material creates the helper, error, counter and placeholder views as
    // they are needed; cap the new ones (a changed size asks for a new pass)
    PCThemeSupport.capTextSizes(child, maxFontSizeMultiplier)
    // TextInputLayout makes room for its start icon and prefix (invisible
    // compound drawables on the edit text) from a ViewTreeObserver global
    // layout callback, which only a window traversal delivers. React Native's
    // root doesn't run one for a native subtree that laid itself out, so run
    // it here.
    layout?.onGlobalLayout()
    // When that made room for an icon, Material posts a layout request that
    // can stop at a parent already marked for layout, leaving the resting
    // label where the text started before, under the icon. Lay the field out
    // again so the label is placed from the new room.
    if (edit != null && compoundBefore != (edit.compoundPaddingStart to edit.compoundPaddingEnd)) {
      post {
        forceLayout()
        child.forceLayout()
        runManualLayout()
      }
    }
  }

  /** Reports the intrinsic height to Fabric; called as soon as the state wrapper is available. */
  fun reportIntrinsicSize() {
    val child = widget ?: return
    val width = if (width > 0) width else (PCConstants.FALLBACK_WIDTH_DP * resources.displayMetrics.density).toInt()
    measureWidget(child, width, fitLabel = this.width > 0)
    reportHeight(child.measuredHeight)
  }

  /**
   * Update Fabric state with the field's natural height. The width stays 0:
   * the shadow node fills the available width.
   */
  private fun reportHeight(heightPx: Int) {
    val wrapper = stateWrapper ?: return
    val heightDp = PixelUtil.toDIPFromPixel(heightPx.toFloat())
    if (heightDp == lastReportedHeight) return
    lastReportedHeight = heightDp

    val stateData = WritableNativeMap().apply {
      putDouble("width", 0.0)
      putDouble("height", heightDp.toDouble())
    }
    wrapper.updateState(stateData)
  }
}
