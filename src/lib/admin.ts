export type AdminRequest = <T>(body: object, signal?: AbortSignal) => Promise<T>

export function formatKoreanPhone(value: string): string {
  if (!/^[\d\s()-]+$/.test(value)) return value
  const number = value.replace(/\D/g, '')
  if (/^(010|070)\d{8}$/.test(number)) return number.replace(/^(\d{3})(\d{4})(\d{4})$/, '$1-$2-$3')
  if (/^1[568]\d{6}$/.test(number)) return number.replace(/^(\d{4})(\d{4})$/, '$1-$2')

  const parts = number.match(/^(02|0(?:3[1-3]|4[1-4]|5[1-5]|6[1-4])|01[16789]|0[68]0|050\d)(\d{3,4})(\d{4})$/)
  return parts ? parts.slice(1).join('-') : value
}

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
