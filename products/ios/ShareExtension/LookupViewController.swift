import UIKit
import UniformTypeIdentifiers
import WebKit

/// The screen behind "Check Duo compatibility" in the Share Sheet.
///
/// It shows one bundled page, the same lookup the design direction draws, and answers the four things
/// that page may ask: what was shared, one provider's records about one app, to take a link out, and to
/// close. The page cannot reach the network itself, and it names a provider only by its id. A pull down
/// from the top of the page closes it too.
///
/// What was shared is handed to the page as plain strings. Whether any of it names an App Store app is
/// decided there, by the core, from the numeric App Store ID in a link and from nothing else.
final class LookupViewController: UIViewController, WKNavigationDelegate, WKScriptMessageHandlerWithReply,
    UIGestureRecognizerDelegate
{
    private static let ports = ["shared", "feeds", "open", "done"]
    private static let store = FeedStore(sample: false)
    /// A share is one app, not a document. More than this is not looked at.
    private static let most = 8
    private static let longest = 4096
    /// How far down a pull from the top goes before letting go closes the lookup, in points, and the
    /// shorter way and the speed that make a flick count as the same.
    private static let farEnough: CGFloat = 110
    private static let flick: (far: CGFloat, fast: CGFloat) = (36, 900)

    private var webView: WKWebView?
    private var finished = false
    private var pullBeganAtTop = false
    /// What the pull uncovers above the page: a line saying what letting go will do.
    private let hint = UILabel()
    private var armed = false
    private static let pullWords = (more: "Pull down to close", ready: "Let go to close")

    override func viewDidLoad() {
        super.viewDidLoad()
        // The page's own ground, by day and by night, so nothing else shows where the page ends.
        view.backgroundColor = UIColor { traits in
            traits.userInterfaceStyle == .dark
                ? UIColor(red: 0x0C / 255.0, green: 0x1B / 255.0, blue: 0x20 / 255.0, alpha: 1)
                : UIColor(red: 0xF2 / 255.0, green: 0xF5 / 255.0, blue: 0xF4 / 255.0, alpha: 1)
        }

        let configuration = WKWebViewConfiguration()
        for name in Self.ports {
            configuration.userContentController.addScriptMessageHandler(self, contentWorld: .page, name: name)
        }
        let webView = WKWebView(frame: view.bounds, configuration: configuration)
        webView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        webView.navigationDelegate = self
        webView.allowsLinkPreview = false
        webView.isOpaque = false
        webView.backgroundColor = .clear
        webView.scrollView.backgroundColor = .clear
        // The page keeps clear of the display's edges itself, as the app's page does.
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        // The page does not stretch at its ends. A pull down from its top moves the whole page instead,
        // the way a sheet moves under a finger; see `pulled`.
        webView.scrollView.bounces = false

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

        view.addSubview(webView)
        self.webView = webView

        // The whole sheet is one page that scrolls, so the system's swipe to close gets nothing to act
        // on. The pull is watched here, beside the page's scrolling and not instead of it. While it
        // lasts the page follows the finger and a line above it says what letting go will do; letting
        // go far enough down closes the lookup.
        let pull = UIPanGestureRecognizer(target: self, action: #selector(pulled(_:)))
        pull.delegate = self
        pull.cancelsTouchesInView = false
        view.addGestureRecognizer(pull)

        if let page = Bundle.main.url(forResource: "lookup", withExtension: "html") {
            webView.loadFileURL(page, allowingReadAccessTo: page)
        } else {
            webView.loadHTMLString(
                "<meta name=viewport content='width=device-width'><p style='font: 17px system-ui; padding: 40px 24px'>"
                    + "This build was made without the lookup page. Build it first; see products/ios/README.md.</p>",
                baseURL: nil)
        }
    }

    override func viewDidDisappear(_ animated: Bool) {
        super.viewDidDisappear(animated)
        // The page's ports hold on to this screen. Once it is gone, nothing should.
        webView?.configuration.userContentController.removeAllScriptMessageHandlers()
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

    /// Closes the lookup when a pull that began with the page at its top is let go well below where it
    /// began, or flicked downward. A pull that began further down the page is scrolling and is left alone.
    @objc private func pulled(_ pull: UIPanGestureRecognizer) {
        switch pull.state {
        case .began:
            // At its top the page rests where its insets put it. A point of slack, for a pull already under way.
            pullBeganAtTop = false
            guard let scroller = webView?.scrollView else { return }
            pullBeganAtTop = scroller.contentOffset.y <= 1 - scroller.adjustedContentInset.top
        case .changed:
            guard pullBeganAtTop, let scroller = webView?.scrollView else { return }
            let moved = pull.translation(in: view)
            // Only while the page is still at its top. Once it has scrolled, the finger is scrolling.
            let atTop = scroller.contentOffset.y <= 1 - scroller.adjustedContentInset.top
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

    /// Moves the page down with the finger and shows the line above it. Past the point where letting
    /// go closes the lookup, the line says so and the device taps once.
    private func follow(_ distance: CGFloat) {
        guard let webView else { return }
        let down = max(0, distance)
        webView.transform = CGAffineTransform(translationX: 0, y: down)
        hint.alpha = min(1, down / 48)
        hint.center.y = max(26, down / 2)
        let ready = down >= Self.farEnough
        guard ready != armed else { return }
        armed = ready
        hint.text = ready ? Self.pullWords.ready : Self.pullWords.more
        if ready { UIImpactFeedbackGenerator(style: .light).impactOccurred() }
    }

    /// The pull was let go too early: the page goes back to where it rests.
    private func settle() {
        UIView.animate(
            withDuration: 0.3, delay: 0, usingSpringWithDamping: 0.86, initialSpringVelocity: 0, options: [],
            animations: { self.follow(0) }, completion: nil)
    }

    /// The pull was let go far enough down: the page leaves downward, and the lookup closes.
    private func leave() {
        guard let webView else { return finish() }
        UIView.animate(
            withDuration: 0.18, delay: 0, options: [.curveEaseIn],
            animations: {
                webView.transform = CGAffineTransform(translationX: 0, y: self.view.bounds.height)
                self.hint.alpha = 0
            },
            completion: { _ in self.finish() })
    }

    func gestureRecognizer(
        _ gestureRecognizer: UIGestureRecognizer, shouldRecognizeSimultaneouslyWith other: UIGestureRecognizer
    ) -> Bool {
        // The page keeps scrolling under the pull that is being watched.
        true
    }

    /// Answers the page. Only the bundled page's main frame is heard.
    func userContentController(
        _ userContentController: WKUserContentController, didReceive message: WKScriptMessage
    ) async -> (Any?, String?) {
        guard message.frameInfo.isMainFrame else { return (nil, "not understood") }
        let body = message.body as? [String: Any]
        switch message.name {
        case "shared":
            let handed = await shared()
            return (handed, nil)
        case "feeds":
            guard let question = AppRecords.Question(body) else { return (nil, "not understood") }
            let records = await AppRecords.answer(question, from: Self.store)
            return (records.message, nil)
        case "open":
            // Provider data is untrusted, so only web links are ever taken out.
            guard let url = Self.webLink(body?["url"]) else { return (nil, "not understood") }
            // A community's form wants the app's link pasted into it, so that link comes along.
            let went = await open(url, leaving: Self.webLink(body?["carry"]))
            return (went, nil)
        case "done":
            finish()
            return (true, nil)
        default:
            return (nil, "not understood")
        }
    }

    /// What the Share Sheet handed over: every link and every piece of text, as plain strings.
    private func shared() async -> [String: Any] {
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
        return [
            "urls": urls.prefix(Self.most).map { String($0.prefix(Self.longest)) },
            "texts": texts.prefix(Self.most).map { String($0.prefix(Self.longest)) },
        ]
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

    /// A link of the web's own kinds, of a length a link has, and nothing else.
    private static func webLink(_ value: Any?) -> URL? {
        guard let text = value as? String, text.count <= longest, let url = URL(string: text),
            url.scheme == "https" || url.scheme == "http"
        else { return nil }
        return url
    }

    /// Asks the system to open a link. An extension in the Share Sheet is not promised that. When the
    /// system refuses, the link is put on the pasteboard instead. When it opens, the pasteboard gets
    /// whatever was to be pasted where the link leads. Answers which happened: "opened" or "copied".
    private func open(_ url: URL, leaving carried: URL?) async -> String {
        guard let context = extensionContext else {
            UIPasteboard.general.url = url
            return "copied"
        }
        let opened = await withCheckedContinuation { (continuation: CheckedContinuation<Bool, Never>) in
            context.open(url) { @Sendable went in continuation.resume(returning: went) }
        }
        if !opened { UIPasteboard.general.url = url } else if let carried { UIPasteboard.general.url = carried }
        return opened ? "opened" : "copied"
    }

    func webView(
        _ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction
    ) async -> WKNavigationActionPolicy {
        // The page is one bundled file and stays that. A link is handed over through the `open` port.
        guard let url = navigationAction.request.url else { return .cancel }
        return url.isFileURL || url.scheme == "about" ? .allow : .cancel
    }
}
