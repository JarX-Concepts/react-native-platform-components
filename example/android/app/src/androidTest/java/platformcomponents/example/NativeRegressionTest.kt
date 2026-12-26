package platformcomponents.example

import android.content.res.Configuration
import android.graphics.Bitmap
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Rect
import android.graphics.Typeface
import android.graphics.drawable.Drawable
import android.os.Build
import android.os.SystemClock
import android.util.Base64
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.ViewConfiguration
import android.view.ViewGroup
import android.view.ViewTreeObserver
import android.view.inputmethod.EditorInfo
import android.widget.FrameLayout
import android.widget.DatePicker
import android.widget.EditText
import android.widget.ImageView
import android.widget.ListAdapter
import android.widget.ListView
import android.widget.Filterable
import android.widget.NumberPicker
import android.widget.Spinner
import android.widget.TextView
import androidx.appcompat.app.AlertDialog
import com.google.android.material.button.MaterialButton
import com.google.android.material.button.MaterialButtonToggleGroup
import com.facebook.react.bridge.ReadableNativeMap
import com.facebook.react.bridge.WritableMap
import com.facebook.react.common.mapbuffer.ReadableMapBuffer
import com.facebook.react.uimanager.StateWrapper
import com.facebook.react.views.view.ReactViewGroup
import androidx.test.espresso.Espresso.onData
import androidx.test.espresso.Espresso.onView
import androidx.test.espresso.action.ViewActions.click
import androidx.test.espresso.assertion.ViewAssertions.doesNotExist
import androidx.test.espresso.assertion.ViewAssertions.matches
import androidx.test.espresso.matcher.ViewMatchers.isAssignableFrom
import androidx.test.espresso.matcher.ViewMatchers.isCompletelyDisplayed
import androidx.test.espresso.matcher.ViewMatchers.isDescendantOfA
import androidx.test.espresso.matcher.ViewMatchers.isDisplayed
import androidx.test.espresso.matcher.ViewMatchers.withText
import androidx.test.espresso.matcher.ViewMatchers.withHint
import androidx.test.espresso.matcher.RootMatchers.isPlatformPopup
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import androidx.test.rule.ActivityTestRule
import com.google.android.material.datepicker.MaterialDatePicker
import com.google.android.material.navigation.NavigationBarView
import com.google.android.material.progressindicator.LinearProgressIndicator
import com.google.android.material.textfield.MaterialAutoCompleteTextView
import com.google.android.material.textfield.TextInputEditText
import com.google.android.material.textfield.TextInputLayout
import com.google.android.material.timepicker.MaterialTimePicker
import com.platformcomponents.PCDatePickerView
import com.platformcomponents.PCButtonGroupView
import com.platformcomponents.PCButtonView
import com.platformcomponents.PCCheckboxView
import com.platformcomponents.PCChipView
import com.platformcomponents.PCButtonSupport
import com.platformcomponents.PCContextMenuView
import com.platformcomponents.PCImageLoader
import com.platformcomponents.PCLabelStyle
import com.platformcomponents.PCNavigationBarSupport
import com.platformcomponents.PCNavigationRailView
import com.platformcomponents.PCProgressIndicatorView
import com.platformcomponents.PCRadioButtonView
import com.platformcomponents.PCRadioGroupView
import com.platformcomponents.PCSegmentedControlView
import com.platformcomponents.PCSelectionMenuView
import com.platformcomponents.PCSwitchView
import com.platformcomponents.PCTabBarView
import com.platformcomponents.PCTextFieldView
import java.io.ByteArrayOutputStream
import java.net.ServerSocket
import java.util.Collections
import org.json.JSONObject
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertSame
import org.junit.Assert.assertTrue
import org.junit.Assume.assumeTrue
import org.junit.Before
import org.junit.Rule
import org.junit.Test
import org.junit.runner.RunWith
import org.hamcrest.Matchers.allOf
import org.hamcrest.Matchers.equalTo

/** Native regressions that JS host-component mocks cannot exercise. */
@RunWith(AndroidJUnit4::class)
class NativeRegressionTest {
  @get:Rule
  val activityRule = ActivityTestRule(NativeTestActivity::class.java, false, true)

  private val instrumentation get() = InstrumentationRegistry.getInstrumentation()
  private val activity get() = activityRule.activity
  private lateinit var host: FrameLayout
  private var closed = 0

