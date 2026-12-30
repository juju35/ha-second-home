// ── Entity discovery ─────────────────────────────────────────────────────────
// The registry is indexed by device once per `hass.entities` object (it only changes with the registry).
import { HC_PTZ_DIRS } from "./helpers.js";

export const hcDeviceIndex = new WeakMap();
export function hcDeviceEntities(reg, device) {
  let index = hcDeviceIndex.get(reg);
  if (!index) {
    index = new Map();
    for (const e of Object.values(reg)) {
      if (!e.device_id) continue;
      if (!index.has(e.device_id)) index.set(e.device_id, []);
      index.get(e.device_id).push(e.entity_id);
    }
    hcDeviceIndex.set(reg, index);
  }
  return index.get(device) || [];
}

// The device a child device belongs to (Home Assistant 2026.12: a lens of a dual lens camera), whose lamp, siren, privacy
// switch and sensors are the child's too
export const hcParentDevice = (hass, device) => hass?.devices?.[device]?.parent_device_id || null;
function hcOwnOrParent(hass, cameraId, find) {
  const reg = hass?.entities;
  const device = reg?.[cameraId]?.device_id;
  if (!device) return undefined;
  const parent = hcParentDevice(hass, device);
  return find(hcDeviceEntities(reg, device)) || (parent ? find(hcDeviceEntities(reg, parent)) : undefined);
}

// An entity of the camera's device whose id ends with `suffix` (Tapo: switch.*_privacy, button.*_move_left), or
// whose translation key is that suffix: integrations that name their entities in the user's language (Tapo Cameras:
// button.salon_gauche is the move_left button) only keep the English key in the registry.
export function hcSibling(hass, cameraId, domain, suffix) {
  const key = suffix.replace(/^_/, '');
  return hcFound(hass, cameraId, suffix, domain, () =>
    hcOwnOrParent(hass, cameraId, (all) => {
      const ids = all.filter((id) => id.startsWith(`${domain}.`));
      return ids.find((id) => id.endsWith(suffix)) || ids.find((id) => hass.entities[id]?.translation_key === key);
    }),
  );
}

// What the registries alone tell is looked for once: Home Assistant sends every state change of the home, the registries
// only when they change.
const hcFoundIn = new WeakMap();
// Maps in maps, never a key put together: that would cost more than the search in a small home.
const hcMapIn = (map, key) => map.get(key) || map.set(key, new Map()).get(key);
export function hcFound(hass, cameraId, what, domain, find) {
  const reg = hass?.entities;
  if (!reg) return find();
  let kept = hcFoundIn.get(reg);
  if (!kept || kept.devices !== hass.devices) {
    kept = { devices: hass.devices, map: new Map() };
    hcFoundIn.set(reg, kept);
  }
  const map = hcMapIn(hcMapIn(kept.map, cameraId), what);
  let found = map.get(domain);
  if (found === undefined) {
    found = find() ?? null;
    map.set(domain, found);
  }
  return found ?? undefined;
}

// An entity of the camera's device by its translation key alone (for keys too common to match on the entity id)
export function hcKeyed(hass, cameraId, domain, key) {
  return hcOwnOrParent(hass, cameraId, (ids) => ids.find((id) => id.startsWith(`${domain}.`) && hass.entities[id]?.translation_key === key));
}

// True when an event path goes through one of the card's own controls (privacy toggle, HD/SD switch,
// tile buttons, including the one covering the image that opens the camera).
export function hcOwnControl(path) {
  return path.some((n) => n.dataset?.toggle || n.dataset?.quality || n.dataset?.action);
}

// "16:9", "4/3" or 1.5 as a width / height ratio; 16:9 when missing or invalid.
export function hcRatio(value) {
  if (typeof value === 'number' && value > 0) return value;
  const m = /^\s*(\d+(?:\.\d+)?)\s*[:/x]\s*(\d+(?:\.\d+)?)\s*$/.exec(String(value || ''));
  const r = m ? Number(m[1]) / Number(m[2]) : Number(value);
  return Number.isFinite(r) && r > 0 ? r : 16 / 9;
}

