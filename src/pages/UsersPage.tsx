import { useCallback, useEffect, useMemo, useState } from 'react'
import { Pencil, Plus, Trash2, UserCog } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { TextField } from '@/components/ui/Field'
import { EmptyBlock, ErrorBlock, LoadingBlock } from '@/components/ui/StateBlock'
import { useAuth } from '@/context/AuthContext'
import { useLanguage } from '@/context/LanguageContext'
import { useToast } from '@/context/ToastContext'
import {
  createAdminUser,
  deleteAdminUser,
  listAdminUsers,
  updateAdminUser,
} from '@/services/adminUserService'
import type {
  AdminPermissions,
  AdminRole,
  AdminUser,
  PermissionKey,
} from '@/types/database'
import {
  ALL_PERMISSION_KEYS,
  DEFAULT_STAFF_PERMISSIONS,
  FULL_ADMIN_PERMISSIONS,
} from '@/types/database'
import { friendlyError } from '@/utils/errors'

const PERMISSION_LABELS: Record<PermissionKey, string> = {
  products: 'المنتجات والأسعار',
  categories: 'التصنيفات',
  offers: 'الصفحات والعروض',
  orders: 'حالات الطلبية',
  delivery_and_contact: 'التواصل وأسعار التوصيل',
  discounts_and_loyalty: 'الخصم والولاء',
  site_status: 'حالة الموقع',
  users: 'المستخدمون',
}

interface UserForm {
  username: string
  password: string
  display_name_ar: string
  role: AdminRole
  permissions: AdminPermissions
  is_active: boolean
}

function emptyForm(): UserForm {
  return {
    username: '',
    password: '',
    display_name_ar: '',
    role: 'staff',
    permissions: { ...DEFAULT_STAFF_PERMISSIONS },
    is_active: true,
  }
}

function fromUser(user: AdminUser): UserForm {
  return {
    username: user.username,
    password: '',
    display_name_ar: user.display_name_ar,
    role: user.role,
    permissions: { ...user.permissions },
    is_active: user.is_active,
  }
}

