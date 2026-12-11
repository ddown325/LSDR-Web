/* LSDR-Web — in-dream HUD: just the zone name on entry, then quiet. */

export class Hud {
  constructor(root) {
    this.el = document.createElement('div');
    this.el.className = 'hud-zone';
    root.appendChild(this.el);
    this._t = 0;
  }

  zone(name) {
    this.el.textContent = `— ${name} —`;
    this.el.classList.add('show');
    clearTimeout(this._t);
    this._t = setTimeout(() => this.el.classList.remove('show'), 4200);
  }

  hide() {
    clearTimeout(this._t);
    this.el.classList.remove('show');
  }
}
