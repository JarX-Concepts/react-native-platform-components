import UIKit

/// A native search field presented in place: a `UISearchTextField`, or a
/// `UISearchBar` (around the same kind of field) while the Cancel button is
/// wanted, since only the bar has the system's localized Cancel button.
///
/// Both give the system search look: the magnifying glass, the clear
/// button, the search return key (enabled once there is text) and the
/// field's own background and corner radius.
///
/// The text and its edit counter live here, as in PCTextFieldView: user
/// edits report the counter with the text; JS pushes a controlled value back
/// with the last counter it saw, and a push older than the latest edit is
/// dropped so a slow JS round-trip can't erase what was typed meanwhile.
@objcMembers
public final class PCSearchFieldView: UIView, UITextFieldDelegate, UISearchBarDelegate {
    // MARK: - Props (set from ObjC++)

    public var placeholder: String = "" {
        didSet { if oldValue != placeholder { applyPlaceholder() } }
    }

    /// "submit" | "blurAndSubmit"
    public var submitBehavior: String = "blurAndSubmit"

    /// "enabled" | "disabled"
    public var interactivity: String = "enabled" {
        didSet { if oldValue != interactivity { applyEnabled() } }
    }

    public var autoFocus: Bool = false {
        didSet { if autoFocus && window != nil { performAutoFocus() } }
    }

    /// Screen-reader label of the field; empty = the platform's
    public var spokenLabel: String = "" {
        didSet { if oldValue != spokenLabel { applyAccessibility() } }
    }

    /// accessibilityIdentifier of the input (the host keeps none)
    public var inputTestID: String = "" {
        didSet { if oldValue != inputTestID { applyAccessibility() } }
    }

    public var trailingIconTestID: String = "" {
        didSet { if oldValue != trailingIconTestID { applyTrailing() } }
    }

    public var trailingIconSpokenLabel: String = "" {
        didSet { if oldValue != trailingIconSpokenLabel { applyTrailing() } }
    }

    /// Cursor and Cancel button color; nil = inherited tint
    public var accentColor: UIColor? {
        didSet { if oldValue != accentColor { tintColor = accentColor } }
    }

    /// The field's rounded box; nil = the system's
    public var containerColor: UIColor? {
        didSet { if oldValue != containerColor { applyColors() } }
    }

    public var textColor: UIColor? {
        didSet { if oldValue != textColor { applyColors() } }
    }

    public var placeholderTextColor: UIColor? {
        didSet { if oldValue != placeholderTextColor { applyPlaceholder() } }
    }

    /// Largest scale of the text with Dynamic Type; below 1 = no cap
    public var maxFontSizeMultiplier: CGFloat = 0 {
        didSet { if oldValue != maxFontSizeMultiplier { applyFonts() } }
    }

    /// "never" | "always" | "whileEditing": the search bar's Cancel button
    public var cancelButton: String = "never" {
        didSet { if oldValue != cancelButton { applyCancelButton() } }
    }

    // MARK: - Events back to ObjC++

    public var onChange: ((String, Int) -> Void)?
    public var onFocusChange: ((Bool, String) -> Void)?
    public var onSubmit: ((String) -> Void)?
    public var onCancel: ((String) -> Void)?
    public var onTrailingIconPress: (() -> Void)?

    /// Called when the height may have changed (the text size, the field
    /// becoming a search bar), so the Fabric measurement can be refreshed.
    public var onNeedsRemeasure: (() -> Void)?

    // MARK: - State

    public private(set) var text: String = ""
    private var nativeEventCount = 0
    private var initialTextApplied = false
    private var autoFocusDone = false

    private let standaloneField = UISearchTextField()
    /// The bar, while there is a Cancel button
    private var searchBar: UISearchBar?

    private var trailingIcon = PCButtonSupport.Icon.none
    private var trailingImage: UIImage?
    private var trailingIconGeneration = 0

    /// The field being edited: the standalone one, or the bar's own
    private var field: UISearchTextField {
        searchBar?.searchTextField ?? standaloneField
    }

    /// The view laid out in the host
    private var content: UIView {
        searchBar ?? standaloneField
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
        configure(standaloneField)
        standaloneField.delegate = self
        addSubview(standaloneField)
        applyFonts()
        applyColors()
        applyPlaceholder()
        applyAccessibility()
        applyEnabled()
        applyTrailing()
    }

