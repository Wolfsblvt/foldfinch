/// Build switches: one line each, changed by us in the source. They are not settings a person sees.
///
/// One chooses between the two interfaces while the screens are rebuilt in SwiftUI. Two are about app icons, which are Apple's artwork from its documented lookup. Where an icon may
/// stand rests on our reading of Apple's terms for that lookup, and that reading is rough. The
/// defaults are looked at again when Apple answers the question put to it, or at App Review. One is
/// about the on-device model. See docs/DECISIONS.md.
enum Switches {
    /// The screens as native SwiftUI, in place of the page in a web view. On: a build shows the native
    /// screens, and only a photograph that asks for the page with `native=0` shows it, to set the two side
    /// by side until the page leaves the app. Off: a build shows the page. See products/ios/README.md.
    static let nativeInterface = true

    /// App icons on the app's own screens, in rows and on an answer, with Apple's badge beside them.
    /// Off: the app asks Apple for no icon and no badge, and every app shows its letter instead.
    static let iconsInApp = true

    /// App icons in the list Siri and Shortcuts show when several apps fit a name. The system draws
    /// that list, so the badge cannot sit beside an icon there. Off: no icon is asked for and no
    /// picture address is kept.
    static let iconsInPickList = false

    /// Apple's on-device model reads a sentence said to "What do you see?" that the phrases cannot
    /// place, and its reading is said back before anything is kept. Off: the model is never asked or
    /// loaded, and such a sentence leaves the six to choose from.
    static let modelReadsSentences = true
}
