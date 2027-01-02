// Trainer Assignments: the manager sets who takes each game, then publishes the weekend to the trainer pages.
// The page's own code is site/trainers/assignments.js. Drafts and published weekends are kept in Netlify Blobs.
import { getStore } from '@netlify/blobs';
import { HEADERS, clearCookie, currentRole, ready, redirect, sameSite } from '../lib/auth.mjs';

const TRAINERS = ['Anthony', 'Danilo', 'David'];
const FIRST = '2027-01-09'; // Jan 2-3 was set by hand and stays as it is
const store = () => getStore({ name: 'trainer-assignments', consistency: 'strong' });

const page = body => new Response(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>KPSC Trainer Assignments</title>
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Archivo:wght@600;800&family=Inter:ital,wght@0,400;0,500;0,600;0,700;1,400&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/trainers/trainer.css">
<link rel="stylesheet" href="/trainers/assignments.css">
</head>
<body>
<header><div class="hd"><img src="/trainers/crest.png" width="76" height="72" alt="Kings Park Soccer Club"><div><h1>Trainer Assignments</h1><p>For the KPSC Manager Only</p></div></div></header>
<main>${body}</main>
</body>
</html>`, {
  headers: {
    ...HEADERS,
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Security-Policy': "default-src 'none'; img-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; script-src 'self'; connect-src 'self' https://raw.githubusercontent.com; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
  },
});

const signIn = problem => page(!ready('manager')
  ? '<p class="off">The manager password isn\'t set up in Netlify yet.</p>'
  : `<form class="signin" method="post" action="/roster-login">
${problem ? `<p class="warn" role="alert">${problem}</p>` : ''}
<input type="hidden" name="page" value="assignments">
<label for="p">Manager Password</label>
<p class="w">The same one you use to add roster PDFs.</p>
<input id="p" name="password" type="password" autocomplete="current-password" autocapitalize="off" required autofocus>
<button>Open Assignments</button></form>`);

const text = (t, status = 200) => new Response(t, { status, headers: { ...HEADERS, 'Content-Type': 'text/plain; charset=utf-8' } });

const isDate = x => typeof x === 'string' && /^\d{4}-\d\d-\d\d$/.test(x);
const isTime = x => typeof x === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(x);
const isText = x => typeof x === 'string' && x.length <= 120;

// Keep only the fields we know, and refuse anything that isn't what the page sends.
function cleanDraft(b) {
  const who = Object.entries(b?.who || {}), t = b?.training;
  if (who.length > 100 || !who.every(([k, v]) => k.length <= 250 && TRAINERS.includes(v))) return null;
  if (!t || !isTime(t.t) || !isTime(t.end) || t.end <= t.t) return null;
  return { who: Object.fromEntries(who), training: { t: t.t, end: t.end } };
}
function cleanWeek(b, sat) {
  const { days, rows } = b || {};
  if (!Array.isArray(days) || !days.length || days.length > 7 || !days.every(isDate) || !days.includes(sat)) return null;
  if (!Array.isArray(rows) || !rows.length || rows.length > 100) return null;
  const out = [];
  for (const r of rows) {
    if (!r || !Number.isInteger(r.d) || !days[r.d] || !isTime(r.t) || !isText(r.name) || !TRAINERS.includes(r.who)) return null;
    if (r.name.startsWith('YESA') && r.who !== 'Danilo') return null;
    if (r.end !== undefined && !(isTime(r.end) && r.end > r.t)) return null;
    if (!isText(r.v) && !isText(r.raw)) return null;
    const row = { d: r.d, t: r.t, name: r.name, who: r.who };
    for (const k of ['end', 'us', 'opp', 'v', 'raw', 'c']) if (r[k] !== undefined) { if (!isText(r[k])) return null; row[k] = r[k]; }
    out.push(row);
  }
  return { days, rows: out };
}

export default async req => {
  const url = new URL(req.url), path = url.pathname.replace(/\/+$/, '');
  const manager = currentRole(req) === 'manager';

  if (path === '/assignments' && req.method === 'GET') return manager
    ? page('<div id="app"><p class="w">Loading the league schedule...</p></div><form class="out" method="post" action="/assignments/signout"><button class="plain">Sign Out on This Device</button></form><script src="/trainers/logistics.js"></script><script src="/trainers/assignments.js"></script>')
    : signIn(url.searchParams.has('wait') ? 'Too many wrong passwords. Wait 15 minutes, then try again.'
      : url.searchParams.has('wrong') && "That isn't the manager password. Try again.");
  if (path === '/assignments/signout' && req.method === 'POST') return redirect('/assignments', clearCookie('/assignments'));
  if (!manager) return text('Not signed in', 401);

  const [, kind, sat] = path.match(/^\/assignments\/(draft|published)\/(\d{4}-\d\d-\d\d)$/) || [];
  if (!kind || sat < FIRST) return text('Not found', 404);
  const s = store();

  if (req.method === 'GET') {
    const [draft, published] = await Promise.all([s.get('draft/' + sat, { type: 'json' }), s.get('published', { type: 'json' })]);
    return Response.json({ draft, published: published?.[sat] || null }, { headers: HEADERS });
  }
  if (!sameSite(req)) return text('Not allowed', 403);

  if (req.method === 'PUT') {
    const body = await req.json().catch(() => null);
    const value = kind === 'draft' ? cleanDraft(body) : cleanWeek(body, sat);
    if (!value) return text("That didn't look right, so nothing was saved. Refresh the page and try again.", 400);
    if (kind === 'draft') {
      await s.setJSON('draft/' + sat, value);
      return text('Saved');
    }
    const week = { ...value, at: new Date().toISOString() };
    await s.setJSON('published', { ...await s.get('published', { type: 'json' }), [sat]: week });
    return Response.json(week, { headers: HEADERS });
  }
  if (req.method === 'DELETE' && kind === 'published') {
    const { [sat]: _, ...rest } = await s.get('published', { type: 'json' }) || {};
    await s.setJSON('published', rest);
    return text('Removed');
  }
  return text('Not allowed', 405);
};

export const config = { path: ['/assignments', '/assignments/*'] };
