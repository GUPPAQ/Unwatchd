// /sitemap-films.xml (see the rewrites in vercel.json): pages for the most popular and best-rated
// films and series on TMDB (searched all year round), and for films coming out or in cinemas now
// and series airing now (searched in bursts around release), so search engines find them. Slugs
// are title + year, which api/film-page.js and the app both resolve (/film/..., /series/...).
const TMDB_KEY = '774f07552749a1ca68245403367e3218';
const SITE = 'https://www.unwatchd.online';

function slugify(text) {
  return String(text || '').toLowerCase().trim()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '-').replace(/[^\w-]+/g, '').replace(/--+/g, '-').replace(/^-+|-+$/g, '');
}

// At most 20 TMDB requests at a time, to stay inside its rate limit.
let active = 0;
const waiting = [];
async function limited(fn) {
  if (active >= 20) await new Promise(r => waiting.push(r));
  active++;
  try { return await fn(); } finally { active--; waiting.shift()?.(); }
}

function page(list, n, region = '', kind = 'movie') {
  return limited(async () => {
    try {
      const r = await fetch(`https://api.themoviedb.org/3/${kind}/${list}?page=${n}&api_key=${TMDB_KEY}${region ? `&region=${region}` : ''}`, { signal: AbortSignal.timeout(5000) });
      const results = r.ok ? ((await r.json()).results || []) : [];
      return results.map(x => ({ ...x, kind }));
    } catch { return []; }
  });
}

export default async function handler(req, res) {
  const jobs = [];
  // All year round: popular and best-rated films and series.
  for (let n = 1; n <= 40; n++) { jobs.push(page('popular', n), page('top_rated', n)); }
  for (let n = 1; n <= 15; n++) { jobs.push(page('popular', n, '', 'tv'), page('top_rated', n, '', 'tv')); }
  // Series airing now.
  for (let n = 1; n <= 5; n++) { jobs.push(page('on_the_air', n, '', 'tv')); }
  // Coming soon and in cinemas: worldwide, and the countries most visitors come from.
  for (let n = 1; n <= 10; n++) { jobs.push(page('upcoming', n), page('now_playing', n)); }
  for (const region of ['US', 'GB', 'IN', 'SE']) {
    for (let n = 1; n <= 3; n++) { jobs.push(page('upcoming', n, region), page('now_playing', n, region)); }
  }
  const films = (await Promise.all(jobs)).flat();
  const seen = new Set();
  const urls = [];
  for (const f of films) {
    const tv = f.kind === 'tv';
    const year = ((tv ? f.first_air_date : f.release_date) || '').slice(0, 4);
    const base = slugify(tv ? f.name : f.title);
    const key = `${f.kind}:${f.id}`;
    if (!base || !year || seen.has(key)) continue;
    seen.add(key);
    urls.push(`${SITE}/${tv ? 'series' : 'film'}/${base}-${year}`);
  }
  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${[...new Set(urls)].map(u => `  <url><loc>${u}</loc></url>`).join('\n')}\n</urlset>\n`;
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=604800');
  return res.status(200).send(xml);
}
