import SwiftUI

/// The sources' answer as an action shows it: the reading, then each provider with what it says.
/// Nothing is merged, and a provider's words are text.
struct AnswerCard: View {
    let answer: Core.Answer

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
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 18) {
                if let shown {
                    if !shown.later {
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
                            part("Says") { Text(shown.saw == nil && shown.kept == nil ? answer.spoken : Said.question(answer)) }
                            part("Shows") { AnswerCard(answer: answer).background(.quaternary, in: .rect(cornerRadius: 14)) }
                        }
                        if shown.saw != nil {
                            part(shown.later ? "After the question, offers" : "Then offers") {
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
                        part("Then says") { Text(Said.kept(app, saw)) }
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
    /// `&then=1` shows only what follows the question.
    private static func run(_ asked: String) async -> Shown {
        var parts: [String: String] = [:]
        for pair in asked.split(separator: "&") {
            let sides = pair.split(separator: "=", maxSplits: 1)
            if sides.count == 2 { parts[String(sides[0])] = String(sides[1]) }
        }
        var shown = Shown(said: (parts["app"] ?? "").replacingOccurrences(of: "_", with: " "))
        shown.later = parts["then"] == "1"
        shown.apps = await AppLookup.shared.apps(saidAs: shown.said)
        guard shown.apps.count == 1, let app = shown.apps.first else { return shown }
        if await AppLookup.shared.takeUnsure(app.id) { shown.confirm = Said.confirm(app) }
        shown.answer = await AppLookup.shared.answer(for: app)
        if let saw = parts["saw"].flatMap(Sighting.init(rawValue:)) {
            let kept = await SeenStore.shared.add(appId: app.id, name: app.name, developer: app.developer, saw: saw.rawValue, note: parts["note"]?.replacingOccurrences(of: "_", with: " "))
            shown.saw = saw
            shown.kept = kept
            shown.report = await Core.shared.report(kept)
        }
        return shown
    }
}
