import React, { useMemo, useState } from 'react';
import { ImageOff, Minus, Plus, Search, Trash2, X } from 'lucide-react';
import {
  PAYMENT_FRUITS,
  mapToOfferEntries,
  safeFruitDocId,
  totalOfferUnits,
  type OfferFruitType,
  type OfferMap,
} from '../data/fruits';
import { resolveFruitImage } from '../data/fruitImages';
import { resolveSlotAlt, type ImageAltMeta } from '../data/mediaSlots';
import type { Lang } from '../data/translations';
import type { FruitSetting } from './AdminDashboard';

interface FruitOfferPickerProps {
  lang: Lang;
  value: OfferMap;
  onChange: (next: OfferMap) => void;
  fruitSettings?: Record<string, FruitSetting>;
  uploadedImages?: Record<string, string>;
  imageAltMap?: Record<string, ImageAltMeta>;
  /** Safe fruit docIds accepted for the selected service. */
  acceptedFruitKeys?: string[];
  /** Safe fruit docIds required for the selected service. */
  requiredFruitKeys?: string[];
}

type PickerTab = 'all' | OfferFruitType;

export function FruitOfferPicker({
  lang,
  value,
  onChange,
  fruitSettings = {},
  uploadedImages = {},
  imageAltMap,
  acceptedFruitKeys = [],
  requiredFruitKeys = [],
}: FruitOfferPickerProps) {
  const hasServiceFilter = acceptedFruitKeys.length > 0 || requiredFruitKeys.length > 0;
  const [tab, setTab] = useState<PickerTab>('all');
  const [search, setSearch] = useState('');
  const [scopeOnlyService, setScopeOnlyService] = useState<boolean>(hasServiceFilter);

  const acceptedSet = useMemo(
    () => new Set([...acceptedFruitKeys, ...requiredFruitKeys]),
    [acceptedFruitKeys, requiredFruitKeys]
  );
  const requiredSet = useMemo(() => new Set(requiredFruitKeys), [requiredFruitKeys]);

  const selectedEntries = useMemo(() => mapToOfferEntries(value), [value]);
  const totalCount = useMemo(() => totalOfferUnits(selectedEntries), [selectedEntries]);
  const q = search.trim().toLowerCase();

  const isTradable = (docId: string) => fruitSettings[docId]?.tradable ?? true;
  const getFruitImg = (docId: string) => resolveFruitImage(docId, uploadedImages);

  // Show only tradable fruits that have an image (generated default or owner-uploaded override)
  const availableWithImages = useMemo(() => {
    return PAYMENT_FRUITS.filter((f) => isTradable(f.docId) && Boolean(getFruitImg(f.docId)));
  }, [fruitSettings, uploadedImages]);

  const filteredFruits = useMemo(() => {
    return availableWithImages
      .filter((f) => (tab === 'all' ? true : f.type === tab))
      .filter((f) =>
        scopeOnlyService && hasServiceFilter ? acceptedSet.has(f.docId) : true
      )
      .filter((f) => {
        if (!q) return true;
        return (
          f.name.toLowerCase().includes(q) ||
          (f.base && f.base.toLowerCase().includes(q)) ||
          (f.variant && f.variant.toLowerCase().includes(q))
        );
      })
      .sort((a, b) => {
        const aReq = requiredSet.has(a.docId) ? 1 : 0;
        const bReq = requiredSet.has(b.docId) ? 1 : 0;
        if (aReq !== bReq) return bReq - aReq;
        const aAcc = acceptedSet.has(a.docId) ? 1 : 0;
        const bAcc = acceptedSet.has(b.docId) ? 1 : 0;
        if (aAcc !== bAcc) return bAcc - aAcc;
        return 0;
      });
  }, [availableWithImages, tab, scopeOnlyService, hasServiceFilter, acceptedSet, requiredSet, q]);

  const updateQty = (key: string, delta: number) => {
    const docId = safeFruitDocId(key);
    if (!isTradable(docId) || !getFruitImg(docId)) return;
    const current = value[key] || 0;
    const nextQty = Math.max(0, Math.min(99, current + delta));
    const next = { ...value };
    if (nextQty === 0) delete next[key];
    else next[key] = nextQty;
    onChange(next);
  };

  const typeLabel = (type: OfferFruitType) =>
    type === 'normal'
      ? lang === 'ar'
        ? 'عادية'
        : 'Normal'
      : type === 'mutated'
        ? lang === 'ar'
          ? 'متحولة'
          : 'Mutated'
        : lang === 'ar'
          ? 'سكن'
          : 'Skin';

  return (
    <div className="space-y-3 rounded-2xl border border-[#0A1F5C]/15 bg-[#F6F9FE] p-3.5 dark:border-white/15 dark:bg-white/[0.03]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-[#0A1533] dark:text-white">
            {lang === 'ar' ? 'عرض الدفع بالفواكه' : 'Fruit Payment Offer'}
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {lang === 'ar'
              ? 'للدفع بالتبادل فقط — اختر فاكهة واحدة على الأقل.'
              : 'For trade payment only — select at least one item.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-bold tabular-nums text-[#0A1F5C] dark:text-sky-300">
            {lang === 'ar' ? `المختار: ${totalCount}` : `Selected: ${totalCount}`}
          </span>
          {totalCount > 0 && (
            <button
              type="button"
              onClick={() => onChange({})}
              aria-label={lang === 'ar' ? 'مسح الاختيار' : 'Clear offer'}
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200/60 hover:text-red-600 dark:hover:bg-white/10 dark:hover:text-red-400"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Selected Items Summary */}
      {selectedEntries.length > 0 && (
        <div className="space-y-1.5 rounded-xl border border-[#0A1F5C]/15 bg-white p-2.5 dark:border-white/10 dark:bg-[#060C1C]">
          <p className="text-[11px] font-bold text-[#0A1F5C] dark:text-sky-300">
            {lang === 'ar' ? 'ملخص المختار' : 'Selected Summary'}
          </p>
          <div className="flex flex-wrap gap-2">
            {selectedEntries.map((entry) => {
              const docId = safeFruitDocId(entry.key);
              const img = getFruitImg(docId);
              return (
                <div
                  key={entry.key}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-[#F6F9FE] py-1 pe-1.5 ps-1 text-[11px] font-semibold dark:border-white/10 dark:bg-white/5"
                >
                  {img && (
                    <img
                      src={img}
                      alt={resolveSlotAlt(`fruit-${docId}`, lang, imageAltMap, entry.name)}
                      className="h-5 w-5 rounded bg-[#0A1F5C] object-contain"
                    />
                  )}
                  <span className="tabular-nums" dir="ltr">
                    {entry.qty}× {entry.name}
                  </span>
                  <span className="text-[10px] font-normal text-slate-500 dark:text-slate-400">
                    ({typeLabel(entry.type)})
                  </span>
                  <button
                    type="button"
                    onClick={() => updateQty(entry.key, -entry.qty)}
                    aria-label={`Remove ${entry.name}`}
                    className="flex h-4 w-4 items-center justify-center rounded text-slate-400 hover:text-red-600"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Search + Service Filter Toggle */}
      <div className="flex flex-col gap-2">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 ltr:left-3 rtl:right-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={lang === 'ar' ? 'ابحث باسم الفاكهة أو السكن...' : 'Search fruit or skin...'}
            className="h-10 w-full rounded-xl border border-slate-200 bg-white text-xs outline-none focus:border-[#0A1F5C] ltr:pr-3 ltr:pl-9 rtl:pr-9 rtl:pl-3 dark:border-white/15 dark:bg-black/40 dark:focus:border-white"
          />
        </div>

        <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {(
            [
              { id: 'all', label: lang === 'ar' ? 'الكل' : 'All' },
              { id: 'normal', label: lang === 'ar' ? 'العادية' : 'Regular' },
              { id: 'mutated', label: lang === 'ar' ? 'المتحولة' : 'Mutated' },
              { id: 'skin', label: lang === 'ar' ? 'السكنات' : 'Skins' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`h-8 shrink-0 rounded-lg px-3 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                tab === item.id
                  ? 'bg-[#0A1F5C] text-white dark:bg-white dark:text-[#0A1F5C]'
                  : 'bg-white text-slate-600 ring-1 ring-slate-200 hover:text-[#0A1F5C] dark:bg-black/40 dark:text-slate-300 dark:ring-white/15'
              }`}
            >
              {item.label}
            </button>
          ))}

          {hasServiceFilter && (
            <button
              type="button"
              onClick={() => setScopeOnlyService((p) => !p)}
              className={`ms-auto h-8 shrink-0 rounded-lg px-3 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                scopeOnlyService
                  ? 'border border-[#0A1F5C] bg-[#EEF3FB] text-[#0A1F5C] dark:border-sky-300 dark:bg-sky-950/40 dark:text-sky-200'
                  : 'border border-slate-200 bg-white text-slate-600 dark:border-white/15 dark:bg-black/40 dark:text-slate-300'
              }`}
            >
              {scopeOnlyService
                ? lang === 'ar'
                  ? 'المقبولة للخدمة فقط'
                  : 'Service Fruits Only'
                : lang === 'ar'
                  ? 'عرض كل الفواكه'
                  : 'Show All Fruits'}
            </button>
          )}
        </div>
      </div>

      {/* Visual Image Grid */}
      <div className="max-h-80 overflow-y-auto rounded-xl border border-slate-200/80 bg-white p-2.5 dark:border-white/10 dark:bg-[#060C1C]">
        {availableWithImages.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-8 text-center">
            <ImageOff className="h-7 w-7 text-slate-400" />
            <p className="max-w-xs text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              {lang === 'ar'
                ? 'لا توجد فواكه متاحة للعرض حالياً. تظهر الفواكه تلقائياً هنا بعد رفع المالك لصورها من لوحة التحكم.'
                : 'No payment fruits are visible yet. Fruits appear here automatically once the store owner uploads their images in the Dashboard.'}
            </p>
          </div>
        ) : filteredFruits.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
            {lang === 'ar' ? 'لا توجد فواكه مطابقة.' : 'No matching fruits.'}
          </p>
        ) : (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
            {filteredFruits.map((fruit) => {
              const img = getFruitImg(fruit.docId)!;
              const qty = value[fruit.key] || 0;
              const isRequired = requiredSet.has(fruit.docId);
              return (
                <div
                  key={fruit.key}
                  className={`flex flex-col overflow-hidden rounded-xl border transition-colors ${
                    qty > 0
                      ? 'border-[#0A1F5C] bg-[#F2F6FC] dark:border-sky-300 dark:bg-sky-950/25'
                      : isRequired
                        ? 'border-amber-400/70 bg-amber-50/40 dark:border-amber-500/40 dark:bg-amber-950/15'
                        : 'border-slate-200 bg-white dark:border-white/10 dark:bg-[#0B142C]'
                  }`}
                >
                  <div className="aspect-square w-full overflow-hidden bg-[#0A1F5C] p-2">
                    <img
                      src={img}
                      alt={resolveSlotAlt(`fruit-${fruit.docId}`, lang, imageAltMap, fruit.name)}
                      className="h-full w-full object-contain drop-shadow-[0_6px_12px_rgba(0,0,0,0.35)]"
                    />
                  </div>
                  <div className="flex flex-1 flex-col gap-1.5 p-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[#0A1533] dark:text-white" dir="ltr">
                        {fruit.name}
                      </p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        {typeLabel(fruit.type)}
                        {isRequired
                          ? lang === 'ar'
                            ? ' · مطلوبة'
                            : ' · Required'
                          : ''}
                      </p>
                    </div>

                    <div className="mt-auto flex items-center justify-between gap-1 rounded-lg border border-slate-200 bg-white p-0.5 dark:border-white/15 dark:bg-black/40">
                      <button
                        type="button"
                        onClick={() => updateQty(fruit.key, -1)}
                        disabled={qty === 0}
                        aria-label={`- ${fruit.name}`}
                        className="flex h-7 w-7 items-center justify-center rounded-md text-slate-700 transition-colors hover:bg-slate-100 disabled:opacity-35 dark:text-slate-200 dark:hover:bg-white/10"
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </button>
                      <span className="min-w-[20px] text-center text-xs font-bold tabular-nums">
                        {qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateQty(fruit.key, 1)}
                        aria-label={`+ ${fruit.name}`}
                        className="flex h-7 w-7 items-center justify-center rounded-md bg-[#0A1F5C] text-white transition-colors hover:bg-[#13328A] dark:bg-white dark:text-[#0A1F5C]"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
