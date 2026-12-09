import { t } from '../lib/i18n';
import type { Lang, Prefs } from '../lib/types';
import { ArrowIcon, CameraIcon, ChatIcon, CheckIcon, EyeIcon, MicIcon, TextIcon } from './Icons';

interface Props {
  prefs: Prefs;
  update: (patch: Partial<Prefs>) => void;
  navigate: (route: 'landing' | 'app') => void;
}

function PhoneMock({ lang }: { lang: Lang }) {
  return (
    <div className="nx-phone" aria-hidden="true">
      <div className="nx-phone-screen">
        <img className="nx-phone-photo" src={`${import.meta.env.BASE_URL}room-preview.jpg`} alt="" />
        <div className="nx-phone-scene" />
        <div className="nx-phone-top">
          <span>NEXUS</span>
          <span>LIVE</span>
        </div>
        <div className="nx-phone-frame">
          <span className="nx-phone-bracket tl" />
          <span className="nx-phone-bracket tr" />
          <span className="nx-phone-bracket bl" />
          <span className="nx-phone-bracket br" />
        </div>
        <div className="nx-phone-modes">
          <span className="on">{t(lang, 'mode.explore')}</span>
          <span>{t(lang, 'mode.read')}</span>
          <span>{t(lang, 'mode.ask')}</span>
        </div>
        <div className="nx-phone-card">
          <div className="lbl">{t(lang, 'preview.description')}</div>
          <p>{t(lang, 'preview.sample')}</p>
        </div>
      </div>
    </div>
  );
}

