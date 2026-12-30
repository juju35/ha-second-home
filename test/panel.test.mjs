import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { alertInventory, alertStates, inventory, mockWS, NOW, states, stayInventory, stayStates } from "../scripts/mock-states.mjs";
import { defined, hm } from "./load.mjs";

const TABS = ["overview", "arrival", "rooms", "events", "visits", "settings"];
Date.now = () => NOW;
const makeHass = (extra = {}, inv = inventory) => ({
  states,
  locale: { language: "en", time_format: "24" },
  user: { is_admin: true },
  themes: { darkMode: false },
  calls: [],
  sent: [],
  async callWS(msg) {
    this.sent.push(msg);
    return mockWS(msg, inv);
  },
  async callService(...args) {
    this.calls.push(args);
  },
  ...extra,
});
const open = async (tab, hass = makeHass()) => {
  const el = new (defined.get("second-home-panel"))();
  el.route = { path: `/${tab}` };
  el.hass = hass;
  await new Promise((r) => setTimeout(r, 20));
  // The stand-in DOM has no blocks to fill: drawn whole, with what was fetched
  el._render(true);
  return el;
};
const click = (el, dataset) => el._onClick({ composedPath: () => [Object.assign(Object.create(Element.prototype), { dataset, classList: { add() {} } })] });
const html = (el) => el.shadowRoot.innerHTML;
/** What the panel says, its markup and its pictures left out. */
const words = (el) =>
  html(el)
    .replace(/<style>[\s\S]*?<\/style>|<svg[\s\S]*?<\/svg>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ");
const SCENES = [
  [states, inventory],
  [alertStates, alertInventory],
  [stayStates, stayInventory],
];
const bad = /undefined|NaN|\[object|Infinity/;

test("the panel is defined, in its version", () => {
  assert.ok(defined.get("second-home-panel"));
  assert.match(hm.SECOND_HOME_VERSION, /^\d+\.\d+\.\d+$/);
});

test("every tab draws in every scene, by day and by night", async () => {
  for (const tab of TABS)
    for (const [s, inv] of SCENES)
      for (const darkMode of [false, true]) {
        const el = await open(tab, makeHass({ states: s, themes: { darkMode } }, inv));
        assert.doesNotMatch(html(el), bad, tab);
        assert.match(html(el), new RegExp(`class="tab active"[^>]*data-tab="${tab}"`));
      }
});

test("nothing breaks when every entity is gone or unavailable, or the house is not set up yet", async () => {
  const off = Object.fromEntries(Object.entries(states).map(([id, s]) => [id, { ...s, state: "unavailable", attributes: { friendly_name: s.attributes.friendly_name } }]));
  const none = Object.fromEntries(Object.keys(inventory.roles).map((k) => [k, Array.isArray(inventory.roles[k]) ? [] : k === "camera_motion" ? {} : null]));
  const bare = { ...inventory, levels: [], roles: none, main: null, people: [], way: [], stays: [], stay: null, steps: [], events: [] };
  for (const tab of TABS) {
    for (const gone of [{}, off]) assert.doesNotMatch(html(await open(tab, makeHass({ states: gone }))), bad, tab);
    assert.doesNotMatch(html(await open(tab, makeHass({}, bare))), bad, tab);
  }
  assert.match(words(await open("overview", makeHass({}, bare))), /No room yet/);
});

test("names are written as text", async () => {
  const evil = "<img src=x onerror=alert(1)>";
  const inv = structuredClone(stayInventory);
  inv.settings.name = evil;
  for (const l of inv.levels) {
    l.name = evil;
    for (const r of l.rooms) r.name = evil;
  }
  for (const e of inv.events) e.name = evil;
  for (const s of inv.stays) s.name = evil;
  const named = Object.fromEntries(Object.entries(states).map(([id, s]) => [id, { ...s, attributes: { ...s.attributes, friendly_name: evil } }]));
  for (const tab of TABS) assert.doesNotMatch(html(await open(tab, makeHass({ states: named }, inv))), /<img src=x/, tab);
});

test("the first tab says how the house is", async () => {
  const text = words(await open("overview"));
  for (const part of ["Mountain chalet", "All good", "Empty since November 29", "Armed", "Living room 8°", "Cellar 6.1°", "Friday 18:30", "4 of 7", "The water main is closed", "Opens Friday 17:00"]) assert.ok(text.includes(part), part);
  const night = words(await open("overview", makeHass({ states: alertStates }, alertInventory)));
  for (const part of ["Alerts: 3", "Kids room: only 4.6 °C", "Water leak: Cellar leak"]) assert.ok(night.includes(part), part);
});

test("in Fahrenheit, everything is", async () => {
  const hass = makeHass({ states: alertStates, config: { unit_system: { temperature: "°F" } } }, alertInventory);
  const text = words(await open("overview", hass));
  assert.match(text, /only 40\.3 °F/);
  assert.match(words(await open("settings", hass)), /Keep the rooms at 46\.4 °F/);
});

test("what cannot be undone at once asks first", async () => {
  const el = await open("overview");
  const main = { action: "call", service: "valve.open_valve", entity: "valve.water_main", ask: "1" };
  await click(el, main);
  assert.equal(el._hass.calls.length, 0);
  await click(el, main);
  assert.deepEqual(el._hass.calls[0].slice(0, 2), ["valve", "open_valve"]);
  await click(el, { action: "act", act: "leave", ask: "1" });
  assert.ok(!el._hass.sent.some((m) => m.type === "second_home/act"));
  await click(el, { action: "act", act: "leave", ask: "1" });
  assert.ok(el._hass.sent.some((m) => m.type === "second_home/act" && m.action === "leave"));
  for (const part of [/data-service="lock\.unlock"[^>]*data-ask/, /data-service="alarm_control_panel\.alarm_disarm"[^>]*data-ask/]) assert.match(html(el), part);
  clearTimeout(el._armTimer);
});

test("the settings are saved, the others kept", async () => {
  const el = await open("settings");
  await click(el, { action: "step", key: "keep", unit: "0.5", by: "-1" });
  await click(el, { action: "hide", id: "kids" });
  const saved = el._hass.sent.filter((m) => m.type === "second_home/update_settings");
  assert.equal(saved[0].keep, 7.5);
  assert.deepEqual(saved[1].rooms, { bedroom: { type: "guest" }, kids: { hidden: true } });
  const guest = await open("settings", makeHass({ user: { is_admin: false } }));
  assert.match(words(guest), /Only an administrator/);
});

test("at most four rooms a level, the coldest first", () => {
  const rooms = [18, 4, 17, 16, 15, 14].map((t) => ({ t }));
  const kept = hm.hmFit(rooms, (r) => -r.t);
  assert.equal(kept.length, 4);
  assert.deepEqual(kept.at(-1), { type: "more", n: 3 });
  assert.ok(kept.some((r) => r.t === 4));
  assert.equal(hm.hmFit(rooms.slice(0, 4), () => 0).length, 4);
});

test("each house draws, its ids its own, the same twice", () => {
  const floors = [{ rooms: ["bedroom", "kids", "office", "hall"].map((type) => ({ type, on: true })) }, { rooms: [{ type: "living" }, { type: "kitchen" }, { type: "more", n: 2 }] }, { under: true, rooms: [{ type: "garage" }, { type: "cellar" }] }];
  for (const style of [...hm.HM_LOOKS, "unknown"]) {
    const draw = (u) => hm.hmHouseSvg({ floors, style, u, label: "x", lived: true, night: true });
    const { svg, places } = draw("a");
    assert.doesNotMatch(svg, bad, style);
    assert.equal(places.length, 9);
    assert.equal(svg, draw("a").svg);
    const ids = [...svg.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(new Set(ids).size, ids.length, style);
    for (const [, id] of svg.matchAll(/url\(#([^)]+)\)/g)) assert.ok(ids.includes(id), `${style}: ${id}`);
  }
});

test("an attic is under the roof of a house open there, else a room over every floor", async () => {
  for (const [style, loft] of Object.entries({ juju35: true, country: true, chalet: true, coastal: false, modern: false, apartment: false, cabin: false })) {
    const inv = structuredClone(inventory);
    inv.settings.style = style;
    const { temperature } = inv.levels[1].rooms[0];
    inv.levels[1].rooms.push({ ...inv.levels[1].rooms[0], id: "attic", name: "Attic", type: "attic", told: "attic" });
    assert.ok(temperature);
    const tags = [...html(await open("overview", makeHass({}, inv))).matchAll(/<button class="rtag" style="([^"]*)"[^>]*title="([^"]*)"/g)];
    assert.equal(tags.length, 8, style); // the terrace, outside, last
    assert.equal(tags[0][2], "Attic", style);
    assert.equal(/translateX/.test(tags[0][1]), loft, style);
    assert.equal(tags.filter(([, at]) => /translateX/.test(at)).length, loft ? 1 : 0, style);
  }
});

test("the month, the past stays, the lows and the meters", () => {
  const { days } = hm.hmMonth(inventory, NOW, 0, 1);
  assert.equal(days.length % 7, 0);
  assert.equal(new Date(days[0].t).getDay(), 1);
  assert.equal(days.filter((d) => d.today).length, 1);
  assert.deepEqual(days.filter((d) => d.visit && !d.out).map((d) => new Date(d.t).getDate()), [10, 15, 24]);
  assert.equal(new Date(hm.hmMonth(inventory, NOW, 1, 0).days[0].t).getDay(), 0);
  assert.equal(hm.hmPast(inventory, NOW).length, 1);
  assert.equal(hm.hmPast(stayInventory, NOW).length, 2);
  const lows = hm.hmLows({ states: {} }, { a: [{ start: NOW, min: 6 }], b: [{ start: NOW, min: 4 }] }, ["a", "b"]);
  assert.deepEqual(lows.map(([, v, id]) => [v, id]), [[4, "b"]]);
  assert.equal(hm.hmUsed({ a: [{ change: 2 }, { change: -5 }, { change: 1 }] }, "a"), 3);
  assert.equal(hm.hmUsed({}, "a"), null);
});

test("the camera that sees something comes first", () => {
  const cameras = ["camera.a", "camera.b", "camera.c"];
  const c = { hass: { states: { "binary_sensor.b": { state: "on" } } }, inv: { roles: { cameras, camera_motion: { "camera.b": "binary_sensor.b" } } }, camera: "" };
  assert.deepEqual(hm.hmCameras(c).map((x) => x.id), ["camera.b", "camera.a", "camera.c"]);
  assert.equal(hm.hmCameras({ ...c, camera: "camera.c" })[0].id, "camera.c");
});

test("a hidden room is not drawn, but still counts", async () => {
  const inv = structuredClone(inventory);
  inv.levels[2].rooms[0].hidden = true;
  const text = words(await open("overview", makeHass({}, inv)));
  assert.doesNotMatch(text, /Cellar 6\.1°/);
  assert.match(text, /Lowest: 6\.1 °C in Cellar/);
  assert.match(text, /Coldest room 6\.1 °C/);
  const rooms = html(await open("rooms", makeHass({}, inv)));
  assert.doesNotMatch(rooms, /class="room"[^>]*data-entity="sensor\.cellar_temperature"/);
});

test("the settings name what each switch acts on", async () => {
  assert.match(words(await open("settings")), /open it before you come Water main/);
});

test("what cannot be asked again keeps what was known, and nothing is asked from a page in the background", async () => {
  const el = await open("overview");
  const { _stats: stats, _forecast: forecast } = el;
  assert.ok(Object.keys(stats).length && forecast.length);
  el._hass.callWS = async () => {
    throw new Error("connection lost");
  };
  await el._fetch();
  assert.deepEqual(el._stats, stats);
  assert.equal(el._forecast, forecast);
  let asked = 0;
  el._hass.callWS = async () => {
    asked++;
    return null;
  };
  document.hidden = true;
  await el._fetch();
  el._seen();
  assert.equal(asked, 0);
  document.hidden = false;
  el._seen();
  assert.equal(asked, 0, "asked a moment ago");
  el._fetched = 0;
  el._seen();
  assert.ok(asked > 0);
});

test("drawn again without a change, no block is written again", async () => {
  for (const tab of ["overview", "arrival", "rooms", "events", "visits", "settings"]) {
    const el = await open(tab);
    const before = new Map(el._blocks);
    el._render();
    for (const [id, html] of el._blocks) assert.equal(html, before.get(id), `${tab}: ${id}`);
  }
});

test("the inventory is asked again when its revision changes, not at the first update", async () => {
  const el = await open("overview");
  const { hass } = el;
  hass.sent.length = 0;
  el.hass = { ...hass, states: { ...states } };
  assert.equal(hass.sent.length, 0);
  const id = inventory.sensor;
  el.hass = { ...hass, states: { ...states, [id]: { ...states[id], attributes: { ...states[id].attributes, revision: 99 } } } };
  assert.deepEqual(hass.sent.map((m) => m.type), ["second_home/inventory"]);
});

test("recordings: a card for the cameras that have a folder, set in the settings (juju35/ha-camera#151)", async () => {
  assert.doesNotMatch(html(await open("overview")), /data-recs/);
  const inv = { ...inventory, settings: { ...inventory.settings, recordings: { "camera.entrance": "/media/entrance" } } };
  assert.match(html(await open("overview", makeHass({}, inv))), /data-recs/);
  const el = await open("settings", makeHass({}, inv));
  assert.match(html(el), /data-recordings="camera.entrance"[^>]*value="\/media\/entrance"/);
  assert.match(html(el), /data-recordings="camera.terrace"[^>]*value=""/);
  await el._onChange({ composedPath: () => [{ dataset: { recordings: "camera.terrace" }, value: " /media/terrace ", blur() {} }] });
  const sent = el._hass.sent.findLast((m) => m.type === "second_home/update_settings");
  assert.deepEqual(sent.recordings, { "camera.entrance": "/media/entrance", "camera.terrace": "/media/terrace" });
});

test("recordings for administrators only: no card for the others", async () => {
  const settings = { ...inventory.settings, recordings: { "camera.entrance": "/media/entrance" }, recordings_admin_only: true };
  const inv = { ...inventory, settings };
  assert.match(html(await open("overview", makeHass({}, inv))), /data-recs/);
  assert.doesNotMatch(html(await open("overview", makeHass({ user: { is_admin: false } }, inv))), /data-recs/);
  assert.match(html(await open("settings", makeHass({}, inv))), /data-key="recordings_admin_only"/);
});

test("with a dark theme, the whole house is darkened, not only its sky", () => {
  const colours = (svg) => new Set(svg.match(/#[0-9a-f]{6}\b/gi));
  const room = (night) => hm.hmRoomSvg({ type: "living", on: true, night, w: 260, h: 156, u: "t" });
  const inside = colours(room(false) + room(true));
  const draw = (style, night) => hm.hmHouseSvg({ floors: [{ rooms: [{ type: "living", on: true }] }], style, night, u: "t", label: "" }).svg;
  for (const style of hm.HM_LOOKS) {
    const [day, night] = [draw(style, false), draw(style, true)];
    assert.notEqual(day, night, style);
    // The house of the site has night colours of its own; the others are darkened, wall by wall
    if (style === "juju35") continue;
    const outside = [...colours(day)].filter((c) => !inside.has(c));
    const kept = outside.filter((c) => colours(night).has(c));
    assert.ok(outside.length > 10 && kept.length < outside.length / 4, `${style}: ${kept.length} of ${outside.length}`);
  }
});

test("illustrations: the same as the integration's, each one drawn, by day and by night, with an icon", () => {
  const python = readFileSync(new URL("../custom_components/second_home/const.py", import.meta.url), "utf8");
  const list = (name) => [...python.match(new RegExp(`${name} = \\(([^)]*)\\)`))[1].matchAll(/"(\w+)"/g)].map((m) => m[1]);
  const kinds = Object.values(hm.HM_ILLUSTRATIONS).flat();
  assert.deepEqual(list("ROOM_TYPES"), kinds);
  assert.deepEqual(list("STYLES"), hm.HM_LOOKS);
  for (const type of kinds) {
    const [day, night] = [false, true].map((n) => hm.hmRoomSvg({ type, on: true, night: n, w: 260, h: 156, u: "t" }));
    assert.notEqual(day, night, type);
    assert.doesNotMatch(day + night, bad, type);
  }
});

test("a room shows the whole of its picture, narrow or wide: no piece of furniture is cut", () => {
  // The lounge is 548 wide and needs 260 of height, the bedroom 618 and 284
  for (const [type, wide, high] of [["lounge", 548, 260], ["bedroom", 618, 284], ["kids", 628, 284]])
    for (const w of [120, 182, 260, 400, 804]) {
      const scale = Number(hm.hmRoomSvg({ type, on: true, w, h: 146, u: "t" }).match(/scale\(([\d.]+)\) translate/)[1]);
      assert.ok(Math.abs(scale - Math.min(146 / high, w / wide)) < 0.001, `${type} ${w}: ${scale}`);
    }
});

test("settings: each room with its picture and how it was found; one set back to automatic keeps the rest", async () => {
  const inv = structuredClone(inventory);
  inv.settings.rooms = { bedroom: { type: "guest", hidden: true } };
  inv.levels.flatMap((l) => l.rooms).find((r) => r.id === "bedroom").hidden = true;
  Object.assign(inv.levels[0].rooms[1], { name: "<b>Zblurg", type: "living", told: null });
  const el = await open("settings", makeHass({}, inv));
  const row = (id) => html(el).split('<div class="ilr').find((r) => r.includes(`data-action="pick" data-id="${id}"`));
  assert.match(row("bedroom"), /^ off"[\s\S]*Guest room · change[\s\S]*data-action="hide" data-id="bedroom"[^>]*>[\s\S]*Show</);
  assert.doesNotMatch(row("bathroom"), /Not recognised/);
  assert.match(row("kids"), /Not recognised/);
  assert.doesNotMatch(html(el), /<b>Zblurg/);
  assert.deepEqual(el._drawnAs("kids", "gym"), { bedroom: { type: "guest", hidden: true }, kids: { type: "gym" } });
  const saved = () => el._hass.sent.findLast((m) => m.type === "second_home/update_settings").rooms;
  assert.deepEqual(el._drawnAs("bedroom", ""), { bedroom: { hidden: true } });
  el._inv.settings.rooms = { bedroom: { type: "guest", hidden: true }, kids: { type: "gym" } };
  await click(el, { action: "unpick", id: "" });
  assert.deepEqual(saved(), { bedroom: { hidden: true }, kids: {} });
});

test("a cellar on no floor is in the basement; a room is put there or out of it, and ordered", async () => {
  const levels = [{ id: "g", name: "Ground", under: false, rooms: ["kitchen", "living"].map((type) => ({ id: type, type })) }, { id: "", name: "", under: false, rooms: [{ id: "cellar", type: "cellar" }] }];
  const of = (more) => (r) => ({ id: r.id, kind: r.type, loose: r.id === "cellar", basement: more?.[r.id] });
  const drawn = (more, order = []) => hm.hmPlace(levels, order, of(more)).levels.map((l) => `${l.under ? "_" : ""}${l.rooms.map((r) => r.id).join(" ")}`).join(" / ");
  assert.equal(drawn(), "kitchen living / _cellar");
  assert.equal(drawn({ kitchen: true, cellar: false }), "living / cellar / _kitchen");
  assert.equal(drawn({}, ["living"]), "living kitchen / _cellar");
  assert.deepEqual(hm.hmMove([["a", "b"], ["c"]], "a", 1), ["b", "a", "c"]);
  const el = await open("settings");
  const [, id] = html(el).match(/data-action="move-right" data-id="(\w+)"[^>]*aria-label="[^"]*">/);
  await click(el, { action: "move-right", id });
  assert.ok(el._hass.sent.findLast((m) => m.room_order).room_order.indexOf(id) > 0);
});

test("a room goes outside, a pool comes into the house, a garden never: under the house and in the settings", async () => {
  const inv = structuredClone(inventory);
  const [guest] = inv.levels.flatMap((l) => l.rooms);
  inv.outside = [{ ...structuredClone(guest), id: "garden", name: "<b>Garden", type: "garden", told: "garden", temperature: null }];
  inv.settings.rooms = { [guest.id]: { basement: "outside" } };
  const names = (el) => html(el).split('<div class="house yard')[1]?.split('data-b="figs"')[0] || "";
  assert.ok(names(await open("overview", makeHass({}, inv))).includes(guest.name));
  assert.match(names(await open("overview", makeHass({}, inv))), /&lt;b&gt;Garden/);
  const el = await open("settings", makeHass({}, inv));
  assert.match(html(el), /<h3 class="sub">Outdoors<\/h3>[\s\S]*data-action="pick" data-id="garden"/);
  // Only the places such a room can have, no buttons with a single one
  const places = (page, id) => [...html(page).matchAll(new RegExp(`data-id="${id}" data-value="(\\w+)"`, "g"))].map((m) => m[1]).join();
  assert.deepEqual([guest.id, "garden"].map((id) => places(el, id)), ["inside,basement,outside", ""]);
  const saved = () => el._hass.sent.findLast((m) => m.type === "second_home/update_settings").rooms;
  const before = el._hass.sent.length;
  await click(el, { action: "place", id: "garden", value: "outside" });
  assert.equal(el._hass.sent.length, before, "the place it has changes nothing");
  const wet = structuredClone(inv);
  Object.assign(wet.outside[0], { id: "pool", type: "pool", told: "pool" });
  const bath = await open("settings", makeHass({}, wet));
  assert.equal(places(bath, "pool"), "inside,basement,outside");
  await click(bath, { action: "place", id: "pool", value: "inside" });
  assert.deepEqual(bath._hass.sent.findLast((m) => m.type === "second_home/update_settings").rooms.pool, { basement: false });
  await click(el, { action: "place", id: guest.id, value: "basement" });
  assert.deepEqual(saved()[guest.id], { basement: true });
  inv.outside[0].hidden = true;
  const shown = await open("settings", makeHass({}, structuredClone(inv)));
  await click(shown, { action: "hide", id: "garden" });
  assert.equal(shown._hass.sent.findLast((m) => m.rooms).rooms.garden.hidden, false, "shown again");
  inv.outside[0].hidden = true;
  assert.doesNotMatch(names(await open("overview", makeHass({}, inv))), /Garden/);
  // A balcony is part of the house, on its floor, its cold no alert; without a thermometer its name stays on a phone
  const high = structuredClone(inventory);
  high.outside = [{ ...structuredClone(guest), id: "balcony", name: "Balcony", type: "balcony", told: "balcony", temperature: "sensor.outside", outdoor: true, floor: high.levels[0].id }];
  const drawn = html(await open("overview", makeHass({}, high)));
  assert.doesNotMatch(drawn, /class="house yard/);
  assert.match(drawn, /title="Balcony"><span class="rn">Balcony<\/span><b class="t-idle">/);
  high.outside[0].temperature = null;
  assert.match(html(await open("overview", makeHass({}, high))), /class="rtag named"[^>]*title="Balcony"/);
  // Brought in by the settings, the pool is on a level: put back outside, nothing is kept
  const back = structuredClone(inventory);
  back.levels[0].rooms.push({ ...structuredClone(guest), id: "pool", name: "Garden pool", type: "pool", told: "pool", outdoor: true });
  back.settings.rooms = { pool: { basement: false, hidden: false } };
  const again = await open("settings", makeHass({}, back));
  await click(again, { action: "place", id: "pool", value: "outside" });
  assert.deepEqual(again._hass.sent.findLast((m) => m.rooms).rooms.pool, { hidden: false });
  // An older server says nothing of what is outside
  delete inv.outside;
  assert.ok(names(await open("overview", makeHass({}, inv))));
});

test("two rooms hidden in a row, before the first answer: both stay; one refused is taken back", async () => {
  const el = await open("settings");
  const { callWS } = el._hass;
  const sent = [];
  let refuse = false;
  el._hass.callWS = async (msg) => {
    if (msg.type !== "second_home/update_settings") return callWS(msg);
    sent.push(msg.rooms);
    await new Promise((resolve) => setTimeout(resolve, 5));
    if (refuse) throw new Error("no");
    return { settings: { ...el._inv.settings, rooms: msg.rooms } };
  };
  await Promise.all([el._save({ rooms: el._room("kids", { hidden: true }) }), el._save({ rooms: el._room("kitchen", { hidden: true }) })]);
  assert.deepEqual([sent[1].kids.hidden, sent[1].kitchen.hidden], [true, true]);
  refuse = true;
  const before = el._inv.settings;
  await assert.rejects(el._save({ keep: 3 }));
  assert.equal(el._inv.settings, before);
});

test("the window of the pictures: automatic first, then what the search leaves", () => {
  const kinds = (query, more = {}) => [...hm.hmPickHtml({ name: "<i>Den", told: null, pick: "", query, night: false, ...more }).matchAll(/data-pick="(\w*)" aria-pressed="(\w+)"/g)].map((m) => `${m[1]}:${m[2]}`);
  assert.equal(kinds("").length, 30);
  assert.deepEqual(kinds("BATHR"), [":true", "bathroom:false"]);
  assert.deepEqual(kinds("bathr", { pick: "bathroom" }), [":false", "bathroom:true"]);
  assert.doesNotMatch(hm.hmPickHtml({ name: "<i>Den", told: null, pick: "", query: "<zz>", night: false }), /<i>Den|<zz>/);
});

// Where each kind of room can really be, on every floor and with every setting, against the table written out here
const TABLE = {
  "living lounge open_plan dining baby hall attic balcony veranda": ["inside"],
  "bedroom kids teen games cinema bathroom laundry corridor cellar": ["inside", "basement"],
  kitchen: ["inside", "outside"],
  "office guest gym toilet garage workshop pool": ["inside", "basement", "outside"],
  "facade garden terrace": ["outside"],
  // A room nothing tells
  "": ["inside", "basement", "outside"],
};
const SAYS = { inside: false, basement: true, outside: "outside" };
/** Runs `check` for each case: the levels of the floors, the one the room is on (null: none), its kind, what the settings say, where it can be. */
const everyPlace = (check) => {
  let n = 0;
  for (const levels of [[], [0], [1, 0], [0, -1], [-1]])
    for (const on of [...levels.keys(), null])
      for (const [kinds, can] of Object.entries(TABLE))
        for (const kind of kinds.split(" "))
          for (const said of [undefined, false, true, "outside"]) {
            const at = `floors ${levels}, on ${on}, ${kind || "unknown"}, said ${said}`;
            check({ levels, on, kind, said, at, can, told: can.find((to) => SAYS[to] === said) });
            n++;
          }
  assert.equal(n, 1320);
};
/** The places offered: those of the table and the one it goes to by itself, no choice with a single one. */
const offered = (can, auto) => {
  const all = Object.keys(SAYS).filter((to) => can.includes(to) || to === auto);
  return all.length > 1 ? all : [];
};

test("a room goes only where such a room can be, whatever its floor, its name and the settings", () => {
  const [base] = inventory.levels.flatMap((l) => l.rooms);
  for (const outdoor of [false, true])
    everyPlace(({ levels, on, kind, said, at, can, told }) => {
      // As the server gives it: named outside, it is on a level only when the settings put it in the house (discovery.py)
      const given = (value) => {
        const room = { ...base, id: "x", type: kind || "living", told: kind || null, outdoor, floor: on === null ? "" : `f${on}` };
        const out = outdoor && !(typeof value === "boolean" && can.some((to) => SAYS[to] === value));
        const floors = levels.map((level, i) => ({ id: `f${i}`, name: `F${i}`, under: level < 0, rooms: [...(i === on && !out ? [room] : []), ...(i ? [] : [{ ...base, id: "o", type: "living", told: "living" }])] }));
        const none = { id: "", name: "", under: false, rooms: on === null && !out ? [room] : [] };
        return { inv: { levels: [...floors, none].filter((l) => l.rooms.length), outside: out ? [room] : [] }, settings: { rooms: value === undefined ? {} : { x: { basement: value } } } };
      };
      const auto = hm.hmWhere(given(undefined), "x");
      const c = given(said);
      assert.equal(hm.hmWhere(c, "x", hm.hmAutos(c)), auto, at);
      assert.equal(hm.hmWhere(c, "x"), told || auto, at);
      assert.deepEqual(hm.hmChoices(kind || undefined, auto).length > 1 ? hm.hmChoices(kind || undefined, auto) : [], offered(can, auto), at);
    });
});

test("a room dragged by its handle: saved in its new order, nothing drawn again meanwhile", async () => {
  assert.deepEqual(hm.hmDeal(["a", "b", "x", "c"], ["c", "a", "b"]), ["c", "a", "x", "b"]);
  const el = await open("settings");
  assert.equal(html(el).match(/<div class="ilr" data-room="\w+"><span class="rgrip"/g).length, el._roomIds().flat().length);
  const [first, second] = el._roomIds().find((ids) => ids.length > 1);
  const all = el._roomIds().flat();
  const sent = () => el._hass.sent.filter((m) => m.room_order);
  const sig = el._signature;
  let drawn = 0;
  el._signature = () => (drawn++, sig.call(el));
  el._dragging = true;
  el._render(true);
  assert.equal(drawn, 0);
  await el._roomDrop([first]);
  assert.equal(sent().length, 0, "put back where it was");
  assert.equal(el._dragging, false);
  await el._roomDrop([second, first]);
  assert.deepEqual(sent().at(-1).room_order, all.map((id) => (id === first ? second : id === second ? first : id)));
  el._roomDrag({ target: { closest: () => null } });
  assert.equal(el._dragging, false, "not on a handle");
});

/** Rows laid out by hand (100 px and a gap of 6), to drag without a browser. */
const dragged = (names, start, ROW) => {
  let scroll = 0;
  const list = { children: [], insertBefore(el, ref) {
    this.children = this.children.filter((x) => x !== el);
    this.children.splice(ref ? this.children.indexOf(ref) : this.children.length, 0, el);
  } };
  const target = () => Object.assign(new EventTarget(), { setPointerCapture() {} });
  for (const name of names) {
    const at = () => list.children.indexOf(el);
    const el = { dataset: { room: name }, style: {}, parentElement: list, classList: { add() {}, remove() {} }, scrollIntoView() {},
      get previousElementSibling() { return list.children[at() - 1] || null; },
      get nextElementSibling() { return list.children[at() + 1] || null; },
      getBoundingClientRect() {
        const top = at() * 106 - scroll + Number(/-?[\d.]+/.exec(el.style.transform || "")?.[0] || 0);
        return { top, bottom: top + 100, height: 100 };
      } };
    list.children.push(el);
  }
  const item = list.children[0];
  const grip = Object.assign(target(), { closest: (sel) => (sel === ROW ? item : grip) });
  const page = target();
  globalThis.window = page;
  const got = [];
  const took = start({ target: grip, button: 0, clientY: 20, pointerId: 1, preventDefault() {} }, (rows) => got.push(rows.map((r) => r.dataset?.room ?? r).join()));
  const fire = (on, type, more) => on.dispatchEvent(Object.assign(new Event(type), more));
  return { got, took, item, move: (clientY) => fire(grip, "pointermove", { clientY }), drop: () => fire(grip, "lostpointercapture"), cancel: () => fire(grip, "pointercancel"), key: (key) => fire(page, "keydown", { key }), scroll: (by) => { scroll += by; fire(page, "scroll"); } };
};
test("a room dragged: past every row it crosses, under the pointer when the page scrolls, Escape to give up", () => {
  const { window } = globalThis;
  const start = () => dragged(["a", "b", "c", "d"], (ev, done) => hm.hmDragRow(ev, ".ilr", done), ".ilr");
  let d = start();
  assert.equal(d.took, true);
  d.move(330);
  d.drop();
  assert.deepEqual(d.got, ["b,c,d,a"], "in one move, past every row");
  d.move(20);
  assert.equal(d.got.length, 1, "put down: it follows no more");
  d = start();
  d.move(130);
  d.scroll(200);
  assert.equal(d.item.getBoundingClientRect().top, 110, "under the pointer though the page scrolled");
  d.drop();
  assert.deepEqual(d.got, ["b,c,d,a"]);
  for (const end of ["key", "cancel"]) {
    d = start();
    d.move(330);
    d.key("a");
    assert.equal(d.got.length, 0);
    d[end]("Escape");
    assert.deepEqual(d.got, ["a,b,c,d"], "back where it was");
    assert.equal(d.item.style.transform, "");
  }
  globalThis.window = window;
});

test("a short building has the same rooms, without the floors of the neighbours", () => {
  const draw = (style, short) => hm.hmHouseSvg({ floors: [{ rooms: [{ type: "living" }, { type: "kitchen" }] }, { rooms: [{ type: "bedroom" }] }], style, short, w: 1040, u: "t", label: "" });
  const room = (d) => d.places.map((p) => [p.left, p.width, (p.height * 1040) / d.ratio].map((v) => v.toFixed(1)));
  const [full, short] = [draw("apartment", false), draw("apartment", true)];
  assert.ok(1040 / full.ratio - 1040 / short.ratio > 200);
  assert.ok(Math.abs(full.spare - (1 / full.ratio - 1 / short.ratio)) < 1e-9, "what it saves, for house-fit.js");
  assert.deepEqual(room(short), room(full));
  assert.equal(draw("chalet", true).svg, draw("chalet", false).svg, "the other houses have none");
});

test("the building goes without its neighbours' floors when the whole of it does not fit on the screen", async () => {
  const kept = [globalThis.innerWidth, globalThis.innerHeight];
  let drawn = 0;
  // 800 px wide; the garden under it ends 100 px lower
  const p = await open("overview", makeHass({}, { ...inventory, settings: { ...inventory.settings, style: "apartment" } }));
  p._render = () => (drawn += 1);
  const saved = 800 * hm.hmHouseSvg({ floors: [{ rooms: [{ type: "living" }] }], style: "apartment" }).spare;
  const box = (more) => ({ getBoundingClientRect: () => ({ width: 800, bottom: 900 + more - (p._short ? saved : 0) }) });
  p.shadowRoot.querySelector = (q) => box(q.endsWith(".yard") ? 100 : 0);
  const at = (width, height) => {
    Object.assign(globalThis, { innerWidth: width, innerHeight: height });
    p._fitHouse();
    return !!p._short;
  };
  try {
    assert.equal(at(1440, 1000), false, "it fits");
    assert.equal(at(1440, 999), true, "the garden would be out");
    assert.equal(at(1440, 999), true);
    assert.equal(at(1440, 1010), true, "not back for a scrollbar");
    assert.equal(at(1440, 1024), false);
    assert.equal(drawn, 2, "drawn again when it changes, only then");
    assert.equal(at(390, 700), false, "a phone keeps it whole");
  } finally {
    Object.assign(globalThis, { innerWidth: kept[0], innerHeight: kept[1] });
  }
});

test("before leaving: a camera made private or asleep is no fault, one that is gone is", () => {
  const reg = { "camera.salon_net": "main", "switch.salon_mode_prive": "privacy_mode", "binary_sensor.salon_sleep": "sleep" };
  const entities = Object.fromEntries(Object.entries(reg).map(([id, translation_key]) => [id, { entity_id: id, device_id: "salon", platform: "reolink", translation_key }]));
  const ok = (privacy, sleep = "off") => {
    const states = { "camera.salon_net": { state: "unavailable", attributes: {} }, "switch.salon_mode_prive": { state: privacy, attributes: {} }, "binary_sensor.salon_sleep": { state: sleep, attributes: {} } };
    const roles = { leaks: [], smoke: [], batteries: [], cameras: ["camera.salon_net"] };
    return hm.hmBeforeLeaving({ hass: { states, entities, devices: {} }, inv: { roles, steps: [] }, settings: {}, forecast: [] }, []).find((x) => x.key === "cameras").ok;
  };
  assert.equal(ok("on"), true);
  assert.equal(ok("off"), false);
  assert.equal(ok("off", "on"), true);
});

test("cameras: the wall opens in Home Assistant's app for the Mac, where `:fullscreen` is an error", () => {
  const el = Object.create(defined.get("hm-camera-wall").prototype);
  el.getRootNode = () => ({});
  el.matches = () => {
    throw new SyntaxError("':fullscreen' is not a valid selector.");
  };
  assert.equal(el._wallFull(), false);
  el.getRootNode = () => ({ webkitFullscreenElement: el });
  assert.equal(el._wallFull(), true);
  el.matches = () => true;
  assert.equal(el._wallFull(), true);
});

// A page of Home Assistant's app for the Mac knows no `:fullscreen`: the whole rule is lost, unless it is in an `:is()`
test("no style is lost where `:fullscreen` is unknown", () => {
  const code = readFileSync(new URL("../custom_components/second_home/frontend/second-home-panel.js", import.meta.url), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  assert.ok(!code.includes(":not(:fullscreen)"), "in a :not()");
  assert.deepEqual(code.match(/[\w\])][^{};()\n]*,[^{};()\n]*:fullscreen[^{};()]*\{/g), null, "in a list with others");
});
