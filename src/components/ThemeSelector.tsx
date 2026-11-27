import { useEffect, useState } from 'react'
import { useTheme } from 'next-themes'
import { Monitor, Moon, Sun } from 'lucide-react'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Button } from '@/components/ui/button'

/** Temas do seletor. "system" é o tema fixo da marca (petróleo + dourado),
 *  mapeado para a classe .petroleo no <html> — não segue o esquema do aparelho. */
export const THEME_OPTIONS = [
  { value: 'light', label: 'Claro', icon: Sun },
  { value: 'dark', label: 'Escuro', icon: Moon },
  { value: 'system', label: 'Sistema', icon: Monitor },
] as const

const VALUE_TO_CLASS: Record<string, string> = {
  light: 'light',
  dark: 'dark',
  system: 'petroleo',
}

export function ThemeSelector() {
  const { theme, setTheme, resolvedTheme } = useTheme()
  const [mounted, setMounted] = useState(false)

  useEffect(() => setMounted(true), [])

  // Evita divergência entre servidor e cliente na hidratação
  if (!mounted) {
    return (
      <Button variant="outline" className="w-full justify-start gap-2 h-9 min-h-[44px]" disabled>
        <Sun className="size-4" />
        <span className="text-sm">Tema</span>
      </Button>
    )
  }

  const isDark = resolvedTheme === 'dark'
  const currentLabel =
    THEME_OPTIONS.find((o) => o.value === theme)?.label ?? (isDark ? 'Escuro' : 'Claro')

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          className="w-full justify-start gap-2 h-9 min-h-[44px] md:h-9 md:min-h-0"
          aria-label={`Tema atual: ${currentLabel}. Alterar tema`}
        >
          {(() => {
            const Icon = THEME_OPTIONS.find((o) => o.value === theme)?.icon ?? (isDark ? Moon : Sun)
            return <Icon className="size-4" />
          })()}
          <span className="text-sm">{currentLabel}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" side={mounted ? 'top' : undefined} className="w-40">
        <DropdownMenuRadioGroup value={theme} onValueChange={setTheme}>
          {THEME_OPTIONS.map(({ value, label, icon: Icon }) => (
            <DropdownMenuRadioItem key={value} value={value}>
              <Icon className="size-4 mr-2" /> {label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
