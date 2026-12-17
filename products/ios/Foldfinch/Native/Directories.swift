import Observation
import PhotosUI
import SwiftUI

/// What the native screens show of the directories, and what the person has chosen while looking.
///
/// It holds no reading rules. It hands each provider's file to the core as the store has it, asks the
/// core what a screen shows, and keeps the answers for the views. What the person kept is the same record
/// the page keeps, so both interfaces show the same library while they live side by side.
@MainActor
@Observable
final class Directories {
    /// App icons and Apple's badge, asked for by the tiles on screen.
    let icons = Icons()

    /// The four places of the app.
    enum Place: String, Hashable {
        case lookup, library, communities, settings
    }

    /// What is on show beside the list, or over it when there is one pane.
    enum Pick: Hashable {
        case app(Int)
        case legend
        /// Adding apps from screenshots.
        case shots
    }

    /// A sheet over the screen: what is on it, and for which app or kept observation.
    enum Sheet: Identifiable, Hashable {
        /// "Which app?": for the Library, or leading to "What do you see?".
        case pick(forLibrary: Bool)
        /// "What do you see?" for one app.
        case seen(app: Int)
        /// The person's note on something they kept.
        case note(seen: String, app: Int)
        /// "Your report" on something they kept.
        case report(seen: String, app: Int)

        var id: String {
            switch self {
            case .pick(let forLibrary): "pick-\(forLibrary)"
            case .seen(let app): "seen-\(app)"
            case .note(let seen, _): "note-\(seen)"
            case .report(let seen, _): "report-\(seen)"
            }
        }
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
    /// Which part of the Library is on show: `apps` or `seen`.
    var libraryPart = "apps"
    /// What the Library is narrowed to: `tested`, a kind of answer, `nothing`, or nothing.
    var libraryFilter: String?
    /// Counts up whenever what the person saw changes, so what shows it asks again.
    private(set) var seenChanged = 0
    /// The community whose page is open, by provider id.
    var source: String?
    /// What is open from Settings.
    var setting: Setting?
    var picked: Pick?
    var reporting: Ask?
    var sheet: Sheet?
    /// Which community "Your report" is written for, and whether it shows as text or JSON.
    var reportSource: String?
    var reportForm = "text"
    /// What "Which app?" opens with already typed. Taken once.
    var typedFirst = ""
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
        // A photograph keeps the page's example library, so the two can be set side by side.
        if Launch.sample {
            saved = await Core.shared.examples()
            intro = false
        }
        ways = await Core.shared.firstUse()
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
        takeUpShots()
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

    // MARK: The Library

    func library() async -> Core.Library? {
        let unlisted = known.filter { rows[$0.key] == nil }
        return await Core.shared.library(saved: saved, known: unlisted, status: status, filter: libraryFilter, part: libraryPart, sample: Launch.sample)
    }

    /// "Which app?" for what is typed. Apple's search is asked only when the person asks; see `askStore`.
    func pick(_ typed: String, store: Core.Asked?, forLibrary: Bool) async -> Core.Pick? {
        await Core.shared.pick(typed, canAsk: true, store: store, forLibrary: forLibrary)
    }

    /// Asks Apple's search for a name no directory has. A photograph asks nobody.
    func askStore(_ name: String) async -> Core.Asked {
        let apps = await AppSearch.shared.apps(named: name)
        return Core.Asked(query: name, apps: apps)
    }

    /// The app the person chose in "Which app?": into the Library, or on to "What do you see?".
    func chosen(_ row: Core.Pick.Row, forLibrary: Bool) {
        if rows[row.id] == nil, let named = row.named {
            known[row.id] = Core.Known(name: named, storefront: known[row.id]?.storefront, developer: row.developer)
        }
        if forLibrary {
            sheet = nil
            addByName(row.id)
        } else {
            sheet = .seen(app: row.id)
        }
    }

    /// What the person saw of one app, with the words of the sheets that keep it.
    func seen(of id: Int) async -> Core.SeenPart? {
        await Core.shared.seen(id, name: known[id]?.name, sample: Launch.sample)
    }

