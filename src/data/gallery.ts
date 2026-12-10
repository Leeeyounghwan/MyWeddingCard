/**
 * 🖼️ 웨딩화보 사진
 *
 * 1) 사진을 public/images/gallery/ 폴더에 넣습니다. (WebP, 4:5 비율에 가깝게 크롭하면 가장 깔끔합니다)
 * 2) 아래 목록의 src / width / height / alt 를 실제 파일에 맞게 수정합니다.
 *
 * 화면에는 그리드가 아니라 한 장씩, 좌우로 스와이프해서 넘겨보는 캐러셀로 표시됩니다.
 */
import type { GalleryImage } from './types'

export const gallery: GalleryImage[] = [
  { src: 'images/gallery/2.jpg', width: 1280, height: 1920, alt: '웨딩 촬영 순간 2' },
  { src: 'images/gallery/3.jpg', width: 1280, height: 1920, alt: '웨딩 촬영 순간 3' },
  { src: 'images/gallery/4.jpg', width: 1280, height: 1920, alt: '웨딩 촬영 순간 4' },
  { src: 'images/gallery/5.jpg', width: 1200, height: 1800, alt: '웨딩 촬영 순간 5' },
  { src: 'images/gallery/6.jpg', width: 1280, height: 1920, alt: '웨딩 촬영 순간 6' },
  { src: 'images/gallery/7.jpg', width: 1280, height: 1920, alt: '웨딩 촬영 순간 7', objectPosition: 'center top' },
  { src: 'images/gallery/8.jpg', width: 1280, height: 1920, alt: '웨딩 촬영 순간 8' },
  { src: 'images/gallery/9.jpg', width: 1280, height: 1920, alt: '웨딩 촬영 순간 9', objectPosition: 'center top' },
  { src: 'images/gallery/10.jpg', width: 1280, height: 1920, alt: '웨딩 촬영 순간 10' },
  { src: 'images/gallery/11.jpg', width: 1200, height: 1800, alt: '웨딩 촬영 순간 11' },
  { src: 'images/gallery/12.jpg', width: 1200, height: 1800, alt: '웨딩 촬영 순간 12' },
  { src: 'images/gallery/13.jpg', width: 1200, height: 1800, alt: '웨딩 촬영 순간 13' },
  { src: 'images/gallery/14.jpg', width: 1280, height: 1920, alt: '웨딩 촬영 순간 14' },
  { src: 'images/gallery/15.jpg', width: 1200, height: 1800, alt: '웨딩 촬영 순간 15' },
  { src: 'images/gallery/16.jpg', width: 1280, height: 1920, alt: '웨딩 촬영 순간 16' },
  { src: 'images/gallery/17.jpg', width: 1280, height: 1920, alt: '웨딩 촬영 순간 17' },
  { src: 'images/gallery/18.jpg', width: 1280, height: 1920, alt: '웨딩 촬영 순간 18' },
  { src: 'images/gallery/19.jpg', width: 1280, height: 1920, alt: '웨딩 촬영 순간 19' },
  { src: 'images/gallery/20.jpg', width: 1280, height: 1920, alt: '웨딩 촬영 순간 20' },
  { src: 'images/gallery/21.jpg', width: 1280, height: 1920, alt: '웨딩 촬영 순간 21' },
  { src: 'images/gallery/22.jpg', width: 1440, height: 1920, alt: '웨딩 촬영 순간 22' },
  { src: 'images/gallery/23.jpg', width: 1440, height: 1920, alt: '웨딩 촬영 순간 23' },
  { src: 'images/gallery/24.jpg', width: 1440, height: 1920, alt: '웨딩 촬영 순간 24' },
  { src: 'images/gallery/25.jpg', width: 1440, height: 1920, alt: '웨딩 촬영 순간 25' },
  { src: 'images/gallery/26.jpg', width: 1200, height: 1800, alt: '웨딩 촬영 순간 26' },
]
