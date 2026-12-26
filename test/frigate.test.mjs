// The Live button of the Frigate cameras, in Chromium with stand-ins for WebRTC (skipped without Chromium).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, test } from "node:test";
import { inventory, mockWS, states } from "../scripts/mock-states.mjs";
import { hm } from "./load.mjs";

const { chromium } = await import("playwright").catch(() => ({}));
const browser = await chromium?.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}).catch(() => null);
after(() => browser?.close());

test("what Live plays: the sub-stream, the main one, or nothing", () => {
  const hass = { states: { "camera.a": { attributes: { camera_name: "garden", client_id: "nas" } }, "camera.b": { attributes: {} } } };
  assert.deepEqual(hm.hmFrigate(hass, "camera.a", {}), { path: "/api/frigate/nas/webrtc/api/ws", stream: "garden_sub" });
  assert.equal(hm.hmFrigate(hass, "camera.a", { frigate_sd_stream: "{camera}_low" }).stream, "garden_low");
  assert.equal(hm.hmFrigate(hass, "camera.a", { frigate_player: "frigate" }).stream, "garden");
  assert.equal(hm.hmFrigate(hass, "camera.a", { frigate_player: "home_assistant" }), null);
  assert.equal(hm.hmFrigate(hass, "camera.b", {}), null);
  assert.equal(hm.hmFrigate({ ...hass, entities: { "camera.a": { platform: "tapo_cameras" } } }, "camera.a", {}), null);
});

test("Live: started again after a stop, it connects first", { skip: !browser && "no Chromium" }, async () => {
  const page = await browser.newPage({ viewport: { width: 900, height: 900 } });
  const js = readFileSync(new URL("../custom_components/second_home/frontend/second-home-panel.js", import.meta.url), "utf8");
  await page.clock.install();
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
    window.sessions = 0;
    window.open_ = 0;
    window.asked = [];
    window.RTCPeerConnection = class {
      constructor() {
        window.sessions++;
        window.open_++;
      }
      addTransceiver() {}
      close() {
        window.open_--;
      }
    };
    window.WebSocket = class {
      constructor(url) {
        window.asked.push(url);
      }
      close() {}
    };
    const el = document.createElement("second-home-panel");
    const entrance = { ...states["camera.entrance"], attributes: { ...states["camera.entrance"].attributes, camera_name: "entrance", client_id: "frigate" } };
    window.set = (extra = {}) => {
      el.hass = {
        states: { ...states, "camera.entrance": entrance, ...extra },
        language: "en", locale: { language: "en", time_format: "24" }, user: { is_admin: true }, themes: {},
        callWS: async (m) => (m.type === "auth/sign_path" ? { path: `${m.path}&authSig=x` } : window.mockWS(m)),
        callService: async () => {},
      };
    };
    el.panel = { url_path: "second-home", config: {} };
    el.route = { path: "/overview" };
    window.set();
    window.opened = [];
    el.addEventListener("hass-more-info", (ev) => window.opened.push(ev.detail.entityId));
    document.body.append(el);
    window.el = el;
    window.$ = (s) => el.shadowRoot.querySelector(s);
    window.frame = () => $("hm-frigate-player video").dispatchEvent(new Event("loadeddata"));
    // Something of the security card changes: the block is drawn again
    window.moves = (state) => window.set({ "binary_sensor.entrance_motion": { ...states["binary_sensor.entrance_motion"], state, last_updated: `${Math.random()}` } });
  }, states);
  await page.waitForFunction(() => window.$(".live"));
  assert.equal(await page.evaluate(() => el.shadowRoot.querySelectorAll(".live").length), 1, "the Frigate camera alone");
  // Over its own picture
  const [cam, button] = await page.evaluate(() => ['.cam[data-entity="camera.entrance"]', ".live"].map((s) => $(s).getBoundingClientRect().toJSON()));
  assert.ok(button.right <= cam.right && button.left > cam.left && button.bottom <= cam.bottom && button.top > cam.top, JSON.stringify([cam, button]));
  await page.evaluate(() => $(".live").click());
  await page.waitForFunction(() => window.asked.length);
  assert.match(await page.evaluate(() => window.asked[0]), /^ws:\/\/panel\.test\/api\/frigate\/frigate\/webrtc\/api\/ws\?src=entrance_sub&authSig=x$/);
  const says = await page.evaluate(() => {
    frame();
    const out = [$(".live").textContent];
    $(".live").click();
    out.push($(".live").textContent, !!$("hm-frigate-player"));
    $(".live").click();
    out.push($(".live").textContent, $(".live").classList.contains("wait"));
    frame();
    out.push($(".live").textContent);
    return out;
  });
  assert.deepEqual(says, ["Live", "Live", false, "Connecting…", true, "Live"]);
  await page.close();
});

