import React, { useEffect, useRef, useState } from 'react';
import {
  addDoc,
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
} from 'firebase/firestore';
import {
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  Globe,
  Loader2,
  LogIn,
  LogOut,
  MessageCircle,
  MessageSquare,
  Moon,
  Package,
  RefreshCw,
  Send,
  ShieldCheck,
  Sun,
  Trash2,
  XCircle,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  formatOfferEntryLabel,
  mapToOfferEntries,
  type FruitOfferEntry,
  type OfferMap,
} from '../data/fruits';
import { COPY, type Lang } from '../data/translations';
import {
  purgeCredentialsOnServer,
  revealCredentialsOnServer,
} from '../lib/credentialsApi';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { FruitOfferPicker } from './FruitOfferPicker';
import type { FruitSetting } from './AdminDashboard';
import type { ImageAltMeta } from '../data/mediaSlots';

export type OrderStatus =
  | 'pending'
  | 'counter_offer'
  | 'accepted'
  | 'in_progress'
  | 'completed'
  | 'rejected'
  | 'cancelled';

export interface OrderRecord {
  id: string;
  userId: string;
  customerName: string;
  itemTitleAr: string;
  itemTitleEn: string;
  category: 'services' | 'perm_fruits' | 'skins';
  robloxUsername: string;
  contactHandle: string;
  deliveryMethodAr?: string;
  deliveryMethodEn?: string;
  raidMode?: 'play_with_us' | 'on_behalf';
  raidType?: string;
  raidCount?: number;
  raidSchedule?: string;
  offerItems: FruitOfferEntry[];
  offerTotalUnits: number;
  counterOfferItems: FruitOfferEntry[];
  counterOfferNote: string;
  assignedExecutorUid: string;
  hasCredentials: boolean;
  credentialsDeleted: boolean;
  status: OrderStatus;
  notes: string;
  createdAt?: { seconds: number } | null;
}

interface ChatMessage {
  id: string;
  senderUid: string;
  senderName: string;
  senderRole: 'customer' | 'store';
  text: string;
  createdAt?: { seconds: number } | null;
}

interface OrdersViewProps {
  lang: Lang;
  user: User | null;
  isAdmin: boolean;
  isOwner?: boolean;
  canViewCredentials?: boolean;
  canChangeOrderStatus?: boolean;
  canCancelOrder?: boolean;
  canAssignExecutors?: boolean;
  canChatCustomers?: boolean;
  orders: OrderRecord[];
  storeOrders: OrderRecord[];
  loading: boolean;
  executorPublicKeyJwk?: string | null;
  fruitSettings?: Record<string, FruitSetting>;
  uploadedImages?: Record<string, string>;
  imageAltMap?: Record<string, ImageAltMeta>;
  onPublicKeyPublished?: (pubKeyJwk: string) => void;
  onSignIn: () => Promise<void>;
  onRefresh: () => Promise<void>;
  onBrowse: () => void;
  onOpenSupport?: () => void;
}

function statusMeta(status: OrderStatus, lang: Lang) {
  switch (status) {
    case 'completed':
      return {
        Icon: CheckCircle2,
        label: lang === 'ar' ? 'مكتمل' : 'Completed',
        cls: 'text-emerald-700 dark:text-emerald-400',
      };
    case 'accepted':
      return {
        Icon: CheckCircle2,
        label: lang === 'ar' ? 'تم قبول العرض' : 'Offer Accepted',
        cls: 'text-emerald-700 dark:text-emerald-400',
      };
    case 'in_progress':
      return {
        Icon: Loader2,
        label: lang === 'ar' ? 'قيد التنفيذ' : 'In Progress',
        cls: 'text-sky-700 dark:text-sky-400',
      };
    case 'counter_offer':
      return {
        Icon: RefreshCw,
        label: lang === 'ar' ? 'عرض مقابل' : 'Counter Offer',
        cls: 'text-amber-700 dark:text-amber-400',
      };
    case 'rejected':
      return {
        Icon: XCircle,
        label: lang === 'ar' ? 'مرفوض' : 'Rejected',
        cls: 'text-red-600 dark:text-red-400',
      };
    case 'cancelled':
      return {
        Icon: XCircle,
        label: lang === 'ar' ? 'ملغي' : 'Cancelled',
        cls: 'text-slate-500 dark:text-slate-400',
      };
    default:
      return {
        Icon: Clock,
        label: lang === 'ar' ? 'قيد الانتظار' : 'Pending',
        cls: 'text-[#0A1F5C] dark:text-sky-300',
      };
  }
}

