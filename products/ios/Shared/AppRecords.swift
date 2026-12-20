import Foundation

/// One provider's records about one app, as an extension hands them to what reads them: the Safari section's
/// page, and the Share Sheet lookup's core.
///
/// Both extensions show a single app, so neither hands over a whole directory. The answer is the
/// provider's file as `FeedStore` holds it, cut down to the records that name that app: a few hundred bytes
/// instead of a few megabytes. Deciding what a record means stays with the core's adapters;
/// here a record is only kept or left out.
///
/// Whoever asks names a provider only by its id and an app only by its App Store ID. Which file a provider's id
/// means is decided by the list bundled with the extension.
enum AppRecords {
    /// The one question there is to ask.
    struct Question: Sendable {
        let feed: String
        let want: FeedStore.Want
        let have: Date?
        let app: Int

        init(feed: String, want: FeedStore.Want, have: Date?, app: Int) {
            self.feed = feed
            self.want = want
            self.have = have
            self.app = app
        }

        /// As a page asks it.
        init?(_ message: [String: Any]?) {
            guard let message,
                let feed = message["feed"] as? String,
                let want = (message["want"] as? String).flatMap(FeedStore.Want.init(rawValue:)),
                let app = message["app"] as? Int, app > 0
            else { return nil }
            self.feed = feed
            self.want = want
            self.app = app
            have = (message["have"] as? String).flatMap { try? Date($0, strategy: .iso8601) }
        }
    }

    /// What there is to say back.
    struct Answer: Sendable {
        var text: String?
        var savedAt: Date?
        var checkedAt: Date?
        var problem: String?

        /// As the page's `live.js` expects of a host, leaving out what there is nothing to say about.
        var message: [String: Any] {
            var reply: [String: Any] = [:]
            if let text { reply["text"] = text }
            if let savedAt { reply["savedAt"] = savedAt.formatted(.iso8601) }
            if let checkedAt { reply["checkedAt"] = checkedAt.formatted(.iso8601) }
            if let problem { reply["problem"] = problem }
            return reply
        }
    }

    static func answer(_ question: Question, from store: FeedStore) async -> Answer {
        let copy = await store.copy(of: question.feed, want: question.want, have: question.have)
        var reply = Answer(text: nil, savedAt: copy.savedAt, checkedAt: copy.checkedAt, problem: copy.problem)
        if let text = copy.text {
            if let records = cut(text, to: question.app) {
                reply.text = records
            } else {
                reply.problem = "unreadable"
            }
        }
        return reply
    }

    /// The provider's file as it is, except that its list of apps holds only the records that name this app.
    private static func cut(_ text: String, to app: Int) -> String? {
        guard let data = text.data(using: .utf8),
            var file = try? JSONSerialization.jsonObject(with: data) as? [String: Any],
            let apps = file["apps"] as? [Any]
        else { return nil }
        file["apps"] = apps.filter { names($0, app) }
        guard let smaller = try? JSONSerialization.data(withJSONObject: file) else { return nil }
        return String(data: smaller, encoding: .utf8)
    }

    /// Whether a record carries this App Store ID, as a number or in its App Store link. This is a coarse
    /// sieve; the core's adapters do the matching. It knows the two ways today's providers name an
    /// app, `id` and `appStoreUrl`. A provider that names it another way needs a line here, or the answer will
    /// say the provider does not list the app.
    private static func names(_ record: Any, _ app: Int) -> Bool {
        guard let record = record as? [String: Any] else { return false }
        if let id = record["id"] as? Int, id == app { return true }
        guard let link = record["appStoreUrl"] as? String else { return false }
        let wanted = "id\(app)"
        var from = link.startIndex
        while let found = link.range(of: wanted, range: from..<link.endIndex) {
            // `id123` is not `id1234`.
            if found.upperBound == link.endIndex { return true }
            let next = link[found.upperBound]
            if !(next.isASCII && next.isNumber) { return true }
            from = found.upperBound
        }
        return false
    }
}
