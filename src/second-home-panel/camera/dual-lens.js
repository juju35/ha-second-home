// ── Dual lens cameras ────────────────────────────────────────────────────────
// Two lenses of one camera (Reolink's Duo, TrackMix, Tapo's C840…), each with its camera entities: one tile, one lens large and
// live, the other one a small still picture over it. Home Assistant 2026.12 gives each lens a child device; before, the
// lenses share the camera's device and their entity ids tell them apart.
import { hcT } from "./helpers.js";
import { hcDeviceEntities, hcIsSnapshot, hcParentDevice, hcStreamKey, hcStreamRank } from "./entity-discovery.js";
import { HC_FRIGATE_DEFAULTS, hcCamera } from "./frigate.js";

// Which lens a camera entity is: { group: the camera's device, n, kind: wide | tele | null, name }, null for an ordinary one
export function hcLensOf(hass, id) {
  const entry = hass?.entities?.[id];
  const device = entry?.device_id;
  if (!device || !id.startsWith('camera.')) return null;
  const dev = hass.devices?.[device];
  const name = dev?.name_by_user || dev?.name || '';
  const kindOf = (text) => (/wide/i.test(text) ? 'wide' : /tele|track/i.test(text) ? 'tele' : null);
  const parent = hcParentDevice(hass, device);
  const nth = parent && (dev.identifiers || []).map((i) => /_lens(\d+)$/.exec(String(i[1]))).find(Boolean);
  if (nth) {
    const kind = kindOf(`${id} ${dev.name || ''}`);
    const whole = hass.devices[parent]?.name || '';
    // Neither word in it: Home Assistant's own name of the lens, in the user's language
    return { group: parent, n: Number(nth[1]), kind, name: kind ? '' : name.replace(whole, '').trim() };
  }
  const own = /_lens_(\d+)(_|$)/.exec(id);
  if (own) return { group: device, n: Number(own[1]), kind: null, name: '' };
  const tkLens = /_lens_(\d+)(_|$)/.exec(entry.translation_key || '');
  if (tkLens) return { group: device, n: Number(tkLens[1]), kind: null, name: '' };
  // A telephoto camera beside the camera's own: Tapo Cameras (telephoto), Reolink's streams (telephoto_*, autotrack_* before)
  if (!['reolink', 'tapo_cameras'].includes(entry.platform)) return null;
  const tele = (e) => /^(telephoto|autotrack)(_|$)/.test(hass.entities[e]?.translation_key || '');
  if (tele(id)) return { group: device, n: 1, kind: 'tele', name: '' };
  return hcDeviceEntities(hass.entities, device).some((e) => e.startsWith('camera.') && tele(e)) ? { group: device, n: 0, kind: 'wide', name: '' } : null;
}

// The cameras of the registry, snapshots aside, read once until it changes: asked at every state of the home
const hcCameraIndex = new WeakMap();
function hcStreamCameras(reg) {
  let ids = hcCameraIndex.get(reg);
  if (!ids) {
    ids = Object.values(reg)
      .filter((e) => e.entity_id.startsWith('camera.') && !e.hidden && !hcIsSnapshot(e.entity_id, e.translation_key))
      .map((e) => e.entity_id);
    hcCameraIndex.set(reg, ids);
  }
  return ids;
}

// The camera entity of the other lens: of the same stream (Clear, Fluent) when it has it, else its most detailed one
function hcOtherLens(hass, id, lens) {
  const reg = hass.entities;
  const rank = hcStreamRank(id, hcStreamKey(reg, id));
  const ids = hcStreamCameras(reg)
    .filter((e) => hass.states?.[e])
    .map((e) => ({ id: e, lens: hcLensOf(hass, e), rank: hcStreamRank(e, hcStreamKey(reg, e)) || 0 }))
    .filter((e) => e.lens?.group === lens.group && e.lens.n !== lens.n);
  const n = Math.min(...ids.map((e) => e.lens.n));
  return ids.filter((e) => e.lens.n === n).sort((a, b) => (b.rank === rank) - (a.rank === rank) || b.rank - a.rank)[0]?.id || null;
}

