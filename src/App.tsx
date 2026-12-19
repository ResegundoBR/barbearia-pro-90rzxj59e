import { useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { ThemeProvider } from '@/components/ThemeProvider'
import { Toaster } from '@/components/ui/toaster'
import './overrides.css'
import { Toaster as Sonner } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'

import Layout from './components/Layout'
import { AuthProvider, useAuth } from '@/hooks/use-auth'
import { usePermissions } from '@/hooks/use-permissions'
import { useOrgPlan, modulesForPlan } from '@/hooks/use-org-plan'
import { PlanBlocked } from '@/components/PlanBlocked'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { toast } from 'sonner'

import Login from './pages/Login'
import RecuperarSenha from './pages/RecuperarSenha'
import ResetPassword from './pages/ResetPassword'
import Index from './pages/Index'
import Agenda from './pages/Agenda'
import Fila from './pages/Fila'
import Clientes from './pages/Clientes'
import ClienteDetail from './pages/ClienteDetail'
import Estoque from './pages/Estoque'
import Checkout from './pages/Checkout'
import Staff from './pages/Staff'
import Settings from './pages/Settings'
import UsersPage from './pages/Users'
import Financeiro from './pages/Financeiro'
import ProdutosCategorias from './pages/ProdutosCategorias'
import Fornecedores from './pages/Fornecedores'
import FornecedorDetail from './pages/FornecedorDetail'
import NotFound from './pages/NotFound'
import NovaBarbearia from './pages/NovaBarbearia'

function LoadingFallback() {
  return (
    <div className="h-[100dvh] w-screen flex flex-col items-center justify-center bg-background">
      <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary mb-4"></div>
      <p className="text-muted-foreground font-medium">Carregando...</p>
    </div>
  )
}

function PageLoadingFallback() {
  return (
    <div className="h-full w-full flex flex-col items-center justify-center min-h-[50vh]">
      <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mb-4"></div>
    </div>
  )
}

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, loading } = useAuth()

  if (loading) {
    return <LoadingFallback />
  }

  if (!isAuthenticated) {
    return <Navigate to="/" replace />
  }

  return <>{children}</>
}

function RouteGuard({ module, children }: { module: string; children: React.ReactNode }) {
  const { hasAccess, isAdmin, loadingPerms } = usePermissions()
  const { plan, loadingPlan } = useOrgPlan()
  const planAllows = !plan || modulesForPlan(plan).includes(module)

  useEffect(() => {
    document.body.classList.add(`page-${module}`)
    return () => {
      document.body.classList.remove(`page-${module}`)
    }
  }, [module])

  if ((loadingPerms && !isAdmin) || loadingPlan) {
    return <PageLoadingFallback />
  }

  // Bloqueio por PLANO da organização: vale para todos (inclusive Admin/dono),
  // exceto Configurações — é lá que o dono troca o plano.
  if (!planAllows && module !== 'settings') {
    return <PlanBlocked />
  }

  if (!isAdmin && !hasAccess(module)) {
    setTimeout(() => {
      toast.error('Acesso Negado', {
        description: 'Você não tem permissão para acessar esta página.',
      })
    }, 100)
    return <Navigate to="/dashboard" replace />
  }

  return <ErrorBoundary>{children}</ErrorBoundary>
}

function PublicRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, loading } = useAuth()

  if (loading) {
    return <LoadingFallback />
  }

  if (isAuthenticated) {
    return <Navigate to="/dashboard" replace />
  }

  return <>{children}</>
}

const App = () => (
  <ErrorBoundary>
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <TooltipProvider>
            <Toaster />
            <Sonner />
            <Routes>
              <Route
                path="/"
                element={
                  <PublicRoute>
                    <Login />
                  </PublicRoute>
                }
              />
              <Route
                path="/recuperar-senha"
                element={
                  <PublicRoute>
                    <RecuperarSenha />
                  </PublicRoute>
                }
              />
              <Route path="/reset-password" element={<ResetPassword />} />

              <Route
                element={
                  <ProtectedRoute>
                    <Layout />
                  </ProtectedRoute>
                }
              >
                <Route
                  path="/dashboard"
                  element={
                    <ErrorBoundary>
                      <Index />
                    </ErrorBoundary>
                  }
                />
                <Route
                  path="/agenda"
                  element={
                    <RouteGuard module="agenda">
                      <Agenda />
                    </RouteGuard>
                  }
                />
                <Route
                  path="/fila"
                  element={
                    <RouteGuard module="agenda">
                      <Fila />
                    </RouteGuard>
                  }
                />
                <Route
                  path="/clientes"
                  element={
                    <RouteGuard module="clientes">
                      <Clientes />
                    </RouteGuard>
                  }
                />
                <Route
                  path="/clientes/:id"
                  element={
                    <RouteGuard module="clientes">
                      <ClienteDetail />
                    </RouteGuard>
                  }
                />
                <Route
                  path="/estoque"
                  element={
                    <RouteGuard module="estoque">
                      <Estoque />
                    </RouteGuard>
                  }
                />
                <Route
                  path="/staff"
                  element={
                    <RouteGuard module="staff">
                      <Staff />
                    </RouteGuard>
                  }
                />
                <Route
                  path="/financeiro"
                  element={
                    <RouteGuard module="financeiro">
                      <Financeiro />
                    </RouteGuard>
                  }
                />
                <Route
                  path="/checkout"
                  element={
                    <RouteGuard module="checkout">
                      <Checkout />
                    </RouteGuard>
                  }
                />
                <Route
                  path="/produtos"
                  element={
                    <RouteGuard module="produtos">
                      <ProdutosCategorias />
                    </RouteGuard>
                  }
                />
                <Route
                  path="/fornecedores"
                  element={
                    <RouteGuard module="fornecedores">
                      <Fornecedores />
                    </RouteGuard>
                  }
                />
                <Route
                  path="/fornecedores/:id"
                  element={
                    <RouteGuard module="fornecedores">
                      <FornecedorDetail />
                    </RouteGuard>
                  }
                />
                <Route
                  path="/settings"
                  element={
                    <RouteGuard module="settings">
                      <Settings />
                    </RouteGuard>
                  }
                />
                <Route
                  path="/users"
                  element={
                    <RouteGuard module="users">
                      <UsersPage />
                    </RouteGuard>
                  }
                />
                <Route
                  path="/nova-barbearia"
                  element={
                    <RouteGuard module="settings">
                      <NovaBarbearia />
                    </RouteGuard>
                  }
                />
              </Route>

              <Route path="*" element={<NotFound />} />
            </Routes>
          </TooltipProvider>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  </ErrorBoundary>
)

export default App
