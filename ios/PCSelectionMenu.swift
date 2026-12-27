import os.log
import UIKit

private let logger = Logger(subsystem: "com.platformcomponents", category: "SelectionMenu")

// MARK: - Option model (bridged from ObjC++ as dictionaries)

struct PCSelectionMenuOption {
    let label: String
    let data: String
    let disabled: Bool
    let subtitle: String
    let icon: PCButtonSupport.Icon
}

@objcMembers
public final class PCSelectionMenuView: UIControl {
    // MARK: - Props (set from ObjC++)

    /// ObjC++ sets this as an array of dictionaries:
    /// [{label, data, subtitle, iconType, iconName, iconUri, iconScale, iconTinted}]
    public var options: [Any] = [] {
        didSet {
            parsedOptions = options.compactMap { any in
                guard let dict = any as? [String: Any] else { return nil }
                return PCSelectionMenuOption(
                    label: (dict["label"] as? String) ?? "",
                    data: (dict["data"] as? String) ?? "",
                    disabled: (dict["disabled"] as? String) == "true",
                    subtitle: (dict["subtitle"] as? String) ?? "",
                    icon: PCButtonSupport.Icon(dictionary: dict)
                )
            }
            menuImages.retain(icons: parsedOptions.map(\.icon))
            sync()
        }
    }

    /// Controlled selection by data. "" = no selection.
    public var selectedData: String = "" { didSet { sync() } }

    /// "enabled" | "disabled"
    public var interactivity: String = "enabled" {
        didSet {
            updateEnabled()
            sync()
        }
    }

    public var placeholder: String? { didSet { sync() } }

    /// "open" | "closed" (headless only)
    public var visible: String = "closed" { didSet { updatePresentation() } }

    /// "inline" | "headless"
    public var anchorMode: String = "headless" { didSet { updateAnchorMode() } }

    /// Android material preference (ignored on iOS; retained for debugging/log parity)
    public var androidMaterial: String? = nil

    /// Embedded only: "none" (a borderless pop-up button) | "roundedRect" (a
    /// field box, drawn as TextField draws its rounded rect)
    public var borderStyle: String = "none" {
        didSet { if oldValue != borderStyle { applyInlineStyle() } }
    }

    /// Embedded only: smallest height in points; 0 = the default (44pt
    /// borderless, UIKit's 34pt rounded rect boxed)
    public var minFieldHeight: CGFloat = 0 {
        didSet { if oldValue != minFieldHeight { applyInlineStyle() } }
    }

    /// Embedded only: space between the sides and the content in points;
    /// negative = the default (none borderless, 7pt boxed, as TextField)
    public var fieldPaddingHorizontal: CGFloat = -1 {
        didSet { if oldValue != fieldPaddingHorizontal { applyInlineStyle() } }
    }

    /// Embedded only: the `testID`, on the menu button. It carries the label
    /// and takes the touches, so E2E drivers find, read and tap one element
    /// (PCSelectionMenu.mm keeps it off the host)
    public var fieldTestID: String = "" {
        didSet { if oldValue != fieldTestID { applyFieldAccessibility() } }
    }

    /// Embedded only: the `accessibilityLabel`, on the menu button, whose
    /// shown text then becomes its accessibility value; "" = labeled by the
    /// shown text (the selected option or the placeholder)
    public var spokenLabel: String = "" {
        didSet { if oldValue != spokenLabel { applyFieldAccessibility() } }
    }

    // MARK: - Field props (embedded only, as on TextField)

    /// The label: a caption above the field, or a leading column beside it
    public var label: String = "" {
        didSet { if oldValue != label { applyFieldText() } }
    }

    public var supportingText: String = "" {
        didSet { if oldValue != supportingText { applyFieldText() } }
    }

    /// "none" | "error"
    public var errorState: String = "none" {
        didSet { if oldValue != errorState { applyInlineStyle(); applyFieldText() } }
    }

    public var errorText: String = "" {
        didSet { if oldValue != errorText { applyFieldText() } }
    }

    /// "inline" | "accessibility": "accessibility" leaves the error message
    /// out of the view (an iOS FormSection lists it under the card) and
    /// gives it to VoiceOver with the field, as its hint
    public var errorTextDisplay: String = "inline" {
        didSet { if oldValue != errorTextDisplay { applyFieldText() } }
    }

    /// accessibilityIdentifier of the line below the field
    public var supportingTextTestID: String = "" {
        didSet { if oldValue != supportingTextTestID { applyFieldText() } }
    }

    /// Keep the line below the field, one line tall, while it's empty
    public var reserveSupportingText: Bool = false {
        didSet { if oldValue != reserveSupportingText { applyFieldText() } }
    }

    /// The label, message and (where TextField's would) outline color in
    /// the error state; nil = the system red
    public var errorColor: UIColor? {
        didSet { if oldValue != errorColor { applyInlineStyle(); applyFieldText() } }
    }

    /// The field's background: the box, or the borderless button's area
    public var containerColor: UIColor? {
        didSet { if oldValue != containerColor { applyInlineStyle() } }
    }

    /// Cap on the Dynamic Type scale of the field's text; below 1 = no cap
    public var maxFontSizeMultiplier: CGFloat = 0 {
        didSet { if oldValue != maxFontSizeMultiplier { applyInlineStyle(); applyFieldText() } }
    }

    /// "" | "above" | "leading": where the label sits
    public var labelPlacement: String = "" {
        didSet { if oldValue != labelPlacement { applyFieldText() } }
    }

    /// Width of the leading label column; 0 = the default
    public var labelWidth: CGFloat = 0 {
        didSet { if oldValue != labelWidth { applyFieldText() } }
    }

    /// "" | "above" | "none": whether a leading label that doesn't fit its
    /// column (or at an accessibility text size) moves above the field
    public var leadingFallback: String = "" {
        didSet { if oldValue != leadingFallback { applyFieldText() } }
    }

    /// The `haptics` prop; PCSelectionMenu.mm plays it on a pick
    public let haptics = PCHaptics()

    // MARK: - Events back to ObjC++

    public var onSelect: ((Int, String, String) -> Void)?  // (index,label,data)
    public var onRequestClose: (() -> Void)?
    /// The embedded field's size changed outside a prop update (the text
    /// size); PCSelectionMenu.mm measures it again for Yoga
    public var onNeedsRemeasure: (() -> Void)?

    // MARK: - Internal (inline UIKit views)

