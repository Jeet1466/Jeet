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
    `SYS_CORE_TEMP: ${config.coreTemp || '42°C'}`,
    `CENTRALIZED_DB: CLOUD FIRESTORE ONLINE`,
    `DATA_NODES: ${config.activeNodes.toLocaleString()} SYNCED`,
    `LATENCY: ${config.latencyMs}MS`,
    `UPTIME: ${config.uptime}`,
    `KERNEL: v5.2.0-KINETIC`,
    `SYSTEM_STATUS: ${config.systemStatus || 'OPTIMAL'}`
  ];

  const fullSequence = [...items, ...items, ...items, ...items];

  return (
    <div className="relative w-full bg-[#dfff00] text-[#121414] py-2 dark:py-1.5 overflow-hidden border-t border-b border-[#121414] dark:border-[#121414]/20 z-20 select-none">
      {/* Dynamic scroll-energy light sheen */}
      <div
        ref={sheenRef}
        className="absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/30 dark:via-white/45 to-transparent pointer-events-none will-change-transform"
        style={{ opacity: 0.12 }}
      />
      <div ref={scrollWrapRef} className="will-change-transform">
        <div className="animate-marquee flex items-center gap-8 font-technical text-[11px] font-extrabold tracking-widest uppercase">
          {fullSequence.map((item, idx) => (
            <React.Fragment key={idx}>
              <span>{item}</span>
              <span className="opacity-40 font-bold">//</span>
            </React.Fragment>
          ))}
        </div>
      </div>
    </div>
  );
};
