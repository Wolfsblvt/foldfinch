import SwiftUI
import UIKit

/// App icons for the native screens, as the page's shelf has them.
///
/// A tile asks for its app's icon when it comes on screen and stops asking when it leaves unanswered, so
/// what is asked about is what is on screen. The asks are gathered into one question to the icon store a
/// moment later, and asked again when the store says to. Icons are Apple's promotional material for their
/// apps and are shown only while Apple's badge is held, so without a badge every app keeps its letter.
@MainActor
@Observable
final class Icons {
    struct Key: Hashable {
        let id: Int
        let size: IconStore.Size
    }

    /// Apple's badge, once it is held and could be drawn.
    private(set) var badge: BadgeDrawing?
    private var images: [Key: UIImage] = [:]

    private let store = IconStore(sample: Launch.sample)
    @ObservationIgnored private var wanted: [Key] = []
    @ObservationIgnored private var none: Set<Key> = []
    @ObservationIgnored private var asking: Task<Void, Never>?
    /// The badge came and could not be drawn. Icons are then never shown, so none is asked for.
    @ObservationIgnored private var badgeUnreadable = false

    /// The most apps one question names, as the store takes them.
    private static let perQuestion = 40

    /// An app's icon, or nothing while there is none to show. An answer's large icon falls back to the row's.
    func image(of id: Int, size: IconStore.Size) -> UIImage? {
        guard badge != nil else { return nil }
        return images[Key(id: id, size: size)] ?? (size == .detail ? images[Key(id: id, size: .row)] : nil)
    }

    func want(_ id: Int, size: IconStore.Size) {
        let key = Key(id: id, size: size)
        guard id > 0, !badgeUnreadable, images[key] == nil, !none.contains(key), !wanted.contains(key) else { return }
        wanted.append(key)
        ask(after: 0.15)
    }

    func drop(_ id: Int, size: IconStore.Size) {
        let key = Key(id: id, size: size)
        wanted.removeAll { $0 == key }
    }

    private func ask(after seconds: Double) {
        guard asking == nil else { return }
        asking = Task { [weak self] in
            try? await Task.sleep(for: .seconds(seconds))
            await self?.askNow()
        }
    }

    private func askNow() async {
        asking = nil
        // The answer on show first, then the rows.
        for size in [IconStore.Size.detail, .row] {
            let keys = Array(wanted.filter { $0.size == size }.prefix(Self.perQuestion))
            guard !keys.isEmpty, !badgeUnreadable else { continue }
            let answer = await store.icons(for: keys.map(\.id), size: size)
            take(answer, size: size)
            if let again = answer.again {
                if !wanted.isEmpty { ask(after: again) }
                return
            }
        }
        // More than one question's worth was on screen.
        if !wanted.isEmpty, !badgeUnreadable { ask(after: 0.15) }
    }

    private func take(_ answer: IconStore.Answer, size: IconStore.Size) {
        if badge == nil, let text = answer.badge {
            badge = BadgeDrawing.read(dataAddress: text)
            badgeUnreadable = badge == nil
        }
        for (id, text) in answer.images {
            let key = Key(id: id, size: size)
            if let image = Self.image(text) { images[key] = image } else { none.insert(key) }
            wanted.removeAll { $0 == key }
        }
        for id in answer.none {
            let key = Key(id: id, size: size)
            none.insert(key)
            wanted.removeAll { $0 == key }
        }
    }

    /// An icon the store hands out as `data:<kind>;base64,…`.
    private static func image(_ text: String) -> UIImage? {
        guard text.hasPrefix("data:"), let comma = text.firstIndex(of: ","), text[..<comma].hasSuffix(";base64"),
            let data = Data(base64Encoded: String(text[text.index(after: comma)...]))
        else { return nil }
        return UIImage(data: data)
    }
}
