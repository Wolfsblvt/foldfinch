import BackgroundTasks
import Foundation
import UIKit

/// The names read from a person's screenshots that no directory has, looked up in Apple's App Store search
/// as one piece of work that outlives the screen.
///
/// The page starts it when the person has chosen their screenshots, and asks how far it is. The names, what
/// Apple answered and the page's review are kept on the device in Application Support, so nothing found is
/// lost when the app is ended. When the person leaves the app, the system's continued-processing task lets
/// the work go on and shows them how far it is. When the app is closed from the app switcher, the system
/// ends the work without telling the app; it goes on from where it stopped the next time the app opens.
/// All of it is deleted when the apps are added or the person starts over.
///
/// The names wait their turn at the pace Apple states (`ApplePace`). A name only finds candidates; what the
/// person adds is matched by App Store ID.
@MainActor
final class NameLookups {
    static let shared = NameLookups(sample: Launch.sample)
    /// Fixed in docs/DECISIONS.md, and permitted in Info.plist under `BGTaskSchedulerPermittedIdentifiers`.
    nonisolated static let taskIdentifier = "com.wolfsblvt.foldfinch.names"

    /// One app Apple's search found for a name.
    struct Found: Codable {
        let id: Int
        let name: String
        let developer: String?
    }

    private struct Job: Codable {
        var id: String
        var names: [String]
        var answers: [String: [Found]]
        /// The names answered, in the order they were answered, so the page can ask for what is new.
        var order: [String]
        /// The page's review, as the page wrote it: the lines read and what the person changed.
        var review: String
        /// The person wants the rest asked, and it has neither finished nor been stopped.
        var going: Bool
        var problem: String?
        var retryAt: Date?
    }

    /// A long list of apps fits, with room to spare.
    private static let mostNames = 2000
    /// How often Apple refusing or not answering is tried again before the page is told.
    private static let tries = 3
    private static let title = "Adding apps from screenshots"

    private let sample: Bool
    private let file: URL
    private var job: Job?
    private var read = false
    /// Taken up after the app was ended while it was asking, until the page has read that once.
    private var resumed = false
    private var runner: Task<Void, Never>?
    private var turn = 0
    private var holding: UIBackgroundTaskIdentifier = .invalid

    /// - Parameter sample: Keep nothing and ask nobody. Used when a launch is a photograph.
    init(sample: Bool) {
        self.sample = sample
        let support = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        file = support.appendingPathComponent("Lookups", isDirectory: true).appendingPathComponent("names.json")
    }

    // MARK: What the page asks

    /// Starts looking up these names, keeping what was already answered for any of them.
    func start(names: [String], review: String) {
        guard !sample else { return }
        load()
        var wanted: [String] = []
        var seen = Set<String>()
        for said in names.prefix(Self.mostNames) {
            let name = String(said.prefix(80))
            if !name.isEmpty, seen.insert(name).inserted { wanted.append(name) }
        }
        cancelRunner()
        let before = job
        var answers: [String: [Found]] = [:]
        for name in wanted {
            if let had = before?.answers[name] { answers[name] = had }
        }
        let order = (before?.order ?? []).filter { answers[$0] != nil }
        job = Job(
            id: before?.id ?? UUID().uuidString, names: wanted, answers: answers, order: order,
            review: review, going: false, problem: nil, retryAt: nil)
        resumed = false
        go()
    }

    /// How far it is, with the answers from the count the page already has. The review only when asked
    /// for, as the page asks when it is drawn again.
    func status(from: Int, withReview: Bool = false) -> Any {
        load()
        guard let job else { return NSNull() }
        var answers: [[Any]] = []
        for name in job.order.dropFirst(max(0, from)) {
            var apps: [[String: Any]] = []
            for app in job.answers[name] ?? [] {
                apps.append(["id": app.id, "name": app.name, "developer": Self.orNull(app.developer)])
            }
            answers.append([name, apps])
        }
        var reply: [String: Any] = [
            "id": job.id, "total": job.names.count, "asked": job.order.count, "answers": answers,
            "running": runner != nil, "problem": Self.orNull(job.problem),
            "retryAt": Self.orNull(job.retryAt?.formatted(.iso8601)), "resumed": resumed, "review": NSNull(),
        ]
        if withReview {
            reply["review"] = job.review
            resumed = false
        }
        return reply
    }