    private var menuButton: UIButton?
    /// The boxed field's chevron, at its trailing edge
    private var chevronView: UIImageView?
    /// Whether applyInlineStyle last drew the button as a form row's value
    private var styledAsFormRow = false
    /// The label (above the field, or in a leading column) and the
    /// supporting / error line below it, as on TextField
    private let captionLabel = UILabel()
    private let footerLabel = UILabel()
    /// Whether the label is in a leading column right now (see applyFieldText)
    private var leadingLabel = false

    private var showsError: Bool { errorState == "error" }
    private var errorTint: UIColor { errorColor ?? .systemRed }
    private var leadingColumnWidth: CGFloat {
        labelWidth > 0 ? labelWidth : PCFieldSupport.defaultLabelWidth
    }
    /// A leading label that moved above a borderless field (a FormSection
    /// row at a large text size): it keeps the button's margin above it
    private var stackedRow: Bool {
        labelPlacement == "leading" && !leadingLabel && !label.isEmpty && !boxed
    }
    /// A FormSection row, drawn as a native form picker (SwiftUI's menu
    /// Picker in a Form): the label at the leading edge at its own width, the
    /// value and chevron at the trailing edge; the value under the label when
    /// the two don't fit on one line, or at an accessibility text size. A
    /// rounded-rect menu keeps the leading label column of a TextField row.
    private var formRow: Bool {
        labelPlacement == "formRow" && !label.isEmpty && !boxed
    }
    /// The form row's least space between the label and the value, and the
    /// value's indent under a label it doesn't fit beside (SwiftUI, iOS 26)
    private static let formRowSpacing: CGFloat = 8
    private static let formRowValueIndent: CGFloat = 12
    private static let formRowStackedBottom: CGFloat = 8
    /// Between the borderless button's title and chevron: SwiftUI's, closer,
    /// in a form row
    private var borderlessImagePadding: CGFloat { formRow ? 4 : 8 }
    /// The box takes the error color where TextField's does: where it draws
    /// its rounded rect itself (a container color or padding), not UIKit's
    private var errorOutline: Bool {
        showsError && (containerColor != nil || fieldPaddingHorizontal >= 0)
    }

    private var boxed: Bool { borderStyle == "roundedRect" }
    private var horizontalPadding: CGFloat {
        fieldPaddingHorizontal >= 0 ? fieldPaddingHorizontal : (boxed ? Self.boxTextPadding : 0)
    }

    /// UIKit's rounded-rect text field: its height and its text padding
    private static let boxHeight: CGFloat = 34
    private static let boxTextPadding: CGFloat = 7
    private static let chevronSpacing: CGFloat = 6
    /// The borderless button's margin above and below its title
    private static let borderlessInset: CGFloat = 10
    private static let boxBorderColor = UIColor { traits in
        UIColor(white: traits.userInterfaceStyle == .dark ? 0.2 : 0.8, alpha: 1)
    }

    // MARK: - Internal (headless)

    /// Invisible anchor of the headless menu. On iOS 17.4+ it presents the
    /// system menu (`performPrimaryAction()`); before that it only marks the
    /// spot for the popover fallback.
    private var headlessMenuButton: PCMenuButton?
    private var headlessMenuVC: UIViewController?
    private var headlessPresentationToken: Int = 0
    /// An option was picked while the headless system menu was open.
    private var headlessSelectedWhileOpen = false

    private var parsedOptions: [PCSelectionMenuOption] = []
    private let menuImages = PCMenuImageState()

    private var displayTitle: String {
        let opts = parsedOptions
        if !selectedData.isEmpty, let opt = opts.first(where: { $0.data == selectedData }) {
            return opt.label
        }
        // No placeholder: nothing, as a SwiftUI Picker with no matching
        // selection shows only its chevron. UIKit has no translated
        // "Select" to fall back on.
        return placeholder ?? ""
    }

    // MARK: - Init

    public override init(frame: CGRect) {
        super.init(frame: frame)
        setup()
    }

    public required init?(coder: NSCoder) {
        super.init(coder: coder)
        setup()
    }

    private func setup() {
        backgroundColor = .clear
        updateEnabled()
        // The anchor (inline button or headless menu button) is installed when
        // the anchorMode prop arrives, so an embedded menu never creates the
        // headless button.
        sync()
    }

    private func updateEnabled() {
        let disabled = (interactivity == "disabled")
        alpha = disabled ? 0.5 : 1.0
        isUserInteractionEnabled = !disabled
        accessibilityTraits = disabled ? [.notEnabled] : [.button]
        if disabled {
            dismissHeadlessIfNeeded()
        }
    }

    // MARK: - Inline vs headless

    private func updateAnchorMode() {
        if anchorMode == "inline" {
            dismissHeadlessIfNeeded()
            uninstallHeadlessIfNeeded()
            installInlineIfNeeded()
            sync()
        } else {
            uninstallInlineIfNeeded()
            installHeadlessIfNeeded()
            sync()
        }
    }

    private func sync() {
        // Update the button title (and the boxed field's value color)
        applyInlineStyle()

        // Rebuild the UIMenu with current options (and update it if it's open)
        rebuildMenu()

        invalidateIntrinsicContentSize()
        setNeedsLayout()
    }

    // MARK: - Inline (UIKit-based)

    private func installInlineIfNeeded() {
        guard menuButton == nil else { return }

        let button = UIButton(configuration: .plain())
        button.showsMenuAsPrimaryAction = true
        button.changesSelectionAsPrimaryAction = false

        addSubview(button)
        menuButton = button

        // Long labels and messages wrap, as on TextField. The button carries
        // the label for VoiceOver, so the caption isn't read a second time.
        captionLabel.numberOfLines = 0
        captionLabel.isAccessibilityElement = false
        footerLabel.numberOfLines = 0
        addSubview(captionLabel)
        addSubview(footerLabel)

        applyInlineStyle()
        applyFieldText()
        rebuildMenu()
    }

