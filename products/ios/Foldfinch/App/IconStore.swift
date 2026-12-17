import Foundation

/// App icons from Apple's documented lookup, by App Store ID, with a copy of each kept on the device.
///
/// An icon is decoration beside an answer, never part of one. Asking for it tells Apple which App Store
/// IDs are on the screen, and nothing else: no account, no cookie, no identifier of the device. Apple's
/// terms make an icon promotional material for its app, so the page shows one only with that app and
/// beside Apple's badge linking to the app's store page; see docs/providers.md.
///
/// The badge is Apple's artwork and is not part of this app. The store fetches it from the address
/// Apple's own embed loads it from, keeps it as long as Apple's answer allows, and gives out no icon
/// while it holds no badge.
///
/// The store answers at once with what it holds and fetches a screen of rows each time it is asked, at
/// the pace Apple states. It tells the page when to ask again, so the page never has to guess.
actor IconStore {
    /// Where the icon is shown, which decides how large a picture is asked for.
    enum Size: String, Sendable {
        case row
        case detail
    }

    /// What the store can say about the apps it was asked about.
    struct Answer: Sendable {
        /// Each icon as an image the page can show directly.
        var images: [Int: String] = [:]
        /// The apps Apple has no icon for.
        var none: [Int] = []
        /// How many seconds to leave before asking about the apps not answered yet. Nothing when all are.
        var again: Double?
        /// Apple's badge, as an image the page can show directly. Icons are only given out with it.
        var badge: String?
    }

    /// The badge as it is kept on the device, with the moment its copy runs out.
    private struct KeptBadge: Codable {
        var until: Date
        var picture: Data
    }

    /// How many App Store IDs go into one lookup, as `id=a,b,c`. Apple documents that list form for the
    /// lookup's other ID parameters and shows `id` with one app only; it is used for `id` by the owner's
    /// decision, see docs/DECISIONS.md. Twenty is more rows than any screen of the app holds, so a
    /// screen fills from one call, and keeps one answer near 200 KB.
    private static let idsPerCall = 20
    /// Apple states a limit of about 20 calls a minute. This spacing stays under it, however many apps a call names.
    private static let betweenCalls: TimeInterval = 3.2
    /// After a call that failed, the next one waits. After Apple refused one, it waits longer.
    private static let afterFailure: TimeInterval = 60
    private static let afterRefusal: TimeInterval = 300
    /// The most apps one question may name. A screen holds fewer rows than this.
    private static let mostAtOnce = 40
    /// One app's part of a lookup answer is about 11 KB, an icon about 5 KB. Anything far beyond is not what was asked for.
    private static let largestLookup = 64 * 1024
    private static let largestIcon = 512 * 1024
    /// An icon is kept this long, then fetched again: apps change their icons.
    private static let keptFor: TimeInterval = 30 * 24 * 60 * 60
    /// An app Apple had no icon for is not asked about again for this long.
    private static let noneFor: TimeInterval = 7 * 24 * 60 * 60
    /// An icon that could not be downloaded is tried again sooner.
    private static let unreadableFor: TimeInterval = 60 * 60
    /// Apple's "Download on the App Store" badge, black, in English, where Apple's App Store Marketing
    /// Tools embed loads it from.
    private static let badgeHost = "toolbox.marketingtools.apple.com"
    private static let badgeAddress = "https://toolbox.marketingtools.apple.com/api/v2/badges/download-on-the-app-store/black/en-us"
    /// The badge is about 11 KB of SVG.
    private static let largestBadge = 64 * 1024
    /// Apple's answer says how long the badge may be kept: a week when read. Without that it is kept a
    /// week, and what the answer says is held between an hour and thirty days.
    private static let badgeKeptFor: TimeInterval = 7 * 24 * 60 * 60
    private static let badgeKeptAtLeast: TimeInterval = 60 * 60
    private static let badgeKeptAtMost: TimeInterval = 30 * 24 * 60 * 60

    private let sample: Bool
    private let folder: URL
    private let session: URLSession
    /// Until when each app is known to have no icon to show, by App Store ID.
    private var missing: [String: Date]?
    private var nextCall = Date.distantPast
    private var calling = false
    private var badgeHeld: (image: String, until: Date)?
    private var nextBadgeCall = Date.distantPast
    private var fetchingBadge = false

    /// - Parameter sample: Never ask Apple. Used when a launch names a scene, so that photographing a
    ///   build causes no traffic.
    init(sample: Bool) {
        self.sample = sample

        let caches = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0]
        folder = caches.appendingPathComponent("Icons", isDirectory: true)

        let configuration = URLSessionConfiguration.ephemeral
        configuration.httpCookieStorage = nil
        configuration.httpShouldSetCookies = false
        configuration.urlCache = nil
        configuration.requestCachePolicy = .reloadIgnoringLocalCacheData
        configuration.timeoutIntervalForRequest = 20
        configuration.timeoutIntervalForResource = 40
        session = URLSession(configuration: configuration)
    }

    /// The icons of some apps, as far as they are known now.
    ///
    /// - Parameters:
    ///   - ids: App Store IDs. Anything that is not a positive number is left out of the answer.
    ///   - size: Where the icon will be shown.
    func icons(for ids: [Int], size: Size) async -> Answer {
        let asked = Array(ids.filter { $0 > 0 }.prefix(Self.mostAtOnce))
        var answer = Answer()
        // With the switch off, as on the sample, nothing is asked for and every app shows its letter.
        if sample || !Switches.iconsInApp {
            answer.none = asked
            return answer
        }

        // An icon is shown only beside the badge, so without the badge no icon is given out or asked for.
        guard let badge = await currentBadge() else {
            answer.again = max(1, nextBadgeCall.timeIntervalSinceNow)
            return answer
        }
        answer.badge = badge

        var open = place(asked, size: size, into: &answer)
        guard !open.isEmpty else { return answer }

        let now = Date()
        if calling || now < nextCall {
            answer.again = max(1, nextCall.timeIntervalSince(now))
            return answer
        }

        calling = true
        // Apple's lookup and its search share one pace. With no room this minute, the page asks again.
        if let wait = await ApplePace.shared.take() {
            calling = false
            nextCall = Date().addingTimeInterval(wait)
            answer.again = max(1, wait)
            return answer
        }
        nextCall = Date().addingTimeInterval(Self.betweenCalls)
        // The page names the rows from the top of the screen down, and the first of them are fetched.
        let wait = await fetch(Array(open.prefix(Self.idsPerCall)), size: size)
        calling = false
        if let wait { nextCall = Date().addingTimeInterval(wait) }

        answer = Answer()
        answer.badge = badge
        open = place(asked, size: size, into: &answer)
        if !open.isEmpty { answer.again = max(1, nextCall.timeIntervalSinceNow) }
        return answer
    }

    /// Puts each app where it belongs: its icon is held, it has none, or it is still open.
    private func place(_ ids: [Int], size: Size, into answer: inout Answer) -> [Int] {
        let now = Date()
        var open: [Int] = []
        for id in ids {
            if let image = heldImage(of: id, size: size, now: now) {
                answer.images[id] = image
            } else if let until = misses()[String(id)], until > now {
                answer.none.append(id)
            } else {
                open.append(id)
            }
        }
        return open
    }

    // MARK: Apple's badge

    /// The badge as an image the page can show: the copy held while it may be kept, else a fresh one.
    /// Nothing when there is none and Apple cannot be asked now.
    private func currentBadge() async -> String? {
        let now = Date()
        if let held = badgeHeld, held.until > now { return held.image }
        badgeHeld = keptBadge(now: now)
        if let held = badgeHeld { return held.image }

        guard !fetchingBadge, now >= nextBadgeCall else { return nil }
        fetchingBadge = true
        let fetched = await fetchBadge()
        fetchingBadge = false
        guard let fetched else {
            nextBadgeCall = Date().addingTimeInterval(Self.afterFailure)
            return nil
        }
        badgeHeld = fetched
        return fetched.image
    }

    private var badgeFile: URL {
        folder.appendingPathComponent("badge.json")
    }

    private func keptBadge(now: Date) -> (image: String, until: Date)? {
        guard let data = try? Data(contentsOf: badgeFile),
            let kept = try? JSONDecoder().decode(KeptBadge.self, from: data),
            kept.until > now, Self.isDrawing(kept.picture)
        else { return nil }
        return (Self.image(ofBadge: kept.picture), kept.until)
    }

    private func fetchBadge() async -> (image: String, until: Date)? {
        // Only the badge itself, from Apple's own address, is taken: not wherever a redirect might lead.
        guard let address = URL(string: Self.badgeAddress),
            let (data, response) = try? await session.data(from: address),
            let http = response as? HTTPURLResponse, http.statusCode == 200,
            http.url?.host() == Self.badgeHost,
            data.count <= Self.largestBadge, Self.isDrawing(data)
        else { return nil }

        let until = Date().addingTimeInterval(Self.lifetime(saidBy: http.value(forHTTPHeaderField: "Cache-Control")))
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        if let kept = try? JSONEncoder().encode(KeptBadge(until: until, picture: data)) {
            try? kept.write(to: badgeFile, options: .atomic)
        }
        return (Self.image(ofBadge: data), until)
    }

    /// How long an answer says its content may be kept: the `max-age` of its `Cache-Control`.
    private static func lifetime(saidBy header: String?) -> TimeInterval {
        for part in (header ?? "").split(separator: ",") {
            let pair = part.split(separator: "=", maxSplits: 1).map { $0.trimmingCharacters(in: .whitespaces) }
            if pair.count == 2, pair[0].lowercased() == "max-age", let seconds = TimeInterval(pair[1]) {
                return min(max(seconds, badgeKeptAtLeast), badgeKeptAtMost)
            }
        }
        return badgeKeptFor
    }

    /// Whether these bytes are an SVG drawing, by how they begin. The page shows it as a picture, where
    /// a drawing can run nothing and load nothing.
    private static func isDrawing(_ data: Data) -> Bool {
        let start = String(decoding: data.prefix(512), as: UTF8.self).trimmingCharacters(in: .whitespacesAndNewlines)
        return start.hasPrefix("<svg") || (start.hasPrefix("<?xml") && start.contains("<svg"))
    }

    private static func image(ofBadge data: Data) -> String {
        "data:image/svg+xml;base64,\(data.base64EncodedString())"
    }

    // MARK: Asking Apple

    /// Looks the apps up and keeps their icons. Answers how long the next call must wait when this one
    /// failed, and nothing when it went through.
    private func fetch(_ ids: [Int], size: Size) async -> TimeInterval? {
        let list = ids.map(String.init).joined(separator: ",")
        guard let url = URL(string: "https://itunes.apple.com/lookup?id=\(list)") else { return Self.afterFailure }
        var request = URLRequest(url: url)
        request.setValue("application/json", forHTTPHeaderField: "Accept")

        let data: Data
        let response: URLResponse
        do {
            (data, response) = try await session.data(for: request)
        } catch {
            return Self.afterFailure
        }
        guard let http = response as? HTTPURLResponse else { return Self.afterFailure }
        if http.statusCode == 403 || http.statusCode == 429 { return Self.afterRefusal }
        guard http.statusCode == 200, data.count <= Self.largestLookup * ids.count,
            let object = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
            let results = object["results"] as? [[String: Any]]
        else { return Self.afterFailure }

        // Only the apps that were asked about, and only a picture address on Apple's own image host.
        let field = Self.field(for: size)
        var addresses: [Int: URL] = [:]
        for result in results {
            guard let id = (result["trackId"] as? NSNumber)?.intValue, ids.contains(id),
                let text = result[field.key] as? String, let address = URL(string: text),
                address.scheme == "https", let host = address.host(), host.hasSuffix(".mzstatic.com")
            else { continue }
            addresses[id] = address
        }

        let session = self.session
        let pictures = await withTaskGroup(of: (Int, Data?).self, returning: [Int: Data].self) { group in
            for (id, address) in addresses {
                group.addTask { (id, await IconStore.picture(at: address, with: session)) }
            }
            var all: [Int: Data] = [:]
            for await (id, picture) in group {
                if let picture { all[id] = picture }
            }
            return all
        }

        let now = Date()
        var missing = misses()
        for id in ids {
            if let picture = pictures[id] {
                keep(picture, of: id, size: size)
                missing[String(id)] = nil
            } else {
                // Apple answered without this app, or without a picture that could be read.
                missing[String(id)] = now.addingTimeInterval(addresses[id] == nil ? Self.noneFor : Self.unreadableFor)
            }
        }
        write(missing)
        return nil
    }

    /// The documented field a size is read from, and the name its copy is kept under. Apple documents
    /// pictures of 60 and 100 pixels, so both sizes read the larger of those.
    private static func field(for size: Size) -> (key: String, name: String) {
        switch size {
        case .row, .detail: ("artworkUrl100", "100")
        }
    }

    /// Downloads one picture, and gives it back only when it is one.
    private static func picture(at address: URL, with session: URLSession) async -> Data? {
        guard let (data, response) = try? await session.data(from: address),
            (response as? HTTPURLResponse)?.statusCode == 200,
            data.count <= largestIcon, kind(of: data) != nil
        else { return nil }
        return data
    }

    /// What a picture is, by how its bytes begin. What the server calls it is not taken on trust.
    static func kind(of data: Data) -> String? {
        if data.starts(with: [0xFF, 0xD8, 0xFF]) { return "image/jpeg" }
        if data.starts(with: [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]) { return "image/png" }
        return nil
    }

    // MARK: The copies on the device

    /// The icon the app already holds for an app, for the actions' list of apps to choose from. Asks nobody.
    static func kept(of id: Int) -> Data? {
        let caches = FileManager.default.urls(for: .cachesDirectory, in: .userDomainMask)[0]
        let copy = caches.appendingPathComponent("Icons", isDirectory: true).appendingPathComponent("\(id)-\(field(for: .row).name)")
        guard let data = try? Data(contentsOf: copy), kind(of: data) != nil else { return nil }
        return data
    }

    private func file(of id: Int, size: Size) -> URL {
        folder.appendingPathComponent("\(id)-\(Self.field(for: size).name)")
    }

    private var missingFile: URL {
        folder.appendingPathComponent("missing.json")
    }

    /// The copy held, as an image the page can show. A copy kept too long is removed, to be fetched again.
    private func heldImage(of id: Int, size: Size, now: Date) -> String? {
        let copy = file(of: id, size: size)
        guard let attributes = try? FileManager.default.attributesOfItem(atPath: copy.path),
            let saved = attributes[.modificationDate] as? Date
        else { return nil }
        guard now.timeIntervalSince(saved) < Self.keptFor else {
            try? FileManager.default.removeItem(at: copy)
            return nil
        }
        guard let data = try? Data(contentsOf: copy), let kind = Self.kind(of: data) else { return nil }
        return "data:\(kind);base64,\(data.base64EncodedString())"
    }

    private func keep(_ picture: Data, of id: Int, size: Size) {
        // The system may clear this folder when the device runs short of room. The icons are fetched again.
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        try? picture.write(to: file(of: id, size: size), options: .atomic)
    }

    private func misses() -> [String: Date] {
        if let missing { return missing }
        var read: [String: Date] = [:]
        if let data = try? Data(contentsOf: missingFile) {
            read = (try? JSONDecoder().decode([String: Date].self, from: data)) ?? [:]
        }
        missing = read
        return read
    }

    private func write(_ misses: [String: Date]) {
        let now = Date()
        let current = misses.filter { $0.value > now }
        missing = current
        try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
        guard let data = try? JSONEncoder().encode(current) else { return }
        try? data.write(to: missingFile, options: .atomic)
    }
}