export function UsersPage() {
  const { t } = useLanguage()
  const { push } = useToast()
  const { user: me, can, refreshUser, updateCredentials } = useAuth()
  const [rows, setRows] = useState<AdminUser[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const [credUser, setCredUser] = useState(me?.username || '')
  const [credPass, setCredPass] = useState('')
  const [credBusy, setCredBusy] = useState(false)

  const [modalOpen, setModalOpen] = useState(false)
  const [editing, setEditing] = useState<AdminUser | null>(null)
  const [form, setForm] = useState<UserForm>(emptyForm)
  const [saving, setSaving] = useState(false)
  const [pendingDelete, setPendingDelete] = useState<AdminUser | null>(null)
  const [deleting, setDeleting] = useState(false)

  const canManageUsers = can('users')

  const load = useCallback(async () => {
    if (!canManageUsers) {
      setRows([])
      setError(null)
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      setRows(await listAdminUsers())
    } catch (err) {
      setError(friendlyError(err, t('common.error')))
    } finally {
      setLoading(false)
    }
  }, [canManageUsers, t])

  useEffect(() => {
    void load()
  }, [load])

  useEffect(() => {
    if (me) setCredUser(me.username)
  }, [me])

  const staffKeys = useMemo(
    () => ALL_PERMISSION_KEYS.filter((k) => k !== 'users'),
    [],
  )

  const handleSaveCredentials = useCallback(async () => {
    if (!credUser.trim()) {
      push(t('auth.usernameRequired'), 'error')
      return
    }
    if (credPass && credPass.length < 4) {
      push(t('auth.passwordShort'), 'error')
      return
    }
    setCredBusy(true)
    try {
      if (credPass) {
        await updateCredentials(credUser.trim(), credPass)
      } else if (me) {
        const next = await updateAdminUser(me.id, {
          username: credUser.trim(),
        })
        refreshUser(next)
      }
      push(t('auth.credentialsSaved'), 'success')
      setCredPass('')
      await load()
    } catch (err) {
      push(friendlyError(err, t('common.error')), 'error')
    } finally {
      setCredBusy(false)
    }
  }, [credPass, credUser, load, me, push, refreshUser, t, updateCredentials])

  const openCreate = useCallback(() => {
    setEditing(null)
    setForm(emptyForm())
    setModalOpen(true)
  }, [])

  const openEdit = useCallback((row: AdminUser) => {
    setEditing(row)
    setForm(fromUser(row))
    setModalOpen(true)
  }, [])

  const handleSaveUser = useCallback(async () => {
    if (!form.username.trim()) {
      push(t('auth.usernameRequired'), 'error')
      return
    }
    if (!editing && form.password.length < 4) {
      push(t('auth.passwordShort'), 'error')
      return
    }
    if (editing && form.password && form.password.length < 4) {
      push(t('auth.passwordShort'), 'error')
      return
    }

    setSaving(true)
    try {
      const role = form.role
      const permissions =
        role === 'admin'
          ? FULL_ADMIN_PERMISSIONS
          : { ...form.permissions, users: false }

      if (editing) {
        const patch: Parameters<typeof updateAdminUser>[1] = {
          username: form.username.trim(),
          display_name_ar: form.display_name_ar.trim() || 'مستخدم',
          role,
          permissions,
          is_active: form.is_active,
        }
        if (form.password) patch.password = form.password
        const updated = await updateAdminUser(editing.id, patch)
        if (me?.id === updated.id) refreshUser(updated)
        push(t('users.saved'), 'success')
      } else {
        await createAdminUser({
          username: form.username.trim(),
          password: form.password,
          display_name_ar: form.display_name_ar.trim() || 'موظف',
          role,
          permissions,
          is_active: form.is_active,
        })
        push(t('users.saved'), 'success')
      }
      setModalOpen(false)
      await load()
    } catch (err) {
      push(friendlyError(err, t('common.error')), 'error')
    } finally {
      setSaving(false)
    }
  }, [editing, form, load, me?.id, push, refreshUser, t])

  const handleDelete = useCallback(async () => {
    if (!pendingDelete) return
    if (me?.id === pendingDelete.id) {
      push(t('users.cannotDeleteSelf'), 'error')
      return
    }
    setDeleting(true)
    try {
      await deleteAdminUser(pendingDelete.id)
      push(t('users.deleted'), 'success')
      setPendingDelete(null)
      await load()
    } catch (err) {
      push(friendlyError(err, t('common.error')), 'error')
    } finally {
      setDeleting(false)
    }
  }, [load, me?.id, pendingDelete, push, t])

  if (loading) return <LoadingBlock label={t('common.loading')} />
  if (error) return <ErrorBlock message={error} onRetry={() => void load()} />

  return (
    <div className="space-y-5 overflow-x-hidden">
      <section className="panel space-y-4 p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span className="flex size-11 items-center justify-center rounded-lg bg-brand text-canvas">
            <UserCog className="size-5" />
          </span>
          <div>
            <h2 className="text-base font-extrabold text-ink">
              {t('auth.changeCredentials')}
            </h2>
            <p className="mt-1 text-sm text-ink-soft">
              {t('auth.changeCredentialsHint')}
            </p>
          </div>
        </div>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <TextField
            label={t('auth.username')}
            value={credUser}
            onChange={(e) => setCredUser(e.target.value)}
          />
          <TextField
            label={t('auth.newPassword')}
            type="password"
            value={credPass}
            onChange={(e) => setCredPass(e.target.value)}
            hint={t('auth.passwordOptional')}
          />
        </div>
        <Button loading={credBusy} onClick={() => void handleSaveCredentials()}>
          {t('common.save')}
        </Button>
      </section>

      {canManageUsers ? (
        <section className="panel space-y-4 p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-extrabold text-ink">
                {t('users.title')}
              </h2>
              <p className="mt-1 text-sm text-ink-soft">{t('users.subtitle')}</p>
            </div>
            <Button onClick={openCreate}>
              <Plus className="size-4" />
              {t('users.add')}
            </Button>
          </div>

          {rows.length === 0 ? (
            <EmptyBlock title={t('users.empty')} />
          ) : (
            <ul className="space-y-3">
              {rows.map((row) => (
                <li
                  key={row.id}
                  className="rounded-lg border border-border-subtle bg-surface-muted p-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-extrabold text-ink">
                        {row.display_name_ar || row.username}
                      </p>
                      <p className="mt-0.5 text-sm text-ink-soft" dir="ltr">
                        @{row.username}
                      </p>
                      <p className="mt-1 text-xs font-bold text-muted">
                        {row.role === 'admin' ? t('users.roleAdmin') : t('users.roleStaff')}
                        {' · '}
                        {row.is_active ? t('common.active') : t('common.inactive')}
                      </p>
                    </div>
                    <div className="flex gap-1">
                      <Button
                        variant="ghost"
                        className="min-h-10 px-2"
                        onClick={() => openEdit(row)}
                      >
                        <Pencil className="size-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        className="min-h-10 px-2 text-danger"
                        disabled={me?.id === row.id}
                        onClick={() => setPendingDelete(row)}
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {modalOpen ? (
        <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center">
          <button
            type="button"
            className="absolute inset-0 bg-scrim/45"
            onClick={() => setModalOpen(false)}
          />
          <div className="relative z-10 max-h-[92vh] w-full max-w-lg space-y-3 overflow-y-auto rounded-t-2xl border border-border-subtle bg-canvas p-4 shadow-panel sm:rounded-2xl">
            <h3 className="text-base font-extrabold text-ink">
              {editing ? t('users.edit') : t('users.add')}
            </h3>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <TextField
                label={t('auth.username')}
                value={form.username}
                onChange={(e) =>
                  setForm((p) => ({ ...p, username: e.target.value }))
                }
              />
              <TextField
                label={t('auth.password')}
                type="password"
                value={form.password}
                onChange={(e) =>
                  setForm((p) => ({ ...p, password: e.target.value }))
                }
                hint={editing ? t('auth.passwordOptional') : undefined}
              />
              <TextField
                label={t('users.displayName')}
                value={form.display_name_ar}
                onChange={(e) =>
                  setForm((p) => ({ ...p, display_name_ar: e.target.value }))
                }
              />
              <label className="flex flex-col gap-1.5">
                <span className="text-sm font-bold text-ink">{t('users.role')}</span>
                <select
                  className="field-input"
                  value={form.role}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      role: e.target.value as AdminRole,
                      permissions:
                        e.target.value === 'admin'
                          ? FULL_ADMIN_PERMISSIONS
                          : { ...DEFAULT_STAFF_PERMISSIONS },
                    }))
                  }
                >
                  <option value="staff">{t('users.roleStaff')}</option>
                  <option value="admin">{t('users.roleAdmin')}</option>
                </select>
              </label>
            </div>

            {form.role === 'staff' ? (
              <div className="space-y-2 rounded-lg border border-border-subtle bg-surface-muted p-3">
                <p className="text-sm font-extrabold text-ink">
                  {t('users.permissions')}
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {staffKeys.map((key) => (
                    <label
                      key={key}
                      className="flex min-h-11 items-center gap-2 rounded-md border border-border-subtle bg-canvas px-3 text-sm font-bold"
                    >
                      <input
                        type="checkbox"
                        className="size-4 accent-[var(--color-brand)]"
                        checked={Boolean(form.permissions[key])}
                        onChange={(e) =>
                          setForm((p) => ({
                            ...p,
                            permissions: {
                              ...p.permissions,
                              [key]: e.target.checked,
                            },
                          }))
                        }
                      />
                      {PERMISSION_LABELS[key]}
                    </label>
                  ))}
                </div>
              </div>
            ) : null}

            <label className="flex min-h-11 items-center gap-2 rounded-md border border-border-subtle bg-surface-muted px-3 text-sm font-bold">
              <input
                type="checkbox"
                className="size-4 accent-[var(--color-brand)]"
                checked={form.is_active}
                onChange={(e) =>
                  setForm((p) => ({ ...p, is_active: e.target.checked }))
                }
              />
              {t('common.active')}
            </label>

            <div className="flex gap-2">
              <Button
                className="flex-1"
                loading={saving}
                onClick={() => void handleSaveUser()}
              >
                {t('common.save')}
              </Button>
              <Button variant="secondary" onClick={() => setModalOpen(false)}>
                {t('common.cancel')}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {pendingDelete ? (
        <div className="fixed inset-0 z-[70] flex items-center justify-center px-4">
          <button
            type="button"
            className="absolute inset-0 bg-scrim/45"
            onClick={() => setPendingDelete(null)}
          />
          <div className="relative z-10 w-full max-w-sm rounded-xl border border-border-subtle bg-canvas p-5 shadow-panel">
            <h3 className="text-base font-extrabold text-ink">
              {t('common.delete')}
            </h3>
            <p className="mt-2 text-sm text-ink-soft">
              {t('users.confirmDelete')} ({pendingDelete.username})
            </p>
            <div className="mt-4 flex gap-2">
              <Button
                variant="danger"
                loading={deleting}
                className="flex-1"
                onClick={() => void handleDelete()}
              >
                {t('common.delete')}
              </Button>
              <Button
                variant="secondary"
                disabled={deleting}
                onClick={() => setPendingDelete(null)}
              >
                {t('common.cancel')}
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  )
}
