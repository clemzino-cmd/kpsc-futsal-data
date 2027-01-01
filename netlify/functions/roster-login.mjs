import { redirect, roleFor, sameSite, sessionCookie } from '../lib/auth.mjs';

export default async req => {
  if (req.method !== 'POST' || !sameSite(req)) return redirect('/rosters');
  const form = await req.formData().catch(() => null);
  const role = roleFor(form && form.get('password'));
  return role ? redirect('/rosters', sessionCookie(role)) : redirect('/rosters?wrong=1');
};

// Slows down password guessing: 10 tries per 3 minutes from one address.
export const config = {
  path: '/roster-login',
  rateLimit: { windowLimit: 10, windowSize: 180, aggregateBy: ['ip', 'domain'] },
};
