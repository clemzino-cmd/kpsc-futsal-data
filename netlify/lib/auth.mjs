// Passwords live only in Netlify's environment variables, never in this public repository.
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

const DAY = 86400;
// Shorter passwords count as not set, so a weak one can't open the rosters.
const ROLES = {
  trainer: { env: 'ROSTER_PASSWORD', min: 8, age: 30 * DAY },
  manager: { env: 'ROSTER_MANAGER_PASSWORD', min: 12, age: DAY / 2 },
};
const COOKIE = 'kpsc_rosters';
// Each page keeps its own sign-in, sent only to that page.
const attrs = path => `Path=${path}; HttpOnly; Secure; SameSite=Lax`;

const password = role => {
  const p = (process.env[ROLES[role].env] || '').trim();
  return p.length >= ROLES[role].min ? p : null;
};
const same = (a, b) => {
  const h = s => createHash('sha256').update(s).digest();
  return timingSafeEqual(h(a), h(b));
};
// Signed with the password itself, so changing a password signs out everyone who used it.
const sign = (role, exp) => createHmac('sha256', 'kpsc-rosters:' + password(role)).update(`${role}.${exp}`).digest('base64url');

export const ready = (role = 'trainer') => !!password(role);

export function roleFor(typed) {
  const t = String(typed || '').trim();
  return ['manager', 'trainer'].find(r => password(r) && same(t, password(r))) || null;
}
export function sessionCookie(role, path = '/rosters') {
  const exp = Math.floor(Date.now() / 1000) + ROLES[role].age;
  return `${COOKIE}=${role}.${exp}.${sign(role, exp)}; Max-Age=${ROLES[role].age}; ${attrs(path)}`;
}
export const clearCookie = (path = '/rosters') => `${COOKIE}=; Max-Age=0; ${attrs(path)}`;

export function currentRole(req) {
  const raw = (req.headers.get('cookie') || '').split(/;\s*/).find(c => c.startsWith(COOKIE + '='));
  const [role, exp, sig] = raw ? raw.slice(COOKIE.length + 1).split('.') : [];
  if (!Object.hasOwn(ROLES, role || '') || !password(role) || !sig || !(Number(exp) > Date.now() / 1000)) return null;
  return same(sig, sign(role, exp)) ? role : null;
}
// Refuse changes sent from another website.
export const sameSite = req => req.headers.get('origin') === new URL(req.url).origin;

export const HEADERS = {
  'Cache-Control': 'private, no-store',
  'X-Robots-Tag': 'noindex, nofollow',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'same-origin',
};
export const redirect = (to, cookie) =>
  new Response(null, { status: 303, headers: { ...HEADERS, Location: to, ...(cookie && { 'Set-Cookie': cookie }) } });
