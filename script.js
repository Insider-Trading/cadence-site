// Cadence site: phone menu, help links that open their answer, the 1.10 video and the 1.10 waveform.
// Everything here is an enhancement. With JavaScript off, the page reads and works the same.
(() => {
  const menu = document.querySelector('[data-menu]');
  const nav = document.querySelector('[data-nav]');
  if (menu && nav) {
    const setOpen = (open, restoreFocus = false) => {
      menu.setAttribute('aria-expanded', String(open));
      nav.classList.toggle('is-open', open);
      if (restoreFocus) menu.focus();
    };
    menu.addEventListener('click', () => setOpen(menu.getAttribute('aria-expanded') !== 'true'));
    nav.addEventListener('click', event => {
      if (event.target.closest('a')) setOpen(false);
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') setOpen(false, true);
    });
    document.addEventListener('click', event => {
      if (!menu.contains(event.target) && !nav.contains(event.target)) setOpen(false);
    });
    window.matchMedia('(min-width: 768px)').addEventListener('change', () => setOpen(false));
  }

  // A shared link such as #drive-guide opens that answer.
  const openHashTarget = () => {
    let id;
    try { id = decodeURIComponent(window.location.hash.slice(1)); } catch { return; }
    const target = id && document.getElementById(id);
    if (target?.tagName === 'DETAILS') target.open = true;
  };
  openHashTarget();
  window.addEventListener('hashchange', openHashTarget);

  // One clear Play button on the still. The browser's own controls take over once the video starts.
  const film = document.querySelector('[data-film] video');
  const play = document.querySelector('[data-film-play]');
  if (film && play) {
    const showControls = () => {
      const hadFocus = play === document.activeElement;
      film.controls = true;
      play.hidden = true;
      if (hadFocus) film.focus();
    };
    film.controls = false;
    play.hidden = false;
    film.addEventListener('play', showControls, { once: true });
    film.addEventListener('error', () => {
      showControls();
      const note = document.querySelector('[data-film-error]');
      const link = document.createElement('a');
      link.href = film.currentSrc || film.src;
      link.textContent = 'Open the video file';
      note.replaceChildren("The video didn't load. ", link);
    }, { once: true });
    // Focus moves here while the key may still be down. A held key must not pause what it just started.
    film.addEventListener('keydown', event => {
      if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault();
    });
    film.addEventListener('click', () => { if (!play.hidden) play.click(); });
    play.addEventListener('click', () => { film.play().catch(showControls); });
  }

  // The Final take's waveform lifts once, the first time the panel is on screen.
  const takes = document.querySelector('[data-takes]');
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (takes && 'IntersectionObserver' in window && !reduced.matches) {
    takes.dataset.wave = 'ready';
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      takes.dataset.wave = 'play';
      observer.disconnect();
    }, { threshold: 0.4 });
    observer.observe(takes);
    reduced.addEventListener('change', () => {
      if (reduced.matches) { observer.disconnect(); delete takes.dataset.wave; }
    });
  }
})();
