// Anonymous funnel counter: how many people get from opening the start page to a finished scan,
// and where the rest stop. The site sends one of a fixed set of event names
// (POST /api/event?e=scan_start); this adds 1 to that event's count for the day and in total.
// Stores only those counts in the same Upstash Redis as api/proxy.js's scan counter: no
// username, no IP, nothing else. Read them at /api/stats.
// Does nothing if the store isn't connected. No CORS headers, so other sites can't post here
// from a browser.
export const EVENTS = new Set([
  'visit',            // the start page opened (once per browser session)
  'scan_press',       // the scan button pressed
  'scan_start',       // ...and the form was fine, so the scan began
  'scan_done',        // results shown
  'fail_not_found',   // no such Letterboxd profile
  'fail_reach',       // couldn't reach Letterboxd
  'fail_empty',       // empty (or hidden) watchlist
  'fail_parse',       // reached Letterboxd but couldn't read the page
  'fail_no_common',   // friend comparison with no films in common
  'fail_other',       // anything else
  'invite_page',      // "Scan your watchlist" by the close button on a film or person page
  'invite_watch',     // "Scan your watchlist" in a film's Where to watch box
  'share_open',       // the share-image preview opened (Share my results)
  'share_image',      // the image shared or downloaded
  'hint_add_service', // "I have it" on the Other services line added a service
  'form_empty',       // "Find my films" with no username
  'form_invalid',     // a username Letterboxd can't have (spaces, dots, a display name...)
  'form_friend_only', // a friend's name but not your own
  'form_same',        // your own name in the friend field too
  'example_open',     // "See an example" on the start page
  'example_try'       // "Try my watchlist" on the example
]);

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).end();
  const name = String(req.query.e || '');
  if (!EVENTS.has(name)) return res.status(400).end();
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return res.status(204).end();
  const day = new Date().toISOString().slice(0, 10);
  try {
    await fetch(`${url}/pipeline`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify([
        ['INCR', `events:${name}:total`],
        ['INCR', `events:${name}:${day}`],
        ['EXPIRE', `events:${name}:${day}`, 60 * 60 * 24 * 120]
      ]),
      signal: AbortSignal.timeout(1500)
    });
  } catch (e) {
    console.warn('[event counter] skipped', e?.name || e);
  }
  return res.status(204).end();
}
