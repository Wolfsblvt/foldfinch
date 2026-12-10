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

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .systemGroupedBackground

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
        view.addSubview(webView)
        self.webView = webView

        // The whole sheet is one page that scrolls. A pull down from its top is the page's own: it
        // stretches, shows the sheet behind it, and springs back, and the system's swipe to close gets
        // nothing to act on. So the same pull is watched here, beside the page's scrolling and not
        // instead of it, and letting go far enough down closes the lookup.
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
        case .ended:
            guard pullBeganAtTop else { return }
            let moved = pull.translation(in: view)
            let speed = pull.velocity(in: view).y
            guard moved.y > abs(moved.x) * 2 else { return }
            if moved.y >= Self.farEnough || (moved.y >= Self.flick.far && speed >= Self.flick.fast) { finish() }
        default:
            break
        }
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
