import { useEffect, useRef, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { useToast } from '@/hooks/use-toast'
import { useOrgPlan } from '@/hooks/use-org-plan'
import type { OnboardingInfo } from '@/hooks/use-onboarding'
import { getErrorMessage } from '@/lib/pocketbase/errors'
import {
  ONBOARDING_EVENT_CHANGED,
  ONBOARDING_EVENT_OPEN,
  ONBOARDING_STEPS,
  type OnboardingState,
  type OnboardingStep,
} from '@/lib/onboarding'
import { saveOnboardingState } from '@/services/onboarding'
import { StepClient, StepBarbers, StepPlan } from './StepsTeam'
import { StepHours, StepServices, StepWelcome } from './StepsCatalog'

function notifyChanged() {
  window.dispatchEvent(new Event(ONBOARDING_EVENT_CHANGED))
}

/** Assistente de primeiro acesso. Abre sozinho em org vazia e pelo badge "Começar aqui". */
export function OnboardingWizard({ onboarding }: { onboarding: OnboardingInfo }) {
  const { toast } = useToast()
  const { plan, loadingPlan } = useOrgPlan()
  const [open, setOpen] = useState(false)
  const [step, setStep] = useState<OnboardingStep>('welcome')
  const autoOpened = useRef(false)
  const { orgId } = onboarding

  useEffect(() => {
    if (onboarding.autoOpen && !autoOpened.current) {
      autoOpened.current = true
      setOpen(true)
    }
  }, [onboarding.autoOpen])

  useEffect(() => {
    const handleOpen = () => {
      setStep('welcome')
      setOpen(true)
    }
    window.addEventListener(ONBOARDING_EVENT_OPEN, handleOpen)
    return () => window.removeEventListener(ONBOARDING_EVENT_OPEN, handleOpen)
  }, [])

  const persist = async (patch: Partial<OnboardingState>) => {
    if (!orgId) return
    try {
      await saveOnboardingState(orgId, patch)
      notifyChanged()
    } catch (err) {
      toast({
        title: 'Não foi possível salvar o progresso',
        description: getErrorMessage(err),
        variant: 'destructive',
      })
    }
  }

  const index = ONBOARDING_STEPS.indexOf(step)
  const goTo = (i: number) =>
    setStep(ONBOARDING_STEPS[Math.min(Math.max(i, 0), ONBOARDING_STEPS.length - 1)])
  // Qualquer avanço registra que o onboarding foi iniciado (mantém o badge).
  const goNext = () => {
    void persist({})
    goTo(index + 1)
  }
  const goBack = () => goTo(index - 1)

  // "Pular e fazer depois" (e fechar pelo X/Esc): fecha e não reabre sozinho.
  const handleSkip = () => {
    setOpen(false)
    void persist({ dismissed: true })
  }

  const handleOpenChange = (next: boolean) => {
    if (next) setOpen(true)
    else handleSkip()
  }

  const handleFinish = async () => {
    if (!orgId) return
    try {
      await saveOnboardingState(orgId, { completed: true, dismissed: false })
      notifyChanged()
      setOpen(false)
      toast({
        title: 'Barbearia configurada!',
        description: 'Você pode revisar tudo pelo menu quando quiser.',
      })
    } catch (err) {
      toast({
        title: 'Erro ao concluir a configuração',
        description: getErrorMessage(err),
        variant: 'destructive',
      })
    }
  }

  if (!onboarding.canManage) return null

  const common = { orgId, onSkip: handleSkip }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[90dvh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-display">Primeiros passos</DialogTitle>
          <DialogDescription>
            Passo {index + 1} de {ONBOARDING_STEPS.length}
          </DialogDescription>
        </DialogHeader>

        {step === 'welcome' && (
          <StepWelcome orgName={onboarding.orgName} onNext={goNext} onSkip={handleSkip} />
        )}
        {step === 'hours' && <StepHours {...common} onBack={goBack} onNext={goNext} />}
        {step === 'services' && <StepServices {...common} onBack={goBack} onNext={goNext} />}
        {step === 'barbers' && <StepBarbers {...common} onBack={goBack} onNext={goNext} />}
        {step === 'plan' && (
          <StepPlan
            plan={plan}
            loadingPlan={loadingPlan}
            onBack={goBack}
            onSkip={handleSkip}
            onNext={goNext}
          />
        )}
        {step === 'client' && <StepClient {...common} onBack={goBack} onFinish={handleFinish} />}
      </DialogContent>
    </Dialog>
  )
}
