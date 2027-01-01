    // Text-normalisering som tar bort mellanslag, specialtecken och ersätter "+" med "plus"
    const TIER_SUFFIX_RE = /\b(standard|premium|plus|basic|essential|with ads?|ads?|mobile|lite)\b/gi;
    const cleanNormalize = (name) => {
      if (!name) return '';
      let norm = name.toLowerCase()
        .replace(/\bamazon\s+channel\b/gi, '')
        .replace(/\bapple\s?tv\s+channel\b/gi, '')
        .replace(TIER_SUFFIX_RE, '')
        .replace(/\s+/g, '')
        .replace(/[+]/g, 'plus')
        .replace(/[^a-z0-9]/g, '');

      if (norm === 'vrtmax' || norm.startsWith('vivamax')) return norm; // not HBO Max
      // Only HBO's Max: not Cinemax, Maxdome or anything else with "max" in it.
      if (norm === 'max' || norm.startsWith('hbomax')) norm = 'max';
      if (norm.includes('hotstar')) norm = 'jiohotstar'; // before the Disney check: "Disney+ Hotstar" is India's JioHotstar
      if (norm.includes('peacock')) norm = 'peacock';
      if (norm.includes('disney')) norm = 'disneyplus';
      if (norm.includes('paramount')) norm = 'paramountplus';
      if (norm.includes('discovery')) norm = 'discoveryplus';
      if (norm.includes('amc')) norm = 'amcplus';
      if (norm.includes('mgm')) norm = 'mgmplus';
      if (norm.includes('tubi')) norm = 'tubi';
      if (norm === 'amazonprimevideo' || norm === 'amazonvideo' || norm === 'amazonprime' || norm === 'primevideo' || norm === 'amazon') norm = 'primevideo';
      if (norm.startsWith('appletv') || norm.includes('appleitunes') || norm === 'itunes') norm = 'appletv';
      if (norm.startsWith('triart')) norm = 'triartplay';
      if (norm.startsWith('draken')) norm = 'drakenfilm';
      if (norm.startsWith('cineas')) norm = 'cineasterna';
      if (norm.startsWith('rakuten')) norm = 'rakutentv';
      if (norm.startsWith('blockbuster')) norm = 'blockbuster';
      if (norm.startsWith('teliaplay') || norm === 'telia') norm = 'teliaplay';
      if (norm.startsWith('tele2') || norm.startsWith('comhem')) norm = 'tele2play';
      if (norm === 'bfiplayer' || norm === 'bfiplayeramazonchannel') norm = 'bfiplayer';
      if (norm.startsWith('svt')) norm = 'svtplay';
      return norm;
    };

    const CANONICAL_DISPLAY_NAMES = {
      'peacock': 'Peacock',
      'disneyplus': 'Disney+',
      'paramountplus': 'Paramount+',
      'primevideo': 'Prime Video',
      'appletv': 'Apple TV+',
      'tubi': 'Tubi',
      'discoveryplus': 'Discovery+',
      'amcplus': 'AMC+',
      'mgmplus': 'MGM+',
      'max': 'Max',
      'svtplay': 'SVT Play',
      'tv4play': 'TV4 Play',
      'tele2play': 'Tele2 Play',
      'teliaplay': 'Telia Play',
      'skyshowtime': 'SkyShowtime',
      'viaplay': 'Viaplay',
      'sfanytime': 'SF Anytime',
      'plutotv': 'Pluto TV',
      'nrktv': 'NRK TV',
      'tv2play': 'TV 2 Play',
      'yleareena': 'Yle Areena',
      'ruutu': 'Ruutu',
      'triartplay': 'TriArt Play',
      'drakenfilm': 'Draken Film',
      'cineasterna': 'Cineasterna',
      'blockbuster': 'Blockbuster',
      'rakutentv': 'Rakuten TV',
      'chili': 'Chili',
      'hulu': 'Hulu',
      'crunchyroll': 'Crunchyroll',
      'bbciplayer': 'BBC iPlayer',
      'itvx': 'ITVX',
      'channel4': 'Channel 4',
      'nowtv': 'Now TV',
      'stan': 'Stan',
      'binge': 'BINGE',
      'abciview': 'ABC iview',
      'neon': 'Neon',
      'crave': 'Crave',
      'cbcgem': 'CBC Gem',
      'mubi': 'MUBI',
      'shudder': 'Shudder',
      'criterionchannel': 'Criterion Channel',
      'starz': 'Starz',
      'hoopla': 'Hoopla',
      'kanopy': 'Kanopy',
      // Austria, Switzerland, Belgium, Portugal, Argentina, Turkey, Philippines
      'magentatv': 'MagentaTV',
      'skygo': 'Sky Go',
      'sky': 'Sky',
      'joyn': 'Joyn',
      'bluetv': 'blue TV',
      'playsuisse': 'Play Suisse',
      'betvgo': 'Be tv Go',
      'vrtmax': 'VRT MAX',
      'rtbfauvio': 'RTBF Auvio',
      'streamz': 'Streamz',
      'goplay': 'GoPlay',
      'rtlplay': 'RTL Play',
      'sooner': 'Sooner',
      'lacinetek': 'LaCinetek',
      'rtpplay': 'RTP Play',
      'filmin': 'Filmin',
      'movistartv': 'Movistar TV',
      'clarovideo': 'Claro video',
      'vix': 'ViX',
      'directvgo': 'DIRECTV GO',
      'puhutv': 'puhutv',
      'tvplus': 'TV+',
      'exxen': 'Exxen',
      'gain': 'Gain',
      'tabii': 'tabii',
      'viu': 'Viu',
      'iwant': 'iWant',
      'iwanttfc': 'iWantTFC',
      'vivamax': 'Vivamax'
    };

    const getCanonicalDisplayName = (rawName) => {
      if (!rawName) return '';
      const norm = cleanNormalize(rawName);
      if (CANONICAL_DISPLAY_NAMES[norm]) return CANONICAL_DISPLAY_NAMES[norm];
      return rawName
        .replace(/^amazon\s+/i, '')
        .replace(TIER_SUFFIX_RE, '')
        .replace(/\bchannel\b/gi, '')
        .replace(/\bapp ?store\b/gi, '')
        .trim();
    };

    // Global, utökad whitelist för 100% täckning över alla 21 regioner
    const ALLOWED_SERVICES = [
      // Sverige / Norden
      "Netflix", "Max", "Disney Plus", "Disney+", "Viaplay", "Amazon Prime Video", "Prime Video",
      "Apple TV Plus", "Apple TV+", "SVT Play", "TV4 Play", "SF Anytime", "SkyShowtime", "Discovery Plus", "Discovery+",
      "HBO Max", "Pluto TV", "NRK TV", "TV 2 Play", "Yle Areena", "Ruutu", "TriArt Play", "TriArt", "Draken Film", "Cineasterna", "Blockbuster", "Rakuten TV", "Chili", "Telia Play", "Telia", "Tele2 Play", "Comhem Play",
      // USA / Kanada / UK / AU / NZ / EU / ASIA / LATAM
      "Hulu", "Peacock", "Peacock Premium", "Paramount Plus", "Paramount+", "Crunchyroll", "Tubi TV", "Tubi",
      "Freevee", "AMC Plus", "AMC+", "Shudder", "Criterion Channel", "Starz", "MGM Plus", "MGM+", "Hoopla", "Kanopy",
      "Vudu", "Fandango at Home", "Crave", "CBC Gem", "The Roku Channel", "MUBI",
      "BBC iPlayer", "ITVX", "Channel 4", "My5", "Now TV", "Now", "BritBox", "BFI Player", "BFI Player Amazon Channel",
      "Stan", "BINGE", "SBS On Demand", "ABC iview", "7plus", "9Now", "10 play", "Neon", "ThreeNow",
      "RTL+", "Movistar+", "Canal+", "M6+", "FlixOlé", "TIMVISION", "RaiPlay", "U-Next", "Wavve", "Watcha", "Joyn",
      // Austria / Switzerland / Belgium / Portugal / Argentina / Turkey / Philippines
      "Magenta TV", "Sky Go", "Sky", "blue TV", "Play Suisse",
      "Be TV Go", "VRT MAX", "RTBF Auvio", "Streamz", "GoPlay", "RTL Play", "Sooner", "LaCinetek",
      "RTPplay", "Filmin", "Filmin Plus",
      "MovistarTV", "Claro video", "VIX", "DIRECTV GO",
      "puhutv", "TV+", "Exxen", "Gain", "tabii",
      "Viu", "iWant", "iWantTFC", "Vivamax",
      // India
      "JioHotstar", "Hotstar", "ZEE5", "SonyLIV", "Sony Liv", "Sun NXT", "aha", "Hoichoi", "MX Player", "Lionsgate Play", "Eros Now", "ShemarooMe", "JioCinema",
      // Germany / France / Netherlands / Poland / Denmark / Spain / Italy / Ireland / UK / Canada
      "ARD Mediathek", "ZDF", "WOW", "Arte", "france.tv", "OCS", "Videoland", "NPO Start", "NPO Plus",
      "Player", "Polsat Box Go", "TVP VOD", "CDA Premium", "DR TV", "Atresplayer", "RTVE Play", "Mediaset Infinity",
      "RTÉ Player", "STV Player", "UKTV Play", "Club illico",
      // Japan / Korea / Brazil / US
      "ABEMA", "Lemino", "FOD", "TELASA", "TVING", "Coupang Play", "Globoplay",
      "Plex", "Philo", "Sling TV", "fuboTV", "Hallmark Movies Now", "BET+"
    ];

    const NORMALIZED_WHITELIST = ALLOWED_SERVICES.map(s => cleanNormalize(s));

    // Fix: Paths kept relative as originally requested
    const LOCAL_ICON_OVERRIDES = {
      // Existing
      'netflix': '/icons/netflix.png',
      'hbomax': '/icons/hbomax.png',
      'max': '/icons/hbomax.png',
      'disney': '/icons/disneyplus.png',
      'disneyplus': '/icons/disneyplus.png',
      'primevideo': '/icons/primevideo.png',
      'amazonprimevideo': '/icons/primevideo.png',
      'appletv': '/icons/appletv.png',
      'appletvplus': '/icons/appletv.png',
      'viaplay': '/icons/viaplay.png',
      'svtplay': '/icons/svtplay.png',
      'tv4play': '/icons/tv4play.png',
      'skyshowtime': '/icons/skyshowtime.png',
      'discoveryplus': '/icons/discoveryplus.png',
      // 32 Local Icons
      'hulu': '/icons/hulu.png',
      'peacock': '/icons/peacock.png',
      'paramountplus': '/icons/paramountplus.png',
      'tubi': '/icons/tubi.png',
      'plutotv': '/icons/plutotv.png',
      'mubi': '/icons/mubi.png',
      'crunchyroll': '/icons/crunchyroll.png',
      'crave': '/icons/crave.png',
      'bbciplayer': '/icons/bbciplayer.png',
      'itvx': '/icons/itvx.png',
      'channel4': '/icons/channel4.png',
      'nowtv': '/icons/nowtv.png',
      'now': '/icons/nowtv.png',
      'nrktv': '/icons/nrktv.png',
      'tv2play': '/icons/tv2play.png',
      'yleareena': '/icons/yleareena.png',
      'binge': '/icons/binge.png',
      'stan': '/icons/stan.png',
      'abciview': '/icons/abciview.png',
      'rtlplus': '/icons/rtlplus.png',
      'movistarplus': '/icons/movistarplus.png',
      'unext': '/icons/unext.png',
      'wavve': '/icons/wavve.png',
      'watcha': '/icons/watcha.png',
      'neon': '/icons/neon.png',
      'joyn': '/icons/joyn.png',
      'canalplus': '/icons/canalplus.png',
      'm6plus': '/icons/m6plus.png',
      'flixole': '/icons/flixole.png',
      'timvision': '/icons/timvision.png',
      'raiplay': '/icons/raiplay.png',
      'cbcgem': '/icons/cbcgem.png',
      'bfiplayer': '/icons/bfiplayer.png',
      'tele2play': '/icons/tele2play.png'
    };

    const KNOWN_DOMAINS = {
      'netflix': 'netflix.com', 'hbomax': 'max.com', 'max': 'max.com', 'disneyplus': 'disneyplus.com', 'primevideo': 'primevideo.com', 'amazonprimevideo': 'primevideo.com', 'appletv': 'tv.apple.com', 'appletvplus': 'tv.apple.com',
      'viaplay': 'viaplay.se', 'svtplay': 'svtplay.se', 'tv4play': 'tv4play.se', 'skyshowtime': 'skyshowtime.com', 'discoveryplus': 'discoveryplus.com', 'sfanytime': 'sfanytime.com', 'blockbuster': 'blockbuster.dk', 'rakutentv': 'rakuten.tv',
      'triartplay': 'triartplay.se', 'drakenfilm': 'drakenfilm.se', 'cineasterna': 'cineasterna.com', 'chili': 'chili.com', 'teliaplay': 'teliaplay.se', 'tele2play': 'tele2play.se',
      'hulu': 'hulu.com', 'peacock': 'peacocktv.com', 'paramountplus': 'paramountplus.com', 'crunchyroll': 'crunchyroll.com', 'tubi': 'tubitv.com', 'plutotv': 'pluto.tv', 'mubi': 'mubi.com', 'crave': 'crave.ca', 'cbcgem': 'gem.cbc.ca',
      'freevee': 'amazon.com/freevee', 'amcplus': 'amcplus.com', 'shudder': 'shudder.com', 'criterionchannel': 'criterionchannel.com', 'starz': 'starz.com', 'mgmplus': 'mgmplus.com', 'hoopla': 'hoopladigital.com', 'kanopy': 'kanopy.com', 'vudu': 'vudu.com', 'fandangoathome': 'athome.fandango.com', 'therokuchannel': 'therokuchannel.roku.com',
      'bbciplayer': 'bbc.co.uk', 'itvx': 'itv.com', 'channel4': 'channel4.com', 'nowtv': 'nowtv.com', 'now': 'nowtv.com', 'my5': 'channel5.com', 'britbox': 'britbox.com', 'bfiplayer': 'player.bfi.org.uk',
      'stan': 'stan.com.au', 'binge': 'binge.com.au', 'abciview': 'iview.abc.net.au', 'sbsondemand': 'sbs.com.au/ondemand', '7plus': '7plus.com.au', '9now': '9now.com.au', '10play': '10play.com.au', 'neon': 'neontv.co.nz', 'threenow': 'threenow.co.nz',
      'nrktv': 'tv.nrk.no', 'tv2play': 'tv2.no', 'yleareena': 'areena.yle.fi',
      'rtlplus': 'plus.rtl.de', 'movistarplus': 'movistarplus.es', 'unext': 'video.unext.jp', 'wavve': 'wavve.com', 'watcha': 'watcha.com', 'joyn': 'joyn.de', 'canalplus': 'canalplus.com', 'm6plus': '6play.fr', 'flixole': 'flixole.com', 'timvision': 'timvision.it', 'raiplay': 'raiplay.it'
    };

    function getRegionServiceUrl(providerName, region = 'SE', movieTitle = '') {
      const norm = cleanNormalize(providerName);
      const r = (region || 'SE').toLowerCase();

      if (norm === 'teliaplay') {
        if (r === 'fi') return `https://www.teliaplay.fi`;
        if (r === 'no') return `https://www.teliaplay.no`;
        if (r === 'lt') return `https://www.teliaplay.lt`;
        if (r === 'ee') return `https://www.teliaplay.ee`;
        return `https://www.teliaplay.se`;
      }
      if (norm === 'tele2play') {
        return `https://www.tele2play.se`;
      }
      if (norm === 'svtplay') {
        return `https://www.svtplay.se`;
      }
      if (norm === 'triartplay') {
        return `https://www.triartplay.se/home?locale=${r === 'se' ? 'sv' : 'en'}`;
      }
      if (norm === 'drakenfilm') {
        return `https://www.drakenfilm.se`;
      }
      if (norm === 'cineasterna') {
        return `https://www.cineasterna.com`;
      }
      if (norm === 'appletv') {
        return `https://tv.apple.com/${r}`;
      }
      if (norm === 'blockbuster') {
        if (r === 'sv' || r === 'se') return `https://blockbuster.dk/sv`;
        if (r === 'no') return `https://blockbuster.no`;
        if (r === 'fi') return `https://blockbuster.fi`;
        return `https://blockbuster.dk`;
      }
      if (norm === 'viaplay') {
        if (['se', 'no', 'dk', 'fi', 'is', 'pl'].includes(r)) return `https://viaplay.${r}`;
        if (r === 'gb' || r === 'uk') return `https://viaplay.com/gb-en`;
        if (r === 'nl') return `https://viaplay.com/nl-nl`;
        return `https://viaplay.se`;
      }
      if (norm === 'sfanytime') {
        const langMap = { se: 'sv', no: 'no', dk: 'da', fi: 'fi' };
        return `https://www.sfanytime.com/${langMap[r] || 'sv'}`;
      }
      if (norm === 'tv2play') {
        if (r === 'dk') return `https://tv2play.dk`;
        return `https://tv2.no`;
      }
      if (norm === 'skyshowtime') {
        return `https://www.skyshowtime.com/${r}`;
      }
      if (norm === 'disneyplus') {
        return `https://www.disneyplus.com/${r}`;
      }
      if (norm === 'plutotv') {
        return `https://pluto.tv/${r}`;
      }
      if (norm === 'rakutentv') {
        return `https://www.rakuten.tv/${r}`;
      }
      if (norm === 'chili') {
        if (['uk', 'gb', 'it', 'de', 'pl'].includes(r)) return `https://${r}.chili.com`;
        return `https://ww.chili.com`;
      }
      if (norm === 'primevideo') {
        if (r === 'gb' || r === 'uk') return `https://www.amazon.co.uk/primevideo`;
        if (r === 'de') return `https://www.amazon.de/primevideo`;
        if (r === 'jp') return `https://www.amazon.co.jp/primevideo`;
        if (r === 'fr') return `https://www.amazon.fr/primevideo`;
        if (r === 'it') return `https://www.amazon.it/primevideo`;
        if (r === 'es') return `https://www.amazon.es/primevideo`;
        return `https://www.primevideo.com`;
      }
      if (norm === 'paramountplus') {
        if (['gb', 'uk', 'ca', 'au'].includes(r)) return `https://www.paramountplus.com/${r}/`;
        return `https://www.paramountplus.com`;
      }
      if (norm === 'bbciplayer') {
        return `https://www.bbc.co.uk/iplayer`;
      }
      if (norm === 'britbox') {
        if (r === 'gb' || r === 'uk') return `https://www.britbox.co.uk`;
        return `https://www.britbox.com`;
      }

      let domain = domainFor(providerName);
      if (!domain) {
        const regionTldMap = {
          se: '.se', no: '.no', dk: '.dk', fi: '.fi', de: '.de', fr: '.fr', it: '.it', es: '.es',
          gb: '.co.uk', uk: '.co.uk', jp: '.co.jp', ca: '.ca', au: '.com.au', nz: '.co.nz',
          nl: '.nl', pl: '.pl', at: '.at', ch: '.ch', be: '.be', pt: '.pt', ar: '.com.ar', tr: '.com.tr', ph: '.ph'
        };
        const tld = regionTldMap[r] || '.com';
        domain = norm + tld;
      }
      if (domain.startsWith('http://') || domain.startsWith('https://')) return domain;
      if (domain.includes('.') && (domain.startsWith('tv.') || domain.startsWith('areena.') || domain.startsWith('plus.') || domain.startsWith('video.') || domain.startsWith('gem.') || domain.startsWith('play.') || domain.startsWith('www.') || domain.startsWith('player.') || domain.startsWith('iview.'))) {
        return `https://${domain}`;
      }
      return `https://www.${domain}`;
    }

    const localIconFor = (name) => {
      const norm = cleanNormalize(name);
      return LOCAL_ICON_OVERRIDES[norm] || null;
    };

    // A service's icon: our own file where we have one (they're tuned by hand), otherwise
    // TMDB's logo for it. TMDB keeps a 332px original for every service in every country;
    // w154 is plenty for the ~44px the site shows (3x on retina) at a fraction of the bytes.
    // With neither, a quiet letter tile instead of a guessed logo.
    const tmdbProviderLogo = (logoPath) => {
      if (!logoPath) return null;
      if (logoPath.startsWith('http')) return logoPath;
      return `https://image.tmdb.org/t/p/w154${logoPath.startsWith('/') ? '' : '/'}${logoPath}`;
    };
    const letterTile = (name) => {
      const ch = escapeHTML(String(name || '?').trim().charAt(0).toUpperCase() || '?');
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#151517"/><text x="32" y="41" text-anchor="middle" font-family="DM Sans,Arial,sans-serif" font-size="28" font-weight="600" fill="#a5a097">${ch}</text></svg>`;
      return `data:image/svg+xml,${encodeURIComponent(svg)}`;
    };
    const providerIconFor = (name, logoPath) => localIconFor(name) || tmdbProviderLogo(logoPath) || letterTile(name);

    const domainFor = (name) => {
      const norm = cleanNormalize(name);
      return KNOWN_DOMAINS[norm] || null;
    };


    const REGION_ONLY_SERVICES = {
      'bfiplayer': ['GB'],
      'bbciplayer': ['GB'],
      'itvx': ['GB'],
      'channel4': ['GB'],
      'svtplay': ['SE'],
      'tv4play': ['SE'],
      'tele2play': ['SE'],
      'nrktv': ['NO'],
      'tv2play': ['NO', 'DK'],
      'yleareena': ['FI'],
      'crave': ['CA'],
      'stan': ['AU'],
      'binge': ['AU'],
      'abciview': ['AU'],
      'neon': ['NZ'],
      'hulu': ['US'],
      'playsuisse': ['CH'],
      'vrtmax': ['BE'],
      'rtbfauvio': ['BE'],
      'rtpplay': ['PT'],
      'puhutv': ['TR'],
      'iwant': ['PH'],
      'iwanttfc': ['PH']
    };

    // `region` is the region the provider entry belongs to. It defaults to the region being
    // viewed, but a scan stores every region's providers at once and must pass each one:
    // otherwise a scan made in Sweden strips BBC iPlayer out of the UK data (and so on), and
    // those films look unavailable after switching region.
    function getCanonicalProvider(p, isRentBuy = false, region = currentRegion) {
      if (!p || !p.provider_name) return null;
      const norm = cleanNormalize(p.provider_name);
      if (norm.includes('googleplay') || norm === 'googleplaymovies' || norm === 'youtube' || norm === 'microsoftstore') return null;
      if (!NORMALIZED_WHITELIST.includes(norm)) return null;

      if (Object.prototype.hasOwnProperty.call(REGION_ONLY_SERVICES, norm) && Array.isArray(REGION_ONLY_SERVICES[norm]) && !REGION_ONLY_SERVICES[norm].includes(region)) {
        return null;
      }

      const match = currentProviders.find(cp => cleanNormalize(cp.name) === norm);
      // Apple's store (rent/buy) shares a name key with Apple TV+ (the subscription): call it Apple TV.
      const storeName = (isRentBuy && norm === 'appletv') ? 'Apple TV' : null;
      if (match) {
        return { provider_name: storeName || match.name, provider_id: match.id, logoPath: match.logoPath, logo_path: p.logo_path };
      }
      const rawClean = p.provider_name.replace(/^Amazon\s+/i, '').replace(TIER_SUFFIX_RE, '').trim();
      const cleanName = storeName || getCanonicalDisplayName(rawClean);
      const logoPath = providerIconFor(cleanName, p.logo_path || p.logoPath);

      return { provider_name: cleanName, provider_id: p.provider_id, logoPath, logo_path: p.logo_path };
    }

    // What a saved scan keeps per provider. The icon URL (`logoPath`) is left out: it is
    // worked out again from the name and `logo_path` wherever providers are drawn.
    function slimProviderForStorage(p) {
      const slim = { provider_name: p.provider_name, provider_id: p.provider_id };
      if (p.logo_path) slim.logo_path = p.logo_path;
      return slim;
    }

    // Trims a film's saved providers to the regions the app can show and to slim entries.
    // Scans saved by older versions kept every TMDB region (about 60) with full icon URLs,
    // which made a 500-film scan about 13 MB.
    function slimAllProvidersForStorage(allProviders) {
      if (!allProviders || typeof allProviders !== 'object') return allProviders;
      const out = {};
      for (const region of Object.keys(allProviders)) {
        if (!REGION_META[region] || !allProviders[region]) continue;
        const src = allProviders[region];
        const dst = {};
        if (src.link) dst.link = src.link;
        for (const kind of ['flatrate', 'rent', 'buy']) {
          if (Array.isArray(src[kind])) dst[kind] = src[kind].filter(p => p && p.provider_name).map(slimProviderForStorage);
        }
        out[region] = dst;
      }
      return out;
    }

    function getProviderPriority(p) {
      if (!p) return 9999;
      const pId = p.provider_id || p.id;
      const norm = cleanNormalize(p.provider_name || p.name || '');

      if (Array.isArray(currentProviders) && currentProviders.length > 0) {
        const idx = currentProviders.findIndex(cp => (pId && cp.id === pId) || (norm && cleanNormalize(cp.name) === norm));
        if (idx !== -1) return idx;
      }

      if (typeof p.display_priority === 'number') {
        return 1000 + p.display_priority;
      }
      return 9999;
    }

    function filterAndDeduplicateProviders(list, isRentBuy = false) {
      if (!Array.isArray(list)) return [];
      const map = new Map();
      for (const item of list) {
        const canon = getCanonicalProvider(item, isRentBuy);
        if (canon) {
          const normKey = cleanNormalize(canon.provider_name);
          if (!map.has(normKey)) {
            map.set(normKey, canon);
          }
        }
      }
      return [...map.values()].sort((a, b) => getProviderPriority(a) - getProviderPriority(b));
    }

    // TMDB (JustWatch) files free services, like SVT Play, Pluto TV or Tubi, under "free" and
    // "ads" rather than "flatrate". For us they're streaming too, so fold them into flatrate,
    // in place, wherever watch/providers results come in. Safe to call twice.
    function foldFreeIntoStreaming(results) {
      if (!results || typeof results !== 'object') return results;
      for (const region of Object.keys(results)) {
        const r = results[region];
        if (!r || (!r.free && !r.ads)) continue;
        const seen = new Set((r.flatrate || []).map(p => p.provider_id));
        const extra = [...(r.free || []), ...(r.ads || [])].filter(p => p && !seen.has(p.provider_id) && seen.add(p.provider_id));
        if (extra.length) r.flatrate = [...(r.flatrate || []), ...extra];
        delete r.free;
        delete r.ads;
      }
      return results;
    }

    // Services that cost nothing, so the card says "Free to watch" rather than "Included with
    // your subscription".
    const FREE_SERVICES = new Set(['svtplay', 'plutotv', 'tubi', 'tubitv', 'plex', 'freevee', 'amazonfreevee', 'joyn', 'ardmediathek', 'zdf', 'bbciplayer', 'itvx', 'channel4', 'my5', 'arte', 'drtv', 'nrktv', 'yleareena', 'therokuchannel', 'cbcgem', 'sbsondemand', 'abciview', '7plus', '9now', '10play', 'threenow', 'npostart', 'francetv', 'rtveplay', 'raiplay', 'rtplayer', 'stvplayer', 'uktvplay', 'mxplayer']);
    function isFreeService(name) {
      return FREE_SERVICES.has(cleanNormalize(name || ''));
    }

    async function fetchProvidersForRegion(region) {
      const cacheKey = TMDB_PROVIDER_CACHE_KEY(region);
      try {
        const cached = JSON.parse(localStorage.getItem(cacheKey) || 'null');
        if (cached && cached.fetchedAt && (Date.now() - cached.fetchedAt) < TMDB_PROVIDER_CACHE_TTL_MS && Array.isArray(cached.providers) && cached.providers.length > 0) {
          return cached.providers;
        }
      } catch (e) { console.warn('[TMDB Provider Cache Read]', e); }
      const url = `https://api.themoviedb.org/3/watch/providers/movie?api_key=${TMDB_API_KEY}&watch_region=${region}`;
      const res = await tmdbFetch(url);
      const data = await res.json().catch(() => ({}));
      const rawList = data.results || [];

      if (region === 'SE') {
        const hasSVT = rawList.some(p => cleanNormalize(p.provider_name) === 'svtplay');
        if (!hasSVT) {
          rawList.push({ provider_id: 385, provider_name: 'SVT Play', display_priority: 11 });
        }
        const hasTele2 = rawList.some(p => cleanNormalize(p.provider_name) === 'tele2play');
        if (!hasTele2) {
          rawList.push({ provider_id: 497, provider_name: 'Tele2 Play', display_priority: 20 });
        }
      }

      const JUNK_SUFFIX_RE = /\b(channel|app ?store|amazon channel|store)\b/i;

      const normalizeProviderName = (n) => {
        let name = (n || '');
        if (name.toLowerCase() === "amazon prime video with ads") return null;
        return name.replace(/^amazon\s+/i, '')
          .replace(/\bchannel\b/gi, '')
          .replace(/\bapp ?store\b/gi, '')
          .trim();
      };

      const KNOWN_PRIORITY = {
        'netflix': 0, 'disneyplus': 1, 'primevideo': 2, 'amazonprimevideo': 2, 'max': 3, 'appletv': 4,
        'appletvplus': 4, 'hbomax': 3, 'viaplay': 10, 'svtplay': 11,
        'tv4play': 12, 'skyshowtime': 13, 'discoveryplus': 14, 'sfanytime': 15, 'tele2play': 16
      };

      const knownPriorityFor = (name) => {
        const norm = cleanNormalize(name);
        return Object.prototype.hasOwnProperty.call(KNOWN_PRIORITY, norm) ? KNOWN_PRIORITY[norm] : null;
      };

      const byNormalizedName = new Map();
      rawList.forEach(p => {
        if (!p.provider_id || !p.provider_name) return;

        const normName = cleanNormalize(p.provider_name);

        // Whitelist check
        if (!NORMALIZED_WHITELIST.includes(normName)) return;
        // Amazon's rent-and-buy store, not the Prime Video subscription.
        if (/^amazon video$/i.test(p.provider_name.trim())) return;
        if (JUNK_SUFFIX_RE.test(p.provider_name)) return;

        const key = normalizeProviderName(p.provider_name);
        if (!key) return;

        const tmdbPriority = typeof p.display_priority === 'number' ? p.display_priority : 9999;
        const known = knownPriorityFor(p.provider_name);
        const effectivePriority = known !== null ? known : (100 + tmdbPriority);

        const normKey = cleanNormalize(key);
        const existing = byNormalizedName.get(normKey);
        if (!existing || effectivePriority < existing.__priority) {
          byNormalizedName.set(normKey, { ...p, __key: key, __priority: effectivePriority });
        }
      });

      const providers = [...byNormalizedName.values()]
        .map(p => {
          const rawClean = p.__key.replace(/^Amazon\s+/i, '');
          const cleanName = getCanonicalDisplayName(rawClean);
          const local = localIconFor(cleanName);
          const tmdbLogoPath = tmdbProviderLogo(p.logo_path);
          // A service needs a proper logo to be offered in the picker: ours or TMDB's.
          if (!local && !tmdbLogoPath) return null;

          return {
            id: p.provider_id,
            name: cleanName,
            logoPath: local || tmdbLogoPath,
            localPath: local,
            tmdbLogoPath: tmdbLogoPath,
            priority: p.__priority
          };
        })
        .filter(Boolean)
        .sort((a, b) => a.priority - b.priority || a.name.localeCompare(b.name));

      if (providers.length > 0) {
        try {
          localStorage.setItem(cacheKey, JSON.stringify({ fetchedAt: Date.now(), providers }));
        } catch (e) { console.warn('[TMDB Provider Cache Write]', e); }
      }
      return providers;
    }

    const KNOWN_DEEPLINKS = {
      'netflix': { searchUrl: (t) => `https://www.netflix.com/search?q=${encodeTitle(t)}`, appUrl: (t) => `nflx://www.netflix.com/search?q=${encodeTitle(t)}` },
      'amazon prime video': { searchUrl: (t) => `https://www.primevideo.com/search/ref=atv_sr_sug_1?phrase=${encodeTitle(t)}` },
      'prime video': { searchUrl: (t) => `https://www.primevideo.com/search/ref=atv_sr_sug_1?phrase=${encodeTitle(t)}` },
      'disney plus': { searchUrl: () => `https://www.disneyplus.com/`, appUrl: () => `disneyplus://` },
      'apple tv': { searchUrl: (t) => `https://tv.apple.com/search?q=${encodeTitle(t)}`, appUrl: (t) => `videos://search?term=${encodeTitle(t)}` },
      'apple tv plus': { searchUrl: (t) => `https://tv.apple.com/search?q=${encodeTitle(t)}`, appUrl: (t) => `videos://search?term=${encodeTitle(t)}` },
      'apple tv store': { searchUrl: (t) => `https://tv.apple.com/search?q=${encodeTitle(t)}`, appUrl: (t) => `videos://search?term=${encodeTitle(t)}` },
      'max': { searchUrl: (t) => `https://play.max.com/search?q=${encodeTitle(t)}`, appUrl: (t) => `max://search?q=${encodeTitle(t)}` }
    };
    function getDeeplinkFor(providerName) {
      const key = (providerName || '').toLowerCase().trim();
      return KNOWN_DEEPLINKS[key] || null;
    }

    // ── Direct links to a title on each service, from JustWatch (via /api/justwatch) ──
    // Asked once per title and country; until the answer arrives (or when JustWatch has nothing)
    // the Watch buttons fall back to the service's search or home page above.
    var justWatchLinks = new Map(); // `${type}_${id}_${country}` -> { status: 'loading' | 'done', offers: [] }
    // JustWatch names some stores differently: Prime Video's rentals are "Amazon Video", Apple's are
    // "Apple TV Store" (technical name "itunes"). Map both sides onto one key.
    const justWatchNameKey = (name) => {
      let k = cleanNormalize(name || '').replace(/plus$/, '');
      if (k === 'amazon' || k === 'amazonvideo' || k === 'amazonprimevideo' || k === 'primevideo') return 'primevideo';
      if (k === 'itunes' || k.startsWith('appletv')) return 'appletv';
      return k.replace(/^amazon/, '');
    };
    function getJustWatchLink(movieObj, country, providerName, rentOrBuy) {
      if (!movieObj || !movieObj.id || !country) return null;
      const type = movieObj.mediaType === 'tv' ? 'tv' : 'movie';
      const key = `${type}_${movieObj.id}_${country}`;
      const entry = justWatchLinks.get(key);
      if (!entry) { requestJustWatchLinks(movieObj, country); return null; }
      if (entry.status !== 'done') return null;
      const want = justWatchNameKey(providerName);
      const offers = entry.offers.filter(o => justWatchNameKey(o.name) === want || justWatchNameKey(o.key) === want);
      if (!offers.length) return null;
      const preferred = rentOrBuy
        ? offers.find(o => o.type === 'RENT' || o.type === 'BUY')
        : offers.find(o => o.type === 'FLATRATE' || o.type === 'FREE' || o.type === 'ADS');
      return (preferred || offers[0]).url;
    }
    // Lowest rent and buy price JustWatch lists for a service ({ rent, buy }, each { price,
    // currency } or null). Only reads what getJustWatchLink() already fetched.
    function getJustWatchPrices(movieObj, country, providerName) {
      const none = { rent: null, buy: null };
      if (!movieObj || !movieObj.id || !country) return none;
      const entry = justWatchLinks.get(`${movieObj.mediaType === 'tv' ? 'tv' : 'movie'}_${movieObj.id}_${country}`);
      if (!entry || entry.status !== 'done') return none;
      const want = justWatchNameKey(providerName);
      const pick = (type) => {
        const o = entry.offers.find(x => x.type === type && typeof x.price === 'number' && x.currency && (justWatchNameKey(x.name) === want || justWatchNameKey(x.key) === want));
        return o ? { price: o.price, currency: o.currency } : null;
      };
      return { rent: pick('RENT'), buy: pick('BUY') };
    }

    // When a title leaves a service here within 30 days: { until: '2027-01-14', days: 14 }, else null.
    // JustWatch doesn't know every service's dates (Netflix's are mostly missing), so null means
    // "no known date", never "it's staying". Only reads what getJustWatchLink() already fetched.
    function getLeavingDate(movieObj, country, providerName) {
      if (!movieObj || !movieObj.id || !country) return null;
      const entry = justWatchLinks.get(`${movieObj.mediaType === 'tv' ? 'tv' : 'movie'}_${movieObj.id}_${country}`);
      if (!entry || entry.status !== 'done') return null;
      const want = justWatchNameKey(providerName);
      const own = entry.offers.filter(o => /^(FLATRATE|FREE|ADS)$/.test(o.type) && (justWatchNameKey(o.name) === want || justWatchNameKey(o.key) === want));
      if (!own.length || own.some(o => !/^\d{4}-\d{2}-\d{2}$/.test(o.until || ''))) return null;
      const until = own.map(o => o.until).sort().pop();
      const days = daysUntil(until);
      return days >= 0 && days <= 30 ? { until, days } : null;
    }

    // Whole days from today (the visitor's own date) to a day like '2027-01-14'; 0 is today.
    function daysUntil(day) {
      const now = new Date();
      return Math.round((Date.parse(day) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
    }

    function leavingText(l) {
      if (l.days === 0) return 'Leaves today';
      if (l.days === 1) return 'Leaves tomorrow';
      return `Leaves ${new Date(l.until).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' })}`;
    }

    // On a service tile: short enough for one line, so the box keeps its height beside the cast.
    function leavingTileHTML(l) {
      if (l.days === 0) return 'Last day';
      return `${l.days}<span class="wp-left-long"> ${l.days === 1 ? 'day' : 'days'}</span><span class="wp-left-short">d</span> left`;
    }

    // "39 kr", "$3.99", "€3.99", written the way the country writes its own currency.
    function formatPrice(p, country) {
      if (!p) return '';
      try {
        return new Intl.NumberFormat(`en-${country}`, { style: 'currency', currency: p.currency, currencyDisplay: 'narrowSymbol', minimumFractionDigits: p.price % 1 ? 2 : 0, maximumFractionDigits: 2 }).format(p.price);
      } catch (e) {
        logIgnored('formatPrice', e);
        return `${p.price} ${p.currency}`;
      }
    }

    function requestJustWatchLinks(movieObj, country) {
      const type = movieObj.mediaType === 'tv' ? 'tv' : 'movie';
      const key = `${type}_${movieObj.id}_${country}`;
      const title = (movieObj.title || movieObj.name || '').trim();
      if (!title || !REGION_META[country]) { justWatchLinks.set(key, { status: 'done', offers: [] }); return; }
      justWatchLinks.set(key, { status: 'loading', offers: [] });
      const original = (movieObj.originalTitle || movieObj.original_title || movieObj.original_name || '').trim();
      const url = `/api/justwatch?tmdb=${encodeURIComponent(movieObj.id)}&type=${type}&country=${country}&title=${encodeURIComponent(title)}${original && original !== title ? `&alt=${encodeURIComponent(original)}` : ''}`;
      fetch(url)
        .then(r => (r.ok ? r.json() : { offers: [] }))
        .then(d => {
          justWatchLinks.set(key, { status: 'done', offers: Array.isArray(d.offers) ? d.offers : [] });
          if (d.offers && d.offers.length) refreshWatchLinksFor(movieObj);
        })
        .catch(e => { logIgnored('justwatch links', e); justWatchLinks.set(key, { status: 'done', offers: [] }); });
    }
    // Redraw whatever is showing this title's Watch buttons, now that direct links are known.
    function refreshWatchLinksFor(movieObj) {
      const view = document.getElementById('moviePageView');
      if (view && !view.classList.contains('hidden') && window.currentMoviePageObj && window.currentMoviePageObj.id === movieObj.id) {
        refreshMovieVpnView();
      }
      if (typeof currentTonightPick !== 'undefined' && currentTonightPick && currentTonightPick.id === movieObj.id) {
        const pool = (currentGroupedResults && currentGroupedResults.stream) || [];
        fillTonightPick(currentTonightPick, pool.length);
      }
    }
    let scannedMovies = [];
    let isExample = false; // the films are the example watchlist (19-example.js), not the visitor's
    let selectedServiceIds = new Set();
    try {
      // Guarded: this runs while the page boots, and a corrupt saved value would otherwise stop every script after it.
      const savedServiceIds = JSON.parse(localStorage.getItem('ps_services') || '[]');
      if (Array.isArray(savedServiceIds)) selectedServiceIds = new Set(savedServiceIds.map(id => Number(id)).filter(id => !isNaN(id) && id > 0));
    } catch (e) { console.warn('[Selected Services Read]', e); }
    let cachedSelectedProviders = [];
    try { cachedSelectedProviders = JSON.parse(localStorage.getItem('ps_selected_providers') || '[]'); } catch (e) { console.warn('[Selected Providers Cache Read]', e); cachedSelectedProviders = []; }
    let currentProviders = [];
    let activeScanSessionId = 0;
    let isScanning = false; let cancelRequested = false;
    let activeTab = 'stream'; let currentPage = 1; let currentGroupedResults = { stream: [], other: [], rentbuy: [], unavailable: [] }; let isFriendMatchActive = false;
    let el = {};
    function toggleClearSyncBtn() { if (isScanning) { el.clearSyncBtn.classList.add('hidden'); return; } if (el.clearSyncBtn) el.clearSyncBtn.classList.toggle('hidden', !(el.usernameInput && el.usernameInput.value.trim().length > 0)); }
    el = {
      regionSelect: document.getElementById('regionSelect'),
      vpnToggleBtn: document.getElementById('vpnToggleBtn'),
      vpnToggleDot: document.getElementById('vpnToggleDot'),
      vpnToggleBtnInline: document.getElementById('vpnToggleBtnInline'),
      vpnToggleDotInline: document.getElementById('vpnToggleDotInline'),
      regionContainer: document.getElementById('regionContainer'),
      usernameInput: document.getElementById('usernameInput'),
      clearSyncBtn: document.getElementById('clearSyncBtn'),
      startButton: document.getElementById('startButton'),
      stopButton: document.getElementById('stopButton'),
      formError: document.getElementById('formError'),
      progressSection: document.getElementById('progressSection'),
      progressPercent: document.getElementById('progressPercent'),
      progressBar: document.getElementById('progressBar'),
      progressLabel: document.getElementById('progressLabel'),
      quickSearchInput: document.getElementById('quickSearchInput'),
      quickSearchBtn: document.getElementById('quickSearchBtn'),
      clearSearchBtn: document.getElementById('clearSearchBtn'),
      searchDropdown: document.getElementById('searchDropdown'),
      quickSearchResult: document.getElementById('quickSearchResult'),
      resultsSection: document.getElementById('resultsSection'),
      activeGridContainer: document.getElementById('activeGridContainer'),
      filterSearch: document.getElementById('resultsSearch'),
      clearResultsBtn: document.getElementById('clearResultsBtn'),
      filterSort: document.getElementById('resultsSort'),
      filterGenre: document.getElementById('resultsGenre'),
      filterDecade: document.getElementById('resultsDecade'),
      filterRuntime: document.getElementById('resultsRuntime'),
      tabBtns: document.querySelectorAll('.tab-btn'),
      paginationControls: document.getElementById('paginationControls'),
      friendInputWrapper: document.getElementById('friendInputWrapper'),
      friendInput: document.getElementById('friendInput'),
      removeFriendBtn: document.getElementById('removeFriendBtn')
    };

    const savedRegion = localStorage.getItem('ps_region');
    if (savedRegion && REGION_META[savedRegion]) { currentRegion = savedRegion; }

    function renderRegionDropdown() {
      const activeLabel = document.getElementById('regionActiveLabel');
      if (activeLabel && REGION_META[currentRegion]) {
        activeLabel.innerHTML = `${REGION_META[currentRegion].flag} <span class="hidden min-[400px]:inline">${escapeHTML(REGION_META[currentRegion].name)}</span>`;
      }
      const popover = document.getElementById('regionPopover');
      if (popover) {
        popover.innerHTML = Object.keys(REGION_META).map(code => `
          <button type="button" onclick="selectRegion('${code}', event)" class="custom-filter-item ${code === currentRegion ? 'selected' : ''}">
            <div class="flex items-center gap-2.5 truncate min-w-0">
              <span class="text-sm shrink-0">${REGION_META[code].flag}</span>
              <span class="truncate font-bold text-xs">${escapeHTML(REGION_META[code].name)}</span>
            </div>
            <div class="custom-filter-radio">
              ${code === currentRegion ? '<div class="custom-filter-radio-dot"></div>' : ''}
            </div>
          </button>
        `).join('');
      }
    }

    async function selectRegion(code, e) {
      if (e) e.stopPropagation();
      closeAllCustomFilterPopovers();
      if (currentRegion === code) return;
      currentRegion = code;
      localStorage.setItem('ps_region', currentRegion);
      renderRegionDropdown();
      currentProviders = [];
      await loadAndRenderProviders();

      // Fix: Refresh the service browser if it's currently open
      const browser = document.getElementById('serviceBrowser');
      if (browser && !browser.classList.contains('hidden')) {
        const name = document.getElementById('serviceBrowserRegion');
        if (name) name.textContent = regionInText(currentRegion);
        renderBrowserGrid();
        updateBrowserSaveBtn();
      }

      if (scannedMovies.length > 0) applyFiltersAndRender();
      if (el.quickSearchResult && !el.quickSearchResult.classList.contains('hidden') && el.quickSearchInput && el.quickSearchInput.value.trim()) {
        el.quickSearchBtn.click();
      }
    }

    function selectActorRole(newRole, e) {
      if (e) e.stopPropagation();
      closeAllCustomFilterPopovers();
      changeActorRole(newRole);
    }

    renderRegionDropdown();

    function setVpnMode(enabled) {
      vpnModeEnabled = enabled;
      localStorage.setItem('ps_vpn_mode', vpnModeEnabled);
      updateVpnToggleVisual();
      if (scannedMovies.length > 0) {
        populateFilterDropdowns();
        applyFiltersAndRender();
      }
      if (el.quickSearchResult && !el.quickSearchResult.classList.contains('hidden') && el.quickSearchInput && el.quickSearchInput.value.trim()) {
        el.quickSearchBtn.click();
      }
      refreshMovieVpnView();
    }
    function updateVpnToggleVisual() {
      const desktopBtn = document.getElementById('vpnToggleBtnDesktop');
      const desktopDot = document.getElementById('vpnToggleDotDesktop');
      const pairs = [
        [el.vpnToggleBtn, el.vpnToggleDot],
        [el.vpnToggleBtnInline, el.vpnToggleDotInline],
        [desktopBtn, desktopDot]
      ];
      pairs.forEach(([btn, dot]) => {
        if (!btn) return;
        if (vpnModeEnabled) {
          btn.classList.add('vpn-active'); btn.classList.remove('text-gray-500', 'text-gray-400');
          if (dot) { dot.classList.remove('bg-gray-600'); dot.classList.add('bg-blue-400'); dot.classList.remove('shadow-[0_0_6px_rgba(255,122,92,0.8)]'); }
        } else {
          btn.classList.remove('vpn-active');
          if (btn.id === 'vpnToggleBtn') btn.classList.add('text-gray-500'); else btn.classList.add('text-gray-400');
          if (dot) { dot.classList.add('bg-gray-600'); dot.classList.remove('bg-blue-400', 'shadow-[0_0_6px_rgba(255,122,92,0.8)]'); }
        }
      });
      // Also update any inline Watch Now VPN toggle buttons currently visible
      document.querySelectorAll('.watchnow-vpn-toggle').forEach(btn => {
        if (vpnModeEnabled) {
          btn.classList.add('vpn-active');
          btn.setAttribute('aria-pressed', 'true');
          btn.title = 'VPN unlocks are on — tap to turn off';
        } else {
          btn.classList.remove('vpn-active');
          btn.setAttribute('aria-pressed', 'false');
          btn.title = 'Also show titles you could unlock by switching your VPN';
        }
      });
    }
    updateVpnToggleVisual();
    if (el.vpnToggleBtn) el.vpnToggleBtn.addEventListener('click', () => setVpnMode(!vpnModeEnabled));
    if (el.vpnToggleBtnInline) el.vpnToggleBtnInline.addEventListener('click', () => { setVpnMode(!vpnModeEnabled); el.vpnToggleBtnInline.blur(); });
    const vpnDesktopBtn = document.getElementById('vpnToggleBtnDesktop');
    if (vpnDesktopBtn) vpnDesktopBtn.addEventListener('click', () => { setVpnMode(!vpnModeEnabled); vpnDesktopBtn.blur(); });
    function toggleWatchNowVpn() {
      setVpnMode(!vpnModeEnabled);
    }
    function refreshMovieVpnView() {
      try {
        const moviePageEl = document.getElementById('moviePageView');
        if (moviePageEl && !moviePageEl.classList.contains('hidden') && window.currentMoviePageObj) {
          const details = window.currentMoviePageDetails || (typeof movieDetailsCache !== 'undefined' && movieDetailsCache.get(`${window.currentMoviePageObj.mediaType === 'tv' ? 'tv' : 'movie'}_${window.currentMoviePageObj.id}`));
          const mobBox = document.getElementById('mobileWatchOptionsBox');
          const deskBox = document.getElementById('desktopWatchOptionsBox');
          if (mobBox || deskBox) {
            if (mobBox) mobBox.innerHTML = renderMovieWatchOptionsBox(window.currentMoviePageObj, details, false, false);
            if (deskBox) deskBox.innerHTML = renderMovieWatchOptionsBox(window.currentMoviePageObj, details, true, false);
            updateMoviePageVpnNote(window.currentMoviePageObj, details);
            return;
          }
          openMoviePage(window.currentMoviePageObj, false, true);
          return;
        }
      } catch (e) { logIgnored('refreshMovieVpnView', e); }
      try {
        const modalEl = document.getElementById('movieModal');
        if (modalEl && !modalEl.classList.contains('hidden') && typeof modalActiveMovieObj !== 'undefined' && modalActiveMovieObj) {
          const details = typeof movieDetailsCache !== 'undefined' && movieDetailsCache.get(`${modalActiveMovieObj.mediaType === 'tv' ? 'tv' : 'movie'}_${modalActiveMovieObj.id}`);
          const modalBox = document.getElementById('modalWatchOptionsBox');
          if (modalBox) {
            modalBox.innerHTML = renderMovieWatchOptionsBox(modalActiveMovieObj, details, false, true);
            updateMoviePageVpnNote(modalActiveMovieObj, details);
            const modalVpnBtn = modalEl.querySelector('.watchnow-vpn-toggle');
            if (modalVpnBtn) {
              if (vpnModeEnabled) modalVpnBtn.classList.add('vpn-active');
              else modalVpnBtn.classList.remove('vpn-active');
              modalVpnBtn.setAttribute('aria-pressed', vpnModeEnabled ? 'true' : 'false');
            }
            return;
          }
          openMovieModal(modalActiveMovieObj, false, false, true);
          return;
        }
      } catch (e) { logIgnored('refreshMovieVpnView', e); }
      try {
        if (el.quickSearchResult && !el.quickSearchResult.classList.contains('hidden') && window.currentActiveMovieObj) {
          openMovieModal(window.currentActiveMovieObj, true, false, true);
        }
      } catch (e) { logIgnored('refreshMovieVpnView', e); }
    }

