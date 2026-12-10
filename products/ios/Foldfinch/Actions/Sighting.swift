import AppIntents

/// What a person can say they see. A short fixed list, in the words a person would use.
///
/// The same list, with the same ids and words, is in `packages/plain-answer/src/sightings.js`, where the
/// page reads it. A test keeps the two alike.
enum Sighting: String, AppEnum {
    case bars
    case fills
    case made
    case stretched
    case cutoff
    case crashes

    static let typeDisplayRepresentation: TypeDisplayRepresentation = "What You See"

    static let caseDisplayRepresentations: [Sighting: DisplayRepresentation] = [
        .bars: DisplayRepresentation(title: "Black bars", subtitle: "Stays phone-sized, with bars at the sides."),
        .fills: DisplayRepresentation(title: "Fills the display", subtitle: "Uses the whole inner display, as a bigger phone screen."),
        .made: DisplayRepresentation(title: "Made for the Duo", subtitle: "Changes its layout for the open display: columns, a sidebar, more at once."),
        .stretched: DisplayRepresentation(title: "Stretched or blurry", subtitle: "Scaled up, soft or out of shape."),
        .cutoff: DisplayRepresentation(title: "Cut off or covered", subtitle: "Parts are missing, or hidden at the hinge or the edges."),
        .crashes: DisplayRepresentation(title: "Crashes or freezes", subtitle: "It quits, hangs or won't open."),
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
