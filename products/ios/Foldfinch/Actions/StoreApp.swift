import AppIntents
import Foundation

/// An app in the App Store, as an action's parameter.
///
/// Its identity is the numeric App Store ID and nothing else. The name is for showing and saying.
struct StoreApp: AppEntity {
    static let typeDisplayRepresentation: TypeDisplayRepresentation = "App"
    static let defaultQuery = StoreAppQuery()

    let id: Int
    let name: String
    let developer: String?
    /// Its place in a list a person chooses from, counted from one, and its icon when the list shows
    /// icons (`AppLookup.showsIcons`). Only an app offered as one of several has them; they are for
    /// choosing and are no part of what the app is.
    var place: Int?
    var icon: Data?

    init(id: Int, name: String, developer: String?) {
        self.id = id
        self.name = name
        self.developer = developer
    }

    /// The name as a list shows and reads it: with its number in front, so the number is heard too.
    var listed: String {
        place.map { "\($0). \(name)" } ?? name
    }

    /// What the app is called for short, when that is not its whole name. A store name is often a
    /// name and a tagline, as in "Notion: Notes, Tasks, AI"; a person says "Notion".
    var short: String? {
        var cut = name
        for mark in [":", " - ", " – ", " — ", " | "] {
            if let range = cut.range(of: mark) { cut = String(cut[..<range.lowerBound]) }
        }
        let trimmed = cut.trimmingCharacters(in: .whitespaces)
        return trimmed.isEmpty || trimmed == name ? nil : trimmed
    }

    var displayRepresentation: DisplayRepresentation {
        let maker = developer ?? "App Store ID \(id)"
        // In a list an app answers to its number. Anywhere else, to what it is called for short.
        var names: [LocalizedStringResource] = []
        if let place {
            names = said(place)
        } else if let short {
            names = ["\(short)"]
        }
        return DisplayRepresentation(
            title: "\(listed)", subtitle: "\(maker)",
            image: icon.map { DisplayRepresentation.Image(data: $0) },
            synonyms: names)
    }

    /// What else an app in a list answers to: its plain name, and its number however it is said.
    private func said(_ place: Int) -> [LocalizedStringResource] {
        let words = ["one", "two", "three", "four", "five"]
        let ordinals = ["first", "second", "third", "fourth", "fifth"]
        guard place >= 1, place <= words.count else { return ["\(name)", "\(place)"] }
        let word = words[place - 1]
        let ordinal = ordinals[place - 1]
        return ["\(name)", "\(place)", "\(word)", "number \(word)", "the \(ordinal)", "the \(ordinal) one"]
    }
}

/// Finds the app a person means: by what they said or typed, or by an App Store link or ID.
struct StoreAppQuery: EntityStringQuery {
    func entities(for identifiers: [Int]) async throws -> [StoreApp] {
        await AppLookup.shared.apps(numbered: identifiers)
    }

    func entities(matching string: String) async throws -> [StoreApp] {
        await AppLookup.shared.apps(saidAs: string)
    }

    func suggestedEntities() async throws -> [StoreApp] {
        await AppLookup.shared.suggested()
    }
}

