# Unwatchd

Single-page web app (unwatchd.online) that scans Letterboxd watchlists and shows where
each film streams. Hosted on Vercel; `api/proxy.js` is a serverless function that fetches
Letterboxd pages (letterboxd.com only).

## Layout
- `index.html` – markup + the app's own CSS (`<style>` block). Loads `styles.css` and `app.js`.
- `src/js/*.js` – the app's JavaScript, split by area. Files are concatenated **in filename
  order** into one classic script, so all functions and variables are shared globals
  (inline `onclick=` handlers in the HTML rely on this). Keep that in mind when moving code.
- `src/css/tailwind.css` + `tailwind.config.cjs` – Tailwind v3 input/config.
- `app.js`, `styles.css` – **generated**, never edit by hand.
- `service-worker.js` – retired: it only unregisters itself for browsers that installed it
  from an older version. Keep it deployed, don't add to it, and don't register a new one.
- `api/proxy.js` – only allows `letterboxd.com/<user>/watchlist/page/<n>/` and caches
  pages at the edge for 2 minutes. If the app needs other Letterboxd pages, widen
  `WATCHLIST_PAGE_PATH` deliberately.
- `api/justwatch.js` – one fixed JustWatch GraphQL lookup (TMDB id + title + country, matched on
  the TMDB id) that returns each service's direct link to the title; cached at the edge for hours.
  The client side is `getJustWatchLink()` in `02-providers-regions.js`: Watch buttons use the direct
  link when known and fall back to the service's search/home URL. It also returns each service's lowest rent and
  buy price (`getJustWatchPrices()`, `formatPrice()`), shown in the film page's Rent or buy list; no price,
  no number. `until` is the last day on a service (`getLeavingDate()`): within 30 days it replaces "Included" in the
  watch box ("Leaves 14 January", "14 days left" on a tile). Keep it to one line, the box lines up with the cast.
  Many services have no dates (Netflix), so no date never means "staying". It's JustWatch's own website
  API, not an official one, so it can change; keep the fallback, and keep JustWatch attributed.
- `api/leaving.js` – the films leaving a country's big services within a month (JustWatch), one shared list per
  country kept in Upstash Redis for 12 hours. `leavingForYou()` in `15-results-hero.js` compares it with the watchlist:
  a film counts only when every one of the visitor's services that has it has a last day (`leavingSoon` line,
  "8 days left" on the poster). Month-end dates are often renewed, so keep the wording modest.
- `og-image.png` – link preview image (1200×630) referenced by the `og:`/`twitter:` meta tags.
  Source is `scripts/og-image.html`; re-render with `node scripts/render-og-image.mjs`. When it
  changes, bump the `?v=` on every og-image URL (index/about/privacy.html, `api/film-page.js`)
  so chat apps fetch the new one instead of their cached copy.
- `api/film-page.js` serves /film and /series pages with their own meta tags and the title's plot, director
  and cast in the HTML (`factsHtml()`; only things visitors see on the page too). Titles that are unavailable in
  our countries or little known get `googlebot: noindex`. `api/sitemap-films.js` lists only a few hundred well-known,
  available titles. Keep both strict: Google stopped showing the site in December 2026, probably over thousands of thin pages.
- Share image (`src/js/18-share-card.js`): "Share my results" draws a 1080×1920 story card on a
  canvas (headline, 6 posters, top services, name + address) and opens the share sheet or downloads
  it. Posters load through the same-origin `/tmdb-img/` rewrite in `vercel.json` so the canvas
  isn't tainted; keep that rewrite. Text stays inside Instagram's top/bottom safe zones.

## Build
After changing anything in `src/` or Tailwind classes in `index.html`:

    npm install   # first time only
    npm run build:assets

Commit the regenerated `app.js` and `styles.css` together with the source change.

## Counters
- Anonymous totals only, in Upstash: `trackEvent()` in `01-core.js` -> `api/event.js` (the `EVENTS` list) -> `/api/stats`.
  Each finished scan also adds 1 per picked service and 1 to a watchlist size group (`trackScanDetails()`).
  Never a username, an IP address or several values stored together. `privacy.html` describes what is counted:
  update it, and its date, when adding a kind of counter.
