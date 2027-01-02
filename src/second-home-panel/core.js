/*
 * Second Home panel for Home Assistant
 * https://github.com/juju35/ha-second-home
 *
 * A sidebar panel to watch over a second home from afar and to get it ready before a stay: the house cut open, room by
 * room, its security, what is ready for the arrival, the preheating, the outages and the visits. It reads the states of
 * the other integrations in the browser and acts through their services; the integration's own command
 * (second_home/inventory) says which entity is which, and holds the stays, the plan and the events.
 * English is built in; the other languages are loaded on demand from /second_home/i18n/<lang>.json.
 */

export const SECOND_HOME_VERSION = "1.13.2";
export const HM_TABS = ["overview", "arrival", "rooms", "events", "visits", "settings"];
export const HM_ACCENT = "#2f62b5";

// English strings; the other languages are in custom_components/second_home/frontend/i18n/*.json (same keys).
export const HM_EN = {
  tab_overview: "Overview",
  tab_arrival: "Arrival",
  tab_rooms: "Rooms",
  tab_events: "Events",
  tab_visits: "Visits",
  tab_settings: "Settings",
  refresh: "Refresh",
  failed: "That did not work. Check the logs of Home Assistant.",
  confirm: "Confirm?",
  all_good: "All good",
  alerts_n: "Alerts: {n}",
  to_check_n: "To check: {n}",
  mode_empty: "Empty",
  mode_arriving: "Getting ready",
  mode_occupied: "Occupied",
  empty_since: "Empty since {day}",
  here_since: "Occupied since {day}",
  ready_for: "Getting ready for {day}",
  armed: "Armed",
  disarmed: "Disarmed",
  triggered: "Alarm triggered",
  house: "The house, room by room",
  more_rooms: "more rooms",
  no_rooms: "No room yet. Give areas to the second home in the options, and a temperature sensor to each.",
  outside: "Outside",
  alarm: "Alarm",
  humidity: "Humidity",
  power_now: "Power now",
  water_used: "Water used",
  energy_used: "Energy used",
  since_left: "since you left",
  attention: "To see to",
  task_smoke: "Smoke or gas: {name}",
  task_leak: "Water leak: {name}",
  task_frost: "{name}: only {t} °C, the pipes may freeze",
  task_mains: "Power cut",
  task_internet: "The internet connection is down",
  task_water_open: "The water main is open and nobody is there",
  task_alarm_off: "The alarm is not armed",
  task_unlocked: "{name} is unlocked",
  task_humid: "{name}: {h} % humidity",
  task_silent: "Detectors that do not answer: {n}",
  task_battery: "{name}: battery at {n} %",
  task_failed: "This step failed: {step}",
  task_no_show: "The stay has started but nobody has come",
  close: "Close",
  open: "Open",
  lock: "Lock",
  arm: "Arm",
  security: "Security",
  all_quiet: "all quiet",
  disarm: "Disarm",
  home: "Home",
  away: "Away",
  open_door: "Unlock the door",
  front_door: "Front door",
  locked: "Locked",
  unlocked: "Unlocked",
  closed: "Closed",
  opened: "Open",
  smoke_detectors: "Smoke detectors",
  leak_sensors: "Leak sensors",
  nothing_found: "Nothing detected",
  dry: "Dry",
  wet: "Wet",
  no_answer: "No answer",
  motion: "Motion",
  no_picture: "No picture",
  next_stay: "Next stay",
  no_stay: "No stay planned. Add one, or pick a calendar in the options: the house gets ready for it.",
  until: "until {day}",
  change: "Change",
  from_calendar: "From your calendar",
  preheating: "Preheating",
  starts: "starts {day}",
  started: "started {day}",
  by_hand: "by hand",
  start_now: "Start now",
  skip: "Skip this time",
  unskip: "Do not skip",
  skipped: "Skipped this time",
  ready_title: "Ready for arrival",
  n_of: "{n} of {total}",
  chk_internet: "Internet is up",
  chk_internet_no: "The internet is down",
  chk_safe: "No leak, no smoke",
  chk_safe_no: "A detector has gone off",
  chk_detectors: "Detectors that answer: {n}",
  chk_pipes: "The pipes did not freeze",
  chk_pipes_no: "The pipes may have frozen",
  chk_lowest: "Lowest: {t} in {name}",
  chk_fridge: "The fridge is cold",
  chk_fridge_no: "The fridge is warm or off",
  chk_water: "The water main is open",
  chk_water_no: "The water main is closed",
  chk_hot: "The hot water is on",
  chk_hot_no: "The hot water is off",
  chk_warm: "The house is warm",
  chk_warm_no: "The house is not warm yet",
  opens: "Opens {day}",
  heats: "Heats from {day}",
  heat: "Heat",
  arrival_title: "{day}: the house is warm and lit",
  step_away: "Empty house",
  step_visit: "Visit",
  step_heat: "Preheating",
  step_hot_water: "Hot water",
  step_water: "Water on",
  step_lights: "Lights",
  step_arrive: "You arrive",
  step_keep: "Lower the heating",
  step_arm: "Arm the alarm",
  step_water_off: "Close the water main",
  step_hot_water_off: "Turn the hot water off",
  kept_at: "Kept at {t}",
  now: "Now",
  done: "Done",
  both_homes: "Both homes",
  right_now: "right now",
  main_home: "Main home",
  living_room: "Temperature",
  internet: "Internet",
  up: "Up",
  down: "Down",
  water_main: "Water main",
  people_n: "People at home: {n}",
  before_leave: "Before you leave home",
  chk_cameras: "The cameras are online",
  chk_cameras_no: "A camera is offline",
  chk_batteries: "The batteries are fine",
  chk_batteries_no: "A battery is low: {name}, {n} %",
  chk_weather: "The weather for the drive",
  chk_weather_no: "Snow, ice or a storm is forecast",
  supplies: "Enough for your stay",
  sup_pellets: "Pellets",
  sup_gas: "Gas",
  sup_oil: "Heating oil",
  when_leave: "When you leave",
  leave_text: "The house goes back to sleep:",
  leave_nothing: "Nothing is done by itself. Choose what is in the settings.",
  i_leave: "I am leaving",
  i_am_here: "I am here",
  water_closes: "The water main closes {day}",
  close_shutters: "Close all shutters",
  heat_rooms: "Heat every room",
  coldest_rooms: "Coldest rooms",
  alert_under: "alert under {t}",
  heating_on: "Heating",
  heating_off: "Not heating",
  shutter_closed: "Shutters closed",
  shutter_open: "Shutters open",
  window_open: "Window open",
  no_sensor: "No thermometer",
  since_last: "Since your last stay",
  last_days: "Last {n} days",
  coldest_room: "Coldest room",
  power_cuts: "Power cuts",
  internet_cuts: "Internet lost",
  coldest_outside: "Coldest outside",
  history_none: "No history yet.",
  f_all: "All",
  f_visits: "Visits",
  f_outages: "Outages",
  f_weather: "Cold",
  f_devices: "Devices",
  ev_left: "The house was left",
  ev_arrived: "Arrival",
  ev_visit: "Someone came in",
  ev_visit_name: "{name} came in",
  ev_power_cut: "Power cut",
  ev_internet_lost: "Internet lost",
  ev_frost: "{name} went down to {t} °C",
  ev_leak: "Water leak: {name}",
  ev_smoke: "Smoke or gas: {name}",
  ev_heating: "Preheating started",
  ev_water_on: "Water main opened",
  ev_water_off: "Water main closed",
  ev_hot_water: "Hot water turned on",
  ev_failed: "This step failed: {step}",
  ongoing: "still going on",
  no_events: "Nothing happened.",
  previous: "Previous month",
  next: "Next month",
  stay: "Stay",
  visit: "Visit",
  today: "Today",
  add_stay: "Add a stay",
  add_visit: "Add a visit",
  name: "Name",
  from: "From",
  to: "To",
  save: "Save",
  cancel: "Cancel",
  delete: "Delete",
  bad_dates: "It must end after it starts.",
  coming_up: "Coming up",
  nothing_planned: "Nothing planned.",
  who_can: "Who can come in",
  who_none: "No access code found. Pick the switches of the codes in the options.",
  past_visits: "Past visits",
  set_house: "The house",
  set_look: "Look of the house",
  look_juju35: "juju35 house",
  look_chalet: "Chalet",
  look_coastal: "Seaside",
  look_country: "Country",
  look_modern: "Modern",
  look_apartment: "Apartment",
  look_cabin: "Mobile home",
  set_rooms_text: "A floor gives a level, an area gives a room.",
  il_title: "Rooms and illustrations",
  il_help: "Each room is recognised by its name and its icon. If the drawing is not the right one, choose another.",
  il_auto: "Automatic",
  il_unknown: "Not recognised",
  il_basement: "Basement",
  il_place: "Where is “{name}”?",
  il_change: "Change",
  il_left_out: "Left out",
  il_show: "Show",
  il_out: "Outdoors",
  il_inside: "House",
  il_left: "Move “{name}” up",
  il_right: "Move “{name}” down",
  il_shown: "Leave “{name}” out",
  il_reset_all: "Set all back to automatic",
  il_pick: "Illustration of “{name}”",
  il_search: "Search an illustration",
  il_told: "Recognised: {kind}",
  il_untold: "“{name}” is not recognised: living room by default",
  il_apply: "Apply",
  il_none: "No illustration matches",
  il_group_living: "Living areas",
  il_group_bedrooms: "Bedrooms",
  il_group_water: "Water and laundry",
  il_group_passages: "Hallways and storage",
  il_group_outside: "Outside",
  il_living: "Living room",
  il_lounge: "Lounge",
  il_open_plan: "Kitchen, dining and living room",
  il_kitchen: "Kitchen",
  il_dining: "Dining room",
  il_office: "Office",
  il_games: "Games room",
  il_cinema: "Home cinema",
  il_gym: "Gym",
  il_bedroom: "Bedroom",
  il_baby: "Baby’s room",
  il_kids: "Child’s room",
  il_teen: "Teenager’s room",
  il_guest: "Guest room",
  il_bathroom: "Bathroom",
  il_toilet: "Toilet",
  il_laundry: "Laundry room",
  il_hall: "Entrance hall",
  il_corridor: "Corridor",
  il_garage: "Garage",
  il_workshop: "Workshop",
  il_cellar: "Cellar",
  il_attic: "Attic",
  il_facade: "House front",
  il_garden: "Garden",
  il_pool: "Pool",
  il_terrace: "Terrace",
  il_balcony: "Balcony",
  il_veranda: "Conservatory",
  show: "Show",
  hide: "Hide",
  while_away: "While you are away",
  before_arrive: "Before you arrive",
  set_auto_text: "Nothing is done by itself until you switch it on here.",
  set_auto_heat: "Lower the heating when you leave, warm the house before you come",
  set_keep: "Keep the rooms at",
  set_target: "Warm to",
  set_frost: "Frost alert under",
  set_humidity: "Humidity alert above",
  set_auto_water: "Close the water main when you leave, open it before you come",
  set_water_delay: "Close it after",
  set_auto_hot_water: "Turn the hot water off when you leave, on before you come",
  set_hot_before: "Turn it on before by",
  set_auto_alarm: "Arm the alarm when you leave",
  set_auto_lights: "Light the way if you come after sunset",
  set_panel: "The panel",
  set_notify: "Alerts on these phones",
  set_no_phone: "No phone with the Home Assistant app.",
  set_badge: "Count in the sidebar",
  set_picture: "Pictures",
  theme_auto: "Like the theme",
  theme_day: "Day",
  theme_night: "Night",
  set_names: "Names on the cameras",
  names_on: "Shown",
  names_auto: "Gone after 5 s",
  names_off: "Hidden",
  set_admin: "Administrators only",
  set_entities: "Areas and entities",
  set_admin_only: "Only an administrator can change the settings.",
  less: "Less",
  more: "More",
  rec_title: "Recordings",
  rec_play: "Play",
  rec_pause: "Pause",
  rec_sound: "Sound",
  rec_speed: "Speed",
  rec_zoom: "Zoom",
  rec_fav: "Add to favourites",
  rec_unfav: "Remove from favourites",
  rec_favs: "Favourites",
  rec_picture: "Save the picture",
  rec_download: "Download",
  rec_fullscreen: "Fullscreen",
  rec_live: "Live",
  rec_prev_day: "Previous day",
  rec_next_day: "Next day",
  rec_today: "Today",
  rec_yesterday: "Yesterday",
  rec_loading: "Loading…",
  rec_copying: "Copying from the camera…",
  rec_failed: "This recording could not be played",
  rec_none: "No recording",
  rec_position: "Position",
  rec_day: "Day",
  rec_no_favs: "No favourite yet",
  rec_no_days: "No recording found",
  rec_all: "All cameras",
  rec_no_moment: "No recording at this time",
  rec_error: "Recordings unavailable: {e}",
  rec_folder: "Recordings folder",
  set_recordings_admin_only: "Recordings for administrators only",
  recordings_admin_text: "Home Assistant's media browser still lists them for every user.",
  frigate_player: "Player",
  frigate_down: "Frigate unavailable",
  frigate_player_hint: "Automatic: Home Assistant's player, Frigate's sub-stream for SD; Frigate: always Frigate's go2rtc",
  frigate_auto: "Automatic",
  frigate_frigate: "Frigate (go2rtc)",
  frigate_home_assistant: "Home Assistant",
  frigate_sd: "SD stream",
  frigate_sd_hint: "Frigate go2rtc stream played in SD; {camera} is the camera name",
  // The cameras (camera/)
  cam_cancel: "Cancel",
  cam_details: "Details",
  cam_exit_fullscreen: "Exit fullscreen",
  cam_hint_all: "Tap a badge to show a camera",
  cam_kind_still: "Still",
  cam_motion: "Motion detected",
  cam_no_cameras: "No camera configured",
  cam_notify_unavailable: "{c}: notifications unavailable",
  cam_notify_on: "{c}: notifications on, tap to turn them off",
  cam_notify_off: "{c}: notifications off, tap to turn them on",
  cam_open: "Show {c} fullscreen",
  cam_open_frigate: "Open in Frigate",
  cam_pending: "Updating…",
  cam_pip: "Picture in picture",
  cam_privacy_unavailable: "{c}: unavailable",
  cam_privacy_on: "{c}: hidden, tap to show it",
  cam_privacy_off: "{c}: visible, tap to hide it",
  cam_ptz: "Pan & tilt",
  cam_ptz_preset: "Preset position",
  cam_lens: "Optical zoom",
  cam_lens_in: "Zoom in",
  cam_lens_out: "Zoom out",
  cam_lens_level: "Zoom level",
  cam_hold_talk: "Hold to talk",
  cam_lens_wide: "Wide",
  cam_lens_tele: "Tele",
  cam_lens_nth: "Lens {n}",
  cam_lens_swap: "Show {l} large",
  cam_lens_fold: "Hide {l}",
  cam_lens_open: "Show {l}",
  cam_siren_ask: "Sound the alarm of {c}?",
  cam_siren_yes: "Sound",
  cam_sound_on: "Unmute",
  cam_sound_off: "Mute",
  cam_unavailable: "Unavailable",
  cam_zoom_reset: "Back to the whole image",
  cam_move_left: "Left",
  cam_move_right: "Right",
  cam_move_up: "Up",
  cam_move_down: "Down",
  cam_heard_baby_cry: "Baby crying",
  cam_heard_bark: "Barking",
  cam_heard_meow: "Meowing",
  cam_heard_glass_break: "Glass breaking",
  cam_heard_sound: "Sound detected",
  cam_detect_on: "Detection on: tap to turn it off",
  cam_detect_off: "Detection off: tap to turn it on",
  cam_rec_on: "Recording on: tap to turn it off",
  cam_rec_off: "Recording off: tap to turn it on",
  cam_track_on: "Auto tracking on: tap to turn it off",
  cam_track_off: "Auto tracking off: tap to turn it on",
  cam_siren_on: "Alarm sounding: tap to stop it",
  cam_siren_off: "Alarm: tap to sound it",
  cam_night_light_on: "Night light on: tap to turn it off",
  cam_night_light_off: "Night light off: tap to turn it on",
  cam_spotlight_on: "Spotlight on: tap to turn it off",
  cam_spotlight_off: "Spotlight off: tap to turn it on",
  cam_floodlight_on: "Floodlight on: tap to turn it off",
  cam_floodlight_off: "Floodlight off: tap to turn it on",
  cam_lamp_on: "Light on: tap to turn it off",
  cam_lamp_off: "Light off: tap to turn it on",
  cam_frigate_down: "Frigate unavailable",
  rec_prev: "Previous recording",
  rec_next: "Next recording",
  rec_storage: "Storage used",
  st_alert: "Alert",
  ev_group_person: "Person",
  ev_group_vehicle: "Vehicle",
  ev_group_animal: "Animal",
  obj_package: "Package",
  hd: "HD",
  sd: "SD",
  cam_settings: "Camera settings",
  cam_day_night: "Day and night",
  cam_lamp_mode: "Floodlight",
  cam_auto_reply: "Automatic reply",
  cam_chime: "Doorbell chime",
  cam_reply: "Quick reply",
  cam_asleep: "Asleep",
  cam_charging: "Charging",
  cam_wifi: "Weak Wi-Fi",
  cam_pre_siren: "Warn first",
  cam_ptz_guard: "Back to the guard position",
  cam_ptz_patrol: "Patrol",
};

