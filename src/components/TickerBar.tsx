import React, { useEffect, useRef } from 'react';
import { useApp } from '../data/store';
import { clamp } from '../utils/math';

export const TickerBar: React.FC = () => {
  const { config } = useApp();
  const scrollWrapRef = useRef<HTMLDivElement>(null);
  const sheenRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) return;

    let lastY = window.scrollY || 0;
    let lastTime = performance.now();
    let smoothedVel = 0;
    let phaseShift = 0;
    let rafId = 0;
    let isRunning = false;
    let active = true;

    const tick = (now: number) => {
      if (!active) return;
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const currentY = window.scrollY || 0;
      const dy = currentY - lastY;
      lastY = currentY;

      const instVel = dt > 0 ? dy / dt : 0;
      smoothedVel += (instVel - smoothedVel) * (1 - Math.exp(-10 * dt));

      // Accumulate subtle scroll-driven counter shift wrapping cleanly
      phaseShift = (phaseShift - dy * 0.22) % 480;

      if (scrollWrapRef.current) {
        const skew = clamp(-smoothedVel * 0.008, -8, 8);
        scrollWrapRef.current.style.transform = `translate3d(${phaseShift.toFixed(2)}px, 0, 0) skewX(${skew.toFixed(2)}deg)`;
      }

      if (sheenRef.current) {
        const speedEnergy = clamp(Math.abs(smoothedVel) / 1600, 0, 1);
        const sheenX = ((currentY * 0.35) % 140) - 20;
        sheenRef.current.style.opacity = (0.15 + speedEnergy * 0.55).toFixed(3);
        sheenRef.current.style.transform = `translate3d(${sheenX.toFixed(1)}%, 0, 0)`;
      }

      if (Math.abs(dy) > 0.1 || Math.abs(smoothedVel) > 2) {
        rafId = requestAnimationFrame(tick);
      } else {
        smoothedVel = 0;
        if (scrollWrapRef.current) {
          scrollWrapRef.current.style.transform = `translate3d(${phaseShift.toFixed(2)}px, 0, 0) skewX(0deg)`;
        }
        isRunning = false;
      }
    };

    const wake = () => {
      if (!isRunning && active) {
        isRunning = true;
        lastTime = performance.now();
        rafId = requestAnimationFrame(tick);
      }
    };

    window.addEventListener('scroll', wake, { passive: true });
    return () => {
      active = false;
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', wake);
    };
  }, []);

  const items = [
    `FULL-STACK ENGINEERING`,
    `AI & MACHINE LEARNING SYSTEMS`,
    `INTERACTIVE 3D WEB EXPERIENCES`,
    `CYBERSECURITY & ARCHITECTURE`,
    `INTEGRATED MSCIT — SURAT, INDIA`,
    `TYPESCRIPT · REACT · THREE.JS · PYTHON`,
    `OPEN FOR COLLABORATION & ROLES`
  ];

  const fullSequence = [...items, ...items, ...items, ...items];

  return (
    <div className="relative w-full bg-[#F2F4EC] text-[#141A1C] dark:bg-[#101417] dark:text-[#E8EFF1] py-3 overflow-hidden border-y border-[#121414]/15 dark:border-white/12 z-20 select-none transition-colors duration-500">
      {/* Subtle architectural top/bottom accent hairlines */}
      <div className="absolute top-0 inset-x-0 h-[1.5px] bg-gradient-to-r from-transparent via-[#006B75]/45 dark:via-[#00E5FF]/40 to-transparent pointer-events-none" />
      <div className="absolute bottom-0 inset-x-0 h-[1.5px] bg-gradient-to-r from-transparent via-[#006B75]/30 dark:via-[#00E5FF]/25 to-transparent pointer-events-none" />
      {/* Dynamic scroll-energy light sheen */}
      <div
        ref={sheenRef}
        className="absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-[#008C9E]/16 dark:via-[#00E5FF]/14 to-transparent pointer-events-none will-change-transform"
        style={{ opacity: 0.14 }}
      />
      <div ref={scrollWrapRef} className="will-change-transform">
        <div className="animate-marquee flex items-center gap-7 sm:gap-9 font-technical text-[11px] sm:text-[11.5px] font-semibold tracking-[0.2em] uppercase">
          {fullSequence.map((item, idx) => (
            <React.Fragment key={idx}>
              <span className="whitespace-nowrap">{item}</span>
              <span
                aria-hidden="true"
                className="w-1.5 h-1.5 rotate-45 bg-[#007C88] dark:bg-[#00E5FF] shrink-0 opacity-85"
              />
            </React.Fragment>
          ))}
        </div>
      </div>
    </div>
  );
};

