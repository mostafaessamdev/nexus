import { useCallback, useRef, useState } from 'react';
import AudioPlayer from './AudioPlayer';
import CaptureArea, { type CameraApi } from './CaptureArea';
import { callAi, NexusApiError } from '../lib/api';
import { ocrLangSet, runOcr } from '../lib/ocr';
import { t } from '../lib/i18n';
import { listen, recognitionAvailable } from '../lib/speech';
import { fileToCapture } from '../lib/camera';
import type { AiSuccess, Capture, Mode, Prefs } from '../lib/types';
import { ArrowIcon, ChatIcon, CheckIcon, CopyIcon, EyeIcon, MicIcon, SpeakerIcon, SparkIcon, TextIcon } from './Icons';

export interface ViewProps {
  prefs: Prefs;
  camera: CameraApi;
  capture: Capture | null;
  setCapture: (capture: Capture | null) => void;
  apiKey: string | null;
  onRecord: (mode: Mode, text: string, capture: Capture) => void;
  announce: (text: string) => void;
}

function ErrorNote({ message, onRetry, retryLabel }: { message: string; onRetry?: () => void; retryLabel: string }) {
  return (
    <div className="nx-error" role="alert">
      <SparkIcon size={18} />
      <div style={{ flex: 1 }}>
        <div>{message}</div>
        {onRetry && (
          <button type="button" className="nx-btn" style={{ marginTop: 10 }} onClick={onRetry}>
            {retryLabel}
          </button>
        )}
      </div>
    </div>
  );
}

function useCaptureLabels(lang: Prefs['lang']) {
  const tt = (key: string) => t(lang, key);
  return {
    start: tt('camera.start.button'),
    upload: tt('camera.upload'),
    flip: lang === 'ar' ? 'تبديل الكاميرا' : 'Switch camera',
    torch: lang === 'ar' ? 'الكشاف' : 'Torch',
    capture: tt('capture'),
    front: lang === 'ar' ? 'الكاميرا الأمامية' : 'Front camera',
    back: lang === 'ar' ? 'الكاميرا الخلفية' : 'Back camera',
    none: tt('camera.none'),
    retake: tt('retake'),
  };
}

async function grabFile(file: File): Promise<Capture> {
  return fileToCapture(file);
}

