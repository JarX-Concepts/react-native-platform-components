import UIKit
import os.log

private let logger = Logger(subsystem: "com.platformcomponents", category: "DatePicker")

@objcMembers
public final class PCDatePickerView: UIControl,
    UIPopoverPresentationControllerDelegate,
    UIAdaptivePresentationControllerDelegate
{
    // MARK: - UI
    private let picker = UIDatePicker()
    private var modalVC: UIViewController?
    /// The open modal's Cancel and Done items, while it has its toolbar
    private weak var cancelItem: UIBarButtonItem?
    private weak var doneItem: UIBarButtonItem?
    private var inlineConstraints: [NSLayoutConstraint] = []
    private var updatingPresentation = false

    private var modalToolbarHeight: CGFloat {
        // iOS 26 renders bar button items as oversized Liquid Glass pills;
        // they overflow a standard 44pt toolbar and clip against the popover.
        if #available(iOS 26.0, *) { return 60 }
        return 44
    }

    // Suppress "programmatic" valueChanged events (apply props / initial present settle).
    private var suppressChangeEvents = false
    private func suppressNextChangesBriefly() {
        suppressChangeEvents = true
        // Clear on next runloop tick (usually enough to skip the "settle" event).
        DispatchQueue.main.async { [weak self] in
            self?.suppressChangeEvents = false
        }
    }

    // MARK: - Events (wired from ObjC++)
    /// (timestampMs, confirmed, durationSeconds). `durationSeconds` is the
    /// selected countdown duration in countDownTimer mode, 0 otherwise.
    public var onChangeHandler: ((NSNumber, Bool, NSNumber) -> Void)?
    public var onCancelHandler: (() -> Void)?

    // MARK: - Props

    /// "date" | "time" | "dateAndTime" | "countDownTimer" | "yearAndMonth"
    public var mode: String = "date" {
        didSet {
            if oldValue != mode {
                applyMode()
                invalidateSize()
            }
        }
    }

    /// "modal" | "inline"
    public var presentation: String = "modal" {
        didSet {
            if oldValue != presentation && !updatingPresentation {
                applyPresentation()
                invalidateSize()
            }
        }
    }

    /// modal only: NSNumber(0/1)
    public var open: NSNumber? {
        didSet {
            guard oldValue != open, !updatingPresentation else { return }
            applyOpen()
        }
    }

    public var dateMs: NSNumber? {
        didSet { applyDateMs(animated: false) }
    }

    public var minDateMs: NSNumber? { didSet { applyMinMax() } }
    public var maxDateMs: NSNumber? { didSet { applyMinMax() } }

    public var localeIdentifier: String? { didSet { applyLocale() } }
    public var timeZoneName: String? { didSet { applyTimeZone() } }

    /// "" (the locale's own clock) | "12" | "24"
    public var hourFormat: String = "" {
        didSet {
            if oldValue != hourFormat {
                applyLocale()
                invalidateSize()
            }
        }
    }

    /// "wheels" | "compact" | "inline" | "automatic"
    public var preferredStyle: String? {
        didSet {
            if oldValue != preferredStyle {
                applyPreferredStyle()
                invalidateSize()
            }
        }
    }

    public var countDownDurationSeconds: NSNumber? { didSet { applyCountDownDuration() } }
    public var minuteIntervalValue: NSNumber? { didSet { applyMinuteInterval() } }

    /// "inherit" | "round" | "noRound"
    public var roundsToMinuteIntervalMode: String = "inherit" {
        didSet { if oldValue != roundsToMinuteIntervalMode { applyRoundsMode() } }
    }

    /// "show" | "hide" — modal only. When "hide", the popover has no
    /// Cancel/Done bar and the caller is responsible for driving dismissal
    /// via the `visible` prop; valueChanged still emits confirmed=false.
    public var confirmToolbarMode: String = "show"

    /// The component's `testID`. The modal's Cancel and Done items take
    /// `<testID>-cancel` and `<testID>-done` as their identifiers, so a UI
    /// test can find them whatever the system draws (iOS 27 shows Cancel as
    /// an ✕ glass button) and whatever the language.
    public var toolbarTestID: String = "" {
        didSet {
            guard toolbarTestID != oldValue else { return }
            self.applyToolbarIdentifiers()
        }
    }

    /// Called when the embedded picker's size may have changed (the text
    /// size did), so the Fabric measurement can be refreshed.
    public var onNeedsRemeasure: (() -> Void)?

    // MARK: - Init

    public override init(frame: CGRect) {
        super.init(frame: frame)
        commonInit()
    }

    public required init?(coder: NSCoder) {
        super.init(coder: coder)
        commonInit()
    }

    private func commonInit() {
        backgroundColor = .clear
        isOpaque = false

        isUserInteractionEnabled = true
        picker.isUserInteractionEnabled = true

        picker.translatesAutoresizingMaskIntoConstraints = false
        picker.addTarget(self, action: #selector(handleValueChanged), for: .valueChanged)

        applyMode()
        applyPreferredStyle()
        applyLocale()
        applyTimeZone()
        applyMinMax()
        applyMinuteInterval()
        applyCountDownDuration()
        applyRoundsMode()
        applyPresentation()
    }

    // MARK: - Layout / Sizing

    private var lastLayoutBounds: CGRect = .zero
    private var needsStyleReset = false

    public override func layoutSubviews() {
        super.layoutSubviews()

        // For embedded presentation, manually center the picker after Auto Layout
        // This ensures consistent centering regardless of UIDatePicker's internal state
        if presentation == "embedded" && picker.superview === self && bounds.width > 0 {
            let widthChanged = abs(bounds.width - lastLayoutBounds.width) > 1
            if needsStyleReset || widthChanged {
                if #available(iOS 13.4, *) {
                    let currentStyle = picker.preferredDatePickerStyle
                    picker.preferredDatePickerStyle = .automatic
                    picker.preferredDatePickerStyle = currentStyle
                }
                picker.sizeToFit()
                needsStyleReset = false
            }
            lastLayoutBounds = bounds

            // After constraints do their thing, manually adjust picker position to center it
            let pickerSize = picker.systemLayoutSizeFitting(UIView.layoutFittingCompressedSize)
            let xOffset = (bounds.width - pickerSize.width) / 2
            if xOffset > 0 {
                // The compact pill keeps its own height and sits centered in a
                // taller row (as in a form cell); the other styles fill the row.
                let height = isCompactStyle ? min(pickerSize.height, bounds.height) : bounds.height
                picker.frame = CGRect(
                    x: xOffset,
                    y: (bounds.height - height) / 2,
                    width: pickerSize.width,
                    height: height
                )
            }
        }
    }

    // The embedded picker's text follows Dynamic Type, and the compact pill
    // grows with it: measure it again when the text size changes
    public override func traitCollectionDidChange(_ previousTraitCollection: UITraitCollection?) {
        super.traitCollectionDidChange(previousTraitCollection)
        guard presentation == "embedded",
              previousTraitCollection?.preferredContentSizeCategory != traitCollection.preferredContentSizeCategory
        else { return }
        // UIKit passes the new traits to the picker after this, and it
        // resizes its own text then; measure once it has
        DispatchQueue.main.async { [weak self] in
            guard let self else { return }
            self.needsStyleReset = true
            self.invalidateSize()
            self.onNeedsRemeasure?()
        }
    }

    private func invalidateSize() {
        invalidateIntrinsicContentSize()
        setNeedsLayout()
        superview?.setNeedsLayout()
    }

    /// The style UIKit resolved (`.automatic` is compact on iPhone and iPad).
    private var isCompactStyle: Bool {
        guard #available(iOS 13.4, *) else { return false }
        return picker.datePickerStyle == .compact
    }

    /// ✅ Called by your measuring pipeline.
    /// Modal/headless should be zero so Yoga reserves nothing. Every style
    /// takes UIKit's own fitted height: the compact pill is as tall as in a
    /// system form row, and a taller row comes from the app's style.
    ///
    /// There's no `intrinsicContentSize`: the picker is pinned to this view, so
    /// an intrinsic height becomes a constraint that keeps the old style's
    /// height (an inline picker switched to compact stays 324pt inside a 34pt
    /// view, with the pill out of sight).
    @objc public func sizeForLayout(withConstrainedTo constrainedSize: CGSize) -> CGSize {
        guard presentation == "embedded" else { return .zero }

        picker.setNeedsLayout()
        picker.layoutIfNeeded()

        let width =
            (constrainedSize.width.isFinite && constrainedSize.width > 1)
            ? constrainedSize.width : PCConstants.fallbackWidth
        let fitted = picker.systemLayoutSizeFitting(
            CGSize(width: width, height: UIView.layoutFittingCompressedSize.height),
            withHorizontalFittingPriority: .required,
            verticalFittingPriority: .fittingSizeLevel
        )
        return CGSize(width: constrainedSize.width, height: fitted.height)
    }

    /// Separate sizing for popover content. Accounts for the Cancel/Done
    /// toolbar that sits below the picker in modal presentation.
    private func popoverContentSize() -> CGSize {
        picker.setNeedsLayout()
        picker.layoutIfNeeded()

        let fitted = picker.systemLayoutSizeFitting(UIView.layoutFittingCompressedSize)
        let extra = confirmToolbarMode == "hide" ? 0 : modalToolbarHeight
        return CGSize(width: fitted.width, height: fitted.height + extra)
    }

    // MARK: - Presentation

    /// Apply presentation and visibility together after the other props, so
    /// opening never uses the previous mode, style or toolbar configuration.
    @objc(configurePresentation:open:)
    public func configurePresentation(_ value: String, open shouldOpen: Bool) {
        guard presentation != value || open?.boolValue != shouldOpen else { return }
        updatingPresentation = true
        presentation = value
        open = NSNumber(value: shouldOpen)
        updatingPresentation = false
        applyPresentation()
        invalidateSize()
    }

    public override func didMoveToWindow() {
        super.didMoveToWindow()
        if window == nil {
            dismissIfNeeded(emitCancel: false, animated: false)
        } else {
            applyOpen()
        }
    }

    private func applyPresentation() {
        if presentation == "embedded" {
            dismissIfNeeded(emitCancel: false)
            attachInlinePickerIfNeeded()
        } else {
            detachInlinePickerIfNeeded()
            applyOpen()
        }
    }

    private func attachInlinePickerIfNeeded() {
        guard picker.superview !== self else { return }

        // Deactivate any previous inline constraints
        NSLayoutConstraint.deactivate(inlineConstraints)
        inlineConstraints.removeAll()

        picker.removeFromSuperview()
        addSubview(picker)

        // Mark that we need a style reset on next layout pass
        // This ensures centering is recalculated after Yoga provides correct bounds
        needsStyleReset = true

        inlineConstraints = [
            picker.topAnchor.constraint(equalTo: topAnchor),
            picker.bottomAnchor.constraint(equalTo: bottomAnchor),
            picker.leadingAnchor.constraint(equalTo: leadingAnchor),
            picker.trailingAnchor.constraint(equalTo: trailingAnchor),
        ]
        NSLayoutConstraint.activate(inlineConstraints)

        // Force picker to recalculate its internal layout after being moved between view hierarchies.
        // Re-applying the style resets internal layout state that can become stale after modal use.
        if #available(iOS 13.4, *) {
            let currentStyle = picker.preferredDatePickerStyle
            picker.preferredDatePickerStyle = .automatic
            picker.preferredDatePickerStyle = currentStyle
        }
        picker.sizeToFit()
    }

    private func detachInlinePickerIfNeeded() {
        if picker.superview === self {
            NSLayoutConstraint.deactivate(inlineConstraints)
            inlineConstraints.removeAll()
            picker.removeFromSuperview()
        }
    }

    private func applyOpen() {
        guard presentation == "modal" else { return }
        let shouldOpen = open?.boolValue ?? false
        if shouldOpen { presentIfNeeded() } else { dismissIfNeeded(emitCancel: false) }
    }

    // MARK: - Modal Popover

    private func presentIfNeeded() {
        guard modalVC == nil, window != nil else { return }
        guard let top = topViewController() else {
            logger.warning("presentIfNeeded: no view controller found")
            return
        }
        logger.debug("presentIfNeeded: presenting modal picker")

        // Ensure picker is not inline.
        detachInlinePickerIfNeeded()

        // Sync the picker's date to the current prop value before presenting.
        // This ensures React Native's date is always respected as the source of truth.
        applyDateMs(animated: false)

        // Prevent "settle" events right as we present.
        suppressNextChangesBriefly()

        let vc = UIViewController()
        picker.translatesAutoresizingMaskIntoConstraints = false
        vc.view.addSubview(picker)

        // Cancel / Done toolbar below the picker — right-justified so both
        // actions sit in the trailing corner, clear of the calendar header.
        // Skipped entirely when confirmToolbarMode == "hide".
        let toolbar: UIToolbar? = confirmToolbarMode == "hide" ? nil : {
            let t = UIToolbar()
            t.translatesAutoresizingMaskIntoConstraints = false
            let flex = UIBarButtonItem(
                barButtonSystemItem: .flexibleSpace, target: nil, action: nil)
            let cancelItem = UIBarButtonItem(
                barButtonSystemItem: .cancel,
                target: self, action: #selector(handleCancelTap))
            let doneItem = UIBarButtonItem(
                barButtonSystemItem: .done,
                target: self, action: #selector(handleDoneTap))
            t.items = [flex, cancelItem, doneItem]
            vc.view.addSubview(t)
            self.cancelItem = cancelItem
            self.doneItem = doneItem
            self.applyToolbarIdentifiers()
            return t
        }()

        let useInlineFallback: Bool
        if #available(iOS 26.0, *) {
            useInlineFallback = false
        } else {
            useInlineFallback = true
        }

        if useInlineFallback {
            // Pre–Liquid Glass fallback
            vc.view.backgroundColor = .systemBackground
            vc.view.isOpaque = true

            var constraints: [NSLayoutConstraint] = [
                picker.topAnchor.constraint(equalTo: vc.view.topAnchor),
                picker.leadingAnchor.constraint(equalTo: vc.view.leadingAnchor),
                picker.trailingAnchor.constraint(equalTo: vc.view.trailingAnchor),
            ]
            if let toolbar {
                constraints += [
                    toolbar.topAnchor.constraint(equalTo: picker.bottomAnchor),
                    toolbar.leadingAnchor.constraint(equalTo: vc.view.leadingAnchor),
                    toolbar.trailingAnchor.constraint(equalTo: vc.view.trailingAnchor),
                    toolbar.bottomAnchor.constraint(equalTo: vc.view.bottomAnchor),
                    toolbar.heightAnchor.constraint(equalToConstant: modalToolbarHeight),
                ]
            } else {
                constraints.append(
                    picker.bottomAnchor.constraint(equalTo: vc.view.bottomAnchor))
            }
            NSLayoutConstraint.activate(constraints)
        } else {
            // Liquid Glass path
            vc.view.backgroundColor = .clear
            vc.view.isOpaque = false

            var constraints: [NSLayoutConstraint] = [
                picker.topAnchor.constraint(equalTo: vc.view.topAnchor),
                picker.leadingAnchor.constraint(equalTo: vc.view.leadingAnchor),
            ]
            if let toolbar {
                constraints += [
                    toolbar.topAnchor.constraint(equalTo: picker.bottomAnchor),
                    toolbar.leadingAnchor.constraint(equalTo: vc.view.leadingAnchor),
                    toolbar.trailingAnchor.constraint(equalTo: vc.view.trailingAnchor),
                    toolbar.heightAnchor.constraint(equalToConstant: modalToolbarHeight),
                ]
            }
            NSLayoutConstraint.activate(constraints)
        }

        let size = popoverContentSize()
        vc.preferredContentSize = size

        vc.modalPresentationStyle = .popover
        vc.presentationController?.delegate = self

        if let pop = vc.popoverPresentationController {
            pop.delegate = self
            pop.sourceView = self
            let sourceRect = CGRect(
                x: bounds.minX,
                y: bounds.minY,
                width: max(bounds.width, 44),
                height: max(bounds.height, 44)
            )
            pop.sourceRect = sourceRect
            pop.permittedArrowDirections = []
        }

        modalVC = vc
        top.present(vc, animated: true)
    }

    private func dismissIfNeeded(emitCancel: Bool, animated: Bool = true) {
        guard let vc = modalVC else { return }
        logger.debug("dismissIfNeeded: dismissing modal, emitCancel=\(emitCancel)")
        modalVC = nil
        vc.dismiss(animated: animated) { [weak self] in
            guard let self else { return }
            if emitCancel { self.onCancelHandler?() }
        }
    }

    // ✅ Critical: prevent popover → sheet adaptation in compact environments
    public func adaptivePresentationStyle(for controller: UIPresentationController)
        -> UIModalPresentationStyle
    {
        return .none
    }

    // Tap outside / dismiss
    public func presentationControllerDidDismiss(_ presentationController: UIPresentationController)
    {
        modalVC = nil
        onCancelHandler?()
    }

    public func popoverPresentationControllerDidDismissPopover(
        _ popoverPresentationController: UIPopoverPresentationController
    ) {
        modalVC = nil
        onCancelHandler?()
    }

    // MARK: - Value changes

    @objc private func handleValueChanged() {
        // Skip "programmatic/settle" changes
        if suppressChangeEvents { return }

        // In modal mode, valueChanged is "user is still adjusting" —
        // confirmation only happens when the user taps Done. Embedded
        // presentation always confirms (there's no Done button to gate on).
        let isModal = presentation == "modal" && modalVC != nil
        emitChange(confirmed: !isModal)
    }

    @objc private func handleDoneTap() {
        guard presentation == "modal", modalVC != nil else { return }
        emitChange(confirmed: true)
        dismissIfNeeded(emitCancel: false)
    }

    /// In countDownTimer mode `picker.date` is meaningless for the caller;
    /// the selection is `countDownDuration`, reported as `durationSeconds`.
    private func emitChange(confirmed: Bool) {
        let ms = picker.date.timeIntervalSince1970 * 1000.0
        let duration =
            picker.datePickerMode == .countDownTimer ? picker.countDownDuration : 0
        onChangeHandler?(NSNumber(value: ms), confirmed, NSNumber(value: duration))
    }

    @objc private func handleCancelTap() {
        dismissIfNeeded(emitCancel: true)
    }

    private func applyToolbarIdentifiers() {
        let testID = toolbarTestID
        cancelItem?.accessibilityIdentifier = testID.isEmpty ? nil : "\(testID)-cancel"
        doneItem?.accessibilityIdentifier = testID.isEmpty ? nil : "\(testID)-done"
    }

    // MARK: - Apply props (avoid firing valueChanged)

    private func applyDateMs(animated: Bool) {
        suppressNextChangesBriefly()
        if let ms = dateMs?.doubleValue {
            picker.setDate(Date(timeIntervalSince1970: ms / 1000.0), animated: animated)
        } else {
            // When no date is provided, default to now to avoid layout issues
            // (especially with inline style in modal presentation)
            picker.setDate(Date(), animated: animated)
        }
    }

    private func applyMinMax() {
        suppressNextChangesBriefly()

        if let ms = minDateMs?.doubleValue {
            picker.minimumDate = Date(timeIntervalSince1970: ms / 1000.0)
        } else {
            picker.minimumDate = nil
        }

        if let ms = maxDateMs?.doubleValue {
            picker.maximumDate = Date(timeIntervalSince1970: ms / 1000.0)
        } else {
            picker.maximumDate = nil
        }
    }

    private func applyLocale() {
        suppressNextChangesBriefly()
        var locale: Locale?
        if let id = localeIdentifier, !id.isEmpty {
            locale = Locale(identifier: id)
        }
        // UIDatePicker draws its clock in its locale's hour cycle, so a
        // forced 12/24-hour clock is the locale with that cycle
        if hourFormat == "12" || hourFormat == "24" {
            locale = PCDatePickerView.locale(locale ?? .current, is24Hour: hourFormat == "24")
        }
        picker.locale = locale
    }

    /// [base] with its hour cycle forced to 0–23 or 1–12.
    private static func locale(_ base: Locale, is24Hour: Bool) -> Locale {
        if #available(iOS 16.0, *) {
            var components = Locale.Components(locale: base)
            components.hourCycle = is24Hour ? .zeroToTwentyThree : .oneToTwelve
            return Locale(components: components)
        }
        // The ICU keyword that Locale.Components writes on iOS 16+
        let keyword = "hours=\(is24Hour ? "h23" : "h12")"
        let id = base.identifier
        return Locale(identifier: id.contains("@") ? "\(id);\(keyword)" : "\(id)@\(keyword)")
    }

    private func applyTimeZone() {
        suppressNextChangesBriefly()
        if let name = timeZoneName, let tz = TimeZone(identifier: name) {
            picker.timeZone = tz
        } else {
            picker.timeZone = nil
        }
    }

    /// The countdown timer and the month-and-year picker only exist as wheels
    private var wheelsOnlyMode: Bool { mode == "countDownTimer" || mode == "yearAndMonth" }

    private func applyMode() {
        suppressNextChangesBriefly()
        // UIKit throws when a wheels-only mode meets the compact or inline
        // style; set the style it supports first
        if wheelsOnlyMode { applyPreferredStyle() }
        switch mode {
        case "date": picker.datePickerMode = .date
        case "time": picker.datePickerMode = .time
        case "dateAndTime": picker.datePickerMode = .dateAndTime
        case "countDownTimer": picker.datePickerMode = .countDownTimer
        case "yearAndMonth":
            // iOS 17.4; the date wheels before
            if #available(iOS 17.4, *) {
                picker.datePickerMode = .yearAndMonth
            } else {
                picker.datePickerMode = .date
            }
        default: picker.datePickerMode = .date
        }
        // Leaving a wheels-only mode, the preferred style can apply again
        if !wheelsOnlyMode { applyPreferredStyle() }
        // countDownDuration is ignored outside countDownTimer mode, so apply it
        // again in case the prop arrived before the mode did.
        applyCountDownDuration()
    }

    private func applyPreferredStyle() {
        guard #available(iOS 13.4, *) else { return }
        suppressNextChangesBriefly()
        let s = wheelsOnlyMode ? "wheels" : (preferredStyle ?? "automatic")
        switch s {
        case "wheels": picker.preferredDatePickerStyle = .wheels
        case "compact": picker.preferredDatePickerStyle = .compact
        case "inline": picker.preferredDatePickerStyle = .inline
        default: picker.preferredDatePickerStyle = .automatic
        }
    }

    private func applyCountDownDuration() {
        guard picker.datePickerMode == .countDownTimer else { return }
        suppressNextChangesBriefly()
        if let secs = countDownDurationSeconds?.doubleValue {
            picker.countDownDuration = secs
        }
    }

    private func applyMinuteInterval() {
        guard let v = minuteIntervalValue?.intValue else { return }
        suppressNextChangesBriefly()
        picker.minuteInterval = max(1, min(30, v))
    }

    private func applyRoundsMode() {
        guard #available(iOS 14.0, *) else { return }
        suppressNextChangesBriefly()
        switch roundsToMinuteIntervalMode {
        case "round": picker.roundsToMinuteInterval = true
        case "noRound": picker.roundsToMinuteInterval = false
        default: break  // inherit
        }
    }

    // MARK: - Top VC (same approach you were using)

    private func topViewController() -> UIViewController? {
        guard let root = window?.rootViewController else { return nil }

        var top = root
        while true {
            if let presented = top.presentedViewController {
                top = presented
                continue
            }
            if let nav = top as? UINavigationController, let visible = nav.visibleViewController {
                top = visible
                continue
            }
            if let tab = top as? UITabBarController, let selected = tab.selectedViewController {
                top = selected
                continue
            }
            break
        }
        return top
    }
}
