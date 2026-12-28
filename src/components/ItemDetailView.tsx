import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  RotateCcw,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import {
  getEffectiveRaceOptions,
  resolveServiceGroup,
  resolveServiceImage,
  type CatalogItem,
  type RaceOptionId,
} from '../data/catalog';
import { findPaymentFruitByDocId } from '../data/fruits';
import { resolveFruitImage } from '../data/fruitImages';
import { resolveSlotAlt, type ImageAltMeta } from '../data/mediaSlots';
import { COPY, type Lang } from '../data/translations';
import { isSafeImageDataUrl, processUploadedImage } from '../lib/imageUpload';
import type { FruitSetting } from './AdminDashboard';

interface ItemDetailViewProps {
  item: CatalogItem;
  lang: Lang;
  uploadedImages: Record<string, string>;
  imageAltMap?: Record<string, ImageAltMeta>;
  fruitSettings: Record<string, FruitSetting>;
  isAdmin: boolean;
  onBack: () => void;
  onOrder: (item: CatalogItem, initialNote?: string, raceOptionId?: RaceOptionId) => void;
  onUploadImage: (itemId: string, dataUrl: string, altMeta?: ImageAltMeta) => Promise<void>;
  onDeleteImage: (itemId: string) => Promise<void>;
}

export function ItemDetailView({
  item,
  lang,
  uploadedImages,
  imageAltMap,
  fruitSettings,
  isAdmin,
  onBack,
  onOrder,
  onUploadImage,
  onDeleteImage,
}: ItemDetailViewProps) {
  const t = COPY[lang];
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const isRaceService = resolveServiceGroup(item) === 'races' && item.id.startsWith('srv-race-');
  const enabledRaceOptions = useMemo(
    () => (isRaceService ? getEffectiveRaceOptions(item).filter((o) => o.enabled) : []),
    [isRaceService, item]
  );
  const [selectedRaceOptionId, setSelectedRaceOptionId] = useState<RaceOptionId>(
    () => enabledRaceOptions[0]?.id || 'get'
  );
  const activeRaceOption = useMemo(
    () =>
      isRaceService
        ? enabledRaceOptions.find((o) => o.id === selectedRaceOptionId) ||
          enabledRaceOptions[0] ||
          null
        : null,
    [isRaceService, enabledRaceOptions, selectedRaceOptionId]
  );

  const BackIcon = lang === 'ar' ? ArrowRight : ArrowLeft;
  const title = lang === 'ar' ? item.titleAr : item.titleEn;
  const details = lang === 'ar' ? item.detailsAr : item.detailsEn;
  const delivery = activeRaceOption
    ? lang === 'ar'
      ? activeRaceOption.deliveryAr
      : activeRaceOption.deliveryEn
    : lang === 'ar'
      ? item.deliveryAr
      : item.deliveryEn;
  const reqs = activeRaceOption
    ? lang === 'ar'
      ? activeRaceOption.requirementsAr
      : activeRaceOption.requirementsEn
    : lang === 'ar'
      ? item.requirementsAr
      : item.requirementsEn;

  const customImage = uploadedImages[item.id];
  const hasCustomImage = isSafeImageDataUrl(customImage);
  const displayImage = resolveServiceImage(item, uploadedImages);

  const effectiveReqKeys =
    activeRaceOption && activeRaceOption.requiredFruitKeys.length > 0
      ? activeRaceOption.requiredFruitKeys
      : item.requiredFruitKeys;
  const effectiveAccKeys =
    activeRaceOption && activeRaceOption.acceptedFruitKeys.length > 0
      ? activeRaceOption.acceptedFruitKeys
      : item.acceptedFruitKeys;

  // Only show fruits that have an image (generated default or owner-uploaded override) and are marked tradable
  const requiredFruits = useMemo(() => {
    return effectiveReqKeys
      .map((docId) => ({
        docId,
        meta: findPaymentFruitByDocId(docId),
        img: resolveFruitImage(docId, uploadedImages),
        tradable: fruitSettings[docId]?.tradable ?? true,
      }))
      .filter((f) => f.meta && f.tradable && Boolean(f.img));
  }, [effectiveReqKeys, uploadedImages, fruitSettings]);

  const acceptedFruits = useMemo(() => {
    const reqSet = new Set(effectiveReqKeys);
    return effectiveAccKeys
      .filter((docId) => !reqSet.has(docId))
      .map((docId) => ({
        docId,
        meta: findPaymentFruitByDocId(docId),
        img: resolveFruitImage(docId, uploadedImages),
        tradable: fruitSettings[docId]?.tradable ?? true,
      }))
      .filter((f) => f.meta && f.tradable && Boolean(f.img));
  }, [effectiveAccKeys, effectiveReqKeys, uploadedImages, fruitSettings]);

  const hasHiddenConfiguredFruits = useMemo(() => {
    const all = [...new Set([...effectiveReqKeys, ...effectiveAccKeys])];
    return all.some((docId) => !resolveFruitImage(docId, uploadedImages));
  }, [effectiveReqKeys, effectiveAccKeys, uploadedImages]);

  const typeLabel = (type: 'normal' | 'mutated' | 'skin') =>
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

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErr('');
    setMsg('');
    setBusy(true);
    try {
      const processed = await processUploadedImage(file, { maxDim: 1200 });
      await onUploadImage(item.id, processed.dataUrl, {
        altAr: imageAltMap?.[item.id]?.altAr?.trim() || `لقطة خدمة ${item.titleAr} من Blox Fruits`,
        altEn: imageAltMap?.[item.id]?.altEn?.trim() || `${item.titleEn} service screenshot from Blox Fruits`,
      });
      setMsg(lang === 'ar' ? 'تم رفع لقطة الخدمة وضغطها بنجاح.' : 'Service screenshot uploaded & compressed.');
    } catch (error) {
      const code = error instanceof Error ? error.message : '';
      if (code === 'FILE_TOO_LARGE') {
        setErr(
          lang === 'ar'
            ? 'حجم الصورة يتجاوز الحد المسموح (5MB).'
            : 'Image exceeds the 5MB upload limit.'
        );
      } else if (code === 'UNSUPPORTED_TYPE') {
        setErr(
          lang === 'ar'
            ? 'الأنواع المدعومة فقط: PNG, JPG, WebP.'
            : 'Supported formats: PNG, JPG, WebP only.'
        );
      } else {
        setErr(
          lang === 'ar' ? 'تعذّر معالجة الصورة. جرّب صورة أخرى.' : 'Could not process image.'
        );
      }
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  return (
    <section className="mx-auto max-w-4xl px-4 py-8 sm:px-6 sm:py-12">
      <button
        type="button"
        onClick={onBack}
        className="mb-6 inline-flex h-10 items-center gap-2 rounded-xl px-2 text-sm font-semibold text-white transition-opacity hover:opacity-80"
      >
        <BackIcon className="h-4 w-4" />
        <span>{t.backHome}</span>
      </button>

      <div className="overflow-hidden rounded-3xl border border-white/25 bg-white/88 shadow-sm backdrop-blur-md dark:border-white/12 dark:bg-white/[0.06]">
        <div className="flex w-full justify-center bg-transparent px-6 pt-6 sm:px-8 sm:pt-8">
          <div className="flex aspect-square w-full max-w-[500px] items-center justify-center overflow-hidden rounded-2xl bg-[#0A1F5C] p-6">
            {displayImage ? (
              <img
                src={displayImage}
                alt={resolveSlotAlt(
                  item.id,
                  lang,
                  imageAltMap,
                  lang === 'ar'
                    ? `لقطة خدمة ${item.titleAr} من Blox Fruits`
                    : `${item.titleEn} screenshot from Blox Fruits`
                )}
                className="h-full w-full object-contain drop-shadow-[0_14px_30px_rgba(0,0,0,0.45)]"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center rounded-xl bg-gradient-to-br from-[#0A1F5C] via-[#13328A] to-[#061233] px-6 text-center">
                <span className="text-2xl font-extrabold leading-tight text-white sm:text-3xl">
                  {title}
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="space-y-6 p-6 sm:p-8">
          <div className="space-y-2 border-b border-slate-100 pb-5 dark:border-white/10">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
              <span>{t.services}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Clock className="h-3.5 w-3.5" />
                {delivery}
              </span>
              <span aria-hidden="true">·</span>
              <span>{lang === 'ar' ? 'الدفع بالفواكه فقط' : 'Fruit trade payment'}</span>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight text-[#0A1533] sm:text-4xl dark:text-white">
              {title}
            </h1>
            <p className="pt-1 text-sm leading-relaxed text-slate-600 sm:text-base dark:text-slate-300">
              {details}
            </p>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-2 text-xs font-medium text-[#0A1F5C] dark:text-sky-300">
              <span className="tabular-nums">
                {lang === 'ar'
                  ? `عدد الفواكه المطلوبة: ${Math.max(1, item.requiredFruitCount || 1)} على الأقل`
                  : `Minimum payment fruits: ${Math.max(1, item.requiredFruitCount || 1)}`}
              </span>
              {(lang === 'ar' ? item.deliveryMethodAr : item.deliveryMethodEn) && (
                <span>
                  {lang === 'ar' ? 'طريقة التسليم: ' : 'Delivery: '}
                  {lang === 'ar' ? item.deliveryMethodAr : item.deliveryMethodEn}
                </span>
              )}
            </div>
            {(item.emblem === 'raids' || item.id === 'srv-raids') &&
              item.raidTypes &&
              item.raidTypes.length > 0 && (
                <div className="mt-3 space-y-2 rounded-2xl border border-[#0A1F5C]/12 bg-[#F6F9FE] p-3.5 text-xs dark:border-white/10 dark:bg-white/[0.03]">
                  <p className="font-bold text-[#0A1533] dark:text-white">
                    {lang === 'ar' ? 'أنواع الرايدات المتاحة (فواكه الإيقاظ)' : 'Available Raid Types (Awakening Fruits)'}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {item.raidTypes.map((rt) => (
                      <span
                        key={rt}
                        className="rounded-lg border border-[#0A1F5C]/15 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0A1F5C] dark:border-white/15 dark:bg-black/40 dark:text-sky-300"
                        dir="ltr"
                      >
                        {rt}
                      </span>
                    ))}
                  </div>
                  {item.raidFruitRules && item.raidFruitRules.length > 0 && (
                    <div className="space-y-1 pt-2 text-[11px] text-slate-600 dark:text-slate-300">
                      <p className="font-semibold text-[#0A1533] dark:text-white">
                        {lang === 'ar' ? 'الفواكه المقبولة حسب عدد الرايدات:' : 'Accepted fruits per raid count:'}
                      </p>
                      <ul className="space-y-0.5">
                        {[...item.raidFruitRules]
                          .sort((a, b) => a.count - b.count)
                          .map((r) => (
                            <li key={r.count} className="tabular-nums">
                              •{' '}
                              {lang === 'ar'
                                ? `${r.count} رايد: حد أدنى ${r.minFruits} فاكهة${
                                    r.acceptedFruitKeys.length > 0
                                      ? ` (${r.acceptedFruitKeys.length} فواكه محددة)`
                                      : ''
                                  }`
                                : `${r.count} raid(s): min ${r.minFruits} fruit(s)${
                                    r.acceptedFruitKeys.length > 0
                                      ? ` (${r.acceptedFruitKeys.length} selected)`
                                      : ''
                                  }`}
                            </li>
                          ))}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            {isRaceService && (
              <div className="mt-3 space-y-2.5 rounded-2xl border border-[#0A1F5C]/12 bg-[#F6F9FE] p-4 text-xs dark:border-white/10 dark:bg-white/[0.03]">
                <p className="font-bold text-[#0A1533] dark:text-white">
                  {lang === 'ar' ? 'خيارات الخدمة المتاحة' : 'Available Race Options'}
                </p>
                {enabledRaceOptions.length > 0 ? (
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {enabledRaceOptions.map((opt) => {
                      const active = activeRaceOption?.id === opt.id;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setSelectedRaceOptionId(opt.id)}
                          className={`flex h-10 items-center justify-center rounded-xl border px-3 text-xs font-bold transition-colors ${
                            active
                              ? 'border-[#0A1F5C] bg-[#0A1F5C] text-white dark:border-white dark:bg-white dark:text-[#0A1F5C]'
                              : 'border-[#0A1F5C]/20 bg-white text-[#0A1533] hover:border-[#0A1F5C]/45 dark:border-white/15 dark:bg-black/40 dark:text-slate-200'
                          }`}
                        >
                          {lang === 'ar' ? opt.labelAr : opt.labelEn}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                    {lang === 'ar'
                      ? 'جميع خيارات هذا العرق متوقفة حالياً.'
                      : 'All options for this race are currently disabled.'}
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Accepted & Required Payment Fruits configured by owner */}
          {(requiredFruits.length > 0 || acceptedFruits.length > 0) && (
            <div className="space-y-4">
              {requiredFruits.length > 0 && (
                <div className="space-y-2.5">
                  <h2 className="text-base font-bold text-[#0A1533] dark:text-white">
                    {lang === 'ar' ? 'الفواكه المطلوبة لهذه الخدمة' : 'Required Fruits for This Service'}
                  </h2>
                  <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-5">
                    {requiredFruits.map((f) => (
                      <div
                        key={f.docId}
                        className="overflow-hidden rounded-xl border border-[#0A1F5C]/30 bg-[#F5F8FD] dark:border-sky-400/35 dark:bg-white/[0.04]"
                      >
                        <div className="flex aspect-square w-full items-center justify-center overflow-hidden bg-[#0A1F5C] p-2">
                          <img
                            src={f.img}
                            alt={resolveSlotAlt(`fruit-${f.docId}`, lang, imageAltMap, f.meta!.name)}
                            className="h-full w-full object-contain"
                          />
                        </div>
                        <div className="p-2 text-center">
                          <p className="truncate text-[11px] font-bold" dir="ltr">
                            {f.meta!.name}
                          </p>
                          <p className="text-[10px] font-semibold text-[#0A1F5C] dark:text-sky-300">
                            {lang === 'ar' ? 'مطلوبة' : 'Required'} · {typeLabel(f.meta!.type)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {acceptedFruits.length > 0 && (
                <div className="space-y-2.5">
                  <h2 className="text-base font-bold text-[#0A1533] dark:text-white">
                    {lang === 'ar' ? 'الفواكه المقبولة للدفع' : 'Accepted Payment Fruits'}
                  </h2>
                  <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-5">
                    {acceptedFruits.map((f) => (
                      <div
                        key={f.docId}
                        className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-white/10 dark:bg-black/30"
                      >
                        <div className="flex aspect-square w-full items-center justify-center overflow-hidden bg-[#0A1F5C] p-2">
                          <img
                            src={f.img}
                            alt={resolveSlotAlt(`fruit-${f.docId}`, lang, imageAltMap, f.meta!.name)}
                            className="h-full w-full object-contain"
                          />
                        </div>
                        <div className="p-2 text-center">
                          <p className="truncate text-[11px] font-bold" dir="ltr">
                            {f.meta!.name}
                          </p>
                          <p className="text-[10px] text-slate-500 dark:text-slate-400">
                            {typeLabel(f.meta!.type)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {isAdmin && hasHiddenConfiguredFruits && (
            <p className="rounded-xl border border-amber-300/60 bg-amber-50 px-3.5 py-2 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/20 dark:text-amber-200">
              {lang === 'ar'
                ? 'ملاحظة للمالك: بعض الفواكه المحددة لهذه الخدمة مخفية حالياً عن العملاء لعدم رفع صور لها بعد.'
                : 'Owner note: Some assigned fruits are hidden from customers because no image has been uploaded yet.'}
            </p>
          )}

          {/* Requirements */}
          <div className="space-y-3">
            <h2 className="text-base font-bold text-[#0A1533] dark:text-white">
              {lang === 'ar' ? 'المتطلبات' : 'Requirements'}
            </h2>
            <ul className="space-y-2 text-sm text-slate-700 dark:text-slate-200">
              {reqs.map((req, idx) => (
                <li key={idx} className="flex items-start gap-2.5">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#0A1F5C] dark:bg-sky-300" />
                  <span>{req}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Security notice */}
          <div className="flex items-start gap-3 rounded-2xl border border-[#0A1F5C]/15 bg-[#F5F8FD] p-4 text-xs leading-relaxed text-slate-700 dark:border-white/15 dark:bg-white/[0.04] dark:text-slate-200">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-[#0A1F5C] dark:text-sky-300" />
            <ul className="space-y-1.5">
              {(lang === 'ar'
                ? [
                    'لا تطلب الخدمة نفسها من أكثر من جهة في الوقت نفسه.',
                    'لا تدخل إلى حسابك أثناء تنفيذ الطلب.',
                    'مشاركة الحساب تخالف قواعد Roblox وقد تعرضه للحظر.',
                    'غيّر كلمة المرور بعد استلام الطلب.',
                    'ننفذ الخدمات يدوياً دون برامج غش.',
                  ]
                : [
                    "Don't order the same service from more than one place at the same time.",
                    "Don't log in to your account while your order is in progress.",
                    'Sharing your account breaks Roblox rules and may get it banned.',
                    'Change your password after your order is delivered.',
                    'We do all services by hand, with no cheat software.',
                  ]
              ).map((line, idx) => (
                <li key={idx}>• {line}</li>
              ))}
            </ul>
          </div>

          {/* Admin-only image upload / replace / delete */}
          {isAdmin && (
            <div className="space-y-2.5 rounded-2xl border border-dashed border-[#0A1F5C]/25 p-4 dark:border-white/20">
              <p className="text-xs font-bold text-[#0A1F5C] dark:text-sky-300">
                {hasCustomImage
                  ? lang === 'ar'
                    ? 'إدارة لقطة الخدمة (PNG / JPG / WEBP حتى 5MB — ضغط دون تشويه)'
                    : 'Service Screenshot (PNG / JPG / WEBP up to 5MB — lossless aspect compression)'
                  : displayImage
                    ? lang === 'ar'
                      ? 'تُستخدم حالياً أيقونة مرفقة — يمكنك استبدالها بلقطة مخصصة (PNG / JPG / WEBP حتى 5MB).'
                      : 'Using attached icon — you can replace it with a custom screenshot (PNG / JPG / WEBP up to 5MB).'
                    : lang === 'ar'
                      ? 'تنبيه للمالك: هذه الخدمة بدون لقطة حالياً. ارفع صورتها هنا أو عبر مكتبة الصور.'
                      : 'Owner note: No screenshot uploaded for this service yet. Upload here or in Image Library.'}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={handleFile}
                  className="hidden"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#0A1F5C]/25 px-4 text-xs font-semibold text-[#0A1F5C] transition-colors hover:bg-[#F2F6FC] disabled:opacity-50 dark:border-white/20 dark:text-white dark:hover:bg-white/10"
                >
                  <Upload className="h-4 w-4" />
                  <span>
                    {busy
                      ? t.loading
                      : hasCustomImage || displayImage
                        ? lang === 'ar'
                          ? 'استبدال اللقطة'
                          : 'Replace Screenshot'
                        : lang === 'ar'
                          ? 'رفع لقطة الخدمة'
                          : 'Upload Screenshot'}
                  </span>
                </button>
                {hasCustomImage && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      setBusy(true);
                      setErr('');
                      setMsg('');
                      try {
                        await onDeleteImage(item.id);
                        setMsg(
                          lang === 'ar'
                            ? 'تم حذف اللقطة.'
                            : 'Screenshot removed.'
                        );
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-300 px-3.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-white/20 dark:text-slate-200 dark:hover:bg-white/10"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>{lang === 'ar' ? 'حذف الصورة' : 'Remove'}</span>
                  </button>
                )}
              </div>
              {msg && <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">{msg}</p>}
              {err && <p className="text-xs font-medium text-red-600 dark:text-red-400">{err}</p>}
            </div>
          )}

          {/* Primary Order Button */}
          <button
            type="button"
            disabled={isRaceService && !activeRaceOption}
            onClick={() => {
              if (activeRaceOption) {
                const optionLabel = lang === 'ar' ? activeRaceOption.labelAr : activeRaceOption.labelEn;
                const note =
                  lang === 'ar'
                    ? `العرق: ${title} — الخيار المطلوب: ${optionLabel}`
                    : `Race: ${title} — Selected option: ${optionLabel}`;
                onOrder(item, note, activeRaceOption.id);
              } else {
                onOrder(item);
              }
            }}
            className="h-12 w-full rounded-xl bg-[#0A1F5C] px-6 text-sm font-bold text-white transition-colors hover:bg-[#13328A] active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-white dark:text-[#0A1F5C] dark:hover:bg-slate-100"
          >
            {lang === 'ar' ? 'اطلب الخدمة وحدد عرض الفواكه' : 'Order Service & Set Fruit Offer'}
          </button>
        </div>
      </div>
    </section>
  );
}
