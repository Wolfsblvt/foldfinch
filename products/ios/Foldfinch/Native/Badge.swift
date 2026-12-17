import Foundation
import SwiftUI

/// Apple's "Download on the App Store" badge, drawn from the SVG Apple's server hands out.
///
/// iOS has no public way to draw SVG data, and the badge must not be altered or kept in this repository.
/// Apple's badge is a handful of filled paths, so those are drawn here exactly as they are. Anything this
/// reader does not know, such as a transform, a gradient or another element, means no badge: the app then
/// shows no icons, as it does while it holds no badge. See docs/providers.md.
struct BadgeDrawing {
    struct Shape {
        let path: Path
        let fill: Color
    }

    /// The badge's own box, from its `viewBox`.
    let box: CGRect
    let shapes: [Shape]

    /// Reads the badge, or nothing when it is not the plain filled paths this reader draws.
    static func read(_ data: Data) -> BadgeDrawing? {
        let reader = Reader()
        let parser = XMLParser(data: data)
        parser.delegate = reader
        guard parser.parse(), !reader.refused, let box = reader.box, box.width > 0, box.height > 0, !reader.shapes.isEmpty
        else { return nil }
        return BadgeDrawing(box: box, shapes: reader.shapes)
    }

    /// Reads a badge the icon store hands out as `data:image/svg+xml;base64,…`.
    static func read(dataAddress text: String) -> BadgeDrawing? {
        guard text.hasPrefix("data:image/svg+xml;base64,"),
            let data = Data(base64Encoded: String(text.dropFirst("data:image/svg+xml;base64,".count)))
        else { return nil }
        return read(data)
    }

    private final class Reader: NSObject, XMLParserDelegate {
        var box: CGRect?
        var shapes: [Shape] = []
        var refused = false
        /// Elements whose text is a title or a description: kept out of the drawing, not refused.
        private var quiet = 0

        private static let known: [String: Set<String>] = [
            "svg": ["id", "xmlns", "width", "height", "viewBox", "version", "xmlns:xlink"],
            "g": ["id", "data-name"],
            "path": ["id", "data-name", "d", "style", "fill"],
            "title": ["id"],
            "desc": ["id"],
        ]

        func parser(_ parser: XMLParser, didStartElement element: String, namespaceURI: String?, qualifiedName: String?,
            attributes: [String: String] = [:]) {
            guard let allowed = Self.known[element], Set(attributes.keys).isSubset(of: allowed) else { return refuse(parser) }
            switch element {
            case "svg":
                let numbers = (attributes["viewBox"] ?? "").split(whereSeparator: { $0 == " " || $0 == "," }).compactMap { Double($0) }
                guard box == nil, numbers.count == 4 else { return refuse(parser) }
                box = CGRect(x: numbers[0], y: numbers[1], width: numbers[2], height: numbers[3])
            case "path":
                guard quiet == 0, let d = attributes["d"], let path = PathData.path(d),
                    let fill = Self.fill(style: attributes["style"], fill: attributes["fill"])
                else { return refuse(parser) }
                shapes.append(Shape(path: path, fill: fill))
            case "title", "desc":
                quiet += 1
            default:
                break
            }
        }

        func parser(_ parser: XMLParser, didEndElement element: String, namespaceURI: String?, qualifiedName: String?) {
            if element == "title" || element == "desc" { quiet -= 1 }
        }

        private func refuse(_ parser: XMLParser) {
            refused = true
            parser.abortParsing()
        }

        /// A fill given as `fill: #rrggbb` in a style, as a `fill` attribute, or none, which SVG reads as black.
        private static func fill(style: String?, fill: String?) -> Color? {
            var said = fill
            if let style {
                let parts = style.split(separator: ";").map { $0.trimmingCharacters(in: .whitespaces) }.filter { !$0.isEmpty }
                for part in parts {
                    let pair = part.split(separator: ":", maxSplits: 1).map { $0.trimmingCharacters(in: .whitespaces) }
                    guard pair.count == 2, pair[0] == "fill" else { return nil }
                    said = pair[1]
                }
            }
            guard let said else { return .black }
            return colour(said)
        }

        private static func colour(_ text: String) -> Color? {
            guard text.hasPrefix("#") else { return nil }
            var hex = String(text.dropFirst())
            if hex.count == 3 { hex = hex.map { "\($0)\($0)" }.joined() }
            guard hex.count == 6, let value = UInt32(hex, radix: 16) else { return nil }
            return Color(red: Double((value >> 16) & 0xFF) / 255, green: Double((value >> 8) & 0xFF) / 255,
                blue: Double(value & 0xFF) / 255)
        }
    }
}

