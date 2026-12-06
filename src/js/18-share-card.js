    // =========================================================================
    // SHARE IMAGE: "41 of my 66 films are streaming tonight." as a 9:16 picture
    // (Instagram stories, chats). Drawn in the browser from the scan: the headline, six posters
    // you can stream tonight, your top services with counts, your name and the address.
    // "Share my results" in the watchlist menu opens a preview; Share hands the picture to the
    // phone's share sheet (it needs a fresh tap, hence the preview), Download saves it.
    // =========================================================================
    const SHARE_W = 1080;
    const SHARE_H = 1920;
    let shareCardBlobUrl = null;
    let shareCardFile = null;

    function shareCardData() {
      const isSubscribed = buildSubscribedMatcher();
      const all = groupMoviesByAvailability(scannedMovies, isSubscribed);
      const perService = {};
      all.stream.forEach(m => {
        const names = (m.regionData?.flatrate || []).filter(isSubscribed).map(cleanProviderName);
        new Set(names).forEach(n => { perService[n] = (perService[n] || 0) + 1; });
      });
      const services = Object.keys(perService).sort((a, b) => perService[b] - perService[a]).slice(0, 3).map(name => ({ name, count: perService[name] }));
      const posters = [...all.stream].filter(m => m.poster)
        .sort((a, b) => (b.popularity || 0) - (a.popularity || 0)).slice(0, 6)
        .map(m => m.poster.replace('/w500/', '/w342/'));
      const user = (localStorage.getItem('ps_username') || '').trim();
      const friend = isFriendMatchActive ? (localStorage.getItem('ps_friend_username') || '').trim() : '';
      return { streaming: all.stream.length, total: scannedMovies.length, services, posters, user, friend };
    }

    // TMDB's pictures come through the site's own /tmdb-img/ path (a rewrite in vercel.json), so
    // the canvas counts them as the site's own and can still be saved as a picture.
    function loadShareImage(src) {
      if (src && src.startsWith('https://image.tmdb.org/t/p/')) src = '/tmdb-img/' + src.slice('https://image.tmdb.org/t/p/'.length);
      return new Promise(resolve => {
        if (!src) return resolve(null);
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = src;
      });
    }

    function roundedRectPath(ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    }

    // Draws an image to fill a rounded box (cropped like object-fit: cover).
    function drawCover(ctx, img, x, y, w, h, r) {
      ctx.save();
      roundedRectPath(ctx, x, y, w, h, r);
      ctx.clip();
      ctx.fillStyle = '#1d1d20';
      ctx.fillRect(x, y, w, h);
      if (img) {
        const scale = Math.max(w / img.width, h / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
      }
      ctx.restore();
    }

    // Word-wraps runs of differently styled text (the ember number, then the rest) into lines.
    function wrapRuns(ctx, runs, maxWidth) {
      const words = [];
      runs.forEach(run => run.text.split(/(\s+)/).filter(Boolean).forEach(w => words.push({ ...run, text: w })));
      const lines = [[]];
      let width = 0;
      words.forEach(word => {
        ctx.font = word.font;
        const w = ctx.measureText(word.text).width;
        const isSpace = /^\s+$/.test(word.text);
        if (!isSpace && width + w > maxWidth && lines[lines.length - 1].length) {
          lines.push([]);
          width = 0;
        }
        if (isSpace && !lines[lines.length - 1].length) return;
        lines[lines.length - 1].push({ ...word, width: w });
        width += w;
      });
      return lines;
    }

    async function drawShareCard(data) {
      const serif = '"DM Serif Display", Georgia, serif';
      const sans = '"DM Sans", system-ui, sans-serif';
      try {
        await Promise.all([
          document.fonts.load(`400 110px ${serif}`),
          document.fonts.load(`italic 400 110px ${serif}`),
          document.fonts.load(`600 40px ${sans}`),
          document.fonts.load(`500 40px ${sans}`)
        ]);
      } catch (e) { logIgnored('share card fonts', e); }

      const canvas = document.createElement('canvas');
      canvas.width = SHARE_W;
      canvas.height = SHARE_H;
      const ctx = canvas.getContext('2d');
      // Instagram lays its own bars over the top and bottom of a story, so the content keeps
      // clear of both edges (the posters shrink to fit what's left).
      const pad = 96;
      const padTop = 190;
      const padBottom = 230;
      const inner = SHARE_W - pad * 2;
      const ink = '#f4f0e8';
      const muted = '#a5a097';
      ctx.fillStyle = '#0a0a0b';
      ctx.fillRect(0, 0, SHARE_W, SHARE_H);
      ctx.textBaseline = 'alphabetic';

      // Wordmark: the site's own logo file and the name, in the top bar's proportions
      // (.brand: 26px mark, 10px gap, 20px/700 type at -0.02em, scaled up 2.2×).
      let y = padTop;
      const markSize = 57;
      const mark = await loadShareImage('/icons/icon-512-transparent.png');
      if (mark) ctx.drawImage(mark, pad, y, markSize, markSize);
      ctx.fillStyle = ink;
      ctx.font = `700 44px ${sans}`;
      if ('letterSpacing' in ctx) ctx.letterSpacing = '-0.88px';
      const capHeight = ctx.measureText('Unwatchd').actualBoundingBoxAscent || 31;
      ctx.fillText('Unwatchd', mark ? pad + markSize + 22 : pad, Math.round(y + markSize / 2 + capHeight / 2));
      if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
      y += markSize + 52;

      // Headline, the number in ember italics like on the site.
      const size = 100;
      const lead = Math.round(size * 1.08);
      const numberText = data.streaming === 0 ? 'None' : data.streaming.toLocaleString('en-US');
      const rest = data.friend
        ? ` of the ${data.total.toLocaleString('en-US')} films we both want to see ${data.streaming === 1 ? 'is' : 'are'} streaming tonight.`
        : ` of my ${data.total.toLocaleString('en-US')} ${data.total === 1 ? 'film' : 'films'} ${data.streaming === 1 ? 'is' : 'are'} streaming tonight.`;
      const lines = wrapRuns(ctx, [
        { text: numberText, font: `italic 400 ${size}px ${serif}`, color: '#ff5a36' },
        { text: rest, font: `400 ${size}px ${serif}`, color: ink }
      ], inner);
      lines.forEach(line => {
        y += lead;
        let x = pad;
        line.forEach(word => {
          ctx.font = word.font;
          ctx.fillStyle = word.color;
          ctx.fillText(word.text, x, y);
          x += word.width;
        });
      });
      y += 60;

      // Footer first (pinned to the bottom), then the services above it; the posters get the rest.
      const footerY = SHARE_H - padBottom;
      const names = [data.user, data.friend].filter(Boolean).join(' & ');
      ctx.font = `500 36px ${sans}`;
      ctx.fillStyle = muted;
      ctx.fillText(names ? `${names}  ·  unwatchd.online` : 'unwatchd.online', pad, footerY);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.11)';
      ctx.fillRect(pad, footerY - 72, inner, 2);

      const rowH = 76;
      const servicesTop = footerY - 72 - 40 - data.services.length * rowH;
      const logos = await Promise.all(data.services.map(s => loadShareImage(typeof getProviderLogoUrl === 'function' ? getProviderLogoUrl(s.name) : null)));
      data.services.forEach((s, i) => {
        const rowY = servicesTop + i * rowH;
        const logo = 60;
        drawCover(ctx, logos[i], pad, rowY, logo, logo, 14);
        ctx.font = `500 40px ${sans}`;
        ctx.fillStyle = ink;
        ctx.fillText(s.name, pad + logo + 28, rowY + 44);
        ctx.font = `500 40px ${sans}`;
        ctx.fillStyle = muted;
        const count = String(s.count);
        ctx.fillText(count, SHARE_W - pad - ctx.measureText(count).width, rowY + 44);
      });

      // Posters: up to six in a grid of three, as large as the space between allows.
      const gap = 24;
      const images = await Promise.all(data.posters.map(loadShareImage));
      const n = images.length;
      if (n) {
        const cols = Math.min(3, n);
        const rows = Math.ceil(n / cols);
        const room = servicesTop - 48 - y;
        let w = (inner - gap * (cols - 1)) / cols;
        let h = w * 1.5;
        if (rows * h + (rows - 1) * gap > room) {
          h = (room - (rows - 1) * gap) / rows;
          w = h / 1.5;
        }
        const gridW = cols * w + (cols - 1) * gap;
        const left = pad + (inner - gridW) / 2;
        images.forEach((img, i) => {
          const c = i % cols;
          const r = Math.floor(i / cols);
          drawCover(ctx, img, left + c * (w + gap), y + r * (h + gap), w, h, 18);
        });
      }

      return new Promise(resolve => canvas.toBlob(blob => resolve(blob), 'image/png'));
    }

    async function openShareCard() {
      closeAllCustomFilterPopovers();
      if (!scannedMovies.length) return;
      trackEvent('share_open');
      openCustomPopup('Share your results', `<div class="share-card">
          <div id="shareCardPreview" class="share-card-preview"><p class="share-card-status">Making your image…</p></div>
          <div id="shareCardActions" class="share-card-actions"></div>
        </div>`);
      let blob = null;
      try { blob = await drawShareCard(shareCardData()); } catch (e) { logIgnored('drawShareCard', e); }
      const preview = document.getElementById('shareCardPreview');
      const actions = document.getElementById('shareCardActions');
      if (!preview || !actions) return; // closed meanwhile
      if (!blob) {
        preview.innerHTML = '<p class="share-card-status">Couldn\'t make the image. Try again in a moment.</p>';
        return;
      }
      if (shareCardBlobUrl) URL.revokeObjectURL(shareCardBlobUrl);
      shareCardBlobUrl = URL.createObjectURL(blob);
      shareCardFile = new File([blob], 'unwatchd.png', { type: 'image/png' });
      preview.innerHTML = `<img src="${shareCardBlobUrl}" alt="Your results as an image: the films on your watchlist you can stream tonight">`;
      const canShare = !!(navigator.canShare && navigator.canShare({ files: [shareCardFile] }));
      actions.innerHTML = canShare
        ? '<button type="button" class="btn btn-primary" onclick="shareCardShare()">Share image</button><button type="button" class="btn btn-quiet" onclick="shareCardDownload()">Download</button>'
        : '<button type="button" class="btn btn-primary" onclick="shareCardDownload()">Download image</button>';
    }

    async function shareCardShare() {
      if (!shareCardFile) return;
      trackEvent('share_image');
      try {
        await navigator.share({ files: [shareCardFile], text: 'What I can stream from my watchlist tonight · unwatchd.online' });
      } catch (e) {
        if (e && e.name !== 'AbortError') shareCardDownload(); // the share sheet failed: save it instead
      }
    }

    function shareCardDownload() {
      if (!shareCardBlobUrl) return;
      trackEvent('share_image');
      const a = document.createElement('a');
      a.href = shareCardBlobUrl;
      a.download = 'unwatchd.png';
      document.body.appendChild(a);
      a.click();
      a.remove();
    }
