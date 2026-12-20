import SwiftUI

/// The parts of an answer, as the app's own screen and the Share Sheet's lookup both show them: the reading
/// with its picture, where owners report, one row per source, and where a report can go.
///
/// They draw what the core gives and hand back what was tapped. A link leaves through `openURL`, so whatever
/// shows them decides how a link is taken out.

/// The combined reading: the Duo unfolded with the app on it, the word for it, and what it rests on.
struct ReadingCard: View {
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
                RowLine().padding(.top, 14)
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

/// Where owners post how an app runs, and the way to a report.
struct OwnersCard: View {
    let owners: Core.Screen.Owners
    let report: () -> Void

    @Environment(\.openURL) private var openURL

    var body: some View {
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
            Button(action: report) {
                Label(owners.action, systemImage: "flag")
            }
            .buttonStyle(MainAction())
        }
        .padding(16)
        .card(radius: 26)
    }
}

/// One row per source, each with its evidence folded away under it.
struct SourcesCard: View {
    let sources: [Core.Screen.Source]
    /// What a button in a row does: `tried`, `wrong` or `missing` for a report, `retry` to ask the providers again.
    let act: (String) -> Void

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    /// Which sources have their evidence open, by provider id.
    @State private var open: Set<String> = []

    var body: some View {
        VStack(spacing: 0) {
            ForEach(Array(sources.enumerated()), id: \.element.provider) { index, source in
                if index > 0 { RowLine(from: 14) }
                SourceRow(source: source, isOpen: open.contains(source.provider), toggle: { toggle(source.provider) }, act: act)
            }
        }
        .card()
    }

    private func toggle(_ provider: String) {
        // With Reduce Motion the evidence opens at once.
        withAnimation(reduceMotion ? nil : .snappy(duration: 0.26)) {
            if open.contains(provider) { open.remove(provider) } else { open.insert(provider) }
        }
    }
}

/// What two sources have in common, where they point at the same page.
struct SharedSources: View {
    let shared: [Core.Screen.Shared]

    var body: some View {
        ForEach(Array(shared.enumerated()), id: \.offset) { _, shared in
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

/// Where a report about one app can go: a card per kind of report, with a row per community.
struct ReportRoutes: View {
    let routes: Core.Routes
    /// What the cards are drawn in: a surface on the ground, or a raised one inside another card.
    var surface = Look.surface
    /// Opens a community's form. It gets the form's address, and the App Store link to paste into it.
    let open: (_ form: String, _ copies: String) -> Void
    /// Keeps a community as the default, where there is a default to keep.
    var makeDefault: (String) -> Void = { _ in }

    @Environment(\.openURL) private var openURL

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            ForEach(routes.groups, id: \.intent) { group in
                SectionTitle(group.title).padding(.top, 16).padding(.bottom, 8).padding(.horizontal, 4)
                VStack(spacing: 0) {
                    ForEach(Array(group.routes.enumerated()), id: \.element.provider) { index, route in
                        if index > 0 { RowLine(from: 14) }
                        row(route)
                    }
                }
                .card(surface: surface)
            }
            Text(verbatim: routes.note).font(.caption).foregroundStyle(Look.inkFaint).padding(.top, 12).padding(.horizontal, 4)
        }
    }

    private func row(_ route: Core.Routes.Route) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack(spacing: 8) {
                Text(verbatim: route.name).font(.body.weight(.semibold)).foregroundStyle(Look.ink)
                if let badge = route.badge {
                    Text(verbatim: badge)
                        .font(.caption2.weight(.semibold))
                        .foregroundStyle(Look.onGold)
                        .padding(.horizontal, 8)
                        .padding(.vertical, 3)
                        .background(Look.gold, in: .capsule)
                }
            }
            Text(verbatim: route.line).font(.footnote).foregroundStyle(Look.inkSoft)
            ViewThatFits(in: .horizontal) {
                HStack(spacing: 14) { actions(route) }
                VStack(alignment: .leading, spacing: 2) { actions(route) }
            }
            .padding(.top, 6)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.horizontal, 14)
        .padding(.vertical, 13)
    }

    @ViewBuilder
    private func actions(_ route: Core.Routes.Route) -> some View {
        Button { open(route.open.url, routes.copies) } label: {
            Label(route.open.label, systemImage: "doc.on.clipboard")
        }
        .buttonStyle(SoftAction())
        if let listing = route.listing {
            Button { openURL.web(listing.url) } label: { LeavingLabel(listing.label) }.buttonStyle(PlainAction())
        }
        if let label = route.makeDefault {
            Button(label) { makeDefault(route.provider) }.buttonStyle(PlainAction())
        }
    }
}
