import Foundation

/// Apple's App Store search and lookup, for an app no directory lists.
///
/// The directories are looked through first. Only when they have no app called what the person said
/// is Apple asked, through its documented Search API, and an App Store ID nobody names is asked about
/// through its documented lookup. Asking tells Apple the name that was said, or the ID, and the
/// device's region; no account, no cookie, nothing about the device. See docs/providers.md.
///
/// The names read from a person's screenshots that no directory has are asked about the same way, one
/// after the other, at the pace Apple states (`ApplePace`).
///
/// A name only finds candidates. The match that is kept is the App Store ID of the one the person chose.
actor AppSearch {
    static let shared = AppSearch(sample: Launch.sample)

    /// What Apple's search said about one name of many.
    enum Listed: Sendable {
        case apps([StoreApp])
        /// Apple refused for now. Asking again at once would be refused again.
        case wait
        case unreachable
    }

    private enum Answer {
        case found([StoreApp])
        case refused
        case failed
    }

    private struct Reply: Decodable {
        struct App: Decodable {
            let trackId: Int?
            let trackName: String?
            let artistName: String?
            let artworkUrl100: String?
        }
        let results: [App]
    }

    private struct Named: Codable {
        var id: Int
        var name: String
        var developer: String?
    }

    /// How many apps one search asks for. More than a person wants read out.
    private static let most = 5
    /// A name typed letter by letter arrives as many questions. Only the one still waiting after this is sent.
    private static let settle: Duration = .milliseconds(400)
    /// One app's part of an answer is about 11 KB.
    private static let largest = 512 * 1024
    /// The apps found through Apple are remembered by name, so one chosen once can be named again.
    private static let remembered = 300
    private static let namesKey = "names"
    /// Answers are held while the app runs, so a name asked twice is sent once. A long list of apps fits.
    private static let held = 400

    private let sample: Bool
    private let session: URLSession
    private var answers: [String: [StoreApp]] = [:]
    private var asked = 0
    private var names: [Named]?
    /// Where Apple keeps the icon of each app it answered about, and the icons fetched from there.
    /// Both last as long as the app runs.
    private var art: [Int: URL] = [:]
    private var pictures: [Int: Data] = [:]
    /// An icon is a small picture. Anything larger is not one.
    private static let largestIcon = 512 * 1024

    /// - Parameter sample: Ask Apple nothing and remember nothing. Used when a launch is a photograph.
    init(sample: Bool) {
        self.sample = sample
        let configuration = URLSessionConfiguration.ephemeral
        configuration.httpCookieStorage = nil
        configuration.httpShouldSetCookies = false
        configuration.urlCache = nil
        configuration.requestCachePolicy = .reloadIgnoringLocalCacheData
        configuration.timeoutIntervalForRequest = 8
        configuration.timeoutIntervalForResource = 12
        session = URLSession(configuration: configuration)
    }

    /// The apps Apple's search finds for a name.
    func apps(named said: String) async -> [StoreApp] {
        let term = said.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !sample, term.count >= 3, term.count <= 80 else { return [] }
        let key = term.lowercased()
        if let held = answers[key] { return held }
        asked += 1
        let mine = asked
        try? await Task.sleep(for: Self.settle)
        guard mine == asked else { return [] }

        // A person is waiting on this one, so it does not wait its turn. It is counted all the same.
        await ApplePace.shared.count()
        guard let url = Self.search(for: term), let found = await ask(url) else { return [] }
        let apps = Array(found.prefix(Self.most))
        if answers.count > Self.held { answers.removeAll() }
        answers[key] = apps
        for app in apps { remember(app) }
        return apps
    }

    /// The apps Apple's search finds for one name of many, read from a person's screenshots.
    ///
    /// It waits its turn at the pace Apple states, so a long list takes minutes. What is found is not
    /// remembered for Siri: the person has not chosen any of it yet.
    func apps(listed said: String) async -> Listed {
        let term = said.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !sample, term.count >= 2, term.count <= 80 else { return .apps([]) }
        let key = term.lowercased()
        if let held = answers[key] { return .apps(held) }
        guard await ApplePace.shared.turn(), let url = Self.search(for: term) else { return .unreachable }
        switch await answer(from: url) {
        case .found(let found):
            let apps = Array(found.prefix(Self.most))
            if answers.count > Self.held { answers.removeAll() }
            answers[key] = apps
            return .apps(apps)
        case .refused:
            await ApplePace.shared.refused()
            return .wait
        case .failed:
            return .unreachable
        }
    }

    /// Apple's documented search for a name, in the device's storefront.
    private static func search(for term: String) -> URL? {
        guard var address = URLComponents(string: "https://itunes.apple.com/search") else { return nil }
        address.queryItems = [
            URLQueryItem(name: "term", value: term),
            URLQueryItem(name: "country", value: country),
            URLQueryItem(name: "media", value: "software"),
            URLQueryItem(name: "entity", value: "software"),
            URLQueryItem(name: "limit", value: String(most)),
        ]
        return address.url
    }

    /// One app by its App Store ID: from what is remembered, and otherwise from Apple's lookup, in the
    /// form Apple's examples show: the ID and nothing else. Apple documents `country` for search and not
    /// for lookup, so an app that is not in the US store keeps its number for a name.
    func app(numbered id: Int) async -> StoreApp? {
        if let known = known(id) { return known }
        guard !sample, id > 0, let url = URL(string: "https://itunes.apple.com/lookup?id=\(id)") else { return nil }
        await ApplePace.shared.count()
        guard let app = await ask(url)?.first(where: { $0.id == id }) else { return nil }
        remember(app)
        return app
    }

    /// An app found through Apple before, by its App Store ID. Asks nobody.
    func known(_ id: Int) -> StoreApp? {
        kept().first { $0.id == id }.map { StoreApp(id: $0.id, name: $0.name, developer: $0.developer) }
    }

    // MARK: Asking Apple

    private func ask(_ url: URL) async -> [StoreApp]? {
        if case .found(let apps) = await answer(from: url) { return apps }
        return nil
    }

    private func answer(from url: URL) async -> Answer {
        var request = URLRequest(url: url)
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        guard let (data, response) = try? await session.data(for: request), let http = response as? HTTPURLResponse
        else { return .failed }
        // Apple answers this way when it has been asked too often.
        if http.statusCode == 403 || http.statusCode == 429 { return .refused }
        guard http.statusCode == 200, data.count <= Self.largest,
            let reply = try? JSONDecoder().decode(Reply.self, from: data)
        else { return .failed }
        var apps: [StoreApp] = []
        for app in reply.results {
            guard let id = app.trackId, id > 0, let name = app.trackName, !name.isEmpty else { continue }
            apps.append(StoreApp(id: id, name: String(name.prefix(120)), developer: app.artistName.map { String($0.prefix(120)) }))
            // Only while the choice shows icons, and only a picture address on Apple's own image host,
            // as for the icons in the app.
            if Switches.iconsInPickList, let text = app.artworkUrl100, let address = URL(string: text), address.scheme == "https",
                let host = address.host(), host.hasSuffix(".mzstatic.com")
            {
                art[id] = address
            }
        }
        return .found(apps)
    }

    /// An app's icon, for the list a person chooses from: the copy the app already holds, or the
    /// picture Apple's answer pointed to. Nothing is asked about an app Apple did not just answer about.
    func picture(of id: Int) async -> Data? {
        guard Switches.iconsInPickList else { return nil }
        if let held = pictures[id] { return held }
        var found = IconStore.kept(of: id)
        if found == nil, !sample, let address = art[id] {
            if let (data, response) = try? await session.data(from: address),
                (response as? HTTPURLResponse)?.statusCode == 200, data.count <= Self.largestIcon,
                IconStore.kind(of: data) != nil
            {
                found = data
            }
        }
        guard let found else { return nil }
        if pictures.count > 60 { pictures.removeAll() }
        pictures[id] = found
        return found
    }

    /// The device's region as a storefront, so the names are the ones the person sees in their App Store.
    private static var country: String {
        let region = Locale.current.region?.identifier.lowercased() ?? "us"
        return region.count == 2 && region.allSatisfy({ $0.isASCII && $0.isLetter }) ? region : "us"
    }

    // MARK: The names remembered

    private func kept() -> [Named] {
        if let names { return names }
        var read: [Named] = []
        if !sample, let data = UserDefaults.standard.data(forKey: Self.namesKey) {
            read = (try? JSONDecoder().decode([Named].self, from: data)) ?? []
        }
        names = read
        return read
    }

    private func remember(_ app: StoreApp) {
        var list = kept().filter { $0.id != app.id }
        list.append(Named(id: app.id, name: app.name, developer: app.developer))
        list = Array(list.suffix(Self.remembered))
        names = list
        if !sample, let data = try? JSONEncoder().encode(list) {
            UserDefaults.standard.set(data, forKey: Self.namesKey)
        }
    }
}