/** HTML-escaped text, for every value written into the panel. */
export const hmEsc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// The language strings, English until the user's language is loaded
let HM_STRINGS = HM_EN;
const HM_LOADED = new Map();
export const hmLang = (hass) => String(hass?.locale?.language || hass?.language || "en");
/** Loads the strings of the user's language (once), falling back on English for missing keys. */
export const hmLoadStrings = async (hass) => {
  const lang = hmLang(hass);
  const base = lang === "sr-Latn" ? lang : lang.split("-")[0];
  if (base === "en") {
    HM_STRINGS = HM_EN;
    return;
  }
  if (!HM_LOADED.has(base)) {
    const file = fetch(`/second_home/i18n/${base}.json?v=${SECOND_HOME_VERSION}`).then((r) => (r.ok ? r.json() : {}));
    HM_LOADED.set(
      base,
      file.catch(() => {
        HM_LOADED.delete(base); // asked again next time
        return {};
      }),
    );
  }
  HM_STRINGS = { ...HM_EN, ...(await HM_LOADED.get(base)) };
};
/** A string of the current language, its {placeholders} filled. */
export const hmT = (key, vars = {}) =>
  String(HM_STRINGS[key] ?? HM_EN[key] ?? key).replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k] ?? "") : m));
/** The strings of the cameras (`cam_*`), in the current language: the same object until it changes. */
export const hmCamStrings = () => HM_STRINGS;
/** "Label: value", with French's space before the colon. */
export const hmPair = (hass, label, value) => `${label}${hmLang(hass).startsWith("fr") ? "\u00a0" : ""}: ${value}`;
/** A string escaped for HTML. */
export const hmTe = (key, vars) => hmEsc(hmT(key, vars));

