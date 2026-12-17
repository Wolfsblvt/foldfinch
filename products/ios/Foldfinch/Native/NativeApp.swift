import SwiftUI

/// The app's screens as system views.
///
/// The four places are the system's own tab view, each with the system's navigation and toolbars. On an
/// iPhone Duo the system then puts those bars where the direction drew them: in the column beside the
/// display when it is folded or open and held wide, and along the top and bottom when it is held upright.
/// Nothing here places a bar by hand.
///
/// A build shows it; the page stays beside it for photographs until it leaves the app. See `Switches.nativeInterface`.
struct NativeApp: View {
    @State private var model = Directories()
    @Environment(\.scenePhase) private var phase

    var body: some View {
        TabView(selection: $model.place) {
            Tab("Look Up", systemImage: "magnifyingglass", value: Directories.Place.lookup) {
                LookUp()
            }
            Tab("Library", systemImage: "books.vertical", value: Directories.Place.library) {
                Library()
            }
            Tab("Communities", systemImage: "person.2", value: Directories.Place.communities) {
                Communities()
            }
            Tab("Settings", systemImage: "gearshape", value: Directories.Place.settings) {
                SettingsPlace()
            }
        }
        .tint(Look.tint)
        // The sheets the Library and an answer open: "Which app?", "What do you see?", a note, and "Your report".
        .sheet(item: $model.sheet) { SheetFor(sheet: $0) }
        .environment(model)
        .environment(\.drawingsInColour, model.inColour)
        .overlay(alignment: .bottom) { JustDone(text: model.said) }
        // Leaving the app while it asks: what it looks up meanwhile is said when the person is back.
        .onChange(of: phase) { _, now in
            if now == .background { model.inApp(false) } else if now == .active { model.inApp(true) }
        }
        .task {
            await model.open()
            // A photograph names the screen it wants.
            if !Launch.scene.isEmpty { await model.show(scene: Launch.scene) }
        }
    }
}

/// What was just done, said for a moment at the foot of the screen.
private struct JustDone: View {
    let text: String?
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        ZStack {
            if let text {
                Text(verbatim: text)
                    .font(.footnote.weight(.semibold))
                    .foregroundStyle(Look.ink)
                    .padding(.horizontal, 16)
                    .padding(.vertical, 10)
                    .background(.regularMaterial, in: .capsule)
                    .transition(.opacity.combined(with: .move(edge: .bottom)))
            }
        }
        .padding(.bottom, 72)
        .animation(reduceMotion ? nil : .easeOut(duration: 0.26), value: text)
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }
}

/// Look Up: every app the directories list, the search over them, and the answer for the one chosen.
struct LookUp: View {
    @Environment(Directories.self) private var model

    var body: some View {
        TwoPanes { LookUpList() } detail: { detail }
    }

    @ViewBuilder
    private var detail: some View {
        switch model.picked {
        case .app(let id):
            AnswerScreen(id: id).id(id)
        case .legend, .shots, nil:
            LegendScreen()
        }
    }
}

/// The list of Look Up.
private struct LookUpList: View {
    @Environment(Directories.self) private var model
    @Environment(\.sideBySide) private var sideBySide

    /// What the list was last asked to find.
    private struct Asked: Equatable {
        let query: String
        let filter: String?
    }

