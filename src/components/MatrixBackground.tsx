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

  const orbAlphaA = glowOpacity === 'low' ? 'bg-[#dfff00]/[0.03]' : 'bg-[#dfff00]/[0.055]';
  const orbAlphaB = glowOpacity === 'low' ? 'bg-[#00f0ff]/[0.025]' : 'bg-[#00f0ff]/[0.045]';

  return (
    <div
      ref={rootRef}
      className={`absolute inset-0 overflow-hidden pointer-events-none select-none z-0 ${className}`}
    >
      {/* Parallax Cyberpunk Matrix Grid */}
      <div
        ref={gridRef}
        className="absolute -inset-20 bg-grid opacity-25 will-change-transform"
      />

      {/* Counter-drifting Ambient Glow Nebulae */}
      {glowOpacity !== 'none' && (
        <>
          <div
            ref={orbARef}
            className={`absolute top-1/4 right-1/5 w-[460px] h-[460px] ${orbAlphaA} blur-[125px] rounded-full will-change-transform`}
          />
          <div
            ref={orbBRef}
            className={`absolute bottom-1/5 left-1/5 w-[520px] h-[520px] ${orbAlphaB} blur-[145px] rounded-full will-change-transform`}
          />
        </>
      )}
    </div>
  );
};
