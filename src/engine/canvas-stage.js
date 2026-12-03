/**
 * DPR-capped, touch-resize-safe Canvas 2D stage renderer.
 * Draws ImageBitmaps using exact centered object-fit: cover math (Center-Safe).
 */

export class CanvasStage {
  constructor(canvas, { isMobile }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false, desynchronized: true });
    this.isMobile = isMobile;
    this.isCoarsePointer = window.matchMedia('(pointer: coarse)').matches;
    this.lastWidth = 0;
    this.cssWidth = 0;
    this.cssHeight = 0;
    this.lastBitmap = null;
    this.hasPaintedFirstFrame = false;

    this.handleResize = this.handleResize.bind(this);
    this.handleOrientation = this.handleOrientation.bind(this);

    this.resize(true);
    window.addEventListener('resize', this.handleResize, { passive: true });
    window.addEventListener('orientationchange', this.handleOrientation, { passive: true });
  }

  getDpr() {
    const raw = window.devicePixelRatio || 1;
    return Math.min(raw, this.isMobile ? 1.5 : 2);
  }

  handleResize() {
    const currentWidth = window.innerWidth;
    // On touch devices, ignore address-bar height changes; resize only on width change
    if (this.isCoarsePointer && currentWidth === this.lastWidth) {
      return;
    }
    this.resize(false);
  }

  handleOrientation() {
    window.setTimeout(() => this.resize(true), 120);
  }

  resize(force = false) {
    const rect = this.canvas.getBoundingClientRect();
    const width = Math.max(1, Math.round(rect.width || window.innerWidth));
    const height = Math.max(1, Math.round(rect.height || window.innerHeight));

    if (!force && width === this.cssWidth && height === this.cssHeight) {
      return;
    }

    this.lastWidth = window.innerWidth;
    this.cssWidth = width;
    this.cssHeight = height;

    const dpr = this.getDpr();
    this.canvas.width = Math.round(width * dpr);
    this.canvas.height = Math.round(height * dpr);

    if (this.ctx) {
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.ctx.imageSmoothingEnabled = true;
      this.ctx.imageSmoothingQuality = 'high';
    }

    if (this.lastBitmap) {
      this.drawBitmap(this.lastBitmap);
    }
  }

  drawBitmap(bitmap) {
    if (!this.ctx || !bitmap || !bitmap.width || !bitmap.height) return false;

    const cw = this.cssWidth;
    const ch = this.cssHeight;
    const iw = bitmap.width;
    const ih = bitmap.height;

    const isPortrait = ch > cw * 1.1;

    if (isPortrait) {
      // Portrait showcase framing: show the full 3-bottle trio in the upper-middle
      // against obsidian #080A0C so zero bottles are clipped and the lighting shines.
      this.ctx.fillStyle = '#080a0c';
      this.ctx.fillRect(0, 0, cw, ch);

      const scale = (cw * 1.06) / iw;
      const drawW = iw * scale;
      const drawH = ih * scale;
      const offsetX = (cw - drawW) * 0.5;
      const offsetY = Math.round(ch * 0.15);

      this.ctx.drawImage(bitmap, offsetX, offsetY, drawW, drawH);

      // Seamless obsidian gradient feathering on top and bottom edges of the video band
      const feather = Math.max(44, Math.round(drawH * 0.22));
      const topGrad = this.ctx.createLinearGradient(0, offsetY, 0, offsetY + feather);
      topGrad.addColorStop(0, '#080a0c');
      topGrad.addColorStop(1, 'rgba(8, 10, 12, 0)');
      this.ctx.fillStyle = topGrad;
      this.ctx.fillRect(0, offsetY - 2, cw, feather + 2);

      const bottomEdge = offsetY + drawH;
      const botGrad = this.ctx.createLinearGradient(0, bottomEdge - feather, 0, bottomEdge + 2);
      botGrad.addColorStop(0, 'rgba(8, 10, 12, 0)');
      botGrad.addColorStop(1, '#080a0c');
      this.ctx.fillStyle = botGrad;
      this.ctx.fillRect(0, bottomEdge - feather, cw, feather + 4);
    } else {
      // Landscape / Desktop: exact centered object-fit: cover (Center-Safe framing)
      const scale = Math.max(cw / iw, ch / ih);
      const drawW = iw * scale;
      const drawH = ih * scale;
      const offsetX = (cw - drawW) * 0.5;
      const offsetY = (ch - drawH) * 0.5;

      this.ctx.drawImage(bitmap, offsetX, offsetY, drawW, drawH);
    }

    this.lastBitmap = bitmap;
    this.hasPaintedFirstFrame = true;
    return true;
  }

  destroy() {
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleOrientation);
    this.lastBitmap = null;
  }
}
