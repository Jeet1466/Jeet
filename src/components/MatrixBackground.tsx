import React, { useEffect, useRef } from 'react';
import { clamp } from '../utils/math';

interface MatrixBackgroundProps {
  className?: string;
  glowOpacity?: 'low' | 'subtle' | 'none';
}

export const MatrixBackground: React.FC<MatrixBackgroundProps> = ({
  className = '',
  glowOpacity = 'subtle'
}) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const orbARef = useRef<HTMLDivElement>(null);
  const orbBRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) return;

    let rafId = 0;

    const update = () => {
      rafId = 0;
      const root = rootRef.current;
      if (!root) return;

      const rect = root.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      if (rect.bottom < -120 || rect.top > vh + 120) return;
      const center = rect.top + rect.height * 0.5;
      const norm = clamp((vh * 0.5 - center) / Math.max(vh + rect.height * 0.5, 1), -1, 1);

      if (gridRef.current) {
        gridRef.current.style.transform = `translate3d(0, ${(norm * -44).toFixed(2)}px, 0)`;
      }

      if (orbARef.current) {
        const x = norm * 48;
        const y = norm * -60;
        const s = 1 + Math.abs(norm) * 0.14;
        orbARef.current.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${s.toFixed(3)})`;
      }

      if (orbBRef.current) {
        const x = norm * -52;
        const y = norm * 52;
        const s = 1.08 - Math.abs(norm) * 0.12;
        orbBRef.current.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${s.toFixed(3)})`;
      }
    };

    const onScroll = () => {
      if (!rafId) rafId = requestAnimationFrame(update);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    update();

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  const orbStyleA =
    glowOpacity === 'low'
      ? 'bg-[radial-gradient(circle,rgba(223,255,0,0.12)_0%,transparent_70%)] dark:bg-[radial-gradient(circle,rgba(223,255,0,0.04)_0%,transparent_70%)]'
      : 'bg-[radial-gradient(circle,rgba(223,255,0,0.18)_0%,transparent_70%)] dark:bg-[radial-gradient(circle,rgba(223,255,0,0.065)_0%,transparent_70%)]';
  const orbStyleB =
    glowOpacity === 'low'
      ? 'bg-[radial-gradient(circle,rgba(0,212,230,0.07)_0%,transparent_70%)] dark:bg-[radial-gradient(circle,rgba(0,240,255,0.035)_0%,transparent_70%)]'
      : 'bg-[radial-gradient(circle,rgba(0,212,230,0.12)_0%,transparent_70%)] dark:bg-[radial-gradient(circle,rgba(0,240,255,0.06)_0%,transparent_70%)]';

  return (
    <div
      ref={rootRef}
      className={`absolute inset-0 overflow-hidden pointer-events-none select-none z-0 ${className}`}
    >
      {/* Parallax Cyberpunk Matrix Grid */}
      <div
        ref={gridRef}
        className="absolute -inset-20 bg-grid opacity-45 dark:opacity-25 will-change-transform"
      />

      {/* Counter-drifting Ambient Glow Nebulae (zero-blur radial gradients for silky scrolling) */}
      {glowOpacity !== 'none' && (
        <>
          <div
            ref={orbARef}
            className={`absolute top-1/6 right-[10%] w-[680px] h-[680px] ${orbStyleA} rounded-full will-change-transform`}
          />
          <div
            ref={orbBRef}
            className={`absolute bottom-[10%] left-[8%] w-[760px] h-[760px] ${orbStyleB} rounded-full will-change-transform`}
          />
        </>
      )}
    </div>
  );
};
