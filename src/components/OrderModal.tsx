import React, { useEffect, useMemo, useRef, useState } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  ShieldAlert,
  Sword,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  DEFAULT_RAID_TYPES,
  getEffectiveRaceOptions,
  resolveServiceGroup,
  type CatalogItem,
  type RaceOptionId,
} from '../data/catalog';
import {
  formatOfferEntryLabel,
  mapToOfferEntries,
  totalOfferUnits,
  type OfferMap,
} from '../data/fruits';
import { COPY, type Lang } from '../data/translations';
import { looksLikeRobloxCookie } from '../lib/crypto';
import { encryptCredentialsOnServer } from '../lib/credentialsApi';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { FruitOfferPicker } from './FruitOfferPicker';
import type { FruitSetting } from './AdminDashboard';
import type { ImageAltMeta } from '../data/mediaSlots';

interface OrderModalProps {
  item: CatalogItem | null;
  initialNote?: string;
  initialRaceOption?: RaceOptionId | null;
  allServices?: CatalogItem[];
  lang: Lang;
  user: User | null;
  defaultRobloxUsername: string;
  executorPublicKeyJwk?: string | null;
  fruitSettings?: Record<string, FruitSetting>;
  uploadedImages?: Record<string, string>;
  imageAltMap?: Record<string, ImageAltMeta>;
  onClose: () => void;
  onSignIn: () => Promise<void>;
  onOrderCreated: () => void;
  onViewOrders?: () => void;
}

const ROBLOX_REGEX = /^[a-zA-Z0-9_]+$/;
const TOTAL_STEPS = 5;

