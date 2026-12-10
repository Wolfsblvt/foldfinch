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

    static func kept(_ app: StoreApp, _ saw: Sighting) -> String {
        "Kept as yours: \(app.name), \(saw.word.lowercased()). It's in Foldfinch, under Shortlist."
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
        return .result(value: DuoAnswer(answer), dialog: Said.dialog(answer.spoken), view: AnswerCard(answer: answer))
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
    var saw: Sighting?

    @Parameter(title: "Note")
    var note: String?

    static var parameterSummary: some ParameterSummary {
        Summary("Report how \(\.$app) runs on iPhone Duo") {
            \.$saw
            \.$note
        }
    }

    @MainActor
    func perform() async throws -> some IntentResult & ReturnsValue<String> & ProvidesDialog & ShowsSnippetView {
        try await Said.settle(app, in: $app)
        let answer = await AppLookup.shared.answer(for: app)
        var chosen = saw
        if chosen == nil {
            // What the sources say comes first, in the same breath as the question.
            let asked: Sighting? = try await $saw.requestValue(Said.dialog(Said.question(answer)))
            chosen = asked
        }
        guard let chosen else { throw $saw.needsValueError(Said.dialog("What do you see?")) }
        let kept = await SeenStore.shared.add(appId: app.id, name: app.name, developer: app.developer, saw: chosen.rawValue, note: note)
        let report = await Core.shared.report(kept) ?? ""
        return .result(value: report, dialog: Said.dialog(Said.kept(app, chosen)), view: KeptCard(name: app.name, saw: chosen, note: kept.note))
    }
}

/// Makes both actions available to Siri, Spotlight, the Action button and the Shortcuts app from the
/// moment the app is installed.
struct FoldfinchShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(
            intent: ReportApp(),
            phrases: [
                "Report an app in \(.applicationName)",
                "Report an app with \(.applicationName)",
                "Report Duo compatibility in \(.applicationName)",
                "Tell \(.applicationName) what I see",
            ],
            shortTitle: "Report an App",
            systemImageName: "square.and.pencil")
        AppShortcut(
            intent: CheckApp(),
            phrases: [
                "Check an app with \(.applicationName)",
                "Check an app in \(.applicationName)",
                "Check Duo compatibility with \(.applicationName)",
            ],
            shortTitle: "Check an App",
            systemImageName: "magnifyingglass")
    }
}
