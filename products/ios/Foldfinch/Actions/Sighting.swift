import AppIntents

/// What a person can say they see. A short fixed list, in the words a person would use.
///
/// The same list, with the same ids and words, is in `packages/plain-answer/src/sightings.js`, where the
/// page reads it. A test keeps the two alike.
///
/// Siri does the matching when a person answers "What do you see?" aloud: the action is handed a
/// choice, or nothing, and never the sentence. So each choice also names other things a person might
/// say for it, as `synonyms`. They are never shown. Each one may mean only one choice, and a phrase
/// that could mean two is left out: a wrong choice kept is worse than being asked again. The same
/// test holds that.
enum Sighting: String, AppEnum {
    case bars
    case fills
    case made
    case stretched
    case cutoff
    case crashes

    static let typeDisplayRepresentation: TypeDisplayRepresentation = "What You See"

    static let caseDisplayRepresentations: [Sighting: DisplayRepresentation] = [
        .bars: DisplayRepresentation(
            title: "Black bars", subtitle: "Stays phone-sized, with bars at the sides.",
            synonyms: ["Bars", "Bars at the sides", "Black borders", "Borders", "Letterboxed", "Letterbox", "Phone-sized", "Phone size", "Stays small", "Doesn't fill the display", "Doesn't fill the screen", "Not full screen", "No Duo support", "It has no Duo support", "Not supported"]),
        .fills: DisplayRepresentation(
            title: "Fills the display", subtitle: "Fills it, with the same phone layout.",
            synonyms: ["Fills the screen", "Fills the whole display", "Fills the whole screen", "Full screen", "Fullscreen", "Uses the whole screen", "Uses the whole display", "Same layout, just bigger", "Just bigger", "A bigger phone app"]),
        .made: DisplayRepresentation(
            title: "Made for the Duo", subtitle: "A layout of its own: columns or a sidebar.",
            synonyms: ["Made for Duo", "Designed for the Duo", "Designed for Duo", "Built for the Duo", "Optimized", "Optimized for the Duo", "Native", "Native on the Duo", "Its own layout", "Two columns", "Has a sidebar", "Tablet layout"]),
        .stretched: DisplayRepresentation(
            title: "Stretched or blurry", subtitle: "Scaled up, soft or out of shape.",
            synonyms: ["Stretched", "Blurry", "Blurred", "Scaled up", "Zoomed in", "Pixelated", "Looks soft", "Distorted", "Out of shape"]),
        .cutoff: DisplayRepresentation(
            title: "Cut off or covered", subtitle: "Parts are missing, or hidden at the hinge or the edges.",
            synonyms: ["Cut off", "Covered", "Clipped", "Cropped", "Parts are missing", "Parts are cut off", "Hidden at the hinge", "Under the hinge", "Hidden at the edges"]),
        .crashes: DisplayRepresentation(
            title: "Crashes or freezes", subtitle: "It quits, hangs or won't open.",
            synonyms: ["Crashes", "It crashes", "Freezes", "It freezes", "Hangs", "Quits", "Closes itself", "Won't open", "Doesn't open"]),
    ]

    /// The label, as text.
    var word: String {
        Self.caseDisplayRepresentations[self].map { String(localized: $0.title) } ?? rawValue
    }

    /// The line under the label, as text.
    var gloss: String {
        Self.caseDisplayRepresentations[self]?.subtitle.map { String(localized: $0) } ?? ""
    }
}
