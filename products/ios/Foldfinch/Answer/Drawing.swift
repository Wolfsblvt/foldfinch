import SwiftUI

/// The two drawings of an answer: the Duo's unfolded display, and how the app sits on it.
///
/// They are the drawings of `packages/web-section/src/draw.js`, line for line, on the same grids: 48 by 34
/// for the small one and 284 by 200 for the large. A drawing is solid only where a source says the app
/// was run on a device, and hollow otherwise. Its lines take the colour code; what is filled in stays in ink.
enum Drawing {
    /// The kinds whose frame is dashed: nothing was said about how the app looks.
    private static let dashed: Set<String> = ["mentioned", "listed", "unrecognized", "nothing"]

    /// The small drawing, on a grid 48 wide and 34 high.
    static func glyph(_ kind: String, tested: Bool, line: Color, in context: inout GraphicsContext) {
        let frame = Path(roundedRect: CGRect(x: 1, y: 1, width: 46, height: 32), cornerRadius: 7)
        context.stroke(frame, with: .color(line), style: StrokeStyle(lineWidth: 1.6, dash: dashed.contains(kind) ? [3, 3] : []))
        if !["disagree", "nothing", "trouble"].contains(kind) {
            context.stroke(segment(24, 2, 24, 32), with: .color(line.opacity(0.45)), style: StrokeStyle(lineWidth: 1, dash: [1.5, 2.5]))
        }

        /// A part of the display the app takes. Left open, it is a part the app only sometimes takes.
        func pane(_ x: CGFloat, _ width: CGFloat, open: Bool = false) {
            let path = Path(roundedRect: CGRect(x: x, y: 5, width: width, height: 24), cornerRadius: 3.5)
            if !open { context.fill(path, with: .color(tested ? Look.ink : line.opacity(0.1))) }
            context.stroke(path, with: .color(line), lineWidth: 1.5)
        }
        let round = StrokeStyle(lineWidth: 1.6, lineCap: .round, lineJoin: .round)

        switch kind {
        case "duo-specific":
            pane(5, 16)
            pane(27, 16)
        case "fills-display":
            pane(5, 38)
        case "letterboxed":
            pane(16.5, 15)
            context.stroke(segment(7, 24, 12, 10), with: .color(line.opacity(0.4)), style: round)
            context.stroke(segment(36, 24, 41, 10), with: .color(line.opacity(0.4)), style: round)
        case "partial":
            pane(5, 16)
            pane(30, 10, open: true)
        case "mentioned":
            context.stroke(bubble(CGRect(x: 12, y: 9.5, width: 24, height: 12), radius: 3, tailFrom: 24.5, tailTo: 19.5, drop: 4), with: .color(line), style: round)
        case "listed":
            for (y, length) in [(11.5, 20.0), (17.0, 20.0), (22.5, 11.0)] {
                context.stroke(segment(14, y, 14 + length, y), with: .color(line.opacity(0.4)), style: round)
            }
        case "unrecognized":
            for x in [17.0, 24.0, 31.0] {
                context.fill(Path(ellipseIn: CGRect(x: x - 1.8, y: 17 - 1.8, width: 3.6, height: 3.6)), with: .color(line))
            }
        case "nothing":
            context.draw(Text(verbatim: "?").font(.system(size: 15, weight: .bold)).foregroundStyle(line), at: CGPoint(x: 24, y: 17))
        case "disagree":
            context.draw(Text(verbatim: "≠").font(.system(size: 15, weight: .bold)).foregroundStyle(line), at: CGPoint(x: 24, y: 17))
        case "trouble":
            // Not an answer a source gives: something an owner saw go wrong.
            context.stroke(segment(24, 9, 24, 18.5), with: .color(line), style: round)
            context.fill(Path(ellipseIn: CGRect(x: 24 - 1.9, y: 24 - 1.9, width: 3.8, height: 3.8)), with: .color(line))
        default:
            break
        }
    }

