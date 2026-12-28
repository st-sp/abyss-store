export type CategoryId = 'services';

export type ServiceGroupId =
  | 'swords_weapons'
  | 'fighting_styles'
  | 'races'
  | 'grinding_raids'
  | 'sea_bosses';

export interface ServiceGroupMeta {
  id: ServiceGroupId;
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
}

export const SERVICE_GROUPS: readonly ServiceGroupMeta[] = [
  {
    id: 'swords_weapons',
    titleAr: 'السيوف والأسلحة',
    titleEn: 'Swords & Weapons',
    descAr: 'السيوف الأسطورية والبنادق والأسلحة النادرة في خدمة مستقلة لكل سلاح.',
    descEn: 'Legendary swords, guns, and rare weapons — each in its own standalone service.',
  },
  {
    id: 'fighting_styles',
    titleAr: 'أساليب القتال',
    titleEn: 'Fighting Styles',
    descAr: 'فتح وتلفيل أساليب القتال ورفع الماستري يدوياً.',
    descEn: 'Manual unlocking and mastery grinding for fighting styles.',
  },
  {
    id: 'races',
    titleAr: 'الأعراق',
    titleEn: 'Races',
    descAr: 'تطوير الأعراق وإنجاز الاختبارات والتحوّلات كل مرحلة على حدة.',
    descEn: 'Race upgrades, trials, and awakenings — each tier listed individually.',
  },
  {
    id: 'grinding_raids',
    titleAr: 'التطوير والتجميع',
    titleEn: 'Grinding & Raids',
    descAr: 'تلفيل المستوى، الرايدات، وتجميع الموارد النادرة.',
    descEn: 'Level grinding, raids, and rare material farming.',
  },
  {
    id: 'sea_bosses',
    titleAr: 'البحر والزعماء',
    titleEn: 'Sea & Bosses',
    descAr: 'أحداث البحر، صيد الليفايثن، وهزيمة الزعماء النادرين.',
    descEn: 'Sea events, Leviathan hunts, and rare boss encounters.',
  },
];

export type EmblemKey =
  | 'dark_blade'
  | 'leviathan_heart'
  | 'raids'
  | 'race_v4'
  | 'materials'
  | 'fighting_styles'
  | 'level_grinding';

export interface RaidFruitRule {
  /** Number of raid runs this payment tier applies to (1..50). */
  count: number;
  /** Minimum payment fruits required for this raid count (1..50). */
  minFruits: number;
  /** Safe fruit docIds accepted for this raid count. Empty = fallback to service acceptedFruitKeys. */
  acceptedFruitKeys: string[];
}

export const DEFAULT_RAID_TYPES: string[] = [
  'Flame',
  'Ice',
  'Quake',
  'Light',
  'Dark',
  'Spider',
  'Rumble',
  'Magma',
  'Buddha',
  'Sand',
  'Phoenix',
  'Dough',
];

export type RaceOptionId = 'get' | 'v2' | 'v3' | 'v4';

export interface RaceOptionConfig {
  id: RaceOptionId;
  enabled: boolean;
  labelAr: string;
  labelEn: string;
  requirementsAr: string[];
  requirementsEn: string[];
  deliveryAr: string;
  deliveryEn: string;
  requiredFruitCount: number;
  acceptedFruitKeys: string[];
  requiredFruitKeys: string[];
}

export interface CatalogItem {
  id: string;
  category: CategoryId;
  serviceGroup?: ServiceGroupId;
  titleAr: string;
  titleEn: string;
  shortAr: string;
  shortEn: string;
  detailsAr: string;
  detailsEn: string;
  requirementsAr: string[];
  requirementsEn: string[];
  deliveryAr: string;
  deliveryEn: string;
  emblem: EmblemKey;
  accentHex: string;
  defaultImage: string;
  requiresCredentials: boolean;
  /** Minimum number of tradable payment fruits required in the offer (default 1). */
  requiredFruitCount?: number;
  /** Owner-configured delivery method shown on service page, order wizard, and orders. */
  deliveryMethodAr?: string;
  deliveryMethodEn?: string;
  /** Optional required sea label displayed on sea event cards. */
  requiredSeaAr?: string;
  requiredSeaEn?: string;
  /** Owner-configured raid types (awakening fruits) for the Raids service. */
  raidTypes?: string[];
  /** Owner-configured accepted fruits and minimum count per raid count. */
  raidFruitRules?: RaidFruitRule[];
  /** Owner-configured per-tier options for Race services (Get Race, V2, V3, V4). */
  raceOptions?: RaceOptionConfig[];
  /** Safe fruit docIds (e.g. "normal-Kitsune") accepted as payment for this service. Empty = all tradable uploaded fruits. */
  acceptedFruitKeys: string[];
  /** Safe fruit docIds required in the offer for this service (subset highlighted to customer). */
  requiredFruitKeys: string[];
}

export const HERO_IMAGE = '';

export const DEFAULT_SERVICE_IMAGES: Record<string, string> = {
  'srv-dark-blade-v3': '/assets/aistudio/ca452c3c6850d4b3345c79479b3ba582_338288d2.webp',
};

