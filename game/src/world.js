// world.js — the seeded glasshouse generator for THE CLOCKWORK GREENHOUSE.
//
// Every house is built from one integer seed, so a house is identical on
// every visit and every difference can be unit-tested in Node. A house is a
// list of drawn objects (pots, baskets, tools, creatures, wall fittings)
// plus exactly fifteen differences. The left panel draws the objects as
// generated; the right panel draws them again with the fifteen changes
// applied. Nothing here touches the DOM, so test.mjs imports it directly.

export const PANEL_W = 600;
export const PANEL_H = 500;
export const HOUSE_COUNT = 30;
export const DIFFS_PER_HOUSE = 15;
export const HINTS_PER_HOUSE = 3;

// The ten kinds of change. Every house uses all ten, then five repeats, so
// no house is ever fifteen colour swaps in a trench coat.
export const DIFF_KINDS = [
  'colour', // a bloom or pot changes colour
  'missing', // an object is gone from the second round
  'added', // a new object has appeared
  'moved', // an object wandered sideways
  'size', // an object grew or shrank
  'flip', // an object faces the other way
  'count', // more or fewer flower heads
  'label', // the painted sign says something else
  'clock', // the clock jumped
  'bloom', // open flowers closed into buds (or the reverse)
];

const HOUSE_NAMES = [
  'Dawn Conservatory', 'The Fern Vault', 'Marigold Annex', 'Clockwork Orangery',
  'Rain Barrel House', 'The Bee Parlour', 'Tomato Terrace', 'Winter Jasmine Wing',
  'The Snail Gallery', 'Cactus Clocktower', 'Lavender Loft', 'The Frog Conservatory',
  'Seed Packet Library', 'Sunflower Arcade', 'The Misting Room', 'Orchid Observatory',
  'Herb Spiral House', 'The Cat\'s Greenhouse', 'Pumpkin Porch', 'Moonflower Dome',
  'The Watering Shed', 'Tulip Treasury', 'Mushroom Cellar', 'The Butterfly Bothy',
  'Citrus Courtyard', 'Alpine Rockery Room', 'The Gardener\'s Study', 'Violet Veranda',
  'Harvest Glasshouse', 'Midnight Bloom House',
];

const SEASONS = ['Spring round', 'Summer round', 'Autumn round', 'Winter round', 'Dusk round', 'Rainy round'];

// Six glass-and-sky palettes, cycled across the thirty houses. Each carries
// the sky gradient, distant hills, shelf wood, floor and accent colours so
// neighbouring houses never look like recolours of one another.
const PALETTES = [
  { skyTop: '#8fd0e8', skyBot: '#e8f6d8', hill: '#7db56a', hill2: '#5d9a52', wood: '#8a5a33', woodDark: '#6e4525', floor: '#c9a876', floorLine: '#b08d5a', frame: '#3f6b4f', accent: '#e4572e' },
  { skyTop: '#f7c873', skyBot: '#fdeec9', hill: '#a8b45e', hill2: '#86984a', wood: '#7a4a2b', woodDark: '#5f3820', floor: '#d9b47f', floorLine: '#bf9a63', frame: '#6b4a2f', accent: '#c73e54' },
  { skyTop: '#b8c7e8', skyBot: '#eef0e0', hill: '#6f9a7a', hill2: '#527a5e', wood: '#6e5138', woodDark: '#543d2a', floor: '#bfae94', floorLine: '#a08e72', frame: '#43586b', accent: '#e09f3e' },
  { skyTop: '#7fb8c9', skyBot: '#dff2e4', hill: '#5e9a6a', hill2: '#40734e', wood: '#93592e', woodDark: '#74431f', floor: '#cbb086', floorLine: '#ae9266', frame: '#2f5d50', accent: '#d1495b' },
  { skyTop: '#5b6fae', skyBot: '#d9c8e8', hill: '#4a6b5e', hill2: '#36503f', wood: '#5f4030', woodDark: '#48301f', floor: '#a89377', floorLine: '#8a765c', frame: '#33415e', accent: '#f2c14e' },
  { skyTop: '#a8d8c8', skyBot: '#f4f6da', hill: '#86b06a', hill2: '#63904e', wood: '#845231', woodDark: '#663e22', floor: '#d3b183', floorLine: '#b69668', frame: '#4a6b3f', accent: '#7c4dbd' },
];

