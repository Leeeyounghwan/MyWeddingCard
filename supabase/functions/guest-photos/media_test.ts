import { matchesPhotoHeader } from './media.ts'

Deno.test('allows the supported photo signatures and rejects a forged file type', () => {
  const bytes = (values: number[]) => new Uint8Array(values)
  const heif = (major: string, compatible: string) => {
    const header = new Uint8Array(20)
    new DataView(header.buffer).setUint32(0, 20)
    header.set(new TextEncoder().encode(`ftyp${major}`), 4)
    header.set(new TextEncoder().encode(compatible), 16)
    return header
  }

  for (const [file, type, allowed] of [
    [bytes([255, 216, 255, 224]), 'image/jpeg', true],
    [bytes([137, 80, 78, 71, 13, 10, 26, 10]), 'image/png', true],
    [heif('mif1', 'heic'), 'image/heic', true],
    [heif('mif1', 'avif'), 'image/heif', false],
    [bytes([137, 80, 78, 71]), 'image/png', false],
    [new TextEncoder().encode('<svg>'), 'image/jpeg', false],
  ] as const) {
    if (matchesPhotoHeader(file, type) !== allowed) throw new Error(`Unexpected file header result for ${type}`)
  }
})
