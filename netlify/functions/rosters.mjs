// Team roster PDFs, kept in Netlify Blobs (private storage) and sent only to someone signed in.
import { createHash } from 'node:crypto';
import { getStore } from '@netlify/blobs';
import { HEADERS, clearCookie, currentRole, ready, redirect, sameSite } from '../lib/auth.mjs';

const TEAMS = [
  ['u7-united', 'United 2020/2021 U7'],
  ['u8-spirit-maroon', 'Spirit 2019 U8 Maroon'],
  ['u8-spirit-white', 'Spirit 2019 U8 White'],
  ['u9-united', 'United 2017/2018 U9'],
  ['u10-spirit-maroon', 'Spirit 2017 U10 Maroon'],
  ['u10-spirit-white', 'Spirit 2017 U10 White'],
  ['u12-spirit', 'Spirit 2015 U12'],
  ['u12-united', 'United 2015/2016 U12'],
  ['u12-united-white', 'United 2015 U12 White'],
  ['u13-spirit', 'Spirit 2014 U13'],
];
const MAX = 4 * 1024 * 1024; // Netlify takes uploads up to about 4.5 MB
const store = () => getStore({ name: 'team-rosters', consistency: 'strong' });

const CSS = `
.r{align-items:center;grid-template-columns:minmax(0,1fr) auto}
.r form{margin:0}
.open,button{font:700 15px/1.2 Inter,system-ui,sans-serif;display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 16px;border:0;border-radius:12px;background:var(--gold);color:#2a1a00;text-decoration:none;cursor:pointer}
.plain{background:none;color:var(--link);border:1px solid var(--line)}
button:focus-visible,input:focus-visible{outline:3px solid var(--link);outline-offset:2px}
button:disabled{opacity:.6}
.signin label{display:block;font-weight:600;margin-bottom:6px}
.signin input{width:100%;min-height:48px;font-size:17px;padding:0 14px;border:1px solid var(--mute);border-radius:12px;background:var(--bg);color:var(--ink);margin-bottom:12px}
.signin button{width:100%;min-height:48px}
.manage{grid-column:1/-1;display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.manage input{max-width:100%;font-size:14px;color:var(--ink)}
.out{margin-top:28px}`;

const SCRIPT = `document.querySelectorAll('.manage').forEach(f=>{
  const say=t=>f.querySelector('[role=status]').textContent=t;
  const send=async(method,body)=>{
    f.querySelectorAll('button').forEach(b=>b.disabled=true);say(body?'Uploading...':'Removing...');
    try{const r=await fetch('/rosters/pdf/'+f.dataset.team,{method,body,headers:body?{'Content-Type':'application/pdf'}:{}});
      if(r.ok)return location.reload();
      say(r.status===401?'You were signed out. Refresh the page and sign in again.':await r.text());
    }catch(e){say("That didn't go through. Check your connection and try again.")}
    f.querySelectorAll('button').forEach(b=>b.disabled=false)};
  f.addEventListener('submit',e=>{e.preventDefault();const file=f.querySelector('input').files[0];
    if(file.size>${MAX})return say('That PDF is over 4 MB. Save a smaller copy and try again.');
    send('PUT',file)});
  const rm=f.querySelector('[data-remove]');
  if(rm)rm.addEventListener('click',()=>{if(rm.dataset.sure)return send('DELETE');rm.dataset.sure=1;rm.textContent='Press again to remove'});
});`;
// Runs with the page, so the buttons can't be pressed before it has loaded.
const SCRIPT_HASH = 'sha256-' + createHash('sha256').update(SCRIPT).digest('base64');

const page = (body, status = 200) => new Response(`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>KPSC Team Rosters</title>
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Archivo:wght@600;800&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/trainers/trainer.css">
<style>${CSS}</style>
</head>
<body>
<header><div class="hd"><img src="/trainers/crest.png" width="76" height="72" alt="Kings Park Soccer Club"><div><h1>Team Rosters</h1><p>For KPSC trainers only</p></div></div></header>
<main>${body}</main>
</body>
</html>`, {
  status,
  headers: {
    ...HEADERS,
    'Content-Type': 'text/html; charset=utf-8',
    'Content-Security-Policy': "default-src 'none'; img-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; script-src '" + SCRIPT_HASH + "'; connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
  },
});

