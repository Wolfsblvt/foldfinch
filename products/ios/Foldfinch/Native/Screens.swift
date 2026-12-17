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
        /// Its maker, where the App Store named one. Apple's own apps are kept in a section of their own.
        var developer: String?
    }

    /// The Library: what the person keeps, or what they saw. The part not on show is nil.
    struct Library: Decodable, Sendable {
        struct Part: Decodable, Sendable {
            let id: String
            let label: String
        }

        struct Row: Decodable, Sendable, Identifiable {
            let id: Int
            let name: String
            let developer: String?
            let letter: String
            let kind: String
            let tested: Bool
            let sub: String
            /// "Checking" or "Couldn't check" while nothing can be shown of it, in place of an answer.
            let state: String?
            /// What the person saw themselves, as a line under the answer.
            let saw: String?
        }

        struct Section: Decodable, Sendable {
            let title: String
            let rows: [Row]
        }

        struct Filter: Decodable, Sendable {
            let id: String?
            let label: String
            let count: String
        }

        struct Add: Decodable, Sendable {
            let shots: String
            let byName: String
        }

        struct Empty: Decodable, Sendable {
            let title: String
            let line: String
            let kept: String
        }

        struct Truth: Decodable, Sendable {
            let count: String
            let tested: String
            let line: String
        }

        struct Open: Decodable, Sendable {
            let title: String
            let line: String
        }

        /// A lookup from screenshots still going, or waiting to be added: the way back to it.
        struct Going: Decodable, Sendable {
            let title: String
            let line: String
        }

        struct Apps: Decodable, Sendable {
            let add: Add
            let going: Going?
            let empty: Empty?
            let truth: Truth?
            let open: Open?
            let filters: [Filter]
            let filter: String?
            let sections: [Section]
            let nothing: String?
        }

        struct SeenRow: Decodable, Sendable, Identifiable {
            let id: String
            let appId: Int
            let name: String
            let letter: String
            let saw: String
            /// Which drawing it takes.
            let drawn: String
            let line: String
            let note: String?
        }

        struct Seen: Decodable, Sendable {
            let title: String
            let add: String
            let empty: String?
            let rows: [SeenRow]
            let foot: String?
        }

        let title: String
        let lead: String
        let parts: [Part]
        let part: String
        let apps: Apps?
        let seen: Seen?
    }

    /// "Which app?" for what was typed.
    struct Pick: Decodable, Sendable {
        struct Row: Decodable, Sendable, Identifiable {
            let id: Int
            let name: String
            let sub: String
            /// The name to keep with it where no directory lists it.
            let named: String?
            let developer: String?
        }

        struct Store: Decodable, Sendable {
            let hint: String?
            let ask: String?
            let asking: String?
            let cap: String?
            let title: String?
            let rows: [Row]
            let empty: String?
        }

        let title: String
        let label: String
        let placeholder: String
        let section: String?
        let rows: [Row]
        let line: String?
        let store: Store?
    }

    /// What Apple's search answered for one name.
    struct Asked: Sendable {
        let query: String
        /// Nil while it is being asked.
        let apps: [StoreApp]?
        var failed = false
    }

    /// - Parameters:
    ///   - forLibrary: The sheet adds to the Library, rather than leading to "What do you see?".
    func pick(_ typed: String, canAsk: Bool, store: Asked?, forLibrary: Bool) -> Pick? {
        var context: [String: Any] = ["canAsk": canAsk, "for": forLibrary ? "library" : "seen"]
        if let store {
            var answered: [String: Any] = ["query": store.query, "failed": store.failed]
            if let apps = store.apps {
                answered["apps"] = apps.map { ["id": $0.id, "name": $0.name, "developer": Self.orNull($0.developer)] as [String: Any] }
            } else {
                answered["apps"] = NSNull()
            }
            context["store"] = answered
        }
        return decoded(Pick.self, call("pick", [typed, Self.json(context)]))
    }

    /// What the person saw of one app, and the words of the sheets that keep it.
    struct SeenPart: Decodable, Sendable {
        struct NoteSheet: Decodable, Sendable {
            let title: String
            let lead: String
            let placeholder: String
            let keep: String
            let most: Int
            let cap: String
        }

        struct Item: Decodable, Sendable, Identifiable {
            let id: String
            let saw: String
            /// Which drawing it takes.
            let drawn: String
            let word: String
            let note: String?
            let line: String
            let report: String
            let edit: String
            let remove: String
            let noteSheet: NoteSheet
        }

        struct Empty: Decodable, Sendable {
            let title: String
            let line: String
        }

        struct Choice: Decodable, Sendable, Identifiable {
            let id: String
            let drawn: String
            let word: String
            let gloss: String
        }

        struct Sheet: Decodable, Sendable {
            let title: String
            let label: String
            let lead: String
            let choices: [Choice]
            let placeholder: String
            let most: Int
            let keep: String
            let cap: String
        }

        let title: String
        let yours: String
        let items: [Item]
        let empty: Empty?
        let add: String
        let sheet: Sheet
    }

    func seen(_ id: Int, name: String?, sample: Bool) async -> SeenPart? {
        let text = sample ? "[]" : await SeenStore.shared.text()
        var context: [String: Any] = ["seen": (try? JSONSerialization.jsonObject(with: Data(text.utf8))) ?? [], "sample": sample]
        if let name { context["name"] = name }
        return decoded(SeenPart.self, call("seen", [id, Self.json(context)]))
    }

    /// "Your report" on one kept observation.
    struct MyReport: Decodable, Sendable {
        struct Choice: Decodable, Sendable, Identifiable {
            let id: String
            let name: String
        }

        struct Form: Decodable, Sendable, Identifiable {
            let id: String
            let label: String
        }

        struct Take: Decodable, Sendable {
            let title: String
            let name: String
            let isDefault: String?
            let how: String?
            let open: String
            let url: String?
            let listing: String?
            let listingLabel: String
            let makeDefault: String?
        }

        let title: String
        let label: String
        let lead: String
        let sources: [Choice]
        let source: String
        let forms: [Form]
        let form: String
        let what: String
        let text: String
        let textLabel: String
        let file: String?
        let words: String
        let copy: String
        let copied: String
        let share: String
        let take: Take
        let foot: String
    }

    func myReport(_ seenId: String, source: String?, form: String, defaultSite: String?, sample: Bool) async -> MyReport? {
        let text = sample ? "[]" : await SeenStore.shared.text()
        let info = Bundle.main.infoDictionary
        var context: [String: Any] = [
            "seen": (try? JSONSerialization.jsonObject(with: Data(text.utf8))) ?? [], "form": form, "sample": sample,
            "client": [
                "name": "Foldfinch", "version": Self.orNull(info?["CFBundleShortVersionString"] as? String),
                "build": Self.orNull(info?["CFBundleVersion"] as? String),
            ],
        ]
        if let source { context["source"] = source }
        if let defaultSite { context["defaultSite"] = defaultSite }
        return decoded(MyReport.self, call("myReport", [seenId, Self.json(context)]))
    }

    /// The apps a photograph's library keeps, as the page's photographs keep them.
    func examples() -> [Int] {
        struct Examples: Decodable { let saved: [Int] }
        return decoded(Examples.self, call("examples", []))?.saved ?? []
    }

    /// - Parameters:
    ///   - known: Names, makers and storefronts for kept apps no directory lists.
    ///   - filter: `tested`, a kind of answer, or `nothing`.
    ///   - part: `apps` or `seen`.
    ///   - sample: A photograph, which shows the page's example library.
    func library(saved: [Int], known: [Int: Known], status: [String: String], filter: String?, part: String, sample: Bool, adding: Adding?) async -> Library? {
        let seenText = sample ? "[]" : await SeenStore.shared.text()
        let seen = (try? JSONSerialization.jsonObject(with: Data(seenText.utf8))) ?? []
        var names: [String: Any] = [:]
        for (id, app) in known {
            names[String(id)] = ["name": Self.orNull(app.name), "developer": Self.orNull(app.developer), "storefront": Self.orNull(app.storefront)]
        }
        var context: [String: Any] = ["saved": saved, "known": names, "seen": seen, "status": status, "part": part, "sample": sample]
        if let filter { context["filter"] = filter }
        if let adding { context["adding"] = adding.json }
        return decoded(Library.self, call("library", [Self.json(context)]))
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

    // MARK: First use

    /// The ways in, above Look Up's list on first use.
    struct FirstUse: Decodable, Sendable {
        struct Way: Decodable, Sendable, Identifiable {
            let id: String
            let title: String
            let line: String
            /// "shots", "guide:<which>", or nothing for a way that is only said.
            let action: String?
        }

        let ways: [Way]
    }

    func firstUse() -> FirstUse? {
        decoded(FirstUse.self, call("firstUse", []))
    }

    // MARK: Adding apps from screenshots

    /// One step of adding apps from screenshots: the state to keep, as the core's own text; the names
    /// Apple's search is still to be asked; and, once the person adds, the apps added.
    struct ShotsStep: Decodable, Sendable {
        struct App: Decodable, Sendable {
            let id: Int
            let name: String?
            let developer: String?
        }

        let state: String
        let stage: String
        let ask: [String]
        let added: [App]
    }

    /// What the screen of adding from screenshots says, at whichever stage it stands. One part is there.
    struct Shots: Decodable, Sendable {
        struct Fact: Decodable, Sendable {
            let title: String
            let line: String
        }

        struct Step: Decodable, Sendable {
            let title: String
            /// "settings", "choose", or nothing.
            let action: String?
            let button: String?
            let hints: [String]
        }

        struct Steps: Decodable, Sendable {
            let title: String
            let lead: String
            let section: String
            let items: [Step]
            let cap: String
            let know: String
            let facts: [Fact]
            /// Said when Settings would not open.
            let settingsFallback: String
        }

        struct Reading: Decodable, Sendable {
            let title: String
            let line: String
        }

        struct Count: Decodable, Sendable {
            let title: String
            let line: String
            let count: String
        }

        /// One part of the bar, and the same in words: "found", "check", "none" or "waiting".
        struct Part: Decodable, Sendable {
            let kind: String
            let count: Int
            let words: String
        }

        /// How long the rest takes. `{clock}` in the words stands for the time of day at `at`, which the
        /// app writes in the person's own format.
        struct Time: Decodable, Sendable {
            let words: String
            /// Milliseconds since 1970.
            let at: Double?

            var said: String {
                guard let at else { return words }
                let clock = Date(timeIntervalSince1970: at / 1000).formatted(date: .omitted, time: .shortened)
                return words.replacingOccurrences(of: "{clock}", with: clock)
            }
        }

        /// How far the App Store is.
        struct HowFar: Decodable, Sendable {
            let label: String
            let total: Int
            let asked: Int
            let key: [Part]
            let time: Time?
        }

        struct Asking: Decodable, Sendable {
            let title: String
            let lead: String
            /// What happened while the person was away, said once.
            let away: String?
            let rows: [Count]
            let section: String
            let status: String
            let progress: HowFar
            let pace: String?
            let facts: [Fact]
            let show: String
            let stop: String
            let foot: String
        }

        /// While the App Store is still being asked, above what was found so far.
        struct StillAsking: Decodable, Sendable {
            let title: String
            let progress: HowFar
            let line: String
            let stop: String
        }

        /// Added while the App Store was still being asked: the rest, going on or done.
        struct DoneGoing: Decodable, Sendable {
            let running: Bool
            let title: String
            let line: String
            let show: String
        }

        struct Blank: Decodable, Sendable {
            let title: String
            let lead: String
            let facts: [Fact]
            let choose: String
            let steps: String
        }

        struct Open: Decodable, Sendable {
            let title: String
            let line: String
        }

        struct Done: Decodable, Sendable {
            let title: String
            let lead: String
            let going: DoneGoing?
            let open: Open?
            let fact: Fact
            let show: String
            let more: String
        }

        struct Picture: Decodable, Sendable, Identifiable {
            let id: String
            let names: Int
            let under: String
        }

        struct Unread: Decodable, Sendable {
            let line: String
            let add: String
        }

        struct Waiting: Decodable, Sendable {
            let title: String
            let line: String
            let again: String?
            let stopped: Bool
            let names: [String]
        }

        struct Option: Decodable, Sendable {
            /// The app's App Store ID, or nothing for leaving the name out.
            let id: Int?
            let title: String
            let sub: String?
            let on: Bool
            let guess: Bool
        }

        struct Item: Decodable, Sendable {
            let name: String
            let quoted: String
            let says: String
            let label: String
            let options: [Option]
        }

        struct Check: Decodable, Sendable {
            let title: String
            let items: [Item]
            let guess: String
        }

        struct Tick: Decodable, Sendable, Identifiable {
            let id: Int
            let name: String
            let sub: String
            let on: Bool
        }

        struct Ticks: Decodable, Sendable {
            let title: String
            let rows: [Tick]
            var foot: String? = nil
        }

        struct Missing: Decodable, Sendable {
            let title: String
            let names: [String]
            let line: String
        }

        struct Had: Decodable, Sendable {
            let title: String
            let line: String
        }

        struct Add: Decodable, Sendable {
            let label: String
            let count: Int
        }

        struct Review: Decodable, Sendable {
            let title: String
            let lead: String
            let pictures: [Picture]
            let unread: Unread?
            let waiting: Waiting?
            let check: Check?
            let found: Ticks?
            let apple: Ticks?
            let missing: Missing?
            let had: Had?
            let add: Add
            /// What happened while the person was away, said once.
            let away: String?
            let going: StillAsking?
        }

        let stage: String
        let steps: Steps?
        let reading: Reading?
        let asking: Asking?
        let blank: Blank?
        let review: Review?
        let done: Done?
    }

    /// One step, from the state as the last step left it and what was just done.
    func shots(_ state: String?, action: String, saved: [Int]) -> ShotsStep? {
        decoded(ShotsStep.self, call("shots", [state ?? "null", action, Self.json(["saved": saved])]))
    }

    /// A lookup from screenshots, as the core takes it: the review it belongs to, in the core's text, and
    /// how it last said it was going.
    struct Adding: Sendable {
        let review: String
        let running: Bool
        let problem: String?
        let retryAt: Date?

        var json: [String: Any] {
            ["review": review, "running": running, "problem": Core.orNull(problem),
             "retryAt": retryAt.map { $0.timeIntervalSince1970 * 1000 as Any } ?? NSNull()]
        }
    }

    /// What happened to a lookup while the person was away from it.
    struct Away: Sendable {
        let closed: Bool
        let more: Int
    }

    /// What the screen says, for the state and how far reading and asking have come.
    /// - Parameters:
    ///   - show: "asking" for how far asking Apple is rather than the state, "made" for a photograph's.
    ///   - away: What happened while the person was away, to say once: the app was ended while it was
    ///     asking and went on, or how many names were looked up meanwhile.
    func shotsScreen(_ state: String?, saved: [Int], status: [String: String], reading: Bool, show: String?, adding: Adding?, away: Away?) -> Shots? {
        var context: [String: Any] = ["saved": saved, "status": status, "reading": reading, "now": Date().timeIntervalSince1970 * 1000]
        if let show { context["show"] = show }
        if let away { context["away"] = ["closed": away.closed, "more": away.more] }
        if let adding { context["adding"] = adding.json }
        return decoded(Shots.self, call("shotsScreen", [state ?? "null", Self.json(context)]))
    }

    /// The made-up screens a photograph draws and reads, as JSON text.
    func exampleScreens() -> String? {
        call("exampleScreens", []).flatMap { String(data: $0, encoding: .utf8) }
    }

    /// What the stand-in App Store answers for a name, for a photograph.
    func exampleStore(_ name: String) -> [ShotsStep.App] {
        decoded([ShotsStep.App].self, call("exampleStore", [name])) ?? []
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

    private static func json(_ value: [String: Any]) -> String {
        guard let data = try? JSONSerialization.data(withJSONObject: value) else { return "{}" }
        return String(data: data, encoding: .utf8) ?? "{}"
    }
}
