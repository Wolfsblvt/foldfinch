import SwiftUI
import UIKit

/// Settings: what can be set up, the default report site, how current the directories are, and what
/// Foldfinch is.
/// Named for its place, since SwiftUI has a `Settings` of its own.
struct SettingsPlace: View {
    @Environment(Directories.self) private var model

    var body: some View {
        TwoPanes { SettingsList() } detail: {
            // Beside the list something is always on show: before anything is chosen, the Share Sheet's setup,
            // as the direction opens it.
            switch model.setting ?? .guide("share") {
            case .privacy: PrivacyScreen()
            case .diagnostics: DiagnosticsScreen()
            case .appearance: NotRebuilt(title: "Appearance")
            case .guide(let which): NotRebuilt(title: SettingsList.guideTitles[which] ?? "Setup")
            }
        }
    }
}

/// The list of Settings.
private struct SettingsList: View {
    @Environment(Directories.self) private var model
    @Environment(\.sideBySide) private var sideBySide
    @State private var sources: Core.Sources?
    @State private var ages: Core.CopyAges?

    static let guideTitles = ["siri": "Siri and Shortcuts", "share": "Share Sheet", "safari": "Safari"]
    private static let later = "Not in this build yet. See how it will work."

    var body: some View {
        @Bindable var model = model
        let built = Extensions.built
        List(selection: $model.setting) {
            Section {
                row("Siri and Shortcuts", "Check an app, or keep what you see, without opening the app.", .guide("siri"))
            } header: {
                VStack(alignment: .leading, spacing: 0) {
                    Text("Settings")
                        .padding(.top, 14)
                        .font(.largeTitle.weight(.bold))
                        .foregroundStyle(Look.ink)
                        .accessibilityAddTraits(.isHeader)
                    SectionTitle("From anywhere").padding(.top, 18).padding(.leading, 4)
                }
                .textCase(nil)
                .listRowInsets(EdgeInsets(top: 0, leading: 0, bottom: 8, trailing: 0))
            }
            Section {
                row("Appearance", "App icon and answer colours.", .appearance)
            } header: {
                title("Look")
            }
            Section {
                row("Share Sheet", built.share ? "Check an app without leaving the App Store." : Self.later, .guide("share"))
                row("Safari", built.safari ? "For App Store pages in Safari, on an iPad. Does nothing on the Duo by default." : Self.later, .guide("safari"))
            } header: {
                title("In the App Store and Safari")
            }
            if let sources {
                SiteSection(site: sources.site)
            }
            if let ages {
                Section {
                    ForEach(ages.rows) { age in
                        fact(age.name, age.line)
                    }
                } header: {
                    title(ages.title)
                } footer: {
                    Button(ages.check) { Task { await model.retry() } }
                        .buttonStyle(SoftAction())
                        .padding(.top, 10)
                }
            }
            Section {
                row(Self.version, "Diagnostics, for when something is off.", .diagnostics)
                row("Private", "What you look up is never sent to us. No server, no analytics.", .privacy)
                fact("Free, for good", "No paid features, no ads, no account.")
                fact("Open source", "AGPL-3.0-or-later. Community data keeps its own licence and credit.")
                fact("Independent", "Not affiliated with Apple or the communities. App names belong to their owners.")
            } header: {
                title("About")
            }
        }
        .placeList(sideBySide: sideBySide)
        .navigationTitle("Settings")
        // The place is named at the head of the list, where the direction names it, so the bar above it stays away.
        .toolbar(.hidden, for: .navigationBar)
        .task { sources = await model.sources() }
        .task(id: model.read) { ages = await model.copyAges() }
    }

    /// The version a tester is asked for, with the build beside it.
    private static var version: String {
        let info = Bundle.main.infoDictionary
        let version = info?["CFBundleShortVersionString"] as? String ?? "Not known"
        guard let build = info?["CFBundleVersion"] as? String else { return "Version \(version)" }
        return "Version \(version) (\(build))"
    }

    private func title(_ text: String) -> some View {
        SectionTitle(text).padding(.top, 10).padding(.leading, 4).textCase(nil)
    }

    /// A row that opens something beside the list, or over it.
    private func row(_ title: String, _ sub: String, _ opens: Directories.Setting) -> some View {
        HStack(spacing: 12) {
            VStack(alignment: .leading, spacing: 2) {
                Text(verbatim: title).font(.callout.weight(.semibold)).foregroundStyle(Look.ink)
                Text(verbatim: sub).font(.footnote).foregroundStyle(Look.inkSoft)
            }
            Spacer(minLength: 0)
            Image(systemName: "chevron.right").font(.footnote.weight(.semibold)).foregroundStyle(Look.inkFaint).accessibilityHidden(true)
        }
        .accessibilityElement(children: .combine)
        .tag(opens)
        .listRowInsets(AppRow.insets)
        .listRowBackground(Look.surface.overlay(sideBySide && model.setting == opens ? Look.tintSoft : Color.clear))
    }

