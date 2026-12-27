package com.platformcomponents

import android.annotation.SuppressLint
import android.content.Context
import android.content.res.ColorStateList
import android.graphics.Rect
import android.graphics.drawable.BitmapDrawable
import android.graphics.drawable.Drawable
import android.os.Build
import android.text.Editable
import android.text.InputType
import android.text.TextWatcher
import android.util.TypedValue
import android.view.ContextThemeWrapper
import android.view.Gravity
import android.view.KeyEvent
import android.view.Menu
import android.view.MenuItem
import android.view.View
import android.view.ViewGroup
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputMethodManager
import android.widget.FrameLayout
import androidx.appcompat.widget.ActionMenuView
import androidx.appcompat.widget.AppCompatEditText
import androidx.appcompat.widget.Toolbar
import androidx.core.content.ContextCompat
import androidx.core.view.MenuItemCompat
import androidx.core.widget.TextViewCompat
import com.facebook.react.bridge.WritableNativeMap
import com.facebook.react.uimanager.PixelUtil
import com.facebook.react.uimanager.ReactCompoundViewGroup
import com.facebook.react.uimanager.StateWrapper
import com.facebook.react.views.imagehelper.ResourceDrawableIdHelper
import com.facebook.react.views.scroll.ReactScrollViewHelper
import com.google.android.material.R as MaterialR
import com.google.android.material.search.SearchBar

/**
 * A Material 3 search bar in its collapsed form, edited in place: the pill,
 * the leading search icon and the trailing actions are Material's
 * [SearchBar]; the text is an EditText in the bar's text slot.
 *
 * Material's SearchBar shows its text in a plain TextView and hands editing
 * to a full-screen SearchView it expands into. A field that takes text in
 * place puts an EditText, styled with the bar's own text appearance, where
 * that TextView sits, and leaves the rest of the bar as Material draws it.
 * The trailing slot is the bar's menu: the app's action while the field is
 * empty, Material's clear button once there is text.
 *
 * The text and its edit counter live here, as in PCTextFieldView: user edits
 * report the counter with the text, and a controlled value from JS that is
 * older than the latest edit is dropped.
 */
