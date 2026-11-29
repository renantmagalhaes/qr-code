import jsQR from 'jsqr';

interface NativeBarcodeDetector {
  detect(source: ImageBitmapSource): Promise<Array<{ rawValue: string; format: string }>>;
}

declare global {
  interface Window {
    BarcodeDetector?: new (options?: { formats?: string[] }) => NativeBarcodeDetector;
  }
}

let cachedDetector: NativeBarcodeDetector | null | undefined;

function getBarcodeDetector(): NativeBarcodeDetector | null {
  if (cachedDetector !== undefined) return cachedDetector;
  if (typeof window !== 'undefined' && 'BarcodeDetector' in window && window.BarcodeDetector) {
    try {
      cachedDetector = new window.BarcodeDetector({ formats: ['qr_code'] });
      return cachedDetector;
    } catch {
      cachedDetector = null;
      return null;
    }
  }
  cachedDetector = null;
  return null;
}

export function decodeImageDataSync(imageData: ImageData): string | null {
  const result = jsQR(imageData.data, imageData.width, imageData.height, {
    inversionAttempts: 'attemptBoth',
  });
  return result?.data ?? null;
}

export async function decodeVideoFrame(
  video: HTMLVideoElement,
  canvas: HTMLCanvasElement,
): Promise<string | null> {
  if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
    return null;
  }

  const detector = getBarcodeDetector();
  if (detector) {
    try {
      const codes = await detector.detect(video);
      if (codes.length > 0 && codes[0].rawValue) {
        return codes[0].rawValue;
      }
    } catch {
      // Fall back to jsQR below
    }
  }

  const maxDim = 960;
  const scale = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight));
  const w = Math.max(1, Math.round(video.videoWidth * scale));
  const h = Math.max(1, Math.round(video.videoHeight * scale));

  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  ctx.drawImage(video, 0, 0, w, h);
  const imageData = ctx.getImageData(0, 0, w, h);
  return decodeImageDataSync(imageData);
}

export async function decodeImageFile(file: Blob): Promise<string | null> {
  const bitmap = await createImageBitmap(file);
  try {
    const detector = getBarcodeDetector();
    if (detector) {
      try {
        const codes = await detector.detect(bitmap);
        if (codes.length > 0 && codes[0].rawValue) {
          return codes[0].rawValue;
        }
      } catch {
        // Fallback to jsQR
      }
    }

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;

    // Try scaled sizes to handle both tiny and 12MP+ camera photos reliably
    const targetWidths = [bitmap.width, 1200, 720].filter(
      (size, idx, arr) => size > 0 && (idx === 0 || size < bitmap.width) && arr.indexOf(size) === idx,
    );

    for (const targetW of targetWidths) {
      const scale = targetW / bitmap.width;
      const w = Math.max(1, Math.round(bitmap.width * scale));
      const h = Math.max(1, Math.round(bitmap.height * scale));
      canvas.width = w;
      canvas.height = h;
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(bitmap, 0, 0, w, h);
      const imgData = ctx.getImageData(0, 0, w, h);
      const decoded = decodeImageDataSync(imgData);
      if (decoded) return decoded;
    }

    return null;
  } finally {
    bitmap.close();
  }
}
