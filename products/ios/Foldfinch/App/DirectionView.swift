import SafariServices
import SwiftUI
import UIKit
import WebKit

/// Shows the proposed design direction full screen, with the directories' real data behind it.
///
/// This is a carrier for judging the direction on a real device, not the product's interface. The page is
/// bundled with the app and cannot reach the network itself. It asks the app, by provider id, for a
/// directory's file; `FeedStore` fetches and keeps those files. It asks, by App Store ID, for the icons of
/// the apps on screen; `IconStore` fetches and keeps those, and Apple's badge with them. A link that leaves
/// the page opens in the browser.
struct DirectionView: UIViewRepresentable {
    func makeCoordinator() -> Coordinator {
        // A launch that names a scene is a photograph: it reads the bundled sample and asks no provider.
        Coordinator(sample: !Self.scene.isEmpty)
    }

    /// The screen a launch asked for, as in `-scene "tab=settings&theme=dark"`, or nothing.
    ///
    /// This is how one build is photographed on many screens. Only the characters a scene is made of are
    /// kept, so whatever starts the app cannot put script into the page.
    private static var scene: String {
        let arguments = ProcessInfo.processInfo.arguments
        guard let flag = arguments.firstIndex(of: "-scene"), arguments.indices.contains(flag + 1) else { return "" }
        return arguments[flag + 1].filter { $0.isASCII && ($0.isLetter || $0.isNumber || "=&,-_".contains($0)) }
    }

    func makeUIView(context: Context) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        // On a wide display the page would open as a board of screens; here it is always the prototype alone.
        let scene = Self.scene
        configuration.userContentController.addUserScript(WKUserScript(
            source: "location.hash = 'solo\(scene.isEmpty ? "" : "?" + scene)';",
            injectionTime: .atDocumentStart, forMainFrameOnly: true))
        // An app does not pinch-zoom its own interface.
        configuration.userContentController.addUserScript(WKUserScript(
            source: """
                document.querySelector('meta[name="viewport"]')
                    ?.setAttribute('content', 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover');
                """,
            injectionTime: .atDocumentEnd, forMainFrameOnly: true))

        for name in Coordinator.ports {
            configuration.userContentController.addScriptMessageHandler(context.coordinator, contentWorld: .page, name: name)
        }

        let webView = WKWebView(frame: .zero, configuration: configuration)
        webView.navigationDelegate = context.coordinator
        webView.allowsLinkPreview = false
        webView.isOpaque = false
        webView.backgroundColor = UIColor(named: "LaunchBackground")
        webView.scrollView.backgroundColor = .clear
        webView.scrollView.bounces = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never

