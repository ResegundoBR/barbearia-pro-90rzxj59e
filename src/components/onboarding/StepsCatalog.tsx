import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useToast } from '@/hooks/use-toast'
import { getErrorMessage } from '@/lib/pocketbase/errors'
import { DEFAULT_HOURS, SUGGESTED_SERVICES, WEEKDAYS, type DayHours } from '@/lib/onboarding'
import { createOnboardingServices, saveBusinessHours } from '@/services/onboarding'
import { StepActions } from './StepActions'

interface StepProps {
  orgId: string
  onBack?: () => void
  onSkip: () => void
  onNext: () => void
}

export function StepWelcome({
  orgName,
  onNext,
  onSkip,
}: {
  orgName: string
  onNext: () => void
  onSkip: () => void
}) {
  return (
    <div className="space-y-4">
      <h3 className="font-display text-xl font-bold">
        Bem-vindo(a) à {orgName || 'sua barbearia'}!
      </h3>
      <p className="text-sm text-muted-foreground">
        Em poucos minutos você deixa a barbearia pronta: horário de funcionamento, serviços, equipe
        e o primeiro cliente. Qualquer passo pode ser pulado e retomado depois pelo menu “Começar
        aqui”.
      </p>
      <StepActions onSkip={onSkip} onPrimary={onNext} primaryLabel="Começar" />
    </div>
  )
}

