// The published weekends, read by the three trainer pages. Team names, times, gyms and trainers' first names only.
import { getStore } from '@netlify/blobs';

export default async () => {
  const published = await getStore({ name: 'trainer-assignments', consistency: 'strong' }).get('published', { type: 'json' });
  return Response.json({ weeks: Object.values(published || {}) }, { headers: { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' } });
};

export const config = { path: '/trainer-schedule', method: 'GET' };
