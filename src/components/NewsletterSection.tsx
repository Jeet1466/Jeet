import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../data/store';
import { TopicInterest } from '../types';
import { Mail, Check, AlertCircle, Send, Radio } from 'lucide-react';
import { MatrixBackground } from './MatrixBackground';
import { clamp, smootherstep } from '../utils/math';

export const NewsletterSection: React.FC = () => {
  const { subscribe, subscribers } = useApp();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [topic] = useState<TopicInterest>('All Systems');
  const [feedback, setFeedback] = useState<{ status: 'idle' | 'success' | 'error'; message: string }>({
    status: 'idle',
    message: ''
  });

  const sectionRef = useRef<HTMLElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const topLineRef = useRef<HTMLDivElement>(null);
  const leftColRef = useRef<HTMLDivElement>(null);
  const rightColRef = useRef<HTMLDivElement>(null);
  const nameFieldRef = useRef<HTMLDivElement>(null);
  const emailFieldRef = useRef<HTMLDivElement>(null);
  const submitBtnRef = useRef<HTMLDivElement>(null);
  const glowRef = useRef<HTMLDivElement>(null);
  const glowCyanRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let smoothEnter = 0;
    let smoothParallax = 0;
    let lastTime = performance.now();

    const update = (now: number) => {
      rafId = 0;
      if (!sectionRef.current) return;
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      const rect = sectionRef.current.getBoundingClientRect();
      const vh = window.innerHeight || 800;

      const targetEnter = smootherstep(clamp((vh - rect.top) / (vh * 0.72), 0, 1));
      const targetParallax = clamp((vh * 0.5 - (rect.top + rect.height * 0.5)) / vh, -1, 1);

      if (prefersReducedMotion) {
        smoothEnter = 1;
        smoothParallax = 0;
      } else {
        const k = 1 - Math.exp(-9.5 * Math.max(dt, 0.008));
        smoothEnter += (targetEnter - smoothEnter) * k;
        smoothParallax += (targetParallax - smoothParallax) * k;
      }

      const enter = smoothEnter;
      const parallax = smoothParallax;

      if (prefersReducedMotion) {
        [cardRef, leftColRef, rightColRef, nameFieldRef, emailFieldRef, submitBtnRef].forEach(r => {
          if (r.current) {
            r.current.style.opacity = '1';
            r.current.style.transform = 'none';
          }
        });
        if (topLineRef.current) topLineRef.current.style.transform = 'scaleX(1)';
        return;
      }

      if (cardRef.current) {
        const isCompact = window.innerWidth < 768;
        const scale = (isCompact ? 0.98 : 0.96) + (isCompact ? 0.02 : 0.04) * enter;
        const y = (1 - enter) * (isCompact ? 16 : 26);
        cardRef.current.style.opacity = (0.45 + 0.55 * enter).toFixed(3);
        if (isCompact) {
          cardRef.current.style.transform = `translate3d(0, ${y.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
        } else {
          const rotX = (1 - enter) * 3;
          cardRef.current.style.transform = `perspective(1200px) translate3d(0, ${y.toFixed(2)}px, 0) rotateX(${rotX.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
        }
      }

      if (topLineRef.current) {
        topLineRef.current.style.transform = `scaleX(${Math.max(0.08, enter).toFixed(3)})`;
      }

      if (leftColRef.current) {
        const leftEnter = smootherstep(clamp((enter - 0.08) / 0.92, 0, 1));
        leftColRef.current.style.opacity = leftEnter.toFixed(3);
        leftColRef.current.style.transform = `translate3d(${((1 - leftEnter) * -32).toFixed(2)}px, ${((1 - leftEnter) * 16 + parallax * -10).toFixed(2)}px, 0)`;
      }

      if (rightColRef.current) {
        const rightEnter = smootherstep(clamp((enter - 0.14) / 0.86, 0, 1));
        rightColRef.current.style.opacity = rightEnter.toFixed(3);
        rightColRef.current.style.transform = `translate3d(${((1 - rightEnter) * 28).toFixed(2)}px, ${((1 - rightEnter) * 16 + parallax * 8).toFixed(2)}px, 0)`;
      }

      const stepField = (el: HTMLDivElement | null, delay: number) => {
        if (!el) return;
        const t = smootherstep(clamp((enter - delay) / (1 - delay), 0, 1));
        el.style.opacity = t.toFixed(3);
        el.style.transform = `translate3d(0, ${((1 - t) * 18).toFixed(2)}px, 0)`;
      };

      stepField(nameFieldRef.current, 0.2);
      stepField(emailFieldRef.current, 0.3);
      stepField(submitBtnRef.current, 0.4);

      if (glowRef.current) {
        glowRef.current.style.transform = `translate3d(${(parallax * 34).toFixed(2)}px, ${(parallax * -28).toFixed(2)}px, 0) scale(${(1 + Math.abs(parallax) * 0.2).toFixed(3)})`;
      }
      if (glowCyanRef.current) {
        glowCyanRef.current.style.transform = `translate3d(${(parallax * -30).toFixed(2)}px, ${(parallax * 24).toFixed(2)}px, 0)`;
      }

      if (Math.abs(targetEnter - smoothEnter) > 0.002 || Math.abs(targetParallax - smoothParallax) > 0.002) {
        rafId = requestAnimationFrame(update);
      }
    };

    const onScroll = () => {
      if (!rafId) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(update);
      }
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    update(performance.now());

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const result = subscribe(name, email, topic);
    if (result.success) {
      setFeedback({ status: 'success', message: result.message });
      setName('');
      setEmail('');
    } else {
      setFeedback({ status: 'error', message: result.message });
    }
  };

  return (
    <section ref={sectionRef} id="section-newsletter" className="py-16 sm:py-24 px-4 sm:px-8 md:px-16 border-t border-[#C5C9AC] dark:border-[#dfff00]/20 bg-[#F9FBE5] dark:bg-[#141616] relative overflow-hidden transition-colors duration-200">
      {/* Matrix Background with Scroll Parallax */}
      <MatrixBackground glowOpacity="subtle" />

      <div className="max-w-[1200px] mx-auto relative z-10">
        <div
          ref={cardRef}
          className="glass-panel p-5 sm:p-12 md:p-16 rounded-md border border-[#C5C9AC] dark:border-white/10 bg-white/90 dark:bg-[#121414]/90 relative overflow-hidden shadow-[0_20px_50px_rgba(18,20,20,0.08)] dark:shadow-2xl transform-gpu will-change-transform"
        >
          {/* Scroll-driven top border energy trace */}
          <div
            ref={topLineRef}
            className="absolute top-0 left-0 right-0 h-[3px] dark:h-[2px] bg-gradient-to-r from-[#dfff00] via-[#00b8c9] dark:via-[#00f0ff] to-[#dfff00] origin-left will-change-transform"
            style={{ transform: 'scaleX(0.1)' }}
          />

          {/* Ambient Corner Accents with Scroll Parallax */}
          <div
            ref={glowRef}
            className="absolute -top-16 -right-16 w-72 h-72 bg-[radial-gradient(circle,rgba(223,255,0,0.22)_0%,transparent_70%)] dark:bg-[radial-gradient(circle,rgba(223,255,0,0.1)_0%,transparent_70%)] rounded-full pointer-events-none will-change-transform"
          ></div>
          <div
            ref={glowCyanRef}
            className="absolute -bottom-16 -left-16 w-72 h-72 bg-[radial-gradient(circle,rgba(0,212,230,0.14)_0%,transparent_70%)] dark:bg-[radial-gradient(circle,rgba(0,240,255,0.08)_0%,transparent_70%)] rounded-full pointer-events-none will-change-transform"
          ></div>
          <div className="absolute bottom-0 left-0 w-16 h-16 border-b-2 border-l-2 border-[#00C4D8]/45 dark:border-[#dfff00]/30 m-4 pointer-events-none"></div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center relative z-10">
            {/* Left Column: Dispatch Brief */}
            <div ref={leftColRef} className="lg:col-span-6 will-change-transform">
              <div className="font-technical text-[12px] text-[#00A8BA] dark:text-[#dfff00] tracking-widest uppercase mb-3 font-bold flex items-center gap-2">
                <Radio className="w-4 h-4 text-[#00C4D8] dark:text-[#dfff00]" />
                <span>[ Newslatter ]</span>
              </div>
              <h2 className="font-display text-[28px] sm:text-[42px] font-black text-[#121414] dark:text-white uppercase tracking-tight mb-4 leading-tight">
                Subscribe &
                <br />
                <span className="bg-[#dfff00]/80 px-1.5 inline-block dark:bg-transparent dark:px-0 text-[#121414] dark:text-[#dfff00]">follow the build</span>
              </h2>
              <p className="text-[15px] sm:text-[16px] text-[#4A5252] dark:text-[#c6c9ab] leading-relaxed mb-6">
                Join to get practical Code breakdown & sinnpets, Project updates, fresh Posts and original Articles in your inbox.
              </p>

              {/* Roster Badge */}
              <div className="inline-flex items-center gap-2 px-3 py-1 bg-[#F4F5DF] dark:bg-[#1a1c1c] border border-[#C5C9AC] dark:border-white/10 rounded-sm font-technical text-[11px] text-[#121414] dark:text-[#c6c9ab]">
                <span className="w-2 h-2 rounded-full bg-[#116A32] dark:bg-[#dfff00]"></span>
                <span>ACTIVE_NODES: {subscribers.filter(s => s.status === 'ACTIVE').length + 1420} SUBSCRIBED</span>
              </div>
            </div>

            {/* Right Column: Interactive Subscription Form */}
            <div ref={rightColRef} className="lg:col-span-6 will-change-transform">
              <form onSubmit={handleSubmit} className="space-y-4">
                {/* Name Input */}
                <div ref={nameFieldRef} className="will-change-transform">
                  <label className="font-technical text-[10px] text-[#4A5252] dark:text-white/60 uppercase tracking-widest block mb-1 font-semibold">
                    NAME (Optional)
                  </label>
                  <input
                    type="text"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="e.g. Dr. Alex Mercer"
                    className="w-full bg-[#F4F5DF] dark:bg-[#181a1a] border border-[#C5C9AC] dark:border-white/10 focus:border-[#121414] dark:focus:border-[#dfff00] focus:ring-0 text-[#121414] dark:text-white placeholder:text-[#4A5252]/60 dark:placeholder:text-white/30 font-technical text-[13px] px-3.5 py-2.5 rounded-sm outline-none transition-colors"
                  />
                </div>

                {/* Email Input */}
                <div ref={emailFieldRef} className="will-change-transform">
                  <label className="font-technical text-[10px] text-[#4A5252] dark:text-white/60 uppercase tracking-widest block mb-1 font-semibold">
                    EMAIL *
                  </label>
                  <div className="relative">
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      placeholder="operator@system.io"
                      className="w-full bg-[#F4F5DF] dark:bg-[#181a1a] border border-[#C5C9AC] dark:border-white/10 focus:border-[#121414] dark:focus:border-[#dfff00] focus:ring-0 text-[#121414] dark:text-white placeholder:text-[#4A5252]/60 dark:placeholder:text-white/30 font-technical text-[13px] pl-3.5 pr-10 py-2.5 rounded-sm outline-none transition-colors"
                    />
                    <Mail className="absolute right-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#4A5252] dark:text-white/40" />
                  </div>
                </div>

                {/* Feedback Toast */}
                {feedback.status !== 'idle' && (
                  <div
                    className={`p-3 rounded-sm font-technical text-[11px] flex items-center gap-2 border ${
                      feedback.status === 'success'
                        ? 'bg-[#116A32]/10 border-[#116A32] text-[#116A32] dark:bg-[#dfff00]/10 dark:border-[#dfff00] dark:text-[#dfff00]'
                        : 'bg-red-500/10 border-red-600 text-red-700 dark:border-red-500 dark:text-red-400'
                    }`}
                  >
                    {feedback.status === 'success' ? (
                      <Check className="w-4 h-4 shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 shrink-0" />
                    )}
                    <span>{feedback.message}</span>
                  </div>
                )}

                {/* Submit Button */}
                <div ref={submitBtnRef} className="will-change-transform">
                  <button
                    type="submit"
                    className="w-full bg-[#dfff00] text-[#121414] border border-[#121414] dark:border-transparent font-technical text-[12px] py-3.5 px-6 rounded-sm kinetic-hover uppercase tracking-widest font-black flex items-center justify-center gap-2 hover:brightness-105 active:scale-95 transition-all cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    <span>Subscribe Now</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
