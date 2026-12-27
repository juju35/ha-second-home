// ── The tabs ── each returns its layout; b(id, html) gives a block, drawn again only when it changes
import { hmCelsius, hmDay, hmDegrees, hmEsc, hmFahrenheit, hmFmt, hmIntl, hmIsOn, hmLang, hmMinutes, hmNum, hmT, hmTe, hmTime, hmUnit, hmVal, hmValid, hmWhen } from "./core.js";
import { HM_FRIGATE_SD, HM_PLAYERS, hmFrigate, hmIsFrigate, hmSeen } from "./camera-frigate.js";
import { hmHouseSvg, hmYardSvg } from "./house.js";
import { hmRoomPicture } from "./illustrations.js";
import { hmHomeSvg } from "./scene.js";
import { HM_EVENT, hmAutos, hmBeforeLeaving, hmCameras, hmChoices, hmColdest, hmFloors, hmLows, hmMean, hmMonth, hmPast, hmPlaced, hmHow, hmKnown, hmOuter, hmReady, hmRooms, hmShown, hmTone, hmUsed, hmWhere } from "./model.js";
import { hmBtn, hmCall, hmCard, hmCurve, hmDot, hmEmpty, hmFig, hmFigs, hmIcon, hmRow, hmRows, hmStepper, hmSwitch } from "./widgets.js";

const HM_TYPE_ICONS = {
  living: "sofa", lounge: "sofa", kitchen: "fridge", dining: "dining", office: "desk", games: "games", cinema: "cinema", gym: "gym", bedroom: "bed", baby: "baby", kids: "bunk", teen: "headphones", guest: "bed", bathroom: "bath",
  toilet: "toilet", laundry: "laundry", hall: "door", corridor: "stairs", garage: "garage", workshop: "workshop", cellar: "cellar", attic: "attic", facade: "attic", garden: "garden", pool: "pool", terrace: "garden", balcony: "garden", veranda: "garden",
};
export const HM_LOOKS = ["juju35", "country", "chalet", "coastal", "modern", "apartment", "cabin"];
const HM_LOOK_ROOMS = [["bedroom", "kids", "bathroom"], ["living", "kitchen", "hall"]];
const hmCap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const hmNameOf = (c, id) => c.hass.states[id]?.attributes?.friendly_name || id;
const hmWhenOf = (c, t) => hmWhen(c.hass, new Date(t).getTime(), c.now);
// ── The house, cut open ──
const HM_CHIPS = [
  ["wet", "leak", "bad", "wet"],
  ["alarm", "smokeAlert", "bad", "triggered"],
  ["window", "windowOpen", "warn", "window_open"],
];
const hmChips = (room) => {
  const out = HM_CHIPS.filter(([k]) => room[k]).map(([, icon, tone, key]) => [icon, tone, key]);
  if (room.heat !== null) out.push(room.heat ? ["radiator", "warn", "heating_on"] : ["radiatorOff", "idle", "heating_off"]);
  if (room.open !== null) out.push(room.open ? ["shutterOpen", "info", "shutter_open"] : ["shutter", "idle", "shutter_closed"]);
  return out;
};
const hmChipsHtml = (room) =>
  hmChips(room)
    .map(([icon, tone, key]) => `<span class="t-${tone}" role="img" title="${hmTe(key)}" aria-label="${hmTe(key)}">${hmIcon(icon, 15)}</span>`)
    .join("");
let hmLast = {};
/** The house is long to draw: kept until a room is lit, warmed or drawn otherwise. */
const hmDrawn = ({ floors, ...look }) => {
  const levels = floors.map((f) => ({ under: f.under, rooms: f.rooms.map(({ type, on, heat }) => ({ type, on, heat })) }));
  const key = JSON.stringify([levels, look]);
  // Wide enough for four rooms; an apartment block has neighbours, no garden
  const walls = look.style === "apartment" ? { x0: 70, x1: 970 } : { x0: 112, x1: 928 };
  if (hmLast.key !== key) hmLast = { key, ...hmHouseSvg({ ...look, floors: levels, ...walls, rh: 156, u: "hmh" }) };
  return hmLast;
};
/** The rooms over their drawing: a name, a temperature, what is wrong. */
const hmTags = (c, places, rooms) =>
  places
    .map(({ left, top, width, height, loft }, n) => {
      const room = rooms[n];
      const at = loft ? `left:50%;top:${(top + height * loft).toFixed(2)}%;transform:translateX(-50%);margin:0;` : `left:${left.toFixed(2)}%;top:${top.toFixed(2)}%;`;
      if (room.type === "more") return `<button class="rmore" data-goto="rooms" style="${at}width:${width.toFixed(2)}%;height:${height.toFixed(2)}%"><b>+${room.n}</b>${hmTe("more_rooms")}</button>`;
      const id = room.temperature;
      return `<button class="rtag${room.t === null ? " named" : ""}" style="${at}max-width:${width.toFixed(2)}%"${id ? ` data-action="more" data-entity="${hmEsc(id)}"` : ' data-goto="rooms"'} title="${hmEsc(room.name)}"><span class="rn">${hmEsc(room.name)}</span>${room.t === null ? "" : `<b class="t-${room.tone || hmTone(c, room.t)}">${hmEsc(hmFmt(c.hass, hmFahrenheit(c.hass) ? (room.t * 9) / 5 + 32 : room.t))}°</b>`}<span class="rc">${hmChipsHtml(room)}</span></button>`;
    })
    .join("");
let hmYardLast = {};
/** What is outside, on the grass under the house. */
const hmOutside = (c, levels) => {
  // The cold is no alert there
  const rooms = hmPlaced(c, levels, hmOuter(c)).outside.filter((r) => !r.hidden).map((r) => ({ ...r, tone: "idle" }));
  if (!rooms.length) return "";
  const look = { rooms: rooms.map(({ type, lit }) => ({ type, on: lit })), night: c.night };
  const key = JSON.stringify(look);
  if (hmYardLast.key !== key) hmYardLast = { key, ...hmYardSvg({ ...look, u: "hmy", label: hmTe("il_out") }) };
  const { svg, ratio, places } = hmYardLast;
  return `<h3 class="sub">${hmTe("il_out")}</h3><div class="house yard${rooms.length > 2 ? " crowd" : ""}" style="aspect-ratio:${ratio.toFixed(4)}">${svg}${hmTags(c, places, rooms)}</div>`;
};
const hmCutaway = (c, levels) => {
  const floors = hmFloors(c, levels);
  if (!floors.length) return hmCard("", "", hmEmpty("no_rooms"));
  const { settings, inv, hass, night } = c;
  const { svg, ratio, places } = hmDrawn({ floors, lived: inv.mode === "occupied", night, style: settings.style, label: hmTe("house") });
  const rooms = floors.flatMap((f) => f.rooms);
  const crowd = Math.max(...floors.map((f) => f.rooms.length));
  const tags = hmTags(c, places, rooms);
  const { alarm } = inv.roles;
  const label = (side, icon, tone, key, value) => `<span class="hlab ${side}"><span class="t-${tone}">${hmIcon(icon, 18)}</span><span>${hmTe(key)}<b class="t-${tone}">${value}</b></span></span>`;
  const [al, tone] = hmAlarm(c);
  return `<div class="house${crowd > 2 ? " crowd" : ""}${night ? " dim" : ""}" style="aspect-ratio:${ratio.toFixed(4)}">${svg}${tags}${c.outside === null ? "" : label("l", "thermometer", "idle", "outside", hmEsc(hmDegrees(hass, c.outside)))}${alarm ? label("r", tone === "good" ? "shield" : tone === "bad" ? "shieldAlert" : "shieldOff", tone, "alarm", al) : ""}</div>`;
};
/** The alarm in words and its tone. */
const hmAlarm = (c) => {
  const s = c.hass.states[c.inv.roles.alarm]?.state;
  if (s === "triggered") return [hmTe("triggered"), "bad"];
  if (s?.startsWith("armed") || s === "arming") return [hmTe("armed"), "good"];
  if (s === "disarmed" || s === "pending") return [hmTe("disarmed"), "idle"];
  return [hmTe("no_answer"), "warn"];
};

