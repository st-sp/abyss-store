export type OfferFruitType = 'normal' | 'mutated' | 'skin';

export const REGULAR_FRUITS = [
  'Rocket',
  'Spin',
  'Blade',
  'Spring',
  'Bomb',
  'Smoke',
  'Spike',
  'Flame',
  'Ice',
  'Sand',
  'Dark',
  'Eagle',
  'Diamond',
  'Light',
  'Rubber',
  'Ghost',
  'Magma',
  'Quake',
  'Buddha',
  'Love',
  'Creation',
  'Spider',
  'Sound',
  'Phoenix',
  'Portal',
  'Lightning',
  'Pain',
  'Blizzard',
  'Gravity',
  'Mammoth',
  'T-Rex',
  'Dough',
  'Shadow',
  'Venom',
  'Gas',
  'Spirit',
  'Tiger',
  'Yeti',
  'Kitsune',
  'Control',
  'East Dragon',
  'West Dragon',
  'Magnet',
] as const;

export const MUTATED_FRUITS = [
  'Empyrean',
  'Fiend',
  'Werewolf',
  'Hellfire Gas',
] as const;

export interface SkinGroup {
  base: string;
  variants: readonly string[];
}

export const SKIN_OFFER_GROUPS: readonly SkinGroup[] = [
  { base: 'Dragon', variants: ['Ember', 'Frostbound'] },
  { base: 'Pain', variants: ['Sadness', 'Torment', 'Frustration', 'Celestial', 'Super Spirit'] },
  { base: 'Lightning', variants: ['Purple', 'Yellow', 'Green', 'Red'] },
  { base: 'Diamond', variants: ['Emerald', 'Rose Quartz', 'Topaz', 'Ruby'] },
  { base: 'Eagle', variants: ['Glacier', 'Requiem', 'Matrix'] },
  { base: 'Bomb', variants: ['Nuclear', 'Thermite', 'Azura', 'Celebration'] },
  { base: 'Portal', variants: ['Divine', 'Daydream'] },
  { base: 'Venom', variants: ['Ravenous'] },
  { base: 'Magnet', variants: ['Arcsteel'] },
  { base: 'Tiger', variants: ['Snow Leopard'] },
  { base: 'Gravity', variants: ['Starlight'] },
  { base: 'Ghost', variants: ['Scarlet'] },
  { base: 'Dark', variants: ['Sundown'] },
  { base: 'Ice', variants: ['Moonstone'] },
  { base: 'Blade', variants: ['Lime'] },
  { base: 'Rocket', variants: ['Bluesteel'] },
  { base: 'Empyrean', variants: ['Galaxy'] },
  { base: 'Fiend', variants: ['Runic'] },
];

export function safeFruitDocId(rawKey: string): string {
  return rawKey.replace(/[^a-zA-Z0-9_-]/g, '-');
}

export interface PaymentFruitOption {
  key: string; // e.g. "normal:Kitsune", "mutated:Empyrean", "skin:Dragon:Eclipse"
  docId: string; // Firestore-safe e.g. "normal-Kitsune", "skin-Dragon-Eclipse"
  name: string; // Display name e.g. "Kitsune", "Dragon · Eclipse"
  type: OfferFruitType;
  base?: string;
  variant?: string;
}

export const PAYMENT_FRUITS: readonly PaymentFruitOption[] = [
  ...REGULAR_FRUITS.map((name) => ({
    key: `normal:${name}`,
    docId: safeFruitDocId(`normal:${name}`),
    name,
    type: 'normal' as const,
  })),
  ...MUTATED_FRUITS.map((name) => ({
    key: `mutated:${name}`,
    docId: safeFruitDocId(`mutated:${name}`),
    name,
    type: 'mutated' as const,
  })),
  ...SKIN_OFFER_GROUPS.flatMap((group) =>
    group.variants.map((variant) => ({
      key: `skin:${group.base}:${variant}`,
      docId: safeFruitDocId(`skin:${group.base}:${variant}`),
      name: `${group.base} · ${variant}`,
      type: 'skin' as const,
      base: group.base,
      variant,
    }))
  ),
];

const BY_DOC_ID = new Map<string, PaymentFruitOption>(
  PAYMENT_FRUITS.map((f) => [f.docId, f])
);
const BY_KEY = new Map<string, PaymentFruitOption>(
  PAYMENT_FRUITS.map((f) => [f.key, f])
);

export function findPaymentFruitByDocId(docId: string): PaymentFruitOption | undefined {
  return BY_DOC_ID.get(docId);
}

