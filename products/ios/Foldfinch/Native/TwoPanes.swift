import SwiftUI

/// A list and what is chosen from it, as each place of the app shows them.
///
/// Wide enough for two panes, the list leads and the chosen thing trails, each on its own side of the fold.
/// Narrower, the chosen thing comes over the list and the system's Back returns to it.
struct TwoPanes<ListPane: View, DetailPane: View>: View {
    @Environment(\.horizontalSizeClass) private var systemClass
    /// The display as the place stands on it. Nothing is laid out before it is known.
    @State private var display = Display()
    private let list: () -> ListPane
    private let detail: () -> DetailPane

    init(@ViewBuilder list: @escaping () -> ListPane, @ViewBuilder detail: @escaping () -> DetailPane) {
        self.list = list
        self.detail = detail
    }

    /// How wide the whole display is, with the room the system keeps for its bars, and how much of that room
    /// is on the leading side.
    private struct Display: Equatable {
        var width: CGFloat = 0
        var leading: CGFloat = 0
    }

    /// From this width on there is room for the list and the chosen thing side by side.
    private static var twoPanes: CGFloat { 700 }

    var body: some View {
        let wide = display.width >= Self.twoPanes
        ZStack {
            if display.width > 0 {
                if wide && systemClass == .regular {
                    // Two panes, half the display each, so the fold runs between them and nothing crosses it.
                    // The system's split view keeps its first column to about a third, so the halves are laid
                    // out here. What was chosen is the system's own navigation, with its own bar. The list
                    // has no bar and leads nowhere by itself; in a navigation of its own it would also be
                    // kept clear of the bars on the far side of the display, which it does not touch.
                    // The fold is at the middle of the whole display, bars included, so the list ends there.
                    HStack(spacing: 0) {
                        list()
                            // Half a display is a phone's width: the list keeps a phone's margins.
                            .environment(\.horizontalSizeClass, .compact)
                            .frame(width: max(display.width / 2 - display.leading, 0))
                        NavigationStack { detail() }
                    }
                    .environment(\.sideBySide, true)
                } else {
                    // One pane: the chosen thing comes over the list, and the system's Back returns to it.
                    NavigationSplitView(columnVisibility: .constant(.all)) {
                        list()
                            .toolbar(removing: .sidebarToggle)
                    } detail: {
                        detail()
                    }
                    // Unfolded and held upright the display is wide for a phone and still too narrow for two panes.
                    .environment(\.horizontalSizeClass, .compact)
                    .environment(\.sideBySide, false)
                }
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Look.ground.ignoresSafeArea())
        .onGeometryChange(for: Display.self) { proxy in
            Display(width: proxy.size.width + proxy.safeAreaInsets.leading + proxy.safeAreaInsets.trailing, leading: proxy.safeAreaInsets.leading)
        } action: { display = $0 }
    }
}

extension View {
    /// The look of a list in a place: grouped cards on the app's ground. Beside what it opened, the list is
    /// half a wide display, and a grouped list there keeps a wide display's readable margins whatever size
    /// class it is given, ending short of the fold; its margins are set here so it reaches the fold.
    func placeList(sideBySide: Bool) -> some View {
        listStyle(.insetGrouped)
            .contentMargins(.horizontal, sideBySide ? Look.side : nil, for: .scrollContent)
            .environment(\.defaultMinListRowHeight, 1)
            .scrollContentBackground(.hidden)
            .background(Look.ground)
    }

    /// The ground of a row in a place's list, to the card's edges on both sides. Left to itself it ends
    /// where the system keeps clear of a bar, also where the bar stands on the other side of the fold.
    func rowGround(chosen: Bool = false) -> some View {
        listRowBackground(
            Look.surface
                .overlay(chosen ? Look.tintSoft : Color.clear)
                .ignoresSafeArea(.container, edges: .horizontal))
    }

    /// The line above a list's card, where a card's line stands on every other screen.
    func listTitle() -> some View {
        textCase(nil)
            .listRowInsets(EdgeInsets(top: 0, leading: 0, bottom: 8, trailing: 0))
    }
}
