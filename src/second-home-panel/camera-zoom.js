// ── Zoom in on a camera (juju35/ha-camera#145) ──
// Digital zoom of the big camera's picture, as on ha-camera: two fingers (or a trackpad pinch), a double tap (2.5× on
// the point tapped, and back); one finger or the mouse then moves the picture. The zoom keeps the point of the picture
// at the centre, as a fraction of it, so that it holds when the picture changes size.
const HM_ZOOM_TAP = 2.5;
const HM_ZOOM_MAX = 5;
const HM_DOUBLE_TAP_MS = 280;
const HM_ZOOM_SLOP = 8;

// What scrolls the page around an element: the first ancestor that scrolls (shadow roots crossed), else the page
function hmScroller(el) {
  for (let n = el.parentNode; n; n = n.assignedSlot || n.parentNode || n.host) {
    if (n.nodeType !== 1 || n === document.body || n === document.documentElement) continue;
    if (n.scrollHeight > n.clientHeight && /auto|scroll/.test(getComputedStyle(n).overflowY)) return n;
  }
  return document.scrollingElement;
}

class HmCameraZoom {
  // `view` ({ k, cx, cy, wait }) is the panel's: it outlives the elements, drawn again when something moves, and holds
  // the tap that waits for a second one (which may land on the picture drawn again). `tap()`: a single
  // tap; `label`: what the zoom level's button does; `number(k)`: the level, written
  constructor(tile, view, { tap, label, number }) {
    this._tile = tile;
    this._stream = tile.querySelector("img, .lv");
    this._stream.draggable = false; // dragged with the mouse, the picture moves: it is not carried away
    this.view = view;
    this._tap = tap;
    this._pts = new Map();
    // The last press moved the image or pinched it: its click is not a tap
    this.moved = false;
    this._badge = document.createElement("button");
    this._badge.className = "unzoom";
    this._badge.title = label;
    this._badge.setAttribute("aria-label", label);
    this._badge.addEventListener("click", (ev) => {
      ev.stopPropagation();
      this.reset();
    });
    this._number = number;
    tile.addEventListener("click", (ev) => this._click(ev));
    const active = { passive: false };
    tile.addEventListener("pointerdown", (ev) => this._down(ev));
    tile.addEventListener("pointermove", (ev) => this._move(ev));
    for (const type of ["pointerup", "pointercancel"]) tile.addEventListener(type, (ev) => this._up(ev));
    // Two fingers, or one on a zoomed image: ours, not the page's scroll nor its own zoom
    const hold = (ev) => {
      if ((ev.touches.length > 1 || (this.view.k > 1 && ev.type === "touchmove")) && ev.cancelable && this._pts.size) ev.preventDefault();
    };
    tile.addEventListener("touchstart", hold, active);
    tile.addEventListener("touchmove", hold, active);
    tile.addEventListener("wheel", (ev) => this._wheel(ev), active);
    if (typeof ResizeObserver === "function") this._resize = new ResizeObserver(() => this._tile.isConnected && this._apply());
    if (view.k > 1) this._apply();
  }

  // A tap waits a moment for a second one, which zooms in on that point, or back; the keyboard (detail 0) does not
  _click(ev) {
    if (!ev.detail) return;
    ev.stopPropagation();
    if (this.moved) return;
    if (this.view.wait) {
      this._gesture();
      this.toggle(ev.clientX, ev.clientY);
    } else
      this.view.wait = setTimeout(() => {
        this.view.wait = null;
        this._tap();
      }, HM_DOUBLE_TAP_MS);
  }
  _gesture() {
    clearTimeout(this.view.wait);
    this.view.wait = null;
  }
  // The zoom level, over the image: a button beside the camera's own, not inside it
  _changed(k) {
    if (k === 1) return this._badge.remove();
    this._badge.textContent = `${this._number(k)}×`;
    this._badge.style.top = `${this._tile.offsetTop + 8}px`;
    this._badge.style.right = `${this._tile.parentNode.clientWidth - this._tile.offsetLeft - this._tile.offsetWidth + 8}px`;
    if (!this._badge.isConnected) this._tile.parentNode.append(this._badge);
  }

  // Double tap: in on that point of the screen, or back to the whole image
  toggle(x, y) {
    this._ease();
    if (this.view.k > 1) this.reset();
    else this._zoomAt(HM_ZOOM_TAP, x, y);
  }

  reset() {
    this.view.k = 1;
    this._apply();
  }

  _down(ev) {
    if (ev.isPrimary) {
      this._pts.clear();
      this.moved = false;
    }
    if (ev.button > 0 || this._pts.size > 1) return;
    this._pts.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (this._pts.size === 2) this._start();
  }

