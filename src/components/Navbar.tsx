import React, { useState, useEffect } from 'react';
import { useApp } from '../data/store';
import { Menu, X, ArrowUpRight, Sun, Moon } from 'lucide-react';

export const Navbar: React.FC = () => {
  const { setIsContactOpen, config, theme, toggleTheme } = useApp();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isOver3D, setIsOver3D] = useState(true);

  useEffect(() => {
    const onScroll = () => {
      const threshold = window.innerHeight * 0.42;
      setIsOver3D(window.scrollY < threshold);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Close nav on ESC key & lock body scroll while overlay is open
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!isMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isMenuOpen]);

  const handleNavClick = (sectionId: string) => {
    setIsMenuOpen(false);
    const el = document.getElementById(sectionId);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  const handleReturnToStage = () => {
    setIsMenuOpen(false);
    window.dispatchEvent(new CustomEvent('kinetic:reset-desktop'));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      {/* Floating Logo and Floating Actions (Transparent Nav & Logo) */}
      <header className="fixed top-0 inset-x-0 z-40 p-3.5 sm:p-6 md:p-8 flex justify-between items-center pointer-events-none bg-transparent">
        {/* Floating Brand / Transparent Logo */}
        <div className="pointer-events-auto flex items-center">
          <button
            onClick={() => {
              window.dispatchEvent(new CustomEvent('kinetic:reset-desktop'));
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="bg-transparent border-none p-0 flex items-center gap-2.5 cursor-pointer group hover:opacity-90 transition-opacity focus:outline-none"
          >
            <span
              className={`font-display text-[clamp(1.15rem,4vw,1.875rem)] tracking-tight uppercase font-black whitespace-nowrap transition-all duration-300 ${
                isOver3D
                  ? 'text-[#121414] [text-shadow:0_1px_0_rgba(255,255,255,0.5)] dark:text-[#dfff00] dark:[text-shadow:0_1px_0_rgba(0,0,0,0.55)]'
                  : 'text-[#121414] dark:text-[#dfff00]'
              }`}
            >
              {config.ownerName || 'JEET PATEL'}
            </span>
          </button>
        </div>

        {/* Floating Action Buttons */}
        <div className="pointer-events-auto flex items-center gap-1.5 sm:gap-2.5">
          {/* Theme Toggle (Night / Morning) */}
          <button
            type="button"
            onClick={toggleTheme}
            className="border border-[#121414]/35 bg-[#F9FBE5]/95 text-[#121414] hover:bg-[#121414] hover:text-[#dfff00] hover:border-[#121414] dark:border-[#dfff00]/50 dark:bg-[#121414]/80 dark:text-[#dfff00] dark:hover:bg-[#dfff00] dark:hover:text-[#121414] dark:hover:border-[#dfff00] p-2 sm:p-2.5 rounded-sm active:scale-95 transition-all cursor-pointer shadow-xs dark:shadow-none"
            title={theme === 'dark' ? 'Switch to Light Mode (Morning)' : 'Switch to Dark Mode (Night)'}
            aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          {/* Contact button */}
          <button
            onClick={() => setIsContactOpen(true)}
            className="bg-[#dfff00] text-[#121414] border border-[#121414] hover:bg-[#121414] hover:text-[#dfff00] dark:border-[#dfff00] dark:hover:bg-[#ecff66] dark:hover:text-[#121414] dark:hover:border-[#ecff66] font-technical text-[10.5px] sm:text-[12px] py-2 sm:py-2.5 px-2.5 sm:px-5 rounded-sm uppercase tracking-wider sm:tracking-widest font-bold active:scale-95 transition-all cursor-pointer"
          >
            Contact
          </button>

          {/* Menu button */}
          <button
            onClick={() => setIsMenuOpen(true)}
            className="border border-[#121414]/40 bg-[#F9FBE5]/95 text-[#121414] hover:bg-[#121414] hover:text-[#dfff00] hover:border-[#121414] dark:bg-[#121414]/70 dark:border-[#dfff00]/65 dark:text-[#dfff00] dark:hover:bg-[#dfff00] dark:hover:text-[#121414] dark:hover:border-[#dfff00] font-technical text-[11px] sm:text-[12px] py-2 sm:py-2.5 px-2.5 sm:px-4 rounded-sm uppercase tracking-widest font-semibold flex items-center gap-2 active:scale-95 transition-all cursor-pointer shadow-xs dark:shadow-none"
            title="Open Navigation Menu"
            aria-label="Open Navigation Matrix"
          >
            <Menu className="w-4 h-4" />
            <span className="hidden sm:inline">MENU</span>
          </button>
        </div>
      </header>

      {/* ======================================================== */}
      {/* FULLSCREEN RESPONSIVE NAVIGATION OVERLAY (LIGHT + DARK) */}
      {/* ======================================================== */}
      {isMenuOpen && (
        <div
          className="fixed inset-0 z-50 h-[100dvh] w-full bg-[#F9FBE5]/[0.99] text-[#121414] dark:bg-[#121414]/[0.99] dark:text-[#e2e2e2] overflow-y-auto flex flex-col justify-between px-5 py-5 sm:px-10 sm:py-8 md:px-16 md:py-12 transition-colors duration-200"
          role="dialog"
          aria-modal="true"
          aria-label="Navigation Menu"
        >
          {/* Top Header of Nav Overlay */}
          <div className="flex justify-between items-center border-b border-[#C5C9AC] dark:border-white/10 pb-4 sm:pb-5 gap-3 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-2 h-2 rotate-45 bg-[#121414] dark:bg-[#dfff00] shrink-0" />
              <span className="font-technical text-[10px] sm:text-[12px] text-[#121414] dark:text-[#dfff00] uppercase tracking-[0.18em] font-bold truncate">
                Navigation // Portfolio
              </span>
            </div>

            <button
              type="button"
              onClick={() => setIsMenuOpen(false)}
              className="px-3 py-2 rounded-sm bg-[#F4F5DF] hover:bg-[#121414] text-[#121414] hover:text-[#dfff00] border border-[#121414]/35 hover:border-[#121414] dark:bg-[#1a1c1c] dark:hover:bg-[#dfff00] dark:text-[#e2e2e2] dark:hover:text-[#121414] dark:border-white/15 dark:hover:border-[#dfff00] transition-all flex items-center gap-1.5 sm:gap-2 font-technical text-[10px] sm:text-[11px] uppercase tracking-widest font-bold cursor-pointer shrink-0 min-h-[40px] active:scale-95"
            >
              <span className="hidden sm:inline">CLOSE [ESC]</span>
              <span className="sm:hidden">CLOSE</span>
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Center: Fluid Responsive Navigation Links */}
          <nav className="my-auto py-4 sm:py-6 md:py-8 w-full max-w-4xl">
            <ul className="space-y-1 sm:space-y-3 md:space-y-5">
              {[
                { num: '01', label: '3D Workspace', action: handleReturnToStage },
                { num: '02', label: 'What I Do', action: () => handleNavClick('section-domains') },
                { num: '03', label: 'Projects & Work', action: () => handleNavClick('section-work') },
                { num: '04', label: 'Newsletter', action: () => handleNavClick('section-newsletter') }
              ].map(item => (
                <li key={item.num}>
                  <button
                    type="button"
                    onClick={item.action}
                    className="group flex items-center justify-between w-full text-left py-2.5 sm:py-3 border-b border-[#C5C9AC] dark:border-white/10 hover:border-[#121414] dark:hover:border-[#dfff00]/60 transition-colors cursor-pointer min-h-[52px] gap-3"
                  >
                    <div className="flex items-baseline gap-3 sm:gap-6 min-w-0">
                      <span className="font-technical text-[11px] sm:text-[14px] text-[#00A8BA] dark:text-[#dfff00]/75 group-hover:text-[#121414] dark:group-hover:text-[#dfff00] font-mono shrink-0">
                        {item.num} //
                      </span>
                      <span className="font-display text-[clamp(1.45rem,5.2vw,3.75rem)] leading-tight text-[#121414] dark:text-white uppercase font-black tracking-tight group-hover:text-[#006B75] dark:group-hover:text-[#dfff00] sm:group-hover:translate-x-2.5 transition-all duration-200 truncate">
                        {item.label}
                      </span>
                    </div>
                    <ArrowUpRight className="w-5 h-5 sm:w-6 sm:h-6 text-[#121414]/35 dark:text-white/30 group-hover:text-[#006B75] dark:group-hover:text-[#dfff00] group-hover:translate-x-1 group-hover:-translate-y-1 transition-all shrink-0" />
                  </button>
                </li>
              ))}
            </ul>
          </nav>

          {/* Bottom Footer Information */}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 sm:gap-4 pt-4 sm:pt-5 border-t border-[#C5C9AC] dark:border-white/10 font-technical text-[10.5px] sm:text-[12px] text-[#4A5252] dark:text-[#c6c9ab] shrink-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span className="text-[#006B75] dark:text-[#dfff00] font-bold">PORTFOLIO:</span>
              <span className="text-[#121414] dark:text-white uppercase font-semibold">{config.ownerName || 'JEET PATEL'}</span>
              <span className="opacity-65 hidden sm:inline">// MSCIT STUDENT & DEVELOPER</span>
            </div>

            <div className="flex flex-wrap items-center gap-4 sm:gap-6">
              <button
                type="button"
                onClick={toggleTheme}
                className="text-[#121414]/80 hover:text-[#006B75] dark:text-[#c6c9ab] dark:hover:text-[#dfff00] uppercase font-bold flex items-center gap-1.5 transition-colors cursor-pointer py-1"
              >
                {theme === 'dark' ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
                <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsMenuOpen(false);
                  setIsContactOpen(true);
                }}
                className="text-[#121414] hover:text-[#006B75] dark:text-[#dfff00] dark:hover:text-[#ecff66] hover:underline uppercase font-bold cursor-pointer py-1"
              >
                Contact →
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
