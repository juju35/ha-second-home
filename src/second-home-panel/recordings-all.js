// ── hm-recordings-all: the recordings of every camera at the same moment ─────
// A picture per camera, one clock and one play button for all, and a line per camera under them over the 24 hours of
// the day. Only the cameras that filmed at that moment play, without their sound until asked; while playing, a moment
// nobody filmed is skipped. Nothing plays, and no video is loaded, before a tap.
import { hcGoFull } from "./camera/zoom.js";
import { hcWallColumns } from "./camera/helpers.js";
import { hmEsc } from "./core.js";
import { HM_REC_DAY, HM_REC_SPEEDS, HM_REC_STYLE, HmRecordingsBase, hmRecToday } from "./recordings.js";
import { hmRecClips, hmRecCopied, hmRecDays, hmRecNative, hmRecRate } from "./recordings-source.js";

const HM_ALL_TICK_MS = 250;
const HM_ALL_WAIT_MS = 8000; // how long the clock waits for a video that loads
const HM_ALL_COPY_MS = 90000; // and for a recording copied from its camera first (Tapo Cameras)
const HM_ALL_DRIFT = 1; // seconds a video may be away from the clock
const HM_ALL_LENGTH = 60; // of a recording whose name does not say its end, until its video does

const HM_ALL_STYLE = `
  .stage { background: none; border-radius: 0; overflow: visible; color: inherit; }
  .all { display: grid; gap: 8px; grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr)); }
  @container (max-width: 640px) { .all { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px; } }
  .cam { position: relative; aspect-ratio: 16 / 9; min-height: 0; border-radius: 10px; overflow: hidden; background: #14171c; cursor: pointer; }
  .cam video, .cam ha-hls-player { width: 100%; height: 100%; display: block; object-fit: cover; --video-max-height: 100%; }
  .cam:not(.on) :is(video, ha-hls-player) { visibility: hidden; }
  .cam .name, .cam .off { position: absolute; font-size: 12px; pointer-events: none; }
  .cam .name { left: 8px; bottom: 8px; max-width: calc(100% - 16px); box-sizing: border-box; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 500; color: #fff; padding: 3px 10px; border-radius: 999px; background: rgba(14,16,20,.55); }
  .cam .off { inset: 0; display: grid; place-items: center; padding: 8px 8px 28px; text-align: center; color: rgba(255,255,255,.65); }
  .cam.on:not(.note) .off { display: none; }
  .cam.note .off { background: rgba(14,16,20,.55); color: #fff; }
  .ctl { gap: 6px; margin: 8px 0; padding: 4px 8px; border-radius: 12px; background: #0d0f12; color: #fff; }
  .clock { font-size: 14px; font-weight: 500; font-variant-numeric: tabular-nums; }
  .lanes { position: relative; display: grid; grid-template-columns: minmax(0, 88px) minmax(0, 1fr); gap: 4px 8px; align-items: center; font-size: 12.5px; cursor: pointer; touch-action: pan-y; border-radius: 6px; }
  .lanes:focus-visible { outline: 2px solid var(--a); outline-offset: 2px; }
  .lanes span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .lanes div { position: relative; height: 20px; border-radius: 6px; overflow: hidden; background: var(--secondary-background-color, rgba(127,127,127,.12)); }
  .lanes i { position: absolute; top: 3px; bottom: 3px; min-width: 2px; border-radius: 2px; background: color-mix(in srgb, var(--a) 65%, transparent); }
  .lanes .cursor { position: absolute; top: -2px; bottom: -2px; left: 96px; right: 0; height: auto; overflow: visible; background: none; pointer-events: none; }
  .lanes .scrub { top: -4px; transform: translate(-50%, -100%); }
  .cursor b { position: absolute; top: 0; bottom: 0; width: 2px; margin-left: -1px; background: var(--warning-color, #ffa600); }
  .hours { margin-left: 96px; }
  .stage:fullscreen { background: #000; padding: 6px; box-sizing: border-box; }
  .stage:fullscreen .all { flex: 1; min-height: 0; grid-auto-rows: minmax(0, 1fr); }
  .stage:fullscreen .cam { aspect-ratio: auto; }
  .stage:fullscreen .ctl { margin: 6px 0 0; }
`;