export function findPaymentFruitByKey(key: string): PaymentFruitOption | undefined {
  return BY_KEY.get(key);
}

function normalizeToken(input: string): string {
  return input
    .toLowerCase()
    .replace(/\.[a-z0-9]{2,5}$/i, '') // strip file extension
    .replace(/[_\-.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function compactToken(input: string): string {
  return normalizeToken(input).replace(/\s+/g, '');
}

/**
 * Matches an uploaded image filename (e.g. "kitsune.png", "east-dragon.webp", "dragon_eclipse.jpg",
 * "Eclipse Dragon.png", "hellfire_gas.png", "snow-leopard.png") to its payment fruit entry.
 * Prefers exact normalized full-name matches, then longest alias/compact match.
 */
export function matchFilenameToPaymentFruit(filename: string): PaymentFruitOption | null {
  const norm = normalizeToken(filename);
  const comp = compactToken(filename);
  if (!norm) return null;

  const candidates: { option: PaymentFruitOption; score: number }[] = [];

  for (const option of PAYMENT_FRUITS) {
    const namesToCheck: string[] = [];
    if (option.type === 'skin' && option.base && option.variant) {
      namesToCheck.push(
        `${option.base} ${option.variant}`,
        `${option.variant} ${option.base}`,
        `skin ${option.base} ${option.variant}`,
        option.variant
      );
    } else if (option.type === 'mutated') {
      namesToCheck.push(option.name, `mutated ${option.name}`);
    } else {
      namesToCheck.push(option.name, `normal ${option.name}`);
    }

    for (let i = 0; i < namesToCheck.length; i++) {
      const candidateNorm = normalizeToken(namesToCheck[i]);
      const candidateComp = compactToken(namesToCheck[i]);
      // Exact full match (preferred)
      if (norm === candidateNorm || comp === candidateComp) {
        const specificityBoost = i === 0 ? 1000 : i === 1 ? 900 : 800;
        candidates.push({ option, score: specificityBoost + candidateComp.length });
      }
    }
  }

  if (candidates.length > 0) {
    candidates.sort((a, b) => b.score - a.score);
    return candidates[0].option;
  }

  // Secondary fallback: filename contains an unambiguous full fruit/skin name (longest wins)
  for (const option of PAYMENT_FRUITS) {
    const fullPhrase =
      option.type === 'skin' && option.base && option.variant
        ? normalizeToken(`${option.base} ${option.variant}`)
        : normalizeToken(option.name);
    if (fullPhrase.length >= 3 && norm.includes(fullPhrase)) {
      candidates.push({ option, score: 500 + fullPhrase.length });
    } else if (option.type === 'skin' && option.variant) {
      const rev = normalizeToken(`${option.variant} ${option.base}`);
      if (norm.includes(rev)) {
        candidates.push({ option, score: 450 + rev.length });
      }
    }
  }

  if (candidates.length === 0) return null;
  candidates.sort((a, b) => b.score - a.score);
  return candidates[0].option;
}

export interface FruitOfferEntry {
  key: string; // e.g. "normal:Kitsune", "mutated:Empyrean", "skin:Dragon:Eclipse"
  name: string;
  type: OfferFruitType;
  qty: number;
}

export function totalOfferUnits(items: FruitOfferEntry[]): number {
  return items.reduce((sum, entry) => sum + (entry.qty > 0 ? entry.qty : 0), 0);
}

export function formatOfferEntryLabel(entry: FruitOfferEntry, lang: 'ar' | 'en'): string {
  const typeLabel =
    entry.type === 'normal'
      ? lang === 'ar'
        ? 'عادية'
        : 'Normal'
      : entry.type === 'mutated'
        ? lang === 'ar'
          ? 'متحولة'
          : 'Mutated'
        : lang === 'ar'
          ? 'سكن'
          : 'Skin';
  return `${entry.qty}× ${entry.name} (${typeLabel})`;
}

export interface OfferMap {
  [key: string]: number;
}

export function mapToOfferEntries(map: OfferMap): FruitOfferEntry[] {
  const entries: FruitOfferEntry[] = [];
  for (const [key, qty] of Object.entries(map)) {
    if (!qty || qty <= 0) continue;
    const [type, ...rest] = key.split(':');
    const name = rest.join(' · ');
    if (type === 'normal' || type === 'mutated' || type === 'skin') {
      entries.push({ key, name, type, qty: Math.min(99, Math.floor(qty)) });
    }
  }
  return entries.slice(0, 60);
}
