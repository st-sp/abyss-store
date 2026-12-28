import React, { useMemo, useState } from 'react';
import { Clock } from 'lucide-react';
import { resolveServiceImage, type CatalogItem } from '../data/catalog';
import { findPaymentFruitByDocId } from '../data/fruits';
import { resolveFruitImage } from '../data/fruitImages';
import { resolveSlotAlt, type ImageAltMeta } from '../data/mediaSlots';
import type { Lang } from '../data/translations';
import type { FruitSetting } from './AdminDashboard';

export type FightingStyleOption = 'unlock' | 'mastery';

interface FightingStyleCardProps {
  index: number;
  item: CatalogItem;
  lang: Lang;
  uploadedImages: Record<string, string>;
  imageAltMap?: Record<string, ImageAltMeta>;
  fruitSettings: Record<string, FruitSetting>;
  onSelect: (item: CatalogItem) => void;
  onOrder: (item: CatalogItem, initialNote?: string) => void;
}

export function FightingStyleCard({
  index,
  item,
  lang,
  uploadedImages,
  imageAltMap,
  fruitSettings,
  onSelect,
  onOrder,
}: FightingStyleCardProps) {
  const [selectedOption, setSelectedOption] = useState<FightingStyleOption>('unlock');

  const isAr = lang === 'ar';
  const title = isAr ? item.titleAr : item.titleEn;
  const short = isAr ? item.shortAr : item.shortEn;
  const delivery = isAr ? item.deliveryAr : item.deliveryEn;
  const reqs = isAr ? item.requirementsAr : item.requirementsEn;
  const imageSrc = resolveServiceImage(item, uploadedImages);
  const imageAlt = resolveSlotAlt(
    item.id,
    lang,
    imageAltMap,
    isAr
      ? `صورة أسلوب القتال ${item.titleAr} من Blox Fruits`
      : `${item.titleEn} fighting style from Blox Fruits`
  );

  const minFruitCount = Math.max(1, item.requiredFruitCount || 1);

  const configuredFruits = useMemo(() => {
    const uniqueDocIds = Array.from(
      new Set([...(item.requiredFruitKeys || []), ...(item.acceptedFruitKeys || [])])
    );
    return uniqueDocIds
      .map((docId) => ({
        docId,
        meta: findPaymentFruitByDocId(docId),
        img: resolveFruitImage(docId, uploadedImages),
        tradable: fruitSettings[docId]?.tradable ?? true,
        required: item.requiredFruitKeys.includes(docId),
      }))
      .filter((f) => f.meta && f.tradable && Boolean(f.img));
  }, [item.requiredFruitKeys, item.acceptedFruitKeys, uploadedImages, fruitSettings]);

  const previewFruits = configuredFruits.slice(0, 5);
  const extraFruitCount = Math.max(0, configuredFruits.length - previewFruits.length);

  const handleOrderClick = () => {
    const optionNote =
      selectedOption === 'unlock'
        ? isAr
          ? `الخيار المطلوب: الحصول على الأسلوب (${title})`
          : `Selected option: Get Fighting Style (${title})`
        : isAr
          ? `الخيار المطلوب: رفع الـ Mastery (${title})`
          : `Selected option: Level Mastery (${title})`;
    onOrder(item, optionNote);
  };

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border-2 border-[#0A1F5C]/18 bg-white/92 backdrop-blur-md transition-all duration-200 hover:border-[#0A1F5C]/35 hover:shadow-lg hover:shadow-[#0A1F5C]/10 dark:border-white/18 dark:bg-white/[0.06] dark:hover:border-white/30 dark:hover:shadow-black/50">
      {/* Square 1:1 Image Slot or Store-colored Name Fallback */}
      <button
        type="button"
        onClick={() => onSelect(item)}
        className="relative flex aspect-square w-full items-center justify-center overflow-hidden bg-[#0A1F5C] p-5 text-start"
      >
        {imageSrc ? (
          <img
            src={imageSrc}
            alt={imageAlt}
            className="h-full w-full object-contain drop-shadow-[0_10px_22px_rgba(0,0,0,0.4)] transition-transform duration-300 hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#0A1F5C] via-[#13328A] to-[#061233] px-4 text-center">
            <span className="text-xl font-extrabold leading-snug text-white sm:text-2xl">
              {title}
            </span>
          </div>
        )}
      </button>

      {/* Body */}
      <div className="flex flex-1 flex-col gap-3.5 p-5">
        {/* Index, Name & Short Description */}
        <button
          type="button"
          onClick={() => onSelect(item)}
          className="space-y-1.5 text-start"
        >
          <div className="flex items-center gap-2">
            <span className="text-sm font-extrabold text-[#0A1F5C] tabular-nums dark:text-sky-300">
              {index}.
            </span>
            <h4 className="text-lg font-extrabold text-[#0A1533] transition-colors hover:text-[#0A1F5C] dark:text-white dark:hover:text-sky-300">
              {title}
            </h4>
          </div>
          <p className="text-xs leading-relaxed text-slate-600 sm:text-sm dark:text-slate-300">
            {short}
          </p>
        </button>

        {/* Requirements */}
        {reqs.length > 0 && (
          <div className="space-y-1.5 rounded-xl border border-[#0A1F5C]/10 bg-[#F5F8FD]/85 p-3 dark:border-white/10 dark:bg-white/[0.04]">
            <p className="text-[11px] font-bold text-[#0A1533] dark:text-white">
              {isAr ? 'المتطلبات:' : 'Requirements:'}
            </p>
            <ul className="space-y-1 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
              {reqs.map((req, idx) => (
                <li key={idx} className="flex items-start gap-1.5">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0A1F5C] dark:bg-sky-300" />
                  <span>{req}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Duration & Payment Fruits */}
        <div className="space-y-2 text-xs">
          <div className="flex items-center justify-between gap-2 text-slate-700 dark:text-slate-200">
            <span className="inline-flex items-center gap-1.5 font-bold text-[#0A1533] dark:text-white">
              <Clock className="h-3.5 w-3.5 shrink-0 text-[#0A1F5C] dark:text-sky-300" />
              {isAr ? 'المدة:' : 'Duration:'}
            </span>
            <span className="font-medium tabular-nums">{delivery}</span>
          </div>

          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-bold text-[#0A1533] dark:text-white">
                {isAr ? 'فواكه الدفع:' : 'Payment fruits:'}
              </span>
              <span className="text-[11px] font-medium text-slate-600 tabular-nums dark:text-slate-300">
                {configuredFruits.length > 0
                  ? isAr
                    ? `${minFruitCount} على الأقل (${configuredFruits.length} محددة)`
                    : `Min ${minFruitCount} (${configuredFruits.length} listed)`
                  : isAr
                    ? `${minFruitCount} على الأقل (أي فاكهة مقبولة)`
                    : `Min ${minFruitCount} (any tradable fruit)`}
              </span>
            </div>

            {previewFruits.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {previewFruits.map((fruit) => (
                  <div
                    key={fruit.docId}
                    title={fruit.meta!.name}
                    className={`h-7 w-7 overflow-hidden rounded-lg bg-[#0A1F5C] p-0.5 ring-1 ${
                      fruit.required ? 'ring-sky-400' : 'ring-[#0A1F5C]/20 dark:ring-white/20'
                    }`}
                  >
                    <img
                      src={fruit.img}
                      alt={fruit.meta!.name}
                      className="h-full w-full object-contain"
                    />
                  </div>
                ))}
                {extraFruitCount > 0 && (
                  <span className="text-[11px] font-bold text-[#0A1F5C] tabular-nums dark:text-sky-300">
                    +{extraFruitCount}
                  </span>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Two Service Options: Unlock or Level Mastery */}
        <div className="space-y-2 border-t border-slate-100 pt-3 dark:border-white/10">
          <div
            role="radiogroup"
            aria-label={isAr ? `خيارات ${title}` : `${title} options`}
            className="grid grid-cols-1 gap-2 sm:grid-cols-2"
          >
            <button
              type="button"
              role="radio"
              aria-checked={selectedOption === 'unlock'}
              onClick={() => setSelectedOption('unlock')}
              className={`flex h-10 items-center justify-center rounded-xl border px-3 text-xs font-bold transition-colors ${
                selectedOption === 'unlock'
                  ? 'border-[#0A1F5C] bg-[#0A1F5C] text-white dark:border-white dark:bg-white dark:text-[#0A1F5C]'
                  : 'border-[#0A1F5C]/20 bg-white/90 text-[#0A1533] hover:border-[#0A1F5C]/45 dark:border-white/15 dark:bg-white/[0.04] dark:text-slate-200 dark:hover:border-white/35'
              }`}
            >
              {isAr ? 'الحصول على الأسلوب' : 'Get Style'}
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={selectedOption === 'mastery'}
              onClick={() => setSelectedOption('mastery')}
              className={`flex h-10 items-center justify-center rounded-xl border px-3 text-xs font-bold transition-colors ${
                selectedOption === 'mastery'
                  ? 'border-[#0A1F5C] bg-[#0A1F5C] text-white dark:border-white dark:bg-white dark:text-[#0A1F5C]'
                  : 'border-[#0A1F5C]/20 bg-white/90 text-[#0A1533] hover:border-[#0A1F5C]/45 dark:border-white/15 dark:bg-white/[0.04] dark:text-slate-200 dark:hover:border-white/35'
              }`}
            >
              {isAr ? 'رفع الـ Mastery' : 'Level Mastery'}
            </button>
          </div>

          <div className="mt-auto flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => onSelect(item)}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-[#0A1F5C]/20 px-4 text-xs font-semibold text-[#0A1F5C] transition-colors hover:bg-[#F2F6FC] dark:border-white/20 dark:text-sky-200 dark:hover:bg-white/10"
            >
              {isAr ? 'التفاصيل' : 'Details'}
            </button>
            <button
              type="button"
              onClick={handleOrderClick}
              className="inline-flex h-10 flex-1 items-center justify-center rounded-xl bg-[#0A1F5C] px-5 text-xs font-bold text-white transition-colors hover:bg-[#13328A] active:scale-[0.98] dark:bg-white dark:text-[#0A1F5C] dark:hover:bg-slate-100"
            >
              {isAr ? 'اطلب' : 'Order'}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