// The recording of a camera going on at a moment, and the next one that starts after it, over every camera
export const hmRecEnd = (clip, next) => Math.min(clip.end ?? clip.start + (clip.length || HM_ALL_LENGTH), next && !clip.end ? next.start : Infinity);
export function hmRecOn(clips, at) {
  const i = clips.findLastIndex((c) => c.start <= at);
  return i >= 0 && at < hmRecEnd(clips[i], clips[i + 1]) ? clips[i] : null;
}
export function hmRecNext(lists, at) {
  const starts = lists.flatMap((clips) => clips.filter((c) => c.start > at).map((c) => c.start));
  return starts.length ? Math.min(...starts) : null;
}

export class HmRecordingsAll extends HmRecordingsBase {
  constructor() {
    super();
    this._cams = new Map(); // key → { source, days, clips, el, video, clip }
    this._muted = true;
    this._at = 0;
  }

  // sources, lang, t: as hm-recordings
  setup({ sources, lang, t }) {
    const sig = JSON.stringify([sources, lang]);
    if (sig === this._setup) return;
    this._setup = sig;
    this._leave();
    Object.assign(this, { _sources: sources, _lang: lang, _t: t, _frame: false, _days: null });
    this._start();
  }

  set hass(hass) {
    const first = !this._hass;
    this._hass = hass;
    if (first) this._start();
  }

  // The videos let go: their downloads stop
  _leave() {
    this._io?.disconnect();
    this._run(false);
    this._loaded = false;
    for (const cam of this._cams.values()) this._drop(cam);
    this._cams.clear();
  }
  _drop(cam) {
    cam.wait?.abort();
    cam.clip = null;
    this._note(cam);
    if (cam.hlsEl) {
      cam.hlsEl.remove();
      cam.hlsEl = null;
      cam.media = cam.video;
      if (cam.video) cam.video.hidden = false;
    }
    if (!cam.video?.getAttribute('src')) return;
    cam.video.pause();
    cam.video.removeAttribute('src');
    cam.video.load();
  }

  _start() {
    if (!this._hass || !this.isConnected || !this._sources.length || this._frame) return;
    this._build();
    this._load();
  }

  // The days of every camera, then the recordings of the one shown; a camera whose folder cannot be read has none; when none
  // can be read, the error is said
  async _load(quiet) {
    const setup = this._setup;
    const errors = [];
    const days = async (s) => {
      const list = await hmRecDays(this._hass, s).catch((err) => {
        errors.push(String(err?.message || err));
        return [];
      });
      return [s.key, list];
    };
    const read = new Map(await Promise.all(this._sources.map(days)));
    if (setup !== this._setup || !this._frame) return;
    this._error = errors.length === this._sources.length ? errors[0] : '';
    this._byCam = read;
    this._days = [...new Set([...read.values()].flat().map((d) => d.day))].sort().reverse();
    if (!this._days.includes(this._day)) this._day = this._days[0] || null;
    await this._loadDay(quiet);
  }

  async _loadDay(quiet) {
    const { _day: day, _setup: setup } = this;
    if (!quiet) {
      this._loading = true;
      this._draw();
    }
    const lists = await Promise.all(
      this._sources.map((s) => {
        const d = this._byCam.get(s.key)?.find((x) => x.day === day);
        return d ? hmRecClips(this._hass, s, d).catch(() => []) : [];
      }),
    );
    if (day !== this._day || setup !== this._setup || !this._frame) return;
    this._loading = false;
    this._sources.forEach((s, i) => {
      this._cams.get(s.key).clips = lists[i];
    });
    // The latest recording, waiting for the play button
    if (!quiet) this._at = Math.max(0, ...lists.flat().map((c) => c.start));
    this._draw();
    this._sync();
  }

  _goDay(day) {
    this._hold();
    this._run(false);
    this._loaded = false;
    for (const cam of this._cams.values()) {
      this._drop(cam);
      cam.clips = [];
    }
    this._day = day;
    this._loadDay();
  }