    /// The embedded button's look: a borderless pop-up button (the tint
    /// colored title and chevron; in the secondary label color in a form
    /// row), or a field box (the value in the label
    /// color, the placeholder in the placeholder color, a gray chevron at the
    /// trailing edge).
    private func applyInlineStyle() {
        guard let button = menuButton else { return }
        let chevron = UIImage(systemName: "chevron.up.chevron.down")
        var chevronSymbol = UIImage.SymbolConfiguration(scale: .small)

        var config = UIButton.Configuration.plain()
        config.title = displayTitle.isEmpty ? nil : displayTitle
        // A value too long for the field's width wraps onto more lines, as
        // a pop-up button's title does, rather than being cut off
        config.titleLineBreakMode = .byWordWrapping
        let hasValue = !selectedData.isEmpty && parsedOptions.contains { $0.data == selectedData }
        // The title's body font, capped as TextField caps its text
        let cappedFont = maxFontSizeMultiplier >= 1
            ? PCFieldSupport.scaledFont(
                .body, maxFontSizeMultiplier: maxFontSizeMultiplier, traits: traitCollection)
            : nil
        // Borderless, the placeholder is in the placeholder color, as a
        // TextField's beside it, so an empty picker doesn't read as answered;
        // the chevron keeps the tint (a form row's gray), which says the
        // field opens a menu
        let placeholderTitle = !boxed && !hasValue
        if cappedFont != nil || placeholderTitle {
            config.titleTextAttributesTransformer = UIConfigurationTextAttributesTransformer { attributes in
                var title = attributes
                if let cappedFont { title.font = cappedFont }
                if placeholderTitle { title.foregroundColor = .placeholderText }
                return title
            }
        }
        if let cappedFont {
            chevronSymbol = UIImage.SymbolConfiguration(font: cappedFont, scale: .small)
        }
        if boxed {
            config.baseForegroundColor = hasValue ? .label : .placeholderText
            // UIKit's rounded-rect field: a hairline border, white 0.8
            // (light) / 0.2 (dark), on the system background
            config.background.backgroundColor = containerColor ?? .systemBackground
            config.background.strokeColor = errorOutline ? errorTint : Self.boxBorderColor
            config.background.strokeWidth = errorOutline ? 1 : 1 / max(1, traitCollection.displayScale)
            config.background.cornerRadius = 5
            config.cornerStyle = .fixed

            let imageView = chevronView ?? UIImageView()
            imageView.image = chevron
            imageView.preferredSymbolConfiguration = chevronSymbol
            imageView.tintColor = .secondaryLabel
            imageView.isUserInteractionEnabled = false
            if chevronView == nil {
                addSubview(imageView)
                chevronView = imageView
            }
            config.contentInsets = NSDirectionalEdgeInsets(
                top: 6,
                leading: horizontalPadding,
                bottom: 6,
                trailing: horizontalPadding + imageView.intrinsicContentSize.width + Self.chevronSpacing
            )
            button.contentHorizontalAlignment = .leading
        } else {
            chevronView?.removeFromSuperview()
            chevronView = nil
            // A form row's value and chevron are in the secondary label
            // color, as the other rows' values: SwiftUI's Picker in a Form
            // (iOS 18.5, 26.5; only an explicit .menu style is tinted)
            config.baseForegroundColor = formRow ? .secondaryLabel : .tintColor
            if let containerColor {
                config.background.backgroundColor = containerColor
            }
            config.image = chevron
            config.preferredSymbolConfigurationForImage = chevronSymbol
            config.imagePlacement = .trailing
            config.imagePadding = borderlessImagePadding
            config.contentInsets = NSDirectionalEdgeInsets(
                top: Self.borderlessInset, leading: horizontalPadding,
                bottom: Self.borderlessInset, trailing: horizontalPadding)
            button.contentHorizontalAlignment = .leading
        }
        button.configuration = config
        styledAsFormRow = formRow
        applyFieldAccessibility()
        invalidateIntrinsicContentSize()
        setNeedsLayout()
    }

    /// The menu button is the field's one accessibility element, and the view
    /// E2E tests find by testID: labeled by its title, or by spokenLabel with
    /// the title as its value
    private func applyFieldAccessibility() {
        guard let button = menuButton else { return }
        button.accessibilityIdentifier = fieldTestID.isEmpty ? nil : fieldTestID
        // Labeled as TextField is: accessibilityLabel, else the label
        let spoken = spokenLabel.isEmpty ? label : spokenLabel
        if spoken.isEmpty {
            button.accessibilityLabel = nil
            button.accessibilityValue = nil
        } else {
            button.accessibilityLabel = spoken
            button.accessibilityValue = displayTitle.isEmpty ? nil : displayTitle
        }
        // An error listed under a FormSection's card is read after the value
        button.accessibilityHint = PCFieldSupport.footer(
            errorState: errorState,
            errorText: errorText,
            errorTextDisplay: errorTextDisplay,
            supportingText: supportingText
        ).hint
        // Disabled, the host dims the field and takes no touches, but it is
        // not an accessibility element: the button says so itself (VoiceOver
        // "dimmed"). Not isEnabled, which would dim the title a second time.
        let disabled = interactivity == "disabled"
        button.isUserInteractionEnabled = !disabled
        if disabled {
            button.accessibilityTraits.insert(.notEnabled)
        } else {
            button.accessibilityTraits.remove(.notEnabled)
        }
    }

    private func uninstallInlineIfNeeded() {
        guard let button = menuButton else { return }
        button.removeFromSuperview()
        menuButton = nil
        chevronView?.removeFromSuperview()
        chevronView = nil
        captionLabel.removeFromSuperview()
        footerLabel.removeFromSuperview()
    }

    // MARK: - Field text (label and supporting line, as on TextField)

    /// The label and the line below the field: their text, fonts, colors and
    /// whether the label stays in its leading column.
    private func applyFieldText() {
        guard menuButton != nil else { return }
        let bodyFont = PCFieldSupport.scaledFont(
            .body, maxFontSizeMultiplier: maxFontSizeMultiplier, traits: traitCollection)
        // A rounded-rect menu in a FormSection keeps the leading column
        let placement = labelPlacement == "formRow" ? (boxed ? "leading" : "") : labelPlacement
        leadingLabel = PCFieldSupport.keepsLeadingLabel(
            label: label,
            placement: placement,
            fallback: leadingFallback,
            columnWidth: leadingColumnWidth,
            font: bodyFont,
            traits: traitCollection
        )
        captionLabel.text = label
        captionLabel.isHidden = label.isEmpty
        // A caption above in the subheadline style; a list row's label (a
        // leading column or a form row) in the body style
        let rowLabel = leadingLabel || formRow
        captionLabel.font = rowLabel
            ? bodyFont
            : PCFieldSupport.scaledFont(
                .subheadline, maxFontSizeMultiplier: maxFontSizeMultiplier, traits: traitCollection)
        captionLabel.textColor = showsError ? errorTint : (rowLabel ? .label : .secondaryLabel)

        let message = PCFieldSupport.footer(
            errorState: errorState,
            errorText: errorText,
            errorTextDisplay: errorTextDisplay,
            supportingText: supportingText
        ).message
        PCFieldSupport.applyFooter(
            footerLabel, message: message, reserved: reserveSupportingText, testID: supportingTextTestID)
        footerLabel.font = PCFieldSupport.scaledFont(
            .footnote, maxFontSizeMultiplier: maxFontSizeMultiplier, traits: traitCollection)
        footerLabel.textColor = showsError ? errorTint : .secondaryLabel

        // A label or placement change can make (or unmake) a form row
        if !boxed, styledAsFormRow != formRow {
            applyInlineStyle()
        }

        applyFieldAccessibility()
        invalidateIntrinsicContentSize()
        setNeedsLayout()
        onNeedsRemeasure?()
    }