/** The texts shared with the notifications say °C: in the unit of this Home Assistant here. */
const hmFrost = (hass, key, x) => hmTe(key, { ...x, t: "\u0001" }).replace("\u0001 °C", hmEsc(hmDegrees(hass, x.t)));

// ── What to see to ──
const HM_TASK = { smoke: "smokeAlert", leak: "leak", frost: "snowflakeAlert", mains: "flashOff", internet: "wifiOff", water_open: "valve", alarm_off: "shieldOff", unlocked: "lockOpen", humid: "waterPercent", silent: "alert", battery: "battery", failed: "alert", no_show: "calendar" };
const hmTasks = (c) => {
  if (!c.tasks.length) return "";
  const { water_main: main, lock, alarm } = c.inv.roles;
  const act = {
    water_open: () => hmBtn(hmT("close"), "valve", hmValve(main, false)),
    leak: () => (main && hmIsOn(c.hass, main) ? hmBtn(hmT("close"), "valve", hmValve(main, false)) : ""),
    unlocked: () => hmBtn(hmT("lock"), "lock", hmCall("lock.lock", lock)),
    alarm_off: () => hmBtn(hmT("arm"), "shield", hmCall("alarm_control_panel.alarm_arm_away", alarm)),
  };
  return hmCard(
    hmT("attention"),
    "",
    `<div class="tasks">${c.tasks
      .map((t) => {
        const tone = t.level === "alert" ? "bad" : "warn";
        const text = t.kind === "frost" ? hmFrost(c.hass, "task_frost", t) : hmTe(`task_${t.kind}`, { ...t, step: t.step ? hmT(`step_${t.step}`) : "" });
        return `<div class="task">${hmDot(HM_TASK[t.kind] || "alert", tone)}<div class="g"><div class="n">${text}</div>${t.since ? `<div class="s">${hmEsc(hmWhenOf(c, t.since))}</div>` : ""}</div>${act[t.kind]?.() || ""}</div>`;
      })
      .join("")}</div>`,
  );
};
const hmValve = (id, open) => {
  const domain = id.split(".")[0];
  return { ...hmCall(domain === "valve" ? `valve.${open ? "open" : "close"}_valve` : `${domain}.turn_${open ? "on" : "off"}`, id), ...(open ? { ask: 1 } : {}) };
};

// ── Security ──
const hmSecurity = (c) => {
  const r = c.inv.roles;
  const { states } = c.hass;
  const alarm = states[r.alarm];
  const cams = hmCameras(c);
  if (!alarm && !r.lock && !cams.length && !r.smoke.length && !r.leaks.length) return "";
  const mode = (key, icon, service, on) => hmBtn(hmT(key), icon, { ...hmCall(`alarm_control_panel.${service}`, r.alarm), ...(key === "disarm" ? { ask: 1 } : {}) }, { on });
  const buttons = [
    ...(alarm ? [mode("disarm", "shieldOff", "alarm_disarm", alarm.state === "disarmed"), ...((alarm.attributes.supported_features ?? 3) & 1 ? [mode("home", "shieldHome", "alarm_arm_home", alarm.state === "armed_home")] : []), mode("away", "shield", "alarm_arm_away", alarm.state === "armed_away")] : []),
    ...(r.lock && states[r.lock]?.state === "locked" ? [hmBtn(hmT("open_door"), "lockOpen", { ...hmCall("lock.unlock", r.lock), ask: 1 })] : []),
    ...(r.lock && states[r.lock]?.state === "unlocked" ? [hmBtn(hmT("lock"), "lock", hmCall("lock.lock", r.lock))] : []),
  ];
  const shown = cams.length > 4 ? cams.slice(0, 4) : cams;
  const views = shown
    .map(({ id, moving }, n) => {
      const seen = hmSeen(c.hass, r, id);
      const s = states[seen];
      const src = s?.attributes?.entity_picture;
      const down = !hmValid(states[id]) && hmIsFrigate(c.hass, id);
      const live = c.live === id && hmValid(states[id]);
      const over = n === 3 && cams.length > 4 ? `<span class="cmore">+${cams.length - 4}</span>` : "";
      return `<button class="cam" data-action="${n === 0 || cams.length === 2 ? "more" : "camera"}" data-entity="${hmEsc(id)}" aria-label="${hmEsc(hmNameOf(c, id))}">${live ? `<span class="lv" data-live="${hmEsc(id)}"></span>` : hmValid(s) && src ? `<img data-cam="${hmEsc(src)}" src="${hmEsc(src)}" alt="">` : `<span class="nocam">${hmIcon("cctvOff", 26)}${hmTe(down ? "frigate_down" : "no_picture")}</span>`}${down && seen !== id ? `<i class="fdown">${hmIcon("alert", 14)}<span>${hmTe("frigate_down")}</span></i>` : ""}${moving ? `<i class="cmo">${hmTe("motion")}</i>` : ""}<b>${hmEsc(hmNameOf(c, id))}</b>${over}</button>`;
    })
    .join("");
  // Over the big pictures of the Frigate cameras, beside them: a button cannot be inside another
  const lives = shown
    .slice(0, cams.length === 2 ? 2 : 1)
    .map(({ id }, n) => {
      if (!hmValid(states[id]) || !hmFrigate(c.hass, id, c.settings)) return "";
      const on = c.live === id;
      return `<button class="live l${n}${on ? (c.plays ? " on" : " on wait") : ""}" data-action="live" data-entity="${hmEsc(id)}" aria-pressed="${on}" aria-label="${hmTe("rec_live")}: ${hmEsc(hmNameOf(c, id))}">${on ? "<i></i>" : hmIcon("play", 16)}${hmTe(on && !c.plays ? "connecting" : "rec_live")}</button>`;
    })
    .join("");
  const group = (ids, icon, key) => {
    if (!ids.length) return "";
    const on = ids.filter((id) => states[id]?.state === "on").length;
    const mute = ids.filter((id) => !hmValid(states[id])).length;
    const text = on ? hmTe(key === "leak_sensors" ? "wet" : "triggered") : mute ? hmTe("no_answer") : hmTe(key === "leak_sensors" ? "dry" : "nothing_found");
    return `<div class="tile">${hmDot(icon, on ? "bad" : mute ? "warn" : "good", 32)}<div class="g"><div class="n">${hmTe(key)} <span class="muted">${ids.length}</span></div><div class="s">${text}</div></div></div>`;
  };
  const lock = states[r.lock];
  const door = states[r.door];
  const shut = lock ? lock.state === "locked" : door?.state === "off";
  const front = lock || door ? `<div class="tile">${hmDot(shut ? "lock" : "lockOpen", shut ? "good" : "warn", 32)}<div class="g"><div class="n">${hmTe("front_door")}</div><div class="s">${hmTe(hmValid(lock || door) ? (lock ? (shut ? "locked" : "unlocked") : shut ? "closed" : "opened") : "no_answer")}</div></div></div>` : "";
  const quiet = !c.tasks.some((t) => ["smoke", "leak"].includes(t.kind)) && alarm?.state !== "triggered";
  return hmCard(hmT("security"), quiet ? `<span class="t-good">${hmTe("all_quiet")}</span>` : "", `${buttons.length ? `<div class="acts first">${buttons.join("")}</div>` : ""}${views ? `<div class="cams n${shown.length}">${views}${lives}</div>` : ""}<div class="tiles">${front}${group(r.smoke, "smoke", "smoke_detectors")}${group(r.leaks, "dry", "leak_sensors")}</div>`);
};