    /// What both kinds of field get: the search key, enabled once there is
    /// text, and edits reported as they happen.
    private func configure(_ input: UISearchTextField) {
        input.returnKeyType = .search
        input.enablesReturnKeyAutomatically = true
        input.adjustsFontForContentSizeCategory = true
        input.clearButtonMode = .whileEditing
        input.addTarget(self, action: #selector(fieldEdited), for: .editingChanged)
    }

    // MARK: - Text

    /// The text the field starts with; only the first value is used (see setText).
    public func applyInitialText(_ value: String) {
        guard !initialTextApplied else { return }
        initialTextApplied = true
        setTextInternal(value)
    }

    /// A controlled value from JS. Dropped when the user has edited since
    /// `eventCount` was reported: the edit event that follows carries the
    /// text JS should reconcile against.
    public func setText(_ value: String, eventCount: Int) {
        guard eventCount >= nativeEventCount, value != text else { return }
        // Replacing text mid-composition (Japanese, Chinese keyboards) would
        // break the composition; the next edit reconciles instead
        guard field.markedTextRange == nil else { return }
        setTextInternal(value)
    }

    /// Clears the text as if the user had, so JS gets a change event.
    public func clear() {
        guard !text.isEmpty else { return }
        setTextInternal("")
        reportEdit()
    }

    public func focus() {
        field.becomeFirstResponder()
    }

    public func blur() {
        field.resignFirstResponder()
    }

    public func setTrailingIcon(type: String, name: String, request: String, uri: String, scale: CGFloat, tinted: Bool) {
        let next = PCButtonSupport.Icon(type: type, name: name, uri: uri, scale: scale, tinted: tinted, request: request)
        guard next != trailingIcon else { return }
        trailingIcon = next
        trailingIconGeneration += 1
        let generation = trailingIconGeneration
        trailingImage = PCButtonSupport.image(for: next) { [weak self] image in
            guard let self, self.trailingIconGeneration == generation else { return }
            self.trailingImage = image
            self.applyTrailing()
        }
        applyTrailing()
    }

    private func setTextInternal(_ value: String) {
        field.text = value
        text = value
        updateTrailingVisibility()
    }

    private func reportEdit() {
        nativeEventCount += 1
        onChange?(text, nativeEventCount)
    }

    /// A user edit: typing, the clear button, dictation. Both the field's
    /// editing-changed action and the search bar's delegate report it; the
    /// second finds nothing new.
    @objc private func fieldEdited() {
        let current = field.text ?? ""
        guard current != text else { return }
        text = current
        updateTrailingVisibility()
        reportEdit()
    }

    /// The search key: submits, and blurs unless submitBehavior is "submit".
    private func handleReturn() {
        onSubmit?(text)
        if submitBehavior != "submit" { blur() }
    }

    private func didBeginEditing() {
        if cancelButton == "whileEditing" {
            searchBar?.setShowsCancelButton(true, animated: true)
            searchBar?.layoutIfNeeded()
            tagCancelButton()
        }
        onFocusChange?(true, text)
    }

    private func didEndEditing() {
        if cancelButton == "whileEditing" {
            searchBar?.setShowsCancelButton(false, animated: true)
        }
        onFocusChange?(false, text)
    }

    // MARK: - UITextFieldDelegate (the standalone field)

    public func textFieldDidBeginEditing(_ textField: UITextField) {
        didBeginEditing()
    }

    public func textFieldDidEndEditing(_ textField: UITextField) {
        didEndEditing()
    }

    /// The clear button doesn't send .editingChanged on every iOS version;
    /// report the cleared text once UIKit has applied it, unless it did.
    public func textFieldShouldClear(_ textField: UITextField) -> Bool {
        DispatchQueue.main.async { [weak self] in self?.fieldEdited() }
        return true
    }

    public func textFieldShouldReturn(_ textField: UITextField) -> Bool {
        handleReturn()
        return true
    }

    // MARK: - UISearchBarDelegate (the search bar)

    public func searchBarTextDidBeginEditing(_ searchBar: UISearchBar) {
        didBeginEditing()
    }

    public func searchBarTextDidEndEditing(_ searchBar: UISearchBar) {
        didEndEditing()
    }

    public func searchBar(_ searchBar: UISearchBar, textDidChange searchText: String) {
        fieldEdited()
    }

    public func searchBarSearchButtonClicked(_ searchBar: UISearchBar) {
        handleReturn()
    }

    /// Cancel ends the search, as a search controller's does: the text is
    /// cleared (a change JS hears of) and the field loses focus.
    public func searchBarCancelButtonClicked(_ searchBar: UISearchBar) {
        if !text.isEmpty {
            setTextInternal("")
            reportEdit()
        }
        blur()
        onCancel?(text)
    }

    public func searchBarBookmarkButtonClicked(_ searchBar: UISearchBar) {
        onTrailingIconPress?()
    }

    // MARK: - Props handling

    /// Builds or drops the search bar: a field with a Cancel button is the
    /// bar's own search field, which takes over the text and focus.
    private func applyCancelButton() {
        let wantsBar = cancelButton == "always" || cancelButton == "whileEditing"
        if wantsBar, searchBar == nil {
            let wasFocused = standaloneField.isFirstResponder
            let bar = UISearchBar()
            // The field alone, without the bar's own background
            bar.searchBarStyle = .minimal
            bar.delegate = self
            configure(bar.searchTextField)
            bar.searchTextField.text = text
            standaloneField.removeFromSuperview()
            addSubview(bar)
            searchBar = bar
            if wasFocused { bar.searchTextField.becomeFirstResponder() }
        } else if !wantsBar, let bar = searchBar {
            let wasFocused = bar.searchTextField.isFirstResponder
            bar.removeFromSuperview()
            searchBar = nil
            standaloneField.text = text
            addSubview(standaloneField)
            if wasFocused { standaloneField.becomeFirstResponder() }
        }
        if let bar = searchBar {
            let shows = cancelButton == "always" || field.isFirstResponder
            bar.setShowsCancelButton(shows, animated: false)
        }
        applyFonts()
        applyColors()
        applyPlaceholder()
        applyAccessibility()
        applyEnabled()
        applyTrailing()
        setNeedsLayout()
        onNeedsRemeasure?()
    }

    private var inputFont: UIFont {
        PCFieldSupport.scaledFont(.body, maxFontSizeMultiplier: maxFontSizeMultiplier, traits: traitCollection)
    }

    private func applyFonts() {
        field.font = inputFont
        applyPlaceholder()
        applyTrailing()
        setNeedsLayout()
        onNeedsRemeasure?()
    }

    private func applyPlaceholder() {
        if let color = placeholderTextColor, !placeholder.isEmpty {
            field.attributedPlaceholder = NSAttributedString(
                string: placeholder,
                attributes: [.foregroundColor: color, .font: inputFont]
            )
        } else {
            field.attributedPlaceholder = nil
            field.placeholder = placeholder.isEmpty ? nil : placeholder
        }
    }

    private func applyColors() {
        // UISearchTextField paints its rounded box with its background color
        field.backgroundColor = containerColor
        field.textColor = textColor ?? .label
    }

    private func applyEnabled() {
        let enabled = interactivity != "disabled"
        field.isEnabled = enabled
        searchBar?.isUserInteractionEnabled = enabled
        if !enabled, field.isFirstResponder { blur() }
    }

    private func applyAccessibility() {
        field.accessibilityLabel = spokenLabel.isEmpty ? nil : spokenLabel
        field.accessibilityIdentifier = inputTestID.isEmpty ? nil : inputTestID
    }

    /// The trailing action: the bar's bookmark button, which UIKit shows
    /// while the field is empty, or the standalone field's right view, shown
    /// the same way (see updateTrailingVisibility).
    private func applyTrailing() {
        let image = trailingImage.map { image in
            image.applyingSymbolConfiguration(UIImage.SymbolConfiguration(font: inputFont)) ?? image
        }
        if let bar = searchBar {
            bar.setImage(image, for: .bookmark, state: .normal)
            bar.showsBookmarkButton = image != nil
            standaloneField.rightView = nil
            setNeedsLayout()
            return
        }
        guard let image else {
            standaloneField.rightView = nil
            standaloneField.rightViewMode = .never
            return
        }
        let button = PCAccessoryButton(type: .system)
        button.setImage(image, for: .normal)
        button.tintColor = trailingIcon.tinted ? .secondaryLabel : nil
        button.action = { [weak self] in self?.onTrailingIconPress?() }
        applyTrailingAccessibility(button)
        // The field places its right view from the view's size: room for the
        // image and a margin on each side
        let size = image.size
        button.frame = CGRect(x: 0, y: 0, width: ceil(size.width) + 12, height: max(30, ceil(size.height)))
        standaloneField.rightView = button
        updateTrailingVisibility()
    }

    private func applyTrailingAccessibility(_ view: UIView) {
        view.accessibilityIdentifier = trailingIconTestID.isEmpty ? nil : trailingIconTestID
        if !trailingIconSpokenLabel.isEmpty {
            view.accessibilityLabel = trailingIconSpokenLabel
        }
    }

    /// The right view takes the clear button's slot, so it shows while the
    /// field is empty, as a search bar's bookmark button does.
    private func updateTrailingVisibility() {
        guard searchBar == nil else { return }
        standaloneField.rightViewMode = standaloneField.rightView != nil && text.isEmpty ? .always : .never
    }

    private func performAutoFocus() {
        guard !autoFocusDone else { return }
        autoFocusDone = true
        DispatchQueue.main.async { [weak self] in self?.focus() }
    }

    public override func didMoveToWindow() {
        super.didMoveToWindow()
        if window != nil, autoFocus { performAutoFocus() }
    }

    public override func traitCollectionDidChange(_ previousTraitCollection: UITraitCollection?) {
        super.traitCollectionDidChange(previousTraitCollection)
        if previousTraitCollection?.preferredContentSizeCategory != traitCollection.preferredContentSizeCategory {
            applyFonts()
            // UIKit passes the new traits to the subviews after this, and
            // they resize their own text then; measure again once they have
            DispatchQueue.main.async { [weak self] in self?.applyFonts() }
        }
    }

    // MARK: - Layout

    private func contentHeight(for width: CGFloat) -> CGFloat {
        let fitted = content.sizeThatFits(CGSize(width: max(1, width), height: .greatestFiniteMagnitude))
        if searchBar != nil {
            // The bar keeps its height at large text sizes; its field grows
            // past it, so make room for the field and the bar's margins
            let fieldHeight = ceil(field.sizeThatFits(CGSize(width: max(1, width), height: .greatestFiniteMagnitude)).height)
            return max(ceil(fitted.height), fieldHeight + 20)
        }
        return max(36, ceil(fitted.height))
    }

    public override func layoutSubviews() {
        super.layoutSubviews()
        let height = contentHeight(for: bounds.width)
        content.frame = CGRect(x: 0, y: max(0, (bounds.height - height) / 2), width: bounds.width, height: height)
        if let bar = searchBar, bar.showsBookmarkButton, let bookmark = bar.searchTextField.rightView {
            applyTrailingAccessibility(bookmark)
        }
        tagCancelButton()
    }

    /// Gives the bar's Cancel button the id "<testID>-cancel" so UI tests can
    /// find it whatever UIKit draws (a localized "Cancel" before iOS 26, a
    /// glass close button since). The button is the bar's only button
    /// outside its text field.
    private func tagCancelButton() {
        guard let bar = searchBar, bar.showsCancelButton, !inputTestID.isEmpty else { return }
        var stack: [UIView] = bar.subviews
        while let view = stack.popLast() {
            if view === bar.searchTextField { continue }
            if let button = view as? UIButton {
                button.accessibilityIdentifier = inputTestID + "-cancel"
                return
            }
            stack.append(contentsOf: view.subviews)
        }
    }

    /// Called by the measuring pipeline to get the size for Yoga layout: the
    /// height the field needs at the given width. The width is whatever Yoga
    /// offers; a search field fills its row.
    @objc public func sizeForLayout(withConstrainedTo constrainedSize: CGSize) -> CGSize {
        let width: CGFloat
        if constrainedSize.width > 0 && constrainedSize.width < CGFloat.greatestFiniteMagnitude {
            width = constrainedSize.width
        } else if bounds.width > 0 {
            width = bounds.width
        } else {
            width = PCConstants.fallbackWidth
        }
        return CGSize(width: 0, height: contentHeight(for: width))
    }
}
