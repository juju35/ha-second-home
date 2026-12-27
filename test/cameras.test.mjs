// The cameras of the Security card, in Chromium with stand-ins for WebRTC and Home Assistant's players (skipped without
// Chromium). What a tile does is in stream.test.mjs.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { after, test } from "node:test";
import { inventory, mockWS, states } from "../scripts/mock-states.mjs";
import { hm } from "./load.mjs";

const { chromium } = await import("playwright").catch(() => ({}));
const browser = await chromium?.launch(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}).catch(() => null);
after(() => browser?.close());
const skip = !browser && "no Chromium";
const js = readFileSync(new URL("../custom_components/second_home/frontend/second-home-panel.js", import.meta.url), "utf8");

// The panel with three cameras (or `cameras`), the first one read by Frigate
const open = async ({ cameras = ["camera.entrance", "camera.terrace", "camera.garden"], settings = {} } = {}) => {
  const page = await browser.newPage({ viewport: { width: 900, height: 900 } });
  page.errors = [];
  page.on("pageerror", (err) => page.errors.push(err.message));
  await page.clock.install();
  await page.route("http://panel.test/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/panel.js") return route.fulfill({ contentType: "text/javascript", body: js });
    return path === "/" ? route.fulfill({ contentType: "text/html", body: "<!doctype html><body></body>" }) : route.fulfill({ status: 404, body: "" });
  });
  await page.goto("http://panel.test/");
  await page.exposeFunction("mockWS", (msg) => mockWS(msg, { ...inventory, roles: { ...inventory.roles, cameras }, settings: { ...inventory.settings, ...settings } }));
  await page.evaluate(() => {
    window.open_ = 0;
    window.asked = [];
    window.RTCPeerConnection = class {
      constructor() {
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
    for (const tag of ["ha-icon", "ha-camera-stream", "ha-web-rtc-player", "ha-hls-player"]) customElements.define(tag, class extends HTMLElement {});
  });
  await page.addScriptTag({ url: "/panel.js", type: "module" });
  await page.evaluate(async (states) => {
    await customElements.whenDefined("second-home-panel");
    const el = document.createElement("second-home-panel");
    const attributes = { ...states["camera.terrace"].attributes, supported_features: 2 };
    const list = {
      ...states,
      "camera.entrance": { ...states["camera.entrance"], attributes: { ...states["camera.entrance"].attributes, supported_features: 2, camera_name: "entrance", client_id: "frigate" } },
      "camera.terrace": { ...states["camera.terrace"], attributes },
      "camera.garden": { ...states["camera.terrace"], entity_id: "camera.garden", attributes: { ...attributes, friendly_name: "Garden" } },
    };
    window.set = (extra = {}, more = {}) => {
      Object.assign(list, extra);
      el.hass = {
        states: { ...list },
        language: "en", locale: { language: "en", time_format: "24" }, user: { is_admin: true }, themes: {},
        callWS: async (m) => (m.type === "auth/sign_path" ? { path: `${m.path}&authSig=x` } : m.type === "camera/capabilities" ? { frontend_stream_types: ["web_rtc"] } : window.mockWS(m)),
        callService: async () => {},
        ...more,
      };
    };
    el.panel = { url_path: "second-home", config: {} };
    el.route = { path: "/overview" };
    window.set();
    document.body.append(el);
    window.el = el;
    window.$ = (s) => el.shadowRoot.querySelector(s);
    window.wall = () => $("hm-camera-wall");
    window.tile = () => wall()?.shadowRoot.querySelector(".tile");
    window.look = () => ({
      live: [...(wall()?.shadowRoot.querySelectorAll(".tile") || [])].map((t) => t._entity),
      small: [...el.shadowRoot.querySelectorAll(".cam")].map((n) => n.dataset.entity),
    });
    // Something of the security card changes: the block is drawn again
    window.moves = (state) => window.set({ "binary_sensor.entrance_motion": { ...states["binary_sensor.entrance_motion"], state, last_updated: `${Math.random()}` } });
  }, states);
  await page.waitForFunction(() => window.$(".cams"));
  return page;
};

test("the large camera plays by itself in its light stream, and goes on while the panel is drawn again; a small one takes its place", { skip }, async () => {
  const page = await open();
  // Under the fold: nothing plays before it is seen
  await page.waitForFunction(() => window.asked.length && !window.open_);
  await page.evaluate(() => {
    asked.length = 0;
    $(".cams").scrollIntoView({ block: "center" });
  });
  await page.waitForFunction(() => window.asked.length && window.open_);
  assert.match(await page.evaluate(() => asked[0]), /^ws:\/\/panel\.test\/api\/frigate\/frigate\/webrtc\/api\/ws\?src=entrance_sub&authSig=x$/);
  const first = { live: ["camera.entrance"], small: ["camera.terrace", "camera.garden"] };
  assert.deepEqual(await page.evaluate(() => look()), first);
  await page.evaluate(() => {
    window.player = tile()._stream.firstElementChild;
    player.querySelector("video").dispatchEvent(new Event("loadeddata"));
  });
  for (const state of ["on", "off", "on"]) {
    await page.evaluate((s) => moves(s), state);
    assert.deepEqual(await page.evaluate(() => [tile()._stream.firstElementChild === player, player.isConnected, asked.length, open_]), [true, true, 1, 1]);
  }
  // What was drawn around the player is what a whole drawing gives, and that one keeps it too
  const [patched, whole] = await page.evaluate(() => {
    const read = () => $(".cams").closest(".b").innerHTML;
    const before = read();
    el._render(true);
    return [before, read()];
  });
  assert.equal(patched, whole);
  assert.deepEqual(await page.evaluate(() => [asked.length, open_]), [1, 1]);
  await page.evaluate(() => $('.cam[data-entity="camera.garden"]').click());
  assert.deepEqual(await page.evaluate(() => [look(), open_]), [{ live: ["camera.garden"], small: ["camera.entrance", "camera.terrace"] }, 0]);
  // Another tab: nothing plays
  await page.evaluate(() => $('[data-tab="rooms"]').click());
  assert.equal(await page.evaluate(() => !!wall()), false);
  assert.deepEqual(page.errors, []);
  await page.close();
});

test("the camera that moves takes the large place, unless the one there is looked at closely", { skip }, async () => {
  const page = await open({ cameras: ["camera.terrace", "camera.garden", "camera.entrance"] });
  assert.deepEqual(await page.evaluate(() => look().live), ["camera.terrace"]);
  await page.evaluate(() => {
    tile()._zoom.toggle(100, 100);
    moves("on");
  });
  assert.deepEqual(await page.evaluate(() => look().live), ["camera.terrace"]);
  await page.evaluate(() => {
    tile()._zoom.reset();
    moves("off");
    moves("on");
  });
  assert.deepEqual(await page.evaluate(() => look()), { live: ["camera.entrance"], small: ["camera.terrace", "camera.garden"] });
  await page.close();
});

test("two cameras play side by side; one turned off is a still picture; names shown, fading or left out", { skip }, async () => {
  const page = await open({ cameras: ["camera.terrace", "camera.garden"], settings: { camera_names: "auto" } });
  assert.deepEqual(await page.evaluate(() => [look(), wall()._config.overlay_timeout]), [{ live: ["camera.terrace", "camera.garden"], small: [] }, 5]);
  await page.evaluate(() => {
    el._inv.settings.camera_names = "off";
    el._render(true);
  });
  assert.deepEqual(await page.evaluate(() => [wall()._config.overlay_timeout, getComputedStyle(tile().querySelector(".label .text")).display]), [0, "none"]);
  // The switch of its privacy, on its device
  await page.evaluate(() => {
    const at = (entity_id) => ({ [entity_id]: { entity_id, device_id: "t", platform: "tapo_cameras" } });
    set({ "switch.terrace_privacy": { entity_id: "switch.terrace_privacy", state: "on", attributes: {} } }, { entities: { ...at("camera.terrace"), ...at("switch.terrace_privacy") }, devices: {} });
    el._render(true);
  });
  assert.deepEqual(await page.evaluate(() => look()), { live: ["camera.garden"], small: ["camera.terrace"] });
  assert.deepEqual(page.errors, []);
  await page.close();
});

test("two cameras keep their places whatever moves: no stream starts again", { skip }, async () => {
  const page = await open({ cameras: ["camera.terrace", "camera.entrance"] });
  await page.evaluate(() => $(".cams").scrollIntoView({ block: "center" }));
  await page.waitForFunction(() => window.open_ === 1);
  const before = await page.evaluate(() => {
    window.players = [...wall().shadowRoot.querySelectorAll(".tile")].map((t) => t._stream.firstElementChild);
    return asked.length;
  });
  for (const state of ["on", "off", "on"]) await page.evaluate((s) => moves(s), state);
  const after = await page.evaluate(() => [look().live, asked.length, [...wall().shadowRoot.querySelectorAll(".tile")].every((t, i) => t._stream.firstElementChild === players[i])]);
  assert.deepEqual(after, [["camera.terrace", "camera.entrance"], before, true]);
  await page.close();
});

test("turned off by its privacy switch, the large camera gives its place at once", { skip }, async () => {
  const page = await open({ cameras: ["camera.terrace", "camera.garden", "camera.entrance"] });
  const privacy = (state) =>
    page.evaluate((state) => {
      const at = (entity_id) => ({ [entity_id]: { entity_id, device_id: "t", platform: "tapo_cameras" } });
      window.registry ??= { entities: { ...at("camera.terrace"), ...at("switch.terrace_privacy") }, devices: {} };
      set({ "switch.terrace_privacy": { entity_id: "switch.terrace_privacy", state, attributes: {} } }, registry);
      return look();
    }, state);
  assert.deepEqual((await privacy("off")).live, ["camera.terrace"]);
  assert.deepEqual(await privacy("on"), { live: ["camera.garden"], small: ["camera.terrace", "camera.entrance"] });
  assert.deepEqual((await privacy("off")).live, ["camera.terrace"]);
  await page.close();
});

test("a small camera's picture: a new address draws nothing else, and it stays when the cameras are drawn again", { skip }, async () => {
  const page = await open();
  const r = await page.evaluate(() => {
    const garden = () => $('.cam[data-entity="camera.garden"]');
    const [button, img] = [garden(), garden().querySelector("img")];
    const s = el._hass.states["camera.garden"];
    set({ "camera.garden": { ...s, last_updated: "x", attributes: { ...s.attributes, entity_picture: `${s.attributes.entity_picture}#2` } } });
    const token = [garden() === button, garden().querySelector("img") === img, img.src.endsWith("#2")];
    set({ "camera.garden": { ...el._hass.states["camera.garden"], last_updated: "y", attributes: { ...s.attributes, friendly_name: "Yard" } } });
    return [token, garden() !== button, garden().querySelector("img") === img];
  });
  assert.deepEqual(r, [[true, true, true], true, true]);
  await page.close();
});

test("the camera opened in Home Assistant's dialog stops behind it, and plays again once it is closed", { skip }, async () => {
  const page = await open();
  await page.evaluate(() => $(".cams").scrollIntoView({ block: "center" }));
  await page.waitForFunction(() => window.open_ === 1);
  const details = () =>
    page.evaluate(() => {
      tile().querySelector(".btn.details").click();
      return open_;
    });
  assert.equal(await details(), 0);
  await page.evaluate(() => document.body.dispatchEvent(new CustomEvent("dialog-closed", { bubbles: true, composed: true, detail: { dialog: "ha-more-info-dialog" } })));
  await page.waitForFunction(() => window.open_ === 1);
  // Closed without a word: the panel touched again
  assert.equal(await details(), 0);
  await page.evaluate(() => $("main").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, composed: true })));
  await page.waitForFunction(() => window.open_ === 1);
  await page.close();
});

