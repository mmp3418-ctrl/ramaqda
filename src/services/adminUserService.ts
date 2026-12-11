import { supabase } from '@/lib/supabase'
import type {
  AdminPermissions,
  AdminRole,
  AdminUser,
  AdminUserInsert,
  AdminUserUpdate,
  PermissionKey,
} from '@/types/database'
import {
  ALL_PERMISSION_KEYS,
  DEFAULT_ADMIN_PASSWORD,
  DEFAULT_ADMIN_USERNAME,
  DEFAULT_STAFF_PERMISSIONS,
  FULL_ADMIN_PERMISSIONS,
} from '@/types/database'
import {
  asBool,
  asTrimmedString,
  assertAffectedRows,
  assertWrittenRow,
  nowIso,
  stripUndefined,
} from '@/utils/persist'
import { throwIfError } from '@/utils/supabaseError'
import { withRetry } from '@/utils/retry'

function normalizeRole(raw: unknown): AdminRole {
  return String(raw).toLowerCase() === 'staff' ? 'staff' : 'admin'
}

function normalizePermissions(
  raw: unknown,
  role: AdminRole,
): AdminPermissions {
  const base =
    role === 'admin' ? { ...FULL_ADMIN_PERMISSIONS } : { ...DEFAULT_STAFF_PERMISSIONS }
  if (!raw || typeof raw !== 'object') return base
  const src = raw as Record<string, unknown>
  const out: AdminPermissions = { ...base }
  for (const key of ALL_PERMISSION_KEYS) {
    if (src[key] !== undefined) out[key] = Boolean(src[key])
  }
  if (role === 'admin') out.users = true
  return out
}

function normalizeUser(row: Record<string, unknown>): AdminUser {
  const role = normalizeRole(row.role)
  return {
    id: asTrimmedString(row.id),
    username: asTrimmedString(row.username),
    password: asTrimmedString(row.password),
    display_name_ar: asTrimmedString(row.display_name_ar) || 'مستخدم',
    role,
    permissions: normalizePermissions(row.permissions, role),
    is_active: row.is_active !== false,
    created_at: asTrimmedString(row.created_at),
    updated_at: asTrimmedString(row.updated_at),
  }
}

export function hasPermission(
  user: AdminUser | null | undefined,
  key: PermissionKey,
): boolean {
  if (!user || !user.is_active) return false
  if (user.role === 'admin') return true
  return Boolean(user.permissions[key])
}

export async function listAdminUsers(): Promise<AdminUser[]> {
  return withRetry(async () => {
    const { data, error } = await supabase
      .from('admin_users')
      .select('*')
      .order('created_at', { ascending: true })
    throwIfError(error, 'تعذر تحميل المستخدمين')
    return (data ?? []).map((row) => normalizeUser(row as Record<string, unknown>))
  })
}

export async function ensureDefaultAdmin(): Promise<void> {
  const users = await listAdminUsers()
  if (users.length > 0) return
  await createAdminUser({
    username: DEFAULT_ADMIN_USERNAME,
    password: DEFAULT_ADMIN_PASSWORD,
    display_name_ar: 'المدير العام',
    role: 'admin',
    permissions: FULL_ADMIN_PERMISSIONS,
    is_active: true,
  })
}

export async function loginAdmin(
  usernameRaw: string,
  passwordRaw: string,
): Promise<AdminUser> {
  const username = usernameRaw.trim()
  const password = passwordRaw
  if (!username || !password) {
    throw new Error('أدخل اسم المستخدم وكلمة المرور')
  }

  await ensureDefaultAdmin()

  return withRetry(async () => {
    const { data, error } = await supabase
      .from('admin_users')
      .select('*')
      .eq('username', username)
      .maybeSingle()

    throwIfError(error, 'تعذر التحقق من بيانات الدخول')

    if (!data) {
      // Fallback when table was empty / seed race: accept defaults
      if (
        username === DEFAULT_ADMIN_USERNAME &&
        password === DEFAULT_ADMIN_PASSWORD
      ) {
        const users = await listAdminUsers()
        const admin = users.find((u) => u.username === DEFAULT_ADMIN_USERNAME)
        if (admin && admin.is_active) return admin
      }
      throw new Error('اسم المستخدم أو كلمة المرور غير صحيحة')
    }

    const user = normalizeUser(data as Record<string, unknown>)
    if (!user.is_active) throw new Error('هذا الحساب متوقف حالياً')
    if (user.password !== password) {
      throw new Error('اسم المستخدم أو كلمة المرور غير صحيحة')
    }
    return user
  })
}

export async function createAdminUser(
  input: AdminUserInsert,
): Promise<AdminUser> {
  return withRetry(async () => {
    const username = asTrimmedString(input.username)
    const password = String(input.password || '')
    if (!username) throw new Error('أدخل اسم المستخدم')
    if (password.length < 4) throw new Error('كلمة المرور قصيرة جداً')

    const role = input.role === 'staff' ? 'staff' : 'admin'
    const permissions =
      role === 'admin'
        ? FULL_ADMIN_PERMISSIONS
        : { ...DEFAULT_STAFF_PERMISSIONS, ...(input.permissions || {}) }

    const payload = stripUndefined({
      username,
      password,
      display_name_ar:
        asTrimmedString(input.display_name_ar) ||
        (role === 'admin' ? 'المدير' : 'موظف'),
      role,
      permissions,
      is_active: input.is_active !== false,
      updated_at: nowIso(),
    })

    const { data, error } = await supabase
      .from('admin_users')
      .insert(payload)
      .select('*')
      .single()

    const row = assertWrittenRow(data, error, 'تعذر إضافة المستخدم')
    return normalizeUser(row as Record<string, unknown>)
  })
}

export async function updateAdminUser(
  id: string,
  patch: AdminUserUpdate,
): Promise<AdminUser> {
  return withRetry(async () => {
    const next: Record<string, unknown> = { updated_at: nowIso() }
    if (patch.username !== undefined) {
      const username = asTrimmedString(patch.username)
      if (!username) throw new Error('أدخل اسم المستخدم')
      next.username = username
    }
    if (patch.password !== undefined) {
      const password = String(patch.password)
      if (password.length < 4) throw new Error('كلمة المرور قصيرة جداً')
      next.password = password
    }
    if (patch.display_name_ar !== undefined) {
      next.display_name_ar = asTrimmedString(patch.display_name_ar) || 'مستخدم'
    }
    if (patch.role !== undefined) {
      next.role = patch.role === 'staff' ? 'staff' : 'admin'
    }
    if (patch.permissions !== undefined) {
      next.permissions = patch.permissions
    }
    if (patch.is_active !== undefined) {
      next.is_active = asBool(patch.is_active, true)
    }

    const { data, error } = await supabase
      .from('admin_users')
      .update(stripUndefined(next))
      .eq('id', id)
      .select('*')
      .single()

    const row = assertWrittenRow(data, error, 'تعذر تحديث المستخدم')
    return normalizeUser(row as Record<string, unknown>)
  })
}

export async function deleteAdminUser(id: string): Promise<void> {
  return withRetry(async () => {
    const { data, error } = await supabase
      .from('admin_users')
      .delete()
      .eq('id', id)
      .select('id')
    assertAffectedRows(data, error, 'تعذر حذف المستخدم')
  })
}

export function publicAdminUser(user: AdminUser): Omit<AdminUser, 'password'> {
  const { password: _pw, ...rest } = user
  return rest
}
