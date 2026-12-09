const synth = typeof window !== 'undefined' ? window.speechSynthesis : undefined;

let currentChunks: string[] = [];
let speaking = false;

export function speechAvailable(): boolean {
  return Boolean(synth && typeof SpeechSynthesisUtterance !== 'undefined');
}

export function unlockSpeech(): void {
  if (!synth) return;
  try {
    const warm = new SpeechSynthesisUtterance(' ');
    warm.volume = 0;
    synth.speak(warm);
    synth.cancel();
  } catch {
    /* ignore */
  }
}

function pickVoice(lang: string): SpeechSynthesisVoice | null {
  if (!synth) return null;
  const voices = synth.getVoices();
  if (!voices.length) return null;
  const prefix = lang.slice(0, 2).toLowerCase();
  const matches = voices.filter((voice) => voice.lang.toLowerCase().startsWith(prefix));
  if (!matches.length) return null;
  return matches.find((voice) => voice.localService) ?? matches[0];
}

export function hasVoiceFor(lang: string): boolean {
  return pickVoice(lang) !== null;
}

export function cancelSpeech(): void {
  currentChunks = [];
  speaking = false;
  synth?.cancel();
}

export function isSpeaking(): boolean {
  return speaking;
}

export function speak(text: string, opts: { lang: string; rate?: number; onEnd?: () => void }): void {
  if (!synth || !text.trim()) return;
  cancelSpeech();
  const voice = pickVoice(opts.lang);
  const sentences = text
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?؟\n])\s+/)
    .filter(Boolean);
  const chunks: string[] = [];
  let buffer = '';
  for (const sentence of sentences.length ? sentences : [text]) {
    if ((buffer + ' ' + sentence).trim().length > 170) {
      if (buffer) chunks.push(buffer.trim());
      buffer = sentence;
    } else {
      buffer = `${buffer} ${sentence}`;
    }
  }
  if (buffer.trim()) chunks.push(buffer.trim());
  currentChunks = chunks;
  speaking = true;

  const speakNext = () => {
    const next = currentChunks.shift();
    if (!next) {
      speaking = false;
      opts.onEnd?.();
      return;
    }
    const utterance = new SpeechSynthesisUtterance(next);
    utterance.lang = opts.lang;
    utterance.rate = opts.rate ?? 1;
    utterance.pitch = 1;
    if (voice) utterance.voice = voice;
    utterance.onend = speakNext;
    utterance.onerror = () => {
      speaking = false;
      opts.onEnd?.();
    };
    synth.speak(utterance);
  };
  speakNext();
}

type RecognitionHandlers = {
  lang: string;
  onPartial?: (text: string) => void;
  onFinal: (text: string) => void;
  onError?: (reason: string) => void;
  onEnd?: () => void;
};

type SpeechRecognitionLike = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onresult: ((event: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
};

export function recognitionAvailable(): boolean {
  const scope = window as unknown as Record<string, unknown>;
  return Boolean(scope.SpeechRecognition || scope.webkitSpeechRecognition);
}

export function listen(handlers: RecognitionHandlers): () => void {
  const scope = window as unknown as Record<string, unknown>;
  const Ctor = (scope.SpeechRecognition || scope.webkitSpeechRecognition) as
    | (new () => SpeechRecognitionLike)
    | undefined;
  if (!Ctor) {
    handlers.onError?.('unsupported');
    return () => undefined;
  }
  const recognition = new Ctor();
  recognition.lang = handlers.lang;
  recognition.continuous = false;
  recognition.interimResults = true;
  let finalText = '';

  recognition.onresult = (event) => {
    for (let index = event.resultIndex; index < event.results.length; index += 1) {
      const result = event.results[index];
      const transcript = result[0]?.transcript ?? '';
      if (result.isFinal) finalText += transcript;
      else handlers.onPartial?.(finalText + transcript);
    }
  };
  recognition.onerror = (event) => handlers.onError?.(event.error);
  recognition.onend = () => {
    if (finalText.trim()) handlers.onFinal(finalText.trim());
    handlers.onEnd?.();
  };

  try {
    recognition.start();
  } catch {
    handlers.onError?.('start');
  }
  return () => {
    try {
      recognition.abort();
    } catch {
      /* ignore */
    }
  };
}
