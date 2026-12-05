'use strict';

(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const routes = ['home', 'about', 'experience', 'things', 'recognition', 'scholarship'];
  const titles = { about: '关于我', experience: '我的经历', things: '我做过的事', recognition: '一些过往的认可', scholarship: '永超奖学金' };
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const state = { route: 'home', slide: 0, soundOn: false, paused: motion.matches, intro: false, menu: false };
  const header = $('#header');
  const main = $('#main');
  const footer = $('.site-footer');
  const brand = $('.brand');
  const hero = $('.hero');
  const overlay = $('#intro-overlay');
  const mark = $('#intro-mark');
  const skip = $('#intro-skip');
  const slides = $$('.hero-image');
  const slideVideos = slides.map(slide => $('video', slide));
  const slideButtons = slides.map((_, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'carousel-page';
    button.textContent = String(index + 1);
    button.setAttribute('aria-label', '切换到第 ' + (index + 1) + ' 张影像');
    button.addEventListener('click', () => showSlide(index));
    return button;
  });
  $('#carousel-pagination').replaceChildren(...slideButtons);
  const soundButton = $('#carousel-sound');
  const expandButton = $('#carousel-expand');
  const viewer = $('#carousel-viewer');
  let fullscreen = null;
  const menu = $('#menu');
  let carouselTimer = null;
  let whiteAnimation = null;
  let brandAnimation = null;
  let scrollPending = false;
  const INTRO_TIMING = Object.freeze({ hold: 1000, fade: 2000, move: 3000 });
  const entranceKey = 'yongchao-first-entrance-seen';
  const photoDuration = 7000;
  const videoLoadTimeout = 12000;
  const videoEndGrace = 5000;

  function hasSeenIntro() {
    try { return localStorage.getItem(entranceKey) === '1'; } catch { return false; }
  }
  function markIntroSeen() {
    try { localStorage.setItem(entranceKey, '1'); } catch { /* Storage is optional. */ }
  }
  function applyLocks() {
    main.inert = state.intro || state.menu;
    footer.inert = state.intro || state.menu;
    header.inert = state.intro;
  }
  function closeMenu() {
    state.menu = false;
    document.body.classList.remove('menu-open');
    menu.setAttribute('aria-expanded', 'false');
    menu.setAttribute('aria-label', '打开导航');
    applyLocks();
  }
  function updateScroll() {
    scrollPending = false;
    const overHero = state.route === 'home' && hero.getBoundingClientRect().bottom > 0;
    header.classList.toggle('has-scrolled', !overHero);
    if (state.route === 'scholarship') {
      const essay = $('#scholarship-essay');
      const top = essay.getBoundingClientRect().top + window.scrollY;
      const length = Math.max(1, essay.offsetHeight - window.innerHeight + 130);
      const progress = Math.min(1, Math.max(0, (window.scrollY - top + 120) / length));
      $('#reading-progress').style.transform = 'scaleX(' + progress + ')';
      let current = 'scho-intro';
      $$('.essay-section').forEach(section => { if (section.getBoundingClientRect().top <= 155) current = section.id; });
      $$('.essay-toc [data-scroll]').forEach(button => {
        const active = button.dataset.scroll === current;
        button.classList.toggle('is-active', active);
        if (active) button.setAttribute('aria-current', 'location'); else button.removeAttribute('aria-current');
      });
    }
  }
  function setCarouselSound(enabled) {
    state.soundOn = enabled;
    slideVideos.forEach(video => { if (video) video.muted = !enabled; });
    if (!soundButton) return;
    soundButton.setAttribute('aria-pressed', String(enabled));
    soundButton.title = enabled ? '静音' : '开启声音';
  }
  function stopCarousel() {
    window.clearTimeout(carouselTimer);
    carouselTimer = null;
    slideVideos.forEach(video => video?.pause());
  }
  function scheduleNextSlide(delay) {
    window.clearTimeout(carouselTimer);
    carouselTimer = window.setTimeout(() => showSlide(state.slide + 1), delay);
  }
  function startCarousel() {
    if (fullscreen) return;
    stopCarousel();
    if (state.paused || state.intro || state.route !== 'home' || document.hidden) return;
    const video = slideVideos[state.slide];
    if (!video) { scheduleNextSlide(photoDuration); return; }

    if (video.ended) video.currentTime = 0;
    scheduleNextSlide(videoLoadTimeout);
    const loadTimer = carouselTimer;
    video.play().then(() => {
      if (carouselTimer !== loadTimer || !Number.isFinite(video.duration)) return;
      const remaining = (video.duration - video.currentTime) * 1000;
      scheduleNextSlide(remaining + videoEndGrace);
    }, error => {
      if (carouselTimer !== loadTimer) return;
      // Some mobile browsers require a new gesture for another video with sound.
      if (error?.name === 'NotAllowedError' && !video.muted) {
        setCarouselSound(false);
        startCarousel();
      } else {
        scheduleNextSlide(photoDuration);
      }
    });
  }
  function showSlide(index) {
    const next = (index + slides.length) % slides.length;
    const video = slideVideos[next];
    if (next !== state.slide && video && video.currentTime > 0) video.currentTime = 0;
    state.slide = next;
    hero.dataset.activeSlide = String(next + 1);
    if (soundButton) soundButton.hidden = !video;
    if (expandButton) expandButton.hidden = !video;
    slides.forEach((slide, i) => {
      slide.classList.toggle('is-active', i === state.slide);
      slide.setAttribute('aria-hidden', String(i !== state.slide));
    });
    slideButtons.forEach((button, i) => {
      if (i === next) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    });
    startCarousel();
  }
  function finishFullscreen() {
    const view = fullscreen;
    if (!view) return;
    fullscreen = null;
    if (view.mode === 'dialog') view.parent.append(view.video);
    view.video.controls = view.controls;
    expandButton?.focus({ preventScroll: true });
    startCarousel();
  }
  function showFullscreenFallback(view) {
    if (fullscreen !== view) return;
    if (typeof viewer?.showModal !== 'function') { finishFullscreen(); return; }
    view.mode = 'dialog';
    try {
      $('.carousel-viewer-media', viewer).append(view.video);
      openDialog(viewer);
      if (view.wasPlaying) void view.video.play().catch(() => {});
    } catch {
      finishFullscreen();
    }
  }
  function openVideoFullscreen() {
    const video = slideVideos[state.slide];
    if (!video || fullscreen) return;
    const view = { video, parent: video.parentElement, controls: video.controls, wasPlaying: !video.paused, mode: 'native' };
    fullscreen = view;
    window.clearTimeout(carouselTimer);
    carouselTimer = null;
    video.controls = true;
    try {
      if (typeof video.webkitEnterFullscreen === 'function' && video.webkitSupportsFullscreen) {
        video.webkitEnterFullscreen();
      } else if (typeof video.requestFullscreen === 'function' && document.fullscreenEnabled !== false) {
        Promise.resolve(video.requestFullscreen()).catch(() => showFullscreenFallback(view));
      } else {
        showFullscreenFallback(view);
      }
    } catch {
      showFullscreenFallback(view);
    }
  }
  function updatePauseButton() {
    const button = $('#pause-slides');
    button.setAttribute('aria-pressed', String(state.paused));
    button.setAttribute('aria-label', state.paused ? '播放轮播' : '暂停轮播');
    button.firstElementChild.textContent = state.paused ? '▷' : 'Ⅱ';
  }
  function finishIntro() {
    const focusWasOnSkip = document.activeElement === skip;
    state.intro = false;
    if (whiteAnimation) { whiteAnimation.cancel(); whiteAnimation = null; }
    if (brandAnimation) { brandAnimation.cancel(); brandAnimation = null; }
    overlay.hidden = true;
    skip.hidden = true;
    document.body.classList.remove('intro-playing');
    applyLocks();
    markIntroSeen();
    if (focusWasOnSkip) brand.focus({ preventScroll: true });
    updateScroll();
    startCarousel();
  }
  function playIntro() {
    if (motion.matches || state.route !== 'home' || typeof mark.animate !== 'function') { finishIntro(); return; }
    if (state.intro) finishIntro();
    stopCarousel();
    closeMenu();
    window.scrollTo({ top: 0, behavior: 'instant' });
    updateScroll();
    const target = brand.getBoundingClientRect();
    const size = Math.min(window.innerWidth * 0.90, window.innerHeight * 0.86);
    const dx = target.left + target.width / 2 - window.innerWidth / 2;
    const dy = target.top + target.height / 2 - window.innerHeight / 2;
    const scale = target.width / size;
    const origin = 'translate(-50%,-50%) translate(0px,0px) scale(1)';
    const destination = 'translate(-50%,-50%) translate(' + dx + 'px,' + dy + 'px) scale(' + scale + ')';
    const total = INTRO_TIMING.hold + INTRO_TIMING.fade + INTRO_TIMING.move;
    mark.style.width = size + 'px';
    mark.style.height = size + 'px';
    state.intro = true;
    document.body.classList.add('intro-playing');
    applyLocks();
    overlay.hidden = false;
    skip.hidden = false;
    // 0–1s: hold white. 1–3s: fade in place. 3–6s: move while white continues fading.
    whiteAnimation = mark.animate([
      { offset: 0, transform: origin, opacity: 1, filter: 'blur(0px)', easing: 'linear' },
      { offset: INTRO_TIMING.hold / total, transform: origin, opacity: 1, filter: 'blur(0px)', easing: 'cubic-bezier(.35,0,.45,1)' },
      { offset: (INTRO_TIMING.hold + INTRO_TIMING.fade) / total, transform: origin, opacity: 0.13, filter: 'blur(3px)', easing: 'cubic-bezier(.42,0,.28,1)' },
      { offset: 1, transform: destination, opacity: 0, filter: 'blur(5px)' }
    ], { duration: total, fill: 'forwards' });
    // The header logo fades in at its final position during the last second.
    // Navigation is released only after it is fully clear at 6 seconds.
    brandAnimation = brand.animate([
      { offset: 0, opacity: 0, filter: 'blur(7px)' },
      { offset: 0.82, opacity: 0, filter: 'blur(7px)', easing: 'ease-out' },
      { offset: 1, opacity: 1, filter: 'blur(0px)' }
    ], { duration: total, fill: 'forwards' });
    whiteAnimation.finished.then(finishIntro).catch(() => {});
    brandAnimation.finished.catch(() => {});
  }
  function renderRoute(route, focus = false) {
    if (!routes.includes(route)) route = 'home';
    if (state.intro) finishIntro();
    state.route = route;
    document.body.dataset.route = route;
    $$('.page').forEach(page => { page.hidden = page.dataset.page !== route; });
    const activeNav = route === 'recognition' ? 'experience' : route;
    $$('.main-nav a').forEach(a => {
      if (a.getAttribute('href') === '#' + activeNav) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    closeMenu();
    $$('dialog[open]').forEach(dialog => dialog.close());
    window.scrollTo({ top: 0, behavior: 'instant' });
    document.title = titles[route] ? titles[route] + ' · lyc space' : 'lyc space';
    updateScroll();
    startCarousel();
    if (focus) {
      const heading = $('#page-' + route + ' h1');
      heading.setAttribute('tabindex', '-1');
      heading.focus({ preventScroll: true });
    }
  }
  function scrollToElement(id) {
    const target = document.getElementById(id);
    if (!target) return;
    target.scrollIntoView({ behavior: motion.matches ? 'instant' : 'smooth', block: 'start' });
    target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
  }
  function readHash(focus = false) {
    const hash = window.location.hash.slice(1);
    if (hash === 'life') { renderRoute('experience', focus); return; }
    if (routes.includes(hash)) renderRoute(hash, focus);
    else if (hash.startsWith('scho-') && document.getElementById(hash)) {
      renderRoute('scholarship', focus);
      requestAnimationFrame(() => scrollToElement(hash));
    } else {
      renderRoute('home', focus);
      if (hash === 'intro' || hash === 'hello') requestAnimationFrame(() => scrollToElement('hello'));
    }
  }
  function openDialog(dialog) {
    if (typeof dialog.showModal === 'function') {
      dialog.showModal();
      document.body.classList.add('modal-open');
    }
  }
  document.addEventListener('click', event => {
    const jump = event.target.closest('[data-scroll]');
    if (jump) { event.preventDefault(); scrollToElement(jump.dataset.scroll); return; }
    const top = event.target.closest('[data-top]');
    if (top) { window.scrollTo({ top: 0, behavior: motion.matches ? 'instant' : 'smooth' }); return; }
    const anchor = event.target.closest('a[href^="#"]');
    if (anchor) {
      const route = anchor.getAttribute('href').slice(1);
      if (route === 'main') { event.preventDefault(); main.focus({ preventScroll: true }); return; }
      if (routes.includes(route)) {
        event.preventDefault();
        if (window.location.hash === '#' + route) renderRoute(route, true); else window.location.hash = route;
      }
      return;
    }
    if (event.target.closest('[data-dialog="design"]')) { openDialog($('#project-dialog')); return; }
    const photo = event.target.closest('[data-image]');
    if (photo) {
      $('#full-image').src = photo.dataset.image;
      $('#full-image').alt = photo.dataset.caption;
      $('#image-caption').textContent = photo.dataset.caption;
      openDialog($('#image-dialog'));
      return;
    }
    const close = event.target.closest('[data-close]');
    if (close) close.closest('dialog').close();
  });
  $$('dialog').forEach(dialog => {
    dialog.addEventListener('close', () => {
      if (!document.querySelector('dialog[open]')) document.body.classList.remove('modal-open');
    });
    dialog.addEventListener('click', event => {
      const rect = dialog.getBoundingClientRect();
      if (event.target === dialog && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)) dialog.close();
    });
  });
  $('#pause-slides').addEventListener('click', () => { state.paused = !state.paused; updatePauseButton(); startCarousel(); });
  if (soundButton) {
    setCarouselSound(false);
    soundButton.addEventListener('click', () => {
      setCarouselSound(!state.soundOn);
      const video = slideVideos[state.slide];
      if (state.soundOn && video && !state.paused) startCarousel();
    });
  }
  expandButton?.addEventListener('click', openVideoFullscreen);
  viewer?.addEventListener('close', () => { if (fullscreen?.mode === 'dialog') finishFullscreen(); });
  document.addEventListener('fullscreenchange', () => {
    if (fullscreen?.mode === 'native' && !document.fullscreenElement && !fullscreen.video.webkitDisplayingFullscreen) finishFullscreen();
  });
  slideVideos.forEach(video => {
    video?.addEventListener('webkitendfullscreen', () => {
      if (fullscreen?.mode === 'native' && fullscreen.video === video) finishFullscreen();
    });
    video?.addEventListener('ended', () => {
      if (carouselTimer !== null && slideVideos[state.slide] === video) showSlide(state.slide + 1);
    });
  });
  menu.addEventListener('click', () => {
    if (state.menu) { closeMenu(); return; }
    state.menu = true;
    document.body.classList.add('menu-open');
    menu.setAttribute('aria-expanded', 'true');
    menu.setAttribute('aria-label', '关闭导航');
    applyLocks();
    $('.main-nav a').focus();
  });
  skip.addEventListener('click', finishIntro);
  $('#replay-intro').addEventListener('click', () => {
    if (window.location.hash !== '#home') history.pushState(null, '', '#home');
    renderRoute('home');
    requestAnimationFrame(playIntro);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      if (state.intro) finishIntro();
      if (state.menu) { closeMenu(); menu.focus(); }
    }
    if (event.key === 'Tab' && state.menu) {
      const focusable = $$('a,button', header).filter(el => el.getClientRects().length);
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    }
  });
  window.addEventListener('hashchange', () => readHash(true));
  window.addEventListener('scroll', () => {
    if (!scrollPending) { scrollPending = true; requestAnimationFrame(updateScroll); }
  }, { passive: true });
  window.addEventListener('resize', () => {
    if (state.intro) finishIntro();
    if (window.innerWidth > 760) closeMenu();
    updateScroll();
  });
  document.addEventListener('visibilitychange', startCarousel);
  motion.addEventListener('change', () => {
    if (motion.matches) { state.paused = true; if (state.intro) finishIntro(); }
    updatePauseButton();
    startCarousel();
  });
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  readHash();
  showSlide(0);
  updatePauseButton();
  if (state.route === 'home' && !hasSeenIntro() && !['#intro', '#hello'].includes(window.location.hash)) playIntro();
})();