// ── The next stay ──
const hmLocal = (t) => {
  const d = new Date(t);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
};
/** The form of a stay or a visit; its fields are read when it is saved. */
const hmForm = (c) => {
  const { kind, stay, draft } = c.form;
  const start = new Date(c.now + 864e5);
  start.setHours(kind === "stay" ? 18 : 10, 0, 0, 0);
  const from = stay ? stay.start : start.getTime();
  const to = stay ? stay.end : start.getTime() + (kind === "stay" ? 2 * 864e5 : 2 * 36e5);
  return `<div class="form"><label>${hmTe("from")}<input type="datetime-local" name="start" value="${hmEsc(draft?.start ?? hmLocal(from))}"></label><label>${hmTe("to")}<input type="datetime-local" name="end" value="${hmEsc(draft?.end ?? hmLocal(to))}"></label><label>${hmTe("name")}<input type="text" name="name" maxlength="100" value="${hmEsc(draft?.name ?? stay?.name)}"></label>${c.form.error ? `<p class="t-bad" role="alert">${hmTe("bad_dates")}</p>` : ""}<div class="acts">${hmBtn(hmT("save"), "check", { action: "save_stay" }, { on: true })}${hmBtn(hmT("cancel"), "close", { action: "form" })}</div></div>`;
};
const hmAdd = (kind) => hmBtn(hmT(`add_${kind}`), "plus", { action: "form", kind });
const hmFormAt = (c, place) => c.form && c.form.place === place;
/** The temperature to come: kept until the heating starts, then up to the wished one. */
const hmHeating = (c, levels) => {
  const step = c.inv.steps.find((s) => s.kind === "heat");
  const heated = levels.flatMap((l) => l.rooms).filter((r) => r.climates.length && r.t !== null);
  if (!step || !heated.length || c.inv.mode === "occupied") return "";
  const t = hmMean(heated.map((r) => r.t));
  const { target } = c.settings;
  const [start, end] = [Date.parse(step.at), Date.parse(c.inv.stay.start)];
  const going = !!c.inv.heating;
  const from = going ? c.now : start;
  const F = (v) => (hmFahrenheit(c.hass) ? (v * 9) / 5 + 32 : v);
  const span = Math.max(36e5, end - from);
  // Evenly spaced points: a little before the start, the way up, a little after
  const warm = Math.max(t, target);
  const pts = Array.from({ length: 14 }, (_, n) => {
    const done = Math.min(1, Math.max(0, (n - 3) / 9));
    return [from + (span * (n - 3)) / 9, F(t + (warm - t) * (1 - (1 - done) ** 1.5))];
  });
  const note = step.auto || step.done ? hmTe(going ? "started" : "starts", { day: hmWhenOf(c, going ? c.inv.heating.at : step.at) }) : `${hmTe("starts", { day: hmWhenOf(c, step.at) })} · ${hmTe("by_hand")}`;
  return `<h3 class="sub">${hmTe("preheating")}<span>${note}</span></h3>${hmCurve(c.hass, [[pts, "var(--hm-warn)"]], hmTime(c.hass, from), hmTime(c.hass, end), { level: F(target), ticks: [[from, hmTime(c.hass, from)], [from + span, hmTime(c.hass, end)]], dots: [[from, F(t), "var(--hm-warn)"], [from + span, F(warm), "var(--hm-good)"]] })}`;
};
const hmNext = (c, levels, place) => {
  const { stay, mode, skipped } = c.inv;
  if (hmFormAt(c, place)) return hmCard(hmT(c.form.stay ? "next_stay" : `add_${c.form.kind}`), "", hmForm(c));
  if (!stay || mode === "occupied") {
    const later = c.inv.stays.find((x) => x.kind === "stay" && Date.parse(x.start) > c.now);
    return hmCard(hmT("next_stay"), "", `${later ? hmRows([hmRow("arrival", "info", hmCap(hmWhenOf(c, later.start)), hmTe("until", { day: hmWhenOf(c, later.end) }))]) : hmEmpty("no_stay")}<div class="acts">${hmAdd("stay")}</div>`);
  }
  const days = Math.round((new Date(stay.start).setHours(0, 0, 0, 0) - new Date(c.now).setHours(0, 0, 0, 0)) / 864e5);
  const heat = c.inv.steps.some((s) => s.kind === "heat");
  const change = stay.calendar ? `<span class="muted">${hmTe("from_calendar")}</span>` : hmBtn(hmT("change"), "calendar", { action: "form", kind: "stay", id: stay.id, place });
  return hmCard(
    hmT("next_stay"),
    hmEsc(hmIntl(Intl.RelativeTimeFormat, hmLang(c.hass), { numeric: "auto" }).format(days, "day")),
    `<div class="stay">${hmDot("arrival", "info", 48)}<div class="g"><div class="big">${hmEsc(hmCap(hmWhenOf(c, stay.start)))}</div><div class="muted">${stay.name ? `${hmEsc(stay.name)} · ` : ""}${hmTe("until", { day: hmWhenOf(c, stay.end) })}</div></div>${change}</div>${skipped ? `<p class="empty">${hmTe("skipped")}</p>` : hmHeating(c, levels)}<div class="acts">${heat && !c.inv.heating && !skipped ? hmBtn(hmT("start_now"), "radiator", { action: "act", act: "heat", ask: 1 }) : ""}${hmBtn(hmT(skipped ? "unskip" : "skip"), "skip", { action: "act", act: "skip" })}</div>`,
  );
};
// ── The checks ──
const hmCheck = (ok, title, sub, end = "", wait = false) => `<div class="row"><span class="ck t-${ok ? "good" : "warn"}">${hmIcon(ok ? "check" : wait ? "clock" : "alert", 16)}</span><div class="g"><div class="n">${title}</div>${sub ? `<div class="s">${sub}</div>` : ""}</div>${end}</div>`;
const hmCheckOf = (c, x) => {
  const title = hmTe(`chk_${x.key}${x.ok ? "" : "_no"}`, x.vars);
  if (x.sub) return hmCheck(x.ok, title, hmTe(...x.sub));
  if (x.low) return hmCheck(x.ok, title, hmTe("chk_lowest", { t: hmDegrees(c.hass, x.low.t), name: x.low.name }));
  if (x.key === "fridge") return hmCheck(x.ok, title, x.t === null ? "" : hmEsc(hmDegrees(c.hass, x.t)));
  if (x.day) return hmCheck(x.ok, title, hmEsc(`${hmDay(c.hass, x.day.datetime)} · ${hmFmt(c.hass, x.day.temperature, 0)}°`));
  if (x.ok || !x.step) return hmCheck(x.ok, title, "", x.ok || !x.entity ? "" : hmReadyBtn(x));
  const when = x.step.auto && !x.step.done && !c.inv.skipped ? hmTe(x.key === "water" ? "opens" : "heats", { day: hmWhenOf(c, x.step.at) }) : hmTe("by_hand");
  return hmCheck(false, title, when, x.entity ? hmReadyBtn(x) : "", true);
};
const hmReadyBtn = (x) => {
  if (x.key === "water") return hmBtn(hmT("open"), "", hmValve(x.entity, true));
  const domain = x.entity.split(".")[0];
  return hmBtn(hmT("heat"), "", hmCall(`${domain}.turn_on`, x.entity));
};
const hmChecks = (c, title, list) => {
  if (!list.length) return "";
  const good = list.filter((x) => x.ok).length;
  return hmCard(hmT(title), `<span class="t-${good === list.length ? "good" : "warn"}">${hmTe("n_of", { n: good, total: list.length })}</span>`, hmRows(list.map((x) => hmCheckOf(c, x))));
};