  // Today: read again now and then, not under someone who watches it
  _refresh() {
    if (this._days && !this._playing && document.visibilityState !== 'hidden' && (!this._day || this._day === hmRecToday())) this._load(true);
  }

  // ── The clock, and the videos that follow it ──
  _run(on) {
    this._playing = on;
    clearInterval(this._ticking);
    this._ticking = null;
    if (on) {
      this._loaded = true;
      this._last = Date.now();
      this._waitAgain();
      this._ticking = setInterval(() => this._tick(), HM_ALL_TICK_MS);
    }
  }

  _tick() {
    const now = Date.now();
    const passed = (now - this._last) / 1000;
    this._last = now;
    if (document.visibilityState === 'hidden' || !this.isConnected) {
      this._toggle(false);
      return;
    }
    // Off the screen, Safari suspends the videos: everything waits there
    if (this._unseen) {
      this._waitAgain();
      this._sync();
      return;
    }
    // A video that loads holds the others back, for a while
    this._held = false;
    for (const c of this._cams.values()) {
      // Safari may say a video is not ready while it plays: one that moves is not late
      const v = c.media || c.video;
      const { currentTime: t, seeking } = v;
      const moves = t !== c.last && !seeking;
      c.last = t;
      const slow = c.clip && !c.failed && v.readyState < 3 && !v.ended && !moves;
      c.since = slow ? c.since || now : 0;
      if (slow && now - c.since < (c.copying ? HM_ALL_COPY_MS : HM_ALL_WAIT_MS)) this._held = true;
    }
    if (!this._held) this._at += passed * this._speed;
    const lists = [...this._cams.values()].map((c) => c.clips);
    if (!lists.some((clips) => hmRecOn(clips, this._at))) {
      const next = hmRecNext(lists, this._at);
      if (next === null) {
        this._toggle(false);
        return;
      }
      this._at = next;
    }
    this._sync();
  }

  _toggle(on) {
    // Past the last recording: from the first one again
    const lists = [...this._cams.values()].map((c) => c.clips);
    if (on && !lists.some((clips) => hmRecOn(clips, this._at)) && hmRecNext(lists, this._at) === null) this._at = hmRecNext(lists, -1) ?? 0;
    this._run(on);
    this._sync();
  }

  _seek(at) {
    this._at = Math.max(0, Math.min(HM_REC_DAY - 1, at));
    this._loaded = true;
    this._waitAgain();
    this._sync();
  }

  _waitAgain() {
    for (const cam of this._cams.values()) cam.since = 0;
  }

  // Each picture on the recording of the moment, or empty
  _sync() {
    for (const cam of this._cams.values()) {
      const clip = hmRecOn(cam.clips, this._at);
      if (clip?.id !== cam.clip?.id) this._put(cam, clip);
      else if (clip && clip !== cam.clip) {
        // The day read again
        clip.length ??= cam.clip.length;
        cam.clip = clip;
      }
      // Not copied that far yet: asked for again from there
      if (clip && cam.live && this._beyond(cam, this._at - clip.start)) this._put(cam, clip);
      const v = cam.media || cam.video;
      const loaded = !!(cam.hlsEl || v.getAttribute('src'));
      // A copy keeps the camera busy: only asked for once it is to be played, not at each move of the cursor
      const wanted = clip && (this._playing || (this._loaded && !hmRecCopied(clip.id)));
      if (wanted && !loaded && !cam.asked && !cam.failed) this._fetch(cam, clip);
      if (!clip || !loaded) continue;
      const want = Math.min(this._at - clip.start, Number.isFinite(v.duration) ? v.duration : Infinity);
      if (v.readyState > 0 && !v.seeking && Math.abs(v.currentTime - want) > (this._playing ? HM_ALL_DRIFT * this._speed : 0.2)) v.currentTime = want;
      hmRecRate(v, this._speed);
      v.muted = this._muted;
      if (cam.hlsEl) cam.hlsEl.muted = this._muted;
      // The ones that are ready wait for the late one, which is left playing: paused, Safari would not load it
      if (!this._playing || this._unseen || (this._held && !cam.since)) v.pause();
      else if (v.paused && !v.ended) this._play(v);
    }
    this._drawClock();
  }

