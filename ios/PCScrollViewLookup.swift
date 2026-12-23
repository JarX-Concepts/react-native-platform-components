import UIKit

/// Finding the UIScrollView behind a React Native view's `nativeID`, and its
/// iOS 26 edge effects. Shared by FloatingToolbar and ScrollEdgeBar.
enum PCScrollViewLookup {
    /// The UIScrollView of the React Native view with this nativeID, or the
    /// first scroll view under it: some libraries put the nativeID on a
    /// wrapper (react-native-keyboard-controller's KeyboardAwareScrollView).
    static func scrollView(nativeID: String, in root: UIView) -> UIScrollView? {
        var match: UIView?
        func find(_ view: UIView) {
            guard match == nil else { return }
            if view.responds(to: NSSelectorFromString("nativeId")),
               view.value(forKey: "nativeId") as? String == nativeID {
                match = view
                return
            }
            view.subviews.forEach(find)
        }
        find(root)
        guard let match else { return nil }
        if let scroll = match as? UIScrollView { return scroll }
        var scroll: UIScrollView?
        func firstScroll(_ view: UIView) {
            guard scroll == nil else { return }
            if let s = view as? UIScrollView { scroll = s; return }
            view.subviews.forEach(firstScroll)
        }
        firstScroll(match)
        return scroll
    }

    #if compiler(>=6.2)
    @available(iOS 26.0, *)
    static func edgeEffect(of scrollView: UIScrollView, at edge: UIRectEdge) -> UIScrollEdgeEffect {
        switch edge {
        case .top: return scrollView.topEdgeEffect
        case .left: return scrollView.leftEdgeEffect
        case .right: return scrollView.rightEdgeEffect
        default: return scrollView.bottomEdgeEffect
        }
    }
    #endif
}
