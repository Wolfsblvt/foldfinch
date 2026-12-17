import Foundation

/// What a launch asked for, and the one store of directory files every part of the app reads.
///
/// A launch that names a scene or an action is a photograph: it reads the bundled sample, keeps nothing
/// on the device and asks nobody anything.
enum Launch {
    /// The screen a launch asked for, as in `-scene "tab=settings&theme=dark"`, or nothing.
    static let scene = value(after: "-scene")
    /// What an action would say and show, as in `-action "app=netflix&saw=bars"`, or nothing.
    static let action = value(after: "-action")
    static let sample = !scene.isEmpty || !action.isEmpty
    /// The page and the actions read the same copies, so an answer heard is the answer seen.
    static let feeds = FeedStore(sample: sample)
    /// The native screens in place of the page: for a build switched to them, unless a photograph asks for
    /// the page with `native=0`, and for a photograph that asks for them with `native=1`. See
    /// `Switches.nativeInterface`.
    static let native = switch asked("native", in: scene) {
    case "0"?: false
    case "1"?: true
    default: Switches.nativeInterface
    }

    /// One value of a scene, as `settings` for `tab` in `tab=settings&theme=dark`.
    static func asked(_ key: String, in scene: String) -> String? {
        for part in scene.split(separator: "&") {
            let pair = part.split(separator: "=", maxSplits: 1)
            if pair.count == 2, pair[0] == key { return String(pair[1]) }
        }
        return nil
    }

    /// Only the characters a scene is made of are kept, so whatever starts the app cannot put script
    /// into the page.
    private static func value(after flag: String) -> String {
        let arguments = ProcessInfo.processInfo.arguments
        guard let at = arguments.firstIndex(of: flag), arguments.indices.contains(at + 1) else { return "" }
        return arguments[at + 1].filter { $0.isASCII && ($0.isLetter || $0.isNumber || "=&,-_".contains($0)) }
    }
}
