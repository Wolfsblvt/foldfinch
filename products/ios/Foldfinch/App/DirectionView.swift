import SafariServices
import SwiftUI
import UIKit
import WebKit

/// Shows the proposed design direction full screen, with the directories' real data behind it.
///
/// This is a carrier for judging the direction on a real device, not the product's interface. The page is
/// bundled with the app and cannot reach the network itself. It asks the app, by provider id, for a
/// directory's file; `FeedStore` fetches and keeps those files. It asks, by App Store ID, for the icons of
/// the apps on screen; `IconStore` fetches and keeps those, and Apple's badge with them. It asks for what
/// the person saw themselves; `SeenStore` keeps that. It asks for the system's share sheet when the
/// person shares their own report. It asks for the screenshots a person chooses to be read; `Screenshots`
/// shows the system's picker and reads them on the device. It hands over the names in them that no
/// directory has, to be looked up in the App Store; `NameLookups` asks, keeps the answers and goes on when
/// the person leaves the app. A link that leaves the page opens in the browser.
struct DirectionView: UIViewRepresentable {
    func makeCoordinator() -> Coordinator {
        // A launch that names a scene is a photograph: it reads the bundled sample and asks no provider.
        Coordinator(sample: Launch.sample)
    }

    func makeUIView(context: Context) -> WKWebView {
        let configuration = WKWebViewConfiguration()
        // On a wide display the page would open as a board of screens; here it is always the prototype alone.
        // A launch can name the screen to open. This is how one build is photographed on many screens.
        let scene = Launch.scene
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
        /// What the page may ask the app for: a directory's file, what the person kept, to be taken to a
        /// place in the system, the icons of the apps it is showing, what the person saw themselves, the
        /// App Store's search for a name, the system's share sheet for their own report, the text of the
        /// screenshots a person chooses, and the looking up of the names in them.
        static let ports = ["feeds", "settings", "system", "icons", "mine", "store", "share", "shots", "lookups"]
        private static let keptKey = "kept"
        /// The Safari Web Extension's identifier, as fixed in docs/DECISIONS.md.
        private static let safariExtension = "com.wolfsblvt.foldfinch.SafariExtension"

        private let sample: Bool
        private let store: FeedStore
        private let icons: IconStore
        private let chooser = Screenshots.Chooser()

        init(sample: Bool) {
            self.sample = sample
            store = Launch.feeds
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
                // What the person kept (their library, their default report site) stays on this device.
                if let save = body["save"] as? String, save.utf8.count < 200_000 {
                    if !sample { UserDefaults.standard.set(save, forKey: Self.keptKey) }
                    return (true, nil)
                }
                // The app's own icon, of the three it carries. A photograph shows the choice and changes nothing.
                if let asked = body["icon"] as? String {
                    guard let icon = AppIcon(rawValue: asked) else { return (nil, "not understood") }
                    if sample { return (["icon": icon.rawValue], nil) }
                    let now = await AppIcon.choose(icon)
                    return (["icon": now.rawValue], nil)
                }
                let kept = sample ? nil : UserDefaults.standard.string(forKey: Self.keptKey)
                let about = Bundle.main.infoDictionary
                let reply: [String: Any] = [
                    "sample": sample, "kept": Self.orNull(kept), "extensions": Self.extensions,
                    "icon": (sample ? AppIcon.night : AppIcon.current).rawValue,
                    // Which build this is, so a person can read it out or copy it when something is wrong.
                    "version": Self.orNull(about?["CFBundleShortVersionString"] as? String),
                    "build": Self.orNull(about?["CFBundleVersion"] as? String),
                    // The system and the model, for the diagnostics a tester copies. Neither names a device.
                    "system": Device.system, "device": Self.orNull(Device.model),
                ]
                return (reply, nil)
            case "system":
                // Whether the Safari section is turned on, for the diagnostics screen. The system tells
                // an app that from iOS 26.2, and tells it nothing about a Share Sheet action.
                if body["ask"] as? String == "safari-extension" {
                    if sample { return ("unknown", nil) }
                    return (await Self.safariExtensionState(), nil)
                }
                // The three places the page may ask to be taken. A photograph stays where it is.
                let place = body["open"] as? String
                guard place == "safari-extensions" || place == "shortcuts" || place == "own-page" else {
                    return (nil, "not understood")
                }
                if sample { return ("none", nil) }
                if place == "shortcuts" { return (await Self.openShortcuts(), nil) }
                if place == "own-page" { return (await Self.openOwnPage(), nil) }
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
            case "mine":
                // What the person saw themselves. It is kept apart from every directory's file, and the
                // page gets the whole list back after each change.
                if let add = body["add"] as? [String: Any] {
                    guard let app = (add["appId"] as? NSNumber)?.intValue, app > 0,
                        let saw = (add["saw"] as? String).flatMap(Sighting.init(rawValue:))
                    else { return (nil, "not understood") }
                    let name = add["name"] as? String, developer = add["developer"] as? String, note = add["note"] as? String
                    _ = await SeenStore.shared.add(appId: app, name: name, developer: developer, saw: saw.rawValue, note: note)
                } else if let change = body["note"] as? [String: Any], let id = change["id"] as? String {
                    // The person's own words on something they kept. An empty note clears it.
                    _ = await SeenStore.shared.note(id, change["note"] as? String)
                } else if let remove = body["remove"] as? String {
                    await SeenStore.shared.remove(remove)
                } else if body["list"] == nil {
                    return (nil, "not understood")
                }
                let reply: [String: Any] = ["text": await SeenStore.shared.text()]
                return (reply, nil)
            case "store":
                // The person asked for the App Store to be searched for a name, to add what they see of
                // an app no directory lists. Apple's documented search is asked, as an action asks it,
                // and the page gets App Store IDs with the names to show. A photograph asks nobody.
                guard let name = body["name"] as? String, name.count <= 80 else { return (nil, "not understood") }
                var found: [[String: Any]] = []
                for app in await AppSearch.shared.apps(named: name) {
                    found.append(["id": app.id, "name": app.name, "developer": Self.orNull(app.developer)])
                }
                let reply: [String: Any] = ["apps": found, "problem": NSNull()]
                return (reply, nil)
            case "lookups":
                // The names read from the person's screenshots that no directory has, looked up in the App
                // Store at the pace Apple states. The app asks and keeps the answers, and the page asks how
                // far it is. A photograph has its own stand-in in the page, and asks nobody.
                return (lookups(body), nil)
            case "shots":
                // A photograph has nobody to choose pictures, so it has the app draw made-up screens and
                // read those back, with the same reading a person's pictures get.
                if let screens = body["draw"] as? [[String: Any]] {
                    guard sample else { return (nil, "not understood") }
                    return (Self.read(await Screenshots.drawn(screens)), nil)
                }
                // The person asked to add apps from screenshots. They choose the pictures in the system's
                // picker, the pictures are read on this device, and the page gets the text with its places.
                guard body["choose"] != nil else { return (nil, "not understood") }
                guard !sample, let pictures = await chooser.choose(over: message.webView) else {
                    let none: [String: Any] = ["pictures": NSNull()]
                    return (none, nil)
                }
                return (Self.read(pictures), nil)
            case "share":
                // The person asked to hand their own report to the system's share sheet. The words are
                // theirs and already on the screen. Where it goes from there is their choice, in the
                // system's sheet: the app sends nothing. A photograph shows no sheet.
                guard let text = body["text"] as? String, !text.isEmpty, text.utf8.count < 20_000 else {
                    return (nil, "not understood")
                }
                if sample { return ("none", nil) }
                let from = body["from"] as? [String: Any]
                func number(_ key: String) -> CGFloat { CGFloat((from?[key] as? NSNumber)?.doubleValue ?? 0) }
                let button = CGRect(x: number("x"), y: number("y"), width: number("width"), height: number("height"))
                return (Self.share(text, named: body["file"] as? String, over: message.webView, from: button), nil)
            default:
                return (nil, "not understood")
            }
        }

