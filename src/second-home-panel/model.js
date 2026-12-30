// ── What the tabs read, worked out from the inventory and the states ──
import { hmSeen } from "./camera-frigate.js";
import { hcPairLenses } from "./camera/dual-lens.js";
import { hcHidden } from "./camera/entity-discovery.js";
import { hcCamera } from "./camera/frigate.js";
import { hmCelsius, hmIsOn, hmMidnight, hmNum, hmUnit, hmValid } from "./core.js";

/** How the type of a room was found: picked in the settings, told by its name or its icon, or neither. */
export const hmHow = (c, room) => (c.settings.rooms?.[room.id]?.type ? "chosen" : room.told ? "auto" : "unknown");
/** What a room is, picked or told; nothing when it is not known. */
export const hmKnown = (c, room) => (hmHow(c, room) === "unknown" ? undefined : room.type);
/** A room with what its sensors say. */
export const hmRoom = (c, room) => {
  const { states } = c.hass;
  const on = (ids, test) => ids.filter((id) => hmValid(states[id]) && test(states[id]));
  const covers = room.covers.filter((id) => hmValid(states[id]));
  return {
    ...room,
    t: room.temperature ? hmCelsius(c.hass, room.temperature) : null,
    h: room.humidity ? hmNum(states[room.humidity]) : null,
    heat: room.climates.length ? on(room.climates, (s) => s.attributes.hvac_action === "heating" || (!s.attributes.hvac_action && s.state !== "off" && s.attributes.temperature > s.attributes.current_temperature)).length > 0 : null,
    open: covers.length ? on(covers, (s) => s.state !== "closed").length > 0 : null,
    lit: on(room.lights, (s) => s.state === "on").length > 0,
    wet: on(room.leaks, (s) => s.state === "on").length > 0,
    alarm: on(room.smoke, (s) => s.state === "on").length > 0,
    window: on(room.windows, (s) => s.state === "on").length > 0,
  };
};
/** Every level and room: the checks, the figures and the heating leave none out. */
export const hmRooms = (c) => c.inv.levels.map((l) => ({ ...l, rooms: l.rooms.map((r) => hmRoom(c, r)) })).filter((l) => l.rooms.length);
/** Those that are drawn: a hidden room is only left out of the pictures and the lists of rooms. */
export const hmShown = (levels) => levels.map((l) => ({ ...l, rooms: l.rooms.filter((r) => !r.hidden) })).filter((l) => l.rooms.length);
/** How a temperature reads: frozen soon, cold but kept, warm. */
export const hmTone = (c, t) => (t === null ? "idle" : t < c.settings.frost ? "bad" : t < c.settings.frost + 2 ? "warn" : t < 16 ? "cold" : "good");
export const hmColdest = (levels) =>
  levels
    .flatMap((l) => l.rooms)
    .filter((r) => r.t !== null)
    .sort((a, b) => a.t - b.t);
export const hmMean = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : null);

const HM_ROOMS_A_LEVEL = 4;
/** At most four rooms a level: those that need attention first, the others behind « +3 ». */
export const hmFit = (rooms, urgent) => {
  if (rooms.length <= HM_ROOMS_A_LEVEL) return rooms;
  const kept = new Set([...rooms].sort((a, b) => urgent(b) - urgent(a)).slice(0, HM_ROOMS_A_LEVEL - 1));
  return [...rooms.filter((r) => kept.has(r)), { type: "more", n: rooms.length - kept.size }];
};
/** Where a room can be put, and what the settings keep of it; nothing is kept of one that goes by itself. */
export const HM_PLACES = { inside: false, basement: true, outside: "outside" };
// Outside, but held by the house: drawn in it, on its floor
const HM_ON_THE_HOUSE = ["balcony", "veranda"];
// Drawn as one of these, a room is outside by itself
const HM_OPEN_AIR = ["facade", "garden", "pool", "terrace"];
// Where a room can really be, by what it is drawn as: these are never inside, those can be under the ground, or out of the house
const HM_NEVER_IN = ["facade", "garden", "terrace"];
const HM_UNDER = ["bedroom", "kids", "teen", "guest", "games", "cinema", "gym", "office", "bathroom", "toilet", "laundry", "corridor", "garage", "workshop", "cellar", "pool"];
const HM_OUT = ["facade", "garden", "terrace", "pool", "kitchen", "office", "guest", "gym", "toilet", "garage", "workshop"];
/** The places of a room that can be chosen, all of them when nothing tells what it is (no `kind`); `now`: where it goes by itself, always one of them. */
export const hmChoices = (kind, now) => Object.keys(HM_PLACES).filter((to) => !kind || to === now || (to === "inside" ? !HM_NEVER_IN.includes(kind) : (to === "basement" ? HM_UNDER : HM_OUT).includes(kind)));
/** What the settings say of the place of a room (`said`), unless it can't be there: it then goes by itself. */
export const hmSaid = (kind, said) => (hmChoices(kind).some((to) => HM_PLACES[to] === said) ? said : undefined);
/**
 * Where the rooms are drawn: `levels`, from top to bottom ({ name, under, rooms }), and those `outside`, with what the
 * settings say. `of(room)` gives its { id, kind, loose (on no floor), basement (one of HM_PLACES) }; `order`: the ids, the
 * first on the left; `out`: the rooms that are outside by themselves. A garden is
 * outside and a cellar on no floor in the basement by themselves, an attic is over every floor.
 */
