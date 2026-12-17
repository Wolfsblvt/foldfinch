import SwiftUI
import UIKit

/// The chosen look, as `design/sheet/README.md` states it: a cool near-white ground by day and the ink
/// as the ground by night, words in ink, and gold for what is Foldfinch's own.
///
/// The values are the sheet's. Glass, symbols and text sizes are not here: those are the system's.
enum Look {
    /// How far a screen's content stands from the edge of the display.
    static let side: CGFloat = 18

    static let ground = pair(0xF2F5F4, 0x0C1B20)
    static let surface = pair(0xFFFFFF, 0x152C34)
    /// A surface on a surface: a link's own tile inside a card.
    static let surfaceRaised = pair(0xE7ECEA, 0x1D3A44)
    static let ink = pair(0x152C34, 0xF7F4EA)
    static let inkSoft = pair(0x4C5E64, 0xB4C2C4)
    static let inkFaint = pair(0x52666E, 0x9AACAF)
    static let hairline = pair(0x152C34, 0xF7F4EA, dayAlpha: 0.13, nightAlpha: 0.13)
    /// Links and choices: teal by day, gold by night.
    static let tint = pair(0x0A5A6C, 0xFFCC46)
    static let tintSoft = pair(0x0A5A6C, 0xFFCC46, dayAlpha: 0.1, nightAlpha: 0.15)
    /// Gold is Foldfinch's own: the one main action on a screen, and what is the person's. Never an answer.
    static let gold = Color(uiColor: UIColor(hex: 0xFFC32A))
    static let onGold = Color(uiColor: UIColor(hex: 0x152C34))
    /// The part of the display an app leaves unused, in a drawing.
    static let hatch = pair(0x152C34, 0xF7F4EA, dayAlpha: 0.2, nightAlpha: 0.24)

    /// The colour code. Only a drawing's lines take it; the words beside a drawing stay in ink. Support
    /// that was only mentioned, a listing, nothing known and sources that disagree have no colour.
    static func line(for kind: String) -> Color {
        switch kind {
        case "duo-specific": pair(0x1F7A4D, 0x7FD6A4)
        case "fills-display": pair(0x2B5FD0, 0x9DBBFF)
        case "letterboxed": pair(0xA64A1A, 0xF5A27A)
        case "partial": pair(0x7A4BB5, 0xCDB0F7)
        case "trouble": pair(0xBE2A2A, 0xFF8E85)
        default: ink
        }
    }

    /// The colour of the tile an app has where its icon is not shown, from its App Store ID.
    static func tile(for id: Int) -> Color {
        // hsl(id mod 360, 52%, 44%), as hue, saturation and brightness.
        Color(hue: Double(((id % 360) + 360) % 360) / 360, saturation: 0.684, brightness: 0.669)
    }

    private static func pair(_ day: UInt32, _ night: UInt32, dayAlpha: CGFloat = 1, nightAlpha: CGFloat = 1) -> Color {
        Color(uiColor: UIColor { traits in
            traits.userInterfaceStyle == .dark ? UIColor(hex: night, alpha: nightAlpha) : UIColor(hex: day, alpha: dayAlpha)
        })
    }
}

extension UIColor {
    /// A colour from its six hexadecimal digits, as a design sheet writes it.
    convenience init(hex: UInt32, alpha: CGFloat = 1) {
        self.init(
            red: CGFloat((hex >> 16) & 0xFF) / 255, green: CGFloat((hex >> 8) & 0xFF) / 255, blue: CGFloat(hex & 0xFF) / 255,
            alpha: alpha)
    }
}

extension EnvironmentValues {
    /// Whether a drawing's lines take the colour code. Off, every drawing is in ink.
    @Entry var drawingsInColour: Bool = true
    /// Whether the list and what it opened are on show side by side.
    @Entry var sideBySide: Bool = false
}

extension OpenURLAction {
    /// Opens a web address in the browser, and nothing else: only `http` and `https` leave the app.
    func web(_ address: String) {
        guard let url = URL(string: address), let scheme = url.scheme?.lowercased(), scheme == "http" || scheme == "https" else { return }
        callAsFunction(url)
    }
}
