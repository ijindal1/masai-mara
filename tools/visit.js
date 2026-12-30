// Inlined only by the website build. No access to the journal, the album,
// location coordinates, account identifiers or persistent browser storage.
(() => {
  try {
    const params = new URLSearchParams(location.search);
    const qa = params.get('mara_check') === '1';
    if (location.protocol === 'file:' ||
        (location.hostname !== 'ishita.space' && !qa) ||
        navigator.globalPrivacyControl || navigator.doNotTrack === '1' ||
        params.get('analytics') === 'off' ||
        (!qa && (navigator.webdriver || /bot\b|crawler|spider|HeadlessChrome|preview\b/i.test(navigator.userAgent)))) return;

    function channel() {
      const tag = (params.get('utm_source') || params.get('ref') || '').toLowerCase();
      if (['x', 'twitter', 't.co'].includes(tag)) return 'X';
      if (['yc', 'astra-games', 'ycombinator'].includes(tag)) return 'YC';
      if (tag === 'linkedin') return 'LinkedIn';
      if (tag === 'instagram') return 'Instagram';
      let host;
      try { host = new URL(document.referrer).hostname.toLowerCase(); } catch { return 'Direct / unknown'; }
      const from = domain => host === domain || host.endsWith('.' + domain);
      if (from('ycombinator.com')) return 'YC';
      if (from('x.com') || from('twitter.com') || from('t.co')) return 'X';
      if (from('linkedin.com') || from('lnkd.in')) return 'LinkedIn';
      if (from('instagram.com')) return 'Instagram';
      if (from('ishita.space')) return 'Website';
      return 'Other';
    }

    // One ephemeral key per page load. Each request is a cumulative snapshot.
    // A retry, a late packet, or two end-of-page callbacks cannot add a play.
    const data = {
      v: 1, id: crypto.randomUUID(), source: channel(), qa: +qa,
      ready: 0, failed: 0, entry: 'none', seconds: 0, lenses: 0, spotted: 0,
      photos: 0, night: 0, balloon: 0, river: 0, crossing: 0
    };
    let opened = false, entered = false, lastBody = '', version = 0;
    let active = 0, next = 15, timer, retry, retries = 0, stopped = false;
    let interacted = false, route = 'explore', glassesUp = false;
    const supported = new Set(['begin', 'resume', 'scene', 'explore']);
    let pendingPhotos = 0;
    let lastInput = 0, lastFrame = null;
    function send() {
      clearTimeout(timer); timer = undefined;
      if (stopped || !opened) return;
      const body = JSON.stringify(data);
      if (body === lastBody) return;
      lastBody = body;
      const sent = ++version;
      function lost() {
        if (sent !== version) return;
        lastBody = '';
        if (retries < 3 && !document.hidden) {
          clearTimeout(retry);
          retry = setTimeout(send, 3000 * (2 ** retries++));
        }
      }
      try {
        fetch('/api/mara/visit', {
          method: 'POST', headers: {'Content-Type':'application/json'}, body,
          credentials: 'omit', referrerPolicy: 'origin', mode: 'same-origin',
          keepalive: true, cache: 'no-store'
        }).then(r => {
          // A previous Pages Function accepts only the original entry names.
          // Fall back to 'scene' until the endpoint acknowledges a new category.
          if (r.ok && r.headers?.get('X-Mara-Hunt-Entry') === '1') supported.add('hunt');
          if (r.ok && r.headers?.get('X-Mara-Elephant-Entry') === '1') supported.add('elephants');
          if (r.ok && r.headers?.get('X-Mara-Wildlife-Entry') === '1') supported.add('wildlife');
          if (r.ok && r.headers?.get('X-Mara-River-Entries') === '1') supported.add('river-photo').add('river-link');
          if (sent !== version) return;
          if (r.status >= 500) lost();
          else if (!r.ok) stopped = true;
          else retries = 0;
        }, lost);
      } catch { lost(); }
    }
    function schedule() {
      if (timer === undefined && !stopped) timer = setTimeout(send, 900);
    }
    function open() {
      if (!opened && !document.hidden && !document.prerendering) {
        opened = true;
        send();
      }
    }
    function leave() { lastFrame = null; send(); }
    function action(e) {
      if (!e.isTrusted || document.hidden) return;
      interacted = true;
      lastInput = performance.now();
      if (!entered && e.type === 'click') {
        const id = e.target.closest?.('button')?.id;
        if (id === 'arrival') route = 'begin';
        else if (id === 'continueStay') route = 'resume';
        else if (id === 'stepIn') route = 'scene';
      }
    }
    for (const evt of ['pointerdown','keydown','touchstart','wheel','click']) {
      addEventListener(evt, action, {passive:true, capture:true});
    }
    addEventListener('pagehide', leave);
    addEventListener('online', () => { retries = 0; send(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden) leave(); else open(); });
    document.addEventListener('prerenderingchange', open);
    open();
    window.maraVisit = {
      ready() { data.ready = 1; schedule(); },
      failed() { data.failed = 1; lastFrame = null; send(); },
      pause() { lastFrame = null; },
      hunt() {
        if (!entered) route = 'hunt';
      },
      elephants() {
        if (!entered) route = 'elephants';
      },
      wildlife() {
        if (!entered) route = 'wildlife';
      },
      riverPhoto(fromLink) {
        if (!entered) route = fromLink === true ? 'river-link' : 'river-photo';
      },
      photo() {
        // The first action on a reopened still can itself be a shutter press.
        // Never send that count until the first interactive frame.
        if (entered) { data.photos = Math.min(9999, data.photos + 1); schedule(); }
        else if (interacted && data.ready && !document.hidden) pendingPhotos = Math.min(9999, pendingPhotos + 1);
      },
      frame(lens, spotted, night, balloon, river, crossing) {
        if (!interacted || !data.ready || document.hidden || stopped) return;
        const now = performance.now();
        const start = !entered;
        if (start) {
          entered = true;
          data.entry = supported.has(route) ? route : 'scene';
          data.photos = pendingPhotos;
        }
        // Called only from a rendered, in-game frame. Do not charge a player
        // for inactive tabs, blocking dialogs, freezes or a forgotten window.
        if (lastFrame !== null && now - lastFrame < 2000 && now - lastInput < 180000) {
          active += Math.max(0, now - lastFrame);
          data.seconds = Math.min(86400, Math.floor(active / 1000));
        }
        lastFrame = now;
        if (lens && !glassesUp) { data.lenses = Math.min(9999, data.lenses + 1); schedule(); }
        glassesUp = lens;
        if (lens && spotted && !data.spotted) { data.spotted = 1; schedule(); }
        if (night && !data.night) { data.night = 1; schedule(); }
        if (balloon && !data.balloon) { data.balloon = 1; schedule(); }
        if (river && !data.river) { data.river = 1; schedule(); }
        if (crossing && !data.crossing) { data.crossing = data.river = 1; schedule(); }
        if (start || data.seconds >= next) {
          if (!start) next = next < 60 ? next * 2 : next + 60;
          send();
        }
      }
    };
  } catch { /* Statistics must never interfere with the safari. */ }
})();
