(() => {
  'use strict';
  const text = window.siteLanguage?.text ?? (phrase => phrase);
  const setting = document.querySelector('meta[name="danmaku-api"]')?.content.trim();
  if (!setting) return;
  let api;
  try {
    const url = new URL(setting);
    if (url.protocol !== 'https:' || url.username || url.password) return;
    api = new URL('/v1/comments', url);
  } catch { return; }

  const flightMs = 8000;
  const frames = new Map();
  const filename = video => new URL(video.getAttribute('src'), location.href).pathname.split('/').pop();
  const isPhoto = media => media?.tagName === 'IMG';
  const secondNow = media => isPhoto(media) ? 0 : Math.max(0, Math.floor(media.currentTime));
  const frameStart = second => Math.floor(second / 60) * 60;
  const valid = comment => comment && typeof comment.id === 'string' &&
    Number.isInteger(comment.second) && comment.second >= 0 && typeof comment.text === 'string';

  function retrieve(key, start) {
    const id = key + ':' + start;
    const cached = frames.get(id);
    if (cached && Date.now() - cached.fetched < 30000) return cached.promise;
    const url = new URL(api.href);
    url.searchParams.set('video', key);
    url.searchParams.set('second', String(start));
    const promise = fetch(url, { credentials: 'omit' })
      .then(response => response.ok ? response.json() : null)
      .then(result => Array.isArray(result?.comments) ? result.comments.filter(valid) : null)
      .catch(() => null);
    frames.set(id, { fetched: Date.now(), promise });
    return promise;
  }

  function attachDanmaku(prefix, activeVideo) {
    const layer = document.getElementById(prefix + '-danmaku-layer');
    const toggle = document.getElementById(prefix + '-danmaku-toggle');
    const form = document.getElementById(prefix + '-danmaku-form');
    const input = document.getElementById(prefix + '-danmaku-input');
    const status = document.getElementById(prefix + '-danmaku-status');
    const submit = form.querySelector('button[type="submit"]');
    const seen = new Set();
    let video = null;
    let lastSecond = -1;
    let lane = 0;
    let activeEpoch = 0;

    function setComposerOpen(open) {
      form.hidden = !open;
      toggle.setAttribute('aria-expanded', String(open));
      if (prefix === 'carousel') {
        // On phones, keep the video and its timestamp still while typing.
        const hold = open && (isPhoto(video) || phoneLayout.matches);
        window.dispatchEvent(new CustomEvent('lyc:carousel-composer', { detail: { open: hold } }));
      }
      if (open) input.focus();
    }

    function render(comment) {
      if (seen.has(comment.id) || layer.childElementCount >= 12) return;
      const line = document.createElement('span');
      line.className = 'danmaku-line';
      line.style.setProperty('--danmaku-flight-time', flightMs + 'ms');
      line.style.top = (12 + (lane++ % 5) * 9) + '%';
      line.textContent = comment.text;
      seen.add(comment.id);
      layer.append(line);
      setTimeout(() => line.remove(), flightMs + 100);
    }

    function onTime() {
      if (!video || isPhoto(video)) return;
      const second = secondNow(video);
      if (second < lastSecond || second > lastSecond + 2) {
        layer.replaceChildren();
        seen.clear();
        lane = 0;
      }
      if (second === lastSecond) return;
      lastSecond = second;
      const epoch = activeEpoch;
      const key = filename(video);
      const start = frameStart(second);
      retrieve(key, start).then(comments => {
        if (epoch !== activeEpoch || !video || !comments) return;
        const now = secondNow(video);
        comments.filter(comment => comment.second >= now - 1 && comment.second <= now).forEach(render);
      });
      if (second - start >= 55) void retrieve(key, start + 60);
    }

    function updateVideo() {
      const current = activeVideo();
      if (current === video) return;
      video?.removeEventListener('timeupdate', onTime);
      video?.removeEventListener('seeked', onTime);
      video = current;
      const epoch = ++activeEpoch;
      lastSecond = -1;
      lane = 0;
      seen.clear();
      layer.replaceChildren();
      status.textContent = '';
      setComposerOpen(false);
      input.value = '';
      toggle.hidden = !video || isPhoto(video);
      if (!video) return;
      if (isPhoto(video)) {
        retrieve(filename(video), 0).then(comments => {
          if (epoch !== activeEpoch || !comments) return;
          toggle.hidden = false;
          if (comments.length) window.dispatchEvent(new Event('lyc:carousel-photo-comments'));
          comments.slice(-8).forEach((comment, index) => setTimeout(() => {
            if (epoch === activeEpoch) render(comment);
          }, index * 400));
        });
        return;
      }
      video.addEventListener('timeupdate', onTime);
      video.addEventListener('seeked', onTime);
      onTime();
    }

    toggle.addEventListener('click', () => setComposerOpen(form.hidden));
    if (prefix === 'carousel') {
      document.addEventListener('click', event => {
        if (form.hidden) return;
        const path = event.composedPath();
        if (!path.includes(form) && !path.includes(toggle)) setComposerOpen(false);
      }, { capture: true });
    }
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (!video || video !== activeVideo() || toggle.hidden || submit.disabled) return;
      const message = input.value.trim();
      if (![...message].length || [...message].length > 80) {
        status.textContent = text('请输入 1 至 80 个字符。');
        return;
      }
      const epoch = activeEpoch;
      const key = filename(video);
      const second = secondNow(video);
      submit.disabled = true;
      status.textContent = text('发送中…');
      const request = new AbortController();
      const timer = setTimeout(() => request.abort(), 8000);
      try {
        const response = await fetch(api, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ video: key, second, text: message }),
          credentials: 'omit',
          signal: request.signal
        });
        if (!response.ok) throw new Error(response.status === 429 ? '发送太频繁，请稍后再试。' : '暂时没发出去，请稍后再试。');
        const { comment } = await response.json();
        if (!valid(comment)) throw new Error('没有收到保存确认，请稍后检查。');
        frames.delete(key + ':' + frameStart(comment.second));
        if (epoch === activeEpoch) {
          status.textContent = text('已保存');
          if (input.value.trim() === message) input.value = '';
          if (isPhoto(video)) window.dispatchEvent(new Event('lyc:carousel-photo-comments'));
          render(comment);
        }
      } catch (error) {
        if (epoch === activeEpoch) status.textContent = text(error.name === 'AbortError' || error instanceof TypeError
          ? '网络暂不可用，请稍后再试。' : error.message);
      } finally {
        clearTimeout(timer);
        submit.disabled = false;
      }
    });

    updateVideo();
    return updateVideo;
  }

  const viewer = document.querySelector('#carousel-viewer');
  const media = viewer.querySelector('.carousel-viewer-media');
  const home = document.querySelector('#page-home');
  const hero = home.querySelector('.hero');
  const phoneLayout = window.matchMedia('(max-width:760px) and (orientation:portrait), (max-width:1000px) and (max-height:520px) and (pointer:coarse)');
  const updateViewer = attachDanmaku('viewer', () => viewer.open ? media.querySelector('video') : null);
  const updateCarousel = attachDanmaku('carousel', () => {
    if (home.hidden || viewer.open) return null;
    const active = hero.querySelector('.hero-image.is-active');
    if (!active) return null;
    // A video slide's poster is presentation only, not a photo comment target.
    if (active.classList.contains('hero-video')) return active.querySelector('video');
    return active.querySelector('img:not(.hero-poster)');
  });
  new MutationObserver(updateViewer).observe(media, { childList: true });
  new MutationObserver(() => { updateViewer(); updateCarousel(); }).observe(viewer, { attributes: true, attributeFilter: ['open'] });
  new MutationObserver(updateCarousel).observe(hero, { attributes: true, attributeFilter: ['data-active-slide'] });
  new MutationObserver(updateCarousel).observe(home, { attributes: true, attributeFilter: ['hidden'] });
  phoneLayout.addEventListener('change', updateCarousel);
})();
