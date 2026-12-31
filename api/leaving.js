// Which films leave the big streaming services in one country within about a month, from
// JustWatch, so the results page can say "A Bronx Tale leaves Prime Video today".
//   GET /api/leaving?country=SE
//   -> { ready: true, at, services: { "Amazon Prime Video": { "2027-01-14": [tmdbId, ...] } } }
// One shared list per country: it takes JustWatch some 100-200 quick requests to put together, so
// it's kept in the same Upstash Redis as the counters and made again at most twice a day, however
// many people visit. Nothing about the visitor is sent; the browser compares the list with the
// watchlist itself.
// Locked down like api/justwatch.js: fixed queries, only our countries, no CORS headers.
const COUNTRIES = new Set(['SE', 'US', 'GB', 'CA', 'AU', 'IE', 'NZ', 'DE', 'FR', 'IT', 'ES', 'NL', 'PL', 'BR', 'MX', 'IN', 'JP', 'KR', 'NO', 'DK', 'FI', 'AT', 'CH', 'BE', 'PT', 'AR', 'TR', 'PH']);
const JUSTWATCH_GRAPHQL = 'https://apis.justwatch.com/graphql';
const PACKAGES_QUERY = 'query Packages($country: Country!) { packages(country: $country, platform: WEB) { shortName clearName } }';
const FILMS_QUERY = `query Leaving($country: Country!, $language: Language!, $offset: Int!, $packages: [String!]) {
  popularTitles(country: $country, first: 100, offset: $offset, filter: { packages: $packages, objectTypes: [MOVIE], monetizationTypes: [FLATRATE, FREE, ADS] }) {
    totalCount
    edges { node {
      content(country: $country, language: $language) { externalIds { tmdbId } }
      offers(country: $country, platform: WEB, filter: { packages: $packages }) { monetizationType availableTo }
    } }
  }
}`;

const norm = (s) => String(s || '').toLowerCase().replace(/\+/g, 'plus').replace(/[^a-z0-9]/g, '');
// Subscription and free services the site offers. One that never gives dates costs two requests.
const SERVICES = new Set(['Netflix', 'Amazon Prime Video', 'Disney Plus', 'HBO Max', 'Max', 'Viaplay', 'SkyShowtime', 'SVT Play', 'TV4 Play', 'Tele2 Play',
  'Discovery+', 'NRK TV', 'TV 2 Play', 'Yle Areena', 'Ruutu', 'Draken Film', 'Cineasterna', 'TriArt Play', 'MUBI', 'Hulu', 'Peacock', 'Peacock Premium',
  'Paramount Plus', 'AMC+', 'Shudder', 'Criterion Channel', 'Starz', 'MGM Plus', 'Tubi TV', 'Pluto TV', 'Kanopy', 'Hoopla', 'fuboTV', 'Philo', 'Sling TV',
  'Crave', 'CBC Gem', 'BBC iPlayer', 'ITVX', 'Channel 4', 'Now TV', 'NOW', 'Sky Go', 'BFI Player', 'BritBox', 'Stan', 'BINGE', 'SBS On Demand', 'ABC iview',
  'Neon', 'WOW', 'RTL+', 'Joyn', 'MagentaTV', 'Canal+', 'OCS', 'Movistar Plus+', 'Filmin', 'FlixOlé', 'TIMVISION', 'RaiPlay', 'Videoland', 'Streamz',
  'U-NEXT', 'JioHotstar', 'Sony Liv', 'Zee5', 'Globoplay', 'VIX', 'Claro video', 'TOD', 'Exxen', 'Wavve', 'TVING', 'Watcha', 'Coupang Play', 'Vivamax'].map(norm));

const FRESH_MS = 12 * 3600 * 1000;
const PAGE = 100;
const LAST_OFFSET = 1800;   // JustWatch answers with nothing past 1,900 titles
const AT_ONCE = 8;
const TIME_BUDGET_MS = 40 * 1000;

async function justwatch(query, variables) {
  const r = await fetch(JUSTWATCH_GRAPHQL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(8000)
  });
  if (!r.ok) throw new Error(`JustWatch answered ${r.status}`);
  const body = await r.json();
  if (!body.data) throw new Error((body.errors && body.errors[0] && body.errors[0].message) || 'JustWatch sent no data');
  return body.data;
}

const isoDay = (ms) => new Date(ms).toISOString().slice(0, 10);

