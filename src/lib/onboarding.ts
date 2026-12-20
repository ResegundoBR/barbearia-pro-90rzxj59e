/**
 * Assistente de primeiro acesso (onboarding) das barbearias recém-criadas.
 * O progresso fica na coleção "settings" (key "onboarding") da própria org.
 */
export type OnboardingStep = 'welcome' | 'hours' | 'services' | 'barbers' | 'plan' | 'client'

export const ONBOARDING_STEPS: OnboardingStep[] = [
  'welcome',
  'hours',
  'services',
  'barbers',
  'plan',
  'client',
]

export const ONBOARDING_STATE_KEY = 'onboarding'
export const ONBOARDING_EVENT_OPEN = 'onboarding-open'
export const ONBOARDING_EVENT_CHANGED = 'onboarding-changed'

export interface OnboardingState {
  completed: boolean
  /** true quando o usuário pulou o assistente (não reabre sozinho, mas o badge continua). */
  dismissed: boolean
}

export const WEEKDAYS = [
  'Domingo',
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
]

export interface DayHours {
  day: number
  active: boolean
  open: string
  close: string
}

export const DEFAULT_HOURS: DayHours[] = [0, 1, 2, 3, 4, 5, 6].map((day) => ({
  day,
  active: day !== 0,
  open: '09:00',
  close: '19:00',
}))

export interface SuggestedService {
  name: string
  duration: number
  price: number
}

/** Sugestões iniciais — o usuário edita ou desmarca antes de salvar. */
export const SUGGESTED_SERVICES: SuggestedService[] = [
  { name: 'Corte masculino', duration: 30, price: 45 },
  { name: 'Barba', duration: 20, price: 30 },
  { name: 'Corte + barba', duration: 50, price: 70 },
  { name: 'Sobrancelha', duration: 10, price: 15 },
  { name: 'Pezinho', duration: 15, price: 15 },
]

/** Rótulos dos módulos (mesmos nomes do menu lateral). */
export const PLAN_MODULE_LABELS: Record<string, string> = {
  dashboard: 'Torre de Controle',
  agenda: 'Agenda',
  fila: 'Fila de Atendimento',
  clientes: 'Clientes',
  estoque: 'Serviços & Pacotes',
  produtos: 'Produtos',
  fornecedores: 'Compras/Fornec.',
  staff: 'Equipe & Comissões',
  checkout: 'Checkout (POS)',
  financeiro: 'Financeiro',
  users: 'Usuários e Acessos',
  settings: 'Configurações',
}