// Home Assistant's own live player (WebRTC through go2rtc, HLS or MJPEG, whichever the camera offers).
// It ships with the picture cards, which are loaded on demand: building one loads it.
export let hcStreamLoad = null;
export function hcLoadStream(entity) {
  if (customElements.get('ha-camera-stream')) return Promise.resolve();
  if (!hcStreamLoad) {
    hcStreamLoad = (async () => {
      const helpers = window.loadCardHelpers ? await window.loadCardHelpers() : null;
      if (!helpers) throw new Error('loadCardHelpers unavailable');
      helpers.createCardElement({ type: 'picture-entity', entity: entity, camera_view: 'live' });
      // whenDefined never rejects: time out so a failed load rearms hcStreamLoad instead of hanging forever.
      let timer;
      try {
        await Promise.race([
          customElements.whenDefined('ha-camera-stream'),
          new Promise((_, reject) => {
            timer = setTimeout(() => reject(new Error('ha-camera-stream not loaded')), 15000);
          }),
        ]);
      } finally {
        clearTimeout(timer);
      }
    })().catch((err) => {
      hcStreamLoad = null; // the next hass update tries again
      throw err;
    });
  }
  return hcStreamLoad;
}

// PTZ buttons as { left, right, up, down }: a prefix ("button.x_move" + "_left"…), an object, or found on the device
// (`auto`, or `buttons`). `frigate`: Frigate's frigate.ptz action on the Frigate camera `frigateId`, as
// { service: 'frigate', left: frigateId, … } (the camera moves from the press until the release).
export function hcPtz(hass, cam, cameraId, frigateId) {
  const ptz = cam.ptz;
  if (ptz === false || ptz === 'none') return null;
  if (ptz === 'frigate') {
    if (!frigateId) return null;
    const out = { service: 'frigate' };
    for (const d of HC_PTZ_DIRS) out[d] = frigateId;
    return out;
  }
  // ONVIF: its onvif.ptz action on the camera itself, moving from the press until the release
  if (ptz === 'onvif') {
    const out = { service: 'onvif' };
    for (const d of HC_PTZ_DIRS) out[d] = cameraId;
    return out;
  }
  if (!ptz || ptz === 'auto' || ptz === 'buttons') {
    // Each direction on its own: translated entity ids share no prefix (Tapo Cameras: *_gauche, *_monter…).
    // move_* (Tapo), else ptz_* (Reolink, EZVIZ); a ptz_stop button makes the moves continuous until it is pressed.
    for (const prefix of ['move', 'ptz']) {
      const found = {};
      for (const d of HC_PTZ_DIRS) {
        const id = hcSibling(hass, cameraId, 'button', `_${prefix}_${d}`);
        if (id) found[d] = id;
      }
      if (!(found.left || found.right || found.up || found.down)) continue;
      const stop = hcSibling(hass, cameraId, 'button', `_${prefix}_stop`);
      if (stop) found.stop = stop;
      const guard = hcSibling(hass, cameraId, 'button', '_guard_go_to');
      if (guard) found.guard = guard;
      const patrol = hcSibling(hass, cameraId, 'switch', '_ptz_patrol');
      if (patrol) found.patrol = patrol;
      return found;
    }
    return null;
  }
  if (typeof ptz === 'string') {
    const out = {};
    for (const d of HC_PTZ_DIRS) out[d] = `${ptz}_${d}`;
    return out;
  }
  return ptz;
}

// The optical zoom: the lens itself moves, unlike the digital zoom of the image. `{ level }`: a `number` holding the zoom
// (Reolink's zoom, UniFi Protect's zoom level); `{ in, out, stop }`: buttons, continuous with a stop (Reolink's ptz_zoom_*,
// off by default in Home Assistant); `{ service, entity }`: onvif.ptz or frigate.ptz, on demand only (nothing says whether
// the camera has a zoom). The number comes first: it tells where the zoom is. `ptz: false` drops it too, unless set.
export function hcLens(hass, cam, cameraId, frigateId) {
  const set = cam.optical_zoom;
  if (set === false || set === 'none') return null;
  if (set === 'onvif') return { service: 'onvif', entity: cameraId };
  if (set === 'frigate') return frigateId ? { service: 'frigate', entity: frigateId } : null;
  if (typeof set === 'string' && /^(input_)?number\./.test(set)) return { level: set };
  if (typeof set === 'string' && set.startsWith('button.')) {
    const stop = hcSibling(hass, `${set}_in`, 'button', '_ptz_stop');
    return { in: `${set}_in`, out: `${set}_out`, ...(stop ? { stop } : {}) };
  }
  if (set && typeof set === 'object') return set;
  if (cam.ptz === false || cam.ptz === 'none') return null;
  const reg = hass?.entities;
  const device = reg?.[cameraId]?.device_id;
  // Never a digital zoom, which may sit beside the lens' own
  const own = device ? hcFound(hass, cameraId, 'lens', '', () => hcDeviceEntities(reg, device).filter((id) => !/digital_zoom/.test(`${id} ${reg[id]?.translation_key}`))) : [];
  const find = (domain, ...keys) => own.find((id) => id.startsWith(`${domain}.`) && keys.some((k) => id.endsWith(`_${k}`) || reg[id]?.translation_key === k));
  const level = find('number', 'zoom', 'zoom_level');
  if (level) return { level };
  const found = { in: find('button', 'ptz_zoom_in', 'zoom_in'), out: find('button', 'ptz_zoom_out', 'zoom_out') };
  if (!found.in || !found.out) return null;
  const stop = hcSibling(hass, cameraId, 'button', '_ptz_stop');
  if (stop) found.stop = stop;
  return found;
}

