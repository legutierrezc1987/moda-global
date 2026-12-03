import 'lenis/dist/lenis.css';
import './styles/tokens.css';
import './styles/base.css';
import './styles/scrolly.css';
import './styles/sections.css';

import { FrameCache, detectFrameProfile } from './engine/frame-cache.js';
import { CanvasStage } from './engine/canvas-stage.js';
import { initScrollyController } from './engine/scrolly-controller.js';
import { initCatalog, initMarquee } from './ui/catalog.js';

async function bootstrap() {
  // 1. Initialize post-canvas UI immediately (no waiting for frame manifest)
  initMarquee(document.getElementById('marquee-track'));
  initCatalog({
    filtersEl: document.getElementById('catalog-filters'),
    gridEl: document.getElementById('catalog-grid'),
    countEl: document.getElementById('catalog-count'),
  });

  // Navbar glass backdrop + reveal floating WhatsApp CTA only after exiting the scrollytelling stage
  const navbar = document.getElementById('navbar');
  const floatingWa = document.querySelector('.floating-wa');
  const scrollyTrack = document.getElementById('scrolly-track');
  const syncScrollChrome = () => {
    const y = window.scrollY;
    if (navbar) {
      navbar.classList.toggle('is-scrolled', y > 36);
    }
    if (floatingWa) {
      const threshold = scrollyTrack
        ? Math.max(window.innerHeight, scrollyTrack.offsetHeight - window.innerHeight * 0.55)
        : window.innerHeight * 0.85;
      floatingWa.classList.toggle('is-visible', y > threshold);
    }
  };
  syncScrollChrome();
  window.addEventListener('scroll', syncScrollChrome, { passive: true });

  // 2. Load frames manifest
  const manifestRes = await fetch('./frames/frames-manifest.json');
  if (!manifestRes.ok) {
    throw new Error(`Unable to load frames-manifest.json (HTTP ${manifestRes.status})`);
  }
  const manifest = await manifestRes.json();

  const profile = detectFrameProfile();
  const isMobile = profile === 'mobile';

  const canvasEl = document.getElementById('scrolly-canvas');
  const posterEl = document.getElementById('hero-lcp-poster');
  const preloadBarEl = document.getElementById('preload-bar');
  const preloadFillEl = document.getElementById('preload-bar-fill');
  const scrollProgressEl = document.getElementById('scroll-progress-fill');
  const trackEl = document.getElementById('scrolly-track');
  const stageEl = document.getElementById('scrolly-stage');

  const chapters = Array.from(document.querySelectorAll('[data-chapter]')).map((el) => ({
    id: el.id,
    el,
  }));

  const canvasStage = new CanvasStage(canvasEl, { isMobile });

  const frameCache = new FrameCache({
    manifest,
    profile,
    onPhase1Progress: (ratio) => {
      if (preloadFillEl) {
        const clamped = Math.max(0.06, Math.min(1, ratio));
        preloadFillEl.style.transform = `scaleX(${clamped.toFixed(4)})`;
      }
    },
    onPhase1Complete: () => {
      if (preloadFillEl) {
        preloadFillEl.style.transform = 'scaleX(1)';
      }
      if (preloadBarEl) {
        window.setTimeout(() => {
          preloadBarEl.classList.add('is-complete');
        }, 220);
      }
    },
  });

  const controller = initScrollyController({
    trackEl,
    stageEl,
    chapters,
    progressBarEl: scrollProgressEl,
    frameCache,
    canvasStage,
    onFirstCanvasPaint: () => {
      // Smooth opacity handoff from native LCP poster to live canvas
      if (posterEl) {
        requestAnimationFrame(() => {
          posterEl.classList.add('is-hidden');
        });
      }
    },
  });

  // Expose lightweight read-only diagnostics for QA verification
  window.__MODA_ENGINE__ = {
    getStats: () => ({
      ...frameCache.getStats(),
      hasPaintedFirstFrame: canvasStage.hasPaintedFirstFrame,
      canvasWidth: canvasEl.width,
      canvasHeight: canvasEl.height,
    }),
  };

  // Start non-blocking 2-phase preload
  frameCache.startPreload();

  // Clean GPU textures if page unloads
  window.addEventListener('pagehide', () => {
    controller.destroy();
    frameCache.destroy();
    canvasStage.destroy();
  });
}

bootstrap().catch((err) => {
  console.error('[Moda Global] Initialization error:', err);
});
