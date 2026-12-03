/**
 * Two-phase Blob preloader + strict LRU ImageBitmap cache.
 * Protects iOS Safari and mobile GPUs from OOM by calling bitmap.close()
 * whenever the active decoded window exceeds the profile limit.
 */

export function detectFrameProfile() {
  const isNarrow = window.innerWidth < 768;
  const isCoarse = window.matchMedia('(pointer: coarse)').matches;
  const lowMemory =
    typeof navigator.deviceMemory === 'number' && navigator.deviceMemory <= 4;

  return isNarrow || (isCoarse && lowMemory) ? 'mobile' : 'desktop';
}

export class FrameCache {
  constructor({ manifest, profile, onPhase1Progress, onPhase1Complete, onFrameDecoded }) {
    this.manifest = manifest;
    this.profile = profile;
    this.frameCount = manifest.frameCount;
    this.basePath = `.${manifest[profile].path}`;
    this.maxDecoded = profile === 'mobile' ? 36 : 70;

    this.onPhase1Progress = onPhase1Progress || (() => {});
    this.onPhase1Complete = onPhase1Complete || (() => {});
    this.onFrameDecoded = onFrameDecoded || (() => {});

    /** @type {Map<number, Blob>} */
    this.blobs = new Map();
    /** @type {Map<number, ImageBitmap>} Insertion order acts as LRU */
    this.bitmaps = new Map();
    /** @type {Map<number, Promise<ImageBitmap | null>>} */
    this.decoding = new Map();
    /** @type {Map<number, Promise<Blob | null>>} */
    this.fetching = new Map();

    this.currentFrame = 1;
    this.phase1Ready = false;
    this.destroyed = false;
    this.abortController = new AbortController();
  }

  frameUrl(index) {
    const padded = String(index).padStart(4, '0');
    return `${this.basePath}/frame_${padded}.webp`;
  }

