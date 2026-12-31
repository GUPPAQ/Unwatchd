// Serves /film/<slug> and /series/<slug> (see the rewrites in vercel.json): the normal app, but
// with that title's own <title>, description, link preview, canonical URL and structured data,
// so search engines can index every film page. The app itself then opens the film page from the
// path, exactly as it does for #film/<slug> links.
// The slug is the app's own: slugify(title), usually followed by the year (dune-part-two-2024).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const TMDB_KEY = '774f07552749a1ca68245403367e3218'; // the site's public TMDB key (also in src/js/01-core.js)
const SITE = 'https://www.unwatchd.online';
let template = null;
// The countries the site covers (REGION_META in src/js/01-core.js).
const COUNTRIES = { SE: 'Sweden', US: 'United States', GB: 'United Kingdom', CA: 'Canada', AU: 'Australia', IE: 'Ireland', NZ: 'New Zealand', DE: 'Germany', FR: 'France', IT: 'Italy', ES: 'Spain', NL: 'Netherlands', PL: 'Poland', BR: 'Brazil', MX: 'Mexico', IN: 'India', JP: 'Japan', KR: 'South Korea', NO: 'Norway', DK: 'Denmark', FI: 'Finland', AT: 'Austria', CH: 'Switzerland', BE: 'Belgium', PT: 'Portugal', AR: 'Argentina', TR: 'Turkey', PH: 'Philippines' };

function slugify(text) {
  return String(text || '').toLowerCase().trim()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '-').replace(/[^\w-]+/g, '').replace(/--+/g, '-').replace(/^-+|-+$/g, '');
}

const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

async function tmdb(path) {
  const sep = path.includes('?') ? '&' : '?';
  const r = await fetch(`https://api.themoviedb.org/3/${path}${sep}api_key=${TMDB_KEY}`, { signal: AbortSignal.timeout(4000) });
  if (!r.ok) throw new Error(`TMDB ${r.status}`);
  return r.json();
}

// Same reading of a slug as resolveRouteToId() in src/js/01-core.js.
function parseSlug(slug) {
  // A duplicate number is 1-2 digits, so a title that ends in a year-like number keeps it:
  // blade-runner-2049-2017 is "Blade Runner 2049" from 2017, not "Blade Runner" no. 2017.
  let m = slug.match(/^(.+?)-((?:19|20)\d\d)-(\d{1,2})$/);
  if (m) return { base: m[1], year: m[2], dup: +m[3] };
  m = slug.match(/^(.+?)-((?:19|20)\d\d)$/);
  if (m) return { base: m[1], year: m[2], dup: 0 };
  m = slug.match(/^(.+?)-(\d{1,2})$/);
  if (m) return { base: m[1], year: null, dup: +m[2] };
  return { base: slug, year: null, dup: 0 };
}

async function findTitle(slug, tv) {
  const { base, year, dup } = parseSlug(slug);
  const kind = tv ? 'tv' : 'movie';
  const yearParam = year ? (tv ? `&first_air_date_year=${year}` : `&primary_release_year=${year}`) : '';
  const dateOf = (x) => x.release_date || x.first_air_date || '';
  const nameOf = (x) => x.title || x.name || '';
  let failed = null; // a search that failed must not read as "no such film" (404)
  const search = async (words, withYear) => {
    const data = await tmdb(`search/${kind}?query=${encodeURIComponent(words.join(' '))}${withYear ? yearParam : ''}`).catch((e) => { failed = e; return {}; });
    return data.results || [];
  };
  const pick = (results) => {
    const seen = new Set();
    results = results.filter(x => !seen.has(x.id) && seen.add(x.id));
    const exact = results.filter(x => slugify(nameOf(x)) === base || slugify(x.original_title || x.original_name) === base);
    exact.sort((a, b) => dateOf(a).slice(0, 4).localeCompare(dateOf(b).slice(0, 4)) || (b.vote_count || 0) - (a.vote_count || 0) || (b.popularity || 0) - (a.popularity || 0));
    let pool = year ? exact.filter(x => dateOf(x).startsWith(year)) : exact;
    if (year && !pool.length) pool = exact.filter(x => Math.abs(parseInt(dateOf(x)) - +year) <= 1);
    return pool[dup] || pool[0] || (year ? null : exact[0]) || null;
  };
  // The slug drops what isn't a plain letter or digit (Face/Off -> faceoff, "3.0+1.0" -> 3010,
  // a Turkish dotless i), so TMDB's search may not find the title from the whole slug. Search
  // with and without the year (a common title's film from that year can be past page 1), then
  // with fewer words (down to the first word: Evangelion 3.0+1.0); each hit must still match the slug exactly.
  const words = base.split('-').filter(Boolean);
  let hit = null;
  const lengths = [...new Set([words.length, words.length - 1, words.length - 2, 2, 1])].filter(n => n >= 1 && n <= words.length);
  for (const n of lengths) {
    if (hit) break;
    const part = words.slice(0, n);
    const [withYear, plain] = await Promise.all([year ? search(part, true) : [], n === words.length ? search(part, false) : []]);
    hit = pick([...withYear, ...plain]);
  }
  if (!hit && failed) throw failed;
  if (!hit) return null;
  return tmdb(`${kind}/${hit.id}?append_to_response=watch/providers,credits`);
}

