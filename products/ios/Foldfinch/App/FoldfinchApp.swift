import AppIntents
import SwiftUI

@main
struct FoldfinchApp: App {
    var body: some Scene {
        WindowGroup {
            if Launch.action.isEmpty {
                // The page draws to the display edges and keeps clear of the safe areas itself.
                DirectionView()
                    .ignoresSafeArea()
                    // The apps one sentence can carry are named to the system each time the app opens.
                    .task { FoldfinchShortcuts.updateAppShortcutParameters() }
            } else {
                // A photograph of what an action says and shows; see ActionPreview.
                ActionPreview(asked: Launch.action)
            }
        }
    }
}
