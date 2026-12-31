import UIKit

/// A row of native buttons (`UIButton` with configurations), with optional
/// single / multiple selection shown through the buttons' selected state.
/// Buttons that don't fit can fold into a "…" button with a `UIMenu`
/// (overflow "menu"). In split mode the row is one button joined to a
/// chevron button that opens a `UIMenu` (SplitButton).
@objcMembers
public final class PCButtonGroupView: UIView {
    private struct Item {
        let label: String
        let value: String
        let disabled: Bool
        let icon: PCButtonSupport.Icon
        let accessibilityLabel: String
        let testID: String

        /// What VoiceOver announces for the button.
        var spokenLabel: String { accessibilityLabel.isEmpty ? label : accessibilityLabel }
    }

    // MARK: - Props (set from ObjC++)

    /// ObjC++ sets this as an array of dictionaries; see `rebuild` for keys.
    public var buttons: [Any] = [] { didSet { rebuild() } }

    /// "filled" | "tonal" | "outlined" | "text" | "elevated"
    public var variant: String = "outlined" {
        didSet { if oldValue != variant { applyConfigurations() } }
    }

    /// "xsmall" | "small" | "medium" | "large" | "xlarge"
    public var size: String = "small" {
        didSet { if oldValue != size { applyConfigurations() } }
    }

    /// "" (UIKit default) | "round" | "square"
    public var shape: String = "" {
        didSet { if oldValue != shape { applyConfigurations() } }
    }

    /// Connected groups sit closer together (a hairline gap)
    public var connected: Bool = false {
        didSet { if oldValue != connected { applyLayout() } }
    }

    /// Gap between buttons in points; negative means the default
    public var spacing: CGFloat = -1 {
        didSet { if oldValue != spacing { applyLayout() } }
    }

    /// "none" | "single" | "multiple"
    public var selection: String = "none" {
        didSet { if oldValue != selection { applyConfigurations() } }
    }

    /// Controlled selection by value
    public var selectedValues: [String] = [] {
        didSet { if oldValue != selectedValues { applyConfigurations() } }
    }

    /// "light" | "dark" | "system": the appearance this view and its
    /// subviews draw in (`overrideUserInterfaceStyle`); "system" inherits.
    public var colorScheme: String = "system" {
        didSet { overrideUserInterfaceStyle = PCButtonSupport.interfaceStyle(colorScheme) }
    }

    /// Whether at least one button must stay selected
    public var selectionRequired: Bool = false

    /// "enabled" | "disabled"
    public var interactivity: String = "enabled" {
        didSet {
            // A glass icon's color is drawn into its image while enabled
            if oldValue != interactivity, foregroundColor != nil, PCButtonSupport.colorsGlassIcon(variant) {
                applyConfigurations()
            }
            updateEnabled()
        }
    }

    /// Container color; nil keeps the configuration's color
    public var containerColor: UIColor? {
        didSet { applyConfigurations() }
    }

    /// Label and icon color; nil keeps the configuration's color
    public var foregroundColor: UIColor? {
        didSet { applyConfigurations() }
    }

    /// Label font at the default text size, scaled with Dynamic Type; nil
    /// keeps the configuration's font
    public var labelFont: UIFont? {
        didSet { applyConfigurations() }
    }

    /// Cap on the Dynamic Type scaling of the titles and the SF Symbols (the
    /// split chevron and the overflow "…" included); below 1 = no cap.
    public var maxFontSizeMultiplier: CGFloat = 0 {
        didSet { if oldValue != maxFontSizeMultiplier { applyConfigurations() } }
    }

    /// "none" | "menu" | "wrap" (Android only; the same as "none" here)
    public var overflow: String = "none" {
        didSet {
            guard oldValue != overflow else { return }
            // Folding buttons keep their titles to one line
            applyConfigurations()
        }
    }

    /// Split mode: the first button joined to a chevron button with `menu`.
    public var split: Bool = false {
        didSet { if oldValue != split { rebuild() } }
    }

    /// ObjC++ sets this as an array of dictionaries: the split button's
    /// flattened menu items
    public var menuItems: [Any] = [] {
        didSet {
            splitItems = PCMenuSupport.items(from: menuItems)
            updateSplitMenu()
        }
    }

