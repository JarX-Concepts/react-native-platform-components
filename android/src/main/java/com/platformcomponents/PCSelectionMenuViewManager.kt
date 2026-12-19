package com.platformcomponents

import android.util.Log
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.uimanager.ReactStylesDiffMap
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.StateWrapper
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.ViewManagerDelegate
import com.facebook.react.uimanager.UIManagerHelper
import com.facebook.react.uimanager.events.Event
import com.facebook.react.uimanager.events.RCTEventEmitter
import com.facebook.react.viewmanagers.PCSelectionMenuManagerDelegate
import com.facebook.react.viewmanagers.PCSelectionMenuManagerInterface
import com.platformcomponents.PCButtonSupport.stringOr

class PCSelectionMenuViewManager :
  SimpleViewManager<PCSelectionMenuView>(),
  PCSelectionMenuManagerInterface<PCSelectionMenuView> {

  companion object {
    private const val TAG = "PCSelectionMenu"
  }

  private val delegate: ViewManagerDelegate<PCSelectionMenuView> =
    PCSelectionMenuManagerDelegate(this)

  override fun getName(): String = "PCSelectionMenu"

  override fun getDelegate(): ViewManagerDelegate<PCSelectionMenuView> = delegate

  override fun createViewInstance(reactContext: ThemedReactContext): PCSelectionMenuView {
    return PCSelectionMenuView(reactContext)
  }

  /**
   * Pass the StateWrapper to the view so it can update Fabric state with measured dimensions.
   */
  override fun updateState(
    view: PCSelectionMenuView,
    props: ReactStylesDiffMap,
    stateWrapper: StateWrapper
  ): Any? {
    view.stateWrapper = stateWrapper
    return null
  }

  override fun addEventEmitters(reactContext: ThemedReactContext, view: PCSelectionMenuView) {
    val dispatcher = UIManagerHelper.getEventDispatcherForReactTag(reactContext, view.id)

    view.onSelect = { index, label, data ->
      PCHaptics.perform(view, view.haptics)
      dispatcher?.dispatchEvent(SelectEvent(view.id, index, label, data))
    }

    view.onRequestClose = {
      dispatcher?.dispatchEvent(RequestCloseEvent(view.id))
    }
  }

  // options: array of {label, data, subtitle, iconType, iconName, iconUri, iconScale, iconTinted}
  override fun setOptions(view: PCSelectionMenuView, value: ReadableArray?) {
    val out = ArrayList<PCSelectionMenuView.Option>()
    if (value != null) {
      for (i in 0 until value.size()) {
        val m = value.getMap(i) ?: continue
        out.add(
          PCSelectionMenuView.Option(
            label = m.stringOr("label", ""),
            data = m.stringOr("data", ""),
            subtitle = m.stringOr("subtitle", ""),
            disabled = m.stringOr("disabled", "false") == "true",
            icon = PCButtonSupport.parseIcon(m)
          )
        )
      }
    }
    view.applyOptions(out)
  }

  override fun setSelectedData(view: PCSelectionMenuView, value: String?) {
    // Spec sentinel: empty string means "no selection"
    view.applySelectedData(value ?: "")
  }

  override fun setInteractivity(view: PCSelectionMenuView, value: String?) {
    view.applyInteractivity(value)
  }

  override fun setPlaceholder(view: PCSelectionMenuView, value: String?) {
    view.applyPlaceholder(value)
  }

  override fun setAnchorMode(view: PCSelectionMenuView, value: String?) {
    view.applyAnchorMode(value)
  }

  override fun setVisible(view: PCSelectionMenuView, value: String?) {
    view.applyVisible(value)
  }

  // "" (none added) | "none" | "selection" | "light" | "medium" | "heavy" | "success" | "warning" | "error"
  override fun setHaptics(view: PCSelectionMenuView, value: String?) {
    view.haptics = PCHaptics.configure(view, value)
  }

  override fun setAndroid(view: PCSelectionMenuView, value: ReadableMap?) {
    val material =
      if (value != null && value.hasKey("material") && !value.isNull("material")) value.getString("material") else null
    view.applyAndroidMaterial(material)
    view.applyAndroidSearchable(value?.stringOr("searchable", "false") == "true")
    view.applyAndroidStyle(value?.stringOr("variant", "outlined"), value?.stringOr("density", "standard") == "dense")
  }

  // 0 / negative: the widget's own height and padding
  override fun setMinFieldHeight(view: PCSelectionMenuView, value: Double) {
    view.applyFieldSize(value.toFloat(), view.fieldPaddingHorizontal)
  }

  override fun setFieldPaddingHorizontal(view: PCSelectionMenuView, value: Double) {
    view.applyFieldSize(view.minFieldHeight, value.toFloat())
  }

  override fun setSpokenLabel(view: PCSelectionMenuView, value: String?) {
    view.applySpokenLabel(value ?: "")
  }

  // --- The field around the embedded menu, as on TextField ---

  override fun setLabel(view: PCSelectionMenuView, value: String?) {
    view.applyLabel(value ?: "")
  }

  override fun setSupportingText(view: PCSelectionMenuView, value: String?) {
    view.applySupportingLine(
      value ?: "", view.errorState, view.errorText, view.supportingTextTestID, view.reserveSupportingText
    )
  }

  override fun setErrorState(view: PCSelectionMenuView, value: String?) {
    view.applySupportingLine(
      view.supportingText, value ?: "none", view.errorText, view.supportingTextTestID, view.reserveSupportingText
    )
  }

  override fun setErrorText(view: PCSelectionMenuView, value: String?) {
    view.applySupportingLine(
      view.supportingText, view.errorState, value ?: "", view.supportingTextTestID, view.reserveSupportingText
    )
  }

  // iOS only: Android keeps every message below its field
  override fun setErrorTextDisplay(view: PCSelectionMenuView, value: String?) {}

  override fun setSupportingTextTestID(view: PCSelectionMenuView, value: String?) {
    view.applySupportingLine(
      view.supportingText, view.errorState, view.errorText, value ?: "", view.reserveSupportingText
    )
  }

  override fun setSupportingLine(view: PCSelectionMenuView, value: String?) {
    view.applySupportingLine(
      view.supportingText, view.errorState, view.errorText, view.supportingTextTestID, value == "reserved"
    )
  }

  override fun setErrorColor(view: PCSelectionMenuView, value: Int?) {
    view.applyFieldColors(value, view.containerColor)
  }

  override fun setContainerColor(view: PCSelectionMenuView, value: Int?) {
    view.applyFieldColors(view.errorColor, value)
  }

  override fun setMaxFontSizeMultiplier(view: PCSelectionMenuView, value: Double) {
    view.applyMaxFontSizeMultiplier(value.toFloat())
  }

  /**
   * Embedded, testID goes on the field, which carries the label and takes the
   * touches, as its view tag and resource-id; the headless menu keeps it on
   * its own view (see PCSelectionMenuView.applyFieldAccessibility).
   */
  override fun setTestId(view: PCSelectionMenuView, testId: String?) {
    view.applyTestID(testId ?: "")
  }

  override fun setIos(view: PCSelectionMenuView, value: ReadableMap?) {
    // Android ignores iOS config
  }

  // --- Events ---
  private class SelectEvent(
    surfaceId: Int,
    private val index: Int,
    private val label: String,
    private val data: String
  ) : Event<SelectEvent>(surfaceId) {
    override fun getEventName(): String = "topSelect"
    override fun dispatch(rctEventEmitter: RCTEventEmitter) {
      val payload = com.facebook.react.bridge.Arguments.createMap().apply {
        putInt("index", index)
        putString("label", label)
        putString("data", data)
      }
      rctEventEmitter.receiveEvent(viewTag, eventName, payload)
    }
  }

  private class RequestCloseEvent(surfaceId: Int) : Event<RequestCloseEvent>(surfaceId) {
    override fun getEventName(): String = "topRequestClose"
    override fun dispatch(rctEventEmitter: RCTEventEmitter) {
      rctEventEmitter.receiveEvent(viewTag, eventName, com.facebook.react.bridge.Arguments.createMap())
    }
  }
}
