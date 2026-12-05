(() => {
  'use strict';
  const viewer = document.querySelector('#carousel-viewer');
  const reveal = viewer?.querySelector('#viewer-reveal');
  const chrome = viewer?.querySelector('#viewer-chrome');
  if (!reveal || !chrome) return;
  const composer = viewer.querySelector('#viewer-danmaku-form');
  const track = viewer.querySelector('#viewer-progress');
  const time = viewer.querySelector('#viewer-time');
  const media = viewer.querySelector('.carousel-viewer-media');
  let timer = 0;
  let video = null;
  let seeking = false;
  function hide(returnFocus = false) {
    clearTimeout(timer);
    if (returnFocus) reveal.focus({ preventScroll: true });
    chrome.removeAttribute('data-visible');
    chrome.setAttribute('inert', '');
    reveal.setAttribute('aria-expanded', 'false');
    reveal.setAttribute('aria-label', '显示播放控件');
  }
  function arm() {
    clearTimeout(timer);
    if (!chrome.hasAttribute('data-visible') || !viewer.open || !composer.hidden || seeking || !video || video.paused) return;
    if (chrome.contains(document.activeElement) && document.activeElement.matches(':focus-visible')) return;
    timer = setTimeout(() => hide(chrome.contains(document.activeElement)), 3500);
  }
  function show() {
    if (!viewer.open) return;
    chrome.removeAttribute('inert');
    chrome.setAttribute('data-visible', '');
    reveal.setAttribute('aria-expanded', 'true');
    reveal.setAttribute('aria-label', '隐藏播放控件');
    arm();
  }
  function stamp(seconds) {
    const n = Number.isFinite(seconds) && seconds >= 0 ? Math.floor(seconds) : 0;
    return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0');
  }
  function paint() {
    const total = video?.duration;
    const pos = video?.currentTime ?? 0;
    track.style.setProperty('--played', Number.isFinite(total) && total > 0 ? Math.min(100, pos / total * 100) + '%' : '0%');
    time.textContent = stamp(pos) + ' / ' + stamp(total);
  }
  function videoEvent(event) {
    paint();
    if (event.type === 'play' || event.type === 'pause' || event.type === 'ended') arm();
  }
  function bindVideo() {
    const next = viewer.open ? media.querySelector('video') : null;
    if (next === video) return;
    const events = ['timeupdate', 'loadedmetadata', 'durationchange', 'play', 'pause', 'ended'];
    events.forEach(event => video?.removeEventListener(event, videoEvent));
    video = next;
    events.forEach(event => video?.addEventListener(event, videoEvent));
    paint();
    arm();
  }
  reveal.addEventListener('click', () => {
    if (chrome.hasAttribute('data-visible')) {
      if (!composer.hidden) viewer.querySelector('#viewer-danmaku-toggle').click();
      hide(chrome.contains(document.activeElement));
    } else {
      show();
    }
  });
  chrome.addEventListener('click', arm);
  chrome.addEventListener('focusout', () => queueMicrotask(arm));
  track.addEventListener('pointerdown', () => { seeking = true; clearTimeout(timer); });
  for (const event of ['pointerup', 'pointercancel']) window.addEventListener(event, () => {if (seeking) { seeking = false; arm(); }});
  new MutationObserver(() => { seeking = false; hide(); bindVideo(); }).observe(viewer, { attributes:true, attributeFilter:['open'] });
  new MutationObserver(bindVideo).observe(media, { childList:true });
  new MutationObserver(arm).observe(composer, { attributes:true, attributeFilter:['hidden'] });
  hide();
  bindVideo();
})();
