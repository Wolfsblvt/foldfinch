import SwiftUI
import UIKit
import UniformTypeIdentifiers

/// The screen behind "Check Duo compatibility" in the Share Sheet.
///
/// It holds the lookup's own screen, `LookupScreen`, and does what only the extension can: read what was
/// shared, take a link out, and close. A pull down from the top of the screen closes it too.
///
/// What was shared is handed on as plain strings. Whether any of it names an App Store app is decided by
/// the core, from the numeric App Store ID in a link and from nothing else.
final class LookupViewController: UIViewController, UIGestureRecognizerDelegate {
    /// A share is one app, not a document. More than this is not looked at.
    private static let most = 8
    private static let longest = 4096
    /// How far down a pull from the top goes before letting go closes the lookup, in points, and the
    /// shorter way and the speed that make a flick count as the same.
    private static let farEnough: CGFloat = 110
    private static let flick: (far: CGFloat, fast: CGFloat) = (36, 900)

    private lazy var lookup = Lookup(
        store: FeedStore(sample: false),
        takeOut: { [weak self] url, carried in await self?.open(url, leaving: carried) ?? false },
        done: { [weak self] in self?.finish() })
    private var screen: UIHostingController<LookupScreen>?
    /// What scrolls in the lookup's screen, found once the screen has been laid out.
    private weak var scroller: UIScrollView?
    private var finished = false
    private var pullBeganAtTop = false
    /// What the pull uncovers above the screen: a line saying what letting go will do.
    private let hint = UILabel()
    private var armed = false
    private static let pullWords = (more: "Pull down to close", ready: "Let go to close")

