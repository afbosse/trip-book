/* Trip book: screens and storage.
   Inside Claude it saves to the artifact's database and can read Gmail; anywhere else
   (for example GitHub Pages) it saves in this browser only. */
{
  const T = window.TB;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => [...(r || document).querySelectorAll(s)];
  const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const safeUrl = u => (/^https:\/\//i.test(String(u || '')) ? String(u) : '');
  const COLS = ['trips', 'items', 'packing', 'templates', 'prefs', 'ideas'];
  const S = { trips: new Map(), items: new Map(), packing: new Map(), templates: new Map(), prefs: new Map(), ideas: new Map() };
  const st = { route: { view: 'home' }, tab: 'plan', mode: '', live: new Set(), stale: false, error: '', h12: false, scrollToday: false };
  const caps = { mcp: null, sample: null, search: null };
  const dlg = $('#dlg'), dlgIn = $('#dlg-in');
  let store = null, cur = location.hash.slice(1), edit = null, imp = null, idea = null;
  try { st.h12 = localStorage.getItem('tb:h12') === '1'; } catch (e) { /* no storage */ }

  /* ---------- icons (Material Icons paths, Apache 2.0) ---------- */
  const P = {
    flight: 'M21 16v-2l-8-5V3.5c0-.83-.67-1.5-1.5-1.5S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z',
    hotel: 'M7 13c1.66 0 3-1.34 3-3S8.66 7 7 7s-3 1.34-3 3 1.34 3 3 3zm12-6h-8v7H3V5H1v15h2v-3h18v3h2v-9c0-2.21-1.79-4-4-4z',
    car: 'M18.92 6.01C18.72 5.42 18.16 5 17.5 5h-11c-.66 0-1.21.42-1.42 1.01L3 12v8c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h12v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-8l-2.08-5.99zM6.5 16c-.83 0-1.5-.67-1.5-1.5S5.67 13 6.5 13s1.5.67 1.5 1.5S7.33 16 6.5 16zm11 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zM5 11l1.5-4.5h11L19 11H5z',
    train: 'M12 2c-4 0-8 .5-8 4v9.5C4 17.43 5.57 19 7.5 19L6 20.5v.5h2.23l2-2H14l2 2h2v-.5L16.5 19c1.93 0 3.5-1.57 3.5-3.5V6c0-3.5-3.58-4-8-4zM7.5 17c-.83 0-1.5-.67-1.5-1.5S6.67 14 7.5 14s1.5.67 1.5 1.5S8.33 17 7.5 17zm3.5-7H6V6h5v4zm2 0V6h5v4h-5zm3.5 7c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5z',
    bus: 'M4 16c0 .88.39 1.67 1 2.22V20c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h8v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1.78c.61-.55 1-1.34 1-2.22V6c0-3.5-3.58-4-8-4s-8 .5-8 4v10zm3.5 1c-.83 0-1.5-.67-1.5-1.5S6.67 14 7.5 14s1.5.67 1.5 1.5S8.33 17 7.5 17zm9 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm1.5-6H6V6h12v5z',
    ferry: 'M20 21c-1.39 0-2.78-.47-4-1.32-2.44 1.71-5.56 1.71-8 0C6.78 20.53 5.39 21 4 21H2v2h2c1.38 0 2.74-.35 4-.99 2.52 1.29 5.48 1.29 8 0 1.26.65 2.62.99 4 .99h2v-2h-2zM3.95 19H4c1.6 0 3.02-.88 4-2 .98 1.12 2.4 2 4 2s3.02-.88 4-2c.98 1.12 2.4 2 4 2h.05l1.89-6.68c.08-.26.06-.54-.06-.78s-.34-.42-.6-.5L20 10.62V6c0-1.1-.9-2-2-2h-3V1H9v3H6c-1.1 0-2 .9-2 2v4.62l-1.29.42c-.26.08-.48.26-.6.5s-.15.52-.06.78L3.95 19zM6 6h12v3.97L12 8 6 9.97V6z',
    activity: 'M22 10V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v4a2 2 0 0 1 0 4v4a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-4a2 2 0 0 1 0-4z',
    restaurant: 'M11 9H9V2H7v7H5V2H3v7c0 2.12 1.66 3.84 3.75 3.97V22h2.5v-9.03C11.34 12.84 13 11.12 13 9V2h-2v7zm5-3v8h2.5v8H21V2c-2.76 0-5 2.24-5 4z',
    meeting: 'M20 6h-4V4c0-1.11-.89-2-2-2h-4c-1.11 0-2 .89-2 2v2H4c-1.11 0-1.99.89-1.99 2L2 19c0 1.11.89 2 2 2h16c1.11 0 2-.89 2-2V8c0-1.11-.89-2-2-2zm-6 0h-4V4h4v2z',
    other: 'M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z',
    gear: 'M19.14 12.94c.04-.3.06-.61.06-.94 0-.32-.02-.64-.07-.94l2.03-1.58a.49.49 0 0 0 .12-.61l-1.92-3.32a.488.488 0 0 0-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54a.484.484 0 0 0-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.57-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.09.63-.09.94s.02.64.07.94l-2.03 1.58a.49.49 0 0 0-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z',
    plus: 'M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z',
    search: 'M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z',
  };
  const icon = k => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${P[k] || P.other}"/></svg>`;

  /* ---------- small helpers ---------- */
  const tm = t => T.fmtTime(t, st.h12);
  const when = dt => (dt ? T.fmtDay(dt.slice(0, 10)) + (dt.length > 10 ? ' · ' + tm(dt.slice(11, 16)) : '') : '');
  const tripItems = id => [...S.items.values()].filter(i => i.tripId === id).sort(T.byStart);
  const tripPack = id => [...S.packing.values()].filter(p => p.tripId === id).sort((a, b) => (a.order || 0) - (b.order || 0));
  const tripsLive = () => st.mode === 'local' || st.live.has('trips');
  function buffers() {
    const b = Object.assign({}, T.DEFAULT_BUFFERS);
    const p = S.prefs.get('buffers') || {};
    for (const k of Object.keys(b)) { const v = Number(p[k]); if (Number.isFinite(v) && v >= 0 && v <= 600) b[k] = Math.round(v); }
    return b;
  }
  const gapText = g => g.status === 'overlap'
    ? 'Overlaps ' + g.prev.item.title + ' by ' + T.fmtDur(g.gap)
    : g.status === 'tight'
      ? 'Tight: ' + T.fmtDur(g.gap) + ' after ' + g.prev.item.title + (g.prev.est ? ' (estimated end)' : '') + ', plan for ' + T.fmtDur(g.need)
      : (g.gap >= 180 ? T.fmtDur(g.gap) + ' free' : T.fmtDur(g.gap) + ' buffer') + (g.prev.est ? ' (estimated)' : '');
  const relDay = d => { const t = T.localToday(); return d === t ? 'Today' : d === T.addDays(t, 1) ? 'Tomorrow' : T.fmtDay(d); };

  function pool(tasks, n) {
    let i = 0;
    const run = async () => { while (i < tasks.length) { const k = i++; try { await tasks[k](); } catch (e) { /* each task reports its own error */ } } };
    return Promise.all(Array.from({ length: Math.min(n || 4, tasks.length) }, run));
  }

  /* ---------- storage ---------- */
  function localStore() {
    const KEY = 'tripbook:v1';
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || '{}');
      for (const c of COLS) for (const [id, d] of Object.entries(raw[c] || {})) S[c].set(id, Object.assign({}, d, { id }));
    } catch (e) { /* start empty */ }
    let warned = false;
    const save = () => {
      try {
        const o = {};
        for (const c of COLS) { o[c] = {}; for (const [id, d] of S[c]) { const r = Object.assign({}, d); delete r.id; o[c][id] = r; } }
        localStorage.setItem(KEY, JSON.stringify(o));
      } catch (e) { if (!warned) { warned = true; toast("This browser won't keep your changes. Copy a backup from Settings."); } }
    };
    return {
      put: async (c, id, d) => { S[c].set(id, Object.assign({}, d, { id })); save(); schedule(); },
      del: async (c, id) => { S[c].delete(id); save(); schedule(); },
    };
  }

  function dbStore(db) {
    const q = new Map();
    const seq = (k, fn) => { const p = (q.get(k) || Promise.resolve()).then(fn); q.set(k, p.catch(() => {})); return p; };
    const twice = fn => fn().catch(e => (e && e.code === 'unavailable' ? new Promise(r => setTimeout(r, 700 + Math.random() * 900)).then(fn) : Promise.reject(e)));
    const clean = d => { const r = JSON.parse(JSON.stringify(d)); delete r.id; return r; };
    const fail = (c, e) => {
      const code = e && e.code;
      toast(code === 'quota_exceeded' ? 'Storage is full: delete old trips to save more.' : code === 'invalid_argument' ? "That change couldn't be saved." : "Couldn't save. Check your connection and try again.");
      db.collection(c).get().then(snap => { S[c] = new Map(snap.docs.map(d => [d.id, Object.assign({}, d.data(), { id: d.id })])); schedule(); }).catch(() => {});
    };
    const timer = setTimeout(() => { if (st.live.size < COLS.length) { st.stale = true; schedule(); } }, 10000);
    for (const c of COLS) {
      db.collection(c).onSnapshot(snap => {
        S[c] = new Map(snap.docs.map(d => [d.id, Object.assign({}, d.data(), { id: d.id })]));
        if (!snap.metadata.fromCache) st.live.add(c);
        if (st.live.size === COLS.length) { clearTimeout(timer); st.stale = false; }
        schedule();
      }, e => {
        clearTimeout(timer);
        st.error = e && e.code === 'revoked' ? 'Your saved trips are no longer reachable in this view.' : "Your saved trips couldn't be loaded. Reopen the page to try again.";
        schedule();
      });
    }
    return {
      put: (c, id, d) => { S[c].set(id, Object.assign({}, d, { id })); schedule(); return seq(c + '/' + id, () => twice(() => db.collection(c).doc(id).set(clean(d)))).catch(e => fail(c, e)); },
      del: (c, id) => { S[c].delete(id); schedule(); return seq(c + '/' + id, () => twice(() => db.collection(c).doc(id).delete())).catch(e => fail(c, e)); },
    };
  }

  async function init() {
    if (!(window.claude && typeof window.claude.use === 'function')) {
      st.mode = 'local';
      store = localStore();
      render();
      return;
    }
    st.mode = 'db';
    const slow = setTimeout(() => { if (!store) { st.stale = true; schedule(); } }, 10000);
    const db = await window.claude.use('db').catch(() => null);
    clearTimeout(slow);
    if (!db) { st.error = "Your saved trips can't be reached in this view."; render(); return; }
    st.stale = false;
    store = dbStore(db);
    window.claude.use('mcp').then(m => { caps.mcp = m; }).catch(() => {});
    window.claude.use('sample').then(s => { caps.sample = s; if (s && s.limits) s.limits().then(l => { caps.search = !!(l && l.webSearch); }).catch(() => { caps.search = false; }); }).catch(() => {});
    render();
  }

  /* ---------- routing ---------- */
  function parseRoute(h) {
    const m = /^trip-([a-z0-9]+)(?:-(plan|timeline|bookings|packing))?$/.exec(h || '');
    return m ? { view: 'trip', id: m[1], tab: m[2] || 'plan' } : { view: 'home' };
  }
  function onRoute() {
    const r = parseRoute(cur);
    const entering = r.view === 'trip' && (st.route.view !== 'trip' || st.route.id !== r.id);
    const leaving = r.view !== st.route.view || entering;
    st.route = r;
    if (r.view === 'trip') st.tab = r.tab;
    render();
    if (leaving) window.scrollTo(0, 0);
    if (entering) { st.scrollToday = true; afterRender(); }
  }
  function go(h) {
    cur = h;
    try { if (location.hash.slice(1) !== h) location.hash = h; } catch (e) { /* routing still works in memory */ }
    onRoute();
  }
  addEventListener('hashchange', () => { const h = location.hash.slice(1); if (h !== cur) { cur = h; onRoute(); } });

  /* ---------- rendering ---------- */
  let raf = 0;
  function schedule() { if (!raf) raf = requestAnimationFrame(() => { raf = 0; render(); }); }
  function render() {
    const main = $('#main');
    const a = document.activeElement;
    const fid = a && main.contains(a) ? a.id : '';
    const keep = {};
    $$('[data-keep]', main).forEach(e => { keep[e.id] = e.value; });
    let selS = null, selE = null;
    try { if (fid && a.setSelectionRange) { selS = a.selectionStart; selE = a.selectionEnd; } } catch (e) { /* not a text field */ }
    try {
      main.innerHTML = st.route.view === 'trip' ? tripView() : homeView();
    } catch (e) {
      main.innerHTML = '<div class="wrap"><p class="note">Something went wrong drawing this screen. Go back to <a href="#trips">all trips</a>.</p></div>';
      console.error(e);
    }
    for (const [id, v] of Object.entries(keep)) { const e = document.getElementById(id); if (e) e.value = v; }
    if (fid) {
      const e = document.getElementById(fid);
      if (e) { e.focus({ preventScroll: true }); try { if (selS != null) e.setSelectionRange(selS, selE); } catch (x) { /* ignore */ } }
    }
    afterRender();
  }
  function afterRender() {
    if (!st.scrollToday || st.route.view !== 'trip') return;
    if (!S.trips.has(st.route.id)) return; // wait for the data
    st.scrollToday = false;
    const el = st.tab === 'plan' && document.getElementById('day-' + T.localToday());
    if (el) el.scrollIntoView({ block: 'start' });
  }

  function notice() {
    if (st.error) return `<p class="note warn" role="alert">${esc(st.error)}</p>`;
    if (st.stale) return `<p class="note">Can't reach your saved trips yet${S.trips.size ? ': what you see may be out of date' : ''}. Check your connection.</p>`;
    return '';
  }

  /* ----- home ----- */
  const TAG_SVG = `<svg class="tag" viewBox="0 0 260 170" aria-hidden="true"><path d="M44 40 C14 34 6 70 30 84" fill="none" stroke="var(--ink)" stroke-width="3" stroke-linecap="round"/><path d="M78 26h150a12 12 0 0 1 12 12v94a12 12 0 0 1-12 12H78l-44-59z" fill="var(--or)"/><path d="M78 144l-44-59 44-59" fill="none" stroke="rgba(0,0,0,.12)" stroke-width="6"/><circle cx="62" cy="85" r="9" fill="var(--bg)" stroke="var(--ink)" stroke-width="3"/><rect x="98" y="50" width="122" height="70" rx="6" fill="var(--card)"/><rect x="112" y="66" width="70" height="8" rx="4" fill="var(--line)"/><rect x="112" y="82" width="94" height="8" rx="4" fill="var(--line)"/><rect x="112" y="98" width="52" height="8" rx="4" fill="var(--line)"/></svg>`;

  function homeView() {
    const today = T.localToday();
    const trips = T.sortTrips([...S.trips.values()], today);
    const loading = !trips.length && !tripsLive() && !st.error;
    const hero = trips.find(t => ['active', 'upcoming'].includes(T.tripStatus(t, today).phase));
    const rest = trips.filter(t => t !== hero);
    const current = rest.filter(t => T.tripStatus(t, today).phase !== 'past');
    const past = rest.filter(t => T.tripStatus(t, today).phase === 'past');
    let body;
    if (loading) body = '<p class="note">Loading your trips…</p>';
    else if (!trips.length) {
      body = `<div class="empty">${TAG_SVG}<h2>No trips yet</h2><p>Create a trip, then add flights, hotels and plans, or import them from a file${st.mode === 'db' ? ' or your Gmail' : ''}.</p><div class="row-c"><button class="pri" data-a="newtrip">New trip</button><button class="sm" data-a="import">Import</button></div></div>`;
    } else {
      body = (current.length ? `<h2 class="gh">${hero ? 'Later' : 'Trips'}</h2><div class="list">${current.map(tripCard).join('')}</div>` : '') +
        (past.length ? `<details class="past"><summary>Past trips <span>${past.length}</span></summary><div class="list">${past.map(tripCard).join('')}</div></details>` : '');
      if (!current.length && !past.length) body = '<p class="note">Only one trip so far. Add another with New trip.</p>';
    }
    return `<header class="band"><div class="wrap">
      <div class="bar"><h1>Trips</h1><span class="sp"></span>
        <button class="tb" data-a="import">Import</button>
        <button class="tb ic-only" data-a="settings" aria-label="Settings">${icon('gear')}</button>
        <button class="tb dark" data-a="newtrip">New trip</button></div>
      ${hero ? heroCard(hero, today) : ''}
    </div></header>
    <div class="wrap">${notice()}${body}</div>`;
  }

  function heroCard(t, today) {
    const s = T.tripStatus(t, today);
    const items = tripItems(t.id);
    const { days } = T.buildDays(t, items);
    const nx = s.phase === 'active' ? T.nextUp(days, T.localNow()) : (days.find(d => d.events.length) || { events: [] }).events[0];
    const big = s.phase === 'active' ? `Day ${s.k}<small>of ${s.tot}</small>` : `${s.n}<small>${s.n === 1 ? 'day to go' : 'days to go'}</small>`;
    return `<button class="hero" data-a="open" data-id="${esc(t.id)}">
      <span class="hero-k">${s.phase === 'active' ? 'On the road' : 'Next trip'}</span>
      <span class="hero-n">${esc(t.name)}</span>
      <span class="hero-m">${esc(t.destination)}${t.destination && t.start ? ' · ' : ''}<span class="nw">${esc(T.fmtRange(t.start, t.end))}</span></span>
      <span class="hero-big">${big}</span>
      ${nx ? `<span class="hero-next">${s.phase === 'active' ? 'Next' : 'First'}: ${esc((nx.label ? nx.label + ' · ' : '') + nx.item.title)} <span class="mut">${esc(relDay(nx.date) + (nx.time ? ' · ' + tm(nx.time) : ''))}</span></span>` : `<span class="hero-next mut">${items.length ? '' : 'No bookings yet: open the trip to add some.'}</span>`}
    </button>`;
  }

  function tripCard(t) {
    const s = T.tripStatus(t, T.localToday());
    const p = (t.start || '').split('-');
    const mon = p.length === 3 ? ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+p[1] - 1] : '';
    return `<button class="trip" data-a="open" data-id="${esc(t.id)}">
      <span class="trip-d">${mon ? `<b>${mon}</b><i>${+p[2]}</i>` : '<b>No</b><b>date</b>'}</span>
      <span class="trip-t"><b>${esc(t.name)}</b><small>${esc([t.destination, T.fmtRange(t.start, t.end)].filter(Boolean).join(' · '))}</small></span>
      <span class="trip-s">${esc(s.label)}</span>
    </button>`;
  }

  /* ----- trip ----- */
  function tripView() {
    const t = S.trips.get(st.route.id);
    if (!t) {
      const msg = tripsLive() || st.error ? '<p class="note">This trip no longer exists. It may have been deleted.</p>' : '<p class="note">Loading…</p>';
      return `<header class="band"><div class="wrap"><div class="bar"><button class="tb back" data-a="home">‹ Trips</button></div><h1>${tripsLive() ? 'Trip not found' : 'Trip'}</h1></div></header><div class="wrap">${notice()}${msg}</div>`;
    }
    const items = tripItems(t.id);
    const pack = tripPack(t.id);
    const done = pack.filter(p => p.done).length;
    const s = T.tripStatus(t, T.localToday());
    const tab = st.tab;
    const tabs = [['plan', 'Plan', ''], ['timeline', 'Timeline', ''], ['bookings', 'Bookings', items.length || ''], ['packing', 'Packing', pack.length ? done + '/' + pack.length : '']];
    const panel = tab === 'bookings' ? bookingsTab(t, items) : tab === 'packing' ? packingTab(t, pack) : tab === 'timeline' ? timelineTab(t, items) : planTab(t, items);
    return `<header class="band"><div class="wrap">
      <div class="bar"><button class="tb back" data-a="home">‹ Trips</button><span class="sp"></span>
        <button class="tb" data-a="import">Import</button><button class="tb" data-a="edittrip">Edit</button></div>
      <h1>${esc(t.name)}</h1>
      <p class="sub">${esc([t.destination, T.fmtRange(t.start, t.end)].filter(Boolean).join(' · '))}<b class="pill">${esc(s.label)}</b></p>
      ${t.notes ? `<p class="tnotes">${esc(t.notes)}</p>` : ''}
    </div></header>
    <nav class="tabs" aria-label="Trip sections"><div class="wrap tabrow" role="tablist">
      ${tabs.map(([k, l, n]) => `<button role="tab" id="tab-${k}" aria-selected="${tab === k}" data-a="tab" data-tab="${k}">${l}${n !== '' ? ` <small>${n}</small>` : ''}</button>`).join('')}
    </div></nav>
    <div class="wrap" id="panel" role="tabpanel" aria-labelledby="tab-${tab}">${notice()}${panel}</div>
    ${tab !== 'packing' ? `<button class="fab" data-a="additem">${icon('plus')}Add</button>` : ''}`;
  }

  function emptyTrip() {
    const gm = st.mode === 'db';
    return `<div class="empty">${TAG_SVG}<h2>Nothing booked yet</h2><p>Add flights, hotels, car rentals and plans one by one, or import them${gm ? ' from your Gmail or' : ''} from a file.</p><div class="row-c"><button class="pri" data-a="additem">Add a booking</button><button class="sm" data-a="import">Import</button></div></div>`;
  }

  function planTab(t, items) {
    if (!items.length) return emptyTrip();
    const { days, unscheduled } = T.buildDays(t, items);
    const today = T.localToday(), now = T.localNow();
    let h = '';
    if (T.tripStatus(t, today).phase === 'active') {
      const nx = T.nextUp(days, now);
      if (nx) {
        const it = nx.item;
        h += `<button class="next" data-a="detail" data-id="${esc(it.id)}"><span class="next-k">Next up · ${esc(relDay(nx.date))}${nx.time ? ' · ' + esc(tm(nx.time)) : ''}</span>
          <span class="next-t">${icon(it.type)}<b>${esc((nx.label ? nx.label + ' · ' : '') + it.title)}</b></span>
          ${it.confirmation ? `<span class="next-c">Confirmation <b>${esc(it.confirmation)}</b></span>` : ''}
          ${it.address ? `<span class="next-a">${esc(it.address)}</span>` : ''}</button>`;
      }
    }
    const B = buffers();
    h += days.map(d => {
      const isToday = d.date === today;
      const nights = d.nights.filter(n => n.start.slice(0, 10) !== d.date);
      const ahead = d.inTrip && d.date >= today;
      // warnings for tight or overlapping connections, shown above the later event
      const warn = new Map();
      for (const g of T.gapsFor(T.daySegments(items, d.date).segs, B)) if (g.status !== 'ok') warn.set(g.next.item.id + ':' + g.next.kind, g);
      // empty lunch and dinner slots, placed by time among the events
      const rows = d.events.map(e => ({ time: e.time, html: (warn.has(e.item.id + ':' + e.kind) ? `<p class="gwarn">${esc(gapText(warn.get(e.item.id + ':' + e.kind)))}</p>` : '') + evRow(e, T.evKey(e) < now) }));
      if (ahead && t.meals !== false) {
        for (const m of T.missingMeals(d.events.map(e => e.item).filter(i => (i.start || '').slice(0, 10) === d.date))) {
          const mm = T.MEALS[m];
          if (d.date + 'T' + mm.start < now) continue;
          rows.push({ time: mm.start, slot: true, html: `<div class="slotrow"><button class="ev slot" data-a="addmeal" data-date="${d.date}" data-meal="${m}"><span class="tm">${esc(tm(mm.start))}</span><span class="ic">${icon('restaurant')}</span><span class="tx"><b>${mm.label}</b><small>${S.ideas.has(ideaKey(t.id, d.date, m)) ? 'Ideas saved' : 'Add a restaurant'}</small></span></button><button class="ideas" data-a="ideas" data-date="${d.date}" data-meal="${m}" aria-label="${mm.label} ideas for ${esc(T.fmtDay(d.date))}">${icon('search')}Ideas</button></div>` });
        }
      }
      rows.sort((a, b) => (a.time || '').localeCompare(b.time || ''));
      return `<section class="day${isToday ? ' today' : ''}${d.inTrip ? '' : ' out'}" id="day-${d.date}">
        <div class="dh"><b>${T.fmtDay(d.date)}</b>${d.inTrip && d.idx > 0 ? `<span>Day ${d.idx}</span>` : d.inTrip ? '' : '<span>Outside trip dates</span>'}${isToday ? '<em>Today</em>' : ''}</div>
        ${nights.map(n => `<p class="night">${icon('hotel')}Staying at ${esc(n.title)}</p>`).join('')}
        ${rows.length ? rows.map(r => r.html).join('') : '<p class="free">Nothing planned</p>'}
        ${ahead ? `<button class="addact" data-a="addact" data-date="${d.date}">${icon('plus')}Add activity</button>` : ''}
      </section>`;
    }).join('');
    if (unscheduled.length) h += `<section class="day"><div class="dh"><b>No date yet</b></div>${unscheduled.map(i => evRow({ item: i, time: '', label: '', kind: 'single', plus: 0 }, false)).join('')}</section>`;
    return h;
  }

  function evRow(e, past) {
    const it = e.item;
    const tr = T.TRANSPORT.includes(it.type);
    const sub = [];
    if (tr) {
      if (it.from && it.to && !/→/.test(it.title)) sub.push(it.from + ' → ' + it.to);
      if (it.end && it.end.length > 10 && e.kind === 'single') sub.push('arrives ' + tm(it.end.slice(11, 16)) + (e.plus ? ' (+' + e.plus + ')' : ''));
      if (it.details) sub.push(it.details);
    } else if (e.kind === 'start' && it.type === 'hotel') {
      const n = T.diffDays(it.start.slice(0, 10), it.end.slice(0, 10));
      sub.push(n + (n === 1 ? ' night' : ' nights'));
      if (it.address) sub.push(it.address);
    } else {
      if (it.address) sub.push(it.address);
      if (it.details && e.kind !== 'end') sub.push(it.details);
    }
    const time = e.time ? tm(e.time) : it.start ? 'Any time' : '';
    return `<button class="ev${past ? ' past' : ''}" data-a="detail" data-id="${esc(it.id)}">
      <span class="tm">${esc(time)}</span><span class="ic">${icon(it.type)}</span>
      <span class="tx"><b>${esc((e.label ? e.label + ' · ' : '') + it.title)}</b>${sub.length ? `<small>${esc(sub.join(' · '))}</small>` : ''}</span>
    </button>`;
  }

  /* ----- timeline (Gantt) ----- */
  const KIND = it => (T.TRANSPORT.includes(it.type) ? 'k-tr' : it.type === 'car' ? 'k-car' : it.type === 'restaurant' ? 'k-meal' : 'k-plan');
  const axisLab = m => { const h = Math.floor(m / 60) % 24; return st.h12 ? (h % 12 || 12) + (h < 12 ? 'a' : 'p') : String(h).padStart(2, '0'); };
  const hm = m => tm(String(Math.floor(m / 60) % 24).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'));
  function timelineTab(t, items) {
    if (!items.length) return emptyTrip();
    const B = buffers();
    const dates = new Set(T.buildDays(t, items).days.map(d => d.date));
    for (const i of items) { const ed = (i.end || '').slice(0, 10); if (T.isDate(ed) && (i.end || '').length > 10 && dates.size && ed <= T.addDays([...dates].sort().pop(), 1)) dates.add(ed); }
    const today = T.localToday();
    let tight = 0, over = 0;
    // one time axis for the whole trip so days can be compared: 06:00-23:00, widened to fit
    const all = [...dates].sort().map(date => [date, T.daySegments(items, date)]);
    const flat = all.flatMap(([, x]) => x.segs);
    const span = flat.length ? [Math.max(0, Math.min(360, Math.floor(Math.min(...flat.map(x => x.s)) / 60) * 60)), Math.min(1440, Math.max(1380, Math.ceil(Math.max(...flat.map(x => x.e)) / 60) * 60))] : [360, 1380];
    const html = all.map(([date, { segs, anytime }]) => {
      const gaps = T.gapsFor(segs, B);
      tight += gaps.filter(g => g.status === 'tight').length;
      over += gaps.filter(g => g.status === 'overlap').length;
      const idx = T.isDate(t.start) ? T.diffDays(t.start, date) + 1 : 0;
      const inTrip = (!t.start || date >= t.start) && (!t.end || date <= t.end);
      return `<section class="day gday" id="tl-${date}">
        <div class="dh"><b>${T.fmtDay(date)}</b>${inTrip && idx > 0 ? `<span>Day ${idx}</span>` : ''}${date === today ? '<em>Today</em>' : ''}</div>
        ${segs.length ? gantt(segs, gaps, date === today, span) : '<p class="free">Nothing with a time</p>'}
        ${anytime.length ? `<p class="night">Any time: ${esc(anytime.map(i => i.title).join(', '))}</p>` : ''}
      </section>`;
    }).join('');
    const sum = tight || over
      ? `<p class="note warn">${[over ? over + (over === 1 ? ' overlap' : ' overlaps') : '', tight ? tight + (tight === 1 ? ' tight connection' : ' tight connections') : ''].filter(Boolean).join(' · ')}</p>`
      : '<p class="note">Every connection has at least the buffer you set.</p>';
    return `<div class="gsum">${sum}<p class="hint">Minimum buffers: ${T.fmtDur(B.beforeFlight)} before a flight, ${T.fmtDur(B.afterFlight)} after landing, ${T.fmtDur(B.beforeGround)} before a train, bus or ferry, ${T.fmtDur(B.between)} between anything else. Striped bars have an estimated end. <button class="lnk" data-a="bufrules">Change</button></p></div>${html}`;
  }
  function gantt(segs, gaps, isToday, span) {
    const [lo, hi] = span;
    const pc = m => ((Math.min(Math.max(m, lo), hi) - lo) / (hi - lo) * 100).toFixed(2) + '%';
    const w = (a, b) => ((Math.min(b, hi) - Math.max(a, lo)) / (hi - lo) * 100).toFixed(2) + '%';
    let grid = '', axis = '';
    for (let m = lo; m <= hi; m += 60) {
      grid += `<i style="left:${pc(m)}"></i>`;
      if ((m - lo) % 180 === 0) axis += `<span style="left:${pc(m)}"${m === hi ? ' class="last"' : ''}>${axisLab(m)}</span>`;
    }
    const bands = [['Lunch', 690, 840], ['Dinner', 1080, 1260]].filter(b => b[2] > lo && b[1] < hi)
      .map(([l, a, b]) => `<span class="gband" style="left:${pc(a)};width:${w(a, b)}"><b>${l}</b></span>`).join('');
    const now = new Date(), nm = now.getHours() * 60 + now.getMinutes();
    const nowLine = isToday && nm >= lo && nm <= hi ? `<span class="gnow" style="left:${pc(nm)}"></span>` : '';
    const gapBy = new Map(gaps.map(g => [g.next, g]));
    const rows = segs.map(x => {
      const it = x.item;
      const g = gapBy.get(x);
      let gr = '';
      if (g) {
        const a = Math.min(g.prev.e, x.s), b = Math.max(g.prev.e, x.s);
        gr = `<div class="ggap ${g.status}"><span class="gtxt">${esc(gapText(g))}</span><div class="gtrack">${b > a ? `<span class="gspan" style="left:${pc(a)};width:${w(a, b)}"></span>` : ''}</div></div>`;
      }
      const name = (x.label ? x.label + ' · ' : '') + it.title + (T.TRANSPORT.includes(it.type) && it.from && it.to && !/→/.test(it.title) ? ' · ' + it.from + ' → ' + it.to : '');
      const time = x.ms ? hm(x.s) : (x.cs ? '…' : hm(x.s)) + '–' + (x.ce ? '…' : hm(x.e)) + (x.est ? ' (est.)' : '');
      const mark = x.ms
        ? `<span class="gms" style="left:${pc(x.s)}"></span>`
        : `<span class="gbar ${KIND(it)}${x.est ? ' est' : ''}${x.cs ? ' cs' : ''}${x.ce ? ' ce' : ''}" style="left:${pc(x.s)};width:${w(x.s, x.e)}"></span>`;
      return gr + `<button class="grow" data-a="detail" data-id="${esc(it.id)}"><span class="glab"><b>${esc(time)}</b>${esc(name)}</span><span class="gtrack">${mark}</span></button>`;
    }).join('');
    return `<div class="gchart"><div class="gaxis">${axis}</div><div class="gbody"><div class="ggrid" aria-hidden="true">${grid}${bands}${nowLine}</div>${rows}</div></div>`;
  }

  const GROUPS = [['Transport', ['flight', 'train', 'bus', 'ferry']], ['Stays', ['hotel']], ['Car rentals', ['car']], ['Plans', ['activity', 'restaurant', 'meeting', 'other']]];
  function bookingsTab(t, items) {
    if (!items.length) return emptyTrip();
    return GROUPS.map(([g, types]) => {
      const list = items.filter(i => types.includes(i.type));
      return list.length ? `<h2 class="gh">${g}</h2><div class="tks">${list.map(i => ticket(i, false)).join('')}</div>` : '';
    }).join('');
  }

  function whenLine(it) {
    const span = T.SPAN[it.type];
    if (!it.start) return 'No date yet';
    if (span) {
      let s = span[0] + ' ' + when(it.start);
      if (it.end) s += '\n' + span[1] + ' ' + when(it.end);
      if (it.type === 'hotel' && it.end && it.end.slice(0, 10) > it.start.slice(0, 10)) { const n = T.diffDays(it.start.slice(0, 10), it.end.slice(0, 10)); s += '\n' + n + (n === 1 ? ' night' : ' nights'); }
      return s;
    }
    if (!it.end) return when(it.start);
    return when(it.start) + ' – ' + (it.end.slice(0, 10) === it.start.slice(0, 10) && it.end.length > 10 ? tm(it.end.slice(11, 16)) : when(it.end));
  }

  function ticket(it, inDialog) {
    const tr = T.TRANSPORT.includes(it.type);
    let top;
    if (tr && (it.from || it.to)) {
      const code = v => `<b class="code${String(v).length > 4 ? ' long' : ''}">${esc(v || '–')}</b>`;
      top = `<div class="leg"><div>${code(it.from)}<small>${esc(when(it.start))}</small></div><span class="arr" aria-label="to">→</span><div>${code(it.to)}<small>${esc(when(it.end))}</small></div></div><h3>${esc(it.title)}</h3>`;
    } else {
      top = `<h3>${esc(it.title)}</h3><p class="when">${esc(whenLine(it)).replace(/\n/g, '<br>')}</p>`;
    }
    const rows = [];
    if (it.provider) rows.push(['Booked with', esc(it.provider)]);
    if (it.details) rows.push(['Details', esc(it.details)]);
    if (it.address) rows.push(['Address', `${esc(it.address)}<br><a href="https://www.google.com/maps/search/?api=1&amp;query=${encodeURIComponent(it.address)}" target="_blank" rel="noopener">Open in Maps</a>`]);
    if (it.phone) rows.push(['Phone', `${esc(it.phone)} · <a href="tel:${esc(it.phone.replace(/[^\d+]/g, ''))}">Call</a>`]);
    if (it.link) rows.push(['Link', safeUrl(it.link) ? `<a href="${esc(it.link)}" target="_blank" rel="noopener">Manage booking</a>` : esc(it.link)]);
    if (it.notes) rows.push(['Notes', esc(it.notes).replace(/\n/g, '<br>')]);
    const src = it.source && safeUrl(it.source.url);
    if (src) rows.push(['Email', `<a href="${esc(src)}" target="_blank" rel="noopener">Open in Gmail</a>`]);
    return `<article class="tk" id="tk-${esc(it.id)}">
      <div class="tk-h">${icon(it.type)}<span>${esc(T.TYPE_LABEL[it.type] || 'Booking')}</span>${it.cancelled ? '<span class="badge w">Cancelled</span>' : ''}<span class="sp"></span>${inDialog ? '' : `<button class="lnk" data-a="edititem" data-id="${esc(it.id)}">Edit</button>`}</div>
      ${top}
      ${it.confirmation || rows.length ? '<div class="perf"></div>' : ''}
      ${it.confirmation ? `<div class="conf"><div><small>Confirmation</small><b>${esc(it.confirmation)}</b></div><button class="sm" data-a="copy" data-copy="${esc(it.confirmation)}">Copy</button></div>` : ''}
      ${rows.length ? `<dl class="rows">${rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>` : ''}
    </article>`;
  }

  function packingTab(t, pack) {
    const done = pack.filter(p => p.done).length;
    const pct = pack.length ? Math.round(done / pack.length * 100) : 0;
    const cats = T.PACK_CATS.filter(c => pack.some(p => p.cat === c));
    const opts = T.PACK_CATS.map(c => `<option${c === 'Other' ? ' selected' : ''}>${c}</option>`).join('');
    return `<div class="pk-top">
        <p class="prog"><b>${done}</b> of ${pack.length} packed</p>
        <div class="meter" role="progressbar" aria-label="Packed" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i style="width:${pct}%"></i></div>
      </div>
      <div class="pk-add"><input id="pk-text" data-keep placeholder="Add an item, e.g. Socks x5" aria-label="New item" autocomplete="off" enterkeyhint="done"><select id="pk-cat" data-keep aria-label="Category">${opts}</select><button class="pri" data-a="pkadd">Add</button></div>
      <div class="tools"><button class="sm" data-a="pkday">Add per day</button><button class="sm" data-a="pktpl">Add from a list</button>${pack.length ? '<button class="sm" data-a="pksave">Save as list</button>' : ''}${done ? '<button class="sm" data-a="pkreset">Untick all</button>' : ''}</div>
      ${pack.length ? cats.map(c => {
        const list = pack.filter(p => p.cat === c);
        return `<section class="pg"><h3>${c}<small>${list.filter(p => p.done).length}/${list.length}</small></h3>${list.map(p => `<div class="pk${p.done ? ' done' : ''}"><label><input type="checkbox" id="pk-${esc(p.id)}" data-pk="${esc(p.id)}"${p.done ? ' checked' : ''}><span>${esc(p.text)}${p.qty > 1 ? ` <i>× ${p.qty}</i>` : ''}</span></label><button class="lnk" data-a="pkedit" data-id="${esc(p.id)}" aria-label="Edit ${esc(p.text)}">Edit</button><button class="x" data-a="pkdel" data-id="${esc(p.id)}" aria-label="Remove ${esc(p.text)}">×</button></div>`).join('')}</section>`;
      }).join('') : '<p class="note">Your list is empty. Start from a ready-made list (essentials, clothes sized to the trip, toiletries…) or type items above.</p>'}`;
  }

  /* ---------- dialogs ---------- */
  function openDlg(html, label) {
    dlgIn.innerHTML = html;
    dlg.setAttribute('aria-label', label || 'Dialog');
    if (!dlg.open) { try { dlg.showModal(); } catch (e) { dlg.setAttribute('open', ''); } }
    dlgIn.scrollTop = 0; dlg.scrollTop = 0;
  }
  function closeDlg() {
    if (imp && imp.ctl) imp.ctl.abort();
    if (idea && idea.ctl) idea.ctl.abort();
    imp = null; edit = null; idea = null;
    if (dlg.open) dlg.close();
    dlgIn.innerHTML = '';
  }
  dlg.addEventListener('close', () => { edit = null; if (imp && imp.ctl) imp.ctl.abort(); imp = null; if (idea && idea.ctl) idea.ctl.abort(); idea = null; });
  const head = title => `<div class="dh2"><h2>${title}</h2><button type="button" class="x" data-a="close" aria-label="Close">×</button></div>`;

  /* ----- trip editor ----- */
  function openTrip(t, draft) {
    edit = { kind: 'trip', id: t ? t.id : '' };
    const v = Object.assign({}, t || {}, draft || {});
    openDlg(`<form id="f-trip" class="form" novalidate>${head(t ? 'Edit trip' : 'New trip')}
      <label>Trip name<input id="tr-name" value="${esc(v.name)}" placeholder="e.g. Chicago, spring visit" autocomplete="off" required></label>
      <label>Destination<input id="tr-dest" value="${esc(v.destination)}" placeholder="City, country" autocomplete="off"></label>
      <div class="two"><label>First day<input type="date" id="tr-start" value="${esc(v.start)}"></label><label>Last day<input type="date" id="tr-end" value="${esc(v.end)}"></label></div>
      <label>Notes<textarea id="tr-notes" rows="3" placeholder="Anything to remember for this trip">${esc(v.notes)}</textarea></label>
      <label class="check"><input type="checkbox" id="tr-meals"${v.meals === false ? '' : ' checked'}> Show lunch and dinner slots in the plan</label>
      <p class="err" id="tr-err" role="alert"></p>
      <div class="acts">${t ? '<button type="button" class="danger" data-a="deltrip">Delete trip</button>' : ''}<span class="sp"></span><button type="button" class="sm" data-a="close">Cancel</button><button class="pri" type="submit">${t ? 'Save' : 'Create trip'}</button></div>
    </form>`, t ? 'Edit trip' : 'New trip');
    if (!t) setTimeout(() => { const e = $('#tr-name'); if (e) e.focus(); }, 50);
  }
  function saveTrip(ev) {
    ev.preventDefault();
    const g = id => $('#' + id).value.trim();
    const name = g('tr-name') || g('tr-dest');
    let start = g('tr-start'), end = g('tr-end');
    const err = m => { $('#tr-err').textContent = m; };
    if (!name) return err('Give the trip a name or a destination.');
    if (start && !T.isDate(start)) return err('The first day is not a valid date.');
    if (end && !T.isDate(end)) return err('The last day is not a valid date.');
    if (start && end && end < start) return err('The last day is before the first day.');
    if (!start && end) start = end;
    const old = edit && edit.id ? S.trips.get(edit.id) : null;
    const id = old ? old.id : uid('t');
    store.put('trips', id, Object.assign({}, old || { created: Date.now() }, { name, destination: g('tr-dest'), start, end: end || start, notes: g('tr-notes'), meals: $('#tr-meals').checked, updated: Date.now() }));
    closeDlg();
    if (!old) go('trip-' + id); else toast('Trip saved');
  }

  /* ----- item editor ----- */
  const LEG = { hotel: ['Check-in', 'Check-out'], car: ['Pick-up', 'Drop-off'], flight: ['Departs', 'Arrives'], train: ['Departs', 'Arrives'], bus: ['Departs', 'Arrives'], ferry: ['Departs', 'Arrives'] };
  const HINT = { flight: 'e.g. AC 870', train: 'e.g. VIA 64', bus: 'e.g. Megabus 123', ferry: 'e.g. BC Ferries 7:00 sailing', car: 'e.g. Hertz, compact', hotel: 'Hotel name', activity: 'e.g. Museum tickets', restaurant: 'Restaurant name (optional)', meeting: 'e.g. Client meeting', other: 'What is it?' };
  function openItem(it, draft) {
    const trip = S.trips.get(st.route.id);
    if (!trip) return;
    edit = { kind: 'item', id: it ? it.id : '' };
    const v = Object.assign({}, it || {}, draft || {});
    if (!it && !draft) {
      const today = T.localToday();
      v.type = 'flight';
      v.start = T.tripStatus(trip, today).phase === 'active' ? today : (trip.start || '');
    }
    const sd = (v.start || '').slice(0, 10), stt = (v.start || '').slice(11, 16), ed = (v.end || '').slice(0, 10), ett = (v.end || '').slice(11, 16);
    openDlg(`<form id="f-item" class="form" novalidate>${head(it ? 'Edit booking' : 'Add to this trip')}
      <label>Type<select id="it-type">${T.TYPES.map(k => `<option value="${k}"${(v.type || 'flight') === k ? ' selected' : ''}>${T.TYPE_LABEL[k]}</option>`).join('')}</select></label>
      <label>Title<input id="it-title" value="${esc(v.title)}" autocomplete="off"></label>
      <div class="two tr-only"><label>From<input id="it-from" value="${esc(v.from)}" placeholder="YUL" autocapitalize="characters" autocomplete="off"></label><label>To<input id="it-to" value="${esc(v.to)}" placeholder="CDG" autocapitalize="characters" autocomplete="off"></label></div>
      <fieldset><legend id="lg-s">Starts</legend><div class="two"><input type="date" id="it-sdate" value="${esc(sd)}" aria-labelledby="lg-s"><input type="time" id="it-stime" value="${esc(stt)}" aria-label="Start time"></div></fieldset>
      <fieldset><legend id="lg-e">Ends</legend><div class="two"><input type="date" id="it-edate" value="${esc(ed)}" aria-labelledby="lg-e"><input type="time" id="it-etime" value="${esc(ett)}" aria-label="End time"></div></fieldset>
      <p class="hint">Use local times at that place. Leave the end date empty for a same-day end.</p>
      <label>Confirmation number<input id="it-conf" value="${esc(v.confirmation)}" autocapitalize="characters" autocomplete="off" spellcheck="false"></label>
      <label>Booked with<input id="it-prov" value="${esc(v.provider)}" placeholder="Airline, hotel chain, agency" autocomplete="off"></label>
      <label>Details<input id="it-det" value="${esc(v.details)}" placeholder="Seat, room, terminal, class" autocomplete="off"></label>
      <label>Address<input id="it-addr" value="${esc(v.address)}" autocomplete="off"></label>
      <div class="two"><label>Phone<input id="it-phone" type="tel" value="${esc(v.phone)}" autocomplete="off"></label><label>Link<input id="it-link" type="url" value="${esc(v.link)}" placeholder="https://" autocomplete="off"></label></div>
      <label>Notes<textarea id="it-notes" rows="3">${esc(v.notes)}</textarea></label>
      <p class="err" id="it-err" role="alert"></p>
      <div class="acts">${it ? '<button type="button" class="danger" data-a="delitem">Delete</button>' : ''}<span class="sp"></span><button type="button" class="sm" data-a="close">Cancel</button><button class="pri" type="submit">Save</button></div>
    </form>`, it ? 'Edit booking' : 'Add to this trip');
    typeUI();
  }
  function typeUI() {
    const sel = $('#it-type');
    if (!sel) return;
    const k = sel.value, leg = LEG[k] || ['Starts', 'Ends'];
    $('#lg-s').textContent = leg[0];
    $('#lg-e').textContent = leg[1];
    $('#it-title').placeholder = HINT[k] || '';
    $$('.tr-only', dlgIn).forEach(e => { e.hidden = !T.TRANSPORT.includes(k); });
  }
  function saveItem(ev) {
    ev.preventDefault();
    const g = id => $('#' + id).value.trim();
    const err = m => { $('#it-err').textContent = m; };
    const type = g('it-type');
    const tr = T.TRANSPORT.includes(type);
    const sd = g('it-sdate'), stt = g('it-stime'), ett = g('it-etime');
    let ed = g('it-edate');
    if (!sd && (stt || ed || ett)) return err('Pick a start date first.');
    if (sd && !T.isDate(sd)) return err('The start date is not valid.');
    if (ed && !T.isDate(ed)) return err('The end date is not valid.');
    if (!ed && ett) ed = stt && ett < stt ? T.addDays(sd, 1) : sd; // an arrival earlier than departure means the next day
    const start = sd ? sd + (stt ? 'T' + stt : '') : '';
    const end = ed ? ed + (ett ? 'T' + ett : '') : '';
    if (start && end && (end.slice(0, 10) < start.slice(0, 10) || (end.length > 10 && start.length > 10 && end < start))) return err('It ends before it starts: check the dates and times.');
    let link = g('it-link');
    if (link && !/^[a-z]+:\/\//i.test(link)) link = 'https://' + link;
    const from = tr ? g('it-from').toUpperCase().length <= 4 ? g('it-from').toUpperCase() : g('it-from') : '';
    const to = tr ? g('it-to').toUpperCase().length <= 4 ? g('it-to').toUpperCase() : g('it-to') : '';
    const meal = type === 'restaurant' ? T.mealOf({ type, start }) : '';
    const title = g('it-title') || (tr && from && to ? from + ' → ' + to : g('it-prov') || (meal ? meal[0].toUpperCase() + meal.slice(1) : T.TYPE_LABEL[type]));
    const old = edit && edit.id ? S.items.get(edit.id) : null;
    const id = old ? old.id : uid('i');
    const tripId = old ? old.tripId : st.route.id;
    store.put('items', id, Object.assign({}, old || { created: Date.now() }, {
      tripId, type, title, from, to, start, end,
      confirmation: g('it-conf'), provider: g('it-prov'), details: g('it-det'), address: g('it-addr'), phone: g('it-phone'), link, notes: g('it-notes'),
      updated: Date.now(),
    }));
    fitTripDates(tripId, [start, end]);
    closeDlg();
    toast(old ? 'Saved' : 'Added');
  }
  /* A trip with no dates takes them from its first bookings. */
  function fitTripDates(tripId, dts) {
    const t = S.trips.get(tripId);
    if (!t || t.start) return;
    const ds = dts.filter(Boolean).map(x => x.slice(0, 10)).sort();
    if (!ds.length) return;
    store.put('trips', t.id, Object.assign({}, t, { start: ds[0], end: ds[ds.length - 1], updated: Date.now() }));
  }

  function openDetail(id) {
    const it = S.items.get(id);
    if (!it) return;
    openDlg(`${head(esc(T.TYPE_LABEL[it.type] || 'Booking'))}${ticket(it, true)}<div class="acts"><span class="sp"></span><button class="sm" data-a="close">Close</button><button class="pri" data-a="edititem" data-id="${esc(it.id)}">Edit</button></div>`, it.title);
  }

  /* ----- restaurant ideas ----- */
  const ideaKey = (tripId, date, meal) => tripId + '-' + date + '-' + meal;
  const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return 'Website'; } };
  function ago(ts) {
    const m = Math.round((Date.now() - (ts || 0)) / 60000);
    return m < 1 ? 'just now' : m < 60 ? m + ' min ago' : m < 1440 ? Math.round(m / 60) + ' h ago' : T.fmtDay(T.localToday(new Date(ts)));
  }
  function openIdeas(date, meal) {
    const trip = S.trips.get(st.route.id), mm = T.MEALS[meal];
    if (!trip || !mm) return;
    const saved = S.ideas.get(ideaKey(trip.id, date, meal));
    const anchor = T.mealAnchor(trip, tripItems(trip.id), date, meal);
    const food = S.prefs.get('food') || {};
    idea = { tripId: trip.id, date, meal, places: saved ? T.normIdeas(saved) : [], at: saved ? saved.at : 0, searched: saved ? !!saved.searched : false, near: saved ? saved.near : '', ctl: null };
    const near = (saved && saved.near) || anchor.near;
    const ask = !!caps.sample;
    const budget = T.BUDGETS.includes(food.budget) ? food.budget : '';
    openDlg(`${head(mm.label + ' ideas')}<p class="hint">${esc(T.fmtDay(date))}, around ${esc(tm(mm.start))}</p>
      <form id="f-ideas" class="form" novalidate>
        <label>Near<input id="id-near" value="${esc(near)}" placeholder="Address, hotel or neighbourhood" autocomplete="off"></label>
        ${anchor.why && near === anchor.near ? `<p class="hint id-why">Based on your plan (${esc(anchor.why)}). Change it if you'll be somewhere else.</p>` : ''}
        <label>Food preferences<input id="id-prefs" value="${esc(food.prefs)}" placeholder="e.g. vegetarian, local food, no seafood" autocomplete="off"></label>
        <label>Budget<select id="id-budget">${T.BUDGETS.map(b => `<option value="${b}"${b === budget ? ' selected' : ''}>${b ? b + (b === '$' ? ' (cheap)' : b === '$$' ? ' (mid-range)' : ' (upscale)') : 'Any'}</option>`).join('')}</select></label>
        <p class="err" id="id-err" role="alert"></p>
        <div class="acts">${ask ? `<button class="pri" type="submit" id="id-ask">${idea.places.length ? 'Ask again' : 'Ask Claude'}</button>` : ''}<a class="sm" id="id-maps" href="${esc(T.mapsUrl('restaurants near ' + near))}" target="_blank" rel="noopener noreferrer">Search Google Maps</a></div>
        <p class="hint">${ask ? `Claude sees only the place, day, time, preferences and budget above${caps.search ? ', and searches the web for them' : ''}.` : 'Asking Claude works when this app is open inside Claude. Google Maps works anywhere.'}</p>
      </form>
      <div id="id-res" aria-live="polite"></div>`, mm.label + ' ideas');
    renderIdeas();
  }
  function renderIdeas(busy) {
    const box = $('#id-res');
    if (!box || !idea) return;
    const btn = $('#id-ask');
    if (btn) btn.disabled = !!busy;
    if (busy) { box.innerHTML = `<div class="busy"><span class="spin" aria-hidden="true"></span><span>${esc(busy)}</span><button class="sm" data-a="ideastop">Stop</button></div>`; return; }
    const ps = idea.places;
    if (!ps.length) { box.innerHTML = idea.msg ? `<p class="note warn">${esc(idea.msg)}</p>` : ''; return; }
    const label = T.MEALS[idea.meal].label.toLowerCase();
    box.innerHTML = (idea.msg ? `<p class="note warn">${esc(idea.msg)}</p>` : '') +
      `<h3 class="gh3">${ps.length} ${ps.length === 1 ? 'place' : 'places'} near ${esc(clip(idea.near, 60))}</h3>
      <p class="hint">Found ${esc(ago(idea.at))}${idea.searched ? ' with a web search' : ' from Claude\'s memory, without a web search'}. Check the hours before you go: they can be wrong or out of date.</p>
      ${ps.map((p, k) => `<div class="idea">
        <div class="idea-h"><b>${esc(p.name)}</b>${p.price ? `<span class="price">${esc(p.price)}</span>` : ''}</div>
        ${p.cuisine || p.distance ? `<small>${esc([p.cuisine, p.distance].filter(Boolean).join(' · '))}</small>` : ''}
        ${p.why ? `<p>${esc(p.why)}</p>` : ''}
        ${p.address ? `<small>${esc(p.address)}</small>` : ''}
        ${p.hours || p.reservation ? `<small>${esc([p.hours ? 'Hours: ' + p.hours : '', p.reservation === 'recommended' ? 'Booking recommended' : p.reservation === 'walk-in' ? 'Walk-in' : ''].filter(Boolean).join(' · '))}</small>` : ''}
        <div class="acts"><button class="sm" data-a="ideaadd" data-i="${k}">Add to ${label}</button>${safeUrl(p.url) ? `<a class="lnk" href="${esc(p.url)}" target="_blank" rel="noopener noreferrer">${esc(host(p.url))}</a>` : ''}<a class="lnk" href="${esc(T.mapsUrl(p.name + (p.address ? ', ' + p.address : ', ' + idea.near)))}" target="_blank" rel="noopener noreferrer">Map</a></div>
      </div>`).join('')}
      ${caps.sample ? '<div class="acts"><button class="sm" data-a="ideamore">More ideas</button></div>' : ''}`;
  }
  function ideaMsg(e) {
    const c = e && e.code;
    if (c === 'not_granted' || c === 'sampling_disabled' || c === 'not_declared' || c === 'capability_disabled' || c === 'capability_removed') return "Claude isn't allowed to answer on this page.";
    if (c === 'rate_limited') return e.reason === 'usage_limit' ? "You've reached your Claude usage limit. Try again later." : 'Too many requests at once. Wait a minute and try again.';
    if (c === 'session_expired') return 'Sign in to Claude again, then retry.';
    if (c === 'refused') return 'Claude declined this request.';
    if (c === 'invalid_json' || c === 'empty_completion') return "Claude's answer couldn't be read. Try again.";
    return "Couldn't get ideas. Check your connection and try again.";
  }
  const HARD_STOP = ['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed', 'rate_limited', 'session_expired', 'cancelled'];
  async function askIdeas(more) {
    if (!idea || !caps.sample || idea.ctl) return;
    const mine = idea;
    const near = $('#id-near').value.trim(), prefs = $('#id-prefs').value.trim().slice(0, 200), budget = $('#id-budget').value;
    if (!near) { $('#id-err').textContent = "Say where you'll be: an address, hotel or neighbourhood."; $('#id-near').focus(); return; }
    $('#id-err').textContent = '';
    const food = S.prefs.get('food') || {};
    if ((food.prefs || '') !== prefs || (food.budget || '') !== budget) store.put('prefs', 'food', { prefs, budget });
    if (more && near !== mine.near) more = false; // a new place starts a new list
    const ctl = new AbortController();
    mine.ctl = ctl; mine.msg = '';
    let search = caps.search === true;
    renderIdeas(search ? 'Searching the web for places open then… this can take up to a minute.' : 'Asking Claude…');
    const prompt = T.ideasPrompt({ near, date: mine.date, meal: mine.meal, prefs, budget, avoid: more ? mine.places.map(p => p.name) : [] });
    let v = null, err = null;
    try {
      v = await caps.sample.json(prompt, search ? { signal: ctl.signal, webSearch: true } : { signal: ctl.signal });
    } catch (e) {
      err = e;
      // web search can fail on its own; one try without it, never a loop
      if (search && !HARD_STOP.includes(e && e.code)) {
        search = false; err = null;
        if (idea === mine) renderIdeas('The web search failed. Asking Claude without it…');
        try { v = await caps.sample.json(prompt, { signal: ctl.signal }); } catch (e2) { err = e2; }
      }
    }
    mine.ctl = null;
    if (idea !== mine) return; // dialog closed or reopened
    if (err) {
      mine.msg = err.code === 'cancelled' ? '' : ideaMsg(err);
      renderIdeas();
      return;
    }
    const found = T.normIdeas(v);
    const have = new Set(more ? mine.places.map(p => p.name.toLowerCase()) : []);
    const fresh = found.filter(p => !have.has(p.name.toLowerCase()));
    if (!fresh.length) {
      mine.msg = more ? 'No new places this time. Try a wider area or different preferences.' : "Claude didn't name any places. Try a wider area, like the neighbourhood or city, or fewer preferences.";
      renderIdeas();
      return;
    }
    mine.places = (more ? mine.places.concat(fresh) : fresh).slice(0, 20);
    mine.near = near; mine.at = Date.now(); mine.searched = search;
    store.put('ideas', ideaKey(mine.tripId, mine.date, mine.meal), { tripId: mine.tripId, date: mine.date, meal: mine.meal, near, places: mine.places, at: mine.at, searched: search });
    const btn = $('#id-ask'); if (btn) btn.textContent = 'Ask again';
    renderIdeas();
    if (!more) { const h = $('#id-res .gh3'); if (h) h.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
  }
  function addIdea(k) {
    const p = idea && idea.places[k];
    if (!p) return;
    const id = uid('i');
    store.put('items', id, Object.assign({ tripId: idea.tripId, created: Date.now(), updated: Date.now(), from: '', to: '', confirmation: '', provider: '', phone: '' }, T.ideaToItem(p, idea.date, idea.meal)));
    closeDlg();
    toast('Added ' + p.name, 'Edit', () => { const it = S.items.get(id); if (it) openItem(it); });
  }

  /* ----- deleting with undo ----- */
  function removeWithUndo(list, msg) {
    pool(list.map(([c, d]) => () => store.del(c, d.id)), 4);
    toast(msg, 'Undo', () => pool(list.map(([c, d]) => () => store.put(c, d.id, d)), 4));
  }

  /* ----- packing ----- */
  function addPack() {
    const inp = $('#pk-text');
    if (!inp) return;
    const { text, qty } = T.parsePackInput(inp.value);
    if (!text) { inp.focus(); return; }
    const id = uid('p');
    store.put('packing', id, { tripId: st.route.id, text: text.slice(0, 120), cat: $('#pk-cat').value, qty, done: false, order: Date.now() });
    inp.value = '';
    inp.focus();
  }
  function pdSum() {
    const box = $('#pd-sum'), inp = $('#pd-n');
    if (!box || !inp) return;
    const days = T.tripDays(S.trips.get(st.route.id));
    const n = Math.round(Number(inp.value));
    if (!Number.isFinite(n) || n < 1) { box.textContent = 'Enter at least 1 per day.'; return; }
    box.textContent = days ? n + ' per day × ' + days + (days === 1 ? ' day' : ' days') + ' = ' + Math.min(n * days, 99) + ' to pack' : 'This trip has no dates yet, so the quantity will be ' + n + '.';
  }
  function openPerDay() {
    const pre = $('#pk-text') ? T.parsePackInput($('#pk-text').value).text : '';
    const cat = $('#pk-cat') ? $('#pk-cat').value : 'Other';
    edit = { kind: 'perday', id: '' };
    openDlg(`<form id="f-perday" class="form" novalidate>${head('Add per day')}<p class="hint">The quantity is worked out from the trip length.</p>
      <label>Item<input id="pd-text" value="${esc(pre)}" placeholder="e.g. Socks" autocomplete="off"></label>
      <div class="two"><label>How many per day<input type="number" inputmode="numeric" min="1" max="20" id="pd-n" value="1"></label><label>Category<select id="pd-cat">${T.PACK_CATS.map(c => `<option${c === cat ? ' selected' : ''}>${c}</option>`).join('')}</select></label></div>
      <p class="hint" id="pd-sum" aria-live="polite"></p>
      <p class="err" id="pd-err" role="alert"></p>
      <div class="acts"><span class="sp"></span><button type="button" class="sm" data-a="close">Cancel</button><button class="pri" type="submit">Add</button></div></form>`, 'Add per day');
    pdSum();
    setTimeout(() => { const e = $(pre ? '#pd-n' : '#pd-text'); if (e) { e.focus(); if (pre && e.select) e.select(); } }, 50);
  }
  function savePerDay(ev) {
    ev.preventDefault();
    const text = $('#pd-text').value.trim().slice(0, 120);
    const n = Math.round(Number($('#pd-n').value));
    const err = m => { $('#pd-err').textContent = m; };
    if (!text) return err('Name the item.');
    if (!Number.isFinite(n) || n < 1 || n > 20) return err('Enter a number from 1 to 20 per day.');
    const days = T.tripDays(S.trips.get(st.route.id));
    const qty = Math.min(days ? n * days : n, 99);
    const inp = $('#pk-text'); if (inp) inp.value = '';
    store.put('packing', uid('p'), { tripId: st.route.id, text, cat: $('#pd-cat').value, qty: qty > 1 ? qty : 0, done: false, order: Date.now() });
    closeDlg();
    toast('Added ' + text + (qty > 1 ? ' × ' + qty : ''));
  }
  function openTemplates() {
    const trip = S.trips.get(st.route.id);
    const pack = tripPack(st.route.id);
    const saved = [...S.templates.values()].sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    const row = (tpl, key, mine) => {
      const n = T.applyTemplate(pack, tpl, trip).length;
      return `<div class="tpl"><button class="tpl-b" data-a="pktplapply" data-k="${esc(key)}"${n ? '' : ' disabled'}><b>${esc(tpl.name)}</b><small>${n ? 'Adds ' + n + (n === 1 ? ' item' : ' items') : 'Already on your list'}</small></button>${mine ? `<button class="x" data-a="pktpldel" data-id="${esc(tpl.id)}" aria-label="Delete list ${esc(tpl.name)}">×</button>` : ''}</div>`;
    };
    openDlg(`${head('Add from a list')}<p class="hint">Clothes quantities follow the trip length (${T.tripDays(trip) || 'no'} days). Items already on your list are skipped.</p>
      ${T.TEMPLATES.map(t => row(t, 'b:' + t.id, false)).join('')}
      ${saved.length ? '<h3 class="gh3">Your lists</h3>' + saved.map(t => row(t, 's:' + t.id, true)).join('') : ''}`, 'Add from a list');
  }
  let tplPick = null;
  function openTplPick(key) {
    const tpl = key.startsWith('b:') ? T.TEMPLATES.find(t => 'b:' + t.id === key) : S.templates.get(key.slice(2));
    if (!tpl) return;
    const add = T.applyTemplate(tripPack(st.route.id), tpl, S.trips.get(st.route.id));
    if (!add.length) return;
    tplPick = add;
    openDlg(`${head(esc(tpl.name))}<p class="hint">Untick anything you don't want to add.</p>
      <div class="acts"><button class="lnk" data-a="tpall" data-on="1">Tick all</button><button class="lnk" data-a="tpall">Untick all</button></div>
      <div class="gm-list">${add.map((p, k) => `<label class="gm-row"><input type="checkbox" class="tp-cb" value="${k}" checked><span><b>${esc(p.text)}${p.qty > 1 ? ` <span class="mut">× ${p.qty}</span>` : ''}</b><small>${esc(p.cat)}</small></span></label>`).join('')}</div>
      <div class="acts"><button class="sm" data-a="pktpl">Back</button><span class="sp"></span><button class="pri" id="tp-go" data-a="pktpldo">Add ${add.length} ${add.length === 1 ? 'item' : 'items'}</button></div>`, tpl.name);
  }
  function tpCount() {
    const n = $$('.tp-cb', dlgIn).filter(c => c.checked).length;
    const b = $('#tp-go');
    if (b) { b.disabled = !n; b.textContent = n ? 'Add ' + n + (n === 1 ? ' item' : ' items') : 'Nothing ticked'; }
  }
  function applyPicked() {
    const add = $$('.tp-cb', dlgIn).filter(c => c.checked).map(c => tplPick && tplPick[+c.value]).filter(Boolean);
    if (!add.length) { toast('Nothing ticked'); return; }
    const base = Date.now();
    pool(add.map((p, k) => () => store.put('packing', uid('p'), { tripId: st.route.id, text: p.text, cat: p.cat, qty: p.qty, done: false, order: base + k })), 4);
    closeDlg();
    toast('Added ' + add.length + (add.length === 1 ? ' item' : ' items'));
  }
  function openPackEdit(id) {
    const p = S.packing.get(id);
    if (!p) return;
    edit = { kind: 'pack', id };
    openDlg(`<form id="f-pkedit" class="form" novalidate>${head('Edit item')}
      <label>Item<input id="pe-text" value="${esc(p.text)}" autocomplete="off"></label>
      <div class="two"><label>Quantity<input type="number" inputmode="numeric" min="1" max="99" id="pe-qty" value="${p.qty > 1 ? p.qty : 1}"></label><label>Category<select id="pe-cat">${T.PACK_CATS.map(c => `<option${c === p.cat ? ' selected' : ''}>${c}</option>`).join('')}</select></label></div>
      <p class="err" id="pe-err" role="alert"></p>
      <div class="acts"><button type="button" class="danger" data-a="pkdeledit">Delete</button><span class="sp"></span><button type="button" class="sm" data-a="close">Cancel</button><button class="pri" type="submit">Save</button></div></form>`, 'Edit item');
  }
  function savePackEdit(ev) {
    ev.preventDefault();
    const p = S.packing.get(edit && edit.id);
    if (!p) { closeDlg(); return; }
    const text = $('#pe-text').value.trim().slice(0, 120);
    const q = Math.round(Number($('#pe-qty').value));
    const err = m => { $('#pe-err').textContent = m; };
    if (!text) return err('Name the item.');
    if (!Number.isFinite(q) || q < 1 || q > 99) return err('Enter a quantity from 1 to 99.');
    store.put('packing', p.id, Object.assign({}, p, { text, cat: $('#pe-cat').value, qty: q > 1 ? q : 0 }));
    closeDlg();
    toast('Saved');
  }
  function openSaveTpl() {
    const trip = S.trips.get(st.route.id);
    openDlg(`<form id="f-tpl" class="form" novalidate>${head('Save as a list')}<p class="hint">Saves the item names and categories (not ticks or quantities) so you can reuse them on another trip.</p>
      <label>List name<input id="tp-name" value="${esc(trip ? trip.name + ' list' : '')}" autocomplete="off"></label><p class="err" id="tp-err" role="alert"></p>
      <div class="acts"><span class="sp"></span><button type="button" class="sm" data-a="close">Cancel</button><button class="pri" type="submit">Save list</button></div></form>`, 'Save as a list');
  }
  function saveTpl(ev) {
    ev.preventDefault();
    const name = $('#tp-name').value.trim().slice(0, 60);
    if (!name) { $('#tp-err').textContent = 'Give the list a name.'; return; }
    const items = tripPack(st.route.id).map(p => ({ text: p.text, cat: p.cat }));
    const same = [...S.templates.values()].find(t => (t.name || '').toLowerCase() === name.toLowerCase());
    store.put('templates', same ? same.id : uid('l'), { name, items, updated: Date.now() });
    closeDlg();
    toast(same ? 'List updated' : 'List saved');
  }

  /* ----- settings and export ----- */
  function openSettings() {
    openDlg(`${head('Settings')}
      <fieldset class="form"><legend>Time format</legend><div class="radios">
        <label><input type="radio" name="tfmt" value="24" id="tf-24"${st.h12 ? '' : ' checked'}> 24-hour (14:30)</label>
        <label><input type="radio" name="tfmt" value="12" id="tf-12"${st.h12 ? ' checked' : ''}> 12-hour (2:30 pm)</label></div></fieldset>
      <form id="f-buf" class="form" novalidate><h3 class="gh3">Minimum buffers</h3><p class="hint">Used by the timeline to flag tight connections. In minutes.</p>
        <div class="two"><label>Before a flight<input type="number" inputmode="numeric" min="0" max="600" id="bf-beforeFlight" value="${buffers().beforeFlight}"></label><label>After landing<input type="number" inputmode="numeric" min="0" max="600" id="bf-afterFlight" value="${buffers().afterFlight}"></label></div>
        <div class="two"><label>Before a train, bus or ferry<input type="number" inputmode="numeric" min="0" max="600" id="bf-beforeGround" value="${buffers().beforeGround}"></label><label>Between anything else<input type="number" inputmode="numeric" min="0" max="600" id="bf-between" value="${buffers().between}"></label></div>
        <div class="acts"><button class="sm" type="submit">Save buffers</button><button class="lnk" type="button" data-a="bufreset">Reset to defaults</button></div></form>
      <h3 class="gh3">Your data</h3>
      <p>${st.mode === 'db' ? 'Saved to your Claude account and synced between your phone and computer. Only you can read it.' : 'Saved in this browser only. Copy a backup now and then, and before switching phones.'}</p>
      <div class="acts"><button class="sm" data-a="export">Copy a backup (JSON)</button><button class="sm" data-a="import">Import</button></div>`, 'Settings');
  }
  function exportJSON() {
    return JSON.stringify(T.exportData([...S.trips.values()], [...S.items.values()], [...S.packing.values()], [...S.templates.values()]), null, 2);
  }
  function openExport() {
    const json = exportJSON();
    openDlg(`${head('Backup')}<p class="hint">All trips, bookings, packing lists and saved lists. Keep it somewhere safe, or import it into another copy of this app.</p>
      <div class="acts"><button class="pri" data-a="copy" data-copy-from="exp-text">Copy backup</button></div>
      <textarea id="exp-text" class="code-box" rows="10" readonly>${esc(json)}</textarea>`, 'Backup');
  }
  async function copy(text, done) {
    try { await navigator.clipboard.writeText(text); toast(done || 'Copied'); } catch (e) { toast('Copy was blocked: press and hold the text to copy it.'); }
  }

  /* ---------- import ---------- */
  const DEFAULT_Q = '(category:reservations OR subject:(itinerary OR confirmation OR booking OR reservation)) newer_than:6m';
  function openImport() {
    const tripId = st.route.view === 'trip' ? st.route.id : '';
    const gmail = !!(tripId && caps.mcp && caps.sample);
    imp = { tripId, tab: gmail ? 'gmail' : 'file', gmail, q: DEFAULT_Q, threads: [], next: '', sel: new Set(), found: [], parsed: null, ctl: null };
    const trip = S.trips.get(tripId);
    openDlg(`${head(trip ? 'Import into ' + esc(trip.name) : 'Import')}
      <div class="seg" role="tablist">
        ${gmail ? '<button role="tab" data-a="imptab" data-k="gmail" id="it-gmail">Gmail</button>' : ''}
        <button role="tab" data-a="imptab" data-k="file" id="it-file">File or paste</button>
        <button role="tab" data-a="imptab" data-k="prompt" id="it-prompt">Prompt for any AI</button>
      </div>
      <div id="imp-body"></div>`, 'Import');
    impTab(imp.tab);
  }
  function impTab(k) {
    if (!imp) return;
    if (imp.ctl) imp.ctl.abort();
    imp.tab = k;
    $$('.seg [role=tab]', dlgIn).forEach(b => b.setAttribute('aria-selected', String(b.dataset.k === k)));
    const trip = S.trips.get(imp.tripId);
    const body = $('#imp-body');
    if (k === 'gmail') {
      const dest = trip && (trip.destination || '').split(',')[0].trim();
      body.innerHTML = `<p class="hint">Search Gmail for booking emails, tick the ones for this trip, and Claude reads them. You check every booking before it is added.</p>
        <label class="form">Gmail search<input id="gm-q" value="${esc(imp.q)}" autocomplete="off" spellcheck="false"></label>
        <div class="chips">${dest ? `<button class="chip" data-a="gmq" data-q="${esc(dest)}">+ ${esc(dest)}</button>` : ''}<button class="chip" data-a="gmq" data-q="newer_than:2m">Last 2 months</button><button class="chip" data-a="gmq" data-q="${esc(DEFAULT_Q)}" data-reset="1">Reset</button></div>
        <div class="acts"><button class="pri" data-a="gmsearch">Search Gmail</button></div>
        <div id="gm-res"></div><div id="gm-prog" aria-live="polite"></div><div id="gm-prev"></div>`;
      if (imp.threads.length) renderGmRes();
      if (imp.found.length) renderGmPrev([], []);
    } else if (k === 'file') {
      body.innerHTML = `<p class="hint">Load a backup from this app, or the answer another AI gave you using the prompt in the third tab.</p>
        <label class="form">Choose a file<input type="file" id="im-file" accept=".json,.txt,application/json,text/plain"></label>
        <label class="form">Or paste it here<textarea id="im-text" rows="7" class="code-box" placeholder='{"trips": [ … ] }' spellcheck="false"></textarea></label>
        <div class="acts"><button class="pri" data-a="impcheck">Check</button></div>
        <div id="im-prev" aria-live="polite"></div>`;
    } else {
      const p = T.aiPrompt(trip);
      body.innerHTML = `<p class="hint">Paste this into ChatGPT, Gemini, Copilot or any AI, then add your confirmation emails, PDFs or screenshots. Bring its answer back to <b>File or paste</b>.</p>
        <div class="acts"><button class="pri" data-a="copy" data-copy-from="pr-text">Copy prompt</button></div>
        <textarea id="pr-text" class="code-box" rows="12" readonly>${esc(p)}</textarea>`;
    }
  }

  function mcpMsg(e) {
    const c = e && e.code;
    if (c === 'server_not_connected' || c === 'server_not_found') return "Gmail isn't connected. Check claude.ai Settings → Connectors.";
    if (c === 'needs_reauth') return 'Gmail needs reconnecting: claude.ai Settings → Connectors.';
    if (c === 'selection_required') return 'You have more than one Gmail connector. Choose one when Claude asks, then try again.';
    if (c === 'approval_required') return 'This needs your approval. Try again and choose Allow.';
    if (c === 'not_in_manifest' || c === 'blocked_by_policy') return "Gmail isn't available to this page.";
    if (c === 'held_export') return (e && e.message) || "Connectors can't run on this page here.";
    if (c === 'response_too_large') return 'That search returned too much. Narrow it, for example with a destination.';
    if (c === 'tool_error') return 'Gmail reported an error: ' + String((e && e.message) || '').slice(0, 200);
    return "Gmail didn't answer. Try again in a moment.";
  }
  function sampleMsg(e) {
    const c = e && e.code;
    if (c === 'not_granted' || c === 'sampling_disabled' || c === 'not_declared' || c === 'capability_disabled' || c === 'capability_removed') return "Claude isn't allowed to read emails for this page.";
    if (c === 'rate_limited') return e.reason === 'usage_limit' ? "You've reached your Claude usage limit. Try again later." : 'Too many requests at once. Wait a minute and try again.';
    if (c === 'session_expired') return 'Sign in to Claude again, then retry.';
    if (c === 'invalid_json' || c === 'empty_completion') return "Claude couldn't turn this email into bookings. Try it again on its own.";
    if (c === 'refused') return 'Claude declined to read this email.';
    if (c === 'prompt_too_large') return 'This email thread is too long to read.';
    return 'Reading failed. Try again.';
  }
  const payloadOf = r => { const p = r && r.payload; if (typeof p === 'string') { try { return JSON.parse(p); } catch (e) { return {}; } } return p || {}; };

  async function gmSearch(more) {
    const q = $('#gm-q').value.trim();
    imp.q = q;
    const res = $('#gm-res');
    if (!more) { imp.threads = []; imp.next = ''; imp.sel.clear(); imp.found = []; $('#gm-prev').innerHTML = ''; }
    res.insertAdjacentHTML('beforeend', '<p class="note" id="gm-wait">Searching…</p>');
    const mine = imp;
    try {
      const r = await caps.mcp.callTool('Gmail', 'search_threads', Object.assign({ query: q, pageSize: 20, view: 'THREAD_VIEW_SUMMARY' }, more && imp.next ? { pageToken: imp.next } : {}));
      if (imp !== mine) return;
      const p = payloadOf(r);
      imp.next = typeof p.nextPageToken === 'string' ? p.nextPageToken : '';
      for (const t of Array.isArray(p.threads) ? p.threads : []) {
        const m = (Array.isArray(t.messages) && t.messages[0]) || {};
        const id = String(t.id || m.threadId || '');
        if (!id || imp.threads.some(x => x.id === id)) continue;
        const who = Array.isArray(m.addressDisplayNames) && m.addressDisplayNames[0] && m.addressDisplayNames[0].displayName;
        imp.threads.push({ id, subject: String(m.subject || t.subject || '(no subject)'), from: String(who || m.sender || ''), date: String(m.date || ''), snippet: String(m.snippet || t.snippet || ''), url: safeUrl(t.viewUrl || m.viewUrl) });
      }
      renderGmRes();
    } catch (e) {
      if (imp !== mine) return;
      const w = $('#gm-wait'); if (w) w.remove();
      res.insertAdjacentHTML('beforeend', `<p class="note warn" role="alert">${esc(mcpMsg(e))}</p>`);
    }
  }
  function gmDate(iso) { const d = new Date(iso); return isNaN(d) ? '' : T.fmtDay(T.localToday(d), d.getFullYear() !== new Date().getFullYear()); }
  function renderGmRes() {
    const res = $('#gm-res');
    if (!res) return;
    const imported = new Set([...S.items.values()].filter(i => i.tripId === imp.tripId && i.source && i.source.threadId).map(i => i.source.threadId));
    if (!imp.threads.length) { res.innerHTML = '<p class="note">No emails match. Try fewer words or a longer period.</p>'; return; }
    res.innerHTML = `<p class="hint">${imp.threads.length} emails. Tick the bookings for this trip (up to 10 at a time).</p>
      <div class="gm-list">${imp.threads.map(t => `<label class="gm-row"><input type="checkbox" class="gm-cb" value="${esc(t.id)}"${imp.sel.has(t.id) ? ' checked' : ''}><span><b>${esc(t.subject)}</b><small>${esc([t.from, gmDate(t.date)].filter(Boolean).join(' · '))}${imported.has(t.id) ? '<span class="badge">Already added</span>' : ''}</small><small class="snip">${esc(t.snippet)}</small></span></label>`).join('')}</div>
      <div class="acts">${imp.next ? '<button class="sm" data-a="gmmore">More emails</button>' : ''}<span class="sp"></span><button class="pri" id="gm-read" data-a="gmread"${imp.sel.size ? '' : ' disabled'}>Read ${imp.sel.size || ''} selected</button></div>`;
  }
  function clip(s, n) {
    s = String(s).replace(/https?:\/\/\S+/g, m => (m.length > 90 ? '[link]' : m)).replace(/[ \t\u00a0]+/g, ' ').replace(/\n\s*\n\s*\n+/g, '\n\n');
    return s.length > n ? s.slice(0, n) + '\n[cut]' : s;
  }
  async function gmRead() {
    const ids = [...imp.sel];
    if (!ids.length) return;
    const trip = S.trips.get(imp.tripId);
    const mine = imp;
    imp.ctl = new AbortController();
    const sig = imp.ctl.signal;
    imp.found = [];
    $('#gm-prev').innerHTML = '';
    const prog = $('#gm-prog');
    let done = 0, stopAll = '';
    const errors = [], empties = [];
    const show = () => { if (prog && imp === mine) prog.innerHTML = `<div class="busy"><span class="spin" aria-hidden="true"></span><span>Reading ${Math.min(done + 1, ids.length)} of ${ids.length}… Claude can take up to a minute per email.</span><button class="sm" data-a="gmstop">Stop</button></div>`; };
    show();
    const btn = $('#gm-read'); if (btn) btn.disabled = true;
    await pool(ids.map(id => async () => {
      if (sig.aborted || stopAll) return;
      const th = imp.threads.find(t => t.id === id) || { subject: '', url: '' };
      try {
        const r = await caps.mcp.callTool('Gmail', 'get_thread', { threadId: id, messageFormat: 'PLAIN_TEXT' }, { signal: sig });
        const msgs = (Array.isArray(payloadOf(r).messages) ? payloadOf(r).messages : []).slice().reverse();
        const body = clip(msgs.map(m => `Subject: ${m.subject || ''}\nFrom: ${m.sender || ''}\nDate: ${m.date || ''}\n\n${m.plaintextBody || m.snippet || ''}`).join('\n\n-----\n\n'), 18000);
        let data;
        try { data = await caps.sample.json(T.extractPrompt(trip, body, T.localToday()), { signal: sig }); } catch (e) {
          if (['not_granted', 'sampling_disabled', 'not_declared', 'capability_disabled', 'capability_removed', 'rate_limited', 'session_expired'].includes(e && e.code)) stopAll = sampleMsg(e);
          throw Object.assign({ who: 'claude' }, e);
        }
        const list = data && Array.isArray(data.items) ? data.items : Array.isArray(data) ? data : [];
        let n = 0;
        for (const raw of list) { const it = T.normItem(raw); if (it) { n++; imp.found.push(Object.assign(it, { source: { kind: 'gmail', threadId: id, url: th.url, subject: th.subject.slice(0, 200) } })); } }
        if (!n) empties.push(th.subject);
      } catch (e) {
        if (!(e && e.code === 'cancelled')) errors.push({ subject: th.subject, msg: e && e.who === 'claude' ? sampleMsg(e) : mcpMsg(e) });
      }
      done++;
      if (!sig.aborted) show();
    }), 2);
    if (imp !== mine) return;
    prog.innerHTML = stopAll ? `<p class="note warn" role="alert">${esc(stopAll)}</p>` : sig.aborted ? '<p class="note">Stopped.</p>' : '';
    if (btn) btn.disabled = false;
    imp.ctl = null;
    renderGmPrev(errors, empties);
  }
  function renderGmPrev(errors, empties) {
    const box = $('#gm-prev');
    if (!box) return;
    const trip = S.trips.get(imp.tripId);
    const existing = tripItems(imp.tripId);
    const { dup } = T.mergeItems(existing, imp.found);
    const dupSet = new Set(dup);
    const rows = imp.found.map((it, k) => {
      const out = trip && trip.start && it.start && (it.start.slice(0, 10) < trip.start || it.start.slice(0, 10) > (trip.end || trip.start));
      const badges = (dupSet.has(it) ? '<span class="badge">Already in trip</span>' : '') + (it.cancelled ? '<span class="badge w">Cancelled</span>' : '') + (out ? '<span class="badge w">Outside trip dates</span>' : '');
      const on = !dupSet.has(it) && !it.cancelled;
      const leg = T.TRANSPORT.includes(it.type) && it.from && it.to && !/→/.test(it.title) ? ' · ' + it.from + ' → ' + it.to : '';
      return `<label class="gm-row"><input type="checkbox" class="gp-cb" value="${k}"${on ? ' checked' : ''}><span><b>${esc(T.TYPE_LABEL[it.type] + ': ' + it.title + leg)}</b><small>${esc(whenLine(it).replace(/\n/g, ' · '))}</small>${it.confirmation ? `<small>Confirmation ${esc(it.confirmation)}</small>` : ''}<small>${badges}</small></span></label>`;
    }).join('');
    const notes = errors.map(e => `<p class="note warn">${esc(e.subject || 'An email')}: ${esc(e.msg)}</p>`).join('') +
      (empties.length ? `<p class="note">No booking found in: ${esc(empties.join('; '))}</p>` : '');
    box.innerHTML = notes + (imp.found.length ? `<h3 class="gh3">Found ${imp.found.length} ${imp.found.length === 1 ? 'booking' : 'bookings'}</h3><p class="hint">Untick anything you don't want. You can edit each one after adding.</p><div class="gm-list">${rows}</div><div class="acts"><span class="sp"></span><button class="pri" data-a="gmadd">Add ticked bookings</button></div>` : '');
  }
  function gmAdd() {
    const picks = $$('.gp-cb', dlgIn).filter(c => c.checked).map(c => imp.found[+c.value]).filter(Boolean);
    if (!picks.length) { toast('Nothing ticked'); return; }
    const base = Date.now();
    pool(picks.map((it, k) => () => store.put('items', uid('i'), Object.assign({}, it, { tripId: imp.tripId, created: base + k, updated: base + k }))), 4);
    fitTripDates(imp.tripId, picks.flatMap(i => [i.start, i.end]));
    closeDlg();
    toast('Added ' + picks.length + (picks.length === 1 ? ' booking' : ' bookings'));
  }

  function impCheck() {
    const box = $('#im-prev');
    let res;
    try { res = T.normalizeImport(T.parseJSONText($('#im-text').value)); } catch (e) { box.innerHTML = `<p class="note warn" role="alert">${esc(e.message)}</p>`; imp.parsed = null; return; }
    imp.parsed = res;
    const trips = [...S.trips.values()];
    const into = S.trips.get(imp.tripId);
    let h = '';
    if (into) {
      const items = res.trips.flatMap(t => t.items), pack = res.trips.flatMap(t => t.packing);
      const { add, dup } = T.mergeItems(tripItems(into.id), items);
      const have = new Set(tripPack(into.id).map(p => T.packKey(p.text)));
      const newPack = pack.filter(p => !have.has(T.packKey(p.text)));
      h += `<p>Adds <b>${add.length}</b> ${add.length === 1 ? 'booking' : 'bookings'}${newPack.length ? ` and <b>${newPack.length}</b> packing ${newPack.length === 1 ? 'item' : 'items'}` : ''} to ${esc(into.name)}.${dup.length ? ` ${dup.length} already there will be skipped.` : ''}</p>`;
    } else {
      h += res.trips.map((t, k) => {
        const name = t.name || t.destination || 'Imported trip';
        const match = trips.find(x => (x.name || '').toLowerCase() === name.toLowerCase());
        return `<label class="form imp-t">${esc(name)}: ${t.items.length} ${t.items.length === 1 ? 'booking' : 'bookings'}${t.packing.length ? ', ' + t.packing.length + ' packing items' : ''}
          <select id="imp-to-${k}"><option value="">Create as a new trip</option>${trips.map(x => `<option value="${esc(x.id)}"${match && match.id === x.id ? ' selected' : ''}>Add to ${esc(x.name)}</option>`).join('')}</select></label>`;
      }).join('');
    }
    if (res.templates.length) h += `<p>Also ${res.templates.length} saved packing ${res.templates.length === 1 ? 'list' : 'lists'}.</p>`;
    box.innerHTML = h + '<div class="acts"><span class="sp"></span><button class="pri" data-a="impdo">Import</button></div>';
  }
  function impDo() {
    const res = imp && imp.parsed;
    if (!res) return;
    const tasks = [];
    let nItems = 0;
    const base = Date.now();
    const addTo = (tripId, t, isNew) => {
      const { add } = isNew ? { add: T.mergeItems([], t.items).add } : T.mergeItems(tripItems(tripId), t.items);
      const have = new Set(isNew ? [] : tripPack(tripId).map(p => T.packKey(p.text)));
      add.forEach((it, k) => { nItems++; tasks.push(() => store.put('items', uid('i'), Object.assign({}, it, { tripId, created: base + k, updated: base + k }))); });
      t.packing.filter(p => !have.has(T.packKey(p.text)) && have.add(T.packKey(p.text))).forEach((p, k) => tasks.push(() => store.put('packing', uid('p'), Object.assign({}, p, { tripId, order: base + k }))));
      if (!isNew) fitTripDates(tripId, add.flatMap(i => [i.start, i.end]));
    };
    let firstNew = '';
    if (imp.tripId && S.trips.has(imp.tripId)) {
      addTo(imp.tripId, { items: res.trips.flatMap(t => t.items), packing: res.trips.flatMap(t => t.packing) }, false);
    } else {
      res.trips.forEach((t, k) => {
        const sel = $('#imp-to-' + k);
        const target = sel && sel.value && S.trips.has(sel.value) ? sel.value : '';
        if (target) { addTo(target, t, false); return; }
        const id = uid('t');
        if (!firstNew) firstNew = id;
        store.put('trips', id, { name: t.name || t.destination || 'Imported trip', destination: t.destination, start: t.start, end: t.end || t.start, notes: t.notes, created: base, updated: base });
        addTo(id, t, true);
      });
    }
    const names = new Set([...S.templates.values()].map(t => (t.name || '').toLowerCase()));
    res.templates.filter(t => !names.has(t.name.toLowerCase())).forEach(t => tasks.push(() => store.put('templates', uid('l'), { name: t.name, items: t.items, updated: base })));
    pool(tasks, 4);
    closeDlg();
    toast('Imported ' + nItems + (nItems === 1 ? ' booking' : ' bookings'));
    if (firstNew && res.trips.length === 1) go('trip-' + firstNew);
  }

  /* ---------- toast ---------- */
  let toastT = 0;
  function hideToast() { const el = $('#toast'); el.hidden = true; el.innerHTML = ''; }
  function toast(msg, act, fn) {
    const el = $('#toast');
    const host = dlg.open ? dlg : document.body;
    if (el.parentNode !== host) host.appendChild(el);
    el.innerHTML = `<span>${esc(msg)}</span>${act ? `<button type="button" id="toast-b">${esc(act)}</button>` : ''}`;
    el.hidden = false;
    if (act) $('#toast-b').onclick = () => { hideToast(); fn(); };
    clearTimeout(toastT);
    toastT = setTimeout(hideToast, act ? 8000 : 2600);
  }

  /* ---------- events ---------- */
  const A = {
    home: () => go('trips'),
    open: b => go('trip-' + b.dataset.id),
    tab: b => go('trip-' + st.route.id + (b.dataset.tab === 'plan' ? '' : '-' + b.dataset.tab)),
    newtrip: () => openTrip(null),
    edittrip: () => openTrip(S.trips.get(st.route.id)),
    deltrip: () => {
      const t = S.trips.get(edit && edit.id);
      if (!t) return;
      const list = [['trips', t]].concat(tripItems(t.id).map(i => ['items', i]), tripPack(t.id).map(p => ['packing', p]), [...S.ideas.values()].filter(x => x.tripId === t.id).map(x => ['ideas', x]));
      closeDlg();
      removeWithUndo(list, 'Deleted ' + t.name);
      go('trips');
    },
    additem: () => openItem(null),
    addmeal: b => { const m = T.MEALS[b.dataset.meal]; openItem(null, { type: 'restaurant', title: '', start: b.dataset.date + 'T' + m.start, end: b.dataset.date + 'T' + m.end }); },
    addact: b => openItem(null, { type: 'activity', title: '', start: b.dataset.date }),
    ideas: b => openIdeas(b.dataset.date, b.dataset.meal),
    ideamore: () => askIdeas(true),
    ideastop: () => { if (idea && idea.ctl) idea.ctl.abort(); },
    ideaadd: b => addIdea(+b.dataset.i),
    bufrules: () => openSettings(),
    bufreset: () => { store.put('prefs', 'buffers', Object.assign({}, T.DEFAULT_BUFFERS)); closeDlg(); toast('Buffers reset'); },
    detail: b => openDetail(b.dataset.id),
    edititem: b => openItem(S.items.get(b.dataset.id)),
    delitem: () => { const it = S.items.get(edit && edit.id); if (!it) return; closeDlg(); removeWithUndo([['items', it]], 'Deleted ' + it.title); },
    close: () => closeDlg(),
    copy: b => copy(b.dataset.copyFrom ? $('#' + b.dataset.copyFrom).value : b.dataset.copy),
    settings: () => openSettings(),
    export: () => openExport(),
    import: () => openImport(),
    imptab: b => impTab(b.dataset.k),
    gmq: b => { const q = $('#gm-q'); q.value = b.dataset.reset ? b.dataset.q : (q.value.trim() + ' ' + b.dataset.q).trim(); },
    gmsearch: () => gmSearch(false),
    gmmore: () => gmSearch(true),
    gmread: () => gmRead(),
    gmstop: () => { if (imp && imp.ctl) imp.ctl.abort(); },
    gmadd: () => gmAdd(),
    impcheck: () => impCheck(),
    impdo: () => impDo(),
    pkadd: () => addPack(),
    pkdel: b => { const p = S.packing.get(b.dataset.id); if (p) removeWithUndo([['packing', p]], 'Removed ' + p.text); },
    pkreset: () => { const list = tripPack(st.route.id).filter(p => p.done); pool(list.map(p => () => store.put('packing', p.id, Object.assign({}, p, { done: false }))), 4); },
    pktpl: () => openTemplates(),
    pkday: () => openPerDay(),
    pktplapply: b => openTplPick(b.dataset.k),
    pktpldo: () => applyPicked(),
    tpall: b => { $$('.tp-cb', dlgIn).forEach(c => { c.checked = !!b.dataset.on; }); tpCount(); },
    pkedit: b => openPackEdit(b.dataset.id),
    pkdeledit: () => { const p = S.packing.get(edit && edit.id); if (!p) return; closeDlg(); removeWithUndo([['packing', p]], 'Removed ' + p.text); },
    pktpldel: b => { const t = S.templates.get(b.dataset.id); if (!t) return; closeDlg(); removeWithUndo([['templates', t]], 'Deleted list ' + t.name); },
    pksave: () => openSaveTpl(),
  };
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-a]');
    if (b && !b.disabled) {
      if (!store && !['close', 'home', 'settings'].includes(b.dataset.a)) { toast('Still loading your trips…'); return; }
      const fn = A[b.dataset.a];
      if (fn) fn(b, e);
      return;
    }
    if (e.target === dlg) closeDlg(); // tap on the backdrop
  });
  document.addEventListener('change', e => {
    const t = e.target;
    if (t.matches('[data-pk]')) { const p = S.packing.get(t.dataset.pk); if (p) store.put('packing', p.id, Object.assign({}, p, { done: t.checked })); }
    else if (t.matches('.tp-cb')) tpCount();
    else if (t.id === 'it-type') typeUI();
    else if (t.matches('.gm-cb')) {
      if (t.checked && imp.sel.size >= 10) { t.checked = false; toast('Up to 10 emails at a time'); return; }
      t.checked ? imp.sel.add(t.value) : imp.sel.delete(t.value);
      const b = $('#gm-read'); if (b) { b.disabled = !imp.sel.size; b.textContent = 'Read ' + (imp.sel.size || '') + ' selected'; }
    } else if (t.name === 'tfmt') {
      st.h12 = t.value === '12';
      try { localStorage.setItem('tb:h12', st.h12 ? '1' : '0'); } catch (x) { /* ignore */ }
      render();
    } else if (t.id === 'im-file' && t.files && t.files[0]) {
      const f = t.files[0];
      if (f.size > 5e6) { toast('That file is too big to be a trip file.'); return; }
      f.text().then(s => { $('#im-text').value = s; impCheck(); }).catch(() => toast("Couldn't read that file."));
    }
  });
  document.addEventListener('submit', e => {
    if (e.target.id === 'f-item') saveItem(e);
    else if (e.target.id === 'f-trip') saveTrip(e);
    else if (e.target.id === 'f-tpl') saveTpl(e);
    else if (e.target.id === 'f-pkedit') savePackEdit(e);
    else if (e.target.id === 'f-perday') savePerDay(e);
    else if (e.target.id === 'f-ideas') { e.preventDefault(); askIdeas(false); }
    else if (e.target.id === 'f-buf') {
      e.preventDefault();
      const b = {};
      for (const k of Object.keys(T.DEFAULT_BUFFERS)) { const v = Math.round(Number($('#bf-' + k).value)); b[k] = Number.isFinite(v) && v >= 0 && v <= 600 ? v : T.DEFAULT_BUFFERS[k]; }
      store.put('prefs', 'buffers', b);
      toast('Buffers saved');
    }
    else e.preventDefault();
  });
  document.addEventListener('input', e => {
    if (e.target.id === 'pd-n') pdSum();
    if (e.target.id === 'id-near') { const a = $('#id-maps'); if (a) a.href = T.mapsUrl('restaurants near ' + e.target.value.trim()); }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.id === 'pk-text') { e.preventDefault(); addPack(); }
  });
  addEventListener('claude:export', e => {
    if (st.route.view === 'trip') {
      e.detail.setRows('#panel', tripItems(st.route.id).map(i => ({ Type: T.TYPE_LABEL[i.type], Title: i.title, Start: i.start, End: i.end, From: i.from, To: i.to, Confirmation: i.confirmation, 'Booked with': i.provider, Details: i.details, Address: i.address, Phone: i.phone, Notes: i.notes })));
    } else {
      e.detail.setRows('#main', [...S.trips.values()].map(t => ({ Trip: t.name, Destination: t.destination, Start: t.start, End: t.end })));
    }
  });

  /* ---------- keep an open editor across page updates ---------- */
  const hot = window.claude && window.claude.hot;
  function readForm() {
    const v = {};
    $$('input[id],select[id],textarea[id]', dlgIn).forEach(e => { v[e.id] = e.value; });
    return v;
  }
  if (hot && hot.snapshot) hot.snapshot(() => ({ h: cur, ed: edit && dlg.open ? { kind: edit.kind, id: edit.id, v: readForm() } : null }));
  function restoreEditor(ed) {
    if (!ed || !store) return;
    if (ed.kind === 'trip') openTrip(ed.id ? S.trips.get(ed.id) : null);
    else if (ed.kind === 'item' && st.route.view === 'trip') openItem(ed.id ? S.items.get(ed.id) : null);
    else return;
    for (const [id, val] of Object.entries(ed.v || {})) { const e = document.getElementById(id); if (e && dlgIn.contains(e) && e.type !== 'file') e.value = val; }
    typeUI();
  }
  async function start(d) {
    d = d || {};
    if (d.h && !cur) { cur = d.h; try { location.hash = d.h; } catch (e) { /* ignore */ } }
    if (!cur) cur = 'trips';
    st.route = parseRoute(cur);
    if (st.route.view === 'trip') { st.tab = st.route.tab; st.scrollToday = true; }
    render();
    await init();
    if (d.ed) {
      const wait = setInterval(() => { if (st.mode === 'local' || st.live.has('trips')) { clearInterval(wait); restoreEditor(d.ed); } }, 300);
      setTimeout(() => clearInterval(wait), 15000);
    }
  }
  if (hot && hot.ready) hot.ready(start); else start(hot && hot.data);

  /* Offline copy of the app. Only outside Claude (for example GitHub Pages), where these files are ours to save. */
  if (!window.claude && 'serviceWorker' in navigator && (location.protocol === 'https:' || /^(localhost|127\.0\.0\.1)$/.test(location.hostname))) {
    addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => { /* no offline copy; the app still works online */ }); });
  }
}
