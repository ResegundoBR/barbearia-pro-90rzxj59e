/**
 * Planos por organização.
 * O plano é um campo da coleção "organizations" (values: simples | completo)
 * e define o TETO de módulos que a barbearia pode usar. As permissões por
 * perfil (Configurações → Permissões de Acesso) continuam valendo DENTRO
 * desse teto (interseção: plano da org ∩ permissões do perfil).
 */
export type OrgPlan = 'simples' | 'completo'

/** Módulos do preset SIMPLES (fábrica de barbearias novas). */
export const SIMPLE_PLAN_MODULES = [
  'dashboard',
  'agenda',
  'fila',
  'clientes',
  'estoque',
  'staff',
  'checkout',
  'settings',
] as const

/** Sub-permissões extras que o SIMPLES inclui dentro dos módulos acima:
 *  fila usa a agenda; dashboard mostra apenas as abas/blocos essenciais. */
export const SIMPLE_PLAN_EXTRAS = [
  'dash_tab_overview',
  'dash_block_revenue',
  'dash_block_clients',
  'dash_block_new_clients',
  'dash_block_alerts',
] as const

export const COMPLETE_PLAN_MODULES = [
  'dashboard',
  'agenda',
  'fila',
  'clientes',
  'estoque',
  'produtos',
  'fornecedores',
  'staff',
  'checkout',
  'financeiro',
  'users',
  'settings',
] as const

export const PLAN_LABELS: Record<OrgPlan, string> = {
  simples: 'Simples',
  completo: 'Completo',
}

export const MODULES_BY_PLAN: Record<OrgPlan, string[]> = {
  simples: [...SIMPLE_PLAN_MODULES, ...SIMPLE_PLAN_EXTRAS],
  completo: [...COMPLETE_PLAN_MODULES, '*'],
}

export const PLAN_VALUES: OrgPlan[] = ['simples', 'completo']

export function isOrgPlan(v: unknown): v is OrgPlan {
  return v === 'simples' || v === 'completo'
}
