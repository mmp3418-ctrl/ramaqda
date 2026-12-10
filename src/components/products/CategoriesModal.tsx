import { useCallback, useEffect, useState } from 'react'
import { Pencil, Plus, Trash2, X } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { TextField } from '@/components/ui/Field'
import { EmptyBlock, ErrorBlock, LoadingBlock } from '@/components/ui/StateBlock'
import { useLanguage } from '@/context/LanguageContext'
import { useToast } from '@/context/ToastContext'
import {
  createCategory,
  deleteCategory,
  listCategories,
  updateCategory,
} from '@/services/categoryService'
import type { Category } from '@/types/database'
import { friendlyError } from '@/utils/errors'

interface CategoriesModalProps {
  open: boolean
  onClose: () => void
  onChanged?: () => void
}

export function CategoriesModal({ open, onClose, onChanged }: CategoriesModalProps) {
  const { t } = useLanguage()
  const { push } = useToast()
  const [rows, setRows] = useState<Category[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [nameAr, setNameAr] = useState('')
  const [editing, setEditing] = useState<Category | null>(null)
  const [saving, setSaving] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      setRows(await listCategories())
    } catch (err) {
      setError(friendlyError(err, t('common.error')))
    } finally {
      setLoading(false)
    }
  }, [t])

  useEffect(() => {
    if (!open) return
    void load()
    setEditing(null)
    setNameAr('')
  }, [open, load])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose, saving])

  const handleSave = useCallback(async () => {
    const trimmed = nameAr.trim()
    if (!trimmed) {
      push(t('categories.nameRequired'), 'error')
      return
    }
    setSaving(true)
    try {
      if (editing) {
        await updateCategory(editing.id, { name_ar: trimmed, name_en: trimmed })
      } else {
        const maxSort = rows.reduce((m, r) => Math.max(m, r.sort_order), 0)
        await createCategory({
          name_ar: trimmed,
          name_en: trimmed,
          is_active: true,
          sort_order: maxSort + 1,
        })
      }
      push(t('categories.saved'), 'success')
      setEditing(null)
      setNameAr('')
      await load()
      onChanged?.()
    } catch (err) {
      push(friendlyError(err, t('common.error')), 'error')
    } finally {
      setSaving(false)
    }
  }, [editing, load, nameAr, onChanged, push, rows, t])

  const handleToggle = useCallback(
    async (row: Category) => {
      setBusyId(row.id)
      try {
        await updateCategory(row.id, { is_active: !row.is_active })
        push(t('categories.saved'), 'success')
        await load()
        onChanged?.()
      } catch (err) {
        push(friendlyError(err, t('common.error')), 'error')
        await load()
      } finally {
        setBusyId(null)
      }
    },
    [load, onChanged, push, t],
  )

  const handleDelete = useCallback(
    async (row: Category) => {
      if (!window.confirm(t('categories.confirmDelete'))) return
      setBusyId(row.id)
      try {
        await deleteCategory(row.id)
        push(t('categories.deleted'), 'success')
        if (editing?.id === row.id) {
          setEditing(null)
          setNameAr('')
        }
        await load()
        onChanged?.()
      } catch (err) {
        push(friendlyError(err, t('common.error')), 'error')
        await load()
      } finally {
        setBusyId(null)
      }
    },
    [editing?.id, load, onChanged, push, t],
  )

  if (!open) return null

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center sm:items-center">
      <button
        type="button"
        className="absolute inset-0 bg-scrim/45"
        aria-label={t('common.cancel')}
        onClick={onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        className="relative z-10 flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-border-subtle bg-canvas shadow-panel sm:rounded-2xl"
      >
        <div className="flex items-center justify-between gap-3 border-b border-border-subtle px-4 py-3">
          <div className="min-w-0">
            <h2 className="text-base font-extrabold text-ink">{t('categories.title')}</h2>
            <p className="mt-0.5 text-xs text-ink-soft">{t('categories.subtitle')}</p>
          </div>
          <button
            type="button"
            className="rounded-md p-2 text-ink hover:bg-surface-muted"
            onClick={onClose}
          >
            <X className="size-5" />
          </button>
        </div>

        <div className="space-y-3 overflow-y-auto px-4 py-4">
          <div className="rounded-lg border border-border-subtle bg-surface-muted/60 p-3">
            <TextField
              label={editing ? t('categories.editName') : t('categories.addName')}
              value={nameAr}
              onChange={(e) => setNameAr(e.target.value)}
              placeholder="مثال: قلائد"
            />
            <div className="mt-3 flex flex-wrap gap-2">
              <Button loading={saving} onClick={() => void handleSave()}>
                <Plus className="size-4" />
                {editing ? t('common.save') : t('categories.add')}
              </Button>
              {editing ? (
                <Button
                  variant="ghost"
                  onClick={() => {
                    setEditing(null)
                    setNameAr('')
                  }}
                >
                  {t('common.cancel')}
                </Button>
              ) : null}
            </div>
          </div>

          {loading ? (
            <LoadingBlock label={t('common.loading')} />
          ) : error ? (
            <ErrorBlock message={error} onRetry={() => void load()} />
          ) : rows.length === 0 ? (
            <EmptyBlock
              title={t('categories.empty')}
              description={t('categories.emptyHint')}
            />
          ) : (
            <ul className="space-y-2">
              {rows.map((row) => (
                <li
                  key={row.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border-subtle bg-canvas px-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold text-ink">
                      {row.name_ar}
                    </p>
                    <p className="text-[11px] text-muted">
                      {row.is_active ? t('common.active') : t('common.inactive')}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    <button
                      type="button"
                      disabled={busyId === row.id}
                      onClick={() => void handleToggle(row)}
                      className={`min-h-10 rounded-md px-2.5 text-xs font-bold transition duration-200 ${
                        row.is_active
                          ? 'bg-brand text-canvas'
                          : 'border border-border-subtle bg-surface-muted text-ink-soft'
                      }`}
                    >
                      {row.is_active ? t('common.active') : t('common.inactive')}
                    </button>
                    <Button
                      variant="ghost"
                      className="min-h-10 px-2"
                      disabled={busyId === row.id}
                      onClick={() => {
                        setEditing(row)
                        setNameAr(row.name_ar)
                      }}
                    >
                      <Pencil className="size-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      className="min-h-10 px-2 text-danger"
                      loading={busyId === row.id}
                      onClick={() => void handleDelete(row)}
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
