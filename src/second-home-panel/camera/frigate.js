// ── Frigate ──────────────────────────────────────────────────────────────────
// The `frigate:` options of a wall. player: auto (Home Assistant's player, which the Frigate integration already
// connects to Frigate's go2rtc; Frigate's own sub-stream, sd_stream, for SD), frigate (always Frigate's go2rtc,
// through the integration's proxy) or home_assistant (never). instance: the Frigate client id, when there are
// several; else the camera's own. url: Frigate's address for the "Open in Frigate" button, else the sidebar panel
// of a Frigate app (Frigate, Frigate Proxy…) when there is one. badges: Frigate's detection and recording switches.
import { HC_CAMERA_ON_OFF, hcAutoReply, hcBattery, hcBatteryState, hcDayNight, hcDetect, hcDetectTypes, hcDeviceSd, hcDoorbellChime, hcFloodlightMode, hcKeyed, hcLens, hcLight, hcManualRecord, hcMotion, hcPreSiren, hcPtz, hcReply, hcSibling, hcSiren, hcSleep, hcSound, hcTrack, hcWifiSignal } from "./entity-discovery.js";

export const HC_FRIGATE_DEFAULTS = {
  player: 'auto',
  sd_stream: '{camera}_sub',
  instance: '',
  url: '',
  open_in_frigate: true,
  badges: true,
};
export const HC_PLAYERS = ['auto', 'frigate', 'home_assistant'];
export function hcFrigateConf(config) {
  return Object.assign({}, HC_FRIGATE_DEFAULTS, config?.frigate || {});
}

export function hcIsFrigate(hass, id) {
  const platform = hass?.entities?.[id]?.platform;
  if (platform) return platform === 'frigate';
  const attrs = hass?.states?.[id]?.attributes;
  return !!(attrs?.camera_name && attrs?.client_id);
}

// A name compared without case, accents nor punctuation: "Séjour cam" and "sejour_cam" match.
export const hcKey = (name) =>
  String(name || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '');

// The native camera (Tapo…) of a Frigate camera, whose privacy switch and PTZ buttons it takes: the only camera
// of its area that does not come from Frigate, else the one of its area (or anywhere, without an area) with its name.
// Indexed once per `hass.entities` object, as the device index.
export const hcNativeIndex = new WeakMap();
// Frigate's own name of a camera goes with Frigate: the pairs found while it was there are kept, and none is said
// missing for good while it is not.
export const hcNativeSeen = new Map();
export function hcNative(hass, id) {
  const reg = hass?.entities;
  if (!reg) return null;
  let index = hcNativeIndex.get(reg);
  if (!index) {
    index = new Map();
    hcNativeIndex.set(reg, index);
  }
  if (index.has(id)) return index.get(id);
  // A child device (Home Assistant 2026.12) without an area of its own: its parent's
  const devArea = (d) => d?.area_id || hass.devices?.[d?.parent_device_id]?.area_id;
  const area = (e) => e?.area_id || devArea(hass.devices?.[e?.device_id]) || null;
  const name = (e) => {
    const dev = hass.devices?.[e?.device_id];
    return e?.name || dev?.name_by_user || dev?.name || hass.states?.[e?.entity_id]?.attributes?.friendly_name || e?.entity_id;
  };
  const own = reg[id];
  const up = !!hass.states?.[id] && hass.states[id].state !== 'unavailable';
  const natives = Object.values(reg).filter(
    (e) =>
      e.entity_id.startsWith('camera.') &&
      e.platform !== 'frigate' &&
      !e.hidden &&
      !/_sd_stream$/.test(e.entity_id) &&
      hass.states?.[e.entity_id],
  );
  const where = area(own);
  const sameArea = where ? natives.filter((e) => area(e) === where) : [];
  let found = sameArea.length === 1 ? sameArea[0] : null;
  if (!found) {
    const among = sameArea.length ? sameArea : natives;
    // Frigate's name, then the entity's id, which comes from it, then its name in Home Assistant
    for (const own_ of [hass.states?.[id]?.attributes?.camera_name, up ? null : hcNativeSeen.get(id), id.replace(/^camera\./, ''), name(own)]) {
      const named = own_ ? among.filter((e) => e.entity_id === own_ || hcKey(name(e)) === hcKey(own_)) : [];
      if (named.length !== 1) continue;
      found = named[0];
      break;
    }
  }
  const native = found ? found.entity_id : null;
  if (native && up) hcNativeSeen.set(id, native);
  if (up) index.set(id, native);
  return native;
}

