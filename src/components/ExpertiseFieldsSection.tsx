import React, { useEffect, useRef, useState } from 'react';
import { MatrixBackground } from './MatrixBackground';
import { clamp, smootherstep } from '../utils/math';

interface FieldItem {
  id: string;
  shortLabel: string;
  tag: string;
  name: string;
  subtitle: string;
  description: string;
}

const FIELDS: FieldItem[] = [
  {
    id: 'field-ai',
    shortLabel: 'AI / ML',
    tag: 'FIELD // INTELLIGENCE',
    name: 'Artificial Intelligence & Machine Learning',
    subtitle: 'Neural Architectures, Quantized Edge Inference & Agentic Systems',
    description:
      'Designing and deploying deep neural networks, transformer fine-tuning pipelines, and real-time computer vision models. Specializing in high-throughput tensor optimization, Retrieval-Augmented Generation (RAG), and agentic tool-use runtimes.'
  },
  {
    id: 'field-sec',
    shortLabel: 'Security',
    tag: 'FIELD // SECURITY',
    name: 'Cybersecurity & Threat Defense',
    subtitle: 'Offensive Security Auditing, Packet Forensics & Zero-Trust Architecture',
    description:
      'Executing rigorous security posture assessments, vulnerability research, and protocol reverse engineering. Enforcing defense-in-depth methodologies, zero-trust authentication boundaries, and automated vulnerability scanning across infrastructure.'
  },
  {
    id: 'field-sys',
    shortLabel: 'Systems',
    tag: 'FIELD // SYSTEMS & ARCHITECTURE',
    name: 'Software Development & Distributed Systems',
    subtitle: 'High-Throughput Microservices, Event Streaming & Scalable Platforms',
    description:
      'Engineering fault-tolerant distributed applications, low-latency microservices, and interactive modern user experiences. Architecting reactive event streams, thread-safe asynchronous runtimes, and high-performance database schemas.'
  },
  {
    id: 'field-infra',
    shortLabel: 'Cloud',
    tag: 'FIELD // INFRASTRUCTURE',
    name: 'Cloud Infrastructure & DevOps',
    subtitle: 'Container Orchestration, Infrastructure as Code & Observability',
    description:
      'Building automated GitOps delivery pipelines, cloud-native Kubernetes clusters, and end-to-end telemetry observability. Ensuring multi-region high availability, blue-green deployment rollouts, and zero-downtime scaling.'
  }
];

