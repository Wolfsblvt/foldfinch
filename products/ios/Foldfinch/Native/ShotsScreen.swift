import PhotosUI
import SwiftUI

/// Adding apps from screenshots: the steps to take them, reading them, asking Apple for the names no
/// directory has, what was found, and what was added.
///
/// The words and every rule are the core's. This view shows them, opens the system's photo picker, which
/// hands the app only what the person chose, and tells the model what the person did.
struct ShotsScreen: View {
    @Environment(Directories.self) private var model
    @Environment(\.openURL) private var openURL
    @Environment(\.sideBySide) private var sideBySide
    @State private var screen: Core.Shots?
    @State private var chosen: [PhotosPickerItem] = []

    /// What the screen was last asked for.
    private struct Asked: Equatable {
        let changed: Int
        let read: Int
        let saved: [Int]
    }

    var body: some View {
        @Bindable var model = model
        Group {
            if let screen {
                page(screen)
            } else {
                Look.ground
            }
        }
        .background(Look.ground)
        .photosPicker(
            isPresented: $model.choosingShots, selection: $chosen, maxSelectionCount: Screenshots.most,
            selectionBehavior: .ordered, matching: .images)
        .onChange(of: chosen) { _, picked in
            guard !picked.isEmpty else { return }
            chosen = []
            Task { await model.chosen(pictures: picked) }
        }
        .task(id: Asked(changed: model.shotsChanged, read: model.read, saved: model.saved)) {
            screen = await model.shotsScreen()
        }
    }

    @ViewBuilder
    private func page(_ screen: Core.Shots) -> some View {
        if let steps = screen.steps {
            stepsPage(steps)
        } else if let reading = screen.reading {
            DetailPage(title: reading.title, lead: "") {
                HStack(spacing: 10) {
                    ProgressView()
                    Text(verbatim: reading.line).font(.callout).foregroundStyle(Look.ink)
                }
                .padding(14)
                .card()
                .padding(.top, 14)
                .accessibilityElement(children: .combine)
            }
        } else if let asking = screen.asking {
            askingPage(asking)
        } else if let blank = screen.blank {
            DetailPage(title: blank.title, lead: blank.lead) {
                FactCard(facts: blank.facts.map { (title: $0.title, line: $0.line) }).padding(.top, 14)
                Button { model.chooseShots(into: false) } label: { Label(blank.choose, systemImage: "photo.on.rectangle") }
                    .buttonStyle(MainAction())
                    .padding(.top, 14)
                Button(blank.steps) { Task { await model.shotsSteps() } }
                    .buttonStyle(PlainAction())
                    .frame(maxWidth: .infinity)
                    .padding(.top, 6)
            }
        } else if let review = screen.review {
            ReviewPage(review: review)
        } else if let done = screen.done {
            donePage(done)
        }
    }

    // MARK: The steps