    override func viewDidLoad() {
        super.viewDidLoad()
        // The screen's own ground, by day and by night, so nothing else shows where a pull uncovers it.
        view.backgroundColor = UIColor(Look.ground)

        hint.text = Self.pullWords.more
        hint.font = .preferredFont(forTextStyle: .footnote)
        hint.adjustsFontForContentSizeCategory = true
        hint.textColor = .secondaryLabel
        hint.textAlignment = .center
        hint.alpha = 0
        hint.isAccessibilityElement = false
        hint.frame = CGRect(x: 0, y: 0, width: view.bounds.width, height: 44)
        hint.autoresizingMask = [.flexibleWidth]
        view.addSubview(hint)

        let screen = UIHostingController(rootView: LookupScreen(lookup: lookup))
        addChild(screen)
        screen.view.frame = view.bounds
        screen.view.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        screen.view.backgroundColor = .clear
        view.addSubview(screen.view)
        screen.didMove(toParent: self)
        self.screen = screen

        // The whole sheet is one screen that scrolls, and the system's swipe to close got nothing to act
        // on there. The pull is watched here, beside the scrolling and not instead of it. While it
        // lasts the screen follows the finger and a line above it says what letting go will do; letting
        // go far enough down closes the lookup.
        let pull = UIPanGestureRecognizer(target: self, action: #selector(pulled(_:)))
        pull.delegate = self
        pull.cancelsTouchesInView = false
        view.addGestureRecognizer(pull)

        Task {
            let handed = await shared()
            await lookup.open(urls: handed.urls, texts: handed.texts)
        }
    }

    override func viewDidLayoutSubviews() {
        super.viewDidLayoutSubviews()
        findScroller()
    }

    override func viewDidDisappear(_ animated: Bool) {
        super.viewDidDisappear(animated)
        // The system can take the sheet away itself. The request is ended then too, so the app that
        // shared is not left waiting on a lookup nobody can see.
        finish()
    }

    /// Ends the request, once. Every way of closing the lookup comes through here.
    private func finish() {
        guard !finished else { return }
        finished = true
        extensionContext?.completeRequest(returningItems: nil, completionHandler: nil)
    }

    /// Closes the lookup when a pull that began with the screen at its top is let go well below where it
    /// began, or flicked downward. A pull that began further down is scrolling and is left alone.
    @objc private func pulled(_ pull: UIPanGestureRecognizer) {
        switch pull.state {
        case .began:
            findScroller()
            pullBeganAtTop = atTop
        case .changed:
            guard pullBeganAtTop else { return }
            let moved = pull.translation(in: view)
            // Only while it is still at its top. Once it has scrolled, the finger is scrolling.
            follow(atTop && moved.y > abs(moved.x) ? moved.y : 0)
        case .ended:
            guard pullBeganAtTop else { return }
            let moved = pull.translation(in: view)
            let speed = pull.velocity(in: view).y
            guard moved.y > abs(moved.x) * 2 else { return settle() }
            if moved.y >= Self.farEnough || (moved.y >= Self.flick.far && speed >= Self.flick.fast) {
                leave()
            } else {
                settle()
            }
        case .cancelled, .failed:
            settle()
        default:
            break
        }
    }

    /// Whether the screen rests at its top, where its insets put it. A point of slack, for a pull already
    /// under way. What cannot be found to scroll is never at its top: the lookup then closes by its button.
    private var atTop: Bool {
        guard let scroller else { return false }
        return scroller.contentOffset.y <= 1 - scroller.adjustedContentInset.top
    }

    /// Finds what scrolls in the lookup's screen, and keeps it from stretching at its ends: a pull down from
    /// its top moves the whole screen instead, the way a sheet moves under a finger; see `pulled`.
    private func findScroller() {
        if scroller?.window == nil { scroller = screen.flatMap { Self.firstScroller(in: $0.view) } }
        scroller?.bounces = false
    }

    private static func firstScroller(in view: UIView) -> UIScrollView? {
        if let found = view as? UIScrollView { return found }
        for inner in view.subviews {
            if let found = firstScroller(in: inner) { return found }
        }
        return nil
    }

    /// Moves the screen down with the finger and shows the line above it. Past the point where letting
    /// go closes the lookup, the line says so and the device taps once.
    private func follow(_ distance: CGFloat) {
        let down = max(0, distance)
        screen?.view.transform = CGAffineTransform(translationX: 0, y: down)
        hint.alpha = min(1, down / 48)
        hint.center.y = max(26, down / 2)
        let ready = down >= Self.farEnough
        guard ready != armed else { return }
        armed = ready
        hint.text = ready ? Self.pullWords.ready : Self.pullWords.more
        if ready { UIImpactFeedbackGenerator(style: .light).impactOccurred() }
    }

    /// The pull was let go too early: the screen goes back to where it rests.
    private func settle() {
        UIView.animate(
            withDuration: 0.3, delay: 0, usingSpringWithDamping: 0.86, initialSpringVelocity: 0, options: [],
            animations: { self.follow(0) }, completion: nil)
    }

    /// The pull was let go far enough down: the screen leaves downward, and the lookup closes.
    private func leave() {
        UIView.animate(
            withDuration: 0.18, delay: 0, options: [.curveEaseIn],
            animations: {
                self.screen?.view.transform = CGAffineTransform(translationX: 0, y: self.view.bounds.height)
                self.hint.alpha = 0
            },
            completion: { _ in self.finish() })
    }

    func gestureRecognizer(
        _ gestureRecognizer: UIGestureRecognizer, shouldRecognizeSimultaneouslyWith other: UIGestureRecognizer
    ) -> Bool {
        // The screen keeps scrolling under the pull that is being watched.
        true
    }

    /// What the Share Sheet handed over: every link and every piece of text, as plain strings.
    private func shared() async -> (urls: [String], texts: [String]) {
        var urls: [String] = []
        var texts: [String] = []
        for case let item as NSExtensionItem in extensionContext?.inputItems ?? [] {
            // Some apps put what they share in the item's own text instead of an attachment.
            if let text = item.attributedContentText?.string, !text.isEmpty { texts.append(text) }
            for provider in item.attachments ?? [] {
                if provider.hasItemConformingToTypeIdentifier(UTType.url.identifier) {
                    if let url = await Self.link(in: provider) { urls.append(url.absoluteString) }
                } else if provider.hasItemConformingToTypeIdentifier(UTType.plainText.identifier) {
                    if let text = await Self.text(in: provider) { texts.append(text) }
                }
            }
        }
        return (
            urls.prefix(Self.most).map { String($0.prefix(Self.longest)) },
            texts.prefix(Self.most).map { String($0.prefix(Self.longest)) }
        )
    }

    private static func link(in provider: NSItemProvider) async -> URL? {
        await withCheckedContinuation { (continuation: CheckedContinuation<URL?, Never>) in
            _ = provider.loadObject(ofClass: URL.self) { @Sendable url, _ in continuation.resume(returning: url) }
        }
    }

    private static func text(in provider: NSItemProvider) async -> String? {
        await withCheckedContinuation { (continuation: CheckedContinuation<String?, Never>) in
            _ = provider.loadObject(ofClass: String.self) { @Sendable text, _ in continuation.resume(returning: text) }
        }
    }

    /// Asks the system to open a link. An extension in the Share Sheet is not promised that. When the
    /// system refuses, the link is put on the pasteboard instead. When it opens, the pasteboard gets
    /// whatever was to be pasted where the link leads. Answers whether it opened.
    private func open(_ url: URL, leaving carried: URL?) async -> Bool {
        guard let context = extensionContext else {
            UIPasteboard.general.url = url
            return false
        }
        let opened = await withCheckedContinuation { (continuation: CheckedContinuation<Bool, Never>) in
            context.open(url) { @Sendable went in continuation.resume(returning: went) }
        }
        if !opened { UIPasteboard.general.url = url } else if let carried { UIPasteboard.general.url = carried }
        return opened
    }
}
