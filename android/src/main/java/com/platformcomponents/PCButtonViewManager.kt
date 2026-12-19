package com.platformcomponents

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.WritableMap
import com.facebook.react.uimanager.ReactStylesDiffMap
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.StateWrapper
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.UIManagerHelper
import com.facebook.react.uimanager.ViewManagerDelegate
import com.facebook.react.uimanager.events.Event
import com.facebook.react.viewmanagers.PCButtonManagerDelegate
import com.facebook.react.viewmanagers.PCButtonManagerInterface
import com.platformcomponents.PCButtonSupport.doubleOr
import com.platformcomponents.PCButtonSupport.stringOr

class PCButtonViewManager :
  SimpleViewManager<PCButtonView>(),
  PCButtonManagerInterface<PCButtonView> {

  companion object {
    private const val TAG = "PCButton"
  }

  private val delegate: ViewManagerDelegate<PCButtonView> = PCButtonManagerDelegate(this)

  override fun getName(): String = "PCButton"

  override fun getDelegate(): ViewManagerDelegate<PCButtonView> = delegate

  override fun createViewInstance(reactContext: ThemedReactContext): PCButtonView {
    return PCButtonView(reactContext)
  }

  /**
   * Pass the StateWrapper to the view so it can update Fabric state with its
   * natural size, and report it right away so the first layout already fits.
   */
  override fun updateState(
    view: PCButtonView,
    props: ReactStylesDiffMap,
    stateWrapper: StateWrapper
  ): Any? {
    view.stateWrapper = stateWrapper
    view.reportIntrinsicSize()
    return null
  }

  override fun addEventEmitters(reactContext: ThemedReactContext, view: PCButtonView) {
    val dispatcher = UIManagerHelper.getEventDispatcherForReactTag(reactContext, view.id)
    fun dispatch(name: String, fill: WritableMap.() -> Unit = {}) {
      dispatcher?.dispatchEvent(ButtonEvent(UIManagerHelper.getSurfaceId(view), view.id, name, fill))
    }

    view.onPress = {
      PCHaptics.perform(view, view.haptics)
      dispatch("topButtonPress")
    }
    view.onSelectedChange = { selected -> dispatch("topSelectedChange") { putBoolean("selected", selected) } }
    view.onMenuSelect = { id, title ->
      dispatch("topMenuSelect") {
        putString("id", id)
        putString("title", title)
      }
    }
    view.onMenuOpen = { dispatch("topMenuOpen") }
    view.onMenuClose = { dispatch("topMenuClose") }
  }

  /** The checked state follows `selected` once every prop of an update is in. */
  override fun onAfterUpdateTransaction(view: PCButtonView) {
    super.onAfterUpdateTransaction(view)
    view.syncChecked()
  }

  override fun setLabel(view: PCButtonView, value: String?) {
    view.applyLabel(value ?: "")
  }

  // icon: {iconType, iconName, iconUri, iconScale, iconTinted}
  override fun setIcon(view: PCButtonView, value: ReadableMap?) {
    view.applyIcon(PCButtonSupport.parseIcon(value))
  }

  override fun setVariant(view: PCButtonView, value: String?) {
    view.applyVariant(value)
  }

  override fun setSize(view: PCButtonView, value: String?) {
    view.applySize(value)
  }

  override fun setShape(view: PCButtonView, value: String?) {
    view.applyShape(value)
  }

  // "leading" (default) | "trailing"
  override fun setIconPosition(view: PCButtonView, value: String?) {
    view.applyIconPosition(value)
  }

  // Negative = use shape
  override fun setCornerRadius(view: PCButtonView, value: Double) {
    view.applyCornerRadius(value.toFloat())
  }

  override fun setInteractivity(view: PCButtonView, value: String?) {
    view.applyInteractivity(value)
  }

  // "true" | "false"
  override fun setLoading(view: PCButtonView, value: String?) {
    view.applyLoading(value == "true")
  }

  // Colors arrive already processed by React Native (ARGB ints)
  override fun setColor(view: PCButtonView, value: Int?) {
    view.applyColors(value, view.foregroundColor, view.rippleColor, view.strokeColor)
  }

  override fun setForegroundColor(view: PCButtonView, value: Int?) {
    view.applyColors(view.containerColor, value, view.rippleColor, view.strokeColor)
  }

  override fun setAndroidRippleColor(view: PCButtonView, value: Int?) {
    view.applyColors(view.containerColor, view.foregroundColor, value, view.strokeColor)
  }

  override fun setAndroidStrokeColor(view: PCButtonView, value: Int?) {
    view.applyColors(view.containerColor, view.foregroundColor, view.rippleColor, value)
  }

  override fun setDisabledColor(view: PCButtonView, value: Int?) {
    view.applyDisabledColors(value, view.disabledForegroundColor)
  }

  override fun setDisabledForegroundColor(view: PCButtonView, value: Int?) {
    view.applyDisabledColors(view.disabledContainerColor, value)
  }

  // labelStyle: {fontFamily, fontSize, fontWeight, fontStyle}; empty / 0 = default
  override fun setLabelStyle(view: PCButtonView, value: ReadableMap?) {
    view.applyLabelStyle(
      fontFamily = value?.stringOr("fontFamily", "") ?: "",
      fontSize = value?.doubleOr("fontSize", 0.0)?.toFloat() ?: 0f,
      fontWeight = value?.stringOr("fontWeight", "") ?: "",
      fontStyle = value?.stringOr("fontStyle", "") ?: ""
    )
  }

  // 0 (or below 1) = no cap
  override fun setMaxFontSizeMultiplier(view: PCButtonView, value: Double) {
    view.applyMaxFontSizeMultiplier(value.toFloat())
  }

  override fun setSpokenLabel(view: PCButtonView, value: String?) {
    view.applySpokenLabel(value ?: "")
  }

  /**
   * testID goes on the MaterialButton, which carries the label and takes the
   * touches, as its view tag and resource-id (see PCTestID). The host keeps
   * neither, not even React Native's test-id key (its resource-id), so one
   * id never matches two views.
   */
  override fun setTestId(view: PCButtonView, testId: String?) {
    view.applyButtonTestID(testId ?: "")
  }

  // "" (none added) | "none" | "selection" | "light" | "medium" | "heavy" | "success" | "warning" | "error"
  override fun setHaptics(view: PCButtonView, value: String?) {
    view.haptics = PCHaptics.configure(view, value)
  }

  // "expressive" (default) | "m3"
  override fun setAndroidMaterial(view: PCButtonView, value: String?) {
    view.applyMaterial(value)
  }

  // "" (not a toggle) | "true" | "false"
  override fun setSelected(view: PCButtonView, value: String?) {
    view.applySelected(value ?: "")
  }

  // Bumped by JS after every onSelectedChange; the update it causes runs
  // onAfterUpdateTransaction, which shows `selected` again
  override fun setSelectedEventCount(view: PCButtonView, value: Int) {}

  // menu: the flattened menu items
  override fun setMenu(view: PCButtonView, value: ReadableArray?) {
    view.applyMenu(PCMenuSupport.parseItems(value))
  }

  // ios: symbol effects and color scheme, iOS only
  override fun setIos(view: PCButtonView, value: ReadableMap?) {}

  // --- Events ---
  private class ButtonEvent(
    surfaceId: Int,
    viewTag: Int,
    private val name: String,
    private val fill: WritableMap.() -> Unit
  ) : Event<ButtonEvent>(surfaceId, viewTag) {
    // Every press counts; two quick presses must not merge into one
    override fun canCoalesce(): Boolean = false

    override fun getEventName(): String = name

    // Fabric reads the payload from here
    override fun getEventData(): WritableMap = Arguments.createMap().apply(fill)
  }
}
