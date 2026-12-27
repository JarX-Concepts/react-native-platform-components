import os.log
import UIKit

private let logger = Logger(subsystem: "com.platformcomponents", category: "Popover")

/// The container a Popover's React content mounts into (PCPopoverContent.mm
/// creates it and mounts the children in it). The Popover moves it into the
/// view controller it presents, and out again once that has gone; in
/// between it is in no window. Its size is the content's, as Yoga laid it
/// out.
@objcMembers
public final class PCPopoverContentView: UIView {
    /// The content's size, as Yoga laid it out (the PCPopoverContent frame).
    public var contentSize: CGSize = .zero {
        didSet {
            guard contentSize != oldValue else { return }
            frame.size = contentSize
            onContentSizeChange?()
        }
    }

    /// The Popover's side: the content resized.
    var onContentSizeChange: (() -> Void)?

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
        // Content capped to the room on screen doesn't spill out meanwhile
        clipsToBounds = true
    }

    /// Out of the controller that showed it, if it still has it.
    public func detach() {
        removeFromSuperview()
    }
}

/// The root view of the presented controller: VoiceOver's escape gesture
/// (two-finger Z) dismisses the popover as a tap outside does.
private final class PCPopoverRootView: UIView {
    var onEscape: (() -> Bool)?

    override func accessibilityPerformEscape() -> Bool {
        onEscape?() ?? false
    }
}

/// The view controller presented as the popover: it shows the content
/// container at its safe area's corner (a popover's view runs under its
/// arrow), and reports its layout so the Popover can tell JS the room the
/// content has.
final class PCPopoverController: UIViewController {
    let content: PCPopoverContentView
    var onLayout: (() -> Void)?
    var onSizeTransition: (() -> Void)?
    var onEscape: (() -> Bool)? {
        didSet { (viewIfLoaded as? PCPopoverRootView)?.onEscape = onEscape }
    }

    init(content: PCPopoverContentView) {
        self.content = content
        super.init(nibName: nil, bundle: nil)
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) {
        fatalError("init(coder:) has not been implemented")
    }

    override func loadView() {
        let root = PCPopoverRootView()
        root.onEscape = onEscape
        // The popover's (or sheet's) own material shows through
        root.backgroundColor = .clear
        view = root
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        adopt()
    }

    /// Moves the content into this controller's view, if another took it.
    func adopt() {
        guard isViewLoaded, content.superview !== view else { return }
        view.addSubview(content)
        view.setNeedsLayout()
    }

    /// The room the content has: the safe area (a popover's arrow and a
    /// sheet's bottom inset are outside it).
    var contentArea: CGRect {
        view.safeAreaLayoutGuide.layoutFrame
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        if content.superview === view {
            content.frame = CGRect(origin: contentArea.origin, size: content.contentSize)
        }
        onLayout?()
    }

    override func viewSafeAreaInsetsDidChange() {
        super.viewSafeAreaInsetsDidChange()
        view.setNeedsLayout()
    }

    override func viewWillTransition(to size: CGSize, with coordinator: UIViewControllerTransitionCoordinator) {
        super.viewWillTransition(to: size, with: coordinator)
        onSizeTransition?()
    }

    /// Whether the presentation animation has finished: until then the
    /// view's size and safe area are on their way.
    private(set) var hasAppeared = false

    override func viewDidAppear(_ animated: Bool) {
        super.viewDidAppear(animated)
        hasAppeared = true
        onLayout?()
    }
}

/// The Popover: React content in a `UIPopoverPresentationController`,
/// presented from the nearest view controller while `visible` is "open".
///
/// The view covers the component's frame (the React children, the anchor,
/// are mounted next to it in the Fabric view) and takes no touches. The
/// popover points at the anchor with its arrow, has no dimming, and a tap
/// outside dismisses it (`onDismiss`). Its size is the content's
/// (`preferredContentSize`), which follows the content's layout.
///
/// In compact width (iPhone) UIKit adapts a popover. With `adaptiveStyle`
/// "sheet" it becomes a sheet with one detent fitted to the content, up to
/// the largest the sheet can be; with "popover" it stays a popover
/// (`adaptivePresentationStyle` `.none`).
///
/// The room the content has on screen (a sheet's width, a popover's height
/// where UIKit had to shrink it) goes back to JS through
/// `onContentConstraints`, which lays the content out to it.
@objcMembers
public final class PCPopoverView: UIView, UIPopoverPresentationControllerDelegate, UISheetPresentationControllerDelegate {
    // MARK: - Props (set from ObjC++)

    /// "open" | "closed"
    public var visible: String = "closed" {
        didSet {
            guard visible != oldValue else { return }
            updatePresentation()
        }
    }