// The cameras, the two lenses of one as a single entry: { ...the large lens, key and name of the camera, lenses: [first,
// second], big, small }. `second_lens` on a camera: its other lens (a camera entity), or false to leave them apart; found
// by itself otherwise, whether it is listed too or not. `make`: a camera entry from an entity id.
export function hcPairLenses(hass, cams, make = (id) => hcCamera(hass, id, 0, HC_FRIGATE_DEFAULTS)) {
  const out = [];
  const done = new Set();
  const lensOf = new Map(cams.map((c) => [c, hcLensOf(hass, c.native || c.camera)]));
  for (const cam of cams) {
    if (done.has(cam)) continue;
    done.add(cam);
    const asked = cam.secondLens;
    let own = lensOf.get(cam);
    let first = cam;
    let second = null;
    if (typeof asked === 'string') {
      second = cams.find((c) => c.asked === asked) || (hass?.states?.[asked] ? make(asked) : null);
      if (second === cam || (done.has(second) && cams.includes(second))) second = null;
    } else if (asked !== false && own) {
      const other = cams.find((c) => lensOf.get(c)?.group === own.group && lensOf.get(c).n !== own.n);
      if (!other) {
        const id = cam.frigate ? null : hcOtherLens(hass, cam.camera, own);
        second = id ? make(id) : null;
      } else if (!done.has(other) && other.secondLens === undefined) {
        // Both found: the first lens (the wide one) is the large one, whatever their order
        [first, second] = lensOf.get(other).n < own.n ? [other, cam] : [cam, other];
      }
    }
    if (!second) {
      out.push(cam);
      continue;
    }
    done.add(second);
    done.add(first);
    own = lensOf.get(first);
    const theirs = lensOf.get(second) || hcLensOf(hass, second.camera);
    const lens = [hcLensName(own, first, second, 1), hcLensName(theirs, second, first, 2)];
    const both = (k) => [...new Set([...first[k], ...second[k]])];
    const either = (k) => first[k] || second[k];
    const name = hcWholeName(hass, first, own);
    out.push({
      ...first,
      name,
      short: first.short === first.name ? name : first.short,
      motion: both('motion'),
      sound: both('sound'),
      privacy: either('privacy'),
      power: either('power'),
      notify: either('notify'),
      light: either('light'),
      siren: either('siren'),
      track: either('track'),
      lenses: [first, second],
      lensNames: lens,
      big: 0,
    });
  }
  return out;
}

// What is said of a lens: { key, n } for a text, { name } as it is
function hcLensName(lens, cam, other, n) {
  if (lens?.kind) return { key: `lens_${lens.kind}` };
  if (lens?.name) return { name: lens.name };
  return !lens && cam.name && cam.name !== other.name ? { name: cam.name } : { key: 'lens_nth', n };
}
export const hcLensText = (lang, { name, key, n }) => name || hcT(lang, key).replace('{n}', n);

// The camera's own name, not its lens': its parent device's, unless a name was given
function hcWholeName(hass, cam, lens) {
  const entry = hass?.entities?.[cam.camera];
  const dev = hass?.devices?.[entry?.device_id];
  const given = ![dev?.name, hass?.states?.[cam.camera]?.attributes?.friendly_name, cam.asked].includes(cam.name);
  const whole = hass?.devices?.[lens?.group];
  return (!given && (whole?.name_by_user || whole?.name)) || cam.name;
}

// The same entry with its second lens large
export function hcSwapLens(cam) {
  const { key, name, short, motion, sound, privacy, power, notify, light, siren, track, lenses, lensNames } = cam;
  return { ...lenses[1], key, name, short, motion, sound, privacy, power, notify, light, siren, track, lenses, lensNames, big: 1 };
}

// Every camera entry behind the tiles, each lens on its own (recordings, events, stream quality)
export const hcEachLens = (cams) => cams.flatMap((c) => c.lenses || [c]);

// ── What this browser shows of each of them: { swap, fold } by camera entity ──
const HC_LENS_KEY = 'second-home-lenses';
let hcLensKept = null;
export function hcLensView(id, change) {
  if (!hcLensKept) {
    try {
      hcLensKept = JSON.parse(localStorage.getItem(HC_LENS_KEY)) || {};
    } catch (_e) {
      hcLensKept = {};
    }
  }
  if (change) {
    hcLensKept[id] = { ...hcLensKept[id], ...change };
    try {
      localStorage.setItem(HC_LENS_KEY, JSON.stringify(hcLensKept));
    } catch (_e) {
      // storage unavailable: until the page reloads
    }
  }
  return hcLensKept[id] || {};
}

