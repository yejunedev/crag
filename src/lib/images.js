import { supabase } from './supabase'

const BUCKET = 'post-images'
const MAX_EDGE = 1080
const QUALITY = 0.8
const MAX_BYTES = 10 * 1024 * 1024
const TYPES = ['image/jpeg', 'image/png', 'image/webp']

export const ACCEPT = '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp'

// 문제가 있으면 안내 문구를, 없으면 빈 문자열을 돌려준다.
export function checkPhoto(file) {
  if (!TYPES.includes(file.type)) return 'JPG, PNG, WebP 사진만 올릴 수 있어요.'
  if (file.size > MAX_BYTES) return '10MB 이하의 사진만 올릴 수 있어요.'
  return ''
}

const toBlob = (canvas, type) =>
  new Promise((resolve) => canvas.toBlob(resolve, type, QUALITY))

// 캔버스에 다시 그리므로 촬영 위치 같은 EXIF 정보도 함께 빠진다.
export async function compressPhoto(file) {
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()

    const scale = Math.min(1, MAX_EDGE / Math.max(image.naturalWidth, image.naturalHeight))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
    const context = canvas.getContext('2d')
    // JPEG에는 투명도가 없어 투명한 PNG가 검게 나오지 않도록 흰색을 먼저 깐다.
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(image, 0, 0, canvas.width, canvas.height)

    // WebP 저장을 지원하지 않는 브라우저(Safari)는 PNG를 돌려주므로 JPEG로 바꾼다.
    let blob = await toBlob(canvas, 'image/webp')
    if (blob?.type !== 'image/webp') blob = await toBlob(canvas, 'image/jpeg')
    if (!blob) throw new Error('사진 변환 실패')
    return blob
  } finally {
    URL.revokeObjectURL(url)
  }
}

export async function uploadPhoto(blob) {
  if (!supabase) throw new Error('Supabase 환경 변수가 없습니다.')
  const extension = blob.type === 'image/webp' ? 'webp' : 'jpg'
  const path = `${Date.now()}-${Math.random().toString(36).slice(2, 12)}.${extension}`
  const bucket = supabase.storage.from(BUCKET)
  const { error } = await bucket.upload(path, blob, {
    contentType: blob.type,
    cacheControl: '31536000',
  })
  if (error) {
    console.error('[supabase storage]', error.message)
    throw error
  }
  return bucket.getPublicUrl(path).data.publicUrl
}

// API로 직접 넣은 외부 주소는 방문자 추적에 쓰일 수 있어 우리 버킷의 사진만 보여준다.
export function isOwnPhoto(url) {
  if (!url || !supabase) return false
  return url.startsWith(supabase.storage.from(BUCKET).getPublicUrl('').data.publicUrl)
}
