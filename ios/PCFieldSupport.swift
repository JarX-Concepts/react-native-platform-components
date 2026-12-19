import UIKit

/// The text around a field, shared by TextField and the embedded
/// SelectionMenu: the label (a caption above the field or a leading column
/// beside it) and the supporting / error line below it.
enum PCFieldSupport {
    /// Space between a caption and the field below it
    static let captionSpacing: CGFloat = 6
    /// Space between the field and the line below it
    static let footerSpacing: CGFloat = 4
    /// Space between a leading label's column and the field
    static let leadingSpacing: CGFloat = 8
    /// A leading label's column without a `labelWidth`
    static let defaultLabelWidth: CGFloat = 100

    /// A text style's font at the current text size, capped at
    /// `maxFontSizeMultiplier` times its size at the default text size
    /// (below 1: no cap). `base` replaces the style's own font (given at its
    /// default-size point size), scaled along the style's curve.
    static func scaledFont(
        _ style: UIFont.TextStyle,
        base: UIFont? = nil,
        maxFontSizeMultiplier: CGFloat,
        traits: UITraitCollection
    ) -> UIFont {
        let font = base ?? .preferredFont(
            forTextStyle: style,
            compatibleWith: UITraitCollection(preferredContentSizeCategory: .large)
        )
        let metrics = UIFontMetrics(forTextStyle: style)
        if maxFontSizeMultiplier >= 1 {
            return metrics.scaledFont(
                for: font,
                maximumPointSize: font.pointSize * maxFontSizeMultiplier,
                compatibleWith: traits
            )
        }
        return metrics.scaledFont(for: font, compatibleWith: traits)
    }

    /// Whether a label asked to sit in a leading column stays beside the
    /// field. Apple's list cells
    /// (`UIListContentConfiguration.prefersSideBySideTextAndSecondaryText`)
    /// stack the label above the value at the accessibility text sizes, and
    /// when the label is too wide for its column; `leadingFallback` "none"
    /// keeps the column.
    static func keepsLeadingLabel(
        label: String,
        placement: String,
        fallback: String,
        columnWidth: CGFloat,
        font: UIFont,
        traits: UITraitCollection
    ) -> Bool {
        guard placement == "leading", !label.isEmpty else { return false }
        if fallback == "none" { return true }
        // Decided by the text size setting, as Apple's lists do, so the label
        // stacks even where maxFontSizeMultiplier keeps the text smaller
        if traits.preferredContentSizeCategory.isAccessibilityCategory { return false }
        let width = ceil((label as NSString).size(withAttributes: [.font: font]).width)
        return width <= columnWidth
    }

    /// What the line below the field shows: the error message in place of
    /// the supporting text, unless it is shown elsewhere (an iOS FormSection
    /// lists it under the card), when it is the field's accessibility hint.
    static func footer(
        errorState: String,
        errorText: String,
        errorTextDisplay: String,
        supportingText: String
    ) -> (message: String, hint: String?) {
        let showsError = errorState == "error"
        let inlineError = errorTextDisplay != "accessibility"
        let message = showsError && inlineError && !errorText.isEmpty ? errorText : supportingText
        // A message shown elsewhere is the field's hint, read after its value
        let hint = showsError && !inlineError && !errorText.isEmpty ? errorText : nil
        return (message, hint)
    }

    /// Shows `message` in the line below the field, kept one line tall while
    /// it's empty when `reserved`.
    static func applyFooter(_ label: UILabel, message: String, reserved: Bool, testID: String) {
        label.text = message
        label.isHidden = message.isEmpty && !reserved
        label.accessibilityIdentifier = testID.isEmpty ? nil : testID
        // A reserved, empty line has nothing to read out
        label.isAccessibilityElement = !message.isEmpty
    }

    /// The height of the line below the field at `width`: its wrapped text,
    /// and at least one line while it's reserved; 0 while hidden.
    static func footerHeight(_ label: UILabel, width: CGFloat, reserved: Bool) -> CGFloat {
        guard !label.isHidden else { return 0 }
        return max(
            ceil(label.sizeThatFits(CGSize(width: max(1, width), height: .greatestFiniteMagnitude)).height),
            reserved ? ceil(label.font.lineHeight) : 0
        )
    }
}
