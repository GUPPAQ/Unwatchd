    // Saved provider lists from before icon paths became root-relative hold "./icons/x.png",
    // which breaks on /film/<slug> pages (it points at /film/icons/). Rewrite them once.
    (() => {
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (!key || !key.startsWith('ps_')) continue;
          const value = localStorage.getItem(key);
          if (value && value.includes('./icons/')) localStorage.setItem(key, value.split('./icons/').join('/icons/'));
        }
      } catch (e) { /* storage unavailable: nothing saved to fix */ }
    })();

    const decodeHTMLEntities = (str) => {
      if (typeof str !== 'string') return str;
      return str
        .replace(/&#39;/g, "'")
        .replace(/&quot;/g, '"')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>');
    };
    const escapeHTML = (str) => {
      if (typeof str !== 'string') return str;
      const decoded = decodeHTMLEntities(str);
      return decoded
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    };
    // Errors we deliberately swallow (best-effort UI work, optional caches, etc.).
    // Silent in normal use; open the site with ?debug (or set localStorage
    // 'unwatchd_debug' to '1') to see them in the console.
    const DEBUG_IGNORED_ERRORS = (() => {
      try { return new URLSearchParams(location.search).has('debug') || localStorage.getItem('unwatchd_debug') === '1'; }
      catch (e) { return false; }
    })();
    function logIgnored(context, error) {
      if (DEBUG_IGNORED_ERRORS) console.debug(`[ignored] ${context}:`, error);
    }

    const TMDB_API_KEY = "774f07552749a1ca68245403367e3218";
    // The IMDb logo (yellow plate, black letters) as a crisp vector, used wherever a rating shows.
    // Shown in place of a rating that IMDb doesn't have (yet), so the badge isn't just missing.
    const NO_RATING_TEXT = '–';
    const NO_RATING_TITLE = 'No IMDb rating yet';
    const IMDB_TAG_HTML = `<svg class="imdb-logo" viewBox="0 0 62 30" role="img" aria-label="IMDb"><rect width="62" height="30" rx="4" fill="#F5C518"/><path fill="#000" d="M7.5 6h4.6v18H7.5zM14.6 6h5.9l1.2 8.6L22.9 6h5.9v18h-3.9V12.2L23.2 24h-3l-1.8-11.8V24h-3.8zM31.4 6h6.4c3.7 0 5.5 1.7 5.5 5.2v7.6c0 3.5-1.8 5.2-5.5 5.2h-6.4zm4.6 3.3v11.4h1.1c1.3 0 1.7-.5 1.7-1.8v-7.8c0-1.3-.4-1.8-1.7-1.8zM45.3 6h4.4v5.5c.7-.8 1.6-1.2 2.8-1.2 2.3 0 3.4 1.3 3.4 3.8v6.2c0 2.6-1.1 3.9-3.4 3.9-1.2 0-2.2-.5-2.9-1.4l-.3 1.2h-4zm5.6 7.6c-.6 0-1 .3-1.2.9v6c.2.6.6.9 1.2.9.7 0 .9-.4.9-1.3v-5.2c0-.9-.3-1.3-.9-1.3z"/></svg>`;
    // Under posters the rating is a quiet star and number: the yellow logo on every card was too much. The film page,
    // Tonight's pick and the rating filter say it's IMDb's.
    const RATING_STAR_HTML = `<svg class="rating-star" viewBox="0 0 24 24" role="img" aria-label="IMDb rating"><path fill="currentColor" d="M12 2.2l3 6.5 7.1.8-5.3 4.8 1.5 7L12 17.7l-6.3 3.6 1.5-7L1.9 9.5 9 8.7z"/></svg>`;


    // All TMDB requests go through here: at most TMDB_MAX_CONCURRENT in flight, and
    // "429 Too Many Requests" / 5xx / network errors are retried with backoff instead
    // of silently turning into "not streaming anywhere".
    const TMDB_MAX_CONCURRENT = 20;
    let tmdbActiveRequests = 0;
    const tmdbWaitQueue = [];
    async function tmdbFetch(url, init) {
      for (let attempt = 0; ; attempt++) {
        while (tmdbActiveRequests >= TMDB_MAX_CONCURRENT) await new Promise(r => tmdbWaitQueue.push(r));
        tmdbActiveRequests++;
        let res = null;
        try {
          res = await fetch(url, init);
        } catch (e) {
          if (init?.signal?.aborted || attempt >= 2) throw e;
        } finally {
          tmdbActiveRequests--;
          const next = tmdbWaitQueue.shift();
          if (next) next();
        }
        if (res && res.status !== 429 && res.status < 500) return res;
        if (attempt >= 3) return res;
        const retryAfter = res ? parseFloat(res.headers.get('Retry-After')) : NaN;
        const delay = !isNaN(retryAfter) ? retryAfter * 1000 : 500 * 2 ** attempt + Math.random() * 250;
        await new Promise(r => setTimeout(r, delay));
      }
    }
    function slugify(text) {
      if (!text) return '';
      return text.toString().toLowerCase().trim()
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/\s+/g, '-')
        .replace(/[^\w\-]+/g, '')
        .replace(/\-\-+/g, '-')
        .replace(/^-+|-+$/g, '');
    }
    const slugCacheMap = new Map();
    function registerSlug(slug, id, type, role = '') {
      if (slug && id) {
        slugCacheMap.set(`${type}:${slug}`, { id, type, role });
        slugCacheMap.set(slug, { id, type, role });
      }
    }
    function dedupeMediaResults(list) {
      const seen = new Set();
      const out = [];
      for (const r of list) {
        const k = `${r.__mediaType || 'movie'}-${r.id}`;
        if (seen.has(k)) continue;
        seen.add(k);
        out.push(r);
      }
      return out;
    }

    async function fetchMediaCandidates(titleQuery, targetYear, mediaType = 'movie') {
      const baseSlug = slugify(titleQuery);
      const query = baseSlug.replace(/-/g, ' ');
      const endpoint = mediaType === 'tv' ? 'search/tv' : 'search/movie';
      const yearParam = targetYear ? (mediaType === 'tv' ? `&first_air_date_year=${targetYear}` : `&primary_release_year=${targetYear}`) : '';

      const url1 = `https://api.themoviedb.org/3/${endpoint}?api_key=${TMDB_API_KEY}&query=${encodeURIComponent(query)}`;
      const url2 = targetYear ? `https://api.themoviedb.org/3/${endpoint}?api_key=${TMDB_API_KEY}&query=${encodeURIComponent(query)}${yearParam}` : null;

      const [res1, res2] = await Promise.all([
        tmdbFetch(url1).then(r => r.json()).catch(() => ({})),
        url2 ? tmdbFetch(url2).then(r => r.json()).catch(() => ({})) : Promise.resolve({})
      ]);

      let combined = dedupeMediaResults([...(res2.results || []).map(r => ({ ...r, __mediaType: mediaType })), ...(res1.results || []).map(r => ({ ...r, __mediaType: mediaType }))]);

      if (combined.length === 0 && targetYear) {
        const rawRes = await tmdbFetch(`https://api.themoviedb.org/3/${endpoint}?api_key=${TMDB_API_KEY}&query=${encodeURIComponent(titleQuery)}`).then(r => r.json()).catch(() => ({}));
        combined = (rawRes.results || []).map(r => ({ ...r, __mediaType: mediaType }));
      }
      // Still nothing (the slug dropped characters TMDB's search needs, like Face/Off or a Turkish
      // dotless i): try with fewer words, within the year, and keep only exact slug matches.
      const words = query.split(' ').filter(Boolean);
      for (const n of [...new Set([words.length - 1, words.length - 2, 2, 1])].filter(k => k >= 1 && k < words.length)) {
        if (combined.length) break;
        const res = await tmdbFetch(`https://api.themoviedb.org/3/${endpoint}?api_key=${TMDB_API_KEY}&query=${encodeURIComponent(words.slice(0, n).join(' '))}${yearParam}`).then(r => r.json()).catch(() => ({}));
        combined = (res.results || []).filter(r => slugify(r.title || r.original_title || r.name || r.original_name) === baseSlug).map(r => ({ ...r, __mediaType: mediaType }));
      }
      return combined;
    }

    function sortExactMediaMatches(items) {
      return items.slice().sort((a, b) => {
        const dateA = a.release_date || a.first_air_date || a.releaseDate || '';
        const dateB = b.release_date || b.first_air_date || b.releaseDate || '';
        const yearA = dateA ? dateA.split('-')[0] : '9999';
        const yearB = dateB ? dateB.split('-')[0] : '9999';
        if (yearA !== yearB) return yearA.localeCompare(yearB);

        // Same year: primary/major release with higher vote count and popularity comes first
        const vcA = a.vote_count || a.voteCount || 0;
        const vcB = b.vote_count || b.voteCount || 0;
        if (vcA !== vcB) return vcB - vcA;

        const popA = a.popularity || 0;
        const popB = b.popularity || 0;
        if (popA !== popB) return popB - popA;

        if (dateA && dateB && dateA !== dateB) return dateA.localeCompare(dateB);
        return (a.id || 0) - (b.id || 0);
      });
    }
    function assignUniqueScannedSlugs(movies) {
      if (!Array.isArray(movies) || movies.length === 0) return;

      const titleGroups = new Map();
      movies.forEach(m => {
        const title = m.title || '';
        const base = slugify(title);
        if (!base) return;
        if (!titleGroups.has(base)) titleGroups.set(base, []);
        titleGroups.get(base).push(m);
      });

      titleGroups.forEach((group, base) => {
        const sorted = sortExactMediaMatches(group);
        const yearGroups = new Map();

        sorted.forEach(m => {
          const yr = (m.releaseDate || '').split('-')[0];
          if (!yearGroups.has(yr)) yearGroups.set(yr, []);
          yearGroups.get(yr).push(m);
        });

        yearGroups.forEach((mList, yr) => {
          mList.forEach((m, idx) => {
            if (yr) {
              m.slug = idx > 0 ? `${base}-${yr}-${idx}` : `${base}-${yr}`;
            } else {
              m.slug = idx > 0 ? `${base}-${idx}` : base;
            }
            registerSlug(m.slug, m.id, m.mediaType === 'tv' ? 'series' : 'film');
          });
        });
      });
    }
    function parseRouteInfo() {
      const hash = window.location.hash || '';
      const path = window.location.pathname || '';
      const rawRoute = (hash || path).replace(/^#/, '');
      if (!rawRoute) return null;

      const parts = rawRoute.split('/').filter(Boolean);
      if (parts.length === 0) return null;

      let category = parts[0].toLowerCase();
      let rawSlug = parts[1] || '';
      let subPath = parts[2] || '';

      // Legacy fallback (e.g. #movie-122 or #actor-287)
      if (category.startsWith('movie-')) {
        const id = parseInt(category.replace('movie-', ''), 10);
        if (!isNaN(id)) return { type: 'film', id, mediaType: 'movie' };
      }
      if (category.startsWith('series-') || category.startsWith('tv-')) {
        const id = parseInt(category.replace(/^(series|tv)-/, ''), 10);
        if (!isNaN(id)) return { type: 'film', id, mediaType: 'tv' };
      }
      if (category.startsWith('actor-')) {
        const id = parseInt(category.replace('actor-', ''), 10);
        if (!isNaN(id)) return { type: 'actor', id, role: 'Actor' };
      }

      if (!rawSlug && parts.length === 1) {
        rawSlug = parts[0];
        category = 'film';
      }
      if (!rawSlug) return null;

      const isCast = subPath === 'cast' || rawSlug.endsWith('-cast');
      const cleanSlug = rawSlug.replace(/-cast$/, '');
      const isTvCategory = category === 'series' || category === 'tv' || category === 'show';

      // Legacy/Numeric check (e.g. 122-pulp-fiction or 100757-outer-banks)
      const numMatch = cleanSlug.match(/^(\d{5,})(?:-(.*))$/);
      if (numMatch) {
        const id = parseInt(numMatch[1], 10);
        const titleSlug = numMatch[2] || '';
        const cached = slugCacheMap.get(cleanSlug) || (titleSlug ? slugCacheMap.get(titleSlug) : null);
        const mediaType = cached ? (cached.type === 'series' || cached.type === 'tv' ? 'tv' : (cached.type === 'film' || cached.type === 'movie' ? 'movie' : (isTvCategory ? 'tv' : 'movie'))) : (isTvCategory ? 'tv' : 'movie');

        if (category === 'film' || category === 'series' || category === 'movie' || category === 'tv') {
          return { type: isCast ? 'cast' : 'film', id, mediaType, slug: cleanSlug };
        }
        let role = 'Actor';
        if (category === 'director') role = 'Director';
        else if (category === 'writer') role = 'Writer';
        else if (category === 'producer') role = 'Producer';
        else if (category === 'composer') role = 'Composer';
        return { type: 'actor', id, role, slug: cleanSlug };
      }

      // Pure slug without numbers (e.g. pulp-fiction, outer-banks-2020, brad-pitt)
      let role = 'Actor';
      if (category === 'director') role = 'Director';
      else if (category === 'writer') role = 'Writer';
      else if (category === 'producer') role = 'Producer';
      else if (category === 'composer') role = 'Composer';

      const cached = slugCacheMap.get(`${category}:${cleanSlug}`) || slugCacheMap.get(cleanSlug);
      if (cached) {
        const isTvCached = cached.type === 'series' || cached.type === 'tv' || isTvCategory;
        return {
          type: isCast ? 'cast' : (category === 'actor' || category === 'director' || category === 'writer' || category === 'producer' || category === 'composer' ? 'actor' : 'film'),
          id: cached.id,
          role: role || cached.role,
          slug: cleanSlug,
          category,
          mediaType: isTvCached ? 'tv' : 'movie'
        };
      }

      return {
        type: isCast ? 'cast' : (category === 'actor' || category === 'director' || category === 'writer' || category === 'producer' || category === 'composer' ? 'actor' : 'film'),
        slug: cleanSlug,
        category,
        role,
        mediaType: isTvCategory ? 'tv' : 'movie'
      };
    }

    async function resolveRouteToId(routeInfo) {
      if (!routeInfo) return null;
      if (routeInfo.id) return routeInfo;
      if (!routeInfo.slug) return routeInfo;

      const slug = routeInfo.slug;
      const category = routeInfo.category || '';
      const isTvCategory = category === 'series' || category === 'tv' || category === 'show';

      // Check if this slug exists in scannedMovies (from Letterboxd or active scan)
      if (category === 'film' || category === 'movie' || category === 'series' || category === 'tv' || !category) {
        const cleanSlugPart = slug.replace(/^(\d{5,})-/, '');
        const foundInScan = scannedMovies.find(m => m.slug === slug || (cleanSlugPart && m.slug === cleanSlugPart));
        if (foundInScan) {
          routeInfo.id = foundInScan.id;
          routeInfo.mediaType = foundInScan.mediaType || (isTvCategory ? 'tv' : 'movie');
          registerSlug(slug, foundInScan.id, routeInfo.mediaType === 'tv' ? 'series' : 'film');
          return routeInfo;
        }
      }

      try {
        if (category === 'actor' || category === 'director' || category === 'writer' || category === 'producer' || category === 'composer') {
          const dupMatch = slug.match(/^(.+?)-(\d+)$/);
          const baseSlug = dupMatch ? dupMatch[1] : slug;
          const dupIdx = dupMatch ? parseInt(dupMatch[2], 10) : 0;
          const query = baseSlug.replace(/-/g, ' ');
          const res = await tmdbFetch(`https://api.themoviedb.org/3/search/person?api_key=${TMDB_API_KEY}&query=${encodeURIComponent(query)}`);
          const data = await res.json();
          if (data && data.results && data.results.length > 0) {
            const literalMatch = data.results.find(p => slugify(p.name || '') === slug);
            if (literalMatch && !dupMatch) {
              routeInfo.id = literalMatch.id;
              registerSlug(slug, literalMatch.id, 'actor', routeInfo.role);
            } else {
              const exacts = data.results.filter(p => slugify(p.name || '') === baseSlug);
              if (exacts.length > 0) {
                exacts.sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
                const match = exacts[dupIdx] || exacts[0];
                routeInfo.id = match.id;
                registerSlug(slug, match.id, 'actor', routeInfo.role);
              } else {
                const match = data.results[0];
                routeInfo.id = match.id;
                registerSlug(slug, match.id, 'actor', routeInfo.role);
              }
            }
          }
        } else {
          const mediaType = category === 'series' ? 'tv' : 'movie';
          let baseSlug = slug;
          let targetYear = null;
          let dupIdx = 0;
          const yearDupMatch = slug.match(/^(.+?)-((?:19|20)\d\d)-(\d{1,2})$/); // dup is 1-2 digits: blade-runner-2049-2017
          if (yearDupMatch) {
            baseSlug = yearDupMatch[1]; targetYear = yearDupMatch[2]; dupIdx = parseInt(yearDupMatch[3], 10);
          } else {
            const yearMatch = slug.match(/^(.+?)-((?:19|20)\d\d)$/);
            if (yearMatch) {
              baseSlug = yearMatch[1]; targetYear = yearMatch[2];
            } else {
              const dupMatch = slug.match(/^(.+?)-(\d{1,2})$/);
              if (dupMatch) {
                baseSlug = dupMatch[1]; dupIdx = parseInt(dupMatch[2], 10);
              }
            }
          }

          const combined = await fetchMediaCandidates(baseSlug, targetYear, mediaType);

          if (combined.length > 0) {
            let match = null;
            const exacts = combined.filter(m => slugify(m.title || m.original_title || m.name || m.original_name) === baseSlug);
            const sortedExacts = sortExactMediaMatches(exacts);

            if (targetYear) {
              let yearMatches = sortedExacts.filter(m => (m.release_date || m.first_air_date || '').startsWith(targetYear));
              if (yearMatches.length === 0) {
                yearMatches = sortedExacts.filter(m => {
                  const d = m.release_date || m.first_air_date || '';
                  return Math.abs(parseInt(d.slice(0, 4)) - parseInt(targetYear)) <= 1;
                });
              }
              if (yearMatches.length > 0) {
                match = yearMatches[dupIdx] || yearMatches[0];
              } else {
                const anyYear = sortExactMediaMatches(combined.filter(m => (m.release_date || m.first_air_date || '').startsWith(targetYear)));
                if (anyYear.length > 0) match = anyYear[dupIdx] || anyYear[0];
              }
            }
            if (!match) {
              if (sortedExacts.length > 0) {
                match = sortedExacts[dupIdx] || sortedExacts[0];
              } else {
                match = combined[0];
              }
            }
            if (match) {
              routeInfo.id = match.id;
              routeInfo.mediaType = mediaType;
              registerSlug(slug, match.id, mediaType === 'tv' ? 'series' : 'film');
            }
          }
        }
      } catch (e) { console.warn('[Resolve Slug Route]', e); }

      return routeInfo;
    }
    const ITEMS_PER_PAGE = 96;
    // First visit: guess the visitor's country from their time zone (more reliable than
    // browser language — lots of people outside the US use en-US), then from the
    // browser language, and fall back to the US. A region the user picks is saved and wins.
    function detectDefaultRegion() {
      const SUPPORTED = ['SE', 'US', 'GB', 'CA', 'AU', 'IE', 'NZ', 'DE', 'FR', 'IT', 'ES', 'NL', 'PL', 'BR', 'MX', 'IN', 'JP', 'KR', 'NO', 'DK', 'FI', 'AT', 'CH', 'BE', 'PT', 'AR', 'TR', 'PH'];
      const TZ_TO_REGION = {
        'Europe/Stockholm': 'SE', 'Europe/Oslo': 'NO', 'Europe/Copenhagen': 'DK', 'Europe/Helsinki': 'FI',
        'Europe/London': 'GB', 'Europe/Belfast': 'GB', 'Europe/Dublin': 'IE', 'Europe/Berlin': 'DE',
        'Europe/Paris': 'FR', 'Europe/Rome': 'IT', 'Europe/Madrid': 'ES', 'Atlantic/Canary': 'ES',
        'Europe/Amsterdam': 'NL', 'Europe/Warsaw': 'PL', 'Asia/Tokyo': 'JP', 'Asia/Seoul': 'KR',
        'Asia/Kolkata': 'IN', 'Asia/Calcutta': 'IN', 'Pacific/Auckland': 'NZ', 'America/Mexico_City': 'MX',
        'America/Sao_Paulo': 'BR', 'America/Toronto': 'CA', 'America/Vancouver': 'CA', 'America/Edmonton': 'CA',
        'America/Winnipeg': 'CA', 'America/Halifax': 'CA', 'America/St_Johns': 'CA', 'America/Regina': 'CA',
        'Europe/Vienna': 'AT', 'Europe/Zurich': 'CH', 'Europe/Brussels': 'BE', 'Europe/Lisbon': 'PT',
        'Atlantic/Azores': 'PT', 'Atlantic/Madeira': 'PT', 'America/Argentina/Buenos_Aires': 'AR',
        'Europe/Istanbul': 'TR', 'Asia/Manila': 'PH'
      };
      try {
        const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
        if (TZ_TO_REGION[tz]) return TZ_TO_REGION[tz];
        if (tz.startsWith('Australia/')) return 'AU';
        if (tz.startsWith('America/Argentina/')) return 'AR';
        if (tz.startsWith('America/')) return 'US';
      } catch (e) { logIgnored('detectDefaultRegion', e); }
      try {
        for (const lang of (navigator.languages || [navigator.language || ''])) {
          const region = (lang.split('-')[1] || '').toUpperCase();
          if (SUPPORTED.includes(region)) return region;
        }
      } catch (e) { logIgnored('detectDefaultRegion', e); }
      regionIsFallback = true; // a country we don't cover (UAE, Malaysia...): say so on film pages
      return 'US';
    }
    let regionIsFallback = false;
    let currentRegion = localStorage.getItem('ps_region') || detectDefaultRegion();
    let vpnModeEnabled = localStorage.getItem('ps_vpn_mode') === 'true';
    const encodeTitle = (title) => encodeURIComponent(title);
    const MAX_WATCHLIST_PAGES = 100; const LETTERBOXD_PAGE_SIZE = 28; const SCAN_CONCURRENCY = 20; // films resolved at once during a scan. Each makes 2-3 TMDB requests one after another, so this matches tmdbFetch's cap of 20 requests in flight.
    const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    // Anonymous funnel counts (api/event.js): only the event's name is sent, nothing about you.
    // Fire-and-forget; never in the way of anything.
    function trackEvent(name) { sendCount(`/api/event?e=${encodeURIComponent(name)}`); }
    // After a finished scan: which services were picked, and roughly how big the watchlist is.
    // Each adds 1 to its own total on the server; no username goes along.
    function trackScanDetails(films, serviceNames) {
      const size = films <= 100 ? '1-100' : films <= 250 ? '101-250' : films <= 500 ? '251-500' : films <= 1000 ? '501-1000' : 'over 1000';
      const services = [...new Set(serviceNames.map(cleanNormalize))];
      sendCount('/api/event', [`size:${size}`, ...(services.length ? services : ['none']).map(s => `service:${s}`)].join('\n'));
    }
    function sendCount(url, body) {
      try {
        if (!/(^|\.)unwatchd\.online$/.test(location.hostname)) return; // not from previews or local copies
        if (navigator.sendBeacon) navigator.sendBeacon(url, body);
        else fetch(url, { method: 'POST', body, keepalive: true }).catch(() => {});
      } catch (e) { /* counting must never break the page */ }
    }
    // Which watch links get used. Listens on the way down, so a link's own handler can't hide the tap.
    document.addEventListener('click', e => {
      const link = e.target.closest?.('a.pick-watch, a.wp-watch, a.wp-row-pop');
      if (link) trackEvent(link.matches('.pick-watch') ? 'tap_watch_pick' : link.matches('.wp-watch') ? 'tap_watch_film' : 'tap_watch_other');
    }, true);

    const REGION_META = { SE: { name: 'Sweden', flag: '🇸🇪' }, US: { name: 'United States', flag: '🇺🇸' }, GB: { name: 'United Kingdom', flag: '🇬🇧' }, CA: { name: 'Canada', flag: '🇨🇦' }, AU: { name: 'Australia', flag: '🇦🇺' }, IE: { name: 'Ireland', flag: '🇮🇪' }, NZ: { name: 'New Zealand', flag: '🇳🇿' }, DE: { name: 'Germany', flag: '🇩🇪' }, FR: { name: 'France', flag: '🇫🇷' }, IT: { name: 'Italy', flag: '🇮🇹' }, ES: { name: 'Spain', flag: '🇪🇸' }, NL: { name: 'Netherlands', flag: '🇳🇱' }, PL: { name: 'Poland', flag: '🇵🇱' }, BR: { name: 'Brazil', flag: '🇧🇷' }, MX: { name: 'Mexico', flag: '🇲🇽' }, IN: { name: 'India', flag: '🇮🇳' }, JP: { name: 'Japan', flag: '🇯🇵' }, KR: { name: 'South Korea', flag: '🇰🇷' }, NO: { name: 'Norway', flag: '🇳🇴' }, DK: { name: 'Denmark', flag: '🇩🇰' }, FI: { name: 'Finland', flag: '🇫🇮' }, AT: { name: 'Austria', flag: '🇦🇹' }, CH: { name: 'Switzerland', flag: '🇨🇭' }, BE: { name: 'Belgium', flag: '🇧🇪' }, PT: { name: 'Portugal', flag: '🇵🇹' }, AR: { name: 'Argentina', flag: '🇦🇷' }, TR: { name: 'Turkey', flag: '🇹🇷' }, PH: { name: 'Philippines', flag: '🇵🇭' } };
    // A region's name as it reads inside a sentence: "streaming in the United States", "Which do
    // you pay for in the Netherlands?". Lists (the region picker) use the bare name.
    const REGIONS_WITH_THE = new Set(['US', 'GB', 'NL', 'PH']);
    function regionInText(code) {
      const name = REGION_META[code]?.name || code || '';
      return REGIONS_WITH_THE.has(code) ? `the ${name}` : name;
    }
    if (REGION_META.NO) REGION_META.NO.flag = '🇳🇴'; // Safe fallback
    const GENRE_MAP = { 28: 'Action', 12: 'Adventure', 16: 'Animation', 35: 'Comedy', 80: 'Crime', 99: 'Documentary', 18: 'Drama', 10751: 'Family', 14: 'Fantasy', 36: 'History', 27: 'Horror', 10402: 'Music', 9648: 'Mystery', 10749: 'Romance', 878: 'Sci-Fi', 10770: 'TV Movie', 53: 'Thriller', 10752: 'War', 37: 'Western' };
    function openStreamingService(webUrl, appUrl = null) { if (!isMobile || !appUrl || appUrl === 'null') { window.open(webUrl, "_blank"); return; } window.location.href = appUrl; setTimeout(() => { window.open(webUrl, "_blank"); }, 1200); }
    const TMDB_PROVIDER_CACHE_KEY = (region) => `ps_providers_${region}_v14`;
    const TMDB_PROVIDER_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000;

