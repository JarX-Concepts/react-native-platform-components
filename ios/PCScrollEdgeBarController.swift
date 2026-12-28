import UIKit

/// Gives an app's own header or footer view the iOS 26 scroll edge effect
/// (`UIScrollEdgeEffect`) that UIKit draws under its bars: a
/// `UIScrollEdgeElementContainerInteraction` on the host view, linked to the
/// scroll view with the given nativeID and edge. The host is the Fabric
/// component view itself, so its React children lay out as in a plain View.
///
/// Before iOS 26 (or built without the iOS 26 SDK) it does nothing.
@objcMembers
public final class PCScrollEdgeBarController: NSObject {
    // MARK: - Props (set from ObjC++)

    /// nativeID of the scroll view the bar sits over
    public var scrollViewNativeID: String = "" {
        didSet {
            guard oldValue != scrollViewNativeID else { return }
            retries = 0
            unlink()
            link()
        }
    }

    /// "top" | "bottom"
    public var edge: String = "top" {
        didSet { if oldValue != edge { apply() } }
    }

    /// "" (the scroll view's own) | "automatic" | "soft" | "hard"
    public var effectStyle: String = "" {
        didSet { if oldValue != effectStyle { apply() } }
    }

    /// Hide the effect while the content rests at the bar's edge
    public var hideAtRest: Bool = false {
        didSet { if oldValue != hideAtRest { updateRestVisibility() } }
    }

    // MARK: - State

    private weak var host: UIView?
    private weak var scrollView: UIScrollView?
    private var observations: [NSKeyValueObservation] = []

    /// iOS 26: the interaction on the host, and the edge effect values the
    /// bar replaced (edge, style, isHidden)
    private var interaction: UIInteraction?
    private var saved: (edge: UIRectEdge, style: AnyObject, hidden: Bool)?

    /// The scroll view is looked up again for a while when it isn't in the
    /// window yet: a header can get the focused screen's id a frame or two
    /// before that screen's views are mounted.
    private static let maxRetries = 30
    private static let retryInterval: TimeInterval = 0.1
    private var retries = 0
    private var retryScheduled = false

    /// A lookup failed since the last mounting transaction finished. The
    /// scroll view may have been mounted later in that same transaction
    /// (a tab re-inserted in the commit that hands the bar its id), so the
    /// bar looks once more when the transaction has mounted (#320).
    private var lookupFailed = false

    /// The content counts as resting at the bottom edge this close to it
    private static let bottomRestSlack: CGFloat = 4

    public init(host: UIView) {
        self.host = host
        super.init()
    }

    private var rectEdge: UIRectEdge { edge == "bottom" ? .bottom : .top }

    // MARK: - Host lifecycle (from ObjC++)

    public func hostDidMoveToWindow() {
        if host?.window == nil {
            unlink()
        } else {
            retries = 0
            link()
        }
    }

    /// The scroll view may mount after the bar, or be unmounted or recycled
    /// while the bar stays.
    public func hostDidLayout() {
        if let scrollView, scrollView.window != nil, scrollView.window === host?.window { return }
        unlink()
        link()
    }

    /// The mounting transaction has finished: a scroll view mounted after
    /// the failed lookup in the same transaction is in the window now, and
    /// Core Animation hasn't committed the frame yet, so linking here gives
    /// the effect from the first frame. The timed retry stays for a scroll
    /// view that mounts in a later commit.
    public func hostTransactionDidMount() {
        guard lookupFailed else { return }
        link()
        // Not again on the next transaction if this lookup failed too: the
        // timed retry and the bar's own updates look again
        lookupFailed = false
    }

    public func prepareForRecycle() {
        unlink()
        scrollViewNativeID = ""
        edge = "top"
        effectStyle = ""
        hideAtRest = false
        retries = 0
        lookupFailed = false
    }

    // MARK: - Linking

    private func link() {
        guard scrollView == nil, !scrollViewNativeID.isEmpty, let host, let window = host.window else { return }
        guard let found = PCScrollViewLookup.scrollView(nativeID: scrollViewNativeID, in: window) else {
            lookupFailed = true
            scheduleRetry()
            return
        }
        lookupFailed = false
        scrollView = found
        observations = [
            found.observe(\.contentOffset) { [weak self] _, _ in self?.updateRestVisibility() },
            found.observe(\.contentSize) { [weak self] _, _ in self?.updateRestVisibility() },
        ]
        apply()
    }

    private func unlink() {
        observations.forEach { $0.invalidate() }
        observations = []
        restore()
        #if compiler(>=6.2)
        if #available(iOS 26.0, *), let interaction {
            host?.removeInteraction(interaction)
        }
        #endif
        interaction = nil
        scrollView = nil
    }

    private func scheduleRetry() {
        guard !retryScheduled, retries < Self.maxRetries else { return }
        retryScheduled = true
        DispatchQueue.main.asyncAfter(deadline: .now() + Self.retryInterval) { [weak self] in
            guard let self else { return }
            self.retryScheduled = false
            self.retries += 1
            self.link()
        }
    }

    // MARK: - Scroll edge effect (iOS 26)

    /// Links the interaction to the scroll view's edge and applies the style
    /// asked for, after giving back what an earlier call replaced.
    private func apply() {
        restore()
        #if compiler(>=6.2)
        guard #available(iOS 26.0, *), let host, let scrollView else { return }
        let containerInteraction: UIScrollEdgeElementContainerInteraction
        if let existing = interaction as? UIScrollEdgeElementContainerInteraction {
            containerInteraction = existing
        } else {
            containerInteraction = UIScrollEdgeElementContainerInteraction()
            host.addInteraction(containerInteraction)
            interaction = containerInteraction
        }
        containerInteraction.scrollView = scrollView
        containerInteraction.edge = rectEdge

        let effect = PCScrollViewLookup.edgeEffect(of: scrollView, at: rectEdge)
        saved = (rectEdge, effect.style, effect.isHidden)
        switch effectStyle {
        case "soft": effect.style = .soft
        case "hard": effect.style = .hard
        case "automatic": effect.style = .automatic
        default: break
        }
        #endif
        updateRestVisibility()
    }

    /// Gives the scroll view back the edge effect values apply replaced.
    private func restore() {
        #if compiler(>=6.2)
        if #available(iOS 26.0, *), let saved, let scrollView,
           let style = saved.style as? UIScrollEdgeEffect.Style {
            let effect = PCScrollViewLookup.edgeEffect(of: scrollView, at: saved.edge)
            effect.style = style
            effect.isHidden = saved.hidden
        }
        #endif
        saved = nil
    }

    /// With hideAtRest, the effect is hidden while the content rests at the
    /// bar's edge, where there is nothing under the bar to fade (content
    /// padded rather than inset would otherwise show the effect over its
    /// first lines).
    private func updateRestVisibility() {
        #if compiler(>=6.2)
        guard #available(iOS 26.0, *), let saved, let scrollView else { return }
        let effect = PCScrollViewLookup.edgeEffect(of: scrollView, at: saved.edge)
        let hidden = saved.hidden || (hideAtRest && Self.isResting(scrollView, at: saved.edge))
        if effect.isHidden != hidden { effect.isHidden = hidden }
        #endif
    }

    private static func isResting(_ scrollView: UIScrollView, at edge: UIRectEdge) -> Bool {
        let inset = scrollView.adjustedContentInset
        let top = -inset.top
        let offset = scrollView.contentOffset.y
        if edge == .top {
            return offset <= top + 0.5
        }
        let bottom = max(top, scrollView.contentSize.height + inset.bottom - scrollView.bounds.height)
        return offset >= bottom - bottomRestSlack
    }
}
