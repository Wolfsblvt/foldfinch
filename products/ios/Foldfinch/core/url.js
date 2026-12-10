// @ts-check
/**
 * The few parts of `URL` the core reads, for an engine that has none.
 *
 * JavaScriptCore on its own is the language and nothing else: no `URL`. The core reads a link's
 * scheme, host and path, to recognise an App Store listing and to keep only web links. This parses
 * those and throws on what is not an absolute link, as `URL` does. It is not a full URL parser, and
 * a page or Node never uses it.
 */
export class PlainURL {
  /** @param {unknown} input */
  constructor(input) {
    const text = String(input).replace(/[\t\n\r]/g, "").trim();
    const scheme = /^([a-zA-Z][a-zA-Z0-9+.-]*):/.exec(text);
    if (!scheme) throw new TypeError("Invalid URL");
    this.protocol = scheme[1].toLowerCase() + ":";
    let rest = text.slice(scheme[0].length);
    this.host = "";
    this.hostname = "";
    if (this.protocol !== "http:" && this.protocol !== "https:") {
      this.pathname = rest.replace(/[?#].*$/s, "");
      return;
    }
    rest = rest.replace(/\\/g, "/");
    const parts = /^\/\/([^/?#]*)([^?#]*)/.exec(rest);
    if (!parts) throw new TypeError("Invalid URL");
    const authority = parts[1].slice(parts[1].lastIndexOf("@") + 1);
    const port = /:(\d*)$/.exec(authority);
    this.hostname = (port ? authority.slice(0, port.index) : authority).toLowerCase();
    if (!this.hostname || /[\s<>^|%]/.test(this.hostname)) throw new TypeError("Invalid URL");
    const usual = this.protocol === "http:" ? "80" : "443";
    this.host = port && port[1] && port[1] !== usual ? `${this.hostname}:${port[1]}` : this.hostname;
    // `a/./b` is `a/b` and `a/x/../b` is `a/b`, as a browser reads them.
    /** @type {string[]} */ const kept = [];
    const segments = parts[2].split("/").slice(1);
    segments.forEach((segment, index) => {
      const last = index === segments.length - 1;
      if (segment === "." || /^%2e$/i.test(segment)) { if (last) kept.push(""); return; }
      if (segment === ".." || /^(\.|%2e){2}$/i.test(segment)) { kept.pop(); if (last) kept.push(""); return; }
      kept.push(segment);
    });
    this.pathname = "/" + kept.join("/");
  }
}