        if let page = Bundle.main.url(forResource: "direction", withExtension: "html") {
            webView.loadFileURL(page, allowingReadAccessTo: page)
        } else {
            webView.loadHTMLString(
                "<meta name=viewport content='width=device-width'><p style='font: 17px system-ui; padding: 80px 24px'>"
                    + "This build was made without the design direction. Build it first; see products/ios/README.md.</p>",
                baseURL: nil)
        }
        return webView
    }

    func updateUIView(_ webView: WKWebView, context: Context) {}

    @MainActor
    final class Coordinator: NSObject, WKNavigationDelegate, WKScriptMessageHandlerWithReply {
        /// The four things the page may ask the app for: a directory's file, what the person kept, to be
        /// taken to a place in the system's Settings, and the icons of the apps it is showing.
        static let ports = ["feeds", "settings", "system", "icons"]
        private static let keptKey = "kept"
        /// The Safari Web Extension's identifier, as fixed in docs/DECISIONS.md.
        private static let safariExtension = "com.wolfsblvt.foldfinch.SafariExtension"

        private let sample: Bool
        private let store: FeedStore
        private let icons: IconStore

        init(sample: Bool) {
            self.sample = sample
            store = FeedStore(sample: sample)
            icons = IconStore(sample: sample)
        }

        /// Answers the page. Only the bundled page's main frame is heard, and it can name a provider only by
        /// its id: which address that means is decided by the bundled list, not by the page.
        func userContentController(
            _ userContentController: WKUserContentController, didReceive message: WKScriptMessage
        ) async -> (Any?, String?) {
            guard message.frameInfo.isMainFrame, let body = message.body as? [String: Any] else {
                return (nil, "not understood")
            }
            switch message.name {
            case "feeds":
                guard let id = body["feed"] as? String,
                    let want = (body["want"] as? String).flatMap(FeedStore.Want.init(rawValue:))
                else { return (nil, "not understood") }
                let have = (body["have"] as? String).flatMap { try? Date($0, strategy: .iso8601) }
                let copy = await store.copy(of: id, want: want, have: have)
                let reply: [String: Any] = [
                    "text": Self.orNull(copy.text),
                    "savedAt": Self.orNull(copy.savedAt?.formatted(.iso8601)),
                    "checkedAt": Self.orNull(copy.checkedAt?.formatted(.iso8601)),
                    "problem": Self.orNull(copy.problem),
                    "sample": copy.sample,
                ]
                return (reply, nil)
            case "settings":
                // What the person kept (their shortlist, their default report site) stays on this device.
                if let save = body["save"] as? String, save.utf8.count < 200_000 {
                    if !sample { UserDefaults.standard.set(save, forKey: Self.keptKey) }
                    return (true, nil)
                }
                let kept = sample ? nil : UserDefaults.standard.string(forKey: Self.keptKey)
                let reply: [String: Any] = ["sample": sample, "kept": Self.orNull(kept), "extensions": Self.extensions]
                return (reply, nil)
            case "system":
                // The one place the page may ask to be taken. A photograph stays where it is.
                guard body["open"] as? String == "safari-extensions" else { return (nil, "not understood") }
                if sample { return ("none", nil) }
                return (await Self.openSafariExtensions(), nil)
            case "icons":
                // The page names apps only by App Store ID. Which address that means is decided here.
                guard let ids = body["ids"] as? [NSNumber],
                    let size = (body["size"] as? String).flatMap(IconStore.Size.init(rawValue:))
                else { return (nil, "not understood") }
                let answer = await icons.icons(for: ids.map(\.intValue), size: size)
                var images: [String: Any] = [:]
                for (id, image) in answer.images { images[String(id)] = image }
                // An app without an icon is told apart from one not answered yet, which is left out.
                for id in answer.none { images[String(id)] = NSNull() }
                var reply: [String: Any] = ["icons": images, "again": NSNull(), "badge": NSNull()]
                if let again = answer.again { reply["again"] = again }
                if let badge = answer.badge { reply["badge"] = badge }
                return (reply, nil)
            default:
                return (nil, "not understood")
            }
        }

        /// The extensions this build carries, by bundle identifier, so the page never explains how to
        /// turn on something that is not there.
        private static var extensions: [String] {
            guard let folder = Bundle.main.builtInPlugInsURL,
                let found = try? FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: nil)
            else { return [] }
            return found.compactMap { Bundle(url: $0)?.bundleIdentifier }
        }

        /// Opens Safari's extension settings where the system offers that, and otherwise this app's own
        /// page in Settings. Answers where it went: "extensions", "settings" or "none".
        private static func openSafariExtensions() async -> String {
            if #available(iOS 26.2, *) {
                do {
                    try await SFSafariSettings.openExtensionsSettings(forIdentifiers: [safariExtension])
                    return "extensions"
                } catch {
                    // Not offered here, or the extension is not in this build. The app's page is the next best place.
                }
            }
            guard let settings = URL(string: UIApplication.openSettingsURLString) else { return "none" }
            return await UIApplication.shared.open(settings) ? "settings" : "none"
        }

        /// The page reads a missing value as `null`.
        private static func orNull(_ value: String?) -> Any {
            if let value { return value }
            return NSNull()
        }

        func webView(
            _ webView: WKWebView, decidePolicyFor navigationAction: WKNavigationAction
        ) async -> WKNavigationActionPolicy {
            guard let url = navigationAction.request.url else { return .cancel }
            if url.isFileURL || url.scheme == "about" { return .allow }
            // Provider data is untrusted, so only web links leave the app, and they leave it for the browser.
            if url.scheme == "http" || url.scheme == "https" {
                _ = await UIApplication.shared.open(url)
            }
            return .cancel
        }
    }
}
