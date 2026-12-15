import UIKit

/// The app's three icons. Night is the one it comes with; Gold and Paper are the two a person can choose
/// instead, in Settings. All three are in the asset catalog, written there by the identity's exporter.
enum AppIcon: String {
    case night, gold, paper

    /// The asset catalog's name for an icon the person chose, or nothing for the one the app comes with.
    var alternateName: String? {
        switch self {
        case .night: return nil
        case .gold: return "AppIconGold"
        case .paper: return "AppIconPaper"
        }
    }

    /// The icon the app has now.
    @MainActor static var current: AppIcon {
        let name = UIApplication.shared.alternateIconName
        return [AppIcon.gold, .paper].first { $0.alternateName == name } ?? .night
    }

    /// Changes the app's icon and says which one it has afterwards. The system tells the person itself
    /// that the icon changed. Where the system will not change it, the icon stays as it was.
    @MainActor static func choose(_ icon: AppIcon) async -> AppIcon {
        guard UIApplication.shared.supportsAlternateIcons, icon != current else { return current }
        do {
            try await UIApplication.shared.setAlternateIconName(icon.alternateName)
        } catch {
            return current
        }
        return current
    }
}
