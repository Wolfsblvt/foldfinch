import assert from "node:assert/strict";
import { test } from "node:test";
import { findPlace } from "../src/page.js";

/**
 * The few things `findPlace` asks of a page, without a browser.
 *
 * @param {string} localName
 * @param {any[]} [children]
 */
function el(localName, children = []) {
  const node = { localName, children, /** @type {any} */ parentElement: null, /** @type {any} */ parentNode: null, /** @type {any} */ nextSibling: null };
  children.forEach((child, index) => {
    child.parentElement = node;
    child.parentNode = node;
    child.nextSibling = children[index + 1] ?? null;
  });
  return node;
}

/** @param {any} root @param {string} name @returns {any} */
function first(root, name) {
  for (const child of root.children) {
    if (child.localName === name) return child;
    const found = first(child, name);
    if (found) return found;
  }
  return null;
}

/** @param {any} body */
function page(body) {
  return /** @type {any} */ ({
    body,
    querySelector: (/** @type {string} */ selector) => (selector === "main h1" ? (first(body, "main") ? first(first(body, "main"), "h1") : null) : first(body, selector)),
  });
}

test("the section goes after the whole block that holds the app's name", () => {
  const heading = el("h1");
  const lockup = el("section", [el("div", [el("div", [el("section", [heading, el("p")])])])]);
  const ratings = el("section");
  const container = el("div", [lockup, ratings]);
  const doc = page(el("body", [el("nav", [el("h1")]), el("main", [container])]));

  assert.deepEqual(findPlace(doc), { parent: container, before: ratings });
});

test("a heading with no block around it gets the section straight after it", () => {
  const heading = el("h1");
  const next = el("p");
  const main = el("main", [heading, next]);

  assert.deepEqual(findPlace(page(el("body", [main]))), { parent: main, before: next });
});

test("the last block on a page is followed by the section at the end", () => {
  const lockup = el("header", [el("h1")]);
  const main = el("main", [lockup]);

  assert.deepEqual(findPlace(page(el("body", [main]))), { parent: main, before: null });
});

test("a page that has not drawn a name yet has no place", () => {
  assert.equal(findPlace(page(el("body", [el("main", [el("div")])]))), null);
});