export const hmPlace = (levels, order, of, out = []) => {
  const outside = [...out];
  const moved = [[], []];
  const placed = levels
    .map((l) => ({
      ...l,
      rooms: l.rooms.filter((r) => {
        const { kind, loose, basement } = of(r);
        if (basement === "outside" || (basement === undefined && HM_OPEN_AIR.includes(kind))) {
          outside.push(r);
          return false;
        }
        const under = basement ?? (l.under || (kind === "cellar" && !!loose));
        if (under !== l.under) moved[under ? 1 : 0].push(r);
        return under === l.under;
      }),
    }))
    .filter((l) => l.rooms.length);
  for (const [n, rooms] of moved.entries()) {
    if (!rooms.length) continue;
    const under = n === 1;
    const near = under ? placed.find((l) => l.under) : placed.findLast((l) => !l.under);
    if (near) near.rooms.push(...rooms);
    else placed[under ? "push" : "unshift"]({ name: "", under, rooms });
  }
  const rank = new Map(order.map((id, n) => [id, n]));
  const at = (r) => rank.get(of(r).id) ?? order.length;
  for (const own of [outside, ...placed.map((l) => l.rooms)]) own.sort((a, b) => at(a) - at(b));
  const high = placed.filter((l) => !l.under).flatMap((l) => l.rooms);
  const attic = placed.flatMap((l) => l.rooms).length > 1 && high.find((r) => of(r).kind === "attic");
  if (!attic) return { levels: placed, outside };
  const rest = placed.map((l) => ({ ...l, rooms: l.rooms.filter((r) => r !== attic) })).filter((l) => l.rooms.length);
  return { levels: [{ name: "", attic: true, under: false, rooms: [attic] }, ...rest], outside };
};
/** The ids of every level, `id` one place to the left (-1) or to the right (1) on its own, over those left out (`hidden`). */
export const hmMove = (levels, id, by, hidden = []) => levels.flatMap((ids) => {
  const from = ids.indexOf(id);
  let to = from + by;
  while (hidden.includes(ids[to])) to += by;
  if (from < 0 || to < 0 || to >= ids.length) return ids;
  const next = [...ids];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
});
/** The levels, and the rooms outside (`out`: by themselves), with what the settings say of each room: its place, its order. */
export const hmPlaced = (c, levels, out = c.inv.outside || [], chosen = c.settings.rooms || {}) => {
  const said = (r) => hmSaid(hmKnown(c, r), chosen[r.id]?.basement);
  const own = levels.map((l) => ({ ...l, under: !!l.under, rooms: [...l.rooms] }));
  const open = [];
  for (const r of out) {
    const held = HM_ON_THE_HOUSE.includes(r.type) && said(r) === undefined;
    const level = held && (own.find((l) => l.id === r.floor) || own.findLast((l) => !l.under));
    // The cold is no alert there
    if (level) level.rooms.push({ ...r, tone: "idle" });
    else open.push(r);
  }
  return hmPlace(
    own,
    c.settings.room_order || [],
    (r) => ({ id: r.id, kind: r.type, loose: levels.some((l) => !l.id && l.rooms.includes(r)), basement: said(r) }),
    open,
  );
};
/** The rooms where they go by themselves: the place of one says nothing of the others. */
export const hmAutos = (c) => {
  // Named outside, a room is on a level only because the settings say so
  const brought = (r) => r.outdoor && typeof c.settings.rooms?.[r.id]?.basement === "boolean";
  const levels = c.inv.levels.map((l) => ({ ...l, rooms: l.rooms.filter((r) => !brought(r)) })).filter((l) => l.rooms.length);
  return hmPlaced(c, levels, [...(c.inv.outside || []), ...c.inv.levels.flatMap((l) => l.rooms.filter(brought))], {});
};
/** Where a room is, one of HM_PLACES. */
export const hmWhere = (c, id, placed = hmPlaced(c, c.inv.levels)) => {
  if (placed.outside.some((r) => r.id === id)) return "outside";
  return placed.levels.some((l) => l.under && l.rooms.some((r) => r.id === id)) ? "basement" : "inside";
};
/** The rooms outside by their name, with what their sensors say. */
export const hmOuter = (c) => (c.inv.outside || []).map((r) => hmRoom(c, r));
/** The levels as the drawing wants them, without the hidden rooms (left out once placed): at most four rooms each, those that need attention first. */
export const hmFloors = (c, levels) => {
  const lived = c.inv.mode === "occupied";
  return hmShown(hmPlaced(c, levels, hmOuter(c)).levels).map((l) => ({
    under: l.under,
    rooms: hmFit(l.rooms, (r) => (r.wet || r.alarm ? 1000 : 0) + (r.t === null || r.tone ? -50 : -r.t)).map((r) => (r.type === "more" ? r : { ...r, on: r.lit || (r.open ?? lived) })),
  }));
};

