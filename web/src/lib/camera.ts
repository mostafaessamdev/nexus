import { useCallback, useEffect, useRef, useState } from 'react';
import type { Capture } from './types';

export type CameraStatus = 'idle' | 'starting' | 'live' | 'error';
export type CameraError = 'denied' | 'notfound' | 'insecure' | 'busy' | 'unknown';

const MAX_EDGE = 1400;

export function useCamera() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const attach = useCallback((element: HTMLVideoElement | null) => {
    videoRef.current = element;
    if (element && streamRef.current) {
      element.srcObject = streamRef.current;
      void element.play().catch(() => undefined);
    }
  }, []);
  const streamRef = useRef<MediaStream | null>(null);
  const [status, setStatus] = useState<CameraStatus>('idle');
  const [error, setError] = useState<CameraError | null>(null);
  const [hasTorch, setHasTorch] = useState(false);
  const [torchOn, setTorchOn] = useState(false);
  const [facing, setFacing] = useState<'environment' | 'user'>('environment');

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setStatus('idle');
    setTorchOn(false);
    setHasTorch(false);
  }, []);

  const start = useCallback(
    async (nextFacing?: 'environment' | 'user') => {
      if (!window.isSecureContext) {
        setError('insecure');
        setStatus('error');
        return;
      }
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('notfound');
        setStatus('error');
        return;
      }
      setStatus('starting');
      setError(null);
      const mode = nextFacing ?? facing;
      try {
        streamRef.current?.getTracks().forEach((track) => track.stop());
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: mode },
            width: { ideal: 1920 },
            height: { ideal: 1440 },
          },
        });
        streamRef.current = stream;
        const track = stream.getVideoTracks()[0];
        const caps = (track.getCapabilities?.() ?? {}) as { torch?: boolean };
        setHasTorch(Boolean(caps.torch));
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }
        setStatus('live');
      } catch (err) {
        const name = (err as DOMException)?.name ?? '';
        if (name === 'NotAllowedError' || name === 'SecurityError') setError('denied');
        else if (name === 'NotFoundError' || name === 'OverconstrainedError') setError('notfound');
        else if (name === 'NotReadableError' || name === 'AbortError') setError('busy');
        else setError('unknown');
        setStatus('error');
      }
    },
    [facing],
  );

  const flip = useCallback(async () => {
    const next = facing === 'environment' ? 'user' : 'environment';
    setFacing(next);
    if (status === 'live') await start(next);
  }, [facing, start, status]);

  const toggleTorch = useCallback(async () => {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    const next = !torchOn;
    try {
      await track.applyConstraints({ advanced: [{ torch: next } as MediaTrackConstraintSet] });
      setTorchOn(next);
    } catch {
      setHasTorch(false);
    }
  }, [torchOn]);

  const capture = useCallback((): Capture | null => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return null;
    const scale = Math.min(1, MAX_EDGE / Math.max(video.videoWidth, video.videoHeight));
    const width = Math.round(video.videoWidth * scale);
    const height = Math.round(video.videoHeight * scale);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) return null;
    context.drawImage(video, 0, 0, width, height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.86);
    return { dataUrl, base64: dataUrl.split(',')[1] ?? '', mime: 'image/jpeg', width, height };
  }, []);

  useEffect(() => stop, [stop]);

  // Attach the stream whenever the video element appears or the status changes.
  // Needed because a view can mount after the stream is already live.
  useEffect(() => {
    const video = videoRef.current;
    const stream = streamRef.current;
    if (video && stream && video.srcObject !== stream) {
      video.srcObject = stream;
      void video.play().catch(() => undefined);
    }
  }, [status]);

  return { videoRef: attach, status, error, start, stop, capture, hasTorch, torchOn, toggleTorch, facing, flip };
}

export async function fileToCapture(file: File): Promise<Capture> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('read failed'));
    reader.readAsDataURL(file);
  });
  const image = await new Promise<HTMLImageElement>((resolve, reject) => {
    const element = new Image();
    element.onload = () => resolve(element);
    element.onerror = () => reject(new Error('decode failed'));
    element.src = dataUrl;
  });
  const scale = Math.min(1, MAX_EDGE / Math.max(image.width, image.height));
  const width = Math.round(image.width * scale);
  const height = Math.round(image.height * scale);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('canvas unavailable');
  context.drawImage(image, 0, 0, width, height);
  const jpeg = canvas.toDataURL('image/jpeg', 0.86);
  return { dataUrl: jpeg, base64: jpeg.split(',')[1] ?? '', mime: 'image/jpeg', width, height };
}
