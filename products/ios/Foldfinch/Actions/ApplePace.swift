import Foundation

/// How often Apple's App Store search and lookup are asked, across the whole app.
///
/// Apple states a limit of about twenty calls a minute for the two together (docs/providers.md). A
/// name looked up for Siri, the icons of the apps on screen and the names read from a person's
/// screenshots all count against it, so they are counted in one place. The app keeps a little under
/// the limit.
actor ApplePace {
    static let shared = ApplePace()

    /// The calls one minute may hold.
    private static let most = 18
    private static let minute: TimeInterval = 60

    /// When each call of the last minute was made, oldest first.
    private var calls: [Date] = []

    /// Takes room for one call now, or answers in how many seconds there is room for one.
    func take() -> TimeInterval? {
        let now = Date()
        calls.removeAll { now.timeIntervalSince($0) >= Self.minute }
        guard calls.count >= Self.most, let oldest = calls.first else {
            calls.append(now)
            return nil
        }
        return max(0.2, Self.minute - now.timeIntervalSince(oldest))
    }

    /// Waits until there is room for one call, and takes it. Answers false when the wait was given up.
    func turn() async -> Bool {
        while let wait = take() {
            do {
                try await Task.sleep(for: .seconds(wait))
            } catch {
                return false
            }
        }
        return true
    }

    /// Counts a call a person is waiting on, which is made whether or not there is room for it.
    func count() {
        if take() != nil { calls.append(Date()) }
    }

    /// Apple refused a call: nothing waits its turn for less than a minute from now.
    func refused() {
        calls = Array(repeating: Date(), count: Self.most)
    }
}
