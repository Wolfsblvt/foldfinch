import Foundation
import SafariServices

/// The extensions this build carries, and what the system says about them. Shared by the page's bridge
/// and the native screens, so both say the same about the same build.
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
}
