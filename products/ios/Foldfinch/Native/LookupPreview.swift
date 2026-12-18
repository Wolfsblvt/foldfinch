import SwiftUI

/// The Share Sheet's lookup inside the app, for a photograph: the same screen the extension shows, over an
/// empty ground where the app that shared would be. It reads the bundled sample, and nothing leaves from it.
struct LookupPreview: View {
    let scene: String

    @State private var lookup = Lookup(store: Launch.feeds, takeOut: { _, _ in true }, done: {})

    var body: some View {
        Look.ground
            .ignoresSafeArea()
            .sheet(isPresented: .constant(true)) { LookupScreen(lookup: lookup) }
            .task {
                let app = Launch.asked("app", in: scene).flatMap { Int($0) }
                let other = Launch.asked("shared", in: scene) == "other"
                await lookup.open(urls: other ? ["https://example.com/"] : app.map { ["https://apps.apple.com/app/id\($0)"] } ?? [], texts: [])
                if let kind = Launch.asked("report", in: scene) { await lookup.report(kind) }
            }
    }
}