// ── States ──
const HM_NONE = new Set(["unknown", "unavailable", "", undefined, null]);
export const hmValid = (s) => !!s && !HM_NONE.has(s.state);
/** The number of a state, else null. */
export const hmNum = (s) => {
  if (!hmValid(s)) return null;
  const n = Number(s.state);
  return Number.isFinite(n) ? n : null;
};
export const hmUnit = (s) => String(s?.attributes?.unit_of_measurement ?? "").trim();
/** Is it on: a switch, a valve or a cover open, a mower at work, a power above 20 W? */
export const hmOn = (domain, state, unit = "") => {
  if (HM_NONE.has(state)) return false;
  if (domain === "sensor") return Number(state) > (unit === "kW" ? 0.02 : 20);
  if (domain === "lock") return state === "unlocked" || state === "open";
  if (domain === "climate" || domain === "water_heater") return state !== "off";
  return ["on", "open", "opening", "mowing", "cleaning", "closing"].includes(state);
};
export const hmIsOn = (hass, id) => {
  const s = hass.states[id];
  return !!s && hmOn(id.split(".")[0], s.state, hmUnit(s));
};

/** A temperature in °C: a sensor's, or the one a thermostat measures. */
export const hmCelsius = (hass, id) => {
  const s = hass.states[id];
  if (!hmValid(s)) return null;
  const climate = id.startsWith("climate.");
  const v = climate ? s.attributes.current_temperature : Number(s.state);
  if (typeof v !== "number" || !Number.isFinite(v)) return null;
  return (climate ? hmFahrenheit(hass) : hmUnit(s) === "°F") ? ((v - 32) * 5) / 9 : v;
};
export const hmFahrenheit = (hass) => hass.config?.unit_system?.temperature === "°F";
/** A temperature given in °C, in the unit of this Home Assistant. */
export const hmDegrees = (hass, c, digits = 1) => (c === null || c === undefined ? "–" : `${hmFmt(hass, hmFahrenheit(hass) ? (c * 9) / 5 + 32 : c, digits)} ${hmFahrenheit(hass) ? "°F" : "°C"}`);