const hmUsedFig = (c, id, label) => {
  const used = id ? hmUsed(c.stats, id) : null;
  return used === null ? "" : hmFig(`${hmT(label)}, ${hmT("since_left")}`, `${hmFmt(c.hass, used, used < 10 ? 1 : 0)} ${hmUnit(c.hass.states[id])}`);
};
export const hmOverview = (c, b) => {
  const levels = hmRooms(c);
  const r = c.inv.roles;
  const [cold] = hmColdest(levels);
  const damp = levels.flatMap((l) => l.rooms).filter((x) => x.h !== null);
  const wettest = damp.sort((x, y) => y.h - x.h)[0];
  const figs = hmFigs([
    cold ? hmFig(hmT("coldest_room"), hmDegrees(c.hass, cold.t), hmTone(c, cold.t)) : "",
    wettest ? hmFig(hmT("humidity"), `${hmFmt(c.hass, wettest.h, 0)} %`, wettest.h > c.settings.humidity ? "warn" : "good") : "",
    hmValid(c.hass.states[r.power]) ? hmFig(hmT("power_now"), hmVal(c.hass, c.hass.states[r.power], 1)) : "",
    c.inv.mode === "occupied" ? "" : hmUsedFig(c, r.water, "water_used"),
  ]);
  return `${b("tasks", hmTasks(c))}<div class="split"><div class="col">${b("house", hmCutaway(c, levels) + hmOutside(c, levels))}${b("figs", figs)}${b("security", hmSecurity(c))}${c.recordings ? '<div class="card recs" data-recs></div>' : ""}</div><div class="col">${b("gone", c.inv.mode === "occupied" ? hmLeave(c) : "")}${b("next", hmNext(c, levels, "next"))}${b("ready", c.inv.mode === "occupied" ? hmSupplies(c) : hmChecks(c, "ready_title", hmReady(c, levels)))}</div></div>`;
};

