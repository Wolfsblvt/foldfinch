import SwiftUI

/// The app's screens as system views.
///
/// The four places are the system's own tab view, each with the system's navigation and toolbars. On an
/// iPhone Duo the system then puts those bars where the direction drew them: in the column beside the
/// display when it is folded or open and held wide, and along the top and bottom when it is held upright.
/// Nothing here places a bar by hand.
///
/// It is built beside the page while the screens are rebuilt one place at a time; see `Switches.nativeInterface`.
struct NativeApp: View {
    @State private var model = Directories()

    var body: some View {
        TabView(selection: $model.place) {
            Tab("Look Up", systemImage: "magnifyingglass", value: Directories.Place.lookup) {
                LookUp()
            }
            Tab("Library", systemImage: "books.vertical", value: Directories.Place.library) {
                NotYet(title: "Library")
            }
            Tab("Communities", systemImage: "person.2", value: Directories.Place.communities) {
                NotYet(title: "Communities")
            }
            Tab("Settings", systemImage: "gearshape", value: Directories.Place.settings) {
                NotYet(title: "Settings")
            }
        }
        .tint(Look.tint)
        .environment(model)
        .environment(\.drawingsInColour, model.inColour)
        .overlay(alignment: .bottom) { JustDone(text: model.said) }
        .task {
            await model.open()
            // A photograph names the screen it wants.
            if !Launch.scene.isEmpty { model.show(scene: Launch.scene) }
        }
    }
}

/// What was just done, said for a moment at the foot of the screen.
private struct JustDone: View {
    let text: String?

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
        .animation(.easeOut(duration: 0.26), value: text)
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }
}

/// Look Up: every app the directories list, the search over them, and the answer for the one chosen.
///
/// Wide enough for two panes, the list leads and the answer trails, each on its own side of the fold.
/// Narrower, the answer comes over the list and the system's Back returns to it.
struct LookUp: View {
    @Environment(Directories.self) private var model
    @Environment(\.horizontalSizeClass) private var systemClass
    /// The display as Look Up stands on it. Nothing is laid out before it is known.
    @State private var display = Display()

    /// How wide the whole display is, with the room the system keeps for its bars, and how much of that room
    /// is on the leading side.
    private struct Display: Equatable {
        var width: CGFloat = 0
        var leading: CGFloat = 0
    }

    /// From this width on there is room for the list and the answer side by side.
    private static let twoPanes: CGFloat = 700

    var body: some View {
        let wide = display.width >= Self.twoPanes
        ZStack {
            if display.width > 0 {
                if wide && systemClass == .regular {
                    // Two panes, half the display each, so the fold runs between them and nothing crosses it.
                    // The system's split view keeps its first column to about a third, so the halves are laid
                    // out here; each is still the system's own navigation, with its own bar.
                    // The fold is at the middle of the whole display, bars included, so the list ends there.
                    HStack(spacing: 0) {
                        NavigationStack { LookUpList() }
                            // Half a display is a phone's width: the list keeps a phone's margins.
                            .environment(\.horizontalSizeClass, .compact)
                            .frame(width: max(display.width / 2 - display.leading, 0))
                        NavigationStack { detail }
                    }
                    .environment(\.sideBySide, true)
                } else {
                    // One pane: the answer comes over the list, and the system's Back returns to it.
                    NavigationSplitView(columnVisibility: .constant(.all)) {
                        LookUpList()
                            .toolbar(removing: .sidebarToggle)
                    } detail: {
                        detail
                    }
                    // Unfolded and held upright the display is wide for a phone and still too narrow for two panes.
                    .environment(\.horizontalSizeClass, .compact)
                    .environment(\.sideBySide, false)
                }
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Look.ground.ignoresSafeArea())
        .onGeometryChange(for: Display.self) { proxy in
            Display(width: proxy.size.width + proxy.safeAreaInsets.leading + proxy.safeAreaInsets.trailing, leading: proxy.safeAreaInsets.leading)
        } action: { display = $0 }
    }

    @ViewBuilder
    private var detail: some View {
        switch model.picked {
        case .app(let id):
            AnswerScreen(id: id).id(id)
        case .legend, nil:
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
                            Text(verbatim: link.name).font(.callout.weight(.semibold)).foregroundStyle(Look.ink).lineLimit(1)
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
        .listStyle(.insetGrouped)
        .environment(\.defaultMinListRowHeight, 1)
        .scrollContentBackground(.hidden)
        .background(Look.ground)
        .navigationTitle("Look Up")
        // The place is named at the head of the list, where the direction names it, so the bar above it stays away.
        .toolbar(.hidden, for: .navigationBar)
        .task(id: Asked(query: model.query, filter: model.filter)) { await model.search() }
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
        let on = model.filter == filter.id
        return Button { model.filter = filter.id } label: {
            HStack(spacing: 6) {
                if filter.id == "tested" {
                    Circle().fill(on ? Look.ground : Look.ink).frame(width: 12, height: 12).padding(.horizontal, 3)
                } else if let kind = filter.id {
                    AnswerGlyph(kind: kind, tested: false, tone: on ? Look.ground : nil)
                }
                Text(verbatim: filter.label)
                Text(verbatim: filter.count).fontWeight(.regular).foregroundStyle(on ? Look.ground : Look.inkFaint).monospacedDigit()
            }
            .font(.footnote.weight(.semibold))
            .foregroundStyle(on ? Look.ground : Look.ink)
            .padding(.leading, filter.id == nil ? 14 : 9)
            .padding(.trailing, 13)
            .frame(minHeight: 40)
            .background(on ? Look.ink : Look.surface, in: .capsule)
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(on ? .isSelected : [])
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
                Text(verbatim: row.name).font(.callout.weight(.semibold)).foregroundStyle(Look.ink).lineLimit(1)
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
