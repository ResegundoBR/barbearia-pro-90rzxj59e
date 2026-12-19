import { useState, useEffect, useMemo } from 'react'
import pb from '@/lib/pocketbase/client'
import { useAuth } from '@/hooks/use-auth'
import { useOrgPlan, modulesForPlan } from '@/hooks/use-org-plan'
import { SIMPLE_PLAN_EXTRAS } from '@/lib/plan'

const defaultPerms = {
  Admin: ['*'],
  Socio: [
    'agenda',
    'clientes',
    'checkout',
    'staff',
    'dash_tab_overview',
    'dash_block_revenue',
    'dash_block_clients',
    'dash_block_new_clients',
    'dash_block_ticket_serv',
    'dash_block_ticket_prod',
    'dash_block_peak',
    'dash_block_history',
    'dash_block_top_sellers',
    'dash_block_forecast',
    'dash_block_alerts',
  ],
  Autonomo: [
    'agenda',
    'dash_tab_overview',
    'dash_block_revenue',
    'dash_block_history',
    'dash_block_peak',
    'dash_block_forecast',
  ],
}

let cachedPerms: any = null
let permsPromise: Promise<any> | null = null

export function usePermissions() {
  const { user } = useAuth()
  const { plan } = useOrgPlan()

  // Dono do SISTEMA (Reginaldo) — identifica quem pode trocar o plano da org.
  // alissonmayer7@gmail.com é administrador técnico (cofundador) e também vê o seletor.
  const isSystemOwner =
    user?.email === 'reginaldo.segundo@planagroup.com.br' ||
    user?.email === 'alissonmayer7@gmail.com'

  const isAdmin = user?.access_level === 'Admin' || isSystemOwner

  const [rolePerms, setRolePerms] = useState<any>(cachedPerms || defaultPerms)
  const [loadingPerms, setLoadingPerms] = useState(!cachedPerms)

  useEffect(() => {
    if (cachedPerms) {
      setLoadingPerms(false)
      return
    }
    if (!permsPromise) {
      permsPromise = pb
        .collection('settings')
        .getFirstListItem('key="role_permissions"', { requestKey: null })
        .then((r) => {
          cachedPerms = r.value || defaultPerms
          return cachedPerms
        })
        .catch(() => {
          cachedPerms = defaultPerms
          return cachedPerms
        })
    }
    permsPromise.then((perms) => {
      setRolePerms(perms)
      setLoadingPerms(false)
    })
  }, [])

  const allowedModules = useMemo(() => {
    const roleList =
      rolePerms[user?.access_level || 'Autonomo'] ||
      defaultPerms[user?.access_level as keyof typeof defaultPerms] ||
      []

    // Interseção: plano da organização ∩ permissões do perfil.
    // O plano é o TETO; dentro dele, valem as permissões de perfil.
    const planModules = modulesForPlan(plan)
    if (planModules.includes('*')) return roleList
    return roleList.includes('*') ? planModules : roleList.filter((m) => planModules.includes(m))
  }, [rolePerms, user?.access_level, plan])

  const hasAccess = (module: string) => {
    if (isAdmin && (!plan || plan === 'completo')) return true
    if (isAdmin) {
      // Dono do sistema na org Simples: o plano também é teto para ele,
      // exceto Configurações (onde ele troca o plano). Dentro do teto, o dono
      // enxerga os módulos do preset Simples, incluindo os blocos extras.
      if (module === 'settings') return true
      return (
        modulesForPlan(plan).includes(module) ||
        SIMPLE_PLAN_EXTRAS.includes(module as (typeof SIMPLE_PLAN_EXTRAS)[number])
      )
    }
    if (allowedModules.includes('*')) return true

    if ((module === 'settings' || module === 'users') && user?.access_level === 'Socio') {
      // Teto do plano também vale para Sócio: org Simples não abre /users.
      return plan === 'completo' || module === 'settings' || allowedModules.includes(module)
    }
    if ((module === 'users' || module === 'staff') && user?.access_level === 'Autonomo') {
      // No Simples, /users fica de fora (usuários/acessos são do Completo).
      return plan === 'completo' || module === 'staff' || allowedModules.includes(module)
    }

    if (
      module.startsWith('staff_') &&
      allowedModules.includes('staff') &&
      user?.access_level !== 'Autonomo'
    )
      return true
    // dash_*: o perfil libera o grupo (via 'dashboard'), mas o plano da org
    // continua sendo o teto — blocos exclusivos do Completo não aparecem no Simples.
    if (module.startsWith('dash_') && allowedModules.includes('dashboard')) {
      const roleList: string[] =
        rolePerms[user?.access_level || 'Autonomo'] ||
        defaultPerms[user?.access_level as keyof typeof defaultPerms] ||
        []
      const perfilLibera =
        roleList.includes('*') ||
        roleList.includes(module) ||
        !roleList.some((m) => m.startsWith('dash_')) // perfil não lista dashes: herda do grupo
      if (!perfilLibera) return false
      return (
        plan === 'completo' ||
        SIMPLE_PLAN_EXTRAS.includes(module as (typeof SIMPLE_PLAN_EXTRAS)[number])
      )
    }

    return allowedModules.includes(module)
  }

  return { hasAccess, rolePerms, isAdmin, isSystemOwner, loadingPerms }
}
