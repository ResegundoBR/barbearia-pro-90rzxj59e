import { useState, useEffect } from 'react'
import pb from '@/lib/pocketbase/client'
import { useAuth } from '@/hooks/use-auth'
import { MODULES_BY_PLAN, type OrgPlan } from '@/lib/plan'

// Cache em nível de módulo: evita refetch a cada troca de tela; invalidado no logout/signIn.
let cachedPlan: OrgPlan | null = null
let planPromise: Promise<OrgPlan> | null = null

function invalidatePlanCache() {
  cachedPlan = null
  planPromise = null
}
try {
  const origClear = pb.authStore.clear.bind(pb.authStore)
  pb.authStore.clear = () => {
    invalidatePlanCache()
    return origClear()
  }
  pb.authStore.onChange(() => {
    if (!pb.authStore.isValid) invalidatePlanCache()
  })
} catch {
  /* silencioso: cache é apenas otimização */
}

async function fetchOrgPlan(): Promise<OrgPlan> {
  const orgId = pb.authStore.record?.organization_id
  if (!orgId) return 'completo'
  try {
    const rec = await pb.collection('organizations').getOne(orgId, { requestKey: null })
    return rec.billing_plan === 'simples' ? 'simples' : 'completo'
  } catch {
    return 'completo'
  }
}

export function useOrgPlan() {
  const { user } = useAuth()
  const [plan, setPlan] = useState<OrgPlan>(
    cachedPlan || (user?.organization_id ? 'completo' : 'completo'),
  )
  const [loadingPlan, setLoadingPlan] = useState(!cachedPlan)

  useEffect(() => {
    if (!user?.organization_id) {
      setLoadingPlan(false)
      return
    }
    if (cachedPlan) {
      setPlan(cachedPlan)
      setLoadingPlan(false)
      return
    }
    if (!planPromise) {
      planPromise = fetchOrgPlan().then((p) => {
        cachedPlan = p
        return p
      })
    }
    planPromise.then((p) => {
      setPlan(p)
      setLoadingPlan(false)
    })
  }, [user?.organization_id])

  const setPlanLocal = (p: OrgPlan) => {
    cachedPlan = p
    planPromise = Promise.resolve(p)
    setPlan(p)
  }

  return { plan, setPlanLocal, loadingPlan }
}

/** Lista de módulos que o plano da organização libera. */
export function modulesForPlan(plan: OrgPlan | null): string[] {
  if (!plan) return []
  return MODULES_BY_PLAN[plan]
}