    /// A row that only says something.
    private func fact(_ title: String, _ sub: String) -> some View {
        VStack(alignment: .leading, spacing: 2) {
            Text(verbatim: title).font(.callout.weight(.semibold)).foregroundStyle(Look.ink)
            Text(verbatim: sub).font(.footnote).foregroundStyle(Look.inkSoft)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .accessibilityElement(children: .combine)
        .listRowInsets(AppRow.insets)
        .listRowBackground(Look.surface)
    }
}

/// A screen that is not rebuilt yet, beside a list that is. Only a build with the native screens switched on shows it.
private struct NotRebuilt: View {
    let title: String

    var body: some View {
        ContentUnavailableView {
            Label(title, systemImage: "hammer")
        } description: {
            Text("This screen is not rebuilt yet. The app still shows it as the page.")
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Look.ground)
        .navigationTitle(title)
        .navigationBarTitleDisplayMode(.inline)
    }
}

/// What privacy means here, in full: what leaves the device, to whom, and what stays.
private struct PrivacyScreen: View {
    @Environment(\.openURL) private var openURL
    /// The public page that lists every request and everything kept.
    private static let page = "https://github.com/Wolfsblvt/foldfinch/blob/main/docs/PRIVACY-AND-DATA.md"

    private static let leaves: [(String, String)] = [
        ("A request for the directories", "Each one's whole public file, so it says nothing about which app you look up."),
        ("The IDs of the apps on screen", "To Apple, to show their icons. Apple's App Store badge is asked for too, with nothing else."),
        ("A name you search for", "To Apple's App Store search, when you ask Siri or Shortcuts about an app the directories don't have, or tap “Look in the App Store” when adding what you see."),
        ("Names from your screenshots", "To Apple's App Store search, when you add apps from screenshots: only the names no directory has. The pictures themselves are read on this device and go nowhere."),
    ]
    private static let stays: [(String, String)] = [
        ("Your library and what you saw", "A report leaves only when you copy or share it."),
        ("The apps you asked Siri about", "Their names, which Siri is given so it knows them."),
        ("What you tell Siri in your own words", "Foldfinch reads your sentence on this device, with Apple's on-device model where the device has one, and sends it nowhere."),
    ]

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                Text("Privacy").font(.largeTitle.weight(.bold)).foregroundStyle(Look.ink).accessibilityAddTraits(.isHeader)
                Text("What you look up is never sent to us. Foldfinch has no server, no account and no analytics.")
                    .font(.footnote)
                    .foregroundStyle(Look.inkSoft)
                    .padding(.top, 6)
                SectionTitle("What leaves this device").padding(.top, 22).padding(.bottom, 8).padding(.horizontal, 4)
                facts(Self.leaves)
                SectionTitle("What stays on this device").padding(.top, 22).padding(.bottom, 8).padding(.horizontal, 4)
                facts(Self.stays)
                Button { openURL.web(Self.page) } label: { LeavingLabel("Privacy, in full") }
                    .buttonStyle(SoftAction())
                    .padding(.top, 14)
                Text("Every request and everything kept, on the project's page.")
                    .font(.caption)
                    .foregroundStyle(Look.inkSoft)
                    .padding(.top, 8)
                    .padding(.horizontal, 4)
            }
            .padding(.top, 4)
            .padding(.bottom, 40)
        }
        .sideRoom()
        .background(Look.ground)
        .navigationTitle("Privacy")
        .navigationBarTitleDisplayMode(.inline)
    }

    private func facts(_ facts: [(String, String)]) -> some View {
        VStack(spacing: 0) {
            ForEach(Array(facts.enumerated()), id: \.offset) { index, fact in
                if index > 0 { Divider().overlay(Look.hairline).padding(.leading, 14) }
                VStack(alignment: .leading, spacing: 3) {
                    Text(verbatim: fact.0).font(.callout.weight(.semibold)).foregroundStyle(Look.ink)
                    Text(verbatim: fact.1).font(.footnote).foregroundStyle(Look.inkSoft)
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

/// What a tester copies and sends when something is off. Nothing in it is about the person.
private struct DiagnosticsScreen: View {
    @Environment(Directories.self) private var model
    @State private var diagnostics: Core.Diagnostics?

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 0) {
                Text("Version and diagnostics").font(.largeTitle.weight(.bold)).foregroundStyle(Look.ink).accessibilityAddTraits(.isHeader)
                Text("When something is off, copy this and send it with what you saw. It says which build and system this is and how fresh the directory data is. Nothing in it is about you or the apps you looked up.")
                    .font(.footnote)
                    .foregroundStyle(Look.inkSoft)
                    .padding(.top, 6)
                    .padding(.bottom, 14)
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
                    Button {
                        UIPasteboard.general.string = diagnostics.text
                        model.say("Diagnostics copied")
                    } label: {
                        Label("Copy diagnostics", systemImage: "doc.on.clipboard")
                    }
                    .buttonStyle(MainAction())
                    .padding(.top, 14)
                    Text("Nothing is sent. Copy puts it on the clipboard, and you choose where it goes.")
                        .font(.caption)
                        .foregroundStyle(Look.inkSoft)
                        .padding(.top, 8)
                        .padding(.horizontal, 4)
                }
            }
            .padding(.top, 4)
            .padding(.bottom, 40)
        }
        .sideRoom()
        .background(Look.ground)
        .navigationTitle("Diagnostics")
        .navigationBarTitleDisplayMode(.inline)
        .task(id: model.read) { diagnostics = await model.diagnostics() }
    }
}
