import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useToast } from '@/hooks/use-toast'
import { getErrorMessage } from '@/lib/pocketbase/errors'
import { phoneMask } from '@/lib/utils'
import { type OrgPlan } from '@/lib/plan'
import { PLAN_MODULE_LABELS } from '@/lib/onboarding'
import { modulesForPlan } from '@/hooks/use-org-plan'
import { createOnboardingBarbers, createOnboardingClient } from '@/services/onboarding'
import { StepActions } from './StepActions'

interface StepProps {
  orgId: string
  onBack?: () => void
  onSkip: () => void
  onNext: () => void
}

export function StepBarbers({ orgId, onBack, onSkip, onNext }: StepProps) {
  const { toast } = useToast()
  const [name, setName] = useState('')
  const [names, setNames] = useState<string[]>([])
  const [busy, setBusy] = useState(false)

  const add = () => {
    const v = name.trim()
    if (!v) return
    setNames((prev) => [...prev, v])
    setName('')
  }

  const save = async () => {
    setBusy(true)
    try {
      if (names.length) {
        await createOnboardingBarbers(orgId, names)
        toast({ title: `${names.length} barbeiro(s) cadastrado(s)` })
      }
      onNext()
    } catch (err) {
      toast({
        title: 'Erro ao salvar a equipe',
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
        <h3 className="font-display text-lg font-semibold">Equipe</h3>
        <p className="text-sm text-muted-foreground">
          Cadastre os barbeiros que atendem na barbearia. Comissões podem ser ajustadas depois em
          Equipe &amp; Comissões.
        </p>
      </div>
      <form
        className="flex items-end gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          add()
        }}
      >
        <div className="flex-1 space-y-2">
          <Label htmlFor="onboarding-barber-name">Nome do barbeiro</Label>
          <Input
            id="onboarding-barber-name"
            value={name}
            autoComplete="off"
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <Button type="submit" variant="secondary" disabled={!name.trim()}>
          <Plus className="mr-1 size-4" aria-hidden="true" />
          Adicionar
        </Button>
      </form>
      {names.length > 0 && (
        <ul className="space-y-1">
          {names.map((n, i) => (
            <li
              key={`${n}-${i}`}
              className="flex items-center justify-between rounded-md border border-border px-3 py-2 text-sm"
            >
              <span>{n}</span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label={`Remover ${n}`}
                onClick={() => setNames((prev) => prev.filter((_, j) => j !== i))}
              >
                <Trash2 className="size-4" aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      )}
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

/** Mostra só os módulos que o plano da org libera (mesma fonte do menu). */
export function StepPlan({
  plan,
  loadingPlan,
  onBack,
  onSkip,
  onNext,
}: {
  plan: OrgPlan
  loadingPlan: boolean
  onBack?: () => void
  onSkip: () => void
  onNext: () => void
}) {
  const allowed = modulesForPlan(plan)
  const labels = Object.entries(PLAN_MODULE_LABELS)
    .filter(([id]) => allowed.includes(id))
    .map(([, label]) => label)

  return (
    <div className="space-y-4">
      <div>
        <h3 className="font-display text-lg font-semibold">Configurações do plano</h3>
        <p className="text-sm text-muted-foreground">
          {loadingPlan
            ? 'Carregando o plano…'
            : 'Estes são os módulos disponíveis no seu plano. O menu mostra apenas eles.'}
        </p>
      </div>
      {!loadingPlan && (
        <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {labels.map((label) => (
            <li
              key={label}
              className="rounded-md border border-border bg-muted/40 px-3 py-2 text-sm"
            >
              {label}
            </li>
          ))}
        </ul>
      )}
      {!loadingPlan && plan === 'simples' && (
        <p className="text-sm text-muted-foreground">
          Produtos e Financeiro ficam disponíveis apenas no plano Completo. Para mudar de plano,
          fale com o suporte do sistema.
        </p>
      )}
      <StepActions
        onBack={onBack}
        onSkip={onSkip}
        onPrimary={onNext}
        primaryLabel="Continuar"
        busy={loadingPlan}
      />
    </div>
  )
}

export function StepClient({
  orgId,
  onBack,
  onSkip,
  onFinish,
}: {
  orgId: string
  onBack?: () => void
  onSkip: () => void
  onFinish: () => void
}) {
  const { toast } = useToast()
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [busy, setBusy] = useState(false)

  const save = async () => {
    if (!name.trim()) {
      onFinish()
      return
    }
    setBusy(true)
    try {
      await createOnboardingClient(orgId, { name: name.trim(), phone: phone.trim() })
      onFinish()
    } catch (err) {
      toast({
        title: 'Erro ao cadastrar o cliente',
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
        <h3 className="font-display text-lg font-semibold">Primeiro cliente</h3>
        <p className="text-sm text-muted-foreground">
          Cadastre um cliente para testar o fluxo. Se deixar o nome em branco, só conclui a
          configuração.
        </p>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="onboarding-client-name">Nome do cliente</Label>
          <Input
            id="onboarding-client-name"
            value={name}
            autoComplete="off"
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="onboarding-client-phone">WhatsApp</Label>
          <Input
            id="onboarding-client-phone"
            type="tel"
            inputMode="tel"
            autoComplete="off"
            placeholder="(00) 00000-0000"
            value={phone}
            onChange={(e) => setPhone(phoneMask(e.target.value))}
          />
        </div>
      </div>
      <StepActions
        onBack={onBack}
        onSkip={onSkip}
        onPrimary={save}
        primaryLabel={name.trim() ? 'Salvar e concluir' : 'Concluir'}
        busy={busy}
      />
    </div>
  )
}
