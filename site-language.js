'use strict';

(() => {
  const english = new Map(Object.entries(typeof siteEnglish === 'undefined' ? {} : siteEnglish));
  const storageKey = 'lyc-space-language';
  const button = document.querySelector('#site-language-toggle');
  let language = 'zh-CN';

  window.siteLanguage = {
    text: phrase => language === 'en' ? english.get(phrase) ?? phrase : phrase
  };
  if (!button || !english.size) return;

  const localized = [];
  function track(source, write) {
    const phrase = source.trim();
    const replacement = english.get(phrase);
    if (replacement === undefined) return;
    const translated = source.replace(phrase, () => replacement);
    localized.push(useEnglish => write(useEnglish ? translated : source));
  }

  // Keep the authored HTML and its inline links in place across language changes.
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (!node.parentElement.closest('script,style,noscript')) track(node.data, value => { node.data = value; });
  }
  for (const name of ['aria-label', 'title', 'alt', 'placeholder', 'data-caption']) {
    for (const node of document.body.querySelectorAll('[' + name + ']')) {
      track(node.getAttribute(name), value => node.setAttribute(name, value));
    }
  }
  for (const node of document.querySelectorAll('meta[name="description"], meta[property="og:description"]')) {
    track(node.content, value => { node.content = value; });
  }

  const label = button.querySelector('.language-label');
  const compact = button.querySelector('.language-compact');
  function selectLanguage(next) {
    language = next;
    const useEnglish = language === 'en';
    document.documentElement.lang = language;
    localized.forEach(write => write(useEnglish));
    button.lang = useEnglish ? 'zh-CN' : 'en';
    button.title = useEnglish ? '切换到中文' : 'Switch to English';
    button.setAttribute('aria-label', button.title);
    label.textContent = useEnglish ? '中文' : 'English';
    compact.textContent = useEnglish ? '中' : 'EN';
    document.dispatchEvent(new Event('site-language-change'));
  }

  try {
    if (localStorage.getItem(storageKey) === 'en') selectLanguage('en');
  } catch { /* The switch also works without storage. */ }
  button.hidden = false;
  button.addEventListener('click', () => {
    selectLanguage(language === 'en' ? 'zh-CN' : 'en');
    try { localStorage.setItem(storageKey, language); } catch { /* Storage is optional. */ }
  });
})();
