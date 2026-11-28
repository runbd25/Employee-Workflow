export const SUPPORTED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;
export const MAX_AVATAR_DIMENSION = 300;
export const DEFAULT_JPEG_QUALITY = 0.75;

/**
 * Validates whether a file MIME type (or fallback extension) is a supported JPG/PNG/WEBP image.
 */
export function isSupportedProfileImageType(mimeType: string, fileName?: string): boolean {
  const normalized = (mimeType || '').trim().toLowerCase();
  if ((SUPPORTED_IMAGE_MIME_TYPES as readonly string[]).includes(normalized)) {
    return true;
  }
  if (!normalized && fileName) {
    return /\.(jpe?g|png|webp)$/i.test(fileName.trim());
  }
  return false;
}

/**
 * Computes proportional target dimensions bounded by maxDimension without upscaling smaller images.
 */
export function computeScaledDimensions(
  width: number,
  height: number,
  maxDimension: number = MAX_AVATAR_DIMENSION
): { width: number; height: number } {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return { width: maxDimension, height: maxDimension };
  }
  const maxSide = Math.max(width, height);
  if (maxSide <= maxDimension) {
    return { width: Math.round(width), height: Math.round(height) };
  }
  const scale = maxDimension / maxSide;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/**
 * Compresses and resizes a browser Image File client-side using HTML5 Canvas
 * to max 300x300px JPEG at 0.75 quality so it stays lightweight for localStorage,
 * Supabase photo_url, and payloads.
 */
export async function compressImageFileToDataUrl(
  file: File,
  maxDimension: number = MAX_AVATAR_DIMENSION,
  quality: number = DEFAULT_JPEG_QUALITY
): Promise<string> {
  if (!isSupportedProfileImageType(file.type, file.name)) {
    throw new Error('Please select a JPG, PNG, or WEBP image file.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('Could not read the selected image file.'));
      image.src = objectUrl;
    });

    const { width, height } = computeScaledDimensions(
      img.naturalWidth || img.width,
      img.naturalHeight || img.height,
      maxDimension
    );

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context is unavailable.');
    }

    // Fill white background before drawing so transparent PNGs convert cleanly to JPEG
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    return canvas.toDataURL('image/jpeg', quality);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
