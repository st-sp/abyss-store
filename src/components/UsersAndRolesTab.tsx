import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  History,
  Lock,
  Pencil,
  Plus,
  Search,
  Shield,
  ShieldCheck,
  Trash2,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import {
  ASSIGNABLE_BUILT_IN_ROLES,
  BUILT_IN_ROLE_DEFINITIONS,
  EMPTY_PERMISSIONS,
  PERMISSION_KEYS,
  PERMISSION_META,
  getRoleDisplayName,
  isOwnerRole,
  isValidCustomRoleId,
  resolveRolePermissions,
  slugifyRoleId,
  type CredentialAccessLog,
  type PermissionKey,
  type RoleAuditLog,
  type RoleDefinition,
  type RolePermissions,
} from '../data/roles';
import type { Lang } from '../data/translations';
import { ADMIN_EMAIL } from '../lib/firebase';
import type { DirectoryUser } from './AdminDashboard';

interface UsersAndRolesTabProps {
  lang: Lang;
  currentUid: string;
  isOwner?: boolean;
  usersDirectory: DirectoryUser[];
  customRoles: RoleDefinition[];
  auditLogs: RoleAuditLog[];
  credentialAccessLogs?: CredentialAccessLog[];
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
  onToast: (msg: string) => void;
}

type SubTab = 'users' | 'roles' | 'audit' | 'credLogs';

function roleBadgeStyle(roleId: string): string {
  if (isOwnerRole(roleId)) {
    return 'bg-[#0A1F5C] text-white dark:bg-sky-400 dark:text-[#061233]';
  }
  if (roleId === 'manager') {
    return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300';
  }
  if (roleId === 'executor') {
    return 'bg-sky-100 text-sky-800 dark:bg-sky-950/50 dark:text-sky-300';
  }
  if (roleId === 'customer') {
    return 'bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-300';
  }
  return 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/50 dark:text-indigo-300';
}

