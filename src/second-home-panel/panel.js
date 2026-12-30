// ── The panel ──
import { HM_ACCENT, HM_TABS, SECOND_HOME_VERSION, hmCamStrings, hmCelsius, hmDay, hmEsc, hmLang, hmLoadStrings, hmT, hmTe, hmValid, hmWhen } from "./core.js";
import { HM_PATHS } from "./icons.js";
import { hmFold } from "./fold.js";
import { hmBannerSvg } from "./scene.js";
import { HM_CSS } from "./styles.js";
import { hmArrival, hmEvents, hmOverview, hmPlayed, hmRoomsTab, hmSettings, hmSpare, hmVisits } from "./tabs.js";
import { hmTooTall } from "./house-fit.js";
import { hmIcon } from "./widgets.js";
import { hmDeal, hmDragRow } from "./room-drag.js";
import { HM_PLACES, hmAutos, hmCameras, hmMove, hmPlaced, hmSwitches, hmWhere } from "./model.js";
import { hmPicker, hmPickerKeep } from "./illustrations.js";
import { HM_FRIGATE_SD, hmFillAround, hmSeen } from "./camera-frigate.js";
import { hcStorage } from "./camera/entity-discovery.js";
import { hmRecAuto, hmRecConf, hmRecSources } from "./recordings-source.js";

const HM_TAB_ICONS = Object.fromEntries(HM_TABS.map((t) => [t, HM_PATHS[t === "settings" ? "cog" : t]]));
const HM_DRAW = { overview: hmOverview, arrival: hmArrival, rooms: hmRoomsTab, events: hmEvents, visits: hmVisits, settings: hmSettings };
const HM_MINUTE = 60000;
const HM_FETCH_MS = 15 * HM_MINUTE;
const HM_CAMERA_MS = 10000;
const HM_NAMES_MS = 5000; // the names over the cameras, once nobody touches them