// Under this width, a tile has no room for the small picture: its button alone (the same width in the stylesheet)
export const HC_LENS_ROOM = 340;
const HC_LENS_HOLD_MS = 500;

// The second lens over a tile: a still picture, taken again every `every()` ms while it shows, a button that folds it
// and the pill that is left then.
export class HcLensInset {
  // `on`: { text(key, vars), swap(), fold(folded), url(cam, at), every() }
  constructor(tile, on) {
    this._tile = tile;
    this._on = on;
    this.el = document.createElement('div');
    this.el.className = 'lens2';
    this.el.hidden = true;
    this.el.innerHTML =
      '<span class="inset" data-action="lens_swap" role="button" tabindex="0"><img alt=""><ha-icon icon="mdi:cctv-off"></ha-icon><span class="lname"></span></span>' +
      '<span class="btn lfold" data-action="lens_fold" role="button" tabindex="0"><ha-icon icon="mdi:minus"></ha-icon></span>' +
      '<span class="lpill" data-action="lens_open" role="button" tabindex="0"><ha-icon icon="mdi:camera-switch-outline"></ha-icon><span></span></span>';
    this._img = this.el.querySelector('img');
    for (const type of ['load', 'error']) this._img.addEventListener(type, () => this.el.classList.toggle('ko', type === 'error'));
  }

  get _cam() {
    return this._tile._cam;
  }

  get _small() {
    const cam = this._cam;
    return cam?.lenses ? cam.lenses[1 - cam.big] : null;
  }

  // The words and the state; nothing for a camera with one lens
  render(lang, folded) {
    const cam = this._cam;
    this.el.hidden = !cam.lenses;
    if (!cam.lenses) return;
    const name = hcLensText(lang, cam.lensNames[1 - cam.big]);
    this.el.classList.toggle('folded', !!folded);
    const words = ['lens_swap', 'lens_fold', 'lens_open'].map((key) => hcT(lang, key).replace('{l}', name));
    // Drawn again with the same words: nothing is written
    if (this._said === words.join('|')) return;
    this._said = words.join('|');
    this.el.querySelector('.lname').textContent = name;
    this.el.querySelector('.lpill > span').textContent = name;
    for (const [i, cls] of ['inset', 'lfold', 'lpill'].entries()) {
      const b = this.el.querySelector(`.${cls}`);
      b.title = words[i];
      b.setAttribute('aria-label', b.title);
    }
  }

  // Taken again when it is time; `on`: the tile is on screen. Folded, or without room, nothing is asked.
  sync(on) {
    const small = this._small;
    const shows = on && small && this._img.parentElement.offsetWidth > 0;
    const every = this._on.every();
    if (!shows || !every) {
      clearInterval(this._timer);
      this._timer = null;
    }
    if (!shows) {
      this._at = null;
      return;
    }
    this._at ??= Date.now();
    if (every && !this._timer) {
      this._timer = setInterval(() => {
        // The last one is still on its way (a slow camera)
        if (!this._img.complete) return;
        this._at = Date.now();
        this.sync(this._tile.isConnected);
      }, every);
    }
    const url = this._on.url(small, this._at);
    this.el.classList.toggle('off', !url);
    if (url && this._img.getAttribute('src') !== url) this._img.setAttribute('src', url);
  }

  stop() {
    this.sync(false);
    clearTimeout(this._hold);
  }

  // The pill held: the lenses swap without opening it
  press() {
    this._held = false;
    const abort = new AbortController();
    const end = () => {
      abort.abort();
      clearTimeout(this._hold);
    };
    this._hold = setTimeout(() => {
      this._held = true;
      this._on.swap();
    }, HC_LENS_HOLD_MS);
    for (const type of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(type, end, { signal: abort.signal, capture: true });
  }

  // A tap on the pill: the small picture again, or the other lens where there is no room for it
  open() {
    if (this._held) this._held = false;
    else if (this._tile.clientWidth < HC_LENS_ROOM) this._on.swap();
    else this._on.fold(false);
  }
}
