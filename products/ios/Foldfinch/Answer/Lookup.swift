import Foundation
import Observation
import SwiftUI

/// What the Share Sheet's lookup knows: which app was shared, and what the sources say about it.
///
/// It shows one app, so it reads only each provider's records about that app, never a whole directory. Every
/// word comes from the core, as on the app's own screens. How a link leaves and how the lookup closes is
/// given to it, because an extension may do neither by itself.
@MainActor
@Observable
final class Lookup {
    /// Opens a web address. The second link is one to leave on the pasteboard once the first has opened.
    /// Answers whether it opened; when it did not, the address is on the pasteboard instead.
    typealias TakeOut = @MainActor (_ url: URL, _ leaving: URL?) async -> Bool

    /// What was shared, as the core read it.
    private(set) var handed: Core.Handed?
    private(set) var words: Core.Words?
    private(set) var answer: Core.Screen?
    /// Where a report can go, while the person looks at that.
    private(set) var routes: Core.Routes?
    /// Counts up each time a report is asked for, so the screen can bring it into view.
    private(set) var reportsAsked = 0
    /// What was just done, said for a moment at the foot of the screen.
    private(set) var said: String?

    let done: @MainActor () -> Void

    private let store: FeedStore
    private let takeOut: TakeOut
    /// A core of its own: what it holds is cut down to one app, and nothing else should read that.
    private let core = Core()
    private var status: [String: String] = [:]
    /// `tried`, `wrong` or `missing`, while the report's routes are on show.
    private var focus: String?
    private var drawing = 0
    private var saying = 0

    init(store: FeedStore, takeOut: @escaping TakeOut, done: @escaping @MainActor () -> Void) {
        self.store = store
        self.takeOut = takeOut
        self.done = done
    }

    /// Looks up the app in what was shared. The copies on the device answer at once, and each provider is
    /// asked for a newer file where its copy is old.
    func open(urls: [String], texts: [String]) async {
        words = await core.words()
        handed = await core.handed(urls: urls, texts: texts)
        guard handed?.app != nil else { return }
        for id in await store.ids() { status[id] = "pending" }
        await draw()
        await ask(.current)
    }

    /// What a button in a source's row does: a report of that kind, or asking the providers again.
    func act(_ does: String) {
        Task {
            if does == "retry" { await retry() } else { await report(does) }
        }
    }

    /// Asks the providers that could not be read again, because the person asked.
    func retry() async {
        for (id, state) in status where state == "failed" { status[id] = "pending" }
        await draw()
        await ask(.fresh)
    }

    /// Shows where a report can go, in place of what owners say.
    func report(_ kind: String) async {
        focus = kind
        await draw()
        reportsAsked += 1
    }

    func closeReport() {
        focus = nil
        routes = nil
    }

    /// Takes a link out of the Share Sheet. When the system will not open it, it is copied and that is said.
    func leave(for url: URL) {
        Task {
            if await takeOut(url, nil) { return }
            if let handed { say(handed.linkCopied, for: 2.6) }
        }
    }

    /// Opens a community's form, with the app's own link copied to paste into it.
    func openForm(_ form: String, copying link: String) {
        guard let form = Self.webLink(form) else { return }
        Task {
            if await takeOut(form, Self.webLink(link)) { return }
            // Longer than the other: it says what to do next.
            if let handed { say(handed.formCopied, for: 6) }
        }
    }

    // MARK: Reading

    private func ask(_ want: FeedStore.Want) async {
        guard let app = handed?.app?.id else { return }
        let ids = await store.ids()
        await withTaskGroup(of: Void.self) { group in
            for id in ids { group.addTask { await self.read(id, about: app, want: want) } }
        }
    }

    /// One provider's records about the app: first as the device holds them, then as asked.
    private func read(_ id: String, about app: Int, want: FeedStore.Want) async {
        if want == .current, await take(id, about: app, want: .saved) {
            status[id] = "ok"
            await draw()
        }
        status[id] = await take(id, about: app, want: want) ? "ok" : "failed"
        await draw()
    }

    private func take(_ id: String, about app: Int, want: FeedStore.Want) async -> Bool {
        let question = AppRecords.Question(feed: id, want: want, have: await core.heldAt(id), app: app)
        let reply = await AppRecords.answer(question, from: store)
        let copy = FeedStore.Copy(text: reply.text, savedAt: reply.savedAt, checkedAt: reply.checkedAt, problem: reply.problem)
        return await core.take(copy, for: id)
    }

    /// Asks the core for what is on show. Sources arrive side by side, so an earlier answer that comes back
    /// late never replaces a later one.
    private func draw() async {
        guard let app = handed?.app else { return }
        drawing += 1
        let mine = drawing
        let known = Core.Known(name: app.name, storefront: app.storefront)
        let kind = focus
        let next = await core.screen(app.id, known: known, status: status)
        var reports: Core.Routes?
        if let kind { reports = await core.routes(app.id, focus: kind, known: known, shared: true) }
        guard mine == drawing else { return }
        answer = next
        // Closed meanwhile, it stays closed.
        if kind == focus { routes = reports }
    }

    private func say(_ text: String, for seconds: Double) {
        saying += 1
        let mine = saying
        said = text
        AccessibilityNotification.Announcement(text).post()
        Task {
            try? await Task.sleep(for: .seconds(seconds))
            if mine == saying { said = nil }
        }
    }

