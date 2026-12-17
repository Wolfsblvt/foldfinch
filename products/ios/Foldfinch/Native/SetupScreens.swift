import SwiftUI

/// How the app looks, as the person's own choice: which of its three icons, and whether drawings take a colour.
struct AppearanceScreen: View {
    @Environment(Directories.self) private var model
    @State private var look: Core.Appearance?

    /// The asset catalog's picture of each icon, for choosing one.
    private static let pictures: [AppIcon: String] = [.night: "IconChoiceNight", .gold: "IconChoiceGold", .paper: "IconChoicePaper"]

    var body: some View {
        DetailPage(title: look?.title ?? "", lead: "") {
            if let look {
                SectionTitle(look.icons.title).padding(.top, 22).padding(.bottom, 8).padding(.horizontal, 4)
                HStack(spacing: 12) {
                    ForEach(look.icons.choices, id: \.id) { choice in
                        if let icon = AppIcon(rawValue: choice.id) {
                            iconChoice(icon, name: choice.name, failed: look.icons.failed)
                        }
                    }
                }
                foot(look.icons.foot)

                SectionTitle(look.colours.title).padding(.top, 22).padding(.bottom, 8).padding(.horizontal, 4)
                VStack(spacing: 0) {
                    ForEach(Array(look.colours.choices.enumerated()), id: \.offset) { index, choice in
                        if index > 0 { Divider().overlay(Look.hairline).padding(.leading, 52) }
                        colourChoice(choice)
                    }
                }
                .card()
                // One drawing of each colour, so the choice shows what it changes right where it is made.
                FlowRow(spacing: 8) {
                    ForEach(look.colours.shown, id: \.kind) { shown in
                        HStack(spacing: 6) {
                            AnswerGlyph(kind: shown.kind, tested: false)
                            Text(verbatim: shown.word).font(.footnote.weight(.semibold)).foregroundStyle(Look.ink)
                        }
                        .padding(.leading, 8)
                        .padding(.trailing, 12)
                        .padding(.vertical, 6)
                        .background(Look.surface, in: .rect(cornerRadius: 14))
                        .accessibilityElement(children: .combine)
                    }
                }
                .padding(.top, 12)
                foot(look.colours.foot)
            }
        }
        .task { look = await model.appearance() }
    }

    private func iconChoice(_ icon: AppIcon, name: String, failed: String) -> some View {
        let chosen = model.appIcon == icon
        return Button {
            Task { await model.chooseIcon(icon, failed: failed) }
        } label: {
            VStack(spacing: 8) {
                Image(Self.pictures[icon] ?? "")
                    .resizable()
                    .scaledToFit()
                    .frame(maxWidth: 92)
                    // The system rounds an app icon to about this share of its side.
                    .clipShape(.rect(cornerRadius: 92 * 0.2237, style: .continuous))
                    .shadow(color: Look.ink.opacity(0.25), radius: 7, y: 6)
                    .accessibilityHidden(true)
                Text(verbatim: name).font(.subheadline.weight(.semibold)).foregroundStyle(Look.ink)
                Image(systemName: chosen ? "largecircle.fill.circle" : "circle")
                    .font(.title3)
                    .foregroundStyle(chosen ? Look.tint : Look.inkFaint)
                    .accessibilityHidden(true)
            }
            .frame(maxWidth: .infinity)
            .padding(.top, 14)
            .padding(.bottom, 12)
            .padding(.horizontal, 8)
            .background(chosen ? Look.tintSoft : Look.surface, in: .rect(cornerRadius: 20))
            .contentShape(.rect(cornerRadius: 20))
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(chosen ? [.isSelected] : [])
    }

    private func colourChoice(_ choice: Core.Appearance.Choice) -> some View {
        let chosen = (choice.id != "none") == model.inColour
        return Button {
            model.setInColour(choice.id != "none")
        } label: {
            HStack(spacing: 14) {
                Image(systemName: chosen ? "largecircle.fill.circle" : "circle")
                    .font(.title3)
                    .foregroundStyle(chosen ? Look.tint : Look.inkFaint)
                    .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 2) {
                    Text(verbatim: choice.name).font(.callout.weight(.semibold)).foregroundStyle(Look.ink)
                    if let line = choice.line {
                        Text(verbatim: line).font(.footnote).foregroundStyle(Look.inkSoft)
                    }
                }
                Spacer(minLength: 0)
            }
            .padding(.horizontal, 14)
            .padding(.vertical, 11)
            .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(chosen ? [.isSelected] : [])
    }

    private func foot(_ text: String) -> some View {
        Text(verbatim: text)
            .font(.caption)
            .foregroundStyle(Look.inkSoft)
            .padding(.top, 10)
            .padding(.horizontal, 4)
    }
}

/// How to set up one way in from outside the app: Siri and Shortcuts, the Share Sheet, or Safari.
struct GuideScreen: View {
    @Environment(Directories.self) private var model
    @Environment(\.openURL) private var openURL
    let which: String
    @State private var guide: Core.Guide?

