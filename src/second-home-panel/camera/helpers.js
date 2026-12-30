// Helpers of the camera wall, and the in-place update the panel draws its pages with too.

/** A camera string of the panel's strings (its `cam_*` keys), with its {placeholders} filled in. */
export function hcT(strings, key, vars) {
  let s = String(strings?.[`cam_${key}`] ?? key);
  for (const v of Object.keys(vars || {})) s = s.replace(`{${v}}`, vars[v]);
  return s;
}

// In-place update of a part of the shadow DOM: the nodes that stay keep their place, so a new state (a
// motion, a door) never rebuilds the pictures and the icons, and the running animations go on. Nodes are matched by position and tag; attributes and text are patched.
export const hcPatchAttrs = (cur, next) => {
  for (const { name } of [...cur.attributes]) if (!next.hasAttribute(name)) cur.removeAttribute(name);
  for (const { name, value } of next.attributes) if (cur.getAttribute(name) !== value) cur.setAttribute(name, value);
};
export const hcPatchChildren = (cur, next) => {
  const fresh = [...next.childNodes];
  fresh.forEach((n, i) => {
    const o = cur.childNodes[i];
    // An element that draws itself (a camera wall): kept as it is while its key stays the same
    if (n.dataset?.keep && o?.dataset?.keep === n.dataset.keep) return;
    if (!o || o.dataset?.keep || n.dataset?.keep || o.nodeType !== n.nodeType || o.nodeName !== n.nodeName) {
      if (o) cur.replaceChild(n, o);
      else cur.appendChild(n);
      return;
    }
    if (n.nodeType === 1) {
      hcPatchAttrs(o, n);
      hcPatchChildren(o, n);
    } else if (o.nodeValue !== n.nodeValue) o.nodeValue = n.nodeValue;
  });
  while (cur.childNodes.length > fresh.length) cur.removeChild(cur.lastChild);
};
export const hcMorph = (root, html) => {
  if (typeof document === 'undefined' || !document.createElement('template').content || !root.childNodes) {
    root.innerHTML = html;
    return;
  }
  const tpl = document.createElement('template');
  tpl.innerHTML = html;
  hcPatchChildren(root, tpl.content);
};

export function hcEsc(s) {
  return String(s == null ? '' : s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
}

// Defaults of a wall's configuration: the HD / SD options of a `quality_entity`, and the stream of a camera in
// fullscreen (hd, sd, or same: the grid's), and the seconds before what is over the images fades out (0: never)
export const HC_DEFAULTS = { hd_option: 'HD', sd_option: 'SD', fullscreen_quality: 'hd', overlay_timeout: 0 };

export const HC_PTZ_DIRS = ['left', 'right', 'up', 'down'];
// PTZ arrow held down: first repeat after HC_PTZ_HOLD_MS, then one press every HC_PTZ_REPEAT_MS.
export const HC_PTZ_HOLD_MS = 500;
export const HC_PTZ_REPEAT_MS = 350;
// Optical zoom: how long the level asked for shows before the camera reports it.
export const HC_LENS_WAIT_MS = 8000;
// …and how long a new reading of it, asked for then, may take to come in.
export const HC_LENS_READ_MS = 1000;
// − and + on a number: sent once they rest this long, longer than HC_PTZ_REPEAT_MS so that a button held sends its end
// alone (Reolink takes 3 seconds and more over each value).
export const HC_LENS_SEND_MS = 400;
// How often the still picture of a second lens is taken again.
export const HC_SNAPSHOT_MS = 10000;
// How long a privacy badge waits for its switch to answer before giving up.
export const HC_PENDING_MS = 15000;
export const HC_PTZ_ICONS = { left: 'mdi:chevron-left', right: 'mdi:chevron-right', up: 'mdi:chevron-up', down: 'mdi:chevron-down' };

/** How many columns make `n` pictures the largest in a screen of w × h. */
export function hcWallColumns(w, h, n, ratio = 16 / 9) {
  let best = 1;
  let size = 0;
  for (let cols = 1; cols <= n; cols++) {
    const width = Math.min(w / cols, (h / Math.ceil(n / cols)) * ratio);
    if (width >= size) [best, size] = [cols, width];
  }
  return best;
}

// The address of a picture behind Home Assistant's sign-in, signed for <img> and <video>
const hcSignedCache = new Map();
export async function hcSigned(hass, path) {
  const hit = hcSignedCache.get(path);
  if (hit && hit.until > Date.now()) return hit.url;
  const { path: signed } = await hass.callWS({ type: 'auth/sign_path', path, expires: 3600 });
  const url = hass.hassUrl ? hass.hassUrl(signed) : signed;
  // A long session asks for many thumbnails: the expired paths go first, then the oldest
  if (hcSignedCache.size >= 500) {
    const now = Date.now();
    for (const [k, v] of hcSignedCache) if (v.until <= now) hcSignedCache.delete(k);
    while (hcSignedCache.size >= 500) hcSignedCache.delete(hcSignedCache.keys().next().value);
  }
  hcSignedCache.set(path, { url, until: Date.now() + 50 * 60000 });
  return url;
}