/* ================= Explore ================= */
export function ExploreView({ prefs, camera, capture, setCapture, apiKey, onRecord, announce }: ViewProps) {
  const [result, setResult] = useState<AiSuccess | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const tt = (key: string) => t(prefs.lang, key);
  const labels = useCaptureLabels(prefs.lang);

  const describe = useCallback(
    async (shot: Capture) => {
      setBusy(true);
      setError(null);
      setResult(null);
      announce(tt('disclose.send') + ' ' + tt('describing'));
      try {
        const response = await callAi({
          op: 'describe',
          image: shot.base64,
          mime: shot.mime,
          lang: prefs.lang,
          detail: prefs.detail,
          key: apiKey,
        });
        setResult(response);
        announce(response.text);
        onRecord('explore', response.text, shot);
      } catch (err) {
        const message = err instanceof NexusApiError ? err.message : 'Something went wrong. Try again.';
        setError(message);
        announce(message);
      } finally {
        setBusy(false);
      }
    },
    [announce, apiKey, onRecord, prefs.detail, prefs.lang],
  );

  const shoot = () => {
    const shot = camera.capture();
    if (!shot) {
      setError(tt('camera.none'));
      return;
    }
    setCapture(shot);
    void describe(shot);
  };

  return (
    <div className="nx-view-grid">
      <div>
        <CaptureArea
          camera={camera}
          capture={capture}
          busy={busy}
          notice={{ id: 'nx-notice-explore', text: tt('disclose.ai'), demo: tt('disclose.demo') }}
          onShutter={shoot}
          onFile={async (file) => {
            const shot = await grabFile(file);
            setCapture(shot);
            void describe(shot);
          }}
          onRetake={() => {
            setCapture(null);
            setResult(null);
            setError(null);
            void camera.start();
          }}
          labels={labels}
        />
      </div>

      <div className="nx-stack" style={{ gap: 12 }}>
        <div className="nx-panel">
          <div className="nx-panel-head">
            <EyeIcon size={17} />
            {tt('preview.description')}
          </div>

          {busy && (
            <div className="nx-working">
              <span className="nx-dots">
                <i />
                <i />
                <i />
              </span>
              {tt('describing')}
            </div>
          )}

          {error && <ErrorNote message={error} onRetry={capture ? () => describe(capture) : undefined} retryLabel={tt('error.retry')} />}

          {!busy && !error && !result && (
            <p className="nx-panel-body nx-muted" style={{ fontSize: '0.92rem' }}>
              {tt('mode.explore.hint')}
            </p>
          )}

          {result && (
            <div className="nx-rise-in">
              <p className="nx-panel-body">{result.summary || result.text}</p>
              {result.detail && result.detail !== result.summary && (
                <p className="nx-panel-body" style={{ marginTop: 8, color: 'var(--nx-muted)' }}>
                  {result.detail}
                </p>
              )}
              {!!result.items?.length && (
                <ul className="nx-items">
                  {result.items.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              )}
              <AudioPlayer text={result.text} lang={prefs.lang === 'ar' ? 'ar-EG' : 'en-US'} rate={prefs.rate} autoPlay={prefs.sound} />
              <div className="nx-confirm">
                <CheckIcon size={16} />
                {prefs.lang === 'ar' ? 'الوصف جاهز' : 'Description ready'}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ================= Read ================= */
export function ReadView({ prefs, camera, capture, setCapture, apiKey, onRecord, announce }: ViewProps) {
  const [text, setText] = useState('');
  const [confidence, setConfidence] = useState<number | null>(null);
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const [modelBusy, setModelBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const tt = (key: string) => t(prefs.lang, key);
  const labels = useCaptureLabels(prefs.lang);

  const readLocally = useCallback(
    async (shot: Capture) => {
      setBusy(true);
      setError(null);
      setText('');
      setConfidence(null);
      setProgress(0);
      announce(tt('reading'));
      try {
        const result = await runOcr(shot.dataUrl, ocrLangSet(prefs.lang), setProgress);
        setText(result.text);
        setConfidence(result.confidence);
        if (!result.text) setError(tt('ocr.empty'));
        else {
          announce(result.text.slice(0, 300));
          onRecord('read', result.text, shot);
        }
      } catch {
        setError(prefs.lang === 'ar' ? 'تعذر تشغيل قارئ النص على الجهاز ده.' : 'The on-device text reader failed to start.');
      } finally {
        setBusy(false);
      }
    },
    [announce, onRecord, prefs.lang],
  );

  const readWithModel = useCallback(
    async (shot: Capture) => {
      setModelBusy(true);
      setError(null);
      try {
        const response = await callAi({
          op: 'read',
          image: shot.base64,
          mime: shot.mime,
          lang: prefs.lang,
          key: apiKey,
        });
        setText(response.text);
        setConfidence(null);
        onRecord('read', response.text, shot);
        announce(response.text.slice(0, 300));
      } catch (err) {
        setError(err instanceof NexusApiError ? err.message : 'Something went wrong.');
      } finally {
        setModelBusy(false);
      }
    },
    [announce, apiKey, onRecord, prefs.lang],
  );

  const shoot = () => {
    const shot = camera.capture();
    if (!shot) {
      setError(tt('camera.none'));
      return;
    }
    setCapture(shot);
    void readLocally(shot);
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setError(prefs.lang === 'ar' ? 'المتصفح منع النسخ.' : 'The browser blocked copying.');
    }
  };

  return (
    <div className="nx-view-grid">
      <CaptureArea
        camera={camera}
        capture={capture}
        busy={busy}
        notice={{ id: 'nx-notice-read', text: tt('disclose.local'), demo: tt('disclose.demo') }}
        onShutter={shoot}
        onFile={async (file) => {
          const shot = await grabFile(file);
          setCapture(shot);
          void readLocally(shot);
        }}
        onRetake={() => {
          setCapture(null);
          setText('');
          setConfidence(null);
          setError(null);
          void camera.start();
        }}
        labels={labels}
      />

      <div className="nx-stack" style={{ gap: 12 }}>
        <div className="nx-panel">
          <div className="nx-panel-head">
            <TextIcon size={17} />
            {prefs.lang === 'ar' ? 'النص المستخرج' : 'Extracted text'}
            {!!text && (
              <button type="button" className="nx-icon-btn" style={{ marginInlineStart: 'auto', width: 34, height: 34 }} onClick={copy} aria-label={prefs.lang === 'ar' ? 'نسخ' : 'Copy'}>
                {copied ? <CheckIcon size={16} /> : <CopyIcon size={16} />}
              </button>
            )}
          </div>

          {busy && (
            <div>
              <div className="nx-working">
                <span className="nx-dots">
                  <i />
                  <i />
                  <i />
                </span>
                {tt('ocr.progress')} {Math.round(progress * 100)}%
              </div>
              <div className="nx-meter">
                <span style={{ width: `${Math.round(progress * 100)}%` }} />
              </div>
            </div>
          )}

          {error && <ErrorNote message={error} onRetry={capture ? () => readLocally(capture) : undefined} retryLabel={tt('error.retry')} />}

          {!busy && !error && !text && (
            <p className="nx-panel-body nx-muted" style={{ fontSize: '0.92rem' }}>
              {tt('mode.read.hint')}
            </p>
          )}

          {!!text && (
            <>
              <div className="nx-transcript nx-rise-in">{text}</div>
              {confidence !== null && (
                <p className="nx-muted" style={{ fontSize: '0.8rem', margin: '10px 0 0' }}>
                  {tt('ocr.confidence')}: <span className="nx-mono">{confidence}%</span>
                  {confidence < 70 ? ` · ${tt('ocr.low')}` : ''}
                </p>
              )}
              <AudioPlayer text={text} lang={prefs.lang === 'ar' ? 'ar-EG' : 'en-US'} rate={prefs.rate} autoPlay={prefs.sound} label={tt('listen')} />
            </>
          )}

          {capture && !busy && (
            <button
              type="button"
              className="nx-btn nx-btn-block"
              style={{ marginTop: 10 }}
              onClick={() => readWithModel(capture)}
              disabled={modelBusy}
            >
              <SparkIcon size={16} />
              {modelBusy ? tt('processing') : tt('ocr.ai')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

/* ================= Ask ================= */
export function AskView({ prefs, camera, capture, setCapture, apiKey, onRecord, announce }: ViewProps) {
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const stopListening = useRef<(() => void) | null>(null);
  const tt = (key: string) => t(prefs.lang, key);
  const labels = useCaptureLabels(prefs.lang);
  const canSpeak = recognitionAvailable();

  const ask = useCallback(
    async (shot: Capture, text: string) => {
      setBusy(true);
      setError(null);
      setAnswer(null);
      announce(tt('disclose.send') + ' ' + tt('answering'));
      try {
        const response = await callAi({
          op: 'ask',
          image: shot.base64,
          mime: shot.mime,
          lang: prefs.lang,
          question: text,
          key: apiKey,
        });
        setAnswer(response.text);
        announce(response.text);
        onRecord('ask', `${text} ${response.text}`, shot);
      } catch (err) {
        const message = err instanceof NexusApiError ? err.message : 'Something went wrong.';
        setError(message);
        announce(message);
      } finally {
        setBusy(false);
      }
    },
    [announce, apiKey, onRecord, prefs.lang],
  );

  const startListening = () => {
    if (!canSpeak) {
      setError(tt('ask.unsupported'));
      return;
    }
    setError(null);
    setListening(true);
    stopListening.current = listen({
      lang: prefs.lang === 'ar' ? 'ar-EG' : 'en-US',
      onPartial: (text) => setQuestion(text),
      onFinal: (text) => {
        setQuestion(text);
        if (capture) void ask(capture, text);
      },
      onError: (reason) => {
        setListening(false);
        if (reason !== 'aborted') setError(tt('ask.nospeech'));
      },
      onEnd: () => setListening(false),
    });
  };

  return (
    <div className="nx-view-grid">
      <CaptureArea
        camera={camera}
        capture={capture}
        busy={busy}
        notice={{ id: 'nx-notice-ask', text: tt('disclose.ai'), demo: tt('disclose.demo') }}
        onShutter={() => {
          const shot = camera.capture();
          if (!shot) {
            setError(tt('camera.none'));
            return;
          }
          setCapture(shot);
          setAnswer(null);
        }}
        onFile={async (file) => {
          const shot = await grabFile(file);
          setCapture(shot);
          setAnswer(null);
        }}
        onRetake={() => {
          setCapture(null);
          setAnswer(null);
          setQuestion('');
          setError(null);
          void camera.start();
        }}
        labels={labels}
      />

      <div className="nx-stack" style={{ gap: 12 }}>
        <div className="nx-panel">
          <div className="nx-panel-head">
            <ChatIcon size={17} />
            {prefs.lang === 'ar' ? 'سؤالك' : 'Your question'}
          </div>

          <div className="nx-row" style={{ gap: 8 }}>
            <input
              className="nx-field"
              placeholder={tt('ask.placeholder')}
              value={question}
              onChange={(event) => setQuestion(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && capture && question.trim()) void ask(capture, question.trim());
              }}
            />
            <button
              type="button"
              className="nx-icon-btn"
              aria-pressed={listening}
              aria-label={tt('ask.voice')}
              onClick={() => {
                if (listening) {
                  stopListening.current?.();
                  setListening(false);
                } else startListening();
              }}
            >
              <MicIcon size={18} />
            </button>
          </div>

          <button
            type="button"
            className="nx-btn nx-btn-primary nx-btn-block"
            style={{ marginTop: 10 }}
            disabled={busy || !capture || !question.trim()}
            onClick={() => capture && question.trim() && ask(capture, question.trim())}
          >
            <ArrowIcon size={17} />
            {busy ? tt('processing') : prefs.lang === 'ar' ? 'اسأل' : 'Ask'}
          </button>

          {listening && (
            <p className="nx-muted" style={{ fontSize: '0.86rem', marginTop: 10 }}>
              {tt('ask.listening')}…
            </p>
          )}

          {!capture && (
            <p className="nx-muted" style={{ fontSize: '0.84rem', marginTop: 10 }}>
              {prefs.lang === 'ar' ? 'التقط صورة الأول عشان تقدر تسأل عنها.' : 'Take a photo first, then ask about it.'}
            </p>
          )}

          {error && <div style={{ marginTop: 10 }}><ErrorNote message={error} retryLabel={tt('error.retry')} /></div>}

          {answer && (
            <div className="nx-answer nx-rise-in" style={{ marginTop: 12 }}>
              <span className="nx-answer-icon">
                <SparkIcon size={17} />
              </span>
              <div style={{ flex: 1 }}>
                <p>{answer}</p>
                <AudioPlayer text={answer} lang={prefs.lang === 'ar' ? 'ar-EG' : 'en-US'} rate={prefs.rate} autoPlay={prefs.sound} />
              </div>
              <span className="nx-sr-only">
                <SpeakerIcon size={14} />
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
