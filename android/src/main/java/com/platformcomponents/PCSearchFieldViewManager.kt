package com.platformcomponents

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.uimanager.ReactStylesDiffMap
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.StateWrapper
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.UIManagerHelper
import com.facebook.react.uimanager.ViewManagerDelegate
import com.facebook.react.uimanager.events.Event
import com.facebook.react.uimanager.events.RCTEventEmitter
import com.facebook.react.viewmanagers.PCSearchFieldManagerDelegate
import com.facebook.react.viewmanagers.PCSearchFieldManagerInterface

class PCSearchFieldViewManager :
  SimpleViewManager<PCSearchFieldView>(),
  PCSearchFieldManagerInterface<PCSearchFieldView> {

  private val delegate: ViewManagerDelegate<PCSearchFieldView> = PCSearchFieldManagerDelegate(this)

  override fun getName(): String = "PCSearchField"

  override fun getDelegate(): ViewManagerDelegate<PCSearchFieldView> = delegate

  override fun createViewInstance(reactContext: ThemedReactContext): PCSearchFieldView {
    return PCSearchFieldView(reactContext)
  }

  /**
   * Pass the StateWrapper to the view so it can update Fabric state with its
   * natural height, and report it right away so the first layout already fits.
   */
  override fun updateState(
    view: PCSearchFieldView,
    props: ReactStylesDiffMap,
    stateWrapper: StateWrapper
  ): Any? {
    view.stateWrapper = stateWrapper
    view.reportIntrinsicSize()
    return null
  }

  /** Builds the bar once the props are in, and again when a prop needs a fresh one. */
  override fun onAfterUpdateTransaction(view: PCSearchFieldView) {
    super.onAfterUpdateTransaction(view)
    view.commit()
  }

  override fun addEventEmitters(reactContext: ThemedReactContext, view: PCSearchFieldView) {
    val dispatcher = UIManagerHelper.getEventDispatcherForReactTag(reactContext, view.id)

    view.onChange = { text, eventCount ->
      dispatcher?.dispatchEvent(ChangeEvent(view.id, text, eventCount))
    }
    view.onFocusChange = { focused, text ->
      dispatcher?.dispatchEvent(TextEvent(view.id, if (focused) "topFieldFocus" else "topFieldBlur", text))
    }
    view.onSubmit = { text ->
      dispatcher?.dispatchEvent(TextEvent(view.id, "topFieldSubmit", text))
    }
    view.onTrailingIconPress = {
      dispatcher?.dispatchEvent(EmptyEvent(view.id, "topTrailingIconPress"))
    }
  }

  // --- Props ---

  override fun setInitialText(view: PCSearchFieldView, value: String?) {
    view.applyInitialText(value ?: "")
  }

  override fun setPlaceholder(view: PCSearchFieldView, value: String?) {
    view.applyPlaceholder(value ?: "")
  }

  override fun setSubmitBehavior(view: PCSearchFieldView, value: String?) {
    view.applySubmitBehavior(value ?: "blurAndSubmit")
  }

  override fun setInteractivity(view: PCSearchFieldView, value: String?) {
    view.applyInteractivity(value)
  }

  override fun setAutoFocus(view: PCSearchFieldView, value: String?) {
    view.applyAutoFocus(value == "focus")
  }

  override fun setSpokenLabel(view: PCSearchFieldView, value: String?) {
    view.applySpokenLabel(value ?: "")
  }

  // icon: {iconType, iconName, iconUri, iconScale, iconTinted}
  override fun setTrailingIcon(view: PCSearchFieldView, value: ReadableMap?) {
    view.applyTrailingIcon(PCButtonSupport.parseIcon(value))
  }

  override fun setTrailingIconTestID(view: PCSearchFieldView, value: String?) {
    view.applyTrailingIconAccessibility(value ?: "", view.trailingIconSpokenLabel)
  }

  override fun setTrailingIconSpokenLabel(view: PCSearchFieldView, value: String?) {
    view.applyTrailingIconAccessibility(view.trailingIconTestID, value ?: "")
  }

  // Colors: processed color ints, null when unset
  override fun setTintColor(view: PCSearchFieldView, value: Int?) {
    view.applyColors(value, view.containerColor, view.textColor, view.placeholderTextColor)
  }

  override fun setContainerColor(view: PCSearchFieldView, value: Int?) {
    view.applyColors(view.accentColor, value, view.textColor, view.placeholderTextColor)
  }

  override fun setTextColor(view: PCSearchFieldView, value: Int?) {
    view.applyColors(view.accentColor, view.containerColor, value, view.placeholderTextColor)
  }

  override fun setPlaceholderTextColor(view: PCSearchFieldView, value: Int?) {
    view.applyColors(view.accentColor, view.containerColor, view.textColor, value)
  }

  override fun setMaxFontSizeMultiplier(view: PCSearchFieldView, value: Double) {
    view.applyMaxFontSizeMultiplier(value.toFloat())
  }

  /**
   * testID goes on the EditText, where Espresso types, as its view tag and
   * resource-id (see PCTestID). The host keeps neither, so one id never
   * matches two views.
   */
  override fun setTestId(view: PCSearchFieldView, testId: String?) {
    view.applyInputTestID(testId ?: "")
  }

  override fun setIos(view: PCSearchFieldView, value: ReadableMap?) {
    // iOS only: the Cancel button belongs to UISearchBar. A Material search
    // bar ends a search with the system back gesture or by clearing it.
  }

  // --- Commands ---

  override fun focus(view: PCSearchFieldView) {
    view.focusFromJS()
  }

  override fun blur(view: PCSearchFieldView) {
    view.blurFromJS()
  }

  override fun clear(view: PCSearchFieldView) {
    view.clearFromJS()
  }

  override fun setText(view: PCSearchFieldView, eventCount: Int, text: String?) {
    view.setTextFromJS(eventCount, text ?: "")
  }

  // --- Events ---

  private class ChangeEvent(
    surfaceId: Int,
    private val text: String,
    private val eventCount: Int
  ) : Event<ChangeEvent>(surfaceId) {
    override fun getEventName(): String = "topFieldChange"
    override fun dispatch(rctEventEmitter: RCTEventEmitter) {
      val payload = Arguments.createMap().apply {
        putString("text", text)
        putInt("eventCount", eventCount)
      }
      rctEventEmitter.receiveEvent(viewTag, eventName, payload)
    }
  }

  private class TextEvent(
    surfaceId: Int,
    private val name: String,
    private val text: String
  ) : Event<TextEvent>(surfaceId) {
    override fun getEventName(): String = name
    override fun dispatch(rctEventEmitter: RCTEventEmitter) {
      val payload = Arguments.createMap().apply { putString("text", text) }
      rctEventEmitter.receiveEvent(viewTag, eventName, payload)
    }
  }

  private class EmptyEvent(surfaceId: Int, private val name: String) : Event<EmptyEvent>(surfaceId) {
    override fun getEventName(): String = name
    override fun dispatch(rctEventEmitter: RCTEventEmitter) {
      rctEventEmitter.receiveEvent(viewTag, eventName, Arguments.createMap())
    }
  }
}