    /// What VoiceOver announces for the split button's chevron.
    public var menuAccessibilityLabel: String = "" {
        didSet {
            chevronButton?.accessibilityLabel = menuAccessibilityLabel.isEmpty ? nil : menuAccessibilityLabel
            chevronButton?.largeContentTitle = menuAccessibilityLabel.isEmpty ? nil : menuAccessibilityLabel
        }
    }

    /// The split button chevron's accessibilityIdentifier
    public var menuTestID: String = "" {
        didSet { chevronButton?.accessibilityIdentifier = menuTestID.isEmpty ? nil : menuTestID }
    }

    /// The `haptics` prop: PCButtonGroup.mm plays it on a press (an overflow
    /// pick included), the split menu handler on a pick
    public let haptics = PCHaptics()

    // MARK: - Events back to ObjC++

    public var onPress: ((Int, String) -> Void)? // (index, value)
    public var onSelectionChange: (([String]) -> Void)?
    public var onMenuSelect: ((String, String) -> Void)? // (id, title)
    public var onMenuOpen: (() -> Void)?
    public var onMenuClose: (() -> Void)?

    /// Called when content changed after layout (an icon finished loading),
    /// so the Fabric measurement can be refreshed.
    public var onNeedsRemeasure: (() -> Void)?

    // MARK: - Internal

    private let stack = UIStackView()
    private var items: [Item] = []
    private var uiButtons: [UIButton] = []
    private var iconImages: [UIImage?] = []

    /// Split mode: the chevron button after the button, and its menu items.
    private var chevronButton: PCMenuButton?
    private var splitItems: [PCMenuItem] = []
    private let splitMenuImages = PCMenuImageState()
    private let overflowMenuImages = PCMenuImageState()

    /// Overflow "menu": the "…" button that holds the buttons that don't
    /// fit (made the first time it is needed), and how many buttons are
    /// showing (all of them when nil).
    private var overflowButton: PCMenuButton?
    private var visibleCount: Int?
    /// Set when the buttons changed, so the next layout folds them again.
    private var overflowDirty = true

    /// A squeezed row (see squeezedFit): the width of each button on show,
    /// and the buttons (indexes in uiButtons) whose titles truncate on one
    /// line rather than wrap.
    private var fitConstraints: [NSLayoutConstraint] = []
    private var fitViews: [UIView] = []
    private var truncatedTitles: Set<Int> = []

    /// Bumped on every rebuild so late image loads can't touch stale buttons.
    private var rebuildGeneration = 0

    /// Brings the glass back when the group was added under a transparent
    /// ancestor (see PCGlassVisibility).
    private lazy var glassVisibility = PCGlassVisibility(
        view: self,
        mayHaveGlass: { [weak self] in self.map { PCButtonSupport.isGlass($0.variant) } ?? false }
    )

    public override func didMoveToWindow() {
        super.didMoveToWindow()
        glassVisibility.viewDidMoveToWindow()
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
        stack.axis = .horizontal
        stack.alignment = .fill
        stack.translatesAutoresizingMaskIntoConstraints = false
        addSubview(stack)
        // Icon buttons show the Large Content Viewer at the accessibility
        // text sizes, as UIKit's bar buttons do (see applyConfigurations).
        // One interaction for the row: a long press can slide across it.
        addInteraction(UILargeContentViewerInteraction())

        NSLayoutConstraint.activate([
            stack.topAnchor.constraint(equalTo: topAnchor),
            stack.bottomAnchor.constraint(equalTo: bottomAnchor),
            stack.leadingAnchor.constraint(equalTo: leadingAnchor),
            stack.trailingAnchor.constraint(equalTo: trailingAnchor),
        ])

        applyLayout()
    }

    // MARK: - Props handling

