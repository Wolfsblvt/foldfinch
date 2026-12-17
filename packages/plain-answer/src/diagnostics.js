// @ts-check
/**
 * What a tester copies when something is off: which build this is, the system and the model, each
 * directory's copy, and the extensions. Facts about the app and the data it downloaded. Nothing about
 * the person: not what they looked up, kept or saw, and no identifier of them or of the device.
 */

/**
 * @typedef {object} DirectoryFacts
 * @property {string} name
 * @property {"ok" | "pending" | "failed"} state
 * @property {number | null} records        How many apps the copy on the device lists.
 * @property {string | null} updated        The date the directory gives its own data.
 * @property {string | null} saved          When this copy was downloaded.
 * @property {string | null} checked        When the directory last answered, changed or not.
 * @property {string | null} problem        Why the last check gave nothing new, or null.
 *
 * @typedef {object} DiagnosticsInput
 * @property {string} app                                              The app's name.
 * @property {{ version: string, build: string | null } | null} about  Which build, or null outside an app.
 * @property {{ system: string | null, model: string | null } | null} device
 * @property {boolean} sample                                          True when the bundled sample is shown.
 * @property {DirectoryFacts[]} directories
 * @property {{ safari: boolean, share: boolean } | null} built        The extensions in this build, or null when not known.
 * @property {"on" | "off" | "unknown"} safariOn                       Whether the Safari section is on, where the system says.
 *
 * @typedef {{ title: string, value: string }} DiagnosticsRow
 */

/** The last check's problem, in words. A value that is not one of these is shown as it came. */
export const CHECK_PROBLEMS = Object.freeze({
  offline: "the device was offline",
  unreachable: "the directory could not be reached",
  unreadable: "what came back could not be read",
});

/**
 * A moment as text that reads the same everywhere: "2026-12-15 19:10 UTC". A bare date stays a date.
 * @param {string | null | undefined} iso
 * @returns {string | null}
 */
export function stamp(iso) {
  if (typeof iso !== "string" || !iso) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const time = Date.parse(iso);
  if (Number.isNaN(time)) return null;
  return `${new Date(time).toISOString().slice(0, 16).replace("T", " ")} UTC`;
}

/** @param {DirectoryFacts} directory @param {boolean} sample */
function directoryLine(directory, sample) {
  if (directory.state === "pending") return "Not loaded yet.";
  const check = directory.problem
    ? `Last check failed: ${/** @type {Record<string, string>} */ (CHECK_PROBLEMS)[directory.problem] ?? directory.problem}.`
    : sample ? "The bundled sample. No directory was asked." : "Last check: no problem.";
  if (directory.state === "failed" || directory.records === null) return `No copy on the device. ${check}`;
  const parts = [`${directory.records} apps`];
  if (stamp(directory.updated)) parts.push(`their data is from ${stamp(directory.updated)}`);
  if (stamp(directory.saved)) parts.push(`downloaded ${stamp(directory.saved)}`);
  if (stamp(directory.checked)) parts.push(`last answered ${stamp(directory.checked)}`);
  return `${parts.join(", ")}. ${check}`;
}

/**
 * The rows of the diagnostics screen, in order. The same rows are what is copied.
 * @param {DiagnosticsInput} info
 * @returns {DiagnosticsRow[]}
 */
export function diagnostics(info) {
  const version = info.about ? (info.about.build ? `${info.about.version} (${info.about.build})` : info.about.version) : "Not an app build";
  const safari = !info.built ? "Not known here."
    : !info.built.safari ? "Not in this build."
    : info.safariOn === "on" ? "In this build. Turned on."
    : info.safariOn === "off" ? "In this build. Turned off."
    : "In this build. The system doesn't say whether it is on.";
  const share = !info.built ? "Not known here."
    : !info.built.share ? "Not in this build."
    : "In this build. The system doesn't tell an app whether it is on.";
  return [
    { title: info.app, value: version },
    { title: "System", value: info.device?.system ?? "Not known" },
    { title: "Device model", value: info.device?.model ?? "Not known" },
    ...info.directories.map((directory) => ({ title: directory.name, value: directoryLine(directory, info.sample) })),
    { title: "Safari section", value: safari },
    { title: "Share Sheet action", value: share },
  ];
}

/**
 * The rows as text to paste into a message.
 * @param {DiagnosticsRow[]} rows
 * @param {string} [at]  When it was copied, as an ISO time.
 */
export function diagnosticsText(rows, at) {
  const copied = stamp(at);
  return [...rows.map((row) => `${row.title}: ${row.value}`), ...(copied ? [`Copied ${copied}`] : [])].join("\n");
}
