// @ts-check
/**
 * Draws a page into a PNG with a Chromium-family browser, headless and on a profile of its own. The showcase
 * and the App Store images both use it.
 */
import { spawnSync } from "node:child_process";
import { closeSync, existsSync, openSync, readSync } from "node:fs";
import { pathToFileURL } from "node:url";

const BROWSERS = [
  process.env.SHOWCASE_BROWSER,
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
];

/** The browser to draw with, or null where none is installed. `SHOWCASE_BROWSER` names one. */
export const findBrowser = () => BROWSERS.find((path) => path && existsSync(path)) ?? null;

/** The width and height a PNG file says it has, or null where there is no PNG. @param {string} path */
export function sizeOf(path) {
  if (!existsSync(path)) return null;
  const head = Buffer.alloc(24);
  const file = openSync(path, "r");
  readSync(file, head, 0, 24, 0);
  closeSync(file);
  return { width: head.readUInt32BE(16), height: head.readUInt32BE(20) };
}

/**
 * Draws one page. The window is `width` by `height` CSS pixels and the picture `scale` times that.
 *
 * @param {string} browser
 * @param {{ page: string, target: string, width: number, height: number, scale: number, profile: string }} job
 * @returns {{ made: boolean, said: string }} whether the picture came out at its size, and if not, why
 */
export function drawPage(browser, { page, target, width, height, scale, profile }) {
  const ran = spawnSync(browser, [
    "--headless", "--disable-gpu", "--hide-scrollbars", "--no-first-run", "--no-default-browser-check", "--disable-extensions",
    `--user-data-dir=${profile}`, `--force-device-scale-factor=${scale}`, `--window-size=${width},${height}`, `--screenshot=${target}`,
    pathToFileURL(page).href,
  ], { windowsHide: true, timeout: 90_000, stdio: "ignore" });
  const size = sizeOf(target);
  const made = ran.status === 0 && size?.width === scale * width && size.height === scale * height;
  return { made, said: made ? "" : `${size ? `${size.width} by ${size.height}` : "no file"}, exit ${ran.status ?? ran.error?.message}` };
}
