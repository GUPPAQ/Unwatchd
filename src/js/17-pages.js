    // =========================================================================
    // SHARED PAGE PIECES: the poster card, the person card, the page nav and footer.
    // The home grid, film pages, person pages and the cast page all draw from these,
    // so a film or a person looks the same wherever it appears.
    // =========================================================================

    // A poster card as HTML (same look as createMovieCard() in the home grid).
    // `m` is a TMDB-style item ({ id, title|name, poster_path|poster, release_date|first_air_date }).
    function posterCardHTML(m, { onclick = '', sub = '', current = false, index = 0, hideWatchlist = false } = {}) {
      const title = m.title || m.name || '';
      const safeTitle = escapeHTML(title);
      const poster = m.poster_path ? `https://image.tmdb.org/t/p/w342${m.poster_path}` : (m.poster ? m.poster.replace('/w500/', '/w342/') : '');
      const year = (m.release_date || m.first_air_date || m.releaseDate || '').slice(0, 4);
      const mediaType = m.mediaType || m.media_type || 'movie';
      const inWatchlist = scannedMovies.some(s => s.id === m.id && (s.mediaType || 'movie') === mediaType);
      const flag = current ? '<span class="poster-flag">Viewing</span>'
        : inWatchlist && !hideWatchlist ? '<span class="poster-flag" title="On your watchlist">Watchlist</span>' : '';
      return `<div class="poster-card${current ? ' is-current' : ''}" style="--i:${Math.min(index, 24)}">
        <a href="#" class="poster-card-art" aria-label="${safeTitle}${year ? ` (${year})` : ''}" data-movie-card-id="${m.id}" onclick="event.preventDefault();${current ? '' : onclick}">
          <div class="poster-card-clip">${poster ? `<img src="${poster}" alt="" loading="lazy" decoding="async">` : `<div class="poster-card-fallback">${safeTitle}</div>`}</div>
          ${flag ? `<div class="poster-flags">${flag}</div>` : ''}
        </a>
        ${posterCaptionHTML({ title, year, rating: current ? '' : renderPosterRatingBadgeHtml(m), sub })}
      </div>`;
    }

    // A details line: "IMDb 8.0 · 2016 · 2h 9m · Comedy". Each part carries the dot before it, and the
    // CSS hides the dot that lands first on a row, so a wrapped line never ends in a stray dot.
    function metaLineHTML(parts) {
      return parts.filter(Boolean).map(p => `<span class="meta-item">${p}</span>`).join('');
    }

    // Under every poster: the title on a line of its own, then where you can watch it (service logos,
    // in the results) or the year, with the IMDb rating at the end. The poster itself stays clear:
    // only a status (New, days left, VPN, Watchlist) sits on it, top left (.poster-flags).
    function posterCaptionHTML({ title, year = '', where = '', rating = '', sub = '' }) {
      return `<div class="poster-card-caption${where ? ' has-where' : ''}">
        <span class="poster-card-title">${escapeHTML(title)}</span>
        <div class="poster-card-meta">${where}${year ? `<span class="poster-card-year">${year}</span>` : ''}${rating}</div>
        ${sub ? `<span class="poster-card-sub">${escapeHTML(sub)}</span>` : ''}
      </div>`;
    }

    // A person as a portrait card: photo, name, and their part (character or job).
    // Keeps the cast-chip-card class so the cast rail's drag guard and the watch box sizing find it.
    function personCardHTML(p, { role = '', onclick = '', index = 0 } = {}) {
      const name = escapeHTML(p.name || 'Unknown');
      const img = p.profile_path ? `https://image.tmdb.org/t/p/w185${p.profile_path}` : null;
      const roleHint = /director|creator/i.test(role) ? 'Director' : 'Actor';
      return `<button type="button" class="person-card cast-chip-card" style="--i:${Math.min(index, 24)}" data-person-id="${p.id}" data-person-name="${name}" data-role-hint="${roleHint}" onclick="if(!window.isCastDragging){${onclick || 'openActorPage(Number(this.dataset.personId), this.dataset.personName, this.dataset.roleHint)'}}">
        <span class="person-card-photo">${img ? `<img src="${img}" alt="" loading="lazy" decoding="async" draggable="false">` : `<span class="person-card-initial">${name.charAt(0)}</span>`}</span>
        <span class="person-card-name">${name}</span>
        ${role ? `<span class="person-card-role">${escapeHTML(role)}</span>` : ''}
      </button>`;
    }

    // Back and close, the same on every full page.
    function pageNavHTML(backOnclick, closeOnclick, id = '') {
      const chevron = '<svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M15 18l-6-6 6-6"></path></svg>';
      const cross = '<svg fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" d="M6 18L18 6M6 6l12 12"></path></svg>';
      // Someone who hasn't scanned (often just in from a search engine) gets an invitation beside
      // the close button: the same dark pill, scrolling away with the page like the buttons.
      const invite = hasScan() ? '' : `<button type="button" class="page-nav-scan" onclick="scanFromPage('invite_page')">Scan your watchlist</button>`;
      return `<nav ${id ? `id="${id}" ` : ''}class="movie-page-nav page-nav">
        <button type="button" class="page-nav-btn" onclick="${backOnclick}" aria-label="Back">${chevron}</button>
        <span class="page-nav-end">${invite}<button type="button" class="page-nav-btn" onclick="${closeOnclick}" aria-label="Close">${cross}</button></span>
      </nav>`;
    }

    function hasScan() {
      return typeof scannedMovies !== 'undefined' && scannedMovies.length > 0 && !isExample;
    }

    // From a film or person page to the start page, ready to type a username.
    function scanFromPage(source) {
      if (source) trackEvent(source);
      goHomeFromPage();
      closeExample(); // film pages opened from the example watchlist invite you to scan too
      window.scrollTo({ top: 0 });
      const input = document.getElementById('usernameInput');
      if (input) { try { input.focus({ preventScroll: true }); } catch (e) { logIgnored('scanFromPage', e); } }
    }

    // The film or person elsewhere (plain text links), Copy link at the other end of the row (after
    // the links on phones), then the credits line.
    // `links` is [{ label, href }]; `pageUrl` is what Copy link copies.
    function pageFooterHTML(links, pageUrl) {
      const items = links.filter(Boolean).map(l => `<a class="page-link" href="${l.href}" target="_blank" rel="noopener">${escapeHTML(String(l.label).replace(' (Twitter)', ''))}</a>`).join('');
      return `<footer class="page-footer">
        <div class="page-links">${items}<button type="button" class="page-link page-link-copy" onclick="copyPageLink(this, '${pageUrl}')"><svg class="page-link-ico" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/></svg><span class="page-link-label">Copy link</span></button></div>
        ${creditsHTML()}
      </footer>`;
    }

    // The required TMDB logo and notice (keep its wording), JustWatch, and the site's own links: one line, the same in
    // every footer (the home footer in index.html has the same markup).
    function creditsHTML() {
      return `<div class="page-credits">
          <p class="credits-fine"><a href="https://www.themoviedb.org/" target="_blank" rel="noopener" class="credits-logo"><img src="/icons/tmdb-logo.svg" alt="TMDB" width="92" height="12"></a>This product uses the TMDB API but is not endorsed or certified by TMDB. Streaming data from <a href="https://www.justwatch.com" target="_blank" rel="noopener">JustWatch</a>.</p>
          <div class="credits-links"><a href="/about.html">How it works</a><a href="/privacy.html">Privacy</a></div>
        </div>`;
    }

    // "Copy link" for the footer: copies, then says so for a moment.
    function copyPageLink(btn, url) {
      try { navigator.clipboard.writeText(url); } catch (e) { logIgnored('copyPageLink', e); }
      const labelEl = btn.querySelector('.page-link-label') || btn;
      const old = labelEl.textContent;
      labelEl.textContent = 'Link copied';
      setTimeout(() => { labelEl.textContent = old; }, 1800);
    }

    // Where to watch, several of your services: picking a tile points the Watch button at that service.
    function selectWatchService(btn) {
      const card = btn.closest('.wp-feature');
      if (!card) return;
      card.querySelectorAll('.wp-pick-btn').forEach(b => b.setAttribute('aria-pressed', String(b === btn)));
      const watch = card.querySelector('.wp-watch');
      if (watch) {
        watch.href = btn.dataset.link;
        if (btn.dataset.app) watch.setAttribute('data-app-link', btn.dataset.app); else watch.removeAttribute('data-app-link');
        const label = watch.querySelector('.wp-watch-label');
        if (label) label.textContent = `Watch on ${btn.dataset.name}`;
      }
    }
    // A row of tabs that's wider than the screen scrolls sideways; its edges fade where there's
    // more to scroll to, so a cut-off tab reads as "more this way" rather than as clipped text.
    function updateTabsFade(tabs) {
      const max = tabs.scrollWidth - tabs.clientWidth;
      tabs.classList.toggle('fade-end', max > 1 && tabs.scrollLeft < max - 1);
      tabs.classList.toggle('fade-start', max > 1 && tabs.scrollLeft > 1);
    }
    (() => {
      const watched = new WeakSet();
      const watch = (tabs) => {
        if (watched.has(tabs)) return;
        watched.add(tabs);
        const update = () => updateTabsFade(tabs);
        tabs.addEventListener('scroll', update, { passive: true });
        if (typeof ResizeObserver === 'function') new ResizeObserver(update).observe(tabs);
        new MutationObserver(update).observe(tabs, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class'] });
        update();
      };
      const scan = () => document.querySelectorAll('.tabs').forEach(watch);
      scan();
      // Tab rows that pages build later (the person page's) are picked up as they appear.
      new MutationObserver(scan).observe(document.body, { childList: true, subtree: true });
      window.addEventListener('resize', () => document.querySelectorAll('.tabs').forEach(updateTabsFade), { passive: true });
    })();
