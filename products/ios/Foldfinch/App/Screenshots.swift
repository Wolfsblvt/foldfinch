import PhotosUI
import SwiftUI
import UIKit
import UniformTypeIdentifiers
import Vision

/// Reading the text of screenshots a person chooses, so the page can find the names of their apps.
///
/// The person chooses the pictures in the system's own photo picker. It runs outside the app: the app
/// asks for no access to the photo library and is handed only what was chosen. Each picture is read on
/// the device by the system's text recognition, one after the other, and let go. A picture is never
/// written anywhere by the app and never leaves the device.
///
/// What the core gets is each picture's lines of text with where they sit. Which of those lines are
/// the list of apps is decided there, in packages/plain-answer/src/shots.js, where it is tested.
enum Screenshots {
    /// One line of text, with its box as parts of the picture's width and height, from the top left.
    struct Line: Sendable {
        let text: String
        let x: Double
        let y: Double
        let width: Double
        let height: Double
    }

    /// What was read in one picture. `aspect` is its width over its height, where the picture could be opened.
    struct Picture: Sendable {
        let aspect: Double?
        let lines: [Line]

        static let unread = Picture(aspect: nil, lines: [])
    }

    /// How many pictures one choice may hold. A long list of apps is a dozen screenshots.
    static let most = 40
    /// A screenshot is a few megabytes. Anything much larger is not read.
    private static let largest = 40 * 1024 * 1024
    private static let mostLines = 400

    /// Reads the pictures a person chose, in the order they chose them. A picture that cannot be
    /// loaded keeps its place and has no lines.
    @MainActor
    static func read(_ chosen: [NSItemProvider]) async -> [Picture] {
        var pictures: [Picture] = []
        for provider in chosen.prefix(most) {
            let data = await withCheckedContinuation { (continuation: CheckedContinuation<Data?, Never>) in
                _ = provider.loadDataRepresentation(forTypeIdentifier: UTType.image.identifier) { @Sendable data, _ in
                    continuation.resume(returning: data)
                }
            }
            guard let data, data.count <= largest else {
                pictures.append(.unread)
                continue
            }
            // Reading takes a moment for each picture, so it happens away from the screen's own thread.
            pictures.append(await Task.detached(priority: .userInitiated) { Screenshots.text(in: data) }.value)
        }
        return pictures
    }

    /// Reads the pictures a person chose in the system's photo picker as SwiftUI shows it, in the order
    /// they chose them. As with the picker above, the app is handed only what was chosen.
    @MainActor
    static func read(_ chosen: [PhotosPickerItem]) async -> [Picture] {
        var pictures: [Picture] = []
        for item in chosen.prefix(most) {
            guard let data = try? await item.loadTransferable(type: Data.self), data.count <= largest else {
                pictures.append(.unread)
                continue
            }
            pictures.append(await Task.detached(priority: .userInitiated) { Screenshots.text(in: data) }.value)
        }
        return pictures
    }

    /// What was read in each picture, as the core takes it: lines of text, each with its box.
    static func found(_ pictures: [Picture]) -> [[String: Any]] {
        pictures.map { picture in
            let lines: [[String: Any]] = picture.lines.map { ["text": $0.text, "x": $0.x, "y": $0.y, "w": $0.width, "h": $0.height] }
            var entry: [String: Any] = ["lines": lines, "aspect": NSNull()]
            if let aspect = picture.aspect { entry["aspect"] = aspect }
            return entry
        }
    }

    /// The lines of text in one picture, as the system's text recognition finds them.
    ///
    /// Names of apps are not words of a language, so nothing is corrected towards a dictionary.
    static func text(in data: Data) -> Picture {
        guard let size = UIImage(data: data)?.size, size.width > 0, size.height > 0 else { return .unread }
        let request = VNRecognizeTextRequest()
        request.recognitionLevel = .accurate
        request.usesLanguageCorrection = false
        request.automaticallyDetectsLanguage = true
        let handler = VNImageRequestHandler(data: data, options: [:])
        do {
            try handler.perform([request])
        } catch {
            return Picture(aspect: Double(size.width / size.height), lines: [])
        }
        var lines: [Line] = []
        for found in (request.results ?? []).prefix(mostLines) {
            guard let best = found.topCandidates(1).first else { continue }
            // The system measures a box from the bottom left. The page reads from the top.
            let box = found.boundingBox
            lines.append(Line(
                text: String(best.string.prefix(120)), x: Double(box.minX), y: Double(1 - box.maxY),
                width: Double(box.width), height: Double(box.height)))
        }
        return Picture(aspect: Double(size.width / size.height), lines: lines)
    }

