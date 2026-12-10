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

    var displayRepresentation: DisplayRepresentation {
        let maker = developer ?? "App Store ID \(id)"
        return DisplayRepresentation(
            title: "\(listed)", subtitle: "\(maker)",
            image: icon.map { DisplayRepresentation.Image(data: $0) },
            synonyms: place.map { said($0) } ?? [])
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

    /// The apps offered before anything is typed: the ones the person has an observation about.
    func suggested() async -> [StoreApp] {
        var ids: [Int] = []
        for seen in await SeenStore.shared.all() where !ids.contains(seen.appId) { ids.append(seen.appId) }
        return await apps(numbered: Array(ids.prefix(8)))
    }

    /// Whether this app still has to be confirmed. Asked once: the answer clears it.
    func takeUnsure(_ id: Int) -> Bool {
        unsure.remove(id) != nil
    }

    /// What the sources say about an app, read from the copies on the device.
    func answer(for app: StoreApp) async -> Core.Answer {
        let unread = await Core.shared.open(Launch.feeds)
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
