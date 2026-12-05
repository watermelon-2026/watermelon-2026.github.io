(() => {
  'use strict';
  const setting = document.querySelector('meta[name="danmaku-api"]')?.content.trim();
  if (!setting) return; // Nothing is sent and no entry point is shown before deployment.
  let api;
  try {
    const url = new URL(setting);
    if (url.protocol !== 'https:' || url.username || url.password) return;
    api = new URL('/v1/comments', url);
  } catch { return; }
  const viewer = document.querySelector('#carousel-viewer');
  const media = viewer.querySelector('.carousel-viewer-media');
  const layer = viewer.querySelector('#viewer-danmaku-layer');
  const toggle = viewer.querySelector('#viewer-danmaku-toggle');
  const form = viewer.querySelector('#viewer-danmaku-form');
  const input = viewer.querySelector('#viewer-danmaku-input');
  const status = viewer.querySelector('#viewer-danmaku-status');
  const submit = form.querySelector('button[type="submit"]');
  const frames = new Map();
  const seen = new Set();
  let video = null, lastSecond = -1, lane = 0, activeEpoch = 0, timer = null;
  const filename = node => new URL(node.getAttribute('src'), location.href).pathname.split('/').pop();
  const secondNow = node => Math.max(0, Math.floor(node.currentTime));
  const valid = x => x && typeof x.id === 'string' && Number.isInteger(x.second) &&
    x.second >= 0 && typeof x.text === 'string';
  function render(comment) {
    if (!valid(comment) || seen.has(comment.id) || layer.childElementCount >= 12) return;
    const line = document.createElement('span');
    line.className = 'viewer-danmaku-line';
    line.style.top = (12 + (lane++ % 5) * 9) + '%';
    line.textContent = comment.text;
    seen.add(comment.id);
    layer.append(line);
    setTimeout(() => line.remove(), 6100);
  }
  function retrieve(key, start) {
    const id = key + ':' + start;
    const cached = frames.get(id);
    if (cached && Date.now() - cached.fetched < 30000) return cached.promise;
    const url = new URL(api.href);
    url.searchParams.set('video', key);
    url.searchParams.set('second', String(start));
    const promise = fetch(url, { credentials: 'omit' })
      .then(r => r.ok ? r.json() : null)
      .then(r => Array.isArray(r?.comments) ? r.comments.filter(valid) : [])
      .catch(() => []);
    frames.set(id, { fetched: Date.now(), promise });
    return promise;
  }
  function onTime() {
    if (!video || !viewer.open) return;
    const second = secondNow(video);
    if (second < lastSecond || second > lastSecond + 2) {
      layer.replaceChildren();
      seen.clear();
    }
    if (second === lastSecond) return;
    lastSecond = second;
    const epoch = activeEpoch;
    const key = filename(video);
    const start = Math.floor(second / 60) * 60;
    retrieve(key, start).then(comments => {
      if (epoch !== activeEpoch || !viewer.open || !video) return;
      const now = secondNow(video);
      comments.filter(c => c.second >= now - 1 && c.second <= now).forEach(render);
    });
    if (second - start >= 55) void retrieve(key, start + 60);
  }
  function updateVideo() {
    const current = viewer.open ? media.querySelector('video') : null;
    if (current === video) return;
    video?.removeEventListener('timeupdate', onTime);
    video?.removeEventListener('seeked', onTime);
    video = current;
    ++activeEpoch;
    lastSecond = -1;
    seen.clear();
    layer.replaceChildren();
    status.textContent = '';
    if (!video) {
      form.hidden = true;
      toggle.setAttribute('aria-expanded', 'false');
      input.value = '';
      return;
    }
    video.addEventListener('timeupdate', onTime);
    video.addEventListener('seeked', onTime);
    onTime();
  }
  new MutationObserver(updateVideo).observe(viewer, { childList: true, subtree: true, attributes: true, attributeFilter: ['open'] });
  toggle.hidden = false;
  toggle.addEventListener('click', () => {
    form.hidden = !form.hidden;
    toggle.setAttribute('aria-expanded', String(!form.hidden));
    if (!form.hidden) input.focus();
  });
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!video || submit.disabled) return;
    const message = input.value.trim();
    if (![...message].length || [...message].length > 80) {
      status.textContent = '请输入 1 至 80 个字符。';
      return;
    }
    const epoch = activeEpoch;
    const second = secondNow(video);
    submit.disabled = true;
    status.textContent = '发送中…';
    const request = new AbortController();
    timer = setTimeout(() => request.abort(), 8000);
    try {
      const r = await fetch(api, { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ video: filename(video), second, text: message }), credentials: 'omit', signal: request.signal });
      if (!r.ok) throw new Error(r.status === 429 ? '发送太频繁，请稍后再试。' : '暂时没发出去，请稍后再试。');
      const x = await r.json();
      if (!valid(x.comment)) throw new Error('没有收到保存确认，请稍后检查。');
      if (epoch === activeEpoch) {
        status.textContent = '已保存';
        if (input.value.trim() === message) input.value = '';
        render(x.comment);
      }
    } catch (err) {
      if (epoch === activeEpoch) status.textContent = err.name === 'AbortError' || err instanceof TypeError
        ? '网络暂不可用，请稍后再试。' : err.message;
    } finally {
      clearTimeout(timer);
      submit.disabled = false;
    }
  });
  updateVideo();
})();
