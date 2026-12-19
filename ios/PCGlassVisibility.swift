import UIKit

/// Brings back Liquid Glass that was added under a transparent ancestor
/// (#232).
///
/// UIKit doesn't build the glass of a view (a glass `UIButton.Configuration`,
/// a `UIGlassEffect`) while the view counts as hidden. It works that out once,
/// when the view is added: a view added under an ancestor whose alpha is
/// below 0.01 counts as hidden until an ancestor's `alpha` or `isHidden`
/// changes through UIView, which makes UIKit work it out again. React Native
/// changes the layer's `opacity` instead (the `opacity` style, Animated's
/// native driver, Reanimated), which UIKit doesn't hear about. So glass added
/// while its tab was still at opacity 0 stayed a hole after the tab faded in:
/// the button's views were there, with no glass behind the title.
///
/// While its view is in a window under a layer that transparent, this
/// observes the opacity of the layers from the view up to the window. Once
/// the transparent ones let the view show, it sets their view's `alpha` to 0
/// and back to the same value, in one update, so nothing changes on screen,
/// but UIKit works out again that their subviews are visible and builds the
/// glass. That happens when the opacity passes 0.01, nearly transparent, so
/// the glass comes in with the rest of the fade, as it does for glass that
/// was on screen before the fade. Glass that is added visible costs one walk
/// up its superviews.
final class PCGlassVisibility {
    /// UIKit counts a view whose alpha is below this as hidden.
    static let hiddenAlpha: CGFloat = 0.01

    private weak var view: UIView?
    private let mayHaveGlass: () -> Bool
    private var observations: [NSKeyValueObservation] = []
    /// The views that hid the glass when the observing started.
    private var transparentViews: [Weak] = []

    /// `mayHaveGlass` tells whether the view draws glass now.
    init(view: UIView, mayHaveGlass: @escaping () -> Bool) {
        self.view = view
        self.mayHaveGlass = mayHaveGlass
    }

    deinit {
        observations.forEach { $0.invalidate() }
    }

    /// Call from the view's `didMoveToWindow`.
    func viewDidMoveToWindow() {
        stopObserving()
        guard Self.glassAvailable, mayHaveGlass(), let view, view.window != nil else { return }
        let chain = Self.chain(from: view)
        let transparent = chain.filter { $0.alpha < Self.hiddenAlpha }
        guard !transparent.isEmpty else { return }
        transparentViews = transparent.map(Weak.init)
        observations = chain.map { ancestor in
            ancestor.layer.observe(\.opacity) { [weak self] _, _ in self?.opacityChanged() }
        }
    }

    private func opacityChanged() {
        guard let view, view.window != nil else {
            stopObserving()
            return
        }
        guard Self.chain(from: view).allSatisfy({ $0.alpha >= Self.hiddenAlpha }) else { return }
        let transparent = transparentViews.compactMap(\.view)
        stopObserving()
        transparent.forEach(Self.refreshVisibility)
    }

    private func stopObserving() {
        observations.forEach { $0.invalidate() }
        observations.removeAll()
        transparentViews.removeAll()
    }

    /// The view and its superviews up to the window.
    private static func chain(from view: UIView) -> [UIView] {
        var views: [UIView] = []
        var current: UIView? = view
        while let ancestor = current {
            views.append(ancestor)
            current = ancestor.superview
        }
        return views
    }

    // MARK: - Refresh

    /// Views whose visibility is refreshed at the end of this run loop turn,
    /// once however many glass views they hold.
    private static var pending: [ObjectIdentifier: Weak] = [:]

    /// Makes UIKit work out again whether the subviews of `view` are hidden,
    /// after the opacity setter that called the observer has returned.
    private static func refreshVisibility(_ view: UIView) {
        let key = ObjectIdentifier(view)
        guard pending[key] == nil else { return }
        let firstPending = pending.isEmpty
        pending[key] = Weak(view)
        guard firstPending else { return }
        DispatchQueue.main.async {
            let views = pending.values.compactMap(\.view)
            pending.removeAll()
            // Outer views first, so the inner ones are worked out against
            // their ancestors' new state
            for view in views.sorted(by: { depth(of: $0) < depth(of: $1) }) {
                let alpha = view.alpha
                guard alpha >= hiddenAlpha else { continue }
                UIView.performWithoutAnimation {
                    view.alpha = 0
                    view.alpha = alpha
                }
            }
        }
    }

    private static func depth(of view: UIView) -> Int {
        chain(from: view).count
    }

    /// Liquid Glass needs both the iOS 26 SDK at build time and iOS 26 at runtime.
    static var glassAvailable: Bool {
        #if compiler(>=6.2)
        if #available(iOS 26.0, *) { return true }
        #endif
        return false
    }

    private struct Weak {
        weak var view: UIView?
        init(_ view: UIView) { self.view = view }
    }
}
