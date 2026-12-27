"use client";

import { useEffect, useRef, useState } from "react";

type Detector = { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> };

/** Camera QR reader: the browser's own detector when it has one, jsQR when not. */
export default function Scanner({ onText, paused, className = "aspect-square rounded-xl" }: { onText: (text: string) => void; paused?: boolean; className?: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const cb = useRef(onText);
  const hold = useRef(paused);
  const [problem, setProblem] = useState<string | null>(null);
  const [torch, setTorch] = useState<{ on: boolean; set: (on: boolean) => void } | null>(null);

  useEffect(() => {
    cb.current = onText;
    hold.current = paused;
  }, [onText, paused]);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let timer = 0;
    let live = true;

    const start = async () => {
      if (!navigator.mediaDevices?.getUserMedia) return setProblem("This browser can't open the camera here.");
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      } catch (e) {
        const denied = (e as DOMException).name === "NotAllowedError";
        return setProblem(denied ? "Camera access is off. Allow it for this site in your browser settings, then come back." : "No camera found on this device.");
      }
      const v = video.current;
      if (!live || !v) return stream.getTracks().forEach((t) => t.stop());
      v.srcObject = stream;
      await v.play().catch(() => {});
      const track = stream.getVideoTracks()[0];
      if ((track.getCapabilities?.() as { torch?: boolean } | undefined)?.torch) {
        const set = (on: boolean) => {
          void track.applyConstraints({ advanced: [{ torch: on } as MediaTrackConstraintSet] }).then(() => setTorch({ on, set }));
        };
        setTorch({ on: false, set });
      }

      let detector: Detector | null = null;
      const BD = (window as unknown as { BarcodeDetector?: { new (o: { formats: string[] }): Detector; getSupportedFormats?: () => Promise<string[]> } }).BarcodeDetector;
      if (BD) {
        const formats: string[] | undefined = await BD.getSupportedFormats?.().catch(() => [] as string[]);
        if (formats?.includes("qr_code")) detector = new BD({ formats: ["qr_code"] });
      }
      const jsQR = detector ? null : (await import("jsqr")).default;
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d", { willReadFrequently: true })!;

      const look = async () => {
        if (!live) return;
        if (!hold.current && !document.hidden && v.readyState >= 2 && v.videoWidth) {
          let text: string | undefined;
          try {
            if (detector) text = (await detector.detect(v))[0]?.rawValue;
            else if (jsQR) {
              const k = Math.min(1, 640 / Math.max(v.videoWidth, v.videoHeight));
              canvas.width = Math.round(v.videoWidth * k);
              canvas.height = Math.round(v.videoHeight * k);
              ctx.drawImage(v, 0, 0, canvas.width, canvas.height);
              text = jsQR(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height, { inversionAttempts: "dontInvert" })?.data;
            }
          } catch {
            /* a bad frame: try the next one */
          }
          if (text && live && !hold.current) cb.current(text);
        }
        timer = window.setTimeout(look, 120);
      };
      void look();
    };
    void start();
    return () => {
      live = false;
      window.clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return (
    <div className={`relative w-full overflow-hidden bg-[#120307] ${className}`}>
      <video ref={video} playsInline muted className="h-full w-full object-cover" />
      {problem ? (
        <p role="alert" className="absolute inset-0 grid place-items-center px-8 text-center text-[16px] font-semibold ">
          {problem}
        </p>
      ) : (
        <>
          <span aria-hidden className="scan-frame absolute left-1/2 top-1/2 aspect-square w-[min(66%,300px)] -translate-x-1/2 -translate-y-1/2" />
          {torch && (
            <button type="button" onClick={() => torch.set(!torch.on)} className="dash-press absolute bottom-3 right-3 min-h-[44px] rounded-lg bg-[#1f050c]/85 px-4 text-[15px] font-bold">
              {torch.on ? "Light off" : "Light on"}
            </button>
          )}
        </>
      )}
    </div>
  );
}
