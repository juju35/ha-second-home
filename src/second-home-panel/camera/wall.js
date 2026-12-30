// ── the cameras (as on ha-camera) ─────────────────────────────────────────────────────────
// A tile's player. Home Assistant's own (ha-camera-stream) starts HLS and WebRTC side by side and keeps the
// one that loads: two RTSP sessions per camera, while Tapo cameras and many others allow very few and drop
// one (go2rtc reconnecting, the image lagging, the player falling back to the slow HLS). A camera that
// offers WebRTC plays it alone here (ha-web-rtc-player: one session in go2rtc, under a second of latency);
// Home Assistant's player is the fallback, for the other cameras, the ones without a live stream (privacy
// mode: their still) and a WebRTC session that brings no video.
import { hcWatchPlay } from "./play-watch.js";
import { HC_DEFAULTS, HC_LENS_READ_MS, HC_LENS_SEND_MS, HC_LENS_WAIT_MS, HC_PENDING_MS, HC_PTZ_DIRS, HC_PTZ_HOLD_MS, HC_PTZ_ICONS, HC_PTZ_REPEAT_MS, HC_SNAPSHOT_MS, hcEsc, hcMorph, hcT, hcWallColumns } from "./helpers.js";
import { HC_DETECT_ICONS, HC_LIGHT_ICONS, HC_SOUND_ICONS, hcDetectKind, hcDetectSub, hcHidden, hcLightKind, hcLoadStream, hcOwnControl, hcRatio, hcSoundKind } from "./entity-discovery.js";
import { hcCamera, hcFrigateConf, hcFrigateSource } from "./frigate.js";
import { HcLensInset, hcEachLens, hcLensView, hcPairLenses, hcSwapLens } from "./dual-lens.js";
import { HC_WALL_STYLE } from "./styles.js";
import { HcTileIdle } from "./idle.js";
import { HcTalk } from "./talk.js";
import { HC_DOUBLE_TAP_MS, HcTileZoom, hcKeepScroll } from "./zoom.js";

// The HD / SD choice of this browser, and the event the walls of the page follow it with
export const HC_QUALITY_KEY = 'second-home-quality';
export const HC_QUALITY_EVENT = 'second-home-quality';

// The switch buttons of a tile (bottom right): their icon and the word of their on / off labels
export const HC_SWITCH_ICONS = { fdetect: 'mdi:motion-sensor', frec: 'mdi:record-rec', mrec: 'mdi:record-rec', track: 'mdi:target-account', patrol: 'mdi:autorenew', siren: 'mdi:alarm-light' };
export const HC_SWITCH_WORDS = { fdetect: 'detect', frec: 'rec', mrec: 'rec', light: 'light', track: 'track', siren: 'siren' };
// The sound mark of an image's label (shown and given its icon by _syncMotion)
export const HC_SOUND_MARK = '<span class="snd" role="img"><ha-icon icon="mdi:waveform"></ha-icon></span>';
// How long the alarm's confirmation waits for an answer
export const HC_SIREN_ASK_MS = 6000;
export const HC_STREAM_FEATURE = 2;
// How long a camera scrolled out of the screen plays on
export const HC_AWAY_MS = 3000;
// A camera without a live stream (HomeKit, a Tapo in privacy mode…): Home Assistant's player shows it as
// MJPEG, a multipart/x-mixed-replace <img> that Safari leaves broken. Its still is refreshed here instead,
// the next one asked once the previous one has loaded, at most one every HC_STILL_MS (spaced out here: the link to a
// second home is often slow).
export const HC_STILL_MS = 10000;
export const HC_STILL_RETRY_MS = 5000;
// The card's own players (still, Frigate): fitted in the tile as Home Assistant's player is (fitMode, aspectRatio).
export class HcFittedPlayer extends HTMLElement {
  get fitMode() {
    return this._fit;
  }
  set fitMode(v) {
    this._fit = v;
    this._apply();
  }
  get aspectRatio() {
    return this._ratio;
  }
  set aspectRatio(v) {
    this._ratio = v;
    this._apply();
  }
}
export class HcCameraStill extends HcFittedPlayer {
  constructor() {
    super();
    this._img = document.createElement('img');
    this._img.alt = '';
    this._img.style.cssText = 'display: block; width: 100%; height: 100%; max-height: var(--video-max-height, none);';
    this._timer = null;
    this._next = null;
    this._shown = false;
    this._apply();
  }

  get stateObj() {
    return this._obj;
  }
  set stateObj(v) {
    const was = this._obj?.entity_id;
    this._obj = v;
    if (v?.entity_id !== was) {
      this._shown = false;
      this._img.removeAttribute('src');
      this._stop();
    }
    if (this.isConnected && !this._timer && !this._next) this._fetch();
  }
  get updateComplete() {
    return Promise.resolve(true);
  }

  // Fullscreen (no ratio): the picture at its own height; in a tile: it fills it.
  _apply() {
    this._img.style.objectFit = this._fit || 'contain';
    this._img.style.height = this._ratio ? '100%' : 'auto';
  }

  connectedCallback() {
    if (!this._img.isConnected) this.append(this._img);
    this._fetch();
  }

  disconnectedCallback() {
    this._stop();
  }

  _stop() {
    clearTimeout(this._timer);
    this._timer = null;
    if (this._next) {
      this._next.onload = this._next.onerror = null;
      this._next.src = '';
      this._next = null;
    }
  }

  // Loaded aside, then shown: the tile keeps the last still while the next one comes.
  _fetch() {
    this._timer = null;
    const obj = this._obj;
    if (!obj || !this.isConnected || this._next) return;
    const id = obj.entity_id;
    const pic = obj.attributes?.entity_picture || `/api/camera_proxy/${id}`;
    const url = `${pic}${pic.includes('?') ? '&' : '?'}_t=${Date.now()}`;
    const started = Date.now();
    const next = new Image();
    this._next = next;
    next.onload = () => {
      this._next = null;
      this._img.src = url;
      if (!this._shown) {
        this._shown = true;
        this.dispatchEvent(new Event('load', { bubbles: true, composed: true }));
      }
      this._timer = setTimeout(() => this._fetch(), Math.max(0, HC_STILL_MS - (Date.now() - started)));
    };
    next.onerror = () => {
      this._next = null;
      this._timer = setTimeout(() => this._fetch(), HC_STILL_RETRY_MS);
    };
    next.src = url;
  }
}
if (!customElements.get('hm-camera-still')) customElements.define('hm-camera-still', HcCameraStill);

// A Frigate camera's stream straight from Frigate's go2rtc: WebRTC negotiated over go2rtc's WebSocket
// (webrtc/offer, webrtc/answer, webrtc/candidate), through the Frigate integration's proxy
// (/api/frigate[/<instance>]/webrtc/api/ws?src=<stream>), on a path signed by Home Assistant (a browser WebSocket
// carries no token). Used for Frigate's sub-stream (SD), or for every stream with `player: frigate`. A session that
// brings no picture within HC_FRIGATE_TIMEOUT_MS says so (hm-frigate-failed): hm-camera-stream falls back to
// Home Assistant's player.
export const HC_FRIGATE_TIMEOUT_MS = 15000;
export class HcFrigatePlayer extends HcFittedPlayer {
  static elementProperties = new Map([['hass', {}]]);