    private func rebuildMenu() {
        guard menuButton != nil || headlessMenuButton != nil else { return }
        let menu = (interactivity == "disabled" || parsedOptions.isEmpty) ? nil : buildMenu()
        menuButton?.menu = menu
        // The headless menu shows the options as they were when it opened. A
        // pick rebuilds it (selectedData) while it is closing, and a closing
        // menu is left alone.
        headlessMenuButton?.setMenu(menu, updatingVisibleMenu: false)
    }

    /// A single-selection system menu of the options, with their subtitles and
    /// icons. The system draws its checkmark on the selected option. Selection
    /// stays controlled by the `selected` prop: the menu is rebuilt when it
    /// changes, so the button's changesSelectionAsPrimaryAction stays off.
    private func buildMenu() -> UIMenu {
        let opts = parsedOptions
        let items = opts.enumerated().map { idx, opt in
            PCMenuItem(
                index: idx,
                id: String(idx),
                title: opt.label,
                subtitle: opt.subtitle,
                icon: opt.icon,
                disabled: opt.disabled,
                state: (!selectedData.isEmpty && opt.data == selectedData) ? "on" : "off"
            )
        }
        return PCMenuSupport.menu(
            title: "",
            options: .singleSelection,
            items: items,
            imageState: menuImages,
            onImageLoaded: { [weak self] in self?.rebuildMenu() },
            handler: { [weak self] item in
                guard let self, item.index < opts.count else { return }
                let opt = opts[item.index]
                guard self.interactivity != "disabled",
                      self.parsedOptions.contains(where: { $0.data == opt.data && !$0.disabled }) else { return }
                // A pick from the headless system menu isn't a dismissal to report
                if self.anchorMode != "inline" { self.headlessSelectedWhileOpen = true }
                self.onSelect?(item.index, opt.label, opt.data)
                // UIKit may check the picked action itself. Rebuild from
                // the controlled value once the action has finished.
                DispatchQueue.main.async { [weak self] in self?.sync() }
            }
        )
    }

    override public func layoutSubviews() {
        super.layoutSubviews()
        guard let button = menuButton else { return }
        // The button takes the view's size (an app's style height or width
        // included) less the label and the line below, so a tap anywhere on
        // the field opens the menu and the view found by testID is the whole
        // field. The borderless button's title and chevron stay at its
        // leading edge, centered vertically.
        let m = fieldMetrics(width: bounds.width)
        let rtl = pcIsRightToLeft
        captionLabel.textAlignment = pcNaturalTextAlignment
        footerLabel.textAlignment = pcNaturalTextAlignment
        // Leading-edge x positions, mirrored right to left
        func place(_ x: CGFloat, _ width: CGFloat) -> CGFloat {
            rtl ? bounds.width - x - width : x
        }
        if formRow {
            layoutFormRow(m, place: place)
            return
        }
        let x = m.fieldOffset
        let fieldWidth = max(0, bounds.width - x)
        // The field takes the height the view has beyond the label and line
        let fieldHeight = max(0, bounds.height - (m.total - m.fieldHeight))
        var fieldY: CGFloat
        if m.leading {
            // Label column and field side by side, centered on the taller one
            let rowHeight = max(fieldHeight, m.captionHeight)
            captionLabel.frame = CGRect(
                x: place(0, leadingColumnWidth),
                y: (rowHeight - m.captionHeight) / 2,
                width: leadingColumnWidth,
                height: m.captionHeight
            )
            fieldY = (rowHeight - fieldHeight) / 2
        } else {
            fieldY = 0
            if m.captionHeight > 0 {
                captionLabel.frame = CGRect(x: 0, y: m.topMargin, width: bounds.width, height: m.captionHeight)
                fieldY = m.topMargin + m.captionHeight + m.captionGap
            }
        }
        button.frame = CGRect(x: place(x, fieldWidth), y: fieldY, width: fieldWidth, height: fieldHeight)
        if m.footerHeight > 0 {
            let fieldBottom = m.leading ? max(fieldHeight, m.captionHeight) : fieldY + fieldHeight
            footerLabel.frame = CGRect(
                x: place(x, fieldWidth),
                y: fieldBottom + PCFieldSupport.footerSpacing,
                width: fieldWidth,
                height: m.footerHeight
            )
        }
        if boxed {
            // The chevron at the box's trailing edge
            if let chevron = chevronView {
                let size = chevron.intrinsicContentSize
                let field = button.frame
                chevron.frame = CGRect(
                    x: rtl ? field.minX + horizontalPadding : field.maxX - horizontalPadding - size.width,
                    y: field.minY + (field.height - size.height) / 2,
                    width: size.width,
                    height: size.height
                )
            }
        }
    }

    /// A FormSection row as a native form picker (see formRow). The button
    /// is only as wide as the value and chevron, so the menu opens from them.
    private func layoutFormRow(_ m: FieldMetrics, place: (CGFloat, CGFloat) -> CGFloat) {
        guard let button = menuButton else { return }
        let fieldHeight = max(0, bounds.height - (m.total - m.fieldHeight))
        let buttonWidth = max(0, min(m.fieldWidth, bounds.width - m.fieldOffset))
        var rowBottom: CGFloat
        if m.trailing {
            // Side by side, centered on the taller; the value at the trailing edge
            let rowHeight = max(fieldHeight, m.captionHeight)
            let captionWidth = max(0, min(m.captionWidth, bounds.width - buttonWidth - Self.formRowSpacing))
            captionLabel.frame = CGRect(
                x: place(0, captionWidth),
                y: (rowHeight - m.captionHeight) / 2,
                width: captionWidth,
                height: m.captionHeight
            )
            button.frame = CGRect(
                x: place(bounds.width - buttonWidth, buttonWidth),
                y: (rowHeight - fieldHeight) / 2,
                width: buttonWidth,
                height: fieldHeight
            )
            rowBottom = rowHeight
        } else {
            // The label across the row, the value under it
            captionLabel.frame = CGRect(x: 0, y: m.topMargin, width: bounds.width, height: m.captionHeight)
            let fieldY = m.topMargin + m.captionHeight + m.captionGap
            button.frame = CGRect(
                x: place(m.fieldOffset, buttonWidth), y: fieldY, width: buttonWidth, height: fieldHeight)
            rowBottom = fieldY + fieldHeight
        }
        if m.footerHeight > 0 {
            footerLabel.frame = CGRect(
                x: 0,
                y: rowBottom + PCFieldSupport.footerSpacing,
                width: bounds.width,
                height: m.footerHeight
            )
        }
    }