// The binary sensors of the camera's device, and of the one it belongs to (none without a device)
export function hcDeviceSensors(hass, cameraId) {
  const reg = hass?.entities;
  const device = reg?.[cameraId]?.device_id;
  return [device, hcParentDevice(hass, device)].filter(Boolean).flatMap((d) => hcDeviceEntities(reg, d).filter((id) => id.startsWith('binary_sensor.')));
}

// Motion sensors of the camera's device: binary sensors whose device class or id says motion, occupancy or person
// (Tapo: binary_sensor.*_motion, *_person_detection). An entity id or a list in the config replaces the lookup.
export const HC_MOTION_CLASSES = ['motion', 'occupancy', 'presence'];
export const HC_MOTION_KEYS = ['motion', 'person'];
export function hcMotion(hass, cam, cameraId) {
  if (cam.motion === false) return [];
  if (cam.motion) return [].concat(cam.motion);
  const reg = hass?.entities;
  const sensors = hcDeviceSensors(hass, cameraId);
  // Integrations that give translation keys (Tapo Cameras, whose ids are in the user's language): motion and person
  // only, not its vehicle, pet or line-crossing detections that share the motion device class
  const keyed = sensors.filter((id) => HC_MOTION_KEYS.includes(reg[id]?.translation_key));
  if (keyed.length) return keyed;
  return sensors.filter(
    (id) => HC_MOTION_CLASSES.includes(hass.states?.[id]?.attributes?.device_class) || /(motion|occupancy|person)/.test(id),
  );
}

// AI & perimeter detections of the camera's device (Reolink: intrusion, crossline, linger, face, person, package…).
// Kept separate from hcMotion so existing motion rules (e.g. Tapo) stay unchanged.
export const HC_DETECT_KEYS = [
  'visitor',
  'intrusion_person', 'intrusion_vehicle', 'intrusion_dog_cat',
  'crossline_person', 'crossline_vehicle', 'crossline_dog_cat',
  'linger_person', 'linger_vehicle', 'linger_dog_cat',
  'taken_item', 'forgotten_item',
  'face', 'person', 'package', 'vehicle', 'non-motor_vehicle', 'pet', 'animal',
];
export const HC_DETECT_ICONS = {
  visitor: 'mdi:doorbell-video',
  intrusion: 'mdi:shield-alert-outline',
  crossline: 'mdi:shield-alert-outline',
  linger: 'mdi:timer-alert-outline',
  taken_item: 'mdi:package-variant-remove',
  forgotten_item: 'mdi:package-variant-closed-plus',
  face: 'mdi:face-recognition',
  person: 'mdi:walk',
  package: 'mdi:package-variant-closed',
  vehicle: 'mdi:car',
  'non-motor_vehicle': 'mdi:bicycle',
  pet: 'mdi:paw',
  animal: 'mdi:paw',
  motion: 'mdi:motion-sensor',
};
export const HC_DETECT_SUB_ICONS = {
  dog: 'mdi:dog',
  cat: 'mdi:cat',
  motorcycle: 'mdi:motorbike',
  motorbike: 'mdi:motorbike',
  bicycle: 'mdi:bicycle',
  truck: 'mdi:truck',
  pickup: 'mdi:truck',
  bus: 'mdi:bus',
};
export function hcDetectTypes(hass, cam, cameraId) {
  if (cam.motion === false) return null;
  const out = {};
  for (const k of ['person', 'animal', 'vehicle']) {
    const id = hcSibling(hass, cameraId, 'sensor', `_${k}_type`);
    if (id) out[k] = id;
  }
  return Object.keys(out).length ? out : null;
}
export function hcDetectSub(hass, detectTypes, kind) {
  if (!detectTypes) return null;
  const group = kind === 'pet' || kind === 'animal' ? 'animal' : kind === 'vehicle' || kind === 'non-motor_vehicle' ? 'vehicle' : kind === 'person' || kind === 'face' ? 'person' : null;
  const id = group && detectTypes[group];
  const raw = id ? hass?.states?.[id]?.state : null;
  if (!raw || /^(unknown|unavailable|none)$/i.test(raw)) return null;
  const key = String(raw).trim().toLowerCase();
  return { key, text: String(raw).trim(), icon: HC_DETECT_SUB_ICONS[key] || null };
}
const hcDetectNorm = (k) => String(k || '').replace(/^((?:intrusion|crossline|linger)_(?:person|vehicle|dog_cat))_\d+$/, '$1');
export function hcDetectKind(hass, id) {
  const key = hcDetectNorm(hass?.entities?.[id]?.translation_key || '');
  if (HC_DETECT_ICONS[key]) return key;
  const prefix = /^(intrusion|crossline|linger)_/.exec(key)?.[1];
  if (prefix) return prefix;
  const clean = String(id).replace(/_\d+$/, '');
  return HC_DETECT_KEYS.find((k) => clean.endsWith(`_${k}`))?.replace(/^(intrusion|crossline|linger)_.*$/, '$1') || 'motion';
}
export function hcDetect(hass, cam, cameraId) {
  if (cam.motion === false) return [];
  const reg = hass?.entities;
  return hcFound(hass, cameraId, 'detect', '', () => {
    const rank = (id) => HC_DETECT_KEYS.indexOf(hcDetectNorm(reg?.[id]?.translation_key));
    return hcDeviceSensors(hass, cameraId).filter((id) => rank(id) >= 0).sort((a, b) => rank(a) - rank(b));
  });
}