    private func stepsPage(_ steps: Core.Shots.Steps) -> some View {
        DetailPage(title: steps.title, lead: steps.lead) {
            SectionTitle(steps.section).padding(.top, 22).padding(.bottom, 8).padding(.horizontal, 4)
            VStack(spacing: 0) {
                ForEach(Array(steps.items.enumerated()), id: \.offset) { index, item in
                    if index > 0 { Divider().overlay(Look.hairline).padding(.leading, 52) }
                    HStack(alignment: .top, spacing: 12) {
                        Text(verbatim: "\(index + 1)")
                            .font(.footnote.weight(.bold))
                            .foregroundStyle(Look.onGold)
                            .frame(width: 26, height: 26)
                            .background(Look.gold, in: .circle)
                            .accessibilityHidden(true)
                        VStack(alignment: .leading, spacing: 8) {
                            Text(verbatim: item.title).font(.callout.weight(.semibold)).foregroundStyle(Look.ink)
                                .accessibilityAddTraits(.isHeader)
                            if let button = item.button { stepButton(item.action, button, fallback: steps.settingsFallback) }
                            ForEach(item.hints, id: \.self) { hint in
                                Text(verbatim: hint).font(.footnote).foregroundStyle(Look.inkSoft)
                            }
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                    }
                    .padding(14)
                }
            }
            .card()
            Text(verbatim: steps.cap)
                .font(.caption)
                .foregroundStyle(Look.inkSoft)
                .padding(.top, 10)
                .padding(.horizontal, 4)
            SectionTitle(steps.know).padding(.top, 22).padding(.bottom, 8).padding(.horizontal, 4)
            FactCard(facts: steps.facts.map { (title: $0.title, line: $0.line) })
        }
    }

    @ViewBuilder
    private func stepButton(_ action: String?, _ title: String, fallback: String) -> some View {
        switch action {
        case "settings"?:
            // Settings opens on the app's own page: the one page of Settings an app may open.
            Button {
                guard let url = URL(string: UIApplication.openSettingsURLString) else { return model.say(fallback) }
                openURL(url) { opened in if !opened { model.say(fallback) } }
            } label: {
                Label(title, systemImage: "gear")
            }
            .buttonStyle(SoftAction())
        case "choose"?:
            Button { model.chooseShots(into: false) } label: { Label(title, systemImage: "photo.on.rectangle") }
                .buttonStyle(MainAction())
        default:
            EmptyView()
        }
    }

    // MARK: Asking Apple

    /// How far the App Store is: what the directories found on the device, what is asked of Apple and how
    /// that goes, that the person can leave, and the way to what is found so far.
    private func askingPage(_ asking: Core.Shots.Asking) -> some View {
        DetailPage(title: asking.title, lead: asking.lead) {
            if let away = asking.away { AwayNote(line: away).padding(.top, 14) }
            VStack(spacing: 0) {
                ForEach(Array(asking.rows.enumerated()), id: \.offset) { index, row in
                    if index > 0 { Divider().overlay(Look.hairline).padding(.leading, 14) }
                    HStack(spacing: 12) {
                        VStack(alignment: .leading, spacing: 3) {
                            Text(verbatim: row.title).font(.callout.weight(.semibold)).foregroundStyle(Look.ink)
                            Text(verbatim: row.line).font(.footnote).foregroundStyle(Look.inkSoft)
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                        Text(verbatim: row.count).font(.callout.weight(.semibold)).monospacedDigit().foregroundStyle(Look.ink)
                    }
                    .padding(14)
                    .accessibilityElement(children: .combine)
                }
            }
            .card()
            .padding(.top, 14)
            SectionTitle(asking.section).padding(.top, 22).padding(.bottom, 8).padding(.horizontal, 4)
            VStack(alignment: .leading, spacing: 0) {
                HStack(spacing: 10) {
                    ProgressView()
                    Text(verbatim: asking.status).font(.callout.weight(.semibold)).foregroundStyle(Look.ink)
                }
                LookupProgress(howFar: asking.progress)
                if let pace = asking.pace {
                    Text(verbatim: pace).font(.caption).foregroundStyle(Look.inkSoft).padding(.top, 6)
                }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(14)
            .card()
            FactCard(facts: asking.facts.map { (title: $0.title, line: $0.line) }).padding(.top, 12)
            ViewThatFits(in: .horizontal) {
                HStack(spacing: 10) {
                    showSoFar(asking.show).fixedSize()
                    stopAsking(asking.stop).fixedSize()
                }
                VStack(alignment: .leading, spacing: 8) {
                    showSoFar(asking.show)
                    stopAsking(asking.stop)
                }
            }
            .padding(.top, 14)
            Text(verbatim: asking.foot)
                .font(.caption)
                .foregroundStyle(Look.inkSoft)
                .padding(.top, 8)
                .padding(.horizontal, 4)
        }
    }

    private func showSoFar(_ words: String) -> some View {
        Button(words) { model.showFoundSoFar() }.buttonStyle(SoftAction())
    }

    private func stopAsking(_ words: String) -> some View {
        Button(words) { model.stopAsking() }.buttonStyle(PlainAction())
    }

    // MARK: Added

    private func donePage(_ done: Core.Shots.Done) -> some View {
        DetailPage(title: done.title, lead: done.lead) {
            // Added while the App Store was still being asked: the rest goes on, and waits to be added too.
            if let going = done.going {
                VStack(alignment: .leading, spacing: 4) {
                    HStack(spacing: 10) {
                        if going.running { ProgressView() }
                        Text(verbatim: going.title).font(.callout.weight(.semibold)).foregroundStyle(Look.ink)
                    }
                    Text(verbatim: going.line).font(.footnote).foregroundStyle(Look.inkSoft)
                    Button(going.show) { model.showFoundSoFar() }.buttonStyle(PlainAction())
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(14)
                .card()
                .padding(.top, 14)
                .accessibilityElement(children: .contain)
            }
            if let open = done.open {
                Button { model.showOpenApps() } label: {
                    HStack(spacing: 12) {
                        Image(systemName: "eye").foregroundStyle(Look.tint).accessibilityHidden(true)
                        VStack(alignment: .leading, spacing: 3) {
                            Text(verbatim: open.title).font(.callout.weight(.semibold)).foregroundStyle(Look.ink)
                            Text(verbatim: open.line).font(.footnote).foregroundStyle(Look.inkSoft)
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                        Image(systemName: "chevron.right").font(.footnote.weight(.semibold)).foregroundStyle(Look.inkFaint)
                            .accessibilityHidden(true)
                    }
                    .padding(14)
                    .card()
                }
                .buttonStyle(.plain)
                .padding(.top, 14)
            }
            FactCard(facts: [(title: done.fact.title, line: done.fact.line)]).padding(.top, 12)
            // Side by side, the library is already in view beside this.
            if !sideBySide {
                Button(done.show) { model.picked = nil }
                    .buttonStyle(MainAction())
                    .padding(.top, 14)
            }
            Button(done.more) { Task { await model.shotsSteps() } }
                .buttonStyle(SoftAction())
                .padding(.top, sideBySide ? 14 : 8)
        }
    }
}

/// What was found, before anything is added: every app with a tick, the names that were not certain with
/// the app chosen for each, and what was not found. The button to add stays at the foot of the screen.
private struct ReviewPage: View {
    @Environment(Directories.self) private var model
    let review: Core.Shots.Review

    var body: some View {
        DetailPage(title: review.title, lead: review.lead) {
            pictures.padding(.top, 12)
            if let unread = review.unread {
                ShotsNote(symbol: "exclamationmark.triangle", line: unread.line) {
                    Button(unread.add) { model.chooseShots(into: true) }.buttonStyle(PlainAction())
                }
                .padding(.top, 12)
            }
            if let away = review.away, review.going == nil { AwayNote(line: away).padding(.top, 12) }
            // While the App Store is still being asked, how far it is comes first. What it finds comes in below.
            if let going = review.going {
                VStack(alignment: .leading, spacing: 0) {
                    if let away = review.away { AwayNote(line: away).padding(.bottom, 12) }
                    HStack(spacing: 10) {
                        ProgressView()
                        Text(verbatim: going.title).font(.callout.weight(.semibold)).foregroundStyle(Look.ink)
                    }
                    LookupProgress(howFar: going.progress)
                    Text(verbatim: going.line).font(.caption).foregroundStyle(Look.inkSoft).padding(.top, 6)
                    Button(going.stop) { model.stopAsking() }.buttonStyle(PlainAction()).padding(.top, 4)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(14)
                .card()
                .padding(.top, 12)
            }
            if let waiting = review.waiting {
                SectionTitle(waiting.title).padding(.top, 22).padding(.bottom, 8).padding(.horizontal, 4)
                ShotsNote(symbol: waiting.stopped ? "magnifyingglass" : "exclamationmark.triangle", line: waiting.line) {
                    if let again = waiting.again {
                        Button(again) { model.lookUpShots() }.buttonStyle(PlainAction())
                    }
                }
                .padding(.bottom, 10)
                NameList(names: waiting.names)
            }
            if let check = review.check {
                SectionTitle(check.title).padding(.top, 22).padding(.bottom, 8).padding(.horizontal, 4)
                VStack(spacing: 12) {
                    ForEach(check.items, id: \.name) { item in Which(item: item, guess: check.guess) }
                }
            }
            if let found = review.found { ticks(found) }
            if let apple = review.apple { ticks(apple) }
            if let missing = review.missing {
                SectionTitle(missing.title).padding(.top, 22).padding(.bottom, 8).padding(.horizontal, 4)
                NameList(names: missing.names)
                Text(verbatim: missing.line)
                    .font(.caption)
                    .foregroundStyle(Look.inkSoft)
                    .padding(.top, 8)
                    .padding(.horizontal, 4)
            }
            if let had = review.had {
                SectionTitle(had.title).padding(.top, 22).padding(.bottom, 8).padding(.horizontal, 4)
                Text(verbatim: had.line).font(.footnote).foregroundStyle(Look.inkSoft).padding(.horizontal, 4)
            }
        }
        .safeAreaInset(edge: .bottom) {
            Button(review.add.label) { Task { await model.addShots() } }
                .buttonStyle(MainAction())
                .disabled(review.add.count == 0)
                .opacity(review.add.count == 0 ? 0.5 : 1)
                .padding(.horizontal, Look.side)
                .padding(.vertical, 10)
                .background(.bar)
        }
    }

    /// Each picture as a small drawing: lines where its names would be. A drawing, never the picture.
    private var pictures: some View {
        ScrollView(.horizontal) {
            HStack(spacing: 10) {
                ForEach(review.pictures) { picture in
                    VStack(spacing: 4) {
                        VStack(alignment: .leading, spacing: 5) {
                            ForEach(0..<5, id: \.self) { index in
                                Capsule()
                                    .fill(Look.hatch)
                                    .frame(width: Self.lineWidth(index), height: 3)
                            }
                        }
                        .padding(8)
                        .frame(width: 50, height: 74, alignment: .topLeading)
                        .background(Look.surface, in: .rect(cornerRadius: 8))
                        .overlay(RoundedRectangle(cornerRadius: 8).strokeBorder(Look.hairline))
                        .opacity(picture.names == 0 ? 0.4 : 1)
                        Text(verbatim: picture.under).font(.caption2.weight(.semibold)).foregroundStyle(Look.inkSoft)
                    }
                    .accessibilityHidden(true)
                }
            }
        }
        .scrollIndicators(.hidden)
    }

    /// How long a drawn line is, so the five lines of a picture differ as the page's do.
    private static func lineWidth(_ index: Int) -> CGFloat {
        let part = CGFloat((index * 37) % 42) / 100
        return 34 * (0.44 + part)
    }

    private func ticks(_ part: Core.Shots.Ticks) -> some View {
        VStack(alignment: .leading, spacing: 0) {
            SectionTitle(part.title).padding(.top, 22).padding(.bottom, 8).padding(.horizontal, 4)
            if !part.rows.isEmpty {
                VStack(spacing: 0) {
                    ForEach(Array(part.rows.enumerated()), id: \.element.id) { index, row in
                        if index > 0 { Divider().overlay(Look.hairline).padding(.leading, 50) }
                        Button { Task { await model.tickShot(row.id) } } label: {
                            HStack(spacing: 12) {
                                Image(systemName: row.on ? "checkmark.circle.fill" : "circle")
                                    .font(.title3)
                                    .foregroundStyle(row.on ? Look.tint : Look.inkFaint)
                                VStack(alignment: .leading, spacing: 2) {
                                    Text(verbatim: row.name).font(.body).foregroundStyle(Look.ink)
                                    Text(verbatim: row.sub).font(.footnote).foregroundStyle(Look.inkSoft)
                                }
                                .frame(maxWidth: .infinity, alignment: .leading)
                            }
                            .padding(.horizontal, 14)
                            .padding(.vertical, 10)
                            .contentShape(.rect)
                        }
                        .buttonStyle(.plain)
                        .accessibilityElement(children: .combine)
                        .accessibilityAddTraits(row.on ? .isSelected : [])
                    }
                }
                .card()
            }
            if let foot = part.foot {
                Text(verbatim: foot)
                    .font(.footnote)
                    .foregroundStyle(Look.inkSoft)
                    .padding(.top, part.rows.isEmpty ? 0 : 8)
                    .padding(.horizontal, 4)
            }
        }
    }
}

/// One name that was not certain: the apps it may be, with the one chosen as things stand, and leaving
/// it out. The first app is chosen for the person and marked as a guess, until they tap a choice.
private struct Which: View {
    @Environment(Directories.self) private var model
    let item: Core.Shots.Item
    let guess: String

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            VStack(alignment: .leading, spacing: 3) {
                Text(verbatim: item.quoted).font(.body.weight(.semibold)).foregroundStyle(Look.ink)
                Text(verbatim: item.says).font(.footnote).foregroundStyle(Look.inkSoft)
            }
            .padding(14)
            .frame(maxWidth: .infinity, alignment: .leading)
            .accessibilityElement(children: .combine)
            ForEach(Array(item.options.enumerated()), id: \.offset) { _, option in
                Divider().overlay(Look.hairline).padding(.leading, 50)
                Button { Task { await model.pickShot(item.name, option.id) } } label: {
                    HStack(spacing: 12) {
                        Image(systemName: option.on ? "largecircle.fill.circle" : "circle")
                            .font(.title3)
                            .foregroundStyle(option.on ? Look.tint : Look.inkFaint)
                        VStack(alignment: .leading, spacing: 2) {
                            Text(verbatim: option.title).font(.body).foregroundStyle(Look.ink)
                            if let sub = option.sub {
                                Text(verbatim: sub).font(.footnote).foregroundStyle(Look.inkSoft)
                            }
                        }
                        .frame(maxWidth: .infinity, alignment: .leading)
                        if option.guess {
                            Text(verbatim: "?")
                                .font(.footnote.weight(.bold))
                                .foregroundStyle(Look.onGold)
                                .frame(width: 22, height: 22)
                                .background(Look.gold, in: .circle)
                                .accessibilityLabel(Text(verbatim: guess))
                        }
                    }
                    .padding(.horizontal, 14)
                    .padding(.vertical, 10)
                    .contentShape(.rect)
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(option.on ? .isSelected : [])
            }
        }
        .card()
        .accessibilityElement(children: .contain)
        .accessibilityLabel(Text(verbatim: item.label))
    }
}

/// How far the App Store is, as one bar: what it found, what needs a look, what it does not have, and what
/// still waits. The same in words beside it, and how long the rest takes.
private struct LookupProgress: View {
    let howFar: Core.Shots.HowFar
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            bar
                .padding(.top, 12)
                .padding(.bottom, 8)
                .accessibilityElement()
                .accessibilityLabel(Text(verbatim: howFar.label))
                .accessibilityValue(Text("\(howFar.asked) of \(howFar.total)"))
            FlowRow(spacing: 14) {
                ForEach(howFar.key, id: \.kind) { part in
                    HStack(spacing: 6) {
                        Self.swatch(part.kind)
                            .clipShape(.circle)
                            .overlay { Circle().strokeBorder(Self.edge(part.kind), lineWidth: 1) }
                            .frame(width: 8, height: 8)
                            .accessibilityHidden(true)
                        Text(verbatim: part.words).font(.footnote).monospacedDigit().foregroundStyle(Look.inkSoft)
                    }
                }
            }
            if let time = howFar.time {
                Text(verbatim: time.said).font(.footnote).foregroundStyle(Look.inkSoft).padding(.top, 8)
            }
        }
    }

    /// One part to each kind, as wide as its count; every part shows, however small.
    private var bar: some View {
        GeometryReader { space in
            let shown = howFar.key.filter { $0.kind != "waiting" }
            let waiting = howFar.key.first { $0.kind == "waiting" }?.count ?? 0
            let gaps = CGFloat(max(shown.count + (waiting > 0 ? 1 : 0) - 1, 0)) * 2
            let room = max(space.size.width - gaps, 0)
            HStack(spacing: 2) {
                ForEach(shown, id: \.kind) { part in
                    Self.swatch(part.kind)
                        .overlay { Rectangle().strokeBorder(Self.edge(part.kind), lineWidth: 1) }
                        .frame(width: max(3, room * CGFloat(part.count) / CGFloat(max(howFar.total, 1))))
                }
                Spacer(minLength: 0)
            }
            .animation(reduceMotion ? nil : .easeOut(duration: 0.3), value: howFar.asked)
        }
        .frame(height: 10)
        .background(Look.surfaceRaised)
        .clipShape(.rect(cornerRadius: 5))
    }

    /// Found in the tint; to check hatched in the tint and edged; not found in a faint grey; waiting is the
    /// bar itself.
    @ViewBuilder
    private static func swatch(_ kind: String) -> some View {
        switch kind {
        case "found": Rectangle().fill(Look.tint)
        case "check": Hatch().clipped()
        case "none": Rectangle().fill(Look.inkFaint.opacity(0.55))
        default: Rectangle().fill(Look.surfaceRaised)
        }
    }

    private static func edge(_ kind: String) -> Color {
        switch kind {
        case "check": Look.tint
        case "waiting": Look.inkFaint
        default: .clear
        }
    }
}

/// Stripes in the tint, as the direction draws what needs a look: 2 points of tint in every 4, running up to
/// the right.
private struct Hatch: View {
    var body: some View {
        Canvas { context, size in
            let period: CGFloat = 4 * 2.0.squareRoot()
            var stripes = Path()
            var x = -size.height
            while x < size.width {
                stripes.move(to: CGPoint(x: x, y: size.height))
                stripes.addLine(to: CGPoint(x: x + size.height, y: 0))
                x += period
            }
            context.stroke(stripes, with: .color(Look.tint), lineWidth: 2)
        }
    }
}

/// What happened to the lookup while the person was away, said once.
private struct AwayNote: View {
    let line: String

    var body: some View {
        ShotsNote(symbol: "checkmark", line: line) { EmptyView() }
            .accessibilityElement(children: .combine)
    }
}

/// A line that says something about what was found, with what to do about it.
private struct ShotsNote<Action: View>: View {
    let symbol: String
    let line: String
    @ViewBuilder let action: () -> Action

    var body: some View {
        HStack(alignment: .top, spacing: 10) {
            Image(systemName: symbol).foregroundStyle(Look.tint).accessibilityHidden(true)
            VStack(alignment: .leading, spacing: 4) {
                Text(verbatim: line).font(.footnote).foregroundStyle(Look.ink)
                action()
            }
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .padding(12)
        .background(Look.tintSoft, in: .rect(cornerRadius: 14))
    }
}

/// Names on their own, one to a row: what was read, before it led anywhere.
private struct NameList: View {
    let names: [String]

    var body: some View {
        VStack(spacing: 0) {
            ForEach(Array(names.enumerated()), id: \.offset) { index, name in
                if index > 0 { Divider().overlay(Look.hairline).padding(.leading, 14) }
                Text(verbatim: name)
                    .font(.body)
                    .foregroundStyle(Look.ink)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.horizontal, 14)
                    .padding(.vertical, 11)
            }
        }
        .card()
    }
}