export const CATALOG_ITEMS: CatalogItem[] = [
  {
    id: 'srv-dark-blade-v3',
    category: 'services',
    serviceGroup: 'swords_weapons',
    titleAr: 'Dark Blade V3',
    titleEn: 'Dark Blade V3',
    shortAr: 'إكمال مهمة السيف الداكن وتطويره إلى النسخة الثالثة V3.',
    shortEn: 'Full quest completion to unlock the Dark Blade V3 evolution.',
    detailsAr:
      'يشمل تنفيذ متطلبات المهمة بالكامل وتجهيز السيف للحصول على لون الهالة الأبيض الأسطوري (Slayer Skin) بأعلى درجات الحذر والتنظيم.',
    detailsEn:
      'Covers every requirement needed to complete the Dark Blade V3 trial and unlock the Slayer Skin.',
    requirementsAr: [
      'امتلاك Dark Blade V2 في الحساب',
      'الوصول إلى البحر الثاني (Sea 2) على الأقل',
      'إيقاف التحقق بخطوتين مؤقتاً أثناء التنفيذ أو التنسيق مع المنفّذ',
      'الدفع بعرض فواكه مقبول من المتجر (لا يبدأ التنفيذ قبل قبول العرض)',
    ],
    requirementsEn: [
      'Account must own Dark Blade V2',
      'Access to at least Sea 2',
      'Coordinate any 2FA prompt with your assigned executor',
      'Accepted fruit payment offer before execution starts',
    ],
    deliveryAr: '24 ساعة',
    deliveryEn: '24 hrs',
    emblem: 'dark_blade',
    accentHex: '#2563EB',
    defaultImage: '/assets/aistudio/ca452c3c6850d4b3345c79479b3ba582_338288d2.webp',
    requiresCredentials: true,
    requiredFruitCount: 1,
    deliveryMethodAr: 'تنفيذ يدوي داخل الحساب بعد قبول عرض الفواكه',
    deliveryMethodEn: 'Manual in-account execution after fruit offer acceptance',
    acceptedFruitKeys: [],
    requiredFruitKeys: [],
  },
  {
    id: 'srv-leviathan-heart',
    category: 'services',
    serviceGroup: 'sea_bosses',
    titleAr: 'قلب الليفايثن',
    titleEn: 'Leviathan Heart',
    shortAr: 'يسلّمنا الزبون حسابه، وننفذ صيد الليفايثن والحصول على قلبه بدلاً عنه.',
    shortEn: 'Share your account and we hunt the Leviathan to obtain the Leviathan Heart for you.',
    detailsAr:
      'يسلّمنا الزبون حسابه، وننفذ صيد الليفايثن والحصول على قلبه بدلاً عنه. إذا لم ننجح في الحصول على القلب نعيد المحاولة أو تُعاد فواكهه. بيانات الحساب مشفّرة، ويراها المالك والرتب المخوّلة فقط، وتُحذف تلقائياً عند انتهاء الطلب.',
    detailsEn:
      'Share your account and we hunt the Leviathan to obtain the Leviathan Heart on your behalf. If we do not succeed, we retry or return your fruits. Your account credentials are encrypted, visible only to the Owner and authorized roles, and automatically deleted when the order ends.',
    requirementsAr: [
      'أن يكون الحساب قد وصل إلى البحر الثالث (Sea 3)',
      'لا يدخل الزبون إلى حسابه أثناء التنفيذ',
      'إذا لم ننجح في الحصول على القلب: نعيد المحاولة، أو تُعاد فواكهه',
      'بيانات الحساب مشفّرة، ويراها المالك والرتب المخوّلة فقط، وتُحذف تلقائياً عند انتهاء الطلب',
    ],
    requirementsEn: [
      'Account must have reached the Third Sea (Sea 3)',
      'Do not log in to your account while the order is in progress',
      'If we do not obtain the heart: we retry, or your fruits are returned',
      'Credentials are encrypted, visible only to the Owner and authorized roles, and deleted automatically when the order ends',
    ],
    deliveryAr: '24–72 ساعة',
    deliveryEn: '24–72 hrs',
    emblem: 'leviathan_heart',
    accentHex: '#0EA5E9',
    defaultImage: '',
    requiresCredentials: true,
    requiredFruitCount: 1,
    requiredSeaAr: 'البحر الثالث (Sea 3)',
    requiredSeaEn: 'Sea 3',
    deliveryMethodAr: 'يسلّمنا الزبون حسابه وننفذ صيد الليفايثن بدلاً عنه (مشفّر ويُحذف عند الانتهاء)',
    deliveryMethodEn: 'In-account Leviathan hunt on your behalf (encrypted & deleted on completion)',
    acceptedFruitKeys: [],
    requiredFruitKeys: [],
  },
  {
    id: 'srv-raids',
    category: 'services',
    serviceGroup: 'grinding_raids',
    titleAr: 'الرايدات',
    titleEn: 'Raids',
    shortAr: 'ننجز لك الرايدات لجمع الـ Fragments وإيقاظ مهارات الفاكهة.',
    shortEn: 'We complete Raids for you to collect Fragments and awaken your fruit skills.',
    detailsAr:
      'ننجز لك الرايدات لجمع الـ Fragments وإيقاظ مهارات الفاكهة. يمكنك اختيار اللعب معنا بحسابك (اسم المستخدم فقط وموعد محدد بدون كلمة مرور) أو التنفيذ بدلاً عنك (بيانات مشفّرة يراها المالك والرتب المخوّلة فقط وتُحذف عند انتهاء الطلب).',
    detailsEn:
      'We complete Raids for you to collect Fragments and awaken your fruit skills. Choose to play with us on your account (username only & scheduled time, no password) or have us run it for you (encrypted credentials visible only to the Owner & authorized roles, deleted automatically on completion).',
    requirementsAr: [
      'الوصول إلى البحر الثاني (Sea 2) على الأقل للمشاركة في الرايدات',
      'اختيار نوع الرايد (فاكهة الإيقاظ) وعدد المرات المطلوب',
      'عند اللعب معنا: نطلب اسم المستخدم فقط وتحديد موعد مناسب دون كلمة مرور',
      'عند التنفيذ بدلاً عنك: بيانات الحساب مشفّرة، يراها المالك والرتب المخوّلة فقط، وتُحذف عند انتهاء الطلب',
    ],
    requirementsEn: [
      'Access to at least Sea 2 to join Raids',
      'Select the raid type (awakening fruit) and desired number of runs',
      'Play with us: username only and a scheduled time — no password needed',
      'Run on your behalf: credentials are encrypted, visible only to the Owner and authorized roles, and deleted on completion',
    ],
    deliveryAr: '1–12 ساعة',
    deliveryEn: '1–12 hrs',
    emblem: 'raids',
    accentHex: '#2563EB',
    defaultImage: '',
    requiresCredentials: true,
    requiredFruitCount: 1,
    deliveryMethodAr: 'اللعب معنا بموعد محدد (بدون كلمة مرور) أو التنفيذ بدلاً عنك (مشفّر ويُحذف عند الانتهاء)',
    deliveryMethodEn: 'Scheduled co-op run (no password) or in-account run (encrypted & deleted on completion)',
    raidTypes: [...DEFAULT_RAID_TYPES],
    raidFruitRules: [],
    acceptedFruitKeys: [],
    requiredFruitKeys: [],
  },
  {
    id: 'srv-race-human',
    category: 'services',
    serviceGroup: 'races',
    titleAr: 'Human',
    titleEn: 'Human',
    shortAr: 'الحصول على عرق Human أو تطويره إلى V2 أو V3 أو V4.',
    shortEn: 'Unlock the Human race or upgrade it through V2, V3, and V4.',
    detailsAr:
      'خدمة مستقلة لعرق Human تشمل خيارات الحصول على العرق، والتطوير إلى V2 و V3 و V4 كل خيار على حدة بمتطلباته ومدته وفواكه دفعه.',
    detailsEn:
      'Standalone service for the Human race with individual options for Get Race, V2, V3, and V4 — each with its own requirements, duration, and payment fruits.',
    requirementsAr: [
      'اختيار المرحلة المطلوبة: الحصول على العرق أو V2 أو V3 أو V4',
      'بيانات الحساب مشفّرة، ويراها المالك والرتب المخوّلة فقط، وتُحذف عند انتهاء الطلب',
    ],
    requirementsEn: [
      'Choose the desired option: Get Race, V2, V3, or V4',
      'Credentials are encrypted, visible only to the Owner & authorized roles, and deleted on completion',
    ],
    deliveryAr: '1–48 ساعة',
    deliveryEn: '1–48 hrs',
    emblem: 'race_v4',
    accentHex: '#0EA5E9',
    defaultImage: '',
    requiresCredentials: true,
    requiredFruitCount: 1,
    deliveryMethodAr: 'تنفيذ يدوي داخل الحساب بعد قبول عرض الفواكه',
    deliveryMethodEn: 'Manual in-account execution after fruit offer acceptance',
    acceptedFruitKeys: [],
    requiredFruitKeys: [],
    raceOptions: [
      {
        id: 'get',
        enabled: true,
        labelAr: 'الحصول على العرق',
        labelEn: 'Get Race',
        requirementsAr: [
          'الوصول إلى البحر الثاني (Sea 2) على الأقل',
          'توفر Fragments لتغيير العرق أو Race Reroll (التبديل عشوائي حتى يظهر Human)',
        ],
        requirementsEn: [
          'Access to at least Sea 2',
          'Fragments or Race Reroll available (rerolling is random until Human appears)',
        ],
        deliveryAr: '1–6 ساعات',
        deliveryEn: '1–6 hrs',
        requiredFruitCount: 1,
        acceptedFruitKeys: [],
        requiredFruitKeys: [],
      },
      {
        id: 'v2',
        enabled: true,
        labelAr: 'V2',
        labelEn: 'V2',
        requirementsAr: [
          'الوصول إلى البحر الثاني (Sea 2)',
          'امتلاك عرق Human وتوفر 500,000 Beli لمهمة الزهور (Alchemist)',
        ],
        requirementsEn: [
          'Access to Sea 2',
          'Own Human race and 500,000 Beli for the Flower Quest (Alchemist)',
        ],
        deliveryAr: '1–3 ساعات',
        deliveryEn: '1–3 hrs',
        requiredFruitCount: 1,
        acceptedFruitKeys: [],
        requiredFruitKeys: [],
      },
      {
        id: 'v3',
        enabled: true,
        labelAr: 'V3',
        labelEn: 'V3',
        requirementsAr: [
          'الوصول إلى البحر الثاني (Sea 2)',
          'تفعيل Human V2 وتوفر 2,000,000 Beli وهزيمة الزعماء Jeremy و Fajita و Diamond',
        ],
        requirementsEn: [
          'Access to Sea 2',
          'Human V2 unlocked, 2,000,000 Beli, and defeat Jeremy, Fajita & Diamond',
        ],
        deliveryAr: '2–6 ساعات',
        deliveryEn: '2–6 hrs',
        requiredFruitCount: 1,
        acceptedFruitKeys: [],
        requiredFruitKeys: [],
      },
      {
        id: 'v4',
        enabled: true,
        labelAr: 'V4',
        labelEn: 'V4',
        requirementsAr: [
          'الوصول إلى البحر الثالث (Sea 3)',
          'تفعيل Human V3 وامتلاك Mirror Fractal و Valkyrie Helm لاختبارات البدر',
        ],
        requirementsEn: [
          'Access to Sea 3',
          'Human V3 unlocked with Mirror Fractal & Valkyrie Helm for Full Moon trials',
        ],
        deliveryAr: '24–48 ساعة',
        deliveryEn: '24–48 hrs',
        requiredFruitCount: 1,
        acceptedFruitKeys: [],
        requiredFruitKeys: [],
      },
    ],
  },
  {
    id: 'srv-race-shark',
    category: 'services',
    serviceGroup: 'races',
    titleAr: 'Shark',
    titleEn: 'Shark',
    shortAr: 'الحصول على عرق Shark أو تطويره إلى V2 أو V3 أو V4.',
    shortEn: 'Unlock the Shark race or upgrade it through V2, V3, and V4.',
    detailsAr:
      'خدمة مستقلة لعرق Shark تشمل خيارات الحصول على العرق، والتطوير إلى V2 و V3 و V4 كل خيار على حدة بمتطلباته ومدته وفواكه دفعه.',
    detailsEn:
      'Standalone service for the Shark race with individual options for Get Race, V2, V3, and V4 — each with its own requirements, duration, and payment fruits.',
    requirementsAr: [
      'اختيار المرحلة المطلوبة: الحصول على العرق أو V2 أو V3 أو V4',
      'بيانات الحساب مشفّرة، ويراها المالك والرتب المخوّلة فقط، وتُحذف عند انتهاء الطلب',
    ],
    requirementsEn: [
      'Choose the desired option: Get Race, V2, V3, or V4',
      'Credentials are encrypted, visible only to the Owner & authorized roles, and deleted on completion',
    ],
    deliveryAr: '1–48 ساعة',
    deliveryEn: '1–48 hrs',
    emblem: 'race_v4',
    accentHex: '#0EA5E9',
    defaultImage: '',
    requiresCredentials: true,
    requiredFruitCount: 1,
    deliveryMethodAr: 'تنفيذ يدوي داخل الحساب بعد قبول عرض الفواكه',
    deliveryMethodEn: 'Manual in-account execution after fruit offer acceptance',
    acceptedFruitKeys: [],
    requiredFruitKeys: [],
    raceOptions: [
      {
        id: 'get',
        enabled: true,
        labelAr: 'الحصول على العرق',
        labelEn: 'Get Race',
        requirementsAr: [
          'الوصول إلى البحر الثاني (Sea 2) على الأقل',
          'توفر Fragments لتغيير العرق أو Race Reroll (التبديل عشوائي حتى يظهر Shark)',
        ],
        requirementsEn: [
          'Access to at least Sea 2',
          'Fragments or Race Reroll available (rerolling is random until Shark appears)',
        ],
        deliveryAr: '1–6 ساعات',
        deliveryEn: '1–6 hrs',
        requiredFruitCount: 1,
        acceptedFruitKeys: [],
        requiredFruitKeys: [],
      },
      {
        id: 'v2',
        enabled: true,
        labelAr: 'V2',
        labelEn: 'V2',
        requirementsAr: [
          'الوصول إلى البحر الثاني (Sea 2)',
          'امتلاك عرق Shark وتوفر 500,000 Beli لمهمة الزهور (Alchemist)',
        ],
        requirementsEn: [
          'Access to Sea 2',
          'Own Shark race and 500,000 Beli for the Flower Quest (Alchemist)',
        ],
        deliveryAr: '1–3 ساعات',
        deliveryEn: '1–3 hrs',
        requiredFruitCount: 1,
        acceptedFruitKeys: [],
        requiredFruitKeys: [],
      },
      {
        id: 'v3',
        enabled: true,
        labelAr: 'V3',
        labelEn: 'V3',
        requirementsAr: [
          'الوصول إلى البحر الثاني (Sea 2)',
          'تفعيل Shark V2 وتوفر 2,000,000 Beli وهزيمة Sea Beast واحد',
        ],
        requirementsEn: [
          'Access to Sea 2',
          'Shark V2 unlocked, 2,000,000 Beli, and defeat one Sea Beast',
        ],
        deliveryAr: '2–6 ساعات',
        deliveryEn: '2–6 hrs',
        requiredFruitCount: 1,
        acceptedFruitKeys: [],
        requiredFruitKeys: [],
      },
      {
        id: 'v4',
        enabled: true,
        labelAr: 'V4',
        labelEn: 'V4',
        requirementsAr: [
          'الوصول إلى البحر الثالث (Sea 3)',
          'تفعيل Shark V3 وامتلاك Mirror Fractal و Valkyrie Helm لاختبارات البدر',
        ],
        requirementsEn: [
          'Access to Sea 3',
          'Shark V3 unlocked with Mirror Fractal & Valkyrie Helm for Full Moon trials',
        ],
        deliveryAr: '24–48 ساعة',
        deliveryEn: '24–48 hrs',
        requiredFruitCount: 1,
        acceptedFruitKeys: [],
        requiredFruitKeys: [],
      },
    ],
  },
  {
    id: 'srv-race-angel',
    category: 'services',
    serviceGroup: 'races',
    titleAr: 'Angel',
    titleEn: 'Angel',
    shortAr: 'الحصول على عرق Angel أو تطويره إلى V2 أو V3 أو V4.',
    shortEn: 'Unlock the Angel race or upgrade it through V2, V3, and V4.',
    detailsAr:
      'خدمة مستقلة لعرق Angel تشمل خيارات الحصول على العرق، والتطوير إلى V2 و V3 و V4 كل خيار على حدة بمتطلباته ومدته وفواكه دفعه.',
    detailsEn:
      'Standalone service for the Angel race with individual options for Get Race, V2, V3, and V4 — each with its own requirements, duration, and payment fruits.',
    requirementsAr: [
      'اختيار المرحلة المطلوبة: الحصول على العرق أو V2 أو V3 أو V4',
      'بيانات الحساب مشفّرة، ويراها المالك والرتب المخوّلة فقط، وتُحذف عند انتهاء الطلب',
    ],
    requirementsEn: [
      'Choose the desired option: Get Race, V2, V3, or V4',
      'Credentials are encrypted, visible only to the Owner & authorized roles, and deleted on completion',
    ],
    deliveryAr: '1–48 ساعة',
    deliveryEn: '1–48 hrs',
    emblem: 'race_v4',
    accentHex: '#0EA5E9',
    defaultImage: '',
    requiresCredentials: true,
    requiredFruitCount: 1,
    deliveryMethodAr: 'تنفيذ يدوي داخل الحساب بعد قبول عرض الفواكه',
    deliveryMethodEn: 'Manual in-account execution after fruit offer acceptance',
    acceptedFruitKeys: [],
    requiredFruitKeys: [],
    raceOptions: [
      {
        id: 'get',
        enabled: true,
        labelAr: 'الحصول على العرق',
        labelEn: 'Get Race',
        requirementsAr: [
          'الوصول إلى البحر الثاني (Sea 2) على الأقل',
          'توفر Fragments لتغيير العرق أو Race Reroll (التبديل عشوائي حتى يظهر Angel)',
        ],
        requirementsEn: [
          'Access to at least Sea 2',
          'Fragments or Race Reroll available (rerolling is random until Angel appears)',
        ],
        deliveryAr: '1–6 ساعات',
        deliveryEn: '1–6 hrs',
        requiredFruitCount: 1,
        acceptedFruitKeys: [],
        requiredFruitKeys: [],
      },
      {
        id: 'v2',
        enabled: true,
        labelAr: 'V2',
        labelEn: 'V2',
        requirementsAr: [
          'الوصول إلى البحر الثاني (Sea 2)',
          'امتلاك عرق Angel وتوفر 500,000 Beli لمهمة الزهور (Alchemist)',
        ],
        requirementsEn: [
          'Access to Sea 2',
          'Own Angel race and 500,000 Beli for the Flower Quest (Alchemist)',
        ],
        deliveryAr: '1–3 ساعات',
        deliveryEn: '1–3 hrs',
        requiredFruitCount: 1,
        acceptedFruitKeys: [],
        requiredFruitKeys: [],
      },
      {
        id: 'v3',
        enabled: true,
        labelAr: 'V3',
        labelEn: 'V3',
        requirementsAr: [
          'الوصول إلى البحر الثاني (Sea 2)',
          'تفعيل Angel V2 وتوفر 2,000,000 Beli وهزيمة لاعب آخر بعرق Angel',
        ],
        requirementsEn: [
          'Access to Sea 2',
          'Angel V2 unlocked, 2,000,000 Beli, and defeat another Angel player',
        ],
        deliveryAr: '2–6 ساعات',
        deliveryEn: '2–6 hrs',
        requiredFruitCount: 1,
        acceptedFruitKeys: [],
        requiredFruitKeys: [],
      },
      {
        id: 'v4',
        enabled: true,
        labelAr: 'V4',
        labelEn: 'V4',
        requirementsAr: [
          'الوصول إلى البحر الثالث (Sea 3)',
          'تفعيل Angel V3 وامتلاك Mirror Fractal و Valkyrie Helm لاختبارات البدر',
        ],
        requirementsEn: [
          'Access to Sea 3',
          'Angel V3 unlocked with Mirror Fractal & Valkyrie Helm for Full Moon trials',
        ],
        deliveryAr: '24–48 ساعة',
        deliveryEn: '24–48 hrs',
        requiredFruitCount: 1,
        acceptedFruitKeys: [],
        requiredFruitKeys: [],
      },
    ],
  },
  {
    id: 'srv-race-mink',
    category: 'services',
    serviceGroup: 'races',
    titleAr: 'Mink',
    titleEn: 'Mink',
    shortAr: 'الحصول على عرق Mink أو تطويره إلى V2 أو V3 أو V4.',
    shortEn: 'Unlock the Mink race or upgrade it through V2, V3, and V4.',
    detailsAr:
      'خدمة مستقلة لعرق Mink تشمل خيارات الحصول على العرق، والتطوير إلى V2 و V3 و V4 كل خيار على حدة بمتطلباته ومدته وفواكه دفعه.',
    detailsEn:
      'Standalone service for the Mink race with individual options for Get Race, V2, V3, and V4 — each with its own requirements, duration, and payment fruits.',
    requirementsAr: [
      'اختيار المرحلة المطلوبة: الحصول على العرق أو V2 أو V3 أو V4',
      'بيانات الحساب مشفّرة، ويراها المالك والرتب المخوّلة فقط، وتُحذف عند انتهاء الطلب',
    ],
    requirementsEn: [
      'Choose the desired option: Get Race, V2, V3, or V4',
      'Credentials are encrypted, visible only to the Owner & authorized roles, and deleted on completion',
    ],
    deliveryAr: '1–48 ساعة',
    deliveryEn: '1–48 hrs',
    emblem: 'race_v4',
    accentHex: '#0EA5E9',
    defaultImage: '',
    requiresCredentials: true,
    requiredFruitCount: 1,
    deliveryMethodAr: 'تنفيذ يدوي داخل الحساب بعد قبول عرض الفواكه',
    deliveryMethodEn: 'Manual in-account execution after fruit offer acceptance',
    acceptedFruitKeys: [],
    requiredFruitKeys: [],
    raceOptions: [
      {
        id: 'get',
        enabled: true,
        labelAr: 'الحصول على العرق',
        labelEn: 'Get Race',
        requirementsAr: [
          'الوصول إلى البحر الثاني (Sea 2) على الأقل',
          'توفر Fragments لتغيير العرق أو Race Reroll (التبديل عشوائي حتى يظهر Mink)',
        ],
        requirementsEn: [
          'Access to at least Sea 2',
          'Fragments or Race Reroll available (rerolling is random until Mink appears)',
        ],
        deliveryAr: '1–6 ساعات',
        deliveryEn: '1–6 hrs',
        requiredFruitCount: 1,
        acceptedFruitKeys: [],
        requiredFruitKeys: [],
      },
      {
        id: 'v2',
        enabled: true,
        labelAr: 'V2',
        labelEn: 'V2',
        requirementsAr: [
          'الوصول إلى البحر الثاني (Sea 2)',
          'امتلاك عرق Mink وتوفر 500,000 Beli لمهمة الزهور (Alchemist)',
        ],
        requirementsEn: [
          'Access to Sea 2',
          'Own Mink race and 500,000 Beli for the Flower Quest (Alchemist)',
        ],
        deliveryAr: '1–3 ساعات',
        deliveryEn: '1–3 hrs',
        requiredFruitCount: 1,
        acceptedFruitKeys: [],
        requiredFruitKeys: [],
      },
      {
        id: 'v3',
        enabled: true,
        labelAr: 'V3',
        labelEn: 'V3',
        requirementsAr: [
          'الوصول إلى البحر الثاني (Sea 2)',
          'تفعيل Mink V2 وتوفر 2,000,000 Beli وجمع 30 صندوقاً (Chests)',
        ],
        requirementsEn: [
          'Access to Sea 2',
          'Mink V2 unlocked, 2,000,000 Beli, and collect 30 chests',
        ],
        deliveryAr: '1–4 ساعات',
        deliveryEn: '1–4 hrs',
        requiredFruitCount: 1,
        acceptedFruitKeys: [],
        requiredFruitKeys: [],
      },
      {
        id: 'v4',
        enabled: true,
        labelAr: 'V4',
        labelEn: 'V4',
        requirementsAr: [
          'الوصول إلى البحر الثالث (Sea 3)',
          'تفعيل Mink V3 وامتلاك Mirror Fractal و Valkyrie Helm لاختبارات البدر',
        ],
        requirementsEn: [
          'Access to Sea 3',
          'Mink V3 unlocked with Mirror Fractal & Valkyrie Helm for Full Moon trials',
        ],
        deliveryAr: '24–48 ساعة',
        deliveryEn: '24–48 hrs',
        requiredFruitCount: 1,
        acceptedFruitKeys: [],
        requiredFruitKeys: [],
      },
    ],
  },
  {
    id: 'srv-race-ghoul',
    category: 'services',
    serviceGroup: 'races',
    titleAr: 'Ghoul',
    titleEn: 'Ghoul',
    shortAr: 'الحصول على عرق Ghoul أو تطويره إلى V2 أو V3 أو V4.',
    shortEn: 'Unlock the Ghoul race or upgrade it through V2, V3, and V4.',
    detailsAr:
      'خدمة مستقلة لعرق Ghoul تشمل خيارات الحصول على العرق (Ectoplasm و Hellfire Torch)، والتطوير إلى V2 و V3 و V4 كل خيار على حدة.',
    detailsEn:
      'Standalone service for the Ghoul race with individual options for Get Race (Ectoplasm & Hellfire Torch), V2, V3, and V4.',
    requirementsAr: [
      'اختيار المرحلة المطلوبة: الحصول على العرق أو V2 أو V3 أو V4',
      'بيانات الحساب مشفّرة، ويراها المالك والرتب المخوّلة فقط، وتُحذف عند انتهاء الطلب',
    ],
    requirementsEn: [
      'Choose the desired option: Get Race, V2, V3, or V4',
      'Credentials are encrypted, visible only to the Owner & authorized roles, and deleted on completion',
    ],
    deliveryAr: '2–48 ساعة',
    deliveryEn: '2–48 hrs',
    emblem: 'race_v4',
    accentHex: '#0EA5E9',
    defaultImage: '',
    requiresCredentials: true,
    requiredFruitCount: 1,
    deliveryMethodAr: 'تنفيذ يدوي داخل الحساب بعد قبول عرض الفواكه',
    deliveryMethodEn: 'Manual in-account execution after fruit offer acceptance',
    acceptedFruitKeys: [],
    requiredFruitKeys: [],
    raceOptions: [
      {
        id: 'get',
        enabled: true,
        labelAr: 'الحصول على العرق',
        labelEn: 'Get Race',
        requirementsAr: [
          'الوصول إلى البحر الثاني (Sea 2)',
          'جمع 100 Ectoplasm والحصول على Hellfire Torch من Cursed Captain (ننفذها لك)',
        ],
        requirementsEn: [
          'Access to Sea 2',
          '100 Ectoplasm & Hellfire Torch from Cursed Captain (farmed during service)',
        ],
        deliveryAr: '4–12 ساعة',
        deliveryEn: '4–12 hrs',
        requiredFruitCount: 1,
        acceptedFruitKeys: [],
        requiredFruitKeys: [],
      },
      {
        id: 'v2',
        enabled: true,
        labelAr: 'V2',
        labelEn: 'V2',
        requirementsAr: [
          'الوصول إلى البحر الثاني (Sea 2)',
          'امتلاك عرق Ghoul وتوفر 500,000 Beli لمهمة الزهور (Alchemist)',
        ],
        requirementsEn: [
          'Access to Sea 2',
          'Own Ghoul race and 500,000 Beli for the Flower Quest (Alchemist)',
        ],
        deliveryAr: '1–3 ساعات',
        deliveryEn: '1–3 hrs',
        requiredFruitCount: 1,
        acceptedFruitKeys: [],
        requiredFruitKeys: [],
      },
      {
        id: 'v3',
        enabled: true,
        labelAr: 'V3',
        labelEn: 'V3',
        requirementsAr: [
          'الوصول إلى البحر الثاني (Sea 2)',
          'تفعيل Ghoul V2 وتوفر 2,000,000 Beli وهزيمة 5 لاعبين',
        ],
        requirementsEn: [
          'Access to Sea 2',
          'Ghoul V2 unlocked, 2,000,000 Beli, and defeat 5 players',
        ],
        deliveryAr: '2–6 ساعات',
        deliveryEn: '2–6 hrs',
        requiredFruitCount: 1,
        acceptedFruitKeys: [],
        requiredFruitKeys: [],
      },
      {
        id: 'v4',
        enabled: true,
        labelAr: 'V4',
        labelEn: 'V4',
        requirementsAr: [
          'الوصول إلى البحر الثالث (Sea 3)',
          'تفعيل Ghoul V3 وامتلاك Mirror Fractal و Valkyrie Helm لاختبارات البدر',
        ],
        requirementsEn: [
          'Access to Sea 3',
          'Ghoul V3 unlocked with Mirror Fractal & Valkyrie Helm for Full Moon trials',
        ],
        deliveryAr: '24–48 ساعة',
        deliveryEn: '24–48 hrs',
        requiredFruitCount: 1,
        acceptedFruitKeys: [],
        requiredFruitKeys: [],
      },
    ],
  },
  {
    id: 'srv-race-cyborg',
    category: 'services',
    serviceGroup: 'races',
    titleAr: 'Cyborg',
    titleEn: 'Cyborg',
    shortAr: 'الحصول على عرق Cyborg أو تطويره إلى V2 أو V3 أو V4.',
    shortEn: 'Unlock the Cyborg race or upgrade it through V2, V3, and V4.',
    detailsAr:
      'خدمة مستقلة لعرق Cyborg تشمل خيارات الحصول على العرق (Law Raid و Core Brain)، والتطوير إلى V2 و V3 و V4 كل خيار على حدة.',
    detailsEn:
      'Standalone service for the Cyborg race with individual options for Get Race (Law Raid & Core Brain), V2, V3, and V4.',
    requirementsAr: [
      'اختيار المرحلة المطلوبة: الحصول على العرق أو V2 أو V3 أو V4',
      'بيانات الحساب مشفّرة، ويراها المالك والرتب المخوّلة فقط، وتُحذف عند انتهاء الطلب',
    ],
    requirementsEn: [
      'Choose the desired option: Get Race, V2, V3, or V4',
      'Credentials are encrypted, visible only to the Owner & authorized roles, and deleted on completion',
    ],
    deliveryAr: '4–48 ساعة',
    deliveryEn: '4–48 hrs',
    emblem: 'race_v4',
    accentHex: '#0EA5E9',
    defaultImage: '',
    requiresCredentials: true,
    requiredFruitCount: 1,
    deliveryMethodAr: 'تنفيذ يدوي داخل الحساب بعد قبول عرض الفواكه',
    deliveryMethodEn: 'Manual in-account execution after fruit offer acceptance',
    acceptedFruitKeys: [],
    requiredFruitKeys: [],
    raceOptions: [
      {
        id: 'get',
        enabled: true,
        labelAr: 'الحصول على العرق',
        labelEn: 'Get Race',
        requirementsAr: [
          'الوصول إلى البحر الثاني (Sea 2)',
          'توفر 2,500 Fragments وإنجاز مهمة Fist of Darkness و Core Brain (Order Raid)',
        ],
        requirementsEn: [
          'Access to Sea 2',
          '2,500 Fragments plus Fist of Darkness & Core Brain (Order Raid)',
        ],
        deliveryAr: '6–24 ساعة',
        deliveryEn: '6–24 hrs',
        requiredFruitCount: 1,
        acceptedFruitKeys: [],
        requiredFruitKeys: [],
      },
      {
        id: 'v2',
        enabled: true,
        labelAr: 'V2',
        labelEn: 'V2',
        requirementsAr: [
          'الوصول إلى البحر الثاني (Sea 2)',
          'امتلاك عرق Cyborg وتوفر 500,000 Beli لمهمة الزهور (Alchemist)',
        ],
        requirementsEn: [
          'Access to Sea 2',
          'Own Cyborg race and 500,000 Beli for the Flower Quest (Alchemist)',
        ],
        deliveryAr: '1–3 ساعات',
        deliveryEn: '1–3 hrs',
        requiredFruitCount: 1,
        acceptedFruitKeys: [],
        requiredFruitKeys: [],
      },
      {
        id: 'v3',
        enabled: true,
        labelAr: 'V3',
        labelEn: 'V3',
        requirementsAr: [
          'الوصول إلى البحر الثاني (Sea 2)',
          'تفعيل Cyborg V2 وتوفر 2,000,000 Beli وفاكهة فعلية لتسليمها إلى Arowe',
        ],
        requirementsEn: [
          'Access to Sea 2',
          'Cyborg V2 unlocked, 2,000,000 Beli, and a physical fruit to give Arowe',
        ],
        deliveryAr: '1–4 ساعات',
        deliveryEn: '1–4 hrs',
        requiredFruitCount: 1,
        acceptedFruitKeys: [],
        requiredFruitKeys: [],
      },
      {
        id: 'v4',
        enabled: true,
        labelAr: 'V4',
        labelEn: 'V4',
        requirementsAr: [
          'الوصول إلى البحر الثالث (Sea 3)',
          'تفعيل Cyborg V3 وامتلاك Mirror Fractal و Valkyrie Helm لاختبارات البدر',
        ],
        requirementsEn: [
          'Access to Sea 3',
          'Cyborg V3 unlocked with Mirror Fractal & Valkyrie Helm for Full Moon trials',
        ],
        deliveryAr: '24–48 ساعة',
        deliveryEn: '24–48 hrs',
        requiredFruitCount: 1,
        acceptedFruitKeys: [],
        requiredFruitKeys: [],
      },
    ],
  },
  {
    id: 'srv-race-draco',
    category: 'services',
    serviceGroup: 'races',
    titleAr: 'Draco',
    titleEn: 'Draco',
    shortAr: 'الحصول على عرق Draco أو تطويره إلى V2 أو V3 أو V4.',
    shortEn: 'Unlock the Draco race or upgrade it through V2, V3, and V4.',
    detailsAr:
      'خدمة مستقلة لعرق Draco تشمل خيارات الحصول على العرق، والتطوير إلى V2 و V3 و V4 كل خيار على حدة بمتطلباته ومدته وفواكه دفعه.',
    detailsEn:
      'Standalone service for the Draco race with individual options for Get Race, V2, V3, and V4 — each with its own requirements, duration, and payment fruits.',
    requirementsAr: [
      'الوصول إلى البحر الثالث (Sea 3)',
      'بيانات الحساب مشفّرة، ويراها المالك والرتب المخوّلة فقط، وتُحذف عند انتهاء الطلب',
    ],
    requirementsEn: [
      'Access to Sea 3',
      'Credentials are encrypted, visible only to the Owner & authorized roles, and deleted on completion',
    ],
    deliveryAr: '6–48 ساعة',
    deliveryEn: '6–48 hrs',
    emblem: 'race_v4',
    accentHex: '#0EA5E9',
    defaultImage: '',
    requiresCredentials: true,
    requiredFruitCount: 1,
    deliveryMethodAr: 'تنفيذ يدوي داخل الحساب بعد قبول عرض الفواكه',
    deliveryMethodEn: 'Manual in-account execution after fruit offer acceptance',
    acceptedFruitKeys: [],
    requiredFruitKeys: [],
    raceOptions: [
      {
        id: 'get',
        enabled: true,
        labelAr: 'الحصول على العرق',
        labelEn: 'Get Race',
        requirementsAr: [
          'الوصول إلى البحر الثالث (Sea 3)',
          'إكمال متطلبات Dojo Trainer / Wizard Quest وجمع Dragon Eggs المطلوبة',
        ],
        requirementsEn: [
          'Access to Sea 3',
          'Complete Dojo Trainer / Wizard Quest requirements and gather needed Dragon Eggs',
        ],
        deliveryAr: '6–24 ساعة',
        deliveryEn: '6–24 hrs',
        requiredFruitCount: 1,
        acceptedFruitKeys: [],
        requiredFruitKeys: [],
      },
      {
        id: 'v2',
        enabled: true,
        labelAr: 'V2',
        labelEn: 'V2',
        requirementsAr: [
          'الوصول إلى البحر الثالث (Sea 3)',
          'امتلاك عرق Draco وإكمال مهمة الترقية إلى V2 وتوفر الـ Beli المطلوب',
        ],
        requirementsEn: [
          'Access to Sea 3',
          'Own Draco race, complete the V2 upgrade quest, and have required Beli',
        ],
        deliveryAr: '2–8 ساعات',
        deliveryEn: '2–8 hrs',
        requiredFruitCount: 1,
        acceptedFruitKeys: [],
        requiredFruitKeys: [],
      },
      {
        id: 'v3',
        enabled: true,
        labelAr: 'V3',
        labelEn: 'V3',
        requirementsAr: [
          'الوصول إلى البحر الثالث (Sea 3)',
          'تفعيل Draco V2 وهزيمة Terrorshark وإكمال مهمة التطوير إلى V3',
        ],
        requirementsEn: [
          'Access to Sea 3',
          'Draco V2 unlocked, defeat a Terrorshark, and finish the V3 upgrade quest',
        ],
        deliveryAr: '4–12 ساعة',
        deliveryEn: '4–12 hrs',
        requiredFruitCount: 1,
        acceptedFruitKeys: [],
        requiredFruitKeys: [],
      },
      {
        id: 'v4',
        enabled: true,
        labelAr: 'V4',
        labelEn: 'V4',
        requirementsAr: [
          'الوصول إلى البحر الثالث (Sea 3)',
          'تفعيل Draco V3 وإنجاز اختبارات جزيرة ما قبل التاريخ (Prehistoric Island / Trials)',
        ],
        requirementsEn: [
          'Access to Sea 3',
          'Draco V3 unlocked and complete Prehistoric Island / Draco trials',
        ],
        deliveryAr: '24–72 ساعة',
        deliveryEn: '24–72 hrs',
        requiredFruitCount: 1,
        acceptedFruitKeys: [],
        requiredFruitKeys: [],
      },
    ],
  },
  {
    id: 'srv-material-farming',
    category: 'services',
    serviceGroup: 'grinding_raids',
    titleAr: 'تجميع الموارد',
    titleEn: 'Material Farming',
    shortAr: 'تجميع الموارد النادرة مثل Leviathan Scales و Bones و Ectoplasm.',
    shortEn: 'Targeted farming for Leviathan Scales, Bones, Ectoplasm, and more.',
    detailsAr:
      'تجميع مخصص للمواد المطلوبة للسيوف، الأساليب، أو الصناعات داخل Sea 2 و Sea 3 مع إرسال تحديثات منتظمة عبر محادثة الطلب.',
    detailsEn:
      'Dedicated manual farming for crafting materials across Sea 2 and Sea 3 with live updates inside order chat.',
    requirementsAr: [
      'تحديد نوع المورد والكمية المطلوبة بدقة في ملاحظات الطلب',
      'فتح البحر المناسب للمورد المطلوب',
      'عدم الدخول للحساب أثناء فترة التنفيذ لتجنب فصل الجلسة',
    ],
    requirementsEn: [
      'Specify exact material type and target amount in order notes',
      'Unlock the corresponding sea for the requested material',
      'Avoid logging in during active farming to prevent session kicks',
    ],
    deliveryAr: '6–24 ساعة',
    deliveryEn: '6–24 hrs',
    emblem: 'materials',
    accentHex: '#1D4ED8',
    defaultImage: '',
    requiresCredentials: true,
    requiredFruitCount: 1,
    deliveryMethodAr: 'تجميع يدوي داخل الحساب مع متابعة مباشرة في محادثة الطلب',
    deliveryMethodEn: 'Manual farming in-account with updates via order chat',
    acceptedFruitKeys: [],
    requiredFruitKeys: [],
  },
  {
    id: 'srv-fs-dark-step',
    category: 'services',
    serviceGroup: 'fighting_styles',
    titleAr: 'Dark Step',
    titleEn: 'Dark Step',
    shortAr: 'فتح أسلوب القتال Dark Step أو رفع الـ Mastery الخاص به يدوياً.',
    shortEn: 'Unlock the Dark Step fighting style or level up its Mastery manually.',
    detailsAr:
      'خدمة مستقلة لأسلوب Dark Step: يمكنك اختيار الحصول على الأسلوب أو رفع الـ Mastery الخاص به حسب طلبك.',
    detailsEn:
      'Standalone service for Dark Step: choose to unlock the fighting style or level up its Mastery.',
    requirementsAr: [
      'الوصول إلى البحر الأول (Sea 1) على الأقل',
      'توفر 150,000 Beli (عند اختيار الحصول على الأسلوب)',
      'تحديد الخيار المطلوب (الحصول على الأسلوب أو رفع الـ Mastery) والهدف في الملاحظات',
    ],
    requirementsEn: [
      'Access to at least Sea 1',
      '150,000 Beli ready (when unlocking the style)',
      'Note whether you want unlock or target Mastery level',
    ],
    deliveryAr: '4–12 ساعة',
    deliveryEn: '4–12 hrs',
    emblem: 'fighting_styles',
    accentHex: '#3B82F6',
    defaultImage: '',
    requiresCredentials: true,
    requiredFruitCount: 1,
    deliveryMethodAr: 'تنفيذ يدوي داخل الحساب بعد قبول عرض الفواكه',
    deliveryMethodEn: 'Manual in-account execution after fruit offer acceptance',
    acceptedFruitKeys: [],
    requiredFruitKeys: [],
  },
  {
    id: 'srv-fs-electric',
    category: 'services',
    serviceGroup: 'fighting_styles',
    titleAr: 'Electric',
    titleEn: 'Electric',
    shortAr: 'فتح أسلوب القتال Electric أو رفع الـ Mastery الخاص به يدوياً.',
    shortEn: 'Unlock the Electric fighting style or level up its Mastery manually.',
    detailsAr:
      'خدمة مستقلة لأسلوب Electric: يمكنك اختيار الحصول على الأسلوب أو رفع الـ Mastery الخاص به حسب طلبك.',
    detailsEn:
      'Standalone service for Electric: choose to unlock the fighting style or level up its Mastery.',
    requirementsAr: [
      'الوصول إلى البحر الأول (Sea 1) على الأقل',
      'توفر 500,000 Beli (عند اختيار الحصول على الأسلوب)',
      'تحديد الخيار المطلوب (الحصول على الأسلوب أو رفع الـ Mastery) والهدف في الملاحظات',
    ],
    requirementsEn: [
      'Access to at least Sea 1',
      '500,000 Beli ready (when unlocking the style)',
      'Note whether you want unlock or target Mastery level',
    ],
    deliveryAr: '4–12 ساعة',
    deliveryEn: '4–12 hrs',
    emblem: 'fighting_styles',
    accentHex: '#3B82F6',
    defaultImage: '',
    requiresCredentials: true,
    requiredFruitCount: 1,
    deliveryMethodAr: 'تنفيذ يدوي داخل الحساب بعد قبول عرض الفواكه',
    deliveryMethodEn: 'Manual in-account execution after fruit offer acceptance',
    acceptedFruitKeys: [],
    requiredFruitKeys: [],
  },
  {
    id: 'srv-fs-water-kung-fu',
    category: 'services',
    serviceGroup: 'fighting_styles',
    titleAr: 'Water Kung Fu',
    titleEn: 'Water Kung Fu',
    shortAr: 'فتح أسلوب القتال Water Kung Fu أو رفع الـ Mastery الخاص به يدوياً.',
    shortEn: 'Unlock the Water Kung Fu fighting style or level up its Mastery manually.',
    detailsAr:
      'خدمة مستقلة لأسلوب Water Kung Fu: يمكنك اختيار الحصول على الأسلوب أو رفع الـ Mastery الخاص به حسب طلبك.',
    detailsEn:
      'Standalone service for Water Kung Fu: choose to unlock the fighting style or level up its Mastery.',
    requirementsAr: [
      'الوصول إلى البحر الأول (Sea 1) على الأقل',
      'توفر 750,000 Beli (عند اختيار الحصول على الأسلوب)',
      'تحديد الخيار المطلوب (الحصول على الأسلوب أو رفع الـ Mastery) والهدف في الملاحظات',
    ],
    requirementsEn: [
      'Access to at least Sea 1',
      '750,000 Beli ready (when unlocking the style)',
      'Note whether you want unlock or target Mastery level',
    ],
    deliveryAr: '4–12 ساعة',
    deliveryEn: '4–12 hrs',
    emblem: 'fighting_styles',
    accentHex: '#3B82F6',
    defaultImage: '',
    requiresCredentials: true,
    requiredFruitCount: 1,
    deliveryMethodAr: 'تنفيذ يدوي داخل الحساب بعد قبول عرض الفواكه',
    deliveryMethodEn: 'Manual in-account execution after fruit offer acceptance',
    acceptedFruitKeys: [],
    requiredFruitKeys: [],
  },
  {
    id: 'srv-fs-dragon-breath',
    category: 'services',
    serviceGroup: 'fighting_styles',
    titleAr: 'Dragon Breath',
    titleEn: 'Dragon Breath',
    shortAr: 'فتح أسلوب القتال Dragon Breath أو رفع الـ Mastery الخاص به يدوياً.',
    shortEn: 'Unlock the Dragon Breath fighting style or level up its Mastery manually.',
    detailsAr:
      'خدمة مستقلة لأسلوب Dragon Breath: يمكنك اختيار الحصول على الأسلوب أو رفع الـ Mastery الخاص به حسب طلبك.',
    detailsEn:
      'Standalone service for Dragon Breath: choose to unlock the fighting style or level up its Mastery.',
    requirementsAr: [
      'الوصول إلى البحر الثاني (Sea 2) على الأقل',
      'توفر 1,500 Fragments (عند اختيار الحصول على الأسلوب)',
      'تحديد الخيار المطلوب (الحصول على الأسلوب أو رفع الـ Mastery) والهدف في الملاحظات',
    ],
    requirementsEn: [
      'Access to at least Sea 2',
      '1,500 Fragments ready (when unlocking the style)',
      'Note whether you want unlock or target Mastery level',
    ],
    deliveryAr: '6–16 ساعة',
    deliveryEn: '6–16 hrs',
    emblem: 'fighting_styles',
    accentHex: '#3B82F6',
    defaultImage: '',
    requiresCredentials: true,
    requiredFruitCount: 1,
    deliveryMethodAr: 'تنفيذ يدوي داخل الحساب بعد قبول عرض الفواكه',
    deliveryMethodEn: 'Manual in-account execution after fruit offer acceptance',
    acceptedFruitKeys: [],
    requiredFruitKeys: [],
  },
  {
    id: 'srv-fs-superhuman',
    category: 'services',
    serviceGroup: 'fighting_styles',
    titleAr: 'Superhuman',
    titleEn: 'Superhuman',
    shortAr: 'فتح أسلوب القتال Superhuman أو رفع الـ Mastery الخاص به يدوياً.',
    shortEn: 'Unlock the Superhuman fighting style or level up its Mastery manually.',
    detailsAr:
      'خدمة مستقلة لأسلوب Superhuman: يمكنك اختيار الحصول على الأسلوب أو رفع الـ Mastery الخاص به حسب طلبك.',
    detailsEn:
      'Standalone service for Superhuman: choose to unlock the fighting style or level up its Mastery.',
    requirementsAr: [
      'الوصول إلى البحر الثاني (Sea 2) على الأقل',
      '300 Mastery في Dark Step و Electric و Water Kung Fu و Dragon Breath + 3,000,000 Beli (للحصول على الأسلوب)',
      'تحديد الخيار المطلوب (الحصول على الأسلوب أو رفع الـ Mastery)',
    ],
    requirementsEn: [
      'Access to at least Sea 2',
      '300 Mastery on Dark Step, Electric, Water Kung Fu & Dragon Breath + 3,000,000 Beli (for unlock)',
      'Select unlock or Mastery leveling before ordering',
    ],
    deliveryAr: '12–36 ساعة',
    deliveryEn: '12–36 hrs',
    emblem: 'fighting_styles',
    accentHex: '#3B82F6',
    defaultImage: '',
    requiresCredentials: true,
    requiredFruitCount: 1,
    deliveryMethodAr: 'تنفيذ يدوي داخل الحساب بعد قبول عرض الفواكه',
    deliveryMethodEn: 'Manual in-account execution after fruit offer acceptance',
    acceptedFruitKeys: [],
    requiredFruitKeys: [],
  },
  {
    id: 'srv-fs-death-step',
    category: 'services',
    serviceGroup: 'fighting_styles',
    titleAr: 'Death Step',
    titleEn: 'Death Step',
    shortAr: 'فتح أسلوب القتال Death Step أو رفع الـ Mastery الخاص به يدوياً.',
    shortEn: 'Unlock the Death Step fighting style or level up its Mastery manually.',
    detailsAr:
      'خدمة مستقلة لأسلوب Death Step: يمكنك اختيار الحصول على الأسلوب أو رفع الـ Mastery الخاص به حسب طلبك.',
    detailsEn:
      'Standalone service for Death Step: choose to unlock the fighting style or level up its Mastery.',
    requirementsAr: [
      'الوصول إلى البحر الثاني (Sea 2) على الأقل',
      '400 Mastery في Dark Step + Library Key + 2,500,000 Beli + 5,000 Fragments (للحصول على الأسلوب)',
      'تحديد الخيار المطلوب (الحصول على الأسلوب أو رفع الـ Mastery)',
    ],
    requirementsEn: [
      'Access to at least Sea 2',
      '400 Mastery on Dark Step + Library Key + 2,500,000 Beli + 5,000 Fragments (for unlock)',
      'Select unlock or Mastery leveling before ordering',
    ],
    deliveryAr: '12–24 ساعة',
    deliveryEn: '12–24 hrs',
    emblem: 'fighting_styles',
    accentHex: '#3B82F6',
    defaultImage: '',
    requiresCredentials: true,
    requiredFruitCount: 1,
    deliveryMethodAr: 'تنفيذ يدوي داخل الحساب بعد قبول عرض الفواكه',
    deliveryMethodEn: 'Manual in-account execution after fruit offer acceptance',
    acceptedFruitKeys: [],
    requiredFruitKeys: [],
  },
  {
    id: 'srv-fs-sharkman-karate',
    category: 'services',
    serviceGroup: 'fighting_styles',
    titleAr: 'Sharkman Karate',
    titleEn: 'Sharkman Karate',
    shortAr: 'فتح أسلوب القتال Sharkman Karate أو رفع الـ Mastery الخاص به يدوياً.',
    shortEn: 'Unlock the Sharkman Karate fighting style or level up its Mastery manually.',
    detailsAr:
      'خدمة مستقلة لأسلوب Sharkman Karate: يمكنك اختيار الحصول على الأسلوب أو رفع الـ Mastery الخاص به حسب طلبك.',
    detailsEn:
      'Standalone service for Sharkman Karate: choose to unlock the fighting style or level up its Mastery.',
    requirementsAr: [
      'الوصول إلى البحر الثاني (Sea 2) على الأقل',
      '400 Mastery في Water Kung Fu + Water Key + 2,500,000 Beli + 5,000 Fragments (للحصول على الأسلوب)',
      'تحديد الخيار المطلوب (الحصول على الأسلوب أو رفع الـ Mastery)',
    ],
    requirementsEn: [
      'Access to at least Sea 2',
      '400 Mastery on Water Kung Fu + Water Key + 2,500,000 Beli + 5,000 Fragments (for unlock)',
      'Select unlock or Mastery leveling before ordering',
    ],
    deliveryAr: '12–24 ساعة',
    deliveryEn: '12–24 hrs',
    emblem: 'fighting_styles',
    accentHex: '#3B82F6',
    defaultImage: '',
    requiresCredentials: true,
    requiredFruitCount: 1,
    deliveryMethodAr: 'تنفيذ يدوي داخل الحساب بعد قبول عرض الفواكه',
    deliveryMethodEn: 'Manual in-account execution after fruit offer acceptance',
    acceptedFruitKeys: [],
    requiredFruitKeys: [],
  },
  {
    id: 'srv-fs-electric-claw',
    category: 'services',
    serviceGroup: 'fighting_styles',
    titleAr: 'Electric Claw',
    titleEn: 'Electric Claw',
    shortAr: 'فتح أسلوب القتال Electric Claw أو رفع الـ Mastery الخاص به يدوياً.',
    shortEn: 'Unlock the Electric Claw fighting style or level up its Mastery manually.',
    detailsAr:
      'خدمة مستقلة لأسلوب Electric Claw: يمكنك اختيار الحصول على الأسلوب أو رفع الـ Mastery الخاص به حسب طلبك.',
    detailsEn:
      'Standalone service for Electric Claw: choose to unlock the fighting style or level up its Mastery.',
    requirementsAr: [
      'الوصول إلى البحر الثالث (Sea 3)',
      '400 Mastery في Electric + 3,000,000 Beli + 5,000 Fragments (للحصول على الأسلوب)',
      'تحديد الخيار المطلوب (الحصول على الأسلوب أو رفع الـ Mastery)',
    ],
    requirementsEn: [
      'Access to Sea 3',
      '400 Mastery on Electric + 3,000,000 Beli + 5,000 Fragments (for unlock)',
      'Select unlock or Mastery leveling before ordering',
    ],
    deliveryAr: '12–24 ساعة',
    deliveryEn: '12–24 hrs',
    emblem: 'fighting_styles',
    accentHex: '#3B82F6',
    defaultImage: '',
    requiresCredentials: true,
    requiredFruitCount: 1,
    deliveryMethodAr: 'تنفيذ يدوي داخل الحساب بعد قبول عرض الفواكه',
    deliveryMethodEn: 'Manual in-account execution after fruit offer acceptance',
    acceptedFruitKeys: [],
    requiredFruitKeys: [],
  },
  {
    id: 'srv-fs-dragon-talon',
    category: 'services',
    serviceGroup: 'fighting_styles',
    titleAr: 'Dragon Talon',
    titleEn: 'Dragon Talon',
    shortAr: 'فتح أسلوب القتال Dragon Talon أو رفع الـ Mastery الخاص به يدوياً.',
    shortEn: 'Unlock the Dragon Talon fighting style or level up its Mastery manually.',
    detailsAr:
      'خدمة مستقلة لأسلوب Dragon Talon: يمكنك اختيار الحصول على الأسلوب أو رفع الـ Mastery الخاص به حسب طلبك.',
    detailsEn:
      'Standalone service for Dragon Talon: choose to unlock the fighting style or level up its Mastery.',
    requirementsAr: [
      'الوصول إلى البحر الثالث (Sea 3)',
      '400 Mastery في Dragon Breath + Fire Essence + 3,000,000 Beli + 5,000 Fragments (للحصول على الأسلوب)',
      'تحديد الخيار المطلوب (الحصول على الأسلوب أو رفع الـ Mastery)',
    ],
    requirementsEn: [
      'Access to Sea 3',
      '400 Mastery on Dragon Breath + Fire Essence + 3,000,000 Beli + 5,000 Fragments (for unlock)',
      'Select unlock or Mastery leveling before ordering',
    ],
    deliveryAr: '12–36 ساعة',
    deliveryEn: '12–36 hrs',
    emblem: 'fighting_styles',
    accentHex: '#3B82F6',
    defaultImage: '',
    requiresCredentials: true,
    requiredFruitCount: 1,
    deliveryMethodAr: 'تنفيذ يدوي داخل الحساب بعد قبول عرض الفواكه',
    deliveryMethodEn: 'Manual in-account execution after fruit offer acceptance',
    acceptedFruitKeys: [],
    requiredFruitKeys: [],
  },
  {
    id: 'srv-fs-godhuman',
    category: 'services',
    serviceGroup: 'fighting_styles',
    titleAr: 'Godhuman',
    titleEn: 'Godhuman',
    shortAr: 'فتح أسلوب القتال Godhuman أو رفع الـ Mastery الخاص به يدوياً.',
    shortEn: 'Unlock the Godhuman fighting style or level up its Mastery manually.',
    detailsAr:
      'خدمة مستقلة لأسلوب Godhuman: يمكنك اختيار الحصول على الأسلوب أو رفع الـ Mastery الخاص به حسب طلبك.',
    detailsEn:
      'Standalone service for Godhuman: choose to unlock the fighting style or level up its Mastery.',
    requirementsAr: [
      'الوصول إلى البحر الثالث (Sea 3)',
      '400 Mastery في Superhuman و Death Step و Sharkman Karate و Electric Claw و Dragon Talon + الموارد + 5,000,000 Beli + 5,000 Fragments (للحصول على الأسلوب)',
      'تحديد الخيار المطلوب (الحصول على الأسلوب أو رفع الـ Mastery)',
    ],
    requirementsEn: [
      'Access to Sea 3',
      '400 Mastery on Superhuman, Death Step, Sharkman Karate, Electric Claw & Dragon Talon + materials + 5M Beli + 5K Fragments (for unlock)',
      'Select unlock or Mastery leveling before ordering',
    ],
    deliveryAr: '24–72 ساعة',
    deliveryEn: '24–72 hrs',
    emblem: 'fighting_styles',
    accentHex: '#3B82F6',
    defaultImage: '',
    requiresCredentials: true,
    requiredFruitCount: 1,
    deliveryMethodAr: 'تنفيذ يدوي داخل الحساب بعد قبول عرض الفواكه',
    deliveryMethodEn: 'Manual in-account execution after fruit offer acceptance',
    acceptedFruitKeys: [],
    requiredFruitKeys: [],
  },
  {
    id: 'srv-fs-sanguine-art',
    category: 'services',
    serviceGroup: 'fighting_styles',
    titleAr: 'Sanguine Art',
    titleEn: 'Sanguine Art',
    shortAr: 'فتح أسلوب القتال Sanguine Art أو رفع الـ Mastery الخاص به يدوياً.',
    shortEn: 'Unlock the Sanguine Art fighting style or level up its Mastery manually.',
    detailsAr:
      'خدمة مستقلة لأسلوب Sanguine Art: يمكنك اختيار الحصول على الأسلوب أو رفع الـ Mastery الخاص به حسب طلبك.',
    detailsEn:
      'Standalone service for Sanguine Art: choose to unlock the fighting style or level up its Mastery.',
    requirementsAr: [
      'الوصول إلى البحر الثالث (Sea 3)',
      'امتلاك Leviathan Heart والموارد المطلوبة + 5,000,000 Beli + 5,000 Fragments (للحصول على الأسلوب)',
      'تحديد الخيار المطلوب (الحصول على الأسلوب أو رفع الـ Mastery)',
    ],
    requirementsEn: [
      'Access to Sea 3',
      'Leviathan Heart & required materials + 5,000,000 Beli + 5,000 Fragments (for unlock)',
      'Select unlock or Mastery leveling before ordering',
    ],
    deliveryAr: '24–72 ساعة',
    deliveryEn: '24–72 hrs',
    emblem: 'fighting_styles',
    accentHex: '#3B82F6',
    defaultImage: '',
    requiresCredentials: true,
    requiredFruitCount: 1,
    deliveryMethodAr: 'تنفيذ يدوي داخل الحساب بعد قبول عرض الفواكه',
    deliveryMethodEn: 'Manual in-account execution after fruit offer acceptance',
    acceptedFruitKeys: [],
    requiredFruitKeys: [],
  },
  {
    id: 'srv-level-grinding',
    category: 'services',
    serviceGroup: 'grinding_raids',
    titleAr: 'تلفيل المستوى',
    titleEn: 'Level Grinding',
    shortAr: 'رفع مستوى حسابك بأمان حتى Sea 3 أو الحد الأقصى Max Level.',
    shortEn: 'Safe level progression to Sea 2, Sea 3, or Max Level.',
    detailsAr:
      'باقة مرنة تناسب مستواك الحالي وتصل بك بسرعة وتنظيم إلى المستوى المستهدف مع تحديثات مستمرة داخل محادثة الطلب.',
    detailsEn:
      'Flexible leveling package from your current level to your target milestone with clear progress updates in order chat.',
    requirementsAr: [
      'كتابة المستوى الحالي والمستوى المستهدف في الملاحظات',
      'عدم تسجيل الدخول أثناء عمل المنفّذ بعد تأكيد البدء',
      'إزالة كلمة المرور نهائياً تلقائياً فور إنهاء الطلب',
    ],
    requirementsEn: [
      'Include your current level and target level in order notes',
      'Stay logged out while your assigned executor is running',
      'Encrypted credentials are permanently purged once completed',
    ],
    deliveryAr: '1–3 أيام',
    deliveryEn: '1–3 days',
    emblem: 'level_grinding',
    accentHex: '#0284C7',
    defaultImage: '',
    requiresCredentials: true,
    requiredFruitCount: 1,
    deliveryMethodAr: 'تلفيل يدوي داخل الحساب حتى المستوى المطلوب',
    deliveryMethodEn: 'Manual leveling in-account until target level is reached',
    acceptedFruitKeys: [],
    requiredFruitKeys: [],
  },
  // Standalone Sea Events (1..15) — item #16 is existing srv-leviathan-heart
  {
    id: 'srv-sea-ship-raid',
    category: 'services',
    serviceGroup: 'sea_bosses',
    titleAr: 'Ship Raid',
    titleEn: 'Ship Raid',
    shortAr: 'مواجهة هجوم السفن البحرية وإكمالها لجمع المكافآت.',
    shortEn: 'Clear Ship Raid sea encounters and collect their drops.',
    detailsAr:
      'تنفيذ يدوي لحدث Ship Raid البحري مع جمع الجوائز والموارد الناتجة عن تدمير السفن.',
    detailsEn:
      'Manual execution of Ship Raid encounters to defeat enemy ships and gather rewards.',
    requirementsAr: [
      'الوصول إلى البحر الثاني أو الثالث (Sea 2 / Sea 3)',
      'عدم الدخول إلى الحساب أثناء تنفيذ الطلب',
      'الدفع بعرض فواكه مقبول قبل بدء التنفيذ',
    ],
    requirementsEn: [
      'Access to Sea 2 or Sea 3',
      'Do not log in to your account while the order is in progress',
      'Accepted fruit payment offer before execution starts',
    ],
    requiredSeaAr: 'البحر الثاني أو الثالث (Sea 2 / Sea 3)',
    requiredSeaEn: 'Sea 2 or Sea 3',
    deliveryAr: '2–6 ساعات',
    deliveryEn: '2–6 hrs',
    emblem: 'leviathan_heart',
    accentHex: '#0EA5E9',
    defaultImage: '',
    requiresCredentials: true,
    requiredFruitCount: 1,
    deliveryMethodAr: 'تنفيذ يدوي داخل الحساب بعد قبول عرض الفواكه',
    deliveryMethodEn: 'Manual in-account execution after fruit offer acceptance',
    acceptedFruitKeys: [],
    requiredFruitKeys: [],
  },
  {
    id: 'srv-sea-beast',
    category: 'services',
    serviceGroup: 'sea_bosses',
    titleAr: 'Sea Beast',
    titleEn: 'Sea Beast',
    shortAr: 'صيد وحش البحر Sea Beast والحصول على Beli والموارد.',
    shortEn: 'Hunt Sea Beasts to earn Beli, Fragments, and drops.',
    detailsAr:
      'صيد يدوي لحدث Sea Beast في البحر الثاني أو الثالث حتى تحقيق الهدف المتفق عليه.',
    detailsEn:
      'Manual Sea Beast hunting in Sea 2 or Sea 3 until the agreed target is reached.',
    requirementsAr: [
      'الوصول إلى البحر الثاني أو الثالث (Sea 2 / Sea 3)',
      'عدم الدخول إلى الحساب أثناء تنفيذ الطلب',
      'الدفع بعرض فواكه مقبول قبل بدء التنفيذ',
    ],
    requirementsEn: [
      'Access to Sea 2 or Sea 3',
      'Do not log in to your account while the order is in progress',
      'Accepted fruit payment offer before execution starts',
    ],
    requiredSeaAr: 'البحر الثاني أو الثالث (Sea 2 / Sea 3)',
    requiredSeaEn: 'Sea 2 or Sea 3',
    deliveryAr: '2–8 ساعات',
    deliveryEn: '2–8 hrs',
    emblem: 'leviathan_heart',
    accentHex: '#0EA5E9',
    defaultImage: '',
    requiresCredentials: true,
    requiredFruitCount: 1,
    deliveryMethodAr: 'تنفيذ يدوي داخل الحساب بعد قبول عرض الفواكه',
    deliveryMethodEn: 'Manual in-account execution after fruit offer acceptance',
    acceptedFruitKeys: [],
    requiredFruitKeys: [],
  },
  {
    id: 'srv-sea-shark',
    category: 'services',
    serviceGroup: 'sea_bosses',
    titleAr: 'Shark',
    titleEn: 'Shark',
    shortAr: 'مواجهة أسماك القرش البحرية وجمع أسنان القرش Shark Teeth.',
    shortEn: 'Clear Shark sea encounters and farm Shark Teeth drops.',
    detailsAr:
      'صيد أسماك القرش في مناطق البحر الخطرة بالبحر الثالث لجمع الموارد المطلوبة.',
    detailsEn:
      'Hunting Sharks across Third Sea danger levels to gather Shark Teeth and drops.',
    requirementsAr: [
      'الوصول إلى البحر الثالث (Sea 3)',
      'عدم الدخول إلى الحساب أثناء تنفيذ الطلب',
      'الدفع بعرض فواكه مقبول قبل بدء التنفيذ',
    ],
    requirementsEn: [
      'Access to Sea 3',
      'Do not log in to your account while the order is in progress',
      'Accepted fruit payment offer before execution starts',
    ],
    requiredSeaAr: 'البحر الثالث (Sea 3)',
    requiredSeaEn: 'Sea 3',
    deliveryAr: '2–6 ساعات',
    deliveryEn: '2–6 hrs',
    emblem: 'leviathan_heart',
    accentHex: '#0EA5E9',
    defaultImage: '',
    requiresCredentials: true,
    requiredFruitCount: 1,
    deliveryMethodAr: 'تنفيذ يدوي داخل الحساب بعد قبول عرض الفواكه',
    deliveryMethodEn: 'Manual in-account execution after fruit offer acceptance',
    acceptedFruitKeys: [],
    requiredFruitKeys: [],
  },
  {
    id: 'srv-sea-rough-sea',
    category: 'services',
    serviceGroup: 'sea_bosses',
    titleAr: 'Rough Sea',
    titleEn: 'Rough Sea',
    shortAr: 'تجاوز عواصف البحر Rough Sea والصمود حتى جمع المكافآت.',
    shortEn: 'Navigate and survive Rough Sea storms for event rewards.',
    detailsAr:
      'دخول مناطق الخطر في البحر الثالث وإكمال حدث Rough Sea يدوياً بأمان.',
    detailsEn:
      'Navigating Third Sea danger zones to complete Rough Sea encounters manually.',
    requirementsAr: [
      'الوصول إلى البحر الثالث (Sea 3)',
      'عدم الدخول إلى الحساب أثناء تنفيذ الطلب',
      'الدفع بعرض فواكه مقبول قبل بدء التنفيذ',
    ],
    requirementsEn: [
      'Access to Sea 3',
      'Do not log in to your account while the order is in progress',
      'Accepted fruit payment offer before execution starts',
    ],
    requiredSeaAr: 'البحر الثالث (Sea 3)',
    requiredSeaEn: 'Sea 3',
    deliveryAr: '3–8 ساعات',
    deliveryEn: '3–8 hrs',
    emblem: 'leviathan_heart',
    accentHex: '#0EA5E9',
    defaultImage: '',
    requiresCredentials: true,
    requiredFruitCount: 1,
    deliveryMethodAr: 'تنفيذ يدوي داخل الحساب بعد قبول عرض الفواكه',
    deliveryMethodEn: 'Manual in-account execution after fruit offer acceptance',
    acceptedFruitKeys: [],
    requiredFruitKeys: [],
  },
  {
    id: 'srv-sea-piranha',
    category: 'services',
    serviceGroup: 'sea_bosses',
    titleAr: 'Piranha',
    titleEn: 'Piranha',
    shortAr: 'مواجهة أسراب Piranha البحرية وجمع الموارد الخاصة بها.',
    shortEn: 'Clear Piranha swarms in danger levels and collect their drops.',
    detailsAr:
      'التعامل اليدوي مع حدث Piranha في البحر الثالث وجمع الموارد الناتجة عنه.',
    detailsEn:
      'Manual clearing of Piranha sea swarms in the Third Sea for material drops.',
    requirementsAr: [
      'الوصول إلى البحر الثالث (Sea 3)',
      'عدم الدخول إلى الحساب أثناء تنفيذ الطلب',
      'الدفع بعرض فواكه مقبول قبل بدء التنفيذ',
    ],
    requirementsEn: [
      'Access to Sea 3',
      'Do not log in to your account while the order is in progress',
      'Accepted fruit payment offer before execution starts',
    ],
    requiredSeaAr: 'البحر الثالث (Sea 3)',
    requiredSeaEn: 'Sea 3',
    deliveryAr: '2–6 ساعات',
    deliveryEn: '2–6 hrs',
    emblem: 'leviathan_heart',
    accentHex: '#0EA5E9',
    defaultImage: '',
    requiresCredentials: true,
    requiredFruitCount: 1,
    deliveryMethodAr: 'تنفيذ يدوي داخل الحساب بعد قبول عرض الفواكه',
    deliveryMethodEn: 'Manual in-account execution after fruit offer acceptance',
    acceptedFruitKeys: [],
    requiredFruitKeys: [],
  },
  {
    id: 'srv-sea-treasure-island',
    category: 'services',
    serviceGroup: 'sea_bosses',
    titleAr: 'Treasure Island',
    titleEn: 'Treasure Island',
    shortAr: 'البحث عن جزيرة الكنز Treasure Island وجمع الصناديق والمكافآت.',
    shortEn: 'Locate Treasure Island and collect its chests and rewards.',
    detailsAr:
      'استكشاف البحر الثالث لإيجاد Treasure Island وفتح الكنوز والمكافآت المتاحة.',
    detailsEn:
      'Searching Third Sea danger levels to find Treasure Island and claim its rewards.',
    requirementsAr: [
      'الوصول إلى البحر الثالث (Sea 3)',
      'عدم الدخول إلى الحساب أثناء تنفيذ الطلب',
      'الدفع بعرض فواكه مقبول قبل بدء التنفيذ',
    ],
    requirementsEn: [
      'Access to Sea 3',
      'Do not log in to your account while the order is in progress',
      'Accepted fruit payment offer before execution starts',
    ],
    requiredSeaAr: 'البحر الثالث (Sea 3)',
    requiredSeaEn: 'Sea 3',
    deliveryAr: '4–12 ساعة',
    deliveryEn: '4–12 hrs',
    emblem: 'leviathan_heart',
    accentHex: '#0EA5E9',
    defaultImage: '',
    requiresCredentials: true,
    requiredFruitCount: 1,
    deliveryMethodAr: 'تنفيذ يدوي داخل الحساب بعد قبول عرض الفواكه',
    deliveryMethodEn: 'Manual in-account execution after fruit offer acceptance',
    acceptedFruitKeys: [],
    requiredFruitKeys: [],
  },
  {
    id: 'srv-sea-terrorshark',
    category: 'services',
    serviceGroup: 'sea_bosses',
    titleAr: 'Terrorshark',
    titleEn: 'Terrorshark',
    shortAr: 'صيد Terrorshark لجمع Terror Eyes و Mutant Tooth والموارد.',
    shortEn: 'Hunt Terrorshark to obtain Terror Eyes, Mutant Tooth, and drops.',
    detailsAr:
      'مواجهة وهزيمة زعيم البحر Terrorshark يدوياً في البحر الثالث للحصول على موارده النادرة.',
    detailsEn:
      'Manual hunting and defeating of Terrorshark in Sea 3 for rare crafting drops.',
    requirementsAr: [
      'الوصول إلى البحر الثالث (Sea 3)',
      'عدم الدخول إلى الحساب أثناء تنفيذ الطلب',
      'الدفع بعرض فواكه مقبول قبل بدء التنفيذ',
    ],
    requirementsEn: [
      'Access to Sea 3',
      'Do not log in to your account while the order is in progress',
      'Accepted fruit payment offer before execution starts',
    ],
    requiredSeaAr: 'البحر الثالث (Sea 3)',
    requiredSeaEn: 'Sea 3',
    deliveryAr: '6–18 ساعة',
    deliveryEn: '6–18 hrs',
    emblem: 'leviathan_heart',
    accentHex: '#0EA5E9',
    defaultImage: '',
    requiresCredentials: true,
    requiredFruitCount: 1,
    deliveryMethodAr: 'تنفيذ يدوي داخل الحساب بعد قبول عرض الفواكه',
    deliveryMethodEn: 'Manual in-account execution after fruit offer acceptance',
    acceptedFruitKeys: [],
    requiredFruitKeys: [],
  },
  {
    id: 'srv-sea-rumbling-waters',
    category: 'services',
    serviceGroup: 'sea_bosses',
    titleAr: 'Rumbling Waters',
    titleEn: 'Rumbling Waters',
    shortAr: 'إكمال حدث Rumbling Waters ومواجهة وحوش البحر الثلاثة.',
    shortEn: 'Complete the Rumbling Waters triple Sea Beast encounter.',
    detailsAr:
      'البحث عن حدث Rumbling Waters في البحر الثالث وهزيمة وحوش البحر للحصول على المكافآت.',
    detailsEn:
      'Finding and clearing Rumbling Waters encounters in Sea 3 for Beli, Fragments, and drops.',
    requirementsAr: [
      'الوصول إلى البحر الثالث (Sea 3)',
      'عدم الدخول إلى الحساب أثناء تنفيذ الطلب',
      'الدفع بعرض فواكه مقبول قبل بدء التنفيذ',
    ],
    requirementsEn: [
      'Access to Sea 3',
      'Do not log in to your account while the order is in progress',
      'Accepted fruit payment offer before execution starts',
    ],
    requiredSeaAr: 'البحر الثالث (Sea 3)',
    requiredSeaEn: 'Sea 3',
    deliveryAr: '6–24 ساعة',
    deliveryEn: '6–24 hrs',
    emblem: 'leviathan_heart',
    accentHex: '#0EA5E9',
    defaultImage: '',
    requiresCredentials: true,
    requiredFruitCount: 1,
    deliveryMethodAr: 'تنفيذ يدوي داخل الحساب بعد قبول عرض الفواكه',
    deliveryMethodEn: 'Manual in-account execution after fruit offer acceptance',
    acceptedFruitKeys: [],
    requiredFruitKeys: [],
  },
  {
    id: 'srv-sea-haunted-ship-raid',
    category: 'services',
    serviceGroup: 'sea_bosses',
    titleAr: 'Haunted Ship Raid',
    titleEn: 'Haunted Ship Raid',
    shortAr: 'إكمال هجوم السفن المسكونة Haunted Ship Raid وجمع الغنائم.',
    shortEn: 'Defeat Haunted Ship Raid waves and collect their rewards.',
    detailsAr:
      'مواجهة أسطول السفن المسكونة يدوياً في البحر الثالث للحصول على المكافآت والموارد.',
    detailsEn:
      'Manual clearing of Haunted Ship Raid encounters in Third Sea danger levels.',
    requirementsAr: [
      'الوصول إلى البحر الثالث (Sea 3)',
      'عدم الدخول إلى الحساب أثناء تنفيذ الطلب',
      'الدفع بعرض فواكه مقبول قبل بدء التنفيذ',
    ],
    requirementsEn: [
      'Access to Sea 3',
      'Do not log in to your account while the order is in progress',
      'Accepted fruit payment offer before execution starts',
    ],
    requiredSeaAr: 'البحر الثالث (Sea 3)',
    requiredSeaEn: 'Sea 3',
    deliveryAr: '4–12 ساعة',
    deliveryEn: '4–12 hrs',
    emblem: 'leviathan_heart',
    accentHex: '#0EA5E9',
    defaultImage: '',
    requiresCredentials: true,
    requiredFruitCount: 1,
    deliveryMethodAr: 'تنفيذ يدوي داخل الحساب بعد قبول عرض الفواكه',
    deliveryMethodEn: 'Manual in-account execution after fruit offer acceptance',
    acceptedFruitKeys: [],
    requiredFruitKeys: [],
  },
  {
    id: 'srv-sea-haunted-shipwreck',
    category: 'services',
    serviceGroup: 'sea_bosses',
    titleAr: 'Haunted Shipwreck',
    titleEn: 'Haunted Shipwreck',
    shortAr: 'إيجاد حطام السفينة المسكونة Haunted Shipwreck وجمع مكافآتها.',
    shortEn: 'Find and clear the Haunted Shipwreck sea event.',
    detailsAr:
      'استكشاف البحر الثالث لإيجاد Haunted Shipwreck وهزيمة أعدائها لجمع الغنائم.',
    detailsEn:
      'Searching Third Sea danger levels to locate and clear Haunted Shipwreck rewards.',
    requirementsAr: [
      'الوصول إلى البحر الثالث (Sea 3)',
      'عدم الدخول إلى الحساب أثناء تنفيذ الطلب',
      'الدفع بعرض فواكه مقبول قبل بدء التنفيذ',
    ],
    requirementsEn: [
      'Access to Sea 3',
      'Do not log in to your account while the order is in progress',
      'Accepted fruit payment offer before execution starts',
    ],
    requiredSeaAr: 'البحر الثالث (Sea 3)',
    requiredSeaEn: 'Sea 3',
    deliveryAr: '6–18 ساعة',
    deliveryEn: '6–18 hrs',
    emblem: 'leviathan_heart',
    accentHex: '#0EA5E9',
    defaultImage: '',
    requiresCredentials: true,
    requiredFruitCount: 1,
    deliveryMethodAr: 'تنفيذ يدوي داخل الحساب بعد قبول عرض الفواكه',
    deliveryMethodEn: 'Manual in-account execution after fruit offer acceptance',
    acceptedFruitKeys: [],
    requiredFruitKeys: [],
  },
  {
    id: 'srv-sea-kitsune-island',
    category: 'services',
    serviceGroup: 'sea_bosses',
    titleAr: 'Kitsune Island',
    titleEn: 'Kitsune Island',
    shortAr: 'إيجاد جزيرة الكيتسوني Kitsune Island وإكمال ضريحها وجمع Azure Embers.',
    shortEn: 'Find Kitsune Island, activate the shrine, and collect Azure Embers.',
    detailsAr:
      'البحث عن جزيرة Kitsune Island وقت البدر وإكمال تحدي الشظايا الزرقاء للحصول على الجوائز.',
    detailsEn:
      'Locating Kitsune Island during Full Moon and completing the Azure Ember shrine event.',
    requirementsAr: [
      'الوصول إلى البحر الثالث (Sea 3)',
      'المدة قد تتغير حسب توقيت ظهور البدر داخل اللعبة',
      'عدم الدخول إلى الحساب أثناء تنفيذ الطلب',
    ],
    requirementsEn: [
      'Access to Sea 3',
      'Timing depends on Full Moon spawns in-game',
      'Do not log in to your account while the order is in progress',
    ],
    requiredSeaAr: 'البحر الثالث (Sea 3)',
    requiredSeaEn: 'Sea 3',
    deliveryAr: '12–48 ساعة',
    deliveryEn: '12–48 hrs',
    emblem: 'leviathan_heart',
    accentHex: '#0EA5E9',
    defaultImage: '',
    requiresCredentials: true,
    requiredFruitCount: 1,
    deliveryMethodAr: 'تنفيذ يدوي داخل الحساب بعد قبول عرض الفواكه',
    deliveryMethodEn: 'Manual in-account execution after fruit offer acceptance',
    acceptedFruitKeys: [],
    requiredFruitKeys: [],
  },
  {
    id: 'srv-sea-prehistoric-island',
    category: 'services',
    serviceGroup: 'sea_bosses',
    titleAr: 'Prehistoric Island',
    titleEn: 'Prehistoric Island',
    shortAr: 'إيجاد جزيرة ما قبل التاريخ Prehistoric Island وإكمال حدث البركان.',
    shortEn: 'Locate Prehistoric Island and clear the volcano event.',
    detailsAr:
      'البحث عن Prehistoric Island في البحر الثالث وحماية النواة البركانية لجمع المكافآت والعظام.',
    detailsEn:
      'Finding Prehistoric Island in Sea 3 and completing the volcano defense encounter.',
    requirementsAr: [
      'الوصول إلى البحر الثالث (Sea 3)',
      'عدم الدخول إلى الحساب أثناء تنفيذ الطلب',
      'الدفع بعرض فواكه مقبول قبل بدء التنفيذ',
    ],
    requirementsEn: [
      'Access to Sea 3',
      'Do not log in to your account while the order is in progress',
      'Accepted fruit payment offer before execution starts',
    ],
    requiredSeaAr: 'البحر الثالث (Sea 3)',
    requiredSeaEn: 'Sea 3',
    deliveryAr: '12–48 ساعة',
    deliveryEn: '12–48 hrs',
    emblem: 'leviathan_heart',
    accentHex: '#0EA5E9',
    defaultImage: '',
    requiresCredentials: true,
    requiredFruitCount: 1,
    deliveryMethodAr: 'تنفيذ يدوي داخل الحساب بعد قبول عرض الفواكه',
    deliveryMethodEn: 'Manual in-account execution after fruit offer acceptance',
    acceptedFruitKeys: [],
    requiredFruitKeys: [],
  },
  {
    id: 'srv-sea-frozen-dimension',
    category: 'services',
    serviceGroup: 'sea_bosses',
    titleAr: 'Frozen Dimension',
    titleEn: 'Frozen Dimension',
    shortAr: 'البحث عن البُعد المتجمد Frozen Dimension وفتحه في البحر الثالث.',
    shortEn: 'Locate and unlock the Frozen Dimension sea event.',
    detailsAr:
      'استكشاف البحر السادس (Sea Danger 6) في البحر الثالث للوصول إلى Frozen Dimension.',
    detailsEn:
      'Exploring Third Sea danger level 6 to discover the Frozen Dimension.',
    requirementsAr: [
      'الوصول إلى البحر الثالث (Sea 3)',
      'عدم الدخول إلى الحساب أثناء تنفيذ الطلب',
      'الدفع بعرض فواكه مقبول قبل بدء التنفيذ',
    ],
    requirementsEn: [
      'Access to Sea 3',
      'Do not log in to your account while the order is in progress',
      'Accepted fruit payment offer before execution starts',
    ],
    requiredSeaAr: 'البحر الثالث (Sea 3)',
    requiredSeaEn: 'Sea 3',
    deliveryAr: '12–48 ساعة',
    deliveryEn: '12–48 hrs',
    emblem: 'leviathan_heart',
    accentHex: '#0EA5E9',
    defaultImage: '',
    requiresCredentials: true,
    requiredFruitCount: 1,
    deliveryMethodAr: 'تنفيذ يدوي داخل الحساب بعد قبول عرض الفواكه',
    deliveryMethodEn: 'Manual in-account execution after fruit offer acceptance',
    acceptedFruitKeys: [],
    requiredFruitKeys: [],
  },
  {
    id: 'srv-sea-mirage-island',
    category: 'services',
    serviceGroup: 'sea_bosses',
    titleAr: 'Mirage Island',
    titleEn: 'Mirage Island',
    shortAr: 'إيجاد جزيرة السراب Mirage Island والتفاعل مع القمر للحصول على Blue Gear.',
    shortEn: 'Find Mirage Island and locate Blue Gear under the moon.',
    detailsAr:
      'البحث عن Mirage Island في البحر الثالث وإتمام التحدي المطلوب للحصول على الترس الأزرق.',
    detailsEn:
      'Searching Sea 3 for Mirage Island and guiding the moon resonance step for Blue Gear.',
    requirementsAr: [
      'الوصول إلى البحر الثالث (Sea 3)',
      'تحديد ما إذا كنت تحتاج Blue Gear أم دخول الجزيرة فقط',
      'عدم الدخول إلى الحساب أثناء تنفيذ الطلب',
    ],
    requirementsEn: [
      'Access to Sea 3',
      'Note whether you need Blue Gear or island discovery only',
      'Do not log in to your account while the order is in progress',
    ],
    requiredSeaAr: 'البحر الثالث (Sea 3)',
    requiredSeaEn: 'Sea 3',
    deliveryAr: '12–36 ساعة',
    deliveryEn: '12–36 hrs',
    emblem: 'leviathan_heart',
    accentHex: '#0EA5E9',
    defaultImage: '',
    requiresCredentials: true,
    requiredFruitCount: 1,
    deliveryMethodAr: 'تنفيذ يدوي داخل الحساب بعد قبول عرض الفواكه',
    deliveryMethodEn: 'Manual in-account execution after fruit offer acceptance',
    acceptedFruitKeys: [],
    requiredFruitKeys: [],
  },
  {
    id: 'srv-sea-dungeon-entrance',
    category: 'services',
    serviceGroup: 'sea_bosses',
    titleAr: 'Sea Dungeon Entrance',
    titleEn: 'Sea Dungeon Entrance',
    shortAr: 'الوصول إلى مدخل Sea Dungeon Entrance وفتحه لك داخل البحر الثالث.',
    shortEn: 'Locate and reach the Sea Dungeon Entrance event.',
    detailsAr:
      'البحث عن حدث Sea Dungeon Entrance في البحر الثالث وإتمام الدخول إليه يدوياً.',
    detailsEn:
      'Searching Sea 3 to discover and reach the Sea Dungeon Entrance event manually.',
    requirementsAr: [
      'الوصول إلى البحر الثالث (Sea 3)',
      'عدم الدخول إلى الحساب أثناء تنفيذ الطلب',
      'الدفع بعرض فواكه مقبول قبل بدء التنفيذ',
    ],
    requirementsEn: [
      'Access to Sea 3',
      'Do not log in to your account while the order is in progress',
      'Accepted fruit payment offer before execution starts',
    ],
    requiredSeaAr: 'البحر الثالث (Sea 3)',
    requiredSeaEn: 'Sea 3',
    deliveryAr: '12–48 ساعة',
    deliveryEn: '12–48 hrs',
    emblem: 'leviathan_heart',
    accentHex: '#0EA5E9',
    defaultImage: '',
    requiresCredentials: true,
    requiredFruitCount: 1,
    deliveryMethodAr: 'تنفيذ يدوي داخل الحساب بعد قبول عرض الفواكه',
    deliveryMethodEn: 'Manual in-account execution after fruit offer acceptance',
    acceptedFruitKeys: [],
    requiredFruitKeys: [],
  },
];

