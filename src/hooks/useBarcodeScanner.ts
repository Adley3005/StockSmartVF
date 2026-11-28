import { RefObject, useEffect, useRef, useState } from 'react';

/** Tipos mínimos de la API nativa BarcodeDetector (aún no está en lib.dom de TypeScript). */
interface DetectedBarcode {
  rawValue: string;
}
interface BarcodeDetectorLike {
  detect(source: HTMLVideoElement): Promise<DetectedBarcode[]>;
}
interface BarcodeDetectorCtor {
  new (options?: { formats: string[] }): BarcodeDetectorLike;
  getSupportedFormats?: () => Promise<string[]>;
}

const WANTED_FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'];

export type ScannerStatus = 'starting' | 'scanning' | 'error';

export interface ScannerState {
  status: ScannerStatus;
  /** Mensaje para el usuario cuando no se puede usar la cámara. */
  error: string | null;
  /** 'nativo' (BarcodeDetector) o 'zxing' (librería de respaldo). */
  engine: 'nativo' | 'zxing' | null;
}

const cameraErrorMessage = (err: unknown): string => {
  const name = (err as { name?: string })?.name;
  if (name === 'NotAllowedError' || name === 'SecurityError') {
    return 'No diste permiso para usar la cámara. Puedes escribir el código abajo.';
  }
  if (name === 'NotFoundError' || name === 'OverconstrainedError') {
    return 'No encontramos una cámara en este equipo. Escribe el código abajo.';
  }
  if (name === 'NotReadableError') {
    return 'La cámara está ocupada por otra app. Ciérrala e inténtalo de nuevo.';
  }
  return 'No se pudo abrir la cámara. Escribe el código abajo.';
};

/**
 * Lee códigos de barras con la cámara trasera.
 * - Usa BarcodeDetector si el navegador lo tiene (Chrome en Android).
 * - Si no, carga @zxing/browser solo en ese momento (iPhone/Safari, Firefox).
 * Llama a `onDetect` una vez por código; luego sigue leyendo hasta que `active` sea false.
 */
export function useBarcodeScanner(
  videoRef: RefObject<HTMLVideoElement | null>,
  active: boolean,
  onDetect: (code: string) => void
): ScannerState {
  const [state, setState] = useState<ScannerState>({ status: 'starting', error: null, engine: null });
  const onDetectRef = useRef(onDetect);
  onDetectRef.current = onDetect;

  useEffect(() => {
    if (!active) return;

    let cancelled = false;
    let stream: MediaStream | null = null;
    let stopEngine: (() => void) | null = null;
    let lastCode = '';
    let lastAt = 0;

    // Evita leer el mismo código muchas veces seguidas
    const emit = (code: string) => {
      const now = Date.now();
      if (code === lastCode && now - lastAt < 2500) return;
      lastCode = code;
      lastAt = now;
      onDetectRef.current(code);
    };

    const start = async () => {
      setState({ status: 'starting', error: null, engine: null });

      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        setState({
          status: 'error',
          engine: null,
          error: 'La cámara solo funciona en una conexión segura (https). Escribe el código abajo.'
        });
        return;
      }

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false
        });
      } catch (err) {
        if (!cancelled) setState({ status: 'error', engine: null, error: cameraErrorMessage(err) });
        return;
      }

      const video = videoRef.current;
      if (cancelled || !video) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      const Native = (window as unknown as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector;
      let formats: string[] = [];
      if (Native?.getSupportedFormats) {
        try {
          const supported = await Native.getSupportedFormats();
          formats = WANTED_FORMATS.filter((f) => supported.includes(f));
        } catch {
          formats = [];
        }
      }

      if (Native && formats.length > 0) {
        // Motor nativo
        video.srcObject = stream;
        await video.play().catch(() => undefined);
        const detector = new Native({ formats });
        let timer = 0;
        const tick = async () => {
          if (cancelled) return;
          if (video.readyState >= 2) {
            try {
              const codes = await detector.detect(video);
              if (codes[0]?.rawValue) emit(codes[0].rawValue);
            } catch {
              // un fotograma fallido no detiene el escaneo
            }
          }
          timer = window.setTimeout(tick, 250);
        };
        stopEngine = () => window.clearTimeout(timer);
        tick();
        if (!cancelled) setState({ status: 'scanning', error: null, engine: 'nativo' });
        return;
      }

      // Respaldo: ZXing, cargado solo cuando hace falta
      try {
        const { BrowserMultiFormatReader } = await import('@zxing/browser');
        if (cancelled) return;
        const reader = new BrowserMultiFormatReader(undefined, { delayBetweenScanAttempts: 250 });
        const controls = await reader.decodeFromStream(stream, video, (result) => {
          if (result) emit(result.getText());
        });
        stopEngine = () => controls.stop();
        if (cancelled) {
          controls.stop();
          return;
        }
        setState({ status: 'scanning', error: null, engine: 'zxing' });
      } catch {
        if (!cancelled) {
          setState({ status: 'error', engine: null, error: 'No se pudo iniciar el lector. Escribe el código abajo.' });
        }
      }
    };

    start();

    return () => {
      cancelled = true;
      stopEngine?.();
      stream?.getTracks().forEach((t) => t.stop());
      if (videoRef.current) videoRef.current.srcObject = null;
    };
  }, [active, videoRef]);

  return state;
}