    var body: some View {
        DetailPage(title: guide?.title ?? "", lead: guide?.lead ?? "") {
            if let guide {
                if let soon = guide.soon {
                    note(soon, action: nil).padding(.top, 14)
                }
                if let warning = guide.warning {
                    note(warning.text, action: warning.action).padding(.top, 14)
                }
                ForEach(Array(guide.sections.enumerated()), id: \.offset) { index, section in
                    if let title = section.title {
                        SectionTitle(title).padding(.top, index == 0 && guide.soon == nil && guide.warning == nil ? 14 : 22).padding(.bottom, 8).padding(.horizontal, 4)
                    }
                    card(section).padding(.top, section.title == nil ? 14 : 0)
                    if let foot = section.foot, section.kind != "uses" {
                        Text(verbatim: foot)
                            .font(.caption)
                            .foregroundStyle(Look.inkSoft)
                            .padding(.top, 10)
                            .padding(.horizontal, 4)
                    }
                }
            }
        }
        .task(id: model.read) { guide = await model.guide(which) }
    }

    /// A section's card: numbered steps, things to say, or a shortcut's actions with what they share.
    private func card(_ section: Core.Guide.Section) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            ForEach(Array(section.items.enumerated()), id: \.offset) { index, item in
                if index > 0 { Divider().overlay(Look.hairline).padding(.leading, section.kind == "steps" ? 52 : 14) }
                if section.kind == "steps" {
                    step(item, number: index + 1)
                } else {
                    VStack(alignment: .leading, spacing: 3) {
                        Text(verbatim: item.title).font(.callout.weight(.semibold)).foregroundStyle(Look.ink)
                        if let line = item.line {
                            Text(verbatim: line).font(.footnote).foregroundStyle(Look.inkSoft)
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.horizontal, 14)
                    .padding(.vertical, 11)
                    .accessibilityElement(children: .combine)
                }
            }
            if section.kind == "uses", section.foot != nil || section.action != nil {
                Divider().overlay(Look.hairline).padding(.leading, 14)
                VStack(alignment: .leading, spacing: 10) {
                    if let foot = section.foot {
                        Text(verbatim: foot).font(.footnote).foregroundStyle(Look.inkSoft)
                    }
                    if let action = section.action {
                        Button(action.title) { act(action) }.buttonStyle(SoftAction())
                    }
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.horizontal, 14)
                .padding(.vertical, 11)
            }
        }
        .card()
    }

    private func step(_ item: Core.Guide.Item, number: Int) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: 12) {
            Text(verbatim: "\(number)")
                .font(.subheadline.weight(.bold))
                .foregroundStyle(Look.tint)
                .frame(width: 26, height: 26)
                .background(Look.tintSoft, in: .circle)
                .accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 6) {
                Text(verbatim: item.title).font(.callout.weight(.semibold)).foregroundStyle(Look.ink)
                if let action = item.action {
                    if action.kind == "store" {
                        Button { act(action) } label: { LeavingLabel(action.title) }.buttonStyle(SoftAction())
                    } else if action.kind == "settings" {
                        Button { act(action) } label: { Label(action.title, systemImage: "gear") }
                            .buttonStyle(MainAction())
                            .fixedSize()
                    } else {
                        Button(action.title) { act(action) }.buttonStyle(SoftAction())
                    }
                }
                if let hint = item.hint {
                    Text(verbatim: hint).font(.footnote).foregroundStyle(Look.inkSoft)
                }
            }
            Spacer(minLength: 0)
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 10)
        .accessibilityElement(children: .contain)
    }

    /// A note above the steps: that this build lacks the part, or that it does nothing on this device.
    private func note(_ text: String, action: Core.Guide.Action?) -> some View {
        HStack(alignment: .firstTextBaseline, spacing: 10) {
            Image(systemName: "exclamationmark.circle").foregroundStyle(Look.inkSoft).accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 6) {
                Text(verbatim: text).font(.footnote).foregroundStyle(Look.inkSoft)
                if let action {
                    Button(action.title) { act(action) }.buttonStyle(PlainAction())
                }
            }
            Spacer(minLength: 0)
        }
        .padding(14)
        .card(radius: 18)
    }

    /// Does what an action says: to the App Store, to Safari's settings, to Shortcuts, or to another guide.
    private func act(_ action: Core.Guide.Action) {
        switch action.kind {
        case "store":
            if let url = action.url { openURL.web(url) }
        case "guide":
            if let opens = action.opens { model.setting = .guide(opens) }
        case "settings", "shortcuts":
            Task {
                // A photograph stays where it is, and says the way instead.
                var went = "none"
                if !Launch.sample {
                    if action.kind == "settings" {
                        went = await Extensions.openSafariSettings()
                    } else {
                        went = await Extensions.openShortcuts()
                    }
                }
                if went == "none", let fallback = action.fallback { model.say(fallback) }
            }
        default:
            break
        }
    }
}

/// Views side by side that go on to the next line where the width runs out, as words do.
struct FlowRow: Layout {
    var spacing: CGFloat = 8

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let width = proposal.width ?? .infinity
        var x: CGFloat = 0, y: CGFloat = 0, line: CGFloat = 0, widest: CGFloat = 0
        for subview in subviews {
            let size = subview.sizeThatFits(.unspecified)
            if x > 0, x + size.width > width {
                y += line + spacing
                x = 0
                line = 0
            }
            x += size.width + spacing
            line = max(line, size.height)
            widest = max(widest, x - spacing)
        }
        return CGSize(width: min(widest, width), height: y + line)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        var x = bounds.minX, y = bounds.minY, line: CGFloat = 0
        for subview in subviews {
            let size = subview.sizeThatFits(.unspecified)
            if x > bounds.minX, x + size.width > bounds.maxX {
                y += line + spacing
                x = bounds.minX
                line = 0
            }
            subview.place(at: CGPoint(x: x, y: y), proposal: ProposedViewSize(size))
            x += size.width + spacing
            line = max(line, size.height)
        }
    }
}
