import SwiftUI

/// What the person saw themselves: the part of an answer that is theirs, and the sheets that keep it.
///
/// It is kept on this device and is never part of what a source says. Nothing here sends it anywhere: a
/// report is the person's to take to a community.

/// What the person saw of one app, at the foot of its answer, under a title of its own.
struct SeenBlock: View {
    let id: Int

    @Environment(Directories.self) private var model
    @State private var seen: Core.SeenPart?

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            if let seen {
                SectionTitle(seen.title).padding(.top, 14).padding(.horizontal, 4)
                VStack(alignment: .leading, spacing: 0) {
                    ForEach(Array(seen.items.enumerated()), id: \.element.id) { index, item in
                        if index > 0 { Divider().overlay(Look.hairline).padding(.leading, 14) }
                        entry(item, yours: seen.yours)
                    }
                    if let empty = seen.empty {
                        VStack(alignment: .leading, spacing: 4) {
                            Text(verbatim: empty.title).font(.body.weight(.semibold)).foregroundStyle(Look.ink)
                            Text(verbatim: empty.line).font(.footnote).foregroundStyle(Look.inkSoft)
                        }
                        .padding(14)
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .card()
                // Theirs is marked in gold, as everywhere: a line down the card's leading edge.
                .overlay(alignment: .leading) { Look.gold.frame(width: 3) }
                .clipShape(.rect(cornerRadius: 20))
                Button(seen.add) { model.sheet = .seen(app: id) }.buttonStyle(SoftAction())
            }
        }
        .task(id: model.seenChanged) { seen = await model.seen(of: id) }
    }

    private func entry(_ item: Core.SeenPart.Item, yours: String) -> some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack(spacing: 8) {
                AnswerGlyph(kind: item.drawn, tested: false, width: 34)
                Text(verbatim: item.word).font(.body.weight(.semibold)).foregroundStyle(Look.ink)
                Text(verbatim: yours)
                    .font(.caption2.weight(.semibold))
                    .foregroundStyle(Look.onGold)
                    .padding(.horizontal, 8)
                    .padding(.vertical, 3)
                    .background(Look.gold, in: .capsule)
            }
            if let note = item.note {
                Text(verbatim: note).font(.body).foregroundStyle(Look.ink)
            }
            Text(verbatim: item.line).font(.footnote).foregroundStyle(Look.inkSoft)
            ViewThatFits(in: .horizontal) {
                HStack(spacing: 14) { actions(item) }
                VStack(alignment: .leading, spacing: 8) { actions(item) }
            }
            .padding(.top, 4)
        }
        .padding(14)
    }

    @ViewBuilder
    private func actions(_ item: Core.SeenPart.Item) -> some View {
        Button { model.sheet = .report(seen: item.id, app: id) } label: { Label(item.report, systemImage: "flag") }
            .buttonStyle(SoftAction())
        Button(item.edit) { model.sheet = .note(seen: item.id, app: id) }.buttonStyle(PlainAction())
        Button(item.remove) { Task { await model.removeSeen(item.id) } }.buttonStyle(PlainAction())
    }
}

/// The sheets over the screen, as the model names them.
struct SheetFor: View {
    let sheet: Directories.Sheet

    var body: some View {
        switch sheet {
        case .pick(let forLibrary):
            PickSheet(forLibrary: forLibrary)
        case .seen(let app):
            SeenSheet(id: app)
        case .note(let seen, let app):
            NoteSheet(seenId: seen, id: app)
        case .report(let seen, _):
            MyReportSheet(seenId: seen)
        }
    }
}

/// A sheet's own bar: its title and Close.
private struct SheetBar: ViewModifier {
    let title: String
    @Environment(\.dismiss) private var dismiss

    func body(content: Content) -> some View {
        content
            .navigationTitle(title)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button { dismiss() } label: { Label("Close", systemImage: "xmark") }
                }
            }
    }
}

extension View {
    fileprivate func sheetBar(_ title: String) -> some View {
        modifier(SheetBar(title: title))
    }
}

/// "Which app?": the directories on this device, or an App Store link, and Apple's search when asked.
private struct PickSheet: View {
    let forLibrary: Bool

    @Environment(Directories.self) private var model
    @State private var typed = ""
    @State private var pick: Core.Pick?
    @State private var store: Core.Asked?
    @FocusState private var typing: Bool