// ── Arrival ──
const HM_STEP = { away: "sleep", visit: "broom", heat: "radiator", hot_water: "boiler", water: "valve", lights: "bulb", arrive: "heart" };
const hmSteps = (c) => {
  const { stay, steps, mode, skipped } = c.inv;
  if (!stay || mode === "occupied" || !steps.length) return "";
  const list = [{ kind: "away", now: mode === "empty", done: mode !== "empty" }, ...steps];
  const detail = (s) => {
    if (s.kind === "away") return hmTe("kept_at", { t: hmDegrees(c.hass, c.settings.keep) });
    if (s.done) return hmTe("done");
    if (skipped && !["visit", "arrive"].includes(s.kind)) return hmTe("skipped");
    if (s.kind === "heat") return hmEsc(hmDegrees(c.hass, c.settings.target));
    return s.auto ? "" : hmTe("by_hand");
  };
  return hmCard(
    hmT("arrival_title", { day: hmCap(hmWhenOf(c, stay.start)) }),
    "",
    `<div class="steps">${list.map((s) => `<div class="stp${s.done ? " done" : s.now ? " now" : ""}"><i>${hmIcon(HM_STEP[s.kind], 23)}</i><div><span>${s.kind === "away" ? hmTe(s.now ? "now" : "done") : hmEsc(hmWhenOf(c, s.at))}</span><b>${s.kind === "visit" && s.name ? hmEsc(s.name) : hmTe(`step_${s.kind}`)}</b><span>${detail(s)}</span></div></div>`).join("")}</div>`,
  );
};
const hmBoth = (c, levels) => {
  const { main, roles, mode, people } = c.inv;
  if (!main) return "";
  const side = (picture, name, pill, tone, src, t) => {
    const s = c.hass.states;
    const line = (key, value, cls = "") => (value === "" ? "" : `<div class="row"><span class="g muted">${hmTe(key)}</span><b${cls ? ` class="t-${cls}"` : ""}>${value}</b></div>`);
    const alarm = s[src.alarm]?.state;
    const up = s[src.internet]?.state;
    return `<div class="home"><div class="hpic">${hmHomeSvg(picture, c.settings.style, mode === "occupied", c.night)}</div><div class="hh"><b>${hmEsc(name)}</b><span class="t-${tone}">${pill}</span></div><div class="rows">${line("living_room", t === null ? "" : hmEsc(hmDegrees(c.hass, t)))}${line("alarm", alarm ? hmTe(alarm.startsWith("armed") ? "armed" : alarm === "triggered" ? "triggered" : "disarmed") : "", alarm === "triggered" ? "bad" : "")}${line("internet", up ? hmTe(up === "on" ? "up" : "down") : "", up === "on" ? "good" : "bad")}${line("water_main", hmValid(s[src.water_main]) ? hmTe(hmIsOn(c.hass, src.water_main) ? "opened" : "closed") : "")}${line("power_now", hmValid(s[src.power]) ? hmEsc(hmVal(c.hass, s[src.power], 1)) : "")}</div></div>`;
  };
  const home = people.filter((id) => c.hass.states[id]?.state === "home").length;
  const temps = levels.flatMap((l) => l.rooms).filter((r) => r.t !== null);
  const living = temps.find((r) => ["living", "lounge"].includes(r.type) && hmHow(c, r) !== "unknown");
  return hmCard(hmT("both_homes"), hmTe("right_now"), `<div class="both">${side("second", c.settings.name, hmTe(`mode_${mode}`), mode === "empty" ? "info" : "good", roles, living?.t ?? hmMean(temps.map((r) => r.t)))}${side("main", hmT("main_home"), people.length ? hmTe("people_n", { n: home }) : "", "good", main, main.temperature ? hmCelsius(c.hass, main.temperature) : null)}</div>`);
};
const hmSupplies = (c) => {
  const rows = c.inv.roles.supplies
    .map(({ kind, id }) => [kind, id, hmNum(c.hass.states[id])])
    .filter(([, , n]) => n !== null)
    .map(([kind, id, n]) => {
      const tone = n < 15 ? "bad" : n < 30 ? "warn" : "good";
      return `<div class="row">${hmDot(kind, tone, 32)}<div class="g"><div class="n">${kind === "other" ? hmEsc(hmNameOf(c, id)) : hmTe(`sup_${kind}`)}</div><span class="track"><i class="t-${tone}" style="width:${Math.max(0, Math.min(100, n)).toFixed(0)}%"></i></span></div><b>${hmFmt(c.hass, n, 0)} %</b></div>`;
    });
  const hot = c.inv.roles.hot_water_temperature;
  if (hot && hmValid(c.hass.states[hot])) rows.push(hmRow("boiler", "info", hmT("step_hot_water"), "", `<b>${hmEsc(hmVal(c.hass, c.hass.states[hot], 0))}</b>`));
  return rows.length ? hmCard(hmT("supplies"), "", hmRows(rows)) : "";
};
const hmLeave = (c) => {
  const { settings: s, inv } = c;
  const r = inv.roles;
  const list = [
    s.auto_heat && "keep",
    s.auto_hot_water && r.hot_water && "hot_water_off",
    s.auto_alarm && r.alarm && "arm",
    s.auto_water && r.water_main && "water_off",
  ].filter(Boolean);
  const icons = { keep: "radiatorOff", hot_water_off: "boiler", arm: "shield", water_off: "valve" };
  const sub = { keep: hmTe("kept_at", { t: hmDegrees(c.hass, s.keep) }), water_off: hmEsc(hmMinutes(s.water_delay)) };
  const here = inv.mode === "occupied";
  return hmCard(
    hmT(here ? "when_leave" : "mode_empty"),
    hmTe(here ? "here_since" : "empty_since", { day: hmWhenOf(c, inv.since) }),
    `${here ? (list.length ? `<p class="muted">${hmTe("leave_text")}</p>${hmRows(list.map((k) => hmRow(icons[k], "info", hmT(`step_${k}`), sub[k] || "")))}` : hmEmpty("leave_nothing")) : inv.close_at ? `<p class="muted">${hmTe("water_closes", { day: hmWhenOf(c, inv.close_at) })}</p>` : ""}<div class="acts">${here ? hmBtn(hmT("i_leave"), "sleep", { action: "act", act: "leave", ask: 1 }, { on: true }) : hmBtn(hmT("i_am_here"), "heart", { action: "act", act: "arrive", ask: 1 })}</div>`,
  );
};
export const hmArrival = (c, b) => {
  const levels = hmRooms(c);
  const before = c.inv.mode === "occupied" ? "" : hmChecks(c, "before_leave", hmBeforeLeaving(c, levels));
  return `${b("steps", hmSteps(c))}<div class="split"><div class="col">${b("both", hmBoth(c, levels))}${b("supplies", hmSupplies(c))}${b("leave", hmLeave(c))}</div><div class="col">${b("nexta", c.inv.stay && c.inv.mode !== "occupied" && !c.form ? "" : hmNext(c, levels, "nexta"))}${b("before", before)}</div></div>`;
};

// ── Rooms ──
export const hmRoomsTab = (c, b) => {
  const levels = hmRooms(c);
  if (!levels.length) return b("none", hmCard("", "", hmEmpty("no_rooms")));
  const all = levels.flatMap((l) => l.rooms);
  const covers = all.flatMap((r) => r.covers).filter((id) => c.hass.states[id] && c.hass.states[id].state !== "closed");
  const climates = all.flatMap((r) => r.climates);
  const acts = `<div class="acts first">${covers.length ? hmBtn(hmT("close_shutters"), "shutter", hmCall("cover.close_cover", covers.join())) : ""}${climates.length ? hmBtn(`${hmT("heat_rooms")} · ${hmDegrees(c.hass, c.settings.target)}`, "radiator", { ...hmCall("climate.set_temperature", climates.join(), { temperature: Number((hmFahrenheit(c.hass) ? (c.settings.target * 9) / 5 + 32 : c.settings.target).toFixed(1)) }), ask: 1 }) : ""}</div>`;
  const tile = (r) =>
    `<button class="room"${r.temperature ? ` data-action="more" data-entity="${hmEsc(r.temperature)}"` : " disabled"}>${hmDot(HM_TYPE_ICONS[r.type] || "bed", hmTone(c, r.t))}<span class="g"><span class="n">${hmEsc(r.name)}</span><span class="s">${r.t === null ? hmTe("no_sensor") : `<b class="t-${hmTone(c, r.t)}">${hmEsc(hmDegrees(c.hass, r.t))}</b>`}${r.h === null ? "" : ` · ${hmFmt(c.hass, r.h, 0)} %`}</span></span><span class="rc">${hmChipsHtml(r)}</span></button>`;
  const cold = hmColdest(levels).slice(0, 5);
  const top = Math.max(c.settings.frost + 6, ...cold.map((r) => r.t));
  const pct = (t) => Math.max(2, Math.min(100, (t / top) * 100)).toFixed(0);
  const bars = cold.map((r) => `<div class="cold"><span>${hmEsc(r.name)}</span><span class="track"><i class="t-${hmTone(c, r.t)}" style="width:${pct(r.t)}%"></i><u style="left:${pct(c.settings.frost)}%"></u></span><b>${hmEsc(hmDegrees(c.hass, r.t))}</b></div>`).join("");
  const damp = all.filter((r) => r.h !== null).sort((x, y) => y.h - x.h);
  return `${b("acts", acts)}<div class="split"><div class="col">${hmShown(levels).map((l, n) => b(`lvl${n}`, hmCard(l.name || hmT("tab_rooms"), "", `<div class="roomg">${l.rooms.map(tile).join("")}</div>`))).join("")}</div><div class="col">${b("cold", cold.length ? hmCard(hmT("coldest_rooms"), hmTe("alert_under", { t: hmDegrees(c.hass, c.settings.frost) }), `<div class="colds">${bars}</div>`) : "")}${b("damp", damp.length ? hmCard(hmT("humidity"), "", hmRows(damp.slice(0, 6).map((r) => hmRow("humidity", r.h > c.settings.humidity ? "warn" : "info", r.name, "", `<b>${hmFmt(c.hass, r.h, 0)} %</b>`)))) : "")}</div></div>`;
};

