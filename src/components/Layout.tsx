import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  CalendarDays,
  Users,
  Package,
  BadgeDollarSign,
  UserCircle,
  Settings,
  LogOut,
  ShoppingBag,
  Wallet,
  Truck,
  Menu,
  ListOrdered,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react'
import {
  SidebarProvider,
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarHeader,
  SidebarInset,
  SidebarFooter,
} from '@/components/ui/sidebar'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Sheet, SheetContent, SheetTrigger, SheetClose, SheetTitle } from '@/components/ui/sheet'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import { cn } from '@/lib/utils'
import { useAuth } from '@/hooks/use-auth'
import { usePermissions } from '@/hooks/use-permissions'
import { useOrgPlan, modulesForPlan } from '@/hooks/use-org-plan'
import { PLAN_LABELS, type OrgPlan } from '@/lib/plan'
import pb from '@/lib/pocketbase/client'
import { useState, useEffect } from 'react'
import { useToast } from '@/hooks/use-toast'
import { Label } from '@/components/ui/label'
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar'
import { ThemeSelector } from '@/components/ThemeSelector'
import { useOnboarding } from '@/hooks/use-onboarding'
import { OnboardingWizard } from '@/components/onboarding/OnboardingWizard'
import { OnboardingMenuItem } from '@/components/onboarding/OnboardingMenuItem'

