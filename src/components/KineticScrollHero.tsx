import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useApp } from '../data/store';
import { KineticDesktop3D } from './KineticDesktop3D';
import { calculateScrollProgress, smoothDampWithSpeedLimit } from '../utils/math';

export const KineticScrollHero: React.FC = () => {
  const { config } = useApp();
  const heroTrackRef = useRef<HTMLDivElement>(null);

  // Progress: 0.0 (Wide 3D Desktop Stage) -> 1.0 (Zoomed into Monitor / Portfolio Screen)
  const [visualProgress, setVisualProgress] = useState(0);
  const visualProgressRef = useRef(0);
  const targetProgressRef = useRef(0);

  // Typewriter effect for architect roles
  const roles = config.titleRoles || ['MScIT Student.', 'Engineer.', 'Researcher.', 'System Architect.'];
  const [currentText, setCurrentText] = useState('');
  const [roleIndex, setRoleIndex] = useState(0);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    const fullText = roles[roleIndex % roles.length];
    const typeSpeed = isDeleting ? 40 : 85;
    let pauseTimer: ReturnType<typeof setTimeout> | undefined;

    const timer = setTimeout(() => {
      if (!isDeleting) {
        if (currentText.length < fullText.length) {
          setCurrentText(fullText.substring(0, currentText.length + 1));
        } else {
          pauseTimer = setTimeout(() => setIsDeleting(true), 2000);
        }
      } else {
        if (currentText.length > 0) {
          setCurrentText(fullText.substring(0, currentText.length - 1));
        } else {
          setIsDeleting(false);
          setRoleIndex(prev => (prev + 1) % roles.length);
        }
      }
    }, typeSpeed);

    return () => {
      clearTimeout(timer);
      if (pauseTimer) clearTimeout(pauseTimer);
    };
  }, [currentText, isDeleting, roleIndex, roles]);

  // Original smooth responsive scroll-to-3D animation loop
  useEffect(() => {
    let animId: number;
    let lastTime = performance.now();
    let lastRenderedProgress = 0;

    const loop = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const current = visualProgressRef.current;
      const target = targetProgressRef.current;
      const diff = target - current;

      if (Math.abs(diff) > 0.0015) {
        const next = smoothDampWithSpeedLimit(current, target, 8.0, 0.75, dt);
        visualProgressRef.current = next;

        const crossedThreshold =
          (current < 0.15 && next >= 0.15) ||
          (current >= 0.15 && next < 0.15) ||
          (current < 0.82 && next >= 0.82) ||
          (current >= 0.82 && next < 0.82);

        if (crossedThreshold || Math.abs(next - lastRenderedProgress) > 0.012) {
          lastRenderedProgress = next;
          setVisualProgress(next);
        }
      } else if (current !== target) {
        visualProgressRef.current = target;
        lastRenderedProgress = target;
        setVisualProgress(target);
      }

      animId = requestAnimationFrame(loop);
    };

    animId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animId);
  }, []);

  const returnTo3D = useCallback(() => {
    targetProgressRef.current = 0.0;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  // Natural Page Scroll Listener
  useEffect(() => {
    const onScroll = () => {
      const track = heroTrackRef.current;
      if (!track) return;
      const rect = track.getBoundingClientRect();
      const scrolledDistance = -rect.top;
      const trackHeight = track.offsetHeight;
      const viewportHeight = window.innerHeight;
      targetProgressRef.current = calculateScrollProgress(scrolledDistance, trackHeight, viewportHeight);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    onScroll();
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  // Touch & Keyboard handlers
  useEffect(() => {
    let touchStartY = 0;

    const onTouchStart = (e: TouchEvent) => {
      touchStartY = e.touches[0].clientY;
    };

    const onTouchEnd = (e: TouchEvent) => {
      const touchEndY = e.changedTouches[0].clientY;
      const deltaY = touchStartY - touchEndY;
      const scrollY = window.scrollY;

      if (scrollY <= 10 && deltaY > 35) {
        const track = heroTrackRef.current;
        if (track) {
          const targetY = track.offsetTop + track.offsetHeight - window.innerHeight;
          window.scrollTo({ top: targetY, behavior: 'smooth' });
        }
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const scrollY = window.scrollY;
      const current = visualProgressRef.current;

      if (scrollY <= 10) {
        if ((e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') && current < 0.95) {
          e.preventDefault();
          const track = heroTrackRef.current;
          if (track) {
            const targetY = track.offsetTop + track.offsetHeight - window.innerHeight;
            window.scrollTo({ top: targetY, behavior: 'smooth' });
          }
        } else if ((e.key === 'ArrowUp' || e.key === 'PageUp') && current > 0.05) {
          e.preventDefault();
          returnTo3D();
        }
      }
    };

    const onReset = () => {
      returnTo3D();
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('kinetic:reset-desktop', onReset);

    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('kinetic:reset-desktop', onReset);
    };
  }, [returnTo3D]);

  const isInsideScreen = visualProgress >= 0.82;

  return (
    <div ref={heroTrackRef} className="relative w-full h-[200vh] sm:h-[220vh]">
      {/* ======================================================== */}
      {/* 1. STICKY FULLSCREEN 3D KINETIC STAGE & MONITOR PORTAL */}
      {/* ======================================================== */}
      <div className="sticky top-0 w-full h-[100dvh] overflow-hidden bg-[#0a0c0c]">
        {/* Three.js Scene: 3D Coder Room Battlestation, camera zoom driven by visualProgress */}
        <KineticDesktop3D
          className="w-full h-full"
          scrollProgressRef={visualProgressRef}
          scrollProgress={visualProgress}
        />

        {/* Name + Typewriter HUD: Top-Left with padding on Mobile, Vertically Centered on Desktop */}
        <div
          className={`absolute inset-0 pointer-events-none transition-opacity duration-400 ease-out z-20 flex items-start pt-24 sm:items-center sm:pt-0 px-5 sm:px-8 md:px-12 lg:px-16 ${
            visualProgress > 0.15 ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        >
          <div className="max-w-[calc(100%-8rem)] sm:max-w-xl md:max-w-2xl">
            <h1 className="font-display text-[clamp(1.85rem,6.5vw,4.5rem)] text-white uppercase font-black leading-[0.94] tracking-tighter drop-shadow-2xl text-balance">
              {config.ownerName || 'Jeet Patel'}
              <br />
              <span className="text-[#dfff00] opacity-95 inline-block text-[clamp(1.35rem,4.8vw,3.75rem)] min-h-[1.18em]">
                {currentText}
                <span className="typewriter-cursor"></span>
              </span>
            </h1>
          </div>
        </div>

        {/* Clean Text-Only Bottom Scroll Down Cue on 3D Stage */}
        <div
          className={`absolute bottom-5 sm:bottom-8 inset-x-0 z-20 flex justify-center transition-all duration-300 ${
            visualProgress > 0.12
              ? 'opacity-0 translate-y-2 pointer-events-none'
              : 'opacity-100 translate-y-0 pointer-events-auto'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              const track = heroTrackRef.current;
              if (track) {
                const targetY = track.offsetTop + track.offsetHeight - window.innerHeight;
                window.scrollTo({ top: targetY, behavior: 'smooth' });
              }
            }}
            aria-label="Scroll down to portfolio"
            className="bg-transparent border-none px-3 py-1.5 cursor-pointer focus:outline-none font-technical text-[10px] sm:text-[11px] font-semibold text-white/75 hover:text-[#dfff00] uppercase tracking-[0.34em] transition-colors"
          >
            Scroll Down
          </button>
        </div>

        {/* ======================================================== */}
        {/* 2. THE SCREEN BECOMES THE USER'S SCREEN OVERLAY */}
        {/* ======================================================== */}
        <div
          aria-hidden={!isInsideScreen}
          className={`absolute inset-0 z-30 transition-opacity duration-300 overflow-y-auto ${
            isInsideScreen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
          }`}
          style={{
            backgroundColor: '#121414',
            backgroundImage: 'radial-gradient(circle at 50% 20%, rgba(223, 255, 0, 0.05) 0%, transparent 60%)'
          }}
        >
          {/* Monitor Screen Core: Portfolio Bio & Headline */}
          <div className="max-w-[1400px] mx-auto px-5 sm:px-8 md:px-12 lg:px-16 pt-20 sm:pt-24 pb-8 min-h-full flex flex-col justify-center">
            <div className="max-w-4xl">
              {/* Primary Name & Typewriter */}
              <h2 className="font-display text-[clamp(2.15rem,6.6vw,5rem)] text-white uppercase leading-[0.94] tracking-tighter mb-5 sm:mb-6 font-black text-balance">
                {config.ownerName || 'Jeet Patel'}
                <br />
                <span className="text-[#dfff00] opacity-95 inline-block text-[clamp(1.6rem,5vw,4rem)] min-h-[1.18em]">
                  {currentText}
                  <span className="typewriter-cursor"></span>
                </span>
              </h2>

              {/* Data Document Bio */}
              <div className="mb-6 sm:mb-8 max-w-3xl">
                <div className="font-technical text-[12px] sm:text-[13px] md:text-[14px] text-[#dfff00] font-bold mb-1.5 tracking-wider">
                  {'{ DATA:ABOUT_ME }'}
                </div>
                <div className="text-[clamp(0.875rem,1.55vw,1.0625rem)] text-[#c6c9ab] leading-relaxed border-l-2 border-[#dfff00] pl-4 sm:pl-5 py-2.5 bg-gradient-to-r from-[#333535]/30 to-transparent">
                  {
                    "I'm Jeet Patel, an Integrated M.Sc. IT student in Surat focused on technology, software engineering, and problem-solving. I build practical systems across Full-Stack Web Development, AI/ML, and Cybersecurity while continuously expanding my craft."}
                </div>
              </div>

              <div className="inline-flex items-center gap-2 text-[10px] sm:text-[11px] font-technical text-[#dfff00]/70 uppercase tracking-[0.2em]">
                <span>▼ SCROLL DOWN FOR PERFORMANCE MODULES</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
