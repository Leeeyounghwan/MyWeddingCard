import { handwritingDesign, type Letter } from '../components/handwriting/Handwriting'
import { koreanLetters } from '../components/handwriting/koreanHandwriting'

const quickFlick = 'cubic-bezier(.2,.65,.38,1)'
const slowTurn = 'cubic-bezier(.5,.16,.64,.69)'
const settle = 'cubic-bezier(.32,.08,.57,1)'

const playfulLetters: Letter[] = [
  { x: 104, y: 4, transform: 'rotate(-3 30 33)', strokes: [
    ['M 9 15 Q 24 9 35 13', 68, 9, quickFlick],
    ['M 22 14 C 25 23 17 38 8 43', 123, 15, slowTurn],
    ['M 20 27 Q 31 30 36 41', 62, 45, quickFlick],
    ['M 38 31 Q 46 30 51 33', 45, 11],
    ['M 53 9 Q 51 25 53 43 L 54 62', 149, 46, settle],
  ] },
  { x: 168, y: 3, transform: 'rotate(-1 32 32)', strokes: [
    ['M 19 8 Q 25 6 32 10', 37, 10, quickFlick],
    ['M 10 19 Q 29 15 44 21', 71, 24],
    ['M 31 27 C 22 21 12 28 16 38 C 19 48 42 44 40 32 Q 38 26 29 26', 184, 32, slowTurn],
    ['M 9 55 Q 26 58 42 53', 73, 16, quickFlick],
    ['M 53 10 Q 47 39 54 63', 137, 285, settle],
  ] },
  { x: 6, y: 81, strokes: [
    ['M 8 14 Q 21 7 30 13 Q 30 23 26 31', 122, 25, slowTurn],
    ['M 38 17 L 51 21', 39, 12, quickFlick],
    ['M 36 29 L 50 30', 46, 14, quickFlick],
    ['M 54 9 Q 51 20 51 38', 86, 57, settle],
    ['M 13 46 Q 30 40 49 46 L 47 55', 113, 5, slowTurn],
    ['M 47 55 Q 29 51 16 55', 58, 0],
    ['M 16 55 Q 14 63 18 68 Q 42 72 51 65', 106, 15, quickFlick],
  ] },
  { x: 73, y: 82, transform: 'rotate(3 31 30)', strokes: [
    ['M 24 7 Q 31 6 36 9', 33, 6, quickFlick],
    ['M 12 18 Q 33 12 49 17', 55, 14, quickFlick],
    ['M 34 22 C 17 20 14 40 31 36 C 47 36 44 23 34 22', 125, 17, settle],
    ['M 31 38 L 33 47', 37, 9],
    ['M 8 48 Q 28 51 55 45', 102, 41, quickFlick],
    ['M 19 57 Q 15 64 19 70 Q 36 74 51 65', 139, 104, slowTurn],
  ] },
  { x: 143, y: 80, transform: 'rotate(2 30 31)', strokes: [
    ['M 17 7 Q 22 5 29 9', 44, 18],
    ['M 7 18 Q 27 13 38 18', 75, 16, quickFlick],
    ['M 24 23 C 9 18 10 38 24 37 C 41 37 40 25 24 23', 147, 46, settle],
    ['M 47 8 Q 44 24 48 40', 84, 11],
    ['M 47 24 Q 55 24 61 21', 38, 64, quickFlick],
    ['M 17 48 Q 16 60 18 69', 66, 12],
    ['M 48 46 Q 51 56 47 68', 61, 16],
    ['M 17 56 Q 29 60 49 55', 83, 11, settle],
    ['M 18 69 Q 34 72 47 68', 55, 20, quickFlick],
  ] },
  { x: 206, y: 83, strokes: [
    ['M 12 20 C 10 30 8 43 12 49 Q 24 54 38 47', 161, 22, slowTurn],
    ['M 50 13 Q 49 40 53 64', 112, 30, quickFlick],
  ] },
  { x: 273, y: 83, transform: 'rotate(-2 28 30)', strokes: [
    ['M 11 17 Q 23 11 33 17', 62, 10, quickFlick],
    ['M 11 17 Q 7 34 13 50 Q 26 54 35 46', 135, 47, slowTurn],
    ['M 48 8 Q 44 36 48 66', 164, 39, settle],
    ['M 47 29 Q 55 31 60 27', 63, 0, quickFlick],
  ] },
]

const playfulPen = { letterGap: 28, strokeWidth: 5.2 }
const handwrittenHeart: Letter = {
  x: 116,
  y: 164,
  strokes: [
    [
      'M 45 21 C 33 7 20 8 11 15 C 4 21 3 29 7 38 C 12 50 26 57 40 66 Q 53 74 59 81 Q 61 84 64 80 C 71 72 88 61 99 47 C 111 33 113 18 104 10 C 93 0 79 5 69 11 Q 58 17 50 26',
      890, 0, settle,
    ],
  ],
}

export const playfulHandwriting = handwritingDesign('저희 결혼합니다', '0 0 344 166', playfulLetters, playfulPen)

export const koreanHeartHandwriting = handwritingDesign(
  '저희 결혼합니다, 하트', '0 0 340 271', [...koreanLetters, handwrittenHeart],
)
export const playfulHeartHandwriting = handwritingDesign(
  '저희 결혼합니다, 하트', '0 0 344 271', [...playfulLetters, handwrittenHeart], playfulPen,
)
