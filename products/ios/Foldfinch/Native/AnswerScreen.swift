import SwiftUI
import UIKit

/// One app's answer: the reading with its picture, where owners report, and one row per source.
///
/// Every word on it comes from the core. A source's own words are shown as text, and only web links
/// leave for the browser.
struct AnswerScreen: View {
    let id: Int

    @Environment(Directories.self) private var model
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var answer: Core.Screen?

    var body: some View {
        @Bindable var model = model
        ScrollView {
            if let answer {
                VStack(alignment: .leading, spacing: 12) {
                    head(answer)
                    ReadingCard(eyebrow: answer.eyebrow, reading: answer.reading, spoken: model.words?.spoken(answer.reading.kind, tested: answer.reading.tested) ?? "") {
                        Task { await model.retry() }
                    }
                    OwnersCard(owners: answer.owners) { model.reporting = Directories.Ask(id: id, focus: "tried") }
                    SectionTitle(answer.sourcesTitle).padding(.top, 14).padding(.horizontal, 4)
                    SourcesCard(sources: answer.sources, act: act)
                    SharedSources(shared: answer.shared)
                    // The person's own comes after every source and under its own title, so it is never read as one of them.
                    SeenBlock(id: id)
                    VStack(alignment: .leading, spacing: 4) {
                        ForEach(answer.credits, id: \.self) { credit in
                            Text(verbatim: credit).font(.caption).foregroundStyle(Look.inkFaint)
                        }
                        Button(answer.legend) { model.picked = .legend }.buttonStyle(PlainAction())
                    }
                    .padding(.top, 10)
                    .padding(.horizontal, 4)
                }
                .padding(.top, 8)
                .padding(.bottom, 40)
            }
        }
        .sideRoom()
        .background(Look.ground)
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            ToolbarItemGroup(placement: .primaryAction) {
                Button { model.toggleSaved(id) } label: {
                    Label(model.isSaved(id) ? "Remove from library" : "Add to library", systemImage: model.isSaved(id) ? "books.vertical.fill" : "books.vertical")
                }
                Button {
                    guard let answer else { return }
                    UIPasteboard.general.string = answer.storeUrl
                    model.say("App Store link copied")
                } label: {
                    Label("Copy App Store link", systemImage: "square.and.arrow.up")
                }
                Button { model.reporting = Directories.Ask(id: id, focus: "tried") } label: {
                    Label("Report", systemImage: "flag")
                }
            }
        }
        .sheet(item: $model.reporting) { ask in
            ReportSheet(ask: ask)
        }
        // Asked again whenever a file is read, so a source that arrives fills its row in.
        .task(id: model.read) { answer = await model.answer(for: id) }
    }

    private func head(_ answer: Core.Screen) -> some View {
        let badge = storeBadge(for: answer)
        return HStack(alignment: badge == nil ? .center : .top, spacing: 14) {
            AppTile(letter: answer.letter, id: answer.id, side: 60)
            VStack(alignment: .leading, spacing: 2) {
                VStack(alignment: .leading, spacing: 2) {
                    Text(verbatim: answer.name).font(.title2.weight(.bold)).foregroundStyle(Look.ink)
                    Text(verbatim: answer.sub).font(.footnote).foregroundStyle(Look.inkSoft)
                }
                .accessibilityElement(children: .combine)
                .accessibilityAddTraits(.isHeader)
                if let badge {
                    // Apple's badge, at least 40 points high with a quarter of that clear around it, opening the
                    // app's store page. It is shown wherever the app's icon is, and only then.
                    Link(destination: badge.store) {
                        BadgeView(drawing: badge.drawing).frame(height: 40)
                    }
                    .padding(.top, 10)
                    .accessibilityLabel("Download on the App Store")
                    .transition(.opacity)
                }
            }
        }
        .animation(reduceMotion ? nil : .easeOut(duration: 0.2), value: badge != nil)
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.bottom, 4)
    }

    /// Apple's badge and where it leads, while the app's icon is on show.
    private func storeBadge(for answer: Core.Screen) -> (drawing: BadgeDrawing, store: URL)? {
        guard let drawing = model.icons.badge, model.icons.image(of: answer.id, size: .detail) != nil,
            let store = URL(string: answer.storeUrl)
        else { return nil }
        return (drawing, store)
    }

    /// What a button in a source's row does: start a report of that kind, or ask the providers again.
    private func act(_ does: String) {
        if does == "retry" {
            Task { await model.retry() }
        } else {
            model.reporting = Directories.Ask(id: id, focus: does)
        }
    }
}
