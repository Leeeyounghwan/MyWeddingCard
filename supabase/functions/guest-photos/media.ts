const png = [137, 80, 78, 71, 13, 10, 26, 10]
const heifBrands = new Set(['mif1', 'msf1', 'heic', 'heix', 'hevc', 'hevx', 'heim', 'heis'])
const avifBrands = new Set(['avif', 'avis'])

export function matchesPhotoHeader(bytes: Uint8Array, contentType: string): boolean {
  if (contentType === 'image/jpeg') return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
  if (contentType === 'image/png') return png.every((byte, index) => bytes[index] === byte)
  if (contentType !== 'image/heic' && contentType !== 'image/heif') return false
  if (bytes.length < 16) return false

  const fourCC = (offset: number) => String.fromCharCode(...bytes.subarray(offset, offset + 4))
  if (fourCC(4) !== 'ftyp') return false
  const boxSize = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(0)
  if (boxSize < 16) return false
  const brands = [fourCC(8)]
  for (let offset = 16; offset + 4 <= Math.min(boxSize, bytes.length); offset += 4) {
    brands.push(fourCC(offset))
  }
  return brands.some((brand) => heifBrands.has(brand)) && !brands.some((brand) => avifBrands.has(brand))
}