const BLOOM_COLOURS = ['#e4572e', '#f2c14e', '#d1495b', '#7c4dbd', '#ef7aa0', '#f6f0e6', '#3e92cc', '#ff8c42'];
const POT_COLOURS = ['#b5522f', '#c96f4a', '#4a7c59', '#3e6b8a', '#8a5a8e', '#d9a441', '#5d8a66', '#a63d40'];
const PLANT_KINDS = ['flower', 'fern', 'cactus', 'herb', 'tulip', 'succulent'];
const SIGN_WORDS = ['MINT', 'BASIL', 'ROSES', 'SEEDS', 'FERNS', 'HERBS', 'TULIPS', 'ORCHIDS', 'LEMONS', 'VIOLETS'];
const CAT_COLOURS = ['#e08a3c', '#5d5d6b', '#f0e6d8', '#3b3b45'];

// Small deterministic PRNG (mulberry32). Same seed, same glasshouse, forever.
export function rngFrom(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

function shuffled(rng, list) {
  const out = list.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

// Build one house: its objects, its extras pool, and its fifteen changes.
export function buildHouse(index) {
  const seed = 20261216 + index * 7919;
  const rng = rngFrom(seed);
  const palette = PALETTES[index % PALETTES.length];
  const items = [];
  let nextId = 1;
  const add = (item) => {
    item.id = nextId++;
    items.push(item);
    return item;
  };

  // Three long shelves of potted plants — the dense heart of the picture.
  // Eight pots a shelf with seeded kinds, colours and head counts.
  const shelfYs = [196, 292, 388];
  for (let row = 0; row < shelfYs.length; row++) {
    for (let col = 0; col < 8; col++) {
      const x = 52 + col * 71 + (rng() * 10 - 5);
      add({
        kind: 'pot',
        plant: pick(rng, PLANT_KINDS),
        x,
        y: shelfYs[row],
        s: 0.85 + rng() * 0.35,
        colour: pick(rng, BLOOM_COLOURS),
        potColour: pick(rng, POT_COLOURS),
        heads: 3 + Math.floor(rng() * 4),
        open: rng() > 0.3,
        flip: rng() > 0.5 ? 1 : -1,
        row,
      });
    }
  }

  // Hanging baskets along the glass arch, trailing leaves and blooms.
  for (let i = 0; i < 5; i++) {
    add({
      kind: 'basket',
      x: 78 + i * 112 + (rng() * 16 - 8),
      y: 74 + (i % 2) * 26 + rng() * 8,
      s: 0.9 + rng() * 0.3,
      colour: pick(rng, BLOOM_COLOURS),
      potColour: pick(rng, POT_COLOURS),
      heads: 4 + Math.floor(rng() * 3),
      open: true,
      flip: rng() > 0.5 ? 1 : -1,
    });
  }

  // Wall fittings: the clock, the painted sign, the thermometer, a lamp.
  add({ kind: 'clock', x: 512, y: 92, s: 1, minutes: 7 * 60 + Math.floor(rng() * 240), colour: '#f6f0e6' });
  const signWord = pick(rng, SIGN_WORDS);
  add({ kind: 'sign', x: 108, y: 128, s: 1, word: signWord, colour: '#f2e3c2' });
  add({ kind: 'thermo', x: 556, y: 176, s: 1, level: 0.35 + rng() * 0.5, colour: '#d1495b' });
  add({ kind: 'lamp', x: 300 + (rng() * 40 - 20), y: 58, s: 1, colour: '#f2c14e', lit: rng() > 0.4 });

  // Floor life: watering can, cat, tools, crate, bucket, creatures.
  add({ kind: 'can', x: 84 + rng() * 30, y: 468, s: 1, colour: pick(rng, ['#3e92cc', '#4a7c59', '#d1495b', '#e09f3e']), flip: rng() > 0.5 ? 1 : -1 });
  add({ kind: 'cat', x: 468 + rng() * 40, y: 470, s: 1, colour: pick(rng, CAT_COLOURS), flip: rng() > 0.5 ? 1 : -1 });
  add({ kind: 'tools', x: 196 + rng() * 24, y: 470, s: 1, colour: '#8a5a33', flip: rng() > 0.5 ? 1 : -1 });
  add({ kind: 'crate', x: 300 + rng() * 30, y: 472, s: 1, colour: pick(rng, BLOOM_COLOURS), heads: 5, open: true });
  add({ kind: 'bucket', x: 392 + rng() * 24, y: 470, s: 1, colour: pick(rng, POT_COLOURS) });
  add({ kind: 'mushrooms', x: 150 + rng() * 20, y: 482, s: 1, colour: pick(rng, ['#d1495b', '#e09f3e', '#7c4dbd']), heads: 3 });
  add({ kind: 'frog', x: 540 + rng() * 16, y: 482, s: 1, colour: '#5da85d', flip: rng() > 0.5 ? 1 : -1 });
  add({ kind: 'snail', x: 248 + rng() * 20, y: 486, s: 1, colour: pick(rng, BLOOM_COLOURS), flip: rng() > 0.5 ? 1 : -1 });

  // Airborne visitors and small shelf dressing.
  add({ kind: 'bee', x: 210 + rng() * 120, y: 118 + rng() * 30, s: 1, colour: '#f2c14e', flip: rng() > 0.5 ? 1 : -1 });
  add({ kind: 'butterfly', x: 360 + rng() * 110, y: 128 + rng() * 34, s: 1, colour: pick(rng, BLOOM_COLOURS), flip: rng() > 0.5 ? 1 : -1 });
  add({ kind: 'bird', x: 452 + rng() * 30, y: 140, s: 1, colour: pick(rng, ['#3e92cc', '#d1495b', '#e09f3e']), flip: rng() > 0.5 ? 1 : -1 });
  // Jars and seed packets sit in the gaps between pots (pot centres are at
  // 52 + 71k, so gaps centre near 88 + 71k) — never on top of a pot, where
  // they could hide a colour change happening underneath them.
  for (let i = 0; i < 4; i++) {
    add({
      kind: 'jar',
      x: 88 + i * 142 + (rng() * 10 - 5),
      y: shelfYs[i % 3] - 2,
      s: 0.8 + rng() * 0.3,
      colour: pick(rng, BLOOM_COLOURS),
    });
  }
  for (let i = 0; i < 3; i++) {
    add({
      kind: 'packet',
      x: 159 + i * 142 + (rng() * 10 - 5),
      y: shelfYs[(i + 1) % 3] - 4,
      s: 1,
      colour: pick(rng, BLOOM_COLOURS),
      word: pick(rng, SIGN_WORDS),
      flip: 1, // never mirrored: the printed word must read forwards
    });
  }

  // Extras: objects that exist only in the second round when an 'added'
  // difference claims them. They sit in gaps the base picture leaves open.
  const extras = [
    { kind: 'pot', plant: 'flower', x: 34, y: 388, s: 0.95, colour: pick(rng, BLOOM_COLOURS), potColour: pick(rng, POT_COLOURS), heads: 5, open: true, flip: 1 },
    { kind: 'bee', x: 140, y: 96, s: 1.1, colour: '#f2c14e', flip: -1 },
    { kind: 'mushrooms', x: 430, y: 484, s: 1.15, colour: '#d1495b', heads: 4 },
    { kind: 'basket', x: 300, y: 104, s: 0.9, colour: pick(rng, BLOOM_COLOURS), potColour: '#8a5a33', heads: 5, open: true, flip: 1 },
    { kind: 'frog', x: 60, y: 484, s: 1.1, colour: '#5da85d', flip: 1 },
    { kind: 'butterfly', x: 96, y: 238, s: 1.1, colour: pick(rng, BLOOM_COLOURS), flip: 1 },
    { kind: 'packet', x: 520, y: 384, s: 1.1, colour: pick(rng, BLOOM_COLOURS), word: pick(rng, SIGN_WORDS), flip: 1 },
    { kind: 'snail', x: 356, y: 488, s: 1.15, colour: '#e09f3e', flip: -1 },
  ];
  extras.forEach((e, i) => { e.id = 900 + i; });

  const diffs = chooseDiffs(rng, items, extras);
  return {
    index,
    seed,
    name: HOUSE_NAMES[index],
    season: SEASONS[index % SEASONS.length],
    palette,
    items,
    extras,
    diffs,
  };
}

// Which objects may carry which kind of change. A clock cannot change its
// label; a sign cannot close its blooms. Eligibility keeps every change
// honest and visible.
function eligible(kind, item) {
  switch (kind) {
    // Eligibility is tuned by a pixel audit: only changes that visibly move
    // enough pixels qualify. Jars and seed packets hide behind pots, frogs
    // and butterflies are near-symmetric, herbs ignore open/closed, and
    // ferns/cacti/succulents have no countable flower heads.
    case 'colour': return ['pot', 'basket', 'crate', 'cat', 'can', 'butterfly', 'bird', 'mushrooms', 'bucket'].includes(item.kind);
    case 'missing': return ['pot', 'basket', 'can', 'cat', 'tools', 'crate', 'bucket', 'mushrooms', 'bee', 'butterfly', 'bird', 'frog', 'lamp', 'thermo'].includes(item.kind);
    case 'moved': return ['pot', 'basket', 'can', 'cat', 'tools', 'crate', 'bucket', 'bee', 'butterfly', 'bird', 'frog'].includes(item.kind);
    case 'size': return ['pot', 'basket', 'can', 'cat', 'crate', 'bucket', 'mushrooms', 'lamp', 'clock'].includes(item.kind);
    case 'flip': return ['can', 'cat', 'tools', 'bee', 'bird'].includes(item.kind);
    case 'count': return item.kind === 'basket' || item.kind === 'crate'
      || (item.kind === 'pot' && ['flower', 'tulip', 'herb'].includes(item.plant));
    case 'label': return item.kind === 'sign';
    case 'clock': return item.kind === 'clock';
    case 'bloom': return item.kind === 'basket'
      || (item.kind === 'pot' && ['flower', 'tulip'].includes(item.plant));
    default: return false;
  }
}

// Pick the fifteen differences: all ten kinds once, then five repeats drawn
// from the shuffled kinds, each on a fresh target so no object carries two
// changes and no two markers overlap.
function chooseDiffs(rng, items, extras) {
  const kinds = shuffled(rng, DIFF_KINDS);
  // Repeats exclude 'clock' and 'label': a house has one clock and one
  // painted sign, and no object may carry two changes.
  const repeatable = DIFF_KINDS.filter((k) => k !== 'clock' && k !== 'label');
  const plan = kinds.concat(shuffled(rng, repeatable).slice(0, DIFFS_PER_HOUSE - DIFF_KINDS.length));
  const usedTargets = new Set();
  const usedExtras = new Set();
  const placed = [];
  const diffs = [];

  const farEnough = (x, y) => placed.every((p) => Math.hypot(p.x - x, p.y - y) >= 52);

  // Scarce kinds claim their targets first: there is one clock and only a
  // handful of labels, while colour/missing can use almost anything. Without
  // this ordering a generic change can eat the last label before its turn.
  const scarcity = { clock: 0, label: 1, flip: 2, bloom: 3, count: 4, added: 5, size: 6, moved: 7, colour: 8, missing: 9 };
  plan.sort((a, b) => scarcity[a] - scarcity[b]);

  for (const kind of plan) {
    let diff = null;
    if (kind === 'added') {
      const pool = shuffled(rng, extras.filter((e) => !usedExtras.has(e.id) && farEnough(e.x, e.y - 18)));
      const extra = pool[0] || extras.find((e) => !usedExtras.has(e.id));
      usedExtras.add(extra.id);
      diff = { kind, targetId: extra.id, x: extra.x, y: extra.y - 18, r: 40, extra };
    } else {
      const pool = shuffled(rng, items.filter((it) => eligible(kind, it) && !usedTargets.has(it.id)));
      const target = pool.find((it) => farEnough(it.x, it.y - 20)) || pool[0];
      usedTargets.add(target.id);
      diff = makeDiff(rng, kind, target);
    }
    placed.push({ x: diff.x, y: diff.y });
    diff.id = diffs.length;
    diffs.push(diff);
  }
  return diffs;
}

// Fill in the concrete change for one difference: the new colour, the new
// word, the jump in minutes, and so on. The renderer only reads these.
function makeDiff(rng, kind, target) {
  const diff = { kind, targetId: target.id, x: target.x, y: target.y - 20, r: 40 };
  if (target.kind === 'clock' || target.kind === 'lamp') diff.y = target.y;
  if (target.kind === 'sign') diff.y = target.y;
  if (target.kind === 'bee' || target.kind === 'butterfly' || target.kind === 'bird') diff.y = target.y;
  switch (kind) {
    case 'colour': {
      // Pick a colour far from the original in RGB space, so the swap reads
      // at a glance instead of orange quietly becoming a different orange.
      const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
      const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
      // Far from BOTH the bloom colour and the pot colour: a fern shows only
      // its pot, a flower shows both, and either must change unmistakably.
      const fromColour = rgb(target.colour);
      const fromPot = rgb(target.potColour || target.colour);
      const scored = BLOOM_COLOURS.concat(POT_COLOURS)
        .filter((c) => c !== target.colour && c !== target.potColour)
        .map((c) => ({ c, d: Math.min(dist(rgb(c), fromColour), dist(rgb(c), fromPot)) }))
        .sort((a, b) => b.d - a.d);
      const pool = scored.filter((s) => s.d > 140).map((s) => s.c);
      diff.colour = pick(rng, pool.length ? pool : scored.slice(0, 3).map((s) => s.c));
      break;
    }
    case 'moved': {
      const dir = target.x > PANEL_W / 2 ? -1 : 1;
      diff.dx = dir * (34 + Math.floor(rng() * 14));
      diff.dy = target.kind === 'bee' || target.kind === 'butterfly' || target.kind === 'bird' ? -22 : 0;
      diff.x2 = target.x + diff.dx;
      diff.y2 = diff.y + diff.dy;
      break;
    }
    case 'size':
      diff.scale = rng() > 0.5 ? 1.5 : 0.62;
      break;
    case 'count':
      diff.heads = target.heads >= 5 ? target.heads - 3 : target.heads + 3;
      break;
    case 'label': {
      const pool = SIGN_WORDS.filter((w) => w !== target.word);
      diff.word = pick(rng, pool);
      break;
    }
    case 'clock':
      diff.minutes = target.minutes + (rng() > 0.5 ? 185 : -140);
      break;
    case 'bloom':
      diff.open = !target.open;
      break;
    default:
      break; // missing and flip need no payload
  }
  return diff;
}

// All thirty houses, built once. Cheap: thirty seeds, no assets.
export const HOUSES = Array.from({ length: HOUSE_COUNT }, (_, i) => buildHouse(i));

// A one-line summary the tests and the map screen both lean on.
export function houseStats() {
  const kinds = new Set();
  let total = 0;
  for (const house of HOUSES) {
    total += house.diffs.length;
    for (const d of house.diffs) kinds.add(d.kind);
  }
  return { houses: HOUSES.length, total, kinds: [...kinds].sort() };
}
