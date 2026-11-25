/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef } from 'react';
import { AppProvider, useApp } from './data/store';
import { Navbar } from './components/Navbar';
import { KineticScrollHero } from './components/KineticScrollHero';
import { TickerBar } from './components/TickerBar';
import { ProjectsSection } from './components/ProjectsSection';
import { ExpertiseFieldsSection } from './components/ExpertiseFieldsSection';
import { NewsletterSection } from './components/NewsletterSection';
import { Footer } from './components/Footer';
import { ContactModal } from './components/ContactModal';
import { KineticDesktop3D } from './components/KineticDesktop3D';
import { FloatingBot } from './components/FloatingBot';
import { AdminPanel } from './components/AdminPanel';
import { X } from 'lucide-react';
import { clamp } from './utils/math';

const ScrollProgressLine: React.FC = () => {
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let rafId = 0;

    const update = () => {
      rafId = 0;
      if (!barRef.current) return;
      const doc = document.documentElement;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      const ratio = clamp(window.scrollY / maxScroll, 0, 1);
      barRef.current.style.transform = `scaleX(${ratio.toFixed(4)})`;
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

  return (
    <div className="fixed top-0 left-0 right-0 h-[2px] z-[60] pointer-events-none bg-transparent">
      <div
        ref={barRef}
        className="w-full h-full bg-gradient-to-r from-[#dfff00] via-[#00f0ff] to-[#dfff00] origin-left will-change-transform"
        style={{ transform: 'scaleX(0)' }}
      />
    </div>
  );
};

const MainContent: React.FC = () => {
  const {
    screen,
    setScreen,
    isAdminOpen,
    setIsAdminOpen,
    is3DFullscreen,
    setIs3DFullscreen
  } = useApp();

  // URL hash (#admin or ?admin) and keyboard shortcut (Ctrl+Shift+A / Alt+A) handler
  useEffect(() => {
    const checkAdminRoute = () => {
      const hash = window.location.hash.toLowerCase();
      const params = new URLSearchParams(window.location.search);
      if (hash === '#admin' || params.get('admin') === 'true' || params.has('admin')) {
        setIsAdminOpen(true);
        setScreen('admin');
      }
    };

    checkAdminRoute();
    window.addEventListener('hashchange', checkAdminRoute);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a') || (e.altKey && e.key.toLowerCase() === 'a')) {
        e.preventDefault();
        const next = !isAdminOpen;
        setIsAdminOpen(next);
        if (next) {
          setScreen('admin');
          window.location.hash = 'admin';
        } else {
          setScreen('portfolio');
          if (window.location.hash === '#admin') {
            window.history.pushState(null, '', window.location.pathname);
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('hashchange', checkAdminRoute);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isAdminOpen, setIsAdminOpen, setScreen]);

  // If in admin mode or admin is open, render AdminPanel directly
  if (screen === 'admin' || isAdminOpen) {
    return <AdminPanel />;
  }

  return (
    <div className="min-h-screen bg-[#121414] text-[#e2e2e2] flex flex-col relative selection:bg-[#dfff00] selection:text-[#121414]">
      {/* Top Global Scroll Progress Line */}
      <ScrollProgressLine />

      {/* Interactive Global Floating Bot Companion (follows user across entire web) */}
      <FloatingBot />

      {/* Top Fixed Navigation Bar */}
      <Navbar />

      {/* Main Portfolio Stream */}
      <main className="flex-1">
        {/* Fullscreen 3D Kinetic Desktop Initial Landing with smooth zoom into screen */}
        <KineticScrollHero />

        {/* Real-time Telemetric Marquee */}
        <TickerBar />

        {/* Section 01: What I Engineer & Deploy (Fields) */}
        <ExpertiseFieldsSection />

        {/* Section 02: Projects Architecture (Horizontal Scroll Showcase) */}
        <ProjectsSection />

        {/* Section 03: Kinetic Dispatch (Newsletter Subscription) */}
        <NewsletterSection />

        {/* Comprehensive Footer */}
        <Footer />
      </main>

      {/* Global Contact Modal */}
      <ContactModal />

      {/* Fullscreen 3D Stage Modal */}
      {is3DFullscreen && (
        <div className="fixed inset-0 z-50 bg-[#0a0c0c] flex flex-col">
          {/* Top Bar for Fullscreen 3D */}
          <div className="flex justify-between items-center px-6 py-3 border-b border-white/10 bg-[#121414]/90 backdrop-blur-md z-30">
            <div className="flex items-center gap-3">
              <span className="w-2.5 h-2.5 rounded-full bg-[#dfff00]"></span>
              <span className="font-technical text-[12px] text-[#dfff00] font-bold uppercase tracking-widest">
                KINETIC_CODER_ROOM // 3D_STAGE
              </span>
            </div>
            <button
              onClick={() => setIs3DFullscreen(false)}
              className="p-1.5 rounded-sm hover:bg-white/10 text-white hover:text-[#dfff00] border border-white/10 transition-colors font-technical text-[11px] flex items-center gap-1.5 cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span>Exit 3D Stage</span>
            </button>
          </div>

          {/* 3D Viewport */}
          <div className="flex-1 w-full h-full relative">
            <KineticDesktop3D isFullscreen={true} onToggleFullscreen={() => setIs3DFullscreen(false)} />
          </div>
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <MainContent />
    </AppProvider>
  );
}
