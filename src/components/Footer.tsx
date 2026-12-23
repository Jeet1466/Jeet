import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../data/store';
import { Github, Linkedin, Instagram, Mail } from 'lucide-react';
import { MatrixBackground } from './MatrixBackground';
import { clamp, smootherstep } from '../utils/math';

export const Footer: React.FC = () => {
  const { config } = useApp();
  const [docModal, setDocModal] = useState<string | null>(null);
  const footerRef = useRef<HTMLElement>(null);
  const topLineRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const brandRef = useRef<HTMLDivElement>(null);
  const dirRef = useRef<HTMLDivElement>(null);
  const netRef = useRef<HTMLDivElement>(null);
  const legalRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!docModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDocModal(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [docModal]);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;

    const update = () => {
      rafId = 0;
      if (!footerRef.current || !contentRef.current) return;
      if (prefersReducedMotion) {
        contentRef.current.style.opacity = '1';
        contentRef.current.style.transform = 'none';
        if (topLineRef.current) topLineRef.current.style.transform = 'scaleX(1)';
        [brandRef, dirRef, netRef, legalRef].forEach(r => {
          if (r.current) {
            r.current.style.opacity = '1';
            r.current.style.transform = 'none';
          }
        });
        return;
      }

      const rect = footerRef.current.getBoundingClientRect();
      const vh = window.innerHeight || 800;
      const enter = smootherstep(clamp((vh - rect.top) / (vh * 0.6), 0, 1));
      const isCompact = window.innerWidth < 768;
      contentRef.current.style.opacity = (0.25 + 0.75 * enter).toFixed(3);
      if (isCompact) {
        contentRef.current.style.transform = `translate3d(0, ${((1 - enter) * 18).toFixed(2)}px, 0)`;
      } else {
        const rotX = (1 - enter) * 7;
        contentRef.current.style.transform = `perspective(1200px) translate3d(0, ${((1 - enter) * 30).toFixed(2)}px, 0) rotateX(${rotX.toFixed(2)}deg)`;
      }

      if (topLineRef.current) {
        topLineRef.current.style.transform = `scaleX(${Math.max(0.08, enter).toFixed(3)})`;
      }

      const stagger = (el: HTMLDivElement | null, start: number, xOffset: number) => {
        if (!el) return;
        const t = smootherstep(clamp((enter - start) / (1 - start), 0, 1));
        el.style.opacity = t.toFixed(3);
        el.style.transform = `translate3d(${((1 - t) * xOffset).toFixed(2)}px, ${((1 - t) * 20).toFixed(2)}px, 0)`;
      };

      stagger(brandRef.current, 0.05, -20);
      stagger(dirRef.current, 0.16, 0);
      stagger(netRef.current, 0.24, 20);
      stagger(legalRef.current, 0.34, 0);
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

  const scrollTo = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <footer ref={footerRef} className="bg-[#F4F5DF] dark:bg-[#0d0f0f] border-t border-[#C5C9AC] dark:border-white/10 relative z-10 pt-12 sm:pt-16 pb-10 sm:pb-12 overflow-hidden transition-colors duration-200">
      {/* Scroll-driven top border trace */}
      <div
        ref={topLineRef}
        className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-[#dfff00] via-[#00A8BA] to-[#dfff00] origin-left z-20 will-change-transform"
        style={{ transform: 'scaleX(0.1)' }}
      />

      {/* Matrix Background with Scroll Parallax */}
      <MatrixBackground glowOpacity="subtle" />

      <div ref={contentRef} className="max-w-[1440px] mx-auto px-4 sm:px-8 md:px-16 relative z-10 transform-gpu will-change-transform">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 sm:gap-12 mb-10 sm:mb-12 border-b border-[#C5C9AC] dark:border-white/10 pb-10 sm:pb-12">
          {/* Brand Info */}
          <div ref={brandRef} className="md:col-span-2 will-change-transform">
            <div className="font-display text-[26px] text-[#121414] dark:text-[#dfff00] tracking-tighter uppercase font-bold mb-4">
              Jeet Patel <span className="text-[#4A5252] dark:text-white/40 text-[16px] font-technical tracking-normal lowercase">// jeetpatel</span>
            </div>
            <p className="text-[14px] text-[#4A5252] dark:text-[#c6c9ab] max-w-md mb-6 leading-relaxed">
              Portfolio of Jeet Patel — building high-performance interfaces and architecting scalable Full-Stack, AI/ML, and Cybersecurity systems.
            </p>
          </div>

          {/* Directory Links */}
          <div ref={dirRef} className="will-change-transform">
            <h4 className="font-technical text-[12px] text-[#121414] dark:text-white uppercase tracking-widest mb-6 font-bold">
              Directory
            </h4>
            <ul className="font-technical text-[12px] text-[#4A5252] dark:text-[#c6c9ab] space-y-3 uppercase tracking-widest">
              <li>
                <button onClick={() => scrollTo('section-domains')} className="hover:text-[#006B75] dark:hover:text-[#dfff00] transition-colors cursor-pointer">
                  What I Do
                </button>
              </li>
              <li>
                <button onClick={() => scrollTo('section-work')} className="hover:text-[#006B75] dark:hover:text-[#dfff00] transition-colors cursor-pointer">
                  Featured Projects
                </button>
              </li>
              <li>
                <button onClick={() => scrollTo('section-newsletter')} className="hover:text-[#006B75] dark:hover:text-[#dfff00] transition-colors cursor-pointer">
                  NewsLetter
                </button>
              </li>
            </ul>
          </div>

          {/* Network Links */}
          <div ref={netRef} className="will-change-transform">
            <h4 className="font-technical text-[12px] text-[#121414] dark:text-white uppercase tracking-widest mb-6 font-bold">
              Network
            </h4>
            <ul className="font-technical text-[12px] text-[#4A5252] dark:text-[#c6c9ab] space-y-3 uppercase tracking-widest">
              <li>
                <a
                  href={config.githubUrl && config.githubUrl !== 'https://github.com' ? config.githubUrl : 'https://github.com/Jeet1466'}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[#006B75] dark:hover:text-[#dfff00] transition-colors flex items-center gap-2"
                >
                  <Github className="w-3.5 h-3.5" /> GitHub
                </a>
              </li>
              <li>
                <a
                  href={config.linkedinUrl && config.linkedinUrl !== 'https://linkedin.com' ? config.linkedinUrl : 'https://linkedin.com/in/jeet1466'}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[#006B75] dark:hover:text-[#dfff00] transition-colors flex items-center gap-2"
                >
                  <Linkedin className="w-3.5 h-3.5" /> LinkedIn
                </a>
              </li>
              <li>
                <a
                  href={config.instagramUrl || 'https://instagram.com/jeet__1466'}
                  target="_blank"
                  rel="noreferrer"
                  className="hover:text-[#006B75] dark:hover:text-[#dfff00] transition-colors flex items-center gap-2"
                >
                  <Instagram className="w-3.5 h-3.5" /> Instagram
                </a>
              </li>
              <li>
                <a
                  href={`mailto:${config.email || 'pateljeet1466@gmail.com'}`}
                  aria-label="Send email to Jeet Patel"
                  className="hover:text-[#006B75] dark:hover:text-[#dfff00] transition-colors flex items-center gap-2"
                >
                  <Mail className="w-3.5 h-3.5 shrink-0" /> Mail
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Ticker & Legal Bar */}
        <div ref={legalRef} className="flex flex-col md:flex-row justify-between items-center gap-4 font-technical text-[10px] uppercase text-[#4A5252] dark:text-[#c6c9ab]/60 tracking-widest will-change-transform">
          <div>
            © 2026 ALL_RIGHTS_RESERVED.
          </div>
          <div className="flex flex-wrap justify-center gap-6">
            <button
              onClick={() => setDocModal(`Privacy Protocol:

            • Data Collection: We only collect information you explicitly provide (such as your email address when subscribing).

            • Data Usage: Your data is used exclusively to send project updates, technical write-ups, and newsletter issues.

            • Third-Party Policy: We never sell, rent, or trade your personal data with third parties.

            • Tracking & Cookies: We minimize tracking to essential operational cookies—no aggressive cross-site user profiling.
            
            • Data Control: You retain full ownership of your data. You can request deletion or unsubscribe instantly at any time via the link in every dispatch.`)}
              className="hover:text-[#006B75] dark:hover:text-[#dfff00] transition-colors cursor-pointer"
            >
              Privacy_Protocol
            </button>
            <button
              onClick={() => setDocModal(
                "[ Terms of Service Protocol ]\n\n" +
                "01. PERMISSIBLE USE → Read, execute, and adapt shared code snippets for personal or educational projects.\n\n" +
                "02. PROPRIETARY RIGHTS → Written logs and system designs are published under attribution guidelines.\n\n" +
                "03. NO WARRANTY → Systems and scripts are dispatched as-is with no guarantee of uptime or specific runtime behavior.\n\n" +
                "04. SYSTEM INTEGRITY → Automated payload injection, unauthorized endpoint scraping, or abuse is forbidden."
              )}
              className="hover:text-[#006B75] dark:hover:text-[#dfff00] transition-colors cursor-pointer"
            >
              Terms_of_Service
            </button>
            <button
                onClick={() => setDocModal(`[ Source Code Policy & Licensing ]

              01. OPEN DISTRIBUTION → All public repository code snippets, components, and scripts are provided under permissive personal/educational terms.

              02. ATTRIBUTION REQUIREMENT → Reproduction or integration into external systems requires maintaining core author header credits.

              03. NO COMMERCIAL RESALE → Packaging, bundling, or redistributing these source assets directly for commercial sale is strictly prohibited.

              04. AS-IS EXECUTION → Systems are provided without warranty. Execution, deployment, and security auditing remain the sole responsibility of the user.`)}
                className="hover:text-[#006B75] dark:hover:text-[#dfff00] transition-colors cursor-pointer"
              >
                Source_Code_Policy
              </button>
          </div>
        </div>
      </div>

      {/* Quick Protocol Dialog (Theme-Responsive) */}
      {docModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#121414]/60 dark:bg-black/80 transition-colors duration-200"
          onClick={() => setDocModal(null)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="p-6 max-w-md w-full max-h-[85vh] overflow-y-auto rounded-md border border-[#C5C9AC] bg-[#F9FBE5] text-[#121414] shadow-2xl dark:border-[#dfff00]/40 dark:bg-[#121414] dark:text-white transition-colors duration-200"
            onClick={e => e.stopPropagation()}
          >
            <h5 className="font-technical text-[12px] text-[#006B75] dark:text-[#dfff00] font-bold mb-3 uppercase tracking-widest">
              [ PROTOCOL_SPECIFICATION ]
            </h5>
            <p className="text-[13px] text-[#353C3C] dark:text-[#c6c9ab] mb-6 leading-relaxed font-mono whitespace-pre-line">
              {docModal}
            </p>
            <button
              type="button"
              onClick={() => setDocModal(null)}
              className="w-full bg-[#dfff00] text-[#121414] border border-[#121414] hover:bg-[#121414] hover:text-[#dfff00] dark:border-[#dfff00] dark:hover:bg-[#ecff66] dark:hover:text-[#121414] dark:hover:border-[#ecff66] font-technical text-[11px] font-bold uppercase tracking-widest py-2.5 rounded-sm transition-all active:scale-95 cursor-pointer"
            >
              Acknowledge
            </button>
          </div>
        </div>
      )}
    </footer>
  );
};
