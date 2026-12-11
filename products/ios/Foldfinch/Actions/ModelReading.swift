import Foundation
import FoundationModels

/// What Apple's on-device model makes of a sentence the phrases could not place.
///
/// A person may answer "What do you see?" in words no phrase holds. The model on the device reads such
/// a sentence and may answer only with one of the six, or that it is unsure. Whatever it answers is
/// said back before anything is kept, so it never decides alone.
///
/// Nothing leaves the device for this. `SystemLanguageModel.default` is the model that is on the
/// device, and no other model is ever chosen here.
enum ModelReading: Sendable, Equatable {
    /// The one of the six the model says the sentence describes.
    case pick(Sighting)
    /// The model cannot say which.
    case unsure
    /// The model gave no answer. The person is shown nothing about it: the six are offered as without it.
    case unanswered(Why)

    enum Why: Sendable {
        /// Turned off in this build; see `Switches.modelReadsSentences`.
        case off
        /// The device has no such model.
        case notEligible
        /// Apple Intelligence is turned off in the system's settings.
        case notEnabled
        /// The model is still being downloaded or prepared.
        case notReady
        /// It took longer than `ModelReader.within`.
        case slow
        /// It would not answer this sentence.
        case declined
        /// Anything else, a limit on background use among them.
        case failed
    }

    /// The choice to say back, when there is one.
    var pick: Sighting? {
        if case .pick(let saw) = self { return saw }
        return nil
    }

    /// What a photograph of a build says came of asking. A person using the action is shown none of it.
    var forPhotograph: String {
        switch self {
        case .pick(let saw): "It reads “\(saw.word)”."
        case .unsure: "It cannot say which."
        case .unanswered(.off): "Not asked: turned off in this build."
        case .unanswered(.notEligible): "Not asked: this device has no on-device model."
        case .unanswered(.notEnabled): "Not asked: Apple Intelligence is turned off here."
        case .unanswered(.notReady): "Not asked: the model is not ready here yet."
        case .unanswered(.slow): "No answer in time."
        case .unanswered(.declined): "It would not answer."
        case .unanswered(.failed): "No answer."
        }
    }
}

/// The form the model answers in: the id of one of the six, or "unsure". It can produce nothing else.
@Generable
struct ModelAnswer {
    @Guide(description: "The id of the one description the sentence fits, or unsure.", .anyOf(["bars", "fills", "made", "stretched", "cutoff", "crashes", "unsure"]))
    var fits: String
}

/// Asks the on-device model which of the six a sentence means.
enum ModelReader {
    /// How long a sentence waits for the model. Past this the six are offered, as without it. The
    /// person hears nothing from the app meanwhile: the system shows that it is still working.
    static let within: Duration = .seconds(4)

    /// What the model is told once: the six, in the words a person is shown, and when to be unsure.
    static var instructions: String {
        let six = Sighting.allCases.map { "\($0.rawValue): \($0.word). \($0.gloss)" }.joined(separator: "\n")
        return """
            You sort one sentence. A person looks at an app on an iPhone Duo, a folding iPhone, opened to its \
            large inner display. Asked what they see, they answer in their own words. Decide which one of \
            these descriptions their sentence fits.

            \(six)

            Answer with the id of the one that fits. Answer unsure when the sentence fits none of them, \
            or fits two of them equally well. A wrong answer is worse than unsure.
            """
    }

    /// Why the model cannot be asked now, or nothing when it can.
    static func unavailable() -> ModelReading.Why? {
        guard Switches.modelReadsSentences else { return .off }
        guard case .unavailable(let reason) = SystemLanguageModel.default.availability else { return nil }
        switch reason {
        case .deviceNotEligible: return .notEligible
        case .appleIntelligenceNotEnabled: return .notEnabled
        case .modelNotReady: return .notReady
        default: return .failed
        }
    }

    /// A session that knows the six, with the model asked for ahead of the sentence. It is made when the
    /// question is asked, so the model loads while the person listens and speaks.
    static func ready() -> LanguageModelSession? {
        guard unavailable() == nil else { return nil }
        let session = LanguageModelSession(instructions: instructions)
        session.prewarm()
        return session
    }

    /// What the model makes of a sentence, within `within`.
    ///
    /// - Parameter session: The session made ready for this question, when there is one.
    static func read(_ sentence: String, with session: LanguageModelSession?) async -> ModelReading {
        if let why = unavailable() { return .unanswered(why) }
        let session = session ?? LanguageModelSession(instructions: instructions)
        return await withCheckedContinuation { (done: CheckedContinuation<ModelReading, Never>) in
            let once = Once(done)
            let work = Task { await once.finish(await ask(session, sentence)) }
            Task {
                try? await Task.sleep(for: within)
                work.cancel()
                await once.finish(.unanswered(.slow))
            }
        }
    }

    private static func ask(_ session: LanguageModelSession, _ sentence: String) async -> ModelReading {
        do {
            // The likeliest answer every time, so the same sentence is read the same way twice.
            let answer = try await session.respond(
                to: "The person says: “\(sentence)”", generating: ModelAnswer.self, options: GenerationOptions(sampling: .greedy))
            guard let saw = Sighting(rawValue: answer.content.fits) else { return .unsure }
            return .pick(saw)
        } catch let error as LanguageModelSession.GenerationError {
            switch error {
            case .guardrailViolation, .refusal: return .unanswered(.declined)
            default: return .unanswered(.failed)
            }
        } catch {
            return .unanswered(.failed)
        }
    }

    /// Hands back the first of two answers, the model's or the clock's, and drops the other.
    private actor Once {
        private var done: CheckedContinuation<ModelReading, Never>?

        init(_ done: CheckedContinuation<ModelReading, Never>) {
            self.done = done
        }

        func finish(_ reading: ModelReading) {
            done?.resume(returning: reading)
            done = nil
        }
    }
}