        /// Answers the page about the looking up of names: starts it, says how far it is, keeps the review,
        /// goes on, stops or ends it. Every answer is how far it is then, or `null` when there is none.
        private func lookups(_ body: [String: Any]) -> Any {
            let lookups = NameLookups.shared
            if sample { return ["job": NSNull()] }
            if let names = body["start"] as? [String] {
                guard let review = body["review"] as? String, review.utf8.count < 2_000_000 else { return NSNull() }
                lookups.start(names: names, review: review)
            } else if let review = body["review"] as? String {
                guard review.utf8.count < 2_000_000 else { return NSNull() }
                lookups.save(review: review)
                return true
            } else if body["go"] != nil {
                lookups.go()
            } else if body["stop"] != nil {
                lookups.stop()
            } else if body["end"] != nil {
                lookups.end()
                return true
            } else if body["kept"] != nil {
                return ["job": lookups.status(from: 0, withReview: true)]
            } else if body["status"] == nil {
                return NSNull()
            }
            let from = (body["status"] as? NSNumber)?.intValue ?? 0
            return ["job": lookups.status(from: from)]
        }

        /// What was read in each picture, as the page takes it: lines of text, each with its box.
        private static func read(_ pictures: [Screenshots.Picture]) -> [String: Any] {
            var list: [[String: Any]] = []
            for picture in pictures {
                var lines: [[String: Any]] = []
                for line in picture.lines {
                    lines.append(["text": line.text, "x": line.x, "y": line.y, "w": line.width, "h": line.height])
                }
                var entry: [String: Any] = ["lines": lines, "aspect": NSNull()]
                if let aspect = picture.aspect { entry["aspect"] = aspect }
                list.append(entry)
            }
            return ["pictures": list]
        }