    /// Comma-separated "up" | "down" | "left" | "right"; "" = any
    public var permittedArrowDirections: String = "" {
        didSet {
            guard permittedArrowDirections != oldValue else { return }
            controller?.popoverPresentationController?.permittedArrowDirections = arrowDirections
        }
    }

    /// "sheet" | "popover": what the popover becomes in compact width. A
    /// change applies from the next presentation (or the next adaptation).
    public var adaptiveStyle: String = "sheet"

    /// The content container (PCPopoverContent's), while the content is
    /// mounted
    public weak var content: PCPopoverContentView? {
        didSet {
            guard content !== oldValue else { return }
            oldValue?.onContentSizeChange = nil
            content?.onContentSizeChange = { [weak self] in self?.contentDidResize() }
            if content == nil {
                // The content went away (the Popover is being unmounted)
                dismissIfNeeded()
            } else if visible == "open" {
                updatePresentation()
            }
        }
    }

    /// The content's place in the layout (the PCPopoverContent view): a
    /// sibling of the anchor, which the popover doesn't point at
    public weak var contentPlaceholder: UIView?

    // MARK: - Events back to ObjC++

    public var onDismiss: (() -> Void)?
    /// (width, maxHeight) in points; 0 = no constraint
    public var onContentConstraints: ((Double, Double) -> Void)?
    public var onPresentationEnd: (() -> Void)?

    // MARK: - Internal

    /// The popover on screen (or on its way), until it is dismissed
    private var controller: PCPopoverController?
    /// Bumped on every visibility change, so a deferred presentation that
    /// has been overtaken does nothing
    private var presentationToken = 0
    /// Whether the controller on screen shows as a sheet (adapted)
    private var isSheet = false
    /// The constraints last sent to JS
    private var reportedWidth: CGFloat = 0
    private var reportedMaxHeight: CGFloat = 0
    /// The tallest the sheet can be, from its detent resolver
    private var sheetMaxHeight: CGFloat = 0

