package com.platformcomponents

import android.content.res.AssetManager
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.BitmapDrawable
import android.os.Build
import android.util.TypedValue
import android.widget.TextView
import com.facebook.react.bridge.ReadableMap
import com.facebook.react.views.imagehelper.ResourceDrawableIdHelper
import com.facebook.react.views.text.ReactTypefaceUtils
import com.google.android.material.button.MaterialButton

/** Icon, font and color handling shared by Button and ButtonGroup. */
object PCButtonSupport {
  data class Icon(
    /** "", "sfSymbol" (ignored on Android), "drawable" or "image" */
    val type: String,
    val name: String,
    val uri: String,
    val scale: Float,
    val tinted: Boolean,
    val request: String = ""
  ) {
    val isPresent: Boolean get() = type == "drawable" || type == "image"
  }

  val NO_ICON = Icon("", "", "", 1f, true)

  fun ReadableMap.stringOr(key: String, fallback: String): String =
    if (hasKey(key) && !isNull(key)) getString(key) ?: fallback else fallback

  fun ReadableMap.doubleOr(key: String, fallback: Double): Double =
    if (hasKey(key) && !isNull(key)) getDouble(key) else fallback

  /** Reads the flat icon fields (iconType, iconName, ...) from a props map. */
  fun parseIcon(map: ReadableMap?): Icon {
    if (map == null) return NO_ICON
    val scale = map.doubleOr("iconScale", 1.0)
    return Icon(
      type = map.stringOr("iconType", ""),
      name = map.stringOr("iconName", ""),
      uri = map.stringOr("iconUri", ""),
      scale = if (scale > 0) scale.toFloat() else 1f,
      tinted = map.stringOr("iconTinted", "true") != "false",
      request = map.stringOr("iconRequest", "")
    )
  }

  /**
   * Resolves a button's icon. Drawable names and release-bundled assets (which
   * React Native ships as drawable resources) resolve synchronously; other image
   * URIs load in the background and are applied when they arrive, if
   * [isCurrent] still holds.
   */
  fun applyIcon(button: MaterialButton, icon: Icon, isCurrent: () -> Boolean, onLoaded: () -> Unit) {
    if (!icon.tinted) {
      button.iconTint = null
    }
    val context = button.context
    when (icon.type) {
      "drawable" -> {
        button.icon = ResourceDrawableIdHelper.instance.getResourceDrawable(context, icon.name)
      }
      "image" -> {
        val uri = icon.uri
        if (!uri.contains(':')) {
          button.icon = ResourceDrawableIdHelper.instance.getResourceDrawable(context, uri)
        } else {
          PCImageLoader.load(context, uri, icon.scale, icon.request) { bitmap ->
            if (bitmap == null || !isCurrent()) return@load
            button.icon = BitmapDrawable(context.resources, bitmap)
            onLoaded()
          }
        }
      }
    }
  }

  /** Applies the label font on top of the style's; empty / 0 keep the default. */
  fun applyFont(button: TextView, family: String, size: Float, weight: String, style: String) {
    if (size > 0) {
      button.setTextSize(TypedValue.COMPLEX_UNIT_SP, size)
    }
    applyTypeface(button, family, weight, style)
  }

  /**
   * Applies a label font's family, weight and style to [view] over its
   * default typeface, the one it had before the first call; all three empty
   * put the default back. See [labelTypeface] for how unset fields resolve.
   */
  fun applyTypeface(view: TextView, family: String, weight: String, style: String) {
    val saved = view.getTag(R.id.pc_default_typeface) as? Typeface
    if (family.isEmpty() && weight.isEmpty() && style.isEmpty()) {
      if (saved != null) view.typeface = saved
      return
    }
    val base = saved ?: (view.typeface ?: Typeface.DEFAULT).also {
      view.setTag(R.id.pc_default_typeface, it)
    }
    view.typeface = labelTypeface(base, family, weight, style, view.context.assets)
  }

  /**
   * A label font's family, weight and style over the label's default
   * typeface [base]. Unset fields keep the default: without a fontWeight the
   * label keeps [base]'s weight, which React Native's typeface styles would
   * drop to regular (Material's medium labels, #229), and without a
   * fontStyle its slant. A fontFamily without a fontWeight takes the
   * family's regular face, as React Native's Text does.
   */
  fun labelTypeface(base: Typeface, family: String, weight: String, style: String, assets: AssetManager): Typeface {
    val resolvedWeight = when {
      weight.isNotEmpty() -> ReactTypefaceUtils.parseFontWeight(weight)
      family.isEmpty() && Build.VERSION.SDK_INT >= Build.VERSION_CODES.P -> base.weight
      else -> ReactTypefaceUtils.parseFontWeight(null)
    }
    val resolvedStyle = when {
      style.isNotEmpty() -> ReactTypefaceUtils.parseFontStyle(style)
      family.isEmpty() && base.isItalic -> Typeface.ITALIC
      else -> ReactTypefaceUtils.parseFontStyle(null)
    }
    return ReactTypefaceUtils.applyStyles(base, resolvedStyle, resolvedWeight, family.ifEmpty { null }, assets)
  }

  /**
   * Caps the label's font scaling at [maxMultiplier] times its unscaled size,
   * as React Native's maxFontSizeMultiplier does; below 1 means no cap. Call
   * after the font size is set.
   */
  fun applyMaxFontSizeMultiplier(button: TextView, maxMultiplier: Float) {
    if (maxMultiplier < 1f) return
    val metrics = button.resources.displayMetrics
    // The sp size back from pixels; Android 14+ scales large text non-linearly
    val sp = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
      TypedValue.deriveDimension(TypedValue.COMPLEX_UNIT_SP, button.textSize, metrics)
    } else {
      button.textSize / (metrics.density * button.resources.configuration.fontScale)
    }
    val cap = sp * metrics.density * maxMultiplier
    if (button.textSize > cap) {
      button.setTextSize(TypedValue.COMPLEX_UNIT_PX, cap)
    }
  }

  /**
   * Applies the color props on top of the style's colors. Unset disabled
   * colors keep the style's; unset enabled colors keep the style's too.
   */
  fun applyColors(
    button: MaterialButton,
    container: Int?,
    foreground: Int?,
    ripple: Int?,
    stroke: Int?,
    iconTinted: Boolean,
    disabledContainer: Int? = null,
    disabledForeground: Int? = null
  ) {
    val disabledState = intArrayOf(-android.R.attr.state_enabled)
    val enabledState = intArrayOf(android.R.attr.state_enabled)
    val states = arrayOf(disabledState, intArrayOf())

    if (container != null || disabledContainer != null) {
      val theme = button.backgroundTintList
      val disabled = disabledContainer
        ?: theme?.getColorForState(disabledState, theme.defaultColor)
        ?: Color.TRANSPARENT
      val enabled = container
        ?: theme?.getColorForState(enabledState, theme.defaultColor)
        ?: Color.TRANSPARENT
      button.backgroundTintList = ColorStateList(states, intArrayOf(disabled, enabled))
    }

    if (foreground != null || disabledForeground != null) {
      val theme = button.textColors
      val disabled = disabledForeground ?: theme.getColorForState(disabledState, theme.defaultColor)
      val enabled = foreground ?: theme.getColorForState(enabledState, theme.defaultColor)
      val tint = ColorStateList(states, intArrayOf(disabled, enabled))
      button.setTextColor(tint)
      if (iconTinted) {
        button.iconTint = tint
      }
    }

    ripple?.let { button.rippleColor = ColorStateList.valueOf(it) }
    stroke?.let { button.strokeColor = ColorStateList.valueOf(it) }
  }
}