  async fetchBlob(index) {
    if (this.destroyed || index < 1 || index > this.frameCount) return null;
    if (this.blobs.has(index)) return this.blobs.get(index);
    if (this.fetching.has(index)) return this.fetching.get(index);

    const promise = fetch(this.frameUrl(index), {
      signal: this.abortController.signal,
    })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status} loading frame ${index}`);
        return res.blob();
      })
      .then((blob) => {
        if (!this.destroyed) {
          this.blobs.set(index, blob);
        }
        return blob;
      })
      .catch((err) => {
        if (err.name !== 'AbortError') {
          console.warn(`[FrameCache] Failed to fetch frame ${index}:`, err);
        }
        return null;
      })
      .finally(() => {
        this.fetching.delete(index);
      });

    this.fetching.set(index, promise);
    return promise;
  }

  async runPool(indices, concurrency, onEach) {
    let cursor = 0;
    const workers = Array.from(
      { length: Math.min(concurrency, indices.length) },
      async () => {
        while (cursor < indices.length && !this.destroyed) {
          const idx = indices[cursor++];
          await this.fetchBlob(idx);
          if (onEach) onEach(idx);
        }
      }
    );
    await Promise.all(workers);
  }

  async startPreload() {
    // Phase 1 (Skeleton): stride = 4, max concurrency 6
    const phase1Set = new Set([1, this.frameCount]);
    for (let i = 1; i <= this.frameCount; i += 4) {
      phase1Set.add(i);
    }
    const phase1Indices = Array.from(phase1Set).sort((a, b) => a - b);

    // Prioritize frame 1 immediately so canvas handoff happens as fast as possible
    await this.fetchBlob(1);
    await this.decodeFrame(1);

    let loadedPhase1 = 1;
    this.onPhase1Progress(loadedPhase1 / phase1Indices.length);

    const remainingPhase1 = phase1Indices.filter((i) => i !== 1);
    await this.runPool(remainingPhase1, 6, () => {
      loadedPhase1 += 1;
      this.onPhase1Progress(loadedPhase1 / phase1Indices.length);
    });

    if (this.destroyed) return;
    this.phase1Ready = true;
    this.onPhase1Complete();

    // Phase 2 (Background): remaining frames without blocking main thread
    const phase2Indices = [];
    for (let i = 1; i <= this.frameCount; i += 1) {
      if (!phase1Set.has(i)) phase2Indices.push(i);
    }

    const scheduleIdle =
      typeof window.requestIdleCallback === 'function'
        ? (cb) => window.requestIdleCallback(cb, { timeout: 600 })
        : (cb) => window.setTimeout(cb, 16);

    scheduleIdle(() => {
      if (!this.destroyed) {
        this.runPool(phase2Indices, 4);
      }
    });
  }

  touchBitmap(index, bitmap) {
    this.bitmaps.delete(index);
    this.bitmaps.set(index, bitmap);
  }

  evictIfNeeded() {
    while (this.bitmaps.size > this.maxDecoded) {
      // Evict the entry farthest from currentFrame (tie-break by oldest LRU)
      let victimKey = null;
      let maxDistance = -1;

      for (const key of this.bitmaps.keys()) {
        if (key === this.currentFrame) continue;
        const dist = Math.abs(key - this.currentFrame);
        if (dist > maxDistance) {
          maxDistance = dist;
          victimKey = key;
        }
      }

      if (victimKey === null) {
        victimKey = this.bitmaps.keys().next().value;
      }

      const evicted = this.bitmaps.get(victimKey);
      this.bitmaps.delete(victimKey);
      if (evicted && typeof evicted.close === 'function') {
        evicted.close();
      }
    }
  }

  async decodeFrame(index) {
    if (this.destroyed || index < 1 || index > this.frameCount) return null;

    if (this.bitmaps.has(index)) {
      const existing = this.bitmaps.get(index);
      this.touchBitmap(index, existing);
      return existing;
    }

    if (this.decoding.has(index)) {
      return this.decoding.get(index);
    }

    const promise = (async () => {
      const blob = this.blobs.get(index) || (await this.fetchBlob(index));
      if (!blob || this.destroyed) return null;

      try {
        const bitmap = await createImageBitmap(blob);
        if (this.destroyed) {
          bitmap.close();
          return null;
        }
        this.touchBitmap(index, bitmap);
        this.evictIfNeeded();
        this.onFrameDecoded(index, bitmap);
        return bitmap;
      } catch (err) {
        console.warn(`[FrameCache] Decode failed for frame ${index}:`, err);
        return null;
      } finally {
        this.decoding.delete(index);
      }
    })();

    this.decoding.set(index, promise);
    return promise;
  }

  /**
   * Synchronously returns the requested decoded ImageBitmap if available,
   * or the nearest decoded ImageBitmap while triggering async decode + window prefetch.
   */
  requestFrame(index) {
    const clamped = Math.max(1, Math.min(this.frameCount, Math.round(index)));
    this.currentFrame = clamped;

    // Prefetch a small window around currentFrame for smooth scrubbing
    const windowRadius = this.profile === 'mobile' ? 2 : 4;
    for (let offset = 1; offset <= windowRadius; offset += 1) {
      const ahead = clamped + offset;
      if (ahead <= this.frameCount && this.blobs.has(ahead) && !this.bitmaps.has(ahead)) {
        this.decodeFrame(ahead);
      }
    }

    if (this.bitmaps.has(clamped)) {
      const bitmap = this.bitmaps.get(clamped);
      this.touchBitmap(clamped, bitmap);
      return bitmap;
    }

    // Trigger async decode for exact frame
    this.decodeFrame(clamped);

    // Return nearest decoded frame to prevent black flicker
    let nearest = null;
    let bestDist = Infinity;
    for (const [key, bmp] of this.bitmaps.entries()) {
      const dist = Math.abs(key - clamped);
      if (dist < bestDist) {
        bestDist = dist;
        nearest = bmp;
      }
    }
    return nearest;
  }

  getStats() {
    return {
      profile: this.profile,
      decodedCount: this.bitmaps.size,
      maxDecoded: this.maxDecoded,
      blobsLoaded: this.blobs.size,
      totalFrames: this.frameCount,
      currentFrame: this.currentFrame,
      phase1Ready: this.phase1Ready,
    };
  }

  destroy() {
    this.destroyed = true;
    this.abortController.abort();
    for (const bitmap of this.bitmaps.values()) {
      if (bitmap && typeof bitmap.close === 'function') {
        bitmap.close();
      }
    }
    this.bitmaps.clear();
    this.blobs.clear();
    this.decoding.clear();
    this.fetching.clear();
  }
}