    /// "Your report" on something the person kept, for the community and in the form chosen.
    func myReport(_ seenId: String) async -> Core.MyReport? {
        await Core.shared.myReport(seenId, source: reportSource, form: reportForm, defaultSite: defaultSite, sample: Launch.sample)
    }

    /// Keeps what the person saw of an app. An app they saw is one they have, so it goes into the Library too.
    func keepSeen(appId: Int, saw: String, note: String?) async {
        if !Launch.sample {
            let name = rows[appId]?.name ?? known[appId]?.name
            let developer = rows[appId]?.developer ?? known[appId]?.developer
            _ = await SeenStore.shared.add(appId: appId, name: name, developer: developer, saw: saw, note: note)
        }
        if !saved.contains(appId) {
            saved.append(appId)
            keep()
        }
        seenChanged += 1
        say("Kept as yours")
    }

    /// Sets or clears the person's note on something they kept.
    func noteSeen(_ id: String, _ note: String) async {
        if !Launch.sample { _ = await SeenStore.shared.note(id, note) }
        seenChanged += 1
        say(note.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty ? "Note removed" : "Note kept")
    }

    func removeSeen(_ id: String) async {
        if !Launch.sample { await SeenStore.shared.remove(id) }
        seenChanged += 1
        say("Removed")
    }

    /// Puts an app the person chose by name into the Library, and opens its answer. The name and maker it was
    /// found under are kept with it when no directory lists it.
    private func addByName(_ id: Int) {
        let had = saved.contains(id)
        if !had { saved.append(id) }
        keep()
        say(had ? "Already in your library" : "Added to your library")
        picked = .app(id)
    }

    // MARK: First use

    /// The ways in show above Look Up's list until the person first picks something, as on the page.
    private(set) var intro = true
    private(set) var ways: Core.FirstUse?

    func endIntro() {
        guard intro else { return }
        intro = false
        keep()
    }

    /// One of the ways in: adding from screenshots, or one of the setup screens.
    func take(way action: String) {
        endIntro()
        if action == "shots" {
            place = .library
            picked = .shots
        } else if action.hasPrefix("guide:") {
            place = .settings
            setting = .guide(String(action.dropFirst("guide:".count)))
        }
    }

    // MARK: Adding apps from screenshots

    /// Adding apps from screenshots as the core left it, in the core's own text. Nothing at the steps.
    private(set) var shotsState: String?
    private(set) var shotsReading = false
    /// How far asking Apple has come: how many names, and how many are answered.
    private(set) var shotsAsking: [Int]?
    /// Counts each change, so the screen asks the core again.
    private(set) var shotsChanged = 0
    /// The system's photo picker is showing.
    var choosingShots = false
    private var shotsInto = false
    private var shotsToAsk: [String] = []
    private var shotsStopped = false
    private var shotsAsker: Task<Void, Never>?
    /// How many of `NameLookups`' answers are already handed to the core.
    private var shotsSeen = 0

    func shotsScreen() async -> Core.Shots? {
        await Core.shared.shotsScreen(shotsState, saved: saved, status: status, reading: shotsReading, asking: shotsAsking)
    }

    /// The person asked to choose screenshots: to start, or to add to what was found.
    func chooseShots(into: Bool) {
        shotsInto = into
        choosingShots = true
    }

    /// The pictures the person chose: read on this device, one after the other, then placed by the core,
    /// and the names no directory has looked up at once, as the steps said they would be.
    func chosen(pictures items: [PhotosPickerItem]) async {
        shotsReading = true
        shotsChanged += 1
        let pictures = await Screenshots.read(items)
        shotsReading = false
        await placeShots(pictures)
    }

    private func placeShots(_ pictures: [Screenshots.Picture]) async {
        await directoriesAnswered()
        await stepShots(["read": Screenshots.found(pictures), "into": shotsInto])
        lookUpShots()
    }