export function OrderModal({
  item,
  initialNote = '',
  initialRaceOption = null,
  allServices,
  lang,
  user,
  defaultRobloxUsername,
  fruitSettings,
  uploadedImages,
  imageAltMap,
  onClose,
  onSignIn,
  onOrderCreated,
  onViewOrders,
}: OrderModalProps) {
  const t = COPY[lang];
  const isAr = lang === 'ar';
  const [step, setStep] = useState<number>(1);
  const [selectedItem, setSelectedItem] = useState<CatalogItem | null>(item);
  const [robloxUsername, setRobloxUsername] = useState(defaultRobloxUsername);
  const [robloxPassword, setRobloxPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [notes, setNotes] = useState('');
  const [offerMap, setOfferMap] = useState<OfferMap>({});
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [raidMode, setRaidMode] = useState<'play_with_us' | 'on_behalf'>('play_with_us');
  const [raidType, setRaidType] = useState<string>(DEFAULT_RAID_TYPES[0]);
  const [raidCount, setRaidCount] = useState<number>(1);
  const [raidSchedule, setRaidSchedule] = useState<string>('');
  const [raceOptionId, setRaceOptionId] = useState<RaceOptionId>('get');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const createdOrderIdRef = useRef<string | null>(null);

  useEffect(() => {
    setSelectedItem(item);
    setStep(1);
    setRobloxUsername(defaultRobloxUsername);
    setRobloxPassword('');
    setShowPassword(false);
    setError('');
    setSubmitted(false);
    setNotes(initialNote || '');
    setOfferMap({});
    setConsentAccepted(false);
    setRaidMode('play_with_us');
    const types = item?.raidTypes && item.raidTypes.length > 0 ? item.raidTypes : DEFAULT_RAID_TYPES;
    setRaidType(types[0]);
    setRaidCount(1);
    setRaidSchedule('');
    if (item && resolveServiceGroup(item) === 'races') {
      const enabledRaceOpts = getEffectiveRaceOptions(item).filter((o) => o.enabled);
      const preferred =
        initialRaceOption && enabledRaceOpts.some((o) => o.id === initialRaceOption)
          ? initialRaceOption
          : enabledRaceOpts[0]?.id || 'get';
      setRaceOptionId(preferred);
    } else {
      setRaceOptionId('get');
    }
    createdOrderIdRef.current = null;
  }, [item, initialNote, initialRaceOption, defaultRobloxUsername]);

  const offerEntries = useMemo(() => mapToOfferEntries(offerMap), [offerMap]);
  const totalFruits = useMemo(() => totalOfferUnits(offerEntries), [offerEntries]);

  if (!item || !selectedItem) return null;

  const isRaidService = selectedItem.emblem === 'raids' || selectedItem.id === 'srv-raids';
  const isRaceService = resolveServiceGroup(selectedItem) === 'races' && selectedItem.id.startsWith('srv-race-');
  const enabledRaceOptions = isRaceService
    ? getEffectiveRaceOptions(selectedItem).filter((o) => o.enabled)
    : [];
  const activeRaceOption = isRaceService
    ? enabledRaceOptions.find((o) => o.id === raceOptionId) || enabledRaceOptions[0] || null
    : null;
  const raidTypesList =
    selectedItem.raidTypes && selectedItem.raidTypes.length > 0
      ? selectedItem.raidTypes
      : DEFAULT_RAID_TYPES;
  const matchingRaidRule = isRaidService
    ? (selectedItem.raidFruitRules || []).find((r) => r.count === raidCount) || null
    : null;
  const minFruits = matchingRaidRule
    ? Math.max(1, Math.min(50, Math.round(matchingRaidRule.minFruits || 1)))
    : activeRaceOption
      ? Math.max(1, Math.min(50, Math.round(activeRaceOption.requiredFruitCount || 1)))
      : Math.max(1, Math.min(50, Math.round(selectedItem.requiredFruitCount || 1)));
  const effectiveAcceptedFruitKeys =
    matchingRaidRule && matchingRaidRule.acceptedFruitKeys.length > 0
      ? matchingRaidRule.acceptedFruitKeys
      : activeRaceOption && activeRaceOption.acceptedFruitKeys.length > 0
        ? activeRaceOption.acceptedFruitKeys
        : selectedItem.acceptedFruitKeys;
  const effectiveRequiredFruitKeys =
    activeRaceOption && activeRaceOption.requiredFruitKeys.length > 0
      ? activeRaceOption.requiredFruitKeys
      : selectedItem.requiredFruitKeys;
  const deliveryMethod = isAr
    ? selectedItem.deliveryMethodAr || ''
    : selectedItem.deliveryMethodEn || selectedItem.deliveryMethodAr || '';

  const title = isAr ? selectedItem.titleAr : selectedItem.titleEn;
  const delivery = activeRaceOption
    ? isAr
      ? activeRaceOption.deliveryAr
      : activeRaceOption.deliveryEn
    : isAr
      ? selectedItem.deliveryAr
      : selectedItem.deliveryEn;
  const needsPassword = isRaidService ? raidMode === 'on_behalf' : selectedItem.requiresCredentials;
  const NextArrow = isAr ? ArrowLeft : ArrowRight;
  const PrevArrow = isAr ? ArrowRight : ArrowLeft;
  const serviceOptions = allServices && allServices.length > 0 ? allServices : [item];

  const stepLabels = isAr
    ? ['الخدمة', 'الفواكه', 'الحساب', 'الموافقة', 'المراجعة']
    : ['Service', 'Fruits', 'Account', 'Consent', 'Review'];

  const validateStep3 = (): boolean => {
    const cleanRoblox = robloxUsername.trim();
    const cleanNotes = notes.trim();

    if (isRaidService && raidMode === 'play_with_us' && !raidSchedule.trim()) {
      setError(
        isAr
          ? 'يرجى تحديد موعد مناسب للّعب معنا قبل المتابعة.'
          : 'Please pick a preferred date and time to play with us.'
      );
      return false;
    }

    if (cleanRoblox.length < 3 || cleanRoblox.length > 32 || !ROBLOX_REGEX.test(cleanRoblox)) {
      setError(
        isAr
          ? 'يرجى إدخال اسم مستخدم Roblox صحيح (3–32 حرفاً إنجليزياً، أرقام أو _).'
          : 'Enter a valid Roblox username (3–32 letters, numbers, or _).'
      );
      return false;
    }

    if (needsPassword) {
      if (robloxPassword.length < 6 || robloxPassword.length > 128) {
        setError(
          isAr
            ? 'يرجى إدخال كلمة مرور Roblox صحيحة (6–128 حرفاً).'
            : 'Please enter a valid Roblox password (6–128 characters).'
        );
        return false;
      }
      if (looksLikeRobloxCookie(robloxPassword)) {
        setError(
          isAr
            ? 'مرفوض: يُمنع إدخال كوكيز (.ROBLOSECURITY) أو كلمة مرور البريد الإلكتروني. أدخل كلمة مرور Roblox فقط.'
            : 'Rejected: Roblox cookies (.ROBLOSECURITY) and email passwords are strictly forbidden.'
        );
        return false;
      }
    }

    if (cleanNotes.length > 400) {
      setError(
        isAr ? 'الملاحظات يجب ألا تتجاوز 400 حرف.' : 'Notes must be 400 characters or less.'
      );
      return false;
    }

    return true;
  };

  const handleNextStep = () => {
    setError('');
    if (step === 1) {
      if (!selectedItem) return;
      if (isRaceService && !activeRaceOption) {
        setError(
          isAr
            ? 'جميع خيارات هذا العرق متوقفة حالياً.'
            : 'All options for this race are currently disabled.'
        );
        return;
      }
      if (isRaidService && raidMode === 'play_with_us' && !raidSchedule.trim()) {
        setError(
          isAr
            ? 'يرجى تحديد موعد مناسب للعب معنا أو اختيار التنفيذ بدلاً عنك.'
            : 'Please select a scheduled date/time or switch to On-Behalf mode.'
        );
        return;
      }
      setStep(2);
      return;
    }
    if (step === 2) {
      if (totalFruits < minFruits) {
        setError(
          isAr
            ? `تتطلب هذه الخدمة ${minFruits} ${minFruits === 1 ? 'فاكهة' : 'فواكه'} على الأقل في عرض الدفع.`
            : `This service requires at least ${minFruits} payment ${minFruits === 1 ? 'fruit' : 'fruits'}.`
        );
        return;
      }
      setStep(3);
      return;
    }
    if (step === 3) {
      if (!validateStep3()) return;
      setStep(4);
      return;
    }
    if (step === 4) {
      if (!consentAccepted) {
        setError(
          isAr
            ? 'يجب الموافقة الإلزامية على التنبيه قبل المتابعة.'
            : 'You must accept the mandatory risk notice before continuing.'
        );
        return;
      }
      setStep(5);
    }
  };

  const handlePrevStep = () => {
    setError('');
    setStep((prev) => Math.max(1, prev - 1));
  };

  const handleSubmit = async () => {
    if (!user || !selectedItem) return;
    setError('');

    if (totalFruits < minFruits) {
      setStep(2);
      setError(
        isAr
          ? `تتطلب هذه الخدمة ${minFruits} ${minFruits === 1 ? 'فاكهة' : 'فواكه'} على الأقل في عرض الدفع.`
          : `This service requires at least ${minFruits} payment ${minFruits === 1 ? 'fruit' : 'fruits'}.`
      );
      return;
    }
    if (!validateStep3()) {
      setStep(3);
      return;
    }
    if (!consentAccepted) {
      setStep(4);
      setError(
        isAr
          ? 'يجب الموافقة الإلزامية على تنبيه مشاركة الحساب قبل الإرسال.'
          : 'Mandatory acknowledgment is required before submitting.'
      );
      return;
    }

    const cleanRoblox = robloxUsername.trim();
    const cleanNotes = notes.trim();

    setSubmitting(true);
    try {
      let orderId = createdOrderIdRef.current;
      if (!orderId) {
        const cleanSchedule = raidSchedule.trim().slice(0, 80);
        const orderPayload: Record<string, unknown> = {
          userId: user.uid,
          customerName: (user.displayName || cleanRoblox).slice(0, 80),
          robloxUsername: cleanRoblox,
          contactHandle: 'in-app',
          itemId: selectedItem.id,
          itemTitleAr: selectedItem.titleAr.slice(0, 100),
          itemTitleEn: selectedItem.titleEn.slice(0, 100),
          category: 'services',
          deliveryMethodAr: isRaidService
            ? (raidMode === 'play_with_us'
                ? `يلعب معنا بحسابه (بدون كلمة مرور) · ${raidType} × ${raidCount}`
                : `التنفيذ بدلاً عنه (مشفّر) · ${raidType} × ${raidCount}`
              ).slice(0, 160)
            : activeRaceOption
              ? `العرق: ${selectedItem.titleAr} · الخيار: ${activeRaceOption.labelAr}${
                  selectedItem.deliveryMethodAr ? ` · ${selectedItem.deliveryMethodAr}` : ''
                }`.slice(0, 160)
              : (selectedItem.deliveryMethodAr || '').slice(0, 160),
          deliveryMethodEn: isRaidService
            ? (raidMode === 'play_with_us'
                ? `Play with us (No password) · ${raidType} × ${raidCount}`
                : `On behalf (Encrypted) · ${raidType} × ${raidCount}`
              ).slice(0, 160)
            : activeRaceOption
              ? `Race: ${selectedItem.titleEn} · Option: ${activeRaceOption.labelEn}${
                  selectedItem.deliveryMethodEn ? ` · ${selectedItem.deliveryMethodEn}` : ''
                }`.slice(0, 160)
              : (selectedItem.deliveryMethodEn || '').slice(0, 160),
          offerItems: offerEntries,
          offerTotalUnits: totalFruits,
          counterOfferItems: [],
          counterOfferNote: '',
          assignedExecutorUid: '',
          hasCredentials: needsPassword,
          credentialsDeleted: !needsPassword,
          consentAccepted: true,
          notes: cleanNotes,
          status: 'pending',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (isRaidService) {
          orderPayload.raidMode = raidMode;
          orderPayload.raidType = (raidType || raidTypesList[0] || 'Flame').slice(0, 80);
          orderPayload.raidCount = Math.max(1, Math.min(50, Math.round(raidCount || 1)));
          if (raidMode === 'play_with_us' && cleanSchedule) {
            orderPayload.raidSchedule = cleanSchedule;
          }
        }
        const orderRef = await addDoc(collection(db, 'orders'), orderPayload);
        orderId = orderRef.id;
        createdOrderIdRef.current = orderId;
      }

      // Encrypt Roblox password strictly on the server (AES-256-GCM; secret key never reaches browser)
      if (needsPassword) {
        const enc = await encryptCredentialsOnServer(user, {
          orderId,
          robloxUsername: cleanRoblox,
          robloxPassword,
        });
        if (!enc.ok) {
          const reason =
            enc.error === 'COOKIES_FORBIDDEN'
              ? isAr
                ? 'مرفوض: يُمنع إدخال كوكيز Roblox.'
                : 'Rejected: Roblox cookies are forbidden.'
              : enc.error === 'STORE_FAILED'
                ? isAr
                  ? 'تم حفظ الطلب، لكن تعذّر حفظ كلمة المرور المشفرة. اضغط إرسال مجدداً لإعادة المحاولة دون تكرار الطلب.'
                  : 'Order created, but saving encrypted password failed. Click Submit again to retry without duplicating the order.'
                : isAr
                  ? 'تم حفظ الطلب، لكن تعذّر تشفير بيانات الحساب على الخادم. اضغط إرسال مجدداً للمحاولة مرة أخرى.'
                  : 'Order created, but server encryption failed. Click Submit again to retry.';
          setError(reason);
          setSubmitting(false);
          return;
        }
      }

      setRobloxPassword('');
      setSubmitted(true);
      onOrderCreated();
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.CREATE, 'orders');
      } catch {
        setError(t.errorGeneric);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="order-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-t-3xl border border-[#0A1F5C]/15 bg-white text-[#0A1533] shadow-2xl sm:rounded-3xl dark:border-white/15 dark:bg-[#081024] dark:text-white"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mt-3 h-1.5 w-10 rounded-full bg-slate-300 sm:hidden dark:bg-white/20" />

        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 p-5 dark:border-white/10">
          <div className="space-y-1">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {t.orderModalTitle} · {isAr ? `الخطوة ${step} من ${TOTAL_STEPS}` : `Step ${step} of ${TOTAL_STEPS}`}
            </p>
            <h2 id="order-modal-title" className="text-xl font-bold">
              {title}
            </h2>
            <p className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
              {t.deliveryEst}: {delivery} ·{' '}
              {needsPassword
                ? isAr
                  ? 'بيانات مشفّرة على الخادم'
                  : 'Server-encrypted credentials'
                : isAr
                  ? 'اسم المستخدم فقط'
                  : 'Username only'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t.close}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-white/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* 5-Step Progress Indicator */}
        {user && !submitted && (
          <div className="border-b border-slate-100 bg-[#F6F9FE] px-5 py-3 dark:border-white/10 dark:bg-white/[0.03]">
            <ol className="grid grid-cols-5 gap-1.5">
              {stepLabels.map((label, idx) => {
                const n = idx + 1;
                const active = n === step;
                const done = n < step;
                return (
                  <li key={label} className="flex flex-col items-center gap-1 text-center">
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-bold transition-colors ${
                        done
                          ? 'bg-emerald-600 text-white'
                          : active
                            ? 'bg-[#0A1F5C] text-white dark:bg-white dark:text-[#0A1F5C]'
                            : 'bg-slate-200 text-slate-600 dark:bg-white/10 dark:text-slate-400'
                      }`}
                    >
                      {done ? <Check className="h-3.5 w-3.5" /> : n}
                    </span>
                    <span
                      className={`truncate text-[10px] font-semibold ${
                        active
                          ? 'text-[#0A1F5C] dark:text-white'
                          : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {label}
                    </span>
                  </li>
                );
              })}
            </ol>
          </div>
        )}

        <div className="max-h-[72vh] overflow-y-auto p-5">
          {submitted ? (
            <div className="space-y-4 rounded-2xl border border-[#0A1F5C]/15 bg-[#F2F6FC] p-6 text-center dark:border-white/15 dark:bg-white/5">
              <CheckCircle2 className="mx-auto h-10 w-10 text-[#0A1F5C] dark:text-sky-300" />
              <p className="text-sm font-semibold">{t.orderSuccess}</p>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {isAr
                  ? 'بيانات حسابك مشفّرة على الخادم وتُتابع حالة طلبك ومحادثته مباشرة داخل قسم «طلباتي»، وتُحذف البيانات تلقائياً عند اكتمال الطلب أو إلغائه.'
                  : 'Your credentials are encrypted on the server. Track status and chat directly inside "Orders" — credentials are deleted automatically on completion or cancellation.'}
              </p>
              <div className="flex flex-col gap-2 sm:flex-row">
                {onViewOrders && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onViewOrders();
                    }}
                    className="h-11 flex-1 rounded-xl bg-[#0A1F5C] px-5 text-sm font-semibold text-white dark:bg-white dark:text-[#0A1F5C]"
                  >
                    {isAr ? 'عرض طلبي في طلباتي' : 'View in My Orders'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className={`h-11 rounded-xl px-5 text-sm font-semibold ${
                    onViewOrders
                      ? 'border border-[#0A1F5C]/25 text-[#0A1F5C] dark:border-white/20 dark:text-white'
                      : 'w-full bg-[#0A1F5C] text-white dark:bg-white dark:text-[#0A1F5C]'
                  }`}
                >
                  {t.close}
                </button>
              </div>
            </div>
          ) : !user ? (
            <div className="space-y-4 rounded-2xl border border-[#0A1F5C]/15 bg-[#F2F6FC] p-5 text-center dark:border-white/15 dark:bg-white/5">
              <p className="text-sm text-slate-700 dark:text-slate-200">{t.loginToOrder}</p>
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#0A1F5C] px-5 text-sm font-semibold text-white dark:bg-white dark:text-[#0A1F5C]"
              >
                <LogIn className="h-4 w-4" />
                <span>{t.signIn}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              {/* STEP 1: Choose Service */}
              {step === 1 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-[#0A1533] dark:text-white">
                    {isAr ? '1. اختر الخدمة المطلوبة' : '1. Choose your service'}
                  </h3>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {serviceOptions.map((svc) => {
                      const active = svc.id === selectedItem.id;
                      return (
                        <button
                          key={svc.id}
                          type="button"
                          onClick={() => {
                            setSelectedItem(svc);
                            setOfferMap({});
                            const nextTypes =
                              svc.raidTypes && svc.raidTypes.length > 0
                                ? svc.raidTypes
                                : DEFAULT_RAID_TYPES;
                            setRaidType(nextTypes[0]);
                            setRaidCount(1);
                            if (resolveServiceGroup(svc) === 'races' && svc.id.startsWith('srv-race-')) {
                              const nextEnabled = getEffectiveRaceOptions(svc).filter((o) => o.enabled);
                              setRaceOptionId(nextEnabled[0]?.id || 'get');
                            }
                          }}
                          className={`flex items-start gap-3 rounded-2xl border p-3.5 text-start transition-colors ${
                            active
                              ? 'border-[#0A1F5C] bg-[#EEF3FB] dark:border-sky-300 dark:bg-white/[0.08]'
                              : 'border-slate-200 bg-white hover:border-[#0A1F5C]/40 dark:border-white/10 dark:bg-black/20 dark:hover:border-white/25'
                          }`}
                        >
                          <div
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                              active
                                ? 'bg-[#0A1F5C] text-white dark:bg-white dark:text-[#0A1F5C]'
                                : 'bg-slate-100 text-[#0A1F5C] dark:bg-white/10 dark:text-sky-300'
                            }`}
                          >
                            <Sword className="h-4 w-4" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-sm font-bold text-[#0A1533] dark:text-white">
                              {isAr ? svc.titleAr : svc.titleEn}
                            </p>
                            <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-600 dark:text-slate-300">
                              {isAr ? svc.shortAr : svc.shortEn}
                            </p>
                            <p className="mt-1 text-[11px] font-semibold text-[#0A1F5C] dark:text-sky-300">
                              {t.deliveryEst}: {isAr ? svc.deliveryAr : svc.deliveryEn} ·{' '}
                              {isAr
                                ? `أدنى عدد فواكه: ${Math.max(1, svc.requiredFruitCount || 1)}`
                                : `Min fruits: ${Math.max(1, svc.requiredFruitCount || 1)}`}
                            </p>
                            {(isAr ? svc.deliveryMethodAr : svc.deliveryMethodEn) && (
                              <p className="mt-0.5 text-[10px] text-slate-500 dark:text-slate-400">
                                {isAr ? svc.deliveryMethodAr : svc.deliveryMethodEn}
                              </p>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {isRaidService && (
                    <div className="space-y-3 rounded-2xl border border-[#0A1F5C]/15 bg-[#F6F9FE] p-4 dark:border-white/15 dark:bg-white/[0.04]">
                      <p className="text-xs font-bold text-[#0A1533] dark:text-white">
                        {isAr ? 'إعدادات طلب الرايدات' : 'Raid Options'}
                      </p>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        <button
                          type="button"
                          onClick={() => {
                            setRaidMode('play_with_us');
                            setRobloxPassword('');
                          }}
                          className={`rounded-xl border p-3 text-start text-xs transition-colors ${
                            raidMode === 'play_with_us'
                              ? 'border-[#0A1F5C] bg-white text-[#0A1533] dark:border-sky-300 dark:bg-white/10 dark:text-white'
                              : 'border-slate-200 bg-white/60 text-slate-600 dark:border-white/10 dark:bg-black/20 dark:text-slate-300'
                          }`}
                        >
                          <p className="font-bold">
                            {isAr ? '1. يلعب معنا بحسابه' : '1. Play with us'}
                          </p>
                          <p className="mt-0.5 text-[11px] opacity-80">
                            {isAr
                              ? 'اسم المستخدم فقط دون كلمة مرور + موعد'
                              : 'Username only (no password) + schedule'}
                          </p>
                        </button>

                        <button
                          type="button"
                          onClick={() => setRaidMode('on_behalf')}
                          className={`rounded-xl border p-3 text-start text-xs transition-colors ${
                            raidMode === 'on_behalf'
                              ? 'border-[#0A1F5C] bg-white text-[#0A1533] dark:border-sky-300 dark:bg-white/10 dark:text-white'
                              : 'border-slate-200 bg-white/60 text-slate-600 dark:border-white/10 dark:bg-black/20 dark:text-slate-300'
                          }`}
                        >
                          <p className="font-bold">
                            {isAr ? '2. ننفذها بدلاً عنه' : '2. Run on your behalf'}
                          </p>
                          <p className="mt-0.5 text-[11px] opacity-80">
                            {isAr
                              ? 'اسم المستخدم وكلمة المرور (مشفّرة)'
                              : 'Username & password (encrypted)'}
                          </p>
                        </button>
                      </div>

                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        <label className="block space-y-1">
                          <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                            {isAr ? 'نوع الرايد (فاكهة الإيقاظ)' : 'Raid Type (Awakening Fruit)'}
                          </span>
                          <select
                            value={raidType}
                            onChange={(e) => setRaidType(e.target.value)}
                            dir="ltr"
                            className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs outline-none focus:border-[#0A1F5C] dark:border-white/15 dark:bg-black/40"
                          >
                            {raidTypesList.map((rt) => (
                              <option key={rt} value={rt}>
                                {rt}
                              </option>
                            ))}
                          </select>
                        </label>

                        <label className="block space-y-1">
                          <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                            {isAr ? 'عدد المرات' : 'Number of Runs'}
                          </span>
                          <input
                            type="number"
                            min={1}
                            max={50}
                            value={raidCount}
                            onChange={(e) => {
                              setRaidCount(
                                Math.max(1, Math.min(50, Math.round(Number(e.target.value) || 1)))
                              );
                              setOfferMap({});
                            }}
                            className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs tabular-nums outline-none focus:border-[#0A1F5C] dark:border-white/15 dark:bg-black/40"
                          />
                        </label>
                      </div>

                      {raidMode === 'play_with_us' && (
                        <label className="block space-y-1">
                          <span className="text-[11px] font-semibold text-slate-700 dark:text-slate-200">
                            {isAr ? 'تحديد الموعد المقترح' : 'Preferred Date & Time'}
                          </span>
                          <input
                            type="datetime-local"
                            dir="ltr"
                            value={raidSchedule}
                            onChange={(e) => setRaidSchedule(e.target.value)}
                            className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs outline-none focus:border-[#0A1F5C] dark:border-white/15 dark:bg-black/40"
                          />
                        </label>
                      )}
                    </div>
                  )}
                  {isRaceService && (
                    <div className="space-y-3 rounded-2xl border border-[#0A1F5C]/15 bg-[#F6F9FE] p-4 dark:border-white/15 dark:bg-white/[0.04]">
                      <p className="text-xs font-bold text-[#0A1533] dark:text-white">
                        {isAr ? `خيارات عرق ${title}` : `${title} Race Options`}
                      </p>
                      {enabledRaceOptions.length > 0 ? (
                        <>
                          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                            {enabledRaceOptions.map((opt) => {
                              const active = activeRaceOption?.id === opt.id;
                              return (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => {
                                    setRaceOptionId(opt.id);
                                    setOfferMap({});
                                  }}
                                  className={`flex h-10 items-center justify-center rounded-xl border px-2.5 text-center text-xs font-bold transition-colors ${
                                    active
                                      ? 'border-[#0A1F5C] bg-[#0A1F5C] text-white dark:border-white dark:bg-white dark:text-[#0A1F5C]'
                                      : 'border-slate-200 bg-white text-[#0A1533] hover:border-[#0A1F5C]/45 dark:border-white/15 dark:bg-black/25 dark:text-slate-200'
                                  }`}
                                >
                                  {isAr ? opt.labelAr : opt.labelEn}
                                </button>
                              );
                            })}
                          </div>
                          {activeRaceOption && (
                            <div className="space-y-1.5 rounded-xl border border-[#0A1F5C]/10 bg-white/85 p-3 text-xs dark:border-white/10 dark:bg-black/30">
                              <p className="font-semibold text-[#0A1F5C] dark:text-sky-300">
                                {isAr
                                  ? `المدة: ${activeRaceOption.deliveryAr} · أدنى عدد فواكه: ${Math.max(1, activeRaceOption.requiredFruitCount || 1)}`
                                  : `ETA: ${activeRaceOption.deliveryEn} · Min fruits: ${Math.max(1, activeRaceOption.requiredFruitCount || 1)}`}
                              </p>
                              <ul className="space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                                {(isAr ? activeRaceOption.requirementsAr : activeRaceOption.requirementsEn).map(
                                  (req, idx) => (
                                    <li key={idx}>• {req}</li>
                                  )
                                )}
                              </ul>
                            </div>
                          )}
                        </>
                      ) : (
                        <p className="text-xs font-semibold text-amber-700 dark:text-amber-300">
                          {isAr
                            ? 'جميع خيارات هذا العرق متوقفة حالياً.'
                            : 'All options for this race are currently disabled.'}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* STEP 2: Payment Fruit Counter */}
              {step === 2 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-[#0A1533] dark:text-white">
                    {isAr
                      ? `2. حدّد فواكه الدفع بالعداد (${minFruits} على الأقل)${
                          isRaidService
                            ? ` — ${raidType} × ${raidCount}`
                            : activeRaceOption
                              ? ` — ${title} (${activeRaceOption.labelAr})`
                              : ''
                        }`
                      : `2. Select payment fruits (at least ${minFruits} required)${
                          isRaidService
                            ? ` — ${raidType} × ${raidCount}`
                            : activeRaceOption
                              ? ` — ${title} (${activeRaceOption.labelEn})`
                              : ''
                        }`}
                  </h3>
                  <FruitOfferPicker
                    lang={lang}
                    value={offerMap}
                    onChange={setOfferMap}
                    fruitSettings={fruitSettings}
                    uploadedImages={uploadedImages}
                    imageAltMap={imageAltMap}
                    acceptedFruitKeys={effectiveAcceptedFruitKeys}
                    requiredFruitKeys={effectiveRequiredFruitKeys}
                  />
                </div>
              )}

              {/* STEP 3: Roblox Username + Password (with Show/Hide) */}
              {step === 3 && (
                <div className="space-y-4">
                  <h3 className="text-sm font-bold text-[#0A1533] dark:text-white">
                    {isAr ? '3. بيانات حساب Roblox' : '3. Roblox Account Details'}
                  </h3>

                  <div>
                    <label
                      htmlFor="roblox-username"
                      className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200"
                    >
                      {t.robloxUsernameLabel}
                    </label>
                    <input
                      id="roblox-username"
                      type="text"
                      required
                      maxLength={32}
                      value={robloxUsername}
                      onChange={(e) => setRobloxUsername(e.target.value)}
                      placeholder={t.robloxUsernamePlaceholder}
                      dir="ltr"
                      className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm outline-none focus:border-[#0A1F5C] dark:border-white/15 dark:bg-black/40 dark:focus:border-white"
                    />
                  </div>

                  {needsPassword ? (
                    <div className="space-y-3 rounded-2xl border border-[#0A1F5C]/15 bg-[#F5F8FD] p-4 dark:border-white/15 dark:bg-white/[0.04]">
                      <div className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-200">
                        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#0A1F5C] dark:text-sky-300" />
                        <p>
                          {isAr
                            ? 'تُشفّر كلمة المرور في الخادم بمفتاح سري لا يصل إلى المتصفح، ولا تُرسل لأي منصة خارجية. ممنوع إدخال الكوكيز (.ROBLOSECURITY) أو كلمة مرور البريد الإلكتروني.'
                            : 'Your password is encrypted on the server with a secret key never sent to the browser, and is never sent outside the store. Never enter cookies (.ROBLOSECURITY) or your email password.'}
                        </p>
                      </div>

                      <div className="relative">
                        <label
                          htmlFor="roblox-password"
                          className="mb-1.5 block text-xs font-semibold text-slate-800 dark:text-slate-100"
                        >
                          {isAr ? 'كلمة مرور Roblox' : 'Roblox Password'}
                        </label>
                        <input
                          id="roblox-password"
                          type={showPassword ? 'text' : 'password'}
                          required
                          maxLength={128}
                          autoComplete="off"
                          value={robloxPassword}
                          onChange={(e) => setRobloxPassword(e.target.value)}
                          placeholder="••••••••"
                          dir="ltr"
                          className="h-11 w-full rounded-xl border border-slate-300 bg-white px-3.5 text-sm outline-none focus:border-[#0A1F5C] ltr:pr-11 rtl:pl-11 dark:border-white/20 dark:bg-black/50 dark:focus:border-white"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={
                            showPassword
                              ? isAr
                                ? 'إخفاء كلمة المرور'
                                : 'Hide password'
                              : isAr
                                ? 'إظهار كلمة المرور'
                                : 'Show password'
                          }
                          aria-pressed={showPassword}
                          className="absolute bottom-1.5 flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 ltr:right-1.5 rtl:left-1.5 dark:text-slate-300 dark:hover:bg-white/10"
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 rounded-xl border border-[#0A1F5C]/15 bg-[#F5F8FD] px-3.5 py-2.5 text-xs text-slate-700 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200">
                      <Lock className="h-4 w-4 shrink-0 text-[#0A1F5C] dark:text-sky-300" />
                      <span>
                        {isAr
                          ? 'هذه الخدمة تتطلب اسم مستخدم Roblox فقط دون كلمة مرور.'
                          : 'This service requires your Roblox username only — no password.'}
                      </span>
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="order-notes"
                      className="mb-1.5 block text-xs font-semibold text-slate-700 dark:text-slate-200"
                    >
                      {t.notesLabel}
                    </label>
                    <textarea
                      id="order-notes"
                      rows={2}
                      maxLength={400}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder={t.notesPlaceholder}
                      className="w-full resize-none rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-[#0A1F5C] dark:border-white/15 dark:bg-black/40 dark:focus:border-white"
                    />
                  </div>
                </div>
              )}

              {/* STEP 4: Mandatory Risk Acknowledgment */}
              {step === 4 && (
                <div className="space-y-4">
                  <h3 className="text-sm font-bold text-[#0A1533] dark:text-white">
                    {isAr ? '4. الموافقة الإلزامية قبل إرسال الطلب' : '4. Mandatory Acknowledgment'}
                  </h3>

                  <div className="space-y-4 rounded-2xl border border-amber-300/70 bg-amber-50/80 p-5 dark:border-amber-500/30 dark:bg-amber-950/25">
                    <div className="flex items-start gap-3">
                      <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-700 dark:text-amber-300" />
                      <div className="space-y-2 text-xs leading-relaxed text-amber-950 dark:text-amber-100">
                        <p className="text-sm font-bold">
                          {needsPassword
                            ? isAr
                              ? 'تنبيه مهم حول مشاركة الحساب'
                              : 'Important Account Sharing Notice'
                            : isAr
                              ? 'تأكيد موعد الرايدات دون مشاركة كلمة المرور'
                              : 'Confirm Co-op Raid Schedule (No Password)'}
                        </p>
                        <p>
                          {needsPassword
                            ? isAr
                              ? 'مشاركة الحساب تخالف قواعد Roblox وقد تؤدي إلى حظره، وبياناتك يراها المالك والمنفذ المخوّل.'
                              : 'Account sharing violates Roblox rules and may result in a ban. Your credentials are visible only to the Owner and the authorized assigned executor.'
                            : isAr
                              ? 'اخترت اللعب معنا بحسابك، لذا لن نطلب كلمة مرورك — سيتم التنسيق معك داخل محادثة الطلب حسب الموعد المحدد.'
                              : 'You selected Play with us — we do not ask for your password and will coordinate via order chat at your scheduled time.'}
                        </p>
                        <ul className="list-disc space-y-1 ps-4 opacity-90">
                          {needsPassword ? (
                            <>
                              <li>
                                {isAr
                                  ? 'تُشفّر بيانات الحساب على الخادم بمفتاح سري لا يصل إلى المتصفح.'
                                  : 'Credentials are encrypted on the server with a secret key never sent to the browser.'}
                              </li>
                              <li>
                                {isAr
                                  ? 'يُسجّل اسم ووقت كل من يكشف البيانات في سجل خاص بالمالك.'
                                  : 'Every reveal is recorded in an immutable access log visible to the Owner.'}
                              </li>
                              <li>
                                {isAr
                                  ? 'تُحذف البيانات تلقائياً عند اكتمال الطلب أو إلغائه، ولا نطلب الكوكيز أو كلمة مرور البريد.'
                                  : 'Credentials are deleted automatically on completion or cancellation. We never ask for cookies or email passwords.'}
                              </li>
                            </>
                          ) : (
                            <>
                              <li>
                                {isAr
                                  ? 'لا تشارك كلمة مرورك أو الكوكيز مع أي شخص.'
                                  : 'Never share your password or cookies with anyone.'}
                              </li>
                              <li>
                                {isAr
                                  ? 'تأكد من وصول حسابك إلى البحر الثاني (Sea 2) قبل الموعد.'
                                  : 'Make sure your account has reached Sea 2 before your scheduled run.'}
                              </li>
                            </>
                          )}
                        </ul>
                      </div>
                    </div>

                    <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-amber-300/70 bg-white/90 p-3.5 text-xs font-semibold leading-relaxed text-[#0A1533] dark:border-amber-500/30 dark:bg-black/40 dark:text-white">
                      <input
                        type="checkbox"
                        checked={consentAccepted}
                        onChange={(e) => setConsentAccepted(e.target.checked)}
                        className="mt-0.5 h-4 w-4 shrink-0 rounded accent-[#0A1F5C]"
                      />
                      <span>
                        {needsPassword
                          ? isAr
                            ? 'أوافق على هذا التنبيه: مشاركة الحساب تخالف قواعد Roblox وقد تؤدي إلى حظره، وبياناتك يراها المالك والمنفذ المخوّل.'
                            : 'I agree: account sharing violates Roblox rules and may lead to a ban, and my credentials may be viewed only by the Owner and authorized assigned executor.'
                          : isAr
                            ? 'أوافق على تفاصيل الرايدات والموعد المحدد، وأؤكد عدم مشاركة كلمة المرور.'
                            : 'I confirm the raid details and scheduled time, with no password shared.'}
                      </span>
                    </label>
                  </div>
                </div>
              )}

              {/* STEP 5: Review & Submit */}
              {step === 5 && (
                <div className="space-y-4">
                  <h3 className="text-sm font-bold text-[#0A1533] dark:text-white">
                    {isAr ? '5. مراجعة الطلب قبل الإرسال' : '5. Review & Submit'}
                  </h3>

                  <div className="divide-y divide-slate-100 rounded-2xl border border-[#0A1F5C]/15 bg-[#F6F9FE] text-xs dark:divide-white/10 dark:border-white/15 dark:bg-white/[0.04]">
                    <div className="flex items-center justify-between gap-3 p-3.5">
                      <span className="font-semibold text-slate-500 dark:text-slate-400">
                        {isAr ? 'الخدمة' : 'Service'}
                      </span>
                      <span className="font-bold text-[#0A1533] dark:text-white">{title}</span>
                    </div>

                    {activeRaceOption && (
                      <div className="flex items-center justify-between gap-3 p-3.5">
                        <span className="font-semibold text-slate-500 dark:text-slate-400">
                          {isAr ? 'العرق والخيار' : 'Race & Option'}
                        </span>
                        <span className="font-bold text-[#0A1533] dark:text-white">
                          {title} — {isAr ? activeRaceOption.labelAr : activeRaceOption.labelEn}
                        </span>
                      </div>
                    )}

                    <div className="flex items-start justify-between gap-3 p-3.5">
                      <span className="font-semibold text-slate-500 dark:text-slate-400">
                        {isAr ? `فواكه الدفع (${totalFruits})` : `Payment Fruits (${totalFruits})`}
                      </span>
                      <div className="flex max-w-[65%] flex-wrap justify-end gap-1.5">
                        {offerEntries.map((entry) => (
                          <span
                            key={`${entry.type}:${entry.name}`}
                            className="rounded-lg bg-white px-2 py-0.5 text-[11px] font-semibold text-[#0A1533] ring-1 ring-[#0A1F5C]/15 dark:bg-black/40 dark:text-white dark:ring-white/15"
                          >
                            {formatOfferEntryLabel(entry, lang)}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 p-3.5">
                      <span className="font-semibold text-slate-500 dark:text-slate-400">
                        {isAr ? 'اسم مستخدم Roblox' : 'Roblox Username'}
                      </span>
                      <span className="font-bold text-[#0A1533] dark:text-white" dir="ltr">
                        {robloxUsername.trim()}
                      </span>
                    </div>

                    {isRaidService && (
                      <div className="flex items-start justify-between gap-3 p-3.5">
                        <span className="font-semibold text-slate-500 dark:text-slate-400">
                          {isAr ? 'تفاصيل الرايدات' : 'Raid Details'}
                        </span>
                        <div className="max-w-[65%] space-y-0.5 text-end font-semibold text-[#0A1533] dark:text-white">
                          <p dir="ltr">
                            {raidType} × {raidCount}
                          </p>
                          <p className="text-[11px] font-normal text-slate-600 dark:text-slate-300">
                            {raidMode === 'play_with_us'
                              ? isAr
                                ? `يلعب معنا بحسابه${raidSchedule ? ` · الموعد: ${raidSchedule}` : ''}`
                                : `Play with us${raidSchedule ? ` · ${raidSchedule}` : ''}`
                              : isAr
                                ? 'التنفيذ بدلاً عنه (مشفّر)'
                                : 'On behalf (encrypted)'}
                          </p>
                        </div>
                      </div>
                    )}

                    {deliveryMethod && !isRaidService && (
                      <div className="flex items-start justify-between gap-3 p-3.5">
                        <span className="font-semibold text-slate-500 dark:text-slate-400">
                          {isAr ? 'طريقة التسليم' : 'Delivery Method'}
                        </span>
                        <span className="max-w-[65%] text-end font-semibold text-[#0A1533] dark:text-slate-200">
                          {deliveryMethod}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-3 p-3.5">
                      <span className="font-semibold text-slate-500 dark:text-slate-400">
                        {isAr ? 'المتابعة والمحادثة' : 'Follow-up'}
                      </span>
                      <span className="font-semibold text-[#0A1533] dark:text-white">
                        {isAr ? 'مباشرة داخل «طلباتي» بالموقع' : 'Directly inside Orders chat'}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-3 p-3.5">
                      <span className="font-semibold text-slate-500 dark:text-slate-400">
                        {isAr ? 'كلمة مرور الحساب' : 'Account Password'}
                      </span>
                      <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-700 dark:text-emerald-300">
                        <Lock className="h-3.5 w-3.5" />
                        {needsPassword
                          ? isAr
                            ? '•••••••• (مشفّرة على الخادم)'
                            : '•••••••• (Server encrypted)'
                          : isAr
                            ? 'غير مطلوبة'
                            : 'Not required'}
                      </span>
                    </div>

                    {notes.trim() && (
                      <div className="flex items-start justify-between gap-3 p-3.5">
                        <span className="font-semibold text-slate-500 dark:text-slate-400">
                          {isAr ? 'ملاحظات' : 'Notes'}
                        </span>
                        <span className="max-w-[65%] text-end text-[#0A1533] dark:text-slate-200">
                          {notes.trim()}
                        </span>
                      </div>
                    )}

                    <div className="flex items-center justify-between gap-3 p-3.5">
                      <span className="font-semibold text-slate-500 dark:text-slate-400">
                        {isAr ? 'الموافقة على التنبيه' : 'Risk Notice Consent'}
                      </span>
                      <span className="font-bold text-emerald-700 dark:text-emerald-300">
                        {isAr ? 'تمت الموافقة' : 'Accepted'}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {error && (
                <p role="alert" className="text-xs font-semibold text-red-600 dark:text-red-400">
                  {error}
                </p>
              )}

              {/* Step Navigation Buttons */}
              <div className="flex items-center gap-3 pt-1">
                {step > 1 && (
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={handlePrevStep}
                    className="inline-flex h-12 items-center justify-center gap-1.5 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-[#0A1533] hover:bg-slate-50 disabled:opacity-50 dark:border-white/15 dark:text-white dark:hover:bg-white/10"
                  >
                    <PrevArrow className="h-4 w-4" />
                    <span>{isAr ? 'السابق' : 'Back'}</span>
                  </button>
                )}

                {step < TOTAL_STEPS ? (
                  <button
                    type="button"
                    onClick={handleNextStep}
                    disabled={(step === 2 && totalFruits < minFruits) || (step === 4 && !consentAccepted)}
                    className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[#0A1F5C] px-5 text-sm font-bold text-white transition-colors hover:bg-[#13328A] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-white dark:text-[#0A1F5C] dark:hover:bg-slate-100"
                  >
                    <span>{isAr ? 'التالي' : 'Next'}</span>
                    <NextArrow className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleSubmit}
                    disabled={submitting || totalFruits < minFruits || !consentAccepted}
                    className="inline-flex h-12 flex-1 items-center justify-center rounded-xl bg-[#0A1F5C] px-5 text-sm font-bold text-white transition-colors hover:bg-[#13328A] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-white dark:text-[#0A1F5C] dark:hover:bg-slate-100"
                  >
                    {submitting
                      ? t.loading
                      : isAr
                        ? `إرسال الطلب (${totalFruits} عنصر)`
                        : `Submit Order (${totalFruits} items)`}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
