    // =========================================================================
    // RESULTS HEADLINE, TONIGHT'S PICK AND THE SLIM SCAN BAR
    // renderResultsHero() runs at the end of every applyFiltersAndRender().
    // =========================================================================
    // `var` and function declarations (not let/const) on purpose: applyFiltersAndRender() in
    // 10-home-results.js can run before this file's lines have executed during page load.
    var tonightPickKey = null;        // `${mediaType}_${id}` of the film the pick card shows
    var currentTonightPick = null;
    var tonightPickAt = 0;            // when the current pick was first drawn; 0 once you've asked for another
    var scanPanelExpanded = false;    // true after "Change" is pressed, until the next scan starts

    function movieKeyOf(m) { return `${m.mediaType || 'movie'}_${m.id}`; }
    function filmsCount(n) { return n === 1 ? '1 film' : `${n.toLocaleString()} films`; }
    function cleanProviderName(p) { return (p.provider_name || p.name || '').replace('with Ads', '').trim(); }

    function renderResultsHero() {
      const headline = document.getElementById('resultsHeadline');
      const subline = document.getElementById('resultsSublineText'); // after the watchlist slot (phones)
      if (!headline || !subline) return;
      if (!scannedMovies.length) {
        headline.textContent = '';
        subline.textContent = '';
        renderTonightPick();
        updateScanPanelMode();
        return;
      }

      // Counts come from the whole watchlist, not the filtered grid, so typing in the
      // title search doesn't turn the headline into "1 of your 617 films".
      const isSubscribed = buildSubscribedMatcher();
      const all = groupMoviesByAvailability(scannedMovies, isSubscribed);
      const total = scannedMovies.length;
      const streaming = all.stream.length;

      const perService = {};
      all.stream.forEach(m => {
        const names = (m.regionData?.flatrate || []).filter(isSubscribed).map(cleanProviderName);
        if (names.length === 0 && m.vpnInfo) names.push(`${m.vpnInfo.services[0]?.label || 'Other region'} via VPN`);
        new Set(names).forEach(n => { perService[n] = (perService[n] || 0) + 1; });
      });
      const breakdown = Object.keys(perService)
        .sort((a, b) => perService[b] - perService[a])
        .slice(0, 4)
        .map(n => `${n} ${perService[n]}`)
        .join(' · ');

      const whose = isFriendMatchActive ? `the ${filmsCount(total)} you both want to see` : `your ${filmsCount(total)}`;
      const noServices = selectedServiceIds.size === 0;
      const hereName = regionInText(currentRegion);
      if (noServices) {
        headline.innerHTML = streaming > 0
          ? `<em>${streaming.toLocaleString()}</em> of ${whose} ${streaming === 1 ? 'is' : 'are'} streaming in ${escapeHTML(hereName)} tonight.`
          : `None of ${whose} are streaming in ${escapeHTML(hereName)} tonight.`;
      } else if (streaming > 0) {
        headline.innerHTML = `<em>${streaming.toLocaleString()}</em> of ${whose} ${streaming === 1 ? 'is' : 'are'} yours to watch tonight.`;
      } else {
        headline.textContent = `None of ${whose} are on your services tonight.`;
      }
      if (isExample) {
        const these = `these ${filmsCount(total)}`;
        const onWhat = noServices ? `streaming in ${escapeHTML(hereName)}` : 'on your services';
        headline.innerHTML = `<span class="headline-greet">An example watchlist.</span>${streaming > 0
          ? `<em>${streaming}</em> of ${these} ${streaming === 1 ? 'is' : 'are'} ${onWhat}.`
          : `None of ${these} are ${onWhat}.`}`;
      }
      const greeting = greetReturningVisitor ? returnGreeting() : '';
      document.getElementById('resultsSubline')?.classList.toggle('is-greeted', !!greeting);
      if (greeting) {
        headline.insertAdjacentHTML('afterbegin', `<span class="headline-greet${greetAnimated ? '' : ' is-new'}">${escapeHTML(greeting)}</span>`);
        greetAnimated = true; // fade in once, not on every filter change
      }
      renderServiceChips(perService, streaming);

      const rentbuy = all.rentbuy.length;
      const other = all.other.length;
      const parts = [];
      if (streaming > 0) {
        // The per-service counts live on the service chips; here only when there are no chips.
        const chipsShown = currentProviders.filter(cp => selectedServiceIds.has(cp.id) && perService[cp.name] > 0).length >= 2;
        if (!chipsShown && Object.keys(perService).length > 1) parts.push(`${breakdown}.`);
        if (rentbuy > 0) parts.push(`${rentbuy.toLocaleString()} more can be rented or bought.`);
      } else {
        if (rentbuy > 0) parts.push(`${filmsCount(rentbuy)} can be rented or bought.`);
        if (other > 0) parts.push(`${filmsCount(other)} ${other === 1 ? 'is' : 'are'} on services you don't have.`);
      }
      if (noServices) {
        const rb = all.rentbuy.length;
        subline.innerHTML = `${rb > 0 ? `${escapeHTML(`${filmsCount(rb)} can be rented or bought.`)} ` : ''}You haven't picked your services, so this counts every service. <button type="button" class="link-btn" onclick="chooseServicesFromResults()">Choose your services</button>`;
      } else {
        subline.textContent = parts.join(' ');
      }
      renderScanAge();
      renderNewSince();
      renderLeavingSoon();

      renderTonightPick();
      updateScanPanelMode();
    }

    // Saved results are shown as they were when scanned. Once they're more than a day old,
    // say so, with a way to run the same scan again (catalogues change every week).
    function scanAgeText(ms) {
      const days = Math.floor(ms / 86400000);
      if (days < 1) return '';
      if (days === 1) return 'Checked yesterday.';
      if (days < 14) return `Checked ${days} days ago.`;
      if (days < 60) return `Checked ${Math.floor(days / 7)} weeks ago.`;
      return `Checked ${Math.floor(days / 30)} months ago.`;
    }

    function renderScanAge() {
      const box = document.getElementById('scanAge');
      if (!box) return;
      let text = '';
      try {
        const at = Number(localStorage.getItem('ps_scanned_at'));
        if (at > 0 && scannedMovies.length && !isScanning && !isExample && inviteUsername(localStorage.getItem('ps_username'))) text = scanAgeText(Date.now() - at);
      } catch (e) { logIgnored('renderScanAge', e); }
      const label = document.getElementById('scanAgeText');
      if (label) label.textContent = text ? `${text} Streaming catalogues change every week.` : '';
      box.classList.toggle('hidden', !text);
    }

    // "New since your last check": films that were in the previous scan but not on your services
    // then, and are now. Both scans are judged with the current region, services and VPN setting,
    // so only catalogue changes count (not a service you just added). Films new to the watchlist
    // itself aren't marked. The marks are saved with the scan and last until the next one.
    function markNewOnServices(previous, next) {
      next.forEach(m => { delete m.newOnServices; });
      try { localStorage.removeItem('ps_new_region'); } catch (e) { logIgnored('markNewOnServices', e); }
      if (!previous || !previous.length || !next.length) return 0;
      const key = (m) => `${m.mediaType || 'movie'}_${m.id}`;
      const isSubscribed = buildSubscribedMatcher();
      const before = new Set(previous.map(key));
      const streamingBefore = new Set(groupMoviesByAvailability(previous, isSubscribed).stream.map(key));
      const arrived = new Set(groupMoviesByAvailability(next, isSubscribed).stream.map(key)
        .filter(k => before.has(k) && !streamingBefore.has(k)));
      next.forEach(m => { if (arrived.has(key(m))) m.newOnServices = true; });
      if (arrived.size) {
        try { localStorage.setItem('ps_new_region', currentRegion); } catch (e) { logIgnored('markNewOnServices', e); }
      }
      return arrived.size;
    }

    // On a return visit, at most once a day: look up in the background where the films stream now,
    // without reading Letterboxd again, so the saved results don't go stale. Two groups:
    // - films not streaming for you, which may have arrived (the 300 most popular); arrivals get
    //   the usual "New" marks and line, and marks you haven't dismissed stay;
    // - films that are streaming for you, which may have left or moved (300 a day, the ones checked
    //   longest ago first, so a long list is covered over a few days); these just move, quietly.
    // About a megabyte at most; nothing runs on a Save-Data connection or while a scan runs.
    async function autoCheckAvailability() {
      try {
        if (isScanning || !scannedMovies.length || isExample) return;
        if (document.hidden) { // opened in a background tab: check once it's looked at
          document.addEventListener('visibilitychange', () => autoCheckAvailability(), { once: true });
          return;
        }
        if (navigator.connection && navigator.connection.saveData) return;
        const last = Math.max(Number(localStorage.getItem('ps_scanned_at')) || 0, Number(localStorage.getItem('ps_daily_check_at')) || 0);
        if (Date.now() - last < 20 * 3600 * 1000) return;
        localStorage.setItem('ps_daily_check_at', String(Date.now())); // before the lookups, so a reload doesn't start a second one
        localStorage.removeItem('ps_auto_checked_at'); // older name, from when only arrivals were checked
        const key = (m) => `${m.mediaType || 'movie'}_${m.id}`;
        const isSubscribed = buildSubscribedMatcher();
        const streamingKeys = () => new Set(groupMoviesByAvailability(scannedMovies, isSubscribed).stream.map(key));
        const before = streamingKeys();
        const byPopularity = (a, b) => (b.popularity || 0) - (a.popularity || 0);
        const mayArrive = scannedMovies.filter(m => !before.has(key(m))).sort(byPopularity).slice(0, 300);
        const mayLeave = scannedMovies.filter(m => before.has(key(m)))
          .sort((a, b) => (a.checkedAt || 0) - (b.checkedAt || 0) || byPopularity(a, b)).slice(0, 300);
        const candidates = [...mayLeave, ...mayArrive];
        const startedWith = scannedMovies;
        const fresh = new Map();
        let next = 0;
        const worker = async () => {
          while (next < candidates.length) {
            if (isScanning || scannedMovies !== startedWith) return;
            const m = candidates[next++];
            try {
              const res = await tmdbFetch(`https://api.themoviedb.org/3/${m.mediaType === 'tv' ? 'tv' : 'movie'}/${m.id}/watch/providers?api_key=${TMDB_API_KEY}`);
              if (!res.ok) continue;
              const data = await res.json();
              if (data && data.results) fresh.set(key(m), slimProviderResults(data.results));
            } catch (e) { logIgnored('autoCheckAvailability lookup', e); }
          }
        };
        await Promise.all(Array.from({ length: 4 }, worker));
        if (isScanning || scannedMovies !== startedWith || !fresh.size) return;

        const oldProviders = new Map(scannedMovies.map(m => [key(m), m.allProviders]));
        const servicesHere = (providers) => (((providers || {})[currentRegion] || {}).flatrate || []).map(p => p.provider_name).sort().join();
        scannedMovies.forEach(m => { const p = fresh.get(key(m)); if (p) m.allProviders = p; });
        // A handful of films leave at a time. If a big share seems to have gone at once, TMDB is
        // having a bad day (empty answers): keep what we had for those.
        const checked = mayLeave.filter(m => fresh.has(key(m)));
        let now = streamingKeys();
        let left = checked.filter(m => !now.has(key(m)));
        if (left.length > Math.max(5, checked.length * 0.4)) {
          left.forEach(m => { m.allProviders = oldProviders.get(key(m)); fresh.delete(key(m)); });
          left = [];
          now = streamingKeys();
        }
        checked.forEach(m => { if (fresh.has(key(m))) m.checkedAt = Date.now(); });
        left.forEach(m => { delete m.newOnServices; });
        const arrived = new Set([...now].filter(k => !before.has(k)));
        if (arrived.size) {
          // Marks left from another region don't belong next to these.
          const markedRegion = localStorage.getItem('ps_new_region');
          if (markedRegion && markedRegion !== currentRegion) scannedMovies.forEach(m => { delete m.newOnServices; });
          scannedMovies.forEach(m => { if (arrived.has(key(m))) m.newOnServices = true; });
          localStorage.setItem('ps_new_region', currentRegion);
        }
        saveScanToStorage(scannedMovies, isFriendMatchActive);
        const changed = scannedMovies.some(m => fresh.has(key(m)) && servicesHere(m.allProviders) !== servicesHere(oldProviders.get(key(m))));
        if (arrived.size || left.length || changed) applyFiltersAndRender();
      } catch (e) { logIgnored('autoCheckAvailability', e); }
    }

    function renderNewSince() {
      const box = document.getElementById('newSince');
      if (!box) return;
      let count = 0;
      try {
        if (localStorage.getItem('ps_new_region') === currentRegion && !isScanning) count = scannedMovies.filter(m => m.newOnServices).length;
      } catch (e) { logIgnored('renderNewSince', e); }
      if (!count && homeFilterNewOnly) homeFilterNewOnly = false;
      const text = document.getElementById('newSinceText');
      const btn = document.getElementById('newSinceBtn');
      if (text) {
        // Short, so it stays on one line on a phone, above the leaving-soon line.
        text.textContent = homeFilterNewOnly
          ? (count === 1 ? 'The film that just arrived.' : `The ${count} films that just arrived.`)
          : `${filmsCount(count)} just arrived.`;
      }
      if (btn) btn.textContent = homeFilterNewOnly ? 'Show all' : (count === 1 ? 'Show it' : 'Show them');
      box.classList.toggle('hidden', !count);
    }

    // Done with the new arrivals: the line and the "New" marks go (until the next scan finds more).
    // That's the ×, or "Show all" after "Show them".
    function dismissNewSince() {
      scannedMovies.forEach(m => { delete m.newOnServices; });
      try { localStorage.removeItem('ps_new_region'); } catch (e) { logIgnored('dismissNewSince', e); }
      homeFilterNewOnly = false;
      tonightPickKey = null;
      currentPage = 1;
      try { saveScanToStorage(scannedMovies, isFriendMatchActive); } catch (e) { logIgnored('dismissNewSince save', e); }
      applyFiltersAndRender();
    }

    function toggleNewOnly() {
      if (homeFilterNewOnly) { dismissNewSince(); return; }
      homeFilterNewOnly = !homeFilterNewOnly;
      homeFilterLeavingOnly = false;
      tonightPickKey = null;
      currentPage = 1;
      if (homeFilterNewOnly && activeTab !== 'stream') setHomeTab('stream');
      applyFiltersAndRender();
    }

    // ── Leaving soon ──
    // Films on the watchlist that you're about to lose, from the country's list at /api/leaving
    // (JustWatch, made at most twice a day and shared by everyone). The comparison with the
    // watchlist happens here in the browser.
    var leavingLists = leavingLists || {}; // region -> { status: 'loading' | 'done', byService: Map(service key -> Map(tmdb id -> last day)) }

    function loadLeavingList(region, attempt = 0) {
      if (!leavingLists) leavingLists = {}; // called before this line has run, during page load
      if (leavingLists[region] && !attempt) return;
      leavingLists[region] = { status: 'loading', byService: new Map() };
      fetch(`/api/leaving?country=${encodeURIComponent(region)}`)
        .then(r => (r.ok ? r.json() : null))
        .then(d => {
          // Someone else's visit is putting the list together right now.
          if (d && d.ready === false && attempt < 2) { setTimeout(() => loadLeavingList(region, attempt + 1), 20000); return; }
          const byService = new Map();
          for (const [service, days] of Object.entries((d && d.services) || {})) {
            const films = new Map();
            for (const [until, ids] of Object.entries(days)) ids.forEach(id => films.set(Number(id), until));
            byService.set(justWatchNameKey(service), films);
          }
          leavingLists[region] = { status: 'done', byService };
          if (region !== currentRegion || isScanning || !scannedMovies.length) return;
          const isSubscribed = buildSubscribedMatcher();
          if (!scannedMovies.some(m => leavingForYou(m, isSubscribed))) return;
          // The list came just after the first pick was drawn: choose again, now that it can count.
          if (tonightPickAt && Date.now() - tonightPickAt < 1000) tonightPickKey = null;
          applyFiltersAndRender();
        })
        .catch(e => { logIgnored('loadLeavingList', e); });
    }

    // { until, days, service } when you lose a film within 30 days: every one of your services
    // that has it here must have a last day, and the latest one counts (`service` is '' when it's
    // on several). Otherwise null, also for films you only get with a VPN.
    function leavingForYou(m, isSubscribed = buildSubscribedMatcher()) {
      const list = leavingLists && leavingLists[currentRegion];
      if (!list || !list.byService.size || !m || m.mediaType === 'tv') return null;
      const here = m.allProviders ? m.allProviders[currentRegion] : m.regionData;
      const names = [...new Set(((here && here.flatrate) || []).filter(p => p.provider_name !== 'Amazon Prime Video with Ads' && isSubscribed(p)).map(cleanProviderName))];
      if (!names.length) return null;
      let until = '';
      for (const name of names) {
        const films = list.byService.get(justWatchNameKey(name));
        const last = films && films.get(Number(m.id));
        if (!last) return null;
        if (last > until) until = last;
      }
      const days = daysUntil(until);
      return days >= 0 && days <= 30 ? { until, days, service: names.length === 1 ? names[0] : '' } : null;
    }

    // Films whose line was closed with the ×: "SE_1607_2026-12-31". A new date brings it back.
    function leavingHidden() {
      try {
        const saved = JSON.parse(localStorage.getItem('ps_leaving_hidden') || '[]');
        return new Set(Array.isArray(saved) ? saved : []);
      } catch (e) { logIgnored('leavingHidden', e); return new Set(); }
    }
    function leavingKey(m, l) { return `${currentRegion}_${m.id}_${l.until}`; }

    function leavingFilms() {
      const isSubscribed = buildSubscribedMatcher();
      return scannedMovies.map(m => ({ m, l: leavingForYou(m, isSubscribed) })).filter(x => x.l);
    }

    function renderLeavingSoon() {
      const box = document.getElementById('leavingSoon');
      const text = document.getElementById('leavingSoonText');
      if (!box || !text) return;
      if (scannedMovies.length && !isScanning) loadLeavingList(currentRegion);
      const all = isScanning ? [] : leavingFilms();
      if (!all.length) homeFilterLeavingOnly = false;
      const hidden = all.length ? leavingHidden() : null;
      const shown = homeFilterLeavingOnly ? all : all.filter(x => !hidden.has(leavingKey(x.m, x.l)));
      box.classList.toggle('hidden', !shown.length);
      if (!shown.length) return;
      const btn = (label, action) => `<button type="button" class="link-btn" onclick="${action}">${escapeHTML(label)}</button>`;
      if (homeFilterLeavingOnly) {
        text.innerHTML = `The ${filmsCount(shown.length)} leaving soon. ${btn('Show all', 'toggleLeavingOnly()')}`;
      } else if (shown.length === 1) {
        // One film: name it, and the name opens it.
        const { m, l } = shown[0];
        const title = m.title.length > 34 ? `${m.title.slice(0, 33).replace(/[\s:,.-]+\S*$/, '')}…` : m.title; // one line on a phone
        const when = leavingText(l).replace(/^Leaves (?=\d)/, 'Leaves on ').replace(/^Leaves /, '');
        text.innerHTML = `<button type="button" class="link-btn is-title" title="${escapeHTML(m.title)}" onclick="openLeavingFilm(${Number(m.id)})">${escapeHTML(title)}</button> leaves ${escapeHTML(l.service || (selectedServiceIds.size ? 'your services' : 'streaming'))} ${escapeHTML(when)}.`;
      } else {
        text.innerHTML = `${filmsCount(shown.length)} are leaving soon. ${btn('Show them', 'toggleLeavingOnly()')}`;
      }
    }

    function openLeavingFilm(id) {
      const m = scannedMovies.find(x => x.id === id && x.mediaType !== 'tv');
      if (m) openMoviePage(m, true);
    }

    function toggleLeavingOnly() {
      homeFilterLeavingOnly = !homeFilterLeavingOnly;
      homeFilterNewOnly = false;
      tonightPickKey = null;
      currentPage = 1;
      if (homeFilterLeavingOnly && activeTab !== 'stream') setHomeTab('stream');
      applyFiltersAndRender();
    }

    // The ×: the line stays away for these films; the days left stay on their posters.
    function dismissLeavingSoon() {
      try { localStorage.setItem('ps_leaving_hidden', JSON.stringify([...new Set([...leavingHidden(), ...leavingFilms().map(x => leavingKey(x.m, x.l))])].filter(k => daysUntil(k.slice(-10)) >= 0))); } catch (e) { logIgnored('dismissLeavingSoon', e); }
      const wasFiltered = homeFilterLeavingOnly;
      homeFilterLeavingOnly = false;
      if (wasFiltered) { currentPage = 1; applyFiltersAndRender(); } else renderLeavingSoon();
    }

    // "Choose your services" in the results line when none are picked: open the start page's
    // form (results wait behind "Back to your results") with the service picker open.
    let greetAnimated = false;

    // A short greeting over the results headline when someone comes back to their saved scan.
    // Special days first, then "Welcome back" when new arrivals are waiting (the line under the
    // headline gives the count), then "Long time no see" after two weeks away, then the time of day.
    function returnGreeting() {
      const user = (localStorage.getItem('ps_username') || '').trim();
      if (!user) return '';
      const friend = isFriendMatchActive ? (localStorage.getItem('ps_friend_username') || '').trim() : '';
      const name = friend ? `${user} and ${friend}` : user;
      const now = new Date();
      const hour = now.getHours();
      const day = now.getDay();
      if (now.getMonth() === 11 && now.getDate() === 24) return `Merry Christmas, ${name}.`;
      if (now.getMonth() === 11 && now.getDate() === 31) return `Last film of the year, ${name}?`;
      let hasNew = false;
      try { hasNew = localStorage.getItem('ps_new_region') === currentRegion && scannedMovies.some(m => m.newOnServices); } catch (e) { logIgnored('returnGreeting', e); }
      if (hasNew) return `Welcome back, ${name}.`;
      if (previousVisitAt && now.getTime() - previousVisitAt > 14 * 24 * 60 * 60 * 1000) return `Long time no see, ${name}.`;
      if (hour >= 23 || hour < 5) return `Up late, ${name}?`;
      if (hour < 12) return `Morning, ${name}.`;
      if (hour < 18) return `Afternoon, ${name}.`;
      if (day === 5) return `Friday night, ${name}.`;
      if (day === 6) return `Saturday night, ${name}.`;
      return `Evening, ${name}.`;
    }

    function chooseServicesFromResults() {
      openServicesPopup();
    }

    // "Your services" on the results: the start page's service chips in a popup. The scan keeps
    // every service for each film, so picks need no new scan: the results catch up once, when
    // the popup closes.
    function openServicesPopup() {
      if (isScanning) return;
      closeAllCustomFilterPopovers();
      const region = regionInText(currentRegion);
      openCustomPopup('Your services', `<p class="svc-pop-lede">Tap the services you pay for in ${escapeHTML(region)}. Your results update right away, no new scan needed.</p>
        <div id="servicesPopupGrid" class="svc-options"></div>
        <div class="svc-pop-foot"><span id="servicesPopupCount" class="svc-pop-count"></span><button type="button" class="btn btn-primary" onclick="closeGenericPopup()">Done</button></div>`);
      const grid = document.getElementById('servicesPopupGrid');
      if (grid) {
        [...currentProviders]
          .sort((a, b) => (a.priority || 100) - (b.priority || 100))
          .forEach(provider => grid.appendChild(createBrowserTile(provider)));
      }
      servicesChangedWhileOpen = false;
      updateBrowserSaveBtn();
      window._onGenericPopupClose = () => {
        renderSelectedView();
        if (servicesChangedWhileOpen && scannedMovies.length > 0) {
          // A one-service chip for a service that's no longer picked would show nothing.
          const picked = new Set(getSelectedProviderList().map(p => p.name));
          if (!homeFilterProviders.has('all') && [...homeFilterProviders].some(n => !picked.has(n))) homeFilterProviders = new Set(['all']);
          tonightPickKey = null;
          currentPage = 1;
          if (typeof renderAllCustomFilters === 'function') renderAllCustomFilters('home');
          applyFiltersAndRender();
        }
        servicesChangedWhileOpen = false;
        updateScanPanelMode();
      };
    }

    // Tablets and up: the results bar lives in the top bar, after the logo (like a streaming app's
    // menu); narrower screens keep it above the headline. The bar is moved, not copied, so its
    // buttons and the code that fills it don't need to know where it is.
    const RESULTS_BAR_IN_TOPBAR = window.matchMedia('(min-width: 640px)'); // phones: in the line under the headline
    let resultsBarHome = null;
    function placeResultsBar() {
      const bar = document.getElementById('scanCompactBar');
      const nav = document.getElementById('topbarNav');
      if (!bar || !nav) return;
      if (!resultsBarHome) {
        resultsBarHome = document.createComment('results bar');
        bar.parentNode.insertBefore(resultsBarHome, bar);
      }
      const slot = document.getElementById('resultsWatchlistSlot');
      if (RESULTS_BAR_IN_TOPBAR.matches) {
        if (bar.parentNode !== nav) nav.appendChild(bar);
      } else if (slot) {
        if (bar.parentNode !== slot) slot.appendChild(bar);
      } else if (bar.parentNode !== resultsBarHome.parentNode) {
        resultsBarHome.parentNode.insertBefore(bar, resultsBarHome.nextSibling);
      }
    }
    if (RESULTS_BAR_IN_TOPBAR.addEventListener) RESULTS_BAR_IN_TOPBAR.addEventListener('change', placeResultsBar);

    // Runs the scan the results came from: same username, and the friend only if the results
    // were a comparison (the friend field can hold a name from an invite link or an unfinished edit).
    function rerunLastScan() {
      if (isScanning || !el.startButton || !el.usernameInput) return;
      const user = localStorage.getItem('ps_username') || '';
      if (!inviteUsername(user)) return;
      el.usernameInput.value = user;
      const friendField = el.friendInput ? el.friendInput.value : '';
      const savedFriend = localStorage.getItem('ps_friend_username') || '';
      if (el.friendInput) el.friendInput.value = isFriendMatchActive ? savedFriend : '';
      window.scrollTo({ top: 0, behavior: prefersReducedMotion.matches ? 'auto' : 'smooth' });
      el.startButton.click(); // reads the fields straight away, before its first await
      if (el.friendInput && !isFriendMatchActive) {
        el.friendInput.value = friendField; // put back what was in the field, and don't forget a saved friend
        try { localStorage.setItem('ps_friend_username', savedFriend); } catch (e) { logIgnored('rerunLastScan', e); }
      }
    }

    // No sequel before its first part: a film is left out of Tonight's pick while an earlier film
    // of the same series (TMDB collection) is also on the watchlist, since that one is unseen.
    // If that leaves nothing, the rule steps aside. Scans saved before collectionId was kept
    // simply aren't filtered until the next scan.
    function pickPool() {
      const pool = (currentGroupedResults && currentGroupedResults.stream) || [];
      const firstInSeries = new Map(); // collectionId -> earliest release date on the watchlist
      scannedMovies.forEach(m => {
        if (!m.collectionId || !m.releaseDate) return;
        const first = firstInSeries.get(m.collectionId);
        if (!first || m.releaseDate < first) firstInSeries.set(m.collectionId, m.releaseDate);
      });
      const allowed = pool.filter(m => !m.collectionId || !m.releaseDate || m.releaseDate <= firstInSeries.get(m.collectionId));
      return allowed.length ? allowed : pool;
    }

    // Films you're about to lose come up about four times as often; otherwise it's a fair draw.
    function drawPick(pool) {
      const isSubscribed = buildSubscribedMatcher();
      const weights = pool.map(m => (leavingForYou(m, isSubscribed) ? 4 : 1));
      let at = Math.random() * weights.reduce((sum, w) => sum + w, 0);
      return pool.find((m, i) => (at -= weights[i]) < 0) || pool[pool.length - 1];
    }

    // The pick comes from the visible "Streaming" tab, so filters (genre, length...) shape it.
    // It stays put while it's still in that list, and only changes on "Another pick".
    function renderTonightPick() {
      const card = document.getElementById('tonightPick');
      if (!card) return;
      const pool = pickPool();
      if (!scannedMovies.length || pool.length === 0) {
        card.classList.add('hidden');
        currentTonightPick = null;
        return;
      }
      let pick = pool.find(m => movieKeyOf(m) === tonightPickKey);
      if (!pick) {
        pick = drawPick(pool);
        tonightPickKey = movieKeyOf(pick);
        tonightPickAt = Date.now();
      }
      fillTonightPick(pick, pool.length);
      card.classList.remove('hidden');
    }

    // One TMDB request per pick: the film's own title logo (the artwork streaming apps show), its
    // tagline and its synopsis. The scan doesn't keep those, so the pick fetches them itself.
    var tonightPickInfoCache = new Map();
    async function loadTonightPickInfo(m) {
      const key = movieKeyOf(m);
      if (tonightPickInfoCache.has(key)) return tonightPickInfoCache.get(key);
      const info = { logo: null, tagline: '', overview: '' };
      try {
        const type = m.mediaType === 'tv' ? 'tv' : 'movie';
        const res = await tmdbFetch(`https://api.themoviedb.org/3/${type}/${m.id}?api_key=${TMDB_API_KEY}&append_to_response=images&include_image_language=en`);
        const data = await res.json();
        const logos = ((data.images && data.images.logos) || []).filter(l => l.file_path && !l.file_path.endsWith('.svg'));
        logos.sort((a, b) => (b.vote_average || 0) - (a.vote_average || 0) || (b.width || 0) - (a.width || 0));
        if (logos[0]) info.logo = `https://image.tmdb.org/t/p/w500${logos[0].file_path}`;
        info.tagline = (data.tagline || '').trim();
        info.overview = (data.overview || '').trim();
      } catch (e) { logIgnored('loadTonightPickInfo', e); }
      tonightPickInfoCache.set(key, info);
      return info;
    }

    // Is this film still the one on the card? Compared by film, not by object: every redraw of the
    // results makes new copies, and a lookup that started before a redraw must still be used.
    function isTonightPick(m) { return !!currentTonightPick && movieKeyOf(currentTonightPick) === movieKeyOf(m); }

    // Synopsis for the pick shown now (filled in when the lookup lands). Two lines at most.
    var tonightPickOverview = '';
    function fillTonightPickText(m, info) {
      if (!isTonightPick(m)) return;
      tonightPickOverview = info ? info.overview : '';
      fitTonightPickText();
    }

    // Two lines that end on a whole word. (The CSS clamp would cut in the middle of one.)
    function fitTonightPickText() {
      const p = document.getElementById('tonightPickOverview');
      if (!p) return;
      p.textContent = tonightPickOverview;
      if (!p.clientHeight) return; // not on screen yet, see below
      const fits = () => p.scrollHeight <= p.clientHeight + 2;
      if (fits()) return;
      const words = tonightPickOverview.split(/\s+/);
      const upTo = n => { p.textContent = `${words.slice(0, n).join(' ').replace(/[,;:.\-–—]+$/, '')}…`; };
      let lo = 1, hi = words.length - 1;
      while (lo < hi) {
        const mid = Math.ceil((lo + hi) / 2);
        upTo(mid);
        if (fits()) lo = mid; else hi = mid - 1;
      }
      upTo(lo);
    }
    // Measured again whenever the card gets another width: shown after being hidden, or resized.
    {
      const card = document.querySelector('.pick-card');
      let width = 0;
      if (card && 'ResizeObserver' in window) new ResizeObserver(() => { if (card.clientWidth !== width) { width = card.clientWidth; fitTonightPickText(); if (width && currentTonightPick) shadeTonightPick(currentTonightPick); } }).observe(card);
    }

    // How dark the patch behind the pick's words has to be for this still. Looks at a thumbnail of
    // it: how bright the lower left is, where the words are. A dark still keeps nearly all its
    // light, a white one gets the full shade (also the default, until this is known).
    // /tmdb-img/ is TMDB's images on our own address (vercel.json), so the canvas may read them.
    var tonightPickShades = new Map();
    function shadeTonightPick(m) {
      const card = document.querySelector('.pick-card');
      if (!card) return;
      const cols = Math.min(46, Math.round(620 / Math.max(card.clientWidth, 1) * 48)); // how far the words reach, out of 48
      const key = `${movieKeyOf(m)}_${cols}`;
      if (tonightPickShades.has(key)) { card.style.setProperty('--shade', tonightPickShades.get(key)); return; }
      card.style.removeProperty('--shade');
      const still = (m.backdrop || '').split('/').pop();
      if (!still || window.innerWidth < 900) return; // narrower: the words are under the picture
      const img = new Image();
      img.onload = () => {
        try {
          const w = 48, h = 27, canvas = document.createElement('canvas');
          canvas.width = w; canvas.height = h;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          ctx.drawImage(img, 0, 0, w, h);
          const px = ctx.getImageData(1, 11, cols, 15).data; // behind the words, from the title down
          const light = [];
          for (let i = 0; i < px.length; i += 4) light.push(0.2126 * px[i] + 0.7152 * px[i + 1] + 0.0722 * px[i + 2]);
          light.sort((a, b) => a - b);
          const bright = light[Math.floor(light.length * 0.9)];
          const shade = Math.min(0.74, Math.max(0.2, 1 - 66 / Math.max(bright, 1)));
          tonightPickShades.set(key, shade.toFixed(2));
          if (isTonightPick(m)) card.style.setProperty('--shade', shade.toFixed(2));
        } catch (e) { logIgnored('shadeTonightPick', e); }
      };
      img.src = `/tmdb-img/w300/${still}`;
    }

    function fillTonightPick(m, poolSize) {
      currentTonightPick = m;
      shadeTonightPick(m);
      const card = document.getElementById('tonightPick');
      const img = document.getElementById('tonightPickBackdrop');
      if (img) {
        const src = m.backdrop || m.poster || '';
        if (src) { img.src = src; img.classList.remove('hidden'); } else { img.removeAttribute('src'); img.classList.add('hidden'); }
      }

      // Title artwork: the plain title stays invisible until we know whether there's a logo,
      // so it never flashes up in text first. Re-renders of the same film leave it alone.
      const logo = document.getElementById('tonightPickLogo');
      const key = movieKeyOf(m);
      if (logo && card && logo.dataset.key !== key) {
        logo.dataset.key = key;
        logo.classList.add('hidden'); logo.removeAttribute('src'); card.classList.remove('has-logo');
        const known = tonightPickInfoCache.has(key) && !tonightPickInfoCache.get(key).logo;
        card.classList.toggle('logo-pending', !known);
        fillTonightPickText(m, tonightPickInfoCache.get(key));
        const settle = () => { if (isTonightPick(m)) card.classList.remove('logo-pending'); };
        setTimeout(settle, 1500); // a slow lookup never hides the title for long
        loadTonightPickInfo(m).then((info) => {
          if (!isTonightPick(m)) return; // a newer pick replaced this one meanwhile
          fillTonightPickText(m, info);
          const url = info.logo;
          if (!url) { settle(); return; }
          logo.onload = () => { if (isTonightPick(m)) { logo.classList.remove('hidden'); card.classList.add('has-logo'); settle(); } };
          logo.onerror = settle;
          logo.alt = m.title || '';
          logo.src = url;
        });
      }
      const title = document.getElementById('tonightPickTitle');
      if (title) title.textContent = m.title || '';

      const meta = [];
      const year = (m.releaseDate || '').slice(0, 4);
      if (year) meta.push(year);
      if (m.runtime > 0) meta.push(m.runtime >= 60 ? `${Math.floor(m.runtime / 60)}h ${m.runtime % 60}m` : `${m.runtime}m`);
      const genres = (m.genreIds || []).map(id => GENRE_MAP[id]).filter(Boolean).slice(0, 2).join(', ');
      if (genres) meta.push(genres);
      const rating = getCachedRating(m);
      const metaEl = document.getElementById('tonightPickMeta');
      if (metaEl) {
        const parts = meta.map(t => escapeHTML(t));
        parts.unshift(rating
          ? `<span class="pick-rating">${IMDB_TAG_HTML}<span>${escapeHTML(String(rating))}</span></span>`
          : `<span class="pick-rating is-empty" title="${NO_RATING_TITLE}">${IMDB_TAG_HTML}<span>${NO_RATING_TEXT}</span></span>`);
        metaEl.innerHTML = metaLineHTML(parts);
      }

      // Which of the viewer's services has it: a local one first, otherwise the VPN region.
      const local = (m.regionData?.flatrate || []).filter(buildSubscribedMatcher());
      let serviceName = local.length ? cleanProviderName(local[0]) : null;
      let region = currentRegion;
      let viaVpn = false;
      if (!serviceName && m.vpnInfo) {
        serviceName = m.vpnInfo.services[0]?.label || null;
        region = m.vpnInfo.region;
        viaVpn = true;
      }
      // Where it streams, in the film page's watch card: logo, name, and whether it's included or
      // needs a VPN (other services that have it are named under it), then Watch.
      const where = document.getElementById('tonightPickWhere');
      if (where) {
        if (!serviceName) where.innerHTML = '';
        else {
          const logoUrl = getProviderLogoUrl(serviceName);
          const others = viaVpn ? [] : [...new Set(local.map(cleanProviderName))].filter(n => n !== serviceName);
          const leaving = viaVpn ? null : leavingForYou(m);
          const status = leaving ? leavingText(leaving) : viaVpn
            ? `Needs a VPN set to ${regionInText(region)}`
            : others.length
              ? `Also on ${others.length === 1 ? others[0] : `${others[0]} and ${others.length - 1} more`}`
              : isFreeService(serviceName) ? 'Free to watch' : (selectedServiceIds.size === 0 ? `Streaming in ${regionInText(currentRegion)}` : 'Included with your subscription');
          where.innerHTML = `<span class="pick-where-logo">${logoUrl ? `<img src="${escapeHTML(logoUrl)}" alt="">` : ''}</span><span class="pick-where-text"><span class="pick-where-name">${escapeHTML(serviceName)}</span><span class="pick-where-status${viaVpn ? ' is-vpn' : leaving ? ' is-leaving' : ''}">${escapeHTML(status)}</span></span>`;
        }
      }

      const watch = document.getElementById('tonightPickWatch');
      if (watch) {
        if (serviceName) {
          let link = getRegionServiceUrl(serviceName, region, m.title);
          const deeplink = getDeeplinkFor(serviceName);
          if (deeplink && deeplink.searchUrl) link = deeplink.searchUrl(m.title);
          let appLink = deeplink && deeplink.appUrl ? deeplink.appUrl(m.title) : null;
          const directLink = getJustWatchLink(m, region, serviceName, false); // the film's own page, once known
          if (directLink) { link = directLink; appLink = null; }
          watch.href = link;
          const label = watch.querySelector('.pick-watch-label');
          if (label) label.textContent = `Watch on ${serviceName}`;
          watch.onclick = (e) => { if (appLink) { e.preventDefault(); openStreamingService(link, appLink); } };
          watch.classList.remove('hidden');
        } else {
          watch.classList.add('hidden');
        }
      }

      document.querySelectorAll('.pick-another').forEach(b => { b.disabled = poolSize <= 1; });
    }

    function showAnotherTonightPick() {
      const pool = pickPool();
      const others = pool.filter(m => movieKeyOf(m) !== tonightPickKey);
      if (others.length === 0) return;
      trackEvent('tap_another_pick');
      const pick = drawPick(others);
      tonightPickKey = movieKeyOf(pick);
      tonightPickAt = 0;
      // Start loading the next film's still at once; when it's ready (or after a short wait),
      // swap title, details and image in the same frame and fade the old still out on top.
      // Tapping again before it lands just retargets to the newer pick.
      const img = document.getElementById('tonightPickBackdrop');
      const art = document.getElementById('tonightPickArt');
      if (!img || !art) { fillTonightPick(pick, pool.length); return; }
      const swapId = (showAnotherTonightPick.swapId || 0) + 1;
      showAnotherTonightPick.swapId = swapId;
      const section = document.getElementById('tonightPick');
      const cardEl = section && section.querySelector('.pick-card');
      const reduced = prefersReducedMotion.matches;
      // The current words fade out right away, while the next film loads.
      if (section && !reduced) section.classList.add('is-changing');
      const fadedOut = new Promise(r => setTimeout(r, reduced ? 0 : 170));
      let swapped = false;
      const swap = () => {
        if (swapped || showAnotherTonightPick.swapId !== swapId) return;
        swapped = true;
        // Hold the card at its current height, fill in the new film, then glide to its height.
        const from = cardEl && !reduced ? cardEl.getBoundingClientRect().height : 0;
        art.querySelectorAll('.pick-ghost').forEach(g => g.remove());
        if (img.getAttribute('src') && !prefersReducedMotion.matches) {
          const ghost = img.cloneNode(false);
          ghost.removeAttribute('id'); ghost.className = 'pick-ghost'; ghost.alt = '';
          art.appendChild(ghost);
          requestAnimationFrame(() => requestAnimationFrame(() => { ghost.style.opacity = '0'; }));
          setTimeout(() => ghost.remove(), 500);
        }
        fillTonightPick(pick, pool.length);
        if (from && cardEl) {
          cardEl.classList.remove('is-resizing');
          cardEl.style.height = '';
          const to = cardEl.getBoundingClientRect().height;
          if (Math.abs(to - from) > 1) {
            cardEl.style.height = `${from}px`;
            void cardEl.offsetHeight;
            cardEl.classList.add('is-resizing');
            cardEl.style.height = `${to}px`;
            const done = () => { if (showAnotherTonightPick.swapId === swapId) { cardEl.classList.remove('is-resizing'); cardEl.style.height = ''; } };
            cardEl.addEventListener('transitionend', done, { once: true });
            setTimeout(done, 500);
          }
        }
        const fadeIn = () => { if (showAnotherTonightPick.swapId === swapId && section) section.classList.remove('is-changing'); };
        requestAnimationFrame(fadeIn);
        setTimeout(fadeIn, 120); // a background tab pauses animation frames
      };
      // Wait for the still and the title logo together, so both land in the same frame.
      const loadImage = (url) => new Promise((resolve) => {
        if (!url) { resolve(); return; }
        const i = new Image(); i.onload = i.onerror = () => resolve(); i.src = url;
      });
      Promise.all([
        loadImage(pick.backdrop || pick.poster),
        loadTonightPickInfo(pick).then(info => loadImage(info.logo)),
        fadedOut
      ]).then(swap);
      setTimeout(swap, 900); // a slow image never holds the new pick back for long
    }

    async function playTonightPickTrailer() {
      const m = currentTonightPick;
      if (!m) return;
      const btn = document.getElementById('tonightPickTrailer');
      if (btn) btn.disabled = true;
      try {
        const type = m.mediaType === 'tv' ? 'tv' : 'movie';
        const res = await tmdbFetch(`https://api.themoviedb.org/3/${type}/${m.id}/videos?api_key=${TMDB_API_KEY}`);
        const data = await res.json();
        const trailer = getBestTrailer({ videos: data });
        if (trailer && trailer.key) { openTrailerModal(trailer.key, m.title); return; }
      } catch (e) {
        logIgnored('playTonightPickTrailer', e);
      } finally {
        if (btn) btn.disabled = false;
      }
      openMoviePage(m, true); // no trailer found: the film page still has everything else
    }

    // Once results are showing, the big scan form collapses into a one-line bar.
    function updateScanPanelMode() {
      const full = document.getElementById('scanPanel');
      const bar = document.getElementById('scanCompactBar');
      if (!full || !bar) return;
      const resultsVisible = !!(el.resultsSection && !el.resultsSection.classList.contains('hidden'));
      const hasResults = resultsVisible && scannedMovies.length > 0 && !isScanning;
      document.body.classList.toggle('is-example', isExample);
      const exampleBar = document.getElementById('exampleBar');
      if (exampleBar) exampleBar.classList.toggle('hidden', !(isExample && hasResults));
      syncExampleLink();
      // A film page drawn before a saved scan came back may carry the scan invitations: hide them.
      document.body.classList.toggle('has-scan', hasScan());
      const compact = hasResults && !scanPanelExpanded;
      full.classList.toggle('hidden', compact);
      bar.classList.toggle('hidden', !compact || isExample);
      // "Change" opens a clean start page: the results wait behind "Back to your results".
      const landingMode = hasResults && scanPanelExpanded;
      document.body.classList.toggle('landing-mode', landingMode);
      const back = document.getElementById('landingBackBtn');
      if (back) {
        back.classList.toggle('hidden', !landingMode);
        if (landingMode) fillLandingReturn();
      }
      if (!compact || isExample) return;

      const user = (localStorage.getItem('ps_username') || (el.usernameInput && el.usernameInput.value) || '').trim();
      const friend = isFriendMatchActive ? (localStorage.getItem('ps_friend_username') || '').trim() : '';
      const userEl = document.getElementById('scanCompactUser');
      if (userEl) userEl.textContent = friend ? `${user} and ${friend}` : user;
      const userNameEl = document.getElementById('scanCompactUserName');
      if (userNameEl) userNameEl.textContent = friend ? `${user} and ${friend}` : user;
      const suffixEl = document.getElementById('scanCompactUserSuffix');
      if (suffixEl) suffixEl.textContent = friend ? 'watchlists' : 'watchlist';
      const userBtn = document.getElementById('scanCompactUserBtn');
      if (userBtn) userBtn.setAttribute('aria-label', `${friend ? `${user} and ${friend}` : user}: watchlist menu`);
      const menuStack = document.getElementById('scanCompactUserServices');
      if (menuStack) menuStack.innerHTML = serviceStackHTML(getSelectedProviderList(), 3);

      const compactBar = document.getElementById('scanCompactBar');
      if (compactBar) compactBar.classList.toggle('no-services', selectedServiceIds.size === 0);
      const servicesEl = document.getElementById('scanCompactServices');
      if (servicesEl) {
        const selected = getSelectedProviderList();
        servicesEl.innerHTML = serviceStackHTML(selected, 5);
        servicesEl.title = describeServices(selected);
      }

      const friendBtn = document.getElementById('scanCompactFriendBtn');
      if (friendBtn) friendBtn.classList.toggle('hidden', isFriendMatchActive);
    }

    // "See an example" is for people without results of their own, and out of the way of a scan.
    function syncExampleLink() {
      const row = document.getElementById('exampleRow');
      if (row) row.classList.toggle('hidden', isScanning || scannedMovies.length > 0);
    }

    // One chip per selected service with films on it, plus "All". A chip narrows the grid
    // (and Tonight's pick) to that service, through the same provider filter the Filters panel sets.
    function renderServiceChips(perService, streamingTotal) {
      const box = document.getElementById('serviceChips');
      if (!box) return;
      const services = currentProviders.filter(cp => selectedServiceIds.has(cp.id) && perService[cp.name] > 0);
      if (services.length < 2) { box.innerHTML = ''; box.classList.add('hidden'); return; }
      const only = (!homeFilterProviders.has('all') && homeFilterProviders.size === 1) ? [...homeFilterProviders][0] : null;
      const chip = (name, count, logo) => `<button type="button" class="svc-chip" data-service="${escapeHTML(name)}" aria-pressed="${(only === name) || (!only && !name)}">${logo ? `<img src="${escapeHTML(logo)}" alt="" onerror="this.remove()">` : ''}<span class="svc-chip-name">${name ? escapeHTML(name) : 'All'}</span><span class="svc-chip-count">${count.toLocaleString()}</span></button>`;
      box.innerHTML = chip('', streamingTotal, null) + services.sort((a, b) => perService[b.name] - perService[a.name]).map(cp => chip(cp.name, perService[cp.name], getProviderLogoUrl(cp.name))).join('');
      box.classList.remove('hidden');
    }

    function selectServiceChip(name) {
      homeFilterProviders = name ? new Set([name]) : new Set(['all']);
      tonightPickKey = null; // a new service gets its own pick
      currentPage = 1;
      if (activeTab !== 'stream') setHomeTab('stream');
      renderAllCustomFilters('home');
      applyFiltersAndRender();
    }

    // Quick search lives behind the Search button in the top bar (and ⌘K / Ctrl+K).
    // Search is the field in the top bar; Ctrl/⌘K just puts you in it.
    function openQuickSearch() {
      if (!el.quickSearchInput) return;
      el.quickSearchInput.focus();
      el.quickSearchInput.select();
    }
    function closeQuickSearch() {
      if (el.searchDropdown) el.searchDropdown.classList.add('hidden');
      if (el.quickSearchInput) el.quickSearchInput.blur();
    }

    // The landing's poster wall: the visitor's own watchlist when we have it, otherwise
    // this week's most talked-about films.
    // Four columns that drift slowly (CSS), each holding its posters twice for a seamless loop;
    // the speeds differ a little so the columns never line up.
    async function fillPosterWall() {
      const wall = document.getElementById('posterWall');
      if (!wall || wall.childElementCount) return;
      const COLS = 4, PER_COL = 7;
      let posters = scannedMovies.filter(m => m.poster).sort(() => Math.random() - 0.5).slice(0, COLS * PER_COL).map(m => m.poster.replace('/w500/', '/w342/'));
      if (posters.length < 16) {
        try {
          const pages = await Promise.all([1, 2].map(page => tmdbFetch(`https://api.themoviedb.org/3/trending/movie/week?api_key=${TMDB_API_KEY}&page=${page}`).then(r => r.json())));
          posters = pages.flatMap(d => d.results || []).filter(f => f.poster_path).slice(0, COLS * PER_COL).map(f => `https://image.tmdb.org/t/p/w342${f.poster_path}`);
        } catch (e) { logIgnored('fillPosterWall', e); return; }
      }
      if (posters.length < COLS) return;
      const perCol = Math.floor(posters.length / COLS);
      const speeds = [170, 140, 190, 155];
      wall.innerHTML = Array.from({ length: COLS }, (_, c) => {
        const col = posters.slice(c * perCol, (c + 1) * perCol);
        const imgs = col.map(src => `<img src="${src}" alt="" decoding="async">`).join('');
        return `<div class="wall-col"><div class="wall-track" style="--drift:${speeds[c % speeds.length]}s;animation-delay:-${c * 23}s">${imgs}${imgs}</div></div>`;
      }).join('');
    }

    function expandScanPanel() {
      scanPanelExpanded = true;
      updateScanPanelMode();
      window.scrollTo({ top: 0, behavior: prefersReducedMotion.matches ? 'auto' : 'smooth' });
    }

    // The way back after "Change": a few of the posters waiting, how many, and whose watchlist.
    function fillLandingReturn() {
      const stream = (currentGroupedResults && currentGroupedResults.stream) || [];
      const posters = document.getElementById('landingReturnPosters');
      if (posters) {
        posters.innerHTML = stream.filter(m => m.poster).slice(0, 3)
          .map(m => `<img src="${m.poster.replace('/w500/', '/w154/')}" alt="" decoding="async">`).join('');
      }
      // Wide screens say "Back to results" on the button, so the text says what's waiting; below
      // 720px the button is just an arrow, so the text itself says where it goes (.lr-wide / .lr-narrow).
      const what = stream.length ? `${filmsCount(stream.length)} to watch tonight` : 'Your results are still here';
      const user = (localStorage.getItem('ps_username') || '').trim();
      const friend = isFriendMatchActive ? (localStorage.getItem('ps_friend_username') || '').trim() : '';
      const whose = user ? (friend ? `In both ${user}'s and ${friend}'s watchlists` : `From ${user}'s watchlist`) : '';
      const title = document.getElementById('landingReturnTitle');
      if (title) title.innerHTML = `<span class="lr-wide">${escapeHTML(what)}</span><span class="lr-narrow">Back to your results</span>`;
      const sub = document.getElementById('landingReturnSub');
      if (sub) sub.innerHTML = `<span class="lr-wide">${escapeHTML(whose)}</span><span class="lr-narrow">${escapeHTML(stream.length ? what : whose)}</span>`;
    }

    function collapseScanPanel() {
      scanPanelExpanded = false;
      if (typeof closeBrowser === 'function') closeBrowser();
      updateScanPanelMode();
      window.scrollTo({ top: 0 });
    }

    // "Send to a friend": a link that opens Unwatchd with you already filled in as the friend
    // (/?with=<you>). They add their own username and services and get the films you can both
    // stream. Nothing of theirs is overwritten: the field is only filled in, and saved when they scan.
    function inviteUsername(v) {
      let u = (v || '').trim().toLowerCase();
      const m = u.match(/letterboxd\.com\/([^/?#\s]+)/);
      if (m) u = m[1];
      u = u.replace(/^@/, '');
      return /^[a-z0-9_]{1,40}$/.test(u) ? u : '';
    }

    async function shareInviteLink(btn) {
      const user = inviteUsername(localStorage.getItem('ps_username') || (el.usernameInput && el.usernameInput.value));
      if (!user) return;
      const url = `${window.location.origin}/?with=${encodeURIComponent(user)}`;
      if (isMobile && navigator.share) {
        try { await navigator.share({ title: 'Unwatchd', text: 'What can we both stream tonight? Add your Letterboxd watchlist to mine.', url }); return; }
        catch (e) { if (e && e.name === 'AbortError') return; logIgnored('shareInviteLink', e); }
      }
      try {
        await navigator.clipboard.writeText(url);
        if (btn) {
          btn.classList.add('is-copied'); // swaps the label for "Link copied" (CSS)
          clearTimeout(btn._resetTimer);
          btn._resetTimer = setTimeout(() => btn.classList.remove('is-copied'), 2000);
        }
      } catch (e) { logIgnored('shareInviteLink clipboard', e); }
    }

    // Opened from someone's link: fill them in as the friend and open the scan form.
    function applyInviteLink() {
      let params;
      try { params = new URLSearchParams(window.location.search); } catch (e) { return; }
      if (!params.has('with')) return;
      const friend = inviteUsername(params.get('with'));
      params.delete('with');
      const rest = params.toString();
      try { history.replaceState({}, document.title, window.location.pathname + (rest ? `?${rest}` : '') + window.location.hash); } catch (e) { logIgnored('applyInviteLink', e); }
      if (!friend || !el.friendInput) return;
      if (inviteUsername(localStorage.getItem('ps_username')) === friend) return; // your own link
      el.friendInput.value = friend;
      if (typeof syncFriendClearBtn === 'function') syncFriendClearBtn();
      scanPanelExpanded = true; // if a saved scan loads, keep the form open (it waits behind "Back to your results")
      const lede = document.querySelector('#scanPanel .lede');
      if (lede) lede.textContent = `${friend} wants to know what you can both stream tonight. Add your Letterboxd username and the services you pay for.`;
      if (!isMobile && el.usernameInput && !el.usernameInput.value) {
        try { el.usernameInput.focus({ preventScroll: true }); } catch (e) { logIgnored('applyInviteLink focus', e); }
      }
    }

    (() => {
      const on = (id, fn) => { const node = document.getElementById(id); if (node) node.addEventListener('click', fn); };
      const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent || '');
      document.querySelectorAll('.kbd-shortcut').forEach(k => { k.textContent = isMac ? '⌘K' : 'Ctrl K'; });
      if (el.quickSearchInput) {
        el.quickSearchInput.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeQuickSearch(); });
        // Tapping the pill's icon or padding still puts you in the field.
        document.getElementById('quickSearchBar')?.addEventListener('mousedown', (e) => {
          if (e.target === el.quickSearchInput || e.target.closest('button, #searchDropdown')) return;
          e.preventDefault(); el.quickSearchInput.focus();
        });
      }
      const chips = document.getElementById('serviceChips');
      if (chips) chips.addEventListener('click', (e) => { const b = e.target.closest('.svc-chip'); if (b) selectServiceChip(b.dataset.service || null); });
      setTimeout(fillPosterWall, 400); // after the saved scan (if any) has had a chance to load
      on('tonightPickAnotherInline', showAnotherTonightPick);
      on('tonightPickTrailer', playTonightPickTrailer);
      // The whole card opens the film (the still, the title, the details), except its own buttons
      // and links, which do their own thing. Selecting text doesn't count as a tap.
      document.querySelector('#tonightPick .pick-card')?.addEventListener('click', (e) => {
        const control = e.target.closest('a, button');
        if (control && control.id !== 'tonightPickArt') return;
        if (String(window.getSelection ? window.getSelection() : '').length) return;
        if (currentTonightPick) openMoviePage(currentTonightPick, true);
      });
      on('scanCompactChangeBtn', () => { expandScanPanel(); if (el.usernameInput) el.usernameInput.focus({ preventScroll: true }); });
      on('scanCompactFriendBtn', () => { expandScanPanel(); if (el.friendInput) el.friendInput.focus({ preventScroll: true }); });
      on('landingBackBtn', collapseScanPanel);
      placeResultsBar();
      on('scanAgeRefreshBtn', rerunLastScan);
      on('newSinceBtn', toggleNewOnly);
      on('newSinceDismiss', dismissNewSince);
      { const shareBtn = document.getElementById('scanCompactShareBtn'); if (shareBtn) shareBtn.addEventListener('click', () => shareInviteLink(shareBtn)); }
      applyInviteLink();
      // The friend field's hint: "A friend, optional" where it fits (wide bar, or the phone card),
      // just "A friend" on a narrow bar.
      {
        const friend = document.getElementById('friendInput');
        const roomy = window.matchMedia('(min-width: 960px), (max-width: 719px)');
        const setHint = () => { if (friend) friend.placeholder = roomy.matches ? 'A friend, optional' : 'A friend'; };
        setHint();
        roomy.addEventListener('change', setHint);
      }
      try { if (location.pathname === '/' && !location.hash && !sessionStorage.getItem('ps_visit_counted')) { sessionStorage.setItem('ps_visit_counted', '1'); trackEvent('visit'); } } catch (e) { logIgnored('visit count', e); }
      // Results are shown and hidden from many places (scan, restore, clear, friend removal...),
      // so follow the section itself rather than hooking each of them.
      if (el.resultsSection) {
        new MutationObserver(updateScanPanelMode).observe(el.resultsSection, { attributes: true, attributeFilter: ['class'] });
      }
      updateScanPanelMode();
    })();
