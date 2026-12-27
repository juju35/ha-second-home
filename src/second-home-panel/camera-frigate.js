// ── Frigate (as on ha-camera) ──
// Which cameras come from Frigate, and the native camera that stands for one while it is down. What plays them is in
// camera/ (as on ha-camera): Home Assistant's player, or Frigate's go2rtc. player: auto (its sub-stream, `sd_stream`, on
// the card), frigate or home_assistant.
import { hmValid } from "./core.js";

export const HM_FRIGATE_SD = "{camera}_sub";
export const HM_PLAYERS = ["auto", "frigate", "home_assistant"];
export const hmIsFrigate = (hass, id) => {
  const at = hass.states[id]?.attributes || {};
  const platform = hass.entities?.[id]?.platform;
  return platform ? platform === "frigate" : !!(at.camera_name && at.client_id);
};
/** The camera whose picture is shown: itself, or the native one it reads while Frigate is unavailable. */
export const hmSeen = (hass, roles, id) => {
  const native = roles.camera_native?.[id];
  // Listed too, its picture is already there
  return native && !roles.cameras?.includes(native) && !hmValid(hass.states[id]) && hmValid(hass.states[native]) ? native : id;
};
/** New HTML in an element, around `keep`, which stays where it is: taken off the page, a stream would start again. */
export const hmFillAround = (el, html, keep) => {
  const next = document.createElement("template");
  next.innerHTML = html;
  const place = next.content.querySelector("[data-live]");
  const path = (n, top) => {
    const up = [];
    for (let x = n; x && x !== top; x = x.parentNode) up.unshift([...x.parentNode.children].indexOf(x));
    return up;
  };
  const [from, to] = [keep.parentNode, place];
  const [a, b] = [path(from, el), to ? path(to, next.content) : []];
  // Another camera, or another shape of the page: all of it
  if (!to || from.dataset.live !== to.dataset.live || a.length !== b.length) {
    el.innerHTML = html;
    return;
  }
  let [old, now] = [el, next.content];
  for (let i = 0; i < a.length; i++) {
    const [o, n] = [old.children[a[i]], now.children[b[i]]];
    for (const c of [...old.childNodes]) if (c !== o) c.remove();
    let before = true;
    for (const c of [...now.childNodes]) {
      if (c === n) before = false;
      else if (before) old.insertBefore(c, o);
      else old.append(c);
    }
    for (const { name, value } of n.attributes) o.setAttribute(name, value);
    [old, now] = [o, n];
  }
};
