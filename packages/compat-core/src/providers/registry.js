// @ts-check
import { normalizeDuoKits } from "./duokits.js";
import { normalizeWorksOnDuo } from "./worksonduo.js";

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
 * @property {ProviderFeed | null} feed  Null while the community publishes no data we may read.
 * @property {string | null} reportUrl   Where a person reports or submits. Null when no route is known.
 * @property {string | null} searchUrl   The site's own search form, with `{query}` where the term goes.
 *
 * @typedef {object} ProviderFeed
 * @property {string} url
 * @property {string} license            Licence of the data, as an SPDX id.
 * @property {string} attribution        The credit line the provider asks for.
 * @property {(feed: unknown) => import("../observation.js").ProviderSnapshot} normalize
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
    feed: {
      url: "https://worksonduo.com/api/v1/apps.json",
      license: "CC-BY-4.0",
      attribution: "Data from WorksOnDuo (worksonduo.com), CC BY 4.0",
      normalize: normalizeWorksOnDuo,
    },
    reportUrl: "https://worksonduo.com/submit",
    searchUrl: null,
  },
  {
    id: "duokits",
    name: "DuoKits",
    homepage: "https://duokits.com/",
    collects: "A directory of apps that say they support the Duo, from listings and developer statements.",
    ownerReports: false,
    feed: {
      url: "https://duokits.com/apps.json",
      license: "CC-BY-4.0",
      attribution: "Data from DuoKits (duokits.com), CC BY 4.0",
      normalize: normalizeDuoKits,
    },
    reportUrl: "https://duokits.com/submit",
    searchUrl: null,
  },
  {
    id: "isitduoready",
    name: "Is it Duo-ready?",
    homepage: "https://isitduoready.com/",
    collects: "Reports from Duo owners about how apps behave on their own device.",
    ownerReports: true,
    feed: null,
    reportUrl: "https://isitduoready.com/add",
    searchUrl: "https://isitduoready.com/apps?q={query}",
  },
  {
    id: "fitsduo",
    name: "Fits Duo",
    homepage: "https://fitsduo.com/",
    collects: "Reports from Duo owners about how apps fit the unfolded display.",
    ownerReports: true,
    feed: null,
    reportUrl: "https://fitsduo.com/request",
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
