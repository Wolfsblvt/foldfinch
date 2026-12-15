// @ts-check
import { DUOKITS_WORDS, normalizeDuoKits } from "./duokits.js";
import { WORKSONDUO_WORDS, normalizeWorksOnDuo } from "./worksonduo.js";

/**
 * Everything the product knows about one community source, in one place.
 *
 * A provider is added by adding one entry here. Nothing else lists providers: attribution, report
 * actions, quick links and data loading all read this registry. A community can therefore be present
 * as a link and report destination first, and gain a `feed` later without any other change.
 *
 * @typedef {object} Provider
 * @property {string} id                 Stable id. Stored in caches and settings; never rename.
 * @property {string} name               Display name, as the community writes it.
 * @property {string} homepage
 * @property {string} collects           One plain sentence: what kind of evidence this community holds.
 * @property {boolean} ownerReports      True when Duo owners report their own experience there.
 * @property {string} reads              One plain sentence: what the product reads from it, or that it reads nothing.
 * @property {string} reuse              What the community says about reuse of its content, as observed.
 * @property {ProviderFeed | null} feed  Null while the community publishes no data we may read.
 * @property {string | null} reportUrl   Where a person reports or submits. Null when no route is known.
 * @property {string | null} reportHow   One plain sentence: what reporting there is like. Null with no route.
 * @property {string | null} searchUrl   The site's own search form, with `{query}` where the term goes.
 *
 * @typedef {object} ProviderFeed
 * @property {string} url
 * @property {string} license            Licence of the data, as an SPDX id.
 * @property {string} licenseName        The licence as a person reads it.
 * @property {string} licenseUrl         The licence's own page.
 * @property {string} attribution        The credit line the provider asks for.
 * @property {ProviderWords} words       The provider's own words for how an app uses the display.
 * @property {(feed: unknown) => import("../observation.js").ProviderSnapshot} normalize
 *
 * @typedef {object} ProviderWords
 * @property {string} field              The field of their record that holds the word.
 * @property {Readonly<Record<string, import("../observation.js").Presentation>>} presentation
 *   Each of their words, and the presentation it is read as. The adapter's own table, not a copy.
 *
 * @typedef {object} ProviderLink
 * @property {string} provider           Provider id.
 * @property {"record" | "search" | "home"} kind
 *   `record` is the provider's own page for exactly this app. `search` opens the provider's search for
 *   the app's name and promises nothing about what it finds. `home` is the fallback.
 * @property {string} url
 */

/** @type {readonly Provider[]} */
export const PROVIDERS = Object.freeze([
  {
    id: "worksonduo",
    name: "WorksOnDuo",
    homepage: "https://worksonduo.com/",
    collects: "A directory built from store listings, build metadata and Apple's showcases.",
    ownerReports: false,
    reads: "Its public app list: each app's App Store ID and name, its status, what that status rests on, and the link to its page there.",
    reuse: "CC BY 4.0, with a link to worksonduo.com. App names, icons and App Store details stay with their owners.",
    feed: {
      url: "https://worksonduo.com/api/v1/apps.json",
      license: "CC-BY-4.0",
      licenseName: "CC BY 4.0",
      licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
      attribution: "Data from WorksOnDuo (worksonduo.com), CC BY 4.0",
      words: WORKSONDUO_WORDS,
      normalize: normalizeWorksOnDuo,
    },
    reportUrl: "https://worksonduo.com/submit",
    reportHow: "A form on their site. A person there reads it before anything is listed.",
    searchUrl: null,
  },
  {
    id: "duokits",
    name: "DuoKits",
    homepage: "https://duokits.com/",
    collects: "A directory of apps that say they support the Duo, from listings and developer statements.",
    ownerReports: false,
    reads: "Its public app list: each app's App Store link and name, its tier, what that tier rests on, and the link to its page there.",
    reuse: "CC BY 4.0, with credit and a link to the app's page there.",
    feed: {
      url: "https://duokits.com/apps.json",
      license: "CC-BY-4.0",
      licenseName: "CC BY 4.0",
      licenseUrl: "https://creativecommons.org/licenses/by/4.0/",
      attribution: "Data from DuoKits (duokits.com), CC BY 4.0",
      words: DUOKITS_WORDS,
      normalize: normalizeDuoKits,
    },
    reportUrl: "https://duokits.com/submit",
    reportHow: "A form on their site, or email. It is made for developers listing an app more than for owners.",
    searchUrl: null,
  },
  {
    id: "isitduoready",
    name: "Is it Duo-ready?",
    homepage: "https://isitduoready.com/",
    collects: "Reports from Duo owners about how apps behave on their own device.",
    ownerReports: true,
    reads: "Nothing. No data file was found there and no terms for reuse, so it is linked to and never read.",
    reuse: "States no terms for reuse.",
    feed: null,
    reportUrl: "https://isitduoready.com/add",
    reportHow: "A form on their site, with no account. An app that is already listed takes reports on its own page.",
    searchUrl: "https://isitduoready.com/apps?q={query}",
  },
  {
    id: "fitsduo",
    name: "Fits Duo",
    homepage: "https://fitsduo.com/",
    collects: "Reports from Duo owners about how apps fit the unfolded display.",
    ownerReports: true,
    reads: "Nothing. No data file was found there and no terms for reuse, so it is linked to and never read.",
    reuse: "States no terms for reuse.",
    feed: null,
    reportUrl: "https://fitsduo.com/request",
    reportHow: "A form on their site. An app that is already listed has “Send report” on its own page.",
    searchUrl: "https://fitsduo.com/?q={query}",
  },
]);

/**
 * @param {string} id
 * @returns {Provider | null}
 */
export function providerById(id) {
  return PROVIDERS.find((provider) => provider.id === id) ?? null;
}

/**
 * One quick link per provider for an app: the best page that provider has for it.
 *
 * A provider's own record page wins. Without one, the link opens the provider's own search for the
 * app's name. That is a search the person looks at, not a match: nothing is claimed about the result.
 * Without a name or a search form, the link goes to the provider's homepage.
 *
 * @param {object} app
 * @param {string | null} [app.name]   The app's display name, from the App Store page or any observation.
 * @param {import("../observation.js").Observation[]} [app.observations]  Observations for this one app.
 * @param {readonly Provider[]} [providers]
 * @returns {ProviderLink[]}
 */
export function providerLinks({ name = null, observations = [] } = {}, providers = PROVIDERS) {
  const query = typeof name === "string" ? name.trim() : "";
  return providers.map((provider) => {
    const record = observations.find((item) => item.provider === provider.id && item.recordUrl);
    if (record?.recordUrl) return { provider: provider.id, kind: "record", url: record.recordUrl };
    if (provider.searchUrl && query) {
      return {
        provider: provider.id,
        kind: "search",
        url: provider.searchUrl.replace("{query}", encodeURIComponent(query)),
      };
    }
    return { provider: provider.id, kind: "home", url: provider.homepage };
  });
}
