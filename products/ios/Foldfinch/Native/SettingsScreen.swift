import SwiftUI
import UIKit

/// Settings: what can be set up, the default report site, how current the directories are, and what
/// Foldfinch is. Named for its place, since SwiftUI has a `Settings` of its own.
struct SettingsPlace: View {
    @Environment(Directories.self) private var model

    var body: some View {
        TwoPanes { SettingsRows() } detail: {
            // Beside the list something is always on show: before anything is chosen, the Share Sheet's setup,
            // as the direction opens it.
            switch model.setting ?? .guide("share") {
            case .privacy: PrivacyScreen()
            case .diagnostics: DiagnosticsScreen()
            case .appearance: AppearanceScreen()
            case .guide(let which): GuideScreen(which: which).id(which)
            }
        }
    }
}

extension Directories.Setting {
    /// What a row of Settings opens, by the name the core gives it.
    init?(opens: String?) {
        switch opens {
        case "look"?: self = .appearance
        case "privacy"?: self = .privacy
        case "diagnostics"?: self = .diagnostics
        case let which? where ["siri", "share", "safari"].contains(which): self = .guide(which)
        default: return nil
        }
    }
}

/// The list of Settings.
private struct SettingsRows: View {
    @Environment(Directories.self) private var model
    @Environment(\.sideBySide) private var sideBySide
    @State private var list: Core.SettingsList?
    @State private var sources: Core.Sources?
    @State private var ages: Core.CopyAges?

    var body: some View {
        @Bindable var model = model
        ScrollViewReader { scroller in
            List(selection: $model.setting) {
                if let list {
                    ForEach(Array(list.groups.enumerated()), id: \.offset) { index, group in
                        Section {
                            ForEach(group.rows, id: \.title) { row($0) }
                        } header: {
                            VStack(alignment: .leading, spacing: 0) {
                                if index == 0 {
                                    Text(verbatim: list.title)
                                        .padding(.top, 14)
                                        .padding(.bottom, 18)
                                        .font(.largeTitle.weight(.bold))
                                        .foregroundStyle(Look.ink)
                                        .accessibilityAddTraits(.isHeader)
                                }
                                SectionTitle(group.title).padding(.leading, 4)
                            }
                            .padding(.top, index == 0 ? 0 : 10)
                            .textCase(nil)
                            .listRowInsets(EdgeInsets(top: 0, leading: 0, bottom: 8, trailing: 0))
                        }
                    }
                    if let sources {
                        SiteSection(site: sources.site)
                    }
                    if let ages {
                        Section {
                            ForEach(ages.rows) { age in
                                row(Core.SettingsList.Row(title: age.name, line: age.line, opens: nil))
                            }
                        } header: {
                            SectionTitle(ages.title).padding(.top, 10).padding(.leading, 4).textCase(nil)
                        } footer: {
                            Button(ages.check) { Task { await model.retry() } }
                                .buttonStyle(SoftAction())
                                .padding(.top, 10)
                        }
                    }
                    Section {
                        ForEach(list.about.rows, id: \.title) { row($0).id($0.title) }
                    } header: {
                        VStack(alignment: .leading, spacing: 0) {
                            SectionTitle(list.about.title).padding(.leading, 4)
                            // The one place the app shows its name as a drawing: the finch beside it, above what
                            // the app says about itself. The asset catalog holds it for a light ground and a dark one.
                            Image("NameBesideFinch")
                                .resizable()
                                .scaledToFit()
                                .frame(height: 26)
                                .padding(.top, 9)
                                .padding(.bottom, 4)
                                .padding(.leading, 4)
                                .accessibilityLabel("Foldfinch")
                        }
                        .padding(.top, 10)
                        .textCase(nil)
                    }
                }
            }
            .placeList(sideBySide: sideBySide)
            .navigationTitle(list?.title ?? "")
            // The place is named at the head of the list, where the direction names it, so the bar above it stays away.
            .toolbar(.hidden, for: .navigationBar)
            .task {
                list = await model.settings()
                sources = await model.sources()
                // A photograph of About asks for the end of the list.
                if Launch.asked("end", in: Launch.scene) == "1", let last = list?.about.rows.last?.title {
                    try? await Task.sleep(for: .milliseconds(300))
                    scroller.scrollTo(last, anchor: .bottom)
                }
            }
            .task(id: model.read) { ages = await model.copyAges() }
        }
    }

    /// A row that says something, and opens a screen beside the list, or over it, when it names one.
    /// Only a row that opens something carries a tag, so a row that only says something cannot be chosen.
    @ViewBuilder
    private func row(_ row: Core.SettingsList.Row) -> some View {
        if let opens = Directories.Setting(opens: row.opens) {
            line(row, opens: opens).tag(opens)
        } else {
            line(row, opens: nil)
        }
    }