    /// Keeps the page's review as the person changes it.
    func save(review: String) {
        load()
        guard job != nil else { return }
        job?.review = review
        write()
    }

    /// Asks the names not answered yet.
    func go() {
        guard !sample else { return }
        load()
        guard var going = job, runner == nil else { return }
        guard going.order.count < going.names.count else {
            going.going = false
            job = going
            write()
            return
        }
        going.going = true
        going.problem = nil
        going.retryAt = nil
        job = going
        write()
        turn += 1
        let mine = turn
        runner = Task { [weak self] in await self?.run(mine) }
        holdInBackground()
        continueInBackground()
    }

    /// The person stopped it. What was found stays.
    func stop() {
        load()
        cancelRunner()
        if job != nil {
            job?.going = false
            job?.problem = "stopped"
            job?.retryAt = nil
            write()
        }
        finished(success: false)
    }

    /// The apps were added, or the person started over: nothing of it is kept.
    func end() {
        cancelRunner()
        job = nil
        read = true
        resumed = false
        try? FileManager.default.removeItem(at: file)
        finished(success: false)
    }

    // MARK: Asking

    private func run(_ mine: Int) async {
        while turn == mine, let current = job, let name = current.names.first(where: { current.answers[$0] == nil }) {
            guard let apps = await ask(name, mine), turn == mine else { return }
            job?.answers[name] = apps.map { Found(id: $0.id, name: $0.name, developer: $0.developer) }
            job?.order.append(name)
            write()
            report()
        }
        guard turn == mine else { return }
        runner = nil
        job?.going = false
        write()
        finished(success: true)
    }

    /// One name, at Apple's pace. Apple refusing, or not answering, is tried again a few times, later each
    /// time, and the page shows when. Nil when the asking was stopped, or given up for now.
    private func ask(_ name: String, _ mine: Int) async -> [StoreApp]? {
        var tries = 0
        while true {
            let answer = await AppSearch.shared.apps(listed: name)
            guard turn == mine, !Task.isCancelled else { return nil }
            let seconds: Int
            switch answer {
            case .apps(let apps):
                if job?.problem != nil {
                    job?.problem = nil
                    job?.retryAt = nil
                }
                return apps
            case .wait:
                job?.problem = "wait"
                seconds = 60
            case .unreachable:
                job?.problem = "unreachable"
                seconds = 15
            }
            tries += 1
            guard tries <= Self.tries else {
                // Given up for now. What was found stays, and the page offers to try again.
                runner = nil
                job?.going = false
                job?.retryAt = nil
                write()
                finished(success: false)
                return nil
            }
            job?.retryAt = Date().addingTimeInterval(TimeInterval(seconds * tries))
            write()
            do {
                try await Task.sleep(for: .seconds(seconds * tries))
            } catch {
                return nil
            }
            guard turn == mine else { return nil }
        }
    }

    private func cancelRunner() {
        turn += 1
        runner?.cancel()
        runner = nil
    }

    // MARK: Going on in the background

    /// Registers what runs when the system lets the looking up go on in the background. Once, at launch.
    nonisolated static func register() {
        _ = BGTaskScheduler.shared.register(forTaskWithIdentifier: taskIdentifier, using: nil) { task in
            guard let continued = task as? BGContinuedProcessingTask else {
                task.setTaskCompleted(success: false)
                return
            }
            continued.expirationHandler = {
                ContinuedTask.shared.finish(success: false)
                Task { @MainActor in NameLookups.shared.expired() }
            }
            ContinuedTask.shared.attach(continued)
            Task { @MainActor in NameLookups.shared.attached() }
        }
    }

