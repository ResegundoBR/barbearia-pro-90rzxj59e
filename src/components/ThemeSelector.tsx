import { useEffect, useState } from 'react'
import { useTheme } from 'next-themes'
import { Monitor, Moon, Sun } from 'lucide-react'
import { cn } from '@/lib/utils'
import { SYSTEM_THEME_CLASS } from '@/components/theme-config'
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip'

/** Temas do seletor. "system" é o tema fixo da marca (petróleo + dourado),
 *  mapeado para o tema "petroleo" do next-themes — não segue o esquema do aparelho. */
export const THEME_OPTIONS = [
  { value: 'light', label: 'Claro', icon: Sun },
  { value: 'dark', label: 'Escuro', icon: Moon },
  { value: 'system', label: 'Sistema', icon: Monitor },
] as const

/** Valor do seletor ("system") → tema real do next-themes ("petroleo"). */
const VALUE_TO_THEME: Record<string, string> = {
  light: 'light',
  dark: 'dark',
  system: SYSTEM_THEME_CLASS,
}

/** Tema real do next-themes → valor lógico do seletor. */
const THEME_TO_VALUE: Record<string, string> = {
  light: 'light',
  dark: 'dark',
  [SYSTEM_THEME_CLASS]: 'system',
}

export function ThemeSelector({ className }: { className?: string }) {
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)

  useEffect(() => setMounted(true), [])

  const current = mounted ? (THEME_TO_VALUE[theme ?? 'dark'] ?? 'light') : null

  const apply = (value: string) => {
    setTheme(VALUE_TO_THEME[value] ?? 'dark')
  }

  return (
    <TooltipProvider delayDuration={300}>
      <div
        className={cn('flex items-center gap-1', className)}
        role="group"
        aria-label="Selecionar tema"
      >
        {THEME_OPTIONS.map(({ value, label, icon: Icon }) => (
          <Tooltip key={value}>
            <TooltipTrigger asChild>
              <button
                type="button"
                onClick={() => apply(value)}
                aria-pressed={current === value}
                aria-label={`Tema ${label}`}
                className={cn(
                  'inline-flex h-8 w-8 items-center justify-center rounded-md border transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring',
                  current === value
                    ? 'bg-primary/15 text-primary border-primary/40'
                    : 'text-muted-foreground hover:bg-muted hover:text-foreground border-transparent',
                )}
              >
                <Icon className="size-4" />
              </button>
            </TooltipTrigger>
            <TooltipContent side="top">{label}</TooltipContent>
          </Tooltip>
        ))}
      </div>
    </TooltipProvider>
  )
}
