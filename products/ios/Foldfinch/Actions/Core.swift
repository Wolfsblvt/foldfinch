import Foundation
import JavaScriptCore

/// The core, run natively.
///
/// An action started by Siri or Shortcuts has no page to draw. It asks the same code the pages run,
/// bundled as `core.js` and run here in JavaScriptCore: which app a person meant, and what the sources
/// say about it in plain words. Swift fetches and keeps the files; the core reads them.
///
/// Everything crosses as text. Whatever the core cannot answer is nothing here.
actor Core {
    static let shared = Core()

    /// An app as a directory names it.
    struct Match: Decodable, Sendable {
        let id: Int
        let name: String?
        let developer: String?
    }

    /// The apps a person may have meant.
    struct Found: Decodable, Sendable {
        /// `id` when an App Store link or ID named the app, `name` when a name was looked for.
        let by: String
        /// True for an ID, and for a name when exactly one listed app is called that.
        let sure: Bool
        let apps: [Match]
    }

    /// What the sources say about one app, in plain words.
    struct Answer: Decodable, Sendable {
        struct Source: Decodable, Sendable {
            let provider: String
            let name: String
            let says: String
            let meta: String?
            let tested: Bool
            let url: String?
        }

        let id: Int
        let name: String
        let developer: String?
        let kind: String
        let word: String
        let spoken: String
        let sources: [Source]
        let listed: Int
        let tested: Bool
        let disagree: Bool
        let storeUrl: String
    }

    /// What a sentence says about what a person sees.
    struct Reading: Decodable, Sendable {
        /// The one of the fixed list it names, or nothing when it names none or more than one.
        let id: String?
        /// True when the sentence is a label, a phrase or a place in the list, and nothing more.
        let exact: Bool
        /// The sentence, when it says more than which one it is.
        let note: String?
    }

    /// A copy checked within this long is answered from at once.
    private static let usableFor: TimeInterval = 3 * 24 * 60 * 60
    /// Past this it is still answered from, and checked again afterwards for the next time.
    private static let checkAfter: TimeInterval = 12 * 60 * 60

    private var context: JSContext?
    /// When each provider's file, as the core holds it, was downloaded.
    private var held: [String: Date] = [:]
    /// When each provider last answered, and why its last check gave nothing new, for the diagnostics.
    private var checks: [String: (checked: Date?, problem: String?)] = [:]
    private var loaded: Set<String> = []

    /// Hands the core each provider's file as the store holds it now.
    ///
    /// An action answers from the copy on the device when that was checked in the last few days, so it
    /// does not wait on a download. Only an older copy, or none, is fetched first.
    ///
    /// - Returns: The providers whose file could not be had or read.
    func open(_ store: FeedStore) async -> [String] {
        var unread: [String] = []
        for id in await store.ids() {
            var copy = await store.copy(of: id, want: .saved, have: held[id])
            if !copy.sample {
                let age = copy.checkedAt.map { Date().timeIntervalSince($0) }
                if age.map({ $0 > Self.usableFor }) ?? true {
                    copy = await store.copy(of: id, want: .current, have: held[id])
                } else if age.map({ $0 > Self.checkAfter }) ?? false {
                    Task { _ = await store.copy(of: id, want: .current, have: nil) }
                }
            }
            checks[id] = (copy.checkedAt, copy.problem)
            if let text = copy.text, call("load", [id, text]) != nil {
                held[id] = copy.savedAt
                loaded.insert(id)
            }
            if !loaded.contains(id) { unread.append(id) }
        }
        return unread
    }

    /// Hands the core one provider's file as the store holds it, for the screens that show how far each
    /// file has come.
    ///
    /// - Returns: Whether the core now holds a file of that provider's, this one or an earlier one.
    func take(_ copy: FeedStore.Copy, for id: String) -> Bool {
        checks[id] = (copy.checkedAt, copy.problem)
        if let text = copy.text, call("load", [id, text]) != nil {
            held[id] = copy.savedAt
            loaded.insert(id)
        }
        return loaded.contains(id)
    }

    /// When the file the core holds for a provider was downloaded, so the store need not hand it over again.
    func heldAt(_ id: String) -> Date? {
        held[id]
    }

    /// The apps a person may have meant by what they said, typed or handed over.
    func find(_ said: String, limit: Int) -> Found? {
        decoded(Found.self, call("find", [said, limit]))
    }

    /// One listed app by its App Store ID.
    func match(_ id: Int) -> Match? {
        decoded(Match.self, call("app", [id]))
    }

    /// Listed apps with a name: the ones most directories list first, then the ones tested on a Duo.
    func known(_ limit: Int) -> [Match] {
        decoded([Match].self, call("known", [limit])) ?? []
    }

    /// What the sources say about one app.
    ///
    /// - Parameters:
    ///   - name: A name for an app no directory lists. Display only.
    ///   - unread: The providers whose file could not be had just now.
    func answer(for id: Int, name: String?, developer: String?, unread: [String]) -> Answer? {
        var known: [String: Any] = ["unread": unread]
        if let name { known["name"] = name }
        if let developer { known["developer"] = developer }
        guard let data = try? JSONSerialization.data(withJSONObject: known), let text = String(data: data, encoding: .utf8) else { return nil }
        return decoded(Answer.self, call("answer", [id, text]))
    }

    /// Which of the fixed list a spoken or typed sentence means.
    func said(_ sentence: String) -> Reading? {
        decoded(Reading.self, call("said", [sentence]))
    }

    /// What else each of the fixed list answers to when said, by its id.
    func phrases() -> [String: [String]] {
        decoded([String: [String]].self, call("phrases", [])) ?? [:]
    }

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

    // MARK: The engine

    private func engine() -> JSContext? {
        if let context { return context }
        guard let file = Bundle.main.url(forResource: "core", withExtension: "js"),
            let script = try? String(contentsOf: file, encoding: .utf8),
            let made = JSContext()
        else { return nil }
        made.evaluateScript(script)
        guard let core = made.objectForKeyedSubscript("core"), core.isObject else { return nil }
        context = made
        return made
    }

    /// Calls one of the core's functions. Each answers with JSON, and with `null` for nothing.
    /// When each copy the core holds was downloaded, as ISO text, for the sentences that say how current it is.
    func saved() -> [String: String] {
        held.mapValues { $0.formatted(.iso8601) }
    }

    /// Each provider's copy as the diagnostics tell it: when it was downloaded, when the provider last
    /// answered, and why the last check gave nothing new. A missing value is JSON's null.
    func copies() -> [String: [String: Any]] {
        var all: [String: [String: Any]] = [:]
        for id in Set(held.keys).union(checks.keys) {
            all[id] = [
                "saved": held[id].map { $0.formatted(.iso8601) as Any } ?? NSNull(),
                "checked": checks[id]?.checked.map { $0.formatted(.iso8601) as Any } ?? NSNull(),
                "problem": checks[id]?.problem.map { $0 as Any } ?? NSNull(),
            ]
        }
        return all
    }

    func call(_ name: String, _ arguments: [Any]) -> Data? {
        guard let core = engine()?.objectForKeyedSubscript("core"),
            let reply = core.invokeMethod(name, withArguments: arguments), reply.isString,
            let text = reply.toString(), text != "null"
        else { return nil }
        return Data(text.utf8)
    }

    func decoded<Value: Decodable>(_ type: Value.Type, _ data: Data?) -> Value? {
        guard let data else { return nil }
        return try? JSONDecoder().decode(type, from: data)
    }
}