    // MARK: - Headless

    private func installHeadlessIfNeeded() {
        guard headlessMenuButton == nil else { return }

        // An invisible button over the view's bounds anchors the system menu.
        // Touches pass through the headless view (see hitTest), so only the
        // `visible` prop opens it.
        let button = PCMenuButton(type: .custom)
        button.translatesAutoresizingMaskIntoConstraints = false
        button.backgroundColor = .clear
        button.isAccessibilityElement = false
        button.onMenuOpen = { [weak self] in
            self?.headlessSelectedWhileOpen = false
        }
        button.onMenuClose = { [weak self] in
            guard let self else { return }
            let selected = self.headlessSelectedWhileOpen
            self.headlessSelectedWhileOpen = false
            // Dismissed without a pick while still meant to be open: ask to close.
            // A close requested through `visible` isn't reported back.
            if !selected && self.visible == "open" {
                logger.debug("headless system menu dismissed -> requestClose")
                self.onRequestClose?()
            }
        }

        addSubview(button)
        NSLayoutConstraint.activate([
            button.topAnchor.constraint(equalTo: topAnchor),
            button.bottomAnchor.constraint(equalTo: bottomAnchor),
            button.leadingAnchor.constraint(equalTo: leadingAnchor),
            button.trailingAnchor.constraint(equalTo: trailingAnchor),
        ])

        headlessMenuButton = button
        rebuildMenu()
    }

    private func uninstallHeadlessIfNeeded() {
        guard let button = headlessMenuButton else { return }
        headlessMenuButton = nil
        button.dismissMenu()
        button.removeFromSuperview()
    }

    public override func hitTest(_ point: CGPoint, with event: UIEvent?) -> UIView? {
        // Headless: the view is only an anchor, never a touch target.
        guard anchorMode == "inline" else { return nil }
        return super.hitTest(point, with: event)
    }

    public override func didMoveToWindow() {
        super.didMoveToWindow()
        // A menu asked for before the view was on screen opens now.
        if window != nil, visible == "open" { updatePresentation() }
        // The boxed field's hairline needs the screen's scale
        if window != nil, boxed { applyInlineStyle() }
    }

    // The button fills the view, so the view must follow the title's size
    // when the text size changes while the app runs, or the title truncates
    public override func traitCollectionDidChange(_ previousTraitCollection: UITraitCollection?) {
        super.traitCollectionDidChange(previousTraitCollection)
        guard menuButton != nil,
              previousTraitCollection?.preferredContentSizeCategory != traitCollection.preferredContentSizeCategory
        else { return }
        // The label, the line below and a capped title take the new size
        applyFieldText()
        if maxFontSizeMultiplier >= 1 { applyInlineStyle() }
        // The button gets the new traits after this view: measure it then
        DispatchQueue.main.async { [weak self] in
            guard let self else { return }
            self.applyFieldText()
            self.menuButton?.layoutIfNeeded()
            self.invalidateIntrinsicContentSize()
            self.setNeedsLayout()
            self.onNeedsRemeasure?()
        }
    }

    private func nearestViewController() -> UIViewController? {
        var r: UIResponder? = self
        while let next = r?.next {
            if let vc = next as? UIViewController { return vc }
            r = next
        }
        return nil
    }

    // MARK: - Headless presentation

    private func updatePresentation() {
        guard anchorMode != "inline" else { return }
        headlessPresentationToken += 1

        if visible == "open" && interactivity != "disabled" {
            if PCMenuButton.canPresentMenuProgrammatically {
                presentSystemMenuIfNeeded(token: headlessPresentationToken)
            } else {
                presentHeadlessMenuIfNeeded(token: headlessPresentationToken)
            }
        } else {
            dismissHeadlessIfNeeded()
        }
    }

    private func dismissHeadlessIfNeeded() {
        if let button = headlessMenuButton, button.isMenuVisible {
            button.dismissMenu()
        }
        guard let vc = headlessMenuVC else { return }
        headlessMenuVC = nil
        vc.dismiss(animated: true)
    }

    /// iOS 17.4+: the system menu, opened from the invisible anchor button with
    /// `UIControl.performPrimaryAction()`.
    private func presentSystemMenuIfNeeded(token: Int) {
        guard let button = headlessMenuButton, !parsedOptions.isEmpty else { return }

        // Next run loop turn, so the anchor has its final frame.
        DispatchQueue.main.async { [weak self] in
            guard let self else { return }
            guard self.headlessPresentationToken == token else { return }
            guard self.visible == "open", self.anchorMode != "inline" else { return }
            guard self.interactivity != "disabled" else { return }
            guard self.window != nil, !button.isMenuVisible else { return }

            logger.debug("presentSystemMenuIfNeeded: presenting \(self.parsedOptions.count) options")
            self.layoutIfNeeded()
            self.rebuildMenu()
            button.presentMenu()
        }
    }

