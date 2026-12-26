// ── Frigate (as on ha-camera) ──
// The live stream of a Frigate camera in its big picture, asked with its Live button: Frigate's sub-stream, light for a
// slow link to the house. player: auto (that sub-stream, `sd_stream`), frigate (the main stream) or home_assistant
// (no Live button: Home Assistant's dialog of the camera alone).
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
/** What the Live button of a camera plays: { path, stream }, or null without one. */
export const hmFrigate = (hass, id, settings) => {
  if (!hmIsFrigate(hass, id)) return null;
  const at = hass.states[id]?.attributes || {};
  if (settings.frigate_player === "home_assistant") return null;
  const name = at.camera_name || id.replace(/^camera\./, "");
  const stream = settings.frigate_player === "frigate" ? name : (settings.frigate_sd_stream || HM_FRIGATE_SD).replace("{camera}", name);
  return { path: `/api/frigate/${encodeURIComponent(at.client_id || "frigate")}/webrtc/api/ws`, stream };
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
    for (const c of [...old.childNodes]) if (c !== o && !(c.classList?.contains("unzoom"))) c.remove();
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

// WebRTC negotiated over the WebSocket of Frigate's go2rtc, through the Frigate integration's proxy, on a path signed by
// Home Assistant (a browser WebSocket carries no token). A session that brings no picture within HM_FRIGATE_TIMEOUT_MS
// says so (hm-frigate-failed).
const HM_FRIGATE_TIMEOUT_MS = 15000;
class HmFrigatePlayer extends HTMLElement {
  static elementProperties = new Map([["hass", {}]]);

  constructor() {
    super();
    this._video = document.createElement("video");
    this._video.muted = true;
    this._video.autoplay = true;
    this._video.playsInline = true;
    this._video.setAttribute("playsinline", "");
    this._video.style.cssText = "display: block; width: 100%; height: 100%; max-height: var(--video-max-height, none);";
    this._video.addEventListener("loadeddata", () => this._loaded());
    this._run = 0;
    this._apply();
  }

  get hass() {
    return this._hass;
  }
  set hass(v) {
    this._hass = v;
    if (this.isConnected && !this._pc && !this._starting && !this._failed) this._start();
  }
  get source() {
    return this._source;
  }
  set source(v) {
    this._source = v;
  }
  get muted() {
    return this._video.muted;
  }
  set muted(v) {
    this._video.muted = !!v;
  }
  set posterUrl(v) {
    if (v) this._video.poster = v;
  }
  get updateComplete() {
    return Promise.resolve(true);
  }

  get fitMode() {
    return this._fit;
  }
  set fitMode(v) {
    this._fit = v;
    this._apply();
  }

  _apply() {
    this._video.style.objectFit = this._fit || "contain";
  }

  connectedCallback() {
    if (!this._video.isConnected) this.append(this._video);
    this._start();
  }

  disconnectedCallback() {
    this._close();
  }

  _close() {
    this._run++;
    // A session given up while its path was being signed: the next one may start
    this._starting = false;
    clearTimeout(this._timer);
    this._timer = null;
    if (this._ws) {
      this._ws.onopen = this._ws.onmessage = this._ws.onerror = this._ws.onclose = null;
      try {
        this._ws.close();
      } catch (_e) {
        // already closed
      }
    }
    this._ws = null;
    this._pc?.close();
    this._pc = null;
    this._video.srcObject = null;
    // Put back on the page, its picture is waited for again: _loaded() then stops the new timer
    this._shown = false;
  }

  _fail() {
    if (this._failed) return;
    this._failed = true;
    this._close();
    this.dispatchEvent(new Event("hm-frigate-failed", { bubbles: true }));
  }

  _loaded() {
    if (this._shown) return;
    this._shown = true;
    clearTimeout(this._timer);
    const media = this._video.srcObject;
    this.dispatchEvent(new Event("load", { bubbles: true, composed: true }));
    this.dispatchEvent(
      new CustomEvent("streams", {
        detail: { hasAudio: !!media?.getAudioTracks?.().length, hasVideo: true },
        bubbles: true,
        composed: true,
      }),
    );
  }

  async _start() {
    const src = this._source;
    if (!this._hass?.callWS || !src || this._pc || this._starting || this._failed || !this.isConnected) return;
    if (typeof RTCPeerConnection !== "function" || typeof WebSocket !== "function") {
      this._fail();
      return;
    }
    this._starting = true;
    const run = ++this._run;
    // An answer that comes late, for a session closed since (moved in the page), says nothing of the new one
    const fail = () => run === this._run && this._fail();
    this._timer = setTimeout(fail, HM_FRIGATE_TIMEOUT_MS);
    try {
      const { path } = await this._hass.callWS({
        type: "auth/sign_path",
        path: `${src.path}?src=${encodeURIComponent(src.stream)}`,
        expires: 300,
      });
      if (run !== this._run) return;
      const http = this._hass.hassUrl ? this._hass.hassUrl(path) : new URL(path, location.href).href;
      const pc = new RTCPeerConnection({ iceServers: [{ urls: "stun:stun.l.google.com:19302" }] });
      this._pc = pc;
      pc.addTransceiver("video", { direction: "recvonly" });
      pc.addTransceiver("audio", { direction: "recvonly" });
      const media = new MediaStream();
      pc.ontrack = (ev) => {
        media.addTrack(ev.track);
        if (this._video.srcObject !== media) this._video.srcObject = media;
      };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "failed") fail();
      };
      const ws = new WebSocket(http.replace(/^http/, "ws"));
      this._ws = ws;
      const send = (type, value) => {
        if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type, value }));
      };
      pc.onicecandidate = (ev) => send("webrtc/candidate", ev.candidate ? ev.candidate.candidate : "");
      ws.onopen = async () => {
        try {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          send("webrtc/offer", offer.sdp);
        } catch (_e) {
          fail();
        }
      };
      ws.onmessage = (ev) => {
        let msg;
        try {
          msg = JSON.parse(ev.data);
        } catch (_e) {
          return;
        }
        if (msg.type === "webrtc/answer") pc.setRemoteDescription({ type: "answer", sdp: msg.value }).catch(fail);
        else if (msg.type === "webrtc/candidate" && msg.value) pc.addIceCandidate({ candidate: msg.value, sdpMid: "0" }).catch(() => {});
        else if (msg.type === "error") fail();
      };
      ws.onerror = fail;
      // go2rtc keeps the socket open for the session: closed before the picture, the stream is not there
      ws.onclose = () => {
        if (!this._shown) fail();
      };
    } catch (_e) {
      fail();
    } finally {
      if (run === this._run) this._starting = false;
    }
  }
}
if (!customElements.get("hm-frigate-player")) customElements.define("hm-frigate-player", HmFrigatePlayer);
