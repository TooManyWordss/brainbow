'use strict';
/* ---------- Lazy loader for Three.js + 3D Avatar Engine (js/avatar3d.js) ----------
   Keeps ~683 KB of Three.js + chibi geometry off the critical path for first paint.
   - If WebGL is unavailable, stays a lightweight no-op stub (ok:false) and never downloads 3D scripts.
   - If WebGL is available, starts with ok:false so fast flat fallback avatars render immediately,
     then loads three.min.js -> avatar3d.js on demand (Ranks, Profile, Pause screen) or during idle,
     and seamlessly upgrades the active view once window.AV3D is replaced by the real engine. */
(function () {
  /* Detect WebGL support cheaply once and immediately release the probe context */
  let hasWebGL = false;
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl');
    hasWebGL = !!gl;
    if (gl && typeof gl.getExtension === 'function') {
      const lose = gl.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();
    }
  } catch (e) {}

  const AVKEYS = [
    'skin', 'shape', 'jaw', 'cheeks', 'detail', 'eyes', 'eyeC', 'brows', 'nose', 'mouth', 'facial',
    'hair', 'hairC', 'hat', 'glasses', 'ears', 'gearC', 'top', 'shirt', 'bottom', 'bottomC',
    'shoes', 'shoeC', 'style'
  ];
  const key = (av, fr, m) =>
    (fr || 'icon') + '|' + (m ? m[0] + '|' : '') + AVKEYS.map(k => (av ? av[k] : '')).join(',');

  let loadPromise = null;
  let pendingMount = null;

  function loadScript(src, onReady) {
    return new Promise((resolve, reject) => {
      const finish = () => {
        if (onReady) onReady();
        resolve();
      };
      const existing = document.querySelector('script[data-av3d-src="' + src + '"]');
      if (existing) {
        if (existing.dataset.loaded === '1') { finish(); return; }
        existing.addEventListener('load', finish, { once: true });
        existing.addEventListener('error', () => reject(new Error('Failed to load ' + src)), { once: true });
        return;
      }
      const s = document.createElement('script');
      s.src = src;
      s.async = false;
      s.dataset.av3dSrc = src;
      s.onload = () => { s.dataset.loaded = '1'; finish(); };
      s.onerror = () => { s.remove(); reject(new Error('Failed to load ' + src)); };
      (document.head || document.documentElement).appendChild(s);
    });
  }

  function needsAvatarsNow() {
    const view = typeof cur === 'string' ? cur : '';
    if (view === 'live' || view === 'profile') return true;
    if (document.getElementById('pausescr')) return true;
    if (document.getElementById('avstage')) return true;
    if (document.querySelector('[data-avk], .avfb')) return true;
    return false;
  }

  function shouldSkipPrefetch() {
    try {
      const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
      if (conn && (conn.saveData || conn.effectiveType === 'slow-2g' || conn.effectiveType === '2g')) {
        return true;
      }
    } catch (e) {}
    return false;
  }

  function upgradeActiveUI(engine) {
    if (!engine || !engine.ok) return;

    /* Upgrade pause screen avatar directly if paused inside a puzzle */
    const pauseAv = document.querySelector('#pausescr .pava');
    if (pauseAv && typeof avatarHTML === 'function' && typeof S !== 'undefined' && S && S.avatar) {
      pauseAv.innerHTML = avatarHTML(S.avatar, 'big', S.premium);
    }

    const view = typeof cur === 'string' ? cur : '';
    const ov = document.getElementById('gameovl');
    const inGame = !!(ov && !ov.hidden);

    if (!inGame && (view === 'profile' || view === 'live') && typeof renderView === 'function') {
      const active = document.activeElement;
      if (view === 'profile' && active && active.id === 'nameInput') {
        active.addEventListener('blur', () => {
          if (active.isConnected) upgradeActiveUI(window.AV3D);
        }, { once: true });
        if (typeof engine.hydrate === 'function') engine.hydrate();
        return;
      }
      /* Preserve open Customize Studio tab bar scroll position across the seamless re-render */
      const tabStrip = view === 'profile' ? document.querySelector('#aved .avtabs') : null;
      const tabScroll = tabStrip ? tabStrip.scrollLeft : 0;
      pendingMount = null;
      renderView();
      if (view === 'profile' && typeof avEdit !== 'undefined' && avEdit && typeof revealTab === 'function') {
        revealTab(tabScroll);
      }
      return;
    }

    /* If a caller directly invoked AV3D.viewer.mount before load finished, mount it now */
    if (pendingMount && pendingMount.host && pendingMount.host.isConnected && engine.viewer && engine.viewer.mount) {
      engine.viewer.mount(pendingMount.host, pendingMount.av, pendingMount.cam, pendingMount.opts);
    }
    pendingMount = null;

    if (typeof engine.hydrate === 'function') engine.hydrate();
  }

  function finalizeEngine() {
    stub.loading = false;
    const real = window.AV3D;
    if (real && real !== stub) {
      real.loading = false;
      real.ready = !!real.ok;
      if (typeof real.ensure !== 'function') {
        real.ensure = () => Promise.resolve(window.AV3D);
      }
      upgradeActiveUI(real);
      return real;
    }
    return stub;
  }

  function ensure() {
    if (window.AV3D && window.AV3D !== stub) return Promise.resolve(window.AV3D);
    if (!hasWebGL) return Promise.resolve(stub);
    if (loadPromise) return loadPromise;

    stub.loading = true;
    loadPromise = (window.THREE ? Promise.resolve() : loadScript('js/vendor/three.min.js'))
      .then(() => loadScript('js/avatar3d.js', finalizeEngine))
      .then(() => window.AV3D || stub)
      .catch(() => {
        stub.loading = false;
        loadPromise = null;
        return window.AV3D || stub;
      });
    return loadPromise;
  }

  const stub = {
    ok: false,
    loading: false,
    ready: false,
    hasWebGL,
    key,
    ensure,
    register(av, fr) { return key(av, fr); },
    cached() { return ''; },
    snap() { return ''; },
    hydrate() {
      if (hasWebGL && needsAvatarsNow()) ensure();
    },
    viewer: {
      mount(host, av, cam, opts) {
        if (!hasWebGL) return;
        pendingMount = { host, av: av ? Object.assign({}, av) : av, cam, opts };
        ensure();
      },
      set(av, m) {
        if (pendingMount && av) {
          pendingMount.av = Object.assign({}, av);
          if (m != null) pendingMount.opts = Object.assign({}, pendingMount.opts, { mode: m });
        }
      },
      focus(zone) {
        if (pendingMount && zone) pendingMount.cam = zone;
      },
      wave() {},
      pulse() {},
      resetView() {},
      get mode() { return (pendingMount && pendingMount.cam) || 'full'; },
      get camera() { return [0, 0, 0, 0]; }
    }
  };

  window.AV3D = stub;

  /* Gentle idle prefetch after first paint so Ranks & Profile are warm without blocking Today */
  if (hasWebGL) {
    const scheduleIdle = () => {
      if (window.AV3D !== stub || loadPromise || shouldSkipPrefetch()) return;
      const run = () => {
        if (window.AV3D !== stub || loadPromise || shouldSkipPrefetch()) return;
        ensure();
      };
      if (typeof requestIdleCallback === 'function') {
        requestIdleCallback(run, { timeout: 3500 });
      } else {
        setTimeout(run, 3500);
      }
    };
    const afterPaint = () => {
      if (typeof requestAnimationFrame === 'function') {
        requestAnimationFrame(() => requestAnimationFrame(scheduleIdle));
      } else {
        setTimeout(scheduleIdle, 50);
      }
    };
    if (document.readyState === 'complete') {
      afterPaint();
    } else {
      window.addEventListener('load', afterPaint, { once: true });
    }
  }
})();