// Reolink doorbell quick reply select, battery level/state sensors, sleep state sensor and live controls.
export function hcReply(hass, cam, cameraId) {
  if (cam.reply === false) return null;
  return cam.reply || hcSibling(hass, cameraId, 'select', '_play_quick_reply_message') || null;
}
export function hcBattery(hass, cam, cameraId) {
  if (cam.battery === false) return null;
  if (cam.battery) return cam.battery;
  return (
    hcOwnOrParent(hass, cameraId, (ids) =>
      ids.find((id) => id.startsWith('sensor.') && hass.states?.[id]?.attributes?.device_class === 'battery'),
    ) || null
  );
}
export function hcSleep(hass, cam, cameraId) {
  if (cam.sleep === false) return null;
  return cam.sleep || hcSibling(hass, cameraId, 'binary_sensor', '_sleep') || null;
}
export function hcBatteryState(hass, cam, cameraId) {
  if (cam.battery_state === false) return null;
  return cam.battery_state || hcSibling(hass, cameraId, 'sensor', '_battery_state') || null;
}
export function hcManualRecord(hass, cam, cameraId) {
  if (cam.manual_record === false) return null;
  return cam.manual_record || hcSibling(hass, cameraId, 'switch', '_manual_record') || null;
}
export function hcDayNight(hass, cam, cameraId) {
  if (cam.day_night === false) return null;
  return cam.day_night || hcSibling(hass, cameraId, 'select', '_day_night_mode') || null;
}
export function hcFloodlightMode(hass, cam, cameraId) {
  if (cam.floodlight_mode === false) return null;
  return cam.floodlight_mode || hcSibling(hass, cameraId, 'select', '_floodlight_mode') || null;
}
export function hcPreSiren(hass, cam, cameraId) {
  if (cam.pre_siren === false) return null;
  return cam.pre_siren || hcSibling(hass, cameraId, 'button', '_pre_siren') || null;
}
export function hcWifiSignal(hass, cam, cameraId) {
  if (cam.wifi_signal === false) return null;
  return cam.wifi_signal || hcSibling(hass, cameraId, 'sensor', '_wifi_signal') || null;
}
export function hcAutoReply(hass, cam, cameraId) {
  if (cam.auto_reply === false) return null;
  return cam.auto_reply || hcSibling(hass, cameraId, 'select', '_auto_quick_reply_message') || null;
}
export function hcDoorbellChime(hass, cam, cameraId) {
  if (cam.chime === false) return null;
  return cam.chime || hcSibling(hass, cameraId, 'switch', '_doorbell_button_sound') || null;
}

