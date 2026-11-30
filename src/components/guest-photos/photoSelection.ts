export const MAX_PHOTOS = 10
export const MAX_PHOTO_MB = 15
const photoTypes = new Map([
  ['.jpg', 'image/jpeg'], ['.jpeg', 'image/jpeg'], ['.png', 'image/png'],
  ['.heic', 'image/heic'], ['.heif', 'image/heif'],
])
const allowedTypes = new Set(photoTypes.values())
export const photoAccept = [...photoTypes.keys(), ...allowedTypes].join(',')

export function guestPhotoType(file: File): string | undefined {
  const type = file.type.toLowerCase()
  if (allowedTypes.has(type)) return type
  if (!type || type === 'application/octet-stream') {
    return photoTypes.get(file.name.slice(file.name.lastIndexOf('.')).toLowerCase())
  }
}

export function photoKey(file: File): string {
  return JSON.stringify([file.name, file.size, file.lastModified])
}

export function addGuestPhotos(current: readonly File[], incoming: Iterable<File>) {
  const files = [...current]
  const keys = new Set(current.map(photoKey))
  const errors = new Set<string>()

  for (const file of incoming) {
    const key = photoKey(file)
    if (keys.has(key)) continue

    if (!guestPhotoType(file)) {
      errors.add('JPG, PNG, HEIC/HEIF 사진을 선택해 주세요.')
    } else if (file.size === 0) {
      errors.add('비어 있는 파일은 선택할 수 없어요.')
    } else if (file.size > MAX_PHOTO_MB * 1024 * 1024) {
      errors.add(`사진 한 장의 크기는 ${MAX_PHOTO_MB}MB 이하여야 해요.`)
    } else if (files.length >= MAX_PHOTOS) {
      errors.add(`한 번에 사진을 ${MAX_PHOTOS}장까지 고를 수 있어요.`)
    } else {
      files.push(file)
      keys.add(key)
    }
  }

  return { files, errors: [...errors] }
}
