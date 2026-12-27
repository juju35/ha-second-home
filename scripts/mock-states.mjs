// Mock data of the screenshots and the tests: a mountain chalet, empty for 23 days, three days before a stay. Neutral names only.
export const NOW = Date.parse("2026-12-22T09:24:00Z");
const DAY = 864e5;
const at = (days, h = 0, m = 0) => {
  const d = new Date(NOW + days * DAY);
  d.setHours(h, m, 0, 0);
  return d.toISOString();
};
const temp = (name, state) => [state, { friendly_name: name, device_class: "temperature", unit_of_measurement: "°C" }];
const hum = (name, state) => [state, { friendly_name: name, device_class: "humidity", unit_of_measurement: "%" }];
const heater = (name, now) => ["heat", { friendly_name: name, current_temperature: now, temperature: 8, hvac_action: "idle", hvac_modes: ["off", "heat"] }];
const sensor = (name, state, unit, device_class) => [state, { friendly_name: name, unit_of_measurement: unit, device_class }];
const binary = (name, state, device_class) => [state, { friendly_name: name, device_class }];
// Two neutral pictures for the cameras
const picture = (inner) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180">${inner}</svg>`)}`;
const door = picture('<rect width="320" height="180" fill="#8a5c38"/><path d="M0 20H320M0 42H320M0 64H320M0 86H320M0 108H320M0 130H320" stroke="#70482a" stroke-width="2"/><path d="M0 148H320V180H0Z" fill="#edf3f9"/><rect x="122" y="24" width="72" height="126" fill="#4e321e"/><rect x="129" y="31" width="58" height="117" fill="#6d4529"/><rect x="140" y="42" width="36" height="34" fill="#c8dcec"/><circle cx="178" cy="94" r="3.5" fill="#e6c25a"/><rect x="36" y="52" width="58" height="46" fill="#aeb8c5" stroke="#4e321e" stroke-width="4"/>');
const terrace = picture('<rect width="320" height="180" fill="#c5daee"/><path d="M0 120L50 60L90 96L150 34L210 100L262 56L320 110V180H0Z" fill="#9fb4cf"/><path d="M150 34L130 56L146 52L152 62L166 52ZM50 60L36 78L50 74L64 74ZM262 56L248 70L262 68L276 68Z" fill="#fff"/><path d="M0 126Q160 104 320 126V180H0Z" fill="#fff"/><path d="M0 118H320V126H0Z" fill="#6b4226"/><path d="M14 118V180M66 118V180M118 118V180M170 118V180M222 118V180M274 118V180" stroke="#7a4c29" stroke-width="7"/>');

