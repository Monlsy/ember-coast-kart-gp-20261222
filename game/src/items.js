// Pick-up items. Boxes hand out one item by roulette; what you get depends
// on your race position, so the back of the pack always has a way back in.

export const ITEMS = {
  pepper: {
    name: 'Ember Pepper', icon: '🌶', color: '#e53935',
    blurb: 'A fiery burst of speed',
  },
  triplePepper: {
    name: 'Triple Pepper', icon: '🌶🌶', color: '#fb8c00',
    blurb: 'Three fiery bursts, one after another',
  },
  shield: {
    name: 'Bubble Shield', icon: '🫧', color: '#29b6f6',
    blurb: 'Blocks one hit, then pops',
  },
  slick: {
    name: 'Oil Slick', icon: '🛢', color: '#5e35b1',
    blurb: 'Dropped behind you; rivals spin on it',
  },
  lantern: {
    name: 'Homing Lantern', icon: '🏮', color: '#ffb300',
    blurb: 'Chases the kart ahead and spins it',
  },
  comet: {
    name: 'Comet Crown', icon: '☄', color: '#ffd54f',
    blurb: 'Blazing speed and untouchable, briefly',
  },
};

export const ITEM_KEYS = Object.keys(ITEMS);

// Weighted roulette: leaders defend, trailers get the big comebacks.
export function rollItem(position, fieldSize, rand = Math.random) {
  const backness = fieldSize <= 1 ? 0 : (position - 1) / (fieldSize - 1);
  const weights = {
    pepper: 30,
    triplePepper: 6 + backness * 22,
    shield: 26 - backness * 12,
    slick: 24 - backness * 14,
    lantern: 8 + backness * 24,
    comet: backness < 0.45 ? 0 : (backness - 0.4) * 26,
  };
  let total = 0;
  for (const k of ITEM_KEYS) total += Math.max(0, weights[k]);
  let pick = rand() * total;
  for (const k of ITEM_KEYS) {
    pick -= Math.max(0, weights[k]);
    if (pick <= 0) return k;
  }
  return 'pepper';
}
