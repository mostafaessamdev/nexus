import { useCallback, useEffect, useRef, useState } from 'react';
import { AskView, ExploreView, ReadView, type ViewProps } from './Views';
import { useCamera } from '../lib/camera';
import { fetchStatus } from '../lib/api';
import { clearActivity, loadActivity, makeThumbAsync, relativeTime, saveActivity, type ActivityItem } from '../lib/activity';
import { getStoredKey, setStoredKey } from '../lib/prefs';
import { t } from '../lib/i18n';
import { cancelSpeech } from '../lib/speech';
import type { Capture, Mode, Prefs, Status } from '../lib/types';
import {
  ArrowIcon,
  CameraIcon,
  ChatIcon,
  CheckIcon,
  EyeIcon,
  HomeIcon,
  InfoIcon,
  PlayIcon,
  SettingsIcon,
  SparkIcon,
  TextIcon,
} from './Icons';

type View = 'home' | 'explore' | 'read' | 'ask' | 'settings' | 'about';

interface Props {
  prefs: Prefs;
  update: (patch: Partial<Prefs>) => void;
  navigate: (route: 'landing' | 'app') => void;
}

const NAV: { view: View; icon: typeof HomeIcon; label: string }[] = [
  { view: 'home', icon: HomeIcon, label: 'nav.home' },
  { view: 'explore', icon: EyeIcon, label: 'mode.explore' },
  { view: 'read', icon: TextIcon, label: 'mode.read' },
  { view: 'ask', icon: ChatIcon, label: 'mode.ask' },
  { view: 'settings', icon: SettingsIcon, label: 'settings.title' },
];

