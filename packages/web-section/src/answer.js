// @ts-check
/**
 * The parts of an answer that read the same wherever they are shown: the combined reading, where
 * owners report, one row per source, and the routes for reporting to a community.
 *
 * The app, the Share Sheet lookup and the section on an App Store page all draw them from here, so
 * a word is changed in one place. What differs between those places is handed in as a context.
 *
 * Provider text only ever reaches the page through `textContent`.
 */
import { PROVIDERS, providerById, providerLinks } from "../../compat-core/src/providers/registry.js";
import { BASIS_WORDS, PRESENTATION_WORDS, deviceLine, readApp, reportRoutes, statementKind } from "../../../design/direction/reading.js";
import { ext, fmtDate, glyph, h, hostOf, icon, plate } from "./draw.js";

/** @typedef {import("../../../design/direction/library.js").App} App */
/** @typedef {"tried" | "wrong" | "missing"} Intent */
/**
 * What the place showing an answer knows and can do.
 * @typedef {object} AnswerContext
 * @property {(providerId: string) => "pending" | "ok" | "failed"} status  How far one provider's file has come.
 * @property {() => void} retry                     Ask the providers again.
 * @property {(app: App, focus: Intent) => void} report  Show the routes for reporting, with one intent first.
 * @property {Set<string>} open                     Which disclosures are open. Kept by the caller, so it survives a redraw.
 * @property {string} appLabel                      What the product calls itself in its own sentences.
 */

/** @param {App} app */
export const appName = (app) => app.name ?? `App Store ID ${app.id}`;
/** @param {App} app */
export const storeUrl = (app) => `https://apps.apple.com/${app.storefront ? app.storefront + "/" : ""}app/id${app.id}`;

const TITLES = { tried: "I've used it on my Duo", wrong: "A listing is wrong or out of date", missing: "It's missing from a directory" };