const hmStep = (c, kind) => c.inv.steps.find((s) => s.kind === kind);
/** What must be right before they arrive: `{ ok, key, vars?, sub?, action? }`, only for what the house has. */
export const hmReady = (c, levels) => {
  const { states } = c.hass;
  const r = c.inv.roles;
  const out = [];
  if (r.internet) out.push({ key: "internet", ok: hmIsOn(c.hass, r.internet) });
  const detectors = [...r.leaks, ...r.smoke];
  if (detectors.length) out.push({ key: "safe", ok: !detectors.some((id) => states[id]?.state === "on"), sub: ["chk_detectors", { n: detectors.filter((id) => hmValid(states[id])).length }] });
  const [cold] = hmColdest(levels);
  const low = c.lowest && (!cold || c.lowest.t < cold.t) ? c.lowest : cold;
  if (low) out.push({ key: "pipes", ok: low.t > 0.5, low });
  if (r.fridge) {
    const t = hmCelsius(c.hass, r.fridge);
    out.push({ key: "fridge", ok: t !== null && t < 9, t });
  }
  const step = (kind) => hmStep(c, kind);
  if (r.water_main) out.push({ key: "water", ok: hmIsOn(c.hass, r.water_main), step: step("water"), entity: r.water_main });
  if (r.hot_water) out.push({ key: "hot", ok: hmIsOn(c.hass, r.hot_water), step: step("hot_water"), entity: r.hot_water });
  const heated = levels.flatMap((l) => l.rooms).filter((x) => x.climates.length && x.t !== null);
  if (heated.length) out.push({ key: "warm", ok: hmMean(heated.map((x) => x.t)) >= c.settings.target - 1.5, step: step("heat") });
  return out;
};
const HM_BAD_ROAD = ["snowy", "snowy-rainy", "hail", "lightning", "lightning-rainy", "windy-variant", "exceptional"];
/** What to look at before the drive. */
export const hmBeforeLeaving = (c, levels) => {
  const { states } = c.hass;
  const r = c.inv.roles;
  const out = hmReady(c, levels).filter((x) => ["pipes", "safe", "internet"].includes(x.key));
  // One made private, or asleep on its battery, is unavailable on purpose (Reolink)
  const rests = (cam) => hcHidden(c.hass, cam) || hmIsOn(c.hass, cam.sleep);
  if (r.cameras.length) out.push({ key: "cameras", ok: r.cameras.every((id) => hmValid(states[id]) || rests(hcCamera(c.hass, id, 0))) });
  const flat = r.batteries.map((id) => [id, hmNum(states[id])]).filter(([, n]) => n !== null);
  if (flat.length) {
    const [id, n] = flat.sort((a, b) => a[1] - b[1])[0];
    out.push({ key: "batteries", ok: n > 20, vars: { name: states[id].attributes.friendly_name || id, n } });
  }
  const day = c.inv.stay && c.forecast.find((f) => hmMidnight(new Date(f.datetime)) === hmMidnight(new Date(c.inv.stay.start)));
  if (day) out.push({ key: "weather", ok: !HM_BAD_ROAD.includes(day.condition), day });
  return out;
};
/** The camera shown big: the one picked, else the one that sees something move, else the first. */
/** What turns the cameras off (privacy, power, sleep): watched too, as the large place goes to one that films. */
export const hmSwitches = (hass, ids) => ids.flatMap((id) => {
  const cam = hcCamera(hass, id, 0);
  return [cam.privacy, cam.power, cam.sleep].filter(Boolean);
});
/** The cameras, each with its entry for the wall that plays it: the two lenses of one count as one (`second`), and a
 *  lighter stream of a camera listed beside it is left out. */