function streamingSummary(d) {
  const results = (d['watch/providers'] && d['watch/providers'].results) || {};
  const services = new Set();
  let countries = 0;
  for (const region of Object.values(results)) {
    // Free services (SVT Play, Pluto TV...) come as "free"/"ads", not "flatrate": streaming too.
    const streams = [...(region.flatrate || []), ...(region.free || []), ...(region.ads || [])];
    if (streams.length) {
      countries++;
      streams.slice(0, 3).forEach(p => services.add(p.provider_name));
    }
  }
  return { countries, services: [...services].slice(0, 4) };
}

// Service names in one country, without the resold copies ("Max Amazon Channel", "Netflix
// Standard with Ads") when the service itself is there too.
function serviceNames(list) {
  const names = [...new Set((list || []).map(p => p.provider_name).filter(Boolean))];
  const plain = names.filter(n => !/(channel|with ads)$/i.test(n.trim()));
  return plain.length ? plain : names;
}

// Where it streams, rents and sells in the countries we cover.
function availability(d) {
  const results = (d['watch/providers'] && d['watch/providers'].results) || {};
  return Object.keys(COUNTRIES).map(code => {
    const r = results[code] || {};
    return { country: COUNTRIES[code], stream: serviceNames([...(r.flatrate || []), ...(r.free || []), ...(r.ads || [])]), shop: serviceNames([...(r.rent || []), ...(r.buy || [])]) };
  }).filter(r => r.stream.length || r.shop.length).sort((a, b) => a.country.localeCompare(b.country));
}

// Only pages with something of their own to say go in Google's index: the title is available in
// a country we cover, and enough people know it. Thousands of near-empty pages from one template
// is what Google demotes a whole site for. The page itself works the same for visitors.
const worthIndexing = (d, rows) => rows.length > 0 && (d.vote_count || 0) >= 50;

// What the app's film page shows about the title (plot, director or creator, cast), in the HTML
// itself, so every address has its own content before any script runs. The app removes this once
// its own film page is up (openMoviePage in 09-movie-page.js). Only put things here that visitors
// see on the page too.
function factsHtml(d, tv, label, where) {
  const credits = d.credits || {};
  const makers = (tv ? d.created_by || [] : (credits.crew || []).filter(c => c.job === 'Director')).map(p => p.name).filter(Boolean);
  const cast = (credits.cast || []).slice(0, 10).filter(p => p.name);
  const genres = (d.genres || []).map(g => g.name).slice(0, 3);
  const parts = [
    d.overview ? `<p>${esc(d.overview)}</p>` : '',
    genres.length ? `<p>${esc(genres.join(', '))}</p>` : '',
    makers.length ? `<p>${tv ? 'Created' : 'Directed'} by ${esc(makers.join(', '))}</p>` : '',
    cast.length ? `<h3>Cast</h3><ul>${cast.map(p => `<li>${esc(p.name)}${p.character ? `, ${esc(p.character)}` : ''}</li>`).join('')}</ul>` : ''
  ].join('');
  if (!parts) return '';
  return `<section id="filmServerFacts" class="page-section film-server-facts"><h2 class="section-title">Where to watch ${esc(label)}</h2><p>${esc(where)}</p>${parts}<p>Streaming data from JustWatch, via TMDB.</p></section>`;
}

// Not out yet, or in cinemas now (premiered in the last four months and nowhere to stream, rent
// or buy in any country): what people searching for it want to know first. Same idea as
// filmReleaseStatus() in the app, from the film's own release date.
function releaseStatus(d, tv) {
  if (tv || !d.release_date) return null;
  const date = new Date(d.release_date);
  if (isNaN(date)) return null;
  const now = Date.now();
  if (date > now) return { kind: 'upcoming', date };
  const results = (d['watch/providers'] && d['watch/providers'].results) || {};
  const anywhere = Object.values(results).some(r => (r.flatrate || r.free || r.ads || r.rent || r.buy || []).length);
  if (!anywhere && now - date <= 120 * 86400000) return { kind: 'cinemas', date };
  return null;
}

const longDate = (date) => date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

