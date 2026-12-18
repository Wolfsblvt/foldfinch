import AppIntents
import Foundation

/// What a person saw an app do on their own Duo.
///
/// It is theirs. It is kept on this device, apart from every directory's file, shown as their own and
/// never joined into what a source says. It goes nowhere unless they take it to a community themselves.
/// The field names are the ones the page and the core read; see `packages/plain-answer`.
struct Seen: Codable, Sendable {
    var id: String
    /// Numeric App Store ID. The only thing the app is matched by.
    var appId: Int
    /// The app's name as it was shown when this was kept. Display only.
    var name: String?
    var developer: String?
    /// One of the fixed things a person can say they see; see `Sighting`.
    var saw: String
    var note: String?
    /// When it was kept, as an ISO date and time.
    var at: String
    /// The system it was seen on, as in "iOS 27.1".
    var system: String?
    /// The device's model code.
    var device: String?
}

/// The person's own observations, in one file in the app's own storage.
///
/// Unlike a directory's file, this cannot be downloaded again, so it stays in the device's backup.
actor SeenStore {
    static let shared = SeenStore(sample: Launch.sample)

    /// More than anyone keeps by hand. The oldest go first.
    private static let most = 500
    private static let longestNote = 500

    private let file: URL?
    private var list: [Seen]?

    /// - Parameter sample: Keep nothing on the device. Used when a launch is a photograph.
    init(sample: Bool) {
        file = sample ? nil : FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
            .appendingPathComponent("Observations.json")
    }

    /// Every observation, newest first.
    func all() -> [Seen] {
        if let list { return list }
        var read: [Seen] = []
        if let file, let data = try? Data(contentsOf: file) {
            read = (try? JSONDecoder().decode([Seen].self, from: data)) ?? []
        }
        list = read
        return read
    }

    /// The list as the page reads it.
    func text() -> String {
        guard let data = try? JSONEncoder().encode(all()) else { return "[]" }
        return String(data: data, encoding: .utf8) ?? "[]"
    }

    func add(appId: Int, name: String?, developer: String?, saw: String, note: String?) -> Seen {
        let seen = Seen(
            id: UUID().uuidString, appId: appId, name: Self.words(name, 120), developer: Self.words(developer, 120), saw: saw,
            note: Self.words(note, Self.longestNote), at: Date().formatted(.iso8601),
            system: Device.system, device: Device.model)
        list = Array(([seen] + all()).prefix(Self.most))
        write()
        // An app the person has an observation about is one they can name in a single sentence.
        if file != nil { FoldfinchShortcuts.updateAppShortcutParameters() }
        return seen
    }

    /// Sets the note on one kept observation, or clears it. Answers with the observation as it is
    /// then, or with nothing when it is no longer kept.
    func note(_ id: String, _ note: String?) -> Seen? {
        var kept = all()
        guard let index = kept.firstIndex(where: { $0.id == id }) else { return nil }
        kept[index].note = Self.words(note, Self.longestNote)
        list = kept
        write()
        return kept[index]
    }

    func remove(_ id: String) {
        list = all().filter { $0.id != id }
        write()
        if file != nil { FoldfinchShortcuts.updateAppShortcutParameters() }
    }

    private func write() {
        guard let file, let list, let data = try? JSONEncoder().encode(list) else { return }
        try? FileManager.default.createDirectory(at: file.deletingLastPathComponent(), withIntermediateDirectories: true)
        try? data.write(to: file, options: .atomic)
    }

    private static func words(_ value: String?, _ most: Int) -> String? {
        guard let value else { return nil }
        let trimmed = value.split(whereSeparator: \.isWhitespace).joined(separator: " ")
        return trimmed.isEmpty ? nil : String(trimmed.prefix(most))
    }
}

extension Core {
    /// A kept observation as a report to paste into a community's form, written for no community in
    /// particular. Its last line names this build, so whoever reads it knows what wrote it.
    func report(_ seen: Seen) -> String? {
        guard let data = try? JSONEncoder().encode(seen), let text = String(data: data, encoding: .utf8) else { return nil }
        return decoded(String.self, call("report", [text, Self.about]))
    }

    /// This build's version and build number, as the JSON the core reads.
    private static let about: String = {
        let info = Bundle.main.infoDictionary
        var said: [String: String] = [:]
        if let version = info?["CFBundleShortVersionString"] as? String { said["version"] = version }
        if let build = info?["CFBundleVersion"] as? String { said["build"] = build }
        guard let data = try? JSONEncoder().encode(said) else { return "{}" }
        return String(data: data, encoding: .utf8) ?? "{}"
    }()
}
