import SwiftUI
import UIKit

/// The small pieces the screens share: an app's tile, a card, the line above a card, and the buttons.

/// An app's tile: its letter on a colour of its own, and its icon over the letter once Apple's badge is held.
struct AppTile: View {
    let letter: String
    let id: Int
    var side: CGFloat = 44
    /// A source's tile is drawn the same way, and has no icon to ask for.
    var isApp = true

    @Environment(Directories.self) private var model
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    /// An answer's tile asks for the large icon, a row's for the small one.
    private var size: IconStore.Size { side > 50 ? .detail : .row }

    var body: some View {
        // The letter at once, and the icon over it when it arrives. It never moves the row.
        let icon = isApp ? model.icons.image(of: id, size: size) : nil
        Text(verbatim: letter)
            .font(.system(size: side * 0.41, weight: .bold))
            .foregroundStyle(.white)
            .frame(width: side, height: side)
            .background(Look.tile(for: id), in: .rect(cornerRadius: side * 0.25))
            .overlay {
                if let icon {
                    Image(uiImage: icon)
                        .resizable()
                        .scaledToFill()
                        .frame(width: side, height: side)
                        .clipShape(.rect(cornerRadius: side * 0.25))
                        .transition(.opacity)
                }
            }
            .animation(reduceMotion ? nil : .easeOut(duration: 0.2), value: icon != nil)
            .onAppear { if isApp { model.icons.want(id, size: size) } }
            .onDisappear { if isApp { model.icons.drop(id, size: size) } }
            .accessibilityHidden(true)
    }
}

/// The word for an answer with its drawing: what a row says about an app.
struct AnswerChip: View {
    let kind: String
    let tested: Bool
    let word: String
    var sub = ""

    var body: some View {
        HStack(spacing: 6) {
            AnswerGlyph(kind: kind, tested: tested)
            Text("\(Text(verbatim: word).fontWeight(.semibold))\(Text(verbatim: sub.isEmpty ? "" : "  \(sub)").foregroundStyle(Look.inkSoft))")
                .font(.footnote)
                .foregroundStyle(Look.ink)
        }
    }
}

/// The line above a card.
struct SectionTitle: View {
    let text: String

    init(_ text: String) {
        self.text = text
    }

    var body: some View {
        Text(verbatim: text)
            .font(.footnote.weight(.semibold))
            .textCase(.uppercase)
            .kerning(0.5)
            .foregroundStyle(Look.inkFaint)
            .frame(maxWidth: .infinity, alignment: .leading)
            .accessibilityAddTraits(.isHeader)
    }
}

/// Room at the sides of a scrolling screen: eighteen points from the edge of the display, and none added
/// where the system already keeps the screen clear of a bar it stands there.
private struct SideRoom: ViewModifier {
    /// What the system keeps clear at the leading and the trailing side.
    @State private var kept: [CGFloat] = [0, 0]

    func body(content: Content) -> some View {
        content
            .contentMargins(.leading, max(Look.side - kept[0], 0), for: .scrollContent)
            .contentMargins(.trailing, max(Look.side - kept[1], 0), for: .scrollContent)
            .onGeometryChange(for: [CGFloat].self) { [$0.safeAreaInsets.leading, $0.safeAreaInsets.trailing] } action: { kept = $0 }
    }
}

extension View {
    /// Room at the sides of a scrolling screen, measured from the edge of the display.
    func sideRoom() -> some View {
        modifier(SideRoom())
    }

    /// A card: a surface on the ground, with rounded corners.
    func card(radius: CGFloat = 20) -> some View {
        frame(maxWidth: .infinity, alignment: .leading)
            .background(Look.surface, in: .rect(cornerRadius: radius))
    }
}

/// The one main action on a screen, in gold.
struct MainAction: ButtonStyle {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.body.weight(.semibold))
            .foregroundStyle(Look.onGold)
            .frame(maxWidth: .infinity, minHeight: 46)
            .padding(.horizontal, 18)
            .background(Look.gold, in: .capsule)
            .scaleEffect(configuration.isPressed ? 0.97 : 1)
            .animation(reduceMotion ? nil : .easeOut(duration: 0.15), value: configuration.isPressed)
    }
}

/// An action beside the main one: tinted, on a soft ground.
struct SoftAction: ButtonStyle {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.subheadline.weight(.semibold))
            .foregroundStyle(Look.tint)
            .frame(minHeight: 40)
            .padding(.horizontal, 16)
            .background(Look.tintSoft, in: .capsule)
            .scaleEffect(configuration.isPressed ? 0.97 : 1)
            .animation(reduceMotion ? nil : .easeOut(duration: 0.15), value: configuration.isPressed)
    }
}

/// An action in the text: tinted words and nothing around them.
struct PlainAction: ButtonStyle {
    func makeBody(configuration: Configuration) -> some View {
        configuration.label
            .font(.subheadline.weight(.semibold))
            .foregroundStyle(Look.tint)
            .frame(minHeight: 36)
            .contentShape(.rect)
            .opacity(configuration.isPressed ? 0.6 : 1)
    }
}

/// Words that leave for another site, with the arrow that says so.
struct LeavingLabel: View {
    let text: String

    init(_ text: String) {
        self.text = text
    }

    var body: some View {
        HStack(spacing: 4) {
            Text(verbatim: text)
            Image(systemName: "arrow.up.right").imageScale(.small).accessibilityHidden(true)
        }
    }
}

/// A place that is not rebuilt yet. Only a build with the native screens switched on shows it.
struct NotYet: View {
    let title: String

    var body: some View {
        NavigationStack {
            ContentUnavailableView {
                Label(title, systemImage: "hammer")
            } description: {
                Text("This place is not rebuilt yet. The app still shows it as the page.")
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(Look.ground)
            .navigationTitle(title)
        }
    }
}

extension View {
    /// A page that names itself in large type at its head: the bar above names it only once that title has
    /// scrolled away, as the system's large titles do, so the name is never shown twice.
    func titleOnceScrolled(_ title: String) -> some View {
        modifier(TitleOnceScrolled(title: title))
    }
}

private struct TitleOnceScrolled: ViewModifier {
    let title: String
    @State private var past = false

    func body(content: Content) -> some View {
        content
            .onScrollGeometryChange(for: Bool.self) { geometry in
                geometry.contentOffset.y + geometry.contentInsets.top > 44
            } action: { _, isPast in
                past = isPast
            }
            // The name still goes to the back button and to VoiceOver.
            .navigationTitle(title)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .principal) {
                    Text(verbatim: title)
                        .font(.headline)
                        .foregroundStyle(Look.ink)
                        .opacity(past ? 1 : 0)
                        .accessibilityHidden(!past)
                }
            }
    }
}