export const FIGHTING_STYLE_ORDER: readonly string[] = [
  'srv-fs-dark-step',
  'srv-fs-electric',
  'srv-fs-water-kung-fu',
  'srv-fs-dragon-breath',
  'srv-fs-superhuman',
  'srv-fs-death-step',
  'srv-fs-sharkman-karate',
  'srv-fs-electric-claw',
  'srv-fs-dragon-talon',
  'srv-fs-godhuman',
  'srv-fs-sanguine-art',
];

export const SEA_EVENT_ORDER: readonly string[] = [
  'srv-sea-ship-raid',
  'srv-sea-beast',
  'srv-sea-shark',
  'srv-sea-rough-sea',
  'srv-sea-piranha',
  'srv-sea-treasure-island',
  'srv-sea-terrorshark',
  'srv-sea-rumbling-waters',
  'srv-sea-haunted-ship-raid',
  'srv-sea-haunted-shipwreck',
  'srv-sea-kitsune-island',
  'srv-sea-prehistoric-island',
  'srv-sea-frozen-dimension',
  'srv-sea-mirage-island',
  'srv-sea-dungeon-entrance',
  'srv-leviathan-heart',
];

export const RACE_ORDER: readonly string[] = [
  'srv-race-human',
  'srv-race-shark',
  'srv-race-angel',
  'srv-race-mink',
  'srv-race-ghoul',
  'srv-race-cyborg',
  'srv-race-draco',
];