export class SecondHome extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._tab = "overview";
    this._inv = null;
    this._stats = {};
    this._forecast = [];
    this._form = null; // the stay or the visit being written
    this._filter = "all";
    this._month = 0;
    this._camera = "";
    this._first = ""; // the camera shown first
    this._armed = "";
    this._toast = "";
    this._blocks = new Map(); // block -> what it holds, so that only what changed is drawn again
    this._fetched = 0;
    // Back on the page: what was not asked meanwhile is
    this._seen = () => {
      if (document.hidden) return;
      if (Date.now() - this._fetched >= HM_FETCH_MS) this._fetch();
      this._render();
      this._look(true);
    };
    // A camera scrolled back on screen: its picture is not left old until the next round
    this._scrolled = () => {
      this._scroll ??= setTimeout(() => {
        this._scroll = null;
        this._look(true);
      }, 200);
    };
    this.shadowRoot.addEventListener("click", (ev) => this._onClick(ev));
    this.shadowRoot.addEventListener("pointerdown", (ev) => this._roomDrag(ev));
    this.shadowRoot.addEventListener("change", (ev) => this._onChange(ev));
    this.addEventListener?.("hass-more-info", (ev) => ev.detail?.entityId?.startsWith("camera.") && this._behindDialog(true));
    this.shadowRoot.addEventListener("pointerdown", () => this._behindDialog(false));
    this._dialogClosed = (ev) => ev.detail?.dialog === "ha-more-info-dialog" && this._behindDialog(false);
    for (const type of ["pointerdown", "pointermove", "keydown", "focusin"]) this.shadowRoot.addEventListener(type, (ev) => this._names(ev));
  }

  set hass(hass) {
    const first = !this._hass;
    const lang = first ? "" : hmLang(this._hass);
    const back = this._hass?.connected === false && hass.connected;
    this._hass = hass;
    if (this._wall) this._wall.hass = hass;
    if (back) this._fetch();
    this.classList?.toggle("dark", !!hass.themes?.darkMode);
    if (first) this._start();
    else if (lang !== hmLang(hass)) hmLoadStrings(hass).then(() => this._render(true));
    else if (this._inv) {
      const revision = hass.states[this._inv.sensor]?.attributes?.revision;
      if (revision !== this._revision) {
        this._revision = revision;
        this._inventory().then((ok) => ok && this._render());
      }
      if (this._signature() !== this._sig) this._render();
    }
    const menu = this.shadowRoot.querySelector("ha-menu-button");
    if (menu) menu.hass = hass;
  }
  get hass() {
    return this._hass;
  }
  set narrow(v) {
    this._narrow = v;
    const menu = this.shadowRoot.querySelector("ha-menu-button");
    if (menu) menu.narrow = v;
  }
  set route(r) {
    const tab = String(r?.path || "").replace(/^\//, "").split("/")[0];
    if (!HM_TABS.includes(tab) || tab === this._tab) return;
    this._tab = tab;
    if (this._inv) this._render();
  }
  set panel(p) {
    this._panel = p;
  }
  connectedCallback() {
    // Home Assistant paints the custom panel's wrapper with the page color: transparent, so that the background a
    // theme sets (ha-panel-background) shows behind the panel
    const wrapper = this.parentElement;
    if (wrapper?.localName === "ha-panel-custom") wrapper.style.backgroundColor = "transparent";
    this._timer = setInterval(() => this._fetch(), HM_FETCH_MS);
    document.addEventListener("visibilitychange", this._seen);
    globalThis.addEventListener?.("dialog-closed", this._dialogClosed);
    document.addEventListener("scroll", this._scrolled, { capture: true, passive: true });
    this._minute = setInterval(() => document.hidden || this._render(), HM_MINUTE);
    this._cameras = setInterval(() => this._look(), HM_CAMERA_MS);
    // The house goes by the height of the window
    this._onHeight ??= () => this._inv && this._fitHouse();
    globalThis.addEventListener?.("resize", this._onHeight);
    if (this._inv) this._render(true);
  }
  disconnectedCallback() {
    globalThis.removeEventListener?.("resize", this._onHeight);
    this._dragging = false;
    clearTimeout(this._namesTimer);
    this._namesTimer = null;
    document.removeEventListener("visibilitychange", this._seen);
    globalThis.removeEventListener?.("dialog-closed", this._dialogClosed);
    this._behindDialog(false);
    document.removeEventListener("scroll", this._scrolled, { capture: true });
    clearTimeout(this._scroll);
    this._scroll = null;
    for (const timer of [this._timer, this._minute, this._cameras]) clearInterval(timer);
    clearTimeout(this._armTimer);
    this._fold?.detach();
    this._fold = null;
  }

  async _start() {
    await hmLoadStrings(this._hass);
    if (await this._inventory()) {
      this._render(true);
      await this._fetch();
    }
  }
  async _inventory() {
    try {
      const { states } = this._hass; // as asked: a change on the way is asked again
      this._inv = await this._hass.callWS({ type: "second_home/inventory" });
      this._revision = states[this._inv.sensor]?.attributes?.revision;
      return true;
    } catch (_e) {
      if (!this._inv) this.shadowRoot.innerHTML = `<style>${HM_CSS}</style><main><div class="card empty">${hmTe("failed")}</div></main>`;
      return false;
    }
  }

  // ── What the states do not hold: the lows and the meters since the house was left, the forecast ──
  /** The answer, null without one: what was known is kept (no recorder, no forecast: the card is left out). */
  async _ask(message) {
    try {
      return (await this._hass.callWS(message)) ?? null;
    } catch (_e) {
      return null;
    }
  }
  /** The days the history covers: since the house was left, a month while it is occupied. */
  _days() {
    const since = Math.ceil((Date.now() - Date.parse(this._inv.since)) / 864e5);
    return this._inv.mode === "occupied" ? 30 : Math.min(60, Math.max(3, since));
  }
  async _fetch() {
    // Home Assistant closes the connection of a page left in the background
    if (!this._inv || !this._hass || document.hidden) return;
    this._fetched = Date.now();
    const { roles, levels } = this._inv;
    const days = this._days();
    const start_time = new Date(new Date().setHours(0, 0, 0, 0) - (days - 1) * 864e5).toISOString();
    const stats = (ids, type) => {
      const statistic_ids = ids.filter((id) => id?.startsWith("sensor."));
      return statistic_ids.length ? this._ask({ type: "recorder/statistics_during_period", start_time, statistic_ids, period: "day", types: [type] }) : {};
    };
    const weather = this._hass.states[roles.weather];
    const daily = hmValid(weather) && (weather.attributes.supported_features & 1) === 1;
    const [lows, used, forecast] = await Promise.all([
      stats([...levels.flatMap((l) => l.rooms.map((r) => r.temperature)), roles.outside], "min"),
      stats([roles.energy, roles.water], "change"),
      daily ? this._ask({ type: "call_service", domain: "weather", service: "get_forecasts", service_data: { type: "daily" }, target: { entity_id: roles.weather }, return_response: true }) : null,
    ]);
    this._stats = { ...(lows && used ? {} : this._stats), ...lows, ...used };
    this._forecast = forecast?.response?.[roles.weather]?.forecast || this._forecast;
    this._render();
  }
  /** The names over the cameras (juju35/ha-camera#149): `auto`, they fade out until the cameras are touched again. `ev`:
   *  what the user did; none: the panel was drawn. */
  _names(ev) {
    const mode = this._inv?.settings.camera_names;
    this.toggleAttribute?.("no-names", mode === "off");
    if (mode !== "auto") {
      clearTimeout(this._namesTimer);
      this._namesTimer = null;
      this.removeAttribute?.("names-out");
      return;
    }
    if (ev ? !ev.composedPath().some((n) => n.classList?.contains?.("cams")) : this._namesTimer) return;
    this.removeAttribute?.("names-out");
    clearTimeout(this._namesTimer);
    this._namesTimer = setTimeout(() => this.setAttribute?.("names-out", ""), HM_NAMES_MS);
  }
  /** The pictures of the cameras, taken again while they are looked at: not the ones scrolled out of the screen, nor one
   *  still on its way (a slow link to the house), which another request would only delay (juju35/ha-security-panel#33).
   *  `late`: only the ones that missed a round. */
  _look(late = false) {
    if (document.hidden || this._tab !== "overview") return;
    for (const img of this.shadowRoot.querySelectorAll?.("img[data-cam]") || []) {
      const src = img.dataset.cam;
      const now = Date.now();
      img.at ??= now; // drawn since the last round
      if (late && now - img.at < HM_CAMERA_MS) continue;
      const { top, bottom } = img.getBoundingClientRect();
      if (!img.complete || bottom <= 0 || top >= innerHeight) continue;
      img.at = now;
      if (src.startsWith("/api/")) img.src = `${src}${src.includes("?") ? "&" : "?"}_=${now}`;
    }
  }

  // ── The large camera, live (camera/wall.js, as on ha-camera) ──
  /** Its player, in its place on the page: it stays there while the rest is drawn again. In its light stream on the card,
   *  for a slow link to the house, and in HD on the whole screen. */
  _liveWall(c) {
    const place = this.shadowRoot.querySelector("[data-live]");
    const cams = place ? hmPlayed(hmCameras(c)) : [];
    this._first = cams[0]?.id || "";
    if (!place) {
      this._wall?.remove();
      return;
    }
    const wall = (this._wall ??= document.createElement("hm-camera-wall"));
    const { roles, settings } = this._inv;
    const entry = (id) => ({ camera: id, controls_from: roles.camera_native?.[id], motion: roles.camera_motion?.[id] });
    const config = {
      cameras: cams.flatMap((cam) => [cam.id, cam.second].filter(Boolean).map(entry)),
      columns: cams.length,
      quality: "sd",
      overlay_timeout: settings.camera_names === "auto" ? HM_NAMES_MS / 1000 : 0,
      frigate: { player: settings.frigate_player || "auto", sd_stream: settings.frigate_sd_stream || HM_FRIGATE_SD },
    };
    wall.toggleAttribute("no-names", settings.camera_names === "off");
    wall.strings = hmCamStrings();
    wall.hass = this._hass;
    const sig = JSON.stringify(config);
    if (sig !== this._wallSig) {
      this._wallSig = sig;
      wall.setConfig(config);
    }
    if (wall.parentNode !== place) place.replaceChildren(wall);
  }

  /** The still pictures of the small cameras, put back in their places when these are drawn again: one goes on showing
   *  while its next one comes, and a new address of it (its token changes every few minutes) draws nothing else. */
  _pictures() {
    const places = [...(this.shadowRoot.querySelectorAll?.("[data-pic]") || [])];
    const kept = this._pics;
    this._pics = new Map();
    for (const place of places) {
      const id = place.dataset.pic;
      const src = this._hass.states[id]?.attributes?.entity_picture;
      if (!src) continue;
      const img = kept?.get(id) || Object.assign(document.createElement("img"), { alt: "" });
      this._pics.set(id, img);
      if (img.dataset.cam !== src) {
        img.dataset.cam = src;
        img.src = src;
      }
      if (img.parentNode !== place) place.replaceChildren(img);
    }
  }
  /** Home Assistant's dialog of a camera plays it: the one behind it stops, for a slow link to the house, until the
   *  dialog is closed (or the panel is touched again). */
  _behindDialog(on) {
    if (!this._wall || this._wall.held === on) return;
    this._wall.held = on;
  }

  // ── Drawing ──
  _night() {
    const t = this._inv.settings.illustration_theme;
    return t === "night" || (t !== "day" && !!this._hass.themes?.darkMode);
  }
  // ── The recordings of the cameras (juju35/ha-camera#151) ──
  /** Where they are: the folders of the settings, else the storage of Tapo Cameras or Reolink. */
  _recSources() {
    const hass = this._hass;
    if (this._inv.settings.recordings_admin_only && !hass.user?.is_admin) return [];
    const set = this._inv.settings.recordings || {};
    // A Frigate camera has the recordings of the camera it reads, which is not in the list
    const own = (id) => (id ? hmRecConf(set[id]) || hmRecAuto(hass, id) : null);
    const native = this._inv.roles.camera_native || {};
    const cams = this._inv.roles.cameras.map((id) => ({ key: id, name: hass.states[id]?.attributes?.friendly_name || id, recordings: own(id) || own(native[id]), storage: hcStorage(hass, {}, id) || (native[id] ? hcStorage(hass, {}, native[id]) : null) }));
    return hmRecSources(hass, cams, () => this._render());
  }
  /** Their card, under the security: a line, unfolded into the timeline (hm-recordings), or every camera at the same moment (hm-recordings-all). It is kept from one drawing to
      the next, so that a recording goes on playing; nothing is asked before it is unfolded. */
  _recordings() {
    const place = this.shadowRoot.querySelector("[data-recs]");
    if (!place) return;
    if (!this._recBox) {
      this._recBox = document.createElement("div");
      this._recBox.innerHTML = '<button class="rech"></button>';
      this._recBox.firstElementChild.addEventListener("click", () => {
        this._recOpen = !this._recOpen;
        this._recordings();
      });
    }
    if (this._recBox.parentNode !== place) place.replaceChildren(this._recBox);
    const head = this._recBox.querySelector(".rech");
    const html = `<b>${hmTe("rec_title")}</b><span class="chev${this._recOpen ? " open" : ""}">${hmIcon("right", 20)}</span>`;
    if (this._recHead !== html) head.innerHTML = this._recHead = html;
    head.setAttribute("aria-expanded", String(!!this._recOpen));
    if (!this._recOpen) {
      this._rec?.remove();
      this._recAll?.remove();
      this._rec = this._recAll = null;
      return;
    }
    if (!this._rec) {
      this._rec = document.createElement("hm-recordings");
      // Live: the camera large, where it plays
      this._rec.addEventListener("hm-recordings-live", (ev) => {
        this._act({ action: "camera", entity: ev.detail.key });
        this.shadowRoot.querySelector(".cams")?.scrollIntoView?.({ block: "nearest", behavior: "smooth" });
      });
      this._rec.addEventListener("hm-recordings-all", () => this._showRecordings(true));
      this._recAll = document.createElement("hm-recordings-all");
      this._recAll.addEventListener("hm-recordings-camera", (ev) => {
        this._showRecordings(false);
        this._rec.open(ev.detail);
      });
    }
    const sources = this._recSources();
    const [shown, other] = this._allRec && sources.length > 1 ? [this._recAll, this._rec] : [this._rec, this._recAll];
    other.remove();
    if (shown.parentNode !== this._recBox) this._recBox.appendChild(shown);
    shown.setup({ sources, lang: hmLang(this._hass), t: hmT });
    shown.hass = this._hass;
  }
  _showRecordings(all) {
    this._allRec = all;
    this._recordings();
  }
  _context() {
    const { roles, levels, settings } = this._inv;
    const hass = this._hass;
    const now = Date.now();
    const weather = hass.states[roles.weather]?.attributes?.temperature;
    let lowest = null;
    for (const r of levels.flatMap((l) => l.rooms))
      for (const row of this._stats[r.temperature] || []) {
        const t = hass.states[r.temperature]?.attributes?.unit_of_measurement === "°F" ? ((row.min - 32) * 5) / 9 : row.min;
        if (typeof t === "number" && Date.parse(this._inv.since) <= new Date(row.start).getTime() + 864e5 && (!lowest || t < lowest.t)) lowest = { t, name: r.name };
      }
    return {
      hass,
      inv: this._inv,
      settings,
      tasks: hass.states[this._inv.sensor]?.attributes?.tasks || [],
      night: this._night(),
      admin: !!hass.user?.is_admin,
      outside: (roles.outside && hmCelsius(hass, roles.outside)) ?? (typeof weather === "number" && hass.config?.unit_system?.temperature !== "°F" ? weather : null) ?? null,
      lowest: this._inv.mode === "occupied" ? null : lowest,
      stats: this._stats,
      forecast: this._forecast,
      days: this._days(),
      form: this._form,
      short: this._short,
      filter: this._filter,
      recordings: this._tab === "overview" && this._recSources().length > 0,
      month: this._month,
      // Looked at closely, the large camera stays, whatever moves elsewhere
      camera: this._camera || (this._wall?.busy && this._first) || "",
      now,
    };
  }
  /** The states the panel shows: it is drawn again only when one of them changes. */
  _signature() {
    const h = this._hass;
    if (this._idsFor !== this._inv || this._idsOf !== h.entities) {
      const ids = new Set(["sun.sun", this._inv.sensor]);
      const add = (v) => (typeof v === "string" ? ids.add(v) : v && typeof v === "object" && Object.values(v).forEach(add));
      for (const part of [this._inv.roles, this._inv.main, this._inv.people, this._inv.levels]) add(part);
      for (const id of hmSwitches(h, this._inv.roles.cameras)) ids.add(id);
      this._ids = [...ids].filter((id) => id?.includes(".") && h.states[id]);
      this._idsFor = this._inv;
      this._idsOf = h.entities;
    }
    return `${h.themes?.darkMode}|${this._ids.map((id) => h.states[id]?.last_updated ?? h.states[id]?.state).join()}`;
  }
  _render(full = false) {
    // A room being dragged (settings): drawn once it is put down
    if (!this._inv || !this._hass || this._dragging) return;
    // A field being filled is not drawn again under the user's fingers
    const field = this.shadowRoot.activeElement;
    if (!full && ["input", "select"].includes(field?.localName)) return;
    this._sig = this._signature();
    const c = this._context();
    const tab = this._tab;
    const { mode, stay, since } = c.inv;
    const blocks = new Map();
    const b = (id, html) => {
      blocks.set(id, html);
      return `<div class="b" data-b="${id}"></div>`;
    };
    const alerts = c.tasks.filter((t) => t.level === "alert").length;
    const n = c.tasks.length;
    const tone = alerts ? "bad" : n ? "warn" : "good";
    b("status", `<span class="pill t-${tone}" style="--c:var(--hm-${tone})">${alerts ? hmTe("alerts_n", { n: alerts }) : n ? hmTe("to_check_n", { n }) : hmTe("all_good")}</span>`);
    const alarm = c.hass.states[c.inv.roles.alarm]?.state;
    const says = mode === "arriving" && stay ? hmT("ready_for", { day: hmWhen(c.hass, stay.start, c.now) }) : hmT(mode === "occupied" ? "here_since" : "empty_since", { day: hmDay(c.hass, since, { day: "numeric", month: "long" }) });
    b("sub", `<span>${hmEsc([says, alarm?.startsWith("armed") ? hmT("armed") : ""].filter(Boolean).join(" · "))}</span>`);
    b("scene", hmBannerSvg(c.settings.style, mode, c.night));
    const body = HM_DRAW[tab](c, b);
    const soon = stay && mode !== "occupied" && Date.parse(stay.start) - c.now < 7 * 864e5 ? hmDay(c.hass, stay.start, { weekday: "short" }) : "";
    const counts = { overview: n || "", arrival: soon };
    const nav = HM_TABS.map((t) => `<button class="tab${t === tab ? " active" : ""}" role="tab" aria-selected="${t === tab}" data-tab="${t}">${hmTe(`tab_${t}`)}${counts[t] ? `<span class="cnt${t === "arrival" ? " t-info" : ""}">${hmEsc(counts[t])}</span>` : ""}</button>`).join("");
    const layout = `<style>${HM_CSS}</style><div class="banner${c.night ? " night" : ""}"><svg class="hills" viewBox="0 0 1200 90" preserveAspectRatio="none" aria-hidden="true"><path d="M0 66Q240 50 504 60T900 54T1200 58V90H0Z" fill="var(--hm-hill)"/><path d="M0 76Q360 64 720 71T1200 68V90H0Z" fill="var(--hm-hill2)"/><rect y="82" width="1200" height="8" fill="var(--hm-ground)"/></svg><div class="b" data-b="scene"></div>
      <div class="htext"><ha-menu-button></ha-menu-button><span class="hicon t-${tone}" style="--c:var(--hm-${tone})">${hmIcon("homeGroup", 26)}</span><div class="tt"><div class="trow"><span class="n">${hmEsc(c.settings.name)}</span><div class="b" data-b="status"></div></div><div class="sub b" data-b="sub"></div></div></div>
      <div class="hbtns"><button class="hbtn" data-action="refresh" aria-label="${hmTe("refresh")}" title="${hmTe("refresh")}">${hmIcon("refresh")}</button></div></div>
      <nav class="tabs" role="tablist">${nav}</nav><main><div class="stack">${body}</div>${this._toast ? `<div class="toast" role="alert">${hmTe(this._toast)}</div>` : ""}</main>`;
    // The folded bar copies the status pill: drawn again with it
    const stale = !!this.hasAttribute?.("pf-folded") && this._blocks.get("status") !== blocks.get("status");
    const top = globalThis.scrollY;
    if (full || stale || layout !== this._layout) this._drawAll(layout, blocks, tone);
    else for (const [id, html] of blocks) if (this._blocks.get(id) !== html) this._fill(id, html);
    this._blocks = blocks;
    this._arm();
    this._liveWall(c);
    this._pictures();
    this._names();
    this._recordings();
    // Drawn whole again, Safari goes back to the top of the page
    if (globalThis.scrollY !== top) scrollTo(0, top);
    this._fitHouse();
  }
  /** The building without its neighbours' floors when the whole of it does not fit on the screen: drawn again then. */
  _fitHouse() {
    const house = this._tab === "overview" && this.shadowRoot.querySelector('[data-b="house"] .house:not(.yard)');
    if (!house) return;
    const short = hmTooTall(house, this.shadowRoot.querySelector('[data-b="house"] .house.yard'), { short: !!this._short, spare: hmSpare() });
    if (short === !!this._short) return;
    this._short = short;
    this._render();
  }
  _fill(id, html) {
    const el = this.shadowRoot.querySelector(`[data-b="${id}"]`);
    if (!el) return;
    if (this._wall && el.contains(this._wall)) hmFillAround(el, html, this._wall);
    else el.innerHTML = html;
  }
  /** Drawn again meanwhile: the keyboard goes back to the button of the room, else to the one that picks its picture. */
  _refocus(id, action) {
    const of = (name) => [...(this.shadowRoot.querySelectorAll?.(`.ilr [data-action="${name}"]:not([disabled]):not([aria-pressed=false][data-value])`) || [])].find((b) => b.dataset.id === id);
    (of(action) || of("pick"))?.focus({ preventScroll: true });
  }
  _drawAll(layout, blocks, tone) {
    const folded = !!this.hasAttribute?.("pf-folded");
    this._fold?.detach();
    this._layout = layout;
    const putBack = hmPickerKeep(this.shadowRoot);
    // Each block in its place at once: the page keeps its height, and its scroll
    const page = layout.replace(/(<div class="[^"]*\bb" data-b="([\w-]+)">)<\/div>/g, (m, open, id) => (blocks.has(id) ? `${open}${blocks.get(id)}</div>` : m));
    if (this._wall && this.shadowRoot.contains(this._wall)) hmFillAround(this.shadowRoot, page, this._wall);
    else this.shadowRoot.innerHTML = page;
    putBack(); // the window of the pictures stays open
    const menu = this.shadowRoot.querySelector("ha-menu-button");
    if (menu) {
      menu.hass = this._hass;
      menu.narrow = this._narrow;
    }
    // On a phone, the active tab may be past the edge
    const nav = this.shadowRoot.querySelector(".tabs");
    const active = nav?.querySelector(".active");
    if (active) nav.scrollLeft = active.offsetLeft - (nav.clientWidth - active.offsetWidth) / 2;
    this._fold = hmFold(this, {
      top: ".banner",
      tabs: ".tabs",
      tab: ".tab",
      key: (x) => x.dataset.tab,
      icons: HM_TAB_ICONS,
      name: ".tt .n",
      sub: ".tt .sub",
      icon: ".hicon",
      status: ".tt .pill",
      acts: ".hbtns > .hbtn",
      statusColor: () => `var(--hm-${tone})`,
      accent: "var(--hm-accent)",
      menu: () => ({ hass: this._hass, narrow: this._narrow }),
      folded,
    });
  }

  // ── Actions ──
  /** A button that asks once more shows it until it is pressed again, or for four seconds. */
  _arm() {
    if (!this._armed) return;
    for (const el of this.shadowRoot.querySelectorAll?.("[data-ask]") || []) {
      if (this._askKey(el.dataset) !== this._armed) continue;
      el.classList.add("arm");
      el.textContent = hmT("confirm");
    }
  }
  _askKey(d) {
    return `${d.service || d.act || d.action}|${d.entity || d.id || ""}`;
  }
  _disarm() {
    clearTimeout(this._armTimer);
    this._armed = "";
  }
  /** The name of the house and the folders: saved as soon as they are given. */
  async _onChange(ev) {
    const el = ev.composedPath()[0];
    const { setting, recordings, frigateSd } = el.dataset || {};
    if (!setting && !recordings && !frigateSd) return;
    el.blur();
    if (setting && !el.value.trim()) return;
    try {
      if (frigateSd) await this._save({ frigate_sd_stream: el.value.trim() });
      else if (recordings) await this._save({ recordings: { ...this._inv.settings.recordings, [recordings]: el.value.trim() } });
      else await this._save({ [setting]: el.value.trim() });
    } catch (_e) {
      this._toast = "failed";
      this._render(true);
    }
  }
  /** A room of the inventory, on a level or outside. */
  _roomOf(id) {
    return [...this._inv.levels.flatMap((l) => l.rooms), ...(this._inv.outside || [])].find((r) => r.id === id);
  }
  _room(id, change) {
    const { rooms } = this._inv.settings;
    return { ...rooms, [id]: { ...rooms[id], ...change } };
  }
  /** The rooms of the settings with this one drawn as `type`, "" for automatic. */
  _drawnAs(id, type) {
    const { rooms } = this._inv.settings;
    const { type: _, ...rest } = rooms[id] || {};
    return { ...rooms, [id]: { ...rest, ...(type ? { type } : {}) } };
  }
  async _onClick(ev) {
    const el = ev.composedPath().find((n) => n instanceof Element && (n.dataset?.tab || n.dataset?.goto || n.dataset?.action));
    if (!el || el.disabled) return;
    const d = el.dataset;
    const tab = d.tab || d.goto;
    if (tab) {
      this._disarm();
      this._tab = tab;
      history.replaceState(null, "", `/${this._panel?.url_path || "second-home"}/${tab}`);
      this._render();
      return;
    }
    if (d.ask) {
      const key = this._askKey(d);
      if (this._armed !== key) {
        this._disarm();
        this._armed = key;
        this._armTimer = setTimeout(() => {
          this._disarm();
          this._render(true);
        }, 4000);
        this._arm();
        return;
      }
      this._disarm();
      this._render(true); // the button says what it does again
    }
    await this._try(() => this._act(d, el));
  }
  /** What failed is said at the foot of the page, until something works. */
  async _try(what) {
    try {
      await what();
      if (this._toast) {
        this._toast = "";
        this._render(true);
      }
    } catch (_e) {
      this._toast = "failed";
      this._render(true);
    }
  }
  async _act(d, el) {
    const s = this._inv.settings;
    const flip = (list, v) => (list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
    switch (d.action) {
      case "refresh":
        el.classList.add("spin");
        await this._inventory();
        await this._fetch();
        this._render(true);
        return;
      case "call": {
        const [domain, service] = d.service.split(".");
        await this._hass.callService(domain, service, d.data ? JSON.parse(d.data) : {}, { entity_id: d.entity.split(",") });
        return;
      }
      case "more":
        this.dispatchEvent(new CustomEvent("hass-more-info", { detail: { entityId: hmSeen(this._hass, this._inv.roles, d.entity) }, bubbles: true, composed: true }));
        return;
      case "camera":
        this._camera = d.entity;
        this._render();
        return;
      case "frigate":
        return this._save({ frigate_player: d.value });
      case "act":
        await this._hass.callWS({ type: "second_home/act", action: d.act });
        await this._reload();
        return;
      case "form":
        this._form = d.kind ? { kind: d.kind, stay: this._inv.stays.find((x) => x.id === d.id), place: d.place || (this._tab === "visits" ? "visits" : this._tab === "arrival" ? "nexta" : "next") } : null;
        this._render(true);
        return;
      case "save_stay":
        return this._saveStay();
      case "remove":
        await this._hass.callWS({ type: "second_home/remove_stay", stay_id: d.id });
        await this._reload();
        return;
      case "filter":
        this._filter = d.value;
        this._render();
        return;
      case "month":
        this._month += Number(d.by);
        this._render();
        return;
      case "options":
        history.pushState(null, "", "/config/integrations/integration/second_home");
        window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } }));
        return;
      case "hide": {
        await this._save({ rooms: this._room(d.id, { hidden: !this._roomOf(d.id)?.hidden }) });
        this._refocus(d.id, "hide");
        return;
      }
      case "place": {
        const c = this._context();
        if (d.value === hmWhere(c, d.id)) return;
        // Nothing is kept of where it goes by itself
        const { basement: _, ...rest } = s.rooms[d.id] || {};
        await this._save({ rooms: { ...s.rooms, [d.id]: d.value === hmWhere(c, d.id, hmAutos(c)) ? rest : { ...rest, basement: HM_PLACES[d.value] } } });
        this._refocus(d.id, "place");
        return;
      }
      case "move-left":
      case "move-right": {
        const ids = this._roomIds();
        await this._save({ room_order: hmMove(ids, d.id, d.action === "move-left" ? -1 : 1, ids.flat().filter((id) => this._roomOf(id)?.hidden)) });
        this._refocus(d.id, d.action);
        return;
      }
      case "pick": {
        const room = this._roomOf(d.id);
        if (!room) return;
        hmPicker(this.shadowRoot, { name: room.name, told: room.told, pick: s.rooms[d.id]?.type || "", night: this._night() }, async (type) => {
          await this._try(() => this._save({ rooms: this._drawnAs(d.id, type) }));
          this._refocus(d.id, "pick");
        });
        return;
      }
      case "unpick":
        return this._save({ room_order: [], rooms: Object.fromEntries(Object.entries(s.rooms).map(([id, { type: _, basement: __, ...rest }]) => [id, rest])) });
      case "look":
        return this._save({ style: d.value });
      case "phone":
        return this._save({ notify: flip(s.notify, d.value) });
      case "theme":
        return this._save({ illustration_theme: d.value });
      case "names":
        return this._save({ camera_names: d.value });
      case "flag":
        return this._save({ [d.key]: !s[d.key] });
      case "step":
        return this._save({ [d.key]: Math.round((s[d.key] + Number(d.by) * Number(d.unit)) * 10) / 10 });
      default:
    }
  }
  async _reload() {
    if (await this._inventory()) this._render(true);
  }
  /** The rooms as they are drawn, level by level, by their ids. */
  _roomIds() {
    const { levels, outside } = hmPlaced(this._context(), this._inv.levels);
    return [...levels.map((l) => l.rooms), outside].map((own) => own.map((r) => r.id));
  }
  /** A row dragged by its handle: nothing is drawn again under the finger (_render). */
  _roomDrag(ev) {
    if (this._dragging) return;
    this._dragging = hmDragRow(ev, ".ilr", (rows) => this._roomDrop(rows.map((row) => row.dataset.room)));
  }
  async _roomDrop(ids) {
    this._dragging = false;
    const all = this._roomIds().flat();
    const order = hmDeal(all, ids);
    if (order.join() !== all.join()) await this._try(() => this._save({ room_order: order }));
    else this._render();
  }
  async _saveStay() {
    const field = (name) => this.shadowRoot.querySelector(`.form [name="${name}"]`)?.value || "";
    const [start, end] = [new Date(field("start")), new Date(field("end"))];
    if (!(end > start)) {
      this._form = { ...this._form, error: true, draft: { start: field("start"), end: field("end"), name: field("name") } }; // what was typed stays
      this._render(true);
      return;
    }
    const { kind, stay } = this._form;
    await this._hass.callWS({ type: "second_home/save_stay", ...(stay ? { stay_id: stay.id } : {}), kind, name: field("name"), start: start.toISOString(), end: end.toISOString() });
    this._form = null;
    await this._reload();
  }
  async _save(changes) {
    // Kept at once: a second click, before the answer, starts from the first one
    const before = this._inv.settings;
    const mine = { ...before, ...changes };
    this._inv = { ...this._inv, settings: mine };
    try {
      const { settings } = await this._hass.callWS({ type: "second_home/update_settings", ...changes });
      // Changed again meanwhile: that answer is the one to wait for
      if (this._inv.settings !== mine) return;
      this._inv = { ...this._inv, settings };
    } catch (err) {
      if (this._inv.settings === mine) this._inv = { ...this._inv, settings: before };
      throw err;
    }
    await this._reload();
  }
}
if (!customElements.get("second-home-panel")) customElements.define("second-home-panel", SecondHome);
console.info(`%c SECOND-HOME %c v${SECOND_HOME_VERSION} `, `color:#fff;background:${HM_ACCENT};font-weight:700`, "");
