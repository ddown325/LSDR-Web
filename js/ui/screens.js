/* LSDR-Web — all DOM screens: title, day card, results, ending,
 * journal, options, about, pause. Keyboard-navigable menus. */

import { drawGraph } from './graphview.js';

export class Screens {
  constructor(root) {
    this.root = root;
    this._listeners = [];
  }

  _on(target, type, fn) {
    target.addEventListener(type, fn);
    this._listeners.push([target, type, fn]);
  }

  clear() {
    for (const [t, type, fn] of this._listeners) t.removeEventListener(type, fn);
    this._listeners = [];
    this.root.innerHTML = '';
  }

  /** A keyboard+mouse menu. items: [{label, hint?}], onPick(i). */
  menu(items, onPick) {
    const ul = document.createElement('ul');
    ul.className = 'menu';
    let sel = 0;
    const lis = items.map((it, i) => {
      const li = document.createElement('li');
      li.textContent = it.label;
      if (it.hint) li.dataset.hint = it.hint;
      li.addEventListener('mouseenter', () => {
        sel = i;
        refresh();
      });
      li.addEventListener('click', (e) => {
        e.stopPropagation();
        onPick(i);
      });
      ul.appendChild(li);
      return li;
    });
    const refresh = () => {
      lis.forEach((li, i) => li.classList.toggle('sel', i === sel));
    };
    const key = (e) => {
      if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        e.preventDefault();
        sel = (sel + items.length - 1) % items.length;
        refresh();
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        sel = (sel + 1) % items.length;
        refresh();
      } else if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        onPick(sel);
      }
    };
    this._on(window, 'keydown', key);
    this.root.appendChild(ul);
    refresh();
    return () => this.clear();
  }

  title(save, handlers) {
    this.clear();
    const s = document.createElement('div');
    s.className = 'screen';
    s.innerHTML = `
      <h1 class="title-main">LSDR&#8209;WEB</h1>
      <div class="title-sub">a dream emulator, for the web</div>
      <div class="title-day">DAY ${save.data.day} · YEAR ${save.data.years || 1} · 365 DAYS</div>
    `;
    this.root.appendChild(s);
    this.menu(
      [
        { label: 'begin the dream' },
        { label: 'graph' },
        { label: 'journal' },
        { label: 'options' },
        { label: 'about' },
      ],
      (i) => {
        if (i === 0) handlers.begin();
        else if (i === 1) handlers.graph();
        else if (i === 2) handlers.journal();
        else if (i === 3) handlers.options();
        else if (i === 4) handlers.about();
      },
    );
  }

  /** Black card introducing the day; auto-dismisses. */
  dayCard(day, first, cb) {
    this.clear();
    const s = document.createElement('div');
    s.className = 'screen card daycard';
    const hint = first
      ? '<div class="hint">WASD walk · mouse look · walk into doors to travel · ESC pauses</div>'
      : '<div class="hint"></div>';
    s.innerHTML = `
      <div class="dayword">DAY</div>
      <div class="daynum">${String(day).padStart(2, '0')}</div>
      ${hint}
    `;
    this.root.appendChild(s);
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      cb();
    };
    const t = setTimeout(finish, 2600);
    this._on(window, 'keydown', (e) => {
      if (['Enter', 'Space', 'Escape'].includes(e.code)) {
        clearTimeout(t);
        finish();
      }
    }, { once: false });
  }

  /** Results after waking: journal line, mini graph, stats. */
  results(result, onContinue) {
    this.clear();
    const s = document.createElement('div');
    s.className = 'screen card results';
    const cause = result.cause === 'shadow'
      ? 'touched by something'
      : result.cause === 'quit'
        ? 'left early'
        : 'time passed';
    s.innerHTML = `
      <h2>DREAM ${String(result.day).padStart(2, '0')}</h2>
      <div class="sub">day ${result.day} — ${cause}</div>
      <div class="journal-line" id="jline"></div>
      <div class="stats">links ${result.links} · walked ${result.distance} m · ${result.zones.length} ${result.zones.length === 1 ? 'place' : 'places'}</div>
      <div class="graph-mini"><canvas id="mini" width="180" height="180"></canvas></div>
      <div class="continue">press enter to keep dreaming</div>
    `;
    this.root.appendChild(s);

    const c = s.querySelector('#mini');
    drawGraph(c, { points: [{ day: result.day, dyn: result.point.dyn, up: result.point.up, zone: result.zones[0] || 'village' }] }, { mini: true });

    // typewriter
    const line = s.querySelector('#jline');
    const text = result.journal;
    let i = 0;
    const type = setInterval(() => {
      i++;
      line.textContent = text.slice(0, i);
      if (i >= text.length) clearInterval(type);
    }, 34);

    const advance = () => {
      if (i < text.length) {
        i = text.length;
        line.textContent = text;
        clearInterval(type);
        return;
      }
      window.removeEventListener('keydown', advance);
      onContinue();
    };
    this._on(window, 'keydown', (e) => {
      if (e.code === 'Enter' || e.code === 'Space' || e.code === 'Escape') {
        e.preventDefault();
        advance();
      }
    });
  }

  ending(save, onDone) {
    this.clear();
    const s = document.createElement('div');
    s.className = 'screen card results';
    const t = save.data.totals;
    s.innerHTML = `
      <h2>A YEAR OF DREAMS</h2>
      <div class="sub">365 days · ${save.data.years - 1} ${save.data.years - 1 === 1 ? 'year' : 'years'} completed</div>
      <div class="graph-mini"><canvas id="fullgraph" width="240" height="240"></canvas></div>
      <div class="ending-lines">
        <p>you have dreamed a whole year.</p>
        <p>${t.links} links, ${Math.round(t.distance / 10) / 100} km walked, ${t.shadows} shadows touched.</p>
        <p>the graph remembers all of it.</p>
      </div>
      <div class="continue">press enter — a new year begins</div>
    `;
    this.root.appendChild(s);
    drawGraph(s.querySelector('#fullgraph'), save.data, { mini: false });
    this._on(window, 'keydown', (e) => {
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        onDone();
      }
    });
  }

  _panel(html, onClose) {
    this.clear();
    const s = document.createElement('div');
    s.className = 'screen';
    s.innerHTML = html;
    this.root.appendChild(s);
    this._on(window, 'keydown', (e) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        onClose && onClose();
      }
    });
    return s;
  }

  journalPanel(save, onClose) {
    const entries = save.data.journal.slice(-40).reverse();
    const list = entries.length
      ? entries.map((j) => `
          <div class="journal-entry">
            <div class="jd">day ${j.day}</div>
            <div class="jt">${j.text}</div>
          </div>`).join('')
      : '<div class="journal-empty">no dreams recorded yet.</div>';
    const s = this._panel(`
      <div class="panel">
        <h2>DREAM JOURNAL</h2>
        <div class="journal-scroll">${list}</div>
        <div class="back-hint">esc — back</div>
      </div>
    `, onClose);
    return s;
  }

  graphPanel(save, onClose) {
    const s = this._panel(`
      <div class="panel graph-screen">
        <h2>THE GRAPH</h2>
        <div class="graph-canvas-wrap"><canvas width="420" height="320" id="biggraph"></canvas></div>
        <div class="graph-legend">${save.data.points.length} dreams plotted · esc — back</div>
      </div>
    `, onClose);
    drawGraph(s.querySelector('#biggraph'), save.data, { mini: false });
    return s;
  }

  aboutPanel(onClose) {
    this._panel(`
      <div class="panel">
        <h2>ABOUT</h2>
        <p>LSDR-Web is an original browser homage to the 1998 PlayStation game
        <em>LSD: Dream Emulator</em> (Asmik Ace) and to the MIT-licensed fan remake
        <em>LSD: Revamped</em> by figglewatts, whose 365-day structure, dream-length
        randomizer and Upper/Downer graph this project lovingly mirrors.</p>
        <p>Everything here is generated by code at runtime — the software renderer,
        every texture, every sprite, every sound. No assets from either game are
        included. This is an unofficial fan work with no affiliation to, or
        endorsement by, Asmik Ace or figglewatts.</p>
        <p class="about-note">Controls: WASD / arrows — walk · mouse — look (click to lock) ·
        Shift — run · Q/E/R/F — turn · Esc — pause.<br/>
        No strobing or rapid flashing is used anywhere. The optional CRT overlay
        is static and can be turned off in Options.</p>
        <div class="back-hint">esc — back</div>
      </div>
    `, onClose);
  }

  /** Options rows; navigate with arrows, change with enter or click. */
  optionsPanel(settings, onChange, onClose, onReset) {
    this.clear();
    const s = document.createElement('div');
    s.className = 'screen';
    s.innerHTML = `<div class="panel"><h2>OPTIONS</h2><div id="rows"></div><div class="back-hint">esc — back</div></div>`;
    this.root.appendChild(s);
    const rowsEl = s.querySelector('#rows');

    const rows = [
      {
        label: 'dream length',
        value: () => settings.length,
        cycle: () => {
          settings.length = { short: 'authentic', authentic: 'long', long: 'short' }[settings.length] || 'long';
          onChange();
        },
      },
      {
        label: 'mouse sensitivity',
        value: () => `× ${settings.sens.toFixed(2)}`,
        cycle: () => {
          settings.sens = Math.round(((settings.sens >= 2 ? 0.5 : settings.sens + 0.25) + 0.001) * 100) / 100;
          onChange();
        },
      },
      {
        label: 'invert look',
        value: () => (settings.invertY ? 'on' : 'off'),
        cycle: () => {
          settings.invertY = !settings.invertY;
          onChange();
        },
      },
      {
        label: 'volume',
        value: () => `${Math.round(settings.vol * 100)}%`,
        cycle: () => {
          settings.vol = Math.round(((settings.vol >= 1 ? 0 : settings.vol + 0.1) + 0.001) * 10) / 10;
          onChange();
        },
      },
      {
        label: 'crt filter',
        value: () => (settings.crt ? 'on' : 'off'),
        cycle: () => {
          settings.crt = !settings.crt;
          onChange();
        },
      },
      {
        label: 'clear dreams',
        value: () => 'erases everything',
        cycle: () => {
          onReset();
        },
      },
    ];

    let sel = 0;
    const rowEls = rows.map((r) => {
      const div = document.createElement('div');
      div.className = 'opt-row';
      rowsEl.appendChild(div);
      return div;
    });

    const refresh = () => {
      rows.forEach((r, i) => {
        rowEls[i].innerHTML = `<span class="opt-label">${r.label}</span><span class="opt-value ${i === sel ? 'sel' : ''}">${r.value()} ⟶</span>`;
      });
    };

    this._on(window, 'keydown', (e) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      if (e.code === 'ArrowUp' || e.code === 'KeyW') {
        sel = (sel + rows.length - 1) % rows.length;
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        sel = (sel + 1) % rows.length;
      } else if (e.code === 'Enter' || e.code === 'Space' || e.code === 'ArrowRight') {
        rows[sel].cycle();
      } else if (e.code === 'ArrowLeft') {
        rows[sel].cycle();
      } else return;
      e.preventDefault();
      refresh();
    });

    rowEls.forEach((el, i) => {
      el.addEventListener('mouseenter', () => {
        sel = i;
        refresh();
      });
      el.addEventListener('click', () => {
        rows[i].cycle();
        refresh();
      });
    });

    refresh();
    return s;
  }

  pausePanel(actions) {
    this.clear();
    const s = document.createElement('div');
    s.className = 'screen';
    s.style.background = 'rgba(0,0,0,0.66)';
    this.root.appendChild(s);
    this.menu(
      [
        { label: 'keep dreaming' },
        { label: 'wake up' },
        { label: 'quit to title' },
      ],
      (i) => {
        if (i === 0) actions.resume();
        else if (i === 1) actions.wake();
        else actions.quit();
      },
    );
    return s;
  }
}
