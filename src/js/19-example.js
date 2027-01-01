    // =========================================================================
    // THE EXAMPLE WATCHLIST
    // "See an example" under the scan form: the real results page, filled with two dozen
    // well-known films and where they stream in the visitor's country right now, so people can
    // see what they'd get before typing a username. It lives at /?example, so it can be linked to.
    // While it's open `isExample` is true: nothing is saved, no daily check runs, and hasScan()
    // says no, so film pages still invite the visitor to scan their own.
    // =========================================================================
    const EXAMPLE_FILM_IDS = [
      496243, 157336, 693134, 313369, 244786, 238,    // Parasite, Interstellar, Dune: Part Two, La La Land, Whiplash, The Godfather
      680, 129, 545611, 419430, 76341, 120467,        // Pulp Fiction, Spirited Away, Everything Everywhere..., Get Out, Fury Road, Grand Budapest Hotel
      666277, 965150, 546554, 329865, 1064213, 933260, // Past Lives, Aftersun, Knives Out, Arrival, Anora, The Substance
      376867, 531428, 872585, 346698, 335984, 152601  // Moonlight, Portrait of a Lady on Fire, Oppenheimer, Barbie, Blade Runner 2049, Her
    ];
    let exampleFilms = null; // kept once loaded, so opening it again is instant

    async function loadExampleFilms() {
      const films = await Promise.all(EXAMPLE_FILM_IDS.map(async (id, i) => {
        try {
          const res = await tmdbFetch(`https://api.themoviedb.org/3/movie/${id}?api_key=${TMDB_API_KEY}&append_to_response=watch/providers,external_ids`);
          if (!res.ok) return null;
          const d = await res.json();
          const providers = slimProviderResults((d['watch/providers'] && d['watch/providers'].results) || {});
          return {
            __scannedIndex: i,
            id: d.id,
            mediaType: 'movie',
            title: d.title,
            runtime: d.runtime || 0,
            poster: d.poster_path ? `https://image.tmdb.org/t/p/w500${d.poster_path}` : null,
            backdrop: d.backdrop_path ? `https://image.tmdb.org/t/p/w1280${d.backdrop_path}` : null,
            rating: d.vote_average ? d.vote_average.toFixed(1) : null,
            releaseDate: d.release_date || '',
            originalLanguage: d.original_language || 'en',
            popularity: d.popularity || 0,
            vote_count: d.vote_count || 0,
            genreIds: (d.genres || []).map(g => g.id),
            url: `https://www.themoviedb.org/movie/${d.id}`,
            allProviders: providers,
            imdbId: (d.external_ids && d.external_ids.imdb_id) || null,
            collectionId: (d.belongs_to_collection && d.belongs_to_collection.id) || null
          };
        } catch (e) { logIgnored('loadExampleFilms', e); return null; }
      }));
      return films.filter(Boolean);
    }

    async function openExample(pushHistory = true) {
      if (isExample || isScanning || scannedMovies.length) return;
      const btn = document.getElementById('exampleBtn');
      if (btn) { btn.disabled = true; btn.textContent = 'Loading the example…'; }
      if (el.formError) el.formError.classList.add('hidden');
      const films = exampleFilms || await loadExampleFilms();
      if (btn) { btn.disabled = false; btn.textContent = 'See an example'; }
      if (isScanning || scannedMovies.length) return; // they started their own scan meanwhile
      if (films.length < EXAMPLE_FILM_IDS.length / 2) {
        if (el.formError) { el.formError.textContent = "Couldn't load the example right now. Please try again in a moment."; el.formError.classList.remove('hidden'); }
        return;
      }
      exampleFilms = films;
      isExample = true;
      isFriendMatchActive = false;
      greetReturningVisitor = false;
      scannedMovies = films.map(m => ({ ...m }));
      assignUniqueScannedSlugs(scannedMovies);
      tonightPickKey = null;
      if (pushHistory) {
        try { history.pushState({ example: true }, '', '/?example'); } catch (e) { logIgnored('openExample', e); }
        trackEvent('example_open');
      }
      loadLeavingList(currentRegion);
      setHomeTab('stream');
      populateFilterDropdowns();
      applyFiltersAndRender();
      if (el.resultsSection) el.resultsSection.classList.remove('hidden');
      updateScanPanelMode();
      window.scrollTo({ top: 0 });
      syncWatchlistImdbRatings(scannedMovies);
    }

    // Back to the empty start page. `keepAddress` is for the browser's Back button, which has
    // already changed it.
    function closeExample(keepAddress = false) {
      if (!isExample) return;
      scannedMovies = [];
      if (el.filterSearch) el.filterSearch.value = '';
      homeFilterLeavingOnly = false;
      resetHomeFilters(); // also redraws, with nothing in it
      isExample = false;
      tonightPickKey = null;
      if (el.resultsSection) el.resultsSection.classList.add('hidden');
      if (!keepAddress) {
        try { history.replaceState({}, '', '/'); } catch (e) { logIgnored('closeExample', e); }
      }
      updateScanPanelMode();
      window.scrollTo({ top: 0 });
    }

    function tryOwnWatchlist() {
      trackEvent('example_try');
      closeExample();
      if (el.usernameInput) { try { el.usernameInput.focus({ preventScroll: true }); } catch (e) { logIgnored('tryOwnWatchlist', e); } }
    }

    function addressWantsExample() { return new URLSearchParams(window.location.search).has('example'); }

    window.addEventListener('popstate', () => {
      if (isExample && !addressWantsExample()) closeExample(true);
      else if (!isExample && addressWantsExample()) openExample(false);
    });

    // Opened through a link to /?example. Someone with their own results gets those instead.
    if (addressWantsExample()) {
      loadScanFromStorage().then(saved => {
        if (saved && saved.movies && saved.movies.length) {
          try { history.replaceState({}, '', '/' + window.location.hash); } catch (e) { logIgnored('example link', e); }
        } else openExample(false);
      });
    }
