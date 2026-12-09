// @ts-check
/**
 * Reads the directories' own files through whatever hosts the page.
 *
 * The page never touches the network. The host (the iOS app) fetches each provider's documented file,
 * keeps the last good copy on the device, and hands the text over when asked. This module asks, runs
 * the text through the provider's adapter in `compat-core`, and reports what it holds per provider.
 *
 * A provider is asked twice: first for the copy already on the device, so answers appear at once, then
 * for a current one. One provider failing never touches another, and a failed refresh keeps the last
 * good copy.
 */
import { PROVIDERS } from "../../packages/compat-core/src/providers/registry.js";

/**
 * What the host answers for one provider.
 * @typedef {object} Reply
 * @property {string | null} [text]       The file, or null when there is none or it is the copy the page already has.
 * @property {string | null} [savedAt]    When the host downloaded that copy. Not when the provider changed it.
 * @property {string | null} [checkedAt]  When the host last heard from the provider, changed or not.
 * @property {"offline" | "unreachable" | "unreadable" | null} [problem]  Why the last attempt gave nothing new.
 * @property {boolean} [sample]           True when the host serves its bundled sample instead of the network.
 *
 * What the page holds for one provider.
 * @typedef {object} Held
 * @property {"pending" | "ok" | "failed"} state  `failed` only when there is no copy at all.
 * @property {import("../../packages/compat-core/src/observation.js").ProviderSnapshot | null} snapshot
 * @property {string | null} savedAt
 * @property {string | null} checkedAt
 * @property {"offline" | "unreachable" | "unreadable" | null} problem
 * @property {boolean} sample
 *
 * @typedef {{ postMessage(message: { feed: string, want: "saved" | "current" | "fresh", have: string | null }): Promise<Reply> }} Port
 */

/** @returns {Port | null} The host's port, when the page runs inside the app. */
export function hostPort() {
  return /** @type {any} */ (globalThis).webkit?.messageHandlers?.feeds ?? null;
}

/**
 * @param {Port} port
 * @param {(held: Record<string, Held>) => void} onChange  Called whenever what is held changes.
 * @param {readonly (typeof PROVIDERS)[number][]} [providers]
 * @returns {{ held: Record<string, Held>, ready: Promise<void>, refresh(): Promise<void> }}
 */
export function followDirectories(port, onChange, providers = PROVIDERS) {
  const feeds = providers.filter((provider) => provider.feed);
  /** @type {Record<string, Held>} */ const held = {};
  for (const provider of feeds) {
    held[provider.id] = { state: "pending", snapshot: null, savedAt: null, checkedAt: null, problem: null, sample: false };
  }

  /** @param {(typeof PROVIDERS)[number]} provider @param {"saved" | "current" | "fresh"} want */
  async function ask(provider, want) {
    const entry = held[provider.id];
    /** @type {Reply} */ let reply;
    try {
      reply = (await port.postMessage({ feed: provider.id, want, have: entry.savedAt })) ?? {};
    } catch {
      reply = { problem: "unreachable" };
    }
    let problem = reply.problem ?? null;
    if (typeof reply.text === "string") {
      try {
        // The adapter throws on a payload that is not a feed at all. The copy already held then stands.
        entry.snapshot = /** @type {any} */ (provider.feed).normalize(JSON.parse(reply.text));
        entry.savedAt = reply.savedAt ?? null;
      } catch {
        problem = "unreadable";
      }
    }
    entry.checkedAt = reply.checkedAt ?? entry.checkedAt;
    entry.sample = reply.sample === true;
    if (want !== "saved") entry.problem = problem;
  }

  /** @param {(typeof PROVIDERS)[number]} provider @param {"current" | "fresh"} want */
  async function load(provider, want) {
    const entry = held[provider.id];
    if (!entry.snapshot) {
      await ask(provider, "saved");
      if (entry.snapshot) { entry.state = "ok"; onChange(held); }
    }
    await ask(provider, want);
    entry.state = entry.snapshot ? "ok" : "failed";
    onChange(held);
  }

  /** @param {"current" | "fresh"} want */
  const run = (want) => Promise.all(feeds.map((provider) => load(provider, want))).then(() => undefined);

  return {
    held,
    ready: run("current"),
    refresh() {
      for (const provider of feeds) if (!held[provider.id].snapshot) held[provider.id].state = "pending";
      onChange(held);
      return run("fresh");
    },
  };
}
