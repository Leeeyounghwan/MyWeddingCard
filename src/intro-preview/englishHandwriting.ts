import { handwritingDesign, type Letter, type Stroke } from '../components/handwriting/Handwriting'

type Glyph = { width: number; strokes: Stroke[] }

const cursive: Record<string, Glyph> = {
  W: { width: 55, strokes: [['M 1 24 C 4 12 16 7 17 15 C 17 24 5 49 13 49 C 23 49 33 18 35 17 C 39 16 26 48 35 48 C 44 51 51 31 54 19 C 57 11 53 8 50 11 C 46 15 41 34 55 41', 158]] },
  e: { width: 21, strokes: [['M 0 41 C 6 41 16 36 15 31 C 13 24 2 34 3 43 C 4 51 14 48 21 41', 90]] },
  '’': { width: 10, strokes: [['M 5 16 Q 9 19 4 25', 58]] },
  r: { width: 23, strokes: [['M 0 41 Q 5 36 7 29 Q 10 27 9 32 Q 10 35 18 32 C 15 40 13 49 23 41', 85]] },
  ' ': { width: 14, strokes: [] },
  g: { width: 25, strokes: [
    ['M 0 41 C 7 32 13 26 19 30 C 27 37 10 53 6 47 C 2 42 9 29 19 29', 110],
    ['M 22 29 C 19 43 11 66 4 66 C -3 65 9 53 25 41', 110],
  ] },
  t: { width: 19, strokes: [
    ['M 0 41 Q 9 33 14 15 C 15 12 16 15 15 19 C 11 32 6 49 12 49 Q 15 48 19 41', 100],
    ['M 5 29 Q 13 27 18 28', 44],
  ] },
  i: { width: 15, strokes: [
    ['M 0 41 Q 4 37 8 31 C 11 29 3 44 6 48 Q 9 50 15 41', 68],
    ['M 12 23 L 12 23.5', 38],
  ] },
  n: { width: 25, strokes: [['M 0 41 Q 6 34 9 30 Q 11 29 5 48 C 10 39 16 29 20 30 C 25 31 14 48 21 46 Q 23 45 25 41', 110]] },
  m: { width: 38, strokes: [['M 0 41 Q 5 37 10 30 Q 13 29 6 48 C 12 37 18 28 22 31 C 24 33 18 42 17 47 C 24 38 31 27 34 33 C 37 38 26 49 34 46 Q 36 45 38 41', 135]] },
  a: { width: 25, strokes: [
    ['M 0 41 C 6 34 13 27 19 30 C 26 36 10 53 6 47 C 2 42 9 29 19 29', 105],
    ['M 21 29 Q 14 44 17 47 Q 20 50 25 41', 72],
  ] },
  d: { width: 28, strokes: [
    ['M 0 41 C 6 33 13 27 19 30 C 27 37 10 53 6 47 C 2 42 10 28 20 30', 102],
    ['M 20 31 C 21 18 29 6 31 10 C 31 16 22 32 19 40 C 17 47 21 51 28 41', 116],
  ] },
  '.': { width: 10, strokes: [['M 3 47 L 3 47.5', 48]] },
}

const capitals: Record<string, Glyph> = {
  W: { width: 39, strokes: [['M 3 6 L 9 41 L 18 18 L 26 41 L 35 6', 105]] },
  E: { width: 29, strokes: [['M 5 7 L 5 41', 66], ['M 5 7 L 24 7', 48], ['M 5 23 L 22 23', 46], ['M 5 41 L 25 41', 48]] },
  '’': { width: 12, strokes: [['M 7 6 Q 9 10 5 15', 49]] },
  R: { width: 32, strokes: [['M 5 41 L 5 7', 65], ['M 5 7 C 35 2 32 28 5 25', 92], ['M 16 25 L 26 41', 59]] },
  G: { width: 33, strokes: [['M 27 10 C 6 0 -1 19 5 33 C 9 43 21 44 28 36 L 28 26 L 18 26', 126]] },
  T: { width: 30, strokes: [['M 3 7 L 27 7', 54], ['M 15 7 L 15 41', 72]] },
  I: { width: 16, strokes: [['M 8 7 L 8 41', 69]] },
  N: { width: 33, strokes: [['M 5 41 L 5 7 L 27 41 L 27 7', 125]] },
  M: { width: 39, strokes: [['M 5 41 L 5 7 L 19 29 L 32 7 L 32 41', 136]] },
  A: { width: 34, strokes: [['M 3 41 L 17 7 L 30 41', 103], ['M 9 28 L 25 28', 53]] },
  D: { width: 33, strokes: [['M 5 41 L 5 7', 68], ['M 5 7 C 35 3 37 44 5 41', 102]] },
  '!': { width: 15, strokes: [['M 8 7 L 8 32', 62], ['M 8 41 L 8 41.5', 42]] },
}

function placeLines(lines: string[], glyphs: Record<string, Glyph>, width: number, lineHeight: number) {
  return lines.flatMap((line, index) => {
    const glyphLine = Array.from(line, (character) => glyphs[character])
    const totalWidth = glyphLine.reduce((sum, glyph) => sum + glyph.width, 0)
    let x = (width - totalWidth) / 2
    return glyphLine.map((glyph): Letter => {
      const letter = { x, y: 3 + index * lineHeight, strokes: glyph.strokes }
      x += glyph.width
      return letter
    })
  })
}

export const englishHandwriting = handwritingDesign(
  'We’re getting married.', '0 0 334 135',
  placeLines(['We’re getting', 'married.'], cursive, 334, 69),
  { letterGap: 13, strokeWidth: 2.65 },
)

export const stackedEnglishHandwriting = handwritingDesign(
  'WE’RE GETTING MARRIED!', '0 0 270 161',
  placeLines(['WE’RE', 'GETTING', 'MARRIED!'], capitals, 270, 54),
  { letterGap: 9, strokeWidth: 3.3 },
)