    // MARK: A photograph

    /// Draws made-up screens and reads them back, for a launch that is a photograph: nobody is there to
    /// choose pictures, and the reading should still be the real one.
    ///
    /// Each screen is its width over its height and its pieces of text, each with where it starts and
    /// how tall it is as parts of the screen. Anything else in what the page sent is left out.
    @MainActor
    static func drawn(_ screens: [[String: Any]]) async -> [Picture] {
        var pictures: [Picture] = []
        for screen in screens.prefix(8) {
            let aspect = (screen["aspect"] as? NSNumber)?.doubleValue ?? 0
            guard aspect > 0.3, aspect < 3 else {
                pictures.append(.unread)
                continue
            }
            let width = 1200.0, height = (width / aspect).rounded()
            let format = UIGraphicsImageRendererFormat()
            format.scale = 1
            format.opaque = true
            let renderer = UIGraphicsImageRenderer(size: CGSize(width: width, height: height), format: format)
            let texts = (screen["texts"] as? [[String: Any]] ?? []).prefix(120)
            let data = renderer.pngData { context in
                UIColor.white.setFill()
                context.fill(CGRect(x: 0, y: 0, width: width, height: height))
                for item in texts {
                    guard let text = item["text"] as? String, !text.isEmpty, text.count <= 60,
                        let x = (item["x"] as? NSNumber)?.doubleValue, x >= 0, x < 1,
                        let y = (item["y"] as? NSNumber)?.doubleValue, y >= 0, y < 1,
                        let tall = (item["size"] as? NSNumber)?.doubleValue, tall > 0.004, tall < 0.1
                    else { continue }
                    // A line of the system's face is about a fifth taller than its point size.
                    let font = UIFont.systemFont(ofSize: tall * height / 1.2)
                    (text as NSString).draw(
                        at: CGPoint(x: x * width, y: y * height),
                        withAttributes: [.font: font, .foregroundColor: UIColor.black])
                }
            }
            pictures.append(await Task.detached(priority: .userInitiated) { Screenshots.text(in: data) }.value)
        }
        return pictures
    }

    // MARK: Choosing

    /// Shows the system's photo picker and waits for the person's choice.
    @MainActor
    final class Chooser: NSObject, UIAdaptivePresentationControllerDelegate {
        private var waiting: CheckedContinuation<[Picture]?, Never>?

        /// The pictures the person chose, read. Nothing when they chose none, or when the picker
        /// cannot be shown.
        func choose(over view: UIView?) async -> [Picture]? {
            guard waiting == nil, let view, var presenter = view.window?.rootViewController else { return nil }
            while let above = presenter.presentedViewController { presenter = above }
            // Without a photo library named, the picker hands over only what the person chooses.
            var configuration = PHPickerConfiguration()
            configuration.filter = .images
            configuration.selectionLimit = Screenshots.most
            configuration.selection = .ordered
            let picker = PHPickerViewController(configuration: configuration)
            picker.delegate = self
            // Swiping the picker away is choosing nothing.
            picker.presentationController?.delegate = self
            return await withCheckedContinuation { continuation in
                waiting = continuation
                presenter.present(picker, animated: true)
            }
        }

        private func finish(_ pictures: [Picture]?) {
            waiting?.resume(returning: pictures)
            waiting = nil
        }

        func presentationControllerDidDismiss(_ presentationController: UIPresentationController) {
            finish(nil)
        }
    }
}

extension Screenshots.Chooser: @preconcurrency PHPickerViewControllerDelegate {
    func picker(_ picker: PHPickerViewController, didFinishPicking results: [PHPickerResult]) {
        picker.dismiss(animated: true)
        let chosen = results.map(\.itemProvider)
        guard !chosen.isEmpty else { return finish(nil) }
        Task { finish(await Screenshots.read(chosen)) }
    }
}
