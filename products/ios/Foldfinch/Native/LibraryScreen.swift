import SwiftUI

/// The Library: the apps a person has, how each runs on iPhone Duo, and what they saw themselves.
struct Library: View {
    @Environment(Directories.self) private var model

    var body: some View {
        TwoPanes { LibraryList() } detail: { detail }
    }

    @ViewBuilder
    private var detail: some View {
        switch model.picked {
        case .app(let id):
            AnswerScreen(id: id).id(id)
        case .shots:
            ShotsScreen()
        case .legend, nil:
            // An empty library has nothing to show beside it but the way to fill it.
            if model.saved.isEmpty { ShotsScreen() } else { LegendScreen() }
        }
    }
}

/// The list of the Library: its two parts, the apps the person keeps, and what they saw.
private struct LibraryList: View {
    @Environment(Directories.self) private var model
    @Environment(\.sideBySide) private var sideBySide
    @State private var page: Core.Library?

    /// What the list was last asked for.
    private struct Asked: Equatable {
        let read: Int
        let seen: Int
        let saved: [Int]
        let filter: String?
        let part: String
        /// How a lookup from screenshots stands, and whether its own screen shows.
        let lookup: String?
        let shotsShown: Bool
    }

    var body: some View {
        @Bindable var model = model
        List(selection: $model.picked) {
            if let page {
                Section {
                    EmptyView()
                } header: {
                    head(page)
                }
                if let apps = page.apps {
                    appsPart(apps)
                } else if let seen = page.seen {
                    seenPart(seen)
                }
            }
        }
        .placeList(sideBySide: sideBySide)
        .navigationTitle("Library")
        .toolbar(.hidden, for: .navigationBar)
        .task(id: Asked(read: model.read, seen: model.seenChanged, saved: model.saved, filter: model.libraryFilter, part: model.libraryPart,
                        lookup: model.lookupMark, shotsShown: model.picked == .shots)) {
            page = await model.library()
            // A filter with nothing under it any more is dropped, as the core dropped it.
            if let apps = page?.apps, model.libraryFilter != nil, apps.filter == nil { model.libraryFilter = nil }
        }
    }

    /// The name of the place, what it holds, and its two parts.
    private func head(_ page: Core.Library) -> some View {
        @Bindable var model = model
        return VStack(alignment: .leading, spacing: 0) {
            Text(verbatim: page.title)
                .padding(.top, 14)
                .font(.largeTitle.weight(.bold))
                .foregroundStyle(Look.ink)
                .accessibilityAddTraits(.isHeader)
            Text(verbatim: page.lead)
                .font(.footnote)
                .foregroundStyle(Look.inkSoft)
                .padding(.top, 2)
            Picker("Show", selection: $model.libraryPart) {
                ForEach(page.parts, id: \.id) { part in
                    Text(verbatim: part.label).tag(part.id)
                }
            }
            .pickerStyle(.segmented)
            .fixedSize()
            .padding(.top, 14)
        }
        .textCase(nil)
        .listRowInsets(EdgeInsets(top: 0, leading: 0, bottom: 0, trailing: 0))
    }

    // MARK: The apps

