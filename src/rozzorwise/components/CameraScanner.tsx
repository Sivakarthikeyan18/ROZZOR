import { useEffect, useRef, useState } from 'react';
import { Camera, CameraOff } from 'lucide-react';

type DetectedBarcode = { rawValue: string };
type NativeBarcodeDetector = { detect: (source: HTMLVideoElement) => Promise<DetectedBarcode[]> };
type NativeBarcodeDetectorCtor = new () => NativeBarcodeDetector;

export function CameraScanner({ onDetected }: { onDetected: (code: string) => void }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');
  const videoRef = useRef<HTMLVideoElement>(null);
  const cbRef = useRef(onDetected);
  cbRef.current = onDetected;

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    let stream: MediaStream | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const start = async () => {
      const Detector = (window as Window & { BarcodeDetector?: NativeBarcodeDetectorCtor }).BarcodeDetector;
      if (!Detector) {
        setError('Camera barcode detection is not supported in this browser. Use a USB/Bluetooth scanner or type the SKU/barcode.');
        return;
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('Camera scanning requires HTTPS or localhost with camera permission.');
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        await video.play();
        const detector = new Detector();

        const scanFrame = async () => {
          if (cancelled || !videoRef.current || videoRef.current.readyState < 2) return;
          try {
            const results = await detector.detect(videoRef.current);
            const code = results.find((r) => r.rawValue.trim())?.rawValue.trim();
            if (code && !cancelled) {
              cbRef.current(code);
              setOpen(false);
              return;
            }
          } catch {
            // frame decode skipped
          }
          if (!cancelled) timer = setTimeout(() => void scanFrame(), 220);
        };
        void scanFrame();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to access camera.');
      }
    };

    setError('');
    void start();

    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
      if (videoRef.current) videoRef.current.srcObject = null;
    };
  }, [open]);

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => {
          setError('');
          setOpen((v) => !v);
        }}
        className="inline-flex min-h-[38px] items-center gap-2 rounded-xl border border-charcoal-edge bg-jet px-3.5 text-xs font-medium text-silver-light hover:border-silver hover:text-platinum cursor-pointer"
      >
        {open ? <CameraOff className="h-3.5 w-3.5" /> : <Camera className="h-3.5 w-3.5" />}
        <span>{open ? 'Close Camera' : 'Scan with Camera'}</span>
      </button>

      {open && (
        <div className="overflow-hidden rounded-xl border border-charcoal bg-[#070707]">
          <video ref={videoRef} muted playsInline className="max-h-56 w-full object-contain" />
          <p className="px-3 py-1.5 text-center text-[11px] text-[#e5e5e5]/80">
            Point camera at a product barcode or Code 39 label
          </p>
        </div>
      )}

      {error && (
        <p role="status" className="text-xs text-silver-muted">
          {error}
        </p>
      )}
    </div>
  );
}