    /// What the sheet was last asked for.
    private struct Asked: Equatable {
        let typed: String
        let store: String?
        let answered: Bool
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 0) {
                    field
                    if let pick {
                        if let section = pick.section {
                            SectionTitle(section).padding(.top, 18).padding(.bottom, 8).padding(.horizontal, 4)
                            rows(pick.rows)
                        }
                        if let line = pick.line {
                            Text(verbatim: line).font(.footnote).foregroundStyle(Look.inkSoft).padding(.top, 10).padding(.horizontal, 4)
                        }
                        if let found = pick.store {
                            storePart(found)
                        }
                    }
                }
                .padding(.bottom, 28)
            }
            .sideRoom()
            .background(Look.ground)
            .sheetBar(pick?.title ?? "")
        }
        .presentationDetents([.large])
        .accessibilityLabel(pick?.label ?? "")
        .task(id: Asked(typed: typed, store: store?.query, answered: store?.apps != nil)) {
            pick = await model.pick(typed, store: store, forLibrary: forLibrary)
        }
        .onAppear {
            // A photograph can open the sheet with a name already typed.
            typed = model.typedFirst
            model.typedFirst = ""
            typing = typed.isEmpty
        }
    }

    private var field: some View {
        HStack(spacing: 8) {
            Image(systemName: "magnifyingglass").foregroundStyle(Look.inkFaint).accessibilityHidden(true)
            TextField(pick?.placeholder ?? "", text: $typed)
                .focused($typing)
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                .submitLabel(.search)
                .onSubmit { typing = false }
        }
        .padding(.horizontal, 14)
        .frame(minHeight: 46)
        .background(Look.surface, in: .capsule)
        .padding(.top, 12)
    }

    private func rows(_ rows: [Core.Pick.Row]) -> some View {
        VStack(spacing: 0) {
            ForEach(Array(rows.enumerated()), id: \.element.id) { index, row in
                if index > 0 { Divider().overlay(Look.hairline).padding(.leading, 14) }
                Button { model.chosen(row, forLibrary: forLibrary) } label: {
                    HStack {
                        VStack(alignment: .leading, spacing: 3) {
                            Text(verbatim: row.name).font(.callout.weight(.semibold)).foregroundStyle(Look.ink)
                            Text(verbatim: row.sub).font(.footnote).foregroundStyle(Look.inkSoft)
                        }
                        Spacer(minLength: 0)
                        Image(systemName: "chevron.right").font(.footnote.weight(.semibold)).foregroundStyle(Look.inkFaint).accessibilityHidden(true)
                    }
                    .padding(.horizontal, 14)
                    .padding(.vertical, 12)
                    .contentShape(.rect)
                }
                .buttonStyle(.plain)
            }
        }
        .card()
    }

    @ViewBuilder
    private func storePart(_ found: Core.Pick.Store) -> some View {
        if let hint = found.hint {
            Text(verbatim: hint).font(.caption).foregroundStyle(Look.inkFaint).padding(.top, 10).padding(.horizontal, 4)
        }
        if let title = found.title {
            SectionTitle(title).padding(.top, 18).padding(.bottom, 8).padding(.horizontal, 4)
            if found.rows.isEmpty, let empty = found.empty {
                Text(verbatim: empty).font(.footnote).foregroundStyle(Look.inkSoft).padding(.horizontal, 4)
            } else {
                rows(found.rows)
            }
        }
        if let ask = found.ask {
            Button {
                let name = typed.trimmingCharacters(in: .whitespacesAndNewlines)
                store = Core.Asked(query: name, apps: nil)
                Task {
                    let answered = await model.askStore(name)
                    if store?.query == name { store = answered }
                }
            } label: {
                Label(found.asking ?? ask, systemImage: "magnifyingglass").frame(maxWidth: .infinity)
            }
            .buttonStyle(SoftAction())
            .disabled(found.asking != nil)
            .padding(.top, 12)
            if let cap = found.cap {
                Text(verbatim: cap).font(.caption).foregroundStyle(Look.inkFaint).padding(.top, 8).padding(.horizontal, 4)
            }
        }
    }
}

/// "What do you see?": the one question, its short fixed list, and room for a note.
private struct SeenSheet: View {
    let id: Int

    @Environment(Directories.self) private var model
    @Environment(\.dismiss) private var dismiss
    @State private var seen: Core.SeenPart?
    @State private var saw: String?
    @State private var note = ""