    @ViewBuilder
    private func appsPart(_ apps: Core.Library.Apps) -> some View {
        Section {
            EmptyView()
        } header: {
            VStack(alignment: .leading, spacing: 12) {
                if let empty = apps.empty {
                    if let going = apps.going { goingRow(going) }
                    VStack(spacing: 6) {
                        Image(systemName: "books.vertical").font(.title).foregroundStyle(Look.inkFaint).accessibilityHidden(true)
                        Text(verbatim: empty.title).font(.headline).foregroundStyle(Look.ink)
                        Text(verbatim: empty.line).font(.footnote).foregroundStyle(Look.inkSoft).multilineTextAlignment(.center)
                    }
                    .frame(maxWidth: .infinity)
                    .padding(.top, 28)
                    adding(apps.add, main: !sideBySide)
                        .frame(maxWidth: .infinity)
                    Text(verbatim: empty.kept).font(.caption).foregroundStyle(Look.inkFaint).frame(maxWidth: .infinity)
                } else {
                    if let truth = apps.truth {
                        VStack(alignment: .leading, spacing: 3) {
                            Text("\(Text(verbatim: truth.count).fontWeight(.bold)). \(Text(verbatim: truth.tested).fontWeight(.bold))")
                                .font(.subheadline)
                                .foregroundStyle(Look.ink)
                            Text(verbatim: truth.line).font(.caption).foregroundStyle(Look.inkFaint)
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .padding(.horizontal, 14)
                        .padding(.vertical, 13)
                        .card(radius: 18)
                    }
                    if let going = apps.going { goingRow(going) }
                    adding(apps.add, main: false)
                    if let open = apps.open {
                        Button { model.libraryFilter = "nothing" } label: {
                            HStack(spacing: 12) {
                                Image(systemName: "eye").font(.title3).foregroundStyle(Look.tint).accessibilityHidden(true)
                                VStack(alignment: .leading, spacing: 3) {
                                    Text(verbatim: open.title).font(.subheadline.weight(.semibold)).foregroundStyle(Look.ink)
                                    Text(verbatim: open.line).font(.footnote).foregroundStyle(Look.inkSoft)
                                }
                                .multilineTextAlignment(.leading)
                                Spacer(minLength: 0)
                                Image(systemName: "chevron.right").font(.footnote.weight(.semibold)).foregroundStyle(Look.inkFaint).accessibilityHidden(true)
                            }
                            .padding(14)
                            .card(radius: 18)
                        }
                        .buttonStyle(.plain)
                    }
                    if !apps.filters.isEmpty {
                        ScrollView(.horizontal) {
                            HStack(spacing: 8) {
                                ForEach(apps.filters, id: \.label) { filter in
                                    FilterChip(id: filter.id, label: filter.label, count: filter.count, on: model.libraryFilter == filter.id) {
                                        model.libraryFilter = filter.id
                                    }
                                }
                            }
                        }
                        .scrollIndicators(.hidden)
                        .accessibilityLabel("Narrow by answer")
                    }
                }
            }
            .textCase(nil)
            .listRowInsets(EdgeInsets(top: 14, leading: 0, bottom: 0, trailing: 0))
        }
        ForEach(Array(apps.sections.enumerated()), id: \.element.title) { index, section in
            Section {
                ForEach(section.rows) { row in
                    MyAppRow(row: row, word: model.word(for: row.kind), spoken: model.words?.spoken(row.kind, tested: row.tested) ?? "")
                        .tag(Directories.Pick.app(row.id))
                        .listRowInsets(AppRow.insets)
                        .alignmentGuide(.listRowSeparatorLeading) { _ in 0 }
                        .listRowBackground(ground(of: .app(row.id)))
                }
            } header: {
                VStack(alignment: .leading, spacing: 8) {
                    SectionTitle(section.title)
                    if index == 0, let nothing = apps.nothing {
                        Text(verbatim: nothing).font(.footnote).foregroundStyle(Look.inkSoft).textCase(nil)
                    }
                }
                .padding(.top, 14)
                .padding(.leading, 4)
                .listRowInsets(EdgeInsets(top: 0, leading: 0, bottom: 8, trailing: 0))
            }
        }
    }

    /// The two ways to add apps. With nothing kept and nothing beside the list, adding from screenshots is the one main action.
    /// Both ways to add, side by side, each on one line; one above the other where that does not fit,
    /// as at larger text sizes.
    private func adding(_ add: Core.Library.Add, main: Bool) -> some View {
        ViewThatFits(in: .horizontal) {
            HStack(spacing: 10) {
                fromScreenshots(add, main: main).fixedSize()
                byName(add).fixedSize()
            }
            VStack(spacing: 8) {
                fromScreenshots(add, main: main)
                byName(add)
            }
        }
    }

    @ViewBuilder
    private func fromScreenshots(_ add: Core.Library.Add, main: Bool) -> some View {
        if main {
            Button { model.openShots() } label: { Label(add.shots, systemImage: "photo.on.rectangle") }
                .buttonStyle(MainAction())
        } else {
            Button { model.openShots() } label: { Label(add.shots, systemImage: "photo.on.rectangle") }
                .buttonStyle(SoftAction())
        }
    }

    /// A lookup from screenshots still going, or waiting to be added: one tap back to it.
    private func goingRow(_ going: Core.Library.Going) -> some View {
        Button { model.openShots() } label: {
            HStack(spacing: 12) {
                Image(systemName: "photo.on.rectangle").font(.title3).foregroundStyle(Look.tint).accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 3) {
                    Text(verbatim: going.title).font(.subheadline.weight(.semibold)).foregroundStyle(Look.ink)
                    Text(verbatim: going.line).font(.footnote).monospacedDigit().foregroundStyle(Look.inkSoft)
                }
                .multilineTextAlignment(.leading)
                Spacer(minLength: 0)
                Image(systemName: "chevron.right").font(.footnote.weight(.semibold)).foregroundStyle(Look.inkFaint).accessibilityHidden(true)
            }
            .padding(14)
            .card(radius: 18)
        }
        .buttonStyle(.plain)
    }

    private func byName(_ add: Core.Library.Add) -> some View {
        Button(add.byName) { model.sheet = .pick(forLibrary: true) }
            .buttonStyle(PlainAction())
    }

    // MARK: What I've seen

