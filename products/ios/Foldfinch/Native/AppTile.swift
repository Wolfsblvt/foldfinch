import SwiftUI
import UIKit

/// An app's tile: its letter on a colour of its own, and its icon over the letter once Apple's badge is held.
struct AppTile: View {
    let letter: String
    let id: Int
    var side: CGFloat = 44
    /// A source's tile is drawn the same way, and has no icon to ask for.
    var isApp = true

    @Environment(Directories.self) private var model
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    /// An answer's tile asks for the large icon, a row's for the small one.
    private var size: IconStore.Size { side > 50 ? .detail : .row }

    var body: some View {
        // The letter at once, and the icon over it when it arrives. It never moves the row.
        let icon = isApp ? model.icons.image(of: id, size: size) : nil
        Text(verbatim: letter)
            .font(.system(size: side * 0.41, weight: .bold))
            .foregroundStyle(.white)
            .frame(width: side, height: side)
            .background(Look.tile(for: id), in: .rect(cornerRadius: side * 0.25))
            .overlay {
                if let icon {
                    Image(uiImage: icon)
                        .resizable()
                        .scaledToFill()
                        .frame(width: side, height: side)
                        .clipShape(.rect(cornerRadius: side * 0.25))
                        .transition(.opacity)
                }
            }
            .animation(reduceMotion ? nil : .easeOut(duration: 0.2), value: icon != nil)
            .onAppear { if isApp { model.icons.want(id, size: size) } }
            .onDisappear { if isApp { model.icons.drop(id, size: size) } }
            .accessibilityHidden(true)
    }
}
