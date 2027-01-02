import { createHash } from 'node:crypto';
import { getStore } from '@netlify/blobs';
import { redirect, roleFor, sameSite, sessionCookie } from '../lib/auth.mjs';

// Slows down password guessing: 10 wrong passwords from one address, then a 15-minute wait.
const TRIES = 10, WAIT = 15 * 60e3;

export default async (req, context) => {
  if (req.method !== 'POST' || !sameSite(req)) return redirect('/rosters');
  const form = await req.formData().catch(() => null);
  // Trainer Assignments uses this sign-in too, but only the manager password opens it.
  const assign = form?.get('page') === 'assignments', home = assign ? '/assignments' : '/rosters';
  const store = getStore({ name: 'roster-logins', consistency: 'strong' });
  const key = createHash('sha256').update(String(context.ip)).digest('hex');
  const last = await store.get(key, { type: 'json' });
  const fails = last && Date.now() - last.at < WAIT ? last.fails : 0;
  if (fails >= TRIES) return redirect(home + '?wait=1');

  const role = roleFor(form && form.get('password'));
  if (assign ? role === 'manager' : role) {
    if (last) await store.delete(key);
    return redirect(home, sessionCookie(role, home));
  }
  await store.setJSON(key, { fails: fails + 1, at: Date.now() });
  return redirect(home + '?wrong=1');
};

// Netlify's own limit on top, for floods of requests.
export const config = {
  path: '/roster-login',
  rateLimit: { windowLimit: 30, windowSize: 180, aggregateBy: ['ip', 'domain'] },
};
