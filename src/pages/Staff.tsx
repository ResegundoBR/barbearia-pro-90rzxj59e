import { useEffect, useState, useMemo } from 'react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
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
  DialogDescription,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Plus,
  DollarSign,
  Printer,
  CalendarIcon,
  Trash,
  Wallet,
  Copy,
  CheckCircle2,
  Receipt,
  RefreshCw,
  Edit,
} from 'lucide-react'
import {
  format,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  subDays,
  startOfDay,
  endOfDay,
} from 'date-fns'
import { getBarbers, createBarber, updateBarber } from '@/services/barbers'
import { getErrorMessage } from '@/lib/pocketbase/errors'
import {
  getCommissions,
  getAppointments,
  getProductPurchases,
  getClientPackages,
  getPaymentMethods,
} from '@/services/api'
import { useToast } from '@/hooks/use-toast'
import { usePermissions } from '@/hooks/use-permissions'
import { useRealtime } from '@/hooks/use-realtime'
import pb from '@/lib/pocketbase/client'
import { Badge } from '@/components/ui/badge'
import { Avatar, AvatarImage, AvatarFallback } from '@/components/ui/avatar'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { cn } from '@/lib/utils'
import { Calendar } from '@/components/ui/calendar'
import { Checkbox } from '@/components/ui/checkbox'
import type { DateRange } from 'react-day-picker'

const WEEK_DAYS = [
  { value: 0, label: 'Dom' },
  { value: 1, label: 'Seg' },
  { value: 2, label: 'Ter' },
  { value: 3, label: 'Qua' },
  { value: 4, label: 'Qui' },
  { value: 5, label: 'Sex' },
  { value: 6, label: 'Sáb' },
]

