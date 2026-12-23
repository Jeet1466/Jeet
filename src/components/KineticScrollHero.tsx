import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useApp } from '../data/store';
import { KineticDesktop3D } from './KineticDesktop3D';
import { ArrowRight, ArrowDown, ArrowUpLeft } from 'lucide-react';
import { calculateScrollProgress, clamp, smoothDampWithSpeedLimit, smootherstep } from '../utils/math';

// Smooth, generous scroll timeline so nothing flashes past too fast:
// 0.00 -> 0.42 : 3D camera smoothly dives into the center monitor
// 0.36 -> 0.54 : Hero screen crossfades & settles smoothly into view
// 0.54 -> 0.86 : Generous readable dwell with gentle parallax drift (pauses hidden 3D scene for 60fps!)
// 0.86 -> 1.00 : Graceful exit lift & glide into Engineering Disciplines
const DIVE_PHASE_END = 0.42;
const HERO_STOP_RATIO = 0.58;

export const KineticScrollHero: React.FC = () => {
  const { config, setIsContactOpen } = useApp();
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

  const scrollToSection = useCallback((id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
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
        {/* 2. DEDICATED EDITORIAL HERO SCREEN (NO MARQUEE BAR)      */}
        {/* ======================================================== */}
        <div
          ref={heroOverlayRef}
          id="hero"
          aria-hidden={!isInsideScreen}
          style={{ opacity: 0 }}
          className={`absolute inset-0 z-30 overflow-hidden flex flex-col transition-colors duration-500 bg-[#F9FBE5] dark:bg-[#121414] bg-[radial-gradient(circle_at_50%_18%,rgba(223,255,0,0.12)_0%,transparent_58%)] dark:bg-[radial-gradient(circle_at_50%_18%,rgba(223,255,0,0.05)_0%,transparent_60%)] will-change-[opacity] ${
            isInsideScreen ? 'pointer-events-auto' : 'pointer-events-none'
          }`}
        >
          {/* Subtle architectural hairline grid matching site canvas */}
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-grid opacity-50 dark:opacity-15 pointer-events-none"
          />

          {/* Main Responsive 2-Column Editorial Hero Layout */}
          <div className="relative z-10 flex-1 min-h-0 flex flex-col justify-between pt-18 sm:pt-24 pb-4 sm:pb-8">
            <div
              ref={heroContentRef}
              className="w-full max-w-[1400px] mx-auto my-auto px-5 sm:px-8 md:px-12 lg:px-16 will-change-transform"
            >
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-8 lg:gap-12 items-center">
                {/* Left Column: Primary Identity, Lead Copy & Working Actions */}
                <div className="lg:col-span-7 flex flex-col items-start min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] sm:text-[13px] font-technical tracking-[0.06em] uppercase text-[#4A5252] dark:text-[#c6c9ab]/75 mb-2.5 sm:mb-4">
                    <span>Surat, India</span>
                    <span aria-hidden="true">·</span>
                    <span>Integrated M.Sc. IT</span>
                    <span aria-hidden="true" className="hidden sm:inline">·</span>
                    <span className="hidden sm:inline">Software Engineering</span>
                  </div>

                  <h2 className="font-display text-[clamp(2rem,8.5vw,5.25rem)] text-[#121414] dark:text-white uppercase leading-[0.94] tracking-tight font-black mb-3 sm:mb-5 text-balance">
                    {config.ownerName || 'Jeet Patel'}
                    <br />
                    <span className="text-[#00A8BA] dark:text-[#dfff00] inline-block text-[clamp(1.35rem,5.4vw,3.8rem)] min-h-[1.15em] font-bold">
                      {currentText}
                      <span className="typewriter-cursor"></span>
                    </span>
                  </h2>

                  <p className="text-[13.5px] sm:text-[15.5px] lg:text-[17px] text-[#353C3C] dark:text-[#c6c9ab] leading-relaxed max-w-xl mb-4 sm:mb-7">
                    I design and build reliable software across full-stack web engineering, applied AI and machine learning, and cybersecurity—combining clean systems architecture with thoughtful interactive interfaces.
                  </p>

                  <div className="flex flex-wrap items-center gap-2.5 sm:gap-3.5">
                    <button
                      type="button"
                      onClick={() => scrollToSection('section-work')}
                      className="inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-sm bg-[#dfff00] text-[#121414] border border-[#121414] hover:bg-[#121414] hover:text-[#dfff00] dark:border-[#dfff00] dark:hover:bg-[#ecff66] dark:hover:text-[#121414] dark:hover:border-[#ecff66] text-[12px] sm:text-[13px] font-technical uppercase tracking-wider font-bold transition-all active:scale-95 cursor-pointer whitespace-nowrap min-h-[40px]"
                    >
                      <span>View Projects</span>
                      <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setIsContactOpen(true)}
                      className="inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 rounded-sm bg-[#F9FBE5]/90 border border-[#121414]/40 text-[#121414] hover:bg-[#121414] hover:text-[#dfff00] hover:border-[#121414] dark:bg-transparent dark:border-[#dfff00]/70 dark:text-[#dfff00] dark:hover:bg-[#dfff00] dark:hover:text-[#121414] dark:hover:border-[#dfff00] text-[12px] sm:text-[13px] font-technical uppercase tracking-wider font-semibold transition-all active:scale-95 cursor-pointer whitespace-nowrap min-h-[40px]"
                    >
                      <span>Get in Touch</span>
                    </button>

                    <button
                      type="button"
                      onClick={returnTo3D}
                      className="inline-flex items-center gap-1.5 px-1.5 py-2 text-[11.5px] sm:text-[12.5px] font-technical uppercase tracking-wider font-medium text-[#4A5252] hover:text-[#006B75] dark:text-[#c6c9ab]/80 dark:hover:text-[#dfff00] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <ArrowUpLeft className="w-3.5 h-3.5 shrink-0" />
                      <span>3D Rig</span>
                    </button>
                  </div>
                </div>

                {/* Right Column: Compact 2x2 Grid on Phone/Tablet, Stacked Hairline Column on Desktop */}
                <aside className="lg:col-span-5 lg:border-l lg:border-[#C5C9AC] dark:lg:border-white/10 lg:pl-10 min-w-0">
                  <div className="grid grid-cols-2 gap-x-4 gap-y-3 py-3 sm:py-4 border-y border-[#C5C9AC] dark:border-white/10 lg:grid-cols-1 lg:gap-0 lg:py-0 lg:divide-y lg:divide-[#C5C9AC] dark:lg:divide-white/10">
                    <div className="lg:py-4 xl:py-5 flex flex-col gap-0.5 sm:gap-1">
                      <span className="text-[10.5px] sm:text-[12px] font-technical uppercase tracking-wider text-[#4A5252] dark:text-white/50">
                        Focus areas
                      </span>
                      <span className="text-[12.5px] sm:text-[14px] lg:text-[15px] font-semibold text-[#121414] dark:text-white leading-snug">
                        Full-Stack · AI/ML · Security
                      </span>
                    </div>

                    <div className="lg:py-4 xl:py-5 flex flex-col gap-0.5 sm:gap-1">
                      <span className="text-[10.5px] sm:text-[12px] font-technical uppercase tracking-wider text-[#4A5252] dark:text-white/50">
                        Core stack
                      </span>
                      <span className="text-[12.5px] sm:text-[14px] lg:text-[15px] font-semibold text-[#121414] dark:text-white leading-snug">
                        TypeScript · React · Three.js · Python
                      </span>
                    </div>

                    <div className="lg:py-4 xl:py-5 flex flex-col gap-0.5 sm:gap-1">
                      <span className="text-[10.5px] sm:text-[12px] font-technical uppercase tracking-wider text-[#4A5252] dark:text-white/50">
                        Education
                      </span>
                      <span className="text-[12.5px] sm:text-[14px] lg:text-[15px] font-semibold text-[#121414] dark:text-white leading-snug">
                        Integrated M.Sc. IT, Surat
                      </span>
                    </div>

                    <div className="lg:py-4 xl:py-5 flex flex-col gap-0.5 sm:gap-1">
                      <span className="text-[10.5px] sm:text-[12px] font-technical uppercase tracking-wider text-[#4A5252] dark:text-white/50">
                        Collaboration
                      </span>
                      <span className="text-[12.5px] sm:text-[14px] lg:text-[15px] font-semibold text-[#00A8BA] dark:text-[#dfff00] leading-snug">
                        Open to roles &amp; projects
                      </span>
                    </div>
                  </div>
                </aside>
              </div>
            </div>

            {/* Quiet bottom hairline anchor row */}
            <div className="w-full max-w-[1400px] mx-auto px-5 sm:px-8 md:px-12 lg:px-16 pt-3 sm:pt-4 border-t border-[#C5C9AC] dark:border-white/10 flex items-center justify-between gap-4 shrink-0">
              <button
                type="button"
                onClick={() => scrollToSection('section-domains')}
                className="inline-flex items-center gap-2 text-[11px] sm:text-[12px] font-technical uppercase tracking-wider font-semibold text-[#4A5252] hover:text-[#00A8BA] dark:text-[#c6c9ab] dark:hover:text-[#dfff00] transition-colors cursor-pointer whitespace-nowrap"
              >
                <ArrowDown className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Explore engineering disciplines</span>
                <span className="sm:hidden">Engineering Disciplines</span>
              </button>
              <span className="text-[11px] sm:text-[12px] font-mono tabular-nums text-[#4A5252] dark:text-white/45 whitespace-nowrap">
                01 / Portfolio
              </span>
            </div>
          </div>

          {/* Soft bottom gradient fade smoothing transition into Engineering Disciplines */}
          <div
            ref={heroExitFadeRef}
            aria-hidden="true"
            style={{ opacity: 0 }}
            className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#F9FBE5] via-[#F9FBE5]/50 to-transparent dark:from-[#121414] dark:via-[#121414]/50 pointer-events-none will-change-[opacity]"
          />
        </div>
      </div>
    </div>
  );
};