const TABLE = {
  "sensor.bedroom_temperature": temp("Bedroom temperature", "7.8"),
  "sensor.bedroom_humidity": hum("Bedroom humidity", "56"),
  "climate.bedroom": heater("Bedroom", 7.8),
  "sensor.kids_temperature": temp("Kids room temperature", "7.6"),
  "climate.kids": heater("Kids room", 7.6),
  "sensor.bathroom_temperature": temp("Bathroom temperature", "8.4"),
  "sensor.bathroom_humidity": hum("Bathroom humidity", "61"),
  "climate.bathroom": heater("Bathroom", 8.4),
  "climate.living": heater("Living room", 8.0),
  "sensor.living_humidity": hum("Living room humidity", "54"),
  "cover.living": ["closed", { friendly_name: "Living room shutters", device_class: "shutter" }],
  "sensor.kitchen_temperature": temp("Kitchen temperature", "8.2"),
  "sensor.cellar_temperature": temp("Cellar temperature", "6.1"),
  "sensor.cellar_humidity": hum("Cellar humidity", "68"),
  "sensor.outside": temp("Outside", "-6"),
  "sensor.fridge": temp("Fridge", "4"),
  "weather.pass": ["snowy", { friendly_name: "Pass", temperature: -6, supported_features: 1 }],
  "valve.water_main": ["closed", { friendly_name: "Water main", device_class: "water" }],
  "switch.water_heater": ["off", { friendly_name: "Water heater" }],
  "sensor.water_heater_temperature": temp("Water heater temperature", "11"),
  "alarm_control_panel.chalet": ["armed_away", { friendly_name: "Chalet alarm", supported_features: 3 }],
  "lock.front_door": ["locked", { friendly_name: "Front door" }],
  "camera.entrance": ["idle", { friendly_name: "Entrance", entity_picture: door, supported_features: 2 }],
  "camera.terrace": ["idle", { friendly_name: "Terrace", entity_picture: terrace, supported_features: 2 }],
  "binary_sensor.entrance_motion": binary("Entrance motion", "off", "motion"),
  "binary_sensor.cellar_leak": binary("Cellar leak", "off", "moisture"),
  "binary_sensor.kitchen_leak": binary("Kitchen leak", "off", "moisture"),
  "binary_sensor.smoke_up": binary("Landing smoke", "off", "smoke"),
  "binary_sensor.smoke_down": binary("Living room smoke", "off", "smoke"),
  "binary_sensor.internet": binary("Internet", "on", "connectivity"),
  "binary_sensor.mains": binary("Mains", "on", "power"),
  "sensor.power": sensor("Power", "84", "W", "power"),
  "sensor.energy": sensor("Energy", "4120", "kWh", "energy"),
  "sensor.water": sensor("Water", "88214", "L", "water"),
  "sensor.lock_battery": sensor("Front door battery", "78", "%", "battery"),
  "sensor.pellets": sensor("Pellets", "64", "%"),
  "sensor.gas_bottle": sensor("Gas bottle", "26", "%"),
  "input_boolean.code_cleaner": ["on", { friendly_name: "Cleaner" }],
  "input_boolean.code_neighbour": ["on", { friendly_name: "Neighbour" }],
  "input_boolean.code_guests": ["off", { friendly_name: "Guests" }],
  "sensor.flat_temperature": temp("Living room", "20.4"),
  "alarm_control_panel.flat": ["disarmed", { friendly_name: "Flat alarm" }],
  "binary_sensor.flat_internet": binary("Flat internet", "on", "connectivity"),
  "sensor.flat_power": sensor("Flat power", "412", "W", "power"),
  "person.one": ["home", { friendly_name: "One" }],
  "person.two": ["home", { friendly_name: "Two" }],
  "sun.sun": ["above_horizon", {}],
};
const build = (table, tasks = []) =>
  Object.fromEntries(
    Object.entries({ ...table, "sensor.second_home_attention": [String(tasks.length), { alerts: tasks.filter((t) => t.level === "alert").length, tasks, badge: true, revision: 1 }] }).map(([id, [state, attributes]]) => [id, { entity_id: id, state, attributes, last_updated: at(0, 8) }]),
  );
export const states = build(TABLE);