export default function Staff() {
  const { hasAccess } = usePermissions()
  const canEdit = hasAccess('staff_edit')

  const [barbers, setBarbers] = useState<any[]>([])
  const [commissions, setCommissions] = useState<any[]>([])
  const [services, setServices] = useState<any[]>([])
  const [products, setProducts] = useState<any[]>([])
  const [packages, setPackages] = useState<any[]>([])
  const [commissionRules, setCommissionRules] = useState<any[]>([])

  const [dateFilter, setDateFilter] = useState('this_month')
  const [dateRange, setDateRange] = useState<DateRange | undefined>()

  const [bDialog, setBDialog] = useState(false)
  const [selectedBarberDetailed, setSelectedBarberDetailed] = useState<any>(null)
  const [reportItems, setReportItems] = useState<any[]>([])
  const [reportStatusFilter, setReportStatusFilter] = useState('tudo')

  const [paymentMethods, setPaymentMethods] = useState<any[]>([])
  const [ticketItem, setTicketItem] = useState<any>(null)

  const [payDialog, setPayDialog] = useState(false)
  const [barberToPay, setBarberToPay] = useState<any>(null)
  const [pendingCommsToPay, setPendingCommsToPay] = useState<any[]>([])
  const [selectedComms, setSelectedComms] = useState<string[]>([])
  const [paymentMethod, setPaymentMethod] = useState<string>('pix')
  const [isPaying, setIsPaying] = useState(false)
  const [receiptDialog, setReceiptDialog] = useState(false)
  const [paymentReceipt, setPaymentReceipt] = useState<{ url: string; text: string } | null>(null)
  const [paymentReceiptDetails, setPaymentReceiptDetails] = useState<any>(null)
  const [businessName, setBusinessName] = useState('Barbearia Pro')
  const [copied, setCopied] = useState(false)
  const [isReconciling, setIsReconciling] = useState(false)

  const [form, setForm] = useState<any>({
    name: '',
    work_level: 'autonomo',
    work_regime: 'fixed',
    commission_type: 'percentage',
    commission_value: 0,
    color: '#3b82f6',
    payment_schedule_config: {
      frequency: 'semanal',
      cycles: [
        { workDays: [1, 2, 3], paymentDay: 4 },
        { workDays: [4, 5, 6], paymentDay: 1 },
      ],
    },
  })

  const getNextPayDate = (date: Date, config?: any) => {
    const day = date.getDay()
    let frequency = 'semanal'
    let cycles = [
      { workDays: [1, 2, 3], paymentDay: 4 },
      { workDays: [4, 5, 6], paymentDay: 1 },
      { workDays: [0], paymentDay: 1 },
    ]

    if (config && config.cycles && config.cycles.length > 0) {
      frequency = config.frequency || 'semanal'
      cycles = config.cycles
    }

    let activeCycle = cycles.find((c: any) => c.workDays.includes(day))
    if (!activeCycle) {
      activeCycle = { workDays: [day], paymentDay: (day + 7) % 7 || 1 }
    }

    const pDay = activeCycle.paymentDay
    let daysToAdd = (pDay - day + 7) % 7
    if (daysToAdd === 0) daysToAdd = 7

    const d = new Date(date)
    d.setDate(d.getDate() + daysToAdd)

    if (frequency === 'quinzenal') {
      d.setDate(d.getDate() + 7)
    }

    return d
  }

  const { toast } = useToast()

  const loadData = async () => {
    setBarbers(await getBarbers())
    setCommissions(await getCommissions())
    try {
      const orgId = pb.authStore.record?.organization_id
      const f = orgId ? `organization_id='${orgId}'` : ''
      setPaymentMethods(await getPaymentMethods())
      setServices(await pb.collection('services').getFullList({ expand: 'category_id', filter: f }))
      setProducts(await pb.collection('products').getFullList({ expand: 'category_id', filter: f }))
      setPackages(await pb.collection('packages').getFullList({ filter: f }))
      setCommissionRules(await pb.collection('commission_rules').getFullList({ filter: f }))
    } catch {
      /* intentionally ignored */
    }
    try {
      const settings = await pb.collection('settings').getFirstListItem(`key='business_info'`)
      if (settings && settings.value && settings.value.name) {
        setBusinessName(settings.value.name)
      }
    } catch (e) {
      // Ignorar se não houver
    }
  }

  useEffect(() => {
    loadData()
  }, [])

  useRealtime('barbers', loadData)
  useRealtime('commissions', loadData)
  useRealtime('appointments', loadData)
  useRealtime('checkouts', loadData)

  useEffect(() => {
    if (selectedBarberDetailed) {
      openDetailedReport(selectedBarberDetailed)
    }
  }, [commissions, dateFilter, dateRange])

  const getRange = () => {
    const today = new Date()
    switch (dateFilter) {
      case 'this_month':
        return { from: startOfMonth(today), to: endOfMonth(today) }
      case 'this_week':
        return { from: startOfWeek(today), to: endOfWeek(today) }
      case 'last_30':
        return { from: subDays(today, 30), to: endOfDay(today) }
      case 'last_7':
        return { from: subDays(today, 7), to: endOfDay(today) }
      case 'all_time':
        return { from: new Date(0), to: new Date(2100, 1, 1) }
      case 'custom':
        return dateRange && dateRange.from
          ? {
              from: startOfDay(dateRange.from),
              to: dateRange.to ? endOfDay(dateRange.to) : endOfDay(dateRange.from),
            }
          : { from: new Date(0), to: new Date(2100, 1, 1) }
      default:
        return { from: startOfMonth(today), to: endOfMonth(today) }
    }
  }

  const range = getRange()

  const filteredCommissions = commissions.filter((c) => {
    const d = c.date ? new Date(c.date) : new Date(c.created)
    return d >= range.from && d <= range.to
  })

  const getCommissionInfo = (type: string, itemId: string, barberId: string) => {
    let rule = commissionRules.find(
      (r) =>
        r.barber_id === barberId &&
        (r.item_type === type || (type === 'package_sale' && r.item_type === 'package')) &&
        r.item_id === itemId,
    )
    if (!rule)
      rule = commissionRules.find(
        (r) =>
          !r.barber_id &&
          (r.item_type === type || (type === 'package_sale' && r.item_type === 'package')) &&
          r.item_id === itemId,
      )
    if (rule) return { type: rule.type, value: rule.value }

    let svcRate = 0
    let catRate = 0

    if (type === 'service') {
      const svc = services.find((s) => s.id === itemId)
      svcRate = svc?.commission_rate || 0
      catRate = svc?.expand?.category_id?.commission_percentage || 0
    } else if (type === 'product') {
      const prod = products.find((p) => p.id === itemId)
      catRate = prod?.expand?.category_id?.commission_percentage || 0
    } else if (type === 'package' || type === 'package_sale') {
      const pkg = packages.find((p) => p.id === itemId)
      const svc = services.find((s) => s.id === pkg?.service_id)
      svcRate = svc?.commission_rate || 0
      catRate = svc?.expand?.category_id?.commission_percentage || 0
    }

    if (svcRate > 0) return { type: 'percentage', value: svcRate }
    return { type: 'percentage', value: catRate }
  }

  const openDetailedReport = async (b: any) => {
    setSelectedBarberDetailed(b)
    try {
      const apts = await getAppointments(`barber_id='${b.id}' && status='Concluído'`)
      const prods = await getProductPurchases(`barber_id='${b.id}'`)
      const packs = await getClientPackages(`barber_id='${b.id}'`)
      const orgId = pb.authStore.record?.organization_id
      const f = orgId ? `barber_id='${b.id}' && organization_id='${orgId}'` : `barber_id='${b.id}'`
      const checks = await pb
        .collection('checkouts')
        .getFullList({ filter: f, expand: 'client_id' })
        .catch(() => [])

      const currentRange = getRange()
      const matchedComms = commissions.filter((c) => {
        if (c.barber_id !== b.id || c.is_advance) return false
        const d = c.date ? new Date(c.date) : new Date(c.created)
        return d >= currentRange.from && d <= currentRange.to
      })

      matchedComms.forEach((c) => {
        let itemName = typeMap[c.type] || c.type
        let itemPrice = c.gross_amount || 0
        let packageUsed = false
        let cInfo = null

        if (c.appointment_id) {
          const a = apts.find((apt) => apt.id === c.appointment_id)
          if (a) {
            itemName = a.expand?.service_id?.name || 'Serviço'
            if (!itemPrice) itemPrice = a.price || a.expand?.service_id?.price || 0
            packageUsed = !!a.client_package_id
            cInfo = getCommissionInfo('service', a.service_id, b.id)
          }
        } else if (c.product_purchase_id) {
          const p = prods.find((prod) => prod.id === c.product_purchase_id)
          if (p) {
            itemName = p.expand?.product_id?.name || 'Produto'
            if (!itemPrice) itemPrice = p.price_at_sale || 0
            cInfo = getCommissionInfo('product', p.product_id, b.id)
          }
        } else if (c.client_package_id) {
          const pk = packs.find((pack) => pack.id === c.client_package_id)
          if (pk) {
            itemName = pk.expand?.package_id?.name || 'Pacote'
            if (!itemPrice) itemPrice = pk.expand?.package_id?.price || 0
            cInfo = getCommissionInfo('package', pk.package_id, b.id)
          }
        } else if (c.type === 'consumption') {
          itemName = 'Consumo Interno'
          cInfo = { type: 'fixed', value: Math.abs(c.amount) }
        }

        c._itemName = itemName
        c._itemPrice = itemPrice
        c._packageUsed = packageUsed
        c._commissionInfo = cInfo
      })

      const grouped = new Map<string, any[]>()
      const singles: any[] = []

      matchedComms.forEach((c) => {
        if (c.checkout_id) {
          if (!grouped.has(c.checkout_id)) grouped.set(c.checkout_id, [])
          grouped.get(c.checkout_id)!.push(c)
        } else {
          singles.push(c)
        }
      })

      const items: any[] = []

      grouped.forEach((groupComms, checkoutId) => {
        const checkout = checks.find((chk) => chk.id === checkoutId)
        const totalGross = groupComms.reduce((acc, c) => acc + (c.gross_amount || 0), 0)
        const totalComm = groupComms.reduce((acc, c) => acc + (c.amount || 0), 0)
        const clientName = checkout?.expand?.client_id?.name || 'Avulso'
        const date = checkout?.date ? new Date(checkout.date) : new Date(groupComms[0].created)

        const types = new Set(groupComms.map((c) => c.type))
        const itemDesc =
          groupComms.length > 1
            ? `${groupComms.length} Itens (${Array.from(types)
                .map((t) => typeMap[t] || t)
                .join(', ')})`
            : groupComms[0]._itemName

        const allPaid = groupComms.every((c) => c.status === 'paid')
        const somePaid = groupComms.some((c) => c.status === 'paid')
        const status = allPaid ? 'paid' : somePaid ? 'partial' : 'pending'

        items.push({
          id: checkoutId,
          isConsolidated: true,
          checkoutNumber: checkout?.checkout_number,
          checkoutObj: checkout,
          type: 'Pedido',
          client: clientName,
          item: itemDesc,
          date: date,
          time: format(date, 'HH:mm'),
          packageUsed: groupComms.some((c) => c._packageUsed),
          price: checkout?.total_amount !== undefined ? checkout.total_amount : totalGross,
          commission: totalComm,
          dueDate: groupComms[0].due_date ? new Date(groupComms[0].due_date) : null,
          commDate: groupComms[0].date ? new Date(groupComms[0].date) : date,
          commissionObj: groupComms[0],
          basePrice: totalGross,
          comms: groupComms,
          status,
        })
      })

      singles.forEach((c) => {
        let date = c.date ? new Date(c.date) : new Date(c.created)
        let typeStr = typeMap[c.type] || c.type
        if (c.type === 'consumption') typeStr = 'Consumo'
        else if (c.appointment_id) typeStr = 'Serviço'
        else if (c.product_purchase_id) typeStr = 'Produto'
        else if (c.client_package_id) typeStr = 'Pacote'

        let clientName = '-'
        if (c.appointment_id) {
          const a = apts.find((apt) => apt.id === c.appointment_id)
          if (a) clientName = a.expand?.client_id?.name || 'Avulso'
        } else if (c.product_purchase_id) {
          const p = prods.find((prod) => prod.id === c.product_purchase_id)
          if (p) clientName = p.expand?.client_id?.name || 'Avulso'
        } else if (c.client_package_id) {
          const pk = packs.find((pack) => pack.id === c.client_package_id)
          if (pk) clientName = pk.expand?.client_id?.name || 'Avulso'
        }

        items.push({
          id: c.id,
          isConsolidated: false,
          checkoutNumber: null,
          checkoutObj: null,
          type: typeStr,
          client: clientName,
          item: c._itemName,
          date,
          time: format(date, 'HH:mm'),
          packageUsed: c._packageUsed,
          price: c._itemPrice,
          commission: c.amount || 0,
          dueDate: c.due_date ? new Date(c.due_date) : null,
          commDate: c.date ? new Date(c.date) : new Date(c.created),
          commissionObj: c,
          basePrice: c._itemPrice,
          comms: [c],
          status: c.status || 'pending',
        })
      })

      items.sort((a, b) => b.commDate.getTime() - a.commDate.getTime())
      setReportItems(items)
    } catch (e) {
      toast({ title: 'Erro ao carregar detalhes', variant: 'destructive' })
    }
  }

  const displayedReportItems = useMemo(() => {
    return reportItems.filter((item) => {
      if (reportStatusFilter === 'pago') return item.status === 'paid'
      if (reportStatusFilter === 'a_pagar') return item.status !== 'paid'
      return true
    })
  }, [reportItems, reportStatusFilter])

  const reportSummary = useMemo(() => {
    let totalVendas = 0
    let totalPago = 0
    let totalAPagar = 0

    reportItems.forEach((item) => {
      totalVendas += item.price
      if (item.status === 'paid') {
        totalPago += item.commission
      } else if (item.status === 'partial') {
        item.comms.forEach((c: any) => {
          if (c.status === 'paid') totalPago += c.amount || 0
          else totalAPagar += c.amount || 0
        })
      } else {
        totalAPagar += item.commission
      }
    })
    return { totalVendas, totalPago, totalAPagar }
  }, [reportItems])

  const printReport = () => {
    const content = document.getElementById('printable-report')?.innerHTML
    if (!content) return
    const win = window.open('', '', 'width=900,height=650')
    if (win) {
      win.document.write(`
        <html>
          <head>
            <title>Relatório Detalhado de Comissões</title>
            <style>
              body { font-family: sans-serif; padding: 20px; color: #333; }
              table { width: 100%; border-collapse: collapse; margin-top: 20px; font-size: 14px; border: none; }
              th, td { padding: 12px 8px; text-align: left; border: none; }
              th { background-color: #f4f4f4; border: none; }
              .text-right { text-align: right; }
              .font-bold { font-weight: bold; }
              .header { margin-bottom: 20px; border-bottom: 2px solid #eee; padding-bottom: 10px; }
              .summary { display: flex; justify-content: space-between; margin-top: 20px; font-size: 16px; font-weight: bold; }
            </style>
          </head>
          <body>
            <div class="header">
              <h2>Relatório Detalhado - ${selectedBarberDetailed?.name}</h2>
              <p>Comissões Pendentes</p>
              <p>Gerado em: ${new Date().toLocaleString('pt-BR')}</p>
            </div>
            ${content}
          </body>
        </html>
      `)
      win.document.close()
      win.focus()
      setTimeout(() => {
        win.print()
        win.close()
      }, 250)
    }
  }

  const openBarber = () => {
    setForm({
      name: '',
      work_level: 'autonomo',
      work_regime: 'fixed',
      commission_type: 'percentage',
      commission_value: 0,
      color: '#3b82f6',
      payment_schedule_config: {
        frequency: 'semanal',
        cycles: [
          { workDays: [1, 2, 3], paymentDay: 4 },
          { workDays: [4, 5, 6], paymentDay: 1 },
        ],
      },
    })
    setBDialog(true)
  }

  const editBarber = (b: any) => {
    setForm({
      id: b.id,
      name: b.name || '',
      work_level: b.work_level || 'autonomo',
      work_regime: b.work_regime || 'fixed',
      commission_type: b.commission_type || 'percentage',
      commission_value: b.commission_value || 0,
      color: b.color || '#3b82f6',
      payment_schedule_config: b.payment_schedule_config || {
        frequency: 'semanal',
        cycles: [
          { workDays: [1, 2, 3], paymentDay: 4 },
          { workDays: [4, 5, 6], paymentDay: 1 },
        ],
      },
    })
    setBDialog(true)
  }

  const addCycle = () => {
    setForm((prev: any) => ({
      ...prev,
      payment_schedule_config: {
        ...prev.payment_schedule_config,
        cycles: [...(prev.payment_schedule_config?.cycles || []), { workDays: [], paymentDay: 1 }],
      },
    }))
  }

  const removeCycle = (index: number) => {
    const newCycles = [...form.payment_schedule_config.cycles]
    newCycles.splice(index, 1)
    setForm((prev: any) => ({
      ...prev,
      payment_schedule_config: {
        ...prev.payment_schedule_config,
        cycles: newCycles,
      },
    }))
  }

  const updateCycleWorkDays = (index: number, day: number, checked: boolean) => {
    const newCycles = [...form.payment_schedule_config.cycles]
    const cycle = newCycles[index]
    if (checked) {
      cycle.workDays = [...cycle.workDays, day]
    } else {
      cycle.workDays = cycle.workDays.filter((d: number) => d !== day)
    }
    setForm((prev: any) => ({
      ...prev,
      payment_schedule_config: {
        ...prev.payment_schedule_config,
        cycles: newCycles,
      },
    }))
  }

  const updateCyclePaymentDay = (index: number, day: number) => {
    const newCycles = [...form.payment_schedule_config.cycles]
    newCycles[index].paymentDay = day
    setForm((prev: any) => ({
      ...prev,
      payment_schedule_config: {
        ...prev.payment_schedule_config,
        cycles: newCycles,
      },
    }))
  }

  const typeMap: Record<string, string> = {
    service: 'Serviço',
    product: 'Produto',
    package_sale: 'Pacote',
    package: 'Pacote',
    category: 'Categoria',
    consumption: 'Consumo Interno',
  }

  const handleReconcile = async () => {
    setIsReconciling(true)
    try {
      const fromStr = startOfDay(range.from).toISOString().replace('T', ' ')
      const toStr = endOfDay(range.to).toISOString().replace('T', ' ')

      const res = await pb.send('/backend/v1/commissions/reconcile', {
        method: 'POST',
        body: JSON.stringify({ startDate: fromStr, endDate: toStr }),
        headers: { 'Content-Type': 'application/json' },
      })
      toast({
        title: 'Reconciliação concluída',
        description: `Foram geradas ${res.createdCount} e atualizadas ${res.updatedCount} comissões.`,
      })
      loadData()
    } catch (e) {
      toast({
        title: 'Erro',
        description: getErrorMessage(e),
        variant: 'destructive',
      })
    } finally {
      setIsReconciling(false)
    }
  }

  const openPayModal = async (b: any) => {
    setBarberToPay(b)
    try {
      const orgId = pb.authStore.record?.organization_id
      const f = orgId
        ? `barber_id='${b.id}' && status!='paid' && organization_id='${orgId}'`
        : `barber_id='${b.id}' && status!='paid'`
      const records = await pb.collection('commissions').getFullList({
        filter: f,
        sort: 'due_date,-created',
      })
      setPendingCommsToPay(records)
      setSelectedComms(records.map((r) => r.id))
      setPaymentMethod('pix')
      setPaymentReceipt(null)
      setPayDialog(true)
    } catch (e) {
      toast({ title: 'Erro ao carregar comissões', variant: 'destructive' })
    }
  }

  const handleToggleComm = (id: string) => {
    setSelectedComms((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]))
  }

  const handleToggleAll = (checked: boolean) => {
    if (checked) {
      setSelectedComms(pendingCommsToPay.map((c) => c.id))
    } else {
      setSelectedComms([])
    }
  }

  const handleConfirmPayment = async () => {
    if (selectedComms.length === 0)
      return toast({ title: 'Selecione ao menos uma comissão', variant: 'destructive' })
    if (!paymentMethod)
      return toast({ title: 'Selecione a forma de pagamento', variant: 'destructive' })

    setIsPaying(true)
    try {
      await pb.send('/backend/v1/commissions/pay', {
        method: 'POST',
        body: JSON.stringify({
          commissionIds: selectedComms,
          paymentMethod,
        }),
        headers: { 'Content-Type': 'application/json' },
      })

      const paidItems = pendingCommsToPay.filter((c) => selectedComms.includes(c.id))
      const totalPaid = paidItems.reduce((acc, c) => acc + (c.amount || 0), 0)
      const paidEarnings = paidItems.filter((c) => (c.amount || 0) >= 0)
      const paidDeductions = paidItems.filter((c) => (c.amount || 0) < 0)

      let receiptText = `*Recibo de Pagamento*\n\nOlá ${barberToPay?.name},\nRecebemos o pagamento de suas comissões no valor de *R$ ${totalPaid.toFixed(2)}*.\n\nDetalhes:\n${paidEarnings
        .map(
          (c) =>
            `- ${format(c.date ? new Date(c.date) : new Date(c.created), 'dd/MM/yyyy')}: R$ ${(
              c.amount || 0
            ).toFixed(2)} (${typeMap[c.type] || c.type})`,
        )
        .join('\n')}`

      if (paidDeductions.length > 0) {
        receiptText += `\n\nDeduções / Consumo Interno:\n${paidDeductions.map((c) => `- ${format(c.date ? new Date(c.date) : new Date(c.created), 'dd/MM/yyyy')}: R$ ${(c.amount || 0).toFixed(2)} (${typeMap[c.type] || c.type})`).join('\n')}`
      }
      receiptText += `\n\nObrigado!`

      const phone =
        barberToPay?.expand?.user_id?.whatsapp || barberToPay?.expand?.user_id?.phone || ''
      const cleanPhone = phone.replace(/\D/g, '')
      const url = cleanPhone
        ? `https://api.whatsapp.com/send?phone=55${cleanPhone}&text=${encodeURIComponent(
            receiptText,
          )}`
        : `https://api.whatsapp.com/send?text=${encodeURIComponent(receiptText)}`

      const paymentMethodName =
        paymentMethod === 'pix'
          ? 'Pix'
          : paymentMethod === 'cash'
            ? 'Dinheiro'
            : paymentMethod === 'debito'
              ? 'Débito'
              : 'Crédito'

      setPaymentReceiptDetails({
        barberName: barberToPay?.name,
        date: new Date(),
        items: paidItems,
        total: totalPaid,
        method: paymentMethodName,
      })

      setPaymentReceipt({ url, text: receiptText })

      toast({ title: 'Pagamento registrado com sucesso!' })
      setPayDialog(false)
      setReceiptDialog(true)
      loadData()
    } catch (e) {
      toast({
        title: 'Erro ao processar pagamento',
        description: getErrorMessage(e),
        variant: 'destructive',
      })
    } finally {
      setIsPaying(false)
    }
  }

  const mapCommPayMethod = (pm: string) => {
    if (pm === 'credito') return 'credit_card'
    if (pm === 'debito') return 'debit_card'
    return pm
  }

  const ticketData = useMemo(() => {
    if (!ticketItem) return null

    const comms = ticketItem.comms || []
    const pmType = ticketItem.commissionObj?.payment_method || 'other'
    const matchedPm = paymentMethods.find(
      (p: any) =>
        p.type === mapCommPayMethod(pmType) || p.name.toLowerCase() === pmType.toLowerCase(),
    )
    const feePercentage = matchedPm?.fee_percentage || 0
    const isSocio = selectedBarberDetailed?.work_level === 'socio'

    const commissionableItemsCalc = comms
      .map((c: any) => {
        const isCommissionable = c.amount !== 0 || (isSocio && c._itemPrice > 0)
        return {
          item: c._itemName,
          type: typeMap[c.type] || c.type,
          price: c._itemPrice,
          netCommission: c.amount || 0,
          isCommissionable,
          commissionInfo: c._commissionInfo,
          rawType: c.type,
        }
      })
      .filter((i: any) => i.isCommissionable)

    const nonCommissionableItemsCalc = comms
      .map((c: any) => {
        const isCommissionable = c.amount !== 0 || (isSocio && c._itemPrice > 0)
        return {
          item: c._itemName,
          type: typeMap[c.type] || c.type,
          price: c._itemPrice,
          netCommission: c.amount || 0,
          isCommissionable,
          rawType: c.type,
        }
      })
      .filter((i: any) => !i.isCommissionable)

    const nonCommProductsLocal = nonCommissionableItemsCalc.filter(
      (i: any) => i.rawType === 'product',
    )
    const nonCommOthersLocal = nonCommissionableItemsCalc.filter(
      (i: any) => i.rawType !== 'product',
    )

    const commissionBaseCalc = commissionableItemsCalc.reduce(
      (acc: number, i: any) => acc + i.price,
      0,
    )

    const memoryLines = commissionableItemsCalc.map((i: any) => {
      let rateStr = ''
      if (isSocio) {
        rateStr = `Sócio 100%`
      } else if (i.commissionInfo?.type === 'percentage') {
        rateStr = `${i.commissionInfo.value}%`
      } else if (i.commissionInfo?.type === 'fixed') {
        rateStr = `Fixo R$ ${i.commissionInfo.value.toFixed(2)}`
      } else {
        rateStr = 'Desconhecido'
      }
      return {
        label: `${i.item} (${rateStr})`,
        value: i.netCommission,
      }
    })

    const isPackageUse = ticketItem.packageUsed
    const paymentMethodName = isPackageUse
      ? 'Uso de Pacote'
      : ticketItem.checkoutObj?.payment_method || matchedPm?.name || pmType || 'Não informado'

    return {
      professionalName: selectedBarberDetailed?.name,
      clientName: ticketItem.client,
      date: ticketItem.date || ticketItem.commDate,
      paymentMethodName,
      checkoutNumber: ticketItem.checkoutNumber,
      snapshot: ticketItem.checkoutObj?.items_snapshot || null,

      totalPaid: ticketItem.price,
      nonCommProducts: nonCommProductsLocal,
      nonCommOthers: nonCommOthersLocal,
      commissionableItems: commissionableItemsCalc,
      commissionBase: commissionBaseCalc,

      memoryLines,
      feePercentage,
      netCommission: ticketItem.commission,
    }
  }, [ticketItem, selectedBarberDetailed, paymentMethods])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    try {
      const payload = { ...form }
      if (payload.work_level === 'socio') {
        payload.commission_type = 'percentage'
        payload.commission_value = 100
      } else {
        payload.commission_value = Math.max(0, Number(payload.commission_value))
      }
      if (payload.id) {
        const { id, ...data } = payload
        await updateBarber(id, data)
        toast({ title: 'Profissional atualizado!' })
      } else {
        const { id, ...data } = payload
        await createBarber(data)
        toast({ title: 'Profissional salvo!' })
      }
      setBDialog(false)
      loadData()
    } catch (err) {
      toast({ title: 'Erro ao salvar', description: getErrorMessage(err), variant: 'destructive' })
    }
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto pb-10">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Equipes & Comissões</h2>
        <p className="text-muted-foreground">
          Gestão de profissionais e acompanhamento de comissões.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant={dateFilter === 'all_time' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setDateFilter('all_time')}
          >
            Período Todo
          </Button>
          <Button
            variant={dateFilter === 'this_month' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setDateFilter('this_month')}
          >
            Este mês
          </Button>
          <Button
            variant={dateFilter === 'this_week' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setDateFilter('this_week')}
          >
            Esta semana
          </Button>
          <Button
            variant={dateFilter === 'last_30' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setDateFilter('last_30')}
          >
            Últimos 30 dias
          </Button>
          <Button
            variant={dateFilter === 'last_7' ? 'default' : 'outline'}
            size="sm"
            onClick={() => setDateFilter('last_7')}
          >
            Últimos 7 dias
          </Button>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant={dateFilter === 'custom' ? 'default' : 'outline'}
                size="sm"
                className="gap-2"
              >
                <CalendarIcon className="size-4" />
                {dateFilter === 'custom' && dateRange?.from ? (
                  dateRange.to ? (
                    <>
                      {format(dateRange.from, 'dd/MM/yy')} - {format(dateRange.to, 'dd/MM/yy')}
                    </>
                  ) : (
                    format(dateRange.from, 'dd/MM/yy')
                  )
                ) : (
                  'Intervalo'
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="end">
              <Calendar
                initialFocus
                mode="range"
                defaultMonth={dateRange?.from}
                selected={dateRange}
                onSelect={(range) => {
                  setDateRange(range as any)
                  setDateFilter('custom')
                }}
                numberOfMonths={2}
              />
            </PopoverContent>
          </Popover>
        </div>
        {canEdit && (
          <div className="flex gap-2">
            <Button variant="outline" onClick={handleReconcile} disabled={isReconciling}>
              <RefreshCw className={`size-4 mr-2 ${isReconciling ? 'animate-spin' : ''}`} />
              Recalcular
            </Button>
            <Button onClick={openBarber}>
              <Plus className="size-4 mr-2" /> Adicionar Profissional
            </Button>
          </div>
        )}
      </div>

      <Card>
        <CardContent className="p-0 overflow-x-auto overflow-y-hidden">
          <Table className="min-w-[800px]">
            <TableHeader>
              <TableRow>
                <TableHead className="whitespace-nowrap">Profissional</TableHead>
                <TableHead className="whitespace-nowrap">Contato (WhatsApp)</TableHead>
                <TableHead className="whitespace-nowrap">Nível</TableHead>
                <TableHead className="whitespace-nowrap">Comissão a Receber</TableHead>
                <TableHead className="whitespace-nowrap">A Pagar</TableHead>
                <TableHead className="text-right whitespace-nowrap">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {barbers.map((b) => {
                const bCommsAll = commissions.filter((c) => c.barber_id === b.id)
                const pendingComms = bCommsAll.filter((c) => c.status !== 'paid')
                const aReceber = pendingComms.reduce((acc, c) => acc + (c.amount || 0), 0)

                const earliestDue = pendingComms.reduce(
                  (earliest, c) => {
                    const cDate = c.due_date
                      ? new Date(c.due_date)
                      : getNextPayDate(
                          c.date ? new Date(c.date) : new Date(c.created),
                          b.payment_schedule_config,
                        )
                    if (!earliest || cDate < earliest) return cDate
                    return earliest
                  },
                  null as Date | null,
                )
                const displayPayDate = earliestDue
                  ? format(earliestDue, 'dd/MM/yyyy')
                  : format(getNextPayDate(new Date(), b.payment_schedule_config), 'dd/MM/yyyy')

                return (
                  <TableRow key={b.id}>
                    <TableCell className="font-medium">
                      <div className="flex items-center gap-3">
                        <Avatar className="h-10 w-10">
                          <AvatarImage
                            src={
                              b.avatar ||
                              (b.expand?.user_id?.avatar
                                ? pb.files.getURL(b.expand.user_id, b.expand.user_id.avatar)
                                : undefined)
                            }
                            alt={b.name}
                          />
                          <AvatarFallback className="bg-primary/10 text-primary font-bold">
                            {b.name.charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <span>{b.name}</span>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      {b.expand?.user_id?.whatsapp || (
                        <span className="text-muted-foreground italic">Não informado</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant="outline"
                        className={
                          b.work_level === 'socio'
                            ? 'bg-blue-600 text-white border-blue-700 hover:bg-blue-700'
                            : 'bg-muted text-foreground border-border'
                        }
                      >
                        {b.work_level === 'socio' ? 'Sócio' : 'Autônomo'}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-bold text-base text-amber-600">
                      R$ {aReceber.toFixed(2)}
                    </TableCell>
                    <TableCell>
                      {b.work_level === 'socio' ? (
                        <Badge className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold tracking-wide border-0 shadow-sm">
                          Pago na hora
                        </Badge>
                      ) : (
                        <div className="flex flex-col">
                          <span className="font-bold text-yellow-500 dark:text-yellow-400">
                            {displayPayDate}
                          </span>
                          <span className="text-xs text-muted-foreground">Próx. Acerto</span>
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => openDetailedReport(b)}
                          title="Relatório Detalhado"
                        >
                          <DollarSign className="size-4 text-emerald-600" />
                        </Button>
                        {canEdit && (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => openPayModal(b)}
                            title="Pagar Comissões"
                          >
                            <Wallet className="size-4 text-blue-600" />
                          </Button>
                        )}
                        {canEdit && (
                          <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => editBarber(b)}
                            title="Editar Profissional"
                          >
                            <Edit className="size-4 text-slate-600" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                )
              })}
              {barbers.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-6 text-muted-foreground">
                    Nenhum profissional encontrado.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog
        open={!!selectedBarberDetailed}
        onOpenChange={(v) => !v && setSelectedBarberDetailed(null)}
      >
        <DialogContent className="max-w-[95vw] lg:max-w-6xl xl:max-w-7xl max-h-[90vh] flex flex-col">
          <DialogHeader className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <DialogTitle>Relatório Financeiro - {selectedBarberDetailed?.name}</DialogTitle>
            <div className="flex flex-wrap gap-2 sm:mr-4">
              <Select value={reportStatusFilter} onValueChange={setReportStatusFilter}>
                <SelectTrigger className="w-[140px] h-9">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="tudo">Tudo</SelectItem>
                  <SelectItem value="pago">Pago</SelectItem>
                  <SelectItem value="a_pagar">A Pagar</SelectItem>
                </SelectContent>
              </Select>
              {canEdit && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={async () => {
                    await handleReconcile()
                    if (selectedBarberDetailed) {
                      openDetailedReport(selectedBarberDetailed)
                    }
                  }}
                  disabled={isReconciling}
                >
                  <RefreshCw className={`size-4 mr-2 ${isReconciling ? 'animate-spin' : ''}`} />
                  Recalcular
                </Button>
              )}
              <Button variant="outline" size="sm" onClick={printReport}>
                <Printer className="size-4 mr-2" /> Imprimir
              </Button>
            </div>
          </DialogHeader>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-2">
            <Card className="bg-muted/30 border-none shadow-sm">
              <CardContent className="p-4 flex flex-col items-center justify-center">
                <span className="text-sm font-medium text-muted-foreground uppercase tracking-wider">
                  Total Vendas
                </span>
                <span className="text-2xl font-bold mt-1">
                  R$ {reportSummary.totalVendas.toFixed(2)}
                </span>
              </CardContent>
            </Card>
            <Card className="bg-emerald-50 border-emerald-100 shadow-sm">
              <CardContent className="p-4 flex flex-col items-center justify-center">
                <span className="text-sm font-medium text-emerald-700 uppercase tracking-wider">
                  Total Pago
                </span>
                <span className="text-2xl font-bold text-emerald-600 mt-1">
                  R$ {reportSummary.totalPago.toFixed(2)}
                </span>
              </CardContent>
            </Card>
            <Card className="bg-amber-50 border-amber-100 shadow-sm">
              <CardContent className="p-4 flex flex-col items-center justify-center">
                <span className="text-sm font-medium text-amber-700 uppercase tracking-wider">
                  Total a Pagar
                </span>
                <span className="text-2xl font-bold text-amber-600 mt-1">
                  R$ {reportSummary.totalAPagar.toFixed(2)}
                </span>
              </CardContent>
            </Card>
          </div>

          <div className="flex-1 mt-4 min-h-0 bg-background">
            <div id="printable-report" className="h-full">
              <Table
                wrapperClassName="styled-scrollbar border-none"
                className="min-w-[1100px] border-none"
              >
                <TableHeader className="border-none">
                  <TableRow className="border-none hover:bg-transparent">
                    <TableHead className="whitespace-nowrap sticky left-0 z-20 bg-background px-4 py-3 border-none">
                      # Checkout
                    </TableHead>
                    <TableHead className="whitespace-nowrap px-4 py-3 border-none">
                      Data/Hora
                    </TableHead>
                    <TableHead className="whitespace-nowrap px-4 py-3 border-none">Tipo</TableHead>
                    <TableHead className="whitespace-nowrap min-w-[200px] px-4 py-3 border-none">
                      Descrição
                    </TableHead>
                    <TableHead className="whitespace-nowrap px-4 py-3 border-none">
                      Cliente
                    </TableHead>
                    <TableHead className="whitespace-nowrap px-4 py-3 border-none">
                      Vencimento
                    </TableHead>
                    <TableHead className="whitespace-nowrap px-4 py-3 border-none">
                      Status
                    </TableHead>
                    <TableHead className="text-right whitespace-nowrap px-4 py-3 border-none">
                      Valor Bruto
                    </TableHead>
                    <TableHead className="text-right whitespace-nowrap px-4 py-3 border-none">
                      Comissão
                    </TableHead>
                    <TableHead className="text-right whitespace-nowrap sticky right-0 z-20 bg-background px-4 py-3 border-none">
                      Ações
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody className="border-none">
                  {displayedReportItems.map((item, i) => (
                    <TableRow
                      key={`${item.id}-${i}`}
                      className="group/row border-none hover:bg-muted/50 transition-colors"
                    >
                      <TableCell className="font-mono text-muted-foreground sticky left-0 z-10 bg-background group-hover/row:bg-muted/50 transition-colors px-4 py-3 border-none">
                        {item.checkoutNumber ? `#${item.checkoutNumber}` : '-'}
                      </TableCell>
                      <TableCell className="px-4 py-3 border-none">
                        {format(item.date, 'dd/MM/yyyy')} às {item.time}
                      </TableCell>
                      <TableCell className="px-4 py-3 border-none">
                        <Badge
                          variant="outline"
                          className={
                            item.type === 'Pedido'
                              ? 'bg-orange-100 text-orange-800 border-orange-200 dark:bg-orange-500/15 dark:text-orange-300 dark:border-orange-500/20'
                              : item.type === 'Serviço'
                                ? 'bg-blue-100 text-blue-800 border-blue-200 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/20'
                                : item.type === 'Produto'
                                  ? 'bg-purple-100 text-purple-800 border-purple-200 dark:bg-purple-500/15 dark:text-purple-300 dark:border-purple-500/20'
                                  : 'bg-muted text-foreground border-border'
                          }
                        >
                          {item.type}
                        </Badge>
                      </TableCell>
                      <TableCell className="px-4 py-3 border-none">{item.item}</TableCell>
                      <TableCell className="px-4 py-3 border-none">{item.client}</TableCell>
                      <TableCell className="px-4 py-3 border-none">
                        <span className="font-medium text-muted-foreground">
                          {item.dueDate
                            ? format(item.dueDate, 'dd/MM/yyyy')
                            : format(
                                getNextPayDate(
                                  item.commDate,
                                  selectedBarberDetailed?.payment_schedule_config,
                                ),
                                'dd/MM/yyyy',
                              )}
                        </span>
                      </TableCell>
                      <TableCell className="px-4 py-3 border-none">
                        <Badge
                          className={cn(
                            'font-bold uppercase border-0 text-[11px] tracking-wider shadow-sm',
                            item.status === 'paid'
                              ? 'bg-[#10b981] hover:bg-[#059669] text-white'
                              : item.status === 'partial'
                                ? 'bg-orange-400 hover:bg-orange-500 text-white'
                                : 'bg-[#f59e0b] hover:bg-[#d97706] text-white',
                          )}
                        >
                          {item.status === 'paid'
                            ? 'Pago'
                            : item.status === 'partial'
                              ? 'Parcial'
                              : 'Pendente'}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right px-4 py-3 border-none">
                        R$ {item.price.toFixed(2)}
                      </TableCell>
                      <TableCell
                        className={`text-right font-semibold px-4 py-3 border-none ${item.commission < 0 ? 'text-red-600' : 'text-emerald-600'}`}
                      >
                        R$ {item.commission.toFixed(2)}
                      </TableCell>
                      <TableCell className="text-right sticky right-0 z-10 bg-background group-hover/row:bg-muted/50 transition-colors px-4 py-3 border-none">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => setTicketItem(item)}
                          title="Memória de Cálculo"
                        >
                          <Receipt className="size-4 text-slate-600" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                  {displayedReportItems.length === 0 && (
                    <TableRow className="border-none">
                      <TableCell
                        colSpan={10}
                        className="text-center py-8 text-muted-foreground border-none"
                      >
                        Nenhuma transação encontrada com os filtros selecionados.
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
          <DialogFooter className="mt-4 border-t pt-4">
            <Button variant="ghost" onClick={() => setSelectedBarberDetailed(null)}>
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Card className="mt-8 border-none shadow-sm">
        <CardHeader className="bg-muted/30 pb-4 border-b">
          <CardTitle className="text-xl">Configurações de Pagamento</CardTitle>
          <CardDescription>
            As regras de vencimento agora são configuradas individualmente para cada profissional
            Autônomo.
          </CardDescription>
        </CardHeader>
        <CardContent className="pt-6 space-y-4">
          <div className="p-4 bg-blue-500/10 border border-blue-500/20 rounded-lg flex items-start gap-3">
            <div className="mt-0.5">
              <Badge variant="outline" className="bg-blue-100 text-blue-800 border-blue-200">
                Autônomo
              </Badge>
            </div>
            <p className="text-sm text-blue-800 dark:text-blue-200">
              As datas da coluna "A Pagar" são calculadas automaticamente com base nos ciclos
              definidos no perfil de cada profissional.
            </p>
          </div>
          <div className="p-4 bg-emerald-500/10 border border-emerald-500/20 rounded-lg flex items-start gap-3">
            <div className="mt-0.5">
              <Badge className="bg-emerald-500 hover:bg-emerald-600 border-0">Sócio</Badge>
            </div>
            <p className="text-sm text-emerald-800 dark:text-emerald-200">
              Profissionais com nível de trabalho configurado como "Sócio" recebem comissionamento
              integral. O status de suas transações é sempre classificado como{' '}
              <strong>"Pago na hora"</strong>.
            </p>
          </div>
        </CardContent>
      </Card>

      <Dialog open={bDialog} onOpenChange={setBDialog}>
        <DialogContent className="sm:max-w-[425px] max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{form.id ? 'Editar Profissional' : 'Novo Profissional'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4 py-2">
            <div className="space-y-2">
              <Label>Nome</Label>
              <Input
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Nível de Trabalho</Label>
                <Select
                  value={form.work_level}
                  onValueChange={(v) => setForm({ ...form, work_level: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="autonomo">Autônomo (Comissionado)</SelectItem>
                    <SelectItem value="socio">Sócio (100% Repasse)</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Regime (Disponibilidade)</Label>
                <Select
                  value={form.work_regime || 'fixed'}
                  onValueChange={(v) => setForm({ ...form, work_regime: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="fixed">Horário Fixo</SelectItem>
                    <SelectItem value="on_demand">Sob Demanda</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label>Cor de Identificação</Label>
              <div className="flex items-center gap-2">
                <Input
                  type="color"
                  value={form.color || '#3b82f6'}
                  onChange={(e) => setForm({ ...form, color: e.target.value })}
                  className="w-12 h-10 p-1 cursor-pointer"
                />
                <Input
                  type="text"
                  value={form.color || '#3b82f6'}
                  onChange={(e) => setForm({ ...form, color: e.target.value })}
                  className="flex-1 font-mono uppercase"
                  placeholder="#000000"
                />
              </div>
            </div>

            {form.work_level === 'autonomo' && (
              <div className="space-y-4 border p-4 rounded-lg bg-muted/20">
                <div className="grid grid-cols-2 gap-4 pb-4 border-b border-border/50">
                  <div className="space-y-2">
                    <Label className="text-sm">Tipo de Comissão</Label>
                    <Select
                      value={form.commission_type || 'percentage'}
                      onValueChange={(v) => setForm({ ...form, commission_type: v })}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="percentage">Porcentagem (%)</SelectItem>
                        <SelectItem value="fixed">Valor Fixo (R$)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm">Valor Base</Label>
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      value={form.commission_value ?? ''}
                      onChange={(e) => setForm({ ...form, commission_value: e.target.value })}
                      placeholder={form.commission_type === 'percentage' ? '%' : 'R$'}
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2">
                  <Label className="text-base font-semibold">Configuração de Pagamento</Label>
                </div>

                <div className="space-y-2">
                  <Label className="text-sm">Frequência</Label>
                  <Select
                    value={form.payment_schedule_config?.frequency || 'semanal'}
                    onValueChange={(v) =>
                      setForm({
                        ...form,
                        payment_schedule_config: { ...form.payment_schedule_config, frequency: v },
                      })
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="semanal">Semanal</SelectItem>
                      <SelectItem value="quinzenal">Quinzenal</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <Label className="text-sm">Ciclos de Pagamento</Label>
                    <Button type="button" variant="outline" size="sm" onClick={addCycle}>
                      <Plus className="size-3 mr-1" /> Adicionar
                    </Button>
                  </div>

                  {form.payment_schedule_config?.cycles?.map((cycle: any, index: number) => (
                    <div
                      key={index}
                      className="border p-3 rounded-md space-y-3 bg-background relative"
                    >
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        className="absolute right-2 top-2 h-6 w-6 text-destructive hover:bg-destructive/10"
                        onClick={() => removeCycle(index)}
                      >
                        <Trash className="size-3" />
                      </Button>

                      <div className="space-y-2 pr-8">
                        <Label className="text-xs text-muted-foreground">Dias Trabalhados</Label>
                        <div className="flex flex-wrap gap-2">
                          {WEEK_DAYS.map((day) => (
                            <div key={day.value} className="flex items-center space-x-1">
                              <Checkbox
                                id={`cycle-${index}-day-${day.value}`}
                                checked={cycle.workDays?.includes(day.value)}
                                onCheckedChange={(checked) =>
                                  updateCycleWorkDays(index, day.value, !!checked)
                                }
                              />
                              <Label
                                htmlFor={`cycle-${index}-day-${day.value}`}
                                className="text-xs font-normal cursor-pointer"
                              >
                                {day.label}
                              </Label>
                            </div>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-2">
                        <Label className="text-xs text-muted-foreground">Dia do Pagamento</Label>
                        <Select
                          value={cycle.paymentDay?.toString()}
                          onValueChange={(v) => updateCyclePaymentDay(index, parseInt(v))}
                        >
                          <SelectTrigger className="h-8">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {WEEK_DAYS.map((day) => (
                              <SelectItem key={day.value} value={day.value.toString()}>
                                {day.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  ))}
                  {(!form.payment_schedule_config?.cycles ||
                    form.payment_schedule_config.cycles.length === 0) && (
                    <p className="text-sm text-muted-foreground text-center py-2 border border-dashed rounded-md">
                      Nenhum ciclo configurado.
                    </p>
                  )}
                </div>
              </div>
            )}

            <DialogFooter className="pt-4">
              <Button type="submit">Salvar</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={payDialog} onOpenChange={setPayDialog}>
        <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>Pagar Comissões - {barberToPay?.name}</DialogTitle>
            <DialogDescription>
              Selecione as comissões que deseja baixar como pagas.
            </DialogDescription>
          </DialogHeader>

          <div className="overflow-x-auto overflow-y-auto flex-1 mt-4 border rounded-md max-h-[40vh]">
            <Table className="min-w-[500px]">
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[50px]">
                    <Checkbox
                      checked={
                        selectedComms.length === pendingCommsToPay.length &&
                        pendingCommsToPay.length > 0
                      }
                      onCheckedChange={(c) => handleToggleAll(!!c)}
                    />
                  </TableHead>
                  <TableHead className="whitespace-nowrap">Data</TableHead>
                  <TableHead className="whitespace-nowrap">Tipo</TableHead>
                  <TableHead className="text-right whitespace-nowrap">Valor</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {(() => {
                  const allEarnings = pendingCommsToPay.filter((c) => (c.amount || 0) >= 0)
                  const allDeductions = pendingCommsToPay.filter((c) => (c.amount || 0) < 0)

                  const periodComms = allEarnings.filter((c) => {
                    const d = c.date ? new Date(c.date) : new Date(c.created)
                    return d >= range.from && d <= range.to
                  })
                  const previousComms = allEarnings.filter((c) => {
                    const d = c.date ? new Date(c.date) : new Date(c.created)
                    return d < range.from
                  })
                  const futureComms = allEarnings.filter((c) => {
                    const d = c.date ? new Date(c.date) : new Date(c.created)
                    return d > range.to
                  })

                  return (
                    <>
                      {periodComms.length > 0 && (
                        <>
                          <TableRow className="bg-muted/50 hover:bg-muted/50">
                            <TableCell
                              colSpan={4}
                              className="font-semibold text-xs uppercase text-muted-foreground"
                            >
                              Comissões do Período
                            </TableCell>
                          </TableRow>
                          {periodComms.map((c) => (
                            <TableRow key={c.id}>
                              <TableCell>
                                <Checkbox
                                  checked={selectedComms.includes(c.id)}
                                  onCheckedChange={() => handleToggleComm(c.id)}
                                />
                              </TableCell>
                              <TableCell>
                                {format(
                                  c.date ? new Date(c.date) : new Date(c.created),
                                  'dd/MM/yyyy',
                                )}
                              </TableCell>
                              <TableCell>{typeMap[c.type] || c.type}</TableCell>
                              <TableCell className="text-right">
                                R$ {(c.amount || 0).toFixed(2)}
                              </TableCell>
                            </TableRow>
                          ))}
                        </>
                      )}

                      {previousComms.length > 0 && (
                        <>
                          <TableRow className="bg-muted/50 hover:bg-muted/50">
                            <TableCell
                              colSpan={4}
                              className="font-semibold text-xs uppercase text-muted-foreground"
                            >
                              Saldos Anteriores
                            </TableCell>
                          </TableRow>
                          {previousComms.map((c) => (
                            <TableRow key={c.id}>
                              <TableCell>
                                <Checkbox
                                  checked={selectedComms.includes(c.id)}
                                  onCheckedChange={() => handleToggleComm(c.id)}
                                />
                              </TableCell>
                              <TableCell>
                                {format(
                                  c.date ? new Date(c.date) : new Date(c.created),
                                  'dd/MM/yyyy',
                                )}
                              </TableCell>
                              <TableCell>{typeMap[c.type] || c.type}</TableCell>
                              <TableCell className="text-right">
                                R$ {(c.amount || 0).toFixed(2)}
                              </TableCell>
                            </TableRow>
                          ))}
                        </>
                      )}

                      {futureComms.length > 0 && (
                        <>
                          <TableRow className="bg-muted/50 hover:bg-muted/50">
                            <TableCell
                              colSpan={4}
                              className="font-semibold text-xs uppercase text-muted-foreground"
                            >
                              Comissões Futuras
                            </TableCell>
                          </TableRow>
                          {futureComms.map((c) => (
                            <TableRow key={c.id}>
                              <TableCell>
                                <Checkbox
                                  checked={selectedComms.includes(c.id)}
                                  onCheckedChange={() => handleToggleComm(c.id)}
                                />
                              </TableCell>
                              <TableCell>
                                {format(
                                  c.date ? new Date(c.date) : new Date(c.created),
                                  'dd/MM/yyyy',
                                )}
                              </TableCell>
                              <TableCell>{typeMap[c.type] || c.type}</TableCell>
                              <TableCell className="text-right">
                                R$ {(c.amount || 0).toFixed(2)}
                              </TableCell>
                            </TableRow>
                          ))}
                        </>
                      )}

                      {allDeductions.length > 0 && (
                        <>
                          <TableRow className="bg-red-50 hover:bg-red-50">
                            <TableCell
                              colSpan={4}
                              className="font-semibold text-xs uppercase text-red-600"
                            >
                              Deduções / Consumo Interno
                            </TableCell>
                          </TableRow>
                          {allDeductions.map((c) => (
                            <TableRow key={c.id}>
                              <TableCell>
                                <Checkbox
                                  checked={selectedComms.includes(c.id)}
                                  onCheckedChange={() => handleToggleComm(c.id)}
                                />
                              </TableCell>
                              <TableCell>
                                {format(
                                  c.date ? new Date(c.date) : new Date(c.created),
                                  'dd/MM/yyyy',
                                )}
                              </TableCell>
                              <TableCell className="text-red-600">
                                {typeMap[c.type] || c.type}
                              </TableCell>
                              <TableCell className="text-right text-red-600 font-medium">
                                R$ {(c.amount || 0).toFixed(2)}
                              </TableCell>
                            </TableRow>
                          ))}
                        </>
                      )}

                      {pendingCommsToPay.length === 0 && (
                        <TableRow>
                          <TableCell colSpan={4} className="text-center py-8 text-muted-foreground">
                            Nenhuma comissão pendente encontrada.
                          </TableCell>
                        </TableRow>
                      )}
                    </>
                  )
                })()}
              </TableBody>
            </Table>
          </div>

          <div className="mt-4 flex flex-col gap-4 shrink-0">
            <div className="flex justify-between items-center bg-muted/30 p-4 rounded-lg">
              <span className="font-semibold">Total Selecionado:</span>
              <span className="text-xl font-bold text-emerald-600">
                R${' '}
                {pendingCommsToPay
                  .filter((c) => selectedComms.includes(c.id))
                  .reduce((acc, c) => acc + (c.amount || 0), 0)
                  .toFixed(2)}
              </span>
            </div>

            <div className="space-y-2">
              <Label>Forma de Pagamento</Label>
              <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="pix">Pix</SelectItem>
                  <SelectItem value="cash">Dinheiro</SelectItem>
                  <SelectItem value="debito">Cartão de Débito</SelectItem>
                  <SelectItem value="credito">Cartão de Crédito</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <DialogFooter className="mt-4">
            <Button variant="ghost" onClick={() => setPayDialog(false)} disabled={isPaying}>
              Cancelar
            </Button>
            <Button
              onClick={handleConfirmPayment}
              disabled={isPaying || selectedComms.length === 0}
            >
              {isPaying ? 'Processando...' : 'Confirmar Pagamento'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={receiptDialog} onOpenChange={setReceiptDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-center text-xl text-primary">
              Pagamento Concluído!
            </DialogTitle>
          </DialogHeader>

          <div className="receipt-sheet p-6 border-y-2 border-dashed border-gray-300 shadow-sm font-mono text-sm space-y-4 my-2 max-h-[50vh] overflow-y-auto">
            <div className="text-center space-y-1">
              <h3 className="font-bold text-lg">{businessName}</h3>
              <p>Recibo de Comissões</p>
              <p>{format(paymentReceiptDetails?.date || new Date(), 'dd/MM/yyyy HH:mm')}</p>
            </div>

            <div className="border-t border-dashed border-gray-300 pt-3">
              <p>
                <strong>Profissional:</strong> {paymentReceiptDetails?.barberName}
              </p>
              <p>
                <strong>Forma de Pag.:</strong> {paymentReceiptDetails?.method}
              </p>
            </div>

            <div className="border-t border-dashed border-gray-300 pt-3 space-y-2">
              <div className="grid grid-cols-12 font-bold mb-1 border-b border-gray-100 pb-1">
                <div className="col-span-8">Descrição</div>
                <div className="col-span-4 text-right">Valor</div>
              </div>
              {paymentReceiptDetails?.items
                .filter((i: any) => (i.amount || 0) >= 0)
                .map((item: any, i: number) => (
                  <div key={i} className="grid grid-cols-12 text-gray-700 py-0.5">
                    <div
                      className="col-span-8 truncate pr-2"
                      title={`${format(item.date ? new Date(item.date) : new Date(item.created), 'dd/MM/yy')} - ${typeMap[item.type] || item.type}`}
                    >
                      {format(item.date ? new Date(item.date) : new Date(item.created), 'dd/MM/yy')}{' '}
                      {typeMap[item.type] || item.type}
                    </div>
                    <div className="col-span-4 text-right">R$ {(item.amount || 0).toFixed(2)}</div>
                  </div>
                ))}

              {paymentReceiptDetails?.items.some((i: any) => (i.amount || 0) < 0) && (
                <>
                  <div className="grid grid-cols-12 font-bold mt-4 mb-1 border-b border-gray-100 pb-1 text-red-800">
                    <div className="col-span-12">Deduções / Consumo Interno</div>
                  </div>
                  {paymentReceiptDetails?.items
                    .filter((i: any) => (i.amount || 0) < 0)
                    .map((item: any, i: number) => (
                      <div key={`deduction-${i}`} className="grid grid-cols-12 text-red-600 py-0.5">
                        <div
                          className="col-span-8 truncate pr-2"
                          title={`${format(item.date ? new Date(item.date) : new Date(item.created), 'dd/MM/yy')} - ${typeMap[item.type] || item.type}`}
                        >
                          {format(
                            item.date ? new Date(item.date) : new Date(item.created),
                            'dd/MM/yy',
                          )}{' '}
                          {typeMap[item.type] || item.type}
                        </div>
                        <div className="col-span-4 text-right">
                          R$ {(item.amount || 0).toFixed(2)}
                        </div>
                      </div>
                    ))}
                </>
              )}
            </div>

            <div className="border-t border-dashed border-gray-300 pt-3 flex justify-between font-bold text-base">
              <span>TOTAL PAGO</span>
              <span>R$ {paymentReceiptDetails?.total.toFixed(2)}</span>
            </div>
          </div>

          <div className="flex flex-col gap-3 mt-2">
            <Button
              onClick={() => {
                const text = paymentReceipt?.text || ''
                navigator.clipboard.writeText(text.replace(/\*/g, ''))
                setCopied(true)
                setTimeout(() => setCopied(false), 2000)
              }}
              className="w-full gap-2 bg-[#F97316] hover:bg-[#EA580C] text-white border-none"
            >
              {copied ? <CheckCircle2 className="size-4" /> : <Copy className="size-4" />}
              {copied ? 'Copiado!' : 'Copiar Recibo'}
            </Button>
            <Button
              onClick={() => {
                if (paymentReceipt?.url) window.open(paymentReceipt.url, '_blank')
              }}
              className="bg-green-600 hover:bg-green-700 text-white gap-2 w-full"
            >
              <Wallet className="size-4" />
              Enviar via WhatsApp
            </Button>
          </div>
          <DialogFooter className="mt-2">
            <Button variant="ghost" onClick={() => setReceiptDialog(false)}>
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <Dialog open={!!ticketItem} onOpenChange={(v) => !v && setTicketItem(null)}>
        <DialogContent className="receipt-sheet sm:max-w-sm font-mono shadow-xl max-h-[90vh] overflow-y-auto rounded-md border border-gray-300">
          <DialogHeader className="mb-2">
            <DialogTitle className="flex flex-col items-center justify-center space-y-2">
              <Receipt className="size-8" />
              <span className="text-xl font-bold uppercase tracking-widest">
                Recibo de Comissão
              </span>
            </DialogTitle>
          </DialogHeader>

          {ticketData && (
            <div className="space-y-4 text-sm">
              <div className="space-y-1 text-center border-b border-dashed border-gray-400 pb-4">
                <p className="font-bold text-base uppercase tracking-wider">{businessName}</p>
                {ticketData.checkoutNumber && (
                  <p className="text-lg font-black uppercase tracking-widest text-primary mt-1 mb-2">
                    Pedido #{ticketData.checkoutNumber}
                  </p>
                )}
                <p className="text-gray-600">Profissional: {ticketData.professionalName}</p>
                <p className="text-gray-600">Cliente: {ticketData.clientName}</p>
                <p className="text-gray-600">{format(ticketData.date, 'dd/MM/yyyy HH:mm')}</p>
                <p className="text-gray-600">Pgto: {ticketData.paymentMethodName}</p>
              </div>

              <div className="flex justify-between font-bold text-base bg-gray-100 p-2 rounded">
                <span>Total Pago:</span>
                <span>R$ {ticketData.totalPaid.toFixed(2)}</span>
              </div>

              {ticketData.snapshot && ticketData.snapshot.length > 0 ? (
                <div className="space-y-1 border border-gray-200 rounded p-2 bg-gray-50 mb-4">
                  <p className="font-bold uppercase text-gray-800 text-xs mb-2 border-b pb-1">
                    Itens do Pedido (Snapshot)
                  </p>
                  {ticketData.snapshot.map((sItem: any, idx: number) => (
                    <div key={`snap-${idx}`} className="flex justify-between text-gray-800 py-0.5">
                      <span className="truncate max-w-[200px]">
                        {sItem.quantity > 1 ? `${sItem.quantity}x ` : ''}
                        {sItem.name} {sItem.packageUsed ? '(Pacote)' : ''}
                      </span>
                      <span>
                        R${' '}
                        {sItem.packageUsed
                          ? '0.00'
                          : (sItem.price * (sItem.quantity || 1)).toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <>
                  {ticketData.nonCommProducts.length > 0 && (
                    <div className="space-y-1">
                      <p className="font-bold uppercase text-gray-500 text-xs mt-4 mb-2">
                        Produtos (Sem Comissão)
                      </p>
                      {ticketData.nonCommProducts.map((p: any, i: number) => (
                        <div key={i} className="flex justify-between text-gray-500">
                          <span className="truncate max-w-[200px]">{p.item}</span>
                          <span>R$ {p.price.toFixed(2)}</span>
                        </div>
                      ))}
                      <div className="border-t border-dashed border-gray-300 my-2" />
                    </div>
                  )}

                  {ticketData.nonCommOthers.length > 0 && (
                    <div className="space-y-1">
                      <p className="font-bold uppercase text-gray-500 text-xs mt-4 mb-2">
                        Outros (Sem Comissão)
                      </p>
                      {ticketData.nonCommOthers.map((p: any, i: number) => (
                        <div key={i} className="flex justify-between text-gray-500">
                          <span className="truncate max-w-[200px]">{p.item}</span>
                          <span>R$ {p.price.toFixed(2)}</span>
                        </div>
                      ))}
                      <div className="border-t border-dashed border-gray-300 my-2" />
                    </div>
                  )}

                  <div className="space-y-1">
                    <p className="font-bold uppercase text-gray-800 text-xs mt-4 mb-2">
                      Itens Comissionáveis
                    </p>
                    {ticketData.commissionableItems.map((i: any, idx: number) => (
                      <div key={idx} className="flex justify-between text-gray-800">
                        <span className="truncate max-w-[200px]">{i.item}</span>
                        <span>R$ {i.price.toFixed(2)}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}

              <div className="border-t border-dashed border-gray-400 my-4" />

              <div className="space-y-1 bg-yellow-50/50 p-2 rounded border border-yellow-100">
                <p className="font-bold uppercase text-gray-800 text-xs mb-2">Memória de Cálculo</p>

                <div className="flex justify-between text-sm text-gray-600 mb-2 border-b border-gray-200 pb-1">
                  <span>Base Comissionável:</span>
                  <span className="font-medium">R$ {ticketData.commissionBase.toFixed(2)}</span>
                </div>

                {ticketData.memoryLines.map((line: any, idx: number) => (
                  <div key={idx} className="flex justify-between text-gray-800 text-xs">
                    <span>{line.label}</span>
                    <span className="font-medium">R$ {line.value.toFixed(2)}</span>
                  </div>
                ))}
              </div>

              <div className="border-t border-black border-2 my-4" />

              <div className="flex justify-between font-black text-lg uppercase tracking-wide">
                <span>Total a Pagar:</span>
                <span>R$ {ticketData.netCommission.toFixed(2)}</span>
              </div>
            </div>
          )}

          <DialogFooter className="mt-4 flex-col sm:flex-col gap-2 border-t border-dashed border-gray-300 pt-4">
            <Button
              className="w-full font-sans font-medium bg-[#F97316] hover:bg-[#EA580C] text-black border-none"
              onClick={() => {
                let text = `================================\n`
                text += `       RECIBO DE COMISSÃO\n`
                text += `================================\n\n`
                text += `Pedido #${ticketData?.checkoutNumber || 'N/A'}\n`
                text += `Data: ${format(ticketData?.date || new Date(), 'dd/MM/yyyy HH:mm')}\n`
                text += `Profissional: ${ticketData?.professionalName}\n`
                text += `Cliente: ${ticketData?.clientName}\n\n`
                text += `DETALHES DA VENDA:\n`
                text += `--------------------------------\n`
                ticketData?.commissionableItems?.forEach((i: any) => {
                  text += `${i.item}\n`
                  text += `Valor: R$ ${i.price.toFixed(2)}\n`
                  text += `--------------------------------\n`
                })
                text += `\nBase de Cálculo: R$ ${ticketData?.commissionBase?.toFixed(2)}\n\n`
                text += `MEMÓRIA DE CÁLCULO:\n`
                ticketData?.memoryLines?.forEach((l: any) => {
                  text += `${l.label}: R$ ${l.value.toFixed(2)}\n`
                })
                text += `--------------------------------\n`
                text += `TOTAL A PAGAR: R$ ${ticketData?.netCommission?.toFixed(2)}\n`
                text += `================================\n`

                navigator.clipboard.writeText(text)
                setCopied(true)
                setTimeout(() => setCopied(false), 2000)
              }}
            >
              {copied ? (
                <CheckCircle2 className="w-4 h-4 mr-2" />
              ) : (
                <Copy className="w-4 h-4 mr-2" />
              )}
              {copied ? 'Copiado!' : 'Copiar Recibo'}
            </Button>
            <Button
              variant="outline"
              className="receipt-sheet-btn w-full font-sans"
              onClick={() => setTicketItem(null)}
            >
              Fechar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