  _move(ev) {
    const p = this._pts.get(ev.pointerId);
    if (!p) return;
    // Let go outside, its release never came here: back over the image with no button held, it is not dragged
    if (ev.pointerType === "mouse" && !ev.buttons) {
      this._up(ev);
      return;
    }
    const dx = ev.clientX - p.x;
    const dy = ev.clientY - p.y;
    if (this._pts.size === 1) {
      if (this.view.k === 1 || (!this.moved && Math.hypot(dx, dy) < HM_ZOOM_SLOP)) return;
      if (!this.moved) {
        this._start();
        // The mouse may leave the tile while it drags
        try {
          this._tile.setPointerCapture(ev.pointerId);
        } catch (_e) {}
      }
      Object.assign(p, { x: ev.clientX, y: ev.clientY });
      const left = this._pan(dx, dy);
      // A finger past the top or the bottom of the image scrolls the page: a zoomed tile does not trap it
      if (left && ev.pointerType === "touch") hmScroller(this._tile)?.scrollBy({ top: -left, behavior: "instant" });
      return;
    }
    const [other] = [...this._pts].filter(([id]) => id !== ev.pointerId).map(([, o]) => o);
    const before = Math.hypot(p.x - other.x, p.y - other.y);
    Object.assign(p, { x: ev.clientX, y: ev.clientY });
    const after = Math.hypot(p.x - other.x, p.y - other.y);
    if (before > 0) this._zoomAt((this.view.k * after) / before, (p.x + other.x) / 2, (p.y + other.y) / 2);
    // The point between the fingers moved by half of what this one did
    if (this.view.k > 1) this._pan(dx / 2, dy / 2);
  }

  _up(ev) {
    // Left all but at its size: the whole image
    if (this._pts.delete(ev.pointerId) && !this._pts.size && this.view.k > 1 && this.view.k < 1.05) this.reset();
  }

  _start() {
    this.moved = true;
    this._gesture();
  }

  // A trackpad pinch comes as a wheel with Ctrl; the plain wheel scrolls the page
  _wheel(ev) {
    if (!ev.ctrlKey || (this.view.k === 1 && ev.deltaY >= 0)) return;
    ev.preventDefault();
    const delta = ev.deltaMode ? ev.deltaY * 16 : ev.deltaY;
    this._zoomAt(this.view.k * Math.exp(Math.max(-60, Math.min(60, delta)) * -0.01), ev.clientX, ev.clientY);
  }

  // The picture's own box in the tile (offset*: not moved by the transform), and the button's
  _box() {
    const { offsetLeft: l, offsetTop: t, offsetWidth: w, offsetHeight: h } = this._stream;
    return { l, t, w, h, W: this._tile.clientWidth, H: this._tile.clientHeight };
  }

  _zoomAt(k, x, y) {
    const { w, h, W, H } = this._box();
    if (!w || !h) return;
    const r = this._tile.getBoundingClientRect();
    const next = Math.max(1, Math.min(HM_ZOOM_MAX, k));
    // From the centre of the tile to the point: it stays under the finger
    const px = x - r.left - W / 2;
    const py = y - r.top - H / 2;
    this.view.cx += px / (w * this.view.k) - px / (w * next);
    this.view.cy += py / (h * this.view.k) - py / (h * next);
    this.view.k = next;
    this._apply();
  }

  // Returns the part of dy the image could not follow, at its top or bottom edge
  _pan(dx, dy) {
    const { w, h } = this._box();
    if (!w || !h) return 0;
    this.view.cx -= dx / (w * this.view.k);
    this.view.cy -= dy / (h * this.view.k);
    const wanted = this.view.cy;
    this._apply();
    return (this.view.cy - wanted) * h * this.view.k;
  }

  _apply() {
    const { style } = this._stream;
    // From the first move on: a slow pinch goes by less than 1 % at a time
    const on = this.view.k > 1;
    if (on !== !!this._shown) {
      this._shown = on;
      this._tile.toggleAttribute("zoomed", on);
      if (on) for (const el of [this._tile, this._stream]) this._resize?.observe(el);
      else this._resize?.disconnect();
    }
    if (!on) {
      this.view.k = 1;
      this.view.cx = 0.5;
      this.view.cy = 0.5;
      style.transform = "";
      this._changed(1);
      return;
    }
    const b = this._box();
    if (!b.w || !b.h) return;
    // No gap at the edges of the tile; an image smaller than it stays centred
    const place = (c, size, view) => {
      if (size <= view) return 0.5;
      const half = view / 2 / size;
      return Math.max(half, Math.min(1 - half, c));
    };
    this.view.cx = place(this.view.cx, b.w * this.view.k, b.W);
    this.view.cy = place(this.view.cy, b.h * this.view.k, b.H);
    const x = b.W / 2 - this.view.cx * b.w * this.view.k - b.l;
    const y = b.H / 2 - this.view.cy * b.h * this.view.k - b.t;
    style.transform = `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${this.view.k.toFixed(4)})`;
    this._changed(this.view.k);
  }

  // A double tap glides (not with reduced motion: see the stylesheet); fingers are followed at once
  _ease() {
    this._tile.setAttribute("zoom-ease", "");
    clearTimeout(this._easing);
    this._easing = setTimeout(() => this._tile.removeAttribute("zoom-ease"), 220);
  }
}