export default function Layout() {
  const location = useLocation()
  const navigate = useNavigate()
  const { user, signOut } = useAuth()

  const [logoUrl, setLogoUrl] = useState('')
  const [businessName, setBusinessName] = useState('')
  const [organization, setOrganization] = useState<any>(null)

  const { hasAccess, isAdmin } = usePermissions()
  const { plan, loadingPlan } = useOrgPlan()
  const onboarding = useOnboarding()
  const canAccessSettings = isAdmin || hasAccess('settings')
  const planAllows = (module: string) =>
    !plan || plan === 'completo' || modulesForPlan(plan).includes(module)

  const [isProfileOpen, setIsProfileOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('sidebar-collapsed') === '1'
    } catch {
      return false
    }
  })
  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      try {
        localStorage.setItem('sidebar-collapsed', prev ? '0' : '1')
      } catch {
        /* ignora storage indisponível */
      }
      return !prev
    })
  }
  // Atalho de teclado para recolher/expandir a lateral (desktop): Ctrl+B
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'b') {
        e.preventDefault()
        toggleCollapsed()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const [profileForm, setProfileForm] = useState({
    name: '',
    surname: '',
    whatsapp: '',
    oldPassword: '',
    password: '',
    passwordConfirm: '',
  })
  const { toast } = useToast()

  useEffect(() => {
    if (user) {
      setProfileForm({
        name: user.name || '',
        surname: user.surname || '',
        whatsapp: user.whatsapp || '',
        oldPassword: '',
        password: '',
        passwordConfirm: '',
      })
    }
  }, [user])

  const handleSaveProfile = async () => {
    if (profileForm.password && profileForm.password !== profileForm.passwordConfirm) {
      toast({ title: 'As senhas não coincidem', variant: 'destructive' })
      return
    }
    if ((profileForm.password || profileForm.oldPassword) && !profileForm.oldPassword) {
      toast({ title: 'Senha atual é obrigatória para alterar a senha', variant: 'destructive' })
      return
    }

    try {
      const data: any = {
        name: profileForm.name,
        surname: profileForm.surname,
        whatsapp: profileForm.whatsapp,
      }
      if (profileForm.password) {
        data.oldPassword = profileForm.oldPassword
        data.password = profileForm.password
        data.passwordConfirm = profileForm.passwordConfirm
      }

      await pb.collection('users').update(user.id, data)
      toast({ title: 'Perfil atualizado com sucesso!' })
      setIsProfileOpen(false)
    } catch (err: any) {
      toast({ title: 'Erro ao atualizar perfil', description: err.message, variant: 'destructive' })
    }
  }

  const allNavItems = [
    { id: 'dashboard', title: 'Torre de Controle', url: '/dashboard', icon: LayoutDashboard },
    { id: 'agenda', title: 'Agenda', url: '/agenda', icon: CalendarDays },
    { id: 'fila', title: 'Fila de Atendimento', url: '/fila', icon: ListOrdered },
    { id: 'clientes', title: 'Clientes', url: '/clientes', icon: Users },
    { id: 'estoque', title: 'Serviços & Pacotes', url: '/estoque', icon: Package },
    {
      id: 'produtos',
      title: 'Produtos',
      url: '/produtos',
      icon: ShoppingBag,
    },
    { id: 'fornecedores', title: 'Compras/Fornec.', url: '/fornecedores', icon: Truck },
    { id: 'staff', title: 'Equipe & Comissões', url: '/staff', icon: Users },
    { id: 'checkout', title: 'Checkout (POS)', url: '/checkout', icon: BadgeDollarSign },
    { id: 'financeiro', title: 'Financeiro', url: '/financeiro', icon: Wallet },
    { id: 'users', title: 'Usuários e Acessos', url: '/users', icon: UserCircle },
    { id: 'settings', title: 'Configurações', url: '/settings', icon: Settings },
  ]

  const navItems = allNavItems.filter(
    (item) =>
      planAllows(item.id) &&
      (hasAccess(item.id) || isAdmin || (item.id === 'fila' && hasAccess('agenda'))),
  )

  const currentPlan = user?.plan || 'Free'

  const handleSignOut = () => {
    signOut()
    navigate('/')
  }

  const loadLogo = async () => {
    try {
      const orgFilter = user?.organization_id ? `organization_id="${user.organization_id}"` : ''
      const filterStr = orgFilter
        ? `(key="logo" || key="business_name") && ${orgFilter}`
        : 'key="logo" || key="business_name"'
      const records = await pb.collection('settings').getFullList({ filter: filterStr })

      const logoRec = records.find((r) => r.key === 'logo')
      const nameRec = records.find((r) => r.key === 'business_name')

      if (logoRec && logoRec.logo) {
        setLogoUrl(pb.files.getURL(logoRec, logoRec.logo))
      }
      if (nameRec && nameRec.value?.name) {
        setBusinessName(nameRec.value.name)
      } else {
        setBusinessName('')
      }
    } catch {
      /* intentionally ignored */
    }
  }

  useEffect(() => {
    if (user) {
      if (user.organization_id) {
        pb.collection('organizations')
          .getOne(user.organization_id)
          .then(setOrganization)
          .catch(console.error)
      }
    }
    loadLogo()
    window.addEventListener('logo-updated', loadLogo)
    return () => window.removeEventListener('logo-updated', loadLogo)
  }, [user])

  const orgName = organization?.name || ''
  const isLab =
    orgName.toLowerCase().includes('laboratório') || orgName.toLowerCase().includes('laboratorio')

  const organizationBadge = organization && !businessName && (
    <span
      className={cn(
        'text-[10px] font-bold px-2 py-0.5 rounded-md uppercase tracking-wider whitespace-nowrap',
        isLab ? 'bg-primary text-primary-foreground' : 'bg-primary/10 text-primary',
      )}
    >
      {isLab ? 'LABORATÓRIO' : orgName}
    </span>
  )

  return (
    <SidebarProvider open={!collapsed} onOpenChange={(o) => o === false && toggleCollapsed()}>
      <Sidebar variant="inset" collapsible="icon" className="hidden md:flex">
        <SidebarHeader
          className={cn('p-4 flex flex-col items-start gap-1', collapsed && 'items-center px-2')}
        >
          <div className="flex flex-row items-center gap-3">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={businessName || 'Barbearia Pro'}
                className="h-10 max-w-[200px] object-contain drop-shadow-md"
              />
            ) : (
              !collapsed && (
                <span className="text-xl font-bold tracking-tight text-primary">BARBEARIA PRO</span>
              )
            )}
          </div>
          {businessName && !collapsed && (
            <div className="text-sm font-semibold text-muted-foreground mt-1 tracking-wide">
              {businessName}
            </div>
          )}
          {!collapsed && (
            <div className="flex items-center gap-2 flex-wrap">
              {organizationBadge}
              <span
                className={cn(
                  'text-[10px] font-bold px-2 py-0.5 rounded-md uppercase tracking-wider border',
                  plan === 'simples'
                    ? 'border-amber-500/40 text-amber-600 dark:text-amber-400'
                    : 'border-emerald-500/40 text-emerald-600 dark:text-emerald-400',
                )}
              >
                {loadingPlan ? '…' : plan === 'simples' ? 'PLANO SIMPLES' : 'PLANO COMPLETO'}
              </span>
            </div>
          )}
          {collapsed && (
            <span
              className={cn(
                'size-2 rounded-full',
                plan === 'simples' ? 'bg-amber-500' : 'bg-emerald-500',
              )}
              aria-label={
                loadingPlan
                  ? 'Carregando plano'
                  : `Plano ${plan === 'simples' ? 'Simples' : 'Completo'}`
              }
              title={
                loadingPlan ? 'Carregando…' : `Plano ${plan === 'simples' ? 'Simples' : 'Completo'}`
              }
            />
          )}
        </SidebarHeader>

        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupContent>
              <SidebarMenu>
                <OnboardingMenuItem visible={onboarding.showBadge} variant="sidebar" />
                {navItems.map((item) => {
                  const isActive =
                    location.pathname === item.url ||
                    (item.url !== '/' && location.pathname.startsWith(item.url))
                  return (
                    <SidebarMenuItem key={item.title}>
                      <SidebarMenuButton asChild isActive={isActive} tooltip={item.title}>
                        <Link to={item.url}>
                          <item.icon />
                          <span>{item.title}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  )
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>

        <SidebarFooter className="border-t border-sidebar-border p-3 md:p-3 flex flex-col gap-3">
          <div className={cn('flex items-center gap-2', collapsed && 'flex-col gap-2')}>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant="ghost"
                  size="icon"
                  className="shrink-0 min-h-[44px] min-w-[44px] md:size-8 md:min-h-0 text-muted-foreground hover:text-foreground"
                  onClick={toggleCollapsed}
                  aria-label={collapsed ? 'Expandir o Menu' : 'Recolher o Menu'}
                >
                  {collapsed ? (
                    <PanelLeftOpen className="size-4" />
                  ) : (
                    <PanelLeftClose className="size-4" />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent side="right">
                {collapsed ? 'Expandir o Menu' : 'Recolher o Menu'}
              </TooltipContent>
            </Tooltip>
            <ThemeSelector className={cn('flex-1 justify-center', collapsed && 'flex-col')} />
          </div>
          {user && !collapsed && (
            <div className="flex items-center gap-3">
              <Avatar className="h-9 w-9 shrink-0">
                <AvatarImage
                  src={user.avatar ? pb.files.getURL(user, user.avatar) : undefined}
                  alt={user.name}
                />
                <AvatarFallback className="bg-primary/10 text-primary font-bold">
                  {(user.name?.charAt(0) || 'U').toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div className="flex flex-col overflow-hidden">
                <span className="text-sm font-medium truncate">
                  {user.name} {user.surname}
                </span>
                <span className="text-xs text-muted-foreground truncate">
                  {user.email || user.access_level}
                </span>
              </div>
            </div>
          )}
          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                onClick={handleSignOut}
                tooltip="Sair"
                className="text-destructive hover:bg-destructive/10 hover:text-destructive"
              >
                <LogOut />
                <span>Sair</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarFooter>
      </Sidebar>

      <SidebarInset className="h-[100dvh] flex flex-col overflow-hidden">
        {/* Barra superior removida: o conteúdo sobe e ocupa essa altura. */}
        <div className="md:hidden flex items-center p-3 border-b border-border">
          <Sheet>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="-ml-2 min-h-[44px] min-w-[44px]"
                aria-label="Abrir menu"
              >
                <Menu className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent
              side="left"
              className="w-[280px] p-0 flex flex-col"
              aria-describedby={undefined}
            >
              <SheetTitle className="sr-only">Menu</SheetTitle>
              <div className="p-4 border-b flex flex-col items-start gap-1">
                <div className="flex items-center gap-3">
                  {logoUrl ? (
                    <img
                      src={logoUrl}
                      alt={businessName || 'Barbearia Pro'}
                      className="h-8 max-w-[150px] object-contain drop-shadow-md"
                    />
                  ) : (
                    <span className="font-bold tracking-tight text-primary">BARBEARIA PRO</span>
                  )}
                </div>
                {businessName && (
                  <div className="text-sm font-semibold text-muted-foreground mt-1">
                    {businessName}
                  </div>
                )}
                {organization && !businessName && (
                  <div className="flex items-center">{organizationBadge}</div>
                )}
              </div>

              <ScrollArea className="flex-1">
                <div className="flex flex-col gap-1 p-2">
                  <OnboardingMenuItem visible={onboarding.showBadge} variant="sheet" />
                  {navItems.map((item) => {
                    const isActive =
                      location.pathname === item.url ||
                      (item.url !== '/' && location.pathname.startsWith(item.url))
                    return (
                      <SheetClose asChild key={item.title}>
                        <Link
                          to={item.url}
                          className={cn(
                            'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                            isActive
                              ? 'bg-primary/10 text-primary'
                              : 'hover:bg-muted text-muted-foreground',
                          )}
                        >
                          <item.icon className="size-4" />
                          {item.title}
                        </Link>
                      </SheetClose>
                    )
                  })}
                </div>
              </ScrollArea>

              <div className="p-4 border-t flex flex-col gap-4">
                {user && (
                  <div className="flex items-center gap-3">
                    <Avatar className="h-9 w-9">
                      <AvatarImage
                        src={user.avatar ? pb.files.getURL(user, user.avatar) : undefined}
                        alt={user.name}
                      />
                      <AvatarFallback className="bg-primary/10 text-primary font-bold">
                        {(user.name?.charAt(0) || 'U').toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex flex-col overflow-hidden">
                      <span className="text-sm font-medium truncate">
                        {user.name} {user.surname}
                      </span>
                      <span className="text-xs text-muted-foreground truncate">
                        {user.email || user.access_level}
                      </span>
                    </div>
                  </div>
                )}
                <div className="flex items-center justify-between gap-2">
                  <Button
                    variant="ghost"
                    className="flex-1 justify-start text-destructive hover:bg-destructive/10 hover:text-destructive"
                    onClick={handleSignOut}
                  >
                    <LogOut className="size-4 mr-2" />
                    Sair
                  </Button>
                  <ThemeSelector />
                </div>
              </div>
            </SheetContent>
          </Sheet>
          <div className="flex items-center gap-2 min-w-0">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={businessName || 'Barbearia Pro'}
                className="h-7 max-w-[120px] object-contain drop-shadow-md"
              />
            ) : (
              <span className="text-base font-bold tracking-tight text-primary">BARBEARIA PRO</span>
            )}
            {businessName && (
              <span className="text-sm font-semibold text-muted-foreground truncate">
                {businessName}
              </span>
            )}
          </div>
          <span className="ml-auto text-xs border border-primary/20 px-1.5 py-0.5 rounded-md bg-primary/5">
            {loadingPlan ? '…' : PLAN_LABELS[(plan || 'completo') as OrgPlan]}
          </span>
        </div>

        <Dialog open={isProfileOpen} onOpenChange={setIsProfileOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Meu Perfil</DialogTitle>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Nome</Label>
                  <Input
                    value={profileForm.name}
                    onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label>Sobrenome</Label>
                  <Input
                    value={profileForm.surname}
                    onChange={(e) => setProfileForm({ ...profileForm, surname: e.target.value })}
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label>WhatsApp</Label>
                <Input
                  value={profileForm.whatsapp}
                  onChange={(e) => setProfileForm({ ...profileForm, whatsapp: e.target.value })}
                  placeholder="(00) 00000-0000"
                />
              </div>

              <div className="pt-4 border-t space-y-4">
                <h4 className="font-medium text-sm text-muted-foreground">Alterar Senha</h4>
                <div className="space-y-2">
                  <Label>Senha Atual</Label>
                  <Input
                    type="password"
                    value={profileForm.oldPassword}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, oldPassword: e.target.value })
                    }
                    placeholder="Obrigatório para alterar senha"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Nova Senha</Label>
                    <Input
                      type="password"
                      value={profileForm.password}
                      onChange={(e) => setProfileForm({ ...profileForm, password: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Confirmar Nova Senha</Label>
                    <Input
                      type="password"
                      value={profileForm.passwordConfirm}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, passwordConfirm: e.target.value })
                      }
                    />
                  </div>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setIsProfileOpen(false)}>
                Cancelar
              </Button>
              <Button onClick={handleSaveProfile}>Salvar</Button>
            </div>
          </DialogContent>
        </Dialog>

        <OnboardingWizard onboarding={onboarding} />

        <main className="flex-1 overflow-x-hidden overflow-y-auto p-4 md:p-6 pb-safe animate-fade-in w-full max-w-full">
          <Outlet />
        </main>
      </SidebarInset>
    </SidebarProvider>
  )
}