    private static let fittedDetent = "pc.popover.fitted"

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
        // Only the popover's source: touches reach the anchor.
        isUserInteractionEnabled = false
        isAccessibilityElement = false
    }

    public override func didMoveToWindow() {
        super.didMoveToWindow()
        if window == nil {
            // Unmounted, or its screen went away: the popover goes too,
            // without a callback.
            dismissIfNeeded()
        } else if visible == "open" {
            // A popover asked for before the view was on screen opens now.
            updatePresentation()
        }
    }

    public override func layoutSubviews() {
        super.layoutSubviews()
        anchorDidChange()
    }

    /// Called by PCPopover.mm before Fabric reuses the view.
    public func resetForRecycle() {
        presentationToken += 1
        dismissIfNeeded()
        visible = "closed"
        permittedArrowDirections = ""
        adaptiveStyle = "sheet"
        content = nil
        contentPlaceholder = nil
    }

    // MARK: - Presentation

    private func updatePresentation() {
        presentationToken += 1
        if visible == "open" {
            presentIfNeeded(token: presentationToken)
        } else {
            dismissIfNeeded()
        }
    }

    /// Dismisses without onDismiss; onPresentationEnd fires once it has gone.
    private func dismissIfNeeded() {
        guard let controller else { return }
        self.controller = nil
        if controller.presentingViewController != nil, !controller.isBeingDismissed {
            controller.dismiss(animated: true) { [weak self, weak controller] in
                guard let controller else { return }
                self?.presentationDidEnd(controller)
            }
        } else {
            presentationDidEnd(controller)
        }
    }

    /// The controller has gone: the content leaves it, and JS hears of it
    /// (unless the content has already moved to a newer popover).
    private func presentationDidEnd(_ ended: PCPopoverController) {
        if ended.content.superview === ended.view {
            ended.content.detach()
        }
        guard controller == nil else { return }
        resetConstraints(report: false)
        onPresentationEnd?()
    }

    /// Presents on the next run loop turn, so the anchor's frame and the
    /// content's layout are final and a popover still closing has started
    /// to go.
    private func presentIfNeeded(token: Int) {
        DispatchQueue.main.async { [weak self] in
            guard let self, self.presentationToken == token else { return }
            guard self.visible == "open", self.window != nil, let content = self.content else { return }
            if let controller = self.controller {
                // Still up (or presenting): nothing to do. A popover
                // dismissed behind our back (its presenter went away) is
                // replaced.
                if controller.presentingViewController != nil || controller.isBeingPresented { return }
                self.controller = nil
                self.presentationDidEnd(controller)
            }
            guard let presenter = self.presenter() else {
                logger.debug("presentIfNeeded: no view controller to present from")
                return
            }
            // Something is still animating away: present once it has gone.
            if let coordinator = presenter.transitionCoordinator {
                coordinator.animate(alongsideTransition: nil) { [weak self] _ in
                    self?.presentIfNeeded(token: token)
                }
                return
            }
            if presenter.presentedViewController != nil {
                logger.debug("presentIfNeeded: the presenter is busy")
                return
            }
            self.present(content, from: presenter)
        }
    }

    private func present(_ content: PCPopoverContentView, from presenter: UIViewController) {
        let controller = PCPopoverController(content: content)
        controller.modalPresentationStyle = .popover
        controller.preferredContentSize = content.contentSize
        controller.onLayout = { [weak self, weak controller] in
            guard let self, let controller, self.controller === controller else { return }
            self.controllerDidLayout(controller)
        }
        controller.onSizeTransition = { [weak self, weak controller] in
            guard let self, let controller, self.controller === controller else { return }
            // The room may have grown: let the content take its own size
            // again, and UIKit shrink it if it must.
            self.resetConstraints(report: true)
            self.controllerDidLayout(controller)
        }
        controller.onEscape = { [weak self, weak controller] in
            guard let self, let controller, self.controller === controller else { return false }
            self.userDidDismiss(controller, animated: true)
            return true
        }

        guard let popover = controller.popoverPresentationController else { return }
        popover.delegate = self
        popover.permittedArrowDirections = arrowDirections
        pointPopover(popover, presenter: presenter)

        if #available(iOS 15.0, *) {
            let sheet = popover.adaptiveSheetPresentationController
            sheet.delegate = self
            sheet.prefersGrabberVisible = false
            sheet.prefersScrollingExpandsWhenScrolledToEdge = false
            if #available(iOS 16.0, *) {
                sheet.detents = [
                    .custom(identifier: .init(Self.fittedDetent)) { [weak self] context in
                        self?.fittedSheetHeight(context.maximumDetentValue)
                    },
                ]
            } else {
                sheet.detents = [.medium(), .large()]
            }
        }

        // Sized to the content, which is laid out at the popover's width
        // already; a sheet reports its own width once it lays out.
        isSheet = false
        resetConstraints(report: false)
        logger.debug("present: \(content.contentSize.width)x\(content.contentSize.height)")
        self.controller = controller
        presenter.present(controller, animated: true)
    }

    /// The fitted detent: the content's height, up to the sheet's largest.
    private func fittedSheetHeight(_ maximum: CGFloat) -> CGFloat {
        if abs(sheetMaxHeight - maximum) > 0.5 {
            sheetMaxHeight = maximum
            if let controller { DispatchQueue.main.async { [weak self] in self?.controllerDidLayout(controller) } }
        }
        let height = content?.contentSize.height ?? 0
        return max(1, min(height, maximum))
    }

    private func contentDidResize() {
        guard let controller, let content else { return }
        if isSheet {
            if #available(iOS 16.0, *), let sheet = controller.sheetPresentationController {
                sheet.animateChanges { sheet.invalidateDetents() }
            }
        } else {
            controller.preferredContentSize = content.contentSize
        }
        controller.view.setNeedsLayout()
    }

    /// Sends JS the room the content has, when it changed. A sheet: its
    /// width, and its largest height. A popover: the width and height UIKit
    /// gave it where they are less than the content's (a popover wider or
    /// taller than the screen), kept until the screen changes size.
    private func controllerDidLayout(_ controller: PCPopoverController) {
        guard let content else { return }
        let area = controller.contentArea.size
        guard area.width > 0, area.height > 0 else { return }
        var width = reportedWidth
        var maxHeight = reportedMaxHeight
        if isSheet {
            width = area.width
            maxHeight = sheetMaxHeight > 0 ? sheetMaxHeight : area.height
        } else {
            // Only once it has settled: mid-animation the size and safe area
            // are on their way, and taking them would shrink the content.
            guard controller.hasAppeared, controller.transitionCoordinator == nil else { return }
            if area.width + 0.5 < content.contentSize.width { width = area.width }
            if area.height + 0.5 < content.contentSize.height { maxHeight = area.height }
        }
        report(width: width, maxHeight: maxHeight)
    }

    private func report(width: CGFloat, maxHeight: CGFloat) {
        guard abs(width - reportedWidth) > 0.5 || abs(maxHeight - reportedMaxHeight) > 0.5 else { return }
        reportedWidth = width
        reportedMaxHeight = maxHeight
        onContentConstraints?(Double(width), Double(maxHeight))
    }

    private func resetConstraints(report shouldReport: Bool) {
        if shouldReport {
            report(width: 0, maxHeight: 0)
        } else {
            reportedWidth = 0
            reportedMaxHeight = 0
        }
        sheetMaxHeight = 0
    }

    /// The user dismissed the popover (a tap outside, a swipe down on the
    /// sheet, VoiceOver's escape): onDismiss, then onPresentationEnd once it
    /// has gone.
    private func userDidDismiss(_ controller: PCPopoverController, animated: Bool) {
        guard self.controller === controller else { return }
        self.controller = nil
        onDismiss?()
        if animated, controller.presentingViewController != nil, !controller.isBeingDismissed {
            controller.dismiss(animated: true) { [weak self, weak controller] in
                guard let controller else { return }
                self?.presentationDidEnd(controller)
            }
        } else {
            presentationDidEnd(controller)
        }
    }

    // MARK: - Anchor

    /// Points the popover at the anchor: the React children, mounted next to
    /// this view. Without an anchor it sits in the middle of the screen,
    /// without an arrow.
    private func pointPopover(_ popover: UIPopoverPresentationController, presenter: UIViewController) {
        if let (host, frame) = anchorFrame() {
            popover.sourceView = host
            popover.sourceRect = frame
        } else {
            popover.sourceView = presenter.view
            popover.sourceRect = CGRect(
                x: presenter.view.bounds.midX,
                y: presenter.view.bounds.midY,
                width: 0,
                height: 0
            )
            popover.permittedArrowDirections = []
        }
    }

    /// The view the anchor is mounted in and the frame it covers there, or
    /// nil without one. Fabric mounts the children next to this view (its
    /// content view); the content's placeholder isn't part of the anchor.
    private func anchorFrame() -> (UIView, CGRect)? {
        guard let host = superview else { return nil }
        let children = host.subviews.filter { $0 !== self && $0 !== contentPlaceholder }
        guard let first = children.first else { return nil }
        let frame = children.dropFirst().reduce(first.frame) { $0.union($1.frame) }
        return (host, frame)
    }

    /// The anchor moved or resized in its host: the popover follows it.
    public func anchorDidChange() {
        guard let controller, !isSheet, let popover = controller.popoverPresentationController,
              let (host, frame) = anchorFrame(), popover.sourceView === host, popover.sourceRect != frame
        else { return }
        popover.sourceRect = frame
        popover.containerView?.setNeedsLayout()
    }

    private var arrowDirections: UIPopoverArrowDirection {
        let names = permittedArrowDirections.split(separator: ",").map { $0.trimmingCharacters(in: .whitespaces) }
        var directions: UIPopoverArrowDirection = []
        if names.contains("up") { directions.insert(.up) }
        if names.contains("down") { directions.insert(.down) }
        if names.contains("left") { directions.insert(.left) }
        if names.contains("right") { directions.insert(.right) }
        return directions.isEmpty ? .any : directions
    }

    /// The controller to present from: the nearest one, or whatever it is
    /// presenting already (a modal screen).
    private func presenter() -> UIViewController? {
        var responder: UIResponder? = self
        var nearest: UIViewController?
        while let next = responder?.next {
            if let vc = next as? UIViewController {
                nearest = vc
                break
            }
            responder = next
        }
        guard var vc = nearest ?? window?.rootViewController else { return nil }
        while let presented = vc.presentedViewController, !presented.isBeingDismissed {
            vc = presented
        }
        return vc
    }

    // MARK: - UIPopoverPresentationControllerDelegate

    public func adaptivePresentationStyle(
        for controller: UIPresentationController,
        traitCollection: UITraitCollection
    ) -> UIModalPresentationStyle {
        guard traitCollection.horizontalSizeClass == .compact else { return .none }
        return adaptiveStyle == "popover" ? .none : .pageSheet
    }

    public func adaptivePresentationStyle(for controller: UIPresentationController) -> UIModalPresentationStyle {
        adaptivePresentationStyle(for: controller, traitCollection: controller.traitCollection)
    }

    public func presentationController(
        _ presentationController: UIPresentationController,
        willPresentWithAdaptiveStyle style: UIModalPresentationStyle,
        transitionCoordinator: UIViewControllerTransitionCoordinator?
    ) {
        guard let controller = presentationController.presentedViewController as? PCPopoverController,
              controller === self.controller else { return }
        let sheet = style != .none
        guard sheet != isSheet else { return }
        isSheet = sheet
        // A popover and a sheet give the content different room
        resetConstraints(report: true)
        controller.view.setNeedsLayout()
    }

    public func popoverPresentationController(
        _ popoverPresentationController: UIPopoverPresentationController,
        willRepositionPopoverTo rect: UnsafeMutablePointer<CGRect>,
        in view: AutoreleasingUnsafeMutablePointer<UIView>
    ) {
        // Rotation or a new size: point at where the anchor is now.
        guard let (host, frame) = anchorFrame(), view.pointee === host else { return }
        rect.pointee = frame
    }

    public func presentationControllerDidDismiss(_ presentationController: UIPresentationController) {
        // A tap outside the popover, or a swipe down on the sheet.
        guard let controller = presentationController.presentedViewController as? PCPopoverController else { return }
        userDidDismiss(controller, animated: false)
    }
}
