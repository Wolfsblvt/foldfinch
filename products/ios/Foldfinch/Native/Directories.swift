import Observation
import SwiftUI

/// What the native screens show of the directories, and what the person has chosen while looking.
///
/// It holds no reading rules. It hands each provider's file to the core as the store has it, asks the
/// core what a screen shows, and keeps the answers for the views. What the person kept is the same record
/// the page keeps, so both interfaces show the same library while they live side by side.
@MainActor
@Observable
final class Directories {
    /// The four places of the app.
    enum Place: String, Hashable {
        case lookup, library, communities, settings
    }

    /// What is on show beside the list, or over it when there is one pane.
    enum Pick: Hashable {
        case app(Int)
        case legend
    }

    /// What is open from Settings.
    enum Setting: Hashable {
        case guide(String)
        case appearance
        case privacy
        case diagnostics
    }

    /// A report someone asked to make: about which app, and which kind first.
    struct Ask: Identifiable, Hashable {
        let id: Int
        /// `tried`, `wrong` or `missing`.
        let focus: String
    }

    var place: Place = .lookup
    /// The community whose page is open, by provider id.
    var source: String?
    /// What is open from Settings.
    var setting: Setting?
    var picked: Pick?
    var reporting: Ask?
    var query = ""
    /// The answer the list is narrowed to, or nothing for every app.
    var filter: String?

    private(set) var words: Core.Words?
    private(set) var summary: Core.Summary?
    private(set) var found: Core.Search?
    /// The rows the list shows now, in order.
    private(set) var shown: [Core.Row] = []
    /// How far each provider's file has come, by provider id: `pending`, `ok` or `failed`.
    private(set) var status: [String: String] = [:]
    /// Counts up whenever a file is read, so what is on show asks the core again.
    private(set) var read = 0
    /// The App Store IDs the person saved, oldest first.
    private(set) var saved: [Int] = []
    /// The community the person reports to by default.
    private(set) var defaultSite: String?
    /// Whether drawings take the colour code.
    private(set) var inColour = true
    /// The app's icon, as the system has it. Asked when the directories open.
    private(set) var appIcon = AppIcon.night
    /// What was just done, said for a moment at the foot of the screen.
    private(set) var said: String?

    private var rows: [Int: Core.Row] = [:]
    /// Names read out of pasted links, for apps no directory lists. Display only.
    private var known: [Int: Core.Known] = [:]
    private var sample = false
    private var opened = false
    private var saying = 0

    private static let keptKey = "kept"

    // MARK: Loading

    /// Reads what is on the device at once, then asks each provider for a newer file where the copy is old.
    func open() async {
        guard !opened else { return }
        opened = true
        readKept()
        appIcon = AppIcon.current
        let store = Launch.feeds
        let ids = await store.ids()
        for id in ids { status[id] = "pending" }
        words = await Core.shared.words()
        await redraw()

        for id in ids {
            let copy = await store.copy(of: id, want: .saved, have: nil)
            sample = sample || copy.sample
            if await Core.shared.take(copy, for: id) { status[id] = "ok" }
        }
        await redraw()
        guard !sample else {
            for id in ids where status[id] != "ok" { status[id] = "failed" }
            await redraw()
            return
        }
        await ask(.current)
    }

    /// Asks the providers again, because the person asked.
    func retry() async {
        say("Checking for newer data")
        for id in Array(status.keys) where status[id] == "failed" { status[id] = "pending" }
        await redraw()
        await ask(.fresh)
    }

    private func ask(_ want: FeedStore.Want) async {
        let store = Launch.feeds
        for id in await store.ids() {
            let held = await Core.shared.heldAt(id)
            let copy = await store.copy(of: id, want: want, have: held)
            status[id] = await Core.shared.take(copy, for: id) ? "ok" : "failed"
            await redraw()
        }
    }

    private func redraw() async {
        let listed = await Core.shared.rows()
        rows = Dictionary(listed.map { ($0.id, $0) }, uniquingKeysWith: { first, _ in first })
        summary = await Core.shared.summary(status: status, sample: sample)
        read += 1
        await search()
    }

    // MARK: The list

    /// Finds what the list shows for what is typed and narrowed to now.
    func search() async {
        let asked = query, narrowed = filter
        guard let result = await Core.shared.search(asked, filter: narrowed), asked == query, narrowed == filter else { return }
        if let link = result.link, let named = link.named {
            known[link.id] = Core.Known(name: named, storefront: link.storefront)
        } else if let link = result.link, let storefront = link.storefront, known[link.id] == nil {
            known[link.id] = Core.Known(name: nil, storefront: storefront)
        }
        found = result
        shown = result.ids.compactMap { rows[$0] }
        // A filter with nothing under it any more is dropped, as the core dropped it.
        if narrowed != nil, result.filter == nil, result.link == nil { filter = nil }
    }

    /// The word for a kind of answer.
    func word(for kind: String) -> String {
        words?.kinds[kind]?.word ?? ""
    }

    // MARK: One app

    func answer(for id: Int) async -> Core.Screen? {
        await Core.shared.screen(id, known: known[id], status: status)
    }

    func legend() async -> Core.Legend? {
        await Core.shared.legend(status: status)
    }

