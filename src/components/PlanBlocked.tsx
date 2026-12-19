import { Lock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Link } from 'react-router-dom'

/** Tela de bloqueio: módulo existe, mas o plano da organização não libera. */
export function PlanBlocked({ moduleTitle }: { moduleTitle?: string }) {
  return (
    <div className="h-full min-h-[50vh] w-full flex flex-col items-center justify-center p-6 text-center">
      <div className="p-3 bg-muted rounded-full mb-3">
        <Lock className="size-6 text-muted-foreground" aria-hidden="true" />
      </div>
      <h2 className="text-lg font-bold mb-1">Módulo não incluído no plano</h2>
      <p className="text-sm text-muted-foreground mb-4 max-w-sm">
        {moduleTitle
          ? `O módulo ${moduleTitle} não está disponível no plano Simples da sua barbearia.`
          : 'Este módulo não está disponível no plano Simples da sua barbearia.'}{' '}
        Fale com o suporte para migrar para o plano Completo.
      </p>
      <Button asChild variant="outline" size="sm">
        <Link to="/dashboard">Voltar à Torre de Controle</Link>
      </Button>
    </div>
  )
}