/** @param {AnswerContext} context */
export function answerBlocks(context) {
  const { status, retry, report, open, appLabel } = context;
  const feeds = PROVIDERS.filter((provider) => provider.feed);
  /** @param {App} app */
  const visible = (app) => app.observations.filter((item) => status(item.provider) === "ok");

  /** @param {App} app */
  function readingBlock(app) {
    const observations = visible(app);
    const waiting = feeds.filter((provider) => status(provider.id) === "pending");
    const failed = feeds.filter((provider) => status(provider.id) === "failed");
    // Until every directory has answered, an empty result is not yet "nothing known".
    if (waiting.length && !observations.length) {
      return h("section", { class: "reading k-nothing", "aria-busy": "true" },
        h("p", { class: "eyebrow" }, "On iPhone Duo"),
        h("div", { class: "reading-top" }, h("div", { class: "hero skel" }),
          h("div", {}, h("p", { class: "reading-word skel" }, "Checking"), h("p", { class: "reading-gloss skel" }, "Loading the directories"))),
        h("p", { class: "foot", role: "status", style: "display:flex;gap:8px;align-items:center;margin-top:12px" },
          h("span", { class: "spin", "aria-hidden": "true" }), `Checking ${waiting.map((provider) => provider.name).join(" and ")}.`));
    }
    // An unreachable source says nothing about the app, so an empty result is not "nothing known" either.
    if (failed.length && !observations.length) {
      const names = failed.map((provider) => provider.name).join(" and ");
      return h("section", { class: "reading reading-enter k-nothing" }, h("p", { class: "eyebrow" }, "On iPhone Duo"),
        h("div", { class: "reading-top" }, plate("nothing", false, { named: false, cls: "hero" }),
          h("div", {}, h("p", { class: "reading-word" }, "Couldn't check"),
            h("p", { class: "reading-gloss" }, `Couldn't reach ${names}. Try again in a moment.`))),
        h("button", { class: "btn btn-soft", style: "margin-top:12px", onclick: retry }, "Try again"));
    }
    const reading = readApp(observations);
    const words = PRESENTATION_WORDS[reading.kind];
    const section = h("section", { class: `reading reading-enter k-${reading.kind}` }, h("p", { class: "eyebrow" }, "On iPhone Duo"));

    if (reading.kind === "disagree") {
      const versus = h("div", { class: "versus" });
      reading.sides.forEach((side) => {
        const tested = side.observations.some((/** @type {any} */ item) => item.deviceTested === true);
        versus.append(h("figure", { class: `side k-${side.kind}` }, plate(side.kind, tested),
          h("figcaption", {}, PRESENTATION_WORDS[side.kind].word,
            h("span", { class: "cap", style: "display:block" }, side.observations.map((/** @type {any} */ item) => providerById(item.provider)?.name).join(", ")))));
      });
      section.append(versus, h("p", { class: "reading-word", style: "margin-top:16px" }, words.word), h("p", { class: "reading-gloss" }, words.gloss));
    } else {
      section.append(h("div", { class: "reading-top" }, plate(reading.kind, reading.tested, { cls: "hero" }),
        h("div", {}, h("p", { class: "reading-word" }, words.word), h("p", { class: "reading-gloss" }, words.gloss))));
    }

    const standing = h("div", { class: "standing" }, h("span", { class: `dot ${reading.tested ? "is-tested" : ""}`, "aria-hidden": "true" }));
    const line = h("div", {});
    if (reading.kind === "disagree") {
      line.append(h("span", { class: "strong" }, reading.tested ? "One of them tested it on a Duo." : "Neither tested it on a Duo."),
        h("span", { class: "foot" }, reading.sides.flatMap((side) => side.observations).map((/** @type {any} */ item) =>
          `${providerById(item.provider)?.name} checked ${item.appVersion ? "version " + item.appVersion : "it"}${fmtDate(item.checkedAt) ? " on " + fmtDate(item.checkedAt) : ""}`).join("; ") + "."));
    } else if (reading.lead) {
      const lead = reading.lead;
      line.append(h("span", { class: "strong" }, deviceLine(lead) + "."),
        reading.tested ? "" : ` ${BASIS_WORDS[lead.basis].phrase}`,
        h("span", { class: "foot" }, [providerById(lead.provider)?.name, fmtDate(lead.checkedAt) && "checked " + fmtDate(lead.checkedAt),
          lead.appVersion && "version " + lead.appVersion].filter(Boolean).join(" · ")));
    }
    // With nothing known, the words above have said all there is.
    if (reading.kind !== "nothing") { standing.append(line); section.append(standing); }

    for (const provider of waiting) {
      section.append(h("p", { class: "foot", style: "display:flex;gap:8px;align-items:center;margin-top:10px" },
        h("span", { class: "spin", "aria-hidden": "true" }), `Still loading ${provider.name}.`));
    }
    for (const provider of failed) {
      section.append(h("p", { class: "foot", style: "margin-top:10px" }, `Couldn't reach ${provider.name}, so their part is missing.`));
    }
    return section;
  }

  /** @param {App} app */
  function ownersBlock(app) {
    const links = providerLinks({ name: app.name, observations: app.observations });
    const quick = h("div", { class: "quick" });
    for (const provider of PROVIDERS.filter((item) => item.ownerReports)) {
      const link = links.find((item) => item.provider === provider.id);
      if (!link) continue;
      quick.append(h("a", { href: link.url, target: "_blank", rel: "noopener noreferrer" },
        h("span", { class: "q-name" }, provider.name, icon("out")),
        h("span", { class: "cap" }, link.kind === "search" ? `Search for “${app.name}”` : "Open their site")));
    }
    return h("section", { class: "owners" },
      h("h3", {}, "What owners say"),
      h("p", { class: "foot" }, `Duo owners post how apps run on these sites. ${appLabel} can't show their reports yet, so have a look there.`),
      quick,
      h("button", { class: "btn btn-primary btn-wide", onclick: () => report(app, "tried") }, icon("flag"), "Report how it runs"));
  }

  /** @param {string} key @param {string} label @param {Node} body */
  function disclosure(key, label, body) {
    const wrap = h("div", { class: "disc", "data-open": String(open.has(key)) });
    const toggle = h("button", { class: "btn btn-plain disc-toggle", "aria-expanded": String(open.has(key)) }, icon("chevron"), label);
    toggle.addEventListener("click", () => {
      const now = !open.has(key);
      if (now) open.add(key); else open.delete(key);
      wrap.dataset.open = String(now);
      toggle.setAttribute("aria-expanded", String(now));
    });
    wrap.append(toggle, h("div", { class: "disc-body" }, h("div", {}, body)));
    return wrap;
  }

  /**
   * One row per provider, always, in registry order. A community without a feed has the same row
   * with a link in place of a statement, so gaining a feed later fills the row in and moves nothing.
   * @param {(typeof PROVIDERS)[number]} provider @param {App} app
   */
  function sourceRow(provider, app) {
    const row = h("div", { class: "src src-enter" }, h("div", { class: "src-head" },
      h("span", { class: "src-name" }, provider.name),
      h("span", { class: "src-kind" }, provider.ownerReports ? "Owner reports" : "Directory")));
    const observation = app.observations.find((item) => item.provider === provider.id);
    const link = providerLinks({ name: app.name, observations: app.observations }).find((item) => item.provider === provider.id);

    if (!provider.feed) {
      row.append(h("p", { class: "src-quiet" }, "Owners post reports here. Have a look on their site."),
        h("div", { class: "src-actions" },
          link ? ext(link.url, link.kind === "search" ? `Search for “${app.name}”` : `Open ${provider.name}`) : null,
          h("button", { class: "btn btn-plain", onclick: () => report(app, "tried") }, "Report there")));
    } else if (status(provider.id) === "pending") {
      row.append(h("p", { class: "src-quiet", style: "display:flex;gap:8px;align-items:center" }, h("span", { class: "spin", "aria-hidden": "true" }), "Loading…"));
    } else if (status(provider.id) === "failed") {
      row.append(h("p", { class: "src-quiet" }, `Couldn't reach ${provider.name}.`),
        h("div", { class: "src-actions" }, h("button", { class: "btn btn-plain", onclick: retry }, "Try again")));
    } else if (!observation) {
      row.append(h("p", { class: "src-quiet" }, "Not listed here."),
        h("div", { class: "src-actions" }, h("button", { class: "btn btn-plain", onclick: () => report(app, "missing") }, `Suggest it to ${provider.name}`)));
    } else {
      const kind = statementKind(observation);
      const basis = BASIS_WORDS[observation.basis];
      row.append(
        h("div", { class: "src-say" }, glyph(kind, observation.deviceTested === true),
          h("div", {}, h("p", { class: "src-word" }, PRESENTATION_WORDS[kind].word),
            // Their own wording is the answer when it is a status this version cannot place.
            kind === "unrecognized" ? h("p", { class: "cap" }, `They call it “${observation.originalLabel ?? observation.originalStatus}”`) : null)),
        // The filled mark already says a test happened. The line under it says where the answer comes from, and when.
        h("p", { class: "foot src-meta" }, [basis.short, observation.deviceTested === true && observation.basis !== "device-test" && "Tested on a Duo",
          observation.appVersion && "version " + observation.appVersion,
          fmtDate(observation.checkedAt) && "checked " + fmtDate(observation.checkedAt)].filter(Boolean).join(" · ")));
      if (observation.summary) row.append(h("p", { class: "src-summary" }, observation.summary));
      if (observation.evidence.length) {
        const list = h("ul", {});
        for (const item of observation.evidence) {
          list.append(h("li", { class: "ev" }, h("span", { class: "ev-kind" }, BASIS_WORDS[item.kind].short),
            item.url ? h("a", { href: item.url, target: "_blank", rel: "noopener noreferrer" }, hostOf(item.url)) : h("span", { class: "cap" }, "no link"),
            h("span", { class: "ev-date" }, fmtDate(item.date) ?? "")));
        }
        row.append(disclosure(`${app.id}:${provider.id}`, `Sources (${observation.evidence.length})`, list));
      }
      row.append(h("div", { class: "src-actions" },
        observation.recordUrl ? ext(observation.recordUrl, `Open on ${provider.name}`) : null,
        h("button", { class: "btn btn-plain", onclick: () => report(app, "wrong") }, "Wrong or out of date?")));
    }
    return row;
  }

  /** @param {App} app */
  function sources(app) {
    const frag = document.createDocumentFragment();
    const card = h("div", { class: "card" });
    for (const provider of PROVIDERS) card.append(sourceRow(provider, app));
    frag.append(card);
    for (const shared of readApp(visible(app)).shared) {
      frag.append(h("div", { class: "shared" }, icon("link"),
        h("p", {}, h("span", { class: "strong" }, "Same source. "),
          `${shared.providers.map((id) => providerById(id)?.name).join(" and ")} both point to the same page at ${hostOf(shared.url)}, so that's one finding.`)));
    }
    return frag;
  }

  /**
   * Where a report can go: a titled card per intent, the one asked about first. Reports go to the
   * communities on their own sites, so every route is a link out, with the App Store link copied on the way.
   *
   * @param {App} app
   * @param {Intent} focus
   * @param {object} how
   * @param {(app: App) => void} how.copyLink         Copies the app's App Store link, for pasting into their form.
   * @param {string | null} [how.defaultSite]         The provider the person reports to by default, where that is kept.
   * @param {((providerId: string) => void) | null} [how.onDefault]  Makes a provider the default, where that is kept.
   * @param {string} [how.note]                       The line under the routes, where copying works differently.
   * @param {string} [how.copyLabel]                  What the button says, where something other than the link is copied.
   */
  function reportBody(app, focus, how) {
    const routes = reportRoutes(app.observations, PROVIDERS);
    const frag = document.createDocumentFragment();
    for (const intent of /** @type {Intent[]} */ ([focus, ...["tried", "wrong", "missing"].filter((item) => item !== focus)])) {
      const group = routes.filter((route) => route.intent === intent)
        .sort((a, b) => Number(b.provider === how.defaultSite) - Number(a.provider === how.defaultSite));
      if (!group.length) continue;
      const card = h("div", { class: "card" });
      for (const route of group) {
        const provider = /** @type {any} */ (providerById(route.provider));
        const isDefault = how.defaultSite === provider.id;
        card.append(h("div", { class: "route" },
          h("p", { class: "strong" }, provider.name, isDefault ? h("span", { class: "badge" }, "Your default") : null),
          h("p", { class: "foot" }, intent === "wrong" ? `Fixes to this listing go to ${provider.name}.` : `Opens their form at ${hostOf(route.url)}.`),
          h("div", { class: "route-actions" },
            h("a", { class: "btn btn-soft", href: route.url, target: "_blank", rel: "noopener noreferrer", onclick: () => how.copyLink(app) }, icon("paste"), how.copyLabel ?? "Copy link and open"),
            route.recordUrl ? ext(route.recordUrl, "Their listing", "btn btn-plain") : null,
            intent === "tried" && !isDefault && how.onDefault ? h("button", { class: "btn btn-plain", onclick: () => how.onDefault?.(provider.id) }, "Make my default") : null)));
      }
      frag.append(h("h3", { class: "section-title", style: "margin-top:16px" }, TITLES[intent]), card);
    }
    frag.append(h("p", { class: "cap", style: "margin:12px 4px 0" }, how.note ?? "The App Store link is copied, so you can paste it into their form."));
    return frag;
  }

  return { visible, readingBlock, ownersBlock, sources, reportBody };
}