test("out of fullscreen, the page is where it was", { skip }, async () => {
  for (const native of [true, false]) {
    const page = await open();
    await page.evaluate((native) => {
      if (!native) Element.prototype.requestFullscreen = undefined;
      // Safari puts nothing back by itself
      document.scrollingElement.style.overflowAnchor = "none";
      scrollTo(0, 1e6);
    }, native);
    await page.waitForTimeout(100);
    const y = await page.evaluate(() => scrollY);
    await page.evaluate(() => wall()._toggleFullscreen(tile()));
    await page.waitForFunction(() => wall()._fullscreen(tile()));
    await page.evaluate(() => scrollTo(0, 0));
    await page.evaluate(() => wall()._toggleFullscreen(tile()));
    await page.waitForFunction(() => !wall()._fullscreen(tile()));
    await page.waitForTimeout(100);
    assert.equal(await page.evaluate(() => scrollY), y, native ? "the browser's" : "over the page");
    await page.close();
  }
});

test("a dual lens camera counts as one, its second lens over the large one", { skip }, async () => {
  const page = await open({ cameras: ["camera.terrace", "camera.garden", "camera.entrance"] });
  await page.evaluate(() => {
    const at = (entity_id, more) => ({ [entity_id]: { entity_id, device_id: "t", platform: "tapo_cameras", ...more } });
    set({}, { entities: { ...at("camera.terrace"), ...at("camera.garden", { translation_key: "telephoto" }) }, devices: { t: { id: "t", name: "Terrace" } } });
    el._render(true);
  });
  const look = () => page.evaluate(() => ({ ...window.look(), inset: tile().querySelector(".lname").textContent }));
  assert.deepEqual(await look(), { live: ["camera.terrace", "camera.entrance"], small: [], inset: "Tele" });
  await page.evaluate(() => tile().querySelector(".inset").click());
  assert.deepEqual(await look(), { live: ["camera.garden", "camera.entrance"], small: [], inset: "Wide" });
  await page.close();
});

