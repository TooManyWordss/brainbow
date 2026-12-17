'use strict';
/* ---------- native mobile bridge (Capacitor iOS & Android with web fallbacks) ----------
   Plain browser global window.NATIVE — loaded right before js/settings.js so haptics,
   status bar theming, share, billing, auth and Android back-button handling work seamlessly
   inside Capacitor while degrading cleanly to standard web APIs in browsers. */
(function(global){
  const Cap = (global && global.Capacitor) || null;
  const isNative = !!(Cap && typeof Cap.isNativePlatform === 'function' && Cap.isNativePlatform());
  const rawPlat = (Cap && typeof Cap.getPlatform === 'function') ? String(Cap.getPlatform() || '').toLowerCase() : 'web';
  const platform = (rawPlat === 'ios' || rawPlat === 'android') ? rawPlat : 'web';
  const plugins = (Cap && Cap.Plugins) || {};

  /* Fallback vibration patterns matching js/settings.js */
  const VIB = {
    tap: 8,
    medium: 15,
    heavy: 24,
    good: [12, 40, 12],
    bad: 30,
    win: [15, 50, 15, 50, 30]
  };

  function safeCall(promise){
    if(promise && typeof promise.catch === 'function') promise.catch(function(){});
  }

  function showToast(msg){
    if(typeof toast === 'function') toast(msg);
  }

  /* ---- Haptics (Capacitor Haptics on iOS/Android, navigator.vibrate on web) ---- */
  function haptic(kind){
    const k = kind || 'tap';
    if(isNative && plugins.Haptics){
      const H = plugins.Haptics;
      try{
        if(k === 'good' && typeof H.notification === 'function'){ safeCall(H.notification({ type: 'SUCCESS' })); return true; }
        if(k === 'bad' && typeof H.notification === 'function'){ safeCall(H.notification({ type: 'ERROR' })); return true; }
        if(k === 'win'){
          if(typeof H.notification === 'function'){ safeCall(H.notification({ type: 'SUCCESS' })); return true; }
          if(typeof H.impact === 'function'){ safeCall(H.impact({ style: 'HEAVY' })); return true; }
        }
        if(typeof H.impact === 'function'){
          const style = k === 'heavy' ? 'HEAVY' : (k === 'medium' ? 'MEDIUM' : 'LIGHT');
          safeCall(H.impact({ style: style }));
          return true;
        }
      }catch(e){}
    }
    if(typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function' && VIB[k]){
      try{ navigator.vibrate(VIB[k]); return true; }catch(e){}
    }
    return false;
  }

  /* ---- Status Bar theme sync (DARK = light icons for dark bg; LIGHT = dark icons for light bg) ---- */
  function setStatusBarTheme(isDark){
    if(!isNative || !plugins.StatusBar || typeof plugins.StatusBar.setStyle !== 'function') return false;
    try{
      safeCall(plugins.StatusBar.setStyle({ style: isDark ? 'DARK' : 'LIGHT' }));
      return true;
    }catch(e){ return false; }
  }

  /* ---- Share (Capacitor Share -> navigator.share -> clipboard copy) ---- */
  async function share(opts){
    const o = opts || {};
    const title = o.title || 'Brainbow';
    const text = o.text || '';
    const url = o.url || '';

    if(isNative && plugins.Share && typeof plugins.Share.share === 'function'){
      try{
        await plugins.Share.share({ title: title, text: text, url: url, dialogTitle: title });
        return { ok: true, method: 'native' };
      }catch(e){
        const msg = String((e && e.message) || '');
        if(/cancel/i.test(msg)) return { ok: false, cancelled: true };
      }
    }

    if(typeof navigator !== 'undefined' && typeof navigator.share === 'function'){
      try{
        const payload = { title: title };
        if(text) payload.text = text;
        if(url) payload.url = url;
        await navigator.share(payload);
        return { ok: true, method: 'web' };
      }catch(e){
        if(e && e.name === 'AbortError') return { ok: false, cancelled: true };
      }
    }

    const combined = [text, url].filter(Boolean).join(' ') || title;
    try{
      if(typeof navigator !== 'undefined' && navigator.clipboard && typeof navigator.clipboard.writeText === 'function'){
        await navigator.clipboard.writeText(combined);
        if(!o.silent) showToast('Copied to clipboard');
        return { ok: true, method: 'clipboard' };
      }
    }catch(e){}

    try{
      if(typeof document !== 'undefined' && document.body){
        const ta = document.createElement('textarea');
        ta.value = combined;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        const copied = document.execCommand && document.execCommand('copy');
        document.body.removeChild(ta);
        if(copied){
          if(!o.silent) showToast('Copied to clipboard');
          return { ok: true, method: 'clipboard' };
        }
      }
    }catch(e){}

    return { ok: false, method: 'none' };
  }

  /* ---- Key-value storage (Capacitor Preferences on native, localStorage on web) ---- */
  const storage = {
    async get(key){
      if(isNative && plugins.Preferences && typeof plugins.Preferences.get === 'function'){
        try{ const r = await plugins.Preferences.get({ key: String(key) }); return r ? r.value : null; }catch(e){}
      }
      try{ return global.localStorage ? global.localStorage.getItem(String(key)) : null; }catch(e){ return null; }
    },
    async set(key, value){
      const val = String(value);
      if(isNative && plugins.Preferences && typeof plugins.Preferences.set === 'function'){
        try{ await plugins.Preferences.set({ key: String(key), value: val }); return true; }catch(e){}
      }
      try{ if(global.localStorage){ global.localStorage.setItem(String(key), val); return true; } }catch(e){}
      return false;
    },
    async remove(key){
      if(isNative && plugins.Preferences && typeof plugins.Preferences.remove === 'function'){
        try{ await plugins.Preferences.remove({ key: String(key) }); return true; }catch(e){}
      }
      try{ if(global.localStorage){ global.localStorage.removeItem(String(key)); return true; } }catch(e){}
      return false;
    }
  };

  /* ---- Billing abstraction (RevenueCat / Capacitor store plugin with demo web fallback) ---- */
  const PLAN_IDS = {
    monthly: 'com.brainbow.plus.monthly',
    annual: 'com.brainbow.plus.annual'
  };
  const PACK_IDS = {
    150: 'com.brainbow.gold.150',
    700: 'com.brainbow.gold.700',
    1600: 'com.brainbow.gold.1600'
  };
  const priceCache = { plans: {}, packs: {} };

  function getStorePlugin(){
    return plugins.Purchases || plugins.NativePurchases || global.BrainbowBilling || null;
  }

  function extractPriceString(prod){
    if(!prod || typeof prod !== 'object') return '';
    return prod.priceString || prod.localizedPrice || (prod.product && (prod.product.priceString || prod.product.localizedPrice)) || '';
  }

  function extractProductId(prod){
    if(!prod || typeof prod !== 'object') return '';
    return prod.identifier || prod.productId || prod.productIdentifier || (prod.product && (prod.product.identifier || prod.product.productId)) || '';
  }

  function fallbackProducts(){
    const plans = {};
    if(typeof PLANS !== 'undefined' && PLANS){
      Object.keys(PLANS).forEach(function(k){
        plans[k] = Object.assign({ id: PLAN_IDS[k] || k }, PLANS[k]);
      });
    }
    const packs = (typeof GOLD_PACKS !== 'undefined' && Array.isArray(GOLD_PACKS))
      ? GOLD_PACKS.map(function(p){ return Object.assign({ id: PACK_IDS[p.gold] || ('gold_' + p.gold) }, p); })
      : [];
    return { plans: plans, packs: packs };
  }

  function cacheStoreProduct(item){
    const id = extractProductId(item);
    const price = extractPriceString(item);
    if(!id || !price) return;
    Object.keys(PLAN_IDS).forEach(function(k){
      if(PLAN_IDS[k] === id) priceCache.plans[k] = price;
    });
    Object.keys(PACK_IDS).forEach(function(g){
      if(PACK_IDS[g] === id) priceCache.packs[String(g)] = price;
    });
  }

  const billing = {
    PLAN_IDS: PLAN_IDS,
    PACK_IDS: PACK_IDS,

    get hasStore(){
      return isNative && !!getStorePlugin();
    },

    getPlanPrice(planKey){
      if(priceCache.plans[planKey]) return priceCache.plans[planKey];
      return (typeof PLANS !== 'undefined' && PLANS && PLANS[planKey]) ? PLANS[planKey].price : '';
    },

    getPackPrice(goldAmount){
      const key = String(goldAmount);
      if(priceCache.packs[key]) return priceCache.packs[key];
      if(typeof GOLD_PACKS !== 'undefined' && Array.isArray(GOLD_PACKS)){
        const found = GOLD_PACKS.find(function(p){ return Number(p.gold) === Number(goldAmount); });
        if(found) return found.price;
      }
      return '';
    },

    async getProducts(){
      const base = fallbackProducts();
      const store = isNative ? getStorePlugin() : null;
      if(!store) return Object.assign(base, { source: 'fallback' });

      try{
        if(typeof store.getOfferings === 'function'){
          const res = await store.getOfferings();
          const current = (res && res.current) || (res && res.offerings && res.offerings.current);
          const pkgs = (current && current.availablePackages) || [];
          pkgs.forEach(function(pkg){
            cacheStoreProduct(pkg);
            if(pkg && pkg.product) cacheStoreProduct(pkg.product);
          });
        }
        if(typeof store.getProducts === 'function'){
          const allIds = Object.values(PLAN_IDS).concat(Object.values(PACK_IDS));
          const res = await store.getProducts({ productIdentifiers: allIds });
          const list = (res && (res.products || res.items)) || (Array.isArray(res) ? res : []);
          list.forEach(cacheStoreProduct);
        }

        Object.keys(base.plans).forEach(function(k){
          if(priceCache.plans[k]) base.plans[k].price = priceCache.plans[k];
        });
        base.packs.forEach(function(p){
          if(priceCache.packs[String(p.gold)]) p.price = priceCache.packs[String(p.gold)];
        });
        return Object.assign(base, { source: 'store' });
      }catch(e){
        return Object.assign(base, { source: 'fallback' });
      }
    },

    async purchasePack(goldAmount){
      const amt = Number(goldAmount);
      const productId = PACK_IDS[amt];
      const store = isNative ? getStorePlugin() : null;

      if(!store || !productId){
        return { ok: true, gold: amt, demo: true };
      }

      try{
        let res = null;
        if(typeof store.purchaseStoreProduct === 'function' && typeof store.getProducts === 'function'){
          const fetched = await store.getProducts({ productIdentifiers: [productId] });
          const prod = fetched && fetched.products && fetched.products[0];
          if(!prod) return { ok: false, error: 'Product unavailable' };
          res = await store.purchaseStoreProduct({ product: prod });
        }else if(typeof store.purchaseProduct === 'function'){
          res = await store.purchaseProduct({ productIdentifier: productId });
        }else{
          return { ok: true, gold: amt, demo: true };
        }
        return { ok: true, gold: amt, demo: false, transaction: res };
      }catch(e){
        if(e && (e.userCancelled || e.code === 1 || e.code === '1' || /cancel/i.test(String(e.message || '')))){
          return { ok: false, cancelled: true };
        }
        return { ok: false, error: (e && e.message) || 'Purchase failed' };
      }
    },

    async purchasePlus(planKey){
      const key = (planKey === 'monthly' || planKey === 'annual') ? planKey : 'annual';
      const productId = PLAN_IDS[key];
      const store = isNative ? getStorePlugin() : null;

      if(!store || !productId){
        return { ok: true, plan: key, demo: true };
      }

      try{
        let res = null;
        if(typeof store.getOfferings === 'function' && typeof store.purchasePackage === 'function'){
          const off = await store.getOfferings();
          const cur = (off && off.current) || (off && off.offerings && off.offerings.current);
          const pkgs = (cur && cur.availablePackages) || [];
          const match = pkgs.find(function(pkg){
            const pid = extractProductId(pkg) || extractProductId(pkg && pkg.product);
            const ptype = String((pkg && pkg.packageType) || '').toLowerCase();
            return pid === productId || ptype === key;
          });
          if(match) res = await store.purchasePackage({ aPackage: match });
        }
        if(!res && typeof store.purchaseStoreProduct === 'function' && typeof store.getProducts === 'function'){
          const fetched = await store.getProducts({ productIdentifiers: [productId] });
          const prod = fetched && fetched.products && fetched.products[0];
          if(!prod) return { ok: false, error: 'Plan unavailable' };
          res = await store.purchaseStoreProduct({ product: prod });
        }else if(!res && typeof store.purchaseProduct === 'function'){
          res = await store.purchaseProduct({ productIdentifier: productId });
        }else if(!res){
          return { ok: true, plan: key, demo: true };
        }
        return { ok: true, plan: key, demo: false, customerInfo: res };
      }catch(e){
        if(e && (e.userCancelled || e.code === 1 || e.code === '1' || /cancel/i.test(String(e.message || '')))){
          return { ok: false, cancelled: true };
        }
        return { ok: false, error: (e && e.message) || 'Subscription failed' };
      }
    },

    async restorePurchases(){
      const store = isNative ? getStorePlugin() : null;
      if(store && typeof store.restorePurchases === 'function'){
        try{
          const res = await store.restorePurchases();
          const info = (res && res.customerInfo) || res || {};
          const active = (info.entitlements && info.entitlements.active) || info.activeEntitlements || {};
          const hasPlus = !!(active.plus || active.premium || Object.keys(active).length > 0 || info.restored === true);
          if(hasPlus){
            if(typeof S !== 'undefined' && S){
              S.premium = true;
              S.updated = Date.now();
              if(typeof save === 'function') save();
              if(typeof syncUp === 'function') syncUp();
            }
            if(typeof closeSheet === 'function') closeSheet();
            if(typeof renderView === 'function') renderView();
            if(typeof renderHeader === 'function') renderHeader();
            showToast('Purchases restored · Brainbow Plus is active');
            return { ok: true, restored: true, demo: false };
          }
          showToast('No previous purchases found');
          return { ok: true, restored: false, demo: false };
        }catch(e){
          showToast('Could not restore purchases right now');
          return { ok: false, restored: false, error: (e && e.message) || 'Restore failed' };
        }
      }

      const activeLocal = !!(typeof S !== 'undefined' && S && S.premium);
      showToast(activeLocal ? 'Brainbow Plus is already active on this device' : 'No previous purchases found on this device');
      return { ok: true, restored: activeLocal, demo: true };
    }
  };

  /* ---- Auth bridge hooks (Apple / Google Sign-In on native, graceful null on web) ---- */
  const auth = {
    isAvailable(provider){
      if(!isNative) return false;
      if(provider === 'apple') return !!(plugins.SignInWithApple || plugins.AppleSignIn);
      if(provider === 'google') return !!(plugins.GoogleAuth || plugins.SocialLogin);
      return false;
    },

    async signInWithApple(){
      if(!isNative) return null;
      const plugin = plugins.SignInWithApple || plugins.AppleSignIn;
      if(!plugin || typeof plugin.authorize !== 'function') return null;
      try{
        const res = await plugin.authorize({ scopes: 'email name' });
        const r = (res && res.response) || res || {};
        return {
          provider: 'apple',
          identityToken: r.identityToken || null,
          authorizationCode: r.authorizationCode || null,
          email: r.email || null,
          fullName: [r.givenName, r.familyName].filter(Boolean).join(' ') || null
        };
      }catch(e){
        return null;
      }
    },

    async signInWithGoogle(){
      if(!isNative) return null;
      const plugin = plugins.GoogleAuth || plugins.SocialLogin;
      if(!plugin) return null;
      try{
        let res = null;
        if(typeof plugin.signIn === 'function'){
          res = await plugin.signIn();
        }else if(typeof plugin.login === 'function'){
          res = await plugin.login({ provider: 'google', options: { scopes: ['email', 'profile'] } });
        }else{
          return null;
        }
        const r = (res && res.result) || res || {};
        const authInfo = r.authentication || {};
        return {
          provider: 'google',
          idToken: authInfo.idToken || r.idToken || null,
          accessToken: authInfo.accessToken || r.accessToken || null,
          email: r.email || (r.profile && r.profile.email) || null,
          name: r.name || (r.profile && r.profile.name) || null
        };
      }catch(e){
        return null;
      }
    }
  };

  /* ---- Android hardware Back button & app backgrounding ---- */
  function bindNativeLifecycle(){
    if(!isNative || !plugins.App || typeof plugins.App.addListener !== 'function') return;

    try{
      plugins.App.addListener('backButton', function(){
        const w = typeof document !== 'undefined' ? document.getElementById('sheetwrap') : null;
        if(w && !w.hidden && !w.classList.contains('closing')){
          if(typeof closeSheet === 'function') closeSheet();
          return;
        }

        const ov = typeof document !== 'undefined' ? document.getElementById('gameovl') : null;
        if(ov && !ov.hidden){
          if(typeof gStage !== 'undefined' && gStage === 'play' && typeof gPaused !== 'undefined' && !gPaused && typeof gPause === 'function'){
            gPause(true);
            return;
          }
          if(typeof closeGame === 'function'){
            closeGame();
            return;
          }
        }

        if(typeof cur !== 'undefined' && cur === 'profile' && typeof avEdit !== 'undefined' && avEdit && typeof avCloseStudio === 'function'){
          avCloseStudio();
          return;
        }

        if(typeof cur !== 'undefined' && cur !== 'daily' && typeof setView === 'function'){
          setView('daily');
          return;
        }

        if(typeof plugins.App.exitApp === 'function') plugins.App.exitApp();
      });

      plugins.App.addListener('appStateChange', function(state){
        if(state && state.isActive === false){
          if(typeof gStage !== 'undefined' && gStage === 'play' && typeof gPaused !== 'undefined' && !gPaused && typeof gPause === 'function'){
            gPause(true);
          }
        }
      });
    }catch(e){}
  }

  /* ---- When a native store plugin is present, route store purchases through NATIVE.billing ---- */
  function bindNativeStoreActions(){
    if(!billing.hasStore) return;
    billing.getProducts().catch(function(){});

    if(typeof ACTIONS === 'undefined') return;
    const origPrem = ACTIONS.startprem;
    const origPack = ACTIONS.demopack;

    if(typeof origPrem === 'function'){
      ACTIONS.startprem = function(d, el){
        if(el) el.disabled = true;
        const plan = (typeof payPlan !== 'undefined' && payPlan) ? payPlan : 'annual';
        billing.purchasePlus(plan).then(function(res){
          if(el && el.isConnected) el.disabled = false;
          if(!res || !res.ok){
            if(res && !res.cancelled) showToast(res.error || 'Could not complete purchase');
            return;
          }
          if(res.demo){ origPrem(d, el); return; }
          if(typeof S !== 'undefined' && S){
            S.premium = true; S.premiumPlan = plan; S.updated = Date.now();
            if(typeof save === 'function') save();
            if(typeof syncUp === 'function') syncUp();
          }
          if(typeof closeSheet === 'function') closeSheet();
          showToast('Welcome to Brainbow Plus');
          if(typeof renderView === 'function') renderView();
          if(typeof renderHeader === 'function') renderHeader();
        });
      };
    }

    if(typeof origPack === 'function'){
      ACTIONS.demopack = function(d, el){
        if(el) el.disabled = true;
        const gold = Number(d && d.k);
        billing.purchasePack(gold).then(function(res){
          if(el && el.isConnected) el.disabled = false;
          if(!res || !res.ok){
            if(res && !res.cancelled) showToast(res.error || 'Could not complete purchase');
            return;
          }
          if(res.demo){ origPack(d, el); return; }
          if(typeof S !== 'undefined' && S){
            S.coins += gold; S.updated = Date.now();
            if(typeof save === 'function') save();
            if(typeof syncUp === 'function') syncUp();
          }
          if(typeof renderHeader === 'function') renderHeader();
          showToast('+' + gold + ' gold added');
          if(typeof cur !== 'undefined' && cur === 'profile' && typeof renderView === 'function') renderView();
        });
      };
    }
  }

  bindNativeLifecycle();
  if(typeof document !== 'undefined'){
    if(document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bindNativeStoreActions);
    else setTimeout(bindNativeStoreActions, 0);
  }

  global.NATIVE = {
    isNative: isNative,
    platform: platform,
    haptic: haptic,
    setStatusBarTheme: setStatusBarTheme,
    share: share,
    storage: storage,
    billing: billing,
    auth: auth
  };
})(typeof window !== 'undefined' ? window : globalThis);
