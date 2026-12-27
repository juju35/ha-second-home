// Renders the sidebar panel with mock data (scripts/mock-states.mjs) and saves the README screenshots.
// Usage: npm run screenshots (CHROMIUM_PATH=/path/to/chrome to use an installed browser)
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import * as mdi from "@mdi/js";
import { chromium } from "playwright";
import { alertInventory, alertStates, cameraEntities, cameraInventory, cameraStates, inventory, mockWS, NOW, recordingsInventory, states, stayInventory, stayStates } from "./mock-states.mjs";
import { writeIfChanged } from "./screenshot-write.mjs";

const root = fileURLToPath(new URL("..", import.meta.url));
const frontend = `${root}custom_components/second_home/frontend/`;
// The panel is an ES module served from a fake origin whose /second_home/ files come from the repository.
const ORIGIN = "http://ha.test";

// Home Assistant's <ha-icon>, for the recordings' player
const ICONS = Object.fromEntries(
  [...new Set(readFileSync(`${frontend}second-home-panel.js`, "utf8").match(/mdi:[a-z0-9-]+/g))].map((name) => [name, mdi[`mdi${name.slice(4).replace(/(^|-)([a-z0-9])/g, (_, __, c) => c.toUpperCase())}`]]),
);
const haIcon = `customElements.define("ha-icon", class extends HTMLElement {
  static get observedAttributes() { return ["icon"]; }
  connectedCallback() { this.draw(); }
  attributeChangedCallback() { this.draw(); }
  draw() {
    this.style.display = "inline-flex";
    this.innerHTML = '<svg viewBox="0 0 24 24" style="width:var(--mdc-icon-size,24px);height:var(--mdc-icon-size,24px);fill:currentColor"><path d="' + ((${JSON.stringify(ICONS)})[this.getAttribute("icon")] || "") + '"/></svg>';
  }
});`;

// Stands for Home Assistant's player: the camera's picture, as if its first frame were in
const haPlayer = `customElements.define("ha-camera-stream", class extends HTMLElement {
  get stateObj() { return this._s; }
  set stateObj(s) {
    this._s = s;
    this.style.background = s ? 'url("' + s.attributes.entity_picture + '") center / cover' : "none";
    if (s) setTimeout(() => this.dispatchEvent(new Event("load", { bubbles: true, composed: true })));
  }
});`;

const THEMES = {
  light: {
    "--primary-background-color": "#eef1f5",
    "--secondary-background-color": "#ececec",
    "--card-background-color": "#ffffff",
    "--primary-text-color": "#1f2328",
    "--secondary-text-color": "#5b6470",
    "--divider-color": "rgba(0,0,0,.12)",
  },
  dark: {
    "--primary-background-color": "#111111",
    "--secondary-background-color": "#282828",
    "--card-background-color": "#1c1c1c",
    "--primary-text-color": "#e1e1e1",
    "--secondary-text-color": "#a0a6b2",
    "--divider-color": "rgba(225,225,225,.14)",
  },
};

// Every capture, light and dark: each tab at a desktop width, a bad night, a stay, and the first tab on a phone
const TABS = ["panel-overview", "panel-arrival", "panel-rooms", "panel-events", "panel-visits", "panel-settings"];
const SCENES = { empty: [states, inventory], recordings: [states, recordingsInventory], alerts: [alertStates, alertInventory], stay: [stayStates, stayInventory], cameras: [cameraStates, cameraInventory, cameraEntities] };
export const shots = [
  ...TABS.map((file) => ({ file, tab: file.slice(6), width: 1280 })),
  { file: "panel-alerts", tab: "overview", width: 1280, scene: "alerts" },
  { file: "panel-stay", tab: "overview", width: 1280, scene: "stay" },
  { file: "panel-cameras", tab: "overview", width: 640, scene: "cameras", clip: ".cams" },
  { file: "panel-cameras-move", tab: "overview", width: 640, scene: "cameras", open: "hm-camera-wall .btn.ptz", clip: ".cams" },
  { file: "panel-recordings", tab: "overview", width: 390, scene: "recordings", open: ".rech", clip: ".recs" },
  { file: "panel-recordings-all", tab: "overview", width: 390, scene: "recordings", open: ".rech", next: 'hm-recordings [data-act="all"]', clip: ".recs" },
  { file: "panel-settings-room", tab: "settings", width: 1280, open: '[data-action="pick"][data-id="bedroom"]', clip: ".picker" },
  { file: "panel-phone", tab: "overview", width: 390 },
].flatMap((s) => [
  { ...s, theme: "light" },
  { ...s, file: `${s.file}-dark`, theme: "dark" },
]);