/// The path data of one SVG `d` attribute: moves, lines, cubic curves, arcs and closes, absolute and relative.
private enum PathData {
    static func path(_ text: String) -> Path? {
        var scanner = Cursor(Array(text.utf8))
        var path = Path()
        var current = CGPoint.zero
        var start = CGPoint.zero
        /// The second control point of the last cubic, for a smooth curve after it.
        var lastControl: CGPoint?
        var command: UInt8?

        while true {
            scanner.skipSeparators()
            if scanner.atEnd { break }
            if let letter = scanner.letter() {
                command = letter
            } else if command == nil {
                return nil
            }
            guard let letter = command else { return nil }
            let relative = letter >= 97
            let base = relative ? current : .zero
            func point() -> CGPoint? {
                guard let x = scanner.number(), let y = scanner.number() else { return nil }
                return CGPoint(x: base.x + x, y: base.y + y)
            }

            switch letter {
            case UInt8(ascii: "M"), UInt8(ascii: "m"):
                guard let to = point() else { return nil }
                path.move(to: to)
                current = to
                start = to
                lastControl = nil
                // Further pairs after a move are lines.
                command = relative ? UInt8(ascii: "l") : UInt8(ascii: "L")
            case UInt8(ascii: "L"), UInt8(ascii: "l"):
                guard let to = point() else { return nil }
                path.addLine(to: to)
                current = to
                lastControl = nil
            case UInt8(ascii: "H"), UInt8(ascii: "h"):
                guard let x = scanner.number() else { return nil }
                current = CGPoint(x: relative ? current.x + x : x, y: current.y)
                path.addLine(to: current)
                lastControl = nil
            case UInt8(ascii: "V"), UInt8(ascii: "v"):
                guard let y = scanner.number() else { return nil }
                current = CGPoint(x: current.x, y: relative ? current.y + y : y)
                path.addLine(to: current)
                lastControl = nil
            case UInt8(ascii: "C"), UInt8(ascii: "c"):
                guard let one = point(), let two = point(), let to = point() else { return nil }
                path.addCurve(to: to, control1: one, control2: two)
                current = to
                lastControl = two
            case UInt8(ascii: "S"), UInt8(ascii: "s"):
                guard let two = point(), let to = point() else { return nil }
                let one = lastControl.map { CGPoint(x: 2 * current.x - $0.x, y: 2 * current.y - $0.y) } ?? current
                path.addCurve(to: to, control1: one, control2: two)
                current = to
                lastControl = two
            case UInt8(ascii: "A"), UInt8(ascii: "a"):
                guard let rx = scanner.number(), let ry = scanner.number(), let turn = scanner.number(),
                    let large = scanner.flag(), let sweep = scanner.flag(), let to = point()
                else { return nil }
                Arc.add(to: &path, from: current, to: to, rx: rx, ry: ry, degrees: turn, large: large, sweep: sweep)
                current = to
                lastControl = nil
            case UInt8(ascii: "Z"), UInt8(ascii: "z"):
                path.closeSubpath()
                current = start
                lastControl = nil
                command = nil
            default:
                return nil
            }
        }
        return path
    }

    struct Cursor {
        let bytes: [UInt8]
        var at = 0

        init(_ bytes: [UInt8]) {
            self.bytes = bytes
        }

        var atEnd: Bool { at >= bytes.count }

        mutating func skipSeparators() {
            while at < bytes.count, [32, 9, 10, 13, 44].contains(bytes[at]) { at += 1 }
        }

        /// A command letter, if one is next.
        mutating func letter() -> UInt8? {
            guard at < bytes.count else { return nil }
            let byte = bytes[at]
            let isLetter = (65...90).contains(byte) || (97...122).contains(byte)
            // An exponent's "e" only ever follows a number, so a letter here is a command.
            guard isLetter, byte != UInt8(ascii: "e"), byte != UInt8(ascii: "E") else { return nil }
            at += 1
            return byte
        }

        /// One number: a sign, digits, a point and digits, and an exponent. A second point starts the next number.
        mutating func number() -> Double? {
            skipSeparators()
            let first = at
            if at < bytes.count, bytes[at] == 43 || bytes[at] == 45 { at += 1 }
            var digits = 0
            while at < bytes.count, (48...57).contains(bytes[at]) { at += 1; digits += 1 }
            if at < bytes.count, bytes[at] == 46 {
                at += 1
                while at < bytes.count, (48...57).contains(bytes[at]) { at += 1; digits += 1 }
            }
            guard digits > 0 else {
                at = first
                return nil
            }
            if at < bytes.count, bytes[at] == 101 || bytes[at] == 69 {
                let mark = at
                at += 1
                if at < bytes.count, bytes[at] == 43 || bytes[at] == 45 { at += 1 }
                var power = 0
                while at < bytes.count, (48...57).contains(bytes[at]) { at += 1; power += 1 }
                if power == 0 { at = mark }
            }
            return Double(String(decoding: bytes[first..<at], as: UTF8.self))
        }

        /// An arc's flag, which may stand right against the next number, as in `a1,1,0,0,1,2,3` or `a1 1 0 012 3`.
        mutating func flag() -> Bool? {
            skipSeparators()
            guard at < bytes.count, bytes[at] == 48 || bytes[at] == 49 else { return nil }
            defer { at += 1 }
            return bytes[at] == 49
        }
    }
}

