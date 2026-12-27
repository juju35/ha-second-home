// ── The controls over an image fade out (juju35/ha-camera#149) ──────────────────────────────
// `overlay_timeout`: the name and the buttons over a tile fade out after that many seconds without a touch, a mouse move
// or a key on it, and come back with the next one. Faded, they cannot be pressed: the first tap of a finger only brings
// them back (`revealed`), so it never lands on a button nobody saw, nor leaves fullscreen.
export const HC_IDLE_LOCK_MS = 600;

export class HcTileIdle {
  // `after()`: milliseconds before they fade, 0: never; `busy()`: not now (an arrow held, a question asked)
  constructor(tile, { after, busy }) {
    this._tile = tile;
    this._after = after;
    this._busy = busy;
    this.revealed = false;
    for (const type of ['pointerdown', 'pointermove', 'keydown', 'focusin', 'wheel']) {
      tile.addEventListener(type, (ev) => this.wake(ev), { passive: true });
    }
  }

  wake(ev) {
    const { classList } = this._tile;
    const was = classList.contains('idle');
    const finger = !!ev?.pointerType && ev.pointerType !== 'mouse';
    if (ev?.type === 'pointerdown') this.revealed = was && finger;
    if (ev?.type === 'pointermove' && !finger) {
      // Chromium sends a move of its own when what is under a still mouse changes
      const at = `${ev.screenX},${ev.screenY}`;
      if (at === this._at) return;
      this._at = at;
    }
    classList.remove('idle');
    // Under a finger, they can be pressed again once its tap is over
    if (!finger) this._unlock();
    else if (was) this._lock = setTimeout(() => this._unlock(), HC_IDLE_LOCK_MS);
    clearTimeout(this._timer);
    if (this._after() > 0) this._timer = setTimeout(() => this._sleep(), this._after());
  }

  _sleep() {
    if (this._busy()) {
      this.wake();
      return;
    }
    clearTimeout(this._lock);
    this._tile.classList.add('idle', 'locked');
  }

  _unlock() {
    clearTimeout(this._lock);
    this._tile.classList.remove('locked');
  }

  stop() {
    clearTimeout(this._timer);
    this._unlock();
    this._tile.classList.remove('idle');
    this.revealed = false;
  }
}