const RACE_OPTION_ORDER: readonly RaceOptionId[] = ['get', 'v2', 'v3', 'v4'];

const DEFAULT_RACE_OPTION_LABELS: Record<RaceOptionId, { ar: string; en: string }> = {
  get: { ar: 'الحصول على العرق', en: 'Get Race' },
  v2: { ar: 'V2', en: 'V2' },
  v3: { ar: 'V3', en: 'V3' },
  v4: { ar: 'V4', en: 'V4' },
};

export function getEffectiveRaceOptions(item: CatalogItem): RaceOptionConfig[] {
  const base = CATALOG_ITEMS.find((i) => i.id === item.id);
  const source =
    Array.isArray(item.raceOptions) && item.raceOptions.length > 0
      ? item.raceOptions
      : base?.raceOptions || [];
  const byId = new Map<RaceOptionId, RaceOptionConfig>();
  source.forEach((opt) => {
    if (opt && RACE_OPTION_ORDER.includes(opt.id)) {
      byId.set(opt.id, opt);
    }
  });
  return RACE_OPTION_ORDER.map((id) => {
    const found = byId.get(id);
    const fallback = base?.raceOptions?.find((o) => o.id === id);
    const labels = DEFAULT_RACE_OPTION_LABELS[id];
    return {
      id,
      enabled: found ? found.enabled !== false : (fallback?.enabled ?? true),
      labelAr: found?.labelAr || fallback?.labelAr || labels.ar,
      labelEn: found?.labelEn || fallback?.labelEn || labels.en,
      requirementsAr:
        Array.isArray(found?.requirementsAr) && found.requirementsAr.length > 0
          ? found.requirementsAr
          : fallback?.requirementsAr || item.requirementsAr || [],
      requirementsEn:
        Array.isArray(found?.requirementsEn) && found.requirementsEn.length > 0
          ? found.requirementsEn
          : fallback?.requirementsEn || item.requirementsEn || [],
      deliveryAr: found?.deliveryAr || fallback?.deliveryAr || item.deliveryAr || '24 ساعة',
      deliveryEn: found?.deliveryEn || fallback?.deliveryEn || item.deliveryEn || '24 hrs',
      requiredFruitCount: Math.max(
        1,
        Math.min(
          50,
          Math.round(found?.requiredFruitCount ?? fallback?.requiredFruitCount ?? item.requiredFruitCount ?? 1)
        )
      ),
      acceptedFruitKeys: Array.isArray(found?.acceptedFruitKeys)
        ? found.acceptedFruitKeys
        : fallback?.acceptedFruitKeys || [],
      requiredFruitKeys: Array.isArray(found?.requiredFruitKeys)
        ? found.requiredFruitKeys
        : fallback?.requiredFruitKeys || [],
    };
  });
}