function OrderChatPanel({
  orderId,
  user,
  isStoreRole,
  canSend = true,
  lang,
}: {
  orderId: string;
  user: User;
  isStoreRole: boolean;
  canSend?: boolean;
  lang: Lang;
}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const path = `orders/${orderId}/messages`;
    const q = query(collection(db, path), orderBy('createdAt', 'asc'), limit(50));
    const unsub = onSnapshot(
      q,
      (snap) => {
        setMessages(
          snap.docs.map((d) => {
            const data = d.data();
            return {
              id: d.id,
              senderUid: String(data.senderUid || ''),
              senderName: String(data.senderName || ''),
              senderRole: data.senderRole === 'store' ? 'store' : 'customer',
              text: String(data.text || ''),
              createdAt: data.createdAt || null,
            };
          })
        );
      },
      (error) => {
        try {
          handleFirestoreError(error, OperationType.LIST, path);
        } catch {
          // ignore after logging
        }
      }
    );
    return unsub;
  }, [orderId]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean || clean.length > 500) return;
    setSending(true);
    try {
      await addDoc(collection(db, `orders/${orderId}/messages`), {
        senderUid: user.uid,
        senderName: (user.displayName || (isStoreRole ? 'Abyss Store' : 'Customer')).slice(0, 60),
        senderRole: isStoreRole ? 'store' : 'customer',
        text: clean,
        createdAt: serverTimestamp(),
      });
      setDraft('');
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `orders/${orderId}/messages`);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mt-4 space-y-3 rounded-2xl border border-slate-200 bg-[#F6F9FE] p-3.5 dark:border-white/10 dark:bg-black/30">
      <div className="flex items-center gap-2 text-xs font-bold text-[#0A1533] dark:text-white">
        <MessageSquare className="h-4 w-4 text-[#0A1F5C] dark:text-sky-300" />
        <span>{lang === 'ar' ? 'محادثة الطلب' : 'Order Chat'}</span>
      </div>

      <div className="max-h-56 space-y-2 overflow-y-auto px-1">
        {messages.length === 0 ? (
          <p className="py-4 text-center text-xs text-slate-500 dark:text-slate-400">
            {lang === 'ar'
              ? 'لا توجد رسائل بعد. ابدأ المحادثة هنا.'
              : 'No messages yet. Start the conversation below.'}
          </p>
        ) : (
          messages.map((m) => {
            const mine = m.senderUid === user.uid;
            return (
              <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[82%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                    mine
                      ? 'bg-[#0A1F5C] text-white dark:bg-white dark:text-[#0A1F5C]'
                      : 'border border-slate-200 bg-white text-[#0A1533] dark:border-white/10 dark:bg-[#0D1833] dark:text-white'
                  }`}
                >
                  <p className="mb-0.5 text-[10px] font-semibold opacity-75">
                    {m.senderRole === 'store'
                      ? lang === 'ar'
                        ? 'المتجر'
                        : 'Store'
                      : m.senderName}
                  </p>
                  <p>{m.text}</p>
                </div>
              </div>
            );
          })
        )}
      </div>

      {canSend ? (
        <form onSubmit={handleSend} className="flex items-center gap-2">
          <input
            type="text"
            maxLength={500}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={lang === 'ar' ? 'اكتب رسالتك...' : 'Write a message...'}
            className="h-10 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-xs outline-none focus:border-[#0A1F5C] dark:border-white/15 dark:bg-[#081024] dark:focus:border-white"
          />
          <button
            type="submit"
            disabled={sending || !draft.trim()}
            aria-label={lang === 'ar' ? 'إرسال' : 'Send'}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#0A1F5C] text-white transition-colors hover:bg-[#13328A] disabled:opacity-45 dark:bg-white dark:text-[#0A1F5C]"
          >
            <Send className="h-4 w-4" />
          </button>
        </form>
      ) : (
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          {lang === 'ar'
            ? 'لا تملك صلاحية الرد في محادثات الزبائن.'
            : 'You do not have permission to reply in customer chats.'}
        </p>
      )}
    </div>
  );
}

export function OrdersView({
  lang,
  user,
  isAdmin,
  isOwner = false,
  canViewCredentials = false,
  canChangeOrderStatus = false,
  canCancelOrder = false,
  canAssignExecutors = false,
  canChatCustomers = false,
  orders,
  storeOrders,
  loading,
  fruitSettings,
  uploadedImages,
  imageAltMap,
  onSignIn,
  onRefresh,
  onBrowse,
  onOpenSupport,
}: OrdersViewProps) {
  const t = COPY[lang];
  const [scope, setScope] = useState<'mine' | 'store'>('mine');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [counterOrderId, setCounterOrderId] = useState<string | null>(null);
  const [counterMap, setCounterMap] = useState<OfferMap>({});
  const [counterNote, setCounterNote] = useState('');
  const [executorDrafts, setExecutorDrafts] = useState<Record<string, string>>({});
  const [revealedPasswords, setRevealedPasswords] = useState<Record<string, string>>({});
  const [credentialErrors, setCredentialErrors] = useState<Record<string, string>>({});
  const revealTimersRef = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  const effectiveIsOwner = isOwner;
  const effectiveCanChangeStatus = isOwner || canChangeOrderStatus;
  const effectiveCanCancel = isOwner || canCancelOrder;
  const effectiveCanAssignExecs = isOwner || canAssignExecutors;
  const effectiveCanChat = isOwner || canChatCustomers;

  useEffect(() => {
    const timers = revealTimersRef.current;
    return () => {
      Object.values(timers).forEach((timerId) => clearTimeout(timerId));
    };
  }, []);

  const visibleOrders = scope === 'store' ? storeOrders : orders;
  const canSeeStoreTab =
    effectiveIsOwner ||
    isAdmin ||
    effectiveCanChangeStatus ||
    effectiveCanCancel ||
    effectiveCanAssignExecs ||
    effectiveCanChat ||
    (user && storeOrders.some((o) => o.assignedExecutorUid === user.uid));

  const clearRevealedPassword = (orderId: string) => {
    if (revealTimersRef.current[orderId]) {
      clearTimeout(revealTimersRef.current[orderId]);
      delete revealTimersRef.current[orderId];
    }
    setRevealedPasswords((prev) => {
      if (!(orderId in prev)) return prev;
      const next = { ...prev };
      delete next[orderId];
      return next;
    });
  };

  const updateOrderFields = async (orderId: string, patch: Record<string, unknown>) => {
    setBusyId(orderId);
    try {
      await updateDoc(doc(db, 'orders', orderId), {
        ...patch,
        updatedAt: serverTimestamp(),
      });
      await onRefresh();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    } finally {
      setBusyId(null);
    }
  };

  const purgeCredentials = async (orderId: string) => {
    if (!user) return;
    try {
      await purgeCredentialsOnServer(user, orderId);
    } catch {
      // may already be purged
    }
    clearRevealedPassword(orderId);
    setCredentialErrors((prev) => {
      if (!(orderId in prev)) return prev;
      const next = { ...prev };
      delete next[orderId];
      return next;
    });
  };

  const handleCompleteAndPurge = async (order: OrderRecord) => {
    setBusyId(order.id);
    try {
      if (order.hasCredentials && !order.credentialsDeleted) {
        await purgeCredentials(order.id);
      }
      await updateDoc(doc(db, 'orders', order.id), {
        status: 'completed',
        credentialsDeleted: true,
        updatedAt: serverTimestamp(),
      });
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleCancelAndPurge = async (order: OrderRecord) => {
    setBusyId(order.id);
    try {
      if (order.hasCredentials && !order.credentialsDeleted) {
        await purgeCredentials(order.id);
      }
      await updateDoc(doc(db, 'orders', order.id), {
        status: 'cancelled',
        credentialsDeleted: true,
        updatedAt: serverTimestamp(),
      });
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleRejectAndPurge = async (order: OrderRecord) => {
    setBusyId(order.id);
    try {
      if (order.hasCredentials && !order.credentialsDeleted) {
        await purgeCredentials(order.id);
      }
      await updateDoc(doc(db, 'orders', order.id), {
        status: 'rejected',
        credentialsDeleted: true,
        updatedAt: serverTimestamp(),
      });
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleReveal = async (orderId: string) => {
    if (!user) return;
    if (revealedPasswords[orderId]) {
      clearRevealedPassword(orderId);
      return;
    }
    setBusyId(orderId);
    setCredentialErrors((prev) => {
      const next = { ...prev };
      delete next[orderId];
      return next;
    });
    try {
      const res = await revealCredentialsOnServer(user, orderId);
      if (!res.ok || !res.password) {
        const errMsg =
          res.error === 'CREDENTIALS_DELETED'
            ? lang === 'ar'
              ? 'تم حذف بيانات الحساب نهائياً.'
              : 'Credentials have been permanently deleted.'
            : res.error === 'CREDENTIALS_FORBIDDEN'
              ? lang === 'ar'
                ? 'لا تملك صلاحية عرض بيانات هذا الطلب.'
                : 'You do not have permission to view credentials for this order.'
              : lang === 'ar'
                ? 'تعذّر إظهار بيانات الحساب.'
                : 'Unable to reveal credentials.';
        setCredentialErrors((prev) => ({ ...prev, [orderId]: errMsg }));
        return;
      }
      const passwordText = res.password;
      setRevealedPasswords((prev) => ({ ...prev, [orderId]: passwordText }));
      if (revealTimersRef.current[orderId]) {
        clearTimeout(revealTimersRef.current[orderId]);
      }
      revealTimersRef.current[orderId] = setTimeout(() => {
        clearRevealedPassword(orderId);
      }, 30000);
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      setCredentialErrors((prev) => ({
        ...prev,
        [orderId]:
          message ||
          (lang === 'ar'
            ? 'تعذّر إظهار بيانات الحساب أو لا تملك الصلاحية.'
            : 'Unable to reveal credentials or access denied.'),
      }));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="mx-auto max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <div className="mb-6 flex flex-col gap-3 border-b border-white/20 pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white sm:text-3xl">
            {t.myOrders}
          </h1>
          <p className="mt-1 text-xs text-sky-100/85">
            {lang === 'ar'
              ? 'تابع حالة الطلب والعروض المقابلة والمحادثة المباشرة.'
              : 'Track order status, counter-offers, and direct chat.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {canSeeStoreTab && (
            <div className="flex items-center gap-1 rounded-xl bg-white/15 p-1 backdrop-blur-sm">
              <button
                type="button"
                onClick={() => setScope('mine')}
                className={`h-8 rounded-lg px-3 text-xs font-semibold ${
                  scope === 'mine'
                    ? 'bg-white text-[#0A1F5C]'
                    : 'text-white/90 hover:text-white'
                }`}
              >
                {lang === 'ar' ? 'طلباتي' : 'My Orders'}
              </button>
              <button
                type="button"
                onClick={() => setScope('store')}
                className={`h-8 rounded-lg px-3 text-xs font-semibold ${
                  scope === 'store'
                    ? 'bg-white text-[#0A1F5C]'
                    : 'text-white/90 hover:text-white'
                }`}
              >
                {lang === 'ar' ? `المتجر (${storeOrders.length})` : `Store (${storeOrders.length})`}
              </button>
            </div>
          )}

          {onOpenSupport && (
            <button
              type="button"
              onClick={onOpenSupport}
              className="inline-flex h-8 items-center gap-1.5 rounded-xl border border-white/25 bg-white/15 px-3 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-white/25"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              <span>{lang === 'ar' ? 'الدعم' : 'Support'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onBrowse}
            className="text-xs font-semibold text-sky-200 underline-offset-4 hover:underline"
          >
            {t.browseSections}
          </button>
        </div>
      </div>

      {/* Server-side Credential Encryption Notice */}
      {scope === 'store' && canSeeStoreTab && (
        <div className="mb-6 flex items-start gap-2.5 rounded-2xl border border-white/25 bg-white/82 p-4 text-xs text-slate-700 backdrop-blur-md dark:border-white/15 dark:bg-white/[0.06] dark:text-slate-300">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#0A1F5C] dark:text-sky-300" />
          <p className="leading-relaxed">
            {lang === 'ar'
              ? 'بيانات الحسابات مشفّرة في الخادم بمفتاح سري لا يصل للمتصفح، وتظهر مخفية (••••••••). يُسجَّل كل كشف مع الاسم والوقت، وتُحذف البيانات تلقائياً عند إتمام الطلب أو إلغائه.'
              : 'Account credentials are encrypted server-side with a secret key that never reaches the browser and stay masked (••••••••). Every reveal is audit-logged and credentials are auto-deleted on completion or cancellation.'}
          </p>
        </div>
      )}

      {!user ? (
        <div className="rounded-2xl border border-white/25 bg-white/86 p-10 text-center backdrop-blur-md dark:border-white/12 dark:bg-white/[0.06]">
          <Package className="mx-auto mb-3 h-10 w-10 text-[#0A1F5C] dark:text-sky-300" />
          <p className="mb-5 text-sm text-slate-600 dark:text-slate-300">{t.loginToOrder}</p>
          <button
            type="button"
            onClick={onSignIn}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#0A1F5C] px-6 text-sm font-semibold text-white dark:bg-white dark:text-[#0A1F5C]"
          >
            <LogIn className="h-4 w-4" />
            <span>{t.signIn}</span>
          </button>
        </div>
      ) : loading ? (
        <div className="py-12 text-center text-sm text-slate-500">{t.loading}</div>
      ) : visibleOrders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/35 bg-white/80 p-10 text-center backdrop-blur-md dark:border-white/15 dark:bg-white/[0.05]">
          <Package className="mx-auto mb-3 h-9 w-9 text-[#0A1F5C]/70 dark:text-sky-300/80" />
          <h2 className="text-base font-bold text-[#0A1533] dark:text-white">
            {t.ordersEmptyTitle}
          </h2>
          <p className="mx-auto mt-2 max-w-sm text-sm text-slate-600 dark:text-slate-300">
            {t.ordersEmptyDesc}
          </p>
        </div>
      ) : (
        <ul className="space-y-4">
          {visibleOrders.map((order) => {
            const { Icon, label, cls } = statusMeta(order.status, lang);
            const isExpanded = expandedId === order.id;
            const isAssigned = user.uid === order.assignedExecutorUid;
            const isStoreRole =
              effectiveIsOwner ||
              isAdmin ||
              isAssigned ||
              effectiveCanChangeStatus ||
              effectiveCanCancel ||
              effectiveCanAssignExecs ||
              effectiveCanChat;
            const canRevealThisOrder =
              order.hasCredentials &&
              !order.credentialsDeleted &&
              !['completed', 'cancelled', 'rejected'].includes(order.status) &&
              (effectiveIsOwner || (canViewCredentials && isAssigned));
            const revealedPass = revealedPasswords[order.id];

            return (
              <li
                key={order.id}
                className="rounded-2xl border border-white/25 bg-white/86 p-5 backdrop-blur-md dark:border-white/12 dark:bg-white/[0.06]"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className={`inline-flex items-center gap-1 font-semibold ${cls}`}>
                        <Icon className="h-3.5 w-3.5" />
                        {label}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">#{order.id.slice(0, 6).toUpperCase()}</span>
                      {order.hasCredentials && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            {order.credentialsDeleted
                              ? lang === 'ar'
                                ? 'تم حذف بيانات الدخول'
                                : 'Credentials deleted'
                              : lang === 'ar'
                                ? 'بيانات مشفّرة'
                                : 'Encrypted'}
                          </span>
                        </>
                      )}
                    </div>

                    <h2 className="text-base font-bold text-[#0A1533] dark:text-white">
                      {lang === 'ar' ? order.itemTitleAr : order.itemTitleEn}
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-300" dir="ltr">
                      {order.robloxUsername}
                      {order.contactHandle && order.contactHandle !== 'in-app'
                        ? ` · ${order.contactHandle}`
                        : ''}
                    </p>
                    {(lang === 'ar' ? order.deliveryMethodAr : order.deliveryMethodEn) && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {lang === 'ar' ? 'طريقة التسليم: ' : 'Delivery: '}
                        {lang === 'ar' ? order.deliveryMethodAr : order.deliveryMethodEn}
                      </p>
                    )}
                    {order.raidType && (
                      <p className="text-[11px] font-medium text-[#0A1F5C] dark:text-sky-300">
                        {lang === 'ar' ? 'الرايد: ' : 'Raid: '}
                        {order.raidType} × {order.raidCount || 1} ·{' '}
                        {order.raidMode === 'play_with_us'
                          ? lang === 'ar'
                            ? 'يلعب معنا بحسابه (بدون كلمة مرور)'
                            : 'Play with us (No password)'
                          : lang === 'ar'
                            ? 'التنفيذ بدلاً عنه'
                            : 'On behalf'}
                        {order.raidSchedule
                          ? ` · ${lang === 'ar' ? 'الموعد: ' : 'Schedule: '}${order.raidSchedule}`
                          : ''}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : order.id)}
                    className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#0A1F5C]/20 px-3.5 text-xs font-semibold text-[#0A1F5C] hover:bg-[#F2F6FC] dark:border-white/15 dark:text-white dark:hover:bg-white/10"
                  >
                    <MessageSquare className="h-3.5 w-3.5" />
                    <span>
                      {isExpanded
                        ? lang === 'ar'
                          ? 'إخفاء التفاصيل'
                          : 'Hide'
                        : lang === 'ar'
                          ? 'التفاصيل والمحادثة'
                          : 'Details & Chat'}
                    </span>
                  </button>
                </div>

                {/* Customer Fruit Offer Summary */}
                <div className="mt-3 space-y-2 border-t border-slate-100 pt-3 text-xs dark:border-white/10">
                  <div>
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      {lang === 'ar' ? 'عرض العميل: ' : 'Customer Offer: '}
                    </span>
                    <span className="tabular-nums text-slate-600 dark:text-slate-300">
                      {order.offerItems.length > 0
                        ? order.offerItems.map((e) => formatOfferEntryLabel(e, lang)).join(' · ')
                        : '—'}
                    </span>
                  </div>

                  {order.counterOfferItems.length > 0 && (
                    <div className="rounded-xl border border-amber-300/60 bg-amber-50/70 p-2.5 text-amber-950 dark:border-amber-500/30 dark:bg-amber-950/20 dark:text-amber-200">
                      <p className="font-bold">
                        {lang === 'ar' ? 'العرض المقابل من المتجر:' : 'Store Counter-Offer:'}
                      </p>
                      <p className="mt-0.5 tabular-nums">
                        {order.counterOfferItems
                          .map((e) => formatOfferEntryLabel(e, lang))
                          .join(' · ')}
                      </p>
                      {order.counterOfferNote && <p className="mt-1">{order.counterOfferNote}</p>}
                    </div>
                  )}

                  {order.notes && (
                    <p className="text-slate-500 dark:text-slate-400">{order.notes}</p>
                  )}
                </div>

                {/* Customer Actions */}
                {scope === 'mine' && (order.status === 'pending' || order.status === 'counter_offer') && (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {order.status === 'counter_offer' && (
                      <button
                        type="button"
                        disabled={busyId === order.id}
                        onClick={() => updateOrderFields(order.id, { status: 'accepted' })}
                        className="h-9 rounded-xl bg-[#0A1F5C] px-4 text-xs font-semibold text-white dark:bg-white dark:text-[#0A1F5C]"
                      >
                        {lang === 'ar' ? 'قبول العرض المقابل' : 'Accept Counter-Offer'}
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busyId === order.id}
                      onClick={() => handleCancelAndPurge(order)}
                      className="h-9 rounded-xl border border-red-200 px-3.5 text-xs font-semibold text-red-600 hover:bg-red-50 dark:border-red-500/30 dark:text-red-400"
                    >
                      {t.cancelOrder}
                    </button>
                  </div>
                )}

                {/* Store Admin / Executor Controls */}
                {scope === 'store' && isStoreRole && (
                  <div className="mt-4 space-y-3 border-t border-slate-100 pt-3 dark:border-white/10">
                    <div className="flex flex-wrap items-center gap-2">
                      {effectiveCanChangeStatus && order.status === 'pending' && (
                        <>
                          <button
                            type="button"
                            disabled={busyId === order.id}
                            onClick={() => updateOrderFields(order.id, { status: 'accepted' })}
                            className="h-9 rounded-xl bg-emerald-700 px-3.5 text-xs font-semibold text-white hover:bg-emerald-800"
                          >
                            {lang === 'ar' ? 'قبول العرض' : 'Accept Offer'}
                          </button>
                          <button
                            type="button"
                            disabled={busyId === order.id}
                            onClick={() => {
                              setCounterOrderId(counterOrderId === order.id ? null : order.id);
                              setCounterMap({});
                              setCounterNote('');
                            }}
                            className="h-9 rounded-xl bg-amber-600 px-3.5 text-xs font-semibold text-white hover:bg-amber-700"
                          >
                            {lang === 'ar' ? 'عرض مقابل' : 'Counter Offer'}
                          </button>
                          <button
                            type="button"
                            disabled={busyId === order.id}
                            onClick={() => handleRejectAndPurge(order)}
                            className="h-9 rounded-xl border border-red-200 px-3.5 text-xs font-semibold text-red-600 hover:bg-red-50 dark:border-red-500/30 dark:text-red-400"
                          >
                            {lang === 'ar' ? 'رفض العرض' : 'Reject'}
                          </button>
                        </>
                      )}

                      {effectiveCanChangeStatus && order.status === 'accepted' && (
                        <button
                          type="button"
                          disabled={busyId === order.id}
                          onClick={() => updateOrderFields(order.id, { status: 'in_progress' })}
                          className="h-9 rounded-xl bg-[#0A1F5C] px-3.5 text-xs font-semibold text-white dark:bg-white dark:text-[#0A1F5C]"
                        >
                          {lang === 'ar' ? 'بدء التنفيذ' : 'Start Work'}
                        </button>
                      )}

                      {effectiveCanChangeStatus &&
                        (order.status === 'accepted' || order.status === 'in_progress') && (
                          <button
                            type="button"
                            disabled={busyId === order.id}
                            onClick={() => handleCompleteAndPurge(order)}
                            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 text-xs font-semibold text-white hover:bg-emerald-800"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>
                              {lang === 'ar'
                                ? 'إتمام وحذف كلمة المرور'
                                : 'Complete & Delete Password'}
                            </span>
                          </button>
                        )}

                      {effectiveCanCancel &&
                        !['completed', 'cancelled', 'rejected'].includes(order.status) && (
                          <button
                            type="button"
                            disabled={busyId === order.id}
                            onClick={() => handleCancelAndPurge(order)}
                            className="h-9 rounded-xl border border-red-200 px-3.5 text-xs font-semibold text-red-600 hover:bg-red-50 dark:border-red-500/30 dark:text-red-400"
                          >
                            {t.cancelOrder}
                          </button>
                        )}
                    </div>

                    {/* Masked Credential Reveal (Owner or Authorized Assigned Executor ONLY) */}
                    {canRevealThisOrder && (
                      <div className="flex flex-col gap-2 rounded-xl border border-[#0A1F5C]/15 bg-[#F5F8FD] p-3 sm:flex-row sm:items-center sm:justify-between dark:border-white/15 dark:bg-white/[0.04]">
                        <div className="min-w-0 text-xs">
                          <span className="font-semibold text-slate-700 dark:text-slate-200">
                            {lang === 'ar' ? 'كلمة مرور Roblox: ' : 'Roblox Password: '}
                          </span>
                          <span
                            className="font-mono font-bold text-[#0A1533] dark:text-white"
                            dir="ltr"
                          >
                            {revealedPass ?? '••••••••'}
                          </span>
                          {revealedPass && (
                            <span className="ms-2 text-[10px] text-amber-700 dark:text-amber-300">
                              {lang === 'ar' ? '(تُخفى تلقائياً خلال 30 ثانية)' : '(auto-hides in 30s)'}
                            </span>
                          )}
                        </div>
                        <button
                          type="button"
                          disabled={busyId === order.id}
                          onClick={() => handleToggleReveal(order.id)}
                          className="inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#0A1F5C]/25 bg-white px-3 text-xs font-semibold text-[#0A1F5C] hover:bg-slate-50 disabled:opacity-50 dark:border-white/20 dark:bg-black/40 dark:text-white"
                        >
                          {revealedPass ? (
                            <>
                              <EyeOff className="h-3.5 w-3.5" />
                              <span>{lang === 'ar' ? 'إخفاء' : 'Hide'}</span>
                            </>
                          ) : (
                            <>
                              <Eye className="h-3.5 w-3.5" />
                              <span>{lang === 'ar' ? 'إظهار' : 'Reveal'}</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}

                    {credentialErrors[order.id] && (
                      <p className="text-xs font-medium text-red-600 dark:text-red-400">
                        {credentialErrors[order.id]}
                      </p>
                    )}

                    {/* Assign executor UID */}
                    {effectiveCanAssignExecs && (
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                        <input
                          type="text"
                          value={executorDrafts[order.id] ?? order.assignedExecutorUid}
                          onChange={(e) =>
                            setExecutorDrafts((prev) => ({ ...prev, [order.id]: e.target.value }))
                          }
                          placeholder={lang === 'ar' ? 'UID المنفّذ المعيّن' : 'Assigned Executor UID'}
                          dir="ltr"
                          className="h-9 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-xs dark:border-white/15 dark:bg-black/40"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            updateOrderFields(order.id, {
                              assignedExecutorUid: (
                                executorDrafts[order.id] ?? order.assignedExecutorUid
                              ).trim(),
                            })
                          }
                          className="h-9 rounded-lg border border-[#0A1F5C]/20 px-3 text-xs font-semibold text-[#0A1F5C] dark:border-white/20 dark:text-white"
                        >
                          {lang === 'ar' ? 'تعيين المنفّذ' : 'Assign Executor'}
                        </button>
                      </div>
                    )}

                    {/* Counter-offer composer */}
                    {effectiveCanChangeStatus && counterOrderId === order.id && (
                      <div className="space-y-3 rounded-2xl border border-amber-300/60 p-3 dark:border-amber-500/30">
                        <FruitOfferPicker
                          lang={lang}
                          value={counterMap}
                          onChange={setCounterMap}
                          fruitSettings={fruitSettings}
                          uploadedImages={uploadedImages}
                          imageAltMap={imageAltMap}
                        />
                        <input
                          type="text"
                          maxLength={300}
                          value={counterNote}
                          onChange={(e) => setCounterNote(e.target.value)}
                          placeholder={lang === 'ar' ? 'ملاحظة العرض المقابل...' : 'Counter-offer note...'}
                          className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-white/15 dark:bg-black/40"
                        />
                        <button
                          type="button"
                          disabled={mapToOfferEntries(counterMap).length === 0 || busyId === order.id}
                          onClick={async () => {
                            await updateOrderFields(order.id, {
                              status: 'counter_offer',
                              counterOfferItems: mapToOfferEntries(counterMap),
                              counterOfferNote: counterNote.trim(),
                            });
                            setCounterOrderId(null);
                          }}
                          className="h-10 w-full rounded-xl bg-amber-600 text-xs font-bold text-white hover:bg-amber-700 disabled:opacity-50"
                        >
                          {lang === 'ar' ? 'إرسال العرض المقابل' : 'Send Counter-Offer'}
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {isExpanded && (
                  <OrderChatPanel
                    orderId={order.id}
                    user={user}
                    isStoreRole={isStoreRole && scope === 'store'}
                    canSend={scope === 'mine' ? true : effectiveCanChat || isAssigned}
                    lang={lang}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

interface AccountViewProps {
  lang: Lang;
  dark: boolean;
  user: User | null;
  robloxUsername: string;
  onSaveRoblox: (val: string) => Promise<void>;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onToggleLang: () => void;
  onToggleTheme: () => void;
}

export function AccountView({
  lang,
  dark,
  user,
  robloxUsername,
  onSaveRoblox,
  onSignIn,
  onSignOut,
  onToggleLang,
  onToggleTheme,
}: AccountViewProps) {
  const t = COPY[lang];
  const [draft, setDraft] = useState(robloxUsername);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState(false);

  useEffect(() => {
    setDraft(robloxUsername);
  }, [robloxUsername]);

  return (
    <section className="mx-auto max-w-2xl px-4 py-10 sm:px-6 sm:py-14">
      <h1 className="mb-8 border-b border-white/20 pb-4 text-2xl font-bold text-white sm:text-3xl">
        {t.account}
      </h1>

      {!user ? (
        <div className="space-y-4 rounded-2xl border border-white/25 bg-white/86 p-8 text-center backdrop-blur-md dark:border-white/12 dark:bg-white/[0.06]">
          <p className="text-sm text-slate-600 dark:text-slate-300">{t.authHint}</p>
          <button
            type="button"
            onClick={onSignIn}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#0A1F5C] px-6 text-sm font-semibold text-white dark:bg-white dark:text-[#0A1F5C]"
          >
            <LogIn className="h-4 w-4" />
            <span>{t.signIn}</span>
          </button>
        </div>
      ) : (
        <div className="space-y-6 rounded-2xl border border-white/25 bg-white/86 p-6 backdrop-blur-md dark:border-white/12 dark:bg-white/[0.06]">
          <div className="flex items-center gap-4">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName || t.account}
                referrerPolicy="no-referrer"
                className="h-14 w-14 rounded-full object-cover ring-2 ring-[#0A1F5C]/15 dark:ring-white/20"
              />
            ) : (
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#0A1F5C] text-lg font-bold text-white">
                {(user.displayName || 'A')[0]}
              </div>
            )}
            <div className="min-w-0">
              <h2 className="truncate text-lg font-bold text-[#0A1533] dark:text-white">
                {user.displayName}
              </h2>
              <p className="truncate text-xs text-slate-500 dark:text-slate-400" dir="ltr">
                {user.email}
              </p>
              <p className="truncate pt-0.5 text-[11px] text-slate-400" dir="ltr">
                UID: {user.uid}
              </p>
            </div>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setSaving(true);
              setSavedMsg(false);
              try {
                await onSaveRoblox(draft.trim());
                setSavedMsg(true);
              } finally {
                setSaving(false);
              }
            }}
            className="space-y-3 border-t border-slate-100 pt-5 dark:border-white/10"
          >
            <label htmlFor="acc-roblox" className="block text-xs font-semibold">
              {t.robloxUsernameLabel}
            </label>
            <input
              id="acc-roblox"
              type="text"
              maxLength={32}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={t.robloxUsernamePlaceholder}
              dir="ltr"
              className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm outline-none focus:border-[#0A1F5C] dark:border-white/15 dark:bg-black/40 dark:focus:border-white"
            />
            <button
              type="submit"
              disabled={saving}
              className="h-10 rounded-xl bg-[#0A1F5C] px-5 text-xs font-semibold text-white transition-colors hover:bg-[#13328A] disabled:opacity-60 dark:bg-white dark:text-[#0A1F5C]"
            >
              {saving ? t.loading : t.saveProfile}
            </button>
            {savedMsg && (
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                {t.profileSaved}
              </p>
            )}
          </form>

          <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-5 dark:border-white/10">
            <button
              type="button"
              onClick={onToggleLang}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 px-4 text-xs font-semibold dark:border-white/15"
            >
              <Globe className="h-4 w-4" />
              <span>{lang === 'ar' ? 'English (LTR)' : 'العربية (RTL)'}</span>
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 px-4 text-xs font-semibold dark:border-white/15"
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              <span>{dark ? t.themeToLight : t.themeToDark}</span>
            </button>
            <button
              type="button"
              onClick={onSignOut}
              className="ms-auto inline-flex h-10 items-center gap-2 rounded-xl border border-red-200 px-4 text-xs font-semibold text-red-600 transition-colors hover:bg-red-50 dark:border-red-500/30 dark:text-red-400 dark:hover:bg-red-500/10"
            >
              <LogOut className="h-4 w-4" />
              <span>{t.signOut}</span>
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