    var body: some View {
        NavigationStack {
            ScrollView {
                if let sheet = seen?.sheet {
                    VStack(alignment: .leading, spacing: 12) {
                        Text(verbatim: sheet.lead).font(.footnote).foregroundStyle(Look.inkSoft).padding(.horizontal, 4)
                        VStack(spacing: 0) {
                            ForEach(Array(sheet.choices.enumerated()), id: \.element.id) { index, choice in
                                if index > 0 { Divider().overlay(Look.hairline).padding(.leading, 14) }
                                ChoiceRow(on: saw == choice.id) {
                                    AnswerGlyph(kind: choice.drawn, tested: false, width: 34)
                                    VStack(alignment: .leading, spacing: 2) {
                                        Text(verbatim: choice.word).font(.callout.weight(.semibold)).foregroundStyle(Look.ink)
                                        Text(verbatim: choice.gloss).font(.footnote).foregroundStyle(Look.inkSoft)
                                    }
                                } choose: { saw = choice.id }
                            }
                        }
                        .card()
                        .accessibilityElement(children: .contain)
                        .accessibilityLabel(sheet.title)
                        NoteField(text: $note, placeholder: sheet.placeholder, most: sheet.most, lines: 2)
                        Button {
                            guard let saw else { return }
                            Task {
                                await model.keepSeen(appId: id, saw: saw, note: note)
                                dismiss()
                            }
                        } label: {
                            Text(verbatim: sheet.keep).frame(maxWidth: .infinity)
                        }
                        .buttonStyle(MainAction())
                        .disabled(saw == nil)
                        Text(verbatim: sheet.cap).font(.caption).foregroundStyle(Look.inkFaint).padding(.horizontal, 4)
                    }
                    .padding(.top, 8)
                    .padding(.bottom, 28)
                }
            }
            .sideRoom()
            .background(Look.ground)
            .sheetBar(seen?.sheet.title ?? "")
        }
        // Open whole, as the direction draws it: every choice and the note in view.
        .presentationDetents([.large])
        .task { seen = await model.seen(of: id) }
    }
}

/// The person's note on something they kept: their own words, shown as text beside what they saw.
private struct NoteSheet: View {
    let seenId: String
    let id: Int

    @Environment(Directories.self) private var model
    @Environment(\.dismiss) private var dismiss
    @State private var item: Core.SeenPart.Item?
    @State private var note = ""

    var body: some View {
        NavigationStack {
            ScrollView {
                if let words = item?.noteSheet {
                    VStack(alignment: .leading, spacing: 12) {
                        Text(verbatim: words.lead).font(.footnote).foregroundStyle(Look.inkSoft).padding(.horizontal, 4)
                        NoteField(text: $note, placeholder: words.placeholder, most: words.most, lines: 4)
                        Button {
                            Task {
                                await model.noteSeen(seenId, note)
                                dismiss()
                            }
                        } label: {
                            Text(verbatim: words.keep).frame(maxWidth: .infinity)
                        }
                        .buttonStyle(MainAction())
                        Text(verbatim: words.cap).font(.caption).foregroundStyle(Look.inkFaint).padding(.horizontal, 4)
                    }
                    .padding(.top, 8)
                    .padding(.bottom, 28)
                }
            }
            .sideRoom()
            .background(Look.ground)
            .sheetBar(item?.noteSheet.title ?? "")
        }
        .presentationDetents([.medium, .large])
        .task {
            item = await model.seen(of: id)?.items.first { $0.id == seenId }
            note = item?.note ?? ""
        }
    }
}

/// "Your report": what would leave the device, written for one community, to copy or share.
private struct MyReportSheet: View {
    let seenId: String

    @Environment(Directories.self) private var model
    @Environment(\.openURL) private var openURL
    @State private var made: Core.MyReport?

    /// What the sheet was last asked for.
    private struct Asked: Equatable {
        let source: String?
        let form: String
        let defaultSite: String?
    }

