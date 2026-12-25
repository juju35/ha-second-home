// The zoom of the big camera in Chromium (skipped without Chromium), juju35/ha-camera#145.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, test } from "node:test";
import { inventory, mockWS, states } from "../scripts/mock-states.mjs";

const { chromium } = await import("playwright").catch(() => ({}));
const browser = await chromium?.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}).catch(() => null);
after(() => browser?.close());

test("camera zoom: double tap, drag, tap, kept when the cameras are drawn again", { skip: !browser && "no Chromium" }, async () => {
  const page = await browser.newPage({ viewport: { width: 900, height: 900 } });
  const js = readFileSync(new URL("../custom_components/second_home/frontend/second-home-panel.js", import.meta.url), "utf8");
  await page.route("http://panel.test/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/panel.js") return route.fulfill({ contentType: "text/javascript", body: js });
    return path === "/" ? route.fulfill({ contentType: "text/html", body: "<!doctype html><body></body>" }) : route.fulfill({ status: 404, body: "" });
  });
  await page.goto("http://panel.test/");
  await page.addScriptTag({ url: "/panel.js", type: "module" });
  await page.exposeFunction("mockWS", (msg) => mockWS(msg, inventory));
  await page.evaluate(async (states) => {
    await customElements.whenDefined("second-home-panel");
    const el = document.createElement("second-home-panel");
    window.set = (extra = {}) => {
      el.hass = { states: { ...states, ...extra }, language: "en", locale: { language: "en", time_format: "24" }, user: { is_admin: true }, themes: {}, callWS: (m) => window.mockWS(m), callService: async () => {} };
    };
    el.panel = { url_path: "second-home", config: {} };
    el.route = { path: "/overview" };
    window.set();
    window.opened = [];
    el.addEventListener("hass-more-info", (ev) => window.opened.push(ev.detail.entityId));
    document.body.append(el);
    window.$ = (s) => el.shadowRoot.querySelector(s);
  }, states);
  await page.waitForTimeout(600);
  const zoom = () =>
    page.evaluate(() => {
      const cam = $('.cam[data-entity="camera.entrance"]');
      const img = cam.querySelector("img");
      const [p, v] = [img, cam].map((n) => n.getBoundingClientRect());
      return {
        k: Math.round(new DOMMatrix(getComputedStyle(img).transform).a * 100) / 100,
        covered: p.left <= v.left + 0.5 && p.right >= v.right - 0.5 && p.top <= v.top + 0.5 && p.bottom >= v.bottom - 0.5,
        badge: $(".unzoom")?.textContent || "",
        opened: window.opened.length,
      };
    });
  const box = () => page.locator('.cam[data-entity="camera.entrance"]').boundingBox();
  await page.locator('.cam[data-entity="camera.entrance"]').scrollIntoViewIfNeeded();
  const r = await box();
  const [cx, cy] = [r.x + r.width / 2, r.y + r.height / 2];
  await page.mouse.dblclick(cx, cy);
  await page.waitForTimeout(350);
  assert.deepEqual(await zoom(), { k: 2.5, covered: true, badge: "2.5×", opened: 0 });
  // The badge stands on the picture's top right corner
  const b = await page.locator(".unzoom").boundingBox();
  assert.ok(Math.abs(r.x + r.width - 8 - (b.x + b.width)) < 1 && Math.abs(b.y - r.y - 8) < 1, JSON.stringify({ r, b }));
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx - 900, cy, { steps: 4 });
  await page.mouse.up();
  await page.waitForTimeout(350);
  assert.deepEqual(await zoom(), { k: 2.5, covered: true, badge: "2.5×", opened: 0 });
  // Pressed near the edge, let go outside: back over the picture, no button held, it does not follow the mouse
  const shift = () => page.evaluate(() => $('.cam[data-entity="camera.entrance"] img').style.transform);
  await page.mouse.move(r.x + 3, cy);
  await page.mouse.down();
  await page.mouse.move(r.x - 12, cy);
  await page.mouse.up();
  const still = await shift();
  await page.mouse.move(cx, cy);
  await page.mouse.move(cx + 80, cy, { steps: 4 });
  assert.equal(await shift(), still);
  // Something moves: the cameras are drawn again, the zoom stays
  const old = await page.evaluateHandle(() => $('.cam[data-entity="camera.entrance"]'));
  await page.evaluate((s) => window.set({ "binary_sensor.entrance_motion": { ...s, state: s.state === "on" ? "off" : "on", last_updated: "2030-01-01T00:00:00Z" } }), states["binary_sensor.entrance_motion"]);
  await page.waitForTimeout(50);
  assert.equal(await old.evaluate((n) => n.isConnected), false, "drawn again");
  assert.deepEqual(await zoom(), { k: 2.5, covered: true, badge: "2.5×", opened: 0 });
  await page.locator(".unzoom").click();
  assert.deepEqual(await zoom(), { k: 1, covered: true, badge: "", opened: 0 });
  // Drawn again between the two taps: still a double tap
  await page.mouse.click(cx, cy);
  await page.evaluate((s) => window.set({ "binary_sensor.entrance_motion": { ...s, last_updated: "2030-01-02T00:00:00Z" } }), states["binary_sensor.entrance_motion"]);
  await page.mouse.click(cx, cy);
  await page.waitForTimeout(350);
  assert.deepEqual(await zoom(), { k: 2.5, covered: true, badge: "2.5×", opened: 0 });
  await page.locator(".unzoom").click();
  // One tap: the camera's dialog, once no second one came; at once from the keyboard
  await page.mouse.click(cx, cy);
  assert.equal((await zoom()).opened, 0);
  await page.waitForTimeout(350);
  assert.equal((await zoom()).opened, 1);
  await page.evaluate(() => $('.cam[data-entity="camera.entrance"]').click());
  assert.equal((await zoom()).opened, 2);
  // Opened while zoomed in, by a tap then from the keyboard: the whole picture behind the dialog
  for (const [n, open] of [
    [3, () => page.mouse.click(cx, cy)],
    [4, () => page.evaluate(() => $('.cam[data-entity="camera.entrance"]').click())],
  ]) {
    await page.mouse.dblclick(cx, cy);
    await page.waitForTimeout(350);
    assert.equal((await zoom()).k, 2.5);
    await open();
    await page.waitForTimeout(350);
    assert.deepEqual(await zoom(), { k: 1, covered: true, badge: "", opened: n });
  }
  // The second of two cameras zoomed in on: drawn again, each keeps its place
  const order = () => page.evaluate(() => [...document.querySelector("second-home-panel").shadowRoot.querySelectorAll(".cam")].map((n) => n.dataset.entity));
  const places = await order();
  const t = await page.locator('.cam[data-entity="camera.terrace"]').boundingBox();
  await page.mouse.dblclick(t.x + t.width / 2, t.y + t.height / 2);
  await page.waitForTimeout(350);
  await page.evaluate((s) => window.set({ "binary_sensor.entrance_motion": { ...s, state: "off", last_updated: "2030-01-03T00:00:00Z" } }), states["binary_sensor.entrance_motion"]);
  assert.deepEqual(await order(), places);
  // Their names (#149): gone a while after the last touch on the cameras, back with the next one, or left out
  const names = () => page.evaluate(() => { const b = getComputedStyle($(".cam b")); return b.display === "none" ? "none" : b.opacity; });
  await page.evaluate(() => {
    const el = document.querySelector("second-home-panel");
    window.names = (camera_names) => { el._inv = { ...el._inv, settings: { ...el._inv.settings, camera_names } }; el._render(true); };
    window.names("auto");
  });
  await page.mouse.move(2, 2);
  await page.waitForTimeout(5500);
  assert.equal(await names(), "0");
  await page.mouse.move(t.x + 20, t.y + 20);
  await page.waitForTimeout(400);
  assert.equal(await names(), "1");
  await page.evaluate(() => window.names("off"));
  assert.equal(await names(), "none");
  await page.evaluate(() => window.names("on"));
  await page.waitForTimeout(400);
  assert.equal(await names(), "1");
  await page.close();
});

