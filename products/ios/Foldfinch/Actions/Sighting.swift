import AppIntents
import Foundation

/// What a person can say they see. A short fixed list, in the words a person would use.
///
/// The same list, with the same ids and words, is in `packages/plain-answer/src/sightings.js`, where the
/// page reads it. A test keeps the two alike. The other things a person might say for each one are
/// only there; `SeenChoice` asks the core for them.
enum Sighting: String, CaseIterable, Sendable {
    case bars
    case fills
    case made
    case stretched
    case cutoff
    case crashes

    private static let shown: [Sighting: (word: String, gloss: String)] = [
        .bars: (word: "Black bars", gloss: "Stays phone-sized, with bars at the sides."),
        .fills: (word: "Fills the display", gloss: "Fills it, with the same phone layout."),
        .made: (word: "Made for the Duo", gloss: "A layout of its own: columns or a sidebar."),
        .stretched: (word: "Stretched or blurry", gloss: "Scaled up, soft or out of shape."),
        .cutoff: (word: "Cut off or covered", gloss: "Parts are missing, or hidden at the hinge or the edges."),
        .crashes: (word: "Crashes or freezes", gloss: "It quits, hangs or won't open."),
    ]

    /// The label.
    var word: String {
        Self.shown[self]?.word ?? rawValue
    }

    /// The line under the label.
    var gloss: String {
        Self.shown[self]?.gloss ?? ""
    }
}

/// One of the fixed list, as the report action's parameter.
///
/// It is offered the way an app is: the six are shown to tap, and what a person says instead comes to
/// `SeenChoiceQuery`, so a sentence is read by the app and is never just lost. A fixed set of choices
/// that the system matches by itself hands an action the choice or nothing, and never the sentence.
struct SeenChoice: AppEntity {
    static let typeDisplayRepresentation: TypeDisplayRepresentation = "What You See"
    static let defaultQuery = SeenChoiceQuery()

    let id: String
    let saw: Sighting
    /// Other things a person might say for it, and its place in the list. Never shown.
    let also: [String]

    init(_ saw: Sighting, also: [String] = []) {
        id = saw.rawValue
        self.saw = saw
        self.also = also
    }

    var displayRepresentation: DisplayRepresentation {
        let names: [LocalizedStringResource] = also.map { phrase in "\(phrase)" }
        return DisplayRepresentation(title: "\(saw.word)", subtitle: "\(saw.gloss)", synonyms: names)
    }
}

/// Offers the six, and reads what a person says instead of choosing one.
struct SeenChoiceQuery: EntityStringQuery {
    func entities(for identifiers: [String]) async throws -> [SeenChoice] {
        let six = await Heard.shared.choices()
        return identifiers.compactMap { id in six.first { $0.id == id } }
    }

    func entities(matching string: String) async throws -> [SeenChoice] {
        await Heard.shared.choices(saidAs: string)
    }

    func suggestedEntities() async throws -> [SeenChoice] {
        await Heard.shared.choices()
    }
}

/// What a person said when asked what they see, between the question and the answer.
///
/// The system hands the report action only the choice. The sentence that led to it arrives here, in
/// the search, so it is held until the action takes it: to say back a choice that was read out of a
/// sentence, and to keep the sentence as the person's note.
actor Heard {
    static let shared = Heard()

    /// A sentence that said more than the name of a choice.
    struct Sentence: Sendable {
        /// The person's words, to keep as their note. Several sentences are joined.
        var note: String?
        /// The choice read out of the last sentence, or nothing when it fitted none.
        var pick: Sighting?
        var last: String
        var at: Date
    }

    /// A sentence older than this belongs to an earlier question.
    private static let within: TimeInterval = 5 * 60
    private var sentence: Sentence?
    private var six: [SeenChoice]?

    /// The six, each with what else it answers to.
    func choices() async -> [SeenChoice] {
        if let six { return six }
        let phrases = await Core.shared.phrases()
        let made = Sighting.allCases.map { SeenChoice($0, also: phrases[$0.rawValue] ?? []) }
        // Without the core the six are still offered, and asked for again once it is there.
        if !phrases.isEmpty { self.six = made }
        return made
    }

    /// The choices a sentence leaves: the one it names, or all six when it names none or several.
    func choices(saidAs said: String) async -> [SeenChoice] {
        let all = await choices()
        guard let read = await Core.shared.said(said) else { return all }
        let pick = read.id.flatMap(Sighting.init(rawValue:))
        if !read.exact { hold(said, note: read.note, pick: pick) }
        guard let pick else { return all }
        return all.filter { $0.saw == pick }
    }

    /// Holds a sentence. One that only grows or shrinks the last one replaces it: a search field hands
    /// over every keystroke. A new one is kept beside it.
    private func hold(_ said: String, note: String?, pick: Sighting?) {
        let now = Date()
        guard var held = sentence, now.timeIntervalSince(held.at) < Self.within else {
            sentence = Sentence(note: note, pick: pick, last: said, at: now)
            return
        }
        if said == held.last { return }
        let grown = said.hasPrefix(held.last) || held.last.hasPrefix(said)
        if grown {
            held.note = note
        } else if let note {
            held.note = held.note.map { "\($0); \(note)" } ?? note
        }
        held.pick = pick
        held.last = said
        held.at = now
        sentence = held
    }

    /// Forgets what was heard, before a question is asked.
    func listen() {
        sentence = nil
    }

    /// What was said to the question just asked, once.
    func take() -> Sentence? {
        let held = self.sentence
        self.sentence = nil
        guard let held, Date().timeIntervalSince(held.at) < Self.within else { return nil }
        return held
    }
}
