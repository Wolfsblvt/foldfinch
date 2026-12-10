import AppIntents
import Foundation
import SwiftUI

/// The words the actions say. They are written once here, so what Siri says, what a result shows and
/// what a photograph of a build shows are the same words.
enum Said {
    static func confirm(_ app: StoreApp) -> String {
        "Is it \(app.name)\(app.developer.map { ", by \($0)" } ?? "")?"
    }

    /// The sources' answer first, then the one question.
    static func question(_ answer: Core.Answer) -> String {
        "\(answer.spoken) What do you see?"
    }

    static func kept(_ app: StoreApp, _ saw: Sighting, noted: Bool) -> String {
        // Only the first letter goes small: "made for the Duo" keeps its name.
        let word = saw.word.prefix(1).lowercased() + saw.word.dropFirst()
        return "Kept as yours: \(app.name), \(word)\(noted ? ", with your note" : ""). It's in Foldfinch, under Shortlist."
    }

    /// For an app no directory lists: how to keep what the person sees, in the one sentence that
    /// carries the app. It was just asked about, so the system knows it by name from here on.
    static func keepHint(_ answer: Core.Answer, _ app: StoreApp) -> String? {
        guard answer.listed == 0, answer.kind == "nothing" else { return nil }
        let name = app.name.hasPrefix("App Store ID ") ? "an app" : (app.short ?? app.name)
        return "You can still keep what you see: say “Report \(name) in Foldfinch”."
    }

    /// What a check says: the sources' answer, and for an unlisted app how to keep one's own.
    static func checked(_ answer: Core.Answer, _ app: StoreApp) -> String {
        keepHint(answer, app).map { "\(answer.spoken) \($0)" } ?? answer.spoken
    }

    /// A choice read out of a sentence is said back before it is kept.
    static func took(_ saw: Sighting) -> String {
        "I took that as “\(saw.word)”. Is that right?"
    }

    static let whichFits = "Which of these fits best?"

    static let noteQuestion = "Anything to add, in your own words? Say it, or say no."

    /// What was said to the note question, or nothing when it was a no.
    static func note(_ heard: String?) -> String? {
        guard let heard else { return nil }
        let words = heard.trimmingCharacters(in: .whitespacesAndNewlines)
        let plain = words.lowercased().trimmingCharacters(in: CharacterSet.punctuationCharacters.union(.whitespaces))
        let none: Set<String> = ["", "no", "nope", "no thanks", "no thank you", "nothing", "none", "skip", "not now", "that's all", "that’s all", "that is all"]
        return none.contains(plain) ? nil : words
    }

    static func dialog(_ text: String) -> IntentDialog {
        IntentDialog(stringLiteral: text)
    }

    /// A name that fits one app only loosely is put to the person before anything is said about it.
    /// When they say no, they are asked for the app again.
    @MainActor
    static func settle(_ app: StoreApp, in parameter: IntentParameter<StoreApp>) async throws {
        guard await AppLookup.shared.takeUnsure(app.id) else { return }
        let right = try await parameter.requestConfirmation(for: app, dialog: dialog(confirm(app)))
        if !right { throw parameter.needsValueError(dialog("Which app is it?")) }
    }
}

/// The sources' answer about one app, as a step's result in a person's own shortcut.
struct DuoAnswer: TransientAppEntity {
    static let typeDisplayRepresentation: TypeDisplayRepresentation = "Duo Answer"

    @Property(title: "App")
    var app: String

    @Property(title: "App Store ID")
    var appStoreID: Int

    @Property(title: "Answer")
    var answer: String

    @Property(title: "In Words")
    var words: String

    @Property(title: "Tested on a Duo")
    var tested: Bool

    @Property(title: "Sources Disagree")
    var disagree: Bool

    @Property(title: "Directories Listing It")
    var listed: Int

    @Property(title: "App Store Link")
    var link: URL?

    init() {
        app = ""
        appStoreID = 0
        answer = ""
        words = ""
        tested = false
        disagree = false
        listed = 0
        link = nil
    }

    init(_ read: Core.Answer) {
        self.init()
        app = read.name
        appStoreID = read.id
        answer = read.word
        words = read.spoken
        tested = read.tested
        disagree = read.disagree
        listed = read.listed
        link = URL(string: read.storeUrl)
    }

    var displayRepresentation: DisplayRepresentation {
        DisplayRepresentation(title: "\(app)", subtitle: "\(answer)")
    }
}

/// Says what the sources know about an app. The first half of a report, and a step of its own.
struct CheckApp: AppIntent {
    static let title: LocalizedStringResource = "Check Duo Compatibility"
    static let description = IntentDescription(
        "Says what the community directories know about how an app runs on iPhone Duo. Give it an app's name, or its App Store link.")

    @Parameter(title: "App", requestValueDialog: "Which app?")
    var app: StoreApp