  constructor() {
    super();
    this._video = document.createElement('video');
    this._video.muted = true;
    this._video.autoplay = true;
    this._video.playsInline = true;
    this._video.setAttribute('playsinline', '');
    this._video.style.cssText = 'display: block; width: 100%; height: 100%; max-height: var(--video-max-height, none);';
    this._video.addEventListener('loadeddata', () => this._loaded());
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

  _apply() {
    this._video.style.objectFit = this._fit || 'contain';
    this._video.style.height = this._ratio ? '100%' : 'auto';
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
    this.dispatchEvent(new Event('hm-frigate-failed', { bubbles: true }));
  }

  _loaded() {
    if (this._shown) return;
    this._shown = true;
    clearTimeout(this._timer);
    const media = this._video.srcObject;
    this.dispatchEvent(new Event('load', { bubbles: true, composed: true }));
    this.dispatchEvent(
      new CustomEvent('streams', {
        detail: { hasAudio: !!media?.getAudioTracks?.().length, hasVideo: true },
        bubbles: true,
        composed: true,
      }),
    );
  }

  async _start() {
    const src = this._source;
    if (!this._hass?.callWS || !src || this._pc || this._starting || this._failed || !this.isConnected) return;
    if (typeof RTCPeerConnection !== 'function' || typeof WebSocket !== 'function') {
      this._fail();
      return;
    }
    this._starting = true;
    const run = ++this._run;
    // An answer that comes late, for a session closed since (moved in the page), says nothing of the new one
    const fail = () => run === this._run && this._fail();
    this._timer = setTimeout(fail, HC_FRIGATE_TIMEOUT_MS);
    try {
      const { path } = await this._hass.callWS({
        type: 'auth/sign_path',
        path: `${src.path}?src=${encodeURIComponent(src.stream)}`,
        expires: 300,
      });
      if (run !== this._run) return;
      const http = this._hass.hassUrl ? this._hass.hassUrl(path) : new URL(path, location.href).href;
      const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] });
      this._pc = pc;
      pc.addTransceiver('video', { direction: 'recvonly' });
      pc.addTransceiver('audio', { direction: 'recvonly' });
      const media = new MediaStream();
      pc.ontrack = (ev) => {
        media.addTrack(ev.track);
        if (this._video.srcObject !== media) this._video.srcObject = media;
      };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed') fail();
      };
      const ws = new WebSocket(http.replace(/^http/, 'ws'));
      this._ws = ws;
      const send = (type, value) => {
        if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type, value }));
      };
      pc.onicecandidate = (ev) => send('webrtc/candidate', ev.candidate ? ev.candidate.candidate : '');
      ws.onopen = async () => {
        try {
          const offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          send('webrtc/offer', offer.sdp);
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
        if (msg.type === 'webrtc/answer') pc.setRemoteDescription({ type: 'answer', sdp: msg.value }).catch(fail);
        else if (msg.type === 'webrtc/candidate' && msg.value) pc.addIceCandidate({ candidate: msg.value, sdpMid: '0' }).catch(() => {});
        else if (msg.type === 'error') fail();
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
if (!customElements.get('hm-frigate-player')) customElements.define('hm-frigate-player', HcFrigatePlayer);

// A WebRTC session that brings no video gives way to HLS alone (ha-hls-player): Home Assistant's player would start
// WebRTC again beside it, two sessions once more. WebRTC is then tried behind the HLS, later and later, and takes its
// place with its first frame. A camera back on screen starts with HLS until then.
export const HC_RTC_RETRY_MS = [60000, 300000, 900000];
export const HC_RTC_TRIAL_MS = 60000;
// How long a Frigate source that failed is left out
export const HC_FRIGATE_FORGET_MS = 300000;
export class HcCameraStream extends HTMLElement {
  // The card gives hass only to a player that declares it; passed on to the inner one if it asks.
  static elementProperties = new Map([['hass', {}]]);

  constructor() {
    super();
    this._muted = false;
    this._caps = new Map(); // entity → true (WebRTC), false, or the pending request
    this._hls = new Set(); // entities that offer HLS too
    this._twoWay = new Set(); // entities that take a microphone
    this._failed = new Set(); // entities whose WebRTC session brought no video
    this._hlsFailed = new Set(); // entities whose HLS brought none either: Home Assistant's player
    this._alone = new Set(); // entities whose HLS stopped during a trial: one session at a time
    this._tries = 0;
    this._frigateFailed = new Map(); // Frigate sources that brought no video → when: Home Assistant's player instead
    this._frigate = null;
    this._player = null;
    this.addEventListener('hm-frigate-failed', (ev) => {
      ev.stopPropagation();
      if (ev.target !== this._player || !this._frigate) return;
      this._frigateFailed.set(this._frigate.key, Date.now());
      this._sync();
    });
    this.addEventListener('streams', (ev) => {
      const none = ev.detail?.hasVideo === false;
      if (this._trial && ev.target === this._trial) {
        ev.stopPropagation();
        if (none) this._retryLater();
        else this._takeTrial();
        return;
      }
      if (ev.target !== this._player || !none) return;
      const id = this._player.entityid;
      if (this._player.localName === 'ha-web-rtc-player') this._failed.add(id);
      else if (this.hls && this._trial) {
        // The camera does not stand a second session: HLS again, alone, and no more trial behind it
        this._alone.add(id);
        this._use(null);
      } else if (this.hls) this._hlsFailed.add(id);
      else return;
      this._sync();
    });
  }

  connectedCallback() {
    if (this.hls) this._retryLater();
  }

  disconnectedCallback() {
    this._stopTrial();
  }

  get stateObj() {
    return this._obj;
  }
  set stateObj(v) {
    if (!v && this._obj) this._forget(this._obj.entity_id);
    this._obj = v;
    this._sync();
  }
  // A Frigate source ({ key, path, stream }, see HcFrigatePlayer), or null: Home Assistant's player.
  get frigate() {
    return this._frigate;
  }
  set frigate(v) {
    if ((v?.key || null) === (this._frigate?.key || null)) return;
    this._frigate = v || null;
    this._sync();
  }
  get hass() {
    return this._hass;
  }
  set hass(v) {
    this._hass = v;
    this._pass('hass', v);
  }
  get muted() {
    return this._muted;
  }
  set muted(v) {
    this._muted = !!v;
    this._pass('muted', this._muted);
  }
  get fitMode() {
    return this._fit;
  }
  set fitMode(v) {
    this._fit = v;
    this._pass('fitMode', v);
  }
  get aspectRatio() {
    return this._ratio;
  }
  set aspectRatio(v) {
    this._ratio = v;
    this._pass('aspectRatio', v);
  }
  get updateComplete() {
    return this._player?.updateComplete ?? Promise.resolve(true);
  }

  // Two-way audio (talk.js): Home Assistant's WebRTC player has the microphone, which browsers give to HTTPS pages only
  get canTalk() {
    const p = this._player;
    return !!window.isSecureContext && p?.localName === 'ha-web-rtc-player' && typeof p.toggleMicrophone === 'function' && this._twoWay.has(p.entityid);
  }

  get micState() {
    return this._player?.microphoneState || 'off';
  }

  toggleMicrophone() {
    return this.canTalk ? Promise.resolve(this._player.toggleMicrophone()) : Promise.reject(new Error('no microphone'));
  }

  _pass(key, v) {
    const p = this._player;
    if (!p || (key === 'hass' && !p.constructor.elementProperties?.has?.('hass'))) return;
    p[key] = v;
  }

  // Emptied (off screen, a camera going away). A failed WebRTC is not waited for again where HLS plays: the camera comes
  // back with HLS, and WebRTC is tried behind it. Without HLS, or without
  // trials (_alone), it gets another chance.
  _forget(id) {
    if (!this._hls.has(id) || this._hlsFailed.has(id) || this._alone.has(id)) this._failed.delete(id);
    for (const [key, at] of this._frigateFailed) if (Date.now() - at > HC_FRIGATE_FORGET_MS) this._frigateFailed.delete(key);
    this._hlsFailed.delete(id);
    this._tries = 0;
  }

  // Whether HLS plays alone, in place of a WebRTC that failed
  get hls() {
    return this._player?.localName === 'ha-hls-player';
  }

  // One of Home Assistant's players (ha-web-rtc-player, ha-hls-player) for a camera.
  _single(tag, obj) {
    const player = document.createElement(tag);
    player.entityid = obj.entity_id;
    // The camera's last still while the session starts (connection, then the first keyframe): a picture at once
    // instead of a black frame.
    const still = obj.attributes?.entity_picture;
    if (still) player.posterUrl = this._hass?.hassUrl ? this._hass.hassUrl(still) : still;
    player.setAttribute('autoplay', '');
    player.setAttribute('playsinline', '');
    player.autoplay = true;
    player.playsinline = true;
    return player;
  }

  // ── WebRTC tried again behind the HLS ──
  _stopTrial() {
    clearTimeout(this._retry);
    this._trial?.remove();
    this._trial = null;
  }

  _retryLater() {
    this._stopTrial();
    if (this._alone.has(this._obj?.entity_id)) return;
    this._retry = setTimeout(() => this._tryRtc(), HC_RTC_RETRY_MS[Math.min(this._tries, HC_RTC_RETRY_MS.length - 1)]);
  }

  // Heard, or in picture in picture: the player is not changed under the user
  _busy() {
    if (!this._muted || document.pictureInPictureElement) return true;
    return hcFindMedia(this._player, 'video')?.webkitPresentationMode === 'picture-in-picture';
  }

  _tryRtc() {
    if (!this.hls || !this._obj || !this.isConnected) return;
    if (this._busy()) {
      this._retryLater();
      return;
    }
    this._tries++;
    const trial = this._single('ha-web-rtc-player', this._obj);
    this._dress(trial);
    trial.style.cssText = 'position: absolute; inset: 0; opacity: 0; pointer-events: none;';
    this._trial = trial;
    this.append(trial);
    this._retry = setTimeout(() => this._retryLater(), HC_RTC_TRIAL_MS);
  }

  _takeTrial() {
    if (this._busy()) {
      this._retryLater();
      return;
    }
    const trial = this._trial;
    this._trial = null;
    clearTimeout(this._retry);
    this._failed.delete(trial.entityid);
    this._player.remove();
    this._player = trial;
    this._dress(trial);
    trial.style.cssText = '';
    this.dispatchEvent(new Event('load', { bubbles: true, composed: true }));
    this.dispatchEvent(new Event('hc-player'));
  }

  // WebRTC alone when the camera offers it; asked once per camera.
  _webRtc(id) {
    const known = this._caps.get(id);
    if (typeof known === 'boolean') return known;
    if (known) return undefined; // asking
    if (!this._hass?.callWS || !customElements.get('ha-web-rtc-player')) return false;
    const ask = this._hass
      .callWS({ type: 'camera/capabilities', entity_id: id })
      .then(
        (caps) => {
          this._caps.set(id, !!caps?.frontend_stream_types?.includes('web_rtc'));
          if (caps?.frontend_stream_types?.includes('hls')) this._hls.add(id);
          if (caps?.two_way_audio === true) this._twoWay.add(id);
          // As Home Assistant's player does: the card shows the sound button from it.
          this.dispatchEvent(
            new CustomEvent('camera-capabilities-changed', { detail: { capabilities: caps }, bubbles: true, composed: true }),
          );
        },
        () => this._caps.set(id, false),
      )
      .then(() => {
        if (this._obj?.entity_id === id) this._sync();
      });
    this._caps.set(id, ask);
    return undefined;
  }

  _sync() {
    const obj = this._obj;
    const id = obj?.entity_id;
    const live = !!id && (obj.attributes?.supported_features & HC_STREAM_FEATURE) !== 0;
    const f = this._frigate;
    if (live && f && !this._frigateFailed.has(f.key)) {
      const p = this._player;
      if (p?.localName !== 'hm-frigate-player' || p.source?.key !== f.key) {
        const player = document.createElement('hm-frigate-player');
        player.source = f;
        const still = obj.attributes?.entity_picture;
        if (still) player.posterUrl = this._hass?.hassUrl ? this._hass.hassUrl(still) : still;
        this._use(player);
      }
      return;
    }
    const rtc = live && !this._failed.has(id) ? this._webRtc(id) : false;
    if (rtc === undefined) {
      this._use(null); // nothing until the camera says what it offers: no HLS session for nothing
      return;
    }
    if (rtc) {
      const p = this._player;
      if (p?.localName !== 'ha-web-rtc-player' || p.entityid !== id) this._use(this._single('ha-web-rtc-player', obj));
      return;
    }
    if (live && this._failed.has(id) && this._hls.has(id) && !this._hlsFailed.has(id) && customElements.get('ha-hls-player')) {
      if (!this.hls || this._player.entityid !== id) {
        this._use(this._single('ha-hls-player', obj));
        this._tries = 0;
        this._retryLater();
      }
      return;
    }
    if (!id && ['ha-web-rtc-player', 'ha-hls-player', 'hm-camera-still', 'hm-frigate-player'].includes(this._player?.localName)) {
      this._use(null);
      return;
    }
    if (id && !live) {
      if (this._player?.localName !== 'hm-camera-still') this._use(document.createElement('hm-camera-still'));
      this._player.stateObj = obj;
      return;
    }
    if (this._player?.localName !== 'ha-camera-stream') this._use(document.createElement('ha-camera-stream'));
    this._player.stateObj = obj;
  }

  // What the tile plays, for the stream badge: webrtc, hls, mjpeg or still (null before the player starts).
  get kind() {
    const name = this._player?.localName;
    if (name === 'ha-web-rtc-player' || name === 'hm-frigate-player') return 'webrtc';
    if (name === 'ha-hls-player') return 'hls';
    if (name === 'hm-camera-still') return 'still';
    if (name !== 'ha-camera-stream') return null;
    const inner = hcFindMedia(this._player, 'video') ? 'hls' : hcFindMedia(this._player, 'img') ? 'mjpeg' : null;
    return this._type === 'web_rtc' ? 'webrtc' : this._type === 'mjpeg' ? 'mjpeg' : this._type === 'hls' ? 'hls' : inner;
  }

  // The <video> (or, for MJPEG and stills, the <img>) of the player, through its shadow roots.
  media() {
    return hcFindMedia(this._player, 'video') || hcFindMedia(this._player, 'img');
  }

  _use(player) {
    this._stopTrial();
    this._player?.remove();
    this._player = player;
    if (player) {
      this._dress(player);
      this.append(player);
      this.dispatchEvent(new Event('player-changed'));
    }
    this.dispatchEvent(new Event('hc-player'));
  }

  _dress(player) {
    player.muted = this._muted;
    player.fitMode = this._fit;
    player.aspectRatio = this._ratio;
    if (player.constructor.elementProperties?.has?.('hass')) player.hass = this._hass;
  }
}
if (!customElements.get('hm-camera-stream')) customElements.define('hm-camera-stream', HcCameraStream);

// The first <video> or <img> under an element, its shadow roots included (Home Assistant's players nest them).
export function hcFindMedia(root, tag, depth = 0) {
  if (!root || depth > 6) return null;
  if (root.localName === tag) return root;
  const scopes = [root.shadowRoot, root].filter(Boolean);
  for (const scope of scopes) {
    const direct = scope.querySelector?.(tag);
    if (direct) return direct;
    for (const child of scope.children || []) {
      const found = hcFindMedia(child, tag, depth + 1);
      if (found) return found;
    }
  }
  return null;
}

// Picture in picture: the browser's own (requestPictureInPicture), or Safari's presentation mode.
export function hcPipSupported() {
  return !!(document.pictureInPictureEnabled || HTMLVideoElement.prototype.webkitSetPresentationMode);
}

export class SecondHomeCameraWall extends HTMLElement {

  // { cameras, columns, badges, aspect_ratio, frigate }: `columns` as many as fit unless set, `badges` the privacy
  // and notifications badges of the cameras, above the grid.
  setConfig(config) {
    if (!Array.isArray(config?.cameras)) throw new Error('cameras must be a list');
    this._config = Object.assign({}, HC_DEFAULTS, config);
    if (!this.shadowRoot) {
      this.attachShadow({ mode: 'open' });
      this.shadowRoot.innerHTML = `<style>${HC_WALL_STYLE}</style><div class="head"></div><div class="view"></div><span class="btn wallx" data-wall role="button" tabindex="0"><ha-icon icon="mdi:fullscreen-exit"></ha-icon></span>`;
      this.shadowRoot.addEventListener('click', (ev) => this._onClick(ev));
      this.shadowRoot.addEventListener('keydown', (ev) => this._onKey(ev));
      this.shadowRoot.addEventListener('pointerdown', (ev) => this._onPointerDown(ev));
      // A finger held on the talk button, or on the second lens' pill, opens no menu
      this.shadowRoot.addEventListener('contextmenu', (ev) => {
        if (ev.composedPath().some((n) => ['talk', 'lens_open'].includes(n.dataset?.action))) ev.preventDefault();
      });
      this.shadowRoot.addEventListener('change', (ev) => this._onChange(ev));
      this.shadowRoot.addEventListener('input', (ev) => this._onLensInput(ev));
    }
    this._headSig = null;
    this._viewSig = null;
    this._update();
  }

  connectedCallback() {
    if (!this._onQuality) {
      this._onQuality = (ev) => {
        if (!ev.key || ev.key === HC_QUALITY_KEY) this._update();
      };
      // The page hidden while an arrow is held (phone locked, other tab): its release will never come
      this._onVisibility = () => {
        if (document.visibilityState === 'hidden') this._stopRepeat();
        this._syncLive();
      };
      // Escape leaves the card's own fullscreen (the browser handles its native one).
      this._onEscape = (ev) => {
        if (ev.key !== 'Escape') return;
        if (this._pseudo) this._setPseudo(this._pseudo, false);
        else if (this._wallPseudo) this._setWallPseudo(false);
      };
      this._onWall = () => this._wallChanged();
    }
    window.addEventListener('storage', this._onQuality);
    window.addEventListener(HC_QUALITY_EVENT, this._onQuality);
    document.addEventListener('visibilitychange', this._onVisibility);
    window.addEventListener('keydown', this._onEscape);
    window.addEventListener('resize', this._onWall);
    for (const type of ['fullscreenchange', 'webkitfullscreenchange']) this.addEventListener(type, this._onWall);
    // Taken off the page in fullscreen, then put back: no longer on the whole screen
    this._wallChanged();
    // Scrolled out of view (or in a closed view, a collapsed stack): the streams and snapshots stop until
    // the card shows again. Without IntersectionObserver the card counts as always on screen.
    if (!this._observer && window.IntersectionObserver) {
      this._observer = new window.IntersectionObserver((entries) => {
        const off = !entries[entries.length - 1].isIntersecting;
        if (off === this._offscreen) return;
        this._offscreen = off;
        this._syncLive();
      });
    }
    this._observer?.observe(this);
    // A new width: room for the picture of a second lens, or no longer
    if (typeof ResizeObserver === 'function') {
      this._resize ??= new ResizeObserver(() => {
        for (const tile of this._tiles?.values() || []) tile._lens2.sync(!this._paused(tile));
      });
      this._resize.observe(this);
    }
    // Each camera of a grid taller than the screen too, a little ahead of the scroll
    if (!this._tileObserver && window.IntersectionObserver) {
      this._tileObserver = new window.IntersectionObserver((entries) => {
        for (const entry of entries) this._tileSeen(entry.target, entry.isIntersecting);
      }, { rootMargin: '200px 0px' });
    }
    for (const tile of this._tiles?.values() || []) this._tileObserver?.observe(tile);
    this._syncLive();
    for (const tile of this._tiles?.values() || []) tile._idle.wake();
    // The HD/SD choice may have changed while detached (listeners removed): catch up. _update() is
    // a no-op before setConfig/hass, and the signatures skip the render when nothing changed.
    this._update();
  }

  disconnectedCallback() {
    window.removeEventListener('storage', this._onQuality);
    window.removeEventListener(HC_QUALITY_EVENT, this._onQuality);
    document.removeEventListener('visibilitychange', this._onVisibility);
    window.removeEventListener('keydown', this._onEscape);
    window.removeEventListener('resize', this._onWall);
    this._observer?.disconnect();
    this._resize?.disconnect();
    this._tileObserver?.disconnect();
    this._stopRepeat();
    for (const tile of this._tiles?.values() || []) tile._talk.stop();
    // Privacy badges waiting for their switch: drop their timers so none fires on the detached card.
    for (const p of this._pending?.values() || []) clearTimeout(p.timer);
    this._pending?.clear();
    if (this._pseudo) this._setPseudo(this._pseudo, false);
    if (this._wallPseudo) this._setWallPseudo(false);
    this._keepAwake(false);
    this._stopPipCanvas();
    // Back to the whole image, and no fullscreen from a tap that was still waiting
    for (const tile of this._tiles?.values() || []) {
      clearTimeout(tile._tap);
      tile._tap = null;
      tile._zoom.reset();
      tile._idle.stop();
      tile._lens2.stop();
      clearTimeout(tile._leave);
      this._clearTileTimers(tile);
      this._fullQuality(tile, false);
    }
  }

  set hass(hass) {
    const before = this._hass;
    this._hass = hass;
    // Home Assistant sends every state of the home: the cameras are looked at again when one of their entities changed,
    // and every half minute for what the registry does not say (a stream that appears, a class that comes back).
    if (before && this._follows(before, hass)) {
      this._loadStream();
      return;
    }
    this._followedAt = Date.now();
    this._viewRendered = false;
    this._update();
    // _renderView has just synced the tiles it rendered: no second pass over them.
    if (!this._viewRendered) {
      this._syncTiles();
      // A failed player load is retried on every update until it succeeds, not only when the grid changes.
      this._loadStream();
    }
  }

  /** Whether nothing the wall shows changed between two updates. */
  _follows(before, hass) {
    if (!this._tiles || Date.now() - (this._followedAt || 0) > 30000) return false;
    if (before.entities !== hass.entities || before.devices !== hass.devices || before.connection !== hass.connection) return false;
    if (before.states === hass.states) return true;
    if (this._idsOf?.config !== this._config || this._idsOf.entities !== hass.entities) {
      const ids = new Set();
      const add = (v) => {
        if (typeof v === 'string') {
          if (/^[a-z_]+\.\w+$/.test(v)) ids.add(v);
        } else if (v && typeof v === 'object') for (const x of Object.values(v)) add(x);
      };
      add(this._cameras());
      add(this._config.quality_entity);
      this._idsOf = { config: this._config, entities: hass.entities, ids: [...ids] };
    }
    return this._idsOf.ids.every((id) => before.states[id] === hass.states[id]);
  }

  // The live parts of the card follow the page and the viewport: players and snapshot refresh.
  _syncLive() {
    this._syncTiles();
  }

  // Nothing live while the page is hidden (other tab, phone locked) or the card is off screen. A tile in
  // fullscreen keeps playing when the card itself is scrolled away (the browser's fullscreen may report it so).
  _paused(tile) {
    // The camera in picture in picture keeps playing in its window: another app, another tab or scrolled away
    if (tile && tile === this._pipTile) return false;
    // Home Assistant's dialog plays the camera over the page
    if (document.visibilityState === 'hidden' || this._held) return true;
    if (tile && this._fullscreen(tile)) return false;
    if (this._offscreen) return true;
    // Scrolled away alone: it stops too, unless it is listened to
    return !!tile?._away && !this._wallOn && tile._stream.muted;
  }

  // A tile out of the screen stops after HC_AWAY_MS (a mere scroll past does not cut its stream), at once when it was
  // never seen; back on screen, it plays at once.
  _tileSeen(tile, on) {
    clearTimeout(tile._leave);
    const leave = () => {
      tile._away = true;
      this._syncTiles();
    };
    const first = tile._away === undefined;
    if (on) {
      tile._away = false;
      if (!first) this._syncTiles();
    } else if (first) leave();
    else if (!tile._away) tile._leave = setTimeout(leave, HC_AWAY_MS);
  }

  // Home Assistant's player, loaded through the first tile's camera; tiles spin until it is defined.
  _loadStream() {
    if (!this._streamEntity || customElements.get('ha-camera-stream')) return;
    hcLoadStream(this._streamEntity).catch(() => {});
  }

  // Watched closely: heard, zoomed in on, moved, spoken to, on the whole screen or in its window. The panel leaves the
  // camera in its place then.
  get busy() {
    return [...(this._tiles?.values() || [])].some(
      (tile) => tile === this._pipTile || this._fullscreen(tile) || tile._zoom.k > 1 || tile._talk.held || !tile._stream.muted || ['ptz-open', 'reply-open', 'set-open'].some((k) => tile.classList.contains(k)),
    );
  }

  // Everything stopped, but a camera in its own window
  get held() {
    return !!this._held;
  }
  set held(on) {
    this._held = on;
    this._syncLive();
  }

  // The panel's strings (the camera ones are its `cam_*` keys)
  set strings(strings) {
    if (strings === this._strings) return;
    this._strings = strings;
    for (const tile of this._tiles?.values() || []) tile._toolsSig = null;
    this._update();
  }

  _t(k, vars) {
    return hcT(this._strings, k, vars);
  }

  _state(id) {
    return id ? this._hass.states[id]?.state : undefined;
  }

  // HD unless the quality selector (or the card's own toggle) says SD.
  // The local choice is read from storage each time, so every card of the dashboard agrees.
  _hd() {
    const c = this._config;
    if (c.quality) return c.quality !== 'sd';
    if (c.quality_entity) return this._state(c.quality_entity) !== c.sd_option;
    // Tapo Cameras: what the cameras' own stream quality selects say (the first one; the switch sets them all)
    const select = this._qualitySelects()[0];
    if (select && this._usable(select)) return this._state(select) !== 'sd';
    let quality = this._quality;
    try {
      quality = localStorage.getItem(HC_QUALITY_KEY) || quality;
    } catch (_e) {
      // storage unavailable: the card's own choice
    }
    return quality !== 'sd';
  }

  // A camera is hidden when its privacy switch is on or its power switch is off.
  _hidden(cam) {
    return hcHidden(this._hass, cam);
  }

  // False for a switch that is unavailable, unknown or missing: toggling it would do nothing (Home Assistant
  // skips unavailable entities without an error), so its badge is shown disabled instead.
  _usable(id) {
    const state = this._state(id);
    return state !== undefined && state !== 'unavailable' && state !== 'unknown';
  }

  // The switch a tap on the camera's badge toggles: its power switch while that is off (the privacy
  // switch cannot bring the camera back then, and is usually unavailable with the power cut), else
  // its privacy switch, or its power switch when it has no privacy switch.
  _target(cam) {
    if (cam.power && this._state(cam.power) === 'off') return cam.power;
    return cam.privacy || cam.power;
  }

  // Each camera gets a unique key (the same camera listed twice gets two tiles, not one shared tile).
  // Computed once per hass and config objects: an update asks for them several times (header, view, events)
  _cameras() {
    if (this._camsMemo?.hass === this._hass && this._camsMemo.config === this._config) return this._camsMemo.cams;
    const seen = new Set();
    const listed = new Set((this._config.cameras || []).map((raw) => (typeof raw === 'string' ? raw : raw?.camera || raw?.entity)));
    const make = (raw, i = 0) => hcCamera(this._hass, raw, i, hcFrigateConf(this._config), listed);
    let cams = (this._config.cameras || [])
      .map(make)
      .filter((cam) => cam.camera)
      .map((cam, i) => {
        if (seen.has(cam.key)) cam.key = `${cam.key}_${i}`;
        seen.add(cam.key);
        return cam;
      });
    // The two lenses of a camera on one tile
    cams = hcPairLenses(this._hass, cams, make).map((cam) => (cam.lenses && hcLensView(cam.lenses[0].asked).swap ? hcSwapLens(cam) : cam));
    this._camsMemo = { hass: this._hass, config: this._config, cams };
    return cams;
  }

  // Privacy switches toggled from the card, until Home Assistant reports their new state.
  _setPending(id) {
    if (!this._pending) this._pending = new Map();
    clearTimeout(this._pending.get(id)?.timer);
    // A camera that never answers: the badge stops waiting after a while.
    const timer = setTimeout(() => {
      this._pending.delete(id);
      this._headSig = null;
      this._update();
    }, HC_PENDING_MS);
    this._pending.set(id, { from: this._state(id), timer });
    this._headSig = null;
    this._update();
  }

  _isPending(id) {
    return !!id && !!this._pending?.has(id);
  }

  _update() {
    if (!this._config || !this._hass || !this.shadowRoot) return;
    // What is followed goes with the cameras: another one may stand for a Frigate camera now
    this._idsOf = null;
    for (const [id, p] of this._pending || []) {
      if (this._state(id) === p.from) continue;
      clearTimeout(p.timer);
      this._pending.delete(id);
    }
    const cams = this._cameras();
    const hd = this._hd();
    const visible = cams.filter((cam) => !this._hidden(cam));

    const headSig = JSON.stringify([
      this._strings?.cam_unavailable,
      [...(this._pending?.keys() || [])],
      cams.map((cam) => [
        cam.short,
        cam.privacy,
        cam.power,
        this._hidden(cam),
        this._target(cam),
        this._usable(this._target(cam)),
        cam.notify,
        cam.notify && this._state(cam.notify),
      ]),
    ]);
    if (headSig !== this._headSig) {
      this._headSig = headSig;
      this._renderHead(cams);
    }

    const viewSig = JSON.stringify([
      this._strings?.cam_unavailable,
      hd,
      this._config.columns,
      this._config.aspect_ratio,
      cams.length,
      visible.map((cam) => [cam.key, cam.camera, cam.sd, cam.sdStream, cam.quality, cam.player, cam.frigate, cam.down, cam.name, cam.ptz, cam.lens, cam.motion, cam.sound, cam.big, cam.lensNames]),
    ]);
    if (viewSig !== this._viewSig) {
      this._viewSig = viewSig;
      this._renderView(visible, hd, cams.length);
    }
    this._syncMotion();
  }

  // Motion badge of each tile and snapshot: shown while one of its camera's motion sensors is on.
  // Toggled in place, so a motion never reloads a snapshot or a player.
  _syncMotion() {
    for (const el of this.shadowRoot.querySelectorAll('[data-motion]')) {
      const ids = el.dataset.motion.split(' ').filter(Boolean);
      const detect = (el.dataset.detect || '').split(' ').filter(Boolean);
      const onDetect = detect.find((id) => this._state(id) === 'on');
      const onMotion = ids.some((id) => this._state(id) === 'on');
      el.classList.toggle('motion', !!onDetect || onMotion);
      const mark = el.querySelector(':scope > .label .mot');
      if (!mark) continue;
      const kind = onDetect ? hcDetectKind(this._hass, onDetect) : 'motion';
      const baseLabel = onDetect ? this._hass?.states?.[onDetect]?.attributes?.friendly_name || this._t('motion') : this._t('motion');
      const sub = onDetect ? hcDetectSub(this._hass, el._cam?.detectTypes, kind) : null;
      const iconKey = sub?.icon ? `${kind}:${sub.key}` : kind;
      const label = sub ? `${baseLabel} · ${sub.text}` : baseLabel;
      if (mark.dataset.kind !== iconKey) {
        mark.dataset.kind = iconKey;
        mark.querySelector('ha-icon')?.setAttribute('icon', sub?.icon || HC_DETECT_ICONS[kind] || 'mdi:motion-sensor');
      }
      if (mark.title !== label) {
        mark.title = label;
        mark.setAttribute('aria-label', label);
      }
    }
    // Sound marks (a baby crying, a dog barking…): the icon of what the first sensor on hears
    for (const el of this.shadowRoot.querySelectorAll('[data-sound]')) {
      const on = el.dataset.sound.split(' ').find((id) => id && this._state(id) === 'on');
      el.classList.toggle('sound', !!on);
      const mark = el.querySelector(':scope > .label .snd');
      if (!on || !mark) continue;
      const kind = hcSoundKind(this._hass, on);
      if (mark.dataset.kind === kind) continue;
      mark.dataset.kind = kind;
      mark.setAttribute('aria-label', this._t(`heard_${kind}`));
      mark.title = this._t(`heard_${kind}`);
      mark.querySelector('ha-icon').setAttribute('icon', HC_SOUND_ICONS[kind] || 'mdi:waveform');
    }
  }

  // What the cameras on screen hear (the kind of the first sound sensor on of a camera shown and available: baby_cry,
  // bark…), null when quiet. The header's colour and its pill both read it, so they never disagree.
  _heard(visible) {
    for (const cam of visible) {
      if (this._hidden(cam) || !this._usable(cam.camera)) continue;
      const on = cam.sound.find((id) => this._state(id) === 'on');
      if (on) return hcSoundKind(this._hass, on);
    }
    return null;
  }

  // A badge: an icon, or the red live dot when icon is null.
  _chip(cls, attrs, icon, label, title) {
    const mark = icon ? `<ha-icon icon="${icon}"></ha-icon>` : '<span class="dot"></span>';
    // No label: the icon alone (its meaning in the tooltip and the aria-label)
    return (
      `<span class="chip ${cls}${label ? '' : ' solo-icon'}" ${attrs} role="button" tabindex="0" title="${hcEsc(title)}">` +
      `${mark}${label ? `<span>${hcEsc(label)}</span>` : ''}</span>`
    );
  }

  // The privacy badges, and the bells of the cameras' notifications switches, above the grid.
  _renderHead(cams) {
    // Lock icon by state; a spinning icon while the switch toggled from the card has not answered yet.
    const lock = (cam) => {
      const target = this._target(cam);
      if (this._isPending(target)) return { cls: 'pending', icon: 'mdi:loading', title: this._t('pending') };
      // Its switch unavailable (camera offline): a tap would do nothing, the badge says so instead of "visible".
      if (!this._usable(target)) return { cls: 'dis', icon: 'mdi:cancel', title: this._t('privacy_unavailable', { c: cam.name }) };
      const off = this._hidden(cam);
      return {
        cls: off ? 'private' : 'exposed',
        icon: off ? 'mdi:eye-lock' : 'mdi:eye-lock-open',
        title: this._t(off ? 'privacy_on' : 'privacy_off', { c: cam.name }),
      };
    };
    // Badges: a live camera shows the red dot, a hidden one its lock.
    const badgeIcon = (l) => (l.cls === 'exposed' ? null : l.icon);
    // Its detection notifications switch (`notify`): a bell, struck through while off. It never hides the camera.
    const bell = (cam) => {
      if (this._isPending(cam.notify)) return { cls: 'pending', icon: 'mdi:loading', title: this._t('pending') };
      if (!this._usable(cam.notify)) return { cls: 'dis', icon: 'mdi:bell-cancel', title: this._t('notify_unavailable', { c: cam.name }) };
      const on = this._state(cam.notify) === 'on';
      return {
        cls: on ? 'notify' : 'mute',
        icon: on ? 'mdi:bell' : 'mdi:bell-off',
        title: this._t(on ? 'notify_on' : 'notify_off', { c: cam.name }),
      };
    };
    const attrsOf = (id, l, extra = '') => `data-toggle="${hcEsc(id)}"${l.cls === 'dis' ? ' aria-disabled="true"' : ''}${extra}`;

    let badges = '';
    if (this._config.badges) {
      badges = cams
        .filter((cam) => cam.privacy || cam.power || cam.notify)
        .map((cam) => {
          let out = '';
          const lockable = cam.privacy || cam.power;
          if (lockable) {
            const l = lock(cam);
            // The badge of a camera in motion turns amber (toggled in place by _syncMotion)
            const motion = cam.motion.length ? ` data-motion="${hcEsc(cam.motion.join(' '))}"` : '';
            out += this._chip(l.cls, attrsOf(this._target(cam), l, motion), badgeIcon(l), cam.short, l.title);
          }
          if (cam.notify) {
            // Right after the camera's privacy badge, the bell alone (its camera named in the tooltip); the
            // camera's short name when it has no privacy badge to sit by.
            const b = bell(cam);
            out += this._chip(`bell ${b.cls}`, `${attrsOf(cam.notify, b)} aria-label="${hcEsc(b.title)}"`, b.icon, lockable ? '' : cam.short, b.title);
          }
          // Both: one joined pill that wraps as a whole, so the bell never strays from its camera's badge.
          return lockable && cam.notify ? `<span class="pair">${out}</span>` : out;
        })
        .join('');
    }
    hcMorph(this.shadowRoot.querySelector('.head'), badges ? `<div class="chips badges">${badges}</div>` : '');
  }

  // The grid of tiles, one per visible camera. Tiles are kept across renders and only added or removed
  // where needed: a tile that stays in place keeps its stream running (moving a player reconnects it).
  // count: cameras the card shows (entries without a camera entity are skipped), as in the header.
  _renderView(visible, hd, count) {
    this._viewRendered = true;
    const view = this.shadowRoot.querySelector('.view');
    if (!this._tiles) this._tiles = new Map();
    if (!visible.length) {
      this._dropTiles();
      const n = count;
      // Every camera hidden: what brings one back, where the grid would be. A lone camera needs no hint:
      // the header's toggle already says Enable, so nothing shows under it.
      if (n > 1 && this._config.badges) {
        view.innerHTML =
          `<div class="asleep"><ha-icon icon="mdi:eye-lock"></ha-icon>` +
          `<span>${hcEsc(this._t('hint_all'))}</span></div>`;
      } else {
        view.innerHTML = n
          ? ''
          : `<div class="empty"><ha-icon icon="mdi:cctv-off"></ha-icon>${hcEsc(this._t('no_cameras'))}</div>`;
      }
      return;
    }
    this._streamEntity = visible[0].camera;
    this._loadStream();
    let grid = view.querySelector('.grid');
    if (!grid) {
      grid = document.createElement('div');
      grid.className = 'grid';
      view.replaceChildren(grid);
    }
    // The wall fits as many tiles of at least 360 px as the width takes (one per row on a phone)
    grid.style.gridTemplateColumns =
      !this._config.columns
        ? 'repeat(auto-fit, minmax(min(100%, 360px), 1fr))'
        : `repeat(${hcColumns(this._config, visible.length)}, minmax(0, 1fr))`;
    this._grid = { el: grid, columns: grid.style.gridTemplateColumns };
    this._fitWall();
    grid.style.setProperty('--hc-ratio', String(hcRatio(this._config.aspect_ratio)));

    const keys = new Set(visible.map((cam) => cam.key));
    for (const [key, tile] of this._tiles) {
      if (keys.has(key)) continue;
      this._dropTile(tile);
      tile.remove();
      this._tiles.delete(key);
    }
    visible.forEach((cam, i) => {
      let tile = this._tiles.get(cam.key);
      if (!tile) {
        tile = this._tile();
        this._tiles.set(cam.key, tile);
        this._tileObserver?.observe(tile);
      }
      this._fillTile(tile, cam, hd);
      if (grid.children[i] !== tile) grid.insertBefore(tile, grid.children[i] || null);
    });
    this._syncTiles();
    if (this._wallOn) this._fitWall();
  }

  // Every tile goes (all cameras hidden): their players close with them.
  _dropTiles() {
    for (const tile of this._tiles?.values() || []) this._dropTile(tile);
    this._tiles?.clear();
    this._streamEntity = null;
  }

  _clearTileTimers(tile) {
    for (const el of tile.querySelectorAll('.btn, .presetsel, .fullbar select')) {
      clearTimeout(el._sentTimer);
      clearTimeout(el._busyTimer);
      el._sentTimer = null;
      el._busyTimer = null;
    }
  }

  // A tile leaving the grid: it gives back the page scroll if it covered the screen, and stops a held arrow.
  _dropTile(tile) {
    clearTimeout(tile._tap);
    tile._tap = null;
    if (tile === this._pseudo) this._setPseudo(tile, false);
    if (this._repeatBtn && tile.contains(this._repeatBtn)) this._stopRepeat();
    this._fullQuality(tile, false);
    tile._idle.stop();
    tile._lens2.stop();
    this._tileObserver?.unobserve(tile);
    clearTimeout(tile._leave);
    this._clearTileTimers(tile);
  }

  _tile() {
    const tile = document.createElement('div');
    tile.className = 'tile';
    // A group of controls; the image itself is a button (.open) under the other buttons, never around them.
    tile.setAttribute('role', 'group');
    tile.innerHTML =
      '<div class="na"><ha-icon icon="mdi:cctv-off"></ha-icon><span></span></div><div class="spin"></div>' +
      '<div class="label"><span class="dot"></span><span class="text"></span><span class="mot" role="img"><ha-icon icon="mdi:motion-sensor"></ha-icon></span>' + HC_SOUND_MARK + '<span class="bat" hidden></span><span class="slp" hidden><ha-icon icon="mdi:sleep"></ha-icon></span><span class="wif" hidden><ha-icon icon="mdi:wifi-strength-alert-outline"></ha-icon></span><span class="kind" hidden></span></div>' +
      '<span class="open" data-action="open" role="button" tabindex="0"></span>' +
      '<div class="fdown" hidden><ha-icon icon="mdi:alert"></ha-icon><span></span></div>' +
      '<div class="tools"></div><div class="pad"></div><div class="lens" role="group"></div>' +
      '<span class="btn unzoom" data-action="unzoom" role="button" tabindex="0" hidden></span>';
    const stream = document.createElement('hm-camera-stream');
    stream.muted = true;
    stream.fitMode = 'cover';
    tile.prepend(stream);
    tile._stream = stream;
    tile._audio = false;
    const badge = tile.querySelector('.unzoom');
    tile._zoom = new HcTileZoom(tile, stream, {
      full: () => this._fullscreen(tile),
      changed: (k) => {
        badge.hidden = k === 1;
        badge.textContent = `${k.toLocaleString(this._hass?.language || 'en', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}×`;
      },
      // Not a tap followed by a fullscreen under the finger
      gesture: () => {
        clearTimeout(tile._tap);
        tile._tap = null;
      },
    });
    tile._talk = new HcTalk(stream, {
      button: () => tile.querySelector('.btn.talk'),
      hear: () => this._hear(tile),
    });
    tile._lens2 = new HcLensInset(tile, {
      swap: () => this._swapLens(tile),
      fold: (fold) => this._foldLens(tile, fold),
      every: () => HC_SNAPSHOT_MS,
      url: (cam, at) => this._stillUrl(cam.sd || cam.camera, at),
    });
    tile.querySelector('.tools').before(tile._lens2.el);
    // The button comes and goes with the player that can take the microphone
    stream.addEventListener('hc-player', () => this._renderTools(tile));
    tile._idle = new HcTileIdle(tile, {
      after: () => Math.max(0, Number(this._config.overlay_timeout) || 0) * 1000,
      busy: () => ['asking', 'set-open'].some((k) => tile.classList.contains(k)) || !!tile._lensDrag || tile._talk.held || (!!this._repeatBtn && tile.contains(this._repeatBtn)),
    });
    tile.addEventListener('fullscreenchange', () => this._fullscreenChanged(tile));
    tile.addEventListener('webkitfullscreenchange', () => this._fullscreenChanged(tile));
    // The players report their first frame (load) and whether the stream carries sound (streams).
    // Spinner until then, and again when the stream drops.
    hcWatchPlay(stream, () => stream.media(), (on) => (on || stream.stateObj) && tile.classList.toggle('loading', !on));
    tile.addEventListener('streams', (ev) => {
      if (!ev.detail?.hasAudio || tile._audio) return;
      tile._audio = true;
      this._renderTools(tile);
    });
    // Home Assistant's WebRTC player drops the sound of a muted session (it never adds its audio track), so
    // a muted WebRTC stream always says it has none: G.711 cameras (Tapo C2xx…), whose sound only WebRTC
    // plays, never got the button. A camera that can play WebRTC gets it, as soon as its capabilities are
    // known (whichever player is shown first); unmuting it plays the stream again (_replay) so that the
    // new session keeps its sound.
    const webRtc = (on) => {
      if (!on || tile._webrtc) return;
      tile._webrtc = true;
      if (tile._audio) return;
      tile._audio = true;
      this._renderTools(tile);
    };
    tile.addEventListener('camera-capabilities-changed', (ev) =>
      webRtc(!!ev.detail?.capabilities?.frontend_stream_types?.includes('web_rtc')),
    );
    tile.addEventListener('stream-type-changed', (ev) => {
      tile._stream._type = ev.detail?.type;
      webRtc(ev.detail?.type === 'web_rtc');
      this._renderKind(tile);
    });
    tile.addEventListener('load', () => this._renderKind(tile));
    // Fullscreen: a horizontal swipe of one finger, or of the mouse, goes to the next camera
    let sw = null;
    const openEl = tile.querySelector('.open');
    openEl.addEventListener('pointerdown', (ev) => {
      const one = ev.isPrimary && !(ev.button > 0) && this._fullscreen(tile) && tile._zoom.k === 1;
      sw = one ? { x: ev.clientX, y: ev.clientY, id: ev.pointerId } : null;
    });
    openEl.addEventListener('pointerup', (ev) => {
      if (!sw || ev.pointerId !== sw.id) return;
      const dx = ev.clientX - sw.x;
      const dy = ev.clientY - sw.y;
      sw = null;
      if (!this._fullscreen(tile) || tile._zoom.k !== 1) return;
      if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) {
        clearTimeout(tile._tap);
        tile._tap = null;
        // A mouse sends a click after it, which is no tap on either camera
        this._swiped = ev.timeStamp;
        this._stepFullscreen(tile, dx < 0 ? 1 : -1);
      }
    });
    openEl.addEventListener('pointercancel', () => {
      sw = null;
    });
    return tile;
  }

  // Name and buttons of a tile; the stream element itself is left alone.
  _fillTile(tile, cam, hd) {
    tile._cam = cam;
    tile._hd = hd;
    this._pickStream(tile);
    tile.dataset.cam = cam.key;
    tile.setAttribute('aria-label', cam.name);
    tile.querySelector('.open').title = cam.name;
    tile.querySelector('.label .text').textContent = cam.name;
    const unzoom = tile.querySelector('.unzoom');
    unzoom.title = this._t('zoom_reset');
    unzoom.setAttribute('aria-label', this._t('zoom_reset'));
    // Frigate unavailable: said on the image of the camera that stands for it, or in place of the image
    tile.querySelector('.na span').textContent = this._t(cam.down ? 'frigate_down' : 'unavailable');
    tile.querySelector('.fdown').hidden = !cam.down;
    tile.querySelector('.fdown span').textContent = this._t('frigate_down');
    tile.dataset.motion = cam.motion.join(' ');
    tile.dataset.detect = (cam.detect || []).join(' ');
    tile.dataset.sound = cam.sound.join(' ');
    tile.querySelector('.mot').setAttribute('aria-label', this._t('motion'));
    if (!this._fullscreen(tile)) tile._stream.aspectRatio = hcRatio(this._config.aspect_ratio);
    this._renderTools(tile);
    this._renderKind(tile);
    tile._lens2.render(this._strings, cam.lenses && hcLensView(cam.lenses[0].asked).fold);
    tile._idle.wake();
  }

  // ── The second lens of a tile (dual-lens.js) ──
  // A camera's still picture, `at` a time; null while it is unavailable
  _stillUrl(entity, at) {
    const st = this._hass?.states?.[entity];
    if (!st || st.state === 'unavailable') return null;
    const pic = st.attributes?.entity_picture || `/api/camera_proxy/${entity}`;
    return `${pic}${pic.includes('?') ? '&' : '?'}_t=${at}`;
  }

  _foldLens(tile, fold) {
    hcLensView(tile._cam.lenses[0].asked, { fold });
    tile._lens2.render(this._strings, fold);
    this._syncTiles();
    // The button pressed is gone: the focus goes to the one in its place
    tile._lens2.el.querySelector(fold ? '.lpill' : '.inset').focus({ preventScroll: true });
  }

  // The other lens large and live, in the same player; the sound stays on
  async _swapLens(tile) {
    if (tile === this._pipTile) await this._togglePip(tile);
    const cam = tile._cam;
    if (!cam?.lenses) return;
    // Each lens its own quality select: the fullscreen quality moves to the other one's. A select for both stays as it is
    const other = this._fullscreen(tile) && cam.lenses[1 - cam.big].quality !== cam.quality;
    this._stopRepeat();
    if (other) this._fullQuality(tile, false);
    tile._zoom.reset();
    tile._keepSound = true;
    hcLensView(cam.lenses[0].asked, { swap: !cam.big });
    this._camsMemo = null;
    this._update();
    if (other) this._fullQuality(tile, true);
  }

  // ── The stream of a tile (juju35/ha-camera#148) ──
  // hd or sd, the stream of a camera in fullscreen: picked there, else the wall's `fullscreen_quality`; null: the grid's.
  _fullWant(tile) {
    if (tile._pick) return tile._pick;
    const q = String(this._config.fullscreen_quality || '').toLowerCase();
    return q === 'hd' || q === 'sd' ? q : null;
  }

  // The camera entity and the Frigate stream a tile plays, in the grid's quality or the fullscreen one. In picture in
  // picture, the stream stays as it is: another one would close the window. `same`: the camera was playing in its other
  // stream, its sound goes on.
  _pickStream(tile, same = false) {
    const cam = tile._cam;
    if (!cam) return;
    const want = this._fullWant(tile);
    const full = want && this._fullscreen(tile);
    if (want && tile === this._pipTile && tile._entity) return;
    const hd = full ? want === 'hd' : tile._hd && (!this._light() || this._fullscreen(tile));
    const entity = hd || !cam.sd ? cam.camera : cam.sd;
    const frigate = this._frigateSource(cam, hd);
    if (same && entity !== tile._entity) tile._keepSound = true;
    tile._entity = entity;
    tile._stream.frigate = frigate;
  }

  // A camera that switches its stream itself (Tapo Cameras): its own select goes to the fullscreen quality, and back to
  // what it was on the way out, for every viewer.
  _fullQuality(tile, on) {
    const want = this._fullWant(tile);
    const id = tile._cam?.quality;
    if (on) {
      if (!want || !id || tile._before || !this._usable(id) || this._state(id) === want) return;
      tile._before = { id, option: this._state(id) };
      this._call('select', 'select_option', { entity_id: id, option: want }).catch(() => {});
    } else if (tile._before && tile !== this._pipTile) {
      const { id: entity_id, option } = tile._before;
      tile._before = null;
      this._call('select', 'select_option', { entity_id, option }).catch(() => {});
    }
  }

  // HD or SD picked in fullscreen: for this camera, until it leaves fullscreen.
  _pickQuality(tile, q) {
    if (q === this._fullShown(tile)) return;
    tile._pick = q;
    const id = tile._cam.quality;
    if (id && this._usable(id)) {
      tile._before ||= { id, option: this._state(id) };
      this._call('select', 'select_option', { entity_id: id, option: q }).catch(() => {});
    }
    this._pickStream(tile, true);
    this._syncTiles();
  }

  // The quality a tile shows in fullscreen
  _fullShown(tile) {
    const id = tile._cam?.quality;
    if (!tile._pick && id && this._usable(id)) return this._state(id) === 'sd' ? 'sd' : 'hd';
    return this._fullWant(tile) || (tile._hd ? 'hd' : 'sd');
  }

  // Its HD / SD switch there: only for a camera that has both
  _renderFullQuality(tile, full) {
    const cam = tile._cam;
    const has = full && !!(cam.sd || cam.sdStream || cam.quality);
    let el = tile.querySelector('.fullq');
    if (!has) {
      el?.remove();
      return;
    }
    if (!el) {
      el = document.createElement('div');
      el.className = 'fullq';
      el.setAttribute('role', 'group');
      tile.querySelector('.label').append(el);
    }
    el.setAttribute('aria-label', this._strings?.quality);
    el.innerHTML = ['hd', 'sd']
      .map((q) => `<span class="fq" data-action="fullq" data-q="${q}" role="button" tabindex="0">${hcEsc(this._strings?.[q])}</span>`)
      .join('');
    this._syncFullQuality(tile);
  }

  _syncFullQuality(tile) {
    const on = tile.querySelector('.fullq') ? this._fullShown(tile) : null;
    if (!on) return;
    for (const b of tile.querySelectorAll('.fq')) {
      b.classList.toggle('on', b.dataset.q === on);
      b.setAttribute('aria-pressed', String(b.dataset.q === on));
    }
  }

  // Buttons of a tile: pan & tilt, sound (when the stream has some), and the camera dialog. In
  // fullscreen: sound and an exit button; the arrows are always shown there, and the dialog would open
  // behind the fullscreen tile.
  _renderTools(tile) {
    const cam = tile._cam;
    if (!cam) return;
    const full = this._fullscreen(tile);
    const frigateUrl = this._frigateUrl(cam);
    const presets = cam.ptz && cam.preset ? this._hass?.states?.[cam.preset]?.attributes?.options || [] : [];
    const replies = cam.reply ? this._hass?.states?.[cam.reply]?.attributes?.options || [] : [];
    // The camera's settings, in fullscreen only: behind one button
    const fullSels = full
      ? [
          ['dnsl', cam.dayNight, 'day_night'],
          ['flmsl', cam.floodlightMode, 'lamp_mode'],
          ['arsl', cam.autoReply, 'auto_reply'],
        ]
          .map(([cls, id, key]) => [cls, id, key, id ? this._options(id) : []])
          .filter(([, , , opts]) => opts.length)
      : [];
    const chime = full && cam.chime ? cam.chime : null;
    const talk = tile._stream.canTalk;
    const sig = JSON.stringify([talk, cam.ptz, cam.lens, full, tile._audio, frigateUrl, cam.switches, cam.mrec, cam.light, cam.track, cam.siren, cam.preset, presets, cam.reply, replies, fullSels, chime, !!(cam.sd || cam.sdStream || cam.quality)]);
    if (sig === tile._toolsSig) return;
    tile._toolsSig = sig;
    this._renderFullQuality(tile, full);

    tile.querySelector('.open').setAttribute('aria-label', full ? this._t('exit_fullscreen') : this._t('open', { c: cam.name }));
    const btn = (cls, attrs, icon, label) =>
      `<span class="btn ${cls}" ${attrs} role="button" tabindex="0" title="${hcEsc(label)}" aria-label="${hcEsc(label)}">` +
      `<ha-icon icon="${icon}"></ha-icon></span>`;
    let tools = '';
    if (cam.ptz && !full) tools += btn('ptz', 'data-action="ptz"', 'mdi:arrow-all', this._t('ptz'));
    else if (cam.lens && !full) tools += btn('ptz', 'data-action="ptz"', 'mdi:magnify-plus-outline', this._t('lens'));
    if (tile._audio) tools += btn('sound', 'data-action="sound"', 'mdi:volume-off', this._t('sound_on'));
    if (hcPipSupported()) tools += btn('pip', 'data-action="pip"', 'mdi:picture-in-picture-bottom-right', this._t('pip'));
    if (frigateUrl && !full) tools += btn('frigate', 'data-action="frigate"', 'mdi:open-in-new', this._t('open_frigate'));
    if (fullSels.length || chime) tools += btn('cset', 'data-action="cset" aria-expanded="false"', 'mdi:tune-variant', this._t('settings'));
    if (full) tools += btn('full', 'data-action="fullscreen"', 'mdi:fullscreen-exit', this._t('exit_fullscreen'));
    else tools += btn('details', 'data-action="details"', 'mdi:information-outline', this._t('details'));
    tile.querySelector('.tools').innerHTML = tools;
    tile.querySelector('.pad').innerHTML = cam.ptz
      ? HC_PTZ_DIRS.filter((d) => cam.ptz[d])
          .map((d) =>
            btn(
              `move ${d}`,
              `data-action="move" data-dir="${d}" data-entity="${hcEsc(cam.ptz[d])}"` +
                (cam.ptz.service ? ` data-service="${cam.ptz.service}"` : '') +
                (cam.ptz.stop ? ` data-stop="${hcEsc(cam.ptz.stop)}"` : '') +
                (cam.ptz.service === 'frigate' || cam.ptz.stop ? ' data-cont="1"' : ''),
              HC_PTZ_ICONS[d],
              this._t(`move_${d}`),
            ),
          )
          .join('') +
        (cam.ptz.guard
          ? btn(
              'move guard',
              `data-action="guard" data-entity="${hcEsc(cam.ptz.guard)}"`,
              'mdi:home-outline',
              this._t('ptz_guard'),
            )
          : '')
      : '';
    this._renderLens(tile, cam.lens);
    let frs = tile.querySelector('.frs');
    if (!frs) {
      frs = document.createElement('div');
      frs.className = 'frs';
      tile.querySelector('.pad').before(frs);
    }
    // Frigate's switches, then the camera's own: its lamp (a baby camera's night light, a spotlight, a floodlight), its
    // auto tracking and its alarm
    const switches = [...cam.switches, ['mrec', cam.mrec], ['light', cam.light], ['track', cam.track], ['patrol', cam.ptz?.patrol], ['siren', cam.siren]].filter(([, e]) => e);
    const hasReply = !presets.length && replies.length > 0;
    const rlabel = hasReply ? this._t('reply') : '';
    const icon = (action, entity) =>
      action === 'light' ? HC_LIGHT_ICONS[hcLightKind(this._hass, entity)] : HC_SWITCH_ICONS[action];
    frs.innerHTML =
      (talk ? btn('talk', 'data-action="talk" aria-pressed="false"', 'mdi:microphone', this._t('hold_talk')) : '') +
      switches.map(([action, entity]) => btn(action, `data-action="${action}" data-entity="${hcEsc(entity)}"`, icon(action, entity), '')).join('') +
      (hasReply ? btn('reply', 'data-action="reply"', 'mdi:message-reply-text-outline', rlabel) : '');
    tile._talk.sync();
    // In fullscreen, the talk button is larger
    const corner = switches.length + (hasReply ? 1 : 0) + (talk ? (full ? 1.4 : 1) : 0);
    tile.classList.toggle('has-frs', corner > 0);
    // The name stops before as many buttons as there are
    tile.style.setProperty('--frs-n', String(corner));
    if (!cam.siren) this._sirenAsk(tile, null);
    // Preset positions with the arrows (Reolink's PTZ preset select)
    let sel = tile.querySelector('.presetsel');
    if (presets.length) {
      if (!sel) {
        sel = document.createElement('select');
        sel.className = 'presetsel';
        tile.querySelector('.pad').before(sel);
      }
      sel.dataset.preset = cam.preset;
      sel.setAttribute('aria-label', this._t('ptz_preset'));
      sel.innerHTML =
        `<option value="" disabled selected>${hcEsc(this._t('ptz_preset'))}</option>` +
        presets.map((o) => `<option value="${hcEsc(o)}">${hcEsc(o)}</option>`).join('');
    } else sel?.remove();
    // Quick reply messages (Reolink doorbell), when there is no PTZ preset list in that corner
    let rsel = tile.querySelector('.replysel');
    if (hasReply) {
      if (!rsel) {
        rsel = document.createElement('select');
        rsel.className = 'replysel';
        tile.querySelector('.pad').before(rsel);
      }
      rsel.dataset.reply = cam.reply;
      rsel.setAttribute('aria-label', rlabel);
      rsel.innerHTML =
        `<option value="" disabled selected>${hcEsc(rlabel)}</option>` +
        replies.map((o) => `<option value="${hcEsc(o)}">${hcEsc(o)}</option>`).join('');
    } else {
      rsel?.remove();
      tile.classList.remove('reply-open');
    }
    tile.classList.toggle('has-ptz', !!cam.ptz);
    tile.classList.toggle('has-lens', !!cam.lens);
    let fbar = tile.querySelector('.fullbar');
    if (fullSels.length || chime) {
      if (!fbar) {
        fbar = document.createElement('div');
        fbar.className = 'fullbar';
        fbar.setAttribute('role', 'group');
        tile.querySelector('.pad').before(fbar);
      }
      fbar.setAttribute('aria-label', this._t('settings'));
      fbar.innerHTML =
        fullSels
          .map(([cls, id, key, opts]) => `<label><span>${hcEsc(this._t(key))}</span><select class="${cls}" data-select="${hcEsc(id)}">${opts.map(([o, text]) => `<option value="${hcEsc(o)}">${hcEsc(text)}</option>`).join('')}</select></label>`)
          .join('') + (chime ? `<div class="row"><span>${hcEsc(this._t('chime'))}</span>${btn('chime', `data-action="chime" data-entity="${hcEsc(chime)}"`, 'mdi:bell-ring-outline', '')}</div>` : '');
    } else {
      fbar?.remove();
      tile.classList.remove('set-open');
    }
    tile.querySelector('.btn.cset')?.setAttribute('aria-expanded', String(tile.classList.contains('set-open')));
    if (!cam.ptz && !cam.lens) tile.classList.remove('ptz-open');
    this._soundIcon(tile);
    this._syncPtz(tile);
    this._syncFrigate(tile);
  }

  // Live state of every tile: the camera's state object, and which PTZ buttons can be pressed.
  // While the page is hidden (other tab, phone locked) or the card off screen, the players are emptied,
  // which closes the streams; they connect again once it shows.
  _syncTiles() {
    if (!this._tiles || !this._hass) return;
    for (const tile of this._tiles.values()) {
      const paused = this._paused(tile);
      const st = this._hass.states[tile._entity];
      const ok = !!st && st.state !== 'unavailable';
      tile.classList.toggle('off', !ok);
      if (!ok) {
        const cam = tile._cam;
        const sleepOn = !!cam?.sleep && this._state(cam.sleep) === 'on';
        const naIcon = sleepOn ? 'mdi:sleep' : 'mdi:cctv-off';
        const naText = this._t(sleepOn ? 'asleep' : cam?.down ? 'frigate_down' : 'unavailable');
        const naI = tile.querySelector('.na ha-icon');
        const naS = tile.querySelector('.na span');
        if (naI && naI.getAttribute('icon') !== naIcon) naI.setAttribute('icon', naIcon);
        if (naS && naS.textContent !== naText) naS.textContent = naText;
      }
      if (!ok && tile._zoom.k > 1) tile._zoom.reset();
      const stream = tile._stream;
      // Older Home Assistant versions take hass; newer ones read it from the page (Lit context) and
      // do not declare it, so it is only given to a player that asks for it.
      if (stream.constructor.elementProperties?.has?.('hass')) stream.hass = this._hass;
      const obj = ok && !paused ? st : undefined;
      // A new camera (or the same one coming back) loads again: spinner until its first frame, and
      // its sound is unknown until its player says. A mere state update keeps both.
      // (Not while a replay has emptied the player on purpose.)
      if (!tile._replaying && obj?.entity_id !== stream.stateObj?.entity_id) {
        tile.classList.toggle('loading', !!obj);
        const keep = tile._keepSound && !!obj;
        if (!keep) tile._webrtc = false;
        if (tile._audio && !keep) {
          tile._audio = false;
          stream.muted = true;
          this._renderTools(tile);
        }
      }
      if (obj) tile._keepSound = false;
      // A camera that switched its stream itself (Tapo Cameras: the stream_quality attribute) plays again,
      // so the player negotiates the new stream instead of keeping the old one.
      const q = obj?.attributes?.stream_quality;
      const replay = obj && stream.stateObj && tile._q !== undefined && q !== tile._q;
      if (obj) tile._q = q;
      if (replay) this._replay(tile);
      else if (stream.stateObj !== obj && !tile._replaying) stream.stateObj = obj;
      this._syncPtz(tile);
      this._syncFrigate(tile);
      this._syncFullQuality(tile);
      this._syncBattery(tile);
      this._syncFullSelects(tile);
      tile._lens2.sync(this.isConnected && !paused);
    }
  }

  _syncBattery(tile) {
    const cam = tile._cam;
    const bat = tile.querySelector('.bat');
    if (bat) {
      const raw = cam?.battery ? this._state(cam.battery) : undefined;
      const pct = raw !== undefined ? Number.parseFloat(raw) : Number.NaN;
      const low = Number.isFinite(pct) && pct <= 20;
      const chg = !!cam?.batteryState && this._state(cam.batteryState) === 'charging';
      const show = low || chg;
      if (bat.hidden !== !show) bat.hidden = !show;
      if (bat.classList.contains('chg') !== chg) bat.classList.toggle('chg', chg);
      if (show) {
        const text = Number.isFinite(pct) ? `${Math.round(pct)}%` : '';
        const icon = chg ? 'mdi:battery-charging' : 'mdi:battery-alert-variant-outline';
        const label = chg ? this._t('charging') : this._hass?.states?.[cam.battery]?.attributes?.friendly_name || text;
        if (bat._drawn !== icon + text) {
          bat._drawn = icon + text;
          bat.innerHTML = `<ha-icon icon="${icon}"></ha-icon>${hcEsc(text)}`;
        }
        const aria = text ? `${label}: ${text}` : label;
        if (bat.title !== label || bat.getAttribute('aria-label') !== aria) {
          bat.title = label;
          bat.setAttribute('aria-label', aria);
        }
      }
    }
    const slp = tile.querySelector('.slp');
    if (slp) {
      const asleep = !!cam?.sleep && this._state(cam.sleep) === 'on';
      if (slp.hidden !== !asleep) slp.hidden = !asleep;
      if (asleep) {
        const label = this._t('asleep');
        if (slp.title !== label) {
          slp.title = label;
          slp.setAttribute('aria-label', label);
        }
      }
    }
    const wif = tile.querySelector('.wif');
    if (wif) {
      const st = cam?.wifiSignal ? this._hass?.states?.[cam.wifiSignal] : null;
      const val = st ? Number.parseFloat(st.state) : Number.NaN;
      const unit = st?.attributes?.unit_of_measurement || '';
      const weak = Number.isFinite(val) && (unit.toLowerCase() === 'dbm' || val < 0 ? val <= -80 : unit === '%' ? val <= 20 : val <= 1);
      if (wif.hidden !== !weak) wif.hidden = !weak;
      if (weak) {
        const label = `${this._t('wifi')}: ${Math.round(val)}${unit ? ` ${unit}` : ''}`;
        if (wif.title !== label) {
          wif.title = label;
          wif.setAttribute('aria-label', label);
        }
      }
    }
  }

  _syncFullSelects(tile) {
    for (const sel of tile.querySelectorAll('.fullbar select')) {
      const id = sel.dataset.select;
      const state = this._state(id);
      if (state && sel.value !== state && [...sel.options].some((o) => o.value === state)) sel.value = state;
      const dis = !this._usable(id);
      if (sel.disabled !== dis) sel.disabled = dis;
    }
  }

  _syncPtz(tile) {
    if (!tile._cam?.ptz && !tile._cam?.lens) return;
    for (const b of tile.querySelectorAll('.move, .lz')) {
      const state = this._state(b.dataset.entity);
      // A button never pressed is unknown too, but a number that is unknown cannot be stepped
      b.classList.toggle('dis', state === 'unavailable' || (!!b.dataset.level && !Number.isFinite(Number.parseFloat(state))));
    }
    this._syncLens(tile);
  }

  // The optical zoom's bar: − and +, with a slider between them when the camera tells its zoom (a number)
  _renderLens(tile, lens) {
    const bar = tile.querySelector('.lens');
    // The same lens drawn again (fullscreen): the value asked for still holds
    if (!lens?.level || bar.querySelector('input')?.dataset.lens !== lens.level) tile._lensWant = null;
    tile._lensDrag = false;
    if (!lens) {
      bar.innerHTML = '';
      return;
    }
    bar.setAttribute('aria-label', this._t('lens'));
    const btn = (dir, icon) => {
      const entity = lens.level || lens.entity || lens[dir];
      if (!entity) return '';
      const label = hcEsc(this._t(`lens_${dir}`));
      return (
        `<span class="lz" data-action="lens" data-dir="${dir}" data-entity="${hcEsc(entity)}"` +
        (lens.service ? ` data-service="${hcEsc(lens.service)}"` : '') +
        (lens.level ? ' data-level="1"' : '') +
        (lens.stop ? ` data-stop="${hcEsc(lens.stop)}"` : '') +
        (lens.service === 'frigate' || lens.stop ? ' data-cont="1"' : '') +
        ` role="button" tabindex="0" title="${label}" aria-label="${label}"><ha-icon icon="${icon}"></ha-icon></span>`
      );
    };
    const level = lens.level ? `<input type="range" data-lens="${hcEsc(lens.level)}" aria-label="${hcEsc(this._t('lens_level'))}">` : '';
    bar.innerHTML = btn('out', 'mdi:minus') + level + btn('in', 'mdi:plus');
  }

  // The number's range and value; the value asked for stays until the camera reports it (its integration may be slow)
  _lensRange(entity) {
    const st = this._hass?.states?.[entity];
    const { min = 0, max = 100, step = 1 } = st?.attributes || {};
    return { min: Number(min), max: Number(max), step: Number(step) || 1, value: Number(st?.state) };
  }

  _syncLens(tile) {
    const input = tile.querySelector('.lens input');
    if (!input) return;
    const { min, max, step, value } = this._lensRange(input.dataset.lens);
    const known = Number.isFinite(value);
    input.disabled = !known;
    if (tile._lensDrag) return;
    if (tile._lensWant !== null && Math.abs(value - tile._lensWant) < step) tile._lensWant = null;
    // Written only when they change: this runs at every state of the home
    for (const [k, v] of Object.entries({ min, max, step })) if (input[k] !== String(v)) input[k] = v;
    input.value = tile._lensWant ?? (known ? value : min);
    this._fillLens(input);
  }

  _fillLens(input) {
    const span = input.max - input.min;
    input.style.setProperty('--v', `${span > 0 ? Math.round(((input.value - input.min) / span) * 100) : 0}%`);
  }

  // `rest`: sent once no other value comes for that long
  _setLens(tile, entity, value, rest = 0) {
    tile._lensWant = value;
    clearTimeout(tile._lensTimer);
    clearTimeout(tile._lensSend);
    // Refused or never reported: back to what the camera says, unless another value was asked for since
    const drop = () => {
      if (tile._lensWant !== value) return;
      tile._lensWant = null;
      this._syncLens(tile);
    };
    // Still not there: a slow lens was read on its way, and its integration may not look again before a minute. Asked for
    // once, then shown as it is.
    const ask = () => {
      if (tile._lensWant !== value) return;
      const later = () => {
        if (tile._lensWant === value) tile._lensTimer = setTimeout(drop, HC_LENS_READ_MS);
      };
      this._call('homeassistant', 'update_entity', { entity_id: entity }).then(later, drop);
    };
    const send = () => {
      tile._lensTimer = setTimeout(ask, HC_LENS_WAIT_MS);
      this._call(entity.split('.')[0], 'set_value', { entity_id: entity, value }).catch(drop);
    };
    if (rest) tile._lensSend = setTimeout(send, rest);
    else send();
    this._syncLens(tile);
  }

  // − or +: a tenth of the range, a button, or the integration's own action
  _moveLens(b) {
    const { entity, dir, service } = b.dataset;
    if (service === 'frigate') this._call('frigate', 'ptz', { entity_id: entity, action: 'zoom', argument: dir }).catch(() => {});
    // Relative: the stop Home Assistant sends after a continuous move leaves the zoom running
    else if (service === 'onvif') this._call('onvif', 'ptz', { entity_id: entity, zoom: `ZOOM_${dir.toUpperCase()}`, move_mode: 'RelativeMove', distance: 0.1, speed: 0.5 }).catch(() => {});
    else if (b.dataset.level) {
      const tile = b.closest('.tile');
      const { min, max, step, value } = this._lensRange(entity);
      const from = tile?._lensWant ?? value;
      if (!tile || !Number.isFinite(from)) return;
      const by = Math.max(step, Math.round((max - min) / 10 / step) * step);
      const to = Number(Math.max(min, Math.min(max, from + (dir === 'in' ? by : -by))).toFixed(4));
      if (to !== from) this._setLens(tile, entity, to, HC_LENS_SEND_MS);
    } else this._call('button', 'press', { entity_id: entity }).catch(() => {});
  }

  // Fullscreen: the browser's own (the tile is the fullscreen element), or the card's (iPhone).
  // ── Every camera in fullscreen, side by side ──
  // The wall itself is the fullscreen element, or covers the page where the browser has none (iPhone). A tap on a
  // camera still puts it fullscreen alone, over the wall, and leaves it back to the wall.
  toggleWall() {
    if (this._wallPseudo) this._setWallPseudo(false);
    else if (this._wallFull()) (document.exitFullscreen || document.webkitExitFullscreen)?.call(document);
    else {
      this._back = hcKeepScroll(this);
      const fallback = () => this._setWallPseudo(true);
      const request = this.requestFullscreen || this.webkitRequestFullscreen;
      if (!request) fallback();
      else {
        try {
          Promise.resolve(request.call(this)).catch(fallback);
        } catch (_e) {
          fallback();
        }
      }
    }
  }

  // More than four cameras on the whole screen: their pictures are small, their SD stream spares the network. One alone
  // plays its fullscreen quality.
  _light() {
    return !!this._wallOn && (this._tiles?.size || 0) > 4;
  }

  _wallFull() {
    if (this._wallPseudo) return true;
    // The wall stays in fullscreen under a camera alone.
    let own = false;
    try {
      own = !!this.matches?.(':fullscreen');
    } catch (_e) {
      // Home Assistant's app for the Mac: its pages have no fullscreen, and the selector is an error there
    }
    return own || (this.getRootNode?.().webkitFullscreenElement ?? null) === this;
  }

  _setWallPseudo(on) {
    this._wallPseudo = on;
    this._topLayer(this, on);
    const styles = [document.documentElement.style, document.body.style];
    if (on) this._overflow ||= styles.map((s) => s.overflow);
    styles.forEach((s, i) => {
      s.overflow = on ? 'hidden' : this._overflow?.[i] || '';
    });
    if (!on) this._overflow = null;
    this._wallChanged();
  }

  _wallChanged() {
    const on = this._wallFull();
    if (on !== !!this._wallOn) {
      this._wallOn = on;
      this.toggleAttribute('wall', on);
      this._keepAwake(on);
      for (const tile of this._tiles?.values() || []) this._pickStream(tile, true);
      this._syncTiles();
    }
    this._fitWall();
    if (!on) {
      this._back?.();
      this._back = null;
    }
  }

  // As many columns as make the pictures the largest
  _fitWall() {
    const { el, columns } = this._grid || {};
    if (!el) return;
    el.style.gridTemplateColumns = this._wallOn ? `repeat(${hcWallColumns(window.innerWidth, window.innerHeight, el.children.length || 1)}, minmax(0, 1fr))` : columns;
    const label = this._t('exit_fullscreen');
    const exit = this.shadowRoot.querySelector('.wallx');
    exit.title = label;
    exit.setAttribute('aria-label', label);
  }

  _fullscreen(tile) {
    const root = this.shadowRoot;
    return (
      !!tile &&
      (root.fullscreenElement === tile || root.webkitFullscreenElement === tile || tile.classList.contains('pseudo'))
    );
  }

  // The card's own fullscreen, where pages cannot use the browser's (iPhone): the tile covers the
  // screen with position: fixed. It stays where it is in the page, so its stream keeps playing.
  _setPseudo(tile, on) {
    tile.classList.toggle('pseudo', on);
    this._pseudo = on ? tile : null;
    this._topLayer(tile, on);
    // The tile only covers the page: a drag on the image would still scroll the dashboard behind it.
    // The page's own overflow is put back on the way out, not cleared.
    const html = document.documentElement.style;
    const body = document.body.style;
    if (on) {
      if (!this._overflow) this._overflow = [html.overflow, body.overflow];
      html.overflow = 'hidden';
      body.overflow = 'hidden';
    } else if (this._overflow && !this._wallPseudo) {
      [html.overflow, body.overflow] = this._overflow;
      this._overflow = null;
    }
    this._fullscreenChanged(tile);
  }

  // In a dashboard, an ancestor of the card (a section, a theme's transform, filter or backdrop-filter on
  // ha-card, containment) holds a position: fixed tile inside the card, as in the Home Assistant app where
  // the browser's fullscreen is not offered. The tile is raised to the top layer as a popover, which no
  // ancestor confines; it stays in place in the page, so its stream keeps playing.
  _topLayer(tile, on) {
    if (typeof tile.showPopover !== 'function') return;
    try {
      if (on) {
        tile.setAttribute('popover', 'manual');
        if (!tile.matches(':popover-open')) tile.showPopover();
      } else if (tile.hasAttribute('popover')) {
        if (tile.matches(':popover-open')) tile.hidePopover();
        tile.removeAttribute('popover');
      }
    } catch (_e) {
      tile.removeAttribute('popover');
    }
  }

  // The stream badge of a tile: WebRTC, HLS, MJPEG, or the refreshed still of a camera without a live stream.
  _renderKind(tile) {
    const el = tile.querySelector('.kind');
    const kind = tile._stream?.kind;
    if (!el) return;
    el.hidden = !kind;
    el.textContent = kind ? (kind === 'still' ? this._t('kind_still') : { webrtc: 'WebRTC', hls: 'HLS', mjpeg: 'MJPEG' }[kind]) : '';
  }

  // Picture in picture of a tile: its <video>; MJPEG and stills are drawn into a canvas whose stream plays in
  // a hidden <video> (a still image cannot go picture in picture). Pressed again, or on another tile, it closes.
  async _togglePip(tile) {
    const current = document.pictureInPictureElement;
    if (current) {
      const mine = current === this._pipVideo || tile.contains(current) || hcFindMedia(tile, 'video') === current;
      await document.exitPictureInPicture().catch(() => {});
      if (mine) return;
    }
    const media = tile._stream.media();
    if (!media) return;
    const video = media.localName === 'video' ? media : await this._pipCanvas(media);
    if (!video) return;
    try {
      if (video.requestPictureInPicture && document.pictureInPictureEnabled) await video.requestPictureInPicture();
      else if (video.webkitSetPresentationMode) {
        video.webkitSetPresentationMode(video.webkitPresentationMode === 'picture-in-picture' ? 'inline' : 'picture-in-picture');
      }
      this._pipTile = tile;
      const left = () => {
        if (this._pipTile !== tile) return;
        this._pipTile = null;
        // Left fullscreen meanwhile: back to the grid's stream
        if (!this._fullscreen(tile)) this._fullQuality(tile, false);
        if (!this._fullscreen(tile)) tile._pick = null;
        this._pickStream(tile, true);
        this._syncLive();
      };
      video.addEventListener('leavepictureinpicture', left, { once: true });
      video.addEventListener('webkitpresentationmodechanged', () => video.webkitPresentationMode !== 'picture-in-picture' && left());
    } catch (_err) {
      this._stopPipCanvas();
    }
  }

  // A hidden <video> playing an image redrawn 4 times a second, until picture in picture closes.
  async _pipCanvas(img) {
    this._stopPipCanvas();
    const canvas = document.createElement('canvas');
    const draw = () => {
      if (!img.naturalWidth) return;
      if (canvas.width !== img.naturalWidth) [canvas.width, canvas.height] = [img.naturalWidth, img.naturalHeight];
      try {
        canvas.getContext('2d').drawImage(img, 0, 0);
      } catch (_err) {
        // A tainted image (another origin): the last frame stays
      }
    };
    draw();
    if (!canvas.captureStream) return null;
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.style.cssText = 'position: absolute; width: 1px; height: 1px; opacity: 0; pointer-events: none;';
    video.srcObject = canvas.captureStream(4);
    this.shadowRoot.append(video);
    this._pipVideo = video;
    this._pipTimer = setInterval(draw, 250);
    video.addEventListener('leavepictureinpicture', () => this._stopPipCanvas(), { once: true });
    await video.play().catch(() => {});
    return video;
  }

  _stopPipCanvas() {
    clearInterval(this._pipTimer);
    this._pipTimer = null;
    this._pipVideo?.remove();
    this._pipVideo = null;
  }

  // The screen stays awake while a camera is fullscreen (Screen Wake Lock; nothing where it is not offered).
  _keepAwake(on) {
    if (!on) {
      this._wakeLock?.release?.().catch?.(() => {});
      this._wakeLock = null;
      return;
    }
    if (this._wakeLock || !navigator.wakeLock?.request) return;
    navigator.wakeLock
      .request('screen')
      .then((lock) => {
        if (this._pseudo || this._wallFull() || this.shadowRoot.fullscreenElement || this.shadowRoot.webkitFullscreenElement) this._wakeLock = lock;
        else lock.release().catch(() => {});
      })
      .catch(() => {});
  }

  _fullscreenChanged(tile) {
    const on = this._fullscreen(tile);
    // Escape or the button right after a tap: that tap does not turn it round again
    clearTimeout(tile._tap);
    tile._tap = null;
    // Fullscreen, in and out, starts from the whole image
    tile._zoom.reset();
    this._keepAwake(on || this._wallFull());
    // The arrows are always shown in fullscreen: the grid's own toggle does not apply.
    tile.classList.remove('ptz-open', 'reply-open', 'set-open');
    tile._stream.fitMode = on ? 'contain' : 'cover';
    tile._stream.aspectRatio = on ? undefined : hcRatio(this._config.aspect_ratio);
    this._renderTools(tile);
    this._fullQuality(tile, on);
    if (!on && tile !== this._pipTile) tile._pick = null;
    this._pickStream(tile, true);
    this._syncTiles();
    if (!on) {
      tile._back?.();
      tile._back = null;
    }
    tile._idle.wake();
  }

  // The tile goes fullscreen with its buttons and its pan & tilt arrows. Where the browser cannot put
  // an element fullscreen (iPhone), or refuses, the card covers the screen itself.
  _toggleFullscreen(tile) {
    if (this._fullscreen(tile)) {
      if (tile.classList.contains('pseudo')) this._setPseudo(tile, false);
      else (document.exitFullscreen || document.webkitExitFullscreen)?.call(document);
      return;
    }
    tile._back = hcKeepScroll(tile);
    const fallback = () => this._setPseudo(tile, true);
    const request = tile.requestFullscreen || tile.webkitRequestFullscreen;
    if (!request) {
      fallback();
      return;
    }
    try {
      Promise.resolve(request.call(tile)).catch(fallback);
    } catch (_e) {
      fallback();
    }
  }

  // One camera is heard at a time
  _hushOthers(tile) {
    for (const t of this._tiles?.values() || []) {
      if (t === tile || t._stream.muted) continue;
      t._stream.muted = true;
      this._soundIcon(t);
    }
  }

  // Talking to a camera, its answer is heard: its sound on, the others' off. The microphone starts a session of its own
  // (or has one already), so the stream is not played again for it.
  _hear(tile) {
    if (!tile._stream.muted) return;
    this._hushOthers(tile);
    tile._stream.muted = false;
    this._soundIcon(tile);
  }

  _toggleSound(tile) {
    const on = tile._stream.muted;
    this._hushOthers(tile);
    tile._stream.muted = !on;
    this._soundIcon(tile);
    // A WebRTC session started muted has no sound at all: a new one, unmuted, has.
    // (The HLS that replaced a failed WebRTC already has it.)
    if (on && tile._webrtc && !tile._stream.hls) this._replay(tile);
    // One muted off screen stops
    this._syncTiles();
  }

  // Plays a tile's stream again with a new session. The player only restarts when its camera changes, and
  // within one update a cleared then restored camera is no change at all: the empty camera is rendered first.
  async _replay(tile) {
    const stream = tile._stream;
    if (!stream.stateObj || tile._replaying) return;
    tile._replaying = true;
    tile.classList.add('loading');
    stream.stateObj = undefined;
    try {
      await stream.updateComplete;
    } finally {
      tile._replaying = false;
      const st = this._hass?.states[tile._entity];
      if (st && st.state !== 'unavailable' && !this._paused(tile)) stream.stateObj = st;
      else tile.classList.remove('loading');
    }
  }

  _soundIcon(tile) {
    const b = tile.querySelector('.sound');
    if (!b) return;
    const on = !tile._stream.muted;
    const label = this._t(on ? 'sound_off' : 'sound_on');
    b.classList.toggle('on', on);
    b.title = label;
    b.setAttribute('aria-label', label);
    b.querySelector('ha-icon').setAttribute('icon', on ? 'mdi:volume-high' : 'mdi:volume-off');
  }

  _moreInfo(entityId) {
    this.dispatchEvent(new CustomEvent('hass-more-info', { detail: { entityId }, bubbles: true, composed: true }));
  }

  // PTZ: one press per tap, repeated while the arrow is held down.
  _move(b) {
    if (b.classList.contains('dis')) return;
    if (b.dataset.action === 'lens') {
      this._moveLens(b);
      return;
    }
    // Frigate and ONVIF: the camera moves until it is told to stop (_ptzStop)
    if (b.dataset.service === 'frigate') {
      this._call('frigate', 'ptz', { entity_id: b.dataset.entity, action: 'move', argument: b.dataset.dir }).catch(() => {});
      return;
    }
    if (b.dataset.service === 'onvif') {
      const axis = b.dataset.dir === 'left' || b.dataset.dir === 'right' ? 'pan' : 'tilt';
      // A short continuous move, repeated while the arrow is held: a lost release never leaves the camera turning
      this._call('onvif', 'ptz', {
        entity_id: b.dataset.entity,
        [axis]: b.dataset.dir.toUpperCase(),
        move_mode: 'ContinuousMove',
        speed: 0.5,
        continuous_duration: 0.6,
      }).catch(() => {});
      return;
    }
    this._call('button', 'press', { entity_id: b.dataset.entity }).catch(() => {});
  }

  // The end of a continuous move: Frigate's stop, or the stop button (Reolink)
  _ptzStop(b) {
    if (b.dataset.service === 'frigate') this._call('frigate', 'ptz', { entity_id: b.dataset.entity, action: 'stop' }).catch(() => {});
    else if (b.dataset.stop) this._call('button', 'press', { entity_id: b.dataset.stop }).catch(() => {});
  }

  // The alarm's confirmation, at the top of the tile (entity: shown for that siren; null: closed). It closes by itself
  // after HC_SIREN_ASK_MS, and with the tile (another camera, the card leaving the page).
  _sirenAsk(tile, entity) {
    clearTimeout(tile._sirenTimer);
    tile.querySelector('.sirenask')?.remove();
    tile.classList.toggle('asking', !!entity);
    if (!entity) return;
    const ask = document.createElement('div');
    ask.className = 'sirenask';
    ask.dataset.action = 'sirenask';
    ask.setAttribute('role', 'alertdialog');
    const text = this._t('siren_ask', { c: tile._cam?.name || '' });
    ask.setAttribute('aria-label', text);
    ask.classList.toggle('pre', !!tile._cam?.preSiren);
    const pre = tile._cam?.preSiren;
    const preOk = !!pre && !['unavailable', undefined].includes(this._state(pre));
    const b = (action, label, target = entity) =>
      `<span class="sbtn ${action}" data-action="${action}" data-entity="${hcEsc(target)}" role="button" tabindex="0">${hcEsc(label)}</span>`;
    ask.innerHTML = `<ha-icon icon="mdi:alarm-light"></ha-icon><span class="stext">${hcEsc(text)}</span>${preOk ? b('siren_pre', this._t('pre_siren'), pre) : ''}${b('siren_yes', this._t('siren_yes'))}${b('siren_no', this._t('cancel'))}`;
    tile.append(ask);
    ask.querySelector('.siren_no').focus({ preventScroll: true });
    tile._sirenTimer = setTimeout(() => this._sirenAsk(tile, null), HC_SIREN_ASK_MS);
  }

  // The switch buttons of a tile (Frigate's detection and recording, the lamp, auto tracking, the alarm): lit while on,
  // dimmed while off, greyed while unavailable.
  _syncFrigate(tile) {
    for (const b of tile.querySelectorAll('.frs .btn:not(.talk):not(.reply), .fullbar .btn.chime')) {
      const state = this._state(b.dataset.entity);
      const on = state === 'on';
      if (b.classList.contains('off') !== !on) b.classList.toggle('off', !on);
      if (b.classList.contains('busy') && state !== b._busyFrom) {
        clearTimeout(b._busyTimer);
        b._busyTimer = null;
        b._busyFrom = undefined;
        b.classList.remove('busy');
      }
      const action = b.dataset.action;
      if (action === 'chime') {
        const ic = b.querySelector('ha-icon');
        const wantIcon = on ? 'mdi:bell-ring-outline' : 'mdi:bell-off-outline';
        if (ic && ic.getAttribute('icon') !== wantIcon) ic.setAttribute('icon', wantIcon);
      }
      if (action === 'light') {
        const icon = b.querySelector('ha-icon');
        if (icon) {
          if (on) {
            const attrs = this._hass?.states?.[b.dataset.entity]?.attributes || {};
            const k = Number(attrs.color_temp_kelvin);
            const color = Number.isFinite(k) && k >= 5000 ? '#9fd4ff' : Number.isFinite(k) && k >= 3800 ? '#ffeaa8' : '#ffd54f';
            const br = Number(attrs.brightness);
            const opacity = Number.isFinite(br) && br > 0 ? (0.55 + (Math.min(255, br) / 255) * 0.45).toFixed(2) : '';
            if (icon._lc !== color) {
              icon._lc = color;
              icon.style.color = color;
            }
            if (icon._lo !== opacity) {
              icon._lo = opacity;
              icon.style.opacity = opacity;
            }
          } else {
            if (icon._lc) {
              icon._lc = '';
              icon.style.color = '';
            }
            if (icon._lo) {
              icon._lo = '';
              icon.style.opacity = '';
            }
          }
        }
      }
      // A siren whose state the camera does not report (unknown) can still be started
      const usable = action === 'siren' ? !['unavailable', undefined].includes(state) : this._usable(b.dataset.entity);
      if (b.classList.contains('dis') !== !usable) b.classList.toggle('dis', !usable);
      const label =
        action === 'patrol' || action === 'chime'
          ? this._t(action === 'chime' ? 'chime' : 'ptz_patrol')
          : this._t(`${action === 'light' ? hcLightKind(this._hass, b.dataset.entity) : HC_SWITCH_WORDS[action]}_${on ? 'on' : 'off'}`);
      if (b.title !== label || b.getAttribute('aria-pressed') !== String(on)) {
        b.title = label;
        b.setAttribute('aria-label', label);
        b.setAttribute('aria-pressed', String(on));
      }
    }
    // How many buttons the smallest tiles keep (the lit ones), and how many the small ones leave out: the name's place
    const own = [...tile.querySelectorAll('.frs .btn:not(.talk)')];
    const counts = { '--frs-on': own.filter((b) => !b.matches('.off, .patrol, .reply')).length, '--frs-less': own.filter((b) => b.matches('.mrec.off, .patrol.off')).length };
    for (const [k, v] of Object.entries(counts)) if (tile.style.getPropertyValue(k) !== String(v)) tile.style.setProperty(k, String(v));
  }

  // The choices of a select of Home Assistant, [value, text]: in the user's words when it has them
  _options(id) {
    const st = this._hass?.states?.[id];
    return (st?.attributes?.options || []).map((o) => [o, this._hass.formatEntityState?.(st, o) || o]);
  }

  _flashSent(btn) {
    if (!btn) return;
    clearTimeout(btn._sentTimer);
    btn.classList.remove('sent');
    btn.classList.add('sent');
    btn._sentTimer = setTimeout(() => {
      btn._sentTimer = null;
      btn.classList.remove('sent');
    }, 1200);
  }

  _markTileBusy(btn, entity) {
    if (!btn || !entity) return;
    btn._busyFrom = this._state(entity);
    clearTimeout(btn._busyTimer);
    btn.classList.add('busy');
    btn._busyTimer = setTimeout(() => {
      btn._busyTimer = null;
      btn._busyFrom = undefined;
      btn.classList.remove('busy');
    }, 4000);
  }

  _stepFullscreen(tile, dir) {
    const tiles = [...(this._tiles?.values() || [])].filter((t) => t.isConnected);
    if (tiles.length < 2) return;
    const idx = tiles.indexOf(tile);
    if (idx < 0) return;
    const next = tiles[(idx + dir + tiles.length) % tiles.length];
    // Where the page was goes with the fullscreen: put back once out of the last camera, not between two of them
    next._back = tile._back;
    tile._back = null;
    if (tile.classList.contains('pseudo')) {
      this._setPseudo(tile, false);
      this._setPseudo(next, true);
      next.querySelector('.open')?.focus({ preventScroll: true });
    } else if (this._fullscreen(tile)) {
      const exit = document.exitFullscreen || document.webkitExitFullscreen;
      const req = next.requestFullscreen || next.webkitRequestFullscreen;
      Promise.resolve(exit?.call(document))
        .catch(() => {})
        .then(() => {
          const done = () => next.querySelector('.open')?.focus({ preventScroll: true });
          if (req) Promise.resolve(req.call(next)).catch(() => this._setPseudo(next, true)).then(done);
          else {
            this._setPseudo(next, true);
            done();
          }
        });
    }
  }

  _frigateSource(cam, hd) {
    return hcFrigateSource(cam, hd);
  }

  // Where "Open in Frigate" goes: the `frigate.url` option, else the sidebar panel of a Frigate app (its slug ends
  // with frigate, or has frigate in it: Frigate, Frigate Proxy…). Null: no button.
  _frigateUrl(cam) {
    const fc = hcFrigateConf(this._config);
    if (!cam?.frigate || fc.open_in_frigate === false) return null;
    if (fc.url) return String(fc.url);
    const panels = Object.keys(this._hass?.panels || {}).filter((k) => /frigate/i.test(k));
    const panel = panels.find((k) => /proxy/i.test(k)) || panels[0];
    return panel ? `/${panel}` : null;
  }

  _openFrigate(url) {
    if (/^https?:\/\//i.test(url)) {
      window.open(url, '_blank', 'noopener');
      return;
    }
    history.pushState(null, '', url);
    window.dispatchEvent(new CustomEvent('location-changed', { detail: { replace: false } }));
  }

  // A service call as a promise, whether Home Assistant's callService throws, rejects or returns nothing.
  _call(domain, service, data) {
    try {
      return Promise.resolve(this._hass.callService(domain, service, data));
    } catch (err) {
      return Promise.reject(err);
    }
  }

  // The talk button pressed, or Enter / Space held down on it: true when it was one
  _onTalk(ev) {
    const b = ev.composedPath().find((n) => n.dataset?.action === 'talk');
    if (!b) return false;
    if (ev.button > 0) return true;
    ev.preventDefault();
    if (!ev.repeat) b.closest('.tile')?._talk.start(ev);
    return true;
  }

  _onPointerDown(ev) {
    if (this._onTalk(ev)) return;
    const pill = ev.composedPath().find((n) => n.dataset?.action === 'lens_open');
    if (pill && !(ev.button > 0)) pill.closest('.tile')._lens2.press();
    const b = ev.composedPath().find((n) => n.dataset?.action === 'move' || n.dataset?.action === 'lens');
    if (!b || ev.button > 0) return;
    this._stopRepeat();
    this._move(b);
    this._repeatBtn = b;
    // Continuous moves (Frigate, a stop button): one move from the press, a stop at the release, no repeat
    if (!b.dataset.cont) this._repeat = setTimeout(() => {
      this._repeat = setInterval(() => {
        // The arrow was re-rendered or its tile removed while held: its pointerup will never come.
        if (!b.isConnected) this._stopRepeat();
        else this._move(b);
      }, HC_PTZ_REPEAT_MS);
    }, HC_PTZ_HOLD_MS);
    // The release is heard on the window (it still arrives if the arrow is replaced meanwhile); the
    // listeners all go away together, so none piles up on the button.
    this._repeatAbort = new AbortController();
    const opts = { signal: this._repeatAbort.signal };
    const stop = () => this._stopRepeat();
    window.addEventListener('pointerup', stop, opts);
    window.addEventListener('pointercancel', stop, opts);
    b.addEventListener('pointerleave', stop, opts);
  }

  _stopRepeat() {
    if (this._repeatBtn?.dataset.cont && !this._repeatBtn.classList.contains('dis')) this._ptzStop(this._repeatBtn);
    clearTimeout(this._repeat);
    clearInterval(this._repeat);
    this._repeat = null;
    this._repeatBtn = null;
    this._repeatAbort?.abort();
    this._repeatAbort = null;
  }

  _onKey(ev) {
    const path = ev.composedPath();
    // HD / SD radio group: the arrow keys select the other option and move the focus to it.
    const radio = path.find((n) => n.dataset?.quality);
    if (radio && /^Arrow(Left|Right|Up|Down)$/.test(ev.key)) {
      ev.preventDefault();
      const other = radio.parentNode.querySelector(`[data-quality="${radio.dataset.quality === 'hd' ? 'sd' : 'hd'}"]`);
      other?.focus({ preventScroll: true });
      if ((other?.dataset.quality === 'hd') !== this._hd()) this._toggleQuality();
      return;
    }
    // Arrow keys move the camera whose pan & tilt arrows are shown (always, in fullscreen); not in the preset list nor on
    // the optical zoom's slider.
    if (ev.key?.startsWith('Arrow') && !path.some((n) => n.localName === 'select' || n.localName === 'input')) {
      const tile = path.find((n) => n.dataset?.cam);
      if (tile && this._fullscreen(tile) && !tile._cam?.ptz && (ev.key === 'ArrowLeft' || ev.key === 'ArrowRight')) {
        ev.preventDefault();
        this._stepFullscreen(tile, ev.key === 'ArrowRight' ? 1 : -1);
        return;
      }
      const shown = tile && (tile.classList.contains('ptz-open') || this._fullscreen(tile));
      const b = shown && tile.querySelector(`.move.${ev.key.slice(5).toLowerCase()}`);
      if (!b) return;
      ev.preventDefault();
      this._move(b);
      if (b.dataset.cont) setTimeout(() => this._ptzStop(b), HC_PTZ_HOLD_MS);
      return;
    }
    if (ev.key !== 'Enter' && ev.key !== ' ') return;
    if (this._onTalk(ev)) return;
    // Only the card's own controls: keys bubbling up from elsewhere keep their behaviour.
    if (!hcOwnControl(path)) return;
    ev.preventDefault();
    this._onClick(ev);
  }

  // A preset chosen: the camera goes there; the list shows its placeholder again
  // The optical zoom's slider: followed while it is dragged, sent once let go (each value is a move of the lens)
  _onLensInput(ev) {
    const input = ev.composedPath().find((n) => n.dataset?.lens);
    const tile = input?.closest('.tile');
    if (!tile) return false;
    tile._lensDrag = ev.type === 'input';
    if (tile._lensDrag) {
      this._fillLens(input);
      // Let go where it started, there is no change event
      tile._lensAbort?.abort();
      tile._lensAbort = new AbortController();
      const release = () => {
        tile._lensAbort.abort();
        setTimeout(() => {
          if (!tile._lensDrag) return;
          tile._lensDrag = false;
          this._syncLens(tile);
        });
      };
      for (const type of ['pointerup', 'pointercancel']) window.addEventListener(type, release, { signal: tile._lensAbort.signal, capture: true });
    } else this._setLens(tile, input.dataset.lens, Number(input.value));
    return true;
  }

  _onChange(ev) {
    if (this._onLensInput(ev)) return;
    const sel = ev.composedPath().find((n) => n.dataset?.preset || n.dataset?.reply || n.dataset?.select);
    if (!sel?.value) return;
    const tile = sel.closest('.tile');
    if (sel.dataset.select) {
      this._call('select', 'select_option', { entity_id: sel.dataset.select, option: sel.value }).catch(() => {});
      this._flashSent(sel);
      return;
    }
    this._call('select', 'select_option', { entity_id: sel.dataset.preset || sel.dataset.reply, option: sel.value }).catch(() => {});
    sel.selectedIndex = 0;
    if (sel.dataset.reply && tile) {
      tile.classList.remove('reply-open');
      this._flashSent(tile.querySelector('.btn.reply'));
    } else if (sel.dataset.preset) this._flashSent(sel);
  }

  _onClick(ev) {
    const path = ev.composedPath();
    if (this._swiped && ev.detail && ev.timeStamp - this._swiped < 100) {
      this._swiped = 0;
      return;
    }
    // The preset list is a native select: its clicks are its own
    if (path.some((n) => n.localName === 'select')) return;
    if (path.some((n) => n.dataset?.wall !== undefined)) {
      this.toggleWall();
      return;
    }
    const toggle = path.find((n) => n.dataset?.toggle);
    if (toggle) {
      const id = toggle.dataset.toggle;
      // One toggle at a time: taps while the switch has not answered are ignored, and so are taps on an
      // unavailable switch (its badge is disabled).
      if (this._isPending(id) || !this._usable(id)) return;
      // A camera as its own privacy control: turned on or off (cameras have no toggle action)
      const [domain] = id.split('.');
      const service = domain === 'camera' ? (this._state(id) === 'off' ? 'turn_on' : 'turn_off') : 'toggle';
      this._call(domain, service, { entity_id: id }).catch(() => {
        // Refused (not allowed, entity gone): the badge stops waiting at once instead of spinning for 15 s.
        const p = this._pending?.get(id);
        if (!p) return;
        clearTimeout(p.timer);
        this._pending.delete(id);
        this._headSig = null;
        this._update();
      });
      this._setPending(id);
      return;
    }
    const tile = path.find((n) => n.dataset?.cam);
    if (!tile) return;
    // The tap that brings the faded controls back does nothing else; a second one right after still zooms in
    const revealed = tile._idle?.revealed && ev.type === 'click' && !!ev.detail;
    const btn = path.find((n) => n.dataset?.action);
    const action = btn?.dataset.action;
    if (revealed && action !== 'open') return;
    // Between the optical zoom's buttons, or on its slider: not a tap on the image
    if (!btn && path.some((n) => n.classList?.contains?.('lens'))) return;
    // Held, not tapped (_onTalk)
    if (action === 'talk') return;
    if (action === 'ptz') tile.classList.toggle('ptz-open');
    else if (action === 'cset') btn.setAttribute('aria-expanded', String(tile.classList.toggle('set-open')));
    else if (path.some((n) => n.classList?.contains?.('fullbar')) && !btn) return;
    else if (action === 'reply') tile.classList.toggle('reply-open');
    else if (action === 'sound') this._toggleSound(tile);
    else if (action === 'pip') this._togglePip(tile);
    else if (action === 'fullscreen') this._toggleFullscreen(tile);
    else if (action === 'fullq') this._pickQuality(tile, btn.dataset.q);
    else if (action === 'unzoom') tile._zoom.reset();
    else if (action === 'lens_swap') this._swapLens(tile);
    else if (action === 'lens_fold') this._foldLens(tile, true);
    else if (action === 'lens_open') tile._lens2.open();
    else if (action === 'details') this._moreInfo(tile._cam?.camera || tile._entity);
    else if (action === 'sirenask') {
      // A tap on the confirmation's text: nothing (no fullscreen behind it)
    } else if (action === 'siren_yes' || action === 'siren_no' || action === 'siren_pre') {
      // The alarm's confirmation: sounded on yes only; pre-siren plays a shorter deterrent warning
      if (action === 'siren_yes') this._call('siren', 'turn_on', { entity_id: btn.dataset.entity }).catch(() => {});
      else if (action === 'siren_pre') {
        this._flashSent(tile.querySelector('.btn.siren'));
        this._call('button', 'press', { entity_id: btn.dataset.entity }).catch(() => {});
      }
      this._sirenAsk(tile, null);
    } else if (HC_SWITCH_WORDS[action] || action === 'patrol') {
      const entity = btn.dataset.entity;
      if (btn.classList.contains('dis')) return;
      // A siren has no toggle, and a stray tap must not sound it: stopped at once while sounding, else asked first
      if (action === 'siren') {
        if (this._state(entity) === 'on') this._call('siren', 'turn_off', { entity_id: entity }).catch(() => {});
        else this._sirenAsk(tile, entity);
        return;
      }
      this._markTileBusy(btn, entity);
      this._call(action === 'light' ? 'light' : 'switch', 'toggle', { entity_id: entity }).catch(() => {});
    } else if (action === 'frigate') {
      const url = this._frigateUrl(tile._cam);
      if (url) this._openFrigate(url);
    }
    else if (action === 'chime') {
      if (!btn.classList.contains('dis')) {
        this._markTileBusy(btn, btn.dataset.entity);
        this._call('switch', 'toggle', { entity_id: btn.dataset.entity }).catch(() => {});
      }
    } else if (action === 'guard') {
      if (!btn.classList.contains('dis')) {
        this._flashSent(btn);
        this._call('button', 'press', { entity_id: btn.dataset.entity }).catch(() => {});
      }
    } else if (action === 'move' || action === 'lens') {
      // A pointer press already moved the camera (pointerdown); a click without a pointer did not.
      if (ev.type !== 'click' || !ev.detail) {
        this._move(btn);
        if (btn.dataset.cont) setTimeout(() => this._ptzStop(btn), HC_PTZ_HOLD_MS);
      }
    } else this._tapImage(tile, ev, revealed);
  }

  // A tap on the image: fullscreen, and out of it again (arrows or not); a double tap zooms in on that point, and back.
  // A tap waits a moment for a second one; the keyboard and assistive tools (no pointer: detail 0) do not.
  _tapImage(tile, ev, revealed = false) {
    const single = () => {
      tile._tap = null;
      if (revealed) return;
      if (['ptz-open', 'reply-open', 'set-open'].some((c) => tile.classList.contains(c))) {
        tile.classList.remove('ptz-open', 'reply-open', 'set-open');
        tile.querySelector('.btn.cset')?.setAttribute('aria-expanded', 'false');
      }
      else this._toggleFullscreen(tile);
    };
    if (ev.type !== 'click' || !ev.detail || tile.classList.contains('off')) {
      single();
      return;
    }
    // The end of a pinch or of a drag, not a tap
    if (tile._zoom.moved) return;
    if (tile._tap) {
      clearTimeout(tile._tap);
      tile._tap = null;
      tile._zoom.toggle(ev.clientX, ev.clientY);
    } else tile._tap = setTimeout(single, HC_DOUBLE_TAP_MS);
  }

  // The stream quality selects of the cameras that switch their stream themselves (Tapo Cameras)
  _qualitySelects() {
    if (!this._hass || !this._config) return [];
    // One select for both lenses of a camera
    return [...new Set(hcEachLens(this._cameras()).map((cam) => cam.quality))].filter(Boolean);
  }

  /** The quality shown, for the panel's HD / SD switch, and its change. */
  get quality() {
    return this._config && this._hass && !this._hd() ? 'sd' : 'hd';
  }

  set quality(q) {
    if (q !== this.quality) this._toggleQuality();
  }

  _toggleQuality() {
    const c = this._config;
    const next = !this._hd();
    // Tapo Cameras: each camera's own select switches its stream (for every viewer: it is the camera's stream)
    const option = next ? 'hd' : 'sd';
    for (const select of this._qualitySelects()) {
      if (this._usable(select) && this._state(select) !== option) {
        this._call('select', 'select_option', { entity_id: select, option }).catch(() => {});
      }
    }
    if (c.quality_entity) {
      const domain = c.quality_entity.split('.')[0];
      this._call(domain, 'select_option', {
        entity_id: c.quality_entity,
        option: next ? c.hd_option : c.sd_option,
      }).catch(() => {});
      return;
    }
    this._quality = next ? 'hd' : 'sd';
    try {
      localStorage.setItem(HC_QUALITY_KEY, this._quality);
    } catch (_e) {
      // storage unavailable: the choice lasts until the page reloads
    }
    this._update();
    // The other cards of this page follow (the storage event only reaches the other tabs).
    window.dispatchEvent(new CustomEvent(HC_QUALITY_EVENT));
  }
}

// Grid columns, never more than the cameras shown: one camera takes the full width.
export function hcColumns(config, count) {
  return Math.max(1, Math.min(Number(config.columns) || 2, count));
}
if (!customElements.get('hm-camera-wall')) customElements.define('hm-camera-wall', SecondHomeCameraWall);
