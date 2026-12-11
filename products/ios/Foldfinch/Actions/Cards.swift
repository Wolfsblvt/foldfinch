import SwiftUI

/// The sources' answer as an action shows it: the reading, then each provider with what it says.
/// Nothing is merged, and a provider's words are text.
struct AnswerCard: View {
    let answer: Core.Answer
    /// A line under the sources, in the product's own voice. Never a source's.
    var hint: String?

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            VStack(alignment: .leading, spacing: 2) {
                Text(answer.name).font(.subheadline).foregroundStyle(.secondary)
                Text(answer.word).font(.title3.weight(.semibold))
            }
            ForEach(answer.sources, id: \.provider) { source in
                VStack(alignment: .leading, spacing: 2) {
                    Text(source.name).font(.footnote.weight(.semibold))
                    Text(source.says).font(.subheadline)
                    if let meta = source.meta {
                        Text(meta).font(.caption).foregroundStyle(.secondary)
                    }
                }
            }
            if let hint {
                Text(hint).font(.caption).foregroundStyle(.secondary)
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding()
    }
}

/// What was just kept, marked as the person's own.
struct KeptCard: View {
    let name: String
    let saw: Sighting
    let note: String?

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("What you saw").font(.footnote.weight(.semibold)).foregroundStyle(.secondary)
            Text(name).font(.subheadline)
            Text(saw.word).font(.title3.weight(.semibold))
            if let note {
                Text(note).font(.subheadline)
            }
            Text("Kept on this device as yours. Nothing was sent.").font(.caption).foregroundStyle(.secondary)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding()
    }
}

/// The apps the system is told by name ahead of time, as a photograph shows them: how many, the first
/// few as a person would say them, and the sentences that then work.
struct NamedApps: View {
    let apps: [StoreApp]

    var body: some View {
        VStack(alignment: .leading, spacing: 18) {
            VStack(alignment: .leading, spacing: 6) {
                Text(verbatim: "NAMED TO SIRI AHEAD OF TIME: \(apps.count) OF AT MOST \(AppLookup.named)").font(.caption.weight(.semibold)).foregroundStyle(.secondary)
                ForEach(apps.prefix(14), id: \.id) { app in
                    VStack(alignment: .leading, spacing: 1) {
                        Text(app.short ?? app.name).font(.body.weight(.semibold))
                        Text(also(app)).font(.caption).foregroundStyle(.secondary)
                    }
                }
            }
            if let first = apps.first {
                VStack(alignment: .leading, spacing: 6) {
                    Text("SO ONE SENTENCE WORKS").font(.caption.weight(.semibold)).foregroundStyle(.secondary)
                    Text(verbatim: "“Report \(first.short ?? first.name) in Foldfinch”")
                    Text(verbatim: "“Check \(first.short ?? first.name) with Foldfinch”")
                }
            }
        }
    }

    /// The line under a name: its whole store name when it is said for short, and its maker otherwise.
    private func also(_ app: StoreApp) -> String {
        if app.short != nil { return "Also as: \(app.name)" }
        return app.developer ?? "App Store ID \(app.id)"
    }
}

/// What an action would say and show, on a screen of its own.
///
/// Siri and Shortcuts cannot be driven when a build is photographed. A launch with `-action` runs the
/// same lookup, the same core and the same words on the bundled sample and lays them out here, so a
/// photograph shows what the action answers. It is not part of the product's interface.
struct ActionPreview: View {
    let asked: String
    @State private var shown: Shown?