const room = (id, name, type, more = {}) => ({ id, name, type, told: type, hidden: false, devices: 2, temperature: `sensor.${id}_temperature`, humidity: null, climates: [], covers: [], lights: [], leaks: [], smoke: [], windows: [], ...more });
const roles = {
  alarm: "alarm_control_panel.chalet",
  lock: "lock.front_door",
  door: null,
  outside: "sensor.outside",
  weather: "weather.pass",
  water_main: "valve.water_main",
  hot_water: "switch.water_heater",
  hot_water_temperature: "sensor.water_heater_temperature",
  fridge: "sensor.fridge",
  internet: "binary_sensor.internet",
  mains: "binary_sensor.mains",
  power: "sensor.power",
  energy: "sensor.energy",
  water: "sensor.water",
  cameras: ["camera.entrance", "camera.terrace"],
  camera_motion: { "camera.entrance": "binary_sensor.entrance_motion" },
  leaks: ["binary_sensor.cellar_leak", "binary_sensor.kitchen_leak"],
  smoke: ["binary_sensor.smoke_up", "binary_sensor.smoke_down"],
  batteries: ["sensor.lock_battery"],
  supplies: [
    { kind: "pellets", id: "sensor.pellets" },
    { kind: "gas", id: "sensor.gas_bottle" },
  ],
  access: ["input_boolean.code_cleaner", "input_boolean.code_neighbour", "input_boolean.code_guests"],
};
const stay = { id: "s1", kind: "stay", name: "", start: at(3, 18, 30), end: at(12, 17) };
const step = (kind, when, more = {}) => ({ kind, at: when, name: null, auto: true, done: false, ...more });
export const inventory = {
  outside: [room("terrace", "Terrace", "terrace", { temperature: "sensor.outside" })],
  levels: [
    { id: "up", name: "Upstairs", level: 1, under: false, rooms: [room("bedroom", "Bedroom", "guest", { told: "bedroom", humidity: "sensor.bedroom_humidity", climates: ["climate.bedroom"] }), room("kids", "Kids room", "kids", { climates: ["climate.kids"] }), room("bathroom", "Bathroom", "bathroom", { humidity: "sensor.bathroom_humidity", climates: ["climate.bathroom"] })] },
    { id: "ground", name: "Ground floor", level: 0, under: false, rooms: [room("living", "Living room", "living", { temperature: "climate.living", humidity: "sensor.living_humidity", climates: ["climate.living"], covers: ["cover.living"], smoke: ["binary_sensor.smoke_down"] }), room("kitchen", "Kitchen", "kitchen", { leaks: ["binary_sensor.kitchen_leak"] })] },
    { id: "base", name: "Basement", level: -1, under: true, rooms: [room("cellar", "Cellar", "cellar", { humidity: "sensor.cellar_humidity", leaks: ["binary_sensor.cellar_leak"] })] },
  ],
  roles,
  main: { temperature: "sensor.flat_temperature", alarm: "alarm_control_panel.flat", internet: "binary_sensor.flat_internet", water_main: null, power: "sensor.flat_power" },
  people: ["person.one", "person.two"],
  way: ["light.porch"],
  mode: "empty",
  since: at(-23, 16, 10),
  stays: [{ id: "v1", kind: "visit", name: "Cleaner", start: at(2, 10), end: at(2, 12) }, stay, { id: "s2", kind: "stay", name: "Winter holidays", start: at(54, 17), end: at(61, 17), calendar: true }],
  stay,
  skipped: false,
  steps: [step("visit", at(2, 10), { name: "Cleaner" }), step("heat", at(3, 5)), step("hot_water", at(3, 13, 30)), step("water", at(3, 17)), step("lights", at(3, 18)), step("arrive", at(3, 18, 30))],
  heating: null,
  close_at: null,
  events: [
    { at: at(-30, 18, 5), kind: "arrived" },
    { at: at(-23, 16, 10), kind: "left" },
    { at: at(-23, 16, 40), kind: "water_off" },
    { at: at(-12, 10, 2), kind: "visit", name: "Cleaner", minutes: 100 },
    { at: at(-10, 3, 14), kind: "power_cut", minutes: 38 },
    { at: at(-9, 21, 40), kind: "internet_lost", minutes: 6 },
    { at: at(-7, 14, 20), kind: "visit", name: "Neighbour", minutes: 10 },
  ],
  settings: { name: "Mountain chalet", style: "juju35", rooms: { bedroom: { type: "guest" } }, admin_only: false, illustration_theme: "auto", camera_names: "on", recordings: {}, badge: true, notify: ["mobile_app_phone"], keep: 8, target: 19.5, frost: 5, humidity: 75, water_delay: 30, hot_water_before: 5, auto_heat: true, auto_water: true, auto_hot_water: true, auto_alarm: true, auto_lights: true },
  sensor: "sensor.second_home_attention",
  phones: ["mobile_app_phone", "mobile_app_tablet"],
};

// A bad night: a power cut, the kids room under the alert, a leak in the cellar
const ALERTS = [
  { key: "leak:c", kind: "leak", level: "alert", name: "Cellar leak" },
  { key: "frost:kids", kind: "frost", level: "alert", name: "Kids room", t: 4.6 },
  { key: "mains:", kind: "mains", level: "alert", since: at(0, 7, 12) },
];
export const alertStates = build({ ...TABLE, "sensor.kids_temperature": temp("Kids room temperature", "4.6"), "climate.kids": heater("Kids room", 4.6), "binary_sensor.cellar_leak": binary("Cellar leak", "on", "moisture"), "binary_sensor.mains": binary("Mains", "off", "power"), "binary_sensor.entrance_motion": binary("Entrance motion", "on", "motion") }, ALERTS);
export const alertInventory = { ...inventory, events: [...inventory.events, { at: at(0, 7, 12), kind: "power_cut" }, { at: at(0, 8, 2), kind: "leak", name: "Cellar leak" }, { at: at(0, 8, 40), kind: "frost", name: "Kids room", t: 4.9 }] };

