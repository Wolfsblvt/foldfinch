import SwiftUI
import UIKit
import WebKit

/// Shows the proposed design direction full screen.
///
/// This is a carrier for judging the direction on a real device, not the product's interface. The page is
/// bundled with the app, loads nothing from the network and sends nothing. A link that leaves it opens in
/// the browser.
struct DirectionView: UIViewRepresentable {
    func makeCoordinator() -> Coordinator {
        Coordinator()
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
    final class Coordinator: NSObject, WKNavigationDelegate {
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