const hmPaired = (c, ids) => {
  const own = (id) => hcCamera(c.hass, id, 0);
  const cams = ids.map(own);
  const light = new Set(cams.map((cam) => cam.sd).filter(Boolean));
  return hcPairLenses(c.hass, cams.filter((cam) => !light.has(cam.asked)), own).map((cam) => {
    const [first, second] = cam.lenses || [cam];
    return { id: first.asked, second: second?.asked, off: hcHidden(c.hass, cam) };
  });
};
export const hmCameras = (c) => {
  const { cameras: listed, camera_motion: motion = {} } = c.inv.roles;
  const paired = hmPaired(c, listed);
  const cameras = paired.map((cam) => cam.id);
  // The sensor of the camera shown: Frigate's is gone with it
  const moving = (id) => {
    const sensor = motion[hmSeen(c.hass, c.inv.roles, id)] || motion[id];
    return !!sensor && c.hass.states[sensor]?.state === "on";
  };
  const of = new Map(paired.map((cam) => [cam.id, cam]));
  const stirs = (id) => moving(id) || (!!of.get(id).second && moving(of.get(id).second));
  // One turned off (privacy) is never the large one while another films
  const films = cameras.filter((id) => !of.get(id).off);
  // Two playing side by side keep their places: moved, a stream starts again
  if (cameras.length === 2 && films.length === 2) return paired.map((cam) => ({ ...cam, moving: stirs(cam.id) }));
  const big = films.includes(c.camera) ? c.camera : films.find(stirs) || films[0] || cameras[0];
  return [big, ...cameras.filter((id) => id !== big)].filter(Boolean).map((id) => ({ ...of.get(id), moving: stirs(id) }));
};

// ── Days ──
/** The lowest temperature of each day over several sensors, from their statistics. */
export const hmLows = (hass, stats, ids) => {
  const days = new Map();
  for (const id of ids)
    for (const row of stats[id] || []) {
      if (typeof row.min !== "number") continue;
      const v = hmUnit(hass.states[id]) === "°F" ? ((row.min - 32) * 5) / 9 : row.min;
      const t = hmMidnight(new Date(row.start));
      if (!days.has(t) || days.get(t).v > v) days.set(t, { v, id });
    }
  return [...days].sort((a, b) => a[0] - b[0]).map(([t, { v, id }]) => [t, v, id]);
};
/** What a meter counted over the days read, null without statistics. */
export const hmUsed = (stats, id) => {
  const rows = (stats[id] || []).filter((r) => typeof r.change === "number");
  return rows.length ? rows.reduce((a, r) => a + Math.max(0, r.change), 0) : null;
};
/** The stays that happened, from the events: [arrived, left][]. */
export const hmPast = (inv, now) => {
  const out = [];
  let from = null;
  for (const e of inv.events) {
    if (e.kind === "arrived") from = Date.parse(e.at);
    if (e.kind === "left" && from) {
      out.push([from, Date.parse(e.at)]);
      from = null;
    }
  }
  if (from) out.push([from, now]);
  return out;
};
/** The weeks of a month: each day `{ t, out, today, stay, visit }`, the week starting on `first` (1: Monday, 0: Sunday). */
export const hmMonth = (inv, now, offset, first = 1) => {
  const start = new Date(now);
  start.setDate(1);
  start.setHours(0, 0, 0, 0);
  start.setMonth(start.getMonth() + offset);
  const month = start.getMonth();
  const day = new Date(start);
  day.setDate(1 - ((day.getDay() - first + 7) % 7));
  const spans = (kind) => inv.stays.filter((s) => s.kind === kind).map((s) => [Date.parse(s.start), Date.parse(s.end)]);
  const stays = [...spans("stay"), ...hmPast(inv, now)];
  const visits = [...spans("visit"), ...inv.events.filter((e) => e.kind === "visit").map((e) => [Date.parse(e.at), Date.parse(e.at) + 1])];
  const days = [];
  do {
    const t = day.getTime();
    const next = new Date(day);
    next.setDate(next.getDate() + 1);
    const on = (list) => list.some(([a, b]) => a < next.getTime() && b > t);
    days.push({ t, out: day.getMonth() !== month, today: t === hmMidnight(now), stay: on(stays), visit: on(visits) });
    day.setDate(day.getDate() + 1);
  } while (days.length % 7 || (day.getMonth() === month && days.length < 42));
  return { start: start.getTime(), days };
};
/** The groups of the events' filters. */
export const HM_EVENT = {
  left: ["visits", "sleep", "idle"],
  arrived: ["visits", "heart", "good"],
  visit: ["visits", "account", "info"],
  power_cut: ["outages", "flashOff", "warn"],
  internet_lost: ["outages", "wifiOff", "warn"],
  frost: ["weather", "snowflakeAlert", "cold"],
  leak: ["devices", "leak", "bad"],
  smoke: ["devices", "smokeAlert", "bad"],
  heating: ["devices", "radiator", "warn"],
  water_on: ["devices", "valve", "info"],
  water_off: ["devices", "valve", "idle"],
  hot_water: ["devices", "boiler", "info"],
  failed: ["devices", "alert", "bad"],
};
