import Foundation
import SafariServices

/// Answers the extension's background script, which asks on behalf of an App Store page in Safari.
///
/// One question is understood: a provider's id, an App Store ID, and how fresh an answer is wanted. The
/// answer is that provider's file as `FeedStore` holds it, cut down to the records that name that app, so
/// a page is handed a few hundred bytes instead of a few megabytes. Deciding what a record means stays
/// with the core's adapters in the page script; here a record is only kept or left out.
///
/// The page never reaches the network through this, and names no address: which file a provider's id
/// means is decided by the list bundled with the extension.
final class SafariWebExtensionHandler: NSObject, NSExtensionRequestHandling {
    private static let store = FeedStore(sample: false)

    private struct Question: Sendable {
        let feed: String
        let want: FeedStore.Want
        let have: Date?
        let app: Int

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

    /// The request to answer. Safari hands it over once and it is completed once, from one task.
    private struct Request: @unchecked Sendable {
        let context: NSExtensionContext

        func answer(_ message: [String: Any]) {
            let item = NSExtensionItem()
            item.userInfo = [SFExtensionMessageKey: message]
            context.completeRequest(returningItems: [item], completionHandler: nil)
        }
    }

    func beginRequest(with context: NSExtensionContext) {
        let request = Request(context: context)
        let item = context.inputItems.first as? NSExtensionItem
        guard let question = Question(item?.userInfo?[SFExtensionMessageKey] as? [String: Any]) else {
            request.answer(["problem": "unreadable"])
            return
        }
        Task {
            await SafariWebExtensionHandler.answer(question, on: request)
        }
    }

    /// Answers with what the page script's `live.js` expects of a host, leaving out what there is nothing to say about.
    private static func answer(_ question: Question, on request: Request) async {
        let copy = await store.copy(of: question.feed, want: question.want, have: question.have)
        var reply: [String: Any] = [:]
        if let savedAt = copy.savedAt { reply["savedAt"] = savedAt.formatted(.iso8601) }
        if let checkedAt = copy.checkedAt { reply["checkedAt"] = checkedAt.formatted(.iso8601) }
        if let problem = copy.problem { reply["problem"] = problem }
        if let text = copy.text {
            if let records = cut(text, to: question.app) {
                reply["text"] = records
            } else {
                reply["problem"] = "unreadable"
            }
        }
        request.answer(reply)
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
    /// sieve; the adapters in the page script do the matching. It knows the two ways today's providers name
    /// an app, `id` and `appStoreUrl`. A provider that names it another way needs a line here, or the section
    /// will say the provider does not list the app.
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
