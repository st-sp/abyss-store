import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  ImageOff,
  Images,
  Save,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import type { CatalogItem } from '../data/catalog';
import {
  buildAllMediaSlots,
  matchFilenameToMediaSlot,
  resolveEffectiveSlotImage,
  resolveUploadedImage,
  type ImageAltMeta,
  type MediaSlot,
  type MediaSlotGroup,
} from '../data/mediaSlots';
import type { Lang } from '../data/translations';
import { processUploadedImage } from '../lib/imageUpload';

interface BulkMediaResult {
  filename: string;
  status: 'uploaded' | 'unmatched' | 'error';
  matchedLabel?: string;
  matchedSlotId?: string;
  reason?: string;
  pendingDataUrl?: string;
  sizeNote?: string;
}

interface MediaLibraryTabProps {
  lang: Lang;
  items: CatalogItem[];
  uploadedImages: Record<string, string>;
  imageAltMap: Record<string, ImageAltMeta>;
  onUploadImage: (id: string, dataUrl: string, altMeta?: ImageAltMeta) => Promise<void>;
  onUpdateImageAlt: (id: string, altAr: string, altEn: string) => Promise<void>;
  onDeleteImage: (id: string) => Promise<void>;
  onToast: (msg: string) => void;
}

type StatusFilter = 'all' | 'missing' | 'uploaded';
type GroupFilter = 'all' | MediaSlotGroup;