    /// Waits until every directory has answered, with its file or a failure: names placed before then are
    /// placed against no directory, and all go to Apple. The reading screen stays up meanwhile. A first
    /// launch can be that early; two minutes is longer than any directory takes to fail.
    private func directoriesAnswered() async {
        for _ in 0..<480 {
            if !status.isEmpty, !status.values.contains("pending") { return }
            try? await Task.sleep(for: .milliseconds(250))
        }
    }

    /// Hands one step to the core and keeps what it leaves.
    @discardableResult
    private func stepShots(_ action: [String: Any]) async -> Core.ShotsStep? {
        let text = Core.jsonText(action)
        guard let step = await Core.shared.shots(shotsState, action: text, saved: saved) else { return nil }
        shotsState = step.state
        shotsToAsk = step.ask
        shotsChanged += 1
        return step
    }

    /// Asks Apple's search for the names it has not answered for yet. Following a lookup from before
    /// stops first: the new one takes up every name still to ask, and keeps what was answered. In a
    /// photograph the names before are waited for, so none is shown twice.
    func lookUpShots() {
        let before = shotsAsker
        if !Launch.sample { before?.cancel() }
        shotsAsker = Task {
            await before?.value
            await askApple()
        }
    }

    /// Hands the names no directory has to `NameLookups`, as the page does: it asks Apple at the pace
    /// Apple states, keeps the names, the answers and this review on the device, and goes on when the
    /// person leaves the app. This screen follows how far it is. A photograph asks the stand-in instead.
    private func askApple() async {
        guard !Launch.sample else { return await askStandIn() }
        let names = shotsToAsk
        guard !names.isEmpty else { return }
        await stepShots(["store": "asked"])
        guard let state = shotsState else { return }
        shotsSeen = 0
        NameLookups.shared.start(names: names, review: state)
        await followLookup()
    }

    /// Hands what `NameLookups` answered since the last look to the core, and says how far it is, until
    /// it stops: finished, stopped by the person, or given up for now after Apple refused or did not
    /// answer a few times. Meanwhile it tries again by itself, and this screen goes on counting.
    private func followLookup() async {
        while !Task.isCancelled {
            guard let job = LookupStatus(NameLookups.shared.status(from: shotsSeen)) else {
                // Ended in another place. What was found stays on this screen.
                shotsAsking = nil
                await stepShots(["store": "stopped"])
                return
            }
            for (name, apps) in job.answers {
                await stepShots(["stored": name, "apps": apps])
            }
            shotsSeen += job.answers.count
            if !job.answers.isEmpty, let state = shotsState { NameLookups.shared.save(review: state) }
            guard job.running else {
                shotsAsking = nil
                let store = switch job.problem ?? "" {
                case "wait": "refused"
                case "unreachable": "failed"
                case "stopped": "stopped"
                default: "asked"
                }
                await stepShots(["store": store])
                return
            }
            shotsAsking = [job.total, job.asked]
            shotsChanged += 1
            try? await Task.sleep(for: .milliseconds(900))
        }
    }

    /// A review that was being looked up when the app was ended, taken up where it stopped. One the page
    /// started is the page's to take up: its review is not the core's.
    private func takeUpShots() {
        guard !Launch.sample, shotsState == nil,
            let job = NameLookups.shared.status(from: 0, withReview: true) as? [String: Any],
            let review = job["review"] as? String,
            let state = try? JSONSerialization.jsonObject(with: Data(review.utf8)) as? [String: Any],
            state["stage"] as? String == "review"
        else { return }
        shotsState = review
        shotsSeen = 0
        shotsChanged += 1
        if job["resumed"] as? Bool == true { NameLookups.shared.go() }
        shotsAsker = Task { await followLookup() }
    }