export default function Studio({ prefs, update, navigate }: Props) {
  const lang = prefs.lang;
  const tt = useCallback((key: string) => t(lang, key), [lang]);

  const [view, setView] = useState<View>('home');
  const [capture, setCapture] = useState<Capture | null>(null);
  const [status, setStatus] = useState<Status | null>(null);
  const [apiKey, setApiKey] = useState<string | null>(getStoredKey());
  const [activity, setActivity] = useState<ActivityItem[]>(loadActivity());
  const [announcement, setAnnouncement] = useState('');
  const camera = useCamera();
  const cameraRef = useRef(camera);
  cameraRef.current = camera;

  useEffect(() => {
    fetchStatus()
      .then(setStatus)
      .catch(() => setStatus(null));
  }, []);

  useEffect(() => {
    const stopAll = () => {
      cameraRef.current.stop();
      cancelSpeech();
    };
    window.addEventListener('beforeunload', stopAll);
    return () => {
      window.removeEventListener('beforeunload', stopAll);
      stopAll();
    };
  }, []);

  const announce = useCallback((text: string) => {
    setAnnouncement((prev) => (prev === text ? `${text} ` : text));
  }, []);

  const onRecord = useCallback(async (mode: Mode, text: string, shot: Capture) => {
    const thumb = await makeThumbAsync(shot);
    const item: ActivityItem = { id: `${Date.now()}`, mode, text, thumb, ts: Date.now() };
    setActivity((prev) => {
      const next = [item, ...prev].slice(0, 6);
      saveActivity(next);
      return next;
    });
  }, []);

  const openMode = (mode: View) => {
    setView(mode);
    if (mode !== 'home' && mode !== 'settings' && mode !== 'about' && camera.status !== 'live' && !capture) {
      void camera.start();
    }
  };

  const viewProps: ViewProps = {
    prefs,
    camera,
    capture,
    setCapture,
    apiKey,
    onRecord,
    announce,
  };

  const needsKey = status ? !status.configured && !apiKey : false;

  return (
    <div className="nx-shell">
      <p className="nx-sr-only" role="status" aria-live="polite">
        {announcement}
      </p>

      <aside className="nx-sidebar">
        <div className="nx-sidebar-brand">
          <span className="nx-logo-mark">
            <EyeIcon size={18} />
          </span>
          NEXUS
        </div>

        {NAV.map((item) => (
          <button
            key={item.view}
            type="button"
            className="nx-navitem"
            aria-current={view === item.view ? 'page' : undefined}
            onClick={() => openMode(item.view)}
          >
            <item.icon size={19} />
            {item.view === 'home' ? (lang === 'ar' ? 'الرئيسية' : 'Home') : tt(item.label)}
          </button>
        ))}
        <button
          type="button"
          className="nx-navitem"
          aria-current={view === 'about' ? 'page' : undefined}
          onClick={() => setView('about')}
        >
          <InfoIcon size={19} />
          {lang === 'ar' ? 'عن التطبيق' : 'About'}
        </button>

        <div className="nx-sidebar-foot">
          <div className="nx-row" style={{ justifyContent: 'space-between' }}>
            <span style={{ fontSize: '0.84rem' }}>{lang === 'ar' ? 'الوضع الداكن' : 'Dark mode'}</span>
            <button
              type="button"
              className="nx-switch"
              aria-pressed={prefs.theme === 'dark'}
              aria-label={lang === 'ar' ? 'الوضع الداكن' : 'Dark mode'}
              onClick={() => update({ theme: prefs.theme === 'dark' ? 'light' : 'dark' })}
            />
          </div>
          <select
            className="nx-select"
            aria-label={tt('settings.language')}
            value={lang}
            onChange={(event) => update({ lang: event.target.value as Prefs['lang'] })}
          >
            <option value="ar">العربية</option>
            <option value="en">English</option>
          </select>
        </div>
      </aside>

      <main className="nx-main">
        <div className="nx-topbar">
          <div className="nx-nav-brand nx-topbar-brand" style={{ fontSize: '0.85rem' }}>
            <span className="nx-logo-mark" style={{ width: 28, height: 28 }}>
              <EyeIcon size={15} />
            </span>
            NEXUS
          </div>
          <div className="nx-spacer" />
          {prefs.sound && (
            <span className="nx-voice">
              <span className="nx-voice-bars" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              {lang === 'ar' ? 'الصوت شغال' : 'Voice active'}
            </span>
          )}
          <select
            className="nx-select"
            aria-label={tt('settings.language')}
            value={lang}
            onChange={(event) => update({ lang: event.target.value as Prefs['lang'] })}
          >
            <option value="ar">العربية</option>
            <option value="en">English</option>
          </select>
          <button type="button" className="nx-icon-btn" aria-label={tt('settings.title')} onClick={() => setView('settings')}>
            <SettingsIcon size={19} />
          </button>
        </div>

        <div className="nx-content">
          {needsKey && (
            <div className="nx-error" role="alert">
              <InfoIcon size={18} />
              <div style={{ flex: 1 }}>
                <strong>{tt('setup.title')}</strong>
                <div style={{ marginTop: 4 }}>{tt('setup.body')}</div>
                <button type="button" className="nx-btn" style={{ marginTop: 10 }} onClick={() => setView('settings')}>
                  {tt('settings.key')}
                </button>
              </div>
            </div>
          )}

          {view !== 'home' && (
            <button type="button" className="nx-back" onClick={() => setView('home')}>
              <ArrowIcon size={15} style={{ transform: lang === 'ar' ? 'scaleX(-1)' : undefined }} />
              {lang === 'ar' ? 'رجوع للرئيسية' : 'Back to dashboard'}
            </button>
          )}

          {view === 'home' && (
            <Home
              lang={lang}
              tt={tt}
              activity={activity}
              onOpen={openMode}
              onStart={() => {
                openMode('explore');
              }}
              onPlay={(item) => announce(item.text)}
              onClear={() => {
                clearActivity();
                setActivity([]);
              }}
              prefs={prefs}
              onNavigateLanding={() => navigate('landing')}
            />
          )}

          {view === 'explore' && <ExploreView {...viewProps} />}
          {view === 'read' && <ReadView {...viewProps} />}
          {view === 'ask' && <AskView {...viewProps} />}

          {view === 'settings' && (
            <Settings
              prefs={prefs}
              update={update}
              tt={tt}
              lang={lang}
              apiKey={apiKey}
              status={status}
              onKey={(value) => {
                setStoredKey(value);
                setApiKey(value || null);
              }}
              onAbout={() => setView('about')}
            />
          )}

          {view === 'about' && <About lang={lang} tt={tt} status={status} onBack={() => navigate('landing')} />}
        </div>
      </main>

      <nav className="nx-tabbar" aria-label="NEXUS">
        {NAV.map((item) => (
          <button
            key={item.view}
            type="button"
            className="nx-tab"
            aria-current={view === item.view ? 'page' : undefined}
            onClick={() => openMode(item.view)}
          >
            <item.icon size={20} />
            {item.view === 'home' ? (lang === 'ar' ? 'الرئيسية' : 'Home') : tt(item.label)}
          </button>
        ))}
      </nav>
    </div>
  );
}

