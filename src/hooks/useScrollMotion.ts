import { useEffect } from 'react';

export function useScrollMotion() {
  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const supportsScroll = CSS.supports('animation-timeline', 'scroll()');
    const supportsView = CSS.supports(
      '(animation-timeline: view()) and (animation-range: entry)',
    );

    const cleanups: Array<() => void> = [];

    // 1. Scroll progress bar fallback
    if (!supportsScroll) {
      const bar = document.getElementById('scroll-progress-bar');
      const onScroll = () => {
        if (!bar) return;
        const max = Math.max(
          1,
          document.documentElement.scrollHeight - window.innerHeight,
        );
        const pct = Math.min(1, Math.max(0, window.scrollY / max));
        bar.style.transform = `scaleX(${pct})`;
      };
      window.addEventListener('scroll', onScroll, { passive: true });
      onScroll();
      cleanups.push(() => window.removeEventListener('scroll', onScroll));
    }

    // 2. Hero 3D parallax & depth stage driven smoothly by scroll
    let rafId = 0;
    const updateHeroDepth = () => {
      rafId = 0;
      const stage = document.querySelector<HTMLElement>('.hero-3d-stage');
      if (!stage) return;
      const y = window.scrollY;
      const progress = Math.min(1, Math.max(0, y / 520));
      stage.style.setProperty('--scroll-depth', progress.toFixed(4));
    };
    const onHeroScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(updateHeroDepth);
    };
    window.addEventListener('scroll', onHeroScroll, { passive: true });
    updateHeroDepth();
    cleanups.push(() => {
      window.removeEventListener('scroll', onHeroScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    });

    // 3. Fallback 3D scroll reveal observer for browsers without view() timeline
    if (!supportsView && 'IntersectionObserver' in window) {
      const observer = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting) {
              entry.target.classList.add('is-inview');
            }
          }
        },
        { threshold: 0.12, rootMargin: '0px 0px -24px 0px' },
      );
      const targets = document.querySelectorAll('.reveal-3d, .food-card, .step-card, .request-card');
      targets.forEach((el) => observer.observe(el));
      cleanups.push(() => observer.disconnect());
    }

    return () => {
      cleanups.forEach((fn) => fn());
    };
  }, []);
}

export function handleCardTiltMove(e: React.PointerEvent<HTMLElement>) {
  if (
    e.pointerType !== 'mouse' ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  ) {
    return;
  }
  const el = e.currentTarget;
  const r = el.getBoundingClientRect();
  const px = (e.clientX - r.left) / r.width - 0.5;
  const py = (e.clientY - r.top) / r.height - 0.5;
  el.style.setProperty('--tilt-x', `${(-py * 5.5).toFixed(2)}deg`);
  el.style.setProperty('--tilt-y', `${(px * 6.5).toFixed(2)}deg`);
}

export function handleCardTiltLeave(e: React.PointerEvent<HTMLElement>) {
  const el = e.currentTarget;
  el.style.setProperty('--tilt-x', '0deg');
  el.style.setProperty('--tilt-y', '0deg');
}
