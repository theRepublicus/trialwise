// Test harness: serves site/ under a GitHub Pages-style base path and answers
// registry requests from fixtures. Every other external request is blocked and recorded.
import { chromium } from "playwright-core";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BREAST, LUNG, XSS, ANZ } from "./fixtures.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
export const SITE_DIR = process.env.TW_SITE_DIR || path.resolve(here, "../../site");
export const ORIGIN = "https://twtest.local";
export const BASE = ORIGIN + "/trialwise/";
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".jpg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml" };

export function registry() {
  return {
    fail: false,          // ClinicalTrials.gov returns 503
    anzFail: false,       // data/anzctr.json returns 404
    xss: false,           // add the XSS fixture to breast searches
    delay: {},            // { lung: 800 } ms delay per cancer keyword
    overrides: {},        // id -> study object returned by filter.ids rechecks (null = omitted)
    extra: [],            // extra studies added to breast searches (regression fixtures)
    idsDelay: 0,          // ms delay for filter.ids (shortlist re-check) requests
    endless: false,       // every search page says there are more pages (tests the page cap)
    calls: [],            // registry URLs requested
    external: [],         // any other non-site request (should stay empty)
  };
}

function ctResponse(reg, url) {
  const q = url.searchParams;
  if (q.get("countTotal")) return { totalCount: 861, studies: [] };
  const statuses = (q.get("filter.overallStatus") || "").split(",").filter(Boolean);
  const all = [...BREAST, ...LUNG, ...XSS, ...reg.extra];
  let studies;
  if (q.get("filter.ids")) {
    const ids = q.get("filter.ids").split(",");
    studies = ids.map(id => (id in reg.overrides ? reg.overrides[id] : all.find(s => s.protocolSection.identificationModule.nctId === id))).filter(Boolean);
  } else {
    const cond = (q.get("query.cond") || "").toLowerCase();
    studies = cond.includes("lung cancer") && !cond.includes("breast") ? LUNG : cond.includes("breast") ? [...BREAST, ...(reg.xss ? XSS : []), ...reg.extra] : [];
  }
  if (statuses.length) studies = studies.filter(s => statuses.includes(s.protocolSection.statusModule.overallStatus));
  return { studies };
}

export async function launch() {
  return chromium.launch({ channel: "chrome", headless: true });
}

export async function openPage(browser, { reg = registry(), viewport = { width: 1280, height: 900 }, reducedMotion = "no-preference", entry = "registry.html", hash = "#home", storage = null, signedIn = true } = {}) {
  const context = await browser.newContext({ viewport, reducedMotion });
  context.setDefaultTimeout(Number(process.env.TW_TIMEOUT || 30000));
  const page = await context.newPage();
  page.errors = [];
  page.on("pageerror", e => page.errors.push(String(e)));
  await context.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.origin === ORIGIN && url.pathname.startsWith("/trialwise/")) {
      const rel = url.pathname.slice("/trialwise/".length) + (url.pathname.endsWith("/") ? "index.html" : "");
      if (rel === "data/postcodes.json" && reg.postcodes) {
        return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ source: "test", p: reg.postcodes }) });
      }
      if (rel === "data/anzctr.json") {
        return reg.anzFail ? route.fulfill({ status: 404, body: "" }) : route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(ANZ) });
      }
      try {
        const body = await readFile(rel === "registry.html" ? path.join(here,"registry-fixture.html") : path.join(SITE_DIR, rel));
        return route.fulfill({ status: 200, contentType: TYPES[path.extname(rel)] || "application/octet-stream", body });
      } catch { return route.fulfill({ status: 404, body: "" }); }
    }
    if (url.hostname === "clinicaltrials.gov") {
      reg.calls.push(url.toString());
      const cond = (url.searchParams.get("query.cond") || "").toLowerCase();
      const key = Object.keys(reg.delay).find(k => cond.startsWith(k));
      if (key) await new Promise(r => setTimeout(r, reg.delay[key]));
      if (url.searchParams.get("filter.ids") && reg.idsDelay) await new Promise(r => setTimeout(r, reg.idsDelay));
      if (reg.fail) return route.fulfill({ status: 503, body: "unavailable" });
      const body = ctResponse(reg, url);
      if (reg.endless && !url.searchParams.get("filter.ids")) body.nextPageToken = "more";
      return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
    }
    reg.external.push(url.toString());
    return route.abort();
  });
  // The live site sends My pages to the dashboard app; tests keep the old pages on until they're deleted.
  await context.addInitScript(() => { try { localStorage.setItem("tw.legacyMy", "1"); } catch {} });
  // Saving needs an account, so tests start signed in (a fictional preview account) unless signedIn: false.
  // Seeded before the storage recorder below, so it never counts as a write by the page.
  if (signedIn) await context.addInitScript(() => {
    if (!localStorage.getItem("tw.session") && !sessionStorage.getItem("tw.test.seeded")) {
      sessionStorage.setItem("tw.test.seeded", "1");
      localStorage.setItem("tw.session", JSON.stringify({ email: "test.patient@example.com", type: "patient", name: "", alerts: false, demo: true, seen: [], createdAt: "2026-12-01T00:00:00.000Z" }));
    }
  });
  // Record storage writes and print calls; never open a real print dialog.
  await context.addInitScript(() => {
    window.__printed = 0; window.print = () => { window.__printed++; };
    window.__storageWrites = [];
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { window.__storageWrites.push(k); return orig.call(this, k, v); };
  });
  if (storage) await context.addInitScript(s => { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, JSON.stringify(v)); }, storage);
  await page.goto(BASE + entry + hash);
  page.reg = reg;
  return page;
}

// Fill the onboarding quiz: breast / any spread / any treatment / state.
export async function search(page, { cancer = "breast", spread = "unsure", treated = "unsure", state = "NSW" } = {}) {
  await page.goto(BASE + "registry.html#start");
  await page.click(`.q-opt[data-k="cancer"][data-v="${cancer}"]`);
  await page.click(`.q-opt[data-k="spread"][data-v="${spread}"]`);
  await page.click(`.q-opt[data-k="treated"][data-v="${treated}"]`);
  await page.click(`.q-opt[data-k="state"][data-v="${state}"]`);
  await page.click("#qNext");
  await page.waitForFunction(() => location.hash === "#my" && document.body.dataset.view === "results");
}
