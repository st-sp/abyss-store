import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Eye,
  EyeOff,
  Flame,
  ImageOff,
  Images,
  KeyRound,
  Mail,
  Package,
  Plus,
  RefreshCw,
  Search,
  Shield,
  SlidersHorizontal,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  DEFAULT_RAID_TYPES,
  getEffectiveRaceOptions,
  resolveServiceGroup,
  resolveServiceImage,
  type CatalogItem,
  type CategoryId,
  type RaceOptionConfig,
  type RaidFruitRule,
} from '../data/catalog';
import {
  PAYMENT_FRUITS,
  formatOfferEntryLabel,
  mapToOfferEntries,
  matchFilenameToPaymentFruit,
  safeFruitDocId,
  type OfferFruitType,
  type OfferMap,
} from '../data/fruits';
import { hasCustomFruitImage, resolveFruitImage } from '../data/fruitImages';
import {
  buildAllMediaSlots,
  resolveEffectiveSlotImage,
  resolveSlotAlt,
  type ImageAltMeta,
} from '../data/mediaSlots';
import type { Lang } from '../data/translations';
import {
  purgeCredentialsOnServer,
  revealCredentialsOnServer,
} from '../lib/credentialsApi';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { isSafeImageDataUrl, processUploadedImage } from '../lib/imageUpload';
import { isValidSupportEmail } from './SupportEmailBlock';
import {
  getRoleDisplayName,
  isOwnerRole,
  resolveRolePermissions,
  type CredentialAccessLog,
  type RoleAuditLog,
  type RoleDefinition,
  type RolePermissions,
  type UserRole,
} from '../data/roles';
import { FruitOfferPicker } from './FruitOfferPicker';
import { MediaLibraryTab } from './MediaLibraryTab';
import { UsersAndRolesTab } from './UsersAndRolesTab';
import type { OrderRecord, OrderStatus } from './OrdersAndAccountViews';

export { safeFruitDocId };
export type { UserRole };

export interface CategorySetting {
  categoryId: CategoryId;
  titleAr: string;
  titleEn: string;
  descAr: string;
  descEn: string;
  visible: boolean;
}

export interface FruitSetting {
  fruitKey: string; // Firestore-safe doc id e.g. "normal-Kitsune"
  name: string;
  type: OfferFruitType;
  tradable: boolean;
}

export interface DirectoryUser {
  uid: string;
  displayName: string;
  email: string;
  robloxUsername: string;
  role: UserRole;
}

interface BulkUploadResult {
  filename: string;
  status: 'uploaded' | 'unmatched' | 'error';
  matchedName?: string;
  matchedDocId?: string;
  reason?: string;
  pendingDataUrl?: string;
}

interface AdminDashboardProps {
  lang: Lang;
  user: User;
  role: UserRole;
  serviceCategory: CategorySetting;
  items: CatalogItem[];
  fruitSettings: Record<string, FruitSetting>;
  uploadedImages: Record<string, string>;
  imageAltMap: Record<string, ImageAltMeta>;
  orders: OrderRecord[];
  usersDirectory: DirectoryUser[];
  customRoles: RoleDefinition[];
  roleAuditLogs: RoleAuditLog[];
  credentialAccessLogs?: CredentialAccessLog[];
  reviewsCount: number;
  avgRating: number;
  executorPublicKeyJwk?: string | null;
  initialTab?: DashTab;
  onPublicKeyPublished?: (pubKeyJwk: string) => void;
  onSaveCategory: (setting: CategorySetting) => Promise<void>;
  onSaveItem: (item: CatalogItem & { visible: boolean }) => Promise<void>;
  onToggleItemVisibility: (item: CatalogItem, visible: boolean) => Promise<void>;
  hiddenItemIds: Set<string>;
  onSaveFruitSetting: (setting: FruitSetting) => Promise<void>;
  onUploadImage: (id: string, dataUrl: string, altMeta?: ImageAltMeta) => Promise<void>;
  onUpdateImageAlt: (id: string, altAr: string, altEn: string) => Promise<void>;
  onDeleteImage: (id: string) => Promise<void>;
  onSaveUserRole: (
    targetUser: DirectoryUser,
    nextRole: string,
    reason: string
  ) => Promise<void>;
  onSaveRoleDefinition: (def: {
    id: string;
    nameAr: string;
    nameEn: string;
    description: string;
    permissions: RolePermissions;
    isNew: boolean;
  }) => Promise<void>;
  onDeleteRoleDefinition: (roleId: string) => Promise<void>;
  onRefreshAuditLogs: () => Promise<void>;
  onRefreshCredentialLogs?: () => Promise<void>;
  onRefreshOrders: () => Promise<void>;
  supportEmail: string;
  onSaveSupportEmail: (email: string) => Promise<void>;
}

export type DashTab = 'stats' | 'media' | 'orders' | 'services' | 'fruits' | 'users';

