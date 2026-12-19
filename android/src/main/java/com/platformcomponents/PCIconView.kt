package com.platformcomponents

import android.content.Context
import android.content.res.ColorStateList
import android.graphics.Canvas
import android.graphics.drawable.BitmapDrawable
import android.graphics.drawable.Drawable
import android.util.TypedValue
import android.view.View
import androidx.core.content.ContextCompat
import com.facebook.react.views.imagehelper.ResourceDrawableIdHelper
import kotlin.math.min
import kotlin.math.roundToInt

/**
 * A decorative icon sized like the text next to it: GlassDisclosure's pill
 * indicator. React Native lays the view out at [size] times the font scale;
 * the icon is drawn at [size] in sp, as React Native sizes text, so on
 * Android 14+, whose large text sizes scale non-linearly, it stays in
 * proportion with the text, centered in the view.
 */
class PCIconView(context: Context) : View(context) {
  // Properties first: the setters below read them
  private var icon = PCButtonSupport.NO_ICON
  private var iconGeneration = 0
  private var drawable: Drawable? = null

  /** Material's expand-more chevron instead of [icon]. */
  var disclosure = false
    set(value) {
      if (field == value) return
      field = value
      loadImage()
    }

  /** Tint of drawables and template images; null keeps their colors. */
  var color: Int? = null
    set(value) {
      if (field == value) return
      field = value
      applyTint()
      invalidate()
    }

  /** The unscaled size, in dp, the view was laid out for. */
  var size = 20f
    set(value) {
      if (field == value) return
      field = value
      invalidate()
    }

  /** Largest text scale, as on Text; below 1 = no cap. */
  var maxFontSizeMultiplier = 0f
    set(value) {
      if (field == value) return
      field = value
      invalidate()
    }

  init {
    isClickable = false
    isFocusable = false
    importantForAccessibility = IMPORTANT_FOR_ACCESSIBILITY_NO
  }

  fun applyIcon(value: PCButtonSupport.Icon) {
    if (icon == value) return
    icon = value
    loadImage()
  }

  private fun loadImage() {
    iconGeneration += 1
    val generation = iconGeneration
    if (disclosure) {
      show(ContextCompat.getDrawable(context, R.drawable.pc_ic_expand_more))
      return
    }
    when (icon.type) {
      "drawable" -> show(ResourceDrawableIdHelper.instance.getResourceDrawable(context, icon.name))
      "image" -> {
        val uri = icon.uri
        if (!uri.contains(':')) {
          // Release builds ship local assets as drawable resources
          show(ResourceDrawableIdHelper.instance.getResourceDrawable(context, uri))
        } else {
          show(null)
          PCImageLoader.load(context, uri, icon.scale, icon.request) { bitmap ->
            if (bitmap == null || generation != iconGeneration) return@load
            show(BitmapDrawable(resources, bitmap))
          }
        }
      }
      else -> show(null)
    }
  }

  private fun show(next: Drawable?) {
    drawable = next?.mutate()
    applyTint()
    invalidate()
  }

  private fun applyTint() {
    val tint = color?.takeIf { disclosure || icon.tinted }
    drawable?.setTintList(tint?.let { ColorStateList.valueOf(it) })
  }

  override fun onDraw(canvas: Canvas) {
    super.onDraw(canvas)
    val d = drawable ?: return
    if (width <= 0 || height <= 0) return
    // The icon's box: [size] in sp, as React Native sizes text, capped at
    // maxFontSizeMultiplier, and never past the view
    val metrics = resources.displayMetrics
    var box = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_SP, size, metrics)
    if (maxFontSizeMultiplier >= 1f) {
      box = min(box, size * metrics.density * maxFontSizeMultiplier)
    }
    box = min(box, min(width, height).toFloat())
    // Fit the drawable's aspect ratio into the box, centered
    val intrinsicWidth = d.intrinsicWidth.takeIf { it > 0 }?.toFloat() ?: box
    val intrinsicHeight = d.intrinsicHeight.takeIf { it > 0 }?.toFloat() ?: box
    val fit = min(box / intrinsicWidth, box / intrinsicHeight)
    val w = intrinsicWidth * fit
    val h = intrinsicHeight * fit
    val left = ((width - w) / 2f).roundToInt()
    val top = ((height - h) / 2f).roundToInt()
    d.setBounds(left, top, left + w.roundToInt(), top + h.roundToInt())
    d.draw(canvas)
  }
}