  @Before
  fun attachHost() {
    onMain {
      host = FrameLayout(activity)
      ViewCompat.setOnApplyWindowInsetsListener(host) { view, insets ->
        val bars = insets.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.displayCutout())
        view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
        insets
      }
      activity.addContentView(host, ViewGroup.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.MATCH_PARENT
      ))
      ViewCompat.requestApplyInsets(host)
    }
  }

  @After
  fun detachHost() {
    onMain { (host.parent as? ViewGroup)?.removeView(host) }
    settle()
  }

  @Test
  fun systemPickerClosesWhenVisibleBecomesFalse() {
    val picker = openPicker("system")
    val first = systemDialog(picker)
    assertTrue(first.isShowing)
    onMain { picker.applyVisible("closed") }
    settle()
    assertFalse(first.isShowing)
    assertEquals(1, closed)

    onMain { picker.applyVisible("open") }
    settle()
    val second = systemDialog(picker)
    assertTrue(second.isShowing)
    onMain { picker.applyVisible("closed") }
    settle()
    assertFalse(second.isShowing)
    assertEquals(2, closed)
  }

  @Test
  fun materialPickerClosesWhenVisibleBecomesFalse() {
    val picker = openPicker("m3")
    val dialog = materialDatePicker().dialog!!
    assertTrue(dialog.isShowing)
    onMain { picker.applyVisible("closed") }
    settle()
    assertFalse(dialog.isShowing)
    assertEquals(1, closed)
  }

  @Test
  fun detachingPickerDismissesItsDialogWithoutEmittingToAnUnmountedView() {
    val picker = openPicker("m3")
    val dialog = materialDatePicker().dialog!!
    onMain { host.removeView(picker) }
    settle()
    assertFalse(dialog.isShowing)
    assertEquals(0, closed)
  }

  @Test
  fun materialDateAndTimeStaysOpenBetweenStepsAndClosesOnce() {
    val picker = openPicker("m3", "dateAndTime")
    val datePicker = materialDatePicker("PCDatePicker_M3_DATE_THEN_TIME")
    onMain {
      datePicker.dialog!!.findViewById<View>(com.google.android.material.R.id.confirm_button).performClick()
    }
    settle()
    val timePicker = activity.supportFragmentManager
      .findFragmentByTag("PCDatePicker_M3_TIME") as? MaterialTimePicker
    assertNotNull(timePicker)
    val dialog = timePicker!!.dialog!!
    assertTrue(dialog.isShowing)
    assertEquals("Next must not emit onClosed", 0, closed)

    onMain { picker.applyVisible("closed") }
    settle()
    assertFalse(dialog.isShowing)
    assertEquals(1, closed)
  }

  @Test
  fun inlineDatePickerUsesSpinnersAndSurvivesRepeatedDateAndConstraintLayouts() {
    onMain {
      val picker = PCDatePickerView(activity)
      picker.stateWrapper = object : StateWrapper {
        override val stateDataMapBuffer: ReadableMapBuffer? = null
        override val stateData: ReadableNativeMap? = null
        override fun updateState(map: WritableMap) = Unit
        override fun destroyState() = Unit
      }
      picker.applyPresentation("inline")
      host.addView(picker)
      // Fabric first lays an intrinsic-height view out at zero height, then
      // applies the size reported through the native state wrapper.
      picker.measure(
        View.MeasureSpec.makeMeasureSpec(800, View.MeasureSpec.EXACTLY),
        View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.EXACTLY)
      )
      picker.layout(0, 0, 800, 0)
      layoutAndCheckDateWheels(picker)
      repeat(12) { month ->
        picker.applyDateMs(1_735_689_600_000L + month * 2_592_000_000L)
        picker.applyMinDateMs(1_704_067_200_000L)
        picker.applyMaxDateMs(1_767_225_600_000L)
        layoutAndCheckDateWheels(picker)
      }
    }
  }

  private fun layoutAndCheckDateWheels(picker: PCDatePickerView) {
    picker.measure(
      View.MeasureSpec.makeMeasureSpec(800, View.MeasureSpec.EXACTLY),
      View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.UNSPECIFIED)
    )
    // Yoga applies the intrinsic result as an exact outer frame.
    picker.measure(
      View.MeasureSpec.makeMeasureSpec(800, View.MeasureSpec.EXACTLY),
      View.MeasureSpec.makeMeasureSpec(picker.measuredHeight, View.MeasureSpec.EXACTLY)
    )
    picker.layout(0, 0, picker.measuredWidth, picker.measuredHeight)
    // TextView brings its single-line text into view during the pre-draw phase.
    // A software render must run that phase too, just as ViewRootImpl does.
    picker.viewTreeObserver.dispatchOnPreDraw()
    val wheels = descendants(descendant<DatePicker>(picker)).filterIsInstance<NumberPicker>().toList()
    assertEquals("Embedded date picker must have month, day and year wheels", 3, wheels.size)
    for (wheel in wheels) {
      val input = descendant<EditText>(wheel)
      val description = "Selected wheel value ${wheel.value}, text='${input.text}', bounds=${input.width}×${input.height}, textLayout=${input.layout?.width}×${input.layout?.height}, scroll=${input.scrollX},${input.scrollY}"
      assertTrue("$description must have text", input.text.isNotEmpty())
      assertEquals("$description must be visible", View.VISIBLE, input.visibility)
      assertTrue("$description must have a visible text area", input.width > 0 && input.height > 0 && input.alpha > 0)
      val bitmap = Bitmap.createBitmap(input.width, input.height, Bitmap.Config.ARGB_8888)
      try {
        val canvas = Canvas(bitmap)
        canvas.translate(-input.scrollX.toFloat(), -input.scrollY.toFloat())
        input.draw(canvas)
        val pixels = IntArray(bitmap.width * bitmap.height)
        bitmap.getPixels(pixels, 0, bitmap.width, 0, 0, bitmap.width, bitmap.height)
        assertTrue("$description must draw its selected text", pixels.any { Color.alpha(it) > 0 })
      } finally {
        bitmap.recycle()
      }
    }
  }

  @Test
  fun textFieldSubmitsFilteredTextAfterInitialValueCommandsAndRebuilds() {
    onMain {
      val field = PCTextFieldView(activity)
      host.addView(field)
      var submitted = ""
      field.onSubmit = { submitted = it }
      field.update {
        applyMaxLength(3)
        applyInitialText("abcdef")
      }
      inputIn(field).onEditorAction(EditorInfo.IME_ACTION_DONE)
      assertEquals("abc", submitted)

      field.setTextFromJS(0, "uvwxyz")
      inputIn(field).onEditorAction(EditorInfo.IME_ACTION_DONE)
      assertEquals("uvw", submitted)

      field.update {
        applyMaxLength(2)
        applyVariant("filled")
      }
      inputIn(field).onEditorAction(EditorInfo.IME_ACTION_DONE)
      assertEquals("uv", submitted)
    }
  }

  /**
   * A rebuild (a prop change, or a native theme change such as a light/dark
   * switch) replaces a view's widgets, and the view lays them out itself
   * because React Native's parents ignore requestLayout. That pass used to be
   * posted behind the frame the rebuild had already scheduled, so the frame
   * drew the new widgets unmeasured and every library widget blanked for a
   * frame on each light/dark or brand color switch.
   */
  @Test
  fun rebuiltWidgetsAreLaidOutBeforeTheNextFrameDraws() {
    lateinit var views: List<ViewGroup>
    lateinit var button: PCButtonView
    onMain {
      val parent = ReactViewGroup(activity)
      host.addView(parent, FrameLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.MATCH_PARENT
      ))
      button = PCButtonView(activity).apply { applyLabel("Save") }
      views = listOf(
        button,
        PCSwitchView(activity).apply { applyLabel("Notifications") },
        PCCheckboxView(activity).apply { applyLabel("Remember me") },
        PCChipView(activity).apply { applyLabel("Photos") },
        PCSegmentedControlView(activity).apply {
          applySegments(listOf(segment("day"), segment("week")))
          applySelectedValue("week")
        },
      )
      // Placed the way Fabric places views: measured and laid out by the
      // mounting layer, under a parent that doesn't lay out its children
      views.forEachIndexed { index, view ->
        parent.addView(view)
        val top = index * 200
        view.measure(
          View.MeasureSpec.makeMeasureSpec(800, View.MeasureSpec.EXACTLY),
          View.MeasureSpec.makeMeasureSpec(160, View.MeasureSpec.EXACTLY)
        )
        view.layout(0, top, 800, top + 160)
      }
    }
    settle()

    // A prop change that rebuilds the button
    expectLaidOutOnNextDraw(views, rebuilt = listOf(button)) { button.applyLabel("Share") }
    // A light/dark switch rebuilds every library view, then back
    expectLaidOutOnNextDraw(views, rebuilt = views) { dispatchNightMode(dark = !isNight()) }
    expectLaidOutOnNextDraw(views, rebuilt = views) { dispatchNightMode(dark = !isNight()) }
  }

  /**
   * Buttons stretched wider than their labels (#171). Reporting the natural size
   * measures the MaterialButton at its natural width, then measures it back at
   * the laid-out width. View.measure's cache answered that last measure without
   * running onMeasure, so a label kept the text layout of the natural width and
   * was drawn at the start of its button: after `loading` ended, and on later
   * size reports. Button groups restore their buttons the same way.
   */
  @Test
  fun stretchedButtonsKeepTheirLabelsCentred() {
    lateinit var button: PCButtonView
    lateinit var group: PCButtonGroupView
    onMain {
      val parent = ReactViewGroup(activity)
      host.addView(parent, FrameLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.MATCH_PARENT
      ))
      button = PCButtonView(activity).apply { applyLabel("Login") }
      button.stateWrapper = fabricState { button.reportIntrinsicSize() }
      group = PCButtonGroupView(activity).apply {
        applyItems(listOf("Day", "Week").map {
          PCButtonGroupView.Item(it, it, false, PCButtonSupport.NO_ICON, "")
        })
      }
      group.stateWrapper = fabricState { group.reportIntrinsicSize() }
      button.reportIntrinsicSize()
      group.reportIntrinsicSize()
      // Stretched to the width of a column, the way Fabric places them
      listOf(button, group).forEachIndexed { index, view ->
        parent.addView(view)
        val top = index * 200
        view.measure(
          View.MeasureSpec.makeMeasureSpec(900, View.MeasureSpec.EXACTLY),
          View.MeasureSpec.makeMeasureSpec(140, View.MeasureSpec.EXACTLY)
        )
        view.layout(0, top, 900, top + 140)
      }
    }
    settle()
    expectCentredLabels(button, "button, before loading") { button.reportIntrinsicSize() }

    // A request that takes a while
    expectCentredLabels(button, "button, while loading") { button.applyLoading(true) }
    expectCentredLabels(button, "button, after a long load") { button.applyLoading(false) }
    expectCentredLabels(button, "button, on a later size report") { button.reportIntrinsicSize() }

    // A request that ends within a frame
    expectCentredLabels(button, "button, after a short load") {
      button.applyLoading(true)
      button.post { button.applyLoading(false) }
    }

    expectCentredLabels(group, "button group, on a size report") { group.reportIntrinsicSize() }
    expectCentredLabels(group, "button group, after a rebuild") { group.applySize("medium") }
    expectCentredLabels(group, "button group, on a later size report") { group.reportIntrinsicSize() }
  }

  /**
   * The Material field's placeholder wraps only when it is too long for the
   * line it is drawn on. Above a selected value that is the floated label's
   * line, which is smaller and runs over the dropdown icon's room.
   */
  @Test
  fun selectionMenuFloatsAPlaceholderThatFitsOnOneLine() {
    lateinit var field: PCSelectionMenuView
    val width = (112 * activity.resources.displayMetrics.density).toInt()
    fun height(): Int {
      field.measure(
        View.MeasureSpec.makeMeasureSpec(width, View.MeasureSpec.EXACTLY),
        View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.UNSPECIFIED)
      )
      return field.measuredHeight
    }
    fun lines() = descendant<TextInputLayout>(field).hintMaxLines
    var short = 0
    onMain {
      field = PCSelectionMenuView(activity)
      field.applyAnchorMode("inline")
      field.applyAndroidMaterial("m3")
      field.applyOptions(listOf(PCSelectionMenuView.Option("+47", "+47")))
      field.applyPlaceholder("Code")
      field.applySelectedData("+47")
      host.addView(field, FrameLayout.LayoutParams(width, ViewGroup.LayoutParams.WRAP_CONTENT))
      short = height()

      field.applyPlaceholder("Country code")
      assertEquals("The floated placeholder's field keeps its height", short, height())
      assertEquals("The floated placeholder fits one line", 1, lines())

      field.applySelectedData("")
      assertTrue("The resting placeholder wraps", height() > short)
      assertTrue(lines() > 1)

      field.applySelectedData("+47")
      height()
    }
    settle()
    onMain {
      assertEquals("One line again after a selection", short, height())
      assertEquals(1, lines())

      field.applyPlaceholder("The country code of your phone number")
      assertTrue("A placeholder too long even when floated wraps", height() > short)
    }
  }

  /**
   * A segmented control measures its buttons at their natural width to report
   * its own, then measures them back. Like the buttons above, a label must not
   * keep the text layout of the natural width.
   */
  @Test
  fun segmentedControlKeepsItsLabelsCentred() {
    lateinit var control: PCSegmentedControlView
    onMain {
      val parent = ReactViewGroup(activity)
      host.addView(parent, FrameLayout.LayoutParams(
        ViewGroup.LayoutParams.MATCH_PARENT,
        ViewGroup.LayoutParams.MATCH_PARENT
      ))
      control = PCSegmentedControlView(activity).apply {
        applySegments(listOf("Hour by hour", "Prognosis", "Historic").map(::segment))
        applySelectedValue("Hour by hour")
      }
      control.stateWrapper = fabricState {}
      parent.addView(control)
      // Stretched to the width of a column, the way Fabric places it
      control.measure(
        View.MeasureSpec.makeMeasureSpec(1000, View.MeasureSpec.EXACTLY),
        View.MeasureSpec.makeMeasureSpec(140, View.MeasureSpec.EXACTLY)
      )
      control.layout(0, 0, 1000, 140)
    }
    settle()
    expectCentredLabels(control, "after the first layout") {}
    expectCentredLabels(control, "after a selection") { control.applySelectedValue("Historic") }
    expectCentredLabels(control, "after a rebuild") {
      control.applySegments(listOf("Day", "Month", "Year").map(::segment))
    }
  }

  /**
   * A label too long for one line wraps and the field grows, while a label
   * that fits keeps Material's one-line layout (a filled field's padding, an
   * outlined label's notch). When the label fits again, the field is
   * rebuilt: Material doesn't undo the room it made for more lines.
   */
  @Test
  fun textFieldWrapsOnlyALabelTooLongForALine() {
    lateinit var field: PCTextFieldView
    fun height(width: Int): Int {
      field.measure(
        View.MeasureSpec.makeMeasureSpec(width, View.MeasureSpec.EXACTLY),
        View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.UNSPECIFIED)
      )
      return field.measuredHeight
    }
    fun layout() = descendant<TextInputLayout>(field)
    var short = 0
    lateinit var wrappedLayout: TextInputLayout
    onMain {
      // Narrower than the host, which lays the field out at its own width
      field = PCTextFieldView(activity).update { applyLabel("Quantity") }
      host.addView(field, FrameLayout.LayoutParams(600, ViewGroup.LayoutParams.WRAP_CONTENT))
      short = height(600)
      assertEquals("A label that fits keeps one line", 1, layout().hintMaxLines)

      field.update { applyLabel("Quantity (number of shares, units, or other measures)") }
      val wrapped = height(600)
      wrappedLayout = layout()
      assertTrue("A long label wraps", wrappedLayout.hintMaxLines > 1)
      assertTrue("The field grows for it: $wrapped, $short", wrapped > short)
      // Measured again as it is: the same height
      assertEquals(wrapped, height(600))

      field.update { applyLabel("Quantity") }
      height(600)
    }
    settle()
    onMain {
      assertTrue("Fresh widgets for a label that fits", layout() !== wrappedLayout)
      assertEquals(1, layout().hintMaxLines)
      assertEquals(short, height(600))
    }
  }

  /**
   * A state wrapper like Fabric's: each reported size comes back through the
   * manager's updateState, which reports again.
   */
  private fun fabricState(report: () -> Unit) = object : StateWrapper {
    override val stateDataMapBuffer: ReadableMapBuffer? = null
    override val stateData: ReadableNativeMap? = null
    override fun updateState(map: WritableMap) {
      host.post(report)
    }
    override fun destroyState() = Unit
  }

  /**
   * Runs [change], then checks at the next two drawn frames, and once things
   * settle, that the label of every button in [view] (that shows one) is
   * centred in its button.
   */
  private fun expectCentredLabels(view: ViewGroup, step: String, change: () -> Unit) {
    val drawn = CountDownLatch(2)
    val offCentre = Collections.synchronizedList(mutableListOf<String>())
    fun check(frame: String) {
      descendants(view).filterIsInstance<MaterialButton>().forEach { b ->
        // No text layout yet: the draw builds one at the drawn width
        val layout = b.layout ?: return@forEach
        if (b.text.isEmpty()) return@forEach
        val textCentre = b.compoundPaddingLeft + (layout.getLineLeft(0) + layout.getLineRight(0)) / 2
        val buttonCentre = (b.compoundPaddingLeft + b.width - b.compoundPaddingRight) / 2f
        if (kotlin.math.abs(textCentre - buttonCentre) > 2) {
          offCentre += "$step, $frame: \"${b.text}\" centred at x=$textCentre " +
            "in a ${b.width} px button (centre $buttonCentre)"
        }
      }
    }
    onMain {
      change()
      val observer = host.viewTreeObserver
      observer.addOnDrawListener(object : ViewTreeObserver.OnDrawListener {
        override fun onDraw() {
          if (drawn.count == 0L) return
          check("frame ${3 - drawn.count}")
          drawn.countDown()
          // Draw listeners can't be removed while they're dispatched
          if (drawn.count == 0L) host.post { observer.removeOnDrawListener(this) }
          else host.post { host.invalidate() }
        }
      })
      host.invalidate()
    }
    assertTrue("No frames were drawn after the change ($step)", drawn.await(5, TimeUnit.SECONDS))
    settle()
    onMain { check("settled") }
    assertEquals("Label off centre", emptyList<String>(), offCentre.toList())
  }

  private var dispatchedNight: Boolean? = null

  private fun isNight(): Boolean = dispatchedNight
    ?: ((activity.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) ==
      Configuration.UI_MODE_NIGHT_YES)

  /**
   * What the activity's configuration listeners get when `Appearance.setColorScheme`
   * switches AppCompat's night mode in an activity that handles uiMode changes.
   */
  private fun dispatchNightMode(dark: Boolean) {
    dispatchedNight = dark
    val config = Configuration(activity.resources.configuration)
    val night = if (dark) Configuration.UI_MODE_NIGHT_YES else Configuration.UI_MODE_NIGHT_NO
    config.uiMode = night or (config.uiMode and Configuration.UI_MODE_NIGHT_MASK.inv())
    activity.onConfigurationChanged(config)
  }

  /**
   * Runs [change], which replaces the widgets of the [rebuilt] views, then checks
   * that the next frame draws every view laid out.
   */
  private fun expectLaidOutOnNextDraw(
    views: List<ViewGroup>,
    rebuilt: List<ViewGroup>,
    change: () -> Unit
  ) {
    val drawn = CountDownLatch(1)
    val unlaid = mutableListOf<String>()
    onMain {
      val before = rebuilt.map { it.getChildAt(0) }
      change()
      rebuilt.zip(before).forEach { (view, old) ->
        assertFalse("${view.javaClass.simpleName} wasn't rebuilt", view.getChildAt(0) === old)
      }
      val observer = host.viewTreeObserver
      observer.addOnDrawListener(object : ViewTreeObserver.OnDrawListener {
        override fun onDraw() {
          if (drawn.count == 0L) return
          views.forEach { view ->
            descendants(view)
              .filter { it.visibility != View.GONE && it.isLayoutRequested }
              .forEach { unlaid += "${view.javaClass.simpleName} > ${it.javaClass.simpleName}" }
          }
          drawn.countDown()
          // Draw listeners can't be removed while they're dispatched
          host.post { observer.removeOnDrawListener(this) }
        }
      })
    }
    assertTrue("No frame was drawn after the change", drawn.await(5, TimeUnit.SECONDS))
    assertEquals("Drawn before being laid out", emptyList<String>(), unlaid)
    settle()
  }

  /** `android.stopIndicator` false takes Material's stop indicator off every segment (#172). */
  @Test
  fun linearProgressStopIndicatorCanBeTurnedOff() {
    onMain {
      val view = PCProgressIndicatorView(activity).apply {
        progress = 0.3
        segments = 3
        commit()
      }
      host.addView(view)
      fun bars() = descendants(view).filterIsInstance<LinearProgressIndicator>().toList()
      val materialSize = bars().first().trackStopIndicatorSize
      assertTrue("Material's bars have a stop indicator", materialSize > 0)

      view.stopIndicator = false
      view.commit()
      assertEquals(3, bars().size)
      bars().forEach { assertEquals(0, it.trackStopIndicatorSize) }
      // The bars still show the progress: 0.3 of 3 segments
      assertEquals(listOf(900, 0, 0), bars().map { it.progress })

      view.stopIndicator = true
      view.commit()
      bars().forEach { assertEquals(materialSize, it.trackStopIndicatorSize) }
    }
  }

  @Test
  fun segmentedControlRestoresASelectionTheParentRejects() {
    lateinit var field: PCSegmentedControlView
    var reported = ""
    onMain {
      field = PCSegmentedControlView(activity)
      field.applySegments(listOf(segment("A"), segment("B")))
      field.applySelectedValue("A")
      field.onSelect = { _, value -> reported = value }
      host.addView(field)
      val group = field.getChildAt(0) as MaterialButtonToggleGroup
      (group.getChildAt(1) as MaterialButton).performClick()
    }
    settle()
    onMain {
      val group = field.getChildAt(0) as MaterialButtonToggleGroup
      assertEquals("B", reported)
      assertTrue((group.getChildAt(0) as MaterialButton).isChecked)
      assertFalse((group.getChildAt(1) as MaterialButton).isChecked)
    }
  }

  @Test
  fun buttonGroupRestoresRejectedSelectionAndAllowsControlledEmptySelection() {
    lateinit var field: PCButtonGroupView
    var reported: List<String> = emptyList()
    onMain {
      field = PCButtonGroupView(activity)
      field.applySelection("single")
      field.applySelectionRequired(true)
      field.applyItems(listOf("A", "B").map {
        PCButtonGroupView.Item(it, it, false, PCButtonSupport.NO_ICON, "")
      })
      field.applySelectedValues(listOf("A"))
      field.onSelectionChange = { reported = it }
      host.addView(field)
      val group = field.getChildAt(0) as MaterialButtonToggleGroup
      (group.getChildAt(1) as MaterialButton).performClick()
    }
    settle()
    onMain {
      val group = field.getChildAt(0) as MaterialButtonToggleGroup
      assertEquals(listOf("B"), reported)
      assertTrue((group.getChildAt(0) as MaterialButton).isChecked)
      assertFalse((group.getChildAt(1) as MaterialButton).isChecked)
      field.applySelectedValues(emptyList())
      assertTrue(group.checkedButtonIds.isEmpty())
    }
  }

  @Test
  fun selectionMenuRestoresRejectedSystemSelection() {
    lateinit var field: PCSelectionMenuView
    var reported = ""
    onMain {
      field = PCSelectionMenuView(activity)
      field.applyAnchorMode("inline")
      field.applyOptions(listOf(PCSelectionMenuView.Option("A", "A"), PCSelectionMenuView.Option("B", "B")))
      field.applySelectedData("A")
      field.onSelect = { _, _, data -> reported = data }
      host.addView(field)
    }
    settle()
    onMain { descendant<Spinner>(field).setSelection(1) }
    settle()
    onMain {
      assertEquals("B", reported)
      assertEquals(0, descendant<Spinner>(field).selectedItemPosition)
    }
  }

  @Test
  fun systemSelectionMenuShowsPlaceholderAndCanSelectTheFirstOption() {
    lateinit var field: PCSelectionMenuView
    val reported = mutableListOf<Pair<Int, String>>()
    onMain {
      field = PCSelectionMenuView(activity)
      field.applyAnchorMode("inline")
      field.applyOptions(listOf(PCSelectionMenuView.Option("A", "A"), PCSelectionMenuView.Option("B", "B")))
      field.applyPlaceholder("Choose an option")
      field.applySelectedData(null)
      field.onSelect = { index, _, data ->
        reported.add(index to data)
        field.applySelectedData(data)
      }
      host.addView(field)
    }
    settle()
    onMain {
      val spinner = descendant<Spinner>(field)
      val label = spinner.adapter.getView(spinner.selectedItemPosition, null, spinner) as TextView
      assertEquals("", label.text.toString())
      assertEquals("Choose an option", label.hint.toString())
      assertTrue("Initial null selection must not emit an option", reported.isEmpty())
      assertFalse((spinner.adapter as ListAdapter).isEnabled(0))
      assertEquals("Choose an option", (spinner.adapter.getDropDownView(0, null, spinner) as TextView).text.toString())
    }
    onView(withHint("Choose an option")).perform(click())
    onData(equalTo("A")).inRoot(isPlatformPopup()).perform(click())
    waitForMainCondition("Choosing the first option must report its public index and data") {
      reported == listOf(0 to "A")
    }
    waitForViewToDisappear("B")
    settle()
    onMain {
      assertEquals(listOf(0 to "A"), reported)
      val spinner = descendant<Spinner>(field)
      assertEquals("A selected menu must contain only its real options", 2, spinner.adapter.count)
      assertEquals("A", (spinner.adapter.getView(spinner.selectedItemPosition, null, spinner) as TextView).text.toString())
    }
    onView(withText("A")).perform(click())
    // Re-selecting the current value also dismisses the native popup, without
    // a second event or accidentally hitting the label underneath it.
    onData(equalTo("A")).inRoot(isPlatformPopup()).perform(click())
    waitForViewToDisappear("B")
    onMain {
      field.applySelectedData(null)
      field.applyPlaceholder("Choose again")
    }
    settle()
    onMain {
      val spinner = descendant<Spinner>(field)
      assertEquals(0, spinner.selectedItemPosition)
      assertEquals("Choose again", (spinner.adapter.getView(0, null, spinner) as TextView).hint.toString())
      assertEquals("Resetting to null must not emit a selection", listOf(0 to "A"), reported)
      field.applyOptions(emptyList())
    }
    settle()
    onMain {
      val spinner = descendant<Spinner>(field)
      assertEquals("Choose again", (spinner.adapter.getView(0, null, spinner) as TextView).hint.toString())
      assertEquals(listOf(0 to "A"), reported)
    }
  }

  @Test
  fun contextMenuLongPressCancelsChildUsingOriginalTouchAndUptime() {
    val cancelled = CountDownLatch(1)
    var cancelEvent: MotionEvent? = null
    val downTime = SystemClock.uptimeMillis()
    onMain {
      val menu = PCContextMenuView(activity)
      val child = View(activity).apply {
        setOnTouchListener { _, event ->
          if (event.action == MotionEvent.ACTION_CANCEL) {
            cancelEvent = MotionEvent.obtain(event)
            cancelled.countDown()
          }
          true
        }
      }
      menu.addView(child)
      host.addView(menu)
      menu.layout(0, 0, 100, 100)
      child.layout(0, 0, 100, 100)
      val down = MotionEvent.obtain(downTime, downTime, MotionEvent.ACTION_DOWN, 12f, 18f, 0)
      menu.dispatchTouchEvent(down)
      // The dispatcher owns and recycles the event after returning. Mutating
      // it here makes any delayed read of that caller-owned object observable.
      down.setLocation(80f, 90f)
      down.recycle()
    }
    assertTrue("Long press must cancel the child's touch", cancelled.await(ViewConfiguration.getLongPressTimeout().toLong() + 2000, TimeUnit.MILLISECONDS))
    val event = cancelEvent!!
    try {
      assertEquals(downTime, event.downTime)
      assertEquals(12f, event.x, 0f)
      assertEquals(18f, event.y, 0f)
      assertTrue("MotionEvent timestamps use uptime", event.eventTime in downTime..SystemClock.uptimeMillis())
    } finally {
      event.recycle()
    }
  }

  /**
   * The line below a Material text field. `error` with nothing to show only
   * changes the field's colors (#174): Material's error state needs a
   * non-empty error, and the placeholder for it used to add a blank line. A
   * reserved line (#175) keeps the field's height whether it shows a message
   * or not, reads blank while empty, and only the view that shows the line
   * carries its testID.
   */
  @Test
  fun textFieldSupportingLineKeepsTheHeightItShould() {
    onMain {
      val field = PCTextFieldView(activity).update { applyLabel("Email") }
      host.addView(field)
      val til = descendant<TextInputLayout>(field)
      fun height(): Int {
        field.measure(
          View.MeasureSpec.makeMeasureSpec(900, View.MeasureSpec.EXACTLY),
          View.MeasureSpec.makeMeasureSpec(0, View.MeasureSpec.UNSPECIFIED)
        )
        return field.measuredHeight
      }
      fun line(): List<String> = descendants(field)
        .filter { it.tag == "email.error" }
        .map { (it as TextView).text.toString() }
        .toList()
      val plain = height()

      field.applySupportingTextTestID("email.error")
      field.applyError("error", "")
      assertTrue("In the error state", til.isErrorEnabled && !til.error.isNullOrEmpty())
      assertEquals("An error with nothing to show adds no line", plain, height())

      field.applyError("error", "Too short")
      val withLine = height()
      assertTrue("A message adds a line", withLine > plain)
      assertEquals(listOf("Too short"), line())

      field.applyError("none", "")
      assertEquals(plain, height())
      assertEquals(emptyList<String>(), line())

      field.applyReserveSupportingText(true)
      assertEquals("A reserved line is there while empty", withLine, height())
      assertEquals(listOf(""), line())
      field.applyError("error", "")
      assertEquals(withLine, height())
      assertEquals(listOf(""), line())
      field.applyError("error", "Too short")
      assertEquals(withLine, height())
      assertEquals(listOf("Too short"), line())
      field.applyError("none", "")
      field.applySupportingText("Work address")
      assertEquals(withLine, height())
      assertEquals(listOf("Work address"), line())

      // Back to an unreserved, blank error: no line again
      field.applySupportingText("")
      field.applyReserveSupportingText(false)
      field.applyError("error", "")
      assertEquals(plain, height())
      // The counter keeps the line
      field.applyCharacterCount(true)
      assertTrue(height() > plain)
    }
  }

  @Test
  fun textFieldLoadsBothAccessoryImagesAfterARebuild() {
    val leading = imageIcon(Color.MAGENTA, preload = false)
    val trailing = imageIcon(Color.CYAN, preload = false)
    lateinit var field: PCTextFieldView
    onMain {
      field = PCTextFieldView(activity).update {
        applyLeadingIcon(leading)
        applyTrailingIcon(trailing)
      }
      host.addView(field)
      field.update { applyVariant("filled") }
    }
    fun startIcon() = field.findViewById<ImageView>(com.google.android.material.R.id.text_input_start_icon)?.drawable
    fun endIcon() = field.findViewById<ImageView>(com.google.android.material.R.id.text_input_end_icon)?.drawable
    waitForMainCondition("Both accessory images must load after rebuilding the field") {
      startIcon() != null && endIcon() != null
    }
    onMain {
      assertDrawableColor(startIcon(), Color.MAGENTA)
      assertDrawableColor(endIcon(), Color.CYAN)
    }

    // A new icon in the transaction that rebuilds the field, after the prop
    // that rebuilds it: the fresh widgets load it
    val replacement = imageIcon(Color.YELLOW, preload = false)
    onMain {
      field.update {
        applyVariant("outlined")
        applyLeadingIcon(replacement)
      }
    }
    waitForMainCondition("The new leading image must load with the rebuilt field") {
      startIcon()?.let { drawableColor(it) == Color.YELLOW } == true && endIcon() != null
    }
    onMain { assertDrawableColor(endIcon(), Color.CYAN) }
  }

  @Test
  fun textFieldKeepsMixedIconColorsAndRestoresTintAfterPropUpdates() {
    val leading = imageIcon(Color.RED)
    val trailing = imageIcon(Color.GREEN)
    onMain {
      for (material in listOf("system", "m3")) {
        val field = PCTextFieldView(activity).update {
          applyMaterial(material)
          applyLeadingIcon(leading.copy(tinted = true))
          applyTrailingIcon(trailing)
          applyInitialText("Keep this selection")
        }
        host.addView(field)
        val originalInput = inputIn(field)
        originalInput.requestFocus()
        originalInput.setSelection(2, 7)
        fun icon(start: Boolean): Drawable? =
          if (material == "system") inputIn(field).compoundDrawablesRelative[if (start) 0 else 2]
          else field.findViewById<ImageView>(
            if (start) com.google.android.material.R.id.text_input_start_icon
            else com.google.android.material.R.id.text_input_end_icon
          ).drawable

        val originalTint = drawableColor(icon(true))
        assertTrue("$material leading icon must use its template tint", originalTint != Color.RED)
        assertDrawableColor(icon(false), Color.GREEN)
        field.applyLeadingIcon(leading)
        assertDrawableColor(icon(true), Color.RED)
        field.applyTrailingIcon(trailing.copy(tinted = true))
        assertDrawableColor(icon(true), Color.RED)
        assertTrue("$material trailing icon must restore its template tint", drawableColor(icon(false)) != Color.GREEN)
        field.applyLeadingIcon(leading.copy(tinted = true))
        assertDrawableColor(icon(true), originalTint)
        field.applyTrailingIcon(trailing)
        assertDrawableColor(icon(false), Color.GREEN)
        assertDrawableColor(icon(true), originalTint)
        assertSame("Icon updates must preserve the active input", originalInput, inputIn(field))
        assertTrue(originalInput.hasFocus())
        assertEquals(2, originalInput.selectionStart)
        assertEquals(7, originalInput.selectionEnd)
      }
    }
  }

  @Test
  fun selectionMenuRestoresRejectedMaterialSelection() {
    lateinit var field: PCSelectionMenuView
    var reported = ""
    onMain {
      field = PCSelectionMenuView(activity)
      field.applyAnchorMode("inline")
      field.applyAndroidMaterial("m3")
      field.applyOptions(listOf(PCSelectionMenuView.Option("A", "A"), PCSelectionMenuView.Option("B", "B")))
      field.applySelectedData("A")
      field.onSelect = { _, _, data -> reported = data }
      host.addView(field)
    }
    settle()
    onMain {
      val input = descendant<MaterialAutoCompleteTextView>(field)
      // AutoCompleteTextView fills the label before notifying its listener.
      input.setText("B", false)
      input.onItemClickListener!!.onItemClick(null, null, 1, 1L)
    }
    settle()
    onMain {
      assertEquals("B", reported)
      assertEquals("A", descendant<MaterialAutoCompleteTextView>(field).text.toString())
    }
  }

  // The Material dropdown's list is a modal popup: a focusable window, which
  // Espresso's default root matcher searches (#233). Back closes it.
  @Test
  fun materialSelectionMenuListIsModal() {
    lateinit var field: PCSelectionMenuView
    val reported = mutableListOf<String>()
    onMain {
      field = PCSelectionMenuView(activity)
      field.applyAnchorMode("inline")
      field.applyAndroidMaterial("m3")
      field.applyOptions(listOf(PCSelectionMenuView.Option("Alpha", "a"), PCSelectionMenuView.Option("Beta", "b")))
      field.applySelectedData("a")
      field.onSelect = { _, _, data -> reported.add(data) }
      host.addView(field)
    }
    settle()
    onMain { descendant<MaterialAutoCompleteTextView>(field).showDropDown() }
    settle()
    onView(withText("Beta")).perform(click())
    settle()
    onMain {
      assertEquals(listOf("b"), reported)
      assertFalse(descendant<MaterialAutoCompleteTextView>(field).isPopupShowing)
    }
    onMain { descendant<MaterialAutoCompleteTextView>(field).showDropDown() }
    settle()
    onView(withText("Beta")).check(matches(isDisplayed()))
    androidx.test.espresso.Espresso.pressBack()
    settle()
    onMain {
      assertFalse(descendant<MaterialAutoCompleteTextView>(field).isPopupShowing)
      assertEquals(listOf("b"), reported)
    }
  }

  // A long Material list opens below its field, or above the field and its
  // floating label when there's no room below: never over the field, and at
  // the selected option (#257). The modal list used to be sized to the
  // bottom of the display and moved over the field to fit.
  @Test
  fun materialSelectionMenuLongListStaysBesideItsField() {
    for (gravity in listOf(Gravity.TOP, Gravity.BOTTOM)) {
      lateinit var field: PCSelectionMenuView
      onMain {
        host.removeAllViews()
        field = PCSelectionMenuView(activity)
        field.applyAnchorMode("inline")
        field.applyAndroidMaterial("m3")
        field.applyLabel("Long list")
        field.applyOptions((1..50).map { PCSelectionMenuView.Option("Option $it", "o$it") })
        field.applySelectedData("o46")
        host.addView(field, FrameLayout.LayoutParams(
          ViewGroup.LayoutParams.MATCH_PARENT,
          ViewGroup.LayoutParams.WRAP_CONTENT,
          gravity
        ))
      }
      settle()
      onMain { descendant<MaterialAutoCompleteTextView>(field).showDropDown() }
      settle()
      val fieldRect = Rect()
      val popupRect = Rect()
      onMain { onScreen(descendant<TextInputLayout>(field), fieldRect) }
      onView(isAssignableFrom(ListView::class.java)).check { view, _ -> onScreen(view.rootView, popupRect) }
      val where = if (gravity == Gravity.TOP) "top" else "bottom"
      assertFalse(
        "The list of the $where field ($popupRect) covers the field ($fieldRect)",
        Rect.intersects(popupRect, fieldRect)
      )
      if (gravity == Gravity.TOP) {
        assertTrue("The list ($popupRect) is below the field ($fieldRect)", popupRect.top >= fieldRect.bottom)
      } else {
        assertTrue("The list ($popupRect) is above the field ($fieldRect)", popupRect.bottom <= fieldRect.top)
      }
      onView(allOf(withText("Option 46"), isDescendantOfA(isAssignableFrom(ListView::class.java))))
        .check(matches(isCompletelyDisplayed()))
      onMain { descendant<MaterialAutoCompleteTextView>(field).dismissDropDown() }
      settle()
    }
  }

  @Test
  fun disabledSystemOptionsRemainVisibleAndCannotChangeSelection() {
    lateinit var field: PCSelectionMenuView
    val reported = mutableListOf<Int>()
    val options = listOf(
      PCSelectionMenuView.Option("First available", "a"),
      PCSelectionMenuView.Option("Unavailable", "b", disabled = true),
      PCSelectionMenuView.Option("Last available", "c")
    )
    onMain {
      field = PCSelectionMenuView(activity)
      field.applyAnchorMode("inline")
      field.applyOptions(options)
      field.applySelectedData("a")
      field.onSelect = { index, _, _ -> reported.add(index) }
      host.addView(field)
    }
    settle()
    onMain {
      val spinner = descendant<Spinner>(field)
      val adapter = spinner.adapter as ListAdapter
      assertEquals(3, adapter.count)
      assertFalse(adapter.areAllItemsEnabled())
      assertFalse(adapter.isEnabled(1))
      assertTrue(adapter.isEnabled(2))
      val disabledRow = spinner.adapter.getDropDownView(1, null, spinner)
      assertFalse(disabledRow.isEnabled)
      assertTrue(spinner.adapter.getDropDownView(2, disabledRow, spinner).isEnabled)
      spinner.setSelection(1)
    }
    settle()
    onMain {
      assertTrue(reported.isEmpty())
      assertEquals(0, descendant<Spinner>(field).selectedItemPosition)
      field.applyOptions(options.map { it.copy(disabled = false) })
    }
    settle()
    onMain { descendant<Spinner>(field).setSelection(1) }
    settle()
    onMain { assertEquals(listOf(1), reported) }
    // A controlled parent rejected the first pick. A later pick of that same
    // option must be reported again, once the duplicate-callback guard resets.
    onMain { descendant<Spinner>(field).setSelection(1) }
    settle()
    onMain { assertEquals(listOf(1, 1), reported) }
  }

  @Test
  fun disabledModalOptionsIgnoreTouchesAndCanBeEnabledAgain() {
    lateinit var field: PCSelectionMenuView
    val reported = mutableListOf<Int>()
    val options = listOf(
      PCSelectionMenuView.Option("Modal available", "a"),
      PCSelectionMenuView.Option("Modal unavailable", "b", disabled = true)
    )
    onMain {
      field = PCSelectionMenuView(activity)
      field.applyAnchorMode("headless")
      field.applyOptions(options)
      field.applySelectedData("a")
      field.onSelect = { index, _, _ -> reported.add(index) }
      host.addView(field, FrameLayout.LayoutParams(500, 100))
      field.applyVisible("open")
    }
    settle()
    onView(withText("Modal unavailable")).check { title, error ->
      if (error != null) throw error
      // PopupMenu disables its action row; its nested title keeps its own
      // enabled flag, so checking the title alone does not test the action.
      val row = generateSequence(title.parent as? View) { it.parent as? View }
        .first { it.javaClass.name == "androidx.appcompat.view.menu.ListMenuItemView" }
      assertFalse(row.isEnabled)
    }
    onView(withText("Modal unavailable")).perform(click())
    settle()
    onMain { assertTrue(reported.isEmpty()) }
    onView(withText("Modal available")).check(matches(isDisplayed()))
    onView(withText("Modal available")).perform(click())
    settle()
    onMain {
      assertEquals(listOf(0), reported)
      field.applyVisible("closed")
      field.applyOptions(options.map { it.copy(disabled = false) })
      field.applyVisible("open")
    }
    settle()
    onView(withText("Modal unavailable")).perform(click())
    settle()
    onMain {
      assertEquals(listOf(0, 1), reported)
      field.applyVisible("closed")
    }
  }

  @Test
  fun filteredMaterialOptionsKeepTheirDisabledStateAndPublicIndexes() {
    lateinit var field: PCSelectionMenuView
    val reported = mutableListOf<Int>()
    onMain {
      field = PCSelectionMenuView(activity)
      field.applyAnchorMode("inline")
      field.applyAndroidMaterial("m3")
      field.applyAndroidSearchable(true)
      field.applyOptions(listOf(
        PCSelectionMenuView.Option("Alpha", "a"),
        PCSelectionMenuView.Option("Beta unavailable", "b", disabled = true),
        PCSelectionMenuView.Option("Beta available", "c")
      ))
      field.applySelectedData("a")
      field.onSelect = { index, _, _ -> reported.add(index) }
      host.addView(field)
    }
    settle()
    val filtered = CountDownLatch(1)
    onMain {
      val input = descendant<MaterialAutoCompleteTextView>(field)
      (input.adapter as Filterable).filter.filter("Beta") { filtered.countDown() }
    }
    assertTrue(filtered.await(5, TimeUnit.SECONDS))
    onMain {
      val input = descendant<MaterialAutoCompleteTextView>(field)
      assertEquals(2, input.adapter.count)
      assertFalse(input.adapter.isEnabled(0))
      assertTrue(input.adapter.isEnabled(1))
      input.onItemClickListener!!.onItemClick(null, null, 0, 0L)
      assertTrue(reported.isEmpty())
      // Both calls happen before the posted controlled-selection restoration.
      input.onItemClickListener!!.onItemClick(null, null, 1, 1L)
      assertEquals(listOf(2), reported)
    }
    settle()
    onMain { assertEquals("Alpha", descendant<MaterialAutoCompleteTextView>(field).text.toString()) }
  }

  @Test
  fun authenticatedImagesSeparateCacheEntriesAndHonorRequestOptions() {
    val server = ServerSocket(0)
    server.soTimeout = 15000
    val requests = Collections.synchronizedList(mutableListOf<String>())
    val failures = Collections.synchronizedList(mutableListOf<Throwable>())
    val worker = Thread {
      try {
        repeat(5) {
          server.accept().use { socket ->
            socket.soTimeout = 5000
            val reader = socket.getInputStream().bufferedReader()
            val line = reader.readLine()
            val headers = mutableMapOf<String, String>()
            while (true) {
              val header = reader.readLine()
              if (header.isNullOrEmpty()) break
              val parts = header.split(":", limit = 2)
              headers[parts[0].lowercase()] = parts[1].trim()
            }
            val body = CharArray(headers["content-length"]?.toInt() ?: 0)
            var offset = 0
            while (offset < body.size) {
              val count = reader.read(body, offset, body.size - offset)
              check(count > 0)
              offset += count
            }
            requests.add("$line|${headers["authorization"]}|${String(body)}")
            val output = socket.getOutputStream()
            if (line.contains("/redirect")) {
              output.write("HTTP/1.1 302 Found\r\nLocation: http://localhost:${server.localPort}/target\r\nContent-Length: 0\r\nConnection: close\r\n\r\n".toByteArray())
            } else {
              val color = when {
                String(body) == "pick=blue" -> Color.BLUE
                headers["authorization"] == "Bearer second" -> Color.GREEN
                else -> Color.RED
              }
              val bitmap = Bitmap.createBitmap(4, 4, Bitmap.Config.ARGB_8888).apply { eraseColor(color) }
              val bytes = ByteArrayOutputStream().also { bitmap.compress(Bitmap.CompressFormat.PNG, 100, it) }.toByteArray()
              output.write("HTTP/1.1 200 OK\r\nContent-Type: image/png\r\nContent-Length: ${bytes.size}\r\nConnection: close\r\n\r\n".toByteArray())
              output.write(bytes)
            }
            output.flush()
          }
        }
      } catch (error: Throwable) { if (!server.isClosed) failures.add(error) }
    }.apply { start() }
    fun load(account: String, policy: String = "default", post: Boolean = false, path: String = "/icon"): Bitmap? {
      val request = JSONObject().put("headers", JSONObject().put("Authorization", "Bearer $account"))
        .put("cache", policy)
      if (post) request.put("method", "POST").put("body", "pick=blue")
      val done = CountDownLatch(1)
      var result: Bitmap? = null
      onMain {
        PCImageLoader.load(activity, "http://localhost:${server.localPort}$path", 1f, request.toString()) {
          result = it
          done.countDown()
        }
      }
      assertTrue("Image request did not complete; server errors: $failures", done.await(10, TimeUnit.SECONDS))
      return result
    }
    try {
      assertEquals(Color.RED, load("first")!!.getPixel(0, 0))
      assertEquals(Color.GREEN, load("second")!!.getPixel(0, 0))
      assertEquals(Color.RED, load("first")!!.getPixel(0, 0))
      assertEquals(Color.RED, load("first", "only-if-cached")!!.getPixel(0, 0))
      assertEquals(null, load("unknown", "only-if-cached"))
      assertEquals(2, requests.size)
      assertEquals(Color.RED, load("first", "reload")!!.getPixel(0, 0))
      assertEquals(Color.BLUE, load("first", post = true)!!.getPixel(0, 0))
      assertEquals(null, load("first", path = "/redirect"))
      worker.join(5000)
      assertFalse("Request server should have served exactly five requests", worker.isAlive)
      assertTrue("Server errors: $failures", failures.isEmpty())
      assertEquals(listOf(
        "GET /icon HTTP/1.1|Bearer first|",
        "GET /icon HTTP/1.1|Bearer second|",
        "GET /icon HTTP/1.1|Bearer first|",
        "POST /icon HTTP/1.1|Bearer first|pick=blue",
        "GET /redirect HTTP/1.1|Bearer first|"
      ), requests)
    } finally { server.close(); worker.join(1000) }
  }

  @Test
  fun navigationIconsKeepOriginalColorsAndTintOnlyOptedInStates() {
    val normal = imageIcon(Color.RED)
    val selected = imageIcon(Color.GREEN)
    val items = listOf(
      navigationItem("original", normal, selected),
      navigationItem("tinted", normal.copy(tinted = true), selected.copy(tinted = true)),
      navigationItem("mixed", normal, selected.copy(tinted = true))
    )
    onMain {
      val tabBar = PCTabBarView(activity).apply {
        applyColors(Color.YELLOW, Color.BLUE, null, null, null)
        applyTabs(items)
      }
      val rail = PCNavigationRailView(activity).apply {
        applyColors(Color.YELLOW, Color.BLUE, null, null, null)
        applyItems(items)
      }
      val controls: List<Pair<FrameLayout, (String) -> Unit>> = listOf(
        tabBar to { value -> tabBar.applySelectedValue(value) },
        rail to { value -> rail.applySelectedValue(value) }
      )
      for ((control, select) in controls) {
        host.addView(control)
        val bar = control.getChildAt(0) as NavigationBarView
        select("original")
        assertIconColor(bar, 0, Color.GREEN)
        assertIconColor(bar, 1, Color.BLUE)
        assertIconColor(bar, 2, Color.RED)
        select("tinted")
        assertIconColor(bar, 0, Color.RED)
        assertIconColor(bar, 1, Color.YELLOW)
        select("mixed")
        assertIconColor(bar, 1, Color.BLUE)
        assertIconColor(bar, 2, Color.YELLOW)
      }
    }
  }

  /**
   * #229: a labelStyle without a fontWeight keeps each component's own label
   * weight (Material's medium on buttons, segments and navigation labels,
   * regular on selection controls), with or without a fontStyle. A
   * fontFamily without a fontWeight takes the family's regular face, and a
   * fontWeight wins. Clearing the labelStyle puts the default face back.
   */
  @Test
  fun labelStyleWithoutAWeightKeepsTheDefaultWeight() {
    assumeTrue("Typeface.weight needs API 28", Build.VERSION.SDK_INT >= Build.VERSION_CODES.P)
    val label = "Label"
    val navItem = PCNavigationBarSupport.Item(label, label, false, PCButtonSupport.NO_ICON, PCButtonSupport.NO_ICON, "", "", "")
    val builders: List<Pair<String, (String, String, String) -> View>> = listOf(
      "Button" to { family, weight, style ->
        PCButtonView(activity).apply { applyLabel(label); applyLabelStyle(family, 0f, weight, style) }
      },
      "ButtonGroup" to { family, weight, style ->
        PCButtonGroupView(activity).apply {
          applyItems(listOf(PCButtonGroupView.Item(label, label, false, PCButtonSupport.NO_ICON, "")))
          applyLabelStyle(family, 0f, weight, style)
        }
      },
      "SegmentedControl" to { family, weight, style ->
        PCSegmentedControlView(activity).apply {
          applySegments(listOf(segment(label)))
          applyLabelStyle(family, 0f, weight, style)
        }
      },
      "TabBar" to { family, weight, style ->
        PCTabBarView(activity).apply {
          applyTabs(listOf(navItem))
          applyLabelFont(PCNavigationBarSupport.LabelFont(family, 0f, weight, style))
        }
      },
      "NavigationRail" to { family, weight, style ->
        PCNavigationRailView(activity).apply {
          applyItems(listOf(navItem))
          applyLabelFont(PCNavigationBarSupport.LabelFont(family, 0f, weight, style))
        }
      },
      "Chip" to { family, weight, style ->
        PCChipView(activity).apply {
          applyLabel(label)
          applyLabelStyle(PCLabelStyle(family, 0f, weight, style)); commit()
        }
      },
      "Checkbox" to { family, weight, style ->
        PCCheckboxView(activity).apply {
          applyLabel(label); applyLabelStyle(PCLabelStyle(family, 0f, weight, style)); commit()
        }
      },
      "Switch" to { family, weight, style ->
        PCSwitchView(activity).apply {
          applyLabel(label); applyLabelStyle(PCLabelStyle(family, 0f, weight, style)); commit()
        }
      },
      "RadioGroup" to { family, weight, style ->
        PCRadioGroupView(activity).apply {
          applyOptions(listOf(PCRadioGroupView.Option(label, label, "", false, "", "")))
          applyLabelStyle(PCLabelStyle(family, 0f, weight, style)); commit()
        }
      },
      "RadioButton" to { family, weight, style ->
        PCRadioButtonView(activity).apply {
          applyLabel(label); applyLabelStyle(family, 0f, weight, style); commit()
        }
      }
    )
    // Every label TextView's typeface, laid out in the host
    fun typefaces(view: View): List<Typeface> {
      onMain { host.addView(view) }
      settle()
      lateinit var faces: List<Typeface>
      onMain {
        faces = descendants(view).filterIsInstance<TextView>()
          .filter { it.text.toString() == label }
          .map { it.typeface ?: Typeface.DEFAULT }
          .toList()
        host.removeView(view)
      }
      return faces
    }
    fun describe(face: Typeface) = "weight ${face.weight}${if (face.isItalic) " italic" else ""}"

    val defaults = mutableMapOf<String, Int>()
    for ((name, build) in builders) {
      lateinit var view: View
      onMain { view = build("", "", "") }
      val default = typefaces(view)
      assertTrue("$name must have a label", default.isNotEmpty())
      defaults[name] = default.first().weight
      onMain { view = build("", "", "italic") }
      val italic = typefaces(view)
      assertEquals("$name's labels", default.size, italic.size)
      for ((face, plain) in italic.zip(default)) {
        assertEquals("$name, italic only: ${describe(face)} for ${describe(plain)}", plain.weight, face.weight)
        assertTrue("$name, italic only: ${describe(face)}", face.isItalic)
      }
      onMain { view = build("serif", "", "") }
      for (face in typefaces(view)) {
        assertEquals("$name, a family only: ${describe(face)}", 400, face.weight)
      }
      onMain { view = build("", "700", "italic") }
      for (face in typefaces(view)) {
        assertEquals("$name, bold italic: ${describe(face)}", 700, face.weight)
        assertTrue("$name, bold italic: ${describe(face)}", face.isItalic)
      }
    }
    // The medium labels are the ones the fix is for
    for (name in listOf("Button", "ButtonGroup", "SegmentedControl", "TabBar", "NavigationRail", "Chip")) {
      assertEquals("$name's default label weight ($defaults)", 500, defaults[name])
    }
    for (name in listOf("Checkbox", "Switch", "RadioGroup", "RadioButton")) {
      assertEquals("$name's default label weight ($defaults)", 400, defaults[name])
    }

    // Restyling a label in place starts from its default face, not the last
    // labelStyle's, and clearing the style puts that face back
    onMain {
      val text = TextView(activity).apply { typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL) }
      PCButtonSupport.applyTypeface(text, "", "700", "")
      assertEquals(700, text.typeface.weight)
      PCButtonSupport.applyTypeface(text, "", "", "italic")
      assertEquals(500, text.typeface.weight)
      assertTrue(text.typeface.isItalic)
      PCButtonSupport.applyTypeface(text, "", "", "")
      assertEquals(500, text.typeface.weight)
      assertFalse(text.typeface.isItalic)
    }
  }

  private fun navigationItem(value: String, icon: PCButtonSupport.Icon, selected: PCButtonSupport.Icon) =
    PCNavigationBarSupport.Item(value, value, false, icon, selected, "", "", "")

  private fun imageIcon(color: Int, preload: Boolean = true): PCButtonSupport.Icon {
    val bitmap = Bitmap.createBitmap(4, 4, Bitmap.Config.ARGB_8888).apply { eraseColor(color) }
    val bytes = ByteArrayOutputStream().also { bitmap.compress(Bitmap.CompressFormat.PNG, 100, it) }.toByteArray()
    val uri = "data:image/png;base64," + Base64.encodeToString(bytes, Base64.NO_WRAP)
    if (preload) {
      val loaded = CountDownLatch(1)
      onMain { PCImageLoader.load(activity, uri, 1f) { loaded.countDown() } }
      assertTrue("Image must be loaded before checking its rendered colors", loaded.await(5, TimeUnit.SECONDS))
    }
    return PCButtonSupport.Icon("image", "", uri, 1f, false)
  }

  private fun assertIconColor(bar: NavigationBarView, index: Int, expected: Int) {
    val item = (bar.menuView as ViewGroup).findViewById<View>(PCNavigationBarSupport.itemId(index))
    val icon = item.findViewById<ImageView>(com.google.android.material.R.id.navigation_bar_item_icon_view).drawable
    assertDrawableColor(icon, expected)
  }

  private fun assertDrawableColor(icon: Drawable?, expected: Int) {
    assertEquals("Rendered icon color", expected, drawableColor(icon))
  }

  private fun drawableColor(icon: Drawable?): Int {
    assertNotNull(icon)
    val drawable = icon!!
    val bitmap = Bitmap.createBitmap(4, 4, Bitmap.Config.ARGB_8888)
    val originalBounds = Rect(drawable.bounds)
    try {
      drawable.setBounds(0, 0, 4, 4)
      drawable.draw(Canvas(bitmap))
      return bitmap.getPixel(2, 2)
    } finally {
      drawable.bounds = originalBounds
    }
  }

  private fun waitForMainCondition(message: String, condition: () -> Boolean) {
    val deadline = SystemClock.uptimeMillis() + 5000
    while (SystemClock.uptimeMillis() < deadline) {
      var ready = false
      onMain { ready = condition() }
      if (ready) return
      SystemClock.sleep(10)
    }
    throw AssertionError(message)
  }

  private fun waitForViewToDisappear(text: String) {
    val deadline = SystemClock.uptimeMillis() + 5000
    while (true) {
      try {
        onView(withText(text)).check(doesNotExist())
        return
      } catch (failure: AssertionError) {
        if (SystemClock.uptimeMillis() >= deadline) throw failure
        SystemClock.sleep(50)
      }
    }
  }

  private fun openPicker(material: String, mode: String = "date"): PCDatePickerView {
    lateinit var picker: PCDatePickerView
    onMain {
      picker = PCDatePickerView(activity)
      picker.onCancel = { closed += 1 }
      picker.applyMode(mode)
      picker.applyDateMs(1_735_689_600_000L)
      picker.applyAndroidConfig(null, material, TITLE, null, null, null)
      host.addView(picker)
      picker.applyVisible("open")
    }
    settle()
    return picker
  }

  // The open dialog itself, not Espresso's view of it: Espresso first waits
  // for the dialog's window to take focus, which a CI emulator has withheld
  // for longer than Espresso's 10 s
  private fun systemDialog(picker: PCDatePickerView): AlertDialog {
    val dialog = PCDatePickerView::class.java.getDeclaredField("systemDialog")
      .apply { isAccessible = true }
      .get(picker) as AlertDialog
    assertTrue(descendants(dialog.window!!.decorView).any { it is TextView && it.text == TITLE })
    return dialog
  }

  private fun materialDatePicker(tag: String = "PCDatePicker_M3_DATE"): MaterialDatePicker<*> =
    activity.supportFragmentManager.findFragmentByTag(tag) as MaterialDatePicker<*>

  /**
   * Applies text field props as one Fabric transaction, which the manager's
   * onAfterUpdateTransaction ends by building the widgets if they need it.
   */
  private fun PCTextFieldView.update(props: PCTextFieldView.() -> Unit): PCTextFieldView = apply {
    props()
    commit()
  }

  private fun inputIn(view: View): TextInputEditText {
    return descendant(view)
  }

  private inline fun <reified T : View> descendant(view: View): T =
    descendants(view).filterIsInstance<T>().first()

  private fun descendants(view: View): Sequence<View> = sequence {
    yield(view)
    if (view is ViewGroup) for (index in 0 until view.childCount) yieldAll(descendants(view.getChildAt(index)))
  }

  private fun segment(value: String) = PCSegmentedControlView.Segment(
    value, value, false, "", "", "", 1f, true, "", ""
  )

  private fun onScreen(view: View, rect: Rect) {
    val location = IntArray(2)
    view.getLocationOnScreen(location)
    rect.set(location[0], location[1], location[0] + view.width, location[1] + view.height)
  }

  private fun onMain(action: () -> Unit) = instrumentation.runOnMainSync(action)

  private fun settle() {
    instrumentation.waitForIdleSync()
    onMain { activity.supportFragmentManager.executePendingTransactions() }
    instrumentation.waitForIdleSync()
  }

  companion object {
    private const val TITLE = "Native date picker regression"
  }
}