test("the pictures of the cameras: asked again on screen only, one at a time (juju35/ha-security-panel#33)", { skip: !browser && "no Chromium" }, async () => {
  const page = await browser.newPage({ viewport: { width: 900, height: 900 } });
  const js = readFileSync(new URL("../custom_components/second_home/frontend/second-home-panel.js", import.meta.url), "utf8");
  const held = [];
  await page.route("http://panel.test/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/panel.js") return route.fulfill({ contentType: "text/javascript", body: js });
    if (path === "/api/slow") return held.push(route);
    return path === "/" ? route.fulfill({ contentType: "text/html", body: "<!doctype html><body></body>" }) : route.fulfill({ status: 404, body: "" });
  });
  await page.goto("http://panel.test/");
  await page.addScriptTag({ url: "/panel.js", type: "module" });
  const asked = await page.evaluate(async () => {
    await customElements.whenDefined("second-home-panel");
    const el = document.createElement("second-home-panel");
    const img = (name, top) => `<img data-cam="/api/${name}" src="/api/${name}" style="position:absolute;top:${top}px;width:100px;height:100px">`;
    el.shadowRoot.innerHTML = img("seen", 0) + img("slow", 200) + img("below", 3000);
    document.body.append(el);
    await new Promise((r) => setTimeout(r, 300));
    el._look();
    const again = () => [...el.shadowRoot.querySelectorAll("img")].filter((i) => i.src.includes("_=")).map((i) => i.dataset.cam);
    const first = again();
    // Scrolled to: asked at once, but only when it missed a round
    const below = el.shadowRoot.querySelector('[data-cam="/api/below"]');
    scrollTo(0, 3000);
    await new Promise((r) => setTimeout(r, 400));
    const fresh = again();
    below.at -= 20000;
    scrollTo(0, 2150);
    await new Promise((r) => setTimeout(r, 400));
    return [first, fresh, again()];
  });
  for (const route of held) await route.abort();
  await page.close();
  assert.deepEqual(asked, [["/api/seen"], ["/api/seen"], ["/api/seen", "/api/below"]]);
});
