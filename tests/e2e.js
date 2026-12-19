// Browser test of the app in "this browser only" mode (no Claude runtime).
// Run: node tests/e2e.js   (optional: FONTS_DIR=<folder of Barlow .woff2 files>, SHOTS_DIR=<folder>)
const { chromium } = require('playwright');
const http = require('http');
const fs = require('fs');
const path = require('path');
const T = require('../logic.js');

const ROOT = path.join(__dirname, '..');
const FONTS = process.env.FONTS_DIR || '';
const OUT = process.env.SHOTS_DIR || path.join(__dirname, 'shots');
fs.mkdirSync(OUT, { recursive: true });

const fails = [];
const ok = (cond, msg) => { if (!cond) fails.push(msg); console.log((cond ? 'PASS ' : 'FAIL ') + msg); };

// The offline tests change what the server does: a different page title, a slow answer, or none at all.
const srv = { titleSuffix: '', delayMs: 0, hits: 0 };
const server = http.createServer((req, res) => {
  const p = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/^\/+/, '') || 'index.html');
  if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  const type = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }[path.extname(p)] || 'application/octet-stream';
  srv.hits++;
  setTimeout(() => {
    res.writeHead(200, { 'content-type': type });
    if (srv.titleSuffix && p.endsWith('index.html')) return res.end(fs.readFileSync(p, 'utf8').replace('<title>Trip book</title>', '<title>Trip book' + srv.titleSuffix + '</title>'));
    fs.createReadStream(p).pipe(res);
  }, srv.delayMs);
});

