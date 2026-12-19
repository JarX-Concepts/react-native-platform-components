package com.platformcomponents

import com.facebook.react.bridge.ReadableMap
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.ViewManagerDelegate
import com.facebook.react.viewmanagers.PCIconManagerDelegate
import com.facebook.react.viewmanagers.PCIconManagerInterface

/** Android ViewManager for the decorative icon of GlassDisclosure's pill. */
class PCIconViewManager :
  SimpleViewManager<PCIconView>(),
  PCIconManagerInterface<PCIconView> {

  private val delegate: ViewManagerDelegate<PCIconView> = PCIconManagerDelegate(this)

  override fun getName(): String = "PCIcon"

  override fun getDelegate(): ViewManagerDelegate<PCIconView> = delegate

  override fun createViewInstance(reactContext: ThemedReactContext): PCIconView =
    PCIconView(reactContext)

  override fun setIcon(view: PCIconView, value: ReadableMap?) {
    view.applyIcon(PCButtonSupport.parseIcon(value))
  }

  override fun setDisclosure(view: PCIconView, value: Boolean) {
    view.disclosure = value
  }

  // Colors arrive already processed by React Native (ARGB ints)
  override fun setColor(view: PCIconView, value: Int?) {
    view.color = value
  }

  override fun setSize(view: PCIconView, value: Double) {
    view.size = value.toFloat()
  }

  override fun setMaxFontSizeMultiplier(view: PCIconView, value: Double) {
    view.maxFontSizeMultiplier = value.toFloat()
  }
}