export const LEGACY_RACE_ITEM_IDS = new Set([
  'srv-race-v2',
  'srv-race-v3',
  'srv-race-v4',
  'srv-ghoul',
  'srv-cyborg',
  'srv-race-ghoul-legacy',
  'srv-race-cyborg-legacy',
]);

const LEGACY_RACE_EXACT_TITLES = new Set([
  'race v2',
  'race v3',
  'race v4',
  'racev2',
  'racev3',
  'racev4',
  'ghoul',
  'ghoul race',
  'cyborg',
  'cyborg race',
  'عرق ghoul',
  'عرق cyborg',
  'تطوير العرق v2',
  'تطوير العرق v3',
  'تطوير العرق v4',
  'تطوير العِرق v2',
  'تطوير العِرق v3',
  'تطوير العِرق v4',
]);

export function isLegacyRaceService(item: { id: string; titleAr?: string; titleEn?: string }): boolean {
  if (RACE_ORDER.includes(item.id)) return false;
  if (LEGACY_RACE_ITEM_IDS.has(item.id)) return true;
  const en = (item.titleEn || '').trim().toLowerCase();
  const ar = (item.titleAr || '').trim().toLowerCase();
  return LEGACY_RACE_EXACT_TITLES.has(en) || LEGACY_RACE_EXACT_TITLES.has(ar);
}