// During the stay: warm, lit, the shutters open
const WARM = { bedroom: "18.6", kids: "18.9", bathroom: "21.2", kitchen: "20.1", cellar: "11.4" };
export const stayStates = build({
  ...TABLE,
  ...Object.fromEntries(Object.entries(WARM).map(([k, v]) => [`sensor.${k}_temperature`, temp(`${k} temperature`, v)])),
  "climate.living": ["heat", { friendly_name: "Living room", current_temperature: 20.3, temperature: 20.5, hvac_action: "heating" }],
  "climate.bathroom": ["heat", { friendly_name: "Bathroom", current_temperature: 21.2, temperature: 21.5, hvac_action: "heating" }],
  "cover.living": ["open", { friendly_name: "Living room shutters", device_class: "shutter" }],
  "valve.water_main": ["open", { friendly_name: "Water main", device_class: "water" }],
  "switch.water_heater": ["on", { friendly_name: "Water heater" }],
  "sensor.water_heater_temperature": temp("Water heater temperature", "55"),
  "alarm_control_panel.chalet": ["disarmed", { friendly_name: "Chalet alarm", supported_features: 3 }],
  "sensor.power": sensor("Power", "1640", "W", "power"),
  "person.one": ["Chalet", { friendly_name: "One" }],
  "person.two": ["Chalet", { friendly_name: "Two" }],
});
export const stayInventory = { ...inventory, mode: "occupied", since: at(-1, 18, 40), steps: [], stay: { ...stay, start: at(-1, 18, 30), end: at(5, 17) }, stays: [{ ...stay, start: at(-1, 18, 30), end: at(5, 17) }, inventory.stays[2]], events: [...inventory.events, { at: at(-1, 5), kind: "heating" }, { at: at(-1, 13, 30), kind: "hot_water" }, { at: at(-1, 17), kind: "water_on" }, { at: at(-1, 18, 40), kind: "arrived" }] };

// ── Three cameras: the one of the entrance moves, zooms and has two lenses (Tapo Cameras) ──
const on = (id, state, attributes = {}) => ({ [id]: { entity_id: id, state, attributes, last_updated: states["camera.entrance"].last_updated } });
const closeUp = door.replace(encodeURIComponent('viewBox="0 0 320 180"'), encodeURIComponent('viewBox="116 30 90 50.6"'));
export const cameraStates = {
  ...states,
  // The card adds its "?_t=…": after the "#", out of the picture
  ...on("camera.entrance_telephoto", "idle", { friendly_name: "Entrance Telephoto", entity_picture: `${closeUp}#`, supported_features: 2 }),
  ...on("camera.garden", "idle", { friendly_name: "Garden", entity_picture: terrace, supported_features: 2 }),
  ...Object.assign({}, ...["left", "right", "up", "down"].map((d) => on(`button.entrance_move_${d}`, "unknown"))),
  ...on("number.entrance_zoom", "12", { min: 0, max: 32, step: 1 }),
  ...on("select.entrance_preset", "Door", { options: ["Door", "Drive"] }),
  ...on("light.entrance_spotlight", "off"),
  ...on("siren.entrance_siren", "off"),
};
const KEYS = { "camera.entrance_telephoto": "telephoto", "select.entrance_preset": "preset", "light.entrance_spotlight": "spotlight", "siren.entrance_siren": "siren", "number.entrance_zoom": "zoom" };
export const cameraEntities = Object.fromEntries(
  Object.keys(cameraStates)
    .filter((id) => /^(camera|button|number|select|light|siren)\.entrance/.test(id))
    .map((id) => [id, { entity_id: id, device_id: "entrance_camera", platform: "tapo_cameras", translation_key: KEYS[id] || id.split(".entrance_")[1] }]),
);
export const cameraInventory = { ...inventory, roles: { ...inventory.roles, cameras: ["camera.entrance", "camera.entrance_telephoto", "camera.terrace", "camera.garden"] } };

