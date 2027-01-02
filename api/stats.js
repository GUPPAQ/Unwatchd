// Usage numbers from the anonymous counters: scans and unique watchlists (api/proxy.js), and
// the scan funnel (api/event.js: start page opened, scan pressed, started, done, and why scans
// failed, which buttons get used), in total and per day for the last 30 days (UTC), newest
// first. Also how many scans had each service picked, and how big the watchlists were, in
// total only. Only aggregate counts.
import { EVENTS, SIZES } from './event.js';

export default async function handler(req, res) {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  res.setHeader('Cache-Control', 'no-store');
  if (!url || !token) {
    return res.status(503).json({ error: 'Counter store not connected' });
  }

  const days = [];
  for (let i = 0; i < 30; i++) { // newest first
    days.push(new Date(Date.now() - i * 86400000).toISOString().slice(0, 10));
  }
  const events = [...EVENTS];
  const commands = [
    ['GET', 'scans:total'],
    ['PFCOUNT', 'watchlists:all'],
    ...days.flatMap(d => [['GET', `scans:${d}`], ['PFCOUNT', `watchlists:${d}`]]),
    ...events.map(e => ['GET', `events:${e}:total`]),
    ...days.flatMap(d => events.map(e => ['GET', `events:${e}:${d}`])),
    ['HGETALL', 'scans:services'],
    ['HGETALL', 'scans:sizes']
  ];

  try {
    const r = await fetch(`${url}/pipeline`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(commands),
      signal: AbortSignal.timeout(4000)
    });
    const results = (await r.json()).map(x => x.result);
    // A Redis hash comes back as [name, count, name, count...]
    const pairs = flat => Array.from({ length: (flat || []).length / 2 }, (_, i) => [flat[i * 2], Number(flat[i * 2 + 1]) || 0]);
    const sizes = Object.fromEntries(pairs(results.pop()));
    const services = Object.fromEntries(pairs(results.pop()).sort((a, b) => b[1] - a[1]));
    const out = results.map(x => Number(x) || 0);
    const evTotalsAt = 2 + days.length * 2;
    const evDaysAt = evTotalsAt + events.length;
    const funnel = Object.fromEntries(events.map((e, j) => [e, out[evTotalsAt + j]]));
    return res.status(200).json({
      totalScans: out[0],
      uniqueWatchlists: out[1],
      funnel, // counted since the funnel counter went live, so smaller than totalScans at first
      servicesPicked: services, // finished scans with each service picked, most picked first
      watchlistSizes: Object.fromEntries(SIZES.map(s => [`${s} films`, sizes[s] || 0])),
      last30Days: days.map((day, i) => ({
        day,
        scans: out[2 + i * 2],
        uniqueWatchlists: out[3 + i * 2],
        funnel: Object.fromEntries(events.map((e, j) => [e, out[evDaysAt + i * events.length + j]]))
      }))
    });
  } catch (e) {
    console.error('[stats]', e);
    return res.status(502).json({ error: 'Could not read the counter store' });
  }
}