// Sound detections of the camera's device (Tapo Cameras: baby crying, barking, meowing, glass breaking; Reolink: cry):
// binary sensors whose translation key names one, else whose device class is `sound`. An entity id or a list in the
// config replaces the lookup, `false` drops them. Each one puts its own mark on the image while it is on.
export const HC_SOUND_KEYS = ['baby_cry', 'bark', 'meow', 'glass_break'];
export const HC_SOUND_ALIASES = { cry: 'baby_cry' };
export const HC_SOUND_ICONS = { baby_cry: 'mdi:baby-face-outline', bark: 'mdi:dog', meow: 'mdi:cat', glass_break: 'mdi:glass-fragile' };
const hcSoundKey = (key) => HC_SOUND_ALIASES[key] || key;
export function hcSound(hass, cam, cameraId) {
  if (cam.sound === false) return [];
  if (cam.sound) return [].concat(cam.sound);
  const reg = hass?.entities;
  const sensors = hcDeviceSensors(hass, cameraId);
  const keyed = sensors.filter((id) => HC_SOUND_KEYS.includes(hcSoundKey(reg[id]?.translation_key)));
  if (keyed.length) return keyed;
  return sensors.filter((id) => hass.states?.[id]?.attributes?.device_class === 'sound');
}
// What a sound sensor hears, for its mark and the header: its translation key, else a word of its entity id.
export function hcSoundKind(hass, id) {
  const key = hcSoundKey(hass?.entities?.[id]?.translation_key);
  if (HC_SOUND_KEYS.includes(key)) return key;
  return HC_SOUND_KEYS.find((k) => String(id).includes(k)) || 'sound';
}

// The camera's lamp (Tapo Cameras: a baby camera's night light, a spotlight or a floodlight): a `light` of its device,
// toggled by a button on the image. An entity id in the config replaces the lookup, `false` drops it.
export const HC_LIGHT_KEYS = ['night_light', 'spotlight', 'floodlight'];
export const HC_LIGHT_ICONS = { night_light: 'mdi:lightbulb-night', spotlight: 'mdi:spotlight-beam', floodlight: 'mdi:light-flood-down', lamp: 'mdi:lightbulb' };
export function hcLight(hass, cam, cameraId) {
  if (cam.light === false) return null;
  if (cam.light) return cam.light;
  for (const key of HC_LIGHT_KEYS) {
    const id = hcSibling(hass, cameraId, 'light', `_${key}`);
    if (id) return id;
  }
  return null;
}
export function hcLightKind(hass, id) {
  const key = hass?.entities?.[id]?.translation_key;
  if (HC_LIGHT_KEYS.includes(key)) return key;
  // Any other light (one of the config's own): a plain lamp
  return HC_LIGHT_KEYS.find((k) => String(id).endsWith(k)) || 'lamp';
}

// The camera's alarm (Tapo Cameras: its sound and light siren) and its auto-tracking switch (the camera follows what
// moves), each a button on the image. An entity id in the config replaces the lookup, `false` drops it.
export function hcSiren(hass, cam, cameraId) {
  if (cam.siren === false) return null;
  return cam.siren || hcSibling(hass, cameraId, 'siren', '_siren') || null;
}
export function hcTrack(hass, cam, cameraId) {
  if (cam.track === false) return null;
  return cam.track || hcSibling(hass, cameraId, 'switch', '_auto_track') || hcSibling(hass, cameraId, 'switch', '_auto_tracking') || null;
}
export function hcStorage(hass, cam, cameraId) {
  if (cam.storage === false) return null;
  return cam.storage || hcSibling(hass, cameraId, 'sensor', '_sd_storage') || hcSibling(hass, cameraId, 'sensor', '_hdd_storage') || null;
}