test("Live: in the picture, kept while the page is drawn again, stopped with its button, off screen and without a picture", { skip: !browser && "no Chromium" }, async () => {
  const page = await browser.newPage({ viewport: { width: 900, height: 900 } });
  const js = readFileSync(new URL("../custom_components/second_home/frontend/second-home-panel.js", import.meta.url), "utf8");
  await page.clock.install();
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
    window.sessions = 0;
    window.open_ = 0;
    window.asked = [];
    window.RTCPeerConnection = class {
      constructor() {
        window.sessions++;
        window.open_++;
      }
      addTransceiver() {}
      close() {
        window.open_--;
      }
    };
    window.WebSocket = class {
      constructor(url) {
        window.asked.push(url);
      }
      close() {}
    };
    const el = document.createElement("second-home-panel");
    const entrance = { ...states["camera.entrance"], attributes: { ...states["camera.entrance"].attributes, camera_name: "entrance", client_id: "frigate" } };
    window.set = (extra = {}) => {
      el.hass = {
        states: { ...states, "camera.entrance": entrance, ...extra },
        language: "en", locale: { language: "en", time_format: "24" }, user: { is_admin: true }, themes: {},
        callWS: async (m) => (m.type === "auth/sign_path" ? { path: `${m.path}&authSig=x` } : window.mockWS(m)),
        callService: async () => {},
      };
    };
    el.panel = { url_path: "second-home", config: {} };
    el.route = { path: "/overview" };
    window.set();
    window.opened = [];
    el.addEventListener("hass-more-info", (ev) => window.opened.push(ev.detail.entityId));
    document.body.append(el);
    window.el = el;
    window.$ = (s) => el.shadowRoot.querySelector(s);
    window.frame = () => $("hm-frigate-player video").dispatchEvent(new Event("loadeddata"));
    // Something of the security card changes: the block is drawn again
    window.moves = (state) => window.set({ "binary_sensor.entrance_motion": { ...states["binary_sensor.entrance_motion"], state, last_updated: `${Math.random()}` } });
  }, states);
  await page.waitForFunction(() => window.$(".live"));
  assert.equal(await page.evaluate(() => el.shadowRoot.querySelectorAll(".live").length), 1, "the Frigate camera alone");
  // Over its own picture
  const [cam, button] = await page.evaluate(() => ['.cam[data-entity="camera.entrance"]', ".live"].map((s) => $(s).getBoundingClientRect().toJSON()));
  assert.ok(button.right <= cam.right && button.left > cam.left && button.bottom <= cam.bottom && button.top > cam.top, JSON.stringify([cam, button]));
  await page.evaluate(() => $(".live").click());
  await page.waitForFunction(() => window.asked.length);
  assert.match(await page.evaluate(() => window.asked[0]), /^ws:\/\/panel\.test\/api\/frigate\/frigate\/webrtc\/api\/ws\?src=entrance_sub&authSig=x$/);
  // Live with the first frame only, Connecting again when the stream drops (juju35/ha-camera#127)
  const says = await page.evaluate(() => {
    const out = [$(".live").textContent];
    frame();
    window.player = $("hm-frigate-player");
    out.push($(".live").textContent);
    const video = player.querySelector("video");
    video.dispatchEvent(new Event("emptied"));
    out.push($(".live").textContent, $(".live").classList.contains("wait"));
    Object.defineProperty(video, "readyState", { value: 4, configurable: true });
    video.dispatchEvent(new Event("playing"));
    out.push($(".live").textContent, $("hm-frigate-player") === player);
    return out;
  });
  assert.deepEqual(says, ["Connecting…", "Live", "Connecting…", true, "Live", true]);
  for (const state of ["on", "off", "on"]) {
    await page.evaluate((s) => moves(s), state);
    const r = await page.evaluate(() => ({ same: $("hm-frigate-player") === player, sessions, mark: !!$(".cmo"), cams: el.shadowRoot.querySelectorAll(".cam").length, lives: el.shadowRoot.querySelectorAll(".live").length, cards: el.shadowRoot.querySelectorAll(".alert, .cams").length }));
    assert.deepEqual(r, { same: true, sessions: 1, mark: state === "on", cams: 2, lives: 1, cards: 1 });
  }
  // What was drawn around the player is what a whole drawing gives
  const [patched, whole] = await page.evaluate(() => {
    const read = () => $(".cams").closest(".b").textContent;
    const before = read();
    el._render(true);
    return [before, read()];
  });
  assert.equal(patched, whole);
  await page.evaluate(() => frame());
  await page.clock.runFor(20000);
  assert.deepEqual(await page.evaluate(() => [window.opened.length, !!$("hm-frigate-player"), window.open_]), [0, true, 1]);
  // Its dialog opened: the panel's own stream stops
  await page.evaluate(() => $('.cam[data-entity="camera.entrance"]').click());
  assert.deepEqual(await page.evaluate(() => [window.opened.splice(0), window.open_]), [["camera.entrance"], 0]);
  // The page hidden, even while a field is being filled
  await page.evaluate(() => $(".live").click());
  await page.waitForFunction(() => window.open_ === 1);
  await page.evaluate(() => {
    const field = document.createElement("input");
    $("main").append(field);
    field.focus();
    Object.defineProperty(document, "hidden", { value: true, configurable: true });
    document.dispatchEvent(new Event("visibilitychange"));
    delete document.hidden;
    field.remove();
    el._render(true);
  });
  assert.equal(await page.evaluate(() => window.open_), 0);
  await page.evaluate(() => $(".live").click());
  await page.waitForFunction(() => window.open_ === 1);
  await page.evaluate(() => frame());
  // Its button again
  await page.evaluate(() => $(".live").click());
  assert.deepEqual(await page.evaluate(() => [!!$("hm-frigate-player"), window.open_, !!$('.cam[data-entity="camera.entrance"] img')]), [false, 0, true]);
  // Scrolled away
  await page.evaluate(() => {
    document.body.style.paddingBottom = "3000px";
    $(".live").click();
  });
  await page.waitForFunction(() => window.open_ === 1);
  await page.evaluate(() => {
    frame();
    scrollTo(0, 3000);
  });
  await page.waitForTimeout(100);
  await page.clock.runFor(1000);
  assert.equal(await page.evaluate(() => window.open_), 1, "not at once");
  await page.clock.runFor(4000);
  assert.equal(await page.evaluate(() => window.open_), 0);
  // No picture: Home Assistant's dialog of the camera
  await page.evaluate(() => {
    $(".cams").scrollIntoView({ block: "center" });
    $(".live").click();
  });
  await page.waitForFunction(() => window.open_ === 1);
  await page.clock.runFor(16000);
  await page.waitForFunction(() => window.opened.length);
  assert.deepEqual(await page.evaluate(() => [window.opened, window.open_, !!$("hm-frigate-player")]), [["camera.entrance"], 0, false]);
  // Frigate goes down while it is watched: the native camera's picture at once
  await page.evaluate(() => $(".live").click());
  await page.waitForFunction(() => window.open_ === 1);
  const fell = await page.evaluate(() => {
    const { hass, inv } = { hass: el._hass, inv: el._inv };
    el._inv = { ...inv, roles: { ...inv.roles, camera_native: { "camera.entrance": "camera.tapo" } } };
    el.hass = { ...hass, entities: { "camera.entrance": { platform: "frigate" } }, states: { ...hass.states, "camera.tapo": hass.states["camera.terrace"], "camera.entrance": { entity_id: "camera.entrance", state: "unavailable", attributes: {} } } };
    el._render(true);
    const cam = $('.cam[data-entity="camera.entrance"]');
    const out = [!!cam.querySelector("img"), !!$("hm-frigate-player"), window.open_];
    el._inv = inv;
    el.hass = hass;
    el._render(true);
    return out;
  });
  assert.deepEqual(fell, [true, false, 0]);
  // Frigate down: the native camera's picture, with its dialog, or a word where there is none
  const down = await page.evaluate(async () => {
    const off = (id) => ({ entity_id: id, state: "unavailable", attributes: { friendly_name: id } });
    const { states } = el._hass;
    const read = () => [$('.cam[data-entity="camera.entrance"]')].map((n) => [!!n.querySelector("img"), n.querySelector(".fdown, .nocam")?.textContent, !!$(".live")])[0];
    el.hass = { ...el._hass, entities: { "camera.entrance": { platform: "frigate" } }, states: { ...states, "camera.entrance": off("camera.entrance"), "camera.tapo": { ...states["camera.terrace"] } } };
    el._render(true);
    const out = [read()];
    el._inv = { ...el._inv, roles: { ...el._inv.roles, camera_native: { "camera.entrance": "camera.tapo" } }, settings: { ...el._inv.settings, recordings: { "camera.tapo": "/media/tapo" } } };
    el._render(true);
    out.push(read());
    window.opened = [];
    $('.cam[data-entity="camera.entrance"]').click();
    out.push(window.opened);
    // The folder of the native camera can still be changed
    el._tab = "settings";
    el._render(true);
    out.push([...el.shadowRoot.querySelectorAll("[data-recordings]")].map((n) => [n.dataset.recordings, n.value]));
    return out;
  });
  assert.deepEqual(down, [
    [false, "Frigate unavailable", false],
    [true, "Frigate unavailable", false],
    ["camera.tapo"],
    [["camera.tapo", "/media/tapo"], ["camera.terrace", ""]],
  ]);
  await page.close();
});

test("Frigate down: the native camera's motion counts; listed too, it is not shown twice", () => {
  const states = { "camera.f": { state: "unavailable" }, "camera.n": { state: "idle" }, "binary_sensor.f": { state: "unavailable" }, "binary_sensor.n": { state: "on" } };
  const roles = { cameras: ["camera.a", "camera.f"], camera_native: { "camera.f": "camera.n" }, camera_motion: { "camera.f": "binary_sensor.f", "camera.n": "binary_sensor.n" } };
  const c = { hass: { states }, inv: { roles }, camera: "" };
  assert.deepEqual(hm.hmCameras(c).map((x) => [x.id, x.moving]), [["camera.f", true], ["camera.a", false]]);
  states["camera.f"].state = "idle";
  assert.equal(hm.hmCameras(c)[0].id, "camera.a");
  assert.equal(hm.hmSeen({ states: { ...states, "camera.f": { state: "unavailable" } } }, { ...roles, cameras: ["camera.f", "camera.n"] }, "camera.f"), "camera.f");
});
