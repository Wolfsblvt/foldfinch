import AppIntents
import SwiftUI

@main
struct FoldfinchApp: App {
    init() {
        // What lets the looking up of names from screenshots go on when the person leaves the app. The
        // system asks for it at launch. A photograph asks the App Store nothing; see NameLookups.
        if !Launch.sample { NameLookups.register() }
    }

    var body: some Scene {
        WindowGroup {
            if !Launch.action.isEmpty {
                // A photograph of what an action says and shows; see ActionPreview.
                ActionPreview(asked: Launch.action)
            } else if Launch.native, Launch.asked("surface", in: Launch.scene) == "share" {
                // A photograph of the Share Sheet's lookup, which is otherwise only in the extension.
                LookupPreview(scene: Launch.scene)
            } else if Launch.native {
                // The screens as system views, what a build shows; see NativeApp.
                NativeApp()
                    .task { FoldfinchShortcuts.updateAppShortcutParameters() }
            } else {
                // The page, until it leaves the app: asked for by a photograph with `native=0`. It draws to the
                // display edges and keeps clear of the safe areas itself.
                DirectionView()
                    .ignoresSafeArea()
                    // The apps one sentence can carry are named to the system each time the app opens.
                    .task { FoldfinchShortcuts.updateAppShortcutParameters() }
            }
        }
    }
}
