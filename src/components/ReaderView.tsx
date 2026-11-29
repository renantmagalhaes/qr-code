import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  Flashlight,
  ImageUp,
  RefreshCw,
  SearchCode,
  Shield,
  Upload,
} from 'lucide-react';
import { decodeImageFile, decodeVideoFrame } from '../lib/qrDecode';
import { analyzeQrPayload, type SecurityAnalysis } from '../lib/qrSecurity';
import { triggerHaptic } from '../lib/platform';
import { SecurityReportCard } from './SecurityReportCard';

interface ReaderViewProps {
  initialAnalysis?: SecurityAnalysis | null;
  onDecoded: (analysis: SecurityAnalysis) => void;
}

export function ReaderView({ initialAnalysis, onDecoded }: ReaderViewProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const scanningActiveRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const reportRef = useRef<HTMLDivElement | null>(null);

  const [cameraRunning, setCameraRunning] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [torchSupported, setTorchSupported] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [manualText, setManualText] = useState('');
  const [analysis, setAnalysis] = useState<SecurityAnalysis | null>(initialAnalysis ?? null);

  const scrollToReport = useCallback(() => {
    requestAnimationFrame(() => {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      reportRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }, []);

  useEffect(() => {
    if (initialAnalysis) {
      setAnalysis(initialAnalysis);
      scrollToReport();
    }
  }, [initialAnalysis, scrollToReport]);

  const stopCamera = useCallback(() => {
    scanningActiveRef.current = false;
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraRunning(false);
    setTorchSupported(false);
    setTorchOn(false);
  }, []);

  const handlePayloadDetected = useCallback(
    async (raw: string) => {
      stopCamera();
      await triggerHaptic();
      const result = analyzeQrPayload(raw);
      setAnalysis(result);
      onDecoded(result);
      scrollToReport();
    },
    [onDecoded, scrollToReport, stopCamera],
  );

  const startCamera = useCallback(
    async (requestedFacing: 'environment' | 'user' = facingMode) => {
      setCameraError(null);
      stopCamera();

      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          'Camera API is not available in this browser context. Use image upload or HTTPS.',
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: requestedFacing },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });

        streamRef.current = stream;
        const video = videoRef.current;
        if (!video) {
          stopCamera();
          return;
        }
        video.srcObject = stream;
        await video.play();

        const [track] = stream.getVideoTracks();
        if (track && typeof track.getCapabilities === 'function') {
          const caps = track.getCapabilities() as MediaTrackCapabilities & {
            torch?: boolean;
          };
          setTorchSupported(Boolean(caps.torch));
        }

        setCameraRunning(true);
        scanningActiveRef.current = true;

        let lastAttempt = 0;
        const scanLoop = async (timestamp: number) => {
          if (!scanningActiveRef.current) return;
          if (timestamp - lastAttempt >= 140 && videoRef.current && canvasRef.current) {
            lastAttempt = timestamp;
            try {
              const decoded = await decodeVideoFrame(videoRef.current, canvasRef.current);
              if (decoded && scanningActiveRef.current) {
                await handlePayloadDetected(decoded);
                return;
              }
            } catch {
              // Ignore single-frame decode errors
            }
          }
          if (scanningActiveRef.current) {
            rafRef.current = requestAnimationFrame(scanLoop);
          }
        };

        rafRef.current = requestAnimationFrame(scanLoop);
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Unable to access camera.';
        setCameraError(
          `Camera access failed (${msg}). Grant camera permission or upload a QR image below.`,
        );
        stopCamera();
      }
    },
    [facingMode, handlePayloadDetected, stopCamera],
  );

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, [stopCamera]);

  const toggleTorch = async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    const next = !torchOn;
    try {
      await track.applyConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      });
      setTorchOn(next);
    } catch {
      setTorchSupported(false);
    }
  };

  const switchCamera = () => {
    const next = facingMode === 'environment' ? 'user' : 'environment';
    setFacingMode(next);
    if (cameraRunning) {
      void startCamera(next);
    }
  };

  const processFile = useCallback(
    async (file: File | Blob) => {
      setCameraError(null);
      try {
        const decoded = await decodeImageFile(file);
        if (!decoded) {
          setCameraError('No QR code found in that image. Try cropping closer or higher contrast.');
          return;
        }
        await handlePayloadDetected(decoded);
      } catch {
        setCameraError('Could not read that image file.');
      }
    },
    [handlePayloadDetected],
  );

  // Allow pasting an image screenshot directly onto the Reader page
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const blob = item.getAsFile();
          if (blob) {
            e.preventDefault();
            void processFile(blob);
            return;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [processFile]);

  const handleManualInspect = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualText.trim()) return;
    const result = analyzeQrPayload(manualText);
    setAnalysis(result);
    onDecoded(result);
    scrollToReport();
  };

  return (
    <div className="space-y-5">
      {/* Security Inspection Output — shown at top immediately on scan */}
      {analysis && (
        <div ref={reportRef} className="scroll-mt-32">
          <SecurityReportCard
            analysis={analysis}
            onScanAgain={() => {
              setAnalysis(null);
              void startCamera(facingMode);
            }}
          />
        </div>
      )}

      {/* Camera + Upload Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Camera Scanner */}
        <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Camera className="w-4 h-4 text-emerald-400" />
              <h2 className="text-sm font-semibold text-slate-100">Live Camera Scanner</h2>
            </div>
            <div className="flex items-center gap-2">
              {cameraRunning && torchSupported && (
                <button
                  type="button"
                  onClick={toggleTorch}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
                    torchOn
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                      : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                  }`}
                >
                  <Flashlight className="w-3.5 h-3.5" />
                  Flash
                </button>
              )}
              <button
                type="button"
                onClick={switchCamera}
                title="Switch front/rear camera"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                {facingMode === 'environment' ? 'Rear' : 'Front'}
              </button>
              {cameraRunning ? (
                <button
                  type="button"
                  onClick={stopCamera}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white transition cursor-pointer"
                >
                  <CameraOff className="w-3.5 h-3.5" />
                  Stop
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => startCamera(facingMode)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  Start Camera
                </button>
              )}
            </div>
          </div>

          <div className="relative aspect-[4/3] sm:aspect-video rounded-xl overflow-hidden bg-slate-950 border border-slate-800 flex items-center justify-center">
            <video
              ref={videoRef}
              playsInline
              muted
              className={`w-full h-full object-cover ${cameraRunning ? 'block' : 'hidden'}`}
            />
            <canvas ref={canvasRef} className="hidden" />

            {cameraRunning ? (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                <div className="relative w-52 h-52 sm:w-60 sm:h-60 rounded-2xl border-2 border-emerald-400/70 shadow-[0_0_0_9999px_rgba(2,6,23,0.45)] overflow-hidden">
                  <div className="absolute inset-x-2 top-0 h-0.5 bg-emerald-400 shadow-[0_0_12px_#34d399] animate-scan-line" />
                </div>
              </div>
            ) : (
              <div className="text-center px-6 py-8 space-y-3">
                <div className="mx-auto w-12 h-12 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center">
                  <Shield className="w-6 h-6 text-emerald-400" />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-medium text-slate-200">
                    100% On-Device QR Inspection
                  </p>
                  <p className="text-xs text-slate-400 max-w-sm mx-auto">
                    Camera frames are decoded locally in memory. Nothing is uploaded, and links are never pre-fetched.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => startCamera(facingMode)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  Open Camera Scanner
                </button>
              </div>
            )}
          </div>

          {cameraError && (
            <div className="rounded-xl bg-rose-950/50 border border-rose-500/40 px-3 py-2.5 text-xs text-rose-200">
              {cameraError}
            </div>
          )}
        </div>

        {/* Upload / Paste Image + Manual Inspector */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const file = e.dataTransfer.files?.[0];
              if (file) void processFile(file);
            }}
            className={`rounded-2xl border-2 border-dashed p-5 text-center transition flex-1 flex flex-col items-center justify-center gap-2.5 ${
              isDragging
                ? 'border-emerald-400 bg-emerald-950/25'
                : 'border-slate-700/80 bg-slate-900/50 hover:border-slate-600'
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void processFile(file);
                e.target.value = '';
              }}
            />
            <div className="w-11 h-11 rounded-xl bg-slate-800/80 border border-slate-700 flex items-center justify-center">
              <ImageUp className="w-5 h-5 text-emerald-400" />
            </div>
            <div>
              <p className="text-sm font-semibold text-slate-100">Scan from Image or Screenshot</p>
              <p className="text-xs text-slate-400 mt-0.5">
                Drop an image, pick from gallery, or press Ctrl+V to paste
              </p>
            </div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 transition cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Choose Image
            </button>
          </div>

          <form
            onSubmit={handleManualInspect}
            className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 space-y-2.5"
          >
            <div className="flex items-center gap-2">
              <SearchCode className="w-4 h-4 text-emerald-400" />
              <label htmlFor="manual-inspect" className="text-xs font-semibold text-slate-200">
                Inspect Raw Payload / Link Manually
              </label>
            </div>
            <div className="flex gap-2">
              <input
                id="manual-inspect"
                type="text"
                value={manualText}
                onChange={(e) => setManualText(e.target.value)}
                placeholder="Paste URL, WIFI:..., or text to check safety"
                className="flex-1 min-w-0 rounded-xl bg-slate-950 border border-slate-800 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
              />
              <button
                type="submit"
                className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-100 border border-slate-700 transition cursor-pointer shrink-0"
              >
                Inspect
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
