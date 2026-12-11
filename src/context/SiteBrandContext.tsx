import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { getSiteSettings } from '@/services/settingsService'
import { DEFAULT_SITE_NAME_AR } from '@/types/database'

interface SiteBrandContextValue {
  siteNameAr: string
  refreshSiteName: () => Promise<void>
}

const SiteBrandContext = createContext<SiteBrandContextValue | null>(null)

export function SiteBrandProvider({ children }: { children: ReactNode }) {
  const [siteNameAr, setSiteNameAr] = useState(DEFAULT_SITE_NAME_AR)

  const refreshSiteName = useCallback(async () => {
    try {
      const settings = await getSiteSettings()
      setSiteNameAr(
        settings.site_name_ar.trim() ||
          settings.brand_name_ar.trim() ||
          DEFAULT_SITE_NAME_AR,
      )
    } catch {
      setSiteNameAr(DEFAULT_SITE_NAME_AR)
    }
  }, [])

  useEffect(() => {
    void refreshSiteName()
  }, [refreshSiteName])

  const value = useMemo(
    () => ({ siteNameAr, refreshSiteName }),
    [refreshSiteName, siteNameAr],
  )

  return (
    <SiteBrandContext.Provider value={value}>{children}</SiteBrandContext.Provider>
  )
}

export function useSiteBrand(): SiteBrandContextValue {
  const ctx = useContext(SiteBrandContext)
  if (!ctx) {
    return {
      siteNameAr: DEFAULT_SITE_NAME_AR,
      refreshSiteName: async () => undefined,
    }
  }
  return ctx
}
