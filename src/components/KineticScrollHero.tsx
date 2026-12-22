import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useApp } from '../data/store';
import { KineticDesktop3D } from './KineticDesktop3D';
import { TickerBar } from './TickerBar';
import { calculateScrollProgress, clamp, smoothDampWithSpeedLimit, smootherstep } from '../utils/math';

// Smooth, generous scroll timeline so nothing flashes past too fast:
// 0.00 -> 0.42 : 3D camera smoothly dives into the center monitor
// 0.36 -> 0.54 : Hero screen crossfades & settles smoothly into view
// 0.54 -> 0.86 : Generous readable dwell with gentle parallax drift (pauses hidden 3D scene for 60fps!)
// 0.86 -> 1.00 : Graceful exit lift & glide into Engineering Disciplines
const DIVE_PHASE_END = 0.42;
const HERO_STOP_RATIO = 0.58;

export const KineticScrollHero: React.FC = () => {
  const { config } = useApp();
  const heroTrackRef = useRef<HTMLDivElement>(null);
  const hudRef = useRef<HTMLDivElement>(null);
  const scrollCueRef = useRef<HTMLDivElement>(null);
  const heroOverlayRef = useRef<HTMLDivElement>(null);
  const heroContentRef = useRef<HTMLDivElement>(null);
  const heroExitFadeRef = useRef<HTMLDivElement>(null);

  const fullProgressRef = useRef(0);
  const targetFullProgressRef = useRef(0);
  const diveProgressRef = useRef(0);
  const heroOccludedRef = useRef(false);
  const [isInsideScreen, setIsInsideScreen] = useState(false);
  const isInsideRef = useRef(false);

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

  // Apply 60fps scroll choreography directly to DOM refs (zero React re-renders during scrolling!)
  const applyScrollVisuals = useCallback((p: number) => {
    const diveP = clamp(p / DIVE_PHASE_END, 0, 1);
    diveProgressRef.current = diveP;

    const hudOpacity = clamp(1 - diveP / 0.14, 0, 1);
    if (hudRef.current) {
      hudRef.current.style.opacity = hudOpacity.toFixed(3);
      hudRef.current.style.transform = `translate3d(0, ${(-(1 - hudOpacity) * 14).toFixed(1)}px, 0)`;
    }

    const cueOpacity = clamp(1 - diveP / 0.12, 0, 1);
    if (scrollCueRef.current) {
      scrollCueRef.current.style.opacity = cueOpacity.toFixed(3);
      scrollCueRef.current.style.transform = `translate3d(0, ${((1 - cueOpacity) * 10).toFixed(1)}px, 0)`;
      scrollCueRef.current.style.pointerEvents = cueOpacity > 0.25 ? 'auto' : 'none';
    }

    const heroEnterT = smootherstep(clamp((p - 0.36) / 0.18, 0, 1));
    const heroDriftT = clamp((p - 0.54) / 0.36, 0, 1);
    const heroExitT = smootherstep(clamp((p - 0.86) / 0.14, 0, 1));

    if (heroOverlayRef.current) {
      heroOverlayRef.current.style.opacity = heroEnterT.toFixed(3);
    }
    // Pause the underlying 3D WebGL scene completely once Hero fully covers it (massive perf boost!)
    const occludedNow = heroEnterT >= 0.995;
    if (occludedNow !== heroOccludedRef.current) {
      heroOccludedRef.current = occludedNow;
      if (!occludedNow) {
        window.dispatchEvent(new CustomEvent('kinetic:wake-3d'));
      }
    }

    if (heroContentRef.current) {
      const contentOpacity = 1 - heroExitT * 0.55;
      const contentY = (1 - heroEnterT) * 28 - heroDriftT * 42 - heroExitT * 48;
      const contentScale = 1 + (1 - heroEnterT) * 0.025 - heroExitT * 0.015;
      heroContentRef.current.style.opacity = contentOpacity.toFixed(3);
      heroContentRef.current.style.transform = `translate3d(0, ${contentY.toFixed(1)}px, 0) scale(${contentScale.toFixed(4)})`;
    }
    if (heroExitFadeRef.current) {
      heroExitFadeRef.current.style.opacity = heroExitT.toFixed(3);
    }

    const insideNow = heroEnterT > 0.65;
    if (insideNow !== isInsideRef.current) {
      isInsideRef.current = insideNow;
      setIsInsideScreen(insideNow);
    }
  }, []);

  // Wake-on-scroll animation loop (sleeps cleanly when settled for zero wasted CPU frames)
  useEffect(() => {
    let animId = 0;
    let isRunning = false;
    let lastTime = performance.now();

    const step = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const currentFull = fullProgressRef.current;
      const targetFull = targetFullProgressRef.current;
      const diff = targetFull - currentFull;

      if (Math.abs(diff) > 0.00025) {
        fullProgressRef.current = smoothDampWithSpeedLimit(currentFull, targetFull, 8.2, 2.0, dt);
        applyScrollVisuals(fullProgressRef.current);
        animId = requestAnimationFrame(step);
      } else {
        fullProgressRef.current = targetFull;
        applyScrollVisuals(targetFull);
        isRunning = false;
      }
    };

    const wakeLoop = () => {
      if (!isRunning) {
        isRunning = true;
        lastTime = performance.now();
        animId = requestAnimationFrame(step);
      }
    };

    const onScroll = () => {
      const track = heroTrackRef.current;
      if (!track) return;
      const rect = track.getBoundingClientRect();
      targetFullProgressRef.current = calculateScrollProgress(-rect.top, track.offsetHeight, window.innerHeight);
      wakeLoop();
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    onScroll();

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [applyScrollVisuals]);

  const returnTo3D = useCallback(() => {
    targetFullProgressRef.current = 0.0;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const scrollToHeroScreen = useCallback(() => {
    const track = heroTrackRef.current;
    if (!track) return;
    const travel = Math.max(0, track.offsetHeight - window.innerHeight);
    const targetY = track.offsetTop + Math.round(travel * HERO_STOP_RATIO);
    window.scrollTo({ top: targetY, behavior: 'smooth' });
  }, []);

  // Touch & Keyboard handlers (advance from 3D stage directly onto the Hero screen)
  useEffect(() => {
    let touchStartY = 0;
    let touchStartX = 0;
    let startedOnCanvas = false;

    const onTouchStart = (e: TouchEvent) => {
      startedOnCanvas = e.target instanceof HTMLCanvasElement;
      touchStartY = e.touches[0].clientY;
      touchStartX = e.touches[0].clientX;
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (startedOnCanvas) {
        startedOnCanvas = false;
        return;
      }
      const deltaY = touchStartY - e.changedTouches[0].clientY;
      const deltaX = touchStartX - e.changedTouches[0].clientX;
      if (window.scrollY <= 10 && deltaY > 75 && Math.abs(deltaY) > Math.abs(deltaX) * 1.8) {
        scrollToHeroScreen();
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (window.scrollY <= 10) {
        if ((e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') && diveProgressRef.current < 0.92) {
          e.preventDefault();
          scrollToHeroScreen();
        } else if ((e.key === 'ArrowUp' || e.key === 'PageUp') && diveProgressRef.current > 0.05) {
          e.preventDefault();
          returnTo3D();
        }
      }
    };

    window.addEventListener('touchstart', onTouchStart, { passive: true });
    window.addEventListener('touchend', onTouchEnd, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('kinetic:reset-desktop', returnTo3D);

    return () => {
      window.removeEventListener('touchstart', onTouchStart);
      window.removeEventListener('touchend', onTouchEnd);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('kinetic:reset-desktop', returnTo3D);
    };
  }, [returnTo3D, scrollToHeroScreen]);

  return (
    <div ref={heroTrackRef} className="relative w-full h-[290vh] sm:h-[320vh]">
      {/* ======================================================== */}
      {/* 1. STICKY FULLSCREEN 3D KINETIC STAGE -> HERO SCREEN */}
      {/* ======================================================== */}
      <div className="sticky top-0 w-full h-[100dvh] overflow-hidden bg-[#cfe2ed] dark:bg-[#060910] transition-colors duration-700 ease-in-out">
        {/* Memoized Three.js Scene: driven strictly via high-frequency ref & pauses when occluded by Hero */}
        <KineticDesktop3D
          className="w-full h-full"
          scrollProgressRef={diveProgressRef}
          isOccludedRef={heroOccludedRef}
        />

        {/* Name + Typewriter HUD on initial 3D stage with crisp 0-blur raised edge (zero glow) */}
        <div
          ref={hudRef}
          className="absolute inset-0 pointer-events-none z-20 flex items-start pt-24 sm:items-center sm:pt-0 px-5 sm:px-8 md:px-12 lg:px-16 will-change-[opacity,transform]"
        >
          <div className="relative max-w-[calc(100%-4.75rem)] sm:max-w-xl md:max-w-2xl">
            <h1 className="relative font-display text-[clamp(1.85rem,6.5vw,4.5rem)] text-[#fafbf7] dark:text-white uppercase font-black leading-[0.94] tracking-tighter [text-shadow:0_-0.5px_0_rgba(255,255,255,0.65),0_1px_0_rgba(15,23,42,0.58),0_2px_0_rgba(15,23,42,0.34)] dark:[text-shadow:0_-0.5px_0_rgba(255,255,255,0.18),0_1px_0_rgba(0,0,0,0.68),0_2px_0_rgba(0,0,0,0.34)] text-balance transition-colors duration-500">
              {config.ownerName || 'Jeet Patel'}
              <br />
              <span className="text-[#20e0f2] dark:text-[#dfff00] inline-block text-[clamp(1.35rem,4.8vw,3.75rem)] min-h-[1.18em] [text-shadow:0_-0.5px_0_rgba(255,255,255,0.45),0_1px_0_rgba(8,64,74,0.68),0_2px_0_rgba(8,48,58,0.36)] dark:[text-shadow:0_-0.5px_0_rgba(255,255,255,0.2),0_1px_0_rgba(89,102,0,0.68),0_2px_0_rgba(0,0,0,0.38)] transition-colors duration-500">
                {currentText}
                <span className="typewriter-cursor"></span>
              </span>
            </h1>
          </div>
        </div>

        {/* Pure Text-Only Bottom Scroll Down Cue on 3D Stage */}
        <div
          ref={scrollCueRef}
          className="absolute bottom-[max(1.25rem,env(safe-area-inset-bottom))] sm:bottom-8 inset-x-0 z-20 flex justify-center will-change-[opacity,transform]"
        >
          <button
            type="button"
            onClick={scrollToHeroScreen}
            aria-label="Scroll down to hero section"
            className="bg-transparent border-0 p-0 cursor-pointer focus:outline-none font-technical text-[10px] sm:text-[11px] font-bold text-[#121414] hover:text-[#00A8BA] dark:text-white/90 dark:hover:text-[#dfff00] [text-shadow:0_1px_0_rgba(18,20,20,0.24)] dark:[text-shadow:0_1px_0_rgba(0,0,0,0.65)] uppercase tracking-[0.34em] transition-colors"
          >
            Scroll Down
          </button>
        </div>

        {/* ======================================================== */}
        {/* 2. DEDICATED HERO SCREEN (REF-DRIVEN 60FPS TRANSITIONS) */}
        {/* ======================================================== */}
        <div
          ref={heroOverlayRef}
          id="hero"
          aria-hidden={!isInsideScreen}
          style={{ opacity: 0 }}
          className="absolute inset-0 z-30 pointer-events-none overflow-hidden flex flex-col transition-colors duration-500 bg-[#F9FBE5] dark:bg-[#121414] bg-[radial-gradient(circle_at_50%_20%,rgba(223,255,0,0.14)_0%,transparent_58%)] dark:bg-[radial-gradient(circle_at_50%_20%,rgba(223,255,0,0.05)_0%,transparent_60%)] will-change-[opacity]"
        >
          {/* Crisp subtle architectural grid in light mode */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-grid opacity-55 dark:hidden pointer-events-none"
          />

          {/* Monitor Screen Core: Bio + Integrated TickerBar move smoothly together as one Hero unit */}
          <div className="relative z-10 flex-1 min-h-0 flex flex-col justify-center">
            <div
              ref={heroContentRef}
              className="w-full flex flex-col gap-6 sm:gap-10 pt-16 sm:pt-24 will-change-transform"
            >
              <div className="w-full max-w-[1400px] mx-auto px-5 sm:px-8 md:px-12 lg:px-16">
                <div className="max-w-4xl">
                  {/* Primary Name & Typewriter */}
                  <h2 className="font-display text-[clamp(2.15rem,6.6vw,5rem)] text-[#121414] dark:text-white uppercase leading-[0.94] tracking-tighter mb-5 sm:mb-6 font-black text-balance">
                    {config.ownerName || 'Jeet Patel'}
                    <br />
                    <span className="text-[#00A8BA] dark:text-[#dfff00] inline-block text-[clamp(1.6rem,5vw,4rem)] min-h-[1.18em]">
                      {currentText}
                      <span className="typewriter-cursor"></span>
                    </span>
                  </h2>

                  {/* Data Document Bio */}
                  <div className="mb-6 sm:mb-7 max-w-3xl">
                    <div className="font-technical text-[12px] sm:text-[13px] md:text-[14px] text-[#00A8BA] dark:text-[#dfff00] font-bold mb-1.5 tracking-wider">
                      {'{ DATA:ABOUT_ME }'}
                    </div>
                    <div className="text-[clamp(0.875rem,1.55vw,1.0625rem)] text-[#2F3535] dark:text-[#c6c9ab] leading-relaxed border-l-3 border-[#00A8BA] dark:border-l-2 dark:border-[#00E5FF] pl-4 sm:pl-5 py-3 bg-gradient-to-r from-[#00A8BA]/10 via-[#EAEFF1]/45 to-transparent dark:from-[#00E5FF]/8 dark:via-[#1F252A]/35 dark:to-transparent">
                      {
                        "I'm Jeet Patel, an Integrated M.Sc. IT student in Surat focused on technology, software engineering, and problem-solving. I build practical systems across Full-Stack Web Development, AI/ML, and Cybersecurity while continuously expanding my craft."}
                    </div>
                  </div>

                  <div className="inline-flex items-center gap-2 text-[10px] sm:text-[11px] font-technical text-[#00A8BA] dark:text-[#dfff00]/70 uppercase tracking-[0.2em] font-bold">
                    <span>Scroll Down For Engineering Disciplines</span>
                  </div>
                </div>
              </div>

              {/* Integrated Hero Telemetric Marquee — moves organically with the Hero screen instead of sticking to viewport bottom */}
              <div className={`w-full shrink-0 ${isInsideScreen ? 'pointer-events-auto' : 'pointer-events-none'}`}>
                <TickerBar />
              </div>
            </div>

            {/* Soft bottom gradient fade smoothing transition into Engineering Disciplines */}
            <div
              ref={heroExitFadeRef}
              aria-hidden="true"
              style={{ opacity: 0 }}
              className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#F9FBE5] via-[#F9FBE5]/50 to-transparent dark:from-[#121414] dark:via-[#121414]/50 pointer-events-none will-change-[opacity]"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
