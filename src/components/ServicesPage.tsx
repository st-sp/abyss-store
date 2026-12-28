import React, { useMemo, useState } from 'react';
import {
  Anchor,
  ArrowLeft,
  ArrowRight,
  Clock,
  Compass,
  Crown,
  Flame,
  Search,
  Sword,
  TrendingUp,
  X,
} from 'lucide-react';
import {
  FIGHTING_STYLE_ORDER,
  RACE_ORDER,
  SEA_EVENT_ORDER,
  SERVICE_GROUPS,
  resolveServiceGroup,
  resolveServiceImage,
  type CatalogItem,
  type RaceOptionId,
  type ServiceGroupId,
} from '../data/catalog';
import { findPaymentFruitByDocId } from '../data/fruits';
import { resolveFruitImage } from '../data/fruitImages';
import { resolveSlotAlt, type ImageAltMeta } from '../data/mediaSlots';
import type { Lang } from '../data/translations';
import type { FruitSetting } from './AdminDashboard';
import { FightingStyleCard } from './FightingStyleCard';
import { RaceCard } from './RaceCard';

interface ServicesPageProps {
  lang: Lang;
  title: string;
  subtitle: string;
  items: CatalogItem[];
  uploadedImages: Record<string, string>;
  imageAltMap?: Record<string, ImageAltMeta>;
  fruitSettings: Record<string, FruitSetting>;
  onBackHome: () => void;
  onSelect: (item: CatalogItem) => void;
  onOrder: (item: CatalogItem, initialNote?: string, raceOptionId?: RaceOptionId) => void;
}

const GROUP_ICONS: Record<ServiceGroupId, React.ComponentType<{ className?: string }>> = {
  swords_weapons: Sword,
  fighting_styles: Flame,
  races: Crown,
  grinding_raids: TrendingUp,
  sea_bosses: Anchor,
};