// ── Numbers and dates, in the user's language ──
const HM_INTL = new Map();
/** The formats, made once per language and options: making one costs far more than using it. */
export const hmIntl = (Kind, lang, opts) => {
  const key = `${Kind.name}|${lang}|${JSON.stringify(opts)}`;
  if (!HM_INTL.has(key)) HM_INTL.set(key, new Kind(lang, opts));
  return HM_INTL.get(key);
};
export const hmFmt = (hass, v, digits = 1) => (v === null || v === undefined ? "–" : hmIntl(Intl.NumberFormat, hmLang(hass), { maximumFractionDigits: digits }).format(v));
/** A state's value with its unit. */
export const hmVal = (hass, s, digits = 1) => {
  const n = hmNum(s);
  if (n === null) return "–";
  const u = hmUnit(s);
  return `${hmFmt(hass, n, digits)}${u ? ` ${u}` : ""}`;
};
// The hours are those of the home when the profile says so, else the browser's
const hmZone = (hass) => (hass?.locale?.time_zone === "server" ? hass?.config?.time_zone : undefined);
export const hmTime = (hass, t) => {
  const d = new Date(t);
  if (Number.isNaN(d.getTime())) return "–";
  const f = hass?.locale?.time_format;
  const hour12 = f === "12" ? true : f === "24" ? false : undefined;
  return hmIntl(Intl.DateTimeFormat, hmLang(hass), { hour: hour12 ? "numeric" : "2-digit", minute: "2-digit", hour12, timeZone: hmZone(hass) }).format(d);
};
export const hmDay = (hass, t, opts = { weekday: "long" }) => hmIntl(Intl.DateTimeFormat, hmLang(hass), { ...opts, timeZone: hmZone(hass) }).format(new Date(t));
/** A length of time from minutes: "1 h 10" or "45 min". */
export const hmMinutes = (m) => {
  const v = Math.max(0, Math.round(m));
  return v >= 60 ? `${Math.floor(v / 60)} h${v % 60 ? ` ${String(v % 60).padStart(2, "0")}` : ""}` : `${v} min`;
};
export const hmMidnight = (now) => new Date(now).setHours(0, 0, 0, 0);
/** A moment near today: "today at 14:00", "Friday at 18:30", "3 Jan at 17:00". */
export const hmWhen = (hass, t, now) => {
  const days = Math.round((hmMidnight(t) - hmMidnight(now)) / 864e5);
  const day =
    Math.abs(days) < 2
      ? hmIntl(Intl.RelativeTimeFormat, hmLang(hass), { numeric: "auto" }).format(days, "day")
      : hmDay(hass, t, days > 0 && days < 7 ? { weekday: "long" } : { weekday: "short", day: "numeric", month: "short" });
  return `${day} ${hmTime(hass, t)}`;
};
