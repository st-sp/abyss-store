import { isSafeImageDataUrl } from '../lib/imageUpload';

/**
 * Validated local Blox Fruits icon attachments provided by the store owner
 * in /public/assets/aistudio/*.webp (82 of 82 payment fruits & tradable skins).
 * Owner uploads saved in Firestore (`itemImages/fruit-${docId}`) always take priority.
 */
export const DEFAULT_FRUIT_IMAGES: Record<string, string> = {
  // Normal Fruits (43 / 43)
  'normal-West-Dragon': '/assets/aistudio/bbe7a328bff2ff55843ded780eb26b8a_8ddd684d.webp',
  'normal-East-Dragon': '/assets/aistudio/c8bf0f9c4b5577d113bbffe22dab99b3_6fc870f3.webp',
  'normal-Kitsune': '/assets/aistudio/474717ad37134c9724d1efd6db013685_07933eab.webp',
  'normal-Magnet': '/assets/aistudio/60bcd8a13e511041f478d0902fcd17f7_0c9b1bac.webp',
  'normal-Venom': '/assets/aistudio/6ed6335099dce2117a0afa51fd15cd9f_a2392721.webp',
  'normal-Control': '/assets/aistudio/41ddcb1e5dba34a35a010c7d6cb45800_370d71bb.webp',
  'normal-Tiger': '/assets/aistudio/ca2622cf35c150c9ad0e4d745a179299_efce0df4.webp',
  'normal-Yeti': '/assets/aistudio/d58ffc4f27341d91ab164d0cfe155dcb_a9656223.webp',
  'normal-Gas': '/assets/aistudio/eb6daf172104e9c2c8208001c7ab3c21_551bf863.webp',
  'normal-Dough': '/assets/aistudio/6be0e12c04ffccf8b262a1c88d3e4424_cbc12780.webp',
  'normal-Lightning': '/assets/aistudio/d2debee523059f6d1797fc6915ef90a7_c9f09ea4.webp',
  'normal-T-Rex': '/assets/aistudio/2bbafcc5046d8012d79f84ae2c722758_4a002167.webp',
  'normal-Pain': '/assets/aistudio/5d7e2460a04f4eac3b630887325acc3f_06b15a76.webp',
  'normal-Gravity': '/assets/aistudio/2120ee8549f58961de6a6423c1d97a2b_12226c3c.webp',
  'normal-Mammoth': '/assets/aistudio/71de115cefb446ed83ffebd9501f7289_f7e3daa2.webp',
  'normal-Spirit': '/assets/aistudio/dc45dc50abe6313d244b6475ada121f7_76fdb919.webp',
  'normal-Portal': '/assets/aistudio/43f3550344fbf1a39d575e59607b68df_1f9f4a7e.webp',
  'normal-Buddha': '/assets/aistudio/c71b46da1bffcd3edf5d87d076c62f60_09845295.webp',
  'normal-Shadow': '/assets/aistudio/d7adcce4c04ecd0b5e0fab81ebcdfb45_e1e4a213.webp',
  'normal-Blizzard': '/assets/aistudio/fa62f3569e90c38b5aefeee6fc2af9ce_fe3e1d6f.webp',
  'normal-Phoenix': '/assets/aistudio/3ae990df723d5aa594dc38efe17c9449_b6f7f629.webp',
  'normal-Sound': '/assets/aistudio/c5c55070930002f96c5323f422d594c5_5b93c6f4.webp',
  'normal-Creation': '/assets/aistudio/5263bc08c5d387929a70e02a213d2569_0e7e2a42.webp',
  'normal-Spider': '/assets/aistudio/097667a1ba899a33e72829064078d9cb_d6a8b5ae.webp',
  'normal-Love': '/assets/aistudio/62c0097ada165fca0583a5de68bee66e_dfa3474b.webp',
  'normal-Magma': '/assets/aistudio/60c4318d4bf31ee5452bbe190ed91aec_f8411bc0.webp',
  'normal-Quake': '/assets/aistudio/3f300a7cee2e011bbf6ddbf0acc93440_04014865.webp',
  'normal-Diamond': '/assets/aistudio/9f1c3cd85339a179dd6cfe90e5ed9485_ac5f1980.webp',
  'normal-Light': '/assets/aistudio/dd3d0167f048a64e9b29f1c2329e8fcc_3add4d90.webp',
  'normal-Ghost': '/assets/aistudio/913d6aa9b705951045458b9cb1eb2eb8_b1dbb094.webp',
  'normal-Eagle': '/assets/aistudio/8ebe1c3766f045be45d3811c970b2db5_1b8a2562.webp',
  'normal-Rubber': '/assets/aistudio/a0be6406604bd66a51eb8f033acff41e_b0497240.webp',
  'normal-Ice': '/assets/aistudio/ce0e945435f86438a3da6aa87efffaac_20c27eec.webp',
  'normal-Sand': '/assets/aistudio/ac72dadf8e797024935a01c828475cd2_642b6f39.webp',
  'normal-Dark': '/assets/aistudio/d0ccc7803d9a10384cf20fa33a1e6a9b_f13c7b69.webp',
  'normal-Flame': '/assets/aistudio/054666a10f0fe62537f5fdd407c69e97_9ae3eae4.webp',
  'normal-Spike': '/assets/aistudio/df52cd2d63183e86170b2f11b68f108d_08ec4d6e.webp',
  'normal-Smoke': '/assets/aistudio/7b86ae5da4fd880e5aaff85cca2bfa08_a3a1ee6e.webp',
  'normal-Bomb': '/assets/aistudio/3cb952a84c4d20feb26b80707c6b0f17_1fc7b3c4.webp',
  'normal-Spring': '/assets/aistudio/ccfda2c690bffd49f074fe149bc2df2b_c80225df.webp',
  'normal-Blade': '/assets/aistudio/a3de35a531fe40d2af9c2958846ebf6b_352ad6a4.webp',
  'normal-Spin': '/assets/aistudio/ae64c9c949c84f2d645fcae94da81902_49eb439f.webp',
  'normal-Rocket': '/assets/aistudio/4cee3cbbf5a5d24b84c5ad1cf540de04_96d4c6b2.webp',

  // Mutated Fruits (4 / 4)
  'mutated-Empyrean': '/assets/aistudio/fed7ecb544feb3a8179983c476f88c75_4f11e544.webp',
  'mutated-Fiend': '/assets/aistudio/c1444002375a4b37d47f24a079eeb78e_40b617c5.webp',
  'mutated-Werewolf': '/assets/aistudio/a9140c1958425fb85780bd451e6594dc_957e5a47.webp',
  'mutated-Hellfire-Gas': '/assets/aistudio/704048946858c0811d96340d4797fba4_e201005d.webp',

  // Tradable Skins (35 / 40)
  'skin-Dragon-Ember': '/assets/aistudio/4b24044ed040477ff153135f8e1ff57d_c1a55182.webp',
  'skin-Dragon-Frostbound': '/assets/aistudio/bbf31cc36ea808e5f4f35762d64e933f_4439330b.webp',
  'skin-Pain-Sadness': '/assets/aistudio/1ec890e70435781448b1c47bf093abb5_e0734da7.webp',
  'skin-Pain-Torment': '/assets/aistudio/aa6d24163bd1745f6d36c2ff7de791ed_12ffa7d3.webp',
  'skin-Pain-Frustration': '/assets/aistudio/393166fbdf30872de9a2b856fd62cdb6_27a59811.webp',
  'skin-Pain-Celestial': '/assets/aistudio/e1ac0dcbb727a9d56c68a10c46f02dc0_6c95257e.webp',
  'skin-Pain-Super-Spirit': '/assets/aistudio/a45e3748def634bff5c1bb0ccb0c0060_89d3bbdf.webp',
  'skin-Lightning-Purple': '/assets/aistudio/ee6c4f0b3247a253784c6a77d17167f3_7636d4ae.webp',
  'skin-Lightning-Yellow': '/assets/aistudio/b4a637c2f4de202077153f3e8bc94fd3_744ab75d.webp',
  'skin-Lightning-Green': '/assets/aistudio/42d22caa11ddac1b4d7a203d11dd5322_0db33f08.webp',
  'skin-Lightning-Red': '/assets/aistudio/e9230e4e99eeb9d77198dbe5ace5dbc2_db83ec02.webp',
  'skin-Diamond-Emerald': '/assets/aistudio/20fde4c7f57cd6f52c44d658596591d3_cea935b8.webp',
  'skin-Diamond-Rose-Quartz': '/assets/aistudio/d0182f70031700172aebcf762482fb24_3dcf390b.webp',
  'skin-Diamond-Topaz': '/assets/aistudio/8be4b53680bf260e320cf3d9c47a6431_1e917a61.webp',
  'skin-Diamond-Ruby': '/assets/aistudio/3301204e6135500c2348946c0176c75f_fb3180bb.webp',
  'skin-Eagle-Glacier': '/assets/aistudio/58122e043fa08cddd8ac4564effd023b_d6fb4fa3.webp',
  'skin-Eagle-Requiem': '/assets/aistudio/f0a90bf7702c6b4fe783f4a62c0a14b7_9059d361.webp',
  'skin-Eagle-Matrix': '/assets/aistudio/62f87064d2b3735ea55f9885dd6d96fa_115f2495.webp',
  'skin-Bomb-Nuclear': '/assets/aistudio/ff21d695d1a1ff4db8addd8d870a048a_0e77e550.webp',
  'skin-Bomb-Thermite': '/assets/aistudio/8ad5bce9d4969394e31e77589302a753_4d163a38.webp',
  'skin-Bomb-Azura': '/assets/aistudio/4c99a07ed67be85de09cd36868a3235b_7d84b889.webp',
  'skin-Bomb-Celebration': '/assets/aistudio/c37cd11fdcf1fb77d966d737a54c4648_1f92b554.webp',
  'skin-Portal-Divine': '/assets/aistudio/d65f47eaea34cf5f802024b179ba7ba4_266e9636.webp',
  'skin-Portal-Daydream': '/assets/aistudio/b6c4a7561129819faf56df5ba081c170_de73b011.webp',
  'skin-Venom-Ravenous': '/assets/aistudio/436f0dc35e159c37dcf74d3b05636961_e584209a.webp',
  'skin-Magnet-Arcsteel': '/assets/aistudio/013089b920afe6b3b4464d19d8e454c1_f9e953b9.webp',
  'skin-Tiger-Snow-Leopard': '/assets/aistudio/43673efca713ca77576a0dca4715c09c_69078b16.webp',
  'skin-Gravity-Starlight': '/assets/aistudio/3a5c964d4711947e04c477c4e943abff_b3374101.webp',
  'skin-Ghost-Scarlet': '/assets/aistudio/c9843a8f855d19a9c4b1cd82c718420e_8a5ce1e7.webp',
  'skin-Dark-Sundown': '/assets/aistudio/cad3f83a7b7f2bafcc75fc9dc07d3cee_f4c7e7a4.webp',
  'skin-Ice-Moonstone': '/assets/aistudio/82f99eb7f9be10df65ac78b2b3d6c9a1_51d8797f.webp',
  'skin-Blade-Lime': '/assets/aistudio/608409944447e20584b0fdf183de7c73_5ca55a87.webp',
  'skin-Rocket-Bluesteel': '/assets/aistudio/36d9d88b190565d5ca9bf01169e31741_b2ee2db1.webp',
  'skin-Empyrean-Galaxy': '/assets/aistudio/bb04e782e4e209c3bdd3abb8710da6fe_830346cd.webp',
  'skin-Fiend-Runic': '/assets/aistudio/8221c446c92b07eedcafd2adb99d34df_fb0fd056.webp',
};

export function resolveFruitImage(
  docId: string,
  uploadedImages?: Record<string, string>
): string | undefined {
  const custom = uploadedImages?.[`fruit-${docId}`];
  if (isSafeImageDataUrl(custom)) return custom;
  return DEFAULT_FRUIT_IMAGES[docId];
}

export function hasCustomFruitImage(
  docId: string,
  uploadedImages?: Record<string, string>
): boolean {
  return isSafeImageDataUrl(uploadedImages?.[`fruit-${docId}`]);
}

export function hasDefaultFruitImage(docId: string): boolean {
  return Boolean(DEFAULT_FRUIT_IMAGES[docId]);
}
