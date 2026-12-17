import SwiftUI

/// Communities: every source Foldfinch reads or sends a person to, and each one's own page.
struct Communities: View {
    @Environment(Directories.self) private var model

    var body: some View {
        TwoPanes { CommunitiesList() } detail: {
            // Beside the list a source's page is always on show: before one is chosen, the first community where
            // owners report, as the direction opens it.
            let id = model.source ?? "isitduoready"
            SourceScreen(id: id).id(id)
        }
    }
}

/// A source's tile: its letter on a colour of its own, as an app's tile is drawn.
struct SourceTile: View {
    let letter: String
    let name: String
    var side: CGFloat = 44

    var body: some View {
        // The colour comes from the name's length, as the page picks it, so a source keeps its colour everywhere.
        AppTile(letter: letter, id: name.count * 47, side: side, isApp: false)
    }
}

/// The list of Communities.
private struct CommunitiesList: View {
    @Environment(Directories.self) private var model
    @Environment(\.sideBySide) private var sideBySide
    @State private var sources: Core.Sources?

    var body: some View {
        @Bindable var model = model
        List(selection: $model.source) {
            if let sources {
                Section {
                    EmptyView()
                } header: {
                    VStack(alignment: .leading, spacing: 0) {
                        Text(verbatim: sources.title)
                            .padding(.top, 14)
                            .font(.largeTitle.weight(.bold))
                            .foregroundStyle(Look.ink)
                            .accessibilityAddTraits(.isHeader)
                        Text(verbatim: sources.lead)
                            .font(.footnote)
                            .foregroundStyle(Look.inkSoft)
                            .padding(.top, 4)
                    }
                    .textCase(nil)
                    .listRowInsets(EdgeInsets(top: 0, leading: 0, bottom: 0, trailing: 0))
                }
                ForEach(sources.groups, id: \.title) { group in
                    Section {
                        ForEach(group.sources) { source in
                            HStack(spacing: 12) {
                                SourceTile(letter: source.letter, name: source.name)
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(verbatim: source.name).font(.callout.weight(.semibold)).foregroundStyle(Look.ink)
                                    Text(verbatim: source.host).font(.footnote).foregroundStyle(Look.inkSoft)
                                    Text(verbatim: source.collects).font(.footnote).foregroundStyle(Look.inkSoft)
                                }
                                Spacer(minLength: 0)
                                Image(systemName: "chevron.right").font(.footnote.weight(.semibold)).foregroundStyle(Look.inkFaint).accessibilityHidden(true)
                            }
                            .accessibilityElement(children: .combine)
                            .tag(source.id)
                            .listRowInsets(AppRow.insets)
                            .alignmentGuide(.listRowSeparatorLeading) { _ in 0 }
                            .listRowBackground(Look.surface.overlay(sideBySide && model.source == source.id ? Look.tintSoft : Color.clear))
                        }
                    } header: {
                        SectionTitle(group.title).padding(.top, 10).padding(.leading, 4).textCase(nil)
                    }
                }
                SiteSection(site: sources.site)
            }
        }
        .placeList(sideBySide: sideBySide)
        .navigationTitle("Communities")
        // The place is named at the head of the list, where the direction names it, so the bar above it stays away.
        .toolbar(.hidden, for: .navigationBar)
        .task { sources = await model.sources() }
    }
}

/// Where a person's reports go by default: asking each time, or one community where owners report.
struct SiteSection: View {
    @Environment(Directories.self) private var model
    let site: Core.Sources.Site

    var body: some View {
        Section {
            ForEach(site.choices, id: \.name) { choice in
                let chosen = model.defaultSite == choice.id
                Button {
                    model.makeDefault(choice.id)
                } label: {
                    HStack(spacing: 12) {
                        Image(systemName: chosen ? "largecircle.fill.circle" : "circle")
                            .font(.title3)
                            .foregroundStyle(chosen ? Look.tint : Look.inkFaint)
                            .accessibilityHidden(true)
                        VStack(alignment: .leading, spacing: 2) {
                            Text(verbatim: choice.name).font(.callout.weight(.semibold)).foregroundStyle(Look.ink)
                            Text(verbatim: choice.sub).font(.footnote).foregroundStyle(Look.inkSoft)
                        }
                        Spacer(minLength: 0)
                    }
                    .contentShape(.rect)
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(chosen ? [.isSelected] : [])
                .listRowInsets(AppRow.insets)
                .listRowBackground(Look.surface)
            }
        } header: {
            SectionTitle(site.title).padding(.top, 10).padding(.leading, 4).textCase(nil)
        } footer: {
            Text(verbatim: site.foot).font(.caption).foregroundStyle(Look.inkSoft).padding(.horizontal, 4)
        }
    }
}

/// One source's own page: what it collects, what is read from it, how its words are shown here, and how to
/// report there.
struct SourceScreen: View {
    @Environment(Directories.self) private var model
    @Environment(\.openURL) private var openURL
    let id: String
    @State private var page: Core.Source?