/// Where the actions look an app up: the directories first, and Apple only for what they do not have.
actor AppLookup {
    static let shared = AppLookup()

    /// How many apps a person is offered to choose from. The owner asked for three to five.
    private static let most = 5
    /// Whether the list a person chooses from shows each app's icon. Off: the system draws that list,
    /// so Apple's badge cannot sit beside an icon there, and Apple's terms want the badge near one.
    /// It stays off until Apple has answered whether an icon may stand in such a list. While it is
    /// off no icon is asked for and no picture address is kept. See docs/DECISIONS.md.
    static let showsIcons = false
    /// How long the list waits for its icons. An app whose icon is late is offered without one.
    private static let iconsWithin: Duration = .milliseconds(1500)
    /// How many apps the system is told by name ahead of time, so one sentence can carry the app:
    /// "Report Netflix in Foldfinch". A phrase cannot take a name nobody announced, and Apple gives an
    /// app at most 1,000 phrases, counting each phrase once for every value it can carry. Four phrases
    /// carry an app, so 100 apps are 400 of them. See docs/DECISIONS.md.
    static let named = 100
    /// The apps last asked about, newest first: the ones most likely to be named again. Kept with
    /// their names, so an app no directory lists can still be said after the app was closed.
    private static let recentKey = "recentApps"
    private static let mostRecent = 40
    private var recent: [StoreApp]?
    /// The apps found alone under a name that fits them only loosely. The person is asked about those.
    private var unsure: Set<Int> = []

    /// The apps a person may have meant.
    ///
    /// An App Store link or ID names one app. A name finds candidates: the listed apps first, and
    /// Apple's search unless exactly one listed app is called that.
    func apps(saidAs said: String) async -> [StoreApp] {
        _ = await Core.shared.open(Launch.feeds)
        guard let found = await Core.shared.find(said, limit: Self.most) else { return [] }
        if found.by == "id" {
            guard let match = found.apps.first else { return [] }
            if let name = match.name { return [StoreApp(id: match.id, name: name, developer: match.developer)] }
            if let named = await AppSearch.shared.app(numbered: match.id) { return [named] }
            return [StoreApp(id: match.id, name: "App Store ID \(match.id)", developer: nil)]
        }
        var apps = found.apps.compactMap { match in
            match.name.map { StoreApp(id: match.id, name: $0, developer: match.developer) }
        }
        if !found.sure {
            for app in await AppSearch.shared.apps(named: said) where !apps.contains(where: { $0.id == app.id }) {
                apps.append(app)
            }
        }
        apps = Array(apps.prefix(Self.most))
        for app in apps { unsure.remove(app.id) }
        // One app under a name that is not exactly its own was chosen by nobody yet.
        if apps.count == 1, !found.sure { unsure.insert(apps[0].id) }
        guard apps.count > 1 else { return apps }

        // Several: each gets its number, to be said. Its icon, to be recognized by, only when icons are on.
        var icons: [Int: Data] = [:]
        if Self.showsIcons { icons = await Self.icons(of: apps.map(\.id)) }
        for index in apps.indices {
            apps[index].place = index + 1
            apps[index].icon = icons[apps[index].id]
        }
        return apps
    }

    /// The icons of the apps offered, as far as they arrive in time.
    private static func icons(of ids: [Int]) async -> [Int: Data] {
        await withTaskGroup(of: (Int, Data?).self, returning: [Int: Data].self) { group in
            for id in ids {
                group.addTask { (id, await AppSearch.shared.picture(of: id)) }
            }
            group.addTask {
                try? await Task.sleep(for: AppLookup.iconsWithin)
                return (0, nil)
            }
            var all: [Int: Data] = [:]
            var answered = 0
            for await (id, picture) in group {
                if id == 0 { break }
                if let picture { all[id] = picture }
                answered += 1
                if answered == ids.count { break }
            }
            group.cancelAll()
            return all
        }
    }

    /// Apps by their App Store IDs, named from the directories, or from what was found before.
    func apps(numbered ids: [Int]) async -> [StoreApp] {
        _ = await Core.shared.open(Launch.feeds)
        var apps: [StoreApp] = []
        for id in ids where id > 0 {
            if let match = await Core.shared.match(id), let name = match.name {
                apps.append(StoreApp(id: id, name: name, developer: match.developer))
            } else if let known = await AppSearch.shared.known(id) {
                apps.append(known)
            } else if let seen = await SeenStore.shared.all().first(where: { $0.appId == id }), let name = seen.name {
                apps.append(StoreApp(id: id, name: name, developer: seen.developer))
            } else {
                apps.append(StoreApp(id: id, name: "App Store ID \(id)", developer: nil))
            }
        }
        return apps
    }

    /// The apps the system knows by name ahead of time, and offers before anything is typed. First the
    /// ones the person has an observation about, then the ones they last asked about, then listed apps,
    /// the most widely listed first. An app nobody has a name for is left out: it cannot be said.
    func suggested() async -> [StoreApp] {
        _ = await Core.shared.open(Launch.feeds)
        var ids: [Int] = []
        for seen in await SeenStore.shared.all() where !ids.contains(seen.appId) { ids.append(seen.appId) }
        var named = await apps(numbered: Array(ids.prefix(Self.named)))
        for app in recents() where !named.contains(where: { $0.id == app.id }) { named.append(app) }
        named = Array(named.filter { !$0.name.hasPrefix("App Store ID ") }.prefix(Self.named))
        for match in await Core.shared.known(Self.named) {
            if named.count >= Self.named { break }
            guard let name = match.name, !named.contains(where: { $0.id == match.id }) else { continue }
            named.append(StoreApp(id: match.id, name: name, developer: match.developer))
        }
        return named
    }

    private func recents() -> [StoreApp] {
        if let recent { return recent }
        var read: [StoreApp] = []
        if !Launch.sample {
            for entry in (UserDefaults.standard.array(forKey: Self.recentKey) as? [[String: Any]]) ?? [] {
                guard let id = entry["id"] as? Int, id > 0, let name = entry["name"] as? String else { continue }
                read.append(StoreApp(id: id, name: name, developer: entry["developer"] as? String))
            }
        }
        recent = read
        return read
    }

    /// Notes that an app was asked about. A new one changes which apps the system knows by name.
    private func asked(about app: StoreApp) {
        var list = recents()
        let new = !list.contains { $0.id == app.id && $0.name == app.name }
        list.removeAll { $0.id == app.id }
        list.insert(StoreApp(id: app.id, name: app.name, developer: app.developer), at: 0)
        list = Array(list.prefix(Self.mostRecent))
        recent = list
        guard !Launch.sample else { return }
        let entries: [[String: Any]] = list.map { entry in
            var kept: [String: Any] = ["id": entry.id, "name": entry.name]
            if let developer = entry.developer { kept["developer"] = developer }
            return kept
        }
        UserDefaults.standard.set(entries, forKey: Self.recentKey)
        if new { FoldfinchShortcuts.updateAppShortcutParameters() }
    }

    /// Whether this app still has to be confirmed. Asked once: the answer clears it.
    func takeUnsure(_ id: Int) -> Bool {
        unsure.remove(id) != nil
    }

    /// What the sources say about an app, read from the copies on the device.
    func answer(for app: StoreApp) async -> Core.Answer {
        let unread = await Core.shared.open(Launch.feeds)
        asked(about: app)
        if let answer = await Core.shared.answer(for: app.id, name: app.name, developer: app.developer, unread: unread) {
            return answer
        }
        // Without the core there is nothing to read with. Say so and claim nothing about the app.
        return Core.Answer(
            id: app.id, name: app.name, developer: app.developer, kind: "unreached", word: "Couldn't check",
            spoken: "\(app.name). Couldn't check just now. Open Foldfinch and try again.", sources: [], listed: 0,
            tested: false, disagree: false, storeUrl: "https://apps.apple.com/app/id\(app.id)")
    }
}