    /// The large drawing, on a grid 284 wide and 200 high, with a plain sketch of a layout where the app sits.
    static func plate(_ kind: String, tested: Bool, line: Color, in context: inout GraphicsContext) {
        let width: CGFloat = 284, height: CGFloat = 200, half = width / 2
        let edge = StrokeStyle(lineWidth: 2.2)
        let paneFill = tested ? Look.ink : line.opacity(0.07)
        let stroke = tested ? Look.surface.opacity(0.9) : line.opacity(0.34)
        let block = tested ? Look.surface.opacity(0.92) : line.opacity(0.2)
        let thick = StrokeStyle(lineWidth: 5, lineCap: .round)

        let frame = Path(roundedRect: CGRect(x: 2, y: 2, width: width - 4, height: height - 4), cornerRadius: 24)
        context.stroke(frame, with: .color(line), style: StrokeStyle(lineWidth: 2.2, dash: dashed.contains(kind) ? [6, 6] : []))
        if !dashed.contains(kind) {
            context.stroke(segment(half, 3, half, height - 3), with: .color(line.opacity(0.5)), style: StrokeStyle(lineWidth: 1.6, dash: [3, 5]))
        }

        /// One part of the display the app takes.
        func pane(_ x: CGFloat, _ paneWidth: CGFloat) {
            let path = Path(roundedRect: CGRect(x: x, y: 14, width: paneWidth, height: height - 28), cornerRadius: 13)
            context.fill(path, with: .color(paneFill))
            context.stroke(path, with: .color(line), style: edge)
        }
        /// A plain sketch of a layout in a pane: a tile, a heading and lines.
        func sketch(_ x: CGFloat, _ paneWidth: CGFloat) {
            context.fill(Path(roundedRect: CGRect(x: x + 12, y: 28, width: 22, height: 22), cornerRadius: 6), with: .color(block))
            context.stroke(segment(x + 42, 34, x + 42 + min(paneWidth - 58, 70), 34), with: .color(stroke), style: thick)
            context.stroke(segment(x + 42, 44, x + 42 + min(paneWidth - 70, 44), 44), with: .color(stroke), style: thick)
            for row in 0..<5 {
                let y = CGFloat(70 + row * 22)
                context.stroke(segment(x + 12, y, x + paneWidth - 12 - (row % 2 == 1 ? 26 : 0), y), with: .color(stroke), style: thick)
            }
        }
        /// The part of the display the app leaves unused.
        func unused(_ rect: CGRect, radius: CGFloat) {
            let shape = Path(roundedRect: rect, cornerRadius: radius)
            context.drawLayer { layer in
                layer.clip(to: shape)
                layer.rotate(by: .degrees(-58))
                for x in stride(from: CGFloat(-420), through: 420, by: 9) {
                    layer.stroke(segment(x, -420, x, 420), with: .color(Look.hatch), lineWidth: 3)
                }
            }
        }

        switch kind {
        case "duo-specific":
            let paneWidth = half - 21, right = half + 7
            pane(14, paneWidth)
            sketch(14, paneWidth)
            pane(right, paneWidth)
            context.fill(Path(roundedRect: CGRect(x: right + 12, y: 28, width: paneWidth - 24, height: 62), cornerRadius: 8), with: .color(block))
            for row in 0..<3 {
                let y = CGFloat(106 + row * 22)
                context.stroke(segment(right + 12, y, right + paneWidth - 12 - (row == 2 ? 40 : 0), y), with: .color(stroke), style: thick)
            }
        case "fills-display":
            pane(14, width - 28)
            sketch(14, width - 28)
        case "letterboxed":
            // The app keeps the shape of the folded phone, in the middle, with the unused display either side.
            let paneWidth = ((width - 28) * 466 / 951).rounded(), x = ((width - paneWidth) / 2).rounded()
            unused(CGRect(x: 14, y: 14, width: x - 20, height: height - 28), radius: 11)
            unused(CGRect(x: x + paneWidth + 6, y: 14, width: x - 20, height: height - 28), radius: 11)
            pane(x, paneWidth)
            sketch(x, paneWidth)
        case "partial":
            pane(14, half - 21)
            sketch(14, half - 21)
            let other = CGRect(x: half + 7, y: 14, width: half - 21, height: height - 28)
            unused(other, radius: 13)
            context.stroke(Path(roundedRect: other, cornerRadius: 13), with: .color(line), style: StrokeStyle(lineWidth: 2.2, dash: [5, 5]))
        case "mentioned":
            context.stroke(
                bubble(CGRect(x: 78, y: 62, width: 128, height: 64), radius: 14, tailFrom: 144, tailTo: 118, drop: 22),
                with: .color(line), style: StrokeStyle(lineWidth: 2.2, lineJoin: .round))
        case "listed":
            let faint = StrokeStyle(lineWidth: 6, lineCap: .round)
            context.stroke(segment(70, 82, 214, 82), with: .color(line.opacity(0.4)), style: faint)
            context.stroke(segment(70, 108, 162, 108), with: .color(line.opacity(0.4)), style: faint)
        case "unrecognized":
            for dot in 0..<3 {
                let x = half - 26 + CGFloat(dot) * 26
                context.fill(Path(ellipseIn: CGRect(x: x - 6, y: height / 2 - 6, width: 12, height: 12)), with: .color(line.opacity(0.7)))
            }
        case "nothing":
            context.draw(Text(verbatim: "?").font(.system(size: 56, weight: .bold)).foregroundStyle(line.opacity(0.7)), at: CGPoint(x: half, y: height / 2))
        default:
            break
        }
    }

