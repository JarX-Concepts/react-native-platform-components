import UIKit

extension UIView {
    /// Whether the view lays its content out right to left, as React Native
    /// lays the component out.
    ///
    /// React marks each component view with a forced
    /// `semanticContentAttribute`, and the component's content view gets the
    /// same one (see PCLayoutDirection.h). UIKit doesn't pass it down, so this
    /// takes the nearest forced one up the superviews; a view outside React
    /// (a presented menu) falls back to UIKit's own direction.
    var pcIsRightToLeft: Bool {
        var current: UIView? = self
        while let view = current {
            switch view.semanticContentAttribute {
            case .forceRightToLeft: return true
            case .forceLeftToRight: return false
            default: current = view.superview
            }
        }
        return effectiveUserInterfaceLayoutDirection == .rightToLeft
    }

    /// `.natural` text alignment in the view's direction (`pcIsRightToLeft`).
    /// A UILabel resolves `.natural` by the app's language, so a label in a
    /// right-to-left React layout in a left-to-right app takes this instead.
    var pcNaturalTextAlignment: NSTextAlignment {
        pcIsRightToLeft ? .right : .left
    }
}