    func routes(for ask: Ask) async -> Core.Routes? {
        await Core.shared.routes(ask.id, focus: ask.focus, known: known[ask.id], defaultSite: defaultSite)
    }

    // MARK: Communities and Settings

    func sources() async -> Core.Sources? {
        await Core.shared.sources()
    }

    func source(_ id: String) async -> Core.Source? {
        await Core.shared.source(id, status: status, sample: sample, defaultSite: defaultSite)
    }

    func copyAges() async -> Core.CopyAges? {
        await Core.shared.copyAges(status: status)
    }

    /// What a tester copies, with what the system says about the Safari section asked first.
    func diagnostics() async -> Core.Diagnostics? {
        var safariOn = "unknown"
        if !sample { safariOn = await Extensions.safariState() }
        return await Core.shared.diagnostics(status: status, sample: sample, built: Extensions.built, safariOn: safariOn)
    }

    func settings() async -> Core.SettingsList? {
        await Core.shared.settings(built: Extensions.built)
    }

    func privacy() async -> Core.Privacy? {
        await Core.shared.privacy()
    }

    func appearance() async -> Core.Appearance? {
        await Core.shared.appearance()
    }

    /// A setup guide. The Share Sheet's is tried on the app last opened, else the first one saved, else the first listed.
    func guide(_ which: String) async -> Core.Guide? {
        var tryOn: Int?
        if case .app(let id) = picked { tryOn = id }
        tryOn = tryOn ?? saved.first ?? shown.first?.id ?? rows.keys.min()
        return await Core.shared.guide(which, built: Extensions.built, app: tryOn)
    }

    // MARK: How the app looks

    /// Changes the app's icon. The system confirms the change itself; where it refuses, the icon stays and
    /// `failed` is said.
    func chooseIcon(_ icon: AppIcon, failed: String) async {
        guard !Launch.sample else {
            appIcon = icon
            return
        }
        let now = await AppIcon.choose(icon)
        appIcon = now
        if now != icon { say(failed) }
    }

    func setInColour(_ on: Bool) {
        inColour = on
        keep()
    }

    // MARK: What the person kept

    func isSaved(_ id: Int) -> Bool {
        saved.contains(id)
    }

    func toggleSaved(_ id: Int) {
        if let at = saved.firstIndex(of: id) {
            saved.remove(at: at)
            say("Removed from your library")
        } else {
            saved.append(id)
            say("Added to your library")
        }
        keep()
    }

    /// Sets where reports go by default; nothing is "ask each time".
    func makeDefault(_ site: String?) {
        defaultSite = site
        keep()
    }

    /// Says what was just done, for a moment.
    func say(_ text: String) {
        saying += 1
        let mine = saying
        said = text
        AccessibilityNotification.Announcement(text).post()
        Task {
            try? await Task.sleep(for: .seconds(2.2))
            if mine == saying { said = nil }
        }
    }

    /// What the page keeps under the same key: the saved apps, the default report site and the colour code.
    private func readKept() {
        guard !Launch.sample, let kept = Self.kept() else { return }
        saved = (kept["saved"] as? [Any] ?? []).compactMap { ($0 as? NSNumber)?.intValue }.filter { $0 > 0 }
        defaultSite = kept["defaultSite"] as? String
        inColour = (kept["colour"] as? String) != "none"
    }

    /// Writes back only what this interface changes, and leaves the rest of the record as the page left it.
    private func keep() {
        guard !Launch.sample else { return }
        var kept = Self.kept() ?? [:]
        kept["saved"] = saved
        if let defaultSite { kept["defaultSite"] = defaultSite } else { kept["defaultSite"] = NSNull() }
        kept["colour"] = inColour ? "light" : "none"
        guard let data = try? JSONSerialization.data(withJSONObject: kept), let text = String(data: data, encoding: .utf8) else { return }
        UserDefaults.standard.set(text, forKey: Self.keptKey)
    }

    private static func kept() -> [String: Any]? {
        guard let text = UserDefaults.standard.string(forKey: keptKey), let data = text.data(using: .utf8) else { return nil }
        return try? JSONSerialization.jsonObject(with: data) as? [String: Any]
    }

    // MARK: A photograph

    /// Opens what a launch asked for by name, as in `native=1&detail=1&app=363590051`.
    func show(scene: String) {
        func asked(_ key: String) -> String? { Launch.asked(key, in: scene) }
        if let place = asked("tab").flatMap(Place.init(rawValue:)) { self.place = place }
        if let typed = asked("q") { query = typed.replacingOccurrences(of: "_", with: " ") }
        if let narrowed = asked("filter") { filter = narrowed }
        if asked("legend") == "1" { picked = .legend }
        if let id = asked("source") { source = id }
        if asked("diag") == "1" { setting = .diagnostics }
        switch asked("guide") {
        case "privacy"?: setting = .privacy
        case "look"?: setting = .appearance
        case let which?: setting = .guide(which)
        case nil: break
        }
        guard let app = asked("app").flatMap({ Int($0) }) else { return }
        if asked("detail") == "1" { picked = .app(app) }
        if let focus = asked("report") { reporting = Ask(id: app, focus: focus) }
    }
}