    private func rebuild() {
        items = buttons.compactMap { any in
            guard let dict = any as? [String: Any] else { return nil }
            return Item(
                label: (dict["label"] as? String) ?? "",
                value: (dict["value"] as? String) ?? "",
                disabled: (dict["disabled"] as? String) == "disabled",
                icon: PCButtonSupport.Icon(dictionary: dict),
                accessibilityLabel: (dict["accessibilityLabel"] as? String) ?? "",
                testID: (dict["testID"] as? String) ?? ""
            )
        }

        rebuildGeneration += 1
        let generation = rebuildGeneration

        clearFit()
        truncatedTitles = []
        uiButtons.forEach { $0.removeFromSuperview() }
        uiButtons = []
        chevronButton?.removeFromSuperview()
        chevronButton = nil
        visibleCount = nil
        overflowButton?.isHidden = true
        overflowDirty = true
        // A split button is one button and its chevron
        if split && items.count > 1 { items = Array(items.prefix(1)) }
        overflowMenuImages.retain(icons: items.map(\.icon))
        iconImages = Array(repeating: nil, count: items.count)

        for (index, item) in items.enumerated() {
            let button = UIButton(type: .system)
            button.tag = index
            // The button carries the label and takes the touches, so E2E
            // drivers find all three under one id
            button.accessibilityIdentifier = item.testID.isEmpty ? nil : item.testID
            button.addTarget(self, action: #selector(tapped(_:)), for: .touchUpInside)
            button.addTarget(self, action: #selector(touchedDown), for: .touchDown)
            button.scalesLargeContentImage = true
            // Before the overflow button, which stays last
            stack.insertArrangedSubview(button, at: index)
            uiButtons.append(button)

            iconImages[index] = PCButtonSupport.image(for: item.icon) { [weak self] image in
                guard let self, self.rebuildGeneration == generation, index < self.iconImages.count else { return }
                self.iconImages[index] = image
                self.applyConfigurations()
                self.onNeedsRemeasure?()
            }
        }

        if split {
            let chevron = PCMenuButton(type: .system)
            chevron.accessibilityLabel = menuAccessibilityLabel.isEmpty ? nil : menuAccessibilityLabel
            chevron.accessibilityIdentifier = menuTestID.isEmpty ? nil : menuTestID
            // The Large Content Viewer names the chevron with the menu
            // button's accessibility label (see configureSymbolButton)
            chevron.largeContentTitle = menuAccessibilityLabel.isEmpty ? nil : menuAccessibilityLabel
            chevron.onMenuOpen = { [weak self] in self?.onMenuOpen?() }
            chevron.onMenuClose = { [weak self] in self?.onMenuClose?() }
            stack.insertArrangedSubview(chevron, at: items.count)
            chevronButton = chevron
            updateSplitMenu()
        }

        applyConfigurations()
        updateEnabled()
        setNeedsLayout()
    }

    private func applyLayout() {
        stack.spacing = spacing >= 0 ? spacing : (connected ? 2 : 8)
        // Buttons size to their content; extra width is shared in proportion
        // when the group is stretched. A squeezed group sets the buttons'
        // widths itself (see squeezedFit).
        stack.distribution = .fillProportionally
        invalidateIntrinsicContentSize()
        setNeedsLayout()
    }

    private func applyConfigurations() {
        for (index, button) in uiButtons.enumerated() where index < items.count {
            let item = items[index]
            let selected = selection != "none" && selectedValues.contains(item.value)
            button.isSelected = selected
            button.configuration = PCButtonSupport.makeConfiguration(
                variant: variant,
                selected: selected,
                size: size,
                shape: shape,
                label: item.label,
                image: iconImages[index],
                containerColor: containerColor,
                foregroundColor: foregroundColor,
                font: labelFont,
                maxFontSizeMultiplier: maxFontSizeMultiplier,
                traits: traitCollection,
                // Squeezed buttons wrap their titles between words, or
                // truncate them when not even the words fit; with overflow
                // "menu" the buttons that don't fit fold into the menu instead
                wrapsTitle: squeezes && !truncatedTitles.contains(index),
                drawsIconColor: interactivity != "disabled" && !item.disabled
            )
            button.accessibilityLabel = item.spokenLabel.isEmpty ? nil : item.spokenLabel
            // An icon button (an icon and no label) shows its icon, enlarged,
            // and its accessibility label in the Large Content Viewer on a
            // long press, as Button does. UIKit shows the viewer only at the
            // accessibility text sizes.
            let iconOnly = item.label.isEmpty && iconImages[index] != nil
            button.showsLargeContentViewer = iconOnly
            button.largeContentImage = iconOnly ? iconImages[index] : nil
            button.largeContentTitle = iconOnly && !item.spokenLabel.isEmpty ? item.spokenLabel : nil
        }
        if let chevron = chevronButton { configureSymbolButton(chevron, symbol: "chevron.down") }
        if let more = overflowButton { configureSymbolButton(more, symbol: "ellipsis") }
        overflowDirty = true
        invalidateIntrinsicContentSize()
        setNeedsLayout()
    }

    private func updateEnabled() {
        let enabled = interactivity != "disabled"
        alpha = enabled ? 1.0 : 0.5
        for (index, button) in uiButtons.enumerated() where index < items.count {
            button.isEnabled = enabled && !items[index].disabled
        }
        chevronButton?.isEnabled = enabled
        overflowButton?.isEnabled = enabled
        updateOverflowMenu()
    }

    /// The chevron and "…" buttons take the variant of the buttons. They are
    /// icon buttons, so they show the Large Content Viewer too.
    private func configureSymbolButton(_ button: UIButton, symbol: String) {
        button.configuration = PCButtonSupport.makeConfiguration(
            variant: variant,
            selected: false,
            size: size,
            shape: shape,
            label: "",
            image: UIImage(systemName: symbol),
            containerColor: containerColor,
            foregroundColor: foregroundColor,
            font: labelFont,
            maxFontSizeMultiplier: maxFontSizeMultiplier,
            traits: traitCollection,
            drawsIconColor: interactivity != "disabled"
        )
        button.showsLargeContentViewer = true
        button.scalesLargeContentImage = true
        button.largeContentImage = UIImage(systemName: symbol)
    }

    // The text size changed: the buttons are configured again (a labelStyle
    // font is fixed at the size it was scaled to) and the group measured again
    public override func traitCollectionDidChange(_ previousTraitCollection: UITraitCollection?) {
        super.traitCollectionDidChange(previousTraitCollection)
        guard previousTraitCollection?.preferredContentSizeCategory != traitCollection.preferredContentSizeCategory
        else { return }
        applyConfigurations()
        onNeedsRemeasure?()
        // UIKit passes the new traits to the buttons after this, and they
        // resize their own titles then; measure again once they have
        DispatchQueue.main.async { [weak self] in
            guard let self else { return }
            self.applyConfigurations()
            self.onNeedsRemeasure?()
        }
    }

    // MARK: - Split menu

    private func updateSplitMenu() {
        splitMenuImages.retain(icons: splitItems.map(\.icon))
        guard let chevron = chevronButton else { return }
        chevron.setMenu(splitItems.isEmpty ? nil : PCMenuSupport.menu(
            title: "",
            items: splitItems,
            imageState: splitMenuImages,
            onImageLoaded: { [weak self] in self?.updateSplitMenu() },
            handler: { [weak self] item in
                guard let self else { return }
                self.haptics.perform(in: self, override: item.haptics)
                self.onMenuSelect?(item.id, item.title)
            }
        ))
    }

    // MARK: - Overflow

    /// Folds the trailing buttons that don't fit into the "…" button, which
    /// takes their place at the end of the row.
    public override func layoutSubviews() {
        updateOverflow()
        let shown = shownViews
        applyFit(squeezedFit(width: bounds.width, views: shown), views: shown)
        super.layoutSubviews()
    }

    private func updateOverflow() {
        let count: Int? = overflow == "menu" && !split && bounds.width > 0 ? fittingCount() : nil
        guard overflowDirty || count != visibleCount else { return }
        overflowDirty = false
        visibleCount = count
        for (index, button) in uiButtons.enumerated() {
            button.isHidden = count.map { index >= $0 } ?? false
        }
        if count != nil {
            makeOverflowButton().isHidden = false
        } else {
            overflowButton?.isHidden = true
        }
        updateOverflowMenu()
    }

    /// The "…" button, at the end of the row. The ellipsis symbol reads as
    /// "More" in VoiceOver.
    private func makeOverflowButton() -> PCMenuButton {
        if let button = overflowButton { return button }
        let button = PCMenuButton(type: .system)
        button.isHidden = true
        button.isEnabled = interactivity != "disabled"
        configureSymbolButton(button, symbol: "ellipsis")
        stack.addArrangedSubview(button)
        overflowButton = button
        return button
    }

    /// How many buttons fit before the "…" button, or nil when all of them
    /// fit.
    private func fittingCount() -> Int? {
        let widths = uiButtons.map { Self.oneLineSize($0).width }
        let gap = stack.spacing
        let all = widths.reduce(0, +) + gap * CGFloat(max(widths.count - 1, 0))
        guard all > bounds.width + 0.5 else { return nil }
        var used = Self.oneLineSize(makeOverflowButton()).width
        var count = 0
        for width in widths {
            guard used + gap + width <= bounds.width + 0.5 else { break }
            used += gap + width
            count += 1
        }
        return count
    }

    /// The "…" button's menu: the hidden buttons, with their icons, disabled
    /// state and selection checkmark. A pick acts like a press.
    private func updateOverflowMenu() {
        guard let overflowButton else { return }
        guard let count = visibleCount else {
            overflowMenuImages.retain(icons: [])
            overflowButton.setMenu(nil)
            return
        }
        let enabled = interactivity != "disabled"
        let hidden = items.enumerated().dropFirst(count).map { index, item in
            PCMenuItem(
                index: index,
                id: item.value,
                title: item.label.isEmpty ? item.accessibilityLabel : item.label,
                icon: item.icon,
                disabled: !enabled || item.disabled,
                state: selection != "none" && selectedValues.contains(item.value) ? "on" : ""
            )
        }
        overflowButton.setMenu(PCMenuSupport.menu(
            title: "",
            items: hidden,
            imageState: overflowMenuImages,
            onImageLoaded: { [weak self] in self?.updateOverflowMenu() },
            handler: { [weak self] item in self?.press(at: item.index) }
        ))
    }

    // MARK: - Selection

    /// Readies the haptic for the press that is likely to follow.
    @objc private func touchedDown() {
        haptics.prepare(in: self)
    }

    @objc private func tapped(_ sender: UIButton) {
        press(at: sender.tag)
    }

    /// A press on a button, or a pick of its overflow menu item.
    private func press(at index: Int) {
        guard index >= 0, index < items.count else { return }
        let item = items[index]
        onPress?(index, item.value)

        guard selection != "none", let next = nextSelection(tapping: item.value) else { return }
        // The parent owns selection. A rejected change must leave the
        // existing buttons (and overflow checkmarks) selected.
        onSelectionChange?(next)
    }

    /// The selection after a tap, or nil when the tap changes nothing.
    private func nextSelection(tapping value: String) -> [String]? {
        let isSelected = selectedValues.contains(value)
        if selection == "single" {
            if isSelected {
                return selectionRequired ? nil : []
            }
            return [value]
        }

        // multiple
        if isSelected {
            if selectionRequired && selectedValues.count == 1 { return nil }
            return selectedValues.filter { $0 != value }
        }
        var chosen = Set(selectedValues)
        chosen.insert(value)
        // Report in button order
        return items.map(\.value).filter { chosen.contains($0) }
    }

    // MARK: - Sizing

    /// A button's size with its title on one line. (A compressed Auto Layout
    /// fitting size would let a title wrap down to its longest word.)
    private static func oneLineSize(_ view: UIView) -> CGSize {
        view.sizeThatFits(CGSize(width: CGFloat.greatestFiniteMagnitude, height: .greatestFiniteMagnitude))
    }

    /// The row with every button showing and every title on one line: an
    /// overflowing group reports its full width, and Yoga clamps it to the
    /// space there is.
    private func naturalSize() -> CGSize {
        let views = visibleCount == nil ? stack.arrangedSubviews.filter { !$0.isHidden } : uiButtons
        let sizes = views.map(Self.oneLineSize)
        let width = sizes.map(\.width).reduce(0, +) + stack.spacing * CGFloat(max(sizes.count - 1, 0))
        return CGSize(width: width, height: sizes.map(\.height).max() ?? 0)
    }

    public override var intrinsicContentSize: CGSize {
        naturalSize()
    }

    public override func sizeThatFits(_ size: CGSize) -> CGSize {
        naturalSize()
    }

    /// Called by the measuring pipeline to get the size for Yoga layout: the
    /// row's natural width (Yoga clamps it to the space there is), and its
    /// height at the given width, where squeezed buttons wrap their titles.
    @objc public func sizeForLayout(withConstrainedTo constrainedSize: CGSize) -> CGSize {
        let fitted = naturalSize()
        let width = ceil(fitted.width)
        // Overflow "menu" folds the buttons that don't fit instead
        guard constrainedSize.width > 0, constrainedSize.width < width, overflow != "menu" || split else {
            return CGSize(width: width, height: ceil(fitted.height))
        }
        return CGSize(width: width, height: ceil(max(fitted.height, squeezedHeight(width: constrainedSize.width))))
    }

    /// The row's height when it is narrower than its natural width: the
    /// tallest button at the width squeezedFit gives it, as layoutSubviews
    /// lays the row out.
    private func squeezedHeight(width: CGFloat) -> CGFloat {
        let shown = shownViews
        guard let fit = squeezedFit(width: width, views: shown) else { return 0 }
        // Measured as drawn: wrapped, or truncated on one line
        setTruncatedTitles(fit, views: shown)
        return zip(shown, fit.widths).map { view, width in
            view.sizeThatFits(CGSize(width: width, height: .greatestFiniteMagnitude)).height
        }.max() ?? 0
    }

    // MARK: - Squeezing

    /// A squeezed row: each shown button's width, and whether its title
    /// truncates on one line rather than wraps.
    private struct SqueezedFit {
        let widths: [CGFloat]
        let truncated: [Bool]
    }

    /// The buttons that show (the split chevron included).
    private var shownViews: [UIView] { stack.arrangedSubviews.filter { !$0.isHidden } }

    /// Whether a row too narrow for its buttons squeezes them; overflow
    /// "menu" folds them instead.
    private var squeezes: Bool { overflow != "menu" || split }

    /// How a row narrower than its one-line buttons shares out `width`, or
    /// nil when the buttons fit on one line (or fold into the overflow menu).
    ///
    /// Each button keeps at least the width of the widest word of its title
    /// (wordWrapWidth), so titles wrap between words as a UIButton's title
    /// does when it has the room; what is left goes to the buttons whose
    /// titles are longer than that, in proportion to how much longer. When
    /// not even the widest words fit, the buttons that need the most room
    /// give it up first: they share what the others leave equally, and
    /// their titles truncate on one line ("Zurückset…"), as a UIButton's
    /// title does, rather than breaking into a letter or two per line.
    private func squeezedFit(width: CGFloat, views: [UIView]) -> SqueezedFit? {
        guard squeezes, width > 0, !views.isEmpty else { return nil }
        let naturals = views.map { Self.oneLineSize($0).width }
        let total = naturals.reduce(0, +)
        let available = max(0, width - stack.spacing * CGFloat(views.count - 1))
        guard total > available + 0.5 else { return nil }
        let minimums = zip(views, naturals).map { view, natural in
            (view as? UIButton).map { Self.wordWrapWidth($0, natural: natural) } ?? natural
        }
        let floor = minimums.reduce(0, +)
        if floor <= available {
            // total > available >= floor, so some title is longer than its widest word
            let extra = available - floor
            let longer = total - floor
            let widths = zip(naturals, minimums).map { natural, minimum in
                minimum + extra * (natural - minimum) / longer
            }
            return SqueezedFit(widths: widths, truncated: widths.map { _ in false })
        }
        let widths = Self.capped(minimums, to: available)
        return SqueezedFit(widths: widths, truncated: zip(widths, minimums).map { $0 < $1 - 0.5 })
    }

    /// `widths` cut down to add up to `total`, the widest first: each is
    /// capped at the same width, which the others leave.
    private static func capped(_ widths: [CGFloat], to total: CGFloat) -> [CGFloat] {
        var remaining = total
        var left = widths.count
        var cap: CGFloat = 0
        for width in widths.sorted() {
            if width * CGFloat(left) > remaining {
                cap = remaining / CGFloat(left)
                break
            }
            remaining -= width
            left -= 1
            cap = width
        }
        return widths.map { min($0, cap) }
    }

    /// The narrowest a button can be with its title wrapped only where the
    /// text may break onto a new line (between words, after a hyphen;
    /// between characters in Chinese or Japanese): its one-line width, less
    /// its title's, plus the widest piece of the title between two line
    /// break opportunities.
    private static func wordWrapWidth(_ button: UIButton, natural: CGFloat) -> CGFloat {
        // The title font as configured and scaled (oneLineSize has applied
        // the configuration)
        guard let title = button.configuration?.title, !title.isEmpty,
              let font = button.titleLabel?.font
        else { return natural }
        let attributes: [NSAttributedString.Key: Any] = [.font: font]
        let width = { (text: String) in (text as NSString).size(withAttributes: attributes).width }
        let widest = lineBreakPieces(title).map(width).max() ?? 0
        // A point of slack, so the widest word isn't broken by rounding
        return min(natural, ceil(natural - width(title) + widest) + 1)
    }

    /// The pieces of `text` between its line break opportunities, as the
    /// text system finds them, without their trailing spaces.
    private static func lineBreakPieces(_ text: String) -> [String] {
        let string = text as NSString
        let tokenizer = CFStringTokenizerCreate(
            nil,
            text as CFString,
            CFRange(location: 0, length: string.length),
            kCFStringTokenizerUnitLineBreak,
            CFLocaleCopyCurrent()
        )
        var pieces: [String] = []
        while !CFStringTokenizerAdvanceToNextToken(tokenizer).isEmpty {
            let range = CFStringTokenizerGetCurrentTokenRange(tokenizer)
            pieces.append(
                string.substring(with: NSRange(location: range.location, length: range.length))
                    .trimmingCharacters(in: .whitespacesAndNewlines)
            )
        }
        return pieces
    }

    /// Lays the buttons out at the widths of a squeezed row (fixed widths
    /// with `.fill`), or leaves them to the stack's proportional sharing.
    private func applyFit(_ fit: SqueezedFit?, views: [UIView]) {
        setTruncatedTitles(fit, views: views)
        guard let fit else {
            clearFit()
            return
        }
        if fitViews.count != views.count || !zip(fitViews, views).allSatisfy({ $0 === $1 }) {
            clearFit()
            fitConstraints = views.map { view in
                let constraint = view.widthAnchor.constraint(equalToConstant: 0)
                // Under the stack's own constraints, so a rounding error
                // can't make the row unsatisfiable
                constraint.priority = UILayoutPriority(999)
                return constraint
            }
            fitViews = views
            NSLayoutConstraint.activate(fitConstraints)
        }
        stack.distribution = .fill
        for (constraint, width) in zip(fitConstraints, fit.widths) where constraint.constant != width {
            constraint.constant = width
        }
    }

    private func clearFit() {
        guard !fitConstraints.isEmpty else { return }
        NSLayoutConstraint.deactivate(fitConstraints)
        fitConstraints = []
        fitViews = []
        stack.distribution = .fillProportionally
    }

    /// Switches the titles between wrapping and one-line truncation: the
    /// ones the fit truncates truncate.
    private func setTruncatedTitles(_ fit: SqueezedFit?, views: [UIView]) {
        // Overflow "menu" titles stay on one line (applyConfigurations)
        guard squeezes else {
            truncatedTitles = []
            return
        }
        var truncated: Set<Int> = []
        if let fit {
            for (view, truncates) in zip(views, fit.truncated) where truncates {
                if let index = uiButtons.firstIndex(where: { $0 === view }) { truncated.insert(index) }
            }
        }
        guard truncated != truncatedTitles else { return }
        for (index, button) in uiButtons.enumerated()
        where truncated.contains(index) != truncatedTitles.contains(index) {
            button.configuration?.titleLineBreakMode = truncated.contains(index) ? .byTruncatingTail : .byWordWrapping
        }
        truncatedTitles = truncated
    }
}
