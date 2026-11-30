export type AdminRequest = <T>(body: object, signal?: AbortSignal) => Promise<T>

export async function deleteAdminSelection(request: AdminRequest,
  action: 'admin-delete-rsvps' | 'admin-delete-entries' | 'admin-delete-photos',
  ids: readonly string[], onDeleted: (ids: string[]) => void) {
  for (let offset = 0; offset < ids.length; offset += 50) {
    const batch = ids.slice(offset, offset + 50)
    await request({ action, ids: batch })
    onDeleted(batch)
  }
}

export interface RsvpRow {
  id: string
  side: 'groom' | 'bride'
  name: string
  attending: boolean
  party_size: number
  meal: 'yes' | 'no' | 'undecided'
  phone: string | null
  memo: string | null
  created_at: string
}
