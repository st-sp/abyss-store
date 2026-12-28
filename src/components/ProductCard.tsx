import React from 'react';
import { ArrowUpLeft, ArrowUpRight } from 'lucide-react';
import { resolveServiceImage, type CatalogItem } from '../data/catalog';
import { resolveSlotAlt, type ImageAltMeta } from '../data/mediaSlots';
import { COPY, type Lang } from '../data/translations';

interface ProductCardProps {
  item: CatalogItem;
  lang: Lang;
  uploadedImages?: Record<string, string>;
  imageAltMap?: Record<string, ImageAltMeta>;
  onSelect: (item: CatalogItem) => void;
  compact?: boolean;
}

export function ProductCard({
  item,
  lang,
  uploadedImages,
  imageAltMap,
  onSelect,
  compact = false,
}: ProductCardProps) {
  const t = COPY[lang];
  const title = lang === 'ar' ? item.titleAr : item.titleEn;
  const short = lang === 'ar' ? item.shortAr : item.shortEn;
  const delivery = lang === 'ar' ? item.deliveryAr : item.deliveryEn;
  const Arrow = lang === 'ar' ? ArrowUpLeft : ArrowUpRight;
  const imageSrc = resolveServiceImage(item, uploadedImages);
  const imageAlt = resolveSlotAlt(
    item.id,
    lang,
    imageAltMap,
    lang === 'ar' ? `لقطة خدمة ${item.titleAr} من Blox Fruits` : `${item.titleEn} screenshot from Blox Fruits`
  );

  return (
    <article
      className={`group flex flex-col overflow-hidden rounded-2xl border border-[#0A1F5C]/12 bg-white/85 backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0A1F5C]/30 hover:shadow-lg hover:shadow-[#0A1F5C]/10 dark:border-white/12 dark:bg-white/[0.06] dark:hover:border-white/25 dark:hover:shadow-black/50 ${
        compact ? 'w-[258px] shrink-0 snap-start sm:w-[272px] lg:w-[280px]' : 'w-full'
      }`}
    >
      <button
        type="button"
        onClick={() => onSelect(item)}
        className="relative flex aspect-square w-full items-center justify-center overflow-hidden bg-[#0A1F5C] p-4 text-start"
      >
        {imageSrc ? (
          <img
            src={imageSrc}
            alt={imageAlt}
            className="h-full w-full object-contain drop-shadow-[0_10px_22px_rgba(0,0,0,0.4)] transition-transform duration-300 group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#0A1F5C] via-[#13328A] to-[#061233] px-4 text-center">
            <span className="text-base font-extrabold leading-snug text-white sm:text-lg">
              {title}
            </span>
          </div>
        )}
      </button>

      {/* Content */}
      <div className="flex flex-1 flex-col gap-3 p-4">
        <button
          type="button"
          onClick={() => onSelect(item)}
          className="space-y-1.5 text-start"
        >
          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <span>{t.services}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{delivery}</span>
          </div>
          <h3 className="text-base font-bold text-[#0A1533] transition-colors group-hover:text-[#0A1F5C] dark:text-white dark:group-hover:text-sky-300">
            {title}
          </h3>
          <p className="line-clamp-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {short}
          </p>
        </button>

        <div className="mt-auto flex items-center justify-between gap-3 border-t border-slate-100 pt-3 dark:border-white/10">
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {lang === 'ar' ? 'الدفع بالفواكه' : 'Fruit offer'}
          </span>
          <button
            type="button"
            onClick={() => onSelect(item)}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-[#0A1F5C] px-4 text-xs font-semibold whitespace-nowrap text-white transition-colors hover:bg-[#13328A] active:scale-[0.98] dark:bg-white dark:text-[#0A1F5C] dark:hover:bg-slate-100"
          >
            <span>{lang === 'ar' ? 'التفاصيل والطلب' : 'View & Order'}</span>
            <Arrow className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </article>
  );
}
