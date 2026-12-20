import pb from '@/lib/pocketbase/client'
import { ONBOARDING_STATE_KEY, type DayHours, type OnboardingState } from '@/lib/onboarding'

type OrgCollection = 'barbers' | 'services' | 'clients'

const byOrg = (orgId: string) => `organization_id="${orgId}"`

export async function countByOrg(collection: OrgCollection, orgId: string): Promise<number> {
  const res = await pb
    .collection(collection)
    .getList(1, 1, { filter: byOrg(orgId), requestKey: null })
  return res.totalItems
}

export async function getOrganizationName(orgId: string): Promise<string> {
  const rec = await pb.collection('organizations').getOne(orgId, { requestKey: null })
  return String(rec.name || '')
}

export interface OnboardingRecord {
  id: string
  state: OnboardingState
}

export async function getOnboardingRecord(orgId: string): Promise<OnboardingRecord | null> {
  try {
    const rec = await pb
      .collection('settings')
      .getFirstListItem(`key="${ONBOARDING_STATE_KEY}" && ${byOrg(orgId)}`, { requestKey: null })
    return { id: rec.id, state: (rec.value || {}) as OnboardingState }
  } catch (err: any) {
    if (err?.status === 404) return null
    throw err
  }
}

export async function saveOnboardingState(
  orgId: string,
  patch: Partial<OnboardingState>,
): Promise<void> {
  const existing = await getOnboardingRecord(orgId)
  const value: OnboardingState = {
    completed: false,
    dismissed: false,
    ...(existing?.state || {}),
    ...patch,
  }
  if (existing) {
    await pb.collection('settings').update(existing.id, { value }, { requestKey: null })
  } else {
    await pb
      .collection('settings')
      .create({ key: ONBOARDING_STATE_KEY, value, organization_id: orgId }, { requestKey: null })
  }
}

/** Grava os 7 dias (cria ou atualiza cada um). */
export async function saveBusinessHours(orgId: string, days: DayHours[]): Promise<void> {
  for (const d of days) {
    const data = {
      organization_id: orgId,
      day_of_week: String(d.day),
      open_time: d.open,
      close_time: d.close,
      is_active: d.active,
    }
    let existingId: string | null = null
    try {
      const rec = await pb
        .collection('business_hours')
        .getFirstListItem(`day_of_week="${d.day}" && ${byOrg(orgId)}`, { requestKey: null })
      existingId = rec.id
    } catch (err: any) {
      if (err?.status !== 404) throw err
    }
    if (existingId) {
      await pb.collection('business_hours').update(existingId, data, { requestKey: null })
    } else {
      await pb.collection('business_hours').create(data, { requestKey: null })
    }
  }
}

export interface NewService {
  name: string
  duration: number
  price: number
}

export async function createOnboardingServices(orgId: string, items: NewService[]): Promise<void> {
  for (const s of items) {
    await pb.collection('services').create(
      {
        organization_id: orgId,
        name: s.name,
        duration_minutes: s.duration,
        price: s.price,
        is_active: true,
      },
      { requestKey: null },
    )
  }
}

export async function createOnboardingBarbers(orgId: string, names: string[]): Promise<void> {
  for (const name of names) {
    await pb.collection('barbers').create({ organization_id: orgId, name }, { requestKey: null })
  }
}

export async function createOnboardingClient(
  orgId: string,
  client: { name: string; phone: string },
): Promise<void> {
  await pb.collection('clients').create(
    {
      organization_id: orgId,
      name: client.name,
      phone: client.phone,
      is_active: true,
    },
    { requestKey: null },
  )
}
