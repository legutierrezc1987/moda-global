import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger, SplitText);

/**
 * Single-clock Lenis + GSAP ScrollTrigger + SplitText scrollytelling controller.
 * Separates desktop, mobile, and prefers-reduced-motion via gsap.matchMedia().
 */
export function initScrollyController({
  trackEl,
  stageEl,
  chapters,
  progressBarEl,
  frameCache,
  canvasStage,
  onFirstCanvasPaint,
}) {
  let lenis = null;
  let rafTick = null;
  let lastRenderedFrame = -1;
  let pendingFrame = 1;
  let firstPaintSignaled = false;
  const splitInstances = [];

  const paintFrame = (frameIndex) => {
    pendingFrame = frameIndex;
    const bitmap = frameCache.requestFrame(frameIndex);
    if (bitmap && canvasStage.drawBitmap(bitmap)) {
      lastRenderedFrame = frameIndex;
      if (!firstPaintSignaled) {
        firstPaintSignaled = true;
        onFirstCanvasPaint();
      }
    }
  };

  // Repaint automatically when an async decoded frame resolves for the active target
  frameCache.onFrameDecoded = (decodedIndex, bitmap) => {
    if (Math.abs(decodedIndex - pendingFrame) <= 1 || !firstPaintSignaled) {
      if (canvasStage.drawBitmap(bitmap)) {
        lastRenderedFrame = decodedIndex;
        if (!firstPaintSignaled) {
          firstPaintSignaled = true;
          onFirstCanvasPaint();
        }
      }
    }
  };

  // Configure single-clock Lenis on GSAP ticker (when motion is allowed)
  const startLenis = () => {
    if (lenis) return;
    lenis = new Lenis({
      autoRaf: false,
      lerp: 0.08,
      smoothWheel: true,
      touchMultiplier: 1.4,
    });

    lenis.on('scroll', ScrollTrigger.update);

    rafTick = (time) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(rafTick);
    gsap.ticker.lagSmoothing(0);
  };

  const stopLenis = () => {
    if (rafTick) {
      gsap.ticker.remove(rafTick);
      rafTick = null;
    }
    if (lenis) {
      lenis.destroy();
      lenis = null;
    }
  };

  // Smooth anchor scrolling for internal navigation links
  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener('click', (event) => {
      const targetId = anchor.getAttribute('href');
      if (!targetId || targetId === '#') return;
      const targetEl = document.querySelector(targetId);
      if (!targetEl) return;
      event.preventDefault();
      if (lenis) {
        lenis.scrollTo(targetEl, { offset: -64, duration: 1.1 });
      } else {
        targetEl.scrollIntoView({ behavior: 'auto' });
      }
    });
  });

  const mm = gsap.matchMedia();

  mm.add(
    {
      isDesktop: '(min-width: 768px)',
      isMobile: '(max-width: 767px)',
      reduceMotion: '(prefers-reduced-motion: reduce)',
    },
    (context) => {
      const { reduceMotion, isMobile } = context.conditions;

      // Clean previous SplitText instances on media change
      while (splitInstances.length) {
        splitInstances.pop().revert();
      }

      if (reduceMotion) {
        stopLenis();
        trackEl.classList.add('is-reduced-motion');
        // Render crisp Hero frame 1 and keep all chapters statically readable
        paintFrame(1);
        chapters.forEach((ch) => {
          gsap.set(ch.el, { clearProps: 'transform,opacity,visibility' });
        });
        return () => {
          trackEl.classList.remove('is-reduced-motion');
        };
      }

      trackEl.classList.remove('is-reduced-motion');
      startLenis();

      // Prepare SplitText on chapter headlines (preserving aria-label for screen readers)
      const chapterSplits = new Map();
      chapters.forEach((ch) => {
        const heading = ch.el.querySelector('[data-split-heading]');
        if (!heading) return;
        const originalText = heading.textContent.trim();
        if (!heading.getAttribute('aria-label')) {
          heading.setAttribute('aria-label', originalText);
        }
        // Only split chapters 2-5 for entrance reveals; keep Hero headline immediately legible for LCP
        if (ch.id !== 'chapter-1') {
          const split = new SplitText(heading, {
            type: 'lines,words',
            linesClass: 'split-line',
            wordsClass: 'split-word',
          });
          splitInstances.push(split);
          chapterSplits.set(ch.id, split);
        }
      });

      // Set initial visibility states: Chapter 1 visible at 0%, others hidden
      chapters.forEach((ch) => {
        if (ch.id === 'chapter-1') {
          gsap.set(ch.el, { autoAlpha: 1, y: 0 });
        } else {
          gsap.set(ch.el, { autoAlpha: 0, y: isMobile ? 22 : 34 });
        }
      });

      // Master scrubbed timeline across the 480svh track (duration normalized to 100 units = 0%..100%)
      const tl = gsap.timeline({
        defaults: { ease: 'none' },
        scrollTrigger: {
          trigger: trackEl,
          start: 'top top',
          end: 'bottom bottom',
          scrub: true,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            const progress = self.progress;
            const targetFrame = Math.min(
              frameCache.frameCount,
              Math.max(1, Math.round(1 + progress * (frameCache.frameCount - 1)))
            );
            if (targetFrame !== lastRenderedFrame) {
              paintFrame(targetFrame);
            }
            if (progressBarEl) {
              progressBarEl.style.transform = `scaleX(${progress.toFixed(4)})`;
            }
          },
        },
      });

      // Ensure timeline spans full 0 -> 100 range
      tl.to({}, { duration: 100 }, 0);

      const yOffset = isMobile ? 20 : 32;

      // 01. Hero (0% - 14%): Visible from 0ms, responds immediately on first scroll (4% -> 12%)
      const ch1 = chapters.find((c) => c.id === 'chapter-1');
      if (ch1) {
        tl.to(
          ch1.el,
          { autoAlpha: 0, y: -yOffset * 0.7, duration: 8, ease: 'power1.inOut' },
          4
        );
      }

      // 02. Revelación (13% - 40%): Enters 13% -> 19%, holds, exits 35% -> 40%
      const ch2 = chapters.find((c) => c.id === 'chapter-2');
      if (ch2) {
        tl.fromTo(
          ch2.el,
          { autoAlpha: 0, y: yOffset },
          { autoAlpha: 1, y: 0, duration: 6, ease: 'power2.out' },
          13
        );
        const split2 = chapterSplits.get('chapter-2');
        if (split2) {
          tl.fromTo(
            split2.words,
            { yPercent: 35, opacity: 0 },
            { yPercent: 0, opacity: 1, stagger: 0.14, duration: 5, ease: 'power2.out' },
            13
          );
        }
        tl.to(
          ch2.el,
          { autoAlpha: 0, y: -yOffset * 0.65, duration: 5, ease: 'power1.in' },
          35
        );
      }

      // 03. Textura y aroma (41% - 68%): Enters 41% -> 47%, holds, exits 63% -> 68%
      const ch3 = chapters.find((c) => c.id === 'chapter-3');
      if (ch3) {
        tl.fromTo(
          ch3.el,
          { autoAlpha: 0, y: yOffset },
          { autoAlpha: 1, y: 0, duration: 6, ease: 'power2.out' },
          41
        );
        const split3 = chapterSplits.get('chapter-3');
        if (split3) {
          tl.fromTo(
            split3.words,
            { yPercent: 35, opacity: 0 },
            { yPercent: 0, opacity: 1, stagger: 0.14, duration: 5, ease: 'power2.out' },
            41
          );
        }
        tl.to(
          ch3.el,
          { autoAlpha: 0, y: -yOffset * 0.65, duration: 5, ease: 'power1.in' },
          63
        );
      }

      // 04. Clímax Hero (69% - 89%): Enters 69% -> 75%, holds, exits 85% -> 89%
      const ch4 = chapters.find((c) => c.id === 'chapter-4');
      if (ch4) {
        tl.fromTo(
          ch4.el,
          { autoAlpha: 0, y: yOffset },
          { autoAlpha: 1, y: 0, duration: 6, ease: 'power2.out' },
          69
        );
        const split4 = chapterSplits.get('chapter-4');
        if (split4) {
          tl.fromTo(
            split4.words,
            { yPercent: 35, opacity: 0 },
            { yPercent: 0, opacity: 1, stagger: 0.14, duration: 5, ease: 'power2.out' },
            69
          );
        }
        tl.to(
          ch4.el,
          { autoAlpha: 0, y: -yOffset * 0.55, duration: 4, ease: 'power1.in' },
          85
        );
      }

      // 05. Conversión (90% - 100%): Soft stabilization and transition to solid #080A0C catalog
      const ch5 = chapters.find((c) => c.id === 'chapter-5');
      if (ch5) {
        tl.fromTo(
          ch5.el,
          { autoAlpha: 0, y: yOffset * 0.7 },
          { autoAlpha: 1, y: 0, duration: 5, ease: 'power2.out' },
          90
        );
        const split5 = chapterSplits.get('chapter-5');
        if (split5) {
          tl.fromTo(
            split5.words,
            { yPercent: 30, opacity: 0 },
            { yPercent: 0, opacity: 1, stagger: 0.12, duration: 4.5, ease: 'power2.out' },
            90
          );
        }
      }

      // Paint initial frame 1
      paintFrame(1);

      return () => {
        tl.kill();
        while (splitInstances.length) {
          splitInstances.pop().revert();
        }
      };
    }
  );

  // Subtle reveal for post-canvas sections
  const revealSections = document.querySelectorAll('[data-reveal]');
  revealSections.forEach((section) => {
    gsap.fromTo(
      section,
      { opacity: 0, y: 24 },
      {
        opacity: 1,
        y: 0,
        duration: 0.75,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: section,
          start: 'top 86%',
          once: true,
        },
      }
    );
  });

  return {
    getLenis: () => lenis,
    destroy: () => {
      mm.revert();
      stopLenis();
      ScrollTrigger.getAll().forEach((st) => st.kill());
    },
  };
}