    /// Asks the system to let the looking up go on when the person leaves the app, and to show how far it
    /// is. Only a person's own action may ask, so it is asked when they start or resume it, in front.
    private func continueInBackground() {
        guard UIApplication.shared.applicationState == .active, !ContinuedTask.shared.held, let job else {
            report()
            return
        }
        let request = BGContinuedProcessingTaskRequest(
            identifier: Self.taskIdentifier, title: Self.title, subtitle: Self.subtitle(of: job))
        // Now or not at all: a hold that starts later has nothing left to hold.
        request.strategy = .fail
        do {
            try BGTaskScheduler.shared.submit(request)
            ContinuedTask.shared.submitted()
        } catch {
            // The system has no room for it now. The short hold below still covers a quick switch away.
        }
    }

    /// The system's ordinary short hold on an app the person just left, while there is no longer one.
    private func holdInBackground() {
        guard holding == .invalid else { return }
        holding = UIApplication.shared.beginBackgroundTask(withName: Self.title) {
            MainActor.assumeIsolated { NameLookups.shared.letGo() }
        }
    }

    private func letGo() {
        guard holding != .invalid else { return }
        UIApplication.shared.endBackgroundTask(holding)
        holding = .invalid
    }

    private func finished(success: Bool) {
        ContinuedTask.shared.finish(success: success)
        letGo()
    }

    /// The system's task arrived. A lookup that ended meanwhile ends it at once.
    fileprivate func attached() {
        if runner == nil {
            ContinuedTask.shared.finish(success: true)
        } else {
            report()
        }
    }

    /// The system ended its task, or the person stopped it from the system's progress. With the app in
    /// front it goes on; behind, it stops, keeping what was found, and the page offers to go on.
    fileprivate func expired() {
        guard UIApplication.shared.applicationState != .active else { return }
        stop()
    }

    private func report() {
        guard let job else { return }
        ContinuedTask.shared.report(
            done: job.order.count, total: job.names.count, title: Self.title, subtitle: Self.subtitle(of: job))
    }

    private static func subtitle(of job: Job) -> String {
        "\(job.order.count) of \(job.names.count) names looked up"
    }

    // MARK: Kept on the device

    private func load() {
        guard !read else { return }
        read = true
        guard !sample, let data = try? Data(contentsOf: file), var kept = try? JSONDecoder().decode(Job.self, from: data)
        else { return }
        // It was going when the app was ended: closed by the person, or ended by the system. It goes on
        // from here when the page asks.
        if kept.going {
            resumed = true
            kept.going = false
            kept.problem = nil
            kept.retryAt = nil
        }
        job = kept
    }

    private func write() {
        guard !sample, let job else { return }
        do {
            var folder = file.deletingLastPathComponent()
            try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
            // It lasts until the apps are added, so it has no place in a backup.
            var values = URLResourceValues()
            values.isExcludedFromBackup = true
            try? folder.setResourceValues(values)
            try JSONEncoder().encode(job).write(to: file, options: .atomic)
        } catch {
            // Kept in memory all the same. Only an app ended before the next write would lose the latest.
        }
    }

    private static func orNull(_ value: String?) -> Any {
        if let value { return value }
        return NSNull()
    }
}

/// The system's continued-processing task while names are looked up: it keeps the app going when the
/// person leaves it, and shows them how far it is. The system hands it over on a queue of its own, so it is
/// kept behind a lock.
private final class ContinuedTask: @unchecked Sendable {
    static let shared = ContinuedTask()

    private let lock = NSLock()
    private var task: BGContinuedProcessingTask?
    private var asked = false

    /// Asked for, or running.
    var held: Bool { lock.withLock { asked || task != nil } }

    func submitted() { lock.withLock { asked = true } }

    func attach(_ task: BGContinuedProcessingTask) {
        lock.withLock {
            self.task = task
            asked = false
        }
    }

    func report(done: Int, total: Int, title: String, subtitle: String) {
        lock.withLock {
            guard let task else { return }
            task.progress.totalUnitCount = Int64(total)
            task.progress.completedUnitCount = Int64(done)
            task.updateTitle(title, subtitle: subtitle)
        }
    }

    func finish(success: Bool) {
        let ending: BGContinuedProcessingTask? = lock.withLock {
            defer {
                task = nil
                asked = false
            }
            return task
        }
        ending?.setTaskCompleted(success: success)
    }
}
