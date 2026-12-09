import SwiftUI

@main
struct FoldfinchApp: App {
    var body: some Scene {
        WindowGroup {
            // The page draws to the display edges and keeps clear of the safe areas itself.
            DirectionView()
                .ignoresSafeArea()
        }
    }
}
