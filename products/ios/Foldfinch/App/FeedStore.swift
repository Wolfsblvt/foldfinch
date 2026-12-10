import Foundation

/// The community directories' data files: fetched over HTTPS, and the last good copy of each kept on the device.
///
/// It asks each provider for its documented file, sends nothing about the person or what they look up, and
/// keeps no cookies. The only other traffic is to Apple: `IconStore` asking for app icons, and `AppSearch` asking
/// for an app no directory lists. Which files exist is not written here: the list is
/// generated from the provider registry in `compat-core` and bundled as `feeds.json`.
///
/// The app and its two extensions all compile this file, and each bundles the same list.
///
/// The store does not interpret a file. Reading it into observations is the core's job; here a file only has
/// to be a JSON object with an `apps` list before it may replace the copy already held.
actor FeedStore {
    /// How much the caller wants done before it gets an answer.
    enum Want: String, Sendable {
        /// Only what is already on the device. Never touches the network.
        case saved
        /// Ask the provider when the copy has not been checked for a while.
        case current
        /// Ask the provider now, because the person asked.
        case fresh
    }

    /// One provider's file as the store holds it.
    struct Copy: Sendable {
        /// The file, or nothing when there is no copy or the caller already has this one.
        var text: String?
        /// When this copy was downloaded. Not when the provider changed its data.
        var savedAt: Date?
        /// When the provider last answered, changed or not.
        var checkedAt: Date?
        /// Why the last attempt gave nothing new: `offline`, `unreachable` or `unreadable`.
        var problem: String?
        /// True when this is the bundled sample and no provider was asked.
        var sample = false
    }

    private struct Feed: Decodable {
        let id: String
        let url: URL
    }

    private struct Meta: Codable {
        var etag: String?
        var lastModified: String?
        var savedAt: Date
        var checkedAt: Date
    }

    /// A copy checked this recently is current. The providers change their data about daily.
    private static let currentFor: TimeInterval = 12 * 60 * 60
    /// The person can ask again, but not hammer a community's server.
    private static let askAgainAfter: TimeInterval = 60
    /// The largest file seen is about 3 MB. Anything far beyond that is not a directory.
    private static let largestFile = 24 * 1024 * 1024

    /// The App Group, as fixed in docs/DECISIONS.md.
    private static let group = "group.com.wolfsblvt.foldfinch"

    private let sample: Bool
    private let feeds: [String: Feed]
    private let folder: URL
    private let session: URLSession
    private var running: [String: Task<Copy, Never>] = [:]

    /// - Parameter sample: Serve the bundled sample files and never ask a provider. Used when a launch names a
    ///   scene, so that photographing a build causes no traffic to the communities.
    init(sample: Bool) {
        self.sample = sample

        var listed: [Feed] = []
        if let list = Bundle.main.url(forResource: "feeds", withExtension: "json"), let data = try? Data(contentsOf: list) {
            listed = (try? JSONDecoder().decode([Feed].self, from: data)) ?? []
        }
        // A provider's file is only ever fetched over HTTPS.
        feeds = Dictionary(listed.filter { $0.url.scheme == "https" }.map { ($0.id, $0) }, uniquingKeysWith: { first, _ in first })

        // With the App Group, the app and its extensions keep one copy of each file between them. A build
        // signed without it has no shared container; each part then keeps its own copies, which costs a
        // second download and nothing else.
        let shared = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: Self.group)
        let support = shared ?? FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        folder = support.appendingPathComponent("Directories", isDirectory: true)

        let configuration = URLSessionConfiguration.ephemeral
        configuration.httpCookieStorage = nil
        configuration.httpShouldSetCookies = false
        configuration.urlCache = nil
        configuration.requestCachePolicy = .reloadIgnoringLocalCacheData
        configuration.timeoutIntervalForRequest = 30
        configuration.timeoutIntervalForResource = 120
        session = URLSession(configuration: configuration)
    }

    /// The providers whose file this build may fetch, by id.
    func ids() -> [String] {
        feeds.keys.sorted()
    }

    /// One provider's file.
    ///
    /// - Parameters:
    ///   - id: The provider's id in the registry. An id that is not in the bundled list gets no copy.
    ///   - want: How much to do first.
    ///   - have: The `savedAt` of the copy the caller already holds, so the same text is not handed over twice.
    func copy(of id: String, want: Want, have: Date?) async -> Copy {
        guard let feed = feeds[id] else { return Copy(problem: "unreadable") }
        if sample { return sampleCopy(of: id) }

        let meta = savedMeta(of: id)
        if want == .saved { return meta.map { saved(id, $0, unless: have) } ?? Copy() }
        let wait = want == .fresh ? Self.askAgainAfter : Self.currentFor
        if let meta, Date().timeIntervalSince(meta.checkedAt) < wait {
            return saved(id, meta, unless: have)
        }

        // Two requests for the same file share one download.
        if let task = running[id] {
            return trimmed(await task.value, unless: have)
        }
        let task = Task { await self.refresh(feed, meta: meta) }
        running[id] = task
        let copy = await task.value
        running[id] = nil
        return trimmed(copy, unless: have)
    }

    // MARK: Asking the provider

    private func refresh(_ feed: Feed, meta: Meta?) async -> Copy {
        var request = URLRequest(url: feed.url)
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        let held = meta.flatMap { _ in text(of: feed.id) }
        // Only ask "has it changed?" when there is a copy to fall back on.
        if held != nil, let meta {
            if let etag = meta.etag { request.setValue(etag, forHTTPHeaderField: "If-None-Match") }
            if let modified = meta.lastModified { request.setValue(modified, forHTTPHeaderField: "If-Modified-Since") }
        }

        /// The copy already held, with the reason nothing newer replaced it.
        func kept(_ problem: String) -> Copy {
            Copy(text: held, savedAt: held == nil ? nil : meta?.savedAt, checkedAt: meta?.checkedAt, problem: problem)
        }

        let data: Data
        let response: URLResponse
        do {
            (data, response) = try await session.data(for: request)
        } catch let error as URLError where Self.isOffline(error.code) {
            return kept("offline")
        } catch {
            return kept("unreachable")
        }
        guard let http = response as? HTTPURLResponse else { return kept("unreachable") }
        let now = Date()

        if http.statusCode == 304, var meta, held != nil {
            meta.checkedAt = now
            write(meta, for: feed.id)
            return Copy(text: held, savedAt: meta.savedAt, checkedAt: now)
        }
        guard http.statusCode == 200 else { return kept("unreachable") }
        guard data.count <= Self.largestFile, Self.looksLikeADirectory(data), let body = String(data: data, encoding: .utf8) else {
            return kept("unreadable")
        }

        let fresh = Meta(
            etag: http.value(forHTTPHeaderField: "ETag"),
            lastModified: http.value(forHTTPHeaderField: "Last-Modified"),
            savedAt: now, checkedAt: now)
        do {
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            // These are copies of public files and can be fetched again. They do not belong in a backup.
            var target = folder
            var values = URLResourceValues()
            values.isExcludedFromBackup = true
            try? target.setResourceValues(values)
            try data.write(to: file(of: feed.id), options: .atomic)
            write(fresh, for: feed.id)
        } catch {
            // The download is good even if it could not be kept; it is shown now and fetched again next time.
        }
        return Copy(text: body, savedAt: now, checkedAt: now)
    }

    /// The device has no connection, as opposed to the provider not answering.
    private static func isOffline(_ code: URLError.Code) -> Bool {
        switch code {
        case .notConnectedToInternet, .networkConnectionLost, .dataNotAllowed, .internationalRoamingOff: true
        default: false
        }
    }

    /// A directory file is a JSON object with a list of apps. A login page, an error page or half a download is not.
    private static func looksLikeADirectory(_ data: Data) -> Bool {
        guard let object = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { return false }
        return object["apps"] is [Any]
    }

    // MARK: The copies on the device

    private func file(of id: String) -> URL {
        folder.appendingPathComponent("\(id).json")
    }

    private func metaFile(of id: String) -> URL {
        folder.appendingPathComponent("\(id).meta.json")
    }

    private func text(of id: String) -> String? {
        try? String(contentsOf: file(of: id), encoding: .utf8)
    }

    private func savedMeta(of id: String) -> Meta? {
        guard FileManager.default.fileExists(atPath: file(of: id).path),
            let data = try? Data(contentsOf: metaFile(of: id))
        else { return nil }
        return try? JSONDecoder().decode(Meta.self, from: data)
    }

    private func write(_ meta: Meta, for id: String) {
        guard let data = try? JSONEncoder().encode(meta) else { return }
        try? data.write(to: metaFile(of: id), options: .atomic)
    }

    private func saved(_ id: String, _ meta: Meta, unless have: Date?) -> Copy {
        let same = have.map { Self.same($0, meta.savedAt) } ?? false
        return Copy(text: same ? nil : text(of: id), savedAt: meta.savedAt, checkedAt: meta.checkedAt)
    }

    private func trimmed(_ copy: Copy, unless have: Date?) -> Copy {
        guard let have, let savedAt = copy.savedAt, Self.same(have, savedAt) else { return copy }
        var copy = copy
        copy.text = nil
        return copy
    }

    /// Dates cross to the page and back as text with whole seconds, so that is how they are compared.
    private static func same(_ one: Date, _ other: Date) -> Bool {
        abs(one.timeIntervalSince(other)) < 1
    }

    // MARK: The bundled sample

    private func sampleCopy(of id: String) -> Copy {
        guard let file = Bundle.main.url(forResource: "sample-\(id)", withExtension: "json"),
            let text = try? String(contentsOf: file, encoding: .utf8)
        else { return Copy(problem: "unreadable", sample: true) }
        return Copy(text: text, sample: true)
    }
}
