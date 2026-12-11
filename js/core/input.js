/* LSDR-Web — keyboard + mouse-look input.
 *
 * Movement: WASD / arrows. Look: mouse (pointer lock), Q/E rotate,
 * R/F pitch. Escape pauses. The game has no interact button — like the
 * dream it imitates, you touch things by walking into them.
 */

const MOVE_CODES = [
  'KeyW', 'KeyA', 'KeyS', 'KeyD',
  'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight',
  'KeyQ', 'KeyE', 'KeyR', 'KeyF',
  'ShiftLeft', 'ShiftRight',
];

export class Input {
  constructor() {
    this.keys = new Set();
    this.look = { dx: 0, dy: 0 };
    this.pointerLocked = false;
    this.enabled = false;          // movement only during dreams
    this.onPause = null;           // callback (Escape)
    this._lockTarget = null;

    this._onKeyDown = (e) => {
      if (MOVE_CODES.includes(e.code) && this.enabled) e.preventDefault();
      if (e.code === 'Escape') {
        if (this.onPause) this.onPause();
        return;
      }
      this.keys.add(e.code);
    };
    this._onKeyUp = (e) => this.keys.delete(e.code);
    this._onMouseMove = (e) => {
      if (!this.pointerLocked || !this.enabled) return;
      this.look.dx += e.movementX || 0;
      this.look.dy += e.movementY || 0;
    };
    this._onLockChange = () => {
      this.pointerLocked = document.pointerLockElement === this._lockTarget;
    };
    this._onBlur = () => this.keys.clear();
  }

  attach(canvas) {
    this._lockTarget = canvas;
    window.addEventListener('keydown', this._onKeyDown, { passive: false });
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('mousemove', this._onMouseMove);
    document.addEventListener('pointerlockchange', this._onLockChange);
    window.addEventListener('blur', this._onBlur);
    canvas.addEventListener('mousedown', () => this.requestLock());
  }

  requestLock() {
    if (this._lockTarget && !this.pointerLocked && this.enabled) {
      const p = this._lockTarget.requestPointerLock();
      if (p && p.catch) p.catch(() => {});
    }
  }

  releaseLock() {
    if (this.pointerLocked) document.exitPointerLock();
  }

  consumeLook() {
    const out = { dx: this.look.dx, dy: this.look.dy };
    this.look.dx = 0;
    this.look.dy = 0;
    return out;
  }

  /** movement axes: x = strafe, y = forward */
  axes() {
    const k = this.keys;
    let x = 0;
    let y = 0;
    if (k.has('KeyW') || k.has('ArrowUp')) y += 1;
    if (k.has('KeyS') || k.has('ArrowDown')) y -= 1;
    if (k.has('KeyA') || k.has('ArrowLeft')) x -= 1;
    if (k.has('KeyD') || k.has('ArrowRight')) x += 1;
    return { x, y };
  }

  turning() {
    const k = this.keys;
    let t = 0;
    if (k.has('KeyQ')) t -= 1;
    if (k.has('KeyE')) t += 1;
    let p = 0;
    if (k.has('KeyR')) p += 1;
    if (k.has('KeyF')) p -= 1;
    return { t, p };
  }

  running() {
    return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
  }
}
