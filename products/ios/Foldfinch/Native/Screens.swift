import Foundation

/// What the native screens draw, as the core gives it.
///
/// The words and the rules stay in the core: which word an answer gets, what it rests on, what a source
/// says, where a report goes. A screen made of system views decides how a part looks and never what it
/// says. Each type here is one of the shapes `packages/plain-answer/src/screen.js` answers with.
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

    /// One listed app in a list.
    struct Row: Decodable, Sendable, Identifiable {
        let id: Int
        let name: String
        let developer: String?
        let letter: String
        /// What the drawing shows and the word beside it.
        let kind: String
        /// Whether a source says it was run on a Duo. The drawing is solid only then.
        let tested: Bool
        /// What the reading rests on, in a word or two.
        let sub: String
    }

    /// What the list shows for what was typed.
    struct Search: Decodable, Sendable {
        /// The one app an App Store link names, listed or not.
        struct Link: Decodable, Sendable {
            let id: Int
            let name: String
            /// A name read out of the link itself, for an app no directory lists. Display only.
            let named: String?
            let letter: String
            let storefront: String?
            let sub: String
        }

        struct Empty: Decodable, Sendable {
            let line: String
            /// What the way back to every app is called, where there is one.
            let all: String?
        }

        let title: String?
        let link: Link?
        let ids: [Int]
        /// The filter as the core took it: one with nothing under it is dropped.
        let filter: String?
        let empty: Empty?
    }

    /// What stands above the list of every app.
    struct Summary: Decodable, Sendable {
        struct Failed: Decodable, Sendable {
            let strong: String
            let rest: String
            let again: String
        }

        struct Truth: Decodable, Sendable {
            let apps: String
            let from: String
            let tested: String
            let rest: String
            let still: String?
        }

        struct Filter: Decodable, Sendable {
            /// `tested`, a kind of answer, or nothing for every app.
            let id: String?
            let label: String
            let count: String
        }

        let total: Int
        let loading: String?
        let failed: Failed?
        let truth: Truth?
        let filters: [Filter]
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

    /// The key to the drawings.
    struct Legend: Decodable, Sendable {
        struct Row: Decodable, Sendable {
            let kind: String
            let tested: Bool
            let word: String
            let gloss: String
        }

        struct Section: Decodable, Sendable {
            let title: String
            let rows: [Row]
        }

        let title: String
        let line: String
        let sections: [Section]
        let testedTitle: String
        let tested: String
        let report: String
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
    }

    /// One source in the Communities list.
    struct SourceRow: Decodable, Sendable, Identifiable {
        let id: String
        let name: String
        let host: String
        let collects: String
        let letter: String
    }

    /// One choice of where reports go by default. No id is "ask each time".
    struct SiteChoice: Decodable, Sendable {
        let id: String?
        let name: String
        let sub: String
    }

    /// Communities: every source in two groups, and the choice of a default report site.
    struct Sources: Decodable, Sendable {
        struct Group: Decodable, Sendable {
            let title: String
            let sources: [SourceRow]
        }

        struct Site: Decodable, Sendable {
            let title: String
            let choices: [SiteChoice]
            let foot: String
        }

        let title: String
        let lead: String
        let groups: [Group]
        let site: Site
    }

    /// One source's own page.
    struct Source: Decodable, Sendable {
        struct Link: Decodable, Sendable {
            let title: String
            let url: String
            let primary: Bool?
        }

        struct Fact: Decodable, Sendable {
            let title: String
            let lines: [String]
            let link: Link?
        }

        /// Their word for how an app runs, and the word it is shown as here.
        struct TheirWords: Decodable, Sendable {
            struct Row: Decodable, Sendable {
                let theirs: String
                let ours: String
            }

            let title: String
            let rows: [Row]
            let foot: String
        }

        struct Reporting: Decodable, Sendable {
            let title: String
            let facts: [Fact]
            let links: [Link]
        }

        struct Site: Decodable, Sendable {
            let title: String
            let toggle: String
            let on: Bool
        }

        let id: String
        let name: String
        let letter: String
        let host: String
        let kind: String
        let collects: String
        let facts: [Fact]
        let words: TheirWords?
        let reporting: Reporting
        let site: Site?
    }

    /// How current each provider's copy is.
    struct CopyAges: Decodable, Sendable {
        struct Row: Decodable, Sendable, Identifiable {
            let id: String
            let name: String
            let line: String
        }

        let title: String
        let rows: [Row]
        let check: String
    }

    /// What a tester copies when something is off.
    struct Diagnostics: Decodable, Sendable {
        struct Row: Decodable, Sendable {
            let title: String
            let value: String
        }

        let title: String
        let lead: String
        let rows: [Row]
        let text: String
        let copy: String
        let copied: String
        let foot: String
    }

    /// Settings' rows and About. A row's `opens` names what it opens: `siri`, `share`, `safari`, `look`,
    /// `privacy` or `diagnostics`.
    struct SettingsList: Decodable, Sendable {
        struct Row: Decodable, Sendable {
            let title: String
            let line: String
            let opens: String?
        }

        struct Group: Decodable, Sendable {
            let title: String
            let rows: [Row]
        }

        let title: String
        let groups: [Group]
        let about: Group
    }

    struct Privacy: Decodable, Sendable {
        struct Fact: Decodable, Sendable {
            let title: String
            let line: String
        }

        struct Section: Decodable, Sendable {
            let title: String
            let facts: [Fact]
        }

        let title: String
        let lead: String
        let sections: [Section]
        let link: Source.Link?
        let foot: String
    }

    struct Appearance: Decodable, Sendable {
        struct Choice: Decodable, Sendable {
            let id: String
            let name: String
            let line: String?
        }

        struct Shown: Decodable, Sendable {
            let kind: String
            let word: String
        }

        struct Icons: Decodable, Sendable {
            let title: String
            let choices: [Choice]
            let foot: String
            let failed: String
        }

        struct Colours: Decodable, Sendable {
            let title: String
            let choices: [Choice]
            let shown: [Shown]
            let foot: String
        }

        let title: String
        let icons: Icons
        let colours: Colours
    }

    /// How to set up one way in from outside the app, in sections of steps, things to say, or actions a
    /// shortcut can use.
    struct Guide: Decodable, Sendable {
        /// Something the app can do itself: `store` opens the App Store at `url`, `settings` opens Safari's
        /// extensions, `shortcuts` opens the Shortcuts app, and `guide` opens the guide named by `opens`.
        /// Where the system will not go there, `fallback` says the way.
        struct Action: Decodable, Sendable {
            let kind: String
            let title: String
            let url: String?
            let opens: String?
            let fallback: String?
        }

        struct Item: Decodable, Sendable {
            let title: String
            let hint: String?
            let line: String?
            let action: Action?
        }

        struct Section: Decodable, Sendable {
            let title: String?
            /// `steps`, numbered; `say`, things to say; or `uses`, a shortcut's actions.
            let kind: String
            let items: [Item]
            let foot: String?
            let action: Action?
        }

        struct Warning: Decodable, Sendable {
            let text: String
            let action: Action?
        }

        let title: String
        let lead: String
        let soon: String?
        let warning: Warning?
        let sections: [Section]
    }

    func settings(built: (safari: Bool, share: Bool)) -> SettingsList? {
        let context: [String: Any] = ["built": ["safari": built.safari, "share": built.share], "about": Self.about]
        return decoded(SettingsList.self, call("settings", [Self.json(context)]))
    }

    func privacy() -> Privacy? {
        decoded(Privacy.self, call("privacy", []))
    }

    func appearance() -> Appearance? {
        decoded(Appearance.self, call("appearance", []))
    }

    /// - Parameter app: An App Store ID to try the Share Sheet on.
    func guide(_ which: String, built: (safari: Bool, share: Bool), app: Int?) -> Guide? {
        var context: [String: Any] = ["built": ["safari": built.safari, "share": built.share]]
        if let app { context["app"] = app }
        return decoded(Guide.self, call("guide", [which, Self.json(context)]))
    }

    /// This build's version and build number, as a tester is asked for them.
    private static var about: [String: Any] {
        let info = Bundle.main.infoDictionary
        return ["version": info?["CFBundleShortVersionString"] as? String ?? "Not known", "build": info?["CFBundleVersion"] as Any? ?? NSNull()]
    }

    func sources() -> Sources? {
        decoded(Sources.self, call("sources", []))
    }

    func source(_ id: String, status: [String: String], sample: Bool, defaultSite: String?) -> Source? {
        var context: [String: Any] = ["status": status, "saved": saved(), "sample": sample]
        if let defaultSite { context["defaultSite"] = defaultSite }
        return decoded(Source.self, call("source", [id, Self.json(context)]))
    }

    func copyAges(status: [String: String]) -> CopyAges? {
        decoded(CopyAges.self, call("data", [Self.json(["status": status, "saved": saved()])]))
    }

    /// - Parameters:
    ///   - built: Whether the Safari section and the Share Sheet action are in this build.
    ///   - safariOn: `on`, `off` or `unknown`, as the system says.
    func diagnostics(status: [String: String], sample: Bool, built: (safari: Bool, share: Bool), safariOn: String) -> Diagnostics? {
        let context: [String: Any] = [
            "about": Self.about,
            "device": ["system": Device.system, "model": Device.model as Any? ?? NSNull()],
            "sample": sample, "status": status, "copies": copies(),
            "built": ["safari": built.safari, "share": built.share], "safariOn": safariOn,
        ]
        return decoded(Diagnostics.self, call("diagnostics", [Self.json(context)]))
    }

    func words() -> Words? {
        decoded(Words.self, call("words", []))
    }

    func rows() -> [Row] {
        decoded([Row].self, call("rows", [])) ?? []
    }

    func search(_ query: String, filter: String?) -> Search? {
        decoded(Search.self, call("search", [query, filter ?? ""]))
    }

    /// - Parameter status: How far each provider's file has come, by provider id: `pending`, `ok` or `failed`.
    func summary(status: [String: String], sample: Bool) -> Summary? {
        decoded(Summary.self, call("summary", [Self.json(["status": status, "sample": sample])]))
    }

    func screen(_ id: Int, known: Known?, status: [String: String]) -> Screen? {
        var context: [String: Any] = ["status": status]
        if let name = known?.name { context["name"] = name }
        if let storefront = known?.storefront { context["storefront"] = storefront }
        return decoded(Screen.self, call("screen", [id, Self.json(context)]))
    }

    func legend(status: [String: String]) -> Legend? {
        decoded(Legend.self, call("legend", [Self.json(["status": status])]))
    }

    /// - Parameter focus: `tried`, `wrong` or `missing`: the kind of report shown first.
    func routes(_ id: Int, focus: String, known: Known?, defaultSite: String?) -> Routes? {
        var context: [String: Any] = [:]
        if let name = known?.name { context["name"] = name }
        if let storefront = known?.storefront { context["storefront"] = storefront }
        if let defaultSite { context["defaultSite"] = defaultSite }
        return decoded(Routes.self, call("routes", [id, focus, Self.json(context)]))
    }

    private static func json(_ value: [String: Any]) -> String {
        guard let data = try? JSONSerialization.data(withJSONObject: value) else { return "{}" }
        return String(data: data, encoding: .utf8) ?? "{}"
    }
}
