import SwiftUI

@main
struct FoldfinchApp: App {
    var body: some Scene {
        WindowGroup {
            if Launch.action.isEmpty {
                // The page draws to the display edges and keeps clear of the safe areas itself.
                DirectionView()
                    .ignoresSafeArea()
            } else {
                // A photograph of what an action says and shows; see ActionPreview.
                ActionPreview(asked: Launch.action)
            }
        }
    }
}