function formatAuditTime(
  ts: { seconds: number } | null | undefined,
  lang: Lang
): string {
  if (!ts?.seconds) return lang === 'ar' ? 'الآن' : 'Just now';
  try {
    return new Intl.DateTimeFormat(lang === 'ar' ? 'ar-EG' : 'en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(ts.seconds * 1000));
  } catch {
    return new Date(ts.seconds * 1000).toLocaleString();
  }
}

export function UsersAndRolesTab({
  lang,
  currentUid,
  isOwner = true,
  usersDirectory,
  customRoles,
  auditLogs,
  credentialAccessLogs = [],
  onSaveUserRole,
  onSaveRoleDefinition,
  onDeleteRoleDefinition,
  onRefreshAuditLogs,
  onRefreshCredentialLogs,
  onToast,
}: UsersAndRolesTabProps) {
  const [subTab, setSubTab] = useState<SubTab>('users');
  const [search, setSearch] = useState('');
  const [busy, setBusy] = useState(false);

  // Change-role confirmation modal
  const [roleModalUser, setRoleModalUser] = useState<DirectoryUser | null>(null);
  const [selectedNextRole, setSelectedNextRole] = useState<string>('customer');
  const [roleReason, setRoleReason] = useState('');
  const [confirmStep, setConfirmStep] = useState(false);
  const [roleError, setRoleError] = useState('');

  // Create / edit custom role modal
  const [roleEditorOpen, setRoleEditorOpen] = useState(false);
  const [editingRoleId, setEditingRoleId] = useState<string | null>(null);
  const [draftId, setDraftId] = useState('');
  const [draftNameAr, setDraftNameAr] = useState('');
  const [draftNameEn, setDraftNameEn] = useState('');
  const [draftDesc, setDraftDesc] = useState('');
  const [draftPerms, setDraftPerms] = useState<RolePermissions>({ ...EMPTY_PERMISSIONS });
  const [editorError, setEditorError] = useState('');

  // Delete custom role confirmation
  const [deleteTarget, setDeleteTarget] = useState<RoleDefinition | null>(null);

  const assignableRoles = useMemo(() => {
    const builtIns = ASSIGNABLE_BUILT_IN_ROLES.map((id) => ({
      id,
      nameAr: getRoleDisplayName(id, 'ar', customRoles),
      nameEn: getRoleDisplayName(id, 'en', customRoles),
      isBuiltIn: true,
    }));
    const customs = customRoles.map((r) => ({
      id: r.id,
      nameAr: r.nameAr,
      nameEn: r.nameEn,
      isBuiltIn: false,
    }));
    return [...builtIns, ...customs];
  }, [customRoles]);

  const roleUsageCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    usersDirectory.forEach((u) => {
      const key = u.role === 'admin' ? 'owner' : u.role;
      counts[key] = (counts[key] || 0) + 1;
    });
    return counts;
  }, [usersDirectory]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return usersDirectory;
    return usersDirectory.filter(
      (u) =>
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.robloxUsername.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q)
    );
  }, [usersDirectory, search]);

  const openChangeRoleModal = (u: DirectoryUser) => {
    setRoleModalUser(u);
    setSelectedNextRole(u.role === 'admin' ? 'owner' : u.role);
    setRoleReason('');
    setConfirmStep(false);
    setRoleError('');
  };

  const handleConfirmRoleChange = async () => {
    if (!roleModalUser) return;
    if (roleModalUser.uid === currentUid) {
      setRoleError(
        lang === 'ar'
          ? 'لا يمكنك تغيير رتبتك بنفسك.'
          : 'You cannot change your own role.'
      );
      return;
    }
    if (isOwnerRole(roleModalUser.role) || roleModalUser.email === ADMIN_EMAIL) {
      setRoleError(
        lang === 'ar'
          ? 'لا يمكن تعديل رتبة المالك أو إنزالها.'
          : 'The owner role is protected and cannot be modified.'
      );
      return;
    }
    if (selectedNextRole === roleModalUser.role) {
      setRoleError(
        lang === 'ar'
          ? 'اختر رتبة مختلفة عن الرتبة الحالية.'
          : 'Choose a different role from the current one.'
      );
      return;
    }

    setBusy(true);
    setRoleError('');
    try {
      await onSaveUserRole(roleModalUser, selectedNextRole, roleReason.trim());
      setRoleModalUser(null);
      setConfirmStep(false);
      onToast(
        lang === 'ar'
          ? 'تم تغيير الرتبة وتسجيل العملية في السجل.'
          : 'Role updated and recorded in the audit log.'
      );
    } catch {
      setRoleError(
        lang === 'ar'
          ? 'تم رفض التعديل من قواعد الحماية في قاعدة البيانات.'
          : 'Database security rules rejected this role change.'
      );
    } finally {
      setBusy(false);
    }
  };

  const openCreateRole = () => {
    setEditingRoleId(null);
    setDraftId('');
    setDraftNameAr('');
    setDraftNameEn('');
    setDraftDesc('');
    setDraftPerms({ ...EMPTY_PERMISSIONS });
    setEditorError('');
    setRoleEditorOpen(true);
  };

  const openEditRole = (def: RoleDefinition) => {
    setEditingRoleId(def.id);
    setDraftId(def.id);
    setDraftNameAr(def.nameAr);
    setDraftNameEn(def.nameEn);
    setDraftDesc(def.description);
    setDraftPerms({ ...EMPTY_PERMISSIONS, ...def.permissions });
    setEditorError('');
    setRoleEditorOpen(true);
  };

  const handleSaveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = editingRoleId || slugifyRoleId(draftId || draftNameEn);
    if (!isValidCustomRoleId(id)) {
      setEditorError(
        lang === 'ar'
          ? 'معرّف الرتبة يجب أن يبدأ بحرف إنجليزي (2–32 حرفاً: a-z, 0-9, _) وغير محجوز.'
          : 'Role ID must start with a letter (2–32 chars: a-z, 0-9, _) and not be reserved.'
      );
      return;
    }
    if (!editingRoleId && customRoles.some((r) => r.id === id)) {
      setEditorError(
        lang === 'ar'
          ? 'يوجد رتبة أخرى بنفس المعرّف.'
          : 'A custom role with this ID already exists.'
      );
      return;
    }
    if (!draftNameAr.trim() || !draftNameEn.trim()) {
      setEditorError(
        lang === 'ar'
          ? 'أدخل اسم الرتبة بالعربية والإنجليزية.'
          : 'Enter both Arabic and English role names.'
      );
      return;
    }

    setBusy(true);
    setEditorError('');
    try {
      await onSaveRoleDefinition({
        id,
        nameAr: draftNameAr.trim().slice(0, 50),
        nameEn: draftNameEn.trim().slice(0, 50),
        description: draftDesc.trim().slice(0, 160),
        permissions: draftPerms,
        isNew: !editingRoleId,
      });
      setRoleEditorOpen(false);
      onToast(
        editingRoleId
          ? lang === 'ar'
            ? 'تم تحديث صلاحيات الرتبة.'
            : 'Role permissions updated.'
          : lang === 'ar'
            ? 'تم إنشاء الرتبة الجديدة.'
            : 'Custom role created.'
      );
    } catch {
      setEditorError(
        lang === 'ar'
          ? 'تعذّر حفظ الرتبة. تحقق من الصلاحيات.'
          : 'Could not save role definition.'
      );
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDeleteRole = async () => {
    if (!deleteTarget) return;
    setBusy(true);
    try {
      await onDeleteRoleDefinition(deleteTarget.id);
      setDeleteTarget(null);
      onToast(lang === 'ar' ? 'تم حذف الرتبة.' : 'Custom role deleted.');
    } finally {
      setBusy(false);
    }
  };

  const selectedPermsPreview = roleModalUser
    ? resolveRolePermissions(selectedNextRole, customRoles)
    : EMPTY_PERMISSIONS;

  return (
    <div className="space-y-5">
      {/* Sub-navigation matching dashboard style */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              {
                id: 'users' as const,
                icon: Users,
                show: true,
                label:
                  lang === 'ar'
                    ? `المستخدمون (${usersDirectory.length})`
                    : `Users (${usersDirectory.length})`,
              },
              {
                id: 'roles' as const,
                icon: ShieldCheck,
                show: isOwner,
                label:
                  lang === 'ar'
                    ? `الرتب والصلاحيات (${BUILT_IN_ROLE_DEFINITIONS.length + customRoles.length})`
                    : `Roles & Permissions (${BUILT_IN_ROLE_DEFINITIONS.length + customRoles.length})`,
              },
              {
                id: 'audit' as const,
                icon: History,
                show: isOwner,
                label:
                  lang === 'ar'
                    ? `سجل الرتب (${auditLogs.length})`
                    : `Role Log (${auditLogs.length})`,
              },
              {
                id: 'credLogs' as const,
                icon: Lock,
                show: isOwner,
                label:
                  lang === 'ar'
                    ? `سجل كشف البيانات (${credentialAccessLogs.length})`
                    : `Credential Log (${credentialAccessLogs.length})`,
              },
            ] as const
          )
            .filter((item) => item.show)
            .map((item) => {
              const Icon = item.icon;
              const active = subTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSubTab(item.id);
                    if (item.id === 'audit') onRefreshAuditLogs();
                    if (item.id === 'credLogs') onRefreshCredentialLogs?.();
                  }}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-bold whitespace-nowrap transition-colors ${
                    active
                      ? 'bg-[#0A1F5C] text-white dark:bg-white dark:text-[#0A1F5C]'
                      : 'border border-[#0A1F5C]/15 bg-white text-slate-700 hover:bg-[#EEF3FB] dark:border-white/15 dark:bg-[#081024] dark:text-slate-200'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{item.label}</span>
                </button>
              );
            })}
        </div>

        {isOwner && subTab === 'roles' && (
          <button
            type="button"
            onClick={openCreateRole}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#0A1F5C] px-4 text-xs font-bold text-white dark:bg-white dark:text-[#0A1F5C]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>{lang === 'ar' ? 'إنشاء رتبة جديدة' : 'New Role'}</span>
          </button>
        )}
      </div>

      {/* Security reminder strip */}
      <div className="flex items-start gap-2.5 rounded-2xl border border-[#0A1F5C]/12 bg-[#F5F8FD] px-4 py-3 text-xs text-slate-600 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-300">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#0A1F5C] dark:text-sky-300" />
        <p>
          {lang === 'ar'
            ? 'محمي على مستوى قاعدة البيانات (Firestore Rules): المالك وحده يمنح الرتب ويسحبها وينشئ رتباً مخصصة. لا يمكن لأي مستخدم تغيير رتبته بنفسه، ولا يمكن حذف المالك أو إنزال رتبته، وكل تعديل يُسجَّل تلقائياً في سجل لا يقبل التعديل أو الحذف.'
            : 'Enforced in Firestore Security Rules: only the Owner can assign/revoke roles or manage custom roles. Self-role edits and owner demotion/deletion are blocked at the database layer, and every change requires an immutable audit log entry.'}
        </p>
      </div>

      {/* SUB-TAB 1: USERS */}
      {subTab === 'users' && (
        <div className="space-y-4">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400 ltr:left-3 rtl:right-3" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                lang === 'ar'
                  ? 'ابحث بالاسم أو البريد الإلكتروني أو اسم Roblox...'
                  : 'Search by name, email, Roblox username, or UID...'
              }
              className="h-10 w-full rounded-xl border border-slate-200 bg-white text-xs outline-none focus:border-[#0A1F5C] ltr:pr-3 ltr:pl-9 rtl:pr-9 rtl:pl-3 dark:border-white/15 dark:bg-[#081024]"
            />
          </div>

          <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-[#0A1F5C]/12 bg-white dark:divide-white/10 dark:border-white/10 dark:bg-[#081024]">
            {filteredUsers.length === 0 ? (
              <p className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
                {lang === 'ar' ? 'لا يوجد مستخدمون مطابقون للبحث.' : 'No matching users found.'}
              </p>
            ) : (
              filteredUsers.map((u) => {
                const isProtectedOwner =
                  isOwnerRole(u.role) || u.email === ADMIN_EMAIL;
                const isSelf = u.uid === currentUid;
                const roleName = getRoleDisplayName(u.role, lang, customRoles);
                return (
                  <div
                    key={u.uid}
                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-bold text-[#0A1533] dark:text-white">
                          {u.displayName}
                        </p>
                        {isSelf && (
                          <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-white/10 dark:text-slate-300">
                            {lang === 'ar' ? 'أنت' : 'You'}
                          </span>
                        )}
                      </div>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400" dir="ltr">
                        {u.email}
                        {u.robloxUsername ? ` · Roblox: ${u.robloxUsername}` : ''}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-bold ${roleBadgeStyle(
                          u.role
                        )}`}
                      >
                        <Shield className="h-3 w-3" />
                        <span>{roleName}</span>
                      </span>

                      {!isOwner || isProtectedOwner || isSelf ? (
                        <span className="inline-flex h-9 items-center gap-1 rounded-lg border border-slate-200 px-3 text-[11px] font-semibold text-slate-500 dark:border-white/10 dark:text-slate-400">
                          <Lock className="h-3 w-3" />
                          <span>
                            {!isOwner
                              ? lang === 'ar'
                                ? 'للمالك فقط'
                                : 'Owner only'
                              : isProtectedOwner
                                ? lang === 'ar'
                                  ? 'محمي'
                                  : 'Protected'
                                : lang === 'ar'
                                  ? 'لا يمكن تعديل رتبتك'
                                  : 'Locked'}
                          </span>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openChangeRoleModal(u)}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#0A1F5C]/25 bg-[#F5F8FD] px-3 text-xs font-bold text-[#0A1F5C] transition-colors hover:bg-[#0A1F5C] hover:text-white dark:border-white/20 dark:bg-white/10 dark:text-white dark:hover:bg-white dark:hover:text-[#0A1F5C]"
                        >
                          <UserCog className="h-3.5 w-3.5" />
                          <span>{lang === 'ar' ? 'تغيير الرتبة' : 'Change Role'}</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* SUB-TAB 2: ROLES & PERMISSIONS */}
      {subTab === 'roles' && (
        <div className="grid gap-4 md:grid-cols-2">
          {[...BUILT_IN_ROLE_DEFINITIONS, ...customRoles].map((def) => {
            const count = roleUsageCounts[def.id] || 0;
            const enabledPerms = PERMISSION_KEYS.filter((k) => def.permissions[k]);
            return (
              <div
                key={def.id}
                className="flex flex-col gap-3 rounded-2xl border border-[#0A1F5C]/12 bg-white p-5 dark:border-white/10 dark:bg-[#081024]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-lg px-2.5 py-0.5 text-xs font-bold ${roleBadgeStyle(
                          def.id
                        )}`}
                      >
                        {lang === 'ar' ? def.nameAr : def.nameEn}
                      </span>
                      <span className="font-mono text-[10px] text-slate-400" dir="ltr">
                        {def.id}
                      </span>
                      {def.isBuiltIn && (
                        <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                          {lang === 'ar' ? '· أساسية' : '· Built-in'}
                        </span>
                      )}
                    </div>
                    {def.description && (
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                        {def.description}
                      </p>
                    )}
                  </div>
                  <span className="shrink-0 text-xs font-bold tabular-nums text-slate-500 dark:text-slate-400">
                    {lang === 'ar' ? `${count} مستخدم` : `${count} users`}
                  </span>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {def.id === 'owner' ? (
                    <span className="rounded-md bg-[#0A1F5C]/10 px-2 py-1 text-[11px] font-semibold text-[#0A1F5C] dark:bg-sky-400/15 dark:text-sky-200">
                      {lang === 'ar'
                        ? 'كل الصلاحيات + إدارة الرتب والمستخدمين'
                        : 'All permissions + Users & Roles management'}
                    </span>
                  ) : enabledPerms.length === 0 ? (
                    <span className="text-[11px] text-slate-400">
                      {def.id === 'executor'
                        ? lang === 'ar'
                          ? 'الطلبات المعيّنة ومحادثة أصحابها (كشف البيانات مغلق افتراضياً)'
                          : 'Assigned orders & chat (credentials off by default)'
                        : lang === 'ar'
                          ? 'بدون صلاحيات إدارية'
                          : 'No admin permissions'}
                    </span>
                  ) : (
                    enabledPerms.map((k) => (
                      <span
                        key={k}
                        className="rounded-md border border-slate-200 bg-[#F8FAFE] px-2 py-0.5 text-[11px] font-medium text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-slate-200"
                      >
                        {lang === 'ar' ? PERMISSION_META[k].labelAr : PERMISSION_META[k].labelEn}
                      </span>
                    ))
                  )}
                </div>

                {!def.isBuiltIn && (
                  <div className="mt-auto flex items-center gap-2 border-t border-slate-100 pt-3 dark:border-white/10">
                    <button
                      type="button"
                      onClick={() => openEditRole(def)}
                      className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg border border-[#0A1F5C]/25 text-xs font-semibold text-[#0A1F5C] hover:bg-[#EEF3FB] dark:border-white/20 dark:text-sky-200 dark:hover:bg-white/10"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>{lang === 'ar' ? 'تعديل الصلاحيات' : 'Edit Permissions'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={count > 0}
                      title={
                        count > 0
                          ? lang === 'ar'
                            ? 'لا يمكن حذف رتبة ما زالت ممنوحة لمستخدمين.'
                            : 'Cannot delete a role currently assigned to users.'
                          : undefined
                      }
                      onClick={() => setDeleteTarget(def)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-35 dark:border-red-500/30 dark:hover:bg-red-950/30"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* SUB-TAB 3: IMMUTABLE AUDIT LOG */}
      {subTab === 'audit' && (
        <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-[#0A1F5C]/12 bg-white dark:divide-white/10 dark:border-white/10 dark:bg-[#081024]">
          {auditLogs.length === 0 ? (
            <p className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              {lang === 'ar'
                ? 'لا توجد تغييرات رتب مسجلة بعد.'
                : 'No role changes have been logged yet.'}
            </p>
          ) : (
            auditLogs.map((log) => (
              <div key={log.id} className="space-y-1.5 p-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-[#0A1533] dark:text-white">
                      {log.targetName}
                    </span>
                    <span className="text-slate-400" dir="ltr">
                      ({log.targetEmail})
                    </span>
                  </div>
                  <span className="tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                    {formatAuditTime(log.createdAt, lang)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${roleBadgeStyle(
                      log.previousRole
                    )}`}
                  >
                    {getRoleDisplayName(log.previousRole, lang, customRoles)}
                  </span>
                  <span className="text-slate-400">{lang === 'ar' ? '←' : '→'}</span>
                  <span
                    className={`rounded-md px-2 py-0.5 text-[11px] font-bold ${roleBadgeStyle(
                      log.newRole
                    )}`}
                  >
                    {getRoleDisplayName(log.newRole, lang, customRoles)}
                  </span>
                  <span className="text-slate-500 dark:text-slate-400">
                    · {lang === 'ar' ? 'بواسطة:' : 'By:'} {log.changedByName}
                    {log.changedByEmail ? ` (${log.changedByEmail})` : ''}
                  </span>
                </div>

                {log.reason && (
                  <p className="text-[11px] text-slate-600 dark:text-slate-300">
                    {lang === 'ar' ? 'السبب:' : 'Reason:'} {log.reason}
                  </p>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* SUB-TAB 4: CREDENTIAL ACCESS AUDIT LOG (Owner-only) */}
      {isOwner && subTab === 'credLogs' && (
        <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-[#0A1F5C]/12 bg-white dark:divide-white/10 dark:border-white/10 dark:bg-[#081024]">
          {credentialAccessLogs.length === 0 ? (
            <p className="p-8 text-center text-xs text-slate-500 dark:text-slate-400">
              {lang === 'ar'
                ? 'لا توجد عمليات كشف لبيانات الحساب مسجّلة بعد.'
                : 'No credential reveals have been logged yet.'}
            </p>
          ) : (
            credentialAccessLogs.map((log) => (
              <div key={log.id} className="space-y-1 p-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <Lock className="h-3.5 w-3.5 text-amber-600 dark:text-amber-300" />
                    <span className="font-bold text-[#0A1533] dark:text-white">
                      {log.viewerName}
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${roleBadgeStyle(
                        log.viewerRole
                      )}`}
                    >
                      {getRoleDisplayName(log.viewerRole, lang, customRoles)}
                    </span>
                  </div>
                  <span className="tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                    {formatAuditTime(log.createdAt, lang)}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-300" dir="ltr">
                  Order #{log.orderId.slice(0, 6).toUpperCase()} · Roblox: {log.robloxUsername} ·{' '}
                  {log.viewerEmail}
                </p>
              </div>
            ))
          )}
        </div>
      )}

      {/* MODAL: Change Role with Mandatory Confirmation */}
      {roleModalUser && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => !busy && setRoleModalUser(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md overflow-hidden rounded-t-3xl border border-[#0A1F5C]/15 bg-white text-[#0A1533] sm:rounded-3xl dark:border-white/15 dark:bg-[#081024] dark:text-white"
          >
            <div className="flex items-center justify-between border-b border-slate-100 p-5 dark:border-white/10">
              <div>
                <h3 className="text-base font-bold">
                  {confirmStep
                    ? lang === 'ar'
                      ? 'تأكيد تغيير الرتبة'
                      : 'Confirm Role Change'
                    : lang === 'ar'
                      ? 'تغيير رتبة المستخدم'
                      : 'Change User Role'}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {roleModalUser.displayName} · <span dir="ltr">{roleModalUser.email}</span>
                </p>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => setRoleModalUser(null)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 p-5">
              {!confirmStep ? (
                <>
                  <div className="flex items-center justify-between rounded-xl bg-[#F5F8FD] px-3.5 py-2.5 text-xs dark:bg-white/5">
                    <span className="text-slate-500 dark:text-slate-400">
                      {lang === 'ar' ? 'الرتبة الحالية' : 'Current Role'}
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 font-bold ${roleBadgeStyle(
                        roleModalUser.role
                      )}`}
                    >
                      {getRoleDisplayName(roleModalUser.role, lang, customRoles)}
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold">
                      {lang === 'ar' ? 'الرتبة الجديدة' : 'New Role'}
                    </label>
                    <select
                      value={selectedNextRole}
                      onChange={(e) => {
                        setSelectedNextRole(e.target.value);
                        setRoleError('');
                      }}
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold outline-none focus:border-[#0A1F5C] dark:border-white/15 dark:bg-black/40"
                    >
                      {assignableRoles.map((r) => (
                        <option key={r.id} value={r.id}>
                          {lang === 'ar' ? r.nameAr : r.nameEn}
                          {!r.isBuiltIn ? (lang === 'ar' ? ' (مخصصة)' : ' (Custom)') : ''}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5 rounded-xl border border-slate-200 p-3 text-xs dark:border-white/10">
                    <p className="font-bold text-slate-600 dark:text-slate-300">
                      {lang === 'ar' ? 'صلاحيات الرتبة المختارة:' : 'Permissions for selected role:'}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedNextRole === 'executor' ? (
                        <span className="text-[11px] text-slate-600 dark:text-slate-300">
                          {lang === 'ar'
                            ? 'الوصول إلى الطلبات المعيّنة ومحادثة أصحابها (كشف بيانات الحساب مغلق افتراضياً).'
                            : 'Access assigned orders and chat (credential reveal is off by default).'}
                        </span>
                      ) : PERMISSION_KEYS.some((k) => selectedPermsPreview[k]) ? (
                        PERMISSION_KEYS.filter((k) => selectedPermsPreview[k]).map((k) => (
                          <span
                            key={k}
                            className="rounded-md bg-[#EEF3FB] px-2 py-0.5 text-[11px] font-semibold text-[#0A1F5C] dark:bg-sky-950/50 dark:text-sky-200"
                          >
                            {lang === 'ar'
                              ? PERMISSION_META[k].labelAr
                              : PERMISSION_META[k].labelEn}
                          </span>
                        ))
                      ) : (
                        <span className="text-[11px] text-slate-400">
                          {lang === 'ar' ? 'بدون صلاحيات إدارية (عميل عادي).' : 'No admin permissions (customer).'}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <label className="block text-xs font-bold">
                      {lang === 'ar' ? 'سبب التغيير (اختياري للسجل)' : 'Reason (optional audit note)'}
                    </label>
                    <input
                      type="text"
                      maxLength={200}
                      value={roleReason}
                      onChange={(e) => setRoleReason(e.target.value)}
                      placeholder={
                        lang === 'ar'
                          ? 'مثال: ترقية للعمل على الطلبات...'
                          : 'e.g., Promoted to handle orders...'
                      }
                      className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs outline-none focus:border-[#0A1F5C] dark:border-white/15 dark:bg-black/40"
                    />
                  </div>
                </>
              ) : (
                <div className="space-y-3 rounded-2xl border border-amber-300/70 bg-amber-50 p-4 text-xs text-amber-950 dark:border-amber-500/30 dark:bg-amber-950/25 dark:text-amber-100">
                  <div className="flex items-center gap-2 font-bold">
                    <AlertTriangle className="h-4 w-4 shrink-0" />
                    <span>
                      {lang === 'ar'
                        ? 'هل أنت متأكد من تغيير رتبة هذا المستخدم؟'
                        : 'Are you sure you want to change this user’s role?'}
                    </span>
                  </div>
                  <p className="leading-relaxed">
                    <span className="font-bold">{roleModalUser.displayName}</span>:{' '}
                    {getRoleDisplayName(roleModalUser.role, lang, customRoles)}{' '}
                    {lang === 'ar' ? '←' : '→'}{' '}
                    <span className="font-bold">
                      {getRoleDisplayName(selectedNextRole, lang, customRoles)}
                    </span>
                  </p>
                  {roleReason.trim() && (
                    <p className="text-[11px] opacity-90">
                      {lang === 'ar' ? 'السبب:' : 'Reason:'} {roleReason.trim()}
                    </p>
                  )}
                  <p className="text-[11px] opacity-85">
                    {lang === 'ar'
                      ? 'سيُسجَّل اسمك والوقت تلقائياً في سجل التغييرات الدائم.'
                      : 'Your identity and timestamp will be permanently recorded in the audit log.'}
                  </p>
                </div>
              )}

              {roleError && (
                <p className="text-xs font-semibold text-red-600 dark:text-red-400">
                  {roleError}
                </p>
              )}

              <div className="flex items-center gap-2 pt-1">
                {confirmStep ? (
                  <>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => setConfirmStep(false)}
                      className="h-10 flex-1 rounded-xl border border-slate-200 text-xs font-semibold dark:border-white/15"
                    >
                      {lang === 'ar' ? 'رجوع' : 'Back'}
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleConfirmRoleChange}
                      className="h-10 flex-1 rounded-xl bg-[#0A1F5C] text-xs font-bold text-white disabled:opacity-50 dark:bg-white dark:text-[#0A1F5C]"
                    >
                      {busy
                        ? lang === 'ar'
                          ? 'جاري الحفظ...'
                          : 'Saving...'
                        : lang === 'ar'
                          ? 'تأكيد وحفظ الرتبة'
                          : 'Confirm & Save'}
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setRoleModalUser(null)}
                      className="h-10 flex-1 rounded-xl border border-slate-200 text-xs font-semibold dark:border-white/15"
                    >
                      {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                    </button>
                    <button
                      type="button"
                      disabled={selectedNextRole === roleModalUser.role}
                      onClick={() => {
                        setRoleError('');
                        setConfirmStep(true);
                      }}
                      className="h-10 flex-1 rounded-xl bg-[#0A1F5C] text-xs font-bold text-white disabled:opacity-45 dark:bg-white dark:text-[#0A1F5C]"
                    >
                      {lang === 'ar' ? 'متابعة للتأكيد' : 'Continue to Confirm'}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Create / Edit Custom Role */}
      {roleEditorOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/65 p-0 backdrop-blur-sm sm:items-center sm:p-4"
          onClick={() => !busy && setRoleEditorOpen(false)}
        >
          <form
            onSubmit={handleSaveRole}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[88vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-[#0A1F5C]/15 bg-white text-[#0A1533] sm:rounded-3xl dark:border-white/15 dark:bg-[#081024] dark:text-white"
          >
            <div className="flex items-center justify-between border-b border-slate-100 p-5 dark:border-white/10">
              <h3 className="text-base font-bold">
                {editingRoleId
                  ? lang === 'ar'
                    ? 'تعديل صلاحيات الرتبة'
                    : 'Edit Role Permissions'
                  : lang === 'ar'
                    ? 'إنشاء رتبة مخصصة جديدة'
                    : 'Create Custom Role'}
              </h3>
              <button
                type="button"
                disabled={busy}
                onClick={() => setRoleEditorOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <label className="text-xs font-bold">
                    {lang === 'ar' ? 'الاسم بالعربية' : 'Arabic Name'}
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={50}
                    value={draftNameAr}
                    onChange={(e) => setDraftNameAr(e.target.value)}
                    placeholder="مثال: مشرف دعم"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs outline-none focus:border-[#0A1F5C] dark:border-white/15 dark:bg-black/40"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold">
                    {lang === 'ar' ? 'الاسم بالإنجليزية' : 'English Name'}
                  </label>
                  <input
                    type="text"
                    required
                    dir="ltr"
                    maxLength={50}
                    value={draftNameEn}
                    onChange={(e) => {
                      const v = e.target.value;
                      setDraftNameEn(v);
                      if (!editingRoleId && !draftId) {
                        setDraftId(slugifyRoleId(v));
                      }
                    }}
                    placeholder="e.g. Support Lead"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs outline-none focus:border-[#0A1F5C] dark:border-white/15 dark:bg-black/40"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold">
                  {lang === 'ar' ? 'معرّف الرتبة (إنجليزي فقط)' : 'Role ID (slug)'}
                </label>
                <input
                  type="text"
                  dir="ltr"
                  disabled={Boolean(editingRoleId)}
                  maxLength={32}
                  value={draftId}
                  onChange={(e) => setDraftId(slugifyRoleId(e.target.value))}
                  placeholder="support_lead"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 font-mono text-xs outline-none focus:border-[#0A1F5C] disabled:opacity-60 dark:border-white/15 dark:bg-black/40"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold">
                  {lang === 'ar' ? 'وصف مختصر' : 'Short Description'}
                </label>
                <input
                  type="text"
                  maxLength={160}
                  value={draftDesc}
                  onChange={(e) => setDraftDesc(e.target.value)}
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-xs outline-none focus:border-[#0A1F5C] dark:border-white/15 dark:bg-black/40"
                />
              </div>

              <div className="space-y-2 pt-1">
                <p className="text-xs font-bold">
                  {lang === 'ar' ? 'الصلاحيات المسموحة لهذه الرتبة' : 'Granted Permissions'}
                </p>
                <div className="space-y-2">
                  {PERMISSION_KEYS.map((key: PermissionKey) => {
                    const meta = PERMISSION_META[key];
                    const checked = draftPerms[key];
                    return (
                      <label
                        key={key}
                        className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition-colors ${
                          checked
                            ? 'border-[#0A1F5C] bg-[#F2F6FC] dark:border-sky-300 dark:bg-sky-950/25'
                            : 'border-slate-200 bg-white dark:border-white/10 dark:bg-black/25'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) =>
                            setDraftPerms((prev) => ({ ...prev, [key]: e.target.checked }))
                          }
                          className="mt-0.5 h-4 w-4 accent-[#0A1F5C]"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold">
                            {lang === 'ar' ? meta.labelAr : meta.labelEn}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {lang === 'ar' ? meta.descAr : meta.descEn}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  {lang === 'ar'
                    ? 'ملاحظة: صلاحية إدارة المستخدمين وتوزيع الرتب تبقى حصرية للمالك ولا تُمنح لأي رتبة مخصصة.'
                    : 'Note: Users & Roles management remains strictly Owner-only.'}
                </p>
              </div>

              {editorError && (
                <p className="text-xs font-semibold text-red-600 dark:text-red-400">
                  {editorError}
                </p>
              )}
            </div>

            <div className="flex items-center gap-2 border-t border-slate-100 p-4 dark:border-white/10">
              <button
                type="button"
                onClick={() => setRoleEditorOpen(false)}
                className="h-10 flex-1 rounded-xl border border-slate-200 text-xs font-semibold dark:border-white/15"
              >
                {lang === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={busy}
                className="h-10 flex-1 rounded-xl bg-[#0A1F5C] text-xs font-bold text-white disabled:opacity-50 dark:bg-white dark:text-[#0A1F5C]"
              >
                {busy
                  ? lang === 'ar'
                    ? 'جاري الحفظ...'
                    : 'Saving...'
                  : editingRoleId
                    ? lang === 'ar'
                      ? 'حفظ الصلاحيات'
                      : 'Save Permissions'
                    : lang === 'ar'
                      ? 'إنشاء الرتبة'
                      : 'Create Role'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: Delete Custom Role Confirmation */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
          onClick={() => !busy && setDeleteTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm space-y-4 rounded-3xl border border-[#0A1F5C]/15 bg-white p-5 text-[#0A1533] dark:border-white/15 dark:bg-[#081024] dark:text-white"
          >
            <h3 className="text-base font-bold">
              {lang === 'ar' ? 'حذف الرتبة المخصصة' : 'Delete Custom Role'}
            </h3>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              {lang === 'ar'
                ? `هل تريد حذف رتبة "${deleteTarget.nameAr}"؟ لا يمكن التراجع عن هذا الإجراء.`
                : `Delete the role "${deleteTarget.nameEn}"? This action cannot be undone.`}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="h-10 flex-1 rounded-xl border border-slate-200 text-xs font-semibold dark:border-white/15"
              >
                {lang === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleConfirmDeleteRole}
                className="h-10 flex-1 rounded-xl bg-red-600 text-xs font-bold text-white disabled:opacity-50"
              >
                {lang === 'ar' ? 'تأكيد الحذف' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
