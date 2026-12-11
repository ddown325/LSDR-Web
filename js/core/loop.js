/* LSDR-Web — the frame loop. requestAnimationFrame with a clamped
 * delta so a background tab or a slow frame never teleports the player.
 */

export class Loop {
  constructor(update) {
    this.update = update; // (dt) => void
    this.running = false;
    this._last = 0;
    this._raf = 0;
    this._tick = (t) => {
      if (!this.running) return;
      const dt = Math.min(0.05, Math.max(0, (t - this._last) / 1000));
      this._last = t;
      this.update(dt);
      this._raf = requestAnimationFrame(this._tick);
    };
  }

  start() {
    if (this.running) return;
    this.running = true;
    this._last = performance.now();
    this._raf = requestAnimationFrame(this._tick);
  }

  stop() {
    this.running = false;
    if (this._raf) cancelAnimationFrame(this._raf);
    this._raf = 0;
  }
}
