import QRCode from 'qrcode';

export type ErrorCorrectionLevel = 'L' | 'M' | 'Q' | 'H';

export interface QrRenderOptions {
  errorCorrectionLevel: ErrorCorrectionLevel;
  width: number;
  margin: number;
  foreground: string;
  background: string;
}

function hexToRgb(hex: string): [number, number, number] | null {
  const clean = hex.replace('#', '');
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function relativeLuminance(rgb: [number, number, number]): number {
  const [r, g, b] = rgb.map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function computeContrastRatio(fgHex: string, bgHex: string): number | null {
  const fg = hexToRgb(fgHex);
  const bg = hexToRgb(bgHex);
  if (!fg || !bg) return null;
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function isInvertedColors(fgHex: string, bgHex: string): boolean {
  const fg = hexToRgb(fgHex);
  const bg = hexToRgb(bgHex);
  if (!fg || !bg) return false;
  return relativeLuminance(fg) > relativeLuminance(bg);
}

export async function generateQrDataUrl(
  payload: string,
  options: QrRenderOptions,
): Promise<string> {
  return QRCode.toDataURL(payload, {
    errorCorrectionLevel: options.errorCorrectionLevel,
    width: options.width,
    margin: options.margin,
    color: {
      dark: options.foreground,
      light: options.background,
    },
  });
}

export async function generateQrSvg(
  payload: string,
  options: QrRenderOptions,
): Promise<string> {
  return QRCode.toString(payload, {
    type: 'svg',
    errorCorrectionLevel: options.errorCorrectionLevel,
    width: options.width,
    margin: options.margin,
    color: {
      dark: options.foreground,
      light: options.background,
    },
  });
}
