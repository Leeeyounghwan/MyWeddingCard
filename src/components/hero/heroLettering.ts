import { ceremony, venue } from '../../data/wedding'
import { fullDateKo } from '../../lib/date'
import { handwritingDesign, type Letter } from '../handwriting/Handwriting'
import { koreanHandwriting } from '../handwriting/koreanHandwriting'

// 표지 제목과 같은 둥근 펜 획을 사용합니다.
const digits: Record<string, string> = {
  '0': 'M 19 10 C 1 10 2 63 19 64 C 37 65 37 9 19 10',
  '1': 'M 9 23 Q 17 17 21 10 Q 20 37 21 64',
  '2': 'M 7 19 C 12 6 33 7 32 22 C 32 37 12 47 7 63 Q 20 63 33 62',
  '3': 'M 8 15 C 29 2 43 25 21 34 C 40 34 38 63 19 64 Q 11 64 6 59',
  '4': 'M 24 10 Q 13 25 6 44 L 34 44 M 26 12 Q 25 39 26 65',
  '5': 'M 31 11 Q 20 12 11 12 L 8 33 C 35 22 44 62 20 64 Q 10 64 5 58',
  '6': 'M 30 12 C 8 4 5 31 7 50 C 9 72 37 66 34 47 C 31 32 14 33 7 44',
  '7': 'M 6 12 Q 20 10 33 11 Q 18 34 15 64',
  '8': 'M 20 34 C 2 29 4 10 19 10 C 33 9 38 26 20 34 C -1 41 4 64 19 64 C 38 64 41 43 20 34',
  '9': 'M 33 29 C 29 48 8 41 7 26 C 5 7 32 4 33 24 Q 35 45 23 64',
}

const hangul: Record<string, string> = {
  년: 'M 9 12 Q 7 22 9 32 L 28 30 M 34 16 L 49 16 M 35 25 L 50 25 M 50 8 Q 49 26 50 38 M 17 46 Q 16 59 19 65 Q 34 65 51 63',
  // ㅇ + ㅝ + ㄹ을 분리해 '월'이 '울'처럼 보이지 않도록 획을 명확히 합니다.
  월: 'M 24 7 C 10 5 7 18 19 23 C 30 27 40 18 33 9 C 31 7 27 7 24 7 M 7 31 Q 19 27 33 31 M 23 27 L 22 43 M 43 9 Q 41 28 42 48 M 37 29 L 27 29 M 10 49 Q 28 46 49 49 M 46 49 L 46 56 L 17 56 L 18 65 Q 31 67 49 63',
  일: 'M 22 11 C 5 9 7 32 23 30 C 38 30 37 10 22 11 M 48 8 Q 47 24 48 37 M 14 45 L 48 44 L 47 54 L 16 54 L 17 65 Q 32 66 49 64',
  요: 'M 30 12 C 7 11 10 40 30 38 C 51 37 51 12 30 12 M 20 38 L 19 56 M 40 38 L 41 56 M 7 57 Q 30 57 55 55',
  오: 'M 30 12 C 9 10 10 38 30 37 C 50 36 51 12 30 12 M 29 41 L 29 56 M 6 57 Q 31 57 55 55',
  전: 'M 9 13 Q 21 12 34 13 M 22 14 Q 18 29 7 38 M 20 23 Q 29 30 35 36 M 37 24 L 50 24 M 50 8 L 50 41 M 17 47 Q 16 59 19 65 Q 34 65 51 63',
  후: 'M 22 10 Q 30 8 38 10 M 10 19 Q 30 17 49 18 M 30 24 C 12 23 13 42 30 40 C 47 39 46 24 30 24 M 6 49 Q 31 49 54 47 M 29 49 L 30 66',
  시: 'M 22 12 Q 21 34 7 48 M 21 26 Q 27 37 36 46 M 50 8 Q 49 37 50 65',
  웨: 'M 18 13 C 5 12 6 34 18 33 C 31 33 32 13 18 13 M 5 43 L 33 42 M 20 43 L 19 59 M 34 28 L 42 28 M 42 10 L 41 62 M 52 8 Q 51 35 52 64',
  스: 'M 30 12 Q 27 31 9 40 M 28 22 Q 39 36 51 40 M 6 57 Q 31 57 55 55',
  턴: 'M 9 13 Q 21 12 34 13 M 9 13 L 9 35 Q 21 36 34 34 M 9 24 L 31 23 M 38 24 L 50 24 M 51 8 L 50 40 M 17 46 Q 16 58 19 65 Q 34 65 51 63',
  // ㅍ + ㅐ + ㄹ의 가로 획을 분리해 '팰'의 ㅐ가 선명하게 보이게 합니다.
  팰: 'M 6 12 L 32 11 M 12 12 L 13 31 M 26 12 L 25 30 M 5 32 L 33 30 M 42 9 L 42 38 M 34 22 L 51 22 M 52 8 L 51 37 M 14 44 L 50 43 L 49 54 L 16 54 L 17 65 Q 33 66 51 64',
  리: 'M 9 15 Q 22 14 35 14 L 34 29 L 11 30 L 11 47 Q 23 50 37 46 M 50 8 Q 49 37 50 65',
  호: 'M 22 11 Q 30 9 38 11 M 10 21 Q 29 18 50 20 M 30 26 C 12 25 14 45 30 43 C 47 41 46 25 30 26 M 30 44 L 30 56 M 6 57 Q 30 57 55 55',
  텔: 'M 7 12 L 31 11 M 7 12 L 8 34 L 31 32 M 8 23 L 29 22 M 35 23 L 41 23 M 41 9 L 41 38 M 52 8 L 51 37 M 14 44 L 50 43 L 50 54 L 16 54 L 17 65 Q 32 66 51 64',
  딩: 'M 8 13 Q 21 11 33 12 M 8 13 L 9 33 Q 23 35 36 31 M 50 8 Q 49 23 50 38 M 31 45 C 10 43 9 65 30 65 C 52 66 53 45 31 45',
}

function detailLettering(label: string) {
  const letters: Letter[] = []
  let width = 0
  for (const character of label) {
    if (character === ' ') {
      width += 19
      continue
    }

    const digit = digits[character]
    const path = digit ?? hangul[character]
    if (!path) return undefined

    letters.push({
      x: width,
      y: 0,
      transform: undefined,
      strokes: [[path, 0]],
    })
    width += digit ? 39 : 59
  }

  return handwritingDesign(label, `0 0 ${width} 73`, letters, { strokeWidth: koreanHandwriting.strokeWidth + 1.8 })
}

export const heroDate = { text: fullDateKo, dateTime: ceremony.dateTime, lettering: detailLettering(fullDateKo) }
export const heroVenue = { text: venue.name, lettering: detailLettering(venue.name) }
