import Foundation
import SafariServices

/// Answers the extension's background script, which asks on behalf of an App Store page in Safari.
///
/// One question is understood: a provider's id, an App Store ID, and how fresh an answer is wanted. The
/// answer is that provider's records about that app, as `AppRecords` cuts them from the file `FeedStore`
/// holds.
///
/// The page never reaches the network through this, and names no address: which file a provider's id
/// means is decided by the list bundled with the extension.
final class SafariWebExtensionHandler: NSObject, NSExtensionRequestHandling {
    private static let store = FeedStore(sample: false)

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
        guard let question = AppRecords.Question(item?.userInfo?[SFExtensionMessageKey] as? [String: Any]) else {
            request.answer(["problem": "unreadable"])
            return
        }
        Task {
            request.answer(await AppRecords.answer(question, from: SafariWebExtensionHandler.store).message)
        }
    }
}