  _play(v) {
    // Refused with the sound on: once more without it
    v.play()?.catch((err) => {
      if (err?.name !== 'NotAllowedError' || v.muted) return;
      this._muted = true;
      this._drawClock();
    });
  }

  _put(cam, clip) {
    this._drop(cam);
    Object.assign(cam, { clip, failed: false, asked: false, copying: false, live: false, whole: false, since: 0, last: 0 });
    cam.el.classList.toggle('on', !!clip);
    cam.video.removeAttribute('poster');
    if (!clip) return;
    if (clip.image || clip.thumbnail) {
      this._thumbUrl(clip)
        .then((url) => {
          if (url && cam.clip === clip) cam.video.poster = url;
        })
        .catch(() => {});
    }
  }

  _bindCamVideo(cam, v) {
    v.onloadedmetadata = () => {
      if (!cam.clip) return;
      if (Number.isFinite(v.duration) && !cam.live) cam.clip.length = v.duration;
      this._sync();
    };
    v.onerror = () => {
      if (!(cam.hlsEl || v.getAttribute('src')) || this._loadWhole(cam)) return;
      if (cam.clip) this._forget(cam.clip.id);
      cam.failed = true;
      this._note(cam);
    };
  }

  // A moment the copy being played has not reached
  _beyond(cam, offset) {
    const { seekable } = cam.media || cam.video;
    return !!seekable?.length && offset > seekable.end(seekable.length - 1) + 1;
  }

  // A recording being copied that can't be played on the way: once it is whole
  _loadWhole(cam) {
    if (!cam.live) return false;
    const { clip } = cam;
    this._put(cam, clip);
    cam.whole = true;
    this._sync();
    return true;
  }

  async _fetch(cam, clip) {
    const wait = new AbortController();
    Object.assign(cam, { asked: true, wait, copying: hmRecCopied(clip.id) });
    this._note(cam);
    try {
      const { url, hls, live } = await this._playable(clip.id, Math.max(0, this._at - clip.start), wait.signal, cam.whole);
      if (wait.signal.aborted) return;
      cam.live = !!live;
      if (hmRecNative(cam.video, hls, live)) cam.video.src = url;
      else {
        const mounted = await this._mountHls(cam.video, url, {
          fit: 'cover',
          muted: this._muted,
          autoPlay: this._playing,
          live,
          onFatal: (el) => {
            if (cam.hlsEl !== el || this._loadWhole(cam)) return;
            if (cam.clip) this._forget(cam.clip.id);
            cam.failed = true;
            this._note(cam);
          },
        });
        if (wait.signal.aborted) {
          mounted.el.remove();
          cam.video.hidden = false;
          return;
        }
        cam.hlsEl = mounted.el;
        cam.media = mounted.video || cam.video;
        if (mounted.video) this._bindCamVideo(cam, mounted.video);
        else if (this._loadWhole(cam)) return; // no player for it here
      }
    } catch (_e) {
      if (wait.signal.aborted) return;
      this._forget(clip.id);
      cam.failed = true;
    }
    Object.assign(cam, { asked: false, copying: false });
    this._note(cam);
  }

  // What a picture says over itself: nothing filmed then, a copy on its way, or a recording that cannot be played
  _note(cam) {
    const key = cam.clip && cam.failed ? 'rec_failed' : cam.clip && cam.copying ? 'rec_copying' : '';
    cam.el.classList.toggle('note', !!key);
    cam.el.querySelector('.off').textContent = this._t(key || 'rec_no_moment');
  }