    var body: some View {
        @Bindable var model = model
        List(selection: $model.picked) {
            Section {
                if let link = model.found?.link {
                    HStack(spacing: 12) {
                        AppTile(letter: link.letter, id: link.id)
                        VStack(alignment: .leading, spacing: 3) {
                            Text(verbatim: link.name).font(.callout.weight(.semibold)).foregroundStyle(Look.ink)
                            Text(verbatim: link.sub).font(.footnote).foregroundStyle(Look.inkSoft)
                        }
                        Spacer(minLength: 0)
                        Image(systemName: "chevron.right").font(.footnote.weight(.semibold)).foregroundStyle(Look.inkFaint).accessibilityHidden(true)
                    }
                    .tag(Directories.Pick.app(link.id))
                    .listRowInsets(AppRow.insets)
                    .listRowBackground(ground(of: .app(link.id)))
                }
                ForEach(model.shown) { row in
                    AppRow(row: row, word: model.word(for: row.kind), spoken: model.words?.spoken(row.kind, tested: row.tested) ?? "")
                        .tag(Directories.Pick.app(row.id))
                        .listRowInsets(AppRow.insets)
                        // The line between two rows starts where the tiles do.
                        .alignmentGuide(.listRowSeparatorLeading) { _ in 0 }
                        .listRowBackground(ground(of: .app(row.id)))
                }
                if let empty = model.found?.empty {
                    VStack(alignment: .leading, spacing: 4) {
                        Text(verbatim: empty.line).font(.footnote).foregroundStyle(Look.inkSoft)
                        if let all = empty.all {
                            Button(all) { model.filter = nil }.buttonStyle(PlainAction())
                        }
                    }
                    .listRowBackground(Color.clear)
                    .listRowInsets(EdgeInsets(top: 0, leading: 4, bottom: 0, trailing: 4))
                }
            } header: {
                top
            }
        }
        .placeList(sideBySide: sideBySide)
        .navigationTitle("Look Up")
        // The place is named at the head of the list, where the direction names it, so the bar above it stays away.
        .toolbar(.hidden, for: .navigationBar)
        .task(id: Asked(query: model.query, filter: model.filter)) { await model.search() }
        // First use ends with the first thing the person picks.
        .onChange(of: model.picked) { _, picked in
            if picked != nil { model.endIntro() }
        }
    }

    /// A row is marked as chosen only where what it opened is on show beside it.
    private func ground(of pick: Directories.Pick) -> some View {
        Look.surface.overlay(sideBySide && model.picked == pick ? Look.tintSoft : Color.clear)
    }

    /// What stands above the rows and scrolls away with them: the name of the place, the search, how much
    /// there is, and the answers to narrow to. It is the head of the list, so the card of rows does not clip it.
    private var top: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text("Look Up")
                .padding(.top, 14)
                .font(.largeTitle.weight(.bold))
                .foregroundStyle(Look.ink)
                .accessibilityAddTraits(.isHeader)
            Text("How apps run on iPhone Duo.")
                .font(.footnote)
                .foregroundStyle(Look.inkSoft)
                .padding(.top, 2)
                .padding(.bottom, 16)
            VStack(alignment: .leading, spacing: 13) {
                field
                if model.intro, let ways = model.ways {
                    WaysIn(ways: ways.ways)
                }
                if let summary = model.summary {
                    above(summary)
                }
            }
            if let title = model.found?.title {
                SectionTitle(title).padding(.top, 28).padding(.leading, 4)
            }
        }
        .textCase(nil)
        .listRowInsets(EdgeInsets(top: 0, leading: 0, bottom: 10, trailing: 0))
    }

    private var field: some View {
        @Bindable var model = model
        return HStack(spacing: 8) {
            Image(systemName: "magnifyingglass").font(.body).foregroundStyle(Look.inkFaint).accessibilityHidden(true)
            TextField("App name or App Store link", text: $model.query)
                .font(.body)
                .foregroundStyle(Look.ink)
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                .submitLabel(.search)
            if !model.query.isEmpty {
                Button { model.query = "" } label: {
                    Image(systemName: "xmark.circle.fill").foregroundStyle(Look.inkFaint)
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Clear search")
            }
        }
        .padding(.horizontal, 14)
        .frame(minHeight: 46)
        .background(Look.surface, in: .capsule)
    }

    /// How much there is and how little of it is tested, or that nothing is read yet, and the answers to narrow to.
    @ViewBuilder
    private func above(_ summary: Core.Summary) -> some View {
        if let loading = summary.loading {
            HStack(spacing: 10) {
                ProgressView()
                Text(verbatim: loading).font(.subheadline).foregroundStyle(Look.ink)
            }
            .padding(14)
            .card(radius: 18)
        } else if let failed = summary.failed {
            VStack(alignment: .leading, spacing: 10) {
                Text("\(Text(verbatim: failed.strong).fontWeight(.bold))\(Text(verbatim: failed.rest))")
                    .font(.subheadline)
                    .foregroundStyle(Look.ink)
                Button(failed.again) { Task { await model.retry() } }.buttonStyle(SoftAction())
            }
            .padding(14)
            .card(radius: 18)
        } else if let truth = summary.truth {
            Button { model.picked = .legend } label: {
                VStack(alignment: .leading, spacing: 3) {
                    Text("\(Text(verbatim: truth.apps).fontWeight(.bold))\(Text(verbatim: truth.from))\(Text(verbatim: truth.tested).fontWeight(.bold))")
                        .font(.subheadline)
                        .foregroundStyle(Look.ink)
                    Text(verbatim: truth.rest).font(.caption).foregroundStyle(Look.inkFaint)
                    if let still = truth.still {
                        Text(verbatim: still).font(.caption).foregroundStyle(Look.inkFaint)
                    }
                }
                .multilineTextAlignment(.leading)
                .padding(.horizontal, 14)
                .padding(.vertical, 13)
                .card(radius: 18)
            }
            .buttonStyle(.plain)
        }
        if !summary.filters.isEmpty {
            ScrollView(.horizontal) {
                HStack(spacing: 8) {
                    ForEach(summary.filters, id: \.label) { filter in
                        chip(filter)
                    }
                }
            }
            .scrollIndicators(.hidden)
            .accessibilityLabel("Narrow by answer")
        }
    }

    private func chip(_ filter: Core.Summary.Filter) -> some View {
        FilterChip(id: filter.id, label: filter.label, count: filter.count, on: model.filter == filter.id) { model.filter = filter.id }
    }
}

