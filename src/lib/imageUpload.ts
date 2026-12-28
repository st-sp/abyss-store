// Client-side validation and proportional compression for owner-uploaded Blox Fruits screenshots.
// Accepts PNG, JPG, or WEBP up to 5MB and preserves aspect ratio without distortion.

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5MB
const ALLOWED_TYPES = ['image/png', 'image/jpeg', 'image/webp'];
const TARGET_MAX_CHARS = 700_000; // safe margin under Firestore 1MB doc cap

export interface ProcessImageOptions {
  /** Maximum width or height (preserves aspect ratio without stretching/cropping). */
  maxDim?: number;
}

export async function processUploadedImage(
  file: File,
  options?: ProcessImageOptions
): Promise<{
  dataUrl: string;
  mimeType: string;
  width: number;
  height: number;
  originalBytes: number;
  compressedBytes: number;
}> {
  if (!ALLOWED_TYPES.includes(file.type)) {
    throw new Error('UNSUPPORTED_TYPE');
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('FILE_TOO_LARGE');
  }

  const bitmap = await createImageBitmap(file);
  try {
    let maxDim = Math.max(400, Math.min(2000, options?.maxDim ?? 1400));
    let quality = 0.86;
    let attempt = 0;

    while (attempt < 7) {
      // Strictly preserve original aspect ratio (never upscale, never distort)
      const longest = Math.max(bitmap.width, bitmap.height);
      const scale = longest > 0 ? Math.min(1, maxDim / longest) : 1;
      const w = Math.max(1, Math.round(bitmap.width * scale));
      const h = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('CANVAS_ERROR');
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(bitmap, 0, 0, w, h);

      const dataUrl = canvas.toDataURL('image/webp', quality);
      if (dataUrl.length <= TARGET_MAX_CHARS) {
        const compressedBytes = Math.round((dataUrl.length * 3) / 4);
        return {
          dataUrl,
          mimeType: 'image/webp',
          width: w,
          height: h,
          originalBytes: file.size,
          compressedBytes,
        };
      }

      maxDim = Math.round(maxDim * 0.8);
      quality = Math.max(0.5, quality - 0.08);
      attempt++;
    }

    throw new Error('COMPRESSION_LIMIT');
  } finally {
    bitmap.close();
  }
}

export function isSafeImageDataUrl(url: string | undefined | null): boolean {
  if (!url || typeof url !== 'string') return false;
  return (
    url.startsWith('data:image/webp;base64,') ||
    url.startsWith('data:image/png;base64,') ||
    url.startsWith('data:image/jpeg;base64,')
  );
}