// ── Events ──
export const hmEvents = (c, b) => {
  const levels = hmRooms(c);
  const { inv, hass } = c;
  const F = (v) => (hmFahrenheit(hass) ? (v * 9) / 5 + 32 : v);
  const ids = levels.flatMap((l) => l.rooms).map((r) => r.temperature).filter(Boolean);
  const inside = hmLows(hass, c.stats, ids);
  const out = inv.roles.outside ? hmLows(hass, c.stats, [inv.roles.outside]) : [];
  const colors = { visit: "var(--hm-info)", power_cut: "var(--hm-warn)", internet_lost: "var(--hm-muted)" };
  const marks = inv.events.filter((e) => colors[e.kind]).slice(-12).map((e) => [Date.parse(e.at), colors[e.kind], HM_EVENT[e.kind][1]]);
  const from = Math.min(...[inside[0]?.[0], out[0]?.[0]].filter(Boolean), c.now);
  const legend = `<span class="legend"><span><i style="background:var(--hm-warn)"></i>${hmTe("coldest_room")}</span>${out.length ? `<span><i style="background:var(--hm-cold)"></i>${hmTe("outside")}</span>` : ""}</span>`;
  const curve = hmCurve(hass, [[inside.map(([t, v]) => [t, F(v)]), "var(--hm-warn)"], [out.map(([t, v]) => [t, F(v)]), "var(--hm-cold)"]], hmDay(hass, from, { day: "numeric", month: "short" }), hmT("today"), { marks, zero: !hmFahrenheit(hass), w: 1100 });
  const title = inv.mode === "occupied" || c.days > 60 ? hmT("last_days", { n: Math.min(60, c.days) }) : hmT("since_last");
  const since = c.now - c.days * 864e5;
  const sum = (kind) => {
    const list = inv.events.filter((e) => e.kind === kind && Date.parse(e.at) >= since);
    const min = list.reduce((a, e) => a + (e.minutes || 0), 0);
    return `${list.length}${min ? ` · ${hmMinutes(min)}` : ""}`;
  };
  const low = out.length ? Math.min(...out.map((p) => p[1])) : null;
  const figs = hmFigs([hmFig(hmT("power_cuts"), sum("power_cut")), hmFig(hmT("internet_cuts"), sum("internet_lost")), low === null ? "" : hmFig(hmT("coldest_outside"), hmDegrees(hass, low)), hmUsedFig(c, inv.roles.energy, "energy_used")]);
  const groups = ["all", "visits", "outages", "weather", "devices"];
  const list = [...inv.events].reverse().filter((e) => c.filter === "all" || HM_EVENT[e.kind]?.[0] === c.filter);
  const text = (e) => (e.kind === "visit" && e.name ? hmTe("ev_visit_name", e) : e.kind === "frost" ? hmFrost(hass, "ev_frost", e) : hmTe(`ev_${e.kind}`, { ...e, step: e.step ? hmT(`step_${e.step}`) : "" }));
  const lasting = ["power_cut", "internet_lost", "visit", "frost"];
  const rows = list.slice(0, 60).map((e) => {
    const [, icon, tone] = HM_EVENT[e.kind] || ["", "alert", "idle"];
    const long = e.minutes ? hmMinutes(e.minutes) : lasting.includes(e.kind) ? hmT("ongoing") : "";
    return `<div class="row">${hmDot(icon, tone, 32)}<div class="g"><div class="n">${text(e)}</div><div class="s">${hmEsc([hmWhenOf(c, e.at), long].filter(Boolean).join(" · "))}</div></div></div>`;
  });
  return `${b("curve", hmCard(title, curve ? legend : "", curve || hmEmpty("history_none")))}${b("evfigs", figs)}${b("list", hmCard(hmT("tab_events"), "", `<div class="acts first">${groups.map((g) => hmBtn(hmT(`f_${g}`), "", { action: "filter", value: g }, { on: c.filter === g })).join("")}</div>${rows.length ? hmRows(rows) : hmEmpty("no_events")}`))}`;
};

