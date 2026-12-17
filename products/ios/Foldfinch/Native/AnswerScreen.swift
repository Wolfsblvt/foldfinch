import SwiftUI
import UIKit

/// One app's answer: the reading with its picture, where owners report, and one row per source.
///
/// Every word on it comes from the core. A source's own words are shown as text, and only web links
/// leave for the browser.
struct AnswerScreen: View {
    let id: Int

    @Environment(Directories.self) private var model
    @Environment(\.openURL) private var openURL
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var answer: Core.Screen?
    /// Which sources have their evidence open, by provider id.
    @State private var open: Set<String> = []

    var body: some View {
        @Bindable var model = model
        ScrollView {
            if let answer {
                VStack(alignment: .leading, spacing: 12) {
                    head(answer)
                    ReadingCard(eyebrow: answer.eyebrow, reading: answer.reading, spoken: model.words?.spoken(answer.reading.kind, tested: answer.reading.tested) ?? "") {
                        Task { await model.retry() }
                    }
                    owners(answer.owners)
                    SectionTitle(answer.sourcesTitle).padding(.top, 14).padding(.horizontal, 4)
                    VStack(spacing: 0) {
                        ForEach(Array(answer.sources.enumerated()), id: \.element.provider) { index, source in
                            if index > 0 { Divider().overlay(Look.hairline).padding(.leading, 14) }
                            SourceRow(source: source, isOpen: open.contains(source.provider), toggle: { toggle(source.provider) }, act: act)
                        }
                    }
                    .card()
                    ForEach(Array(answer.shared.enumerated()), id: \.offset) { _, shared in
                        HStack(alignment: .top, spacing: 10) {
                            Image(systemName: "link").foregroundStyle(Look.inkSoft).accessibilityHidden(true)
                            Text("\(Text(verbatim: shared.strong).fontWeight(.semibold))\(Text(verbatim: shared.rest))")
                                .font(.footnote)
                                .foregroundStyle(Look.ink)
                        }
                        .padding(.horizontal, 14)
                        .padding(.vertical, 11)
                        .card(radius: 16)
                    }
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

    private func owners(_ owners: Core.Screen.Owners) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            VStack(alignment: .leading, spacing: 4) {
                Text(verbatim: owners.title).font(.headline).foregroundStyle(Look.ink)
                Text(verbatim: owners.line).font(.footnote).foregroundStyle(Look.inkSoft)
            }
            HStack(alignment: .top, spacing: 8) {
                ForEach(owners.links, id: \.provider) { site in
                    Button { openURL.web(site.url) } label: {
                        VStack(alignment: .leading, spacing: 2) {
                            LeavingLabel(site.name).font(.subheadline.weight(.semibold)).foregroundStyle(Look.tint)
                            Text(verbatim: site.caption).font(.caption).foregroundStyle(Look.inkFaint)
                        }
                        .multilineTextAlignment(.leading)
                        .frame(maxWidth: .infinity, minHeight: 38, alignment: .topLeading)
                        .padding(.horizontal, 12)
                        .padding(.vertical, 10)
                        .background(Look.surfaceRaised, in: .rect(cornerRadius: 16))
                    }
                    .buttonStyle(.plain)
                }
            }
            Button { model.reporting = Directories.Ask(id: id, focus: "tried") } label: {
                Label(owners.action, systemImage: "flag")
            }
            .buttonStyle(MainAction())
        }
        .padding(16)
        .card(radius: 26)
    }

    private func toggle(_ provider: String) {
        // With Reduce Motion the evidence opens at once.
        withAnimation(reduceMotion ? nil : .snappy(duration: 0.26)) {
            if open.contains(provider) { open.remove(provider) } else { open.insert(provider) }
        }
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

/// The combined reading: the Duo unfolded with the app on it, the word for it, and what it rests on.
private struct ReadingCard: View {
    let eyebrow: String
    let reading: Core.Screen.Reading
    let spoken: String
    let again: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(verbatim: eyebrow)
                .font(.caption.weight(.semibold))
                .textCase(.uppercase)
                .kerning(0.7)
                .foregroundStyle(Look.inkFaint)

            if reading.sides.isEmpty {
                picture
                    .frame(maxWidth: 236)
                    .frame(maxWidth: .infinity)
                    .padding(.top, 14)
                    .padding(.bottom, 18)
            } else {
                // Sources that disagree: one picture each, side by side, and who says which.
                HStack(alignment: .top, spacing: 12) {
                    ForEach(Array(reading.sides.enumerated()), id: \.offset) { _, side in
                        VStack(alignment: .leading, spacing: 2) {
                            AnswerPlate(kind: side.kind, tested: side.tested).padding(.bottom, 6)
                            Text(verbatim: side.word).font(.subheadline.weight(.semibold)).foregroundStyle(Look.ink)
                            Text(verbatim: side.names).font(.caption).foregroundStyle(Look.inkFaint)
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .accessibilityElement(children: .combine)
                    }
                }
                .padding(.top, 14)
                .padding(.bottom, 16)
            }

            Text(verbatim: reading.word)
                .font(.title.weight(.heavy))
                .foregroundStyle(Look.ink)
                .accessibilityLabel(Text(verbatim: reading.state == "read" && reading.sides.isEmpty ? spoken : reading.word))
                .redacted(reason: reading.state == "checking" ? .placeholder : [])
            Text(verbatim: reading.gloss)
                .font(.subheadline)
                .foregroundStyle(Look.ink.opacity(0.86))
                .padding(.top, 5)
                .redacted(reason: reading.state == "checking" ? .placeholder : [])

            if let standing = reading.standing {
                Divider().overlay(Look.hairline).padding(.top, 14)
                HStack(alignment: .top, spacing: 10) {
                    // Filled in only when someone ran it on a device.
                    Circle()
                        .strokeBorder(standing.tested ? Look.ink : Look.inkSoft, lineWidth: 2)
                        .background(Circle().fill(standing.tested ? Look.ink : Color.clear))
                        .frame(width: 14, height: 14)
                        .padding(.top, 2)
                        .accessibilityHidden(true)
                    VStack(alignment: .leading, spacing: 2) {
                        Text("\(Text(verbatim: standing.strong).fontWeight(.semibold))\(Text(verbatim: standing.rest))")
                            .font(.subheadline)
                            .foregroundStyle(Look.ink)
                        Text(verbatim: standing.foot).font(.footnote).foregroundStyle(Look.inkSoft)
                    }
                }
                .padding(.top, 12)
            }

            ForEach(reading.notes, id: \.text) { note in
                HStack(spacing: 8) {
                    if note.busy { ProgressView().controlSize(.small) }
                    Text(verbatim: note.text).font(.footnote).foregroundStyle(Look.inkSoft)
                }
                .padding(.top, 10)
            }
            if let label = reading.again {
                Button(label, action: again).buttonStyle(SoftAction()).padding(.top, 12)
            }
        }
        .padding(.horizontal, 18)
        .padding(.top, 18)
        .padding(.bottom, 16)
        .card(radius: 26)
    }

    @ViewBuilder
    private var picture: some View {
        if reading.state == "checking" {
            RoundedRectangle(cornerRadius: 24).fill(Look.hairline).aspectRatio(284.0 / 200.0, contentMode: .fit)
        } else {
            AnswerPlate(kind: reading.kind, tested: reading.tested)
        }
    }
}

/// One source's row: what it says, what that rests on, and where a correction goes.
private struct SourceRow: View {
    let source: Core.Screen.Source
    let isOpen: Bool
    let toggle: () -> Void
    let act: (String) -> Void

    @Environment(\.openURL) private var openURL

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack(alignment: .firstTextBaseline, spacing: 10) {
                Text(verbatim: source.name).font(.subheadline.weight(.semibold)).foregroundStyle(Look.ink)
                Spacer(minLength: 0)
                Text(verbatim: source.role)
                    .font(.caption2.weight(.semibold))
                    .textCase(.uppercase)
                    .kerning(0.3)
                    .foregroundStyle(Look.inkFaint)
            }

            if let kind = source.kind, let word = source.word {
                HStack(spacing: 10) {
                    AnswerGlyph(kind: kind, tested: source.tested, width: 40)
                    VStack(alignment: .leading, spacing: 1) {
                        Text(verbatim: word).font(.body.weight(.semibold)).foregroundStyle(Look.ink)
                        if let theirs = source.theirs {
                            Text(verbatim: theirs).font(.caption).foregroundStyle(Look.inkFaint)
                        }
                    }
                }
                .padding(.top, 2)
            }
            if let quiet = source.quiet {
                HStack(spacing: 8) {
                    if source.state == "pending" { ProgressView().controlSize(.small) }
                    Text(verbatim: quiet).font(.subheadline).foregroundStyle(Look.inkSoft)
                }
            }
            if let meta = source.meta, !meta.isEmpty {
                Text(verbatim: meta).font(.footnote).foregroundStyle(Look.inkSoft)
            }
            if let summary = source.summary {
                // The provider's own explanation, as text.
                Text(verbatim: summary)
                    .font(.footnote)
                    .foregroundStyle(Look.inkSoft)
                    .padding(.leading, 10)
                    .overlay(alignment: .leading) { Rectangle().fill(Look.hairline).frame(width: 2) }
                    .padding(.top, 2)
            }
            if let title = source.evidenceTitle {
                Button(action: toggle) {
                    HStack(spacing: 4) {
                        Image(systemName: "chevron.right").imageScale(.small).rotationEffect(.degrees(isOpen ? 90 : 0)).accessibilityHidden(true)
                        Text(verbatim: title)
                    }
                }
                .buttonStyle(PlainAction())
                .accessibilityValue(isOpen ? "Open" : "Closed")
                if isOpen {
                    VStack(alignment: .leading, spacing: 8) {
                        ForEach(Array(source.evidence.enumerated()), id: \.offset) { _, item in
                            HStack(alignment: .firstTextBaseline, spacing: 10) {
                                Text(verbatim: item.kind).fontWeight(.semibold).foregroundStyle(Look.ink).frame(minWidth: 104, alignment: .leading)
                                if let url = item.url {
                                    Button { openURL.web(url) } label: { Text(verbatim: item.site).lineLimit(1) }
                                        .buttonStyle(.plain)
                                        .foregroundStyle(Look.tint)
                                } else {
                                    Text(verbatim: item.site).foregroundStyle(Look.inkFaint)
                                }
                                Spacer(minLength: 0)
                                Text(verbatim: item.date).foregroundStyle(Look.inkFaint)
                            }
                            .font(.footnote)
                        }
                    }
                    .padding(.bottom, 4)
                }
            }
            if source.link != nil || source.action != nil {
                ViewThatFits(in: .horizontal) {
                    HStack(spacing: 16) { actions }
                    VStack(alignment: .leading, spacing: 0) { actions }
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.horizontal, 14)
        .padding(.vertical, 13)
    }

    @ViewBuilder
    private var actions: some View {
        if let link = source.link {
            Button { openURL.web(link.url) } label: { LeavingLabel(link.label) }.buttonStyle(PlainAction())
        }
        if let action = source.action {
            Button(action.label) { act(action.does) }.buttonStyle(PlainAction())
        }
    }
}
