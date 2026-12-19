import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Card, CardContent } from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Switch } from '@/components/ui/switch'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { UserPlus, Edit, Eye, ChevronDown, Loader2 } from 'lucide-react'
import {
  getClients,
  getClientsPaginated,
  createClient,
  updateClient,
  getBarbers,
} from '@/services/api'
import { useIsMobile } from '@/hooks/use-mobile'
import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from '@/components/ui/drawer'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { RankingDashboard } from '@/components/RankingDashboard'
import { useToast } from '@/hooks/use-toast'
import { useRealtime } from '@/hooks/use-realtime'
import { useAuth } from '@/hooks/use-auth'
import { usePermissions } from '@/hooks/use-permissions'
import { useOrgPlan } from '@/hooks/use-org-plan'
import { cn, getContrastColor } from '@/lib/utils'

const applyPhoneMask = (v: string) => {
  if (!v) return ''
  let val = v.replace(/\D/g, '')
  if (val.length > 11) val = val.slice(0, 11)
  if (val.length > 10) return val.replace(/^(\d{2})(\d{5})(\d{4}).*/, '($1) $2-$3')
  if (val.length > 5) return val.replace(/^(\d{2})(\d{4})(\d{0,4}).*/, '($1) $2-$3')
  if (val.length > 2) return val.replace(/^(\d{2})(\d{0,5})/, '($1) $2')
  return val
}

const defForm = {
  name: '',
  surname: '',
  phone: '',
  phone_secondary: '',
  email: '',
  birthday: '',
  location_type: 'nearby',
  is_active: true,
  preferred_barber_id: '',
}

