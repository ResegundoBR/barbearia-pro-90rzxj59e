import { Rocket } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { SheetClose } from '@/components/ui/sheet'
import { SidebarMenuItem, SidebarMenuButton } from '@/components/ui/sidebar'
import { ONBOARDING_EVENT_OPEN } from '@/lib/onboarding'

function requestOpen() {
  window.dispatchEvent(new Event(ONBOARDING_EVENT_OPEN))
}

interface OnboardingMenuItemProps {
  visible: boolean
  variant: 'sidebar' | 'sheet'
}

/** Item "Começar aqui" do menu, enquanto o onboarding estiver incompleto. */
export function OnboardingMenuItem({ visible, variant }: OnboardingMenuItemProps) {
  if (!visible) return null

  if (variant === 'sheet') {
    return (
      <SheetClose asChild>
        <button
          type="button"
          onClick={() => setTimeout(requestOpen, 150)}
          className="flex items-center gap-3 rounded-md px-3 py-2 text-sm font-semibold text-primary transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <Rocket className="size-4" aria-hidden="true" />
          <span>Primeiros passos</span>
          <Badge className="ml-auto">Começar aqui</Badge>
        </button>
      </SheetClose>
    )
  }

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        onClick={requestOpen}
        tooltip="Começar aqui"
        className="font-semibold text-primary"
      >
        <Rocket />
        <span>Primeiros passos</span>
        <Badge className="ml-auto">Começar aqui</Badge>
      </SidebarMenuButton>
    </SidebarMenuItem>
  )
}
