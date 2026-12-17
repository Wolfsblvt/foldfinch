// @ts-check
/**
 * What the person in a photograph keeps and saw, so the screens that show a person's own things have
 * something to show in a browser and in a photograph. Inside the app, the person's own take their place.
 * The page and the native screens read these same examples, so their photographs show the same library.
 */
import { readSeenList } from "./sightings.js";

/** The apps a photograph's library keeps, by App Store ID: Petit Planet and Netflix. */
export const EXAMPLE_SAVED = Object.freeze([6776621908, 363590051]);

/** What a photograph's person saw themselves, newest first. */
export const EXAMPLE_SEEN = readSeenList([
  { id: "example-1", appId: 6776621908, name: "Petit Planet", saw: "bars", note: "Only when turned sideways.", at: "2026-12-09T18:20:00", system: "iOS 27.1", device: "iPhone18,4" },
  { id: "example-2", appId: 363590051, name: "Netflix", saw: "fills", at: "2026-12-07T09:05:00", system: "iOS 27.1", device: "iPhone18,4" },
]);
