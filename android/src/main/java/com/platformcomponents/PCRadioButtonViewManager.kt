package com.platformcomponents

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.bridge.WritableMap
import com.facebook.react.uimanager.ReactStylesDiffMap
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.StateWrapper
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.UIManagerHelper
import com.facebook.react.uimanager.ViewManagerDelegate
import com.facebook.react.uimanager.events.Event
import com.facebook.react.viewmanagers.PCRadioButtonManagerDelegate
import com.facebook.react.viewmanagers.PCRadioButtonManagerInterface
import com.platformcomponents.PCButtonSupport.doubleOr
import com.platformcomponents.PCButtonSupport.stringOr

class PCRadioButtonViewManager :
  SimpleViewManager<PCRadioButtonView>(),
  PCRadioButtonManagerInterface<PCRadioButtonView> {

  private val delegate: ViewManagerDelegate<PCRadioButtonView> = PCRadioButtonManagerDelegate(this)

  override fun getName(): String = "PCRadioButton"

  override fun getDelegate(): ViewManagerDelegate<PCRadioButtonView> = delegate

  override fun createViewInstance(reactContext: ThemedReactContext): PCRadioButtonView {
    return PCRadioButtonView(reactContext)
  }

  /**
   * Pass the StateWrapper to the view so it can update Fabric state with its
   * natural size, and report it right away so the first layout already fits.
   */
  override fun updateState(
    view: PCRadioButtonView,
    props: ReactStylesDiffMap,
    stateWrapper: StateWrapper
  ): Any? {
    view.stateWrapper = stateWrapper
    view.reportIntrinsicSize()
    return null
  }

  override fun addEventEmitters(reactContext: ThemedReactContext, view: PCRadioButtonView) {
    val dispatcher = UIManagerHelper.getEventDispatcherForReactTag(reactContext, view.id)
    view.onSelect = {
      PCHaptics.perform(view, view.haptics)
      dispatcher?.dispatchEvent(
        RadioButtonEvent(UIManagerHelper.getSurfaceId(view), view.id) {
          putBoolean("selected", true)
        }
      )
    }
  }

  /**
   * Rebuilds the radio button if a prop needed it, then applies `selected`
   * again, also once JS has answered a pick (selectedEventCount).
   */
  override fun onAfterUpdateTransaction(view: PCRadioButtonView) {
    super.onAfterUpdateTransaction(view)
    view.commit()
  }

  override fun setSelected(view: PCRadioButtonView, value: Boolean) {
    view.applySelected(value)
  }

  // Bumped by JS after every pick; the update it causes runs
  // onAfterUpdateTransaction, which applies `selected` again
  override fun setSelectedEventCount(view: PCRadioButtonView, value: Int) {}

  override fun setLabel(view: PCRadioButtonView, value: String?) {
    view.applyLabel(value ?: "")
  }

  override fun setDescription(view: PCRadioButtonView, value: String?) {
    view.applyDescription(value ?: "")
  }

  // "none" | "error"
  override fun setErrorState(view: PCRadioButtonView, value: String?) {
    view.applyErrorState(value)
  }

  override fun setInteractivity(view: PCRadioButtonView, value: String?) {
    view.applyInteractivity(value)
  }

  // "leading" | "trailing"
  override fun setControlPosition(view: PCRadioButtonView, value: String?) {
    view.applyControlPosition(value)
  }

  // Colors arrive already processed by React Native (ARGB ints)
  override fun setColor(view: PCRadioButtonView, value: Int?) {
    view.applyColor(value)
  }

  // labelStyle: {fontFamily, fontSize, fontWeight, fontStyle}; empty / 0 = default
  override fun setLabelStyle(view: PCRadioButtonView, value: ReadableMap?) {
    view.applyLabelStyle(
      fontFamily = value?.stringOr("fontFamily", "") ?: "",
      fontSize = value?.doubleOr("fontSize", 0.0)?.toFloat() ?: 0f,
      fontWeight = value?.stringOr("fontWeight", "") ?: "",
      fontStyle = value?.stringOr("fontStyle", "") ?: ""
    )
  }

  override fun setMaxFontSizeMultiplier(view: PCRadioButtonView, value: Double) {
    view.applyMaxFontSizeMultiplier(value.toFloat())
  }

  override fun setSpokenLabel(view: PCRadioButtonView, value: String?) {
    view.applySpokenLabel(value ?: "")
  }

  // "" (none added) | "none" | "selection" | "light" | "medium" | "heavy" | "success" | "warning" | "error"
  override fun setHaptics(view: PCRadioButtonView, value: String?) {
    view.haptics = PCHaptics.configure(view, value)
  }

  /**
   * testID goes on the MaterialRadioButton, which carries the label, the
   * checked state and the touches, as its view tag and resource-id (see
   * PCTestID). The host keeps neither, so one id never matches two views.
   */
  override fun setTestId(view: PCRadioButtonView, testId: String?) {
    view.applyTestID(testId ?: "")
  }

  // --- Events ---
  private class RadioButtonEvent(
    surfaceId: Int,
    viewTag: Int,
    private val fill: WritableMap.() -> Unit
  ) : Event<RadioButtonEvent>(surfaceId, viewTag) {
    // Every pick counts
    override fun canCoalesce(): Boolean = false

    override fun getEventName(): String = "topRadioButtonSelect"

    // Fabric reads the payload from here
    override fun getEventData(): WritableMap = Arguments.createMap().apply(fill)
  }
}