- `api/_services.js` is **generated** by the build from `ALLOWED_SERVICES`; commit it too.

## Scan data
- Film matching (`findBestMediaMatch` in `src/js/11-search-matching.js`) follows rules measured
  against real data; the comment above `findBestTmdbMatch` explains them. After changing it,
  run `node scripts/match-accuracy.mjs` and compare with the numbers it printed before.
- The saved scan lives in IndexedDB only (`saveScanToStorage`). Per film it keeps providers for
  the regions in `REGION_META`, as slim entries (`slimProviderForStorage`).
- On a return visit, at most once a day, `autoCheckAvailability()` re-reads TMDB providers (not Letterboxd)
  for up to 300 films not streaming for you, marking any that arrived on your services ("New", the "just
  arrived" line), and up to 300 that are, moving the ones that left. If a big share seems to leave at once it keeps the old data. Scan and check store providers the same way (`slimProviderResults`).
- TMDB files free services (SVT Play, Pluto TV, Tubi...) under `free`/`ads`, not `flatrate`. `foldFreeIntoStreaming()`
  folds them into `flatrate` wherever watch/providers results come in; call it on any new provider fetch.
- `getCanonicalProvider(p, isRentBuy, region)`: pass the region the provider data belongs to
  whenever it isn't the region being viewed (the scan stores all regions at once).

## Design rules
The "film-night" design: the films carry the colour, the interface is near-black and type.
Tokens and components live in the "FILM-NIGHT WORLD" block at the end of the `<style>` in
`index.html`; product brief in `PRODUCT.md`, direction in `.impeccable/surfaces/index-html.md`.
- Colours: ground `#0a0a0b`, raised surface `#151517`, hairlines `rgba(255,255,255,.11)`, text
  `#f4f0e8`, muted `#a5a097`. One accent, ember `#ff5a36`. `tailwind.config.cjs` maps Tailwind's
  blue/indigo/purple/sky to ember and gray/slate/zinc/neutral to the warm ink scale, so stock
  utility classes in generated markup stay in palette. No navy, no glass, no gradients as decoration.
- Type: DM Serif Display for display lines and section titles (always weight 400), DM Sans for
  everything else; both served from `/fonts/`. Three weights only: 400 text, 500 controls, 600
  emphasis (the wordmark is the one 700). Sizes from 12/13/14/15/16/17/18/20 plus the serif display
  sizes. No text below 12px, no letter-spaced capitals, no other faces (ratings show the IMDb logo,
  `IMDB_TAG_HTML`; under posters a star). The "Type system" block at the end of the `<style>` folds older utility classes
  (font-black, uppercase, tracking-*, text-[10px]) into these rules.
  Each kind of text has one look everywhere (page title, details line, synopsis, lede, card title,
  card line, field label/value, panel title, buttons): the "Type roles" block at the very end of the
  `<style>` sets them and lists the values. New text should use one of those roles, not a new size.
- Buttons are pills (`.btn`, `.btn-primary`, `.btn-quiet`, `.ghost-btn`, `.link-btn`), sentence
  case, never all caps. No small labels above headings.
- Components follow the "Design system" block just before "Type roles" (end of the `<style>`): corners
  (`--r-xs/sm/img/panel/pill`), heights (`--h-lg` 52, `--h-md` 44, `--h-sm` 36), button kinds, the 44px
  round icon button, selected states, fields, `--line`/`--line-strong`, surfaces (no blur), shadows
  (`--shadow-float`, `--shadow-badge`), icon sizes, menu rows, badges, press/hover (`--press`, `--lift`),
  durations (`--t-fast/med/slow`) and section spacing (`--gap-section`). Its header comment lists the
  values; new components should use these tokens, not new numbers.
- No emoji as icons. Inline SVG or nothing. Region flags are the exception.
- `/?example` ("See an example" under the form, `19-example.js`): the results page with two dozen well-known films.
  While `isExample` is on nothing is saved and `hasScan()` is false; check it in anything new that stores or compares scans.
- Landing: the whole scan form is one bar (`.ask-bar`: username, optional friend, "Streaming on"
  pill, button) that stacks into a card on phones. "Streaming on" grows the bar itself downwards
  into a card of service chips (a second grid row); picks apply as you tap. While scanning, the bar
  itself shows the progress. "Change watchlist" on the results puts `body.landing-mode` on, which hides the
  results until "Back to your results". "Your services" (`openServicesPopup()`) changes services in
  a popup on the results with no rescan (the scan keeps every service). The results bar sits in the
  top bar from 640px (a row of links from 1280px, one name-with-menu control below that); on phones
  it's the name in the line under the headline ("From hamplars's watchlist ▾ · …"), same menu. When a saved
  scan comes back on a later visit, the headline opens with a time-of-day greeting (`returnGreeting()`)
  until a new scan starts. The poster wall drifts (CSS), still for reduced motion.
- Posters stay clear: title, service logos (or year) and the IMDb rating (a quiet star, `RATING_STAR_HTML`, not the yellow logo)
  go under them (`posterCaptionHTML()` in `17-pages.js`); on phones the results grid leaves the title out, the poster says it;
  only a status sits on the poster, top left (`.poster-flags`: New, days left, VPN, Watchlist, not out yet).
  Service logos are never overlapped. Details lines ("IMDb 8.0 · 2016 · 2h 9m") come from `metaLineHTML()`, which hides the
  dot that would start a wrapped row.
- Where to watch is one grey box with everything in it, the same design on every screen (the owner wants it framed and identical
  on phone and laptop): thin lines between the parts, no boxes inside the box. Rent or buy and Other services are rows along the
  bottom: side by side from 640px (so the box stays as tall as the cast), under each other on phones.
- `about.html`, `privacy.html` and `404.html` share `pages.css` (same tokens, top bar and footer as the app; written by hand).
- Film, person and cast pages build from the shared pieces in `src/js/17-pages.js`
  (`posterCardHTML`, `personCardHTML`, `pageNavHTML`, `pageFooterHTML`), so a film or a person looks
  the same everywhere. Section headings are `.section-head` > `.section-title` (serif).
- Top bar: the search field itself (Ctrl/⌘K focuses it) and the region. The VPN switch lives in the results
  tools and the film page's watch box, where it has an effect. Filters and VPN are quiet text buttons
  (no outline; on shows as the ember count or dot), so the title field is the one outlined shape on the row.
- Pictures stay clear: no dark layer over a whole still. What keeps words readable is a soft dark patch behind the
  text itself (`.hero-copy::before`, `.person-hero-text::before`, `.pick-body::before`). On Tonight's pick its strength
  follows how bright the still is there (`shadeTonightPick()`). After changing any of it, check with a plain white still.
- Edges: posters, photos and the pick have a faint inner edge (`--edge`), service logos a slightly stronger one, so dark
  ones don't melt into the page. No frames round pictures. Text buttons at the end of a row line up with the page's right edge.
- The lines under the results headline share one row from 640px (`.results-info`).
- Motion (`src/js/16-motion.js`): feedback on press (`:active`), springs via `springTo()` for
  anything you can touch, interruptible from the current position, the phone filter sheet
  (`createSheet()`) drags and flicks closed. Respect `prefers-reduced-motion` (instant or fade instead of slide).

## Conventions
- Only IMDb ratings are shown (fetched via Cinemeta, cached 14 days). TMDB vote averages
  are used internally for ranking only.
- All TMDB requests go through `tmdbFetch()` (concurrency cap + retry on 429/5xx).
- Swallowed errors use `logIgnored(context, e)`; open the site with `?debug` to see them.
- Streaming data comes from JustWatch via TMDB and must stay attributed.
- A film that isn't anywhere yet is "Not out yet" or "In cinemas" (`filmReleaseStatus()`): TMDB's cinema/digital
  dates for the region on the film page (`release_dates`), the film's release date in the results grid.

Note: the script is deliberately not called `build` – Vercel would then try to run it and
expect a `public/` output folder. Vercel just serves the committed files as-is.