class PCSearchFieldView(context: Context) :
  FrameLayout(context),
  ReactScrollViewHelper.HasStateWrapper,
  ReactCompoundViewGroup {

  companion object {
    private const val ITEM_TRAILING = 1
    private const val ITEM_CLEAR = 2
  }

  // --- State Wrapper for Fabric state updates ---
  override var stateWrapper: StateWrapper? = null

  private var lastReportedHeight: Float = -1f

  // --- Props ---
  var placeholder: String = ""
  var submitBehavior: String = "blurAndSubmit" // "submit" | "blurAndSubmit"
  var fieldEnabled: Boolean = true
  var autoFocus: Boolean = false
  var spokenLabel: String = ""
  var inputTestID: String = ""
  var trailingIcon: PCButtonSupport.Icon = PCButtonSupport.NO_ICON
  var trailingIconTestID: String = ""
  var trailingIconSpokenLabel: String = ""
  var accentColor: Int? = null
  var containerColor: Int? = null
  var textColor: Int? = null
  var placeholderTextColor: Int? = null
  var maxFontSizeMultiplier: Float = 0f

  // --- Events ---
  var onChange: ((text: String, eventCount: Int) -> Unit)? = null
  var onFocusChange: ((focused: Boolean, text: String) -> Unit)? = null
  var onSubmit: ((text: String) -> Unit)? = null
  var onTrailingIconPress: (() -> Unit)? = null

  // --- Text state (survives rebuilds) ---
  private var text: String = ""
  private var nativeEventCount = 0
  private var settingTextInternally = false
  private var initialTextApplied = false
  private var autoFocusDone = false

  // --- UI ---
  private var bar: SearchBar? = null
  private var editText: SearchEditText? = null
  private var trailingDrawable: Drawable? = null
  /** Bumped on every icon change so a late image load can't apply a stale icon. */
  private var trailingIconGeneration = 0

  // --- Native theme ---
  // The bar reads theme colors when it is created, so it is rebuilt when the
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
      val wasEmpty = text.isEmpty()
      if (settingTextInternally) {
        text = next
        if (wasEmpty != next.isEmpty()) updateActions()
        return
      }
      if (next == text) return
      text = next
      if (wasEmpty != next.isEmpty()) updateActions()
      nativeEventCount += 1
      onChange?.invoke(next, nativeEventCount)
    }
  }

  private var manualLayoutPending = false

  /** Set by the apply* calls that need a fresh bar; see commit(). */
  private var needsRebuild = false

  // The bar is built by the first commit(), once the first props are in:
  // Fabric gives a new view its props before its state, and the manager's
  // onAfterUpdateTransaction calls commit().
  init {
    clipChildren = false
    clipToPadding = false
  }

  /**
   * Builds the bar at the end of a prop transaction, when there is none yet
   * or a prop needed a fresh one.
   */
  fun commit() {
    if (bar != null && !needsRebuild) return
    val first = bar == null
    rebuildUI()
    if (first && stateWrapper != null) reportIntrinsicSize()
  }

  // ---- Public apply* (called by manager) ----

  /** The text the field starts with; only the first value is used (see setTextFromJS). */
  fun applyInitialText(value: String) {
    if (initialTextApplied) return
    initialTextApplied = true
    setTextInternal(value)
  }

  fun applyPlaceholder(value: String) {
    if (placeholder == value) return
    placeholder = value
    editText?.hint = value.ifEmpty { null }
  }

  fun applySubmitBehavior(value: String) {
    submitBehavior = if (value == "submit") "submit" else "blurAndSubmit"
  }

  fun applyInteractivity(value: String?) {
    val next = value != "disabled"
    if (fieldEnabled == next) return
    fieldEnabled = next
    applyEnabled()
  }

  fun applyAutoFocus(value: Boolean) {
    autoFocus = value
    if (value && isAttachedToWindow) performAutoFocus()
  }

  fun applySpokenLabel(value: String) {
    if (spokenLabel == value) return
    spokenLabel = value
    editText?.contentDescription = value.ifEmpty { null }
  }

  fun applyInputTestID(value: String) {
    if (inputTestID == value) return
    inputTestID = value
    PCTestID.apply(editText, value)
  }

  fun applyTrailingIcon(value: PCButtonSupport.Icon) {
    if (trailingIcon == value) return
    trailingIcon = value
    loadTrailingIcon()
  }

  fun applyTrailingIconAccessibility(testID: String, label: String) {
    if (trailingIconTestID == testID && trailingIconSpokenLabel == label) return
    trailingIconTestID = testID
    trailingIconSpokenLabel = label
    updateActions()
  }

  fun applyColors(accent: Int?, container: Int?, textValue: Int?, placeholderValue: Int?) {
    if (accentColor == accent && containerColor == container && textColor == textValue &&
      placeholderTextColor == placeholderValue
    ) return
    // A color going back to the default needs a fresh bar; the rest applies live
    val cleared = (accentColor != null && accent == null) || (containerColor != null && container == null) ||
      (textColor != null && textValue == null) || (placeholderTextColor != null && placeholderValue == null)
    accentColor = accent
    containerColor = container
    textColor = textValue
    placeholderTextColor = placeholderValue
    if (cleared) needsRebuild = true else applyColors()
  }

  fun applyMaxFontSizeMultiplier(value: Float) {
    if (maxFontSizeMultiplier == value) return
    maxFontSizeMultiplier = value
    // A fresh bar starts from the uncapped sizes
    needsRebuild = true
  }

  // ---- Commands ----

  fun focusFromJS() {
    val edit = editText ?: return
    if (!fieldEnabled) return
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
    setTextInternal(value)
  }

  // ---- Touch ----

  // The bar's views have generated ids, which React Native's touch handling
  // would take for React tags; claim the touch for this view. The bar still
  // receives it natively.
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

    // Material widgets need a Material theme; fall back to Material 3 defaults
    // instead of crashing. The overlay picks the bar's style: Material's,
    // without the margins and scroll flags it sets for an app bar.
    val base = PCThemeSupport.materialContext(context, "SearchField")
    val searchBar = SearchBar(ContextThemeWrapper(base, R.style.PCSearchField)).apply {
      layoutParams = LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT)
      // The EditText is what screen readers and focus land on; the bar
      // otherwise announces itself as an edit text too
      importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO
      isFocusable = false
    }

    // The bar's text slot: a frame around its TextViews. The EditText takes
    // their place and the slot's full width.
    val slot = searchBar.textView.parent as? ViewGroup
    val edit = SearchEditText(searchBar.context).apply {
      id = View.generateViewId()
      TextViewCompat.setTextAppearance(this, MaterialR.style.TextAppearance_Material3_SearchBar)
      background = null
      setPadding(0, 0, 0, 0)
      gravity = Gravity.CENTER_VERTICAL or Gravity.START
      inputType = InputType.TYPE_CLASS_TEXT
      imeOptions = EditorInfo.IME_ACTION_SEARCH
      isSingleLine = true
      maxLines = 1
      hint = placeholder.ifEmpty { null }
      contentDescription = spokenLabel.ifEmpty { null }
      // The bar's text and hint colors, from its theme overlay
      setTextColor(searchBar.textView.textColors)
      setHintTextColor(searchBar.textView.hintTextColors)
    }
    if (slot != null) {
      for (i in 0 until slot.childCount) slot.getChildAt(i).visibility = View.GONE
      (slot.layoutParams as? Toolbar.LayoutParams)?.let {
        it.width = ViewGroup.LayoutParams.MATCH_PARENT
        slot.layoutParams = it
      }
      slot.addView(
        edit,
        LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT, Gravity.CENTER_VERTICAL)
      )
    } else {
      // Not the layout Material 1.14 inflates; the bar's own text view hides
      searchBar.textView.visibility = View.GONE
      searchBar.addView(edit, Toolbar.LayoutParams(Toolbar.LayoutParams.MATCH_PARENT, Toolbar.LayoutParams.WRAP_CONTENT))
    }

    // A press anywhere on the pill edits, as on the bar's text
    searchBar.setOnClickListener { focusFromJS() }
    searchBar.setOnMenuItemClickListener { item -> onActionPressed(item) }

    addView(searchBar)
    bar = searchBar
    editText = edit

    PCThemeSupport.capTextSize(edit, maxFontSizeMultiplier)
    PCTestID.apply(edit, inputTestID)
    applyColors()
    applyEnabled()

    // Restore the text without reporting it as an edit
    settingTextInternally = true
    edit.setText(text)
    val length = edit.length()
    edit.setSelection(if (selection in 0..length) selection else length)
    settingTextInternally = false

    edit.addTextChangedListener(textWatcher)
    edit.setOnEditorActionListener { _, actionId, event -> onEditorAction(actionId, event) }

    updateActions()
    if (wasFocused) edit.requestFocus()
    requestLayout()
  }

  private fun onEditorAction(actionId: Int, event: KeyEvent?): Boolean {
    // A hardware / IME Enter reports IME_ACTION_UNSPECIFIED twice (key down and up)
    if (actionId == EditorInfo.IME_ACTION_UNSPECIFIED && event != null && event.action != KeyEvent.ACTION_DOWN) {
      return true
    }
    onSubmit?.invoke(text)
    // The field blurs on search unless submitBehavior is 'submit', as the
    // core TextInput does; returning true keeps the keyboard up otherwise
    if (submitBehavior != "submit") blurFromJS()
    return true
  }

  private fun onActionPressed(item: MenuItem): Boolean {
    when (item.itemId) {
      ITEM_CLEAR -> {
        // A user edit, reported through the text watcher
        editText?.setText("")
        // Typing goes on in the field, as after Material's clear button
        if (editText?.isFocused != true) focusFromJS()
      }
      ITEM_TRAILING -> onTrailingIconPress?.invoke()
      else -> return false
    }
    return true
  }

  private fun setTextInternal(value: String) {
    val edit = editText
    if (edit == null) {
      text = value
      return
    }
    settingTextInternally = true
    edit.setText(value)
    text = edit.text?.toString().orEmpty()
    edit.setSelection(edit.length())
    settingTextInternally = false
  }

  // ---- Decorations ----

  /**
   * The bar's menu: the trailing action while the field is empty, the clear
   * button once there is text, as Google's search bars swap them.
   */
  @SuppressLint("PrivateResource")
  private fun updateActions() {
    val searchBar = bar ?: return
    val menu = searchBar.menu
    val showClear = text.isNotEmpty() && fieldEnabled
    val trailing = trailingDrawable
    val showTrailing = !showClear && trailing != null

    var clearItem = menu.findItem(ITEM_CLEAR)
    if (showClear && clearItem == null) {
      // Material's own label for the search view's clear button, in the
      // user's language
      val label = context.getString(MaterialR.string.searchview_clear_text_content_description)
      clearItem = menu.add(Menu.NONE, ITEM_CLEAR, 1, label).apply {
        icon = ContextCompat.getDrawable(context, R.drawable.pc_ic_close)?.mutate()
        setShowAsAction(MenuItem.SHOW_AS_ACTION_ALWAYS)
        MenuItemCompat.setContentDescription(this, label)
        MenuItemCompat.setIconTintList(this, ColorStateList.valueOf(iconColor(searchBar)))
      }
    }
    clearItem?.isVisible = showClear

    var trailingItem = menu.findItem(ITEM_TRAILING)
    if (trailing != null) {
      val label = trailingIconSpokenLabel.ifEmpty { null }
      if (trailingItem == null) {
        trailingItem = menu.add(Menu.NONE, ITEM_TRAILING, 0, label ?: "").apply {
          setShowAsAction(MenuItem.SHOW_AS_ACTION_ALWAYS)
        }
      }
      trailingItem.title = label ?: ""
      trailingItem.icon = trailing
      MenuItemCompat.setContentDescription(trailingItem, label)
      MenuItemCompat.setIconTintList(
        trailingItem,
        if (trailingIcon.tinted) ColorStateList.valueOf(iconColor(searchBar)) else null
      )
    } else if (trailingItem != null) {
      menu.removeItem(ITEM_TRAILING)
      trailingItem = null
    }
    trailingItem?.isVisible = showTrailing

    // Without a visible action the text would run to the pill's end
    editText?.let { edit ->
      val endPadding = if (showClear || showTrailing) 0 else PixelUtil.toPixelFromDIP(16f).toInt()
      edit.setPaddingRelative(0, 0, endPadding, 0)
    }
    requestLayout()
  }

  /** Material's search bar icon color: on-surface-variant. */
  private fun iconColor(searchBar: SearchBar): Int {
    val value = TypedValue()
    if (!searchBar.context.theme.resolveAttribute(MaterialR.attr.colorOnSurfaceVariant, value, true)) {
      return 0xFF49454F.toInt()
    }
    return if (value.resourceId != 0) searchBar.context.getColor(value.resourceId) else value.data
  }

  /**
   * The test IDs of the menu's buttons, which the bar creates as it lays the
   * menu out. Its button views follow the visible items in order.
   */
  private fun applyActionTestIDs() {
    val searchBar = bar ?: return
    val menuView = (0 until searchBar.childCount)
      .map { searchBar.getChildAt(it) }
      .firstOrNull { it is ActionMenuView } as? ActionMenuView ?: return
    val visible = (0 until searchBar.menu.size())
      .map { searchBar.menu.getItem(it) }
      .filter { it.isVisible }
      .sortedBy { it.order }
    for ((index, item) in visible.withIndex()) {
      val view = menuView.getChildAt(index) ?: continue
      val testID = if (item.itemId == ITEM_TRAILING) trailingIconTestID else ""
      if ((view.tag as? String).orEmpty() != testID) PCTestID.apply(view, testID)
    }
  }

  private fun loadTrailingIcon() {
    trailingIconGeneration += 1
    val generation = trailingIconGeneration
    loadIcon(trailingIcon) { drawable ->
      if (generation != trailingIconGeneration) return@loadIcon
      trailingDrawable = drawable?.mutate()
      updateActions()
    }
  }

  /** Applies the color props over the bar's colors; unset ones keep them. */
  private fun applyColors() {
    val edit = editText ?: return
    val searchBar = bar ?: return
    textColor?.let { edit.setTextColor(it) }
    placeholderTextColor?.let { edit.setHintTextColor(it) }
    containerColor?.let { searchBar.backgroundTintList = ColorStateList.valueOf(it) }
    accentColor?.let { color ->
      edit.highlightColor = (color and 0x00FFFFFF) or (0x66 shl 24)
      // The cursor drawable has a getter from API 29; below it keeps the theme's color
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        edit.textCursorDrawable?.mutate()?.setTint(color)
        edit.textSelectHandle?.mutate()?.setTint(color)
        edit.textSelectHandleLeft?.mutate()?.setTint(color)
        edit.textSelectHandleRight?.mutate()?.setTint(color)
      }
    }
  }

  private fun applyEnabled() {
    val edit = editText ?: return
    val searchBar = bar ?: return
    edit.isEnabled = fieldEnabled
    searchBar.isEnabled = fieldEnabled
    searchBar.isClickable = fieldEnabled
    // Material's disabled content: 38% of its color
    edit.alpha = if (fieldEnabled) 1f else 0.38f
    if (!fieldEnabled && edit.isFocused) blurFromJS()
    updateActions()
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
   * The edit text. Focus is reported from onFocusChanged, which no listener
   * set on the view can replace. The keyboard's back key hides the keyboard;
   * the field drops focus with it so JS gets onBlur.
   */
  private inner class SearchEditText(context: Context) : AppCompatEditText(context) {
    override fun onFocusChanged(focused: Boolean, direction: Int, previouslyFocusedRect: Rect?) {
      super.onFocusChanged(focused, direction, previouslyFocusedRect)
      onFocusChange?.invoke(focused, this@PCSearchFieldView.text)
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
   * a native view whose subtree changes later (a menu action appearing, a
   * rebuilt bar) has to measure and lay itself out. Coalesced to one pass per
   * frame.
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
    val child = bar
    if (child == null) {
      setMeasuredDimension(0, 0)
      return
    }
    // The bar fills the width it is given and takes the height its text
    // needs; Yoga catches up through the state update.
    val width = resolveWidth(widthMeasureSpec)
    measureBar(child, width)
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

  private fun measureBar(child: View, width: Int) {
    child.measure(
      MeasureSpec.makeMeasureSpec(width, MeasureSpec.EXACTLY),
      MeasureSpec.makeMeasureSpec(0, MeasureSpec.UNSPECIFIED)
    )
  }

  private fun resolveWidth(spec: Int): Int {
    val size = MeasureSpec.getSize(spec)
    return if (size > 0) size else (PCConstants.FALLBACK_WIDTH_DP * resources.displayMetrics.density).toInt()
  }

  override fun onLayout(changed: Boolean, left: Int, top: Int, right: Int, bottom: Int) {
    val child = bar ?: return
    // Centered in the height Yoga gave, at the bar's natural height
    val offset = maxOf(0, ((bottom - top) - child.measuredHeight) / 2)
    child.layout(0, offset, right - left, offset + child.measuredHeight)
    applyActionTestIDs()
  }

  /** Reports the intrinsic height to Fabric; called as soon as the state wrapper is available. */
  fun reportIntrinsicSize() {
    val child = bar ?: return
    val width = if (width > 0) width else (PCConstants.FALLBACK_WIDTH_DP * resources.displayMetrics.density).toInt()
    measureBar(child, width)
    reportHeight(child.measuredHeight)
  }

  /**
   * Update Fabric state with the bar's natural height. The width stays 0:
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