    var body: some View {
        @Bindable var model = model
        NavigationStack {
            ScrollView {
                if let made {
                    VStack(alignment: .leading, spacing: 12) {
                        Text(verbatim: made.lead).font(.footnote).foregroundStyle(Look.inkSoft).padding(.horizontal, 4)
                        ScrollView(.horizontal) {
                            HStack(spacing: 8) {
                                ForEach(made.sources) { source in
                                    FilterChip(id: nil, label: source.name, count: "", on: source.id == made.source) {
                                        model.reportSource = source.id
                                    }
                                }
                            }
                        }
                        .scrollIndicators(.hidden)
                        HStack {
                            Text(verbatim: made.what).font(.caption).foregroundStyle(Look.inkFaint)
                            Spacer(minLength: 8)
                            Picker("Shown as", selection: $model.reportForm) {
                                ForEach(made.forms) { form in
                                    Text(verbatim: form.label).tag(form.id)
                                }
                            }
                            .pickerStyle(.segmented)
                            .fixedSize()
                        }
                        Text(verbatim: made.text)
                            .font(made.form == "json" ? .system(.footnote, design: .monospaced) : .callout)
                            .foregroundStyle(Look.ink)
                            .textSelection(.enabled)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .padding(.horizontal, 14)
                            .padding(.vertical, 12)
                            .card(radius: 16)
                            .accessibilityLabel(made.textLabel)
                        Text(verbatim: made.words).font(.caption).foregroundStyle(Look.inkFaint).padding(.horizontal, 4)
                        HStack(spacing: 10) {
                            Button { copy(made) } label: { Label(made.copy, systemImage: "doc.on.doc") }
                                .buttonStyle(MainAction())
                            if !Launch.sample {
                                ShareLink(item: made.text) { Label(made.share, systemImage: "square.and.arrow.up") }
                                    .buttonStyle(SoftAction())
                            }
                        }
                        take(made)
                        Text(verbatim: made.foot).font(.caption).foregroundStyle(Look.inkFaint).padding(.horizontal, 4)
                    }
                    .padding(.top, 8)
                    .padding(.bottom, 28)
                }
            }
            .sideRoom()
            .background(Look.ground)
            .sheetBar(made?.title ?? "")
        }
        .presentationDetents([.large])
        .task(id: Asked(source: model.reportSource, form: model.reportForm, defaultSite: model.defaultSite)) {
            made = await model.myReport(seenId)
        }
    }

    private func copy(_ made: Core.MyReport) {
        UIPasteboard.general.string = made.text
        model.say(made.copied)
    }

    private func take(_ made: Core.MyReport) -> some View {
        let take = made.take
        return VStack(alignment: .leading, spacing: 8) {
            SectionTitle(take.title).padding(.top, 10).padding(.horizontal, 4)
            VStack(alignment: .leading, spacing: 6) {
                HStack(spacing: 8) {
                    Text(verbatim: take.name).font(.body.weight(.semibold)).foregroundStyle(Look.ink)
                    if let badge = take.isDefault {
                        Text(verbatim: badge)
                            .font(.caption2.weight(.semibold))
                            .foregroundStyle(Look.onGold)
                            .padding(.horizontal, 8)
                            .padding(.vertical, 3)
                            .background(Look.gold, in: .capsule)
                    }
                }
                if let how = take.how {
                    Text(verbatim: how).font(.footnote).foregroundStyle(Look.inkSoft)
                }
                ViewThatFits(in: .horizontal) {
                    HStack(spacing: 14) { takeActions(made) }
                    VStack(alignment: .leading, spacing: 8) { takeActions(made) }
                }
                .padding(.top, 4)
            }
            .padding(14)
            .frame(maxWidth: .infinity, alignment: .leading)
            .card()
        }
    }

    @ViewBuilder
    private func takeActions(_ made: Core.MyReport) -> some View {
        let take = made.take
        if let url = take.url.flatMap({ URL(string: $0) }) {
            Button {
                copy(made)
                openURL(url)
            } label: {
                Label(take.open, systemImage: "doc.on.clipboard")
            }
            .buttonStyle(SoftAction())
        }
        if let listing = take.listing.flatMap({ URL(string: $0) }) {
            Button(take.listingLabel) { openURL(listing) }.buttonStyle(PlainAction())
        }
        if let makeDefault = take.makeDefault {
            Button(makeDefault) {
                model.makeDefault(made.source)
                model.reportSource = made.source
            }
            .buttonStyle(PlainAction())
        }
    }
}

/// One choice of a short fixed list: its mark, and what it says.
private struct ChoiceRow<Content: View>: View {
    let on: Bool
    @ViewBuilder let label: () -> Content
    let choose: () -> Void

    var body: some View {
        Button(action: choose) {
            HStack(spacing: 12) {
                Image(systemName: on ? "checkmark.circle.fill" : "circle")
                    .font(.title3)
                    .foregroundStyle(on ? Look.tint : Look.inkFaint)
                    .accessibilityHidden(true)
                label()
                Spacer(minLength: 0)
            }
            .padding(.horizontal, 14)
            .padding(.vertical, 12)
            .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(on ? [.isSelected] : [])
    }
}

/// A field for the person's own words, no longer than the core allows.
private struct NoteField: View {
    @Binding var text: String
    let placeholder: String
    let most: Int
    let lines: Int

    var body: some View {
        TextField(placeholder, text: $text, axis: .vertical)
            .lineLimit(lines...8)
            .font(.body)
            .foregroundStyle(Look.ink)
            .padding(.horizontal, 14)
            .padding(.vertical, 12)
            .card(radius: 16)
            .onChange(of: text) { _, now in
                if now.count > most { text = String(now.prefix(most)) }
            }
            .accessibilityLabel(placeholder)
    }
}
