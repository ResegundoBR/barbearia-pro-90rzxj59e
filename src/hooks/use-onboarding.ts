import { useCallback, useEffect, useState } from 'react'
import pb from '@/lib/pocketbase/client'
import { useAuth } from '@/hooks/use-auth'
import { usePermissions } from '@/hooks/use-permissions'
import { ONBOARDING_EVENT_CHANGED, type OnboardingState } from '@/lib/onboarding'
import { countByOrg, getOnboardingRecord, getOrganizationName } from '@/services/onboarding'

interface OnboardingData {
  loading: boolean
  orgName: string
  /** Org sem barbeiros, serviços nem clientes. */
  isEmpty: boolean
  state: OnboardingState | null
}

const initialData: OnboardingData = { loading: true, orgName: '', isEmpty: false, state: null }

/**
 * Estado do onboarding da organização do usuário logado.
 * - autoOpen: org vazia, não concluída e não pulada → abre sozinho.
 * - showBadge: não concluída e (org vazia ou já iniciada) → badge "Começar aqui".
 * Usar UMA instância (no Layout) e repassar os valores.
 */
export function useOnboarding() {
  const { user } = useAuth()
  const { isAdmin } = usePermissions()
  const orgId = user?.organization_id || pb.authStore.record?.organization_id || ''
  const canManage = !!orgId && (isAdmin || user?.access_level === 'Socio')
  const [data, setData] = useState<OnboardingData>(initialData)

  const load = useCallback(async () => {
    if (!canManage) {
      setData({ ...initialData, loading: false })
      return
    }
    try {
      const [barbers, services, clients, orgName, record] = await Promise.all([
        countByOrg('barbers', orgId),
        countByOrg('services', orgId),
        countByOrg('clients', orgId),
        getOrganizationName(orgId),
        getOnboardingRecord(orgId),
      ])
      setData({
        loading: false,
        orgName,
        isEmpty: barbers === 0 && services === 0 && clients === 0,
        state: record?.state ?? null,
      })
    } catch {
      setData({ ...initialData, loading: false })
    }
  }, [canManage, orgId])

  useEffect(() => {
    void load()
    window.addEventListener(ONBOARDING_EVENT_CHANGED, load)
    return () => window.removeEventListener(ONBOARDING_EVENT_CHANGED, load)
  }, [load])

  const completed = data.state?.completed === true
  const dismissed = data.state?.dismissed === true

  return {
    orgId,
    canManage,
    orgName: data.orgName,
    loading: data.loading,
    completed,
    autoOpen: canManage && !data.loading && data.isEmpty && !completed && !dismissed,
    showBadge: canManage && !data.loading && !completed && (data.isEmpty || data.state !== null),
  }
}

export type OnboardingInfo = ReturnType<typeof useOnboarding>
