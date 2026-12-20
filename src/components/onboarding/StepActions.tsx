import { Button } from '@/components/ui/button'

interface StepActionsProps {
  onBack?: () => void
  onSkip: () => void
  onPrimary: () => void
  primaryLabel: string
  busy?: boolean
}

export function StepActions({ onBack, onSkip, onPrimary, primaryLabel, busy }: StepActionsProps) {
  return (
    <div className="flex flex-col-reverse gap-2 pt-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap gap-2">
        {onBack && (
          <Button type="button" variant="ghost" onClick={onBack} disabled={busy}>
            Voltar
          </Button>
        )}
        <Button type="button" variant="outline" onClick={onSkip} disabled={busy}>
          Pular e fazer depois
        </Button>
      </div>
      <Button type="button" onClick={onPrimary} disabled={busy}>
        {primaryLabel}
      </Button>
    </div>
  )
}