function render(html, d, tv, canonicalPath) {
  const name = d.title || d.name || '';
  const year = (d.release_date || d.first_air_date || '').slice(0, 4);
  const label = year ? `${name} (${year})` : name;
  const { countries, services } = streamingSummary(d);
  const title = `Where to watch ${label}: streaming in your country | Unwatchd`;
  const where = services.length
    ? `Streaming on ${services.join(', ')}${countries > 1 ? ` and more, in ${countries} countries` : ''}.`
    : 'See where it streams, rents or sells in your country.';
  const overview = (d.overview || '').replace(/\s+/g, ' ').trim();
  const short = overview.length > 150 ? `${overview.slice(0, 147).replace(/\s+\S*$/, '')}…` : overview;
  const release = releaseStatus(d, tv);
  const desc = release && release.kind === 'upcoming'
    ? `${label} isn't out yet: it premieres ${longDate(release.date)}. See where it will stream in your country. ${short}`.trim()
    : release && release.kind === 'cinemas'
      ? `${label} is in cinemas now. See when and where it streams in your country. ${short}`.trim()
      : `Where to stream ${label}. ${where} ${short}`.trim();
  const url = `${SITE}${canonicalPath}`;
  const image = d.backdrop_path ? `https://image.tmdb.org/t/p/w1280${d.backdrop_path}` : `${SITE}/og-image.png?v=2`;
  const ld = {
    '@context': 'https://schema.org',
    '@type': tv ? 'TVSeries' : 'Movie',
    name,
    url,
    description: overview || undefined,
    image: d.poster_path ? `https://image.tmdb.org/t/p/w500${d.poster_path}` : undefined,
    datePublished: d.release_date || d.first_air_date || undefined,
    genre: (d.genres || []).map(g => g.name),
    sameAs: d.imdb_id ? `https://www.imdb.com/title/${d.imdb_id}/` : undefined
  };
  const set = (re, value) => { html = html.replace(re, () => value); }; // a function, so a "$" in a title stays a "$"
  set(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`);
  set(/<meta name="title" content="[^"]*">/, `<meta name="title" content="${esc(title)}">`);
  set(/<link rel="canonical" href="[^"]*">/, `<link rel="canonical" href="${esc(url)}">`);
  set(/<meta name="description"\s+content="[^"]*">/, `<meta name="description" content="${esc(desc)}">`);
  set(/<meta property="og:url" content="[^"]*">/, `<meta property="og:url" content="${esc(url)}">`);
  set(/<meta property="og:title" content="[^"]*">/, `<meta property="og:title" content="${esc(`Where to watch ${label}`)}">`);
  set(/<meta property="og:description" content="[^"]*">/, `<meta property="og:description" content="${esc(desc)}">`);
  set(/<meta property="og:image" content="[^"]*">/, `<meta property="og:image" content="${esc(image)}">`);
  set(/<meta property="og:image:width" content="[^"]*">\s*<meta property="og:image:height" content="[^"]*">\s*<meta property="og:image:alt" content="[^"]*">/, `<meta property="og:image:alt" content="${esc(name)}">`);
  set(/<meta name="twitter:title" content="[^"]*">/, `<meta name="twitter:title" content="${esc(`Where to watch ${label}`)}">`);
  set(/<meta name="twitter:description" content="[^"]*">/, `<meta name="twitter:description" content="${esc(desc)}">`);
  set(/<meta name="twitter:image" content="[^"]*">/, `<meta name="twitter:image" content="${esc(image)}">`);
  set(/<script type="application\/ld\+json">[\s\S]*?<\/script>/, `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`);
  const rows = availability(d);
  if (!worthIndexing(d, rows)) html = html.replace('<head>', () => '<head>\n  <meta name="googlebot" content="noindex">');
  html = html.replace('</main>', () => `${factsHtml(d, tv, label, where)}</main>`);
  // Relative asset paths would resolve under /film/ — anchor them to the site root.
  html = html.replace(/(href|src)="\.\//g, '$1="/');
  return html;
}

export default async function handler(req, res) {
  if (!template) template = readFileSync(join(process.cwd(), 'index.html'), 'utf8').replace(/(href|src)="\.\//g, '$1="/');
  const tv = req.query.type === 'series';
  const slug = String(req.query.slug || '').toLowerCase();
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  if (!/^[a-z0-9-]{1,120}$/.test(slug)) {
    res.setHeader('Cache-Control', 'public, s-maxage=3600');
    return res.status(404).send(template.replace('<head>', '<head>\n  <meta name="robots" content="noindex">'));
  }
  try {
    const d = await findTitle(slug, tv);
    if (!d) {
      res.setHeader('Cache-Control', 'public, s-maxage=3600');
      return res.status(404).send(template.replace('<head>', '<head>\n  <meta name="robots" content="noindex">'));
    }
    // A film that's not out yet changes soon: keep its page for hours, not days.
    const soon = releaseStatus(d, tv);
    res.setHeader('Cache-Control', soon ? 'public, s-maxage=21600, stale-while-revalidate=86400' : 'public, s-maxage=86400, stale-while-revalidate=604800');
    // One address per title: gondhal-2026 (the year it was a year off) points at gondhal-2025.
    const { base, dup } = parseSlug(slug);
    const realYear = (d.release_date || d.first_air_date || '').slice(0, 4);
    const canonical = !dup && realYear ? `${base}-${realYear}` : slug;
    return res.status(200).send(render(template, d, tv, `/${tv ? 'series' : 'film'}/${canonical}`));
  } catch (e) {
    console.error('[film-page]', e);
    // TMDB slow or down: still serve the app (it resolves the film itself), just without the extras.
    res.setHeader('Cache-Control', 'no-store');
    // 503 so search engines come back later instead of indexing a copy of the start page.
    res.setHeader('Retry-After', '3600');
    return res.status(503).send(template.replace(/\s*<link rel="canonical" href="[^"]*">/, ''));
  }
}
