import { useEffect, type RefObject } from 'react';

export function useScrollChoreography(
  containerRef: RefObject<HTMLElement | null>,
  ready: boolean,
  reducedMotion: boolean,
  routeKey: string
) {
  // 1. Scroll-linked compositor CSS variables (--scroll-p, --hero-p)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    if (reducedMotion) {
      el.style.setProperty('--scroll-p', '0');
      el.style.setProperty('--hero-p', '0');
      return;
    }

    let rafId = 0;

    const update = () => {
      rafId = 0;
      const scrollY = window.scrollY || window.pageYOffset || 0;
      const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      const scrollProgress = Math.min(1, Math.max(0, scrollY / maxScroll));
      const heroProgress = Math.min(1, Math.max(0, scrollY / 420));

      el.style.setProperty('--scroll-p', scrollProgress.toFixed(4));
      el.style.setProperty('--hero-p', heroProgress.toFixed(4));
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = requestAnimationFrame(update);
      }
    };

    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [containerRef, reducedMotion, routeKey]);

  // 2. Queued opening & scroll-triggered text reveal observer
  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;

    const getTargets = () => Array.from(root.querySelectorAll<HTMLElement>('[data-reveal]'));

    if (!ready) {
      return;
    }

    if (reducedMotion || typeof IntersectionObserver === 'undefined') {
      getTargets().forEach((node) => {
        node.setAttribute('data-reveal-state', 'visible');
      });
      return;
    }

    const revealNode = (node: HTMLElement, immediate = false) => {
      if (node.getAttribute('data-reveal-state') === 'visible') return;
      if (immediate) {
        node.style.setProperty('--reveal-delay', '0ms');
      }
      node.setAttribute('data-reveal-state', 'visible');
    };

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            revealNode(entry.target as HTMLElement);
            observer.unobserve(entry.target);
          }
        }
      },
      {
        threshold: 0.03,
        rootMargin: '0px 0px -24px 0px',
      }
    );

    const scanAndObserve = () => {
      const vh = window.innerHeight || 800;
      for (const node of getTargets()) {
        if (node.getAttribute('data-reveal-state') === 'visible') continue;
        const rect = node.getBoundingClientRect();
        if (rect.bottom < 0) {
          // Already scrolled above viewport
          revealNode(node, true);
        } else if (rect.top < vh * 0.96) {
          // Currently inside viewport: trigger designated opening/route queue delay
          revealNode(node);
        } else {
          observer.observe(node);
        }
      }
    };

    const rafId = requestAnimationFrame(() => {
      requestAnimationFrame(scanAndObserve);
    });

    // Observe dynamic DOM additions (e.g. searching/filtering decks or changing Insights range)
    const mutationObserver = new MutationObserver(() => {
      requestAnimationFrame(scanAndObserve);
    });
    mutationObserver.observe(root, { childList: true, subtree: true });

    // Safety sweep in case a slow device skips an intersection callback
    const safetyTimer = window.setInterval(() => {
      const vh = window.innerHeight || 800;
      for (const node of getTargets()) {
        if (node.getAttribute('data-reveal-state') === 'visible') continue;
        const rect = node.getBoundingClientRect();
        if (rect.top < vh) {
          revealNode(node);
          observer.unobserve(node);
        }
      }
    }, 900);

    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
      mutationObserver.disconnect();
      clearInterval(safetyTimer);
    };
  }, [containerRef, ready, reducedMotion, routeKey]);
}