    private static func segment(_ fromX: CGFloat, _ fromY: CGFloat, _ toX: CGFloat, _ toY: CGFloat) -> Path {
        var path = Path()
        path.move(to: CGPoint(x: fromX, y: fromY))
        path.addLine(to: CGPoint(x: toX, y: toY))
        return path
    }

    /// A speech bubble: a rounded box with a tail under it, for support that was only said.
    private static func bubble(_ box: CGRect, radius: CGFloat, tailFrom: CGFloat, tailTo: CGFloat, drop: CGFloat) -> Path {
        var path = Path()
        path.move(to: CGPoint(x: box.minX + radius, y: box.minY))
        path.addLine(to: CGPoint(x: box.maxX - radius, y: box.minY))
        path.addArc(tangent1End: CGPoint(x: box.maxX, y: box.minY), tangent2End: CGPoint(x: box.maxX, y: box.minY + radius), radius: radius)
        path.addLine(to: CGPoint(x: box.maxX, y: box.maxY - radius))
        path.addArc(tangent1End: CGPoint(x: box.maxX, y: box.maxY), tangent2End: CGPoint(x: box.maxX - radius, y: box.maxY), radius: radius)
        path.addLine(to: CGPoint(x: tailFrom, y: box.maxY))
        path.addLine(to: CGPoint(x: tailTo, y: box.maxY + drop))
        path.addLine(to: CGPoint(x: tailTo, y: box.maxY))
        path.addLine(to: CGPoint(x: box.minX + radius, y: box.maxY))
        path.addArc(tangent1End: CGPoint(x: box.minX, y: box.maxY), tangent2End: CGPoint(x: box.minX, y: box.maxY - radius), radius: radius)
        path.addLine(to: CGPoint(x: box.minX, y: box.minY + radius))
        path.addArc(tangent1End: CGPoint(x: box.minX, y: box.minY), tangent2End: CGPoint(x: box.minX + radius, y: box.minY), radius: radius)
        path.closeSubpath()
        return path
    }
}

/// The small drawing, beside the word it stands for.
struct AnswerGlyph: View {
    let kind: String
    let tested: Bool
    var width: CGFloat = 30
    /// A colour for the lines other than the kind's own, where the drawing sits on a filled control.
    var tone: Color?

    @Environment(\.drawingsInColour) private var coloured

    var body: some View {
        let line = tone ?? (coloured ? Look.line(for: kind) : Look.ink)
        Canvas { context, size in
            context.scaleBy(x: size.width / 48, y: size.height / 34)
            Drawing.glyph(kind, tested: tested, line: line, in: &context)
        }
        .frame(width: width, height: width * 34 / 48)
        // The word is always written beside it.
        .accessibilityHidden(true)
    }
}

/// The picture that leads an answer.
struct AnswerPlate: View {
    let kind: String
    let tested: Bool

    @Environment(\.drawingsInColour) private var coloured

    var body: some View {
        let line = coloured ? Look.line(for: kind) : Look.ink
        Canvas { context, size in
            context.scaleBy(x: size.width / 284, y: size.height / 200)
            Drawing.plate(kind, tested: tested, line: line, in: &context)
        }
        .aspectRatio(284.0 / 200.0, contentMode: .fit)
        .accessibilityHidden(true)
    }
}
