// /sitemap-films.xml (see the rewrites in vercel.json): a few hundred well-known films and series
// that can be streamed, rented or bought in the countries most visitors come from. Deliberately
// small: with thousands of thin pages (unreleased or unknown titles) Google stopped showing the
// site in December 2026. api/film-page.js keeps the same kind of titles out of Google's index.
// Slugs are title + year, which api/film-page.js and the app both resolve.
const TMDB_KEY = '774f07552749a1ca68245403367e3218';
const SITE = 'https://www.unwatchd.online';

function slugify(text) {
  return String(text || '').toLowerCase().trim()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '-').replace(/[^\w-]+/g, '').replace(/--+/g, '-').replace(/^-+|-+$/g, '');
}

async function discover(kind, sort, region, n) {
  const params = new URLSearchParams({
    api_key: TMDB_KEY, sort_by: sort, page: n, watch_region: region,
    with_watch_monetization_types: 'flatrate|free|ads|rent|buy', 'vote_count.gte': '200'
  });
  try {
    const r = await fetch(`https://api.themoviedb.org/3/discover/${kind}?${params}`, { signal: AbortSignal.timeout(5000) });
    return r.ok ? ((await r.json()).results || []).map(x => ({ ...x, kind })) : [];
  } catch { return []; }
}

export default async function handler(req, res) {
  const jobs = [];
  // The best-known titles (most votes), which barely change...
  for (let n = 1; n <= 10; n++) jobs.push(discover('movie', 'vote_count.desc', 'US', n));
  for (let n = 1; n <= 5; n++) jobs.push(discover('tv', 'vote_count.desc', 'US', n));
  // ...and what's popular now.
  for (const region of ['US', 'GB', 'SE', 'IN']) {
    for (let n = 1; n <= 3; n++) jobs.push(discover('movie', 'popularity.desc', region, n));
    jobs.push(discover('tv', 'popularity.desc', region, 1));
  }
  const urls = new Set();
  for (const f of (await Promise.all(jobs)).flat()) {
    const tv = f.kind === 'tv';
    const year = ((tv ? f.first_air_date : f.release_date) || '').slice(0, 4);
    const base = slugify(tv ? f.name : f.title);
    if (base && year) urls.add(`${SITE}/${tv ? 'series' : 'film'}/${base}-${year}`);
  }
  if (!urls.size) { // TMDB down: don't cache an empty sitemap for a day
    res.setHeader('Cache-Control', 'no-store');
    return res.status(503).send('');
  }
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[...urls].map(u => `  <url><loc>${u}</loc></url>`).join('\n')}\n</urlset>\n`;
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=604800');
  return res.status(200).send(xml);
}
