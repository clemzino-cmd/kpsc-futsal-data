// Opens the league's public schedule page like any visitor and saves what it shows to data.json.
import { chromium } from 'playwright';
import fs from 'node:fs';
const EVENT = 14364, OUT = process.argv[2] || 'data.json';
const DIVS = { 'GU8':53702, 'GU10 WHITE':53711, 'GU10 Blue':53712, 'GU12 Blue':53717, 'GU13 Blue':53720,
  'BU7':55949, 'BU09 RED':56080, 'BU12 WHITE':56089, 'BU12 RED':56091 };
const OURS = { 'GU8':['KPSC Futsal Spirit White GU8','KPSC Futsal Spirit Maroon GU8'], 'GU10 WHITE':['KPSC Futsal Spirit White GU10'],
  'GU10 Blue':['KPSC Futsal Spirit Maroon GU10'], 'GU12 Blue':['KPSC Futsal Spirit GU12'], 'GU13 Blue':['KPSC Futsal Spirit'],
  'BU7':['KPSC Futsal United BU7'], 'BU09 RED':['KPSC Futsal United BU9'], 'BU12 WHITE':['KPSC Futsal United White BU12'], 'BU12 RED':['KPSC Futsal United BU12'] };

// YESA games, used only by the trainer page. They are saved under "yesa", apart from the divisions the parents' page reads.
const YESA_DIVS = { 'GU11 Red':53713, 'GU14':53722, 'GHS':53725 };            // read only for YESA
const YESA_TEAMS = { 'GU11 Red':'YESA GU11', 'GU12 Blue':'YESA GU12', 'GU13 Blue':'YESA GU13', 'GU14':'YESA GU14', 'GHS':'YESA Wolves GU17' };

export function parseRow(c) { // c = the 10 visible cells of one schedule row
  const d = c[1].match(/^(\d\d)\/(\d\d)\/(\d{4})$/), t = c[2].match(/^(\d{1,2}):(\d\d)\s*([AP])M$/i);
  if (!d || !t || !c[5] || !c[8]) return null; // no date or time yet
  const h = (+t[1] % 12) + (t[3].toUpperCase() === 'P' ? 12 : 0);
  const s = x => /^\d+$/.test(x) ? +x : null;
  const hs = s(c[6]), as = s(c[9]), both = hs !== null && as !== null;
  return [`${d[3]}-${d[1]}-${d[2]}`, `${String(h).padStart(2,'0')}:${t[2]}`, c[5], c[8], c[3].toUpperCase(), both ? hs : null, both ? as : null];
}

async function readDivision(ctx, name, id) {
  const page = await ctx.newPage();
  await page.route(u => !u.hostname.endsWith('htgsports.net'), r => r.abort());
  // The page picks its division from the link; wait for that division's games to have loaded.
  const loaded = page.waitForResponse(r => r.url().includes(`/GamesForDivision/${EVENT}/${id}`), { timeout: 30000 });
  await page.goto(`https://events.htgsports.net/?eventid=${EVENT}#/scheduleresults/${id}`, { waitUntil: 'domcontentloaded' });
  await loaded;
  await page.waitForFunction(() => [...document.querySelectorAll('table')].some(t => /Game #/.test(t.tHead?.innerText || '') && t.tBodies[0]?.rows.length), null, { timeout: 30000 });
  await page.waitForTimeout(500);
  const rows = await page.$$eval('table', ts => ts.filter(t => /Game #/.test(t.tHead?.innerText || ''))
    .flatMap(t => [...t.tBodies[0].rows].map(r => [...r.cells].map(c => c.textContent.replace(/\s+/g, ' ').trim()))));
  await page.close();
  const games = rows.filter(r => r.length >= 10).map(parseRow).filter(Boolean);
  // games still marked TBD are left off the schedule, but their teams still belong in the table
  const teams = [...new Set(rows.filter(r => r.length >= 10).flatMap(r => [r[5], r[8]]))].filter(t => t && t !== 'TBD').sort();
  for (const t of OURS[name] || [YESA_TEAMS[name]]) if (!teams.includes(t)) throw new Error(`${name}: "${t}" is not on the league page`);
  if (!games.length) throw new Error(`${name}: no games on the league page`); // never wipe the schedule
  games.sort((a, b) => (a[0] + a[1] + a[2]).localeCompare(b[0] + b[1] + b[2]));
  return { teams, games };
}

if (process.argv[1] === new URL(import.meta.url).pathname) {
  const browser = await chromium.launch();
  try {
    const ctx = await browser.newContext(), out = {}, names = Object.keys(DIVS);
    for (let i = 0; i < names.length; i += 3)
      await Promise.all(names.slice(i, i + 3).map(async n => { out[n] = await readDivision(ctx, n, DIVS[n]); }));
    const div = Object.fromEntries(names.map(n => [n, out[n]]));
    const old = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : null;
    // A problem reading YESA must not stop the KPSC update, so the last good YESA copy is kept instead.
    let yesa = old?.yesa;
    try {
      const more = Object.fromEntries(await Promise.all(Object.keys(YESA_DIVS).map(async n => [n, await readDivision(ctx, n, YESA_DIVS[n])])));
      const games = Object.entries(YESA_TEAMS).flatMap(([n, t]) => {
        const d = more[n] || div[n];
        if (!d.teams.includes(t)) throw new Error(`${n}: "${t}" is not on the league page`);
        return d.games.filter(g => g[2] === t || g[3] === t);
      });
      yesa = { checked: new Date().toISOString(), games };
    } catch (e) { console.log('::warning::YESA games not updated: ' + e.message); }
    const changed = !old || JSON.stringify([old.div, old.yesa?.games]) !== JSON.stringify([div, yesa?.games]);
    // "checked" moves on every run, so the site can say how fresh it is
    fs.writeFileSync(OUT, JSON.stringify({ checked: new Date().toISOString(), div, yesa }));
    console.log(changed ? 'schedule or scores changed' : 'no changes', names.reduce((a, n) => a + div[n].games.length, 0), 'games');
  } finally { await browser.close(); }
}
