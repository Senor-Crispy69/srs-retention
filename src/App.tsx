import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  ChartNoAxesCombined,
  Check,
  Cloud,
  CloudUpload,
  Command,
  Download,
  Flame,
  Layers,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Target,
  User,
} from 'lucide-react';
import { useSRSStore, getTelemetry } from './store/useSRSStore';
import { getInitials, usePrefs } from './store/usePrefs';
import { useCloudAuth } from './firebase/cloudStore';
import { DeckDashboard } from './components/dashboard/DeckDashboard';
import { TelemetryPanel } from './components/telemetry/TelemetryPanel';
import { InsightsView } from './components/telemetry/InsightsView';
import { PortabilityDrawer } from './components/dashboard/PortabilityDrawer';
import { ReviewStage, type SessionResult } from './components/stage/ReviewStage';
import { Modal } from './components/layout/Modal';
import { LoadingCurtain } from './components/layout/LoadingCurtain';
import { PreferencesModal } from './components/layout/PreferencesModal';
import { CloudSyncModal, GoogleMark } from './components/cloud/CloudSyncModal';
import { LineReveal, Reveal } from './components/layout/Reveal';
import { useScrollChoreography } from './utils/useScrollChoreography';
import { isTyping } from './utils/parser';

function useSystemReducedMotion(): boolean {
  const [matches, setMatches] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setMatches(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return matches;
}

export default function App() {
  const store = useSRSStore();
  const prefs = usePrefs();
  const cloud = useCloudAuth();
  const stats = getTelemetry(store);
  const systemReduced = useSystemReducedMotion();
  const effectiveReduced = systemReduced || prefs.reducedMotion;

  const [appReady, setAppReady] = useState(() => effectiveReduced);
  const [view, setView] = useState<'library' | 'insights'>('library');
  const [queue, setQueue] = useState<string[] | null>(null);
  const [result, setResult] = useState<SessionResult | null>(null);
  const [importing, setImporting] = useState(false);
  const [help, setHelp] = useState(false);
  const [showPrefs, setShowPrefs] = useState(false);
  const [showCloud, setShowCloud] = useState(false);
  const [cloudNotice, setCloudNotice] = useState('');
  const [now, setNow] = useState(Date.now());

  const appRef = useRef<HTMLDivElement>(null);

  const handleReady = useCallback(() => {
    setAppReady(true);
  }, []);

  const routeKey = `${view}-${queue ? 'review' : result ? 'done' : 'home'}-${store.decks.length}`;
  useScrollChoreography(appRef, appReady, effectiveReduced, routeKey);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  const due = store.getDueCards();

  const study = (deckId?: string) => {
    const cards = store.getDueCards(deckId);
    if (cards.length) {
      setQueue(cards.map((c) => c.id));
      setResult(null);
      window.scrollTo(0, 0);
    }
  };

  const switchView = (next: 'library' | 'insights') => {
    setView(next);
    window.scrollTo({ top: 0, behavior: effectiveReduced ? 'auto' : 'smooth' });
  };

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (isTyping(e.target) || queue || result || importing || help || showPrefs || showCloud) return;
      if (e.key === '?') {
        e.preventDefault();
        setHelp(true);
      }
      if (e.key === '/') {
        e.preventDefault();
        if (view !== 'library') setView('library');
        requestAnimationFrame(() => {
          document.querySelector<HTMLInputElement>('[aria-label="Search decks"]')?.focus();
        });
      }
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [queue, result, importing, help, showPrefs, showCloud, view]);

  useEffect(() => {
    if (!cloud.user) return;
    if (cloud.mockPurgedCount > 0) {
      setCloudNotice('Signed in with Google — all mock data has been deleted.');
      const t = setTimeout(() => setCloudNotice(''), 5000);
      return () => clearTimeout(t);
    }
  }, [cloud.user, cloud.mockPurgedCount]);

  const handleCloudStoreClick = async () => {
    if (!cloud.user) {
      setShowCloud(true);
      return;
    }
    try {
      await cloud.saveToCloud();
      setCloudNotice('Saved your library to Cloud Firestore.');
      setTimeout(() => setCloudNotice(''), 3500);
    } catch {
      setShowCloud(true);
    }
  };

  const handleGoogleSignIn = async () => {
    try {
      await cloud.signInWithGoogle();
    } catch {
      setShowCloud(true);
    }
  };

  const focus = !!queue || !!result;
  const initials = getInitials(prefs.displayName || cloud.user?.displayName || '');

  return (
    <div
      ref={appRef}
      className={`app ${focus ? 'focus-mode' : ''} ${effectiveReduced ? 'reduced-motion' : ''}`}
    >
      <LoadingCurtain reducedMotion={effectiveReduced} onReady={handleReady} />

      <div className="ambient-orb" aria-hidden="true" />
      <div className="scroll-progress-bar" aria-hidden="true">
        <span />
      </div>

      <header className="app-header" inert={focus}>
        <Reveal variant="down" delay={0}>
          <a
            className="brand"
            href="#"
            onClick={(e) => {
              e.preventDefault();
              switchView('library');
            }}
          >
            <span className="brand-mark">r</span>recall<span className="brand-dot">.</span>
            <small>KNOWLEDGE, RETAINED.</small>
          </a>
        </Reveal>
        <Reveal variant="down" delay={80}>
          <nav aria-label="Workspace">
            <button
              className={view === 'library' ? 'active' : ''}
              onClick={() => switchView('library')}
            >
              <BookOpen size={14} /> Library
            </button>
            <button
              className={view === 'insights' ? 'active' : ''}
              onClick={() => switchView('insights')}
            >
              <ChartNoAxesCombined size={15} /> Insights
            </button>
          </nav>
        </Reveal>
        <Reveal variant="down" delay={150} className="header-end">
          <span className="local-indicator">
            <i /> {cloud.user ? 'CLOUD READY' : 'LOCAL FIRST'}
          </span>
          <button
            type="button"
            className={`cloud-store-btn ${cloud.syncStatus} ${cloud.dirty ? 'is-dirty' : ''}`}
            disabled={cloud.syncStatus === 'syncing'}
            onClick={() => void handleCloudStoreClick()}
            title={
              cloud.user
                ? 'Store your decks, cards, and reviews to Cloud Firestore'
                : 'Sign in with Google to enable Cloud Store'
            }
          >
            {cloud.syncStatus === 'syncing' ? (
              <RefreshCw size={13} className="spin" />
            ) : cloud.syncStatus === 'synced' && !cloud.dirty && cloud.user ? (
              <Check size={13} />
            ) : cloud.user ? (
              <CloudUpload size={13} />
            ) : (
              <Cloud size={13} />
            )}
            <span>
              {cloud.syncStatus === 'syncing'
                ? 'Storing…'
                : cloud.user
                  ? cloud.dirty
                    ? 'Store to Cloud'
                    : 'Cloud Stored'
                  : 'Cloud Store'}
            </span>
          </button>
          {cloud.user ? (
            <button
              type="button"
              className="avatar"
              aria-label="Google account & Cloud Store"
              title={`${cloud.user.displayName ?? cloud.user.email} — Cloud Store & Preferences`}
              onClick={() => setShowCloud(true)}
            >
              {cloud.user.photoURL ? (
                <img
                  src={cloud.user.photoURL}
                  alt=""
                  className="avatar-photo"
                  referrerPolicy="no-referrer"
                />
              ) : (
                initials || <User size={13} />
              )}
            </button>
          ) : (
            <button
              type="button"
              className="google-btn"
              disabled={cloud.signingIn}
              onClick={() => void handleGoogleSignIn()}
            >
              <GoogleMark />
              <span>{cloud.signingIn ? 'Signing in…' : 'Sign in'}</span>
            </button>
          )}
        </Reveal>
      </header>

      {queue ? (
        <ReviewStage
          queue={queue}
          exit={() => setQueue(null)}
          complete={(r) => {
            setQueue(null);
            setResult(r);
          }}
        />
      ) : result ? (
        <main className="session-complete">
          <Reveal variant="scale" delay={0}>
            <span className="complete-icon">
              <Check size={32} />
            </span>
          </Reveal>
          <Reveal variant="up" delay={90}>
            <span className="eyebrow">THAT’S A LITTLE MORE KNOWLEDGE, RETAINED.</span>
          </Reveal>
          <h1>
            <LineReveal delay={160}>Let it sink in.</LineReveal>
          </h1>
          <Reveal variant="up" delay={240}>
            <p>You showed up. You made connections. Now give them room to grow.</p>
          </Reveal>
          <Reveal variant="up" delay={320} className="summary-stats">
            <div>
              <strong>{result.logs.length}</strong>
              <span>cards reviewed</span>
            </div>
            <div>
              <strong>
                {Math.round(
                  (result.logs.filter((l) => l.grade > 1).length / result.logs.length) * 100
                )}
                <small>%</small>
              </strong>
              <span>recalled successfully</span>
            </div>
            <div>
              <strong>
                {Math.max(1, Math.round(result.elapsed / 60000))}
                <small>m</small>
              </strong>
              <span>well spent</span>
            </div>
          </Reveal>
          <Reveal variant="up" delay={400}>
            <button className="primary" onClick={() => setResult(null)}>
              Back to your library
              <ArrowRight size={16} />
            </button>
          </Reveal>
          <Reveal variant="fade" delay={470}>
            <p className="muted small">
              Cards marked Again return to your due queue in 10 minutes.
            </p>
          </Reveal>
        </main>
      ) : (
        <main className="workspace">
          {view === 'library' ? (
            <>
              <section className="welcome">
                <div className="welcome-copy">
                  <Reveal variant="up" delay={40}>
                    <span className="eyebrow">
                      <span className="gold-line" /> A LITTLE WISER, EVERY DAY
                    </span>
                  </Reveal>
                  <h1>
                    <LineReveal delay={120}>Make room for</LineReveal>
                    <LineReveal delay={210}>
                      <em>what stays.</em>
                    </LineReveal>
                  </h1>
                  <p>
                    <LineReveal delay={300}>
                      Turn passing thoughts into lasting knowledge.
                    </LineReveal>
                    <LineReveal delay={370}>
                      Your next connection is a few cards away.
                    </LineReveal>
                  </p>
                  <Reveal variant="up" delay={450}>
                    <button
                      className="primary hero-cta"
                      disabled={!due.length}
                      onClick={() => study()}
                    >
                      {due.length
                        ? 'Start a focus session'
                        : store.cards.length
                          ? 'You’re all caught up'
                          : 'Add cards to begin'}
                      <ArrowRight size={16} />
                      <span>{due.length} DUE</span>
                    </button>
                  </Reveal>
                  <Reveal variant="fade" delay={540} className="scroll-cue">
                    <span>
                      <ArrowDown size={11} /> Scroll to explore your library
                    </span>
                  </Reveal>
                </div>

                <Reveal variant="scale" delay={180} className="hero-art" aria-hidden="true">
                  <div className="orbit orbit-one" />
                  <div className="orbit orbit-two" />
                  <div className="orbit-point" />
                  <div className="floating-card card-back">
                    <span>03 / UNDERSTAND</span>
                    <i />
                  </div>
                  <div className="floating-card card-mid">
                    <span>02 / CONNECT</span>
                    <i />
                  </div>
                  <div className="floating-card card-front">
                    <span>01 / REMEMBER</span>
                    <Sparkles size={32} strokeWidth={1} />
                    <h3>
                      Knowledge grows
                      <br />
                      when you return.
                    </h3>
                    <div>
                      <i />
                      <i />
                      <i />
                      <i />
                      <i />
                    </div>
                    <small>ONE THOUGHT AT A TIME</small>
                  </div>
                  <span className="art-caption">
                    BUILD SOMETHING THAT LASTS. <ArrowUpRight size={12} />
                  </span>
                </Reveal>
              </section>

              <section className="metrics">
                <Reveal variant="up" delay={0}>
                  <span>
                    <Layers size={14} /> Ready for review
                  </span>
                  <strong>
                    {String(due.length).padStart(2, '0')}
                    <small> cards</small>
                  </strong>
                  <p>
                    {store.cards.length
                      ? `${store.cards.length} total across ${store.decks.length} deck${store.decks.length === 1 ? '' : 's'}.`
                      : 'Create your first deck below to get started.'}
                  </p>
                </Reveal>
                <Reveal variant="up" delay={90}>
                  <span>
                    <Flame size={14} /> Your daily rhythm
                  </span>
                  <strong>
                    {stats.streak}
                    <small> day streak</small>
                  </strong>
                  <p>
                    {stats.today
                      ? `${stats.today} of ${prefs.dailyGoal} daily goal completed.`
                      : `Goal: ${prefs.dailyGoal} reviews per day.`}
                  </p>
                </Reveal>
                <Reveal variant="up" delay={180}>
                  <span>
                    <Target size={14} /> Knowledge retained
                  </span>
                  <strong>
                    {stats.retention === null ? '—' : stats.retention}
                    <small>{stats.retention === null ? ' no reviews yet' : '% recall rate'}</small>
                  </strong>
                  <p>
                    {stats.retention === null
                      ? 'Measured automatically after your first session.'
                      : 'Understanding that’s becoming second nature.'}
                  </p>
                </Reveal>
              </section>

              <div className="library-heading">
                <Reveal variant="up" delay={0}>
                  <span className="eyebrow">YOUR PERSONAL LEARNING SPACE</span>
                </Reveal>
                <Reveal variant="up" delay={70}>
                  <button className="text-button" onClick={() => setImporting(true)}>
                    <Download size={14} /> Import & export <ArrowUpRight size={12} />
                  </button>
                </Reveal>
              </div>

              {store.warning && (
                <Reveal variant="up" delay={40} className="warning" role="alert">
                  {store.warning}
                  <button onClick={() => setImporting(true)}>Open recovery</button>
                </Reveal>
              )}

              <DeckDashboard study={study} openImport={() => setImporting(true)} />
              <TelemetryPanel onOpenInsights={() => switchView('insights')} />
            </>
          ) : (
            <InsightsView
              study={study}
              goToLibrary={() => switchView('library')}
              openPrefs={() => setShowPrefs(true)}
            />
          )}

          <footer className="workspace-footer">
            <Reveal variant="up" delay={0}>
              <span className="row" style={{ gap: 7 }}>
                <ShieldCheck size={13} /> On your device. On your terms.
              </span>
            </Reveal>
            <Reveal variant="up" delay={60}>
              <span className="mono">
                {new Date(now)
                  .toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
                  .toUpperCase()}
              </span>
            </Reveal>
            <Reveal variant="up" delay={120}>
              <button className="text-button" onClick={() => setHelp(true)}>
                <Command size={13} /> Keyboard shortcuts <kbd>?</kbd>
              </button>
            </Reveal>
          </footer>
        </main>
      )}

      {cloudNotice && (
        <div className="cloud-banner" role="status">
          <Check size={13} /> {cloudNotice}
        </div>
      )}

      {importing && <PortabilityDrawer close={() => setImporting(false)} />}
      {showCloud && (
        <CloudSyncModal
          close={() => setShowCloud(false)}
          openPrefs={() => setShowPrefs(true)}
        />
      )}
      {showPrefs && <PreferencesModal close={() => setShowPrefs(false)} />}
      {help && (
        <Modal title="Stay in the flow." close={() => setHelp(false)}>
          <div className="shortcut-list">
            {[
              ['Space / Enter', 'Reveal the answer'],
              ['1 · 2 · 3 · 4', 'Again · Hard · Good · Easy'],
              ['Z', 'Undo the last review'],
              ['E', 'Edit the current card'],
              ['Esc', 'Leave review or close dialog'],
              ['⌘ / Ctrl + Enter', 'Save a card in the editor'],
              ['/', 'Search your library'],
            ].map(([key, action]) => (
              <div key={key}>
                <span>{action}</span>
                <kbd>{key}</kbd>
              </div>
            ))}
          </div>
          <p className="privacy-note">Study shortcuts pause automatically while you’re typing.</p>
        </Modal>
      )}
    </div>
  );
}
