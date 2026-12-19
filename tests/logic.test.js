// Run with: node --test tests/logic.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('../logic.js');

test('date arithmetic across month, leap-year and year boundaries', () => {
  assert.equal(T.addDays('2027-02-28', 1), '2027-03-01');
  assert.equal(T.addDays('2028-02-28', 1), '2028-02-29'); // leap year
  assert.equal(T.addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(T.addDays('2027-03-01', -1), '2027-02-28');
  assert.equal(T.diffDays('2026-12-30', '2027-01-02'), 3);
  assert.equal(T.diffDays('2027-03-14', '2027-03-15'), 1); // DST change in North America
  assert.equal(T.diffDays('2027-03-28', '2027-03-29'), 1); // DST change in Europe
  assert.equal(T.isDate('2027-02-29'), false);
  assert.equal(T.isDate('2028-02-29'), true);
  assert.equal(T.isDate('2027-13-01'), false);
});

test('weekday names match known calendar dates', () => {
  assert.equal(T.weekday('2026-12-18'), 'Fri');
  assert.equal(T.weekday('2027-01-01'), 'Fri');
  assert.equal(T.weekday('2000-01-01'), 'Sat');
  assert.equal(T.weekday('1969-12-31'), 'Wed'); // negative day count
  assert.equal(T.fmtDay('2027-03-04'), 'Thu, Mar 4');
});

test('date range labels', () => {
  assert.equal(T.fmtRange('2027-03-04', '2027-03-08'), 'Mar 4 – 8, 2027');
  assert.equal(T.fmtRange('2027-02-27', '2027-03-03'), 'Feb 27 – Mar 3, 2027');
  assert.equal(T.fmtRange('2026-12-30', '2027-01-02'), 'Dec 30, 2026 – Jan 2, 2027');
  assert.equal(T.fmtRange('2027-03-04', ''), 'Mar 4, 2027');
  assert.equal(T.fmtRange('', '2027-03-04'), '');
});

test('12- and 24-hour time', () => {
  assert.equal(T.fmtTime('00:05', true), '12:05 am');
  assert.equal(T.fmtTime('12:00', true), '12:00 pm');
  assert.equal(T.fmtTime('23:59', true), '11:59 pm');
  assert.equal(T.fmtTime('09:15', false), '09:15');
  assert.equal(T.fmtTime('', true), '');
});

test('normDT keeps local wall time and rejects garbage', () => {
  const cases = [
    ['2027-03-04', '2027-03-04'],
    ['2027-3-4', '2027-03-04'],
    ['2027/03/04 9:15', '2027-03-04T09:15'],
    ['2027-03-04T21:15:00+01:00', '2027-03-04T21:15'],
    ['2027-03-04T21:15:00.000Z', '2027-03-04T21:15'],
    ['2027-03-04 9:15 PM', '2027-03-04T21:15'],
    ['2027-03-04 12:30 am', '2027-03-04T00:30'],
    ['2027-03-04 12:30 p.m.', '2027-03-04T12:30'],
    ['2027-03-04T25:00', '2027-03-04'],
    ['2027-02-30', ''],
    ['March 4', ''],
    ['', ''],
    [null, ''],
    [undefined, ''],
  ];
  for (const [inp, out] of cases) assert.equal(T.normDT(inp), out, String(inp));
});

test('guessType maps synonyms and keeps known types', () => {
  assert.equal(T.guessType('Flight'), 'flight');
  assert.equal(T.guessType('Airbnb'), 'hotel'); // must not become flight because of "air"
  assert.equal(T.guessType('accommodation'), 'hotel');
  assert.equal(T.guessType('rail'), 'train');
  assert.equal(T.guessType('car rental'), 'car');
  assert.equal(T.guessType('dinner'), 'restaurant');
  assert.equal(T.guessType('museum tour'), 'activity');
  assert.equal(T.guessType('something odd'), 'other');
  assert.equal(T.guessType(undefined), 'other');
});

test('normItem cleans fields, drops unsafe links and empty objects', () => {
  const it = T.normItem({ type: 'Flight', from: ' YUL ', to: 'CDG', start: '2027-03-04 21:15', confirmation: 'ABC123', link: 'javascript:alert(1)' });
  assert.equal(it.type, 'flight');
  assert.equal(it.from, 'YUL');
  assert.equal(it.title, 'YUL → CDG');
  assert.equal(it.start, '2027-03-04T21:15');
  assert.equal(it.link, '');
  assert.equal(T.normItem({ type: 'hotel', link: 'https://example.com/b' }).link, 'https://example.com/b');
  assert.equal(T.normItem({ type: 'hotel', from: 'X', to: 'Y', title: 'H' }).from, ''); // from/to only for transport
  assert.equal(T.normItem({}), null);
  assert.equal(T.normItem({ type: 'flight' }), null);
  assert.equal(T.normItem(null), null);
  assert.equal(T.normItem([1, 2]), null);
  assert.equal(T.normItem({ title: { nested: true }, start: '2027-01-01' }).title, 'Other'); // objects are not text
  assert.equal(T.normItem({ type: 'hotel', title: 'H', status: 'Cancelled' }).cancelled, true);
});

test('mergeItems skips duplicates already in the trip and within the import', () => {
  const existing = [{ type: 'flight', start: '2027-03-04T09:15', confirmation: 'ABC 123', title: 'AC 1' }];
  const incoming = [
    { type: 'flight', start: '2027-03-04T09:15', confirmation: 'abc123', title: 'other' }, // same flight
    { type: 'flight', start: '2027-03-08T17:00', confirmation: 'ABC123', title: 'AC 2' }, // return leg, same PNR
    { type: 'flight', start: '2027-03-08T17:00', confirmation: 'ABC123', title: 'AC 2' }, // repeated in file
  ];
  const r = T.mergeItems(existing, incoming);
  assert.equal(r.add.length, 1);
  assert.equal(r.dup.length, 2);
  assert.equal(r.add[0].start, '2027-03-08T17:00');
});

const TRIP = { name: 'Chicago', start: '2027-03-04', end: '2027-03-08' };
const ITEMS = [
  { id: 'f1', type: 'flight', title: 'AC 1', start: '2027-03-04T09:15', end: '2027-03-04T10:40' },
  { id: 'h1', type: 'hotel', title: 'Hotel A', start: '2027-03-04T15:00', end: '2027-03-06T11:00' },
  { id: 'h2', type: 'hotel', title: 'Hotel B', start: '2027-03-06T15:00', end: '2027-03-08T11:00' },
  { id: 'c1', type: 'car', title: 'Car', start: '2027-03-05T08:00', end: '2027-03-07T18:00' },
  { id: 'r1', type: 'restaurant', title: 'Dinner', start: '2027-03-05' },
  { id: 'f2', type: 'flight', title: 'Red-eye', start: '2027-03-08T23:30', end: '2027-03-09T07:10' },
  { id: 'x1', type: 'activity', title: 'Someday' },
];

test('buildDays: one section per trip day, plus days of events outside the trip', () => {
  const { days, unscheduled } = T.buildDays(TRIP, ITEMS);
  assert.deepEqual(days.map(d => d.date), ['2027-03-04', '2027-03-05', '2027-03-06', '2027-03-07', '2027-03-08']);
  assert.deepEqual(unscheduled.map(i => i.id), ['x1']);
  assert.deepEqual(days.map(d => d.idx), [1, 2, 3, 4, 5]);
  const outside = T.buildDays(TRIP, [...ITEMS, { id: 'early', type: 'meeting', title: 'Prep', start: '2027-03-01T10:00' }]).days;
  assert.equal(outside[0].date, '2027-03-01');
  assert.equal(outside[0].inTrip, false);
  assert.equal(outside[0].idx, -2);
});

test('buildDays: hotels and cars split into two events; nights are covered correctly', () => {
  const { days } = T.buildDays(TRIP, ITEMS);
  const d = Object.fromEntries(days.map(x => [x.date, x]));
  const labels = x => x.events.map(e => (e.label ? e.label + ' ' : '') + e.item.title);
  assert.deepEqual(labels(d['2027-03-04']), ['AC 1', 'Check-in Hotel A']);
  assert.deepEqual(labels(d['2027-03-05']), ['Dinner', 'Pick-up Car']); // untimed first
  assert.deepEqual(labels(d['2027-03-06']), ['Check-out Hotel A', 'Check-in Hotel B']);
  assert.deepEqual(labels(d['2027-03-07']), ['Drop-off Car']);
  assert.deepEqual(labels(d['2027-03-08']), ['Check-out Hotel B', 'Red-eye']);
  assert.deepEqual(days.map(x => x.nights.map(n => n.id).join(',')), ['h1', 'h1', 'h2', 'h2', '']);
  const redeye = d['2027-03-08'].events.find(e => e.item.id === 'f2');
  assert.equal(redeye.plus, 1); // arrives next day
});

test('buildDays: trip with no dates uses the events range; empty trip gives nothing', () => {
  const r = T.buildDays({ name: 'x' }, [ITEMS[0], ITEMS[4]]);
  assert.deepEqual(r.days.map(d => d.date), ['2027-03-04', '2027-03-05']);
  assert.equal(T.buildDays({}, []).days.length, 0);
  const onlyDates = T.buildDays({ start: '2027-01-01', end: '2027-01-03' }, []);
  assert.equal(onlyDates.days.length, 3);
});

test('buildDays: a bad date range is capped instead of looping for years', () => {
  const r = T.buildDays({ start: '2027-01-01', end: '2035-01-01' }, []);
  assert.equal(r.days.length, 121);
});

test('nextUp returns the first event not yet past; untimed events last all day', () => {
  const { days } = T.buildDays(TRIP, ITEMS);
  assert.equal(T.nextUp(days, '2027-03-04T08:00').item.id, 'f1');
  assert.equal(T.nextUp(days, '2027-03-04T09:16').item.id, 'h1');
  assert.equal(T.nextUp(days, '2027-03-05T20:00').item.id, 'r1'); // untimed dinner still today
  assert.equal(T.nextUp(days, '2027-03-08T23:31'), null);
});

test('tripStatus before, during and after', () => {
  assert.equal(T.tripStatus(TRIP, '2027-03-03').label, 'Tomorrow');
  assert.equal(T.tripStatus(TRIP, '2027-02-01').label, 'In 31 days');
  assert.equal(T.tripStatus(TRIP, '2027-03-04').label, 'Day 1 of 5');
  assert.equal(T.tripStatus(TRIP, '2027-03-08').label, 'Day 5 of 5');
  assert.equal(T.tripStatus(TRIP, '2027-03-09').label, 'Ended yesterday');
  assert.equal(T.tripStatus(TRIP, '2027-03-20').label, 'Ended 12 days ago');
  assert.equal(T.tripStatus(TRIP, '2027-06-20').label, 'Past trip');
  assert.equal(T.tripStatus({ name: 'x' }, '2027-03-01').phase, 'undated');
  assert.equal(T.tripStatus({ start: '2027-03-04' }, '2027-03-04').label, 'Day 1 of 1'); // no end date
});

test('sortTrips: active, then upcoming soonest first, undated, then past newest first', () => {
  const trips = [
    { id: 'past1', start: '2026-01-01', end: '2026-01-05' },
    { id: 'up2', start: '2027-06-01', end: '2027-06-05' },
    { id: 'undated' },
    { id: 'active', start: '2026-12-15', end: '2026-12-20' },
    { id: 'up1', start: '2027-01-10', end: '2027-01-12' },
    { id: 'past2', start: '2026-06-01', end: '2026-06-05' },
  ];
  assert.deepEqual(T.sortTrips(trips, '2026-12-18').map(t => t.id), ['active', 'up1', 'up2', 'undated', 'past2', 'past1']);
});

test('parseJSONText handles code fences, chatter around JSON, smart quotes and errors', () => {
  assert.deepEqual(T.parseJSONText('```json\n{"a":1}\n```'), { a: 1 });
  assert.deepEqual(T.parseJSONText('Here you go:\n{"a":[1,2]}\nHope this helps!'), { a: [1, 2] });
  assert.deepEqual(T.parseJSONText('\uFEFF[{"type":"hotel"}]'), [{ type: 'hotel' }]);
  assert.deepEqual(T.parseJSONText('{\u201Ca\u201D: \u201Cb\u201D}'), { a: 'b' });
  assert.throws(() => T.parseJSONText(''), /Nothing to import/);
  assert.throws(() => T.parseJSONText('{"a":'), /isn't valid JSON/);
});

test('normalizeImport accepts several shapes', () => {
  const full = T.normalizeImport({ trips: [{ name: 'Paris', items: [{ type: 'flight', from: 'YUL', to: 'CDG', start: '2027-05-01T21:00', end: '2027-05-02T09:30' }, { type: 'hotel', title: 'H', start: '2027-05-02', end: '2027-05-06' }] }] });
  assert.equal(full.trips.length, 1);
  assert.equal(full.trips[0].start, '2027-05-01'); // derived from items
  assert.equal(full.trips[0].end, '2027-05-06');
  assert.equal(T.normalizeImport([{ type: 'hotel', title: 'H' }]).trips[0].items.length, 1); // bare array of items
  assert.equal(T.normalizeImport({ items: [{ type: 'hotel', title: 'H' }] }).trips[0].items.length, 1); // single trip
  assert.equal(T.normalizeImport({ type: 'hotel', title: 'H' }).trips[0].items.length, 1); // single item
  assert.equal(T.normalizeImport([{ name: 'A', items: [] , packing: ['Socks'] }]).trips[0].packing[0].text, 'Socks'); // array of trips
  const swapped = T.normalizeImport({ name: 'S', start: '2027-05-09', end: '2027-05-01', items: [] });
  assert.deepEqual([swapped.trips[0].start, swapped.trips[0].end], ['2027-05-01', '2027-05-09']);
  const cancelled = T.normalizeImport({ items: [{ type: 'hotel', title: 'A' }, { type: 'hotel', title: 'B', status: 'cancelled' }] });
  assert.equal(cancelled.trips[0].items.length, 1);
  assert.throws(() => T.normalizeImport({ hello: 'world' }), /No trips or bookings/);
  assert.throws(() => T.normalizeImport('text'), /No trips or bookings/);
  assert.equal(T.normalizeImport({ templates: [{ name: 'Ski', items: ['Goggles', { text: 'Gloves', cat: 'clothes' }] }] }).templates[0].items[1].cat, 'Clothes');
});

test('export then import gives back the same bookings and packing', () => {
  const trips = [{ id: 't1', name: 'Chicago', destination: 'Chicago, IL', start: '2027-03-04', end: '2027-03-08' }];
  const items = ITEMS.filter(i => i.id !== 'x1').map(i => ({ ...i, tripId: 't1', confirmation: 'C' + i.id, details: '', from: i.type === 'flight' ? 'YUL' : '', to: i.type === 'flight' ? 'ORD' : '' }));
  const packing = [{ id: 'p1', tripId: 't1', text: 'Socks', cat: 'Clothes', qty: 5, done: true, order: 1 }, { id: 'p2', tripId: 't1', text: 'Passport', cat: 'Documents', qty: 0, done: false, order: 2 }];
  const json = JSON.stringify(T.exportData(trips, items, packing, [{ name: 'Mine', items: [{ text: 'Hat', cat: 'Clothes' }] }]));
  const back = T.normalizeImport(T.parseJSONText(json));
  assert.equal(back.trips.length, 1);
  assert.equal(back.trips[0].name, 'Chicago');
  assert.equal(back.trips[0].items.length, items.length);
  const key = i => [i.type, i.title, i.start, i.end, i.confirmation, i.from, i.to].join('|');
  assert.deepEqual(back.trips[0].items.map(key).sort(), items.map(i => T.normItem(i)).map(key).sort());
  assert.deepEqual(back.trips[0].packing, [{ text: 'Socks', cat: 'Clothes', qty: 5, done: true }, { text: 'Passport', cat: 'Documents', qty: 0, done: false }]);
  assert.equal(back.templates[0].name, 'Mine');
});

test('applyTemplate sizes quantities to trip length and skips items already listed', () => {
  const clothes = T.TEMPLATES.find(t => t.id === 'clothes');
  const r = T.applyTemplate([{ text: 'socks' }], clothes, { start: '2027-03-04', end: '2027-03-08' }); // 5 days
  assert.equal(r.find(x => x.text === 'Socks'), undefined);
  assert.equal(r.find(x => x.text === 'Underwear').qty, 5);
  assert.equal(r.find(x => x.text === 'Pants').qty, 2); // ceil(5/3)
  const long = T.applyTemplate([], clothes, { start: '2027-03-01', end: '2027-03-20' });
  assert.equal(long.find(x => x.text === 'Underwear').qty, 7); // capped
  assert.equal(long.find(x => x.text === 'Pants').qty, 3); // capped
  const oneDay = T.applyTemplate([], clothes, { start: '2027-03-01', end: '2027-03-01' });
  assert.equal(oneDay.find(x => x.text === 'Underwear').qty, 0); // 1 is not shown
  const undated = T.applyTemplate([], clothes, {});
  assert.equal(undated.find(x => x.text === 'Underwear').qty, 0);
  const custom = T.applyTemplate([], { items: [{ text: 'Goggles', cat: 'Other' }, { text: 'goggles!', cat: 'Other' }] }, {});
  assert.equal(custom.length, 1);
});

test('parsePackInput reads a trailing quantity', () => {
  assert.deepEqual(T.parsePackInput('Socks x5'), { text: 'Socks', qty: 5 });
  assert.deepEqual(T.parsePackInput('Socks ×5'), { text: 'Socks', qty: 5 });
  assert.deepEqual(T.parsePackInput('T-shirts X3'), { text: 'T-shirts', qty: 3 });
  assert.deepEqual(T.parsePackInput('Box'), { text: 'Box', qty: 0 });
  assert.deepEqual(T.parsePackInput('Fedex'), { text: 'Fedex', qty: 0 });
  assert.deepEqual(T.parsePackInput('x1'), { text: 'x1', qty: 0 });
});

test('prompts include the trip context and the schema', () => {
  const p = T.aiPrompt(TRIP);
  assert.match(p, /"Chicago" \(2027-03-04 to 2027-03-08\)/);
  assert.match(p, /"trips": \[/);
  const e = T.extractPrompt(TRIP, 'BODY', '2026-12-18');
  assert.match(e, /Today is 2026-12-18/);
  assert.match(e, /<<<\nBODY\n>>>/);
});

test('mealOf and missingMeals', () => {
  assert.equal(T.mealOf({ type: 'restaurant', start: '2027-03-04T08:00' }), 'breakfast');
  assert.equal(T.mealOf({ type: 'restaurant', start: '2027-03-04T12:30' }), 'lunch');
  assert.equal(T.mealOf({ type: 'restaurant', start: '2027-03-04T15:59' }), 'lunch');
  assert.equal(T.mealOf({ type: 'restaurant', start: '2027-03-04T16:00' }), 'dinner');
  assert.equal(T.mealOf({ type: 'restaurant', start: '2027-03-04', title: 'Lunch spot' }), 'lunch'); // no time: by title
  assert.equal(T.mealOf({ type: 'meeting', title: 'Client dinner', start: '2027-03-04T19:00' }), 'dinner');
  assert.equal(T.mealOf({ type: 'flight', title: 'AC 1' }), '');
  assert.deepEqual(T.missingMeals([]), ['lunch', 'dinner']);
  assert.deepEqual(T.missingMeals([{ type: 'restaurant', start: '2027-03-04T19:30' }]), ['lunch']);
  assert.deepEqual(T.missingMeals([{ type: 'restaurant', start: '2027-03-04T12:00' }, { type: 'activity', title: 'Dinner cruise' }]), []);
});

test('daySegments: timed bars, milestones, car tasks, estimates and overnight clipping', () => {
  const items = [
    { id: 'f1', type: 'flight', start: '2027-03-04T09:15', end: '2027-03-04T10:40' },
    { id: 'h1', type: 'hotel', start: '2027-03-04T15:00', end: '2027-03-06T11:00' },
    { id: 'c1', type: 'car', start: '2027-03-04T11:30', end: '2027-03-05T18:00' },
    { id: 'r1', type: 'restaurant', start: '2027-03-04T19:00' }, // no end: dinner estimate 90m
    { id: 'a1', type: 'activity', start: '2027-03-04' }, // no time
    { id: 'f2', type: 'flight', start: '2027-03-04T23:30', end: '2027-03-05T02:10' }, // red-eye
  ];
  const d1 = T.daySegments(items, '2027-03-04');
  const brief = d1.segs.map(x => [x.item.id, x.kind, x.s, x.e, !!x.ms, !!x.est, !!x.cs, !!x.ce].join(','));
  assert.deepEqual(brief, [
    'f1,single,555,640,false,false,false,false',
    'c1,start,690,720,false,false,false,false',
    'h1,start,900,900,true,false,false,false',
    'r1,single,1140,1230,false,true,false,false',
    'f2,single,1410,1440,false,false,false,true',
  ]);
  assert.deepEqual(d1.anytime.map(i => i.id), ['a1']);
  const d2 = T.daySegments(items, '2027-03-05');
  assert.deepEqual(d2.segs.map(x => [x.item.id, x.kind, x.s, x.e, !!x.cs].join(',')), ['f2,single,0,130,true', 'c1,end,1050,1080,false']);
  const d3 = T.daySegments(items, '2027-03-06');
  assert.deepEqual(d3.segs.map(x => [x.item.id, x.kind, x.s, !!x.ms].join(',')), ['h1,end,660,true']);
  assert.equal(T.daySegments(items, '2027-03-07').segs.length, 0);
  // an end before the start is treated as unknown and estimated
  const bad = T.daySegments([{ id: 'b', type: 'meeting', start: '2027-03-04T10:00', end: '2027-03-04T09:00' }], '2027-03-04').segs[0];
  assert.deepEqual([bad.s, bad.e, bad.est], [600, 660, true]);
});

test('gapsFor: buffers before flights, after landing, overlaps and contained segments', () => {
  const seg = (id, type, s, e, extra) => Object.assign({ item: { id, type }, s, e }, extra || {});
  // land 10:40, meeting 11:10 -> 30m gap, needs 60m after a flight -> tight
  let g = T.gapsFor([seg('f', 'flight', 555, 640), seg('m', 'meeting', 670, 730)]);
  assert.deepEqual([g[0].gap, g[0].need, g[0].status], [30, 60, 'tight']);
  // meeting ends 15:00, flight 16:30 -> 90m, needs 120m before a flight -> tight; custom rule 60 -> ok
  g = T.gapsFor([seg('m', 'meeting', 840, 900), seg('f', 'flight', 990, 1100)]);
  assert.deepEqual([g[0].gap, g[0].need, g[0].status], [90, 120, 'tight']);
  assert.equal(T.gapsFor([seg('m', 'meeting', 840, 900), seg('f', 'flight', 990, 1100)], { beforeFlight: 60 })[0].status, 'ok');
  // train needs 30m before; activity to activity needs 15m
  g = T.gapsFor([seg('a', 'activity', 600, 700), seg('t', 'train', 720, 800), seg('b', 'activity', 900, 960)]);
  assert.deepEqual(g.map(x => [x.gap, x.need, x.status].join(',')), ['20,30,tight', '100,15,ok']);
  // overlap
  g = T.gapsFor([seg('a', 'activity', 600, 720), seg('r', 'restaurant', 690, 750)]);
  assert.deepEqual([g[0].gap, g[0].status], [-30, 'overlap']);
  // a short item inside a long one: the next gap is measured from the long one's end
  g = T.gapsFor([seg('long', 'activity', 600, 900), seg('in', 'meeting', 660, 700), seg('after', 'restaurant', 930, 990)]);
  assert.deepEqual(g.map(x => [x.prev.item.id, x.next.item.id, x.gap, x.status].join(',')), ['long,in,-240,overlap', 'long,after,30,ok']);
  // milestones are skipped; a flight continuing past midnight has no "after landing" rule that day
  g = T.gapsFor([seg('h', 'hotel', 900, 900, { ms: true }), seg('x', 'activity', 600, 640), seg('y', 'activity', 700, 760)]);
  assert.equal(g.length, 1);
  g = T.gapsFor([seg('f', 'flight', 0, 130, { cs: true }), seg('c', 'car', 140, 170)]);
  assert.deepEqual([g[0].need, g[0].status], [60, 'tight']); // landed at 02:10 -> needs 60m after landing
  assert.equal(T.gapsFor([]).length, 0);
});

test('fmtDur', () => {
  assert.equal(T.fmtDur(45), '45m');
  assert.equal(T.fmtDur(60), '1h');
  assert.equal(T.fmtDur(95), '1h 35m');
  assert.equal(T.fmtDur(-20), '20m');
  assert.equal(T.fmtDur(0), '0m');
});

test('mealAnchor: before/after bookings, hotel nights, destination fallback', () => {
  const trip = { destination: 'Paris, France' };
  const hotel = { type: 'hotel', title: 'Hotel Lumière', start: '2027-05-10T15:00', end: '2027-05-13T11:00', address: '12 Rue de Rivoli, Paris' };
  const louvre = { type: 'activity', title: 'Louvre tour', start: '2027-05-11T09:30', end: '2027-05-11T11:30', address: 'Musée du Louvre, Paris' };
  const orsay = { type: 'activity', title: 'Orsay', start: '2027-05-11T14:30', address: "Musée d'Orsay, Paris" };
  const flight = { type: 'flight', title: 'AF 1', start: '2027-05-10T08:00', end: '2027-05-10T10:00', to: 'CDG', address: 'CDG Terminal 2E' };
  const items = [hotel, louvre, orsay, flight];
  // lunch after the Louvre (ended 11:30, 30 min before 12:00)
  assert.deepEqual(T.mealAnchor(trip, items, '2027-05-11', 'lunch'), { near: 'Musée du Louvre, Paris', why: 'after Louvre tour' });
  // no booking ends in the 3 h before dinner (Orsay 14:30 + 2h est = 16:30, 2.5 h before 19:00 -> counts)
  assert.equal(T.mealAnchor(trip, items, '2027-05-11', 'dinner').why, 'after Orsay');
  // only the booking after lunch: Orsay starts 14:30, 1.5 h after lunch ends
  assert.equal(T.mealAnchor(trip, [hotel, orsay], '2027-05-11', 'lunch').why, 'before Orsay');
  // Orsay too far after dinner -> hotel for that night
  assert.equal(T.mealAnchor(trip, [hotel, orsay], '2027-05-12', 'dinner').near, '12 Rue de Rivoli, Paris');
  // flights never anchor: arrival day lunch falls back to the hotel checked into that day
  assert.equal(T.mealAnchor(trip, [hotel, flight], '2027-05-10', 'lunch').why, 'your hotel, Hotel Lumière');
  // checkout day lunch still uses that hotel; checkout day dinner with no other hotel -> destination
  assert.equal(T.mealAnchor(trip, [hotel], '2027-05-13', 'lunch').why, 'your hotel, Hotel Lumière');
  assert.deepEqual(T.mealAnchor(trip, [hotel], '2027-05-13', 'dinner'), { near: 'Paris, France', why: 'trip destination' });
  // hotel without address gets the city added, but not twice
  assert.equal(T.mealAnchor(trip, [{ type: 'hotel', title: 'Hôtel du Nord', start: '2027-05-10', end: '2027-05-12' }], '2027-05-11', 'dinner').near, 'Hôtel du Nord, Paris, France');
  assert.equal(T.mealAnchor(trip, [{ type: 'hotel', title: 'Paris Marriott', start: '2027-05-10', end: '2027-05-12' }], '2027-05-11', 'dinner').near, 'Paris Marriott');
  // an existing lunch booking doesn't anchor lunch; nothing at all and no destination -> empty
  assert.equal(T.mealAnchor(trip, [{ type: 'restaurant', title: 'Chez X', start: '2027-05-11T12:00', address: 'X st' }], '2027-05-11', 'lunch').why, 'trip destination');
  assert.deepEqual(T.mealAnchor({}, [], '2027-05-11', 'lunch'), { near: '', why: '' });
  // of two bookings before lunch, the later-ending one wins
  const cafe = { type: 'activity', title: 'Market', start: '2027-05-11T10:00', end: '2027-05-11T11:45', address: 'Marché' };
  assert.equal(T.mealAnchor(trip, [louvre, cafe], '2027-05-11', 'lunch').why, 'after Market');
});

test('ideasPrompt holds the place, time and preferences only', () => {
  const p = T.ideasPrompt({ near: '12 Rue de Rivoli, Paris', date: '2027-05-11', meal: 'dinner', prefs: 'vegetarian', budget: '$$', avoid: ['Chez A', 'Le B'] });
  assert.match(p, /dinner/);
  assert.match(p, /near 12 Rue de Rivoli, Paris/);
  assert.match(p, /Tue, May 11, 2027, around 19:00/);
  assert.match(p, /vegetarian/);
  assert.match(p, /Budget: \$\$ \(/);
  assert.match(p, /do not repeat: Chez A; Le B/);
  assert.match(p, /"places"/);
  const q = T.ideasPrompt({ near: 'Shibuya', date: '2027-05-12', meal: 'lunch', budget: 'cheap' });
  assert.match(q, /around 12:00/);
  assert.match(q, /Budget: any/);
  assert.match(q, /none given/);
  assert.doesNotMatch(q, /do not repeat/);
});

test('normIdeas cleans answers and ideaToItem builds a booking', () => {
  const out = T.normIdeas({ places: [
    { name: ' Le Petit  Bistro ', cuisine: 'French', price: '$$ ', address: '3 Rue X', distance: '5 min walk', why: 'Classic.', hours: '12:00-14:30', reservation: 'Recommended', url: 'https://petit.example/menu' },
    { name: 'le petit bistro', cuisine: 'dup' },
    { name: '', cuisine: 'no name' },
    { name: 'Evil', url: 'javascript:alert(1)', price: '<b>$$$</b>', reservation: 'maybe' },
    'junk', null,
    { name: 'Plain', url: 'http://insecure.example' },
  ] });
  assert.equal(out.length, 3);
  assert.deepEqual(out[0], { name: 'Le Petit Bistro', cuisine: 'French', price: '$$', address: '3 Rue X', distance: '5 min walk', why: 'Classic.', hours: '12:00-14:30', reservation: 'recommended', url: 'https://petit.example/menu' });
  assert.equal(out[1].url, '');
  assert.equal(out[1].price, '$$$');
  assert.equal(out[1].reservation, '');
  assert.equal(out[2].url, '');
  assert.deepEqual(T.normIdeas(null), []);
  assert.deepEqual(T.normIdeas({ places: 'x' }), []);
  assert.equal(T.normIdeas({ places: Array.from({ length: 12 }, (_, i) => ({ name: 'P' + i })) }).length, 8);
  const it = T.ideaToItem(out[0], '2027-05-11', 'lunch');
  assert.deepEqual(it, { type: 'restaurant', title: 'Le Petit Bistro', start: '2027-05-11T12:00', end: '2027-05-11T13:00', details: 'French · $$', address: '3 Rue X', link: 'https://petit.example/menu', notes: 'Classic. Hours: 12:00-14:30 Booking recommended.' });
  assert.equal(T.mealOf(it), 'lunch');
  assert.equal(T.mealOf(T.ideaToItem(out[2], '2027-05-11', 'dinner')), 'dinner');
  assert.deepEqual(T.missingMeals([T.ideaToItem(out[2], '2027-05-11', 'dinner')]), ['lunch']);
  assert.equal(T.mapsUrl('restaurants near Café & Co, Montréal'), 'https://www.google.com/maps/search/?api=1&query=restaurants%20near%20Caf%C3%A9%20%26%20Co%2C%20Montr%C3%A9al');
});
