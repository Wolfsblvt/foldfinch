import Foundation
import SafariServices
import UIKit

/// The extensions this build carries, what the system says about them, and the places outside the app
/// where they are set up. Shared by the page's bridge and the native screens, so both say the same about
/// the same build and take a person to the same place.
enum Extensions {
    /// The Safari section's bundle identifier, as Decisions fixes it.
    static let safari = "com.wolfsblvt.foldfinch.SafariExtension"

    /// The extensions in this build, by bundle identifier, so nothing explains how to turn on something
    /// that is not there.
    static var identifiers: [String] {
        guard let folder = Bundle.main.builtInPlugInsURL,
            let found = try? FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: nil)
        else { return [] }
        return found.compactMap { Bundle(url: $0)?.bundleIdentifier }
    }

    /// Whether this build carries the Safari section and the Share Sheet action.
    static var built: (safari: Bool, share: Bool) {
        let all = identifiers
        return (all.contains { $0.hasSuffix(".SafariExtension") }, all.contains { $0.hasSuffix(".ShareExtension") })
    }

    /// Whether the Safari section is turned on in Safari's settings: "on", "off", or "unknown" where the
    /// system does not say, which is every system before iOS 26.2.
    static func safariState() async -> String {
        guard #available(iOS 26.2, *) else { return "unknown" }
        let enabled: Bool? = await withCheckedContinuation { continuation in
            // Sendable, so the answer may come back on any thread.
            SFSafariExtensionManager.getStateOfExtension(withIdentifier: safari) { @Sendable state, _ in
                continuation.resume(returning: state?.isEnabled)
            }
        }
        guard let enabled else { return "unknown" }
        return enabled ? "on" : "off"
    }

    /// Opens Safari's extension settings where the system offers that, and otherwise this app's own page
    /// in Settings. Answers where it went: "extensions", "settings" or "none".
    @MainActor static func openSafariSettings() async -> String {
        if #available(iOS 26.2, *) {
            do {
                try await SFSafariSettings.openExtensionsSettings(forIdentifiers: [safari])
                return "extensions"
            } catch {
                // Not offered here, or the extension is not in this build. The app's page is the next best place.
            }
        }
        return await openOwnPage()
    }

    /// Opens this app's own page in Settings, which is the one page of Settings an app may open.
    /// The list of apps is one step back from there. Answers "settings" or "none".
    @MainActor static func openOwnPage() async -> String {
        guard let settings = URL(string: UIApplication.openSettingsURLString) else { return "none" }
        return await UIApplication.shared.open(settings) ? "settings" : "none"
    }

    /// Opens the Shortcuts app, where the actions are. Answers "shortcuts" or "none".
    @MainActor static func openShortcuts() async -> String {
        guard let shortcuts = URL(string: "shortcuts://") else { return "none" }
        return await UIApplication.shared.open(shortcuts) ? "shortcuts" : "none"
    }
}
