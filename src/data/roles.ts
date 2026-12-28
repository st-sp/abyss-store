export type BuiltInRoleId = 'owner' | 'admin' | 'manager' | 'executor' | 'customer';
export type UserRole = BuiltInRoleId | (string & {});

/**
 * Exact 11 granular role permissions enforced in both server.ts and firestore.rules.
 * NOTE: Role creation, deletion, and assignment are strictly Owner-only and never grantable.
 * `viewCredentials` is ALWAYS false by default and only applies to assigned orders for non-owners.
 */
export type PermissionKey =
  | 'viewOrders'
  | 'assignExecutors'
  | 'changeOrderStatus'
  | 'cancelOrder'
  | 'chatCustomers'
  | 'viewCredentials'
  | 'manageServices'
  | 'manageFruits'
  | 'manageUsers'
  | 'viewAnalytics'
  | 'accessDashboard';

export interface RolePermissions {
  viewOrders: boolean;
  assignExecutors: boolean;
  changeOrderStatus: boolean;
  cancelOrder: boolean;
  chatCustomers: boolean;
  viewCredentials: boolean;
  manageServices: boolean;
  manageFruits: boolean;
  manageUsers: boolean;
  viewAnalytics: boolean;
  accessDashboard: boolean;
}

export interface RoleDefinition {
  id: string;
  nameAr: string;
  nameEn: string;
  description: string;
  isBuiltIn: boolean;
  permissions: RolePermissions;
  createdBy?: string;
  updatedBy?: string;
  updatedAt?: { seconds: number } | null;
}

export interface RoleAuditLog {
  id: string;
  targetUid: string;
  targetName: string;
  targetEmail: string;
  previousRole: string;
  newRole: string;
  reason: string;
  changedByUid: string;
  changedByName: string;
  changedByEmail: string;
  createdAt?: { seconds: number } | null;
}

export interface CredentialAccessLog {
  id: string;
  orderId: string;
  robloxUsername: string;
  viewerUid: string;
  viewerName: string;
  viewerEmail: string;
  viewerRole: string;
  createdAt?: { seconds: number } | null;
}

export const RESERVED_ROLE_IDS = new Set([
  'owner',
  'admin',
  'manager',
  'executor',
  'customer',
  'root',
  'system',
]);

export const ASSIGNABLE_BUILT_IN_ROLES = ['customer', 'executor', 'manager'] as const;

export const EMPTY_PERMISSIONS: RolePermissions = {
  viewOrders: false,
  assignExecutors: false,
  changeOrderStatus: false,
  cancelOrder: false,
  chatCustomers: false,
  viewCredentials: false, // Closed by default
  manageServices: false,
  manageFruits: false,
  manageUsers: false,
  viewAnalytics: false,
  accessDashboard: false,
};

export const FULL_PERMISSIONS: RolePermissions = {
  viewOrders: true,
  assignExecutors: true,
  changeOrderStatus: true,
  cancelOrder: true,
  chatCustomers: true,
  viewCredentials: true,
  manageServices: true,
  manageFruits: true,
  manageUsers: true,
  viewAnalytics: true,
  accessDashboard: true,
};

export const PERMISSION_KEYS: readonly PermissionKey[] = [
  'viewOrders',
  'assignExecutors',
  'changeOrderStatus',
  'cancelOrder',
  'chatCustomers',
  'viewCredentials',
  'manageServices',
  'manageFruits',
  'manageUsers',
  'viewAnalytics',
  'accessDashboard',
];

export const PERMISSION_META: Record<
  PermissionKey,
  { labelAr: string; labelEn: string; descAr: string; descEn: string }
> = {
  viewOrders: {
    labelAr: 'عرض الطلبات',
    labelEn: 'View Orders',
    descAr: 'الاطلاع على قائمة طلبات المتجر.',
    descEn: 'View store orders list.',
  },
  assignExecutors: {
    labelAr: 'تعيين المنفذين',
    labelEn: 'Assign Executors',
    descAr: 'توزيع الطلبات وتعيين المنفذ المسؤول.',
    descEn: 'Assign executors to customer orders.',
  },
  changeOrderStatus: {
    labelAr: 'تغيير حالة الطلب',
    labelEn: 'Change Order Status',
    descAr: 'قبول أو رفض الطلب، تقديم عرض مقابل، وبدء أو إتمام التنفيذ.',
    descEn: 'Accept/reject orders, send counter-offers, mark in-progress or completed.',
  },
  cancelOrder: {
    labelAr: 'إلغاء الطلب',
    labelEn: 'Cancel Order',
    descAr: 'إلغاء الطلبات مع حذف بيانات الحساب تلقائياً.',
    descEn: 'Cancel orders and automatically purge stored credentials.',
  },
  chatCustomers: {
    labelAr: 'محادثة الزبائن',
    labelEn: 'Chat with Customers',
    descAr: 'الرد في محادثات الطلبات ورسائل الدعم.',
    descEn: 'Reply in order chats and support inquiries.',
  },
  viewCredentials: {
    labelAr: 'عرض بيانات الحساب',
    labelEn: 'View Account Credentials',
    descAr: 'مغلقة افتراضياً. تسمح بإظهار بيانات الطلبات المعيّنة للمنفذ فقط مع تسجيل كل اطلاع.',
    descEn: 'Off by default. Allows revealing assigned orders only with full audit logging.',
  },
  manageServices: {
    labelAr: 'إدارة الخدمات',
    labelEn: 'Manage Services',
    descAr: 'إضافة وتعديل وإخفاء الخدمات وتحديد الفواكه المقبولة.',
    descEn: 'Add, edit, hide services and configure accepted fruits.',
  },
  manageFruits: {
    labelAr: 'إدارة الفواكه وصورها',
    labelEn: 'Manage Fruits & Images',
    descAr: 'تفعيل/تعطيل قابلية التبادل وإدارة مكتبة الصور والشعارات.',
    descEn: 'Toggle fruit tradability and manage the image library.',
  },
  manageUsers: {
    labelAr: 'إدارة المستخدمين',
    labelEn: 'Manage Users (Read-Only)',
    descAr: 'عرض قائمة المستخدمين فقط — توزيع الرتب للمالك وحده.',
    descEn: 'View users directory only — assigning roles is strictly Owner-only.',
  },
  viewAnalytics: {
    labelAr: 'عرض الإحصائيات',
    labelEn: 'View Analytics',
    descAr: 'الاطلاع على ملخص الطلبات والتقييمات.',
    descEn: 'Access store order & review statistics.',
  },
  accessDashboard: {
    labelAr: 'دخول لوحة التحكم',
    labelEn: 'Access Dashboard',
    descAr: 'السماح بفتح لوحة التحكم حسب الصلاحيات الممنوحة.',
    descEn: 'Allow opening the dashboard according to granted permissions.',
  },
};