    private func line(_ row: Core.SettingsList.Row, opens: Directories.Setting?) -> some View {
        HStack(spacing: 12) {
            VStack(alignment: .leading, spacing: 2) {
                Text(verbatim: row.title).font(.callout.weight(.semibold)).foregroundStyle(Look.ink)
                Text(verbatim: row.line).font(.footnote).foregroundStyle(Look.inkSoft)
            }
            Spacer(minLength: 0)
            if opens != nil {
                Image(systemName: "chevron.right").font(.footnote.weight(.semibold)).foregroundStyle(Look.inkFaint).accessibilityHidden(true)
            }
        }
        .accessibilityElement(children: .combine)
        .listRowInsets(AppRow.insets)
        .listRowBackground(Look.surface.overlay(sideBySide && opens != nil && model.setting == opens ? Look.tintSoft : Color.clear))
    }
}

/// Facts in one card, each a title and a line under it.
struct FactCard: View {
    let facts: [(title: String, line: String)]

    var body: some View {
        VStack(spacing: 0) {
            ForEach(Array(facts.enumerated()), id: \.offset) { index, fact in
                if index > 0 { Divider().overlay(Look.hairline).padding(.leading, 14) }
                VStack(alignment: .leading, spacing: 3) {
                    Text(verbatim: fact.title).font(.callout.weight(.semibold)).foregroundStyle(Look.ink)
                    Text(verbatim: fact.line).font(.footnote).foregroundStyle(Look.inkSoft)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.horizontal, 14)
                .padding(.vertical, 11)
                .accessibilityElement(children: .combine)
            }
        }
        .card()
    }
}

/// A screen of Settings' detail: its large title and the line under it, then what it says, scrolling.
struct DetailPage<Content: View>: View {
    let title: String
    let lead: String
    private let content: () -> Content

    init(title: String, lead: String, @ViewBuilder content: @escaping () -> Content) {
        self.title = title
        self.lead = lead
        self.content = content
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                Text(verbatim: title).font(.largeTitle.weight(.bold)).foregroundStyle(Look.ink).accessibilityAddTraits(.isHeader)
                if !lead.isEmpty {
                    Text(verbatim: lead)
                        .font(.footnote)
                        .foregroundStyle(Look.inkSoft)
                        .padding(.top, 6)
                }
                content()
            }
            .padding(.top, 4)
            .padding(.bottom, 40)
        }
        .sideRoom()
        .background(Look.ground)
        .navigationTitle(title)
        .navigationBarTitleDisplayMode(.inline)
    }
}

/// What privacy means here, in full: what leaves the device, to whom, and what stays.
private struct PrivacyScreen: View {
    @Environment(Directories.self) private var model
    @Environment(\.openURL) private var openURL
    @State private var privacy: Core.Privacy?

    var body: some View {
        DetailPage(title: privacy?.title ?? "", lead: privacy?.lead ?? "") {
            if let privacy {
                ForEach(privacy.sections, id: \.title) { section in
                    SectionTitle(section.title).padding(.top, 22).padding(.bottom, 8).padding(.horizontal, 4)
                    FactCard(facts: section.facts.map { (title: $0.title, line: $0.line) })
                }
                if let link = privacy.link {
                    Button { openURL.web(link.url) } label: { LeavingLabel(link.title) }
                        .buttonStyle(SoftAction())
                        .padding(.top, 14)
                }
                Text(verbatim: privacy.foot)
                    .font(.caption)
                    .foregroundStyle(Look.inkSoft)
                    .padding(.top, 8)
                    .padding(.horizontal, 4)
            }
        }
        .task { privacy = await model.privacy() }
    }
}

/// What a tester copies and sends when something is off. Nothing in it is about the person.
private struct DiagnosticsScreen: View {
    @Environment(Directories.self) private var model
    @State private var diagnostics: Core.Diagnostics?

    var body: some View {
        DetailPage(title: diagnostics?.title ?? "", lead: diagnostics?.lead ?? "") {
            if let diagnostics {
                VStack(spacing: 0) {
                    ForEach(Array(diagnostics.rows.enumerated()), id: \.offset) { index, row in
                        if index > 0 { Divider().overlay(Look.hairline).padding(.leading, 14) }
                        VStack(alignment: .leading, spacing: 3) {
                            Text(verbatim: row.title).font(.callout.weight(.semibold)).foregroundStyle(Look.ink)
                            Text(verbatim: row.value).font(.footnote).foregroundStyle(Look.inkSoft).textSelection(.enabled)
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .padding(.horizontal, 14)
                        .padding(.vertical, 11)
                    }
                }
                .card()
                .padding(.top, 14)
                Button {
                    UIPasteboard.general.string = diagnostics.text
                    model.say(diagnostics.copied)
                } label: {
                    Label(diagnostics.copy, systemImage: "doc.on.clipboard")
                }
                .buttonStyle(MainAction())
                .padding(.top, 14)
                Text(verbatim: diagnostics.foot)
                    .font(.caption)
                    .foregroundStyle(Look.inkSoft)
                    .padding(.top, 8)
                    .padding(.horizontal, 4)
            }
        }
        .task(id: model.read) { diagnostics = await model.diagnostics() }
    }
}
