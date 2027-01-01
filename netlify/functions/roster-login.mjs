import { createHash } from 'node:crypto';
import { getStore } from '@netlify/blobs';
import { redirect, roleFor, sameSite, sessionCookie } from '../lib/auth.mjs';

// Slows down password guessing: 10 wrong passwords from one address, then a 15-minute wait.
const TRIES = 10, WAIT = 15 * 60e3;

export default async (req, context) => {
  if (req.method !== 'POST' || !sameSite(req)) return redirect('/rosters');
  const store = getStore({ name: 'roster-logins', consistency: 'strong' });
  const key = createHash('sha256').update(String(context.ip)).digest('hex');
  const last = await store.get(key, { type: 'json' });
  const fails = last && Date.now() - last.at < WAIT ? last.fails : 0;
  if (fails >= TRIES) return redirect('/rosters?wait=1');

  const form = await req.formData().catch(() => null);
  const role = roleFor(form && form.get('password'));
  if (role) {
    if (last) await store.delete(key);
    return redirect('/rosters', sessionCookie(role));
  }
  await store.setJSON(key, { fails: fails + 1, at: Date.now() });
  return redirect('/rosters?wrong=1');
};

// Netlify's own limit on top, for floods of requests.
export const config = {
  path: '/roster-login',
  rateLimit: { windowLimit: 30, windowSize: 180, aggregateBy: ['ip', 'domain'] },
};
