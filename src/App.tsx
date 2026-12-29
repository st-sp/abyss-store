import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  AlertTriangle,
  ChevronDown,
  Images,
  MessageCircle,
} from 'lucide-react';
import {
  CATALOG_ITEMS,
  isLegacyRaceService,
  type CatalogItem,
  type CategoryId,
  type RaceOptionId,
} from './data/catalog';
import type { FruitOfferEntry } from './data/fruits';
import {
  buildAllMediaSlots,
  resolveEffectiveSlotImage,
  type ImageAltMeta,
} from './data/mediaSlots';
import { COPY, FAQ_ITEMS, type Lang } from './data/translations';
import {
  canEditCatalogByRole,
  hasAnyDashboardAccess,
  isOwnerRole,
  resolveRolePermissions,
  type CredentialAccessLog,
  type RoleAuditLog,
  type RoleDefinition,
  type RolePermissions,
} from './data/roles';
import {
  ADMIN_EMAIL,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './lib/firebase';
import { ErrorBoundary } from './components/ErrorBoundary';
import { StoreHeader } from './components/StoreHeader';
import { HomeServicesSection } from './components/HomeServicesSection';
import { ServicesPage } from './components/ServicesPage';
import { ItemDetailView } from './components/ItemDetailView';
import { OrderModal } from './components/OrderModal';
import { SupportDrawer } from './components/SupportDrawer';
import {
  DEFAULT_SUPPORT_EMAIL,
  isValidSupportEmail,
  normalizeSupportEmail,
  SupportEmailBlock,
} from './components/SupportEmailBlock';
import { AuthModal, type AuthModalMode } from './components/AuthModal';
import { SearchOverlay } from './components/SearchOverlay';
import { ReviewsSection, type ReviewRecord } from './components/ReviewsSection';
import { BottomNav, type MobileView } from './components/BottomNav';
import {
  AccountView,
  OrdersView,
  type OrderRecord,
  type OrderStatus,
} from './components/OrdersAndAccountViews';
import {
  AdminDashboard,
  type CategorySetting,
  type DashTab,
  type DirectoryUser,
  type FruitSetting,
  type UserRole,
} from './components/AdminDashboard';

type AppView = MobileView | 'admin';

function getInitialLang(): Lang {
  try {
    const saved = localStorage.getItem('abyss_lang');
    if (saved === 'en' || saved === 'ar') return saved;
  } catch {
    // ignore storage errors
  }
  return 'ar';
}

function getInitialDark(): boolean {
  try {
    const saved = localStorage.getItem('abyss_theme');
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
  } catch {
    // ignore storage errors
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ?? false;
}

function mapOrderDoc(id: string, data: Record<string, unknown>): OrderRecord {
  const offerItems = Array.isArray(data.offerItems) ? (data.offerItems as FruitOfferEntry[]) : [];
  const counterOfferItems = Array.isArray(data.counterOfferItems)
    ? (data.counterOfferItems as FruitOfferEntry[])
    : [];
  return {
    id,
    userId: String(data.userId || ''),
    customerName: String(data.customerName || ''),
    itemTitleAr: String(data.itemTitleAr || ''),
    itemTitleEn: String(data.itemTitleEn || ''),
    category: (data.category as CategoryId) || 'services',
    deliveryMethodAr: String(data.deliveryMethodAr || ''),
    deliveryMethodEn: String(data.deliveryMethodEn || ''),
    raidMode:
      data.raidMode === 'play_with_us' || data.raidMode === 'on_behalf'
        ? data.raidMode
        : undefined,
    raidType: typeof data.raidType === 'string' ? data.raidType : undefined,
    raidCount: typeof data.raidCount === 'number' ? data.raidCount : undefined,
    raidSchedule: typeof data.raidSchedule === 'string' ? data.raidSchedule : undefined,
    robloxUsername: String(data.robloxUsername || ''),
    contactHandle: String(data.contactHandle || ''),
    offerItems,
    offerTotalUnits: Number(data.offerTotalUnits || offerItems.length),
    counterOfferItems,
    counterOfferNote: String(data.counterOfferNote || ''),
    assignedExecutorUid: String(data.assignedExecutorUid || ''),
    hasCredentials: Boolean(data.hasCredentials),
    credentialsDeleted: Boolean(data.credentialsDeleted),
    status: (data.status as OrderStatus) || 'pending',
    notes: String(data.notes || ''),
    createdAt: (data.createdAt as { seconds: number } | null) || null,
  };
}

const DEFAULT_SERVICE_CATEGORY: CategorySetting = {
  categoryId: 'services',
  titleAr: 'الخدمات',
  titleEn: 'Services',
  descAr: 'تنفيذ يدوي منظم للمهام الصعبة والتطويرات الكبرى مقابل الفواكه.',
  descEn: 'Manual, organized execution for demanding quests and upgrades — paid in tradable fruits.',
  visible: true,
};

const BUBBLES = [
  { left: '12%', size: 6, delay: '0s', duration: '10s' },
  { left: '28%', size: 4, delay: '2.5s', duration: '8s' },
  { left: '54%', size: 8, delay: '1.2s', duration: '11s' },
  { left: '72%', size: 5, delay: '4s', duration: '9s' },
  { left: '86%', size: 7, delay: '0.7s', duration: '10.5s' },
];

export default function App() {
  const [lang, setLang] = useState<Lang>(getInitialLang);
  const [dark, setDark] = useState<boolean>(getInitialDark);
  const [activeView, setActiveView] = useState<AppView>('home');
  const [detailItem, setDetailItem] = useState<CatalogItem | null>(null);
  const [orderModalItem, setOrderModalItem] = useState<CatalogItem | null>(null);
  const [orderModalNote, setOrderModalNote] = useState<string>('');
  const [orderModalRaceOption, setOrderModalRaceOption] = useState<RaceOptionId | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [supportOpen, setSupportOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthModalMode>('login');
  const [authActionCode, setAuthActionCode] = useState<string | null>(null);
  const [openFaqId, setOpenFaqId] = useState<string | null>(FAQ_ITEMS[0].id);
  const [adminInitialTab, setAdminInitialTab] = useState<DashTab | undefined>(undefined);

  // Store-level Firestore data
  const [serviceCategory, setServiceCategory] = useState<CategorySetting>(DEFAULT_SERVICE_CATEGORY);
  const [catalogOverrides, setCatalogOverrides] = useState<
    Record<string, CatalogItem & { visible: boolean }>
  >({});
  const [fruitSettings, setFruitSettings] = useState<Record<string, FruitSetting>>({});
  const [uploadedImages, setUploadedImages] = useState<Record<string, string>>({});
  const [imageAltMap, setImageAltMap] = useState<Record<string, ImageAltMeta>>({});
  const [executorPublicKeyJwk, setExecutorPublicKeyJwk] = useState<string | null>(null);
  const [supportEmail, setSupportEmail] = useState<string>(DEFAULT_SUPPORT_EMAIL);

  // Auth & RBAC state
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [userRole, setUserRole] = useState<UserRole>('customer');
  const [customRoles, setCustomRoles] = useState<RoleDefinition[]>([]);
  const customRolesRef = useRef<RoleDefinition[]>([]);
  const [roleAuditLogs, setRoleAuditLogs] = useState<RoleAuditLog[]>([]);
  const [credentialAccessLogs, setCredentialAccessLogs] = useState<CredentialAccessLog[]>([]);

  useEffect(() => {
    customRolesRef.current = customRoles;
  }, [customRoles]);
  const [robloxUsername, setRobloxUsername] = useState('');
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [storeOrders, setStoreOrders] = useState<OrderRecord[]>([]);
  const [usersDirectory, setUsersDirectory] = useState<DirectoryUser[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [reviews, setReviews] = useState<ReviewRecord[]>([]);
  const [reviewsLoading, setReviewsLoading] = useState(true);
  const [authNotice, setAuthNotice] = useState('');

  const t = COPY[lang];
  const isAdmin = isOwnerRole(userRole);
  const userPermissions = useMemo(
    () => resolveRolePermissions(userRole, customRoles),
    [userRole, customRoles]
  );
  const canEditCatalog = canEditCatalogByRole(userRole, customRoles);
  const canManageServices = userPermissions.manageServices;
  const canManageFruits = userPermissions.manageFruits;
  const canManageMedia = canManageFruits;
  const canManageStoreImages = canManageFruits || canManageServices;
  const canViewAllStoreOrders =
    isAdmin ||
    userRole === 'manager' ||
    userPermissions.viewOrders ||
    userPermissions.assignExecutors ||
    userPermissions.changeOrderStatus ||
    userPermissions.cancelOrder ||
    userPermissions.chatCustomers;
  const hasDashboardAccess = hasAnyDashboardAccess(userRole, customRoles);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.title =
      lang === 'ar'
        ? 'Abyss Store | متجر الأعماق — خدمات Blox Fruits'
        : 'Abyss Store | Blox Fruits Services';
    try {
      localStorage.setItem('abyss_lang', lang);
    } catch {
      // ignore
    }
  }, [lang]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    try {
      localStorage.setItem('abyss_theme', dark ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [dark]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSearchOpen(false);
        setOrderModalItem(null);
        setSupportOpen(false);
        setAuthModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Detect Firebase email verification / password reset links in URL
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const mode = params.get('mode');
    const oobCode = params.get('oobCode');
    if (oobCode && (mode === 'resetPassword' || mode === 'verifyEmail')) {
      setAuthActionCode(oobCode);
      setAuthModalMode(mode === 'resetPassword' ? 'reset' : 'verify');
      setAuthModalOpen(true);
      // Clean sensitive action code from address bar without reload
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      // Do not expose unverified email/password accounts as active signed-in users
      if (currentUser && !currentUser.emailVerified) {
        setUser(null);
      } else {
        setUser(currentUser);
      }
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // Load public store config & assets
  const loadStoreConfig = useCallback(async () => {
    try {
      const [imgSnap, keySnap, settingsSnap, catSnap, ovSnap, fruitSnap] = await Promise.all([
        getDocs(query(collection(db, 'itemImages'), limit(250))),
        getDoc(doc(db, 'config', 'storeKeys')),
        getDoc(doc(db, 'config', 'storeSettings')).catch(() => null),
        getDoc(doc(db, 'categorySettings', 'services')),
        getDocs(query(collection(db, 'catalogOverrides'), limit(100))),
        getDocs(query(collection(db, 'fruitSettings'), limit(300))),
      ]);

      const imgs: Record<string, string> = {};
      const alts: Record<string, ImageAltMeta> = {};
      imgSnap.docs.forEach((d) => {
        const data = d.data();
        if (typeof data.dataUrl === 'string' && data.dataUrl.startsWith('data:image/')) {
          imgs[d.id] = data.dataUrl;
        }
        const altAr = typeof data.altAr === 'string' ? data.altAr : undefined;
        const altEn = typeof data.altEn === 'string' ? data.altEn : undefined;
        if (altAr || altEn) {
          alts[d.id] = { altAr, altEn };
        }
      });
      setUploadedImages(imgs);
      setImageAltMap(alts);

      if (keySnap.exists()) {
        const pk = keySnap.data().publicKeyJwk;
        if (typeof pk === 'string' && pk.length > 20) setExecutorPublicKeyJwk(pk);
      }

      if (settingsSnap && settingsSnap.exists()) {
        setSupportEmail(normalizeSupportEmail(settingsSnap.data().supportEmail));
      }

      if (catSnap.exists()) {
        const data = catSnap.data();
        setServiceCategory({
          categoryId: 'services',
          titleAr: String(data.titleAr || DEFAULT_SERVICE_CATEGORY.titleAr),
          titleEn: String(data.titleEn || DEFAULT_SERVICE_CATEGORY.titleEn),
          descAr: String(data.descAr ?? DEFAULT_SERVICE_CATEGORY.descAr),
          descEn: String(data.descEn ?? DEFAULT_SERVICE_CATEGORY.descEn),
          visible: data.visible !== false,
        });
      }

      const ovs: Record<string, CatalogItem & { visible: boolean }> = {};
      ovSnap.docs.forEach((d) => {
        const data = d.data();
        // Strictly ignore legacy perm_fruits / skins items
        if (data.category && data.category !== 'services') return;
        const base = CATALOG_ITEMS.find((i) => i.id === d.id);
        ovs[d.id] = {
          id: d.id,
          category: 'services',
          titleAr: String(data.titleAr || base?.titleAr || d.id),
          titleEn: String(data.titleEn || base?.titleEn || d.id),
          shortAr: String(data.shortAr ?? base?.shortAr ?? ''),
          shortEn: String(data.shortEn ?? base?.shortEn ?? ''),
          detailsAr: String(data.detailsAr ?? base?.detailsAr ?? ''),
          detailsEn: String(data.detailsEn ?? base?.detailsEn ?? ''),
          requirementsAr: Array.isArray(data.requirementsAr)
            ? (data.requirementsAr as string[]).filter((s) => typeof s === 'string').slice(0, 20)
            : (base?.requirementsAr ?? ['تقديم عرض دفع بالفواكه القابلة للتبادل']),
          requirementsEn: Array.isArray(data.requirementsEn)
            ? (data.requirementsEn as string[]).filter((s) => typeof s === 'string').slice(0, 20)
            : (base?.requirementsEn ?? ['Submit a tradable fruit payment offer']),
          deliveryAr: String(data.deliveryAr || base?.deliveryAr || '24 ساعة'),
          deliveryEn: String(data.deliveryEn || base?.deliveryEn || '24 hrs'),
          deliveryMethodAr: String(data.deliveryMethodAr ?? base?.deliveryMethodAr ?? ''),
          deliveryMethodEn: String(data.deliveryMethodEn ?? base?.deliveryMethodEn ?? ''),
          requiredFruitCount:
            typeof data.requiredFruitCount === 'number' && data.requiredFruitCount >= 1
              ? Math.min(50, Math.round(data.requiredFruitCount))
              : (base?.requiredFruitCount ?? 1),
          raidTypes: Array.isArray(data.raidTypes)
            ? (data.raidTypes as string[]).filter((s) => typeof s === 'string').slice(0, 40)
            : base?.raidTypes,
          raidFruitRules: Array.isArray(data.raidFruitRules)
            ? (data.raidFruitRules as CatalogItem['raidFruitRules'])
            : base?.raidFruitRules,
          raceOptions: Array.isArray(data.raceOptions)
            ? (data.raceOptions as CatalogItem['raceOptions'])
            : base?.raceOptions,
          emblem: base?.emblem ?? 'dark_blade',
          accentHex: base?.accentHex ?? '#0A1F5C',
          defaultImage: '',
          requiresCredentials: Boolean(data.requiresCredentials ?? true),
          acceptedFruitKeys: Array.isArray(data.acceptedFruitKeys)
            ? (data.acceptedFruitKeys as string[]).filter((k) => typeof k === 'string')
            : [],
          requiredFruitKeys: Array.isArray(data.requiredFruitKeys)
            ? (data.requiredFruitKeys as string[]).filter((k) => typeof k === 'string')
            : [],
          visible: data.visible !== false,
        };
      });
      setCatalogOverrides(ovs);

      const fMap: Record<string, FruitSetting> = {};
      fruitSnap.docs.forEach((d) => {
        const data = d.data();
        if (data.type !== 'normal' && data.type !== 'mutated' && data.type !== 'skin') return;
        fMap[d.id] = {
          fruitKey: d.id,
          name: String(data.name || d.id),
          type: data.type,
          tradable: data.tradable !== false,
        };
      });
      setFruitSettings(fMap);
    } catch {
      // keep safe defaults if collections empty
    }
  }, []);

  const loadReviews = useCallback(async () => {
    setReviewsLoading(true);
    try {
      const q = query(collection(db, 'reviews'), orderBy('createdAt', 'desc'), limit(30));
      const snap = await getDocs(q);
      setReviews(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            userId: String(data.userId || ''),
            authorName: String(data.authorName || 'Customer'),
            serviceTitle: String(data.serviceTitle || ''),
            orderId: String(data.orderId || ''),
            rating: Number(data.rating || 5),
            comment: String(data.comment || ''),
            verifiedPurchase: Boolean(data.verifiedPurchase),
            createdAt: data.createdAt || null,
          };
        })
      );
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.LIST, 'reviews');
      } catch {
        setReviews([]);
      }
    } finally {
      setReviewsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStoreConfig();
    loadReviews();
  }, [loadStoreConfig, loadReviews]);

  const loadRoleDefinitions = useCallback(async (): Promise<RoleDefinition[]> => {
    try {
      const snap = await getDocs(query(collection(db, 'roleDefinitions'), limit(50)));
      const loaded: RoleDefinition[] = snap.docs
        .map((d) => {
          const data = d.data();
          const perms = (data.permissions || {}) as Partial<RolePermissions>;
          return {
            id: String(data.id || d.id),
            nameAr: String(data.nameAr || d.id),
            nameEn: String(data.nameEn || d.id),
            description: String(data.description || ''),
            isBuiltIn: false,
            permissions: {
              viewOrders: Boolean(perms.viewOrders),
              assignExecutors: Boolean(perms.assignExecutors),
              changeOrderStatus: Boolean(perms.changeOrderStatus),
              cancelOrder: Boolean(perms.cancelOrder),
              chatCustomers: Boolean(perms.chatCustomers),
              viewCredentials: Boolean(perms.viewCredentials),
              manageServices: Boolean(perms.manageServices),
              manageFruits: Boolean(perms.manageFruits),
              manageUsers: Boolean(perms.manageUsers),
              viewAnalytics: Boolean(perms.viewAnalytics),
              accessDashboard: Boolean(perms.accessDashboard),
            },
            createdBy: typeof data.createdBy === 'string' ? data.createdBy : undefined,
            updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
            createdAt: (data.createdAt as { seconds: number } | null) || null,
            updatedAt: (data.updatedAt as { seconds: number } | null) || null,
          };
        })
        .sort((a, b) => a.nameEn.localeCompare(b.nameEn));
      setCustomRoles(loaded);
      return loaded;
    } catch {
      setCustomRoles([]);
      return [];
    }
  }, []);

  const loadRoleAuditLogs = useCallback(async () => {
    try {
      const q = query(
        collection(db, 'roleAuditLogs'),
        orderBy('createdAt', 'desc'),
        limit(100)
      );
      const snap = await getDocs(q);
      setRoleAuditLogs(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            targetUid: String(data.targetUid || ''),
            targetName: String(data.targetName || 'Customer'),
            targetEmail: String(data.targetEmail || ''),
            previousRole: String(data.previousRole || 'customer'),
            newRole: String(data.newRole || 'customer'),
            reason: String(data.reason || ''),
            changedByUid: String(data.changedByUid || ''),
            changedByName: String(data.changedByName || 'Owner'),
            changedByEmail: String(data.changedByEmail || ''),
            createdAt: (data.createdAt as { seconds: number } | null) || null,
          };
        })
      );
    } catch {
      setRoleAuditLogs([]);
    }
  }, []);

  const loadCredentialAccessLogs = useCallback(async () => {
    try {
      const q = query(
        collection(db, 'credentialAccessLogs'),
        orderBy('createdAt', 'desc'),
        limit(100)
      );
      const snap = await getDocs(q);
      setCredentialAccessLogs(
        snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            orderId: String(data.orderId || ''),
            robloxUsername: String(data.robloxUsername || ''),
            viewerUid: String(data.viewerUid || ''),
            viewerName: String(data.viewerName || ''),
            viewerEmail: String(data.viewerEmail || ''),
            viewerRole: String(data.viewerRole || ''),
            createdAt: (data.createdAt as { seconds: number } | null) || null,
          };
        })
      );
    } catch {
      setCredentialAccessLogs([]);
    }
  }, []);

  const loadAllRelevantOrders = useCallback(
    async (
      currentUser: User,
      role: UserRole,
      customRolesList?: RoleDefinition[]
    ) => {
      setOrdersLoading(true);
      try {
        const myQ = query(
          collection(db, 'orders'),
          where('userId', '==', currentUser.uid),
          limit(50)
        );
        const mySnap = await getDocs(myQ);
        setOrders(
          mySnap.docs
            .map((d) => mapOrderDoc(d.id, d.data() as Record<string, unknown>))
            .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))
        );

        const perms = resolveRolePermissions(role, customRolesList ?? customRolesRef.current);
        const shouldFetchAll =
          isOwnerRole(role) ||
          role === 'manager' ||
          perms.viewOrders ||
          perms.assignExecutors ||
          perms.changeOrderStatus ||
          perms.cancelOrder ||
          perms.chatCustomers;

        if (shouldFetchAll) {
          const allSnap = await getDocs(query(collection(db, 'orders'), limit(100)));
          setStoreOrders(
            allSnap.docs
              .map((d) => mapOrderDoc(d.id, d.data() as Record<string, unknown>))
              .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))
          );
        } else {
          const execQ = query(
            collection(db, 'orders'),
            where('assignedExecutorUid', '==', currentUser.uid),
            limit(50)
          );
          const execSnap = await getDocs(execQ);
          setStoreOrders(
            execSnap.docs
              .map((d) => mapOrderDoc(d.id, d.data() as Record<string, unknown>))
              .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0))
          );
        }
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.LIST, 'orders');
        } catch {
          setOrders([]);
          setStoreOrders([]);
        }
      } finally {
        setOrdersLoading(false);
      }
    },
    []
  );

  const loadUsersDirectory = useCallback(async () => {
    try {
      const [usersSnap, rolesSnap] = await Promise.all([
        getDocs(query(collection(db, 'users'), limit(100))),
        getDocs(query(collection(db, 'roles'), limit(100))),
      ]);
      const roleMap: Record<string, UserRole> = {};
      rolesSnap.docs.forEach((d) => {
        const r = d.data().role;
        if (typeof r === 'string' && r.length > 0) {
          roleMap[d.id] = r === 'admin' ? 'owner' : r;
        }
      });
      setUsersDirectory(
        usersSnap.docs.map((d) => {
          const data = d.data();
          const email = String(data.email || '');
          const assigned = roleMap[d.id];
          const resolved: UserRole =
            email === ADMIN_EMAIL || assigned === 'owner'
              ? 'owner'
              : assigned || 'customer';
          return {
            uid: d.id,
            displayName: String(data.displayName || 'Customer'),
            email,
            robloxUsername: String(data.robloxUsername || ''),
            role: resolved,
          };
        })
      );
    } catch {
      setUsersDirectory([]);
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setUserRole('customer');
      setCustomRoles([]);
      setRoleAuditLogs([]);
      setCredentialAccessLogs([]);
      setOrders([]);
      setStoreOrders([]);
      setUsersDirectory([]);
      setRobloxUsername('');
      if (activeView === 'admin') setActiveView('home');
      return;
    }

    const uid = user.uid;
    const initUserAndRole = async () => {
      const loadedCustomRoles = await loadRoleDefinitions();

      // Resolve RBAC role strictly from verified owner email or /roles/{uid}
      let resolvedRole: UserRole = 'customer';
      if (user.emailVerified && user.email === ADMIN_EMAIL) {
        resolvedRole = 'owner';
      } else {
        try {
          const roleSnap = await getDoc(doc(db, 'roles', uid));
          if (roleSnap.exists()) {
            const r = roleSnap.data().role;
            if (r === 'owner' || r === 'admin') {
              resolvedRole = 'owner';
            } else if (r === 'manager' || r === 'executor' || r === 'customer') {
              resolvedRole = r;
            } else if (
              typeof r === 'string' &&
              loadedCustomRoles.some((cr) => cr.id === r)
            ) {
              resolvedRole = r;
            }
          }
        } catch {
          resolvedRole = 'customer';
        }
      }
      setUserRole(resolvedRole);

      const userRef = doc(db, 'users', uid);
      try {
        const snap = await getDoc(userRef);
        if (snap.exists()) {
          setRobloxUsername(String(snap.data().robloxUsername || ''));
        } else if (user.email) {
          await setDoc(userRef, {
            uid,
            displayName: (user.displayName || 'Abyss Customer').slice(0, 80),
            email: user.email.slice(0, 160),
            robloxUsername: '',
            preferredLang: lang,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.GET, `users/${uid}`);
        } catch {
          // non-blocking
        }
      }

      await loadAllRelevantOrders(user, resolvedRole, loadedCustomRoles);
      const resolvedPerms = resolveRolePermissions(resolvedRole, loadedCustomRoles);
      if (isOwnerRole(resolvedRole) || resolvedPerms.manageUsers || resolvedPerms.assignExecutors) {
        await loadUsersDirectory();
      }
      if (isOwnerRole(resolvedRole)) {
        await Promise.all([loadRoleAuditLogs(), loadCredentialAccessLogs()]);
      }
    };

    initUserAndRole();
  }, [
    authReady,
    user,
    loadRoleDefinitions,
    loadAllRelevantOrders,
    loadUsersDirectory,
    loadRoleAuditLogs,
    loadCredentialAccessLogs,
    lang,
  ]);

  // Merged live catalog (base + admin overrides + custom added items)
  const mergedItems = useMemo(() => {
    const map = new Map<string, CatalogItem>();
    CATALOG_ITEMS.forEach((item) => {
      const ov = catalogOverrides[item.id];
      map.set(item.id, ov ? { ...item, ...ov } : item);
    });
    Object.values(catalogOverrides).forEach((ov) => {
      if (ov.id === 'srv-fighting-styles') return;
      if (isLegacyRaceService(ov)) return;
      if (!map.has(ov.id)) map.set(ov.id, ov);
    });
    return Array.from(map.values()).filter(
      (item) => item.id !== 'srv-fighting-styles' && !isLegacyRaceService(item)
    );
  }, [catalogOverrides]);

  const hiddenItemIds = useMemo(() => {
    const set = new Set<string>();
    Object.values(catalogOverrides).forEach((ov) => {
      if (!ov.visible) set.add(ov.id);
    });
    return set;
  }, [catalogOverrides]);

  const visibleItems = useMemo(
    () => mergedItems.filter((item) => !hiddenItemIds.has(item.id)),
    [mergedItems, hiddenItemIds]
  );

  const avgRating = useMemo(() => {
    if (reviews.length === 0) return 0;
    return reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length;
  }, [reviews]);

  const missingMediaCount = useMemo(() => {
    const slots = buildAllMediaSlots(mergedItems);
    return slots.filter((s) => !resolveEffectiveSlotImage(s.id, uploadedImages)).length;
  }, [mergedItems, uploadedImages]);

  const handleSignIn = async () => {
    setAuthNotice('');
    setAuthActionCode(null);
    setAuthModalMode('login');
    setAuthModalOpen(true);
  };

  const handleGoogleSignIn = async () => {
    setAuthNotice('');
    await signInWithPopup(auth, googleProvider);
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setDetailItem(null);
    setActiveView('home');
  };

  const handleSaveRoblox = async (nextName: string) => {
    if (!user || !user.email) return;
    const clean = nextName.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 32);
    const ref = doc(db, 'users', user.uid);
    try {
      await updateDoc(ref, {
        robloxUsername: clean,
        preferredLang: lang,
        updatedAt: serverTimestamp(),
      });
      setRobloxUsername(clean);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${user.uid}`);
    }
  };

  const handleUploadImage = async (
    itemId: string,
    dataUrl: string,
    altMeta?: ImageAltMeta
  ) => {
    if (!user || !canManageStoreImages) return;
    try {
      const existingAlt = imageAltMap[itemId];
      const nextAltAr = (altMeta?.altAr ?? existingAlt?.altAr ?? '').trim().slice(0, 160);
      const nextAltEn = (altMeta?.altEn ?? existingAlt?.altEn ?? '').trim().slice(0, 160);
      const payload: Record<string, unknown> = {
        itemId,
        dataUrl,
        uploadedBy: user.uid,
        updatedAt: serverTimestamp(),
      };
      if (nextAltAr) payload.altAr = nextAltAr;
      if (nextAltEn) payload.altEn = nextAltEn;

      await setDoc(doc(db, 'itemImages', itemId), payload);
      setUploadedImages((prev) => ({ ...prev, [itemId]: dataUrl }));
      if (nextAltAr || nextAltEn) {
        setImageAltMap((prev) => ({
          ...prev,
          [itemId]: { altAr: nextAltAr || undefined, altEn: nextAltEn || undefined },
        }));
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `itemImages/${itemId}`);
    }
  };

  const handleUpdateImageAlt = async (itemId: string, altAr: string, altEn: string) => {
    if (!user || !canManageStoreImages) return;
    const dataUrl = uploadedImages[itemId];
    if (!dataUrl) return;
    try {
      const cleanAr = altAr.trim().slice(0, 160);
      const cleanEn = altEn.trim().slice(0, 160);
      const payload: Record<string, unknown> = {
        itemId,
        dataUrl,
        altAr: cleanAr,
        altEn: cleanEn,
        uploadedBy: user.uid,
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'itemImages', itemId), payload);
      setImageAltMap((prev) => ({
        ...prev,
        [itemId]: { altAr: cleanAr, altEn: cleanEn },
      }));
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `itemImages/${itemId}`);
    }
  };

  const handleDeleteImage = async (itemId: string) => {
    if (!user || !canManageStoreImages) return;
    try {
      await deleteDoc(doc(db, 'itemImages', itemId));
      setUploadedImages((prev) => {
        const next = { ...prev };
        delete next[itemId];
        return next;
      });
      setImageAltMap((prev) => {
        const next = { ...prev };
        delete next[itemId];
        return next;
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `itemImages/${itemId}`);
    }
  };

  const handleSaveCategory = async (setting: CategorySetting) => {
    if (!user || !canManageServices) return;
    try {
      const normalized: CategorySetting = { ...setting, categoryId: 'services' };
      await setDoc(doc(db, 'categorySettings', 'services'), {
        ...normalized,
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      });
      setServiceCategory(normalized);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'categorySettings/services');
    }
  };

  const handleSaveSupportEmail = async (nextEmail: string) => {
    if (!user || !isAdmin) {
      throw new Error('Unauthorized');
    }
    const trimmed = nextEmail.trim();
    if (!isValidSupportEmail(trimmed)) {
      throw new Error('Invalid email');
    }
    try {
      await setDoc(doc(db, 'config', 'storeSettings'), {
        supportEmail: trimmed,
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      });
      setSupportEmail(trimmed);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'config/storeSettings');
    }
  };

  const handleSaveItem = async (item: CatalogItem & { visible: boolean }) => {
    if (!user || !canManageServices) return;
    try {
      const payload = {
        itemId: item.id,
        category: 'services' as const,
        titleAr: item.titleAr.slice(0, 100),
        titleEn: item.titleEn.slice(0, 100),
        shortAr: item.shortAr.slice(0, 200),
        shortEn: item.shortEn.slice(0, 200),
        detailsAr: item.detailsAr.slice(0, 600),
        detailsEn: item.detailsEn.slice(0, 600),
        deliveryAr: item.deliveryAr.slice(0, 60),
        deliveryEn: item.deliveryEn.slice(0, 60),
        deliveryMethodAr: (item.deliveryMethodAr || '').slice(0, 160),
        deliveryMethodEn: (item.deliveryMethodEn || '').slice(0, 160),
        requiredFruitCount: Math.max(1, Math.min(50, Math.round(Number(item.requiredFruitCount) || 1))),
        requirementsAr: (item.requirementsAr || []).map((s) => s.slice(0, 220)).slice(0, 20),
        requirementsEn: (item.requirementsEn || []).map((s) => s.slice(0, 220)).slice(0, 20),
        ...(item.raidTypes
          ? { raidTypes: item.raidTypes.map((s) => s.slice(0, 60)).filter(Boolean).slice(0, 40) }
          : {}),
        ...(item.raidFruitRules
          ? {
              raidFruitRules: item.raidFruitRules.slice(0, 30).map((r) => ({
                count: Math.max(1, Math.min(50, Math.round(Number(r.count) || 1))),
                minFruits: Math.max(1, Math.min(50, Math.round(Number(r.minFruits) || 1))),
                acceptedFruitKeys: (r.acceptedFruitKeys || []).slice(0, 120),
              })),
            }
          : {}),
        ...(item.raceOptions
          ? {
              raceOptions: item.raceOptions.slice(0, 4).map((o) => ({
                id: o.id,
                enabled: o.enabled !== false,
                labelAr: String(o.labelAr || '').slice(0, 60),
                labelEn: String(o.labelEn || '').slice(0, 60),
                requirementsAr: (o.requirementsAr || []).map((s) => String(s).slice(0, 220)).slice(0, 12),
                requirementsEn: (o.requirementsEn || []).map((s) => String(s).slice(0, 220)).slice(0, 12),
                deliveryAr: String(o.deliveryAr || '').slice(0, 60),
                deliveryEn: String(o.deliveryEn || '').slice(0, 60),
                requiredFruitCount: Math.max(
                  1,
                  Math.min(50, Math.round(Number(o.requiredFruitCount) || 1))
                ),
                acceptedFruitKeys: (o.acceptedFruitKeys || []).map((s) => String(s)).slice(0, 60),
                requiredFruitKeys: (o.requiredFruitKeys || []).map((s) => String(s)).slice(0, 30),
              })),
            }
          : {}),
        requiresCredentials: item.requiresCredentials,
        acceptedFruitKeys: (item.acceptedFruitKeys || []).slice(0, 120),
        requiredFruitKeys: (item.requiredFruitKeys || []).slice(0, 60),
        visible: item.visible,
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(db, 'catalogOverrides', item.id), payload);
      setCatalogOverrides((prev) => ({
        ...prev,
        [item.id]: {
          ...item,
          category: 'services',
          deliveryMethodAr: payload.deliveryMethodAr,
          deliveryMethodEn: payload.deliveryMethodEn,
          requiredFruitCount: payload.requiredFruitCount,
          requirementsAr: payload.requirementsAr,
          requirementsEn: payload.requirementsEn,
          ...(payload.raidTypes ? { raidTypes: payload.raidTypes } : {}),
          ...(payload.raidFruitRules ? { raidFruitRules: payload.raidFruitRules } : {}),
          ...(payload.raceOptions ? { raceOptions: payload.raceOptions } : {}),
        },
      }));
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `catalogOverrides/${item.id}`);
    }
  };

  const handleToggleItemVisibility = async (item: CatalogItem, visible: boolean) => {
    await handleSaveItem({ ...item, visible });
  };

  const handleSaveFruitSetting = async (setting: FruitSetting) => {
    if (!user || !canManageFruits) return;
    try {
      await setDoc(doc(db, 'fruitSettings', setting.fruitKey), {
        ...setting,
        updatedBy: user.uid,
        updatedAt: serverTimestamp(),
      });
      setFruitSettings((prev) => ({ ...prev, [setting.fruitKey]: setting }));
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `fruitSettings/${setting.fruitKey}`);
    }
  };

  const handleSaveUserRole = async (
    targetUser: DirectoryUser,
    nextRole: string,
    reason: string
  ) => {
    if (
      !user ||
      !isAdmin ||
      targetUser.uid === user.uid ||
      isOwnerRole(targetUser.role) ||
      targetUser.email === ADMIN_EMAIL ||
      nextRole === 'owner' ||
      nextRole === 'admin'
    ) {
      return;
    }

    const prevRole = isOwnerRole(targetUser.role) ? 'customer' : targetUser.role;
    try {
      const batch = writeBatch(db);
      const logRef = doc(collection(db, 'roleAuditLogs'));
      const roleRef = doc(db, 'roles', targetUser.uid);

      batch.set(roleRef, {
        uid: targetUser.uid,
        role: nextRole,
        updatedBy: user.uid,
        updatedByEmail: (user.email || '').slice(0, 160),
        lastAuditLogId: logRef.id,
        updatedAt: serverTimestamp(),
      });

      batch.set(logRef, {
        targetUid: targetUser.uid,
        targetName: (targetUser.displayName || 'Customer').slice(0, 80),
        targetEmail: (targetUser.email || '').slice(0, 160),
        previousRole: prevRole,
        newRole: nextRole,
        reason: reason.trim().slice(0, 200),
        changedByUid: user.uid,
        changedByName: (user.displayName || 'Owner').slice(0, 80),
        changedByEmail: (user.email || '').slice(0, 160),
        createdAt: serverTimestamp(),
      });

      await batch.commit();

      setUsersDirectory((prev) =>
        prev.map((u) => (u.uid === targetUser.uid ? { ...u, role: nextRole } : u))
      );
      await loadRoleAuditLogs();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `roles/${targetUser.uid}`);
    }
  };

  const handleSaveRoleDefinition = async (def: {
    id: string;
    nameAr: string;
    nameEn: string;
    description: string;
    permissions: RolePermissions;
    isNew: boolean;
  }) => {
    if (!user || !isAdmin) return;
    const roleRef = doc(db, 'roleDefinitions', def.id);
    const cleanPermissions: RolePermissions = {
      viewOrders: Boolean(def.permissions.viewOrders),
      assignExecutors: Boolean(def.permissions.assignExecutors),
      changeOrderStatus: Boolean(def.permissions.changeOrderStatus),
      cancelOrder: Boolean(def.permissions.cancelOrder),
      chatCustomers: Boolean(def.permissions.chatCustomers),
      viewCredentials: Boolean(def.permissions.viewCredentials),
      manageServices: Boolean(def.permissions.manageServices),
      manageFruits: Boolean(def.permissions.manageFruits),
      manageUsers: Boolean(def.permissions.manageUsers),
      viewAnalytics: Boolean(def.permissions.viewAnalytics),
      accessDashboard: Boolean(def.permissions.accessDashboard),
    };
    try {
      if (def.isNew) {
        await setDoc(roleRef, {
          id: def.id,
          nameAr: def.nameAr.trim().slice(0, 50),
          nameEn: def.nameEn.trim().slice(0, 50),
          description: def.description.trim().slice(0, 160),
          permissions: cleanPermissions,
          createdBy: user.uid,
          updatedBy: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(roleRef, {
          nameAr: def.nameAr.trim().slice(0, 50),
          nameEn: def.nameEn.trim().slice(0, 50),
          description: def.description.trim().slice(0, 160),
          permissions: cleanPermissions,
          updatedBy: user.uid,
          updatedAt: serverTimestamp(),
        });
      }
      await loadRoleDefinitions();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `roleDefinitions/${def.id}`);
    }
  };

  const handleDeleteRoleDefinition = async (roleId: string) => {
    if (!user || !isAdmin) return;
    try {
      await deleteDoc(doc(db, 'roleDefinitions', roleId));
      setCustomRoles((prev) => prev.filter((r) => r.id !== roleId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `roleDefinitions/${roleId}`);
    }
  };

  const openItemPage = (item: CatalogItem) => {
    setDetailItem(item);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openCategoryAll = () => {
    setDetailItem(null);
    setActiveView('categories');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openOrderModal = (
    chosen: CatalogItem,
    initialNote = '',
    raceOptionId: RaceOptionId | null = null
  ) => {
    setOrderModalNote(initialNote);
    setOrderModalRaceOption(raceOptionId);
    setOrderModalItem(chosen);
  };

  const goToServicesSection = () => {
    const alreadyHome = activeView === 'home' && !detailItem;
    setDetailItem(null);
    setActiveView('home');
    if (alreadyHome) {
      document.getElementById('services')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      setTimeout(() => {
        document.getElementById('services')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 80);
    }
  };

  const mobileNavView: MobileView =
    activeView === 'admin' ? 'account' : activeView;

  return (
    <ErrorBoundary>
      <div className="min-h-screen pb-20 md:pb-0">
        <StoreHeader
          lang={lang}
          dark={dark}
          user={user}
          ordersCount={orders.length}
          activeView={activeView}
          showDashboard={hasDashboardAccess}
          onGoHome={() => {
            setDetailItem(null);
            setActiveView('home');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onOpenServices={goToServicesSection}
          onOpenSearch={() => setSearchOpen(true)}
          onOpenOrders={() => {
            setDetailItem(null);
            setActiveView('orders');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onOpenDashboard={() => {
            setDetailItem(null);
            setAdminInitialTab(undefined);
            setActiveView('admin');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          onAuthAction={() => {
            setDetailItem(null);
            if (user) {
              setActiveView('account');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            } else {
              handleSignIn();
            }
          }}
          onToggleLang={() => setLang((prev) => (prev === 'ar' ? 'en' : 'ar'))}
          onToggleTheme={() => setDark((prev) => !prev)}
        />

        {authNotice && (
          <div className="mx-auto mt-3 max-w-6xl px-4">
            <p className="rounded-xl border border-amber-300/40 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
              {authNotice}
            </p>
          </div>
        )}

        <main>
          {detailItem ? (
            <ItemDetailView
              item={mergedItems.find((i) => i.id === detailItem.id) || detailItem}
              lang={lang}
              uploadedImages={uploadedImages}
              imageAltMap={imageAltMap}
              fruitSettings={fruitSettings}
              isAdmin={canManageStoreImages}
              onBack={() => setDetailItem(null)}
              onOrder={openOrderModal}
              onUploadImage={handleUploadImage}
              onDeleteImage={handleDeleteImage}
            />
          ) : (
            <>
              {activeView === 'home' && (
                <>
                  {/* Hero Banner */}
                  <section className="relative flex aspect-[4/5] w-full items-center overflow-hidden bg-transparent text-white md:aspect-[16/9]">
                    <div
                      className="pointer-events-none absolute inset-0 overflow-hidden"
                      aria-hidden="true"
                    >
                      {BUBBLES.map((b, idx) => (
                        <span
                          key={idx}
                          className="animate-abyss-rise absolute bottom-0 rounded-full bg-white/35"
                          style={{
                            left: b.left,
                            width: b.size,
                            height: b.size,
                            animationDelay: b.delay,
                            animationDuration: b.duration,
                          }}
                        />
                      ))}
                    </div>

                    <div className="relative mx-auto flex w-full max-w-6xl flex-col items-start gap-4 px-4 py-10 sm:gap-5 sm:px-6 sm:py-16">
                      <div className="animate-abyss-float inline-flex items-center gap-2.5">
                        <img
                          src="/abyss-anchor-icon.png"
                          alt="Abyss Store Emblem"
                          className="h-11 w-11 rounded-2xl bg-[#0A1F5C] object-contain ring-1 ring-white/25 sm:h-12 sm:w-12"
                        />
                        <span className="text-sm font-medium text-white/85">{t.brandSub}</span>
                      </div>
                      <h1 className="max-w-2xl text-balance text-3xl font-extrabold leading-tight tracking-tight sm:text-5xl lg:text-6xl">
                        {t.heroTitle}
                      </h1>
                      <p className="max-w-xl text-sm leading-relaxed text-white/85 sm:text-base">
                        {t.heroSubtitle}
                      </p>
                      <div className="flex flex-wrap items-center gap-3 pt-2">
                        <button
                          type="button"
                          onClick={() =>
                            document.getElementById('services')?.scrollIntoView({ behavior: 'smooth' })
                          }
                          className="inline-flex h-12 items-center justify-center rounded-xl bg-white px-7 text-sm font-bold whitespace-nowrap text-[#0A1F5C] transition-transform duration-150 hover:bg-slate-100 active:scale-[0.98]"
                        >
                          {t.orderNow}
                        </button>
                        <button
                          type="button"
                          onClick={openCategoryAll}
                          className="inline-flex h-12 items-center justify-center rounded-xl border border-white/30 px-6 text-sm font-semibold whitespace-nowrap text-white transition-colors hover:bg-white/10"
                        >
                          {t.browseSections}
                        </button>
                      </div>
                    </div>
                  </section>

                  {/* Our Services — directly below the Hero Banner */}
                  {serviceCategory.visible && (
                    <HomeServicesSection
                      lang={lang}
                      subtitle={lang === 'ar' ? serviceCategory.descAr : serviceCategory.descEn}
                      items={visibleItems}
                      uploadedImages={uploadedImages}
                      imageAltMap={imageAltMap}
                      fruitSettings={fruitSettings}
                      onSelect={openItemPage}
                      onOrder={openOrderModal}
                    />
                  )}

                  {/* Owner-only Missing Screenshots Shortcut */}
                  {canManageMedia && missingMediaCount > 0 && (
                    <div className="mx-auto max-w-6xl px-4 pb-4 sm:px-6">
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/25 bg-white/82 px-4 py-3 text-xs text-[#0A1533] backdrop-blur-md dark:border-white/15 dark:bg-white/[0.06] dark:text-white">
                        <div className="flex items-center gap-2">
                          <Images className="h-4 w-4 shrink-0 text-[#0A1F5C] dark:text-sky-300" />
                          <span>
                            {lang === 'ar'
                              ? `مكتبة الصور: ${missingMediaCount} مكان بانتظار رفع لقطات Blox Fruits.`
                              : `Image Library: ${missingMediaCount} slots awaiting your Blox Fruits screenshots.`}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setAdminInitialTab('media');
                            setActiveView('admin');
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                          }}
                          className="h-8 rounded-lg bg-[#0A1F5C] px-3.5 text-[11px] font-bold text-white dark:bg-white dark:text-[#0A1F5C]"
                        >
                          {lang === 'ar' ? 'رفع اللقطات' : 'Upload Screenshots'}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Before You Order */}
                  <section
                    id="before-you-order"
                    className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10"
                  >
                    <div className="flex items-start gap-3.5 rounded-2xl border border-sky-200/80 bg-white/82 p-5 text-[#0A1533] backdrop-blur-md sm:p-6 dark:border-sky-400/25 dark:bg-white/[0.06] dark:text-slate-100">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-100 text-[#0A1F5C] dark:bg-sky-400/15 dark:text-sky-300">
                        <AlertTriangle className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 flex-1 space-y-2.5">
                        <h2 className="text-lg font-bold tracking-tight text-[#0A1533] sm:text-xl dark:text-white">
                          {lang === 'ar' ? 'قبل أن تطلب' : 'Before You Order'}
                        </h2>
                        <ul className="space-y-1.5 text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                          {(lang === 'ar'
                            ? [
                                'لا تطلب الخدمة نفسها من أكثر من جهة في الوقت نفسه.',
                                'لا تدخل إلى حسابك أثناء تنفيذ الطلب.',
                                'مشاركة الحساب تخالف قواعد Roblox وقد تعرضه للحظر.',
                                'غيّر كلمة المرور بعد استلام الطلب.',
                              ]
                            : [
                                "Don't order the same service from more than one place at the same time.",
                                "Don't log in to your account while your order is in progress.",
                                'Sharing your account breaks Roblox rules and may get it banned.',
                                'Change your password after your order is delivered.',
                              ]
                          ).map((line, idx) => (
                            <li key={idx}>• {line}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </section>

                  {/* Order Steps */}
                  <section
                    id="how-to-order"
                    className="relative scroll-mt-20 overflow-hidden bg-transparent"
                  >
                    <div className="relative mx-auto max-w-6xl px-4 py-12 sm:px-6 sm:py-16">
                      <div className="mb-8 border-b border-[#0A1F5C]/12 pb-5 dark:border-white/10">
                        <h2 className="text-2xl font-bold tracking-tight text-[#0A1533] sm:text-3xl dark:text-white">
                          {t.stepsTitle}
                        </h2>
                        <p className="mt-1.5 text-sm text-slate-700 dark:text-slate-300">
                          {t.stepsSubtitle}
                        </p>
                      </div>

                      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                        {t.steps.map((step) => (
                          <div
                            key={step.num}
                            className="flex flex-col gap-2 rounded-2xl border border-[#0A1F5C]/12 bg-white/78 p-5 backdrop-blur-md dark:border-white/12 dark:bg-white/[0.06]"
                          >
                            <span className="text-2xl font-extrabold tabular-nums text-[#0A1F5C] dark:text-sky-300">
                              {step.num}.
                            </span>
                            <h3 className="text-base font-bold text-[#0A1533] dark:text-white">
                              {step.title}
                            </h3>
                            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                              {step.desc}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </section>

                  {/* Real Customer Reviews Only */}
                  <ReviewsSection
                    lang={lang}
                    reviews={reviews}
                    loading={reviewsLoading}
                    user={user}
                    userOrders={orders.map((o) => ({
                      id: o.id,
                      itemTitleAr: o.itemTitleAr,
                      itemTitleEn: o.itemTitleEn,
                    }))}
                    onSignIn={handleSignIn}
                    onReviewAdded={loadReviews}
                  />

                  {/* FAQ */}
                  <section
                    id="faq"
                    className="relative scroll-mt-20 overflow-hidden bg-transparent"
                  >
                    <div className="relative mx-auto max-w-4xl px-4 py-12 sm:px-6 sm:py-16">
                      <div className="mb-8 border-b border-[#0A1F5C]/12 pb-5 dark:border-white/10">
                        <h2 className="text-2xl font-bold tracking-tight text-[#0A1533] sm:text-3xl dark:text-white">
                          {t.faqTitle}
                        </h2>
                        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                          {t.faqSubtitle}
                        </p>
                      </div>

                      <div className="divide-y divide-slate-200/80 rounded-2xl border border-[#0A1F5C]/12 bg-white/82 text-[#0A1533] backdrop-blur-md dark:divide-white/10 dark:border-white/12 dark:bg-white/[0.06] dark:text-white">
                        {FAQ_ITEMS.map((faq) => {
                          const isOpen = openFaqId === faq.id;
                          return (
                            <div key={faq.id}>
                              <button
                                type="button"
                                aria-expanded={isOpen}
                                onClick={() => setOpenFaqId(isOpen ? null : faq.id)}
                                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-start text-sm font-bold text-[#0A1533] transition-colors hover:bg-slate-50 sm:text-base dark:text-white dark:hover:bg-white/[0.03]"
                              >
                                <span>{lang === 'ar' ? faq.qAr : faq.qEn}</span>
                                <ChevronDown
                                  className={`h-4 w-4 shrink-0 text-slate-500 transition-transform duration-200 ${
                                    isOpen ? 'rotate-180' : ''
                                  }`}
                                />
                              </button>
                              {isOpen && (
                                <div className="px-5 pb-5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                                  {lang === 'ar' ? faq.aAr : faq.aEn}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </section>
                </>
              )}

              {activeView === 'categories' && (
                <ServicesPage
                  lang={lang}
                  title={lang === 'ar' ? serviceCategory.titleAr : serviceCategory.titleEn}
                  subtitle={lang === 'ar' ? serviceCategory.descAr : serviceCategory.descEn}
                  items={visibleItems}
                  uploadedImages={uploadedImages}
                  imageAltMap={imageAltMap}
                  fruitSettings={fruitSettings}
                  onBackHome={() => setActiveView('home')}
                  onSelect={openItemPage}
                  onOrder={openOrderModal}
                />
              )}

              {activeView === 'orders' && (
                <OrdersView
                  lang={lang}
                  user={user}
                  isAdmin={canViewAllStoreOrders}
                  isOwner={isAdmin}
                  canViewCredentials={userPermissions.viewCredentials}
                  canChangeOrderStatus={userPermissions.changeOrderStatus}
                  canCancelOrder={userPermissions.cancelOrder}
                  canAssignExecutors={userPermissions.assignExecutors}
                  canChatCustomers={userPermissions.chatCustomers}
                  orders={orders}
                  storeOrders={storeOrders}
                  loading={ordersLoading}
                  executorPublicKeyJwk={executorPublicKeyJwk}
                  fruitSettings={fruitSettings}
                  uploadedImages={uploadedImages}
                  imageAltMap={imageAltMap}
                  onPublicKeyPublished={(pk) => setExecutorPublicKeyJwk(pk)}
                  onSignIn={handleSignIn}
                  onRefresh={async () => {
                    if (user) await loadAllRelevantOrders(user, userRole);
                  }}
                  onBrowse={goToServicesSection}
                  onOpenSupport={() => setSupportOpen(true)}
                />
              )}

              {activeView === 'admin' && user && hasDashboardAccess && (
                <AdminDashboard
                  lang={lang}
                  user={user}
                  role={userRole}
                  serviceCategory={serviceCategory}
                  items={mergedItems}
                  fruitSettings={fruitSettings}
                  uploadedImages={uploadedImages}
                  imageAltMap={imageAltMap}
                  orders={storeOrders}
                  usersDirectory={usersDirectory}
                  customRoles={customRoles}
                  roleAuditLogs={roleAuditLogs}
                  credentialAccessLogs={credentialAccessLogs}
                  reviewsCount={reviews.length}
                  avgRating={avgRating}
                  executorPublicKeyJwk={executorPublicKeyJwk}
                  initialTab={adminInitialTab}
                  onPublicKeyPublished={(pk) => setExecutorPublicKeyJwk(pk)}
                  onSaveCategory={handleSaveCategory}
                  onSaveItem={handleSaveItem}
                  onToggleItemVisibility={handleToggleItemVisibility}
                  hiddenItemIds={hiddenItemIds}
                  onSaveFruitSetting={handleSaveFruitSetting}
                  onUploadImage={handleUploadImage}
                  onUpdateImageAlt={handleUpdateImageAlt}
                  onDeleteImage={handleDeleteImage}
                  onSaveUserRole={handleSaveUserRole}
                  onSaveRoleDefinition={handleSaveRoleDefinition}
                  onDeleteRoleDefinition={handleDeleteRoleDefinition}
                  onRefreshAuditLogs={loadRoleAuditLogs}
                  onRefreshCredentialLogs={loadCredentialAccessLogs}
                  onRefreshOrders={async () => {
                    await loadAllRelevantOrders(user, userRole);
                  }}
                  supportEmail={supportEmail}
                  onSaveSupportEmail={handleSaveSupportEmail}
                />
              )}

              {activeView === 'account' && (
                <AccountView
                  lang={lang}
                  dark={dark}
                  user={user}
                  robloxUsername={robloxUsername}
                  onSaveRoblox={handleSaveRoblox}
                  onSignIn={handleSignIn}
                  onSignOut={handleSignOut}
                  onToggleLang={() => setLang((prev) => (prev === 'ar' ? 'en' : 'ar'))}
                  onToggleTheme={() => setDark((prev) => !prev)}
                />
              )}
            </>
          )}
        </main>

        {/* Footer */}
        <footer className="mt-8 border-t border-[#0A1F5C]/12 bg-transparent text-[#0A1533] dark:border-white/10 dark:text-slate-200">
          <div className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <img
                  src="/abyss-anchor-icon.png"
                  alt="Abyss Store"
                  className="h-9 w-9 rounded-xl bg-[#0A1F5C] object-contain"
                />
                <div>
                  <p className="text-base font-bold">{t.brand}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{t.brandSub}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-5 text-xs font-medium text-slate-600 dark:text-slate-300">
                <button
                  type="button"
                  onClick={goToServicesSection}
                  className="hover:text-[#0A1F5C] dark:hover:text-white"
                >
                  {t.footerLinks.services}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const raidsItem = visibleItems.find((i) => i.id === 'srv-raids');
                    if (raidsItem) openItemPage(raidsItem);
                    else openCategoryAll();
                  }}
                  className="hover:text-[#0A1F5C] dark:hover:text-white"
                >
                  {lang === 'ar' ? 'الرايدات' : 'Raids'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDetailItem(null);
                    setActiveView('home');
                    setTimeout(() => {
                      document.getElementById('how-to-order')?.scrollIntoView({ behavior: 'smooth' });
                    }, 60);
                  }}
                  className="hover:text-[#0A1F5C] dark:hover:text-white"
                >
                  {t.footerLinks.steps}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDetailItem(null);
                    setActiveView('home');
                    setTimeout(() => {
                      document.getElementById('faq')?.scrollIntoView({ behavior: 'smooth' });
                    }, 60);
                  }}
                  className="hover:text-[#0A1F5C] dark:hover:text-white"
                >
                  {t.footerLinks.faq}
                </button>
              </div>
            </div>

            <div className="space-y-4 border-t border-slate-200 pt-5 text-xs leading-relaxed text-slate-600 dark:border-white/10 dark:text-slate-400">
              <SupportEmailBlock email={supportEmail} lang={lang} variant="footer" />
              <p className="text-slate-500 dark:text-slate-500">{t.copyright}</p>
            </div>
          </div>
        </footer>

        {/* Floating Support Button */}
        <button
          type="button"
          onClick={() => setSupportOpen(true)}
          aria-label={t.supportTitle}
          className={`fixed bottom-[74px] z-30 inline-flex h-12 items-center gap-2 rounded-full bg-[#0A1F5C] px-4 text-xs font-bold text-white shadow-lg shadow-[#0A1F5C]/30 ring-1 ring-white/20 transition-transform duration-150 hover:scale-[1.03] active:scale-[0.97] md:bottom-6 dark:bg-white dark:text-[#0A1F5C] dark:shadow-black/50 ${
            lang === 'ar' ? 'left-4 sm:left-6' : 'right-4 sm:right-6'
          }`}
        >
          <MessageCircle className="h-5 w-5" />
          <span>{t.supportFab}</span>
        </button>

        {/* Mobile Bottom Navigation */}
        <BottomNav
          lang={lang}
          activeView={mobileNavView}
          onChange={(view) => {
            if (view === 'categories') {
              goToServicesSection();
              return;
            }
            setDetailItem(null);
            setActiveView(view);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />

        <SearchOverlay
          open={searchOpen}
          lang={lang}
          items={visibleItems}
          onClose={() => setSearchOpen(false)}
          onSelect={openItemPage}
        />
        <OrderModal
          item={orderModalItem}
          initialNote={orderModalNote}
          initialRaceOption={orderModalRaceOption}
          allServices={visibleItems}
          lang={lang}
          user={user}
          defaultRobloxUsername={robloxUsername}
          executorPublicKeyJwk={executorPublicKeyJwk}
          fruitSettings={fruitSettings}
          uploadedImages={uploadedImages}
          imageAltMap={imageAltMap}
          onClose={() => {
            setOrderModalItem(null);
            setOrderModalNote('');
            setOrderModalRaceOption(null);
          }}
          onSignIn={handleSignIn}
          onOrderCreated={() => {
            if (user) loadAllRelevantOrders(user, userRole);
          }}
          onViewOrders={() => {
            setOrderModalItem(null);
            setOrderModalNote('');
            setOrderModalRaceOption(null);
            setDetailItem(null);
            setActiveView('orders');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
        />
        <SupportDrawer
          open={supportOpen}
          lang={lang}
          user={user}
          supportEmail={supportEmail}
          onClose={() => setSupportOpen(false)}
          onSignIn={handleSignIn}
        />
        <AuthModal
          open={authModalOpen}
          lang={lang}
          initialMode={authModalMode}
          actionCode={authActionCode}
          onClose={() => {
            setAuthModalOpen(false);
            setAuthActionCode(null);
            setAuthModalMode('login');
          }}
          onGoogleSignIn={handleGoogleSignIn}
          onAuthSuccess={() => setAuthNotice('')}
        />
      </div>
    </ErrorBoundary>
  );
}