// Streams of one device (Reolink: Fluent, Balanced, Clear; UniFi Protect: High, Medium, Low; ONVIF: profiles):
// how detailed a stream camera is, from its translation key or the words of its entity id (3: main, 2: medium, 1: sub),
// null when it does not say. ONVIF profiles: the lower the number, the more detailed. Same rule as the server's discovery.
export const HC_STREAM_RANKS = { clear: 3, high: 3, main: 3, mainstream: 3, hd: 3, balanced: 2, medium: 2, fluent: 1, low: 1, sub: 1, substream: 1, sd: 1 };
// Translation keys also carry `ext` (Reolink's balanced stream), kept out of HC_STREAM_RANKS so French `*_ext` ids stay apart.
export const HC_STREAM_KEY_RANKS = { ...HC_STREAM_RANKS, ext: 2 };
export const HC_SNAPSHOT_KEYS = ['snapshots_', 'telephoto_snapshots_', 'autotrack_snapshots_'];
export const hcIsSnapshot = (id, tkey) => String(id).includes('snapshot') || (!!tkey && HC_SNAPSHOT_KEYS.some((p) => tkey.startsWith(p)));
export function hcStreamRank(id, tkey = null) {
  if (tkey) {
    const tkRanks = String(tkey).split('_').map((w) => HC_STREAM_KEY_RANKS[w]).filter(Boolean);
    if (tkRanks.length) return Math.max(...tkRanks);
  }
  const words = String(id).split('.').pop().split('_');
  const ranks = words.map((w) => HC_STREAM_RANKS[w]).filter(Boolean);
  if (ranks.length) return Math.max(...ranks);
  for (let i = 0; i < words.length; i++) {
    if (!words[i].startsWith('profile')) continue;
    const n = words[i].slice(7) || words[i + 1] || '';
    if (/^\d+$/.test(n)) return Math.max(1, 3 - Number(n));
  }
  return null;
}
// A stream camera's key without its stream words: the streams of one camera share it (garden_clear,
// garden_fluent; main_lens_0, sub_lens_0: tk:lens_0), an NVR's channels do not (main_gate, back_low_wall),
// nor the lenses of a camera (garden_clear_lens_0)
export const hcStreamBase = (id, tkey = null) => {
  if (tkey) {
    const tkWords = String(tkey).split('_');
    if (tkWords.some((w) => HC_STREAM_KEY_RANKS[w])) return `tk:${tkWords.filter((w) => !HC_STREAM_KEY_RANKS[w]).join('_')}`;
  }
  return String(id)
    .split('.')
    .pop()
    .split('_')
    .filter((w, i, all) => !HC_STREAM_RANKS[w] && !w.startsWith('profile') && (!/^\d+$/.test(w) || all[i - 1] === 'lens'))
    .join('_');
};
// The translation key its stream is read from: none when another stream of its device has the same one, as those of an NVR
// would (their entity ids tell them apart). Read once until the registry changes.
const hcSharedKeys = new WeakMap();
export function hcStreamKey(reg, id) {
  const { device_id: device, translation_key: tkey } = reg?.[id] || {};
  if (!device || !tkey) return tkey || null;
  let shared = hcSharedKeys.get(reg);
  if (!shared) hcSharedKeys.set(reg, (shared = new Map()));
  if (!shared.has(device)) {
    const keys = hcDeviceEntities(reg, device)
      .filter((e) => e.startsWith('camera.') && !reg[e].hidden && !hcIsSnapshot(e, reg[e].translation_key))
      .map((e) => reg[e].translation_key)
      .filter((k) => k?.split('_').some((w) => HC_STREAM_KEY_RANKS[w]));
    shared.set(device, new Set(keys).size < keys.length);
  }
  return shared.get(device) ? null : tkey;
}
// The lightest stream of a camera's device, when the camera is its most detailed one (snapshot cameras aside)
export function hcDeviceSd(hass, id) {
  const reg = hass?.entities;
  const device = reg?.[id]?.device_id;
  const tkey = hcStreamKey(reg, id);
  const rank = hcStreamRank(id, tkey);
  if (!device || rank === null) return null;
  const base = hcStreamBase(id, tkey);
  const others = hcDeviceEntities(reg, device).filter(
    (e) => e !== id && e.startsWith('camera.') && !hcIsSnapshot(e, reg[e]?.translation_key) && hass.states?.[e] && hcStreamBase(e, hcStreamKey(reg, e)) === base,
  );
  let best = null;
  for (const e of others) {
    const r = hcStreamRank(e, hcStreamKey(reg, e));
    if (r === null || r >= rank) {
      if (r !== null && r > rank) return null; // not the most detailed stream
      continue;
    }
    if (!best || r < best.r) best = { e, r };
  }
  return best ? best.e : null;
}

// A camera is hidden when its privacy switch is on (or, a camera as its own privacy control, while it is off), or
// its power switch is off.
export function hcHidden(hass, cam) {
  const st = (id) => (id ? hass?.states?.[id]?.state : undefined);
  const privacy = cam.privacy && (cam.privacy.startsWith('camera.') ? st(cam.privacy) === 'off' : st(cam.privacy) === 'on');
  return !!(privacy || (cam.power && st(cam.power) === 'off'));
}
export const HC_CAMERA_ON_OFF = 1; // CameraEntityFeature.ON_OFF