// ── Visits ──
const hmFirstDay = (hass) => {
  const day = { monday: 1, sunday: 0, saturday: 6 }[hass.locale?.first_weekday];
  if (day !== undefined) return day;
  try {
    const locale = hmIntl(Intl.Locale, hmLang(hass));
    return ((locale.getWeekInfo?.() ?? locale.weekInfo)?.firstDay ?? 1) % 7;
  } catch (_e) {
    return 1;
  }
};
export const hmVisits = (c, b) => {
  const { inv, hass } = c;
  const { start, days } = hmMonth(inv, c.now, c.month, hmFirstDay(hass));
  const heads = days.slice(0, 7).map((d) => `<span class="wd">${hmEsc(hmDay(hass, d.t + 432e5, { weekday: "short" }))}</span>`);
  const cells = days.map((d) => `<span class="d${d.out ? " out" : ""}${d.today ? " today" : ""}${d.stay ? " st" : ""}">${new Date(d.t).getDate()}${d.visit ? "<i></i>" : ""}</span>`);
  const month = `<div class="mh">${hmBtn(hmT("previous"), "left", { action: "month", by: -1 }, { wide: false })}<b>${hmEsc(hmCap(hmDay(hass, start + 864e5 * 14, { month: "long", year: "numeric" })))}</b>${hmBtn(hmT("next"), "right", { action: "month", by: 1 }, { wide: false })}</div><div class="month">${heads.join("")}${cells.join("")}</div><div class="legend"><span><i style="background:color-mix(in srgb, var(--hm-info) 40%, var(--hm-card))"></i>${hmTe("stay")}</span><span><i style="background:var(--hm-warn)"></i>${hmTe("visit")}</span></div>`;
  const add = `<div class="acts first">${hmAdd("stay")}${hmAdd("visit")}</div>`;
  const coming = inv.stays.map((s) => {
    const end = s.calendar ? `<span class="muted">${hmTe("from_calendar")}</span>` : `${hmBtn(hmT("change"), "calendar", { action: "form", kind: s.kind, id: s.id }, { wide: false })}${hmBtn(hmT("delete"), "delete", { action: "remove", id: s.id, ask: 1 }, { wide: false })}`;
    return `<div class="row">${hmDot(s.kind === "stay" ? "arrival" : "broom", s.kind === "stay" ? "info" : "warn", 32)}<div class="g"><div class="n">${hmEsc(s.name || hmT(s.kind))}</div><div class="s">${hmEsc(hmWhenOf(c, s.start))} – ${hmEsc(new Date(s.start).toDateString() === new Date(s.end).toDateString() ? hmTime(hass, s.end) : hmWhenOf(c, s.end))}</div></div>${end}</div>`;
  });
  const who = inv.roles.access.map((id) => `<div class="row">${hmDot("key", hmIsOn(hass, id) ? "good" : "idle", 32)}<div class="g"><div class="n">${hmEsc(hmNameOf(c, id))}</div></div>${hmSwitch(hmIsOn(hass, id), hmNameOf(c, id), hmCall("homeassistant.toggle", id))}</div>`);
  const past = [
    ...hmPast(inv, c.now).map(([a, z]) => [a, "heart", "good", hmT("stay"), z]),
    ...inv.events.filter((e) => e.kind === "visit").map((e) => [Date.parse(e.at), "account", "info", e.name || hmT("visit"), null, e.minutes]),
  ].sort((x, y) => y[0] - x[0]);
  const pastRows = past.slice(0, 8).map(([t, icon, tone, name, end, min]) => hmRow(icon, tone, name, "", `<span class="muted">${hmEsc(hmWhenOf(c, t))}${end ? ` – ${hmEsc(hmDay(hass, end, { day: "numeric", month: "short" }))}` : min ? ` · ${hmMinutes(min)}` : ""}</span>`));
  return `<div class="split"><div class="col">${b("month", hmCard("", "", month))}${b("add", hmFormAt(c, "visits") ? hmCard(hmT(c.form.stay ? "change" : `add_${c.form.kind}`), "", hmForm(c)) : add)}</div><div class="col">${b("coming", hmCard(hmT("coming_up"), "", coming.length ? hmRows(coming) : hmEmpty("nothing_planned")))}${b("who", hmCard(hmT("who_can"), "", who.length ? hmRows(who) : hmEmpty("who_none")))}${b("past", pastRows.length ? hmCard(hmT("past_visits"), "", hmRows(pastRows)) : "")}</div></div>`;
};

// ── Settings ──
const HM_THUMBS = new Map();
/** The looks: drawn once by day and once by night, and again in another language. */
const hmThumb = (look, night) => {
  const label = hmTe(`look_${look}`);
  const key = `${look}|${night}|${label}`;
  if (!HM_THUMBS.has(key)) HM_THUMBS.set(key, hmLookSvg(look, night, label));
  return HM_THUMBS.get(key);
};
const hmLookSvg = (look, night, label) =>
  hmHouseSvg({ floors: HM_LOOK_ROOMS.map((l) => ({ rooms: l.map((type) => ({ type, on: true })) })), night, style: look, w: 800, x0: 110, x1: 690, u: `hmt${look}`, label }).svg.replace('class="cut"', 'class="cut" preserveAspectRatio="xMidYMid slice"');
/** A room in the settings: its picture, its name, the drawing to change, then its place among those it can have (`place`: where it is now, one of
 *  HM_PLACES; `autos`: hmAutos(c)), its order (the handle, the arrows) and the eye; with no place, a room left out, to show again. */