    /// One name after the other, as a photograph shows it: the stand-in's made-up answers, saying how far
    /// it is, until the person stops it.
    private func askStandIn() async {
        let names = shotsToAsk
        guard !names.isEmpty else { return }
        shotsStopped = false
        await stepShots(["store": "asked"])
        shotsAsking = [names.count, 0]
        shotsChanged += 1
        for name in names {
            if shotsStopped { break }
            let answered = await Core.shared.exampleStore(name)
            let apps = answered.map { app -> [String: Any] in ["id": app.id, "name": Core.orNull(app.name), "developer": Core.orNull(app.developer)] }
            await stepShots(["stored": name, "apps": apps])
            if shotsStopped { break }
            if let asking = shotsAsking { shotsAsking = [asking[0], asking[1] + 1] }
        }
        shotsAsking = nil
        shotsChanged += 1
    }

    /// The person wants to see what is found so far. The name on its way is still answered, and kept.
    func stopAsking() {
        shotsStopped = true
        shotsAsking = nil
        if !Launch.sample { NameLookups.shared.stop() }
        Task { await stepShots(["store": "stopped"]) }
    }

    func tickShot(_ id: Int) async {
        await stepShots(["tick": id])
        keepReview()
    }

    /// The app chosen for a name that was not certain, or nothing to leave the name out.
    func pickShot(_ name: String, _ id: Int?) async {
        await stepShots(["pick": name, "id": id.map { $0 as Any } ?? NSNull()])
        keepReview()
    }

    /// Keeps what the person changed in the review with the names being looked up, so it is there again
    /// after the app was ended.
    private func keepReview() {
        guard !Launch.sample, let state = shotsState else { return }
        NameLookups.shared.save(review: state)
    }

    /// The apps were added, or the person started over: what was looked up for them is not kept.
    private func endLookup() async {
        shotsAsker?.cancel()
        await shotsAsker?.value
        shotsSeen = 0
        if !Launch.sample { NameLookups.shared.end() }
    }

    /// Adds what is ticked and chosen. The name and maker each was found under are kept with it when no
    /// directory lists it.
    func addShots() async {
        guard let step = await stepShots(["add": true]) else { return }
        await endLookup()
        for app in step.added where !saved.contains(app.id) {
            saved.append(app.id)
            if rows[app.id] == nil, let name = app.name {
                known[app.id] = Core.Known(name: name, storefront: nil, developer: app.developer)
            }
        }
        keep()
        shotsChanged += 1
    }

    /// Back to the steps, to add more.
    func shotsSteps() async {
        await endLookup()
        shotsStopped = true
        shotsAsking = nil
        await stepShots(["stage": "steps"])
    }

    /// The Library, narrowed to the apps no directory has yet.
    func showOpenApps() {
        libraryPart = "apps"
        libraryFilter = "nothing"
        picked = nil
    }

    /// A photograph at one stage of adding from screenshots, with the made-up pictures.
    private func showShots(_ stage: String) async {
        place = .library
        picked = .shots
        switch stage {
        case "reading": shotsReading = true
        case "asking": shotsAsking = [42, 7]
        case "blank": await stepShots(["pictures": [["lines": NSNull()]]])
        case "review", "done":
            await stepShots(["example": true])
            await askApple()
            if stage == "done" { await addShots() }
        case "read":
            // The device draws the made-up screens and reads them back, as it reads a person's pictures.
            guard let text = await Core.shared.exampleScreens(),
                let screens = try? JSONSerialization.jsonObject(with: Data(text.utf8)) as? [[String: Any]]
            else { return }
            shotsReading = true
            shotsChanged += 1
            let pictures = await Screenshots.drawn(screens)
            shotsReading = false
            shotsInto = false
            await stepShots(["read": Screenshots.found(pictures), "into": false])
            await askApple()
        default: break
        }
        shotsChanged += 1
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
        intro = (kept["intro"] as? Bool) != false
        // An app no directory lists has only the name and maker it was found under, kept with it.
        for entry in (kept["names"] as? [[Any]] ?? []).prefix(2000) {
            guard entry.count >= 2, let id = (entry[0] as? NSNumber)?.intValue, id > 0,
                let name = (entry[1] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines), !name.isEmpty
            else { continue }
            let developer = entry.count > 2 ? (entry[2] as? String)?.trimmingCharacters(in: .whitespacesAndNewlines) : nil
            known[id] = Core.Known(name: String(name.prefix(120)), storefront: known[id]?.storefront,
                developer: developer.flatMap { $0.isEmpty ? nil : String($0.prefix(120)) })
        }
    }