export function StepHours({ orgId, onBack, onSkip, onNext }: StepProps) {
  const { toast } = useToast()
  const [days, setDays] = useState<DayHours[]>(DEFAULT_HOURS)
  const [busy, setBusy] = useState(false)

  const patchDay = (day: number, patch: Partial<DayHours>) =>
    setDays((prev) => prev.map((d) => (d.day === day ? { ...d, ...patch } : d)))

  const save = async () => {
    const invalid = days.find((d) => d.active && d.close <= d.open)
    if (invalid) {
      toast({
        title: 'Horário inválido',
        description: `Confira ${WEEKDAYS[invalid.day]}: o fechamento precisa ser depois da abertura.`,
        variant: 'destructive',
      })
      return
    }
    setBusy(true)
    try {
      await saveBusinessHours(orgId, days)
      toast({ title: 'Horário de funcionamento salvo' })
      onNext()
    } catch (err) {
      toast({
        title: 'Erro ao salvar o horário',
        description: getErrorMessage(err),
        variant: 'destructive',
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-display text-lg font-semibold">Horário de funcionamento</h3>
        <p className="text-sm text-muted-foreground">
          Marque os dias em que a barbearia abre e informe o horário.
        </p>
      </div>
      <ul className="space-y-2">
        {days.map((d) => (
          <li
            key={d.day}
            className="grid grid-cols-1 gap-2 rounded-md border border-border p-3 sm:grid-cols-[10rem_1fr_1fr] sm:items-center"
          >
            <div className="flex items-center gap-2">
              <input
                id={`hours-day-${d.day}`}
                type="checkbox"
                className="size-4 accent-primary"
                checked={d.active}
                onChange={(e) => patchDay(d.day, { active: e.target.checked })}
              />
              <Label htmlFor={`hours-day-${d.day}`}>{WEEKDAYS[d.day]}</Label>
            </div>
            <div className="space-y-1">
              <Label htmlFor={`hours-open-${d.day}`} className="text-xs text-muted-foreground">
                Abertura
              </Label>
              <Input
                id={`hours-open-${d.day}`}
                type="time"
                value={d.open}
                disabled={!d.active}
                onChange={(e) => patchDay(d.day, { open: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor={`hours-close-${d.day}`} className="text-xs text-muted-foreground">
                Fechamento
              </Label>
              <Input
                id={`hours-close-${d.day}`}
                type="time"
                value={d.close}
                disabled={!d.active}
                onChange={(e) => patchDay(d.day, { close: e.target.value })}
              />
            </div>
          </li>
        ))}
      </ul>
      <StepActions
        onBack={onBack}
        onSkip={onSkip}
        onPrimary={save}
        primaryLabel="Salvar e continuar"
        busy={busy}
      />
    </div>
  )
}

interface ServiceDraft {
  key: number
  selected: boolean
  name: string
  duration: string
  price: string
}

const initialDrafts: ServiceDraft[] = SUGGESTED_SERVICES.map((s, i) => ({
  key: i,
  selected: true,
  name: s.name,
  duration: String(s.duration),
  price: String(s.price),
}))

export function StepServices({ orgId, onBack, onSkip, onNext }: StepProps) {
  const { toast } = useToast()
  const [drafts, setDrafts] = useState<ServiceDraft[]>(initialDrafts)
  const [busy, setBusy] = useState(false)

  const patch = (key: number, p: Partial<ServiceDraft>) =>
    setDrafts((prev) => prev.map((d) => (d.key === key ? { ...d, ...p } : d)))

  const addDraft = () =>
    setDrafts((prev) => [
      ...prev,
      {
        key: prev.length ? Math.max(...prev.map((d) => d.key)) + 1 : 0,
        selected: true,
        name: '',
        duration: '30',
        price: '',
      },
    ])

  const save = async () => {
    const chosen = drafts.filter((d) => d.selected)
    const invalid = chosen.find((d) => !d.name.trim() || !(Number(d.duration) > 0))
    if (invalid) {
      toast({
        title: 'Revise os serviços',
        description: 'Cada serviço marcado precisa de nome e duração maior que zero.',
        variant: 'destructive',
      })
      return
    }
    setBusy(true)
    try {
      if (chosen.length) {
        await createOnboardingServices(
          orgId,
          chosen.map((d) => ({
            name: d.name.trim(),
            duration: Math.round(Number(d.duration)),
            price: Number((d.price || '0').replace(',', '.')) || 0,
          })),
        )
        toast({ title: `${chosen.length} serviço(s) cadastrado(s)` })
      }
      onNext()
    } catch (err) {
      toast({
        title: 'Erro ao salvar os serviços',
        description: getErrorMessage(err),
        variant: 'destructive',
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-display text-lg font-semibold">Serviços</h3>
        <p className="text-sm text-muted-foreground">
          Estes são sugestões prontas. Edite os valores, desmarque o que não oferece ou adicione
          novos.
        </p>
      </div>
      <ul className="space-y-2">
        {drafts.map((d) => (
          <li key={d.key} className="space-y-2 rounded-md border border-border p-3">
            <div className="flex items-center gap-2">
              <input
                id={`svc-on-${d.key}`}
                type="checkbox"
                className="size-4 accent-primary"
                checked={d.selected}
                onChange={(e) => patch(d.key, { selected: e.target.checked })}
              />
              <Label htmlFor={`svc-on-${d.key}`}>Oferecer este serviço</Label>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <div className="space-y-1">
                <Label htmlFor={`svc-name-${d.key}`}>Nome</Label>
                <Input
                  id={`svc-name-${d.key}`}
                  value={d.name}
                  disabled={!d.selected}
                  autoComplete="off"
                  onChange={(e) => patch(d.key, { name: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor={`svc-duration-${d.key}`}>Duração (min)</Label>
                <Input
                  id={`svc-duration-${d.key}`}
                  type="number"
                  inputMode="numeric"
                  min={5}
                  step={5}
                  value={d.duration}
                  disabled={!d.selected}
                  onChange={(e) => patch(d.key, { duration: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor={`svc-price-${d.key}`}>Preço (R$)</Label>
                <Input
                  id={`svc-price-${d.key}`}
                  inputMode="decimal"
                  value={d.price}
                  disabled={!d.selected}
                  autoComplete="off"
                  onChange={(e) => patch(d.key, { price: e.target.value })}
                />
              </div>
            </div>
          </li>
        ))}
      </ul>
      <Button type="button" variant="secondary" onClick={addDraft}>
        <Plus className="mr-1 size-4" aria-hidden="true" />
        Adicionar outro serviço
      </Button>
      <StepActions
        onBack={onBack}
        onSkip={onSkip}
        onPrimary={save}
        primaryLabel="Salvar e continuar"
        busy={busy}
      />
    </div>
  )
}

export { Trash2 }
