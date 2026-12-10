// @ts-check
/**
 * A few lines of bundling, so a page or an extension runs the same modules the tests do, as one file
 * with no loader and nothing fetched.
 *
 * It handles the two forms this repository writes: `import { a, b } from "./file.js";` and
 * `export const | function | class`. Anything else stops the build, so a module is never half bundled.
 */
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");

/**
 * One script holding an entry module and everything it imports, dependencies first.
 *
 * @param {string} entry  Absolute path of the module to start from.
 * @param {Record<string, unknown>} [globals]  Values the build hands to the modules, set on `globalThis` first.
 * @returns {string}
 */
export function bundleScript(entry, globals = {}) {
  /** @type {Map<string, string>} */ const modules = new Map();

  /** @param {string} path */
  function bundle(path) {
    if (modules.has(path)) return;
    modules.set(path, ""); // reserve the slot first, so the order stays dependency-first
    /** @type {string[]} */ const names = [];
    const code = readFileSync(path, "utf8")
      .replace(/^import\s*\{([^}]+)\}\s*from\s*"([^"]+)";?[ \t]*$/gm, (_, list, from) => {
        const target = resolve(dirname(path), from);
        bundle(target);
        return `const {${list}} = __modules[${JSON.stringify(target)}];`;
      })
      .replace(/^export\s+(const|function|class)\s+([A-Za-z_$][\w$]*)/gm, (_, kind, name) => {
        names.push(name);
        return `${kind} ${name}`;
      });
    if (/^\s*(import|export)\s/m.test(code)) throw new Error(`${path}: an import or export this bundler does not handle`);
    modules.delete(path);
    modules.set(path, `__modules[${JSON.stringify(path)}] = (function () {\n"use strict";\n${code}\nreturn { ${names.join(", ")} };\n})();`);
  }
  bundle(entry);

  return [
    ...Object.entries(globals).map(([name, value]) => `globalThis.${name} = ${JSON.stringify(value).replace(/</g, "\\u003c")};`),
    "const __modules = {};",
    ...modules.values(),
    // The paths are only keys. Without the folder they were built in, the output is the same on every machine.
  ].join("\n").replaceAll(root.replaceAll("\\", "\\\\"), "");
}

/**
 * A stylesheet with every `@use "file.css"` comment replaced by that file, in place, so rules keep the
 * order they are written in whichever file holds them.
 *
 * @param {string} path  Absolute path of the stylesheet.
 * @returns {string}
 */
export function stylesheet(path) {
  return readFileSync(path, "utf8").replace(/^\/\* @use "([^"]+)" \*\/[ \t]*$/gm, (_, from) => stylesheet(resolve(dirname(path), from)).trimEnd());
}

/** The stylesheet the Share Sheet lookup carries into its shadow root. @returns {string} */
export function lookupStyles() {
  return stylesheet(resolve(root, "packages/web-section/src/styles/lookup.css"));
}

/** The stylesheet the App Store page section carries into its shadow root. @returns {string} */
export function sectionStyles() {
  return stylesheet(resolve(root, "packages/web-section/src/styles/shadow.css"));
}