    /// Before iOS 17.4 UIKit has no public way to open a menu without a touch,
    /// so modal mode shows a popover styled like a system menu.
    private func presentHeadlessMenuIfNeeded(token: Int) {
        guard headlessMenuButton != nil else { return }
        guard let vc = nearestViewController() else { return }

        let opts = parsedOptions
        guard !opts.isEmpty else { return }

        logger.debug("presentHeadlessMenuIfNeeded: scheduling presentation with \(opts.count) options")
        DispatchQueue.main.asyncAfter(deadline: .now() + PCConstants.headlessPresentationDelay) { [weak self] in
            guard let self else { return }
            guard self.headlessPresentationToken == token else { return }
            guard self.visible == "open" else { return }
            guard self.anchorMode != "inline" else { return }
            guard self.interactivity != "disabled" else { return }
            guard self.headlessMenuVC == nil else { return }
            guard self.window != nil else { return }

            let selectedIndex = self.selectedData.isEmpty
                ? nil
                : opts.firstIndex(where: { $0.data == self.selectedData })
            // Like a system menu, every row reserves the checkmark column when one is shown.
            let reservesCheckmark = selectedIndex != nil

            let menuVC = PCMenuViewController(
                options: opts,
                selectedIndex: selectedIndex,
                onSelect: { [weak self] idx in
                    guard let self else { return }
                    let opt = opts[idx]
                    guard self.interactivity != "disabled",
                          self.parsedOptions.contains(where: { $0.data == opt.data && !$0.disabled }) else { return }
                    logger.debug("headless menu selected: index=\(idx)")
                    self.onSelect?(idx, opt.label, opt.data)
                },
                onCancel: { [weak self] in
                    logger.debug("headless menu cancelled")
                    self?.onRequestClose?()
                },
                onDismiss: { [weak self] in
                    self?.headlessMenuVC = nil
                }
            )

            // Calculate menu position relative to source view
            let sourceFrame = self.convert(self.bounds, to: vc.view)
            let screenBounds = vc.view.bounds
            let spacing: CGFloat = 8

            // Adaptive width (wider at accessibility sizes), clamped to the screen.
            let category = self.traitCollection.preferredContentSizeCategory
            let menuWidth = min(
                PCConstants.popoverWidth(forCategory: category),
                screenBounds.width - 32
            )

            // Measure the real (possibly multi-line) content height so the
            // container fits its rows instead of clipping or leaving gaps.
            let contentHeight = opts.reduce(PCConstants.popoverVerticalPadding) { partial, opt in
                partial + PCConstants.popoverRowHeight(
                    forLabel: opt.label,
                    width: menuWidth,
                    reservesCheckmark: reservesCheckmark
                )
            }
            // Allow taller menus at accessibility sizes; otherwise keep them compact.
            let maxHeight = category.isAccessibilityCategory
                ? max(PCConstants.popoverMaxHeight, screenBounds.height - 120)
                : PCConstants.popoverMaxHeight
            let popoverHeight = min(contentHeight, maxHeight)

            // Check if menu fits below the source view
            let firstRowHeight = PCConstants.popoverRowHeight(
                forLabel: opts[0].label,
                width: menuWidth,
                reservesCheckmark: reservesCheckmark
            )
            let wouldExtendBeyondBottom = sourceFrame.maxY + spacing + popoverHeight > screenBounds.maxY - 20

            var menuY: CGFloat
            if wouldExtendBeyondBottom {
                // Position above the source view (no overlap offset)
                menuY = sourceFrame.minY - spacing - popoverHeight
            } else {
                // Position below, but shift up by one row to overlap trigger (like system menu)
                menuY = sourceFrame.maxY + spacing - firstRowHeight
            }

            // Keep the menu fully on screen vertically (tall menus at large
            // Dynamic Type sizes can otherwise run off the top or bottom).
            let topMargin = vc.view.safeAreaInsets.top + spacing
            let bottomLimit = screenBounds.maxY - vc.view.safeAreaInsets.bottom - spacing - popoverHeight
            menuY = min(max(menuY, topMargin), max(topMargin, bottomLimit))

            // Center horizontally, but keep within screen bounds
            var menuX = sourceFrame.midX - menuWidth / 2
            menuX = max(16, min(menuX, screenBounds.maxX - menuWidth - 16))

            let menuFrame = CGRect(
                x: menuX,
                y: menuY,
                width: menuWidth,
                height: popoverHeight
            )

            menuVC.modalPresentationStyle = .overCurrentContext
            menuVC.modalTransitionStyle = .crossDissolve
            menuVC.menuFrame = menuFrame

            self.headlessMenuVC = menuVC
            vc.present(menuVC, animated: true)
            self.haptics.prepare(in: self)
        }
    }

    // MARK: - Sizing

    /// Where the parts of the embedded field go at a width (0: the field's
    /// own width, its value on one line)
    private struct FieldMetrics {
        /// The button's width with its title on one line, and its height
        var fieldWidth: CGFloat
        var fieldHeight: CGFloat
        var captionHeight: CGFloat
        /// The caption on one line, for the field's own width
        var captionWidth: CGFloat
        var footerHeight: CGFloat
        var leading: Bool
        /// A form row with the label and the value on one line
        var trailing: Bool = false
        /// The x of the field (and the line below): after a leading column
        var fieldOffset: CGFloat
        /// Above a stacked label: the button's own margin above its title
        var topMargin: CGFloat
        /// Between a caption above and the field
        var captionGap: CGFloat
        /// Below everything: a stacked form row's margin under its value
        var bottomMargin: CGFloat = 0
        var total: CGFloat {
            let beside = leading || trailing
            var height = beside ? max(fieldHeight, captionHeight) : fieldHeight
            if captionHeight > 0 && !beside { height += topMargin + captionHeight + captionGap }
            if footerHeight > 0 { height += footerHeight + PCFieldSupport.footerSpacing }
            return height + bottomMargin
        }
    }

    private func fieldMetrics(width: CGFloat) -> FieldMetrics {
        if formRow { return formRowMetrics(width: width) }
        let leading = leadingLabel
        let offset = leading ? leadingColumnWidth + PCFieldSupport.leadingSpacing : 0
        let field = inlineSize(width: width > 0 ? max(1, width - offset) : 0)
        // The caption: in its column, else across the field's width (its own
        // width on one line before the view has one)
        let unbounded = CGSize(width: CGFloat.greatestFiniteMagnitude, height: .greatestFiniteMagnitude)
        let captionOneLine = label.isEmpty ? 0 : ceil(captionLabel.sizeThatFits(unbounded).width)
        let ownWidth = width > 0 ? width : max(offset + field.width, leading ? 0 : captionOneLine)
        let captionWidth = leading ? leadingColumnWidth : ownWidth
        let captionHeight = label.isEmpty
            ? 0
            : ceil(captionLabel.sizeThatFits(CGSize(width: max(1, captionWidth), height: .greatestFiniteMagnitude)).height)
        let footerHeight = PCFieldSupport.footerHeight(
            footerLabel, width: max(1, ownWidth - offset), reserved: reserveSupportingText)
        // A stacked borderless row keeps the button's margin above the label,
        // and the button's own margin is the space below it
        let stacked = stackedRow && captionHeight > 0
        return FieldMetrics(
            fieldWidth: field.width,
            fieldHeight: field.height,
            captionHeight: captionHeight,
            captionWidth: captionOneLine,
            footerHeight: footerHeight,
            leading: leading,
            fieldOffset: offset,
            topMargin: stacked ? Self.borderlessInset : 0,
            captionGap: stacked ? 0 : PCFieldSupport.captionSpacing
        )
    }

