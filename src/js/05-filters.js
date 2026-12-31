    // -------------------------------------------------------------
    // Bespoke Glassmorphism Custom Filter Engine (Home & Actor)
    // -------------------------------------------------------------
    const GENRE_ICON_MAP = {
      'Action': '', 'Adventure': '', 'Animation': '', 'Comedy': '', 'Crime': '',
      'Documentary': '', 'Drama': '', 'Family': '', 'Fantasy': '', 'History': '',
      'Horror': '', 'Music': '', 'Mystery': '', 'Romance': '', 'Science Fiction': '',
      'TV Movie': '', 'Thriller': '', 'War': '', 'Western': ''
    };

    const DECADE_ICON_MAP = {
      'all': '', '2020': '', '2010': '', '2000': '', '1990': '',
      '1980': '', '1970': '', '1960': '', '1950': '', 'older': '',
      '2020s': '', '2010s': '', '2000s': '', '1990s': '', '1980s': '',
      '1970s': '', '1960s': '', '1950s': ''
    };

    const SORT_ICON_MAP = {
      'year_desc': '', 'year_asc': '', 'popularity': '',
      'rating_desc': '', 'az': '', 'za': ''
    };

    // Home Filter State
    let homeFilterSort = 'year_desc';
    let homeFilterProviders = new Set(['all']);
    let homeFilterGenres = new Set(['all']);
    let homeFilterDecades = new Set(['all']);
    let homeFilterRating = 'all';
    let homeFilterRuntime = 'all';
    let homeFilterNewOnly = false; // "Show them" on the new-since-last-check line
    let homeFilterLeavingOnly = false; // "Show them" on the leaving-soon line
    window.homeFilterRating = 'all';
    window.homeFilterRuntime = 'all';

    function getProviderLogoUrl(name) {
      if (!name) return null;
      const safe = name.replace("with Ads", "").trim();
      const meta = currentProviders.find(cp => cp.name.toLowerCase() === safe.toLowerCase());
      if (meta && meta.logoPath) return meta.logoPath;
      const local = (typeof localIconFor === 'function') ? localIconFor(safe) : null;
      if (local) return local;
      return providerIconFor(safe, null);
    }

    function closeAllCustomFilterPopovers() {
      document.querySelectorAll('.custom-filter-popover').forEach(p => p.classList.add('hidden'));
      document.querySelectorAll('.custom-filter-trigger').forEach(t => {
        t.classList.remove('is-open');
        t.setAttribute('aria-expanded', 'false');
      });
      document.querySelectorAll('.custom-filter-dropdown-container').forEach(c => {
        c.classList.remove('is-active-container');
      });
    }

    // A dropdown opens downwards, unless there isn't room for it there (the bottom of the screen,
    // or of the filter sheet it sits in) and there's more room above: then it opens upwards. If it
    // doesn't fit either way, it gets the bigger side and scrolls.
    function placeCustomFilterPopover(btn, pop) {
      pop.classList.remove('opens-up');
      pop.style.maxHeight = '';
      const vv = window.visualViewport;
      let top = vv ? vv.offsetTop : 0;
      let bottom = vv ? vv.offsetTop + vv.height : window.innerHeight;
      for (let n = pop.parentElement; n && n !== document.body; n = n.parentElement) {
        if (/(auto|scroll|hidden|clip)/.test(getComputedStyle(n).overflowY)) {
          const r = n.getBoundingClientRect();
          top = Math.max(top, r.top);
          bottom = Math.min(bottom, r.bottom);
        }
      }
      const b = btn.getBoundingClientRect();
      const room = 6 + 8; // the gap to the button, and a little air from the edge
      const below = bottom - b.bottom - room;
      const above = b.top - top - room;
      const height = pop.getBoundingClientRect().height;
      if (height <= below) return;
      if (above > below) {
        pop.classList.add('opens-up');
        if (height > above) pop.style.maxHeight = `${Math.max(120, Math.floor(above))}px`;
      } else {
        pop.style.maxHeight = `${Math.max(120, Math.floor(below))}px`;
      }
    }

    function toggleCustomFilterMenu(btn, popoverId) {
      const popover = document.getElementById(popoverId);
      if (!popover) return;
      const isClosed = popover.classList.contains('hidden');
      closeAllCustomFilterPopovers();
      if (isClosed) {
        popover.classList.remove('hidden');
        btn.classList.add('is-open');
        btn.setAttribute('aria-expanded', 'true');
        const container = btn.closest('.custom-filter-dropdown-container');
        if (container) container.classList.add('is-active-container');
        try { placeCustomFilterPopover(btn, popover); } catch (e) { logIgnored('placeCustomFilterPopover', e); }
      }
    }

    function onCustomFilterSelect(scope, type, val, e) {
      if (e) e.stopPropagation();

      if (scope === 'home') {
        if (type === 'sort') {
          homeFilterSort = val;
          closeAllCustomFilterPopovers();
        } else if (type === 'rating') {
          homeFilterRating = val;
          window.homeFilterRating = val;
          closeAllCustomFilterPopovers();
          if (val !== 'all') syncWatchlistImdbRatings(scannedMovies);
        } else if (type === 'runtime') {
          homeFilterRuntime = val;
          window.homeFilterRuntime = val;
          closeAllCustomFilterPopovers();
          if (val !== 'all') ensureRuntimesFetched();
        } else if (type === 'provider') {
          if (val === 'all') {
            homeFilterProviders = new Set(['all']);
          } else {
            homeFilterProviders.delete('all');
            if (homeFilterProviders.has(val)) {
              homeFilterProviders.delete(val);
            } else {
              homeFilterProviders.add(val);
            }
            if (homeFilterProviders.size === 0) {
              homeFilterProviders = new Set(['all']);
            }
          }
        } else if (type === 'genre') {
          if (val === 'all') {
            homeFilterGenres = new Set(['all']);
          } else {
            homeFilterGenres.delete('all');
            if (homeFilterGenres.has(val)) {
              homeFilterGenres.delete(val);
            } else {
              homeFilterGenres.add(val);
            }
            if (homeFilterGenres.size === 0) {
              homeFilterGenres = new Set(['all']);
            }
          }
        } else if (type === 'decade') {
          if (val === 'all') {
            homeFilterDecades = new Set(['all']);
          } else {
            homeFilterDecades.delete('all');
            if (homeFilterDecades.has(val)) {
              homeFilterDecades.delete(val);
            } else {
              homeFilterDecades.add(val);
            }
            if (homeFilterDecades.size === 0) {
              homeFilterDecades = new Set(['all']);
            }
          }
        }
        currentPage = 1;
        renderAllCustomFilters('home');
        applyFiltersAndRender();
        syncHomeFilterButtonState();
      } else if (scope === 'actor') {
        if (type === 'sort') {
          actorFilterSort = val;
          closeAllCustomFilterPopovers();
        } else if (type === 'rating') {
          actorFilterRating = val;
          window.actorFilterRating = val;
          closeAllCustomFilterPopovers();
          if (val !== 'all') {
            const actorId = window.currentActorPageId || modalActiveActorId || currentActorId;
            const person = (actorId ? actorDetailsCache.get(actorId) : null) || window.currentActorPersonObj;
            if (person) {
              const { allMovies } = getActorMoviesList(person, false, currentActorRoleHint || modalActiveActorRoleHint);
              ensureActorRatingsFetched(allMovies);
            }
          }
        } else if (type === 'runtime') {
          actorFilterRuntime = val;
          window.actorFilterRuntime = val;
          closeAllCustomFilterPopovers();
          if (val !== 'all') {
            const actorId = window.currentActorPageId || modalActiveActorId || currentActorId;
            const person = (actorId ? actorDetailsCache.get(actorId) : null) || window.currentActorPersonObj;
            if (person) ensureActorRuntimesFetched(person);
          }
        } else if (type === 'provider') {
          if (val === 'all') {
            actorFilterProviders = new Set(['all']);
          } else {
            actorFilterProviders.delete('all');
            if (actorFilterProviders.has(val)) {
              actorFilterProviders.delete(val);
            } else {
              actorFilterProviders.add(val);
            }
            if (actorFilterProviders.size === 0) {
              actorFilterProviders = new Set(['all']);
            }
          }
          if (val !== 'all') {
            const actorId = window.currentActorPageId || modalActiveActorId || currentActorId;
            const person = (actorId ? actorDetailsCache.get(actorId) : null) || window.currentActorPersonObj;
            if (person) ensureActorProvidersFetched(person);
          }
        } else if (type === 'genre') {
          if (val === 'all') {
            actorFilterGenres = new Set(['all']);
          } else {
            actorFilterGenres.delete('all');
            if (actorFilterGenres.has(val)) {
              actorFilterGenres.delete(val);
            } else {
              actorFilterGenres.add(val);
            }
            if (actorFilterGenres.size === 0) {
              actorFilterGenres = new Set(['all']);
            }
          }
        } else if (type === 'decade') {
          if (val === 'all') {
            actorFilterDecades = new Set(['all']);
          } else {
            actorFilterDecades.delete('all');
            if (actorFilterDecades.has(val)) {
              actorFilterDecades.delete(val);
            } else {
              actorFilterDecades.add(val);
            }
            if (actorFilterDecades.size === 0) {
              actorFilterDecades = new Set(['all']);
            }
          }
        }
        actorCurrentPage = 1;
        renderAllCustomFilters('actor');
        refreshActorFilmographyGrid();
        syncActorFilterButtonState();
      }
    }

    function renderCustomFilterSlotHtml(scope, type) {
      const isHome = scope === 'home';
      const popoverId = `${scope}FilterPopover-${type}`;

      if (type === 'sort') {
        const cur = isHome ? homeFilterSort : actorFilterSort;
        const defaultSort = isHome ? 'year_desc' : 'popularity';
        const options = [
          { value: 'year_desc', label: 'Newest first', icon: '' },
          { value: 'year_asc', label: 'Oldest first', icon: '' },
          { value: 'popularity', label: 'Popular', icon: '' },
          { value: 'rating_desc', label: 'Highest rated', icon: '' },
          { value: 'az', label: 'A–Z', icon: '' },
          { value: 'za', label: 'Z–A', icon: '' }
        ];
        const selected = options.find(o => o.value === cur) || options.find(o => o.value === defaultSort) || options[0];
        const isCustom = cur !== defaultSort;

        return `
          <label class="block text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-gray-400 mb-1.5 whitespace-nowrap truncate">Sort by</label>
          <div class="relative">
            <button type="button" onclick="toggleCustomFilterMenu(this, '${popoverId}')" class="custom-filter-trigger ${isCustom ? 'active-custom' : ''}">
              <div class="flex items-center gap-2 truncate min-w-0">
                <span class="text-sm shrink-0">${selected.icon}</span>
                <span class="truncate">${escapeHTML(selected.label)}</span>
              </div>
              <svg class="custom-filter-chevron w-4 h-4 text-gray-400 shrink-0 transition-transform duration-200" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path></svg>
            </button>
            <div id="${popoverId}" class="custom-filter-popover hidden space-y-1">
              ${options.map(opt => `
                <button type="button" onclick="onCustomFilterSelect('${scope}', 'sort', '${opt.value}', event)" class="custom-filter-item ${cur === opt.value ? 'selected' : ''}">
                  <div class="flex items-center gap-2.5 truncate min-w-0">
                    <span class="text-sm shrink-0">${opt.icon}</span>
                    <span class="truncate">${escapeHTML(opt.label)}</span>
                  </div>
                  <div class="custom-filter-radio">
                    ${cur === opt.value ? '<div class="custom-filter-radio-dot"></div>' : ''}
                  </div>
                </button>
              `).join('')}
            </div>
          </div>
        `;
      }

      if (type === 'provider') {
        const curSet = isHome ? homeFilterProviders : actorFilterProviders;
        const isAll = curSet.has('all') || curSet.size === 0;
        const isCustom = !isAll;

        const provList = [];
        provList.push({ id: 'all', name: isHome ? 'All my services' : 'All services', icon: '' });
        if (vpnModeEnabled) {
          provList.push({ id: 'vpn', name: 'Available with VPN', icon: '' });
        }

        const mySubscribed = currentProviders.filter(cp => selectedServiceIds.has(cp.id));
        const otherAvail = currentProviders.filter(cp => !selectedServiceIds.has(cp.id));

        if (isHome) {
          if (mySubscribed.length > 0) {
            mySubscribed.forEach(cp => provList.push({ id: cp.name, name: cp.name, logo: getProviderLogoUrl(cp.name) }));
          } else {
            currentProviders.forEach(cp => provList.push({ id: cp.name, name: cp.name, logo: getProviderLogoUrl(cp.name) }));
          }
        } else {
          mySubscribed.forEach(cp => provList.push({ id: cp.name, name: cp.name, logo: getProviderLogoUrl(cp.name) }));
          otherAvail.forEach(cp => provList.push({ id: cp.name, name: cp.name, logo: getProviderLogoUrl(cp.name) }));
        }

        let previewText = isHome ? 'All my services' : 'All services';
        if (!isAll) {
          const arr = Array.from(curSet).map(id => id === 'vpn' ? 'With VPN' : id);
          if (arr.length === 1) previewText = arr[0];
          else if (arr.length === 2) previewText = arr.join(', ');
          else previewText = `${arr.length} services`;
        }

        return `
          <label class="block text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-gray-400 mb-1.5 whitespace-nowrap truncate">Streaming service</label>
          <div class="relative">
            <button type="button" onclick="toggleCustomFilterMenu(this, '${popoverId}')" class="custom-filter-trigger ${isCustom ? 'active-custom' : ''}">
              <div class="flex items-center gap-2 truncate min-w-0">
                <span class="text-sm shrink-0"></span>
                <span class="truncate">${escapeHTML(previewText)}</span>
              </div>
              <svg class="custom-filter-chevron w-4 h-4 text-gray-400 shrink-0 transition-transform duration-200" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path></svg>
            </button>
            <div id="${popoverId}" class="custom-filter-popover hidden space-y-1">
              ${provList.map(p => {
          const isSelected = p.id === 'all' ? isAll : curSet.has(p.id);
          const logoHtml = p.logo
            ? `<img src="${p.logo}" alt="${escapeHTML(p.name)}" class="w-5 h-5 rounded-md object-contain shrink-0 bg-black/40 p-0.5 border border-white/10" onerror="this.outerHTML='<span class=\\'text-sm shrink-0\\'></span>'" />`
            : `<span class="text-sm shrink-0">${p.icon || ''}</span>`;
          return `
                  <button type="button" onclick="onCustomFilterSelect('${scope}', 'provider', '${escapeHTML(p.id)}', event)" class="custom-filter-item ${isSelected ? 'selected' : ''}">
                    <div class="flex items-center gap-2.5 truncate min-w-0">
                      ${logoHtml}
                      <span class="truncate">${escapeHTML(p.name)}</span>
                    </div>
                    <div class="custom-filter-checkbox">
                      ${isSelected ? '<svg class="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M5 13l4 4L19 7"></path></svg>' : ''}
                    </div>
                  </button>
                `;
        }).join('')}
            </div>
          </div>
        `;
      }

      if (type === 'genre') {
        const curSet = isHome ? homeFilterGenres : actorFilterGenres;
        const isAll = curSet.has('all') || curSet.size === 0;
        const isCustom = !isAll;

        let genreNames = [];
        if (isHome) {
          const s = new Set();
          scannedMovies.forEach(m => {
            if (m.genreIds) m.genreIds.forEach(id => { if (GENRE_MAP[id]) s.add(GENRE_MAP[id]); });
          });
          genreNames = Array.from(s).sort();
          if (genreNames.length === 0) genreNames = Object.values(GENRE_MAP).filter((v, i, a) => a.indexOf(v) === i).sort();
        } else {
          genreNames = (window.currentActorAvailableGenres && window.currentActorAvailableGenres.length > 0) ? window.currentActorAvailableGenres : Object.values(GENRE_MAP).filter((v, i, a) => a.indexOf(v) === i).sort();
        }

        let previewText = 'All genres';
        if (!isAll) {
          const arr = Array.from(curSet);
          if (arr.length === 1) previewText = arr[0];
          else if (arr.length === 2) previewText = arr.join(', ');
          else previewText = `${arr.length} genres`;
        }

        return `
          <label class="block text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-gray-400 mb-1.5 whitespace-nowrap truncate">Genre</label>
          <div class="relative">
            <button type="button" onclick="toggleCustomFilterMenu(this, '${popoverId}')" class="custom-filter-trigger ${isCustom ? 'active-custom' : ''}">
              <div class="flex items-center gap-2 truncate min-w-0">
                <span class="text-sm shrink-0"></span>
                <span class="truncate">${escapeHTML(previewText)}</span>
              </div>
              <svg class="custom-filter-chevron w-4 h-4 text-gray-400 shrink-0 transition-transform duration-200" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path></svg>
            </button>
            <div id="${popoverId}" class="custom-filter-popover hidden space-y-1">
              <button type="button" onclick="onCustomFilterSelect('${scope}', 'genre', 'all', event)" class="custom-filter-item ${isAll ? 'selected' : ''}">
                <div class="flex items-center gap-2.5 truncate min-w-0">
                  <span class="text-sm shrink-0"></span>
                  <span class="truncate">All genres</span>
                </div>
                <div class="custom-filter-checkbox">
                  ${isAll ? '<svg class="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M5 13l4 4L19 7"></path></svg>' : ''}
                </div>
              </button>
              ${genreNames.map(g => {
          const isSelected = !isAll && curSet.has(g);
          const icon = GENRE_ICON_MAP[g] || '';
          return `
                  <button type="button" onclick="onCustomFilterSelect('${scope}', 'genre', '${escapeHTML(g)}', event)" class="custom-filter-item ${isSelected ? 'selected' : ''}">
                    <div class="flex items-center gap-2.5 truncate min-w-0">
                      <span class="text-sm shrink-0">${icon}</span>
                      <span class="truncate">${escapeHTML(g)}</span>
                    </div>
                    <div class="custom-filter-checkbox">
                      ${isSelected ? '<svg class="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M5 13l4 4L19 7"></path></svg>' : ''}
                    </div>
                  </button>
                `;
        }).join('')}
            </div>
          </div>
        `;
      }

      if (type === 'decade') {
        const curSet = isHome ? homeFilterDecades : actorFilterDecades;
        const isAll = curSet.has('all') || curSet.size === 0;
        const isCustom = !isAll;

        const decadeOptions = [
          { value: '2020', label: '2020s', icon: '' },
          { value: '2010', label: '2010s', icon: '' },
          { value: '2000', label: '2000s', icon: '' },
          { value: '1990', label: '1990s', icon: '' },
          { value: '1980', label: '1980s', icon: '' },
          { value: '1970', label: '1970s', icon: '' },
          { value: '1960', label: '1960s', icon: '' },
          { value: '1950', label: '1950s', icon: '' },
          { value: 'older', label: 'Before 1950', icon: '' }
        ];

        let previewText = 'All decades';
        if (!isAll) {
          const arr = Array.from(curSet).map(d => d === 'older' ? 'Before 1950' : `${d}s`);
          if (arr.length === 1) previewText = arr[0];
          else if (arr.length === 2) previewText = arr.join(', ');
          else previewText = `${arr.length} decades`;
        }

        return `
          <label class="block text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-gray-400 mb-1.5 whitespace-nowrap truncate">Release period</label>
          <div class="relative">
            <button type="button" onclick="toggleCustomFilterMenu(this, '${popoverId}')" class="custom-filter-trigger ${isCustom ? 'active-custom' : ''}">
              <div class="flex items-center gap-2 truncate min-w-0">
                <span class="text-sm shrink-0"></span>
                <span class="truncate">${escapeHTML(previewText)}</span>
              </div>
              <svg class="custom-filter-chevron w-4 h-4 text-gray-400 shrink-0 transition-transform duration-200" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path></svg>
            </button>
            <div id="${popoverId}" class="custom-filter-popover hidden space-y-1">
              <button type="button" onclick="onCustomFilterSelect('${scope}', 'decade', 'all', event)" class="custom-filter-item ${isAll ? 'selected' : ''}">
                <div class="flex items-center gap-2.5 truncate min-w-0">
                  <span class="text-sm shrink-0"></span>
                  <span class="truncate">All decades</span>
                </div>
                <div class="custom-filter-checkbox">
                  ${isAll ? '<svg class="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M5 13l4 4L19 7"></path></svg>' : ''}
                </div>
              </button>
              ${decadeOptions.map(d => {
          const isSelected = !isAll && (curSet.has(d.value) || curSet.has(`${d.value}s`));
          return `
                  <button type="button" onclick="onCustomFilterSelect('${scope}', 'decade', '${d.value}', event)" class="custom-filter-item ${isSelected ? 'selected' : ''}">
                    <div class="flex items-center gap-2.5 truncate min-w-0">
                      <span class="text-sm shrink-0">${d.icon}</span>
                      <span class="truncate">${escapeHTML(d.label)}</span>
                    </div>
                    <div class="custom-filter-checkbox">
                      ${isSelected ? '<svg class="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="3" d="M5 13l4 4L19 7"></path></svg>' : ''}
                    </div>
                  </button>
                `;
        }).join('')}
            </div>
          </div>
        `;
      }

      if (type === 'rating') {
        const cur = isHome ? homeFilterRating : actorFilterRating;
        const isCustom = cur && cur !== 'all';
        const ratingOptions = [
          { value: 'all', label: 'Any rating', icon: '' },
          { value: '6', label: 'IMDb 6.0+', icon: '' },
          { value: '7', label: 'IMDb 7.0+', icon: '' },
          { value: '8', label: 'IMDb 8.0+', icon: '' },
          { value: '8.5', label: 'IMDb 8.5+', icon: '' },
          { value: '9', label: 'IMDb 9.0+', icon: '' }
        ];
        const selected = ratingOptions.find(r => r.value === cur) || ratingOptions[0];

        return `
          <label class="block text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-gray-400 mb-1.5 whitespace-nowrap truncate">Minimum IMDb rating</label>
          <div class="relative">
            <button type="button" onclick="toggleCustomFilterMenu(this, '${popoverId}')" class="custom-filter-trigger ${isCustom ? 'active-custom' : ''}">
              <div class="flex items-center gap-2 truncate min-w-0">
                <span class="text-sm shrink-0">${selected.icon}</span>
                <span class="truncate">${escapeHTML(selected.label)}</span>
              </div>
              <svg class="custom-filter-chevron w-4 h-4 text-gray-400 shrink-0 transition-transform duration-200" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path></svg>
            </button>
            <div id="${popoverId}" class="custom-filter-popover hidden space-y-1">
              ${ratingOptions.map(opt => `
                <button type="button" onclick="onCustomFilterSelect('${scope}', 'rating', '${opt.value}', event)" class="custom-filter-item ${cur === opt.value ? 'selected' : ''}">
                  <div class="flex items-center gap-2.5 truncate min-w-0">
                    <span class="text-sm shrink-0">${opt.icon}</span>
                    <span class="truncate">${escapeHTML(opt.label)}</span>
                  </div>
                  <div class="custom-filter-radio">
                    ${cur === opt.value ? '<div class="custom-filter-radio-dot"></div>' : ''}
                  </div>
                </button>
              `).join('')}
            </div>
          </div>
        `;
      }

      if (type === 'runtime') {
        const cur = isHome ? homeFilterRuntime : actorFilterRuntime;
        const isCustom = cur && cur !== 'all';
        const runtimeOptions = [
          { value: 'all', label: 'Any length', icon: '' },
          { value: 'short', label: 'Under 90 min', icon: '' },
          { value: 'medium', label: '90–120 min', icon: '' },
          { value: 'long', label: 'Over 2 hours', icon: '' }
        ];
        const selected = runtimeOptions.find(r => r.value === cur) || runtimeOptions[0];

        return `
          <label class="block text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-gray-400 mb-1.5 whitespace-nowrap truncate">Film length</label>
          <div class="relative">
            <button type="button" onclick="toggleCustomFilterMenu(this, '${popoverId}')" class="custom-filter-trigger ${isCustom ? 'active-custom' : ''}">
              <div class="flex items-center gap-2 truncate min-w-0">
                <span class="text-sm shrink-0">${selected.icon}</span>
                <span class="truncate">${escapeHTML(selected.label)}</span>
              </div>
              <svg class="custom-filter-chevron w-4 h-4 text-gray-400 shrink-0 transition-transform duration-200" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"></path></svg>
            </button>
            <div id="${popoverId}" class="custom-filter-popover hidden space-y-1">
              ${runtimeOptions.map(opt => `
                <button type="button" onclick="onCustomFilterSelect('${scope}', 'runtime', '${opt.value}', event)" class="custom-filter-item ${cur === opt.value ? 'selected' : ''}">
                  <div class="flex items-center gap-2.5 truncate min-w-0">
                    <span class="text-sm shrink-0">${opt.icon}</span>
                    <span class="truncate">${escapeHTML(opt.label)}</span>
                  </div>
                  <div class="custom-filter-radio">
                    ${cur === opt.value ? '<div class="custom-filter-radio-dot"></div>' : ''}
                  </div>
                </button>
              `).join('')}
            </div>
          </div>
        `;
      }
      return '';
    }

    function renderAllCustomFilters(scope = 'home') {
      // Ticking a service, genre or decade re-renders the fields; the list you're ticking in
      // stays open, scrolled where it was, so you can pick several in one go.
      const open = document.querySelector(`.custom-filter-popover[id^="${scope}FilterPopover-"]:not(.hidden)`);
      const openId = open ? open.id : null;
      const openScroll = open ? open.scrollTop : 0;
      const types = ['sort', 'provider', 'genre', 'decade', 'rating', 'runtime'];
      types.forEach(t => {
        const el = document.getElementById(`${scope}FilterSlot-${t}`);
        if (el) {
          el.innerHTML = renderCustomFilterSlotHtml(scope, t);
        }
      });
      const pop = openId ? document.getElementById(openId) : null;
      const btn = pop ? pop.parentElement.querySelector('.custom-filter-trigger') : null;
      if (pop && btn) {
        pop.classList.remove('hidden');
        btn.classList.add('is-open');
        btn.setAttribute('aria-expanded', 'true');
        btn.closest('.custom-filter-dropdown-container')?.classList.add('is-active-container');
        try { placeCustomFilterPopover(btn, pop); } catch (e) { logIgnored('renderAllCustomFilters', e); }
        pop.scrollTop = openScroll;
      }
    }

    // How many filters are on (sorting isn't a filter), shown on the Filters button.
    function homeFilterCount() {
      let n = 0;
      if (!homeFilterProviders.has('all') && homeFilterProviders.size > 0) n++;
      if (!homeFilterGenres.has('all') && homeFilterGenres.size > 0) n++;
      if (!homeFilterDecades.has('all') && homeFilterDecades.size > 0) n++;
      if (window.homeFilterRating && window.homeFilterRating !== 'all') n++;
      if (window.homeFilterRuntime && window.homeFilterRuntime !== 'all') n++;
      return n;
    }

    function actorFilterCount() {
      let n = 0;
      if (!actorFilterProviders.has('all') && actorFilterProviders.size > 0) n++;
      if (!actorFilterGenres.has('all') && actorFilterGenres.size > 0) n++;
      if (!actorFilterDecades.has('all') && actorFilterDecades.size > 0) n++;
      if (window.actorFilterRating && window.actorFilterRating !== 'all') n++;
      if (window.actorFilterRuntime && window.actorFilterRuntime !== 'all') n++;
      return n;
    }

    // The Filters button ("Filters 2"; just the icon and the number on phones), "Reset all"
    // (only when there's something to reset) and the sheet's "Show 12 films".
    function paintFilterControls(btn, menu, count, canReset, shown) {
      const isOpen = !!(menu && !menu.classList.contains('hidden'));
      const on = count > 0 || isOpen;
      if (btn) {
        btn.classList.toggle('border-blue-500', on);
        btn.classList.toggle('text-blue-400', on);
        btn.classList.toggle('bg-blue-500/10', on);
        btn.classList.toggle('border-white/10', !on);
        btn.classList.toggle('text-gray-300', !on);
        btn.classList.toggle('is-open', isOpen);
        const badge = btn.querySelector('.filter-count');
        if (badge) {
          badge.textContent = count ? String(count) : '';
          badge.hidden = !count;
        }
        btn.setAttribute('aria-label', count ? `Filters and sorting, ${count} on` : 'Filters and sorting');
      }
      if (menu) {
        const reset = menu.querySelector('.filter-reset');
        if (reset) reset.hidden = !canReset;
        const show = menu.querySelector('.filter-show-btn');
        if (show && typeof shown === 'number') {
          show.textContent = shown === 0 ? 'No films match' : `Show ${shown} ${shown === 1 ? 'film' : 'films'}`;
        }
      }
    }

    // Close custom dropdown popovers on outside click or Escape
    document.addEventListener('click', (e) => {
      if (!e.target.closest('.custom-filter-dropdown-container')) {
        closeAllCustomFilterPopovers();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeAllCustomFilterPopovers();
      }
    });

    function toggleHomeFilterDropdown(e) {
      if (e) e.stopPropagation();
      try { e?.currentTarget?.blur(); } catch (err) { logIgnored('toggleHomeFilterDropdown', err); }
      try { document.getElementById('homeFilterToggleBtn')?.blur(); } catch (err) { logIgnored('toggleHomeFilterDropdown', err); }
      try { document.activeElement?.blur(); } catch (err) { logIgnored('toggleHomeFilterDropdown', err); }
      const menu = document.getElementById('homeFilterDropdownMenu');
      if (!menu) return;
      const isOpen = !menu.classList.contains('hidden');
      if (isOpen) {
        closeHomeFilterDropdown();
      } else {
        openHomeFilterDropdown();
      }
    }

    function openHomeFilterDropdown() {
      const menu = document.getElementById('homeFilterDropdownMenu');
      const backdrop = document.getElementById('homeFilterBackdrop');
      const btn = document.getElementById('homeFilterToggleBtn');
      if (!menu) return;
      closeActorFilterDropdown();

      renderAllCustomFilters('home');

      if (window.innerWidth < 640) {
        if (backdrop && backdrop.parentElement !== document.body) document.body.appendChild(backdrop);
        if (menu.parentElement !== document.body) document.body.appendChild(menu);
        if (backdrop) backdrop.classList.remove('hidden');
        document.body.classList.add('modal-open');
      } else {
        const card = document.getElementById('resultsControlsCard') || document.getElementById('homeControlsBarRow');
        if (card) {
          card.classList.add('filter-open');
          if (backdrop && backdrop.parentElement !== card) card.appendChild(backdrop);
          if (menu.parentElement !== card) card.appendChild(menu);
        }
      }
      menu.classList.remove('hidden');
      syncHomeFilterButtonState();
      try { btn?.blur(); } catch (err) { logIgnored('openHomeFilterDropdown', err); }
    }

    function closeHomeFilterDropdown() {
      closeAllCustomFilterPopovers();
      const menu = document.getElementById('homeFilterDropdownMenu');
      const backdrop = document.getElementById('homeFilterBackdrop');
      if (menu) menu.classList.add('hidden');
      if (backdrop) backdrop.classList.add('hidden');
      document.body.classList.remove('modal-open');
      const card = document.getElementById('resultsControlsCard') || document.getElementById('homeControlsBarRow');
      if (card) {
        card.classList.remove('filter-open');
        if (backdrop && backdrop.parentElement !== card) card.appendChild(backdrop);
        if (menu && menu.parentElement !== card) card.appendChild(menu);
      }
      try { document.getElementById('homeFilterToggleBtn')?.blur(); } catch (err) { logIgnored('closeHomeFilterDropdown', err); }
      try { document.activeElement?.blur(); } catch (err) { logIgnored('closeHomeFilterDropdown', err); }
      syncHomeFilterButtonState();
    }

    // Aliases
    function toggleHomeFilterSheet(e) { toggleHomeFilterDropdown(e); }
    function openHomeFilterSheet() { openHomeFilterDropdown(); }
    function closeHomeFilterSheet() { closeHomeFilterDropdown(); }

    async function ensureRuntimesFetched() {
      const missing = scannedMovies.filter(m => !m.runtime || m.runtime === 0);
      if (missing.length === 0) return;
      await Promise.all(missing.map(async (m) => {
        try {
          const cached = movieDetailsCache.get(`${m.mediaType || 'movie'}_${m.id}`);
          if (cached && (cached.runtime || cached.episode_run_time)) {
            m.runtime = cached.runtime || (cached.episode_run_time ? cached.episode_run_time[0] : 0) || (cached.last_episode_to_air ? cached.last_episode_to_air.runtime : 0) || 0;
          } else {
            const d = await getFullMovieDetails(m.id, m.mediaType || 'movie');
            if (d) {
              m.runtime = d.runtime || (d.episode_run_time ? d.episode_run_time[0] : 0) || (d.last_episode_to_air ? d.last_episode_to_air.runtime : 0) || 0;
            }
          }
        } catch (e) { logIgnored('ensureRuntimesFetched', e); }
      }));
      if (window.homeFilterRuntime && window.homeFilterRuntime !== 'all') {
        applyFiltersAndRender();
      }
    }

    function setHomeRating(val) {
      homeFilterRating = val;
      window.homeFilterRating = val;
      currentPage = 1;
      renderAllCustomFilters('home');
      applyFiltersAndRender();
      syncHomeFilterButtonState();
      if (val !== 'all') {
        syncWatchlistImdbRatings(scannedMovies);
      }
    }

    function setHomeRuntime(val) {
      homeFilterRuntime = val;
      window.homeFilterRuntime = val;
      currentPage = 1;
      renderAllCustomFilters('home');
      applyFiltersAndRender();
      syncHomeFilterButtonState();
      if (val !== 'all') {
        ensureRuntimesFetched();
      }
    }

    function resetHomeFilters() {
      homeFilterSort = 'year_desc';
      homeFilterProviders = new Set(['all']);
      homeFilterGenres = new Set(['all']);
      homeFilterDecades = new Set(['all']);
      homeFilterRating = 'all';
      homeFilterRuntime = 'all';
      homeFilterNewOnly = false;
      homeFilterLeavingOnly = false;
      window.homeFilterRating = 'all';
      window.homeFilterRuntime = 'all';
      currentPage = 1;
      renderAllCustomFilters('home');
      applyFiltersAndRender();
      syncHomeFilterButtonState();
    }

    function syncHomeFilterButtonState() {
      const count = homeFilterCount();
      const canReset = count > 0 || homeFilterSort !== 'year_desc' || homeFilterNewOnly || homeFilterLeavingOnly;
      const shown = (currentGroupedResults[activeTab] || []).length;
      paintFilterControls(document.getElementById('homeFilterToggleBtn'), document.getElementById('homeFilterDropdownMenu'), count, canReset, shown);
    }

    // Debounced: filtering re-sorts the whole watchlist and rebuilds up to 96 poster cards, which is too much to do on every keystroke on a phone.
    if (el.filterSearch) { el.filterSearch.addEventListener('input', (e) => { if (el.clearResultsBtn) el.clearResultsBtn.classList.toggle('hidden', e.target.value.trim().length === 0); currentPage = 1; debouncedApplyFilters(); }); }
    if (el.clearResultsBtn) { el.clearResultsBtn.addEventListener('click', () => { if (el.filterSearch) el.filterSearch.value = ''; if (el.clearResultsBtn) el.clearResultsBtn.classList.add('hidden'); currentPage = 1; applyFiltersAndRender(); if (el.filterSearch) el.filterSearch.focus(); }); }
    function updateSearchPlaceholders() {
      const isMobile = window.innerWidth < 640;
      const ph = isMobile ? 'Filter' : 'Filter by title';
      if (el.filterSearch) el.filterSearch.placeholder = ph;
      const aSearch = document.getElementById('actorFilmSearch');
      if (aSearch) aSearch.placeholder = ph;
      const qSearch = document.getElementById('quickSearchInput');
      if (qSearch) qSearch.placeholder = isMobile ? 'Search' : 'Search any film or person';
    }
    updateSearchPlaceholders();
    window.addEventListener('resize', updateSearchPlaceholders);
    function syncFilterLabel(sel) {
      const labelMap = { resultsSort: 'sortLabel', resultsGenre: 'genreLabel', resultsDecade: 'decadeLabel', resultsRuntime: 'runtimeLabel' };
      const labelId = labelMap[sel.id];
      if (labelId) {
        const label = document.getElementById(labelId);
        if (label) label.textContent = sel.options[sel.selectedIndex]?.text || sel.value;
      }
    }
    [el.filterSort, el.filterGenre, el.filterDecade, el.filterRuntime, el.regionSelect].forEach(sel => {
      if (sel) {
        sel.addEventListener('change', (e) => {
          if (e.target.id === 'resultsRuntime') {
            window.homeFilterRuntime = e.target.value;
          }
          currentPage = 1;
          applyFiltersAndRender();
          syncFilterLabel(e.target);
          syncHomeFilterButtonState();
          try { e.target.blur(); } catch (err) { console.warn('[Select Element Blur]', err); }
        });
      }
    });
    [el.vpnToggleBtnInline].forEach(btn => {
      if (btn) {
        btn.addEventListener('click', (e) => {
          try { e.currentTarget.blur(); } catch (err) { console.warn('[Button Element Blur]', err); }
        });
      }
    });

    function setHomeTab(tabName) {
      if (!tabName) return;
      activeTab = tabName;
      currentPage = 1;
      const tabBtns = document.querySelectorAll('#categoriesBar .tab-btn');
      tabBtns.forEach(b => b.classList.toggle('active', b.dataset.tab === tabName));
      renderActiveGrid();
    }
    window.setHomeTab = setHomeTab;

    if (el.tabBtns) {
      el.tabBtns.forEach(btn => {
        btn.addEventListener('click', (e) => {
          const tab = e.currentTarget.dataset.tab;
          if (tab) setHomeTab(tab);
        });
      });
    }
    toggleClearSyncBtn();
    const urlParams = new URLSearchParams(window.location.search);
    const sharedMovieId = urlParams.get('movie');
    const sharedTvId = urlParams.get('tv');
    const sharedActorId = urlParams.get('actor') || urlParams.get('person');
    if (sharedMovieId && el.quickSearchInput) { tmdbFetch(`https://api.themoviedb.org/3/movie/${sharedMovieId}?api_key=${TMDB_API_KEY}`).then(r => r.json()).then(movie => { if (movie.id) { movie.__mediaType = 'movie'; el.quickSearchInput.value = movie.title; if (el.clearSearchBtn) el.clearSearchBtn.classList.remove('hidden'); renderSingleMovieResult(movie); window.history.replaceState({}, document.title, window.location.pathname); } }).catch((e) => { console.warn('[Shared Movie URL Fetch]', e); }); }
    else if (sharedTvId && el.quickSearchInput) { tmdbFetch(`https://api.themoviedb.org/3/tv/${sharedTvId}?api_key=${TMDB_API_KEY}`).then(r => r.json()).then(show => { if (show.id) { show.__mediaType = 'tv'; el.quickSearchInput.value = show.name; if (el.clearSearchBtn) el.clearSearchBtn.classList.remove('hidden'); renderSingleMovieResult(show); window.history.replaceState({}, document.title, window.location.pathname); } }).catch((e) => { console.warn('[Shared TV URL Fetch]', e); }); }
    else if (sharedActorId) { openActorPage(Number(sharedActorId)); window.history.replaceState({}, document.title, window.location.pathname); }
    const rawRoute = parseRouteInfo();
    if (rawRoute) {
      resolveRouteToId(rawRoute).then(initialRoute => {
        if (!initialRoute || !initialRoute.id) return;
        if (initialRoute.type === 'film') {
          const existing = scannedMovies.find(m => m.id === initialRoute.id && (m.mediaType || 'movie') === (initialRoute.mediaType || 'movie'));
          if (existing) openMoviePage(existing.slug ? existing : { ...existing, slug: initialRoute.slug }, false);
          else openMoviePageById(initialRoute.id, '', initialRoute.mediaType || 'movie', false, initialRoute.slug);
        } else if (initialRoute.type === 'actor') {
          openActorPage(initialRoute.id, '', initialRoute.role || '', false);
        } else if (initialRoute.type === 'cast') {
          const existing = scannedMovies.find(m => m.id === initialRoute.id && (m.mediaType || 'movie') === (initialRoute.mediaType || 'movie'));
          const p = existing
            ? openMoviePage(existing.slug ? existing : { ...existing, slug: initialRoute.slug }, false)
            : openMoviePageById(initialRoute.id, '', initialRoute.mediaType || 'movie', false, initialRoute.slug);
          Promise.resolve(p).then(() => {
            openFullCastModal(true, false);
          });
        }
      });
    }
    const DB_NAME = 'UnwatchdDB';
    const DB_VERSION = 1;
    const STORE_NAME = 'scans';

    // One shared connection, opened on first use (this used to open a new one on every call
    // and never close it). A failed open is not remembered, so the next call tries again.
    let dbPromise = null;
    function openDB() {
      if (dbPromise) return dbPromise;
      dbPromise = new Promise((resolve) => {
        if (!window.indexedDB) return resolve(null);
        let req;
        try { req = indexedDB.open(DB_NAME, DB_VERSION); } catch (e) { return resolve(null); }
        req.onupgradeneeded = (e) => {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(STORE_NAME)) {
            db.createObjectStore(STORE_NAME);
          }
        };
        req.onsuccess = () => {
          const db = req.result;
          db.onversionchange = () => { db.close(); dbPromise = null; };
          db.onclose = () => { dbPromise = null; };
          resolve(db);
        };
        req.onerror = () => resolve(null);
        req.onblocked = () => resolve(null);
      }).then((db) => { if (!db) dbPromise = null; return db; });
      return dbPromise;
    }