  // ── Drawing ──
  _build() {
    this._io?.disconnect();
    this._unseen = false;
    this._frame = true;
    this._drawn = {};
    this._takeOver();
    const t = (k) => hmEsc(this._t(k));
    const btn = (act, icon, key) => `<button data-act="${act}" title="${t(key)}" aria-label="${t(key)}"><ha-icon icon="${icon}"></ha-icon></button>`;
    const full = typeof this.requestFullscreen === 'function';
    this.shadowRoot.innerHTML = `<style>${HM_REC_STYLE}${HM_ALL_STYLE}</style><div class="bar"></div>
      <div class="stage"><div class="all">${this._sources.map((s) => `<div class="cam" data-act="cam" data-key="${hmEsc(s.key)}" role="button" tabindex="0" aria-label="${hmEsc(s.title)}"><video playsinline muted preload="auto"></video><div class="off">${t('rec_no_moment')}</div><div class="name">${hmEsc(s.title)}</div></div>`).join('')}</div>
      <div class="ctl">${btn('play', 'mdi:play', 'rec_play')}<span class="clock"></span><button data-act="speed" title="${t('rec_speed')}"></button><span class="gap"></span>${btn('sound', 'mdi:volume-off', 'rec_sound')}${full ? btn('full', 'mdi:fullscreen', 'rec_fullscreen') : ''}</div></div>
      <div class="lanes" role="slider" tabindex="0" aria-label="${t('rec_position')}" aria-valuemin="0" aria-valuemax="${HM_REC_DAY}"></div><div class="hours"></div><div class="none" hidden></div>`;
    for (const source of this._sources) {
      const el = [...this.shadowRoot.querySelectorAll('.cam')].find((n) => n.dataset.key === source.key);
      const video = el.querySelector('video');
      const cam = { source, clips: [], el, video, media: video, hlsEl: null, clip: null, last: 0 };
      video.muted = true;
      this._bindCamVideo(cam, video);
      this._cams.set(source.key, cam);
    }
    this._q('.bar').onchange = (ev) => ev.target.localName === 'select' && this._goDay(ev.target.value);
    this._q('.stage').onfullscreenchange = () => this._fit();
    this._bindScrub(this._q('.lanes'), () => this._q('.lanes div'));
    if (typeof IntersectionObserver === 'function') {
      this._io = new IntersectionObserver((entries) => {
        this._unseen = !entries.at(-1).isIntersecting;
      });
      this._io.observe(this._q('.all'));
    }
    this._draw();
  }

  // Fullscreen: as many columns as make the pictures the largest
  _fit() {
    const stage = this._q('.stage');
    const on = this.shadowRoot.fullscreenElement === stage;
    this._q('.all').style.gridTemplateColumns = on ? `repeat(${hcWallColumns(window.innerWidth, window.innerHeight - 56, this._sources.length)}, minmax(0, 1fr))` : '';
  }

  _draw() {
    if (!this._frame) return;
    const days = this._days || [];
    const chip = (key, label, on) => `<button class="chip${on ? ' on' : ''}" data-act="cam" data-key="${hmEsc(key)}" aria-pressed="${on}">${hmEsc(label)}</button>`;
    this._set('.bar', `${this._dayBar(days, this._day)}${chip('', this._t('rec_all'), true)}${this._sources.map((s) => chip(s.key, s.title, false)).join('')}`);
    const any = [...this._cams.values()].some((c) => c.clips.length);
    for (const sel of ['.stage', '.lanes', '.hours']) this._write(this._q(sel), 'hidden', !any);
    this._write(this._q('.none'), 'hidden', any);
    this._write(this._q('.none'), 'textContent', this._error ? this._t('rec_error', { e: this._error }) : this._t(this._loading || !this._days ? 'rec_loading' : days.length ? 'rec_none' : 'rec_no_days'));
    const pct = (s) => ((s / HM_REC_DAY) * 100).toFixed(3);
    const line = ({ source, clips }) => `<span>${hmEsc(source.title)}</span><div data-key="${hmEsc(source.key)}">${clips.map((c, i) => `<i style="left:${pct(c.start)}%;width:${pct(Math.min(HM_REC_DAY, hmRecEnd(c, clips[i + 1])) - c.start)}%"></i>`).join('')}</div>`;
    this._set('.lanes', `${[...this._cams.values()].map(line).join('')}<div class="cursor"><b></b></div><span class="scrub" hidden></span>`);
    this._set('.hours', this._hours());
    this._drawClock();
    if (!this._loading && this._days) this._release();
  }