const hmRoomRow = (c, x, before, after, place, autos) => {
  const [id, name, kind] = [hmEsc(x.id), hmEsc(x.name), hmTe(`il_${x.type}`)];
  const tool = (action, text, icon, more = "") => `<button class="btn round" data-action="${action}" data-id="${id}" title="${hmTe(text, { name: x.name })}" aria-label="${hmTe(text, { name: x.name })}"${more}>${hmIcon(icon, 18)}</button>`;
  const choices = place ? hmChoices(hmKnown(c, x), hmWhere(c, x.id, autos)) : [];
  const texts = { inside: "il_inside", basement: "il_basement", outside: "il_out" };
  const places = choices.map((to) => `<button data-action="place" data-id="${id}" data-value="${to}" aria-pressed="${to === place}">${hmTe(texts[to])}</button>`).join("");
  const where = choices.length > 1 ? `<div class="ilw" role="group" aria-label="${hmTe("il_place", { name: x.name })}">${places}</div>` : "";
  const tools = place
    ? `${where}<span class="ila">${tool("move-left", "il_left", "chevronUp", before ? "" : " disabled")}${tool("move-right", "il_right", "chevronDown", after ? "" : " disabled")}</span>${tool("hide", "il_shown", "eyeOff")}`
    : `<button class="btn" data-action="hide" data-id="${id}" aria-label="${hmTe("il_show")} · ${name}">${hmIcon("eye", 17)}${hmTe("il_show")}</button>`;
  return (
    `<div class="ilr${place ? "" : " off"}" data-room="${id}">${place ? `<span class="rgrip" aria-hidden="true">${hmIcon("grip", 20)}</span>` : ""}${hmRoomPicture(x.type, c.night)}<div class="g"><div class="n">${name}</div><button class="lnk" data-action="pick" data-id="${id}" aria-haspopup="dialog" aria-label="${hmTe("il_pick", { name: x.name })} · ${kind}">${kind} · ${hmEsc(hmT("il_change").toLocaleLowerCase(c.hass.language))}</button>${hmHow(c, x) === "unknown" ? `<span class="how">${hmTe("il_unknown")}</span>` : ""}${x.temperature ? "" : `<div class="s">${hmTe("no_sensor")}</div>`}</div>` +
    `<div class="ildo">${tools}</div></div>`
  );
};
export const hmSettings = (c, b) => {
  const { settings: s, inv, hass } = c;
  if (!c.admin) return b("admin", hmCard("", "", hmEmpty("set_admin_only")));
  const r = inv.roles;
  const row = (label, end, sub = "") => `<div class="row set"><div class="g"><div class="n">${label}</div>${sub ? `<div class="s">${sub}</div>` : ""}</div>${end}</div>`;
  const named = (id) => hmEsc(hmNameOf(c, id)); // which entity it acts on
  const flag = (key) => hmSwitch(s[key], hmT(`set_${key}`), { action: "flag", key });
  const step = (key, value, unit) => hmStepper(value, { action: "step", key, unit }, hmT("less"), hmT("more"));
  const deg = (key, unit) => step(key, hmDegrees(hass, s[key]), unit);
  const looks = `<div class="looks" role="radiogroup" aria-label="${hmTe("set_look")}">${HM_LOOKS.map((k) => `<button class="look${s.style === k ? " on" : ""}" role="radio" aria-checked="${s.style === k}" data-action="look" data-value="${k}">${hmThumb(k, c.night)}<b>${hmTe(`look_${k}`)}</b></button>`).join("")}</div>`;
  // As they are drawn: by floor, from top to bottom, from left to right, then outside, and those left out
  const placed = hmPlaced(c, inv.levels);
  const autos = hmAutos(c);
  const floor = (l) => l.name || hmT(l.under ? "il_basement" : l.attic ? "il_attic" : "il_inside");
  const every = [...placed.levels.map((l) => ({ name: floor(l), place: l.under ? "basement" : "inside", rooms: l.rooms })), { name: hmT("il_out"), place: "outside", rooms: placed.outside }];
  const levels = [...every.map((l) => ({ ...l, rooms: l.rooms.filter((x) => !x.hidden) })), { name: hmT("il_left_out"), rooms: every.flatMap((l) => l.rooms).filter((x) => x.hidden) }].filter((l) => l.rooms.length);
  const rooms = levels.map((l) => `<h3 class="sub">${hmEsc(l.name)}</h3><div class="ilg">${l.rooms.map((x, n) => hmRoomRow(c, x, n > 0, n < l.rooms.length - 1, l.place, autos)).join("")}</div>`).join("");
  const picked = s.room_order?.length || Object.values(s.rooms || {}).some((x) => x.type || x.basement !== undefined) ? hmBtn(hmT("il_reset_all"), "restore", { action: "unpick", id: "" }) : "";
  const away = [
    row(hmTe("set_auto_heat"), flag("auto_heat")),
    row(hmTe("set_keep"), deg("keep", 0.5)),
    row(hmTe("set_frost"), deg("frost", 0.5)),
    row(hmTe("set_humidity"), step("humidity", `${hmFmt(hass, s.humidity, 0)} %`, 5)),
    r.water_main ? row(hmTe("set_auto_water"), flag("auto_water"), named(r.water_main)) : "",
    r.water_main ? row(hmTe("set_water_delay"), step("water_delay", hmMinutes(s.water_delay), 10)) : "",
    r.alarm ? row(hmTe("set_auto_alarm"), flag("auto_alarm"), named(r.alarm)) : "",
  ];
  const before = [
    row(hmTe("set_target"), deg("target", 0.5)),
    r.hot_water ? row(hmTe("set_auto_hot_water"), flag("auto_hot_water"), named(r.hot_water)) : "",
    r.hot_water ? row(hmTe("set_hot_before"), step("hot_water_before", hmMinutes(s.hot_water_before * 60), 1)) : "",
    inv.way.length ? row(hmTe("set_auto_lights"), flag("auto_lights")) : "",
  ];
  const phones = (inv.phones || []).map((p) => hmBtn(p.replace("mobile_app_", "").replaceAll("_", " "), "bell", { action: "phone", value: p }, { on: s.notify.includes(p) }));
  const panel = [
    row(hmTe("set_notify"), "", phones.length ? `<span class="acts">${phones.join("")}</span>` : hmTe("set_no_phone")),
    row(hmTe("set_picture"), `<span class="acts">${["auto", "day", "night"].map((t) => hmBtn(hmT(`theme_${t}`), "", { action: "theme", value: t }, { on: s.illustration_theme === t })).join("")}</span>`),
    r.cameras.length ? row(hmTe("set_names"), `<span class="acts">${["on", "auto", "off"].map((v) => hmBtn(hmT(`names_${v}`), "", { action: "names", value: v }, { on: (s.camera_names || "on") === v })).join("")}</span>`) : "",
    r.cameras.length ? row(hmTe("set_recordings_admin_only"), flag("recordings_admin_only"), hmTe("recordings_admin_text")) : "",
    row(hmTe("set_badge"), flag("badge")),
    row(hmTe("set_admin"), flag("admin_only")),
  ];
  // The recordings of each camera: the folder they are in, unless they are found by themselves (Tapo Cameras)
  // A folder set for the native camera of a Frigate one is still its own
  const native = r.camera_native || {};
  const tapo = (id) => hass.entities?.[id]?.platform === "tapo_cameras";
  const folders = r.cameras
    .map((id) => (s.recordings?.[native[id]] && !s.recordings[id] ? native[id] : id))
    .filter((id) => s.recordings?.[id] || !(tapo(id) || tapo(native[id])))
    .map((id) => `<label class="field">${hmTe("rec_folder")} · ${hmEsc(hmNameOf(c, id))}<input type="text" data-recordings="${hmEsc(id)}" maxlength="500" placeholder="/media/…" value="${hmEsc(s.recordings?.[id] || "")}"></label>`)
    .join("");
  // The Frigate cameras: what their Live button plays
  const frigate = r.cameras.some((id) => hmFrigate(hass, id, {}));
  const player = s.frigate_player || "auto";
  if (frigate) panel.splice(4, 0, row(`Frigate · ${hmTe("frigate_player")}`, `<span class="acts">${HM_PLAYERS.map((v) => hmBtn(hmT(`frigate_${v}`), "", { action: "frigate", value: v }, { on: player === v })).join("")}</span>`, hmTe("frigate_player_hint")));
  const stream = frigate && player === "auto" ? `<label class="field">Frigate · ${hmTe("frigate_sd")}<input type="text" data-frigate-sd="1" maxlength="100" placeholder="${HM_FRIGATE_SD}" value="${hmEsc(s.frigate_sd_stream || HM_FRIGATE_SD)}"></label><p class="muted">${hmTe("frigate_sd_hint")}</p>` : "";
  const name = `<label class="field">${hmTe("name")}<input type="text" data-setting="name" maxlength="60" value="${hmEsc(s.name)}"></label>`;
  return `${b("look", hmCard(hmT("set_house"), "", `${name}<h3 class="sub">${hmTe("set_look")}</h3>${looks}`))}<div class="split even"><div class="col">${b("srooms", hmCard(hmT("il_title"), "", `<p class="muted">${hmTe("set_rooms_text")} ${hmTe("il_help")}</p>${rooms || hmEmpty("no_rooms")}<div class="acts">${picked}${hmBtn(hmT("set_entities"), "cog", { action: "options" })}</div>`))}</div><div class="col">${b("saway", hmCard(hmT("while_away"), "", `<p class="muted">${hmTe("set_auto_text")}</p>${hmRows(away)}`))}${b("sbefore", hmCard(hmT("before_arrive"), "", hmRows(before)))}${b("spanel", hmCard(hmT("set_panel"), "", `${hmRows(panel)}${folders || stream ? `<div class="folders">${folders}${stream}</div>` : ""}`))}</div></div>`;
};