        /// Opens this app's own page in Settings, which is the one page of Settings an app may open.
        /// The list of apps is one step back from there. Answers "settings" or "none".
        private static func openOwnPage() async -> String {
            guard let settings = URL(string: UIApplication.openSettingsURLString) else { return "none" }
            return await UIApplication.shared.open(settings) ? "settings" : "none"
        }

        /// Opens the Shortcuts app, where the actions are. Answers "shortcuts" or "none".
        private static func openShortcuts() async -> String {
            guard let shortcuts = URL(string: "shortcuts://") else { return "none" }
            return await UIApplication.shared.open(shortcuts) ? "shortcuts" : "none"
        }

        /// Shows the system's share sheet for the person's report: as text, or as a file when the page
        /// names one. Answers "open", or "none" when there is nowhere to show it.
        private static func share(_ text: String, named name: String?, over view: UIView?, from button: CGRect) -> String {
            guard let view, var presenter = view.window?.rootViewController else { return "none" }
            while let above = presenter.presentedViewController { presenter = above }
            var items: [Any] = [text]
            if let name, let file = reportFile(text, named: name) { items = [file] }
            let sheet = UIActivityViewController(activityItems: items, applicationActivities: nil)
            // On a wide display the sheet is a popover, and a popover has to know where it comes from.
            sheet.popoverPresentationController?.sourceView = view
            sheet.popoverPresentationController?.sourceRect = button.width > 0 && button.height > 0
                ? button : CGRect(x: view.bounds.midX, y: view.bounds.midY, width: 1, height: 1)
            presenter.present(sheet, animated: true)
            return "open"
        }

        /// The report as a file in the app's temporary folder, so that it travels under a name. The
        /// page proposes the name, and only a plain one is taken. The system clears that folder.
        private static func reportFile(_ text: String, named name: String) -> URL? {
            guard name.range(of: "^[a-z0-9-]{1,60}\\.json$", options: .regularExpression) != nil else { return nil }
            let folder = FileManager.default.temporaryDirectory.appendingPathComponent("Report", isDirectory: true)
            let file = folder.appendingPathComponent(name)
            do {
                try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
                try Data(text.utf8).write(to: file, options: .atomic)
            } catch {
                return nil
            }
            return file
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

        /// Whether the Safari section is turned on in Safari's settings: "on", "off", or "unknown" where
        /// the system does not say, which is every system before iOS 26.2.
        private static func safariExtensionState() async -> String {
            guard #available(iOS 26.2, *) else { return "unknown" }
            let enabled: Bool? = await withCheckedContinuation { continuation in
                // Sendable, so the answer may come back on any thread without this class's isolation.
                SFSafariExtensionManager.getStateOfExtension(withIdentifier: safariExtension) { @Sendable state, _ in
                    continuation.resume(returning: state?.isEnabled)
                }
            }
            guard let enabled else { return "unknown" }
            return enabled ? "on" : "off"
        }

        /// The page reads a missing value as `null`.
        private static func orNull(_ value: String?) -> Any {
            if let value { return value }
            return NSNull()
        }

        /// The system may end the page's process while the app is in the background for long, as it is
        /// while names are looked up. The page is loaded again, and takes up what the app kept.
        func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
            webView.reload()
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
