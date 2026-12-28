import { DEFAULT_SERVICE_IMAGES, type CatalogItem } from './catalog';
import {
  PAYMENT_FRUITS,
  matchFilenameToPaymentFruit,
  type OfferFruitType,
  type PaymentFruitOption,
} from './fruits';
import { DEFAULT_FRUIT_IMAGES } from './fruitImages';
import { isSafeImageDataUrl } from '../lib/imageUpload';

export type MediaSlotGroup = 'hero' | 'sections' | 'services' | 'fruits';

export interface ImageAltMeta {
  altAr?: string;
  altEn?: string;
}

export interface MediaSlot {
  /** Exact Firestore doc ID in /itemImages/{id} */
  id: string;
  group: MediaSlotGroup;
  labelAr: string;
  labelEn: string;
  /** Exact recommended filename shown to the owner */
  filename: string;
  /** Normalized stems that also auto-match this slot */
  aliases: string[];
  altAr: string;
  altEn: string;
  /** Longest side cap when compressing proportionally without distortion */
  maxDim: number;
  fruitType?: OfferFruitType;
}

function normalizeStem(input: string): string {
  return input
    .toLowerCase()
    .replace(/\.[a-z0-9]{2,5}$/i, '')
    .replace(/[_\-.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function compactStem(input: string): string {
  return normalizeStem(input).replace(/\s+/g, '');
}

function slugFilename(raw: string): string {
  return `${raw
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')}.png`;
}

export function getFruitRecommendedFilename(fruit: PaymentFruitOption): string {
  if (fruit.type === 'skin' && fruit.base && fruit.variant) {
    return slugFilename(`${fruit.base}-${fruit.variant}`);
  }
  return slugFilename(fruit.name);
}

export const HERO_MEDIA_SLOT: MediaSlot = {
  id: 'hero',
  group: 'hero',
  labelAr: 'اللافتة الرئيسية (Hero)',
  labelEn: 'Hero Banner',
  filename: 'hero.png',
  aliases: ['hero', 'hero banner', 'banner', 'main banner', 'home banner', 'abyss hero'],
  altAr: 'لقطة من لعبة Blox Fruits لللافتة الرئيسية في متجر الأعماق',
  altEn: 'Blox Fruits screenshot for the Abyss Store hero banner',
  maxDim: 1600,
};

export const SECTION_BG_SLOTS: readonly MediaSlot[] = [
  {
    id: 'section-services',
    group: 'sections',
    labelAr: 'خلفية قسم الخدمات',
    labelEn: 'Services Section Background',
    filename: 'bg-services.png',
    aliases: ['bg services', 'services bg', 'section services', 'services background'],
    altAr: 'خلفية قسم الخدمات من لعبة Blox Fruits',
    altEn: 'Services section background screenshot from Blox Fruits',
    maxDim: 1600,
  },
  {
    id: 'section-steps',
    group: 'sections',
    labelAr: 'خلفية قسم خطوات الطلب',
    labelEn: 'Order Steps Background',
    filename: 'bg-steps.png',
    aliases: [
      'bg steps',
      'steps bg',
      'section steps',
      'steps background',
      'bg how to order',
      'how to order',
    ],
    altAr: 'خلفية قسم خطوات الطلب من لعبة Blox Fruits',
    altEn: 'Order steps section background screenshot from Blox Fruits',
    maxDim: 1600,
  },
  {
    id: 'section-reviews',
    group: 'sections',
    labelAr: 'خلفية قسم آراء العملاء',
    labelEn: 'Reviews Section Background',
    filename: 'bg-reviews.png',
    aliases: ['bg reviews', 'reviews bg', 'section reviews', 'reviews background'],
    altAr: 'خلفية قسم آراء العملاء من لعبة Blox Fruits',
    altEn: 'Customer reviews section background screenshot from Blox Fruits',
    maxDim: 1600,
  },
  {
    id: 'section-faq',
    group: 'sections',
    labelAr: 'خلفية قسم الأسئلة الشائعة',
    labelEn: 'FAQ Section Background',
    filename: 'bg-faq.png',
    aliases: ['bg faq', 'faq bg', 'section faq', 'faq background'],
    altAr: 'خلفية قسم الأسئلة الشائعة من لعبة Blox Fruits',
    altEn: 'FAQ section background screenshot from Blox Fruits',
    maxDim: 1600,
  },
];

const CORE_SERVICE_FILENAME_MAP: Record<string, { filename: string; aliases: string[] }> = {
  'srv-dark-blade-v3': {
    filename: 'dark-blade.png',
    aliases: ['dark blade', 'dark blade v3', 'darkblade', 'darkblade v3', 'srv dark blade v3'],
  },
  'srv-leviathan-heart': {
    filename: 'leviathan-heart.png',
    aliases: [
      'leviathan heart',
      'leviathan',
      'srv leviathan heart',
      'heart',
    ],
  },
  'srv-raids': {
    filename: 'raids.png',
    aliases: ['raids', 'raid', 'srv raids', 'fruit raids'],
  },
  'srv-race-human': {
    filename: 'human.png',
    aliases: ['human', 'human race', 'srv race human'],
  },
  'srv-race-shark': {
    filename: 'shark-race.png',
    aliases: ['shark race', 'race shark', 'srv race shark'],
  },
  'srv-race-angel': {
    filename: 'angel.png',
    aliases: ['angel', 'angel race', 'srv race angel'],
  },
  'srv-race-mink': {
    filename: 'mink.png',
    aliases: ['mink', 'mink race', 'srv race mink'],
  },
  'srv-race-ghoul': {
    filename: 'ghoul.png',
    aliases: ['ghoul', 'ghoul race', 'srv race ghoul'],
  },
  'srv-race-cyborg': {
    filename: 'cyborg.png',
    aliases: ['cyborg', 'cyborg race', 'srv race cyborg'],
  },
  'srv-race-draco': {
    filename: 'draco.png',
    aliases: ['draco', 'draco race', 'srv race draco'],
  },
  'srv-material-farming': {
    filename: 'farming.png',
    aliases: ['farming', 'material farming', 'materials', 'material', 'srv material farming'],
  },
  'srv-fs-dark-step': {
    filename: 'dark-step.png',
    aliases: ['dark step', 'darkstep', 'srv fs dark step'],
  },
  'srv-fs-electric': {
    filename: 'electric.png',
    aliases: ['electric', 'srv fs electric'],
  },
  'srv-fs-water-kung-fu': {
    filename: 'water-kung-fu.png',
    aliases: ['water kung fu', 'waterkungfu', 'srv fs water kung fu'],
  },
  'srv-fs-dragon-breath': {
    filename: 'dragon-breath.png',
    aliases: ['dragon breath', 'dragonbreath', 'srv fs dragon breath'],
  },
  'srv-fs-superhuman': {
    filename: 'superhuman.png',
    aliases: ['superhuman', 'srv fs superhuman'],
  },
  'srv-fs-death-step': {
    filename: 'death-step.png',
    aliases: ['death step', 'deathstep', 'srv fs death step'],
  },
  'srv-fs-sharkman-karate': {
    filename: 'sharkman-karate.png',
    aliases: ['sharkman karate', 'sharkmankarate', 'srv fs sharkman karate'],
  },
  'srv-fs-electric-claw': {
    filename: 'electric-claw.png',
    aliases: ['electric claw', 'electricclaw', 'srv fs electric claw'],
  },
  'srv-fs-dragon-talon': {
    filename: 'dragon-talon.png',
    aliases: ['dragon talon', 'dragontalon', 'srv fs dragon talon'],
  },
  'srv-fs-godhuman': {
    filename: 'godhuman.png',
    aliases: ['godhuman', 'god human', 'srv fs godhuman'],
  },
  'srv-fs-sanguine-art': {
    filename: 'sanguine-art.png',
    aliases: ['sanguine art', 'sanguineart', 'srv fs sanguine art'],
  },
  'srv-level-grinding': {
    filename: 'leveling.png',
    aliases: ['leveling', 'level grinding', 'level', 'grinding', 'srv level grinding'],
  },
  'srv-sea-ship-raid': {
    filename: 'ship-raid.png',
    aliases: ['ship raid', 'shipraid', 'srv sea ship raid'],
  },
  'srv-sea-beast': {
    filename: 'sea-beast.png',
    aliases: ['sea beast', 'seabeast', 'srv sea beast'],
  },
  'srv-sea-shark': {
    filename: 'shark.png',
    aliases: ['shark', 'srv sea shark'],
  },
  'srv-sea-rough-sea': {
    filename: 'rough-sea.png',
    aliases: ['rough sea', 'roughsea', 'srv sea rough sea'],
  },
  'srv-sea-piranha': {
    filename: 'piranha.png',
    aliases: ['piranha', 'srv sea piranha'],
  },
  'srv-sea-treasure-island': {
    filename: 'treasure-island.png',
    aliases: ['treasure island', 'treasureisland', 'srv sea treasure island'],
  },
  'srv-sea-terrorshark': {
    filename: 'terrorshark.png',
    aliases: ['terrorshark', 'terror shark', 'srv sea terrorshark'],
  },
  'srv-sea-rumbling-waters': {
    filename: 'rumbling-waters.png',
    aliases: ['rumbling waters', 'rumblingwaters', 'srv sea rumbling waters'],
  },
  'srv-sea-haunted-ship-raid': {
    filename: 'haunted-ship-raid.png',
    aliases: ['haunted ship raid', 'hauntedshipraid', 'srv sea haunted ship raid'],
  },
  'srv-sea-haunted-shipwreck': {
    filename: 'haunted-shipwreck.png',
    aliases: ['haunted shipwreck', 'hauntedshipwreck', 'srv sea haunted shipwreck'],
  },
  'srv-sea-kitsune-island': {
    filename: 'kitsune-island.png',
    aliases: ['kitsune island', 'kitsuneisland', 'srv sea kitsune island'],
  },
  'srv-sea-prehistoric-island': {
    filename: 'prehistoric-island.png',
    aliases: ['prehistoric island', 'prehistoricisland', 'srv sea prehistoric island'],
  },
  'srv-sea-frozen-dimension': {
    filename: 'frozen-dimension.png',
    aliases: ['frozen dimension', 'frozendimension', 'srv sea frozen dimension'],
  },
  'srv-sea-mirage-island': {
    filename: 'mirage-island.png',
    aliases: ['mirage island', 'mirageisland', 'srv sea mirage island'],
  },
  'srv-sea-dungeon-entrance': {
    filename: 'sea-dungeon-entrance.png',
    aliases: ['sea dungeon entrance', 'seadungeonentrance', 'sea dungeon', 'srv sea dungeon entrance'],
  },
};

export function buildServiceMediaSlots(items: CatalogItem[]): MediaSlot[] {
  return items.map((item) => {
    const mapped = CORE_SERVICE_FILENAME_MAP[item.id];
    const fallbackFilename = slugFilename(item.titleEn || item.id);
    const aliases = mapped
      ? mapped.aliases
      : [normalizeStem(item.titleEn), normalizeStem(item.id)].filter(Boolean);
    return {
      id: item.id,
      group: 'services',
      labelAr: item.titleAr,
      labelEn: item.titleEn,
      filename: mapped ? mapped.filename : fallbackFilename,
      aliases,
      altAr: `لقطة خدمة ${item.titleAr} من Blox Fruits`,
      altEn: `${item.titleEn} service screenshot from Blox Fruits`,
      maxDim: 1200,
    };
  });
}

export const FRUIT_MEDIA_SLOTS: readonly MediaSlot[] = PAYMENT_FRUITS.map((fruit) => {
  const typeAr =
    fruit.type === 'normal' ? 'فاكهة عادية' : fruit.type === 'mutated' ? 'فاكهة متحولة' : 'سكن';
  const typeEn =
    fruit.type === 'normal' ? 'Normal Fruit' : fruit.type === 'mutated' ? 'Mutated Fruit' : 'Skin';
  return {
    id: `fruit-${fruit.docId}`,
    group: 'fruits',
    labelAr: `${fruit.name} (${typeAr})`,
    labelEn: `${fruit.name} (${typeEn})`,
    filename: getFruitRecommendedFilename(fruit),
    aliases: [normalizeStem(fruit.name), normalizeStem(fruit.docId)],
    altAr: `صورة ${typeAr} ${fruit.name} للدفع بالتبادل في Blox Fruits`,
    altEn: `${fruit.name} ${typeEn} screenshot for trade payment in Blox Fruits`,
    maxDim: 800,
    fruitType: fruit.type,
  };
});

export function buildAllMediaSlots(items: CatalogItem[]): MediaSlot[] {
  return [
    HERO_MEDIA_SLOT,
    ...SECTION_BG_SLOTS,
    ...buildServiceMediaSlots(items),
    ...FRUIT_MEDIA_SLOTS,
  ];
}

const BY_ID_CACHE = new Map<string, MediaSlot>([
  [HERO_MEDIA_SLOT.id, HERO_MEDIA_SLOT],
  ...SECTION_BG_SLOTS.map((s): [string, MediaSlot] => [s.id, s]),
  ...FRUIT_MEDIA_SLOTS.map((s): [string, MediaSlot] => [s.id, s]),
]);

export function findStaticMediaSlot(slotId: string): MediaSlot | undefined {
  return BY_ID_CACHE.get(slotId);
}

/**
 * Auto-matches an uploaded screenshot filename (e.g. hero.png, bg-services.png,
 * dark-blade.png, race-v4.png, farming.png, fighting-styles.png, leveling.png,
 * dough.png, east-dragon.webp, dragon_eclipse.jpg) to its exact MediaSlot.
 */
export function matchFilenameToMediaSlot(
  filename: string,
  allSlots: MediaSlot[]
): MediaSlot | null {
  const norm = normalizeStem(filename);
  const comp = compactStem(filename);
  if (!norm) return null;

  // 1. Exact stem/alias match for hero, section backgrounds, and services
  const nonFruitSlots = allSlots.filter((s) => s.group !== 'fruits');
  for (const slot of nonFruitSlots) {
    const stems = [slot.filename, ...slot.aliases, slot.id];
    for (const candidate of stems) {
      const cNorm = normalizeStem(candidate);
      const cComp = compactStem(candidate);
      if (cNorm && (norm === cNorm || comp === cComp)) {
        return slot;
      }
    }
  }

  // 2. Match payment fruits and tradable skins (e.g., dough.png, kitsune.jpg, dragon-eclipse.webp)
  const matchedFruit = matchFilenameToPaymentFruit(filename);
  if (matchedFruit) {
    const targetId = `fruit-${matchedFruit.docId}`;
    return allSlots.find((s) => s.id === targetId) || null;
  }

  // 3. Secondary partial match for section/service keywords (longest wins)
  const partialMatches: { slot: MediaSlot; score: number }[] = [];
  for (const slot of nonFruitSlots) {
    for (const alias of slot.aliases) {
      const aNorm = normalizeStem(alias);
      if (aNorm.length >= 4 && norm.includes(aNorm)) {
        partialMatches.push({ slot, score: aNorm.length });
      }
    }
  }
  if (partialMatches.length > 0) {
    partialMatches.sort((a, b) => b.score - a.score);
    return partialMatches[0].slot;
  }

  return null;
}

export function resolveUploadedImage(
  slotId: string,
  uploadedImages?: Record<string, string>
): string | undefined {
  const raw = uploadedImages?.[slotId];
  return isSafeImageDataUrl(raw) ? raw : undefined;
}

export function getDefaultSlotImage(slotId: string): string | undefined {
  if (DEFAULT_SERVICE_IMAGES[slotId]) return DEFAULT_SERVICE_IMAGES[slotId];
  if (slotId.startsWith('fruit-')) {
    const docId = slotId.slice('fruit-'.length);
    return DEFAULT_FRUIT_IMAGES[docId];
  }
  return undefined;
}

export function resolveEffectiveSlotImage(
  slotId: string,
  uploadedImages?: Record<string, string>
): string | undefined {
  return resolveUploadedImage(slotId, uploadedImages) || getDefaultSlotImage(slotId);
}

export function resolveSlotAlt(
  slotId: string,
  lang: 'ar' | 'en',
  imageAltMap?: Record<string, ImageAltMeta>,
  fallback?: string
): string {
  const custom = imageAltMap?.[slotId];
  const customText = lang === 'ar' ? custom?.altAr?.trim() : custom?.altEn?.trim();
  if (customText) return customText;
  const staticSlot = findStaticMediaSlot(slotId);
  if (staticSlot) return lang === 'ar' ? staticSlot.altAr : staticSlot.altEn;
  return fallback || '';
}