  _drawClock() {
    if (!this._frame) return;
    const clock = this._clock(this._at, true);
    if (this._q('.clock').textContent !== clock) this._q('.clock').textContent = clock;
    const cursor = this._q('.cursor b');
    if (cursor) this._write(cursor.style, 'left', `${Number(((this._at / HM_REC_DAY) * 100).toFixed(3))}%`);
    const lanes = this._q('.lanes');
    if (lanes.getAttribute('aria-valuetext') !== clock) {
      lanes.setAttribute('aria-valuenow', String(Math.floor(this._at)));
      lanes.setAttribute('aria-valuetext', clock);
    }
    const icon = (act, name, key) => {
      const b = this._q(`.ctl [data-act="${act}"]`);
      const i = b.querySelector('ha-icon');
      if (i.getAttribute('icon') !== name) i.setAttribute('icon', name);
      if (b.title === this._t(key)) return;
      b.title = this._t(key);
      b.setAttribute('aria-label', b.title);
    };
    icon('play', this._playing ? 'mdi:pause' : 'mdi:play', this._playing ? 'rec_pause' : 'rec_play');
    icon('sound', this._muted ? 'mdi:volume-off' : 'mdi:volume-high', 'rec_sound');
    const speed = this._q('.ctl [data-act="speed"]');
    this._write(speed, 'textContent', `${this._speed.toLocaleString(this._lang)}×`);
    speed.classList.toggle('on', this._speed !== 1);
  }

  // A tap on the lines: that moment, or the start of the recording under the finger
  _tapLanes(ev, path) {
    const r = this._q('.lanes div').getBoundingClientRect();
    if (ev.clientX < r.left) return;
    const at = ((ev.clientX - r.left) / r.width) * HM_REC_DAY;
    const slack = (8 / r.width) * HM_REC_DAY;
    const clips = this._cams.get(path.find((n) => n.dataset?.key)?.dataset.key)?.clips || [];
    const near = hmRecOn(clips, at) ? null : clips.filter((c) => Math.abs(c.start - at) <= slack).sort((a, b) => Math.abs(a.start - at) - Math.abs(b.start - at))[0];
    this._seek(near ? near.start : at);
  }

  _click(ev) {
    const path = ev.composedPath();
    if (path.some((n) => n.classList?.contains?.('lanes'))) {
      this._tapLanes(ev, path);
      return;
    }
    const el = path.find((n) => n.dataset?.act);
    if (!el || el.disabled) return;
    const { act, key, day } = el.dataset;
    if (act === 'day') this._goDay(day);
    else if (act === 'play') this._toggle(!this._playing);
    else if (act === 'speed') {
      this._speed = HM_REC_SPEEDS[(HM_REC_SPEEDS.indexOf(this._speed) + 1) % HM_REC_SPEEDS.length];
      this._sync();
    } else if (act === 'sound') {
      this._muted = !this._muted;
      this._sync();
    } else if (act === 'full') {
      if (this.shadowRoot.fullscreenElement) document.exitFullscreen();
      else hcGoFull(this._q('.stage'));
    } else if (act === 'cam' && key) {
      // That camera alone, at the same moment
      if (this.shadowRoot.fullscreenElement) document.exitFullscreen();
      this._handOver();
      this.dispatchEvent(new CustomEvent('hm-recordings-camera', { detail: { key, day: this._day, at: this._at }, bubbles: true, composed: true }));
    }
  }

  _onKey(ev) {
    const path = ev.composedPath();
    const step = { ArrowLeft: -10, ArrowRight: 10 }[ev.key];
    if (step && path[0].classList?.contains('lanes')) this._seek(this._at + step);
    else if ((ev.key === 'Enter' || ev.key === ' ') && path[0].classList?.contains('cam')) this._click(ev);
    else return;
    ev.preventDefault();
  }
}
if (!customElements.get('hm-recordings-all')) customElements.define('hm-recordings-all', HmRecordingsAll);
