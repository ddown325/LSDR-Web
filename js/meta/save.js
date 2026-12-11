/* LSDR-Web — persistence in localStorage (with an injectable store so
 * the sim can be tested outside the browser). */

const KEY = 'lsdr-web-save-v1';

function memoryStore() {
  let mem = null;
  return {
    getItem: (k) => mem,
    setItem: (k, v) => { mem = v; },
    removeItem: () => { mem = null; },
  };
}

const DEFAULTS = () => ({
  v: 1,
  day: 1,
  years: 1,
  lastYaw: null,
  points: [],   // { day, dyn, up, zone }
  journal: [],  // { day, text }
  totals: { dreams: 0, links: 0, distance: 0, shadows: 0 },
  settings: {
    length: 'long', // 'short' | 'authentic' | 'long'
    sens: 1,
    invertY: false,
    vol: 0.7,
    crt: true,
  },
});

export class Save {
  constructor(storage) {
    this.storage = storage || (typeof localStorage !== 'undefined' ? localStorage : memoryStore());
    this.data = DEFAULTS();
    this.load();
  }

  load() {
    try {
      const raw = this.storage.getItem(KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        this.data = { ...DEFAULTS(), ...parsed };
        this.data.totals = { ...DEFAULTS().totals, ...(parsed.totals || {}) };
        this.data.settings = { ...DEFAULTS().settings, ...(parsed.settings || {}) };
      }
    } catch (e) {
      /* a corrupted dream is still a dream */
    }
    return this.data;
  }

  persist() {
    try {
      this.storage.setItem(KEY, JSON.stringify(this.data));
    } catch (e) {
      /* private mode: the year just isn't remembered */
    }
  }

  /** Record a finished dream; returns true if this was day 365. */
  addDream(result) {
    const d = this.data;
    d.points.push({ day: result.day, dyn: result.point.dyn, up: result.point.up, zone: result.zones[0] || 'village' });
    d.journal.push({ day: result.day, text: result.journal });
    d.totals.dreams += 1;
    d.totals.links += result.links;
    d.totals.distance += result.distance;
    if (result.cause === 'shadow') d.totals.shadows += 1;

    const wasFinalDay = result.day === 365;
    if (wasFinalDay) {
      d.years = (d.years || 1) + 1;
      d.day = 1; // a new year of dreaming
      d.lastYaw = null;
    } else {
      d.day = result.day + 1;
    }
    this.persist();
    return wasFinalDay;
  }

  reset() {
    this.data = DEFAULTS();
    this.persist();
  }
}