/// One listed app in a list: its tile, its name, and the word for its answer with the drawing.
struct AppRow: View {
    let row: Core.Row
    let word: String
    /// What the row says to someone who cannot see the drawing.
    let spoken: String

    /// The room a row keeps inside its card.
    static let insets = EdgeInsets(top: 12, leading: 14, bottom: 12, trailing: 14)

    var body: some View {
        HStack(spacing: 12) {
            AppTile(letter: row.letter, id: row.id)
            VStack(alignment: .leading, spacing: 3) {
                Text(verbatim: row.name).font(.callout.weight(.semibold)).foregroundStyle(Look.ink)
                AnswerChip(kind: row.kind, tested: row.tested, word: word, sub: row.sub)
            }
            Spacer(minLength: 0)
            Image(systemName: "chevron.right").font(.footnote.weight(.semibold)).foregroundStyle(Look.inkFaint).accessibilityHidden(true)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(verbatim: "\(row.name), \(spoken)\(row.sub.isEmpty ? "" : ", \(row.sub)")"))
        .accessibilityAddTraits(.isButton)
    }
}

/// First use: the ways in, one card. Pasting a link is said, not offered: the search field above does it.
private struct WaysIn: View {
    @Environment(Directories.self) private var model
    let ways: [Core.FirstUse.Way]

    private static let symbols = ["paste": "doc.on.clipboard", "shots": "photo.on.rectangle", "share": "square.and.arrow.up",
        "siri": "mic", "safari": "safari"]

    var body: some View {
        VStack(spacing: 0) {
            ForEach(Array(ways.enumerated()), id: \.element.id) { index, way in
                if index > 0 { Divider().overlay(Look.hairline).padding(.leading, 50) }
                if let action = way.action {
                    Button { model.take(way: action) } label: { row(way, opens: true) }
                        .buttonStyle(.plain)
                } else {
                    row(way, opens: false)
                }
            }
        }
        .card(radius: 18)
    }

    private func row(_ way: Core.FirstUse.Way, opens: Bool) -> some View {
        HStack(spacing: 12) {
            Image(systemName: Self.symbols[way.id] ?? "circle")
                .font(.body)
                .foregroundStyle(Look.tint)
                .frame(width: 24)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 2) {
                Text(verbatim: way.title).font(.callout.weight(.semibold)).foregroundStyle(Look.ink)
                Text(verbatim: way.line).font(.footnote).foregroundStyle(Look.inkSoft)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            if opens {
                Image(systemName: "chevron.right").font(.footnote.weight(.semibold)).foregroundStyle(Look.inkFaint)
                    .accessibilityHidden(true)
            }
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 11)
        .contentShape(.rect)
        .accessibilityElement(children: .combine)
    }
}
