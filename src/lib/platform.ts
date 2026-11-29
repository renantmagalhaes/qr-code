import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Haptics, ImpactStyle } from '@capacitor/haptics';
import { Share } from '@capacitor/share';
import { StatusBar, Style } from '@capacitor/status-bar';

export function isNativeApp(): boolean {
  return Capacitor.isNativePlatform();
}

export async function initPlatform(): Promise<void> {
  if (!isNativeApp()) return;
  try {
    await StatusBar.setStyle({ style: Style.Dark });
    await StatusBar.setBackgroundColor({ color: '#090d16' });
  } catch {
    // Ignore on platforms where StatusBar is unavailable
  }
}

export async function triggerHaptic(): Promise<void> {
  if (isNativeApp()) {
    try {
      await Haptics.impact({ style: ImpactStyle.Medium });
      return;
    } catch {
      // Fallback
    }
  }
  if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
    navigator.vibrate?.(35);
  }
}

export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    try {
      document.execCommand('copy');
      return true;
    } catch {
      return false;
    } finally {
      document.body.removeChild(textarea);
    }
  }
}

function triggerWebDownload(href: string, filename: string): void {
  const a = document.createElement('a');
  a.href = href;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}

export async function exportPngDataUrl(
  dataUrl: string,
  filename: string,
  preferShare = false,
): Promise<void> {
  if (isNativeApp()) {
    const base64Data = dataUrl.split(',')[1] ?? '';
    const saved = await Filesystem.writeFile({
      path: filename,
      data: base64Data,
      directory: Directory.Cache,
    });
    await Share.share({
      title: 'ShieldQR Code',
      url: saved.uri,
      dialogTitle: 'Save or Share QR Code',
    });
    return;
  }

  if (preferShare && typeof navigator !== 'undefined' && navigator.share) {
    try {
      const res = await fetch(dataUrl);
      const blob = await res.blob();
      const file = new File([blob], filename, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ title: 'ShieldQR Code', files: [file] });
        return;
      }
    } catch {
      // Fall back to download
    }
  }

  triggerWebDownload(dataUrl, filename);
}

export async function exportSvgString(svg: string, filename: string): Promise<void> {
  if (isNativeApp()) {
    const saved = await Filesystem.writeFile({
      path: filename,
      data: svg,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    });
    await Share.share({
      title: 'ShieldQR SVG',
      url: saved.uri,
      dialogTitle: 'Save or Share QR SVG',
    });
    return;
  }

  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  triggerWebDownload(url, filename);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function copyPngToClipboard(dataUrl: string): Promise<boolean> {
  try {
    if (!navigator.clipboard || typeof ClipboardItem === 'undefined') return false;
    const res = await fetch(dataUrl);
    const blob = await res.blob();
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    return true;
  } catch {
    return false;
  }
}