    struct Shown {
        var said: String
        var apps: [StoreApp] = []
        var confirm: String?
        var answer: Core.Answer?
        var kept: Seen?
        var saw: Sighting?
        var report: String?
        /// Only what follows the question: one screen does not hold a whole report.
        var later = false
        /// The apps the system is told by name ahead of time, when that is what was asked for.
        var named: [StoreApp]?
        /// What the action says with the answer, and the line it adds to the card.
        var says: String?
        var hint: String?
        /// What was said to "What do you see?" instead of choosing one, and what came of it.
        var heard: String?
        var took: String?
        /// What came of asking the on-device model, when the phrases could not place the sentence.
        var model: ModelReading?
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                if let shown {
                    if let named = shown.named { NamedApps(apps: named) }
                    if !shown.later, shown.named == nil {
                        part("Heard") { Text("“\(shown.said)”").font(.title3) }
                        part(shown.apps.count > 1 ? "Found \(shown.apps.count), and asks which: by number or by tap" : "Found") {
                            if shown.apps.isEmpty { Text("No app by that name.") }
                            ForEach(shown.apps, id: \.id) { app in
                                VStack(alignment: .leading, spacing: 1) {
                                    Text(app.listed).font(.body.weight(.semibold))
                                    Text([app.developer, "App Store ID \(String(app.id))"].compactMap { $0 }.joined(separator: " · "))
                                        .font(.caption).foregroundStyle(.secondary)
                                }
                            }
                        }
                        if let confirm = shown.confirm { part("Asks first") { Text(confirm) } }
                    }
                    if let answer = shown.answer {
                        if !shown.later {
                            part("Says") { Text(shown.says ?? answer.spoken) }
                            part("Shows") {
                                AnswerCard(answer: answer, hint: shown.hint).background(.quaternary, in: .rect(cornerRadius: 14))
                            }
                        }
                        if let heard = shown.heard {
                            part("After the question, hears") { Text("“\(heard)”").font(.title3) }
                        }
                        if let model = shown.model {
                            part("No phrase fits, so asks the on-device model") { Text(model.forPhotograph) }
                        }
                        if let took = shown.took {
                            part("Reads a choice out of it, says it back and asks") { Text(took) }
                        } else if shown.saw != nil {
                            part(shown.heard != nil ? "Fits none of the six, so they stay to choose from" : shown.later ? "After the question, offers" : "Then offers") {
                                ForEach(Sighting.allCases, id: \.rawValue) { sighting in
                                    VStack(alignment: .leading, spacing: 1) {
                                        Text(sighting.word).font(.body.weight(shown.saw == sighting ? .bold : .regular))
                                        Text(sighting.gloss).font(.caption).foregroundStyle(.secondary)
                                    }
                                }
                            }
                        }
                    }
                    if let kept = shown.kept, let saw = shown.saw, let app = shown.apps.first {
                        if kept.note == nil { part("Then asks") { Text(Said.noteQuestion) } }
                        if shown.heard != nil, kept.note != nil { part("Keeps the sentence as the note, and does not ask for one") { EmptyView() } }
                        part("Then says") { Text(Said.kept(app, saw, noted: kept.note != nil)) }
                        part("And shows") {
                            KeptCard(name: app.name, saw: saw, note: kept.note)
                                .background(.quaternary, in: .rect(cornerRadius: 14))
                        }
                        part("The step's result, for a shortcut") { Text(shown.report ?? "").font(.footnote.monospaced()) }
                    }
                } else {
                    ProgressView()
                }
            }
            .frame(maxWidth: 560, alignment: .leading)
            .padding(24)
            .frame(maxWidth: .infinity)
        }
        .task { shown = await Self.run(asked) }
    }

    private func part(_ title: String, @ViewBuilder _ content: () -> some View) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            Text(title.uppercased()).font(.caption.weight(.semibold)).foregroundStyle(.secondary)
            content()
        }
    }

    /// Runs what the action runs. `asked` is `app=<name or App Store ID>` and, for a report, `&saw=<id>`.
    /// `&then=1` shows only what follows the question. `&said=<a sentence>` is what a person says to
    /// the question instead of choosing; `saw` is then what they choose if the sentence fits none.
    private static func run(_ asked: String) async -> Shown {
        var parts: [String: String] = [:]
        for pair in asked.split(separator: "&") {
            let sides = pair.split(separator: "=", maxSplits: 1)
            if sides.count == 2 { parts[String(sides[0])] = String(sides[1]) }
        }
        var shown = Shown(said: (parts["app"] ?? "").replacingOccurrences(of: "_", with: " "))
        shown.later = parts["then"] == "1"
        if parts["named"] == "1" {
            shown.named = await AppLookup.shared.suggested()
            return shown
        }
        shown.apps = await AppLookup.shared.apps(saidAs: shown.said)
        guard shown.apps.count == 1, let app = shown.apps.first else { return shown }
        if await AppLookup.shared.takeUnsure(app.id) { shown.confirm = Said.confirm(app) }
        let answer = await AppLookup.shared.answer(for: app)
        shown.answer = answer
        shown.says = Said.checked(answer, app)
        shown.hint = Said.keepHint(answer, app)
        var saw = parts["saw"].flatMap(Sighting.init(rawValue:))
        var note = parts["note"]?.replacingOccurrences(of: "_", with: " ")
        if let sentence = parts["said"]?.replacingOccurrences(of: "_", with: " ") {
            await Heard.shared.listen()
            let left = await Heard.shared.choices(saidAs: sentence)
            let heard = await Heard.shared.take()
            shown.heard = sentence
            shown.model = await Heard.shared.modelReading()
            if left.count == 1, let pick = left.first?.saw {
                saw = pick
                if heard?.pick == pick { shown.took = Said.took(pick) }
            }
            if note == nil { note = heard?.note }
        }
        if let saw {
            let kept = await SeenStore.shared.add(appId: app.id, name: app.name, developer: app.developer, saw: saw.rawValue, note: note)
            shown.saw = saw
            shown.kept = kept
            shown.says = Said.question(answer)
            shown.hint = nil
            shown.report = await Core.shared.report(kept)
        }
        return shown
    }
}