/* ================= home ================= */
function Home({
  lang,
  tt,
  activity,
  onOpen,
  onStart,
  onPlay,
  onClear,
}: {
  lang: Prefs['lang'];
  tt: (key: string) => string;
  activity: ActivityItem[];
  onOpen: (view: View) => void;
  onStart: () => void;
  onPlay: (item: ActivityItem) => void;
  onClear: () => void;
  prefs: Prefs;
  onNavigateLanding: () => void;
}) {
  return (
    <>
      <div className="nx-welcome">
        <h1>
          {lang === 'ar' ? 'أهلاً بيك في NEXUS' : 'Welcome to NEXUS'}
        </h1>
        <p className="nx-view-sub">{lang === 'ar' ? 'مساعدك البصري بالذكاء الاصطناعي' : 'Your AI visual assistant'}</p>
      </div>

      <button type="button" className="nx-start-cam" onClick={onStart}>
        <span className="nx-start-cam-icon">
          <CameraIcon size={24} />
        </span>
        <strong>{lang === 'ar' ? 'اضغط لفتح الكاميرا' : 'Tap to start camera'}</strong>
        <span>{lang === 'ar' ? 'اكتشف اللي حواليك' : 'Explore your surroundings'}</span>
      </button>

      <div className="nx-modes">
        <button type="button" className="nx-mode-card nx-mode-explore" onClick={() => onOpen('explore')}>
          <span className="nx-mode-icon">
            <EyeIcon size={20} />
          </span>
          <strong>{tt('mode.explore')}</strong>
          <span>{tt('f1.d').split('.')[0]}</span>
        </button>
        <button type="button" className="nx-mode-card nx-mode-read" onClick={() => onOpen('read')}>
          <span className="nx-mode-icon">
            <TextIcon size={20} />
          </span>
          <strong>{tt('mode.read')}</strong>
          <span>{lang === 'ar' ? 'استخرج النص من الصور' : 'Extract and hear text'}</span>
        </button>
        <button type="button" className="nx-mode-card nx-mode-ask" onClick={() => onOpen('ask')}>
          <span className="nx-mode-icon">
            <ChatIcon size={20} />
          </span>
          <strong>{tt('mode.ask')}</strong>
          <span>{lang === 'ar' ? 'اسأل عن اللي في الصورة' : 'Ask about what you see'}</span>
        </button>
      </div>

      <div className="nx-card" style={{ padding: 14 }}>
        <div className="nx-section-head" style={{ marginBottom: 6 }}>
          <h2>
            <PlayIcon size={15} style={{ color: 'var(--nx-blue)' }} />
            {lang === 'ar' ? 'آخر النشاط' : 'Recent activity'}
          </h2>
          {activity.length > 0 && (
            <button type="button" className="nx-btn nx-btn-ghost" style={{ minHeight: 34, padding: '0 10px' }} onClick={onClear}>
              {lang === 'ar' ? 'مسح الكل' : 'Clear all'}
            </button>
          )}
        </div>

        {activity.length === 0 ? (
          <p className="nx-muted" style={{ fontSize: '0.88rem', margin: '6px 4px 10px' }}>
            {lang === 'ar' ? 'مفيش نشاط لسه. أول صورة هتظهر هنا.' : 'Nothing yet. Your first result will appear here.'}
          </p>
        ) : (
          <div className="nx-activity">
            {activity.map((item) => (
              <button key={item.id} type="button" className="nx-activity-row" onClick={() => onPlay(item)}>
                {item.thumb ? <img className="nx-activity-thumb" src={item.thumb} alt="" /> : <span className="nx-activity-thumb" />}
                <span className="nx-activity-text">
                  <p>{item.text}</p>
                  <time dateTime={new Date(item.ts).toISOString()}>{relativeTime(item.ts, lang)}</time>
                </span>
                <span className="nx-icon-btn" style={{ width: 34, height: 34 }} aria-hidden="true">
                  <PlayIcon size={14} />
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </>
  );
}

/* ================= settings ================= */
function Settings({
  prefs,
  update,
  tt,
  lang,
  apiKey,
  status,
  onKey,
  onAbout,
}: {
  prefs: Prefs;
  update: (patch: Partial<Prefs>) => void;
  tt: (key: string) => string;
  lang: Prefs['lang'];
  apiKey: string | null;
  status: Status | null;
  onKey: (value: string) => void;
  onAbout: () => void;
}) {
  const [draft, setDraft] = useState(apiKey ?? '');
  return (
    <div className="nx-stack" style={{ gap: 16 }}>
      <div className="nx-view-head">
        <div className="nx-view-title">
          <SettingsIcon size={22} />
          <h1>{tt('settings.title')}</h1>
        </div>
      </div>

      <div className="nx-card" style={{ padding: '4px 16px' }}>
        <div className="nx-settings-group">
          <div className="nx-setting">
            <div>
              <div className="nx-setting-label">{tt('settings.language')}</div>
              <div className="nx-setting-hint">{lang === 'ar' ? 'العربية والإنجليزية' : 'Arabic and English'}</div>
            </div>
            <div className="nx-seg">
              <button type="button" aria-pressed={lang === 'ar'} onClick={() => update({ lang: 'ar' })}>
                ع
              </button>
              <button type="button" aria-pressed={lang === 'en'} onClick={() => update({ lang: 'en' })}>
                EN
              </button>
            </div>
          </div>

          <div className="nx-setting">
            <div>
              <div className="nx-setting-label">{tt('settings.sound')}</div>
              <div className="nx-setting-hint">{lang === 'ar' ? 'يقرا الردود تلقائياً' : 'Speak answers automatically'}</div>
            </div>
            <button
              type="button"
              className="nx-switch"
              aria-pressed={prefs.sound}
              aria-label={tt('settings.sound')}
              onClick={() => update({ sound: !prefs.sound })}
            />
          </div>

          <div className="nx-setting">
            <div>
              <div className="nx-setting-label">{tt('settings.rate')}</div>
              <div className="nx-setting-hint">{lang === 'ar' ? 'سرعة قراءة الصوت' : 'How fast the voice reads'}</div>
            </div>
            <div className="nx-seg">
              {[0.85, 1, 1.25].map((rate) => (
                <button key={rate} type="button" aria-pressed={prefs.rate === rate} onClick={() => update({ rate })}>
                  {rate === 0.85 ? '0.85' : rate === 1 ? '1' : '1.25'}
                </button>
              ))}
            </div>
          </div>

          <div className="nx-setting">
            <div>
              <div className="nx-setting-label">{tt('settings.text')}</div>
              <div className="nx-setting-hint">{lang === 'ar' ? 'حجم خط الواجهة' : 'Interface text size'}</div>
            </div>
            <div className="nx-seg">
              {(['md', 'lg', 'xl'] as const).map((scale) => (
                <button key={scale} type="button" aria-pressed={prefs.textScale === scale} onClick={() => update({ textScale: scale })}>
                  {scale === 'md' ? 'A' : scale === 'lg' ? 'A+' : 'A++'}
                </button>
              ))}
            </div>
          </div>

          <div className="nx-setting">
            <div>
              <div className="nx-setting-label">{tt('settings.contrast')}</div>
              <div className="nx-setting-hint">{lang === 'ar' ? 'ألوان أقوى وحدود أوضح' : 'Stronger colours, clearer edges'}</div>
            </div>
            <button
              type="button"
              className="nx-switch"
              aria-pressed={prefs.contrast === 'high'}
              aria-label={tt('settings.contrast')}
              onClick={() => update({ contrast: prefs.contrast === 'high' ? 'normal' : 'high' })}
            />
          </div>

          <div className="nx-setting">
            <div>
              <div className="nx-setting-label">{tt('settings.motion')}</div>
              <div className="nx-setting-hint">{lang === 'ar' ? 'تقليل الأنيميشن' : 'Turn animation down'}</div>
            </div>
            <button
              type="button"
              className="nx-switch"
              aria-pressed={prefs.motion === 'reduced'}
              aria-label={tt('settings.motion')}
              onClick={() => update({ motion: prefs.motion === 'reduced' ? 'full' : 'reduced' })}
            />
          </div>

          <div className="nx-setting">
            <div>
              <div className="nx-setting-label">{tt('settings.detail')}</div>
              <div className="nx-setting-hint">{lang === 'ar' ? 'طول وصف المشهد' : 'How long descriptions are'}</div>
            </div>
            <div className="nx-seg">
              {(['brief', 'standard', 'detailed'] as const).map((detail) => (
                <button key={detail} type="button" aria-pressed={prefs.detail === detail} onClick={() => update({ detail })}>
                  {detail === 'brief' ? (lang === 'ar' ? 'قصير' : 'Brief') : detail === 'standard' ? (lang === 'ar' ? 'عادي' : 'Normal') : lang === 'ar' ? 'مفصل' : 'Detailed'}
                </button>
              ))}
            </div>
          </div>

          <div className="nx-setting">
            <div>
              <div className="nx-setting-label">{lang === 'ar' ? 'الوضع الداكن' : 'Dark mode'}</div>
              <div className="nx-setting-hint">{lang === 'ar' ? 'فاتح أو داكن' : 'Light or dark interface'}</div>
            </div>
            <button
              type="button"
              className="nx-switch"
              aria-pressed={prefs.theme === 'dark'}
              aria-label={lang === 'ar' ? 'الوضع الداكن' : 'Dark mode'}
              onClick={() => update({ theme: prefs.theme === 'dark' ? 'light' : 'dark' })}
            />
          </div>
        </div>
      </div>

      <div className="nx-card" style={{ padding: 16 }}>
        <div className="nx-panel-head">
          <SparkIcon size={17} />
          {tt('settings.key')}
        </div>
        <p className="nx-muted" style={{ fontSize: '0.86rem', margin: '0 0 10px' }}>
          {tt('settings.key.hint')}
        </p>
        <div className="nx-row" style={{ gap: 8 }}>
          <input
            className="nx-field"
            type="password"
            autoComplete="off"
            spellCheck={false}
            placeholder="AIza..."
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
          />
          <button type="button" className="nx-btn nx-btn-primary" onClick={() => onKey(draft.trim())}>
            {tt('settings.save')}
          </button>
        </div>
        <p className="nx-muted" style={{ fontSize: '0.8rem', margin: '10px 0 0' }}>
          {status?.configured
            ? lang === 'ar'
              ? 'السيرفر عنده مفتاح، فمش محتاج تحط واحد هنا.'
              : 'The server already has a key, so nothing is needed here.'
            : tt('setup.owner')}
        </p>
      </div>

      <div className="nx-row" style={{ gap: 10 }}>
        <button type="button" className="nx-btn" onClick={onAbout}>
          <InfoIcon size={16} />
          {lang === 'ar' ? 'عن التطبيق والحدود' : 'About and limits'}
        </button>
        <button type="button" className="nx-btn" onClick={() => window.location.assign('#/')}>
          {lang === 'ar' ? 'الصفحة الرئيسية' : 'Landing page'}
        </button>
      </div>
    </div>
  );
}

/* ================= about ================= */
function About({ lang, tt, status, onBack }: { lang: Prefs['lang']; tt: (key: string) => string; status: Status | null; onBack: () => void }) {
  return (
    <div className="nx-stack" style={{ gap: 16 }}>
      <div className="nx-view-head">
        <div className="nx-view-title">
          <InfoIcon size={22} />
          <h1>{lang === 'ar' ? 'عن NEXUS' : 'About NEXUS'}</h1>
        </div>
      </div>

      <div className="nx-card" style={{ padding: 18 }}>
        <p className="nx-panel-body">
          {lang === 'ar'
            ? 'NEXUS مساعد بصري بيستخدم كاميرا الموبايل وموديل رؤية عشان يوصف المشهد، يقرا النص، ويجاوب على أسئلة عن صورة. الواجهة مبنية على إن الصوت هو الأساس، والشاشة مساعدة.'
            : 'NEXUS is a visual assistant that uses your phone camera and a vision model to describe a scene, read text, and answer questions about a photo. The interface assumes sound is the primary channel and the screen is an aid.'}
        </p>
        <ul className="nx-items">
          <li>{lang === 'ar' ? 'مفيش حساب ومفيش تتبع.' : 'No account and no tracking.'}</li>
          <li>{lang === 'ar' ? 'الصور مش بتتحفظ على السيرفر.' : 'Photos are not stored on the server.'}</li>
          <li>{lang === 'ar' ? 'قراءة النص بتحصل على جهازك.' : 'Text recognition runs on your device.'}</li>
          <li>{tt('footer.limits')}</li>
        </ul>
      </div>

      <div className="nx-card" style={{ padding: 18 }}>
        <div className="nx-setting">
          <span className="nx-setting-label">{lang === 'ar' ? 'الموديل' : 'Model'}</span>
          <span className="nx-mono nx-muted" style={{ fontSize: '0.85rem' }}>
            {status?.model ?? 'gemini-3.5-flash'}
          </span>
        </div>
        <div className="nx-setting">
          <span className="nx-setting-label">{lang === 'ar' ? 'الإصدار' : 'Version'}</span>
          <span className="nx-mono nx-muted" style={{ fontSize: '0.85rem' }}>
            {status?.version ?? '1.0.0'}
          </span>
        </div>
      </div>

      <button type="button" className="nx-btn" onClick={onBack}>
        {lang === 'ar' ? 'الصفحة الرئيسية' : 'Landing page'}
        <CheckIcon size={16} />
      </button>
    </div>
  );
}