    var body: some View {
        ScrollView {
            if let page {
                VStack(alignment: .leading, spacing: 0) {
                    HStack(spacing: 14) {
                        SourceTile(letter: page.letter, name: page.name, side: 64)
                        VStack(alignment: .leading, spacing: 2) {
                            Text(verbatim: page.name).font(.title2.weight(.bold)).foregroundStyle(Look.ink).accessibilityAddTraits(.isHeader)
                            Text(verbatim: page.host).font(.footnote).foregroundStyle(Look.inkSoft)
                            Text(verbatim: page.kind).font(.caption).foregroundStyle(Look.inkFaint)
                        }
                    }
                    Text(verbatim: page.collects)
                        .font(.subheadline)
                        .foregroundStyle(Look.ink)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .padding(14)
                        .card()
                        .padding(.top, 16)
                    facts(page.facts).padding(.top, 12)

                    if let words = page.words {
                        SectionTitle(words.title).padding(.top, 22).padding(.bottom, 8).padding(.horizontal, 4)
                        VStack(spacing: 0) {
                            ForEach(Array(words.rows.enumerated()), id: \.offset) { index, row in
                                if index > 0 { Divider().overlay(Look.hairline).padding(.leading, 14) }
                                HStack(spacing: 12) {
                                    Text(verbatim: row.theirs)
                                        .font(.footnote.monospaced())
                                        .foregroundStyle(Look.ink)
                                        .padding(.horizontal, 6)
                                        .padding(.vertical, 2)
                                        .background(Look.surfaceRaised, in: .rect(cornerRadius: 6))
                                    Text(verbatim: row.ours).font(.subheadline).foregroundStyle(Look.ink)
                                    Spacer(minLength: 0)
                                }
                                .padding(.horizontal, 14)
                                .padding(.vertical, 11)
                                .accessibilityElement(children: .combine)
                            }
                        }
                        .card()
                        Text(verbatim: words.foot).font(.caption).foregroundStyle(Look.inkSoft).padding(.top, 8).padding(.horizontal, 4)
                    }

                    SectionTitle(page.reporting.title).padding(.top, 22).padding(.bottom, 8).padding(.horizontal, 4)
                    facts(page.reporting.facts)
                    HStack(spacing: 10) {
                        ForEach(page.reporting.links, id: \.url) { link in
                            if link.primary == true {
                                Button { openURL.web(link.url) } label: { LeavingLabel(link.title) }.buttonStyle(MainAction())
                            } else {
                                Button { openURL.web(link.url) } label: { LeavingLabel(link.title) }.buttonStyle(SoftAction())
                            }
                        }
                    }
                    .padding(.top, 14)

                    if let site = page.site {
                        SectionTitle(site.title).padding(.top, 22).padding(.bottom, 8).padding(.horizontal, 4)
                        Toggle(isOn: Binding(get: { model.defaultSite == page.id }, set: { model.makeDefault($0 ? page.id : nil) })) {
                            Text(verbatim: site.toggle).font(.callout).foregroundStyle(Look.ink)
                        }
                        .tint(Look.tint)
                        .padding(.horizontal, 14)
                        .padding(.vertical, 10)
                        .card()
                    }
                }
                .padding(.top, 4)
                .padding(.bottom, 40)
            }
        }
        .sideRoom()
        .background(Look.ground)
        .navigationTitle(page?.name ?? "")
        .navigationBarTitleDisplayMode(.inline)
        .task(id: model.read) { page = await model.source(id) }
    }

    /// Facts in one card, each a title and what there is to say under it, with a link where one belongs.
    private func facts(_ facts: [Core.Source.Fact]) -> some View {
        VStack(spacing: 0) {
            ForEach(Array(facts.enumerated()), id: \.offset) { index, fact in
                if index > 0 { Divider().overlay(Look.hairline).padding(.leading, 14) }
                VStack(alignment: .leading, spacing: 3) {
                    Text(verbatim: fact.title).font(.callout.weight(.semibold)).foregroundStyle(Look.ink)
                    ForEach(fact.lines.filter { !$0.isEmpty }, id: \.self) { line in
                        Text(verbatim: line).font(.footnote).foregroundStyle(Look.inkSoft)
                    }
                    if let link = fact.link {
                        Button { openURL.web(link.url) } label: { LeavingLabel(link.title) }.buttonStyle(PlainAction())
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.horizontal, 14)
                .padding(.vertical, 11)
            }
        }
        .card()
    }
}