    /// Writes back only what this interface changes, and leaves the rest of the record as the page left it.
    private func keep() {
        guard !Launch.sample else { return }
        var kept = Self.kept() ?? [:]
        kept["saved"] = saved
        if let defaultSite { kept["defaultSite"] = defaultSite } else { kept["defaultSite"] = NSNull() }
        kept["colour"] = inColour ? "light" : "none"
        kept["intro"] = intro
        // The names of kept apps no directory lists go with them, as the page keeps them.
        kept["names"] = saved.compactMap { id -> [Any]? in
            guard rows[id] == nil, let name = known[id]?.name else { return nil }
            return [id, name, known[id]?.developer as Any? ?? NSNull()]
        }
        guard let data = try? JSONSerialization.data(withJSONObject: kept), let text = String(data: data, encoding: .utf8) else { return }
        UserDefaults.standard.set(text, forKey: Self.keptKey)
    }

    private static func kept() -> [String: Any]? {
        guard let text = UserDefaults.standard.string(forKey: keptKey), let data = text.data(using: .utf8) else { return nil }
        return try? JSONSerialization.jsonObject(with: data) as? [String: Any]
    }

    // MARK: A photograph

    /// Opens what a launch asked for by name, as in `native=1&detail=1&app=363590051`.
    func show(scene: String) async {
        func asked(_ key: String) -> String? { Launch.asked(key, in: scene) }
        if let place = asked("tab").flatMap(Place.init(rawValue:)) { self.place = place }
        if let typed = asked("q") { query = typed.replacingOccurrences(of: "_", with: " ") }
        if let narrowed = asked("filter") { filter = narrowed }
        if asked("legend") == "1" { picked = .legend }
        if let id = asked("source") { source = id }
        if asked("part") == "seen" { libraryPart = "seen" }
        if asked("have") == "none" { saved = [] }
        if asked("diag") == "1" { setting = .diagnostics }
        if asked("scenario") == "first" { intro = true }
        if let stage = asked("shots") { await showShots(stage) }
        switch asked("guide") {
        case "privacy"?: setting = .privacy
        case "look"?: setting = .appearance
        case let which?: setting = .guide(which)
        case nil: break
        }
        if let typed = asked("pick") {
            typedFirst = String(typed.replacingOccurrences(of: "_", with: " ").prefix(60))
            sheet = .pick(forLibrary: false)
        }
        guard let app = asked("app").flatMap({ Int($0) }) else { return }
        if asked("detail") == "1" { picked = .app(app) }
        if let focus = asked("report") { reporting = Ask(id: app, focus: focus) }
        if asked("seen") == "add" { sheet = .seen(app: app) }
        // "Your report" over the app's first kept observation, for one source and in one form.
        if let source = asked("myreport") {
            reportSource = String(source.prefix(40))
            reportForm = asked("as") == "json" ? "json" : "text"
            if let first = await seen(of: app)?.items.first { sheet = .report(seen: first.id, app: app) }
        }
    }
}

/// How far `NameLookups` is, as it says it: the answers since the count asked from, each a name and the
/// apps Apple found for it, as the core takes them.
private struct LookupStatus {
    let total: Int
    let asked: Int
    let running: Bool
    let problem: String?
    let answers: [(String, [[String: Any]])]

    init?(_ reply: Any) {
        guard let job = reply as? [String: Any], job["id"] is String else { return nil }
        total = job["total"] as? Int ?? 0
        asked = job["asked"] as? Int ?? 0
        running = job["running"] as? Bool ?? false
        problem = job["problem"] as? String
        answers = (job["answers"] as? [[Any]] ?? []).compactMap { entry in
            guard entry.count == 2, let name = entry[0] as? String, let apps = entry[1] as? [[String: Any]] else { return nil }
            return (name, apps)
        }
    }
}
