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

    /// Only the characters a scene is made of are kept, so whatever starts the app cannot put script
    /// into the page.
    private static func value(after flag: String) -> String {
        let arguments = ProcessInfo.processInfo.arguments
        guard let at = arguments.firstIndex(of: flag), arguments.indices.contains(at + 1) else { return "" }
        return arguments[at + 1].filter { $0.isASCII && ($0.isLetter || $0.isNumber || "=&,-_".contains($0)) }
    }
}
