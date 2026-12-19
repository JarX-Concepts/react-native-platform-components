import UIKit

/// A decorative icon sized like the text next to it: GlassDisclosure's pill
/// indicator. React Native lays the view out at the text's scale, so the icon
/// fills its bounds: symbols get a point size relative to them, images fit
/// them.
@objcMembers
public final class PCIconView: UIView {
    /// The unscaled frame React Native lays the view out at (IconNativeComponent's `size`)
    private static let baseSize: CGFloat = 20
    /// UIKit's title menu chevron uses the headline text style: 17 pt at the
    /// default text size, in a 20 pt view
    private static let disclosurePointSize: CGFloat = 17
    /// Other symbols take the pill title's size (15 pt)
    private static let symbolPointSize: CGFloat = 15

    private let imageView = UIImageView()
    private var icon = PCButtonSupport.Icon.none
    private var image: UIImage?
    private var iconGeneration = 0
    private var laidOutHeight: CGFloat = 0

    /// UIKit's navigation title menu indicator instead of `icon`
    public var disclosure = false {
        didSet {
            guard disclosure != oldValue else { return }
            apply()
        }
    }

    /// Tint of symbols and template images
    public var color: UIColor? {
        didSet { apply() }
    }

    public override init(frame: CGRect) {
        super.init(frame: frame)
        isUserInteractionEnabled = false
        isAccessibilityElement = false
        accessibilityElementsHidden = true
        imageView.translatesAutoresizingMaskIntoConstraints = true
        addSubview(imageView)
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) has not been implemented")
    }

    public func setIcon(type: String, name: String, request: String, uri: String, scale: CGFloat, tinted: Bool) {
        let next = PCButtonSupport.Icon(type: type, name: name, uri: uri, scale: scale, tinted: tinted, request: request)
        guard next != icon else { return }
        icon = next
        iconGeneration += 1
        let generation = iconGeneration
        image = PCButtonSupport.image(for: next) { [weak self] loaded in
            guard let self, self.iconGeneration == generation else { return }
            self.image = loaded
            self.apply()
        }
        apply()
    }

    public override func layoutSubviews() {
        super.layoutSubviews()
        imageView.frame = bounds
        // The text scale changed: symbols get a new point size
        if bounds.height != laidOutHeight {
            laidOutHeight = bounds.height
            apply()
        }
    }

    public override func traitCollectionDidChange(_ previousTraitCollection: UITraitCollection?) {
        super.traitCollectionDidChange(previousTraitCollection)
        // The palette's dynamic colors resolve against the new appearance
        if disclosure,
           traitCollection.hasDifferentColorAppearance(comparedTo: previousTraitCollection) {
            apply()
        }
    }

    /// How large the text around the view is, relative to the default size
    private var textScale: CGFloat {
        bounds.height > 0 ? bounds.height / Self.baseSize : 1
    }

    private func apply() {
        if disclosure {
            // As UIKit draws a navigation title menu's chevron
            // (UINavigationItem.titleMenuProvider): a secondary-label chevron
            // in a filled circle
            var configuration = UIImage.SymbolConfiguration(
                pointSize: Self.disclosurePointSize * textScale,
                weight: .semibold
            )
            configuration = configuration.applying(
                UIImage.SymbolConfiguration(paletteColors: [.secondaryLabel, .secondarySystemFill])
            )
            imageView.image = UIImage(systemName: "chevron.down.circle.fill", withConfiguration: configuration)
            imageView.contentMode = .center
            imageView.tintColor = nil
            return
        }

        imageView.tintColor = color
        guard let image else {
            imageView.image = nil
            return
        }
        if image.isSymbolImage {
            // Semibold, as the pill's title
            imageView.image = image.applyingSymbolConfiguration(
                UIImage.SymbolConfiguration(pointSize: Self.symbolPointSize * textScale, weight: .semibold)
            ) ?? image
            imageView.contentMode = .center
        } else {
            imageView.image = image
            imageView.contentMode = .scaleAspectFit
        }
    }
}