export const ExpertiseFieldsSection: React.FC = () => {
  const [activeFieldId, setActiveFieldId] = useState<string>(FIELDS[0].id);
  const activeFieldRef = useRef<string>(FIELDS[0].id);

  const sectionRef = useRef<HTMLElement>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const railFillRef = useRef<HTMLDivElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const tiltRefs = useRef<(HTMLDivElement | null)[]>([]);
  const topBarRefs = useRef<(HTMLDivElement | null)[]>([]);
  const spotRefs = useRef<(HTMLDivElement | null)[]>([]);
  const sheenRefs = useRef<(HTMLDivElement | null)[]>([]);
  const pointerSpotRefs = useRef<(HTMLDivElement | null)[]>([]);
  const tagRefs = useRef<(HTMLDivElement | null)[]>([]);
  const titleRefs = useRef<(HTMLHeadingElement | null)[]>([]);
  const subtitleRefs = useRef<(HTMLHeadingElement | null)[]>([]);
  const descRefs = useRef<(HTMLParagraphElement | null)[]>([]);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let targetScrollY = window.scrollY || 0;
    let smoothedScrollY = targetScrollY;
    let lastTime = performance.now();
    let smoothedVel = 0;

    const updateScrollEffects = (now: number) => {
      rafId = 0;
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      targetScrollY = window.scrollY || 0;
      const prevSmooth = smoothedScrollY;
      if (prefersReducedMotion) {
        smoothedScrollY = targetScrollY;
      } else {
        smoothedScrollY += (targetScrollY - smoothedScrollY) * (1 - Math.exp(-10.5 * Math.max(dt, 0.008)));
      }
      const scrollLag = smoothedScrollY - targetScrollY; // offset applied cleanly to rect.top
      const instVel = dt > 0 ? (smoothedScrollY - prevSmooth) / dt : 0;
      smoothedVel += (instVel - smoothedVel) * (1 - Math.exp(-11 * Math.max(dt, 0.008)));

      const vh = window.innerHeight || 800;
      const isCompact = window.innerWidth < 768;

      // 1. Section Header Scroll Reveal + Parallax
      if (sectionRef.current && headerRef.current) {
        const sRect = sectionRef.current.getBoundingClientRect();
        const sTop = sRect.top - scrollLag;
        const headerProgress = smootherstep(clamp((vh - sTop) / (vh * 0.55), 0, 1));
        if (prefersReducedMotion) {
          headerRef.current.style.opacity = '1';
          headerRef.current.style.transform = 'none';
        } else {
          headerRef.current.style.opacity = String(0.2 + 0.8 * headerProgress);
          headerRef.current.style.transform = `translate3d(0, ${((1 - headerProgress) * (isCompact ? 20 : 40)).toFixed(2)}px, 0)`;
        }

        // 2. Vertical Scroll Progress Rail Fill
        if (railFillRef.current) {
          const totalDist = Math.max(1, sRect.height - vh * 0.45);
          const scrolled = clamp((vh * 0.55 - sTop) / totalDist, 0, 1);
          railFillRef.current.style.transform = `scaleY(${scrolled.toFixed(4)})`;
        }
      }

      // 3. Dynamic 3D Perspective Scrubbing (Desktop/Tablet) or Lightweight Fade+Lift (Mobile)
      const targetCenter = vh * 0.48;
      let bestId = activeFieldRef.current;
      let bestScore = -1;

      cardRefs.current.forEach((card, idx) => {
        if (!card) return;
        const rect = card.getBoundingClientRect();
        const cardCenter = rect.top - scrollLag + rect.height * 0.5;
        const normDist = (cardCenter - targetCenter) / (vh * 0.88);
        const absDist = clamp(Math.abs(normDist), 0, 1);
        const focus = smootherstep(1 - absDist);

        if (focus > bestScore) {
          bestScore = focus;
          bestId = FIELDS[idx].id;
        }

        if (prefersReducedMotion) {
          card.style.opacity = '1';
          card.style.transform = 'none';
        } else if (isCompact) {
          const opacity = 0.72 + 0.28 * focus;
          const translateY = normDist * 10;
          card.style.opacity = opacity.toFixed(3);
          card.style.transform = `translate3d(0, ${translateY.toFixed(2)}px, 0)`;
        } else {
          const scale = 0.955 + 0.045 * focus;
          const rotateX = clamp(normDist * 4.0, -4.5, 4.5);
          const rotateY = (idx % 2 === 0 ? 1 : -1) * clamp(normDist * 1.8, -2.2, 2.2);
          const translateY = normDist * 16;
          const translateX = idx % 2 === 0 ? (1 - focus) * -12 : (1 - focus) * 12;
          const opacity = 0.65 + 0.35 * focus;

          card.style.opacity = opacity.toFixed(3);
          card.style.transform = `perspective(1200px) translate3d(${translateX.toFixed(2)}px, ${translateY.toFixed(2)}px, 0) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
        }

        const topBar = topBarRefs.current[idx];
        if (topBar) {
          topBar.style.transform = `scaleX(${Math.max(0.1, focus).toFixed(3)})`;
        }

        const spot = spotRefs.current[idx];
        if (spot && !prefersReducedMotion) {
          if (isCompact) {
            spot.style.opacity = (focus * 0.65).toFixed(3);
          } else {
            spot.style.opacity = (focus * 0.95).toFixed(3);
            spot.style.transform = `translate3d(${(normDist * 160).toFixed(1)}px, ${(normDist * -42).toFixed(1)}px, 0) scale(${(0.9 + focus * 0.25).toFixed(3)})`;
          }
        }

        const sheen = sheenRefs.current[idx];
        if (sheen && !prefersReducedMotion && !isCompact) {
          const sweepX = -110 + (1 - normDist) * 140;
          sheen.style.opacity = (focus * 0.35).toFixed(3);
          sheen.style.transform = `translate3d(${sweepX.toFixed(1)}%, 0, 0) skewX(-20deg)`;
        }

        // Staggered inner depth parallax layers (desktop/tablet only)
        if (!prefersReducedMotion && !isCompact) {
          const tagEl = tagRefs.current[idx];
          if (tagEl) {
            tagEl.style.transform = `translate3d(${((1 - focus) * -16).toFixed(2)}px, ${(normDist * -7).toFixed(2)}px, 0)`;
          }
          const titleEl = titleRefs.current[idx];
          if (titleEl) {
            titleEl.style.transform = `translate3d(${((1 - focus) * (idx % 2 === 0 ? 12 : -12)).toFixed(2)}px, ${(normDist * -10).toFixed(2)}px, 0)`;
          }
          const subEl = subtitleRefs.current[idx];
          if (subEl) {
            subEl.style.transform = `translate3d(${((1 - focus) * 14).toFixed(2)}px, ${(normDist * -5).toFixed(2)}px, 0)`;
          }
          const descEl = descRefs.current[idx];
          if (descEl) {
            descEl.style.transform = `translate3d(0, ${(normDist * 8).toFixed(2)}px, 0)`;
          }
        } else if (isCompact) {
          if (tagRefs.current[idx]) tagRefs.current[idx]!.style.transform = 'none';
          if (titleRefs.current[idx]) titleRefs.current[idx]!.style.transform = 'none';
          if (subtitleRefs.current[idx]) subtitleRefs.current[idx]!.style.transform = 'none';
          if (descRefs.current[idx]) descRefs.current[idx]!.style.transform = 'none';
        }
      });

      if (bestId !== activeFieldRef.current) {
        activeFieldRef.current = bestId;
        setActiveFieldId(bestId);
      }

      if (!prefersReducedMotion && (Math.abs(targetScrollY - smoothedScrollY) > 0.35 || Math.abs(smoothedVel) > 2)) {
        rafId = requestAnimationFrame(updateScrollEffects);
      }
    };

    const scheduleUpdate = () => {
      if (!rafId) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(updateScrollEffects);
      }
    };

    window.addEventListener('scroll', scheduleUpdate, { passive: true });
    window.addEventListener('resize', scheduleUpdate, { passive: true });
    updateScrollEffects(performance.now());

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', scheduleUpdate);
      window.removeEventListener('resize', scheduleUpdate);
    };
  }, []);

  const jumpToField = (index: number) => {
    cardRefs.current[index]?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  // Interactive 3D micro-tilt & cursor spotlight layered cleanly inside scroll wrapper
  const handleCardPointerMove = (index: number, e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse') return;
    const tiltEl = tiltRefs.current[index];
    if (!tiltEl) return;

    const rect = tiltEl.getBoundingClientRect();
    const rx = (e.clientX - rect.left) / Math.max(rect.width, 1);
    const ry = (e.clientY - rect.top) / Math.max(rect.height, 1);

    const rotY = (rx - 0.5) * 6;
    const rotX = (0.5 - ry) * 5;
    tiltEl.style.transform = `perspective(1000px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) translate3d(0, -2px, 0)`;

    const pSpot = pointerSpotRefs.current[index];
    if (pSpot) {
      const px = (rx - 0.5) * rect.width * 0.7;
      const py = (ry - 0.5) * rect.height * 0.7;
      pSpot.style.opacity = '1';
      pSpot.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0)`;
    }
  };

  const handleCardPointerLeave = (index: number) => {
    const tiltEl = tiltRefs.current[index];
    if (tiltEl) {
      tiltEl.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) translate3d(0, 0, 0)';
    }
    const pSpot = pointerSpotRefs.current[index];
    if (pSpot) {
      pSpot.style.opacity = '0';
    }
  };

  return (
    <section
      ref={sectionRef}
      id="section-domains"
      className="py-16 sm:py-32 px-4 sm:px-8 md:px-16 relative overflow-x-clip bg-[#F9FBE5] dark:bg-[#0a0c0c] border-t border-b border-[#C5C9AC] dark:border-white/5 transition-colors duration-200"
    >
      {/* Matrix Background with Scroll Parallax */}
      <MatrixBackground glowOpacity="subtle" />

      <div className="max-w-[1200px] mx-auto relative z-10">
        {/* Section Header with Scroll Reveal */}
        <div ref={headerRef} className="mb-10 sm:mb-16 will-change-transform">
          <div className="flex items-center gap-2 font-technical text-[12px] text-[#121414] dark:text-[#dfff00] tracking-widest uppercase mb-3 font-bold">
            <span className="w-2.5 h-2.5 bg-[#dfff00] border border-[#121414] dark:border-transparent inline-block"></span>
            <span>[ WHAT_I_DO // SPECIALIZED_FIELDS ]</span>
          </div>

          <h2 className="font-display text-[34px] sm:text-[48px] md:text-[60px] text-[#121414] dark:text-white uppercase font-black tracking-tight leading-[0.95]">
            Engineering Disciplines
          </h2>
        </div>

        {/* Mobile Quick-Jump Domain Selector (< md, zero numbers) */}
        <div className="flex md:hidden items-center gap-1.5 mb-6 p-1.5 bg-[#F4F5DF] dark:bg-[#141616] border border-[#C5C9AC] dark:border-white/10 rounded-sm overflow-x-auto">
          {FIELDS.map((field, idx) => {
            const isCurrent = activeFieldId === field.id;
            return (
              <button
                key={field.id}
                type="button"
                onClick={() => jumpToField(idx)}
                className={`flex-1 font-technical text-[10px] uppercase tracking-wider px-2.5 py-1.5 rounded-xs transition-all cursor-pointer whitespace-nowrap ${
                  isCurrent
                    ? 'bg-[#dfff00] text-[#121414] font-bold border border-[#121414] dark:border-transparent'
                    : 'bg-white dark:bg-[#1a1c1c] text-[#4A5252] hover:text-[#121414] dark:text-white/60 dark:hover:text-white'
                }`}
              >
                {field.shortLabel}
              </button>
            );
          })}
        </div>

        {/* Disciplines Sequence with Clean Vertical Progress Line + Dynamic 3D Cards */}
        <div className="relative flex gap-6 md:gap-10">
          {/* Continuous Vertical Scroll Progress Line (Desktop/Tablet, no diamonds or numbers) */}
          <div className="hidden md:flex flex-col items-center pt-4 pb-4 shrink-0 w-6">
            <div className="relative w-[2px] h-full bg-[#C5C9AC] dark:bg-white/10 rounded-full overflow-hidden">
              <div
                ref={railFillRef}
                className="w-full h-full bg-gradient-to-b from-[#b4d600] via-[#dfff00] to-[#00b4c6] dark:from-[#dfff00] dark:via-[#dfff00] dark:to-[#00f0ff] origin-top will-change-transform"
                style={{ transform: 'scaleY(0)' }}
              />
            </div>
          </div>

          {/* Cards Stack */}
          <div className="flex-1 flex flex-col gap-8 sm:gap-16">
            {FIELDS.map((field, index) => {
              const isActive = activeFieldId === field.id;

              return (
                <div
                  key={field.id}
                  ref={el => {
                    cardRefs.current[index] = el;
                  }}
                  data-field-id={field.id}
                  onClick={() => jumpToField(index)}
                  onPointerMove={e => handleCardPointerMove(index, e)}
                  onPointerLeave={() => handleCardPointerLeave(index)}
                  className="transform-gpu will-change-transform cursor-pointer"
                >
                  <div
                    ref={el => {
                      tiltRefs.current[index] = el;
                    }}
                    className={`relative rounded-md p-5 sm:p-10 md:p-12 glass-panel border overflow-hidden transform-gpu will-change-transform transition-[border-color,background-color,box-shadow,transform] duration-300 ease-out ${
                      isActive
                        ? 'border-[#121414] bg-white/95 ring-2 ring-[#dfff00]/80 shadow-[0_20px_50px_rgba(18,20,20,0.1)] dark:border-[#dfff00] dark:bg-[#141616]/95 dark:ring-1 dark:ring-[#dfff00]/40 dark:shadow-[0_20px_50px_rgba(0,0,0,0.55)]'
                        : 'border-[#C5C9AC] bg-white/80 hover:border-[#00C4D8]/60 dark:border-white/10 dark:bg-[#101212]/75 dark:hover:border-white/25'
                    }`}
                  >
                    {/* Dynamic Scroll-Swept Internal Energy Spotlight */}
                    <div
                      ref={el => {
                        spotRefs.current[index] = el;
                      }}
                      className="absolute -top-24 left-1/3 w-96 h-96 rounded-full bg-[radial-gradient(circle,rgba(223,255,0,0.22)_0%,rgba(0,212,230,0.08)_38%,transparent_70%)] dark:bg-[radial-gradient(circle,rgba(223,255,0,0.16)_0%,rgba(0,240,255,0.06)_38%,transparent_70%)] pointer-events-none will-change-transform"
                      style={{ opacity: 0 }}
                    />

                    {/* Cursor-Following Radial Spotlight */}
                    <div
                      ref={el => {
                        pointerSpotRefs.current[index] = el;
                      }}
                      className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[420px] h-[420px] rounded-full bg-[radial-gradient(circle,rgba(223,255,0,0.16)_0%,rgba(0,212,230,0.06)_40%,transparent_70%)] dark:bg-[radial-gradient(circle,rgba(223,255,0,0.12)_0%,rgba(0,240,255,0.05)_40%,transparent_70%)] pointer-events-none transition-opacity duration-300 will-change-transform"
                      style={{ opacity: 0 }}
                    />

                    {/* Diagonal Scroll-Driven Specular Sheen */}
                    <div
                      ref={el => {
                        sheenRefs.current[index] = el;
                      }}
                      className="absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/60 dark:via-white/10 to-transparent pointer-events-none will-change-transform"
                      style={{ opacity: 0 }}
                    />

                    {/* Continuous Scroll-Linked Top Highlight Bar */}
                    <div
                      ref={el => {
                        topBarRefs.current[index] = el;
                      }}
                      className={`absolute top-0 left-0 right-0 h-[3px] dark:h-[2px] origin-left will-change-transform transition-colors duration-300 ${
                        isActive ? 'bg-gradient-to-r from-[#dfff00] via-[#b4e600] to-[#00b8c9] dark:bg-none dark:bg-[#dfff00]' : 'bg-[#C5C9AC] dark:bg-white/25'
                      }`}
                      style={{ transform: 'scaleX(0.15)' }}
                    />

                    {/* Tag & Kinetic Focus Indicator (zero numbers) */}
                    <div
                      ref={el => {
                        tagRefs.current[index] = el;
                      }}
                      className="relative z-10 flex items-center justify-between mb-4 gap-2 flex-wrap will-change-transform"
                    >
                      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-sm border border-[#121414]/25 bg-[#dfff00]/45 dark:border-white/10 dark:bg-[#161818] font-technical text-[11px] sm:text-[12px] text-[#121414] dark:text-[#dfff00] uppercase tracking-widest font-bold">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#121414] dark:bg-[#dfff00]"></span>
                        <span>{field.tag}</span>
                      </div>

                      <div className="flex items-center gap-1" aria-hidden="true">
                        <span className={`w-1.5 h-3 transition-all duration-300 ${isActive ? 'bg-[#121414] dark:bg-[#dfff00] h-4' : 'bg-[#C5C9AC] dark:bg-white/20'}`} />
                        <span className={`w-1.5 h-2 transition-all duration-300 ${isActive ? 'bg-[#00a8b8] dark:bg-[#00f0ff] h-3' : 'bg-[#C5C9AC]/70 dark:bg-white/15'}`} />
                        <span className={`w-1.5 h-3 transition-all duration-300 ${isActive ? 'bg-[#dfff00] border border-[#121414] dark:border-none h-5' : 'bg-[#C5C9AC] dark:bg-white/20'}`} />
                      </div>
                    </div>

                    {/* Title */}
                    <h3
                      ref={el => {
                        titleRefs.current[index] = el;
                      }}
                      className="relative z-10 font-display text-[22px] sm:text-[40px] md:text-[46px] font-black text-[#121414] dark:text-white uppercase tracking-tight leading-tight mb-2 will-change-transform"
                    >
                      {field.name}
                    </h3>

                    {/* Subtitle */}
                    <h4
                      ref={el => {
                        subtitleRefs.current[index] = el;
                      }}
                      className="relative z-10 font-mono text-[14px] sm:text-[16px] text-[#00A8BA] dark:text-[#00f0ff] font-semibold mb-6 tracking-wide will-change-transform"
                    >
                      {field.subtitle}
                    </h4>

                    {/* Description */}
                    <p
                      ref={el => {
                        descRefs.current[index] = el;
                      }}
                      className="relative z-10 text-[15px] sm:text-[17px] md:text-[18px] text-[#353C3C] dark:text-[#c6c9ab] leading-relaxed max-w-4xl border-l-3 border-[#00C4D8] dark:border-l-2 dark:border-[#dfff00] pl-5 sm:pl-6 bg-gradient-to-r from-[#dfff00]/18 via-[#00d4e6]/5 to-transparent dark:from-[#dfff00]/5 dark:via-transparent dark:to-transparent py-2.5 will-change-transform"
                    >
                      {field.description}
                    </p>

                    {/* Animated Corner Accent Brackets */}
                    <div
                      className={`absolute bottom-0 right-0 w-8 h-8 border-b-2 border-r-2 dark:border-b dark:border-r transition-all duration-300 m-3 pointer-events-none ${
                        isActive ? 'border-[#00C4D8] dark:border-[#dfff00] scale-110' : 'border-[#C5C9AC] dark:border-white/10 scale-95'
                      }`}
                    ></div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};
