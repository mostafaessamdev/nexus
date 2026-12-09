import { useCallback, useEffect, useRef, useState } from 'react';
import { cancelSpeech, speak } from '../lib/speech';
import { PlayIcon, StopIcon } from './Icons';

interface Props {
  text: string;
  lang: string;
  rate: number;
  autoPlay?: boolean;
  label?: string;
}

function estimateSeconds(text: string, rate: number): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(2, Math.round(words / 2.6 / Math.max(0.5, rate)));
}

function clock(total: number): string {
  const minutes = Math.floor(total / 60);
  const seconds = Math.floor(total % 60);
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

export default function AudioPlayer({ text, lang, rate, autoPlay = false, label }: Props) {
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const timer = useRef<number | null>(null);
  const total = estimateSeconds(text, rate);

  const stopTimer = useCallback(() => {
    if (timer.current !== null) {
      window.clearInterval(timer.current);
      timer.current = null;
    }
  }, []);

  const stop = useCallback(() => {
    cancelSpeech();
    stopTimer();
    setPlaying(false);
  }, [stopTimer]);

  const start = useCallback(() => {
    if (!text.trim()) return;
    stopTimer();
    setElapsed(0);
    setPlaying(true);
    speak(text, {
      lang,
      rate,
      onEnd: () => {
        stopTimer();
        setPlaying(false);
        setElapsed(total);
      },
    });
    timer.current = window.setInterval(() => {
      setElapsed((prev) => (prev >= total ? total : prev + 0.25));
    }, 250);
  }, [lang, rate, stopTimer, text, total]);

  useEffect(() => {
    if (autoPlay && text.trim()) start();
    return () => {
      stopTimer();
      cancelSpeech();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text]);

  const progress = total > 0 ? Math.min(100, (elapsed / total) * 100) : 0;

  return (
    <div className="nx-player">
      <button
        type="button"
        className="nx-player-btn"
        onClick={playing ? stop : start}
        aria-label={playing ? (label ? `Stop ${label}` : 'Stop') : label ?? 'Play'}
      >
        {playing ? <StopIcon size={18} /> : <PlayIcon size={18} />}
      </button>
      <div className="nx-player-track" aria-hidden="true">
        <div className="nx-player-fill" style={{ width: `${progress}%` }} />
      </div>
      <span className="nx-player-time nx-mono">
        {clock(elapsed)} / {clock(total)}
      </span>
    </div>
  );
}