    /// A link of the web's own kinds and nothing else: what a provider gives is untrusted.
    private static func webLink(_ text: String) -> URL? {
        guard let url = URL(string: text), let scheme = url.scheme?.lowercased(), scheme == "https" || scheme == "http" else { return nil }
        return url
    }
}

/// "Check Duo compatibility": the whole answer for one shared app, or a plain line when what was shared is
/// not an app's App Store page.
///
/// It has no icon, no key to the drawings and no default report site: those live in the app, and an
/// extension reads nothing the app keeps about the person.
struct LookupScreen: View {
    let lookup: Lookup

    /// Wider than this, lines get too long to read.
    private static let widest: CGFloat = 640
    private static let report = "report"

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @AccessibilityFocusState private var onReport: Bool

    var body: some View {
        NavigationStack {
            ScrollViewReader { reader in
                ScrollView {
                    VStack(alignment: .leading, spacing: 12) { content }
                        .frame(maxWidth: Self.widest, alignment: .leading)
                        .frame(maxWidth: .infinity)
                        .padding(.top, 8)
                        .padding(.bottom, 40)
                }
                .onChange(of: lookup.reportsAsked) {
                    withAnimation(reduceMotion ? nil : .snappy(duration: 0.26)) { reader.scrollTo(Self.report, anchor: .top) }
                    onReport = true
                }
            }
            .sideRoom()
            .background(Look.ground)
            .navigationTitle(lookup.handed?.title ?? "")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button { lookup.done() } label: { Label(lookup.handed?.done ?? "Done", systemImage: "xmark") }
                }
            }
        }
        .tint(Look.tint)
        .environment(\.openURL, OpenURLAction { url in
            lookup.leave(for: url)
            return .handled
        })
        .overlay(alignment: .bottom) { JustDone(text: lookup.said, above: 24).padding(.horizontal, Look.side) }
    }

    @ViewBuilder
    private var content: some View {
        if let handed = lookup.handed {
            if let nothing = handed.nothing {
                nothingToCheck(nothing)
            } else if let app = handed.app, let answer = lookup.answer {
                VStack(alignment: .leading, spacing: 2) {
                    Text(verbatim: answer.name).font(.title2.weight(.bold)).foregroundStyle(Look.ink)
                    // An app no directory names and whose link gave no name is called by its ID already.
                    if app.sub != answer.name { Text(verbatim: app.sub).font(.footnote).foregroundStyle(Look.inkSoft) }
                }
                .accessibilityElement(children: .combine)
                .accessibilityAddTraits(.isHeader)
                .padding(.bottom, 4)
                .padding(.horizontal, 4)
                ReadingCard(eyebrow: answer.eyebrow, reading: answer.reading, spoken: lookup.words?.spoken(answer.reading.kind, tested: answer.reading.tested) ?? "") {
                    lookup.act("retry")
                }
                if let routes = lookup.routes {
                    reports(routes, close: handed.close).id(Self.report)
                } else {
                    OwnersCard(owners: answer.owners) { lookup.act("tried") }
                }
                SectionTitle(answer.sourcesTitle).padding(.top, 14).padding(.horizontal, 4)
                SourcesCard(sources: answer.sources, act: { lookup.act($0) })
                SharedSources(shared: answer.shared)
                VStack(alignment: .leading, spacing: 4) {
                    ForEach(answer.credits, id: \.self) { Text(verbatim: $0) }
                    Text(verbatim: handed.from).padding(.top, 6)
                }
                .font(.caption)
                .foregroundStyle(Look.inkFaint)
                .padding(.top, 10)
                .padding(.horizontal, 4)
            }
        }
    }

    private func nothingToCheck(_ nothing: Core.Handed.Nothing) -> some View {
        VStack(alignment: .leading, spacing: 5) {
            AnswerPlate(kind: "nothing", tested: false)
                .frame(maxWidth: 236)
                .frame(maxWidth: .infinity)
                .padding(.bottom, 13)
                .accessibilityHidden(true)
            Text(verbatim: nothing.word).font(.title.weight(.heavy)).foregroundStyle(Look.ink).accessibilityAddTraits(.isHeader)
            Text(verbatim: nothing.gloss).font(.subheadline).foregroundStyle(Look.ink.opacity(0.86))
            Text(verbatim: nothing.foot).font(.footnote).foregroundStyle(Look.inkSoft).padding(.top, 7)
        }
        .padding(18)
        .card(radius: 26)
    }

    /// Where a report can go, in place of what owners say. Here it is a card and not a sheet: the lookup is
    /// itself a sheet over another app.
    private func reports(_ routes: Core.Routes, close: String) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            HStack(alignment: .firstTextBaseline, spacing: 12) {
                Text(verbatim: routes.title)
                    .font(.headline)
                    .foregroundStyle(Look.ink)
                    .accessibilityAddTraits(.isHeader)
                    .accessibilityFocused($onReport)
                Spacer(minLength: 0)
                Button(close) { lookup.closeReport() }.buttonStyle(PlainAction())
            }
            Text(verbatim: routes.line).font(.footnote).foregroundStyle(Look.inkSoft)
            ReportRoutes(routes: routes, surface: Look.surfaceRaised, open: { lookup.openForm($0, copying: $1) })
        }
        .padding(16)
        .card(radius: 26)
    }
}
