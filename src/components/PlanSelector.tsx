import { useState } from 'react'
import pb from '@/lib/pocketbase/client'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { useToast } from '@/hooks/use-toast'
import { getErrorMessage } from '@/lib/pocketbase/errors'
import { PLAN_LABELS, type OrgPlan } from '@/lib/plan'
import { useOrgPlan } from '@/hooks/use-org-plan'
import { usePermissions } from '@/hooks/use-permissions'

/**
 * Seletor de plano da organização (Simples/Completo).
 * Visível APENAS para o dono do sistema (isSystemOwner).
 * A troca atualiza o org no banco e reflete menu/rotas na hora.
 */
export function PlanSelector() {
  const { isAdmin, isSystemOwner } = usePermissions()
  const { plan, setPlanLocal } = useOrgPlan()
  const { toast } = useToast()
  const [saving, setSaving] = useState(false)

  if (!isAdmin || !isSystemOwner) return null

  const handleChange = async (checked: boolean) => {
    const next: OrgPlan = checked ? 'completo' : 'simples'
    const orgId = pb.authStore.record?.organization_id
    const previous = plan
    setSaving(true)
    setPlanLocal(next) // reflete menu/rotas na hora (otimista)
    try {
      if (orgId) {
        await pb.collection('organizations').update(orgId, { billing_plan: next })
      }
      toast({ title: `Plano alterado para ${PLAN_LABELS[next]}` })
    } catch (err) {
      setPlanLocal(previous)
      toast({
        title: 'Erro ao alterar plano',
        description: getErrorMessage(err),
        variant: 'destructive',
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="flex items-center justify-between gap-3 rounded-lg border bg-background p-3">
      <div className="space-y-0.5">
        <Label htmlFor="org-plan-switch" className="font-medium">
          Plano da Barbearia
        </Label>
        <p className="text-xs text-muted-foreground">
          {plan === 'simples'
            ? 'Simples: Torre de Controle, Agenda, Fila, Clientes, Serviços & Pacotes, Equipe, Checkout e Configurações.'
            : 'Completo: todos os módulos do sistema.'}
        </p>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <span
          className={plan === 'simples' ? 'text-sm font-semibold' : 'text-sm text-muted-foreground'}
        >
          Simples
        </span>
        <Switch
          id="org-plan-switch"
          checked={plan === 'completo'}
          onCheckedChange={handleChange}
          disabled={saving}
          aria-label="Alternar plano da barbearia entre Simples e Completo"
        />
        <span
          className={
            plan === 'completo' ? 'text-sm font-semibold' : 'text-sm text-muted-foreground'
          }
        >
          Completo
        </span>
      </div>
    </div>
  )
}