    @ViewBuilder
    private func seenPart(_ seen: Core.Library.Seen) -> some View {
        Section {
            ForEach(seen.rows) { row in
                SeenRow(row: row)
                    .tag(Directories.Pick.app(row.appId))
                    .listRowInsets(AppRow.insets)
                    .alignmentGuide(.listRowSeparatorLeading) { _ in 0 }
                    .listRowBackground(ground(of: .app(row.appId)))
            }
        } header: {
            VStack(alignment: .leading, spacing: 4) {
                HStack {
                    SectionTitle(seen.title)
                    Spacer(minLength: 0)
                    Button { model.sheet = .pick(forLibrary: false) } label: {
                        Image(systemName: "plus")
                            .font(.body.weight(.semibold))
                            .frame(width: 36, height: 36)
                            .background(Look.surface, in: .circle)
                    }
                    .buttonStyle(.plain)
                    .foregroundStyle(Look.tint)
                    .accessibilityLabel(seen.add)
                }
                if let empty = seen.empty {
                    Text(verbatim: empty).font(.caption).foregroundStyle(Look.inkFaint)
                }
            }
            .padding(.top, 18)
            .padding(.leading, 4)
            .textCase(nil)
            .listRowInsets(EdgeInsets(top: 0, leading: 0, bottom: 8, trailing: 0))
        } footer: {
            if let foot = seen.foot {
                Text(verbatim: foot).font(.caption).foregroundStyle(Look.inkFaint).padding(.top, 6)
            }
        }
    }

    /// A row is marked as chosen only where what it opened is on show beside it.
    private func ground(of pick: Directories.Pick) -> some View {
        Look.surface.overlay(sideBySide && model.picked == pick ? Look.tintSoft : Color.clear)
    }
}

/// A chip that narrows a list to one answer: its drawing, its word and how many.
struct FilterChip: View {
    let id: String?
    let label: String
    let count: String
    let on: Bool
    let choose: () -> Void

    var body: some View {
        Button(action: choose) {
            HStack(spacing: 6) {
                if id == "tested" {
                    Circle().fill(on ? Look.ground : Look.ink).frame(width: 12, height: 12).padding(.horizontal, 3)
                } else if let id {
                    AnswerGlyph(kind: id, tested: false, tone: on ? Look.ground : nil)
                }
                Text(verbatim: label)
                Text(verbatim: count).fontWeight(.regular).foregroundStyle(on ? Look.ground : Look.inkFaint).monospacedDigit()
            }
            .font(.footnote.weight(.semibold))
            .foregroundStyle(on ? Look.ground : Look.ink)
            .padding(.leading, id == nil ? 14 : 9)
            .padding(.trailing, 13)
            .frame(minHeight: 40)
            .background(on ? Look.ink : Look.surface, in: .capsule)
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(on ? .isSelected : [])
    }
}

/// One app the person keeps: as a row of Look Up, with why nothing shows yet, and what they saw themselves.
private struct MyAppRow: View {
    let row: Core.Library.Row
    let word: String
    let spoken: String

    var body: some View {
        HStack(spacing: 12) {
            AppTile(letter: row.letter, id: row.id)
            VStack(alignment: .leading, spacing: 3) {
                Text(verbatim: row.name).font(.callout.weight(.semibold)).foregroundStyle(Look.ink)
                if let state = row.state {
                    HStack(spacing: 6) {
                        AnswerGlyph(kind: "nothing", tested: false)
                        Text(verbatim: state).font(.footnote.weight(.semibold)).foregroundStyle(Look.inkSoft)
                    }
                } else {
                    AnswerChip(kind: row.kind, tested: row.tested, word: word, sub: row.sub)
                }
                if let saw = row.saw {
                    // Theirs is marked in gold, as everywhere, and has no drawing here: the drawing in a row is the sources' answer.
                    Text(verbatim: saw)
                        .font(.footnote)
                        .foregroundStyle(Look.inkSoft)
                        .padding(.leading, 9)
                        .overlay(alignment: .leading) { Look.gold.frame(width: 3) }
                }
            }
            Spacer(minLength: 0)
            Image(systemName: "chevron.right").font(.footnote.weight(.semibold)).foregroundStyle(Look.inkFaint).accessibilityHidden(true)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(verbatim: [row.name, row.state ?? spoken, row.sub, row.saw ?? ""].filter { !$0.isEmpty }.joined(separator: ", ")))
        .accessibilityAddTraits(.isButton)
    }
}

/// One thing the person saw: the app, what they saw and when, and their note.
private struct SeenRow: View {
    let row: Core.Library.SeenRow

    var body: some View {
        HStack(spacing: 12) {
            AppTile(letter: row.letter, id: row.appId)
            VStack(alignment: .leading, spacing: 3) {
                Text(verbatim: row.name).font(.callout.weight(.semibold)).foregroundStyle(Look.ink)
                HStack(spacing: 8) {
                    AnswerGlyph(kind: row.drawn, tested: false)
                    Text(verbatim: row.line).font(.footnote).foregroundStyle(Look.inkSoft)
                }
                if let note = row.note {
                    Text(verbatim: note).font(.footnote).foregroundStyle(Look.ink).lineLimit(2)
                }
            }
            Spacer(minLength: 0)
            Image(systemName: "chevron.right").font(.footnote.weight(.semibold)).foregroundStyle(Look.inkFaint).accessibilityHidden(true)
        }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel(Text(verbatim: [row.name, row.line, row.note ?? ""].filter { !$0.isEmpty }.joined(separator: ", ")))
        .accessibilityAddTraits(.isButton)
    }
}