const pageHtml = (theme, width) => `<!doctype html><html><head><meta charset="utf-8">
<style>
  :root { --primary-color: #03a9f4; ${Object.entries(THEMES[theme])
    .map(([k, v]) => `${k}:${v};`)
    .join("")} }
  body { margin: 0; background: var(--primary-background-color); color: var(--primary-text-color);
         font-family: Roboto, "Segoe UI", Helvetica, Arial, sans-serif; width: ${width}px; }
</style></head><body><div id="root"></div></body></html>`;

// --disable-partial-raster: a repaint redraws whole tiles. With partial raster, only the changed area of a tile is
// redrawn over its previous content, so anti-aliased edges depended on the frames drawn before (CI timing).
const browser = await chromium.launch({ args: ["--disable-partial-raster"], ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });

async function open(s) {
  const page = await browser.newPage({ deviceScaleFactor: 2, viewport: { width: s.width, height: 900 } });
  await page.clock.setFixedTime(NOW);
  page.on("pageerror", (err) => console.error(`${s.file}: ${err.message}`));
  await page.route(`${ORIGIN}/**`, (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.startsWith("/second_home/") && path.endsWith(".js"))
      return route.fulfill({ contentType: "text/javascript", body: readFileSync(`${frontend}${path.slice(13)}`, "utf8") });
    if (path.startsWith("/second_home/i18n/")) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ contentType: "text/html", body: pageHtml(s.theme, s.width) });
  });
  await page.goto(`${ORIGIN}/`);
  await page.addScriptTag({ content: haIcon + haPlayer });
  await page.addScriptTag({ url: "/second_home/second-home-panel.js", type: "module" });
  const [scene, inv, entities = {}] = SCENES[s.scene || "empty"];
  await page.exposeFunction("mockWS", (msg) => mockWS(msg, inv));
  await page.evaluate(
    async ({ s, states, entities }) => {
      const hass = {
        states,
        entities,
        devices: {},
        language: "en",
        locale: { language: "en", time_format: "24", first_weekday: "monday" },
        user: { is_admin: true },
        themes: { darkMode: s.theme === "dark" },
        callWS: (msg) => window.mockWS(msg),
        callService: async () => {},
      };
      await customElements.whenDefined("second-home-panel");
      const el = document.createElement("second-home-panel");
      el.panel = { url_path: "second-home", config: { version: "test" } };
      el.route = { path: `/${s.tab}` };
      el.hass = hass;
      document.getElementById("root").appendChild(el);
    },
    { s, states: scene, entities },
  );
  await page.waitForTimeout(800);
  // The whole page on screen: a camera under the fold does not play, and scrolling to it would fold the top bar
  await page.setViewportSize({ width: s.width, height: 4000 });
  await page.waitForTimeout(400);
  if (s.open) {
    for (const target of [s.open, s.next].filter(Boolean)) {
      await page.locator(target).evaluate((el) => el.click());
      await page.waitForTimeout(600);
    }
  }
  // The SVG animations stopped on one picture (animations: "disabled" only covers the CSS ones)
  await page.evaluate(() => {
    for (const svg of document.querySelector("second-home-panel").shadowRoot.querySelectorAll("svg")) {
      svg.pauseAnimations();
      svg.setCurrentTime(1);
    }
  });
  return page;
}

const only = process.argv.slice(2);
const out = process.env.SHOTS_DIR || `${root}screenshots/`;
for (const s of shots.filter((x) => !only.length || only.includes(x.file))) {
  const page = await open(s);
  const box = await page.locator("#root").boundingBox();
  // `clip`: one card of the panel, with a margin; the whole panel otherwise
  const part = s.clip && (await page.locator(s.clip).boundingBox());
  const clip = part ? { x: 0, y: Math.floor(part.y) - 12, width: s.width, height: Math.ceil(part.height) + 24 } : { x: 0, y: 0, width: s.width, height: Math.ceil(box.height) };
  const png = await page.screenshot({ fullPage: true, clip, animations: "disabled" });
  // Rewritten only when the pixels change: an identical picture never shows up as a modified file.
  const written = writeIfChanged(`${out}${s.file}.png`, png);
  console.log(`screenshots/${s.file}.png${written ? "" : " (unchanged)"}`);
  await page.close();
}

await browser.close();