export default function Landing({ prefs, update, navigate }: Props) {
  const lang = prefs.lang;
  const tt = (key: string) => t(lang, key);

  return (
    <div className="nx-page">
      <header className="nx-nav">
        <div className="nx-wrap nx-nav-inner">
          <a className="nx-nav-brand" href="#/" aria-label="NEXUS">
            <span className="nx-logo-mark">
              <EyeIcon size={18} />
            </span>
            NEXUS
          </a>
          <nav className="nx-nav-links" aria-label="NEXUS">
            <a className="nx-nav-link" href="#features">{tt('nav.features')}</a>
            <a className="nx-nav-link" href="#how">{tt('nav.how')}</a>
            <a className="nx-nav-link" href="#a11y">{tt('nav.a11y')}</a>
            <a className="nx-nav-link" href="#privacy">{tt('nav.privacy')}</a>
          </nav>
          <div className="nx-spacer" />
          <select
            className="nx-select"
            aria-label={tt('settings.language')}
            value={lang}
            onChange={(event) => update({ lang: event.target.value as Lang })}
          >
            <option value="ar">العربية</option>
            <option value="en">English</option>
          </select>
          <button type="button" className="nx-btn nx-btn-primary" onClick={() => navigate('app')}>
            {tt('nav.launch')}
            <ArrowIcon size={17} />
          </button>
        </div>
      </header>

      <main>
        <section className="nx-hero">
          <div className="nx-wrap nx-hero-grid">
            <div className="nx-hero-copy">
              <span className="nx-chip nx-chip-blue">{tt('hero.badge')}</span>
              <h1 className="nx-display">{tt('hero.title1')}</h1>
              <p className="nx-display-2">{tt('hero.title2')}</p>
              <p className="nx-lead">{tt('hero.sub')}</p>
              <div className="nx-hero-actions">
                <button type="button" className="nx-btn nx-btn-primary" onClick={() => navigate('app')}>
                  {tt('hero.cta')}
                  <ArrowIcon size={17} />
                </button>
                <a className="nx-btn" href="#how">
                  {tt('hero.secondary')}
                </a>
              </div>
              <div className="nx-trust">
                <span>{tt('hero.trust1')}</span>
                <span>{tt('hero.trust2')}</span>
                <span>{tt('hero.trust3')}</span>
              </div>
            </div>
            <div>
              <PhoneMock lang={lang} />
            </div>
          </div>

          <div className="nx-wrap">
            <div className="nx-strip">
              <div className="nx-strip-item">
                <EyeIcon size={22} />
                {tt('strip.object')}
              </div>
              <div className="nx-strip-item">
                <TextIcon size={22} />
                {tt('strip.text')}
              </div>
              <div className="nx-strip-item">
                <ChatIcon size={22} />
                {tt('strip.qa')}
              </div>
              <div className="nx-strip-item">
                <MicIcon size={22} />
                {tt('strip.voice')}
              </div>
            </div>
            <div className="nx-band">
              <h3>{tt('band.title')}</h3>
              <p>{tt('band.sub')}</p>
            </div>
          </div>
        </section>

        <section className="nx-section" id="features">
          <div className="nx-wrap">
            <p className="nx-eyebrow">{tt('problem.eyebrow')}</p>
            <h2 className="nx-h2" style={{ marginTop: 10, maxWidth: '22ch' }}>
              {tt('problem.title')}
            </h2>
            <p className="nx-lead" style={{ marginTop: 12, maxWidth: '62ch' }}>
              {tt('problem.body')}
            </p>
            <div className="nx-grid-3">
              {[
                ['problem.c1.t', 'problem.c1.d'],
                ['problem.c2.t', 'problem.c2.d'],
                ['problem.c3.t', 'problem.c3.d'],
              ].map(([title, body]) => (
                <div className="nx-card nx-feature" key={title}>
                  <span className="nx-feature-icon">
                    <CheckIcon size={20} />
                  </span>
                  <h3>{tt(title)}</h3>
                  <p>{tt(body)}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="nx-section">
          <div className="nx-wrap">
            <p className="nx-eyebrow">{tt('features.eyebrow')}</p>
            <h2 className="nx-h2" style={{ marginTop: 10 }}>
              {tt('features.title')}
            </h2>
            <p className="nx-lead" style={{ marginTop: 12 }}>
              {tt('features.sub')}
            </p>
            <div className="nx-grid-3">
              <div className="nx-card nx-feature">
                <span className="nx-feature-icon">
                  <EyeIcon size={20} />
                </span>
                <h3>{tt('f1.t')}</h3>
                <p>{tt('f1.d')}</p>
              </div>
              <div className="nx-card nx-feature">
                <span className="nx-feature-icon">
                  <TextIcon size={20} />
                </span>
                <h3>{tt('f2.t')}</h3>
                <p>{tt('f2.d')}</p>
              </div>
              <div className="nx-card nx-feature">
                <span className="nx-feature-icon">
                  <ChatIcon size={20} />
                </span>
                <h3>{tt('f3.t')}</h3>
                <p>{tt('f3.d')}</p>
              </div>
            </div>
          </div>
        </section>

        <section className="nx-section" id="how">
          <div className="nx-wrap">
            <p className="nx-eyebrow">{tt('how.eyebrow')}</p>
            <h2 className="nx-h2" style={{ marginTop: 10 }}>
              {tt('how.title')}
            </h2>
            <div className="nx-steps">
              {[
                ['s1.t', 's1.d', '01'],
                ['s2.t', 's2.d', '02'],
                ['s3.t', 's3.d', '03'],
              ].map(([title, body, num]) => (
                <div className="nx-step" key={title}>
                  <span className="nx-step-num nx-mono">{num}</span>
                  <div>
                    <h4>{tt(title)}</h4>
                    <p>{tt(body)}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="nx-section" id="a11y">
          <div className="nx-wrap">
            <p className="nx-eyebrow">{tt('a11y.eyebrow')}</p>
            <h2 className="nx-h2" style={{ marginTop: 10 }}>
              {tt('a11y.title')}
            </h2>
            <p className="nx-lead" style={{ marginTop: 12 }}>
              {tt('a11y.body')}
            </p>
            <ul className="nx-list">
              {['a11y.i1', 'a11y.i2', 'a11y.i3', 'a11y.i4', 'a11y.i5'].map((key) => (
                <li key={key}>
                  <CheckIcon size={17} />
                  {tt(key)}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="nx-section" id="privacy">
          <div className="nx-wrap">
            <p className="nx-eyebrow">{tt('privacy.eyebrow')}</p>
            <h2 className="nx-h2" style={{ marginTop: 10 }}>
              {tt('privacy.title')}
            </h2>
            <ul className="nx-list">
              {['privacy.b1', 'privacy.b2', 'privacy.b3', 'privacy.b4'].map((key) => (
                <li key={key}>
                  <CheckIcon size={17} />
                  {tt(key)}
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="nx-section">
          <div className="nx-wrap">
            <div className="nx-cta">
              <span className="nx-feature-icon" style={{ margin: '0 auto 14px' }}>
                <CameraIcon size={20} />
              </span>
              <h2 className="nx-h2">{tt('cta.title')}</h2>
              <p className="nx-lead" style={{ margin: '10px auto 20px', maxWidth: '46ch' }}>
                {tt('cta.body')}
              </p>
              <button type="button" className="nx-btn nx-btn-primary" onClick={() => navigate('app')}>
                {tt('cta.button')}
                <ArrowIcon size={17} />
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="nx-footer">
        <div className="nx-wrap">
          <div className="nx-nav-brand" style={{ marginBottom: 12 }}>
            <span className="nx-logo-mark">
              <EyeIcon size={18} />
            </span>
            NEXUS
          </div>
          <p className="nx-footer-note">{tt('footer.limits')}</p>
        </div>
      </footer>
    </div>
  );
}