    static var parameterSummary: some ParameterSummary {
        Summary("Check how \(\.$app) runs on iPhone Duo")
    }

    @MainActor
    func perform() async throws -> some IntentResult & ReturnsValue<DuoAnswer> & ProvidesDialog & ShowsSnippetView {
        try await Said.settle(app, in: $app)
        let answer = await AppLookup.shared.answer(for: app)
        return .result(
            value: DuoAnswer(answer), dialog: Said.dialog(Said.checked(answer, app)),
            view: AnswerCard(answer: answer, hint: Said.keepHint(answer, app)))
    }
}

/// Says what the sources know about an app, asks what the person sees, and keeps that as theirs.
struct ReportApp: AppIntent {
    static let title: LocalizedStringResource = "Report How an App Runs"
    static let description = IntentDescription(
        "Says what the community directories know about an app on iPhone Duo, asks what you see, and keeps your answer in Foldfinch as your own. Nothing is sent. The result is your report as text.")

    @Parameter(title: "App", requestValueDialog: "Which app?")
    var app: StoreApp

    @Parameter(title: "What You See")
    var saw: SeenChoice?

    @Parameter(title: "Note")
    var note: String?

    @Parameter(title: "Ask for a Note", default: true)
    var asksNote: Bool

    static var parameterSummary: some ParameterSummary {
        Summary("Report how \(\.$app) runs on iPhone Duo") {
            \.$saw
            \.$note
            \.$asksNote
        }
    }

    @MainActor
    func perform() async throws -> some IntentResult & ReturnsValue<String> & ProvidesDialog & ShowsSnippetView {
        try await Said.settle(app, in: $app)
        let answer = await AppLookup.shared.answer(for: app)
        var chosen = saw?.saw
        var words = note
        if chosen == nil {
            await Heard.shared.listen()
            // What the sources say comes first, in the same breath as the question.
            let asked: SeenChoice? = try await $saw.requestValue(Said.dialog(Said.question(answer)))
            guard let asked else { throw $saw.needsValueError(Said.dialog("What do you see?")) }
            chosen = asked.saw
            if let heard = await Heard.shared.take() {
                // A sentence that said more than a choice's name is the person's note.
                if words == nil { words = heard.note }
                // A choice read out of a sentence was chosen by nobody yet: it is said back first.
                if heard.pick == asked.saw {
                    let right = try await $saw.requestConfirmation(for: asked, dialog: Said.dialog(Said.took(asked.saw)))
                    if !right {
                        let six = await Heard.shared.choices()
                        chosen = try await $saw.requestDisambiguation(among: six, dialog: Said.dialog(Said.whichFits)).saw
                    }
                }
            }
        }
        guard let chosen else { throw $saw.needsValueError(Said.dialog("What do you see?")) }
        // Kept before the note is asked for, so leaving at that question loses nothing.
        var kept = await SeenStore.shared.add(appId: app.id, name: app.name, developer: app.developer, saw: chosen.rawValue, note: words)
        if kept.note == nil, asksNote {
            let heard: String? = try await $note.requestValue(Said.dialog(Said.noteQuestion))
            if let words = Said.note(heard), let noted = await SeenStore.shared.note(kept.id, words) { kept = noted }
        }
        let report = await Core.shared.report(kept) ?? ""
        return .result(
            value: report, dialog: Said.dialog(Said.kept(app, chosen, noted: kept.note != nil)),
            view: KeptCard(name: app.name, saw: chosen, note: kept.note))
    }
}

/// Makes both actions available to Siri, Spotlight, the Action button and the Shortcuts app from the
/// moment the app is installed.
///
/// A phrase that carries an app works only for the apps the system was told ahead of time, and only
/// once the app has been opened: `AppLookup.suggested()` names them, and `updateAppShortcutParameters()`
/// says when they changed. The phrases without an app work from the start and ask "Which app?".
struct FoldfinchShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(
            intent: ReportApp(),
            phrases: [
                "Report an app in \(.applicationName)",
                "Report an app with \(.applicationName)",
                "Report Duo compatibility in \(.applicationName)",
                "Tell \(.applicationName) what I see",
                // One sentence, for the apps the system was told by name; see `AppLookup.named`.
                "Report \(\.$app) in \(.applicationName)",
                "Report \(\.$app) with \(.applicationName)",
            ],
            shortTitle: "Report an App",
            systemImageName: "square.and.pencil")
        AppShortcut(
            intent: CheckApp(),
            phrases: [
                "Check an app with \(.applicationName)",
                "Check an app in \(.applicationName)",
                "Check Duo compatibility with \(.applicationName)",
                "Check \(\.$app) with \(.applicationName)",
                "Check \(\.$app) in \(.applicationName)",
            ],
            shortTitle: "Check an App",
            systemImageName: "magnifyingglass")
    }
}