const signIn = problem => page(!ready()
  ? '<p class="off">The rosters aren\'t set up yet. Please check back soon.</p>'
  : `<form class="signin" method="post" action="/roster-login">
${problem ? `<p class="warn" role="alert" style="margin:0 0 14px">${problem}</p>` : ''}
<label for="p">Trainer password</label>
<input id="p" name="password" type="password" autocomplete="current-password" autocapitalize="off" required autofocus>
<button>Open rosters</button></form>`);

const list = async role => {
  const s = store(), edit = role === 'manager';
  const info = await Promise.all(TEAMS.map(([id]) => s.getMetadata(id)));
  const rows = TEAMS.map(([id, name], i) => {
    const on = info[i] && new Date(info[i].metadata.added);
    return `<div class="r"><div><b>${name}</b><div class="w">${on ? 'Updated ' + on.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'America/New_York' }) : 'No roster added yet'}</div></div>${on ? `<a class="open" href="/rosters/pdf/${id}" target="_blank" rel="noopener" aria-label="Open roster, ${name}">Open PDF</a>` : '<span></span>'}${edit
      ? `<form class="manage" data-team="${id}"><input type="file" accept="application/pdf,.pdf" aria-label="Roster PDF for ${name}" required><button>${on ? 'Replace' : 'Add'}</button>${on ? '<button type="button" class="plain" data-remove>Remove</button>' : ''}<span class="w" role="status"></span></form>` : ''}</div>`;
  }).join('');
  return page(`${edit ? '<p class="off">You\'re signed in as the manager. Choose a PDF for a team, then press Add. Trainers see only the Open PDF buttons.</p>' : ''}${rows}
<form class="out" method="post" action="/rosters/signout"><button class="plain">Sign out on this device</button></form>${edit ? '<script>' + SCRIPT + '</script>' : ''}`);
};

const text = (t, status) => new Response(t, { status, headers: { ...HEADERS, 'Content-Type': 'text/plain; charset=utf-8' } });

export default async req => {
  const url = new URL(req.url), path = url.pathname.replace(/\/+$/, ''), role = currentRole(req);

  if (path === '/rosters' && req.method === 'GET') return role ? list(role) : signIn(
    url.searchParams.has('wait') ? 'Too many wrong passwords. Wait 15 minutes, then try again.'
      : url.searchParams.has('wrong') && "That password isn't right. Try again.");
  if (path === '/rosters/signout' && req.method === 'POST') return redirect('/rosters', clearCookie());

  const team = TEAMS.find(([id]) => path === '/rosters/pdf/' + id);
  if (!team) return role ? text('Not found', 404) : redirect('/rosters');
  const [id, name] = team;

  if (req.method === 'GET') {
    if (!role) return redirect('/rosters');
    const pdf = await store().get(id, { type: 'arrayBuffer' });
    if (!pdf) return text('No roster has been added for this team yet.', 404);
    return new Response(pdf, {
      headers: { ...HEADERS, 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="KPSC ${name.replace(/\//g, '-')} roster.pdf"` },
    });
  }

  if (role !== 'manager' || !sameSite(req)) return text('Not allowed', 401);
  if (req.method === 'DELETE') {
    await store().delete(id);
    return text('Removed', 200);
  }
  if (req.method === 'PUT') {
    const body = await req.arrayBuffer();
    if (body.byteLength > MAX) return text('That PDF is over 4 MB. Save a smaller copy and try again.', 413);
    if (Buffer.from(body.slice(0, 5)).toString() !== '%PDF-') return text("That file isn't a PDF.", 415);
    await store().set(id, body, { metadata: { added: new Date().toISOString() } });
    return text('Saved', 200);
  }
  return text('Not allowed', 405);
};

export const config = { path: ['/rosters', '/rosters/*'] };
