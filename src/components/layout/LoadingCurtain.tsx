import { useEffect, useState } from 'react';

interface LoadingCurtainProps {
  reducedMotion: boolean;
  onReady: () => void;
}

export function LoadingCurtain({ reducedMotion, onReady }: LoadingCurtainProps) {
  const [phase, setPhase] = useState<'loading' | 'exiting' | 'done'>(() =>
    reducedMotion ? 'done' : 'loading'
  );

  useEffect(() => {
    if (reducedMotion) {
      setPhase('done');
      onReady();
      return;
    }

    let cancelled = false;
    const minWait = new Promise<void>((resolve) => setTimeout(resolve, 360));
    const fontsReady = Promise.race([
      document.fonts?.ready ?? Promise.resolve(),
      new Promise<void>((resolve) => setTimeout(resolve, 500)),
    ]);
    const twoFrames = new Promise<void>((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
    );

    Promise.all([minWait, fontsReady, twoFrames]).then(() => {
      if (cancelled) return;
      setPhase('exiting');
      onReady();
      setTimeout(() => {
        if (!cancelled) setPhase('done');
      }, 380);
    });

    return () => {
      cancelled = true;
    };
  }, [reducedMotion, onReady]);

  if (phase === 'done') return null;

  return (
    <div
      className={`loading-curtain ${phase === 'exiting' ? 'is-exiting' : ''}`}
      role="status"
      aria-live="polite"
      aria-label="Preparing workspace"
    >
      <div className="loading-inner">
        <div className="loading-brand">
          <span className="brand-mark">r</span>
          <span>
            recall<span className="brand-dot">.</span>
          </span>
        </div>
        <div className="loading-bar" aria-hidden="true">
          <span />
        </div>
        <span className="eyebrow loading-status">PREPARING YOUR KNOWLEDGE SPACE</span>
      </div>
    </div>
  );
}