    /// A form row (see formRow): the label and value on one line when they
    /// fit, as SwiftUI lays them out, and never at an accessibility text size
    private func formRowMetrics(width: CGFloat) -> FieldMetrics {
        let unbounded = CGSize(width: CGFloat.greatestFiniteMagnitude, height: .greatestFiniteMagnitude)
        let captionNatural = captionLabel.sizeThatFits(unbounded)
        let captionOneLine = ceil(captionNatural.width)
        let natural = inlineSize()
        let accessibilitySize = traitCollection.preferredContentSizeCategory.isAccessibilityCategory
        let oneLine = captionOneLine + Self.formRowSpacing + natural.width
        if !accessibilitySize && (width <= 0 || oneLine <= width) {
            let ownWidth = width > 0 ? width : oneLine
            return FieldMetrics(
                fieldWidth: natural.width,
                fieldHeight: natural.height,
                captionHeight: ceil(captionNatural.height),
                captionWidth: captionOneLine,
                footerHeight: PCFieldSupport.footerHeight(
                    footerLabel, width: max(1, ownWidth), reserved: reserveSupportingText),
                leading: false,
                trailing: true,
                fieldOffset: ownWidth - natural.width,
                topMargin: 0,
                captionGap: 0
            )
        }
        // The value under the label, indented, wrapping when it's too long;
        // the label keeps the button's margin above it, and the button's own
        // margin is the space between them. SwiftUI's row is taller: a gap
        // that grows with the text size and more room under the value
        // (measured on iOS 26 at the Large and the largest sizes).
        let indent = Self.formRowValueIndent
        let metrics = UIFontMetrics(forTextStyle: .body)
        let gap = max(0, metrics.scaledValue(for: 3, compatibleWith: traitCollection) - 3)
        let field = inlineSize(width: width > 0 ? max(1, width - indent) : 0)
        let ownWidth = width > 0 ? width : max(captionOneLine, indent + field.width)
        let captionHeight = ceil(
            captionLabel.sizeThatFits(CGSize(width: max(1, ownWidth), height: .greatestFiniteMagnitude)).height)
        return FieldMetrics(
            fieldWidth: field.width,
            fieldHeight: field.height,
            captionHeight: captionHeight,
            captionWidth: captionOneLine,
            footerHeight: PCFieldSupport.footerHeight(
                footerLabel, width: max(1, ownWidth), reserved: reserveSupportingText),
            leading: false,
            fieldOffset: indent,
            topMargin: Self.borderlessInset,
            captionGap: gap,
            bottomMargin: Self.formRowStackedBottom
        )
    }

    /// The field's size: the button's, with the label beside or above it and
    /// the line below. Given a `width`, the height is the one the wrapped
    /// title, label and message need there.
    private func fieldSize(width: CGFloat = 0) -> CGSize {
        let m = fieldMetrics(width: width)
        let ownWidth = m.leading || m.trailing || m.captionHeight == 0
            ? m.fieldOffset + m.fieldWidth
            : max(m.fieldOffset + m.fieldWidth, m.captionWidth)
        return CGSize(width: ceil(ownWidth), height: ceil(m.total))
    }

    /// The embedded button's size: its content with the title on one line,
    /// at least `minFieldHeight` tall (by default 44pt borderless, UIKit's
    /// 34pt rounded rect boxed). Given a narrower `width`, the height is the
    /// one the wrapped title needs there.
    private func inlineSize(width: CGFloat = 0) -> CGSize {
        let minimum = minFieldHeight > 0
            ? minFieldHeight
            : (boxed ? Self.boxHeight : PCConstants.minTouchTargetHeight)
        guard let button = menuButton else { return CGSize(width: 0, height: minimum) }
        let fitted = button.intrinsicContentSize
        var height = fitted.height
        if width > 0, width < fitted.width {
            height = max(height, button.sizeThatFits(CGSize(width: width, height: .greatestFiniteMagnitude)).height)
        }
        return CGSize(width: ceil(fitted.width), height: max(ceil(height), minimum))
    }

    public override func sizeThatFits(_ size: CGSize) -> CGSize {
        if anchorMode != "inline" { return CGSize(width: size.width, height: 1) }
        return fieldSize()
    }

    public override var intrinsicContentSize: CGSize {
        if anchorMode != "inline" {
            return CGSize(width: UIView.noIntrinsicMetric, height: 1)
        }
        return fieldSize()
    }

    /// Called by the measuring pipeline to get the size for Yoga layout: the
    /// width of the field with its value on one line (Yoga clamps it to the
    /// space there is), and the height at the given width.
    /// Headless mode returns zero so Yoga reserves nothing.
    @objc public func sizeForLayout(withConstrainedTo constrainedSize: CGSize) -> CGSize {
        guard anchorMode == "inline" else { return .zero }
        return fieldSize(width: constrainedSize.width)
    }
}

// MARK: - Glass Menu Cell

private class PCGlassMenuCell: UITableViewCell {
    static let reuseIdentifier = "PCGlassMenuCell"

    /// Custom multi-line label. We avoid the legacy `textLabel` because it
    /// defaults to a single line and does not drive self-sizing reliably, which
    /// caused rows to overlap at large Dynamic Type sizes.
    let menuLabel = UILabel()

    /// Leading checkmark on the selected row, as in a system single-selection menu.
    private let checkmarkView = UIImageView()
    private var labelLeadingToContent: NSLayoutConstraint!
    private var labelLeadingToCheckmark: NSLayoutConstraint!

    override init(style: UITableViewCell.CellStyle, reuseIdentifier: String?) {
        super.init(style: style, reuseIdentifier: reuseIdentifier)
        setupCell()
    }

    required init?(coder: NSCoder) {
        super.init(coder: coder)
        setupCell()
    }

    private func setupCell() {
        backgroundColor = .clear
        contentView.backgroundColor = .clear
        selectionStyle = .none

        menuLabel.font = .preferredFont(forTextStyle: .body)
        menuLabel.adjustsFontForContentSizeCategory = true
        menuLabel.numberOfLines = 0
        menuLabel.translatesAutoresizingMaskIntoConstraints = false
        contentView.addSubview(menuLabel)

        checkmarkView.image = UIImage(
            systemName: "checkmark",
            withConfiguration: PCConstants.popoverCheckmarkConfiguration
        )
        checkmarkView.tintColor = .label
        checkmarkView.contentMode = .center
        checkmarkView.translatesAutoresizingMaskIntoConstraints = false
        checkmarkView.setContentHuggingPriority(.required, for: .horizontal)
        checkmarkView.setContentCompressionResistancePriority(.required, for: .horizontal)
        contentView.addSubview(checkmarkView)

        let v = PCConstants.popoverRowVerticalPadding / 2
        let h = PCConstants.popoverRowHorizontalInset
        labelLeadingToContent = menuLabel.leadingAnchor.constraint(
            equalTo: contentView.leadingAnchor, constant: h)
        labelLeadingToCheckmark = menuLabel.leadingAnchor.constraint(
            equalTo: checkmarkView.trailingAnchor, constant: PCConstants.popoverCheckmarkSpacing)
        // Center the label and let it grow the row vertically. The min-height
        // constraint guarantees the 44pt touch target for short labels, while
        // the >= top / <= bottom pair lets tall (wrapped) labels expand the row.
        NSLayoutConstraint.activate([
            menuLabel.topAnchor.constraint(greaterThanOrEqualTo: contentView.topAnchor, constant: v),
            menuLabel.bottomAnchor.constraint(lessThanOrEqualTo: contentView.bottomAnchor, constant: -v),
            menuLabel.centerYAnchor.constraint(equalTo: contentView.centerYAnchor),
            labelLeadingToContent,
            checkmarkView.leadingAnchor.constraint(equalTo: contentView.leadingAnchor, constant: h),
            checkmarkView.firstBaselineAnchor.constraint(equalTo: menuLabel.firstBaselineAnchor),
            menuLabel.trailingAnchor.constraint(equalTo: contentView.trailingAnchor, constant: -h),
            contentView.heightAnchor.constraint(greaterThanOrEqualToConstant: PCConstants.popoverRowHeightMin),
        ])
    }