export function ServicesPage({
  lang,
  title,
  subtitle,
  items,
  uploadedImages,
  imageAltMap,
  fruitSettings,
  onBackHome,
  onSelect,
  onOrder,
}: ServicesPageProps) {
  const [query, setQuery] = useState('');
  const BackIcon = lang === 'ar' ? ArrowRight : ArrowLeft;

  const trimmedQuery = query.trim().toLowerCase();

  // Filter items cleanly by search query without duplicating any service
  const filteredItems = useMemo(() => {
    if (!trimmedQuery) return items;
    return items.filter((item) => {
      const haystack = [
        item.titleAr,
        item.titleEn,
        item.shortAr,
        item.shortEn,
        item.detailsAr,
        item.detailsEn,
        ...item.requirementsAr,
        ...item.requirementsEn,
        ...(item.raidTypes || []),
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(trimmedQuery);
    });
  }, [items, trimmedQuery]);

  // Group into the 5 categories, hiding any category without active services
  const populatedGroups = useMemo(() => {
    const buckets = new Map<ServiceGroupId, CatalogItem[]>();
    const seenIds = new Set<string>();

    filteredItems.forEach((item) => {
      if (seenIds.has(item.id)) return;
      seenIds.add(item.id);
      const groupId = resolveServiceGroup(item);
      const list = buckets.get(groupId) || [];
      list.push(item);
      buckets.set(groupId, list);
    });

    return SERVICE_GROUPS.map((group) => {
      const groupItems = buckets.get(group.id) || [];
      if (group.id === 'sea_bosses') {
        const orderIndex = new Map(SEA_EVENT_ORDER.map((id, idx) => [id, idx]));
        groupItems.sort((a, b) => {
          const ia = orderIndex.has(a.id) ? orderIndex.get(a.id)! : 999;
          const ib = orderIndex.has(b.id) ? orderIndex.get(b.id)! : 999;
          return ia - ib;
        });
      } else if (group.id === 'fighting_styles') {
        const orderIndex = new Map(FIGHTING_STYLE_ORDER.map((id, idx) => [id, idx]));
        groupItems.sort((a, b) => {
          const ia = orderIndex.has(a.id) ? orderIndex.get(a.id)! : 999;
          const ib = orderIndex.has(b.id) ? orderIndex.get(b.id)! : 999;
          return ia - ib;
        });
      } else if (group.id === 'races') {
        const orderIndex = new Map(RACE_ORDER.map((id, idx) => [id, idx]));
        groupItems.sort((a, b) => {
          const ia = orderIndex.has(a.id) ? orderIndex.get(a.id)! : 999;
          const ib = orderIndex.has(b.id) ? orderIndex.get(b.id)! : 999;
          return ia - ib;
        });
      }
      return {
        ...group,
        items: groupItems,
      };
    }).filter((group) => group.items.length > 0);
  }, [filteredItems]);

  const scrollToGroup = (groupId: ServiceGroupId) => {
    document.getElementById(`cat-${groupId}`)?.scrollIntoView({
      behavior: 'smooth',
      block: 'start',
    });
  };

  return (
    <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
      {/* Page Header */}
      <div className="mb-6 border-b border-white/20 pb-5">
        <button
          type="button"
          onClick={onBackHome}
          className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-sky-200 hover:underline"
        >
          <BackIcon className="h-3.5 w-3.5" />
          <span>{lang === 'ar' ? 'العودة للرئيسية' : 'Back to Home'}</span>
        </button>
        <h1 className="text-2xl font-bold text-white sm:text-3xl">{title}</h1>
        <p className="mt-1 text-sm text-sky-100/90">{subtitle}</p>
      </div>

      {/* Top Search & Category Jump Buttons */}
      <div className="mb-8 space-y-4 rounded-2xl border border-white/25 bg-white/86 p-4 backdrop-blur-md sm:p-5 dark:border-white/12 dark:bg-white/[0.06]">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 ltr:left-3.5 rtl:right-3.5 dark:text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              lang === 'ar'
                ? 'ابحث عن خدمة (مثال: Dark Blade، الرايدات، Race V4، الليفايثن)...'
                : 'Search services (e.g. Dark Blade, Raids, Race V4, Leviathan)...'
            }
            aria-label={lang === 'ar' ? 'ابحث في الخدمات' : 'Search services'}
            className="h-11 w-full rounded-xl border border-[#0A1F5C]/15 bg-white/95 text-sm text-[#0A1533] placeholder:text-slate-400 outline-none transition-colors focus:border-[#0A1F5C] ltr:pr-10 ltr:pl-10 rtl:pr-10 rtl:pl-10 dark:border-white/15 dark:bg-black/40 dark:text-white dark:focus:border-sky-300"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label={lang === 'ar' ? 'مسح البحث' : 'Clear search'}
              className="absolute top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-[#0A1533] ltr:right-2.5 rtl:left-2.5 dark:text-slate-300 dark:hover:bg-white/10 dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {populatedGroups.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {populatedGroups.map((group) => {
              const Icon = GROUP_ICONS[group.id];
              return (
                <button
                  key={group.id}
                  type="button"
                  onClick={() => scrollToGroup(group.id)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#0A1F5C]/15 bg-white/90 px-3.5 text-xs font-semibold text-[#0A1F5C] transition-colors hover:border-[#0A1F5C]/40 hover:bg-[#EEF3FB] dark:border-white/15 dark:bg-white/[0.06] dark:text-sky-200 dark:hover:border-white/30 dark:hover:bg-white/10"
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{lang === 'ar' ? group.titleAr : group.titleEn}</span>
                  <span className="text-[11px] opacity-70 tabular-nums">({group.items.length})</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Category Boxes */}
      {populatedGroups.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#0A1F5C]/25 bg-white/84 px-6 py-14 text-center backdrop-blur-md dark:border-white/15 dark:bg-white/[0.05]">
          <Search className="mx-auto mb-3 h-8 w-8 text-[#0A1F5C]/65 dark:text-sky-300/75" />
          <p className="text-sm font-semibold text-[#0A1533] dark:text-white">
            {lang === 'ar'
              ? 'لا توجد خدمات مطابقة لبحثك حالياً.'
              : 'No services match your search right now.'}
          </p>
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="mt-4 inline-flex h-9 items-center rounded-xl bg-[#0A1F5C] px-4 text-xs font-semibold text-white dark:bg-white dark:text-[#0A1F5C]"
            >
              {lang === 'ar' ? 'إظهار جميع الخدمات' : 'Show all services'}
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-8">
          {populatedGroups.map((group) => {
            const Icon = GROUP_ICONS[group.id];
            return (
              <div
                key={group.id}
                id={`cat-${group.id}`}
                className="scroll-mt-24 rounded-3xl border border-[#0A1F5C]/15 bg-white/82 p-5 backdrop-blur-md sm:p-6 dark:border-white/15 dark:bg-white/[0.05]"
              >
                {/* Category Header */}
                <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#0A1F5C]/12 pb-4 dark:border-white/10">
                  <div className="flex items-start gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0A1F5C] text-white dark:bg-white/12 dark:text-sky-200 dark:ring-1 dark:ring-white/15">
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="text-lg font-extrabold tracking-tight text-[#0A1533] sm:text-xl dark:text-white">
                        {lang === 'ar' ? group.titleAr : group.titleEn}
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-600 sm:text-sm dark:text-slate-300">
                        {lang === 'ar' ? group.descAr : group.descEn}
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-semibold text-[#0A1F5C] tabular-nums dark:text-sky-300">
                    {lang === 'ar'
                      ? `${group.items.length} ${group.items.length === 1 ? 'خدمة' : 'خدمات'}`
                      : `${group.items.length} ${group.items.length === 1 ? 'service' : 'services'}`}
                  </span>
                </div>

                {/* Sea Events: each event in its own standalone framed box stacked vertically */}
                {group.id === 'sea_bosses' ? (
                  <div className="flex flex-col gap-4">
                    {group.items.map((item, idx) => (
                      <SeaEventCard
                        key={item.id}
                        index={idx + 1}
                        item={item}
                        lang={lang}
                        uploadedImages={uploadedImages}
                        imageAltMap={imageAltMap}
                        fruitSettings={fruitSettings}
                        onSelect={onSelect}
                        onOrder={(chosen) => onOrder(chosen)}
                      />
                    ))}
                  </div>
                ) : group.id === 'fighting_styles' ? (
                  /* Fighting Styles: 1 per row on mobile, 2 per row on desktop with Unlock/Mastery options */
                  <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                    {group.items.map((item, idx) => (
                      <FightingStyleCard
                        key={item.id}
                        index={idx + 1}
                        item={item}
                        lang={lang}
                        uploadedImages={uploadedImages}
                        imageAltMap={imageAltMap}
                        fruitSettings={fruitSettings}
                        onSelect={onSelect}
                        onOrder={onOrder}
                      />
                    ))}
                  </div>
                ) : group.id === 'races' ? (
                  /* Races: stacked standalone cards, image above text on mobile & beside text on desktop */
                  <div className="flex flex-col gap-5">
                    {group.items.map((item, idx) => (
                      <RaceCard
                        key={item.id}
                        index={idx + 1}
                        item={item}
                        lang={lang}
                        uploadedImages={uploadedImages}
                        imageAltMap={imageAltMap}
                        fruitSettings={fruitSettings}
                        onSelect={onSelect}
                        onOrder={onOrder}
                      />
                    ))}
                  </div>
                ) : (
                  /* Responsive Grid: 1 column on mobile, 3 columns on desktop */
                  <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                    {group.items.map((item) => (
                      <StandaloneServiceCard
                        key={item.id}
                        item={item}
                        lang={lang}
                        uploadedImages={uploadedImages}
                        imageAltMap={imageAltMap}
                        fruitSettings={fruitSettings}
                        onSelect={onSelect}
                        onOrder={(chosen) => onOrder(chosen)}
                      />
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}

interface StandaloneServiceCardProps {
  item: CatalogItem;
  lang: Lang;
  uploadedImages: Record<string, string>;
  imageAltMap?: Record<string, ImageAltMeta>;
  fruitSettings: Record<string, FruitSetting>;
  onSelect: (item: CatalogItem) => void;
  onOrder: (item: CatalogItem) => void;
}

function StandaloneServiceCard({
  item,
  lang,
  uploadedImages,
  imageAltMap,
  fruitSettings,
  onSelect,
  onOrder,
}: StandaloneServiceCardProps) {
  const title = lang === 'ar' ? item.titleAr : item.titleEn;
  const short = lang === 'ar' ? item.shortAr : item.shortEn;
  const delivery = lang === 'ar' ? item.deliveryAr : item.deliveryEn;
  const reqs = lang === 'ar' ? item.requirementsAr : item.requirementsEn;
  const imageSrc = resolveServiceImage(item, uploadedImages);
  const imageAlt = resolveSlotAlt(
    item.id,
    lang,
    imageAltMap,
    lang === 'ar' ? `لقطة خدمة ${item.titleAr} من Blox Fruits` : `${item.titleEn} screenshot from Blox Fruits`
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

  const previewFruits = configuredFruits.slice(0, 4);
  const extraFruitCount = Math.max(0, configuredFruits.length - previewFruits.length);

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-[#0A1F5C]/12 bg-white/90 backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0A1F5C]/30 hover:shadow-lg hover:shadow-[#0A1F5C]/10 dark:border-white/12 dark:bg-white/[0.06] dark:hover:border-white/25 dark:hover:shadow-black/50">
      {/* Square 1:1 Image */}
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
            <span className="text-base font-extrabold leading-snug text-white sm:text-lg">
              {title}
            </span>
          </div>
        )}
      </button>

      {/* Card Body */}
      <div className="flex flex-1 flex-col gap-3.5 p-4">
        {/* Name & Short Description */}
        <button
          type="button"
          onClick={() => onSelect(item)}
          className="space-y-1.5 text-start"
        >
          <h3 className="text-base font-extrabold text-[#0A1533] transition-colors hover:text-[#0A1F5C] dark:text-white dark:hover:text-sky-300">
            {title}
          </h3>
          <p className="text-xs leading-relaxed text-slate-600 sm:text-sm dark:text-slate-300">
            {short}
          </p>
        </button>

        {/* Requirements */}
        {reqs.length > 0 && (
          <div className="space-y-1.5 rounded-xl border border-[#0A1F5C]/10 bg-[#F5F8FD]/85 p-3 dark:border-white/10 dark:bg-white/[0.04]">
            <p className="text-[11px] font-bold text-[#0A1533] dark:text-white">
              {lang === 'ar' ? 'المتطلبات:' : 'Requirements:'}
            </p>
            <ul className="space-y-1 text-[11px] leading-relaxed text-slate-700 dark:text-slate-300">
              {reqs.slice(0, 3).map((req, idx) => (
                <li key={idx} className="flex items-start gap-1.5">
                  <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-[#0A1F5C] dark:bg-sky-300" />
                  <span>{req}</span>
                </li>
              ))}
              {reqs.length > 3 && (
                <li className="text-[10px] font-semibold text-[#0A1F5C] dark:text-sky-300">
                  {lang === 'ar'
                    ? `+${reqs.length - 3} متطلبات إضافية في التفاصيل`
                    : `+${reqs.length - 3} more in details`}
                </li>
              )}
            </ul>
          </div>
        )}

        {/* Duration & Payment Fruits */}
        <div className="space-y-2.5 text-xs">
          <div className="flex items-center justify-between gap-2 text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#0A1533] dark:text-white">
              <Clock className="h-3.5 w-3.5 text-[#0A1F5C] dark:text-sky-300" />
              {lang === 'ar' ? 'المدة:' : 'Duration:'}
            </span>
            <span className="font-medium tabular-nums">{delivery}</span>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-semibold text-[#0A1533] dark:text-white">
                {lang === 'ar' ? 'فواكه الدفع:' : 'Payment fruits:'}
              </span>
              <span className="text-[11px] font-medium text-slate-600 tabular-nums dark:text-slate-300">
                {configuredFruits.length > 0
                  ? lang === 'ar'
                    ? `${minFruitCount} على الأقل (${configuredFruits.length} محددة)`
                    : `Min ${minFruitCount} (${configuredFruits.length} listed)`
                  : lang === 'ar'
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

        {/* Action Buttons */}
        <div className="mt-auto flex items-center gap-2 border-t border-slate-100 pt-3 dark:border-white/10">
          <button
            type="button"
            onClick={() => onSelect(item)}
            className="inline-flex h-10 flex-1 items-center justify-center rounded-xl border border-[#0A1F5C]/20 px-3 text-xs font-semibold text-[#0A1F5C] transition-colors hover:bg-[#F2F6FC] dark:border-white/20 dark:text-sky-200 dark:hover:bg-white/10"
          >
            {lang === 'ar' ? 'التفاصيل' : 'Details'}
          </button>
          <button
            type="button"
            onClick={() => onOrder(item)}
            className="inline-flex h-10 flex-1 items-center justify-center rounded-xl bg-[#0A1F5C] px-4 text-xs font-bold text-white transition-colors hover:bg-[#13328A] active:scale-[0.98] dark:bg-white dark:text-[#0A1F5C] dark:hover:bg-slate-100"
          >
            {lang === 'ar' ? 'اطلب' : 'Order'}
          </button>
        </div>
      </div>
    </article>
  );
}

interface SeaEventCardProps extends StandaloneServiceCardProps {
  index: number;
}

function SeaEventCard({
  index,
  item,
  lang,
  uploadedImages,
  imageAltMap,
  fruitSettings,
  onSelect,
  onOrder,
}: SeaEventCardProps) {
  const title = lang === 'ar' ? item.titleAr : item.titleEn;
  const short = lang === 'ar' ? item.shortAr : item.shortEn;
  const delivery = lang === 'ar' ? item.deliveryAr : item.deliveryEn;
  const reqs = lang === 'ar' ? item.requirementsAr : item.requirementsEn;
  const requiredSea =
    (lang === 'ar' ? item.requiredSeaAr : item.requiredSeaEn) ||
    (lang === 'ar' ? 'البحر الثالث (Sea 3)' : 'Sea 3');
  const imageSrc = resolveServiceImage(item, uploadedImages);
  const imageAlt = resolveSlotAlt(
    item.id,
    lang,
    imageAltMap,
    lang === 'ar' ? `صورة حدث ${item.titleAr} من Blox Fruits` : `${item.titleEn} event screenshot from Blox Fruits`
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

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border-2 border-[#0A1F5C]/18 bg-white/92 backdrop-blur-md transition-all duration-200 hover:border-[#0A1F5C]/35 hover:shadow-lg hover:shadow-[#0A1F5C]/10 md:flex-row dark:border-white/18 dark:bg-white/[0.06] dark:hover:border-white/30 dark:hover:shadow-black/50">
      {/* Image: above text on mobile, beside text on desktop */}
      <button
        type="button"
        onClick={() => onSelect(item)}
        className="relative flex aspect-square w-full shrink-0 items-center justify-center overflow-hidden bg-[#0A1F5C] p-5 text-start md:w-56 lg:w-64"
      >
        {imageSrc ? (
          <img
            src={imageSrc}
            alt={imageAlt}
            className="h-full w-full object-contain drop-shadow-[0_10px_22px_rgba(0,0,0,0.4)] transition-transform duration-300 hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#0A1F5C] via-[#13328A] to-[#061233] px-4 text-center">
            <span className="text-lg font-extrabold leading-snug text-white">
              {title}
            </span>
          </div>
        )}
      </button>

      {/* Event Content */}
      <div className="flex flex-1 flex-col gap-3.5 p-5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <button
            type="button"
            onClick={() => onSelect(item)}
            className="space-y-1 text-start"
          >
            <div className="flex items-center gap-2">
              <span className="text-sm font-extrabold text-[#0A1F5C] tabular-nums dark:text-sky-300">
                {index}.
              </span>
              <h3 className="text-lg font-extrabold text-[#0A1533] transition-colors hover:text-[#0A1F5C] dark:text-white dark:hover:text-sky-300">
                {title}
              </h3>
            </div>
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {short}
            </p>
          </button>
        </div>

        {/* Required Sea & Duration */}
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
          <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#0A1F5C]/15 bg-[#F5F8FD] px-3 py-1.5 text-[#0A1533] dark:border-white/15 dark:bg-white/[0.06] dark:text-white">
            <Compass className="h-3.5 w-3.5 shrink-0 text-[#0A1F5C] dark:text-sky-300" />
            <span className="font-bold">
              {lang === 'ar' ? 'البحر المطلوب:' : 'Required Sea:'}
            </span>
            <span className="font-medium text-slate-700 dark:text-slate-200">{requiredSea}</span>
          </div>

          <div className="inline-flex items-center gap-1.5 text-slate-700 dark:text-slate-200">
            <Clock className="h-3.5 w-3.5 shrink-0 text-[#0A1F5C] dark:text-sky-300" />
            <span className="font-bold text-[#0A1533] dark:text-white">
              {lang === 'ar' ? 'المدة:' : 'Duration:'}
            </span>
            <span className="font-medium tabular-nums">{delivery}</span>
          </div>
        </div>

        {/* Requirements */}
        {reqs.length > 0 && (
          <div className="space-y-1.5 rounded-xl border border-[#0A1F5C]/10 bg-[#F5F8FD]/85 p-3 dark:border-white/10 dark:bg-white/[0.04]">
            <p className="text-[11px] font-bold text-[#0A1533] dark:text-white">
              {lang === 'ar' ? 'المتطلبات:' : 'Requirements:'}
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

        {/* Payment Fruits & Actions */}
        <div className="mt-auto flex flex-col gap-3 border-t border-slate-100 pt-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-white/10">
          <div className="space-y-1.5 text-xs">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="font-bold text-[#0A1533] dark:text-white">
                {lang === 'ar' ? 'فواكه الدفع:' : 'Payment fruits:'}
              </span>
              <span className="text-slate-600 tabular-nums dark:text-slate-300">
                {configuredFruits.length > 0
                  ? lang === 'ar'
                    ? `${minFruitCount} على الأقل (${configuredFruits.length} محددة)`
                    : `Min ${minFruitCount} (${configuredFruits.length} listed)`
                  : lang === 'ar'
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

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => onSelect(item)}
              className="inline-flex h-10 items-center justify-center rounded-xl border border-[#0A1F5C]/20 px-4 text-xs font-semibold text-[#0A1F5C] transition-colors hover:bg-[#F2F6FC] dark:border-white/20 dark:text-sky-200 dark:hover:bg-white/10"
            >
              {lang === 'ar' ? 'التفاصيل' : 'Details'}
            </button>
            <button
              type="button"
              onClick={() => onOrder(item)}
              className="inline-flex h-10 min-w-[110px] items-center justify-center rounded-xl bg-[#0A1F5C] px-5 text-xs font-bold text-white transition-colors hover:bg-[#13328A] active:scale-[0.98] dark:bg-white dark:text-[#0A1F5C] dark:hover:bg-slate-100"
            >
              {lang === 'ar' ? 'اطلب' : 'Order'}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
