import Foundation

/// One app's answer, as the core gives it to whatever draws it: the app's screens and the Share Sheet's lookup.
///
/// The words and the rules stay in the core: which word an answer gets, what it rests on, what a source
/// says, where a report goes. Each type here is one of the shapes `packages/plain-answer/src/screen.js` answers with.
extension Core {
    /// The words a drawing is read by, so a row need only name its kind.
    struct Words: Decodable, Sendable {
        struct Kind: Decodable, Sendable {
            let word: String
            let gloss: String
        }

        let kinds: [String: Kind]
        let tested: String
        let untested: String

        /// What a drawing says to someone who cannot see it.
        func spoken(_ kind: String, tested: Bool) -> String {
            "\(kinds[kind]?.word ?? kind), \(tested ? self.tested : untested)"
        }
    }

    /// One app's answer, part by part.
    struct Screen: Decodable, Sendable {
        struct Note: Decodable, Sendable {
            let text: String
            let busy: Bool
        }

        struct Side: Decodable, Sendable {
            let kind: String
            let tested: Bool
            let word: String
            let names: String
        }

        struct Standing: Decodable, Sendable {
            let tested: Bool
            let strong: String
            let rest: String
            let foot: String
        }

        struct Reading: Decodable, Sendable {
            /// `checking`, `unreached` or `read`.
            let state: String
            let kind: String
            let tested: Bool
            let word: String
            let gloss: String
            /// Each position and who holds it, when the sources differ.
            let sides: [Side]
            let standing: Standing?
            let again: String?
            let notes: [Note]
        }

        struct Link: Decodable, Sendable {
            let label: String
            let url: String
        }

        struct Owners: Decodable, Sendable {
            struct Site: Decodable, Sendable {
                let provider: String
                let name: String
                let caption: String
                let url: String
            }

            let title: String
            let line: String
            let links: [Site]
            let action: String
        }

        struct Evidence: Decodable, Sendable {
            let kind: String
            let site: String
            let url: String?
            let date: String
        }

        struct Action: Decodable, Sendable {
            let label: String
            /// `tried`, `wrong` or `missing` for a report, `retry` to ask the providers again.
            let does: String
        }

        struct Source: Decodable, Sendable {
            let provider: String
            let name: String
            let role: String
            /// `link`, `pending`, `failed`, `absent` or `stated`.
            let state: String
            let quiet: String?
            let kind: String?
            let tested: Bool
            let word: String?
            let theirs: String?
            let meta: String?
            let summary: String?
            let evidence: [Evidence]
            let evidenceTitle: String?
            let link: Link?
            let action: Action?
        }

        struct Shared: Decodable, Sendable {
            let strong: String
            let rest: String
        }

        let id: Int
        let name: String
        let letter: String
        let sub: String
        let storeUrl: String
        let eyebrow: String
        let reading: Reading
        let owners: Owners
        let sourcesTitle: String
        let sources: [Source]
        let shared: [Shared]
        let credits: [String]
        let legend: String
    }

    /// Where a report about one app can go.
    struct Routes: Decodable, Sendable {
        struct Route: Decodable, Sendable {
            let provider: String
            let name: String
            let badge: String?
            let line: String
            let open: Screen.Link
            let listing: Screen.Link?
            let makeDefault: String?
        }

        struct Group: Decodable, Sendable {
            let intent: String
            let title: String
            let routes: [Route]
        }

        let title: String
        let line: String
        let groups: [Group]
        let note: String
        /// The App Store link a person pastes into a community's form.
        let copies: String
    }

    /// What is known about an app no directory lists: a name read from its link, for display only.
    struct Known: Sendable {
        var name: String?
        var storefront: String?
        /// Its maker, where the App Store named one. Apple's own apps are kept in a section of their own.
        var developer: String?
    }

    /// What stands around the answer in the Share Sheet's lookup, and which app was shared.
    struct Handed: Decodable, Sendable {
        /// The app a shared link names, by its App Store ID.
        struct App: Decodable, Sendable {
            let id: Int
            let storefront: String?
            /// A name read out of the link itself. Display only, for an app no directory lists.
            let name: String?
            let sub: String
        }

        /// What is said when nothing shared is an app's page.
        struct Nothing: Decodable, Sendable {
            let word: String
            let gloss: String
            let foot: String
        }

        let title: String
        let done: String
        let close: String
        let app: App?
        let nothing: Nothing?
        let from: String
        /// What is said when the system would not open a community's form, and any other link.
        let formCopied: String
        let linkCopied: String
    }

    /// Finds the App Store app in what the Share Sheet handed over.
    func handed(urls: [String], texts: [String]) -> Handed? {
        decoded(Handed.self, call("lookup", [Self.jsonText(["urls": urls, "texts": texts])]))
    }

    func words() -> Words? {
        decoded(Words.self, call("words", []))
    }

    func screen(_ id: Int, known: Known?, status: [String: String]) -> Screen? {
        var context: [String: Any] = ["status": status]
        if let name = known?.name { context["name"] = name }
        if let storefront = known?.storefront { context["storefront"] = storefront }
        return decoded(Screen.self, call("screen", [id, Self.jsonText(context)]))
    }

    /// - Parameter focus: `tried`, `wrong` or `missing`: the kind of report shown first.
    /// - Parameter shared: Asked from the Share Sheet, where no default site is kept.
    func routes(_ id: Int, focus: String, known: Known?, defaultSite: String? = nil, shared: Bool = false) -> Routes? {
        var context: [String: Any] = [:]
        if let name = known?.name { context["name"] = name }
        if let storefront = known?.storefront { context["storefront"] = storefront }
        if let defaultSite { context["defaultSite"] = defaultSite }
        if shared { context["shared"] = true }
        return decoded(Routes.self, call("routes", [id, focus, Self.jsonText(context)]))
    }

    /// A value as JSON text, to hand to the core.
    static func jsonText(_ value: Any) -> String {
        guard JSONSerialization.isValidJSONObject(value), let data = try? JSONSerialization.data(withJSONObject: value) else { return "{}" }
        return String(data: data, encoding: .utf8) ?? "{}"
    }

    /// A value for JSON: the text, or null.
    static func orNull(_ value: String?) -> Any {
        if let value { return value }
        return NSNull()
    }
}
