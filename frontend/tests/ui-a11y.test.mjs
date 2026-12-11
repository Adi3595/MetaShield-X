import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const FRONTEND_URL = process.env.FRONTEND_URL || "http://localhost:3000";
const SRC_ROOT = path.resolve(import.meta.dirname, "..", "src");

const ROUTES = [
  "/",
  "/dashboard",
  "/injector",
  "/lab",
  "/models",
  "/risk",
  "/explainability",
  "/threat/EVT_TEST",
];

test("Rendered routes return 200 with valid HTML, lang, landmarks, and zero error boundaries", async () => {
  for (const route of ROUTES) {
    const res = await fetch(`${FRONTEND_URL}${route}`);
    assert.equal(res.status, 200, `Expected 200 for ${route}, got ${res.status}`);
    const html = await res.text();

    assert.match(html, /<html[^>]+lang="en"/i, `${route} missing lang="en"`);
    assert.match(html, /<title>[^<]+<\/title>/i, `${route} missing <title>`);
    assert.ok(!html.includes("Application error:"), `${route} rendered Application error`);

    if (route === "/") {
      assert.match(html, /aria-label="Hero navigation"/, "Home missing Hero navigation aria-label");
      assert.match(html, /clamp\(/, "Home missing fluid clamp() sizing");
    } else {
      assert.match(html, /href="#main-content"/, `${route} missing skip-to-content link`);
      assert.match(html, /id="main-content"/, `${route} missing main-content landmark`);
      assert.match(html, /aria-label="Primary navigation"/, `${route} missing primary nav label`);
      if (!route.startsWith("/threat/")) {
        assert.match(html, /aria-current="page"/, `${route} missing aria-current="page"`);
      }
    }
  }
});

test("Form inputs on Injector, Lab, and Models bind labels with htmlFor/id", async () => {
  const checks = [
    {
      route: "/injector",
      ids: ["inj-src-ip", "inj-dst-ip", "inj-proto", "inj-port", "inj-ttl", "inj-flags", "inj-pkts", "inj-bytes", "inj-dur", "inj-payload"],
    },
    { route: "/lab", ids: ["lab-vector-family"] },
    { route: "/models", ids: ["models-dataset-select"] },
  ];

  for (const { route, ids } of checks) {
    const res = await fetch(`${FRONTEND_URL}${route}`);
    const html = await res.text();
    for (const id of ids) {
      assert.ok(html.includes(`id="${id}"`), `${route} missing id="${id}"`);
      assert.ok(html.includes(`for="${id}"`), `${route} missing <label for="${id}">`);
    }
  }
});

test("Accessibility CSS and reduced-motion rules are present", () => {
  const css = fs.readFileSync(path.join(SRC_ROOT, "app", "globals.css"), "utf8");
  assert.match(css, /:focus-visible/, "Missing :focus-visible outline rule");
  assert.match(css, /prefers-reduced-motion:\s*reduce/, "Missing prefers-reduced-motion rule");
  assert.match(css, /overflow-x:\s*hidden/, "Missing overflow-x guard");
});

test("Brand logo, icon.svg, favicon.ico, apple-icon.png, and manifest serve 200", async () => {
  const assets = [
    "/icon.svg",
    "/favicon.ico",
    "/apple-icon.png",
    "/logo.svg",
    "/manifest.webmanifest",
  ];
  for (const asset of assets) {
    const res = await fetch(`${FRONTEND_URL}${asset}`);
    assert.equal(res.status, 200, `Expected 200 for ${asset}, got ${res.status}`);
  }
});