// ── The recordings of the two cameras: a folder per day, a file and its picture per recording ──
export const recordingsInventory = { ...inventory, settings: { ...inventory.settings, recordings: { "camera.entrance": "/media/entrance", "camera.terrace": "/media/terrace" } } };
const FILMED = ["07-48-10_07-49-02", "08-15-30_08-16-05", "08-40-00_08-42-30", "09-05-12_09-05-52"];
const media = (msg) => {
  const cam = msg.media_content_id.split("/")[4];
  const root = `media-source://media_source/local/${cam}`;
  if (cam === "terrace" && msg.type === "media_source/resolve_media") return { url: terrace };
  if (msg.type === "media_source/resolve_media") {
    const x = 34 + ((Number(msg.media_content_id.slice(-6, -4)) * 7) % 60);
    return { url: `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 90"><rect width="160" height="90" fill="#dfe8f0"/><path d="M0 40L34 14L66 40L96 20L160 48V90H0Z" fill="#b9c8d6"/><path d="M0 58H160V90H0Z" fill="#f4f8fb"/><rect x="112" y="26" width="48" height="44" fill="#8a6242"/><rect x="124" y="38" width="16" height="32" fill="#5b3f2b"/><g fill="#44566b"><circle cx="${x}" cy="46" r="4"/><path d="M${x - 6} 76V58q0-7 6-7t6 7V76Z"/></g></svg>`)}` };
  }
  const file = (title, id, more) => ({ title, media_content_id: id, ...more });
  if (msg.media_content_id === root) return { children: [0, 1, 2, 3].map((n) => new Date(NOW - n * 864e5).toISOString().slice(0, 10)).map((day) => file(day, `${root}/${day}`, { can_expand: true, media_class: "directory" })) };
  return { children: (cam === "terrace" ? ["05-20-00_05-21-10", "08-12-00_08-13-10", "08-40-20_08-42-10", "09-05-20_09-06-10"] : FILMED).flatMap((f) => [["mp4", "video"], ["jpg", "image"]].map(([ext, kind]) => file(`${f}.${ext}`, `${msg.media_content_id}/${f}.${ext}`, { can_play: true, media_class: kind }))) };
};

// ── What the panel asks for ──
const OUT = [2, 1, 3, 4, 2, 0, -2, -3, -1, 1, -1, -4, -8, -6, -2, -1, -3, -4, -3, -5, -6, -7, -6, -6];
const LOW = [7.9, 7.7, 7.8, 7.9, 7.8, 7.9, 7.5, 7.3, 7.4, 7.6, 7.4, 7, 6.3, 6.8, 7.1, 7, 6.9, 6.8, 6.9, 6.7, 6.5, 6.3, 6.1, 6.1];
const rows = (list, key) => list.map((v, n) => ({ start: new Date(at(n - list.length + 1)).getTime(), [key]: v }));
export const mockWS = (msg, inv = inventory) => {
  if (msg.type.startsWith("media_source/")) return media(msg);
  switch (msg.type) {
    case "second_home/inventory":
      return inv;
    case "second_home/update_settings":
      return { settings: { ...inv.settings, ...Object.fromEntries(Object.entries(msg).filter(([k]) => k !== "type")) } };
    case "recorder/statistics_during_period": {
      const all = { "sensor.outside": rows(OUT, "min"), "sensor.cellar_temperature": rows(LOW, "min"), "sensor.bedroom_temperature": rows(LOW.map((v) => v + 1.4), "min"), "sensor.energy": rows(LOW.map(() => 1.9), "change"), "sensor.water": rows(LOW.map(() => 0), "change") };
      return Object.fromEntries(Object.entries(all).filter(([id]) => msg.statistic_ids.includes(id)));
    }
    case "call_service":
      return { response: { "weather.pass": { forecast: [0, 1, 2, 3, 4].map((n) => ({ datetime: at(n, 12), condition: n === 3 ? "snowy" : "cloudy", temperature: -2 - n, templow: -8 })) } } };
    default:
      return null;
  }
};
