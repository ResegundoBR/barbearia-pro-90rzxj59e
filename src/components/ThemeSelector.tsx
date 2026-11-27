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

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="outline"
          className="w-full justify-start gap-2 h-9 min-h-[44px] md:h-9 md:min-h-0"
          aria-label={`Tema atual: ${theme === 'system' ? 'Sistema' : isDark ? 'Escuro' : 'Claro'}. Alterar tema`}
        >
          {theme === 'system' ? (
            <Monitor className="size-4" />
          ) : isDark ? (
            <Moon className="size-4" />
          ) : (
            <Sun className="size-4" />
          )}
          <span className="text-sm">
            {theme === 'system' ? 'Sistema' : isDark ? 'Escuro' : 'Claro'}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" side={mounted ? 'top' : undefined} className="w-40">
        <DropdownMenuRadioGroup value={theme} onValueChange={setTheme}>
          <DropdownMenuRadioItem value="light">
            <Sun className="size-4 mr-2" /> Claro
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="dark">
            <Moon className="size-4 mr-2" /> Escuro
          </DropdownMenuRadioItem>
          <DropdownMenuRadioItem value="system">
            <Monitor className="size-4 mr-2" /> Sistema
          </DropdownMenuRadioItem>
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