async function buildList(country) {
  const startedAt = Date.now();
  // A little wider than the 30 days shown, since the list can be half a day old.
  const from = isoDay(startedAt - 86400000), to = isoDay(startedAt + 32 * 86400000);
  const all = (await justwatch(PACKAGES_QUERY, { country })).packages || [];
  const packages = all.filter(p => SERVICES.has(norm(p.clearName)));
  const services = {};
  let pages = 0, failed = 0;

  // One page of a service's films; notes the ones leaving, returns how many had a date at all.
  const readPage = async (pkg, offset) => {
    if (Date.now() - startedAt > TIME_BUDGET_MS) return { dated: 0, total: 0 };
    pages++;
    const data = (await justwatch(FILMS_QUERY, { country, language: 'en', offset, packages: [pkg.shortName] })).popularTitles;
    let dated = 0;
    for (const { node } of (data && data.edges) || []) {
      const offers = (node.offers || []).filter(o => /^(FLATRATE|FREE|ADS)$/.test(o.monetizationType));
      // Same rule as api/justwatch.js: a date only counts when every version (SD, HD, 4K) has one.
      if (!offers.length || offers.some(o => !/^\d{4}-\d{2}-\d{2}/.test(o.availableTo || ''))) continue;
      dated++;
      const until = offers.map(o => o.availableTo.slice(0, 10)).sort().pop();
      const id = Number(node.content && node.content.externalIds && node.content.externalIds.tmdbId);
      if (!id || until < from || until > to) continue;
      const days = services[pkg.clearName] || (services[pkg.clearName] = {});
      (days[until] || (days[until] = [])).push(id);
    }
    return { dated, total: (data && data.totalCount) || 0 };
  };

  const queue = [];
  const run = async () => {
    while (queue.length) {
      const job = queue.shift();
      try { await job(); } catch (e) { failed++; console.warn('[leaving]', country, e?.message || e); }
    }
  };
  const runAll = () => Promise.all(Array.from({ length: AT_ONCE }, run));

  // First two pages of each service; the rest only for services that give dates.
  const go = [];
  packages.forEach(pkg => queue.push(async () => {
    const first = await readPage(pkg, 0);
    const second = first.total > PAGE ? await readPage(pkg, PAGE) : { dated: 0 };
    if (first.dated + second.dated > 0) go.push({ pkg, total: first.total });
  }));
  await runAll();
  go.forEach(({ pkg, total }) => {
    for (let offset = 2 * PAGE; offset < total && offset <= LAST_OFFSET; offset += PAGE) queue.push(() => readPage(pkg, offset));
  });
  await runAll();
  if (!pages || failed > pages / 2) throw new Error(`${failed} of ${pages} pages failed`);
  return { at: startedAt, services };
}

// ── The store (the counters' Upstash Redis). Without it the list is simply made each time the
// edge cache runs out. ──
function store() {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return async (...command) => {
    const r = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(command),
      signal: AbortSignal.timeout(3000)
    });
    if (!r.ok) throw new Error(`Redis answered ${r.status}`);
    return (await r.json()).result;
  };
}

export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).send(JSON.stringify({ error: 'Method not allowed' }));
  const country = String(req.query.country || '').toUpperCase();
  if (!COUNTRIES.has(country)) return res.status(400).send(JSON.stringify({ error: 'Bad parameters' }));

  const send = (list, seconds) => {
    res.setHeader('Cache-Control', `public, max-age=${Math.min(seconds, 1800)}, s-maxage=${seconds}, stale-while-revalidate=86400`);
    return res.status(200).send(JSON.stringify({ ready: true, ...list }));
  };
  const redis = store();
  const key = `leaving:1:${country}`;
  let saved = null;
  if (redis) {
    try { saved = JSON.parse(await redis('GET', key) || 'null'); } catch (e) { console.warn('[leaving store]', e?.message || e); }
    if (saved && Date.now() - saved.at < FRESH_MS) return send(saved, 3600);
    // Only one visitor at a time makes the list; the others get the last one, or are asked to try again.
    try {
      if (!(await redis('SET', `${key}:lock`, '1', 'NX', 'EX', '90'))) return saved ? send(saved, 60) : res.status(200).send(JSON.stringify({ ready: false }));
    } catch (e) { console.warn('[leaving store]', e?.message || e); }
  }
  try {
    const list = await buildList(country);
    if (redis) {
      try { await redis('SET', key, JSON.stringify(list), 'EX', String(4 * 86400)); } catch (e) { console.warn('[leaving store]', e?.message || e); }
    }
    return send(list, redis ? 3600 : 21600);
  } catch (e) {
    console.error('[leaving]', country, e?.message || e);
    return saved ? send(saved, 600) : res.status(502).send(JSON.stringify({ error: 'Lookup failed' }));
  }
}
