import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { useApp } from '../data/store';
import { ProjectCategory } from '../types';
import { ExternalLink, Github, Layers, ArrowRight, ArrowLeft, Star } from 'lucide-react';
import { MatrixBackground } from './MatrixBackground';
import { GITHUB_LANGUAGE_COLORS } from './AdminPanel';
import { clamp, lerp, smootherstep } from '../utils/math';

export const ProjectsSection: React.FC = () => {
  const { projects } = useApp();
  const [filter, setFilter] = useState<'ALL' | ProjectCategory>('ALL');
  const [activeIndex, setActiveIndex] = useState(0);
  const [progressPct, setProgressPct] = useState(0);
  const [isDesktop, setIsDesktop] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true
  );

  const containerRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const slideRefs = useRef<(HTMLDivElement | null)[]>([]);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const tiltRefs = useRef<(HTMLDivElement | null)[]>([]);
  const sheenRefs = useRef<(HTMLDivElement | null)[]>([]);
  const cursorSpotRefs = useRef<(HTMLDivElement | null)[]>([]);
  const imageRefs = useRef<(HTMLImageElement | null)[]>([]);
  const metricsRefs = useRef<(HTMLDivElement | null)[]>([]);
  const mobileCardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const mobileImageRefs = useRef<(HTMLImageElement | null)[]>([]);
  const mobileBarRefs = useRef<(HTMLDivElement | null)[]>([]);
  const mobileSpotRefs = useRef<(HTMLDivElement | null)[]>([]);

  const targetProgressRef = useRef(0);
  const visualProgressRef = useRef(0);
  const velocityRef = useRef(0);
  const activeIndexRef = useRef(0);
  const lastPctRef = useRef(-1);

  // Track responsive breakpoint (Desktop horizontal rail vs Mobile full-height vertical stack)
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = () => setIsDesktop(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Filter only projects that are selected by admin
  const filteredProjects = useMemo(() => {
    return projects
      .filter(p => p.selected !== false)
      .filter(p => {
        if (filter === 'ALL') return true;
        return p.category === filter;
      });
  }, [projects, filter]);

  const totalCards = filteredProjects.length;

  // Trim stale ref slots and clamp activeIndex whenever filteredProjects changes
  useEffect(() => {
    slideRefs.current.length = totalCards;
    cardRefs.current.length = totalCards;
    tiltRefs.current.length = totalCards;
    sheenRefs.current.length = totalCards;
    cursorSpotRefs.current.length = totalCards;
    imageRefs.current.length = totalCards;
    metricsRefs.current.length = totalCards;
    mobileCardRefs.current.length = totalCards;
    mobileImageRefs.current.length = totalCards;
    mobileBarRefs.current.length = totalCards;
    mobileSpotRefs.current.length = totalCards;

    if (totalCards === 0) {
      activeIndexRef.current = 0;
      setActiveIndex(0);
      visualProgressRef.current = 0;
      targetProgressRef.current = 0;
      return;
    }

    if (activeIndexRef.current >= totalCards) {
      const clamped = totalCards - 1;
      activeIndexRef.current = clamped;
      setActiveIndex(clamped);
    }
  }, [filteredProjects, totalCards]);

  // Apply 60fps tight-gap horizontal coverflow + 3D Z-depth + velocity lean + multi-layer parallax (Desktop)
  const applyDesktopVisuals = useCallback(
    (p: number, velocity: number, reducedMotion: boolean) => {
      if (trackRef.current && totalCards > 0) {
        const vw = window.innerWidth || 1280;
        const firstSlide = slideRefs.current[0];
        const lastSlide = slideRefs.current[totalCards - 1];
        if (firstSlide && lastSlide) {
          const firstCenter = firstSlide.offsetLeft + firstSlide.offsetWidth * 0.5;
          const lastCenter = lastSlide.offsetLeft + lastSlide.offsetWidth * 0.5;
          const currentCenter = lerp(firstCenter, lastCenter, clamp(p, 0, 1));
          const shiftX = vw * 0.5 - currentCenter;
          trackRef.current.style.transform = `translate3d(${shiftX.toFixed(2)}px, 0, 0)`;
        }
      }

      if (progressBarRef.current) {
        progressBarRef.current.style.transform = `scaleX(${clamp(p, 0, 1).toFixed(4)})`;
      }

      const pct = Math.round(clamp(p, 0, 1) * 100);
      if (pct !== lastPctRef.current) {
        lastPctRef.current = pct;
        setProgressPct(pct);
      }

      const virtualIdx = p * Math.max(0, totalCards - 1);
      const nearest = totalCards > 0 ? Math.min(totalCards - 1, Math.round(virtualIdx)) : 0;
      if (nearest !== activeIndexRef.current) {
        activeIndexRef.current = nearest;
        setActiveIndex(nearest);
      }

      const velLean = reducedMotion ? 0 : clamp(velocity * 18, -5.5, 5.5);

      for (let i = 0; i < totalCards; i++) {
        const card = cardRefs.current[i];
        if (!card) continue;

        const offset = virtualIdx - i;
        const absDist = Math.min(1.4, Math.abs(offset));
        const focus = Math.max(0, 1 - absDist);

        if (reducedMotion) {
          card.style.transform = 'none';
          card.style.opacity = absDist < 0.6 ? '1' : '0.5';
        } else {
          // Tighter scale dropoff so neighboring cards stay close & connected
          const scale = Math.max(0.91, 1 - absDist * 0.085);
          const rotateY = clamp(-offset * 11 - velLean * 1.4, -18, 18);
          const skewX = clamp(-velLean * 0.65, -3.2, 3.2);
          const translateY = absDist * 14;
          const translateZ = -absDist * 75;
          const opacity = Math.max(0.42, 1 - absDist * 0.52);

          card.style.opacity = opacity.toFixed(3);
          card.style.transform = `perspective(1400px) translate3d(0, ${translateY.toFixed(2)}px, ${translateZ.toFixed(1)}px) rotateY(${rotateY.toFixed(2)}deg) skewX(${skewX.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
        }

        const sheen = sheenRefs.current[i];
        if (sheen && !reducedMotion) {
          const sweepX = -100 + (1 - offset) * 95;
          sheen.style.opacity = (focus * 0.35).toFixed(3);
          sheen.style.transform = `translate3d(${sweepX.toFixed(1)}%, 0, 0) skewX(-22deg)`;
        }

        const img = imageRefs.current[i];
        if (img && !reducedMotion) {
          const imgParallax = clamp(offset * 34, -38, 38);
          const imgScale = 1.15 - absDist * 0.04;
          img.style.transform = `translate3d(${imgParallax.toFixed(2)}px, 0, 0) scale(${imgScale.toFixed(3)})`;
        }

        const metrics = metricsRefs.current[i];
        if (metrics && !reducedMotion) {
          const mShift = clamp(offset * -14, -18, 18);
          metrics.style.transform = `translate3d(${mShift.toFixed(2)}px, 0, 0)`;
        }
      }
    },
    [totalCards]
  );

  // Desktop scroll listener & 60fps damped RAF loop
  useEffect(() => {
    if (!isDesktop) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const handleScroll = () => {
      const container = containerRef.current;
      if (!container) return;

      const rect = container.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const containerTop = -rect.top;
      const totalScrollable = container.offsetHeight - vh;

      if (headerRef.current) {
        const enterT = smootherstep(clamp((vh - rect.top) / (vh * 0.45), 0, 1));
        if (prefersReducedMotion) {
          headerRef.current.style.opacity = '1';
          headerRef.current.style.transform = 'none';
        } else {
          headerRef.current.style.opacity = String(0.25 + 0.75 * enterT);
          headerRef.current.style.transform = `translate3d(0, ${((1 - enterT) * 24).toFixed(2)}px, 0)`;
        }
      }

      if (totalScrollable <= 0) {
        targetProgressRef.current = 0;
        return;
      }

      targetProgressRef.current = clamp(containerTop / totalScrollable, 0, 1);
    };

    const handleResize = () => {
      handleScroll();
      applyDesktopVisuals(visualProgressRef.current, velocityRef.current, prefersReducedMotion);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', handleResize, { passive: true });
    handleScroll();

    let animId = 0;
    let isLoopActive = false;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const current = visualProgressRef.current;
      const target = targetProgressRef.current;
      const diff = target - current;

      let next = current;
      if (prefersReducedMotion) {
        next = target;
        velocityRef.current = 0;
      } else if (Math.abs(diff) > 0.00018) {
        next = current + diff * (1 - Math.exp(-8.8 * dt));
        const instVel = (next - current) / Math.max(dt, 0.008);
        velocityRef.current = velocityRef.current + (instVel - velocityRef.current) * (1 - Math.exp(-7.6 * dt));
      } else {
        next = target;
        velocityRef.current *= Math.exp(-12 * dt);
        if (Math.abs(velocityRef.current) < 0.0008) velocityRef.current = 0;
      }

      const moving = next !== current || Math.abs(velocityRef.current) > 0.001;
      if (moving) {
        visualProgressRef.current = next;
        applyDesktopVisuals(next, velocityRef.current, prefersReducedMotion);
        animId = requestAnimationFrame(loop);
      } else {
        visualProgressRef.current = target;
        velocityRef.current = 0;
        isLoopActive = false;
      }
    };

    const wakeLoop = () => {
      if (!isLoopActive) {
        isLoopActive = true;
        lastTime = performance.now();
        animId = requestAnimationFrame(loop);
      }
    };

    const onScrollWake = () => {
      handleScroll();
      wakeLoop();
    };

    const onResizeWake = () => {
      handleResize();
      wakeLoop();
    };

    window.removeEventListener('scroll', handleScroll);
    window.removeEventListener('resize', handleResize);
    window.addEventListener('scroll', onScrollWake, { passive: true });
    window.addEventListener('resize', onResizeWake, { passive: true });

    applyDesktopVisuals(visualProgressRef.current, 0, prefersReducedMotion);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('scroll', onScrollWake);
      window.removeEventListener('resize', onResizeWake);
    };
  }, [isDesktop, filteredProjects, totalCards, applyDesktopVisuals]);

  // Mobile/Tablet vertical scroll-driven 3D entrance & parallax effects (full card always visible!)
  useEffect(() => {
    if (isDesktop) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;

    const updateMobileCards = () => {
      rafId = 0;
      const vh = window.innerHeight || 800;

      if (headerRef.current) {
        if (prefersReducedMotion) {
          headerRef.current.style.opacity = '1';
          headerRef.current.style.transform = 'none';
        } else if (containerRef.current) {
          const sRect = containerRef.current.getBoundingClientRect();
          const enterT = smootherstep(clamp((vh - sRect.top) / (vh * 0.45), 0, 1));
          headerRef.current.style.opacity = String(0.3 + 0.7 * enterT);
          headerRef.current.style.transform = `translate3d(0, ${((1 - enterT) * 24).toFixed(2)}px, 0)`;
        }
      }

      let bestIdx = 0;
      let bestFocus = -1;
      const centerTarget = vh * 0.5;

      for (let idx = 0; idx < totalCards; idx++) {
        const card = mobileCardRefs.current[idx];
        if (!card) continue;
        const rect = card.getBoundingClientRect();
        const cardCenter = rect.top + rect.height * 0.5;
        const normDist = (cardCenter - centerTarget) / (vh * 0.85);
        const absDist = clamp(Math.abs(normDist), 0, 1);
        const focus = smootherstep(1 - absDist);

        if (focus > bestFocus) {
          bestFocus = focus;
          bestIdx = idx;
        }

        if (prefersReducedMotion) {
          card.style.opacity = '1';
          card.style.transform = 'none';
        } else {
          const scale = 0.93 + 0.07 * focus;
          const rotateX = clamp(normDist * 7.5, -8, 8);
          const rotateY = (idx % 2 === 0 ? 1 : -1) * clamp(normDist * 3.2, -4, 4);
          const translateY = normDist * 16;
          const translateX = idx % 2 === 0 ? (1 - focus) * -14 : (1 - focus) * 14;
          const opacity = 0.5 + 0.5 * focus;

          card.style.opacity = opacity.toFixed(3);
          card.style.transform = `perspective(1000px) translate3d(${translateX.toFixed(2)}px, ${translateY.toFixed(2)}px, 0) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
        }

        const bar = mobileBarRefs.current[idx];
        if (bar) {
          bar.style.transform = `scaleX(${Math.max(0.18, focus).toFixed(3)})`;
        }

        const spot = mobileSpotRefs.current[idx];
        if (spot && !prefersReducedMotion) {
          spot.style.opacity = (focus * 0.75).toFixed(3);
          spot.style.transform = `translate3d(${(normDist * 90).toFixed(1)}px, ${(normDist * -25).toFixed(1)}px, 0)`;
        }

        const img = mobileImageRefs.current[idx];
        if (img && !prefersReducedMotion) {
          const imgShift = clamp(normDist * -16, -18, 18);
          img.style.transform = `translate3d(0, ${imgShift.toFixed(2)}px, 0) scale(1.09)`;
        }
      }

      if (bestIdx !== activeIndexRef.current) {
        activeIndexRef.current = bestIdx;
        setActiveIndex(bestIdx);
      }
    };

    const onScroll = () => {
      if (!rafId) rafId = requestAnimationFrame(updateMobileCards);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    updateMobileCards();

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [isDesktop, totalCards]);

  // Jump to specific card smoothly
  const scrollToCard = (index: number) => {
    if (!isDesktop) {
      mobileCardRefs.current[index]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    const container = containerRef.current;
    if (!container || totalCards <= 1) return;

    const totalScrollable = container.offsetHeight - window.innerHeight;
    const targetProgress = index / (totalCards - 1);
    const targetScrollY = container.offsetTop + targetProgress * totalScrollable;

    window.scrollTo({
      top: targetScrollY,
      behavior: 'smooth'
    });
  };

  // Interactive 3D micro-tilt & cursor spotlight on desktop hover
  const handleDesktopCardPointerMove = (index: number, e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    const tiltEl = tiltRefs.current[index];
    if (!tiltEl) return;

    const rect = tiltEl.getBoundingClientRect();
    const rx = (e.clientX - rect.left) / Math.max(rect.width, 1);
    const ry = (e.clientY - rect.top) / Math.max(rect.height, 1);

    const rotY = (rx - 0.5) * 5;
    const rotX = (0.5 - ry) * 4.5;
    tiltEl.style.transform = `perspective(1100px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) translate3d(0, -3px, 0)`;

    const spot = cursorSpotRefs.current[index];
    if (spot) {
      const px = (rx - 0.5) * rect.width * 0.75;
      const py = (ry - 0.5) * rect.height * 0.75;
      spot.style.opacity = '1';
      spot.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`;
    }
  };

  const handleDesktopCardPointerLeave = (index: number) => {
    const tiltEl = tiltRefs.current[index];
    if (tiltEl) {
      tiltEl.style.transform = 'perspective(1100px) rotateX(0deg) rotateY(0deg) translate3d(0, 0, 0)';
    }
    const spot = cursorSpotRefs.current[index];
    if (spot) {
      spot.style.opacity = '0';
    }
  };

  // Shared card inner renderer so both Desktop & Mobile display complete, rich architecture details
  const renderCardContent = (
    project: (typeof filteredProjects)[number],
    index: number,
    isCentered: boolean,
    imgRefCallback: (el: HTMLImageElement | null) => void,
    metricsRefCallback?: (el: HTMLDivElement | null) => void
  ) => (
    <>
      {/* --- CARD HEADER --- */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-3 border-b border-[#C5C9AC] dark:border-white/10">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 border border-[#121414]/40 dark:border-[#dfff00]/40 rounded-sm font-technical text-[10px] text-[#121414] dark:text-[#dfff00] bg-[#dfff00]/45 dark:bg-[#1a1c1c] uppercase tracking-wider font-bold">
            <span className="w-1.5 h-1.5 rounded-full bg-[#121414] dark:bg-[#dfff00]"></span>
            {project.subtitle || project.category}
          </div>

          {project.language && (
            <div className="inline-flex items-center gap-1.5 px-2 py-0.5 border border-[#C5C9AC] dark:border-white/10 rounded-sm font-technical text-[10px] text-[#121414] dark:text-gray-300 bg-[#F4F5DF] dark:bg-[#161818]">
              <span
                className="w-2 h-2 rounded-full inline-block"
                style={{
                  backgroundColor:
                    GITHUB_LANGUAGE_COLORS[project.language] || GITHUB_LANGUAGE_COLORS.Other
                }}
              />
              <span>{project.language}</span>
            </div>
          )}

          {isCentered && (
            <div className="inline-flex items-center gap-1.5 px-2 py-0.5 border border-[#121414] dark:border-[#dfff00]/60 bg-[#dfff00] dark:bg-[#dfff00]/10 text-[#121414] dark:text-[#dfff00] font-technical text-[9px] uppercase tracking-widest rounded-xs font-bold">
              <span>● FOCUS</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-3">
          {typeof project.stars === 'number' && (
            <span className="flex items-center gap-1 font-technical text-[11px] text-amber-700 dark:text-amber-300">
              <Star className="w-3.5 h-3.5 fill-amber-500/40 text-amber-600 dark:fill-amber-400/40 dark:text-amber-400" />
              <span>{project.stars}</span>
            </span>
          )}
          <span className="font-technical text-[10px] text-[#4A5252] dark:text-white/50 font-mono hidden sm:inline-block">
            REVISION: {project.updatedAt}
          </span>
          <span className="font-technical text-[11px] text-[#121414] dark:text-[#dfff00] font-mono font-bold tabular-nums">
            #{String(index + 1).padStart(2, '0')} / {String(totalCards).padStart(2, '0')}
          </span>
        </div>
      </div>

      {/* --- CARD MAIN BODY --- */}
      <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
        {/* Left Column */}
        <div className="lg:col-span-7 space-y-2.5">
          <div>
            <h3 className="font-display text-[20px] sm:text-[26px] md:text-[30px] font-black text-[#121414] dark:text-white uppercase tracking-tight leading-tight mb-2.5">
              {project.title}
            </h3>

            {(project.detailedOverview || project.description) && (
              <div className="p-2.5 sm:p-3 rounded-sm bg-[#F4F5DF] dark:bg-[#0e1010] border border-[#C5C9AC] dark:border-white/10 mb-2.5">
                <h4 className="font-technical text-[10px] text-[#121414] dark:text-[#dfff00] uppercase tracking-widest mb-1 flex items-center gap-1.5 font-bold">
                  <Layers className="w-3 h-3" />
                  <span>Architectural Specifications</span>
                </h4>
                <p className="text-[11.5px] sm:text-[12px] text-[#4A5252] dark:text-[#c6c9ab] leading-relaxed">
                  {project.detailedOverview || project.description}
                </p>
              </div>
            )}
          </div>

          <div>
            <span className="font-technical text-[9px] text-[#4A5252] dark:text-white/50 uppercase tracking-widest block mb-1.5 font-semibold">
              TECHNICAL_PRIMITIVES:
            </span>
            <div className="flex flex-wrap gap-1.5">
              {project.tags.map((tag, tIdx) => (
                <span
                  key={tIdx}
                  className="text-[9.5px] font-technical border border-[#C5C9AC] dark:border-white/15 bg-[#F4F5DF] dark:bg-[#161818] px-2 py-0.5 text-[#121414] dark:text-[#c6c9ab] uppercase tracking-wider rounded-xs font-medium"
                >
                  {tag}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div className="lg:col-span-5 space-y-3">
          {project.imageUrl && (
            <div className="relative h-40 sm:h-44 lg:h-40 rounded-sm overflow-hidden border border-[#C5C9AC] dark:border-white/10 bg-[#121414] dark:bg-[#0e1010]">
              <img
                ref={imgRefCallback}
                src={project.imageUrl}
                alt={project.imageAlt || project.title}
                className="w-full h-full object-cover opacity-95 dark:opacity-90 hover:opacity-100 transition-opacity duration-300 will-change-transform"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#121414]/80 dark:from-[#121414] via-transparent to-transparent pointer-events-none" />
              <div className="absolute bottom-1.5 left-1.5 font-technical text-[9px] text-[#dfff00] bg-[#121414]/90 px-2 py-0.5 rounded-xs border border-[#dfff00]/40">
                TELEMETRY VERIFIED
              </div>
            </div>
          )}

          {project.metrics && (
            <div
              ref={metricsRefCallback}
              className="grid grid-cols-2 gap-2 will-change-transform"
            >
              <div className="p-2.5 bg-[#F4F5DF] dark:bg-[#0e1010] border border-[#C5C9AC] dark:border-white/10 rounded-sm">
                <span className="font-technical text-[8px] text-[#4A5252] dark:text-white/50 block uppercase">THROUGHPUT</span>
                <span className="font-technical text-[11px] sm:text-[12px] text-[#121414] dark:text-[#dfff00] font-bold tabular-nums">
                  {project.metrics.throughput || '120k req/s'}
                </span>
              </div>
              <div className="p-2.5 bg-[#F4F5DF] dark:bg-[#0e1010] border border-[#C5C9AC] dark:border-white/10 rounded-sm">
                <span className="font-technical text-[8px] text-[#4A5252] dark:text-white/50 block uppercase">LATENCY</span>
                <span className="font-technical text-[11px] sm:text-[12px] text-[#006B75] dark:text-[#00f0ff] font-bold tabular-nums">
                  {project.metrics.latency || '3.2ms p99'}
                </span>
              </div>
              <div className="p-2.5 bg-[#F4F5DF] dark:bg-[#0e1010] border border-[#C5C9AC] dark:border-white/10 rounded-sm">
                <span className="font-technical text-[8px] text-[#4A5252] dark:text-white/50 block uppercase">UPTIME</span>
                <span className="font-technical text-[11px] sm:text-[12px] text-[#116A32] dark:text-[#a0ffa0] font-bold tabular-nums">
                  {project.metrics.uptime || '99.99%'}
                </span>
              </div>
              <div className="p-2.5 bg-[#F4F5DF] dark:bg-[#0e1010] border border-[#C5C9AC] dark:border-white/10 rounded-sm">
                <span className="font-technical text-[8px] text-[#4A5252] dark:text-white/50 block uppercase">NODES</span>
                <span className="font-technical text-[11px] sm:text-[12px] text-[#121414] dark:text-[#c6c9ab] font-bold">
                  {project.metrics.nodes || 'Cluster-01'}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* --- CARD FOOTER --- */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 pt-3 mt-4 border-t border-[#C5C9AC] dark:border-white/10">
        <div className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-[#116A32] dark:bg-[#dfff00] animate-pulse"></span>
          <span className="font-technical text-[9px] text-[#4A5252] dark:text-white/60 uppercase">
            COMPLETE PROJECT SPECIFICATION
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          {project.githubUrl && (
            <a
              href={project.githubUrl}
              target="_blank"
              rel="noreferrer"
              onClick={e => e.stopPropagation()}
              className="flex-1 sm:flex-initial justify-center px-3.5 py-2 sm:py-1.5 border border-[#121414]/40 dark:border-white/20 hover:border-[#121414] hover:bg-[#121414] hover:text-[#dfff00] dark:hover:bg-transparent dark:hover:border-[#dfff00] text-[#121414] dark:text-white dark:hover:text-[#dfff00] rounded-sm font-technical text-[10px] uppercase tracking-wider flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Github className="w-3.5 h-3.5" />
              <span>Source Code</span>
            </a>
          )}
          {project.liveUrl && (
            <a
              href={project.liveUrl}
              target="_blank"
              rel="noreferrer"
              onClick={e => e.stopPropagation()}
              className="flex-1 sm:flex-initial justify-center px-4 py-2 sm:py-1.5 bg-[#dfff00] text-[#121414] border border-[#121414] dark:border-transparent hover:brightness-95 dark:hover:bg-[#dfff00]/90 rounded-sm font-technical text-[10px] uppercase tracking-widest font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Live Deployment</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      </div>
    </>
  );

  // ========================================================
  // MOBILE & TABLET VIEW (< 1024px): Tight-gap full-height vertical cards (zero clipping!)
  // ========================================================
  if (!isDesktop) {
    return (
      <section
        id="section-work"
        ref={containerRef}
        className="relative bg-[#F4F5DF] dark:bg-[#121414] py-12 sm:py-16 px-4 sm:px-8 overflow-x-clip transition-colors duration-200"
      >
        <MatrixBackground glowOpacity="subtle" />

        <div className="relative z-10 max-w-[960px] mx-auto">
          {/* Header & Filter Bar */}
          <div
            ref={headerRef}
            className="flex flex-col gap-3.5 pb-4 mb-5 border-b border-[#C5C9AC] dark:border-white/10 will-change-transform"
          >
            <div>
              <div className="flex items-center gap-2 font-technical text-[11px] text-[#121414] dark:text-[#dfff00] tracking-widest uppercase mb-1.5 font-bold">
                <span className="w-2.5 h-2.5 bg-[#dfff00] border border-[#121414] dark:border-transparent inline-block"></span>
                <span>[ SELECTED_ARCHITECTURE // SHOWCASE ]</span>
              </div>
              <h2 className="font-display text-[30px] sm:text-[38px] text-[#121414] dark:text-white uppercase font-black tracking-tight leading-none">
                Featured Projects
              </h2>
              <p className="text-[#4A5252] dark:text-[#a0a5a5] text-xs sm:text-sm mt-1.5 font-mono">
                Live GitHub repository architecture cards. Scroll down to inspect each build.
              </p>
            </div>

            {/* Responsive Wrapping Filter Tabs */}
            <div className="flex flex-wrap items-center gap-1.5 p-1.5 bg-white/80 dark:bg-[#161818] border border-[#C5C9AC] dark:border-white/10 rounded-sm">
              {(['ALL', 'Fullstack', 'AI / ML', 'Cybersecurity', 'Systems', 'Infrastructure'] as const).map(cat => (
                <button
                  key={cat}
                  onClick={() => {
                    setFilter(cat);
                    setActiveIndex(0);
                    activeIndexRef.current = 0;
                  }}
                  className={`font-technical text-[10px] sm:text-[11px] px-2.5 py-1.5 rounded-sm uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap ${
                    filter === cat
                      ? 'bg-[#dfff00] text-[#121414] border border-[#121414] dark:border-transparent font-bold'
                      : 'text-[#4A5252] hover:text-[#121414] hover:bg-[#F4F5DF] dark:text-[#c6c9ab] dark:hover:text-white dark:hover:bg-[#202222]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Full-Height Vertical Cards Stack (tight gap, 100% of every card visible) */}
          {filteredProjects.length === 0 ? (
            <div className="rounded-md border border-[#C5C9AC] dark:border-white/10 bg-white/90 dark:bg-[#151818]/90 p-8 text-center">
              <p className="font-technical text-xs text-[#4A5252] dark:text-neutral-400 uppercase tracking-wider">
                No active projects available in {filter === 'ALL' ? 'the showcase' : `${filter}`}.
              </p>
              {filter !== 'ALL' && (
                <button
                  onClick={() => setFilter('ALL')}
                  className="mt-3 px-4 py-1.5 bg-[#dfff00] text-[#121414] border border-[#121414] dark:border-transparent font-technical text-[11px] font-bold uppercase tracking-wider rounded-sm cursor-pointer"
                >
                  Show All Projects
                </button>
              )}
            </div>
          ) : (
          <div className="flex flex-col gap-4 sm:gap-5">
            {filteredProjects.map((project, index) => {
              const isCentered = activeIndex === index;
              return (
                <div
                  key={project.id}
                  ref={el => {
                    mobileCardRefs.current[index] = el;
                  }}
                  className={`w-full rounded-md border p-4 sm:p-6 flex flex-col justify-between glass-panel relative overflow-x-clip transform-gpu will-change-transform transition-colors duration-300 ${
                    isCentered
                      ? 'border-[#121414] bg-white/95 ring-2 ring-[#dfff00]/80 shadow-lg dark:border-[#dfff00] dark:bg-[#151818]/95 dark:ring-1 dark:ring-[#dfff00]/40 dark:shadow-xl'
                      : 'border-[#C5C9AC] bg-white/85 dark:border-white/10 dark:bg-[#121414]/90'
                  }`}
                >
                  {/* Dynamic Mobile Scroll Spotlight */}
                  <div
                    ref={el => {
                      mobileSpotRefs.current[index] = el;
                    }}
                    className="absolute -top-16 left-1/4 w-72 h-72 rounded-full bg-[radial-gradient(circle,rgba(223,255,0,0.20)_0%,rgba(0,212,230,0.08)_40%,transparent_70%)] dark:bg-[radial-gradient(circle,rgba(223,255,0,0.14)_0%,rgba(0,240,255,0.06)_40%,transparent_70%)] pointer-events-none will-change-transform"
                    style={{ opacity: 0 }}
                  />

                  {/* Scroll-linked Top Highlight Bar */}
                  <div
                    ref={el => {
                      mobileBarRefs.current[index] = el;
                    }}
                    className={`absolute top-0 left-0 right-0 h-[3px] dark:h-[2px] origin-left will-change-transform transition-colors duration-300 ${
                      isCentered ? 'bg-gradient-to-r from-[#dfff00] via-[#b4e600] to-[#00b8c9] dark:bg-none dark:bg-[#dfff00]' : 'bg-[#C5C9AC] dark:bg-white/25'
                    }`}
                    style={{ transform: 'scaleX(0.2)' }}
                  />

                  {renderCardContent(project, index, isCentered, el => {
                    mobileImageRefs.current[index] = el;
                  })}
                </div>
              );
            })}
          </div>
          )}
        </div>
      </section>
    );
  }

  // ========================================================
  // DESKTOP VIEW (>= 1024px): Tight-Gap Horizontal 3D Coverflow Showcase
  // ========================================================
  return (
    <section
      id="section-work"
      ref={containerRef}
      className="relative bg-[#F4F5DF] dark:bg-[#121414] select-none transition-colors duration-200"
      style={{
        height: `${Math.max(220, totalCards * 88)}vh`
      }}
    >
      {/* Sticky Fullscreen Viewport */}
      <div className="sticky top-0 w-full h-[100dvh] overflow-hidden flex flex-col justify-between py-4 sm:py-6 bg-[#F4F5DF] dark:bg-[#121414] relative transition-colors duration-200">
        <MatrixBackground glowOpacity="subtle" />

        {/* 1. TOP HEADER & FILTER BAR */}
        <div
          ref={headerRef}
          className="relative z-20 max-w-[1240px] w-full mx-auto px-6 sm:px-8 flex flex-row items-end justify-between gap-3 pt-12 sm:pt-14 pb-2 border-b border-[#C5C9AC] dark:border-white/10 will-change-transform"
        >
          <div>
            <div className="flex items-center gap-2 font-technical text-[11px] text-[#121414] dark:text-[#dfff00] tracking-widest uppercase mb-1 font-bold">
              <span className="w-2.5 h-2.5 bg-[#dfff00] border border-[#121414] dark:border-transparent inline-block"></span>
              <span>[ SELECTED_ARCHITECTURE // CENTERED_SHOWCASE ]</span>
            </div>
            <h2 className="font-display text-[32px] xl:text-[40px] text-[#121414] dark:text-white uppercase font-black tracking-tight leading-none">
              Featured Projects
            </h2>
            <p className="text-[#4A5252] dark:text-[#a0a5a5] text-xs sm:text-sm mt-1 font-mono">
              Live GitHub repository architecture cards. Scroll down to slide each project into center.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-white/85 dark:bg-[#161818] border border-[#C5C9AC] dark:border-white/10 rounded-sm">
              {(['ALL', 'Fullstack', 'AI / ML', 'Cybersecurity', 'Systems', 'Infrastructure'] as const).map(cat => (
                <button
                  key={cat}
                  onClick={() => {
                    setFilter(cat);
                    visualProgressRef.current = 0;
                    targetProgressRef.current = 0;
                    setActiveIndex(0);
                    activeIndexRef.current = 0;
                  }}
                  className={`font-technical text-[11px] px-2.5 py-1.5 rounded-sm uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap ${
                    filter === cat
                      ? 'bg-[#dfff00] text-[#121414] border border-[#121414] dark:border-transparent font-bold'
                      : 'text-[#4A5252] hover:text-[#121414] hover:bg-[#F4F5DF] dark:text-[#c6c9ab] dark:hover:text-white dark:hover:bg-[#202222]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1">
              <button
                onClick={() => scrollToCard(Math.max(0, activeIndex - 1))}
                disabled={activeIndex === 0}
                className="p-2 bg-white dark:bg-[#181a1a] border border-[#C5C9AC] dark:border-white/10 hover:border-[#121414] dark:hover:border-[#dfff00] text-[#121414] dark:text-white disabled:opacity-25 disabled:pointer-events-none rounded-sm transition-colors cursor-pointer"
                title="Previous Project"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => scrollToCard(Math.min(totalCards - 1, activeIndex + 1))}
                disabled={activeIndex >= totalCards - 1}
                className="p-2 bg-white dark:bg-[#181a1a] border border-[#C5C9AC] dark:border-white/10 hover:border-[#121414] dark:hover:border-[#dfff00] text-[#121414] dark:text-white disabled:opacity-25 disabled:pointer-events-none rounded-sm transition-colors cursor-pointer"
                title="Next Project"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* 2. HORIZONTAL SLIDING CARDS TRACK (Tight 16px-20px gap between cards!) */}
        <div className="relative z-10 w-full flex-1 flex items-center overflow-hidden my-auto py-1">
          {filteredProjects.length === 0 ? (
            <div className="max-w-lg mx-auto rounded-md border border-[#C5C9AC] dark:border-white/10 bg-white/90 dark:bg-[#151818]/90 p-8 text-center">
              <p className="font-technical text-xs text-[#4A5252] dark:text-neutral-400 uppercase tracking-wider">
                No active projects available in {filter === 'ALL' ? 'the showcase' : `${filter}`}.
              </p>
              {filter !== 'ALL' && (
                <button
                  onClick={() => setFilter('ALL')}
                  className="mt-3 px-4 py-1.5 bg-[#dfff00] text-[#121414] border border-[#121414] dark:border-transparent font-technical text-[11px] font-bold uppercase tracking-wider rounded-sm cursor-pointer"
                >
                  Show All Projects
                </button>
              )}
            </div>
          ) : (
          <div ref={trackRef} className="flex h-full items-center gap-4 xl:gap-5 will-change-transform">
            {filteredProjects.map((project, index) => {
              const isCentered = activeIndex === index;

              return (
                <div
                  key={project.id}
                  ref={el => {
                    slideRefs.current[index] = el;
                  }}
                  className="w-[min(84vw,1000px)] flex-shrink-0 flex items-center justify-center"
                >
                  <div
                    ref={el => {
                      cardRefs.current[index] = el;
                    }}
                    onClick={() => scrollToCard(index)}
                    onPointerMove={e => handleDesktopCardPointerMove(index, e)}
                    onPointerLeave={() => handleDesktopCardPointerLeave(index)}
                    className="w-full transform-gpu will-change-transform cursor-pointer"
                  >
                    <div
                      ref={el => {
                        tiltRefs.current[index] = el;
                      }}
                      className={`w-full rounded-md border p-6 md:p-7 flex flex-col justify-between glass-panel relative overflow-hidden transform-gpu will-change-transform select-text max-h-[calc(100dvh-165px)] transition-[border-color,background-color,box-shadow,transform] duration-300 ease-out ${
                        isCentered
                          ? 'border-[#121414] bg-white/95 ring-2 ring-[#dfff00]/80 shadow-[0_22px_55px_rgba(18,20,20,0.12)] dark:border-[#dfff00] dark:bg-[#151818]/95 dark:ring-1 dark:ring-[#dfff00]/45 dark:shadow-[0_22px_55px_rgba(0,0,0,0.65)]'
                          : 'border-[#C5C9AC] bg-white/85 hover:border-[#00C4D8]/65 dark:border-white/10 dark:bg-[#121414]/90 dark:hover:border-white/30'
                      }`}
                    >
                      {/* Cursor-Following Radial Highlight */}
                      <div
                        ref={el => {
                          cursorSpotRefs.current[index] = el;
                        }}
                        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] rounded-full bg-[radial-gradient(circle,rgba(223,255,0,0.16)_0%,rgba(0,212,230,0.06)_40%,transparent_70%)] dark:bg-[radial-gradient(circle,rgba(223,255,0,0.12)_0%,rgba(0,240,255,0.05)_40%,transparent_70%)] pointer-events-none transition-opacity duration-300 will-change-transform"
                        style={{ opacity: 0 }}
                      />

                      {/* Scroll-Driven Diagonal Sheen Sweep */}
                      <div
                        ref={el => {
                          sheenRefs.current[index] = el;
                        }}
                        className="absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/60 dark:via-white/10 to-transparent pointer-events-none will-change-transform"
                        style={{ opacity: 0 }}
                      />

                      <div
                        className={`absolute top-0 left-0 h-[3px] dark:h-[2px] transition-all duration-500 ${
                          isCentered ? 'w-full bg-gradient-to-r from-[#dfff00] via-[#b4e600] to-[#00b8c9] dark:bg-none dark:bg-[#dfff00]' : 'w-20 bg-[#C5C9AC] dark:bg-white/20'
                        }`}
                      />

                      {renderCardContent(
                        project,
                        index,
                        isCentered,
                        el => {
                          imageRefs.current[index] = el;
                        },
                        el => {
                          metricsRefs.current[index] = el;
                        }
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          )}
        </div>

        {/* 3. BOTTOM PROGRESS BAR & JUMP DOTS */}
        <div className="relative z-20 max-w-[1240px] w-full mx-auto px-6 sm:px-8 pt-2 border-t border-[#C5C9AC] dark:border-white/10 flex items-center justify-between gap-2.5">
          <div className="flex items-center gap-2.5">
            <span className="font-technical text-[10px] text-[#121414] dark:text-[#dfff00] font-bold">STREAM:</span>
            <div className="w-56 h-1 bg-white dark:bg-[#1e2020] rounded-full overflow-hidden border border-[#C5C9AC] dark:border-white/10 relative">
              <div
                ref={progressBarRef}
                className="w-full h-full bg-gradient-to-r from-[#b4d600] via-[#dfff00] to-[#00b4c6] dark:from-[#dfff00] dark:to-cyan-400 origin-left will-change-transform"
                style={{ transform: 'scaleX(0)' }}
              />
            </div>
            <span className="font-technical text-[10px] text-[#4A5252] dark:text-white/60 font-mono tabular-nums">
              {progressPct}%
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {filteredProjects.map((_, idx) => (
              <button
                key={idx}
                onClick={() => scrollToCard(idx)}
                className={`h-1.5 transition-all duration-300 rounded-full cursor-pointer ${
                  activeIndex === idx ? 'w-6 bg-[#121414] dark:bg-[#dfff00]' : 'w-2 bg-[#C5C9AC] hover:bg-[#121414]/60 dark:bg-white/20 dark:hover:bg-white/40'
                }`}
                title={`Jump to project #${idx + 1}`}
              />
            ))}
          </div>

          <div className="font-technical text-[10px] text-[#4A5252] dark:text-white/40">
            SCROLL TO ADVANCE HORIZONTALLY
          </div>
        </div>
      </div>
    </section>
  );
};