export function resolveServiceImage(
  item: CatalogItem,
  uploadedImages?: Record<string, string>
): string {
  const override = uploadedImages?.[item.id];
  if (
    override &&
    (override.startsWith('data:image/webp;base64,') ||
      override.startsWith('data:image/png;base64,') ||
      override.startsWith('data:image/jpeg;base64,'))
  ) {
    return override;
  }
  return DEFAULT_SERVICE_IMAGES[item.id] || item.defaultImage || '';
}

export function resolveServiceGroup(item: CatalogItem): ServiceGroupId {
  if (item.serviceGroup) return item.serviceGroup;

  // Built-in IDs
  switch (item.id) {
    case 'srv-dark-blade-v3':
      return 'swords_weapons';
    case 'srv-fs-dark-step':
    case 'srv-fs-electric':
    case 'srv-fs-water-kung-fu':
    case 'srv-fs-dragon-breath':
    case 'srv-fs-superhuman':
    case 'srv-fs-death-step':
    case 'srv-fs-sharkman-karate':
    case 'srv-fs-electric-claw':
    case 'srv-fs-dragon-talon':
    case 'srv-fs-godhuman':
    case 'srv-fs-sanguine-art':
      return 'fighting_styles';
    case 'srv-race-human':
    case 'srv-race-shark':
    case 'srv-race-angel':
    case 'srv-race-mink':
    case 'srv-race-ghoul':
    case 'srv-race-cyborg':
    case 'srv-race-draco':
    case 'srv-race-v4':
      return 'races';
    case 'srv-raids':
    case 'srv-material-farming':
    case 'srv-level-grinding':
      return 'grinding_raids';
    case 'srv-leviathan-heart':
      return 'sea_bosses';
    default:
      break;
  }

  // Classify custom/overridden services by title keywords first
  const text = `${item.titleEn} ${item.titleAr} ${item.id}`.toLowerCase();

  if (
    /sword|blade|katana|yama|tushita|cdk|ttk|zoro|shisui|wando|saddi|fox\s*lamp|skull\s*guitar|soul\s*guitar|shark\s*anchor|anchor|kabucha|weapon|gun|rifle|trident|pole|koko|rengoku|scythe|sabre|saber|bisento|dragonheart|dragonstorm|سيف|سيوف|سلاح|أسلحة|اسلحة|جيتار|مصباح|كاتانا|بندقية|فوكس|دارك بليد|ياما|توشيتا/.test(
      text
    )
  ) {
    return 'swords_weapons';
  }

  if (
    /dark\s*step|\belectric\b|water\s*kung\s*fu|dragon\s*breath|superhuman|death\s*step|sharkman\s*karate|electric\s*claw|dragon\s*talon|godhuman|sanguine\s*art|fighting|style|martial|melee|أسلوب|اسلوب|أساليب|اساليب|قتال|جود هيومان|سانغوين/.test(
      text
    )
  ) {
    return 'fighting_styles';
  }

  if (
    /\brace\b|v2|v3|v4|cyborg|ghoul|mink|draco|full\s*moon|trial|عرق|عِرق|أعراق|اعراق|ترس/.test(
      text
    )
  ) {
    return 'races';
  }

  if (
    /ship\s*raid|haunted\s*ship|shipwreck|rough\s*sea|piranha|treasure\s*island|rumbling\s*waters|kitsune\s*island|sea\s*dungeon|leviathan|sea\s*beast|terrorshark|terror\s*shark|\bshark\b|mirage|prehistoric|volcano|frozen\s*dimension|kitsune\s*shrine|sea\s*event|boss|dough\s*king|rip[_\s]?indra|indra|darkbeard|soul\s*reaper|cake\s*prince|cursed\s*captain|tyrant|ليفايثن|ليفياثان|قلب|بحر|زعيم|زعماء|قرش|ميراج|سراب|وحش البحر/.test(
      text
    )
  ) {
    return 'sea_bosses';
  }

  if (
    /raid|fragment|farm|material|bone|ectoplasm|level|grind|mastery|beli|haki|aura|instinct|رايد|رايدات|تجميع|موارد|تلفيل|مستوى|ليفل|فرجمنت|هاكي/.test(
      text
    )
  ) {
    return 'grinding_raids';
  }

  // Emblem fallback for custom entries
  switch (item.emblem) {
    case 'dark_blade':
      return 'swords_weapons';
    case 'fighting_styles':
      return 'fighting_styles';
    case 'race_v4':
      return 'races';
    case 'leviathan_heart':
      return 'sea_bosses';
    case 'raids':
    case 'materials':
    case 'level_grinding':
    default:
      return 'grinding_raids';
  }
}
