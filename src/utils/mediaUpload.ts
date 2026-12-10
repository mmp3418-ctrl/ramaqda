import { STORAGE_BUCKET, publicStorageUrl, supabase } from '@/lib/supabase'

const ALLOWED_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
])

/** 5 MB hard limit for ramaq-media uploads. */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024

export function validateImageFile(file: File): void {
  if (!file.type.startsWith('image/') && !ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error('نوع الصورة غير مدعوم — استخدم PNG أو JPG أو WEBP')
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new Error('حجم الصورة يتجاوز 5 ميغابايت')
  }
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || ''))
    reader.onerror = () => reject(new Error('تعذر قراءة ملف الصورة'))
    reader.readAsDataURL(file)
  })
}

/**
 * Upload an image to Supabase Storage `ramaq-media`.
 * Falls back to a data URL only if storage is unavailable so the form can still save.
 */
export async function uploadMediaImage(
  file: File,
  folder: 'products' | 'offers' | 'content' | 'banners' = 'products',
  onProgress?: (progress: number) => void,
): Promise<string> {
  validateImageFile(file)
  onProgress?.(10)

  const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg'
  const path = `${folder}/${crypto.randomUUID()}.${ext}`

  const { error } = await supabase.storage.from(STORAGE_BUCKET).upload(path, file, {
    cacheControl: '3600',
    upsert: false,
    contentType: file.type || 'image/jpeg',
  })

  if (error) {
    onProgress?.(55)
    // Bucket may not exist yet for this project key — keep admin usable.
    const dataUrl = await fileToDataUrl(file)
    onProgress?.(100)
    return dataUrl
  }

  onProgress?.(100)
  return publicStorageUrl(path)
}
