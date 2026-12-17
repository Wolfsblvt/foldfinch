import SwiftUI
import UIKit

/// The key to the drawings: what each one means, what filled in and outlined say, and how much is tested.
///
/// It is what stands beside the list while no app is chosen, and where "How to read an answer" leads.
struct LegendScreen: View {
    @Environment(Directories.self) private var model
    @State private var legend: Core.Legend?

    var body: some View {
        ScrollView {
            if let legend {
                VStack(alignment: .leading, spacing: 0) {
                    Text(verbatim: legend.title)
                        .font(.largeTitle.weight(.bold))
                        .foregroundStyle(Look.ink)
                        .accessibilityAddTraits(.isHeader)
                    Text(verbatim: legend.line)
                        .font(.footnote)
                        .foregroundStyle(Look.inkSoft)
                        .padding(.top, 6)
                    ForEach(legend.sections, id: \.title) { section in
                        SectionTitle(section.title).padding(.top, 22).padding(.bottom, 8).padding(.horizontal, 4)
                        VStack(spacing: 0) {
                            ForEach(Array(section.rows.enumerated()), id: \.offset) { index, row in
                                if index > 0 { Divider().overlay(Look.hairline).padding(.leading, 74) }
                                HStack(spacing: 14) {
                                    AnswerGlyph(kind: row.kind, tested: row.tested, width: 46)
                                    VStack(alignment: .leading, spacing: 2) {
                                        Text(verbatim: row.word).font(.body.weight(.semibold)).foregroundStyle(Look.ink)
                                        Text(verbatim: row.gloss).font(.footnote).foregroundStyle(Look.inkSoft)
                                    }
                                }
                                .frame(maxWidth: .infinity, minHeight: 52, alignment: .leading)
                                .padding(.horizontal, 14)
                                .padding(.vertical, 9)
                                .accessibilityElement(children: .combine)
                            }
                        }
                        .card()
                    }
                    SectionTitle(legend.testedTitle).padding(.top, 22).padding(.bottom, 8).padding(.horizontal, 4)
                    Text(verbatim: legend.tested)
                        .font(.footnote)
                        .foregroundStyle(Look.inkSoft)
                        .padding(14)
                        .card()
                    Button(legend.report) { model.place = .communities }
                        .buttonStyle(SoftAction())
                        .frame(maxWidth: .infinity)
                        .padding(.top, 12)
                }
                .padding(.top, 4)
                .padding(.bottom, 40)
            }
        }
        .sideRoom()
        .background(Look.ground)
        .navigationBarTitleDisplayMode(.inline)
        .task(id: model.read) { legend = await model.legend() }
    }
}

/// Where a report about one app can go: the communities, on their own sites.
///
/// Nothing is sent from here. A route copies the App Store link, for pasting into the community's form,
/// and opens that form in the browser.
struct ReportSheet: View {
    let ask: Directories.Ask

    @Environment(Directories.self) private var model
    @Environment(\.openURL) private var openURL
    @Environment(\.dismiss) private var dismiss
    @State private var routes: Core.Routes?

    var body: some View {
        NavigationStack {
            ScrollView {
                if let routes {
                    VStack(alignment: .leading, spacing: 0) {
                        Text(verbatim: routes.line).font(.footnote).foregroundStyle(Look.inkSoft)
                        ForEach(routes.groups, id: \.intent) { group in
                            SectionTitle(group.title).padding(.top, 16).padding(.bottom, 8).padding(.horizontal, 4)
                            VStack(spacing: 0) {
                                ForEach(Array(group.routes.enumerated()), id: \.element.provider) { index, route in
                                    if index > 0 { Divider().overlay(Look.hairline).padding(.leading, 14) }
                                    row(route, copies: routes.copies)
                                }
                            }
                            .card()
                        }
                        Text(verbatim: routes.note).font(.caption).foregroundStyle(Look.inkFaint).padding(.top, 12).padding(.horizontal, 4)
                    }
                    .padding(.bottom, 28)
                }
            }
            .sideRoom()
            .background(Look.ground)
            .navigationTitle(routes?.title ?? "")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .cancellationAction) {
                    Button { dismiss() } label: { Label("Close", systemImage: "xmark") }
                }
            }
        }
        // Open whole, as the direction draws it: every community in view.
        .presentationDetents([.large])
        .task(id: model.defaultSite) { routes = await model.routes(for: ask) }
    }

    private func row(_ route: Core.Routes.Route, copies: String) -> some View {
        VStack(alignment: .leading, spacing: 4) {
            HStack(spacing: 8) {
                Text(verbatim: route.name).font(.body.weight(.semibold)).foregroundStyle(Look.ink)
                if let badge = route.badge {
                    Text(verbatim: badge)
                        .font(.caption2.weight(.semibold))
                        .foregroundStyle(Look.onGold)
                        .padding(.horizontal, 8)
                        .padding(.vertical, 3)
                        .background(Look.gold, in: .capsule)
                }
            }
            Text(verbatim: route.line).font(.footnote).foregroundStyle(Look.inkSoft)
            ViewThatFits(in: .horizontal) {
                HStack(spacing: 14) { actions(route, copies: copies) }
                VStack(alignment: .leading, spacing: 2) { actions(route, copies: copies) }
            }
            .padding(.top, 6)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.horizontal, 14)
        .padding(.vertical, 13)
    }

    @ViewBuilder
    private func actions(_ route: Core.Routes.Route, copies: String) -> some View {
        Button {
            UIPasteboard.general.string = copies
            model.say("App Store link copied")
            openURL.web(route.open.url)
        } label: {
            Label(route.open.label, systemImage: "doc.on.clipboard")
        }
        .buttonStyle(SoftAction())
        if let listing = route.listing {
            Button { openURL.web(listing.url) } label: { LeavingLabel(listing.label) }.buttonStyle(PlainAction())
        }
        if let label = route.makeDefault {
            Button(label) { model.makeDefault(route.provider) }.buttonStyle(PlainAction())
        }
    }
}
