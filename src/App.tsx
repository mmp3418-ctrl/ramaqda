import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { AdminLayout } from '@/components/layout/AdminLayout'
import { AuthProvider, useAuth } from '@/context/AuthContext'
import { LanguageProvider } from '@/context/LanguageContext'
import { SiteBrandProvider } from '@/context/SiteBrandContext'
import { ThemeProvider } from '@/context/ThemeContext'
import { ToastProvider } from '@/context/ToastContext'
import { LoadingBlock } from '@/components/ui/StateBlock'
import { ContentPage } from '@/pages/ContentPage'
import { DeliveryContactPage } from '@/pages/DeliveryContactPage'
import { LoginPage } from '@/pages/LoginPage'
import { OrdersPage } from '@/pages/OrdersPage'
import { OverviewPage } from '@/pages/OverviewPage'
import { PrinterPage } from '@/pages/PrinterPage'
import { ProductsPage } from '@/pages/ProductsPage'
import { PromotionsPage } from '@/pages/PromotionsPage'
import { StoreStatusPage } from '@/pages/StoreStatusPage'
import { UsersPage } from '@/pages/UsersPage'
import type { PermissionKey } from '@/types/database'
import { useLanguage } from '@/context/LanguageContext'

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth()
  const { t } = useLanguage()
  if (loading) return <LoadingBlock label={t('common.loading')} />
  if (!user) return <LoginPage />
  return <>{children}</>
}

function RequirePerm({
  perm,
  children,
}: {
  perm: PermissionKey
  children: React.ReactNode
}) {
  const { can } = useAuth()
  if (!can(perm)) return <Navigate to="/" replace />
  return <>{children}</>
}

function AppRoutes() {
  return (
    <Routes>
      <Route
        element={
          <RequireAuth>
            <AdminLayout />
          </RequireAuth>
        }
      >
        <Route index element={<OverviewPage />} />
        <Route
          path="products"
          element={
            <RequirePerm perm="products">
              <ProductsPage />
            </RequirePerm>
          }
        />
        <Route
          path="content"
          element={
            <RequirePerm perm="offers">
              <ContentPage />
            </RequirePerm>
          }
        />
        <Route
          path="delivery-contact"
          element={
            <RequirePerm perm="delivery_and_contact">
              <DeliveryContactPage />
            </RequirePerm>
          }
        />
        <Route
          path="contact"
          element={<Navigate to="/delivery-contact" replace />}
        />
        <Route
          path="promotions"
          element={
            <RequirePerm perm="discounts_and_loyalty">
              <PromotionsPage />
            </RequirePerm>
          }
        />
        <Route
          path="orders"
          element={
            <RequirePerm perm="orders">
              <OrdersPage />
            </RequirePerm>
          }
        />
        <Route
          path="printer"
          element={
            <RequirePerm perm="orders">
              <PrinterPage />
            </RequirePerm>
          }
        />
        <Route
          path="store-status"
          element={
            <RequirePerm perm="site_status">
              <StoreStatusPage />
            </RequirePerm>
          }
        />
        <Route path="users" element={<UsersPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  )
}

export default function App() {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <ToastProvider>
          <AuthProvider>
            <SiteBrandProvider>
              <BrowserRouter>
                <AppRoutes />
              </BrowserRouter>
            </SiteBrandProvider>
          </AuthProvider>
        </ToastProvider>
      </LanguageProvider>
    </ThemeProvider>
  )
}
