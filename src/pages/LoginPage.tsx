import { useCallback, useState, type FormEvent } from 'react'
import { BrandLogo } from '@/components/BrandLogo'
import { Button } from '@/components/ui/Button'
import { TextField } from '@/components/ui/Field'
import { useAuth } from '@/context/AuthContext'
import { useLanguage } from '@/context/LanguageContext'
import { friendlyError } from '@/utils/errors'

export function LoginPage() {
  const { t } = useLanguage()
  const { login } = useAuth()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = useCallback(
    async (e: FormEvent) => {
      e.preventDefault()
      setBusy(true)
      setError(null)
      try {
        await login(username, password)
      } catch (err) {
        setError(friendlyError(err, t('auth.loginFailed')))
      } finally {
        setBusy(false)
      }
    },
    [login, password, t, username],
  )

  return (
    <div className="flex min-h-screen items-center justify-center overflow-x-hidden bg-surface-muted px-4 py-8">
      <div className="panel w-full max-w-md overflow-hidden">
        <div className="border-b border-border-subtle bg-gradient-to-l from-brand/20 via-brand-soft to-transparent px-5 py-6">
          <BrandLogo size="md" showWordmark />
          <h1 className="mt-4 text-xl font-extrabold text-ink">
            {t('auth.title')}
          </h1>
          <p className="mt-1 text-sm text-ink-soft">{t('auth.subtitle')}</p>
        </div>

        <form
          onSubmit={(e) => void handleSubmit(e)}
          className="space-y-4 p-5"
          autoComplete="off"
        >
          <TextField
            label={t('auth.username')}
            placeholder={t('auth.usernamePlaceholder')}
            autoComplete="off"
            name="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
          <TextField
            label={t('auth.password')}
            type="password"
            placeholder={t('auth.passwordPlaceholder')}
            autoComplete="off"
            name="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
          {error ? (
            <p className="rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-sm font-semibold text-danger">
              {error}
            </p>
          ) : null}
          <Button type="submit" loading={busy} className="w-full">
            {t('auth.login')}
          </Button>
        </form>
      </div>
    </div>
  )
}
