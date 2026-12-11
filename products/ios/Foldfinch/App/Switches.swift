/// Build switches: one line each, changed by us in the source. They are not settings a person sees.
///
/// Two are about app icons, which are Apple's artwork from its documented lookup. Where an icon may
/// stand rests on our reading of Apple's terms for that lookup, and that reading is rough. The
/// defaults are looked at again when Apple answers the question put to it, or at App Review. One is
/// about the on-device model. See docs/DECISIONS.md.
enum Switches {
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
