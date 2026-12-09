import { useCallback, useEffect, useMemo, useState } from 'react';
import Landing from './components/Landing';
import Studio from './components/Studio';
import { applyPrefs, loadPrefs, savePrefs } from './lib/prefs';
import type { Prefs } from './lib/types';

function currentRoute(): 'landing' | 'app' {
  return window.location.hash.replace(/^#\/?/, '') === 'app' ? 'app' : 'landing';
}

export default function App() {
  const [prefs, setPrefs] = useState<Prefs>(loadPrefs);
  const [route, setRoute] = useState<'landing' | 'app'>(currentRoute);

  useEffect(() => {
    applyPrefs(prefs);
    savePrefs(prefs);
  }, [prefs]);

  useEffect(() => {
    const onHash = () => {
      setRoute(currentRoute());
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const update = useCallback((patch: Partial<Prefs>) => {
    setPrefs((prev) => ({ ...prev, ...patch }));
  }, []);

  const navigate = useCallback((next: 'landing' | 'app') => {
    window.location.hash = next === 'app' ? '#/app' : '#/';
    setRoute(next);
  }, []);

  const value = useMemo(() => ({ prefs, update, navigate }), [prefs, update, navigate]);

  return route === 'app' ? <Studio {...value} /> : <Landing {...value} />;
}
