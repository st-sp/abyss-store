import React, { useMemo, useState } from 'react';
import {
  Anchor,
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
import { resolveSlotAlt, type ImageAltMeta } from '../data/mediaSlots';
import type { Lang } from '../data/translations';
import type { FruitSetting } from './AdminDashboard';
import { FightingStyleCard } from './FightingStyleCard';
import { RaceCard } from './RaceCard';

interface HomeServicesSectionProps {
  lang: Lang;
  subtitle?: string;
  items: CatalogItem[];
  uploadedImages: Record<string, string>;
  imageAltMap?: Record<string, ImageAltMeta>;
  fruitSettings: Record<string, FruitSetting>;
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

export function HomeServicesSection({
  lang,
  subtitle,
  items,
  uploadedImages,
  imageAltMap,
  fruitSettings,
  onSelect,
  onOrder,
}: HomeServicesSectionProps) {
  const [selectedGroup, setSelectedGroup] = useState<'all' | ServiceGroupId>('all');
  const [query, setQuery] = useState('');

  const trimmedQuery = query.trim().toLowerCase();

  // Group all active services once without duplication (keeping exact SEA_EVENT_ORDER)
  const allPopulatedGroups = useMemo(() => {
    const buckets = new Map<ServiceGroupId, CatalogItem[]>();
    const seenIds = new Set<string>();

    items.forEach((item) => {
      if (seenIds.has(item.id)) return;
      seenIds.add(item.id);
      const groupId = resolveServiceGroup(item);
      const list = buckets.get(groupId) || [];
      list.push(item);
      buckets.set(groupId, list);
    });

    const seaOrderIndex = new Map(SEA_EVENT_ORDER.map((id, idx) => [id, idx]));
    const fsOrderIndex = new Map(FIGHTING_STYLE_ORDER.map((id, idx) => [id, idx]));
    const raceOrderIndex = new Map(RACE_ORDER.map((id, idx) => [id, idx]));

    return SERVICE_GROUPS.map((group) => {
      const groupItems = buckets.get(group.id) || [];
      if (group.id === 'sea_bosses') {
        groupItems.sort((a, b) => {
          const ia = seaOrderIndex.has(a.id) ? seaOrderIndex.get(a.id)! : 999;
          const ib = seaOrderIndex.has(b.id) ? seaOrderIndex.get(b.id)! : 999;
          return ia - ib;
        });
      } else if (group.id === 'fighting_styles') {
        groupItems.sort((a, b) => {
          const ia = fsOrderIndex.has(a.id) ? fsOrderIndex.get(a.id)! : 999;
          const ib = fsOrderIndex.has(b.id) ? fsOrderIndex.get(b.id)! : 999;
          return ia - ib;
        });
      } else if (group.id === 'races') {
        groupItems.sort((a, b) => {
          const ia = raceOrderIndex.has(a.id) ? raceOrderIndex.get(a.id)! : 999;
          const ib = raceOrderIndex.has(b.id) ? raceOrderIndex.get(b.id)! : 999;
          return ia - ib;
        });
      }
      return {
        ...group,
        items: groupItems,
      };
    }).filter((group) => group.items.length > 0);
  }, [items]);

  const totalCount = useMemo(
    () => allPopulatedGroups.reduce((sum, g) => sum + g.items.length, 0),
    [allPopulatedGroups]
  );

  // Apply category filter & search query
  const visibleGroups = useMemo(() => {
    return allPopulatedGroups
      .filter((group) => selectedGroup === 'all' || group.id === selectedGroup)
      .map((group) => {
        if (!trimmedQuery) return group;
        const matched = group.items.filter((item) => {
          const haystack = [
            item.titleAr,
            item.titleEn,
            item.shortAr,
            item.shortEn,
            item.detailsAr,
            item.detailsEn,
            group.titleAr,
            group.titleEn,
          ]
            .join(' ')
            .toLowerCase();
          return haystack.includes(trimmedQuery);
        });
        return { ...group, items: matched };
      })
      .filter((group) => group.items.length > 0);
  }, [allPopulatedGroups, selectedGroup, trimmedQuery]);

  if (allPopulatedGroups.length === 0) {
    return null;
  }

  return (
    <section
      id="services"
      className="relative scroll-mt-20 overflow-hidden bg-transparent"
    >
      <div className="relative mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
        {/* Section Heading */}
        <div className="mb-6 flex items-end justify-between gap-4 border-b border-white/20 pb-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white ring-1 ring-white/25">
              <Sword className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                {lang === 'ar' ? 'خدماتنا' : 'Our Services'}
              </h2>
              {subtitle && (
                <p className="mt-0.5 text-xs text-sky-100/90 sm:text-sm">
                  {subtitle}
                </p>
              )}
            </div>
          </div>
          <span className="shrink-0 text-xs font-semibold text-sky-100/90 tabular-nums">
            {lang === 'ar'
              ? `${totalCount} خدمة`
              : `${totalCount} services`}
          </span>
        </div>

        {/* Search & Category Filter Buttons */}
        <div className="mb-8 space-y-4 rounded-2xl border border-white/25 bg-white/86 p-4 backdrop-blur-md sm:p-5 dark:border-white/12 dark:bg-white/[0.06]">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500 ltr:left-3.5 rtl:right-3.5 dark:text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                lang === 'ar'
                  ? 'ابحث عن خدمة (مثال: Dark Blade، الرايدات، Race V4، Ship Raid)...'
                  : 'Search services (e.g. Dark Blade, Raids, Race V4, Ship Raid)...'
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

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedGroup('all')}
              className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition-colors ${
                selectedGroup === 'all'
                  ? 'bg-[#0A1F5C] text-white dark:bg-white dark:text-[#0A1F5C]'
                  : 'border border-[#0A1F5C]/15 bg-white/90 text-[#0A1F5C] hover:border-[#0A1F5C]/40 hover:bg-[#EEF3FB] dark:border-white/15 dark:bg-white/[0.06] dark:text-sky-200 dark:hover:border-white/30 dark:hover:bg-white/10'
              }`}
            >
              <span>{lang === 'ar' ? 'الكل' : 'All'}</span>
              <span className="text-[11px] opacity-75 tabular-nums">({totalCount})</span>
            </button>

            {allPopulatedGroups.map((group) => {
              const Icon = GROUP_ICONS[group.id];
              const active = selectedGroup === group.id;
              return (
                <button
                  key={group.id}
                  type="button"
                  onClick={() => setSelectedGroup(group.id)}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-[#0A1F5C] text-white dark:bg-white dark:text-[#0A1F5C]'
                      : 'border border-[#0A1F5C]/15 bg-white/90 text-[#0A1F5C] hover:border-[#0A1F5C]/40 hover:bg-[#EEF3FB] dark:border-white/15 dark:bg-white/[0.06] dark:text-sky-200 dark:hover:border-white/30 dark:hover:bg-white/10'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{lang === 'ar' ? group.titleAr : group.titleEn}</span>
                  <span className="text-[11px] opacity-75 tabular-nums">({group.items.length})</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Grouped Services */}
        {visibleGroups.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#0A1F5C]/25 bg-white/84 px-6 py-12 text-center backdrop-blur-md dark:border-white/15 dark:bg-white/[0.05]">
            <Search className="mx-auto mb-3 h-8 w-8 text-[#0A1F5C]/65 dark:text-sky-300/75" />
            <p className="text-sm font-semibold text-[#0A1533] dark:text-white">
              {lang === 'ar'
                ? 'لا توجد خدمات مطابقة لبحثك حالياً.'
                : 'No services match your search right now.'}
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setSelectedGroup('all');
              }}
              className="mt-4 inline-flex h-9 items-center rounded-xl bg-[#0A1F5C] px-4 text-xs font-semibold text-white dark:bg-white dark:text-[#0A1F5C]"
            >
              {lang === 'ar' ? 'إظهار جميع الخدمات' : 'Show all services'}
            </button>
          </div>
        ) : (
          <div className="space-y-8">
            {visibleGroups.map((group) => {
              const Icon = GROUP_ICONS[group.id];
              return (
                <div
                  key={group.id}
                  id={`home-cat-${group.id}`}
                  className="scroll-mt-24 rounded-3xl border border-[#0A1F5C]/15 bg-white/82 p-5 backdrop-blur-md sm:p-6 dark:border-white/15 dark:bg-white/[0.05]"
                >
                  {/* Group Heading */}
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#0A1F5C]/12 pb-3.5 dark:border-white/10">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0A1F5C] text-white dark:bg-white/12 dark:text-sky-200 dark:ring-1 dark:ring-white/15">
                        <Icon className="h-5 w-5" />
                      </div>
                      <h3 className="text-lg font-extrabold tracking-tight text-[#0A1533] sm:text-xl dark:text-white">
                        {lang === 'ar' ? group.titleAr : group.titleEn}
                      </h3>
                    </div>
                    <span className="text-xs font-semibold text-[#0A1F5C] tabular-nums dark:text-sky-300">
                      {lang === 'ar'
                        ? `${group.items.length} ${group.items.length === 1 ? 'خدمة' : 'خدمات'}`
                        : `${group.items.length} ${group.items.length === 1 ? 'service' : 'services'}`}
                    </span>
                  </div>

                  {/* Fighting Styles: 1 per row on mobile, 2 per row on desktop with Unlock/Mastery options */}
                  {group.id === 'fighting_styles' ? (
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
                    /* 1 card per row on mobile, 3 cards per row on desktop */
                    <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
                      {group.items.map((item) => (
                        <HomeServiceCard
                          key={item.id}
                          item={item}
                          lang={lang}
                          uploadedImages={uploadedImages}
                          imageAltMap={imageAltMap}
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
      </div>
    </section>
  );
}

interface HomeServiceCardProps {
  item: CatalogItem;
  lang: Lang;
  uploadedImages: Record<string, string>;
  imageAltMap?: Record<string, ImageAltMeta>;
  onSelect: (item: CatalogItem) => void;
  onOrder: (item: CatalogItem) => void;
}

function HomeServiceCard({
  item,
  lang,
  uploadedImages,
  imageAltMap,
  onSelect,
  onOrder,
}: HomeServiceCardProps) {
  const title = lang === 'ar' ? item.titleAr : item.titleEn;
  const short = lang === 'ar' ? item.shortAr : item.shortEn;
  const imageSrc = resolveServiceImage(item, uploadedImages);
  const imageAlt = resolveSlotAlt(
    item.id,
    lang,
    imageAltMap,
    lang === 'ar' ? `صورة خدمة ${item.titleAr} من Blox Fruits` : `${item.titleEn} screenshot from Blox Fruits`
  );

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-[#0A1F5C]/12 bg-white/90 backdrop-blur-md transition-all duration-200 hover:-translate-y-0.5 hover:border-[#0A1F5C]/30 hover:shadow-lg hover:shadow-[#0A1F5C]/10 dark:border-white/12 dark:bg-white/[0.06] dark:hover:border-white/25 dark:hover:shadow-black/50">
      {/* Square 1:1 Image or Store-colored Name Fallback */}
      <button
        type="button"
        onClick={() => onSelect(item)}
        className="relative flex aspect-square w-full items-center justify-center overflow-hidden bg-[#0A1F5C] p-5 text-start"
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

      {/* Card Body: Name, Short Description, Order Button */}
      <div className="flex flex-1 flex-col gap-3 p-4">
        <button
          type="button"
          onClick={() => onSelect(item)}
          className="space-y-1.5 text-start"
        >
          <h4 className="text-base font-extrabold text-[#0A1533] transition-colors group-hover:text-[#0A1F5C] dark:text-white dark:group-hover:text-sky-300">
            {title}
          </h4>
          <p className="line-clamp-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
            {short}
          </p>
        </button>

        <div className="mt-auto pt-2">
          <button
            type="button"
            onClick={() => onOrder(item)}
            className="inline-flex h-10 w-full items-center justify-center rounded-xl bg-[#0A1F5C] px-4 text-xs font-bold text-white transition-colors hover:bg-[#13328A] active:scale-[0.98] dark:bg-white dark:text-[#0A1F5C] dark:hover:bg-slate-100"
          >
            {lang === 'ar' ? 'اطلب' : 'Order'}
          </button>
        </div>
      </div>
    </article>
  );
}
