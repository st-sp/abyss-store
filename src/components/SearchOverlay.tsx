import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpLeft, ArrowUpRight, Search, X } from 'lucide-react';
import { CATALOG_ITEMS, type CatalogItem } from '../data/catalog';
import { COPY, type Lang } from '../data/translations';

interface SearchOverlayProps {
  open: boolean;
  lang: Lang;
  items?: CatalogItem[];
  onClose: () => void;
  onSelect: (item: CatalogItem) => void;
}

export function SearchOverlay({
  open,
  lang,
  items = CATALOG_ITEMS,
  onClose,
  onSelect,
}: SearchOverlayProps) {
  const t = COPY[lang];
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      setQuery('');
    }
  }, [open]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items.slice(0, 6);
    return items.filter(
      (item) =>
        item.titleAr.toLowerCase().includes(q) ||
        item.titleEn.toLowerCase().includes(q) ||
        item.shortAr.toLowerCase().includes(q) ||
        item.shortEn.toLowerCase().includes(q)
    );
  }, [query, items]);

  if (!open) return null;

  const Arrow = lang === 'ar' ? ArrowUpLeft : ArrowUpRight;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/60 p-3 pt-16 backdrop-blur-sm sm:p-6 sm:pt-24"
      role="dialog"
      aria-modal="true"
      aria-label={t.searchAria}
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-3xl border border-[#0A1F5C]/15 bg-white text-[#0A1533] shadow-2xl dark:border-white/15 dark:bg-[#081024] dark:text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3 dark:border-white/10">
          <Search className="h-5 w-5 shrink-0 text-slate-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchPlaceholder}
            className="h-10 flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[60vh] overflow-y-auto p-2">
          {results.length === 0 ? (
            <div className="space-y-3 py-10 text-center">
              <p className="text-sm text-slate-500 dark:text-slate-400">{t.noSearchResults}</p>
              <button
                type="button"
                onClick={() => setQuery('')}
                className="text-xs font-semibold text-[#0A1F5C] underline dark:text-sky-300"
              >
                {t.clearSearch}
              </button>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-white/5">
              {results.map((item) => {
                const title = lang === 'ar' ? item.titleAr : item.titleEn;
                const cat = t.services;
                return (
                  <li key={item.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onSelect(item);
                      }}
                      className="flex w-full items-center justify-between gap-3 rounded-xl px-3 py-3 text-start transition-colors hover:bg-slate-50 dark:hover:bg-white/5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold">{title}</p>
                        <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                          {cat} · {lang === 'ar' ? item.deliveryAr : item.deliveryEn}
                        </p>
                      </div>
                      <Arrow className="h-4 w-4 shrink-0 text-slate-400" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