// A camera entry, completed from its device: SD stream, privacy switch and PTZ buttons. A Frigate camera takes them
// from its native camera (controls_from, found by hcNative unless set), and its SD stream from Frigate. While Frigate
// is unavailable (`down`), its native camera plays in its place.
// `listed`: the cameras shown beside it, whose stream it does not play a second time.
export function hcCamera(hass, raw, index, fc = HC_FRIGATE_DEFAULTS, listed = null) {
  const cam = typeof raw === 'string' ? { camera: raw } : Object.assign({}, raw);
  const asked = cam.camera || cam.entity || '';
  const st = hass?.states?.[asked];
  const frigate = !!asked && hcIsFrigate(hass, asked);
  // Where the controls are: the camera itself, or (Frigate) its native camera
  const ctl = (cam.controls_from === false ? null : cam.controls_from || (frigate ? hcNative(hass, asked) : null)) || asked;
  const off = (e) => !hass?.states?.[e] || hass.states[e].state === 'unavailable';
  const down = frigate && !!st && off(asked);
  const stands = down && ctl !== asked && !off(ctl) && !listed?.has(ctl);
  const id = stands ? ctl : asked;
  // Its own SD stream comes from Frigate too
  if (stands && cam.sd) delete cam.sd;
  let sd = cam.sd;
  if (sd === undefined && /_hd_stream$/.test(id)) {
    const guess = id.replace(/_hd_stream$/, '_sd_stream');
    if (hass?.states?.[guess]) sd = guess;
  }
  // A stream of a device that has lighter ones (Reolink Clear → Fluent, UniFi High → Low, ONVIF mainstream → substream)
  if (sd === undefined) sd = hcDeviceSd(hass, id) || undefined;
  // Tapo Cameras (ha-tapo) names it switch.*_privacy_mode
  // Without a privacy switch, a camera that can be turned off (Arlo, Netatmo) is its own privacy control
  // (not a Frigate camera: turning it off only pauses Frigate's detection)
  const privacy =
    cam.privacy === false
      ? null
      : cam.privacy ||
        hcSibling(hass, ctl, 'switch', '_privacy') ||
        hcSibling(hass, ctl, 'switch', '_privacy_mode') ||
        (!frigate && st && (Number(st.attributes?.supported_features) & HC_CAMERA_ON_OFF) ? id : null);
  // Tapo Cameras (ha-tapo): one camera entity whose stream is chosen by its select.*_stream_quality (hd / sd),
  // instead of an SD camera entity next to the HD one. Not for a Frigate camera: Frigate reads the camera itself.
  const quality = sd || (frigate && !stands) ? null : hcSibling(hass, id, 'select', '_stream_quality') || null;
  const name = cam.name || st?.attributes.friendly_name || asked;
  const player = stands ? 'home_assistant' : HC_PLAYERS.includes(cam.player) ? cam.player : HC_PLAYERS.includes(fc.player) ? fc.player : 'auto';
  const fname = st?.attributes?.camera_name || asked.replace(/^camera\./, '');
  let motion = hcMotion(hass, cam, id);
  // Frigate's sensors are gone with it
  if (stands && cam.motion !== false && motion.every(off)) motion = hcMotion(hass, {}, ctl);
  return {
    key: cam.id || asked.replace(/^camera\./, '') || `camera_${index}`,
    camera: id,
    // The camera asked for, the one it reads, and whether Frigate is unavailable
    asked: asked,
    native: ctl,
    down: down,
    sd: sd || null,
    name: name,
    short: cam.short_name || name,
    privacy: privacy,
    quality: quality,
    power: cam.power || null,
    // Its detection notifications switch: a bell badge, which never hides the camera
    notify: cam.notify || null,
    ptz: hcPtz(hass, cam, ctl, frigate ? asked : null),
    lens: hcLens(hass, cam, ctl, frigate ? asked : null),
    // A preset select of the camera's device (Reolink: select.*_ptz_preset, Tapo: Cameras Control's
    // select.*_move_to_preset), shown with the pan & tilt arrows
    preset:
      cam.preset === false
        ? null
        : cam.preset ||
          hcSibling(hass, ctl, 'select', '_ptz_preset') ||
          hcSibling(hass, ctl, 'select', '_move_to_preset') ||
          // Tapo Cameras (ha-tapo): its translation key preset only, not any select whose id ends in _preset
          hcKeyed(hass, ctl, 'select', 'preset') ||
          null,
    motion: motion.length || ctl === id ? motion : hcMotion(hass, {}, ctl),
    detect: hcDetect(hass, cam, ctl),
    detectTypes: hcDetectTypes(hass, cam, ctl),
    reply: hcReply(hass, cam, ctl),
    battery: hcBattery(hass, cam, ctl),
    batteryState: hcBatteryState(hass, cam, ctl),
    sleep: hcSleep(hass, cam, ctl),
    mrec: hcManualRecord(hass, cam, ctl),
    dayNight: hcDayNight(hass, cam, ctl),
    floodlightMode: hcFloodlightMode(hass, cam, ctl),
    preSiren: hcPreSiren(hass, cam, ctl),
    wifiSignal: hcWifiSignal(hass, cam, ctl),
    autoReply: hcAutoReply(hass, cam, ctl),
    chime: hcDoorbellChime(hass, cam, ctl),
    // Its sound detections (Tapo baby camera: crying) and its lamp (night light, spotlight, floodlight)
    sound: hcSound(hass, cam, ctl),
    light: hcLight(hass, cam, ctl),
    // Its alarm and its auto-tracking switch (Tapo C225…)
    siren: hcSiren(hass, cam, ctl),
    track: hcTrack(hass, cam, ctl),
    player: player,
    // Frigate: its camera name and instance (the integration's proxy), and its SD stream when there is no SD entity
    // The thumbnail and clip proxies need the instance in their path: Frigate's default client id when unknown
    frigate: frigate ? { name: fname, instance: fc.instance || st?.attributes?.client_id || 'frigate' } : null,
    // Frigate's detection and recording switches of the camera (frigate.badges)
    switches:
      frigate && fc.badges !== false
        ? [
            ['fdetect', hcSibling(hass, asked, 'switch', '_detect')],
            ['frec', hcSibling(hass, asked, 'switch', '_recordings')],
          ].filter(([, e]) => e)
        : [],
    sdStream: frigate && !sd && player !== 'home_assistant' && fc.sd_stream ? String(fc.sd_stream).replace('{camera}', fname) : null,
    // The other lens of a dual lens camera (dual-lens.js): an entity, false to leave it apart, undefined: found
    secondLens: cam.second_lens === false || cam.second_lens === 'none' ? false : cam.second_lens && cam.second_lens !== 'auto' ? String(cam.second_lens) : undefined,
  };
}

// A Frigate camera's player source: Frigate's go2rtc through the integration's proxy, for its SD sub-stream (auto),
// or for every stream (player: frigate). Null: Home Assistant's own player.
export function hcFrigateSource(cam, hd) {
  if (!cam.frigate || cam.player === 'home_assistant') return null;
  let stream = null;
  if (!hd && cam.sdStream) stream = cam.sdStream;
  else if (cam.player === 'frigate') stream = cam.frigate.name;
  if (!stream) return null;
  const path = `/api/frigate/${cam.frigate.instance ? `${encodeURIComponent(cam.frigate.instance)}/` : ''}webrtc/api/ws`;
  return { key: `${path}?src=${stream}`, path: path, stream: stream };
}