/// An SVG arc, as the cubic curves that draw it, following the SVG specification's conversion to a centre.
private enum Arc {
    static func add(to path: inout Path, from: CGPoint, to: CGPoint, rx radiusX: Double, ry radiusY: Double, degrees: Double,
        large: Bool, sweep: Bool) {
        guard from != to else { return }
        var rx = abs(radiusX)
        var ry = abs(radiusY)
        guard rx > 0, ry > 0 else {
            path.addLine(to: to)
            return
        }
        let fromX = Double(from.x), fromY = Double(from.y), toX = Double(to.x), toY = Double(to.y)
        let phi = degrees * Double.pi / 180
        let cosPhi = cos(phi)
        let sinPhi = sin(phi)
        let dx = (fromX - toX) / 2
        let dy = (fromY - toY) / 2
        let x1 = cosPhi * dx + sinPhi * dy
        let y1 = cosPhi * dy - sinPhi * dx

        let lambda = (x1 * x1) / (rx * rx) + (y1 * y1) / (ry * ry)
        if lambda > 1 {
            let grow = lambda.squareRoot()
            rx *= grow
            ry *= grow
        }
        let rx2 = rx * rx
        let ry2 = ry * ry
        let numerator = rx2 * ry2 - rx2 * y1 * y1 - ry2 * x1 * x1
        let denominator = rx2 * y1 * y1 + ry2 * x1 * x1
        var factor = (max(0, numerator) / denominator).squareRoot()
        if large == sweep { factor = -factor }
        let centreXPrime = factor * rx * y1 / ry
        let centreYPrime = -factor * ry * x1 / rx
        let centreX = cosPhi * centreXPrime - sinPhi * centreYPrime + (fromX + toX) / 2
        let centreY = sinPhi * centreXPrime + cosPhi * centreYPrime + (fromY + toY) / 2

        let startX = (x1 - centreXPrime) / rx
        let startY = (y1 - centreYPrime) / ry
        let endX = (-x1 - centreXPrime) / rx
        let endY = (-y1 - centreYPrime) / ry
        let startAngle = atan2(startY, startX)
        var delta = atan2(startX * endY - startY * endX, startX * endX + startY * endY)
        if !sweep, delta > 0 { delta -= 2 * Double.pi }
        if sweep, delta < 0 { delta += 2 * Double.pi }

        // No piece turns more than a quarter, where one cubic stays close to the ellipse.
        let pieces = max(1, Int((abs(delta) / (Double.pi / 2)).rounded(.up)))
        let step = delta / Double(pieces)
        let handle = 4.0 / 3.0 * tan(step / 4)
        var theta = startAngle
        for index in 0..<pieces {
            let a = Ellipse(centreX: centreX, centreY: centreY, rx: rx, ry: ry, cosPhi: cosPhi, sinPhi: sinPhi, angle: theta)
            let b = Ellipse(centreX: centreX, centreY: centreY, rx: rx, ry: ry, cosPhi: cosPhi, sinPhi: sinPhi, angle: theta + step)
            let one = CGPoint(x: a.x + handle * a.slopeX, y: a.y + handle * a.slopeY)
            let two = CGPoint(x: b.x - handle * b.slopeX, y: b.y - handle * b.slopeY)
            let end = index == pieces - 1 ? to : CGPoint(x: b.x, y: b.y)
            path.addCurve(to: end, control1: one, control2: two)
            theta += step
        }
    }

    /// A point on the ellipse at an angle, and the slope there.
    private struct Ellipse {
        let x: Double
        let y: Double
        let slopeX: Double
        let slopeY: Double

        init(centreX: Double, centreY: Double, rx: Double, ry: Double, cosPhi: Double, sinPhi: Double, angle: Double) {
            let cosA = cos(angle)
            let sinA = sin(angle)
            x = centreX + rx * cosA * cosPhi - ry * sinA * sinPhi
            y = centreY + rx * cosA * sinPhi + ry * sinA * cosPhi
            slopeX = -rx * sinA * cosPhi - ry * cosA * sinPhi
            slopeY = -rx * sinA * sinPhi + ry * cosA * cosPhi
        }
    }
}

/// The badge as a view: its own proportions, at the height it is given.
struct BadgeView: View {
    let drawing: BadgeDrawing

    var body: some View {
        Canvas { context, size in
            let scale = min(size.width / drawing.box.width, size.height / drawing.box.height)
            context.scaleBy(x: scale, y: scale)
            context.translateBy(x: -drawing.box.minX, y: -drawing.box.minY)
            for shape in drawing.shapes {
                context.fill(shape.path, with: .color(shape.fill))
            }
        }
        .aspectRatio(drawing.box.width / drawing.box.height, contentMode: .fit)
        .accessibilityHidden(true)
    }
}