export const BUILT_IN_ROLE_DEFINITIONS: readonly RoleDefinition[] = [
  {
    id: 'owner',
    nameAr: 'المالك',
    nameEn: 'Owner',
    description: 'كل الصلاحيات تشمل توزيع الرتب وسجلات التدقيق ولا يمكن حذفه.',
    isBuiltIn: true,
    permissions: { ...FULL_PERMISSIONS },
  },
  {
    id: 'manager',
    nameAr: 'مدير المتجر',
    nameEn: 'Manager',
    description: 'دخول لوحة التحكم وإدارة الطلبات والخدمات والفواكه وصورها والإحصائيات.',
    isBuiltIn: true,
    permissions: {
      viewOrders: true,
      assignExecutors: false,
      changeOrderStatus: true,
      cancelOrder: false,
      chatCustomers: true,
      viewCredentials: false, // Closed by default
      manageServices: true,
      manageFruits: true,
      manageUsers: false,
      viewAnalytics: true,
      accessDashboard: true,
    },
  },
  {
    id: 'executor',
    nameAr: 'منفّذ',
    nameEn: 'Executor',
    description: 'متابعة الطلبات المعيّنة له فقط ومحادثة أصحابها (كشف البيانات مغلق افتراضياً).',
    isBuiltIn: true,
    permissions: {
      viewOrders: false,
      assignExecutors: false,
      changeOrderStatus: false,
      cancelOrder: false,
      chatCustomers: true,
      viewCredentials: false, // Closed by default; owner must explicitly grant via custom role if needed
      manageServices: false,
      manageFruits: false,
      manageUsers: false,
      viewAnalytics: false,
      accessDashboard: true,
    },
  },
  {
    id: 'customer',
    nameAr: 'عميل',
    nameEn: 'Customer',
    description: 'تصفح الخدمات وتقديم الطلبات ومتابعتها.',
    isBuiltIn: true,
    permissions: { ...EMPTY_PERMISSIONS },
  },
];

export function isOwnerRole(roleId: string): boolean {
  return roleId === 'owner' || roleId === 'admin';
}

export function slugifyRoleId(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9_]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .replace(/_+/g, '_')
    .slice(0, 32);
}

export function isValidCustomRoleId(roleId: string): boolean {
  return /^[a-z][a-z0-9_]{1,31}$/.test(roleId) && !RESERVED_ROLE_IDS.has(roleId);
}

export function getRoleDefinition(
  roleId: string,
  customRoles: RoleDefinition[]
): RoleDefinition | undefined {
  const normalized = roleId === 'admin' ? 'owner' : roleId;
  const builtIn = BUILT_IN_ROLE_DEFINITIONS.find((r) => r.id === normalized);
  if (builtIn) return builtIn;
  return customRoles.find((r) => r.id === roleId);
}

export function getRoleDisplayName(
  roleId: string,
  lang: 'ar' | 'en',
  customRoles: RoleDefinition[]
): string {
  const def = getRoleDefinition(roleId, customRoles);
  if (def) return lang === 'ar' ? def.nameAr : def.nameEn;
  return roleId;
}

export function resolveRolePermissions(
  roleId: string,
  customRoles: RoleDefinition[]
): RolePermissions {
  if (isOwnerRole(roleId)) return { ...FULL_PERMISSIONS };
  const def = getRoleDefinition(roleId, customRoles);
  if (!def) return { ...EMPTY_PERMISSIONS };
  // Legacy safety: default missing booleans to false
  return {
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
}

export function hasAnyDashboardAccess(
  roleId: string,
  customRoles: RoleDefinition[]
): boolean {
  if (isOwnerRole(roleId)) return true;
  const perms = resolveRolePermissions(roleId, customRoles);
  return perms.accessDashboard;
}

export function canEditCatalogByRole(
  roleId: string,
  customRoles: RoleDefinition[]
): boolean {
  if (isOwnerRole(roleId)) return true;
  const perms = resolveRolePermissions(roleId, customRoles);
  return perms.manageServices || perms.manageFruits;
}
