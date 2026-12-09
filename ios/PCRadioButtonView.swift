import UIKit

/// A single radio button (RadioButton): one option of `PCRadioGroupView`,
/// standing on its own so the app can put other content between the
/// options. UIKit has no radio button; this is the list idiom (Settings,
/// `UITableViewCell.AccessoryType.checkmark`): a row with the label (and a
/// description under it) leading and a `checkmark` trailing in the tint
/// color (or `color`) while selected. In the error state the checkmark turns
/// red. The whole row is one control and one VoiceOver element (see
/// `PCSelectionRow`).
///
/// Controlled: the row shows `selected`, and a tap on an unselected row
/// reports the pick.
@objcMembers
public final class PCRadioButtonView: UIView {
    // MARK: - Props (set from ObjC++)

    public var selected: Bool = false {
        didSet { if oldValue != selected { apply() } }
    }

    public var label: String = "" {
        didSet { if oldValue != label { apply() } }
    }

    /// Secondary text under the label
    public var detail: String = "" {
        didSet { if oldValue != detail { apply() } }
    }

    /// "none" | "error"
    public var errorState: String = "none" {
        didSet { if oldValue != errorState { apply() } }
    }

    /// "enabled" | "disabled"
    public var interactivity: String = "enabled" {
        didSet { if oldValue != interactivity { apply() } }
    }

    /// Color of the checkmark; nil = the tint color
    public var color: UIColor? {
        didSet { if oldValue != color { apply() } }
    }

    /// The label's font at the default text size; nil = the body style
    public var labelFont: UIFont? {
        didSet { if oldValue != labelFont { apply() } }
    }

    public var maxFontSizeMultiplier: CGFloat = 0 {
        didSet {
            guard oldValue != maxFontSizeMultiplier else { return }
            row.maxFontSizeMultiplier = maxFontSizeMultiplier
            setNeedsLayout()
            onNeedsRemeasure?()
        }
    }

    /// What VoiceOver announces; empty = the label
    public var spokenLabel: String = "" {
        didSet { if oldValue != spokenLabel { applyAccessibility() } }
    }

    /// The test identifier, on the row (the element with the label and the
    /// touches) rather than the host view
    public var testID: String = "" {
        didSet { row.accessibilityIdentifier = testID.isEmpty ? nil : testID }
    }

    /// The `haptics` prop: played when the user picks the radio button
    public let haptics = PCHaptics()

    // MARK: - Events back to ObjC++

    /// Called when the user picks the radio button while it isn't selected
    public var onSelect: (() -> Void)?

    /// Called when content changed after layout (the text size changed), so
    /// the Fabric measurement can be refreshed.
    public var onNeedsRemeasure: (() -> Void)?

    // MARK: - Internal

    private let row = PCSelectionRow()

    public override init(frame: CGRect) {
        super.init(frame: frame)
        setup()
    }

    public required init?(coder: NSCoder) {
        super.init(coder: coder)
        setup()
    }

    private func setup() {
        clipsToBounds = false
        row.onTouchDown = { [weak self] in
            guard let self else { return }
            self.haptics.prepare(in: self)
        }
        row.onTap = { [weak self] in self?.tapped() }
        row.onTextSizeChange = { [weak self] in self?.textSizeChanged() }
        addSubview(row)
        apply()
    }

    private var isDisabled: Bool { interactivity == "disabled" }
    private var showsError: Bool { errorState == "error" }

    private func apply() {
        row.configure(PCSelectionRow.Model(
            title: label,
            detail: detail,
            symbolName: selected ? "checkmark" : "",
            symbolPlacement: .trailing,
            symbolColor: isDisabled ? .tertiaryLabel : (showsError ? .systemRed : color),
            titleColor: isDisabled ? .tertiaryLabel : .label,
            titleFont: labelFont,
            detailColor: isDisabled ? .tertiaryLabel : .secondaryLabel,
            detailStyle: .subheadline,
            disabled: isDisabled
        ))
        applyAccessibility()
        setNeedsLayout()
        onNeedsRemeasure?()
    }

    private func applyAccessibility() {
        row.accessibilityLabel = spokenLabel.isEmpty ? label : spokenLabel
        // As a RadioGroup option reads: the description, then the role and
        // the state
        row.accessibilityValue = PCSelectionAccessibility.value([
            detail,
            PCSelectionAccessibility.radioButton,
            selected ? PCSelectionAccessibility.checked : PCSelectionAccessibility.unchecked,
        ])
        row.accessibilityTraits = isDisabled ? .notEnabled : []
    }

    /// UIKit passes the new traits on to the views after this one's
    /// traitCollectionDidChange, so the layout and the measurement wait a
    /// turn of the run loop.
    private var textSizeChangePending = false

    private func textSizeChanged() {
        guard !textSizeChangePending else { return }
        textSizeChangePending = true
        DispatchQueue.main.async { [weak self] in
            guard let self else { return }
            self.textSizeChangePending = false
            self.setNeedsLayout()
            self.onNeedsRemeasure?()
        }
    }

    private func tapped() {
        guard !isDisabled else { return }
        // Picking a selected radio button again changes nothing
        guard !selected else { return }
        haptics.perform(in: self)
        // The parent owns the state; the checkmark shows once `selected` does
        onSelect?()
    }

    // MARK: - Layout

    public override func layoutSubviews() {
        super.layoutSubviews()
        row.frame = bounds
    }

    public override func sizeThatFits(_ size: CGSize) -> CGSize {
        sizeForLayout(withConstrainedTo: size)
    }

    /// Called by the measuring pipeline to get the size for Yoga layout: the
    /// width of the label and the checkmark on one line (Yoga clamps it to
    /// the space there is), and the height at the given width.
    @objc public func sizeForLayout(withConstrainedTo constrainedSize: CGSize) -> CGSize {
        let natural = row.naturalWidth()
        let width = constrainedSize.width > 0 ? min(constrainedSize.width, natural) : natural
        return CGSize(width: natural, height: ceil(row.height(forWidth: width)))
    }
}