export default function Clientes() {
  const { user } = useAuth()
  const { hasAccess } = usePermissions()
  const { plan } = useOrgPlan()
  const planAllowsRanking = !plan || plan === 'completo'
  const [clients, setClients] = useState<any[]>([])
  const [barbers, setBarbers] = useState<any[]>([])
  const [isOpen, setIsOpen] = useState(false)
  const [formData, setFormData] = useState<any>(defForm)
  const [editingId, setEditingId] = useState<string | null>(null)
  const { toast } = useToast()
  const isMobile = useIsMobile()
  const [isBarberDrawerOpen, setIsBarberDrawerOpen] = useState(false)

  // Paginação mobile
  const [mobilePage, setMobilePage] = useState(1)
  const [hasMoreMobile, setHasMoreMobile] = useState(false)
  const [isLoadingMore, setIsLoadingMore] = useState(false)

  const loadData = async () => {
    if (isMobile) {
      setMobilePage(1)
      const [clientRes, barberRes] = await Promise.all([getClientsPaginated(1, 50), getBarbers()])
      setClients(clientRes.items)
      setHasMoreMobile(clientRes.page < clientRes.totalPages)
      setBarbers(barberRes)
    } else {
      setClients(await getClients())
      setBarbers(await getBarbers())
    }
  }

  const loadMoreMobile = async () => {
    if (isLoadingMore || !hasMoreMobile) return
    setIsLoadingMore(true)
    try {
      const nextPage = mobilePage + 1
      const res = await getClientsPaginated(nextPage, 50)
      setClients((prev) => [...prev, ...res.items])
      setMobilePage(nextPage)
      setHasMoreMobile(res.page < res.totalPages)
    } catch (err) {
      console.error('Erro ao carregar mais clientes:', err)
    } finally {
      setIsLoadingMore(false)
    }
  }

  useEffect(() => {
    loadData()
  }, [isMobile])
  useRealtime('clients', loadData)

  const loggedInBarber = barbers.find((b) => b.user_id === user?.id || b.name === user?.name)

  const openEdit = (c: any) => {
    setFormData({
      ...c,
      is_active: c.is_active ?? true,
      phone_secondary: c.phone_secondary || '',
      preferred_barber_id: c.preferred_barber_id || '',
    })
    setEditingId(c.id)
    setIsOpen(true)
  }

  const openNew = () => {
    setFormData(defForm)
    setEditingId(null)
    setIsOpen(true)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const payload = { ...formData }
      if (!editingId && loggedInBarber) {
        payload.created_by_id = loggedInBarber.id
      }

      if (!payload.preferred_barber_id || payload.preferred_barber_id === 'none') {
        payload.preferred_barber_id = ''
      }

      if (user?.organization_id) {
        payload.organization_id = user.organization_id
      }

      if (editingId) await updateClient(editingId, payload)
      else await createClient(payload)
      toast({ title: editingId ? 'Cliente atualizado!' : 'Cliente cadastrado com sucesso!' })
      setIsOpen(false)
    } catch (err) {
      toast({ title: 'Erro ao salvar', variant: 'destructive' })
    }
  }

  const toggleActive = async (id: string, current: boolean) => {
    await updateClient(id, { is_active: !current })
  }

  const [searchQuery, setSearchQuery] = useState('')
  const [barberFilter, setBarberFilter] = useState('all')

  // Se estiver no mobile e o usuário pesquisar por algo que não está na página atual, permitir busca
  useEffect(() => {
    if (!isMobile) return
    if (!searchQuery.trim()) {
      // Quando limpa busca, reseta para paginação normal
      loadData()
      return
    }

    const timer = setTimeout(async () => {
      try {
        const cleanQuery = searchQuery.trim().replace(/['"]/g, '')
        const filterStr = `(name ~ "${cleanQuery}" || surname ~ "${cleanQuery}" || phone ~ "${cleanQuery}")`
        const res = await getClientsPaginated(1, 50, filterStr)
        setClients(res.items)
        setMobilePage(1)
        setHasMoreMobile(res.page < res.totalPages)
      } catch (err) {
        console.error('Erro na busca mobile:', err)
      }
    }, 300)

    return () => clearTimeout(timer)
  }, [searchQuery, isMobile])

  const filteredClients = clients.filter((c) => {
    const matchesSearch =
      !searchQuery ||
      `${c.name} ${c.surname || ''}`.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (c.phone && c.phone.includes(searchQuery))
    const matchesBarber = barberFilter === 'all' || c.preferred_barber_id === barberFilter
    return matchesSearch && matchesBarber
  })

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-20 md:pb-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Clientes (CRM)</h2>
          <p className="text-muted-foreground">Gerencie seus clientes e acompanhe histórico.</p>
        </div>
        {hasAccess('action_delete') && (
          <Button onClick={openNew} className="gap-2">
            <UserPlus className="size-4" /> Novo Cliente
          </Button>
        )}
      </div>

      <Tabs defaultValue="lista">
        <TabsList className="mb-4">
          <TabsTrigger value="lista">Lista de Clientes</TabsTrigger>
          {(user?.access_level === 'Admin' || user?.access_level === 'Socio') &&
            planAllowsRanking && <TabsTrigger value="ranking">Fidelidade e Rankings</TabsTrigger>}
        </TabsList>
        <TabsContent value="lista" className="space-y-4 mt-0">
          <div className="flex flex-col sm:flex-row items-center gap-4 mb-4">
            <Input
              placeholder="Buscar por nome ou telefone..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full sm:max-w-sm"
            />
            <Select value={barberFilter} onValueChange={setBarberFilter}>
              <SelectTrigger className="w-full sm:max-w-[250px]">
                <SelectValue placeholder="Todos os profissionais" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos os profissionais</SelectItem>
                {barbers.map((b) => (
                  <SelectItem key={b.id} value={b.id}>
                    {b.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <Dialog open={isOpen} onOpenChange={setIsOpen}>
            <DialogContent
              className={cn(
                'max-w-2xl',
                isMobile && 'max-w-[calc(100vw-1.5rem)] max-h-[90vh] overflow-y-auto',
              )}
            >
              <DialogHeader>
                <DialogTitle>{editingId ? 'Editar Cliente' : 'Cadastrar Cliente'}</DialogTitle>
              </DialogHeader>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div
                  className={cn(
                    'grid gap-4',
                    isMobile ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2',
                  )}
                >
                  <div className="space-y-2">
                    <Label>Nome</Label>
                    <Input
                      required
                      className="min-h-[44px]"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Sobrenome</Label>
                    <Input
                      className="min-h-[44px]"
                      value={formData.surname}
                      onChange={(e) => setFormData({ ...formData, surname: e.target.value })}
                    />
                  </div>
                </div>

                <div
                  className={cn(
                    'grid gap-4',
                    isMobile ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2',
                  )}
                >
                  <div className="space-y-2">
                    <Label>Celular Principal</Label>
                    <Input
                      required
                      className="min-h-[44px]"
                      value={formData.phone}
                      onChange={(e) =>
                        setFormData({ ...formData, phone: applyPhoneMask(e.target.value) })
                      }
                      placeholder="(00) 00000-0000"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Celular Secundário</Label>
                    <Input
                      className="min-h-[44px]"
                      value={formData.phone_secondary}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          phone_secondary: applyPhoneMask(e.target.value),
                        })
                      }
                      placeholder="(00) 00000-0000"
                    />
                  </div>
                </div>

                <div
                  className={cn(
                    'grid gap-4',
                    isMobile ? 'grid-cols-1' : 'grid-cols-1 md:grid-cols-2',
                  )}
                >
                  <div className="space-y-2">
                    <Label>Nascimento</Label>
                    <Input
                      type="date"
                      className="min-h-[44px]"
                      value={formData.birthday?.split('T')[0] || ''}
                      onChange={(e) => setFormData({ ...formData, birthday: e.target.value })}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label>Profissional Preferido</Label>
                    {isMobile ? (
                      <Drawer open={isBarberDrawerOpen} onOpenChange={setIsBarberDrawerOpen}>
                        <DrawerTrigger asChild>
                          <Button
                            variant="outline"
                            className="w-full justify-between min-h-[44px] font-normal px-3 py-2"
                            role="combobox"
                          >
                            <span className="truncate">
                              {formData.preferred_barber_id &&
                              formData.preferred_barber_id !== 'none'
                                ? barbers.find((b) => b.id === formData.preferred_barber_id)?.name
                                : 'Nenhum'}
                            </span>
                            <ChevronDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                          </Button>
                        </DrawerTrigger>
                        <DrawerContent>
                          <DrawerHeader className="text-left">
                            <DrawerTitle>Profissional Preferido</DrawerTitle>
                          </DrawerHeader>
                          <div className="p-4 flex flex-col gap-2 max-h-[50vh] overflow-y-auto">
                            <Button
                              type="button"
                              variant={
                                formData.preferred_barber_id === 'none' ||
                                !formData.preferred_barber_id
                                  ? 'default'
                                  : 'outline'
                              }
                              className="justify-start min-h-[44px]"
                              onClick={() => {
                                setFormData({ ...formData, preferred_barber_id: 'none' })
                                setIsBarberDrawerOpen(false)
                              }}
                            >
                              Nenhum
                            </Button>
                            {barbers.map((b) => (
                              <Button
                                key={b.id}
                                type="button"
                                variant={
                                  formData.preferred_barber_id === b.id ? 'default' : 'outline'
                                }
                                className="justify-start min-h-[44px]"
                                onClick={() => {
                                  setFormData({ ...formData, preferred_barber_id: b.id })
                                  setIsBarberDrawerOpen(false)
                                }}
                              >
                                {b.name}
                              </Button>
                            ))}
                          </div>
                        </DrawerContent>
                      </Drawer>
                    ) : (
                      <Select
                        value={formData.preferred_barber_id || 'none'}
                        onValueChange={(v) => setFormData({ ...formData, preferred_barber_id: v })}
                      >
                        <SelectTrigger className="min-h-[44px]">
                          <SelectValue placeholder="Nenhum" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">Nenhum</SelectItem>
                          {barbers.map((b) => (
                            <SelectItem key={b.id} value={b.id}>
                              {b.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Localização</Label>
                  <RadioGroup
                    value={formData.location_type}
                    onValueChange={(v) => setFormData({ ...formData, location_type: v })}
                    className={cn('gap-4 mt-2', isMobile ? 'flex flex-col' : 'flex flex-wrap')}
                  >
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="passage" id="r1" />
                      <Label htmlFor="r1">De Passagem</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="nearby" id="r2" />
                      <Label htmlFor="r2">Mora Perto</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="mora_cidade" id="r4" />
                      <Label htmlFor="r4">Mora Cidade</Label>
                    </div>
                    <div className="flex items-center space-x-2">
                      <RadioGroupItem value="other_city" id="r3" />
                      <Label htmlFor="r3">Outra Cidade</Label>
                    </div>
                  </RadioGroup>
                </div>
                <DialogFooter>
                  <Button type="submit" className="w-full min-h-[44px] mt-4 font-bold">
                    Salvar
                  </Button>
                </DialogFooter>
              </form>
            </DialogContent>
          </Dialog>

          {isMobile ? (
            <div className="space-y-3">
              {filteredClients.length === 0 ? (
                <Card className="shadow-sm border-dashed">
                  <CardContent className="p-8 text-center text-muted-foreground text-sm">
                    Nenhum cliente encontrado.
                  </CardContent>
                </Card>
              ) : (
                filteredClients.map((c) => (
                  <Card
                    key={c.id}
                    className={cn(
                      'shadow-sm border transition-all',
                      c.is_active === false && 'opacity-60 bg-muted/30',
                    )}
                  >
                    <CardContent className="p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h4 className="font-bold text-base leading-tight">
                            {c.name || 'Cliente sem nome'} {c.surname || ''}
                          </h4>
                          <div className="text-xs text-muted-foreground mt-1 flex flex-wrap items-center gap-2">
                            {c.phone && <span className="font-medium">{c.phone}</span>}
                            {c.phone_secondary && (
                              <span className="text-[11px] opacity-75">
                                • {c.phone_secondary} (Sec)
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs text-muted-foreground">
                            {c.is_active !== false ? 'Ativo' : 'Inativo'}
                          </span>
                          <Switch
                            checked={c.is_active !== false}
                            onCheckedChange={() => toggleActive(c.id, c.is_active !== false)}
                            disabled={!hasAccess('action_delete')}
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/50 text-xs">
                        <div className="flex flex-col gap-0.5">
                          {c.expand?.preferred_barber_id && (
                            <div className="flex items-center gap-1">
                              <span className="text-[11px] text-muted-foreground">Atendido:</span>
                              <span
                                className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                                style={{
                                  backgroundColor:
                                    c.expand.preferred_barber_id.color || 'hsl(var(--primary))',
                                  color: getContrastColor(
                                    c.expand.preferred_barber_id.color || 'hsl(var(--primary))',
                                  ),
                                }}
                              >
                                {c.expand.preferred_barber_id.name}
                              </span>
                            </div>
                          )}
                          {c.expand?.created_by_id && (
                            <span className="text-[11px] text-muted-foreground">
                              Cadastrado por: {c.expand.created_by_id.name}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-1.5 ml-auto">
                          {hasAccess('action_delete') && (
                            <Button
                              variant="outline"
                              size="sm"
                              className="h-8 px-2.5 text-xs"
                              onClick={() => openEdit(c)}
                            >
                              <Edit className="size-3.5 mr-1" /> Editar
                            </Button>
                          )}
                          <Button
                            variant="secondary"
                            size="sm"
                            className="h-8 px-2.5 text-xs"
                            asChild
                          >
                            <Link to={`/clientes/${c.id}`}>
                              <Eye className="size-3.5 mr-1" /> Perfil
                            </Link>
                          </Button>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))
              )}

              {hasMoreMobile && (
                <div className="pt-2 text-center">
                  <Button
                    variant="outline"
                    onClick={loadMoreMobile}
                    disabled={isLoadingMore}
                    className="w-full min-h-[44px]"
                  >
                    {isLoadingMore ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Carregando...
                      </>
                    ) : (
                      'Carregar mais clientes'
                    )}
                  </Button>
                </div>
              )}
            </div>
          ) : (
            <Card>
              <CardContent className="p-0 overflow-x-auto">
                <Table className="min-w-[600px]">
                  <TableHeader>
                    <TableRow>
                      <TableHead>Cliente</TableHead>
                      <TableHead>Contatos</TableHead>
                      <TableHead className="text-center">Ativo</TableHead>
                      <TableHead className="text-right">Ações</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {filteredClients.map((c) => (
                      <TableRow key={c.id} className={c.is_active === false ? 'opacity-50' : ''}>
                        <TableCell>
                          <div className="font-medium text-base">
                            {c.name || 'Cliente sem nome'} {c.surname || ''}
                          </div>
                          <div className="text-xs text-muted-foreground mt-1 space-y-0.5">
                            {c.expand?.created_by_id && (
                              <div className="flex items-center gap-1.5 mt-1">
                                <span className="text-xs text-muted-foreground">
                                  Cadastrado por:
                                </span>
                                <span className="font-medium text-xs text-muted-foreground">
                                  {c.expand.created_by_id.name}
                                </span>
                              </div>
                            )}
                            {c.expand?.preferred_barber_id && (
                              <div className="flex items-center gap-1.5 mt-1">
                                <span className="text-xs text-muted-foreground">Atendido por:</span>
                                <span
                                  className="text-[10px] font-bold px-2 py-0.5 rounded-full"
                                  style={{
                                    backgroundColor:
                                      c.expand.preferred_barber_id.color || 'hsl(var(--primary))',
                                    color: getContrastColor(
                                      c.expand.preferred_barber_id.color || 'hsl(var(--primary))',
                                    ),
                                  }}
                                >
                                  {c.expand.preferred_barber_id.name}
                                </span>
                              </div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <div className="space-y-1">
                            <div>{c.phone}</div>
                            {c.phone_secondary && (
                              <div className="text-sm text-muted-foreground">
                                {c.phone_secondary} (Sec)
                              </div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="text-center">
                          <Switch
                            checked={c.is_active !== false}
                            onCheckedChange={() => toggleActive(c.id, c.is_active !== false)}
                            disabled={!hasAccess('action_delete')}
                          />
                        </TableCell>
                        <TableCell className="text-right space-x-2">
                          {hasAccess('action_delete') && (
                            <Button variant="ghost" size="icon" onClick={() => openEdit(c)}>
                              <Edit className="size-4" />
                            </Button>
                          )}
                          <Button variant="ghost" size="icon" asChild>
                            <Link to={`/clientes/${c.id}`}>
                              <Eye className="size-4" />
                            </Link>
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                    {filteredClients.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={4} className="text-center py-6 text-muted-foreground">
                          Nenhum cliente encontrado.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          )}
        </TabsContent>
        {(user?.access_level === 'Admin' || user?.access_level === 'Socio') && (
          <TabsContent value="ranking" className="mt-0">
            <RankingDashboard />
          </TabsContent>
        )}
      </Tabs>
    </div>
  )
}
