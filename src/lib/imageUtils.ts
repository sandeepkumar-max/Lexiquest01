/**
 * Compresses and converts an image Data URL (PNG/JPEG) to WebP in the browser/WebView
 * using an offscreen Canvas, keeping aspect ratio within maxWidth x maxHeight.
 * Falls back to the original Data URL if WebP encoding or image loading fails.
 */
export async function compressDataUrlToWebP(
  dataUrl: string,
  maxWidth = 600,
  maxHeight = 600,
  quality = 0.78
): Promise<string> {
  if (!dataUrl || typeof document === 'undefined') return dataUrl;
  if (dataUrl.startsWith('data:image/webp')) return dataUrl;

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        let { width, height } = img;
        if (width > maxWidth || height > maxHeight) {
          const ratio = Math.min(maxWidth / width, maxHeight / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const webpUrl = canvas.toDataURL('image/webp', quality);
        // Some older WebViews silently fall back to image/png; keep smaller result
        if (webpUrl.startsWith('data:image/webp') && webpUrl.length < dataUrl.length) {
          resolve(webpUrl);
        } else {
          resolve(dataUrl);
        }
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}
