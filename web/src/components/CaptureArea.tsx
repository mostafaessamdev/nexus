import { useRef } from 'react';
import type { Capture } from '../lib/types';
import type { useCamera } from '../lib/camera';
import { CameraIcon, FlipIcon, TorchIcon, UploadIcon } from './Icons';

export type CameraApi = ReturnType<typeof useCamera>;

interface Props {
  camera: CameraApi;
  capture: Capture | null;
  busy: boolean;
  onShutter: () => void;
  onFile: (file: File) => void;
  onRetake: () => void;
  labels: {
    start: string;
    upload: string;
    flip: string;
    torch: string;
    capture: string;
    front: string;
    back: string;
    none: string;
    retake: string;
  };
  notice?: { id: string; text: string; demo: string };
}

export default function CaptureArea({ camera, capture, busy, onShutter, onFile, onRetake, labels, notice }: Props) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const live = camera.status === 'live';

  return (
    <div>
      <div className="nx-cam">
        {capture ? (
          <img src={capture.dataUrl} alt="" />
        ) : (
          <video ref={camera.videoRef} playsInline muted autoPlay aria-label={labels.capture} />
        )}

        {!capture && !live && (
          <div className="nx-cam-empty">
            <CameraIcon size={30} />
            <p style={{ margin: 0, maxWidth: '26ch', lineHeight: 1.6 }}>{labels.none}</p>
            <button type="button" className="nx-btn nx-btn-primary" onClick={() => camera.start()}>
              {labels.start}
            </button>
          </div>
        )}

        <span className="nx-chip nx-cam-chip">
          {camera.facing === 'environment' ? labels.back : labels.front}
        </span>

        {camera.hasTorch && !capture && (
          <button
            type="button"
            className="nx-icon-btn"
            style={{ position: 'absolute', top: 10, insetInlineStart: 10, width: 38, height: 38 }}
            aria-pressed={camera.torchOn}
            aria-label={labels.torch}
            onClick={() => camera.toggleTorch()}
          >
            <TorchIcon size={18} />
          </button>
        )}
      </div>

      {notice && (
        <div
          id={notice.id}
          role="note"
          style={{
            marginTop: 12,
            padding: '12px 14px',
            borderRadius: 'var(--nx-radius-sm)',
            border: '1px solid var(--nx-line-2)',
            background: 'var(--nx-card-2)',
          }}
        >
          <p style={{ margin: 0, fontSize: '0.86rem', lineHeight: 1.55, color: 'var(--nx-text)' }}>{notice.text}</p>
          <p
            style={{
              margin: '8px 0 0',
              paddingTop: 8,
              borderTop: '1px solid var(--nx-line)',
              fontSize: '0.82rem',
              lineHeight: 1.55,
              color: 'var(--nx-amber)',
              fontWeight: 500,
            }}
          >
            {notice.demo}
          </p>
        </div>
      )}

      <div className="nx-cam-controls">
        <button
          type="button"
          className="nx-cam-btn"
          onClick={() => fileRef.current?.click()}
          aria-describedby={notice ? notice.id : undefined}
        >
          <UploadIcon size={20} />
          {labels.upload}
        </button>

        {capture ? (
          <button type="button" className="nx-btn" onClick={onRetake}>
            {labels.retake}
          </button>
        ) : (
          <button
            type="button"
            className="nx-shutter"
            data-busy={busy}
            onClick={onShutter}
            aria-label={labels.capture}
            aria-describedby={notice ? notice.id : undefined}
            disabled={busy || (!live && !capture)}
          />
        )}

        <button type="button" className="nx-cam-btn" onClick={() => camera.flip()} aria-label={labels.flip}>
          <FlipIcon size={20} />
          {labels.flip}
        </button>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="nx-sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onFile(file);
          event.target.value = '';
        }}
      />
    </div>
  );
}