test("Frigate down: its native camera plays in its place, and its recordings folder can still be changed", { skip }, async () => {
  const page = await open();
  await page.evaluate(() => {
    const off = { entity_id: "camera.entrance", state: "unavailable", attributes: { friendly_name: "Entrance" } };
    el._inv = { ...el._inv, roles: { ...el._inv.roles, camera_native: { "camera.entrance": "camera.tapo" } }, settings: { ...el._inv.settings, recordings: { "camera.tapo": "/media/tapo" } } };
    set({ "camera.entrance": off, "camera.tapo": { ...el._hass.states["camera.terrace"], entity_id: "camera.tapo" } }, { entities: { "camera.entrance": { entity_id: "camera.entrance", platform: "frigate" } }, devices: {} });
    el._render(true);
  });
  assert.deepEqual(await page.evaluate(() => [look().live, tile().querySelector(".fdown").hidden, tile().querySelector(".fdown").textContent, open_]), [["camera.tapo"], false, "Frigate unavailable", 0]);
  // A small one: the native camera's picture
  await page.evaluate(() => $('.cam[data-entity="camera.garden"]').click());
  const small = await page.evaluate(() => [$('.cam[data-entity="camera.entrance"]')].map((n) => [!!n.querySelector("img"), n.querySelector(".fdown").textContent])[0]);
  assert.deepEqual(small, [true, "Frigate unavailable"]);
  const folders = await page.evaluate(() => {
    el._tab = "settings";
    el._render(true);
    return [...el.shadowRoot.querySelectorAll("[data-recordings]")].map((n) => [n.dataset.recordings, n.value]);
  });
  assert.deepEqual(folders, [["camera.tapo", "/media/tapo"], ["camera.terrace", ""], ["camera.garden", ""]]);
  await page.close();
});

test("Frigate down: the native camera's motion counts; listed too, it is not shown twice", () => {
  const states = { "camera.f": { state: "unavailable", attributes: {} }, "camera.n": { state: "idle", attributes: {} }, "binary_sensor.f": { state: "unavailable", attributes: {} }, "binary_sensor.n": { state: "on", attributes: {} } };
  const roles = { cameras: ["camera.a", "camera.f", "camera.z"], camera_native: { "camera.f": "camera.n" }, camera_motion: { "camera.f": "binary_sensor.f", "camera.n": "binary_sensor.n" } };
  const c = { hass: { states }, inv: { roles }, camera: "" };
  assert.deepEqual(hm.hmCameras(c).map((x) => [x.id, x.moving]), [["camera.f", true], ["camera.a", false], ["camera.z", false]]);
  states["camera.f"].state = "idle";
  assert.equal(hm.hmCameras(c)[0].id, "camera.a");
  assert.equal(hm.hmSeen({ states: { ...states, "camera.f": { state: "unavailable", attributes: {} } } }, { ...roles, cameras: ["camera.f", "camera.n"] }, "camera.f"), "camera.f");
});