(async () => {
  await new Promise(r => server.listen(0, r));
  const base = 'http://127.0.0.1:' + server.address().port + '/index.html';
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)/.test(m.text())) errors.push('console: ' + m.text()); });

  // Serve Google Fonts locally when a font folder is given; otherwise just block them.
  const fonts = async page => {
  await page.route(/fonts\.googleapis\.com/, route => {
    if (!FONTS) return route.fulfill({ status: 200, contentType: 'text/css', body: '' });
    const css = [['Barlow', 'barlow'], ['Barlow Condensed', 'barlow-condensed']].flatMap(([fam, f]) => [400, 500, 600, 700].map(w =>
      `@font-face{font-family:'${fam}';font-weight:${w};font-style:normal;src:url(https://fonts.gstatic.com/local/${f}-latin-${w}-normal.woff2) format('woff2')}`)).join('\n');
    route.fulfill({ status: 200, contentType: 'text/css', body: css });
  });
  await page.route(/fonts\.gstatic\.com/, route => {
    const f = FONTS && path.join(FONTS, path.basename(new URL(route.request().url()).pathname));
    if (f && fs.existsSync(f)) route.fulfill({ status: 200, contentType: 'font/woff2', body: fs.readFileSync(f) });
    else route.fulfill({ status: 404, body: '' });
  });
  };
  await fonts(page);

  const settle = () => page.waitForTimeout(120);
  const shot = async name => { await page.waitForTimeout(150); await page.screenshot({ path: path.join(OUT, name + '.png'), fullPage: true }); };
  const noSideScroll = async label => {
    const w = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
    ok(w[0] <= w[1], `${label}: no sideways scroll (${w[0]} <= ${w[1]})`);
  };

  // ---------- empty state ----------
  await page.goto(base);
  await page.waitForSelector('.empty h2');
  ok(await page.textContent('.empty h2') === 'No trips yet', 'empty home shows "No trips yet"');
  await noSideScroll('empty home');
  await shot('01-empty');

  // ---------- create a trip that is under way (started yesterday, ends in 3 days) ----------
  const today = T.localToday();
  const start = T.addDays(today, -1), end = T.addDays(today, 3);
  await page.click('[data-a=newtrip] >> nth=0');
  await page.fill('#tr-name', 'Chicago test');
  await page.fill('#tr-dest', 'Chicago, IL');
  // validation: last day before first day
  await page.fill('#tr-start', end);
  await page.fill('#tr-end', start);
  await page.click('#f-trip button[type=submit]');
  ok((await page.textContent('#tr-err')).includes('before the first day'), 'trip form rejects last day before first day');
  await page.fill('#tr-start', start);
  await page.fill('#tr-end', end);
  await page.click('#f-trip button[type=submit]');
  await page.waitForSelector('.band h1');
  ok(await page.textContent('.band h1') === 'Chicago test', 'new trip opens');
  ok((await page.textContent('.pill')) === 'Day 2 of 5', 'status pill says Day 2 of 5');
  ok(/^#trip-[a-z0-9]+$/.test(await page.evaluate(() => location.hash)), 'URL hash names the trip');

  // ---------- import bookings by pasting JSON (like an answer from another AI) ----------
  const d = n => T.addDays(today, n);
  const answer = 'Sure! Here is your JSON:\n```json\n' + JSON.stringify({
    app: 'trip-book', version: 1, trips: [{
      name: 'Chicago', items: [
        { type: 'flight', title: 'AC 1234', from: 'YUL', to: 'ORD', start: d(-1) + 'T09:15', end: d(-1) + 'T10:40', confirmation: 'ABC123', provider: 'Air Canada', details: 'Seat 14C' },
        { type: 'hotel', title: 'The Example Hotel', start: d(-1) + 'T15:00', end: d(3) + 'T11:00', confirmation: '95345750', address: '208 S LaSalle St, Chicago, IL', phone: '+1 312 555 0100' },
        { type: 'car', title: 'Hertz compact', start: d(0) + 'T08:00', end: d(2) + 'T18:00', address: "O'Hare airport", confirmation: 'H-77' },
        { type: 'restaurant', title: 'Dinner <b>not bold</b>', start: d(0) + 'T23:58' },
        { type: 'activity', title: 'Architecture boat tour', start: d(1) + 'T10:00', end: d(1) + 'T11:30', link: 'https://example.com/tour' },
        { type: 'flight', title: 'AC 1235', from: 'ORD', to: 'YUL', start: d(3) + 'T23:30', end: d(4) + 'T02:10', confirmation: 'ABC123' },
        { type: 'hotel', title: 'Cancelled place', status: 'cancelled', start: d(0) },
      ], packing: [{ text: 'Passport', cat: 'Documents' }],
    }],
  }) + '\n```\nHave a great trip!';
  await page.click('.bar [data-a=import]');
  ok(await page.locator('#it-gmail').count() === 0, 'no Gmail tab outside Claude');
  ok(await page.getAttribute('#it-file', 'aria-selected') === 'true', 'File tab opens first outside Claude');
  await page.click('#it-prompt');
  ok((await page.inputValue('#pr-text')).includes('"Chicago test"'), 'AI prompt names the trip');
  await page.click('#it-file');
  await page.fill('#im-text', answer);
  await page.click('[data-a=impcheck]');
  const prev = await page.textContent('#im-prev');
  ok(/Adds 6 bookings and 1 packing item/.test(prev), 'import preview counts 6 bookings (cancelled one dropped) and 1 packing item: ' + prev.trim());
  await page.click('[data-a=impdo]');
  await page.waitForSelector('.day');

  // ---------- plan ----------
  ok(await page.locator('#day-' + today + ' em').textContent() === 'Today', 'today is marked');
  const days = await page.$$eval('.day .dh b', els => els.map(e => e.textContent));
  ok(days.length === 5, 'one section per trip day (red-eye stays on its departure day): ' + days.length);
  ok(await page.locator('.next').count() === 1, 'next-up card shows for a trip under way');
  const t0 = await page.$$eval('#day-' + today + ' .ev:not(.slot) .tx b', els => els.map(e => e.textContent));
  ok(JSON.stringify(t0) === JSON.stringify(['Pick-up · Hertz compact', 'Dinner <b>not bold</b>']), 'today lists car pick-up then dinner, with HTML shown as text: ' + JSON.stringify(t0));
  ok(await page.locator('#day-' + today + ' .night').textContent() === 'Staying at The Example Hotel', 'hotel night shown on a middle day');
  const lastDay = await page.$$eval('#day-' + d(3) + ' .ev .tx', els => els.map(e => e.textContent.replace(/\s+/g, ' ').trim()));
  ok(lastDay.some(s => /AC 1235.*arrives 02:10 \(\+1\)/.test(s)), 'red-eye shows next-day arrival: ' + JSON.stringify(lastDay));
  await noSideScroll('plan');
  await shot('02-plan');

  // ---------- bookings ----------
  await page.click('#tab-bookings');
  ok(await page.evaluate(() => location.hash.endsWith('-bookings')), 'tab is in the URL');
  const groups = await page.$$eval('.gh', els => els.map(e => e.textContent));
  ok(JSON.stringify(groups) === JSON.stringify(['Transport', 'Stays', 'Car rentals', 'Plans']), 'booking groups: ' + JSON.stringify(groups));
  ok(await page.locator('.tk >> text=ABC123').count() >= 1, 'confirmation number shown');
  ok(await page.locator('a[href^="https://www.google.com/maps/search/"]').count() === 2, 'map links for the two addresses');
  ok(await page.locator('a[href="https://example.com/tour"]').count() === 1, 'manage-booking link');
  await noSideScroll('bookings');
  await shot('03-bookings');

  // ---------- add a booking by hand, with validation ----------
  await page.click('.fab');
  await page.selectOption('#it-type', 'train');
  ok(await page.textContent('#lg-s') === 'Departs', 'train labels say Departs');
  ok(await page.isVisible('#it-from'), 'from/to visible for trains');
  await page.fill('#it-sdate', d(2));
  await page.fill('#it-stime', '14:00');
  await page.fill('#it-edate', d(1));
  await page.fill('#it-etime', '15:00');
  await page.click('#f-item button[type=submit]');
  ok((await page.textContent('#it-err')).includes('ends before it starts'), 'item form rejects an end before the start');
  await page.fill('#it-edate', '');
  await page.fill('#it-etime', '01:30');
  await page.fill('#it-from', 'chi');
  await page.fill('#it-to', 'mke');
  await page.click('#f-item button[type=submit]');
  await page.waitForTimeout(100);
  const train = await page.evaluate(() => JSON.parse(localStorage.getItem('tripbook:v1')).items);
  const tr = Object.values(train).find(i => i.type === 'train');
  ok(tr && tr.title === 'CHI → MKE' && tr.end === d(3) + 'T01:30', 'train saved with title from codes and next-day arrival: ' + JSON.stringify(tr && [tr.title, tr.start, tr.end]));
  await page.selectOption('#it-type', 'hotel').catch(() => {}); // dialog is closed; ignore

  // ---------- detail sheet, copy, delete with undo ----------
  await page.click('#tab-plan');
  await page.click('.ev >> text=Architecture boat tour');
  ok(await page.isVisible('dialog .tk'), 'tapping an event opens its card');
  await page.click('dialog [data-a=edititem]');
  await page.click('dialog [data-a=delitem]');
  await settle();
  ok(await page.locator('.ev >> text=Architecture boat tour').count() === 0, 'deleted booking disappears');
  ok(await page.isVisible('#toast-b'), 'undo offered');
  await page.click('#toast-b');
  await page.waitForTimeout(100);
  ok(await page.locator('.ev >> text=Architecture boat tour').count() === 1, 'undo brings it back');

  // ---------- meal slots and activities ----------
  const slotNames = () => page.$$eval('#day-' + d(1) + ' .slot b', els => els.map(e => e.textContent));
  ok(JSON.stringify(await slotNames()) === '["Lunch","Dinner"]', 'a future day shows empty lunch and dinner slots');
  ok(await page.locator('#day-' + d(-1) + ' .slot').count() === 0, 'no meal slots on past days');
  await page.click('#day-' + d(1) + ' .slot[data-meal=lunch]');
  ok(await page.inputValue('#it-type') === 'restaurant' && await page.inputValue('#it-sdate') === d(1) && await page.inputValue('#it-stime') === '12:00' && await page.inputValue('#it-etime') === '13:00', 'lunch slot pre-fills a restaurant from 12:00 to 13:00');
  await page.fill('#it-title', 'Girl & the Goat');
  await page.click('#f-item button[type=submit]');
  await settle();
  ok(JSON.stringify(await slotNames()) === '["Dinner"]', 'booked lunch fills its slot');
  ok(await page.locator('#day-' + d(1) + ' .ev >> text=Girl & the Goat').count() === 1, 'restaurant appears in the day');
  ok(await page.locator('#day-' + d(1) + ' .ideas').count() === 1, 'the remaining dinner slot has an Ideas button');
  await page.click('#day-' + d(1) + ' .ideas[data-meal=dinner]');
  ok((await page.textContent('dialog h2')) === 'Dinner ideas', 'Ideas opens the dinner ideas dialog');
  ok(await page.locator('#id-ask').count() === 0, 'without Claude there is no Ask Claude button');
  const near0 = await page.inputValue('#id-near');
  ok(near0.length > 0 && (await page.getAttribute('#id-maps', 'href')) === T.mapsUrl('restaurants near ' + near0), 'Near is filled in and the Maps link searches it: ' + near0);
  await page.fill('#id-near', 'Wicker Park, Chicago');
  ok((await page.getAttribute('#id-maps', 'href')) === T.mapsUrl('restaurants near Wicker Park, Chicago'), 'Maps link follows the Near field');
  await page.click('dialog [data-a=close]');
  await page.click('#day-' + d(3) + ' [data-a=addact]');
  ok(await page.inputValue('#it-type') === 'activity' && await page.inputValue('#it-sdate') === d(3), 'Add activity pre-fills type and day');
  await page.fill('#it-title', 'Evening walk');
  await page.fill('#it-stime', '21:00');
  await page.fill('#it-etime', '22:00');
  await page.click('#f-item button[type=submit]');
  await settle();
  const warnTxt = await page.locator('#day-' + d(3) + ' .gwarn').allTextContents();
  ok(warnTxt.includes('Tight: 1h 30m after Evening walk, plan for 2h'), 'plan warns about a tight connection before the flight: ' + JSON.stringify(warnTxt));

  // ---------- timeline (Gantt) ----------
  await page.click('#tab-timeline');
  ok(await page.evaluate(() => location.hash.endsWith('-timeline')), 'timeline tab is in the URL');
  const d1rows = await page.$$eval('#tl-' + d(1) + ' .glab', els => els.map(e => e.textContent));
  ok(JSON.stringify(d1rows) === JSON.stringify(['…–01:28 (est.)Dinner <b>not bold</b>', '10:00–11:30Architecture boat tour', '12:00–13:00Girl & the Goat']), 'timeline rows for a day, including last night\'s late dinner spilling past midnight: ' + JSON.stringify(d1rows));
  const gapTxt = await page.$$eval('#tl-' + d(1) + ' .ggap .gtxt', els => els.map(e => e.textContent));
  ok(JSON.stringify(gapTxt) === JSON.stringify(['8h 32m free (estimated)', '30m buffer']), 'gap labels: ' + JSON.stringify(gapTxt));
  ok(await page.locator('#tl-' + d(3) + ' .ggap.tight .gtxt').textContent() === 'Tight: 1h 30m after Evening walk, plan for 2h', 'timeline flags the tight connection');
  const redeye = await page.$$eval('#tl-' + d(4) + ' .glab', els => els.map(e => e.textContent));
  ok(redeye.some(x => x.startsWith('…–02:10') && x.includes('AC 1235')), 'red-eye continues on the landing day: ' + JSON.stringify(redeye));
  ok(await page.locator('#tl-' + d(2) + ' .ggap.overlap').count() >= 1, 'car drop-off during the overnight train is flagged as an overlap');
  const lunchBar = await page.$eval('#tl-' + d(1) + ' .grow:has-text("Girl") .gbar', el => [el.style.left, el.style.width]);
  // one axis for the trip, 00:00-24:00 here because of overnight segments; 12:00 -> 50%, 60 min -> 4.17%
  ok(lunchBar[0] === '50%' && lunchBar[1] === '4.17%', 'lunch bar sits at 12:00 and lasts 1h on the axis: ' + lunchBar);
  ok(await page.locator('.gsum .note.warn').count() === 1, 'summary counts problems');
  const axes = await page.$$eval('.gaxis', els => [...new Set(els.map(e => e.textContent))]);
  ok(axes.length === 1, 'every day uses the same time axis: ' + JSON.stringify(axes));
  await noSideScroll('timeline');
  await shot('09-timeline');

  // ---------- buffer rules ----------
  await page.click('[data-a=bufrules]');
  await page.fill('#bf-beforeFlight', '60');
  await page.click('#f-buf button[type=submit]');
  await page.click('dialog [data-a=close]');
  await settle();
  ok(await page.locator('#tl-' + d(3) + ' .ggap.tight').count() === 0, 'a 60-minute rule clears the tight warning');
  await page.click('[data-a=bufrules]');
  ok(await page.inputValue('#bf-beforeFlight') === '60', 'buffer setting is remembered');
  await page.click('[data-a=bufreset]');
  await settle();
  ok(await page.locator('#tl-' + d(3) + ' .ggap.tight').count() === 1, 'reset brings the 2h rule back');
  await page.click('#tab-plan');

  // ---------- packing ----------
  await page.click('#tab-packing');
  await page.click('[data-a=pktpl]');
  const clothesRow = await page.textContent('[data-k="b:clothes"] small');
  ok(clothesRow === 'Adds 9 items', 'clothes list adds 9 items: ' + clothesRow);
  await page.click('[data-k="b:clothes"]');
  await page.waitForSelector('#tp-go');
  ok((await page.textContent('#tp-go')) === 'Add 9 items', 'tapping a list opens a picker with every item ticked');
  await page.click('[data-a=tpall]:not([data-on])');
  ok((await page.textContent('#tp-go')) === 'Nothing ticked' && await page.isDisabled('#tp-go'), 'Untick all disables the add button');
  await page.click('.tp-cb >> nth=0');
  ok((await page.textContent('#tp-go')) === 'Add 1 item', 'ticking one item adds one');
  await page.click('[data-a=tpall][data-on]');
  ok((await page.textContent('#tp-go')) === 'Add 9 items', 'Tick all brings back all 9');
  await page.click('#tp-go');
  await page.waitForSelector('.pk');
  const under = await page.textContent('.pk >> text=Underwear');
  ok(/× 5/.test(under), 'underwear quantity follows the 5-day trip: ' + under);
  await page.click('[data-a=pktpl]');
  ok((await page.textContent('[data-k="b:clothes"] small')) === 'Already on your list', 'applying a list twice adds nothing');
  await page.click('[data-k="b:essentials"]');
  await page.click('#tp-go');
  await page.fill('#pk-text', 'Umbrella x2');
  await page.selectOption('#pk-cat', 'Other');
  await page.press('#pk-text', 'Enter');
  await settle();
  ok(await page.inputValue('#pk-text') === '', 'add box clears after Enter');
  ok(await page.locator('.pk >> text=Umbrella').count() === 1, 'typed item added');
  // edit an item
  await page.click('[data-a=pkedit][aria-label="Edit Umbrella"]');
  ok(await page.inputValue('#pe-qty') === '2' && await page.inputValue('#pe-text') === 'Umbrella', 'Edit opens with the item and quantity');
  await page.fill('#pe-qty', '3');
  await page.click('#f-pkedit button[type=submit]');
  await settle();
  ok(/× 3/.test(await page.textContent('.pk >> text=Umbrella')), 'editing the quantity saves');
  // add per day: 2 a day over the 5-day trip
  await page.click('[data-a=pkday]');
  ok((await page.textContent('#pd-sum')).includes('1 per day × 5 days = 5'), 'per-day summary follows the trip length');
  await page.fill('#pd-text', 'Phone chargers');
  await page.fill('#pd-n', '2');
  ok((await page.textContent('#pd-sum')).includes('2 per day × 5 days = 10'), 'per-day summary updates as you type');
  await page.click('#f-perday button[type=submit]');
  await settle();
  ok(/× 10/.test(await page.textContent('.pk >> text=Phone chargers')), 'per-day item gets quantity 10');
  await page.click('[data-a=pkedit][aria-label="Edit Phone chargers"]');
  await page.click('[data-a=pkdeledit]');
  await settle();
  ok(await page.locator('.pk >> text=Phone chargers').count() === 0, 'Delete in the edit dialog removes the item');
  // type part of a word, let another render happen, check the text survives
  await page.fill('#pk-text', 'Half typ');
  await page.click('.pk label >> nth=0');
  await settle();
  ok(await page.inputValue('#pk-text') === 'Half typ', 'unsent text in the add box survives a re-render');
  await page.fill('#pk-text', '');
  await page.click('.pk label >> nth=1');
  await settle();
  const prog = await page.textContent('.prog');
  const total = await page.locator('.pk').count();
  ok(prog === `2 of ${total} packed`, 'progress counts ticks: ' + prog);
  await noSideScroll('packing');
  await shot('04-packing');

  // ---------- persistence ----------
  await page.reload();
  await page.waitForSelector('.pk');
  ok(await page.locator('.pk input:checked').count() === 2, 'ticks survive a reload');

  // ---------- home with hero, settings, 12-hour time, backup ----------
  await page.click('[data-a=home]');
  await page.waitForSelector('.hero');
  ok((await page.textContent('.hero-big')).replace(/\s+/g, ' ').trim() === 'Day 2of 5', 'hero shows Day 2 of 5');
  await page.click('[data-a=settings]');
  await page.check('#tf-12');
  await page.click('dialog [data-a=close]');
  await page.click('.hero');
  await page.waitForSelector('.day');
  const firstTime = await page.textContent('.ev .tm');
  ok(/(am|pm)$/.test(firstTime), '12-hour time applies: ' + firstTime);
  await page.click('[data-a=home]');
  await page.click('[data-a=settings]');
  await page.check('#tf-24');
  await page.click('dialog [data-a=export]');
  const backup = JSON.parse(await page.inputValue('#exp-text'));
  ok(backup.trips.length === 1 && backup.trips[0].items.length === 9 && backup.trips[0].packing.length === total, 'backup has 1 trip, 9 bookings and the packing list');
  await page.click('dialog [data-a=close]');
  await shot('05-home');
  await noSideScroll('home');

  // ---------- import the backup as a second trip from the home screen ----------
  backup.trips[0].name = 'Copy of Chicago';
  await page.click('.bar [data-a=import]');
  await page.fill('#im-text', JSON.stringify(backup));
  await page.click('[data-a=impcheck]');
  ok(await page.inputValue('#imp-to-0') === '', 'unmatched trip name defaults to a new trip');
  await page.click('[data-a=impdo]');
  await page.waitForSelector('.band h1');
  ok(await page.textContent('.band h1') === 'Copy of Chicago', 'imported trip opens');
  ok(await page.locator('#tab-bookings small').textContent() === '9', 'all 9 bookings came across');

  // ---------- delete a trip and undo ----------
  await page.click('[data-a=edittrip]');
  await page.click('[data-a=deltrip]');
  await page.waitForSelector('.hero');
  ok(await page.locator('.trip >> text=Copy of Chicago').count() === 0, 'deleted trip gone from list');
  await page.click('#toast-b');
  await page.waitForTimeout(150);
  ok(await page.locator('.trip >> text=Copy of Chicago').count() === 1, 'undo restores the trip');
  const after = await page.evaluate(() => { const s = JSON.parse(localStorage.getItem('tripbook:v1')); return Object.keys(s.items).length; });
  ok(after === 18, 'undo restores its bookings too (18 total): ' + after);

  // ---------- narrow phone and dark theme ----------
  await page.setViewportSize({ width: 360, height: 740 });
  await page.click('.hero');
  await page.waitForSelector('.day');
  await noSideScroll('plan at 360px');
  await page.click('#tab-timeline');
  await noSideScroll('timeline at 360px');
  await shot('10-timeline-360');
  await page.click('#tab-bookings');
  await noSideScroll('bookings at 360px');
  await page.click('.fab');
  await noSideScroll('editor at 360px');
  await shot('06-editor-360');
  await page.click('dialog [data-a=close]');
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
  await page.setViewportSize({ width: 390, height: 844 });
  await shot('07-bookings-dark');
  await page.click('#tab-plan');
  await shot('08-plan-dark');

  // ---------- inside Claude (fake runtime): restaurant ideas ----------
  {
    const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true, serviceWorkers: 'block' });
    const p2 = await ctx2.newPage();
    p2.on('pageerror', e => errors.push('claude-mode pageerror: ' + e.message));
    p2.on('console', m => { if (m.type() === 'error' && !/fonts\.(googleapis|gstatic)/.test(m.text())) errors.push('claude-mode console: ' + m.text()); });
    await fonts(p2);
    const D = n => T.addDays(today, n);
    await p2.addInitScript(([t0, t1, t2]) => {
      window.__calls = []; window.__mode = 'ok'; window.__aborted = 0;
      const data = {
        trips: { tp1: { name: 'Secret anniversary trip', destination: 'Paris, France', start: t0, end: t2, created: 1 } },
        items: {
          h1: { tripId: 'tp1', type: 'hotel', title: 'Hotel Lumière', start: t0 + 'T15:00', end: t2 + 'T11:00', address: '12 Rue de Rivoli, Paris', confirmation: 'CONF-ABC123', created: 1 },
          a1: { tripId: 'tp1', type: 'activity', title: 'Louvre tour', start: t1 + 'T09:30', end: t1 + 'T11:30', address: 'Musée du Louvre, Paris', confirmation: 'LV-777', created: 1 },
        },
        packing: {}, templates: {}, prefs: {}, ideas: {},
      };
      window.__data = data;
      const subs = {};
      const snap = c => ({ docs: Object.entries(data[c] || {}).map(([id, d]) => ({ id, data: () => JSON.parse(JSON.stringify(d)) })), metadata: { fromCache: false } });
      const emit = c => setTimeout(() => (subs[c] || []).forEach(f => f(snap(c))), 0);
      const db = { collection: c => ({
        onSnapshot(f) { (subs[c] = subs[c] || []).push(f); setTimeout(() => f(snap(c)), 0); return () => {}; },
        get: async () => snap(c),
        doc: id => ({ set: async d => { (data[c] = data[c] || {})[id] = JSON.parse(JSON.stringify(d)); emit(c); }, delete: async () => { delete data[c][id]; emit(c); } }),
      }) };
      const wait = (ms, signal) => new Promise((res, rej) => {
        const t = setTimeout(res, ms);
        if (signal) signal.addEventListener('abort', () => { clearTimeout(t); window.__aborted++; rej({ code: 'cancelled' }); });
      });
      const FIRST = [
        { name: 'Le Petit Bistro', cuisine: 'French', price: '$$', address: '3 Rue X, Paris', distance: '5 min walk', why: 'Classic bistro.', hours: '12:00–14:30', reservation: 'recommended', url: 'https://www.bistro.example/menu' },
        { name: 'Veggie Place', cuisine: 'Vegetarian', price: '$', distance: '8 min walk', why: 'All vegetarian.', reservation: 'walk-in', url: '' },
        { name: 'Evil <img src=x onerror=window.__xss=1>', url: 'javascript:window.__xss=1' },
      ];
      const MORE = [{ name: 'le petit bistro' }, { name: 'Noodle Bar', address: '9 Rue Y' }, { name: 'Crêperie' }];
      const json = async (input, opts) => {
        opts = opts || {};
        window.__calls.push({ input, webSearch: !!opts.webSearch });
        const m = window.__mode;
        if (m === 'slow') { await wait(60000, opts.signal); }
        await wait(60, opts.signal);
        if (m === 'rate') throw { code: 'rate_limited', reason: 'too_many' };
        if (m === 'searchfail' && opts.webSearch) throw { code: 'unknown', message: 'search broke' };
        if (m === 'empty') return { places: [] };
        return { places: /do not repeat/.test(input) ? MORE : FIRST };
      };
      const sample = Object.assign(async () => ({ text: '' }), { json, limits: async () => ({ webSearch: true }) });
      window.claude = { use: async n => (n === 'db' ? db : n === 'sample' ? sample : null) };
    }, [D(0), D(1), D(2)]);
    await p2.goto(base + '#trip-tp1');
    await p2.waitForSelector('#day-' + D(1));
    await p2.waitForTimeout(300); // let limits() resolve
    const calls = () => p2.evaluate(() => window.__calls);
    const s2 = () => p2.waitForTimeout(150);
    ok(await p2.locator('#day-' + D(1) + ' .ideas').count() === 2, 'Claude mode: day 2 has Ideas on lunch and dinner');

    await p2.click('#day-' + D(1) + ' .ideas[data-meal=lunch]');
    ok(await p2.inputValue('#id-near') === 'Musée du Louvre, Paris', 'lunch Near comes from the booking just before it');
    ok((await p2.textContent('.id-why')).includes('after Louvre tour'), 'dialog says where Near came from');
    ok((await p2.textContent('#f-ideas')).includes('searches the web'), 'dialog says Claude searches the web');
    await p2.fill('#id-prefs', 'vegetarian');
    await p2.selectOption('#id-budget', '$$');
    await p2.click('#id-ask');
    await p2.waitForSelector('.idea');
    let c = await calls();
    ok(c.length === 1 && c[0].webSearch === true, 'asks Claude once, with web search');
    ok(c[0].input.includes('near Musée du Louvre, Paris') && c[0].input.includes('vegetarian') && c[0].input.includes('Budget: $$'), 'prompt has place, preferences and budget');
    ok(!/CONF-ABC123|LV-777|Secret anniversary|Hotel Lumière/.test(c[0].input), 'prompt leaves out confirmation numbers, trip name and other bookings');
    ok(await p2.locator('.idea').count() === 3, 'three places shown');
    ok(await p2.evaluate(() => !window.__xss && !document.querySelector('dialog img')), 'a place name with HTML is shown as text, not run');
    ok(await p2.locator('.idea a[href^="javascript"]').count() === 0, 'non-https links are dropped');
    ok(await p2.locator('.idea a >> text=bistro.example').count() === 1, 'website link shows its host name');
    ok((await p2.textContent('#id-res .hint')).includes('with a web search'), 'results say they came from a web search');
    const saved = await p2.evaluate(() => [window.__data.prefs.food, Object.keys(window.__data.ideas)]);
    ok(JSON.stringify(saved[0]) === '{"prefs":"vegetarian","budget":"$$"}', 'food preferences are remembered');
    ok(saved[1].length === 1 && saved[1][0] === 'tp1-' + D(1) + '-lunch', 'ideas are saved for that meal');
    await p2.setViewportSize({ width: 360, height: 740 });
    await p2.evaluate(() => { const d = document.querySelector('dialog'); d.scrollTop = 0; });
    const w2 = await p2.evaluate(() => [document.querySelector('dialog').scrollWidth, document.querySelector('dialog').clientWidth]);
    ok(w2[0] <= w2[1], `ideas dialog at 360px: no sideways scroll (${w2[0]} <= ${w2[1]})`);
    await p2.waitForTimeout(150);
    await p2.screenshot({ path: path.join(OUT, '11-ideas-360.png') });
    await p2.evaluate(() => document.querySelector('.idea').scrollIntoView());
    await p2.waitForTimeout(100);
    await p2.screenshot({ path: path.join(OUT, '12-ideas-cards-360.png') });
    await p2.setViewportSize({ width: 390, height: 844 });

    await p2.click('[data-a=ideamore]');
    await p2.waitForFunction(() => document.querySelectorAll('.idea').length === 5);
    c = await calls();
    ok(c.length === 2 && c[1].input.includes('do not repeat: Le Petit Bistro; Veggie Place'), 'More ideas asks for places not already shown');
    ok(await p2.locator('.idea').count() === 5, 'More ideas adds only new places (duplicate dropped)');

    await p2.click('.idea >> nth=0 >> [data-a=ideaadd]');
    await s2();
    ok(!(await p2.evaluate(() => document.querySelector('dialog').open)), 'adding a place closes the dialog');
    ok((await p2.textContent('#toast')).includes('Added Le Petit Bistro'), 'toast confirms the added place');
    const added = await p2.evaluate(() => Object.values(window.__data.items).find(i => i.title === 'Le Petit Bistro'));
    ok(added && added.type === 'restaurant' && added.start === D(1) + 'T12:00' && added.end === D(1) + 'T13:00' && added.address === '3 Rue X, Paris' && added.link === 'https://www.bistro.example/menu' && added.tripId === 'tp1', 'added booking has the time, address and link');
    ok(JSON.stringify(await p2.$$eval('#day-' + D(1) + ' .slot b', e => e.map(x => x.textContent))) === '["Dinner"]', 'lunch slot is filled');
    await p2.click('#toast-b');
    ok((await p2.inputValue('#it-title')) === 'Le Petit Bistro', 'toast Edit opens the new booking');
    await p2.click('dialog [data-a=close]');

    // dinner: Near is the hotel (Louvre ends too early), and the web search fails once
    await p2.evaluate(() => { window.__mode = 'searchfail'; });
    await p2.click('#day-' + D(1) + ' .ideas[data-meal=dinner]');
    ok(await p2.inputValue('#id-near') === '12 Rue de Rivoli, Paris', 'dinner Near falls back to the hotel');
    ok(await p2.inputValue('#id-prefs') === 'vegetarian' && await p2.inputValue('#id-budget') === '$$', 'remembered preferences are filled in');
    await p2.click('#id-ask');
    await p2.waitForSelector('.idea');
    c = await calls();
    ok(c.length === 4 && c[2].webSearch === true && c[3].webSearch === false, 'a failed web search is retried once without it');
    ok((await p2.textContent('#id-res .hint')).includes('without a web search'), 'results say no web search was used');
    await p2.click('dialog [data-a=close]');
    await s2();
    ok((await p2.textContent('#day-' + D(1) + ' .slot small')) === 'Ideas saved', 'slot shows that ideas are saved');

    // reopening shows saved ideas without asking again
    await p2.click('#day-' + D(1) + ' .ideas[data-meal=dinner]');
    ok(await p2.locator('.idea').count() === 3 && (await calls()).length === 4, 'reopening shows saved ideas without a new request');
    ok((await p2.textContent('#id-ask')) === 'Ask again', 'button reads Ask again when ideas are saved');

    // Stop keeps the earlier list
    await p2.evaluate(() => { window.__mode = 'slow'; });
    await p2.click('#id-ask');
    await p2.waitForSelector('.busy');
    ok(await p2.isDisabled('#id-ask'), 'Ask button is disabled while waiting');
    await p2.click('[data-a=ideastop]');
    await s2();
    ok(await p2.locator('.busy').count() === 0 && await p2.locator('.idea').count() === 3 && await p2.locator('#id-res .note').count() === 0, 'Stop cancels and keeps the earlier list');

    // errors
    await p2.evaluate(() => { window.__mode = 'rate'; });
    await p2.click('#id-ask');
    await p2.waitForSelector('#id-res .note.warn');
    ok((await p2.textContent('#id-res .note.warn')).includes('Too many requests'), 'a rate limit shows a clear message');
    ok((await calls()).filter(x => x.input).length === 6, 'a rate limit is not retried');
    await p2.evaluate(() => { window.__mode = 'empty'; });
    await p2.fill('#id-near', 'Somewhere remote');
    await p2.click('#id-ask');
    await p2.waitForSelector('#id-res .note.warn >> text=/didn\'t name any places/');
    ok(true, 'an empty answer suggests a wider area');
    await p2.fill('#id-near', '');
    await p2.click('#id-ask');
    ok((await p2.textContent('#id-err')).includes("Say where you'll be"), 'an empty Near field is refused');

    // closing while waiting cancels the request
    await p2.evaluate(() => { window.__mode = 'slow'; });
    await p2.fill('#id-near', '12 Rue de Rivoli, Paris');
    await p2.click('#id-ask');
    await p2.waitForSelector('.busy');
    const ab0 = await p2.evaluate(() => window.__aborted);
    await p2.click('dialog [data-a=close]');
    await s2();
    ok(await p2.evaluate(() => window.__aborted) === ab0 + 1, 'closing the dialog cancels the request');

    // deleting the trip deletes its saved ideas
    await p2.click('[data-a=edittrip]');
    await p2.click('[data-a=deltrip]');
    await s2();
    ok(await p2.evaluate(() => Object.keys(window.__data.ideas).length) === 0, 'deleting the trip removes its saved ideas');
    await ctx2.close();
  }

  // ---------- offline copy (service worker) ----------
  {
    // every local file the page loads must be in the saved list
    const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
    const core = [...sw.match(/const CORE = \[([\s\S]*?)\];/)[1].matchAll(/'([^']+)'/g)].map(m => m[1]);
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    const used = [...html.matchAll(/(?:src|href)="([^"#:]+)"/g)].map(m => m[1]);
    const missing = used.filter(u => !core.includes(u));
    ok(missing.length === 0 && core.includes('./') && core.includes('index.html'), 'sw.js saves every file the page loads' + (missing.length ? ': missing ' + missing : ''));
    ok(core.every(f => f === './' || fs.existsSync(path.join(ROOT, f))), 'every file in the saved list exists');

    const octx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, hasTouch: true });
    const op = await octx.newPage();
    const oerrs = [];
    op.on('pageerror', e => oerrs.push('pageerror: ' + e.message));
    op.on('console', m => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) oerrs.push('console: ' + m.text()); });
    const titleOf = () => op.title();
    await op.goto(base);
    await op.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await op.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 10000 });
    const cached = await op.evaluate(async () => (await (await caches.open('tripbook-v1')).keys()).map(r => new URL(r.url).pathname.split('/').pop() || './'));
    ok(['index.html', 'logic.js', 'app.js', 'manifest.webmanifest', 'icon-192.png'].every(f => cached.includes(f)), 'the app files are saved after the first visit: ' + cached.join(','));
    // make a trip while online
    await op.click('[data-a=newtrip] >> nth=0');
    await op.fill('#tr-name', 'Offline test');
    await op.fill('#tr-dest', 'Lisbon');
    await op.fill('#tr-start', today); await op.fill('#tr-end', T.addDays(today, 2));
    await op.click('#f-trip button[type=submit]');
    await op.waitForSelector('.band h1');
    // airplane mode
    await octx.setOffline(true);
    await op.goto(base);
    await op.waitForSelector('.hero');
    ok((await op.textContent('.hero-n')).includes('Offline test'), 'offline: the app opens and shows your saved trip');
    await op.goto(base + '#trip-' + (await op.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('tripbook:v1')).trips)[0])));
    await op.reload();
    await op.waitForSelector('.band h1');
    ok(await op.textContent('.band h1') === 'Offline test', 'offline: reloading a trip page works');
    await op.click('#tab-packing');
    await op.click('[data-a=pktpl]');
    ok(await op.locator('[data-k="b:clothes"]').count() === 1, 'offline: packing lists still open');
    await op.click('dialog [data-a=close]');
    ok(oerrs.length === 0, 'offline: no script errors' + (oerrs.length ? ': ' + oerrs.join(' | ') : ''));
    await octx.setOffline(false);

    // a new version shows up on the next online open (the saved copy does not hold it back)
    srv.titleSuffix = ' v2';
    await op.goto(base);
    await op.waitForSelector('.band, .hero, .empty');
    ok(await titleOf() === 'Trip book v2', 'online: a new version loads instead of the saved copy');
    // and the new version is what's saved for next time
    await octx.setOffline(true);
    await op.goto(base);
    await op.waitForSelector('.hero');
    ok(await titleOf() === 'Trip book v2', 'offline afterwards: the saved copy is the newest one');
    await octx.setOffline(false);
    srv.titleSuffix = '';

    // a very slow connection falls back to the saved copy after about 3 seconds
    srv.delayMs = 9000;
    const t0 = Date.now();
    await op.goto(base, { waitUntil: 'commit', timeout: 20000 });
    await op.waitForSelector('.hero', { timeout: 20000 });
    const took = Date.now() - t0;
    ok(took >= 2500 && took < 5000, 'slow connection: saved copy opens after about 3 s in total, not 9 s (' + took + ' ms)');
    srv.delayMs = 0;
    await op.waitForTimeout(300);
    await octx.close();
  }

  // ---------- home-screen install: manifest, icons, tags ----------
  {
    const pg = await ctx.newPage();
    await pg.goto(base);
    const href = sel => pg.getAttribute(sel, 'href');
    const mf = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8'));
    ok(await href('link[rel=manifest]') === 'manifest.webmanifest' && mf.display === 'standalone' && mf.name === 'Trip book' && mf.start_url === './' && mf.scope === './', 'manifest is linked, standalone, scoped to the app folder');
    const dim = f => { const b = fs.readFileSync(path.join(ROOT, f)); return b.slice(1, 4).toString() === 'PNG' ? [b.readUInt32BE(16), b.readUInt32BE(20)] : null; };
    for (const i of mf.icons) { const d = dim(i.src); ok(d && i.sizes === d[0] + 'x' + d[1], `manifest icon ${i.src} (${i.purpose}) is a PNG of the size it claims`); }
    const ati = await href('link[rel=apple-touch-icon]');
    ok(JSON.stringify(dim(ati)) === '[180,180]', 'apple-touch-icon is a 180x180 PNG');
    ok(fs.existsSync(path.join(ROOT, await href('link[rel=icon]'))), 'favicon file exists');
    ok(await pg.getAttribute('meta[name=apple-mobile-web-app-capable]', 'content') === 'yes' && await pg.getAttribute('meta[name=apple-mobile-web-app-title]', 'content') === 'Trip book', 'iPhone full-screen tags present');
    for (const f of [ati, ...mf.icons.map(i => i.src), 'manifest.webmanifest']) { const r = await pg.request.get(new URL(f, base).href); ok(r.status() === 200, `served: ${f}`); }
    await pg.close();
  }

  ok(errors.length === 0, 'no script errors' + (errors.length ? ': ' + errors.join(' | ') : ''));
  await browser.close();
  server.close();
  console.log(`\n${fails.length ? fails.length + ' FAILED' : 'ALL PASSED'}`);
  process.exit(fails.length ? 1 : 0);
})().catch(e => { console.error(e); server.close(); process.exit(2); });