    /// `reservesCheckmark` indents every row when the menu has a selection, so labels
    /// stay aligned; only the selected row shows the checkmark.
    func configure(label: String, selected: Bool, disabled: Bool, reservesCheckmark: Bool) {
        menuLabel.text = label
        checkmarkView.isHidden = !selected
        labelLeadingToContent.isActive = !reservesCheckmark
        labelLeadingToCheckmark.isActive = reservesCheckmark
        accessibilityTraits = selected ? [.button, .selected] : [.button]
        if disabled { accessibilityTraits.insert(.notEnabled) }
        isUserInteractionEnabled = !disabled
        contentView.alpha = disabled ? 0.5 : 1
    }
}

// MARK: - Custom Menu View Controller (matches SwiftUI Menu appearance)

private class PCMenuViewController: UIViewController, UITableViewDelegate, UITableViewDataSource {
    private let options: [PCSelectionMenuOption]
    private let selectedIndex: Int?
    private let onSelect: (Int) -> Void
    private let onCancel: () -> Void
    private let onDismiss: () -> Void
    private var tableView: UITableView!
    private var menuContainer: UIView!

    var menuFrame: CGRect = .zero

    init(
        options: [PCSelectionMenuOption],
        selectedIndex: Int?,
        onSelect: @escaping (Int) -> Void,
        onCancel: @escaping () -> Void,
        onDismiss: @escaping () -> Void
    ) {
        self.options = options
        self.selectedIndex = selectedIndex
        self.onSelect = onSelect
        self.onCancel = onCancel
        self.onDismiss = onDismiss
        super.init(nibName: nil, bundle: nil)
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) has not been implemented")
    }

    override func viewDidLoad() {
        super.viewDidLoad()

        view.backgroundColor = .clear

        // Tap outside to dismiss
        let tapGesture = UITapGestureRecognizer(target: self, action: #selector(handleBackgroundTap))
        tapGesture.cancelsTouchesInView = false
        view.addGestureRecognizer(tapGesture)

        // Menu container positioned at menuFrame
        menuContainer = UIView(frame: menuFrame)
        menuContainer.backgroundColor = .clear
        menuContainer.layer.cornerRadius = 12
        menuContainer.clipsToBounds = true
        view.addSubview(menuContainer)

        // Use liquid glass on iOS 26+, fall back to system material blur on older
        // versions. UIGlassEffect only exists in the iOS 26 SDK, so the branch is
        // compiled out entirely on older toolchains — same guard as
        // PCLiquidGlass.swift, which keeps the library buildable without Xcode 26.
        let effectView: UIVisualEffectView
        #if compiler(>=6.2)
        if #available(iOS 26, *) {
            let glassEffect = UIGlassEffect()
            glassEffect.isInteractive = true
            effectView = UIVisualEffectView(effect: glassEffect)
        } else {
            let blurEffect = UIBlurEffect(style: .systemMaterial)
            effectView = UIVisualEffectView(effect: blurEffect)
        }
        #else
        let blurEffect = UIBlurEffect(style: .systemMaterial)
        effectView = UIVisualEffectView(effect: blurEffect)
        #endif
        effectView.frame = menuContainer.bounds
        effectView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        menuContainer.addSubview(effectView)

        tableView = UITableView(frame: menuContainer.bounds, style: .plain)
        tableView.delegate = self
        tableView.dataSource = self
        tableView.register(PCGlassMenuCell.self, forCellReuseIdentifier: PCGlassMenuCell.reuseIdentifier)
        tableView.backgroundColor = .clear
        tableView.separatorStyle = .none
        tableView.isScrollEnabled = true
        // Self-sizing rows so labels that wrap at large Dynamic Type sizes get
        // the height they need instead of overlapping a fixed-height row.
        tableView.rowHeight = UITableView.automaticDimension
        tableView.estimatedRowHeight = PCConstants.popoverRowHeight
        tableView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        let verticalPad = PCConstants.popoverVerticalPadding / 2
        tableView.contentInset = UIEdgeInsets(top: verticalPad, left: 0, bottom: verticalPad, right: 0)

        effectView.contentView.addSubview(tableView)
    }

    override func viewDidDisappear(_ animated: Bool) {
        super.viewDidDisappear(animated)
        onDismiss()
    }

    @objc private func handleBackgroundTap(_ gesture: UITapGestureRecognizer) {
        let location = gesture.location(in: view)
        if !menuContainer.frame.contains(location) {
            dismiss(animated: true) { [weak self] in
                self?.onCancel()
            }
        }
    }

    func tableView(_ tableView: UITableView, numberOfRowsInSection section: Int) -> Int {
        return options.count
    }

    func tableView(_ tableView: UITableView, cellForRowAt indexPath: IndexPath) -> UITableViewCell {
        let cell = tableView.dequeueReusableCell(withIdentifier: PCGlassMenuCell.reuseIdentifier, for: indexPath)
        (cell as? PCGlassMenuCell)?.configure(
            label: options[indexPath.row].label,
            selected: indexPath.row == selectedIndex,
            disabled: options[indexPath.row].disabled,
            reservesCheckmark: selectedIndex != nil
        )
        return cell
    }

    func tableView(_ tableView: UITableView, didSelectRowAt indexPath: IndexPath) {
        guard !options[indexPath.row].disabled else { return }
        tableView.deselectRow(at: indexPath, animated: true)
        dismiss(animated: true) { [weak self] in
            self?.onSelect(indexPath.row)
        }
    }
}
