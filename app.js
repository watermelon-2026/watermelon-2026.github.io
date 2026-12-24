'use strict';

(() => {
  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const text = window.siteLanguage?.text ?? (phrase => phrase);
  const routes = ['home', 'about', 'experience', 'things', 'recognition', 'scholarship'];
  const titles = { about: '关于我', experience: '我的经历', things: '我做过的事', recognition: '一些过往的认可', scholarship: '永超奖学金' };
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const state = { route: 'home', slide: 0, soundOn: false, menu: false };
  const header = $('#header');
  const main = $('#main');
  const footer = $('.site-footer');
  const hero = $('.hero');
  const slides = $$('.hero-image');
  const slideVideos = slides.map(slide => $('video', slide));
  const slideButtons = slides.map((_, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'carousel-page';
    button.addEventListener('click', () => showSlide(index));
    return button;
  });
  $('#carousel-pagination').replaceChildren(...slideButtons);
  const soundButton = $('#carousel-sound');
  const expandButton = $('#carousel-expand');
  const viewer = $('#carousel-viewer');
  const viewerSurface = $('.carousel-viewer-surface', viewer);
  const viewerMedia = $('.carousel-viewer-media', viewer);
  const viewerPlay = $('#viewer-play');
  const viewerProgress = $('#viewer-progress');
  const viewerSound = $('#viewer-sound');
  const viewerList = $('#viewer-videos');
  let fullscreen = null;
  const menu = $('#menu');
  let carouselTimer = null;
  let carouselComposerOpen = false;
  let photoHasComments = false;
  let initializing = true;
  let scrollPending = false;
  const photoDuration = 7000;
  const posterDuration = 3500;
  const videoEndGrace = 5000;

  function setMenu(open) {
    state.menu = open;
    document.body.classList.toggle('menu-open', open);
    menu.setAttribute('aria-expanded', String(open));
    menu.setAttribute('aria-label', text(open ? '关闭导航' : '打开导航'));
    main.inert = open;
    footer.inert = open;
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
    syncSoundButton();
  }
  function syncSoundButton() {
    if (!soundButton) return;
    soundButton.setAttribute('aria-pressed', String(state.soundOn));
    soundButton.title = text(state.soundOn ? '静音' : '开启声音');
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
    if (fullscreen || initializing) return;
    stopCarousel();
    if (motion.matches || carouselComposerOpen || state.route !== 'home' || document.hidden) return;
    const video = slideVideos[state.slide];
    if (!video) {
      scheduleNextSlide(photoHasComments ? 11200 : photoDuration);
      return;
    }

    // Keep the poster on screen while playback buffers. An unready clip
    // gets a short slide slot instead of blocking the rest of the carousel.
    if (!navigator.connection?.saveData) video.preload = 'auto';
    if (video.ended) video.currentTime = 0;
    scheduleNextSlide(posterDuration);
    const loadTimer = carouselTimer;
    const slide = slides[state.slide];
    video.play().then(() => {
      if (carouselTimer !== loadTimer) return;
      slide.classList.add('is-playing');
      if (!Number.isFinite(video.duration)) return;
      const remaining = (video.duration - video.currentTime) * 1000;
      scheduleNextSlide(remaining + videoEndGrace);
    }, error => {
      if (carouselTimer !== loadTimer) return;
      // Some mobile browsers require a new gesture for another video with sound.
      if (error?.name === 'NotAllowedError' && !video.muted) {
        setCarouselSound(false);
        startCarousel();
      }
      // Otherwise let the existing poster timer advance the carousel.
    });
  }
  window.addEventListener('lyc:carousel-composer', event => {
    const open = event.detail?.open === true;
    if (open === carouselComposerOpen) return;
    carouselComposerOpen = open;
    startCarousel();
  });
  window.addEventListener('lyc:carousel-photo-comments', () => {
    if (slideVideos[state.slide] || photoHasComments) return;
    photoHasComments = true;
    startCarousel();
  });
  function showSlide(index) {
    const next = (index + slides.length) % slides.length;
    const video = slideVideos[next];
    if (next !== state.slide && video && video.currentTime > 0) video.currentTime = 0;
    if (state.slide !== next) {
      slides[next].classList.remove('is-playing');
      photoHasComments = false;
    }
    state.slide = next;
    hero.dataset.activeSlide = String(next + 1);
    hero.dataset.carouselMedia = video ? 'video' : 'photo';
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
  function syncViewerControls() {
    const view = fullscreen;
    if (view?.mode !== 'dialog') return;
    const video = view.video;
    const playing = !video.paused && !video.ended;
    viewerPlay.dataset.viewerPlaying = String(playing);
    viewerPlay.title = text(playing ? '暂停' : '播放');
    viewerPlay.setAttribute('aria-label', viewerPlay.title);
    viewerSound.dataset.viewerMuted = String(video.muted);
    viewerSound.title = text(video.muted ? '开声' : '静音');
    viewerSound.setAttribute('aria-label', viewerSound.title);
    const duration = video.duration;
    const canSeek = Number.isFinite(duration) && duration > 0;
    viewerProgress.disabled = !canSeek;
    viewerProgress.max = canSeek ? String(duration) : '0';
    viewerProgress.value = canSeek ? String(Math.min(video.currentTime, duration)) : '0';
    $$('#viewer-videos button').forEach(button => {
      if (Number(button.dataset.slide) === state.slide) button.setAttribute('aria-current', 'true');
      else button.removeAttribute('aria-current');
    });
  }
  function finishFullscreen() {
    const view = fullscreen;
    if (!view) return;
    fullscreen = null;
    if (view.mode === 'dialog') {
      if (document.fullscreenElement === viewerSurface) void document.exitFullscreen().catch(() => {});
      view.parent.append(view.video);
    }
    view.video.controls = view.controls;
    expandButton?.focus({ preventScroll: true });
    startCarousel();
  }
  function selectViewerVideo(index) {
    const view = fullscreen;
    const next = slideVideos[index];
    if (view?.mode !== 'dialog' || !next || next === view.video) return;
    const resume = !view.video.paused || view.video.ended;
    view.video.pause();
    view.parent.append(view.video);
    view.video.controls = view.controls;
    view.video = next;
    view.parent = next.parentElement;
    view.controls = next.controls;
    showSlide(index);
    next.controls = false;
    viewerMedia.append(next);
    if (resume) void next.play().catch(syncViewerControls);
    syncViewerControls();
  }
  function openVideoFullscreen() {
    const video = slideVideos[state.slide];
    if (!video || fullscreen) return;
    const view = { video, parent: video.parentElement, controls: video.controls, mode: 'dialog' };
    fullscreen = view;
    window.clearTimeout(carouselTimer);
    carouselTimer = null;
    try {
      const resume = !video.paused;
      video.controls = false;
      viewerMedia.append(video);
      viewer.showModal();
      document.body.classList.add('modal-open');
      if (resume) void video.play().catch(syncViewerControls);
      syncViewerControls();
      // Keep our controls available in browser fullscreen; webviews can use the modal alone.
      if (typeof viewerSurface.requestFullscreen === 'function' && document.fullscreenEnabled !== false) {
        try { Promise.resolve(viewerSurface.requestFullscreen()).catch(() => {}); } catch { /* The dialog already fills the page. */ }
      }
    } catch {
      if (viewer.open) viewer.close(); else finishFullscreen();
    }
  }
  const workGallery = $('#work-gallery');
  const workProject = $('#work-project');
  const workBack = $('#work-index-back');
  const workDetails = {
    'things-annual-meeting': {article:workProject, card:$('#annual-meeting-work-card'), heading:$('#project-title'), title:'年会的视觉与物料设计'},
    'things-voyages': {article:$('#work-voyages'), card:$('#voyages-work-card'), heading:$('#work-voyages-title'), title:'三年科考足迹'},
    'things-sharing': {article:$('#work-sharing'), card:$('#sharing-work-card'), heading:$('#work-sharing-title'), title:'我的分享专栏'},
    'things-talk-scientific-visualization': {article:$('#work-talk'), card:$('#scientific-visualization-work-card'), heading:$('#work-talk-title'), title:'AI时代，科学可视化的核心素养、灵感与二创', parent:'things-sharing', rootCard:$('#sharing-work-card')}
  };
  let workScroll = null, sharingScroll = null, workCategory = 'all', workReturnCard = null, activeWorkDetail = null;

  function setWorkFilter(category) {
    workCategory = category;
    $$('[data-work-category]').forEach(card => {
      card.hidden = category !== 'all' && card.dataset.workCategory !== category;
    });
    $$('[data-work-filter]').forEach(button => {
      const type = button.dataset.workFilter;
      button.setAttribute('aria-pressed', String(type === category));
      const count = $$('[data-work-category]').filter(card => type === 'all' || card.dataset.workCategory === type).length;
      $('.work-index-count', button).textContent = String(count).padStart(2, '0');
    });
  }

  function updateWorkBack() {
    workBack.href = '#' + (activeWorkDetail?.parent || 'things');
    $('span:last-child',workBack).textContent = text(activeWorkDetail?.parent ? '返回分享目录' : '返回作品集');
  }
  function setWorkView(detail, returnToGallery) {
    const previous = activeWorkDetail;
    activeWorkDetail = detail;
    workGallery.hidden = Boolean(detail);
    workBack.hidden = !detail;
    updateWorkBack();
    Object.values(workDetails).forEach(entry => { entry.article.hidden = entry !== detail; });
    if (detail) {
      workReturnCard = detail.rootCard || detail.card;
      requestAnimationFrame(() => {
        if (activeWorkDetail !== detail) return;
        if (detail === workDetails['things-sharing'] && previous?.parent === 'things-sharing') {
          if (sharingScroll !== null) window.scrollTo({top:sharingScroll,behavior:'instant'});
          sharingScroll = null;
          previous.card.focus({preventScroll:true});
        } else detail.heading.focus({ preventScroll: true });
      });
    } else if (returnToGallery) {
      const scroll = workScroll, card = workReturnCard;
      workScroll = null;
      requestAnimationFrame(() => {
        if (window.location.hash !== '#things') return;
        if (scroll !== null) window.scrollTo({ top: scroll, behavior: 'instant' });
        if (card && !card.closest('[hidden]')) card.focus({ preventScroll: true });
      });
    }
  }

  Object.values(workDetails).forEach(detail => detail.card.addEventListener('click', event => {
    if (!event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
      if (detail.parent) sharingScroll = window.scrollY;
      else workScroll = window.scrollY;
      workReturnCard = detail.rootCard || detail.card;
    }
  }));
  $('#work-sharing').addEventListener('click',event=>{
    const link=event.target.closest('a[href^="#things-talk-"]');
    if(link && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) sharingScroll=window.scrollY;
  });
  $$('[data-work-filter]').forEach(button => button.addEventListener('click', () => {
    setWorkFilter(button.dataset.workFilter);
    if (window.location.hash !== '#things') window.location.hash = 'things';
  }));
  setWorkFilter(workCategory);

  // A lightweight slide preview works equally well in mobile browsers that do
  // not embed PDFs. The public PDF itself stays intact and linked above it.
  $$('[data-talk-slides]').forEach(viewer => {
    const base = viewer.dataset.talkSlides, total = Number(viewer.dataset.talkPages);
    const img = $('img', viewer), count = $('.work-talk-position',viewer);
    const prev = $('[data-talk-action="prev"]',viewer), next = $('[data-talk-action="next"]',viewer);
    let page = 1;
    const url = n => base + '/slide-' + String(n).padStart(2,'0') + '.webp';
    function show(n) {
      page = Math.max(1,Math.min(total,n));
      img.src = url(page);
      count.textContent = String(page).padStart(2,'0') + ' / ' + String(total).padStart(2,'0');
      prev.disabled = page === 1; next.disabled = page === total;
      if(page < total) { const preload = new Image(); preload.src = url(page+1); }
    }
    prev.addEventListener('click',()=>show(page-1));
    next.addEventListener('click',()=>show(page+1));
    viewer.addEventListener('keydown',event=>{
      if(event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        event.preventDefault(); show(page+(event.key==='ArrowLeft'?-1:1));
      }
    });
  });

  // The two moving parts are independent, but only run while the voyage
  // project is visible. The slide list and photos are ordinary webpage content.
  const voyageRoot = $('#work-voyages'), voyageCarousel = $('[data-voyage-carousel]',voyageRoot);
  const voyageSlides = $$('.voyage-slide',voyageCarousel), voyagePosition = $('.voyage-position',voyageCarousel);
  const voyageToggle = $('[data-voyage-action="toggle"]',voyageCarousel);
  const voyageMap = $('#voyage-map'), voyageMapToggle = $('#voyage-map-toggle');
  let voyageIndex=0, voyageTimer=0, voyagePaused=motion.matches, voyageMapPaused=motion.matches, voyageHover=false;
  const voyageVisible=()=>state.route==='things' && activeWorkDetail===workDetails['things-voyages'] && !document.hidden;
  function showVoyage(n) {
    voyageIndex=(n+voyageSlides.length)%voyageSlides.length;
    voyageSlides.forEach((slide,i)=>{slide.hidden=i!==voyageIndex;});
    voyagePosition.textContent=String(voyageIndex+1).padStart(2,'0')+' / '+String(voyageSlides.length).padStart(2,'0');
    const current=voyageSlides[voyageIndex];
    if(!motion.matches && current.animate) current.animate([{opacity:0.45,transform:'translateX(12px)'},{opacity:1,transform:'translateX(0)'}],{duration:360,easing:'ease-out'});
  }
  function syncVoyage() {
    clearTimeout(voyageTimer);
    if (voyageVisible() && !voyagePaused && !voyageHover && !voyageCarousel.contains(document.activeElement) && !document.querySelector('dialog[open]')) {
      voyageTimer=setTimeout(()=>{if(voyageVisible() && !document.querySelector('dialog[open]'))showVoyage(voyageIndex+1);syncVoyage();},6500);
    }
    if (voyageVisible() && !voyageMapPaused) void voyageMap.play().catch(()=>{});
    else voyageMap.pause();
  }
  function updateVoyageLabels() {
    const a=text(voyagePaused?'继续轮播':'暂停轮播'),b=text(voyageMapPaused?'播放地图动画':'暂停地图动画');
    voyageToggle.textContent=voyagePaused?'▶':'Ⅱ';voyageToggle.setAttribute('aria-label',a);voyageToggle.title=a;
    voyageMapToggle.textContent=voyageMapPaused?'▶':'Ⅱ';voyageMapToggle.setAttribute('aria-label',b);voyageMapToggle.title=b;
  }
  voyageCarousel.addEventListener('click',event=>{
    const a=event.target.closest('[data-voyage-action]')?.dataset.voyageAction;
    if(a==='prev')showVoyage(voyageIndex-1);else if(a==='next')showVoyage(voyageIndex+1);
    else if(a==='toggle'){voyagePaused=!voyagePaused;updateVoyageLabels();}
    syncVoyage();
  });
  voyageCarousel.addEventListener('pointerenter',event=>{if(event.pointerType==='mouse'){voyageHover=true;syncVoyage();}});
  voyageCarousel.addEventListener('pointerleave',()=>{voyageHover=false;syncVoyage();});
  voyageCarousel.addEventListener('focusin',syncVoyage);
  voyageCarousel.addEventListener('focusout',()=>setTimeout(syncVoyage,0));
  voyageMapToggle.addEventListener('click',()=>{voyageMapPaused=!voyageMapPaused;updateVoyageLabels();syncVoyage();});
  document.addEventListener('visibilitychange',syncVoyage);
  document.addEventListener('site-language-change',updateVoyageLabels);
  motion.addEventListener?.('change',()=>{voyagePaused=motion.matches;voyageMapPaused=motion.matches;updateVoyageLabels();syncVoyage();});
  $('#image-dialog').addEventListener('close',()=>setTimeout(syncVoyage,0));
  updateVoyageLabels();

  function updateTitle() {
    const title = state.route === 'things' && activeWorkDetail ? activeWorkDetail.title : titles[state.route];
    document.title = title ? text(title) + ' · YongChao Space' : 'YongChao Space';
  }
  function updateLanguage() {
    updateTitle();
    updateWorkBack();
    setMenu(state.menu);
    syncSoundButton();
    slideButtons.forEach((button, index) => {
      button.setAttribute('aria-label', text('切换到第 {number} 张影像').replace('{number}', index + 1));
    });
    $$('button', viewerList).forEach((button, index) => {
      const video = slideVideos[Number(button.dataset.slide)];
      button.title = text('视频 {number}').replace('{number}', index + 1);
      button.setAttribute('aria-label', button.title + ' · ' + (video.getAttribute('aria-label') || text('轮播影像')));
    });
    syncViewerControls();
    updateScroll();
  }
  function setExperienceChapter(selected) {
    $('#experience-landing-heading').hidden = Boolean(selected);
    $('#experience-landing-nav').hidden = Boolean(selected);
    $('#experience-detail').hidden = !selected;
    $$('.experience-chapter').forEach(chapter => { chapter.hidden = chapter.id !== selected; });
    $$('.experience-detail-link').forEach(card => {
      if (card.getAttribute('aria-controls') === selected) card.setAttribute('aria-current', 'location');
      else card.removeAttribute('aria-current');
    });
  }
  function renderRoute(route, focus = false) {
    if (!routes.includes(route)) route = 'home';
    state.route = route;
    if (route === 'experience') setExperienceChapter(null);
    if (route === 'things') {
      const hash = window.location.hash.slice(1);
      const detail = Object.hasOwn(workDetails, hash) ? workDetails[hash] : null;
      setWorkView(detail, !detail && Boolean(activeWorkDetail));
    }
    document.body.dataset.route = route;
    $$('.page').forEach(page => { page.hidden = page.dataset.page !== route; });
    const activeNav = route === 'recognition' ? 'experience' : route;
    $$('.main-nav a').forEach(a => {
      if (a.getAttribute('href') === '#' + activeNav) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    setMenu(false);
    $$('dialog[open]').forEach(dialog => dialog.close());
    window.scrollTo({ top: 0, behavior: 'instant' });
    updateTitle();
    updateScroll();
    startCarousel();
    syncVoyage();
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
    if (Object.hasOwn(workDetails, hash)) { renderRoute('things', false); return; }
    if (hash === 'life') { renderRoute('experience', focus); return; }
    const conference = hash === 'experience-conference';
    if (conference || ['experience-before', 'experience-now', 'experience-next'].includes(hash)) {
      renderRoute('experience', false);
      const chapter = conference ? 'experience-before' : hash;
      setExperienceChapter(chapter);
      requestAnimationFrame(() => {
        if (conference) scrollToElement(hash);
        else document.getElementById(chapter + '-title').focus({ preventScroll: true });
      });
      return;
    }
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
  const workViewer = $('#work-image-viewer');
  const workFrame = $('.work-view-frame', workViewer);
  const workImage = $('.work-view-image', workViewer);
  const workPhotos = $$('#work-project [data-image]');
  // Each portrait board is independent; pause outside the viewport, while
  // interacting or viewing an original, or when reduced motion is requested.
  $$('[data-project-board]').forEach((board, boardIndex) => {
    const slides = $$('.project-board-slides > figure', board);
    const counter = $('.project-board-position', board);
    const toggle = $('[data-board-action="toggle"]', board);
    let active = 0, inView = false, paused = motion.matches, hovering = false, timer = 0;
    let transitionToken = 0, animations = [], touchStart = null, suppressClickUntil = 0;
    const surface = $('.project-board-slides', board);
    const delay = 5300 + boardIndex * 900;
    const localize = label => window.siteLanguage?.text(label) || label;
    function updateToggle() {
      const label = localize(paused ? '继续轮播' : '暂停轮播');
      toggle.setAttribute('aria-label', label);
      toggle.title = label;
      toggle.querySelector('span').textContent = paused ? '▶' : 'Ⅱ';
    }
    function settleSlide() {
      transitionToken++;
      animations.forEach(animation => animation.cancel());
      animations = [];
      slides.forEach((slide, i) => {
        const isActive = i === active;
        slide.hidden = !isActive;
        slide.inert = !isActive;
        if (isActive) slide.removeAttribute('aria-hidden');
        else slide.setAttribute('aria-hidden', 'true');
      });
    }
    function showSlide(index) {
      const previous = active, direction = index < previous ? -1 : 1;
      const next = (index + slides.length) % slides.length;
      settleSlide();
      active = next;
      counter.textContent = String(active + 1).padStart(2, '0') + ' / ' + String(slides.length).padStart(2, '0');
      if (previous === next || motion.matches || !slides[next].animate) { settleSlide(); return; }
      const leaving = slides[previous], arriving = slides[next], token = transitionToken;
      leaving.inert = true; leaving.setAttribute('aria-hidden', 'true');
      arriving.hidden = false; arriving.inert = false; arriving.removeAttribute('aria-hidden');
      const settings = {duration:450, easing:'cubic-bezier(.25,.8,.25,1)', fill:'both'};
      animations = [
        leaving.animate([{transform:'translateX(0)'},{transform:'translateX(' + (-direction * 100) + '%)'}], settings),
        arriving.animate([{transform:'translateX(' + (direction * 100) + '%)'},{transform:'translateX(0)'}], settings)
      ];
      animations[1].onfinish = () => { if (transitionToken === token) settleSlide(); };
    }
    function schedule() {
      clearTimeout(timer);
      if (paused || !inView || hovering || touchStart || document.hidden || workProject.hidden ||
          workViewer.open || board.contains(document.activeElement)) return;
      timer = setTimeout(() => {
        if (!paused && inView && !hovering && !touchStart && !document.hidden && !workProject.hidden &&
            !workViewer.open && !board.contains(document.activeElement)) showSlide(active + 1);
        schedule();
      }, delay);
    }
    board.addEventListener('click', event => {
      const action = event.target.closest('[data-board-action]')?.dataset.boardAction;
      if (!action) return;
      if (action === 'prev') showSlide(active - 1);
      else if (action === 'next') showSlide(active + 1);
      else if (action === 'toggle') { paused = !paused; updateToggle(); }
      schedule();
    });
    // A horizontal finger gesture changes the displayed slide; a tap still
    // opens the existing full-size viewer and vertical gestures scroll normally.
    surface.addEventListener('touchstart', event => {
      if (event.touches.length !== 1) { touchStart = null; schedule(); return; }
      touchStart = {x:event.touches[0].clientX, y:event.touches[0].clientY};
      schedule();
    }, {passive:true});
    surface.addEventListener('touchend', event => {
      if (touchStart && event.changedTouches.length) {
        const touch = event.changedTouches[0], dx = touch.clientX-touchStart.x, dy = touch.clientY-touchStart.y;
        if (Math.abs(dx) > 48 && Math.abs(dx) > 1.4 * Math.abs(dy)) {
          event.preventDefault();
          suppressClickUntil = Date.now() + 450;
          showSlide(active + (dx < 0 ? 1 : -1));
        }
      }
      touchStart = null; schedule();
    }, {passive:false});
    surface.addEventListener('touchcancel', () => {touchStart = null; schedule();});
    surface.addEventListener('click', event => {
      if (Date.now() < suppressClickUntil) {event.preventDefault();event.stopPropagation();}
    }, true);
    board.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') { hovering = true; schedule(); } });
    board.addEventListener('pointerleave', () => { hovering = false; schedule(); });
    board.addEventListener('focusin', schedule);
    board.addEventListener('focusout', () => setTimeout(schedule, 0));
    workViewer.addEventListener('close', () => setTimeout(schedule, 0));
    document.addEventListener('visibilitychange', schedule);
    document.addEventListener('site-language-change', updateToggle);
    motion.addEventListener?.('change', () => { paused = motion.matches; settleSlide(); updateToggle(); schedule(); });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(entries => {
        inView = entries[0].isIntersecting;
        // Warm this board's originals before the first lateral transition.
        if (inView) slides.forEach(slide => { $('img', slide).loading = 'eager'; });
        schedule();
      }, {threshold:0.25}).observe(board);
    } else { inView = true; schedule(); }
    showSlide(0); updateToggle();
  });
  const zoomOut = $('[data-work-view="out"]', workViewer);
  const zoomIn = $('[data-work-view="in"]', workViewer);
  const zoomReset = $('[data-work-view="reset"]', workViewer);
  let workIndex = 0, scale = 1, panX = 0, panY = 0, fittedW = 0, fittedH = 0, gesture = null;

  function paintWorkImage() {
    const maxX = Math.max(0, (fittedW * scale - workFrame.clientWidth) / 2);
    const maxY = Math.max(0, (fittedH * scale - workFrame.clientHeight) / 2);
    panX = Math.max(-maxX, Math.min(maxX, panX));
    panY = Math.max(-maxY, Math.min(maxY, panY));
    workImage.style.transform = 'translate(-50%, -50%) translate(' + panX + 'px, ' + panY + 'px) scale(' + scale + ')';
    workFrame.classList.toggle('is-zoomed', scale > 1);
    zoomOut.disabled = scale <= 1;
    zoomIn.disabled = scale >= 4;
    zoomReset.textContent = Math.round(scale * 100) + '%';
  }
  function fitWorkImage() {
    if (!workViewer.open) return;
    const source = workPhotos[workIndex].querySelector('img');
    const w = Number(source.getAttribute('width'));
    const h = Number(source.getAttribute('height'));
    const ratio = Math.min(workFrame.clientWidth / w, workFrame.clientHeight / h, 1);
    fittedW = w * ratio;
    fittedH = h * ratio;
    workImage.style.width = fittedW + 'px';
    workImage.style.height = fittedH + 'px';
    paintWorkImage();
  }
  function showWorkPhoto(index) {
    workIndex = (index + workPhotos.length) % workPhotos.length;
    const source = workPhotos[workIndex];
    scale = 1; panX = 0; panY = 0;
    const caption = source.dataset.caption;
    workImage.alt = source.querySelector('img').alt || caption;
    workImage.src = source.dataset.image;
    $('#work-view-caption').textContent = caption;
    $('.work-view-count', workViewer).textContent = (workIndex + 1) + ' / ' + workPhotos.length;
    fitWorkImage();
  }
  function zoomWorkImage(next, originX = 0, originY = 0) {
    next = Math.max(1, Math.min(4, next));
    if (next === 1) {
      panX = 0; panY = 0;
    } else {
      const factor = next / scale;
      panX = originX + (panX - originX) * factor;
      panY = originY + (panY - originY) * factor;
    }
    scale = next;
    paintWorkImage();
  }
  function openWorkPhoto(photo, index) {
    const english = document.documentElement.lang === 'en';
    for (const control of $$('[data-en]', workViewer)) {
      if (!control.dataset.zh) control.dataset.zh = control.getAttribute('aria-label');
      const label = english ? control.dataset.en : control.dataset.zh;
      control.setAttribute('aria-label', label);
      if (control.tagName === 'BUTTON') control.title = label;
    }
    showWorkPhoto(index);
    openDialog(workViewer);
    fitWorkImage();
    workViewer.addEventListener('close', () => photo.focus({ preventScroll: true }), { once: true });
  }
  const doWorkAction = {
    prev: () => showWorkPhoto(workIndex - 1),
    next: () => showWorkPhoto(workIndex + 1),
    in: () => zoomWorkImage(scale * 1.25),
    out: () => zoomWorkImage(scale / 1.25),
    reset: () => zoomWorkImage(1)
  };
  workViewer.addEventListener('click', event => {
    const action = event.target.closest('[data-work-view]')?.dataset.workView;
    if (action) doWorkAction[action]();
  });
  workViewer.addEventListener('keydown', event => {
    const action = { ArrowLeft: 'prev', ArrowRight: 'next', '+': 'in', '=': 'in', '-': 'out', '0': 'reset' }[event.key];
    if (!action || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault();
    doWorkAction[action]();
  });
  workFrame.addEventListener('wheel', event => {
    if (event.ctrlKey || event.metaKey || !event.deltaY) return;
    event.preventDefault();
    const rect = workFrame.getBoundingClientRect();
    zoomWorkImage(scale * (event.deltaY < 0 ? 1.12 : 1 / 1.12),
      event.clientX - rect.left - rect.width / 2, event.clientY - rect.top - rect.height / 2);
  }, { passive: false });
  workFrame.addEventListener('dblclick', event => {
    const rect = workFrame.getBoundingClientRect();
    zoomWorkImage(scale > 1 ? 1 : 2, event.clientX - rect.left - rect.width / 2, event.clientY - rect.top - rect.height / 2);
  });
  workFrame.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || (scale === 1 && event.pointerType === 'mouse')) return;
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, panX, panY, dragging: scale > 1 };
    workFrame.setPointerCapture(event.pointerId);
    workFrame.classList.toggle('is-dragging', gesture.dragging);
  });
  workFrame.addEventListener('pointermove', event => {
    if (gesture?.id !== event.pointerId || !gesture.dragging) return;
    panX = gesture.panX + event.clientX - gesture.x;
    panY = gesture.panY + event.clientY - gesture.y;
    paintWorkImage();
  });
  function endWorkGesture(event) {
    if (gesture?.id !== event.pointerId) return;
    const dx = event.clientX - gesture.x, dy = event.clientY - gesture.y;
    if (event.type === 'pointerup' && !gesture.dragging && Math.abs(dx) >= 42 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      showWorkPhoto(workIndex + (dx < 0 ? 1 : -1));
    }
    gesture = null;
    workFrame.classList.remove('is-dragging');
  }
  workFrame.addEventListener('pointerup', endWorkGesture);
  workFrame.addEventListener('pointercancel', endWorkGesture);
  workFrame.addEventListener('lostpointercapture', endWorkGesture);
  if ('ResizeObserver' in window) new ResizeObserver(fitWorkImage).observe(workFrame);
  else window.addEventListener('resize', fitWorkImage);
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
    const photo = event.target.closest('[data-image]');
    if (photo) {
      const workPhoto = workPhotos.indexOf(photo);
      if (workPhoto >= 0) { openWorkPhoto(photo, workPhoto); return; }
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
  if (soundButton) {
    setCarouselSound(false);
    soundButton.addEventListener('click', () => {
      setCarouselSound(!state.soundOn);
      const video = slideVideos[state.slide];
      if (state.soundOn && video && !motion.matches) startCarousel();
    });
  }
  expandButton?.addEventListener('click', openVideoFullscreen);
  viewer?.addEventListener('close', () => { if (fullscreen?.mode === 'dialog') finishFullscreen(); });
  viewerPlay.addEventListener('click', () => {
    const video = fullscreen?.video;
    if (!video) return;
    if (video.paused || video.ended) void video.play().catch(syncViewerControls);
    else video.pause();
  });
  viewerSound.addEventListener('click', () => {
    if (!fullscreen) return;
    setCarouselSound(fullscreen.video.muted);
    syncViewerControls();
  });
  viewerProgress.addEventListener('input', () => {
    const video = fullscreen?.video;
    if (video && Number.isFinite(video.duration)) video.currentTime = Number(viewerProgress.value);
  });
  let videoNumber = 0;
  slideVideos.forEach((video, index) => {
    if (video) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = String(++videoNumber);
      button.dataset.slide = String(index);
      button.addEventListener('click', () => selectViewerVideo(index));
      viewerList.append(button);
      for (const event of ['play', 'pause', 'ended', 'timeupdate', 'loadedmetadata', 'durationchange', 'volumechange']) {
        video.addEventListener(event, syncViewerControls);
      }
    }
    video?.addEventListener('ended', () => {
      if (carouselTimer !== null && slideVideos[state.slide] === video) showSlide(state.slide + 1);
    });
  });
  menu.addEventListener('click', () => {
    setMenu(!state.menu);
    if (state.menu) $('.main-nav a').focus();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      if (state.menu) { setMenu(false); menu.focus(); }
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
    if (window.innerWidth > 980 && state.menu) setMenu(false);
    updateScroll();
  });
  document.addEventListener('visibilitychange', startCarousel);
  document.addEventListener('site-language-change', updateLanguage);
  motion.addEventListener('change', startCarousel);
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  readHash();
  updateLanguage();
  showSlide(0);
  initializing = false;
  startCarousel();
})();
