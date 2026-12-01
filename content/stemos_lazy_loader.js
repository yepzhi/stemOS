/**
 * stemOS Lazy Module & Track Hydration Loader (Phase P1 — v1.0.0)
 *
 * Eliminates the 5.3 MB synchronous courses.js download plus eager loading of
 * world-map.js (122 KB), world-map.css, and phrases_library.js (251 KB) on initial boot.
 * Hydrates per-track JSON payloads in-place into window.LXP_COURSES[trackId] so every
 * existing reference (coursesData, LXP_COURSES, world-map) updates transparently.
 */
(function (root) {
  'use strict';

  const CHUNK_VERSION = '2026.11.30-p1';
  const inflightTracks = new Map();
  const inflightScripts = new Map();
  const loadedStyles = new Set();

  function loadScriptOnce(src) {
    if (inflightScripts.has(src)) return inflightScripts.get(src);
    const existing = typeof document !== 'undefined'
      ? document.querySelector(`script[src^="${src.split('?')[0]}"]`)
      : null;
    if (existing && existing.dataset.stemosLoaded === '1') {
      return Promise.resolve(true);
    }
    const p = new Promise((resolve, reject) => {
      if (typeof document === 'undefined') return resolve(false);
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = () => {
        s.dataset.stemosLoaded = '1';
        resolve(true);
      };
      s.onerror = (err) => {
        inflightScripts.delete(src);
        reject(new Error(`Failed to lazy-load script: ${src}`));
      };
      document.head.appendChild(s);
    });
    inflightScripts.set(src, p);
    return p;
  }

  function loadStyleOnce(href) {
    const clean = href.split('?')[0];
    if (loadedStyles.has(clean)) return Promise.resolve(true);
    if (typeof document === 'undefined') return Promise.resolve(false);
    if (document.querySelector(`link[rel="stylesheet"][href^="${clean}"]`)) {
      loadedStyles.add(clean);
      return Promise.resolve(true);
    }
    return new Promise((resolve) => {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = href;
      link.onload = () => {
        loadedStyles.add(clean);
        resolve(true);
      };
      link.onerror = () => resolve(false);
      document.head.appendChild(link);
    });
  }

  function isTrackHydrated(trackId) {
    const courses = root.LXP_COURSES;
    if (!courses || !courses[trackId]) return false;
    // If loaded via legacy full courses.js, _hydrated is undefined (already full)
    return courses[trackId]._hydrated !== false;
  }

  async function ensureTrackLoaded(trackId) {
    if (!trackId) return null;
    const courses = root.LXP_COURSES || (root.LXP_COURSES = {});
    if (isTrackHydrated(trackId)) {
      return courses[trackId];
    }
    if (inflightTracks.has(trackId)) {
      return inflightTracks.get(trackId);
    }

    const chunkUrl =
      (courses[trackId] && courses[trackId]._chunkUrl) ||
      `/content/tracks/${encodeURIComponent(trackId)}.json`;

    const p = fetch(`${chunkUrl}?v=${CHUNK_VERSION}`, { credentials: 'same-origin' })
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status} loading track ${trackId}`);
        return res.json();
      })
      .then((fullTrack) => {
        if (courses[trackId] && typeof courses[trackId] === 'object') {
          Object.assign(courses[trackId], fullTrack, { _hydrated: true });
        } else {
          courses[trackId] = Object.assign({}, fullTrack, { _hydrated: true });
        }
        inflightTracks.delete(trackId);
        if (typeof root.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
          root.dispatchEvent(new CustomEvent('stemos:track-hydrated', { detail: { trackId } }));
        }
        return courses[trackId];
      })
      .catch((err) => {
        inflightTracks.delete(trackId);
        console.warn('[StemOSLazy] Track hydration failed:', trackId, err);
        return courses[trackId] || null;
      });

    inflightTracks.set(trackId, p);
    return p;
  }

  function resolveTrackIdForModule(moduleId) {
    if (!moduleId) return null;
    if (root.LXP_COURSES_MODULE_MAP && root.LXP_COURSES_MODULE_MAP[moduleId]) {
      return root.LXP_COURSES_MODULE_MAP[moduleId];
    }
    const courses = root.LXP_COURSES || {};
    if (courses[moduleId]) return moduleId;
    for (const cid of Object.keys(courses)) {
      const mods = courses[cid] && courses[cid].modules;
      if (Array.isArray(mods) && mods.some((m) => m && m.id === moduleId)) {
        return cid;
      }
    }
    return null;
  }

  async function ensureTrackForModule(moduleId) {
    const trackId = resolveTrackIdForModule(moduleId);
    if (!trackId) return null;
    return ensureTrackLoaded(trackId);
  }

  async function ensurePhrasesLoaded() {
    if (Array.isArray(root.STEMOS_PHRASES) && root.STEMOS_PHRASES.length > 0) {
      return root.STEMOS_PHRASES;
    }
    try {
      await loadScriptOnce('/content/phrases_library.js?v=2026.11.2');
    } catch (err) {
      console.warn('[StemOSLazy] Phrases load failed:', err);
    }
    return Array.isArray(root.STEMOS_PHRASES) ? root.STEMOS_PHRASES : [];
  }

  async function ensureWorldMapLoaded() {
    if (root.StemOSWorldMap && typeof root.StemOSWorldMap.init === 'function') {
      await loadStyleOnce('/world-map.css?v=2026.11.25');
      return root.StemOSWorldMap;
    }
    try {
      await Promise.all([
        loadStyleOnce('/world-map.css?v=2026.11.25'),
        loadScriptOnce('/world-map.js?v=2026.11.25')
      ]);
    } catch (err) {
      console.warn('[StemOSLazy] WorldMap load failed:', err);
    }
    return root.StemOSWorldMap || null;
  }

  function prefetchTrackIdle(trackId) {
    if (!trackId || isTrackHydrated(trackId)) return;
    if (typeof navigator !== 'undefined' && navigator.connection && navigator.connection.saveData) {
      return;
    }
    const run = () => { ensureTrackLoaded(trackId); };
    if (typeof root.requestIdleCallback === 'function') {
      root.requestIdleCallback(run, { timeout: 4000 });
    } else {
      setTimeout(run, 1800);
    }
  }

  root.StemOSLazy = {
    version: CHUNK_VERSION,
    isTrackHydrated,
    ensureTrackLoaded,
    ensureTrackForModule,
    resolveTrackIdForModule,
    ensurePhrasesLoaded,
    ensureWorldMapLoaded,
    prefetchTrackIdle
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = root.StemOSLazy;
  }
})(typeof window !== 'undefined' ? window : globalThis);