export function AdminDashboard({
  lang,
  user,
  role,
  serviceCategory,
  items,
  fruitSettings,
  uploadedImages,
  imageAltMap,
  orders,
  usersDirectory,
  customRoles,
  roleAuditLogs,
  credentialAccessLogs = [],
  reviewsCount,
  avgRating,
  initialTab,
  onSaveCategory,
  onSaveItem,
  onToggleItemVisibility,
  hiddenItemIds,
  onSaveFruitSetting,
  onUploadImage,
  onUpdateImageAlt,
  onDeleteImage,
  onSaveUserRole,
  onSaveRoleDefinition,
  onDeleteRoleDefinition,
  onRefreshAuditLogs,
  onRefreshCredentialLogs,
  onRefreshOrders,
  supportEmail,
  onSaveSupportEmail,
}: AdminDashboardProps) {
  const isSuperAdmin = isOwnerRole(role);
  const perms = useMemo(
    () => resolveRolePermissions(role, customRoles),
    [role, customRoles]
  );
  const canViewStats = isSuperAdmin || perms.viewAnalytics;
  const canManageMedia = isSuperAdmin || perms.manageFruits;
  const canManageServices = isSuperAdmin || perms.manageServices;
  const canManageFruits = isSuperAdmin || perms.manageFruits;
  const canAssignExecs = isSuperAdmin || perms.assignExecutors;
  const canChangeStatus = isSuperAdmin || perms.changeOrderStatus;
  const canCancelOrders = isSuperAdmin || perms.cancelOrder;
  const canManageUsersTab = isSuperAdmin || perms.manageUsers;
  const canManageOrdersTab =
    isSuperAdmin ||
    role === 'executor' ||
    perms.viewOrders ||
    perms.assignExecutors ||
    perms.changeOrderStatus ||
    perms.cancelOrder ||
    perms.chatCustomers;

  const tabs: { id: DashTab; label: string; icon: React.FC<{ className?: string }>; show: boolean }[] = [
    { id: 'stats', label: lang === 'ar' ? 'الإحصائيات' : 'Analytics', icon: BarChart3, show: canViewStats },
    { id: 'media', label: lang === 'ar' ? 'مكتبة الصور' : 'Image Library', icon: Images, show: canManageMedia },
    { id: 'orders', label: lang === 'ar' ? 'الطلبات والمنفذون' : 'Orders & Executors', icon: Package, show: canManageOrdersTab },
    { id: 'services', label: lang === 'ar' ? 'الخدمات وصورها' : 'Services', icon: Shield, show: canManageServices },
    { id: 'fruits', label: lang === 'ar' ? 'فواكه الدفع والتبادل' : 'Payment Fruits', icon: Flame, show: canManageFruits },
    { id: 'users', label: lang === 'ar' ? 'المستخدمون والرتب' : 'Users & Roles', icon: Users, show: canManageUsersTab },
  ];

  const allowedTabs = tabs.filter((t) => t.show);
  const canOpenTab = (tabId: DashTab) => allowedTabs.some((t) => t.id === tabId);
  const defaultTab: DashTab = allowedTabs[0]?.id ?? 'orders';
  const [activeTab, setActiveTab] = useState<DashTab>(
    initialTab && canOpenTab(initialTab) ? initialTab : defaultTab
  );
  useEffect(() => {
    if (initialTab && allowedTabs.some((t) => t.id === initialTab)) {
      setActiveTab(initialTab);
    } else if (!allowedTabs.some((t) => t.id === activeTab) && allowedTabs[0]) {
      setActiveTab(allowedTabs[0].id);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTab, role, customRoles]);
  const [toast, setToast] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [supportEmailDraft, setSupportEmailDraft] = useState(supportEmail);
  const [supportEmailSaving, setSupportEmailSaving] = useState(false);
  const [supportEmailError, setSupportEmailError] = useState('');

  useEffect(() => {
    setSupportEmailDraft(supportEmail);
  }, [supportEmail]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3200);
  };

  const handleSupportEmailSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSupportEmailError('');
    const next = supportEmailDraft.trim();
    if (!isValidSupportEmail(next)) {
      setSupportEmailError(
        lang === 'ar'
          ? 'يرجى إدخال بريد إلكتروني صحيح.'
          : 'Please enter a valid email address.'
      );
      return;
    }
    setSupportEmailSaving(true);
    try {
      await onSaveSupportEmail(next);
      showToast(lang === 'ar' ? 'تم حفظ بريد الدعم بنجاح.' : 'Support email saved.');
    } catch {
      setSupportEmailError(
        lang === 'ar'
          ? 'تعذّر حفظ بريد الدعم. تحقق من الصلاحيات وحاول مجدداً.'
          : 'Unable to save support email. Please try again.'
      );
    } finally {
      setSupportEmailSaving(false);
    }
  };

  // --- Services section heading state ---
  const [sectionDraft, setSectionDraft] = useState<CategorySetting>(serviceCategory);
  useEffect(() => {
    setSectionDraft(serviceCategory);
  }, [serviceCategory]);

  // --- Services editor & accepted/required fruits modal ---
  const [editingItem, setEditingItem] = useState<(CatalogItem & { visible: boolean }) | null>(null);
  const [fruitAssignItem, setFruitAssignItem] = useState<CatalogItem | null>(null);
  const [assignAccepted, setAssignAccepted] = useState<Set<string>>(new Set());
  const [assignRequired, setAssignRequired] = useState<Set<string>>(new Set());
  const [assignFruitCount, setAssignFruitCount] = useState(1);
  const [assignDeliveryMethodAr, setAssignDeliveryMethodAr] = useState('');
  const [assignDeliveryMethodEn, setAssignDeliveryMethodEn] = useState('');
  const [assignSearch, setAssignSearch] = useState('');
  const [newItemOpen, setNewItemOpen] = useState(false);
  const [newTitleAr, setNewTitleAr] = useState('');
  const [newTitleEn, setNewTitleEn] = useState('');
  const [newShortAr, setNewShortAr] = useState('');
  const [newDeliveryAr, setNewDeliveryAr] = useState('24 ساعة');
  const [newDeliveryEn, setNewDeliveryEn] = useState('24 hrs');
  const [newFruitCount, setNewFruitCount] = useState(1);
  const [newDeliveryMethodAr, setNewDeliveryMethodAr] = useState('تنفيذ يدوي داخل حساب العميل');
  const [newDeliveryMethodEn, setNewDeliveryMethodEn] = useState('Manual in-account execution');
  const [newReqCreds, setNewReqCreds] = useState(true);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const bulkInputRef = useRef<HTMLInputElement>(null);
  const [uploadTargetId, setUploadTargetId] = useState<string | null>(null);

  // --- Fruits & Bulk Upload state ---
  const [fruitSearch, setFruitSearch] = useState('');
  const [fruitTab, setFruitTab] = useState<'all' | OfferFruitType>('all');
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkProgress, setBulkProgress] = useState('');
  const [bulkResults, setBulkResults] = useState<BulkUploadResult[]>([]);
  const [dragOver, setDragOver] = useState(false);

  // --- Orders & Crypto state ---
  const [orderFilter, setOrderFilter] = useState<'all' | OrderStatus>('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [counterOrderId, setCounterOrderId] = useState<string | null>(null);
  const [counterMap, setCounterMap] = useState<OfferMap>({});
  const [counterNote, setCounterNote] = useState('');
  const [decrypted, setDecrypted] = useState<Record<string, string>>({});
  const revealTimersRef = useRef<Record<string, number>>({});

  useEffect(() => {
    const timers = revealTimersRef.current;
    return () => {
      Object.values(timers).forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const allMediaSlots = useMemo(() => buildAllMediaSlots(items), [items]);

  const stats = useMemo(() => {
    const byStatus: Record<OrderStatus, number> = {
      pending: 0,
      counter_offer: 0,
      accepted: 0,
      in_progress: 0,
      completed: 0,
      rejected: 0,
      cancelled: 0,
    };
    orders.forEach((o) => {
      byStatus[o.status] = (byStatus[o.status] || 0) + 1;
    });
    const untradableCount = PAYMENT_FRUITS.filter(
      (f) => fruitSettings[f.docId]?.tradable === false
    ).length;
    const uploadedFruitsCount = PAYMENT_FRUITS.filter((f) =>
      Boolean(resolveFruitImage(f.docId, uploadedImages))
    ).length;
    const uploadedMediaCount = allMediaSlots.filter((s) =>
      Boolean(resolveEffectiveSlotImage(s.id, uploadedImages))
    ).length;
    return {
      totalOrders: orders.length,
      byStatus,
      activeItems: items.filter((i) => !hiddenItemIds.has(i.id)).length,
      totalItems: items.length,
      tradableFruits: PAYMENT_FRUITS.length - untradableCount,
      totalFruits: PAYMENT_FRUITS.length,
      uploadedFruitsCount,
      uploadedMediaCount,
      totalMediaSlots: allMediaSlots.length,
      missingMediaCount: allMediaSlots.length - uploadedMediaCount,
    };
  }, [orders, items, hiddenItemIds, fruitSettings, uploadedImages, allMediaSlots]);

  const filteredOrders = useMemo(() => {
    const q = orderSearch.trim().toLowerCase();
    return orders.filter((o) => {
      if (orderFilter !== 'all' && o.status !== orderFilter) return false;
      if (!q) return true;
      return (
        o.id.toLowerCase().includes(q) ||
        o.robloxUsername.toLowerCase().includes(q) ||
        o.itemTitleEn.toLowerCase().includes(q) ||
        o.itemTitleAr.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q)
      );
    });
  }, [orders, orderFilter, orderSearch]);

  const filteredFruitsList = useMemo(() => {
    const q = fruitSearch.trim().toLowerCase();
    return PAYMENT_FRUITS.filter((f) => (fruitTab === 'all' ? true : f.type === fruitTab)).filter(
      (f) => !q || f.name.toLowerCase().includes(q)
    );
  }, [fruitSearch, fruitTab]);

  const assignFruitsFiltered = useMemo(() => {
    const q = assignSearch.trim().toLowerCase();
    return PAYMENT_FRUITS.filter((f) => !q || f.name.toLowerCase().includes(q));
  }, [assignSearch]);

  const executorsList = useMemo(
    () =>
      usersDirectory.filter((u) => {
        if (isOwnerRole(u.role) || u.role === 'executor' || u.role === 'manager') return true;
        const p = resolveRolePermissions(u.role, customRoles);
        return p.chatCustomers || p.changeOrderStatus || p.viewCredentials;
      }),
    [usersDirectory, customRoles]
  );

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

  const handleImagePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !uploadTargetId) return;
    setBusyId(uploadTargetId);
    try {
      const slot = allMediaSlots.find((s) => s.id === uploadTargetId);
      const processed = await processUploadedImage(file, { maxDim: slot?.maxDim ?? 1200 });
      await onUploadImage(
        uploadTargetId,
        processed.dataUrl,
        slot ? { altAr: slot.altAr, altEn: slot.altEn } : undefined
      );
      showToast(lang === 'ar' ? 'تم رفع اللقطة وضغطها وحفظها.' : 'Screenshot uploaded & saved.');
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      showToast(
        code === 'FILE_TOO_LARGE'
          ? lang === 'ar'
            ? 'الحد الأقصى لحجم الصورة 5MB.'
            : 'Max image size is 5MB.'
          : code === 'UNSUPPORTED_TYPE'
            ? lang === 'ar'
              ? 'الصيغ المدعومة فقط: PNG أو JPG أو WEBP.'
              : 'Supported formats: PNG, JPG, WEBP.'
            : lang === 'ar'
              ? 'تعذّر رفع الصورة.'
              : 'Failed to upload image.'
      );
    } finally {
      setBusyId(null);
      setUploadTargetId(null);
      if (imageInputRef.current) imageInputRef.current.value = '';
    }
  };

  const triggerUpload = (id: string) => {
    setUploadTargetId(id);
    imageInputRef.current?.click();
  };

  // --- Bulk Upload by Filename ---
  const processBulkFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setBulkBusy(true);
    setBulkResults([]);
    const results: BulkUploadResult[] = [];
    let uploadedCount = 0;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      setBulkProgress(
        lang === 'ar'
          ? `جاري المعالجة ${i + 1} من ${files.length}...`
          : `Processing ${i + 1} of ${files.length}...`
      );
      try {
        const processed = await processUploadedImage(file, { maxDim: 800 });
        const match = matchFilenameToPaymentFruit(file.name);
        if (match) {
          const slotId = `fruit-${match.docId}`;
          const slot = allMediaSlots.find((s) => s.id === slotId);
          await onUploadImage(
            slotId,
            processed.dataUrl,
            slot ? { altAr: slot.altAr, altEn: slot.altEn } : undefined
          );
          uploadedCount++;
          results.push({
            filename: file.name,
            status: 'uploaded',
            matchedName: `${match.name} (${typeLabel(match.type)})`,
            matchedDocId: match.docId,
          });
        } else {
          results.push({
            filename: file.name,
            status: 'unmatched',
            pendingDataUrl: processed.dataUrl,
            reason:
              lang === 'ar'
                ? 'لم يُطابق اسم الملف أي فاكهة — اخترها يدوياً.'
                : 'Filename did not match a fruit — assign manually.',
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
                ? 'أكبر من 5MB'
                : 'Exceeds 5MB'
              : code === 'UNSUPPORTED_TYPE'
                ? lang === 'ar'
                  ? 'صيغة غير مدعومة'
                  : 'Unsupported format'
                : lang === 'ar'
                  ? 'فشلت معالجة الصورة'
                  : 'Processing failed',
        });
      }
      setBulkResults([...results]);
    }

    setBulkBusy(false);
    setBulkProgress('');
    if (bulkInputRef.current) bulkInputRef.current.value = '';
    showToast(
      lang === 'ar'
        ? `تم رفع ومطابقة ${uploadedCount} من ${files.length} صورة.`
        : `Uploaded & matched ${uploadedCount} of ${files.length} images.`
    );
  };

  const handleManualAssignBulk = async (idx: number, docId: string) => {
    const row = bulkResults[idx];
    const fruit = PAYMENT_FRUITS.find((f) => f.docId === docId);
    if (!row?.pendingDataUrl || !fruit) return;
    setBusyId(`bulk-${idx}`);
    try {
      const slotId = `fruit-${fruit.docId}`;
      const slot = allMediaSlots.find((s) => s.id === slotId);
      await onUploadImage(
        slotId,
        row.pendingDataUrl,
        slot ? { altAr: slot.altAr, altEn: slot.altEn } : undefined
      );
      setBulkResults((prev) =>
        prev.map((r, i) =>
          i === idx
            ? {
                filename: r.filename,
                status: 'uploaded',
                matchedName: `${fruit.name} (${typeLabel(fruit.type)})`,
                matchedDocId: fruit.docId,
              }
            : r
        )
      );
      showToast(lang === 'ar' ? 'تم ربط الصورة ورفعها.' : 'Image assigned & uploaded.');
    } finally {
      setBusyId(null);
    }
  };

  const openFruitAssign = (item: CatalogItem) => {
    setFruitAssignItem(item);
    setAssignAccepted(new Set(item.acceptedFruitKeys));
    setAssignRequired(new Set(item.requiredFruitKeys));
    setAssignFruitCount(Math.max(1, Math.min(50, Math.round(item.requiredFruitCount || 1))));
    setAssignDeliveryMethodAr(item.deliveryMethodAr || '');
    setAssignDeliveryMethodEn(item.deliveryMethodEn || '');
    setAssignSearch('');
  };

  const saveFruitAssign = async () => {
    if (!fruitAssignItem) return;
    const reqArr = Array.from(assignRequired);
    const accSet = new Set([...assignAccepted, ...reqArr]);
    const clampedCount = Math.max(1, Math.min(50, Math.round(Number(assignFruitCount) || 1)));
    setBusyId(fruitAssignItem.id);
    try {
      await onSaveItem({
        ...fruitAssignItem,
        acceptedFruitKeys: Array.from(accSet).slice(0, 120),
        requiredFruitKeys: reqArr.slice(0, 60),
        requiredFruitCount: clampedCount,
        deliveryMethodAr: assignDeliveryMethodAr.trim().slice(0, 160),
        deliveryMethodEn: assignDeliveryMethodEn.trim().slice(0, 160),
        visible: !hiddenItemIds.has(fruitAssignItem.id),
      });
      setFruitAssignItem(null);
      showToast(
        lang === 'ar'
          ? 'تم حفظ الفواكه المقبولة وعددها وطريقة التسليم للخدمة.'
          : 'Accepted fruits, count, and delivery method saved.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleOrderPatch = async (orderId: string, patch: Record<string, unknown>) => {
    setBusyId(orderId);
    try {
      await updateDoc(doc(db, 'orders', orderId), { ...patch, updatedAt: serverTimestamp() });
      await onRefreshOrders();
      showToast(lang === 'ar' ? 'تم تحديث الطلب.' : 'Order updated.');
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `orders/${orderId}`);
    } finally {
      setBusyId(null);
    }
  };

  const hideRevealed = (orderId: string) => {
    if (revealTimersRef.current[orderId]) {
      window.clearTimeout(revealTimersRef.current[orderId]);
      delete revealTimersRef.current[orderId];
    }
    setDecrypted((prev) => {
      const next = { ...prev };
      delete next[orderId];
      return next;
    });
  };

  const handlePurgeAndFinish = async (
    order: OrderRecord,
    status: 'completed' | 'rejected' | 'cancelled'
  ) => {
    setBusyId(order.id);
    try {
      if (order.hasCredentials && !order.credentialsDeleted) {
        await purgeCredentialsOnServer(user, order.id).catch(() => {});
      }
      await updateDoc(doc(db, 'orders', order.id), {
        status,
        credentialsDeleted: true,
        updatedAt: serverTimestamp(),
      });
      hideRevealed(order.id);
      await onRefreshOrders();
      showToast(
        lang === 'ar'
          ? 'تم التحديث وحذف بيانات الحساب تلقائياً.'
          : 'Updated and credentials automatically deleted.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleRevealOrder = async (orderId: string) => {
    if (decrypted[orderId]) {
      hideRevealed(orderId);
      return;
    }
    setBusyId(orderId);
    try {
      const res = await revealCredentialsOnServer(user, orderId);
      if (!res.ok || !res.password) {
        showToast(
          res.error === 'CREDENTIALS_DELETED'
            ? lang === 'ar'
              ? 'تم حذف بيانات الحساب تلقائياً.'
              : 'Credentials have already been deleted.'
            : lang === 'ar'
              ? 'لا تملك صلاحية كشف بيانات هذا الطلب.'
              : 'You are not authorized to reveal these credentials.'
        );
        return;
      }
      setDecrypted((prev) => ({ ...prev, [orderId]: res.password! }));
      onRefreshCredentialLogs?.();
      // Auto-hide after 30 seconds for safety
      revealTimersRef.current[orderId] = window.setTimeout(() => hideRevealed(orderId), 30_000);
    } catch {
      showToast(
        lang === 'ar' ? 'تعذّر كشف البيانات من الخادم.' : 'Could not reveal credentials.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleCreateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitleAr.trim() || !newTitleEn.trim()) return;
    const slug = `srv-${Date.now().toString(36)}`;
    const created: CatalogItem & { visible: boolean } = {
      id: slug,
      category: 'services',
      titleAr: newTitleAr.trim().slice(0, 100),
      titleEn: newTitleEn.trim().slice(0, 100),
      shortAr: (newShortAr.trim() || newTitleAr.trim()).slice(0, 180),
      shortEn: (newShortAr.trim() || newTitleEn.trim()).slice(0, 180),
      detailsAr: (newShortAr.trim() || newTitleAr.trim()).slice(0, 400),
      detailsEn: (newShortAr.trim() || newTitleEn.trim()).slice(0, 400),
      requirementsAr: ['تقديم عرض دفع بالفواكه القابلة للتبادل'],
      requirementsEn: ['Submit a tradable fruit payment offer'],
      deliveryAr: newDeliveryAr.trim() || '24 ساعة',
      deliveryEn: newDeliveryEn.trim() || '24 hrs',
      deliveryMethodAr: newDeliveryMethodAr.trim().slice(0, 160),
      deliveryMethodEn: newDeliveryMethodEn.trim().slice(0, 160),
      requiredFruitCount: Math.max(1, Math.min(50, Math.round(Number(newFruitCount) || 1))),
      emblem: 'dark_blade',
      accentHex: '#0A1F5C',
      defaultImage: '',
      requiresCredentials: newReqCreds,
      acceptedFruitKeys: [],
      requiredFruitKeys: [],
      visible: true,
    };
    await onSaveItem(created);
    setNewItemOpen(false);
    setNewTitleAr('');
    setNewTitleEn('');
    setNewShortAr('');
    setNewFruitCount(1);
    setNewDeliveryMethodAr('تنفيذ يدوي داخل حساب العميل');
    setNewDeliveryMethodEn('Manual in-account execution');
    showToast(lang === 'ar' ? 'تمت إضافة الخدمة.' : 'Service added.');
  };

  const roleLabel = (r: UserRole) => getRoleDisplayName(r, lang, customRoles);

  return (
    <section className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-12">
      <input
        ref={imageInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleImagePick}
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

      {/* Header */}
      <div className="mb-6 flex flex-col gap-2 border-b border-white/20 pb-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-white sm:text-3xl">
            {lang === 'ar' ? 'لوحة التحكم' : 'Dashboard'}
          </h1>
          <p className="mt-1 text-xs text-sky-100/85">
            {lang === 'ar' ? 'الصلاحية الحالية: ' : 'Current role: '}
            <span className="font-semibold text-sky-200">
              {roleLabel(role)}
            </span>
          </p>
        </div>
        {toast && (
          <div className="inline-flex items-center gap-1.5 rounded-xl bg-[#0A1F5C] px-3.5 py-2 text-xs font-semibold text-white dark:bg-white dark:text-[#0A1F5C]">
            <CheckCircle2 className="h-3.5 w-3.5" />
            <span>{toast}</span>
          </div>
        )}
      </div>

      {/* Responsive Tabs */}
      <div className="no-scrollbar mb-6 flex gap-1.5 overflow-x-auto pb-1">
        {allowedTabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex h-10 shrink-0 items-center gap-2 rounded-xl px-4 text-xs font-semibold whitespace-nowrap transition-colors ${
                active
                  ? 'bg-[#0A1F5C] text-white dark:bg-white dark:text-[#0A1F5C]'
                  : 'border border-white/25 bg-white/12 text-white backdrop-blur-sm hover:bg-white/20 dark:border-white/12 dark:bg-white/[0.06] dark:text-slate-200'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: ANALYTICS */}
      {activeTab === 'stats' && canViewStats && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <KpiCard
              label={lang === 'ar' ? 'إجمالي الطلبات' : 'Total Orders'}
              value={String(stats.totalOrders)}
              sub={
                lang === 'ar'
                  ? `مكتملة: ${stats.byStatus.completed}`
                  : `Completed: ${stats.byStatus.completed}`
              }
            />
            <KpiCard
              label={lang === 'ar' ? 'الخدمات النشطة' : 'Active Services'}
              value={`${stats.activeItems}/${stats.totalItems}`}
              sub={lang === 'ar' ? 'متجر خدمات فقط' : 'Services-only store'}
            />
            <KpiCard
              label={lang === 'ar' ? 'صور مكتبة اللقطات' : 'Uploaded Screenshots'}
              value={`${stats.uploadedMediaCount}/${stats.totalMediaSlots}`}
              sub={
                stats.missingMediaCount > 0
                  ? lang === 'ar'
                    ? `نواقص: ${stats.missingMediaCount} مكان`
                    : `Missing: ${stats.missingMediaCount} slots`
                  : lang === 'ar'
                    ? 'جميع الأماكن مكتملة'
                    : 'All slots complete'
              }
            />
            <KpiCard
              label={lang === 'ar' ? 'التقييمات الحقيقية' : 'Real Reviews'}
              value={String(reviewsCount)}
              sub={
                reviewsCount > 0
                  ? `${avgRating.toFixed(1)} / 5`
                  : lang === 'ar'
                    ? 'لا توجد تقييمات بعد'
                    : 'No reviews yet'
              }
            />
          </div>

          {stats.missingMediaCount > 0 && (
            <div className="flex flex-col gap-3 rounded-2xl border border-amber-300/60 bg-amber-50/70 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-amber-500/30 dark:bg-amber-950/20">
              <div className="flex items-start gap-2.5 text-xs text-amber-950 dark:text-amber-100">
                <Images className="mt-0.5 h-4 w-4 shrink-0" />
                <p>
                  {lang === 'ar'
                    ? `يوجد ${stats.missingMediaCount} مكان صورة ناقص في المتجر (اللافتة، خلفيات الأقسام، الخدمات، أو فواكه الدفع).`
                    : `${stats.missingMediaCount} screenshot slots are still missing (hero, section backgrounds, services, or payment fruits).`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('media')}
                className="inline-flex h-9 shrink-0 items-center justify-center rounded-xl bg-[#0A1F5C] px-4 text-xs font-bold whitespace-nowrap text-white dark:bg-white dark:text-[#0A1F5C]"
              >
                {lang === 'ar' ? 'فتح مكتبة الصور' : 'Open Image Library'}
              </button>
            </div>
          )}

          <div className="rounded-2xl border border-[#0A1F5C]/12 bg-white/86 p-5 backdrop-blur-md dark:border-white/12 dark:bg-white/[0.06]">
            <h2 className="mb-4 text-base font-bold">
              {lang === 'ar' ? 'توزيع حالات الطلبات' : 'Orders by Status'}
            </h2>
            <div className="space-y-3">
              {(
                [
                  ['pending', lang === 'ar' ? 'قيد الانتظار' : 'Pending', 'bg-[#0A1F5C]'],
                  ['counter_offer', lang === 'ar' ? 'عرض مقابل' : 'Counter Offer', 'bg-amber-500'],
                  ['accepted', lang === 'ar' ? 'تم قبول العرض' : 'Accepted', 'bg-emerald-600'],
                  ['in_progress', lang === 'ar' ? 'قيد التنفيذ' : 'In Progress', 'bg-sky-600'],
                  ['completed', lang === 'ar' ? 'مكتمل' : 'Completed', 'bg-emerald-700'],
                  ['rejected', lang === 'ar' ? 'مرفوض' : 'Rejected', 'bg-red-500'],
                  ['cancelled', lang === 'ar' ? 'ملغي' : 'Cancelled', 'bg-slate-400'],
                ] as const
              ).map(([status, label, barColor]) => {
                const count = stats.byStatus[status];
                const pct =
                  stats.totalOrders > 0 ? Math.round((count / stats.totalOrders) * 100) : 0;
                return (
                  <div key={status} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700 dark:text-slate-200">{label}</span>
                      <span className="tabular-nums text-slate-500 dark:text-slate-400">
                        {count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${barColor}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {isSuperAdmin && (
            <form
              onSubmit={handleSupportEmailSubmit}
              className="space-y-3 rounded-2xl border border-[#0A1F5C]/12 bg-white/86 p-5 backdrop-blur-md dark:border-white/12 dark:bg-white/[0.06]"
            >
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-[#0A1F5C] dark:text-sky-300" />
                <h2 className="text-base font-bold">
                  {lang === 'ar' ? 'بريد الدعم (للمالك فقط)' : 'Support Email (Owner Only)'}
                </h2>
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                {lang === 'ar'
                  ? 'يظهر هذا البريد في التذييل ونافذة الدعم ولا يغيّر بريد تسجيل دخول المالك أو الصلاحيات.'
                  : 'Shown in the footer and support drawer. Does not change the owner login or permissions email.'}
              </p>
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                <input
                  type="email"
                  required
                  maxLength={160}
                  dir="ltr"
                  value={supportEmailDraft}
                  onChange={(e) => setSupportEmailDraft(e.target.value)}
                  placeholder="abssystore@gmail.com"
                  className="h-10 flex-1 rounded-xl border border-slate-200 bg-white px-3.5 text-sm outline-none focus:border-[#0A1F5C] dark:border-white/15 dark:bg-black/40 dark:focus:border-white"
                />
                <button
                  type="submit"
                  disabled={supportEmailSaving}
                  className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl bg-[#0A1F5C] px-5 text-xs font-bold text-white transition-colors hover:bg-[#13328A] disabled:opacity-60 dark:bg-white dark:text-[#0A1F5C]"
                >
                  {supportEmailSaving
                    ? lang === 'ar'
                      ? 'جارٍ الحفظ...'
                      : 'Saving...'
                    : lang === 'ar'
                      ? 'حفظ البريد'
                      : 'Save Email'}
                </button>
              </div>
              {supportEmailError && (
                <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
                  {supportEmailError}
                </p>
              )}
            </form>
          )}
        </div>
      )}

      {/* TAB: IMAGE LIBRARY */}
      {activeTab === 'media' && canManageMedia && (
        <MediaLibraryTab
          lang={lang}
          items={items}
          uploadedImages={uploadedImages}
          imageAltMap={imageAltMap}
          onUploadImage={onUploadImage}
          onUpdateImageAlt={onUpdateImageAlt}
          onDeleteImage={onDeleteImage}
          onToast={showToast}
        />
      )}

      {/* TAB 2: SERVICES, IMAGES & ACCEPTED/REQUIRED FRUITS */}
      {activeTab === 'services' && canManageServices && (
        <div className="space-y-5">
          {/* Services Section Title Editor */}
          <div className="space-y-3 rounded-2xl border border-[#0A1F5C]/12 bg-white/86 p-5 backdrop-blur-md dark:border-white/12 dark:bg-white/[0.06]">
            <h2 className="text-sm font-bold text-[#0A1533] dark:text-white">
              {lang === 'ar' ? 'عنوان ووصف قسم الخدمات' : 'Services Section Heading'}
            </h2>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                type="text"
                value={sectionDraft.titleAr}
                onChange={(e) => setSectionDraft({ ...sectionDraft, titleAr: e.target.value })}
                placeholder="العنوان بالعربية"
                className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-white/15 dark:bg-black/40"
              />
              <input
                type="text"
                dir="ltr"
                value={sectionDraft.titleEn}
                onChange={(e) => setSectionDraft({ ...sectionDraft, titleEn: e.target.value })}
                placeholder="English Heading"
                className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-white/15 dark:bg-black/40"
              />
              <input
                type="text"
                value={sectionDraft.descAr}
                onChange={(e) => setSectionDraft({ ...sectionDraft, descAr: e.target.value })}
                placeholder="الوصف بالعربية"
                className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-white/15 dark:bg-black/40"
              />
              <input
                type="text"
                dir="ltr"
                value={sectionDraft.descEn}
                onChange={(e) => setSectionDraft({ ...sectionDraft, descEn: e.target.value })}
                placeholder="English Description"
                className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-white/15 dark:bg-black/40"
              />
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                disabled={busyId === 'services-heading'}
                onClick={async () => {
                  setBusyId('services-heading');
                  try {
                    await onSaveCategory(sectionDraft);
                    showToast(lang === 'ar' ? 'تم حفظ عنوان القسم.' : 'Section saved.');
                  } finally {
                    setBusyId(null);
                  }
                }}
                className="h-9 rounded-xl bg-[#0A1F5C] px-4 text-xs font-bold text-white dark:bg-white dark:text-[#0A1F5C]"
              >
                {lang === 'ar' ? 'حفظ العنوان' : 'Save Heading'}
              </button>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setNewItemOpen(true)}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#0A1F5C] px-4 text-xs font-bold text-white dark:bg-white dark:text-[#0A1F5C]"
            >
              <Plus className="h-4 w-4" />
              <span>{lang === 'ar' ? 'إضافة خدمة جديدة' : 'Add New Service'}</span>
            </button>
          </div>

          <div className="divide-y divide-slate-200/80 overflow-hidden rounded-2xl border border-[#0A1F5C]/12 bg-white/86 backdrop-blur-md dark:divide-white/10 dark:border-white/12 dark:bg-white/[0.06]">
            {items.map((item) => {
              const hidden = hiddenItemIds.has(item.id);
              const hasCustomImg = isSafeImageDataUrl(uploadedImages[item.id]);
              const displayImg = resolveServiceImage(item, uploadedImages);
              return (
                <div
                  key={item.id}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-3">
                    {displayImg ? (
                      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl bg-[#0A1F5C] p-1 ring-1 ring-slate-200 dark:ring-white/15">
                        <img
                          src={displayImg}
                          alt={resolveSlotAlt(item.id, lang, imageAltMap, lang === 'ar' ? item.titleAr : item.titleEn)}
                          className="h-full w-full object-contain"
                        />
                      </div>
                    ) : (
                      <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-[#0A1F5C]/10 text-[#0A1F5C]/60 ring-1 ring-dashed ring-[#0A1F5C]/25 dark:bg-white/5 dark:text-sky-200/60 dark:ring-white/20">
                        <ImageOff className="h-5 w-5" />
                      </div>
                    )}
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold">
                        {lang === 'ar' ? item.titleAr : item.titleEn}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {lang === 'ar' ? item.deliveryAr : item.deliveryEn} ·{' '}
                        {hidden
                          ? lang === 'ar'
                            ? 'مخفية'
                            : 'Hidden'
                          : lang === 'ar'
                            ? 'ظاهرة'
                            : 'Visible'}
                        {!displayImg
                          ? lang === 'ar'
                            ? ' · بدون صورة'
                            : ' · No image'
                          : !hasCustomImg
                            ? lang === 'ar'
                              ? ' · أيقونة مرفقة'
                              : ' · Attached icon'
                            : ''}
                      </p>
                      <p className="mt-0.5 text-[11px] text-[#0A1F5C] dark:text-sky-300">
                        {lang === 'ar'
                          ? `المطلوبة: ${item.requiredFruitKeys.length} · المقبولة: ${item.acceptedFruitKeys.length}`
                          : `Required: ${item.requiredFruitKeys.length} · Accepted: ${item.acceptedFruitKeys.length}`}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openFruitAssign(item)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#EEF3FB] px-3 text-xs font-semibold text-[#0A1F5C] dark:bg-sky-950/50 dark:text-sky-200"
                    >
                      <SlidersHorizontal className="h-3.5 w-3.5" />
                      <span>{lang === 'ar' ? 'الفواكه المطلوبة' : 'Payment Fruits'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => triggerUpload(item.id)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-semibold dark:border-white/15"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>
                        {hasCustomImg
                          ? lang === 'ar'
                            ? 'تبديل اللقطة'
                            : 'Replace'
                          : lang === 'ar'
                            ? 'رفع لقطة'
                            : 'Upload'}
                      </span>
                    </button>
                    {hasCustomImg && (
                      <button
                        type="button"
                        onClick={() => onDeleteImage(item.id)}
                        title={lang === 'ar' ? 'حذف اللقطة' : 'Delete Screenshot'}
                        className="inline-flex h-9 items-center gap-1 rounded-lg border border-red-200 px-2.5 text-xs font-semibold text-red-600 dark:border-red-500/30 dark:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setEditingItem({ ...item, visible: !hidden })}
                      className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-semibold dark:border-white/15"
                    >
                      {lang === 'ar' ? 'تعديل' : 'Edit'}
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleItemVisibility(item, hidden)}
                      className="h-9 rounded-lg border border-[#0A1F5C]/25 px-3 text-xs font-semibold text-[#0A1F5C] dark:border-white/20 dark:text-white"
                    >
                      {hidden ? (lang === 'ar' ? 'إظهار' : 'Show') : lang === 'ar' ? 'إخفاء' : 'Hide'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: PAYMENT FRUITS, TRADABILITY & BULK UPLOAD BY FILENAME */}
      {activeTab === 'fruits' && canManageFruits && (
        <div className="space-y-4">
          {/* Bulk Image Upload Dropzone */}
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
                <div>
                  <h2 className="text-sm font-bold text-[#0A1533] dark:text-white">
                    {lang === 'ar'
                      ? 'رفع جماعي لصور الفواكه والسكنات حسب اسم الملف'
                      : 'Bulk Upload Payment Fruit Images by Filename'}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">
                    {lang === 'ar'
                      ? 'ارفع لقطاتك من Blox Fruits للفواكه والسكنات (PNG أو JPG أو WEBP حتى 5MB لكل صورة) مثل: dough.png أو east-dragon.webp أو dragon-ember.jpg. الفواكه بدون لقطة تبقى مخفية عن العملاء.'
                      : 'Upload your Blox Fruits screenshots for payment fruits and skins (PNG, JPG, or WEBP up to 5MB each) like dough.png, east-dragon.webp, or dragon-ember.jpg. Fruits without an uploaded screenshot stay hidden.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={bulkBusy}
                onClick={() => bulkInputRef.current?.click()}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#0A1F5C] px-4 text-xs font-bold whitespace-nowrap text-white disabled:opacity-50 dark:bg-white dark:text-[#0A1F5C]"
              >
                <Upload className="h-4 w-4" />
                <span>
                  {bulkBusy
                    ? bulkProgress || (lang === 'ar' ? 'جاري الرفع...' : 'Uploading...')
                    : lang === 'ar'
                      ? 'اختيار عدة صور'
                      : 'Select Images'}
                </span>
              </button>
            </div>

            {bulkResults.length > 0 && (
              <div className="max-h-56 divide-y divide-slate-200 overflow-y-auto rounded-xl border border-slate-200 bg-white dark:divide-white/10 dark:border-white/10 dark:bg-[#081024]">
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
                    </div>

                    {row.status === 'uploaded' ? (
                      <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                        ← {row.matchedName}
                      </span>
                    ) : row.status === 'unmatched' ? (
                      <select
                        defaultValue=""
                        disabled={busyId === `bulk-${idx}`}
                        onChange={(e) => {
                          if (e.target.value) handleManualAssignBulk(idx, e.target.value);
                        }}
                        className="h-8 rounded-lg border border-amber-300 bg-amber-50 px-2 text-[11px] font-medium text-amber-950 dark:border-amber-500/40 dark:bg-amber-950/40 dark:text-amber-100"
                      >
                        <option value="">
                          {lang === 'ar' ? 'اختر الفاكهة للربط...' : 'Assign fruit...'}
                        </option>
                        {PAYMENT_FRUITS.map((f) => (
                          <option key={f.docId} value={f.docId}>
                            {f.name} ({typeLabel(f.type)})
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

          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 ltr:left-3 rtl:right-3" />
              <input
                type="text"
                value={fruitSearch}
                onChange={(e) => setFruitSearch(e.target.value)}
                placeholder={lang === 'ar' ? 'ابحث عن فاكهة أو سكن...' : 'Search fruit or skin...'}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white text-xs outline-none focus:border-[#0A1F5C] ltr:pr-3 ltr:pl-9 rtl:pr-9 rtl:pl-3 dark:border-white/15 dark:bg-[#081024]"
              />
            </div>

            <div className="no-scrollbar flex shrink-0 items-center gap-1 overflow-x-auto rounded-xl bg-[#EEF3FB] p-1 dark:bg-white/10">
              {(
                [
                  ['all', lang === 'ar' ? 'الكل' : 'All'],
                  ['normal', lang === 'ar' ? 'عادية' : 'Regular'],
                  ['mutated', lang === 'ar' ? 'متحولة' : 'Mutated'],
                  ['skin', lang === 'ar' ? 'سكنات' : 'Skins'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setFruitTab(id)}
                  className={`h-8 shrink-0 rounded-lg px-3 text-xs font-semibold whitespace-nowrap ${
                    fruitTab === id
                      ? 'bg-[#0A1F5C] text-white dark:bg-white dark:text-[#0A1F5C]'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="divide-y divide-slate-200/80 overflow-hidden rounded-2xl border border-[#0A1F5C]/12 bg-white/86 backdrop-blur-md dark:divide-white/10 dark:border-white/12 dark:bg-white/[0.06]">
            {filteredFruitsList.map((entry) => {
              const tradable = fruitSettings[entry.docId]?.tradable ?? true;
              const imgDocId = `fruit-${entry.docId}`;
              const displayImg = resolveFruitImage(entry.docId, uploadedImages);
              const isCustom = hasCustomFruitImage(entry.docId, uploadedImages);
              const hasImg = Boolean(displayImg);
              return (
                <div
                  key={entry.docId}
                  className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                >
                  <div className="flex items-center gap-3">
                    {displayImg ? (
                      <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg bg-[#0A1F5C] p-0.5 ring-1 ring-slate-200 dark:ring-white/15">
                        <img
                          src={displayImg}
                          alt={resolveSlotAlt(imgDocId, lang, imageAltMap, entry.name)}
                          className="h-full w-full object-contain"
                        />
                      </div>
                    ) : (
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#0A1F5C]/10 text-[#0A1F5C]/60 ring-1 ring-dashed ring-[#0A1F5C]/25 dark:bg-white/5 dark:text-sky-200/60 dark:ring-white/20">
                        <ImageOff className="h-4 w-4" />
                      </div>
                    )}
                    <div>
                      <p className="text-sm font-semibold" dir="ltr">
                        {entry.name}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {typeLabel(entry.type)} ·{' '}
                        {isCustom
                          ? lang === 'ar'
                            ? 'لقطة مرفوعة'
                            : 'Uploaded'
                          : hasImg
                            ? lang === 'ar'
                              ? 'أيقونة مرفقة'
                              : 'Attached icon'
                            : lang === 'ar'
                              ? 'مخفية (بانتظار رفع الصورة)'
                              : 'Hidden (awaiting image)'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => triggerUpload(imgDocId)}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-200 px-2.5 text-[11px] font-semibold dark:border-white/15"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>{hasImg ? (lang === 'ar' ? 'استبدال' : 'Replace') : lang === 'ar' ? 'رفع' : 'Upload'}</span>
                    </button>
                    {isCustom && (
                      <button
                        type="button"
                        onClick={() => onDeleteImage(imgDocId)}
                        title={lang === 'ar' ? 'حذف اللقطة' : 'Delete Screenshot'}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 text-red-600 dark:border-red-500/30 dark:text-red-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        await onSaveFruitSetting({
                          fruitKey: entry.docId,
                          name: entry.name,
                          type: entry.type,
                          tradable: !tradable,
                        });
                        showToast(lang === 'ar' ? 'تم تحديث حالة التبادل.' : 'Tradability updated.');
                      }}
                      className={`h-8 rounded-lg px-3 text-[11px] font-bold transition-colors ${
                        tradable
                          ? 'bg-emerald-700 text-white hover:bg-emerald-800'
                          : 'border border-slate-300 text-slate-600 dark:border-white/20 dark:text-slate-300'
                      }`}
                    >
                      {tradable
                        ? lang === 'ar'
                          ? 'قابل للتبادل'
                          : 'Tradable'
                        : lang === 'ar'
                          ? 'معطّل'
                          : 'Disabled'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 4: ORDERS & EXECUTORS */}
      {activeTab === 'orders' && (
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-2xl border border-[#0A1F5C]/15 bg-[#F5F8FD] p-4 text-xs text-slate-700 dark:border-white/15 dark:bg-white/[0.04] dark:text-slate-200">
            <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-[#0A1F5C] dark:text-sky-300" />
            <p>
              {lang === 'ar'
                ? 'التشفير يتم على الخادم بمفتاح سري لا يصل إلى المتصفح (AES-256-GCM). تبقى كلمات المرور مخفية، ولا تُكشف إلا للمالك أو المنفذ المعيّن المخوّل مع تسجيل كل عملية اطلاع، وتُحذف تلقائياً عند الاكتمال أو الإلغاء.'
                : 'Credentials are encrypted server-side with a secret key that never reaches the browser (AES-256-GCM). Passwords stay masked, reveal only for the Owner or authorized assigned executor with full audit logging, and purge automatically on completion or cancellation.'}
            </p>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 ltr:left-3 rtl:right-3" />
              <input
                type="text"
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                placeholder={lang === 'ar' ? 'بحث برقم الطلب أو اسم المستخدم...' : 'Search order ID or user...'}
                className="h-10 w-full rounded-xl border border-slate-200 bg-white text-xs ltr:pr-3 ltr:pl-9 rtl:pr-9 rtl:pl-3 dark:border-white/15 dark:bg-[#081024]"
              />
            </div>
            <select
              value={orderFilter}
              onChange={(e) => setOrderFilter(e.target.value as 'all' | OrderStatus)}
              className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-white/15 dark:bg-[#081024]"
            >
              <option value="all">{lang === 'ar' ? 'كل الحالات' : 'All Statuses'}</option>
              <option value="pending">{lang === 'ar' ? 'قيد الانتظار' : 'Pending'}</option>
              <option value="counter_offer">{lang === 'ar' ? 'عرض مقابل' : 'Counter Offer'}</option>
              <option value="accepted">{lang === 'ar' ? 'مقبول' : 'Accepted'}</option>
              <option value="in_progress">{lang === 'ar' ? 'قيد التنفيذ' : 'In Progress'}</option>
              <option value="completed">{lang === 'ar' ? 'مكتمل' : 'Completed'}</option>
              <option value="rejected">{lang === 'ar' ? 'مرفوض' : 'Rejected'}</option>
              <option value="cancelled">{lang === 'ar' ? 'ملغي' : 'Cancelled'}</option>
            </select>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#0A1F5C]/20 bg-white/75 p-10 text-center text-sm text-slate-600 backdrop-blur-md dark:border-white/15 dark:bg-white/[0.05] dark:text-slate-300">
              {lang === 'ar' ? 'لا توجد طلبات مطابقة.' : 'No matching orders.'}
            </div>
          ) : (
            <div className="space-y-4">
              {filteredOrders.map((order) => (
                <div
                  key={order.id}
                  className="space-y-3 rounded-2xl border border-[#0A1F5C]/12 bg-white/86 p-5 backdrop-blur-md dark:border-white/12 dark:bg-white/[0.06]"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
                        #{order.id.slice(0, 6).toUpperCase()} · {order.status} ·{' '}
                        {order.customerName}
                      </p>
                      <h3 className="text-base font-bold">
                        {lang === 'ar' ? order.itemTitleAr : order.itemTitleEn}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300" dir="ltr">
                        {order.robloxUsername}
                        {order.contactHandle && order.contactHandle !== 'in-app'
                          ? ` · ${order.contactHandle}`
                          : ''}
                      </p>
                      {(lang === 'ar' ? order.deliveryMethodAr : order.deliveryMethodEn) && (
                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                          {lang === 'ar' ? 'طريقة التسليم: ' : 'Delivery: '}
                          {lang === 'ar' ? order.deliveryMethodAr : order.deliveryMethodEn}
                        </p>
                      )}
                      {order.raidType && (
                        <p className="mt-0.5 text-[11px] font-semibold text-[#0A1F5C] dark:text-sky-300">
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

                    {canAssignExecs && (
                      <select
                        value={order.assignedExecutorUid}
                        onChange={(e) =>
                          handleOrderPatch(order.id, { assignedExecutorUid: e.target.value })
                        }
                        className="h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs dark:border-white/15 dark:bg-black/40"
                      >
                        <option value="">
                          {lang === 'ar' ? '— بدون منفّذ —' : '— Unassigned —'}
                        </option>
                        {executorsList.map((ex) => (
                          <option key={ex.uid} value={ex.uid}>
                            {ex.displayName} ({roleLabel(ex.role)})
                          </option>
                        ))}
                      </select>
                    )}
                  </div>

                  <p className="text-xs tabular-nums text-slate-700 dark:text-slate-200">
                    <span className="font-bold">{lang === 'ar' ? 'عرض العميل: ' : 'Offer: '}</span>
                    {order.offerItems.map((e) => formatOfferEntryLabel(e, lang)).join(' · ') || '—'}
                  </p>

                  <div className="flex flex-wrap gap-2">
                    {canChangeStatus && order.status === 'pending' && (
                      <>
                        <button
                          type="button"
                          disabled={busyId === order.id}
                          onClick={() => handleOrderPatch(order.id, { status: 'accepted' })}
                          className="h-9 rounded-lg bg-emerald-700 px-3 text-xs font-semibold text-white"
                        >
                          {lang === 'ar' ? 'قبول' : 'Accept'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setCounterOrderId(counterOrderId === order.id ? null : order.id);
                            setCounterMap({});
                            setCounterNote('');
                          }}
                          className="h-9 rounded-lg bg-amber-600 px-3 text-xs font-semibold text-white"
                        >
                          <RefreshCw className="mx-1 inline h-3.5 w-3.5" />
                          {lang === 'ar' ? 'عرض مقابل' : 'Counter'}
                        </button>
                        <button
                          type="button"
                          disabled={busyId === order.id}
                          onClick={() => handlePurgeAndFinish(order, 'rejected')}
                          className="h-9 rounded-lg border border-red-200 px-3 text-xs font-semibold text-red-600"
                        >
                          {lang === 'ar' ? 'رفض' : 'Reject'}
                        </button>
                      </>
                    )}
                    {canChangeStatus && order.status === 'accepted' && (
                      <button
                        type="button"
                        disabled={busyId === order.id}
                        onClick={() => handleOrderPatch(order.id, { status: 'in_progress' })}
                        className="h-9 rounded-lg bg-[#0A1F5C] px-3 text-xs font-semibold text-white dark:bg-white dark:text-[#0A1F5C]"
                      >
                        {lang === 'ar' ? 'بدء التنفيذ' : 'Start Work'}
                      </button>
                    )}
                    {canChangeStatus && (order.status === 'accepted' || order.status === 'in_progress') && (
                      <button
                        type="button"
                        disabled={busyId === order.id}
                        onClick={() => handlePurgeAndFinish(order, 'completed')}
                        className="h-9 rounded-lg bg-emerald-700 px-3 text-xs font-semibold text-white"
                      >
                        {lang === 'ar' ? 'إتمام وحذف كلمة المرور' : 'Complete & Wipe Password'}
                      </button>
                    )}
                    {canCancelOrders &&
                      (order.status === 'pending' ||
                        order.status === 'counter_offer' ||
                        order.status === 'accepted' ||
                        order.status === 'in_progress') && (
                        <button
                          type="button"
                          disabled={busyId === order.id}
                          onClick={() => handlePurgeAndFinish(order, 'cancelled')}
                          className="h-9 rounded-lg border border-red-200 px-3 text-xs font-semibold text-red-600 dark:border-red-500/30"
                        >
                          {lang === 'ar' ? 'إلغاء الطلب' : 'Cancel Order'}
                        </button>
                      )}
                  </div>

                  {order.hasCredentials && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#0A1F5C]/15 bg-[#F5F8FD] px-3 py-2 text-xs dark:border-white/10 dark:bg-white/[0.04]">
                      <div className="flex items-center gap-2">
                        <KeyRound className="h-3.5 w-3.5 text-[#0A1F5C] dark:text-sky-300" />
                        <span className="font-semibold text-slate-600 dark:text-slate-300">
                          {lang === 'ar' ? 'كلمة مرور الحساب:' : 'Account Password:'}
                        </span>
                        <span className="font-mono font-bold text-[#0A1533] dark:text-white" dir="ltr">
                          {order.credentialsDeleted ||
                          order.status === 'completed' ||
                          order.status === 'cancelled' ||
                          order.status === 'rejected'
                            ? lang === 'ar'
                              ? 'تم الحذف تلقائياً'
                              : 'Auto-deleted'
                            : decrypted[order.id]
                              ? decrypted[order.id]
                              : '••••••••'}
                        </span>
                      </div>

                      {!order.credentialsDeleted &&
                        order.status !== 'completed' &&
                        order.status !== 'cancelled' &&
                        order.status !== 'rejected' &&
                        (isSuperAdmin ||
                          (perms.viewCredentials && order.assignedExecutorUid === user.uid)) && (
                          <button
                            type="button"
                            disabled={busyId === order.id}
                            onClick={() => handleRevealOrder(order.id)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#0A1F5C]/25 bg-white px-2.5 text-[11px] font-bold text-[#0A1F5C] hover:bg-slate-50 dark:border-white/20 dark:bg-black/40 dark:text-white"
                          >
                            {decrypted[order.id] ? (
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
                        )}
                    </div>
                  )}

                  {counterOrderId === order.id && (
                    <div className="space-y-3 rounded-xl border border-amber-300/60 p-3">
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
                        value={counterNote}
                        onChange={(e) => setCounterNote(e.target.value)}
                        placeholder={lang === 'ar' ? 'ملاحظة العرض المقابل...' : 'Counter note...'}
                        className="h-10 w-full rounded-lg border border-slate-200 px-3 text-xs dark:border-white/15 dark:bg-black/40"
                      />
                      <button
                        type="button"
                        disabled={mapToOfferEntries(counterMap).length === 0}
                        onClick={async () => {
                          await handleOrderPatch(order.id, {
                            status: 'counter_offer',
                            counterOfferItems: mapToOfferEntries(counterMap),
                            counterOfferNote: counterNote.trim(),
                          });
                          setCounterOrderId(null);
                        }}
                        className="h-10 w-full rounded-lg bg-amber-600 text-xs font-bold text-white"
                      >
                        {lang === 'ar' ? 'إرسال العرض المقابل' : 'Send Counter-Offer'}
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 5: USERS, ROLES & AUDIT LOG */}
      {activeTab === 'users' && canManageUsersTab && (
        <UsersAndRolesTab
          lang={lang}
          currentUid={user.uid}
          isOwner={isSuperAdmin}
          usersDirectory={usersDirectory}
          customRoles={customRoles}
          auditLogs={roleAuditLogs}
          credentialAccessLogs={credentialAccessLogs}
          onSaveUserRole={onSaveUserRole}
          onSaveRoleDefinition={onSaveRoleDefinition}
          onDeleteRoleDefinition={onDeleteRoleDefinition}
          onRefreshAuditLogs={onRefreshAuditLogs}
          onRefreshCredentialLogs={onRefreshCredentialLogs}
          onToast={showToast}
        />
      )}

      {/* Assign Accepted / Required Fruits Modal */}
      {fruitAssignItem && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => setFruitAssignItem(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-[#0A1F5C]/15 bg-white text-[#0A1533] sm:rounded-3xl dark:border-white/15 dark:bg-[#081024] dark:text-white"
          >
            <div className="flex items-center justify-between border-b border-slate-100 p-5 dark:border-white/10">
              <div>
                <h3 className="text-base font-bold">
                  {lang === 'ar'
                    ? `الفواكه المطلوبة والمقبولة: ${fruitAssignItem.titleAr}`
                    : `Payment Fruits: ${fruitAssignItem.titleEn}`}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {lang === 'ar'
                    ? 'إن تركت الكل غير محدد فستُقبل جميع الفواكه المرفوعة صورها.'
                    : 'Leaving all unselected accepts all uploaded tradable fruits.'}
                </p>
              </div>
              <button type="button" onClick={() => setFruitAssignItem(null)}>
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-2.5 border-b border-slate-100 p-3 dark:border-white/10">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    {lang === 'ar' ? 'عدد الفواكه المطلوبة (الحد الأدنى)' : 'Min Required Fruits'}
                  </span>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={assignFruitCount}
                    onChange={(e) =>
                      setAssignFruitCount(
                        Math.max(1, Math.min(50, Math.round(Number(e.target.value) || 1)))
                      )
                    }
                    className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs tabular-nums dark:border-white/15 dark:bg-black/40"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    {lang === 'ar' ? 'طريقة التسليم (عربي)' : 'Delivery Method (AR)'}
                  </span>
                  <input
                    type="text"
                    maxLength={160}
                    value={assignDeliveryMethodAr}
                    onChange={(e) => setAssignDeliveryMethodAr(e.target.value)}
                    placeholder="تنفيذ يدوي داخل الحساب"
                    className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-white/15 dark:bg-black/40"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                    {lang === 'ar' ? 'طريقة التسليم (إنجليزي)' : 'Delivery Method (EN)'}
                  </span>
                  <input
                    type="text"
                    dir="ltr"
                    maxLength={160}
                    value={assignDeliveryMethodEn}
                    onChange={(e) => setAssignDeliveryMethodEn(e.target.value)}
                    placeholder="Manual in-account execution"
                    className="h-9 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs dark:border-white/15 dark:bg-black/40"
                  />
                </label>
              </div>
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 ltr:left-3 rtl:right-3" />
                <input
                  type="text"
                  value={assignSearch}
                  onChange={(e) => setAssignSearch(e.target.value)}
                  placeholder={lang === 'ar' ? 'ابحث...' : 'Search fruits...'}
                  className="h-9 w-full rounded-xl border border-slate-200 bg-white text-xs ltr:pr-3 ltr:pl-9 rtl:pr-9 rtl:pl-3 dark:border-white/15 dark:bg-black/40"
                />
              </div>
            </div>

            <div className="flex-1 divide-y divide-slate-100 overflow-y-auto px-4 dark:divide-white/10">
              {assignFruitsFiltered.map((fruit) => {
                const isReq = assignRequired.has(fruit.docId);
                const isAcc = assignAccepted.has(fruit.docId) || isReq;
                const img = resolveFruitImage(fruit.docId, uploadedImages);
                const hasImg = Boolean(img);
                return (
                  <div
                    key={fruit.docId}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                  >
                    <div className="flex items-center gap-2.5">
                      {img && (
                        <div className="h-8 w-8 shrink-0 overflow-hidden rounded-lg bg-[#0A1F5C] p-0.5 ring-1 ring-slate-200 dark:ring-white/15">
                          <img
                            src={img}
                            alt={fruit.name}
                            className="h-full w-full object-contain"
                          />
                        </div>
                      )}
                      <div>
                        <p className="text-xs font-bold" dir="ltr">
                          {fruit.name}
                        </p>
                        <p className="text-[10px] text-slate-500">
                          {typeLabel(fruit.type)}
                          {!hasImg
                            ? lang === 'ar'
                              ? ' · بدون صورة'
                              : ' · No image'
                            : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          const nextAcc = new Set(assignAccepted);
                          const nextReq = new Set(assignRequired);
                          if (nextAcc.has(fruit.docId) && !nextReq.has(fruit.docId)) {
                            nextAcc.delete(fruit.docId);
                          } else {
                            nextAcc.add(fruit.docId);
                            nextReq.delete(fruit.docId);
                          }
                          setAssignAccepted(nextAcc);
                          setAssignRequired(nextReq);
                        }}
                        className={`h-8 rounded-lg px-2.5 text-[11px] font-semibold ${
                          isAcc && !isReq
                            ? 'bg-[#0A1F5C] text-white dark:bg-white dark:text-[#0A1F5C]'
                            : 'border border-slate-200 text-slate-600 dark:border-white/15 dark:text-slate-300'
                        }`}
                      >
                        {lang === 'ar' ? 'مقبولة' : 'Accepted'}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const nextAcc = new Set(assignAccepted);
                          const nextReq = new Set(assignRequired);
                          if (nextReq.has(fruit.docId)) {
                            nextReq.delete(fruit.docId);
                          } else {
                            nextReq.add(fruit.docId);
                            nextAcc.add(fruit.docId);
                          }
                          setAssignAccepted(nextAcc);
                          setAssignRequired(nextReq);
                        }}
                        className={`h-8 rounded-lg px-2.5 text-[11px] font-semibold ${
                          isReq
                            ? 'bg-amber-600 text-white'
                            : 'border border-slate-200 text-slate-600 dark:border-white/15 dark:text-slate-300'
                        }`}
                      >
                        {lang === 'ar' ? 'مطلوبة' : 'Required'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-slate-100 p-4 dark:border-white/10">
              <button
                type="button"
                onClick={() => {
                  setAssignAccepted(new Set());
                  setAssignRequired(new Set());
                }}
                className="text-xs font-semibold text-slate-500 hover:text-red-600"
              >
                {lang === 'ar' ? 'إلغاء التحديد' : 'Clear All'}
              </button>
              <button
                type="button"
                disabled={busyId === fruitAssignItem.id}
                onClick={saveFruitAssign}
                className="h-10 rounded-xl bg-[#0A1F5C] px-6 text-xs font-bold text-white dark:bg-white dark:text-[#0A1F5C]"
              >
                {lang === 'ar' ? 'حفظ الاختيار' : 'Save Selection'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Service Modal */}
      {editingItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => setEditingItem(null)}
        >
          <div
            className={`max-h-[85vh] w-full space-y-3 overflow-y-auto rounded-3xl border border-[#0A1F5C]/15 bg-white p-5 dark:border-white/15 dark:bg-[#081024] ${
              resolveServiceGroup(editingItem) === 'races' && editingItem.id.startsWith('srv-race-')
                ? 'max-w-xl'
                : 'max-w-md'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">{lang === 'ar' ? 'تعديل الخدمة' : 'Edit Service'}</h3>
              <button type="button" onClick={() => setEditingItem(null)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <input
              type="text"
              value={editingItem.titleAr}
              onChange={(e) => setEditingItem({ ...editingItem, titleAr: e.target.value })}
              className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-white/15 dark:bg-black/40"
            />
            <input
              type="text"
              value={editingItem.titleEn}
              dir="ltr"
              onChange={(e) => setEditingItem({ ...editingItem, titleEn: e.target.value })}
              className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-white/15 dark:bg-black/40"
            />
            <input
              type="text"
              value={editingItem.deliveryAr}
              onChange={(e) => setEditingItem({ ...editingItem, deliveryAr: e.target.value })}
              placeholder={lang === 'ar' ? 'مدة التنفيذ (عربي)' : 'ETA (AR)'}
              className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-white/15 dark:bg-black/40"
            />
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  {lang === 'ar' ? 'عدد الفواكه المطلوبة' : 'Min Fruits'}
                </span>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={editingItem.requiredFruitCount ?? 1}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      requiredFruitCount: Math.max(
                        1,
                        Math.min(50, Math.round(Number(e.target.value) || 1))
                      ),
                    })
                  }
                  className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs tabular-nums dark:border-white/15 dark:bg-black/40"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                  {lang === 'ar' ? 'مدة التنفيذ (إنجليزي)' : 'ETA (EN)'}
                </span>
                <input
                  type="text"
                  dir="ltr"
                  value={editingItem.deliveryEn}
                  onChange={(e) => setEditingItem({ ...editingItem, deliveryEn: e.target.value })}
                  className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-white/15 dark:bg-black/40"
                />
              </label>
            </div>
            <input
              type="text"
              maxLength={160}
              value={editingItem.deliveryMethodAr ?? ''}
              onChange={(e) => setEditingItem({ ...editingItem, deliveryMethodAr: e.target.value })}
              placeholder={lang === 'ar' ? 'طريقة التسليم (عربي)' : 'Delivery Method (AR)'}
              className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-white/15 dark:bg-black/40"
            />
            <input
              type="text"
              dir="ltr"
              maxLength={160}
              value={editingItem.deliveryMethodEn ?? ''}
              onChange={(e) => setEditingItem({ ...editingItem, deliveryMethodEn: e.target.value })}
              placeholder="Delivery Method (English)"
              className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-white/15 dark:bg-black/40"
            />
            <textarea
              rows={2}
              value={editingItem.shortAr}
              onChange={(e) => setEditingItem({ ...editingItem, shortAr: e.target.value })}
              placeholder={lang === 'ar' ? 'وصف مختصر (عربي)' : 'Short Description (AR)'}
              className="w-full resize-none rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-white/15 dark:bg-black/40"
            />
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                {lang === 'ar' ? 'المتطلبات (عربي — سطر لكل شرط)' : 'Requirements (AR — one per line)'}
              </span>
              <textarea
                rows={3}
                value={(editingItem.requirementsAr || []).join('\n')}
                onChange={(e) =>
                  setEditingItem({
                    ...editingItem,
                    requirementsAr: e.target.value
                      .split('\n')
                      .map((s) => s.trim())
                      .filter(Boolean)
                      .slice(0, 20),
                  })
                }
                className="w-full resize-none rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-white/15 dark:bg-black/40"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                {lang === 'ar' ? 'المتطلبات (إنجليزي — سطر لكل شرط)' : 'Requirements (EN — one per line)'}
              </span>
              <textarea
                rows={3}
                dir="ltr"
                value={(editingItem.requirementsEn || []).join('\n')}
                onChange={(e) =>
                  setEditingItem({
                    ...editingItem,
                    requirementsEn: e.target.value
                      .split('\n')
                      .map((s) => s.trim())
                      .filter(Boolean)
                      .slice(0, 20),
                  })
                }
                className="w-full resize-none rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-white/15 dark:bg-black/40"
              />
            </label>
            {(editingItem.emblem === 'raids' || editingItem.id === 'srv-raids') && (
              <div className="space-y-3 rounded-2xl border border-[#0A1F5C]/15 bg-[#F6F9FE] p-3 dark:border-white/15 dark:bg-white/[0.04]">
                <label className="block space-y-1">
                  <span className="text-[11px] font-bold text-[#0A1F5C] dark:text-sky-300">
                    {lang === 'ar'
                      ? 'أنواع الرايدات (سطر لكل نوع / فاكهة إيقاظ)'
                      : 'Raid Types (one per line)'}
                  </span>
                  <textarea
                    rows={3}
                    dir="ltr"
                    value={(editingItem.raidTypes || DEFAULT_RAID_TYPES).join('\n')}
                    onChange={(e) =>
                      setEditingItem({
                        ...editingItem,
                        raidTypes: e.target.value
                          .split('\n')
                          .map((s) => s.trim())
                          .filter(Boolean)
                          .slice(0, 40),
                      })
                    }
                    className="w-full resize-none rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs dark:border-white/15 dark:bg-black/40"
                  />
                </label>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-[#0A1F5C] dark:text-sky-300">
                      {lang === 'ar'
                        ? 'الفواكه المقبولة لكل عدد من الرايدات'
                        : 'Accepted Fruits per Raid Count'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const existing: RaidFruitRule[] = editingItem.raidFruitRules || [];
                        setEditingItem({
                          ...editingItem,
                          raidFruitRules: [
                            ...existing,
                            { count: existing.length + 1, minFruits: 1, acceptedFruitKeys: [] },
                          ].slice(0, 30),
                        });
                      }}
                      className="rounded-lg bg-[#0A1F5C] px-2.5 py-1 text-[10px] font-bold text-white dark:bg-white dark:text-[#0A1F5C]"
                    >
                      {lang === 'ar' ? '+ إضافة عدد' : '+ Add tier'}
                    </button>
                  </div>

                  {(editingItem.raidFruitRules || []).map((rule, idx) => (
                    <div
                      key={idx}
                      className="space-y-1.5 rounded-xl border border-slate-200 bg-white p-2.5 dark:border-white/10 dark:bg-black/30"
                    >
                      <div className="flex items-center gap-2">
                        <label className="flex-1 text-[10px] text-slate-600 dark:text-slate-300">
                          {lang === 'ar' ? 'عدد الرايدات' : 'Runs'}
                          <input
                            type="number"
                            min={1}
                            max={50}
                            value={rule.count}
                            onChange={(e) => {
                              const next = [...(editingItem.raidFruitRules || [])];
                              next[idx] = {
                                ...rule,
                                count: Math.max(1, Math.min(50, Math.round(Number(e.target.value) || 1))),
                              };
                              setEditingItem({ ...editingItem, raidFruitRules: next });
                            }}
                            className="mt-0.5 h-8 w-full rounded-lg border border-slate-200 px-2 text-xs tabular-nums dark:border-white/15 dark:bg-black/40"
                          />
                        </label>
                        <label className="flex-1 text-[10px] text-slate-600 dark:text-slate-300">
                          {lang === 'ar' ? 'أدنى عدد فواكه' : 'Min Fruits'}
                          <input
                            type="number"
                            min={1}
                            max={50}
                            value={rule.minFruits}
                            onChange={(e) => {
                              const next = [...(editingItem.raidFruitRules || [])];
                              next[idx] = {
                                ...rule,
                                minFruits: Math.max(
                                  1,
                                  Math.min(50, Math.round(Number(e.target.value) || 1))
                                ),
                              };
                              setEditingItem({ ...editingItem, raidFruitRules: next });
                            }}
                            className="mt-0.5 h-8 w-full rounded-lg border border-slate-200 px-2 text-xs tabular-nums dark:border-white/15 dark:bg-black/40"
                          />
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            const next = (editingItem.raidFruitRules || []).filter((_, i) => i !== idx);
                            setEditingItem({ ...editingItem, raidFruitRules: next });
                          }}
                          className="mt-4 flex h-8 w-8 items-center justify-center rounded-lg text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <label className="block text-[10px] text-slate-600 dark:text-slate-300">
                        {lang === 'ar'
                          ? 'مفاتيح الفواكه المقبولة مفصولة بفاصلة (مثال: normal-Dough, normal-Buddha) — اتركها فارغة لقبول فواكه الخدمة:'
                          : 'Accepted fruit keys (comma-separated, e.g. normal-Dough, normal-Buddha):'}
                        <input
                          type="text"
                          dir="ltr"
                          value={(rule.acceptedFruitKeys || []).join(', ')}
                          onChange={(e) => {
                            const next = [...(editingItem.raidFruitRules || [])];
                            next[idx] = {
                              ...rule,
                              acceptedFruitKeys: e.target.value
                                .split(',')
                                .map((s) => s.trim())
                                .filter(Boolean)
                                .slice(0, 120),
                            };
                            setEditingItem({ ...editingItem, raidFruitRules: next });
                          }}
                          className="mt-0.5 h-8 w-full rounded-lg border border-slate-200 px-2 text-[11px] dark:border-white/15 dark:bg-black/40"
                        />
                      </label>
                    </div>
                  ))}
                </div>
              </div>
            )}
            {resolveServiceGroup(editingItem) === 'races' &&
              editingItem.id.startsWith('srv-race-') && (
                <div className="space-y-3 rounded-2xl border border-[#0A1F5C]/15 bg-[#F6F9FE] p-3.5 dark:border-white/15 dark:bg-white/[0.04]">
                  <div>
                    <p className="text-xs font-bold text-[#0A1F5C] dark:text-sky-300">
                      {lang === 'ar'
                        ? 'خيارات العرق (الحصول على العرق، V2، V3، V4)'
                        : 'Race Options (Get Race, V2, V3, V4)'}
                    </p>
                    <p className="mt-0.5 text-[10px] text-slate-600 dark:text-slate-300">
                      {lang === 'ar'
                        ? 'يمكنك إيقاف أي خيار لا ينطبق على هذا العرق أو لا تنفذونه، وتعديل متطلباته ومدته وفواكه دفعه.'
                        : 'Toggle off any option that does not apply or is unavailable, and edit its requirements, ETA, and payment fruits.'}
                    </p>
                  </div>

                  {getEffectiveRaceOptions(editingItem).map((opt) => {
                    const patchOption = (patch: Partial<RaceOptionConfig>) => {
                      const current = getEffectiveRaceOptions(editingItem);
                      const next = current.map((row) =>
                        row.id === opt.id ? { ...row, ...patch } : row
                      );
                      setEditingItem({ ...editingItem, raceOptions: next });
                    };
                    return (
                      <div
                        key={opt.id}
                        className={`space-y-2 rounded-xl border p-3 ${
                          opt.enabled
                            ? 'border-[#0A1F5C]/15 bg-white dark:border-white/15 dark:bg-black/30'
                            : 'border-dashed border-slate-300 bg-slate-50/70 opacity-75 dark:border-white/10 dark:bg-black/15'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-[#0A1533] dark:text-white">
                            {lang === 'ar' ? opt.labelAr : opt.labelEn}
                          </span>
                          <button
                            type="button"
                            onClick={() => patchOption({ enabled: !opt.enabled })}
                            className={`rounded-lg px-2.5 py-1 text-[10px] font-bold transition-colors ${
                              opt.enabled
                                ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                                : 'bg-slate-200 text-slate-700 hover:bg-slate-300 dark:bg-white/15 dark:text-slate-200'
                            }`}
                          >
                            {opt.enabled
                              ? lang === 'ar'
                                ? 'مفعّل'
                                : 'Enabled'
                              : lang === 'ar'
                                ? 'موقوف'
                                : 'Disabled'}
                          </button>
                        </div>

                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                          <label className="block text-[10px] text-slate-600 dark:text-slate-300">
                            {lang === 'ar' ? 'المدة (عربي)' : 'ETA (AR)'}
                            <input
                              type="text"
                              value={opt.deliveryAr}
                              onChange={(e) => patchOption({ deliveryAr: e.target.value })}
                              className="mt-0.5 h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-white/15 dark:bg-black/40"
                            />
                          </label>
                          <label className="block text-[10px] text-slate-600 dark:text-slate-300">
                            {lang === 'ar' ? 'المدة (إنجليزي)' : 'ETA (EN)'}
                            <input
                              type="text"
                              dir="ltr"
                              value={opt.deliveryEn}
                              onChange={(e) => patchOption({ deliveryEn: e.target.value })}
                              className="mt-0.5 h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs dark:border-white/15 dark:bg-black/40"
                            />
                          </label>
                          <label className="block text-[10px] text-slate-600 dark:text-slate-300">
                            {lang === 'ar' ? 'أدنى عدد فواكه' : 'Min Fruits'}
                            <input
                              type="number"
                              min={1}
                              max={50}
                              value={opt.requiredFruitCount}
                              onChange={(e) =>
                                patchOption({
                                  requiredFruitCount: Math.max(
                                    1,
                                    Math.min(50, Math.round(Number(e.target.value) || 1))
                                  ),
                                })
                              }
                              className="mt-0.5 h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs tabular-nums dark:border-white/15 dark:bg-black/40"
                            />
                          </label>
                        </div>

                        <label className="block text-[10px] text-slate-600 dark:text-slate-300">
                          {lang === 'ar'
                            ? 'المتطلبات (عربي — سطر لكل شرط)'
                            : 'Requirements (AR — one per line)'}
                          <textarea
                            rows={2}
                            value={opt.requirementsAr.join('\n')}
                            onChange={(e) =>
                              patchOption({
                                requirementsAr: e.target.value
                                  .split('\n')
                                  .map((s) => s.trim())
                                  .filter(Boolean)
                                  .slice(0, 12),
                              })
                            }
                            className="mt-0.5 w-full resize-none rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] dark:border-white/15 dark:bg-black/40"
                          />
                        </label>

                        <label className="block text-[10px] text-slate-600 dark:text-slate-300">
                          {lang === 'ar'
                            ? 'المتطلبات (إنجليزي — سطر لكل شرط)'
                            : 'Requirements (EN — one per line)'}
                          <textarea
                            rows={2}
                            dir="ltr"
                            value={opt.requirementsEn.join('\n')}
                            onChange={(e) =>
                              patchOption({
                                requirementsEn: e.target.value
                                  .split('\n')
                                  .map((s) => s.trim())
                                  .filter(Boolean)
                                  .slice(0, 12),
                              })
                            }
                            className="mt-0.5 w-full resize-none rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] dark:border-white/15 dark:bg-black/40"
                          />
                        </label>

                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          <label className="block text-[10px] text-slate-600 dark:text-slate-300">
                            {lang === 'ar'
                              ? 'فواكه مقبولة (مفصولة بفاصلة)'
                              : 'Accepted fruit keys (comma-separated)'}
                            <input
                              type="text"
                              dir="ltr"
                              placeholder="normal-Dough, normal-Buddha"
                              value={(opt.acceptedFruitKeys || []).join(', ')}
                              onChange={(e) =>
                                patchOption({
                                  acceptedFruitKeys: e.target.value
                                    .split(',')
                                    .map((s) => s.trim())
                                    .filter(Boolean)
                                    .slice(0, 60),
                                })
                              }
                              className="mt-0.5 h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-[11px] dark:border-white/15 dark:bg-black/40"
                            />
                          </label>
                          <label className="block text-[10px] text-slate-600 dark:text-slate-300">
                            {lang === 'ar'
                              ? 'فواكه مطلوبة (مفصولة بفاصلة)'
                              : 'Required fruit keys (comma-separated)'}
                            <input
                              type="text"
                              dir="ltr"
                              placeholder="normal-Kitsune"
                              value={(opt.requiredFruitKeys || []).join(', ')}
                              onChange={(e) =>
                                patchOption({
                                  requiredFruitKeys: e.target.value
                                    .split(',')
                                    .map((s) => s.trim())
                                    .filter(Boolean)
                                    .slice(0, 30),
                                })
                              }
                              className="mt-0.5 h-8 w-full rounded-lg border border-slate-200 bg-white px-2 text-[11px] dark:border-white/15 dark:bg-black/40"
                            />
                          </label>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            <button
              type="button"
              onClick={async () => {
                await onSaveItem(editingItem);
                setEditingItem(null);
                showToast(lang === 'ar' ? 'تم حفظ التعديلات.' : 'Saved.');
              }}
              className="h-10 w-full rounded-xl bg-[#0A1F5C] text-xs font-bold text-white dark:bg-white dark:text-[#0A1F5C]"
            >
              {lang === 'ar' ? 'حفظ' : 'Save'}
            </button>
          </div>
        </div>
      )}

      {/* New Service Modal */}
      {newItemOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
          onClick={() => setNewItemOpen(false)}
        >
          <form
            onSubmit={handleCreateItem}
            onClick={(e) => e.stopPropagation()}
            className="max-h-[85vh] w-full max-w-md space-y-3 overflow-y-auto rounded-3xl border border-[#0A1F5C]/15 bg-white p-5 dark:border-white/15 dark:bg-[#081024]"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold">
                {lang === 'ar' ? 'إضافة خدمة جديدة' : 'Add New Service'}
              </h3>
              <button type="button" onClick={() => setNewItemOpen(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <input
              type="text"
              required
              value={newTitleAr}
              onChange={(e) => setNewTitleAr(e.target.value)}
              placeholder="اسم الخدمة بالعربية"
              className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-white/15 dark:bg-black/40"
            />
            <input
              type="text"
              required
              dir="ltr"
              value={newTitleEn}
              onChange={(e) => setNewTitleEn(e.target.value)}
              placeholder="Service Title (English)"
              className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-white/15 dark:bg-black/40"
            />
            <textarea
              rows={2}
              value={newShortAr}
              onChange={(e) => setNewShortAr(e.target.value)}
              placeholder="وصف مختصر بالعربية"
              className="w-full resize-none rounded-xl border border-slate-200 px-3 py-2 text-xs dark:border-white/15 dark:bg-black/40"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={newDeliveryAr}
                onChange={(e) => setNewDeliveryAr(e.target.value)}
                placeholder="المدة بالعربية"
                className="h-10 rounded-xl border border-slate-200 px-3 text-xs dark:border-white/15 dark:bg-black/40"
              />
              <input
                type="text"
                dir="ltr"
                value={newDeliveryEn}
                onChange={(e) => setNewDeliveryEn(e.target.value)}
                placeholder="ETA (EN)"
                className="h-10 rounded-xl border border-slate-200 px-3 text-xs dark:border-white/15 dark:bg-black/40"
              />
            </div>
            <label className="block space-y-1">
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                {lang === 'ar' ? 'عدد الفواكه المطلوبة (الحد الأدنى)' : 'Min Required Fruits'}
              </span>
              <input
                type="number"
                min={1}
                max={50}
                value={newFruitCount}
                onChange={(e) =>
                  setNewFruitCount(
                    Math.max(1, Math.min(50, Math.round(Number(e.target.value) || 1)))
                  )
                }
                className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs tabular-nums dark:border-white/15 dark:bg-black/40"
              />
            </label>
            <input
              type="text"
              maxLength={160}
              value={newDeliveryMethodAr}
              onChange={(e) => setNewDeliveryMethodAr(e.target.value)}
              placeholder="طريقة التسليم بالعربية"
              className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-white/15 dark:bg-black/40"
            />
            <input
              type="text"
              dir="ltr"
              maxLength={160}
              value={newDeliveryMethodEn}
              onChange={(e) => setNewDeliveryMethodEn(e.target.value)}
              placeholder="Delivery Method (English)"
              className="h-10 w-full rounded-xl border border-slate-200 px-3 text-xs dark:border-white/15 dark:bg-black/40"
            />
            <label className="flex items-center gap-2 text-xs">
              <input
                type="checkbox"
                checked={newReqCreds}
                onChange={(e) => setNewReqCreds(e.target.checked)}
                className="h-4 w-4 accent-[#0A1F5C]"
              />
              <span>
                {lang === 'ar' ? 'يتطلب كلمة مرور مشفرة' : 'Requires encrypted password'}
              </span>
            </label>
            <button
              type="submit"
              className="h-10 w-full rounded-xl bg-[#0A1F5C] text-xs font-bold text-white dark:bg-white dark:text-[#0A1F5C]"
            >
              {lang === 'ar' ? 'إضافة الخدمة' : 'Create Service'}
            </button>
          </form>
        </div>
      )}
    </section>
  );
}

function KpiCard({ label, value, sub }: { label: string; value: string; sub: string }) {
  return (
    <div className="rounded-2xl border border-[#0A1F5C]/12 bg-white/86 p-4 backdrop-blur-md dark:border-white/12 dark:bg-white/[0.06]">
      <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
      <p className="mt-1 text-2xl font-extrabold tabular-nums text-[#0A1533] dark:text-white">
        {value}
      </p>
      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{sub}</p>
    </div>
  );
}
