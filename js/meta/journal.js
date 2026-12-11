/* LSDR-Web — the dream journal.
 *
 * One generated line per day, lowercase, quiet, seeded by the day so
 * day 173 always says what day 173 says. Fragments mention what the
 * dreamer actually did and saw that night.
 */

const OPENERS = [
  'i dreamed of {zone}.',
  'the {zone} again.',
  'back in {zone},',
  'somewhere between {zone} and nothing,',
  'i fell into {zone} without meaning to.',
];

const MIDS = [
  '{links} doors opened by themselves.',
  'i counted {links} doors before one counted back.',
  'the walls kept their distance.',
  'the fog waited with me.',
  'the {entity} did not notice me.',
  'the {entity} had no face this time.',
  'the {entity} was closer than it should have been.',
  'i walked until walking forgot me.',
  'i stood still for a long time.',
  'the ground was patient.',
  'the moon followed at exactly my speed.',
  '{links} places folded into each other.',
  'nothing asked me to stay.',
  'the water remembered my footsteps.',
  'everything hummed in a key i almost knew.',
  'the trees were counting something.',
  'the lights turned on a little before i arrived.',
  'the horizon refused to arrive.',
];

const CLOSERS = [
  'i woke before i could ask.',
  'then i woke, and it was day.',
  'the dream ended politely.',
  'i forgot it as i returned.',
  'somewhere, a door closed by itself.',
  'the graph moved a little.',
  'i promised to go back.',
];

function fill(t, ctx) {
  return t
    .replace('{zone}', ctx.zone)
    .replace('{links}', String(ctx.links))
    .replace('{entity}', ctx.entity);
}

export function writeJournal(day, summary, rng) {
  const entity = summary.seen && summary.seen.length
    ? rng.pick(summary.seen)
    : 'figure';
  const ctx = {
    zone: summary.zone || 'the dream',
    links: summary.links > 0 ? summary.links : 'no',
    entity,
  };

  const open = fill(rng.pick(OPENERS), ctx);
  let mid;
  if (summary.cause === 'shadow') {
    mid = 'something touched me and i woke at once.';
  } else {
    mid = fill(rng.pick(MIDS), ctx);
  }
  const close = rng.pick(CLOSERS);

  return `${open} ${mid} ${close}`;
}
