/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from 'react';
import { AppProvider, useApp } from './data/store';
import { Navbar } from './components/Navbar';
import { KineticScrollHero } from './components/KineticScrollHero';
import { ProjectsSection } from './components/ProjectsSection';
import { ExpertiseFieldsSection } from './components/ExpertiseFieldsSection';
import { NewsletterSection } from './components/NewsletterSection';
import { Footer } from './components/Footer';
import { ContactModal } from './components/ContactModal';
import { KineticDesktop3D } from './components/KineticDesktop3D';
import { FloatingBot } from './components/FloatingBot';
import { X } from 'lucide-react';

const AdminPanel = React.lazy(() =>
  import('./components/AdminPanel').then((mod) => ({ default: mod.AdminPanel }))
);

const MainContent: React.FC = () => {
  const {
    screen,
    setScreen,
    isAdminOpen,
    setIsAdminOpen,
    is3DFullscreen,
    setIs3DFullscreen,
    projects,
    config,
  } = useApp();

  // Dynamic canonical URL, OpenGraph URL, robots directive, and Schema.org JSON-LD sync
  useEffect(() => {
    const canonicalUrl = `${window.location.origin}${window.location.pathname}`;
    const isAdminRoute = screen === 'admin' || isAdminOpen;

    let canonicalLink = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonicalLink) {
      canonicalLink = document.createElement('link');
      canonicalLink.rel = 'canonical';
      document.head.appendChild(canonicalLink);
    }
    canonicalLink.href = canonicalUrl;

    const ogUrl = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
    if (ogUrl) {
      ogUrl.content = canonicalUrl;
    } else {
      const meta = document.createElement('meta');
      meta.setAttribute('property', 'og:url');
      meta.content = canonicalUrl;
      document.head.appendChild(meta);
    }

    const robotsMeta = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    if (robotsMeta) {
      robotsMeta.content = isAdminRoute
        ? 'noindex, nofollow'
        : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1';
    }

    const activeProjects = projects.filter((p) => p.selected !== false).slice(0, 12);
    const sameAsLinks = [
      'https://github.com/Jeet1466',
      'https://linkedin.com/in/jeet1466',
      'https://instagram.com/jeet__1466',
      config.githubUrl,
      config.linkedinUrl,
      config.instagramUrl,
    ].filter((url, idx, arr): url is string => Boolean(url && url !== 'https://github.com' && url !== 'https://linkedin.com' && arr.indexOf(url) === idx));

    const ownerName = config.ownerName || 'Jeet Patel';
    document.title = ownerName;

    const structuredData = {
      '@context': 'https://schema.org',
      '@graph': [
        {
          '@type': 'Person',
          '@id': `${canonicalUrl}#person`,
          name: ownerName,
          givenName: 'Jeet',
          familyName: 'Patel',
          alternateName: ['Jeet', 'jeetpatel', 'JeetPatel', 'Jeet1466'],
          url: canonicalUrl,
          email: `mailto:${config.email || 'pateljeet1466@gmail.com'}`,
          jobTitle: 'Integrated MScIT Student, Full-Stack & AI/ML Developer',
          description:
            'Jeet Patel (Jeet / jeetpatel) is an Integrated MScIT developer in Surat specializing in AI/ML systems, high-performance software architecture, Three.js 3D web experiences, and cybersecurity tooling.',
          address: {
            '@type': 'PostalAddress',
            addressLocality: 'Surat',
            addressRegion: 'Gujarat',
            addressCountry: 'IN',
          },
          knowsAbout: [
            'Artificial Intelligence',
            'Machine Learning',
            'Full-Stack Web Development',
            'TypeScript',
            'React',
            'Node.js',
            'Three.js',
            'Cybersecurity',
            'Systems Programming',
          ],
          sameAs: sameAsLinks,
        },
        {
          '@type': 'WebSite',
          '@id': `${canonicalUrl}#website`,
          url: canonicalUrl,
          name: ownerName,
          alternateName: ['Jeet', 'jeetpatel', 'JeetPatel', 'Jeet Patel Portfolio', 'Jeet1466'],
          publisher: { '@id': `${canonicalUrl}#person` },
        },
        {
          '@type': 'ProfilePage',
          '@id': `${canonicalUrl}#profilepage`,
          url: canonicalUrl,
          name: `${ownerName} (JeetPatel) — Full-Stack, AI/ML & Systems Dev`,
          mainEntity: { '@id': `${canonicalUrl}#person` },
          isPartOf: { '@id': `${canonicalUrl}#website` },
        },
        {
          '@type': 'ItemList',
          name: 'Featured Engineering Projects',
          itemListElement: activeProjects.map((project, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            item: {
              '@type': 'SoftwareSourceCode',
              name: project.title,
              description: project.detailedOverview || project.description,
              programmingLanguage: project.language || 'TypeScript',
              codeRepository: project.githubUrl || undefined,
              url: project.liveUrl || project.githubUrl || canonicalUrl,
              author: { '@id': `${canonicalUrl}#person` },
            },
          })),
        },
      ],
    };

    const ldScript = document.getElementById('seo-structured-data');
    if (ldScript) {
      ldScript.textContent = JSON.stringify(structuredData);
    }
  }, [screen, isAdminOpen, projects, config]);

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
    return (
      <React.Suspense fallback={<div className="min-h-screen bg-[#121414]" />}>
        <AdminPanel />
      </React.Suspense>
    );
  }

  return (
    <div className="min-h-screen bg-[#F9FBE5] dark:bg-[#121414] text-[#121414] dark:text-[#e2e2e2] transition-colors duration-700 ease-in-out flex flex-col relative selection:bg-[#dfff00] selection:text-[#121414]">
      {/* Interactive Global Floating Bot Companion */}
      <FloatingBot />

      {/* Top Fixed Navigation Bar */}
      <Navbar />

      {/* Main Portfolio Stream */}
      <main className="flex-1">
        {/* Fullscreen 3D Kinetic Desktop Initial Landing with smooth zoom into Hero + integrated TickerBar */}
        <KineticScrollHero />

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
          <div className="flex justify-between items-center px-6 py-3 border-b border-white/10 bg-[#121414]/96 z-30">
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
