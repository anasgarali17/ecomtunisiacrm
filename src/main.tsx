import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { DataProvider } from '@/context/data-context'
import { LanguageProvider } from '@/context/i18n-context'
import { AuthProvider } from '@/context/auth-context'
import { ProtectedRoute } from '@/components/auth/protected-route'
import { AdminRoute, ManagerRoute } from '@/components/auth/admin-route'
import { AppShell } from '@/components/layout/app-shell'
import DashboardPage from '@/app/dashboard'
import MessengerPage from '@/app/messenger'
import AlertsPage from '@/app/alerts'
import OrdersPage from '@/app/orders'
import CustomersPage from '@/app/customers'
import InventoryPage from '@/app/inventory'
import AnalyticsPage from '@/app/analytics'
import PagesPage from '@/app/pages'
import UsersPage from '@/app/users'
import SettingsPage from '@/app/settings'
import DatabasePage from '@/app/database'
import MapPage from '@/app/map'
import LoginPage from '@/app/login'
import SignUpPage from '@/app/signup'
import VerifyEmailPage from '@/app/verify-email'
import ForgotPasswordPage from '@/app/forgot-password'
import ResetPasswordPage from '@/app/reset-password'
import PrivacyPage from '@/app/privacy'
import DataDeletionPage from '@/app/data-deletion'
import '@/styles/globals.css'

// Restore theme: 'light' | 'dark' | 'cafe' | 'cafe-dark' | 'sakura' | 'sakura-dark' | 'system'
const stored = localStorage.getItem('vario-theme')
const root = document.documentElement
if (stored === 'dark') root.classList.add('dark')
else if (stored === 'cafe') root.classList.add('theme-cafe')
else if (stored === 'cafe-dark') root.classList.add('theme-cafe', 'dark')
else if (stored === 'sakura') root.classList.add('theme-sakura')
else if (stored === 'sakura-dark') root.classList.add('theme-sakura', 'dark')
else if (!stored && window.matchMedia('(prefers-color-scheme: dark)').matches) root.classList.add('dark')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <LanguageProvider>
      <AuthProvider>
      <DataProvider>
      <Routes>
        <Route path="/privacy"         element={<PrivacyPage />} />
        <Route path="/data-deletion"   element={<DataDeletionPage />} />
        <Route path="/login"           element={<LoginPage />} />
        <Route path="/signup"          element={<SignUpPage />} />
        <Route path="/verify-email"    element={<VerifyEmailPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password"  element={<ResetPasswordPage />} />
        <Route element={<ProtectedRoute><AppShell /></ProtectedRoute>}>
          <Route path="/"           element={<DashboardPage />} />
          <Route path="/messenger"  element={<MessengerPage />} />
          <Route path="/alerts"     element={<AlertsPage />} />
          <Route path="/orders"     element={<OrdersPage />} />
          <Route path="/map"        element={<MapPage />} />
          <Route path="/customers"  element={<CustomersPage />} />
          <Route path="/analytics"  element={<AnalyticsPage />} />
          <Route path="/inventory"  element={<InventoryPage />} />
          <Route path="/pages"      element={<PagesPage />} />
          <Route path="/users"      element={<ManagerRoute><UsersPage /></ManagerRoute>} />
          <Route path="/database"   element={<AdminRoute><DatabasePage /></AdminRoute>} />
          <Route path="/settings"   element={<SettingsPage />} />
          <Route path="*"           element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
      </DataProvider>
      </AuthProvider>
      </LanguageProvider>
    </BrowserRouter>
  </StrictMode>,
)