function formatKB(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function MediaLibraryTab({
  lang,
  items,
  uploadedImages,
  imageAltMap,
  onUploadImage,
  onUpdateImageAlt,
  onDeleteImage,
  onToast,
}: MediaLibraryTabProps) {
  const allSlots = useMemo(() => buildAllMediaSlots(items), [items]);
  const [groupFilter, setGroupFilter] = useState<GroupFilter>('all');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [dragOver, setDragOver] = useState(false);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkProgress, setBulkProgress] = useState('');
  const [bulkResults, setBulkResults] = useState<BulkMediaResult[]>([]);

  const [busySlotId, setBusySlotId] = useState<string | null>(null);
  const [singleTargetSlot, setSingleTargetSlot] = useState<MediaSlot | null>(null);
  const [altDrafts, setAltDrafts] = useState<Record<string, { altAr: string; altEn: string }>>({});

  const bulkInputRef = useRef<HTMLInputElement>(null);
  const singleInputRef = useRef<HTMLInputElement>(null);

  const uploadedCount = useMemo(
    () => allSlots.filter((s) => Boolean(resolveEffectiveSlotImage(s.id, uploadedImages))).length,
    [allSlots, uploadedImages]
  );
  const missingSlots = useMemo(
    () => allSlots.filter((s) => !resolveEffectiveSlotImage(s.id, uploadedImages)),
    [allSlots, uploadedImages]
  );
  const missingByGroup = useMemo(() => {
    return {
      hero: missingSlots.filter((s) => s.group === 'hero'),
      sections: missingSlots.filter((s) => s.group === 'sections'),
      services: missingSlots.filter((s) => s.group === 'services'),
      fruits: missingSlots.filter((s) => s.group === 'fruits'),
    };
  }, [missingSlots]);

  const progressPct =
    allSlots.length > 0 ? Math.round((uploadedCount / allSlots.length) * 100) : 0;

  const filteredSlots = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allSlots.filter((slot) => {
      if (groupFilter !== 'all' && slot.group !== groupFilter) return false;
      const hasImg = Boolean(resolveEffectiveSlotImage(slot.id, uploadedImages));
      if (statusFilter === 'missing' && hasImg) return false;
      if (statusFilter === 'uploaded' && !hasImg) return false;
      if (!q) return true;
      return (
        slot.filename.toLowerCase().includes(q) ||
        slot.labelAr.toLowerCase().includes(q) ||
        slot.labelEn.toLowerCase().includes(q) ||
        slot.id.toLowerCase().includes(q)
      );
    });
  }, [allSlots, groupFilter, statusFilter, search, uploadedImages]);

  const groupLabel = (g: MediaSlotGroup) =>
    g === 'hero'
      ? lang === 'ar'
        ? 'اللافتة الرئيسية'
        : 'Hero Banner'
      : g === 'sections'
        ? lang === 'ar'
          ? 'خلفيات الأقسام'
          : 'Section Backgrounds'
        : g === 'services'
          ? lang === 'ar'
            ? 'الخدمات'
            : 'Services'
          : lang === 'ar'
            ? 'فواكه الدفع'
            : 'Payment Fruits';

  const copyFilename = async (slot: MediaSlot) => {
    try {
      await navigator.clipboard.writeText(slot.filename);
      setCopiedId(slot.id);
      setTimeout(() => setCopiedId((prev) => (prev === slot.id ? null : prev)), 1800);
    } catch {
      onToast(slot.filename);
    }
  };

  const triggerSingleUpload = (slot: MediaSlot) => {
    setSingleTargetSlot(slot);
    singleInputRef.current?.click();
  };

  const handleSingleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    const slot = singleTargetSlot;
    if (!file || !slot) return;
    setBusySlotId(slot.id);
    try {
      const processed = await processUploadedImage(file, { maxDim: slot.maxDim });
      const existingAlt = imageAltMap[slot.id];
      await onUploadImage(slot.id, processed.dataUrl, {
        altAr: existingAlt?.altAr?.trim() || slot.altAr,
        altEn: existingAlt?.altEn?.trim() || slot.altEn,
      });
      onToast(
        lang === 'ar'
          ? `تم رفع ${slot.filename} (${formatKB(processed.originalBytes)} ← ${formatKB(processed.compressedBytes)})`
          : `Uploaded ${slot.filename} (${formatKB(processed.originalBytes)} → ${formatKB(processed.compressedBytes)})`
      );
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      onToast(
        code === 'FILE_TOO_LARGE'
          ? lang === 'ar'
            ? 'الحد الأقصى لحجم الصورة 5MB.'
            : 'Max image size is 5MB.'
          : code === 'UNSUPPORTED_TYPE'
            ? lang === 'ar'
              ? 'الصيغ المدعومة فقط: PNG, JPG, WEBP.'
              : 'Supported formats: PNG, JPG, WEBP only.'
            : lang === 'ar'
              ? 'تعذّرت معالجة الصورة.'
              : 'Could not process image.'
      );
    } finally {
      setBusySlotId(null);
      setSingleTargetSlot(null);
      if (singleInputRef.current) singleInputRef.current.value = '';
    }
  };

  const processBulkFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setBulkBusy(true);
    setBulkResults([]);
    const results: BulkMediaResult[] = [];
    let matchedCount = 0;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      setBulkProgress(
        lang === 'ar'
          ? `جاري ضغط ومطابقة ${i + 1} من ${files.length}...`
          : `Compressing & matching ${i + 1} of ${files.length}...`
      );
      try {
        const matched = matchFilenameToMediaSlot(file.name, allSlots);
        const processed = await processUploadedImage(file, {
          maxDim: matched ? matched.maxDim : 1400,
        });
        const sizeNote = `${formatKB(processed.originalBytes)} → ${formatKB(processed.compressedBytes)}`;

        if (matched) {
          const existingAlt = imageAltMap[matched.id];
          await onUploadImage(matched.id, processed.dataUrl, {
            altAr: existingAlt?.altAr?.trim() || matched.altAr,
            altEn: existingAlt?.altEn?.trim() || matched.altEn,
          });
          matchedCount++;
          results.push({
            filename: file.name,
            status: 'uploaded',
            matchedLabel: `${lang === 'ar' ? matched.labelAr : matched.labelEn} (${matched.filename})`,
            matchedSlotId: matched.id,
            sizeNote,
          });
        } else {
          results.push({
            filename: file.name,
            status: 'unmatched',
            pendingDataUrl: processed.dataUrl,
            sizeNote,
            reason:
              lang === 'ar'
                ? 'لم يُطابق اسم الملف أي مكان — اختر المكان يدوياً.'
                : 'Filename did not match a slot — pick one manually.',
          });
        }
      } catch (err) {
        const code = err instanceof Error ? err.message : '';
        results.push({
          filename: file.name,
          status: 'error',
          reason:
            code === 'FILE_TOO_LARGE'
              ? lang === 'ar'
                ? 'تجاوز 5MB'
                : 'Exceeds 5MB'
              : code === 'UNSUPPORTED_TYPE'
                ? lang === 'ar'
                  ? 'صيغة غير مدعومة'
                  : 'Unsupported format'
                : lang === 'ar'
                  ? 'تعذّر ضغط الصورة'
                  : 'Compression failed',
        });
      }
      setBulkResults([...results]);
    }

    setBulkBusy(false);
    setBulkProgress('');
    if (bulkInputRef.current) bulkInputRef.current.value = '';
    onToast(
      lang === 'ar'
        ? `تم رفع ومطابقة ${matchedCount} من ${files.length} صورة.`
        : `Uploaded & matched ${matchedCount} of ${files.length} images.`
    );
  };

  const handleManualAssignBulk = async (idx: number, slotId: string) => {
    const row = bulkResults[idx];
    const slot = allSlots.find((s) => s.id === slotId);
    if (!row?.pendingDataUrl || !slot) return;
    setBusySlotId(`bulk-${idx}`);
    try {
      const existingAlt = imageAltMap[slot.id];
      await onUploadImage(slot.id, row.pendingDataUrl, {
        altAr: existingAlt?.altAr?.trim() || slot.altAr,
        altEn: existingAlt?.altEn?.trim() || slot.altEn,
      });
      setBulkResults((prev) =>
        prev.map((r, i) =>
          i === idx
            ? {
                filename: r.filename,
                status: 'uploaded',
                matchedLabel: `${lang === 'ar' ? slot.labelAr : slot.labelEn} (${slot.filename})`,
                matchedSlotId: slot.id,
                sizeNote: r.sizeNote,
              }
            : r
        )
      );
      onToast(lang === 'ar' ? 'تم ربط الصورة وحفظها.' : 'Screenshot assigned & saved.');
    } finally {
      setBusySlotId(null);
    }
  };

  const getAltDraft = (slot: MediaSlot) => {
    if (altDrafts[slot.id]) return altDrafts[slot.id];
    const saved = imageAltMap[slot.id];
    return {
      altAr: saved?.altAr ?? slot.altAr,
      altEn: saved?.altEn ?? slot.altEn,
    };
  };

  const handleSaveAlt = async (slot: MediaSlot) => {
    const draft = getAltDraft(slot);
    setBusySlotId(`alt-${slot.id}`);
    try {
      await onUpdateImageAlt(
        slot.id,
        draft.altAr.trim().slice(0, 160),
        draft.altEn.trim().slice(0, 160)
      );
      onToast(lang === 'ar' ? 'تم حفظ النص البديل.' : 'Alt text saved.');
    } finally {
      setBusySlotId(null);
    }
  };

  return (
    <div className="space-y-5">
      <input
        ref={singleInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleSingleFile}
        className="hidden"
      />
      <input
        ref={bulkInputRef}
        type="file"
        multiple
        accept="image/png,image/jpeg,image/webp"
        onChange={(e) => {
          if (e.target.files) processBulkFiles(e.target.files);
        }}
        className="hidden"
      />

      {/* Library Summary & Progress */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-[#0A1F5C]/12 bg-white p-4 dark:border-white/10 dark:bg-[#081024]">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'ar' ? 'إجمالي الأماكن' : 'Total Slots'}
          </p>
          <p className="mt-1 text-2xl font-extrabold tabular-nums text-[#0A1533] dark:text-white">
            {allSlots.length}
          </p>
        </div>
        <div className="rounded-2xl border border-[#0A1F5C]/12 bg-white p-4 dark:border-white/10 dark:bg-[#081024]">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'ar' ? 'الصور الجاهزة' : 'Ready'}
          </p>
          <p className="mt-1 text-2xl font-extrabold tabular-nums text-emerald-700 dark:text-emerald-400">
            {uploadedCount}
          </p>
        </div>
        <div className="rounded-2xl border border-[#0A1F5C]/12 bg-white p-4 dark:border-white/10 dark:bg-[#081024]">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'ar' ? 'الأماكن الناقصة' : 'Missing'}
          </p>
          <p className="mt-1 text-2xl font-extrabold tabular-nums text-amber-700 dark:text-amber-400">
            {missingSlots.length}
          </p>
        </div>
        <div className="rounded-2xl border border-[#0A1F5C]/12 bg-white p-4 dark:border-white/10 dark:bg-[#081024]">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {lang === 'ar' ? 'نسبة الاكتمال' : 'Completion'}
          </p>
          <p className="mt-1 text-2xl font-extrabold tabular-nums text-[#0A1F5C] dark:text-sky-300">
            {progressPct}%
          </p>
          <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
            <div
              className="h-full rounded-full bg-[#0A1F5C] transition-all duration-300 dark:bg-sky-400"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Bulk Upload Dropzone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          if (e.dataTransfer.files?.length) processBulkFiles(e.dataTransfer.files);
        }}
        className={`space-y-3 rounded-2xl border-2 border-dashed p-5 transition-colors ${
          dragOver
            ? 'border-[#0A1F5C] bg-[#EEF3FB] dark:border-sky-300 dark:bg-sky-950/30'
            : 'border-[#0A1F5C]/25 bg-[#F6F9FE] dark:border-white/20 dark:bg-white/[0.03]'
        }`}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <Images className="mt-0.5 h-6 w-6 shrink-0 text-[#0A1F5C] dark:text-sky-300" />
            <div className="space-y-1">
              <h2 className="text-sm font-bold text-[#0A1533] dark:text-white">
                {lang === 'ar'
                  ? 'رفع جماعي للقطات Blox Fruits حسب اسم الملف'
                  : 'Bulk Upload Blox Fruits Screenshots by Filename'}
              </h2>
              <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {lang === 'ar'
                  ? 'اسحب وأفلت صورك (PNG / JPG / WEBP حتى 5MB لكل صورة). يتم ضغط الصور تلقائياً دون تشويه الأبعاد وربطها مباشرةً بمكانها.'
                  : 'Drag & drop screenshots (PNG / JPG / WEBP up to 5MB each). Images are compressed proportionally without distortion and auto-linked by filename.'}
              </p>
              <p className="font-mono text-[11px] text-[#0A1F5C] dark:text-sky-300" dir="ltr">
                hero.png · dark-blade.png · race-v4.png · farming.png · fighting-styles.png · leveling.png · bg-services.png · bg-steps.png · bg-reviews.png · bg-faq.png · dough.png
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={bulkBusy}
            onClick={() => bulkInputRef.current?.click()}
            className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#0A1F5C] px-5 text-xs font-bold whitespace-nowrap text-white disabled:opacity-50 dark:bg-white dark:text-[#0A1F5C]"
          >
            <Upload className="h-4 w-4" />
            <span>
              {bulkBusy
                ? bulkProgress || (lang === 'ar' ? 'جاري الرفع...' : 'Uploading...')
                : lang === 'ar'
                  ? 'رفع عدة صور'
                  : 'Select Screenshots'}
            </span>
          </button>
        </div>

        {bulkResults.length > 0 && (
          <div className="max-h-60 divide-y divide-slate-200 overflow-y-auto rounded-xl border border-slate-200 bg-white dark:divide-white/10 dark:border-white/10 dark:bg-[#081024]">
            {bulkResults.map((row, idx) => (
              <div
                key={`${row.filename}-${idx}`}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs"
              >
                <div className="flex min-w-0 items-center gap-2">
                  {row.status === 'uploaded' ? (
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                  ) : (
                    <AlertCircle
                      className={`h-4 w-4 shrink-0 ${
                        row.status === 'unmatched' ? 'text-amber-600' : 'text-red-600'
                      }`}
                    />
                  )}
                  <span className="truncate font-mono text-[11px]" dir="ltr">
                    {row.filename}
                  </span>
                  {row.sizeNote && (
                    <span className="shrink-0 text-[10px] text-slate-400 tabular-nums" dir="ltr">
                      ({row.sizeNote})
                    </span>
                  )}
                </div>

                {row.status === 'uploaded' ? (
                  <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                    ← {row.matchedLabel}
                  </span>
                ) : row.status === 'unmatched' ? (
                  <select
                    defaultValue=""
                    disabled={busySlotId === `bulk-${idx}`}
                    onChange={(e) => {
                      if (e.target.value) handleManualAssignBulk(idx, e.target.value);
                    }}
                    className="h-8 rounded-lg border border-amber-300 bg-amber-50 px-2 text-[11px] font-medium text-amber-950 dark:border-amber-500/40 dark:bg-amber-950/40 dark:text-amber-100"
                  >
                    <option value="">
                      {lang === 'ar' ? 'اختر المكان للربط...' : 'Assign slot...'}
                    </option>
                    {allSlots.map((slot) => (
                      <option key={slot.id} value={slot.id}>
                        {lang === 'ar' ? slot.labelAr : slot.labelEn} — {slot.filename}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span className="font-semibold text-red-600 dark:text-red-400">
                    {row.reason}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Missing Slots Checklist for Owner */}
      {missingSlots.length > 0 && (
        <div className="space-y-3 rounded-2xl border border-amber-300/60 bg-amber-50/70 p-4 dark:border-amber-500/30 dark:bg-amber-950/20">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-amber-950 dark:text-amber-200">
                {lang === 'ar'
                  ? `قائمة الأماكن الناقصة (${missingSlots.length})`
                  : `Missing Image Slots (${missingSlots.length})`}
              </h3>
              <p className="text-xs text-amber-900/80 dark:text-amber-200/80">
                {lang === 'ar'
                  ? 'لا يتم توليد أي صور تلقائياً — ارفع لقطاتك لكل مكان ناقص لتظهر للعملاء.'
                  : 'No images are auto-generated — upload your own screenshots for any missing slot.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setStatusFilter('missing')}
              className="h-8 rounded-lg bg-amber-700 px-3 text-[11px] font-bold text-white hover:bg-amber-800 dark:bg-amber-500 dark:text-black"
            >
              {lang === 'ar' ? 'عرض الناقصة فقط' : 'Show Missing Only'}
            </button>
          </div>

          <div className="space-y-2 text-xs">
            {(
              [
                ['hero', missingByGroup.hero],
                ['sections', missingByGroup.sections],
                ['services', missingByGroup.services],
              ] as const
            ).map(([grp, list]) =>
              list.length === 0 ? null : (
                <div key={grp} className="flex flex-wrap items-center gap-1.5">
                  <span className="font-bold text-amber-950 dark:text-amber-200">
                    {groupLabel(grp)}:
                  </span>
                  {list.map((slot) => (
                    <button
                      key={slot.id}
                      type="button"
                      onClick={() => triggerSingleUpload(slot)}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-400/50 bg-white px-2 py-1 font-mono text-[11px] font-semibold text-amber-950 transition-colors hover:border-[#0A1F5C] hover:text-[#0A1F5C] dark:border-amber-500/30 dark:bg-black/40 dark:text-amber-100"
                      dir="ltr"
                    >
                      <Upload className="h-3 w-3" />
                      <span>{slot.filename}</span>
                    </button>
                  ))}
                </div>
              )
            )}
            {missingByGroup.fruits.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-0.5 text-amber-950 dark:text-amber-200">
                <span className="font-bold">{groupLabel('fruits')}:</span>
                <span className="tabular-nums">
                  {lang === 'ar'
                    ? `${missingByGroup.fruits.length} فاكهة/سكن بدون صورة (تبقى مخفية عن العملاء حتى ترفع صورتها).`
                    : `${missingByGroup.fruits.length} fruits/skins missing (hidden from customers until uploaded).`}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setGroupFilter('fruits');
                    setStatusFilter('missing');
                  }}
                  className="font-bold underline hover:opacity-80"
                >
                  {lang === 'ar' ? 'عرض القائمة' : 'View list'}
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Search & Filters */}
      <div className="flex flex-col gap-2.5">
        <div className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 ltr:left-3 rtl:right-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                lang === 'ar'
                  ? 'ابحث بالاسم أو اسم الملف مثل dough.png...'
                  : 'Search slot or filename like dough.png...'
              }
              className="h-10 w-full rounded-xl border border-slate-200 bg-white text-xs outline-none focus:border-[#0A1F5C] ltr:pr-3 ltr:pl-9 rtl:pr-9 rtl:pl-3 dark:border-white/15 dark:bg-[#081024]"
            />
          </div>

          <div className="flex shrink-0 items-center gap-1 rounded-xl bg-[#EEF3FB] p-1 dark:bg-white/10">
            {(
              [
                ['all', lang === 'ar' ? 'الكل' : 'All'],
                ['missing', lang === 'ar' ? `الناقصة (${missingSlots.length})` : `Missing (${missingSlots.length})`],
                ['uploaded', lang === 'ar' ? `الجاهزة (${uploadedCount})` : `Ready (${uploadedCount})`],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setStatusFilter(id)}
                className={`h-8 rounded-lg px-3 text-xs font-semibold whitespace-nowrap ${
                  statusFilter === id
                    ? 'bg-[#0A1F5C] text-white dark:bg-white dark:text-[#0A1F5C]'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
          {(
            [
              ['all', lang === 'ar' ? 'كل الأقسام' : 'All Groups'],
              ['hero', groupLabel('hero')],
              ['sections', groupLabel('sections')],
              ['services', groupLabel('services')],
              ['fruits', groupLabel('fruits')],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setGroupFilter(id)}
              className={`h-8 shrink-0 rounded-lg border px-3 text-[11px] font-semibold whitespace-nowrap transition-colors ${
                groupFilter === id
                  ? 'border-[#0A1F5C] bg-[#0A1F5C] text-white dark:border-white dark:bg-white dark:text-[#0A1F5C]'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-[#0A1F5C]/30 dark:border-white/10 dark:bg-[#081024] dark:text-slate-300'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Slots Grid */}
      {filteredSlots.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white py-10 text-center text-xs text-slate-500 dark:border-white/10 dark:bg-[#081024] dark:text-slate-400">
          {lang === 'ar' ? 'لا توجد أماكن مطابقة للبحث.' : 'No matching image slots.'}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredSlots.map((slot) => {
            const customImg = resolveUploadedImage(slot.id, uploadedImages);
            const hasCustom = Boolean(customImg);
            const img = resolveEffectiveSlotImage(slot.id, uploadedImages);
            const hasImg = Boolean(img);
            const draft = getAltDraft(slot);
            const isSaving = busySlotId === slot.id || busySlotId === `alt-${slot.id}`;
            return (
              <div
                key={slot.id}
                className={`flex flex-col overflow-hidden rounded-2xl border bg-white transition-colors dark:bg-[#081024] ${
                  hasImg
                    ? 'border-[#0A1F5C]/15 dark:border-white/15'
                    : 'border-dashed border-amber-400/70 dark:border-amber-500/40'
                }`}
              >
                {/* Aspect-preserving screenshot preview */}
                <div className="relative flex aspect-square w-full items-center justify-center overflow-hidden bg-[#0A1F5C] p-3">
                  {img ? (
                    <img
                      src={img}
                      alt={lang === 'ar' ? draft.altAr : draft.altEn}
                      className="h-full w-full object-contain"
                    />
                  ) : (
                    <div className="flex flex-col items-center gap-1.5 px-4 text-center text-white/75">
                      <ImageOff className="h-6 w-6" />
                      <span className="text-[11px] font-semibold">
                        {lang === 'ar' ? 'مكان ناقص' : 'Missing screenshot'}
                      </span>
                    </div>
                  )}
                  <span
                    className={`absolute top-2 rounded-md px-2 py-0.5 text-[10px] font-bold ltr:left-2 rtl:right-2 ${
                      hasCustom
                        ? 'bg-emerald-600 text-white'
                        : hasImg
                          ? 'bg-sky-600 text-white'
                          : 'bg-amber-500 text-black'
                    }`}
                  >
                    {hasCustom
                      ? lang === 'ar'
                        ? 'مرفوعة'
                        : 'Uploaded'
                      : hasImg
                        ? lang === 'ar'
                          ? 'مرفقة'
                          : 'Attached'
                        : lang === 'ar'
                          ? 'ناقصة'
                          : 'Missing'}
                  </span>
                </div>

                <div className="flex flex-1 flex-col gap-2.5 p-3.5">
                  <div>
                    <p className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                      {groupLabel(slot.group)}
                    </p>
                    <h3 className="text-sm font-bold text-[#0A1533] dark:text-white">
                      {lang === 'ar' ? slot.labelAr : slot.labelEn}
                    </h3>
                    <button
                      type="button"
                      onClick={() => copyFilename(slot)}
                      title={lang === 'ar' ? 'نسخ اسم الملف' : 'Copy filename'}
                      className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-[#EEF3FB] px-2 py-1 font-mono text-[11px] font-semibold text-[#0A1F5C] hover:bg-[#dce6f7] dark:bg-white/10 dark:text-sky-300"
                      dir="ltr"
                    >
                      <span>{slot.filename}</span>
                      {copiedId === slot.id ? (
                        <Check className="h-3 w-3 text-emerald-600" />
                      ) : (
                        <Copy className="h-3 w-3 opacity-70" />
                      )}
                    </button>
                  </div>

                  {/* Bilingual Alt Text Editor */}
                  {hasImg && (
                    <div className="space-y-1.5 rounded-xl border border-slate-100 bg-[#F8FAFE] p-2.5 dark:border-white/10 dark:bg-black/25">
                      <input
                        type="text"
                        maxLength={160}
                        value={draft.altAr}
                        onChange={(e) =>
                          setAltDrafts((prev) => ({
                            ...prev,
                            [slot.id]: { ...draft, altAr: e.target.value },
                          }))
                        }
                        placeholder="النص البديل بالعربية (Alt)"
                        className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] outline-none focus:border-[#0A1F5C] dark:border-white/15 dark:bg-black/40"
                      />
                      <input
                        type="text"
                        dir="ltr"
                        maxLength={160}
                        value={draft.altEn}
                        onChange={(e) =>
                          setAltDrafts((prev) => ({
                            ...prev,
                            [slot.id]: { ...draft, altEn: e.target.value },
                          }))
                        }
                        placeholder="English Alt Text"
                        className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] outline-none focus:border-[#0A1F5C] dark:border-white/15 dark:bg-black/40"
                      />
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => handleSaveAlt(slot)}
                        className="inline-flex h-7 w-full items-center justify-center gap-1 rounded-lg border border-[#0A1F5C]/25 bg-white text-[11px] font-semibold text-[#0A1F5C] hover:bg-[#EEF3FB] disabled:opacity-50 dark:border-white/20 dark:bg-white/5 dark:text-sky-200"
                      >
                        <Save className="h-3 w-3" />
                        <span>{lang === 'ar' ? 'حفظ النص البديل' : 'Save Alt Text'}</span>
                      </button>
                    </div>
                  )}

                  <div className="mt-auto flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => triggerSingleUpload(slot)}
                      className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#0A1F5C] px-3 text-xs font-bold text-white transition-colors hover:bg-[#13328A] disabled:opacity-50 dark:bg-white dark:text-[#0A1F5C]"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>
                        {hasImg
                          ? lang === 'ar'
                            ? 'استبدال'
                            : 'Replace'
                          : lang === 'ar'
                            ? 'رفع الصورة'
                            : 'Upload'}
                      </span>
                    </button>
                    {hasCustom && (
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={async () => {
                          await onDeleteImage(slot.id);
                          onToast(lang === 'ar' ? 'تم حذف الصورة المرفوعة.' : 'Uploaded image removed.');
                        }}
                        aria-label={lang === 'ar' ? 'حذف الصورة' : 'Delete image'}
                        className="flex h-9 w-9 items-center justify-center rounded-xl border border-red-200 text-red-600 hover:bg-red-50 dark:border-red-500/30 dark:hover:bg-red-950/30"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
